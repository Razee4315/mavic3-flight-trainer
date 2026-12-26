# /how-it-was-made/: how the 3D drone and remote were built. Pictures: the "made-" entries of media.py. Styles: styles/made.css.
#
# Two rules for this page.
#   1. Only our own pictures: no reference photo, no drawing from a manual, no DJI logo, no Hasselblad H.
#   2. Every number has its source beside it here. A number nobody has measured yet stays None, and the page leaves its line out.
# Paths starting with "pad/" are in the working folder of the rebuild (scratchpad), not in the repository.
import re
from pages import page, BASE, DOCS, HERE, NAME, REPO
from layout import app, article_ld, button, esc, flight_bar, intro, practise, rows, squeeze, table
import media, pages

UPDATED = '2026-12-26'
DJI_SPECS = 'https://www.dji.com/support/product/mavic-3'   # opened on 26 Dec 2026: "Unfolded (without propellers) 347.5×283×107.7 mm", "Diagonal Length 380.1 mm"

# Name, published size, our model, both in millimetres.
# Published: DJI Mavic 3 user manual v2.3, printed page 77, and DJI_SPECS. DJI writes them as length x width x height.
# Ours: pad/making-of/lab/measure.py on out/arms/11 and out/body/11 (true orthographic renders, 6 to 8 pixels per mm) and out/arms/11/anchors_arms.json.
#   width 2 x 173.8; length 180.6 + 102.5; height 39.0 (roof) + 68.75 (front foot); diagonal: motor centre FL to RR, 380.07.
SIZES = [('Across the front motors', 347.5, 347.6), ('Nose to rear motors', 283.0, 283.1), ('Roof to front feet', 107.7, 107.8), ('Motor to motor, corner to corner', 380.1, 380.1)]

# The old drone, from the old code: src/parts/drone.js (MOTORS z -.112 and .124, CONTACT .088, fuselage z * .132) at commit 7a9b68c.
# The new one: anchors_arms.json (motors z -74.8 and 167.7; feet y -68.6 at z -69.2 and y -49.4 at z 168.0, which gives 4.6 degrees and 62.8 mm)
# and the body length 102.5 + 102.8 from measure.py.
STANCE = [('Front motors, ahead of the middle', '112 mm', '75 mm'), ('Rear motors, behind the middle', '124 mm', '168 mm'), ('Body length', '264 mm', '205 mm'),
          ('Middle of the body above the ground', '88 mm', '63 mm'), ('Nose raised when parked', '0°', '4.6°')]
STICKS_MOVED = 23   # mm. Old: src/parts/remote.js well z -2. New: out/remote/20 anchors, well z -25.1

# Final Blender 4.5.18 bake. Group counts and export statistics in remote_bake.log and drone_bake.log.
# Remote starting geometry excludes the printer mark (104571 triangles). Kept meshes include the LEDs and screen.
FACE, BACK, STICKS = (617374, 23954), (1444621, 14913), (34072 * 2, 3395 * 2)
REMOTE = (2381396 - 104571, 58888)
REMOTE_REST = (REMOTE[0] - FACE[0] - BACK[0] - STICKS[0], REMOTE[1] - FACE[1] - BACK[1] - STICKS[1])
REMOTE_BYTES = dict(blender=2820680, packed=808286, pictures=163918 + 109888 + 76758 + 144982)
# Sum of GROUP rows after removing logo objects. The remaining lettering is the model name.
DRONE_DETAILED = 6643545
DRONE = (DRONE_DETAILED, 99286)  # exported GLB, including the distant mesh
BODY_PARTS = 87     # out/body/11/log.txt: "BODY parts 88", less the one logo object that the public model does not have
ROUNDS = dict(body=15, arms=14, camera=16, remote=20)   # highest numbered folders in pad/out/body, arms, gimbal, remote on 26 Dec 2026
MATERIALS = 34      # pad/blender/mats.py, drone()

# Milliseconds of graphics work for one picture of the OLD simulator, High quality, airfield. pad/research/render.md section 3, measured with GPU
# timers on the Intel HD Graphics 630 at 1440 x 900 on 26 Dec 2026. Total 30.3. The upload is part of the remote's 7.5.
FRAME = [('The view itself', 17.8, 0), ('The remote', 7.5, 4.9), ('The camera picture on its phone', 3.4, 0), ('Shadows from the sun', 1.5, 0)]
# Pictures per second, same laptop, window and day: pad/research/render.md section 1, "Shipped" and "Prototype". Runs vary by about 20 percent.
SPEED = [('High', '33', '39'), ('Medium', '41', '45'), ('Low', '56', '60')]
SPEED_FINAL = None  # {'High': '..', 'Medium': '..', 'Low': '..'} from pad/rl/bench.py on the finished simulator, valley. Then the table gets a third column.

# The plan says to name the AI assistant's part "if the owner agrees". Nobody has recorded an answer, so this line is off.
AI_CREDIT = False
AI_LINE = ('Who did what', 'An AI assistant wrote the modelling scripts. The project\'s owner set the goals, looked at the pictures and decided what had to be better.')

