// Checks the app's helper functions for the request counter, the comparison with what you hold now,
// testing a decision, doubting past winners, and the spreadsheet export. They live in their own block
// of portfolio-lab.html, so they run here without a browser.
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

// testing a decision
const held = { SPY: 6000, AAPL: 2000, CASH: 2000 };
const mv = H.applyDecision(held, 'usd', { kind: 'move', amount: 1000, from: 'SPY', to: 'QQQ' });
check('a move takes money out of one holding and puts it in another', mv.hold.SPY === 5000 && mv.hold.QQQ === 1000 && mv.hold.AAPL === 2000 && mv.hold.CASH === 2000 && mv.amount === 1000 && mv.capped === false, mv);
check('the holdings you entered are not changed', held.SPY === 6000 && !('QQQ' in held));
const all = H.applyDecision(held, 'usd', { kind: 'move', amount: 9000, from: 'AAPL', to: 'TLT' });
check('moving more than you hold moves all of it and says so', !('AAPL' in all.hold) && all.hold.TLT === 2000 && all.amount === 2000 && all.capped === true, all);
const add = H.applyDecision(held, 'usd', { kind: 'add', amount: 5000, to: 'TLT' });
check('adding new money grows the total', add.hold.TLT === 5000 && Object.values(add.hold).reduce((a, b) => a + b, 0) === 15000, add);
const sell = H.applyDecision(held, 'usd', { kind: 'sell', amount: 3000, from: 'SPY' });
check('selling moves the money to cash', sell.hold.SPY === 3000 && sell.hold.CASH === 5000, sell);
const pts = H.applyDecision({ SPY: 60, AAPL: 40 }, 'pct', { kind: 'move', amount: 10, from: 'SPY', to: 'AAPL' });
check('in percent, a move shifts percentage points', pts.hold.SPY === 50 && pts.hold.AAPL === 50, pts);
const bad = [
  [{ kind: 'add', amount: 10, to: 'SPY' }, 'pct', 'Adding new money needs your holdings in dollars.'],
  [{ kind: 'move', amount: 0, from: 'SPY', to: 'QQQ' }, 'usd', 'Enter an amount.'],
  [{ kind: 'move', amount: -5, from: 'SPY', to: 'QQQ' }, 'usd', 'Enter an amount.'],
  [{ kind: 'move', amount: 100, from: 'TLT', to: 'QQQ' }, 'usd', "You don't hold any TLT above."],
  [{ kind: 'move', amount: 100, from: 'SPY', to: 'SPY' }, 'usd', 'Pick two different holdings.'],
  [{ kind: 'sell', amount: 100, from: 'CASH' }, 'usd', 'Pick two different holdings.'],
  [{ kind: 'move', amount: 100, to: 'QQQ' }, 'usd', 'Pick what the money comes out of.'],
  [{ kind: 'move', amount: 100, from: 'SPY' }, 'usd', 'Pick where the money goes.'],
  [{ kind: 'add', amount: 100 }, 'usd', 'Pick where the new money goes.'],
  [{ kind: 'buy', amount: 100, to: 'SPY' }, 'usd', 'Pick a kind of move.'],
];
check('a move that cannot be tested gets a plain reason', bad.every(([dd, u, msg]) => H.applyDecision(held, u, dd).error === msg), bad.map(([dd, u]) => H.applyDecision(held, u, dd).error));

// doubt past winners: pull each ticker's average toward the average of all tickers
const R0 = [[0.10, 0.02, -0.01], [0.04, 0.00, 0.03], [-0.02, 0.04, 0.01], [0.08, -0.02, 0.05]];
const copy = JSON.stringify(R0);
const means = R => R[0].map((_, j) => R.reduce((a, r) => a + r[j], 0) / R.length);
const m0 = means(R0), avg = m0.reduce((a, b) => a + b, 0) / m0.length;
check('off (0) gives back the same months, untouched', H.pullToAverage(R0, 0) === R0 && H.pullToAverage(R0, NaN) === R0 && H.pullToAverage(R0, -0.5) === R0);
const half = H.pullToAverage(R0, 0.5), m5 = means(half);
check('50% moves each average halfway to the average of all tickers', m5.every((m, j) => Math.abs(m - (m0[j] - 0.5 * (m0[j] - avg))) < 1e-15), m5);
check('the average across tickers stays the same', Math.abs(m5.reduce((a, b) => a + b, 0) / 3 - avg) < 1e-15);
check("each ticker's months keep their shape: every month moves by the same amount", R0[0].every((_, j) => R0.every((r, s) => Math.abs((half[s][j] - r[j]) - (half[0][j] - R0[0][j])) < 1e-15)));
check('the input months are never changed', JSON.stringify(R0) === copy && half !== R0 && half[0] !== R0[0]);
const all1 = means(H.pullToAverage(R0, 1)), big = means(H.pullToAverage(R0, 7));
check('100% gives every ticker the same average, and more than 100% counts as 100%', all1.every(m => Math.abs(m - avg) < 1e-15) && big.every((m, j) => Math.abs(m - all1[j]) < 1e-15), all1);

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
const odd = H.exportRows({ ...model, mix: [{ name: 'VNQ', opt: 0.08, hold: 0.070555 }] }).find(r => r[0] === 'VNQ');
check('the difference is worked out from the rounded weights shown, so the columns add up', odd[3] === '7.06%' && odd[4] === '0.94%', odd);
const withMove = H.exportRows({ ...model, after: { total: 10000 },
  mix: [{ name: 'AAPL', opt: 0.3, hold: 0.2, after: 0.2 }, { name: 'SPY', opt: 0, hold: 0.6, after: 0.5 }, { name: 'QQQ', opt: 0, hold: 0, after: 0.1 }],
  figures: [{ name: 'Expected yearly return', opt: 0.295, hold: 0.166, after: 0.17, eq: 0.215, spy: 0.159 }] });
const mhead = withMove[withMove.findIndex(r => r[0] === 'Mix') + 1];
check('with a decision, the mix adds After the move columns', mhead.join('|') === 'Holding|Optimized weight|Optimized dollars|What you hold|Difference (optimized minus held)|After the move|What you hold (dollars)|Optimized at the same total (dollars)|After the move (dollars)', mhead);
check('after-the-move weights and dollars', withMove.find(r => r[0] === 'QQQ').join('|') === 'QQQ|0.00%|0|0.00%|0.00%|10.00%|0|0|1000', withMove.find(r => r[0] === 'QQQ'));
const fhead = withMove[withMove.findIndex(r => r[0] === 'Figures (measured on the real months)') + 1];
check('figures add an After the move column', fhead.join('|') === 'Measure|Optimized mix|What you hold|After the move|Equal weight|SPY' && withMove.find(r => r[0] === 'Expected yearly return').join('|') === 'Expected yearly return|29.50%|16.60%|17.00%|21.50%|15.90%', fhead);
const noHold = H.exportRows({ ...model, hold: null, amount: 0, spy: false, bt: null, proj: null });
check('without holdings, an amount, SPY, a test or a projection, those columns and sections are left out',
  noHold[noHold.findIndex(r => r[0] === 'Mix') + 1].join('|') === 'Holding|Optimized weight' && !noHold.some(r => /Walk-forward|could become/.test(r[0] || '')) && noHold.at(-1).length > 0, noHold);

if (failures.length) {
  console.error(`\nFAIL: ${failures.length} check(s) failed`);
  process.exit(1);
}
console.log('\nPASS: the counter, comparison, decision, doubt and export helpers work as described');
