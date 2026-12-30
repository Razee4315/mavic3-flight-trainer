# Three guides about what the aircraft does by itself: flight modes, ATTI mode and Return to Home.
# Facts come from the Mavic 3 manual v2.3 (June 2024) and DJI's specification page unless the text says otherwise.
from pages import page
from guide_kit import TODAY
from layout import article, article_ld, table, note, qa, practise, button, link, app
from guide_art import frame, stack, mode_switch, stopping, ring, way_home, LAMPS, MODES, kmh, mph

MANUAL = ('DJI Mavic 3 user manual v2.3 (PDF)', 'https://dl.djicdn.com/downloads/DJI_Mavic_3/20240723/DJI_Mavic_3_User_Manual_v2.3_EN.pdf')
SPECS = ('DJI Mavic 3 specifications', 'https://www.dji.com/global/support/product/mavic-3')
HUB = [('guides/', 'Guides')]
PUBLISHED = '2026-12-26'


# ---------------------------------------------------------------- flight modes
H_MODES = 'Mavic 3 flight modes'


@page('guides/mavic-3-flight-modes/', 'Mavic 3 Flight Modes: Cine, Normal and Sport',
      'Compare Mavic 3 speeds and obstacle sensing in Cine, Normal and Sport. See how far the simulator travels after you release the sticks.',
      crumb='Mavic 3 flight modes', parents=HUB, group='guides', order=140, updated=TODAY, image='og-modes',
      teaser='Speed, stopping distance and sensing in Cine, Normal and Sport.', schema=lambda p: [article_ld(p, H_MODES, PUBLISHED)])
