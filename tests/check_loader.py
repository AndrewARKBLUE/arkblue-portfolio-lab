"""Checks skills/portfolio-lab/scripts/build_offline_page.py, the Claude Code price loader, against a
stand-in for Alpha Vantage. No network and no real key are used.
Usage: python check_loader.py"""
import contextlib, datetime as dt, importlib.util, io, json, math, os, re, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('loader', ROOT / 'skills' / 'portfolio-lab' / 'scripts' / 'build_offline_page.py')
L = importlib.util.module_from_spec(spec)
spec.loader.exec_module(L)

TODAY = dt.date(2026, 12, 10)
KEY = 'TESTKEY123'
L.today = lambda: TODAY
L.time.sleep = lambda s: None
calls = []


def monthly_csv(sym, start=2001, partial=True):
    rows, p = [], 100.0
    seed = sum(map(ord, sym))
    for y in range(start, 2027):
        for m in range(1, 13):
            if (y, m) > (2026, 12) or (y, m) == (2026, 12) and not partial:
                break
            p *= 1 + 0.006 + 0.04 * math.sin(seed + y * 12 + m)
            day = 9 if (y, m) == (2026, 12) else 28
            rows.append(f'{y}-{m:02d}-{day},{p:.2f},{p:.2f},{p:.2f},{p:.2f},{p:.4f},1000,0.0000')
    return 'timestamp,open,high,low,close,adjusted close,volume,dividend amount\n' + '\n'.join(reversed(rows))


def tbill_csv():
    rows = [f'{y}-{m:02d}-01,{2 + math.sin(y + m / 12):.2f}' for y in range(1995, 2027) for m in range(1, 13) if (y, m) <= (2026, 11)]
    return 'timestamp,value\n' + '\n'.join(reversed(rows))


def server(limit_after=None, bad_key=False):
    def fetch(params):
        calls.append(dict(params))
        assert params.get('apikey') == KEY, 'the key must be sent to Alpha Vantage'
        if bad_key:
            return json.dumps({'Error Message': f'the parameter apikey is invalid or missing. Key {KEY}.'})
        if limit_after is not None and len(calls) > limit_after:
            return json.dumps({'Information': f'We have detected your API key as {KEY} and our standard API rate limit is 25 requests per day.'})
        if params['function'] == 'TREASURY_YIELD':
            assert params == {'function': 'TREASURY_YIELD', 'interval': 'monthly', 'maturity': '3month', 'datatype': 'csv', 'apikey': KEY}
            return tbill_csv()
        if params['symbol'] == 'ZZZZ':
            return json.dumps({'Error Message': 'Invalid API call. Please retry or visit the documentation.'})
        return monthly_csv(params['symbol'], start=2025 if params['symbol'] == 'NEWB' else 2001)
    return fetch


def run(args, fetch, key=KEY, typed=None):
    """key: passed straight in. typed: run as if from a terminal, typing this at the hidden prompt."""
    calls.clear()
    L.fetch_text = fetch
    prompts = []
    L.ask_key = lambda: (prompts.append(1), typed or '')[1]
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        try:
            code = L.main(args, key=None if typed is not None else key)
        except SystemExit as e:
            code = e.code
    run.prompts = len(prompts)
    text = out.getvalue() + err.getvalue()
    assert KEY not in text, 'the key must never be printed'
    return code, text


def embedded(page):
    html = page.read_text(encoding='utf-8')
    m = re.search(r'<script type="application/json" id="pl-data">(.*?)</script>', html, re.S)
    assert m and html.count('id="pl-data"') == 1, 'the page must hold exactly one data block'
    assert '</script' not in m.group(1)
    return json.loads(m.group(1))


failures = []


