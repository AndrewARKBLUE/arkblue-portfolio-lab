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

// the skill declares what Ask Claude needs and keeps the same ground rules in a chat
check('the skill declares sample', /"sample": \{\}/.test(skill));
check('the skill reads results/latest in a chat and never writes', skill.includes('`results/latest`') && skill.includes("Don't write to the app's storage"));
check("the skill doesn't give buy, sell or hold advice", skill.includes("Don't tell them to buy, sell or hold anything") && skill.includes('Do not tell the user what to buy, sell or hold'));

if (failures.length) {
  console.error(`\nFAIL: ${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nPASS: Ask Claude's rules, tools and saved results are as described");
