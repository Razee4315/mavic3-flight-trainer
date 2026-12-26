# Eight camera moves. Clips, paths, sticks and most numbers come from the same recorded flights: game/site-shots/shoot_guides.py.
from pages import page
from layout import article, article_ld, table, qa, practise, button, link, app
from guide_art import frame, shot, facts, slider, paper
from flight_guides import MANUAL, HUB, PUBLISHED

H = 'Eight cinematic drone moves'
SHEET = 'guides/cinematic-drone-moves/cinematic-drone-moves-cheat-sheet.pdf'


def sp(v): return f'{v:.1f} m/s'
def angle(a, step=5): return f'{step * round(a / step)}°'.replace('-', '−')   # as DJI Fly shows it: 0° is level, −90° is straight down
def tilt(a, b): return f'{angle(a, 1)}, held still' if abs(a - b) < 1.5 else f'{angle(a)} to {angle(b)}'


# id, name, one line for the sheet, view, thing in the picture, what the sticks do, what to watch, lesson, turn of the map
MOVES = [
    ('push', 'Push in', 'Forward, slowly, straight at the subject.', 'side', 'church', 'Right stick: forward, about two thirds. Nothing else.',
     'It says: look at this. Line up first, then start moving, and let the subject grow until the clip is long enough. A tree close to the lens at the start gives depth.', 'Starting before the nose is lined up. Any turn during a push in looks like a mistake.', (13, 'Practise the approach in lesson 13'), 0),
    ('pull', 'Pull back and up', 'Backwards and up, away from a person.', 'side', 'person', 'Right stick: back. Left stick: up. Both at the same time.',
     'Also called a dronie. It starts with a face and ends with the place. Good for a first or a last shot.', 'You fly backwards, where you cannot see. Look behind the drone first, and start with 40 m of clear air.', (3, 'Practise smooth climbs in lesson 3'), 0),
    ('reveal', 'Reveal', 'Forward, while the camera tilts up.', 'side', 'shore', 'Right stick: forward. Left stick: a touch up. Gimbal wheel: slowly up.',
     'Begin with the camera looking down at something plain, such as water or grass. As it comes up, the view opens.', 'Stopping the tilt too hard. Ease off the wheel just before the horizon reaches the upper third.', (13, 'Practise the gimbal wheel in lesson 13'), 0),
    ('orbit', 'Orbit', 'Sideways one way, turning the other way.', 'above', 'tower', 'Right stick: to the right. Left stick: a little to the left.',
     'Slide and turn at the same time, in opposite directions, and the subject stays in the middle while the background moves.', 'Correcting too much. If the subject drifts, change the turn slightly and wait a second before you change it again.', (8, 'Practise it in lesson 8'), 0),
    ('spiral', 'Rising spiral', 'An orbit that climbs.', 'above', 'tower', 'Right stick: to the left. Left stick: up, and a little to the right. Gimbal wheel: slowly down.',
     'An orbit that climbs: the left stick stays up while you circle. Tilt the camera down as you rise, so the subject stays in the picture.', 'Three things at once is a lot. Get the orbit steady first, then add the climb, then the tilt.', (8, 'Practise the orbit first, in lesson 8'), 0),
    ('track', 'Tracking shot', 'Behind or beside something that moves.', 'above', 'car', 'Right stick: forward, adjusted all the time to match the speed.',
     'Match the speed and keep the distance. The subject stands still in the picture and the world runs past.', 'Watching only the subject. Look at what comes next: cables, trees, crossings. Film people and cars only when they have agreed to it.', (15, 'Practise it in lesson 15'), 90),
    ('down', 'Top-down', 'Straight down, rising and turning.', 'side', 'street', 'Left stick: up, and a little to one side. Right stick: leave it alone.',
     'Point the camera straight down and the world becomes a pattern. Crossings, boats, fields and shadows work best.', 'Drifting sideways. Line up on a mark on the ground, and touch the left stick only.', (10, 'Practise the downward camera in lesson 10'), 0),
    ('over', 'Fly-over', 'Over the subject, with the camera tilting down.', 'side', 'church', 'Right stick: forward. Gimbal wheel: steadily down.',
     'Fly towards the subject from above and tilt the camera down to keep it in view as you pass.', 'Flying too low. Be well above the highest point before you start, and never do this over people.', (13, 'Practise forward and tilt in lesson 13'), 0),
]


def numbers(k):
    """The measured figures of one recorded flight, in words."""
    f = facts(k); height = f'{f["from"]:.0f} m' if abs(f['climb']) < .05 else f'{f["from"]:.0f} to {f["to"]:.0f} m, {sp(abs(f["climb"]))} up'
    out = ([('Speed', sp(f['speed']))] if f['speed'] > .2 else []) + [('Height', height), ('Camera', tilt(f['tilt0'], f['tilt1']))]
    if k in ('orbit', 'spiral'): out.append(('Circle', f'{f["radius"]:.0f} m out, turning {f["yaw"]:.0f}° a second'))
    elif k == 'down': out.append(('Turn', f'{f["yaw"]:.0f}° a second'))
    elif k == 'track': out += [('Distance', f'{f["radius"]:.0f} m behind the car'), ('Mode', 'Normal. The car is too fast for Cine')]
    return out


