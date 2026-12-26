# Two guides for people about to fly for real: the first ten minutes, and what drone tests ask you to do in the air.
from pages import page, DOCS
from layout import article, article_ld, table, note, qa, practise, button, link, app
from facts import DRAWN
from guide_art import frame, stack, hill, ticks, drawing, paper, PAUSE_ART
from flight_guides import MANUAL, SPECS, HUB, PUBLISHED

H_FIRST = 'Your first drone flight, minute by minute'
SHEET = 'guides/first-drone-flight/first-drone-flight-checklist.pdf'
# The printed sheet uses the same lists: site/print/make_pdfs.py reads them from here.
AT_HOME = ['Charge the drone battery, the remote and the phone.', 'Install DJI Fly, sign in, and load the map of the place while you have internet.', 'Update the drone and the remote at home, not in the field.',
           'Check the rules for the place: registration, test, height limit, closed areas.', 'Look at the forecast. No rain, no fog, no snow, and light wind.']
AT_THE_FIELD = ['Stand in the open. No people, trees, wires or water close by.', 'Take off the storage cover, then open the front arms, then the rear arms.', 'Look at each blade. No chips, no cracks, and locked on its motor.',
                'Battery clicked in. Camera and sensor windows clean.', 'Set the drone on flat ground with its tail towards you.', 'Switch on the remote, then the drone. Move the switch to C.',
                'Wait for a strong satellite signal and a recorded home point.', 'Set the return height above the tallest thing around you.', 'Read every message in DJI Fly. No warnings left.']
STEPS = [  # minutes, name, lesson, drawing, text
    ('Minutes 0 to 2', 'Hover at 3 m', 2, 'hold', 'Use auto take-off. The drone rises to 1.2 m and waits. Push the left stick up gently until it is at 3 m, then let go of everything. Watch it hold still. Listen to it. This is where it goes whenever you let go.'),
    ('Minutes 2 to 4', 'Up and down', 3, 'updown', 'Left stick only. Climb to 10 m, stop, and come back to 3 m. Do it twice. Let go a little early each time and see how far it runs on.'),
    ('Minutes 4 to 6', 'Turn on the spot', 3, 'yaw', 'Climb to 5 m. Push the left stick sideways and turn one full circle to the left, then one to the right. Stop when the tail points at you again.'),
    ('Minutes 6 to 8', 'Four directions', 4, 'box1', 'Keep the tail towards you, about 4 m up. Right stick only: 10 m forward, stop, back, stop, left, stop, right, stop. Make every stop a full stop.'),
    ('Minutes 8 to 10', 'Land, twice', 2, 'land', 'Hover over your spot and pull the left stick down in short steps. Hold it down on the ground until the motors stop. Then take off once more and do it again.'),
]


@page('guides/first-drone-flight/', 'First Drone Flight: Checklist and 10-Minute Plan',
      'A preflight checklist and a calm first 10 minutes for new drone pilots, written for the DJI Mavic 3. Rehearse it in the browser, then print it.',
      crumb='First drone flight', parents=HUB, group='guides', order=105, updated=PUBLISHED, image='og-first',
      teaser='A checklist to print and a calm plan for the first ten minutes.', schema=lambda p: [article_ld(p, H_FIRST, PUBLISHED)])