def main():
    global failures


    def check(name, ok, detail=''):
        print(('PASS ' if ok else 'FAIL ') + name + (f' ({detail})' if detail and not ok else ''))
        if not ok:
            failures.append(name)


    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / 'portfolio-lab.html'
        data = Path(tmp) / 'portfolio-lab-data.json'

        code, out = run(['--out', str(page)], server())
        d = embedded(page)
        check('first run builds the page with the 10 default tickers', code == 0 and d['tickers'] == L.DEFAULT, out)
        check('first run uses 11 requests (10 tickers + Treasury bills)', len(calls) == 11, len(calls))
        check('prices stop at the last finished month', all(d['prices'][t]['dates'][-1] == '2026-11' for t in d['tickers']))
        check('at most 241 months per ticker, oldest first', all(len(d['prices'][t]['dates']) == 241 and d['prices'][t]['dates'] == sorted(d['prices'][t]['dates']) for t in d['tickers']))
        check('Treasury bill rates through the last finished month', d['tbill']['dates'][-1] == '2026-11' and len(d['tbill']['dates']) == 300)
        check('saved date recorded', d['savedAt'] == '2026-12-10')
        check('data file written next to the page', data.exists())
        check("today's request count is saved and put in the page", d.get('usage') == {'day': '2026-12-10', 'requests': 11} and json.loads(data.read_text())['usage'] == d['usage'], d.get('usage'))
        check('the report says how many of the 25 free requests were used today', 'Alpha Vantage requests used: 11 (11 of the free plan' in out, out)

        code, out = run(['--out', str(page)], server(), typed='')
        check('second run the same month downloads nothing and does not ask for the key', code == 0 and len(calls) == 0 and run.prompts == 0, (len(calls), run.prompts))

        code, out = run(['--out', str(page)], server(), key='')
        check('without a key, saved prices still rebuild the page', code == 0 and len(calls) == 0 and embedded(page)['tickers'] == L.DEFAULT, out)

        code, out = run(['--out', str(page), '--add', 'tsla,zzzz', '--remove', 'XOM'], server())
        d = embedded(page)
        check('--add and --remove change the list and fetch only the new ticker', code == 0 and 'TSLA' in d['tickers'] and 'XOM' not in d['tickers'] and len(calls) == 2, [c.get('symbol') for c in calls])
        check("the same day's count adds up across runs", d['usage'] == {'day': '2026-12-10', 'requests': 13}, d['usage'])
        check('an unknown ticker is reported and dropped from the saved list', 'ZZZZ' not in json.loads(data.read_text())['tickers'] and 'ZZZZ' in out)
        L.today = lambda: TODAY + dt.timedelta(days=1)
        code, out = run(['--out', str(page)], server(), typed='')
        check('a new day starts the count again', json.loads(data.read_text())['usage'] == {'day': '2026-12-11', 'requests': 0} and len(calls) == 0, json.loads(data.read_text()).get('usage'))
        L.today = lambda: TODAY

        code, out = run(['--out', str(page), '--add', 'NEWB'], server())
        check('a ticker with under 2 years of prices is reported and dropped', 'NEWB' not in embedded(page)['tickers'] and 'NEWB' not in json.loads(data.read_text())['tickers'] and 'less than 2 years' in out)

        page2 = Path(tmp) / 'second.html'
        code, out = run(['--out', str(page2)], server(limit_after=4))
        d2 = embedded(page2)
        check('hitting the rate limit keeps what loaded and says so', code == 0 and d2['tickers'] == L.DEFAULT[:4] and 'limit reached' in out, out)
        code, out = run(['--out', str(page2)], server())
        check('the next run fetches only what is missing', code == 0 and len(calls) == 7 and embedded(page2)['tickers'] == L.DEFAULT, len(calls))

        page3 = Path(tmp) / 'third.html'
        code, out = run(['--out', str(page3)], server(bad_key=True))
        check('a rejected key stops at once with a clear message', code == 3 and len(calls) == 1 and 'did not accept the API key' in out, out)
        code, out = run(['--out', str(page3)], server(), key='')
        check('no key and nothing saved stops with instructions', code == 2 and 'type your key when asked' in out and not page3.exists(), out)
        code, out = run(['--out', str(page3)], server(), typed=KEY)
        check('run from a terminal: asks once, hidden, and uses the typed key', code == 0 and run.prompts == 1 and page3.exists() and calls and calls[0]['apikey'] == KEY, out)
        os.environ['ALPHAVANTAGE_API_KEY'] = 'ENVKEY_SHOULD_NOT_BE_USED'
        code, out = run(['--out', str(Path(tmp) / 'env.html')], server(), typed='')
        os.environ.pop('ALPHAVANTAGE_API_KEY', None)
        check('a key set in the environment is never read', code == 2 and not calls, out)

        folder = Path(tmp) / 'a folder'
        folder.mkdir()
        code, out = run(['--out', str(folder)], server())
        check('--out with a folder writes the page and its data file there', code == 0 and embedded(folder / 'portfolio-lab.html')['tickers'] == L.DEFAULT
              and (folder / 'portfolio-lab-data.json').exists() and len(calls) == 11, out)

        def no_certs(params):
            calls.append(dict(params))
            raise L.urllib.error.URLError(L.ssl.SSLCertVerificationError(1, '[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed: unable to get local issuer certificate'))
        real_platform = sys.platform
        try:
            for plat, want, label in (('darwin', 'Install Certificates.command', 'Mac'),
                                      ('win32', 'Windows certificate store', 'Windows'),
                                      ('linux', 'update Python', 'Linux')):
                sys.platform = plat
                code, out = run(['--out', str(Path(tmp) / 'certs.html')], no_certs)
                check(f'certificate problem on {label}: stops after one try with the fix for {label}',
                      code == 3 and len(calls) == 1 and want in out and 'pip install --user certifi' in out, out)
        finally:
            sys.platform = real_platform

        class FakeContext:
            def __init__(self):
                self.loaded = []

            def load_verify_locations(self, path):
                self.loaded.append(path)
        real_create, real_certifi = L.ssl.create_default_context, sys.modules.get('certifi')
        try:
            L.ssl.create_default_context = FakeContext
            fake = type(sys)('certifi')
            fake.where = lambda: '/certifi/cacert.pem'
            sys.modules['certifi'] = fake
            ctx = L.ssl_context()
            check("certifi installed: its certificate list is added to the system's", ctx.loaded == ['/certifi/cacert.pem'], ctx.loaded)
            sys.modules['certifi'] = None   # makes "import certifi" fail, as when it isn't installed
            ctx = L.ssl_context()
            check('certifi not installed: the system certificates are used alone', ctx.loaded == [], ctx.loaded)
        finally:
            L.ssl.create_default_context = real_create
            if real_certifi is None:
                sys.modules.pop('certifi', None)
            else:
                sys.modules['certifi'] = real_certifi
        check('the connection to Alpha Vantage uses that certificate list', 'context=self.ctx' in Path(L.__file__).read_text())

        code, out = run(['--out', str(Path(tmp) / 'x.html'), '--tickers', 'AAPL,<script>'], server())
        check('tickers are validated', code not in (0, None) and 'is not a ticker' in str(out) + str(code))

    if failures:
        print(f'\nFAIL: {len(failures)} check(s) failed')
        sys.exit(1)
    print('\nPASS: the Claude Code price loader works as described')


if __name__ == '__main__':
    main()
