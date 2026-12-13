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

// import holdings from a brokerage file. The samples follow each brokerage's column layout, with made-up numbers.
const fidelity = [
  'Account Number,Account Name,Symbol,Description,Quantity,Last Price,Last Price Change,Current Value,Today\'s Gain/Loss Dollar,Today\'s Gain/Loss Percent,Total Gain/Loss Dollar,Total Gain/Loss Percent,Percent Of Account,Cost Basis Total,Average Cost Basis,Type',
  'Z12345678,Individual,SPAXX**,HELD IN MONEY MARKET,,,,$2100.55,,,,,2.49%,,,Cash,',
  'Z12345678,Individual,VTI,VANGUARD INDEX FDS VANGUARD TOTAL STK MKT ETF,150,$290.10,+$1.20,$43515.00,+$180.00,+0.42%,+$9000.00,+26.07%,51.6%,$34515.00,$230.10,Cash,',
  'Z12345678,Individual,BRKB,BERKSHIRE HATHAWAY INC COM USD0.0033 CLASS B,10,$500.00,-$2.00,$5000.00,-$20.00,-0.40%,+$1000.00,+25.00%,5.9%,$4000.00,$400.00,Cash,',
  'Z12345678,Individual,Pending Activity,,,,,$-250.00,,,,,,,,,',
  '987654321,ROTH IRA,VTI,VANGUARD INDEX FDS VANGUARD TOTAL STK MKT ETF,50,$290.10,+$1.20,"$14,505.00",+$60.00,+0.42%,+$3000.00,+26.07%,60%,$11505.00,$230.10,Cash,',
  '987654321,ROTH IRA,912828XY1,UNITED STATES TREAS NOTE 2.5% 05/15/2030,5000,$98.00,,$4900.00,,,,,,,,Cash,',
  '987654321,ROTH IRA,FDRXX**,HELD IN MONEY MARKET,,,,$900.00,,,,,,,,Cash,',
  '', '"The data and information in this spreadsheet is provided to you solely for your use and is not for distribution."', '"Date downloaded 12/13/2026 4:15 PM ET"'].join('\r\n');
const f = H.parseHoldings(fidelity);
check('Fidelity: holdings are added up across accounts', f.source === 'Fidelity' && f.holdings.VTI === 58020 && f.holdings.BRKB === 5000 && f.count === 2, f);
check('Fidelity: money market funds count as cash', f.cash === 3000.55 && f.total === 66020.55, f);
check('Fidelity: pending activity and a Treasury note are left out and named', f.skipped.map(x => x.reason).join('|') === 'not a holding|looks like a bond or CD', f.skipped);
const schwab = ['"Positions for account Individual ...123 as of 03:15 PM ET, 2026/12/13"', '',
  '"Symbol","Description","Qty (Quantity)","Price","Price Chng $ (Price Change $)","Price Chng % (Price Change %)","Mkt Val (Market Value)","Day Chng $ (Day Change $)","Cost Basis","Asset Type",',
  '"AAPL","APPLE INC","20","$250.00","$1.00","0.4%","$5,000.00","$20.00","$3,000.00","Equity",',
  '"BRK/B","BERKSHIRE HATHAWAY CLASS B","10","$500.00","-$2.00","-0.4%","$5,000.00","-$20.00","$4,000.00","Equity",',
  '"AAPL 01/15/2027 300.00 C","CALL APPLE INC $300 EXP 01/15/27","1","$4.00","$0.00","0%","$400.00","$0.00","$350.00","Option",',
  '"Cash & Cash Investments","--","--","--","--","--","$1,234.56","$0.00","--","Cash and Money Market",',
  '"Account Total","--","--","--","--","--","$11,634.56","$0.00","$7,350.00","--",'].join('\n');
const sc = H.parseHoldings(schwab);
check('Schwab: title line skipped, quoted values with commas read', sc.source === 'Schwab' && sc.holdings.AAPL === 5000 && sc.holdings['BRK-B'] === 5000 && sc.count === 2, sc);
check('Schwab: cash row is cash, the total row is not counted, an option is left out', sc.cash === 1234.56 && sc.total === 11234.56 && sc.skipped.length === 1 && sc.skipped[0].reason === 'not a stock or fund symbol', sc);
const vanguard = ['Account Number,Investment Name,Symbol,Shares,Share Price,Total Value,',
  '12345678,VANGUARD TOTAL STOCK MARKET INDEX FUND ADMIRAL,VTSAX,100.123,140.5,14067.28,',
  '12345678,VANGUARD TOTAL BOND MARKET ETF,BND,40,72.5,2900,',
  '12345678,VANGUARD FEDERAL MONEY MARKET FUND,VMFXX,500,1,500,', '', '',
  'Account Number,Trade Date,Settlement Date,Transaction Type,Transaction Description,Investment Name,Symbol,Shares,Share Price,Principal Amount,Commissions and Fees,Net Amount,Accrued Interest,Account Type,',
  '12345678,2026-11-01,2026-11-01,Dividend,Dividend Received,VANGUARD TOTAL BOND MARKET ETF,BND,1.2,72,86.4,0,86.4,0,CASH,'].join('\n');