def first_flight(p):
    steps = ''.join(f'<div class="g-part"><div><h3>{when}: {name[0].lower() + name[1:]}</h3><p>{text}</p><a class="more" href="{app(lesson=n)}">Rehearse it in lesson {n}</a></div>{drawing(d)}</div>' for when, name, n, d, text in STEPS)
    where = [('A wide, flat field you may fly from', 'Within 5 m of walls and roofs'), ('Grass, or a landing mat on dust', 'Over people, roads or railways'), ('Early in the day, when few people are out', 'Near an airport, or inside a closed zone'),
             ('Wind you can feel but that leaves the branches still', 'Beside power lines, masts or large metal structures'), ('A helper who watches for people', 'Over water. DJI asks for at least 3 m of height there')]
    return frame(article(p, H_FIRST,
        'Go to a wide open field on a calm day, work through a short checklist, and fly for ten minutes no higher than 10 m with the tail of the drone towards you. If anything feels wrong, let go of both sticks: with a good satellite signal, a Mavic 3 stops and hovers.',
        [('plan', 'The ten-minute plan', f'''
<p>Five small tasks, two minutes each. None of them needs more than one stick at a time.</p>
{hill()}
<div class="g-parts">{steps}</div>{PAUSE_ART}
<p>A battery lasts far longer than ten minutes: DJI gives 40 minutes of hovering without wind. Stop anyway. New pilots make most mistakes when they are tired and pleased with themselves. Sit down, look at what you filmed, and fly the same plan once more.</p>'''),
         ('checklist', 'The checklist', f'''
<p>Tick these off here, or print the sheet. The first part is for home, the second for the field.</p>
<h3>At home, the day before</h3>
{ticks(AT_HOME)}
<h3>At the field</h3>
{ticks(AT_THE_FIELD)}
<p>DJI asks for the front arms before the rear ones. The storage cover protects the camera and the blades, and it has to come off before you switch the drone on.</p>
{paper(SHEET, "The checklist on paper", "The same list and the ten-minute plan on one page, for A4 or US Letter. Fold it in half and it fits in the drone bag.", "guides/first-drone-flight/first-drone-flight-checklist.webp")}'''),
         ('where', 'Where to fly, and where not to', f'''
{table(('Good', 'Not here'), where, row_heads=False)}
<p>Obstacle sensing is not a reason to fly near trees. It misses thin branches and wires, and it needs light. {link('guides/mavic-3-flight-modes/#sport-sensing', 'When sensing is off', '')}</p>'''),
         ('stop', 'When to stop', '''
<ul><li>The battery reads 30 percent. On a first flight you want time for a slow landing, and for a second try.</li>
<li>People, dogs or horses come into the field.</li>
<li>The wind picks up, or the drone leans noticeably while it hovers.</li>
<li>DJI Fly shows a warning you do not understand.</li>
<li>You lose track of which way the drone is facing and cannot sort it out in a few seconds.</li></ul>
<p>After landing, switch the drone off first and the remote second. That way the drone is never on without a remote.</p>'''),
         ('panic', 'If something goes wrong', f'''
<ol><li><strong>Let go of both sticks.</strong> With satellites, the drone brakes and hovers. Take a breath.</li>
<li><strong>If it is still moving,</strong> it has probably lost its position. Lean gently against the drift. {link('guides/atti-mode/', 'How to fly without GPS', '')}</li>
<li><strong>If you cannot tell which way it faces,</strong> push the right stick forward for a moment. Moving away from you means the tail is towards you. Coming closer means the nose is.</li>
<li><strong>If it is far away,</strong> hold the Return to Home button and watch it come back. {link('guides/return-to-home/', 'What it does on the way', '')}</li></ol>
<p>Try each of these once in the simulator, on purpose. It is much easier to do something calmly the second time.</p>
{practise((7, 'Practise a drone that faces you'), (12, 'Practise Return to Home'))}'''),
         ('questions', 'Questions', qa([
             ('How high should I go on my first flight?', '3 m for most of it, and never above 10 m. At that height you can see clearly which way the drone faces.'),
             ('Should I use Sport mode?', 'No. Use Cine. Sport is four times as fast, needs 30 m to stop and turns obstacle sensing off.'),
             ('Should I take off by hand or use auto take-off?', 'Auto take-off the first time. It climbs to 1.2 m and waits for you, so you start with both hands free. Start the motors with the sticks once that feels easy.'),
             ('Can I catch the drone in my hand?', 'Not on a first flight. DJI says not to take off from your hand either. Use the ground.'),
             ('Do I need a licence?', f'That depends on the country, but at 895 g a Mavic 3 is heavy enough for registration and an online test in the US, the UK and the EU. {link("guides/drone-test-flying-skills/", "What each test asks for", "")}')]))],
        button('Rehearse it in lesson 2', app(lesson=2)) + f'<a class="more" href="#checklist">Checklist and PDF</a>', 'guide-first',
        [MANUAL, SPECS], ['guides/drone-maneuvers/', 'guides/return-to-home/', 'guides/mode-1-vs-mode-2/', 'guides/drone-test-flying-skills/']))


# ---------------------------------------------------------------- drone tests
H_TESTS = 'Do drone tests include flying? What to practise for each'


