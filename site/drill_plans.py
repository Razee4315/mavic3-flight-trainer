# The twelve practice drills: their size, their flight as numbers, and one drawing used three times:
# on the web page, on the printed sheet (cheat_sheet.py) and by docs/assets/guides.js, which flies the same numbers.
#
# Metres, seen from the pilot: x to the right, z towards the pilot, y up. The pilot stands at z = 8, behind the take-off pad at 0, 0.
# Yaw in degrees, 0 is away from the pilot, clockwise is positive. Sizes repeat the lessons in src/parts/lessons.js.
import json, math
from dataclasses import dataclass, field

STEP = 1 / 6   # seconds between the samples a page carries; guides.js draws a smooth line through them


class Flight:
    """A flight as samples of (x, z, y, yaw). Moves start and stop gently, like a hand on a stick."""
    def __init__(self, x=0, z=0, y=0, yaw=0): self.at = [x, z, y, yaw]; self.out = [tuple(self.at)]

    def go(self, seconds, x=None, z=None, y=None, yaw=None):
        a, b = list(self.at), [p if q is None else q for p, q in zip(self.at, (x, z, y, yaw))]
        return self.curve(seconds, lambda u: [p + (q - p) * u for p, q in zip(a, b)], soft=.5)

    def wait(self, seconds): return self.go(seconds)

    def curve(self, seconds, f, soft=.12):
        """f(0..1) gives the place. `soft` is the share of the time spent speeding up, and again slowing down."""
        n = round(seconds / STEP)
        for i in range(1, n + 1):
            t = i / n; top = 1 / (1 - soft)                       # a trapezoid of speed with an area of 1
            u = top * t * t / (2 * soft) if t < soft else 1 - top * (1 - t) ** 2 / (2 * soft) if t > 1 - soft else top * (t - soft / 2)
            self.at = list(f(u)); self.out.append(tuple(self.at))
        return self


@dataclass
class Drill:
    name: str
    lesson: int
    size: str                 # height and size, as text
    do: str                   # how to fly it
    sticks: str               # the sticks in Mode 2, short enough for a table
    test: str                 # pass when
    slip: str                 # the usual mistake
    says: str                 # what the drawing shows, for people who cannot see it
    hands: tuple              # arrows on the two sticks: 'Lu Ld Ll Lr Ru Rd Rl Rr'
    box: tuple                # what the drawing covers: left, top, metres across. The shape is always 7 to 5
    flight: Flight
    side: bool = False        # seen from the side instead of from above
    wind: tuple = ()          # push on the sticks that holds the drone against the wind (roll, pitch)
    marks: list = field(default_factory=list)


W, H = 420, 300
SQUARE = [(-12.5, -6), (-12.5, -31), (12.5, -31), (12.5, -6)]


def eight(t):
    dx, dz = 16 * math.cos(t), 20 * math.cos(2 * t)
    return 16 * math.sin(t), -36 + 10 * math.sin(2 * t), 5, math.degrees(math.atan2(dx, -dz))


def unwrap(f):
    """Yaw that keeps counting instead of jumping from 180 to -180."""
    last = [None]
    def g(u):
        *p, a = f(u)
        if last[0] is not None: a += 360 * round((last[0] - a) / 360)
        last[0] = a; return (*p, a)
    return g


def orbit(u, r=18):
    a = math.tau * u; return r * math.sin(a), r * math.cos(a), 18, -math.degrees(a)


def nose_first():
    f = Flight(0, 0, 6); f.go(.9, yaw=-64.4); f.go(1.6, x=-12.5, z=-6); f.go(.9, yaw=0); f.go(1.9, z=-31); f.go(.9, yaw=90); f.go(1.9, x=12.5); f.go(.9, yaw=180); f.go(1.9, z=-6)
    return f.go(.9, yaw=270).go(1.9, x=-12.5)


def drift():
    """Without GPS nothing holds the spot: the drone wanders inside the ring while the pilot leans it into the wind."""
    return Flight(0, 0, 5).curve(10, lambda u: (1.4 * math.sin(math.tau * 2 * u) * math.sin(math.pi * u), .9 * math.sin(math.tau * 3 * u) * math.sin(math.pi * u), 5, 0))


