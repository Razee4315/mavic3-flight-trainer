/* ---------- RC-N1 remote (Model RC231) — authentic light cool-grey shell, rubber rear grips,
   knurled aluminum thumbsticks, exact front layout, integrated telescoping top phone clamp & DJI Fly UI.
   Units: millimetres. Face of the remote is the XZ plane (Y up), the pilot is toward +Z. */
function rcLabels() {
  const m = MAPS[S.stickMode], inv = {}; for (const k in m) inv[m[k]] = k;
  const N = {
    thr: ['Climb', 'Descend', 'THROTTLE', 'Up, down'],
    yaw: ['Turn left', 'Turn right', 'YAW', 'turn'],
    pit: ['Forward', 'Back', 'PITCH', 'Forward, back'],
    rol: ['Left', 'Right', 'ROLL', 'slide']
  };
  const plain = (y, x) => (y === N.pit && x === N.rol) ? 'Move' : `${y[3]}, ${x[3]}`;
  const full = (y, x) => (y === N.pit && x === N.rol) ? 'Forward / Back & Slide Left / Right' : `${y[3].replace('/', ' / ')} & ${x[3]} Left / Right`;
  const L = { y: N[inv.ly], x: N[inv.lx] }, R = { y: N[inv.ry], x: N[inv.rx] };
  L.plain = plain(L.y, L.x); L.full = full(L.y, L.x);
  R.plain = plain(R.y, R.x); R.full = full(R.y, R.x);
  return { L, R };
}
PIL.screen.material.map = feed.texture; PIL.screen.material.color.set(0xffffff); PIL.screen.material.needsUpdate = true;
function frameRC(aspect) {
  rcCam.aspect = aspect;
  rcCam.fov = 26.2;
  rcCam.position.set(0, 411, 156); // steep enough to read the phone, which lies flat like the real one
  rcCam.lookAt(0, 2, -43);
  rcCam.updateProjectionMatrix();
}

