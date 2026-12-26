"""Make the printed cheat sheet and the share pictures of the guides. Run it after changing a drill, a guide's heading or a picture.

    python site/make_extras.py            # everything
    python site/make_extras.py sheet      # only the PDF
    python site/make_extras.py cards      # only the share pictures

Needs Playwright and Chrome, like the browser tests. build.py does not run this: the results are kept in docs/ like any other picture.
"""
import base64, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import pages; pages.load()
import layout, media, drills, stick_modes, rc_n1
from drill_plans import DRILLS, plan, gate
from guide_kit import layout_drawing

DOCS = pages.DOCS
ADDRESS = pages.SITE.removeprefix('https://').rstrip('/')


def inside(text):
    """The site's own addresses as data, so that the page needs no server."""
    kinds = {'.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.avif': 'image/avif', '.webp': 'image/webp'}
    def one(m):
        f = DOCS / m[1]
        return f'data:{kinds[f.suffix]};base64,' + base64.b64encode(f.read_bytes()).decode()
    return re.sub(re.escape(pages.BASE) + r'([\w./-]+\.(?:svg|woff2|avif|webp))(?:\?v=\w+)?', one, text)


def html(title, style, body):
    return inside(f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{title}</title><style>{layout.font_css()}{layout.css("base", "guides")}{style}</style></head><body>{body}</body></html>')


SHEET = '''
@page{size:A4;margin:0}:root{--mono:var(--font)}html{font-size:16px}body{width:210mm;height:297mm;padding:9mm 10mm 8mm;background:#fff;color:var(--ink);font:400 8.4pt/1.32 var(--font);display:flex;flex-direction:column;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact}
header{display:flex;justify-content:space-between;align-items:flex-end;gap:10mm;padding-bottom:4mm}header h1{font:600 21pt/1.02 var(--font);letter-spacing:-.035em}header p{margin-top:2mm;font-size:9pt;color:var(--ink-2)}header .who{text-align:right;font-size:8.4pt;color:var(--ink-2);white-space:nowrap}header .who b{display:block;font:700 10.5pt/1.3 var(--font);letter-spacing:-.02em;color:var(--ink)}
ol{flex:1;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(4,1fr);gap:0 5mm}li{border-top:.35mm solid var(--ink);padding-top:1.8mm;display:flex;flex-direction:column}
h2{display:flex;align-items:center;gap:1.6mm;font:650 10.4pt/1.15 var(--font);letter-spacing:-.02em;margin-bottom:1.6mm}h2 i{font:400 8.4pt/1 var(--mono);color:var(--ink-3)}h2 span{margin-left:auto;display:flex;gap:1mm}h2 u{width:3mm;height:3mm;border:.25mm solid var(--ink-3);border-radius:.5mm}
.row{display:grid;grid-template-columns:1fr 12.4mm;gap:2mm}.row .plan{background:#eef1f2}.row div{display:grid;align-content:space-between}.row .gate{width:12.4mm;height:12.4mm}.gate .rim,.gate .cross{stroke-width:2.4}.gate .go{stroke-width:6}.gate .knob{r:7}
.size{margin-top:1.7mm;font-weight:650}.test{color:var(--ink-2)}
footer{display:flex;justify-content:space-between;gap:10mm;padding-top:2.4mm;border-top:.35mm solid var(--ink);font-size:7.8pt;color:var(--ink-2)}
'''


def sheet(browser):
    cells = ''.join(f'<li><h2><i>{n}</i>{d.name}<span><u></u><u></u><u></u></span></h2><div class="row">{plan(n, 23, live=False)}<div>{gate("L", d.hands)}{gate("R", d.hands)}</div></div><p class="size">{d.size}</p><p class="test">{d.test}</p></li>' for n, d in enumerate(DRILLS, 1))
    page = browser.new_page()
    page.set_content(html('Drone maneuvers cheat sheet: 12 drills in order', SHEET, f'''<header><div><h1>{drills.H1}</h1><p>Sticks in Mode 2, left above right. Tick a box for each clean run. Three in a row, then the next drill.</p></div>
<div class="who"><b>{pages.NAME}</b>Fly every drill free in your browser:<br><a href="{pages.SITE}guides/drone-maneuvers/" style="text-decoration:none">{ADDRESS}</a></div></header><ol>{cells}</ol>
<footer><span>Outside: open field, light wind, nobody underneath, drone in sight. Follow the rules of your country. Fly drill 12 in the simulator only.</span><span>Unofficial. Not made or endorsed by DJI.</span></footer>'''))
    page.evaluate('document.fonts.ready')
    over = page.evaluate("[document.body.scrollHeight - document.body.clientHeight, ...[...document.querySelectorAll('li')].map(l => l.scrollHeight - l.clientHeight)]")
    assert max(over) <= 1, f'the sheet does not fit: {over}'
    out = DOCS / drills.SHEET; out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(page.pdf(prefer_css_page_size=True, print_background=True, tagged=True)); page.close()
    from pypdf import PdfReader, PdfWriter
    w = PdfWriter(clone_from=PdfReader(out)); assert len(w.pages) == 1, 'the sheet has more than one page'
    w.add_metadata({'/Title': 'Drone maneuvers cheat sheet: 12 drills in order', '/Author': pages.NAME, '/Subject': 'Heights, sizes, stick moves and tests for twelve beginner drone drills', '/Creator': ADDRESS})
    w.write(out); print(f'{out.relative_to(DOCS.parent)}: {out.stat().st_size / 1e3:.0f} kB, one page')


CARD = '''body{width:1200px;height:630px;overflow:hidden;position:relative;background:var(--field)}h1{position:absolute;left:64px;top:60px;font:600 76px/1 var(--font);letter-spacing:-.04em}.brand{position:absolute;left:64px;bottom:54px;font-size:26px}.brand img{width:48px}
:root{--mono:var(--font)}.art{position:absolute;max-width:none}.full{inset:0;width:1200px;height:630px;object-fit:cover}'''


def cards(browser):
    brand = f'<span class="brand"><img src="{pages.BASE}assets/logo.svg" alt="">{pages.NAME}</span>'
    pic = lambda name, w, style: f'<img class="art" alt="" src="{media.url(name, w)}" style="{style}">'
    art = {
        'maneuvers': f'<h1 style="width:470px">{drills.H1}</h1><div class="art" style="right:0;top:0;width:680px;height:630px;padding:72px 0;background:var(--field-2)">{plan(10, 16, live=False)}</div>',
        'modes': f'<h1 style="width:520px">Mode 1 or Mode 2?</h1><div class="art" style="right:0;top:0;width:600px;height:630px;background:var(--field-2);padding:26px 40px"><b style="font:650 26px var(--font)">Mode 2, the DJI default</b>{layout_drawing(2)}<b style="font:650 26px var(--font)">Mode 1</b>{layout_drawing(1)}</div>',
        'rc-n1': f'<h1 style="width:560px">{rc_n1.H1}</h1>' + pic('remote', 1600, 'right:-90px;bottom:-70px;width:820px'),
        'alternatives': pic('hero-day', 1920, 'left:0;top:-60px;width:1200px') + '<h1 style="width:640px">DJI Flight Simulator has ended. What works now</h1>',
        'download': pic('place-lake', 1920, 'left:-40px;top:-60px;width:1300px') + '<div class="art" style="inset:0;background:linear-gradient(to top,rgba(10,13,14,.8),rgba(10,13,14,0) 75%)"></div><h1 style="width:900px;top:auto;bottom:122px;color:var(--snow)">Download the simulator and fly offline</h1>',
    }
    from PIL import Image
    import io
    page = browser.new_page(viewport={'width': 1200, 'height': 630})
    for key, body in art.items():
        light = key in ('alternatives', 'download')
        page.set_content(html(key, CARD + ('.brand{color:var(--snow)}' if light else ''), f'<main>{body}{brand}</main>')); page.evaluate('document.fonts.ready'); page.wait_for_timeout(300)
        im = Image.open(io.BytesIO(page.screenshot())).convert('RGB'); out = media.FOLDER / f'share-{key}.jpg'
        for q in range(90, 60, -4):
            b = io.BytesIO(); im.save(b, 'JPEG', quality=q, optimize=True, progressive=True)
            if b.tell() < 160000: break
        out.write_bytes(b.getvalue()); print(f'{out.name}: {b.tell() / 1e3:.0f} kB')
    page.close()


if __name__ == '__main__':
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome')
        for name in sys.argv[1:] or ('sheet', 'cards'): {'sheet': sheet, 'cards': cards}[name](chrome)
        chrome.close()
