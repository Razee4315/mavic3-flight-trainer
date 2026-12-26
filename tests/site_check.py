"""Check the built website and the hosted simulator's files. Needs only Python: python tests/site_check.py

The page list comes from the registry in site/, so a new page is checked without editing this file or CI.
"""
import json
import re
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
sys.path.insert(0, str(ROOT / "site"))
import pages  # noqa: E402

SITE, BASE = pages.SITE, pages.BASE
REGISTRY = pages.load()
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
SVG_SOLO = {"path", "circle", "rect", "line", "polygon", "ellipse"}
TYPES = {"WebSite", "WebApplication", "Offer", "Organization", "Person", "BreadcrumbList", "ListItem", "ItemList", "FAQPage", "Question", "Answer",
         "Article", "CollectionPage", "VideoObject", "ImageObject", "Thing"}
JS_LIMIT = 2_000_000     # Google reads the first 2 MB of a page or script
SHELL_LIMIT = 200_000
errors: list[str] = []


def fail(where, what):
    errors.append(f"{where}: {what}")


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack, self.refs, self.metas, self.links, self.ids, self.headings = [], [], [], [], [], []
        self.titles, self.json, self.images, self.wrong, self.lang = [], [], [], [], None
        self._text = None

    def note(self, tag, attrs):
        a, line = dict(attrs), self.getpos()[0]
        if tag == "html":
            self.lang = a.get("lang")
        if a.get("id"):
            self.ids.append(a["id"])
        if tag == "meta":
            self.metas.append(a)
            if a.get("property") == "og:image" or a.get("name") == "twitter:image":
                self.refs.append((a.get("content", ""), line))
        if tag == "link":
            self.links.append(a)
        if tag == "img":
            self.images.append((a, line))
        for name in ("href", "src", "poster", "data-clip", "data-model", "data-three", "data-script"):
            if a.get(name):
                self.refs.append((a[name], line))
        for name in ("srcset", "imagesrcset"):
            for part in (a.get(name) or "").split(","):
                if part.strip():
                    self.refs.append((part.split()[0], line))

    def handle_starttag(self, tag, attrs):
        self.note(tag, attrs)
        if tag not in VOID:
            self.stack.append((tag, self.getpos()[0]))
        if tag == "title" and not any(t == "svg" for t, _ in self.stack[:-1]) or tag == "h1" or tag == "script" and dict(attrs).get("type") == "application/ld+json":
            self._text = []

    def handle_startendtag(self, tag, attrs):
        self.note(tag, attrs)

    def handle_data(self, data):
        if self._text is not None:
            self._text.append(data)

    def handle_endtag(self, tag):
        line = self.getpos()[0]
        if self._text is not None and tag in ("title", "h1", "script"):
            text = " ".join("".join(self._text).split()) if tag != "script" else "".join(self._text)
            {"title": self.titles, "h1": self.headings, "script": self.json}[tag].append(text)
            self._text = None
        if tag in VOID:
            return
        if not self.stack or self.stack[-1][0] != tag:
            self.wrong.append(f"line {line}: </{tag}> closes {self.stack[-1] if self.stack else 'nothing'}")
        else:
            self.stack.pop()


def local(ref, page_file):
    """The file an address of ours points at, or None for other people's addresses."""
    ref = ref.strip()
    if not ref or ref.startswith(("#", "data:", "mailto:", "blob:")):
        return None
    if ref.startswith(SITE):
        path = urlparse(ref[len(SITE):]).path
    elif re.match(r"(https?:)?//", ref):
        return None
    elif ref.startswith(BASE):
        path = urlparse(ref[len(BASE):]).path
    elif ref.startswith("/"):
        fail(page_file, f"address outside {BASE}: {ref}")
        return None
    else:
        target = (page_file.parent / unquote(urlparse(ref).path)).resolve()
        return target / "index.html" if target.is_dir() else target
    target = DOCS / unquote(path)
    return target / "index.html" if not path or path.endswith("/") else target


def check_page(file, canonical, limits=True):
    name = file.relative_to(ROOT).as_posix()
    raw = file.read_text(encoding="utf-8")
    if not raw.lstrip().lower().startswith("<!doctype html>"):
        fail(name, "missing <!doctype html>")
    p = Page()
    p.feed(raw)
    for w in p.wrong:
        fail(name, w)
    for tag, line in p.stack:
        fail(name, f"<{tag}> from line {line} is never closed")
    title = p.titles[0] if p.titles else ""
    desc = next((m.get("content", "").strip() for m in p.metas if m.get("name") == "description"), "")
    if not title:
        fail(name, "no title")
    if not desc:
        fail(name, "no description")
    if not p.lang:
        fail(name, "no language on <html>")
    found = [l.get("href") for l in p.links if l.get("rel") == "canonical"]
    if canonical and found != [canonical]:
        fail(name, f"canonical should be {canonical}, found {found}")
    if not canonical and not any(m.get("name") == "robots" and "noindex" in m.get("content", "") for m in p.metas):
        fail(name, "should be marked noindex")
    if limits:
        if len(p.headings) != 1 or not p.headings[0]:
            fail(name, f"needs exactly one h1, found {p.headings}")
        for need in ("og:title", "og:description", "og:url", "og:image", "og:image:alt"):
            if not any(m.get("property") == need for m in p.metas):
                fail(name, f"no {need}")
    for i in {i for i in p.ids if p.ids.count(i) > 1}:
        fail(name, f"id used twice: {i}")
    for a, line in p.images:
        if "alt" not in a:
            fail(name, f"line {line}: image without alt: {a.get('src')}")
        if limits and not (a.get("width") and a.get("height")):
            fail(name, f"line {line}: image without width and height: {a.get('src')}")
    for text in p.json:
        try:
            data = json.loads(text)
        except ValueError as e:
            fail(name, f"structured data does not parse: {e}")
            continue
        kinds = re.findall(r'"@type":\s*"([^"]+)"', json.dumps(data))
        for k in set(kinds) - TYPES:
            fail(name, f"unexpected structured data type {k}")
        if re.search(r'"(aggregateRating|review|reviews)"', text):
            fail(name, "structured data must not claim ratings or reviews")
    linked = set()
    for ref, line in p.refs:
        target = local(ref, file)
        if target is None:
            continue
        if not target.is_file():
            fail(name, f"line {line}: nothing at {ref}")
        linked.add(target.resolve())
        if "/app/?" in ref:
            fail(name, f"line {line}: link to app/#..., not app/?... : {ref}")
        where = urlparse(ref)
        if where.fragment and target.suffix == ".html" and "/app/" not in where.path and target.is_file():
            if f'id="{where.fragment}"' not in target.read_text(encoding="utf-8"):
                fail(name, f"line {line}: no #{where.fragment} on {ref}")
    for ref in re.findall(r'href="#([\w-]+)"', raw):
        if ref not in p.ids:
            fail(name, f"no element with id {ref}")
    return p, linked


