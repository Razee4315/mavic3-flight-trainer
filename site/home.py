# Home page for the hosted simulator.
import json, re
from pages import page, listed, BASE, SITE, NAME, DOCS
from layout import app, button, link, key, flight_bar, rows, qa, esc, script, sheet_link, app_ld, LD, ICON
from media import picture, preload, clip, SHOTS, url, has
from facts import LESSONS, COUNT, PLACES, DRAWN
import lesson_maps

STEPS = [
    ('Folded', 'Find the camera at the nose of the drone.'),
    ('Front arms', 'Swing the front pair out to the sides.'),
    ('Rear arms', 'Rotate the rear pair down and out.'),
    ('Pilot’s view', 'With the tail facing you, left stays left.'),
]
MOVES = [('thr', 'Climb', 'Drag the left stick up', 'W'), ('yaw', 'Turn', 'Drag the left stick right', 'D'),
         ('pit', 'Forward', 'Drag the right stick up', 'up'), ('rol', 'Slide', 'Drag the right stick right', 'right')]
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
    ('Do I need an account?', 'No. You can start flying right away. Your lesson progress stays in this browser.'),
    ('Is it an FPV simulator?', 'No. It behaves like a GPS camera drone: let go of the sticks and it stops and hovers.'),
    ('Will it make me ready for a real flight?', "The lessons help you practise the controls. Before flying outdoors, read the manual and check local flight rules."),
]


def hero():
    return f'''<section class="hero">
<img class="alpine" src="{url('alpine', ext='webp')}" width="1672" height="941" alt="" fetchpriority="high">
<div class="wrap">
<div class="intro-copy">
<h1>Learn to fly<br>the Mavic 3</h1>
<p class="lede">A free drone simulator with {COUNT} guided lessons. Fly in your browser with a keyboard, touchscreen or controller.</p>
<p class="need-js">The simulator runs with JavaScript. You can read the lessons and guides with it turned off.</p>
<div class="acts"><a class="btn" href="{app()}">{ICON["play"]}Start flying</a><a class="browse" href="{BASE}lessons/">View lessons{ICON["chev"]}</a></div>
</div>
<div class="hero-plane"><img src="{url('airframe', ext='webp')}" alt="Mavic 3 with its arms extended and twin cameras facing forward" width="1896" height="712" fetchpriority="high"></div>
<div class="hero-end">
<a class="explore" href="#preflight">{ICON["down"]}<span>Explore the trainer</span></a>
</div>
</div>
</section>'''


def inside():
    detail = "I wanted to learn how to fly a drone, so I built this simulator to practise."
    if has('assembly', ext='mp4'):
        detail += ' <span class="interactive-only">Drag the slider to see how the arms, motors and camera fit together.</span>'
        data = ' '.join(f'data-frame-{i}="{url(f"assembly-{n:03d}", ext="webp")}"' for i, n in enumerate((0, 24, 48, 72)))
        view = f'''<div class="build-view" data-src="{url('assembly', ext='mp4')}" {data}>
<div class="build-film"><img width="1440" height="960" loading="lazy" decoding="async" src="{url('assembly-072', ext='webp')}" alt="The 3D model with its propellers, motors, arms and camera separated from the body"></div>
<div class="build-controls" hidden><button type="button" class="build-play" aria-label="Play assembly animation">{ICON['play']}{ICON['pause']}</button>
<label><span>Assembled</span><input type="range" min="0" max="72" value="72" step="1" aria-label="Separate the drone parts"><span>Exploded</span></label></div>
</div>'''
    else:
        view = f'<div class="build-view">{picture("made-drone-apart", "(min-width: 900px) 56vw, 94vw")}</div>'
    return f'''<section class="inside dark" id="inside" data-tone="dark" aria-labelledby="inside-h">
<div class="wrap">
<div class="build-text"><h2 id="inside-h">How we made it</h2>
<p>{detail}</p>
{link('how-it-was-made/', 'Read the build story' + ICON['right'], 'story-link')}</div>
{view}
</div></section>'''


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
    def pad(side, name, what, keys):
        compass = ''.join(f'<span class="bearing {direction}" aria-hidden="true">{ICON["chev"]}{key(k)}</span>'
                          for direction, k in zip(('up', 'right', 'down', 'left'), keys))
        return f'''<div class="thumb">
<div class="stick" data-pad="{side}" data-label="{name}. {what}.">{compass}<i></i></div>
<strong>{name}</strong><span>{what}</span></div>'''

    picks = ''.join(f'<button type="button" aria-pressed="{str(i == 0).lower()}" data-m="{m}">{label}</button>'
                    for i, (m, label, _, _) in enumerate(MOVES))
    cues = ''.join(f'<span data-cue="{m}"{" hidden" if i else ""}>{hint}<span class="key-help"> or hold {key(k)}</span></span>'
                   for i, (m, _, hint, k) in enumerate(MOVES))
    return f'''<section class="sticks" id="sticks" aria-labelledby="sticks-h">
<img class="stick-sky" loading="lazy" src="{url('alpine', ext='webp')}" width="1672" height="941" alt="">
<div class="wrap">
<h2 id="sticks-h">How the sticks work</h2>
<div class="stick-demo">
<div class="flight-picks" role="group" aria-label="Watch a move" hidden>{picks}</div>
<p class="stick-tip" role="status" aria-atomic="true" hidden>{cues}<span class="reply" hidden></span></p>
<div class="deck">
<div class="stage"{model()}>{picture('sticks-poster', '(min-width: 1500px) 1600px, (max-width: 640px) 170vw, 100vw')}</div>
{pad('L', 'Left stick', 'Climb, descend and turn', 'WDSA')}
{pad('R', 'Right stick', 'Move forward, back and sideways', ('up', 'right', 'down', 'left'))}
</div></div>
<p class="foot-link"><button class="try-btn btn" type="button" hidden>{ICON['play']}Show me</button>
<button class="reset-demo" type="button" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9a8 8 0 1 1 .5 7M4 3v6h6"/></svg>Reset</button>
{button('Meet the remote' + ICON['chev'], app(lesson=1), 'browse')}</p>
<p class="stick-map">Use {key('W', 'S')} to climb and descend, {key('A', 'D')} to turn and the arrow keys to fly across the field.</p>
</div>
</section>'''


