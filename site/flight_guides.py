# Three guides about what the aircraft does by itself: flight modes, ATTI mode and Return to Home.
# Facts come from the Mavic 3 manual v2.3 (June 2024) and DJI's specification page unless the text says otherwise.
from pages import page
from layout import article, article_ld, table, note, qa, practise, button, link, app
from guide_art import frame, stack, mode_switch, stopping, ring, way_home, LAMPS, MODES, kmh, mph

MANUAL = ('DJI Mavic 3 user manual v2.3 (PDF)', 'https://dl.djicdn.com/downloads/DJI_Mavic_3/20240723/DJI_Mavic_3_User_Manual_v2.3_EN.pdf')
SPECS = ('DJI Mavic 3 specifications', 'https://www.dji.com/global/support/product/mavic-3')
HUB = [('guides/', 'Guides')]
PUBLISHED = '2026-12-26'


# ---------------------------------------------------------------- flight modes
H_MODES = 'Mavic 3 flight modes: what C, N and S change'


@page('guides/mavic-3-flight-modes/', 'Mavic 3 Flight Modes: Cine, Normal and Sport',
      'How fast the Mavic 3 flies in Cine, Normal and Sport, how far it takes to stop, and which mode turns obstacle sensing off. Try each switch position.',
      crumb='Mavic 3 flight modes', parents=HUB, group='guides', order=140, updated=PUBLISHED, image='og-modes',
      teaser='Speed, stopping distance and sensing in Cine, Normal and Sport.', schema=lambda p: [article_ld(p, H_MODES, PUBLISHED)])
