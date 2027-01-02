"""Fetch one logo per company from the company's own website and convert it to the site's standard:
128x128 WebP, logo cropped to its content, centred on white.

Run (macOS; needs sips and cwebp):
  python3 -I scripts/fetch_logos.py . /tmp/logo-work                 # only companies that have no logo yet
  python3 -I scripts/fetch_logos.py . /tmp/logo-work --only slug,slug --refresh   # redo specific companies
  python3 -I scripts/fetch_logos.py . /tmp/logo-work --import active-estimating=/path/to/logo.webp   # a logo you supply
  python3 -I scripts/fetch_logos.py . /tmp/logo-work --investors       # the same for investors, from docs/investors.json
Other flags: --limit N, --workers N.  Add a slug to scripts/logo_exclude.txt to stop a wrong logo coming back.
Raw downloads go to <work dir>/raw/<slug>/ (never executed, never opened by anything but sips and this script).
Output: docs/logos/<slug>.webp, docs/logos/manifest.json (slugs that have a logo), docs/logos/SOURCES.csv.
Standard: 128x128 WebP, logo cropped to its content and centred on white. The site shows it in a white tile.
"""
import csv, ipaddress, json, os, re, shutil, socket, struct, subprocess, sys, zlib
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse
from urllib.request import Request, build_opener, HTTPRedirectHandler

ROOT, WORK = sys.argv[1], sys.argv[2]
ARGS = sys.argv[3:]
def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default
LIMIT = int(arg('--limit', 0)) or None
ONLY = set((arg('--only') or '').split(',')) - {''}
REFRESH = '--refresh' in ARGS
WORKERS = int(arg('--workers', 10))
UA = 'ContechLandscapeLogoFetcher/1.0 (+https://github.com/visheshvs/contech-landscape)'
INVESTORS = '--investors' in ARGS   # investor logos live in docs/logos/investors/ and their websites in docs/investors.json
OUT = os.path.join(ROOT, 'docs', 'logos', *(['investors'] if INVESTORS else []))
RAW = os.path.join(WORK, 'raw')
MAXBYTES = 3_000_000
BOX, CANVAS = 104, 128

def slug(t):
    return re.sub(r'[^a-z0-9]+', '-', str(t).lower()).strip('-')

