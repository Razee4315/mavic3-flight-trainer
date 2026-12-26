# The Lessons page. Heights, distances and times are the ones in src/parts/lessons.js; the target times are read from there.
import re
import inner_shots, lesson_maps, maneuvers
from drawings import sticks
from media import picture
from pages import page, SITE, HERE
from layout import ICON, intro, app, button, link, esc, qa, flight_bar, script, LD
from inner import sources
from facts import LESSONS, COUNT, MINUTES, DRAWN

GUIDES = {'moves': ('guides/drone-maneuvers/', 'The 12 drills to print'), 'atti': ('guides/atti-mode/', 'ATTI mode explained'), 'rth': ('guides/return-to-home/', 'Return to Home, step by step'), 'first': ('guides/first-drone-flight/', 'Plan your first real flight'),
          'cine': ('guides/cinematic-drone-moves/', 'Eight camera moves'), 'modes': ('guides/mode-1-vs-mode-2/', 'Stick modes with a demo'), 'speed': ('guides/mavic-3-flight-modes/', 'Cine, Normal and Sport'), 'remote': ('controls/', 'Every button named'), 'tests': ('guides/drone-test-flying-skills/', 'Which drone tests ask for this')}

# One entry per lesson: what you have to do, left stick, right stick, the mistake to look out for, height, related pages.
UD, LR, ALL = ('up', 'down'), ('left', 'right'), ('up', 'down', 'left', 'right')
DETAIL = [
    dict(goal='Select Normal, try both sticks, tilt and level the camera, then try the brake. The propellers stay locked.', L=ALL, R=ALL,
         slip='Find the brake before taking off. Press Space on a keyboard or tap Hover on a touchscreen.', high='On the ground', more=['remote', 'modes']),
    dict(goal='Start the motors, climb to 2–4 m and hover inside the blue zone for 5 seconds. Keep holding down after landing to stop the motors.', L=UD, R=(),
         slip='Holding the stick while you wait. Let go. With GPS the drone stays where it is.', high='2 to 4 m', more=['first']),
    dict(goal='Climb to 10 m and hold it for 3 seconds, within a metre. Turn a full circle to the right, then one to the left. Come down to 3 m, wait, and land on the pad.', L=ALL, R=(),
         slip='Letting go too late. The drone needs a moment to stop climbing, so ease off just before 10 m.', high='3 to 10 m', more=['moves']),
    dict(goal='Climb to 4 m and pass five gates without turning. Fly forward, left, right, back and left, then land on the pad.', L=UD, R=ALL,
         slip='Turning by accident. The nose keeps pointing away from you, and the simulator warns you when it is 25 degrees off.', high='4 m', more=['moves']),
    dict(goal='Visit the four corners of a 25 m square at 5 m, in order, while you watch from beside the pad.', L=UD, R=ALL,
         slip='Cutting the corners. Stop at each cone, and only then change direction.', high='5 m', more=['moves']),
    dict(goal='Fly the same square at 6 m, but turn at every corner so that the camera looks where you are going. The lesson shows how much of the time you managed that.', L=ALL, R=('up',),
         slip='Pushing forward before the turn is finished. Stop, turn until the next cone is in the middle, then go.', high='6 m', more=['moves']),
    dict(goal='The drone starts facing you. Visit L, R, 1 and 2. Hover inside the last zone for 5 seconds, then land there.', L=('down',), R=ALL,
         slip='From R, slide back toward the centre before moving forward to 1. At 2, release early to avoid passing the zone.', high='4 m', more=['moves', 'tests']),
    dict(goal='Point the camera at the water tower and fly one full circle. Climb to 18 m to clear the trees and stay 10 to 28 m from the tower.', L=('up', 'down', 'left'), R=('up', 'right'),
         slip='Sliding without turning, which takes you away in a straight line. Both thumbs move at once, and gently. Cine mode helps.', high='18 m', more=['moves', 'cine']),
    dict(goal='Climb to 5 m and follow the seven blue gates in order. Each opening is 4.8 m wide.', L=ALL, R=('up',),
         slip='Release to brake before each turn. Line up the next gate before moving forward again.', high='5 m', more=['moves']),
    dict(goal='Climb above 12 m, cross to the clubhouse and land on a round pad 2.4 m across on its roof. Take off again and land at home, within 1 m of the middle.', L=UD, R=ALL,
         slip='Coming down before you are right above the pad. Point the camera straight down first, and mind the air conditioner beside it.', high='8 to 14 m', more=['tests']),
    dict(goal='Without GPS and in a 7 m/s wind, keep the drone inside a ring 6 m wide for 15 seconds in all. Then fly into the wind to a second ring and land within 2 m of the pad.', L=UD, R=ALL,
         slip='Use small pushes against the wind. Slow the sideways drift before descending over the H.', high='5 m', more=['atti']),
    dict(goal='Fly 85 m out, start Return to Home, watch the drone climb to 40 m and turn, and cancel it in the air. Then start it again and let it land by itself.', L=('up',), R=('up', 'right'),
         slip='Wait for the flight back to begin. Press Space or tap Cancel, then hold Return again to land.', high='25 to 40 m', more=['rth']),
    dict(goal='Switch to Cine, climb to between 15 and 35 m, turn to the village church and take a photo with the church in the middle.', L=ALL, R=(),
         slip='Find the blue diamond at 1× and centre it on the crosshair. At 28× even a small turn can move the church out of frame.', high='15 to 35 m', more=['cine', 'speed']),
    dict(goal='Four rings lead up the avenue: under a cable of lights, over a crossing and up to 20 m. Bring the drone home without flying over people.', L=UD, R=('up',),
         slip='Trusting the sensors. They cannot see the cable. Come down to the height of the ring before you go forward.', high='5 to 20 m', more=[]),
    dict(goal='Stay 8 to 25 m behind the marked car for 20 seconds in all, higher than the light cables, which hang at 11 m.', L=UD, R=ALL,
         slip='Release early when the car slows. The timer pauses outside the distance range and resumes when you catch up.', high='12 to 18 m', more=['cine']),
    dict(goal='Cross above the lamps at 12 m and stop at A. Face the brick wall and take one photo at each height, starting at 7 m.', L=('up', 'down', 'right'), R=ALL,
         slip='Wait until you are above the first photo spot before descending. Between shots, only the height should change.', high='7, 14, 21 m', more=[]),
]
assert len(DETAIL) == COUNT
STILL = {1: 'remote-front'}                              # lessons shown with a picture instead of a map
SIDE = {2: 'hover', 3: 'yaw', 13: 'cine'}                # lessons that go up rather than along: the moving drawing says more than a map


