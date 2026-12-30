# Mode 1 or Mode 2, with two sticks to move on the page (docs/assets/guides.js). Without a script the page shows Mode 2 and the three layouts.
from pages import page
from layout import intro, qa, app, button, article_ld, key, line_icon
from media import picture
from guide_kit import MODES, LONG, MANUAL, TODAY, layout_drawing, stacked, live, related, sources

H1 = 'Mode 1 or Mode 2?'
UPDOWN = line_icon('M12 3v18m-5-13 5-5 5 5m-10 8 5 5 5-5', width=2)
ACROSS = line_icon('M3 12h18m-13-5-5 5 5 5m8-10 5 5-5 5', width=2)
PAD = '<svg class="land-it" viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="106" fill="#ff7a1a"/><circle cx="110" cy="110" r="88" fill="none" stroke="#f3f5f6" stroke-width="4"/><path d="M78 68v84M142 68v84M78 110h64" stroke="#f3f5f6" stroke-width="16" fill="none"/></svg>'


def hand(side, i):
    lx, ly = MODES[2][i:i + 2]; name = 'Left stick' if side == 'L' else 'Right stick'; keys = key('W', 'A', 'S', 'D') if side == 'L' else key('up', 'left', 'down', 'right')
    return (f'<div class="hand"><h3>{name}</h3><p data-axis="{i + 1}">{UPDOWN}<span>{LONG[ly]}</span></p><div class="stick" data-pad="{side}"><i></i></div>'
            f'<p data-axis="{i}">{ACROSS}<span>{LONG[lx]}</span></p><p class="keys live-only">{keys}</p></div>')


def demo():
    tries = ''.join(f'<button type="button" data-fn="{f}" aria-pressed="false">{t}</button>' for f, t in (('thr', 'Climb'), ('yaw', 'Turn'), ('pit', 'Fly forward'), ('rol', 'Slide right')))
    picks = ''.join(f'<button type="button" data-mode="{m}" aria-pressed="{str(m == 2).lower()}">Mode {m}</button>' for m in (1, 2, 3))
    return f'''<section class="modes wrap" data-mode="2" aria-labelledby="try">
<div class="bar-top"><h2 id="try">Try the stick layouts</h2><div class="pick live-only" role="group" aria-label="Stick mode">{picks}</div></div>
<div class="view"><div class="ground"><div class="dots"></div>{PAD}<div class="shade"></div><div class="stem"></div><div class="air">{picture("drone-above", "320px", first=True)}</div></div><span class="read mono" aria-hidden="true">H 1.2 m</span></div>
<div class="desk">{hand('L', 0)}<div class="mid"><div class="tries live-only" role="group" aria-label="Demonstrate a movement">{tries}</div><p class="told" role="status">Mode 2 is selected. Drag a stick or select it and use the keys shown. Choose a movement to see which stick to use.</p></div>{hand('R', 2)}</div>
</section>'''


@page('guides/mode-1-vs-mode-2/', 'Mode 1 vs Mode 2 Drone Controls and Stick Layouts',
      'Try Modes 1, 2 and 3 on a virtual drone. See which stick controls height, turning and direction, then choose a layout in the trainer or DJI Fly.',
      crumb='Mode 1 or Mode 2', parents=[('guides/', 'Guides')], group='guides', order=120, updated='2026-12-30', image='share-modes',
      teaser='Compare the three stick layouts and try the same movement with different controls.',
      schema=lambda p: [article_ld(p, H1, TODAY)])
