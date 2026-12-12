# The Mavic 3 Flight Trainer website. build.py calls build(docs_dir).
# Every page shares one layout; each one has its own title, description, canonical URL and structured data.
import json, datetime, pathlib, html

SITE = 'https://razee4315.github.io/mavic3-flight-trainer/'
BASE = '/mavic3-flight-trainer/'
NAME = 'Mavic 3 Flight Trainer'
REPO = 'https://github.com/Razee4315/mavic3-flight-trainer'
APP = BASE + 'app/'
TODAY = datetime.date.today().isoformat()
NAV = [('', 'Overview'), ('features/', 'Features'), ('lessons/', 'Lessons'), ('controls/', 'Controls'), ('faq/', 'FAQ')]
BRAND = f'<a class="flight-brand" href="{BASE}"><img src="{BASE}assets/logo.svg" alt="" width="40" height="34"><span>Mavic 3 <em>Flight Trainer</em></span></a>'


def line_icon(path):
    return f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{path}"/></svg>'


ICON = {
    'play': '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
    'arrow': line_icon('M5 12h14m-6-6 6 6-6 6'),
    'launch': line_icon('M5 19 19 5M6 5h13v13'),
    'book': line_icon('M12 6q-4-3-10-1v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14'),
    'keyboard': line_icon('M3 5h18q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V6q0-1 1-1ZM6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15h8'),
    'gamepad': line_icon('M7 6h10q4 0 5 10c.6 5-3 5-6 0H8c-3 5-6.6 5-6 0Q3 6 7 6ZM6 11h4m-2-2v4m7-1h.1m2.9-2h.1'),
    'touch': line_icon('M7 12V6a2 2 0 0 1 4 0v5-2a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v5q0 6-6 6h-1c-3 0-5-3-9-8-1-2 1-4 4-2ZM3 7a6 6 0 0 1 11-3'),
    'menu': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
}

LESSONS = [
    ('Basics', '~10 min', [
        ('Meet your RC-N1 remote', 'Explore every stick, mode switch, and camera button on the 3D controller while the propellers stay safely locked.'),
        ('First takeoff & steady hover', 'Lift off with Auto Takeoff or the two-stick start command, let GPS hold a steady hover, and touch down gently.'),
        ('Climb & turn (Altitude & Yaw)', 'Climb smoothly to 10 m, spin a full 360° circle each way in place, and land centered on the home pad.'),
        ('Fly forward, back & sideways', 'Glide through five floating gates using right-hand forward/back (Pitch) and left/right slide (Roll).'),
    ]),
    ('Orientation', '~12 min', [
        ('Square pattern, facing away (Tail-in)', 'Fly to all four corners of a 25 m square while keeping the drone pointed away from you so left and right stay intuitive.'),
        ('Nose-forward circuit', 'Fly the 25 m square again, turning at each corner so the camera always faces the direction you travel.'),
        ('Facing you — reversed controls (Nose-in)', 'Hover and steer while the drone points toward you, building calm muscle memory when left and right feel mirrored.'),
        ('Orbit the water tower', 'Blend sideways slide and gentle turning to circle a landmark smoothly while keeping it centered in the camera.'),
    ]),
    ('Advanced', '~15 min', [
        ('Figure-eight course', 'Thread seven gates along a figure-eight track with smooth, continuous banked turns.'),
        ('Rooftop precision landing', 'Climb above an elevated clubhouse roof, line up with the downward camera, land on the rooftop pad, and fly back home.'),
        ('Wind & no-GPS drift (ATTI mode)', 'Lose GPS position hold in a 7 m/s crosswind and manually lean against the breeze to hold your spot in Attitude (ATTI) mode.'),
        ('Return to Home (RTH)', 'Fly across the training field, trigger automatic Return to Home, practice cancelling mid-flight, then let the Mavic 3 land itself.'),
        ('Cinematic gimbal & zoom shot', 'Switch to gentle Cine mode, tilt the stabilized gimbal, frame your subject with 1x–28x Explore Mode zoom, and capture the shot.'),
    ]),
]

