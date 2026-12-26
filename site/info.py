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
            ("I've never flown a drone. Where do I start?", f'Choose {A(app(fly="coach"), "Start guided flight")} to take off with the coach. You’ll learn to hover, fly through a ring and come home. After that, go on with {A(app(lesson=1), "lesson 1")}.'),
            ('Is it free?', 'Yes. There is nothing to pay and no account to make. The source is on GitHub.'),
            ('The drone will not take off. What is wrong?', 'Most likely the button was not held long enough. Hold T, or the Takeoff button on the screen, for a full second. In lesson 1 the motors are locked on purpose, because that lesson is only about the remote.'),
            ('Left and right feel swapped. Is that a mistake?', f'No. When the drone faces you, its left is your right. It is the same outdoors. If you lose track, let go of the sticks and the drone stops. {A(app(lesson=7), "Lesson 7")} is there to get you used to it.'),
            ('In which language is it?', 'The simulator is in English. There is an introduction ' + f'<a href="{BASE}uk/" hreflang="uk" lang="uk">українською</a>' + ', in Ukrainian.'),
        ]),
        ('devices', 'What it runs on', [
            ('What does my computer need?', 'A browser that was updated in the last three years, on Windows, Mac or Linux. In numbers: Chrome or Edge 89, Firefox 113, Safari 16.4, or anything newer. It also needs WebGL 2, which is how a browser draws 3D graphics. Our automatic tests run in Chrome.'),
            ('Does it work on a phone or tablet?', 'Yes. Two sticks appear on the screen, one for each thumb. An iPhone or iPad needs iOS 16.4 or later.'),
            ('Does it work on a Chromebook?', 'It should. A Chromebook runs Chrome, and the simulator needs nothing else. We have not measured how smoothly it runs on one, so try it, and set Graphics to Low in Settings if it stutters.'),
            ('It is slow. What can I do?', 'Open Settings and set Graphics to Low. Close other tabs, and check that hardware acceleration is switched on in the browser.'),
            ('Is there an app for it in the App Store or on Google Play?', 'No. It is a web page. If you see an app with this name in a store, it is not ours.'),
        ]),
        ('controllers', 'Keyboard, gamepad, remote', [
            ('Do I need a controller?', f'No. Every control has a key, and you can also drag the sticks with a mouse. {A(href("controls/#keyboard"), "See all the keys")}.'),
            ('Which gamepads work?', 'Xbox and PlayStation gamepads work at once. Connect one and press any button, because the browser shows a gamepad to a page only after you have touched it.'),
            ('Can I use an RC transmitter?', 'Yes, if it has a USB joystick mode. Switch it to that mode, connect it, then open Controls in the simulator and pick which axis belongs to which stick.'),
            ('Can I use my own DJI RC-N1?', 'Not by plugging it in. A computer does not see the RC-N1 as a gamepad.' + (f' {A(href(own), "Here is what you can do instead")}.' if exists(own) else ' Practise with the 3D copy of it on the screen instead: the buttons sit in the same places.')),
            ('Which stick mode should I use?', 'Mode 2, which is already set. The left stick climbs and turns, the right stick flies forward, back and sideways. It is also how DJI delivers its remotes. You can change to Mode 1 or Mode 3 in Settings.'),
        ]),
        ('offline', 'Offline, schools and privacy', [
            ('Can I use it without internet?', f'Yes. The whole simulator is also one HTML file of about {mb}. Save it, open it in a browser, and it works without a connection. {download("Download it", "")}.'),
            ('Can I use it in a classroom?', 'Yes. There is nothing to install and no account, so a class can open the link, or you can hand out the offline file. Progress is kept in the browser, so two people who share a computer login also share their stars.'),
            ('Where is my progress saved?', 'In your browser, on your device. It does not move to another browser or another device, and it is gone if you clear the data of this site.'),
            ('What do you collect about me?', f'Nothing. The simulator has no account, no advertising and no tracking script, and your flights stay on your device. The website is hosted by GitHub, which {A(GITHUB_PAGES, "logs the IP address of visitors")} for security.'),
        ]),
        ('real', 'How close to the real drone', [
            ('How realistic is it?', f"Speed, lean, braking distance, wind limit and sensor range follow the figures DJI publishes for the Mavic 3. The air and the weather are simpler than outdoors. {A(href('features/'), 'We measured it against the manual')}, and listed what is missing."),
            ('Will it make me ready for a real flight?', "It trains your hands and your sense of direction. You still need the manual, your country's rules, and practice in a wide open place with light wind."),
            ('Is it an FPV simulator?', 'No. It behaves like a camera drone with GPS: let go of the sticks, and it stops and hovers. An FPV drone in manual mode keeps going.'),
            ('Does it help with other DJI drones?', 'The stick work does, because the sticks do the same job on any camera drone flown in Mode 2. The speeds, sensors and camera are those of the Mavic 3.'),
        ]),
        ('project', 'About the project', [
            ('Is this made by DJI?', f'No. It is an independent student project, not affiliated with, sponsored or endorsed by DJI. {A(href("about/"), "Who made it and why")}.'),
            ('I found a mistake. Where do I tell you?', f'Open an issue on {A(REPO + "/issues", "GitHub")}. Say what you did, which browser you used, and what happened.'),
        ]),
    ]


