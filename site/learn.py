# The Lessons page. Heights, distances and times are the ones in src/parts/lessons.js; the target times are read from there.
import re
import inner_shots, lesson_maps, maneuvers
from drawings import sticks
from media import picture
from pages import page, SITE, HERE
from layout import ICON, intro, app, button, link, esc, qa, flight_bar, script, LD
from inner import sources
from facts import LESSONS, COUNT, MINUTES, DRAWN

GUIDES = {
    'moves': ('guides/drone-maneuvers/', '12 printable flight drills'),
    'atti': ('guides/atti-mode/', 'ATTI mode explained'),
    'rth': ('guides/return-to-home/', 'How Return to Home works'),
    'first': ('guides/first-drone-flight/', 'Plan your first outdoor flight'),
    'cine': ('guides/cinematic-drone-moves/', 'Eight camera moves'),
    'modes': ('guides/mode-1-vs-mode-2/', 'Compare stick modes'),
    'speed': ('guides/mavic-3-flight-modes/', 'Cine, Normal and Sport'),
    'remote': ('controls/', 'Remote control guide'),
    'tests': ('guides/drone-test-flying-skills/', 'Flight test manoeuvres'),
}

# One entry per lesson: what you have to do, left stick, right stick, the mistake to look out for, height, related pages.
UD, LR, ALL = ('up', 'down'), ('left', 'right'), ('up', 'down', 'left', 'right')
DETAIL = [
    dict(goal='Switch to Normal mode, try both sticks, tilt and level the camera, then test the brake. The motors stay locked.', L=ALL, R=ALL,
         slip='Look for the pause symbol on the left. Press Space on a keyboard or tap Hover on a touchscreen.', high='On the ground', more=['remote', 'modes']),
    dict(goal='Start the motors, climb to 2–4 m and hover inside the blue zone for 5 seconds. After landing, keep the throttle fully down for 1.5 seconds to stop the motors.', L=UD, R=(),
         slip='Let both sticks return to the centre once you reach the zone. GPS helps the drone hold its position.', high='2 to 4 m', more=['first']),
    dict(goal='Climb to 10 m and stay between 9 and 11 m for 3 seconds. Turn a full circle to the right, then to the left. Descend to 3 m, hover for 2 seconds and land on the pad.', L=ALL, R=(),
         slip='Ease off the throttle just before 10 m. The drone takes a moment to stop climbing.', high='3 to 10 m', more=['moves']),
    dict(goal='Fly through five rings at 4 m without turning. Go forwards, left, right, backwards and left again, then land on the pad.', L=UD, R=ALL,
         slip='Keep the nose pointing north. The simulator warns you if you turn more than 25° either way.', high='4 m', more=['moves']),
    dict(goal='In Pilot view, watch from the ground as you fly a 25 m square at a height of 5 m. Keep the tail facing you and visit A, B, C, D and A again.', L=UD, R=ALL,
         slip='Stop above each cone before changing direction. Aim for the blue zone above the next cone.', high='5 m', more=['moves']),
    dict(goal='Fly the square again at 6 m. This time, turn to face each corner before moving forwards. The trainer shows how much of the flight you spend flying nose first.', L=ALL, R=('up',),
         slip='Stop at each corner, turn until the next marker is straight ahead, then move forwards.', high='6 m', more=['moves']),
    dict(goal='The drone starts in the air, facing you. Fly to L, R, 1 and 2 in order. Hover at marker 2 for 5 seconds, then land there.', L=('down',), R=ALL,
         slip='The drone’s right is your left. From R, slide back to the centre before flying forwards to marker 1.', high='4 m', more=['moves', 'tests']),
    dict(goal='Climb to 18 m to clear the trees and fly to marker S. Circle the water tower once, keeping the nose pointed at it and staying 10–28 m away.', L=('up', 'down', 'left'), R=('up', 'right'),
         slip='Slide right while turning gently to the left. Cine mode gives you more time to keep the tower in view.', high='18 m', more=['moves', 'cine']),
    dict(goal='Climb to 5 m and fly through seven blue rings in order. Each ring is 4.8 m across.', L=ALL, R=('up',),
         slip='Release the controls to slow down before each turn. Face the next ring before flying forwards.', high='5 m', more=['moves']),
    dict(goal='Climb above 12 m and fly to the clubhouse. Land within 1.2 m of the H on the roof. Take off again and land within 1 m of the H on the home pad.', L=UD, R=ALL,
         slip='Switch to Drone camera and look straight down to line up with the rooftop pad. Watch for the air conditioning unit.', high='8 to 14 m', more=['tests']),
    dict(goal='Without GPS, steer against the wind to spend a total of 15 seconds in zone 1. Fly upwind to zone 2, then land within 2 m of the H on the home pad.', L=UD, R=ALL,
         slip='The drone keeps drifting when you release the sticks. Steer briefly against the drift to slow down before descending.', high='5 m', more=['atti']),
    dict(goal='Fly to marker F at 25 m and start Return to Home. The usual return height in this lesson is 40 m. Cancel on the way back, then restart the return and let the drone land.', L=('up',), R=('up', 'right'),
         slip='Once the drone starts flying home, press Space or tap Cancel. To send it home again, hold H or the return button for one second.', high='25 to 40 m', more=['rth']),
    dict(goal='Select Cine mode and switch to Drone camera. Climb to 15–35 m, turn towards the village church and take a photo with the church in the centre of the frame.', L=ALL, R=(),
         slip='Start at 1× zoom. Line up the blue diamond with the crosshair before zooming in. At 28×, a small turn can move the church out of frame.', high='15 to 35 m', more=['cine', 'speed']),
    dict(goal='Follow four rings along the avenue. Fly under the first string of lights, climb over the second and reach 20 m at the last ring. Return home without flying over people.', L=UD, R=('up',),
         slip='The sensors miss thin cables. Descend to 5.4 m before the first cable, stop at ring 2 and climb to 13 m before continuing.', high='5.4 to 20 m', more=[]),
    dict(goal='Climb above the cables, then stay 8–25 m behind the marked car for a total of 20 seconds. Slow down when it stops at a red light.', L=UD, R=ALL,
         slip='Aim for a height of 14 m. The timer pauses if you get too low, move ahead of the car or leave the distance range.', high='13 to 18 m', more=['cine']),
    dict(goal='Climb to 12 m to clear the lamps and trees. Stop at A, face the brick wall and descend to 7 m for the first photo. Take two more at 14 m and 21 m.', L=('up', 'down', 'right'), R=ALL,
         slip='Keep the camera level. Between photos, climb straight up without moving closer to the wall.', high='7, 14 and 21 m', more=[]),
]
assert len(DETAIL) == COUNT
STILL = {1: 'remote-front'}                              # lessons shown with a picture instead of a map
SIDE = {2: 'hover', 3: 'yaw', 13: 'cine'}                # lessons that go up rather than along: the moving drawing says more than a map