FAQ = [
    ("I've never flown a drone before — where do I start?",
     "Just click Start flying. The simulator opens in Beginner HUD mode with plain-English labels (Height, Distance, Speed) and an interactive First-Flight Coach. Hold T (or hold the on-screen Takeoff button) to lift off automatically, and remember: anytime you let go of the keys or sticks, GPS automatically brakes and hovers the drone safely in mid-air."),
    ('Is the Mavic 3 Flight Trainer free?',
     'Yes. It is 100% free and open source, and runs directly in your browser with no download, account, or installation.'),
    ('Do I need a physical controller?',
     'No. Your keyboard (WASD + Arrow keys) and mouse work right away. Xbox, PlayStation, and USB RC transmitters work automatically via gamepad support, and phones or tablets display on-screen touch sticks.'),
    ('Which stick mode should I use?',
     'Keep Mode 2, which is already selected by default. Mode 2 is the standard DJI layout worldwide: your left hand controls Up/Down and Turn Left/Right (Throttle & Yaw), while your right hand controls Forward/Back and Slide Left/Right (Pitch & Roll). Only switch to Mode 1 or Mode 3 if you already fly a physical remote configured that way.'),
    ('How realistic is the flight behaviour?',
     'It is tuned to official DJI Mavic 3 specifications: Cine, Normal, and Sport speeds (5 / 15 / 21 m/s) and tilt limits (25° / 30° / 35°), GPS hover braking, no-GPS ATTI wind drift, APAS 5.0 Brake & Bypass obstacle sensing with real wire and water blind spots, Smart Return to Home, a 4S LiHV battery voltage curve (15.4 V nominal / 17.6 V max), and 1x–28x Explore Mode dual-camera zoom. It is built as a practical training aid rather than an aerodynamic wind-tunnel replica.'),
    ('Can it replace real-world flight practice?',
     'No simulator replaces outdoor airmanship. Use the trainer to build stick confidence, nose-in orientation, and emergency habits risk-free, then practice with your real aircraft in a wide-open area while following the official DJI manual and local aviation rules.'),
    ('Does it work on a phone or tablet?',
     'Yes. It runs in modern mobile browsers including Chrome and Safari, complete with responsive dual touch sticks on screen.'),
    ('Is this an official DJI product?',
     'No. Mavic 3 Flight Trainer is an independent Final Year Project and is not affiliated with, sponsored, or endorsed by DJI.'),
]

CSC_SVG = '''<svg viewBox="0 0 360 156" role="img" aria-label="Combination Stick Command diagram showing left stick pulled down-right and right stick pulled down-left" class="csc-svg">
  <g transform="translate(88,74)">
    <circle r="52" class="csc-ring"/>
    <line x1="-44" y1="0" x2="44" y2="0" class="csc-axis"/>
    <line x1="0" y1="-44" x2="0" y2="44" class="csc-axis"/>
    <circle r="6" class="csc-origin"/>
    <line x1="5" y1="5" x2="27" y2="27" class="csc-arrow"/>
    <polygon points="34,34 22,31 31,22" class="csc-head"/>
    <circle cx="32" cy="32" r="10" class="csc-knob"/>
    <text y="72" text-anchor="middle" class="csc-lbl">Left stick: Down-In (S + D)</text>
  </g>
  <g transform="translate(272,74)">
    <circle r="52" class="csc-ring"/>
    <line x1="-44" y1="0" x2="44" y2="0" class="csc-axis"/>
    <line x1="0" y1="-44" x2="0" y2="44" class="csc-axis"/>
    <circle r="6" class="csc-origin"/>
    <line x1="-5" y1="5" x2="-27" y2="27" class="csc-arrow"/>
    <polygon points="-34,34 -31,22 -22,31" class="csc-head"/>
    <circle cx="-32" cy="32" r="10" class="csc-knob"/>
    <text y="72" text-anchor="middle" class="csc-lbl">Right stick: Down-In (↓ + ←)</text>
  </g>
</svg>'''


def esc(s): return html.escape(s, quote=True)


def layout(path, title, desc, body, schema=(), noindex=False, crumbs=None):
    url = SITE + path
    nav = ''.join(f'<li><a href="{BASE}{p}"{" aria-current=page" if p == path else ""}>{n}</a></li>' for p, n in NAV)
    ld = list(schema)
    if crumbs:
        ld.append({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE},
            {'@type': 'ListItem', 'position': 2, 'name': crumbs, 'item': url}]})
    ld_html = ''.join(f'\n<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>' for x in ld)
    crumb_html = f'<nav class="crumbs" aria-label="Breadcrumb"><a href="{BASE}">Home</a> / {esc(crumbs)}</nav>' if crumbs else ''
    year = datetime.date.today().year
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
{'<meta name="robots" content="noindex">' if noindex else f'<link rel="canonical" href="{url}">'}
<meta name="theme-color" content="#0a0e12" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#f7f8fa" media="(prefers-color-scheme: light)">
<link rel="icon" type="image/svg+xml" href="{BASE}assets/logo.svg">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{NAME}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}assets/img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(desc)}">
<meta name="twitter:image" content="{SITE}assets/img/og.jpg">
<link rel="preload" href="{BASE}assets/fonts/manrope.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{BASE}assets/launch.css">
<link rel="stylesheet" href="{BASE}assets/site.css">{ld_html}
</head>
<body class="{'landing' if not path else 'inside'}">
<a class="skip" href="#main">Skip to content</a>
<header class="nav" id="nav">
  <div class="wrap">
    {BRAND}
    <ul class="links">{nav}<li class="m-cta"><a class="btn primary" href="{APP}">Launch simulator</a></li></ul>
    <a class="btn sm cta" href="{APP}">Launch simulator {ICON['launch']}</a>
    <button class="menu-btn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="nav">{ICON['menu']}</button>
  </div>
