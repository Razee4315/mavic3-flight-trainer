# Recheck the linked support pages and simulator listings before changing the review date.
from facts import COUNT
from pages import page
from layout import article, qa, app, button, article_ld, href, esc
from guide_kit import cases, stacked, years, TODAY

FLIGHT = 'https://dl.djicdn.com/downloads/simulator/20200612/DJI_Flight_Simulator_User_Manual_v1.4_EN.pdf'
VIRTUAL = 'https://support.dji.com/help/content?customId=en-us03400010075&from=pc-download-app-dji-virtual-flight&lang=en&re=US&spaceId=34'
FPV = 'https://support.dji.com/help/content?customId=01700008917&lang=en&re=US&spaceId=17'
CURRENT = 'https://www.dji.com/uk/mini-5-pro/downloads?set_region=GB&site=brandsite'
STORE = 'https://apps.apple.com/us/app/dji-simulator/id6757897210'
REMOTE = 'https://support.dji.com/help/content?customId=01700012002&spaceId=17'
DROHNEN = 'https://www.drohnen.de/108162/drone-simulator-en/'
LUMIPAD = 'https://www.lumipaddrones.com/simulator/'
SKYDIVE = 'https://store.steampowered.com/app/1278060/'
H1 = 'DJI Flight Simulator alternatives'
out = lambda url, text: f'<a href="{esc(url)}" rel="noopener">{text}</a>'


@page('dji-flight-simulator-alternative/', 'Free Alternatives to DJI Flight Simulator',
      'Compare free drone simulators for Windows, Mac and mobile. Find one that works with your DJI remote, gamepad, keyboard or touchscreen.',
      crumb=H1, parents=[('guides/', 'Guides')], group='guides', order=140, updated='2026-12-30', image='share-alternatives',
      teaser='Find a free simulator for your computer, phone or DJI remote and check which DJI apps still work.',
      schema=lambda p: [article_ld(p, H1, TODAY)])
