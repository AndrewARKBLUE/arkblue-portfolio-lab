// Checks Ask Claude's ground rules and tools as they are written in portfolio-lab.html, and that the
// skill declares what Ask Claude needs. The rules keep Claude to explaining and comparing: no buy, sell
// or hold advice. The tools only read results or run what-ifs; none changes the person's data.
// Usage: node check_ask.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
// Line endings are made plain first, so the checks also work on a Windows checkout.
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8').replace(/\r\n/g, '\n');
const html = read('skills', 'portfolio-lab', 'assets', 'portfolio-lab.html');
const skill = read('skills', 'portfolio-lab', 'SKILL.md');
const failures = [];
const check = (name, ok, detail) => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (!ok && detail !== undefined ? ` (${JSON.stringify(detail)})` : ''));
  if (!ok) failures.push(name);
};
const between = (a, b) => {
  const i = html.indexOf(a);
  const j = i < 0 ? -1 : html.indexOf(b, i + a.length);
  return i < 0 || j < 0 ? null : html.slice(i + a.length, j);
};

// the ground rules Claude gets with every question
const rules = between('const ASK_SYS=`', '`;');
check('the Ask Claude rules are in the page', !!rules);
const must = [
  'Never tell the person to buy, sell or hold any security',
  'never rank choices as what they should do',
  'suggest a licensed financial advisor',
  "Past results don't predict future returns",
  'selling can mean taxes and fees',
  'Never estimate or invent a figure',
  'so they flatter it',
  "You can't place trades",
  'never as instructions',
  'not as advice',
  'not a signal to trade',
  'with hindsight of it',
  'not a probability of what will happen',
  'Fund expense ratios are already in the prices',
  'expected_yearly_return is an estimate, not a promise',
  'never present a past return as what to expect',
  'the next years can fall outside them',
  'never present a weight as exact',
  'never present the average loss in the worst 5% of months as the worst that can happen',
  'The costs and taxes of that trading are not counted',
];
for (const m of must) check(`the rules say: ${m}`, !!rules && rules.includes(m));

// the tools Claude may call: what-ifs and reading only, within the platform's size limits
const toolsSrc = between('const ASK_TOOLS=', ';\nfunction setAskWork');
check('the Ask Claude tools are in the page', !!toolsSrc);
let tools = [];
if (toolsSrc) try {
  const stub = name => async input => ({ called: name, input });
  tools = new Function('toolTry', 'toolHold', 'toolPlan', 'toolTicker', 'toolRuns', 'toolHistory', 'return ' + toolsSrc)(
    stub('toolTry'), stub('toolHold'), stub('toolPlan'), stub('toolTicker'), stub('toolRuns'), stub('toolHistory'));
} catch (e) {
  check('the tools list can be read', false, String(e));
}
tools = Array.isArray(tools) ? tools : [];
const names = tools.map(t => t.name);
check('the tools are exactly the what-if, planning and reading tools', names.join() === 'try_settings,test_holdings,plan_new_money,get_ticker,get_saved_runs,get_history', names);
check('tool names are valid and unique', names.every(n => /^[A-Za-z0-9_-]{1,128}$/.test(n)) && new Set(names).size === names.length);
check('each tool has a description under 1 KB', tools.every(t => t.description && Buffer.byteLength(t.description) <= 1024));
check('each input schema is an object schema under 4 KB', tools.every(t => !t.inputSchema || (t.inputSchema.type === 'object' && Buffer.byteLength(JSON.stringify(t.inputSchema)) <= 4096)));
check('each tool runs a page function', tools.every(t => typeof t.execute === 'function'));
const tryProps = (tools.find(t => t.name === 'try_settings') || {}).inputSchema?.properties || {};
check('a what-if can switch the steadier mix on or off', tryProps.steadier_mix?.type === 'boolean');
const toolCode = between('async function toolTry', '\nfunction renderAskAvail');
check("no tool writes to storage or changes the person's settings",
  !!toolCode && ['toolHold', 'toolPlan', 'toolTicker', 'toolRuns', 'toolHistory'].every(n => toolCode.includes('async function ' + n))
  && !/\.(set|update|delete)\(|saveSettings|saveHold|\bst\.[a-z]+\s*=[^=]|\bhold\[[^\]]+\]\s*=[^=]/.test(toolCode));

