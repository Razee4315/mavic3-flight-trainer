# Drawings and demos for the flying guides. The pages are in flight_guides.py, first_flight.py and cinematic.py.
# Everything here is a finished picture without a script; docs/assets/guide-demos.js brings it to life.
import json, math, re
import guide_shots, maneuvers
from maneuvers import GROUND, SIDE, pad, flight
from layout import script, app, esc, practise, link, table
from media import picture, url, clip
from pages import BASE, HERE


def frame(body, demos=True):
    """Styles for the drawings before the page, their script after it."""
    return f'<link rel="stylesheet" href="{script("guide-demos.css")}">\n{body}' + (f'\n<script type="module" src="{script("guide-demos.js")}"></script>' if demos else '')


def side(width='430px'): return picture('drone-side', width)
def top(): return picture('drone-top', '56px')


def slider(name, low, high, value, unit, step=1):
    return f'<label class="g-range"><span>{name}</span><output>{value}{unit}</output><input aria-label="{name}" type="range" min="{low}" max="{high}" step="{step}" value="{value}"></label>'


# ---------------------------------------------------------------- flight modes
MODES = [('c', 'C', 'Cine', 5, 1, 1, 25, True), ('n', 'N', 'Normal', 15, 6, 6, 30, True), ('s', 'S', 'Sport', 21, 8, 6, 35, False)]
def kmh(v): return f'{v * 3.6:.0f} km/h'
def mph(v): return f'{v * 2.23694:.0f} mph'


def mode_switch():
    """The three-way switch. Pure HTML and CSS: radio buttons change the lean, the figures and the sensing."""
    keys = ''.join(f'<label><input type="radio" name="flight-mode" aria-label="{name}" value="{k}"{" checked" if k == "n" else ""}><span>{name}</span></label>' for k, _, name, *_ in MODES)
    air = ''.join(f'<i style="top:{y}%;animation-delay:{-d}s"></i>' for y, d in ((14, .1), (27, .55), (41, .3), (63, .8), (78, .2), (90, .62)))
    reads = ''.join(f'<dl class="g-read g-{k}">' + ''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a, b in (('Top speed', f'{v} m/s'), ('Climb', f'{up} m/s'), ('Descent', f'{down} m/s'), ('Lean', f'{tilt}°'), ('Sees obstacles', 'Yes' if sees else 'No'))) + '</dl>'
                    for k, _, _, v, up, down, tilt, sees in MODES)
    return (f'<div class="g-demo g-modes"><fieldset class="g-switch"><legend class="sr">Flight mode</legend>{keys}</fieldset>'
            f'<div class="g-lean"><svg viewBox="0 0 800 300" preserveAspectRatio="none" aria-hidden="true"><path class="g-sight" d="M575 88a190 190 0 0 1 0 124M640 58a285 285 0 0 1 0 184M705 28a380 380 0 0 1 0 244M225 88a190 190 0 0 0 0 124M160 58a285 285 0 0 0 0 184M95 28a380 380 0 0 0 0 244"/></svg><div class="g-air">{air}</div>{side()}</div>{reads}</div>')


# Measured in the simulator (game/site-shots/measure_stops.py): full speed, no wind, both sticks let go. Distance every tenth of a second.
STOPS = {
    'C': (5, 1.5, [.49, .96, 1.38, 1.75, 2.07, 2.34, 2.57, 2.75, 2.89, 2.98, 3.04, 3.09, 3.11, 3.13, 3.15]),
    'N': (15, 2.5, [1.49, 2.92, 4.27, 5.54, 6.74, 7.86, 8.91, 9.89, 10.8, 11.64, 12.42, 13.13, 13.78, 14.37, 14.89, 15.35, 15.75, 16.09, 16.38, 16.6, 16.77, 16.88, 16.94, 16.98, 17]),
    'S': (21, 3, [2.09, 4.11, 6.03, 7.85, 9.58, 11.21, 12.76, 14.22, 15.6, 16.9, 18.13, 19.29, 20.37, 21.39, 22.33, 23.2, 24, 24.73, 25.39, 25.97, 26.48, 26.91, 27.28, 27.57, 27.79, 27.95, 28.04, 28.09, 28.12, 28.14]),
}


