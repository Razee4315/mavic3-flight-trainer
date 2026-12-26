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
  <a href="https://razee4315.github.io/mavic3-flight-trainer/lessons/">16 Lessons</a> ·
  <a href="https://razee4315.github.io/mavic3-flight-trainer/controls/">Controls</a>
</p>

![The virtual Mavic 3 hovering between practice cones at the airfield](docs/assets/media/hero-day-1280.webp)

| Alpine airfield | Downtown at dusk | Lakeside at golden hour |
|---|---|---|
| ![Flight practice at the airfield](docs/assets/media/place-valley-800.webp) | ![Looking down a city street at dusk](docs/assets/media/place-city-800.webp) | ![The lakeshore in evening light](docs/assets/media/place-lake-800.webp) |

[Explore the 3D model](https://razee4315.github.io/mavic3-flight-trainer/#inside) · [Read the flight guides](https://razee4315.github.io/mavic3-flight-trainer/guides/) · [See how the 3D models were made](https://razee4315.github.io/mavic3-flight-trainer/how-it-was-made/)

## Your first flight

Open the [simulator](https://razee4315.github.io/mavic3-flight-trainer/app/) and select **Start guided flight**. Hold **T** or the on-screen **Takeoff** button for one second. The guided flight starts in the slower Cine mode. Follow the highlighted key or stick direction to hover, fly through the ring and land. Open **Menu** to resume a flight, choose a lesson or fly on your own.

## Run this copy

Open **Mavic 3 Flight Trainer.html** in Chrome or Edge for offline practice. For the local website, run **python preview.py** from this folder with Python 3.10 or newer. It opens the home page on this computer. Press Ctrl+C in that terminal to stop it. The online links above open the public site.

Use **python build.py** to regenerate the site and offline file after changing the source. The trainer includes the aircraft, controller, scenery and sounds it needs to run locally.

## Features

- **Three places to fly.** An **Alpine airfield** with a village, a **Lakeside** with a jetty and power line, and a busy **Downtown** where traffic obeys the signals, about 170 people walk the pavements, and cables hang across the street. Each can be flown by **day**, at **golden hour** or at **dusk** (`N`).
- **Flight with weight.** The airframe leans, accelerates and flares with inertia. Full-speed Sport stops in about 30 m, fast vertical descents shake in their own rotor wash, and every motor has its own speed and sound.
- **Four views.** Choose **Chase** to follow the aircraft, **Drone camera** for a stabilized onboard view, **Pilot** to watch from the ground, or **Cinema** for moving shots. Select **Camera only** or press **B** to hide the instruments. Tap the picture or press **B** again to return.
- **Ground detail.** Grass bends in the prop wash. Ripples break up reflections at the lake. Downtown, watch the lights change and headlights sweep over the asphalt.
- **Flight audio.** Motor sound follows thrust and distance. The soundscape changes from birds to water as you approach the lake. Use **Settings → Scenery sounds** to adjust the surroundings without turning down the motors or alerts.
- **Time trial.** Fifteen gates, three medals and a ghost of your best flight.
- **Beginner and Pro HUDs.** Start with plain-English readouts (*Height, Distance, Speed*) and an interactive **First-Flight Visual Coach**, then switch anytime to the **Pro** display (`H`, `D`, `H.S`, `V.S`, live voltage, satellite lock, and radar arcs).
- **Three flight modes.** Try the same maneuver in Cine, Normal and Sport to see how speed, braking and obstacle sensing change.
- **GPS and wind.** Practice position hold, then switch off GPS and use the sticks to correct sideways drift in ATTI mode.
- **Obstacles.** Compare Brake and Bypass in Cine and Normal. Try flying near wires and reflective water to explore the limits of the simulated sensors.
- **Takeoff and landing.** Use Auto Takeoff or start the virtual motors with both sticks. Watch the battery level and practice cancelling Return to Home.
- **Aerial video.** Tilt the gimbal, zoom in and capture photos or clips from the drone’s point of view.
- **Interactive RC-N1.** Move either stick on the 3D remote, use its mode switch and follow the camera feed on its phone. Choose stick mode 1, 2 or 3.

The flight model, battery and sensor responses are approximations for practice. Consult the aircraft manual before a real flight.

## Lessons

| Basics (~10 min) | Orientation (~12 min) | Advanced (~15 min) | City (~10 min) |
|---|---|---|---|
| 1. Meet your RC-N1 remote | 5. Square pattern, facing away (Tail-in) | 9. Figure-eight course | 14. Fly a street between towers |
| 2. First takeoff & steady hover | 6. Nose-forward circuit | 10. Rooftop precision landing | 15. Follow a moving car |
| 3. Climb & turn (Altitude & Yaw) | 7. Facing you — reversed controls (Nose-in) | 11. Wind & no-GPS drift (ATTI mode) | 16. Inspect a building |
| 4. Fly forward, back & sideways | 8. Orbit the water tower | 12. Return to Home (RTH) | |
| | | 13. Cinematic gimbal & zoom shot | |

An on-screen stick coach always shows the next useful movement. Each lesson awards up to three stars: finish it, beat the target time, and fly it cleanly.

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
| Camera only (tap the image to restore controls) | `B` | — |
| Change camera view (`Chase` / `Drone camera` / `Pilot` / `Cinema`) | `C` | `Y` |
| Time of day (`Day` / `Golden hour` / `Dusk`) | `N` | — |
| Show / hide 3D RC-N1 remote | `M` | On-screen toggle |
| Gentle precision input | Hold `Shift` | Fine stick deflection |
| Menu / reset | `Esc` (`R` resets) | `Back` / `Select` |
| In menus: move / press / go back | `Tab` / `Enter` / `Esc` | D-pad / `A` / `B` |

You can also drag the sticks directly on the 3D RC-N1 remote with a mouse, or use on-screen dual touch sticks on phones and tablets.

On desktop, click **Auto** beneath the controller to cycle through **Large**, **Small** and **Auto**. Auto enlarges the controller during the remote tutorial. A turquoise arc follows each stick you move. The amber highlight shows which control the lesson is teaching.

## Run locally

Open `Mavic 3 Flight Trainer.html` in Chrome, Edge, Safari, or Firefox. The standalone file includes Three.js, the font, scenery textures and sound loops. It works offline with WebGL enabled.

Choose **Start guided flight** for a guided takeoff, hover, ring and landing, or **Free flight** to pick a place, the light and the wind. Open **Views** on a phone or the camera menu at the top on desktop. Drag up or down in **Drone camera** to tilt the lens. On a phone, use the two touch sticks and hold **Takeoff** for a second. **Help** pauses flight. Adjust **Control sensitivity** in Settings for a gentler or quicker response. In GPS mode, releasing the sticks commands braking. In the no-GPS lesson the drone still drifts with the wind. Use **Camera only** or `B` to hide the overlays. The two lower corners still respond to touch. Tap the picture or press `B` again to return. Graphics default to **Auto**, with manual overrides in Settings. Save any photos and clips you want to keep from the Gallery before closing or reloading the page.

## Develop

| Path | What it is |
|---|---|
| `src/app.html` | Simulator source (HTML, CSS, and Three.js ES module) |
| `src/vendor/`, `src/textures/` | Bundled Three.js and image textures |
| `src/sound/` | Four original Sound effects, trimmed, crossfaded and encoded as mono MP3 loops. The app decodes them on demand. |
| `docs/assets/` | The website's scripts (`home.js`, `sticks.js`, `fly.js`, `pages.js`, `guides.js`, `guide-demos.js`), pictures (`media/`), fonts, and `launch.css` for the simulator's menu. `site.css` is generated |
| [Photography notes](site/photography.md) | Generated image sources and prompts |
| `site/pages.py` | The website's page list and its build. To add a page, add a file to `site/` that registers one with `@page(...)`; menus, footer, sitemap and CI follow |
| `site/layout.py`, `site/styles/` | What every page shares: head, header, flight bar, footer, structured data, guide parts, and the style sheets |
| `site/home.py`, `site/learn.py` (lessons), `site/controls.py`, `site/features.py`, `site/info.py` (FAQ, About, 404), `site/ukrainian.py` | The pages |
| `site/inner.py`, `site/drawings.py`, `site/inner_shots.py` | Source lists, line drawings to scale, and pictures of those pages |
| `site/drills.py`, `site/stick_modes.py`, `site/rc_n1.py`, `site/alternatives.py`, `site/download.py`, `site/guides_hub.py` | The guides, the download page and the list of guides. Facts that can change carry the date they were last checked, in `site/guide_kit.py` |
| `site/drill_plans.py`, `docs/assets/guides.js` | The twelve drills as numbers and drawings, and the script that flies them on the page, runs the stick mode demo and shows connected controllers |
| `site/make_extras.py` | Makes the printed cheat sheet and the share pictures of the guides. Run it by hand after changing a drill or a picture; needs Playwright |
| `site/how_it_was_made.py`, `site/first_flight.py`, `site/cinematic.py` | The studio, the first flight guide and the filmed maneuvers |
| `site/media.py`, `site/lesson_maps.py` | Simulator media, camera settings and flight paths drawn over aerial maps |
| `site/maneuvers.py` | Animated lesson diagrams shared by the simulator and the website |
| `docs/` | Generated GitHub Pages site: the website, `docs/app/` (a light page plus stamped files) and `docs/download/` (the offline file) |
| `tests/smoke.py` | Browser tests that fly the built trainer offline in Chrome |
| `tests/site_check.py`, `tests/site_smoke.py` | Checks for the website, the hosted simulator's files and the offline file; the second one opens every page in Chrome |
| `tests/measure_flight.py` | Flies the simulator's flight code and prints the figures quoted on the Features page |
| `.github/workflows/ci.yml` | GitHub Actions CI (build, website and file checks, script syntax, drift check, browser tests). Each run keeps the standalone trainer as an artifact |

After editing anything in `src/` or `site/`, rebuild all generated outputs:

```bash
python build.py
```

GitHub Actions runs the browser tests on every pull request. To run them yourself, install Chrome and the Python Playwright package, then run the following commands.

```bash
python -m pip install playwright
python tests/smoke.py
python tests/site_check.py
python tests/site_smoke.py
```

The fast tests fly all 16 lessons using the coach and check that the camera actually saves the four required photos. They cover the guided flight, touch controls, speeds and braking, traffic, crash recovery, Return Home, saved settings, and screen layouts. To run just the lesson and touch checks, use `python tests/smoke.py coach touch`.

For a real-time flight through the course, use the commands below. Each run starts a fresh Chrome session, follows the in-flight cues, takes photos through the shutter, chooses Next lesson after each flight, and reloads to check progress. The desktop run uses the keyboard. The phone runs use Chrome device emulation with multi-touch input. They use the normal simulation clock.

```bash
python tests/lesson_flights.py desktop
python tests/lesson_flights.py mobile
python tests/lesson_flights.py landscape --first 7 --last 12
```

The default target is the offline file. Pass `--url` with the hosted simulator address ending in `/app/` to test a deployment. Use `--output` with a directory for per-lesson screenshots and flight logs. On a slow connection, `--load-timeout 1200` allows up to 20 minutes for loading without changing flight time.

## About

I wanted to learn how to fly a drone, so I built this simulator to practise.

Unofficial educational training tool. Not affiliated with, sponsored, or endorsed by DJI.
