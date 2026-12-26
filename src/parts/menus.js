/* =====================================================================
   MENUS, PANELS, MAIN LOOP
   ===================================================================== */
function showModal({ eyebrow, title, body, buttons }) {
  if (VIEW.clean) setCleanView(false);
  dismissFlightPop(); clearFlightInputs();
  if (D.rec) stopRec();
  $('#mEyebrow').textContent = eyebrow; $('#mTitle').textContent = title; $('#mBody').innerHTML = body;
  const b = $('#mBtns'); b.innerHTML = '';
  buttons.forEach(x => { const e = document.createElement('button'); e.className = 'btn ' + (x.cls || ''); e.textContent = x.label; e.onclick = () => { modalClose(); x.fn(); }; b.appendChild(e); });
  $('#modal').hidden = false; b.querySelector('button')?.focus();
}
function modalClose() { $('#modal').hidden = true; UI.cid = null; $('#fx').hidden = true; }
function pauseFlight() {
  APP.paused = true;
  dismissFlightPop();
  if (D.rec) stopRec();
  clearFlightInputs();
}
function clearFlightInputs() {
  keys.clear(); screenKeys.clear(); FN.held = FN.usedZoom = false;
  for (const k of Object.keys(HOLD)) holdCancel(k);
  for (const s of ['L','R']) releaseStick(s);
  for (const k of Object.keys(KB)) STK[k] = KB[k] = 0;
  dialDrag = 0;
  CSC_ASSIST.active = false; CSC_ASSIST.keyT = CSC_ASSIST.t = 0;
}
// The browser's Back button closes what is open, then opens the menu, instead of throwing a flight away.
function holdBack() { try { if (!history.state?.trainer) history.pushState({ trainer: true }, ''); } catch { } }
addEventListener('popstate', () => {
  if (flightPop || VIEW.clean) {
    if (VIEW.clean) setCleanView(false); else dismissFlightPop(true);
    holdBack(); return;
  }
  const open = ['#places', '#training'].map($).find(d => d.open);
  if (APP.panel) closePanel(); else if (open) open.close(); else if (APP.started && $('#menu').hidden) { toggleMenu(true); return; } else { history.back(); return; }
  if ($('#menu').hidden) holdBack();
});
function toggleMenu(force) {
  const show = force ?? $('#menu').hidden;
  if (show) {
    if (VIEW.clean) setCleanView(false);
    nextMenuDraw = 0;
    pauseFlight();
    modalClose();
    const menu = $('#menu');
    menu.classList.remove('leaving'); menu.hidden = false; menu.scrollTop = 0;
    $('#app').classList.add('menu-open'); refreshMenu();
    if (!$('#btnResume').hidden) $('#btnResume').focus({ preventScroll: true });
  }
  else { closeMenu(); showCrash(); }
}
function closeMenu() {
  sunFraming(shadowHalf);
  launchLens.release();
  const menu = $('#menu'), was = !menu.hidden, app = $('#app');
  holdBack();
  $('#training').close(); document.activeElement?.blur(); menu.hidden = true; app.classList.remove('menu-open'); modalClose(); APP.paused = false;
  if (!was) return;
  if (preview.classList.contains('live')) {
    menu.classList.add('leaving');
    clearTimeout(closeMenu.fade);
    closeMenu.fade = setTimeout(() => menu.classList.remove('leaving'), 560);
  }
  app.classList.add('hud-in'); clearTimeout(closeMenu.t); closeMenu.t = setTimeout(() => app.classList.remove('hud-in'), 1300);
  hud.t = 0;
  // The launch camera swings round behind the aircraft and becomes the flight camera.
  if (VIEW.beauty) {
    if (!D.airborne && VIEW.mode === 'chase') {
      blendFrom(menuCam, 1.4, .14, INTRO.sx, INTRO.sy);
      if (VIEW.blend) {
        // A different launch site has the same pad. Orbit that pad, not the valley origin.
        VIEW.blend.pos.copy(menuCam.position);
        VIEW.blend.pos.y -= CONTACT;
        VIEW.blend.arc = true;
      }
    }
    VIEW.beauty = false;
  }
}
/* ---------- choosing a place ---------- */
// The first visit downtown builds and compiles it, so a picture covers that second or two.
function withPlace(key, fn) {
  const P = PLACES[key] || PLACES.valley; if (WORLD.groups[P.world] && WORLD.warm?.[P.world]) { fn(); return; }
  const L2 = $('#loader'); L2.querySelector('img').src = $(`#placeList [data-place="${key}"] img`)?.src || ''; L2.querySelector('b').textContent = P.name; L2.className = ''; L2.hidden = false;
  // Dialogs sit in the browser's top layer and would cover this picture.
  $('#places').close(); $('#training').close();
  setTimeout(async () => {
    try { goPlace(key); await CITY.ready; await PIPE.compile(scene, cam); ENV.now(); } catch (e) { console.warn(e); }
    (WORLD.warm ||= { valley: true })[P.world] = true; fn(); setTimeout(() => { L2.className = 'out'; setTimeout(() => { L2.hidden = true; }, 600); }, 350);
  }, 480);
}
function openPlaces() { holdBack(); const w = $('#airWind'); w.value = S.wind; w.oninput(); $$('#placeList button').forEach(b => b.setAttribute('aria-pressed', b.dataset.place === S.place)); $('#places').showModal(); $('#places').scrollTop = 0; UI.slide($('#todPick2'), b => b.dataset.tod === S.tod); }
$('#airWind').oninput = e => { const v = +$('#airWind').value; if (e) { S.wind = v; saveS(); } $('#airWindV').textContent = v ? `${Math.round(U.s(v))} ${U.us()}` : 'Calm'; };
$('#closePlaces').onclick = () => $('#places').close();
$$('#placeList button').forEach(b => b.onclick = () => { initAudio(); S.place = b.dataset.place; saveS(); withPlace(S.place, () => { $('#places').close(); startFree(); }); });
$$('#todPick2 button').forEach(b => b.onclick = () => { chooseTod(b.dataset.tod); UI.slide($('#todPick2'), x => x === b); });
/* ---------- time of day ---------- */
const TODS = ['day', 'golden', 'dusk'];
function chooseTod(k, instant) { S.tod = TODS.includes(k) ? k : 'day'; saveS(); setTod(S.tod, instant || stillMenu.matches || softwareGPU); UI.slide($('#todPick'), b => b.dataset.tod === S.tod); nextMenuDraw = 0; }
function cycleTod() { chooseTod(TODS[(TODS.indexOf(S.tod) + 1) % 3]); toast({ day: 'Daylight', golden: 'Golden hour', dusk: 'Dusk' }[S.tod]); }
$$('#todPick button').forEach(b => b.onclick = () => { initAudio(); sfx.beep(740); chooseTod(b.dataset.tod); });
/* ---------- preflight view: unfold, rotate by hand or inspect the aircraft one part at a time ---------- */
const INTRO = { t: 0, gaps: 0, n: 0, angle: .53, sx: 0, sy: 0, part: -1 };
const PARTS = [
  ['Main camera', '4/3 sensor with a 24 mm lens', [0, -.022, -.101], .35],
  ['Obstacle sensors', 'Thin wires can be hard to detect.', [.032, .024, -.091], .66],
  ['Orange blade tips', 'Allow room for the full rotor disc.', [.225, .018, -.028], .15],
  ['Folding arms', 'Open the front pair first.', [.10, .008, -.054], 1.14],
  ['Flight battery', 'Four LEDs show the charge.', [.012, .030, .090], 2.96]
];
const preview = $('#preview');
function inspectPart(n) {
  const open = n >= 0;
  INTRO.part = n; nextMenuDraw = 0;
  $('#tour').setAttribute('aria-pressed', open);
  $('#tour span').textContent = open ? 'End tour' : 'Aircraft tour';
  $('#tour').setAttribute('aria-label', open ? 'End tour' : 'Aircraft tour');
  $('#tour use').setAttribute('href', open ? '#i-close' : '#i-eye');
  $('#partGuide').hidden = !open;
  if (open) {
    const [name, detail] = PARTS[n];
    $('#calloutText div').innerHTML = `<b>${name}</b><span>${detail}</span>`;
    INTRO.t = Math.max(INTRO.t, 4.4);
    poseFold(0); D.gimbal = 0; DR.dark = false;
  }
}
$('#tour').onclick = () => inspectPart(INTRO.part < 0 ? 0 : -1);
$('#prevPart').onclick = () => inspectPart((INTRO.part + PARTS.length - 1) % PARTS.length);
$('#nextPart').onclick = () => inspectPart((INTRO.part + 1) % PARTS.length);
preview.addEventListener('pointerdown', e => {
  if (APP.started || INTRO.part >= 0 || e.button || e.target.closest('button,.seg') || !preview.classList.contains('live')) return;
  INTRO.drag = { id: e.pointerId, x: e.clientX, angle: INTRO.angle };
  preview.setPointerCapture(e.pointerId);
});
preview.addEventListener('pointermove', e => {
  const drag = INTRO.drag;
  if (drag?.id !== e.pointerId) return;
  INTRO.angle = drag.angle + (e.clientX - drag.x) * 6 / preview.offsetWidth;
  nextMenuDraw = 0;
});
preview.addEventListener('lostpointercapture', () => { INTRO.drag = null; });
function pointAtPart(r) {
  if (INTRO.part < 0) return;
  _tmpV.set(...PARTS[INTRO.part][2]); drone.localToWorld(_tmpV).project(menuCam);
  const x = (1+_tmpV.x)*innerWidth/2-r.left, y = (1-_tmpV.y)*innerHeight/2-r.top;
  const bubble = $('#calloutText'), dot = $('#callouts circle');
  const xx = bubble.offsetLeft + bubble.offsetWidth/2, yy = bubble.offsetTop + bubble.offsetHeight;
  dot.setAttribute('cx', x); dot.setAttribute('cy', y);
  $('#callouts path').setAttribute('d', `M${xx} ${yy}v10L${x} ${y}`);
}
function launchSequence(dt, still) {
  INTRO.t += dt; const t = INTRO.t;
  if (still) { poseFold(0); DR.dark = false; D.gimbal = 0; return 1; }
  if (t < 3) poseFold(1 - clamp((t - .12) / 1.65, 0, 1));
  DR.dark = t < 1.15;
  D.gimbal = t > 1.7 && t < 3.7 ? 23 * Math.sin((t - 1.7) * Math.PI * 1.5) * Math.sin((t - 1.7) / 2 * Math.PI) : 0;
  return 1 - Math.pow(1 - clamp(t / 2.8, 0, 1), 3);
}
// The cutout can move on very short phones and with the browser's dynamic toolbar.
$('#menu').addEventListener('scroll', () => { nextMenuDraw = 0; }, { passive: true });
new ResizeObserver(() => { nextMenuDraw = 0; }).observe(preview);
const GROUPS = [['Basics', '~10 min', 0, 4], ['Orientation', '~12 min', 4, 8], ['Advanced', '~15 min', 8, 13], ['City', '~10 min', 13, LESSONS.length]];
const nextLesson = () => LESSONS.find(l => !S.done[l.id]);
function refreshMenu() {
  const box = $('#lessonList'), nx = nextLesson(); box.innerHTML = '';
  for (const [name, dur, a, b] of GROUPS) {
    const h = document.createElement('h3'); h.innerHTML = `${name}<span>${dur}</span>`; box.appendChild(h);
    const ol = document.createElement('ol'); box.appendChild(ol);
    LESSONS.slice(a, b).forEach((l, k) => {
      const i = a + k, li = document.createElement('li'); li.className = S.done[l.id] ? 'done' : l === nx ? 'next' : '';
      const won = S.done[l.id] ? Math.max(1, S.stars?.[l.id] || 1) : 0;
      li.innerHTML = `<button id="les-${l.id}" title="${l.sum.replace(/"/g, '&quot;')}">${MANEUVERS[l.id]}<span class="t">${l.title}</span><span class="n">Lesson ${i + 1}${won && S.best[l.id] ? `, ${fmtT(S.best[l.id])}` : ''}</span><span class="ok">${won ? `<span class="unseen">${won} of 3 stars</span>${[1, 2, 3].map(n => icon('star', n <= won ? 'on' : '')).join('')}` : l === nx ? 'Next' : ''}</span></button>`;
      li.querySelector('button').onclick = () => { initAudio(); withPlace(l.place || 'valley', () => startLesson(l.id)); }; ol.appendChild(li);
    });
  }
  const done = LESSONS.filter(l => S.done[l.id]).length, resume = APP.started && !D.crashed;
  const stars = LESSONS.reduce((n, l) => n + (S.done[l.id] ? Math.max(1, S.stars?.[l.id] || 1) : 0), 0);
  $('#courseCount').textContent = done ? `${done} of ${LESSONS.length} complete` : `${LESSONS.length} lessons`;
  $('#raceBest').textContent = S.race?.best ? `Best ${S.race.best.toFixed(2)} s` : `${GATES.length} gates`;
  $('#courseSum').innerHTML = `${done} of ${LESSONS.length}<span>lessons</span>${icon('star')}${stars} of ${LESSONS.length * 3}`;
  $('#trialCard').innerHTML = `${MANEUVERS.race}<div><b>Valley time trial</b><span>${S.race?.best ? `Your best is ${S.race.best.toFixed(2)} s. Race your own ghost.` : `${GATES.length} gates over the clubhouse and the water tower. Gold needs ${MEDALS[0][1]} s.`}</span></div><span class="btn">Race</span>`;
  // Seventeen drawings moving at once is noise. Only the next lesson plays, and whichever one is pointed at or focused.
  $$('#training .mv').forEach(m => {
    const b = m.closest('button'), keep = !stillMenu.matches && !!m.closest('.next'); if (!m.pauseAnimations) return;
    const play = on => { m.classList.toggle('held', !on); if (on) m.unpauseAnimations(); else m.pauseAnimations(); };
    m.setCurrentTime(2.4); play(keep);
    if (!stillMenu.matches) { b.onpointerenter = b.onfocus = () => play(true); b.onpointerleave = b.onblur = () => play(keep); }
  });
  // Resume takes priority over a new activity. Finishing the guided flight unlocks the suggested first lesson.
  const learn = !done && !S.coachDone, st = $('#btnStart');
  const flight = COACH.active ? `Guided flight, step ${COACH.step + 1} of 4` : L.cur ? L.cur.title : RACE.active ? 'Time trial' : 'Free flight';
  $('#launchTitle').textContent = resume ? 'Flight paused' : learn ? 'Your first flight' : nx ? 'Keep learning' : 'Course complete';
  $('#launchText').textContent = resume ? `${flight}. Continue where you left off.`
    : learn ? 'Follow four steps to take off, hover, fly through a ring and land.'
    : nx ? `Up next in lesson ${LESSONS.indexOf(nx) + 1} of ${LESSONS.length} — ${nx.title}.`
    : `You finished all ${LESSONS.length} lessons. Explore on your own or try the time trial.`;
  $('#courseBar').style.width = (done / LESSONS.length * 100) + '%';
  st.hidden = !nx;
  if (nx) st.querySelector('span').textContent = learn ? resume && COACH.active ? 'Restart guided flight' : 'Start guided flight' : `Start lesson ${LESSONS.indexOf(nx) + 1}`;
  st.classList.toggle('primary', !resume); $('#btnResume').hidden = !resume;
  $('#btnFree').classList.toggle('primary', !resume && !nx);
  preview.classList.toggle('paused', APP.started);
  $('#previewLocation span').textContent = PLACES[WORLD.place]?.name || 'Alpine airfield';
  if (APP.started) inspectPart(-1);
  $('#hudChoice').value = S.hudMode; $('#stickChoice').value = S.stickMode;
  inputStatus();
}
// Another tab saved: take over its progress, or the next save here would erase it.
addEventListener('storage', e => {
  if (e.key !== SKEY || !e.newValue) return;
  try { const other = readSettings(JSON.parse(e.newValue)); for (const k of ['done', 'best', 'stars', 'race', 'coachDone']) S[k] = other[k]; refreshMenu(); } catch (err) { }
});
function inputStatus() {
  const one = (on, name, pic, tip = '') => `<span class="${on ? 'on' : ''}" ${tip && `title="${tip}"`}>${icon(pic)}${name}</span>`;
  $('#inputStatus').innerHTML = one(!touchSticksOn() || matchMedia('(any-pointer: fine)').matches, 'Keyboard', 'keyboard') + one(GP.connected, GP.connected ? 'Gamepad connected' : 'Gamepad', 'gamepad', GP.connected ? GP.id.replace(/[<>"]/g, '') : 'Press any button on a gamepad to connect it') + (touchSticksOn() ? one(true, 'Touch', 'touch') : '');
}
function setStickMode(m) { S.stickMode = m; saveS(); buildRC(); refreshMenu(); if (L.cur) renderLesson(); if (COACH.active) renderCoach(); }
$('#stickChoice').onchange = e => setStickMode(+e.target.value);
$('#hudChoice').onchange = e => setHudMode(e.target.value, true);
$('#btnShowLessons').onclick = () => { holdBack(); $('#training').showModal(); $('#lessonScroll').scrollTop = 0; $('#lessonList .next button')?.scrollIntoView({ block: 'nearest' }); };
$('#closeTraining').onclick = () => $('#training').close();
// A press in the gutter inside the dialog should not count as a backdrop press.
for (const dialog of [$('#places'), $('#training')]) dialog.onclick = e => {
  const r = dialog.getBoundingClientRect();
  if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
};
$('#trialCard').onclick = () => { initAudio(); startRace(); };
$('#btnFree').addEventListener('click', () => { initAudio(); openPlaces(); });
$('#btnStart').addEventListener('click', () => {
  initAudio();
  const done = LESSONS.filter(l => S.done[l.id]).length;
  if (!done && !S.coachDone) { startCoach(); return; }
  const nx = nextLesson(); if (nx) withPlace(nx.place || 'valley', () => startLesson(nx.id));
});
$('#btnResume').addEventListener('click', () => { initAudio(); closeMenu(); });
$('#lRestart').addEventListener('click', restartLesson);
$('#lExit').addEventListener('click', () => { const noGps = !D.gps; exitLesson(); reflectLessonLink(null); toast(noGps ? 'Free flight, GPS is back on' : 'Free flight'); });
addEventListener('resize', () => { hud.t = 0; UI.slide($('#todPick'), b => b.dataset.tod === S.tod); });
$('#pClose').addEventListener('click', closePanel);
$('#panel').addEventListener('click', e => { if (e.target.id === 'panel') closePanel(); });
$$('[data-panel]').forEach(b => b.addEventListener('click', () => openPanel(b.dataset.panel)));
addEventListener('gamepadconnected', e => { toast(`Gamepad connected: ${e.gamepad.id.slice(0, 40)}`, 'ok'); inputStatus(); });

// Every long sheet has the same shape: a list of sections on the left, the sections on the right.
const sections = list => `<div class="set"><nav class="set-nav" aria-label="Sections">${list.map(([name], i) => `<button data-go="sec-${i}" ${i ? '' : 'aria-current="true"'}>${name}</button>`).join('')}</nav><div>${list.map(([name, html], i) => `<section><h3 id="sec-${i}">${name}</h3>${html}</section>`).join('')}</div></div>`;
const table = (head, rows) => {
  // On a narrow phone the column titles travel with their values. Keep the
  // actual header row so table navigation still works with a screen reader.
  const root = '<div class="tbl' + (head ? ' fields' : '') + '"><table>';
  const title = head ? '<thead><tr>' + head.map(h => '<th scope="col">' + h + '</th>').join('') + '</tr></thead>' : '';
  const row = data => '<tr>' + data.map((c,i) => {
    if (!head || !i) return '<td>' + c + '</td>';
    return '<td><span class="colName" aria-hidden="true">' + head[i] + '</span><span>' + c + '</span></td>';
  }).join('') + '</tr>';
  return root + title + '<tbody>' + rows.map(row).join('') + '</tbody></table></div>';
};
const PANELS = {
  controls() {
    const touch = touchSticksOn(), noGps = L.cur?.gps === false, k = c => `<kbd>${c}</kbd>`;
    const WORD = { thr: ['Down', 'Up'], yaw: ['Turn left', 'Turn right'], pit: ['Back', 'Forward'], rol: ['Slide left', 'Slide right'] };
    const stick = s => {
      const word = (axis, dir) => { const a = s + axis, fn = Object.keys(MAPS[S.stickMode]).find(f => MAPS[S.stickMode][f] === a); return `<span>${touch ? '' : k(KEYMAP[a][dir > 0 ? 0 : 1])}${WORD[fn][dir > 0 ? 1 : 0]}</span>`; };
      return `<figure><div class="cross">${word('y', 1)}${word('x', -1)}${word('x', 1)}${word('y', -1)}<svg viewBox="0 0 84 84" aria-hidden="true"><circle class="ring" cx="42" cy="42" r="40"/><path class="axis" d="M42 10v64M10 42h64"/><circle class="knob" cx="42" cy="42" r="12"/></svg></div><figcaption>${s === 'l' ? 'Left' : 'Right'} stick</figcaption></figure>`;
    };
    const mainAction = $('#menu').hidden
      ? '<button class="btn primary" id="btnSetup">Resume flight</button>'
      : `<button class="btn primary" id="btnLaunchCoach" ${$('#btnStart').disabled ? 'disabled' : ''}>Start guided flight</button>`;
    return `<div class="row-btns control-actions">${mainAction}<button class="btn" id="btnToggleHudPanel">Switch to the ${S.hudMode === 'beginner' ? 'Pro' : 'Beginner'} HUD</button></div>`
    + sections([
      ['Sticks', `<div class="sticks">${stick('l')}${stick('r')}</div><p>${noGps ? 'Without GPS, the wind carries the drone when you let go. Push gently against the drift to slow down.' : 'Let go and the drone brakes and holds its place.'}${touch ? '' : ` Hold ${k('Shift')} for small, fine movements.`}${S.stickMode === 2 ? '' : ` You are using stick mode ${S.stickMode}.`}</p>`],
      ...(touch ? [['On this screen', table(null, [
        ['Takeoff, Land', 'Hold for one second'], ...(noGps ? [['No GPS', 'Hover and Return are unavailable. Steer back to the pad by hand.']] :
          [['Return', 'Hold for one second to fly home and land'], ['Hover', 'Tap to stop at once, or to cancel Return and Land']]),
        ['Flight mode', 'Tap the mode at the top for Cine, Normal or Sport.'],
        ['Views', 'Choose Drone camera to see through the lens. Camera only hides the controls until you tap the picture.'],
        ['Camera tilt', 'Swipe up or down on the picture. Tap the angle to choose Down or Level.'],
        ['Photos and video', 'Choose Drone camera. Tap Photo to switch to Video, then use the shutter.'],
        ['Compass', 'Tap to open the map. The orange H marks your home pad.'],
        ['More help', 'Hold a button other than Takeoff, Land or Return to read its tip.']])]] : []),
      ['Buttons and keys', table(['On the real remote', 'Keyboard', 'Gamepad'], [
        ['Take off or land by itself', `hold ${k('T')}`, 'hold Start'],
        ...(noGps ? [['Cancel automatic takeoff or landing', k('Space'), 'B']] :
          [['Brake and hover, cancel a return', k('Space'), 'B'], ['Return to Home (RTH)', `hold ${k('H')}`, 'hold B']]),
        ['Flight mode: Cine, Normal, Sport', `${k('1')} ${k('2')} ${k('3')}`, 'D-pad ← ↑ →'],
        ['Start or stop the motors by hand', `hold ${k('X')}`, 'both sticks down and in'],
        ['Tilt the camera', `${k('Q')} up, ${k('E')} down`, 'LT up, RT down'],
        ['Camera level, or straight down', k('F'), 'LB'],
        ['Zoom 1× to 28×', `${k('Z')} or ${k('F')} with ${k('Q')} ${k('E')}`, 'RB'],
        ['Take a photo, record video', k('P'), 'A'],
        ['Switch photo or video', k('V'), 'X']])
        + `<h4>Only in the simulator</h4>` + table(null, [
        ['Cycle Chase, Drone camera, Pilot and Cinema', k('C'), 'Y'],
        ['Camera only, no instruments', k('B'), ''],
        ['Show or hide the remote', k('M'), ''],
        ['Day, golden hour, dusk', k('N'), ''],
        ['Back to the pad, or restart the lesson', k('R'), ''],
        ['Menu and pause', k('Esc'), 'Back'],
        ['Navigate menus', `${k('Tab')} ${k('Enter')} ${k('Esc')}`, 'D-pad, A, B']])
        + `<p>With a mouse you can drag the sticks on the 3D remote, press its buttons and roll its dial with the wheel. Choose Drone camera to fly through the lens, or Camera only to hide the controls. Drag the scene to look around in Chase or tilt the drone camera. Double-click or double-tap to reset the view.</p>`],
      ['Words to know', `<dl class="gloss">${[['Throttle', 'Up and down. Let go to hold the height.'], ['Yaw', 'Turn on the spot, to point the camera somewhere else.'], ['Pitch', 'Fly forward or back.'], ['Roll', 'Slide left or right without turning.'],
        ['RTH, Return to Home', 'The drone climbs, flies back to the orange H and lands by itself.'], ['ATTI', 'No GPS. The drone keeps level but drifts with the wind.'], ['CSC', 'Both sticks down and in. It starts and stops the motors.'], ['Gimbal', 'The mount that keeps the camera level and tilts it.']]
        .map(([w, t]) => `<div><dt>${w}</dt><dd>${t}</dd></div>`).join('')}</dl>`],
      ['Gamepad', `<p>Xbox and PlayStation pads work as they are. So does a radio transmitter in USB joystick mode: move each stick and pick the axis that answers. A real RC-N1 does not work as a USB joystick.</p>
        <details ${GP.connected ? 'open' : ''}><summary>Match the sticks to a gamepad${icon('chevron')}</summary><div><p id="gpName" class="note"></p><div class="axes" id="axesLive"></div>
        <div class="map">${[['lx', 'Left stick, sideways'], ['ly', 'Left stick, up and down'], ['rx', 'Right stick, sideways'], ['ry', 'Right stick, up and down']].map(([a, name]) => `<div><span id="gl-${a}">${name}</span><select id="gp-${a}" aria-labelledby="gl-${a}">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<option value="${i}" ${S.gp[a][0] === i ? 'selected' : ''}>Axis ${i}</option>`).join('')}</select><label><input type="checkbox" role="switch" id="gpi-${a}" aria-label="Flip ${name.toLowerCase()}" ${S.gp[a][1] ? 'checked' : ''}>Flip</label></div>`).join('')}</div></div></details>`]
    ]);
  },
  settings() {
    const pick = (k, o) => `<select id="s-${k}">${o.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`;
    const bar = (k, min, max, step) => `<input type="range" id="s-${k}" min="${min}" max="${max}" step="${step}" value="${S[k]}">`;
    const flip = k => `<input type="checkbox" role="switch" id="s-${k}" ${S[k] ? 'checked' : ''}>`;
    const row = (name, control, note = '', val = '') => `<label><span class="lab">${name}${val && `<b>${val}</b>`}</span>${note && `<small>${note}</small>`}${control}</label>`;
    const v = (k, text) => `<span id="v-${k}">${text}</span>`, m = n => `${Math.round(U.d(n))} ${U.ud()}`, wind = S.units === 'ft' ? Math.round(U.s(S.wind)) : S.wind;
    const rows = (...r) => `<div class="rows">${r.join('')}</div>`;
    return sections([
      ['Display', rows(row('HUD style', pick('hudMode', [['beginner', 'Beginner, plain words'], ['pro', 'Pro, like DJI Fly']]), 'Also available in the flight mode menu.'),
        row('Units', pick('units', [['m', 'Metric (m, m/s)'], ['ft', 'Imperial (ft, mph)']])),
        row('Time of day', pick('tod', [['day', 'Day'], ['golden', 'Golden hour'], ['dusk', 'Dusk']]), touchSticksOn() ? '' : 'Press N to change it while flying.'),
        row('Show the 3D remote', flip('showRC')), row('Small camera picture', flip('pip'), 'Shown while the 3D remote is hidden.'),
        row('Moving arrows to the next target', flip('guide')), row('Light trails at speed', flip('trail')))],
      ['Flight', rows(row('Wind in free flight', bar('wind', 0, 12, 1), `The Mavic 3 is rated for wind up to ${S.units === 'ft' ? Math.round(U.s(12)) + ' mph' : '12 m/s'}.`, v('wind', `${wind} ${U.us()}`)),
        row('Battery', pick('battery', [['real', 'Realistic, 40 to 46 min'], ['fast', 'Fast, about 7 min'], ['off', 'Unlimited']])),
        row('Height limit', bar('maxAlt', 30, 500, 10), `${m(120)} is the legal limit in most countries.`, v('maxAlt', m(S.maxAlt))))],
      ['Safety', rows(row('Obstacle avoidance (APAS 5.0)', pick('avoid', [['bypass', 'Bypass, steer around'], ['brake', 'Brake, stop in front'], ['off', 'Off']]), 'Works in Cine and Normal and on the way home. Always off in Sport.'),
        row('Return Home height', bar('rthAlt', 20, 120, 5), `Set it above the tallest thing around. The church spire is ${m(CHURCH.h)}, towers reach ${m(96)}.`, v('rthAlt', m(S.rthAlt))),
        row('Propeller stop in flight', pick('cscStop', [['emergency', 'Emergency only (DJI default)'], ['anytime', 'Anytime']]), 'Emergency only keeps you from stopping the motors by accident.'))],
      ['Controls', rows(row('Stick mode', pick('stickMode', [['2', 'Mode 2 (DJI default)'], ['1', 'Mode 1'], ['3', 'Mode 3']]), 'Keep Mode 2 unless you already fly another layout.'),
        row('Sensitivity', bar('sensitivity', 45, 100, 5), 'Lower means finer stick movements and slower keys.', v('sensitivity', S.sensitivity + '%')),
        row('Stick softness (Expo)', bar('expo', 0, .6, .05), 'Higher is gentler around the centre.', v('expo', S.expo.toFixed(2))),
        row('Sticks on the screen', pick('touch', [['auto', 'On touch screens'], ['on', 'Always'], ['off', 'Never']])), row('Stick hints', flip('hints'), 'In lessons and on the remote.'))],
      ['Sound and graphics', rows(row('Volume', bar('volume', 0, 1, .05)), row('Scenery sounds', bar('ambience', 0, 1, .05), 'Wind, birds, water and traffic.'), row('Voice', flip('voice')),
        row('Graphics', pick('quality', [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low, faster']])))
        + '<div id="s-resetRow"><button class="btn" id="s-reset">Reset lesson progress</button></div>']
    ]);
  },
  guide: () => sections([
    ['Before every flight', `<ol class="checks"><li><span>Look over the propellers for chips and cracks. Each one must be locked on its own motor: marked propellers on marked motors.</span></li>
      <li><span>Charge the battery and click it fully in. Take off the gimbal cover. Unfold the front arms first, then the rear arms.</span></li>
      <li><span>Turn on the remote, then the aircraft. Read any compass, IMU or firmware warning in DJI Fly.</span></li>
      <li><span>Wait for <b>Ready to Go (GPS)</b> and the message that the home point is recorded. Set the Return Home height above the tallest thing nearby.</span></li>
      <li><span>Check the wind (under 12 m/s) and the airspace, and keep the drone in sight.</span></li></ol>`],
    ['Flight modes', table(['Mode', 'Top speed', 'Climb', 'Descent', 'Obstacle sensing'], [['Cine (C)', '5 m/s', '1 m/s', '1 m/s', 'On'], ['Normal (N)', '15 m/s', '6 m/s', '6 m/s', 'On'], ['Sport (S)', '21 m/s (19 m/s on EU C1)', '8 m/s', '6 m/s', 'Off']])
      + '<p>At sea level with no wind. Sport also needs much more room to stop.</p>'],
    ['Stick modes', table(['Mode', 'Left stick', 'Right stick'], [['Mode 2, the default', 'Throttle and yaw', 'Pitch and roll'], ['Mode 1', 'Pitch and yaw', 'Throttle and roll'], ['Mode 3', 'Pitch and roll', 'Throttle and yaw']])],
    ['Motors', `<ul><li><b>Start:</b> pull both sticks to the bottom inner or bottom outer corners until the motors spin, then let go. Push the throttle up gently to take off.</li>
      <li><b>Stop after landing:</b> hold the throttle down until the motors stop, or do the stick command again.</li>
      <li>In the air the stick command stops the motors only in an emergency (a collision, a stalled motor, or the drone rolling over), depending on the setting in DJI Fly.</li></ul>`],
    ['Return to Home', `<ul><li>It starts when you hold the RTH button, when the battery is getting too low to come home (after a 10 second countdown), or when the signal is lost.</li>
      <li>From more than about 50 m away the drone climbs to the Return Home height, flies back and lands. A short press of the same button cancels it.</li>
      <li>The home point is set when the drone takes off with a good GPS fix.</li></ul>`],
    ['Status lights', table(null, [['Slow green blink', 'Normal, holding position by GPS'], ['Slow yellow blink', 'ATTI: no GPS or vision positioning, the drone will drift'], ['Fast red blink', 'Battery critically low'], ['Solid red, front arms', 'They show which way the nose points']])],
    ['Key numbers', table(null, [['Weight', '895 g'], ['Longest flight', '46 min, about 40 min hovering'], ['Wind limit', '12 m/s'], ['Main camera', '4/3 CMOS, 20 MP, 24 mm equivalent, 84° view'], ['Tele camera', '162 mm equivalent, 7× optical, 28× hybrid zoom'],
      ['Obstacle sensing', 'Forward 20 m, back 16 m, sides 25 m, up 10 m, down 18 m'], ['Gimbal tilt', '−90° to +35°'], ['Battery', '5000 mAh, 15.4 V, 77 Wh']])],
    ['Rules of thumb', `<ul><li>Stay below 120 m and keep the drone where you can see it.</li><li>Do not fly over people or crowds, or near airports.</li>
      <li>Read the rules of your country. Many ask for registration or a short test before you fly a drone this heavy.</li>
      <li>The sensors do not see thin wires, glass or branches reliably, and they are off in Sport.</li></ul>`]
  ]),
  photos() {
    const how = touchSticksOn() ? 'While flying, tap <b>Camera</b> on the right, then the round shutter button. The button above it switches between photo and video.' : 'While flying, press <kbd>P</kbd> to take a photo. <kbd>V</kbd> switches to video, then <kbd>P</kbd> starts and stops the recording.';
    const save = m => `<a class="btn icon" href="${m.url}" download="${m.name}" aria-label="Download ${m.name}" title="Download">${icon('download')}</a>`;
    if (!clips.length && !APP.photos.length) return `<div class="empty">${icon('camera')}<b>Nothing here yet</b><p>${how}</p></div>`;
    return `<div class="gallery">${clips.map(c => `<figure class="clip"><video controls playsinline preload="metadata" src="${c.url}"></video>${save(c)}</figure>`).join('')}
      ${APP.photos.map(p => `<figure><button class="open" aria-label="Enlarge ${p.name}"><img src="${p.url}" alt=""></button>${save(p)}</figure>`).join('')}</div><div class="big" id="bigPhoto"></div>
      <p class="note">Kept only while this tab is open: the last 5 clips and 30 photos. Download the ones you want. ${how}</p>`;
  },
  about: () => `<h3>Why I built it</h3><p>I wanted to learn how to fly a drone, so I built this simulator to practise. It lets me try a move, see what the drone does and start over as often as I like.</p>
    <h3>Not made by DJI</h3><p>This is an unofficial training tool. It is not affiliated with or endorsed by DJI. For real flights, follow the official manual and the aviation rules where you live.</p>`
};
const PANELS_BIND = {
  settings() {
    const set = (k, v) => { S[k] = v; saveS(); };
    const fmtVal = (k, val) => k === 'sensitivity' ? val + '%' : k === 'expo' ? val.toFixed(2)
      : k === 'wind' ? `${S.units === 'ft' ? Math.round(U.s(val)) : val} ${U.us()}`
      : `${Math.round(U.d(val))} ${U.ud()}`;
    const refreshSliders = () => { for (const k of ['wind', 'rthAlt', 'maxAlt']) { const v = $('#v-' + k); if (v) v.textContent = fmtVal(k, S[k]); } };
    for (const k of ['hudMode', 'stickMode', 'units', 'battery', 'avoid', 'cscStop', 'quality', 'touch']) {
      const e = $('#s-' + k); if (!e) continue;
      e.value = String(S[k]);
      e.onchange = () => {
        const v = k === 'stickMode' ? +e.value : e.value;
        if (k === 'hudMode') setHudMode(v);
        else if (k === 'stickMode') setStickMode(v); else set(k, v);
        if (k === 'units') refreshSliders();
        if (k === 'quality') applyQuality();
        if (k === 'touch') { applyLayout(); inputStatus(); if (L.cur) renderLesson(); if (COACH.active) renderCoach(); }
      };
    }
    for (const k of ['wind', 'rthAlt', 'maxAlt', 'sensitivity', 'expo', 'volume', 'ambience']) {
      const e = $('#s-' + k); if (!e) continue;
      e.oninput = () => {
        set(k, +e.value);
        // Like DJI Fly: the Return Home altitude cannot be above the altitude limit.
        if ((k === 'rthAlt' || k === 'maxAlt') && S.rthAlt > S.maxAlt) { set('rthAlt', S.maxAlt); $('#s-rthAlt').value = S.rthAlt; refreshSliders(); }
        const v = $('#v-' + k); if (v) v.textContent = fmtVal(k, S[k]);
      };
    }
    $('#s-tod').value = S.tod; $('#s-tod').onchange = e => chooseTod(e.target.value);
    for (const k of ['pip', 'voice', 'hints', 'showRC', 'trail', 'guide']) {
      const e = $('#s-' + k); if (!e) continue;
      e.onchange = () => { set(k, e.checked); if (k === 'showRC') {
        APP.rcOverride = e.checked;
        if (VIEW.mode === 'fpv') VIEW.cameraRemote = e.checked;
        applyLayout();
      } };
    }
    const row = $('#s-resetRow'), first = $('#s-reset');
    first.disabled = !S.coachDone && !Object.keys(S.done).length && !S.race.best;
    first.onclick = () => {
      row.innerHTML = '<p>Clear your guided flight, lessons, stars and best times? This cannot be undone.</p><button class="btn" id="s-keep">Keep my progress</button><button class="btn danger" id="s-clear">Clear everything</button>';
      $('#s-clear').onclick = () => { S.coachDone = false; S.done = {}; S.best = {}; S.stars = {}; S.race = {}; saveS(); refreshMenu(); row.innerHTML = '<p role="status">Lesson progress cleared.</p>'; };
      $('#s-keep').onclick = () => { row.replaceChildren(first); first.focus(); };
      $('#s-keep').focus(); row.scrollIntoView({ block: 'nearest' });
    };
  },
  controls() {
    $('#btnSetup')?.addEventListener('click', closePanel);
    $('#btnLaunchCoach')?.addEventListener('click', () => { closePanel(); initAudio(); startCoach(); });
    $('#btnToggleHudPanel')?.addEventListener('click', () => { setHudMode(S.hudMode === 'beginner' ? 'pro' : 'beginner'); openPanel('controls'); });
    for (const a of ['lx', 'ly', 'rx', 'ry']) { const sel = $('#gp-' + a), inv = $('#gpi-' + a); const up = () => { S.gp[a] = [+sel.value, inv.checked ? 1 : 0]; saveS(); }; sel.onchange = up; inv.onchange = up; }
  },
  photos() {
    $$('.gallery a[download]').forEach(a => a.addEventListener('click', () => { const m = [...clips, ...APP.photos].find(x => x.name === a.download); if (m) m.kept = true; }));
    $$('.gallery .open').forEach(b => b.onclick = () => { $('#bigPhoto').innerHTML = `<img src="${b.firstElementChild.src}" alt="Enlarged photo">`; $('#bigPhoto').scrollIntoView({ behavior: stillMenu.matches ? 'auto' : 'smooth', block: 'nearest' }); });
    const observer = new MutationObserver(() => {
      if (!$('#panel').hidden) return;
      $$('.gallery video').forEach(video => video.pause());
      observer.disconnect();
    });
    observer.observe($('#panel'), { attributes: true, attributeFilter: ['hidden'] });
  }
};
let resumeAfterPanel = false, panelOpener = null;
// Keep Tab inside the dialog on top.
addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const box = !$('#modal').hidden ? $('#modal') : !$('#panel').hidden ? $('#panel') : null; if (!box) return;
  const stops = [...box.querySelectorAll('button,a[href],input,select,video,summary,[tabindex="0"]')].filter(x => !x.disabled && x.offsetParent && (x.tagName === 'SUMMARY' || !x.closest('details:not([open])'))), first = stops[0], end = stops.at(-1);
  if (!box.contains(document.activeElement) || document.activeElement === (e.shiftKey ? first : end)) { e.preventDefault(); (e.shiftKey ? end : first)?.focus(); }
});
// The list on the left jumps to a section and marks the one being read.
function bindSections() {
  const nav = $$('.set-nav button'), box = $('#pBody'), mark = on => nav.forEach(b => b.setAttribute('aria-current', b === on));
  nav.forEach(b => b.onclick = () => { $('#' + b.dataset.go).scrollIntoView({ block: 'start', behavior: stillMenu.matches ? 'auto' : 'smooth' }); mark(b); bindSections.hold = performance.now() + 700; });
  box.onscroll = () => {
    if (!nav.length || performance.now() < (bindSections.hold || 0)) return;
    const edge = box.getBoundingClientRect().top + 90, end = box.scrollTop + box.clientHeight > box.scrollHeight - 4;
    mark(end ? nav.at(-1) : nav.findLast(b => $('#' + b.dataset.go).getBoundingClientRect().top < edge) || nav[0]);
  };
}
function openPanel(k) {
  const was = APP.panel;
  holdBack();
  if (!APP.panel) {
    panelOpener = document.activeElement;
    resumeAfterPanel = !APP.paused;
    if (resumeAfterPanel) pauseFlight();
  }
  $('#panel').dataset.view = k;
  const switcher = $('#switchGuide');
  switcher.hidden = k !== 'controls' && k !== 'guide';
  switcher.textContent = k === 'controls' ? 'Field guide' : 'Controls';
  switcher.onclick = () => openPanel(k === 'controls' ? 'guide' : 'controls');
  $('#pTitle').textContent = { controls: 'Controls', settings: 'Settings', guide: 'Field guide', photos: 'Gallery', about: 'About' }[k]; $('#pBody').innerHTML = PANELS[k](); PANELS_BIND[k]?.(); bindSections(); $('#panel').hidden = false; APP.panel = k; $('#pBody').scrollTop = 0; if (was !== k) $('#pBody').focus({ preventScroll: true }); }
function closePanel() {
  if ($('#panel').hidden) return;
  $('#panel').hidden = true; APP.panel = null;
  if (resumeAfterPanel && $('#menu').hidden && $('#modal').hidden) APP.paused = false;
  if (APP.lost) graphicsLost(); else if (resumeAfterPanel && D.crashed) showCrash();
  if (resumeAfterPanel) document.activeElement?.blur(); else if (panelOpener?.isConnected) panelOpener.focus();
  resumeAfterPanel = false; panelOpener = null;
}
function updateAxesLive() {
  const box = $('#axesLive'); if (!box) return;
  $('#gpName').textContent = GP.connected ? `Connected: ${GP.id}` : 'No gamepad detected yet. Press a button on it.';
  const ax = GP.axes || []; if (box.children.length !== ax.length) box.innerHTML = ax.map((_, i) => `<div>Axis ${i} <span>0.00</span><i></i></div>`).join('');
  ax.forEach((v, i) => { const d = box.children[i]; d.querySelector('span').textContent = v.toFixed(2); const bar = d.querySelector('i'); bar.style.setProperty('--v', v.toFixed(3)); bar.classList.toggle('neg', v < 0); });
}