def places():
    items = ''.join(f'''<article class="place" id="{k}">{picture('place-' + k)}
<div class="in wrap"><h3>{n}</h3><p>{t}</p>{button(ICON['play'] + 'Fly here', app(fly='free', place=k))}</div></article>''' for k, n, t in PLACES)
    picks = ''.join(f'<button type="button" aria-controls="{k}" aria-pressed="{str(not i).lower()}">{n}</button>' for i, (k, n, _) in enumerate(PLACES))
    return f'''<section class="places" id="places" data-tone="dark" aria-labelledby="places-h">
<h2 class="sr" id="places-h">Choose a flying location</h2>
<div class="picks wrap" role="group" aria-label="Show a place">{picks}</div>
{items}
</section>'''


def lessons():
    n, groups, filters = 0, '', ''
    show = {'Basics': 4, 'Orientation': 8, 'Advanced': 9, 'City': 14}   # the map a phone shows above each group
    for name, _, ls in LESSONS:
        filters += f'<button type="button" aria-pressed="{str(n == 0).lower()}" aria-controls="unit-{name.lower()}">{name}</button>'
        items, start = '', n + 1
        for *_, title, line in ls:
            n += 1
            items += f'<li data-n="{n}" data-id="{DRAWN[n - 1]}"><a href="{app(lesson=n)}"><span class="n mono">{n:02}</span><span class="t">{esc(title)}</span> <span class="w">{esc(line)}</span>{ICON["chev"]}</a></li>'
        k = show[name]; m = lesson_maps.MAPS[k]
        groups += (f'<div class="part" id="unit-{name.lower()}" data-route="{k}"><h3>{name}</h3><div><figure class="map gmap"><div>{picture("map-" + m["base"], "180px")}{lesson_maps.svg(k, "on")}</div><figcaption><b>Lesson {k}</b>{m["caption"]}</figcaption></figure>'
                   f'<ol start="{start}">{items}</ol></div></div>')
    sheets = ''.join(f'<picture class="sheet{" on" if b == "field" else ""}" data-base="{b}">{re.sub(r"^<picture>|</picture>$", "", picture("map-" + b, "(min-width: 1500px) 540px, 38vw", alt=""))}</picture>' for b in lesson_maps.BASES)
    routes = ''.join(lesson_maps.svg(k, 'on sheet' if k == 4 else 'sheet').replace('<svg ', f'<svg data-base="{m["base"]}" data-says="{esc(m["caption"])}" ') for k, m in lesson_maps.MAPS.items())
    return f'''<section class="log dark" id="lessons" data-tone="dark" aria-labelledby="log-h">
<div class="wrap">
<h2 id="log-h">{COUNT} guided lessons</h2>
<div class="grid">
<div class="syllabus"><div class="units" role="group" aria-label="Choose a lesson group" hidden>{filters}</div>
<div class="book">{groups}</div>
<div class="lesson-links">{link('lessons/', 'View the full course' + ICON['chev'], 'browse')}</div></div>
<div class="side"><figure class="map"><div class="plate">{sheets}{routes}</div><figcaption>{lesson_maps.MAPS[4]["caption"]}</figcaption></figure></div>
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
<h2 id="rc-h">Explore the RC-N1</h2>
<div class="grid"><div class="part-list">{parts}</div><div class="shot"{screen}{clip('remote')}>{picture('remote', '(min-width: 1500px) 1000px, (min-width: 900px) 68vw, 100vw')}</div></div>
<div class="also"><h3>Have a controller?</h3><div><p>Connect an Xbox or PlayStation gamepad, or map the sticks on a transmitter that supports USB joystick mode.</p>{own}</div></div>
</div>
</section>'''


