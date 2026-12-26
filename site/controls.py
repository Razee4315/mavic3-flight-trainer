# The Controls page, and the stick demo it shares with the Ukrainian page.
# Everything said about the real remote is in DJI's Mavic 3 User Manual v2.3, on the printed pages named under Sources.
import json
import inner_shots
from drawings import start_motors
from media import SHOTS, picture
from pages import page
from layout import intro, table, app, button, key, link, exists, esc, flight_bar, script
from inner import sources, manual, MANUAL_PAGE

# side, control in the picture, height of its label (0 to 1), name, what it does
FRONT = [
    ('l', 'phone', .25, 'Your phone', 'It is the screen. The RC-N1 has none of its own.'),
    ('l', 'fn', .46, 'Fn button', 'You choose its job in the DJI Fly app.'),
    ('l', 'stickL', .61, 'Left stick', 'Climb, descend and turn.'),
    ('l', 'rth', .78, 'Pause and Return to Home', 'Press to stop in the air. Hold to come home.'),
    ('r', 'toggle', .40, 'Photo/Video', 'Changes what the shutter button does.'),
    ('r', 'stickR', .53, 'Right stick', 'Forward, back and sideways.'),
    ('r', 'power', .66, 'Power', 'Press for the charge. Press, then hold, to switch on.'),
    ('r', 'mode', .80, 'Cine, Normal, Sport', 'Slow, normal and fast.'),
    ('r', 'leds', .92, 'Battery lights', 'The charge of the remote, not of the drone.'),
]
EDGE = [
    ('l', 'shutter', .52, 'Shutter and record', 'Under your right index finger. Takes a photo, or starts and stops a video.'),
    ('r', 'dial', .52, 'Gimbal wheel', 'Under your left index finger. Tilts the camera up and down.'),
]


def parts(name, labels, share, cls='', sizes='(min-width: 1500px) 760px, (min-width: 1240px) 52vw, (min-width: 600px) 560px, 92vw', first=False):
    """A picture of the remote with a line from every label to its control. On phones the lines become numbers."""
    s = SHOTS[name]; W = 1360; w = W * share; h = w * s.h / s.w; left = (W - w) / 2; lines = dots = items = ''; n = 0
    edge = {'l': W * (.2205 if not cls else .245), 'r': W * (.7795 if not cls else .755)}
    for side, k, y, title, text in labels:
        if k not in s.points: continue
        n += 1; x, py = left + s.points[k][0] * w, s.points[k][1] * h; ly = y * h; way = 1 if side == 'l' else -1
        bend = x - way * min(abs(py - ly), abs(x - edge[side]))   # level first, then straight to the control
        lines += f'<path d="M{edge[side]:.0f} {ly:.0f}H{bend:.0f}L{x:.0f} {py:.0f}"/><circle cx="{x:.0f}" cy="{py:.0f}" r="7"/>'
        dots += f'<i class="dot" style="left:{s.points[k][0] * 100:.2f}%;top:{s.points[k][1] * 100:.2f}%">{n}</i>'
        items += f'<li class="{side}" style="--y:{y * 100:.1f}%"><b>{title}</b><span>{text}</span></li>'
    return (f'<div class="parts{" " + cls if cls else ""}"><div class="pic">{picture(name, sizes, first=first)}<span aria-hidden="true">{dots}</span></div>'
            f'<svg class="lines" viewBox="0 0 {W} {h:.0f}" aria-hidden="true">{lines}</svg><ol>{items}</ol></div>')


SAY = {'thr': ['Throttle down: it descends.', 'Throttle up: it climbs.'], 'yaw': ['Yaw left: it turns on the spot.', 'Yaw right: it turns on the spot.'],
       'pit': ['Pitch back: it backs away.', 'Pitch forward: it flies where the nose points.'], 'rol': ['Roll left: it slides sideways.', 'Roll right: it slides sideways.'],
       'facing': {'rol': ['Its left is your right, because it is facing you.', 'Its right is your left, because it is facing you.'], 'pit': ['It backs away from you.', 'Forward now means towards you.']},
       'hover': 'Hands off: it holds its place.', 'brake': 'You let go, so it brakes by itself.', 'height': 'Height', 'unit': 'm', 'touch': 'Push a stick and see what the drone does.', 'turn': ['Turn it to face you', 'Turn it away from you']}
WORDS = {'you': 'You stand here', 'left': 'Left stick', 'right': 'Right stick', 'keysL': 'Left stick: up and down climbs and descends, sideways turns. Use the W, A, S and D keys.',
         'keysR': 'Right stick: forward, back and sideways. Use the arrow keys.', 'start': 'Drag a stick, or select one and use the keys.',
         'thr': ('Throttle', 'Climb and descend'), 'yaw': ('Yaw', 'Turn on the spot'), 'pit': ('Pitch', 'Forward and back'), 'rol': ('Roll', 'Slide sideways')}