</header>
<main id="main">
{crumb_html and f'<div class="wrap page-head">{crumb_html}</div>'}
{body}
</main>
<footer>
  <div class="skyline" aria-hidden="true"><img src="{BASE}assets/valley.svg" loading="lazy" alt="" width="1440" height="188"></div>
  <div class="wrap">
    <div class="foot">
      <div>
        {BRAND}
        <p>A free, beginner-friendly 3D browser simulator for learning the DJI Mavic 3 and RC-N1 remote risk-free. Built as a Final Year Project.</p>
      </div>
      <div><h3>Learn</h3><ul><li><a href="{BASE}lessons/">Lessons</a></li><li><a href="{BASE}controls/">Controls</a></li><li><a href="{BASE}features/">Features</a></li></ul></div>
      <div><h3>Project</h3><ul><li><a href="{BASE}about/">About</a></li><li><a href="{BASE}faq/">FAQ</a></li><li><a href="{REPO}" rel="noopener">GitHub</a></li></ul></div>
    </div>
    <div class="legal"><span>© {year} {NAME}</span><span>Unofficial. Not affiliated with or endorsed by DJI.</span></div>
  </div>
</footer>
<script>
const nav=document.getElementById('nav'),b=nav.querySelector('.menu-btn');
b.addEventListener('click',()=>{{const o=nav.classList.toggle('open');b.setAttribute('aria-expanded',o)}});
document.addEventListener('keydown',e=>{{if(e.key==='Escape' && nav.classList.contains('open')){{b.click();b.focus()}}}});
</script>
</body>
</html>
'''


def home():
    body = f'''
<section class="flight-cover" aria-label="Flight trainer overview">
  <div class="flight-art"><img id="cover-photo" src="{BASE}assets/img/mavic.webp" alt="" fetchpriority="high"></div>
  <div class="flight-layout">
    <div class="flight-copy" aria-live="polite">
      <h1>Learn to fly<br>the Mavic 3.</h1>
      <p>Practice real drone controls with 13 guided lessons and free flight, right in your browser.</p>
      <div class="flight-actions">
        <a class="fly-button primary" href="{APP}?fly=coach">{ICON['play']}Start flying</a>
        <a class="fly-button" href="{BASE}lessons/">{ICON['book']}Explore lessons</a>
      </div>
    </div>
    <div class="flight-base">
      <div class="devices" aria-label="Supported controls">
        <span>{ICON['keyboard']}Keyboard</span><span>{ICON['gamepad']}Gamepad</span><span>{ICON['touch']}Touch</span>
      </div>
      <div class="gallery-controls" aria-label="Overview slides">
        <span id="slide-num">01</span><div class="track"><i></i></div><span>03</span>
        <button aria-label="Previous slide" id="previous">{ICON['arrow']}</button>
        <button aria-label="Next slide" id="next">{ICON['arrow']}</button>
        <button id="play-slides" aria-label="Pause slideshow" hidden><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg></button>
      </div>
    </div>
  </div>
</section>
<section class="tour wrap">
  <div>
    <h2>Inside the simulator</h2>
    <p class="lede">Follow the drone from behind, switch to the stabilized camera, or watch from the pilot’s position on the ground.</p>
    <div class="views" aria-label="Simulator previews">
      <button data-image="flight" aria-pressed="true">Chase view</button>
      <button data-image="camera" aria-pressed="false">Camera view</button>
      <button data-image="lesson" aria-pressed="false">Guided lesson</button>
    </div>
    <a class="text-link" href="{BASE}features/">Explore all features {ICON['arrow']}</a>
  </div>
  <img id="tour-image" src="{BASE}assets/img/flight.webp" width="1440" height="900" loading="lazy" alt="Chase view in the simulator">
