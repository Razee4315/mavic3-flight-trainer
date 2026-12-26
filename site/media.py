# Every picture and clip on the website, in one list. Pages ask for them by name:
#
#     picture('place-lake', sizes='100vw')      a <picture> with AVIF and WebP in the right sizes
#     clip('place-lake')                        attributes for a <video> that home.js starts
#
# The files live in docs/assets/media/ as <name>-<width>.avif and .webp. They are made from large masters by
# game/site-shots (see SHOTS.md there): the simulator or Blender takes the picture, encode.py writes these files.
# "camera" is the recipe in a few words. Cameras are metres from the aircraft: x right, y up, nose toward -z.
import hashlib, html, json
from dataclasses import dataclass, field
from functools import lru_cache
from pages import BASE, SITE, DOCS

FOLDER = DOCS / 'assets' / 'media'


@dataclass
class Shot:
    w: int                    # shape of the picture, as shipped at its largest
    h: int
    alt: str                  # what it shows; '' for pictures that only repeat the text beside them
    camera: str
    source: str               # 'simulator': must be a true capture. 'studio': the same model, lit in a studio
    widths: tuple = ()        # shipped widths, largest first
    budget: int = 0           # kB for the largest AVIF
    quality: int = 64         # AVIF quality to start from; it drops until the budget is met
    alpha: bool = False
    clip: tuple = ()          # (width, height, seconds, kB) of the matching .mp4
    points: dict = field(default_factory=dict)   # places in the picture, as fractions of its width and height


SHOTS = {
    'hero-day': Shot(2560, 1600, 'A grey Mavic 3 hovering above the alpine airfield in the simulator, with houses and snowy mountains behind it',
                     'A: eye (.55, -.22, -1.42), aim (.30, -.005, 0), fov 30, drone at 1.2 m, airfield by day, 3.5 mm lens radius', 'studio',
                     (2560, 1920, 1280), 190, 78, clip=()),
    'hero-day-tall': Shot(1170, 2532, '', 'B: eye (.72, -.323, -1.76), aim (0, -.047, 0), fov 44, otherwise as A', 'studio', (1170, 780), 90, 68),
    'preflight-1': Shot(1600, 900, 'The Mavic 3 folded, seen from the front left', 'C, frame 0: azimuth 28, elevation 14, .62 m, fov 28', 'studio', (1600, 960), 45,
                        clip=(1600, 900, 2.4, 1200)),
    'preflight-2': Shot(1600, 900, 'The front arms are open and the rear arms are still folded back', 'C, frame 22', 'studio', (1600, 960), 45),
    'preflight-3': Shot(1600, 900, 'The drone from the side with all four arms open and the propeller blades spread', 'C, frame 42', 'studio', (1600, 960), 45),
    'preflight-4': Shot(1600, 900, 'The drone from directly behind, the way a pilot sees it at take-off', 'C, frame 71: azimuth 178', 'studio', (1600, 960), 45),
    'sticks-poster': Shot(1600, 800, 'The Mavic 3 from behind, hovering above an orange landing pad', 'D: first frame of docs/assets/sticks.js, fov 32', 'studio', (1600, 900), 90, alpha=True),
    'place-valley': Shot(1920, 1080, 'The Mavic 3 flying over the alpine airfield toward the village church by day',
                         'E: chase camera, day, 12 m up, Cine speed. Offsets in shoot_simulator.py', 'simulator', (1920, 1280, 800), 170, clip=()),
    'place-lake': Shot(1920, 1080, 'The Mavic 3 low over the lake at golden hour, with mountains across the water',
                       'E: chase camera, golden hour, 3 m up', 'simulator', (1920, 1280, 800), 190, clip=()),
    'place-city': Shot(1920, 1080, 'The Mavic 3 above a downtown avenue at dusk, with lit windows and traffic below',
                       'E: chase camera, dusk, 38 m up', 'simulator', (1920, 1280, 800), 210, clip=()),
    'remote': Shot(1600, 1200, 'The RC-N1 remote with a phone in its clamp, showing the drone\'s camera view',
                   'G: 25 degrees above the front with a slight turn, fov 25', 'studio', (1600, 900), 130, alpha=True, clip=(960, 432, 6, 700)),
    'drone-top': Shot(480, 480, '', 'Straight above, nose to the right, fov 12', 'studio', (240,), 14, alpha=True),
    'drone-above': Shot(640, 640, '', 'Straight above, nose up, blades averaged over a full turn, fov 10.4 (shoot_above.py)', 'studio', (640, 360), 34, alpha=True),
    'landing': Shot(1920, 1200, 'The orange landing pad from above at dusk, lit by small lamps', 'H: eye (0, 4.0, 1.4), aim (-1.25, -1.6, 0), fov 34, drone at 1.6 m, dusk',
                    'simulator', (1920, 900), 150),
    'landing-drone': Shot(1920, 1200, '', 'H: the aircraft of the same frame alone, on transparent', 'simulator', (1920, 900), 40, alpha=True),
    'og': Shot(1200, 630, 'A Mavic 3 hovering above the alpine airfield in the simulator', 'I: camera A moved a little left, 1200 x 630, JPEG', 'studio'),
}
for _key, _what in {'field': 'the training field', 'eight': 'the training field', 'tower': 'the field and the water tower', 'roof': 'the field and the clubhouse',
                    'church': 'the airfield and the village church', 'street': 'the avenue downtown', 'block': 'the city square'}.items():
    SHOTS['map-' + _key] = Shot(1080, 1350, f'Aerial photo of {_what}, taken in the simulator', 'F: straight down, fov 12. Ground covered: BASES in lesson_maps.py', 'simulator', (1080, 640), 70)