def demo(words=WORDS, say=SAY):
    """Fly a drone over the training field with two sticks. docs/assets/fly.js moves it."""
    pad = lambda s, name, what: f'<div class="stick" data-pad="{s}" data-label="{what}"><i></i><span>{name}</span></div>'
    li = lambda m, *k: f'<li data-m="{m}">{words[m][0]}<span>{words[m][1]}</span><div>{key(*k)}</div></li>'
    craft = picture('drone-top', '116px', alt='')
    return (f'<div class="fly" data-say="{esc(json.dumps(say, ensure_ascii=False))}"><div class="field"><div class="ground">{picture("map-field", "(min-width: 701px) 94vw, 184vw", alt="")}</div>'
            f'<div class="shade" aria-hidden="true">{craft}</div><div class="craft" aria-hidden="true">{craft}</div><span class="you">{words["you"]}</span></div>'
            f'<div class="says"><b aria-live="polite">{words["start"]}</b><span class="mono"></span><button class="turn" type="button">{say["turn"][0]}</button></div>'
            f'<div class="deck">{pad("L", words["left"], words["keysL"])}<ul class="moves">{li("thr", "W", "S")}{li("yaw", "A", "D")}</ul><ul class="moves right">{li("pit", "up", "down")}{li("rol", "left", "right")}</ul>{pad("R", words["right"], words["keysR"])}</div></div>'
            f'<script src="{script("fly.js")}" defer></script>')


BUTTONS = [
    ('Left stick', 'Up and down: climb and descend. Sideways: turn on the spot.', key('W', 'S') + ' ' + key('A', 'D')),
    ('Right stick', 'Up and down: fly forward and back. Sideways: slide left and right.', key('up', 'down') + ' ' + key('left', 'right')),
    ('Cine, Normal, Sport switch', 'Top speed 5, 15 or 21 m/s. In Sport the obstacle sensors are off.', key('1', '2', '3')),
    ('Pause and Return to Home', 'Press once: brake and hover. It also stops a Return to Home or an automatic landing. Hold until it beeps: the drone flies home and lands.', key('Space') + ' and hold ' + key('H')),
    ('Fn button', 'As delivered, one press switches the light under the drone, and two presses level the camera or point it down. Hold it and roll the wheel to zoom in Explore mode.', key('F') + ' levels the camera or points it down with one press'),
    ('Photo/Video button', 'Switches between photo and video.', key('V')),
    ('Shutter and record button', 'Takes a photo, or starts and stops a video.', key('P')),
    ('Gimbal wheel', 'Tilts the camera.', key('Q', 'E')),
    ('Power button', 'Press once to see the charge. Press again and hold to switch the remote on or off.', 'Works on the 3D remote'),
    ('Phone holder and cable', 'Your phone runs DJI Fly and shows the picture. The end of the cable with the phone symbol goes into the phone.', 'The phone in the 3D remote shows the live picture'),
    ('USB-C port on the lower edge', 'Charges the remote and connects it to a computer.', 'Not used'),
]
KEYS = [
    ('Left stick', key('W', 'A', 'S', 'D'), 'Left stick'),
    ('Right stick', key('up', 'left', 'down', 'right') + ' or ' + key('I', 'J', 'K', 'L'), 'Right stick'),
    ('Take off or land by itself', 'Hold ' + key('T'), 'Hold Start'),
    ('Start or stop the motors by hand', 'Hold ' + key('X') + ', or ' + key('S', 'D') + ' with ' + key('down', 'left'), 'Both sticks down and in'),
    ('Pause: stop and hover', key('Space'), 'Tap B'), ('Return to Home', 'Hold ' + key('H'), 'Hold B'),
    ('Cine, Normal, Sport', key('1', '2', '3'), 'D-pad left, up, right'), ('Tilt the camera up, down', key('Q', 'E'), 'LT and RT'),
    ('Camera level or straight down', 'Tap ' + key('F'), 'LB'), ('Zoom, 1x to 28x', key('Z') + ', or hold ' + key('F') + ' with ' + key('Q', 'E'), 'RB'),
    ('Photo, or start and stop a video', key('P'), 'A'), ('Switch between photo and video', key('V'), 'X'),
    ('Next view', key('C'), 'Y'), ('Camera picture only', key('B'), 'None'), ('Time of day', key('N'), 'None'), ('Show or hide the 3D remote', key('M'), 'None'),
    ('Gentle input, about a third', 'Hold ' + key('Shift'), 'Push the stick less'), ('Start over', key('R'), 'None'), ('Menu', key('Esc'), 'Back or Select'),
    ('In menus: move, press, go back', key('Tab', 'Enter', 'Esc'), 'D-pad, A, B'),
]
MODES = [('Mode 2, the default', 'Climb and descend, turn', 'Forward and back, slide'), ('Mode 1', 'Forward and back, turn', 'Climb and descend, slide'), ('Mode 3', 'Forward and back, slide', 'Climb and descend, turn')]


@page('controls/', 'DJI RC-N1 Controls: Every Stick, Button and Switch',
      'A plain guide to the DJI RC-N1 remote: both sticks, the C/N/S switch, Pause and Return to Home, Fn, the gimbal dial and the shutter. With a live demo.',
      crumb='Controls', group='learn', nav='Controls', order=20, updated='2026-12-26', teaser='The RC-N1 remote with every control named, and a drone to try the sticks on.', image='og-controls')
