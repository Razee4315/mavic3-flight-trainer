# The Features page: what the simulator models, what it did when it was measured, and what it leaves out.
# "Published" figures: DJI Mavic 3 User Manual v2.3, on the printed pages named under Sources.
# "Measured" figures: tests/measure_flight.py. After a change to src/parts/flight.js run it again and correct FIGURES, STOPS, DRIFT and MEASURED.
import inner_shots
from drawings import sensing
from media import picture
from pages import page
from layout import intro, table, app, button, link, flight_bar, script
from inner import sources, manual, day, MANUAL_PAGE

MEASURED = '2026-12-26'
FIGURES = [  # figure, published, measured
    ('Top speed in Sport', '21 m/s, or 19 m/s in the EU', '21.0 m/s'),
    ('Top speed in Normal', '15 m/s', '15.0 m/s'),
    ('Top speed in Cine', '5 m/s', '5.0 m/s'),
    ('Climb speed in Cine, Normal and Sport', '1, 6 and 8 m/s', '1.0, 6.0 and 8.0 m/s'),
    ('Descent speed in Cine, Normal and Sport', '1, 6 and 6 m/s', '1.0, 6.0 and 6.1 m/s'),
    ('Maximum tilt in Cine, Normal and Sport', '25°, 30° and 35°', '25°, 30° and 35°'),
    ('Stopping distance at full speed in Sport', 'Allow at least 30 m', '28 m'),
    ('Maximum hover time', '40 minutes', 'About 40 minutes, estimated from battery use'),
    ('Wind resistance', 'Up to 12 m/s', 'At 12 m/s, drift stayed within 0.6 m over five minutes'),
]
STOPS = {'c': (3.1, '3 m'), 'n': (17, '17 m'), 's': (28.1, '28 m')}
DRIFT = {'gps': .1, 'none': 11.1, 'least': 6.1, 'most': 17}   # metres after 10 seconds, hands off, in a 7 m/s wind, 24 tries each: the middle one, and the range without GPS

GAPS = [
    ('First flight', 'Activate the aircraft, check the firmware and make sure the remote is linked.', 'You can start a lesson straight away.'),
    ('Airspace', 'Check local rules and airspace restrictions before you fly.', 'The practice areas have no airspace restrictions.'),
    ('Weak GPS', 'Downward vision can help hold position if the light and surface are suitable.', 'In the ATTI lesson, the drone drifts with the wind.'),
    ('Return to Home', 'Advanced RTH can plan a route around obstacles in suitable conditions.', 'The drone heads straight home and may climb to clear obstacles it detects.'),
    ('Loss of signal', 'The response depends on your DJI Fly settings and the available positioning data.', 'The simulated radio link stays connected.'),
    ('Automated camera moves', 'Features include FocusTrack, QuickShots and MasterShots.', 'You steer and frame the shot yourself.'),
    ('Thin branches', 'Obstacle sensors can miss individual branches.', 'Sensors detect the shape of a tree as a whole.'),
    ('Weather', 'Rain, fog, cold and local wind patterns can affect a flight.', 'Wind varies with height and gusts. There is no rain, fog or temperature model.'),
    ('Crashes', 'A crash can cause injury or damage.', 'Press R to try again.'),
]
VIEWS = [
    ('view-chase', 'Chase', 'Follow the drone from behind. Start here to see how each stick changes the way it moves.'),
    ('view-fpv', 'Drone camera', 'See through the lens. The horizon stays level as the drone leans. Drag up or down to tilt the camera.'),
    ('view-pilot', 'Pilot', 'Watch from the launch pad. Try turning the drone towards you and notice what happens when you steer left.'),
    ('view-cine', 'Cinema', 'Watch the drone from a series of moving camera angles.'),
]


@page('features/', 'How Realistic Is This Mavic 3 Simulator?',
      'Compare speed, braking and battery life with DJI’s Mavic 3 specifications. See how the trainer handles wind, obstacles and Return to Home.',
      crumb='Features', group='learn', nav='Features', order=30, updated='2026-12-30', teaser='Compare speed, braking and drift in the simulator with the real Mavic 3.', image='og-features')
