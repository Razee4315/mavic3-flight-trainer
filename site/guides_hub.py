# /guides/: every guide that registered itself, newest rules included. Nothing to edit here when a guide is added.
from pages import page, listed, SITE, NAME
from layout import intro, app, button, rows, esc, LD
from drill_plans import plan
from guide_kit import TODAY


def guides(): return [q for q in listed('guides') if q.slug != 'guides/']


@page('guides/', 'Drone Flying Guides for Beginners',
      'Short guides to drone sticks, practice drills, simulators and remotes. Each one links to a lesson you can fly in your browser, free and without an account.',
      crumb='Guides', group='guides', nav='Guides', order=35, updated=TODAY,
      schema=lambda p: [{'@context': LD, '@type': 'CollectionPage', 'name': 'Guides you can fly', 'url': p.url, 'inLanguage': 'en', 'isPartOf': {'@type': 'WebSite', 'name': NAME, 'url': SITE},
                         'mainEntity': {'@type': 'ItemList', 'itemListElement': [{'@type': 'ListItem', 'position': i, 'name': q.crumb, 'url': q.url} for i, q in enumerate(guides(), 1)]}}])
def hub(p):
    about = [('lessons/', '16 lessons with a coach', 'The course itself. It starts with the remote in your hands and ends downtown, behind a moving car.'),
             ('controls/', 'What every control does', 'Both sticks in plain English, and every key and gamepad button.'), ('features/', 'What is real and what is not', 'The numbers behind the simulator, and what it leaves out.')]
    return (intro('Guides you can fly', 'Short answers for people who are new to camera drones. Read one, press the button, and try it in the simulator straight away.', button('Start with drill 1', app(lesson=2)))
            + f'<div class="wrap hub"><div class="list"><h2 class="sr">All guides</h2>{rows([(q.slug, esc(q.crumb), esc(q.teaser)) for q in guides()])}</div><figure aria-hidden="true">{plan(10, live=False)}</figure></div>'
            + f'<section class="wrap after" aria-labelledby="also"><h2 id="also">Learn by doing</h2>{rows(about)}</section>')