OUTLINES = {   # millimetres, traced from our own renders by scratchpad/making-of/lab/outlines.py
    'new_side': 'M102.5 -26.8 101.5 -28.5 96.5 -30 90.5 -33.2 88.8 -33.8 76.2 -35.2 73.5 -36.5 68.8 -37.2 65 -37.2 56.8 -38.2 51.5 -38.2 49.5 -38.8 41 -38.8 35.8 -39.2 25.5 -38.8 18.5 -39 11.8 -37.2 0 -37.2 -4.8 -36.8 -21 -37 -29 -36 -49.8 -34.8 -52.2 -34.2 -55 -33 -60.2 -32.5 -64.2 -33.2 -73.2 -32.8 -81.2 -33.2 -86.2 -32.2 -89.2 -32.2 -91.8 -31.2 -93.8 -29 -94.8 -25.8 -95.2 -20.2 -97.5 -17 -99 -13.5 -102.2 -0.8 -102.8 3.8 -101.8 12.5 -103 14.2 -104.8 15 -110 15.5 -118 13.8 -124.8 14.5 -125.8 15.5 -126 18.5 -127.5 20 -151.8 25.5 -154.5 25.5 -156.2 23.5 -156 12 -154 9.2 -154 7.8 -155 6.8 -156.5 6.2 -158.5 4.2 -166.2 2.2 -174.2 1.2 -177 -1.5 -178.8 -2.2 -180.5 -2 -181.5 -0.5 -181.5 4.8 -181.2 5.5 -178.2 8 -178 10.2 -179.8 12.5 -180.2 15.5 -180.8 40.2 -179.5 43 -178.8 46.8 -177.2 48.2 -174 49 -166.5 49.2 -164.5 48.2 -163.2 43.8 -161.8 41.5 -157 38 -151.8 37 -150.8 36.2 -150 34.5 -147.8 33 -100 27.2 -97.2 27.8 -95 29.2 -92.8 32.2 -87.8 35.2 -85.5 35.8 -83.2 37 -79.2 37.5 -76 39 -65 39 -61.5 37.8 -57.2 38 -48.2 35.8 -23.8 35.8 -15 38 -12 38 -8.2 36.8 -1.8 35.8 2 37.2 11.8 37.2 15.2 38.5 18 38.5 26 37.5 37 35 38.2 33.8 38.5 30.5 40 29 56.2 28.8 59.2 27.2 60.8 27.2 62 28.2 62.8 30 63.2 35 66.2 39.8 64.2 66.2 65.5 68 67.2 68.5 70.8 68.5 72.5 67.8 73.8 65.8 82.2 38 83.5 36.8 85 36.2 91 36.2 92.8 35.8 98.5 32 99.8 30.5 100 0.8 98.8 -1 91.8 -2 90.5 -3.8 90.2 -5.2 89 -6.2 88 -6.2 84.5 -4.5 71.8 -4.2 70.5 -5.2 70.2 -7.2 71.8 -8.8 76 -10 79.8 -10.2 81.8 -11.5 86.5 -12.5 90.8 -14.2 98.2 -19 100.5 -21 102.2 -24.2Z',
    'new_top': 'M-171.5 -82 -173 -79.5 -173.8 -76.8 -173.8 -72.8 -173 -70.2 -173 -68 -171 -65.2 -168 -63.5 -161.5 -62.5 -156 -62.5 -151.2 -64.8 -142.5 -64.5 -140 -63.5 -137.2 -59.8 -134.2 -58.5 -131 -58.2 -129.2 -59.2 -126.8 -59 -92.2 -46.8 -44.5 -35.5 -42.5 -33.2 -42.2 -25 -41.2 -22.5 -39.8 -20.5 -39.2 -18.8 -38.2 -4.2 -32.2 45.8 -30.2 59 -30.5 61.2 -35.2 68.8 -36.8 70.2 -39.2 71.5 -120 154.8 -122.5 155.8 -129.8 155.8 -136.8 157.2 -139.8 159.8 -141.2 162.8 -140.5 165 -140.8 169 -140.2 171.2 -138.2 175.2 -134.8 178.5 -131.8 179.8 -128 180 -125.2 179.2 -122.5 177.8 -119.8 175 -117.8 171.2 -113.8 167.2 -112.8 164 -111.8 162.5 -42 93.5 -38 90.2 -35.8 90.5 -32.8 94.2 -22.5 100.2 -18 101.5 -3 102.5 11.8 102 20 101 22.8 100 32.5 94.2 35.5 90.5 37.8 90.2 42.5 94.2 111.5 162.5 112.5 164 113.5 167.2 117.5 171.2 119.5 175 122.2 177.8 126.5 179.8 131.5 179.8 134.5 178.5 137.8 175.5 139.8 172 140.5 169 140.2 165 141 162.8 139.5 159.8 136.5 157.2 129.5 155.8 122.2 155.8 119.8 154.8 39 71.5 35.5 69.2 30.8 62.2 30 60.5 36.5 9.2 36.5 6.5 38.5 -8.8 39 -18.5 39.5 -20.5 42 -24.8 42.2 -33.2 44.2 -35.5 92 -46.8 126.5 -59 129 -59.2 130.8 -58.2 133 -58.2 137 -59.8 139.8 -63.5 142.2 -64.5 151 -64.8 155.8 -62.5 163.2 -62.8 164.5 -63.2 166.8 -63.2 169.2 -64.2 172.5 -67.2 173.8 -75 173.2 -78 172 -81 168.8 -84.5 166.8 -85.8 163.5 -86.8 159.5 -86.8 157.2 -86.2 153.8 -84 150 -82.8 146.8 -78.5 143 -76.5 45 -42.8 42.2 -43 40.2 -45 39.5 -46.5 39.2 -76.2 38 -83 36.5 -85 35 -88.5 32.5 -91.8 27 -94.2 25 -96.8 22.8 -98.5 19.2 -100.2 11.8 -102.2 7 -102.8 -7.5 -102.8 -16.2 -101.2 -23 -98.5 -25 -97 -27 -94.2 -32 -92.2 -34 -90.5 -38.8 -81 -38.8 -78.5 -39.5 -75.2 -39.8 -46 -40.5 -44.5 -42.8 -42.8 -45 -42.8 -144.5 -77 -147.2 -78.8 -150.2 -82.8 -154 -84 -158.2 -86.5 -163.8 -86.8 -166.2 -86 -169 -84.5Z',
    'old_side': 'M128.5 -50.2 127.5 -51.2 124 -53 119.2 -53.8 115.8 -57.5 112.2 -58 107.8 -56 105.8 -54 101 -52.5 97.2 -50.5 91.8 -50.8 88.2 -51.5 81 -51.8 79.8 -52.2 69 -52.5 67.8 -53 47.2 -53.2 46 -53.8 -40.2 -53.8 -41.5 -53.2 -54.2 -53 -55.5 -52.5 -63.2 -52.2 -64.5 -51.8 -70.8 -51.5 -72 -51 -77 -50.8 -84 -49.5 -85.5 -49.8 -88.2 -51.2 -93.2 -51.5 -97 -50.8 -102.2 -48.5 -106.8 -48.8 -109 -47.2 -111 -46.8 -114.2 -43.8 -120.5 -41.5 -124.5 -39.5 -127.8 -36.8 -129.5 -36 -131.8 -35.8 -132.8 -34.8 -133.5 -31.2 -133.5 -7.5 -132.5 -5.2 -129.5 -3 -129.2 -0.8 -131 1 -134.5 1.5 -138.8 3 -140 4.2 -141.2 7.5 -141.5 20.2 -143.8 23.8 -143.8 27.5 -143.2 28.8 -142.8 36 -141.5 37.5 -139.2 38 -138 39 -137 43.5 -136.8 51.5 -136.2 52.8 -135.8 64.8 -135.2 66 -135 73.8 -136.2 76.2 -136.2 81.8 -135.8 83.8 -134.8 84.8 -133.8 85 -122.5 85 -120.5 84 -119.8 81.5 -118.2 79.5 -117.5 77.2 -116 55 -115.5 53.8 -115.2 45.8 -114.8 44.5 -114.8 40.5 -114.2 39.2 -112.8 38 -107.8 37.8 -105.8 36.8 -105.2 35.5 -105 29.2 -103.5 25.8 -76 9.2 -72 9 -70.8 9.5 -57 9.8 -52.8 12 -32.2 12 -30 12.8 -16 12.8 -13.8 12 -9.8 12 -6.5 13.2 -3 17 -1.2 17.8 1.2 17.8 3.2 17 6.5 13.2 9.8 12 18.2 12 20.8 11.2 24.5 11.8 27.2 11.2 31 11.8 35.8 11.2 37.8 11.8 38.8 11.5 41.5 9 48.5 8 58.2 5.8 69.5 2.5 73 2.5 76.5 3.5 84.8 4.2 86.5 6.2 86.5 15.5 85.2 17.2 83 18 81.8 19.8 81.8 33.2 83 35 85.2 35.8 86.5 37.5 86.5 51.8 87 53 89.5 54.2 100.5 54.2 102 54.8 103.2 56.2 104 81 101.8 84.5 102 88.5 103.2 89.8 106.5 90.8 122.5 90.8 125.2 90.2 126.5 88.5 126.2 85 123.5 82.8 123 81.5 124.2 54.5 125.5 51 127 49.8 129.8 49.2 131 47.8 132 38.2 131 24 130.2 22.2 130.2 19 130.8 17.2 130.2 12.2 126.5 7.2 126.8 -7.2 127.2 -9.2 128.5 -11 131.8 -12 133 -13.8 133 -15.8 131.5 -18.8 132.5 -30.8 130.2 -35.5 129.8 -47.2Z',
    'old_top': 'M-167.8 -124.2 -170.2 -120 -171.5 -116.5 -171.5 -108.2 -170 -104.2 -168 -100.8 -164.2 -97 -162 -95.5 -155.5 -93.2 -149.5 -93.2 -144.2 -94.8 -140.8 -96.8 -136.5 -96.2 -123.2 -90 -96.2 -78.5 -91 -75.8 -57.8 -61.5 -55 -59.2 -51.8 -55.2 -51.8 -47 -51.2 -45.8 -51.2 -15.5 -51.8 -14.2 -51.2 52.5 -53 55.8 -53 58.8 -54 62 -55.2 63.5 -120 105.8 -121.2 106.2 -123.8 106.2 -130.2 104.2 -133.8 104.2 -139.8 105.8 -143.2 107.8 -147.2 111.5 -149.5 114.8 -151.2 120.8 -151.2 126.8 -150.5 130 -149.5 132.5 -147.2 135.8 -144 139 -139.8 141.5 -134.2 143 -130.2 143 -126.8 142.2 -120.8 139.5 -117.2 136.2 -115.2 133.2 -113 127.8 -113 125 -112.2 122.5 -110.8 120.8 -51 85.5 -49 85.8 -47.8 87.5 -47.2 91 -47.8 92.8 -47.2 96 -47.8 99.5 -47 101.2 -46.8 104.2 -44.5 107.5 -42.2 113.2 -40.2 115.2 -37 117 -35 120 -35 121.8 -36.8 123.5 -37.5 125 -37.5 130.5 -37.2 131.2 -35.2 132.8 33.8 133 35.5 132.5 37 130.5 37 124.8 34.8 121.5 34.8 119.8 36.5 117 39 115.8 41.8 113.5 43.5 108.5 46.2 104.2 46.5 101.2 47.2 99.5 46.8 96.2 47.2 94.5 46.8 91.2 47.2 87.5 48.5 85.8 50.5 85.5 110.8 121 112.2 123 112.5 127.2 115 133.5 120.5 139.5 122.5 140.8 126.2 142.2 129.8 143 136 142.5 141 140.8 145.2 137.5 147.2 135.2 149.2 132 150.5 128.5 150.8 120.2 149 114.8 146.8 111.5 142.8 107.8 139.2 105.8 133.2 104.2 130.2 104.2 123.2 106.2 120.8 106.2 119.5 105.8 80.5 80 78.8 79.2 54.8 63.5 53 61.8 52.5 60.8 52.5 55 50.8 51.8 50.8 38 51.2 36.8 51.2 -29 50.8 -30.2 50.8 -45.5 51.2 -46.8 51.2 -55.2 51.8 -56.2 56.5 -61 122.8 -90 136 -96.2 140.2 -96.8 144.5 -94.5 148.8 -93.2 155 -93.2 161.5 -95.5 163.8 -97 168 -101.5 170.2 -106 171 -108.2 171.2 -111.2 171 -116.5 169.8 -120 167.2 -124.2 163.5 -128 156 -132 146.5 -131.8 139.5 -127.5 136.8 -124.8 134.2 -120.5 133 -116 131.2 -113.8 51.5 -84 49 -84.2 47.8 -86 47.8 -90.2 47.2 -92.8 49.5 -98 50 -105.2 49.5 -106.5 49.5 -108.5 46.8 -115 43.5 -119.2 40.5 -122 38.2 -122.8 32.2 -122.8 31.2 -123.2 28 -127 25 -129.2 22 -130.8 17.5 -132 2.5 -132.2 1.2 -132.8 -1.8 -132.8 -3 -132.2 -18 -132 -22.5 -130.8 -25.5 -129.2 -28.5 -127 -31.2 -123.8 -32.8 -122.8 -38.8 -122.8 -41.8 -121.5 -47.2 -115 -50 -108.5 -50.5 -101.5 -50 -100.2 -50 -98 -47.8 -92.8 -48.2 -90.2 -48.2 -86 -50 -84 -53.8 -84.5 -131.2 -113.5 -133 -115 -134.8 -120.5 -137.2 -124.8 -140 -127.5 -147 -131.8 -157.5 -131.8 -164 -128Z',
}