for _key, _alt in {   # share pictures of the guides, made by site/make_extras.py
    'maneuvers': 'A figure eight drill seen from above, with seven gates and a width of 32 m, beside the words 12 drone maneuvers to practise, in order',
    'modes': 'The stick layouts of Mode 1 and Mode 2 above each other, with the move for each direction',
    'rc-n1': 'The RC-N1 remote with a phone in its clamp, beside the words Practise with your own DJI RC-N1 remote',
    'alternatives': 'A Mavic 3 above the airfield in the simulator, with the words DJI Flight Simulator has ended. What works now',
    'download': 'A Mavic 3 low over the lake in the simulator, with the words Download the simulator and fly offline'}.items():
    SHOTS['share-' + _key] = Shot(1200, 630, _alt, 'make_extras.py cards', 'studio')

# ---------------------------------------------------------------- the page /how-it-was-made/ (site/how_it_was_made.py)
# Tools: scratchpad/making-of/lab. "lab.py" photographs the game's own files, "crops.py" cuts older pictures, "encode_made.py" writes the shipped files.
# EMPTY SLOTS are listed here but have no file yet. The page leaves out whatever is missing and the build names it. To fill one, put
# lab/masters/<name>.png there and run "python encode_made.py <name>". Nothing on the page needs editing.
# Studio cameras are millimetres from the middle of the body: x right, y up, nose toward -z; fov is vertical. Game cameras are metres in the world.
# In every new picture: no DJI logo, no Hasselblad H (hide each object whose name starts with "brand"), and look at it before it ships.
_STUDIO = 'eye (-560, 330, -900), aim (43, -62, 8), fov 19, 1800 x 1000, arms open, level, propellers still'
_REMOTE = 'eye (-190, 330, 330), aim (2, 4, -38), fov 25.5, 1800 x 1240'
SHOTS |= {
    # The slider at the top: the same place, time and camera in the old and the new simulator.
    'made-before-front': Shot(1440, 900, 'The old drone in the old simulator, hovering over the training field', 'tools/base.py b-drone-front: valley, day, drone at (0, 1.2, 0) facing -z, eye (.75, 1.45, -.75), aim (0, 1.18, 0), fov 32, 1440 x 900', 'simulator', (1440, 900), 150),
    'made-after-front': Shot(1440, 900, 'The new drone in the new simulator, from the same place', '"lab.py after <project>": exactly the camera of made-before-front', 'simulator', (1440, 900), 150),
    # The drone in the studio. All four from one camera, so that they lie exactly on top of each other.
    'made-drone-old': Shot(1800, 1000, 'The old drone: a rounded body on four tall straight legs', '"lab.py old": ' + _STUDIO, 'studio', (1800, 1100, 700), 60),
    'made-drone-finished': Shot(1800, 1000, 'The new drone: a flat, angular body, short legs and arms that sweep back', '"lab.py drone <folder>": ' + _STUDIO, 'studio', (1800, 1100, 700), 90),
    'made-drone-clay': Shot(1800, 1000, 'The new drone in plain grey, without colours or textures', '"lab.py drone": the same camera, one grey #8f9498, roughness .72', 'studio', (1800, 1100, 700), 60),
    'made-drone-wire': Shot(1800, 1000, 'The triangles the new drone is made of', '"lab.py drone": the same camera, lines #e9eced at half strength on #1c2226, backdrop #0e1113', 'studio', (1800, 1100, 700), 260),
    'made-drone-apart': Shot(1800, 1350, 'The new drone pulled apart into its shells, arms, motors, propellers and camera', '"lab.py drone": eye (-760, 520, -1080), aim (0, 0, 40), fov 27, 1800 x 1350, distances in PULL_DRONE', 'studio', (1800, 1100, 700), 130),
    # The last picture of the page.
    'made-final': Shot(2400, 1200, 'The finished drone hovering behind the finished remote', 'Three.js studio on #0e1113, RC-N1 in foreground, Mavic 3 behind with arms open, fov 21', 'studio', (2400, 1600, 900), 190),
    # The remote, same idea.
    'made-remote-old': Shot(1800, 1240, 'The old remote: sticks halfway down the face and a phone standing upright', '"lab.py old": ' + _REMOTE + ', the old face lowered 8 mm', 'studio', (1800, 1100, 700), 110),
    'made-remote-finished': Shot(1800, 1240, 'The new remote: sticks in the top corners, one row of black buttons and the phone lying flat', '"lab.py remote": ' + _REMOTE, 'studio', (1800, 1100, 700), 90),
    'made-remote-clay': Shot(1800, 1240, 'The new remote in plain grey, without colours or textures', '"lab.py remote": the same camera, one grey #8f9498', 'studio', (1800, 1100, 700), 70),
    'made-remote-wire': Shot(1800, 1240, 'The triangles the new remote is made of: a few large ones on the flat face, many small ones around the edges and sticks', '"lab.py remote": the same camera, lines on black', 'studio', (1800, 1100, 700), 300),
    'made-remote-apart': Shot(1450, 1270, 'The remote pulled apart: sticks and buttons above the front shell, phone and cable behind it, back shell with the phone clamp below', '"lab.py remote": eye (-330, 300, 520), aim (2, 2, -40), fov 21.6, 1500 x 1500, trimmed to 1450 x 1270, distances in PULL_REMOTE', 'studio', (1450, 1000, 700), 110),
    'made-optics': Shot(1600, 900, 'The two camera windows with their green lens reflections and white lettering on the housing', 'Blender 4.5, studio.py, Optics.jpg, 82 mm lens', 'studio', (1600, 960, 640), 93),
    'made-rotor': Shot(1600, 900, 'A propeller hub above the motor and the landing foot, with two screws at the blade roots', 'Blender 4.5, studio.py, Rotor.jpg, 72 mm lens', 'studio', (1600, 960, 640), 93),
    'made-detail-high': Shot(1100, 760, 'The remote at full detail', 'Blender, final remote bake, hero_high.jpg: blender/remote.py VIEWS hero, 66 mm lens', 'studio', (1100, 700), 45),
    'made-detail-low': Shot(1100, 760, 'The remote as the game loads it. It looks almost the same', 'Blender, final remote bake, hero_low.jpg: the same camera', 'studio', (1100, 700), 45),
    # On the way there.
    'made-step-1': Shot(900, 600, 'A plain grey block under studio light, next to small cylinders in other materials', 'making-of/progress/00-first-material-test.jpg', 'studio', (900, 600), 22),
    'made-step-2': Shot(1425, 950, 'The body shells without glass or fins. The holes for the sensors and the air intake are empty', 'making-of/progress/01-drone-body-first-shape.jpg, top left view', 'studio', (1080, 600), 45),
    'made-step-3': Shot(1080, 720, 'The body with its sensors, air intake, vents and seams in place', 'out/body/11/photo_04.jpg, cut by crops.py', 'studio', (1080, 600), 45),
    'made-step-4': Shot(1200, 800, 'Close view of a status light: small lamps behind a smoked window in the leg', 'out/arms/11/r_macro.jpg, first view', 'studio', (1200, 700), 45),
    'made-step-5': Shot(1100, 733, 'Close view of the camera: a dark gap where two shells meet, a cross-head screw and the fine grain of the plastic', 'out/gimbal/14/seam.jpg', 'studio', (1100, 700), 60),
    # Light: the same spot before and after the new sky, sun and grass. Retake "after" with rl/views.py when the scenery is finished.
    'made-light-before': Shot(1440, 900, 'The airfield with the old light: blue-green grass and a deep blue sky', 'rl/views.py "west": valley, day, drone at (0, 3, -8), eye (30, 4, 20), aim (-80, 14, -70), fov 55, 1440 x 900', 'simulator', (1440, 900), 150),
    'made-light-after': Shot(1440, 900, 'The airfield with the new light: natural grass, a photographed sky and clearer mountains', 'the same camera in the new renderer', 'simulator', (1440, 900), 150),
    'made-share': Shot(1200, 630, 'The remote of the simulator, half as a wireframe and half finished', 'encode_made.py: made-remote-wire and made-remote-finished side by side, JPEG', 'studio'),
}