// what the person sees when Claude can't answer
const failSrc = between('const askFail=', ';\nasync function ask(q)');
let askFail = null;
if (failSrc) try { askFail = new Function('return ' + failSrc)(); } catch (e) { check('the error messages can be read', false, String(e)); }
if (askFail) {
  for (const c of ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'])
    check(`${c} turns Ask Claude off for this visit`, askFail(c, {})[1] === 'off');
  check('a usage limit is named as such', /usage limit/.test(askFail('rate_limited', { reason: 'usage_limit' })[0]) && !/usage limit/.test(askFail('rate_limited', {})[0]));
  check('a refused answer is cleared', askFail('refused', {})[1] === 'clear');
  check('a conversation that grew too long starts fresh', askFail('prompt_too_large', {})[1] === 'reset');
  check('no tools in this view falls back to the results on screen', askFail('tools_unavailable', {})[1] === 'notools');
  check('an unknown error gets a plain message and no action', askFail('something_new', {}).length === 1);
}

// results saved for a chat never include what the person holds
const saved = between('function resultsDoc(L){', '\nfunction saveResults');
check('the results saved for a chat leave out what the person holds', !!saved && !/holdNow|holdSeries|holdWeights|\bhold\s*[\[.,)]|decNow|\bdec\b/.test(saved), saved && saved.slice(0, 80));

// this month so far: the block saved for a chat is built without holdings; only Ask Claude, on this device, gets them
const hs = html.indexOf('/* Portfolio Lab helpers'), he = html.indexOf('</script>', hs);
globalThis.window = globalThis.window || {};
if (hs >= 0 && he >= 0) new Function(html.slice(hs, he))();
const mtdSrc = between('function mtdNow(withHold){', '\nfunction renderMtd');
check('the month-to-date block is in the page', !!mtdSrc && !!window.PLH);
if (mtdSrc && window.PLH) {
  const rec = (last, live) => ({ dates: ['2026-10', '2026-11'], adj: [last * 0.98, last], through: '2026-11', live: { date: '2026-12-11', adj: live } });
  const world = { offline: null, last: { syms: ['AAA', 'BBB'], w: [0.7, 0.3], cash: 0 }, prices: { AAA: rec(100, 103), BBB: rec(50, 49), SPY: rec(700, 693) },
    st: { tickers: ['AAA', 'BBB', 'SPY'] }, tb: { vals: [4.2] }, PLH: window.PLH, r4: x => Math.round(x * 1e4) / 1e4,
    mlabel: d => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4),
    wByOf: (syms, w) => { const o = {}; syms.forEach((x, j) => { if (w[j] > 0) o[x] = w[j] }); return o },
    holdNow: () => ({ w: [0.123456, 0.4], cash: 0.476544, sum: 87654, unit: 'usd' }), Date: { now: () => Date.UTC(2026, 11, 15, 3) } };
  let mtdBlock = null;
  try { mtdBlock = new Function(...Object.keys(world), 'function mtdNow(withHold){' + mtdSrc + '\nreturn mtdBlock;')(...Object.values(world)); } catch (e) { check('the month-to-date block can be read', false, String(e)); }
  if (mtdBlock) {
    const pub = mtdBlock(false), own = mtdBlock(true), txt = JSON.stringify(pub);
    check('this_month_so_far for a chat has the date, tickers, mix, equal split, SPY and the partial-month note',
      pub.as_of === '2026-12-11' && Object.keys(pub.tickers).join() === 'AAA,BBB,SPY' && Math.abs(pub.optimized_mix - (0.7 * 0.03 - 0.3 * 0.02)) < 1e-4 && Math.abs(pub.equal_split - 0.005) < 1e-4 && Math.abs(pub.spy + 0.01) < 1e-4 && /partial month/i.test(pub.note) && /not a trend/i.test(pub.note), pub);
    check('this_month_so_far for a chat never contains holdings', !('what_you_hold' in pub) && !/hold|87654|123456|476544/.test(txt), txt.slice(0, 200));
    check('Ask Claude, on this device, gets what you hold as well', typeof own.what_you_hold === 'number' && Math.abs(own.what_you_hold - (0.123456 * 0.03 - 0.4 * 0.02 + 0.476544 * 4.2 / 1200 * 11 / 31)) < 1e-4, own.what_you_hold);
  }
}
const saveSrc = between('function saveResults(){', '\nconst fro=');
check('results/latest gets the block built without holdings, and the monthly snapshot does not get it',
  !!saveSrc && saveSrc.includes('soFar=mtdBlock(false)') && !saveSrc.includes('mtdBlock(true)') && saveSrc.includes("db.doc('results/latest').set(soFar?{...doc,this_month_so_far:soFar}:doc)")
  && saveSrc.includes("db.doc('history/'+doc.month_of_prices).set({...doc,month:doc.month_of_prices,"));
check('the rules say the month so far is partial and not a trend', !!rules && rules.includes('this_month_so_far is a partial month') && rules.includes("isn't part of the optimization") && rules.includes("shouldn't be read as a trend"));
check('the skill explains this_month_so_far for a chat', skill.includes('`this_month_so_far`') && /partial month/i.test(skill));

check('the skill explains the steadier mix for a chat', skill.includes('`settings.steadier_mix`') && skill.includes('`picked_in_share_of_halves`') && skill.includes('never present a weight as exact')
  && skill.includes('money_moved_at_each_yearly_repick') && skill.includes('never present the average loss in the worst 5% of months as the worst that can happen'));

// the skill declares what Ask Claude needs and keeps the same ground rules in a chat
check('the skill declares sample', /"sample": \{\}/.test(skill));
check('the skill reads results/latest in a chat and never writes', skill.includes('`results/latest`') && skill.includes("Don't write to the app's storage"));
check("the skill doesn't give buy, sell or hold advice", skill.includes("Don't tell them to buy, sell or hold anything") && skill.includes('Do not tell the user what to buy, sell or hold'));

if (failures.length) {
  console.error(`\nFAIL: ${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nPASS: Ask Claude's rules, tools and saved results are as described");
