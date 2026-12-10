"""Stage only application runtime assets; never ship the development repository.
Preserve existing relative paths, legal notices, and on-device data schemas.
"""
from pathlib import Path
import json
import shutil
import sys
from urllib.parse import urlsplit, unquote
import re

MODULES = ("survey", "drawing", "schmidt", "tilt")
RUNTIME_EXTS = {".html", ".htm", ".js", ".mjs", ".css", ".json", ".webmanifest",
                ".svg", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico",
                ".woff", ".woff2", ".ttf", ".otf", ".wasm", ".avif",
                ".bin", ".data", ".hwpx", ".hwp", ".docx", ".xlsx", ".xls", ".pdf"}
ROOT_FILES = {"index.html", "receive.html", "version.json", "manifest.webmanifest",
              "seob-sw.js", "recovery-v92.js"}
ROOT_PREFIXES = ("sarch-", "smetric-icon-", "seob-icon-")

def legal(p):
    return p.name == "sarch-theme-sources.txt" or "저작권" in p.name or "LICENSE" in p.name.upper()

def permitted(rel):
    if any(part.startswith(".") for part in rel.parts):
        return False
    if legal(rel):
        return len(rel.parts) == 1 or rel.parts[0] in MODULES
    if rel.suffix.lower() not in RUNTIME_EXTS:
        return False
    if len(rel.parts) == 1:
        return rel.name in ROOT_FILES or rel.name.startswith(ROOT_PREFIXES)
    return rel.parts[0] in MODULES

def stage(source, out):
    source, out = Path(source).resolve(), Path(out).resolve()
    if source == out or out in source.parents or out.exists():
        raise ValueError("Output must be a new directory outside the runtime source folders")
    if any(out == source / m or source / m in out.parents for m in MODULES):
        raise ValueError("Output cannot be inside an application module")
    out.mkdir(parents=True)
    paths = list(source.iterdir())
    for m in MODULES:
        paths.extend((source / m).rglob("*"))
    for p in paths:
        if p.is_symlink():
            raise ValueError("Unexpected symlink: " + str(p))
        if not p.is_file():
            continue
        rel = p.relative_to(source)
        if permitted(rel):
            dst = out / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, dst)
    required = ROOT_FILES | {m + "/index.html" for m in MODULES} | {m + "/sw.js" for m in MODULES}
    required |= {"survey/photo_album_template.hwpx", "survey/vendor/exceljs.min.js",
                 "survey/jszip.min.js", "survey/cost-data.json", "sarch-icon.svg"}
    assert all((out / p).is_file() for p in required), "Runtime asset missing"
    assert json.loads((out / "version.json").read_text())["version"] > 0
    # Confirm all static local URLs in the canonical service-worker core lists exist.
    for worker in [out / "seob-sw.js", *[out / m / "sw.js" for m in MODULES]]:
        code = worker.read_text(encoding="utf-8")
        for match in re.finditer(r"\b(?:CORE|ASSETS|PRECACHE|PRECACHE_ASSETS|FILES)\s*=\s*\[([^\]]*)\]", code):
            for raw in re.findall(r"""["']([^"']+)["']""", match.group(1)):
                u = urlsplit(raw)
                if u.scheme or u.netloc or not u.path:
                    continue
                if u.path.startswith("/SEOB/"):
                    target = out / unquote(u.path[len("/SEOB/"):])
                elif u.path.startswith("/"):
                    continue
                else:
                    target = worker.parent / unquote(u.path)
                if target.is_dir():
                    target /= "index.html"
                assert target.resolve().is_relative_to(out) and target.is_file(), (worker.name, raw)
    files = [p for p in out.rglob("*") if p.is_file()]
    assert all(permitted(p.relative_to(out)) for p in files)
    print("Runtime files:", len(files), "| development folders, archives, source maps and logs excluded")
    return out

if __name__ == "__main__":
    stage(*sys.argv[1:3])
