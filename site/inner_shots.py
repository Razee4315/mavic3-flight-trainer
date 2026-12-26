# Pictures of the pages Features, Lessons, Controls, FAQ, About and Ukrainian. They join the list in media.py when a page
# imports this file. game/site-shots/shoot_inner.py takes them again, encode_inner.py writes them into docs/assets/media.
# The four views, the cable and the two displays are true captures from the simulator, because the pages say so.
import json
import media
from media import Shot

WIDE = (1920, 1280, 800)
MORE = {
    'remote-front': Shot(1400, 1400, 'DJI RC-N1 remote seen from the front with a phone in its holder: two sticks, the Cine, Normal, Sport switch, and the Pause, Power, Fn and Photo/Video buttons',
                         'front(): straight on, 80 degrees up, fov 8', 'studio', (1400, 900, 600), 150, alpha=True),
    'remote-edge': Shot(1600, 800, 'The far edge of the RC-N1 with the phone taken out: the round shutter and record button on one side, the gimbal wheel on the other',
                        'edge(): from the phone side, 22 degrees up, fov 6.2, phone and cable hidden', 'studio', (1600, 900), 90, alpha=True),
    'view-chase': Shot(1600, 900, 'Chase view: the drone from behind, with the 3D remote below it', "views(): the app's own chase camera, day", 'simulator', (1600, 900), 190),
    'view-pilot': Shot(1600, 900, 'Pilot view: standing by the orange landing pad with the remote in hand, the drone hovering ahead', "views(): the app's own pilot camera", 'simulator', (1600, 900), 170),
    'view-cine': Shot(1600, 900, 'Cinema view: the drone from close up at the front, with village houses and mountains behind it', "views(): the app's own cinema camera", 'simulator', (1600, 900), 170),
    'view-fpv': Shot(1600, 900, "Camera view: what the drone's own camera sees above the airfield", "views(): the drone's camera", 'simulator', (1600, 900), 170),
    'hanging-cable': Shot(1920, 1080, 'The Mavic 3 above a city street at dusk, just below a cable of lights that hangs from wall to wall', 'cable(): lesson 14, second gate', 'simulator', WIDE, 190),
    'display-beginner': Shot(1600, 900, 'The Beginner display: height, distance and speed in plain words, with the keys shown below', 'displays(): the page itself, remote hidden', 'simulator', (1600, 900), 190),
    'display-pro': Shot(1600, 900, 'The Pro display: H, D, H.S and V.S, battery voltage, flight time and the number of satellites', 'displays(): the page itself, remote hidden', 'simulator', (1600, 900), 190),
}
for _name, _alt in {'lessons': 'The route of the figure-eight lesson drawn over an aerial photo of the training field', 'controls': 'DJI RC-N1 remote seen from the front',
                    'features': 'The Mavic 3 in the simulator, seen from behind', 'about': 'A pilot on the training field with the drone in the air ahead'}.items():
    MORE['og-' + _name] = Shot(1200, 630, _alt, 'share picture, made by encode_inner.py', 'simulator')
media.SHOTS.update(MORE)

# Where each control landed in the pictures of the remote, as fractions of width and height. Written by shoot_inner.py.
_points = media.FOLDER / 'points-inner.json'
if _points.is_file():
    for _name, _at in json.loads(_points.read_text(encoding='utf-8')).items():
        media.SHOTS[_name].points = _at