def stopping():
    lanes = ''.join(f'<div class="g-lane" data-m="{k}" style="--d:{path[-1]:.1f}"><b>{name}</b><div class="g-way"><i></i>{top()}<span class="mono">{path[-1]:.0f} m, {t} s</span></div></div>'
                    for (k, (v, t, path)), name in zip(STOPS.items(), ('Cine', 'Normal', 'Sport')))
    rule = ''.join(f'<span class="mono" style="left:{(8 + m) / 42 * 100:.2f}%">{m}{" m" if m == 30 else ""}</span>' for m in (0, 10, 20, 30))
    data = json.dumps({k: [v, path] for k, (v, _, path) in STOPS.items()}, separators=(',', ':'))
    return (f"<div class=\"g-demo g-stop\" data-demo=\"stop\" data-traces='{data}'>{lanes}<div class=\"g-rule\" aria-hidden=\"true\">{rule}</div>"
            f'<div class="g-row"><button type="button" class="g-btn g-live">Fly in and let go</button><p>Sticks released at the dashed line, in real time. Measured in the simulator, full speed, no wind.</p></div></div>')


# ---------------------------------------------------------------- ATTI
def ring():
    blow = ''.join(f'<i style="left:{x}%;top:{y}%;animation-delay:{-d}s"></i>' for x, y, d in ((6, 22, 0), (30, 12, .7), (58, 20, .25), (80, 40, 1), (16, 52, 1.2), (42, 70, .5), (70, 78, .9), (8, 84, .35), (88, 88, .1)))
    return f'''<div class="g-demo g-ring" data-demo="ring">
<div class="g-sky"><div class="g-blow" aria-hidden="true">{blow}</div><span class="g-arrow"><svg viewBox="0 0 32 22" aria-hidden="true"><path d="M2 6h28m-8-5 8 5-8 5" transform="rotate(20 2 6)"/></svg> Wind 7 m/s<span class="sr">, down and to the right</span></span>
<div class="g-ringmark"><svg viewBox="0 0 104 104" aria-hidden="true"><circle cx="52" cy="52" r="50" pathLength="10" stroke-dasharray="10" stroke-dashoffset="10"/></svg></div>
<svg class="g-drift" viewBox="-18 -13.5 36 27" aria-hidden="true"><polyline points="0,0"/></svg>
<span class="g-scale" aria-hidden="true">6 m</span>{picture('drone-top', '120px')}</div>
<div class="g-side g-live"><div class="g-stick" tabindex="0" role="application" aria-label="Right stick. Drag it, or use the arrow keys."><i></i></div>
<div><button type="button" class="g-btn">Start</button><label class="g-check"><input type="checkbox"> Satellites on</label><dl class="g-count"><div><dt>In the ring</dt><dd>0.0 s</dd></div><div><dt>Best</dt><dd>0.0 s</dd></div></dl></div></div>
<p class="g-say" role="status"><b>Stay inside the ring for ten seconds.</b> You are above the drone, looking down. Drag the stick or use the arrow keys.</p>
</div>'''


LAMPS = [  # colour, second colour, pattern, words for the pattern, meaning. Page 15 of the Mavic 3 manual v2.3
    ('#27c94f', '', 'g-slow', 'Slow green', 'Satellites in use. Position hold works.'),
    ('#27c94f', '', 'g-two', 'Double green', 'No satellites, but the cameras hold the position.'),
    ('#f5c400', '', 'g-slow', 'Slow yellow', 'Neither satellites nor cameras. This is ATTI mode.'),
    ('#f5c400', '', 'g-fast', 'Fast yellow', 'The remote has lost contact with the drone.'),
    ('#e5322d', '', 'g-slow', 'Slow red', 'Low battery.'), ('#e5322d', '', 'g-fast', 'Fast red', 'Critically low battery.'), ('#e5322d', '', '', 'Solid red', 'Critical error. Do not fly.'),
    ('#e5322d', '#f5c400', 'g-swap', 'Red and yellow in turn', 'The compass needs calibrating.'),
]