ROTOR = 119.2       # mm, out/arms/11/anchors_arms.json blade_radius
SPOTS_NEW, SPOTS_OLD = [(162.8, 74.8), (129.8, -167.7)], [(152, 112), (132, -124)]


def ready(*names): return all(media.has(n, media.SHOTS[n].widths[0]) for n in names)
def shipped(what): return sorted((DOCS / 'app/files').glob(f'{what}.*.m3d'))
def mb(n): return f'{n / 1e6:.2f} MB'
def n(x): return f'{x:,}'


ARROWS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m8 6-6 6 6 6M16 6l6 6-6 6"/></svg>'


def compare(a, b, left, right, label, caption='', first=False, sizes='(min-width: 1500px) 1360px, 92vw'):
    """Two pictures from the same camera with a line to drag. Without a script it shows half of each."""
    s = media.SHOTS[a]; most = '' if s.w >= 1360 else f';--most:{s.w}px'
    return (f'<figure><div class="cmp" style="--shape:{s.w / s.h:.2f}{most}">{media.picture(b, sizes, first=first)}{media.picture(a, sizes, cls="over", first=first)}'
            f'<input type="range" min="0" max="100" value="50" aria-label="{esc(label)}"><span class="grip" aria-hidden="true">{ARROWS}</span><b class="l">{left}</b><b class="r">{right}</b></div>'
            f'{f"<figcaption>{caption}</figcaption>" if caption else ""}</figure>')