DRILLS = [
    Drill('Take off, hover, land', 2, '2 to 4 m high, inside a 5 m ring',
          'Start the motors and let both sticks centre. Push the left stick up to climb to about 3 m. Let go for five seconds, then lower the stick gently. After landing, hold it down until the motors stop.',
          'Left stick up, centre, then down', 'Hover in the ring for 5 seconds, then land on the pad.',
          'Waiting until you reach 3 m to release the stick. Ease off early to leave room to slow down.',
          'The drone rises from the pad to a 5 m wide ring at 3 m, hovers and descends vertically', ('Lu', 'Ld'), (-5.6, -6.1, 11.2),
          Flight(0, 0, 0).wait(.4).go(2.2, y=3).wait(2.6).go(2.6, y=0).wait(.4), side=True, marks=[('band', 2, 4), ('ring', 0, 3, 2.5), ('across', -2.5, 2.5, 4.75, '5 m'), ('tall', 3.1, 2, 4, '2–4 m')]),
    Drill('Climb, stop, descend', 3, 'From 3 m up to 10 m and back',
          'Climb from 3 m to 10 m. Hold for three seconds, then descend to 3 m and hold for two seconds. Lesson 3 adds a turn in each direction before you descend.',
          'Left stick up and down', 'Hold at 10 m for 3 seconds and at 3 m for 2 seconds.',
          'Descending too quickly can make the drone shake in the air pushed down by its propellers. Ease into the descent.',
          'The drone climbs vertically from 3 m to 10 m and returns to 3 m', ('Lu', 'Ld'), (-10, -12.6, 20),
          Flight(0, 0, 3).wait(.4).go(3, y=10).wait(1.6).go(3.4, y=3).wait(.5), side=True, marks=[('band', 9, 11), ('band', 2, 4), ('level', 3), ('level', 10), ('tall', 5.2, 3, 10, '7 m'), ('at', -9.5, 10, '10 m'), ('at', -9.5, 3, '3 m')]),
    Drill('Turn on the spot', 3, '10 m high, one full turn each way',
          'At 10 m, move the left stick to the right for a full turn. Centre it briefly, then turn all the way back to the left.',
          'Left stick right, then left', 'Complete both turns above the same spot.',
          'Pushing the stick up as you turn makes the drone climb. Move your thumb straight across.',
          'Seen from above, the drone turns one full circle clockwise, then one anticlockwise, on the spot', ('Ll', 'Lr'), (-3.5, -2.5, 7),
          Flight(0, 0, 10).wait(.3).go(4.4, yaw=360).wait(.5).go(4.4, yaw=0).wait(.3), marks=[('spin', 0, 0, 1.75)]),
    Drill('Forward, back, sideways', 4, '4 m high, five rings in a 32 × 22 m area',
          'Keep the nose pointing away from you. Fly forwards, slide left, then right, fly backwards and slide left to the last ring. Pause at each ring before changing direction.',
          'Right stick, one direction at a time', 'Fly through all five rings without turning.',
          'Moving diagonally cuts the corners. Finish one movement before starting the next.',
          'The drone flies 22 m forwards, 16 m left, 32 m right, 18 m back and 16 m left, always facing away', ('Ru', 'Rd', 'Rl', 'Rr'), (-23, -29.8, 52),
          Flight(0, 0, 4).go(2.4, z=-22).go(1.8, x=-16).go(2.8, x=16).go(2.1, z=-4).go(1.8, x=0), marks=[('gate', 0, -22, 0), ('gate', -16, -22, 90), ('gate', 16, -22, 90), ('gate', 16, -4, 0), ('gate', 0, -4, 90), ('across', -16, 16, -26.4, '32 m'), ('down', 21.4, -22, -4, '18 m')]),
    Drill('Square, facing away', 5, '5 m high, 25 m on each side',
          'Start at corner A. Fly forwards to B, right to C, backwards to D and left to A. Keep the nose pointing away from you.',
          'Right stick only', 'Return to A with the same heading throughout.',
          'Drifting as you round a corner. Pause over each marker before starting the next side.',
          'The drone flies a 25 m square while facing away from the pilot', ('Ru', 'Rd', 'Rl', 'Rr'), (-32, -39.2, 64),
          Flight(0, 0, 5).go(1.7, x=-12.5, z=-6).go(2.4, z=-31).go(2.4, x=12.5).go(2.4, z=-6).go(2.4, x=-12.5), marks=[('cone', *c) for c in SQUARE] + [('across', -12.5, 12.5, -34.4, '25 m'), ('down', 17, -31, -6, '25 m'), ('pilot', 0, 4)]),
    Drill('Square, nose first', 6, '6 m high, 25 m on each side',
          'Fly the same square again. At each corner, stop, turn to face the next marker and fly forwards.',
          'Left stick to turn, right stick forwards', 'Point the nose along each side of the square.',
          'Turning too soon rounds off the corners. Stop above the marker before turning.',
          'The drone turns at each corner of a 25 m square and flies nose first along each side', ('Lr', 'Ll', 'Ru'), (-32, -39.2, 64),
          nose_first(), marks=[('cone', *c) for c in SQUARE] + [('across', -12.5, 12.5, -34.4, '25 m'), ('down', 17, -31, -6, '25 m'), ('pilot', 0, 4)]),
    Drill('Hover facing you', 7, '4 m high, starting 22 m from you',
          'Start with the nose facing you. Nudge the right stick to the right and watch the drone move to your left. Try the other direction, then return to the middle and hover.',
          'Small left and right inputs on the right stick', 'Hover for 5 seconds with the nose facing you.',
          'Overcorrecting when left and right feel reversed. With GPS position hold, centre the sticks to brake before you try again.',
          'Facing the pilot, the drone slides left and right before returning to the middle', ('Rl', 'Rr'), (-22, -24.4, 44),
          Flight(0, -14, 4, 180).wait(.5).go(1.6, x=-5).go(2.6, x=5).go(1.6, x=0).wait(2.4), marks=[('pilot', 0, 4.5), ('sight', 0, 3.2, 0, -11), ('down', 9, -14, 4.5, '22 m')]),
    Drill('Four markers, nose-in', 7, '4 m high, markers 9 m to each side',
          'Keep the nose facing you. Fly to L on your left and R on your right. Line up with the middle, push forwards to reach marker 1, then pull back to reach marker 2.',
          'Right stick, short movements', 'Reach all four markers without turning.',
          'Holding forwards too long brings the drone too close. Start braking before marker 1.',
          'The drone faces the pilot as it visits two markers 9 m left and right, then one nearer the pilot and one further away', ('Ru', 'Rd', 'Rl', 'Rr'), (-24.5, -28, 49),
          Flight(0, -14, 4, 180).go(1.6, x=-9).go(2.4, x=9).go(1.6, x=0).go(1.6, z=-5).go(2.2, z=-22).go(1.5, z=-14), marks=[('cone', -9, -14), ('cone', 9, -14), ('cone', 0, -5), ('cone', 0, -22), ('pilot', 0, 4), ('across', -9, 9, -24.8, '18 m')]),
    Drill('Orbit', 8, '18 m high, about 18 m from the tower',
          'Start at S and point the nose at the water tower. Slide right while turning left gently so the tower stays in the centre of the frame.',
          'Right stick right, left stick left', 'Keep the tower in view for a full circle, 10 to 28 m away.',
          'Pushing hard towards the tower to close the gap. Make small changes and check the distance as you turn.',
          'The drone circles the tower at a radius of 18 m with its nose pointing at the tower', ('Ll', 'Rr'), (-32, -23, 64),
          Flight(0, 18, 18).curve(11, orbit), marks=[('tower', 0, 0), ('reach', 0, 0, 18, '18 m')]),
    Drill('Figure eight', 9, '5 m high, about 32 m from end to end',
          'Use the right stick to fly forwards. Turn with the left stick, straighten as you cross the middle, then turn the other way. Slow down to line up with each ring.',
          'Right stick forwards, left stick to turn', 'Pass through all seven rings in order.',
          'Rushing the turns takes you wide of the rings. Try Cine mode for a slower approach.',
          'Seven rings trace a figure eight 32 m wide and 20 m deep', ('Ru', 'Ll', 'Lr'), (-24.5, -54, 49),
          Flight(*eight(0)).curve(12, unwrap(lambda u: eight(u * math.tau)), soft=.05),
          marks=[('gate', *[round(v, 1) for v in eight(k * math.pi / 4)[:2]], round(eight(k * math.pi / 4)[3])) for k in range(1, 8)] + [('across', -16, 16, -50, '32 m')]),
    Drill('Land on a small pad', 10, 'A raised pad 2.4 m wide',
          'Climb above 12 m, then fly over the rooftop pad. Point the camera straight down to line up with the H. Descend slowly, stopping to correct any sideways drift.',
          'Right stick to line up, left stick down to land', 'Land within 1.2 m of the centre of the rooftop pad.',
          'Making a sharp correction just before touchdown. If the pad slips out of view, stop and line up again.',
          'The drone moves over an 8 m roof and descends in stages onto a pad 2.4 m wide', ('Ld', 'Rl', 'Rr'), (-11.6, -14.2, 23.2),
          Flight(-8.4, 0, 12.4).go(2.4, x=0).wait(.5).go(1.3, y=10.6).wait(.4).go(1.2, y=9.2).wait(.4).go(1.2, y=8.05).wait(.6), side=True, marks=[('house', -6, 6, 8), ('pad', 0, 8), ('tall', 8.4, 0, 8, '8 m'), ('across', -1.2, 1.2, 6.9, '2.4 m')]),
    Drill('Hold still without GPS', 11, '5 m high, 6 m ring, 7 m/s crosswind',
          'In lesson 11 the wind pushes the drone back and to the right. Nudge the right stick forwards and left to stay in zone 1. The timer pauses when you move outside.',
          'Right stick slightly forwards and left', 'Spend a total of 15 seconds inside the ring.',
          'Waiting until the drone is moving quickly. Correct the drift as soon as you see it, then ease off.',
          'Wind pushes the drone back and to the right as the pilot works to stay inside a ring 6 m wide', ('Rl', 'Ru'), (-8.4, -6, 16.8),
          drift(), wind=(-.52, .2), marks=[('ringtop', 0, 0, 3), ('wind', -7.4, -3.4), ('wind', -6.4, -.6), ('wind', -7.4, 2.2), ('across', -3, 3, -4.4, '6 m')]),
]
assert len(DRILLS) == 12


