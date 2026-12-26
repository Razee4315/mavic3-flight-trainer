# What every page shares: <head>, header, flight bar, footer, breadcrumbs, structured data, and the parts guides are built from.
# Pages register themselves in pages.py; this file never needs to know which pages exist.
import hashlib, html, json, re
import maneuvers, media, pages
from pages import SITE, BASE, NAME, REPO, HERE, DOCS, FACTS, LANGS

def esc(s): return html.escape(s, quote=True)


# ---------------------------------------------------------------- icons
def line_icon(path, box=24, width=1.9):
    return f'<svg viewBox="0 0 {box} {box}" fill="none" stroke="currentColor" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{path}"/></svg>'


ICON = {
    'pause': line_icon('M8 5v14M16 5v14', width=2.6),
    'up': line_icon('M12 20V4m-6 6 6-6 6 6', width=2.2), 'down': line_icon('M12 4v16m-6-6 6 6 6-6', width=2.2),
    'left': line_icon('M20 12H4m6-6-6 6 6 6', width=2.2), 'right': line_icon('M4 12h16m-6-6 6 6-6 6', width=2.2),
}
_KEY = {'up': 'up arrow', 'down': 'down arrow', 'left': 'left arrow', 'right': 'right arrow'}


def key(*names):
    """Key caps. Arrows are drawn, because few small web fonts carry all four."""
    return ' '.join(f'<kbd>{ICON[n]}<span class="sr">{_KEY[n]}</span></kbd>' if n in _KEY else f'<kbd>{esc(n)}</kbd>' for n in names)


# ---------------------------------------------------------------- addresses
def app(**what):
    """The simulator, opened on something: app(lesson=3), app(fly='free', place='lake'). After a #, so that search engines see one page."""
    return BASE + 'app/' + ('#' + '&amp;'.join(f'{k}={v}' for k, v in what.items()) if what else '')


def href(slug): return BASE + slug
def exists(slug): return slug.split('#')[0] in pages.PAGES


def link(slug, text, cls='more', otherwise=''):
    """A link to a page of this site, or `otherwise` while nobody has written that page."""
    return f'<a class="{cls}" href="{href(slug)}">{text}</a>' if exists(slug) else otherwise


def button(text, to, cls='btn'): return f'<a class="{cls}" href="{to}">{text}</a>'


def offline_size():
    mb = FACTS['offline_bytes'] / 1e6
    return f'{mb:.0f} MB' if mb >= 1 else 'a few MB'


OFFLINE = 'download/mavic-3-flight-trainer.html'


def download(text, cls='more'):
    """The offline file: its own page once there is one, until then the file itself."""
    return link('download/', text, cls) if exists('download/') else f'<a class="{cls}" href="{BASE}{OFFLINE}" download>{text}</a>'


