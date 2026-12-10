#!/usr/bin/env python3
"""Portfolio Lab's built-in tool for Claude Code: a small MCP server over stdio.

Claude Code starts it from the plugin and passes the Alpha Vantage key the user saved in the
plugin's settings as PORTFOLIO_LAB_AV_KEY. The key goes to build_offline_page.py inside this
process only; it never appears in the chat, in a command or in a tool result. If no key is saved
there, the ALPHAVANTAGE_API_KEY environment variable is used instead.

Tools:
  build_page  build or refresh portfolio-lab.html with real prices saved inside it
  status      whether a key is available, and what the saved prices cover
Python 3.8+ standard library only.
"""
import contextlib, io, json, os, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_offline_page as loader  # noqa: E402

SERVER = {'name': 'portfolio-lab', 'version': '1.0.0'}
VERSIONS = ('2025-06-18', '2025-03-26', '2024-11-05')

TOOLS = [
    {
        'name': 'build_page',
        'title': 'Build or refresh Portfolio Lab',
        'description': ('Builds or refreshes the Portfolio Lab page (portfolio-lab.html) with real monthly prices and '
                        '3-month Treasury bill rates from Alpha Vantage saved inside it, using the key saved in the '
                        "plugin's settings. Later runs download only new months and new tickers. Also writes "
                        'portfolio-lab-data.json, the saved prices. Returns where the page is, the tickers and the '
                        'month the prices run through.'),
        'inputSchema': {
            'type': 'object',
            'properties': {
                'tickers': {'type': 'string', 'description': 'Comma-separated tickers that replace the saved list, such as "VOO,QQQ,AAPL". Up to 20.'},
                'add': {'type': 'string', 'description': 'Comma-separated tickers to add to the saved list.'},
                'remove': {'type': 'string', 'description': 'Comma-separated tickers to remove from the saved list.'},
                'folder': {'type': 'string', 'description': 'Absolute path of the folder for the page. Default: the current project folder.'},
                'refresh': {'type': 'boolean', 'description': 'Download every ticker again even if its prices are current. Only when the user asks.'},
            },
            'additionalProperties': False,
        },
    },
    {
        'name': 'status',
        'title': 'Portfolio Lab status',
        'description': ('Reports whether an Alpha Vantage key is available to Portfolio Lab (never the key itself), and '
                        'which tickers and months the saved prices in a folder cover.'),
        'inputSchema': {
            'type': 'object',
            'properties': {'folder': {'type': 'string', 'description': 'Absolute path of the folder to check. Default: the current project folder.'}},
            'additionalProperties': False,
        },
    },
]


def key_source():
    k = os.environ.get('PORTFOLIO_LAB_AV_KEY', '').strip()
    if k and not k.startswith('${'):
        return k, "the plugin's settings"
    for v in loader.KEY_VARS:
        k = os.environ.get(v, '').strip()
        if k:
            return k, f'the {v} environment variable'
    return '', ''


def folder_of(args):
    f = (args or {}).get('folder') or os.environ.get('CLAUDE_PROJECT_DIR') or os.getcwd()
    p = Path(str(f)).expanduser()
    if not p.is_absolute():
        p = Path(os.environ.get('CLAUDE_PROJECT_DIR') or os.getcwd()) / p
    if not p.is_dir():
        raise ValueError(f'Folder not found: {p}')
    return p.resolve()


NO_KEY = ('No Alpha Vantage key is set for Portfolio Lab. Ask the user to get a free key at '
          'https://www.alphavantage.co/support/#api-key and save it themselves by running this command in Claude '
          'Code: /plugin configure arkblue-portfolio-lab@arkblue (the key box is masked), then restart Claude Code. '
          'They must not paste the key into the chat.')


