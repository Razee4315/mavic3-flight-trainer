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
    'play': '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5.7a1.7 1.7 0 0 1 2.5-1.5l11 6.3a1.7 1.7 0 0 1 0 3l-11 6.3A1.7 1.7 0 0 1 6 18.3Z"/></svg>',
    'download': line_icon('M12 3v12m-5-5 5 5 5-5M4 15v4q0 1 1 1h14q1 0 1-1v-4'),
    'search': line_icon('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 5.5 5.5', width=1.85),
    'menu': line_icon('M3 8h18M3 16h18'), 'close': line_icon('M5 5l14 14M5 19 19 5'),
    'chev': line_icon('M9 5l7 7-7 7'), 'plus': line_icon('M4 12h16M12 4v16'),
    'pause': line_icon('M8 5v14M16 5v14', width=2.6),
    'up': line_icon('M12 20V4m-6 6 6-6 6 6', width=2.2), 'down': line_icon('M12 4v16m-6-6 6 6 6-6', width=2.2),
    'left': line_icon('M20 12H4m6-6-6 6 6 6', width=2.2), 'right': line_icon('M4 12h16m-6-6 6 6-6 6', width=2.2),
}
_KEY = {'up': 'up arrow', 'down': 'down arrow', 'left': 'left arrow', 'right': 'right arrow'}
_KEY_UK = {'up': 'стрілка вгору', 'down': 'стрілка вниз', 'left': 'стрілка ліворуч', 'right': 'стрілка праворуч'}


def key(*names, lang='en'):
    """Key caps. Arrows are drawn, because few small web fonts carry all four."""
    arrows = _KEY_UK if lang == 'uk' else _KEY
    return ' '.join(f'<kbd>{ICON[n]}<span class="sr">{arrows[n]}</span></kbd>' if n in arrows else f'<kbd>{esc(n)}</kbd>' for n in names)


# ---------------------------------------------------------------- addresses
def app(**what):
    """The simulator, opened on something: app(lesson=3), app(fly='free', place='lake'). After a #, so that search engines see one page."""
    return BASE + 'app/' + ('#' + '&amp;'.join(f'{k}={v}' for k, v in what.items()) if what else '')


def href(slug): return BASE + slug
def exists(slug): return slug.split('#')[0] in pages.PAGES


def link(slug, text, cls='more', otherwise=''):
    """A link to a page of this site, or `otherwise` while nobody has written that page."""
    return f'<a class="{cls}" href="{href(slug)}">{text}</a>' if exists(slug) else otherwise


def button(text, to, cls='btn'):
    if cls == 'btn' and to.startswith(app()) and '<svg' not in text:
        text = f'{ICON["play"]}<span>{text}</span>'
    return f'<a class="{cls}" href="{to}">{text}</a>'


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
    {'family': 'Wix Madefor Display', 'files': [('wix-madefor-display-latin.woff2', '400 800', LATIN), ('wix-madefor-display-cyrillic.woff2', '400 800', 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116')],
     'fallback': 'size-adjust:104%;ascent-override:96%;descent-override:24%;line-gap-override:0%'},
    {'family': 'Manrope', 'files': [('manrope-text.woff2', '200 559', ''), ('manrope-display.woff2', '560 800', '')], 'fallback': 'size-adjust:103%;ascent-override:103%;descent-override:29%;line-gap-override:0%'},
]
MONO = ('B612 Mono', 'b612-mono.woff2')
FOLDER = DOCS / 'assets' / 'fonts'
FONT = next(f for f in FONTS if all((FOLDER / n).is_file() for n, _, _ in f['files']))


def font_faces(folder):
    """The website, simulator and portable build should agree on the weight ranges."""
    return ''.join(f'@font-face{{font-family:"{FONT["family"]}";src:url({folder}{name}) format("woff2");font-weight:{weights};font-display:swap{";unicode-range:" + chars if chars else ""}}}'
                   for name, weights, chars in FONT['files'])


def font_css():
    out = font_faces(f'{BASE}assets/fonts/')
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
    return '/* Built from site/styles/ and site/maneuvers.py by build.py. */\n' + squeeze(css('home', 'pages', 'guides') + maneuvers.CSS + css('last', 'navigation')) + '\n'


def sheet_link():
    return f'<link rel="stylesheet" href="{BASE}assets/site.css?v={hashlib.sha256(stylesheet().encode()).hexdigest()[:8]}">'


def script(name, attrs='defer'):
    data = (DOCS / 'assets' / name).read_bytes().replace(b'\r\n', b'\n')
    return f'{BASE}assets/{name}?v={hashlib.sha256(data).hexdigest()[:8]}'


# ---------------------------------------------------------------- structured data
LD = 'https://schema.org'
MAKER = {'@type': 'Organization', 'name': NAME, 'url': SITE + 'about/'}


def crumbs_ld(p):
    trail = [('', WORDS[p.lang]['home']), *p.parents, (p.slug, p.crumb)]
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
            'description': 'Practise Mavic 3 flight and camera controls with a virtual RC-N1 remote. This free, independent simulator works in a browser, online or offline.',
            'applicationCategory': 'GameApplication', 'applicationSubCategory': 'Flight simulator', 'operatingSystem': 'Windows, macOS, Linux, Android, iOS',
            'browserRequirements': 'Requires JavaScript and WebGL 2', 'isAccessibleForFree': True, 'inLanguage': 'en',
            'featureList': [f'{lessons} guided lessons', 'Alpine airfield, Lakeside and Downtown', 'Cine, Normal and Sport modes', 'Keyboard, gamepad and touch controls', 'Obstacle sensing and Return to Home'],
            'downloadUrl': SITE + OFFLINE, 'screenshot': [SITE + media.url(n, 1280, 'webp')[len(BASE):].split('?')[0] for n in ('place-valley', 'place-lake', 'place-city')],
            'image': SITE + 'assets/img/og.jpg', 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'USD'}, 'publisher': MAKER}


