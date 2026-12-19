// Checks the math around Portfolio Lab's optimizer against the Python answers in math_cases.json: expected returns,
// the scenarios the optimizer sees, the mix it picks from them, the steadier mix (the average over many halves of the
// months, and how often each ticker was picked), and the outcome range. It loads the functions straight from the app's HTML, so
// it tests exactly what users run.
// Usage: node check_math.js   (after: python make_math_cases.py)
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'skills', 'portfolio-lab', 'assets', 'portfolio-lab.html'), 'utf8');
const cut = (from, to) => {
  const a = html.indexOf(from), b = html.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('Could not find this part of the app HTML: ' + from);
  return html.slice(a, b);
};
globalThis.window = {};
new Function(cut('/* Portfolio Lab helpers', '</script>'))();
new Function(cut('/* javascript-lp-solver 0.4.24', '</script>'))();
const H = window.PLH;
const app = new Function('PLH', [
  cut('function cvarHist', 'function stats('),                      // the optimizer
  cut('const BW=0.01,', 'const tick=()=>new Promise'),              // scenarios
  cut('function mulberry(a){return PLH', '/* simulate(), shown in today'),   // the outcome range
  'return { solve, riskScale, perOf, genScen, scenFor, steadyParts, steadyPick, simulate, simFactors };',
].join('\n'))(H);

const ref = JSON.parse(fs.readFileSync(path.join(__dirname, 'math_cases.json'), 'utf8'));
const failures = [];
const gap = (a, b) => Math.max(...[].concat(a).map((x, i) => Math.abs(x - [].concat(b)[i]) / Math.max(1, Math.abs([].concat(b)[i]))));
const check = (name, worst, limit) => {
  const ok = worst <= limit;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: largest gap ${worst.toExponential(1)}`);
  if (!ok) failures.push(name);
};
const doubtOf = k => (k === 'auto' ? 'auto' : Number(k));

// expected returns
for (const [k, want] of Object.entries(ref.expected)) {
  const got = H.expected(ref.R, ref.rc, doubtOf(k));
  check(`expected returns, doubt ${k}`, Math.max(gap(got.mu, want.mu), gap(got.prior, want.prior), gap(got.keep, want.keep), gap(got.past, want.past),
    gap([got.muC, got.pastC, got.rf], [want.muC, want.pastC, want.rf])), 1e-12);
  check(`how unsure a mix's average is, doubt ${k}`, gap(H.meanDoubt(ref.series, doubtOf(k)), ref.mean_doubt[k]), 1e-12);
}
check('scenarios per month for each length of history', gap(Object.keys(ref.per_month).map(m => app.perOf(+m)), Object.values(ref.per_month)), 0);

// generated scenarios: the same random numbers, month by month
const g = app.genScen(ref.R, ref.rc, ref.generated.seed);
const colSums = ref.R[0].map((_, j) => g.R.reduce((a, r) => a + r[j], 0));
check('generated scenarios', Math.max(g.R.length === ref.generated.count ? 0 : 1, gap(g.R[0], ref.generated.rows[0]), gap(g.R[1], ref.generated.rows[1]), gap(g.R[2], ref.generated.rows[2]),
  gap(g.R.at(-1), ref.generated.rows[3]), gap(colSums, ref.generated.column_sums), gap(g.rc.reduce((a, b) => a + b, 0), ref.generated.cash_sum)), 1e-11);
const pairs = g.R.every((r, i) => i % 2 || r.every((x, j) => Math.abs(Math.log1p(x) + Math.log1p(g.R[i + 1][j]) - 2 * Math.log1p(ref.R[Math.floor(i / (g.R.length / ref.R.length))][j])) < 1e-12));
check('every month is used the same number of times, in mirrored pairs', pairs ? 0 : 1, 0);

// the scenarios the optimizer sees, and the mix it picks from them
for (const m of ref.mixes) {
  const Sc = app.scenFor(ref.R, ref.rc, 7, m.scenarios, m.doubt), scale = app.riskScale(Sc.R, 0.95);
  const means = Sc.R[0].map((_, j) => Sc.R.reduce((a, r) => a + r[j], 0) / Sc.R.length);
  const name = `${m.scenarios === 'hist' ? 'real months' : 'generated'}, doubt ${m.doubt}, risk ${m.lam}`;
  check(`scenarios: ${name}`, Math.max(Sc.R.length === m.count ? 0 : 1, gap(Sc.R[0], m.first_row), gap(Sc.R.at(-1), m.last_row), gap(Sc.rc[0], m.cash_first), gap(scale, m.scale), gap(means, Sc.E.mu)), 1e-11);
  const r = app.solve(Sc.R, { lam: m.lam, wmax: m.wmax, cmax: m.cmax, rc: Sc.rc, scale });
  if (!r.ok) { failures.push('no mix for ' + name); continue; }
  check(`mix: ${name}`, Math.abs(m.lam * scale * r.cvar - r.ret - m.objective), 1e-7);
}