def run_build(args):
    key, _ = key_source()
    folder = folder_of(args)
    argv = ['--out', str(folder / 'portfolio-lab.html')]
    for name in ('tickers', 'add', 'remove'):
        v = args.get(name)
        if v:
            argv += [f'--{name}', str(v)]
    if args.get('refresh'):
        argv.append('--refresh')
    out = io.StringIO()
    saved = {v: os.environ.pop(v, None) for v in loader.KEY_VARS}
    try:
        if key:
            os.environ['ALPHAVANTAGE_API_KEY'] = key
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            try:
                code = loader.main(argv)
            except SystemExit as e:
                code = e.code if isinstance(e.code, int) else 1
                if e.code and not isinstance(e.code, int):
                    print(e.code)
    finally:
        os.environ.pop('ALPHAVANTAGE_API_KEY', None)
        for v, val in saved.items():
            if val is not None:
                os.environ[v] = val
    text = out.getvalue().strip()
    if key:
        text = text.replace(key, '***')
    if code == 2:
        text = NO_KEY
    elif 'did not accept the API key' in text:
        _, where = key_source()
        text += ("\nThe user can fix it by running /plugin configure arkblue-portfolio-lab@arkblue, then restarting Claude Code."
                 if where == "the plugin's settings" else f'\nThe user can fix it in {where}, then restart Claude Code.')
    return text or 'Done.', code not in (0, None)


def run_status(args):
    key, where = key_source()
    folder = folder_of(args)
    data = loader.load_data(folder / 'portfolio-lab-data.json')
    lines = [f'Alpha Vantage key: {"available, from " + where if key else "not set"}',
             f'Folder: {folder}']
    prices = data.get('prices') if isinstance(data.get('prices'), dict) else {}
    if prices:
        ends = sorted(v.get('dates', ['?'])[-1] for v in prices.values() if isinstance(v, dict))
        lines.append(f'Saved prices: {", ".join(prices)} (all through {ends[0] if ends else "?"})')
        lines.append(f'Page: {"found" if (folder / "portfolio-lab.html").exists() else "not built yet"}')
        lines.append(f'Last finished month: {loader.last_finished_month()}')
    else:
        lines.append('Saved prices: none in this folder yet')
    if not key:
        lines.append(NO_KEY)
    return '\n'.join(lines), False


def handle(msg):
    """Answer one JSON-RPC message. Returns a response dict, or None for notifications."""
    if not isinstance(msg, dict):
        return {'jsonrpc': '2.0', 'id': None, 'error': {'code': -32600, 'message': 'Invalid request'}}
    mid, method, params = msg.get('id'), msg.get('method'), msg.get('params') or {}
    if mid is None:
        return None
    ok = lambda result: {'jsonrpc': '2.0', 'id': mid, 'result': result}
    if method == 'initialize':
        asked = params.get('protocolVersion')
        return ok({'protocolVersion': asked if asked in VERSIONS else VERSIONS[0],
                   'capabilities': {'tools': {'listChanged': False}},
                   'serverInfo': SERVER,
                   'instructions': 'Portfolio Lab: call build_page to build or refresh the page with real prices. Never ask the user for their API key in chat.'})
    if method == 'ping':
        return ok({})
    if method == 'tools/list':
        return ok({'tools': TOOLS})
    if method == 'tools/call':
        name, args = params.get('name'), params.get('arguments') or {}
        try:
            if name == 'build_page':
                text, err = run_build(args)
            elif name == 'status':
                text, err = run_status(args)
            else:
                return {'jsonrpc': '2.0', 'id': mid, 'error': {'code': -32602, 'message': f'Unknown tool: {name}'}}
        except Exception as e:  # report, never crash the server
            text, err = f'Portfolio Lab could not finish: {e}', True
        key, _ = key_source()
        if key:
            text = text.replace(key, '***')
        return ok({'content': [{'type': 'text', 'text': text}], 'isError': bool(err)})
    return {'jsonrpc': '2.0', 'id': mid, 'error': {'code': -32601, 'message': f'Method not found: {method}'}}


def serve(stdin=sys.stdin, stdout=sys.stdout):
    for line in stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except ValueError:
            reply = {'jsonrpc': '2.0', 'id': None, 'error': {'code': -32700, 'message': 'Parse error'}}
        else:
            reply = [r for r in map(handle, msg) if r] if isinstance(msg, list) else handle(msg)
        if reply:
            stdout.write(json.dumps(reply) + '\n')
            stdout.flush()


if __name__ == '__main__':
    serve()