# ---------------------------------------------------------------- page frame
WORDS = {  # the frame's own text in each language
    'en': {'skip': 'Skip to content', 'menu': 'Menu', 'close': 'Close', 'main': 'Main', 'here': 'On this page', 'learn': 'Learn', 'guides': 'Guides', 'project': 'Project', 'home': 'Home', 'fly': 'Start flying', 'play': 'Launch simulator', 'trail': 'Breadcrumb',
           'line': 'Learn the controls and practise flying the Mavic 3 in your browser.', 'unofficial': 'Independent project. DJI does not sponsor or endorse this simulator.', 'other': ('uk/', 'uk', 'Українською')},
    'uk': {'skip': 'Перейти до вмісту', 'menu': 'Меню', 'close': 'Закрити', 'main': 'Головне меню', 'here': 'На цій сторінці', 'learn': 'Навчання', 'guides': 'Посібники', 'project': 'Проєкт', 'home': 'Головна', 'fly': 'Почати політ', 'play': 'Відкрити симулятор', 'trail': 'Навігаційний шлях',
           'line': 'Тренуйтеся керувати Mavic 3 у браузері. Симулятор та інші сторінки сайту доступні англійською.', 'unofficial': 'Незалежний проєкт без участі й офіційної підтримки DJI.', 'other': ('', 'en', 'English'),
           'alt': {'og': 'Mavic 3 завис над полем на тлі альпійських будинків і засніжених гір.'},
           'names': {'lessons/': 'Уроки', 'controls/': 'Керування', 'features/': 'Можливості', 'faq/': 'Запитання', 'about/': 'Про проєкт',
                     'guides/': 'Посібники', 'guides/first-drone-flight/': 'Перший політ', 'guides/drone-maneuvers/': 'Маневри',
                     'guides/mavic-3-flight-modes/': 'Режими польоту Mavic 3', 'guides/cinematic-drone-moves/': 'Прийоми відеозйомки',
                     'how-it-was-made/': 'Як створювали симулятор', 'download/': 'Завантаження'}},   # the pages themselves are in English
}


def wordmark():
    return '<span class="brand-type">Mavic 3 <span>Flight Trainer</span></span>'


def brand(p):
    home = 'uk/' if p.lang == 'uk' else ''
    return f'<a class="brand" href="{BASE}{home}"{" aria-current=page" if p.slug == home else ""}><img src="{script("logo.svg")}" alt="" width="36" height="30">{wordmark()}</a>'


def named(p, q, name):
    """The name of page q in the language of page p, and what a browser should know about the link."""
    own = WORDS[p.lang].get('names', {}).get(q.slug)
    return own or esc(name), '' if p.lang == q.lang else f' hreflang="{q.lang}"' + ('' if own else f' lang="{q.lang}"')


