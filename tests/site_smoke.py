"""Open the built website in Chrome. Needs Playwright and Chrome: python tests/site_smoke.py [pages] [plain] [calm] [home] [navigation] [inner] [guides] [app]"""
import functools
import http.server
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "site"))
import pages  # noqa: E402

SIZES = [(360, 740), (390, 844), (768, 1024), (1024, 768), (1440, 900)]
LIST = pages.load()


class Handler(http.server.SimpleHTTPRequestHandler):
    """docs/ under the address GitHub Pages uses."""
    def log_message(self, *args):
        pass

    def translate_path(self, path):
        return super().translate_path("/" + path[len(pages.BASE):] if path.startswith(pages.BASE) else "/missing" + path)


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 64

    def handle_error(self, request, client_address):   # a browser that closes mid-download is not news
        pass


def tab(browser, errors, size, **options):
    context = browser.new_context(viewport={"width": size[0], "height": size[1]}, **options)
    page = context.new_page()
    page.on("pageerror", lambda e: errors.append(f"{page.url}: {e}"))
    page.on("console", lambda m: errors.append(f"{page.url}: {m.text}") if m.type == "error" else None)
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    return page


def scroll_through(page):
    page.evaluate("""async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * .8) { scrollTo({top:y, behavior:'instant'}); await new Promise(r => setTimeout(r, 60)); } }""")


def every_page(browser, address, errors):
    """No sideways scroll and no errors on any page at any size."""
    for size in SIZES:
        page = tab(browser, errors, size)
        for p in LIST:
            page.goto(address + p.file.replace("index.html", ""))
            scroll_through(page)
            wide = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            assert wide <= 0, f"/{p.slug} is {wide} px too wide at {size[0]}"
            clipped = page.evaluate("""() => [...document.querySelectorAll('.table,.g-way span')].filter(e => {
                if (e.matches('.table')) return e.scrollWidth > e.clientWidth + 1;
                const r = e.getBoundingClientRect(), row = e.parentElement.getBoundingClientRect();
                return r.left < row.left - 1 || r.right > row.right + 1;
            }).map(e => e.innerText.slice(0, 45))""")
            assert not clipped, f"/{p.slug} clips {clipped} at {size[0]}"
            assert page.locator("h1").count() == 1, f"/{p.slug} needs one h1"
        page.context.close()


def without_javascript(browser, address, errors):
    """Everything on the home page can be read, and nothing is pinned, when scripts do not run."""
    page = tab(browser, errors, (1440, 900), java_script_enabled=False)
    page.goto(address)
    for text in ["Learn to fly", "Front arms", "Pilot’s view", "Downtown", "Meet the remote", "Tilts the camera.", "The simulator runs with JavaScript", "Is it an FPV simulator?"]:
        assert any(item.is_visible() for item in page.get_by_text(text).all()), f"{text!r} is not visible without JavaScript"
    assert page.locator(".hero .btn").is_hidden()
    page.set_viewport_size({"width":360, "height":740})
    for a in page.locator(".bar li a, .foot-links li a:not(.quick-flight)").all():
        assert a.is_visible(), "Section and footer links need to work without JavaScript"
    page.set_viewport_size({"width":1440, "height":900})
    assert page.locator("#inside input").is_hidden()
    assert page.locator("#sticks .stick-map").is_visible()
    assert page.locator("#sticks button:visible").count() == 0
    assert page.locator(".pre .step p").evaluate_all("l => l.every(p => p.offsetHeight > 10)")
    assert page.locator(".place").nth(2).evaluate("e => getComputedStyle(e).position") == "relative"
    page.context.close()


