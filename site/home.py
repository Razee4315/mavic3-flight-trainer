# Home page for the hosted simulator.
import json, re
from pages import page, listed, BASE, SITE, NAME, DOCS
from layout import app, button, link, key, download, offline_size, flight_bar, rows, qa, esc, script, sheet_link, app_ld, LD
from media import picture, preload, clip, SHOTS, url
from facts import LESSONS, COUNT, PLACES
import lesson_maps

# The colours the headline sits on. Change them with the hero picture: tests/site_check.py measures the contrast.
SKY = '--sky:#8fc0e4;--sky-ink:#111416;--low-ink:#f3f5f6'   # low-ink: the second action on a phone, where it sits on grass

STEPS = [
    ('Folded', 'The camera marks the front of the drone.'),
    ('Front arms', 'Swing the front pair out to the sides.'),
    ('Rear arms', 'Rotate the rear pair down and out.'),
    ('Pilot’s view', 'With the tail facing you, left stays left.'),
]
MOVES = [('thr', 'Climb and descend', ('W', 'S')), ('yaw', 'Turn', ('A', 'D')), ('pit', 'Forward and back', ('up', 'down')), ('rol', 'Slide sideways', ('left', 'right'))]
PARTS = [
    ('stickL', 'Left stick', 'Up, down and turn.'), ('stickR', 'Right stick', 'Forward, back and sideways.'),
    ('mode', 'C, N, S switch', 'Slow, normal and fast.'), ('rth', 'Return to Home', 'Hold it and the drone flies back. Tap it to stop in the air.'),
    ('dial', 'Gimbal wheel', 'Tilts the camera.'), ('fn', 'Fn button', 'Looks straight down, then level again.'),
]
SPEEDS = [('Cine', 5), ('Normal', 15), ('Sport', 21)]
TRUTH = [
    ('Top speed, Sport', '21 m/s', '21 m/s'), ('Furthest tilt', '35°', '35°'), ('Wind resistance', '12 m/s', '12 m/s'),
    ('Maximum flight time', '46 min in still air', '46 min, or 6 times faster'), ('Zoom', '28x', '28x'),
]
QUESTIONS = [
    ('Is there a simulator for the DJI Mavic 3?', "Yes. This independent simulator is free and runs in your browser."),
    ('Do I need a controller?', 'No. Use a keyboard, a mouse or touch sticks. Xbox and PlayStation gamepads also work.'),
    ('Does it work on a phone or tablet?', 'Yes. Use the two on-screen sticks.'),
    ('Does it work without internet?', 'Yes. Download one file and open it in your browser.'),
    ('Is it an FPV simulator?', 'No. It behaves like a GPS camera drone: let go of the sticks and it stops and hovers.'),
    ('Will it make me ready for a real flight?', "The lessons help you practise the controls. Before flying outdoors, read the manual and check local flight rules."),
]


def hero():
    return f'''<section class="hero">
<div class="hero-pic">{picture('hero-day', tall='hero-day-tall', first=True)}</div>
<div class="wrap">
<h1><span class="display">Learn to fly<br>the Mavic 3</span></h1>
<p class="lede">A free drone simulator with {COUNT} guided lessons in your browser.</p>
<div class="acts">{button('Start flying', app(fly='coach'))}{button('Free flight', app(fly='free', place='valley'), 'more')}</div>
</div>
</section>'''


def preflight():
    steps = ''.join(f'<li class="step">{picture(f"preflight-{i}", "(max-width: 760px) 100vw, 72vw")}<h3>{title}</h3><p>{detail}</p></li>'
                    for i, (title, detail) in enumerate(STEPS, 1))
    return f'''<section class="pre" id="preflight" aria-labelledby="pre-h">
<div class="wrap">
<h2 id="pre-h">Unfold the Mavic 3</h2>
<div class="unfold"{clip('preflight-1')}></div>
<ol class="steps">{steps}</ol>
</div>
</section>'''


def model():
    """The packed aircraft and the 3D engine from the hosted simulator, once build.py has put them there."""
    files = DOCS / 'app' / 'files'
    packed = sorted(files.glob('drone.*.m3d')) or sorted(files.glob('mavic*.*.m3d'))
    engine = sorted(files.glob('three.*.js'))
    if not packed or not engine: return ''
    at = lambda f: f'{BASE}app/files/{f.name}'
    maps = {m[1].replace('-', '_'): at(f) for f in sorted(files.glob('drone*.*')) if (m := re.fullmatch(r'(drone[\w-]*?[-_](?:color|orm|normal))\.\w+\.(?:webp|ktx2)', f.name))}
    return f' data-model="{at(packed[0])}" data-three="{at(engine[0])}" data-script="{script("sticks.js")}"' + (f" data-maps='{json.dumps(maps)}'" if maps else '')