@page('guides/cinematic-drone-moves/', 'Cinematic Drone Moves: 8 Shots and Their Sticks',
      'Eight cinematic drone moves with the exact stick inputs, speed and height for each. Practise them in a free browser simulator and print the cheat sheet.',
      crumb='Cinematic drone moves', parents=HUB, group='guides', order=170, updated=PUBLISHED, image='og-moves',
      teaser='Eight shots with the sticks, speed and height for each.', schema=lambda p: [article_ld(p, H, PUBLISHED)])
def moves(p):
    sections = [('before', 'Before you press record', f'''
<p>Every clip below was flown in our simulator. The drawing shows the path of that same flight, and the two circles show where the sticks were: left stick on the left, right stick on the right, in Mode 2. The numbers were measured in the flight, so you can copy them. Camera angles are as DJI Fly shows them: 0° is level and −90° is straight down.</p>
<ul><li><strong>Switch to Cine mode.</strong> It limits the speed to 5 m/s and softens the sticks. Only the tracking shot needs Normal. {link('guides/mavic-3-flight-modes/', 'What each mode changes', '')}</li>
<li><strong>Move first, then record,</strong> and keep going for a few seconds after you think you are done. The cut needs that time.</li>
<li><strong>One change at a time.</strong> A steady push for ten seconds looks better than five clever corrections.</li>
<li><strong>Fly the path once without recording.</strong> That is when you find the wire.</li></ul>''')]
    for i, (k, name, _, view, thing, hands, why, mistake, (n, words), turn) in enumerate(MOVES, 1):
        rows = [('Sticks', hands), *numbers(k), ('Watch for', mistake)]
        sections.append((k, f'{i}. {name}', f'<p>{why}</p>{shot(k, name, view, thing, rows, turn)}{practise((n, words))}'))
        if k == 'orbit':
            laps = [(f'{r} m', *[f'{v / r * 57.2958:.1f}°, {2 * 3.14159 * r / v:.0f}\u00a0s' for v in (1.5, 3, 5)]) for r in (10, 15, 20, 30)]
            sections.append(('orbit-speed', 'How fast to turn on an orbit', f'''
<p>There is a simple sum behind a clean orbit. Divide your speed by your distance from the subject, multiply by 57, and you have the turn in degrees each second. Move the sliders to see it.</p>
<div class="g-demo g-orbit" data-demo="orbit">
<svg viewBox="-150 -138 300 276" role="img" aria-label="Flight path from above. The drone moves sideways and keeps the camera pointed at the subject.">
<circle class="g-track" r="83"/><path class="g-compass" d="M-121 0H121M0 -121V121"/>
<g class="g-orbiting">
<path class="g-field" d="M0 83L-30 0H30Z"/>
<path class="g-spoke" d="M0 83V0"/>
<g class="g-orbiter" transform="translate(0 83)">
<path class="g-indicator" d="M19 0h25m-6-5 6 5-6 5"/>
<path class="g-aircraft" d="M0-15L10 10 0 6-10 10Z"/>
</g></g>
<circle class="g-person" r="6"/><circle class="g-anchor" r="12"/>
</svg>
<div class="g-orbit-tools"><div class="g-ranges g-live">{slider('Distance from the subject', 5, 60, 20, ' m')}{slider('Speed sideways', .5, 5, 3, ' m/s', .5)}</div>
<dl class="g-sum g-read" aria-live="polite"><div><dt>Turn</dt><dd>8.6° a second</dd></div><div><dt>One full circle</dt><dd>42 seconds</dd></div></dl><button class="g-btn g-live" type="button">Fly the orbit</button></div></div>
{table(('Distance', 'At 1.5 m/s', 'At 3 m/s', 'At 5 m/s'), laps, 'Degrees to turn each second, and the time for one full circle.')}
<p>Close and fast needs a quick turn, and quick turns look nervous. If an orbit feels rushed, move further out before you slow down.</p>'''))
    sections += [('sheet', 'The cheat sheet', f'''
<p>All eight moves on one page, with the sticks and the numbers.</p>
{paper(SHEET, "Eight moves on paper", "Path, sticks, speed and camera angle for each move, for A4 or US Letter.", "guides/cinematic-drone-moves/cinematic-drone-moves-cheat-sheet.webp")}'''),
        ('questions', 'Questions', qa([
            ('How fast should I fly for a cinematic shot?', 'Between 1 and 5 m/s, which is what Cine mode allows on a Mavic 3. Slower when something is close to the lens, faster when everything is far away.'),
            ('What is a dronie?', 'A pull back and up that starts close to a person, usually you. Move 2 on this page.'),
            ('Can the drone fly these by itself?', 'Some of them. The Mavic 3 has QuickShots called Dronie, Circle and Helix, which are close to moves 2, 4 and 5. By hand you decide the speed, the timing and when to stop.'),
            ('Which move should I learn first?', 'The push in. It needs one stick and teaches you to line up before you move. Learn the orbit last, because both hands work at once.'),
            ('Why is my footage jerky?', 'Usually the sticks are pushed and released too quickly. Take two seconds to reach full speed and two seconds to stop, and use Cine mode.')]))]
    return frame(article(p, H,
        'Play each shot, follow its flight path and watch the sticks move in sync. Try one move at a time, starting with a slow push forward.',
        sections, button('Practise in lesson 13', app(lesson=13)), 'guide-moves', [MANUAL], ['guides/mavic-3-flight-modes/', 'guides/drone-maneuvers/', 'guides/first-drone-flight/']))