def header(p):
    w = WORDS[p.lang]
    uk = p.lang == 'uk'
    search = 'Пошук' if uk else 'Search'
    items = ''
    for q in sorted(pages.PAGES.values(), key=lambda q: (q.order, q.slug)):
        if not q.nav: continue
        here = ' aria-current="page"' if p.slug == q.slug else ' class="ancestor"' if (q.slug, q.nav) in p.parents else ''
        text, attrs = named(p, q, q.nav)
        items += f'<a href="{BASE}{q.slug}"{here}{attrs}>{text}</a>'
    fly = f'<a class="btn launch" href="{app()}">{ICON["play"]}{w["play"]}</a>'
    return (f'<header class="top" id="top"><div class="wrap">{brand(p)}'
            f'<nav id="menu" popover aria-label="{w["main"]}"><div class="nav-core">{items}</div>'
            f'<div class="mobile-links">{fly}</div>'
            f'<button class="shut" type="button" aria-label="{w["close"]}" popovertarget="menu" popovertargetaction="hide">{ICON["close"]}</button></nav>'
            f'<div class="utilities"><button class="find-open" type="button" aria-label="{search}" aria-haspopup="dialog" title="{search}">{ICON["search"]}</button>'
            f'{fly}</div>'
            f'<button class="menu-btn" type="button" popovertarget="menu" aria-label="{w["menu"]}">{ICON["menu"]}</button></div></header>')


def finder(p):
    search, hint, close = ('Пошук', 'Пошук англійською', 'Закрити пошук') if p.lang == 'uk' else ('Search', 'Find a lesson, control or guide', 'Close search')
    return (f'<dialog id="finder" aria-label="{search}" data-src="{script("topics.json")}" data-base="{BASE}">'
            f'<div class="find-head">{ICON["search"]}<input autofocus type="search" spellcheck="false" autocomplete="off" aria-label="{search}" placeholder="{hint}">'
            f'<form method="dialog"><button aria-label="{close}">{ICON["close"]}</button></form></div>'
            '<p class="find-count" role="status"></p><ul class="matches"></ul></dialog>'
            f'<script src="{script("navigation.js")}" defer></script>')


def search_index():
    """A local index, loaded on demand. Links use the same slugs and lesson numbers as the UI."""
    from learn import items
    from info import groups
    entries = [
        ('app/', 'Start flying', 'Simulator', 'begin start first guided flight coach game launch'),
        ('lessons/', 'Flying lessons', 'Course', 'learn basics course programs progress training'),
        ('controls/#keyboard', 'Keyboard and gamepad', 'Controls', 'keys bindings shortcuts xbox playstation joysticks'),
        ('app/#fly=free&place=valley', 'Free flight', 'Simulator', 'practice practise airfield fly alone sandbox'),
        ('controls/#sticks', 'Try the sticks', 'Controls', 'touch practice move pitch yaw roll throttle steer'),
        ('app/#fly=race', 'Time trial', 'Simulator', 'race game gates against clock challenge'),
        ('features/#not-modelled', 'Simulator limits', 'Features', 'differences real drone'),
        ('how-it-was-made/', 'How it was made', 'Project', 'behind the scenes build making blender model parts texture mesh wireframe drone'),
        ('#inside', 'Take the model apart', 'Project', 'assembly how made hinges motor gimbal parts exploded'),
        ('faq/#devices', 'Check my device', 'FAQ', 'requirements support webgl mobile browser compatible phone slow graphics'),
        ('app/#fly=coach', 'Start guided flight', 'Simulator', 'coach beginner new learn tutorial how fly'),
    ]
    taken = {e[0] for e in entries}
    for q in pages.PAGES.values():
        if not q.index or q.slug in taken: continue
        group = 'Guide' if q.group == 'guides' and q.slug != 'guides/' else 'Page'
        entries.append((q.slug, q.crumb or NAME, group, f'{q.title} {q.teaser} {q.desc}'))
    entries.extend((f'lessons/#lesson-{i}', t, f'Lesson {i}', d) for i, t, d in items())
    for group, title, questions in groups():
        for i, (q, a) in enumerate(questions, 1):
            entries.append((f'faq/#{group}-{i}', q, 'FAQ', title + ' ' + html.unescape(re.sub('<[^>]+>', '', a))))
    return json.dumps(entries, ensure_ascii=False, separators=(',', ':'))


