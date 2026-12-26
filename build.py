# Builds everything GitHub Pages serves from docs/:
#   - the hosted simulator: docs/app/ (a small page plus cached scripts, models and textures)
#   - the offline simulator: one double-clickable HTML file at the root with all of that inside it, and the same file in docs/download/
#   - the website: the pages registered in site/
import base64, hashlib, json, pathlib, re, sys, time
ROOT = pathlib.Path(__file__).parent
SRC = ROOT / 'src'
ASSETS = ROOT / 'docs' / 'assets'
APP = ROOT / 'docs' / 'app'
MIME = {'.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg',
        '.glb': 'model/gltf-binary', '.m3d': 'application/octet-stream', '.bin': 'application/octet-stream', '.hdr': 'application/octet-stream', '.woff2': 'font/woff2'}
INCLUDE = re.compile(r'^(?:/\* @include (\S+) \*/|// @include (\S+))\n', re.M)
IMPORT_MAP = '<script type="importmap">{"imports":{"three":"./vendor/three.module.min.js"}}</script>'
IMPORT = "import * as THREE from 'three';"


def text(path):
    return path.read_text(encoding='utf-8')


def source():
    """src/app.html with its script and style parts put back in place."""
    return INCLUDE.sub(lambda m: text(SRC / (m[1] or m[2])), text(SRC / 'app.html'))


def write(target, payload):
    """Replace a file only when it changed. A browser or indexer may briefly hold the previous build open."""
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.is_file() and target.read_bytes() == payload:
        return
    tmp = target.with_name(target.name + '.tmp')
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


def content(file):
    data = file.read_bytes()
    return data.replace(b'\r\n', b'\n') if file.suffix in ('.svg', '.js') else data


def embed(file):
    return f'data:{MIME[file.suffix]};base64,' + base64.b64encode(content(file)).decode('ascii')


def fill(body, token, value):
    if token not in body:
        raise ValueError(f'Missing token {token}')
    return body.replace(token, value)


def link_assets(body, resolve):
    """Point every ./textures, ./models and ./sound reference at resolve(file)."""
    seen = set()
    def one(m):
        file = SRC / m[1]
        if not file.is_file():
            raise ValueError(f'Missing asset {m[1]}')
        seen.add(file)
        return resolve(file)
    body = re.sub(r'\./((?:textures|models|sound)/[\w.-]+\.\w+)', one, body)
    return body, seen


def typeface(body):
    """Use the website's font as soon as its files are in docs/assets/fonts (same names as in site/layout.py). Until then, Manrope."""
    folder = ASSETS / 'fonts'
    if (folder / 'wix-madefor-display-latin.woff2').is_file():
        body = body.replace('font-family:Manrope;src:url(fonts/manrope.woff2) format("woff2");font-weight:200 800',
                            'font-family:"Wix Madefor Display";src:url(fonts/wix-madefor-display-latin.woff2) format("woff2");font-weight:400 800')
        body = re.sub(r'\bManrope, ?', '"Wix Madefor Display",', body)   # the tokens, and text painted on canvases
    if (folder / 'b612-mono.woff2').is_file():
        body = fill(body, '--key-font:var(--flight-font)', '--key-font:"Trainer Symbols","B612 Mono",monospace')
        body = body.replace('/* Arrows and the star', '@font-face{font-family:"B612 Mono";src:url(fonts/b612-mono.woff2) format("woff2");font-display:swap}\n/* Arrows and the star', 1)
    return body


def fonts(body, resolve):
    """launch.css names its fonts as fonts/<file>, beside itself. Point each at resolve(file)."""
    return re.sub(r'url\(fonts/([\w.-]+)\)', lambda m: f'url({resolve(ASSETS / "fonts" / m[1])})', body)


def page(body):
    head_end = body.index('</style>') + len('</style>')
    return ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
            '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
            + body[:head_end] + '\n</head>\n<body>\n' + body[head_end:] + '\n</body>\n</html>\n').encode('utf-8')


def offline(body):
    """Everything in one file that also works from file://, where modules cannot be imported from disk."""
    body = fonts(body, embed)
    body = fill(body, '../docs/assets/logo.svg', embed(ASSETS / 'logo.svg'))
    body, _ = link_assets(body, embed)
    vendor = text(SRC / 'vendor/three.module.min.js')
    if '</script' in vendor.lower() or '<!--' in vendor:
        raise ValueError('Unsafe raw text in the bundled Three.js module')
    body = fill(body, IMPORT_MAP, '<script type="text/plain" id="threeSource">' + vendor + '</script>')
    return page(fill(body, IMPORT, """window.trainerLoaded = true;
const threeSource = document.getElementById('threeSource');
const moduleUrl = URL.createObjectURL(new Blob([threeSource.textContent], {type:'text/javascript'}));
threeSource.remove();
const THREE = await import(moduleUrl).finally(() => URL.revokeObjectURL(moduleUrl));"""))


def hosted(body):
    """A light page. Scripts, models and textures sit beside it under names that change with their content."""
    files = {}
    def publish(name, data):
        stem, dot, ext = name.rpartition('.')
        out = f'{stem}.{hashlib.sha256(data).hexdigest()[:10]}.{ext}'
        files[out] = data
        return out
    body = fonts(body, lambda f: f'../assets/fonts/{f.name}')
    body = fill(body, '../docs/assets/logo.svg', '../assets/logo.svg')
    three = publish('three.js', content(SRC / 'vendor/three.module.min.js'))
    start = body.index('<script type="module">') + len('<script type="module">')
    end = body.index('</script>', start)
    script = fill(body[start:end], IMPORT, f"import * as THREE from './{three}';\nwindow.trainerLoaded = true;")
    linked = {}
    # Paths inside the script are fetched relative to the page, not to the script.
    script, seen = link_assets(script, lambda f: linked.setdefault(f, 'files/' + publish(f.name, content(f))))
    main = publish('trainer.js', script.lstrip('\n').encode('utf-8'))
    body = body[:start] + body[end:]
    body = fill(body, '<script type="module"></script>', f'<script type="module" src="files/{main}"></script>')
    body = fill(body, IMPORT_MAP, f'<link rel="modulepreload" href="files/{three}">')
    body, _ = link_assets(body, lambda f: linked.setdefault(f, 'files/' + publish(f.name, content(f))))
    folder = APP / 'files'
    for name, data in files.items():
        write(folder / name, data)
    for old in folder.iterdir():   # drop the previous build's files
        if old.name not in files:
            old.unlink()
    return page(body), sum(map(len, files.values()))


def main():
    sys.path.insert(0, str(ROOT / 'site'))
    import pages, maneuvers, layout
    body = source()
    for token, value in [('/* shared launch styles */', text(ASSETS / 'launch.css')), ('/* maneuver styles */', maneuvers.CSS),
                         ('/* maneuver drawings */ {}', json.dumps({k: maneuvers.svg(k) for k in maneuvers.DRAWINGS}))]:
        body = fill(body, token, value)
    body = typeface(body)
    single = offline(body)
    write(ROOT / 'Mavic 3 Flight Trainer.html', single)
    write(ROOT / 'docs' / layout.OFFLINE, single)   # what the website's download links give people
    light, rest = hosted(body)
    write(APP / 'index.html', light)
    print(f'built simulator: offline {len(single) / 1e6:.2f} MB, hosted page {len(light) / 1e3:.0f} kB plus {rest / 1e6:.2f} MB of files')
    pages.build(ROOT / 'docs', len(single))


if __name__ == '__main__':
    main()
