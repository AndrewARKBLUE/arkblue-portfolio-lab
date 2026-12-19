#!/usr/bin/env python3
"""Build a Portfolio Lab page with real prices saved inside it, for Claude Code and other places
without Claude's artifacts.

It gets monthly adjusted prices and the 3-month Treasury bill rate from Alpha Vantage's own MCP server
(mcp.alphavantage.co, the server behind the Alpha Vantage connector in Claude's directory) with the
user's own key, and writes them into a copy of the app. The copy opens in any web browser and works
without Claude. Prices are also kept in a small data file next to the page, so later runs only
download months and tickers that are new.

You run this file yourself, in your own terminal. It asks for your key at a hidden prompt, sends it
only to Alpha Vantage, and never prints or saves it. Nothing in the plugin starts it for you.
Python 3.8+ standard library only; nothing to install. If certifi is
installed, its list of trusted certificates is used too (see cert_help for when that matters).

Usage:
  python3 build_offline_page.py                         # default tickers, ./portfolio-lab.html
  python3 build_offline_page.py --tickers VOO,QQQ,AAPL  # choose tickers (replaces the list)
  python3 build_offline_page.py --add TSLA --remove XOM # change the saved list
  python3 build_offline_page.py --out ~/Desktop         # write the page into another folder
  python3 build_offline_page.py --check                 # is Python fine and is the app file there?
"""
import argparse, csv, datetime as dt, getpass, io, json, re, ssl, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
TEMPLATE = HERE.parent / 'assets' / 'portfolio-lab.html'
MCP_URL = 'https://mcp.alphavantage.co/mcp'   # Alpha Vantage's own MCP server (Streamable HTTP)
PROTOCOL = '2025-06-18'
DEFAULT = ['SPY', 'QQQ', 'VNQ', 'TLT', 'GLD', 'AAPL', 'MSFT', 'NVDA', 'JPM', 'XOM']
TICKER = re.compile(r'^[A-Z0-9][A-Z0-9.\-]{0,14}$')
PAUSE = 1.3          # the free plan allows about 1 request per second
MAX_TICKERS = 20
DAILY_LIMIT = 25     # free plan: requests a day


def cert_help():
    """What to do when Python can't check the certificate of Alpha Vantage's server, for this system."""
    head = "Python couldn't check the security certificate of Alpha Vantage's server, so nothing was downloaded. "
    certifi = ("run this in a terminal: python3 -m pip install --user certifi (use py -m in place of python3 -m "
               "if that's how you run Python). Portfolio Lab then uses certifi's list of trusted certificates too. "
               "Then run the page builder again.")
    if sys.platform == 'win32':
        return (head + "On Windows this is common: Python trusts only the certificates already in the Windows "
                "certificate store, and that can miss the one this server needs. To fix it, " + certifi)
    if sys.platform == 'darwin':
        return (head + "This usually means Python's certificates aren't installed yet. With Python from python.org: "
                "open the Python folder in Applications, double-click Install Certificates.command, then try again. "
                "Or " + certifi)
    return head + "To fix it, update Python's certificates, or " + certifi


def ssl_context():
    """The system's trusted certificates, plus certifi's list when it's installed.

    Python on Windows reads only the certificates already in the Windows store, which can miss the one
    that mcp.alphavantage.co needs; certifi carries the same list browsers and Git use. SSL_CERT_FILE,
    if the user set it, still applies, since the default context reads it."""
    ctx = ssl.create_default_context()
    try:
        import importlib
        importlib.invalidate_caches()
        import certifi
        ctx.load_verify_locations(certifi.where())
    except Exception:
        pass
    return ctx


class Stop(Exception):
    """Alpha Vantage refused further requests (rate limit or a bad key)."""


class Skip(Exception):
    """One ticker could not be loaded; the others continue."""


def today():
    return dt.date.today()


def month(d):
    return f'{d.year}-{d.month:02d}'


def last_finished_month():
    first = today().replace(day=1)
    return month(first - dt.timedelta(days=1))


def ask_key():
    """Ask for the key with hidden typing, only when someone is at a terminal."""
    if not sys.stdin or not sys.stdin.isatty():
        return ''
    try:
        return getpass.getpass('Alpha Vantage API key (typing is hidden): ').strip()
    except (EOFError, KeyboardInterrupt):
        return ''


class ToolError(Exception):
    """Alpha Vantage's MCP server reported an error for one tool call."""


def _replies(body, ctype):
    """JSON-RPC messages in a Streamable HTTP reply: plain JSON or a stream of server-sent events."""
    body = body.strip()
    if not body:
        return []
    if 'text/event-stream' in ctype or body.startswith(('event:', 'data:', 'id:', ':')):
        out, data = [], []
        for line in body.splitlines() + ['']:
            if line.startswith('data:'):
                data.append(line[5:].lstrip())
            elif not line.strip() and data:
                try:
                    out.append(json.loads('\n'.join(data)))
                except ValueError:
                    pass
                data = []
        return out
    j = json.loads(body)
    return j if isinstance(j, list) else [j]


