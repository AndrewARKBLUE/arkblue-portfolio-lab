// Checks the plugin's manifest and layout, the things Anthropic's plugin directory looks at before it
// lists a plugin: one version everywhere, the listing fields, a README and a license, files of a kind
// and size the directory accepts, and a plugin that starts nothing on the user's computer by itself
// (no hooks, no local MCP server, no saved key). The page builder is a file people run by hand.
// Usage: node check_plugin.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8').replace(/\r\n/g, '\n');
const failures = [];
const check = (name, ok, detail) => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (!ok && detail !== undefined ? ` (${JSON.stringify(detail)})` : ''));
  if (!ok) failures.push(name);
};

// every file in the plugin, leaving out Git's own folder and files the tests make
const skip = new Set(['.git', 'node_modules', '__pycache__']);
const files = [];
(function walk(dir, rel) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name) || ['tests/cases.json', 'tests/math_cases.json'].includes(rel + e.name)) continue;
    if (e.isDirectory()) walk(path.join(dir, e.name), rel + e.name + '/'); else files.push(rel + e.name);
  }
})(root, '');

// the manifest
let m = null;
try { m = JSON.parse(read('.claude-plugin', 'plugin.json')); } catch (e) { check('plugin.json is valid JSON', false, String(e)); }
if (m) {
  check('the name is lowercase letters, digits and hyphens', /^[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?$/.test(m.name || ''), m.name);
  check('description, author, version and license are set', !!(m.description && m.author && m.author.name && /^\d+\.\d+\.\d+$/.test(m.version || '') && m.license), [m.version, m.license]);
  check('the listing links are set', ['homepage', 'repository', 'documentationUrl', 'supportUrl', 'privacyPolicyUrl'].every(k => /^https:\/\//.test(m[k] || '')));
  const starts = ['mcpServers', 'lspServers', 'hooks', 'userConfig', 'monitors', 'settings', 'outputStyles'].filter(k => k in m);
  check('the plugin starts nothing by itself and asks for no saved key', starts.length === 0, starts);
  const html = read('skills', 'portfolio-lab', 'assets', 'portfolio-lab.html');
  const builder = read('skills', 'portfolio-lab', 'scripts', 'build_offline_page.py');
  const versions = {
    manifest: m.version,
    app: (html.match(/const APPV='([^']+)'/) || [])[1],
    page_builder: (builder.match(/'clientInfo': \{'name': 'portfolio-lab', 'version': '([^']+)'\}/) || [])[1],
    changelog: (read('CHANGELOG.md').match(/^## \[([^\]]+)\]/m) || [])[1],
  };
  check('the version is the same in the manifest, the app, the page builder and the changelog', new Set(Object.values(versions)).size === 1 && !!versions.manifest, versions);
}
check('no hooks folder and no .mcp.json', !files.some(f => f === '.mcp.json' || f.startsWith('hooks/') || f.endsWith('/.mcp.json')));
const scripts = files.filter(f => f.startsWith('skills/') && /\.(py|sh|js|mjs|cjs|ps1|bat|cmd)$/.test(f));
check('the page builder is the only script in the plugin', scripts.join() === 'skills/portfolio-lab/scripts/build_offline_page.py', scripts);

// the page builder asks for the key itself and reads none from the computer
const pb = read('skills', 'portfolio-lab', 'scripts', 'build_offline_page.py');
check('the page builder asks for the key with hidden typing and reads no environment variable', pb.includes('getpass.getpass(') && !/os\.environ|getenv|dotenv|keyring/.test(pb));
const hosts = [...new Set((pb.match(/https?:\/\/[A-Za-z0-9.-]+/g) || []).map(u => u.replace(/^https?:\/\//, '')))];
check('its only web address is Alpha Vantage\'s MCP server', hosts.join() === 'mcp.alphavantage.co', hosts);

// what the directory needs in the folder
const words = read('README.md').replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
check('there is a README of at least 40 words and a license', words >= 40 && files.includes('LICENSE'), words);
const junk = files.filter(f => /(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(f) || f.includes('__MACOSX'));
check('no system files from a Mac or Windows', junk.length === 0, junk);
const image = /\.(png|jpe?g|gif|webp|svg)$/i;
const big = files.filter(f => !image.test(f) && fs.statSync(path.join(root, f)).size >= 256 * 1024);
check('every file that is not an image is under 256 KiB', big.length === 0, big);
const huge = files.filter(f => fs.statSync(path.join(root, f)).size >= 5 * 1024 * 1024);
check('no file reaches 5 MiB, and there are no more than 512 files', huge.length === 0 && files.length <= 512, [huge, files.length]);
// From a publisher that isn't Verified, the directory takes Markdown, text, JSON, YAML and images. It also let
// through this plugin's own code files: the app page, the page builder and these tests. Anything else, such as
// a .csv, blocks a submission.
const kinds = /\.(md|txt|json|ya?ml|png|jpe?g|gif|webp|ico|html|py|js)$/i;
const odd = files.filter(f => !kinds.test(f) && !['LICENSE', '.gitignore'].includes(f));
check('every file is a kind the directory accepts', odd.length === 0, odd);
// counted as GitHub stores them, whatever the line endings of this checkout
const textBytes = files.filter(f => !image.test(f)).reduce((a, f) => a + Buffer.byteLength(read(...f.split('/'))), 0);
check(`files other than images stay under 500 KiB together (now ${Math.round(textBytes / 1024)} KiB)`, textBytes < 500 * 1024, textBytes);
const sample = (read('docs', 'sample-prices.md').match(/```csv\n([\s\S]*?)```/g) || []);
const rows = sample.length === 1 ? sample[0].split('\n').slice(1, -1) : [];
check('the sample prices page holds one table of made-up monthly prices the app can read', rows.length >= 61 && rows[0] === 'date,DEMOA,DEMOB,DEMOC,DEMOD'
  && rows.slice(1).every(r => /^\d{4}-\d{2}-\d{2}(,\d+\.\d{2}){4}$/.test(r)), [sample.length, rows.length, rows[0]]);

// The directory's validator treats a bundled file that a doc names in backticks or a code block as code the
// plugin runs, and then reads the app page as if it were a shell script. The page is a web page, so the
// docs name it in plain text.
const named = [];
for (const f of files.filter(x => x.endsWith('.md'))) {
  const text = read(...f.split('/'));
  const fences = text.match(/```[\s\S]*?```/g) || [];
  const spans = text.replace(/```[\s\S]*?```/g, ' ').match(/`[^`\n]+`/g) || [];
  if ([...fences, ...spans].some(s => s.includes('portfolio-lab.html'))) named.push(f);
}
check("the docs don't write the app page's file name as code", named.length === 0, named);

if (failures.length) {
  console.error(`\nFAIL: ${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nPASS: the plugin's manifest and layout are as described");
