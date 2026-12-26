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
    ('Climbing in Cine, Normal, Sport', '1, 6 and 8 m/s', '1.0, 6.0 and 8.0 m/s'),
    ('Descending in Cine, Normal, Sport', '1, 6 and 6 m/s', '1.0, 6.0 and 6.1 m/s'),
    ('Furthest lean in Cine, Normal, Sport', '25°, 30° and 35°', '25°, 30° and 35°'),
    ('Stopping from full speed in Sport', 'Allow at least 30 m', '28 m'),
    ('Hovering on one battery', '40 minutes', '40 minutes'),
    ('Strongest wind it holds against', '12 m/s', 'Strays 0.6 m at most in five minutes'),
]
STOPS = {'c': (3.1, '3 m'), 'n': (17, '17 m'), 's': (28.1, '28 m')}
DRIFT = {'gps': .1, 'none': 11.1, 'least': 6.1, 'most': 17}   # metres after 10 seconds, hands off, in a 7 m/s wind, 24 tries each: the middle one, and the range without GPS

GAPS = [
    ('Before the first flight', 'You link the remote, activate the drone online and update its firmware.', 'It is ready to fly.'),
    ('Where you may fly', 'DJI Fly knows restricted zones, and your country has rules.', 'No zones and no rules. You have to know them yourself.'),
    ('Weak GPS', 'In good light the cameras underneath can still hold the drone in place. ATTI mode comes when they cannot either.', 'Without GPS it drifts at once.'),
    ('Return to Home', 'In good light it can plan its own path around obstacles.', 'It climbs, turns, flies straight back and climbs over what is in the way.'),
    ('Losing the signal', 'After about six seconds it comes home by itself, unless you chose something else in DJI Fly.', 'The connection never drops.'),
    ('Automatic flight', 'FocusTrack, MasterShots, QuickShots, Hyperlapse and cruise control.', 'None of them. You fly every move by hand.'),
    ('Thin branches', 'The sensors may miss them.', 'Trees are solid, and the sensors see them.'),
    ('Weather', 'Rain, fog, cold, and wind that swirls around buildings.', 'A steady wind with gusts, weaker near the ground.'),
    ('A crash', 'A repair, or worse.', 'Press R.'),
]
VIEWS = [
    ('view-chase', 'Chase', 'Follow the drone from behind. Start here to see how each stick changes the way it moves.'),
    ('view-fpv', 'Drone camera', 'See through the lens. The horizon stays level as the drone leans. Drag up or down to tilt the camera.'),
    ('view-pilot', 'Pilot', 'Watch from the launch pad. Try turning the drone towards you and notice what happens when you steer left.'),
    ('view-cine', 'Cinema', 'Watch the flight from a moving camera that follows the path of the drone.'),
]


@page('features/', 'How Realistic Is This Mavic 3 Simulator?',
      'What the free Mavic 3 simulator models: speed, tilt, braking, wind, obstacle sensing, Return to Home and battery. And what it does not.',
      crumb='Features', group='learn', nav='Features', order=30, updated='2026-12-26', teaser='What the simulator models, measured against the manual, and what it leaves out.', image='og-features')