class Session:
    """A minimal MCP client for Alpha Vantage's server: initialize once, then call tools."""

    def __init__(self, key):
        self.key, self.sid, self.version, self.n = key, None, PROTOCOL, 0
        self.ctx = ssl_context()

    def _post(self, msg):
        url = MCP_URL + '?' + urllib.parse.urlencode({'apikey': self.key})
        headers = {'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream',
                   'User-Agent': 'portfolio-lab-claude-plugin', 'MCP-Protocol-Version': self.version}
        if self.sid:
            headers['Mcp-Session-Id'] = self.sid
        req = urllib.request.Request(url, data=json.dumps(msg).encode(), headers=headers, method='POST')
        with urllib.request.urlopen(req, timeout=60, context=self.ctx) as r:
            self.sid = r.headers.get('Mcp-Session-Id') or self.sid
            return r.read().decode('utf-8', 'replace'), r.headers.get('Content-Type', '')

    def request(self, method, params):
        self.n += 1
        body, ctype = self._post({'jsonrpc': '2.0', 'id': self.n, 'method': method, 'params': params})
        for m in _replies(body, ctype):
            if m.get('id') == self.n:
                if 'error' in m:
                    raise ToolError(str((m['error'] or {}).get('message') or m['error']))
                return m.get('result') or {}
        raise ToolError('no reply from Alpha Vantage')

    def start(self):
        r = self.request('initialize', {'protocolVersion': PROTOCOL, 'capabilities': {},
                                        'clientInfo': {'name': 'portfolio-lab', 'version': '1.9.0'}})
        self.version = r.get('protocolVersion') or PROTOCOL
        self._post({'jsonrpc': '2.0', 'method': 'notifications/initialized'})

    def tool(self, name, args):
        r = self.request('tools/call', {'name': name, 'arguments': args})
        texts = [b.get('text', '') for b in r.get('content') or [] if isinstance(b, dict) and b.get('type') == 'text']
        sc = r.get('structuredContent')
        if not any(t.strip() for t in texts) and sc is not None:
            texts = [sc if isinstance(sc, str) else json.dumps(sc)]
        text = next((t for t in texts if re.match(r'\s*timestamp\s*,', t, re.I)), '\n'.join(texts))
        if isinstance(sc, dict) and not re.match(r'\s*timestamp', text, re.I):
            csv_inside = next((v for v in sc.values() if isinstance(v, str) and re.match(r'\s*timestamp\s*,', v, re.I)), None)
            text = csv_inside or text
        if r.get('isError'):
            raise ToolError(text)
        return text


_session = None


def fetch_text(params):
    """Call one Alpha Vantage tool, named by params['function'], and return its reply as text."""
    global _session
    params = dict(params)
    key, name = params.pop('apikey'), params.pop('function')
    if _session is None or _session.key != key:
        _session = Session(key)
        _session.start()
    return _session.tool(name, {**params, 'return_full_data': True})


BAD_KEY = 'Alpha Vantage did not accept the API key. Check that it was copied correctly.'
LIMIT = 'Alpha Vantage free-plan limit reached (about 25 requests a day). Try again later; prices loaded so far are kept.'


def classify(msg, key, unknown_ticker=False):
    """Turn an error message from Alpha Vantage into Stop (for every request) or Skip (this ticker)."""
    msg = str(msg).replace(key, '***') if key else str(msg)
    low = msg.lower()
    if 'apikey' in low or ('api key' in low and any(w in low for w in ('invalid', 'missing', 'not valid', 'unauthor'))):
        raise Stop(BAD_KEY)
    if any(w in low for w in ('rate limit', 'rate_limit', 'requests per', 'spreading out', 'call frequency', 'too many requests')):
        raise Stop(LIMIT)
    if 'premium' in low or 'entitled' in low:
        raise Skip('needs a paid Alpha Vantage plan')
    if unknown_ticker or 'invalid api call' in low:
        raise Skip('Alpha Vantage does not know this ticker')
    raise Skip(msg[:160] or 'unexpected reply from Alpha Vantage')


