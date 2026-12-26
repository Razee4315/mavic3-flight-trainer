# Animated flight-path diagrams, one per lesson. The simulator (injected by build.py) and the
# website (pages.py) both draw from here, so a lesson always looks the same in both places.
# Each is a small SVG: a dashed route, a trace that draws itself, and a drone that flies it.
# Colours come from CSS: --mv-line, --mv-hot, --mv-cool.

TOP = ('<path class="mv-b" d="M-4.6-4.6 4.6 4.6M-4.6 4.6 4.6-4.6"/><circle class="mv-r" cx="-5" cy="-5" r="3"/><circle class="mv-r" cx="5" cy="-5" r="3"/>'
       '<circle class="mv-r" cx="-5" cy="5" r="3"/><circle class="mv-r" cx="5" cy="5" r="3"/><path class="mv-n" d="m0-13 4 6.6h-8z"/>')
SIDE = '<path class="mv-b" d="M-8 0H8M-8 0v-3M8 0v-3"/><path class="mv-r" d="M-12.5-3.4h9M3.5-3.4h9"/><path class="mv-n" d="M-2.4 1.4h4.8v2.8h-4.8z"/>'
GROUND = '<path class="mv-g" d="M14 82h132"/>'


def pad(x, y=82, side=True):
    return f'<path class="mv-p" d="M{x - 9} {y}h18"/>' if side else f'<circle class="mv-p" cx="{x}" cy="{y}" r="6.5"/>'


def flight(path, dur, glyph=TOP, turn='0', times=None, points=None, face=0):
    """A dashed route, its self-drawing trace and a drone moving along it in step."""
    key = f' keyTimes="{times}" keyPoints="{points}" calcMode="linear"' if times else ' calcMode="linear"'
    dash = ';'.join(f'{1 - float(p):g}' for p in points.split(';')) if points else '1;0'
    ktimes = f' keyTimes="{times}"' if times else ''
    return (f'<path class="mv-l" d="{path}"/><path class="mv-t" pathLength="1" d="{path}"><animate attributeName="stroke-dashoffset" values="{dash}"{ktimes} dur="{dur}s" repeatCount="indefinite"/></path>'
            f'<g class="mv-d"><g transform="rotate({face})">{glyph}</g><animateMotion dur="{dur}s" repeatCount="indefinite" rotate="{turn}" path="{path}"{key}/></g>')


def gate(x, y, across=True):
    return f'<path class="mv-c" d="M{x - 7} {y}h14"/>' if across else f'<path class="mv-c" d="M{x} {y - 7}v14"/>'


def cones(*spots):
    return ''.join(f'<circle class="mv-c" cx="{x}" cy="{y}" r="8"/>' for x, y in spots)


def stick(x, path, dur, begin):
    return (f'<circle class="mv-l" cx="{x}" cy="48" r="25" style="stroke-dasharray:none"/><path class="mv-g" d="M{x - 25} 48h50M{x} 23v50"/>'
            f'<g transform="translate({x} 48)"><circle class="mv-k" r="8"><animateMotion dur="{dur}s" begin="{begin}s" repeatCount="indefinite" path="{path}"/></circle></g>')


SQUARE = 'M80 80 52 72V26H108V72H52'
EIGHT = 'M80 48C96 14 138 14 138 48S96 82 80 48 22 14 22 48 64 82 80 48Z'
WIND = ''.join(f'<path class="mv-w" d="M{x} {y}h26" style="animation-delay:{-d}s"/>' for x, y, d in ((8, 20, 0), (44, 34, .7), (4, 58, 1.2), (40, 78, .3), (100, 14, 1.6), (112, 70, .9)))

