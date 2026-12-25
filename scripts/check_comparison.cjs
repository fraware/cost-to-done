/* Browser acceptance checks, using actual Harbor folder selection and downloads. */
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const base = process.env.CTD_SITE_URL || 'http://127.0.0.1:8765';
const out = process.env.CTD_SCREENSHOTS || 'website-screenshots';

async function main(){
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ctd-'));
  const browser=await chromium.launch({executablePath:process.env.CTD_CHROMIUM});
  try {
    fs.mkdirSync(out,{recursive:true});
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror', e=>errors.push(e.stack));
    page.on('response', r=>{if(r.status()>=400)errors.push(r.url());});
    await page.goto(base+'/compare.html',{waitUntil:'networkidle'});
    await page.evaluate(()=>document.fonts.ready);
    await page.route('**/*',route=>{errors.push(route.request().url());return route.abort();});
    const counts=()=>page.locator('#groups strong').allTextContents();
    for (const [width,height] of [[320,800],[390,844],[768,1024],[1440,1000]]) {
      await page.setViewportSize({width,height});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      assert.deepEqual(await counts(),['500','58','21','54','359','8']);
      await page.screenshot({path:path.join(out,'compare-'+width+'.png')});
    }
    for (const key of ['01','02','03','12','13','23']) {
      await page.selectOption('#example',key);
      const values=(await counts()).map(Number);
      assert.equal(values.slice(1).reduce((a,b)=>a+b),500);
    }
    await page.locator('#groups button').nth(2).click();
    assert.match(await page.innerText('#count'),/of 21/);
    await page.click('#next');
    assert.match(await page.innerText('#count'),/13–21/);
    await page.fill('#search','missing-id');
    assert.equal(await page.innerText('#count'),'No matching tasks');
    await page.selectOption('#example','demo');
    assert.match(await page.innerText('#summary'),/\$0.20/);
    await page.click('#open');
    const raw=JSON.parse(fs.readFileSync('tests/fixtures/harbor-026-oracle.json'));
    const record = (job,i) => path.join(tmp,job,String(i),'result.json');
    for (const job of ['left','right']) {
      for(let i=0;i<3;i++){
        const file=record(job,i);
        fs.mkdirSync(path.dirname(file),{recursive:true});
        const data={...raw,task_name:'<private>'+i,agent_result:{cost_usd:'0.10'},
          verifier_result:{rewards:{reward:Number(i===0)}}};
        if(i===2)data.exception_info={reason:'test'};
        if(i===1 && job==='right')data.agent_result=null;
        fs.writeFileSync(file,JSON.stringify(data));
      }
      fs.writeFileSync(path.join(tmp,job,'result.json'),'{"n_total_trials":3}');
      await page.setInputFiles('#'+job,path.join(tmp,job));
    }
    await page.waitForSelector('#results',{timeout:5000});
    assert.deepEqual(await counts(),['3','1','0','0','1','1']);
    assert.match(await page.innerText('#summary'),/\$0.30/);
    assert.match(await page.innerText('#summary'),/Unavailable/);
    assert.equal(await page.locator('private').count(),0);
    const save=async()=>{
      const [d]=await Promise.all([page.waitForEvent('download'),page.click('#export')]);
      return fs.readFileSync(await d.path(),'utf8');
    };
    const saved=await save();
    assert.ok(!saved.includes('exception_info'));
    const upload=async content=>page.setInputFiles('#bundle',{name:'data.json',mimeType:'application/json',buffer:Buffer.from(content)});
    await upload(saved);
    await page.waitForFunction(()=>document.querySelector('#origin').textContent.includes('Local file'));
    assert.equal(await save(),saved);
    const broken=JSON.parse(saved);
    broken.jobs[0].rows[0][1]='1'.repeat(64);
    await upload(JSON.stringify(broken));
    await page.getByText(/fingerprints differ/).waitFor();
    assert.ok(await page.isDisabled('#export'));
    await page.click('#clear');
    assert.ok(!(await page.innerText('body')).includes('<private>'));
    assert.deepEqual(errors,[]);
    console.log('Comparison checks passed');
  } finally {await browser.close();fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