@page('guides/drone-test-flying-skills/', 'Flying Skills for Drone Tests: US, UK, EU, Canada',
      'Which drone tests include real flying and which are theory only, the skills each one names, and how to rehearse them. Checked against official sources.',
      crumb='Flying skills for drone tests', parents=HUB, group='guides', order=160, updated=PUBLISHED, image='og-tests',
      teaser='Which tests include flying, and which lessons cover the skills.', schema=lambda p: [article_ld(p, H_TESTS, PUBLISHED)])
def test_skills(p):
    none, own, seen = (f'<span class="nb"><span class="g-mark{c}"></span>{t}</span>' for c, t in (('', 'None'), (' g-half', 'On your own'), (' g-full', 'Reviewed')))
    tests = [('US, for fun', 'TRUST, a free online safety test', none, 'Pass it before you fly. Register a drone of 250 g or more.'),
             ('US, for work', 'Part 107 knowledge test', none, 'From age 16. Renew the knowledge online every 24 months.'),
             ('UK, first step', 'Flyer ID, an online theory test', none, 'Needed from 100 g. With a camera you also need an Operator ID.'),
             ('UK, A2 certificate', 'Theory test of at least 30 questions', own, 'You train alone, keep a flight log and declare it. Valid for five years.'),
             ('EU, A1 and A3', 'Online course and 40 questions', none, '75 percent to pass. This covers class C1, such as a Mavic 3 with that label.'),
             ('EU, A2', 'A second exam of at least 30 questions', own, 'You declare your own practical training before the exam.'),
             ('Canada, advanced', 'Online exam of 50 questions, 80 percent to pass', seen, 'A flight review in person, after the exam.')]
    skills = [  # lesson, name, words of the rule in short, what to look for
        (2, 'Hover and stay stable', 'UK A2', 'Five seconds inside a 2.5 m ring, hands off, then a soft landing.'),
        (4, 'Fly straight at one height, change speed and direction', 'UK A2, Canada', 'Five gates. Stop fully at each one, and do not let the height wander.'),
        (6, 'Wide turns and tight turns', 'UK A2', 'A 25 m square with the nose leading. Then try the same corners faster.'),
        (9, 'Follow a path', 'UK A2', 'Seven gates in a figure eight, turning all the time.'),
        (7, 'Bring it back when you cannot tell which way it faces', 'UK A2', 'The drone faces you, and left and right swap over.'),
        (12, 'Return to home, and take over from it', 'UK A2, Canada', 'Start it, stop it with one press, start it again.'),
        (11, 'Lose the position system and stay in control', 'UK A2', 'No satellites and a 7 m/s side wind.'),
        (10, 'Land where you meant to', 'UK A2, Canada', 'Down on a roof, within 1.2 m of the centre of the pad.'),
        (14, 'Keep clear of obstacles', 'UK A2', 'A street, a cable that sensors miss, and people below.')]
    listing = ''.join(f'<div class="g-skill">{drawing(DRAWN[n - 1])}<div><h3>{name}</h3><p>{look} <em>Named in: {where}.</em></p><a class="more" href="{app(lesson=n)}">Fly lesson {n}</a></div></div>' for n, name, where, look in skills)
    return frame(article(p, H_TESTS,
        'Most do not. The US tests and the first step in the UK and the EU are theory only, the A2 certificate asks you to practise by yourself and declare it, and Canada\'s advanced certificate includes a flight in front of a reviewer.',
        [('glance', 'Which tests include flying', f'''
{stack(('Where', 'The test', 'Flying part', 'Good to know'), tests, 'Checked on 26 December 2026 against the official sources at the end of this page. Rules change, so read the page of your own authority before you book anything.')}
<p>This table is about the tests, not about where you may fly. An 895 g Mavic 3 needs registration in the US, and a Flyer ID and an Operator ID in the UK.</p>'''),
         ('skills', 'The flying skills they name, and where to rehearse them', f'''
<p>Two sets of rules say what the flying should include. The guidance for the A2 certificate lists the skills your own training has to cover; we used the UK text, and EASA has a similar list for the EU. Transport Canada tells its reviewers what to look for: flying by hand, landing, and what you do when the link to the drone is lost. Here they are in plain words, with a lesson for each.</p>
<div class="g-skills">{listing}</div>{PAUSE_ART}
<p>The UK list also has a ground part: check the weather, the area, the people around and the drone itself, and plan what you do if someone walks in. {link('guides/first-drone-flight/#checklist', 'A checklist for that part', '')}</p>'''),
         ('canada', 'What the Canadian flight review adds', '''
<p>A flight review is a meeting in person, with ground work first and then a flight. The reviewer may give you a mission to plan before the day. Expect to be asked about two emergencies, and to answer without searching for words:</p>
<ul><li><strong>Lost link.</strong> How is Return to Home set, at what height, how do you notice that the link is gone, and whom do you call?</li>
<li><strong>Fly-away.</strong> Where was the drone last seen, which way was it going and how high, how long can it still fly, and whom do you tell?</li></ul>
<p>Write both answers on a card, with the phone numbers for the place where you fly. If a review does not go well, you may try again after 24 hours.</p>'''),
         ('rehearse', 'A rehearsal in nine lessons', f'''
<p>Fly the nine lessons above in the order shown. Repeat each one until you have done it cleanly three times in a row. Then do the same thing outside with your own drone, starting again with the hover.</p>
{practise((2, 'Start with lesson 2'))}{link('guides/drone-maneuvers/', 'Twelve drills with sizes and heights', '')}'''),
         ('counts', 'Does simulator time count?', '''
<p><strong>Treat it as rehearsal only.</strong> We found no official text in these places that accepts simulator time as the practical part. The UK rules ask for a flight log as proof, and for training with a drone that flies and handles like the one you will use. There is no set number of hours, but the hours you declare must be real ones.</p>
<p>What a simulator does give you is the hands. If hovering and turning are already automatic, your outdoor time goes into wind, people and judgement.</p>'''),
         ('questions', 'Questions', qa([
             ('Does Part 107 have a flight test?', 'No. The rule asks for a knowledge test, an age of at least 16, English, and no health problem that makes flying unsafe. It says nothing about a flight test.'),
             ('Is there a practical exam for the A2 certificate?', 'Not one that somebody watches. You train by yourself, away from other people, and declare in writing that you have done it.'),
             ('Does a Mavic 3 need the A2 certificate in the EU?', 'With a C1 label it flies in subcategory A1, which needs the online course and exam only. The heavier Mavic 3 Pro is class C2, and flying that one near people takes the A2 certificate.'),
             ('What is a drone flight review?', 'In Canada, the in-person check for the advanced certificate. In the US, the same words usually mean the regular check for pilots of crewed aircraft.')]))],
        button('Start with lesson 2', app(lesson=2)), 'guide-tests',
        [('FAA: recreational flyers and TRUST', 'https://www.faa.gov/uas/recreational_flyers'), ('14 CFR 107.61, who can get a remote pilot certificate', 'https://www.law.cornell.edu/cfr/text/14/107.61'), ('14 CFR 107.65, keeping the knowledge current', 'https://www.law.cornell.edu/cfr/text/14/107.65'),
         ('UK CAA: Flyer ID and Operator ID', 'https://www.caa.co.uk/drones/open-category/drone-code/getting-what-you-need-to-fly-legally/'), ('UK CAA: A2 Certificate of Competency', 'https://www.caa.co.uk/drones/specific-category/remote-pilot-qualifications/a2-certificate-of-competency-a2-cofc/'),
         ('UK CAA: skills for A2 practical training', 'https://regulatorylibrary.caa.co.uk/2019-947/Content/AMC-GM/AMC2%20UAS%20OPEN%20030%202%20b%20UAS.htm'), ('UK CAA: the full regulation with its guidance, including the flight log for A2 (PDF)', 'https://regulatorylibrary.caa.co.uk/2019-947-pdf/PDF.pdf'), ('EASA: open category', 'https://www.easa.europa.eu/en/domains/drones-air-mobility/operating-drone/open-category-low-risk-civil-drones'),
         ('Regulation (EU) 2019/947, UAS.OPEN.020 and 030', 'https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02019R0947-20220404'), ('Transport Canada: complete a flight review', 'https://tc.canada.ca/en/aviation/drone-safety/drone-pilot-licensing/complete-flight-review-drones'),
         ("Transport Canada: flight reviewer's guide, TP 15395 (March 2025)", 'https://tc.canada.ca/sites/default/files/2025-03/TP15395_E.pdf')],
        ['guides/drone-maneuvers/', 'guides/first-drone-flight/', 'guides/return-to-home/', 'guides/atti-mode/']))
