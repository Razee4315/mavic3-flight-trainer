/* ---------- aircraft state ---------- */
const D = {
  pos: new V3(0, CONTACT, 0), vel: new V3(), yaw: 0, yawRate: 0, tilt: new THREE.Vector2(),
  tiltV: new THREE.Vector2(), acc: new V3(), mot: [0, 0, 0, 0], liftLag: 1, wash: 0, vCmd: 0, impact: 0, zoomS: 1,
  motors: false, airborne: false, rpm: 0, spool: 0, mode: 'N', gps: true,
  battery: 100, flightTime: 0, home: new V3(), homeSet: false,
  gimbal: 0, gimbalRate: 0, zoom: 1, auto: null, hold: null, altHold: null,
  crashed: false, crashT: 0, crashReason: '', spin: new V3(), crashRot: new THREE.Euler(),
  downT: 0, stopProg: 0, cscT: 0, cscProg: 0, cscFired: false, cscCut: false, needCenter: false, centerToastT: 0, locked: false,
  agl: 0, braking: false, apasBypass: false, bypassSide: 1, altLimit: false, windSat: false, overWater: false, yawStep: 0, sats: 20,
  lowBatPrompt: 0, lowBatT: -1, rthPrompt: null, pauseT: 0, pauseAge: 0, pauseNeutral: false, video: false, recT: 0, landedAt: null,
  radar: new Array(8).fill(Infinity), radarUp: Infinity, radarDown: Infinity
};
const CSC_ASSIST = { active: false, t: 0, fired: false, keyT: 0, keyFired: false };
function resetDrone(o = {}) {
  if (VIEW.clean) setCleanView(false);
  clearFlightInputs(); dismissFlightPop();
  VIEW.blend = null; VIEW.op = CHASE.pitch; VIEW.oy = 0; VIEW.dist = CHASE.dist; VIEW.pz = 1;
  APP.rcOverride = null; APP.photoReq = false; VIEW.cameraRemote = false;
  if (D.rec) stopRec();
  const x = o.x ?? SPOT.x, z = o.z ?? SPOT.z;
  D.pos.set(x, groundAt(x, z) + CONTACT + (o.alt || 0), z); D.vel.set(0, 0, 0); D.tilt.set(0, 0);
  D.tiltV.set(0, 0); D.acc.set(0, 0, 0); D.mot.fill(o.alt ? .55 : 0); D.liftLag = 1; D.wash = 0; D.vCmd = 0; D.impact = 0; D.zoomS = 1;
  FX.live.length = 0; TRAIL.reset(); poseFold(0); DR.dark = false;
  D.yaw = o.yaw ?? 0; D.yawRate = 0; D.mode = o.mode || 'N'; D.gps = o.gps ?? true;
  D.airborne = !!o.alt; D.motors = !!o.alt; D.rpm = o.alt ? 0.55 : 0; D.spool = o.alt ? 1 : 0;
  D.battery = o.battery ?? 100; D.flightTime = 0; D.home.set(SPOT.x, groundAt(SPOT.x, SPOT.z) + CONTACT, SPOT.z); D.homeSet = !!o.alt && D.gps;
  D.gimbalTarget = null; D.gimbal = o.gimbal ?? 0; D.zoom = 1; $$('#zoom button').forEach(b => { b.classList.toggle('on', +b.dataset.z === 1); b.setAttribute('aria-pressed', +b.dataset.z === 1); });
  D.auto = null; D.hold = null; D.altHold = null;
  D.crashed = false; D.crashT = 0; D.crashRot.set(0, 0, 0);
  D.downT = 0; D.stopProg = 0; D.cscT = 0; D.cscProg = 0; D.cscFired = false; D.cscCut = false; D.needCenter = false; D.centerToastT = 0;
  D.braking = false; D.apasBypass = false; D.overWater = false;
  D.locked = !!o.locked; D.lowBatPrompt = 0; D.lowBatT = -1; D.rthPrompt = null;
  D.landedAt = null; D.pauseT = 0; D.pauseAge = 0; D.pauseNeutral = false; D.video = false; D.recT = 0; D.sats = D.gps ? 20 : 0;
  D.radar.fill(Infinity); D.radarUp = Infinity; D.radarDown = Infinity;
  CSC_ASSIST.active = false; CSC_ASSIST.t = 0; CSC_ASSIST.fired = false; CSC_ASSIST.keyT = 0; CSC_ASSIST.keyFired = false;
  modalClose?.();
}

/* =====================================================================
   FLIGHT — inputs, stick modes, flight controller and physics
   Speeds from the Mavic 3 spec sheet (sea level, no wind).
   ===================================================================== */