for _key, _shot in SHOTS.items():
    if _key.startswith('made-') and _shot.source == 'studio': _shot.quality = 80   # smooth grey backdrops band at lower settings


_points = FOLDER / 'points.json'   # written by the shooting scripts, because only they know where a button landed in the picture
if _points.is_file():
    for _name, _at in json.loads(_points.read_text(encoding='utf-8')).items():
        SHOTS[_name].points = _at


@lru_cache(None)
def url(name, width=None, ext='avif'):
    """Address of one file, with a stamp that changes when the file does. GitHub Pages lets browsers keep files for ten minutes only."""
    if name == 'og':
        file = DOCS / 'assets/img/og.jpg'
    else:
        file = FOLDER / (f'{name}-{width}.{ext}' if width else f'{name}.{ext}')
    if not file.is_file():
        raise ValueError(f'Missing picture {file.name}. Run game/site-shots/encode.py')
    return f'{BASE}{file.relative_to(DOCS).as_posix()}?v={hashlib.sha256(file.read_bytes()).hexdigest()[:6]}'


def has(name, width=None, ext='avif'):
    return (FOLDER / (f'{name}-{width}.{ext}' if width else f'{name}.{ext}')).is_file()


def srcset(name, ext='avif'):
    return ', '.join(f'{url(name, w, ext)} {w}w' for w in reversed(SHOTS[name].widths))