</section>
<section class="course wrap">
  <h2>Choose a starting point</h2>
  <div class="tracks">
    <a href="{APP}?lesson=1"><span>Lessons 1–4</span><h3>Flight basics {ICON['arrow']}</h3><p>Meet the RC-N1, lift off, and bring the drone to a steady hover.</p></a>
    <a href="{APP}?lesson=5"><span>Lessons 5–8</span><h3>Orientation {ICON['arrow']}</h3><p>Fly a square, reverse your controls, and orbit the water tower.</p></a>
    <a href="{APP}?lesson=9"><span>Lessons 9–13</span><h3>Advanced flying {ICON['arrow']}</h3><p>Practice rooftop landings, wind drift, and cinematic camera moves.</p></a>
  </div>
  <a class="text-link" href="{BASE}lessons/">View all 13 lessons {ICON['arrow']}</a>
</section>
<script src="{BASE}assets/tour.js" defer></script>'''
    schema = [
        {'@context': 'https://schema.org', '@type': 'WebSite', 'name': NAME, 'url': SITE},
        {'@context': 'https://schema.org', '@type': 'SoftwareApplication', 'name': NAME, 'url': SITE + 'app/',
         'applicationCategory': 'SimulationApplication', 'operatingSystem': 'Any (web browser)',
         'description': 'Free beginner-friendly 3D browser flight simulator for learning the DJI Mavic 3 and RC-N1 remote controls.',
         'image': SITE + 'assets/img/og.jpg', 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'USD'}},
    ]
    return layout('', 'Mavic 3 Flight Trainer: Free Beginner-Friendly DJI Drone Simulator',
                  'Never flown a drone? Learn the DJI Mavic 3 safely in your browser with our First-Flight Coach, Beginner & DJI Fly Pro HUDs, 3D RC-N1 remote, and 13 guided lessons.',
                  body, schema)


def features():
    body = f'''