def sticks():
    pad = lambda s, name, what: f'<div class="stick" data-pad="{s}" data-label="{what}"><i></i><span>{name}</span></div>'
    moves = lambda which: ''.join(f'<li data-m="{m}">{t}<div>{key(*k)}</div></li>' for m, t, k in which)
    return f'''<section class="sticks" id="sticks" aria-labelledby="sticks-h">
<div class="wrap">
<h2 id="sticks-h">Try the controls</h2>
<p class="lede" data-live="Drag either stick or use the keys below. Release to hover.">Use the left stick to climb and turn. Use the right to move across the field.</p>
<div class="stage"{model()}>{picture('sticks-poster', '(min-width: 1500px) 1360px, 92vw')}</div>
<div class="deck">{pad('L', 'Left stick', 'Left stick: up and down, turn. Use the W, A, S and D keys.')}<ul class="moves">{moves(MOVES[:2])}</ul><ul class="moves right">{moves(MOVES[2:])}</ul>{pad('R', 'Right stick', 'Right stick: forward and back, slide sideways. Use the arrow keys.')}</div>
<p class="foot-link">{button('Practise with the remote', app(lesson=1), 'more')}</p>
</div>
</section>'''


def places():
    items = ''.join(f'''<article class="place" id="{k}">{picture('place-' + k)}
<div class="in wrap"><h3>{n}</h3><p>{t}</p>{button('Fly here', app(fly='free', place=k))}</div></article>''' for k, n, t in PLACES)
    picks = ''.join(f'<button type="button" aria-controls="{k}" aria-pressed="{str(not i).lower()}">{n}</button>' for i, (k, n, _) in enumerate(PLACES))
    return f'''<section class="places" id="places" data-tone="dark" aria-labelledby="places-h">
<h2 class="sr" id="places-h">Choose a flying location</h2>
<div class="picks wrap" role="group" aria-label="Show a place">{picks}</div>
{items}
</section>'''


def lessons():
    n, groups = 0, ''
    show = {'Basics': 4, 'Orientation': 8, 'Advanced': 9, 'City': 14}   # the map a phone shows above each group
    for name, _, ls in LESSONS:
        items, start = '', n + 1
        for *_, title, line in ls:
            n += 1
            items += f'<li data-n="{n}"><a href="{app(lesson=n)}"><span class="n mono">{n}</span><span class="t">{esc(title)}</span> <span class="w">{esc(line)}</span></a></li>'
        k = show[name]; m = lesson_maps.MAPS[k]
        groups += (f'<div class="part"><h3>{name}</h3><div><figure class="map gmap">{picture("map-" + m["base"], "92vw")}{lesson_maps.svg(k, "on")}<figcaption>Lesson {k}. {m["caption"]}</figcaption></figure>'
                   f'<ol start="{start}">{items}</ol></div></div>')
    sheets = ''.join(f'<picture class="sheet{" on" if b == "field" else ""}" data-base="{b}">{re.sub(r"^<picture>|</picture>$", "", picture("map-" + b, "(min-width: 1500px) 540px, 38vw", alt=""))}</picture>' for b in lesson_maps.BASES)
    routes = ''.join(lesson_maps.svg(k, 'on sheet' if k == 2 else 'sheet').replace('<svg ', f'<svg data-base="{m["base"]}" data-says="{esc(m["caption"])}" ') for k, m in lesson_maps.MAPS.items())
    return f'''<section class="log dark" id="lessons" data-tone="dark" aria-labelledby="log-h">
<div class="wrap">
<h2 id="log-h">{COUNT} drone flying lessons</h2>
<div class="grid">
<div class="book">{groups}{link('lessons/', 'What each lesson teaches')}</div>
<div class="side"><figure class="map"><div class="plate">{sheets}{routes}</div><figcaption>{lesson_maps.MAPS[2]["caption"]}</figcaption></figure></div>
</div>
</div>
</section>'''


