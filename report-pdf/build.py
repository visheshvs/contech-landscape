"""Builds the PDF of each year's key points from the report page, into docs/report/pdf/.

Run it again whenever the data or the report changes: the PDFs do not update themselves.
Start the site preview first (port 8123), then run one of:
  uv run --with pypdf python report-pdf/build.py            the PDFs
  python3 report-pdf/build.py covers     a picture of each cover option, into report-pdf/drafts/
  python3 report-pdf/build.py linkedin   the pictures for the LinkedIn article, into report-pdf/linkedin/
"""
import atexit, functools, pathlib, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor

HERE = pathlib.Path(__file__).parent
DOCS = HERE.parent / "docs"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
REPORT = "http://localhost:8123/report/?year="
SITE = "https://visheshvs.github.io/contech-landscape/"
YEARS = ["2026", "2025", "2024"]
COVER = "a"  # a: day, b: night, c: the year as buildings


def chrome(profile, *args, **kw):
    return subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={tmp}/{profile}",
                             "--virtual-time-budget=8000", *args], stderr=subprocess.DEVNULL, **{"stdout": subprocess.DEVNULL, **kw})


def finish(proc, done, what):
    """Chrome sometimes stays open after its work is done, so stop it once the output is complete."""
    end = time.time() + 40
    while time.time() < end and proc.poll() is None and not done():
        time.sleep(0.3)
    ok = done()
    if proc.poll() is None:
        proc.terminate()
    proc.wait()
    if not ok:
        sys.exit(f"Chrome did not produce {what}")


@functools.lru_cache(None)  # each report is read once, however many files use it
def read_report(year, view):
    for attempt in range(3):  # the page can be read before its data arrives when the computer is busy
        path = pathlib.Path(tmp, f"{year}-{view}-{attempt}.html")
        with open(path, "wb") as out:
            proc = chrome(f"r{year}{view}{attempt}", "--dump-dom", f"{REPORT}{year}&view={view}", stdout=out)
            finish(proc, lambda: b"</html>" in path.read_bytes()[-200:], "the report page; is the preview running?")
        main = re.search(r"<main.*</main>", path.read_text(), re.S)
        if main and 'id="t-b1"' in main[0]:
            return re.sub(r"<script.*?</script>", "", main[0], flags=re.S)
    sys.exit("The report page did not load fully")


def page(template, year, **extra):
    css = (DOCS / "viz.css").read_text() + (DOCS / "report" / "report.css").read_text().split("@media print{")[0]
    # the report's own styles, always in their wide layout
    css = re.sub(r"\((max|min)-width:\d+px\)", r"(\1-width:1px)", css)
    html = (HERE / template).read_text().replace("/*SITECSS*/", css).replace("/*ART*/", (HERE / "art.js").read_text()).replace("/*YEAR*/", year)
    html = html.replace("<!--FULL-->", read_report(year, "full")).replace("<!--KEY-->", read_report(year, "key"))
    for k, v in extra.items():
        html = html.replace(f"/*{k}*/", v)
    src = pathlib.Path(tmp, f"{template}-{year}-{'-'.join(extra.values())}.html")
    src.write_text(html)
    return src


def picture(src, size, scale, target):
    made = pathlib.Path(tmp, target.name)
    finish(chrome("s" + target.stem, f"--screenshot={made}", f"--window-size={size}", f"--force-device-scale-factor={scale}", src.as_uri()),
           lambda: made.exists() and made.read_bytes()[-8:-4] == b"IEND", target.name)
    if made.stat().st_size < 15000:
        sys.exit(f"{target.name} came out blank: the template hit an error, or something does not fit")
    target.write_bytes(made.read_bytes())
    print(target)


tmp = tempfile.mkdtemp()
atexit.register(shutil.rmtree, tmp, ignore_errors=True)
what = sys.argv[1] if len(sys.argv) > 1 else "pdf"



def pdf(year):
    made = pathlib.Path(tmp, f"{year}.pdf")
    finish(chrome("p" + year, "--no-pdf-header-footer", f"--print-to-pdf={made}", page("template.html", year, COVER=COVER, ONLY="").as_uri()),
           lambda: made.exists() and made.read_bytes()[-8:].strip().endswith(b"%%EOF"), year)
    if made.stat().st_size < 20000:
        sys.exit(f"The {year} PDF came out blank: the template hit an error, or a page has too much on it")
    target = DOCS / "report" / "pdf" / f"contech-landscape-{year}.pdf"
    # file details, so a copy passed around still says where it came from
    import pypdf
    out = pypdf.PdfWriter(clone_from=made)
    out.add_metadata({"/Title": f"ConTech Landscape {year} year-end report: key points", "/Author": "Vishesh Vikram Singh", "/Creator": "ConTech Landscape",
                      "/Subject": f"Source: {SITE}report/?year={year}. Data under CC BY 4.0. It covers the companies in the directory, not the whole market, and funding is only as complete as public announcements.",
                      "/Keywords": f"ConTech Landscape, {SITE}"})
    out.write(target)
    print(target)


def cover(c):
    picture(page("template.html", "2026", COVER=c, ONLY="cover"), "816,1056", 2, HERE / "drafts" / f"cover-{c}.png")


CHARTS = {"cover": "cover", "funding": "t-a4", "robotics": "y-b8", "raises": "y-a2", "acquisitions": "y-b4", "investors": "y-a3"}


def linkedin(n):
    src = page("linkedin.html", "2026", PICTURE=CHARTS[n])
    if n == "cover":
        return picture(src, "1920,1080", 1, HERE / "linkedin" / "cover.png")
    # charts differ in height, so measure first and make the picture fit
    dump = pathlib.Path(tmp, f"{n}-size.html")
    with open(dump, "wb") as out:
        finish(chrome("m" + n, "--window-size=640,1200", "--dump-dom", src.as_uri(), stdout=out), lambda: b"</html>" in dump.read_bytes()[-200:], n)
    size = re.search(r'<body[^>]*data-height="(\d+)"', dump.read_text())
    if not size:
        sys.exit(f"{n}: the chart did not draw")
    picture(src, f"640,{size[1]}", 3, HERE / "linkedin" / f"{n}.png")


for folder in [DOCS / "report" / "pdf", HERE / "drafts", HERE / "linkedin"]:
    folder.mkdir(exist_ok=True)
make, items = {"covers": (cover, "abc"), "linkedin": (linkedin, list(CHARTS))}.get(what, (pdf, YEARS))
if what != "pdf":
    read_report("2026", "full"), read_report("2026", "key")
with ThreadPoolExecutor(3) as pool:  # three at a time
    list(pool.map(make, items))
