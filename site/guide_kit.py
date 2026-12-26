# Small parts that only the guides use, on top of layout.py: the live script, picture rows and the sticks as labelled drawings.
import re
from layout import script, rows, table, when, esc
import pages

TODAY = '2026-12-26'   # the day the facts on these pages were last checked
TODAY_TEXT = when(TODAY)
MANUAL = 'https://dl.djicdn.com/downloads/DJI_Mavic_3/20240723/DJI_Mavic_3_User_Manual_v2.3_EN.pdf'   # DJI's own copy


def live(): return f'\n<script src="{script("guides.js")}" defer></script>'


def stacked(head, rows, note='', label=''):
    """A table whose rows turn into labelled lists on a phone, where four columns do not fit."""
    names = [re.sub('<[^>]+>', '', h) for h in head[1:]]
    def named(m, n=[0]):
        n[0] += 1; return f'<td data-h="{esc(names[(n[0] - 1) % len(names)])}">'
    return re.sub('<td>', named, table(head, rows, note, label=label)).replace('class="table"', 'class="table stack"', 1)


def cases(items):
    """What you have on the left, what to use on the right. items: [(have, html)]"""
    return '<dl class="cases">' + ''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a, b in items) + '</dl>'


def steps(items):
    """A numbered list where each step has a short title. items: [(title, html)]"""
    return '<ol class="steps-list">' + ''.join(f'<li><h3>{t}</h3><p>{x}</p></li>' for t, x in items) + '</ol>'


def chain(items):
    """A signal path from left to right (top to bottom on a phone). items: [(name, what happens there)]"""
    return '<ol class="chain">' + ''.join(f'<li><b>{a}</b><span>{b}</span></li>' for a, b in items) + '</ol>'


def years(first, last, bars):
    """Bars on a line of years. bars: [(name, from, to, words)], with dates as years and fractions of a year."""
    at = lambda y: (y - first) / (last - first) * 100
    ticks = ''.join(f'<i style="left:{at(y):.2f}%"><b>{y}</b></i>' for y in range(first, last, 2))
    return ('<figure class="years"><div class="axis" aria-hidden="true">' + ticks + '</div><ul>'
            + ''.join(f'<li><b>{n}</b><span>{w}</span><div class="lane" aria-hidden="true"><i{" class=now" if b >= last - .02 else ""} style="left:{at(a):.2f}%;width:{at(b) - at(a):.2f}%"></i></div></li>' for n, a, b, w in bars) + '</ul></figure>')


# ---------------------------------------------------------------- stick modes
MODES = {1: ('yaw', 'pit', 'rol', 'thr'), 2: ('yaw', 'thr', 'rol', 'pit'), 3: ('rol', 'pit', 'yaw', 'thr')}   # left x, left y, right x, right y
WORDS = {'thr': (('Climb',), ('Descend',)), 'pit': (('Forward',), ('Back',)), 'yaw': (('Turn', 'left'), ('Turn', 'right')), 'rol': (('Slide', 'left'), ('Slide', 'right'))}
LONG = {'thr': 'Climb and descend', 'yaw': 'Turn', 'pit': 'Forward and back', 'rol': 'Slide left and right'}


def layout_drawing(mode):
    lx, ly, rx, ry = MODES[mode]
    def lines(x, y, words, anchor):
        y -= (len(words) - 1) * 8
        return f'<text x="{x}" y="{y}" text-anchor="{anchor}">' + ''.join(f'<tspan x="{x}" dy="{16 if i else 0}">{w}</tspan>' for i, w in enumerate(words)) + '</text>'
    def one(cx, across, up):
        neg, pos = WORDS[across]; hi, lo = WORDS[up]; far = 57
        return (f'<circle class="rim" cx="{cx}" cy="96" r="44"/><path class="cross" d="M{cx - 36} 96h72M{cx} 60v72"/><circle class="knob" cx="{cx}" cy="96" r="10"/>'
                + lines(cx, 40, hi, 'middle') + lines(cx, 164, lo, 'middle') + lines(cx - far, 101, neg, 'end') + lines(cx + far, 101, pos, 'start'))
    says = f'Left stick: up and down to {LONG[ly].lower()}, left and right to {LONG[lx].lower()}. Right stick: up and down to {LONG[ry].lower()}, left and right to {LONG[rx].lower()}.'
    says = says.replace('to forward', 'to fly forward')
    return f'<svg class="hands-map" viewBox="0 0 420 180" role="img" aria-label="{esc(says)}">{one(108, lx, ly)}{one(312, rx, ry)}</svg>'


def gate_pair():
    """Two empty sticks for the controller check."""
    one = lambda s, name: f'<div><svg class="gate" viewBox="-44 -44 88 88" aria-hidden="true"><circle class="rim" r="41"/><path class="cross" d="M-34 0H34M0-34V34"/><circle class="knob" r="9.5"/></svg><span>{name}</span></div>'
    return one('L', 'Left stick') + one('R', 'Right stick')

def sources(items, p):
    return ('<section aria-labelledby="sources"><h2 id="sources">Sources</h2><ul class="sources">' + ''.join(f'<li><a href="{esc(u)}" rel="noopener">{esc(t)}</a></li>' for t, u in items)
            + f'</ul><p class="small">Last checked on <time datetime="{p.updated}">{when(p.updated)}</time>.</p></section>')


def related(*slugs):
    near = [pages.PAGES[s] for s in slugs if s in pages.PAGES]
    return f'<section class="wrap after" aria-labelledby="related"><h2 id="related">Keep going</h2>{rows([(q.slug, esc(q.crumb or q.title), esc(q.teaser)) for q in near])}</section>' if near else ''
