# Flying with a real RC-N1. This simulator cannot read one by itself, so the page explains the third-party route and says plainly that it is one.
# When Web Serial support is built and tested with a real remote, the first two sections change and the rest stays.
import re
from pages import page
from layout import article, qa, app, button, article_ld, figure, href, key
from guide_kit import chain, stacked, steps, live, gate_pair, MANUAL, TODAY

RCNX = 'https://github.com/pverhaert/DJI_RCNx_for_drone_simulators'
PYTHON = 'https://github.com/IvanYaky/DJI_RC-N1_SIMULATOR_FLY_DCL'
ASSISTANT = 'https://www.dji.com/global/downloads/softwares/dji-assistant-2-consumer-drones-series'
VIGEM = 'https://github.com/nefarius/ViGEmBus'
LUMIPAD = 'https://www.lumipaddrones.com/simulator/'
H1 = 'Practise with your own DJI RC-N1 remote'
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
    return f'''<figure class="port"><svg viewBox="-92 -12 184 88" role="img" aria-label="The bottom edge of the remote: a storage slot for a stick on the left and on the right, and the USB-C port in the middle. The cable goes into the port in the middle.">
<path class="shell" d="{flip(EDGE)}"/><path class="seam" d="M-75 12.8-49.1 12.1M-20.6 12H20.6M49.1 12.1 75 12.8"/>{slot(-1)}{slot(1)}
<rect class="recess" x="-7.45" y="7.6" width="14.9" height="9" rx="2.5"/><rect class="dark" x="-4.6" y="10.4" width="9.2" height="3.4" rx="1.7"/>
<path class="aim" d="M0 34V20.5M-4 25 0 20 4 25"/><path class="cable" d="M0 76V58"/><path class="plug" d="M-4.2 39.5H4.2V44.5H6.4V58H-6.4V44.5H-4.2Z"/>
</svg><figcaption>The bottom edge, with the face of the remote up. Use the port between the two stick slots, not the phone cable at the top.</figcaption></figure>'''


@page('rc-n1-simulator/', 'DJI RC-N1 Simulator: Use Your Remote on a PC',
      'The DJI RC-N1 does not show up as a gamepad on its own. How to connect it to a PC simulator by USB, what to install, and how to practise without it.',
      crumb='RC-N1 on a computer', parents=[('guides/', 'Guides')], group='guides', order=130, updated=TODAY, image='share-rc-n1',
      teaser='Why a computer does not see your remote, what it takes to connect it, and a live check of what your browser sees.',
      schema=lambda p: [article_ld(p, H1, TODAY)])