def features(p):
    plan = sensing({'ahead': '20 m ahead', 'behind': '16 m behind', 'side': '25 m', 'title': 'Sensor range from above is up to 20 m ahead, 25 m to either side and 16 m behind. The line shows the stopping distance for the selected mode.'}, STOPS)
    pick = ''.join(f'<label><input type="radio" name="mode" value="{v}"{" checked" if v == "n" else ""}>{n}</label>' for v, n in (('c', 'Cine'), ('n', 'Normal'), ('s', 'Sport')))
    views = ''.join(f'<figure>{picture(k, "(min-width: 1500px) 668px, (min-width: 701px) 45vw, 92vw")}<figcaption><b>{n}</b>{t}</figcaption></figure>' for k, n, t in VIEWS)
    ruler = lambda metres, says, span='': f'<div class="ruler" style="--go:{metres / 18 * 100:.1f}%{span}" role="img" aria-label="{says}">{"<s></s>" if span else ""}<i></i>{picture("drone-top", "56px", alt="")}</div>'
    span = f';--from:{DRIFT["least"] / 18 * 100:.1f}%;--to:{(18 - DRIFT["most"]) / 18 * 100:.1f}%'
    return (intro('Inside the simulator',
                  'See how the Mavic 3 responds to wind, braking and obstacles. Compare the flight model with the real aircraft, then explore the camera views.',
                  button('Start guided flight', app(fly='coach')) + button('Simulator limits', '#not-modelled', 'more'), 'airframe-detail')
            + flight_bar(p, [('figures', 'Figures'), ('sensing', 'Sensing'), ('wind', 'Wind'), ('views', 'Views'), ('by-itself', 'Flight tools'), ('not-modelled', 'Limits')], name='Features')
            + f'''
<section class="band" aria-labelledby="figures"><div class="wrap">
<h2 id="figures">Flight performance</h2>
<p>These tests compare the simulator with DJI’s published figures. Speed and braking tests used still air with obstacle avoidance off. The wind test used Normal mode with GPS.</p>
{table(('Test', 'DJI specification', 'Simulator result'), FIGURES, f'Tested on {day(MEASURED)}. The hover estimate uses one minute of battery drain in still air. Low-battery warnings and landing can shorten a flight.', label='Published and measured figures', stack=True)}
{link('guides/mavic-3-flight-modes/', 'What Cine, Normal and Sport change')}
</div></section>
<section class="band dark" aria-labelledby="sensing"><div class="wrap split sense">
<div><h2 id="sensing">Sensors and braking</h2>
<p>Choose a mode to see how far the drone travelled after the pilot released the stick at full speed. The shaded area shows sensor range. The orange line shows stopping distance.</p>
<fieldset class="pick"><legend class="sr">Flight mode</legend>{pick}</fieldset>
<p class="mode-say c"><b>Cine, 5 m/s.</b> The drone stopped in about 3 m, the shortest distance of the three modes.</p>
<p class="mode-say n"><b>Normal, 15 m/s.</b> The drone took about 17 m to stop. That leaves little room within the 20 m forward sensor range.</p>
<p class="mode-say s"><b>Sport, 21 m/s.</b> The simulated drone took about 28 m to stop. Obstacle avoidance is off. DJI advises allowing at least 30 m in still air.</p>
<p>In Cine and Normal, choose <strong>Brake</strong> to slow down before a detected obstacle, <strong>Bypass</strong> to try to steer around it or <strong>Off</strong> to disable avoidance.</p></div>
{plan}
</div></section>
<section class="wide-shot" aria-labelledby="misses">{picture('hanging-cable')}
<div class="wrap band"><div class="split top"><h2 id="misses">What the sensors miss</h2>
<div><p>DJI warns that vision sensors can miss wires and thin branches. They can also struggle over water.</p>
<p>In the simulator, the sensors miss the cables above the street. Fly low over the lake and a warning explains why you should watch your height.</p>
{button('Practise spotting cables in lesson 14', app(lesson=14), 'more')}</div></div></div></section>
<section class="band" aria-labelledby="wind"><div class="wrap">
<h2 id="wind">How far does the drone drift in ten seconds?</h2>
<p>With the wind set to 7 m/s, the simulated drone leant into the wind to hold position with GPS. In attitude (ATTI) mode, it held its height but drifted sideways.</p>
<ul class="drift"><li><div><b>With GPS</b>About 10 cm</div>{ruler(DRIFT['gps'], 'The drone moved about 10 centimetres')}</li><li><div><b>Without GPS</b>About 11 m, reaching 17 m in gusts</div>{ruler(DRIFT['none'], 'The drone drifted about 11 metres, with a range of 6 to 17 metres', span)}</li></ul>
<p class="small">Each mark represents one metre. The pale band shows the range across 24 tests without GPS on {day(MEASURED)}.</p>
{button('Counter the drift in lesson 11', app(lesson=11), 'more')} {link('guides/atti-mode/', 'ATTI mode explained')}
</div></section>
<section class="band" aria-labelledby="views"><div class="wrap">
<h2 id="views">One flight, four views</h2>
<p>Choose a view at the top of the flight screen or tap <strong>Views</strong> on your phone. Press <kbd>C</kbd> to cycle through all four.</p>
<div class="shots">{views}</div>
<p>Choose <strong>Camera only</strong> in the view menu or press <kbd>B</kbd> to hide the controls. On a touchscreen you can still steer from the lower corners. Tap the picture or press <kbd>B</kbd> again to bring the controls back.</p>
</div></section>
<section class="band" aria-labelledby="displays"><div class="wrap">
<h2 id="displays">Beginner and Pro displays</h2>
<div class="shots"><figure>{picture('display-beginner', "(min-width: 1500px) 668px, (min-width: 701px) 45vw, 92vw")}<figcaption><b>Beginner display</b>Read your height above the home point, distance from home and speed at a glance.</figcaption></figure>
<figure>{picture('display-pro', "(min-width: 1500px) 668px, (min-width: 701px) 45vw, 92vw")}<figcaption><b>Pro display</b>H and D show height and distance. H.S and V.S show horizontal and vertical speed. You can also check battery voltage and satellite count.</figcaption></figure></div>
</div></section>
<section class="band" aria-labelledby="by-itself"><div class="wrap">
<h2 id="by-itself">Flight tools and practice options</h2>
<div class="pairs">
<div><h3>Automatic take-off and landing</h3><p>Hold <strong>Take off</strong> for one second. With GPS the drone climbs to about 1.2 m and hovers. Hold <strong>Land</strong> to descend and stop the motors after touchdown.</p></div>
<div><h3>Return to Home</h3><p>With GPS, hold <strong>Return</strong> or <strong>RTH</strong> for one second. Less than 5 m from home, the drone starts to descend. From 5 to 50 m it returns at its current height or climbs to at least 2 m above home. Further away, it climbs if below the preset return height, subject to the altitude limit. Select <strong>Cancel</strong> to take over.</p>{link('guides/return-to-home/', 'Choose a return height')}</div>
<div><h3>Low battery</h3><p>With GPS, a low-battery warning gives you ten seconds to cancel the automatic return. At 10% charge a forced landing begins. You can still steer, but you cannot cancel the landing.</p></div>
<div><h3>Battery settings</h3><p>Speed, climbing and wind affect battery use. Choose <strong>Fast</strong> to drain the battery six times faster and practise low-battery returns. Choose <strong>Unlimited</strong> to keep flying.</p></div>
<div><h3>Camera</h3><p>The gimbal keeps the horizon level as the drone leans. Tilt from 35° above the horizon to straight down and zoom from 1× to 28×. Download photos and clips from the Gallery before closing the tab.</p></div>
<div><h3>Time trial</h3><p>Fly through 15 gates across the airfield. On your next run, race against a replay of your fastest flight.</p></div>
</div></div></section>
<section class="band dark" aria-labelledby="not-modelled"><div class="wrap">
<h2 id="not-modelled">Where the simulator differs from a real flight</h2>
<div class="stacked" style="--a:'Real drone: ';--b:'Simulator: '">{table(('What', 'The real Mavic 3', 'The simulator'), GAPS, label='Differences between the real drone and the simulator')}</div>
<p>Use the simulator to practise the controls and learn how the drone moves. Before flying outdoors, read the aircraft manual and check local flight rules. {link('guides/first-drone-flight/', 'Plan your first real flight')}</p>
</div></section>
''' + sources(p, [manual('14, 16 to 22, 24 to 35, 65, 74 and 77'), ("DJI's Mavic 3 specifications and test conditions", 'https://www.dji.com/mavic-3/specs'), ("DJI's download page for the Mavic 3", MANUAL_PAGE)], ('lessons/', 'controls/', 'guides/mavic-3-flight-modes/', 'faq/', 'about/'))
            + f'<script src="{script("pages.js")}" defer></script>')
