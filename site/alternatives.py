# The page for people who look for DJI's old simulator. Status and dates were read from the linked pages on TODAY.
# Check every row again before changing the date: this page is only useful while it is true.
from pages import page
from layout import article, qa, app, button, article_ld, href
from guide_kit import cases, stacked, years, TODAY, TODAY_TEXT

FLIGHT = 'https://www.dji.com/downloads/softwares/dji-flightsimulator-launcher'
VIRTUAL = 'https://www.dji.com/global/downloads/products/dji-virtual-flight'
CURRENT = 'https://www.dji.com/global/downloads/djiapp/dji-simulator'
STORE = 'https://apps.apple.com/us/app/dji-simulator/id6757897210'
DRONEXL = 'https://dronexl.co/2026/05/04/dji-drone-simulator/'
DROHNEN = 'https://www.drohnen.de/108162/drone-simulator-en/'
LUMIPAD = 'https://www.lumipaddrones.com/simulator/'
STAFF = 'https://forum.dji.com/thread-301420-1-1.html'
H1 = "DJI's Flight Simulator has ended. Here is what works now"
out = lambda url, text: f'<a href="{url}" rel="noopener">{text}</a>'


@page('dji-flight-simulator-alternative/', 'DJI Flight Simulator Ended: Free Alternatives',
      'DJI ended its Windows flight simulator in June 2024. See what still works on PC, Mac and phone, with or without a DJI remote, and try one here now.',
      crumb='DJI Flight Simulator alternatives', parents=[('guides/', 'Guides')], group='guides', order=140, updated=TODAY, image='share-alternatives',
      teaser="What happened to each of DJI's simulators, and what to use instead with the device and remote you have.",
      schema=lambda p: [article_ld(p, H1, TODAY)])
