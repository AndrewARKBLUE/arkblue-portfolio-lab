"""Checks skills/portfolio-lab/scripts/mcp_server.py, Portfolio Lab's built-in tool for Claude Code:
the MCP handshake over stdio, the tool list, and build_page and status against a stand-in for
Alpha Vantage. No network and no real key are used.
Usage: python check_mcp_server.py"""
import importlib.util, json, os, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / 'skills' / 'portfolio-lab' / 'scripts'
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_loader as fixtures  # reuses the stand-in for Alpha Vantage  # noqa: E402

spec = importlib.util.spec_from_file_location('mcp_server', SCRIPTS / 'mcp_server.py')
S = importlib.util.module_from_spec(spec)
spec.loader.exec_module(S)
S.loader.today = fixtures.L.today
S.loader.time.sleep = lambda s: None
KEY = fixtures.KEY
failures = []


def check(name, ok, detail=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' ({detail})' if detail and not ok else ''))
    if not ok:
        failures.append(name)


def call(tool, args, env):
    for v in ('PORTFOLIO_LAB_AV_KEY',) + S.loader.KEY_VARS:
        os.environ.pop(v, None)
    os.environ.update(env)
    r = S.handle({'jsonrpc': '2.0', 'id': 7, 'method': 'tools/call', 'params': {'name': tool, 'arguments': args}})
    text = r['result']['content'][0]['text']
    assert KEY not in text and KEY not in json.dumps(r), 'the key must never appear in a tool result'
    return text, r['result']['isError']


# 1. the handshake over real stdio, as Claude Code does it
msgs = [{'jsonrpc': '2.0', 'id': 1, 'method': 'initialize', 'params': {'protocolVersion': '2025-06-18', 'capabilities': {}, 'clientInfo': {'name': 'test', 'version': '0'}}},
        {'jsonrpc': '2.0', 'method': 'notifications/initialized'},
        {'jsonrpc': '2.0', 'id': 2, 'method': 'tools/list'},
        {'jsonrpc': '2.0', 'id': 3, 'method': 'tools/call', 'params': {'name': 'status', 'arguments': {}}},
        {'jsonrpc': '2.0', 'id': 4, 'method': 'nope'}]
with tempfile.TemporaryDirectory() as tmp:
    env = {k: v for k, v in os.environ.items() if k not in ('PORTFOLIO_LAB_AV_KEY',) + S.loader.KEY_VARS}
    env.update({'PORTFOLIO_LAB_AV_KEY': KEY, 'CLAUDE_PROJECT_DIR': tmp})
    p = subprocess.run([sys.executable, str(SCRIPTS / 'mcp_server.py')], input='\n'.join(map(json.dumps, msgs)) + '\n',
                       capture_output=True, text=True, env=env, timeout=60)
replies = [json.loads(l) for l in p.stdout.splitlines() if l.strip()]
check('stdio: one reply per request, none for the notification', [r.get('id') for r in replies] == [1, 2, 3, 4], p.stdout + p.stderr)
check('initialize agrees on the protocol version and offers tools', replies[0]['result']['protocolVersion'] == '2025-06-18' and 'tools' in replies[0]['result']['capabilities'])
check('tools/list offers build_page and status', [t['name'] for t in replies[1]['result']['tools']] == ['build_page', 'status'])
check('status over stdio says the key came from the plugin settings', "from the plugin's settings" in replies[2]['result']['content'][0]['text'] and KEY not in p.stdout)
check('an unknown method gets a JSON-RPC error', replies[3].get('error', {}).get('code') == -32601)
check('nothing else is written to stdout', len(replies) == 4 and not p.stderr.strip(), p.stderr)

with tempfile.TemporaryDirectory() as tmp:
    folder = Path(tmp)
    S.loader.fetch_text = fixtures.server()
    fixtures.calls.clear()
    text, err = call('build_page', {'folder': tmp}, {'PORTFOLIO_LAB_AV_KEY': KEY})
    page = folder / 'portfolio-lab.html'
    check('build_page with the saved setting builds the page', not err and page.exists() and fixtures.embedded(page)['tickers'] == S.loader.DEFAULT, text)
    check('build_page sends the key only to the stand-in Alpha Vantage', len(fixtures.calls) == 11 and all(c['apikey'] == KEY for c in fixtures.calls))
    check('the key is not left in the server environment', 'ALPHAVANTAGE_API_KEY' not in os.environ)

    fixtures.calls.clear()
    text, err = call('build_page', {'folder': tmp, 'add': 'TSLA', 'remove': 'XOM,SPY'}, {'ALPHAVANTAGE_API_KEY': KEY})
    t = fixtures.embedded(page)['tickers']
    check('build_page falls back to the terminal setting and changes tickers', not err and 'TSLA' in t and 'SPY' not in t and len(fixtures.calls) == 1, text)

    text, err = call('status', {'folder': tmp}, {})
    check('status reports saved prices and no key, without failing', not err and 'TSLA' in text and 'not set' in text and '/plugin configure' in text, text)

    text, err = call('build_page', {'folder': tmp}, {'PORTFOLIO_LAB_AV_KEY': '${user_config.alphavantage_api_key}'})
    check('an unfilled setting counts as no key, and saved prices still rebuild the page', not err and page.exists(), text)

    with tempfile.TemporaryDirectory() as empty:
        text, err = call('build_page', {'folder': empty}, {})
        check('no key and nothing saved: tells the user where to save the key, not to paste it', err and '/plugin configure arkblue-portfolio-lab@arkblue' in text and 'must not paste' in text, text)

    S.loader.fetch_text = fixtures.server(bad_key=True)
    with tempfile.TemporaryDirectory() as other:
        text, err = call('build_page', {'folder': other}, {'PORTFOLIO_LAB_AV_KEY': KEY})
        check('a rejected key points to the plugin settings', err and 'did not accept the API key' in text and '/plugin configure' in text, text)

    text, err = call('build_page', {'folder': str(folder / 'missing')}, {'PORTFOLIO_LAB_AV_KEY': KEY})
    check('a missing folder is reported as an error, not a crash', err and 'Folder not found' in text, text)

if failures:
    print(f'\nFAIL: {len(failures)} check(s) failed')
    sys.exit(1)
print("\nPASS: Portfolio Lab's built-in tool works as described")
