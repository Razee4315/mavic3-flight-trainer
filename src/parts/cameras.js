/* ---------- cameras ---------- */
const CHASE = { dist: 1.72, pitch: .138 };
const VIEW = { mode: 'chase', oy: 0, op: CHASE.pitch, dist: CHASE.dist, chaseYaw: 0, off: new V3(0, .4, CHASE.dist), pt: new V3(), pz: 1, az: 1, vel: new V3(), roll: 0, blend: null, shot: null, sx: 0, sy: 0 };
const VIEWNAME = { chase: 'Chase', fpv: 'Camera', pilot: 'Pilot', cine: 'Cinema' };
// Glide between viewpoints instead of cutting. The start is stored relative to the aircraft so it keeps up.
function blendFrom(source, secs, lift = 0, sx = 0, sy = 0) {
  if (stillMenu.matches) return;
  VIEW.blend = { t: 0, secs, lift, pos: source.position.clone().sub(D.pos), quat: source.quaternion.clone(), fov: source.fov, sx, sy };
}
let cleanTimer;
function setCleanView(on) {
  clearTimeout(cleanTimer);
  const hint = $('#cleanHint');
  hint.hidden = true;
  if (on) {
    VIEW.previousView = VIEW.mode;
    VIEW.previousRemote = VIEW.cameraRemote;
    setView('fpv', true);
    VIEW.cameraRemote = false;
    hint.textContent = touchSticksOn() ? 'Tap the picture to return. Drag the bottom corners to fly.' : 'Press B or click the picture to return';
    hint.hidden = false;
    cleanTimer = setTimeout(() => hint.hidden = true, 2400);
  }
  VIEW.clean = on;
  COURSE.group.visible = !on;
  $('#app').classList.toggle('camera-only',on);
  if (!on) {
    setView(VIEW.previousView || 'chase', true);
    VIEW.cameraRemote = VIEW.previousRemote;
  }
  applyLayout();
}
$('#btnClean').onclick = () => setCleanView(true);
glCanvas.addEventListener('click', () => { if (VIEW.clean) setCleanView(false); });
function setView(m, quiet) {
  if (VIEW.clean) setCleanView(false);
  if (m !== VIEW.mode) {
    if (!quiet && !APP.paused && m !== 'cine') blendFrom(cam, m === 'fpv' || VIEW.mode === 'fpv' ? .62 : .85, m === 'fpv' || VIEW.mode === 'fpv' ? .32 : 0);
    VIEW.cameraRemote = false; VIEW.shot = null;
    VIEW.pt.copy(D.pos);
  }
  VIEW.mode = m;
  if (quiet) {
    VIEW.chaseYaw = D.yaw; VIEW.gy = -D.yaw; VIEW.oy = 0;
    VIEW.vel.copy(D.vel); VIEW.roll = 0;
    VIEW.off.set(-Math.sin(D.yaw)*VIEW.dist,.075+Math.sin(VIEW.op)*VIEW.dist,Math.cos(D.yaw)*VIEW.dist);
  }
  applyLayout();
  $('#viewLbl').textContent = VIEWNAME[m]; updateCamRail(); if (!quiet) toast({ chase: 'Chase view', fpv: 'Camera view', pilot: 'Pilot view', cine: 'Cinema view: the camera directs itself' }[m]); if (L.cur) L.st.view = m; }
