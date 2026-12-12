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
    page.keyboard.press("b")
    assert page.evaluate("__T.VIEW.clean && __T.VIEW.mode === 'fpv' && !__T.COURSE.group.visible")
    assert not page.is_visible("#topbar") and not page.is_visible("#rcWrap")
    page.keyboard.press("Escape")
    assert page.evaluate("!__T.VIEW.clean && __T.VIEW.mode === 'chase' && !__T.APP.paused")
    assert page.evaluate("__T.trees.every(t => !__T.nearRoad(t.x, t.z, t.cr))")
    result = page.evaluate("""() => Array.from(document.querySelectorAll('#lessonList button'), button => {
      const id = button.id.slice(4);
      __T.startLesson(id);
      __T.update(1/60, 0);
      return __T.L.cur?.id === id && !__T.APP.paused && !__T.D.crashed;
    })""")
    assert result == [True] * 13, result
    print("Passed guided first flight, help, motor unlock and all 13 lesson starts.")


def control_response(page):
    # Compare equal real-time inputs at different rendering rates, in still air.
    results = page.evaluate("""() => {
      const t = __T, d = t.D;
      t.S.wind = 0;
      function run(hz, mode, code, duration, sensitivity = 75) {
        t.startFree();
        d.mode = mode;
        d.pos.y = 15;
        d.airborne = d.motors = true;
        d.spool = 1;
        t.S.sensitivity = sensitivity;
        function step(seconds) {
          for(let i=0; i<Math.round(hz*seconds); i++) t.update(1/hz,i/hz);
        }
        step(2);
        t.keys.add(code);
        step(duration);
        t.keys.clear();
        const x = d.pos.x, angle = d.yaw;
        step(4);
        return {x, coast:d.pos.x-x, angle, turn:(d.yaw-angle)*180/Math.PI,
                speed: Math.hypot(d.vel.x,d.vel.z), crashed:d.crashed};
      }
      return [30,60,120].map(hz => ({
        left:run(hz,'N','ArrowLeft',1), right:run(hz,'N','ArrowRight',1),
        yaw:run(hz,'N','KeyD',.5), soft:run(hz,'N','ArrowRight',1,50),
        cine:run(hz,'C','ArrowLeft',1), sport:run(hz,'S','ArrowLeft',1)
      }));
    }""")
    for movements in results:
        left, right = movements["left"], movements["right"]
        assert all(not m["crashed"] and m["speed"] < .05 for m in movements.values()), movements
        assert -2.6 < left["coast"] < 0 and 0 < right["coast"] < 2.6, movements
        assert abs(left["coast"] + right["coast"]) < .1, movements
        assert 0 < movements["soft"]["x"] < right["x"], movements
        assert 0 < movements["yaw"]["turn"] < 4, movements
        assert abs(movements["cine"]["coast"]) < 1.2, movements
        assert abs(movements["sport"]["coast"]) < 3.6, movements
    print("Passed camera mode, tree clearance and GPS release at 30, 60 and 120 Hz.")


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
    page.tap("#btnClean")
    assert page.evaluate("__T.VIEW.clean && __T.VIEW.mode === 'fpv'")
    hold("#touchR", 60, dy=-35)
    assert page.evaluate("__T.VIEW.clean && __T.INP().pit === 0")
    page.touchscreen.tap(420, 190)
    assert page.evaluate("!__T.VIEW.clean && __T.VIEW.mode === 'chase'")
    assert page.evaluate("__T.D.pos.z < -1")
    print("Passed mobile lesson progression, takeoff and landscape stick input.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        errors = []
        browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
        for check in [desktop_flight, touch_flight]:
            page = open_trainer(browser, errors, mobile=check is touch_flight)
            check(page)
            if check is desktop_flight:
                control_response(page)
            page.close()
            assert not errors, errors[:2]
        browser.close()
