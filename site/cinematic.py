# Eight camera moves. Clips, paths, sticks and most numbers come from the same recorded flights: game/site-shots/shoot_guides.py.
from pages import page
from layout import article, article_ld, table, qa, practise, button, link, app
from guide_art import frame, shot, facts, slider, paper
from flight_guides import MANUAL, HUB, PUBLISHED
from guide_kit import TODAY

H = 'Eight cinematic drone moves'
SHEET = 'guides/cinematic-drone-moves/cinematic-drone-moves-cheat-sheet.pdf'


def sp(v): return f'{v:.1f} m/s'
def angle(a, step=5): return f'{step * round(a / step)}°'.replace('-', '−')   # as DJI Fly shows it: 0° is level, −90° is straight down
def tilt(a, b): return f'{angle(a, 1)}, held still' if abs(a - b) < 1.5 else f'{angle(a)} to {angle(b)}'


# id, name, one line for the sheet, view, thing in the picture, what the sticks do, what to watch, lesson, turn of the map
MOVES = [
    ('push', 'Push in', 'Fly straight towards the subject.', 'side', 'church', 'Push the right stick forwards about two-thirds of the way.',
     'Line up the church before you start. Keep the camera steady as the building fills the frame.', 'Turning during the approach makes the frame swing. Check your line first and leave room to brake.', (13, 'Frame the church in lesson 13'), 0),
    ('pull', 'Pull back and up', 'Climb as you fly backwards.', 'side', 'person', 'Pull the right stick back as you push the left stick up.',
     'This shot, often called a dronie, starts with a person and pulls back to reveal the landscape. Tilt the camera down slightly as you climb.', 'The camera faces away from the flight path. Check the space behind and above the drone before moving.', (3, 'Practise smooth climbs in lesson 3'), 0),
    ('reveal', 'Reveal', 'Fly forwards and tilt the camera up.', 'side', 'shore', 'Push the right stick forwards and the left slightly up. Tilt up slowly.',
     'Start with the camera angled down at the grass or water. As the drone moves forwards, tilt up to reveal the horizon.', 'A sudden stop at the end of the tilt jars the shot. Ease off the gimbal dial as the horizon comes into view.', (13, 'Practise camera tilt in lesson 13'), 0),
    ('orbit', 'Orbit', 'Slide one way and turn the other.', 'above', 'tower', 'Move the right stick right and slightly forwards. Turn left gently.',
     'Slide around the tower while turning the nose towards it. Keep the tower in the centre of the frame as the background moves.', 'Too many corrections can make the tower wobble across the frame. Adjust the turn slightly and watch the result.', (8, 'Orbit the water tower in lesson 8'), 0),
    ('spiral', 'Rising spiral', 'Climb as you orbit.', 'above', 'tower', 'Slide left and slightly forwards. Move the left stick up and right. Tilt down.',
     'Start with a steady orbit. Add a climb, then tilt the camera down as you rise to keep the tower in view.', 'Starting all three movements together makes it hard to spot what went wrong. Practise the orbit first.', (8, 'Practise the orbit in lesson 8'), 0),
    ('track', 'Tracking shot', 'Follow a moving subject.', 'above', 'car', 'Push the right stick forwards and adjust it to match the car’s speed.',
     'Follow the simulated car at a steady distance. Match its speed so the car stays in the same part of the frame.', 'Watching the car alone can make you miss a cable or a crossing. Check the route ahead and keep this street exercise in the simulator.', (15, 'Follow the car in lesson 15'), 90),
    ('down', 'Top-down', 'Look straight down, climb and turn.', 'side', 'street', 'Tilt straight down. Move the left stick up and slightly right.',
     'Point the camera straight down at a pattern on the ground. Climb and turn slowly to reveal more of the scene.', 'Sideways drift pulls the pattern off centre. Line up over a fixed point and keep the right stick centred.', (10, 'Line up over the pad in lesson 10'), 0),
    ('over', 'Fly-over', 'Fly over the subject while tilting the camera down.', 'side', 'church', 'Push the right stick forwards. Tilt the camera steadily down.',
     'Approach the church from above. Tilt the camera down until the roof is directly below the drone.', 'Check the height of the spire before starting. Leave plenty of clearance and keep the flight path away from people.', (13, 'Practise framing the church in lesson 13'), 0),
]


def numbers(k):
    """The measured figures of one recorded flight, in words."""
    f = facts(k); height = f'{f["from"]:.0f} m' if abs(f['climb']) < .05 else f'{f["from"]:.0f} to {f["to"]:.0f} m, {sp(abs(f["climb"]))} up'
    out = ([('Speed', sp(f['speed']))] if f['speed'] > .2 else []) + [('Height', height), ('Camera', tilt(f['tilt0'], f['tilt1']))]
    if k in ('orbit', 'spiral'): out.append(('Circle', f'{f["radius"]:.0f} m radius, turning {f["yaw"]:.0f}° a second'))
    elif k == 'down': out.append(('Turn', f'{f["yaw"]:.0f}° a second'))
    elif k == 'track': out += [('Distance', f'{f["radius"]:.0f} m behind the car'), ('Mode', 'Normal')]
    return out


