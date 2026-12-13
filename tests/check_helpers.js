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

// add money without selling: split new money to end as close as possible to the optimized mix
const tgt = { syms: ['SPY', 'QQQ', 'TLT', 'GLD'], w: [0.4, 0.3, 0.2, 0.1], cash: 0 };
const sumv = o => Object.values(o).reduce((a, b) => a + b, 0);
const p1 = H.newMoneyPlan({ SPY: 2000, QQQ: 1000 }, tgt, 7000, false);
check('with nothing above target, new money reaches the target mix exactly', p1.hold.SPY === 4000 && p1.hold.QQQ === 3000 && p1.hold.TLT === 2000 && p1.hold.GLD === 1000 && sumv(p1.buys) === 7000 && !p1.error, p1);
const held2 = { SPY: 9000, QQQ: 500, TLT: 500 };
const p2 = H.newMoneyPlan(held2, tgt, 3000, false), T2 = 13000, t2 = { SPY: 5200, QQQ: 3900, TLT: 2600, GLD: 1300 };
check('nothing is sold, and only whole dollars go into tickers', Object.entries(p2.buys).every(([k, v]) => v >= 0 && Number.isInteger(v)) && Object.keys(held2).every(k => p2.hold[k] >= held2[k]), p2.buys);
check('every dollar is placed: the new total is the old total plus the new money', Math.abs(sumv(p2.hold) - (sumv(held2) + 3000)) < 1e-9 && sumv(p2.buys) === 3000 && p2.amount === 3000 && p2.invested === 3000);
check('a holding already above its target gets nothing', !('SPY' in p2.buys));
const gap = k => t2[k] - p2.hold[k], funded = Object.keys(p2.buys);
check('it fills the biggest gaps first: every holding that gets money ends the same dollars short of its target', funded.length >= 2 && funded.every(k => Math.abs(gap(k) - gap(funded[0])) <= 1) && ['QQQ', 'TLT', 'GLD'].filter(k => !funded.includes(k)).every(k => gap(k) <= gap(funded[0]) + 1), { buys: p2.buys, gaps: funded.map(gap) });
// no other way to split the same money without selling ends closer (sum of squared dollar gaps)
const ssq = o => Object.keys(t2).reduce((a, k) => a + (t2[k] - (o[k] || 0)) ** 2, 0);
let rnd = 7; const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
let better = 0;
for (let i = 0; i < 2000; i++) { const r = ['QQQ', 'TLT', 'GLD', 'SPY'].map(() => rand()), tot = r.reduce((a, b) => a + b, 0), o = { ...held2 };
  ['QQQ', 'TLT', 'GLD', 'SPY'].forEach((k, j) => { o[k] = (o[k] || 0) + 3000 * r[j] / tot }); if (ssq(o) < ssq(p2.hold) - 4) better++ }
check('no random split of the same money ends closer to the optimized mix', better === 0, better);
const p3 = H.newMoneyPlan({ SPY: 1000, CASH: 4000 }, tgt, 1000, true);
check('with "invest the cash you hold", that cash is put to work too', p3.usedCash === 4000 && p3.invested === 5000 && p3.buys.CASH === -4000 && !('CASH' in p3.hold) && Math.abs(sumv(p3.hold) - 6000) < 1e-9 && sumv(p3.buys) === 1000, p3);
const p4 = H.newMoneyPlan({ SPY: 1000, CASH: 4000 }, tgt, 1000, false);
check('without it, the cash you hold stays where it is', p4.hold.CASH === 4000 && !('CASH' in p4.buys) && sumv(p4.buys) === 1000, p4);
const p5 = H.newMoneyPlan({}, { syms: ['A', 'B', 'C'], w: [1 / 3, 1 / 3, 1 / 3], cash: 0 }, 100, false);
check('rounding to whole dollars never loses or adds a dollar', sumv(p5.buys) === 100 && Object.values(p5.buys).every(Number.isInteger), p5.buys);
const p6 = H.newMoneyPlan({ SPY: 100 }, { syms: ['SPY', 'TLT'], w: [0.5, 0.3], cash: 0.2 }, 1000, false);
check("the optimized mix's cash share counts as a place for new money", Math.abs(p6.hold.CASH - 220) < 0.01 && p6.hold.SPY === 550 && p6.hold.TLT === 330, p6);
check('new money needs an amount and a ready mix', H.newMoneyPlan({}, tgt, 0).error === 'Enter an amount.' && H.newMoneyPlan({}, null, 100).error === "Your mix isn't ready yet.");
const dn = H.applyDecision(held2, 'usd', { kind: 'nosell', amount: 3000 }, tgt);
check('Test a decision can run the plan', JSON.stringify(dn.buys) === JSON.stringify(p2.buys) && H.applyDecision(held2, 'pct', { kind: 'nosell', amount: 10 }, tgt).error === 'Adding new money needs your holdings in dollars.');
check('distance from the optimized mix is half the sum of the weight differences', Math.abs(H.offMix([0.6, 0.4, 0, 0], 0, [0.4, 0.3, 0.2, 0.1], 0) - 0.3) < 1e-12 && H.offMix([0.4, 0.3, 0.2, 0.1], 0, [0.4, 0.3, 0.2, 0.1], 0) === 0);