def rc_n1(p):
    why = ('<p>When you plug an RC-N1 into a computer it shows up as a serial device, the kind that service software talks to, and not as a joystick. Windows, browsers and most games never notice the sticks. A small helper program can read them and pretend to be an Xbox 360 gamepad, which most simulators understand.</p>'
           + chain([('Your RC-N1', 'Sends the stick positions'), ('USB-C data cable', 'Bottom port of the remote'), ('Helper program', 'Reads them on Windows'), ('Virtual Xbox 360 pad', 'What Windows now sees'), ('This simulator', 'Flies with it like any gamepad')]))
    cable = (port() + '<ul><li>Use the USB-C port on the <strong>bottom</strong>. The manual gives it two jobs: charging, and connecting the remote to a computer.</li><li>Use a cable that carries data. Many charging cables do not.</li><li>Switch the remote on: press the power button, then press it again and hold.</li><li>Leave the drone switched off. You will be moving the sticks a lot.</li></ul>')
    bridge = ('<p>Both programs below are free and come from volunteers. <strong>We did not write them and have not tested them with a real remote</strong>, so read the project page before you run anything. They need Windows.</p>'
              + stacked(('Project', 'Reads', 'Needs', 'State'), [
                  (out(RCNX, 'DJI_RCNx_for_<wbr>drone_simulators'), 'RC-N1, RC-N2, RC-N3', 'Windows 10 or 11, Node.js, the ViGEmBus driver, DJI Assistant 2', 'Last change in June 2026. No licence stated'),
                  (out(PYTHON, '<span class="nb">DJI_RC-N1_</span><wbr>SIMULATOR_<wbr>FLY_DCL'), "The Mavic 3's RC-N1 (model RC231)", 'Python 3.9 or later with vgamepad and pyserial, DJI Assistant 2', 'Version 3.0.0 from September 2023. Apache 2.0 licence')])
              + '<p>These are the steps for the first one, shortened from its own instructions.</p>'
              + steps([
                  ('Get the USB driver', f'Install {out(ASSISTANT, "DJI Assistant 2 (Consumer Drones Series)")} from DJI. It brings the driver for the remote. Then close it completely, because it blocks the port while it runs.'),
                  ('Add the gamepad driver', f'Install Node.js and {out(VIGEM, "ViGEmBus")}, the driver that creates the virtual gamepad. Its author retired it in 2023. It can still be downloaded but gets no more updates.'),
                  ('Get the program', 'Download the project from GitHub, open a terminal in its folder and run <code>npm install</code> once.'),
                  ('Plug in and start', 'Switch the remote on, plug the cable into the bottom port, and run <code>npm start</code>. Leave that window open while you fly.'),
                  ('Look before you fly', 'Move both sticks and watch them in the check below. Then open the simulator in the same browser.')]))
    check = f'''<p>This part of the page is live. Plug in a gamepad, a transmitter, or an RC-N1 with a helper program running, and press a button on it. An RC-N1 without a helper will not appear.</p>
<div class="pads"><p class="found" role="status">Nothing seen yet. Browsers show a controller only after you press a button on it.</p><div class="pair">{gate_pair()}</div><ul class="bars" aria-hidden="true"></ul></div>
<p>If the knobs above move the wrong way, open Controls in the simulator's menu and pick the axes there. You can also turn an axis round.</p>'''
    direct = f"<p>Chrome and Edge on a computer can let a web page talk to a serial device after you allow it. Some browser simulators use this to read the remote with no helper program. {out(LUMIPAD, 'Lumipad')}, a free one, says it reads the RC-N1 and the RC-N3 that way.</p><p>This trainer does not do it yet. If you want your own remote in your hands today and do not want to install anything, try theirs. Come back here for the Mavic 3 lessons.</p>"
    others = stacked(('Remote or controller', 'Works here?', 'What to do'), [
        ('Xbox or PlayStation gamepad', 'Yes, at once', 'Plug it in or pair it, and press a button'),
        ('RC transmitter with a USB joystick mode', 'Yes', "Turn that mode on, then pick the axes under Controls in the simulator's menu"),
        ('DJI RC-N2, RC-N3', 'Not by themselves', "Use DJI's own DJI Simulator app on a phone, or the first helper program above"),
        ('DJI RC 2, RC Pro 2', 'No', 'DroneXL reports that DJI Fly on these remotes has a simulator built in'),
        ('Keyboard, mouse, touch screen', 'Yes', f'Left stick on {key("W", "A", "S", "D")}, right stick on the arrow keys')])
    without = (f'<p>The first lesson puts a 3D RC-N1 on the screen, with the same sticks, C, N and S switch, Pause button, Fn button and camera wheel in the same places. You press and drag every part while the propellers are locked. It is not the same as holding one, but you will know where everything is.</p>{figure("remote")}'
               f'<p class="practise"><a class="more" href="{app(lesson=1)}">Meet the remote in lesson 1</a><a class="more" href="{href("controls/")}">What each control does</a></p>')
    trouble = '''<ul><li><strong>The cable is in the wrong place.</strong> The cable at the top is for the phone. The port at the bottom is for the computer.</li><li><strong>The cable only charges.</strong> Try another one, and a short one.</li><li><strong>DJI Assistant 2 is still open.</strong> Look in the tray next to the clock and close it there too.</li><li><strong>The driver is missing.</strong> Open Device Manager and look under Ports (COM &amp; LPT). It should list "DJI USB VCOM For Protocol". If not, install DJI Assistant 2 again.</li><li><strong>The sticks move the wrong thing.</strong> Pick the axes under Controls in the simulator's menu.</li></ul>'''
    questions = qa([
        ('Does the RC-N1 work as a PC joystick?', 'Not on its own. It has no joystick mode, so it needs a helper program or a simulator that reads the serial port.'),
        ('Does this work on a Mac?', 'The two helper programs are written for Windows. On a Mac, a simulator that reads the remote in Chrome or Edge is the simpler way. Safari cannot do it.'),
        ('Can I use an RC-N1 with Liftoff or another FPV simulator?', "The first project says its virtual gamepad works with commercial simulators and names Liftoff as an example. Its own list of tested programs is Zephyr, DJI's simulator and DroneSimPro. Spring-centred sticks suit a camera drone better than acro flying."),
        ('Which drones use the RC-N1?', 'The Mavic 3 manual names the Mini 2, Mavic Air 2, Air 2S and Mavic 3.'),
        ('Will this change anything on my remote?', 'We cannot promise that it will not, because we have not tried it. The code of the Python project asks the remote to report its sticks in a simulator mode and then only reads. It does not write firmware. If you are unsure, use the simulator with a gamepad.'),
    ])
    return article(p, H1, 'The DJI RC-N1 does not show up as a gamepad when you plug it into a computer, so this simulator cannot see it by itself. On Windows, a free community program can make it look like an Xbox 360 gamepad, and those work here.', [
        ('why', 'Why the computer does not see it', why), ('port', 'The right port and the right cable', cable), ('helper', 'Connect it on Windows with a helper program', bridge),
        ('check', 'Check what your browser sees', check), ('direct', 'Simulators that read it without a helper', direct), ('others', 'Other remotes', others),
        ('without', 'No remote with you?', without), ('trouble', 'If it does not connect', trouble), ('questions', 'Questions', questions)],
        button('Fly without the remote', app(lesson=1)) + button('Check your controller', '#check', 'more'), None,
        [('DJI_RCNx_for_drone_simulators, project page', RCNX), ('DJI_RC-N1_SIMULATOR_FLY_DCL, project page', PYTHON), ('DJI Assistant 2 (Consumer Drones Series)', ASSISTANT), ('ViGEmBus, retired in 2023', VIGEM),
         ('Mavic 3 user manual v2.3, pages 11, 12, 57 and 81', MANUAL), ('DJI Simulator and the remotes it supports', 'https://www.dji.com/global/downloads/djiapp/dji-simulator'), ('DroneXL on the simulator in the RC 2', 'https://dronexl.co/2026/05/04/dji-drone-simulator/'), ('Lumipad simulator', LUMIPAD),
         ('Web Serial in browsers', 'https://caniuse.com/web-serial')],
        ('controls/', 'guides/mode-1-vs-mode-2/', 'dji-flight-simulator-alternative/', 'lessons/')) + live()
