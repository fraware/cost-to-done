/* Hypothetical scenarios only. All calculations run locally. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const fields = [
    ['cost', 'Cost per attempt ($)', 0, 1000000, 8],
    ['success', 'First pass probability (%)', 0, 100, 4],
    ['delta', 'Change per retry (pp)', -100, 100, 4]
  ];
  const defaults = [['0.05','10','0'], ['0.16','65','5'], ['0.60','92','0']];
  const names = ['Setup A', 'Setup B', 'Setup C'];
  const max = byId('max');
  const floor = byId('floor');
  const share = byId('share');
  const insight = byId('insight');
  const message = byId('message');
  const controls = [max, floor];
  const unit = 1000000n; // 100.0000 percent
  const usd = 100000000n;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  // Parse user decimals directly. Never coerce an empty field to zero.
  function units(input) {
    const digits = Number(input.dataset.digits);
    const raw = input.value;
    if (!input.validity.valid || raw.length > 24 ||
        !/^-?(?:\d+\.?\d*|\.\d+)$/.test(raw)) return null;
    const [whole, fraction = ''] = raw.split('.');
    if (fraction.length > digits) return null;
    const value = BigInt(whole + fraction.padEnd(digits, '0'));
    const scale = 10n ** BigInt(digits);
    return value >= BigInt(input.min)*scale && value <= BigInt(input.max)*scale ? value : null;
  }

  // Keep the probability of reaching a trial and the expected attempt
  // count over a common denominator. Round only when formatting for display.
  function project([price, first, change]) {
    let denominator = 1n, reach = 1n, attempts = 0n;
    for (let i = 0n; i < BigInt(max.value); i++) {
      const p = first + i*change;
      attempts = (attempts + reach)*unit;
      reach *= unit - (p < 0n ? 0n : p > unit ? unit : p);
      denominator *= unit;
    }
    return {spend: price*attempts, passes: denominator-reach, denominator};
  }

  function rounded(n, d, digits) {
    const scaled = (2n*n*10n**BigInt(digits) + d)/(2n*d);
    const text = scaled.toString().padStart(digits+1, '0');
    return text.slice(0, -digits) + '.' + text.slice(-digits);
  }

  function money(n, d) {
    if (n > 0n && n < 10000n*d) return '<$0.0001';
    return '$' + rounded(n, usd*d, n < usd*d ? 4 : 2);
  }

  const panels = defaults.map((values, i) => {
    const panel = element('section', '', 'panel');
    panel.setAttribute('aria-label', names[i]);
    panel.append(element('b', names[i], 'name'));
    const inputs = fields.map(([key, title, min, maxValue, digits], j) => {
      const field = element('div', '', 'field');
      const input = document.createElement('input');
      Object.assign(input, {id: 'f-'+i+'-'+key, type:'number', min, max:maxValue,
        step:'any', required:true, defaultValue:values[j]});
      input.dataset.digits = digits;
      const label = element('label', title);
      label.htmlFor = input.id;
      const error = element('small', '');
      error.id = input.id+'-error';
      input.setAttribute('aria-describedby', error.id);
      field.append(label, input, error);
      panel.append(field);
      controls.push(input);
      return input;
    });
    const output = element('div', '', 'result');
    panel.append(output);
    byId('panels').append(panel);
    return {panel, inputs, output};
  });

  function validate(input) {
    const value = units(input);
    input.setAttribute('aria-invalid', String(value === null));
    byId(input.id+'-error').textContent = value === null
      ? 'Enter '+input.min+' to '+input.max+' with up to '+input.dataset.digits+' decimal places.' : '';
    return value;
  }

  function update() {
    const minimum = validate(floor);
    let valid = minimum !== null;
    let best = null, winners = [];
    panels.forEach(({panel, inputs, output}, i) => {
      panel.classList.remove('winner');
      const values = inputs.map(validate);
      if (values.includes(null)) {
        valid = false;
        output.textContent = 'Incomplete setup';
        return;
      }
      const result = project(values);
      const {passes, spend, denominator} = result;
      const eligible = minimum !== null && passes > 0n && passes*unit >= minimum*denominator;
      const pct = rounded(passes*100n, denominator, 2);
      const shown = passes && pct === '0.00' ? '<0.01' :
        passes < denominator && pct === '100.00' ? '>99.99' : pct;
      output.replaceChildren(element('small', 'Expected cost / completion'),
        element('strong', passes ? money(spend, passes) : 'Undefined'),
        element('span', shown+'% completed · '+money(spend, denominator)+' / start', 'detail'));
      if (!eligible) {
        if (minimum !== null && passes > 0n) output.append(element('small','Below target'));
        return;
      }
      const difference = best ? spend*best.passes - best.spend*passes : -1n;
      if (difference < 0n) { best = result; winners = [i]; }
      else if (difference === 0n) winners.push(i);
    });
    share.disabled = !valid;
    if (!valid) insight.textContent = 'Complete all fields to compare setups.';
    else if (!best) insight.textContent = 'No setup has a positive completion probability that meets the target.';
    else {
      winners.forEach(i => panels[i].panel.classList.add('winner'));
      insight.textContent = winners.map(i => names[i]).join(' and ') +
        (winners.length > 1 ? ' tie for' : ' has') +
        ' the lowest expected cost per completion at the selected target. Comparisons use unrounded values.';
    }
  }

  // Fragment values never enter HTTP requests. Restore all 11 fields or none.
  function restore() {
    controls.forEach(input => { input.value = input === max ? '3' : input.defaultValue; });
    message.textContent = '';
    if (location.hash.startsWith('#v1=')) {
      const data = location.hash.slice(4).split(',');
      if (data.length === controls.length && /^[1-5]$/.test(data[0]) &&
          controls.slice(1).every((input, i) => {
            const copy = input.cloneNode();
            copy.value = data[i+1];
            return units(copy) !== null;
          })) {
        controls.forEach((input, i) => { input.value = data[i]; });
      } else message.textContent = 'Invalid scenario link. Showing the defaults.';
    }
    update();
  }

  function clearLink() {
    if (location.hash.startsWith('#v1=')) history.replaceState(null, '', location.pathname+location.search);
    message.textContent = '';
  }
  controls.forEach(input => input.addEventListener('input', () => { clearLink(); update(); }));
  byId('reset').addEventListener('click', () => { clearLink(); restore(); });
  share.addEventListener('click', async () => {
    const hash = '#v1='+controls.map(input => input.value).join(',');
    history.replaceState(null, '', hash);
    try {
      await navigator.clipboard.writeText(location.href);
      if (location.hash === hash) message.textContent = 'Scenario link copied.';
    } catch {
      if (location.hash === hash) message.textContent = 'Copy the scenario link from the address bar.';
    }
  });
  window.addEventListener('hashchange', restore);
  restore();
})();
