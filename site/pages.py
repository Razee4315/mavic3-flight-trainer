# The website's page list, and the build that writes it. build.py calls build(docs folder, size of the offline file).
#
# To add a page, put a file in this folder with a function that returns the page's HTML and register it:
#
#     from pages import page
#     from layout import article
#
#     @page('guides/atti-mode/', 'Title, up to 60 characters', 'Description, 50 to 155 characters.',
#           crumb='ATTI mode', parents=[('guides/', 'Guides')], group='guides', updated='2027-01-05', teaser='One line for lists.')
#     def atti_mode(p):
#         return article(p, ...)
#
# Nothing else needs editing: the menus, the footer, the sitemap, the home page's guide list and CI all read this list.
import importlib, pathlib, re, sys
from dataclasses import dataclass, field
from typing import Callable

SITE = 'https://razee4315.github.io/mavic3-flight-trainer/'   # change these two together for a custom domain
BASE = '/mavic3-flight-trainer/'
NAME = 'Mavic 3 Flight Trainer'
REPO = 'https://github.com/Razee4315/mavic3-flight-trainer'
HERE = pathlib.Path(__file__).resolve().parent
DOCS = HERE.parent / 'docs'
FACTS = {'offline_bytes': 0}   # numbers only the build knows


@dataclass
class Page:
    slug: str                  # '' is the home page, 'faq/' is /faq/
    title: str
    desc: str
    body: Callable             # called with this Page, returns the HTML inside <main>
    crumb: str = ''            # its own name in the breadcrumb trail; empty for no trail
    parents: list = field(default_factory=list)   # [(slug, name)] between Home and this page
    group: str = ''            # footer column and list: 'learn', 'guides' or 'project'
    nav: str = ''              # name in the header menu, if it belongs there
    order: int = 50
    teaser: str = ''           # one line, used where pages are listed
    updated: str = ''          # last real change to the text, YYYY-MM-DD. Goes into the sitemap as it is
    schema: object = ()        # structured data: a list, or a function that returns one
    lang: str = 'en'
    index: bool = True         # False keeps it out of search and out of the sitemap
    image: str = 'og'          # share picture, a name from media.py
    theme: str = ''            # extra class on <body>
    head: object = ''          # extra tags for <head>: text, or a function that returns it

    @property
    def url(self): return SITE + self.slug
    @property
    def file(self): return self.slug + 'index.html' if not self.slug or self.slug.endswith('/') else self.slug


PAGES: dict[str, Page] = {}
LANGS = [('en', ''), ('uk', 'uk/')]   # the home page in each language


def page(slug, title, desc, **options):
    def add(fn):
        if slug in PAGES:
            raise ValueError(f'Two pages want /{slug}')
        PAGES[slug] = Page(slug, title, desc, fn, **options)
        return fn
    return add


def load():
    """Import every file here that registers a page, then return the list in menu order."""
    sys.path.insert(0, str(HERE)) if str(HERE) not in sys.path else None
    for f in sorted(HERE.glob('*.py')):
        if f.stem != 'pages' and re.search(r'^@page\(', f.read_text(encoding='utf-8'), re.M):
            importlib.import_module(f.stem)
    return sorted(PAGES.values(), key=lambda p: (p.order, p.slug))


def listed(group):
    return [p for p in sorted(PAGES.values(), key=lambda p: (p.order, p.slug)) if p.group == group and p.index]


def check(pages):
    """Refuse to build a page that search results would cut short or confuse with another."""
    wrong, seen = [], {}
    for p in pages:
        if not 1 <= len(p.title) <= 60: wrong.append(f'/{p.slug}: title has {len(p.title)} characters, the limit is 60')
        if p.index:
            if not 50 <= len(p.desc) <= 155: wrong.append(f'/{p.slug}: description has {len(p.desc)} characters, aim for 50 to 155')
            if not re.fullmatch(r'\d{4}-\d\d-\d\d', p.updated): wrong.append(f'/{p.slug}: needs updated="YYYY-MM-DD"')
            for text in (p.title, p.desc):
                if text in seen: wrong.append(f'/{p.slug}: same title or description as /{seen[text]}')
                seen[text] = p.slug
        for slug, _ in p.parents:
            if slug not in PAGES: wrong.append(f'/{p.slug}: parent /{slug} does not exist')
    if wrong:
        raise ValueError('Website: ' + '; '.join(wrong))


def save(file, text):
    file.parent.mkdir(parents=True, exist_ok=True)
    data = text.encode('utf-8')
    if not file.is_file() or file.read_bytes() != data:
        file.write_bytes(data)


def build(out: pathlib.Path, offline_bytes=0):
    FACTS['offline_bytes'] = offline_bytes
    pages = load()
    import layout
    check(pages)
    save(out / 'assets/site.css', layout.stylesheet())
    save(out / 'assets/topics.json', layout.search_index())
    for p in pages:
        save(out / p.file, layout.render(p))
    # The simulator is built by build.py, so its date is the newest one in the list.
    urls = [(p.url, p.updated) for p in pages if p.index] + [(SITE + 'app/', max(p.updated for p in pages if p.index))]
    save(out / 'sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
         + ''.join(f'  <url><loc>{u}</loc><lastmod>{d}</lastmod></url>\n' for u, d in urls) + '</urlset>\n')
    # Keep the plain-text submission in sync with the primary XML sitemap.
    save(out / 'sitemap.txt', ''.join(f'{url}\n' for url, _ in urls))
    save(out / 'robots.txt', f'User-agent: *\nAllow: /\n\nSitemap: {SITE}sitemap.xml\n')
    save(out / '.nojekyll', '')
    print(f'wrote website: {len(pages)} pages plus the simulator, {len(urls)} URLs per sitemap, site.css {(out / "assets/site.css").stat().st_size / 1e3:.1f} kB')
