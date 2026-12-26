# Mode 1 or Mode 2, with two sticks to move on the page (docs/assets/guides.js). Without a script the page shows Mode 2 and the three layouts.
from pages import page
from layout import intro, qa, app, button, article_ld, key, line_icon
from media import picture
from guide_kit import MODES, LONG, MANUAL, TODAY, layout_drawing, stacked, live, related, sources

H1 = 'Mode 1 or Mode 2: which drone stick layout to use'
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
<div class="bar-top"><h2 id="try">Move both sticks</h2><div class="pick live-only" role="group" aria-label="Stick mode">{picks}</div></div>
<div class="view"><div class="ground"><div class="dots"></div>{PAD}<div class="shade"></div><div class="stem"></div><div class="air">{picture("drone-above", "320px", first=True)}</div></div><span class="read mono" aria-hidden="true">H 1.2 m</span></div>
<div class="desk">{hand('L', 0)}<div class="mid"><div class="tries live-only" role="group" aria-label="Show me a move">{tries}</div><p class="told" role="status">This is Mode 2, the layout a DJI remote comes with. Climb and turn sit under the left thumb, forward and sideways under the right.</p></div>{hand('R', 2)}</div>
</section>'''


@page('guides/mode-1-vs-mode-2/', 'Mode 1 vs Mode 2 Drone Controls, With a Live Demo',
      'Mode 2 puts climb and turn on the left stick. Mode 1 puts climb on the right. Move both sticks here and see the difference, with Mode 3 explained too.',
      crumb='Mode 1 or Mode 2', parents=[('guides/', 'Guides')], group='guides', order=120, updated=TODAY, image='share-modes',
      teaser='Which hand climbs and which hand flies forward. Switch the mode and move both sticks on the page.',
      schema=lambda p: [article_ld(p, H1, TODAY)])
def stick_modes(p):
    cards = ''.join(f'<figure class="layout{" on" if m == 2 else ""}" data-mode="{m}"><h3>Mode {m}{", the DJI default" if m == 2 else ""}</h3>{layout_drawing(m)}<figcaption>{t}</figcaption></figure>' for m, t in (
        (2, 'Left hand: height and nose. Right hand: where the drone goes over the ground.'),
        (1, 'The up and down movements swap hands. Turning and sliding stay where they were.'),
        (3, 'Mode 2 with the hands swapped.')))
    big = stacked(('Mode', 'Left stick up, down', 'Left stick left, right', 'Right stick up, down', 'Right stick left, right'), [
        ('Mode 2, DJI default', 'Climb, descend', 'Turn', 'Forward, back', 'Slide'), ('Mode 1', 'Forward, back', 'Turn', 'Climb, descend', 'Slide'), ('Mode 3', 'Forward, back', 'Slide', 'Climb, descend', 'Turn')])
    parts = [
        ('layouts', 'The three layouts', cards + big),
        ('same', 'Does the mode change how the drone flies?', '<p>No. The drone gets the same four commands: climb, turn, forward and slide. The mode only decides which thumb gives each one. A drone set to Mode 1 is not faster, safer or harder than one set to Mode 2. It is only different for your hands.</p>'),
        ('which', 'Which one should you learn?', '<p>Learn Mode 2 unless the person who teaches you flies something else. A DJI remote is set to it when you take it out of the box, and most lessons and videos about camera drones assume it.</p><p>Mode 1 comes from model aircraft. It used to be the normal layout in the UK and in Australia, and Mode 2 has been taking over in both. If your club or teacher flies Mode 1, use what they use, so that they can take your remote and help you.</p>'),
        ('change', 'How to change it in DJI Fly', f'<ol class="numbered"><li>Land, and switch the propellers off.</li><li>Open the camera view in DJI Fly and tap the three dots in the corner.</li><li>Open <strong>Control</strong>, then <strong>Stick Mode</strong>.</li><li>Pick a mode and read the picture on the screen before you leave the page.</li></ol><p>The Mavic 3 manual lists three ready-made modes and says that you can set up one of your own. In this simulator the setting is called <strong>Stick mode</strong> and is under Settings.</p>'),
        ('borrow', "Before you fly someone else's drone", '<p>Ask which mode it is set to. Then check for yourself, because the answer may be wrong. Take off in an open place, stop at 2 m, and move one stick a little in each direction. Say what should happen before you push. If the drone does something else, let go, land, and change the setting.</p><p>Do not change modes to try them out in the air. When something goes wrong your thumbs do what they have practised, and in the wrong mode that is the wrong move.</p>'),
        ('questions', 'Questions', qa([
            ('What mode is a DJI drone in?', 'Mode 2, unless someone changed it. The Mavic 3 manual calls it the default.'),
            ('What is the difference between Mode 1 and Mode 2?', 'Two movements swap hands. In Mode 2 the left stick climbs and the right stick flies forward. In Mode 1 the right stick climbs and the left stick flies forward.'),
            ('Is there a Mode 4?', 'Yes, on some model aircraft radios. It is Mode 1 with the hands swapped: climb and slide on the left, forward and turn on the right. DJI does not list it, but its custom mode can be set up that way.'),
            ('Can I change it later?', 'Yes, at any time while the drone is on the ground. Expect to feel like a beginner again for a while.'),
            ('Is Mode 2 better for left-handed pilots?', 'There is no rule. Both thumbs work all the time in every mode. Try the demo above and use the one your teacher can help you with.')])),
    ]
    toc = '<nav class="toc" aria-label="Contents"><ol>' + ''.join(f'<li><a href="#{i}">{t}</a></li>' for i, t, _ in parts) + '</ol></nav>'
    text = ''.join(f'<section aria-labelledby="{i}"><h2 id="{i}">{t}</h2>{b}</section>' for i, t, b in parts)
    text += sources([('Mavic 3 user manual v2.3, stick modes on pages 57 to 59, settings on page 65', MANUAL), ('RC Airplane World on transmitter modes in the UK', 'https://www.rc-airplane-world.com/rc-transmitter-modes'), ('Model Flight on Mode 1 in Australia', 'https://www.modelflight.com.au/blog/rc-transmitter-modes'), ('A DJI forum answer with the menu path', 'https://forum.dji.com/thread-202956-1-1.html')], p)
    return (intro(H1, 'Use Mode 2 unless your teacher or club flies another. It is the DJI default: the left stick climbs and turns, the right stick flies forward and sideways. In Mode 1, climbing moves to the right hand and flying forward to the left.', button('Practise the sticks in lesson 1', app(lesson=1)))
            + demo() + f'<div class="wrap doc with-toc">{toc}<div class="prose">{text}</div></div>' + related('controls/', 'guides/drone-maneuvers/', 'rc-n1-simulator/') + live())