# ---------- safe fetching ----------
class NoPrivate(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check_host(newurl)
        if code == 308:   # permanent redirect that keeps the method; older Python rejects it
            return Request(newurl, headers=req.headers, origin_req_host=req.origin_req_host, unverifiable=True)
        return super().redirect_request(req, fp, code, msg, headers, newurl)
NoPrivate.http_error_308 = HTTPRedirectHandler.http_error_302  # this Python predates 308 support
opener = build_opener(NoPrivate)

def check_host(url):
    u = urlparse(url)
    if u.scheme not in ('http', 'https') or not u.hostname:
        raise ValueError('scheme')
    for info in socket.getaddrinfo(u.hostname, None):
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            raise ValueError('private address')

def get(url, accept='*/*', limit=MAXBYTES, timeout=10, truncate=False):
    check_host(url)
    req = Request(url, headers={'User-Agent': UA, 'Accept': accept})
    with opener.open(req, timeout=timeout) as r:
        data = r.read(limit + 1)
        if len(data) > limit:
            if not truncate: raise ValueError('too large')
            data = data[:limit]
        return data, r.geturl()

# ---------- HTML ----------
class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links, self.imgs, self.ld, self.base = [], [], [], None
        self.hdr = 0; self._ld = False; self._buf = ''; self.nimg = 0
    def handle_starttag(self, tag, attrs):
        a = dict((k, v or '') for k, v in attrs)
        if tag in ('header', 'nav'): self.hdr += 1
        elif tag == 'base' and a.get('href') and not self.base: self.base = a['href']
        elif tag == 'link': self.links.append(a)
        elif tag == 'img':
            self.nimg += 1; a['_hdr'] = self.hdr > 0; a['_i'] = self.nimg; self.imgs.append(a)
        elif tag == 'script' and 'ld+json' in a.get('type', ''):
            self._ld = True; self._buf = ''
    def handle_endtag(self, tag):
        if tag in ('header', 'nav') and self.hdr: self.hdr -= 1
        elif tag == 'script' and self._ld:
            self._ld = False; self.ld.append(self._buf)
    def handle_data(self, data):
        if self._ld: self._buf += data

def walk_logo(o):
    if isinstance(o, dict):
        for k, v in o.items():
            if k == 'logo':
                if isinstance(v, str): yield v
                elif isinstance(v, dict) and isinstance(v.get('url'), str): yield v['url']
                elif isinstance(v, list):
                    for i in v:
                        if isinstance(i, str): yield i
                        elif isinstance(i, dict) and isinstance(i.get('url'), str): yield i['url']
            else:
                yield from walk_logo(v)
    elif isinstance(o, list):
        for i in o: yield from walk_logo(i)

BAD = re.compile(r'client|partner|customer|sponsor|trusted|investor|award|badge|g2\b|capterra|review|testimonial|press|featured|integration', re.I)

if INVESTORS: BAD = re.compile(r'client|customer|sponsor|trusted|award|badge|review|testimonial|press|featured', re.I)   # an investor's own name often holds "Partners" or "Investors"

def candidates(html, page_url, company):
    p = Page()
    try: p.feed(html)
    except Exception: pass
    base = urljoin(page_url, p.base) if p.base else page_url
    out = []
    def add(href, score, kind):
        if not href or href.startswith('data:'): return
        out.append((score, urljoin(base, href.strip()), kind))
    toks = [t for t in re.split(r'[^a-z0-9]+', company.lower()) if len(t) > 2][:2]
    for raw in p.ld:
        try: obj = json.loads(raw)
        except Exception: continue
        for u in walk_logo(obj): add(u, 90, 'json-ld')
    for im in p.imgs:
        src = im.get('src') or im.get('data-src') or ''
        meta = ' '.join([im.get('class', ''), im.get('id', ''), im.get('alt', ''), os.path.basename(urlparse(src).path)])
        if BAD.search(meta) or not src: continue
        if re.search(r'logo|brand', meta, re.I) and (im['_hdr'] or im['_i'] <= 5):
            if not im['_hdr']: continue   # logos outside the header are usually customer or partner logos
            add(src, 100 + (15 if any(t in meta.lower() for t in toks) else 0), 'header-logo')
    for l in p.links:
        rel = l.get('rel', '').lower(); href = l.get('href', '')
        sizes = max([int(x) for x in re.findall(r'(\d+)x\d+', l.get('sizes', ''))] or [0])
        if 'apple-touch-icon' in rel: add(href, 70 + min(sizes, 180) / 20, 'apple-touch-icon')
        elif 'icon' in rel:
            svg = href.lower().split('?')[0].endswith('.svg') or 'svg' in l.get('type', '')
            if svg or sizes >= 64: add(href, 50 + (5 if svg else 0), 'icon')
    root = f"{urlparse(page_url).scheme}://{urlparse(page_url).netloc}"
    add(root + '/apple-touch-icon.png', 30, 'default-apple')
    add(root + '/favicon.ico', 10, 'favicon')
    seen, res = set(), []
    for s, u, k in sorted(out, key=lambda x: -x[0]):
        if u not in seen:
            seen.add(u); res.append((s, u, k))
    return res[:7]

# ---------- images ----------
def sniff(b):
    if b[:8] == b'\x89PNG\r\n\x1a\n': return 'png'
    if b[:3] == b'\xff\xd8\xff': return 'jpg'
    if b[:4] == b'GIF8': return 'gif'
    if b[:4] == b'RIFF' and b[8:12] == b'WEBP': return 'webp'
    if b[:4] == b'\x00\x00\x01\x00': return 'ico'
    if b[:2] == b'BM': return 'bmp'
    head = b[:1000].lstrip().lower()
    if head.startswith(b'<svg') or (head.startswith(b'<?xml') and b'<svg' in b[:4000].lower()): return 'svg'
    return None

def run(cmd, timeout=40):
    return subprocess.run(cmd, capture_output=True, timeout=timeout)

def dims(path):
    r = run(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', path])
    m = re.findall(r'pixel(?:Width|Height): (\d+)', r.stdout.decode('utf8', 'ignore'))
    return (int(m[0]), int(m[1])) if len(m) == 2 else None

def to_bmp(src, dst, maxside=None):
    cmd = ['sips']
    if maxside: cmd += ['-Z', str(maxside)]
    cmd += ['-s', 'format', 'bmp', src, '--out', dst]
    if run(cmd).returncode != 0 or not os.path.exists(dst): return None
    return read_bmp(dst)

def read_bmp(path):
    d = open(path, 'rb').read()
    off = struct.unpack('<I', d[10:14])[0]
    hs, w, h, _, bpp, comp = struct.unpack('<IiiHHI', d[14:34])
    top_down = h < 0; h = abs(h)
    if bpp not in (24, 32) or w <= 0 or h <= 0 or w * h > 4_000_000: return None
    bytespp = bpp // 8; stride = (w * bytespp + 3) & ~3
    rows = []
    for y in range(h):
        sy = y if top_down else h - 1 - y
        row = d[off + sy * stride: off + sy * stride + w * bytespp]
        px = []
        for x in range(w):
            i = x * bytespp
            b, g, r = row[i], row[i + 1], row[i + 2]
            a = row[i + 3] if bytespp == 4 else 255
            px.append((r * a + 255 * (255 - a)) // 255 if False else (
                (r * a + 255 * (255 - a)) // 255, (g * a + 255 * (255 - a)) // 255, (b * a + 255 * (255 - a)) // 255))
        rows.append(px)
    return w, h, rows   # composited on white

def content_box(w, h, rows, thr=40):
    x0, y0, x1, y1 = w, h, -1, -1
    for y, row in enumerate(rows):
        for x, (r, g, b) in enumerate(row):
            if 255 - min(r, g, b) > thr:
                if x < x0: x0 = x
                if x > x1: x1 = x
                if y < y0: y0 = y
                if y > y1: y1 = y
    return None if x1 < 0 else (x0, y0, x1 + 1, y1 + 1)

def png_bytes(w, h, rows):
    raw = b''.join(b'\x00' + bytes(c for px in row for c in px) for row in rows)
    def ch(t, dat): return struct.pack('>I', len(dat)) + t + dat + struct.pack('>I', zlib.crc32(t + dat) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 6)) + ch(b'IEND', b'')

def flatten_bg(w, h, rows):
    """If the image has a flat, non-white background (all four corners alike), turn it into white,
    keeping the logo's own colour. Used for logos supplied by hand."""
    c = [rows[0][0], rows[0][w - 1], rows[h - 1][0], rows[h - 1][w - 1]]
    if max(abs(a[i] - c[0][i]) for a in c for i in range(3)) > 8 or min(c[0]) > 250: return rows
    bg = c[0]
    fg = min((px for row in rows for px in row), key=lambda p: sum(p))
    span = sum((fg[i] - bg[i]) ** 2 for i in range(3)) ** .5
    if span < 40: return rows
    out = []
    for row in rows:
        r2 = []
        for px in row:
            a = min(1.0, (sum((px[i] - bg[i]) ** 2 for i in range(3)) ** .5) / span)
            r2.append(tuple(round(255 * (1 - a) + fg[i] * a) for i in range(3)))
        out.append(r2)
    return out

def process(rawfile, kind, wk, normalize_bg=False):
    """returns (webp bytes, content w, content h) or raises ValueError(reason)"""
    nd = dims(rawfile) if kind != 'svg' else (512, 512)
    if not nd: raise ValueError('unreadable')
    if kind != 'svg' and max(nd) < 48: raise ValueError('too small')
    bmp = os.path.join(wk, 'a.bmp')
    img = to_bmp(rawfile, bmp, 480 if max(nd) > 480 or kind == 'svg' else None)
    if not img: raise ValueError('convert failed')
    w, h, rows = img
    if normalize_bg: rows = flatten_bg(w, h, rows)
    box = content_box(w, h, rows)
    if not box: raise ValueError('blank or near-white')
    x0, y0, x1, y1 = box; cw, ch_ = x1 - x0, y1 - y0
    if max(cw, ch_) < 36: raise ValueError('content too small')
    crop = [row[x0:x1] for row in rows[y0:y1]]
    filled = sum(1 for row in crop for (r, g, b) in row if 255 - min(r, g, b) > 40) / (cw * ch_)
    if cw / ch_ > 1.35 and filled > 0.8: raise ValueError('looks like a banner or photo')
    cpng = os.path.join(wk, 'c.png'); open(cpng, 'wb').write(png_bytes(cw, ch_, crop))
    scale = min(BOX / max(cw, ch_), 2.0)
    nw, nh = max(1, round(cw * scale)), max(1, round(ch_ * scale))
    spng = os.path.join(wk, 's.png')
    if run(['sips', '-z', str(nh), str(nw), '-s', 'format', 'png', cpng, '--out', spng]).returncode != 0: raise ValueError('scale failed')
    sm = to_bmp(spng, os.path.join(wk, 's.bmp'))
    if not sm: raise ValueError('scale read failed')
    sw, sh, srows = sm
    canvas = [[(255, 255, 255)] * CANVAS for _ in range(CANVAS)]
    ox, oy = (CANVAS - sw) // 2, (CANVAS - sh) // 2
    for y in range(min(sh, CANVAS)):
        canvas[oy + y][ox:ox + min(sw, CANVAS)] = srows[y][:CANVAS]
    lum = [(r + g + b) / 3 for row in canvas for (r, g, b) in row]
    if min(lum) > 175: raise ValueError('too pale')
    if sum(1 for v in lum if v < 235) / len(lum) < 0.025: raise ValueError('too faint or sparse')
    fpng = os.path.join(wk, 'f.png'); open(fpng, 'wb').write(png_bytes(CANVAS, CANVAS, canvas))
    fweb = os.path.join(wk, 'f.webp')
    if run(['cwebp', '-quiet', '-lossless', '-z', '6', fpng, '-o', fweb]).returncode != 0: raise ValueError('webp failed')
    return open(fweb, 'rb').read(), cw, ch_

# ---------- per company ----------
EXCLUDE = set(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'logo_exclude.txt')).read().split())