DRAWINGS = {
    'remote': stick(50, 'M0 0V-14V14V0H-14H14H0', 5, 0) + stick(110, 'M0 0V-14V14V0H-14H14H0', 5, -2.5),
    'hover': GROUND + pad(80) + '<path class="mv-c" d="M62 22h36M62 46h36"/>' + flight('M80 76V34', 6, SIDE, times='0;.28;.62;.92;1', points='0;1;1;0;0'),
    'yaw': (GROUND + pad(80) + '<path class="mv-l" d="M80 78V44"/><path class="mv-c" d="M56 34a24 24 0 0 1 48 0M56 34a24 24 0 0 0 48 0"/>'
            f'<g transform="translate(80 34)"><g class="mv-d">{TOP}<animateTransform attributeName="transform" type="rotate" values="0;360;360;0;0" keyTimes="0;.42;.5;.92;1" dur="7s" repeatCount="indefinite"/></g></g>'),
    'box1': pad(80, 80, False) + gate(80, 30) + gate(48, 30, False) + gate(116, 30, False) + gate(116, 58) + flight('M80 80V30H40H116V66H80', 8),
    'box2': pad(80, 84, False) + cones((52, 72), (52, 26), (108, 26), (108, 72)) + flight(SQUARE, 8),
    'box3': pad(80, 84, False) + cones((52, 72), (52, 26), (108, 26), (108, 72)) + flight(SQUARE, 8, turn='auto', face=90),
    'nosein': '<circle class="mv-u" cx="80" cy="86" r="4"/><path class="mv-g" d="M80 80v-8"/>' + cones((40, 40), (120, 40)) + flight('M80 40H40H120H80V62V18V40', 9, face=180),
    'orbit': ('<circle class="mv-l" cx="80" cy="48" r="34"/><path class="mv-h" d="M71 39h18v18H71z"/><path class="mv-g" d="m71 39 18 18M89 39 71 57"/>'
              f'<g><g transform="translate(80 14) rotate(180)" class="mv-d">{TOP}</g><path class="mv-v" d="m80 24-9 14h18z"/><animateTransform attributeName="transform" type="rotate" from="360 80 48" to="0 80 48" dur="8s" repeatCount="indefinite"/></g>'),
    'eight': gate(80, 48, False) + gate(138, 48) + gate(22, 48) + flight(EIGHT, 7, turn='auto', face=90),
    'roof': GROUND + pad(30) + '<path class="mv-h" d="M92 50h44v32H92z"/><path class="mv-g" d="M100 58h8M116 58h8M100 68h8M116 68h8"/>' + pad(114, 50) + flight('M30 76V24H114V44', 8, SIDE, times='0;.62;.8;1', points='0;1;1;1'),
    'atti': WIND + '<circle class="mv-c" cx="80" cy="48" r="26"/>' + flight('M80 48C96 44 98 58 86 58S66 60 68 48 72 36 82 40 90 50 80 48', 6),
    'rth': GROUND + pad(32) + '<path class="mv-h" d="m92 82 9-26 9 26z"/>' + flight('M134 62V22H32V76', 7, SIDE, times='0;.9;1', points='0;1;1'),
    'cine': (GROUND + '<path class="mv-h" d="M116 22h20v60h-20z"/><path class="mv-g" d="M121 30h10M121 40h10M121 50h10M121 60h10"/>'
             f'<g transform="translate(36 40)"><g class="mv-d">{SIDE}</g><path class="mv-v" d="M4 4 76-22V26z"><animateTransform attributeName="transform" type="rotate" values="14;-4;14" keyTimes="0;.5;1" calcMode="spline" keySplines=".4 0 .2 1;.4 0 .2 1" dur="6s" repeatCount="indefinite"/></path></g>'),
    'street': (''.join(f'<path class="mv-h" d="M{x} {y}h34v22h-34z"/>' for x in (18, 108) for y in (8, 37, 66)) + '<path class="mv-g" d="M80 6v84" style="stroke-dasharray:5 6"/>' + gate(80, 66) + gate(80, 42) + gate(80, 18)
               + flight('M80 88V10', 5, times='0;.8;1', points='0;1;1')),
    'follow': ('<path class="mv-g" d="M10 62h140M10 86h140"/><path class="mv-g" d="M14 74h132" style="stroke-dasharray:7 7"/>'
               '<g><path class="mv-p" style="fill:var(--mv-hot);stroke:none" d="M-9-4h18v8h-18z"/><animateMotion dur="6s" repeatCount="indefinite" path="M46 69C70 69 80 79 104 79H142" keyTimes="0;1" keyPoints="0;1" calcMode="linear"/></g>'
               + flight('M14 40C40 40 52 46 76 46H112', 6, turn='auto', face=90)),
    'inspect': (GROUND + '<path class="mv-h" d="M104 12h40v70h-40z"/><path class="mv-g" d="M112 22h8M128 22h8M112 36h8M128 36h8M112 50h8M128 50h8M112 64h8M128 64h8"/>' + ''.join(f'<path class="mv-c" d="M50 {y}h14"/>' for y in (66, 44, 22))
                + '<g><path class="mv-v" d="M66 0 104-9V9z"/><animateMotion dur="8s" repeatCount="indefinite" path="M0 72V22" keyTimes="0;.12;.3;.45;.62;.8;1" keyPoints="0;.12;.12;.56;.56;1;1" calcMode="linear"/></g>'
                + flight('M57 72V22', 8, SIDE, times='0;.12;.3;.45;.62;.8;1', points='0;.12;.12;.56;.56;1;1')),
    'race': gate(38, 60, False) + gate(80, 22) + gate(126, 40) + gate(96, 74, False) + flight('M22 74C22 40 52 60 60 38S92 6 110 22 140 60 112 72 50 88 22 74Z', 5, turn='auto', face=90),
}


def svg(name):
    return f'<svg class="mv" viewBox="0 0 160 96" fill="none" aria-hidden="true">{DRAWINGS[name]}</svg>'


CSS = '''.mv{display:block;width:100%;height:auto;--mv-line:rgba(255,255,255,.34);--mv-hot:#ff7a1a;--mv-cool:#46c8ff;stroke-linecap:round;stroke-linejoin:round}
.mv-l{stroke:var(--mv-line);stroke-width:1.3;stroke-dasharray:3 4}.mv-t{stroke:var(--mv-hot);stroke-width:2;stroke-dasharray:1 1;stroke-dashoffset:1;opacity:.9}
.mv-b{stroke:#fff;stroke-width:2}.mv-r{stroke:#fff;stroke-width:1.4}circle.mv-r{fill:rgba(255,255,255,.16)}.mv-n,.mv-k{fill:var(--mv-hot)}
.mv-g{stroke:rgba(255,255,255,.2);stroke-width:1.2}.mv-p{stroke:var(--mv-hot);stroke-width:2.6}.mv-c{stroke:var(--mv-cool);stroke-width:1.6;opacity:.75}
.mv-h{stroke:rgba(255,255,255,.42);stroke-width:1.4;fill:rgba(255,255,255,.07)}.mv-v{fill:var(--mv-hot);opacity:.22}.mv-u{fill:var(--mv-cool)}
.mv-w{stroke:rgba(255,255,255,.45);stroke-width:1.4;stroke-dasharray:26 60;animation:mvw 2s linear infinite}@keyframes mvw{from{stroke-dashoffset:26}to{stroke-dashoffset:-60}}
'''