SLIDE = """<script>for(const c of document.querySelectorAll('.cmp')){const r=c.querySelector('input'),set=v=>{r.value=v=Math.max(0,Math.min(100,v));c.style.setProperty('--at',v+'%')},
at=e=>{const b=c.getBoundingClientRect();set((e.clientX-b.left)/b.width*100)};r.addEventListener('input',()=>set(+r.value));
c.addEventListener('pointerdown',e=>{if(!e.button){c.setPointerCapture(e.pointerId);if(e.pointerType=='mouse')at(e)}});c.addEventListener('pointermove',e=>{if(c.hasPointerCapture(e.pointerId))at(e)});c.addEventListener('click',e=>{if(e.detail)at(e)})}</script>"""


def part(ident, title, text, below='', cls=''):
    return f'<section class="chapter{" " + cls if cls else ""}" aria-labelledby="{ident}"><div class="wrap"><div class="tell"><h2 id="{ident}">{title}</h2><div>{text}</div></div>{below}</div></section>'


def drawings():
    top = lambda k, spots, r: (f'<svg viewBox="-292 -252 584 556" aria-hidden="true">' + ''.join(f'<circle class="ring" cx="{s * x}" cy="{-y}" r="{r}"/>' for x, y in spots for s in (1, -1))
                               + f'<path class="ship" d="{OUTLINES[k]}"/><path class="mid" d="M-20 0H20M0-20V20"/></svg>')
    side = lambda shape: f'<svg viewBox="-200 -66 400 162" aria-hidden="true">{shape}<path class="floor" d="M-200 90.6H200"/></svg>'
    old = f'<div class="was"><p>Old</p>{top("old_top", SPOTS_OLD, 121)}{side(f"<path class={chr(34)}ship{chr(34)} d={chr(34)}{OUTLINES['old_side']}{chr(34)}/>")}</div>'
    new = f'<div><p>New</p>{top("new_top", SPOTS_NEW, ROTOR)}{side(f"<g transform={chr(34)}translate(0 27.8)rotate(-4.63){chr(34)}><path class={chr(34)}ship{chr(34)} d={chr(34)}{OUTLINES['new_side']}{chr(34)}/></g>")}</div>'
    return ('<div class="shapes"><figure class="profiles" role="img" aria-label="Outlines of the old and the new drone from above and from the side, at the same scale. The old one is longer, stands higher and has shorter rear arms.">'
            + old + new + '</figure>' + f'<div>{table(("", "Old", "New"), STANCE, "Both are drawn at the same scale from our own models. The cross marks the middle of the body, the circles show the reach of the propellers.", label="Old and new drone compared")}</div></div>')