function cycleView() { const o = ['chase', 'fpv', 'pilot', 'cine']; setView(o[(o.indexOf(VIEW.mode) + 1) % 4]); }
function fpvFov(aspect) { return 2 * Math.atan(Math.tan(42 * DEG) / Math.sqrt(1 + aspect * aspect) / D.zoomS) / DEG; }
const _gp = new V3(), _q = new THREE.Quaternion();
function updateCameras(dt, aspect) {
  // smoothly shift camera origin between lower 24mm Hasselblad wide (1x-4x) and upper 162mm tele (>=7x)
  VIEW.lensY = lerp(VIEW.lensY ?? -.0022, D.zoom >= 7 ? .0128 : -.0022, 1 - Math.exp(-dt * 12));
  fpvCam.position.copy(gimbal.localToWorld(_gp.set(0, VIEW.lensY, -.0195)));
  fpvCam.quaternion.copy(gimbal.quaternion);
  if (VIEW.dbg) { cam.position.set(...VIEW.dbg.pos); cam.lookAt(...VIEW.dbg.tgt); cam.fov = VIEW.dbg.fov || 35; cam.near = 0.01; return; } // ?debug inspection camera
  D.zoomS *= Math.pow(D.zoom / D.zoomS, 1 - Math.exp(-dt * 9)); // optical-feeling zoom ramp
  cam.near = VIEW.mode === 'fpv' ? 0.03 : 0.05;
  if (VIEW.mode === 'fpv') { cam.position.copy(fpvCam.position); cam.quaternion.copy(fpvCam.quaternion); cam.fov = fpvFov(aspect); }
  else if (VIEW.mode === 'chase') chaseCamera(dt, aspect);
  else if (VIEW.mode === 'cine') cinemaCamera(dt, aspect);
  else {
    // Your own eyes at the pilot mat. The head follows the aircraft with a little lag, you breathe and shift
    // your weight, and the remote stays in your hands: look up and it slips toward the bottom of your view.
    const t = simT; cam.position.set(PILOT.x + .011 * Math.sin(t * .61), PILOT.y + 1.66 + .006 * Math.sin(t * 1.55), PILOT.z + .008 * Math.sin(t * .47 + 1));
    VIEW.pt.lerp(D.pos, 1 - Math.exp(-dt * 6)); const far = cam.position.distanceTo(D.pos);
    VIEW.az = lerp(VIEW.az, clamp(far / 38, 1, 1.7), 1 - Math.exp(-dt * 1.2));
    cam.lookAt(VIEW.pt.x, VIEW.pt.y + (VIEW.az > 1.02 ? 0 : -.1), VIEW.pt.z); cam.rotateY(VIEW.lookX || 0); cam.rotateX(VIEW.lookY || 0); cam.rotateZ(.004 * Math.sin(t * .5));
    if (!VIEW.looking) { VIEW.lookX = (VIEW.lookX || 0) * Math.exp(-dt * 2.4); VIEW.lookY = (VIEW.lookY || 0) * Math.exp(-dt * 2.4); }
    cam.fov = 58 / (VIEW.pz * VIEW.az);
  }
  D.impact = Math.max(0, D.impact - dt * 2.6);
  VIEW.sx = VIEW.sy = 0;
  const B = VIEW.blend;
  if (B) {
    B.t += dt / B.secs; if (B.t >= 1) { VIEW.blend = null; return; }
    const e = B.t < .5 ? 4 * B.t ** 3 : 1 - (-2 * B.t + 2) ** 3 / 2, v = 1 - e;
    if (B.arc) { // swing around the aircraft rather than through it
      _bq.copy(cam.position).sub(D.pos); _q.copy(cam.quaternion);
      const a0 = Math.atan2(B.pos.x, B.pos.z), a1 = Math.atan2(_bq.x, _bq.z), a = a0 + wrapPi(a1 - a0) * e, r = lerp(Math.hypot(B.pos.x, B.pos.z), Math.hypot(_bq.x, _bq.z), e);
      cam.position.set(D.pos.x + Math.sin(a) * r, Math.max(D.pos.y + lerp(B.pos.y, _bq.y, e) + Math.sin(Math.PI * e) * B.lift, groundAt(D.pos.x, D.pos.z) + .12), D.pos.z + Math.cos(a) * r);
      cam.lookAt(D.pos.x, D.pos.y + .03, D.pos.z); _bs.copy(cam.quaternion);
      cam.quaternion.slerpQuaternions(B.quat, _bs, smoothstep(0, .35, e)).slerp(_q, smoothstep(.55, 1, e));
      cam.fov = lerp(B.fov, cam.fov, e); VIEW.sx = B.sx * v; VIEW.sy = B.sy * v; return;
    }
    _bp.copy(B.pos).add(D.pos); cam.position.lerpVectors(_bp, _bq.copy(cam.position), e); cam.position.y += Math.sin(Math.PI * e) * B.lift;
    cam.quaternion.slerpQuaternions(B.quat, _q.copy(cam.quaternion), e); cam.fov = lerp(B.fov, cam.fov, e); VIEW.sx = B.sx * v; VIEW.sy = B.sy * v;
  }
}
const _bp = new V3(), _bq = new V3(), _look = new V3(), _bs = new THREE.Quaternion();
function chaseCamera(dt, aspect) {
  // A soft arm behind the aircraft: it falls back as you accelerate, closes up as you brake,
  // widens with speed, leans into slides and turns, and never ends up inside a building.
  const hs = Math.min(24, Math.hypot(D.vel.x, D.vel.z)), fx = Math.sin(D.yaw), fz = -Math.cos(D.yaw);
  VIEW.chaseYaw += wrapPi(D.yaw + D.yawRate * .10 - VIEW.chaseYaw) * (1 - Math.exp(-dt * 3.4));
  VIEW.vel.lerp(D.vel, 1 - Math.exp(-dt * 2.3));
  const yaw = VIEW.chaseYaw + VIEW.oy, p = clamp(VIEW.op + .045 * smoothstep(.5, 8, D.agl), -.25, 1.4);
  const dd = VIEW.dist * (1 + hs * .013) * clamp(.91 / aspect, 1, 1.42);
  _tmpV.set(-Math.sin(yaw) * Math.cos(p) * dd, Math.sin(p) * dd + .075, Math.cos(yaw) * Math.cos(p) * dd);
  VIEW.off.lerp(_tmpV, 1 - Math.exp(-dt * 7));
  _bp.subVectors(D.vel, VIEW.vel).multiplyScalar(-.085); if (_bp.length() > .55) _bp.setLength(.55);
  cam.position.copy(D.pos).add(VIEW.off).add(_bp);
  const k = stillMenu.matches ? 0 : Math.min(1.6, D.impact) * .030 + D.wash * .010 + .0016 * smoothstep(12, 21, hs), t = simT;
  cam.position.x += Math.sin(t * 41) * k; cam.position.y += Math.sin(t * 53 + 1) * k;
  clipCam(D.pos, cam.position);
  const g = groundAt(cam.position.x, cam.position.z) + 0.20; if (cam.position.y < g) cam.position.y = g;
  // Aim a little past the nose, so the frame opens toward where you are going.
  const lead = .10 + hs * .012, orbit = Math.cos(VIEW.oy);
  _look.set(D.pos.x + fx * lead * orbit + D.vel.x * .012, D.pos.y + .06 + clamp(D.vel.y * .014, -.07, .10), D.pos.z + fz * lead * orbit + D.vel.z * .012);
  cam.lookAt(_look);
  const side = D.tilt.x * Math.cos(yaw) + D.tilt.y * Math.sin(yaw);
  VIEW.roll = lerp(VIEW.roll, clamp(-side * .011 - D.yawRate * .024 * smoothstep(2, 10, hs), -.075, .075), 1 - Math.exp(-dt * 3.2));
  if (!stillMenu.matches) cam.rotateZ(VIEW.roll);
  cam.fov = 49 + 12 * smoothstep(1, 21, hs);
}
/* Cinema view: picks a shot that suits what the aircraft is doing, holds it, then cuts. */
const SHOTS = {
  orbit: { still: true, secs: 9, run(s, u) { const a = s.a + u * 1.15 * s.d; cam.position.set(D.pos.x + Math.sin(a) * 2.5, D.pos.y + .38 + .25 * Math.sin(u * 3), D.pos.z + Math.cos(a) * 2.5); cam.fov = 40; } },
  crane: { still: true, secs: 7, run(s, u) { const e = u * u * (3 - 2 * u); cam.position.set(D.pos.x + Math.sin(s.a) * lerp(1.4, 5, e), D.pos.y + lerp(.05, 4.6, e), D.pos.z + Math.cos(s.a) * lerp(1.4, 5, e)); cam.fov = lerp(44, 36, e); } },
  detail: { still: true, secs: 6, run(s, u) { const a = -D.yaw + s.d * lerp(.95, .35, u); cam.position.set(D.pos.x + Math.sin(a + Math.PI) * 1.05, D.pos.y + lerp(-.10, .16, u), D.pos.z + Math.cos(a + Math.PI) * 1.05); cam.fov = 34; } },
  side: { secs: 7, run(s, u) { const r = s.d * lerp(2.5, 3.4, u), f = lerp(-.7, .9, u); cam.position.set(D.pos.x + Math.cos(D.yaw) * r + Math.sin(D.yaw) * f, D.pos.y + .12, D.pos.z + Math.sin(D.yaw) * r - Math.cos(D.yaw) * f); cam.fov = 42; } },
  lead: { secs: 7, run(s, u) { const v = Math.max(3, Math.hypot(D.vel.x, D.vel.z)), r = lerp(3.3, 2.4, u); cam.position.set(D.pos.x + D.vel.x / v * r + D.vel.z / v * s.d * .9, D.pos.y + lerp(.05, .5, u), D.pos.z + D.vel.z / v * r - D.vel.x / v * s.d * .9); cam.fov = 44; } },
  flyby: { secs: 6, run(s) { // planted ahead of the aircraft, panning as it passes
    if (!s.p) { const v = Math.max(1, Math.hypot(D.vel.x, D.vel.z)), ux = D.vel.x / v, uz = D.vel.z / v, ahead = v * 2.1; s.p = new V3(D.pos.x + ux * ahead - uz * s.d * 2.4, 0, D.pos.z + uz * ahead + ux * s.d * 2.4); s.p.y = Math.max(groundAt(s.p.x, s.p.z) + .5, D.pos.y - .8); }
    cam.position.copy(s.p); const far = s.p.distanceTo(D.pos); cam.fov = clamp(2 * Math.atan(1.5 / Math.max(2, far)) / DEG * 1.6, 11, 58); if (far > 55) s.u = 1; } }
};
function cinemaCamera(dt) {
  const moving = Math.hypot(D.vel.x, D.vel.z) > 3; let s = VIEW.shot;
  if (!s || s.u >= 1 || (s.u > .3 && !!SHOTS[s.k].still === moving)) {
    const pool = Object.keys(SHOTS).filter(k => !!SHOTS[k].still !== moving && k !== s?.k), k = pool[(Math.random() * pool.length) | 0];
    s = VIEW.shot = { k, u: 0, d: Math.random() < .5 ? -1 : 1, a: -D.yaw + (Math.random() - .5) * 2.4 }; VIEW.pt.copy(D.pos);
  }
  s.u += dt / SHOTS[s.k].secs; VIEW.pt.lerp(D.pos, 1 - Math.exp(-dt * (s.k === 'flyby' ? 14 : 22)));
  SHOTS[s.k].run(s, Math.min(1, s.u)); clipCam(D.pos, cam.position);
  const g = groundAt(cam.position.x, cam.position.z) + .16; if (cam.position.y < g) cam.position.y = g;
  cam.lookAt(VIEW.pt.x, VIEW.pt.y + .02, VIEW.pt.z);
}
// pull the chase camera in front of any wall or roof between it and the drone (ray vs the nearby building boxes)
function clipCam(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz); if (len < 0.01) return;
  const ux = dx / len, uy = dy / len, uz = dz / len; let tMin = len;
  for (const o of NEAR) {
    if (o.k !== 0) continue;
    let t0 = 0, t1 = len;
    const slab = (p, d, c, h) => { if (Math.abs(d) < 1e-6) return Math.abs(p - c) <= h; let ta = (c - h - p) / d, tb = (c + h - p) / d; if (ta > tb) { const s = ta; ta = tb; tb = s; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); return t0 <= t1; };
    if (slab(a.x, ux, o.cx, o.hx + 0.2) && slab(a.y, uy, o.cy, o.hy + 0.2) && slab(a.z, uz, o.cz, o.hz + 0.2) && t0 > 0 && t0 < tMin) tMin = t0;
  }
  if (tMin < len) { const t = Math.max(0.35, tMin); b.set(a.x + ux * t, a.y + uy * t, a.z + uz * t); }
}
{ // mouse orbit / zoom on the 3D view
  let drag = null;
  glCanvas.addEventListener('pointerdown', e => { initAudio(); if (e.pointerType === 'touch' && touchSticksOn()) return; drag = { x: e.clientX, y: e.clientY }; glCanvas.setPointerCapture(e.pointerId); });
  glCanvas.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; if (VIEW.mode === 'chase') { VIEW.oy -= dx * 0.006; VIEW.op = clamp(VIEW.op + dy * 0.005, -0.25, 1.35); } else if (VIEW.mode === 'pilot') { VIEW.looking = true; VIEW.lookX = clamp((VIEW.lookX || 0) + dx * .003, -2.4, 2.4); VIEW.lookY = clamp((VIEW.lookY || 0) + dy * .003, -.8, .8); } });
  const release = () => { drag = null; VIEW.looking = false; }; glCanvas.addEventListener('pointerup', release); glCanvas.addEventListener('pointercancel', release);
  glCanvas.addEventListener('dblclick', () => { VIEW.oy = 0; VIEW.op = CHASE.pitch; VIEW.dist = CHASE.dist; VIEW.pz = 1; });
  glCanvas.addEventListener('wheel', e => { e.preventDefault(); if (VIEW.mode === 'chase') VIEW.dist = clamp(VIEW.dist * (e.deltaY > 0 ? 1.1 : 0.9), 0.9, 30); else if (VIEW.mode === 'pilot') VIEW.pz = clamp(VIEW.pz * (e.deltaY > 0 ? 0.9 : 1.1), 1, 6); }, { passive: false });
}

