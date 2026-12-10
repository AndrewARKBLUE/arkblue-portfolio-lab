// Checks that Portfolio Lab's page is self-contained: no scripts, styles, fonts, images or frames
// from other websites, and the bundled javascript-lp-solver loads and solves a small problem.
// Usage: node check_page.js
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'skills', 'portfolio-lab', 'assets', 'portfolio-lab.html');
const html = fs.readFileSync(file, 'utf8');
const problems = [];

const patterns = [
  [/<script[^>]+src\s*=/gi, 'a <script> with src'],
  [/<link[^>]+href\s*=\s*["']?(https?:)?\/\//gi, 'a <link> to another website'],
  [/<(img|iframe|source|video|audio)[^>]+src\s*=\s*["']?(https?:)?\/\//gi, 'media from another website'],
  [/@import\s+(url\()?["']?(https?:)?\/\//gi, 'a CSS @import from another website'],
  [/url\(\s*["']?(https?:)?\/\//gi, 'a CSS url() from another website'],
  [/sourceMappingURL/gi, 'a source map reference'],
  [/\bfetch\s*\(/g, 'a fetch() call'],
  [/XMLHttpRequest|WebSocket|EventSource|sendBeacon/g, 'another network API'],
];
for (const [re, what] of patterns) {
  const hits = html.match(re);
  if (hits) problems.push(`${what}: ${hits.slice(0, 3).join(' | ')}`);
}

const start = html.indexOf('/* javascript-lp-solver 0.4.24');
const end = html.indexOf('</script>', start);
if (start < 0 || end < 0) {
  problems.push('the bundled javascript-lp-solver 0.4.24 is missing');
} else {
  globalThis.window = {};
  new Function(html.slice(start, end))();
  const r = window.solver && window.solver.Solve({
    optimize: 'profit', opType: 'max',
    constraints: { a: { max: 4 }, b: { max: 6 } },
    variables: { x: { a: 1, profit: 3 }, y: { b: 1, profit: 2 } },
  });
  if (!r || !r.feasible || Math.abs(r.result - 24) > 1e-9) problems.push('the bundled solver did not solve a test problem');
}

if (problems.length) {
  console.error('FAIL:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log(`PASS: ${path.basename(file)} (${(html.length / 1024).toFixed(0)} KB) loads nothing from other websites and its bundled solver works`);
