"""Fly Flight School in real time with keyboard or Chrome touchscreen input.

The debug view is read-only here. The pilot follows the trainer's suggestions
and uses the same controls as a learner, including for both camera exercises.
This slower, optional acceptance test runs outside the fast smoke-test matrix.
"""
import argparse
import json
from pathlib import Path
from time import monotonic

from playwright.sync_api import sync_playwright

OFFLINE = (Path(__file__).resolve().parents[1] / "Mavic 3 Flight Trainer.html").as_uri()
LESSONS = "remote hover yaw box1 box2 box3 nosein orbit eight roof atti rth cine street follow inspect".split()
STATE = """() => {
  const {L, S, D, APP, VIEW, COURSE, coachHint} = window.__T;
  const step = L.cur?.steps[L.step];
  const displayed = id => document.getElementById(id).innerText;
  return {
    id: L.cur?.id, index: L.step, steps: L.cur?.steps.length, title: step?.title,
    x: +D.pos.x.toFixed(2), height: +(D.pos.y-D.home.y).toFixed(2), z: +D.pos.z.toFixed(2),
    heading: +((D.yaw * 180 / Math.PI + 360) % 360).toFixed(1),
    tilt: +D.gimbal.toFixed(1), zoom: D.zoom,
    t: +L.t.toFixed(2), elapsed: +L.st.stepT.toFixed(2), course: COURSE.next,
    active: !APP.paused, crashed: D.crashed, crashReason: D.crashed ? D.crashReason : undefined, view: VIEW.mode, air: D.airborne,
    auto: D.auto?.type, motors: D.motors, mode: D.mode, control: step?.control,
    lift: step?.lift, cancel: step?.cancelReturn, home: step?.returnHome,
    target: document.querySelector('.lesson-target')?.id, hints: coachHint(),
    instruction: displayed('lSay'), progress: displayed('lProg'), warn: displayed('lWarn'),
    photos: APP.photos.length, done: Object.keys(S.done).filter(k => S.done[k]),
    result: document.querySelector('#modal:not([hidden]) .goals')?.innerText
  };
}"""


