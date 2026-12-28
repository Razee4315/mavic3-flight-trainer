"""Run the built trainer offline in Chrome. See README for prerequisites.

Run everything, or name the parts you want: python tests/smoke.py desktop places coach touch saved recovery layout
"""
import json
import sys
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
      // React to the next instruction after a quarter of a second.
      function follow(cue, code, limit) {
        if (t.COACH.cue !== cue) throw Error('Expected ' + cue + ', saw ' + t.COACH.cue);
        window.dispatchEvent(new KeyboardEvent('keydown',{code}));
        for (let i=0; i<limit && t.COACH.cue === cue; i++) advance(1);
        advance(15);
        window.dispatchEvent(new KeyboardEvent('keyup',{code}));
      }
      follow('up', 'KeyW', 240);
      advance(90);
      follow('forward', 'ArrowUp', 420);
      if (t.D.pos.z > -11.8) throw Error('Gate credited too soon');
      steps.push(t.COACH.step);
      follow('return', 'KeyH', 120);
      advance(1200);
      return [steps, t.D.airborne, t.D.crashed, t.COACH.active];
    }""")
    assert stages == [[1, 2, 3], False, False, False], stages
    assert "First flight complete" in page.text_content("#mEyebrow")
    page.click("#mBtns .primary")
    assert page.evaluate("__T.D.locked")
    page.click("#lExit")
    assert not page.evaluate("__T.D.locked")
    page.click('.quick-views [data-view="fpv"]')
    assert page.evaluate("__T.VIEW.mode === 'fpv'") and page.is_visible("#btnCamToggle")
    page.click("#btnCamToggle")
    page.click("#tiltDown")
    page.evaluate(STEP, 180)
    assert page.evaluate("__T.D.gimbal < -89")
    page.click("#tiltCenter")
    page.evaluate(STEP, 180)
    assert page.evaluate("Math.abs(__T.D.gimbal) < 1")
    page.keyboard.press("Escape")
    assert not page.is_visible("#touchTilt")
    for level in (7, 1):
        page.click("#zoomCycle")
        page.click(f'#zoom [data-z="{level}"]')
        assert page.evaluate("__T.D.zoom") == level
    for mode in ("pilot", "cine", "chase"):
        page.click("#btnView")
        page.click(f'#viewMenu [data-view="{mode}"]')
        assert page.evaluate("__T.VIEW.mode") == mode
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
    assert result == [True] * 16, result
    print("Passed guided first flight, help, motor unlock and all 16 lesson starts.")


def remote_and_sound(page):
    # Test the real controls and decoders in the standalone page, including file://.
    page.evaluate("__T.startLesson('remote')")
    page.wait_for_function(SETTLED)
    widths = []
    for size in ("Auto", "Large", "Small"):
        assert page.inner_text("#rcSize span") == size
        widths.append(page.locator("#rcWrap").bounding_box()["width"])
        page.click("#rcSize")
    assert widths[1] > widths[0] > widths[2], widths
    page.keyboard.down("w")
    page.wait_for_function("__T.RC.movement.L.visible")
    page.keyboard.up("w")
    page.wait_for_function("!__T.RC.movement.L.visible")
    for place in ("valley", "lake", "city"):
        page.evaluate("place => { __T.S.place = place; __T.startFree(); }", place)
        page.wait_for_function("place => __T.audio()?.loops[place]?.source.buffer.duration > 7", arg=place)
        assert page.evaluate("!__T.APP.lost && !__T.renderer.getContext().isContextLost()")
    assert page.evaluate("__T.audio().loops.rotor.source.buffer.duration > 2")
    page.evaluate("""() => {
      __T.S.place = 'valley'; __T.startFree();
      __T.S.quality = 'low'; __T.applyQuality(); __T.tick(1/60,1);
    }""")
    assert not page.evaluate("__T.apron.mesh.visible")
    page.evaluate("__T.S.quality = 'medium'; __T.applyQuality()")
    page.wait_for_function("__T.apron.mesh.visible && __T.apron.mesh.count > 0")
    print("Passed remote sizing, stick feedback, offline sound decoding and grass quality switching.")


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


def places(page):
    # The picker opens, downtown builds behind the loader, and its traffic and people move.
    page.click("#btnFree")
    page.click('#placeList [data-place="city"]')
    # The first visit links a second set of shaders. Software GL on a shared
    # runner can take longer than the default wait for a single interaction.
    page.wait_for_function("document.querySelector('#loader').hidden && __T.WORLD.key === 'city'", timeout=120000)
    city = page.evaluate("""() => {
      const t = __T, c = t.CITY, before = c.cars.map(v => v.s), walk = c.people.map(p => [p.x, p.z]);
      for (let i = 0; i < 60 * 40; i++) c.update(1/60);
      // Same-lane cars must never overlap, even after a full signal cycle.
      const near = c.cars.some((a, i) => c.cars.some((b, j) => j > i && Math.abs(Math.cos(a.yaw - b.yaw)) > .99 &&
        Math.hypot(a.x - b.x, a.z - b.z) < (a.len + b.len) / 2 - 1.2 && Math.abs((a.x - b.x) * Math.cos(a.yaw) - (a.z - b.z) * Math.sin(a.yaw)) < 1));
      return {cars: c.cars.length, driven: c.cars.filter((v, i) => v.s !== before[i]).length, near,
              walked: c.people.filter((p, i) => Math.hypot(p.x - walk[i][0], p.z - walk[i][1]) > 1).length,
              ground: [t.terrainH(0, 0), t.terrainH(0, -80)], pad: t.D.pos.y < .4};
    }""")
    assert city["cars"] > 100 and city["driven"] > 100 and city["walked"] > 100, city
    assert not city["near"] and city["pad"] and city["ground"] == [.14, 0], city
    # Every place can be entered, and the time of day changes without errors.
    for place, world in [("lake", "valley"), ("valley", "valley"), ("city", "city")]:
        # Lakeside and the airfield share a world but use different launch pads.
        launch = page.evaluate("""p => {
          const t = __T, pad = t.PLACES[p];
          t.S.place = p; t.startFree(); t.tick(1/60, 1);
          const {pos, crashed} = t.D;
          return [t.WORLD.place, t.WORLD.key, crashed, Math.hypot(pos.x - pad.x, pos.z - pad.z)];
        }""", place)
        assert launch[:3] == [place, world, False] and launch[3] < .5, (place, launch)
    for light in ("golden", "dusk", "day"):
        lighting = page.evaluate("""k => {
          const t = __T, before = t.scene.fog.color.clone();
          t.chooseTod(k, true); t.tick(1/60, 2);
          return [t.S.tod, t.DAY.key, !t.scene.fog.color.equals(before)];
        }""", light)
        assert lighting == [light, light, True], (light, lighting)
    for view in ("fpv", "pilot", "cine", "chase"):
        mode = page.evaluate("""v => {
          const t = __T, cam = t.cam;
          t.setView(v);
          for (let i = 0; i < 8; i++) {
            t.tick(1/60, 3 + i/60);
            const values = [...cam.position.toArray(), ...cam.quaternion.toArray(), ...cam.projectionMatrix.elements];
            if (!values.every(Number.isFinite)) throw new Error(`Invalid ${v} camera on frame ${i + 1}`);
          }
          return t.VIEW.mode;
        }""", view)
        assert mode == view, (view, mode)
    print("Passed place picker, city traffic and crowd, lighting and every camera view.")


def coach_completes(page):
    # Fly the full course through stick hints and controls. The accelerated
    # clock skips most renders, so render the lens when judging a photograph.
    lessons = ["remote", "hover", "yaw", "box1", "box2", "box3", "nosein", "orbit",
               "eight", "roof", "atti", "rth", "cine", "street", "follow", "inspect"]
    results = page.evaluate("""(ids) => {
      const pad = {axes: [0,0,0,0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0})), connected: true, id: 'test pad', index: 0};
      navigator.getGamepads = () => [pad];
      const t = __T, d = t.D, L = t.L, A = pad.axes;
      const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, {code}));
      const press = (code, frames = 0) => {
        key('keydown', code);
        for (let i = 0; i < frames; i++) t.update(1/60, i/60);
        key('keyup', code);
        t.update(1/60, 0);
      };
      return ids.map(id => {
        t.startLesson(id); let i = 0;
        for (; i < 60 * 220 && L.cur && !d.crashed; i++) {
          A.fill(0);
          const s = L.cur.steps[L.step];
          if (s.control === 'modeBadge') { press(id === 'remote' ? 'Digit2' : 'Digit1'); continue; }
          if (s.control === 'tiltSlider') { press('KeyE', 8); continue; }
          if (s.control === 'tiltCenter' && d.gimbalTarget == null) { press('KeyF'); continue; }
          if (s.control === 'btnPause' || s.cancelReturn) { press('Space'); continue; }
          if (s.control === 'btnView') { press('KeyC'); continue; }
          if (id === 'hover' && L.step === 0) { press('KeyX', 50); continue; }
          if ((s.lift || s.land) && !d.airborne && !d.auto) { press('KeyT', 66); continue; }
          if (s.returnHome && d.airborne && !d.auto) { press('KeyH', 66); continue; }
          const hints = t.coachHint();
          if (!hints.length && !d.auto && d.airborne && s.say && Math.hypot(d.vel.x, d.vel.z) < .4) {
            if (id === 'cine' && i % 6 === 0) t.draw(.1, i / 60);
            const named = t.coachSay().match(/(Press|Hold) <kbd>([A-Z])</);
            if (named) {
              press('Key' + named[2], named[1] === 'Hold' ? 6 : 0);
              if (named[2] === 'P') t.tick(1/60, i/60);
              continue;
            }
          }
          const strength = d.locked || !d.airborne ? 1 : .7;
          for (const h of hints) {
            const o = h.s === 'L' ? 0 : 2;
            if (h.x) A[o] = h.x * strength;
            if (h.y) A[o + 1] = -h.y * strength;
          }
          t.update(1/60, i/60);
        }
        if (id === 'follow' && t.CITY.cars.some(c => ![c.x, c.z, c.v].every(Number.isFinite))) {
          return [id, false, 'A car lost its position or speed'];
        }
        return [id, !L.cur && !d.crashed && !!t.S.done[id], d.crashed ? d.crashReason :
          L.cur ? L.cur.steps[L.step].title : Math.round(L.t) + ' s'];
      });
    }""", lessons)
    assert all(done for _, done, _ in results), results
    page.wait_for_function("__T.APP.photos.length >= 4")
    print("Passed coach-only flights:", ", ".join(f"{name} {note}" for name, _, note in results) + ".")


def score_boundaries(page):
    # Separate from the end-to-end flights. Reproduce results on either
    # side of the rounding cut-off, including a real 0.60 m near miss.
    results = page.evaluate("""() => {
      const t = __T, out = [];
      for (const units of ['m', 'ft']) {
        for (const [distance, seconds] of [[.6, 109.9], [.604, 110], [.606, 110.1]]) {
          t.S.units = units;
          t.startLesson('orbit');
          t.L.step = t.L.cur.steps.length - 1;
          t.D.pos.x = t.D.home.x + distance;
          t.L.t = seconds - 1/60;
          t.update(1/60, 0);
          const [, time, landing] = document.querySelectorAll('#modal .goals li');
          out.push([units, time.classList.contains('on'), landing.classList.contains('on'),
                    landing.querySelector('span').textContent, landing.querySelector('b').textContent]);
        }
      }
      return out;
    }""")
    expected = []
    for unit, target, outside in [('m', '0.60 m', '0.61 m'), ('ft', '1.97 ft', '2.00 ft')]:
        label = f"Land within {target} of the H"
        expected.extend([[unit, True, True, label, target], [unit, False, True, label, target],
                         [unit, False, False, label, outside]])
    assert results == expected, results
    print("Passed landing and time limits in metres and feet.")


def braking(page):
    # Published stopping distance in Sport is about 30 m; climbs and descents must not feel like a lift cable or a stone.
    m = page.evaluate("""() => {
      const t = __T, d = t.D, go = mode => { t.S.wind = 0; t.S.avoid = 'off'; t.startFree(); d.mode = mode; d.pos.y = 90; d.airborne = d.motors = true; d.spool = 1; run(1); };
      const run = (s, f) => { for (let i = 0; i < s * 120; i++) { t.update(1/120, i/120); f?.(); } }, out = {};
      for (const mode of ['C', 'N', 'S']) {
        go(mode); t.keys.add('ArrowUp'); run(9); const top = -d.vel.z, z = d.pos.z; t.keys.clear(); run(7); out[mode] = {top, stop: z - d.pos.z};
        go(mode); let v = 0, worst = 0; t.keys.add('KeyS'); run(3, () => { worst = Math.min(worst, (d.vel.y - v) * 120); v = d.vel.y; }); t.keys.clear(); out[mode].sink = worst;
      }
      return out;
    }""")
    for mode, top, low, high in (("C", 5, 3, 6), ("N", 15, 15, 23), ("S", 21, 27, 35)):
        assert abs(m[mode]["top"] - top) < .3 and low < m[mode]["stop"] < high and m[mode]["sink"] > -5.5, m
    print("Passed top speed, stopping distance and descent limits.")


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
    # The phone's Back button closes Help, then opens the menu. It never leaves a running flight.
    page.tap("#btnHelp")
    page.go_back()
    page.wait_for_function("document.querySelector('#panel').hidden && !__T.APP.paused")
    page.go_back()
    page.wait_for_function("!document.querySelector('#menu').hidden && __T.APP.paused")
    page.tap("#btnResume")
    page.wait_for_function("!__T.APP.paused")
    page.set_viewport_size({"width": 844, "height": 390})
    page.tap("#btnView")
    page.tap("#btnClean")
    assert page.evaluate("__T.VIEW.clean && __T.VIEW.mode === 'fpv'")
    hold("#touchR", 60, dy=-35)
    assert page.evaluate("__T.VIEW.clean && __T.INP().pit === 0")
    page.touchscreen.tap(420, 190)
    assert page.evaluate("!__T.VIEW.clean && __T.VIEW.mode === 'chase'")
    assert page.evaluate("__T.D.pos.z < -1")
    # Return is replaced by Cancel at the same point in portrait. The
    # synthetic click on release must not cancel the newly started return.
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate(STEP, 90)
    box = page.locator("#btnRth").bounding_box()
    point = {"x": box["x"] + box["width"]/2, "y": box["y"] + box["height"]/2}
    session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
    page.evaluate(STEP, 68)
    page.wait_for_function("__T.D.auto && document.querySelector('#btnRth').hidden")
    session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    assert page.evaluate("__T.D.auto?.type === 'rth' || !__T.D.airborne")
    page.evaluate(STEP, 1200)
    assert page.evaluate("!__T.D.airborne && !__T.D.motors && !__T.D.crashed")
    print("Passed mobile lesson progression, takeoff, landscape sticks and hold-to-return.")


def saved_settings(browser, errors):
    # Whatever is in storage, the simulator opens, flies, and keeps the progress that is still readable.
    cases = {
        "damaged": {"done": None, "stars": 5, "best": [], "race": None, "gp": {"lx": None}, "stickMode": "9", "sensitivity": "abc", "expo": None, "place": "mars", "units": "km"},
        "first release": {"avoid": False, "stickMode": 1, "units": "ft", "done": {"remote": True}, "best": {"remote": 41.5}},
        "race record": {"race": {"best": 44.1, "splits": [1.5, 3], "ghost": [0, 1, 2, 3]}, "stars": {"hover": 3}, "done": {"hover": 1}},
        "not json": "{oops",
    }
    seen = {}
    for name, saved in cases.items():
        page = browser.new_page(viewport={"width": 800, "height": 600}, offline=True)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script(f"localStorage.setItem('mavic3-trainer-v1', {json.dumps(saved if isinstance(saved, str) else json.dumps(saved))})")
        page.goto(URL + "?debug")
        page.wait_for_function("window.__T && !document.querySelector('#btnFree').disabled", timeout=60000)
        seen[name] = page.evaluate("""() => {
          const t = __T; t.startFree(); Object.assign(t.D, {airborne: true, motors: true, spool: 1}); t.D.pos.y = 9; t.keys.add('ArrowUp');
          for (let i = 0; i < 60; i++) t.update(1/60, i/60);
          const S = t.S; return {flies: Number.isFinite(t.D.pos.z), mode: S.stickMode, avoid: S.avoid, units: S.units, done: S.done, best: S.best, race: S.race.best, text: document.querySelector('#lessonList').textContent.includes('NaN')};
        }""")
        page.close()
    assert all(s["flies"] and not s["text"] for s in seen.values()), seen
    assert seen["damaged"]["mode"] == 2 and seen["damaged"]["done"] == {} and seen["damaged"]["units"] == "m", seen
    old = seen["first release"]
    assert old["mode"] == 1 and old["avoid"] == "off" and old["units"] == "ft" and old["best"] == {"remote": 41.5}, old
    assert seen["race record"]["race"] == 44.1 and seen["race record"]["done"] == {"hover": True}, seen
    print("Passed damaged, old and unreadable saved settings.")


def two_tabs(browser):
    # Lessons finished in one tab survive a setting changed in another, older tab.
    context = browser.new_context(offline=True)
    tabs = [context.new_page() for _ in range(2)]
    for tab in tabs:
        tab.route("**/*", lambda route: route.fulfill(path=str(Path(__file__).resolve().parents[1] / "Mavic 3 Flight Trainer.html"), content_type="text/html"))
        tab.goto("http://trainer.test/app/?debug")
        tab.wait_for_function("window.__T && !document.querySelector('#btnFree').disabled", timeout=60000)
    change = "v => { const e = document.querySelector('#hudChoice'); e.value = v; e.dispatchEvent(new Event('change')); }"
    tabs[1].evaluate("() => { __T.S.done.hover = true; __T.S.best.hover = 33; }")
    tabs[1].evaluate(change, "pro")
    tabs[0].wait_for_function("__T.S.done.hover === true")
    tabs[0].evaluate(change, "beginner")
    assert "33" in tabs[0].evaluate("JSON.stringify(JSON.parse(localStorage.getItem('mavic3-trainer-v1')).best)")
    context.close()
    print("Passed progress shared between two tabs.")


def interrupted_download(browser, errors):
    # A connection that drops part way says so instead of loading forever.
    html = (Path(__file__).resolve().parents[1] / "Mavic 3 Flight Trainer.html").read_bytes()
    for cut in (len(html) // 2, len(html) - 60000):
        page = browser.new_page()
        page.route("**/*", lambda route: route.fulfill(body=html[:cut], content_type="text/html"))
        page.goto("http://trainer.test/app/")
        page.wait_for_function("document.querySelector('#bootStatus').textContent.includes('download stopped')", timeout=15000)
        assert page.locator('#bootStatus button').inner_text() == 'Try again'
        assert page.evaluate("[...document.querySelectorAll('.launch-nav button, .flight-actions button')].filter(b => !b.hidden).every(b => b.disabled)")
        page.close()
    print("Passed interrupted downloads.")


def recovery(page):
    visible = """() => ({menu: !document.querySelector('#menu').hidden, panel: !document.querySelector('#panel').hidden,
      modal: !document.querySelector('#modal').hidden, paused: __T.APP.paused})"""
    fly = """() => { const t = __T; t.S.wind = 0; t.startFree(); Object.assign(t.D, {airborne: true, motors: true, spool: 1, homeSet: true}); t.D.pos.y = 4; }"""
    crash = """() => { __T.D.vel.y = -9; for (let i = 0; i < 90 && !__T.D.crashed; i++) __T.update(1/60, i/60); return __T.D.crashed; }"""
    # Browser shortcuts never leave a stick pushed.
    page.evaluate(fly)
    assert page.evaluate("""() => { __T.keys.add('KeyW');
      for (const m of ['metaKey', 'ctrlKey', 'altKey']) dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyD', [m]: true}));
      return [...__T.keys]; }""") == []
    # Return Home still comes home when its altitude is set above the altitude limit.
    home = page.evaluate("""() => { const t = __T, D = t.D; t.S.rthAlt = 100; t.S.maxAlt = 30; D.pos.set(80, 20, -40);
      dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyH'})); for (let i = 0; i < 70; i++) t.update(1/60, i/60); dispatchEvent(new KeyboardEvent('keyup', {code: 'KeyH'}));
      let top = 0; for (let i = 0; i < 60 * 90 && D.airborne; i++) { t.update(1/60, i/60); top = Math.max(top, D.pos.y); }
      t.S.rthAlt = 50; t.S.maxAlt = 120; return [D.airborne, D.crashed, top < 31, Math.hypot(D.pos.x, D.pos.z) < 1]; }""")
    assert home == [False, False, True, True], home
    # Leaving the no-GPS lesson gives GPS back.
    page.evaluate("() => { __T.startLesson('atti'); }")
    assert not page.evaluate("__T.D.gps")
    page.click("#lExit")
    assert page.evaluate("__T.D.gps")
    # A crash waits its turn behind the menu and behind Help, then offers a retry that works.
    page.evaluate(fly)
    # Same moment as the crash: on a slow machine the dialog could otherwise open first.
    assert page.evaluate(f"() => {{ const hit = ({crash})(); dispatchEvent(new KeyboardEvent('keydown', {{code: 'Escape'}})); return hit; }}")
    page.wait_for_timeout(2000)
    assert page.evaluate(visible) == {"menu": True, "panel": False, "modal": False, "paused": True}
    page.keyboard.press("Escape")
    assert page.evaluate(visible) == {"menu": False, "panel": False, "modal": True, "paused": True}
    page.keyboard.press("r")
    assert page.evaluate(visible)["paused"] is False and not page.evaluate("__T.D.crashed")
    page.evaluate(fly)
    page.evaluate(f"() => {{ ({crash})(); document.querySelector('#btnHelp').click(); }}")
    page.wait_for_timeout(2000)
    assert page.evaluate(visible)["modal"] is False
    page.click("#pClose")
    assert page.evaluate(visible)["modal"] is True
    for _ in range(5):
        page.keyboard.press("Tab")
        assert page.evaluate("!!document.activeElement.closest('#modal')"), "focus left the dialog"
    page.click("#mBtns .primary")
    # Progress is cleared only after a second, explicit click.
    page.evaluate("() => { __T.S.done = {remote: true}; }")
    page.click("#btnMenu")
    page.click('[data-panel="settings"]')
    page.click("#s-reset")
    assert page.evaluate("__T.S.done.remote") is True
    page.click("#s-clear")
    assert page.evaluate("Object.keys(__T.S.done).length") == 0
    page.click("#pClose")
    # A gamepad alone can open flight school, change a setting and start a flight.
    page.evaluate("""() => {
      const pad = {axes: [0,0,0,0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0})), connected: true, id: 'test pad', index: 0}; navigator.getGamepads = () => [pad];
      window.press = async i => { for (const on of [true, false]) { pad.buttons[i] = {pressed: on, value: +on}; await new Promise(r => setTimeout(r, 260)); } };
      window.goTo = async id => { for (let i = 0; i < 60 && document.activeElement.id !== id; i++) await press(13); return document.activeElement.id === id; };
    }""")
    page.wait_for_function("document.querySelector('#inputStatus').innerHTML.includes('test pad')")
    assert page.evaluate("goTo('btnShowLessons')")
    page.evaluate("press(0)")
    assert page.evaluate("document.querySelector('#training').open")
    page.evaluate("press(1)")
    assert not page.evaluate("document.querySelector('#training').open")
    page.evaluate("document.querySelector('[data-panel=settings]').click()")
    assert page.evaluate("goTo('s-wind')")
    before = page.evaluate("__T.S.wind")
    page.evaluate("press(15)")
    assert page.evaluate("__T.S.wind") == before + 1
    page.evaluate("press(1)")
    assert page.evaluate("goTo('btnStart')")
    page.evaluate("press(0)")
    assert page.evaluate("__T.COACH.active && !__T.APP.paused")
    print("Passed shortcuts, Return Home limit, GPS recovery, crash dialogs, the reset question and gamepad menus.")


# The instruments slide in from the edges when a flight starts.
SETTLED = "!document.querySelector('#app').classList.contains('hud-in')"
OVERLAPS = """() => {
  const box = s => { const e = document.querySelector(s); if (!e || !e.offsetParent || getComputedStyle(e).visibility === 'hidden') return null; const r = e.getBoundingClientRect(); return {s, l: r.left, t: r.top, r: r.right, b: r.bottom}; };
  const all = ['#lesson', '#coach', '#btnTakeoff', '#btnRth', '#btnPause', '#mapButton', '#tele', '#zoomCycle', '#btnPV', '#touchL', '#touchR', '#touchTilt', '#btnCamToggle', '#btnShutter', '#btnView'].map(box).filter(Boolean), bad = [];
  all.forEach((a, i) => { if (a.l < -1 || a.t < -1 || a.r > innerWidth + 1 || a.b > innerHeight + 1) bad.push(a.s + ' is off screen');
    all.slice(i + 1).forEach(b => { if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2) bad.push(a.s + ' covers ' + b.s); }); });
  return bad; }"""


def touch_layout(page):
    # On phones and tablets the sticks, buttons, readouts and lesson card never cover each other, in flight or in Camera view.
    for lesson, view in (("box1", "chase"), ("cine", "fpv")):
        page.evaluate("([id, view]) => { __T.startLesson(id); Object.assign(__T.D, {airborne: true, motors: true, spool: 1}); __T.D.pos.y = 4; __T.setView(view); }", [lesson, view])
        for width, height in ((320, 568), (568, 320), (360, 640), (412, 915), (844, 390), (768, 1024), (1024, 768), (1366, 1024)):
            page.set_viewport_size({"width": width, "height": height})
            page.wait_for_timeout(400)
            page.wait_for_function(SETTLED)
            assert not page.is_visible("#rcLabels kbd >> nth=0")
            hits = page.evaluate(OVERLAPS)
            assert not hits, (lesson, width, height, hits)
    print("Passed touch layout on phones and tablets.")


def layout(page):
    # The flight buttons and readouts stay visible and separate at every common window size.
    page.evaluate("() => { __T.startLesson('box1'); }")
    for width, height in ((1920, 1080), (1366, 650), (1280, 720), (1024, 768), (1024, 600), (800, 600), (740, 900), (640, 360)):
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(400)
        page.wait_for_function(SETTLED)
        hits = page.evaluate(OVERLAPS)
        assert not hits, (width, height, hits)
    print("Passed flight button and readout layout at eight window sizes.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        errors = []
        browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
        parts = {"desktop": [desktop_flight, control_response, braking], "places": [places, remote_and_sound],
                 "coach": [coach_completes, score_boundaries], "touch": [touch_flight, touch_layout], "recovery": [recovery], "layout": [layout], "saved": []}
        for name in sys.argv[1:] or parts:
            if name == "saved":
                saved_settings(browser, errors)
                interrupted_download(browser, errors)
                two_tabs(browser)
                assert not errors, errors[:2]
                continue
            page = open_trainer(browser, errors, mobile=name == "touch")
            for check in parts[name]:
                check(page)
                assert not errors, errors[:2]
            page.close()
        browser.close()
