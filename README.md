<p align="center">
  <img src="docs/assets/logo.svg" width="96" height="96" alt="Mavic 3 Flight Trainer logo">
</p>

<h1 align="center">Mavic 3 Flight Trainer</h1>

<p align="center">
  Learn to fly the DJI Mavic 3 and its RC-N1 remote before your first real flight.<br>
  A free, beginner-friendly 3D drone simulator that runs directly in your browser.
</p>

<p align="center">
  <a href="https://razee4315.github.io/mavic3-flight-trainer/app/"><b>Start Your First Flight</b></a> ·
  <a href="https://razee4315.github.io/mavic3-flight-trainer/">Website</a> ·
  <a href="https://razee4315.github.io/mavic3-flight-trainer/lessons/">13 Lessons</a> ·
  <a href="https://razee4315.github.io/mavic3-flight-trainer/controls/">Controls</a>
</p>

![Start screen with the drone on its pad and the 13-lesson course](docs/assets/img/start.webp)

| Guided lessons | In flight | Camera view |
|---|---|---|
| ![Lesson panel and the 3D RC-N1 remote](docs/assets/img/lesson-960.webp) | ![Chase view over the training field](docs/assets/img/flight-960.webp) | ![Gimbal camera view, like DJI Fly](docs/assets/img/camera-960.webp) |

## Features

- **Beginner & DJI Fly Pro HUDs.** Start with plain-English readouts (*Height, Distance, Speed*) and an interactive **First-Flight Visual Coach**, then switch anytime to the authentic **DJI Fly Pro** cockpit (`H`, `D`, `H.S`, `V.S`, live voltage, satellite lock, and radar arcs).
- **Official Mavic 3 flight modes.** **Cine** (`5 m/s`, `25°` max tilt), **Normal** (`15 m/s`, `30°` max tilt), and **Sport** (`21 m/s`, `35°` max tilt; `19 m/s` EU C1) with published climb (`1 / 6 / 8 m/s`) and descent (`1 / 6 / 6 m/s`) limits.
- **GPS position hold & ATTI wind drift.** Release the sticks and GPS brakes into a steady hover against winds up to `12 m/s`. Without GPS, counter-steer real wind drift manually in **ATTI (Attitude)** mode.
- **APAS 5.0 obstacle sensing (Brake & Bypass).** Directional vision sensors brake safely or steer around obstacles in Cine and Normal modes, turn off in Sport mode, and model real optical blind spots like thin power lines and reflective water.
- **Auto Takeoff & Combination Stick Command (CSC).** Lift off effortlessly with one-button **Auto Takeoff** (`1.2 m` hover) or practice the real two-stick **CSC** motor start/stop (`↘ ↙`) with DJI's *Emergency Only* mid-flight protection.
- **Advanced & Smart Return to Home (RTH).** Distance-aware RTH routing with obstacle sensing, cancellable 10-second low-battery RTH countdowns, critical low-battery landing with reserve throttle control, and a realistic **4S LiHV** battery curve (`15.4 V` nominal / `17.6 V` max).
- **Hasselblad dual-camera & 1x–28x Explore Mode zoom.** 3-axis stabilized gimbal (`−90°` to `+35°` pitch, `Fn` recenter), **Explore Mode Zoom** (`1x, 2x, 4x` 24 mm wide + `7x, 14x, 28x` 162 mm tele), plus photo and video capture.
- **True-to-life 3D RC-N1 remote.** Animated sticks, `C / N / S` mode switch, top gimbal dial, and live DJI Fly phone display — supporting **Stick Modes 1, 2, and 3** across **Chase**, **Camera**, and **Pilot** views.

## Lessons

| Basics (~10 min) | Orientation (~12 min) | Advanced (~15 min) |
|---|---|---|
| 1. Meet your RC-N1 remote | 5. Square pattern, facing away (Tail-in) | 9. Figure-eight course |
| 2. First takeoff & steady hover | 6. Nose-forward circuit | 10. Rooftop precision landing |
| 3. Climb & turn (Altitude & Yaw) | 7. Facing you — reversed controls (Nose-in) | 11. Wind & no-GPS drift (ATTI mode) |
| 4. Fly forward, back & sideways | 8. Orbit the water tower | 12. Return to Home (RTH) |
| | | 13. Cinematic gimbal & zoom shot |

## Controls

| Control / Action | Keyboard | Gamepad |
|---|---|---|
| Left stick *(Up/Down & Turn in Mode 2)* | `W` `A` `S` `D` | Left stick |
| Right stick *(Forward/Back & Slide in Mode 2)* | Arrow keys (or `I` `J` `K` `L`) | Right stick |
| Auto Takeoff / Auto Land | Hold `T` (or Takeoff button) | Hold `Start` |
| Start / stop motors manually (CSC) | `S`+`D` with `↓`+`←` | Both sticks down & inward (`↘ ↙`) |
| Instant Flight Pause / Cancel RTH | `Space` | Tap `B` |
| Return to Home (RTH) | Hold `H` | Hold `B` |
| Flight mode `Cine` / `Normal` / `Sport` | `1` / `2` / `3` | D-pad Left / Up / Right |
| Gimbal tilt (`−90°` to `+35°`) | `Q` / `E` | `LT` / `RT` |
| `Fn` — Gimbal recenter (`0°` / `−90°`) | Tap `F` | `LB` |
| Explore Mode Zoom (`1x–28x`) | `Z` (cycle) or Hold `F` + `Q`/`E` | `RB` |
| Shutter / switch Photo & Video | `P` (`V` switches mode) | `A` (`X` switches mode) |
| Change camera view (`Chase` / `Camera` / `Pilot`) | `C` | `Y` |
| Show / hide 3D RC-N1 remote | `M` | On-screen toggle |
| Gentle precision input | Hold `Shift` | Fine stick deflection |
| Menu / reset | `Esc` (`R` resets) | `Back` / `Select` |

You can also drag the sticks directly on the 3D RC-N1 remote with a mouse, or use on-screen dual touch sticks on phones and tablets.

## Run locally

Open `Mavic 3 Flight Trainer.html` in Chrome, Edge, Safari, or Firefox. The first load uses an internet connection for Three.js and web fonts.

## Develop

| Path | What it is |
|---|---|
| `src/app.html` | Simulator source (HTML, CSS, and Three.js ES module) |
| `site/pages.py` | Marketing website pages, structured data, `sitemap.xml`, and `robots.txt` |
| `docs/` | Generated GitHub Pages site (`docs/app/` simulator + website + `docs/assets/`) |
| `.github/workflows/ci.yml` | GitHub Actions CI (build, JS module syntax, HTML/SEO/asset & drift checks) |

After editing `src/app.html` or `site/pages.py`, rebuild all generated outputs:

```bash
python build.py
```

## About

Built as our **Final Year Project** to give first-time pilots a safe, approachable way to learn DJI Mavic 3 and RC-N1 flight controls before flying a real aircraft outdoors.

Unofficial educational training tool. Not affiliated with, sponsored, or endorsed by DJI.