# ---------------------------------------------------------------- fonts and styles
# The first family whose files are present is used. To switch, put the files and their licence in docs/assets/fonts/ and rebuild.
LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212,U+2215,U+FEFF,U+FFFD'
FONTS = [
    {'family': 'Wix Madefor Display', 'weights': '400 800', 'files': [('wix-madefor-display-latin.woff2', LATIN), ('wix-madefor-display-cyrillic.woff2', 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116')],
     'fallback': 'size-adjust:104%;ascent-override:96%;descent-override:24%;line-gap-override:0%'},
    {'family': 'Manrope', 'weights': '200 800', 'files': [('manrope.woff2', '')], 'fallback': 'size-adjust:103%;ascent-override:103%;descent-override:29%;line-gap-override:0%'},
]
MONO = ('B612 Mono', 'b612-mono.woff2')
FOLDER = DOCS / 'assets' / 'fonts'
FONT = next(f for f in FONTS if all((FOLDER / n).is_file() for n, _ in f['files']))


def font_css():
    out = ''.join(f'@font-face{{font-family:"{FONT["family"]}";src:url({BASE}assets/fonts/{n}) format("woff2");font-weight:{FONT["weights"]};font-display:swap{";unicode-range:" + r if r else ""}}}' for n, r in FONT['files'])
    out += f'@font-face{{font-family:Standby;src:local(Arial);{FONT["fallback"]}}}'
    mono = (FOLDER / MONO[1]).is_file()
    if mono: out += f'@font-face{{font-family:"{MONO[0]}";src:url({BASE}assets/fonts/{MONO[1]}) format("woff2");font-display:swap}}'
    stack = 'ui-monospace,"SF Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace'
    return out + f':root{{--font:"{FONT["family"]}",Standby,system-ui,sans-serif;--mono:{chr(34) + MONO[0] + chr(34) + "," if mono else ""}{stack}}}'


def squeeze(css):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    css = re.sub(r'\s+', ' ', css)
    return re.sub(r'\s*([{};,])\s*', r'\1', css).replace(';}', '}').replace(': ', ':').strip()


def css(*names): return ''.join((HERE / 'styles' / f'{n}.css').read_text(encoding='utf-8') for n in names)


def stylesheet():
    """docs/assets/site.css: everything below the first screen, for all pages."""
    return '/* Built from site/styles/ and site/maneuvers.py by build.py. */\n' + squeeze(css('home', 'pages', 'guides') + maneuvers.CSS + css('last')) + '\n'


def sheet_link():
    return f'<link rel="stylesheet" href="{BASE}assets/site.css?v={hashlib.sha256(stylesheet().encode()).hexdigest()[:8]}">'


def script(name, attrs='defer'):
    data = (DOCS / 'assets' / name).read_bytes().replace(b'\r\n', b'\n')
    return f'{BASE}assets/{name}?v={hashlib.sha256(data).hexdigest()[:8]}'


# ---------------------------------------------------------------- structured data
LD = 'https://schema.org'
MAKER = {'@type': 'Organization', 'name': NAME, 'url': SITE + 'about/'}


def crumbs_ld(p):
    trail = [('', 'Home'), *p.parents, (p.slug, p.crumb)]
    return {'@context': LD, '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i, 'name': n, 'item': SITE + s} for i, (s, n) in enumerate(trail, 1)]}


def article_ld(p, headline, published, author=None):
    return {'@context': LD, '@type': 'Article', 'headline': headline, 'description': p.desc, 'image': [media.share(p.image)], 'datePublished': published,
            'dateModified': p.updated, 'inLanguage': p.lang, 'author': author or MAKER, 'publisher': MAKER, 'mainEntityOfPage': p.url}


def faq_ld(qs, lang='en'):
    return {'@context': LD, '@type': 'FAQPage', 'inLanguage': lang, 'mainEntity': [
        {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': re.sub(r'<[^>]+>', '', a)}} for q, a in qs]}


def app_ld(lessons):
    """The simulator itself. No ratings and no reviews: there are none to report."""
    return {'@context': LD, '@type': 'WebApplication', '@id': SITE + '#app', 'name': NAME, 'url': SITE + 'app/',
            'description': 'Unofficial free 3D simulator for practising the DJI Mavic 3 and RC-N1 remote. Runs in the browser and offline.',
            'applicationCategory': 'GameApplication', 'applicationSubCategory': 'Flight simulator', 'operatingSystem': 'Windows, macOS, Linux, Android, iOS',
            'browserRequirements': 'Requires JavaScript and WebGL 2', 'isAccessibleForFree': True, 'inLanguage': 'en',
            'featureList': [f'{lessons} guided lessons', 'Alpine airfield, lakeside and downtown', 'Cine, Normal and Sport modes', 'Keyboard, gamepad and touch controls', 'Obstacle sensing and Return to Home'],
            'downloadUrl': SITE + ('download/' if exists('download/') else OFFLINE), 'screenshot': [SITE + media.url(n, 1280, 'webp')[len(BASE):].split('?')[0] for n in ('place-valley', 'place-lake', 'place-city')],
            'image': SITE + 'assets/img/og.jpg', 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'USD'}, 'publisher': MAKER}


# ---------------------------------------------------------------- page frame
WORDS = {  # the frame's own text in each language
    'en': {'skip': 'Skip to content', 'menu': 'Menu', 'close': 'Close', 'main': 'Main', 'here': 'On this page', 'learn': 'Learn', 'guides': 'Guides', 'project': 'Project', 'home': 'Home', 'fly': 'Start flying', 'trail': 'Breadcrumb',
           'line': 'A free simulator for learning the DJI Mavic 3 and the RC-N1 remote. Built as a final year project.', 'unofficial': 'Unofficial. Not affiliated with or endorsed by DJI.', 'other': ('uk/', 'uk', 'Українською')},
    'uk': {'skip': 'Перейти до вмісту', 'menu': 'Меню', 'close': 'Закрити', 'main': 'Головне меню', 'here': 'На цій сторінці', 'learn': 'Навчання', 'guides': 'Посібники', 'project': 'Проєкт', 'home': 'Головна', 'fly': 'Почати політ', 'trail': 'Шлях',
           'line': 'Безкоштовний симулятор для навчання польотам на DJI Mavic 3 з пультом RC-N1. Дипломний проєкт. Решта сторінок сайту англійською.', 'unofficial': "Неофіційний проєкт. Не пов'язаний з DJI і не схвалений DJI.", 'other': ('', 'en', 'English'),
           'names': {'lessons/': 'Уроки', 'controls/': 'Керування', 'features/': 'Можливості', 'faq/': 'Запитання', 'about/': 'Про проєкт'}},   # the pages themselves are in English
}


def brand(p):
    home = 'uk/' if p.lang == 'uk' else ''
    return f'<a class="brand" href="{BASE}{home}"{" aria-current=page" if p.slug == home else ""}><img src="{BASE}assets/logo.svg" alt="" width="34" height="28"><span>{NAME}</span></a>'


def named(p, q, name):
    """The name of page q in the language of page p, and what a browser should know about the link."""
    own = WORDS[p.lang].get('names', {}).get(q.slug)
    return own or esc(name), '' if p.lang == q.lang else f' hreflang="{q.lang}"' + ('' if own else f' lang="{q.lang}"')


def header(p):
    w = WORDS[p.lang]
    items = ''.join(f'<a href="{BASE}{q.slug}"{" aria-current=page" if q.slug == p.slug else ""}{named(p, q, q.nav)[1]}>{named(p, q, q.nav)[0]}</a>' for q in sorted(pages.PAGES.values(), key=lambda q: (q.order, q.slug)) if q.nav)
    return (f'<header class="top"><div class="wrap">{brand(p)}<button class="menu-btn" type="button" popovertarget="menu">{w["menu"]}</button>'
            f'<nav id="menu" popover aria-label="{w["main"]}">{items}<button class="shut" type="button" popovertarget="menu" popovertargetaction="hide">{w["close"]}</button></nav></div></header>')


def flight_bar(p, links, name='Flight Trainer', go=None):
    """The sticky line of section links. Put it straight after the first screen; it needs no script to stick."""
    w = WORDS[p.lang]
    items = ''.join(f'<li><a href="#{i}">{t}</a></li>' for i, t in links)
    return f'<nav class="bar" aria-label="{w["here"]}"><div class="wrap"><b>{name}</b><ul>{items}</ul>{button(w["fly"], go or app(fly="coach"))}</div></nav>'


def crumbs(p):
    if not p.crumb: return ''
    w = WORDS[p.lang]; trail = [('uk/' if p.lang == 'uk' and p.slug != 'uk/' else '', w['home']), *p.parents]
    return f'<nav class="crumbs wrap" aria-label="{w["trail"]}"><ol>' + ''.join(f'<li><a href="{BASE}{s}">{n}</a></li>' for s, n in trail) + f'<li aria-current="page">{esc(p.crumb)}</li></ol></nav>'


def footer(p):
    w = WORDS[p.lang]
    def column(name, group, extra=''):
        items = ''.join(f'<li><a href="{BASE}{q.slug}"{named(p, q, q.crumb or q.nav)[1]}>{named(p, q, q.crumb or q.nav)[0]}</a></li>' for q in pages.listed(group)) + extra
        return f'<div><h2>{name}</h2><ul>{items}</ul></div>' if items else ''
    slug, code, label = w['other']
    return (f'<footer class="foot dark"><div class="wrap"><div class="cols"><div class="who">{brand(p)}<p>{w["line"]}</p></div>'
            + column(w['learn'], 'learn') + column(w['guides'], 'guides')
            + column(w['project'], 'project', f'<li><a href="{REPO}" rel="noopener">GitHub</a></li><li><a href="{BASE}{slug}" lang="{code}" hreflang="{code}">{label}</a></li>')
            + f'</div><p class="legal">{w["unofficial"]}</p><p class="legal dim">© {max(q.updated for q in pages.PAGES.values())[:4]} {NAME}</p></div></footer>')


START = "(d=>{d.className='js'+(navigator.connection&&navigator.connection.saveData?' save':'')})(document.documentElement)"
MENU = ("{const m=document.getElementById('menu');m.addEventListener('click',e=>{if(e.target.closest('a'))try{m.hidePopover()}catch{}});"
        # A native picker keeps the sticky bar one line high on phones.
        "const nav=document.querySelector('.bar');if(nav){const s=document.createElement('select'),label=nav.getAttribute('aria-label');"
        "s.className='jump';s.setAttribute('aria-label',label);s.add(new Option(label,''));"
        "for(const a of nav.querySelectorAll('li a'))s.add(new Option(a.textContent,a.hash));"
        "s.onchange=()=>{if(s.value){location.hash=s.value;s.selectedIndex=0}};nav.querySelector('b').after(s)}"
        # Fetch the simulator when someone reaches for it, never before.
        "let w;const f=e=>{const a=e.target.closest&&e.target.closest('a[href*=\"/app/\"]');if(a&&!w&&!document.documentElement.classList.contains('save')){w=document.createElement('link');w.rel='prefetch';w.href=a.href.split('#')[0];document.head.append(w)}};"
        "for(const t of['pointerover','focusin','touchstart'])addEventListener(t,f,{passive:true})}")


def together(body):
    """Keep names like RC-N1 and figures like 30 m on one line. Only text is touched, never tags, scripts or styles."""
    out, skip = [], False
    for bit in re.split(r'(<[^>]+>)', body):
        if bit.startswith('<'): skip = bool(re.match(r'<(script|style)\b', bit)) or skip and not re.match(r'</(script|style)>', bit); out.append(bit)
        else: out.append(bit if skip else re.sub(r'(?<=\d) (?=(?:m|mm|g|km|MB|m/s|min|minutes|seconds|kB)\b)', '\u00a0', re.sub(r'\b(RC-N[123]|Mavic 3|Mode [123])\b', r'<span class="nb">\1</span>', bit)))
    return ''.join(out)


def render(p):
    """One finished page."""
    body = p.body(p)
    schema = list(p.schema(p) if callable(p.schema) else p.schema)
    if p.crumb: schema.append(crumbs_ld(p))
    ld = ''.join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False, separators=(",", ":")).replace("</", "<" + chr(92) + "/")}</script>\n' for x in schema)
    where = dict(LANGS); alternates = ''.join(f'<link rel="alternate" hreflang="{c}" href="{SITE}{s}">\n' for c, s in [*LANGS, ('x-default', '')]) if p.slug in where.values() else ''
    home = not p.slug; share = media.share(p.image); shot = media.SHOTS[p.image]
    first = css('base') + (css('hero') if home else css('page-first'))
    font = FONT['files'][1 if p.lang == 'uk' and len(FONT['files']) > 1 else 0][0]
    head = p.head(p) if callable(p.head) else p.head
    return f'''<!doctype html>
<html lang="{p.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(p.title)}</title>
<meta name="description" content="{esc(p.desc)}">
{f'<link rel="canonical" href="{p.url}">' if p.index else '<meta name="robots" content="noindex">'}
{alternates}{head}<link rel="preload" href="{BASE}assets/fonts/{font}" as="font" type="font/woff2" crossorigin>
<script>{START}</script>
<style>{squeeze(font_css() + first)}</style>
{'' if home else sheet_link() + chr(10)}<meta name="theme-color" content="{'#8fc0e4' if home else '#e9eced'}">
<link rel="icon" type="image/svg+xml" href="{BASE}assets/logo.svg">
<meta property="og:type" content="{'article' if p.group == 'guides' else 'website'}">
<meta property="og:site_name" content="{NAME}">
<meta property="og:locale" content="{'uk_UA' if p.lang == 'uk' else 'en_US'}">
<meta property="og:title" content="{esc(p.title)}">
<meta property="og:description" content="{esc(p.desc)}">
<meta property="og:url" content="{p.url}">
<meta property="og:image" content="{share}">
<meta property="og:image:width" content="{shot.w}">
<meta property="og:image:height" content="{shot.h}">
<meta property="og:image:alt" content="{esc(shot.alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{share}">
{ld}</head>
<body class="{'home' if home else 'inner'}{' ' + p.theme if p.theme else ''}">
<a class="skip" href="#main">{WORDS[p.lang]['skip']}</a>
{header(p)}
<main id="main">
{crumbs(p)}{together(body)}
</main>
{together(footer(p))}
<script>{MENU}</script>
</body>
</html>
'''


# ---------------------------------------------------------------- parts for inner pages and guides
def intro(h1, answer, actions='', shot=None):
    """Heading, the short answer, and something to do, all inside the first screen."""
    return (f'<div class="wrap lead"><h1>{h1}</h1><p class="lede">{answer}</p>{f"<div class={chr(34)}acts{chr(34)}>{actions}</div>" if actions else ""}</div>'
            + (f'<figure class="wrap lead-shot{" cut" if media.SHOTS[shot].alpha else ""}">{media.picture(shot, "(min-width: 1500px) 1360px, 92vw", first=True)}</figure>' if shot else ''))


def table(head, rows, note='', row_heads=True, label='', stack=False):
    names = [esc(re.sub('<[^>]+>', '', h)) for h in head]
    def cell(i, c):
        if not i and row_heads: return f'<th scope="row">{c}</th>'
        return f'<td data-h="{names[i]}"><span>{c}</span></td>' if stack else f'<td>{c}</td>'
    cls = 'table stack' if stack else 'table'
    return (f'<div class="{cls}" tabindex="0" role="region" aria-label="{esc(label or "Table: " + ", ".join(re.sub("<[^>]+>", "", h) for h in head))}"><table><thead><tr>' + ''.join(f'<th scope="col">{h}</th>' for h in head) + '</tr></thead><tbody>'
            + ''.join('<tr>' + ''.join(cell(i, c) for i, c in enumerate(r)) + '</tr>' for r in rows) + f'</tbody></table></div>{f"<p class={chr(34)}small{chr(34)}>{note}</p>" if note else ""}')


def when(date):
    """2026-12-26 as people write it."""
    y, m, d = date.split('-')
    return f'{int(d)} {"January February March April May June July August September October November December".split()[int(m) - 1]} {y}'


def note(text): return f'<p class="note">{text}</p>'
def qa(qs, level=3): return '<div class="qa">' + ''.join(f'<div><h{level}>{q}</h{level}><p>{a}</p></div>' for q, a in qs) + '</div>'
def figure(name, caption='', sizes='(min-width: 1024px) 720px, 92vw'): return f'<figure>{media.picture(name, sizes)}{f"<figcaption>{caption}</figcaption>" if caption else ""}</figure>'


def practise(*lessons):
    """'Fly it' links. Pass (number, words)."""
    return '<p class="practise">' + ''.join(f'<a class="more" href="{app(lesson=n)}">{t}</a>' for n, t in lessons) + '</p>'


def rows(items):
    """A plain list of pages. items: [(slug, title, line)]"""
    return '<ul class="rows">' + ''.join(f'<li><a href="{BASE}{s}"><h3>{t}</h3><p>{l}</p></a></li>' for s, t, l in items) + '</ul>'


def article(p, h1, answer, sections, action='', shot=None, sources=(), related=()):
    """A guide. sections: [(id, heading, html)]. Contents appear beside the text when there are more than three sections."""
    contents = '<nav class="toc" aria-label="Contents"><ol>' + ''.join(f'<li><a href="#{i}">{t}</a></li>' for i, t, _ in sections) + '</ol></nav>' if len(sections) > 3 else ''
    text = ''.join(f'<section aria-labelledby="{i}"><h2 id="{i}">{t}</h2>{b}</section>' for i, t, b in sections)
    if sources: text += '<section aria-labelledby="sources"><h2 id="sources">Sources</h2><ul class="sources">' + ''.join(f'<li><a href="{esc(u)}" rel="noopener">{esc(t)}</a></li>' for t, u in sources) + f'</ul><p class="small">Last checked on <time datetime="{p.updated}">{when(p.updated)}</time>.</p></section>'
    near = [pages.PAGES[s] for s in related if s in pages.PAGES]
    more = f'<section class="wrap after" aria-labelledby="related"><h2 id="related">Keep going</h2>{rows([(q.slug, esc(q.crumb or q.title), esc(q.teaser)) for q in near])}</section>' if near else ''
    return intro(h1, answer, action, shot) + f'<div class="wrap doc{" with-toc" if contents else ""}">{contents}<div class="prose">{text}</div></div>{more}'
