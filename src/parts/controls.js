/* ---------- touch sticks ---------- */
function touchSticksOn() { return S.touch === 'on' || (S.touch === 'auto' && matchMedia('(pointer: coarse)').matches); }
for (const s of ['L', 'R']) {
  const el = $('#touch' + s), knob = el.querySelector('i');
  const set = e => { const r = el.getBoundingClientRect(), R = r.width / 2 - 14; PTR[s].x = clamp((e.clientX - r.left - r.width / 2) / R, -1, 1); PTR[s].y = clamp(-(e.clientY - r.top - r.height / 2) / R, -1, 1); };
  el.addEventListener('pointerdown', e => { initAudio(); e.preventDefault(); el.setPointerCapture(e.pointerId); PTR[s].on = true; set(e); });
  el.addEventListener('pointermove', e => { if (PTR[s].on) set(e); });
  const up = () => PTR[s].on = false; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.knob = knob;
}
function updateTouch() {
  if ($('#touchL').hidden) return;
  for (const s of ['L', 'R']) { const el = $('#touch' + s), R = el.clientWidth / 2 - 14; el.knob.style.transform = `translate(${(STK[s.toLowerCase() + 'x'] * R).toFixed(1)}px, ${(-STK[s.toLowerCase() + 'y'] * R).toFixed(1)}px)`; }
}
function applyRcLabels() {
  const m = S.rcLabelMode || 'clean';
  const w = $('#rcWrap');
  w.classList.toggle('lbl-clean', m === 'clean');
  w.classList.toggle('lbl-all', m === 'all');
  w.classList.toggle('lbl-off', m === 'off');
  $('#rcLabBtn').textContent = m === 'clean' ? 'All labels' : m === 'all' ? 'Hide labels' : 'Show labels';
}
function applyLayout() {
  const size = S.remoteSize;
  $('#app').classList.toggle('rc-small',size === 'Small');
  $('#app').classList.toggle('rc-large',size === 'Large');
  $('#rcSize span').textContent = size;
  $('#rcSize').setAttribute('aria-label','Remote size, '+size+'. Press to change.');
  for (const label of RC.labEls || []) label.half = 0;
  $('#app').classList.toggle('remote-lesson', L.cur?.id === 'remote');
  const touch = touchSticksOn(), narrow = innerWidth < 900 || innerHeight < 520;
  $('#app').classList.toggle('touch-ui', touch);
  updateCamRail();
  $('#touchL').hidden = $('#touchR').hidden = !touch;
  const rcOn = (VIEW.mode === 'fpv' ? VIEW.cameraRemote : S.showRC) && !(touch && narrow) && APP.started;
  $('#rcWrap').hidden = !rcOn;
  $('#app').classList.toggle('rc-visible', rcOn);
  const showBar = !rcOn && !touch && APP.started;
  $('#keybar').hidden = !showBar;
  $('#rcShowFloat').hidden = rcOn || (touch && narrow) || !APP.started || (showBar && innerWidth > 860);
}
const kbCaps = [...document.querySelectorAll('#keybar .kcap')];
function updateKeybar() {
  if ($('#keybar').hidden) return;
  const act = {
    KeyW: keys.has('KeyW') || STK.ly > 0.18,
    KeyS: keys.has('KeyS') || STK.ly < -0.18,
    KeyA: keys.has('KeyA') || STK.lx < -0.18,
    KeyD: keys.has('KeyD') || STK.lx > 0.18,
    ArrowUp: keys.has('ArrowUp') || keys.has('KeyI') || STK.ry > 0.18,
    ArrowDown: keys.has('ArrowDown') || keys.has('KeyK') || STK.ry < -0.18,
    ArrowLeft: keys.has('ArrowLeft') || keys.has('KeyJ') || STK.rx < -0.18,
    ArrowRight: keys.has('ArrowRight') || keys.has('KeyL') || STK.rx > 0.18,
    Space: keys.has('Space') || D.pauseT > 0
  };
  for (const el of kbCaps) el.classList.toggle('on', !!act[el.dataset.k]);
}
$('#rcSize').addEventListener('click', () => {
  const sizes = CHOICES.remoteSize;
  S.remoteSize = sizes[(sizes.indexOf(S.remoteSize)+1)%sizes.length];
  saveS(); applyLayout();
});
$('#rcToggle').addEventListener('click', () => toggleRC(false));
$('#rcLabBtn').addEventListener('click', () => {
  const order = ['clean', 'all', 'off'];
  S.rcLabelMode = order[(order.indexOf(S.rcLabelMode || 'clean') + 1) % 3];
  S.rcLabels = S.rcLabelMode !== 'off';
  saveS(); applyRcLabels();
});
applyRcLabels();
$('#rcShow').addEventListener('click', () => toggleRC(true));
$('#rcShowFloat').addEventListener('click', () => toggleRC(true));