def course():
    """Target time and the condition for the third star, from the simulator's own table."""
    text = (HERE.parent / 'src/parts/lessons.js').read_text(encoding='utf-8')
    table = re.search(r'const COURSE_INFO = \{(.*?)\};', text, re.S)[1]; out = {}
    for name, body in re.findall(r'(\w+): \{([^}]*)\}', table):
        third = 'keep clear of people' if 'people' in body else 'finish without opening a hint' if 'free' in body else 'land within 0.6 m of the middle of the pad'
        out[name] = (int(re.search(r'par: (\d+)', body)[1]), third)
    assert list(out) == DRAWN, 'the lessons changed: check site/learn.py and site/facts.py'
    return out


def items():
    n = 0
    for g, minutes, ls in LESSONS:
        for title, what, *_ in ls:
            n += 1; yield n, title, what


def moves(L, R):
    """The stick picture in words, for people who cannot see it."""
    name = {ALL: 'in every direction', UD: 'up and down', LR: 'left and right'}
    def say(side, m):
        if not m:
            return ''
        directions = name.get(tuple(m)) or (' and '.join([', '.join(m[:-1]), m[-1]]) if len(m) > 1 else m[0])
        return f'{side} stick {directions}'
    return ', '.join(filter(None, (say('left', L), say('right', R)))).capitalize()


def plate(n):
    m = lesson_maps.MAPS[n]
    if n in STILL: return f'<figure class="map"><div class="plate still">{picture(STILL[n], "272px")}</div><figcaption>{m["caption"]}</figcaption></figure>'
    if n in SIDE: return f'<figure class="map"><div class="plate">{maneuvers.svg(SIDE[n])}</div><figcaption>{m["caption"]}</figcaption></figure>'
    return f'<figure class="map"><div class="plate">{picture("map-" + m["base"], "272px", alt="")}{lesson_maps.svg(n)}</div><figcaption>{m["caption"]}</figcaption></figure>'