def alternatives(p):
    pick = cases([
        ('Computer without a DJI remote', f'Use a keyboard or gamepad. Try {button("this Mavic 3 trainer", app(fly="coach"), "plain")}, {out(DROHNEN, "drohnen.de")} or {out(LUMIPAD, "Lumipad")} in your browser.'),
        ('Phone or tablet without a remote', 'Use the two on-screen sticks in this trainer. The DJI Simulator mobile app requires a compatible remote.'),
        ('Phone with an RC-N2 or RC-N3', f'Download {out(CURRENT, "DJI Simulator")} for iPhone or Android. Look for the app on the Mini 5 Pro downloads page.'),
        ('RC-N1', f'{out(LUMIPAD, "Lumipad")} supports a direct USB connection in Chrome or Edge on a computer. To use this trainer on Windows, see {button("how to connect an RC-N1", href("rc-n1-simulator/"), "plain")}.'),
        ('DJI RC Pro 2 or RC 2', f'The RC Pro 2 has a built-in simulator. For the RC 2, check the features available in your firmware. {out(REMOTE, "DJI’s Mavic 4 Pro guide")} lists the simulator for the RC Pro 2 only.'),
        ('FPV practice', f'To practise first-person view (FPV) racing or acrobatics, try {out(SKYDIVE, "FPV SkyDive on Steam")}. Check that it supports your controller before downloading.'),
    ])
    line = years(2018, 2027, [
        ('DJI Flight Simulator', 2018.83, 2024.5, '2018 to 2024'),
        ('DJI Virtual Flight', 2021.17, 2024.22, 'March 2021 to March 2024'),
        ('DJI RC Pro 2 simulator', 2025.37, 2027, 'Since 2025'),
        ('DJI Simulator mobile app', 2026.31, 2027, 'Since April 2026')])
    status = stacked(('Simulator', 'Support', 'Platform', 'Controls'), [
        ('DJI Flight Simulator', 'Discontinued in 2024', 'Windows', 'Keyboard or selected older DJI remotes'),
        ('DJI Virtual Flight', 'Maintenance ended on 21 March 2024. Existing installations may still work.', 'iOS, Android and Windows', 'Compatible DJI FPV or motion controller'),
        ('DJI RC Pro 2 simulator', 'Built into the remote', 'DJI RC Pro 2', 'The remote’s own sticks'),
        ('DJI Simulator', 'Free mobile app', 'iOS 13 or later, Android 10 or later', 'RC-N2 or RC-N3'),
    ])
    compare = stacked(('<span class="sr">Feature</span>', 'This trainer', 'DJI Simulator', 'drohnen.de', 'Lumipad'), [
        ('Price', 'Free', 'Free', 'Free', 'Free. Some missions require an account.'),
        ('Platform', 'Browser with WebGL 2', 'iPhone or Android app', 'Browser', 'Browser'),
        ('Controls', 'Keyboard, touch or gamepad', 'RC-N2 or RC-N3', 'Keyboard, touch or gamepad', 'Keyboard, touch, gamepad or USB remote (RC-N1 or RC-N3)'),
        ('Aircraft', 'Mavic 3', 'Air 3S, Mini 5 Pro and Lito series', 'Camera drone', 'Camera drones, FPV drones and planes'),
        ('Training', f'{COUNT} guided lessons', 'Step-by-step courses', 'Missions and an EU rules quiz', 'Lessons and missions'),
        ('Offline use', 'Download one HTML file', 'Unspecified', 'Unspecified', 'Unspecified'),
        ('Languages', 'English', 'English in the US App Store', 'Multiple languages', 'English'),
        ('Leaderboard', 'Personal bests only', 'Unspecified', 'Yes', 'Yes'),
    ], 'We make the Mavic 3 trainer. The other columns summarise what each provider lists on its website or app page.', label='Four free simulators compared')
    problems = f'''<h3>Where is the Windows download?</h3><p>DJI has retired the Windows simulator. Older download links may take you to the DJI home page. If you want to practise offline, you can {button("download this trainer", href("download/"), "plain")} and open it in a browser.</p>
<h3>Why does the simulator ignore my remote?</h3><p>The {out(FLIGHT, "Windows simulator manual")} lists remotes for older aircraft such as the Mavic Air and Phantom 4. The RC-N1 and RC 2 are missing from that list. If you already have the software, try the keyboard controls.</p>
<h3>Why won’t it start on Windows 11?</h3><p>DJI’s manual specifies Windows 10. Windows 11 compatibility is unconfirmed. A browser simulator lets you practise without installing the old software.</p>
<h3>Can I run it on a Mac?</h3><p>The original simulator was for Windows. The {out(STORE, "App Store listing")} says DJI has yet to verify its mobile app for macOS. Try a browser simulator on your Mac.</p>'''
    questions = qa([
        ('Which simulator lets me fly a Mavic 3?', 'This independent trainer simulates the Mavic 3 and its RC-N1 remote. DJI’s mobile app lists the Air 3S, Mini 5 Pro and Lito series.'),
        ('Can I use DJI Simulator without a remote?', 'The mobile app requires an RC-N2 or RC-N3. If you prefer on-screen sticks, try one of the browser simulators above.'),
        ('Does DJI Simulator work on Android?', f'Yes. DJI specifies Android 10 or later. Check {out(CURRENT, "DJI’s recommended phones")} before installing the app.'),
        ('Does DJI still maintain Virtual Flight?', 'Maintenance ended in March 2024. DJI says you can continue to use an existing installation.'),
        ('Is this trainer affiliated with DJI?', 'No. This is an independent project. DJI does not sponsor or endorse it.'),
    ])
    return article(p, H1, 'DJI retired its Windows flight simulator in 2024. You can still practise in a browser with a keyboard, gamepad or touchscreen. If you have a DJI remote, check which simulators support it below.', [
        ('pick', 'Choose by device or remote', pick),
        ('status', 'Which DJI simulators still work?', '<p>DJI Flight Simulator ran on Windows. DJI Simulator is a separate mobile app with different controller requirements. DJI Virtual Flight was designed for FPV practice.</p>' + line + status),
        ('compare', 'Compare four free simulators', compare
         + f'<p>For offline Mavic 3 practice, {button("download this trainer", href("download/"), "plain")}. For rescue and inspection missions, try {out(DROHNEN, "drohnen.de")}. To switch between camera drones and planes, try {out(LUMIPAD, "Lumipad")}.</p>'),
        ('problems', 'Troubleshooting the Windows simulator', problems),
        ('questions', 'Common questions', questions)],
        button('Start guided flight', app(fly='coach')) + button('Find a simulator', '#pick', 'more'), 'place-city',
        [('DJI Flight Simulator User Manual v1.4 (PDF)', FLIGHT), ('DJI Virtual Flight maintenance notice', VIRTUAL), ('DJI Virtual Flight compatibility', FPV),
         ('DJI Mini 5 Pro downloads, DJI Simulator section', CURRENT), ('DJI Simulator on the App Store', STORE), ('DJI Mavic 4 Pro guide, RC Pro 2 simulator', REMOTE),
         ('DJI Flight Simulator announcement, October 2018', 'https://www.dji.com/media-center/announcements/dji-expands-drone-ecosystem'),
         ('DJI FPV announcement, March 2021', 'https://www.dji.com/newsroom/news/dji-reinvents-the-drone-flying-experience-with-the-dji-fpv'),
         ('drohnen.de simulator', DROHNEN), ('Lumipad simulator', LUMIPAD), ('FPV SkyDive on Steam', SKYDIVE)],
        ('rc-n1-simulator/', 'download/', 'lessons/', 'guides/drone-maneuvers/'))
