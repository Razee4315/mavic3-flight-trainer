# Flying with a real RC-N1. This simulator cannot read one by itself, so the page explains the third-party route and says plainly that it is one.
# When Web Serial support is built and tested with a real remote, the first two sections change and the rest stays.
import re
from pages import page
from layout import article, qa, app, button, article_ld, figure, href, key
from guide_kit import chain, stacked, steps, live, gate_pair, MANUAL, TODAY

RCNX = 'https://github.com/pverhaert/DJI_RCNx_for_drone_simulators'
PYTHON = 'https://github.com/IvanYaky/DJI_RC-N1_SIMULATOR_FLY_DCL'
ASSISTANT = 'https://www.dji.com/global/downloads/softwares/dji-assistant-2-consumer-drones-series'
VGAMEPAD = 'https://github.com/yannbouteiller/vgamepad'
VIGEM = 'https://github.com/nefarius/ViGEmBus'
RETIREMENT = 'https://docs.nefarius.at/projects/ViGEm/End-of-Life/'
DJI_APP = 'https://www.dji.com/uk/mini-5-pro/downloads?set_region=GB&site=brandsite'
DJI_REMOTE = 'https://support.dji.com/help/content?customId=01700012002&spaceId=17'
LUMIPAD = 'https://www.lumipaddrones.com/simulator/'
H1 = 'Using your own RC-N1'
out = lambda url, text: f'<a href="{url}" rel="noopener">{text}</a>'

# The bottom edge of the remote, drawn from our own measurements (millimetres): two slots for the sticks, the USB-C port between them.
EDGE = 'M-50-.9H50L68.1-4.2 71.7-5.5 74.3-8.5 75-12.8 74.8-16.1 73.2-26.3 70.5-32.1 66.6-36.7 62.5-39.6 58.5-41.1 54-42 48-42.4 41-41 37-38 32-33.5 27-30.5H-27L-32-33.5-37-38-41-41-48-42.4-54-42-58.5-41.1-62.5-39.6-66.6-36.7-70.5-32.1-73.2-26.3-74.8-16.1-75-12.8-74.3-8.5-71.7-5.5-68.1-4.2Z'


def flip(path):
    """Heights are measured upwards from the face, a drawing counts downwards."""
    out = []
    for cmd, body in re.findall(r'([MLHZ])([^MLHZ]*)', path):
        n = [float(v) for v in re.findall(r'-?(?:\d+\.\d+|\.\d+|\d+)', body)]
        if cmd == 'H': out.append(f'H{n[0]:g}')
        elif cmd == 'Z': out.append('Z')
        else: out.append(cmd + ' '.join(f'{x:g} {-y:g}' for x, y in zip(n[::2], n[1::2])))
    return ''.join(out)


def port():
    slot = lambda s: f'<rect class="dark" x="{20.6 if s > 0 else -49.1}" y="7.8" width="28.5" height="12.4" rx="2"/>'
    return f'''<figure class="port"><svg viewBox="-92 -12 184 88" role="img" aria-label="The USB-C port is on the bottom of the remote, between the two stick storage slots.">
<path class="shell" d="{flip(EDGE)}"/><path class="seam" d="M-75 12.8-49.1 12.1M-20.6 12H20.6M49.1 12.1 75 12.8"/>{slot(-1)}{slot(1)}
<rect class="recess" x="-7.45" y="7.6" width="14.9" height="9" rx="2.5"/><rect class="dark" x="-4.6" y="10.4" width="9.2" height="3.4" rx="1.7"/>
<path class="aim" d="M0 34V20.5M-4 25 0 20 4 25"/><path class="cable" d="M0 76V58"/><path class="plug" d="M-4.2 39.5H4.2V44.5H6.4V58H-6.4V44.5H-4.2Z"/>
</svg><figcaption>With the remote face up, plug the data cable into the centre port on the bottom edge. The cable at the top connects to your phone.</figcaption></figure>'''


@page('rc-n1-simulator/', 'Using a DJI RC-N1 with a Drone Simulator on a PC',
      'Check whether your browser recognises a controller, learn how Windows software can connect a DJI RC-N1 and find options that need no extra software.',
      crumb='RC-N1 on a computer', parents=[('guides/', 'Guides')], group='guides', order=130, updated='2026-12-30', image='share-rc-n1',
      teaser='Check your controller in the browser and see what you need to use a real RC-N1 with the trainer.',
      schema=lambda p: [article_ld(p, H1, TODAY)])
