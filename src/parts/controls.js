/* ---------- touch sticks ---------- */
function touchSticksOn() { return S.touch === 'on' || (S.touch === 'auto' && matchMedia('(pointer: coarse)').matches); }
for (const s of ['L', 'R']) {
  const el = $('#touch' + s), stick = PTR[s];
  el.knob = el.querySelector('i');
  const move = e => {
    const r = el.getBoundingClientRect(), reach = r.width * .35;
    // Ignore small sideways errors on a straight push, keeping diagonal corners
    // available for the two-stick motor command.
    const x = (e.clientX - r.left - r.width / 2) / reach, y = -(e.clientY - r.top - r.height / 2) / reach;
    const axis = (v, across) => {
      const margin = Math.min(.12, Math.abs(across) * .15);
      return Math.sign(v) * clamp((Math.abs(v) - margin) / (1 - margin), 0, 1);
    };
    stick.x = axis(x, y); stick.y = axis(y, x);
  };
  el.addEventListener('pointerdown', e => {
    if (APP.paused || stick.on || e.button !== 0) return;
    initAudio(); e.preventDefault(); el.setPointerCapture(e.pointerId);
    stick.pointer = e.pointerId; stick.on = true; el.classList.add('pressed'); move(e);
  });
  el.addEventListener('pointermove', e => { if (stick.on && stick.pointer === e.pointerId) move(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, e => {
    if (e.pointerId !== stick.pointer) return;
    releaseStick(s);
  });
}
function releaseStick(s) {
  const stick = PTR[s];
  stick.on = false; stick.x = stick.y = 0; stick.pointer = null;
  $('#touch' + s).classList.remove('pressed');
}
function updateTouch() {
  if ($('#touchL').hidden) return;
  for (const s of ['L', 'R']) {
    const el = $('#touch' + s), x = STK[s.toLowerCase() + 'x'], y = STK[s.toLowerCase() + 'y'];
    const reach = el.clientWidth * .335 / Math.max(1, Math.hypot(x,y));
    const pos = `translate(${(x * reach).toFixed(1)}px, ${(-y * reach).toFixed(1)}px)`;
    if (el.knob.style.transform !== pos) el.knob.style.transform = pos;
  }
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
  const requested = APP.rcOverride ?? (L.cur?.locked ? true : COACH.active ? false : S.showRC);
  const rcOn = !!(VIEW.mode === 'fpv' ? VIEW.cameraRemote : requested) && !(touch && narrow) && APP.started && !VIEW.clean;
  $('#rcWrap').hidden = !rcOn;
  $('#app').classList.toggle('rc-visible', rcOn);
  const showBar = !rcOn && !touch && APP.started;
  $('#keybar').hidden = !showBar;
  $('#rcShowFloat').hidden = rcOn || (touch && narrow) || !APP.started || (showBar && innerWidth > 860);
  if (!touch) for (const s of ['L','R']) if (PTR[s].pointer != null) releaseStick(s);
  hud.t = 0;
  refreshViewButtons();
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
  $('#btnPause').classList.toggle('braking', act.Space);
}
// The same hint appears on the actual key or stick the learner needs.
const capCodes = { L: { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD' }, R: { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight' } };
function showInputHint() {
  const hints = (COACH.active || (L.cur && S.hints)) && !D.auto ? rcGhost : [];
  for (const s of ['L', 'R']) {
    const h = hints.find?.(x => x.s === s);
    const dirs = h ? (h.x ? (h.x < 0 ? 'l' : 'r') : '') + (h.y ? (h.y < 0 ? 'd' : 'u') : '') : '';
    const pad = $('#touch' + s);
    if (pad.prompt === dirs) continue;
    pad.prompt = dirs; pad.classList.toggle('prompt', !!dirs);
    for (const a of pad.querySelectorAll('[data-dir]')) a.classList.toggle('hint', dirs.includes(a.dataset.dir));
    for (const [d, code] of Object.entries(capCodes[s])) $('#keybar [data-k=' + code + ']').classList.toggle('hint', dirs.includes(d));
  }
}
// Mouse users can also hold a key on the screen.
const screenKeys = new Set();
for (const el of kbCaps) {
  const key = el.dataset.k;
  el.addEventListener('pointerdown', e => {
    if (APP.paused || e.button !== 0) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId); screenKeys.add(key);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) el.addEventListener(type, () => screenKeys.delete(key));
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
// The hold itself performs the command. Touch browsers can dispatch a
// second click to whichever button replaces it under the released finger
// (notably Cancel, once Return starts). Swallow only that gesture's click.
const holdPointers = new Set();
let releasedHold;
document.addEventListener('pointerdown', () => { releasedHold = null; }, true);
document.addEventListener('pointercancel', e => holdPointers.delete(e.pointerId), true);
document.addEventListener('pointerup', e => {
  releasedHold = holdPointers.delete(e.pointerId) ? e : null;
}, true);
document.addEventListener('click', e => {
  const up = releasedHold;
  releasedHold = null;
  if (!up || !e.detail || e.timeStamp - up.timeStamp > 700) return;
  if (e.pointerId != null && e.pointerId >= 0 ? e.pointerId !== up.pointerId :
      Math.hypot(e.clientX - up.clientX, e.clientY - up.clientY) > 12) return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
for (const [id, k] of [['#btnTakeoff', 'to'], ['#btnRth', 'rth']]) {
  const b = $(id); let pointer;
  b.addEventListener('pointerdown', e => {
    if (e.button !== 0 || APP.paused || pointer != null) return;
    e.preventDefault(); b.setPointerCapture(e.pointerId); pointer = e.pointerId;
    holdPointers.add(e.pointerId);
    holdStart(k, 'button');
  });
  b.addEventListener('pointermove', e => {
    if (pointer !== e.pointerId) return;
    const r = b.getBoundingClientRect(), slack = e.pointerType === 'touch' ? 22 : 5;
    if (e.clientX < r.left-slack || e.clientX > r.right+slack || e.clientY < r.top-slack || e.clientY > r.bottom+slack) holdCancel(k, 'button');
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(type, e => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    if (type === 'pointerup') holdEnd(k, 'button'); else holdCancel(k, 'button');
  });
  b.addEventListener('contextmenu', e => e.preventDefault());
  // Enter and screen readers send a click without a pointer.
  b.addEventListener('click', e => { if (!APP.paused && e.detail === 0) { initAudio(); startAuto(k === 'rth' ? 'rth' : D.airborne ? 'land' : 'takeoff'); } });
}
$('#btnPause').addEventListener('click', pausePress);
$('#btnShutter').addEventListener('click', () => { initAudio(); shutter(); });
$('#btnPV').addEventListener('click', togglePV);
$('#tiltSlider').oninput = e => { D.gimbalTarget = null; D.gimbal = +e.target.value; };
$('#tiltSlider').onpointerup = e => e.target.blur();
$('#tiltCenter').onclick = () => { D.gimbalTarget = 0; };
$('#tiltDown').onclick = () => { D.gimbalTarget = -90; };
$$('#zoom button').forEach(b => b.addEventListener('click', () => { setZoom(+b.dataset.z); dismissFlightPop(true); }));
$$('#viewSwitch [data-view]').forEach(b => b.addEventListener('click', () => {
  dismissFlightPop(true); initAudio(); setView(b.dataset.view);
}));
$('#mapClose').onclick = () => dismissFlightPop(true);
$('#btnMenu').addEventListener('click', () => toggleMenu(true));
$('#btnHudMode').addEventListener('click', () => { dismissFlightPop(true); setHudMode(S.hudMode === 'beginner' ? 'pro' : 'beginner'); });
$('#btnHelp').addEventListener('click', () => openPanel('controls'));
$('#btnRthNow').addEventListener('click', () => { initAudio(); APP.confirmRth(); });
$('#btnRthCancel').addEventListener('click', () => { initAudio(); APP.cancelRth(); });
// All in-flight disclosures share one focus and dismissal model.
let flightPop = null;
function dismissFlightPop(restore = false) {
  if (!flightPop) return;
  const { button, panel } = flightPop; flightPop = null;
  button.setAttribute('aria-expanded', 'false'); panel.hidden = true;
  if (restore) button.focus({ preventScroll: true });
}
for (const id of ['modeBadge','btnView','mapButton','zoomCycle','btnCamToggle']) {
  const button = $('#' + id), panel = $('#' + button.getAttribute('aria-controls'));
  button.addEventListener('click', e => {
    if (flightPop?.panel === panel) { dismissFlightPop(true); return; }
    dismissFlightPop();
    panel.hidden = false; flightPop = { button, panel };
    button.setAttribute('aria-expanded', 'true');
    if (id === 'mapButton') drawNav();
    if (!e.detail) (panel.querySelector('[aria-pressed=true]') || panel.querySelector('button'))?.focus({ preventScroll: true });
  });
}
$$('#modeMenu [data-mode]').forEach(b => b.addEventListener('click', () => { initAudio(); setMode(b.dataset.mode); dismissFlightPop(true); }));
function outsideFlightPop(e) {
  if (!flightPop || flightPop.panel.contains(e.target) || flightPop.button.contains(e.target)) return;
  dismissFlightPop();
}
document.addEventListener('pointerdown', outsideFlightPop, true);
document.addEventListener('focusin', outsideFlightPop);
addEventListener('orientationchange', () => { dismissFlightPop(); clearFlightInputs(); });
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
  if (flightPop && (c === 'Escape' || c === 'Tab' && !flightPop.panel.contains(e.target) && e.shiftKey)) {
    dismissFlightPop(true); if (c === 'Escape') { e.preventDefault(); return; }
  }
  if (flightPop && !APP.paused && c.startsWith('Arrow') && flightPop.panel.contains(e.target)) {
    e.preventDefault();
    const rows = [...flightPop.panel.querySelectorAll('button')], d = c === 'ArrowUp' || c === 'ArrowLeft' ? -1 : 1;
    rows[(rows.indexOf(e.target) + rows.length + d) % rows.length]?.focus(); return;
  }
  if (c === 'Space' && e.target.matches?.('button:focus-visible') && !e.repeat && e.target.matches('#modeBadge,#btnView,[data-view],.flight-pop button,#mapButton,#btnTakeoff,#btnRth,#btnClean,#btnCamToggle,#btnShutter,#btnPV,#zoomCycle')) return;
  if (!APP.paused && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) e.preventDefault();
  initAudio();
  if (c === 'Escape') {
    if (!APP.panel && !$('#menu').hidden && INTRO.part >= 0) { inspectPart(-1); $('#tour').focus(); return; }
    if (VIEW.clean) { setCleanView(false); return; }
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
  if (flightPop && ['KeyC','KeyB','KeyM','KeyR'].includes(c)) dismissFlightPop();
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
    case 'KeyH': holdStart('rth', 'keyboard'); break;
    case 'KeyT': holdStart('to', 'keyboard'); break;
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
  if (e.code === 'KeyH') holdEnd('rth', 'keyboard');
  if (e.code === 'KeyT') holdEnd('to', 'keyboard');
});
addEventListener('blur', clearFlightInputs);

