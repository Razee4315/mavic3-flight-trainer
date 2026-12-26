# The Lessons page. Heights, distances and times are the ones in src/parts/lessons.js; the target times are read from there.
import re
import inner_shots, lesson_maps, maneuvers
from drawings import sticks
from media import picture
from pages import page, SITE, HERE
from layout import intro, app, button, link, esc, qa, flight_bar, script, LD
from inner import sources
from facts import LESSONS, COUNT, MINUTES, DRAWN

GUIDES = {'moves': ('guides/drone-maneuvers/', 'The 12 drills to print'), 'atti': ('guides/atti-mode/', 'ATTI mode explained'), 'rth': ('guides/return-to-home/', 'Return to Home, step by step'), 'first': ('guides/first-drone-flight/', 'Plan your first real flight'),
          'cine': ('guides/cinematic-drone-moves/', 'Eight camera moves'), 'modes': ('guides/mode-1-vs-mode-2/', 'Stick modes with a demo'), 'speed': ('guides/mavic-3-flight-modes/', 'Cine, Normal and Sport'), 'remote': ('controls/', 'Every button named'), 'tests': ('guides/drone-test-flying-skills/', 'Which drone tests ask for this')}

# One entry per lesson: what you have to do, left stick, right stick, the mistake to look out for, height, related pages.
UD, LR, ALL = ('up', 'down'), ('left', 'right'), ('up', 'down', 'left', 'right')
DETAIL = [
    dict(goal='Move every control once: the mode switch, both sticks in every direction, the gimbal wheel, Fn and Pause. The propellers stay locked, so nothing can fly away.', L=ALL, R=ALL,
         slip='Rushing past Pause. It is the one button your thumb should find without looking.', high='On the ground', more=['remote', 'modes']),
    dict(goal='Start the motors, climb to between 2 and 4 m, stay inside a ring of 2.5 m for 5 seconds, land, and switch the motors off.', L=UD, R=(),
         slip='Holding the stick while you wait. Let go. With GPS the drone stays where it is.', high='2 to 4 m', more=['first']),
    dict(goal='Climb to 10 m and hold it for 3 seconds, within a metre. Turn a full circle to the right, then one to the left. Come down to 3 m, wait, and land on the pad.', L=ALL, R=(),
         slip='Letting go too late. The drone needs a moment to stop climbing, so ease off just before 10 m.', high='3 to 10 m', more=['moves']),
    dict(goal='Pass five gates at 4 m without turning: forward, left, right, back, left. Then land on the pad.', L=(), R=ALL,
         slip='Turning by accident. The nose keeps pointing away from you, and the simulator warns you when it is 25 degrees off.', high='4 m', more=['moves']),
    dict(goal='Visit the four corners of a 25 m square at 5 m, in order, while you watch from beside the pad.', L=(), R=ALL,
         slip='Cutting the corners. Stop at each cone, and only then change direction.', high='5 m', more=['moves']),
    dict(goal='Fly the same square at 6 m, but turn at every corner so that the camera looks where you are going. The lesson shows how much of the time you managed that.', L=LR, R=('up',),
         slip='Pushing forward before the turn is finished. Stop, turn until the next cone is in the middle, then go.', high='6 m', more=['moves']),
    dict(goal='The drone hangs 22 m in front of you and looks at you. Take it to four markers, then hold it still for 5 seconds and land.', L=(), R=ALL,
         slip='Pushing the wrong way when it drifts. Ask which side the drone itself would call left, and push there. If you lose the thread, let go.', high='4 m', more=['moves', 'tests']),
    dict(goal='Point the camera at the water tower and circle it once at about 14 m, never closer than 10 m and never further than 28 m.', L=('left',), R=('right',),
         slip='Sliding without turning, which takes you away in a straight line. Both thumbs move at once, and gently. Cine mode helps.', high='14 m', more=['moves', 'cine']),
    dict(goal='Hold forward and steer through seven gates, each 4.8 m wide, at 5 m. The figure is 32 m from end to end.', L=LR, R=('up',),
         slip='Turning too late. Look at the gate after the next one, and start the turn before you reach this one.', high='5 m', more=['moves']),
    dict(goal='Climb above 12 m, cross to the clubhouse and land on a round pad 2.4 m across on its roof. Take off again and land at home, within 1 m of the middle.', L=UD, R=ALL,
         slip='Coming down before you are right above the pad. Point the camera straight down first, and mind the air conditioner beside it.', high='8 to 14 m', more=['tests']),
    dict(goal='Without GPS and in a 7 m/s wind, keep the drone inside a ring 6 m wide for 15 seconds in all. Then fly into the wind to a second ring and land within 2 m of the pad.', L=UD, R=ALL,
         slip='Waiting until it has drifted off. Lean into the wind early, in small pushes, and brake by pushing the other way. Nothing stops the drone for you here.', high='5 m', more=['atti']),
    dict(goal='Fly 85 m out, start Return to Home, watch the drone climb to 40 m and turn, and cancel it in the air. Then start it again and let it land by itself.', L=ALL, R=('up',),
         slip='Grabbing the sticks when it climbs. It goes up first so that it clears whatever stands between you and it.', high='25 to 40 m', more=['rth']),
    dict(goal='Switch to Cine, climb to between 15 and 35 m, turn to the village church and take a photo with the church in the middle.', L=ALL, R=(),
         slip='Zooming in first. Find the church at 1x, bring it to the middle, then zoom. At 28x a small turn throws it out of the picture.', high='15 to 35 m', more=['cine', 'speed']),
    dict(goal='Four rings lead up the avenue: under a cable of lights, over a crossing and up to 20 m. Bring the drone home without flying over people.', L=UD, R=('up',),
         slip='Trusting the sensors. They cannot see the cable. Come down to the height of the ring before you go forward.', high='5 to 20 m', more=[]),
    dict(goal='Stay 8 to 25 m behind the marked car for 20 seconds in all, higher than the light cables, which hang at 11 m.', L=UD, R=('up',),
         slip='Full stick. The car stops at red lights, and from speed you will sail past it. Use small pushes and let go early.', high='12 to 18 m', more=['cine']),
    dict(goal='Take three photos of one brick wall, at 7, 14 and 21 m, with the camera square to it each time.', L=UD, R=(),
         slip='Touching the right stick while you climb. Only the height should change from one photo to the next.', high='7, 14, 21 m', more=[]),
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
    say = lambda side, m: f'{side} stick {name.get(tuple(m)) or m[0]}' if m else ''
    return ', '.join(filter(None, (say('left', L), say('right', R)))).capitalize()


def plate(n):
    m = lesson_maps.MAPS[n]
    if n in STILL: return f'<figure class="map"><div class="plate still">{picture(STILL[n], "272px")}</div><figcaption>{m["caption"]}</figcaption></figure>'
    if n in SIDE: return f'<figure class="map"><div class="plate">{maneuvers.svg(SIDE[n])}</div><figcaption>{m["caption"]}</figcaption></figure>'
    return f'<figure class="map"><div class="plate">{picture("map-" + m["base"], "272px", alt="")}{lesson_maps.svg(n)}</div><figcaption>{m["caption"]}</figcaption></figure>'


def lesson(n, title, what, info):
    d = DETAIL[n - 1]; par, third = info[DRAWN[n - 1]]
    near = ''.join(link(GUIDES[k][0], GUIDES[k][1]) for k in d['more'])
    return (f'<article class="lesson" id="lesson-{n}" data-id="{DRAWN[n - 1]}">{plate(n)}<div class="txt"><h3><span class="mono">{n}</span><span>{esc(title)}</span></h3><p>{d["goal"]}</p>'
            f'<dl><dt>Watch out for</dt><dd>{d["slip"]}</dd><dt>Three stars</dt><dd>Finish every step, beat {par // 60}:{par % 60:02d}, and {third}.</dd></dl>'
            f'<div class="acts"><a class="more go" href="{app(lesson=n)}">Fly lesson {n}</a>{near}</div></div>'
            f'<div class="aside"><div>{sticks(d["L"], d["R"])}<p>{moves(d["L"], d["R"])}</p></div><div><b>{"Height" if d["high"][0].isdigit() else "Where"}</b><p>{d["high"]}</p></div></div></article>')


START = [('You have never held a remote', 1, 'Start at lesson 1 and go down the list.'), ('You can hover, but turning confuses you', 5, 'Lessons 5 to 7 are about which way the drone is facing.'),
         ('You fly already and want better footage', 8, 'Orbits in lesson 8, the zoom shot in lesson 13, a moving car in lesson 15.'), ('You want to know what to do when something goes wrong', 11, 'No GPS in lesson 11, Return to Home in lesson 12.')]
ASKED = [
    ('Can you learn to fly a drone online?', 'The stick work, yes. Your thumbs learn the same movements, and you can repeat a mistake as often as you like. Judging distance against a real sky, wind on your face and people nearby are things you only learn outside.'),
    ('How long does it take?', f'All {COUNT} lessons take about {MINUTES} minutes once. Do not count the hours, though. Repeat a lesson until you have flown it cleanly three times in a row, then take the next one.'),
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
    begin = ''.join(f'<li><b>{a}</b><span>{b} <a href="#lesson-{k}">See lesson {k}</a></span></li>' for a, k, b in START)
    lead = lesson_maps.MAPS[8]
    return ('<div class="wrap lead-grid">' + intro(f'{COUNT} drone flying lessons you can play right now',
                  'You can learn the stick work of a camera drone online, for free, before you own one. Each lesson is one short flight in the browser, and a coach on screen shows which stick to move next.',
                  button('Start lesson 1', app(lesson=1)))
            + f'<figure class="map"><div class="plate">{picture("map-" + lead["base"], "(min-width: 1500px) 440px, (min-width: 901px) 32vw, 92vw", first=True)}{lesson_maps.svg(8, "on").replace("<svg ", "<svg preserveAspectRatio=\'xMidYMid slice\' ", 1)}</div><figcaption>Lesson 8, from above: {lead["caption"][0].lower() + lead["caption"][1:]}</figcaption></figure></div>'
            + flight_bar(p, [(g.lower(), g) for g, *_ in LESSONS] + [('asked', 'Questions')], name='Lessons', go=app(lesson=1))
            + f'<section class="wrap band" aria-labelledby="where"><h2 id="where">Where to start</h2><ul class="start-at">{begin}</ul></section>\n{groups}'
            + f'<section class="band" aria-labelledby="asked"><div class="wrap"><h2 id="asked">Before you start</h2>{qa(ASKED)}</div></section>'
            + sources(p, [], ('controls/', 'guides/drone-maneuvers/', 'guides/first-drone-flight/', 'download/', 'features/'))
            + f'<script src="{script("pages.js")}" defer></script>')
