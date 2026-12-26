# Line drawings of the inner pages, made from numbers so that they are to scale and can be read at any size.
# All colours come from the page (site/styles/pages.css, "drawings").
import math
import media


def esc(s): return s.replace('&', '&amp;').replace('"', '&quot;')


# ---------------------------------------------------------------- the two sticks
STICK = {'up': (0, -1), 'down': (0, 1), 'left': (-1, 0), 'right': (1, 0), 'in-right': (.72, .72), 'in-left': (-.72, .72)}   # in-*: down and inward


def _well(x, moves):
    arrows = ''
    for m in moves:
        dx, dy = STICK[m]; a, b, h = 9, 21, 5
        ex, ey = x + dx * b, 30 + dy * b; px, py = -dy, dx
        n = math.hypot(dx, dy); dx, dy = dx / n, dy / n
        arrows += f'<path d="M{x + dx * a:.1f} {30 + dy * a:.1f}L{ex:.1f} {ey:.1f}M{ex - dx * h + px * h * .8:.1f} {ey - dy * h + py * h * .8:.1f}L{ex:.1f} {ey:.1f} {ex - dx * h - px * h * .8:.1f} {ey - dy * h - py * h * .8:.1f}"/>'
    return f'<g{"" if moves else " class=idle"}><circle cx="{x}" cy="30" r="28"/><circle class="knob" cx="{x}" cy="30" r="5.5"/>{arrows}</g>'


def sticks(left=(), right=(), label=''):
    """Both thumbs of one manoeuvre. Pass directions: sticks(['up'], ['left', 'right'], 'Left stick up, right stick sideways')."""
    return f'<svg class="thumbs" viewBox="0 0 132 60" {f"role=img aria-label={chr(34)}{esc(label)}{chr(34)}" if label else "aria-hidden=true"}>{_well(30, left)}{_well(102, right)}</svg>'


# ---------------------------------------------------------------- what the sensors reach, seen from above
def sector(r, middle, half=45):
    a, b = (math.radians(middle + s * half) for s in (-1, 1))
    return f'M0 0L{r * math.cos(a):.2f} {r * math.sin(a):.2f}A{r} {r} 0 0 1 {r * math.cos(b):.2f} {r * math.sin(b):.2f}Z'


def sensing(words, stops):
    """Top view in metres, nose up. words: the texts to print; stops: how far each mode needs to stop, measured in the simulator."""
    rings = ''.join(f'<circle class="ring" r="{r}"/>' for r in (10, 20, 30))
    scale = ''.join(f'<text class="far" x="{r * .883 + .3:.1f}" y="{r * .469 + 1.2:.1f}">{r} m</text>' for r in (10, 20, 30))
    seen = ''.join(f'<path class="see" d="{sector(r, a)}"/>' for r, a in ((20, -90), (25, 0), (16, 90), (25, 180)))
    labels = f'<text x="-1.6" y="-21.4" text-anchor="end" class="lab">{words["ahead"]}</text><text x="0" y="19" text-anchor="middle" class="lab">{words["behind"]}</text><text x="-13" y="-1.6" text-anchor="middle" class="lab">{words["side"]}</text><text x="13" y="-1.6" text-anchor="middle" class="lab">{words["side"]}</text>'
    stop = ''.join(f'<g class="stop {m}"><path d="M0 0V-{d}"/><path d="M-1.6 -{d}H1.6"/><text x="2.2" y="-{d - (.4 if d > 9 else -2.2)}">{t}</text></g>' for m, (d, t) in stops.items())
    craft = f'<image href="{media.url("drone-top", 240, "webp")}" x="-2.6" y="-2.6" width="5.2" height="5.2" transform="rotate(-90)"/>'
    return f'<svg class="sensor-plan" viewBox="-31 -31.5 62 58" role="img" aria-label="{esc(words["title"])}">{rings}{seen}{scale}{labels}{stop}{craft}</svg>'


# ---------------------------------------------------------------- starting the motors
def start_motors(left, right, label):
    pad = lambda x, dx, text: (f'<g transform="translate({x} 74)"><circle r="52" class="csc-ring"/><path d="M-44 0H44M0 -44V44" class="csc-axis"/><circle r="6" class="csc-origin"/><path d="M{5 * dx} 5L{27 * dx} 27" class="csc-arrow"/>'
                               f'<circle cx="{32 * dx}" cy="32" r="10" class="csc-knob"/><text y="76" text-anchor="middle" class="csc-lbl">{text}</text></g>')
    return f'<svg viewBox="0 0 360 160" role="img" aria-label="{esc(label)}" class="csc-svg">{pad(88, 1, left)}{pad(272, -1, right)}</svg>'