// kv: velocity loop gain. wn: attitude bandwidth (rad/s), the airframe has inertia and eases into a lean.
// rate: lean rate limit. aup/adn: vertical acceleration (m/s²). top: stopping a climb, which gravity helps. brk: how hard GPS leans back to stop.
const MODES = {
  C: { name: 'Cine', vmax: 5, vlat: 5, up: 1, down: 1, vup: 1, vdn: 1, yaw: 30, yawAcc: 90, tilt: 25, kv: 0.9, wn: 7.5, rate: 60, aup: 1.7, adn: 1.5, top: 2.6, brk: 3.6 },
  N: { name: 'Normal', vmax: 15, vlat: 15, up: 6, down: 6, vup: 6, vdn: 6, yaw: 80, yawAcc: 240, tilt: 30, kv: 1.7, wn: 13, rate: 170, aup: 4.6, adn: 3.9, top: 7, brk: 5.3 },
  S: { name: 'Sport', vmax: 21, vlat: 21, up: 8, down: 6, vup: 8, vdn: 6, yaw: 150, yawAcc: 480, tilt: 35, kv: 2.4, wn: 17, rate: 230, aup: 6.4, adn: 4.8, top: 8, brk: 5.0 }
};
/* ---------- physical sticks: keyboard + gamepad + on-screen ---------- */
const keys = new Set();
const KB = { lx: 0, ly: 0, rx: 0, ry: 0 };
const GP = { lx: 0, ly: 0, rx: 0, ry: 0, connected: false, id: '', axes: [], btn: [], lt: 0, rt: 0 };
const PTR = { L: { x: 0, y: 0, on: false }, R: { x: 0, y: 0, on: false } };
const STK = { lx: 0, ly: 0, rx: 0, ry: 0 };
let INP = { thr: 0, yaw: 0, pit: 0, rol: 0 };
function kbSticks(dt) {
  const k = c => keys.has(c) || screenKeys.has(c) ? 1 : 0;
  const fine = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 0.35 : 1;
  const T = { ly: k('KeyW') - k('KeyS'), lx: k('KeyD') - k('KeyA'), ry: (k('ArrowUp') || k('KeyI')) - (k('ArrowDown') || k('KeyK')), rx: (k('ArrowRight') || k('KeyL')) - (k('ArrowLeft') || k('KeyJ')) };
  for (const a in T) {
    const tgt = T[a] * fine, v = KB[a];
    // Digital inputs ease in, but releasing must immediately command neutral.
    // The flight model supplies the actual braking distance and momentum.
    const start = v*tgt < 0 ? 0 : v;
    const rate = 3.2 * (S.sensitivity / 100) ** 1.8;
    KB[a] = Math.abs(tgt) <= Math.abs(start) ? tgt : start + clamp(tgt-start, -rate*dt, rate*dt);
  }
}
// In menus the pad works like a keyboard: up and down move, left and right change a slider or list, A presses, B goes back.
function padMenu(edge) {
  const box = !$('#modal').hidden ? $('#modal') : APP.panel ? $('#panel') : $('#places').open ? $('#places') : $('#training').open ? $('#training') : !$('#menu').hidden ? $('#menu') : null; if (!box) return;
  const stops = [...box.querySelectorAll('button,a[href],input,select')].filter(x => !x.disabled && x.offsetParent && (box !== $('#menu') || !x.closest('dialog'))), at = stops.indexOf(document.activeElement), on = stops[at];
  const side = edge(14) ? -1 : edge(15) ? 1 : 0, move = edge(12) ? -1 : edge(13) ? 1 : 0;
  if (side && (on?.type === 'range' || on?.tagName === 'SELECT')) {
    if (on.type === 'range') on[side < 0 ? 'stepDown' : 'stepUp'](); else on.selectedIndex = clamp(on.selectedIndex + side, 0, on.options.length - 1);
    on.dispatchEvent(new Event(on.type === 'range' ? 'input' : 'change', { bubbles: true }));
  } else if (side || move) {
    const next = stops[at < 0 ? 0 : (at + (side || move) + stops.length) % stops.length]; next?.focus({ focusVisible: true }); next?.scrollIntoView({ block: 'nearest' });
  } else if (edge(0)) { if (on) on.click(); else (box.querySelector('.primary:not([hidden]):not(:disabled)') || stops[0])?.focus({ focusVisible: true }); }
  else if (edge(1)) { if (box === $('#panel')) closePanel(); else if (box.tagName === 'DIALOG') box.close(); else if (box === $('#menu') && !$('#btnResume').hidden) closeMenu(); }
}
let gpPrev = [];
function pollGamepad() {
  let pads = []; try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { }
  let p = null; for (const g of pads) if (g && g.connected) { p = g; break; }
  if (GP.connected && (!p || p.index !== GP.pad.index || p.id !== GP.id)) {
    holdCancel('to', 'gamepad'); holdCancel('rth', 'gamepad');
    gpPrev = []; GP.pad = null; GP.connected = false;
    GP.lx = GP.ly = GP.rx = GP.ry = GP.lt = GP.rt = 0;
    if (COACH.active) renderCoach();
  }
  if (!p) return;
  const joined = !GP.connected;
  GP.connected = true; GP.pad = p; GP.id = p.id; GP.axes = Array.from(p.axes);
  for (const a of ['lx', 'ly', 'rx', 'ry']) { const [i, inv] = S.gp[a]; let v = p.axes[i] ?? 0; if (inv) v = -v; GP[a] = Math.sign(v) * clamp((Math.abs(v) - .07) / .93, 0, 1); }
  const b = p.buttons.map(x => x.pressed), val = i => p.buttons[i]?.value || 0;
  GP.lt = val(6); GP.rt = val(7);
  if (joined && COACH.active) renderCoach();
  const edge = i => b[i] && !gpPrev[i], rel = i => !b[i] && gpPrev[i];
  if (APP.paused) { if (edge(8) && APP.started && !APP.panel && !$('#training').open && $('#modal').hidden) toggleMenu(); else padMenu(edge); gpPrev = b; return; }
  if (edge(0)) shutter(); if (edge(2)) togglePV(); if (edge(3)) cycleView(); if (edge(4)) fnButton(); if (edge(5)) cycleZoom();
  if (edge(14)) setMode('C'); if (edge(12)) setMode('N'); if (edge(15)) setMode('S');
  if (edge(8)) { toggleMenu(); gpPrev = b; return; }
  if (edge(1)) holdStart('rth', 'gamepad'); if (rel(1)) holdEnd('rth', 'gamepad');
  if (edge(9)) holdStart('to', 'gamepad'); if (rel(9)) holdEnd('to', 'gamepad');
  gpPrev = b;
}
function combineSticks(dt) {
  kbSticks(dt);
  for (const s of ['L', 'R']) if (!PTR[s].on) { PTR[s].x = PTR[s].y = 0; }
  STK.lx = clamp(KB.lx + GP.lx + PTR.L.x, -1, 1); STK.ly = clamp(KB.ly + GP.ly + PTR.L.y, -1, 1);
  STK.rx = clamp(KB.rx + GP.rx + PTR.R.x, -1, 1); STK.ry = clamp(KB.ry + GP.ry + PTR.R.y, -1, 1);
  if (CSC_ASSIST.active) {
    if (D.airborne || D.crashed || APP.paused) {
      CSC_ASSIST.active = false; CSC_ASSIST.t = 0; CSC_ASSIST.fired = false;
    } else {
      CSC_ASSIST.t += dt;
      const f = CSC_ASSIST.t < 0.85 ? clamp(CSC_ASSIST.t / 0.16, 0, 1) : clamp((1.05 - CSC_ASSIST.t) / 0.2, 0, 1);
      STK.lx = f; STK.ly = -f; STK.rx = -f; STK.ry = -f;
      if (CSC_ASSIST.t >= 1.05) { CSC_ASSIST.active = false; CSC_ASSIST.t = 0; CSC_ASSIST.fired = false; }
    }
  } else if (keys.has('KeyX') && !D.airborne && !D.crashed && !APP.paused) {
    CSC_ASSIST.keyT += dt;
    const f = clamp(CSC_ASSIST.keyT / 0.14, 0, 1);
    STK.lx = f; STK.ly = -f; STK.rx = -f; STK.ry = -f;
  } else {
    CSC_ASSIST.keyT = 0; CSC_ASSIST.keyFired = false;
  }
}
const MAPS = { 2: { thr: 'ly', yaw: 'lx', pit: 'ry', rol: 'rx' }, 1: { pit: 'ly', yaw: 'lx', thr: 'ry', rol: 'rx' }, 3: { pit: 'ly', rol: 'lx', thr: 'ry', yaw: 'rx' } };
function mapSticks() {
  const m = MAPS[S.stickMode], e = S.expo;
  const dz = v => Math.abs(v) < 0.04 ? 0 : (v - Math.sign(v) * 0.04) / 0.96;
  // Keep both end stops available for full-stick lessons and mode limits.
  const ex = (v, k) => {
    const soft = v * (1 - k + k * v * v);
    return soft * (S.sensitivity / 100 + (1 - S.sensitivity / 100)*v*v);
  };
  let pit = ex(dz(STK[m.pit]), e), rol = ex(dz(STK[m.rol]), e);
  const hMag = Math.hypot(pit, rol);
  if (hMag > 1) { pit /= hMag; rol /= hMag; }
  INP = RACE.active && RACE.phase === 'count' ? { thr: 0, yaw: 0, pit: 0, rol: 0 } : { thr: ex(dz(STK[m.thr]), e * 0.5), yaw: ex(dz(STK[m.yaw]), e), pit, rol };
}
/* Combination Stick Command: both sticks down-and-in (or down-and-out), plus accessible CSC Assist */
function triggerGroundCSC() {
  if (D.locked) toast('Motors are locked in this lesson', 'warn');
  else if (!D.motors && !D.crashed) startMotors();
  else if (D.motors && !D.airborne) stopMotors('Motors stopped (stick command)');
}
function checkCSC(dt) {
  if (CSC_ASSIST.active) {
    D.cscProg = CSC_ASSIST.fired ? 0 : clamp(CSC_ASSIST.t / 0.8, 0, 1);
    if (CSC_ASSIST.t >= 0.8 && !CSC_ASSIST.fired) {
      CSC_ASSIST.fired = true; D.cscFired = true; D.cscProg = 0;
      triggerGroundCSC();
    }
    return;
  }
  if (keys.has('KeyX') && !D.airborne && !D.crashed) {
    D.cscProg = CSC_ASSIST.keyFired ? 0 : clamp(CSC_ASSIST.keyT / 0.6, 0, 1);
    if (CSC_ASSIST.keyT >= 0.6 && !CSC_ASSIST.keyFired) {
      CSC_ASSIST.keyFired = true; D.cscFired = true; D.cscProg = 0;
      triggerGroundCSC();
    }
    return;
  }
  const inner = STK.lx > 0.7 && STK.ly < -0.7 && STK.rx < -0.7 && STK.ry < -0.7;
  const outer = STK.lx < -0.7 && STK.ly < -0.7 && STK.rx > 0.7 && STK.ry < -0.7;
  if (inner || outer) {
    D.cscT += dt;
    D.cscProg = D.cscFired ? 0 : clamp(D.cscT / 0.8, 0, 1);
    if (D.cscT >= 0.8 && !D.cscFired) {
      D.cscFired = true; D.cscProg = 0;
      if (D.locked) toast('Motors are locked in this lesson', 'warn');
      else if (!D.motors && !D.crashed) startMotors();
      else if (D.motors && !D.airborne) stopMotors('Motors stopped (stick command)');
      else if (D.motors && D.airborne) {
        const tiltDeg = Math.atan(Math.hypot(D.tilt.x, D.tilt.y) / G) / DEG;
        if (S.cscStop === 'anytime' || tiltDeg > 60) {
          D.cscCut = true; D.motors = false; D.auto = null;
          toast('Motors stopped in the air (CSC)', 'crit');
        } else {
          sfx.beep(520);
          toast('Blocked: the motors stop in the air only in an emergency', 'warn');
        }
      }
    }
  } else { D.cscT = 0; D.cscProg = 0; D.cscFired = false; }
}
function startMotors() {
  if (D.motors) return;
  D.motors = true; D.spool = 0; D.needCenter = true; D.centerToastT = 0;
  D.downT = 0; D.stopProg = 0; D.cscCut = false;
  sfx.start();
  // Automatic takeoff already has a status readout and a spoken cue.
  if (D.auto?.type !== 'takeoff') toast('Motors started', 'ok');
}
function stopMotors(msg = 'Motors stopped') {
  const wasGround = !D.airborne;
  D.motors = false; D.airborne = false; D.auto = null; D.downT = 0; D.stopProg = 0;
  if (wasGround && !L.cur) D.homeSet = false;
  toast(msg);
}