@page('guides/cinematic-drone-moves/', '8 Cinematic Drone Shots and How to Fly Them',
      'Learn eight drone camera moves with clips, flight paths, stick positions and a printable guide. Practise each skill in the free simulator.',
      crumb='Cinematic drone moves', parents=HUB, group='guides', order=170, updated=TODAY, image='og-moves',
      teaser='Learn eight shots with video clips and diagrams of the flight path and controls.', schema=lambda p: [article_ld(p, H, PUBLISHED)])
def moves(p):
    sections = [('before', 'Before you press record', f'''
<p>These clips show flights in the simulator. The line traces the flight path. The circles show the average positions of the left and right sticks in Mode 2. Camera tilt runs from 0° at the horizon to −90° straight down.</p>
<ul><li><strong>Start in Cine mode.</strong> It limits speed to 5 m/s and softens turns. The car in the tracking shot moves faster, so that clip uses Normal. {link('guides/mavic-3-flight-modes/', 'Compare flight modes', '')}</li>
<li><strong>Check the whole route.</strong> Before an outdoor flight, look for wires, branches and people from the ground. Keep the drone in sight throughout.</li>
<li><strong>Rehearse in free flight.</strong> The linked lessons teach individual skills. Use free flight to put them together and record your own clip.</li>
<li><strong>Allow time for editing.</strong> Start moving before you record. Leave a few seconds of steady movement at each end of the shot.</li></ul>''')]
    for i, (k, name, _, view, thing, hands, why, mistake, (n, words), turn) in enumerate(MOVES, 1):
        rows = [('Sticks', hands), *numbers(k), ('Watch for', mistake)]
        sections.append((k, f'{i}. {name}', f'<p>{why}</p>{shot(k, name, view, thing, rows, turn)}{practise((n, words))}'))
        if k == 'orbit':
            laps = [(f'{r} m', *[f'{v / r * 57.2958:.1f}°/s, {2 * 3.14159 * r / v:.0f}\u00a0s' for v in (1.5, 3, 5)]) for r in (10, 15, 20, 30)]
            sections.append(('orbit-speed', 'How fast to turn during an orbit', f'''
<p>For a steady orbit, divide sideways speed in metres per second by the horizontal distance to the subject in metres. Multiply by 57.3 to get the approximate turn rate in degrees per second. Try the sliders below.</p>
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
<div class="g-orbit-tools"><div class="g-ranges g-live">{slider('Orbit radius', 5, 60, 20, ' m')}{slider('Sideways speed', .5, 5, 3, ' m/s', .5)}</div>
<dl class="g-sum g-read" aria-live="polite"><div><dt>Turn</dt><dd>8.6° a second</dd></div><div><dt>One full circle</dt><dd>42 seconds</dd></div></dl><button class="g-btn g-live" type="button">Fly the orbit</button></div></div>
{table(('Radius', 'At 1.5 m/s', 'At 3 m/s', 'At 5 m/s'), laps, 'Each cell shows the turn rate and the time for one complete orbit.')}
<p>At 3 m/s, doubling the radius from 10 to 20 m halves the turn rate. For a gentler shot, slow down or widen the orbit if you have room.</p>'''))
    sections += [('sheet', 'Printable shot guide', f'''
{paper(SHEET, "All eight shots on one page", "Print the flight paths, stick positions, speeds and camera angles on A4 or US Letter paper.", "guides/cinematic-drone-moves/cinematic-drone-moves-cheat-sheet.webp")}'''),
        ('questions', 'Questions', qa([
            ('How fast should I fly for a cinematic shot?', 'Try 1 to 3 m/s in Cine mode. Nearby objects move across the frame quickly, so slow down for close views. The top speed in Cine is 5 m/s.'),
            ('What is a dronie?', 'A shot that starts on a person and reveals the surroundings as the drone flies backwards and climbs. See move 2.'),
            ('Can the drone fly these by itself?', 'The real Mavic 3 has Dronie, Circle and Helix QuickShots, similar to moves 2, 4 and 5. In the simulator you fly each shot manually.'),
            ('Which move should I learn first?', 'Start with the push-in. It uses one stick and teaches you to line up before moving. Practise a steady orbit before adding a climb.'),
            ('Why is my footage jerky?', 'Abrupt stick movements can jolt the shot. Try Cine mode and ease the sticks away from the centre and back again.')]))]
    return frame(article(p, H,
        'Watch each shot, trace the flight path and check the stick positions. Start with a slow push towards the village church.',
        sections, button('Practise in lesson 13', app(lesson=13)), 'guide-moves', [MANUAL], ['guides/mavic-3-flight-modes/', 'guides/drone-maneuvers/', 'guides/first-drone-flight/']))
