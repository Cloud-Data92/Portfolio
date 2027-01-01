"""Build a static technical index and compatibility links for GitHub Pages."""
from html import escape
import json
from pathlib import Path
import re
import shutil
import subprocess

docs = Path("docs")
out = Path("build/pages")
source = Path("technical")
repo = "https://github.com/Cloud-Data92/Portfolio"
domain = "https://matthewcicco.com/"
if out.exists():
    shutil.rmtree(out)
out.mkdir(parents=True)
# Keep existing public image URLs, including the social preview.
shutil.copytree(docs / "assets", out / "assets")


def link(match):
    label, url = match.groups()
    if not url.startswith(domain):
        path = Path(url)
        if path.is_absolute() or ".." in path.parts or not path.exists():
            raise ValueError(f"Unexpected README link {url}")
        kind = "tree" if path.is_dir() else "blob"
        url = f"{repo}/{kind}/main/{url}"
    return f'<a href="{escape(url)}">{escape(label)}</a>'


rows = []
for line in Path("README.md").read_text().splitlines():
    if line.startswith("| ["):
        cells = line.strip("|").split("|")
        if len(cells) != 2:
            raise ValueError("Expected two project columns")
        spans = [re.sub(r'\[([^\]]+)\]\(([^)]+)\)', link, escape(c.strip())) for c in cells]
        rows.append("<li><span>" + "</span><span>".join(spans) + "</span></li>")
if len(rows) < 4:
    raise ValueError("README project table is missing entries")
template = (source / "index.html").read_text().replace("<body>", '<body data-page="">')
(out / "index.html").write_text(template.replace("<!-- project rows -->", "\n      ".join(rows)))

cases = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    'import {cases} from "./docs/lab/catalog.js"; console.log(JSON.stringify(Object.keys(cases)))',
])) + ["warehouse"]
anchors = {}
for filename in ("index.html", "about.html", "lineage.html", "lab/index.html",
                 "lab/events.html", "lab/triage.html", "404.html"):
    page = filename.removesuffix("index.html").removesuffix(".html")
    anchors[page] = re.findall(r'\bid="([a-zA-Z0-9_-]+)"', (docs / filename).read_text())
    if not page:
        continue
    if page == "lab/":
        anchors[page] += ["method", "sql"]
    target = out / filename
    target.parent.mkdir(exist_ok=True)
    script = "../links.js" if page.startswith("lab/") else "links.js"
    error = page == "404"
    title = "Page not found" if error else "This project has moved"
    dest = domain if error else domain + page
    loader = "" if error else f'<script defer src="{script}"></script>'
    target.write_text(f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · Matthew Cicco</title><meta name="robots" content="noindex">
<link rel="canonical" href="{dest}">{loader}</head>
<body data-page="{page}" style="margin:8vw;font:1rem/1.6 system-ui"><main>
<h1>{title}</h1><a href="{dest}">Visit Matthew Cicco’s portfolio</a>
<p><a href="/Portfolio/">Back to the technical index</a></p></main></body></html>''')
(out / "links.js").write_text(f"const anchors = {json.dumps(anchors)}, cases = {json.dumps(cases)};\n"
                              + (source / "links.js").read_text())
print(f"Built {len(rows)} project rows and {len(anchors) - 2} legacy routes")
