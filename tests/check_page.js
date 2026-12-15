// Checks that Portfolio Lab's page is self-contained: no scripts, styles, fonts, images or frames
// from other websites, the bundled javascript-lp-solver loads, solves a small problem and holds no code
// for files or other programs, and the page has nothing the plugin directory's validator can't read.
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
  [/https?:\/\//gi, 'a web address spelled out'],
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

// The solver copy leaves out the two parts that could touch files or start another program.
if (start >= 0 && end >= 0) {
  const lib = html.slice(start, end);
  const found = ['child_process', 'execFile', 'writeFile', 'readFile', 'binPath'].filter(w => lib.includes(w));
  if (found.length) problems.push('the bundled solver still has code for files or other programs: ' + found.join(', '));
}

// Anthropic's plugin directory reads every file in a plugin as text. It refuses a very long line, and a
// word that looks like a shell brace list with more alternatives than it will spell out ({a,b}{c,d}...).
const longest = Math.max(...html.split('\n').map(l => l.length));
if (longest > 2000) problems.push(`a line of ${longest} characters (the limit here is 2,000)`);
const alternatives = word => {   // how many words a shell would make of this one
  const parse = (i, depth) => {
    let total = 0, cur = 1, comma = false;
    while (i < word.length) {
      const c = word[i];
      if (c === '\\') { i += 2; continue; }
      if (c === '{' && word[i - 1] !== '$') { const [n, j, ok] = parse(i + 1, depth + 1); if (ok) { cur *= n; i = j; continue; } i++; continue; }
      if (c === ',' && depth > 0) { total += cur; cur = 1; comma = true; i++; continue; }
      if (c === '}' && depth > 0) return [comma ? total + cur : cur, i + 1, true];
      i++;
    }
    return [cur, i, depth === 0];
  };
  return parse(0, 0)[0];
};
if (alternatives('{0,1}x{0,1}{a,b,c}') !== 12 || alternatives('${a,b}{c}') !== 1) problems.push('the brace-list counter in this test is wrong');
const wide = html.split(/[\s|&;()<>]+/).filter(w => w.includes('{') && w.includes(',') && alternatives(w) >= 64);
if (wide.length) problems.push(`${wide.length} word(s) that read as a brace list of 64 or more alternatives, such as: ${wide[0].slice(0, 80)}`);

if (problems.length) {
  console.error('FAIL:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log(`PASS: ${path.basename(file)} (${(html.length / 1024).toFixed(0)} KB) loads nothing from other websites and its bundled solver works`);
