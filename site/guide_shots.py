# Pictures and clips of the flying guides: flight modes, ATTI mode, Return to Home, first flight, drone tests, camera moves.
# They join the list in media.py when a guide imports this file. game/site-shots/shoot_guides.py takes them again.
# Every one is a true capture from the simulator, because the pages say so.
import media
from media import Shot

WIDE = (1920, 1280, 800)
MORE = {
    'guide-modes': Shot(1920, 1080, 'The Mavic 3 from the side at full speed in Sport mode, leaning forward 35 degrees above the fields', 'modes(): eye (1.5, .05, .35), fov 34, Sport, stick fully forward', 'simulator', WIDE, 170),
    'guide-atti': Shot(1920, 1080, 'The Mavic 3 from below, hovering between tall buildings downtown', 'atti(): eye (.18, -.62, 1.25), fov 52, 20 m up over the avenue', 'simulator', WIDE, 150),
    'guide-rth': Shot(1920, 1080, 'The Mavic 3 at 40 m with its nose towards the orange landing pad on the field below', 'rth(): eye (1.1, 1.05, -1.9), fov 48', 'simulator', WIDE, 190),
    'guide-first': Shot(1920, 1080, 'The Mavic 3 hovering at 2.7 m over the training field, seen from behind', 'first(): eye (.95, -.85, 3.9), fov 30', 'simulator', WIDE, 170),
    'guide-tests': Shot(1920, 1080, 'The Mavic 3 facing the viewer, with the numbered rings of the figure-eight lesson behind it', 'tests(): eye (-.62, -.42, 1.55), fov 40, lesson 9', 'simulator', WIDE, 170),
    'guide-moves': Shot(1920, 1080, 'The Mavic 3 in front of the village church tower at golden hour', 'lead(): eye (.95, .12, 1.5), fov 40', 'simulator', WIDE, 160),
    'drone-side': Shot(900, 380, '', 'side(): from the right, nose to the right, fov 8.4', 'simulator', (900, 300), 26, alpha=True),
}
for _name, _alt in {
    'push': 'The village church getting closer at golden hour', 'pull': 'The pilot on the training field growing smaller as the camera backs away and climbs',
    'reveal': 'Mountains across the lake, at the end of a move that started looking down at the water', 'orbit': 'The water tower in the middle of the picture while the mountains slide past behind it',
    'spiral': 'The water tower from below its walkway, with the camera circling and climbing', 'track': 'A red car on the avenue, held at a steady distance in front of the camera',
    'down': 'A street crossing seen from straight above, slowly turning', 'over': 'The church tower from above and in front, with the camera tilting down as it passes over'}.items():
    MORE['move-' + _name] = Shot(960, 540, _alt, f'move({_name!r}): flown with the stick positions in MOVES, seen through the drone\'s camera', 'simulator', (960, 640), 62, clip=(960, 540, 6, 520))
for _name in ('modes', 'atti', 'rth', 'first', 'tests', 'moves'):   # share pictures, 1200 x 630 JPEG
    MORE['og-' + _name] = Shot(1200, 630, MORE['guide-' + _name].alt, f'guide-{_name}, cropped', 'simulator')

CROPS = {'og-first': (.6, .5, 1.25), 'og-tests': (.45, .5, 1.12)}                     # centre x, centre y, zoom
POSTER = {'move-pull': 40, 'move-reveal': 190, 'move-over': 110, 'move-spiral': 100}   # which frame stands still for the clip; 0 if not named
media.SHOTS.update(MORE)