def stick_modes(p):
    cards = ''.join(f'<figure class="layout{" on" if m == 2 else ""}" data-mode="{m}"><h3>Mode {m}{", the DJI default" if m == 2 else ""}</h3>{layout_drawing(m)}<figcaption>{t}</figcaption></figure>' for m, t in (
        (2, 'Use the left stick for height and turning. Use the right stick to move forwards, backwards or sideways.'),
        (1, 'The vertical movements swap hands. Turn with the left stick and slide with the right, as in Mode 2.'),
        (3, 'The sticks swap roles from Mode 2. Use the right stick for height and turning.')))
    big = stacked(('Mode', 'Left stick up and down', 'Left stick sideways', 'Right stick up and down', 'Right stick sideways'), [
        ('Mode 2, DJI default', 'Climb and descend', 'Turn', 'Forward and back', 'Slide sideways'),
        ('Mode 1', 'Forward and back', 'Turn', 'Climb and descend', 'Slide sideways'),
        ('Mode 3', 'Forward and back', 'Slide sideways', 'Climb and descend', 'Turn')])
    parts = [
        ('layouts', 'The three layouts', cards + big),
        ('same', 'Stick mode and flight mode', '<p>Stick mode assigns each movement to a stick. Flight mode controls how the drone responds. For example, you can fly in Cine, Normal or Sport with any of the three stick layouts.</p>'),
        ('which', 'Which layout should I learn?', '<p>Start with Mode 2 if you’re new to flying. It’s the default on the Mavic 3 and in this trainer. If you already use another layout, match it in the trainer so you practise the same movements. If you’re learning with an instructor, agree on a layout before you fly.</p>'),
        ('change', 'How to change stick mode', '<p>In the simulator, open <strong>Settings</strong> and choose <strong>Stick mode</strong>. Try the new layout in lesson 1 with the motors locked.</p><p>On a Mavic 3, use DJI Fly to check or change the layout before take-off.</p><ol class="numbered"><li>Make sure the drone is on the ground with the motors stopped.</li><li>Open the camera view in DJI Fly and tap the three dots to open settings.</li><li>Under <strong>Control</strong>, find the remote controller settings and select <strong>Stick Mode</strong>.</li><li>Choose a layout and check each direction on the diagram.</li></ol>'),
        ('borrow', 'Using a borrowed remote', '<p>Check the stick diagram in DJI Fly before starting the motors. Confirm which stick controls height and which turns the drone. If the layout is unfamiliar, practise it in the trainer before flying the aircraft.</p>'),
        ('questions', 'Questions', qa([
            ('What changes between Mode 1 and Mode 2?', 'Climbing and flying forwards swap hands. Turning stays on the left stick and sliding stays on the right.'),
            ('What changes between Mode 1 and Mode 3?', 'Both use the right stick for height. In Mode 1 you turn with the left stick. In Mode 3 you turn with the right.'),
            ('Do the keyboard controls change too?', 'W, A, S and D always move the left stick. The arrow keys move the right stick. In Mode 2, W makes the drone climb. In Modes 1 and 3, W moves it forwards.'),
            ('Can I use a custom layout?', 'DJI Fly lets Mavic 3 pilots customise the layout. This trainer offers the three preset modes.'),
            ('Which layout suits a left-handed pilot?', 'All three layouts use both hands. Try climbing, turning and sliding in each mode to see which feels most natural.')])),
    ]
    toc = '<nav class="toc" aria-label="Contents"><ol>' + ''.join(f'<li><a href="#{i}">{t}</a></li>' for i, t, _ in parts) + '</ol></nav>'
    text = ''.join(f'<section aria-labelledby="{i}"><h2 id="{i}">{t}</h2>{b}</section>' for i, t, b in parts)
    text += sources([('DJI Mavic 3 User Manual v2.3, stick modes on pages 57 to 59 and settings on page 65 (PDF)', MANUAL)], p)
    return (intro(H1, 'In Mode 2 you climb with your left thumb. In Mode 1 you climb with your right. Try the same movement in each layout to feel the difference.', button('Try lesson 1', app(lesson=1)), 'remote-front')
            + demo() + f'<div class="wrap doc with-toc">{toc}<div class="prose">{text}</div></div>' + related('controls/', 'guides/drone-maneuvers/', 'rc-n1-simulator/') + live())

