#!/usr/bin/env python3
"""Build a Portfolio Lab page with real prices saved inside it, for Claude Code and other places
without Claude's artifacts.

It downloads monthly adjusted prices and the 3-month Treasury bill rate from Alpha Vantage, using the
key in the ALPHAVANTAGE_API_KEY environment variable, and writes them into a copy of the app. The
copy opens in any web browser and works without Claude. Prices are also kept in a small data file next
to the page, so later runs only download months and tickers that are new.

The key is read from the environment and sent only to Alpha Vantage. It is never printed or saved.
Python 3.8+ standard library only; nothing to install.

Usage:
  python3 build_offline_page.py                         # default tickers, ./portfolio-lab.html
  python3 build_offline_page.py --tickers VOO,QQQ,AAPL  # choose tickers (replaces the list)
  python3 build_offline_page.py --add TSLA --remove XOM # change the saved list
  python3 build_offline_page.py --check                 # is Python fine and is a key set?
"""
import argparse, csv, datetime as dt, io, json, os, re, ssl, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
TEMPLATE = HERE.parent / 'assets' / 'portfolio-lab.html'
BASE = 'https://www.alphavantage.co/query'
DEFAULT = ['SPY', 'QQQ', 'VNQ', 'TLT', 'GLD', 'AAPL', 'MSFT', 'NVDA', 'JPM', 'XOM']
TICKER = re.compile(r'^[A-Z0-9][A-Z0-9.\-]{0,14}$')
KEY_VARS = ('ALPHAVANTAGE_API_KEY', 'ALPHA_VANTAGE_API_KEY')
PAUSE = 1.3          # the free plan allows about 1 request per second
MAX_TICKERS = 20


CERT_HELP = ("Python couldn't check Alpha Vantage's security certificate, so nothing was downloaded. "
             "This usually means Python's certificates aren't installed yet. On a Mac with Python from python.org: "
             "open the Python folder in Applications, double-click Install Certificates.command, then run this again. "
             "Elsewhere, update Python, or ask whoever manages the computer about its certificates.")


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


def api_key():
    for v in KEY_VARS:
        k = os.environ.get(v, '').strip()
        if k:
            return k
    return ''


def fetch_text(params):
    """GET one Alpha Vantage query and return the reply as text."""
    url = BASE + '?' + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={'User-Agent': 'portfolio-lab-claude-plugin'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode('utf-8', 'replace')


def call(params, key):
    try:
        text = fetch_text({**params, 'apikey': key})
    except urllib.error.HTTPError as e:
        raise Skip(f'Alpha Vantage answered HTTP {e.code}') from None
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        reason = getattr(e, 'reason', e)
        if isinstance(reason, ssl.SSLCertVerificationError) or 'CERTIFICATE_VERIFY_FAILED' in str(reason):
            raise Stop(CERT_HELP) from None
        raise Stop(f'Could not reach Alpha Vantage ({str(reason).replace(key, "***")}). Check the internet connection.') from None
    s = text.lstrip()
    if s.startswith('{'):
        try:
            j = json.loads(s)
        except ValueError:
            j = {}
        msg = str(j.get('Error Message') or j.get('Information') or j.get('Note') or '').replace(key, '***')
        low = msg.lower()
        if 'apikey' in low or ('api key' in low and ('invalid' in low or 'missing' in low)):
            raise Stop('Alpha Vantage did not accept the API key. Check that it was copied correctly.')
        if any(w in low for w in ('rate limit', 'requests per', 'spreading out', 'call frequency')):
            raise Stop('Alpha Vantage free-plan limit reached (about 25 requests a day). Try again later; prices loaded so far are kept.')
        if 'premium' in low:
            raise Skip('needs a paid Alpha Vantage plan')
        if j.get('Error Message'):
            raise Skip('Alpha Vantage does not know this ticker')
        raise Skip(msg[:160] or 'unexpected reply from Alpha Vantage')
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


def build_page(data, out):
    html = TEMPLATE.read_text(encoding='utf-8')
    payload = {'tickers': data['tickers'], 'prices': {s: data['prices'][s] for s in data['tickers'] if s in data['prices']},
               'tbill': data.get('tbill'), 'savedAt': today().isoformat()}
    blob = json.dumps(payload, separators=(',', ':')).replace('<', '\\u003c')
    tag = f'<script type="application/json" id="pl-data">{blob}</script>\n'
    if html.count('</head>') != 1:
        raise SystemExit('The page template looks damaged: reinstall the plugin.')
    out.write_text(html.replace('</head>', tag + '</head>'), encoding='utf-8')


def main(argv=None):
    ap = argparse.ArgumentParser(description='Build Portfolio Lab with real Alpha Vantage prices saved inside the page.')
    ap.add_argument('--tickers', help='comma-separated tickers; replaces the saved list')
    ap.add_argument('--add', help='tickers to add to the saved list')
    ap.add_argument('--remove', help='tickers to remove from the saved list')
    ap.add_argument('--out', default='portfolio-lab.html', help='where to write the page (default: ./portfolio-lab.html)')
    ap.add_argument('--refresh', action='store_true', help='download every ticker again, even if its prices are current')
    ap.add_argument('--check', action='store_true', help='only check Python, the template and whether a key is set')
    a = ap.parse_args(argv)

    out = Path(a.out).expanduser().resolve()
    if not a.check and not out.parent.is_dir():
        raise SystemExit(f'Folder not found: {out.parent}')
    data_file = out.with_name(out.stem + '-data.json')
    if a.check:
        print(f'Python {sys.version.split()[0]}: OK')
        print(f'App template: {"found" if TEMPLATE.exists() else "MISSING"}')
        print('Alpha Vantage key: ' + ('set' if api_key() else 'not set (set ALPHAVANTAGE_API_KEY)'))
        print(f'Saved prices: {data_file if data_file.exists() else "none yet"}')
        return 0 if TEMPLATE.exists() else 1

    data = load_data(data_file)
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
    key = api_key()
    problems, unknown, used, stopped = {}, [], 0, ''

    if (need or need_tb) and not key:
        if not any(t in prices for t in tickers):
            print('No Alpha Vantage key found. Set ALPHAVANTAGE_API_KEY in your terminal, restart Claude Code, then run this again.', file=sys.stderr)
            return 2
        stopped = 'No Alpha Vantage key found, so saved prices were used without updating.'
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
    print(f'Alpha Vantage requests used: {used}')
    for t, m in problems.items():
        print(f'Not loaded: {t}: {m}' + (' (removed from the list)' if t in unknown else ''))
    if stopped:
        print(stopped)
    return 0


if __name__ == '__main__':
    sys.exit(main())