def flight_modes(p):
    speed = [(f'{name} ({a})', f'{v} m/s', kmh(v), mph(v), f'{up} m/s', f'{down} m/s', f'{tilt}°', 'Available' if sees else '<strong>Off</strong>') for _, a, name, v, up, down, tilt, sees in MODES]
    speed.append(('Sport in the EU', '19 m/s', kmh(19), mph(19), '8 m/s', '6 m/s', '35°', '<strong>Off</strong>'))
    return frame(article(p, H_MODES,
        'Use Cine for gentle movements, Normal for everyday flying and Sport for speed. Compare how much room each mode needs to stop.',
        [('compare', 'Compare the three modes', f'''
<p>Try the switch below. It changes the speed, climb and descent rates, maximum tilt and obstacle sensing. The controls stay in the same places.</p>
{mode_switch()}
<div class="g-wide">{table(('Mode', 'Top speed', 'km/h', 'mph', 'Climb', 'Descent', 'Max tilt', 'Obstacle sensing'), speed, stack=True)}</div>
<p class="small">DJI lists these maximum speeds for the Mavic 3 and Mavic 3 Cine at sea level in still air. The simulator uses 21 m/s for Sport.</p>
<p>The drone tilts to move. As it pitches forwards, some of the thrust from the propellers pushes it forwards. A steeper tilt lets it accelerate harder.</p>'''),
         ('stopping', 'How much room do you need to stop?', f'''
<p>With position hold active, releasing the sticks makes the drone brake. It still travels some distance as it slows. Compare the three simulated flights below.</p>
{stopping()}
<p>From full speed, the simulator took about 3 m to stop in Cine, 17 m in Normal and 28 m in Sport. In Normal, start braking well before the marker you want to reach.</p>
<p>For the real Mavic 3, DJI specifies at least <strong>30 m of braking distance in Sport</strong> in still air. Allow at least 10 m to stop a climb or descent in still air. Braking distances increase at high altitude. Check the manual for the conditions where you fly.</p>
{practise((4, 'Practise stopping at the rings in lesson 4'))}'''),
         ('sport-sensing', 'Does obstacle sensing work in Sport?', '''
<p><strong>No.</strong> Sport disables obstacle sensing. Check the mode switch before take-off and leave room to brake in every direction.</p>
<p>In Cine and Normal, check the obstacle avoidance setting in DJI Fly. <strong>Brake</strong> slows the drone to a stop when it detects an obstacle. <strong>Bypass</strong> tries to steer around it. <strong>Off</strong> leaves avoidance to you.</p>
<p>Even with avoidance enabled, the sensors can miss thin branches, wires, glass and water. Poor light also limits what they can detect.</p>'''),
         ('which', 'Choosing a mode', f'''
<ul><li><strong>Cine</strong> gives you time to frame a shot and make small corrections. Climbing and descending are limited to 1 m/s, so allow time to land.</li>
<li><strong>Normal</strong> is useful for practising a route. Try it once you can stop and turn smoothly in Cine.</li>
<li><strong>Sport</strong> responds quickly and needs more clear space. Try the time trial in the simulator to see how early you need to brake.</li></ul>
{practise((1, 'Find the mode switch in lesson 1'), (13, 'Frame a shot in Cine in lesson 13'))}'''),
         ('europe', 'Why the top speed is lower in the EU', '''
<p>DJI limits the Mavic 3 to 19 m/s in the EU, about 68 km/h. This is also the EU maximum level-flight speed for class C1 drones.</p>
<p>Check the class label and specifications for your exact aircraft. The Mavic 3, Mavic 3 Classic and Mavic 3 Pro are different models.</p>'''),
         ('wind', 'How wind affects the flight', f'''
<p>DJI rates the Mavic 3 for wind resistance up to 12 m/s, about 43 km/h. Choose light winds for practice. Gusts and stronger winds higher up can make it hard to get back. Land early if the drone struggles to hold position.</p>
<p>If vision positioning is unavailable and the satellite signal weakens or the compass suffers interference, the drone can switch to ATTI mode. Wind can then carry it sideways. {link('guides/atti-mode/', 'How to correct drift in ATTI mode', '')}</p>'''),
         ('questions', 'Questions', qa([
             ('How fast is the Mavic 3?', 'DJI lists a top speed of 21 m/s in Sport, about 76 km/h or 47 mph, at sea level in still air. In the EU the maximum is 19 m/s.'),
             ('What is Cine mode for?', 'Use Cine for filming and learning the controls. Its top speed is 5 m/s and it makes gentle turns easier.'),
             ('What does the wind rating mean?', 'The 12 m/s figure is the maximum wind resistance DJI specifies. Leave a margin for gusts and the return flight.'),
             ('How do I change mode in the simulator?', 'Press 1 for Cine, 2 for Normal or 3 for Sport. You can also use the flight mode selector or the switch on the 3D remote.'),
             ('Does changing mode affect the camera?', 'The camera settings stay the same. What changes is how quickly the drone moves and turns.')]))],
        button('Try all three modes', app(fly='free', place='valley')), 'guide-modes',
        [SPECS, MANUAL, ('Mavic 3 Pro specifications', 'https://www.dji.com/global/support/product/mavic-3-pro'), ('Mavic 3 Classic specifications', 'https://www.dji.com/global/support/product/mavic-3-classic'),
         ('EU Regulation 2019/945 on class C1 drones', 'https://eur-lex.europa.eu/eli/reg_del/2019/945/oj/eng')],
        ['guides/return-to-home/', 'guides/atti-mode/', 'guides/first-drone-flight/']))


# ---------------------------------------------------------------- ATTI mode
H_ATTI = 'Flying in ATTI mode'


@page('guides/atti-mode/', 'ATTI Mode Explained: Flying a DJI Drone Without GPS',
      'Learn why a Mavic 3 can drift in ATTI mode, how to respond and what its lights mean. Practise holding position in a simulated crosswind.',
      crumb='ATTI mode', parents=HUB, group='guides', order=150, updated=TODAY, image='og-atti',
      teaser='Learn to correct drift when the drone can no longer hold position.', schema=lambda p: [article_ld(p, H_ATTI, PUBLISHED)])