<div class="wrap page-body">
  <div class="prose">
    <h1>Features &amp; Mavic 3 specifications</h1>
    <p class="lede">Friendly enough for your very first flight, and tuned directly to the official DJI Mavic 3 User Manual.</p>

    <h2>Beginner HUD vs. DJI Fly Pro HUD</h2>
    <p>First-time pilots start in the <strong>Beginner HUD</strong>: plain-English readouts (<em>Height</em>, <em>Distance</em>, <em>Speed</em>), streamlined takeoff and return buttons, and an interactive <strong>First-Flight Visual Coach</strong> that highlights keys as you fly. Whenever you are ready for the real mobile app, switch to the <strong>DJI Fly Pro HUD</strong> for the full cockpit telemetry (<code>H</code>, <code>D</code>, <code>H.S</code>, <code>V.S</code>, live battery voltage, satellite count, proximity radar arcs, and camera rails).</p>

    <h2>Official Mavic 3 flight modes</h2>
    <p>Sliding the <strong>C / N / S</strong> mode switch adjusts horizontal speed, climb and descent limits, maximum body tilt, and obstacle sensing to match published DJI Mavic 3 specifications:</p>
    <div class="table"><table><thead><tr><th>Mode</th><th>Max Speed</th><th>Ascent</th><th>Descent</th><th>Max Tilt</th><th>Obstacle Sensing</th></tr></thead><tbody>
      <tr><td>Cine (C)</td><td>5 m/s</td><td>1 m/s</td><td>1 m/s</td><td>25°</td><td>On (Brake / Bypass)</td></tr>
      <tr><td>Normal (N)</td><td>15 m/s</td><td>6 m/s</td><td>6 m/s</td><td>30°</td><td>On (Brake / Bypass)</td></tr>
      <tr><td>Sport (S)</td><td>21 m/s*</td><td>8 m/s</td><td>6 m/s</td><td>35°</td><td>Off</td></tr>
    </tbody></table></div>
    <p class="table-note">* Official DJI Mavic 3 maximum horizontal speed is 21 m/s (capped at 19 m/s in EU C1 regions).</p>

    <h2>GPS position hold &amp; ATTI (Attitude) mode</h2>
    <p>When GPS satellite lock is active, releasing the sticks automatically brakes the drone and holds its exact spot in mid-air, leaning smoothly against winds up to 12 m/s. If GPS signal is lost, the flight controller enters <strong>ATTI (Attitude) mode</strong> — the drone still keeps its wings level, but it can no longer anchor itself over the ground and will drift with the breeze until you counter-steer by hand.</p>

    <h2>APAS 5.0 obstacle sensing (Brake &amp; Bypass)</h2>
    <p>Directional vision sensors scan forward (20 m), backward (16 m), sideways (25 m), upward (10 m), and downward (18 m). In <strong>Cine</strong> and <strong>Normal</strong> modes, you can choose <strong>Bypass</strong> (APAS 5.0 smoothly steers around or over obstacles), <strong>Brake</strong> (stops cleanly before impact), or <strong>Off</strong>. Just like the real Mavic 3, obstacle sensing is disabled in <strong>Sport</strong> mode and teaches real optical sensor blind spots — including <strong>thin power lines</strong> and <strong>reflective water</strong>.</p>

    <h2>Auto Takeoff, Flight Pause &amp; Combination Stick Command</h2>
    <p>Beginners can lift off anytime with one-button <strong>Auto Takeoff</strong> (climbs and hovers steadily at 1.2 m) and stop instantaneously on every axis with <strong>Flight Pause</strong>. You can also practice the manual two-stick <strong>Combination Stick Command (CSC)</strong> to start and stop the propellers on the pad, complete with DJI's default <em>Emergency Only</em> mid-flight motor-stop protection.</p>

    <h2>Advanced &amp; Smart Return to Home (RTH)</h2>
    <p>Triggering <strong>Return to Home</strong> follows real Mavic 3 distance rules: within 5 m it lands in place; from 5–50 m it flies home at current altitude (climbing to at least 2.0 m if low); beyond 50 m it climbs to your preset RTH height, cruises home at up to 15 m/s with obstacle sensing forced on, and lands on the Home Point. <strong>Smart Low-Battery RTH</strong> starts a cancellable 10-second countdown when remaining energy matches the trip home, while <strong>Critical Low Battery</strong> initiates a protective descent where pushing throttle up still slows your sink rate while reserve charge remains.</p>

    <h2>4S Intelligent Flight Battery</h2>
    <p>Simulates the Mavic 3's 4-cell (4S LiHV, 5000 mAh) Intelligent Flight Battery — reading <strong>17.6 V</strong> fully charged, <strong>15.4 V</strong> nominal in cruise, and realistic voltage sag under load down to critical cutoff (~13.2 V). Forward cruise around 9 m/s benefits from translational lift (46 min max flight time vs. 40 min stationary hover), with selectable Real-Time, Fast Training (6×), or Unlimited battery settings.</p>

    <h2>Hasselblad dual-camera, 3-axis gimbal &amp; Explore Mode zoom</h2>
    <p>A <strong>gimbal</strong> is the motorized 3-axis stabilized mount beneath the nose that keeps your horizon level even while the aircraft pitches into wind or banks through turns. Tilt smoothly from <strong>−90°</strong> (straight down) to <strong>+35°</strong> (upward), tap <code>Fn</code> to toggle between horizon and straight-down views, capture photos or video, and step through authentic <strong>Explore Mode Zoom</strong>: <strong>1x, 2x, 4x</strong> on the 24 mm wide camera and <strong>7x, 14x, 28x</strong> on the <strong>162 mm tele</strong> camera.</p>

    <h2>True-to-life 3D RC-N1 remote &amp; three camera views</h2>
    <p>Watch the physical RC-N1 sticks tilt, mode switch slide, top gimbal dial roll, and clamped smartphone screen stream a live DJI Fly feed as you fly. Switch anytime between three camera views:</p>
    <ul>
      <li><strong>Chase view:</strong> Follows smoothly behind the Mavic 3, pulling back naturally as you accelerate.</li>
      <li><strong>Camera view:</strong> Full-screen stabilized gimbal view, matching what you see on your phone in DJI Fly.</li>
      <li><strong>Pilot view:</strong> Line-of-sight perspective from beside the landing pad to practice real visual orientation.</li>
    </ul>
    <div class="cta-row"><a class="btn primary" href="{APP}?fly=coach">{ICON['play']}Start flying</a></div>
  </div>
</div>'''
    return layout('features/', 'Features: Official Mavic 3 Modes, APAS 5.0, GPS & Beginner HUD | Mavic 3 Flight Trainer',
                  'Cine, Normal and Sport modes synced to the Mavic 3 manual, Beginner vs DJI Fly Pro HUD, APAS 5.0 Brake & Bypass, Smart RTH, 4S battery and 1x–28x Explore zoom.',
                  body, crumbs='Features')


def lessons():
    groups, n, items = '', 0, []
    for g, dur, ls in LESSONS:
        rows = ''
        for t, s in ls:
            n += 1; items.append({'@type': 'ListItem', 'position': n, 'name': t, 'description': s})
            rows += f'<a href="{APP}?lesson={n}" class="lesson"><span class="n">{n:02d}</span><div><h3>{t}</h3><p>{s}</p></div></a>'
        groups += f'<div class="lesson-group"><div class="group-head"><h2>{g}</h2><span class="time-badge">{esc(dur)}</span></div>{rows}</div>'
    body = f'''
