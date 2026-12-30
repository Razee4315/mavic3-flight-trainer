# Two guides for people about to fly for real: the first ten minutes, and what drone tests ask you to do in the air.
from pages import page, DOCS
from layout import article, article_ld, table, note, qa, practise, button, link, app
from facts import DRAWN
from guide_art import frame, stack, hill, ticks, drawing, paper, PAUSE_ART
from flight_guides import MANUAL, SPECS, HUB, PUBLISHED
from guide_kit import TODAY

H_FIRST = 'Your first drone flight'
SHEET = 'guides/first-drone-flight/first-drone-flight-checklist.pdf'
# The printed sheet uses the same lists: site/print/make_pdfs.py reads them from here.
AT_HOME = [
    'Charge the flight battery, remote and phone.',
    'Sign in to DJI Fly and check the map of your flight area.',
    'Check for firmware updates before you leave.',
    'Check local rules, airspace, height limits and permissions.',
    'Choose a dry, clear day with light winds.',
]
AT_THE_FIELD = [
    'Find open ground away from people, trees, wires and water.',
    'Remove the cover. Unfold the front arms, rear arms, then blades.',
    'Check the propellers for damage and a secure fit.',
    'Secure the battery. Check the motors can turn freely.',
    'Clean the camera and sensors. Check the gimbal is clear.',
    'Place the drone on level ground with its tail towards you.',
    'Power on the remote and drone. Select Cine and check DJI Fly is connected.',
    'Confirm a strong satellite signal and the correct home point.',
    'Check return height, local height limits and all warnings.',
]
STEPS = [  # minutes, name, lesson, drawing, text
    ('Minutes 0 to 2', 'Hover at 3 m', 2, 'hold', 'In DJI Fly, select automatic take-off and hold to confirm. The drone rises to about 1.2 m. Gently push the left stick up to reach 3 m, then centre it and watch the drone hover.'),
    ('Minutes 2 to 4', 'Up and down', 3, 'updown', 'Use the left stick to climb to 10 m. Pause, then descend to 3 m. Ease off just before each height so the drone has time to slow down. Repeat once.'),
    ('Minutes 4 to 6', 'Turn on the spot', 3, 'yaw', 'Climb to 5 m. Move the left stick sideways to turn a full circle to the right, then one to the left. Finish with the tail facing you.'),
    ('Minutes 6 to 8', 'Four directions', 4, 'box1', 'At 4 m, keep the tail towards you. Use the right stick to fly 10 m forwards, then back to your starting point. Slide 10 m left and return. Stop after each movement.'),
    ('Minutes 8 to 10', 'Land twice', 2, 'land', 'Check the landing area is clear. Hover over it and pull the left stick down gently. After touchdown, hold it fully down until the motors stop. Check the area and battery before repeating.'),
]


@page('guides/first-drone-flight/', 'First Drone Flight: Checklist and 10-Minute Plan',
      'Plan your first ten minutes with a DJI Mavic 3. Practise hovering, turning and landing in the simulator and print the pre-flight checklist.',
      crumb='First drone flight', parents=HUB, group='guides', order=105, updated=TODAY, image='og-first',
      teaser='Five exercises for your first ten minutes and a printable pre-flight checklist.', schema=lambda p: [article_ld(p, H_FIRST, PUBLISHED)])