# ---------------------------------------------------------------- drawing
CRAFT = '<g class="craft"><path class="arm" d="M-6.4-6.8 6.4 6.8M6.4-6.8-6.4 6.8"/><g class="rot"><circle cx="-7.6" cy="-8" r="5.2"/><circle cx="7.6" cy="-8" r="5.2"/><circle cx="-7.6" cy="8" r="5.2"/><circle cx="7.6" cy="8" r="5.2"/></g><rect class="hull" x="-3.6" y="-7.6" width="7.2" height="15.4" rx="2.6"/><path class="nose" d="M0-17.6 5.2-9.4H-5.2z"/></g>'
CRAFT_SIDE = '<g class="craft"><path class="arm" d="M-10.5-1.6H10.5M-10.5-1.6v-3M10.5-1.6v-3"/><path class="blade" d="M-17.5-5h14M3.5-5h14"/><rect class="hull" x="-7" y="-3.6" width="14" height="6.8" rx="2.6"/><path class="arm" d="M-9 -1v6.6M9-1v6.6"/></g>'


def number(v): return f'{v:.1f}'.rstrip('0').rstrip('.') if v else '0'


class Paper:
    """Metres to page units, and the pieces a plan is drawn with."""
    def __init__(self, d, label=14):
        self.d, self.k, self.label = d, W / d.box[2], label

    def x(self, v): return (v - self.d.box[0]) * self.k
    def y(self, v): return ((-v if self.d.side else v) - self.d.box[1]) * self.k   # a side view is drawn with height going up
    def at(self, a, b): return f'{number(self.x(a))} {number(self.y(b))}'
    def text(self, x, y, s, anchor='middle'): return f'<text x="{number(x)}" y="{number(y)}" text-anchor="{anchor}" font-size="{self.label}">{s}</text>'

    def mark(self, kind, *a):
        x, y, k = self.x, self.y, self.k; r = 9
        if kind == 'band': return f'<rect class="band" x="0" y="{number(y(a[1]))}" width="{W}" height="{number((a[1] - a[0]) * k)}"/>'
        if kind == 'level': return f'<path class="dash" d="M0 {number(y(a[0]))}H{W}"/>'
        if kind == 'ring': return f'<ellipse class="goal" cx="{number(x(a[0]))}" cy="{number(y(a[1]))}" rx="{number(a[2] * k)}" ry="{number(a[2] * k * .16)}"/>'
        if kind == 'ringtop': return f'<circle class="goal" cx="{number(x(a[0]))}" cy="{number(y(a[1]))}" r="{number(a[2] * k)}"/>'
        if kind == 'cone': return f'<circle class="goal" cx="{number(x(a[0]))}" cy="{number(y(a[1]))}" r="{r}"/>'
        if kind == 'gate':
            c, s = math.cos(math.radians(a[2])) * 13, math.sin(math.radians(a[2])) * 13; X, Y = x(a[0]), y(a[1])
            return f'<path class="gate" d="M{number(X - c)} {number(Y - s)}L{number(X + c)} {number(Y + s)}"/>'
        if kind == 'across':
            X, Y, Z = x(a[0]), y(a[2]), x(a[1]); above = -7 if a[3] != '2.4 m' else self.label + 5
            return f'<path class="size" d="M{number(X)} {number(Y - 4)}v8M{number(X)} {number(Y)}H{number(Z)}M{number(Z)} {number(Y - 4)}v8"/>' + self.text((X + Z) / 2, Y + above, a[3])
        if kind in ('down', 'tall'):
            X, Y, Z = x(a[0]), y(a[1]), y(a[2])
            return f'<path class="size" d="M{number(X - 4)} {number(Y)}h8M{number(X)} {number(Y)}V{number(Z)}M{number(X - 4)} {number(Z)}h8"/>' + self.text(X + 9, (Y + Z) / 2 + self.label * .35, a[3], 'start')
        if kind == 'at': return self.text(x(a[0]), y(a[1]) - 6, a[2], 'start')
        if kind == 'reach': return f'<path class="size" d="M{number(x(a[0]) + 11)} {number(y(a[1]))}H{number(x(a[0] + a[2]))}"/>' + self.text(x(a[0] + a[2] / 2) + 6, y(a[1]) - 7, a[3])
        if kind == 'spin':
            X, Y, R = x(a[0]), y(a[1]), a[2] * k; e = R * math.cos(math.radians(35)); f = R * math.sin(math.radians(35))
            return (f'<path class="path" d="M{number(X - e)} {number(Y - f)}A{number(R)} {number(R)} 0 0 1 {number(X + e)} {number(Y - f)}M{number(X + e)} {number(Y + f)}A{number(R)} {number(R)} 0 0 1 {number(X - e)} {number(Y + f)}"/>'
                    + arrow(X + e, Y - f, 125) + arrow(X - e, Y + f, 305) + self.text(X, Y - R - 8, '360°'))
        if kind == 'pilot': return f'<g class="pilot" transform="translate({self.at(a[0], a[1])})"><circle cy="-4" r="4.4"/><path d="M-7.5 10a7.5 7.5 0 0 1 15 0z"/></g>' + self.text(x(a[0]) + 15, y(a[1]) + 6, 'You', 'start')
        if kind == 'sight': return f'<path class="dash" d="M{self.at(a[0], a[1])}L{self.at(a[2], a[3])}"/>'
        if kind == 'tower': return f'<g class="solid" transform="translate({self.at(a[0], a[1])})"><circle r="10"/><path d="M-7-7 7 7M7-7-7 7"/></g>'
        if kind == 'house': return f'<path class="solid" d="M{self.at(a[0], 0)}V{number(y(a[2]))}H{number(x(a[1]))}V{number(y(0))}"/>'
        if kind == 'pad': return f'<path class="pad" d="M{number(x(a[0] - 1.2))} {number(y(a[1]) - 1.5)}H{number(x(a[0] + 1.2))}"/>'
        if kind == 'wind': return f'<g class="wind" transform="translate({self.at(a[0], a[1])}) rotate(19)"><path d="M0 0H44M37-5 44 0 37 5"/></g>'
        raise ValueError(kind)


