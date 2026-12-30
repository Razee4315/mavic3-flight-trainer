# FAQ, About and the page for wrong addresses.
import inner_shots, maneuvers
from pages import page, BASE, REPO, NAME
from layout import intro, ICON, render_art, table, note, qa, app, button, download, link, exists, href, faq_ld, flight_bar, offline_size, script, esc
from inner import sources, manual, day, MANUAL_PAGE
from facts import COUNT

GITHUB_PAGES = 'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages'
A = lambda to, text: f'<a href="{to}">{text}</a>'


def groups():
    """(id, heading, [(question, answer)]). The first sentence always answers; the rest explains."""
    mb = offline_size(); own = 'rc-n1-simulator/'
    return [
        ('start', 'Getting started', [
            ('I’ve never flown a drone. Where should I start?', f'Choose {A(app(fly="coach"), "Start guided flight")} to practise taking off, hovering, flying through a ring and landing. To try the remote with the motors locked, open {A(app(lesson=1), "lesson 1")}.'),
            ('Is it free?', f'Yes. All {COUNT} lessons and flight modes are free. You can start in your browser without an account or an installation.'),
            ('The drone won’t take off. What should I check?', 'In lesson 1 the motors stay locked while you practise with the remote. In guided flight, hold T or the <strong>Take off</strong> button for a full second. In lesson 2, follow the instructions for starting the motors manually.'),
            ('Why do left and right feel reversed?', f'When the drone faces you, its left is your right. With GPS, release the sticks to brake and hover while you check which way the nose points. {A(app(lesson=7), "Practise this in lesson 7")}.'),
            ('Which languages are available?', f'The simulator and lessons are in English. You can also read {A(href("uk/"), "an introduction in Ukrainian")}.'),
        ]),
        ('devices', 'Devices and browsers', [
            ('What does my computer need?', 'Use an up-to-date browser with JavaScript and WebGL 2 enabled. The device check above tests your browser’s graphics support.'),
            ('Can I fly on a phone or tablet?', 'Yes, if your browser supports WebGL 2. Open the online simulator and use the two on-screen sticks. Hold <strong>Take off</strong> for one second to start a guided flight.'),
            ('Can I use a Chromebook?', 'Try the device check above, then launch the simulator in Chrome. If the scene stutters, choose Low under Graphics in Settings.'),
            ('Why is the simulator running slowly?', 'Open Settings and set Graphics to Low. Close other busy tabs and check that hardware acceleration is enabled in your browser.'),
            ('Is there a mobile app?', 'Mavic 3 Flight Trainer runs in your browser. There’s no separate app to install from the App Store or Google Play.'),
        ]),
        ('controllers', 'Keyboard, gamepads and remotes', [
            ('Do I need a controller?', f'No. Use W, A, S and D for the left stick and the arrow keys for the right. You can also drag the sticks with a mouse. {A(href("controls/#keyboard"), "See the keyboard shortcuts")}.'),
            ('Which gamepads work?', 'Connect an Xbox, PlayStation or other compatible gamepad and press a button while the simulator is open. If your browser recognises it, open Controls to check the stick assignments. Support varies by device and browser.'),
            ('Can I use an RC transmitter?', 'If the transmitter supports USB joystick mode, select that mode and connect it. Press a button, then open Controls in the simulator to match the axes to the sticks.'),
            ('Can I use my own DJI RC-N1?', 'The RC-N1 does not act as a standard USB gamepad when plugged into a computer.' + (f' {A(href(own), "See the RC-N1 connection options")}.' if exists(own) else ' You can practise on the 3D remote in the simulator.')),
            ('Which stick mode should I choose?', 'Start with Mode 2, the default. Use the left stick to climb, descend and turn. Use the right stick to fly forwards, backwards and sideways. If you already fly in Mode 1 or Mode 3, select that layout in Settings.'),
        ]),
        ('offline', 'Downloads, progress and privacy', [
            ('Can I fly offline?', f'Yes. {download("Download the simulator", "")} and save the HTML file (about {mb}). Open it in a browser with WebGL 2 support whenever you want to fly offline.'),
            ('Can I use the trainer in a classroom?', 'Yes. Students can open the website or use the offline file. If they share a browser profile, they may also share lesson progress.'),
            ('Where is my progress saved?', 'The trainer saves your settings, stars and best times in this browser when local storage is available. The website and the offline file keep separate records. Clearing site data removes your progress.'),
            ('Where are my photos and videos?', 'Open Gallery in the simulator menu. Download the photos and clips you want to keep before reloading or closing the tab. Video recording depends on browser support.'),
            ('What data does the site collect?', f'The simulator has no account system or advertising trackers. Flight progress stays in your browser. The website runs on GitHub Pages, which {A(GITHUB_PAGES, "logs visitors’ IP addresses")} for security.'),
        ]),
        ('real', 'How the simulator compares with a real drone', [
            ('How realistic is the trainer?', f'You can practise stick movements, flight modes, camera controls and Return to Home. The trainer simplifies wind, battery use, obstacle sensing and automatic flight. {A(href("features/#figures"), "Compare the flight figures")} or {A(href("features/#not-modelled"), "see the simulator’s limits")}.'),
            ('Can it replace hands-on practice?', 'No. Use the trainer to learn the controls and rehearse manoeuvres. Before flying a real drone, read the manual for your aircraft and check the rules where you plan to fly.'),
            ('Is it an FPV simulator?', 'The Drone camera view shows what the camera sees. Flight behaves like a GPS camera drone. With GPS, releasing the sticks makes the drone brake and hover. In the ATTI lesson, the drone can still drift.'),
            ('Will these lessons help me fly other drones?', 'The stick movements carry over to other camera drones using the same layout. Check the manual for your aircraft before relying on its speed limits, sensors or automatic flight modes.'),
        ]),
        ('project', 'About the project', [
            ('Is this an official DJI product?', f'No. Mavic 3 Flight Trainer is independent. DJI does not sponsor or endorse it. {A(href("about/"), "Read the project story")}.'),
            ('How can I report a problem?', f'Open an issue on {A(REPO + "/issues", "GitHub")}. Include the page or lesson, your browser, what you tried and what happened.'),
        ]),
    ]