def flight_bar(p, links, name='Flight Trainer', go=None):
    """The sticky line of section links. Put it straight after the first screen; it needs no script to stick."""
    w = WORDS[p.lang]
    items = ''.join(f'<li><a href="#{i}">{t}</a></li>' for i, t in links)
    return f'<nav class="bar" aria-label="{w["here"]}"><div class="wrap"><b>{name}</b><ul id="section-links">{items}</ul>{button(w["fly"], go or app())}</div></nav>'


def crumbs(p):
    if not p.crumb: return ''
    w = WORDS[p.lang]; trail = [('uk/' if p.lang == 'uk' and p.slug != 'uk/' else '', w['home']), *p.parents]
    return f'<nav class="crumbs wrap" aria-label="{w["trail"]}"><ol>' + ''.join(f'<li><a href="{BASE}{s}">{n}</a></li>' for s, n in trail) + f'<li aria-current="page">{esc(p.crumb)}</li></ol></nav>'


def footer(p):
    w = WORDS[p.lang]
    uk = p.lang == 'uk'
    back = 'На початок' if uk else 'Back to top'
    slug, code, label = w['other']

    def item(slug, title=None):
        q = pages.PAGES.get(slug)
        if not q: return ''
        text, attrs = named(p, q, title or q.crumb or q.nav)
        here = ' aria-current="page"' if p.slug == slug else ''
        return f'<a href="{BASE}{slug}"{attrs}{here}>{text}</a>'

    def column(group, title, links):
        items = ''.join(f'<li>{a}</li>' for a in links if a)
        return f'<div class="foot-links"><h2>{title}</h2><ul id="foot-{group}">{items}</ul></div>'

    # Keep a short set of direct actions here. The full catalogue belongs on the Guides page.
    learn = column('learn', 'Симулятор' if uk else 'Simulator', [
        item('lessons/'), item('controls/'), item('features/'),
        button('Вільний політ' if uk else 'Free flight', app(fly='free', place='valley'), 'quick-flight'),
        button('Політ на час' if uk else 'Time trial', app(fly='race'), 'quick-flight'),
    ])
    guides = column('guides', w['guides'], [
        item('guides/first-drone-flight/'), item('guides/drone-maneuvers/'),
        item('guides/mavic-3-flight-modes/'), item('guides/cinematic-drone-moves/'),
        item('guides/', 'All flight guides'),
    ])
    globe = line_icon('M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-5.5 5.5-5.5 14.5 0 20 5.5-5.5 5.5-14.5 0-20Z',width=1.6)
    project = column('project', w['project'], [
        item('about/'), item('how-it-was-made/'), item('faq/'),
        f'<a href="{REPO}" rel="noopener">GitHub{line_icon("M6 18 18 6M6 6h12v12",width=2.2)}</a>',
        f'<a href="{BASE}{slug}" lang="{code}" hreflang="{code}">{globe}{label}</a>',
    ])
    action = '' if not p.slug else button(ICON['play'] + ('Перший політ з підказками' if uk else 'Guided first flight'), app(fly='coach'), 'foot-fly')
    # The same mountain pass as the opening shot, framed for the horizon at dusk.
    horizon = f'''<div class="horizon" aria-hidden="true">
<img src="{media.url('alpine', ext='webp')}" width="1672" height="941" loading="lazy" decoding="async" alt="">
<svg viewBox="0 0 1440 184" preserveAspectRatio="xMidYMid slice" fill="none">
<path d="M222 141C367 48 516 55 643 94S881 120 970 56" stroke="#d6eaff" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="3 7"/>
<circle cx="222" cy="141" r="5" fill="#ff8932" stroke="#fff" stroke-width="2"/>
<g transform="translate(985 45) rotate(51)"><path d="M0-17 11 12 0 6-11 12Z" fill="#f5fbff" stroke="#f5fbff" stroke-width="2" stroke-linejoin="round"/><path d="M0-17 0 6 11 12Z" fill="#9cc9ff"/></g>
</svg></div>'''
    return (f'<footer class="foot dark"><div class="wrap cols"><div class="who">{brand(p)}<p>{w["line"]}</p>{action}</div>'
            f'{learn}{guides}{project}</div>{horizon}'
            f'<div class="wrap legal"><p>© {max(q.updated for q in pages.PAGES.values())[:4]} {NAME}</p><p>{w["unofficial"]}</p>'
            f'<a href="#top">{back}{ICON["up"]}</a></div></footer>')



