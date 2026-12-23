# Builds everything GitHub Pages serves from docs/:
#   - the simulator: src/app.html wrapped into a standalone page (docs/app/ and a double-clickable copy at the root)
#   - the website: the pages defined in site/pages.py
import base64, json, pathlib, sys, time
ROOT = pathlib.Path(__file__).parent
sys.path.insert(0, str(ROOT / 'site'))
import maneuvers, pages
body = (ROOT / 'src' / 'app.html').read_text(encoding='utf-8')
# The downloadable trainer and hosted copy are identical and work offline.
assets = ROOT / 'docs' / 'assets'
def embed(file, mime):
    data = file.read_bytes()
    if mime in ('text/javascript', 'image/svg+xml'):
        data = data.replace(b'\r\n', b'\n')
    return 'data:' + mime + ';base64,' + base64.b64encode(data).decode('ascii')

for token, text in [('/* shared launch styles */', (assets / 'launch.css').read_text(encoding='utf-8')),
                    ('/* maneuver styles */', maneuvers.CSS),
                    ('/* maneuver drawings */ {}', json.dumps({k: maneuvers.svg(k) for k in maneuvers.DRAWINGS}))]:
    if token not in body:
        raise ValueError(f'Missing token {token}')
    body = body.replace(token, text)
for token, file, mime in [
    ('fonts/manrope.woff2', assets / 'fonts/manrope.woff2', 'font/woff2'),
    ('../docs/assets/logo.svg', assets / 'logo.svg', 'image/svg+xml'),
    *((f'./textures/{name}.webp', ROOT / f'src/textures/{name}.webp', 'image/webp') for name in ('alpine', 'trees', 'grass', 'place-valley', 'place-lake', 'place-city')),
    ('./vendor/three.module.min.js', ROOT / 'src/vendor/three.module.min.js', 'text/javascript'),
]:
    if token not in body:
        raise ValueError(f'Missing asset reference {token}')
    body = body.replace(token, embed(file, mime))
head_end = body.index('</style>') + len('</style>')
page = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
        + body[:head_end] + '\n</head>\n<body>\n' + body[head_end:] + '\n</body>\n</html>\n')
standalone = ROOT / 'Mavic 3 Flight Trainer.html'
app = ROOT / 'docs' / 'app' / 'index.html'
app.parent.mkdir(parents=True, exist_ok=True)
payload = page.encode('utf-8')
for target in (standalone, app):
    if target.is_file() and target.read_bytes() == payload:
        continue
    # A browser or file indexer may briefly hold a handle to the previous build.
    tmp = target.with_suffix('.html.tmp')
    try:
        tmp.write_bytes(payload)
        for attempt in range(6):
            try:
                tmp.replace(target)
                break
            except PermissionError:
                if attempt == 5:
                    raise
                time.sleep(.05 * 2**attempt)
    finally:
        tmp.unlink(missing_ok=True)
print('built simulator', len(payload), 'bytes')

pages.build(ROOT / 'docs')
