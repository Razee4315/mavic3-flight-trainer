# Twelve animated drills. The printable sheet and the page share descriptions from drill_plans.py.
from pages import page, BASE, DOCS
from layout import intro, table, qa, app, button, article_ld, href
from guide_kit import related, sources, live, MANUAL, TODAY
from drill_plans import DRILLS, plan, gate, numbers

H1 = '12 drone manoeuvres'
SHEET = 'guides/drone-maneuvers/drone-maneuvers-cheat-sheet.pdf'   # made by make_extras.py
CAA = 'https://regulatorylibrary.caa.co.uk/2019-947/Content/AMC-GM/AMC2%20UAS%20OPEN%20030%202%20b%20UAS.htm'


def drill(n, d):
    return f'''<article class="drill" id="drill-{n}">
<div class="fig">{plan(n)}<div class="hands">{gate("L", d.hands)}{gate("R", d.hands)}<span class="hint">Left stick, right stick</span></div></div>
<div class="txt"><h3><span class="mono">{n}</span><span class="name">{d.name}</span></h3>
<p class="size">{d.size}</p>
<p class="do">{d.do}</p>
<dl><div><dt>Aim for</dt><dd>{d.test}</dd></div><div><dt>Common mistake</dt><dd>{d.slip}</dd></div></dl>
<a class="more" href="{app(lesson=d.lesson)}">Practise in lesson {d.lesson}</a></div>
</article>'''


@page('guides/drone-maneuvers/', '12 Drone Manoeuvres for Beginners',
      'Practise 12 drone manoeuvres with animated flight paths and Mode 2 stick diagrams. Fly the linked lessons and print the one-page drill sheet.',
      crumb='Drone manoeuvres', parents=[('guides/', 'Guides')], group='guides', order=110, updated=TODAY, image='share-maneuvers',
      teaser='Follow the sticks through 12 drills, from a steady hover to flying without GPS.',
      schema=lambda p: [article_ld(p, H1, '2026-12-26')])
def drills(p):
    sheet = DOCS / SHEET
    pdf = f'<a class="more" href="{BASE}{SHEET}">Drill sheet (PDF, {sheet.stat().st_size / 1000:.0f} kB)</a>' if sheet.is_file() else ''
    overview = table(('Drill', 'Height and distance', 'Mode 2 controls', 'Goal'), [(f'<a href="#drill-{n}">{n}. {d.name}</a>', d.size, d.sticks, d.test) for n, d in enumerate(DRILLS, 1)], label='The twelve drills at a glance')
    body = ''.join(drill(n, d) for n, d in enumerate(DRILLS, 1))
    parts = [
        ('outside', 'Taking the drills outside', '''
<p>Start with a short hover even if you have finished all twelve drills in the simulator. Wind, visibility and the space you need to stop will differ in the field.</p>
<ul><li>Check local rules and airspace restrictions. Choose a flat, open field with light winds, well away from people, buildings, trees and wires.</li>
<li>Keep the drone in sight. Start in Cine or Normal. Sport disables obstacle sensing and needs at least 30 m to brake in still air.</li>
<li>Use ground markers for the square and orbit. Practise precision landings on a flat mat on the ground.</li>
<li>Keep rooftop landings and the no-GPS exercise in the simulator.</li></ul>'''),
        ('nose-in', 'Steering when the drone faces you', '''
<p>When you face the drone head-on, its right is your left. In Mode 2, push the right stick right to reach the marker on your left. Push it left to move back to your right.</p>
<p>Forwards now brings the drone towards you. Start with short movements. With GPS position hold, release the stick and let the drone brake before you change direction. Try this in drills 7 and 8.</p>'''),
        ('figure-8', 'How to fly a figure eight', f'''
<ol class="numbered"><li>Picture two markers about 16 m apart. Start behind the midpoint at a height of 5 m.</li>
<li>Use the right stick to fly forwards towards the gap at a steady pace.</li>
<li>Move the left stick slightly right to circle the right marker.</li>
<li>Centre the left stick as you cross the midpoint again.</li>
<li>Move it slightly left to circle the other marker. Keep the forward speed steady.</li></ol>
<p>If one loop is wider, check both your speed and how far you move the left stick. <a class="inline" href="{app(lesson=9)}">Lesson 9</a> marks the route with seven rings.</p>'''),
        ('how-long', 'When to move on', '''
<p>Aim for three smooth attempts in a row. If you keep missing the same marker, slow down or revisit the previous drill. Take a break when you feel tired.</p>
<p>These exercises cover some of the skills in the UK Civil Aviation Authority’s A2 training guidance, including hovering, changing direction and following a route. You still need to complete the required practical training with an aircraft.</p>'''),
        ('questions', 'Questions', qa([
            ('What should I practise first?', 'Start with a hover. Climb to about 3 m, centre the sticks and hold your position for five seconds. Land gently on the same spot.'),
            ('What are the basic drone manoeuvres?', 'Climb and descend, turn on the spot, fly forwards and backwards, and slide sideways. Combine these movements to fly an orbit or a figure eight.'),
            ('Why do the controls feel reversed?', 'The sticks move the drone relative to its nose. When it faces you, its left is your right, just like a person standing opposite you.'),
            ('Do I need GPS for these drills?', 'The simulator models GPS position hold for drills 1 to 11. Drill 12 switches it off so you can practise correcting drift. Before flying outside, confirm a strong positioning signal and the correct home point.'),
            ('Which stick mode do the diagrams use?', f'Mode 2, the default layout on the RC-N1. If you use another layout, <a class="inline" href="{href("guides/mode-1-vs-mode-2/")}">compare stick modes</a>.')])),
    ]
    text = ''.join(f'<section aria-labelledby="{i}"><h2 id="{i}">{t}</h2>{b}</section>' for i, t, b in parts)
    text += sources([('UK Civil Aviation Authority, practical training for the A2 subcategory', CAA), ('Mavic 3 user manual v2.3, flight modes on page 14', MANUAL)], p)
    return (intro(H1, 'Start with a hover, then try a square, an orbit and a figure eight. Follow the stick diagrams and practise each skill in the simulator.',
                  button('Start drill 1', app(lesson=2)) + pdf, 'airframe-overhead')
            + f'<div class="wrap over"><h2 class="sr">All 12 drills</h2>{overview}</div>'
            + f'<section class="wrap drills" aria-labelledby="drills"><h2 id="drills">Watch the flight path and sticks</h2><p class="lede">Select <strong>Watch the sticks</strong> to see each movement in Mode 2. The animations are sped up. Each link opens a lesson that uses the same skill.</p>{body}</section>'
            + f'<div class="wrap doc tight"><div class="prose">{text}</div></div>' + related('guides/mode-1-vs-mode-2/', 'lessons/', 'download/')
            + f'\n<script type="application/json" id="flights">{numbers()}</script>' + live())