# ---------------------------------------------------------------- Return to Home
def way_home():
    """First picture: 100 m away at 24 m, return height 60 m. guide-demos.js redraws it at the size of the screen."""
    X = lambda m: 34 + m * 700 / 125; Y = lambda m: 340 - m * 300 / 80
    tree = lambda x, h: f'<path class="g-thing" d="M{X(x):.0f} {Y(h):.0f}L{X(x + 2.6):.0f} {Y(1.5):.0f}H{X(x - 2.6):.0f}Z"/>'
    w = 92; h = w * 380 / 900
    pic = f'''<svg viewBox="0 0 768 370" role="img" aria-label="Side view: the drone climbs to its return height, flies level above the trees and the church, and lands at home">
<path class="g-level" d="M{X(0):.0f} {Y(60):.0f}H{X(125):.0f}"/><text x="{X(125):.0f}" y="{Y(60) - 8:.0f}" text-anchor="end">Return height 60 m</text>{tree(26.6, 14)}{tree(33.4, 15)}{tree(30, 17)}
<path class="g-thing" d="M{X(76):.0f} {Y(41):.0f}L{X(79.2):.0f} {Y(26):.0f}V{Y(12):.0f}H{X(92):.0f}V{Y(0):.0f}H{X(72.8):.0f}V{Y(26):.0f}Z"/><path class="g-ground" d="M0 {Y(0):.0f}H768"/><path class="g-homepad" d="M{X(-3):.0f} {Y(0):.0f}H{X(3):.0f}"/><text x="{X(0):.0f}" y="364" text-anchor="middle">Home</text>
<path class="g-route" d="M{X(100):.0f} {Y(24):.0f}V{Y(60):.0f}H{X(0):.0f}V{Y(0):.0f}"/><image href="{url('drone-side', 300, 'webp')}" width="{w}" height="{h:.0f}" x="{-w / 2:.0f}" y="{-h * .62:.0f}" transform="translate({X(100):.0f} {Y(24):.0f}) scale(-1 1)"/></svg>'''
    return (f'<div class="g-demo g-home" data-demo="home">{pic}<p class="g-say" role="status"><b>100 m away: it climbs to 60 m, then flies home.</b> It clears the tallest thing on the way by 19 m.</p>'
            f'<div class="g-ranges g-live">{slider("Distance from home", 2, 120, 100, " m")}{slider("Starting height", 3, 100, 24, " m")}{slider("Return height", 20, 120, 60, " m", 5)}</div><button type="button" class="g-btn g-live">Send it home</button></div>')


# ---------------------------------------------------------------- the first ten minutes
PLAN = [  # minutes, name, height in metres over the two minutes as (minute, height) points
    ('0 to 2', 'Hover', [(0, 0), (.25, 1.2), (.5, 1.2), (.7, 3), (2, 3)]), ('2 to 4', 'Up and down', [(2.2, 3), (2.7, 10), (3, 10), (3.5, 3), (4, 3)]),
    ('4 to 6', 'Turn', [(4.2, 5), (6, 5)]), ('6 to 8', 'Four directions', [(6.2, 4), (8, 4)]), ('8 to 10', 'Land, twice', [(8.7, 0), (8.9, 0), (9.1, 3), (9.4, 3), (9.9, 0), (10, 0)]),
]


def hill():
    pts = [p for *_, l in PLAN for p in l]; X = lambda t: t * 100; Y = lambda h: 178 - h * 14
    line = 'L'.join(f'{X(t):.0f} {Y(h):.0f}' for t, h in pts)
    cuts = ''.join(f'<path class="g-cut" d="M{x} 0V178"/>' for x in (200, 400, 600, 800))
    marks = ''.join(f'<span aria-hidden="true" style="left:{t * 10}%;top:{Y(h) / 184 * 100:.1f}%">{h} m</span>' for t, h in ((1.35, 3), (2.85, 10), (5.1, 5), (7.1, 4)))
    names = ''.join(f'<li><b>{n}</b>Minutes {m}</li>' for m, n, _ in PLAN)
    axis = ''.join(f'<span>{m}</span>' for m in (0, 2, 4, 6, 8, '10 min'))
    return (f'<div class="g-plan"><div class="g-peak"><svg class="g-hill" viewBox="0 0 1000 184" preserveAspectRatio="none" role="img" aria-label="Height over ten minutes: hover at 3 m, climb to 10 m and back, turn at 5 m, fly at 4 m, land twice"><path class="g-fill" d="M0 178L{line}V178Z"/>{cuts}<path class="g-line" d="M{line}"/><path class="g-base" d="M0 178H1000"/></svg>{marks}</div><div class="g-minutes" aria-hidden="true">{axis}</div>'
            f'<ol class="g-steps">{names}</ol></div>')


def stack(head, rows, note=''):
    """A table that turns into short labelled lists on a phone."""
    n = len(head) - 1; count = iter(range(10 ** 6))
    named = re.sub(r'<td>', lambda m: f'<td data-h="{esc(head[1 + next(count) % n])}">', table(head, rows, note))
    return f'<div class="g-stack">{named}</div>'