def rc_n1(p):
    why = ('<p>The RC-N1 sends its stick positions over a USB serial connection. This trainer reads gamepad input through your browser. A Windows helper program can translate the remote’s signals into the movements of a virtual Xbox 360 controller.</p>'
           + chain([('RC-N1', 'Sends stick positions'), ('USB-C cable', 'Carries the data'), ('Windows helper', 'Translates the signals'), ('Virtual gamepad', 'Appears in the browser'), ('Flight trainer', 'Moves the drone')]))
    cable = (port() + '<ul><li>Use a USB-C cable that carries data. A charging-only cable will power the remote but cannot send stick movements.</li><li>To switch on the remote, press the power button once, then press again and hold.</li><li>Leave the aircraft switched off throughout setup and practice.</li></ul>')
    bridge = ('<p>These two independent projects describe how to use a DJI remote as a gamepad on Windows. <strong>Neither setup has been tested with a physical RC-N1 in this trainer.</strong> Review the project instructions and dependencies before installing anything.</p>'
              + stacked(('Project', 'Supported remotes', 'Requirements'), [
                  (out(RCNX, 'DJI RCNx for drone simulators'), 'RC-N1, RC-N2 and RC-N3', '64-bit Windows 10 or 11, Node.js LTS, ViGEmBus and DJI Assistant 2'),
                  (out(PYTHON, 'DJI RC-N1 Simulator for DCL'), 'Mavic 3 RC-N1 (RC231)', 'Windows, Python 3, vgamepad, pyserial and DJI Assistant 2')])
              + f'<p>Both projects use {out(VIGEM, "ViGEmBus")}, a virtual gamepad driver retired in 2023. On Windows, the Python package {out(VGAMEPAD, "vgamepad")} starts the driver installer automatically. Read the developer’s {out(RETIREMENT, "advisory about older installations")} before installing either helper.</p>'
              + '<p>If you choose the first project, follow its Windows setup instructions in this order.</p>'
              + steps([
                  ('Install the USB driver', f'Install {out(ASSISTANT, "DJI Assistant 2 (Consumer Drones Series)")} from DJI. Close it completely afterwards so the helper can use the serial port.'),
                  ('Check the requirements', 'The helper needs the long-term support (LTS) version of Node.js and the ViGEmBus driver.'),
                  ('Install the helper', f'Download {out(RCNX, "the Node.js project")} from GitHub. In a terminal, open the project folder and run <code>npm install</code>.'),
                  ('Connect the remote', 'Switch on the RC-N1, connect it to the PC and run <code>npm start</code> in the same folder. Leave the helper running while you practise.'),
                  ('Test both sticks', 'Use the controller check below. Confirm that each stick moves the expected indicator before starting a lesson.')]))
    check = f'''<p>Connect a gamepad or a transmitter in USB joystick mode. For an RC-N1, start the Windows helper first. Keep this tab active and press a button or move a stick. If several controllers are connected, the check shows the first one the browser reports.</p>
<div class="pads"><p class="found" role="status">Nothing seen yet. Connect a controller and press a button or move a stick.</p><div class="pair">{gate_pair()}</div><ul class="bars" aria-hidden="true"></ul></div>
<noscript><p>Enable JavaScript to use the controller check.</p></noscript>
<p>Move one stick at a time. If the wrong indicator moves, note which axis responds. Open <strong>Controls</strong> in the simulator and choose the matching axis under <strong>Gamepad</strong>. Invert an axis if it moves in the opposite direction.</p>'''
    direct = f'<p>This trainer cannot read a USB serial connection directly. {out(LUMIPAD, "Lumipad")} lists direct USB-C support for the RC-N1 and RC-N3 in desktop Chrome and Edge. If you prefer to skip the Windows helper, check its connection instructions.</p>'
    others = stacked(('Controller', 'How to use it'), [
        ('Xbox or PlayStation gamepad', 'Connect it by cable or Bluetooth, then press a button. Use the check above to confirm browser support.'),
        ('RC transmitter with USB joystick mode', 'Enable joystick mode. Set the stick axes in the trainer’s Controls menu.'),
        ('DJI RC-N2 or RC-N3', 'The Node.js helper lists both models. DJI also lists both for its own mobile simulator.'),
        ('DJI RC Pro 2 or RC 2', 'This trainer has no direct connection for either remote. DJI documents a built-in simulator for the RC Pro 2.'),
        ('Keyboard, mouse or touchscreen', f'Use {key("W", "A", "S", "D")} for the left stick and the arrow keys for the right. You can also drag the on-screen sticks.')])
    without = (f'<p>Lesson 1 keeps the motors locked while you try the sticks, the flight mode switch, the camera tilt controls and the brake. On a larger screen you can explore the 3D RC-N1 with a mouse. On a phone, use the touch controls.</p>{figure("remote")}'
               f'<p class="practise"><a class="more" href="{app(lesson=1)}">Try the controls in lesson 1</a><a class="more" href="{href("controls/")}">Find each button on the RC-N1</a></p>')
    trouble = '''<ul><li><strong>The remote charges but does not connect.</strong> Check the bottom port and try another USB data cable.</li><li><strong>The helper cannot open the port.</strong> Close DJI Assistant 2, including any copy running in the Windows system tray.</li><li><strong>Windows cannot find the remote.</strong> In Device Manager, look under Ports (COM &amp; LPT) for “DJI USB VCOM For Protocol”. If it’s missing, check the cable and USB driver.</li><li><strong>The browser shows another controller.</strong> Disconnect other gamepads and try the check again.</li><li><strong>The sticks control the wrong movements.</strong> Check the axis assignments under Controls and the stick mode under Settings.</li></ul>'''
    questions = qa([
        ('Can I plug an RC-N1 straight into this trainer?', 'A USB cable alone won’t work. The trainer needs a gamepad signal. A Windows helper can provide one.'),
        ('Can I practise on a Mac?', 'Yes. Use the trainer with a keyboard, mouse or compatible gamepad. Both RC-N1 helpers described here are for Windows.'),
        ('Can I use an RC-N1 with an FPV simulator?', 'Some simulators can use the same virtual Xbox controller. Check the simulator’s controller support and calibration instructions. The RC-N1 has spring-centred sticks, so the throttle can feel different from an FPV radio.'),
        ('Which drones use the RC-N1?', 'Examples include the DJI Mini 2, Mavic Air 2, Air 2S and Mavic 3.'),
        ('Does the helper change my remote?', 'These are third-party tools. Their behaviour has not been verified here. If you prefer to leave your RC-N1 disconnected, use the on-screen remote or a gamepad.'),
    ])
    return article(p, H1, 'This trainer needs extra software to use a real RC-N1 on Windows. Check what your browser detects or start lesson 1 with a keyboard and mouse.', [
        ('why', 'How the connection works', why), ('port', 'Which USB port to use', cable), ('helper', 'Windows setup', bridge),
        ('check', 'Check your controller', check), ('direct', 'Direct USB alternatives', direct), ('others', 'Other controllers', others),
        ('without', 'Practise without a remote', without), ('trouble', 'Connection problems', trouble), ('questions', 'Questions', questions)],
        button('Check my controller', '#check') + button('Try lesson 1', app(lesson=1), 'more'), 'rc-n1',
        [('DJI RCNx for drone simulators on GitHub', RCNX), ('DJI RC-N1 Simulator for DCL on GitHub', PYTHON), ('DJI Assistant 2 (Consumer Drones Series)', ASSISTANT),
         ('vgamepad installation notes for Windows', VGAMEPAD), ('ViGEmBus project archive', VIGEM), ('ViGEmBus end-of-life notice and updater advisory', RETIREMENT),
         ('DJI Mavic 3 User Manual v2.3, pages 11, 12, 57 and 81 (PDF)', MANUAL), ('DJI Mini 5 Pro downloads, DJI Simulator section', DJI_APP),
         ('DJI’s Mavic 4 Pro guide, section 2.8 on the RC Pro 2 simulator', DJI_REMOTE), ('Lumipad controller support', LUMIPAD)],
        ('controls/', 'guides/mode-1-vs-mode-2/', 'dji-flight-simulator-alternative/', 'lessons/')) + live()