<div class="wrap page-body">
  <div class="prose">
    <h1>13 guided drone lessons</h1>
    <p class="lede">Bite-sized, jargon-free lessons that take you from holding a remote for the first time to flying in gusty wind without GPS. Follow them in order at your own pace.</p>
    {groups}
    <div class="cta-row"><a class="btn primary" href="{APP}?lesson=1">{ICON['play']}Start lesson 1</a></div>
  </div>
</div>'''
    schema = [{'@context': 'https://schema.org', '@type': 'ItemList', 'name': 'Mavic 3 training lessons', 'itemListElement': items}]
    return layout('lessons/', '13 Beginner Drone Training Lessons for the DJI Mavic 3 | Mavic 3 Flight Trainer',
                  'Learn takeoff, steady hover, altitude & yaw, reversed nose-in steering, orbits, rooftop landing, no-GPS ATTI wind drift, and Return to Home in 13 guided lessons.',
                  body, schema, crumbs='Lessons')


def controls():
    body = f'''
<div class="wrap page-body">
  <div class="prose">
    <h1>RC-N1 controls &amp; plain-English stick guide</h1>
    <p class="lede">Never touched a drone controller? Here is what the four stick directions mean in everyday English, plus every keyboard and gamepad shortcut.</p>

    <h2>Plain-English stick glossary</h2>
    <p>Drone manuals use four aviation words for stick movements. In the standard <strong>Mode 2</strong> layout, here is all they mean:</p>
    <div class="glossary-grid">
      <div class="gloss-card">
        <div class="gloss-top"><strong>Throttle</strong><span>Up &amp; Down</span></div>
        <p>Climb higher into the sky or descend gently toward the ground. <em>(Left stick <kbd>W</kbd> / <kbd>S</kbd>)</em></p>
      </div>
      <div class="gloss-card">
        <div class="gloss-top"><strong>Yaw</strong><span>Turn Left &amp; Right</span></div>
        <p>Spin the drone's nose left or right in place to aim the camera without moving sideways. <em>(Left stick <kbd>A</kbd> / <kbd>D</kbd>)</em></p>
      </div>
      <div class="gloss-card">
        <div class="gloss-top"><strong>Pitch</strong><span>Fly Forward &amp; Back</span></div>
        <p>Tilt the drone forward to fly ahead where the camera points, or backward to reverse. <em>(Right stick <kbd>↑</kbd> / <kbd>↓</kbd>)</em></p>
      </div>
      <div class="gloss-card">
        <div class="gloss-top"><strong>Roll</strong><span>Slide Left &amp; Right</span></div>
        <p>Strafe sideways left or right while keeping the camera pointed in the same direction. <em>(Right stick <kbd>←</kbd> / <kbd>→</kbd>)</em></p>
      </div>
    </div>
    <p class="muted-tip">Reassuring rule #1: anytime you let go of the keys or sticks in GPS mode, the Mavic 3 automatically brakes and hovers safely in place.</p>

    <h2>Starting the motors: Auto Takeoff vs. 2-Stick CSC</h2>
    <p>Real DJI drones start their propellers on the ground using the <strong>Combination Stick Command (CSC)</strong> — pulling both sticks <strong>down and inward (↘ ↙)</strong> for about a second until the motors spin up, releasing to center, and pushing Throttle up (<kbd>W</kbd>) to lift off. After landing, hold Throttle straight down (<kbd>S</kbd>) to shut the motors off.</p>
    <div class="csc-box">
      <div class="csc-diagram">{CSC_SVG}</div>
      <div class="csc-tip">
        <span class="tip-pill">Beginner tip</span>
        <h3>Skip the 2-stick combo anytime</h3>
        <p>You can also just <strong>hold <kbd>T</kbd> (Auto Takeoff)</strong> or click &amp; hold the on-screen <strong>Takeoff</strong> button! The drone starts its motors, climbs automatically, and hovers steadily at 1.2 m — ideal for laptop keyboards or mouse-only flying.</p>
      </div>
    </div>

    <h2>Keyboard &amp; gamepad shortcuts</h2>
    <div class="table"><table><thead><tr><th>Control / Action</th><th>Keyboard</th><th>Gamepad</th></tr></thead><tbody>
      <tr><td>Left stick (Up/Down &amp; Turn in Mode 2)</td><td><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd></td><td>Left stick</td></tr>
      <tr><td>Right stick (Forward/Back &amp; Slide in Mode 2)</td><td><kbd>↑</kbd> <kbd>←</kbd> <kbd>↓</kbd> <kbd>→</kbd> (or <kbd>I</kbd> <kbd>J</kbd> <kbd>K</kbd> <kbd>L</kbd>)</td><td>Right stick</td></tr>
      <tr><td>Auto Takeoff / Auto Land</td><td>Hold <kbd>T</kbd> (or Takeoff button)</td><td>Hold Start</td></tr>
      <tr><td>Start / stop motors manually (CSC)</td><td><kbd>S</kbd>+<kbd>D</kbd> with <kbd>↓</kbd>+<kbd>←</kbd></td><td>Both sticks down &amp; inward (↘ ↙)</td></tr>
      <tr><td>Instant Flight Pause / Cancel RTH</td><td><kbd>Space</kbd></td><td>Tap B</td></tr>
      <tr><td>Return to Home (RTH)</td><td>Hold <kbd>H</kbd></td><td>Hold B</td></tr>
      <tr><td>Flight mode: Cine / Normal / Sport</td><td><kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd></td><td>D-pad Left / Up / Right</td></tr>
      <tr><td>Gimbal tilt (−90° down to +35° up)</td><td><kbd>Q</kbd> / <kbd>E</kbd></td><td>LT / RT</td></tr>
      <tr><td>Fn — Gimbal recenter (0° / −90°)</td><td>Tap <kbd>F</kbd></td><td>LB</td></tr>
      <tr><td>Explore Mode Zoom (1x–28x)</td><td><kbd>Z</kbd> (cycle) or Hold <kbd>F</kbd> + <kbd>Q</kbd>/<kbd>E</kbd></td><td>RB</td></tr>
      <tr><td>Take photo / start-stop video</td><td><kbd>P</kbd> (<kbd>V</kbd> switches Photo/Video)</td><td>A (X switches Photo/Video)</td></tr>
      <tr><td>Camera only · tap the picture to return</td><td><kbd>B</kbd></td><td>—</td></tr>
      <tr><td>Change camera view (Chase / Camera / Pilot)</td><td><kbd>C</kbd></td><td>Y</td></tr>
      <tr><td>Show / hide 3D RC-N1 remote</td><td><kbd>M</kbd></td><td>On-screen toggle</td></tr>
      <tr><td>Gentle precision input (35% rate)</td><td>Hold <kbd>Shift</kbd></td><td>Fine stick deflection</td></tr>
      <tr><td>Menu, lessons &amp; settings</td><td><kbd>Esc</kbd> (<kbd>R</kbd> resets drone)</td><td>Back / Select</td></tr>
    </tbody></table></div>
    <p>You can also drag either stick directly on the 3D RC-N1 remote with your mouse, or fly with dual multi-touch sticks on a phone or tablet.</p>

    <h2>Controller stick modes (Mode 1, 2 &amp; 3)</h2>
    <p><strong>Mode 2 is the DJI default</strong> — leave it on Mode 2 unless you already fly an alternate stick layout in <em>DJI Fly → Control → Stick Mode</em>.</p>
    <div class="table"><table><thead><tr><th>Stick Mode</th><th>Left Stick</th><th>Right Stick</th></tr></thead><tbody>
      <tr><td>Mode 2 (Default)</td><td>Throttle ↕ (Up/Down) · Yaw ↔ (Turn)</td><td>Pitch ↕ (Fwd/Back) · Roll ↔ (Slide)</td></tr>
      <tr><td>Mode 1</td><td>Pitch ↕ (Fwd/Back) · Yaw ↔ (Turn)</td><td>Throttle ↕ (Up/Down) · Roll ↔ (Slide)</td></tr>
      <tr><td>Mode 3</td><td>Pitch ↕ (Fwd/Back) · Roll ↔ (Slide)</td><td>Throttle ↕ (Up/Down) · Yaw ↔ (Turn)</td></tr>
    </tbody></table></div>
    <div class="cta-row"><a class="btn primary" href="{APP}">{ICON['play']}Practice the controls</a></div>
  </div>
