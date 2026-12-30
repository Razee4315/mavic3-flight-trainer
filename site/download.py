# The offline file and how to use it. Size and checksum come from the file itself, so they are right after every build.
import hashlib
from pages import page, BASE, SITE, DOCS, REPO
from layout import intro, ICON, table, qa, app, button, note, app_ld, OFFLINE, key
from facts import COUNT
from guide_kit import steps, related, live, TODAY


def file():
    f = DOCS / OFFLINE
    data = f.read_bytes() if f.is_file() else b''
    return len(data), hashlib.sha256(data).hexdigest()


def schema(p):
    size, stamp = file()
    return [{**app_ld(COUNT), 'downloadUrl': SITE + OFFLINE, 'fileSize': f'{size / 1e6:.1f} MB', 'softwareVersion': stamp[:8], 'dateModified': p.updated}]


@page('download/', 'Download Mavic 3 Flight Trainer for Offline Use',
      'Save Mavic 3 Flight Trainer as a single HTML file. Practise all 16 lessons offline in a browser with WebGL 2 on Windows, macOS or Linux.',
      crumb='Download', group='project', order=30, updated=TODAY, image='share-download', teaser='Save the trainer as a single file and fly offline.', schema=schema)
def download(p):
    size, stamp = file()
    facts = table(('<span class="sr">Detail</span>', 'This file'), [
        ('Name', '<code>mavic-3-flight-trainer.html</code>'), ('Size', f'{size / 1e6:.1f} MB ({size:,} bytes)'), ('Price', 'Free'), ('Works on', 'Windows, macOS and Linux with a WebGL 2 browser'),
        ('Version', f'<code>{stamp[:8]}</code>, the first eight characters of the checksum'), ('SHA-256 checksum', f'<code class="long">{stamp}</code>')], label='About the file')
    body = f'''<h2 id="get">What you get</h2>
<p>The file includes the aircraft, the RC-N1 remote, three locations, all {COUNT} lessons and the sounds. Once you’ve saved it, you can fly without an internet connection.</p>
{facts}
<h2 id="open">Open it on your computer</h2>
{steps([
    ('Save the file', 'Select Download and save the HTML file to your computer.'),
    ('Choose a folder', 'Keep the file somewhere easy to find, such as your desktop. You can copy it to another computer using a USB drive.'),
    ('Double-click it', 'If the file opens in a text editor, right-click it, choose Open with and select a browser such as Chrome or Edge.'),
    ('Fly', f'Choose <strong>Start guided flight</strong>. Hold {key("T")} for one second to take off, then follow the instructions on screen. Press {key("Esc")} to open the menu.')])}
<p>On a Chromebook, try opening the file from the Files app. If your device blocks local HTML files, use the online simulator.</p>
<h2 id="phone">On a phone or tablet</h2>
<p>Open the <a href="{app()}">online simulator</a> and use the two on-screen sticks. Some mobile devices only show a preview of saved HTML files, which prevents the simulator from starting.</p>
<h2 id="check">Will it run here?</h2>
<p>The trainer needs JavaScript and WebGL 2 to display the aircraft and scenery. For smoother flight, enable hardware acceleration in your browser.</p>
<p class="able" role="status">Enable JavaScript to check this browser.</p>
<h2 id="saved">Where your progress is kept</h2>
<p>Your browser stores completed lessons, stars, best times and settings when local storage is available. The offline file and the website keep separate records. Clearing site data or closing a private session can erase your progress.</p>
<p>Download any photos and videos you want to keep from Gallery before closing or reloading the tab.</p>
<h2 id="verify">Check your download</h2>
<p>In the folder where you saved the file, run the command for your system. Compare the result with the SHA-256 checksum above. Ignore differences in capitalisation. If the values differ, download a fresh copy from this page.</p>
{table(('System', 'Command'), [('Windows', '<code>certutil -hashfile mavic-3-flight-trainer.html SHA256</code>'), ('Mac', '<code>shasum -a 256 mavic-3-flight-trainer.html</code>'), ('Linux', '<code>sha256sum mavic-3-flight-trainer.html</code>')])}
<h2 id="questions">Questions</h2>
{qa([
    ('What runs on my computer?', f'The HTML file runs the simulator in your browser. It has no installer or advertising trackers. You can review the source on <a class="inline" href="{REPO}" rel="noopener">GitHub</a>.'),
    ('Why an HTML file?', 'An HTML file opens directly in a compatible browser. The first launch can take a few seconds while the trainer prepares the aircraft and scenery.'),
    ('Does it work on a school computer?', 'It depends on the browser and your school’s settings. Try the online version if the computer blocks downloaded HTML files.'),
    ('How do I update it?', 'Download the latest file from this page. Keep the same filename and folder if you can. Some browsers use the file location to identify your saved progress.'),
    ('How do I remove it?', "Delete the file. To remove your progress as well, clear the site data for local files in the browser's settings."),
    ('Can I give it to my class?', 'Yes. Share the download link with your students. They can practise without creating an account.')])}
<h2 id="changes">What changed</h2>
<p>See the <a href="{REPO}/commits/main" rel="noopener">project history on GitHub</a> for recent changes.</p>
{note('Independent project. DJI does not sponsor or endorse the trainer.')}'''
    return (intro('Fly offline', 'Save all 16 lessons and three flying locations in a single HTML file. Open the file in your browser whenever you want to practise.',
                  f'<a class="btn" href="{BASE}{OFFLINE}" download>{ICON["download"]}<span>Download · {size / 1e6:.1f} MB</span></a>' + button('Fly online', app(), 'more'), 'place-lake')
            + f'<div class="wrap doc"><div class="prose">{body}</div></div>' + related('lessons/', 'rc-n1-simulator/', 'guides/drone-maneuvers/') + live())
