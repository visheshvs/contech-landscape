"""Builds the four-page PDF brief for each year from the report page, into docs/report/pdf/.

Run it again whenever the data or the report changes: the PDFs do not update themselves.
Start the site preview first (port 8123), then run:  python3 report-pdf/build.py
"""
import atexit, pathlib, re, shutil, subprocess, sys, tempfile, time

HERE = pathlib.Path(__file__).parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
REPORT = "http://localhost:8123/report/?year="
YEARS = ["2026", "2025", "2024"]
OUT = HERE.parent / "docs" / "report" / "pdf"


def chrome(tmp, profile, *args):
    return subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", f"--user-data-dir={tmp}/{profile}",
                             "--virtual-time-budget=8000", *args], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)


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


tmp = tempfile.mkdtemp()
atexit.register(shutil.rmtree, tmp, ignore_errors=True)
OUT.mkdir(exist_ok=True)
dumps = {}
for y in YEARS:
    path = pathlib.Path(tmp, f"report-{y}.html")
    with open(path, "wb") as out:
        dumps[y] = (path, subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", f"--user-data-dir={tmp}/r{y}",
                    "--virtual-time-budget=8000", "--dump-dom", REPORT + y], stdout=out, stderr=subprocess.DEVNULL))
jobs = []
for y, (path, proc) in dumps.items():
    finish(proc, lambda: b"</html>" in path.read_bytes()[-200:], "the report page; is the preview running?")
    main = re.search(r"<main.*</main>", path.read_text(), re.S)
    if not main or 'id="y-b13"' not in main[0]:
        sys.exit("The report page did not load fully")
    body = re.sub(r"<script.*?</script>", "", main[0], flags=re.S)
    page = (HERE / "template.html").read_text().replace("<!--REPORT-->", body).replace("/*YEAR*/", y)
    page = page.replace("</style>", "@page{size:8.5in 11in;margin:0}</style>", 1)
    src = pathlib.Path(tmp, f"{y}.html"); src.write_text(page)
    made = pathlib.Path(tmp, f"{y}.pdf")
    jobs.append((y, made, chrome(tmp, "p" + y, "--no-pdf-header-footer", f"--print-to-pdf={made}", src.as_uri())))
for y, made, proc in jobs:
    finish(proc, lambda: made.exists() and made.read_bytes()[-8:].strip().endswith(b"%%EOF"), y)
    if made.stat().st_size < 5000:
        sys.exit(f"The {y} brief came out blank: the template hit an error, or a page has too much on it")
    target = OUT / f"contech-landscape-{y}.pdf"
    target.write_bytes(made.read_bytes())
    print(target)