</div>'''
    return layout('controls/', 'DJI RC-N1 Controls, Plain-English Stick Guide & Shortcuts | Mavic 3 Flight Trainer',
                  'Plain-English drone stick glossary (Throttle, Yaw, Pitch, Roll), 2-stick CSC diagram, Auto Takeoff tip, and full keyboard & gamepad controls for the DJI RC-N1.',
                  body, crumbs='Controls')


def faq():
    qs = ''.join(f'<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q, a in FAQ)
    body = f'''
<div class="wrap page-body">
  <div class="prose">
    <h1>Frequently asked questions</h1>
    <p class="lede">Clear, jargon-free answers for first-time flyers and Mavic 3 owners.</p>
    <div style="margin-top:32px">{qs}</div>
    <div class="cta-row"><a class="btn primary" href="{APP}?fly=coach">{ICON['play']}Start flying</a></div>
  </div>
</div>'''
    schema = [{'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
        {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in FAQ]}]
    return layout('faq/', 'FAQ: Free Beginner DJI Mavic 3 Drone Simulator | Mavic 3 Flight Trainer',
                  'Never flown a drone before? Learn where to start, whether you need a controller, which stick mode to pick, and how closely it matches the real DJI Mavic 3.',
                  body, schema, crumbs='FAQ')


def about():
    body = f'''