def atti_mode(p):
    works = [('Staying level', 'Yes', 'The drone still stabilises its angle when you centre the sticks.'),
             ('Holding height', 'Generally', 'Watch the height and adjust it if needed.'),
             ('Holding position', 'No', 'Wind can carry the drone sideways.'),
             ('Braking when you release the sticks', 'No', 'The drone coasts. Use small inputs against its movement.'),
             ('Flight Pause and hover', 'No', 'The brake and hover function needs satellite or vision positioning.'),
             ('Return to Home', 'Unreliable', 'The drone needs reliable satellite positioning for the return route.'),
             ('Obstacle sensing', 'Unreliable', 'Watch for obstacles and steer clear yourself.')]
    lamps = [(f'<span class="g-lampname"><span class="g-lamp {cls}" style="--l:{a}{";--l2:" + b if b else ""}"></span><span>{name}</span></span>', what) for a, b, cls, name, what in LAMPS]
    return frame(article(p, H_ATTI,
        'In attitude (ATTI) mode, the drone can drift even with both sticks centred. Try the crosswind demo, then practise holding position in lesson 11.',
        [('try', 'Try the crosswind demo', f'''
<p>Select <strong>Start</strong> and watch which way the drone moves. The wind pushes it down and to the right on screen. Nudge the stick up and left to stay inside the ring for ten seconds.</p>
{ring()}
<p>Ease off as the drone slows to avoid sending it too far the other way. Switch on satellite positioning to compare the difference.</p>'''),
         ('works', 'What changes in ATTI mode?', f'''
{stack(('Function', 'Available?', 'What to expect'), works)}
<p>In lesson 11, the simulator switches off GPS position hold and obstacle avoidance. You have to brake manually, and Return to Home is unavailable.</p>'''),
         ('why', 'Why the Mavic 3 enters ATTI mode', '''
<p>The Mavic 3 can use satellites or its vision sensors to hold position. Weak GPS alone may still leave the drone able to hover using the ground below as a reference.</p>
<p>ATTI mode can start when vision positioning is unavailable or disabled <strong>and</strong> the satellite signal is weak or the compass is affected by interference.</p>
<ul><li><strong>Tall buildings and bridges</strong> can block satellite signals.</li>
<li><strong>Large metal structures and power lines</strong> can interfere with the compass.</li>
<li><strong>Water, snow and plain surfaces</strong> can give the vision sensors too few reliable features to track.</li>
<li><strong>Poor light</strong> makes it harder for the sensors to identify ground features.</li></ul>'''),
         ('do', 'How to respond to drift', f'''
<ol><li><strong>Keep the drone in sight.</strong> Check which way the nose points, the direction of drift and the space around it.</li>
<li><strong>Counter the movement.</strong> Use small corrections on the right stick in Mode 2. If the nose points away and the drone drifts right, move the stick gently left.</li>
<li><strong>Ease off as it slows.</strong> Keep adjusting for wind. Centring the sticks alone will not stop the drift.</li>
<li><strong>Land as soon as it is safe.</strong> Choose a clear area away from people and obstacles. Watch the drone as you descend and correct any sideways movement.</li></ol>
<p>Keep the tail towards you when possible. If the nose faces you, left and right will look reversed from the ground.</p>
{practise((11, 'Practise in a crosswind in lesson 11'), (7, 'Try nose-in flying in lesson 7'))}'''),
         ('lights', 'Reading the rear status lights', f'''
<p>Check these patterns on the Mavic 3 before starting the motors.</p>
<div class="g-lamps">{table(('Light pattern', 'Meaning on the Mavic 3'), lamps)}</div><div class="g-allpause g-lampkey" data-what="lamps"></div>
<p>When the motors start, the rear lights flash green. Check the positioning status and warnings in DJI Fly during flight.</p>
<p>If the rear lights flash yellow slowly before take-off, stay on the ground. Move to an open area away from metal structures, then confirm a strong satellite signal and the correct home point.</p>'''),
         ('practise', 'Practise in the simulator', f'''
<p>The Mavic 3 mode switch has three positions, Cine, Normal and Sport. It has no ATTI setting. Keep loss-of-position exercises in the simulator.</p>
<p>In lesson 11, take off in a 7 m/s crosswind. Collect 15 seconds inside zone 1, fly upwind to zone 2, then land within 2 m of the H. Time outside zone 1 does not count. {link('guides/drone-maneuvers/', 'See the stick movements for this drill', '')}</p>'''),
         ('questions', 'Questions', qa([
             ('What does ATTI stand for?', 'Attitude, the angle of the aircraft. The drone stabilises its tilt while you control its position over the ground.'),
             ('Why can ATTI mode be dangerous?', 'The drone can coast or drift towards people, trees and walls after you release the sticks. There may be little room to correct it.'),
             ('Can I select ATTI mode?', 'The Mavic 3 enters ATTI automatically when positioning is unavailable. You can practise it in lesson 11.'),
             ('Does Return to Home work without GPS?', 'A weak or missing satellite signal can prevent a reliable return. Keep control of the aircraft and find a clear landing area.'),
             ('Does ATTI mode mean the drone is damaged?', 'Signal loss or interference can trigger it. Land safely, check the warnings in DJI Fly and resolve the cause before flying again.')]))],
        button('Practise in lesson 11', app(lesson=11)), 'guide-atti',
        [MANUAL, SPECS],
        ['guides/return-to-home/', 'guides/mavic-3-flight-modes/', 'guides/drone-maneuvers/', 'guides/first-drone-flight/']))


