"""Build the GitHub introduction and compatibility links for GitHub Pages."""
import json
from pathlib import Path
import re
import shutil
import subprocess

docs = Path("docs")
out = Path("build/pages")
source = Path("technical")
domain = "https://matthewcicco.com/"
if out.exists():
    shutil.rmtree(out)
out.mkdir(parents=True)
# Keep existing public image URLs, including the social preview.
shutil.copytree(docs / "assets", out / "assets")


template = (source / "index.html").read_text()
if template.count("<body>") != 1 or 'src="links.js"' not in template:
    raise ValueError("The introduction must preserve legacy navigation")
(out / "index.html").write_text(template.replace("<body>", '<body data-page="">'))

cases = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    'import {cases} from "./docs/lab/catalog.js"; console.log(JSON.stringify(Object.keys(cases)))',
])) + ["warehouse"]
anchors = {}
for filename in ("index.html", "about.html", "cases.html", "lineage.html", "lab/index.html",
                 "lab/events.html", "lab/triage.html", "404.html"):
    page = filename.removesuffix("index.html").removesuffix(".html")
    anchors[page] = re.findall(r'\bid="([a-zA-Z0-9_-]+)"', (docs / filename).read_text())
    if not page:
        # Demos that moved to the case studies page keep their old addresses.
        anchors[page] += ["lab", "billing", "risk", "batch", "operations"]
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
<p><a href="/Portfolio/">About Matthew Cicco</a></p></main></body></html>''')
(out / "links.js").write_text(f"const anchors = {json.dumps(anchors)}, cases = {json.dumps(cases)};\n"
                              + (source / "links.js").read_text())
print(f"Built the GitHub introduction and {len(anchors) - 2} legacy routes")
