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
  ['Main camera', '20 MP · 24 mm equivalent', [0, -.022, -.101], .35],
  ['Obstacle sensors', 'Sensors can miss thin wires.', [.032, .024, -.091], .66],
  ['Propellers', 'Keep clear of spinning blades.', [.225, .018, -.028], .15],
  ['Folding arms', 'Unfold the front arms first.', [.10, .008, -.054], 1.14],
  ['Flight battery', 'Four lights show the charge level.', [.012, .030, .090], 2.96]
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
  $('#trialCard').innerHTML = `${MANEUVERS.race}<div><b>Valley time trial</b><span>${S.race?.best ? `Beat your best time of ${S.race.best.toFixed(2)} s.` : `Fly through ${GATES.length} gates in ${MEDALS[0][1]} seconds or less for gold.`}</span></div><span class="btn">Race</span>`;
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
  $('#launchText').textContent = resume ? `${flight}. Resume or start a new flight.`
    : learn ? 'Follow four steps to take off, hover, fly through a ring and land.'
    : nx ? `Lesson ${LESSONS.indexOf(nx) + 1} of ${LESSONS.length} · ${nx.title}`
    : `You’ve completed all ${LESSONS.length} lessons. Explore in free flight or try the time trial.`;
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
  $('#inputStatus').innerHTML = one(!touchSticksOn() || matchMedia('(any-pointer: fine)').matches, 'Keyboard', 'keyboard') + one(GP.connected, GP.connected ? 'Gamepad connected' : 'Gamepad', 'gamepad', GP.connected ? GP.id.replace(/[<>"]/g, '') : 'Press a button on your gamepad to connect') + (touchSticksOn() ? one(true, 'Touch', 'touch') : '');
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
$('#lExit').addEventListener('click', () => { const noGps = !D.gps; exitLesson(); reflectLessonLink(null); toast(noGps ? 'Free flight · GPS restored' : 'Free flight'); });
addEventListener('resize', () => { hud.t = 0; UI.slide($('#todPick'), b => b.dataset.tod === S.tod); });
$('#pClose').addEventListener('click', closePanel);
$('#panel').addEventListener('click', e => { if (e.target.id === 'panel') closePanel(); });
$$('[data-panel]').forEach(b => b.addEventListener('click', () => openPanel(b.dataset.panel)));
addEventListener('gamepadconnected', e => { toast(`Gamepad connected · ${e.gamepad.id.slice(0, 40)}`, 'ok'); inputStatus(); });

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
    const WORD = { thr: ['Descend', 'Climb'], yaw: ['Turn left', 'Turn right'], pit: ['Back', 'Forward'], rol: ['Slide left', 'Slide right'] };
    const stick = s => {
      const word = (axis, dir) => { const a = s + axis, fn = Object.keys(MAPS[S.stickMode]).find(f => MAPS[S.stickMode][f] === a); return `<span>${touch ? '' : k(KEYMAP[a][dir > 0 ? 0 : 1])}${WORD[fn][dir > 0 ? 1 : 0]}</span>`; };
      return `<figure><div class="cross">${word('y', 1)}${word('x', -1)}${word('x', 1)}${word('y', -1)}<svg viewBox="0 0 84 84" aria-hidden="true"><circle class="ring" cx="42" cy="42" r="40"/><path class="axis" d="M42 10v64M10 42h64"/><circle class="knob" cx="42" cy="42" r="12"/></svg></div><figcaption>${s === 'l' ? 'Left' : 'Right'} stick</figcaption></figure>`;
    };
    const mainAction = $('#menu').hidden
      ? '<button class="btn primary" id="btnSetup">Resume flight</button>'
      : `<button class="btn primary" id="btnLaunchCoach" ${$('#btnStart').disabled ? 'disabled' : ''}>${COACH.active ? 'Restart' : 'Start'} guided flight</button>`;
    return `<div class="row-btns control-actions">${mainAction}<button class="btn" id="btnToggleHudPanel">Switch to ${S.hudMode === 'beginner' ? 'Pro' : 'Beginner'} instruments</button></div>`
    + sections([
      ['Sticks', `<div class="sticks">${stick('l')}${stick('r')}</div><p>${noGps ? 'Without GPS, the wind carries the drone when you let go. Push gently against the drift to slow down.' : 'With GPS, release the sticks to brake and hover. Leave room to stop.'}${touch ? '' : ` Hold ${k('Shift')} for finer control.`} The diagram shows Mode ${S.stickMode}.</p>`],
      ...(touch ? [['On this screen', table(null, [
        ['Take off / Land', 'Hold for one second to take off or land automatically.'], ...(noGps ? [['No GPS', 'Steer back to the pad yourself. Hover and Return need GPS.']] :
          [[S.hudMode === 'beginner' ? 'Return' : 'RTH', 'Hold for one second to fly home and land.'], ['Hover', 'Tap to brake and hover.']]),
        ['Cancel', 'Tap to interrupt automatic take-off, landing or return. A forced landing cannot be cancelled.'],
        ['Flight mode', 'Tap the mode at the top for Cine, Normal or Sport.'],
        ['Views', 'Choose Drone camera to see through the lens. Camera only hides the controls. Tap the view to bring them back.'],
        ['Camera tilt', 'In Drone camera view, swipe up or down to tilt. Tap the angle to choose Down or Level.'],
        ['Photos and video', 'In Drone camera view, tap the shutter to take a photo. Tap Photo to switch to Video, then tap the shutter to start or stop recording.'],
        ['Compass', 'Tap to open the map. The orange H marks your home point.'],
        ['More help', 'Hold a flight button to see its tip. The take-off, landing and return buttons start those actions instead.']])]] : []),
      ['Buttons and keys', `<p>Gamepad shortcuts use Xbox button names.</p>` + table(['Action', 'Keyboard', 'Gamepad'], [
        ['Take off or land automatically', `Hold ${k('T')} for 1 s`, 'Hold Start for 1 s'],
        ...(noGps ? [['Cancel automatic take-off or landing', k('Space'), 'Tap B']] :
          [['Brake and hover or cancel automatic flight', k('Space'), 'Tap B'], ['Return to Home (RTH)', `Hold ${k('H')} for 1 s`, 'Hold B for 1 s']]),
        ['Cine / Normal / Sport', `${k('1')} ${k('2')} ${k('3')}`, 'D-pad ← ↑ →'],
        ['Start or stop motors on the ground', `Hold ${k('X')}`, 'Move both sticks down and in'],
        ['Tilt the camera', `${k('Q')} up, ${k('E')} down`, 'LT up, RT down'],
        ['Level the camera or point it straight down', k('F'), 'LB'],
        ['Zoom from 1× to 28×', `${k('Z')} cycles through levels. Hold ${k('F')} and press ${k('Q')} to zoom in or ${k('E')} to zoom out.`, 'RB'],
        ['Take a photo or control video recording', k('P'), 'A'],
        ['Switch between photo and video', k('V'), 'X']])
        + `<h4>Only in the simulator</h4>` + table(null, [
        ['Switch between Chase, Drone camera, Pilot and Cinema', k('C'), 'Y'],
        ['Enter or leave Camera only', k('B'), '—'],
        ['Show or hide the remote', k('M'), '—'],
        ['Change the time of day', k('N'), '—'],
        ['Reset on the pad or restart the current activity', k('R'), '—'],
        ['Pause or resume flight', k('Esc'), 'Back / View'],
        ['Navigate menus', `${k('Tab')} ${k('Enter')} ${k('Esc')}`, 'D-pad, A, B']])
        + `<p>On the 3D remote, drag the sticks, press the buttons or scroll over the dial to tilt the camera. Drag the scene to look around in Chase view or tilt the camera in Drone camera view. Double-click or double-tap to reset the view.</p>`],
      ['Words to know', `<dl class="gloss">${[['Throttle', 'Climb or descend. Centre the stick to hold your height.'], ['Yaw', 'Turn the drone’s nose left or right.'], ['Pitch', 'Fly forwards or backwards relative to the drone’s nose.'], ['Roll', 'Slide left or right without turning.'],
        ['Return to Home (RTH)', 'With GPS, the drone returns to its home point and lands.'], ['Attitude mode (ATTI)', 'The drone can drift with the wind even when you release the sticks.'], ['Combination Stick Command (CSC)', 'Move both sticks down and in to start or stop the motors on the ground.'], ['Gimbal', 'A mount that steadies the camera and lets you tilt it up or down.']]
        .map(([w, t]) => `<div><dt>${w}</dt><dd>${t}</dd></div>`).join('')}</dl>`],
      ['Gamepad', `<p>Connect a compatible gamepad or a transmitter in USB joystick mode. If a stick responds incorrectly, move it in one direction and choose the axis whose reading changes. Choose <b>Flip</b> to reverse that direction. The trainer cannot connect directly to a physical RC-N1.</p>
        <details ${GP.connected ? 'open' : ''}><summary>Set up gamepad sticks${icon('chevron')}</summary><div><p id="gpName" class="note"></p><div class="axes" id="axesLive"></div>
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
      ['Display', rows(row('Flight instruments', pick('hudMode', [['beginner', 'Beginner'], ['pro', 'Pro']]), 'Beginner uses plain labels. Pro adds battery voltage and signal indicators.'),
        row('Units', pick('units', [['m', 'Metric (m, m/s)'], ['ft', 'Imperial (ft, mph)']])),
        row('Time of day', pick('tod', [['day', 'Day'], ['golden', 'Golden hour'], ['dusk', 'Dusk']]), touchSticksOn() ? '' : 'Press N to change it while flying.'),
        row('Show the 3D remote', flip('showRC'), 'Hidden on small screens when touch sticks are active.'), row('Camera preview', flip('pip'), 'On larger screens, hide the remote in Chase or Cinema view to see the drone camera. The preview is off during guided flight and at Low graphics quality.'),
        row('Show arrows to the next target', flip('guide')), row('Light trails at speed', flip('trail')))],
      ['Flight', rows(row('Wind in free flight', bar('wind', 0, 12, 1), 'Set the base wind speed. Gusts can be stronger.', v('wind', `${wind} ${U.us()}`)),
        row('Battery', pick('battery', [['real', 'Standard (about 40 min hovering)'], ['fast', 'Fast (6× battery drain)'], ['off', 'Unlimited']])),
        row('Height limit', bar('maxAlt', 30, 500, 10), 'This limits the drone’s height above its home point in the simulator.', v('maxAlt', m(S.maxAlt))))],
      ['Safety', rows(row('Obstacle avoidance (APAS)', pick('avoid', [['bypass', 'Bypass (steer around or over)'], ['brake', 'Brake (slow down and stop)'], ['off', 'Off']]), 'Available in Cine, Normal and Return to Home. Sport disables avoidance during manual flight. Sensors can miss wires.'),
        row('Return to Home (RTH) height', bar('rthAlt', 20, 120, 5), 'Choose a height above obstacles on the return route. The simulator caps it at the height limit.', v('rthAlt', m(S.rthAlt))),
        row('Propeller stop', pick('cscStop', [['emergency', 'Emergency only'], ['anytime', 'Anytime']]), 'With Anytime selected, a two-stick command can cut the motors in flight and cause a crash.'))],
      ['Controls', rows(row('Stick mode', pick('stickMode', [['2', 'Mode 2 (default)'], ['1', 'Mode 1'], ['3', 'Mode 3']]), 'In Mode 2, use the left stick to climb, descend and turn. The right stick moves the drone forwards, backwards and sideways.'),
        row('Sensitivity', bar('sensitivity', 45, 100, 5), 'Lower the sensitivity for smaller movements and a gentler response to key presses.', v('sensitivity', S.sensitivity + '%')),
        row('Stick response (expo)', bar('expo', 0, .6, .05), 'Increase this value for finer control near the centre of each stick.', v('expo', S.expo.toFixed(2))),
        row('Touch sticks', pick('touch', [['auto', 'Auto (touchscreens)'], ['on', 'Always'], ['off', 'Never']])), row('Stick hints', flip('hints'), 'See which way to move the sticks during lessons.'))],
      ['Sound and graphics', rows(row('Volume', bar('volume', 0, 1, .05)), row('Ambient sounds', bar('ambience', 0, 1, .05), 'Adjust wind and background sounds separately from motors and alerts.'), row('Voice prompts', flip('voice')),
        row('Graphics', pick('quality', [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low (faster)']])))
        + '<div id="s-resetRow"><button class="btn" id="s-reset">Reset progress and records</button></div>']
    ]);
  },
  guide: () => sections([
    ['Before a real flight', `<p>This trainer simplifies GPS, obstacle sensing and Return to Home. For a real flight, follow the full checklist in the <a href="https://www.dji.com/mavic-3/downloads" target="_blank" rel="noopener" style="color:inherit">DJI Mavic 3 User Manual</a>.</p>
      <ol class="checks"><li><span>Check the weather, local flight rules and airspace restrictions. Choose a clear, level take-off area away from people.</span></li>
      <li><span>Charge the aircraft, remote and phone. Remove the storage cover and unfold the front arms before the rear arms.</span></li>
      <li><span>Check that the battery is secure and the sensors are clean. Inspect the propellers for damage and match marked propellers to marked motors.</span></li>
      <li><span>Resolve any warnings in DJI Fly. Confirm the home point and choose a return height that clears obstacles and respects local limits.</span></li>
      <li><span>Keep the drone in sight. Sensors can miss wires, branches and glass.</span></li></ol>`],
    ['Flight modes', table(['Mode', 'Top speed', 'Climb', 'Descent', 'Obstacle avoidance'], Object.entries(MODES).map(([key, mode]) => [
      `${mode.name} (${key})`, ...[mode.vmax, mode.vup, mode.vdn].map(n => `${Math.round(U.s(n))} ${U.us()}`), key === 'S' ? 'Off' : 'Available'
    ])) + '<p>These are the simulator’s speeds in still air. Sport needs extra room to stop. In Cine and Normal, choose Bypass, Brake or Off in Settings.</p>'],
    ['Stick modes', table(['Mode', 'Left stick', 'Right stick'], [['Mode 2 (default)', 'Throttle ↕ · Yaw ↔', 'Pitch ↕ · Roll ↔'], ['Mode 1', 'Pitch ↕ · Yaw ↔', 'Throttle ↕ · Roll ↔'], ['Mode 3', 'Pitch ↕ · Roll ↔', 'Throttle ↕ · Yaw ↔']])
      + `<p>You’re using Mode ${S.stickMode}. Open Controls for a diagram of your sticks.</p>`],
    ['Motors', `<ul><li>Hold <b>Take off</b> for one second to lift off automatically. In flight, the same button becomes <b>Land</b>.</li>
      <li>To start the motors manually, move both sticks to the lower inner corners or both to the lower outer corners. When the motors start, release both sticks. Then gently push the throttle up.</li>
      <li>After a manual landing, hold the throttle down until the motors stop.</li>
      <li>Leave <b>Propeller stop</b> on <b>Emergency only</b> to reduce the risk of stopping the motors in flight.</li></ul>`],
    ['Return to Home', `<ul><li>The simulator sets the home point at take-off with GPS. Look for the orange H on the map.</li>
      <li>Hold <b>${S.hudMode === 'beginner' ? 'Return' : 'RTH'}</b> for one second to fly home and land. Select <b>Cancel</b> or press <kbd>Space</kbd> to interrupt the return.</li>
      <li>More than ${Math.round(U.d(50))} ${U.ud()} from home, the drone climbs to the return height if needed. Closer in, it can return at a lower height. Check the route for obstacles.</li>
      <li>With GPS, a low battery can start a 10-second countdown to Return to Home (RTH). At 10% battery the simulator starts a forced landing that you cannot cancel.</li></ul>`],
    ['Status lights', table(['Light on the simulated drone', 'Meaning'], [['Green blink at the rear', 'GPS is active.'], ['Yellow blink at the rear', 'GPS is off. Expect drift.'], ['Alternating yellow and green', 'The drone is returning home.'], ['Red blink at the rear', 'Battery below 25%. The light flashes faster below 15%.'], ['Red lights at the front', 'These mark the nose and dim when you take a photo or record a video.']])],
    ['Mavic 3 specifications', table(null, [['Take-off weight', '895 g'], ['Maximum flight time', '46 minutes in flight or 40 minutes hovering in DJI’s windless tests. Actual flight time varies.'], ['Rated wind resistance', '12 m/s'], ['Main camera', '20 MP, 4/3 sensor, 24 mm equivalent'], ['Telephoto camera', '12 MP, 162 mm equivalent'],
      ['Gimbal tilt', '−90° to +35°'], ['Battery', '5,000 mAh, 15.4 V, 77 Wh']])],
    ['Practice tips', `<ul><li>Start in Normal mode. Try Cine for small movements and smooth camera shots.</li><li>With GPS, release the sticks to brake and hover. In the ATTI lesson, steer gently against the drift.</li>
      <li>When the drone faces you, its left is your right. Use Drone camera view to see which way the nose points.</li></ul>`]
  ]),
  photos() {
    const how = touchSticksOn() ? 'Choose <b>Drone camera</b> and tap the shutter to take a photo. Tap <b>Photo</b> to switch to video, then tap the shutter to start or stop recording.' : 'Press <kbd>P</kbd> in flight to take a photo. Press <kbd>V</kbd> to switch to video, then <kbd>P</kbd> to start or stop recording.';
    const save = (m, label) => `<a class="btn icon" href="${m.url}" download="${m.name}" aria-label="Download ${label}" title="Download ${label}">${icon('download')}</a>`;
    if (!clips.length && !APP.photos.length) return `<div class="empty">${icon('camera')}<b>No photos or videos yet</b><p>${how}</p></div>`;
    return `<div class="gallery">${clips.map((c, i) => `<figure class="clip"><video aria-label="Flight video ${i + 1}" controls playsinline preload="metadata" src="${c.url}"></video>${save(c, `video ${i + 1}`)}</figure>`).join('')}
      ${APP.photos.map((p, i) => `<figure><button class="open" aria-label="Enlarge photo ${i + 1}"><img src="${p.url}" alt=""></button>${save(p, `photo ${i + 1}`)}</figure>`).join('')}</div><div class="big" id="bigPhoto"></div>
      <p class="note">This tab holds the latest 30 photos and 5 videos. <b>Download anything you want to keep before reloading or closing the page.</b></p><p class="note">${how} Videos are silent. Pausing the flight stops recording.</p>`;
  },
  about: () => `<h3>Why I built it</h3><p>I wanted to learn how to fly a drone, so I built this simulator to practise. Here you can try a manoeuvre, see how the drone responds and repeat it at your own pace.</p>
    <h3>Before you fly outdoors</h3><p>This is an independent trainer. DJI has no affiliation with the project and does not endorse it. For real flights, follow the aircraft manual and local aviation rules.</p>`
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
        if (k === 'units') { refreshSliders(); if (L.cur) renderLesson(); if (COACH.active) renderCoach(); }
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
      row.innerHTML = '<p>Clear guided flight and lesson progress, stars, best times and your time trial replay? You can’t undo this.</p><button class="btn" id="s-keep">Keep my progress</button><button class="btn danger" id="s-clear">Clear progress</button>';
      $('#s-clear').onclick = () => { S.coachDone = false; S.done = {}; S.best = {}; S.stars = {}; S.race = {}; saveS(); refreshMenu(); row.innerHTML = '<p role="status">Progress and time trial records cleared.</p>'; };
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
  $('#gpName').textContent = GP.connected ? `Connected to ${GP.id}` : 'No gamepad detected. Connect one and press a button.';
  const ax = GP.axes || []; if (box.children.length !== ax.length) box.innerHTML = ax.map((_, i) => `<div>Axis ${i} <span>0.00</span><i></i></div>`).join('');
  ax.forEach((v, i) => { const d = box.children[i]; d.querySelector('span').textContent = v.toFixed(2); const bar = d.querySelector('i'); bar.style.setProperty('--v', v.toFixed(3)); bar.classList.toggle('neg', v < 0); });
}