def call(params, key):
    try:
        text = fetch_text({**params, 'apikey': key})
    except ToolError as e:
        s = str(e).lstrip()
        if s.startswith('{'):
            text = s
        else:
            classify(s, key)
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            raise Stop(BAD_KEY) from None
        if e.code == 429:
            raise Stop(LIMIT) from None
        raise Stop(f'Alpha Vantage answered HTTP {e.code}. Try again later.') from None
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        reason = getattr(e, 'reason', e)
        if isinstance(reason, ssl.SSLCertVerificationError) or 'CERTIFICATE_VERIFY_FAILED' in str(reason):
            raise Stop(cert_help()) from None
        raise Stop(f'Could not reach Alpha Vantage ({str(reason).replace(key, "***")}). Check the internet connection.') from None
    except ValueError:
        raise Skip('unexpected reply from Alpha Vantage') from None
    s = text.lstrip()
    if s.startswith('{'):
        try:
            j = json.loads(s)
        except ValueError:
            j = {}
        err = j.get('error') if isinstance(j.get('error'), dict) else {}
        msg = j.get('Error Message') or j.get('Information') or j.get('Note') or \
            ' '.join(str(err.get(k, '')) for k in ('type', 'message')).strip()
        classify(msg, key, unknown_ticker=bool(j.get('Error Message')))
    return text


def rows_of(text):
    r = list(csv.reader(io.StringIO(text.strip())))
    if not r:
        raise Skip('empty reply from Alpha Vantage')
    return [c.strip().lower() for c in r[0]], r[1:]


def parse_prices(text):
    """Same rules as the app: finished months only, newest 241, at least 24."""
    head, body = rows_of(text)
    if 'timestamp' not in head or 'adjusted close' not in head:
        raise Skip('unexpected reply from Alpha Vantage')
    di, ai, now = head.index('timestamp'), head.index('adjusted close'), month(today())
    seen = {}
    for c in body:
        try:
            d, v = c[di][:7], float(c[ai])
        except (IndexError, ValueError):
            continue
        if re.fullmatch(r'\d{4}-\d{2}', d) and v > 0 and d < now:
            seen[d] = round(v, 4)
    dates = sorted(seen)[-241:]
    if len(dates) < 24:
        raise Skip('less than 2 years of monthly prices')
    return {'dates': dates, 'adj': [seen[d] for d in dates]}


def parse_tbill(text):
    head, body = rows_of(text)
    if 'timestamp' not in head or 'value' not in head:
        raise Skip('unexpected Treasury reply')
    di, vi, now = head.index('timestamp'), head.index('value'), month(today())
    seen = {}
    for c in body:
        try:
            d, v = c[di][:7], float(c[vi])
        except (IndexError, ValueError):
            continue
        if re.fullmatch(r'\d{4}-\d{2}', d) and d < now:
            seen[d] = v
    dates = sorted(seen)[-300:]
    if len(dates) < 24:
        raise Skip('not enough Treasury bill history')
    return {'dates': dates, 'vals': [seen[d] for d in dates]}


def clean_list(text):
    out = []
    for t in re.split(r'[,\s]+', text or ''):
        t = t.strip().upper()
        if not t:
            continue
        if not TICKER.match(t):
            raise SystemExit(f'"{t}" is not a ticker. Use symbols such as VOO or AAPL.')
        if t not in out:
            out.append(t)
    return out


def load_data(path):
    try:
        d = json.loads(path.read_text(encoding='utf-8'))
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def used_today(data):
    """Alpha Vantage requests this folder's page builder made today, from the saved data file."""
    u = data.get('usage') if isinstance(data.get('usage'), dict) else {}
    n = u.get('requests')
    return int(n) if u.get('day') == today().isoformat() and isinstance(n, int) and n > 0 else 0


def build_page(data, out):
    html = TEMPLATE.read_text(encoding='utf-8')
    payload = {'tickers': data['tickers'], 'prices': {s: data['prices'][s] for s in data['tickers'] if s in data['prices']},
               'tbill': data.get('tbill'), 'savedAt': today().isoformat(), 'usage': data.get('usage')}
    blob = json.dumps(payload, separators=(',', ':')).replace('<', '\\u003c')
    tag = f'<script type="application/json" id="pl-data">{blob}</script>\n'
    if html.count('</head>') != 1:
        raise SystemExit('The page template looks damaged: reinstall the plugin.')
    out.write_text(html.replace('</head>', tag + '</head>'), encoding='utf-8')