def flight_modes(p):
    speed = [(f'{name} ({a})', f'{v} m/s', kmh(v), mph(v), f'{up} m/s', f'{down} m/s', f'{tilt}°', 'On' if sees else '<strong>Off</strong>') for _, a, name, v, up, down, tilt, sees in MODES]
    speed.append(('Sport in the EU', '19 m/s', kmh(19), mph(19), '8 m/s', '6 m/s', '35°', '<strong>Off</strong>'))
    return frame(article(p, H_MODES,
        'The switch on the remote picks one of three speeds: Cine at 5 m/s, Normal at 15 m/s and Sport at 21 m/s. Sport also turns obstacle sensing off and needs at least 30 m to stop, so learn in Cine and use Normal for most flights.',
        [('compare', 'Three modes, side by side', f'''
<p>The mode sets four limits at once: how fast the drone may fly, how fast it may climb and sink, how far it may lean, and whether it looks out for obstacles. The sticks do the same job in every mode. A full push just asks for more.</p>
{mode_switch()}
<div class="g-wide">{table(('Mode', 'Top speed', 'km/h', 'mph', 'Climb', 'Descent', 'Lean', 'Obstacle sensing'), speed, stack=True)}</div>
<p class="small">Published by DJI for the Mavic 3 and Mavic 3 Cine: near sea level, no wind.</p>
<p>Lean matters because leaning is how a drone moves. It tips forward and part of the lift pulls it along. More lean means more speed, and more push against the wind.</p>'''),
         ('stopping', 'How far each mode takes to stop', f'''
<p>Let go of the sticks and the drone leans back until it stands still. DJI asks you to keep at least 30 m free in Sport with no wind, and at least 10 m above and below you while climbing or descending. The manual gives no distance for Cine or Normal, so we measured all three in the simulator.</p>
{stopping()}
<p>Normal is three times as fast as Cine, but takes more than five times the distance to stop. That surprises most people the first time. Let go early, before the drone reaches the place where you want it.</p>
<p>In the mountains, leave more room. Above 3,000 m, DJI asks for at least 25 m to the front and 20 m up and down.</p>
{practise((4, 'Practise stopping at five gates'))}'''),
         ('sport-sensing', 'Does obstacle avoidance work in Sport mode?', '''
<p><strong>No.</strong> In Sport, the forward, backward, side and upward cameras stop looking for obstacles. The drone will fly into a tree at 21 m/s if you ask it to.</p>
<p>In Cine and Normal it can steer around an obstacle or stop in front of it, depending on whether Obstacle Avoidance is set to Bypass or Brake in DJI Fly. Switched off there, it stays off in every mode. Even when it is on, it can miss power lines, thin branches, glass and water, and it needs light to see.</p>
<p>So check the switch before you take off. It is easy to nudge it in a bag, and nothing about a gentle take-off tells you that you are in Sport.</p>'''),
         ('which', 'Which mode to use', f'''
<ul><li><strong>Cine</strong> for your first flights, for filming, and for anything close to a wall, a tree or a roof. It climbs and sinks at 1 m/s only, so allow time to come down.</li>
<li><strong>Normal</strong> for everyday flying. Obstacle sensing is on and there is enough speed to get home against a breeze.</li>
<li><strong>Sport</strong> for open space with nothing ahead, or when Normal makes too little headway against the wind. Turn the nose towards home first and keep the drone well above everything.</li></ul>
{practise((1, 'Find the switch on the 3D remote'), (13, 'Film in Cine mode'))}'''),
         ('europe', 'Why it flies slower in Europe', '''
<p>EU rules sort drones into classes. A class C1 drone must weigh less than 900 g or pass an impact test, and may fly no faster than 19 m/s. The Mavic 3 fits that class at 895 g. DJI sold a certified version of it, the V2.0, and holds the drone to 19 m/s (68 km/h) in the EU.</p>
<p>The Mavic 3 Pro weighs 958 g, belongs to class C2, and is listed at 21 m/s. The Mavic 3 Classic has the same 895 g and the same EU limit as the Mavic 3. If you fly either of those, read the specification page of your own model.</p>'''),
         ('wind', 'The wind limit', f'''
<p>All three modes share one limit: 12 m/s of wind, which is 43 km/h or 27 mph. It is a limit and not a target. Wind is usually stronger 50 m up than where you stand, and a drone that leans hard just to stay in place has little left for coming home.</p>
<p>There is also a fourth mode that is not on the switch. When the drone loses both its satellites and its cameras, it goes into ATTI mode and drifts with the wind. {link('guides/atti-mode/', 'What to do in ATTI mode', '')}</p>'''),
         ('questions', 'Questions', qa([
             ('How fast is the Mavic 3?', '21 m/s in Sport, which is 76 km/h or 47 mph, near sea level with no wind. In the EU the limit is 19 m/s, or 68 km/h.'),
             ('What is Cine mode for?', 'Filming, and learning. It limits the drone to 5 m/s and makes it answer the sticks more gently, so the picture stays smooth.'),
             ('What wind can a Mavic 3 handle?', 'Up to 12 m/s, or 43 km/h. For your first flights, choose a day with far less.'),
             ('How do I change the mode in the simulator?', 'Press 1, 2 or 3 on the keyboard, or click the switch on the 3D remote.'),
             ('Do the modes change the camera?', 'Not the picture settings. They change how fast the drone moves and turns, and Cine is the calmest.')]))],
        button('Fly all three modes', app(fly='free', place='valley')), 'guide-modes',
        [SPECS, MANUAL, ('Mavic 3 Pro specifications', 'https://www.dji.com/global/support/product/mavic-3-pro'), ('Mavic 3 Classic specifications', 'https://www.dji.com/global/support/product/mavic-3-classic'),
         ('Regulation (EU) 2019/945, class C1', 'https://eur-lex.europa.eu/eli/reg_del/2019/945/oj/eng')],
        ['guides/return-to-home/', 'guides/atti-mode/', 'guides/first-drone-flight/']))


# ---------------------------------------------------------------- ATTI mode
H_ATTI = 'ATTI mode: when the drone stops holding its place'


@page('guides/atti-mode/', 'ATTI Mode Explained: Flying a DJI Drone Without GPS',
      'ATTI mode means the drone holds its height and stays level but drifts with the wind. Why it happens, what to do first, and a safe way to practise it.',
      crumb='ATTI mode', parents=HUB, group='guides', order=150, updated=PUBLISHED, image='og-atti',
      teaser='What to do when the drone loses GPS and starts to drift.', schema=lambda p: [article_ld(p, H_ATTI, PUBLISHED)])
