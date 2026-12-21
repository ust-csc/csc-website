"""Bundle the site into one self-contained file: dist/index.html.

Images referenced in index.html are inlined as data URIs. Images named in js/data.js
keep their assets/ paths in the data and are shipped in a separate CSC_ASSETS map,
so "Export data.js" from the single-file site still writes plain assets/ paths.
"""
import base64, json, re
from pathlib import Path

root = Path(__file__).parent
MIME = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg"}
ASSET = re.compile(r'"(assets/[^"]+\.(png|jpe?g))"', re.I)


def data_uri(rel):
    ext = rel.rsplit(".", 1)[1].lower()
    return f"data:{MIME[ext]};base64," + base64.b64encode((root / rel).read_bytes()).decode()


def script(js, tag_id=""):
    # keep the bundled script from closing early if any text contains "</script"
    js = re.sub(r"</(script)", r"<\\/\1", js, flags=re.I)
    return f"<script{tag_id}>\n{js}\n</script>"


html = (root / "index.html").read_text(encoding="utf-8")
css = (root / "css" / "styles.css").read_text(encoding="utf-8")

# 1. inline images used directly in the HTML (logo, cover, favicon)
html = ASSET.sub(lambda m: f'"{data_uri(m.group(1))}"', html)

# 2. stylesheet (fonts inlined so the single file works offline)
css = re.sub(r'url\("\.\./(assets/fonts/[^"]+\.woff2)"\)',
             lambda m: 'url("data:font/woff2;base64,' + base64.b64encode((root / m.group(1)).read_bytes()).decode() + '")', css)
for _img in ("csc-logo-transparent.png", "crest-mark-light.png", "crest-mark-dark.png"):
    css = css.replace(f'url("../assets/{_img}")', 'url("' + data_uri('assets/' + _img) + '")')
html = html.replace('<link rel="stylesheet" href="css/styles.css">', f"<style>\n{css}\n</style>")

# 3. a map of every image named in data.js, then the scripts
data_js = (root / "js" / "data.js").read_text(encoding="utf-8")
assets = {m.group(1): data_uri(m.group(1)) for m in ASSET.finditer(data_js)}
assets_js = "window.CSC_ASSETS = " + json.dumps(assets) + ";"
html = html.replace('<script src="js/data.js"></script>',
                    script(assets_js) + "\n  " + script(data_js, ' id="csc-data"'))
# 3b. the Claude preview only: sample events, so the Events spotlight and Events around campus can be seen
#     (they show only while there are no real promos; never part of the GitHub site)
samples = {k: "data:image/jpeg;base64," + base64.b64encode((root / "tools" / "samples" / f"{k}.jpg").read_bytes()).decode()
           for k in ("eng", "nur", "arki", "org") if (root / "tools" / "samples" / f"{k}.jpg").exists()}
if len(samples) == 4:
    sample_js = """(function () {
  var D = window.CSC_DATA; if (!D || (D.promos || []).length) return;
  var IMG = %s, M = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  var day = function (n) { var d = new Date(Date.now() + 8 * 36e5 + n * 864e5); return d.toISOString().slice(0, 10); };
  var txt = function (n) { var d = new Date(Date.now() + 8 * 36e5 + n * 864e5); return M[d.getUTCMonth()] + " " + d.getUTCDate() + ", " + d.getUTCFullYear(); };
  var ev = function (img, title, by, org, n, place, text, cta) { return { title: title, image: IMG[img], imageAlt: title + " sample pubmat", date: day(n), showUntil: day(n + 2),
    when: txt(n) + " \u00b7 " + place, text: text, link: "https://www.facebook.com/USTCSC", ctaLabel: cta, by: by, org: org, spotlight: true, sample: true }; };
  D.promos = [
    ev("eng", "Engineering Week Fair", "Faculty of Engineering", "", 3, "UST Engineering Lobby", "Sample event to preview the layout. Booths, exhibits and contests.", "Learn more"),
    ev("nur", "Blood Drive", "College of Nursing", "", 6, "Tan Yan Kee Student Center", "Sample event to preview the layout.", "Register"),
    ev("arki", "Design Charrette", "College of Architecture", "", 9, "Beato Angelico Building", "Sample event to preview the layout. A one-day design sprint.", "Register"),
    ev("org", "Debate Open", "org", "Sample Student Organization", 12, "Albertus Magnus Auditorium", "Sample event to preview the layout.", "Learn more")
  ];
})();""" % json.dumps(samples)
    html = html.replace(script(data_js, ' id="csc-data"'), script(data_js, ' id="csc-data"') + "\n  " + script(sample_js), 1)

for name in ("fire.js", "edit-pre.js", "fil.js", "main.js", "edit.js", "admin.js", "textedit.js", "promote.js", "inbox.js", "notify.js", "hero-fx.js", "seasons.js"):   # fire.js switches itself off in the Claude version
    js = (root / "js" / name).read_text(encoding="utf-8")
    html = html.replace(f'<script src="js/{name}"></script>', script(js))


out = root / "dist"
out.mkdir(exist_ok=True)
(out / "index.html").write_text(html, encoding="utf-8")
print(f"Wrote {out / 'index.html'} ({len(html):,} bytes)")
