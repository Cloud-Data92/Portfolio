"""Prepare public static assets locally. This script has no deployment step."""
import base64
import hashlib
import json
import os
import re
from pathlib import Path
import shutil
from urllib.parse import urlsplit
from zipfile import ZipFile, ZIP_DEFLATED

source = Path("docs")
output = Path("build/cloudflare")
output.parent.mkdir(exist_ok=True)
origin = os.getenv("SITE_ORIGIN") or os.getenv("CF_PAGES_URL")
if origin:
    parts = urlsplit(origin)
    if (parts.scheme != "https" or not parts.hostname or parts.hostname != parts.netloc
            or parts.query or parts.fragment or parts.path.strip("/")):
        raise ValueError("SITE_ORIGIN must be a bare HTTPS origin")
mode = os.getenv("CONTACT_MODE", "draft")
if mode not in ("draft", "dry-run", "send"):
    raise ValueError("Unknown contact mode")
if mode != "draft":
    site_key = os.getenv("TURNSTILE_SITE_KEY", "")
    if not os.getenv("SITE_ORIGIN") or not re.fullmatch(r"[A-Za-z0-9_-]{10,100}", site_key):
        raise ValueError("Explicit SITE_ORIGIN and public TURNSTILE_SITE_KEY required")
if output.exists():
    shutil.rmtree(output)
with ZipFile("build/matthew-cicco-analytics.zip","w",ZIP_DEFLATED) as bundle:
    for f in sorted(source.rglob("*")):
        relative = f.relative_to(source)
        if any(p.startswith(".") for p in relative.parts) or not f.is_file():
            continue
        if f.is_symlink() or f.suffix not in {".html",".js",".css",".svg",".png",".webp",".txt",".json",".woff2"}:
            raise ValueError(f"Unexpected public asset {relative}")
        target = output/relative
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(f,target)
        if f.suffix == ".html" and origin:
            target.write_text(target.read_text().replace("https://matthewcicco.com/assets/",
                                                         origin.rstrip("/")+"/assets/"))
        if mode != "draft" and relative.as_posix() == "home.js":
            config = ", ".join(json.dumps(x) for x in (site_key, origin.rstrip("/"), mode))
            call = 'initContact(document.querySelector("#inquiry"));'
            content = target.read_text()
            if content.count(call) != 1:
                raise ValueError("Contact entry point changed")
            target.write_text('import {enableDelivery} from "./contact-client.js";\n' +
                content.replace(call, 'initContact(document.querySelector("#inquiry"), '
                                     f'(...args) => enableDelivery(...args, {config}));'))
            client = output / "contact-client.js"
            shutil.copyfile("worker/client.js", client)
            bundle.write(client, client.name)
        bundle.write(target,relative.as_posix())
    if origin == "https://matthewcicco.com" and mode == "draft":
        # Allow only the two local module initializers. The illustration is an
        # embedded same-origin SVG, so it must be allowed to frame itself.
        hashes = sorted({
            "'sha256-" + base64.b64encode(hashlib.sha256(js.encode()).digest()).decode() + "'"
            for html in output.rglob("*.html")
            for js in re.findall(r'<script type="module">(.*?)</script>', html.read_text(), re.S)
        })
        headers = """/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Strict-Transport-Security: max-age=86400
  Content-Security-Policy: default-src 'self'; base-uri 'none'; frame-ancestors 'self'; form-action 'none'; object-src 'self'; frame-src 'self' https://public.tableau.com; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' """ + " ".join(hashes) + "\n"
        # Keep HTML unchanged at the edge, including the script allowlist.
        # Leave JS, fonts and the replay data eligible for compression.
        for page in output.rglob("*.html"):
            path = "/" + page.relative_to(output).with_suffix("").as_posix()
            headers += path.removesuffix("index") + "\n  Cache-Control: public, max-age=0, must-revalidate, no-transform\n"
        (output / "_headers").write_text(headers)
        bundle.write(output / "_headers", "_headers")
        # Workers Static Assets matches redirects by path. Isolate the alias
        # so requests to the canonical host never enter a redirect loop.
        alias = output.parent / "www"
        if alias.exists():
            shutil.rmtree(alias)
        alias.mkdir()
        (alias / "_redirects").write_text(f"/ {origin}/ 301\n/* {origin}/:splat 301\n")
        (alias / "index.html").write_text(
            f'<!doctype html><html lang="en"><title>Matthew Cicco</title>'
            f'<a href="{origin}/">Open Matthew Cicco’s portfolio</a></html>')
    print(f"{len(bundle.namelist())} public files packaged from docs/")