/* ---------- wind ---------- */
const WIND_DIR = new V3(1, 0, 0.35).normalize();
const W = new V3(), TURB = new V3();
let windSpeed = 0, simT = 0;
function updateWind(dt) {
  const base = L.cur?.wind ?? S.wind;
  const hf = 0.55 + 0.45 * smoothstep(0, 40, D.agl);
  const gust = 1 + 0.45 * (vnoise(simT * 0.22, 3.3) - 0.5) * 2 + 0.15 * (vnoise(simT * 1.3, 9.1) - 0.5);
  windSpeed = Math.max(0, base * gust * hf);
  const a = (vnoise(simT * 0.05, 17) - 0.5) * 0.6;
  W.set(WIND_DIR.x * Math.cos(a) - WIND_DIR.z * Math.sin(a), 0, WIND_DIR.x * Math.sin(a) + WIND_DIR.z * Math.cos(a)).multiplyScalar(windSpeed);
  // Shelter near the ground also attenuates short gusts.
  const tq = 0.14 * windSpeed;
  TURB.set((vnoise(simT * 2.1, 1) - .5) * 2 * tq, (vnoise(simT * 1.7, 2) - .5) * 1.2 * tq, (vnoise(simT * 2.3, 3) - .5) * 2 * tq);
}

/* ---------- omnidirectional APAS 5.0 obstacle sensing (Brake & Bypass) ---------- */
const RADAR_RANGE = [20, 21, 25, 21, 16, 21, 25, 21]; // Fwd 20m, Diag ~21m, Lat 25m, Back 16m
const avoidOn = () => S.avoid !== 'off' && (D.mode !== 'S' || D.auto?.type === 'rth') && !D.crashed && !L.cur?.noAvoid;
function capsuleRay(ox, oy, oz, dx, dy, dz, max) {
  let d = rayDist(ox, oy, oz, dx, dy, dz, max);
  const hLen = Math.hypot(dx, dz);
  if (hLen > 1e-4) {
    const px = (-dz / hLen) * 0.22, pz = (dx / hLen) * 0.22;
    const dl = rayDist(ox + px, oy, oz + pz, dx, dy, dz, max);
    const dr = rayDist(ox - px, oy, oz - pz, dx, dy, dz, max);
    if (dl < d) d = dl;
    if (dr < d) d = dr;
    // Undercarriage and rotor height count too, so skimming a crown is not "clear".
    if (d > .3) { const dn = rayDist(ox, oy - .34, oz, dx, dy, dz, Math.min(max, d)), dp = rayDist(ox, oy + .22, oz, dx, dy, dz, Math.min(max, d)); if (dn < d) d = dn; if (dp < d) d = dp; }
  }
  return d;
}
function senseRange(dx, dz, forBraking = false) {
  const fx = Math.sin(D.yaw), fz = -Math.cos(D.yaw), rx = Math.cos(D.yaw), rz = Math.sin(D.yaw);
  const fwd = dx * fx + dz * fz;
  const lat = Math.abs(dx * rx + dz * rz);
  const longMax = fwd >= 0 ? (forBraking ? 25 : 20) : 16;
  const wLat = lat * lat;
  return longMax * (1 - wLat) + 25 * wLat;
}
function avoidLimit(vx, vz, M = MODES[D.mode]) {
  const sp = Math.hypot(vx, vz); if (sp < 0.05) return [vx, vz, 0];
  const dx = vx / sp, dz = vz / sp;
  const maxR = senseRange(dx, dz, true);
  const d = capsuleRay(D.pos.x, D.pos.y, D.pos.z, dx, 0, dz, maxR);
  const ab = G * Math.tan(M.tilt * DEG) * 0.32;
  const allow = Math.sqrt(2 * ab * Math.max(0, d - 3.5));
  if (sp <= allow) return [vx, vz, 0];
  if (S.avoid === 'bypass' && D.auto?.type !== 'rth') {
    const minClear = Math.max(d + 2.5, 6.2);
    for (const deg of [35, 65]) {
      let best = null;
      for (const side of [D.bypassSide, -D.bypassSide]) {
        const ang = side * deg * DEG, ca = Math.cos(ang), sa = Math.sin(ang);
        const bx = dx * ca - dz * sa, bz = dx * sa + dz * ca;
        const bMax = senseRange(bx, bz, true);
        const bd = capsuleRay(D.pos.x, D.pos.y, D.pos.z, bx, 0, bz, bMax);
        if (bd > minClear) {
          const score = Math.min(bd, 25) + (side === D.bypassSide ? 1.5 : 0);
          if (!best || score > best.score) best = { bx, bz, bd, side, score };
        }
      }
      if (best) {
        D.apasBypass = true; D.bypassSide = best.side;
        const bAllow = Math.sqrt(2 * ab * Math.max(0, best.bd - 3.0));
        const bSp = Math.min(sp, bAllow, Math.min(M.vmax, 9));
        const blend = d < 5.0 ? 1 : clamp(0.6 + (sp - allow) / Math.max(1, sp) * 0.4, 0.6, 1);
        let nx = lerp(dx, best.bx, blend), nz = lerp(dz, best.bz, blend);
        const nl = Math.hypot(nx, nz) || 1;
        return [nx / nl * bSp, nz / nl * bSp, 0];
      }
    }
    // Upward +25° APAS bypass corridor if lateral paths are blocked
    if (D.radarUp > 3.0 && (D.pos.y - D.home.y) < S.maxAlt - 2) {
      const ca = Math.cos(25 * DEG), sa = Math.sin(25 * DEG);
      const ud = capsuleRay(D.pos.x, D.pos.y, D.pos.z, dx * ca, sa, dz * ca, Math.min(maxR, 14));
      if (ud > Math.max(d + 2.5, 6.0)) {
        D.apasBypass = true;
        const bSp = Math.min(sp, Math.max(allow, 2.8), 6.0);
        const climbVy = clamp(bSp * Math.tan(25 * DEG) + 1.2, 1.5, M.vup);
        return [dx * bSp * 0.72, dz * bSp * 0.72, climbVy];
      }
    }
  }
  D.braking = true;
  const k = allow / sp;
  return [vx * k, vz * k, 0];
}
function scanRadar() {
  for (let i = 0; i < 8; i++) {
    const a = D.yaw + i * Math.PI / 4;
    D.radar[i] = rayDist(D.pos.x, D.pos.y, D.pos.z, Math.sin(a), 0, -Math.cos(a), RADAR_RANGE[i]);
  }
  D.radarUp = rayDist(D.pos.x, D.pos.y, D.pos.z, 0, 1, 0, 10);
  const dObs = rayDist(D.pos.x, D.pos.y, D.pos.z, 0, -1, 0, 18);
  const dGnd = D.agl >= 0 && D.agl <= 18 ? D.agl : Infinity;
  D.radarDown = Math.min(dObs, dGnd);
  D.overWater = inLake(D.pos.x, D.pos.z) && D.agl < 18;
}