def main(argv=None, key=None):
    """key: None asks in the terminal, with hidden typing. The tests pass one in directly."""
    ap = argparse.ArgumentParser(description='Build Portfolio Lab with real Alpha Vantage prices saved inside the page.')
    ap.add_argument('--tickers', help='comma-separated tickers; replaces the saved list')
    ap.add_argument('--add', help='tickers to add to the saved list')
    ap.add_argument('--remove', help='tickers to remove from the saved list')
    ap.add_argument('--out', default='portfolio-lab.html', help='the folder to write the page in, or a full file name (default: portfolio-lab.html in the current folder)')
    ap.add_argument('--refresh', action='store_true', help='download every ticker again, even if its prices are current')
    ap.add_argument('--check', action='store_true', help='only check Python and the app file')
    a = ap.parse_args(argv)

    out = Path(a.out).expanduser().resolve()
    if out.is_dir():
        out = out / 'portfolio-lab.html'
    if not a.check and not out.parent.is_dir():
        raise SystemExit(f'Folder not found: {out.parent}')
    data_file = out.with_name(out.stem + '-data.json')
    if a.check:
        print(f'Python {sys.version.split()[0]}: OK')
        print(f'App template: {"found" if TEMPLATE.exists() else "MISSING"}')
        print('Alpha Vantage key: asked for when prices need downloading (typing is hidden)')
        print(f'Saved prices: {data_file if data_file.exists() else "none yet"}')
        return 0 if TEMPLATE.exists() else 1

    data = load_data(data_file)
    earlier = used_today(data)
    prices = data.get('prices') if isinstance(data.get('prices'), dict) else {}
    tickers = [t for t in data.get('tickers', []) if isinstance(t, str) and TICKER.match(t)] or DEFAULT[:]
    if a.tickers:
        tickers = clean_list(a.tickers)
    for t in clean_list(a.add):
        if t not in tickers:
            tickers.append(t)
    gone = clean_list(a.remove)
    tickers = [t for t in tickers if t not in gone]
    if not tickers:
        raise SystemExit('No tickers left. Add some with --add or --tickers.')
    if len(tickers) > MAX_TICKERS:
        raise SystemExit(f'Up to {MAX_TICKERS} tickers. You listed {len(tickers)}.')

    done = last_finished_month()
    stale = lambda rec: not rec or (rec.get('dates', [''])[-1] < done and rec.get('fetched') != today().isoformat())
    need = [t for t in tickers if a.refresh or stale(prices.get(t))]
    tbill = data.get('tbill') if isinstance(data.get('tbill'), dict) else None
    need_tb = a.refresh or stale(tbill)
    problems, unknown, used, stopped = {}, [], 0, ''
    if key is None:
        key = ask_key() if (need or need_tb) else ''
    key = (key or '').strip()

    if (need or need_tb) and not key:
        if not any(t in prices for t in tickers):
            print('No Alpha Vantage key was given. Run this in a terminal and type your key when asked.', file=sys.stderr)
            return 2
        stopped = 'No Alpha Vantage key was given, so saved prices were used without updating.'
        need, need_tb = [], False

    for i, t in enumerate(need):
        if used:
            time.sleep(PAUSE)
        try:
            used += 1
            print(f'Loading {t} ({i + 1} of {len(need)})...', flush=True)
            prices[t] = {**parse_prices(call({'function': 'TIME_SERIES_MONTHLY_ADJUSTED', 'symbol': t, 'datatype': 'csv'}, key)),
                         'fetched': today().isoformat()}
        except Skip as e:
            problems[t] = str(e)
            if 'does not know' in str(e) or 'less than 2 years' in str(e):
                unknown.append(t)
        except Stop as e:
            stopped = str(e)
            break
    if need_tb and not stopped:
        if used:
            time.sleep(PAUSE)
        try:
            used += 1
            print('Loading 3-month Treasury bill rates...', flush=True)
            tbill = {**parse_tbill(call({'function': 'TREASURY_YIELD', 'interval': 'monthly', 'maturity': '3month', 'datatype': 'csv'}, key)),
                     'fetched': today().isoformat()}
        except Skip as e:
            problems['Treasury bill rates'] = str(e)
        except Stop as e:
            stopped = str(e)

    tickers = [t for t in tickers if t not in unknown]
    ready = [t for t in tickers if t in prices]
    data = {'tickers': tickers, 'prices': {t: prices[t] for t in ready}, 'tbill': tbill,
            'usage': {'day': today().isoformat(), 'requests': earlier + used},
            'note': 'Monthly adjusted prices from Alpha Vantage, saved by Portfolio Lab for this page. Personal use only.'}
    data_file.write_text(json.dumps(data, indent=1), encoding='utf-8')
    if len(ready) < 2:
        print('Fewer than 2 tickers have prices, so the page was not built.', file=sys.stderr)
        for t, m in problems.items():
            print(f'  {t}: {m}', file=sys.stderr)
        if stopped:
            print(stopped, file=sys.stderr)
        return 3
    data['tickers'] = ready
    build_page(data, out)

    through = min(prices[t]['dates'][-1] for t in ready)
    print(f'\nWrote {out}')
    print(f'Tickers with prices: {", ".join(ready)} (through {through})')
    print(f'Alpha Vantage requests used: {used} ({earlier + used} of the free plan\'s {DAILY_LIMIT} a day used by Portfolio Lab in this folder today)')
    for t, m in problems.items():
        print(f'Not loaded: {t}: {m}' + (' (removed from the list)' if t in unknown else ''))
    if stopped:
        print(stopped)
    return 0


if __name__ == '__main__':
    sys.exit(main())