def less_motion(browser, address, errors):
    page = tab(browser, errors, (1440, 900), reduced_motion="reduce")
    page.goto(address)
    scroll_through(page)
    assert page.locator("video").count() == 0, "a clip was added for someone who asked for less motion"
    assert page.locator(".pre").evaluate("e => e.offsetHeight") < 1000
    slider = page.locator("#inside input[type=range]")
    slider.focus()
    page.keyboard.press("Home")
    assert "assembly-000.webp" in page.locator(".build-film img").get_attribute("src")
    page.keyboard.press("End")
    assert "assembly-072.webp" in page.locator(".build-film img").get_attribute("src")
    page.locator(".step button").nth(2).click()
    assert page.locator(".step button[aria-pressed=true]").inner_text() == "Rear arms"
    page.context.close()


def check_stick_arms(page):
    """Each arm must reach the correct motor without losing the model's millimetre scale."""
    arms = page.locator("#sticks .stage").evaluate("""async stage => {
        const T = await import(stage.dataset.three);
        const {loadAircraft} = await import(stage.dataset.script);
        const {craft} = await loadAircraft(T, stage);
        const boxes = [];
        craft.updateMatrixWorld(true);
        craft.traverse(node => {
            if (!['arm_FR', 'arm_RR'].includes(node.name)) return;
            const box = new T.Box3().setFromObject(node, true);
            boxes.push([node.name, box.min.toArray(), box.max.toArray()]);
        });
        return boxes;
    }""")
    # Motor centres from the flight model, in metres. Allow for the shaft above the arm.
    for name, x, z in [("arm_FR", .16278, -.07478), ("arm_RR", .1298, .16772)]:
        pair = [(lo, hi) for part, lo, hi in arms if part == name]
        assert len(pair) == 2, arms
        for side in (-1, 1):
            assert any(lo[0] <= side * x <= hi[0] and lo[2] <= z <= hi[2]
                       and .08 < hi[0] - lo[0] < .18 for lo, hi in pair), (name, side, pair)


def home_works(browser, address, errors):
    """The preflight viewer, locations, the lesson map, the remote's parts and the keyboard."""
    page = tab(browser, errors, (1440, 900))
    page.goto(address)
    page.wait_for_load_state("load")
    assert page.locator(".bar .read").count() == 0
    pre = page.locator("#preflight")
    assert pre.evaluate("e => e.offsetHeight < innerHeight * 1.3")
    pre.scroll_into_view_if_needed()
    pre.get_by_role("button", name="Replay").wait_for(timeout=12000)
    assert pre.locator("video").evaluate("v => v.ended && v.currentTime > 2")
    assert pre.locator("button[aria-pressed=true]").inner_text() == "Pilot’s view"
    for index in [0, 2, 1, 3]:
        pre.locator(".step button").nth(index).click()
        assert pre.locator("picture").nth(index).evaluate("p => p.classList.contains('on')")
        assert pre.locator(".step button").nth(index).get_attribute("aria-pressed") == "true"
    pre.get_by_role("button", name="Replay").click()
    pre.get_by_role("button", name="Pause").click()
    assert pre.locator("video").evaluate("v => v.paused")
    assert pre.locator("video").evaluate("v => Math.abs(v.playbackRate - 0.65) < 0.001")
    pre.get_by_role("button", name="Play", exact=True).click()
    pre.get_by_role("button", name="Replay").wait_for(timeout=10000)
    check_stick_arms(page)
    # The controls work without starting a sequence or grabbing the page's arrow keys.
    demo = page.locator("#sticks")
    demo.scroll_into_view_if_needed()
    demo.locator(".flight-picks").wait_for()
    assert demo.locator("canvas").count() == 0
    for name, side, direction in [("Climb","L","up"), ("Turn","L","right"), ("Forward","R","up"), ("Slide","R","right")]:
        demo.get_by_role("button", name=name, exact=True).click()
        demo.locator(f".stick.active[data-pad={side}] .{direction}.held").wait_for()
        assert demo.locator(".stick.active").count() == 1
    page.keyboard.down("ArrowRight")
    demo.locator(".reply.good").wait_for()
    page.keyboard.down("w")
    assert demo.locator(".stick.active").count() == 2
    page.keyboard.up("w")
    page.keyboard.up("ArrowRight")
    assert demo.locator(".stick.active").count() == 0
    demo.get_by_role("button", name="Reset").click()
    page.get_by_role("group", name="Choose a location for free flight").get_by_role("button", name="Downtown").click()
    page.wait_for_function("document.querySelector('.place.active').id === 'city'")
    assert page.locator(".picks [aria-pressed=true]").inner_text() == "Downtown"
    assert page.locator(".place[inert]").count() == 2
    assert "city" in page.locator(".place.active a").get_attribute("href")
    page.locator(".units").get_by_role("button", name="Advanced").click()
    page.locator(".book li a").nth(8).focus()
    assert page.locator(".log .side figcaption").inner_text().startswith("Seven rings")
    page.get_by_role("button", name="Gimbal wheel").click()
    assert page.get_by_text("Tilts the camera.").is_visible() and not page.get_by_text("Climb, descend and turn.").is_visible()
    page.goto(address)
    page.keyboard.press("Tab")
    assert page.evaluate("document.activeElement.className") == "skip"
    page.context.close()
    # The menu on a phone: opens, closes with Escape and gives the focus back.
    page = tab(browser, errors, (390, 844), has_touch=True, is_mobile=True)
    page.goto(address)
    page.get_by_role("button", name="Menu").click()
    assert page.locator("#menu a").first.is_visible()
    page.keyboard.press("Escape")
    assert not page.locator("#menu a").first.is_visible()
    assert page.locator(".unfold").evaluate("e => e.offsetWidth >= 340 && e.offsetHeight >= 210")
    page.locator(".step button").nth(1).tap()
    assert page.locator(".step button[aria-pressed=true]").inner_text() == "Front arms"
    page.locator(".picks button").nth(1).tap()
    page.wait_for_function("document.querySelector('.place.active').id === 'lake'")
    page.context.close()