CHECK = '''<div class="check"><h3>Will it run on this device?</h3><ul>
<li data-row="gl"><b>3D graphics</b><span>This check needs JavaScript, and so does the simulator.</span></li>
<li data-row="hands"><b>You can fly with</b><span>Keyboard, mouse, gamepad or touch.</span></li>
<li data-row="pad"><b>Gamepad</b><span>Connect one and press a button on it.</span></li>
<li data-row="keep"><b>Saving progress</b><span>In this browser.</span></li></ul><p class="small">The check runs on your device. Nothing is sent.</p></div>'''


@page('faq/', 'Mavic 3 Simulator FAQ: Phones, Gamepads, Offline',
      'Short answers about the free Mavic 3 simulator: what it runs on, which controllers work, how to use it offline and how close it is to the real drone.',
      crumb='FAQ', group='project', nav='FAQ', order=40, updated='2026-12-26', teaser='What it runs on, which controllers work, offline use and privacy.',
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
    ('RC-N1 buttons and stick modes', '11, 12 and 57 to 60'), ('Take-off to 1.2 m, starting and stopping the motors', '74 and 75')]
CHANGES = [  # date, what changed. From the project's history on GitHub.
    ('2026-12-26', 'A guided first flight, searchable lessons and an interactive look inside the drone. The simulator now loads in stages, and we checked the flight figures against the manual again.'),
    ('2026-12-24', 'Gamepads work in the menus, tablets have their own layout, and saved progress survives a second open tab.'),
    ('2026-12-23', 'Downtown and the lakeside, three city lessons, and a drone that leans, coasts and brakes with weight.'),
    ('2026-12-12', 'New alpine scenery, controls for phones, and the offline file.'),
    ('2026-12-08', 'New flight physics, a closer copy of the RC-N1, and the display in plain words.'),
    ('2026-10-19', 'First version: the airfield, the RC-N1 and 13 lessons.')]


@page('about/', 'About Mavic 3 Flight Trainer, a Student Project',
      'Who built this free Mavic 3 simulator, how it was checked against published specifications, and what it does not claim. Unofficial, not made by DJI.',
      crumb='About', group='project', order=60, updated='2026-12-26', teaser='Why it exists, how the figures were checked, and what changed when.', image='og-about')
def about(p):
    log = ''.join(f'<li>{day(d)}<span>{t}</span></li>' for d, t in CHANGES)
    return (intro('A place to practise', 'Mavic 3 Flight Trainer started as our final-year project. We wanted to try the controls of a camera drone and make mistakes without risking the aircraft.',
                  link('how-it-was-made/', 'How we made it', 'btn') + link('lessons/', 'Explore lessons'), 'airframe-optics')
            + f'''<div class="wrap doc"><div class="prose">
<h2 id="why">Why we made it</h2>
<p>Learning outdoors is stressful. The words are new, the sticks feel wrong as soon as the aircraft turns to face you, a gust pushes it sideways, and all of it happens to something expensive. We wanted somewhere calm to build the habits first.</p>
<p>So lesson 1 has no flying in it at all. You hold the remote, the propellers are locked, and you find out what every button does.</p>
<h2 id="checked">How the figures were checked</h2>
<p>They come from the DJI Mavic 3 User Manual, version 2.3 of June 2024. This is where to find them.</p>
{table(('What', 'Printed page'), CHECKED, label='Where each figure is in the manual')}
<p>We then flew the simulator with the same settings and measured what it does. {A(href('features/#figures'), 'Both columns are on the Features page')}, with {A(href('features/#not-modelled'), 'the list of what is missing')}.</p>
<h2 id="made-of">Where the images come from</h2>
<p>We rendered the aircraft and controller from our own 3D models. On the home page, we placed the aircraft over an AI-generated mountain landscape. The flight previews show the simulator itself.</p>
<p>In the simulator, the skies and most surfaces are photographs that {A('https://polyhaven.com/license', 'Poly Haven')} gives away freely. A few textures, such as the grass and the distant mountains, were made with an image generator and then corrected. The 3D engine is {A('https://threejs.org/', 'Three.js')}, and the typeface is {A('https://github.com/googlefonts/manrope', 'Manrope')}.</p>
{link('how-it-was-made/', 'How the drone and the remote were made')}
<h2 id="not-claimed">What we do not claim</h2>
<ul><li>This is not a DJI product, and DJI has not approved it.</li><li>It is not a certified training device, and it gives no certificate.</li><li>Flying well here does not mean you may fly outside. That depends on your country's rules.</li></ul>
<h2 id="changes">What changed, and when</h2>
<ul class="log-list">{log}</ul>
<h2 id="contact">Tell us what is wrong</h2>
<p>If something is wrong or unclear, open an issue on {A(REPO + '/issues', 'GitHub')}. The source of the simulator and of this website is there too.</p>
</div></div>''' + sources(p, [manual('11 to 22, 57 to 60, 74, 75, 77 and 79'), ("DJI's download page for the Mavic 3", MANUAL_PAGE)], ('features/', 'lessons/', 'how-it-was-made/', 'faq/')))


@page('404.html', 'Page not found | Mavic 3 Flight Trainer', 'This page does not exist.', index=False, order=99)
def not_found(p):
    return (f'<div class="wrap opener missing"><div class="lead"><p class="error-code">404</p><h1>Page not found</h1>'
            f'<p class="lede">This link may have changed. Go back to the trainer or find the lesson you were looking for.</p>'
            f'<div class="acts">{button("Back to home", BASE)}{link("lessons/", "Find a lesson")}</div></div>'
            f'<figure class="lead-shot detail">{render_art("airframe-rotor")}</figure></div>')