def do_company(item):
    sl, name, site = item
    if sl in EXCLUDE: return {'slug': sl, 'company': name, 'site': site, 'status': 'none', 'reason': 'excluded: wrong logo found'}
    wk = os.path.join(RAW, sl); os.makedirs(wk, exist_ok=True)
    res = {'slug': sl, 'company': name, 'site': site, 'status': 'none', 'reason': ''}
    if not site or not site.startswith(('http://', 'https://')):
        res['reason'] = 'no website'; return res
    try:
        data, final = get(site, 'text/html,application/xhtml+xml', 600_000, truncate=True)
        html = data[:600_000].decode('utf8', 'ignore')
    except Exception as e:
        res['reason'] = f'homepage: {type(e).__name__} {str(e)[:60]}'; return res
    best, fallback, tried = None, None, []
    for score, url, kind in candidates(html, final, name):
        try:
            b, _ = get(url, 'image/*,*/*;q=0.5', MAXBYTES)
        except Exception as e:
            tried.append(f'{kind}: fetch {type(e).__name__}'); continue
        k = sniff(b)
        if not k: tried.append(f'{kind}: not an image'); continue
        rawfile = os.path.join(wk, f'{kind}.{k}'); open(rawfile, 'wb').write(b)
        try:
            webp, cw, ch_ = process(rawfile, k, wk)
        except Exception as e:
            tried.append(f'{kind}: {e}'); continue
        got = {'webp': webp, 'url': url, 'kind': kind, 'aspect': round(cw / ch_, 2)}
        if got['aspect'] <= 3.2 and got['aspect'] >= 0.3: best = got; break
        fallback = fallback or got
    pick = best or fallback
    if not pick:
        res['reason'] = '; '.join(tried)[:200] or 'no candidates'; return res
    os.makedirs(OUT, exist_ok=True)
    open(os.path.join(OUT, sl + '.webp'), 'wb').write(pick['webp'])
    res.update(status='ok', logo_url=pick['url'], kind=pick['kind'], aspect=pick['aspect'], page=final, bytes=len(pick['webp']))
    return res