def lesson(n, title, what, info):
    d = DETAIL[n - 1]; par, third = info[DRAWN[n - 1]]
    near = ''.join(link(GUIDES[k][0], GUIDES[k][1]) for k in d['more'])
    return (f'<article class="lesson" id="lesson-{n}" data-id="{DRAWN[n - 1]}">{plate(n)}<div class="txt"><h3><span class="mono">{n:02}</span><span>{esc(title)}</span></h3><p>{d["goal"]}</p>'
            f'<details class="criteria"><summary>Tips and scoring</summary><dl><dt>Watch out for</dt><dd>{d["slip"]}</dd><dt>Three stars</dt><dd>Finish every step, beat {par // 60}:{par % 60:02d}, and {third}.</dd></dl></details>'
            f'<div class="acts"><a class="btn go" href="{app(lesson=n)}">{ICON["play"]}Fly lesson {n}</a>{near}</div></div>'
            f'<div class="aside"><div>{sticks(d["L"], d["R"])}<p>{moves(d["L"], d["R"])}</p></div><div><b>{"Height" if d["high"][0].isdigit() else "Where"}</b><p>{d["high"]}</p></div></div></article>')


START = [('Learn the remote', 1), ('Practise turns', 3), ('Film an orbit', 8), ('Handle a crosswind', 11)]
ASKED = [
    ('Can you learn to fly a drone online?', 'The stick work, yes. Your thumbs learn the same movements, and you can repeat a mistake as often as you like. Judging distance against a real sky, wind on your face and people nearby are things you only learn outside.'),
    ('How long does it take?', f'Allow about {MINUTES} minutes to fly all {COUNT} lessons once. Repeat any flight until the movements feel familiar.'),
    ('Do I need my own drone or remote?', 'No. A keyboard is enough, and an Xbox or PlayStation gamepad feels closer to the real sticks.'),
    ('Do the lessons work for other drones?', 'The sticks do the same job on any camera drone that is flown in Mode 2. The speeds, the sensors and the remote on screen are those of the DJI Mavic 3 and its RC-N1.'),
    ('Do they count as training for a certificate?', 'No. There is no certificate, and nothing here replaces a test or a training record that your country asks for.'),
]


@page('lessons/', f'Learn to Fly a Drone Online: {COUNT} Free Lessons',
      f'Play {COUNT} short drone flying lessons in your browser. Hover, turn, fly nose-in, orbit, land on a roof and handle wind without GPS. Free for beginners.',
      crumb='Lessons', group='learn', nav='Lessons', order=10, updated='2026-12-26', teaser=f'{COUNT} short flights, from holding the remote to following a car.', image='og-lessons',
      schema=[{'@context': LD, '@type': 'ItemList', 'name': 'Mavic 3 training lessons', 'numberOfItems': COUNT, 'itemListElement': [
          {'@type': 'ListItem', 'position': n, 'name': t, 'description': d, 'url': f'{SITE}lessons/#lesson-{n}'} for n, t, d in items()]}])
def lessons(p):
    info, groups, n = course(), '', 0
    for g, minutes, ls in LESSONS:
        rows = ''
        for title, what, *_ in ls:
            n += 1; rows += lesson(n, title, what, info)
        groups += f'<section class="lesson-group wrap" aria-labelledby="{g.lower()}"><div class="head"><h2 id="{g.lower()}">{g}</h2><span>Lessons {n - len(ls) + 1} to {n}, about {minutes} minutes</span></div>{rows}</section>\n'
    begin = ''.join(f'<li><a href="#lesson-{n}"><span>{label}</span><small>Lesson {n}{ICON["chev"]}</small></a></li>' for label, n in START)
    return (intro(f'Learn to fly in {COUNT} lessons', 'Start with the remote and work up to a downtown flight. The diagrams use Mode 2. In flight, the hints follow your chosen controls.',
                  button('Start lesson 1', app(lesson=1)) + button('Choose a lesson', '#where', 'more'), 'place-valley')
            + flight_bar(p, [(g.lower(), g) for g, *_ in LESSONS] + [('asked', 'Questions')], name='Lessons')
            + f'<section class="wrap band quick-start" aria-labelledby="where"><h2 id="where">Pick a starting point</h2><ul class="start-at">{begin}</ul></section>\n{groups}'
            + f'<section class="band" aria-labelledby="asked"><div class="wrap"><h2 id="asked">Lesson questions</h2>{qa(ASKED)}</div></section>'
            + sources(p, [], ('controls/', 'guides/drone-maneuvers/', 'guides/first-drone-flight/', 'download/', 'features/'))
            + f'<script src="{script("pages.js")}" defer></script>')