<div class="wrap page-body">
  <div class="prose">
    <h1>About the project</h1>
    <p class="lede">Why we built a beginner-first DJI Mavic 3 flight simulator.</p>
    <h2>A Final Year Project built for first-time pilots</h2>
    <p>Mavic 3 Flight Trainer began as our Final Year Project. Learning to fly a camera drone outdoors for the first time can be intimidating — unfamiliar aviation terms, reversed controls when the aircraft turns toward you, gusty wind, and the fear of crashing expensive hardware. We wanted a welcoming, zero-risk place in the browser where complete beginners can build calm stick habits before taking a real Mavic 3 into the sky.</p>
    <h2>How it is built</h2>
    <p>The entire simulator runs client-side in a single web page powered by <strong>Three.js</strong> for the 3D training field, Mavic 3 aircraft, and interactive RC-N1 remote controller. Its flight physics, APAS 5.0 obstacle sensing, Smart Return to Home logic, 4S battery discharge curve, and 1x–28x Explore Mode dual-camera zoom are modeled on official DJI Mavic 3 documentation — paired with a plain-English <strong>Beginner HUD</strong> and <strong>First-Flight Coach</strong> that transition smoothly into the authentic <strong>DJI Fly Pro HUD</strong>. View the full source on <a href="{REPO}" rel="noopener">GitHub</a>.</p>
    <div class="note">Unofficial educational training tool. Not affiliated with, sponsored, or endorsed by DJI. Before flying a real aircraft, always read the official DJI Mavic 3 User Manual, check your surroundings, and follow local aviation regulations.</div>
  </div>
</div>'''
    return layout('about/', 'About: A Beginner-First DJI Mavic 3 Simulator | Mavic 3 Flight Trainer',
                  'Why we built the Mavic 3 Flight Trainer: an open-source Final Year Project helping beginners learn DJI Mavic 3 and RC-N1 controls safely in the browser.',
                  body, crumbs='About')


def not_found():
    body = f'''
<section class="hero"><div class="wrap">
  <h1>Page not found</h1>
  <p class="lede">That page doesn't exist. Jump into the simulator or head back to the home page.</p>
  <div class="cta-row"><a class="btn primary" href="{APP}?fly=coach">{ICON['play']}Start flying</a><a class="btn" href="{BASE}">Home</a></div>
</div></section>'''
    return layout('404.html', 'Page not found | Mavic 3 Flight Trainer', 'This page does not exist.', body, noindex=True)


PAGES = {'': home, 'features/': features, 'lessons/': lessons, 'controls/': controls, 'faq/': faq, 'about/': about}


def build(out: pathlib.Path):
    for path, fn in PAGES.items():
        f = out / path / 'index.html'; f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(fn(), encoding='utf-8')
    (out / '404.html').write_text(not_found(), encoding='utf-8')
    urls = list(PAGES) + ['app/']
    pri = {'': '1.0', 'app/': '0.9'}
    sm = ''.join(f'  <url><loc>{SITE}{p}</loc><lastmod>{TODAY}</lastmod><priority>{pri.get(p, "0.7")}</priority></url>\n' for p in urls)
    (out / 'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{sm}</urlset>\n', encoding='utf-8')
    (out / 'robots.txt').write_text(f'User-agent: *\nAllow: /\n\nSitemap: {SITE}sitemap.xml\n', encoding='utf-8')
    (out / '.nojekyll').write_text('', encoding='utf-8')
    print('wrote website:', len(PAGES), 'pages, 404, sitemap.xml, robots.txt')