/* ---------- autonomous modes: takeoff, landing, RTH, forced landing ---------- */
function startAuto(type) {
  if (D.crashed || D.auto?.type === 'force') return;
  if (type === 'takeoff') { if (D.airborne) return; if (D.locked) { toast('Motors are locked in this lesson', 'warn'); return; } D.auto = { type, t: 0 }; if (!D.motors) startMotors(); say('Taking off'); }
  else if (type === 'land') { if (!D.airborne) return; D.auto = { type, t: 0 }; say('Landing'); }
  else if (type === 'rth') {
    if (!D.gps) { toast('Cannot return home without GPS', 'crit'); return; }
    if (!D.airborne) { toast('Already on the ground'); return; }
    D.lowBatT = -1; D.rthPrompt = null;
    D.auto = { type, t: 0, phase: 'init' };
    say('Returning to home');
  }
  else if (type === 'force') { D.lowBatT = -1; D.rthPrompt = null; D.auto = { type, t: 0 }; say('Battery critically low. Landing'); toast('Battery empty: landing now', 'crit'); }
}
function endAuto(msg) { if (!D.auto) return; const t = D.auto.type; D.auto = null; D.hold = null; D.altHold = null; if (msg) toast(msg); if (L.cur) L.st.autoEnded = t; }
function autoUpdate(h, inp) {
  const A = D.auto; if (!A) return;
  A.t += h; A.vd = null; A.vy = null; A.yawTo = null;
  const dx = D.home.x - D.pos.x, dz = D.home.z - D.pos.z, dist = Math.hypot(dx, dz);
  if (A.type === 'takeoff') {
    inp.thr = inp.pit = inp.rol = inp.yaw = 0;
    // Slow before the hover height. Cutting power at the target would
    // carry the drone another 20–40 cm upward, especially in Cine mode.
    A.vy = clamp((1.2 - D.agl) * 2.8, .12, 1.2);
    A.vd = { x: 0, z: 0 };
    if (D.airborne && D.agl >= 1.15) {
      endAuto();
      D.altHold = D.pos.y + 1.2 - D.agl;
    }
  } else if (A.type === 'land') {
    inp.pit = inp.rol = inp.yaw = 0;
    if (inp.thr > 0.5) { endAuto('Landing cancelled'); return; }
    inp.thr = 0; A.vy = -2.2; A.vd = { x: 0, z: 0 };
  } else if (A.type === 'force') {
    // Critical low-battery forced landing: retain pitch/roll/yaw avoidance & throttle-up descent control
    const holdLift = D.battery > 2 && inp.thr > 0 ? inp.thr * 2.0 : 0;
    inp.thr = 0; A.vy = -1.2 + holdLift;
  } else if (A.type === 'rth') {
    inp.thr = inp.pit = inp.rol = inp.yaw = 0;
    const rthAlt = L.cur?.rthAlt ?? S.rthAlt;
    if (A.phase === 'init') {
      // Never aim above the altitude limit: the climb would stop there and the way home would never begin.
      A.alt = dist > 50 ? Math.max(D.pos.y, D.home.y + Math.min(rthAlt, S.maxAlt - .5)) : Math.max(D.pos.y, D.home.y + 2.0);
      A.phase = dist < 5 ? 'land' : 'climb';
    }
    if (A.phase === 'climb') {
      A.vd = { x: 0, z: 0 }; A.vy = clamp((A.alt - D.pos.y) * 1.5, -3, 6);
      A.yawTo = Math.atan2(dx, -dz);
      if (D.pos.y >= A.alt - 0.4) A.phase = 'fly';
    }
    if (A.phase === 'fly') {
      const hx = dist > 1e-4 ? dx / dist : 0, hz = dist > 1e-4 ? dz / dist : 0;
      let sp = Math.min(15, dist * 0.65);
      A.yawTo = Math.atan2(dx, -dz);
      A.vy = clamp((A.alt - D.pos.y) * 1.5, -2, 5);
      const dAhead = Math.min(
        capsuleRay(D.pos.x, D.pos.y, D.pos.z, hx, 0, hz, 24),
        capsuleRay(D.pos.x, D.pos.y + 1.0, D.pos.z, hx, 0, hz, 22)
      );
      if (dAhead < 22) {
        const slow = clamp((dAhead - 6) / 16, 0.08, 1);
        sp *= slow;
        const climbRate = dAhead < 12 ? 5.5 : 4.0;
        A.alt = Math.min(D.home.y + S.maxAlt - 1, Math.max(A.alt, D.pos.y + 3) + h * climbRate);
        A.vy = climbRate;
      }
      A.vd = { x: hx * sp, z: hz * sp };
      if (dist < 1.2) { A.phase = 'land'; toast('Landing at home'); }
    }
    if (A.phase === 'land') { A.vd = { x: dx * 0.8, z: dz * 0.8 }; A.vy = -3; }
  }
}

