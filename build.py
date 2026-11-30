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
html = html.replace('<link rel="stylesheet" href="css/styles.css">', f"<style>\n{css}\n</style>")

# 3. a map of every image named in data.js, then the scripts
data_js = (root / "js" / "data.js").read_text(encoding="utf-8")
assets = {m.group(1): data_uri(m.group(1)) for m in ASSET.finditer(data_js)}
assets_js = "window.CSC_ASSETS = " + json.dumps(assets) + ";"
html = html.replace('<script src="js/data.js"></script>',
                    script(assets_js) + "\n  " + script(data_js, ' id="csc-data"'))
for name in ("edit-pre.js", "fil.js", "main.js", "edit.js", "admin.js"):
    js = (root / "js" / name).read_text(encoding="utf-8")
    html = html.replace(f'<script src="js/{name}"></script>', script(js))

# the Claude version keeps its own storage, so the Firebase connector stays out
html = html.replace('  <script src="js/fire.js"></script>\n', "")

out = root / "dist"
out.mkdir(exist_ok=True)
(out / "index.html").write_text(html, encoding="utf-8")
print(f"Wrote {out / 'index.html'} ({len(html):,} bytes)")