def ticks(items): return '<ul class="g-ticks">' + ''.join(f'<li><label><input type="checkbox"><span>{t}</span></label></li>' for t in items) + '</ul>'
MORE_ART = {  # in the style of maneuvers.py
    'hold': GROUND + pad(80) + '<path class="mv-c" d="M62 30h36M62 62h36"/>' + flight('M80 76V46', 9, SIDE, times='0;.14;.94;1', points='0;1;1;0'),
    'updown': GROUND + pad(80) + '<path class="mv-c" d="M54 60h52M54 18h52"/>' + flight('M80 60V18', 7, SIDE, times='0;.08;.38;.54;.86;1', points='0;0;1;1;0;0'),
    'land': GROUND + pad(80) + flight('M80 36V76', 8, SIDE, times='0;.3;.42;.56;.62;.9;1', points='0;1;1;0;0;1;1'),
}
def drawing(name): return f'<svg class="mv" viewBox="0 0 160 96" fill="none" aria-hidden="true">{MORE_ART[name]}</svg>' if name in MORE_ART else maneuvers.svg(name)
PAUSE_ART = '<div class="g-allpause"></div>'


def paper(file, name, text, thumb):
    """A printable sheet that sits next to the page. site/print/make_pdfs.py makes the PDF and its thumbnail."""
    from pages import DOCS
    if not (DOCS / file).is_file(): raise ValueError(f'Missing {file}. Run site/print/make_pdfs.py')
    size = (DOCS / file).stat().st_size / 1e3
    return (f'<div class="g-paper"><div><h3>{name}</h3><p>{text}</p><a class="more" href="{BASE}{file}">Open the PDF ({size:.0f} kB, one page)</a></div>'
            f'<a href="{BASE}{file}" tabindex="-1" aria-hidden="true"><img src="{BASE}{thumb}" alt="" width="264" height="351" loading="lazy" decoding="async"></a></div>')


# ---------------------------------------------------------------- camera moves, drawn from the flights themselves
# Rows of moves_flown.json, five a second: x, height, z, heading, camera tilt, sticks (turn, climb, right, forward), subject x and z. Metres and degrees.
_file = HERE / 'moves_flown.json'
FLOWN = json.loads(_file.read_text(encoding='utf-8')) if _file.is_file() else {}
LENGTH = 6.6   # seconds of each flight


def facts(name):
    r = FLOWN[name]; n = len(r) - 1; T = n * .2
    ground = sum(math.hypot(r[i + 1][0] - r[i][0], r[i + 1][2] - r[i][2]) for i in range(n)) / T
    return {'speed': ground, 'climb': (r[-1][1] - r[0][1]) / T, 'from': r[0][1], 'to': r[-1][1], 'tilt0': r[0][4], 'tilt1': r[-1][4], 'wheel': (r[-1][4] - r[0][4]) / T,
            'sticks': [sum(a[i] for a in r) / len(r) for i in (5, 6, 7, 8)], 'turn': (r[-1][3] - r[0][3] + 180) % 360 - 180, 'yaw': abs(((r[-1][3] - r[0][3] + 180) % 360 - 180) / T),
            'radius': sum(math.hypot(a[0] - a[9], a[2] - a[10]) for a in r) / len(r)}


THINGS = {  # what stands in the picture, seen from the side: outlines in metres from the subject's own spot
    'church': [(-4, 0), (-4, 27), (0, 41), (4, 27), (4, 13), (27, 13), (27, 0)], 'tower': [(-1, 0), (-1, 14), (-4.3, 14), (-4.3, 20), (0, 22.6), (4.3, 20), (4.3, 14), (1, 14), (1, 0)],
    'person': [(-.3, 0), (-.3, 1.8), (.3, 1.8), (.3, 0)],
}