/* ---------- HUD buttons ---------- */
for (const [id, k] of [['#btnTakeoff', 'to'], ['#btnRth', 'rth']]) {
  const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); holdStart(k); });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(type, () => holdEnd(k, true));
  // Enter on the focused button, or a screen reader, cannot hold it down. Those send a click without a pointer.
  b.addEventListener('click', e => { if (e.detail === 0) { initAudio(); startAuto(k === 'rth' ? 'rth' : D.airborne ? 'land' : 'takeoff'); } });
}
$('#btnPause').addEventListener('click', pausePress);
$('#btnShutter').addEventListener('click', () => { initAudio(); shutter(); });
$('#btnPV').addEventListener('click', togglePV);
$('#zoomCycle').onclick = cycleZoom;
$('#tiltSlider').oninput = e => { D.gimbalTarget = null; D.gimbal = +e.target.value; };
$('#tiltCenter').onclick = () => { D.gimbalTarget = 0; };
$('#btnView').addEventListener('click', cycleView);
$('#btnCamToggle').addEventListener('click', () => { APP.camOpen = !APP.camOpen; updateCamRail(); });
$$('#zoom button').forEach(b => b.addEventListener('click', () => setZoom(+b.dataset.z)));
$('#btnMenu').addEventListener('click', () => toggleMenu(true));
$('#btnHudMode').addEventListener('click', () => setHudMode(S.hudMode === 'beginner' ? 'pro' : 'beginner'));
$('#btnHelp').addEventListener('click', () => openPanel('controls'));
$('#btnRthNow').addEventListener('click', () => { initAudio(); APP.confirmRth(); });
$('#btnRthCancel').addEventListener('click', () => { initAudio(); APP.cancelRth(); });
function modeMenu(open) { $('#modeMenu').hidden = !open; $('#modeBadge').setAttribute('aria-expanded', open); }
$('#modeBadge').addEventListener('click', e => { e.stopPropagation(); modeMenu($('#modeMenu').hidden); });
$$('#modeMenu button').forEach(b => b.addEventListener('click', () => { initAudio(); setMode(b.dataset.mode); modeMenu(false); }));
document.addEventListener('click', e => { if (!$('#modeMenu').hidden && !e.target.closest('#modeWrap')) modeMenu(false); });
// A finger never sees a tooltip. Holding any flight button shows its explanation instead of pressing it.
{
  let timer, shown;
  const stop = () => clearTimeout(timer);
  $('#app').addEventListener('pointerdown', e => {
    stop(); shown = false;
    const b = e.pointerType === 'touch' && e.target.closest('button[title]');
    if (b && !b.closest('#menu, .overlay') && b.id !== 'btnTakeoff' && b.id !== 'btnRth') timer = setTimeout(() => { shown = true; toast(b.title.replace(/ \([^)]*\)$/, '')); }, 600);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointermove']) $('#app').addEventListener(type, e => { if (type !== 'pointermove' || Math.hypot(e.movementX, e.movementY) > 6) stop(); });
  $('#app').addEventListener('click', e => { if (shown) { shown = false; e.stopPropagation(); e.preventDefault(); } }, true);
}

/* ---------- keyboard ---------- */
addEventListener('keydown', e => {
  if (e.code !== 'Escape' && e.target.closest?.('input,select,textarea')) return;
  // Browser shortcuts are not stick input. macOS also never reports the release of a key held with Command.
  if (e.ctrlKey || e.metaKey || e.altKey) { if (e.metaKey) clearFlightInputs(); return; }
  const c = e.code;
  if ($('#training').open || $('#places').open) return;
  if (!APP.paused && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) e.preventDefault();
  initAudio();
  if (c === 'Escape') {
    if (!APP.panel && !$('#menu').hidden && INTRO.part >= 0) { inspectPart(-1); $('#tour').focus(); return; }
    if (VIEW.clean) { setCleanView(false); return; }
    if (!$('#modeMenu').hidden) { modeMenu(false); $('#modeBadge').focus(); return; }
    if (!$('#panel').hidden) closePanel(); else if (!$('#modal').hidden) { } else if (APP.started) toggleMenu(); return;
  }
  if (c === 'KeyR' && D.crashed && !$('#modal').hidden && $('#menu').hidden) {
    modalClose();
    if (L.cur) { L.retry = true; restartLesson(); }
    else if (RACE.active) startRace();
    else if (COACH.active) startCoach();
    else { resetDrone(); APP.paused = false; toast('Reset on the home pad', 'ok'); }
    return;
  }
  if (e.repeat || APP.paused || APP.panel) return;
  keys.add(c);
  switch (c) {
    case 'Digit1': case 'Numpad1': setMode('C'); break;
    case 'Digit2': case 'Numpad2': setMode('N'); break;
    case 'Digit3': case 'Numpad3': setMode('S'); break;
    case 'KeyF': FN.held = true; FN.usedZoom = false; FN.cooldown = 0; rcPress('rcFn'); break;
    case 'KeyQ': if (FN.held) { FN.usedZoom = true; stepZoom(1); sfx.beep(980); FN.cooldown = 0.28; } break;
    case 'KeyE': if (FN.held) { FN.usedZoom = true; stepZoom(-1); sfx.beep(820); FN.cooldown = 0.28; } break;
    case 'KeyP': shutter(); break;
    case 'KeyV': togglePV(); break;
    case 'KeyB': setCleanView(!VIEW.clean); break;
    case 'KeyC': cycleView(); break;
    case 'KeyZ': cycleZoom(); break;
    case 'KeyM': toggleRC(); break;
    case 'Space': rcPress('rcRth'); pausePress(); break;
    case 'KeyH': holdStart('rth'); break;
    case 'KeyT': holdStart('to'); break;
    case 'KeyN': cycleTod(); break;
    case 'KeyR': if (L.cur) restartLesson(); else if (RACE.active) startRace(); else if (COACH.active) startCoach(); else { resetDrone(); toast('Reset on the home pad'); } break;
  }
});
addEventListener('keyup', e => {
  keys.delete(e.code);
  if (e.code === 'KeyF') {
    const tap = FN.held && !FN.usedZoom && !APP.paused;
    FN.held = false; FN.usedZoom = false;
    if (tap) fnButton();
  }
  if (e.code === 'KeyH') holdEnd('rth');
  if (e.code === 'KeyT') holdEnd('to');
});
addEventListener('blur', clearFlightInputs);