def atti_mode(p):
    works = [('Staying level', 'Yes', 'The drone still balances itself. Let go and it returns to level.'),
             ('Holding its height', 'Yes', 'It feels the air pressure. Expect it to be less exact than usual.'),
             ('Holding its place', 'No', 'Any wind carries it along.'),
             ('Stopping when you let go', 'No', 'It coasts. You brake by pushing the other way.'),
             ('The Pause button', 'No', 'DJI says it brakes and hovers only when satellites or the cameras are available.'),
             ('Return to Home', 'Not reliably', 'It needs a good satellite signal to find the way.'),
             ('Seeing obstacles', 'Not reliably', 'On this drone, ATTI starts when the cameras cannot help either.')]
    lamps = [(f'<span class="g-lampname"><span class="g-lamp {cls}" style="--l:{a}{";--l2:" + b if b else ""}"></span><span>{name}</span></span>', what) for a, b, cls, name, what in LAMPS]
    return frame(article(p, H_ATTI,
        'In ATTI mode the drone still stays level and holds its height, but it no longer holds its place, so it drifts with the wind. A Mavic 3 goes into it by itself when neither satellites nor its cameras can tell it where it is.',
        [('try', 'Feel it first', f'''
<p>This is the whole problem in one picture. Without satellites, a drone is like a puck on ice. Leaning starts it moving, and only leaning the other way stops it.</p>
{ring()}
<p>The hard part is the timing. Push against the drift, then let go <em>before</em> the drone has stopped. If you wait until it stands still, it is already leaving in the other direction.</p>'''),
         ('works', 'What still works and what stops', f'''
{stack(('What the drone does', 'Still works', 'For you'), works)}
<p>Most people learn to stop by letting go, and here that habit fails. In our simulator, a drone let go at 5 m/s without satellites and without wind had coasted 34 m after ten seconds, and was still moving. With satellites, in Cine mode, it stops in about 3 m.</p>'''),
         ('why', 'Why it happens', '''
<p>A Mavic 3 has two ways of knowing where it is. The first is satellites, with a compass to tell it which way it faces. The second is its cameras, which watch the ground slide by. DJI's manual says ATTI starts when the cameras are blind or switched off <em>and</em> the satellite signal is weak or the compass is disturbed. Both have to fail.</p>
<p>These places make that likely:</p>
<ul><li><strong>Between tall buildings and under bridges.</strong> They hide most of the sky.</li>
<li><strong>Near steel:</strong> big metal structures, power lines, substations and radio masts can disturb the compass.</li>
<li><strong>Over water, snow or in the dark.</strong> The cameras find nothing to hold on to, so everything depends on satellites.</li>
<li><strong>Indoors with little light.</strong> There are no satellites and too little for the cameras to see.</li></ul>
<p>When the satellite signal is weak and only the downward cameras work, the drone also limits its height to 30 m, or to 3 m in poor light. That limit does not apply if it had a strong signal when you switched it on.</p>'''),
         ('do', 'What to do, in order', f'''
<ol><li><strong>Stop pushing.</strong> Centre both sticks and look at the drone, not at the screen.</li>
<li><strong>See which way it goes.</strong> Give it a second. The drift is the wind.</li>
<li><strong>Lean gently against it.</strong> Use small pushes on the right stick, and ease off before it stops.</li>
<li><strong>Climb a little,</strong> but only if the air above is clear. Away from walls there is more sky and more time.</li>
<li><strong>Move slowly to open ground,</strong> away from buildings and metal. The satellites may come back, and then the drone holds its place again.</li>
<li><strong>If they do not come back, land by hand.</strong> Pick a wide, empty spot, keep leaning against the drift, and come down steadily.</li></ol>
<p>Keep the tail of the drone towards you if you can. Then left on the stick is left in the air, which is one thing less to think about.</p>
{practise((11, 'Fly it: no GPS, side wind'), (7, 'Get used to a drone that faces you'))}'''),
         ('lights', 'What the lights on the rear arms say', f'''
<p>Before take-off, the lamps at the ends of the rear arms tell you what the drone knows about its position.</p>
<div class="g-lamps">{table(('Lamp', 'Meaning on a Mavic 3'), lamps)}</div><div class="g-allpause g-lampkey" data-what="lamps"></div>
<p>The manual gives this table for a drone that is switched on with its motors off. Once the motors run, the same lamps blink green. In the air, look at the satellite number at the top of DJI Fly instead. A white icon means a strong signal.</p>
<p>So never take off on slow yellow. Move away from cars, walls and metal and wait for green.</p>'''),
         ('practise', 'A safe way to practise', f'''
<p>The switch on a Mavic 3 has only Cine, Normal and Sport, so you cannot choose ATTI for practice on the real drone. Do not hunt for it between buildings. Practise in the simulator, where a gust into a wall costs nothing.</p>
<p>In lesson 11 the satellites are off and the wind blows at 7 m/s from the side. You hold a ring for 15 seconds, fly upwind to a second ring, and land on the pad. Do it until it is boring. {link('guides/drone-maneuvers/', 'More drills to fly', '')}</p>'''),
         ('questions', 'Questions', qa([
             ('What does ATTI stand for?', 'Attitude, which in flying means the angle of the aircraft. In ATTI mode the drone looks after its angle and its height, and you look after where it is.'),
             ('Is ATTI mode dangerous?', 'In an open field it is uncomfortable. Close to walls, trees or people it is dangerous, because the drone will not stop by itself. DJI warns about it in tight spaces in particular.'),
             ('Can I turn it on?', 'Not on a Mavic 3 with its own switch. Some older and professional DJI aircraft have a position for it.'),
             ('Does Return to Home work without GPS?', 'Do not count on it. It steers by satellites, and DJI says the drone may not get home when the signal is weak. Fly back by hand.'),
             ('Does ATTI mean my drone is broken?', 'Usually not. If it happens in an open field under a clear sky, land, check for a compass message in DJI Fly, and move away from metal before you try again.')]))],
        button('Practise in lesson 11', app(lesson=11)), 'guide-atti',
        [MANUAL, ("DJI's Phantom 4 Pro safety guidelines, which explain A-mode and height by air pressure", 'https://dl.djicdn.com/downloads/phantom_4_pro/20170125/disclaimer+and+safety+guidance/Phantom+4+Pro+Pro+Plus+Disclaimer+and+Safety+Guidelines+Eu.pdf')],
        ['guides/return-to-home/', 'guides/mavic-3-flight-modes/', 'guides/drone-maneuvers/', 'guides/first-drone-flight/']))