PORTRAIT = '(max-aspect-ratio: 1/1)'


def picture(name, sizes='100vw', cls='', first=False, tall=None, alt=None, attrs=''):
    """first=True for the one picture at the top of a page: fetched at once. All others wait until they are near."""
    s, esc = SHOTS[name], html.escape
    upright = ''.join(f'<source media="{PORTRAIT}" type="image/{e}" srcset="{srcset(tall, e)}" sizes="100vw" width="{SHOTS[tall].w}" height="{SHOTS[tall].h}">' for e in ('avif', 'webp')) if tall else ''
    small = s.widths[-1]
    return (f'<picture{f" class={chr(34)}{cls}{chr(34)}" if cls else ""}>{upright}<source type="image/avif" srcset="{srcset(name)}" sizes="{sizes}">'
            f'<img src="{url(name, small, "webp")}" srcset="{srcset(name, "webp")}" sizes="{sizes}" width="{s.w}" height="{s.h}" alt="{esc(s.alt if alt is None else alt, quote=True)}" '
            f'{"fetchpriority=high" if first else "loading=lazy"} decoding="async"{" " + attrs if attrs else ""}></picture>')


def preload(name, tall=None, sizes='100vw'):
    one = lambda n, media: f'<link rel="preload" as="image" type="image/avif" imagesrcset="{srcset(n)}" imagesizes="{sizes}"{media} fetchpriority="high">'
    return one(name, f' media="not all and {PORTRAIT}"' if tall else '') + (one(tall, f' media="{PORTRAIT}"') if tall else '')


def clip(name):
    """data-clip for home.js, or nothing while the clip has not been made. The still stays in its place."""
    return f' data-clip="{url(name, ext="mp4")}"' if SHOTS[name].clip and has(name, ext='mp4') else ''


def share(name):
    return SITE + url(name, ext='jpg')[len(BASE):].split('?')[0] if name == 'og' or has(name, ext='jpg') else SITE + 'assets/img/og.jpg'
