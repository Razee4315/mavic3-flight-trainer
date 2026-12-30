# Where each lesson is flown, for the aerial maps on the website.
# Coordinates are metres in the simulator's own world: x to the right (east), z down the page (south), the take-off pad at 0, 0.
# Gates and markers repeat the course of each lesson in src/parts/lessons.js. The photographs come from game/site-shots.
import math

# The ground each photograph covers: its centre and its height in metres. Every map is 4 wide by 5 tall.
BASES = {
    'field': {'place': 'valley', 'center': (0, -17), 'tall': 58},
    'eight': {'place': 'valley', 'center': (0, -26), 'tall': 72},
    'tower': {'place': 'valley', 'center': (36, -38), 'tall': 118},
    'roof': {'place': 'valley', 'center': (-32, -24), 'tall': 100},
    'church': {'place': 'valley', 'center': (-28, -76), 'tall': 200},
    'street': {'place': 'city', 'center': (0, -84), 'tall': 200},
    'block': {'place': 'city', 'center': (22, -9), 'tall': 72},
}


def circle(x, z, r, start=0, turn=1):
    """A closed ring as a path, so that it can draw itself. start in degrees, 0 is east."""
    a = math.radians(start); p = lambda t: f'{x + r * math.cos(t):.1f} {z + r * math.sin(t):.1f}'
    return f'M{p(a)}A{r} {r} 0 0 {int(turn > 0)} {p(a + math.pi)}A{r} {r} 0 0 {int(turn > 0)} {p(a)}'


def eight():
    pts = [(16 * math.sin(t), -36 + 10 * math.sin(2 * t)) for t in (i / 64 * math.tau for i in range(65))]
    return 'M' + 'L'.join(f'{x:.1f} {z:.1f}' for x, z in pts)


def cone(x, z, to, half=4.5):
    """What the camera sees from (x, z) looking at a point."""
    a = math.atan2(to[1] - z, to[0] - x); d = math.hypot(to[0] - x, to[1] - z) * 1.04; h = math.radians(half)
    return f'M{x} {z}L{x + d * math.cos(a - h):.1f} {z + d * math.sin(a - h):.1f} {x + d * math.cos(a + h):.1f} {z + d * math.sin(a + h):.1f}Z'


SQUARE = [(-12.5, -6), (-12.5, -31), (12.5, -31), (12.5, -6)]
# lesson: photograph, route, rings (x, z, radius), what the camera looks at, caption
MAPS = {
    1: dict(base='field', caption='Try the controls on the pad with the motors locked.'),
    2: dict(base='field', rings=[(0, 0, 2.5)], caption='Hover in the blue zone for five seconds, then land.'),
    3: dict(base='field', route=circle(0, 0, 4.2, -90), caption='Climb to 10 m, then turn once each way on the spot.'),
    4: dict(base='field', route='M0 0V-22H-16H16V-4H0V0', rings=[(0, -22, 2.2), (-16, -22, 2.2), (16, -22, 2.2), (16, -4, 2.2), (0, -4, 2.2)], caption='Fly through five rings at 4 m without turning.'),
    5: dict(base='field', route='M0 0L-12.5 -6V-31H12.5V-6H-12.5', rings=[(*c, 2.2) for c in SQUARE], caption='Fly a 25 m square at a height of 5 m.'),
    6: dict(base='field', route='M0 0L-12.5 -6V-31H12.5V-6H-12.5', rings=[(*c, 2.4) for c in SQUARE], caption='Fly the same square at 6 m and turn at each corner.'),
    7: dict(base='field', route='M0 -14H-9H9H0V-5V-22', rings=[(-9, -14, 1.8), (9, -14, 1.8), (0, -5, 1.8), (0, -22, 1.8)], caption='Face the pilot. From R, slide to the centre before flying to 1.'),
    8: dict(base='tower', route='M0 0L62 -46' + circle(62, -64, 18, 90, -1).replace('M62.0 -46.0', ''), rings=[(62, -46, 3)], caption='Circle the tower at a height of 18 m.'),
    9: dict(base='eight', route=eight(), rings=[(round(16 * math.sin(k * math.pi / 4), 1), round(-36 + 10 * math.sin(k * math.pi / 2), 1), 2.4) for k in range(1, 8)], caption='Seven rings form a figure eight about 32 m wide.'),
    10: dict(base='roof', route='M0 0L-62 -46', rings=[(-62, -46, 1.2)], caption='Fly to the clubhouse and land on the roof.'),
    11: dict(base='eight', route='M0 0V-8L-23.6 -16.2', rings=[(0, -8, 3), (-23.6, -16.2, 2.6)], caption='Counter the wind in zone 1, then fly to zone 2.'),
    12: dict(base='tower', route='M0 0L40 -76L0 0', rings=[(40, -76, 5)], caption='Fly to F, cancel the return, then restart it to land.'),
    13: dict(base='church', look=(0, 0, (-59, -150)), rings=[(-56, -150, 14)], caption='Frame the village church from the airfield.'),
    14: dict(base='street', route='M0 0V-168', rings=[(0, -56, 2.4), (0, -86, 2.4), (0, -122, 2.6), (0, -168, 2.8)], caption='Follow the rings along the avenue and watch for two cables.'),
    15: dict(base='street', route='M0 0C0 -24 5 -30 5 -50V-172', caption='Follow the marked car for 20 seconds.'),
    16: dict(base='block', route='M0 0L37.4 -8.5', rings=[(37.4, -8.5, 2)], look=(37.4, -8.5, (47, -8.5)), caption='Cross at 12 m. Photograph the wall at 7, 14 and 21 m.'),
}


def svg(n, cls=''):
    m = MAPS[n]; b = BASES[m['base']]; h = b['tall']; w = h * .8; (cx, cz) = b['center']; px = h / 675   # one pixel of a 675 px tall map, in metres
    out = ''
    if 'look' in m:
        x, z, to = m['look']; out += f'<path class="view" d="{cone(x, z, to, 26 if n == 16 else 6)}"/>'
    if 'route' in m:
        for kind, width in (('halo', 7), ('route', 3.6)):
            out += f'<path class="{kind} draw" pathLength="1" stroke-width="{width * px:.2f}" d="{m["route"]}"/>'
    out += ''.join(f'<circle class="mark" cx="{x}" cy="{z}" r="{max(r, 6 * px):.2f}" stroke-width="{2 * px:.2f}"/>' for x, z, r in m.get('rings', []))
    out += f'<circle class="home" cx="0" cy="0" r="{6 * px:.2f}" stroke-width="{1.6 * px:.2f}"/>'
    return f'<svg{f" class={chr(34)}{cls}{chr(34)}" if cls else ""} viewBox="{cx - w / 2:g} {cz - h / 2:g} {w:g} {h:g}" aria-hidden="true" data-n="{n}">{out}</svg>'
