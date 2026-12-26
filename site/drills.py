# Twelve drills with drawings that fly. Sizes and tests repeat the lessons; everything about a drill is in drill_plans.py.
from pages import page, BASE, DOCS
from layout import intro, table, qa, app, button, article_ld, href
from guide_kit import related, sources, live, MANUAL, TODAY
from drill_plans import DRILLS, plan, gate, numbers

H1 = '12 drone maneuvers to practise, in order'
SHEET = 'guides/drone-maneuvers/drone-maneuvers-cheat-sheet.pdf'   # made by cheat_sheet.py
CAA = 'https://regulatorylibrary.caa.co.uk/2019-947/Content/AMC-GM/AMC2%20UAS%20OPEN%20030%202%20b%20UAS.htm'


def drill(n, d):
    return f'''<article class="drill" id="drill-{n}">
<div class="fig">{plan(n)}<div class="hands">{gate("L", d.hands)}{gate("R", d.hands)}<span class="hint">Left stick, right stick</span></div></div>
<div class="txt"><h3><span class="mono">{n}</span><span class="name">{d.name}</span></h3>
<p class="size">{d.size}</p>
<p class="do">{d.do}</p>
<dl><div><dt>You have it when</dt><dd>{d.test}</dd></div><div><dt>Usual mistake</dt><dd>{d.slip}</dd></div></dl>
<a class="more" href="{app(lesson=d.lesson)}">Fly it now in lesson {d.lesson}</a></div>
</article>'''


@page('guides/drone-maneuvers/', 'Drone Maneuvers for Beginners: 12 Drills to Fly',
      'Twelve drone practice drills in order, with stick moves, sizes, heights and common mistakes. Fly each one in your browser, then print the cheat sheet.',
      crumb='Drone maneuvers', parents=[('guides/', 'Guides')], group='guides', order=110, updated=TODAY, image='share-maneuvers',
      teaser='Twelve drills from the first hover to flying without GPS, with drawings that fly and a sheet to print.',
      schema=lambda p: [article_ld(p, H1, TODAY)])
def drills(p):
    sheet = DOCS / SHEET
    pdf = f'<a class="more" href="{BASE}{SHEET}">Print the one-page sheet (PDF, {sheet.stat().st_size / 1000:.0f} kB)</a>' if sheet.is_file() else ''
    overview = table(('Drill', 'Height and size', 'Sticks in Mode 2', 'You have it when'), [(f'<a href="#drill-{n}">{n}. {d.name}</a>', d.size, d.sticks, d.test) for n, d in enumerate(DRILLS, 1)], label='The twelve drills at a glance')
    body = ''.join(drill(n, d) for n, d in enumerate(DRILLS, 1))
    parts = [
        ('outside', 'Taking the drills outside', '<p>Start again at drill 1, however well it went on the screen. Real wind, a real price tag and other people change how it feels.</p><ul><li>Pick a wide open field in light wind, with nobody underneath and no trees, wires or buildings close by.</li><li>Use Cine or Normal. In Sport the Mavic 3 does not sense obstacles, and the manual asks for at least 30 m to stop.</li><li>Lay out the square with four jackets or cones and pace out the sides. A long step is about a metre.</li><li>Keep the drone where you can see it, and know the rules of your country before you go.</li><li>Do drill 12 only in the simulator, unless an instructor stands next to you.</li></ul>'),
        ('nose-in', 'The rule for flying nose-in', '<p>When the drone faces you, its left is your right. Do not try to turn the picture round in your head. Ask one question instead: <strong>which way does the drone want to go?</strong> Move the right stick to the side the drone itself would call right or left.</p><p>A second way works for many people. If the drone slides to one side and you want to stop it, push the stick <strong>towards the side it is drifting to</strong>. Facing you, that is the push that brings it back. Drills 7 and 8 are there to make this boring.</p>'),
        ('figure-8', 'How to do a figure 8 with a drone', '<ol class="numbered"><li>Put two markers about 16 m apart and climb to 5 m. Stand behind the middle.</li><li>Fly towards the gap between them at walking speed, nose first.</li><li>In the gap, keep the right stick up and hold the left stick a little to the right. Go round the right marker.</li><li>Let the turn go as you come back to the gap, and cross the middle in a straight line.</li><li>Now hold the left stick a little to the left and go round the other marker.</li></ol><p>If the loops come out different in size, your forward speed is changing. Slow down until you can hold it still, and only then make the loops smaller. <a class="inline" href="' + app(lesson=9) + '">Lesson 9</a> puts seven gates on the line so you can see where it bends.</p>'),
        ('how-long', 'How long should each drill take?', '<p>Do not count hours. Repeat a drill until you have flown it cleanly three times in a row, then move on. If a new drill falls apart, go back one. Stop when you get tired, because that is when bad habits start.</p><p>The list covers much of what a regulator asks for. The UK Civil Aviation Authority asks pilots who train for the A2 certificate to practise hovering in all orientations, wide and tight turns, straight flight at a constant height, following a path, return to home, landing, and flying when the positioning system fails. Time in a simulator does not count as that practice, but it is a good place to make the first mistakes.</p>'),
        ('questions', 'Questions', qa([
            ('What should I practise first?', 'The hover. If you can climb to 3 m, let go, wait and land on the same spot, every other drill has a safe way out: stop and hover.'),
            ('What are the basic drone maneuvers?', 'Climb and descend, turn on the spot, forward and back, and slide left and right. Everything else in this list, including the orbit and the figure eight, is two of them at the same time.'),
            ('Why do the controls feel reversed?', 'Because the drone is facing you. The sticks move the drone as seen from its own nose, so left and right swap over when it turns round.'),
            ('Do I need GPS for these drills?', 'Not in the simulator. Outside, wait until DJI Fly says the home point is recorded. Then the drone holds its place when you let go.'),
            ('Which stick mode do the drawings use?', f'Mode 2, the DJI default. If you fly another layout, <a class="inline" href="{href("guides/mode-1-vs-mode-2/")}">see where each move goes</a>.')])),
    ]
    text = ''.join(f'<section aria-labelledby="{i}"><h2 id="{i}">{t}</h2>{b}</section>' for i, t, b in parts)
    text += sources([('UK Civil Aviation Authority, practical self-training for the A2 category', CAA), ('Mavic 3 user manual v2.3, flight modes on page 14', MANUAL)], p)
    return (intro(H1, 'Start with a steady hover, then climb, turn and fly a square. After that, face the drone towards you, circle something, and finish with a figure eight and a landing on a small pad. Every drill below has a size, a height, the stick moves and a test, and you can fly each one now.',
                  button('Fly drill 1', app(lesson=2)) + pdf)
            + f'<div class="wrap over"><h2 class="sr">The list</h2>{overview}</div>'
            + f'<section class="wrap drills" aria-labelledby="drills"><h2 id="drills">See your thumbs before you fly</h2><p class="lede">Press the button under a drawing. The drone flies the drill, a little faster than you should, and the two sticks show what your thumbs would do.</p>{body}</section>'
            + f'<div class="wrap doc tight"><div class="prose">{text}</div></div>' + related('guides/mode-1-vs-mode-2/', 'lessons/', 'download/')
            + f'\n<script type="application/json" id="flights">{numbers()}</script>' + live())
