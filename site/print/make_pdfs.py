"""The printable sheets of the guides: PDF and a small picture of each, written next to their page in docs/guides/.

    python site/print/make_pdfs.py            # both sheets
    python site/print/make_pdfs.py checklist  # one of them: checklist, moves

Needs Playwright with Chrome, and PyMuPDF and Pillow for the small pictures. build.py does not run this: run it when the
lists in first_flight.py, the moves in cinematic.py or their recorded flights change, and commit the files it writes.
The page is as wide as A4 and as tall as US Letter, so it prints on both without scaling.
"""
import io, pathlib, sys
SITE = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SITE))
import cinematic, first_flight, guide_art, layout, media, pages   # noqa: E402

URL = pages.SITE.removeprefix('https://')
FONTS = (pages.DOCS / 'assets' / 'fonts').as_uri()
CSS = layout.font_css().replace(f'{pages.BASE}assets/fonts', FONTS) + '''
@page{size:210mm 279mm;margin:0}*{box-sizing:border-box}html{-webkit-print-color-adjust:exact}
body{margin:0;width:210mm;height:279mm;padding:12mm 13mm 10mm;background:#fff;color:#111416;font:400 9.6pt/1.38 var(--font);display:flex;flex-direction:column}
h1,h2,h3,p,ul,ol,dl,dd{margin:0;padding:0}ul,ol{list-style:none}h1{font:650 25pt/1 var(--font);letter-spacing:-.035em}h2{font:650 13pt/1.15 var(--font);letter-spacing:-.02em}
header{display:flex;justify-content:space-between;align-items:end;gap:10mm;padding-bottom:4mm;border-bottom:1.2pt solid #111416}header p{max-width:66mm;color:#4a5257}
footer{margin-top:auto;padding-top:3mm;border-top:.6pt solid #111416;display:flex;justify-content:space-between;gap:8mm;font-size:7.4pt;color:#4a5257}footer b{color:#111416;white-space:nowrap}footer span+span{text-align:right}
'''