def course():
    """Target time and the condition for the third star, from the simulator's own table."""
    text = (HERE.parent / 'src/parts/lessons.js').read_text(encoding='utf-8')
    table = re.search(r'const COURSE_INFO = \{(.*?)\};', text, re.S)[1]; out = {}
    for name, body in re.findall(r'(\w+): \{([^}]*)\}', table):
        third = 'keep clear of people' if 'people' in body else 'leave the extra hints closed' if 'free' in body else 'land within 0.60 m of the H on the home pad'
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
            f'<details class="criteria"><summary>Tips and scoring</summary><dl><dt>Tip</dt><dd>{d["slip"]}</dd><dt>Three stars</dt><dd>Finish the lesson in under {par // 60}:{par % 60:02d} and {third}.</dd></dl></details>'
            f'<div class="acts"><a class="btn go" href="{app(lesson=n)}">{ICON["play"]}Fly lesson {n}</a>{near}</div></div>'
            f'<div class="aside"><div>{sticks(d["L"], d["R"])}<p>{moves(d["L"], d["R"])}</p></div><div><b>{"Height" if d["high"][0].isdigit() else "Where"}</b><p>{d["high"]}</p></div></div></article>')


START = [('Learn the controls', 1), ('Practise turns', 3), ('Orbit the tower', 8), ('Fly without GPS', 11)]
ASKED = [
    ('What can I learn in a drone simulator?', 'Practise moving the sticks, judging when to brake and steering when the drone faces you. Real flights also require practice judging distance, reading the wind and watching your surroundings.'),
    ('How long do the lessons take?', f'Allow about {MINUTES} minutes to fly all {COUNT} lessons once. You can repeat any lesson as often as you like.'),
    ('Do I need a drone or a remote?', 'No. You can use a keyboard, touch controls or a compatible gamepad.'),
    ('Will these lessons help me fly another drone?', 'If your drone uses Mode 2, the basic stick movements will be familiar. This simulator models the Mavic 3 and its RC-N1 remote. Other drones may turn, brake or respond to obstacles differently.'),
    ('Can I earn a pilot certificate here?', 'No. The stars and times track your progress in the simulator. The trainer does not issue a pilot certificate.'),
]


@page('lessons/', f'Learn to fly a drone online in {COUNT} free lessons',
      f'Practise take-offs, turns and landings in {COUNT} free browser lessons. Fly a figure eight, orbit a water tower and steer in a crosswind without GPS.',
      crumb='Lessons', group='learn', nav='Lessons', order=10, updated='2026-12-30', teaser=f'{COUNT} short flights, from learning the controls to taking aerial photos.', image='og-lessons',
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
    return (intro(f'Learn to fly in {COUNT} lessons', 'Start with the remote or choose a skill to practise. The diagrams show Mode 2. In flight, hints follow your chosen stick layout.',
                  button('Start lesson 1', app(lesson=1)) + button('Choose a lesson', '#where', 'more'), 'place-valley')
            + flight_bar(p, [(g.lower(), g) for g, *_ in LESSONS] + [('asked', 'Questions')], name='Lessons')
            + f'<section class="wrap band quick-start" aria-labelledby="where"><h2 id="where">Pick a starting point</h2><ul class="start-at">{begin}</ul></section>\n{groups}'
            + f'<section class="band" aria-labelledby="asked"><div class="wrap"><h2 id="asked">Questions about the lessons</h2>{qa(ASKED)}</div></section>'
            + sources(p, [], ('controls/', 'guides/drone-maneuvers/', 'guides/first-drone-flight/', 'download/', 'features/'))
            + f'<script src="{script("pages.js")}" defer></script>')