def remote():
    at = {k: v for k, v in SHOTS['remote'].points.items()}
    parts = ''.join(f'<div class="part-row" data-at="{" ".join(map(str, at.get(k, [])))}"><h3>{t}</h3><p>{x}</p></div>' for k, t, x in PARTS)
    corners = at.get('screen')
    screen = f' data-screen="{" ".join(str(c) for p in corners for c in p)}"' if corners else ''
    own = link('rc-n1-simulator/', 'Use your own RC-N1', 'more', button('Every key and button', BASE + 'controls/#keyboard', 'more'))
    return f'''<section class="rc" id="remote" aria-labelledby="rc-h">
<div class="wrap">
<h2 id="rc-h">The RC-N1 remote</h2>
<div class="grid"><div class="part-list">{parts}</div><div class="shot"{screen}{clip('remote')}>{picture('remote', '(min-width: 1500px) 1000px, (min-width: 900px) 68vw, 100vw')}</div></div>
<div class="also"><h3>Using your own controller</h3><div><p>Connect an Xbox or PlayStation gamepad, or map the sticks on a transmitter that supports USB joystick mode.</p>{own}</div></div>
</div>
</section>'''


def speeds():
    runs = ''.join(f'<div class="run"><h3>{n}</h3><div class="track"><div class="leg" style="--go:{v / 21 * 100:.1f}%"><i></i><div class="craft">{picture("drone-top", "56px")}</div></div></div><span class="mono">{v} m/s</span></div>' for n, v in SPEEDS)
    table = ''.join(f'<tr><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>' for a, b, c in TRUTH)
    return f'''<section class="fast dark" id="specs" data-tone="dark" aria-labelledby="fast-h">
<div class="wrap">
<h2 id="fast-h">Flight modes</h2>
<div class="runs">{runs}</div>
<p class="runs-note">Distance flown in one second at full speed.</p>
<p class="sport">In the simulator, braking from top speed in Sport takes about 30 m. Obstacle sensing is off in this mode.</p>
<div class="truth"><h2>Simulator and aircraft</h2>
<table class="facts"><thead><tr><th scope="col"><span class="sr">Figure</span></th><th scope="col">Real Mavic 3</th><th scope="col">In the trainer</th></tr></thead><tbody>{table}</tbody></table>
<div class="limits"><p><b>Outdoor flights</b> involve local rules, unpredictable weather and obstacles that the simulator cannot reproduce.</p><p>The <a href="https://www.dji.com/mavic-3/downloads">manufacturer’s flight times</a> reflect test conditions. The trainer simplifies wind and battery use and has no airspace restrictions. {link('features/', 'All features')}</p></div>
</div>
</div>
</section>'''


def guides():
    """Appears by itself when the first guides are registered."""
    pick = [g for g in listed('guides') if g.teaser][:4]
    return f'''<section class="next" aria-labelledby="next-h"><div class="wrap">
<h2 id="next-h">Before your first real flight</h2>{rows([(g.slug, esc(g.crumb or g.title), esc(g.teaser)) for g in pick])}{link('guides/', 'All guides')}
</div></section>''' if pick else ''


def ask():
    return f'''<section class="ask" aria-labelledby="ask-h"><div class="wrap">
<h2 id="ask-h">Questions</h2>
{qa(QUESTIONS)}
<div class="take"><h2>Fly offline</h2><p>Save the {offline_size()} file and open it in your browser.</p>{download('Download simulator')}</div>
</div></section>'''


def land():
    return f'''<section class="land dark" data-tone="dark" aria-labelledby="land-h">
<div class="back">{picture('landing')}</div><div class="craft">{picture('landing-drone')}</div>
<div class="wrap"><h2 id="land-h">Practise your first hover</h2><div class="acts">{button('Start lesson 2', app(lesson=2))}</div></div>
</section>'''


@page('', 'Free Mavic 3 Drone Simulator Online, No Download',
      f'Fly a DJI Mavic 3 in your browser before you fly the real one. {COUNT} guided lessons, a 3D RC-N1 remote and three places. Free, unofficial, no sign-up.',
      order=0, updated='2026-12-26',
      schema=lambda p: [{'@context': LD, '@type': 'WebSite', 'name': NAME, 'url': SITE}, app_ld(COUNT)],
      head=lambda p: preload('hero-day', tall='hero-day-tall') + '\n')
def home(p):
    bar = flight_bar(p, [('preflight', 'Preflight'), ('sticks', 'Sticks'), ('places', 'Places'), ('lessons', 'Lessons'), ('remote', 'Remote'), ('specs', 'Specs')])
    # The style sheet follows the first screen on purpose: the hero is drawn from the styles in <head> and never waits for it.
    return (f'<style>:root{{{SKY}}}</style>{hero()}\n{sheet_link()}\n{bar}\n' + '\n'.join(s() for s in (preflight, sticks, places, lessons, remote, speeds, guides, ask, land))
            + f'\n<script src="{script("home.js")}" defer></script>')