def flown(name, view, thing='', turn=0):
    """Where the drone went. view 'side': distance and height. view 'above': a map, turned by `turn` degrees."""
    r = FLOWN[name]; W, H = 320, 190
    if view == 'side':
        dx, dz = r[-1][0] - r[0][0], r[-1][2] - r[0][2]; far = math.hypot(dx, dz)
        ux, uz = (dx / far, dz / far) if far > 1 else (1, 0); sign = -1 if name == 'pull' else 1   # the drone always looks to the right
        pts = [(sign * ((a[0] - r[0][0]) * ux + (a[2] - r[0][2]) * uz), a[1]) for a in r]
        at = sign * ((r[0][9] - r[0][0]) * ux + (r[0][10] - r[0][2]) * uz) if thing in THINGS else None
        extra = [(at + x, y) for x, y in THINGS[thing]] if at is not None else []
        xs, ys = [p[0] for p in pts + extra], [p[1] for p in pts + extra] + [0]
    else:
        a0 = math.radians(turn); rot = lambda x, z: (x * math.cos(a0) - z * math.sin(a0), x * math.sin(a0) + z * math.cos(a0))
        pts = [rot(a[0], a[2]) for a in r]; subject = [rot(a[9], a[10]) for a in r]; half = 5 if thing == 'tower' else 3
        xs = [p[0] for p in pts + subject]; ys = [p[1] for p in pts + subject]; xs += [min(xs) - half, max(xs) + half]; ys += [min(ys) - half, max(ys) + half]
    k = min((W - 70) / max(max(xs) - min(xs), 6), (H - (58 if view == 'side' else 60)) / max(max(ys) - min(ys), 6)); cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
    X = lambda x: W / 2 + (x - cx) * k; Y = (lambda y: H - 24 - y * k) if view == 'side' else (lambda y: H / 2 + (y - cy) * k)
    P = [(round(X(x), 1), round(Y(y), 1)) for x, y in pts]; timing = f'dur="{LENGTH}s" repeatCount="indefinite"'
    join = lambda l: ';'.join(f'{a:g},{b:g}' for a, b in l)
    move = f'<animateTransform attributeName="transform" type="translate" values="{join(P)}" {timing}/>'
    out = ''
    if view == 'side':
        out += f'<path class="g-flat" d="M0 {Y(0):.1f}H{W}"/>'
        if extra: out += '<path class="g-body" d="M' + 'L'.join(f'{X(x):.1f} {Y(y):.1f}' for x, y in extra) + 'Z"/>'
        turns = [-a[4] for a in r]; glyph, reach = f'<g transform="scale(1.5)">{maneuvers.SIDE}</g>', 84
    else:
        S = [(round(X(x), 1), round(Y(y), 1)) for x, y in subject]
        if thing == 'tower': out += f'<circle class="g-body" cx="{S[0][0]}" cy="{S[0][1]}" r="{4.3 * k:.1f}"/>'
        if thing == 'car': out += f'<g><path class="g-body" d="M{-2.2 * k:.1f} {-1 * k:.1f}h{4.4 * k:.1f}v{2 * k:.1f}h{-4.4 * k:.1f}z"/><animateTransform attributeName="transform" type="translate" values="{join(S)}" {timing}/></g>'
        turns = [a[3] + turn - 90 for a in r]
        for i in range(1, len(turns)):   # no jump from 359 to 0
            while turns[i] - turns[i - 1] > 180: turns[i] -= 360
            while turns[i] - turns[i - 1] < -180: turns[i] += 360
        glyph, reach = f'<g transform="rotate(90) scale(1.35)">{maneuvers.TOP}</g>', 56
    spin = f'<animateTransform attributeName="transform" type="rotate" values="{";".join(f"{t:.4g}" for t in turns)}" {timing}/>'
    out += '<path class="g-path" d="M' + 'L'.join(f'{a:g} {b:g}' for a, b in P) + '"/>'
    cone = f'<g><path class="g-eye" d="M0 0L{reach} {-reach * .42:.0f}V{reach * .42:.0f}Z"/>{"" if view == "side" else glyph}{spin}</g>'
    out += f'<g>{cone}{glyph if view == "side" else ""}{move}</g>'
    out += f'<text x="8" y="15">{"From the side" if view == "side" else "From above"}</text>'
    return f'<svg class="g-map" viewBox="0 0 {W} {H}" fill="none" aria-hidden="true">{out}</svg>'


def two_sticks(turn, up, right, ahead):
    def one(x, a, b, name):
        m = math.hypot(a, b); a, b = (a / m, b / m) if m > 1 else (a, b)
        push = f'<line class="g-push" x1="{x}" y1="38" x2="{x + a * 24:.1f}" y2="{38 - b * 24:.1f}"/>' if m > .02 else ''
        return f'<circle cx="{x}" cy="38" r="34"/><line x1="{x - 34}" y1="38" x2="{x + 34}" y2="38"/><line x1="{x}" y1="4" x2="{x}" y2="72"/>{push}<circle class="g-knob" cx="{x + a * 24:.1f}" cy="{38 - b * 24:.1f}" r="9"/>'
    return f'<svg class="g-two-sticks" viewBox="0 0 192 98" aria-hidden="true">{one(40, turn, up, "Left")}{one(152, right, ahead, "Right")}<text x="40" y="93">Left</text><text x="152" y="93">Right</text></svg>'


def shot(name, title, view, thing, rows, turn=0):
    """One camera move: clip, path and sticks. rows: [(name, text)]."""
    f = facts(name); listing = ''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a, b in rows); frame_at = guide_shots.POSTER.get('move-' + name, 0) / 30
    return (f'<figure class="g-move" data-name="{esc(title)}" data-still="{frame_at:.2f}"{clip("move-" + name)}><div class="g-clip">{picture("move-" + name, "(min-width: 1100px) 860px, 100vw")}</div>'
            f'<div class="g-how"><div class="g-pathview">{flown(name, view, thing, turn)}{two_sticks(*f["sticks"])}</div><dl>{listing}</dl></div></figure>')
