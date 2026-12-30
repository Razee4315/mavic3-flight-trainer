/* ---------- cameras ---------- */
const CHASE = { dist: 1.22, pitch: .126 };
const VIEW = { mode: 'chase', oy: 0, op: CHASE.pitch, dist: CHASE.dist, chaseYaw: 0, off: new V3(0, .4, CHASE.dist), pt: new V3(), pz: 1, az: 1, vel: new V3(), roll: 0, blend: null, shot: null, sx: 0, sy: 0 };
const VIEWNAME = { chase: 'Chase', fpv: 'Drone camera', pilot: 'Pilot', cine: 'Cinema' };
// Glide between viewpoints instead of cutting. The start is stored relative to the aircraft so it keeps up.
function blendFrom(source, secs, lift = 0, sx = 0, sy = 0) {
  if (stillMenu.matches) return;
  VIEW.blend = {
    t: 0, secs, lift, from: VIEW.mode, pilotEye: VIEW.mode === 'pilot' ? source.position.clone() : null,
    pos: source.position.clone().sub(D.pos), quat: source.quaternion.clone(), fov: source.fov, sx, sy
  };
}
let cleanTimer;
function setCleanView(on) {
  if (!!VIEW.clean === on) return;
  dismissFlightPop();
  VIEW.blend = null;
  clearTimeout(cleanTimer);
  const hint = $('#cleanHint');
  hint.hidden = true;
  if (on) {
    VIEW.previousView = VIEW.mode;
    VIEW.previousRemote = VIEW.cameraRemote;
    setView('fpv', true);
    VIEW.cameraRemote = false;
    hint.textContent = touchSticksOn() ? 'Drag in the bottom corners to fly. Tap the centre to show controls.' : 'Press B or click the view to show controls.';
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
  dismissFlightPop();
  if (m !== VIEW.mode) {
    if (!quiet && !APP.paused) blendFrom(cam, m === 'fpv' || VIEW.mode === 'fpv' ? .62 : .85, m === 'fpv' || VIEW.mode === 'fpv' ? .32 : 0);
    VIEW.cameraRemote = false; VIEW.shot = null;
    VIEW.pt.copy(D.pos);
  }
  VIEW.mode = m;
  if (quiet) {
    VIEW.blend = null; VIEW.chaseYaw = D.yaw; VIEW.gy = -D.yaw; VIEW.oy = 0;
    VIEW.vel.copy(D.vel); VIEW.roll = 0;
    VIEW.off.set(-Math.sin(D.yaw)*VIEW.dist,.075+Math.sin(VIEW.op)*VIEW.dist,Math.cos(D.yaw)*VIEW.dist);
  }
  applyLayout();
  if (L.cur) L.st.view = m;
}
function refreshViewButtons() {
  const m = VIEW.mode, name = VIEWNAME[m];
  $('#viewLbl').textContent = name;
  $('#btnView').setAttribute('aria-label', `Choose camera view, now ${name}`);
  $('#btnView .viewIcon use').setAttribute('href', '#i-' + ({fpv:'onboard', cine:'film'}[m] || m));
  $('#viewSwitch').classList.toggle('other-view', m === 'pilot' || m === 'cine');
  $$('#viewSwitch [data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === m));
}
function cycleView() { const o = ['chase', 'fpv', 'pilot', 'cine']; setView(o[(o.indexOf(VIEW.mode) + 1) % 4]); }
function fpvFov(aspect) { return 2 * Math.atan(Math.tan(42 * DEG) / Math.hypot(1, aspect) / D.zoomS) / DEG; }
const _gp = new V3(), _q = new THREE.Quaternion();
const _bp = new V3(), _bq = new V3(), _look = new V3(), _bs = new THREE.Quaternion();
function updateCameras(dt, aspect) {
  D.zoomS *= Math.pow(D.zoom / D.zoomS, 1 - Math.exp(-dt * 9));
  // The tele window sits 15 mm higher and slightly to the left of the wide lens.
  const tele = smoothstep(4, 7, D.zoomS);
  VIEW.lensY = lerp(-.0026, .01248, tele);
  fpvCam.position.copy(gimbal.localToWorld(_gp.set(lerp(-.00015, -.0032, tele), VIEW.lensY, -.0195)));
  fpvCam.quaternion.copy(gimbal.quaternion);
  if (VIEW.dbg) { cam.position.set(...VIEW.dbg.pos); cam.lookAt(...VIEW.dbg.tgt); cam.fov = VIEW.dbg.fov || 35; cam.near = 0.01; return; }
  const changed = VIEW.lastMode !== VIEW.mode;
  if (changed) { VIEW.clearance = Infinity; VIEW.lastMode = VIEW.mode; }
  cam.near = VIEW.mode === 'fpv' ? .03 : .05;
  VIEW.sx = VIEW.sy = 0;
  if (VIEW.mode === 'fpv') {
    cam.position.copy(fpvCam.position); cam.quaternion.copy(fpvCam.quaternion); cam.fov = fpvFov(aspect);
  } else if (VIEW.mode === 'chase') chaseCamera(dt, aspect, changed);
  else if (VIEW.mode === 'cine') cinemaCamera(dt, aspect);
  else pilotCamera(dt, aspect, changed);
  D.impact = Math.max(0, D.impact - dt * 2.6);
  if (stillMenu.matches) VIEW.blend = null;
  if (VIEW.blend) blendCameras(dt, VIEW.blend);
}
function blendCameras(dt, b) {
  b.t += dt / b.secs;
  if (b.t >= 1) { VIEW.blend = null; return; }
  const e = smoothstep(0, 1, b.t);
  _bq.subVectors(cam.position, D.pos); _q.copy(cam.quaternion);
  _bp.copy(b.pos);
  if (b.pilotEye) _bp.subVectors(b.pilotEye, D.pos);
  if (VIEW.mode === 'fpv' || b.from === 'fpv') {
    // Approach from above the airframe so the moving lens does not pass through the battery.
    const close = b.from === 'fpv' ? 1 - e : e;
    const travel = b.from === 'pilot' || VIEW.mode === 'pilot' ? close * (2 - close) : close;
    cam.position.lerpVectors(_bp, _bq, b.from === 'fpv' ? 1 - travel : travel).add(D.pos);
    cam.position.y += Math.sin(Math.PI * close) * .66;
    cam.quaternion.slerpQuaternions(b.quat, _q, e);
  } else {
    // Travel around the subject, interpolating the distance on a log scale for the long trip to the pilot.
    const a0 = Math.atan2(_bp.x, _bp.z), a1 = Math.atan2(_bq.x, _bq.z);
    b.turn ??= wrapPi(a1 - a0);
    b.turn += wrapPi(a1 - a0 - b.turn);
    const a = a0 + b.turn * e;
    const r = Math.max(.001, Math.hypot(_bp.x, _bp.z)), to = Math.max(.001, Math.hypot(_bq.x, _bq.z));
    const fromDist = Math.hypot(_bp.y, r), toDist = Math.hypot(_bq.y, to);
    const dist = fromDist * Math.pow(toDist / fromDist, e);
    const pitch = lerp(Math.atan2(_bp.y, r), Math.atan2(_bq.y, to), e);
    const span = dist * Math.cos(pitch);
    const y = dist * Math.sin(pitch) + Math.sin(Math.PI * e) * b.lift;
    cam.position.set(D.pos.x + Math.sin(a) * span, D.pos.y + y, D.pos.z + Math.cos(a) * span);
    cam.position.y = Math.max(cam.position.y, terrainH(cam.position.x, cam.position.z) + .12);
    cam.lookAt(D.pos); _bs.copy(cam.quaternion);
    cam.quaternion.slerpQuaternions(b.quat, _bs, smoothstep(0, .42, e)).slerp(_q, smoothstep(.58, 1, e));
  }
  cam.fov = lerp(b.fov, cam.fov, e);
  VIEW.sx = b.sx * (1 - e); VIEW.sy = b.sy * (1 - e);
}
// Set elevation and radius independently. A rapid reversal never pulls a chord through the aircraft.
function frameAircraft(dt, aspect, angle, pitch, radius, frameY) {
  const narrow = clamp(.765 / aspect, 1, 2.8);
  radius *= narrow;
  const flat = Math.cos(pitch) * radius;
  cam.position.set(Math.sin(angle) * flat, Math.sin(pitch) * radius, Math.cos(angle) * flat).add(drone.position);
  clipCam(drone.position, cam.position);
  const reach = cam.position.distanceTo(drone.position);
  // Pull in immediately at a wall, ease back out once the line of sight clears.
  VIEW.clearance = reach <= VIEW.clearance ? reach : lerp(VIEW.clearance, reach, 1 - Math.exp(-dt * 6));
  VIEW.off.subVectors(cam.position, drone.position).setLength(VIEW.clearance);
  const safe = .84 * narrow;
  if (VIEW.clearance < safe) {
    // Rise along a wall rather than looking through it. Preserve heading even if the nose touches it.
    if (!reach) VIEW.off.set(Math.sin(angle) * .01, 0, Math.cos(angle) * .01);
    VIEW.off.y = Math.sqrt(safe * safe - VIEW.off.x ** 2 - VIEW.off.z ** 2);
  }
  cam.position.copy(drone.position).add(VIEW.off);
  cam.position.y = Math.max(cam.position.y, terrainH(cam.position.x, cam.position.z) + .20);
  cam.lookAt(drone.position);
  // Aim above the subject, expressed as a fraction of the frame so a wide display keeps its horizon.
  cam.rotateX(Math.atan((2 * frameY - 1) * Math.tan(.5 * cam.fov * DEG)));
}
function chaseCamera(dt, aspect, changed) {
  const still = stillMenu.matches;
  const k = 1 - Math.exp(-dt * 8);
  VIEW.chaseYaw = wrapPi(VIEW.chaseYaw + wrapPi(D.yaw + D.yawRate * .06 - VIEW.chaseYaw) * k);
  VIEW.vel.lerp(D.vel, 1 - Math.exp(-dt * 4.8));
  const speed = still ? 0 : smoothstep(1, 19, Math.hypot(VIEW.vel.x, VIEW.vel.z));
  const follow = changed || still ? 1 : 1 - Math.exp(-dt * 15);
  VIEW.orbit ??= 0;
  VIEW.orbit = wrapPi(VIEW.orbit + wrapPi(VIEW.oy - VIEW.orbit) * follow);
  VIEW.pitch = lerp(VIEW.pitch ?? CHASE.pitch, VIEW.op, follow);
  VIEW.range = lerp(VIEW.range ?? CHASE.dist, VIEW.dist, follow);
  const yaw = VIEW.chaseYaw + VIEW.orbit;
  const pitch = VIEW.pitch + .024 * smoothstep(1, 12, D.agl) + speed * .035;
  const elevation = clamp(VIEW.vel.y * .004, -.02, .025);
  cam.fov = 50 + 10 * smoothstep(.98, .45, aspect) + speed * 6;
  const framing = lerp(.55, .587, smoothstep(.55, 1.15, aspect));
  frameAircraft(dt, aspect, -yaw, pitch, VIEW.range * (1 + speed * .07), framing + elevation);
  const side = D.tilt.x * Math.cos(yaw) + D.tilt.y * Math.sin(yaw);
  VIEW.roll = lerp(VIEW.roll, clamp(-side * .003 - D.yawRate * .008 * speed, -.027, .027), 1 - Math.exp(-dt * 4));
  if (!still) cam.rotateZ(VIEW.roll);
}
function pilotCamera(dt, aspect, changed) {
  const still = stillMenu.matches, t = simT;
  cam.position.set(PILOT.x, PILOT.y + 1.66, PILOT.z);
  if (!still) cam.position.y += .003 * Math.sin(t * 1.55);
  const far = cam.position.distanceTo(D.pos);
  // Follow the angle a spotter would turn through, keeping a fast pass inside the view at high magnification.
  const zoom = clamp(far / 10, 1, 4.6);
  VIEW.az = lerp(VIEW.az, zoom, changed ? 1 : 1 - Math.exp(-dt * 3.8));
  VIEW.scopeZoom = lerp(VIEW.scopeZoom ?? 1, VIEW.pz, changed || still ? 1 : 1 - Math.exp(-dt * 10));
  const span = Math.max(.46 / Math.max(.4, far) / Math.min(1, aspect), .424 / (VIEW.scopeZoom * VIEW.az));
  cam.fov = clamp(2 * Math.atan(span) / DEG, 3, 80);
  VIEW.pt.lerp(D.pos, changed || still ? 1 : 1 - Math.exp(-dt * 11));
  _look.subVectors(VIEW.pt, D.pos).clampLength(0, far * span * Math.min(aspect, 1) * .25);
  VIEW.pt.copy(D.pos).add(_look);
  // Near the zenith the apparent azimuth can jump by half a turn in one frame. Turn the head
  // gradually there and ease back to a level horizon as the aircraft clears the pilot.
  _look.subVectors(VIEW.pt, cam.position);
  const bearing = Math.atan2(-_look.x, -_look.z);
  const up = Math.atan2(_look.y, Math.hypot(_look.x, _look.z));
  if (changed) VIEW.bearing = bearing;
  const delta = wrapPi(bearing - VIEW.bearing);
  VIEW.bearing = wrapPi(VIEW.bearing + clamp(delta, -dt * 3.8, dt * 3.8));
  cam.rotation.set(up, bearing, 0, 'YXZ');
  cam.rotateZ(wrapPi(bearing - VIEW.bearing) * Math.sign(up) * smoothstep(1.14, 1.48, Math.abs(up)));
  cam.rotateY(VIEW.lookX || 0); cam.rotateX(VIEW.lookY || 0);
  if (!VIEW.looking) {
    VIEW.lookX = (VIEW.lookX || 0) * Math.exp(-dt * 3.8);
    VIEW.lookY = (VIEW.lookY || 0) * Math.exp(-dt * 3.8);
  }
}
// One continuous dolly. Hovering reveals successive sides of the aircraft. In motion the camera
// eases behind its path and stays on the same shoulder even when the pilot yaws independently.
function cinemaCamera(dt, aspect) {
  const still = stillMenu.matches;
  const s = VIEW.shot ||= { angle: -D.yaw + .65, time: 0, moving: 0 };
  const speed = Math.hypot(D.vel.x, D.vel.z);
  if (still) s.angle = -D.yaw + .65;
  else {
    s.time += dt;
    s.moving = lerp(s.moving, smoothstep(.8, 4, speed), 1 - Math.exp(-dt * 1.6));
    const target = Math.atan2(-D.vel.x, -D.vel.z) + .66;
    const turn = clamp(wrapPi(target - s.angle) * 1.5, -.82, .82);
    s.angle = wrapPi(s.angle + dt * lerp(.21, turn, s.moving));
  }
  const glide = .5 - .5 * Math.cos(s.time * .39);
  const pitch = lerp(.135, .49, glide) + .06 * s.moving;
  const radius = lerp(1.38, 2.42, glide) + .42 * s.moving;
  cam.fov = 40 + 7 * s.moving + 12 * smoothstep(.98, .45, aspect);
  frameAircraft(dt, aspect, s.angle, pitch, radius, .558);
}
// A swept line to the camera covers roofs, walls, tree canopies, trunks and lamp posts.
function clipCam(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz);
  if (len < .01) return;
  const ux = dx / len, uy = dy / len, uz = dz / len;
  let stop = len;
  for (const o of NEAR) {
    if (Math.abs(o.cx - a.x) > o.R + stop + .12 || Math.abs(o.cz - a.z) > o.R + stop + .12) continue;
    let t = 0;
    for (let i = 0; i < 12 && t < stop; i++) {
      const free = sdfObs(o, a.x + ux*t, a.y + uy*t, a.z + uz*t) - .09;
      if (free < .004) { stop = t; break; }
      t += free;
    }
  }
  if (stop < len) b.set(a.x + ux * stop, a.y + uy * stop, a.z + uz * stop);
}
function centerCamera() {
  if (VIEW.mode === 'fpv') D.gimbalTarget = 0;
  else if (VIEW.mode === 'pilot') { VIEW.pz = 1; VIEW.lookX = VIEW.lookY = 0; }
  else if (VIEW.mode === 'chase') { VIEW.oy = 0; VIEW.op = CHASE.pitch; VIEW.dist = CHASE.dist; }
}
{
  // Only gestures that begin on the picture belong to the camera. The two sticks keep their own pointers.
  let drag = null, tap = null, ignoreClick = false;
  glCanvas.addEventListener('pointerdown', e => {
    if (drag || e.button !== 0 || APP.paused || VIEW.mode === 'cine') return;
    initAudio();
    const x = e.clientX, y = e.clientY;
    ignoreClick = false;
    drag = { id: e.pointerId, x, y, mode: VIEW.mode, time: e.timeStamp, oy: VIEW.oy, op: VIEW.op,
      lookX: VIEW.lookX || 0, lookY: VIEW.lookY || 0, tilt: D.gimbal, moving: false };
    glCanvas.setPointerCapture(e.pointerId);
  });
  glCanvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId || APP.paused || VIEW.mode !== drag.mode) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moving && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 6 : 3)) return;
    drag.moving = ignoreClick = true;
    if (VIEW.mode === 'chase') {
      VIEW.oy = wrapPi(drag.oy - dx * Math.PI / clamp(innerWidth * .56, 310, 680));
      VIEW.op = clamp(drag.op + dy * 2.1 / clamp(innerHeight, 380, 850), .03, 1.36);
    } else if (VIEW.mode === 'pilot') {
      VIEW.looking = true;
      const k = 2 * Math.tan(.5 * cam.fov * DEG) / innerHeight;
      VIEW.lookX = clamp(drag.lookX + dx * k, -2.4, 2.4);
      VIEW.lookY = clamp(drag.lookY + dy * k, -1.2, 1.2);
    } else if (VIEW.mode === 'fpv') {
      const range = clamp(fpvFov(innerWidth / innerHeight) * 1.7, 18, 125);
      D.gimbalTarget = clamp(drag.tilt - dy * range / innerHeight, -90, 35);
      gimbalShown = 1.6;
    }
  });
  const release = e => {
    if (drag?.id !== e.pointerId) return;
    if (e.type === 'pointerup' && !drag.moving && e.pointerType === 'touch' && e.timeStamp - drag.time < 500) {
      if (VIEW.clean) {
        // A tap following a swipe does not always produce a click on mobile.
        setCleanView(false); tap = null; ignoreClick = true;
      } else if (tap && tap.mode === VIEW.mode && e.timeStamp - tap.time < 325 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 26) {
        centerCamera(); tap = null; ignoreClick = true;
      } else tap = { mode: VIEW.mode, x: e.clientX, y: e.clientY, time: e.timeStamp };
    } else tap = null;
    drag = null; VIEW.looking = false;
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) glCanvas.addEventListener(type, release);
  glCanvas.addEventListener('click', e => {
    if (ignoreClick) { e.stopImmediatePropagation(); e.preventDefault(); ignoreClick = false; }
  }, true);
  glCanvas.addEventListener('dblclick', centerCamera);
  glCanvas.addEventListener('wheel', e => {
    if (APP.paused || e.ctrlKey || (VIEW.mode !== 'chase' && VIEW.mode !== 'pilot')) return;
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    const factor = Math.exp(clamp(pixels * .0012, -.24, .24));
    if (VIEW.mode === 'chase') VIEW.dist = clamp(VIEW.dist * factor, .90, 30);
    else VIEW.pz = clamp(VIEW.pz / factor, 1, 6);
  }, { passive: false });
}