/* labels: clean collision-free HTML chips projected onto the 3D RC-N1 */
const rcLab = $('#rcLabels');
function buildRC() {
  const lab = rcLabels(), mk = (id, html, cls = '') => `<span class="rl ${cls}" data-a="${id}">${html}<i class="to"></i></span>`;
  const keys2 = { L: ['W', 'S', 'A', 'D'], R: ['↑', '↓', '←', '→'] };
  let h = '';
  for (const s of ['L', 'R']) {
    const l = lab[s], k = keys2[s], kTag = s === 'L' ? 'WASD' : 'Arrows';
    h += mk('cap' + s, `${l.plain} <kbd>${kTag}</kbd>`, 'stick-hdr');
    // Around the stick itself there is only room for the key. The word appears when a lesson asks for that direction.
    ['up', 'dn', 'lt', 'rt'].forEach((d, i) => { h += mk(d + s, `<b>${[...l.y, ...l.x][[0, 1, 4, 5][i]]}</b><kbd>${k[i]}</kbd>`, 'dir'); });
  }
  h += mk('rcDial', 'Gimbal dial <kbd>Q</kbd><kbd>E</kbd>', 'btn-chip')
    + mk('rcShutter', 'Shutter <kbd>P</kbd>', 'btn-chip')
    + mk('rcRth', 'Hover / RTH <kbd>Space</kbd><kbd>H</kbd>', 'btn-chip')
    + mk('rcMode', 'Flight mode <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd>', 'btn-chip')
    + mk('rcFn', 'Fn · Level / down <kbd>F</kbd>', 'btn-chip')
    + mk('rcPV', 'Photo or video <kbd>V</kbd>', 'btn-chip')
    + mk('rcPower', 'Power · Check battery', 'btn-chip');
  rcLab.innerHTML = h;
  const tl = $('#tLlbl'), tr = $('#tRlbl');
  tl.textContent = lab.L.plain;
  tr.textContent = lab.R.plain;
  $('#kbLblL').textContent = lab.L.plain;
  $('#kbLblR').textContent = lab.R.plain;
  for (const el of $$('#keybar [data-k]')) {
    const key = el.dataset.k, labels = key.startsWith('Key') ? lab.L : lab.R;
    const action = { KeyW: labels.y[0], KeyS: labels.y[1], KeyA: labels.x[0], KeyD: labels.x[1],
      ArrowUp: labels.y[0], ArrowDown: labels.y[1], ArrowLeft: labels.x[0], ArrowRight: labels.x[1] }[key];
    el.title = action; el.setAttribute('aria-label', action);
  }
  RC.labEls = [...rcLab.children];
}
const _la = new V3();
function labelAnchor(id) {
  const m = id.match(/^(cap|up|dn|lt|rt)([LR])$/);
  if (m) { const c = RC.well[m[2]], T = RC.top; return _la.set(c.x + (m[1] === 'lt' ? -17 : m[1] === 'rt' ? 17 : 0), T, c.z + (m[1] === 'up' ? -23 : m[1] === 'dn' ? 21 : m[1] === 'cap' ? 62 : 1)); }
  _la.copy(RC.anchors[id] || RC.well.L);
  if (id === 'rcRth') { _la.z -= 12; _la.x -= 4; }
  if (id === 'rcPower') { _la.z -= 12; _la.x += 4; }
  if (id === 'rcMode') _la.z -= 12;
  if (id === 'rcFn' || id === 'rcPV') _la.z += 12;
  if (id === 'rcDial') { _la.x -= 6; _la.z -= 6; }
  if (id === 'rcShutter') { _la.x += 6; _la.z -= 6; }
  return _la;
}
function actToRcId(a) {
  if (!a) return null;
  if (a.startsWith('well')) return a;
  if (a.startsWith('mode')) return 'rcMode';
  return { rth: 'rcRth', dial: 'rcDial', shutter: 'rcShutter', fn: 'rcFn', pv: 'rcPV', power: 'rcPower' }[a] || null;
}
function placeLabels(w, h) {
  if (!RC.labEls) return;
  const hov = RC.hoverId, at = {};
  for (const e of RC.labEls) {
    const id = e.dataset.a;
    labelAnchor(id).project(rcCam);
    at[id] = { x: (_la.x + 1) / 2 * w, y: (1 - _la.y) / 2 * h, half: (e.half ||= e.offsetWidth / 2) };
  }
  for (const s of ['L', 'R']) { at['lt' + s].x -= at['lt' + s].half; at['rt' + s].x += at['rt' + s].half; } // beside the stick, never over it
  // On a small remote the turn and slide labels meet in the middle. Keep each pair on its own half.
  at.rtL.x = Math.min(at.rtL.x, w / 2 - at.rtL.half - 2); at.ltL.x = Math.min(at.ltL.x, at.rtL.x - at.rtL.half - at.ltL.half - 3);
  at.capL.x = Math.min(at.capL.x, w / 2 - at.capL.half - 2); at.capR.x = Math.max(at.capR.x, w / 2 + at.capR.half + 2); // long names in modes 1 and 3
  at.ltR.x = Math.max(at.ltR.x, w / 2 + at.ltR.half + 2); at.rtR.x = Math.max(at.rtR.x, at.ltR.x + at.ltR.half + at.rtR.half + 3);
  // Button names would cover the very buttons they point at. Stack them beside the remote, each with a line.
  const roomy = innerWidth > 980;
  // Keep the molded face readable. Park captions on either side of the sticks.
  if (roomy && !touchSticksOn()) {
    for (const side of ['L','R']) {
      const cap = at['cap'+side], sign = side === 'L' ? -1 : 1;
      const gap = w*.345 + cap.half + 9;
      if (innerWidth/2 - gap - cap.half > 330) {
        cap.x = w/2 + sign*gap;
        cap.y = h*.60;
      }
    }
  }
  for (const [side, ids] of [['l', ['rcDial', 'rcRth', 'rcMode', 'rcFn']], ['r', ['rcShutter', 'rcPower', 'rcPV']]]) {
    const step = Math.min(30, h * .11);
    ids.forEach((id, i) => {
      const e = RC.labEls.find(x => x.dataset.a === id), L = side === 'l', beside = roomy && (S.rcLabelMode === 'all' || rcHl.includes(id)); e.classList.toggle('side', beside); e.classList.toggle(side, beside); if (!beside) return;
      _la.copy(RC.anchors[id]).project(rcCam);
      const x = L ? -at[id].half - 2 : w + at[id].half + 2, y = h * .07 + i * step, // above the readouts, clear of the sticks
        edge = L ? -2 : w + 2, dx = (_la.x + 1) / 2 * w - edge, dy = (1 - _la.y) / 2 * h - y;
      at[id].x = x; at[id].y = y;
      e.style.setProperty('--w', Math.hypot(dx, dy).toFixed(1) + 'px'); e.style.setProperty('--a', (L ? Math.atan2(dy, dx) : Math.atan2(-dy, -dx)).toFixed(3) + 'rad');
    });
  }
  for (const e of RC.labEls) {
    const id = e.dataset.a;
    e.style.transform = `translate(${at[id].x.toFixed(1)}px, ${at[id].y.toFixed(1)}px) translate(-50%, -50%)`;
    const isHl = rcHl.includes(id) || (id.endsWith('L') && rcHl.includes('wellL') && !id.startsWith('rc')) || (id.endsWith('R') && rcHl.includes('wellR') && !id.startsWith('rc'));
    const isHov = hov && (hov === id || (id === 'capL' && hov === 'wellL') || (id === 'capR' && hov === 'wellR'));
    const hint = id.match(/^(up|dn|lt|rt)([LR])$/);
    const move = hint && rcGhost.find(m=>m.s === hint[2]);
    const aim = move && (hint[1]==='up' ? move.y>0 : hint[1]==='dn' ? move.y<0 : hint[1]==='lt' ? move.x<0 : move.x>0);
    const lit = !!(hint && move ? aim : isHl); if (e.classList.contains('hl') !== lit) { e.classList.toggle('hl', lit); e.half = 0; } // its width changes
    e.classList.toggle('hov', !!isHov);
  }
}
/* pointer: drag the sticks, click buttons, flip the switch, roll the dial, authentic Power tap & tap-then-hold */
{
  const wrap = $('#rcWrap'), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new V3(0, 1, 0), -(RC.top + 16)), hp = new V3();
  let drag = null;
  const pick = e => { const r = wrap.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, rcCam); return ray.intersectObjects(RC.hits, false)[0]; };
  const setStick = (s, e) => { const r = wrap.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, rcCam); if (!ray.ray.intersectPlane(plane, hp)) return; const c = RC.well[s]; PTR[s].x = clamp((hp.x - c.x) / 13, -1, 1); PTR[s].y = clamp(-(hp.z - c.z) / 13, -1, 1); };
  wrap.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    initAudio(); const hit = pick(e); if (!hit) return; e.preventDefault();
    const a = hit.object.userData.act; wrap.setPointerCapture(e.pointerId);
    if (a.startsWith('well')) { const s = a[4]; drag = { s }; PTR[s].on = true; setStick(s, e); wrap.style.cursor = 'grabbing'; }
    else if (a.startsWith('mode')) setMode(a[4]);
    else if (a === 'rth') { holdStart('rth'); drag = { rth: true }; }
    else if (a === 'dial') drag = { dial: e.clientX, dy: e.clientY };
    else if (a === 'shutter') { rcPress('rcShutter'); shutter(); }
    else if (a === 'fn') { rcPress('rcFn'); fnButton(); }
    else if (a === 'pv') { rcPress('rcPV'); togglePV(); }
    else if (a === 'power') {
      rcPress('rcPower');
      const now = performance.now() / 1000, p = RC.pwr;
      p.holding = true; p.holdT = 0; p.fired = false;
      p.doubleTap = (now - p.lastTap) < 0.65;
      p.lastTap = now;
      drag = { power: true };
    }
  });
  wrap.addEventListener('pointermove', e => {
    if (drag?.s) setStick(drag.s, e);
    else if (drag?.dial != null) dialDrag = clamp(-(e.clientY - drag.dy + (e.clientX - drag.dial) * 0.5) / 25, -1, 1);
    else {
      const h = e.target.closest('button') ? null : pick(e);
      const act = h?.object.userData.act || null;
      RC.hoverId = actToRcId(act);
      wrap.style.cursor = act ? (act.startsWith('well') ? 'grab' : 'pointer') : 'default';
    }
  });
  wrap.addEventListener('pointerleave', () => { RC.hoverId = null; if (!drag) wrap.style.cursor = 'default'; });
  const up = () => {
    if (drag?.s) PTR[drag.s].on = false;
    if (drag?.rth) holdEnd('rth');
    if (drag?.power) {
      const p = RC.pwr;
      if (!p.fired) {
        p.checkT = 2.2; sfx.beep(1040);
        const leds = Math.max(1, Math.ceil(RC.bat / 25));
        toast(`RC-N1 battery ${Math.round(RC.bat)}%. Tap once, then hold to turn it ${p.on ? 'off' : 'on'}.`);
      }
      p.holding = false; p.holdT = 0;
    }
    dialDrag = 0; drag = null; wrap.style.cursor = 'default';
  };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  wrap.addEventListener('wheel', e => { const h = pick(e); if (h?.object.userData.act === 'dial') { e.preventDefault(); D.dialImp = (e.deltaY > 0 ? -1 : 1) * 6; } }, { passive: false });
}
function rcPress(id) { if (RC.press[id]) RC.press[id].t = 0.18; }
let rcHl = [], rcGhost = [];
function updateRC(dt, t) {
  for (const s of ['L', 'R']) {
    const x = STK[s.toLowerCase() + 'x'], y = STK[s.toLowerCase() + 'y'];
    RC.pivot[s].rotation.set(-y * RC.travel, 0, -x * RC.travel, 'XZY');
    const arc = RC.movement[s];
    arc.visible = Math.hypot(x,y) > .06;
    if (arc.visible) arc.rotation.y = Math.atan2(y,x);
    const hint = S.hints ? rcGhost.find(h => h.s === s) : null, g = RC.ghost[s];
    g.visible = !!hint;
    if (hint) { g.rotation.set(-(hint.y || 0) * RC.travel, 0, -(hint.x || 0) * RC.travel, 'XZY'); g.children.forEach(m => m.material.opacity = (m.geometry.parameters.radiusTop > 2 ? 0.3 : 0.2) + 0.25 * (0.5 + 0.5 * Math.sin(t * 5))); }
  }
  // centered Flight Mode Switch animation (x = 0 + RC.knobX[D.mode])
  RC.knob.position.x = lerp(RC.knob.position.x, 0 + RC.knobX[D.mode], 1 - Math.exp(-dt * 25));
  const gi = (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0) + GP.lt - GP.rt + dialDrag + (D.dialImp || 0) * 0.2;
  RC.dial.rotation.y += gi * dt * 3;
  // authentic RC-N1 Power button & 4 pinhole Battery Level LEDs state machine
  const pwr = RC.pwr;
  if (pwr.holding && !pwr.fired) {
    pwr.holdT += dt;
    if (pwr.doubleTap && pwr.holdT >= 0.9) {
      pwr.fired = true;
      pwr.on = !pwr.on;
      pwr.anim = pwr.on ? 'on' : 'off';
      pwr.animT = 0;
      sfx.rcChime(pwr.on);
      toast(pwr.on ? 'Remote on' : 'Remote off. Flight controls stay active.', pwr.on ? 'ok' : 'warn');
    }
  }
  if (pwr.checkT > 0) pwr.checkT = Math.max(0, pwr.checkT - dt);
  if (pwr.anim) { pwr.animT += dt; if (pwr.animT >= 1.1) pwr.anim = null; }
  const rcLedCount = Math.max(1, Math.ceil(RC.bat / 25));
  RC.leds.forEach((led, i) => {
    let intens = 0;
    if (pwr.anim === 'on') {
      intens = (pwr.animT / 0.85) * 4 > i ? 3.0 : 0;
    } else if (pwr.anim === 'off') {
      intens = (1 - pwr.animT / 0.85) * 4 > i ? 3.0 : 0;
    } else if (pwr.checkT > 0) {
      intens = i < rcLedCount ? 3.2 : 0;
    } else if (pwr.on) {
      intens = i < rcLedCount ? 1.55 : 0;
    }
    led.material.emissiveIntensity = intens;
  });
  // RTH button active ring pulse when RTH is engaged
  if (RC.rthRing) {
    const rthAct = D.auto?.type === 'rth';
    RC.rthRing.material.emissiveIntensity = rthAct ? (1.2 + 1.4 * (0.5 + 0.5 * Math.sin(t * 7))) : 0;
  }
  for (const id in RC.press) {
    const p = RC.press[id];
    const held = (id === 'rcRth' && HOLD.rth.on) || (id === 'rcPower' && pwr.holding);
    p.t = Math.max(0, p.t - dt);
    const d = held || p.t > 0 ? 1 : 0;
    if (p.axis === 'z') p.cap.position.z = lerp(p.cap.position.z, d * .8, .5);
    else p.cap.position.y = lerp(p.cap.position.y, -d * .6, .5);
  }
  for (const id in RC.through) for (const m of RC.through[id]) m.visible = rcHl.includes(id) || RC.hoverId === id;
  const pulse = stillMenu.matches ? .7 : .5 + .5 * Math.sin(t * 6);
  for (const id in RC.hl) for (const m of RC.hl[id]) {
    const on = rcHl.includes(id), hov = RC.hoverId === id;
    if (on) { m.emissive.setHex(0xf5a524); m.emissiveIntensity = 0.35 + pulse * 0.9; }
    else if (hov) { m.emissive.setHex(0x3fd0ff); m.emissiveIntensity = 0.55; }
    else { m.emissive.setHex(0x000000); m.emissiveIntensity = 0; }
  }
  if (((updateRC.n = (updateRC.n || 0) + 1) % uiCadence) === 0) drawPhoneUI();
}

function toggleRC(force) { if (VIEW.clean) setCleanView(false); const show = force ?? $('#rcWrap').hidden; if (VIEW.mode === 'fpv') VIEW.cameraRemote = show; else if (COACH.active || L.cur?.locked) APP.rcOverride = show; else { S.showRC = show; saveS(); } applyLayout(); }