/* ---------- one physics step ---------- */
function stepFlight(h) {
  const inp = { ...INP };
  const pMag = Math.hypot(inp.pit, inp.rol);
  if (pMag > 1) { inp.pit /= pMag; inp.rol /= pMag; }
  // During RTH, force effective mode Normal (15 m/s cruise + sensing) regardless of C/N/S switch
  const M = MODES[D.auto?.type === 'rth' ? 'N' : D.mode];
  const gnd = groundAt(D.pos.x, D.pos.z);
  D.agl = D.pos.y - CONTACT - gnd;
  if (D.crashed) { crashStep(h, gnd); return; }
  D.spool = D.motors ? Math.min(1, D.spool + h * 1.4) : Math.max(0, D.spool - h * 0.7);
  if (!D.motors) {
    D.rpm = Math.max(0, D.rpm - h * 0.6); D.mot.fill(D.rpm); D.acc.set(0, 0, 0);
    if (D.airborne) { crash(D.cscCut ? 'Motors cut in mid-air (CSC Anytime mode)' : 'Motors stopped in the air — the battery ran flat'); }
    return;
  }
  if (D.centerToastT > 0) D.centerToastT = Math.max(0, D.centerToastT - h);
  if (D.needCenter && Math.abs(STK.lx) < 0.25 && Math.abs(STK.ly) < 0.25 && Math.abs(STK.rx) < 0.25 && Math.abs(STK.ry) < 0.25) D.needCenter = false;
  autoUpdate(h, inp);
  const A = D.auto;

  if (!D.airborne) {
    D.vel.set(0, 0, 0); D.tilt.set(0, 0); D.yawRate = 0;
    D.rpm = lerp(D.rpm, 0.22 * D.spool, 1 - Math.exp(-h * 4)); D.mot.fill(D.rpm); D.tiltV.set(0, 0); D.vCmd = 0; D.acc.set(0, 0, 0); D.liftLag = 1; D.wash = 0;
    if (!A && inp.thr > 0.22 && D.needCenter && D.centerToastT <= 0) {
      D.centerToastT = 2.8;
      toast('Let go of the sticks first, then push up to climb', 'warn');
    }
    const go = A ? (A.type === 'takeoff' && A.t > 1.2) : (inp.thr > 0.22 && !D.needCenter && D.spool > 0.6);
    if (go) {
      D.airborne = true; D.vel.y = 0.4; D.altHold = null; D.hold = null; D.downT = 0; D.stopProg = 0;
      if (D.gps && !D.homeSet) { D.home.copy(D.pos); D.homeSet = true; }
    } else {
      if (A && (A.type === 'land' || A.type === 'force' || (A.type === 'rth' && A.phase === 'land'))) {
        A.done = (A.done || 0) + h;
        if (A.done > 0.8) { endAuto(); stopMotors(A.type === 'rth' ? 'Home reached. Motors stopped' : 'Landed. Motors stopped'); }
      } else if (inp.thr < -0.85 && !D.needCenter) {
        D.downT += h; D.stopProg = clamp(D.downT / 1.5, 0, 1);
        if (D.downT >= 1.5) { D.stopProg = 0; stopMotors(); }
      } else { D.downT = 0; D.stopProg = 0; }
      return;
    }
  }

  // True 4-axis Flight Pause: brake & hold X, Y, Z, and Yaw (clears early on fresh stick input after 0.6 s)
  if (D.pauseT > 0) {
    D.pauseAge += h;
    const anyStick = Math.abs(inp.pit) > 0.08 || Math.abs(inp.rol) > 0.08 || Math.abs(inp.thr) > 0.08 || Math.abs(inp.yaw) > 0.08;
    if (!anyStick) D.pauseNeutral = true;
    else if (D.pauseNeutral && D.pauseAge >= 0.6) { D.pauseT = 0; D.pauseAge = 0; D.pauseNeutral = false; }
    if (D.pauseT > 0) { inp.pit = 0; inp.rol = 0; inp.thr = 0; inp.yaw = 0; }
  }

  const fx = Math.sin(D.yaw), fz = -Math.cos(D.yaw), rx = Math.cos(D.yaw), rz = Math.sin(D.yaw);
  const amax = G * Math.tan(M.tilt * DEG);
  const vrx = D.vel.x - W.x, vrz = D.vel.z - W.z, vr = Math.hypot(vrx, vrz);
  const kd = 0.0131 * vr + 0.03, dax = -kd * vrx, daz = -kd * vrz;
  const stickH = Math.abs(inp.pit) > 0.01 || Math.abs(inp.rol) > 0.01;
  const centering = D.gps && !stickH && !A?.vd;
  let tcx, tcz, apasVy = 0;
  D.braking = false; D.apasBypass = false;
  if (D.gps) {
    let vdx = 0, vdz = 0;
    if (A && A.vd) { vdx = A.vd.x; vdz = A.vd.z; D.hold = null; }
    else if (stickH) {
      vdx = fx * inp.pit * M.vmax + rx * inp.rol * M.vlat;
      vdz = fz * inp.pit * M.vmax + rz * inp.rol * M.vlat;
      const vmag = Math.hypot(vdx, vdz);
      if (vmag > M.vmax) { vdx *= M.vmax / vmag; vdz *= M.vmax / vmag; }
      D.hold = null;
    } else {
      const sp = Math.hypot(D.vel.x, D.vel.z);
      if (!D.hold && sp < .045 && Math.hypot(D.tilt.x+dax, D.tilt.y+daz) < .42) D.hold = { x: D.pos.x, z: D.pos.z };
      if (D.hold) { vdx = clamp((D.hold.x - D.pos.x) * 1.1, -2, 2); vdz = clamp((D.hold.z - D.pos.z) * 1.1, -2, 2); }
    }
    if (avoidOn()) {
      [vdx, vdz, apasVy] = avoidLimit(vdx, vdz, M);
      // Momentum matters as well as the stick: stop if the present course cannot be braked in time.
      const v = Math.hypot(D.vel.x, D.vel.z);
      if (v > .8) { const reach = v * v / (2 * M.brk) + v * .22 + 1.3, ahead = capsuleRay(D.pos.x, D.pos.y, D.pos.z, D.vel.x / v, 0, D.vel.z / v, reach + 1); if (ahead < reach) { const k = clamp((ahead - 1.1) / reach, 0, 1) * .5, along = (vdx * D.vel.x + vdz * D.vel.z) / v; if (along > k * v) { vdx -= (along - k * v) * D.vel.x / v; vdz -= (along - k * v) * D.vel.z / v; } D.braking = true; if (D.radarUp > 3 && ahead < 5 && apasVy <= 0) apasVy = 1.2; } }
    }
    // Keep velocity tracking gentle in motion and damp neutral-stick coasting.
    const gain = centering ? (D.mode === 'C' ? 2.8 : 3.9) : M.kv;
    tcx = (vdx - D.vel.x) * gain - dax; tcz = (vdz - D.vel.z) * gain - daz;
  } else { // ATTI: sticks command attitude directly, nothing holds position
    tcx = (fx * inp.pit + rx * inp.rol) * amax; tcz = (fz * inp.pit + rz * inp.rol) * amax;
  }
  const tm = Math.hypot(tcx, tcz);
  D.windSat = D.gps && !stickH && tm > amax * 0.95 && windSpeed > 6;
  // From speed, coming to a stop uses a gentler lean than full authority. Short nudges stop crisply,
  // and holding against wind or avoiding a wall may use everything.
  const urgent = D.braking || D.pauseT > 0;
  const lim = centering && !urgent ? lerp(amax, Math.min(amax, M.brk + Math.hypot(W.x, W.z) * .35), smoothstep(5, 13, Math.hypot(D.vel.x, D.vel.z))) : amax;
  if (tm > lim) { tcx *= lim / tm; tcz *= lim / tm; }
  // Attitude: a critically damped second-order response with a lean-rate limit, so
  // the nose dips in, builds, and flares back instead of snapping to an angle.
  const wn = urgent ? 26 : centering ? (D.mode === 'C' ? 21 : 27) : M.wn;
  D.tiltV.x += ((tcx - D.tilt.x) * wn * wn - 2 * wn * D.tiltV.x) * h; D.tiltV.y += ((tcz - D.tilt.y) * wn * wn - 2 * wn * D.tiltV.y) * h;
  const tr = Math.hypot(D.tiltV.x, D.tiltV.y), trMax = (urgent || centering ? 420 : M.rate) * DEG * G;
  if (tr > trMax) { D.tiltV.x *= trMax / tr; D.tiltV.y *= trMax / tr; }
  D.tilt.x += D.tiltV.x * h; D.tilt.y += D.tiltV.y * h;
  // Descending into your own rotor wash shakes the aircraft, and so does the ground cushion.
  const through = Math.hypot(vrx, vrz), sink = smoothstep(3.2, 6, -D.vel.y) * (1 - smoothstep(2, 6, through)), cushion = .22 * Math.pow(1 - clamp(D.agl / 1.1, 0, 1), 2);
  D.wash = lerp(D.wash, sink, 1 - Math.exp(-h * 3));
  const buffet = D.wash * 1.5 + cushion, bx = (vnoise(simT * 6.1 + h, 21) - .5) * 2 * buffet, bz = (vnoise(simT * 5.3, 47) - .5) * 2 * buffet;
  const axNow = D.tilt.x + dax + TURB.x + bx, azNow = D.tilt.y + daz + TURB.z + bz;
  D.vel.x += axNow * h; D.vel.z += azNow * h;

  // vertical
  let vyd = inp.thr >= 0 ? inp.thr * M.vup : inp.thr * M.vdn;
  if (A && A.vy != null) { vyd = A.vy; D.altHold = null; }
  else if (apasVy > 0) { vyd = Math.max(vyd, apasVy); D.altHold = null; }
  else if (Math.abs(inp.thr) < 0.02) { if (D.altHold == null) D.altHold = D.pos.y + D.vel.y * Math.abs(D.vel.y) / (2 * (D.vel.y > 0 ? M.top : M.aup)) + D.vel.y * .09; vyd = D.altHold != null ? clamp((D.altHold - D.pos.y) * 1.4, -1.5, 1.5) : 0; }
  else D.altHold = null;
  if (vyd < 0 && D.agl < 9) vyd = Math.max(vyd, -Math.max(0.7, Math.sqrt(2 * 2.4 * Math.max(0, D.agl - 0.3)))); // landing protection: a braking curve down to a soft 0.7 m/s
  const relH = D.pos.y - D.home.y; D.altLimit = false;
  if (relH >= S.maxAlt - 0.3 && vyd > 0) { vyd = Math.min(vyd, (S.maxAlt - relH) * 2); D.altLimit = true; }
  if (vyd > 0 && avoidOn() && D.radarUp < 10) vyd = Math.min(vyd, Math.sqrt(2 * 3 * Math.max(0, D.radarUp - 1.6)));
  const groundEffect = 0.35 * Math.pow(1 - clamp(D.agl / 0.6, 0, 1), 2);
  // Thrust builds through the rotors' own inertia. Leaning spills lift until the controller catches up.
  const flare = D.vel.y < -1 && D.agl < 6 ? 6.5 : M.aup;
  D.vCmd = lerp(D.vCmd, clamp((vyd - D.vel.y) * 4.2, D.vel.y > .2 ? -M.top : -M.adn, vyd <= 0 ? Math.max(flare, 4) : M.aup), 1 - Math.exp(-h / .055));
  const level = Math.cos(Math.atan(Math.hypot(D.tilt.x, D.tilt.y) / G)); D.liftLag = lerp(D.liftLag, level, 1 - Math.exp(-h / .16));
  const ay = D.vCmd + groundEffect + (level - D.liftLag) * G - .012 * D.vel.y * Math.abs(D.vel.y) * (vyd === 0 ? 1 : 0);
  D.vel.y += (ay + TURB.y + (vnoise(simT * 7.7, 71) - .5) * 2.4 * D.wash) * h;
  D.acc.set(axNow, ay, azNow);

  // yaw
  let yr = inp.yaw * M.yaw * DEG;
  if (A && A.yawTo != null) yr = clamp(wrapPi(A.yawTo - D.yaw) * 2.2, -M.yaw * DEG * 0.6, M.yaw * DEG * 0.6);
  const yawStop = Math.abs(yr) < .001 || D.yawRate * yr < 0;
  const ya = M.yawAcc * DEG * h * (yawStop ? 2.6 : 1);
  const yawBlend = 1 - Math.exp(-h / (yawStop ? .033 : .035 + .4 / M.wn));
  D.yawRate += clamp((yr - D.yawRate) * yawBlend, -ya, ya);
  D.yaw = wrapPi(D.yaw + D.yawRate * h); D.yawStep += D.yawRate * h;

  D.pos.addScaledVector(D.vel, h);
  if (D.pauseT > 0) { D.pauseT = Math.max(0, D.pauseT - h); if (D.pauseT <= 0) { D.pauseAge = 0; D.pauseNeutral = false; } }

  // rotor speed (visual + audio): hover ~0.55, more with climb and tilt
  const tilt = Math.hypot(D.tilt.x, D.tilt.y) / G;
  // Rotor speed tracks the square root of thrust plus sustained climb load.
  const thrust = Math.hypot(1 + ay / G, tilt);
  const rpm = 0.55 * Math.sqrt(thrust) + 0.014 * D.vel.y + 0.002 * vr;
  D.rpm = lerp(D.rpm, clamp(rpm, 0.3, 1), 1 - Math.exp(-h * 10));
  // Motor mix: the pair behind a lean speeds up to start it, diagonals split to yaw.
  const mp = (D.tiltV.x * fx + D.tiltV.y * fz) * .0042, mr = (D.tiltV.x * rx + D.tiltV.y * rz) * .0042, my = clamp((yr - D.yawRate) * .05, -.07, .07);
  for (let i = 0; i < 4; i++) D.mot[i] = lerp(D.mot[i], clamp(D.rpm + (i < 2 ? -mp : mp) + (i % 2 ? -mr : mr) + MOTORS[i][3] * my, .2, 1.1), 1 - Math.exp(-h * 22));

  // collisions
  const d = sdfNear(D.pos.x, D.pos.y, D.pos.z);
  if (d < 0.17) { const sp = D.vel.length(); crash(`Hit ${sdfHit.name} at ${U.s(sp).toFixed(1)} ${U.us()}`); return; }
  if (D.pos.y < 16 && wireDist(D.pos) < 0.2) { crash(`Hit a ${WORLD.city ? 'hanging cable' : 'power line'} — thin wires are invisible to the obstacle sensors`); return; }
  if (inLake(D.pos.x, D.pos.z) && D.pos.y - CONTACT < LAKE.level + 0.02) { crash('Ditched in the lake'); return; }
  const g2 = groundAt(D.pos.x, D.pos.z);
  if (D.pos.y - CONTACT <= g2) {
    const hs = Math.hypot(D.vel.x, D.vel.z), vs = -D.vel.y;
    if (vs > 2.6 || hs > 4) { crash(hs > 4 ? `Hit the ground at ${U.s(hs).toFixed(1)} ${U.us()}` : 'Hard landing'); return; }
    D.pos.y = g2 + CONTACT;
    if (D.vel.y <= 0.05) { D.impact = clamp(vs / 1.6, .15, 1); UI.rumble(.25 + .6 * D.impact, .3, 130); for (let i = 0; i < 26; i++) FX.puff(D.pos.x, g2, D.pos.z, .55 + D.impact * .6, false); D.vel.set(0, 0, 0); D.tilt.set(0, 0); D.airborne = false; D.downT = 0; D.stopProg = 0; D.landedAt = { x: D.pos.x, z: D.pos.z, y: g2 }; D.hold = null; D.altHold = null; if (!D.auto) toast('Landed'); }
  }
}
function crash(reason) {
  if (D.crashed) return;
  D.crashed = true; D.motors = false; D.auto = null; D.rthPrompt = null; D.lowBatT = -1; D.crashReason = reason; D.crashT = 0;
  D.spin.set((rnd() - .5) * 14, (rnd() - .5) * 10, (rnd() - .5) * 14);
  const n = sdfHit && sdfNear(D.pos.x, D.pos.y, D.pos.z) < 0.3;
  if (n) { D.vel.x *= -0.3; D.vel.z *= -0.3; }
  D.impact = 2.2; UI.pulse('bad'); UI.rumble(1, 1, 420); FX.burst(D.pos, D.yaw, .1, 0xffa050, 40); for (let i = 0; i < 30; i++) FX.puff(D.pos.x, D.pos.y - .05, D.pos.z, 1, false);
  sfx.crash(); say('Aircraft crashed');
  if (L.cur) {
    L.crashes++;
    $('#lesson').hidden = true;
    rcHl = []; rcGhost = []; highlightControl(null);
  }
  clearTimeout(crash.timer); crash.timer = setTimeout(showCrash, 1700);
}
function crashStep(h, gnd) {
  D.crashT += h; D.rpm = Math.max(0, D.rpm - h * 1.5); D.mot.fill(D.rpm);
  const wet = inLake(D.pos.x, D.pos.z) && D.pos.y < LAKE.level + 0.1;
  D.vel.y -= G * h * (wet ? 0.1 : 1); D.vel.multiplyScalar(wet ? 0.92 : 0.998);
  D.pos.addScaledVector(D.vel, h);
  if (sdfNear(D.pos.x, D.pos.y, D.pos.z) < 0.12) { D.pos.addScaledVector(D.vel, -h); D.vel.x *= -0.3; D.vel.z *= -0.3; D.vel.y = Math.min(D.vel.y, 0); }
  const fl = (wet ? LAKE.level - 0.08 : gnd) + 0.06;
  if (D.pos.y < fl) { D.pos.y = fl; D.vel.y *= -0.25; D.vel.x *= 0.55; D.vel.z *= 0.55; D.spin.multiplyScalar(0.55); }
  D.crashRot.x += D.spin.x * h; D.crashRot.y += D.spin.y * h; D.crashRot.z += D.spin.z * h;
}