def sheet(title, about, body, css, slug):
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{title}</title><style>{CSS}{css}</style></head><body>
<header><h1>{title}</h1><p>{about}</p></header>{body}
<footer><span><b>{URL}{slug}</b></span><span>Independent guide. Follow the aircraft manual and local rules.</span></footer></body></html>'''


def checklist():
    f = first_flight; box = lambda items: '<ul class="box">' + ''.join(f'<li>{t}</li>' for t in items) + '</ul>'
    short = {'Hover at 3 m': 'Use auto take-off. Climb gently to 3 m and check the hover.', 'Up and down': 'Climb from 3 m to 10 m and return to 3 m. Repeat once.', 'Turn on the spot': 'At 5 m, turn slowly through a full circle each way.',
             'Four directions': 'At 4 m, fly 10 m out and back, then left and back. Stop after each move.', 'Land twice': 'Descend gently. After touchdown, hold the left stick down until the motors stop.'}
    steps = ''.join(f'<li><b>{when.replace("Minutes ", "")} min</b><div><h3>{name}</h3>{short[name]}</div></li>' for when, name, *_ in f.STEPS)
    pts = [p for *_, l in guide_art.PLAN for p in l]; X = lambda t: t * 68; Y = lambda h: 96 - h * 8.2
    line = 'L'.join(f'{X(t):.0f} {Y(h):.0f}' for t, h in pts)
    hill = (f'<svg viewBox="-34 -6 724 122" class="hill"><path d="M0 96L{line}V96Z" fill="#eceff0"/>' + ''.join(f'<path d="M0 {Y(h):.0f}H680" stroke="#c4cacd" stroke-width=".8" stroke-dasharray="3 4"/><text x="-6" y="{Y(h) + 3:.0f}" text-anchor="end">{h} m</text>' for h in (3, 10))
            + f'<path d="M{line}" fill="none" stroke="#ff7a1a" stroke-width="3" stroke-linejoin="round"/><path d="M0 96H680" stroke="#111416" stroke-width="1.4"/>' + ''.join(f'<text x="{X(t)}" y="112" text-anchor="middle">{t}</text>' for t in range(0, 11, 2)) + '</svg>')
    fields = ''.join(f'<div><dt>{n}</dt><dd></dd></div>' for n in ('Place and date', 'Highest obstacle', 'Return height', 'Wind', 'Emergency contact'))
    css = '''.two{display:grid;grid-template-columns:1fr 1fr;gap:0 11mm;margin-top:4mm;font-size:9.2pt;line-height:1.32}h2{margin-bottom:1.2mm}.two h2+*{margin-bottom:3.6mm}.box li{display:grid;grid-template-columns:4mm 1fr;gap:3mm;padding:1.15mm 0;border-top:.5pt solid #c4cacd}
.box li:before{content:"";width:3.6mm;height:3.6mm;margin-top:.5mm;border:1pt solid #111416}.plan li{display:grid;grid-template-columns:17mm 1fr;gap:2mm;padding:1.15mm 0;border-top:.5pt solid #c4cacd}.plan b{font-weight:600}.plan h3{font:650 10.4pt/1.3 var(--font)}
.dots{padding-left:4mm;list-style:disc}.dots li+li{margin-top:1mm}.hill{display:block;width:100%;height:auto;margin:.5mm 0 2.6mm}.hill text{font:400 13px var(--font);fill:#4a5257}.wrong{margin-top:0;padding:3mm 4.5mm;border:1.4pt solid #111416}.wrong ol{display:grid;grid-template-columns:1fr 1fr;gap:1.4mm 9mm;margin-top:1.6mm}.wrong b{font-weight:650}
dl{display:grid;grid-template-columns:1.35fr 1.1fr 1.25fr .8fr 1.2fr;gap:4mm;margin:4mm 0 3mm}dt{font-size:8pt;color:#4a5257}dd{height:8mm;border-bottom:.8pt solid #111416}'''
    body = f'''<div class="two"><section><h2>Before you leave</h2>{box(f.AT_HOME)}<h2>At the field</h2>{box(f.AT_THE_FIELD)}</section>
<section><h2>First ten minutes in Mode 2</h2>{hill}<ol class="plan">{steps}</ol><h2 style="margin-top:3.4mm">When to land</h2><ul class="dots"><li>Plan to land by 30% battery. Act on warnings sooner.</li><li>Land safely if people or animals approach, the wind rises or you see an unfamiliar warning.</li></ul></section></div>
<section class="wrong"><h2>If something goes wrong</h2><ol><li><b>Need to stop?</b> Centre the sticks and check that the drone holds position.</li><li><b>Still drifting?</b> Keep clear of obstacles. Land as soon as it is safe.</li><li><b>Lost your bearings?</b> Keep the drone in sight. Check its heading and home point in DJI Fly.</li><li><b>Before using Return to Home,</b> check the route, clearance and local height limit.</li></ol></section>
<dl>{fields}</dl>'''
    return sheet('First flight checklist', 'For the DJI Mavic 3 in Mode 2. Use this practice plan alongside the aircraft manual.', body, css, 'guides/first-drone-flight/'), first_flight.SHEET, None


def moves():
    c = cinematic; cells = ''
    for i, (k, name, line, view, thing, hands, _, _, _, turn) in enumerate(c.MOVES, 1):
        figures = ''.join(f'<li><b>{a}</b> {b}</li>' for a, b in c.numbers(k))
        cells += f'<section><div class="art">{guide_art.flown(k, view, thing, turn)}{guide_art.two_sticks(*guide_art.facts(k)["sticks"])}</div><div><h2>{i}. {name}</h2><p>{hands}</p><ul>{figures}</ul></div></section>'
    css = '''main{display:grid;grid-template-columns:1fr 1fr;gap:0 9mm;margin-top:2mm}section{display:grid;grid-template-columns:44mm 1fr;gap:4mm;padding:3.4mm 0;border-bottom:.5pt solid #c4cacd;min-height:51mm;align-items:start}section h2{margin-bottom:1mm}ul{margin-top:1.6mm;font-size:8.4pt;color:#4a5257}li b{font-weight:600;color:#111416}
.g-map,.g-two-sticks{display:block;width:100%;height:auto}.g-two-sticks{width:32mm;margin-top:2mm}.g-path{fill:none;stroke:#ff7a1a;stroke-width:4;stroke-linejoin:round;stroke-linecap:round}.g-body{fill:#c9cfd2}.g-flat{stroke:#626b71;stroke-width:1.6}.g-eye{fill:#111416;opacity:.12}
.mv-b,.mv-r{stroke:#111416;stroke-width:2.2}circle.mv-r{fill:#fff}.mv-n{fill:#111416}.g-map text{font:600 15px var(--font);fill:#626b71}
.g-two-sticks circle{fill:none;stroke:#111416;stroke-width:1.5}.g-two-sticks line{stroke:#c4cacd;stroke-width:1.5}.g-two-sticks .g-push{stroke:#ff7a1a;stroke-width:3.5;stroke-linecap:round}.g-two-sticks .g-knob{fill:#ff7a1a;stroke:none}.rule{margin:4mm 0;font-size:9.4pt;color:#4a5257}.rule b{color:#111416}'''
    body = f'<main>{cells}</main><p class="rule"><b>Use Cine except for move 6.</b> Check for wires and other obstacles from the ground before flying. Start moving before you record. <b>For a steady orbit,</b> estimate the turn rate in degrees per second as 57 × speed in m/s ÷ radius in metres.</p>'
    return sheet('Eight camera moves', 'The line shows the flight path. The circles show both sticks in Mode 2. Camera angles run from level (0°) to straight down (−90°). Figures come from simulator flights.', body, css, 'guides/cinematic-drone-moves/'), cinematic.SHEET, 4.2


SHEETS = {'checklist': checklist, 'moves': moves}


def main(names):
    import pymupdf
    from PIL import Image
    from playwright.sync_api import sync_playwright
    pages.load()
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome')
        for n in names or SHEETS:
            text, target, still = SHEETS[n](); out = pages.DOCS / target; out.parent.mkdir(parents=True, exist_ok=True)
            tmp = out.with_suffix('.html.tmp.html'); tmp.write_text(text, encoding='utf-8'); p = b.new_page(); p.goto(tmp.as_uri()); p.evaluate('document.fonts.ready')
            if still: p.evaluate('t => document.querySelectorAll("svg").forEach(s => { s.pauseAnimations(); s.setCurrentTime(t); })', still); p.wait_for_timeout(200)
            tall = p.evaluate('[document.body.scrollHeight, document.body.clientHeight]'); p.pdf(path=str(out), prefer_css_page_size=True, print_background=True, tagged=True); p.close(); tmp.unlink()
            d = pymupdf.open(out); d.set_metadata({**d.metadata, 'title': text.split('<title>')[1].split('</title>')[0], 'author': pages.NAME, 'creator': pages.SITE, 'producer': '', 'creationDate': '', 'modDate': ''}); data = d.tobytes(garbage=3, deflate=True); count = len(d)
            px = d[0].get_pixmap(dpi=140); d.close(); out.write_bytes(data)
            Image.frombytes('RGB', (px.width, px.height), px.samples).resize((264, 351), Image.LANCZOS).save(out.with_suffix('.webp'), quality=82, method=6)
            print(f'{target}: {len(data) / 1e3:.0f} kB, {count} page{"s" if count > 1 else ""}, content {tall[0]} of {tall[1]} px')
            if count != 1 or tall[0] > tall[1] + 1: raise SystemExit(f'{n} does not fit on one page')
        b.close()


if __name__ == '__main__':
    main(sys.argv[1:])