def navigation(browser, address, errors):
    """Common first visits, saved progress, and a real seek through the assembly movie."""
    page = tab(browser, errors, (1280, 800))
    page.set_default_timeout(16000)
    page.goto(address)
    assert page.locator(".hero .btn").get_attribute("href") == pages.BASE + "app/"
    assert page.locator(".top .utilities .launch").inner_text() == "Launch simulator"
    assert page.locator(".top .utilities .launch").get_attribute("href") == pages.BASE + "app/"
    assert page.locator(".hero .peek,.hero [href='#inside'],.home a[href$='/download/']").count() == 0
    assert "I wanted to learn how to fly a drone" in page.locator("#inside").inner_text()
    assert page.locator(".land .btn").get_attribute("href") == pages.BASE + "app/#fly=coach"
    assert page.locator(".foot-fly").count() == 0
    page.evaluate("window.scrollTo({top:document.body.scrollHeight,behavior:'instant'})")
    assert page.locator(".bar").bounding_box()["y"] < -50
    page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    assert page.locator(".foot .quick-flight").evaluate_all("els=>els.map(a=>a.hash)") == ["#fly=free&place=valley","#fly=race"]
    page.locator(".bar a[href='#inside']").click()
    clip = page.locator(".build-view video")
    page.wait_for_function("document.querySelector('.build-view video')?.currentTime > .02")
    page.wait_for_function("document.querySelector('.build-view video')?.ended")
    slider = page.locator(".build-controls input")
    slider.focus()
    page.keyboard.press("Home")
    for _ in range(24):
        page.keyboard.press("ArrowRight")
    page.wait_for_function("""() => {
        const v = document.querySelector('.build-view video');
        return v.paused && Math.abs(v.currentTime - 1) < .04 && !v.seeking;
    }""")
    page.locator(".build-play").click()
    page.wait_for_function("document.querySelector('.build-view video').currentTime > 1.04")
    page.locator(".build-play").click()
    assert clip.evaluate("v=>v.paused")
    page.locator(".story-link").click()
    divider = page.locator(".opening input[type=range]")
    divider.focus()
    page.keyboard.press("ArrowRight")
    assert divider.input_value() == "51"
    assert divider.evaluate("e => e.closest('.cmp').style.getPropertyValue('--at')") == "51%"
    # Search with punctuation, open a collapsed answer, and follow a keyboard result.
    page.keyboard.press("/")
    if not page.locator("#finder").is_visible():
        page.locator(".top .find-open").click()
    search = page.locator("#finder input")
    search.fill("won’t take off")
    page.locator(".matches a").first.wait_for()
    assert "faq/#start-" in page.locator(".matches a").first.get_attribute("href")
    search.press("Enter")
    page.locator(".qa details:target[open]").wait_for()
    assert "take off" in page.locator(".qa details:target summary").inner_text()
    # Press Down before the index arrives. A pilot on a slow link should not lose that key.
    page.evaluate("""() => {
        const fetch = window.fetch.bind(window);
        const ready = new Promise(done => { window.releaseTopics = done; });
        window.fetch = async (...args) => {
            if (String(args[0]).includes("topics.json")) await ready;
            return fetch(...args);
        };
    }""")
    page.locator(".lead .find-open").click()
    search.fill("keyboard")
    search.press("ArrowDown")
    page.evaluate("releaseTopics()")
    assert page.locator(".matches a:focus").get_attribute("href").endswith("controls/#keyboard")
    page.keyboard.press("Enter")
    page.wait_for_url("**/controls/#keyboard")
    page.keyboard.press("/")
    search.fill("lesson 12")
    page.wait_for_function("document.querySelector('.matches a')?.href.endsWith('lessons/#lesson-12')")
    search.press("Escape")
    assert page.locator("#finder").is_hidden()
    page.evaluate("localStorage.setItem('mavic3-trainer-v1', JSON.stringify({done:{remote:true,hover:true,yaw:true,box1:true}}))")
    page.goto(address)
    assert page.locator(".units [aria-pressed=true]").inner_text() == "Orientation"
    assert page.locator(".lesson-links .btn").get_attribute("href").endswith("#lesson=5")
    page.locator(".units button").nth(3).click()
    assert page.locator(".book .current li").first.get_attribute("data-n") == "14"
    page.goto(address + "lessons/#lesson-5")
    assert page.locator(".course-score progress").evaluate("e => e.value === 4 && e.max === 16")
    page.locator("#lesson-5 summary").click()
    assert page.locator("#lesson-5 dl").is_visible()
    page.context.close()

    phone = tab(browser, errors, (390, 844), has_touch=True, is_mobile=True, reduced_motion="reduce")
    phone.goto(address + "#inside")
    toggle = phone.locator(".bar .jump")
    phone.wait_for_function("document.querySelector('.bar [aria-current]')?.hash === '#inside'")
    assert toggle.get_attribute("aria-controls") == "section-links"
    toggle.tap()
    assert phone.locator(".bar [aria-current]").is_visible()
    phone.keyboard.press("End")
    assert phone.locator(".bar li a:focus").get_attribute("href") == "#specs"
    phone.keyboard.press("ArrowDown")
    assert phone.locator(".bar li a:focus").get_attribute("href") == "#preflight"
    phone.keyboard.press("Escape")
    assert toggle.evaluate("e=>e===document.activeElement && e.getAttribute('aria-expanded')==='false'")
    toggle.tap()
    phone.touchscreen.tap(170, 515)
    assert phone.locator("#section-links").is_hidden()
    toggle.tap()
    phone.locator(".bar [href='#remote']").tap()
    phone.wait_for_url("**/#remote")
    assert phone.locator("#section-links").is_hidden()
    footer = phone.locator(".foot-links").first
    footer.get_by_role("button").tap()
    assert footer.locator(".quick-flight").first.is_visible()
    footer.get_by_role("button").tap()
    assert footer.locator(".quick-flight").first.is_hidden()
    phone.goto(address + "guides/")
    phone.locator(".topics").get_by_text("Equipment", exact=True).tap()
    assert phone.locator(".library .reading li:visible").count() == 2
    phone.locator(".topics").get_by_text("All guides", exact=True).tap()
    assert phone.locator(".library .reading li:visible").count() >= 10
    phone.goto(address + "guides/first-drone-flight/")
    phone.locator(".toc-toggle").tap()
    phone.locator(".toc a").first.tap()
    assert not phone.locator(".toc a").first.is_visible()
    phone.goto(address + "features/#sensing")
    for w in (320,390,768,1440):
        phone.set_viewport_size({"width":w,"height":844})
        assert phone.locator(".sensor-plan").evaluate("""el => {
            const frame = el.getBoundingClientRect();
            const label = el.querySelector('.lab').getBoundingClientRect();
            return label.width < frame.width * .36 && label.left >= frame.left && label.height > 7;
        }"""), f"Oversized or invisible sensor labels at {w}"
    # Short landscape phones should show the aircraft between two reachable thumbsticks.
    phone.set_viewport_size({"width": 568, "height": 320})
    phone.goto(address + "#sticks")
    phone.locator("#sticks .try-btn").tap()
    phone.locator("#sticks .stage.live canvas").wait_for()
    phone.wait_for_function("""() => {
        const limit = document.querySelector('.bar').getBoundingClientRect().bottom;
        const [left, right] = [...document.querySelectorAll('#sticks .stick')].map(el => el.getBoundingClientRect());
        const frame = document.querySelector('#sticks .stage').getBoundingClientRect();
        const heading = document.querySelector('#sticks h2').getBoundingClientRect();
        const picks = document.querySelector('#sticks .flight-picks').getBoundingClientRect();
        return (heading.bottom <= limit || heading.top >= limit) && picks.top >= limit
            && [left, right].every(r => r.top >= limit && r.bottom <= innerHeight)
            && frame.top + frame.height * .2 > limit && frame.bottom - frame.height * .1 < innerHeight
            && left.right < innerWidth / 2 && right.left > innerWidth / 2;
    }""", timeout=5000)
    phone.context.close()


