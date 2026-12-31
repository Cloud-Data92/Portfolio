"""Prepare public static assets locally. This script has no deployment step."""
import os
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
if output.exists():
    shutil.rmtree(output)
with ZipFile("build/matthew-cicco-analytics.zip","w",ZIP_DEFLATED) as bundle:
    for f in sorted(source.rglob("*")):
        relative = f.relative_to(source)
        if any(p.startswith(".") for p in relative.parts) or not f.is_file():
            continue
        if f.is_symlink() or f.suffix not in {".html",".js",".css",".svg",".png",".txt",".json",".woff2",".sql"}:
            raise ValueError(f"Unexpected public asset {relative}")
        target = output/relative
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(f,target)
        if f.suffix == ".html" and origin:
            target.write_text(target.read_text().replace("https://cloud-data92.github.io/Portfolio/assets/",
                                                         origin.rstrip("/")+"/assets/"))
        bundle.write(target,relative.as_posix())
    print(f"{len(bundle.namelist())} public files packaged from docs/")
