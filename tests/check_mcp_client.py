"""Checks how the Claude Code price loader talks to Alpha Vantage's MCP server, using a stand-in server
on this computer that speaks the same protocol (MCP over Streamable HTTP: JSON-RPC in POST requests,
replies as JSON or as server-sent events, a session id after initialize). No network and no real key.
Usage: python check_mcp_client.py"""
import contextlib, importlib.util, io, json, os, sys, tempfile, threading, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import check_loader as fx  # noqa: E402  (stand-in CSV data and helpers)

spec = importlib.util.spec_from_file_location('loader_mcp', ROOT / 'skills' / 'portfolio-lab' / 'scripts' / 'build_offline_page.py')
L = importlib.util.module_from_spec(spec)
spec.loader.exec_module(L)
L.today = fx.L.today
L.time.sleep = lambda s: None
KEY = fx.KEY
seen = []


class StandIn(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, body=b'', ctype='application/json', headers=None):
        self.send_response(code)
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        if body:
            self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        msg = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        seen.append({'method': msg.get('method'), 'sid': self.headers.get('Mcp-Session-Id'),
                     'accept': self.headers.get('Accept', ''), 'version': self.headers.get('MCP-Protocol-Version'),
                     'params': msg.get('params')})
        if q.get('apikey') != [KEY]:
            return self._send(401, b'{"error":"invalid api key"}')
        if msg.get('method') == 'initialize':
            res = {'jsonrpc': '2.0', 'id': msg['id'], 'result': {'protocolVersion': '2025-06-18', 'capabilities': {'tools': {}},
                                                                 'serverInfo': {'name': 'stand-in', 'version': '0'}}}
            return self._send(200, json.dumps(res).encode(), headers={'Mcp-Session-Id': 'sess-123'})
        if 'id' not in msg:
            return self._send(202)
        if self.headers.get('Mcp-Session-Id') != 'sess-123':
            return self._send(400, b'{"error":"missing session"}')
        args = msg['params']['arguments']
        name = msg['params']['name']
        if name == 'TREASURY_YIELD':
            result = {'content': [{'type': 'text', 'text': fx.tbill_csv()}], 'isError': False}
            return self._send(200, json.dumps({'jsonrpc': '2.0', 'id': msg['id'], 'result': result}).encode())
        sym = args.get('symbol')
        if sym == 'ZZZZ':
            result = {'content': [{'type': 'text', 'text': '{"Error Message": "Invalid API call. Please retry."}'}], 'isError': True}
        elif sym == 'RLIM':
            result = {'content': [{'type': 'text', 'text': '{"Information": "We have detected your API key as ' + KEY + ' and our standard API rate limit is 25 requests per day."}'}]}
        elif sym == 'STRC':
            result = {'content': [], 'structuredContent': {'result': fx.monthly_csv('STRC')}}
        else:
            result = {'content': [{'type': 'text', 'text': fx.monthly_csv(sym)}]}
        event = 'event: message\ndata: ' + json.dumps({'jsonrpc': '2.0', 'id': msg['id'], 'result': result}) + '\n\n'
        return self._send(200, event.encode(), ctype='text/event-stream')


srv = ThreadingHTTPServer(('127.0.0.1', 0), StandIn)
threading.Thread(target=srv.serve_forever, daemon=True).start()
L.MCP_URL = f'http://127.0.0.1:{srv.server_port}/mcp'
os.environ['NO_PROXY'] = os.environ['no_proxy'] = '127.0.0.1,localhost'
failures = []


def check(name, ok, detail=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' ({detail})' if detail and not ok else ''))
    if not ok:
        failures.append(name)


def run(args, key=KEY):
    seen.clear()
    L._session = None
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
        try:
            code = L.main(args, key=key)
        except SystemExit as e:
            code = e.code
    text = out.getvalue()
    assert KEY not in text, 'the key must never be printed'
    return code, text


with tempfile.TemporaryDirectory() as tmp:
    page = Path(tmp) / 'portfolio-lab.html'
    code, out = run(['--out', str(page), '--tickers', 'SPY,AAPL,STRC'])
    calls = [s for s in seen if s['method'] == 'tools/call']
    check('builds the page through the MCP server', code == 0 and fx.embedded(page)['tickers'] == ['SPY', 'AAPL', 'STRC'], out)
    check('initializes once, then sends initialized, then calls tools', [s['method'] for s in seen[:2]] == ['initialize', 'notifications/initialized'] and len([s for s in seen if s['method'] == 'initialize']) == 1)
    check('every tool call carries the session id and protocol version', calls and all(s['sid'] == 'sess-123' and s['version'] == '2025-06-18' for s in calls))
    check('accepts JSON or server-sent events', all('text/event-stream' in s['accept'] and 'application/json' in s['accept'] for s in seen))
    check('asks for CSV and the full history', all(s['params']['arguments'].get('datatype') == 'csv' and s['params']['arguments'].get('return_full_data') is True for s in calls))
    check('reads replies sent as structured content', 'STRC' in fx.embedded(page)['prices'])
    check('Treasury rates come through the TREASURY_YIELD tool', fx.embedded(page)['tbill']['dates'][-1] == '2026-11')

    code, out = run(['--out', str(page), '--add', 'ZZZZ'])
    check('an unknown ticker reported as a tool error is skipped and dropped', code == 0 and 'ZZZZ' in out and 'does not know' in out and 'ZZZZ' not in fx.embedded(page)['tickers'], out)

    code, out = run(['--out', str(Path(tmp) / 'limit.html'), '--tickers', 'SPY,RLIM,AAPL'])
    check('the rate limit stops further requests and never shows the key', 'limit reached' in out and not any(s['params'] and s['params'].get('arguments', {}).get('symbol') == 'AAPL' for s in seen), out)

    code, out = run(['--out', str(Path(tmp) / 'badkey.html'), '--tickers', 'SPY,AAPL'], key='WRONGKEY')
    check('a key the server rejects (HTTP 401) stops with a clear message', code == 3 and 'did not accept the API key' in out and len(seen) == 1, out)

srv.shutdown()
if failures:
    print(f'\nFAIL: {len(failures)} check(s) failed')
    sys.exit(1)
print("\nPASS: the loader talks to Alpha Vantage's MCP server correctly")