def arrow(x, y, turn): return f'<path class="head" transform="translate({number(x)} {number(y)}) rotate({number(turn)})" d="M0-7 5.5 4.5H-5.5z"/>'


def heads(d, p):
    """Arrows on the way, a little past the middle of each leg. Two that point against each other never share a place."""
    pts = [(p.x(s[0]), p.y(s[2] if d.side else s[1])) for s in d.flight.out]; pts = [q for i, q in enumerate(pts) if not i or math.dist(q, pts[i - 1]) > .02]
    way = [math.degrees(math.atan2(b[0] - a[0], -(b[1] - a[1]))) for a, b in zip(pts, pts[1:])]
    cuts = [0] + [i for i in range(1, len(way)) if abs((way[i] - way[i - 1] + 180) % 360 - 180) > 30] + [len(way)]
    out, used = '', []
    for a, b in zip(cuts, cuts[1:]):
        seg = [math.dist(pts[i], pts[i + 1]) for i in range(a, b)]; total = sum(seg)
        if total < 24: continue
        n = max(1, round(total / (105 if len(cuts) == 2 else 170)))
        for i in range(n):
            want, j = total * (i + .62) / n, a
            while want > seg[j - a] and j < b - 1: want -= seg[j - a]; j += 1
            u = want / seg[j - a]; x, y = (pts[j][k] + (pts[j + 1][k] - pts[j][k]) * u for k in (0, 1))
            if all(math.dist((x, y), q) > 16 for q in used): used.append((x, y)); out += arrow(x, y, way[j])
    return out