// the steadier mix: the splits, a half's expected returns, every half's best mix, the average, and how often each ticker was picked
check('the number of splits and their fixed draw', Math.abs(H.PAIRS - ref.halves.pairs) + Math.abs(H.SPLIT_SEED - ref.halves.seed), 0);
const fingerprint = h => { let f = 0n; h.forEach((half, i) => half.forEach((x, k) => { f = (f + BigInt(i + 1) * BigInt(k + 1) * BigInt(x + 1)) % 1000000007n; })); return Number(f); };
for (const [m, want] of Object.entries(ref.halves.lists)) {
  const h = H.halves(+m);
  check(`splits of ${m} months`, Math.max(h.length === want.count ? 0 : 1, gap(h[0], want.first), fingerprint(h) === want.fingerprint ? 0 : 1), 0);
}
const other = ref.halves.other;
check('splits with another count and draw', gap(H.halves(other.months, other.pairs, other.seed).flat(), other.lists.flat()), 0);
const firstHalf = H.halves(ref.R2.length)[0], cashNow = H.expected(ref.R2, ref.rc2, 'auto').rf;
for (const [k, want] of Object.entries(ref.expected_half)) {
  const got = H.expected(firstHalf.map(i => ref.R2[i]), firstHalf.map(i => ref.rc2[i]), doubtOf(k), { rf: cashNow, months: ref.R2.length });
  check(`expected returns of a half, doubt ${k}`, Math.max(gap(got.mu, want.mu), gap(got.prior, want.prior), gap(got.keep, want.keep),
    gap([got.muC, got.pastC, got.rf], [want.muC, want.pastC, want.rf])), 1e-12);
}
for (const m of ref.steady) {
  const R = ref.R2.slice(-m.months), rc = ref.rc2.slice(-m.months), parts = app.steadyParts(R, rc, 7, m.scenarios, m.doubt);
  const name = `${m.months} months, ${m.scenarios === 'hist' ? 'real months' : 'generated'}, doubt ${m.doubt}, risk ${m.lam}`;
  const each = parts.map(p => app.solve(p.R, { lam: m.lam, wmax: m.wmax, cmax: m.cmax, rc: p.rc, scale: p.scale }));
  if (parts.length !== m.objectives.length || each.some(r => !r.ok)) { failures.push('no steadier mix for ' + name); continue; }
  check(`steadier mix, every half as good as Python's: ${name}`, Math.max(...each.map((r, i) => Math.abs(m.lam * parts[i].scale * r.cvar - r.ret - m.objectives[i]))), 1e-7);
  // Two different mixes can be equally good for a half. Two solvers may then each pick one.
  const ties = each.filter((r, i) => gap([...r.w, r.cash], m.halves[i]) > 1e-6).length;
  check(`steadier mix, halves with a different, equally good mix (${ties} of ${each.length}): ${name}`, ties, each.length / 50);
  const got = app.steadyPick(parts, { lam: m.lam, wmax: m.wmax, cmax: m.cmax }), n = each.length, N = each[0].w.length;
  const own = Array.from({ length: N + 1 }, (_, j) => each.reduce((a, r) => a + (j < N ? r.w[j] : r.cash), 0) / n);
  const held = Array.from({ length: N + 1 }, (_, j) => each.filter(r => (j < N ? r.w[j] : r.cash) > H.HELD).length / n);
  check(`steadier mix, the average of its halves and how often each ticker was picked: ${name}`, Math.max(gap([...got.w, got.cash], own), gap(got.freq, held)), 1e-12);
  check(`steadier mix, the same as Python's: ${name}`, Math.max(gap([...got.w, got.cash], [...m.weights, m.cash]), gap(got.freq, m.picked)), 1e-6 + ties / n);
}

// the outcome range
ref.replays.forEach((x, i) => {
  const rets = x.sd ? { r: x.r, sd: x.sd } : x.r, s = app.simulate(rets, x.months, x.amount, x.monthly), f = app.simFactors(rets, x.months), a = x.answer;
  check(`outcome range ${i + 1}`, Math.max(gap([s.p10, s.p50, s.p90, s.below], [a.p10, a.p50, a.p90, a.below]),
    gap([f.G[0], f.G[1999], f.G.reduce((p, q) => p + q, 0)], a.G), gap([f.A[0], f.A[1999], f.A.reduce((p, q) => p + q, 0)], a.A)), 1e-9);
});
const plain = app.simulate(ref.series, 24, 500, 0), same = app.simulate({ r: ref.series, sd: 0 }, 24, 500, 0);
check('with no doubt about the average, the replays are the plain ones', gap([plain.p10, plain.p50, plain.p90], [same.p10, same.p50, same.p90]), 0);

if (failures.length) {
  console.error(`\nFAIL: ${failures.length} check(s) did not match the Python answers`);
  process.exit(1);
}
console.log("\nPASS: the app's expected returns, scenarios, mixes, steadier mixes and outcome ranges match the Python answers");