def inner_pages(browser, address, errors):
    """The stick demo, the sensor drawing, your stars on the lessons page and the device check."""
    page = tab(browser, errors, (1440, 900))
    page.goto(address + "controls/")
    stick, says, height = page.locator(".fly .stick[data-pad=R]"), page.locator(".fly .says b"), page.locator(".fly .says .mono")
    stick.focus()
    page.keyboard.down("ArrowRight")
    page.wait_for_function("document.querySelector('.fly .says b').textContent.startsWith('Roll right')")
    page.keyboard.up("ArrowRight")
    page.get_by_role("button", name="Turn it to face you").click()
    page.get_by_role("button", name="Turn it away from you").wait_for()
    page.wait_for_timeout(2500)
    stick.focus()
    page.keyboard.down("ArrowRight")
    page.wait_for_function("document.querySelector('.fly .says b').textContent.includes('your left')")
    page.keyboard.up("ArrowRight")
    low = height.inner_text()
    page.keyboard.down("KeyW")
    page.wait_for_timeout(500)
    page.keyboard.up("KeyW")
    assert height.inner_text() != low and says.inner_text(), "the drone did not climb"
    # At laptop widths no two labels on the remote should cover one another.
    page.set_viewport_size({"width": 1024, "height": 768})
    assert page.locator(".parts").first.evaluate("""e => {
        const labels = [...e.querySelectorAll('li')].map(el => el.getBoundingClientRect());
        return labels.every((a, i) => labels.slice(i + 1).every(b =>
            b.left >= a.right || b.right <= a.left || b.top >= a.bottom || b.bottom <= a.top));
    }""")
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(address + "features/")
    assert page.locator(".mode-say.n").is_visible() and not page.locator(".mode-say.s").is_visible()
    page.get_by_role("radio", name="Sport").check(force=True)
    assert page.locator(".mode-say.s").is_visible() and page.locator(".sensor-plan .stop.s").is_visible() and not page.locator(".mode-say.n").is_visible()
    page.evaluate("localStorage.setItem('mavic3-trainer-v1', JSON.stringify({done: {remote: true}, stars: {remote: 2}, best: {remote: 61.9}}))")
    page.goto(address + "lessons/")
    assert page.locator("#lesson-1 .yours").inner_text() == "You have 2 of 3 stars, best time 1:01."
    assert page.get_by_role("link", name="Carry on with lesson 2").get_attribute("href").endswith("#lesson=2")
    page.goto(address + "faq/#devices")
    page.wait_for_function("document.querySelector('.check').classList.contains('ran')")
    page.context.close()

    page = tab(browser, errors, (320, 700), is_mobile=True, has_touch=True, reduced_motion="reduce")
    for slug in ("controls/", "uk/"):
        page.goto(address + slug)
        page.locator(".bar button.jump").tap()
        page.locator(".bar a[href='#sticks']").tap()
        page.wait_for_url("**/#sticks")
        page.locator(".fly .ground img").scroll_into_view_if_needed()
        assert page.locator(".fly").evaluate("""e => {
            const map = e.querySelector('.ground img'), field = e.querySelector('.field'),
                  shadow = e.querySelector('.shade'), drone = e.querySelector('.craft');
            return map.offsetWidth >= field.clientWidth && map.offsetHeight >= field.clientHeight &&
                   shadow.offsetHeight === drone.offsetHeight && drone.offsetHeight > 0;
        }"""), "The practice field lost its photo or the shadow no longer matches the drone"
    page.set_viewport_size({"width": 1100, "height": 740})
    page.locator(".fly .stick[data-pad=R]").focus()
    page.keyboard.down("ArrowRight")
    page.wait_for_function("""() => {
        const field = document.querySelector('.field'), r = field.getBoundingClientRect();
        return field.querySelector('.craft').getBoundingClientRect().x > r.x + r.width * .76;
    }""")
    page.keyboard.up("ArrowRight")
    page.set_viewport_size({"width": 320, "height": 700})
    page.wait_for_function("""() => {
        const field = document.querySelector('.field'), r = field.getBoundingClientRect(),
              drone = field.querySelector('.craft').getBoundingClientRect();
        return drone.left >= r.left && drone.right <= r.right && drone.top >= r.top && drone.bottom <= r.bottom;
    }""", timeout=5000)
    page.context.close()


