/* Local reader for Harbor result folders, Inspect exports and pinned examples. */
'use strict';
(() => {
  const el = id => document.getElementById(id);
  const check = (condition, message) => { if (!condition) throw Error(message); };
  const names = ['RAG · Claude 3 Opus','RAG · GPT-4','SWE-agent · Claude 3 Opus','SWE-agent · GPT-4'];
  const unit = 1000000000000n;
  const maxBytes = 32 * 1024 * 1024;
  const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
  const validText = s => typeof s === 'string' && s.trim() && s.length <= 256 && !/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(s);
  function amount(value) {
    check(typeof value === 'string' && /^\d{1,12}(\.\d{1,12})?$/.test(value),'Expected decimal USD with up to 12 fractional digits.');
    const [whole, fraction=''] = value.split('.');
    return BigInt(whole)*unit + BigInt(fraction.padEnd(12,'0'));
  }
  function decimal(value) {
    return (value/unit)+'.'+(value%unit).toString().padStart(12,'0').replace(/0{1,10}$/,'');
  }
  const money = value => value === null ? 'Unavailable' : '$'+decimal(value);
  function charge(raw) {
    const contexts = raw.agent_result != null ? [raw.agent_result] : (raw.step_results ?? []).map(s=>s.agent_result);
    if (!contexts.length || contexts.some(s=>s?.cost_usd == null)) return null;
    return decimal(contexts.reduce((sum,s)=>{
      const v = s.cost_usd;
      const str = typeof v === 'number' && String(v).includes('e') ? v.toFixed(12) : String(v);
      check(typeof v === 'string' || (typeof v === 'number' && Number(str) === v && v < 1e4),
        'Unsupported numeric charge. Use exact decimal strings or the CLI.');
      return sum+amount(str);
    },0n));
  }
  async function read(file) {
    check(file.size <= maxBytes,'File exceeds 32 MiB.');
    try { return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())); }
    catch { throw Error('Could not read a UTF-8 JSON result.'); }
  }
  async function harbor(files, name) {
    const paths = files.map(f=>[f,f.webkitRelativePath.split('/').slice(1).join('/')]);
    const root = paths.find(([,p])=>p==='result.json');
    check(root,'Select a job folder containing result.json.');
    const modern = paths.filter(([,p])=>/^[^/]+\/result\.json$/.test(p));
    const legacy = paths.filter(([,p])=>/^trials\/[^/]+\/result\.json$/.test(p));
    check(!(modern.length && legacy.length),'Mixed Harbor folder layouts.');
    const records = modern.length ? modern : legacy;
    check(records.length && records.length<=2000 && records.reduce((n,[f])=>n+f.size,root[0].size)<=maxBytes,
      'Expected 1–2,000 trial files and up to 32 MiB of results per job.');
    const summary = await read(root[0]);
    check(summary.n_total_trials === records.length,'Job trial count differs from the folder contents.');
    const rows = [];
    for (const [file] of records) {
      const raw = await read(file);
      check(raw && (raw.schema_version === undefined || raw.schema_version===1) && digest(raw.task_checksum),
        'Unsupported trial schema or missing task checksum.');
      const reward = raw.verifier_result?.rewards?.reward;
      const error = raw.exception_info != null || (raw.step_results ?? []).some(s=>s.exception_info != null);
      check(error || reward == null || (typeof reward==='number' && reward>=0 && reward<=1),'Invalid Harbor reward.');
      const outcome = error || reward == null ? 'error' : reward===1 ? 'pass' : 'fail';
      rows.push([raw.task_name,raw.task_checksum,outcome,charge(raw)]);
    }
    return {name,rows};
  }

  function example(key) {
    if (key==='demo') {
      const jobs = ['Setup A','Setup B'].map((name,j)=>({name,rows:Array.from({length:10},(_,i)=>
        ['repair-'+(i+1),null,i===9?'error':(i+j*2)%9<6?'pass':'fail',j?'0.18':'0.12'])}));
      return {schema:1,source:'Synthetic',jobs};
    }
    const jobs = [...key].map(index=>{
      const run = study.jobs[index];
      return {name:names[index],rows:study.tasks.map((t,i)=>
        [t,null,({'1':'pass','0':'fail','?':'unknown'})[run.states[i]],null])};
    });
    return {schema:1,source:'SWE-bench Verified',jobs};
  }

  // Rebuild a minimal, canonical bundle. Never echo unrecognized input fields.
  function normalize(data) {
    check(data?.schema===1 && ['Harbor','Inspect AI','Synthetic','SWE-bench Verified'].includes(data.source)
      && Array.isArray(data.jobs) && data.jobs.length===2,'Expected a v1 Cost to Done comparison.');
    const strict = ['Harbor','Inspect AI'].includes(data.source);
    const jobs = data.jobs.map(job=>{
      check(validText(job.name) && Array.isArray(job.rows) && job.rows.length>0 && job.rows.length<=2000,'Invalid job or row count.');
      const seen = new Set();
      const rows = job.rows.map(row=>{
        check(Array.isArray(row) && row.length===4,'Invalid task row.');
        const [id,hash,outcome,cost] = row;
        check(validText(id) && !seen.has(id),'Duplicate or invalid task ID. Use one trial per task.');
        seen.add(id);
        check(strict ? digest(hash) : hash===null,'Invalid task fingerprint.');
        check(['pass','fail','error'].includes(outcome) || (!strict && outcome==='unknown'),'Unsupported outcome.');
        if (cost!==null) amount(cost);
        return [id,hash,outcome,cost];
      }).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
      return {name:job.name,rows};
    });
    if (data.source==='SWE-bench Verified') {
      for (const job of jobs) {
        const index=names.indexOf(job.name);
        check(index>=0 && job.rows.length===study.tasks.length && job.rows.every(([id,,state,cost],i)=>
          id===study.tasks[i] && cost===null &&
          state===({'1':'pass','0':'fail','?':'unknown'})[study.jobs[index].states[i]]),
          'Historical data differ from the pinned study.');
      }
    }
    const [a,b]=jobs;
    check(a.name!==b.name && a.rows.length===b.rows.length && a.rows.every(([id,d],i)=>
      id===b.rows[i][0] && d===b.rows[i][1]),'Task IDs or fingerprints differ. Choose matched runs with distinct labels.');
    return {schema:1,source:data.source,jobs};
  }

  function node(tag,text) {
    const n=document.createElement(tag);
    n.textContent=text;
    return n;
  }
  function table(target,head,body) {
    const t=document.createElement('table');
    for (const [i,row] of [head,...body].entries()) {
      const tr=t.insertRow();
      row.forEach((value,j)=>{
        const cell=node(i && j?'td':'th',value);
        if (!i || !j) cell.scope=i?'row':'col';
        tr.append(cell);
      });
    }
    el(target).replaceChildren(t);
  }
  function summary({name,rows}) {
    let passes=0,total=0n,other=0n,missing=0;
    for (const [,,state,cost] of rows) {
      if (state==='pass') passes++;
      if (cost===null) missing++;
      else {
        total+=amount(cost);
        if (state!=='pass') other+=amount(cost);
      }
    }
    const ratio = !passes?'Undefined':missing?'Unavailable':total>0n && total<BigInt(passes)?'<$0.000000000001':
      money((2n*total+BigInt(passes))/(2n*BigInt(passes)));
    return [name,passes,missing,money(missing?null:total),money(missing?null:other),ratio];
  }
  let bundle, pairs=[], filter=-1, page=0, generation=0;
  const size=12;
  function show(data,imported=false) {
    bundle=normalize(data);
    const [left,right]=bundle.jobs;
    const historical=bundle.source==='SWE-bench Verified';
    const incomplete=historical?'Unknown':'Error';
    const groups=['Both passed','Left only','Right only','Neither',incomplete];
    pairs=left.rows.map((row,i)=>{
      const other=right.rows[i], a=row[2], b=other[2];
      const category=[a,b].some(v=>v==='error'||v==='unknown')?4:2*Number(a!=='pass')+Number(b!=='pass');
      return {id:row[0],a,b,x:row[3],y:other[3],category};
    });
    const counts=groups.map((_,i)=>pairs.filter(p=>p.category===i).length);
    el('origin').textContent=(imported?'Local file · ':'')+bundle.source;
    el('scope').textContent=historical?'Historical reports · matched by task ID only. Counts exclude unknown pairs.':
      bundle.source==='Synthetic'?'Illustrative charges and outcomes only.':
      'Recorded outcomes and reported estimates. Fingerprints match across both jobs. Missing prices withhold totals.';
    if (historical) {
      table('summary',['Run','Resolved on shared support','Shared IDs','Unknown pairs'],
        [[left.name,counts[0]+counts[1],pairs.length-counts[4],counts[4]],
          [right.name,counts[0]+counts[2],pairs.length-counts[4],counts[4]]]);
    } else table('summary',['Run','Passes','Missing prices','Total','Non-pass spend','Spend / pass'],bundle.jobs.map(summary));
    el('interpretation').textContent='On comparable tasks, both passed '+counts[0]+'. The left run alone passed '+counts[1]+
      ' and the right run alone passed '+counts[2]+'. '+counts[4]+' pairs set aside.';
    el('matrix').replaceChildren(...pairs.map(p=>{
      const square=node('span','');
      square.className='g'+p.category;
      square.title=p.id+' · '+groups[p.category];
      return square;
    }));
    el('groups').replaceChildren(...['All tasks',...groups].map((label,i)=>{
      const button=node('button','');
      if (i) { const icon=node('i',''); icon.className='g'+(i-1); button.append(icon); }
      button.append(label,node('strong',i?counts[i-1]:pairs.length));
      button.onclick=()=>{filter=i-1;page=0;render();};
      return button;
    }));
    el('status').textContent='';
    el('search').value='';
    el('results').hidden=false;
    el('export').disabled=false;
    filter=-1; page=0; render();
  }
  function render() {
    const query=el('search').value.toLowerCase();
    const matches=pairs.filter((p,i)=>{
      const keep=(filter<0||filter===p.category)&&p.id.toLowerCase().includes(query);
      el('matrix').children[i].classList.toggle('dim',!keep);
      return keep;
    });
    [...el('groups').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===filter+1)));
    const from=page*size, end=Math.min(from+size,matches.length);
    el('count').textContent=matches.length?(from+1)+'–'+end+' of '+matches.length:'No matching tasks';
    el('prev').disabled=!page;
    el('next').disabled=end>=matches.length;
    const publicRun=bundle.source==='SWE-bench Verified';
    const label=(state,cost)=>publicRun?({pass:'Resolved',fail:'Unresolved',unknown:'Unknown'})[state]:state+' · '+money(cost===null?null:amount(cost));
    table('details',['Task',...bundle.jobs.map(j=>j.name)],matches.slice(from,end).map(p=>[p.id,label(p.a,p.x),label(p.b,p.y)]));
  }
  function clear() {
    generation++;
    bundle=null; pairs=[];
    el('results').hidden=true;
    el('export').disabled=true;
    el('search').value='';
    for (const id of ['summary','matrix','details','groups','origin','interpretation','scope','count']) el(id).replaceChildren();
  }
  async function load(kind) {
    clear();
    el('example').selectedIndex=-1;
    const ticket=generation;
    el('status').textContent='Reading files locally…';
    try {
      let result;
      if (kind==='bundle') {
        el('left').value=el('right').value='';
        result=await read(el('bundle').files[0]);
      } else {
        el('bundle').value='';
        const jobs=['left','right'].map(id=>[...el(id).files]);
        check(jobs.every(list=>list.length),'Choose both job folders to compare.');
        result={schema:1,source:'Harbor',jobs:await Promise.all(jobs.map((files,i)=>harbor(files,i?'Right':'Left')))};
      }
      if (ticket===generation) show(result,true);
    } catch (e) {
      if (ticket===generation) el('status').textContent='Comparison unavailable. '+e.message;
    }
  }
  function reset() {
    clear();
    for (const id of ['bundle','left','right']) el(id).value='';
    el('imports').hidden=true;
    el('example').selectedIndex=0;
    show(example('23'));
  }
  el('open').onclick=()=>{clear();el('example').selectedIndex=-1;el('imports').hidden=false;el('status').textContent='';el('left').focus();};
  el('clear').onclick=reset;
  for (const id of ['bundle','left','right']) el(id).onchange=()=>load(id);
  el('search').oninput=()=>{page=0;render();};
  el('prev').onclick=()=>{page--;render();};
  el('next').onclick=()=>{page++;render();};
  el('example').onchange=event=>{
    const key=event.target.value;
    reset(); el('example').value=key; show(example(key));
  };
  el('export').onclick=()=>{
    if (!bundle) return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(bundle)+'\n'],{type:'application/json'}));
    const link=node('a',''); link.download='comparison.json'; link.href=url; link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  reset();
  if (location.hash==='#import') el('open').click();
})();