# ---------------------------------------------------------------- Return to Home
H_RTH = 'Return to Home'


@page('guides/return-to-home/', 'Mavic 3 Return to Home: How to Set the Return Height',
      'See when the Mavic 3 climbs, flies straight home or lands. Test a return height, check the route and learn how to cancel Return to Home.',
      crumb='Return to Home', parents=HUB, group='guides', order=130, updated=TODAY, image='og-rth',
      teaser='Set a return height and see how the route changes with distance.', schema=lambda p: [article_ld(p, H_RTH, PUBLISHED)])
def return_to_home(p):
    zones = [('Less than 5 m', 'The drone starts landing immediately. Check the area below it.'),
             ('5 to 50 m', 'It returns at its current height. If it starts below 2 m, it first climbs to 2 m.'),
             ('More than 50 m', 'It climbs to the set return height if needed. If already higher, it stays at that height.')]
    starts = [('Pilot', 'Hold the RTH button until the remote beeps, or select RTH in DJI Fly.', 'Press the RTH button once.'),
              ('Low battery', 'DJI Fly warns that the remaining charge may be just enough to get home.', 'Press the RTH button once only if necessary. Land promptly.'),
              ('Lost signal', 'The controller loses contact for more than six seconds and the signal loss action is set to RTH.', 'Once contact returns, press the RTH button once.')]
    why = [('The drone was within 50 m of home', 'Check the distance table. The preset return height may not apply.'),
           ('The setting is Optimal', 'Check the planned route in DJI Fly. The drone chooses its own height in this mode.'),
           ('The drone was already above the return height', 'In Straight Line RTH it can fly home at that height.'),
           ('It reached the maximum altitude', 'Check the height limit and route before take-off. If the route cannot clear obstacles within the limit, change the flight plan.'),
           ('A stick movement cancelled the climb', 'In Straight Line RTH, pulling the throttle fully down during the climb cancels the return. Check the flight status.')]
    return frame(article(p, H_RTH,
        'Return to Home (RTH) uses the recorded home point. Find out when the Mavic 3 climbs, when it starts landing and how to take back control.',
        [('try', 'Try a return flight', f'''
<p>Set the distance from home, starting height and return height, then select <strong>Send it home</strong>. Try lowering the return height below the church spire. This diagram shows a straight route with no obstacle avoidance.</p>
{way_home()}
{practise((12, 'Practise Return to Home in lesson 12'))}'''),
         ('distance', 'How distance affects the route', f'''
<p>The Mavic 3 uses <strong>Straight Line RTH</strong> when conditions are unsuitable for vision-based route planning. The horizontal distance to the home point at the start of the return determines what happens next.</p>
{table(('Distance from home', 'Straight Line RTH'), zones)}
<p>When light and surroundings allow, <strong>Advanced RTH</strong> can plan a route around obstacles. In DJI Fly, <strong>Optimal</strong> lets the drone choose the height and route. <strong>Preset</strong> uses the set return height for flights starting more than 50 m away. From 5 to 50 m it plans a route at the current height.</p>
<p>Monitor the drone and the landing area throughout the return. Be ready to take over if the route becomes unsafe.</p>'''),
         ('starts', 'What can start a return?', f'''
{stack(('Trigger', 'How it starts', 'How to cancel'), starts)}
<p>Before take-off, confirm the home point and check what the drone will do if the controller loses contact. DJI Fly lets you choose Return to Home, hover or land. Failsafe RTH requires a recorded home point and a working compass.</p>
<p>If vision is unavailable when the link fails and the drone is more than 50 m away, it first retraces 50 m of its route before switching to Straight Line RTH. Regaining the signal alone does not cancel the return.</p>'''),
         ('height', 'Choosing a return height', '''
<ol><li><strong>Check the route.</strong> Look for rising ground, trees, masts, wires and cranes between the flight area and home. Check heights using reliable information before flying.</li>
<li><strong>Use the take-off point as your reference.</strong> A 30 m hill with a 15 m tree on top reaches 45 m above a take-off point at the foot of the hill. A 40 m return height would be too low.</li>
<li><strong>Allow clearance.</strong> Choose a height above every obstacle on the route, with room for uncertainty. Check local height limits and airspace restrictions along the whole route.</li>
<li><strong>Check the setting in DJI Fly.</strong> Look under Safety, then RTH. If a safe route would exceed the height limit, choose a different flight area or route.</li></ol>
<p>DJI lists a default return height of 100 m. Check it before each flight. A long climb takes battery power and may expose the drone to stronger winds.</p>'''),
         ('no-climb', 'Why did the drone stay low?', table(('Possible reason', 'What to check'), why)),
         ('cancel', 'How to cancel a return', '''
<p><strong>On the RC-N1,</strong> press the Flight Pause/RTH button once to cancel a normal return. Check the flight status and take control. If you cancel after a low-battery warning, there may be too little charge left to get home.</p>
<p><strong>In lesson 12,</strong> hold <strong>Return</strong> or <kbd>H</kbd> for one second. Once the drone starts flying back, tap <strong>Cancel</strong> or press <kbd>Space</kbd>. Start the return again and watch it land.</p>
<p><strong>A critically low battery can force a landing.</strong> You cannot cancel that descent. While there is power, steer towards a clear landing spot and adjust the descent rate as needed.</p>'''),
         ('misses', 'What can prevent a safe return?', '''
<ul><li><strong>Wires and branches</strong> can be too thin for the sensors to detect.</li>
<li><strong>Poor light</strong> can prevent vision-based obstacle avoidance.</li>
<li><strong>Glass and water</strong> can be hard for the sensors to identify.</li>
<li><strong>Strong headwinds</strong> can keep the drone from reaching home before the battery runs out.</li></ul>'''),
         ('before', 'Before every flight', '''
<ul><li>Check that DJI Fly shows a reliable satellite signal and the correct home point.</li>
<li>Check the return route, return height and signal loss setting.</li>
<li>Choose a clear landing area. If you move during the flight, check where the recorded home point is before using RTH.</li></ul>'''),
         ('questions', 'Questions', qa([
             ('What return height should I set?', 'Allow clearance above the highest terrain and obstacles on the route. Measure from the take-off point and check the height limits for the whole flight.'),
             ('Will it avoid trees on the way back?', 'Vision sensors can detect some obstacles in suitable conditions, but they can miss branches. Plan a clear route before take-off.'),
             ('Will it land exactly where it took off?', 'Precision Landing depends on matching ground features. DJI specifies a vertical climb of at least 7 m before horizontal flight, an unchanged home point and suitable ground and lighting. Watch the landing and allow room for error.'),
             ('Does it work without GPS?', f'A weak or missing satellite signal can prevent a reliable return. {link("guides/atti-mode/", "Learn how to handle drift in ATTI mode", "")}'),
             ('What does the simulator model?', 'It uses the three distance ranges above and can climb to clear detected obstacles. It also models low battery. It leaves out signal loss and Optimal route planning. Lesson 12 sets the return height to 40 m.')]))],
        button('Practise in lesson 12', app(lesson=12)), 'guide-rth',
        [MANUAL, SPECS, ('EASA guidance for the open category', 'https://www.easa.europa.eu/en/domains/drones-air-mobility/operating-drone/open-category-low-risk-civil-drones'), ('US FAA guidance for recreational flyers', 'https://www.faa.gov/uas/recreational_flyers')],
        ['guides/first-drone-flight/', 'guides/atti-mode/', 'guides/mavic-3-flight-modes/']))