def guides_work(browser, address, errors):
    """The drills fly and stop, the sticks follow the chosen mode, and a controller shows up in the check."""
    page = tab(browser, errors, (1440, 900))
    page.goto(address + "guides/drone-maneuvers/")
    drill = page.locator("#drill-2")
    drill.get_by_role("button", name="Watch the sticks").click()
    knob = drill.locator(".gate[data-s=L] .knob")
    page.wait_for_function("e => /translate\\(\\S+ -1\\d/.test(e.getAttribute('transform') || '')", arg=knob.element_handle())   # climbing: the left stick is up
    assert drill.locator(".gate[data-s=R] .knob").get_attribute("transform") == "translate(0.0 0.0)", "the right stick moved in a climb"
    assert drill.locator(".plan").evaluate("e => e.classList.contains('flying')")
    page.locator("#drill-9").get_by_role("button", name="Watch the sticks").click()   # a second one stops the first
    assert not drill.locator(".plan").evaluate("e => e.classList.contains('flying')")
    page.locator("#drill-9").get_by_role("button", name="Stop").click()
    assert page.locator("#drill-9 .plan .trail").get_attribute("d") == ""

    page.goto(address + "guides/mode-1-vs-mode-2/")
    left, right = page.locator(".stick[data-pad=L]"), page.locator(".stick[data-pad=R]")
    moved = "([e, i]) => new DOMMatrix(getComputedStyle(e.firstElementChild).transform)[i ? 'f' : 'e']"
    page.get_by_role("button", name="Mode 1").click()   # shows a climb at once
    assert "forward and back" in left.get_attribute("aria-label").lower() and "climb" in right.get_attribute("aria-label").lower()
    page.wait_for_timeout(500)
    assert right.evaluate(moved.replace("([e, i])", "e").replace("[i ? 'f' : 'e']", ".f")) < -10, "Mode 1 should climb with the right stick"
    assert "right stick, up" in page.locator(".told").inner_text()
    page.get_by_role("button", name="Mode 2").click()
    page.wait_for_timeout(2600)
    left.focus()
    page.keyboard.down("KeyW")
    page.wait_for_function("parseFloat(document.querySelector('.modes .read').textContent.slice(2)) > 1.5")   # W climbs in Mode 2
    page.keyboard.up("KeyW")

    context = browser.new_context(viewport={"width": 1440, "height": 900})
    context.add_init_script("""const pad = { id: 'Test pad (STANDARD GAMEPAD Vendor: 0000 Product: 0000)', index: 0, axes: [0, -1, .5, 0], buttons: [], connected: true };
        navigator.getGamepads = () => window.__in ? [pad] : [null]; window.__plug = () => { window.__in = true; dispatchEvent(new Event('gamepadconnected')); };""")
    page = context.new_page()
    page.on("pageerror", lambda e: errors.append(f"{page.url}: {e}"))
    page.goto(address + "rc-n1-simulator/")
    assert page.locator(".pads .found").inner_text().startswith("Nothing seen yet")
    page.evaluate("__plug()")
    page.wait_for_function("document.querySelector('.pads .found').textContent.startsWith('Seen: Test pad.')")
    assert page.locator(".pads .knob").first.get_attribute("transform") == "translate(0 -26)"
    context.close()

    page = tab(browser, errors, (390, 844), has_touch=True, is_mobile=True)
    page.goto(address + "guides/atti-mode/")
    page.locator(".g-ring .g-btn").tap()
    # With the sticks released the wind blows down and to the right, in screen coordinates.
    page.wait_for_function("""() => {
        const box = document.querySelector('.g-sky'), a = box.getBoundingClientRect(),
              d = box.querySelector('picture').getBoundingClientRect();
        return d.x + d.width / 2 > a.x + a.width / 2 + 3 && d.y + d.height / 2 > a.y + a.height / 2 + 1;
    }""", timeout=10000)
    page.goto(address + "download/")
    assert "WebGL" in page.locator(".able").inner_text()
    page.context.close()