def first_flight(p):
    steps = ''.join(f'<div class="g-part"><div><h3>{when} · {name}</h3><p>{text}</p><a class="more" href="{app(lesson=n)}">Practise this skill in lesson {n}</a></div>{drawing(d)}</div>' for when, name, n, d, text in STEPS)
    where = [('An open field where you have permission to fly', 'Restricted airspace or an area near an airport'),
             ('A flat, clear take-off and landing area', 'Loose dust, long grass or uneven ground'),
             ('Plenty of room to stop in every direction', 'People, roads, railways, trees or water nearby'),
             ('Clear skies and light winds', 'Fog, rain, snow or strong gusts'),
             ('An unobstructed view of the drone', 'Buildings, power lines, masts or large metal structures nearby')]
    return frame(article(p, H_FIRST,
        'Practise hovering, turning and landing in the simulator. Before you fly outdoors, check the site, the aircraft and the rules for your area.',
        [('plan', 'The ten-minute plan', f'''
<p>Allow about two minutes per exercise. These instructions use the default Mode 2 stick layout on the Mavic 3. The linked lessons teach the same skills at slightly different heights and distances. Lesson 2 starts with a manual take-off.</p>
{hill()}
<div class="g-parts">{steps}</div>{PAUSE_ART}
<p>Take a break after the first ten minutes, or sooner if conditions change. Check the battery before every take-off. Wind, temperature and how you fly all affect how much time you have left.</p>'''),
         ('checklist', 'Pre-flight checklist', f'''
<p>Use this list alongside the Mavic 3 manual. Tick the boxes here or print the sheet to take with you.</p>
<h3>At home</h3>
{ticks(AT_HOME)}
<h3>At the field</h3>
{ticks(AT_THE_FIELD)}
<p>In DJI Fly, check the camera and gimbal, verify Remote ID where required and resolve any warnings before take-off. Set a return height that clears obstacles along the route and stays within local limits.</p>
{paper(SHEET, "Printable checklist and flight plan", "The checklist and all five exercises fit on one page of A4 or US Letter paper.", "guides/first-drone-flight/first-drone-flight-checklist.webp")}'''),
         ('where', 'Choosing a practice area', f'''
{table(('Look for', 'Avoid on your first flight'), where, row_heads=False)}
<p>Keep the drone in sight throughout the flight. Thin branches and wires can be hard for the sensors to detect, even in daylight. {link('guides/mavic-3-flight-modes/#sport-sensing', 'Check when obstacle sensing is available', '')}</p>'''),
         ('stop', 'When to stop', '''
<p>Leave enough battery for a second landing attempt. For this short practice flight, plan to land by 30% and come back earlier if you need more time. Act on battery warnings immediately.</p>
<p>End the exercise and land as soon as it is safe if any of these happen.</p>
<ul><li>People or animals enter your practice area.</li>
<li>The wind picks up or the drone struggles to hold position.</li>
<li>DJI Fly shows a warning you do not understand.</li>
<li>You have trouble seeing the drone or judging which way it faces.</li></ul>
<p>Once the motors stop, switch off the drone, then the remote.</p>'''),
         ('panic', 'If something goes wrong', f'''
<ol><li><strong>Check the flight mode.</strong> During manual flight with position hold, centring the sticks lets the drone brake and hover. Allow room for it to stop.</li>
<li><strong>If the drone drifts,</strong> keep it in sight. Use small corrections against the drift and land in a clear area. {link('guides/atti-mode/', 'How to control drift without GPS', '')}</li>
<li><strong>If you lose track of the heading,</strong> check the aircraft indicator and home point in DJI Fly before moving again.</li>
<li><strong>Before using Return to Home (RTH),</strong> check the satellite signal, home point and route. Hold the RTH button until the remote beeps. Watch the return and be ready to take control. {link('guides/return-to-home/', 'How distance affects the return', '')}</li></ol>
{practise((7, 'Practise nose-in flying'), (12, 'Practise Return to Home'))}'''),
         ('questions', 'Questions', qa([
             ('How high should I go on my first flight?', 'This plan starts at 3 m and goes up to 10 m. Stay within local limits and keep the drone close enough to see which way it faces.'),
             ('Should I use Sport mode?', 'Start in Cine. It responds more gently and limits speed to 5 m/s. Sport disables obstacle sensing and needs at least 30 m to brake in still air.'),
             ('Should I use automatic take-off?', 'It is a useful first step. In DJI Fly, the drone climbs to about 1.2 m and hovers. In the simulator, hold Take off for one second in free flight. Lesson 2 teaches you to start the motors yourself.'),
             ('Can I catch the drone in my hand?', 'Use a clear, level landing spot. Keep your hands away from the propellers until they have stopped.'),
             ('Do I need a licence?', f'Requirements vary by country, aircraft and type of flight. Check registration, training and airspace requirements with your aviation authority before flying. {link("guides/drone-test-flying-skills/", "Compare pilot tests in the US, UK, EU and Canada", "")}')]))],
        button('Start lesson 2', app(lesson=2)) + f'<a class="more" href="#checklist">Checklist and PDF</a>', 'guide-first',
        [MANUAL, SPECS], ['guides/drone-maneuvers/', 'guides/return-to-home/', 'guides/mode-1-vs-mode-2/', 'guides/drone-test-flying-skills/']))