class Pilot:
    def __init__(self, page, touch, load_timeout):
        self.page, self.touch = page, touch
        self.load_timeout = load_timeout
        self.keys, self.fingers = set(), []
        self.session = page.context.new_cdp_session(page) if touch else None
        self.sticks = []
        self.actions = 0

    def tap(self, selector):
        item = self.page.locator(selector)
        item.tap() if self.touch else item.click()
        self.actions += 1

    def event(self, suffix, points):
        self.session.send("Input.dispatchTouchEvent", {"type": "touch" + suffix, "touchPoints": points})
        self.actions += 1

    def move(self, hints=(), strength=.76):
        if self.touch:
            points = []
            for index, (side, box) in enumerate(self.sticks):
                if not hints:
                    break
                direction = next((h for h in hints if h["s"] == side), {})
                reach = box["width"] * .35 * strength
                points.append({"id": index + 1,
                               "x": box["x"] + box["width"] / 2 + direction.get("x", 0) * reach,
                               "y": box["y"] + box["height"] / 2 - direction.get("y", 0) * reach})
            if points != self.fingers:
                self.event("End" if not points else "Move" if self.fingers else "Start", points)
                self.fingers = points
            return
        codes = {"L": (("a", "d"), ("s", "w")), "R": (("ArrowLeft", "ArrowRight"), ("ArrowDown", "ArrowUp"))}
        wanted = {codes[h["s"]][i][int(h[k] > 0)] for h in hints for i, k in enumerate("xy") if h.get(k)}
        for key in self.keys - wanted:
            self.page.keyboard.up(key)
        for key in wanted - self.keys:
            self.page.keyboard.down(key)
        self.actions += len(wanted ^ self.keys)
        self.keys = wanted

    def button(self, key, selector):
        self.move()
        if self.touch:
            self.tap(selector)
        else:
            self.page.keyboard.press(key)
            self.actions += 1

    def hold(self, key, selector, condition):
        self.move()
        if self.touch:
            # A cold world switch covers the flight controls until the city
            # finishes loading. Only hold a button that a finger can reach.
            self.page.wait_for_function("""id => {
              const b = document.querySelector(id), r = b.getBoundingClientRect();
              return r.width && b.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
            }""", arg=selector)
            box = self.page.locator(selector).bounding_box()
            assert box, "Missing " + selector
            self.event("Start", [{"id": 3, "x": box["x"] + box["width"]/2, "y": box["y"] + box["height"]/2}])
        else:
            self.page.keyboard.down(key)
            self.actions += 1
        try:
            self.page.wait_for_function(condition, timeout=12000)
        finally:
            if self.touch:
                self.event("End", [])
            else:
                self.page.keyboard.up(key)

    def react(self, s):
        control = s.get("control")
        name = s["id"]
        if s.get("cancel") or control == "btnPause":
            self.button("Space", "#btnPause")
        elif s.get("auto"):
            self.move()
        elif control == "modeBadge":
            mode = "N" if name == "remote" else "C"
            if self.touch:
                self.tap("#modeBadge")
                self.tap(f"[data-mode={mode}]")
            else:
                self.button("2" if mode == "N" else "1", "")
        elif control == "tiltSlider":
            self.move()
            if self.touch:
                self.page.locator("#tiltSlider").tap(position={"x": 12, "y": 15})
                self.actions += 1
            else:
                self.hold("e", "", "__T.D.gimbal < -45")
        elif control == "tiltCenter":
            self.button("f", "#tiltCenter")
            self.page.wait_for_function("__T.L.step === 8")
        elif control == "btnView":
            if self.touch:
                self.tap("#btnView")
                self.tap("#viewMenu [data-view=fpv]")
            else:
                self.button("c", "")
        elif name == "hover" and s["index"] == 0:
            if self.touch:
                self.tap("#btnCscAssist")
                self.page.wait_for_function("__T.D.motors")
            else:
                self.hold("x", "", "__T.D.motors")
        elif not s["air"] and (s.get("lift") or s.get("target") == "btnTakeoff"):
            self.hold("t", "#btnTakeoff", "__T.D.auto?.type === 'takeoff' || __T.D.airborne")
        elif s.get("home") and s["air"]:
            self.hold("h", "#btnRth", "__T.D.auto?.type === 'rth'")
        elif s.get("target") == "btnShutter":
            self.button("p", "#btnShutter")
            self.page.wait_for_function("n => __T.APP.photos.length > n", arg=s["photos"])
        else:
            self.move(s["hints"], 1 if name in ("remote", "hover") else .76)

    def fly(self, lesson, from_previous, url, out):
        name = LESSONS[lesson - 1]
        self.actions = 0
        page = self.page
        if from_previous:
            self.tap("#mBtns button.primary")
        else:
            # Background images can keep the load event pending after the
            # lesson is playable. Wait for its controls below instead.
            page.goto(f"{url}?debug&run={lesson}#lesson={lesson}", wait_until="domcontentloaded",
                      timeout=self.load_timeout)
        page.wait_for_function("id => window.__T?.L.cur?.id === id && !__T.APP.paused", arg=name, timeout=self.load_timeout)
        page.wait_for_function("""!document.querySelector('#app').classList.contains('hud-in')
                               && document.querySelector('#loader').hidden""", timeout=self.load_timeout)
        if not url.startswith("file:"):
            assert page.url.endswith("#lesson=" + str(lesson)), page.url
        if self.touch:
            self.sticks = [(side, page.locator("#touch" + side).bounding_box()) for side in "LR"]
            assert all(box for _, box in self.sticks)
        start = monotonic()
        states = []
        prefix = f"{lesson:02d}-{name}"
        try:
            while True:
                state = page.evaluate(STATE)
                state["wall"] = round(monotonic() - start, 2)
                state["actions"] = self.actions
                states.append(state)
                if state.get("result"):
                    assert name in state["done"] and not state["crashed"]
                    assert state["index"] == states[0]["steps"]
                    needed = {"cine": 1, "inspect": 3}.get(name, 0)
                    assert state["photos"] - states[0]["photos"] == needed
                    assert any(s["air"] for s in states) == (name != "remote")
                    landing = page.locator("#modal .goals li:last-child")
                    label = landing.locator("span").inner_text()
                    if label.startswith("Land within "):
                        target = float(label.split()[2])
                        actual = float(landing.locator("b").inner_text().split()[0])
                        earned = "on" in (landing.get_attribute("class") or "").split()
                        assert earned == (actual <= target), (label, actual, earned)
                    if name == "orbit":
                        assert min(s["height"] for s in states if s["index"] == 3) > 15
                    if name == "inspect":
                        assert all(s["height"] > 9 for s in states if 25 < s["x"] < 34)
                        assert all(s["view"] == "fpv" for s in states if s.get("target") == "btnShutter")
                    print(f"PASS {prefix}  {state['t']:.1f} s  {self.actions} control changes", flush=True)
                    break
                assert state["active"] and state["id"] == name and not state["crashed"], state
                assert state["wall"] < 520 and state["elapsed"] < 175, state
                self.react(state)
                page.wait_for_timeout(155)
        finally:
            self.move()
            if out:
                (out / f"{prefix}.json").write_text(json.dumps(states, ensure_ascii=False), encoding="utf-8")
                page.wait_for_timeout(1200)
                page.screenshot(path=out / f"{prefix}.jpg", quality=85)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("device", choices=["desktop", "mobile", "landscape"])
    parser.add_argument("--url", default=OFFLINE, help="Simulator page, without a fragment or query")
    parser.add_argument("--first", type=int, default=1)
    parser.add_argument("--last", type=int, default=16)
    parser.add_argument("--load-timeout", type=int, default=180, help="Seconds to allow for loading the simulator")
    parser.add_argument("--output", type=Path, help="Optional directory for flight traces and screenshots")
    args = parser.parse_args()
    assert 1 <= args.first <= args.last <= len(LESSONS)
    if args.output:
        args.output.mkdir(exist_ok=True, parents=True)
    touch = args.device != "desktop"
    width, height = {"desktop": (1366, 768), "mobile": (390, 844), "landscape": (844, 390)}[args.device]
    errors, failed = [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--mute-audio", "--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": width, "height": height}, has_touch=touch,
                                is_mobile=touch, offline=args.url.startswith("file:"))
        page.set_default_timeout(12000)
        page.add_init_script("""if (window === top) {
          const key = 'mavic3-trainer-v1';
          const prefs = JSON.parse(localStorage.getItem(key) || '{}');
          localStorage.setItem(key, JSON.stringify({...prefs, voice:false, quality:'low'}));
        }""")
        page.on("pageerror", lambda err: errors.append(str(err)))
        pilot = Pilot(page, touch, args.load_timeout * 1000)
        passed = False
        for lesson in range(args.first, args.last + 1):
            print(f"Flying {lesson} on {args.device}", flush=True)
            try:
                pilot.fly(lesson, passed, args.url, args.output)
                passed = True
            except Exception as exc:
                print(f"FAIL {lesson} {exc!r}", flush=True)
                failed.append(lesson)
                passed = False
        if not failed:
            pilot.tap("#mBtns button:last-child")
            page.wait_for_function("!document.querySelector('#menu').hidden")
            assert page.locator("#btnResume").is_hidden()
            if args.first == 1 and args.last == 16:
                assert page.locator("#launchTitle").inner_text() == "Course complete"
            page.reload(wait_until="domcontentloaded", timeout=pilot.load_timeout)
            page.wait_for_function("window.__T && !document.querySelector('#btnFree').disabled", timeout=pilot.load_timeout)
            saved = page.evaluate("Object.keys(__T.S.done).filter(id => __T.S.done[id])")
            assert set(LESSONS[args.first-1:args.last]) <= set(saved), saved
            print(f"After reload: {len(saved)} completed lessons", flush=True)
        browser.close()
    assert not (failed or errors), (failed, errors)


if __name__ == "__main__":
    main()
