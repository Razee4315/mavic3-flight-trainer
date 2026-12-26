# The home page: one training flight. Unfold, take off, visit three places, land at night. (research/djisite.md section 5)
import json, re
from pages import page, listed, BASE, SITE, NAME, DOCS
from layout import app, button, link, key, download, offline_size, flight_bar, rows, qa, esc, script, sheet_link, app_ld, LD
from media import picture, preload, clip, SHOTS, url
from facts import LESSONS, COUNT, PLACES
import lesson_maps

# The colours the headline sits on. Change them with the hero picture: tests/site_check.py measures the contrast.
SKY = '--sky:#8fc0e4;--sky-ink:#111416;--low-ink:#f3f5f6'   # low-ink: the second action on a phone, where it sits on grass

STEPS = [
    ('Front arms first', 'Open the front pair, then the rear pair. Folded, the drone is 221 mm long.'),
    ('Then the rear pair', 'Open, it measures 347.5 by 283 mm without propellers, and weighs 895 g.'),
    ('Check the blades', 'The orange tips show where they end. Keep your fingers behind them.'),
    ('Stand behind it', 'With the tail towards you, left on the stick is left in the air. Every first lesson starts here.'),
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
    ('Maximum flight time', '46 min in still air', '46 min, or 6 times faster'), ('Zoom', '28x', '28x'), ('Cost of a crash', 'A repair', 'Press R'),
]
QUESTIONS = [
    ('Is there a simulator for the DJI Mavic 3?', "Yes. This independent simulator is free and runs in your browser."),
    ('Do I need a controller?', 'No. Use a keyboard, a mouse or touch sticks. Xbox and PlayStation gamepads also work.'),
    ('Does it work on a phone or tablet?', 'Yes. On a touch screen you fly with two sticks drawn on the glass.'),
    ('Does it work without internet?', 'Yes. Download one file and open it in your browser.'),
    ('Is it an FPV simulator?', 'No. It behaves like a GPS camera drone: let go of the sticks and it stops and hovers.'),
    ('Will it make me ready for a real flight?', "It teaches your hands and eyes. You still need practice outdoors, the manual and your country's rules."),
]


def hero():
    return f'''<section class="hero" data-h="1.2" data-d="0" data-air="day">
<div class="hero-pic">{picture('hero-day', tall='hero-day-tall', first=True)}</div>
<div class="wrap">
<h1><span class="display">Learn to fly<br>the Mavic 3</span></h1>
<p class="lede">A free drone simulator with {COUNT} guided lessons. Fly in your browser.</p>
<div class="acts">{button('Start flying', app(fly='coach'))}{button('Free flight', app(fly='free', place='valley'), 'more')}</div>
</div>
</section>'''


def say():
    return f'''<section class="say" data-h="0" data-d="0">
<div class="wrap">
<p class="big"><b>Start with a hover.</b> Let go of the sticks and watch the drone brake. Turn it to face you and try moving left. <b>Which way does it go?</b></p>
<p class="fine">This is a free simulator for the DJI Mavic 3 and the RC-N1 remote. It opens in your browser, so there is nothing to install and no account to make. A coach on screen shows which stick to move, from your first hover to following a car through a city. This independent student project recreates the aircraft and controller in Blender. {link('how-it-was-made/', 'See how we built them')}</p>
</div>
</section>'''


def preflight():
    steps = ''.join(f'<li class="step">{picture(f"preflight-{i}", "(min-width: 1024px) 100vw, (min-width: 700px) 46vw, 100vw")}<div class="wrap"><div class="txt"><h3>{t}</h3><p>{x}</p></div></div></li>' for i, (t, x) in enumerate(STEPS, 1))
    return f'''<section class="pre" id="preflight" data-h="0" data-d="0" aria-labelledby="pre-h">
<div class="pin"{clip('preflight-1')}>
<div class="wrap head"><h2 id="pre-h">Every flight starts folded</h2></div>
<ol class="steps">{steps}</ol>
<p class="wrap after">{button('Do your first takeoff', app(lesson=2), 'more')}</p>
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
    return f'''<section class="sticks" id="sticks" data-h="1.2" data-d="0" aria-labelledby="sticks-h">
<div class="wrap">
<h2 id="sticks-h">Two sticks, four moves</h2>
<p class="lede" data-live="Drag a stick, or use the keys. Let go and it stops.">Height and turning on the left, direction on the right. Let go and it stops.</p>
<div class="stage"{model()}>{picture('sticks-poster', '(min-width: 1500px) 1360px, 92vw')}</div>
<div class="deck">{pad('L', 'Left stick', 'Left stick: up and down, turn. Use the W, A, S and D keys.')}<ul class="moves">{moves(MOVES[:2])}</ul><ul class="moves right">{moves(MOVES[2:])}</ul>{pad('R', 'Right stick', 'Right stick: forward and back, slide sideways. Use the arrow keys.')}</div>
<p class="foot-link">{button('Learn the remote in lesson 1', app(lesson=1), 'more')}</p>
</div>
</section>'''


def places():
    items = ''.join(f'''<article class="place" id="{k}" data-h="{h}" data-d="{d}">{picture('place-' + k)}