# ---------------------------------------------------------------- Return to Home
H_RTH = 'Return to Home, step by step'


@page('guides/return-to-home/', 'DJI Return to Home: How It Works and What Height to Set',
      'What a DJI Mavic 3 does when you press Return to Home, how distance changes the path, what height to set, and why it sometimes does not climb.',
      crumb='Return to Home', parents=HUB, group='guides', order=130, updated=PUBLISHED, image='og-rth',
      teaser='What height to set, and why the drone sometimes does not climb.', schema=lambda p: [article_ld(p, H_RTH, PUBLISHED)])
def return_to_home(p):
    zones = [('Less than 5 m', 'It lands where it is.'), ('5 to 50 m', 'It flies home at the height it already has. Below 2 m it first climbs to 2 m.'),
             ('More than 50 m', 'It climbs to your return height, then flies home. If it is already higher, it does not climb.')]
    starts = [('You', 'You hold the Return to Home button until the remote beeps, or tap the icon in DJI Fly.', 'Press the button again.'),
              ('Low battery', 'The drone works out that it has just enough left for the way back, and warns you.', 'Press the button, but then land soon. DJI warns there may not be enough left to land safely.'),
              ('Lost signal', 'The remote has been out of contact for more than six seconds.', 'When the signal is back, press the button.')]
    why = [('It was less than 50 m away', 'Climb by hand first, then press the button.'),
           ('The setting is Optimal', 'In good light the drone then plans its own path and ignores your return height. Choose Preset if you want it to climb every time.'),
           ('It was already higher', 'Nothing is wrong. It keeps its height.'),
           ('The height limit is lower', 'It never climbs above the maximum altitude set in DJI Fly. Raise that limit, within the law, or lower the return height.'),
           ('A stick was held down', 'Pulling the left stick all the way down during the climb cancels Return to Home.')]
    return frame(article(p, H_RTH,
        'Hold the Return to Home button until the remote beeps, and a Mavic 3 flies back to its home point and lands. Before take-off, set the return height above the tallest thing around you, because that height is what carries it over the trees.',
        [('try', 'Set a height and press the button', f'''
<p>Move the three sliders and send the drone home. Watch what happens when it is closer than 50 m, and when the church is taller than your return height.</p>
{way_home()}
{practise((12, 'Fly it: lesson 12, Return to Home'))}'''),
         ('distance', 'What it does at each distance', f'''
{table(('Distance from home', 'What a Mavic 3 does'), zones)}
<p>Those are the rules for the Preset setting, and for flying in the dark. There is a second setting called Optimal. With enough light, the drone then chooses its own height and path, and your return height does not count.</p>
<p>On the way, the nose always points where the drone is going. When it arrives, it comes down over the place where it took off. Watch it all the way to the ground, and take over if somebody walks underneath.</p>'''),
         ('starts', 'Three things that start it', f'''
{stack(('Who starts it', 'When', 'To cancel'), starts)}
<p>The third one depends on a setting. In DJI Fly you choose what the drone does when the signal is lost: come home, hover, or come down. Check it before each flight. If you stand under a roof or a bridge, coming home is the wrong answer.</p>
<p>If the signal goes in poor light, when the cameras cannot see, a drone more than 50 m out first backs up along its own track for 50 m. Then it flies the straight line home.</p>'''),
         ('height', 'What height to set', '''
<ol><li><strong>Find the tallest thing</strong> between you and the furthest place you will fly. Look for masts, cranes and single trees, not only roofs.</li>
<li><strong>Measure it with the drone.</strong> Hover at a safe distance with the camera level. When the top of the tree sits on the horizon in your picture, the drone is as high as the tree. Read the height in DJI Fly.</li>
<li><strong>Add a margin.</strong> DJI only says the height must be above every obstacle. We add at least 10 m, because guesses are often wrong.</li>
<li><strong>Stay under your legal limit.</strong> That is 120 m above the ground in the EU and 400 feet for recreational flights in uncontrolled airspace in the US.</li></ol>
<p>DJI sets 100 m from the factory. That clears nearly everything, but higher is not always better. Climbing uses battery just when a low battery may be the reason for coming home. Wind is stronger up there, and DJI notes that a big difference in height makes the battery estimate less exact.</p>
<p><strong>The height counts from where you took off,</strong> not from the ground below the drone. If you start at the foot of a 30 m hill and set 40 m, you pass its top with only 10 m to spare, and the trees on it may be taller than that.</p>'''),
         ('no-climb', 'Why did my drone not climb?', table(('Reason', 'What to do'), why)),
         ('cancel', 'How to cancel it', f'''
<p><strong>Press the Return to Home button once.</strong> On the RC-N1 that is the same button as Pause. The drone stops, hovers and listens to you again. Pulling the right stick all the way back does the same while it flies home.</p>
<p>Practise this until your thumb finds the button without looking. Return to Home is most useful when you know you can stop it.</p>
<p>One landing cannot be cancelled. When the battery is nearly empty, the drone comes down wherever it is. You can still steer it with the right stick, and pushing the left stick up slows the fall while there is power left.</p>'''),
         ('misses', 'What it can fly into', '''
<ul><li><strong>Thin things.</strong> DJI says it cannot avoid branches and power lines. Fly to open air before you press the button.</li>
<li><strong>Anything, in the dark.</strong> Without light the cameras see nothing, and only your return height protects the drone.</li>
<li><strong>Glass and water,</strong> which the cameras cannot judge.</li>
<li><strong>Strong wind.</strong> If it blows harder than the drone can fly, the drone does not get home. Come back while you still can.</li></ul>'''),
         ('before', 'Before every flight', '''
<ul><li>Wait until DJI Fly says the home point is recorded. If you take off before that, home may be somewhere else.</li>
<li>Set the return height for this place. Yesterday's height was for yesterday's trees.</li>
<li>If you walk or drift in a boat, update the home point in DJI Fly.</li></ul>'''),
         ('questions', 'Questions', qa([
             ('What height should I set for Return to Home?', 'The height of the tallest thing in the area, plus a margin of at least 10 m, and below your legal limit. Measure from the place where you take off.'),
             ('Will it avoid trees on the way back?', 'Often, in daylight, because its cameras are looking. It can miss thin branches. A return height above the trees is safer than any sensor.'),
             ('Does it land exactly where it took off?', 'Close to it. The drone compares the ground with pictures from take-off. For that, DJI asks you to climb straight up to at least 7 m before you fly away.'),
             ('Does it work without GPS?', f'No. It needs satellites to find home. {link("guides/atti-mode/", "Read what to do in ATTI mode", "")}'),
             ('Is it the same in the simulator?', 'The three distances and the climb are the same. The simulator does not model a lost signal or the Optimal setting.')]))],
        button('Practise in lesson 12', app(lesson=12)), 'guide-rth',
        [MANUAL, SPECS, ('EASA, open category: 120 m height limit', 'https://www.easa.europa.eu/en/domains/drones-air-mobility/operating-drone/open-category-low-risk-civil-drones'), ('49 U.S.C. 44809, recreational flights: 400 feet', 'https://www.law.cornell.edu/uscode/text/49/44809')],
        ['guides/first-drone-flight/', 'guides/atti-mode/', 'guides/mavic-3-flight-modes/']))