def alternatives(p):
    pick = cases([
        ('A computer and no remote', f'A browser simulator. {button("Start this one now", app(fly="coach"), "plain")}, with the keyboard or a gamepad. {out(DROHNEN, "drohnen.de")} and {out(LUMIPAD, "Lumipad")} are free too.'),
        ('A phone and an RC-N2 or RC-N3 remote', f"DJI Simulator, DJI's current app. It is made for exactly this. {out(CURRENT, 'DJI has it for iPhone and Android')}."),
        ('An RC-N1 remote', f'It is not on the list for DJI\'s app. On a Windows PC a community program can turn it into a gamepad. {button("See the RC-N1 page", href("rc-n1-simulator/"), "plain")}.'),
        ('A DJI RC 2 or RC Pro 2', f'Look at the top of the DJI Fly screen first. {out(DRONEXL, "DroneXL shows the simulator")} built into both.'),
        ('Only a phone or tablet', 'A browser simulator with two sticks on the glass, like this one. DJI Simulator has no on-screen sticks yet.'),
        ('FPV goggles or an FPV radio', 'An FPV simulator, because this site does not teach acro flying. FPV SkyDive is free on Steam. Liftoff and Uncrashed are paid.'),
    ])
    line = years(2018, 2027, [
        ('DJI Flight Simulator', 2018.83, 2024.5, 'October 2018 to 30 June 2024'), ('DJI Virtual Flight', 2021.17, 2024.22, 'March 2021 to 21 March 2024'),
        ('Built into DJI Fly on some remotes', 2025.37, 2027, 'Reported since May 2025'), ('DJI Simulator, the app', 2026.31, 2027, 'Since April 2026')])
    status = stacked(('Tool', 'Status', 'Runs on', 'Remote'), [
        ('DJI Flight Simulator', 'Ended. DJI named 30 June 2024 as the end of updates, downloads and support', 'Windows PC', 'A supported DJI remote'),
        ('DJI Virtual Flight', 'Maintenance ended on 21 March 2024. DJI says copies already installed still work', 'iPhone, Android', 'Made for FPV drones'),
        ('DJI Simulator', 'Current. Version 1.4.1 from June 2026. Free', 'iPhone with iOS 13 or later, Android 10 or later', 'RC-N2 or RC-N3 needed'),
        ('Simulator inside DJI Fly', 'Reported by DroneXL in May 2026', 'DJI RC 2 and RC Pro 2', 'Built into the remote'),
        ('start.dji.com', 'A browser game that TechRadar found in 2023. The address now forwards to a Chinese page for the DJI Store app', 'Nothing left to open', 'None'),
    ])
    compare = stacked(('<span class="sr">Feature</span>', 'This trainer', 'DJI Simulator', 'drohnen.de', 'Lumipad'), [
        ('Price', 'Free', 'Free', 'Free', 'Free. Some missions need a free account'),
        ('Runs in', 'Any modern browser', 'iPhone or Android app', 'Browser', 'Browser'),
        ('Remote', 'Not needed. Keyboard, touch or gamepad', 'RC-N2 or RC-N3 needed', 'Not needed. Keyboard, touch or gamepad', 'Not needed. Also reads an RC-N1 or RC-N3 by USB'),
        ('Drone', 'Mavic 3', 'Air 3S, Mini 5 Pro, Lito X1, Lito&nbsp;1', 'No particular model', 'No particular model. Also FPV and planes'),
        ('Lessons', '16, with a coach on screen', 'Step-by-step courses', 'Missions, and a quiz on EU rules', 'Lessons and missions'),
        ('Without internet', 'Yes, as one file', 'Not stated', 'Not stated', 'No download offered'),
        ('Languages', 'English', 'English in the US App Store', '12', 'English'),
        ('Leaderboard', 'No', 'Not stated', 'Yes', 'Yes'),
    ], 'Taken from what each project says about itself. We make the first one, so try the others too.', label='Four simulators compared')
    problems = f'''<h3>The download is missing</h3><p>That is on purpose. On {TODAY_TEXT} the old address on dji.com opened DJI's home page. Copies on other sites do not come from DJI, and nobody can tell you what was changed in them, so we would leave them alone.</p>
<h3>It does not see my remote</h3><p>DJI staff wrote that the RC 2 and newer remotes will not be supported, because the software is no longer developed. The remotes they listed belong to older drones such as the Mavic Air and the Phantom 4, plus the DJI Smart Controller. The RC-N1 is not in {out(STAFF, "that list")}.</p>
<h3>It does not start on Windows 11</h3><p>There is no fix to wait for. We found no DJI page that promises Windows 11 support, and technical support has ended.</p>
<h3>I have a Mac</h3><p>The old simulator was for Windows only. The App Store page of the new app says "Not verified for macOS". A browser simulator runs on a Mac without either.</p>'''
    questions = qa([
        ('Is there a simulator for the Mavic 3?', 'Not in DJI\'s current app, which lists the Air 3S, Mini 5 Pro, Lito X1 and Lito&nbsp;1. This trainer is built around the Mavic 3 and its RC-N1 remote. It is an unofficial student project.'),
        ('Can I use a DJI simulator without a remote?', 'Not DJI Simulator. Its App Store page says that a virtual joystick is not supported yet. A browser simulator does not need a remote.'),
        ('Does DJI Simulator work on Android?', 'Yes. DJI asks for Android 10 or later and publishes a list of phones it recommends.'),
        ('Can I still download DJI Flight Simulator?', 'Not from DJI. The company named 30 June 2024 as the last day for downloads and support.'),
        ('Is this site connected to DJI?', 'No. It is not made, sponsored or endorsed by DJI.'),
    ])
    return article(p, H1, 'DJI stopped supporting its Windows Flight Simulator on 30 June 2024 and no longer offers the download. Its current app, DJI Simulator, runs on phones and needs an RC-N2 or RC-N3 remote. To practise on a computer, or without a remote, use a browser simulator.', [
        ('pick', 'Pick by what you have', pick),
        ('status', "What happened to DJI's simulators", '<p>There have been several, and the names are easy to mix up. When an older guide sends you to the DJI simulator, it means the first one in this list. This is how things stood on ' + TODAY_TEXT + '.</p>' + line + status),
        ('compare', 'Four you can use today', '<p>All four are free and are about camera drones, the kind that stops and hovers when you let go.</p>' + compare
         + "<p>If you own an RC-N2 or RC-N3, DJI's app is the natural choice, because it comes from the company that made the drone and the remote. If you want a leaderboard, other languages or EU rules, take drohnen.de. If you want to learn the Mavic 3 step by step, or fly without internet, start here.</p>"),
        ('problems', 'Trouble with the old software', problems),
        ('questions', 'Questions', questions)],
        button('Start flying', app(fly='coach')) + button('Find your set-up', '#pick', 'more'), 'place-city',
        [('DJI Flight Simulator, download page (now forwards to the home page)', FLIGHT), ('DJI Virtual Flight, download page and notice', VIRTUAL), ('DJI Simulator, download page', CURRENT), ('DJI Simulator on the App Store', STORE),
         ("DJI's announcement of Flight Simulator, October 2018", 'https://www.dji.com/media-center/announcements/dji-expands-drone-ecosystem'), ('DJI staff on supported remotes, DJI forum', STAFF), ('DroneXL on the simulator in the RC 2, May 2026', DRONEXL), ('DroneXL on the first remote update with a simulator, May 2025', 'https://dronexl.co/2025/05/15/dji-fly-app-and-rc-2-firmware-update/'),
         ("TechRadar on DJI's browser game, May 2023", 'https://www.techradar.com/news/djis-drone-simulator-lets-you-fly-through-a-futuristic-city-heres-how-to-play-it'), ('drohnen.de simulator', DROHNEN), ('Lumipad simulator', LUMIPAD), ('FPV SkyDive on Steam', 'https://store.steampowered.com/app/1278060/')],
        ('rc-n1-simulator/', 'download/', 'lessons/', 'guides/drone-maneuvers/'))
