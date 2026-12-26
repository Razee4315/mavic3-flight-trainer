# /guides/: every guide that registered itself, newest rules included. Nothing to edit here when a guide is added.
from pages import page, listed, SITE, NAME
from layout import intro, button, link, rows, LD, reading_list, script
from guide_kit import TODAY


def guides(): return [q for q in listed('guides') if q.slug != 'guides/']


@page('guides/', 'Drone Flying Guides for Beginners',
      'Short guides to drone sticks, practice drills, simulators and remotes. Each one links to a lesson you can fly in your browser, free and without an account.',
      crumb='Guides', group='guides', nav='Guides', order=35, updated=TODAY,
      schema=lambda p: [{'@context': LD, '@type': 'CollectionPage', 'name': 'Guides you can fly', 'url': p.url, 'inLanguage': 'en', 'isPartOf': {'@type': 'WebSite', 'name': NAME, 'url': SITE},
                         'mainEntity': {'@type': 'ItemList', 'itemListElement': [{'@type': 'ListItem', 'position': i, 'name': q.crumb, 'url': q.url} for i, q in enumerate(guides(), 1)]}}])
def hub(p):
    sections = {
        'First steps': ['first-drone-flight', 'mode-1-vs-mode-2', 'drone-maneuvers'],
        'Flight skills': ['mavic-3-flight-modes', 'return-to-home', 'atti-mode', 'cinematic-drone-moves', 'drone-test-flying-skills'],
        'Equipment': ['rc-n1-simulator', 'dji-flight-simulator-alternative']
    }
    books = {q.slug.strip('/').split('/')[-1]: q for q in guides()}
    kinds = {k: category for category, keys in sections.items() for k in keys}
    topics = ''.join(f'<button type="button" aria-pressed="{str(i==0).lower()}">{label}</button>' for i, label in enumerate(('All guides', *sections)))
    items = [books[k] for k in kinds if k in books] + [q for k,q in books.items() if k not in kinds]
    categories = '|'.join(kinds.get(q.slug.strip('/').split('/')[-1], 'First steps') for q in items)
    about = [('lessons/', 'Flight school', 'Practise each skill in the simulator and check your progress.'),
             ('controls/', 'Control reference', 'Find the matching key for any button on the RC-N1.'),
             ('features/', 'Simulator features', 'See how the flight model compares with the real drone.')]
    return (intro('Flight guides', 'New to drones? Start with a ten-minute practice flight. Then explore the controls, rehearse a maneuver or learn to plan a camera shot.',
                  link('guides/first-drone-flight/', 'Your first flight', 'btn') + button('Browse all guides', '#library', 'more'), 'hero-day')
            + f'<section class="wrap library" id="library" aria-labelledby="shelf" data-kinds="{categories}"><h2 class="sr" id="shelf">Guide library</h2>'
              f'<div class="topics" role="group" aria-label="Filter guides" hidden>{topics}</div>{reading_list(items)}</section>'
            + f'<section class="wrap after" aria-labelledby="also"><h2 id="also">More in the trainer</h2>{rows(about)}</section>'
            + f'<script src="{script("pages.js")}" defer></script>')