def controls(p):
    guide = 'guides/mode-1-vs-mode-2/'
    return (intro('DJI RC-N1 controls in plain English',
                  'The left stick makes the drone climb, descend and turn. The right stick flies it forward, back and sideways. One switch sets the speed, one button stops the drone or calls it home, and a wheel tilts the camera.',
                  button('Try them in lesson 1', app(lesson=1)) + button('Or on this page', '#sticks', 'more'))
            + f'<div class="wrap">{parts("remote-front", FRONT, .559, first=True)}</div>\n'
            + flight_bar(p, [('sticks', 'Sticks'), ('buttons', 'Buttons'), ('motors', 'Motors'), ('keyboard', 'Keyboard'), ('stick-modes', 'Stick modes')], name='Controls', go=app(lesson=1))
            + f'''
<section class="band" aria-labelledby="sticks"><div class="wrap">
<h2 id="sticks">Two sticks, four words</h2>
<p class="big-p">Manuals say throttle, yaw, pitch and roll. Push a stick below and see which is which. Let go, and the drone stops by itself, as it does with GPS on the real one.</p>
{demo()}
<p>Now press “Turn it to face you” and slide it to a side. Left and right swap over, and it takes practice before that feels natural. {button('Practise it in lesson 7', app(lesson=7), 'more')}</p>
</div></section>
<section class="band" aria-labelledby="buttons"><div class="wrap">
<h2 id="buttons">What every button does</h2>
<p>First what it does on the real remote with a Mavic 3, then the key for the same thing in the simulator.</p>
<div class="stacked" style="--b:'In the simulator: '">{table(('Control', 'On the real RC-N1', 'In the simulator'), BUTTONS, label='The controls of the RC-N1')}</div>
</div></section>
<section class="band flush" aria-labelledby="edge"><div class="wrap">
<h2 id="edge">Two controls you cannot see while flying</h2>
<p>They sit on the far edge, behind the phone. Here the phone is out of its holder and you are looking from its side, so left and right are swapped.</p>
{parts('remote-edge', EDGE, .74, 'edge', '(min-width: 1500px) 1010px, (min-width: 1240px) 70vw, (min-width: 600px) 560px, 92vw')}
</div></section>
<section class="band dark" aria-labelledby="motors"><div class="wrap split">
<div><h2 id="motors">Starting and stopping the motors</h2>
<p>Pull both sticks into their lower inner corners, or both into the outer ones, and let go as soon as the propellers turn. Then push the left stick up, gently, to lift off.</p>
<p>After landing, hold the left stick down. The motors stop after about a second.</p>
<p>In the air the same corner command is for emergencies only. It stops the motors, and the drone falls.</p>
<p>You can also skip it: hold the take-off button in DJI Fly, or {key('T')} in the simulator. The drone climbs to 1.2 m and waits there.</p>
{button('Start the motors in lesson 2', app(lesson=2), 'more')}</div>
{start_motors('Left stick: down and in', 'Right stick: down and in', 'Both sticks pulled down and inward: the left stick down and right, the right stick down and left')}
</div></section>
<section class="band" aria-labelledby="keyboard"><div class="wrap">
<h2 id="keyboard">Keyboard and gamepad</h2>
<p>You need neither the remote nor a gamepad: every control has a key. Xbox and PlayStation pads work as soon as you press a button on them. With a mouse, drag the sticks of the 3D remote. On a phone or tablet, two sticks appear on the screen.</p>
{table(('Action', 'Keyboard', 'Gamepad'), KEYS, label='Keys and gamepad buttons in the simulator')}
</div></section>
<section class="band" aria-labelledby="stick-modes"><div class="wrap">
<h2 id="stick-modes">Stick modes 1, 2 and 3</h2>
<p>A stick mode decides which hand does what. The RC-N1 arrives in Mode 2, and everything on this page is Mode 2. Keep it unless your instructor or club flies another. On the real remote you change it in the DJI Fly app: open the settings, then Control, then the remote controller settings.</p>
{link(guide, 'Mode 1 or Mode 2, with a live demo') if exists(guide) else table(('Stick mode', 'Left stick', 'Right stick'), MODES, label='What each stick does in the three modes')}
</div></section>
<section class="band" aria-labelledby="own"><div class="wrap">
<h2 id="own">Using your own RC-N1</h2>
<p>A computer does not see the RC-N1 as a gamepad when you plug it in, so it cannot steer the simulator on its own. The buttons and sticks sit in the same places on the 3D remote, so your thumbs learn the right positions anyway.</p>
{link('rc-n1-simulator/', 'How to connect an RC-N1 to a computer')}
</div></section>
''' + sources(p, [manual('8, 11, 12, 57 to 60, 65, 74 and 75'), ("DJI's download page for the Mavic 3", MANUAL_PAGE)], ('lessons/', 'rc-n1-simulator/', 'guides/mode-1-vs-mode-2/', 'features/', 'faq/')))
