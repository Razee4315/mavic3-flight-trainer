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


@page('download/', 'Drone Simulator Free Download: One File, Offline',
      'Download a free Mavic 3 drone simulator as one HTML file. No installer, no account, no internet needed. Opens in your browser on Windows, Mac and Linux.',
      crumb='Download', group='project', order=30, updated=TODAY, image='share-download', teaser='The whole simulator in one file that works without internet.', schema=schema)
def download(p):
    size, stamp = file()
    facts = table(('<span class="sr">Detail</span>', 'This file'), [
        ('Name', '<code>mavic-3-flight-trainer.html</code>'), ('Size', f'{size / 1e6:.1f} MB ({size:,} bytes)'), ('Price', 'Free'), ('Works on', 'Windows, Mac and Linux computers, in a browser with WebGL 2'),
        ('Version', f'<code>{stamp[:8]}</code>, the first eight characters of the checksum'), ('SHA-256 checksum', f'<code class="long">{stamp}</code>')], label='About the file')
    body = f'''<h2 id="get">What you get</h2>
<p>One web page with everything inside it: the drone, the remote, three places to fly, all {COUNT} lessons and the sounds. It is not an installer. Nothing is added to your computer, and once you have the file it never needs the internet.</p>
{facts}
<h2 id="open">Open it on your computer</h2>
{steps([
    ('Save the file', 'Press the download button. If the browser asks whether to keep an HTML file, choose to keep it.'),
    ('Put it where you will find it', 'The desktop is fine. You can also copy it to a USB stick and take it to another computer.'),
    ('Double-click it', 'It opens in your default browser. If it opens in a text editor instead, right-click it, choose Open with, and pick Chrome or Edge.'),
    ('Fly', f'Choose <strong>Start guided flight</strong>. Hold {key("T")} for one second to take off, then follow the instructions on screen. Press {key("Esc")} to open the menu.')])}
<p>On a Chromebook, open the file from the Files app. We have not been able to test that ourselves, so tell us if it does not work.</p>
<h2 id="phone">On a phone or tablet</h2>
<p>Use the <a href="{app()}">version on this site</a>. It is the same simulator with two sticks on the glass. Phones often show a saved HTML file as a preview, where it cannot run.</p>
<h2 id="check">Will it run here?</h2>
<p>The simulator draws in 3D, so the browser needs WebGL 2 and should use the graphics chip. We test it in Chrome.</p>
<p class="able" role="status">With JavaScript switched on, this line checks the browser you are using now.</p>
<h2 id="saved">Where your progress is kept</h2>
<p>Finished lessons, stars and settings stay in your browser, on your computer. They are not sent anywhere. The saved file and this website keep separate records, so stars from one do not show in the other. Clearing the browser's site data clears them too, and a private window forgets them when you close it.</p>
<h2 id="verify">Check that the file is ours</h2>
<p>If someone else gave you the file, compare its checksum with the one above. They must be the same, letter for letter.</p>
{table(('System', 'Command'), [('Windows', '<code>certutil -hashfile mavic-3-flight-trainer.html SHA256</code>'), ('Mac', '<code>shasum -a 256 mavic-3-flight-trainer.html</code>'), ('Linux', '<code>sha256sum mavic-3-flight-trainer.html</code>')])}
<h2 id="questions">Questions</h2>
{qa([
    ('Is it safe?', f'It is a web page, so it runs inside your browser with the same limits as any other page. There is no installer, no advertising and no tracking in it, and the source is on <a class="inline" href="{REPO}" rel="noopener">GitHub</a>.'),
    ('Why is it an HTML file and not an app?', 'One file works on every computer with a modern browser, and there is nothing to install or remove. The price is that the first start takes a few seconds.'),
    ('Does it work on a school computer?', 'You do not need administrator rights. The computer does need a browser with WebGL 2, and some schools block files from the internet. Try the online version first.'),
    ('How do I update it?', 'Download it again and replace the old file. Compare the version above with the one you have. Keep the same name and folder, because some browsers tie your progress to them.'),
    ('How do I remove it?', "Delete the file. To remove your progress as well, clear the site data for local files in the browser's settings."),
    ('Can I give it to my class?', 'Yes, copy it to as many computers as you like. It is free.')])}
<h2 id="changes">What changed</h2>
<p>Every change is listed with its date in the <a href="{REPO}/commits/main" rel="noopener">history on GitHub</a>.</p>
{note('Unofficial. Not made or endorsed by DJI.')}'''
    return (intro('Fly offline', 'Save all 16 lessons and three flying locations in a single HTML file. Open the file in your browser whenever you want to practise.',
                  f'<a class="btn" href="{BASE}{OFFLINE}" download>{ICON["download"]}<span>Download · {size / 1e6:.1f} MB</span></a>' + button('Fly online', app(), 'more'), 'place-lake')
            + f'<div class="wrap doc"><div class="prose">{body}</div></div>' + related('lessons/', 'rc-n1-simulator/', 'guides/drone-maneuvers/') + live())