def areas(big, small):
    a, b = 300, 300 * (small / big) ** .5
    return (f'<div class="areas"><svg viewBox="0 0 300 300" width="300" height="300" aria-hidden="true"><path class="ring" d="M.5.5H299.5V299.5H.5Z"/><path class="ship" d="M0 {a - b:.1f}H{b:.1f}V300H0Z"/></svg>'
            f'<dl><div><dt>Triangles in the detailed model</dt><dd>{n(big)}</dd></div><div><dt>Triangles in the game</dt><dd>{n(small)}</dd></div></dl></div>')


PARTS = [('Sticks', (.735, .075), 'Each one leans up to 27 degrees from a point inside the shell.'),   # anchors: travel_deg 27
         ('Buttons', (.742, .262), 'They sink 0.6 mm when you press them.'),                            # anchors: press_mm .6
         ('Mode switch', (.575, .228), 'It slides 2.2 mm each way, between Cine, Normal and Sport.'),   # anchors: throw_x 2.2
         ('Front shell', (.80, .52), 'The words are part of the model, so they stay sharp up close.'),  # GLB: the legend is geometry on "face"
         ('Phone', (.07, .33), 'Its screen shows what the drone\'s camera sees.'),
         ('Cable', (.80, .30), 'It runs from the remote to the phone, as on the real one.'),
         ('Camera dial', (.12, .74), 'It turns, and the camera tilts.'),
         ('Back shell and phone clamp', (.80, .80), 'With the charging socket and two slots for storing the sticks.')]


