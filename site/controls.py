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
    ('l', 'phone', .25, 'Your phone', 'Shows the camera view in DJI Fly.'),
    ('l', 'fn', .46, 'Fn button', 'Set its function in DJI Fly.'),
    ('l', 'stickL', .61, 'Left stick', 'Climb, descend and turn.'),
    ('l', 'rth', .78, 'Pause and Return to Home', 'Press to brake. Hold to return home.'),
    ('r', 'toggle', .40, 'Photo/video', 'Switch between photos and video.'),
    ('r', 'stickR', .53, 'Right stick', 'Fly forwards, backwards or sideways.'),
    ('r', 'power', .66, 'Power', 'Press once to check the charge.'),
    ('r', 'mode', .80, 'Flight mode', 'Choose Cine, Normal or Sport.'),
    ('r', 'leds', .92, 'Battery lights', 'Show the remote’s charge.'),
]
EDGE = [
    ('l', 'shutter', .52, 'Shutter and record', 'Use your right index finger to take a photo or start and stop recording.'),
    ('r', 'dial', .52, 'Gimbal dial', 'Use your left index finger to tilt the camera up or down.'),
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


SAY = {'thr': ['Throttle down to descend.', 'Throttle up to climb.'], 'yaw': ['Yaw left to turn the nose left.', 'Yaw right to turn the nose right.'],
       'pit': ['Pitch back to reverse.', 'Pitch forward to fly where the nose points.'], 'rol': ['Roll left to slide left.', 'Roll right to slide right.'],
       'facing': {'rol': ['The drone faces you, so its left is your right.', 'The drone faces you, so its right is your left.'], 'pit': ['Reversing takes the drone away from you.', 'Flying forwards brings the drone towards you.']},
       'hover': 'The drone is hovering.', 'brake': 'The drone is slowing to a hover.', 'height': 'Height', 'unit': 'm', 'touch': 'Drag a stick to move the drone.', 'turn': ['Turn it to face you', 'Turn it away from you']}
WORDS = {'you': 'You are here', 'left': 'Left stick', 'right': 'Right stick', 'keysL': 'Left stick. Use W to climb, S to descend, A to turn left and D to turn right.',
         'keysR': 'Right stick. Use the up and down arrows to fly forwards and backwards, and the left and right arrows to slide sideways.', 'start': 'Drag a stick or select one and use the keys shown.',
         'thr': ('Throttle', 'Climb and descend'), 'yaw': ('Yaw', 'Turn on the spot'), 'pit': ('Pitch', 'Forward and back'), 'rol': ('Roll', 'Slide sideways')}


def demo(words=WORDS, say=SAY, *, lang='en'):
    """Fly a drone over the training field with two sticks. docs/assets/fly.js moves it."""
    pad = lambda s, name, what: f'<div class="stick" data-pad="{s}" data-label="{what}"><i></i><span>{name}</span></div>'
    li = lambda m, *k: f'<li data-m="{m}">{words[m][0]}<span>{words[m][1]}</span><div>{key(*k, lang=lang)}</div></li>'
    craft = picture('drone-top', '116px', alt='')
    return (f'<div class="fly" data-say="{esc(json.dumps(say, ensure_ascii=False))}"><div class="field"><div class="ground">{picture("map-field", "(min-width: 701px) 94vw, 184vw", alt="")}</div>'
            f'<div class="shade" aria-hidden="true">{craft}</div><div class="craft" aria-hidden="true">{craft}</div><span class="you">{words["you"]}</span></div>'
            f'<div class="says"><b aria-live="polite">{words["start"]}</b><span class="mono"></span><button class="turn" type="button">{say["turn"][0]}</button></div>'
            f'<div class="deck">{pad("L", words["left"], words["keysL"])}<ul class="moves">{li("thr", "W", "S")}{li("yaw", "A", "D")}</ul><ul class="moves right">{li("pit", "up", "down")}{li("rol", "left", "right")}</ul>{pad("R", words["right"], words["keysR"])}</div></div>'
            f'<script src="{script("fly.js")}" defer></script>')


BUTTONS = [
    ('Left stick', 'Move up or down to climb or descend. Move left or right to turn.', key('W', 'S') + ' for height, ' + key('A', 'D') + ' to turn'),
    ('Right stick', 'Move up or down to fly forwards or backwards. Move left or right to slide sideways.', key('up', 'down') + ' for forward and back, ' + key('left', 'right') + ' to slide'),
    ('Flight mode switch', 'Select Cine, Normal or Sport. Sport disables obstacle avoidance.', key('1', '2', '3') + ' for Cine, Normal and Sport'),
    ('Pause and Return to Home', 'Press to brake and hover when positioning is available. Hold to start Return to Home (RTH). Press again to cancel the return.', 'Press ' + key('Space') + ' to brake or cancel. Hold ' + key('H') + ' to return.'),
    ('Fn button', 'By default, press once for the light underneath the drone. Press twice to level the camera or point it down. You can change these actions in DJI Fly.', 'Tap ' + key('F') + ' once to level the camera or point it straight down.'),
    ('Photo/video button', 'Switch between photo and video mode.', key('V')),
    ('Shutter and record button', 'Take a photo or start and stop recording.', key('P')),
    ('Gimbal dial', 'Tilt the camera. In Explore mode, hold Fn and turn the dial to zoom.', key('Q') + ' tilts up, ' + key('E') + ' tilts down. Hold ' + key('F') + ' with either key to zoom.'),
    ('Power button', 'Press once to check the charge. To switch the remote on or off, press once, then press again and hold.', 'Try the same sequence on the 3D remote. Flight controls stay active.'),
    ('Phone holder and cable', 'Connect your phone to see the camera view in DJI Fly. Plug the end marked with the phone symbol into your phone.', 'The phone on the 3D remote shows the simulated camera view.'),
    ('USB-C port on the bottom', 'Charge the remote or connect it to a computer.', 'The simulator cannot read an RC-N1 directly over USB.'),
]
KEYS = [
    ('Left stick', key('W', 'A', 'S', 'D'), 'Left stick'),
    ('Right stick', key('up', 'left', 'down', 'right') + ' or ' + key('I', 'J', 'K', 'L'), 'Right stick'),
    ('Take off or land automatically', 'Hold ' + key('T') + ' for 1 second', 'Hold Start for 1 second'),
    ('Start or stop the motors on the ground', 'Hold ' + key('X') + ' or press ' + key('S', 'D') + ' and ' + key('down', 'left') + ' together', 'Both sticks down and in'),
    ('Hover with GPS or cancel automatic flight', key('Space'), 'Tap B'), ('Return to Home with GPS', 'Hold ' + key('H') + ' for 1 second', 'Hold B for 1 second'),
    ('Cine, Normal or Sport', key('1', '2', '3'), 'D-pad left, up or right'), ('Tilt the camera up or down', key('Q', 'E'), 'LT or RT'),
    ('Level the camera or point it straight down', 'Tap ' + key('F'), 'LB'), ('Zoom from 1× to 28×', key('Z') + ' cycles through the levels. Hold ' + key('F') + ' and press ' + key('Q') + ' to zoom in or ' + key('E') + ' to zoom out.', 'RB cycles through the levels'),
    ('Take a photo or start and stop recording', key('P'), 'A'), ('Switch between photo and video', key('V'), 'X'),
    ('Next view', key('C'), 'Y'), ('Toggle Camera only', key('B'), '—'), ('Change the time of day', key('N'), '—'), ('Show or hide the 3D remote', key('M'), '—'),
    ('Make smaller movements', 'Hold ' + key('Shift') + ' for 35% stick travel', 'Move the stick a little'), ('Restart the activity or reset free flight', key('R'), '—'), ('Pause and open the menu', key('Esc'), 'Back or View'),
    ('Move through menus, select or go back', key('Tab', 'Enter', 'Esc'), 'D-pad, A or B'),
]
MODES = [('Mode 2, the default', 'Climb and descend, turn', 'Forward and back, slide'), ('Mode 1', 'Forward and back, turn', 'Climb and descend, slide'), ('Mode 3', 'Forward and back, slide', 'Climb and descend, turn')]


@page('controls/', 'DJI RC-N1 Controls and Mavic 3 Simulator Shortcuts',
      'Try both sticks on a virtual drone, identify the buttons on the DJI RC-N1 and find keyboard and gamepad shortcuts for the Mavic 3 simulator.',
      crumb='Controls', group='learn', nav='Controls', order=20, updated='2026-12-30', teaser='Try the sticks, identify the buttons and find the keyboard and gamepad shortcuts.', image='og-controls')
def controls(p):
    guide = 'guides/mode-1-vs-mode-2/'
    return (intro('RC-N1 controls',
                  'In Mode 2, the default layout, the left stick controls height and turning. Use the right stick to fly forwards, backwards or sideways.',
                  button('Try the sticks', '#sticks') + button('Keyboard shortcuts', '#keyboard', 'more'), 'rc-n1')
            + flight_bar(p, [('sticks', 'Sticks'), ('buttons', 'Buttons'), ('motors', 'Motors'), ('keyboard', 'Keyboard'), ('stick-modes', 'Stick modes')], name='Controls')
            + f'''
<section class="band" aria-labelledby="sticks"><div class="wrap">
<h2 id="sticks">How the sticks work</h2>
<p class="big-p">Move each stick to see what throttle, yaw, pitch and roll do. Release both sticks to slow to a hover.</p>
{demo()}
<p>Select “Turn it to face you”, then push the right stick to the right. The drone moves to your left because it is facing you. {button('Practise in lesson 7', app(lesson=7), 'more')}</p>
</div></section>
<section class="band" aria-labelledby="buttons"><div class="wrap">
<h2 id="buttons">What every button does</h2>
<p>Find each control on the remote, then check its simulator shortcut in the table. {button('Explore the remote in lesson 1', app(lesson=1), 'more')}</p>
{parts("remote-front", FRONT, .559)}
<p class="small">The stick directions shown here use Mode 2.</p>
<div class="stacked" style="--b:'In the simulator: '">{table(('Control', 'On the real RC-N1', 'In the simulator'), BUTTONS, label='The controls of the RC-N1')}</div>
</div></section>
<section class="band flush" aria-labelledby="edge"><div class="wrap">
<h2 id="edge">The gimbal dial and shutter button</h2>
<p>These controls sit behind the phone holder. This view shows the remote from the far side, so the shutter button appears on the left.</p>
{parts('remote-edge', EDGE, .74, 'edge', '(min-width: 1500px) 1010px, (min-width: 1240px) 70vw, (min-width: 600px) 560px, 92vw')}
</div></section>
<section class="band dark" aria-labelledby="motors"><div class="wrap split">
<div><h2 id="motors">Starting and stopping the motors</h2>
<p>For an automatic take-off in the simulator, hold <strong>Take off</strong> or {key('T')} for one second. With GPS, the drone settles into a hover about 1.2 m above the ground.</p>
<p>To start the motors manually, pull both sticks down and inwards as shown, or down and outwards. DJI calls this the Combination Stick Command (CSC). Once the motors start, let both sticks return to the centre. In Mode 2, gently push the left stick up to lift off.</p>
<p>After a manual landing, hold the throttle down until the motors stop. This takes about 1.5 seconds in the simulator.</p>
<p>Only practise the motor command on the ground. Stopping the motors in flight will cause a crash.</p>
{button('Start the motors in lesson 2', app(lesson=2), 'more')}</div>
{start_motors('Left stick down and in', 'Right stick down and in', 'Pull both sticks towards the lower inside corners. Move the left stick down and right, and the right stick down and left.')}
</div></section>
<section class="band" aria-labelledby="keyboard"><div class="wrap">
<h2 id="keyboard">Keyboard and gamepad</h2>
<p>Use the keys below or drag the two sticks on a touchscreen. With a mouse, hold the on-screen keys or press {key('M')} to show the 3D remote and drag its sticks.</p>
<p>Connect a gamepad and press a button so the browser can detect it. The table uses Xbox button names. If a stick moves the wrong way, check its settings under <strong>Controls</strong> in the simulator.</p>
<p>In manual flight with GPS, use <strong>Hover</strong> to brake. Allow room to stop. In ATTI mode the drone drifts and Hover is unavailable. Hold <strong>Return</strong> (or <strong>RTH</strong> on the Pro display) to fly home with GPS. During the return, select <strong>Cancel</strong> to take control again. You cannot cancel a forced landing at critical battery level.</p>
{table(('Action', 'Keyboard', 'Gamepad'), KEYS, label='Keys and gamepad buttons in the simulator')}
</div></section>
<section class="band" aria-labelledby="stick-modes"><div class="wrap">
<h2 id="stick-modes">Stick modes 1, 2 and 3</h2>
<p>Stick mode determines which hand controls each movement. The simulator and RC-N1 both default to Mode 2. If you already use another layout, choose it under <strong>Stick mode</strong> in the simulator settings.</p>
{link(guide, 'Compare the three stick modes') if exists(guide) else table(('Stick mode', 'Left stick', 'Right stick'), MODES, label='What each stick does in the three modes')}
</div></section>
<section class="band" aria-labelledby="own"><div class="wrap">
<h2 id="own">Using your own RC-N1</h2>
<p>The RC-N1 sends its stick positions over a serial connection. This trainer expects a gamepad, so using your own RC-N1 requires extra software on a Windows PC.</p>
{link('rc-n1-simulator/', 'How to connect an RC-N1 to a computer')}
</div></section>
''' + sources(p, [manual('8, 11, 12, 57 to 60, 65, 74 and 75'), ("DJI's download page for the Mavic 3", MANUAL_PAGE)], ('lessons/', 'rc-n1-simulator/', 'guides/mode-1-vs-mode-2/', 'features/', 'faq/')))