# ---------------------------------------------------------------- drone tests
H_TESTS = 'Which tests include flying?'


@page('guides/drone-test-flying-skills/', 'Drone Pilot Tests and Flying Skills in Four Regions',
      'Compare drone pilot tests in the US, UK, EU and Canada. See which require practical training or a flight review and rehearse the skills online.',
      crumb='Flying skills for drone tests', parents=HUB, group='guides', order=160, updated=TODAY, image='og-tests',
      teaser='Compare theory tests, practical training and flight reviews in the US, UK, EU and Canada.', schema=lambda p: [article_ld(p, H_TESTS, PUBLISHED)])
def test_skills(p):
    none, own, seen = (f'<span class="nb"><span class="g-mark{c}"></span>{t}</span>' for c, t in (('', 'None'), (' g-half', 'Self-training'), (' g-full', 'Flight review')))
    tests = [('US recreational', 'TRUST, a free online safety test', none, 'Carry proof of completion. Register recreational drones weighing 250 g or more.'),
             ('US Part 107', 'Aeronautical knowledge test for new pilots', none, 'Minimum age 16. Complete recurrent training every 24 calendar months to keep flying.'),
             ('UK Flyer ID', 'Online theory test', none, 'Required from 100 g. The operator also needs an Operator ID from 250 g, or from 100 g with a camera.'),
             ('UK A2 certificate', 'Theory test with at least 30 questions', own, 'Get a Flyer ID and complete practical training before the test. The A2 certificate lasts five years.'),
             ('EU A1/A3', 'Online course and 40 questions', none, 'The pass mark is 75%. This qualification covers a C1 drone in A1.'),
             ('EU A2', 'Additional theory exam with at least 30 questions', own, 'Complete A1/A3 first, then undertake and declare practical training before the A2 exam.'),
             ('Canada Advanced', 'Online exam with 50 questions', seen, 'Score at least 80%, then pass an in-person flight review.')]
    skills = [  # lesson, skill, relevant training, simulator exercise
        (2, 'Hold a steady hover', 'UK A2', 'Stay inside the 5 m wide zone for five seconds, then land gently.'),
        (4, 'Change direction at a constant height', 'UK A2 and Canada', 'Fly through five rings. Pause at each one and keep the nose pointing away.'),
        (6, 'Turn to a new heading', 'UK A2', 'Fly a 25 m square, turning the nose towards each new corner.'),
        (9, 'Follow a route', 'UK A2', 'Fly through seven rings in a figure eight.'),
        (7, 'Fly towards yourself', 'UK A2', 'With the nose facing you, use small movements to reach the markers on your left and right.'),
        (12, 'Take back control during a return', 'UK A2', 'Start Return to Home, cancel it in flight and restart it to land.'),
        (11, 'Control drift without GPS', 'UK A2', 'Correct for a 7 m/s crosswind while holding position.'),
        (10, 'Land accurately', 'UK A2 and Canada', 'Land within 1.2 m of the centre of the simulated rooftop pad.'),
        (14, 'Avoid obstacles', 'UK A2', 'Spot the overhead cable and keep clear of pedestrians on a simulated street.')]
    listing = ''.join(f'<div class="g-skill">{drawing(DRAWN[n - 1])}<div><h3>{name}</h3><p>{look} <em>Relevant to {where}.</em></p><a class="more" href="{app(lesson=n)}">Start lesson {n}</a></div></div>' for n, name, where, look in skills)
    return frame(article(p, H_TESTS,
        'Some drone qualifications require a theory test alone. Others include practical training or a flight review. Compare the requirements and practise nine related skills.',
        [('glance', 'Compare the tests', f'''
{stack(('Qualification', 'Theory', 'Practical work', 'Key requirements'), tests, 'Check the latest requirements with your aviation authority before booking a test or flying.')}
<p>The table covers selected qualifications. Registration and permission to fly depend on the aircraft, location and type of operation. For example, a UK Mavic 3 pilot needs a Flyer ID, and the person responsible for the drone needs an Operator ID.</p>'''),
         ('skills', 'Nine flying skills to practise', f'''
<p>The UK Civil Aviation Authority lists skills for A2 practical training. Transport Canada also assesses manual control and landing. These simulator exercises practise related movements. Their distances, time limits and scores belong to the trainer.</p>
<div class="g-skills">{listing}</div>{PAUSE_ART}
<p>Preparation matters too. Check the weather, site, airspace and aircraft. Decide where to land if someone enters the area. {link('guides/first-drone-flight/#checklist', 'Use the pre-flight checklist', '')}</p>'''),
         ('canada', 'What happens in a Canadian flight review?', '''
<p>A reviewer checks how you plan and conduct a flight. Expect to demonstrate manual control, take-off and landing and to explain how you would handle emergencies.</p>
<ul><li><strong>Lost link.</strong> How would you recognise a lost connection? What is the aircraft set to do? How would you regain control and who would you contact?</li>
<li><strong>Flyaway.</strong> Where did you last see the drone? What was its heading, height and remaining battery life? Who needs that information?</li></ul>
<p>Prepare the relevant local contact details as part of your flight plan.</p>'''),
         ('rehearse', 'A practice routine', f'''
<p>Start with a hover. Repeat each simulator exercise until you can do it smoothly three times in a row. For outdoor training, follow the requirements for your qualification and use a suitable practice area. Keep the rooftop, city and loss-of-GPS scenarios in the simulator.</p>
{practise((2, 'Start with lesson 2'))}{link('guides/drone-maneuvers/', 'See all 12 practice drills', '')}'''),
         ('counts', 'Does simulator time count?', '''
<p><strong>Use this trainer for rehearsal.</strong> It cannot certify a flight review or practical training. UK A2 guidance calls for an aircraft with similar weight, controls and flight characteristics to the one you intend to use. Check what evidence your training provider requires.</p>
<p>Practising the controls here gives you more attention to spare for wind, people and the surroundings when you fly outdoors.</p>'''),
         ('questions', 'Questions', qa([
             ('Does Part 107 have a flight test?', 'First-time applicants take an aeronautical knowledge test. The FAA has a separate route for eligible pilots who already hold a Part 61 certificate. Neither route includes a drone flight test.'),
             ('Is there a practical exam for A2?', 'In the UK and EU, A2 includes practical self-training and a theory exam. Check the declaration and record requirements with your authority or provider.'),
             ('Do I need A2 for a Mavic 3 in the EU?', 'A C1-labelled Mavic 3 can fly under A1 with the A1/A3 qualification. Check the class marking on your aircraft and any registration or operating restrictions that apply.'),
             ('What is a flight review?', 'In Canada, a reviewer observes your flight and assesses how you plan it, handle the drone and respond to problems. You need a review for the Advanced certificate.')]))],
        button('Start with lesson 2', app(lesson=2)), 'guide-tests',
        [('FAA guidance for recreational flyers and TRUST', 'https://www.faa.gov/uas/recreational_flyers'),
         ('FAA remote pilot certification and recurrent training', 'https://www.faa.gov/uas/commercial_operators/become_a_drone_pilot'),
         ('UK CAA Flyer ID and Operator ID requirements', 'https://www.caa.co.uk/drones/open-category/drone-code/getting-what-you-need-to-fly-legally/'),
         ('UK CAA A2 Certificate of Competency', 'https://www.caa.co.uk/drones/specific-category/remote-pilot-qualifications/a2-certificate-of-competency-a2-cofc/'),
         ('UK CAA practical training for A2', 'https://regulatorylibrary.caa.co.uk/2019-947/Content/AMC-GM/AMC2%20UAS%20OPEN%20030%202%20b%20UAS.htm'),
         ('EASA guidance for the open category', 'https://www.easa.europa.eu/en/domains/drones-air-mobility/operating-drone/open-category-low-risk-civil-drones'),
         ('EU Regulation 2019/947, sections UAS.OPEN.020 and 030', 'https://eur-lex.europa.eu/eli/reg_impl/2019/947/2025-05-01/eng'),
         ('Transport Canada Advanced exam', 'https://tc.canada.ca/en/aviation/drone-safety/drone-pilot-licensing/take-drone-pilot-online-exam/advanced'),
         ('Transport Canada flight review', 'https://tc.canada.ca/en/aviation/drone-safety/drone-pilot-licensing/complete-flight-review-drones'),
         ('Transport Canada flight reviewer’s guide, TP 15395 (PDF)', 'https://tc.canada.ca/sites/default/files/2025-03/TP15395_E.pdf')],
        ['guides/drone-maneuvers/', 'guides/first-drone-flight/', 'guides/return-to-home/', 'guides/atti-mode/']))