def body(p):
    both = ready('made-before-front', 'made-after-front'); drone = ready('made-drone-finished', 'made-drone-wire'); sizes = '(min-width: 1500px) 1360px, 92vw'
    waiting = [k for k, s in media.SHOTS.items() if k.startswith('made-') and s.widths and not ready(k)]
    if waiting: print('how-it-was-made: still without a picture: ' + ', '.join(waiting))
    for f in shipped('remote'):
        if f.stat().st_size != REMOTE_BYTES['packed']: print(f'how-it-was-made: {f.name} has {f.stat().st_size} bytes, the page says {REMOTE_BYTES["packed"]}. Update REMOTE and REMOTE_BYTES')
    if shipped('drone') and not DRONE: print('how-it-was-made: the drone has shipped. Fill in DRONE')

    top = (compare('made-before-front', 'made-after-front', 'Old', 'New', 'Share of the picture that shows the old drone, in percent', 'The same place, the same time of day and the same camera, in the old and in the new simulator. Drag the line.', True) if both else
           compare('made-remote-old', 'made-remote-finished', 'Old', 'New', 'Share of the picture that shows the old remote, in percent', 'The old and the new remote from one camera, under one light. Drag the line.', True, '(min-width: 1500px) 760px, (min-width: 1000px) 54vw, 92vw'))
    words = intro('How we built our 3D Mavic 3 and its remote',
                 'We took the sizes DJI publishes, modelled every part in full detail, and then cut the models down until a web browser could draw them. Every picture here is our own, and every number comes from our logs or from DJI\'s published specifications.',
                 button('Fly it now', app(fly='coach')))
    out = [f'{words}<div class="wrap">{top}</div>' if both else f'<div class="wrap opening">{words}<div>{top}</div></div>',
           flight_bar(p, [('wrong', 'Why'), ('measure', 'Measuring'), ('shape', 'Shaping'), ('wire', 'Wireframe'), ('apart', 'Parts'), ('smaller', 'Making it light'), ('speed', 'Speed')], 'How it was made')]

    out.append(part('wrong', 'What was wrong with the first ones',
        f"""<p>The first drone was put together from simple shapes in code. The flying was fine, the shape was not. The motors sat too far forward, so the rear arms never swept back the way they should. The body was a long, smooth egg on four tall table legs.</p>
<p>The first remote had the right buttons in the wrong places. We moved the sticks {STICKS_MOVED} mm up into the top corners, put the main buttons in one row below them, made them black, and laid the phone flat. That matters in a trainer: your thumbs learn where things are.</p>""",
        drawings() + (compare('made-drone-old', 'made-drone-finished', 'Old', 'New', 'Share of the picture that shows the old drone, in percent', 'The old and new models from a similar angle under studio light.') if ready('made-drone-finished') and both else '')))

    out.append(part('measure', 'Measuring',
        f"""<p>DJI publishes four overall sizes for the unfolded Mavic 3. They became our frame, and the finished parts had to match it.</p>
<p>We found no published number for the width of a seam or the curve of the nose. We estimated those details from drawings and photographs.</p>
{table(('Size', 'Published', 'Our model'), [(a, f'{b:.1f} mm', f'{c:.1f} mm') for a, b, c in SIZES], f'Without propellers. Published: <a href="{DJI_SPECS}" rel="noopener">DJI, Mavic 3 specifications</a>, last checked <time datetime="{UPDATED}">26 December 2026</time>. Ours: read off straight-on renders of the finished parts. DJI calls 347.5 mm the length, but it is the distance across the front motors.', label='Published sizes and our model').replace('<div class="table"', '<div class="table" style="margin-top:28px"', 1)}"""))

    steps = [('made-step-1', 'The first test. One block under studio light, to find the right greys.'),
             ('made-step-2', 'The body shells. The round holes are waiting for sensors, the slot on top for the air intake.'),
             ('made-step-3', f'The shell at the eleventh pass, built from {BODY_PARTS} parts including vents and glass.'),
             ('made-step-4', 'A status light: small lamps behind a smoked window.'),
             ('made-step-5', 'A corner of the camera. The seam is a real gap between two shells, and the plastic has a grain.')]
    out.append(part('shape', 'From a block to a body',
        f"""<p>Nothing was drawn with a mouse. Each part is described by a Python script, and Blender builds it. The large shells start as a rule that says how far any point in space is from the surface. The computer then wraps a mesh around that rule.</p>
<p>It sounds roundabout, but it makes changes cheap. We could soften one edge, cut a slot or widen a seam, run the script again, and compare. The body took {ROUNDS['body']} rounds, the arms {ROUNDS['arms']}, the camera {ROUNDS['camera']} and the remote {ROUNDS['remote']}.</p>""",
        '<ol class="stages">' + ''.join(f'<li>{media.picture(k, "(min-width: 1500px) 670px, (min-width: 821px) 45vw, 92vw" if i > 2 else "(min-width: 1500px) 442px, (min-width: 821px) 30vw, 92vw")}<p>{t}</p></li>' for i, (k, t) in enumerate(steps)) + '</ol>'))

    which = 'drone' if drone else 'remote'
    count = (DRONE or (0, 0))[1] if drone else REMOTE[1]
    more = compare('made-remote-wire', 'made-remote-finished', 'Wireframe', 'Finished', 'Share of the picture that shows the wireframe of the remote, in percent', 'The remote. The flat face needs only a few large triangles. The round edges and the sticks need many small ones.') if drone else ''
    out.append(part('wire', 'Under the surface',
        f"""<p>This is the model the simulator loads. The export stores {n(count)} triangles across the model’s levels of detail. The colours, the shine and the soft shadows lie on top like a wrapper.</p>
<p>Where a surface is flat, a few large triangles are enough. Where it curves, there are many small ones, because that is where your eye would notice a corner.</p>""",
        compare(f'made-{which}-wire', f'made-{which}-finished', 'Wireframe', 'Finished', f'Share of the picture that shows the wireframe of the {which}, in percent', f'The {which} from one camera: its triangles on the left, the finished surface on the right.') + more, 'dark'))

    out.append(part('light', 'Materials and light',
        f"""<p>Light falls differently on each grey surface. We mixed {MATERIALS} materials for the drone, each with its own colour, shine and grain. Look at the darker tail, the bare metal under the belly and the coated glass.</p>
<p>The soft darkness in corners is worked out once in Blender and stored in the surface pictures, so your computer does not have to. The world got the same care. The old grass was too blue and the old sun too weak to give anything a clear shadow side. The sky now lights the scene and changes colour with the time of day.</p>""",
        (compare('made-drone-clay', 'made-drone-finished', 'Plain grey', 'Finished', 'Share of the picture that shows the plain grey drone, in percent', 'The same model without its surface pictures and with them.') if ready('made-drone-clay', 'made-drone-finished') else '')
        + compare('made-light-before', 'made-light-after', 'Old', 'New', 'Share of the picture that shows the old light, in percent', 'The same view across the airfield before and after the lighting and terrain changes.')
        + f'''<div class="macro-pair"><figure>{media.picture("made-optics","(min-width: 1500px) 670px, (min-width: 821px) 45vw, 92vw")}<figcaption>In this Blender close-up, light catches the lens coatings. We kept the tiny letters on the housing as separate shapes so they stay legible as the camera tilts.</figcaption></figure>
        <figure>{media.picture("made-rotor","(min-width: 1500px) 670px, (min-width: 821px) 45vw, 92vw")}<figcaption>The two screws sit at the blade roots. In the simulator the propeller spins around the tilted motor shaft, while the landing leg stays fixed to the arm.</figcaption></figure></div>'''))

    marks = ''.join(f'<span style="left:{x * 100:.1f}%;top:{y * 100:.1f}%" aria-hidden="true">{i}</span>' for i, (_, (x, y), _) in enumerate(PARTS, 1))
    out.append(part('apart', 'Pulled apart',
        '<p>Every control of the real remote is a separate piece here, so it can move in the simulator too. The coach in lesson 1 points at each one, and you try it.</p>' + practise((1, 'Try every control in lesson 1')),
        f'<div class="apart"><figure>{media.picture("made-remote-apart", "(min-width: 1500px) 770px, (min-width: 821px) 53vw, 92vw")}{marks}</figure><ol>' + ''.join(f'<li><strong>{a}.</strong> {t}</li>' for a, _, t in PARTS) + '</ol></div>'
        + (f'<figure>{media.picture("made-drone-apart", sizes)}<figcaption>The drone with its arms, rotors, camera and gimbal separated.</figcaption></figure>' if ready('made-drone-apart') else '')))

    out.append(part('smaller', 'From 2.28 million triangles to 58,888',
        f"""<p>The detailed remote is far too heavy to send to a browser. So we built a light copy and let Blender write the colour, the shine and the soft shadows of the detailed one into four pictures, which are wrapped around the light one.</p>
<p>Blender's GLB export of the light remote is {mb(REMOTE_BYTES['blender'])}. Our own format stores only the differences from one point to the next and brings it down to {mb(REMOTE_BYTES['packed'])}. The four pictures add {mb(REMOTE_BYTES['pictures'])}.{f" The detailed drone has {DRONE[0]/1e6:.1f} million triangles. The export uses {n(DRONE[1])} across both levels of detail and reuses the arms and rotors." if DRONE else f" The detailed drone is heavier still. Its body, arms and camera add up to {DRONE_DETAILED / 1e6:.1f} million triangles."}</p>""",
        f'<div class="versus">{areas(*REMOTE)}<div>{table(("Part of the remote", "Detailed", "In the game"), [("Front shell", *map(n, FACE)), ("Back shell and clamp", *map(n, BACK)), ("Two sticks", *map(n, STICKS)), ("Everything else", *map(n, REMOTE_REST))], label="Triangles in each part of the remote")}</div></div>'
        + compare('made-detail-high', 'made-detail-low', 'Detailed', 'In the game', 'Share of the picture that shows the detailed remote, in percent', 'Two renders in Blender: the detailed remote on the left, the light one on the right. The small lights show the difference: they are no longer quite round.')))

    most = max(v for _, v, _ in FRAME)
    bars = ('<table class="bars"><thead><tr><th scope="col">Drawing one picture</th><th scope="col"><span class="sr">Share</span></th><th scope="col">Time</th></tr></thead><tbody>'
            + ''.join(f'<tr><th scope="row">{a}</th><td><i aria-hidden="true">{f"<u style={chr(34)}width:{(v - w) / most * 100:.1f}%{chr(34)}></u><u style={chr(34)}width:{w / most * 100:.1f}%{chr(34)}></u>" if w else f"<u style={chr(34)}width:{v / most * 100:.1f}%{chr(34)}></u>"}</i></td><td class="num">{v} ms</td></tr>' for a, v, w in FRAME) + '</tbody></table>')
    head, lines = ('Quality', 'Old simulator', 'New renderer, test build'), SPEED
    if SPEED_FINAL: head, lines = (*head, 'Finished'), [(*r, SPEED_FINAL[r[0]]) for r in SPEED]
    out.append(part('speed', 'Running on a weak laptop',
        """<p>We test on a laptop with Intel HD Graphics 630, the graphics part built into its processor. A smooth 60 pictures a second leaves 16.7 milliseconds for each one. The old simulator needed about 30.</p>
<p>The surprise was the phone on the remote. Copying its small screen to the graphics chip took 4.9 ms, more than drawing the whole remote. One setting, changed in one line, gave that time back.</p>""",
        f'<div class="pair"><div>{bars}<p class="aside">The old simulator at High quality over the airfield. The dark end of the second bar is the phone screen being copied.</p></div>'
        f'<div>{table(head, lines, "Pictures per second over the airfield in a 1440 by 900 window, measured on 26 December 2026 before the new models went in. The laptop was warm and busy, and runs differ by about 20 percent, so read the direction and not the last digit.", label="Pictures per second")}</div></div>'))

    if ready('made-final'): out.append(f'<section class="chapter dark"><div class="wrap"><figure style="margin:0">{media.picture("made-final", sizes)}<figcaption>The finished drone and remote.</figcaption></figure></div></section>')

    kit = [('Blender 4.5.18 LTS', 'builds, renders and bakes the models, driven by Python scripts on Google Colab with an NVIDIA L4 graphics card.'),   # out/*/log.txt; pad/blender/COLAB.md
           ('Three.js r160', 'draws everything in the browser. MIT licence.'),                                                             # src/vendor/three.module.min.js
           ('Poly Haven', 'photographs of three skies, asphalt, gravel and pebbles. Public domain (CC0).'),                                # site/photography.md
           ('MakeHuman', 'the starting point for the people in the city and the pilot. Public domain (CC0) parts.'),                       # pad/game/people/blender/setup1.sh, setup2.sh
           ('An image generator', 'the mountains, the trees and the grass began as pictures from ChatGPT, which we then corrected. The site itself shows no generated photographs.'),   # site/photography.md
           ('Manrope', 'the typeface. SIL Open Font License.')] + ([AI_LINE] if AI_CREDIT else [])                                        # docs/assets/fonts/manrope.LICENSE
    out.append(part('tools', 'Tools and credits',
        f"""<p>{NAME} is an unofficial student project. It is not made, sponsored or approved by DJI. We left the maker's logos off both models on purpose.</p>
<p>The code, the scenery and the models the simulator loads are on <a href="{REPO}" rel="noopener">GitHub</a>. If you spot something that is wrong on the drone or the remote, tell us there.</p>""",
        '<ul class="kit" style="margin-top:40px">' + ''.join(f'<li><strong>{a}:</strong> {t}</li>' for a, t in kit) + '</ul>'))
    near = [pages.PAGES[s] for s in ('controls/', 'features/', 'lessons/') if s in pages.PAGES]
    out.append(f'<section class="wrap after" aria-labelledby="next"><h2 id="next">Now fly it</h2>{rows([(q.slug, esc(q.crumb or q.title), esc(q.teaser)) for q in near])}</section>{SLIDE}')
    return '\n'.join(out)


TITLE = 'How We Built a 3D Mavic 3 for a Browser Simulator'


@page('how-it-was-made/', TITLE,
      'How a student project rebuilt its 3D Mavic 3 and RC-N1 remote: measuring, modelling, and cutting 2.28 million triangles to 58,888.',
      crumb='How it was made', group='project', order=55, updated=UPDATED, image='made-share', theme='made',
      teaser='How the 3D drone and remote were measured, modelled and made light enough for a browser.',
      head=lambda p: f'<style>{squeeze((HERE / "styles/made.css").read_text(encoding="utf-8"))}</style>\n',
      schema=lambda p: [article_ld(p, 'How we built our 3D Mavic 3 and its remote', UPDATED)])
def how_it_was_made(p): return body(p)
