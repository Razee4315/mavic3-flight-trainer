"""Fly the simulator's own flight code and print the figures the Features page quotes. Needs Playwright and Chrome.

    python build.py  &&  python tests/measure_flight.py

Compare the result with FIGURES, STOPS and DRIFT in site/features.py after any change to src/parts/flight.js.
"""
import functools
import json
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from site_smoke import Handler, Server, ROOT, pages, tab

FLY = r"""() => {
  const T = __T, D = T.D, S = T.S, K = T.keys, h = 1 / 60, out = {}; let clock = 5;
  T.APP.paused = true; Object.assign(S, { battery: 'off', avoid: 'off', wind: 0, maxAlt: 500, sensitivity: 100, voice: false });
  const step = n => { for (let i = 0; i < n; i++) { clock += h; T.APP.paused = false; T.update(h, clock); T.APP.paused = true; } };
  const put = (y, mode) => { K.clear(); const p = T.PLACES[T.WORLD.place]; D.crashed = false; D.pos.set(p.x, y + 1, p.z); D.vel.set(0, 0, 0); D.tilt.set(0, 0); D.tiltV.set(0, 0);
    Object.assign(D, { yaw: 0, yawRate: 0, hold: null, altHold: null, auto: null, motors: true, airborne: true, spool: 1, mode, gps: true }); step(90); };
  const speed = () => Math.hypot(D.vel.x, D.vel.z), lean = () => Math.atan(Math.hypot(D.tilt.x, D.tilt.y) / 9.81) * 180 / Math.PI, moved = a => Math.hypot(D.pos.x - a.x, D.pos.z - a.z);
  for (const m of ['C', 'N', 'S']) {
    const r = out[T.MODES[m].name] = {}; let far = 0, t = 0; put(90, m); K.add('ArrowUp'); for (let i = 0; i < 840; i++) { step(1); far = Math.max(far, lean()); }
    r.speed = +speed().toFixed(1); K.clear(); const a = D.pos.clone(); while (speed() > .1 && t < 20) { step(1); t += h; far = Math.max(far, lean()); }
    r.stop_m = +moved(a).toFixed(1); r.stop_s = +t.toFixed(1); r.lean = Math.round(far);
    put(90, m); K.add('KeyW'); step(180); r.climb = +D.vel.y.toFixed(1); put(200, m); K.add('KeyS'); step(180); r.descend = +(-D.vel.y).toFixed(1);
  }
  // Gusts come and go, so every wind figure is taken many times over.
  const many = (gps, n = 24) => { const l = []; for (let i = 0; i < n; i++) { put(5, 'N'); step(120); D.gps = gps; const a = D.pos.clone(); step(600); l.push(moved(a)); D.gps = true; } l.sort((x, y) => x - y); return { least: +l[0].toFixed(1), middle: +l[n >> 1].toFixed(1), most: +l[n - 1].toFixed(1) }; };
  S.wind = 12; put(60, 'N'); step(600); { const a = D.pos.clone(); let far = 0; for (let i = 0; i < 18000; i++) { step(1); far = Math.max(far, moved(a)); } out.wind_12_for_5_minutes = { strays_m: +far.toFixed(2) }; }
  S.wind = 7; out.wind_7_after_10_s_m = { with_gps: many(true), without_gps: many(false) };
  S.wind = 0; S.battery = 'real'; put(60, 'N'); D.battery = 100; step(3600); out.hover_minutes = Math.round(100 / (100 - D.battery));
  return out;
}"""

if __name__ == "__main__":
    server = Server(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT / "docs")))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        page = tab(browser, [], (640, 400)); page.set_default_timeout(90000)
        page.add_init_script("localStorage.setItem('mavic3-trainer-v1', JSON.stringify({voice: false, quality: 'low', volume: 0}))")
        page.goto(f"http://127.0.0.1:{server.server_address[1]}{pages.BASE}app/?debug")
        page.wait_for_function("window.__T && !document.querySelector('#btnFree').disabled")
        page.evaluate("() => { __T.S.place = 'valley'; __T.startFree(); }")
        print(json.dumps(page.evaluate(FLY), indent=1))
        browser.close()