def hosted_app(browser, address, errors):
    """The page visitors really use: scripts, textures and sounds loaded as separate files, opened from a website link."""
    page = tab(browser, errors, (1280, 720))
    page.set_default_timeout(90000)
    page.add_init_script("localStorage.setItem('mavic3-trainer-v1', JSON.stringify({voice: false, quality: 'medium'}))")
    # A truncated script must leave the chosen lesson identifiable. Trying
    # again should reload that exact link with the real scripts and assets.
    page.route("**/files/trainer.*.js", lambda route: route.fulfill(content_type="application/javascript", body=""), times=1)
    page.goto(address + "app/?debug#lesson=2")
    assert page.locator("#launchTitle").text_content() == "Take off and hover"
    assert not page.locator("#btnStart").is_visible()
    page.locator("#bootStatus button").click()
    page.wait_for_function("window.__T && __T.L.cur && __T.L.cur.id === 'hover'")
    assert page.url.endswith("#lesson=2")
    page.context.close()


PARTS = {"pages": every_page, "plain": without_javascript, "calm": less_motion, "home": home_works, "navigation": navigation, "inner": inner_pages, "guides": guides_work, "app": hosted_app}

if __name__ == "__main__":
    server = Server(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT / "docs")))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    address, errors = f"http://127.0.0.1:{server.server_address[1]}{pages.BASE}", []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] if "--software" in sys.argv else [])
        for name in [a for a in sys.argv[1:] if not a.startswith("-")] or PARTS:
            PARTS[name](browser, address, errors)
            assert not errors, "\n".join(errors[:10])
            print(name, "passed", flush=True)
        browser.close()