/* ---------- 4S LiHV Intelligent Flight Battery (5000 mAh, 15.4 V nominal, 77 Wh) ---------- */
function batteryVoltage() {
  const p = clamp(D.battery / 100, 0, 1);
  // 4S LiHV curve: 17.6 V at 100% idle, ~15.4 V nominal at 50% flight, ~13.9 V at 15%, ~13.2 V critical under load
  const vRest = 13.2 + 4.4 * (0.40 * Math.sqrt(p) + 0.50 * smoothstep(0, 1, p) + 0.10 * p * p * p);
  const thrust = D.motors ? (0.08 + 0.26 * D.rpm) : 0;
  return clamp(vRest - thrust, 13.0, 17.6);
}
function flightTimeStr() {
  if (S.battery === 'off' || L.cur?.noDrain) return '∞';
  const mult = (S.battery === 'fast' ? 6 : 1) * (L.cur?.drain || 1);
  return fmtT(D.battery * 24 / mult);
}
function updateBattery(dt) {
  if (!D.motors || S.battery === 'off' || L.cur?.noDrain) return;
  const hover = 100 / (40 * 60); // 2.5%/min hover (~40 min), ~2.17%/min at 9 m/s cruise (~46 min via translational lift)
  const sp = Math.hypot(D.vel.x, D.vel.z);
  const load = 1.018 - 0.265 * Math.exp(-Math.pow((sp - 9) / 5.5, 2)) + 0.65 * Math.pow(sp / 21, 2) + 0.35 * Math.max(0, D.vel.y) / 8 + 0.02 * windSpeed + (D.airborne ? 0 : -0.82);
  const mult = (S.battery === 'fast' ? 6 : 1) * (L.cur?.drain || 1);
  D.battery = Math.max(0, D.battery - hover * Math.max(0.1, load) * dt * mult);
  if (!D.airborne) return;
  const dist = Math.hypot(D.pos.x - D.home.x, D.pos.z - D.home.z), hh = D.pos.y - D.home.y;
  const rthH = L.cur?.rthAlt ?? S.rthAlt;
  const need = clamp(15 + (dist / 10 + Math.max(0, rthH - hh) / 5 + (Math.max(hh, rthH) + 10) / 3 + 20) * hover * 1.4 * mult, 15, 85);
  if (D.battery <= 10 && (!D.auto || D.auto.type !== 'force')) startAuto('force');
  else if (D.gps && D.battery <= need && D.lowBatPrompt === 0 && D.battery > 10 && (!D.auto || D.auto.type !== 'rth')) {
    D.lowBatPrompt = 1; D.lowBatT = 10;
    D.rthPrompt = { t: 10, max: 10, reason: 'Low battery' };
    say('Low battery. Returning home'); // the banner shows the countdown and the choices
  }
  if (D.battery <= 0 && D.airborne) { D.motors = false; }
}