def plan(n, label=14, live=True):
    """Drill n (from 1) as an SVG. label is the size of the figures in it: the printed sheet needs larger ones."""
    d = DRILLS[n - 1]; p = Paper(d, label); f = d.flight.out
    line, last = '', None
    for s in f:
        q = p.at(s[0], s[2] if d.side else s[1])
        if q != last: line += ('L' if last else 'M') + q; last = q
    marks = ''.join(p.mark(*m) for m in d.marks)
    ground = f'<path class="earth" d="M0 {number(p.y(0))}H{W}"/>' if d.side else ''
    has_pad = d.side and not any(m[0] == 'pad' for m in d.marks) or not d.side and any(s[:2] == (0, 0) for s in f[:1]) and n not in (3, 12)
    pad = '' if not has_pad else f'<path class="pad" d="M{number(p.x(0) - 17)} {number(p.y(0) - 1.5)}h34"/>' if d.side else f'<circle class="pad" cx="{number(p.x(0))}" cy="{number(p.y(0))}" r="5"/>'
    # The drone stands where it says most: on the way, not on top of the pad.
    show = {1: 14, 2: 24, 3: 0, 4: 42, 5: 18, 6: 43, 7: 0, 8: 9, 9: 9, 10: 5, 11: 22, 12: 14}[n]; s = f[min(show, len(f) - 1)]
    turn = 0 if d.side else s[3]
    path = '' if n in (3, 12) else f'<path class="path" d="{line}"/>' + heads(d, p)
    craft = f'<g class="drone" transform="translate({p.at(s[0], s[2] if d.side else s[1])}) rotate({number(turn)})">{CRAFT_SIDE if d.side else CRAFT}</g>'
    trail = '<path class="trail" d=""/>' if live else ''
    return f'<svg class="plan" viewBox="0 0 {W} {H}" role="img" aria-label="{d.says}.">{ground}{marks}{pad}{path}{trail}{craft}</svg>'