const vg = H.parseHoldings(vanguard);
check('Vanguard: holdings read, the transactions section below them ignored', vg.source === 'Vanguard' && vg.holdings.VTSAX === 14067.28 && vg.holdings.BND === 2900 && vg.cash === 500 && vg.total === 17467.28, vg);
const generic = H.parseHoldings('Ticker\tShares\tPrice\nvoo\t10\t600\nqqq\t5\t500.50\n');
check('any sheet with a ticker, shares and a price works, tab-separated too', generic.holdings.VOO === 6000 && generic.holdings.QQQ === 2502.5 && generic.source === '', generic);
const lines = H.parseHoldings('VTI 12000\nbnd, $3,000.50\nCash 500\n');
check('plain lines work: "VTI 12000"', lines.holdings.VTI === 12000 && lines.holdings.BND === 3000.5 && lines.cash === 500 && lines.total === 15500.5, lines);
check('text without holdings is refused with a plain reason', /Couldn't find holdings/.test(H.parseHoldings('hello there\nthis is a note').error) && /Choose a file/.test(H.parseHoldings('  ').error) && /Couldn't find/.test(H.parseHoldings('Symbol,Current Value\n').error));
check('account numbers and names are never kept', !JSON.stringify(f).includes('Z12345678') && !JSON.stringify(f).includes('ROTH') && !JSON.stringify(vg).includes('12345678'));

// stress tests
const stx = H.stressStats([0.1, -0.2, -0.1, 0.05]);
check('a stress period gives the return over it and the lowest point along the way', Math.abs(stx.ret - (1.1 * 0.8 * 0.9 * 1.05 - 1)) < 1e-12 && Math.abs(stx.low - (0.8 * 0.9 - 1)) < 1e-12 && stx.months === 4 && H.stressStats([]) === null, stx);
check('a period that only rises has no low point', H.stressStats([0.01, 0.02]).low === 0);

// today's dollars and goals
const fin = Float64Array.from([900, 1000, 1100, 1200]);
const sim0 = { band: [{ t: 0, p10: 1000, p25: 1000, p50: 1000, p75: 1000, p90: 1000, put: 1000 }, { t: 1, p10: 1, p25: 2, p50: 3, p75: 4, p90: 5, put: 1100 }, { t: 2, p10: 900, p25: 950, p50: 1100, p75: 1150, p90: 1200, put: 1200 }], put: 1200, p10: 900, p50: 1100, p90: 1200, below: 0.75, fin };
check('no inflation leaves the results untouched', H.todaysDollars(sim0, 1000, 100, 0) === sim0);
const rv = H.todaysDollars(sim0, 1000, 100, 12.6825), dm = Math.pow(1.126825, 1 / 12);
check("today's dollars divides every value by inflation to that month", Math.abs(rv.p50 - 1100 / dm ** 2) < 1e-9 && Math.abs(rv.band[1].p50 - 3 / dm) < 1e-12 && rv.band[0].p50 === 1000 && rv.real === true);
check('what you put in is counted the same way', Math.abs(rv.put - (1000 + 100 / dm + 100 / dm ** 2)) < 1e-9 && rv.band[0].put === 1000);
check('the chance of ending below what you put in is recounted', rv.below === [...fin].filter(x => x / dm ** 2 < rv.put).length / 4);
check('the chance of reaching a goal is the share of replays at or above it', H.goalChance(fin, 1000) === 0.75 && H.goalChance(fin, 5000) === 0 && H.goalChance(fin, 0) === 1);
const G = Float64Array.from([1, 2, 0.5, 1.5]), A = Float64Array.from([10, 12, 8, 11]);
const m75 = H.monthlyFor(G, A, 1000, 2000, 0.75);
const reach = m => [0, 1, 2, 3].filter(i => 1000 * G[i] + m * A[i] >= 2000 - 1e-9).length / 4;
check('the monthly amount for a goal is the smallest that reaches it in that share of replays', reach(m75) >= 0.75 && reach(m75 - 0.01) < 0.75 && Math.abs(m75 - 100) < 1e-9, m75);
check('a goal already reached needs nothing more a month', H.monthlyFor(G, A, 1000, 400, 1) === 0);

// drift
const dr = H.drift([{ name: 'SPY', opt: 0, hold: 0.6 }, { name: 'MSFT', opt: 0.3, hold: 0 }, { name: 'GLD', opt: 0.263, hold: 0.22 }, { name: 'AAPL', opt: 0.3, hold: 0.25 }], 5);
check('drift lists holdings 5 points or more from the mix, biggest first', dr.map(x => x.name + x.diff).join() === 'SPY60,MSFT-30,AAPL-5', dr);
check('drift can be turned off', H.drift([{ name: 'SPY', opt: 0, hold: 0.6 }], 0).length === 0);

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
const withStress = H.exportRows({ ...model, stress: { cols: ['Optimized mix', 'SPY'], rows: [{ name: '2008 financial crisis (Nov 2007 – Feb 2009)', cells: [{ ret: -0.403, low: -0.41 }, null] }] } });
const si = withStress.findIndex(r => /^Stress tests/.test(r[0] || ''));
check('the export lists each stress period with its return and lowest point, or says prices are missing', si > 0 && withStress[si + 1].join('|') === 'Period|Optimized mix|Optimized mix, lowest point|SPY|SPY, lowest point' && withStress[si + 2].join('|') === '2008 financial crisis (Nov 2007 – Feb 2009)|-40.30%|-41.00%|no prices then|', withStress.slice(si, si + 3));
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
