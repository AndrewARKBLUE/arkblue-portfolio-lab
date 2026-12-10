// Checks Portfolio Lab's in-browser optimizer against the CVXPY reference answers in cases.json.
// It loads the optimizer functions straight from the app's HTML, so it tests exactly what users run.
// Usage: node check_optimizer.js   (after: python make_cases.py). It uses the copy of javascript-lp-solver stored in the page.
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'skills', 'portfolio-lab', 'assets', 'portfolio-lab.html'), 'utf8');
const start = html.indexOf('function cvarHist');
const end = html.indexOf('function stats(');
if (start < 0 || end < 0) throw new Error('Could not find the optimizer functions in the app HTML');

const solverStart = html.indexOf('/* javascript-lp-solver 0.4.24');
const solverEnd = html.indexOf('</script>', solverStart);
if (solverStart < 0 || solverEnd < 0) throw new Error('Could not find the solver stored in the app HTML');
globalThis.window = {};
new Function(html.slice(solverStart, solverEnd))();
if (!window.solver || typeof window.solver.Solve !== 'function') throw new Error('The stored solver did not load');
const { solve } = new Function(html.slice(start, end) + '\nreturn { solve, cvarHist, riskScale };')();

const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'cases.json'), 'utf8'));
let worst = 0;
let count = 0;
for (const set of data) {
  for (const k of set.cases) {
    const t0 = Date.now();
    const r = solve(set.R, { lam: k.lam, wmax: k.wmax, cmax: k.cmax, rc: set.rc, scale: set.scale });
    if (!r.ok) throw new Error(`No solution for lam ${k.lam}`);
    const objective = k.lam * set.scale * r.cvar - r.ret;
    const gap = Math.abs(objective - k.objective);
    const weightGap = Math.max(...r.w.map((x, j) => Math.abs(x - k.weights[j])), Math.abs(r.cash - k.cash));
    worst = Math.max(worst, gap);
    count++;
    console.log(`${set.R[0].length} assets, ${set.R.length} months, risk ${k.lam}: objective gap ${gap.toExponential(1)}, largest weight gap ${weightGap.toFixed(4)}, ${Date.now() - t0} ms`);
  }
}
console.log(`\n${count} cases, worst objective gap ${worst.toExponential(1)}`);
if (worst > 1e-7) {
  console.error('FAIL: the browser optimizer does not match CVXPY');
  process.exit(1);
}
console.log('PASS: the browser optimizer matches CVXPY');