def gate(side, hands):
    """One stick from above, with an arrow for each way the drill moves it."""
    ways = {'u': 0, 'r': 90, 'd': 180, 'l': 270}; mine = [h[1] for h in hands if h[0] == side]
    arrows = ''.join(f'<path class="go" transform="rotate({ways[w]})" d="M0-12V-26M-6-24 0-32 6-24"/>' for w in mine)
    name = 'Left stick' if side == 'L' else 'Right stick'; words = {'u': 'up', 'd': 'down', 'l': 'left', 'r': 'right'}
    directions = ', '.join(words[w] for w in mine)
    says = f'{name} movements include {directions}.' if mine else f'Keep the {name.lower()} centred.'
    return f'<svg class="gate{"" if mine else " idle"}" data-s="{side}" viewBox="-44 -44 88 88" role="img" aria-label="{says}"><circle class="rim" r="41"/><path class="cross" d="M-34 0H34M0-34V34"/>{arrows}<circle class="knob" r="9.5"/></svg>'


def numbers():
    """What guides.js flies: for each drill its view, scale and samples in tenths of a metre and whole degrees."""
    out = []
    for d in DRILLS:
        out.append({'k': round(W / d.box[2], 3), 'o': [d.box[0], d.box[1]], 's': int(d.side), 'w': list(d.wind),
                    'p': [v for s in d.flight.out for v in (round(s[0] * 10), round(s[1] * 10), round(s[2] * 10), round(s[3]))]})
    return json.dumps({'dt': round(STEP, 4), 'drills': out}, separators=(',', ':'))