def write_manifest(results):
    have = sorted(f[:-5] for f in os.listdir(OUT) if f.endswith('.webp')) if os.path.isdir(OUT) else []
    src = os.path.join(OUT, 'SOURCES.csv'); rows = {}
    if os.path.exists(src):
        for r in csv.DictReader(open(src)): rows[r['slug']] = r
    for r in results:
        if r['status'] == 'ok':
            rows[r['slug']] = {'slug': r['slug'], 'company': r['company'], 'logo_url': r['logo_url'], 'found_on': r['page'], 'kind': r['kind']}
    json.dump(have, open(os.path.join(OUT, 'manifest.json'), 'w'), separators=(',', ':'))
    with open(src, 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n'); w.writerow(['slug', 'company', 'logo_url', 'found_on', 'kind'])
        for sl in have:
            if sl in rows: w.writerow([rows[sl][k] for k in ('slug', 'company', 'logo_url', 'found_on', 'kind')])

def import_files(specs):
    os.makedirs(OUT, exist_ok=True); results = []
    for spec in specs:
        sl, path = spec.split('=', 1); sl = slug(sl)
        b = open(path, 'rb').read(); k = sniff(b)
        if not k: print('not an image:', path); continue
        wk = os.path.join(RAW, sl); os.makedirs(wk, exist_ok=True)
        rawfile = os.path.join(wk, 'supplied.' + k); shutil.copyfile(path, rawfile)   # work on a copy
        webp, cw, ch_ = process(rawfile, k, wk, normalize_bg=True)
        open(os.path.join(OUT, sl + '.webp'), 'wb').write(webp)
        names = {slug(x['company']): x['company'] for x in json.load(open(os.path.join(ROOT, 'docs', 'companies.json')))}
        results.append({'slug': sl, 'company': names.get(sl, sl), 'status': 'ok', 'logo_url': 'supplied file ' + os.path.basename(path), 'page': 'provided by the company', 'kind': 'supplied'})
        print('imported', sl, len(webp), 'bytes')
    write_manifest(results)

def main():
    if '--import' in ARGS:
        return import_files([a for a in ARGS[ARGS.index('--import') + 1:] if not a.startswith('--')])
    D = json.load(open(os.path.join(ROOT, 'docs', 'investors.json' if INVESTORS else 'companies.json')))
    if INVESTORS: D = [{'company': x['name'], 'website': x['website']} for x in D if x.get('website')]
    seen, items = {}, []
    for x in D:
        s = slug(x['company'])
        if not s: continue
        if s in seen: print('slug collision', s, x['company'], '|', seen[s]); continue
        seen[s] = x['company']; items.append((s, x['company'], (x.get('website') or '').strip()))
    items.sort(key=lambda t: -next((c.get('total_raised_usd') or 0 for c in D if slug(c['company']) == t[0]), 0))
    if ONLY: items = [i for i in items if i[0] in ONLY]
    if not REFRESH: items = [i for i in items if not os.path.exists(os.path.join(OUT, i[0] + '.webp'))]
    if LIMIT: items = items[:LIMIT]
    os.makedirs(RAW, exist_ok=True)
    results = []
    with ThreadPoolExecutor(WORKERS) as ex:
        for r in ex.map(do_company, items):
            results.append(r); print(r['status'], r['slug'], r.get('kind', ''), r.get('aspect', ''), r['reason'][:70], flush=True)
    json.dump(results, open(os.path.join(WORK, 'results.json'), 'w'), indent=1)
    write_manifest(results)
    ok = [r for r in results if r['status'] == 'ok']
    print(f'{len(ok)} of {len(results)} logos')

main()
