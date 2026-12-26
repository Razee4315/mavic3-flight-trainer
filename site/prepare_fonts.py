"""Optional asset step using fontTools with WOFF2 support. Normal builds use the checked-in files.

Some text renderers lay out variable fonts at the correct width but paint the
default outlines. The source defaults to ExtraLight. Give body copy and headings
different defaults while retaining the weight axis for browsers that support it.
"""
from pathlib import Path


def main():
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont

    folder = Path(__file__).resolve().parents[1] / 'docs' / 'assets' / 'fonts'
    with TTFont(folder / 'manrope.woff2', recalcTimestamp=False) as master:
        for role, limits in [('text', (200, 475, 559)), ('display', (560, 675, 800))]:
            font = instantiateVariableFont(master, {'wght': limits})
            font.flavor = 'woff2'
            font.save(folder / f'manrope-{role}.woff2')


if __name__ == '__main__':
    main()
