"""Run the built trainer offline in Chrome. See README for prerequisites."""
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = (Path(__file__).resolve().parents[1] / "Mavic 3 Flight Trainer.html").as_uri()
# Step physics without waiting for a particular rendering frame rate.
STEP = """(frames) => {
  for (let i = 0; i < frames; ++i) __T.update(1/60, i/60);
}"""


def open_trainer(browser, errors, mobile=False):
    page = browser.new_page(viewport={"width": 390, "height": 844} if mobile
                            else {"width": 1280, "height": 720},
                            is_mobile=mobile, has_touch=mobile, offline=True)
    page.set_default_timeout(60000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.add_init_script("""localStorage.setItem('mavic3-trainer-v1',
      JSON.stringify({voice:false,quality:'medium'}))""")
    page.goto(URL + ("?debug&lesson=1" if mobile else "?debug"))
    page.wait_for_function("window.__T && !document.querySelector('#btnFree').disabled")
    return page


def desktop_flight(page):
    page.click("#btnStart")
    assert page.evaluate("__T.COACH.active")
    page.click("#btnHelp")
    assert page.evaluate("__T.APP.paused")
    page.click("#pClose")
    assert not page.evaluate("__T.APP.paused")
    # Run the real input handlers through the coach without moving the aircraft by hand.
    stages = page.evaluate("""() => {
      const advance = """ + STEP + """;
      function hold(code, frames) {
        window.dispatchEvent(new KeyboardEvent('keydown',{code}));
        advance(frames);
        window.dispatchEvent(new KeyboardEvent('keyup',{code}));
      }
      const t = __T, steps = [];
      hold('KeyT', 75);
      advance(150);
      steps.push(t.COACH.step);
      advance(270);
      steps.push(t.COACH.step);
      hold('KeyW', 24);
      advance(90);
      hold('ArrowUp', 155);
      advance(150);
      steps.push(t.COACH.step);
      hold('KeyT', 75);
      advance(720);
      return [steps, t.D.airborne, t.D.crashed, t.COACH.active];
    }""")
    assert stages == [[1, 2, 3], False, False, False], stages
    assert "First flight complete" in page.text_content("#mEyebrow")
    page.click("#mBtns .primary")
    assert page.evaluate("__T.D.locked")
    page.click("#lExit")
    assert not page.evaluate("__T.D.locked")
    result = page.evaluate("""() => Array.from(document.querySelectorAll('#lessonList button'), button => {
      const id = button.id.slice(4);
      __T.startLesson(id);
      __T.update(1/60, 0);
      return __T.L.cur?.id === id && !__T.APP.paused && !__T.D.crashed;
    })""")
    assert result == [True] * 13, result
    print("Passed guided first flight, help, motor unlock and all 13 lesson starts.")


def touch_flight(page):
    page.tap("#modeBadge")
    page.tap('[data-mode="N"]')
    page.wait_for_function("__T.L.step === 1")
    session = page.context.new_cdp_session(page)

    def hold(selector, frames, dx=0, dy=0):
        box = page.locator(selector).bounding_box()
        point = {"x": box["x"] + box["width"]/2 + dx,
                 "y": box["y"] + box["height"]/2 + dy}
        session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
        page.evaluate(STEP, frames)
        session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        page.evaluate(STEP, 25)

    hold("#touchL", 50, dy=-43)
    assert page.evaluate("__T.L.step") == 2
    hold("#touchL", 30, dy=43)
    for stick in ("#touchL", "#touchR"):
        if stick == "#touchR":
            hold(stick, 30, dy=-43)
            hold(stick, 30, dy=43)
        hold(stick, 30, dx=-43)
        hold(stick, 30, dx=43)
    assert page.evaluate("__T.L.step") == 6
    page.tap("#tiltSlider", position={"x": 10, "y": 15})
    page.wait_for_function("__T.L.step === 7")
    page.tap("#tiltCenter")
    page.evaluate(STEP, 120)
    assert page.evaluate("__T.L.step") == 8
    page.tap("#btnPause")
    page.wait_for_function("__T.S.done.remote")
    page.tap("#mBtns .primary")
    assert page.evaluate("__T.L.cur.id") == "hover"
    page.tap("#lExit")
    hold("#btnTakeoff", 75)
    page.evaluate(STEP, 240)
    assert page.evaluate("__T.D.airborne && __T.D.agl > .8")
    page.set_viewport_size({"width": 844, "height": 390})
    hold("#touchR", 60, dy=-35)
    assert page.evaluate("__T.D.pos.z < -1")
    print("Passed mobile lesson progression, takeoff and landscape stick input.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        errors = []
        browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
        for check in [desktop_flight, touch_flight]:
            page = open_trainer(browser, errors, mobile=check is touch_flight)
            check(page)
            page.close()
            assert not errors, errors[:2]
        browser.close()