START = "(d=>{d.className='js'+(navigator.connection&&navigator.connection.saveData?' save':'')})(document.documentElement)"
MENU = ("{const m=document.getElementById('menu');m.addEventListener('click',e=>{if(e.target.closest('a'))try{m.hidePopover()}catch{}});"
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
    share_alt = WORDS[p.lang].get('alt', {}).get(p.image, shot.alt)
    first = css('base') + (css('hero') if home else css('page-first'))
    preloads = ''.join(f'<link rel="preload" href="{BASE}assets/fonts/{name}" as="font" type="font/woff2" crossorigin>'
                       for name, _, chars in FONT['files'] if not chars or (chars == LATIN) == (p.lang != 'uk'))
    head = p.head(p) if callable(p.head) else p.head
    return f'''<!doctype html>
<html lang="{p.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(p.title)}</title>
<meta name="description" content="{esc(p.desc)}">
{f'<link rel="canonical" href="{p.url}">' if p.index else '<meta name="robots" content="noindex">'}
{alternates}{head}{preloads}
<script>{START}</script>
<style>{squeeze(font_css() + first)}</style>
{'' if home else sheet_link() + chr(10)}<meta name="theme-color" content="{'#d9ebfb' if home else '#ffffff'}">
<link rel="icon" type="image/svg+xml" href="{script("logo.svg")}">
<meta property="og:type" content="{'article' if p.group == 'guides' else 'website'}">
<meta property="og:site_name" content="{NAME}">
<meta property="og:locale" content="{'uk_UA' if p.lang == 'uk' else 'en_GB'}">
<meta property="og:title" content="{esc(p.title)}">
<meta property="og:description" content="{esc(p.desc)}">
<meta property="og:url" content="{p.url}">
<meta property="og:image" content="{share}">
<meta property="og:image:width" content="{shot.w}">
<meta property="og:image:height" content="{shot.h}">
<meta property="og:image:alt" content="{esc(share_alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(p.title)}">
<meta name="twitter:description" content="{esc(p.desc)}">
<meta name="twitter:image" content="{share}">
<meta name="twitter:image:alt" content="{esc(share_alt)}">
{ld}</head>
<body class="{'home' if home else 'inner'}{' ' + p.theme if p.theme else ''}" data-page="{p.slug.strip('/').split('/')[-1]}">
<a class="skip" href="#main">{WORDS[p.lang]['skip']}</a>
{header(p)}
<main id="main">
{crumbs(p)}{together(body)}
</main>
{together(footer(p))}
<script>{MENU}</script>\n{finder(p)}
</body>
</html>
'''


# ---------------------------------------------------------------- parts for inner pages and guides
RENDERS = {
    'rc-n1': (1296, 1192, 'RC-N1 remote showing the airfield on its phone screen'),
    'airframe-above': (1360, 732, 'Mavic 3 with the arms extended and propellers still'),
    'airframe-overhead': (1280, 832, 'An overhead view of the four arms and propellers'),
    'airframe-optics': (1680, 1120, 'The two cameras and their gimbal under the nose'),
    'airframe-rotor': (1680, 1120, 'Close-up of the motor and folding propeller blades'),
    'airframe-detail': (1680, 1120, 'The front arms, camera and vision sensors'),
}


def render_art(name, first=True):
    w, h, alt = RENDERS[name]
    return (f'<img width="{w}" height="{h}" src="{media.url(name, ext="webp")}" alt="{esc(alt)}" '
            f'{"fetchpriority=high" if first else "loading=lazy"} decoding="async">')


def intro(h1, answer, actions='', shot=None, *, alt=None):
    primary = f'<div class="acts">{actions}</div>' if actions else ''
    lead = f'<h1>{h1}</h1><p class="lede">{answer}</p>{primary}'
    if not shot:
        return f'<div class="wrap lead">{lead}</div>'
    if shot in RENDERS:
        art = render_art(shot)
        style = ' detail' if shot in ('airframe-optics','airframe-detail','airframe-rotor') else ' cut'
    else:
        art = media.picture(shot, '(min-width: 1550px) 720px, (min-width: 901px) 48vw, 92vw', first=True, alt=alt)
        style = ' cut' if media.SHOTS[shot].alpha else ''
    return (f'<div class="wrap opener"><div class="lead">{lead}</div>'
            f'<figure class="lead-shot{style}" data-art="{shot}">{art}</figure></div>')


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
def qa(qs, level=3, prefix=''):
    out = []
    for n, (q, a) in enumerate(qs, 1):
        ident = f' id="{prefix}-{n}"' if prefix else ''
        out.append(f'<details{ident}><summary><h{level}>{q}</h{level}></summary><p>{a}</p></details>')
    return '<div class="qa">' + ''.join(out) + '</div>'
def figure(name, caption='', sizes='(min-width: 1024px) 720px, 92vw'): return f'<figure>{media.picture(name, sizes)}{f"<figcaption>{caption}</figcaption>" if caption else ""}</figure>'


def practise(*lessons):
    """'Fly it' links. Pass (number, words)."""
    return '<p class="practise">' + ''.join(f'<a class="more" href="{app(lesson=n)}">{t}</a>' for n, t in lessons) + '</p>'


def rows(items):
    """A plain list of pages. items: [(slug, title, line)]"""
    return '<ul class="rows">' + ''.join(f'<li><a href="{BASE}{s}"><h3>{t}</h3><p>{l}</p></a></li>' for s, t, l in items) + '</ul>'


def reading_list(links):
    """Thumbnails come from the flight recordings and the actual model."""
    covers = {
        'first-drone-flight': 'guide-first', 'drone-maneuvers': 'move-orbit', 'mode-1-vs-mode-2': 'remote',
        'return-to-home': 'landing', 'rc-n1-simulator': 'made-remote-finished',
        'dji-flight-simulator-alternative': 'place-lake', 'mavic-3-flight-modes': 'move-push',
        'atti-mode': 'move-down', 'drone-test-flying-skills': 'place-city', 'cinematic-drone-moves': 'move-reveal'
    }
    def item(page):
        key = covers.get(page.slug.strip('/').split('/')[-1], 'place-valley')
        if key.startswith('move-'):
            cover = f'<img loading="lazy" src="{media.url(key, 640, "webp")}" alt="" width="640" height="360">'
        else:
            cover = media.picture(key, '(min-width: 1000px) 420px, (min-width: 620px) 43vw, 91vw', alt='')
        return (f'<li><a href="{BASE}{page.slug}"><span class="cover">{cover}</span>'
                f'<h3><span>{esc(page.crumb or page.title)}</span>{ICON["chev"]}</h3><p>{esc(page.teaser)}</p></a></li>')
    return '<ul class="reading">' + ''.join(map(item, links)) + '</ul>'


def article(p, h1, answer, sections, action='', shot=None, sources=(), related=()):
    """A guide. sections: [(id, heading, html)]. Contents appear beside the text when there are more than three sections."""
    contents = '<nav class="toc" aria-label="Contents"><ol>' + ''.join(f'<li><a href="#{i}">{t}</a></li>' for i, t, _ in sections) + '</ol></nav>' if len(sections) > 3 else ''
    text = ''.join(f'<section aria-labelledby="{i}"><h2 id="{i}">{t}</h2>{b}</section>' for i, t, b in sections)
    if sources: text += '<section aria-labelledby="sources"><h2 id="sources">Sources</h2><ul class="sources">' + ''.join(f'<li><a href="{esc(u)}" rel="noopener">{esc(t)}</a></li>' for t, u in sources) + f'</ul><p class="small">Last checked on <time datetime="{p.updated}">{when(p.updated)}</time>.</p></section>'
    near = [pages.PAGES[s] for s in related if s in pages.PAGES]
    more = f'<section class="wrap after" aria-labelledby="related"><h2 id="related">Keep going</h2>{rows([(q.slug, esc(q.crumb or q.title), esc(q.teaser)) for q in near])}</section>' if near else ''
    return intro(h1, answer, action, shot) + f'<div class="wrap doc{" with-toc" if contents else ""}">{contents}<div class="prose">{text}</div></div>{more}'