<div class="in"><div class="wrap"><h3>{n}</h3><p>{t}</p>{button('Take off here', app(fly='free', place=k))}</div></div></article>''' for k, n, t, h, d in PLACES)
    picks = ''.join(f'<button type="button" aria-pressed="{str(not i).lower()}">{n}</button>' for i, (_, n, *_) in enumerate(PLACES))
    return f'''<section class="places" id="places" data-tone="dark" aria-labelledby="places-h">
<div class="pin">
<div class="wrap head"><h2 id="places-h">Three places to fly</h2></div>
{items}
<div class="picks" role="group" aria-label="Show a place">{picks}</div>
<p class="wrap cap">Recorded in the simulator.</p>
</div>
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
    return f'''<section class="log dark" id="lessons" data-tone="dark" data-h="5" data-d="25" aria-labelledby="log-h">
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
    return f'''<section class="rc" id="remote" data-h="0" data-d="0" aria-labelledby="rc-h">
<div class="wrap">
<h2 id="rc-h">Know the remote before you hold one</h2>
<div class="grid"><div class="part-list">{parts}</div><div class="shot"{screen}{clip('remote')}>{picture('remote', '(min-width: 1500px) 1000px, (min-width: 900px) 68vw, 100vw')}</div></div>
<div class="also"><h3>Keyboard, gamepad, touch or your own remote</h3><div><p>Keys and mouse work at once. So do Xbox and PlayStation gamepads, and two touch sticks on a phone or tablet. An RC transmitter with a USB joystick mode works after you pick its axes.</p>{own}</div></div>
</div>
</section>'''


def speeds():
    runs = ''.join(f'<div class="run"><h3>{n}</h3><div class="track"><div class="leg" style="--go:{v / 21 * 100:.1f}%"><i></i><div class="craft">{picture("drone-top", "56px")}</div></div></div><span class="mono">{v} m/s</span></div>' for n, v in SPEEDS)
    table = ''.join(f'<tr><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>' for a, b, c in TRUTH)
    return f'''<section class="fast dark" id="specs" data-tone="dark" data-h="5" data-d="21" aria-labelledby="fast-h">
<div class="wrap">
<h2 id="fast-h">Three speeds. Start with the slow one.</h2>
<div class="runs">{runs}</div>
<p class="runs-note">How far each mode takes you in one second.</p>
<p class="sport">In the simulator, braking from top speed in Sport takes about 30 m. Obstacle sensing is off in this mode.</p>
<div class="truth"><h2>How the simulation compares</h2>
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
    return f'''<section class="ask" data-h="0" data-d="0" aria-labelledby="ask-h"><div class="wrap">
<h2 id="ask-h">Questions</h2>
{qa(QUESTIONS)}
<div class="take"><h2>Take it offline</h2><p>The whole simulator is one file of about {offline_size()}. Save it, open it in your browser, and fly without internet.</p>{download('Download it')}</div>
</div></section>'''


def land():
    return f'''<section class="land dark" data-tone="dark" data-h="0" data-d="0" data-land aria-labelledby="land-h">
<div class="back">{picture('landing')}</div><div class="craft">{picture('landing-drone')}</div>
<div class="wrap"><h2 id="land-h">Ready for takeoff?</h2><p class="lede">No account, no download, no repair bill.</p><div class="acts">{button('Start flying', app(fly='coach'))}</div></div>
</section>'''


@page('', 'Free Mavic 3 Drone Simulator Online, No Download',
      f'Fly a DJI Mavic 3 in your browser before you fly the real one. {COUNT} guided lessons, a 3D RC-N1 remote and three places. Free, unofficial, no sign-up.',
      order=0, updated='2026-12-26',
      schema=lambda p: [{'@context': LD, '@type': 'WebSite', 'name': NAME, 'url': SITE}, app_ld(COUNT)],
      head=lambda p: preload('hero-day', tall='hero-day-tall') + '\n')
def home(p):
    bar = flight_bar(p, [('preflight', 'Preflight'), ('sticks', 'Sticks'), ('places', 'Places'), ('lessons', 'Lessons'), ('remote', 'Remote'), ('specs', 'Specs')], readout=True)
    # The style sheet follows the first screen on purpose: the hero is drawn from the styles in <head> and never waits for it.
    return (f'<style>:root{{{SKY}}}</style>{hero()}\n{sheet_link()}\n{bar}\n' + '\n'.join(s() for s in (say, preflight, sticks, places, lessons, remote, speeds, guides, ask, land))
            + f'\n<script src="{script("home.js")}" defer></script>')