// a one-time cost of a move
const ser = { g: [10000, 11000, 12100], sum: { end: 12100, cagr: Math.pow(1.21, 6) - 1, worst: 0.1, dd: 0 } };
const cs = H.applyCost(ser, 0.02);
check('a one-time cost lowers the whole line by that share', Math.abs(cs.g[0] - 9800) < 1e-9 && Math.abs(cs.sum.end - 11858) < 1e-9 && cs.sum.worst === 0.1 && cs.sum.dd === 0, cs);
check('and the yearly rate counts it against the $10,000 put in', Math.abs(cs.sum.cagr - (Math.pow(11858 / 10000, 12 / 2) - 1)) < 1e-12 && H.applyCost(ser, 0) === ser);

// what changed since last month
const prevS = { month: '2026-10', mix: { AAPL: 0.28, MSFT: 0.3, NVDA: 0.09, GLD: 0.33 }, figures: { expected_yearly_return: 0.281, avg_return_worst_5pct_of_months: -0.087, yearly_swings_volatility: 0.17 }, settings: { tickers: ['AAPL', 'MSFT', 'NVDA', 'GLD', 'XOM'], risk_dial: 45, max_per_holding_percent: 30, cash_allowed_percent: 0, history_years: 10, scenarios: 'x' } };
const curS = { month: '2026-11', mix: { AAPL: 0.3, MSFT: 0.3, NVDA: 0.111, GLD: 0.263, JPM: 0.026 }, figures: { expected_yearly_return: 0.295, avg_return_worst_5pct_of_months: -0.088, yearly_swings_volatility: 0.181 }, settings: { tickers: ['AAPL', 'MSFT', 'NVDA', 'GLD', 'JPM'], risk_dial: 50, max_per_holding_percent: 30, cash_allowed_percent: 0, history_years: 10, scenarios: 'x', doubt_past_winners_percent: 0, yearly_account_fee_percent: 0 } };
const md = H.monthDiff(prevS, curS);
check('the biggest weight changes come first, unchanged ones are left out', md.rows.map(r => r.ticker).join() === 'GLD,JPM,NVDA,AAPL' && Math.abs(md.rows[0].change + 0.067) < 1e-12, md.rows);
check('figures then and now', md.figures.length === 3 && md.figures[0].then === 0.281 && md.figures[0].now === 0.295);
check('changed settings are named, and settings older snapshots lack count as off', md.settings.map(x => x.name).join() === 'Tickers,Risk dial' && md.settings[0].now === 'JPM' && md.settings[0].then === 'XOM' && md.settings[1].then === 45, md.settings);
check('no snapshot, no comparison', H.monthDiff(null, curS) === null);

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
const withPlan = H.exportRows({ ...model, after: { total: 13000, adds: true }, mix: [{ name: 'QQQ', opt: 0.3, hold: 0.05, after: 0.2, add: 2100 }] });
const phead = withPlan[withPlan.findIndex(r => r[0] === 'Mix') + 1];
check('a plan adds an Added column before After the move', phead.slice(-2).join('|') === 'Added (dollars)|After the move (dollars)' && withPlan.find(r => r[0] === 'QQQ').slice(-2).join('|') === '2100|2600', phead);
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
console.log("\nPASS: the page's helper functions work as described");
