// Checks the app's helper functions for the request counter, the comparison with what you hold now,
// and the spreadsheet export. They live in their own block of portfolio-lab.html, so they run here
// without a browser.
// Usage: node check_helpers.js
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'skills', 'portfolio-lab', 'assets', 'portfolio-lab.html');
const html = fs.readFileSync(file, 'utf8');
const start = html.indexOf('/* Portfolio Lab helpers');
const end = html.indexOf('</script>', start);
const failures = [];
const check = (name, ok, detail) => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (!ok && detail !== undefined ? ` (${JSON.stringify(detail)})` : ''));
  if (!ok) failures.push(name);
};

if (start < 0 || end < 0) {
  console.error('FAIL: the helpers block is missing from portfolio-lab.html');
  process.exit(1);
}
globalThis.window = {};
new Function(html.slice(start, end))();
const H = window.PLH;
const near = (a, b) => Math.abs(a - b) < 1e-12;

// request counter
check('day is the local calendar date', H.day(new Date(2026, 11, 3, 23, 59)) === '2026-12-03', H.day(new Date(2026, 11, 3, 23, 59)));
check("today's count is read back", H.usedOn({ day: '2026-12-03', n: 4 }, '2026-12-03') === 4);
check("a count from another day doesn't carry over", H.usedOn({ day: '2026-12-02', n: 20 }, '2026-12-03') === 0);
check('a missing or bad count is 0', H.usedOn(null, '2026-12-03') === 0 && H.usedOn({ day: '2026-12-03', n: 'x' }, '2026-12-03') === 0);
check('the free plan allows 25 requests a day', H.LIMIT === 25);

// what you hold now
const syms = ['SPY', 'AAPL', 'QQQ'];
const d = H.holdWeights({ SPY: 6000, AAPL: 2000, CASH: 2000, XYZ: 500, QQQ: 0 }, 'usd', syms);
check('dollars become weights over the tickers with prices, plus cash', near(d.w[0], 0.6) && near(d.w[1], 0.2) && d.w[2] === 0 && near(d.cash, 0.2), d);
check('a holding that is not a ticker here is left out and named', d.ignored.join() === 'XYZ' && d.sum === 10000 && d.total === 10000, d);
const pc = H.holdWeights({ SPY: 50, AAPL: 40 }, 'pct', syms);
check('percentages that add up to 90 are scaled to 100', near(pc.w[0], 50 / 90) && near(pc.w[1], 40 / 90) && pc.sum === 90 && pc.total === null, pc);
check('nothing entered gives no comparison', H.holdWeights({}, 'usd', syms) === null && H.holdWeights({ SPY: -5, AAPL: 'abc' }, 'usd', syms) === null);

// spreadsheet text
check('CSV quotes commas, quotes and line breaks', H.toCSV([['a,b', 'say "hi"', 'x\ny', 'plain']]) === '"a,b","say ""hi""","x\ny",plain\r\n');
check('tab-separated text for pasting has no stray tabs', H.toTSV([['a\tb', 'c']]) === 'a b\tc\n');

const model = {
  exported: '2026-12-11', through: 'Nov 2026', settings: [['Tickers', 'SPY AAPL'], ['Risk dial', '50 of 100 (risk aversion 1.00)']], amount: 10000,
  hold: { total: 10000 }, spy: true,
  mix: [{ name: 'AAPL', opt: 0.3, hold: 0.2 }, { name: 'SPY', opt: 0, hold: 0.6 }, { name: 'Cash (T-bills)', opt: 0, hold: 0.2 }],
  figures: [{ name: 'Avg loss, worst 5% of months', opt: -0.088, hold: -0.071, eq: -0.088, spy: -0.092 }],
  bt: { from: 'Nov 2011', rows: [{ name: 'Your settings', end: 174321.4, cagr: 0.2, worst: -0.1, dd: -0.25 }] },
  proj: { title: 'What $10,000 could become in 10 years', rows: [{ name: 'Middle outcome', value: 120610.2 }, { name: 'Chance of ending below what you put in', value: 0.04, pct: true }] },
};
const rows = H.exportRows(model);
const first = rows.map(r => r[0]);
check('export has the title, settings, mix, figures, test and projection', ['Portfolio Lab results', 'Settings', 'Mix', 'Figures (measured on the real months)', 'Walk-forward test: $10,000 from Nov 2011', 'What $10,000 could become in 10 years'].every(x => first.includes(x)), first);
const head = rows[first.indexOf('Mix') + 1];
check('mix columns include what you hold and dollar amounts', head.join('|') === 'Holding|Optimized weight|Optimized dollars|What you hold|Difference (optimized minus held)|What you hold (dollars)|Optimized at the same total (dollars)', head);
const aapl = rows.find(r => r[0] === 'AAPL');
check('weights are plain percentages and dollars plain numbers', aapl.join('|') === 'AAPL|30.00%|3000|20.00%|10.00%|2000|3000', aapl);
const loss = rows.find(r => r[0] === 'Avg loss, worst 5% of months');
check('losses use an ordinary minus sign that spreadsheets read', loss.join('|') === 'Avg loss, worst 5% of months|-8.80%|-7.10%|-8.80%|-9.20%', loss);
check('dollar results are whole numbers', rows.find(r => r[0] === 'Your settings')[1] === '174321' && rows.find(r => r[0] === 'Middle outcome')[1] === '120610');
const noHold = H.exportRows({ ...model, hold: null, amount: 0, spy: false, bt: null, proj: null });
check('without holdings, an amount, SPY, a test or a projection, those columns and sections are left out',
  noHold[noHold.findIndex(r => r[0] === 'Mix') + 1].join('|') === 'Holding|Optimized weight' && !noHold.some(r => /Walk-forward|could become/.test(r[0] || '')) && noHold.at(-1).length > 0, noHold);

if (failures.length) {
  console.error(`\nFAIL: ${failures.length} check(s) failed`);
  process.exit(1);
}
console.log('\nPASS: the counter, comparison and export helpers work as described');