def check_app():
    """The hosted simulator: a light page whose parts all exist, and an offline file that needs nothing else."""
    shell, folder = DOCS / "app/index.html", DOCS / "app/files"
    raw = shell.read_bytes()
    if len(raw) > SHELL_LIMIT:
        fail("docs/app/index.html", f"{len(raw)} bytes, the limit is {SHELL_LIMIT}")
    text = raw.decode("utf-8")
    named = set(re.findall(r"files/([\w.-]+)", text))
    if not any(n.startswith("trainer.") for n in named) or not any(n.startswith("three.") for n in named):
        fail("docs/app/index.html", "does not load its scripts")
    seen, todo = set(), named
    while todo:
        n = todo.pop()
        if n in seen:
            continue
        seen.add(n)
        f = folder / n
        if not f.is_file():
            fail("docs/app/index.html", f"files/{n} does not exist")
        elif f.suffix == ".js":
            if f.stat().st_size > JS_LIMIT:
                fail(f"docs/app/files/{n}", f"{f.stat().st_size} bytes, the limit for a script is {JS_LIMIT}")
            body = f.read_text(encoding="utf-8")
            todo |= set(re.findall(r"files/([\w.-]+\.\w+)", body)) | set(re.findall(r"from '\./([\w.-]+\.js)'", body))
    for f in folder.iterdir():
        if f.name not in seen:
            fail(f"docs/app/files/{f.name}", "nothing uses this file")
        if not re.fullmatch(r"[\w-]+\.[0-9a-f]{10}\.\w+", f.name):
            fail(f"docs/app/files/{f.name}", "name has no content stamp")
    single = (ROOT / "Mavic 3 Flight Trainer.html").read_bytes()
    import layout
    copy = DOCS / layout.OFFLINE
    if not copy.is_file() or copy.read_bytes() != single:
        fail(str(copy.relative_to(ROOT)), "differs from Mavic 3 Flight Trainer.html")
    outside = [r for r in re.findall(rb"""<(?:script|link|img|audio|source)\b[^>]*?\b(?:src|href)=["']([^"']+)""", single) if not r.startswith((b"data:", b"#", b"$", b"https://razee4315"))]
    if outside:
        fail("Mavic 3 Flight Trainer.html", f"needs files that are not inside it: {outside[:3]}")


def main():
    pages.check(REGISTRY)
    linked, plain = {}, []
    for p in REGISTRY:
        f = DOCS / p.file
        if not f.is_file():
            fail(p.file, "registered but not built")
            continue
        _, linked[f.resolve()] = check_page(f, p.url if p.index else None)
        plain.append(f.resolve())
    check_page(DOCS / "app/index.html", SITE + "app/", limits=False)
    for p in REGISTRY:   # every page can be reached from another one
        f = (DOCS / p.file).resolve()
        if p.index and p.slug and not any(f in l for k, l in linked.items() if k != f):
            fail(p.file, "no other page links here")
    for f in DOCS.rglob("*.html"):
        if f.resolve() not in plain and f.relative_to(DOCS).parts[0] not in ("app", "download"):
            fail(f.relative_to(ROOT).as_posix(), "not in the registry. Remove it or register it")
    for ref in re.findall(r"url\(([^)]+)\)", (DOCS / "assets/site.css").read_text(encoding="utf-8")):
        t = local(ref.strip("\"'"), DOCS / "assets/site.css")
        if t and not t.is_file():
            fail("docs/assets/site.css", f"nothing at {ref}")
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    found = [e.text for e in ET.fromstring((DOCS / "sitemap.xml").read_text(encoding="utf-8")).findall("s:url/s:loc", ns)]
    want = [p.url for p in REGISTRY if p.index] + [SITE + "app/"]
    if sorted(found) != sorted(want):
        fail("docs/sitemap.xml", f"expected {sorted(want)}, found {sorted(found)}")
    plain_urls = (DOCS / "sitemap.txt").read_text(encoding="utf-8").splitlines()
    if plain_urls != found:
        fail("docs/sitemap.txt", "expected one URL per line matching sitemap.xml")
    if f"Sitemap: {SITE}sitemap.xml" not in (DOCS / "robots.txt").read_text(encoding="utf-8"):
        fail("docs/robots.txt", "does not name the sitemap")
    check_app()
    for e in errors:
        print(f"::error::{e}", file=sys.stderr)
    if errors:
        sys.exit(1)
    print(f"Checked {len(REGISTRY)} pages from the registry, the simulator page and its files, the offline file, both sitemaps and robots.txt.")


if __name__ == "__main__":
    main()