CHECK = '''<div class="check"><h3>Will it run on this device?</h3><ul>
<li data-row="gl"><b>3D graphics</b><span>Enable JavaScript to check WebGL 2 support.</span></li>
<li data-row="hands"><b>Controls</b><span>Keyboard, mouse, gamepad or touch.</span></li>
<li data-row="pad"><b>Gamepad</b><span>Connect one and press a button on it.</span></li>
<li data-row="keep"><b>Saving progress</b><span>Depends on browser storage.</span></li></ul><p class="small">This check runs on your device. The results stay in your browser.</p></div>'''


@page('faq/', 'Frequently Asked Questions | Mavic 3 Flight Trainer',
      'Find out how to start flying, connect a controller, check your device, fly offline and save your lesson progress, photos and videos.',
      crumb='FAQ', group='project', nav='FAQ', order=40, updated='2026-12-30', teaser='Device checks, controllers, offline flights and privacy.',
      schema=lambda p: [faq_ld([q for *_, qs in groups() for q in qs])])
def faq(p):
    parts = groups()
    body = ''.join(f'<section class="asks wrap" aria-labelledby="{i}"><h2 id="{i}">{h}</h2>{CHECK if i == "devices" else ""}{qa(qs, prefix=i)}</section>' for i, h, qs in parts)
    short = {'start': 'Start', 'devices': 'Devices', 'controllers': 'Controllers', 'offline': 'Offline', 'real': 'Realism', 'project': 'Project'}
    return (intro('How can we help?', 'Get ready for your first flight, check your device or find out why the drone won’t take off.',
                  f'<button class="find-open btn" type="button" aria-haspopup="dialog">{ICON["search"]}Search help</button>' + button('Check my device', '#devices', 'more'), 'airframe-above')
            + flight_bar(p, [(i, short[i]) for i, *_ in parts], name='FAQ') + body
            + sources(p, [], ('lessons/', 'controls/', 'features/', 'rc-n1-simulator/', 'dji-flight-simulator-alternative/', 'download/'))
            + f'<script src="{script("pages.js")}" defer></script>')


CHECKED = [  # what we took from the manual, printed page
    ('Speeds, lean, climb, wind limit, flight time, battery', '77 and 79'), ('Stopping distance and flight modes', '14'), ('Return to Home and its 5 m and 50 m rules', '16 to 19'), ('Sensor ranges and what the sensors miss', '21 and 22'),
    ('RC-N1 buttons and stick modes', '11, 12 and 57 to 60'), ('Automatic takeoff, starting and stopping the motors', '74 and 75')]