def features(p):
    plan = sensing({'ahead': '20 m ahead', 'behind': '16 m behind', 'side': '25 m', 'title': 'The drone from above, drawn to scale. Its sensors measure 20 m ahead, 25 m to each side and 16 m behind. An orange line ahead of it shows how far it needs to stop.'}, STOPS)
    pick = ''.join(f'<label><input type="radio" name="mode" value="{v}"{" checked" if v == "n" else ""}>{n}</label>' for v, n in (('c', 'Cine'), ('n', 'Normal'), ('s', 'Sport')))
    views = ''.join(f'<figure>{picture(k, "(min-width: 1500px) 668px, (min-width: 701px) 45vw, 92vw")}<figcaption><b>{n}</b>{t}</figcaption></figure>' for k, n, t in VIEWS)
    ruler = lambda metres, says, span='': f'<div class="ruler" style="--go:{metres / 18 * 100:.1f}%{span}" role="img" aria-label="{says}">{"<s></s>" if span else ""}<i></i>{picture("drone-top", "56px", alt="")}</div>'
    span = f';--from:{DRIFT["least"] / 18 * 100:.1f}%;--to:{(18 - DRIFT["most"]) / 18 * 100:.1f}%'
    return (intro('Inside the simulator',
                  'See how the Mavic 3 responds to wind, braking and obstacles. Compare the flight model with the real aircraft, then explore the camera views.',
                  button('Start flying', app()) + button('Simulator limits', '#not-modelled', 'more'), 'airframe-detail')
            + flight_bar(p, [('figures', 'Figures'), ('sensing', 'Sensing'), ('wind', 'Wind'), ('views', 'Views'), ('by-itself', 'Automatic'), ('not-modelled', 'Limits')], name='Features')
            + f'''
<section class="band" aria-labelledby="figures"><div class="wrap">
<h2 id="figures">Flight performance</h2>
<p>We flew the simulator's own flight code in every mode, in still air at 90 m, and wrote down what it did. The wind row was flown in a 12 m/s wind.</p>
{table(('Figure', 'DJI publishes', 'The simulator does'), FIGURES, f'Measured {day(MEASURED)}. The published figures are for sea level without wind.', label='Published and measured figures', stack=True)}
{link('guides/mavic-3-flight-modes/', 'What Cine, Normal and Sport change')}
</div></section>
<section class="band dark" aria-labelledby="sensing"><div class="wrap split sense">
<div><h2 id="sensing">Sensors and braking</h2>
<p>The shaded area shows sensor range. The orange line shows how far the trainer travels after you release the stick at full speed.</p>
<fieldset class="pick"><legend class="sr">Flight mode</legend>{pick}</fieldset>
<p class="mode-say c"><b>Cine, 5 m/s.</b> It stops in about 3 m. The sensors are on, on every side.</p>
<p class="mode-say n"><b>Normal, 15 m/s.</b> It stops in about 17 m. The sensors are on, and 17 m is just inside the 20 m they measure ahead.</p>
<p class="mode-say s"><b>Sport, 21 m/s.</b> It stops in about 28 m, and the obstacle sensors are off. DJI asks you to allow at least 30 m. Nothing but your eyes stops it from hitting a wall.</p>
<p>In Cine and Normal you choose what happens at an obstacle: fly around it, stop in front of it, or carry on.</p></div>
{plan}
</div></section>
<section class="wide-shot" aria-labelledby="misses">{picture('hanging-cable')}
<div class="wrap band"><div class="split top"><h2 id="misses">What the sensors miss</h2>
<div><p>DJI warns that the sensors can miss thin things such as power lines and branches, and may not work properly near water. The simulator copies that with cables and with the lake.</p>
<p>Strings of lights hang over the avenue downtown, and the drone will fly into them without slowing down. Over the lake a message tells you not to trust the sensors below.</p>
{button('Fly under the cable in lesson 14', app(lesson=14), 'more')}</div></div></div></section>
<section class="band" aria-labelledby="wind"><div class="wrap">
<h2 id="wind">Ten seconds with your hands off</h2>
<p>The same drone in the same wind of 7 m/s. With GPS it leans into the wind and stays. Without GPS it keeps its height, but nothing holds it in place. DJI calls that ATTI mode.</p>
<ul class="drift"><li><div><b>With GPS</b>About 10 cm</div>{ruler(DRIFT['gps'], 'It moved a tenth of a metre')}</li><li><div><b>Without GPS</b>About 11 m, and up to 17 m in gusts</div>{ruler(DRIFT['none'], 'It moved about 11 metres, between 6 and 17 depending on the gusts', span)}</li></ul>
<p class="small">One mark is one metre. The pale band is the range over 24 tries. Measured in the simulator, {day(MEASURED)}.</p>
{button('Hold it by hand in lesson 11', app(lesson=11), 'more')} {link('guides/atti-mode/', 'ATTI mode explained')}
</div></section>
<section class="band" aria-labelledby="views"><div class="wrap">
<h2 id="views">One flight, four views</h2>
<p>Choose a view at the top of the flight screen or tap <strong>Views</strong> on your phone. Press <kbd>C</kbd> to cycle through all four.</p>
<div class="shots">{views}</div>
<p>For just the live picture, choose <strong>Camera only</strong> in the view menu or press <kbd>B</kbd>. The sticks still work in the lower corners. Tap the picture or press <kbd>B</kbd> again to bring the controls back.</p>
</div></section>
<section class="band" aria-labelledby="displays"><div class="wrap">
<h2 id="displays">Plain words first, short labels later</h2>
<div class="shots"><figure>{picture('display-beginner', "(min-width: 1500px) 668px, (min-width: 701px) 45vw, 92vw")}<figcaption><b>Beginner display</b>Height, distance and speed, written out.</figcaption></figure>
<figure>{picture('display-pro', "(min-width: 1500px) 668px, (min-width: 701px) 45vw, 92vw")}<figcaption><b>Pro display</b>Laid out like DJI Fly: H, D, H.S and V.S, battery voltage, satellites and the distance to obstacles.</figcaption></figure></div>
</div></section>
<section class="band" aria-labelledby="by-itself"><div class="wrap">
<h2 id="by-itself">What it does by itself</h2>
<div class="pairs">
<div><h3>Take-off</h3><p>Hold one button. It starts the motors, climbs to 1.2 m and waits.</p></div>
<div><h3>Return to Home</h3><p>Closer than 5 m it lands where it is. From 5 to 50 m it flies back at the height it has. From further away it first climbs to the height you set.</p>{link('guides/return-to-home/', 'Which height to set')}</div>
<div><h3>Low battery</h3><p>When the charge only just covers the way back, it offers to come home and gives you ten seconds to say no. At 10 percent it lands, and you can still steer.</p></div>
<div><h3>Battery</h3><p>Good for up to 46 minutes at a steady 9 m/s. To practise the warnings, let it run six times faster, or switch the limit off.</p></div>
<div><h3>Camera</h3><p>The gimbal stays level while the drone leans, and tilts from 35° up to straight down. The zoom goes from 1x to 28x, and photos and videos can be saved.</p></div>
<div><h3>Time trial</h3><p>Fifteen gates across the airfield. Your best flight comes back as a ghost to race against.</p></div>
</div></div></section>
<section class="band dark" aria-labelledby="not-modelled"><div class="wrap">
<h2 id="not-modelled">What it leaves out</h2>
<p>A simulator that hides its gaps teaches bad habits. These are ours.</p>
<div class="stacked" style="--a:'Real drone: ';--b:'Simulator: '">{table(('What', 'The real Mavic 3', 'The simulator'), GAPS, label='Differences between the real drone and the simulator')}</div>
<p>Use it to train your hands and your sense of direction. Then read the manual and your local rules, and start small outdoors. {link('guides/first-drone-flight/', 'Plan your first real flight')}</p>
</div></section>
''' + sources(p, [manual('14, 16 to 22, 24 to 35, 65, 74 and 77'), ("DJI's download page for the Mavic 3", MANUAL_PAGE)], ('lessons/', 'controls/', 'guides/mavic-3-flight-modes/', 'faq/', 'about/'))
            + f'<script src="{script("pages.js")}" defer></script>')
