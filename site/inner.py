# Blocks that several inner pages end with.
import pages
from pages import page, SITE, BASE, NAME, REPO
from layout import esc, rows

MANUAL = 'https://dl.djicdn.com/downloads/DJI_Mavic_3/20240723/DJI_Mavic_3_User_Manual_v2.3_EN.pdf'
MANUAL_PAGE = 'https://www.dji.com/downloads/products/mavic-3'
MONTHS = 'January February March April May June July August September October November December'.split()


def day(iso):
    y, m, d = iso.split('-'); return f'<time datetime="{iso}">{int(d)} {MONTHS[int(m) - 1]} {y}</time>'


def manual(where): return (f'DJI Mavic 3 User Manual v2.3, printed pages {where} (PDF)', MANUAL)


def sources(p, links, related=()):
    """Where the facts come from and when somebody last looked, then the pages to read next."""
    near = [pages.PAGES[s] for s in related if s in pages.PAGES and pages.PAGES[s].index]
    items = ''.join(f'<li><a href="{esc(u)}" rel="noopener">{esc(t)}</a></li>' for t, u in links)
    return (f'<section class="band" aria-labelledby="sources"><div class="wrap"><h2 id="sources">Sources</h2><ul class="sources">{items}</ul><p class="small">Last checked {day(p.updated)}.</p></div></section>' if links else '') + (
        f'<section class="wrap after" aria-labelledby="related"><h2 id="related">Keep going</h2>{rows([(q.slug, esc(q.crumb or q.title), esc(q.teaser)) for q in near])}</section>' if near else '')