CHANGES = [  # date, what changed. From the project's history on GitHub.
    ('2026-12-30', 'Clearer instructions for each lesson, updated flight guides and control labels that match the action available in flight.'),
    ('2026-12-26', 'A slower guided flight with live stick cues, a clear view through the drone camera and a hands-on practice area on the homepage.'),
    ('2026-12-24', 'Gamepads work in the menus, tablets have their own layout, and saved progress survives a second open tab.'),
    ('2026-12-23', 'Downtown and the lakeside, three city lessons, and a drone that leans, coasts and brakes with weight.'),
    ('2026-12-12', 'New alpine scenery, controls for phones, and the offline file.'),
    ('2026-12-08', 'New flight physics, a closer copy of the RC-N1, and the display in plain words.'),
    ('2026-10-19', 'The first version included the airfield, the RC-N1 and 13 lessons.')]


@page('about/', 'Why I Built Mavic 3 Flight Trainer',
      'I wanted to learn how to fly a drone, so I built this free Mavic 3 simulator to practise. See how the controls and flight speeds were tested.',
      crumb='About', group='project', order=60, updated='2026-12-30', teaser='Why I built the trainer, how it was tested and what’s changed.', image='og-about')
def about(p):
    log = ''.join(f'<li>{day(d)}<span>{t}</span></li>' for d, t in CHANGES)
    return (intro('Why I built it', 'I wanted to learn how to fly a drone, so I built this simulator to practise.',
                  link('how-it-was-made/', 'How it was made', 'btn') + link('lessons/', 'Explore lessons'), 'airframe-optics')
            + f'''<div class="wrap doc"><div class="prose">
<h2 id="why">Getting a feel for the sticks</h2>
<p>Stand behind the drone in Pilot view and move the right stick to the left in Mode 2. Now turn the drone to face you and try again. The same movement sends it the other way across your screen.</p>
<p>That’s the kind of thing I wanted to practise. You can take your time, make a mistake and try again. If you’re just getting started, {A(app(lesson=1), 'the first lesson')} lets you try the controls with the motors locked.</p>
<h2 id="checked">How the figures were checked</h2>
<p>I used the June 2024 edition of the DJI Mavic 3 User Manual (v2.3) as a reference. The table lists the printed page numbers.</p>
{table(('What', 'Printed page'), CHECKED, label='Where each figure is in the manual')}
<p>I checked the simulator’s response in test flights. You can {A(href('features/#figures'), 'compare the figures')} and see {A(href('features/#not-modelled'), 'which features the trainer leaves out')}.</p>
<h2 id="made-of">Where the images come from</h2>
<p>The aircraft and controller are renders of the simulator’s 3D models. The homepage shows the aircraft against an AI-generated mountain landscape. The flight previews show the simulator itself.</p>
<p>In the simulator, the skies and most surfaces are based on photographs from {A('https://polyhaven.com/license', 'Poly Haven')}. A few textures, such as the grass and the distant mountains, were made with an image generator and then corrected. The 3D engine is {A('https://threejs.org/', 'Three.js')}, and the typeface is {A('https://github.com/googlefonts/manrope', 'Manrope')}.</p>
{link('how-it-was-made/', 'How the drone and the remote were made')}
<h2 id="not-claimed">Limits of the simulator</h2>
<p>This independent simulator simplifies real flight. It provides practice only and does not issue a pilot certificate. Before flying outdoors, read the manual for your aircraft and check the rules where you intend to fly.</p>
<h2 id="changes">What changed, and when</h2>
<ul class="log-list">{log}</ul>
<h2 id="contact">Report a problem</h2>
<p>If something is wrong or unclear, open an issue on {A(REPO + '/issues', 'GitHub')}. The source of the simulator and of this website is there too.</p>
</div></div>''' + sources(p, [manual('11 to 22, 57 to 60, 74, 75, 77 and 79'), ("DJI's download page for the Mavic 3", MANUAL_PAGE)], ('features/', 'lessons/', 'how-it-was-made/', 'faq/')))


@page('404.html', 'Page not found | Mavic 3 Flight Trainer', 'Return to the Mavic 3 Flight Trainer home page or find a lesson.', index=False, order=99)
def not_found(p):
    return (f'<div class="wrap opener missing"><div class="lead"><p class="error-code">404</p><h1>Page not found</h1>'
            f'<p class="lede">The link may be out of date. Check the address or choose one of the links below.</p>'
            f'<div class="acts">{button("Back to home", BASE)}{link("lessons/", "Find a lesson")}</div></div>'
            f'<figure class="lead-shot detail">{render_art("airframe-rotor")}</figure></div>')