def speeds():
    runs = ''.join(f'<div class="run"><h3>{n}</h3><div class="track"><div class="leg" style="--go:{v / 21 * 100:.1f}%"><i></i><div class="craft">{picture("drone-top", "56px")}</div></div></div><span class="mono">{v} m/s</span></div>' for n, v in SPEEDS)
    table = ''.join(f'<tr><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>' for a, b, c in TRUTH)
    return f'''<section class="fast" id="specs" aria-labelledby="fast-h">
<div class="wrap">
<div class="speed-layout"><div><h2 id="fast-h">Flight modes</h2>
<p class="sport">Start in Cine for slow, precise turns. Sport needs about 30 m to stop at full speed in the trainer, and obstacle sensing switches off.</p>
{link('guides/mavic-3-flight-modes/', 'Compare flight modes' + ICON['chev'], 'browse')}</div>
<div><div class="runs">{runs}</div><p class="runs-note">Distance in one second at full speed.</p></div></div>
<details class="truth"><summary><span>How the trainer compares with a real Mavic 3</span></summary>
<table class="facts"><thead><tr><th scope="col"><span class="sr">Figure</span></th><th scope="col">Real Mavic 3</th><th scope="col">In the trainer</th></tr></thead><tbody>{table}</tbody></table>
<div class="limits"><p><b>Outdoor flights</b> involve local rules, unpredictable weather and obstacles that the simulator cannot reproduce.</p><p>The <a href="https://www.dji.com/mavic-3/downloads">manufacturer’s flight times</a> reflect test conditions. The trainer simplifies wind and battery use and has no airspace restrictions. {link('features/', 'All features')}</p></div>
</details>
</div>
</section>'''


def guides():
    from layout import reading_list
    chosen = ['first-drone-flight', 'drone-maneuvers', 'cinematic-drone-moves']
    index = {g.slug.strip('/').split('/')[-1]: g for g in listed('guides')}
    pick = [index[name] for name in chosen if name in index]
    return f'''<section class="next" aria-labelledby="next-h"><div class="wrap">
<div class="reading-head"><h2 id="next-h">Flight guides</h2>{link('guides/', 'All guides' + ICON['chev'], 'browse')}</div>
{reading_list(pick)}
</div></section>''' if pick else ''


def ask():
    return f'''<section class="ask" aria-labelledby="ask-h"><div class="wrap">
<div><h2 id="ask-h">Common questions</h2>{link('faq/', 'All questions' + ICON['chev'], 'browse')}</div>
{qa(QUESTIONS)}
</div></section>'''


def land():
    return f'''<section class="land dark" data-tone="dark" aria-labelledby="land-h">
<div class="back">{picture('landing')}</div><div class="craft">{picture('landing-drone')}</div>
<div class="wrap"><h2 id="land-h">Ready for takeoff?</h2><div class="acts">{button(ICON['play'] + 'Start guided flight', app(fly='coach'))}</div></div>
</section>'''


@page('', 'Free Mavic 3 Drone Simulator Online, No Download',
      f'Fly a DJI Mavic 3 in your browser before you fly the real one. {COUNT} guided lessons, a 3D RC-N1 remote and three places. Free, unofficial, no sign-up.',
      order=0, updated='2026-12-26',
      schema=lambda p: [{'@context': LD, '@type': 'WebSite', 'name': NAME, 'url': SITE}, app_ld(COUNT)],
      head=lambda p: f'<link rel="preload" href="{url("airframe", ext="webp")}" as="image" fetchpriority="high">\n')
def home(p):
    bar = flight_bar(p, [('preflight', 'Preflight'), ('inside', 'How we made it'), ('sticks', 'Sticks'), ('remote', 'Remote'), ('places', 'Places'), ('lessons', 'Lessons'), ('specs', 'Modes')])
    # The style sheet follows the first screen on purpose: the hero is drawn from the styles in <head> and never waits for it.
    # End the sticky navigation before the full-width invitation to fly.
    chapters = '\n'.join(s() for s in (preflight, inside, sticks, remote, places, lessons, speeds, guides, ask))
    return (f'{hero()}\n{sheet_link()}\n<div class="chapters">{bar}\n{chapters}</div>\n{land()}'
            + f'\n<script src="{script("home.js")}" defer></script>')
