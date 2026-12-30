/* =====================================================================
   LESSONS — a progressive course; text adapts to the chosen stick mode
   ===================================================================== */
const L = { cur: null, step: 0, t: 0, st: {}, crashes: 0, dt: 0 };
const AX = { thr: 'throttle', yaw: 'yaw', pit: 'pitch', rol: 'roll' };
const axOf = fn => MAPS[S.stickMode][fn]; // e.g. 'ly'
const sn = fn => `<b>${axOf(fn)[0] === 'l' ? 'left' : 'right'} stick</b>`;
const KEYMAP = { ly: ['W', 'S'], lx: ['D', 'A'], ry: ['↑', '↓'], rx: ['→', '←'] };
function kb(fn, dir) {
  const a = axOf(fn), k = dir > 0 ? 0 : 1;
  if (!touchSticksOn()) return `<kbd>${KEYMAP[a][k]}</kbd>`;
  return `<kbd>${a[0] === 'l' ? 'L' : 'R'} ${(a[1]==='y' ? '↑↓' : '→←')[k]}</kbd>`;
}
// Only translate action keys. Instructions that differ by device live
// alongside the step, so editing a sentence never breaks a touch prompt.
function lessonCopy(text) {
  if (!touchSticksOn()) return text;
  const controls = { T: 'Take off', H: S.hudMode === 'pro' ? 'RTH' : 'Return', Space: D.auto ? 'Cancel' : 'Hover', C: 'Views', P: 'Shutter', Z: 'Zoom', F: 'Level' };
  if (text === 'Hold <kbd>Q</kbd>') return 'Drag the picture up';
  if (text === 'Hold <kbd>E</kbd>') return 'Drag the picture down';
  if (text === 'Press <kbd>P</kbd>') return 'Tap the shutter button';
  return text.replace(/<kbd>([^<]+)<\/kbd>/g, (tag, key) => controls[key] ? (key === 'T' ? `the <b>${controls[key]}</b> button` : `<b>${controls[key]}</b>`) : tag);
}
const hint = (fn, dir) => { const a = axOf(fn); return { s: a[0].toUpperCase(), [a[1]]: dir }; };
// Leave time to release a key or lift a thumb. Turning stops much faster than flight.
function turnError(angle) {
  const coast = Math.abs(D.yawRate) / (2 * MODES[D.mode].yawAcc * DEG * 2.6);
  const turn = wrapPi(angle - D.yaw - D.yawRate * (.09 + coast));
  // Releasing is a faster way to stop yaw than chasing the other key.
  // Do not reverse a cue while the aircraft is still finishing this turn.
  if (Math.abs(D.yawRate) > 5 * DEG && Math.abs(turn) < 65 * DEG && turn * D.yawRate < 0) return 0;
  return turn;
}
const turnTo = (x, z) => turnError(Math.atan2(x - D.pos.x, D.pos.z - z));
const relH = () => D.pos.y - D.home.y;
const hs = () => Math.hypot(D.vel.x, D.vel.z);
const padDist = (x = 0, z = 0) => Math.hypot(D.pos.x - x, D.pos.z - z);
const PAD_GOAL_CM = 60;
const padReading = cm => `${U.d(cm / 100).toFixed(2)} ${U.ud()}`;
function padProgress() {
  const d = padDist();
  const distance = d < 2 ? padReading(Math.round(d * 100)) : `${U.d(d).toFixed(1)} ${U.ud()}`;
  return `${distance} from the pad`;
}
function heightGoal(min, max = min) {
  const value = n => U.d(n).toFixed(Number.isInteger(n) ? 0 : 1);
  const target = min === max ? value(min) : `${value(min)}–${value(max)}`;
  return `${U.d(relH()).toFixed(1)} → ${target} ${U.ud()}`;
}
function hold(key, cond, secs) { L.st[key] = cond ? (L.st[key] || 0) + L.dt : 0; L.bar = clamp(L.st[key] / secs, 0, 1); return L.st[key] >= secs; }
function accum(key, cond, secs) { if (cond) L.st[key] = (L.st[key] || 0) + L.dt; if (secs) L.bar = clamp((L.st[key] || 0) / secs, 0, 1); return L.st[key] || 0; }
const inZone = i => { const it = COURSE.items[i]; return it && itemReached(it); };
function ringProgress() {
  const n = Math.min(COURSE.next + 1, COURSE.items.length), target = COURSE.items[n - 1]?.def;
  return target ? `Ring ${n} of ${COURSE.items.length} · ${Number(U.d(target.y).toFixed(1))} ${U.ud()} high` : '';
}
const ringStep = (n, title, text, tip) => ({ title, text, tip, check: () => COURSE.next >= n, prog: ringProgress });
const TAKEOFF = {
  title: 'Take off', lift: true,
  text: () => `Hold <kbd>T</kbd> for one second, then release it. Wait for the drone to hover.`,
  tip: () => touchSticksOn() ? `To start manually, pull both sticks down and in. When the motors start, release both sticks and climb with ${kb('thr', 1)}.`
    : `To start manually, hold <kbd>X</kbd> until the motors start. Release it, then hold ${kb('thr', 1)} to climb.`,
  check: () => D.airborne && !D.auto && D.agl > 0.8
};
const LAND_PAD = (r = 1.5) => ({
  title: 'Land on the home pad', land: true,
  text: () => `Fly back to the orange pad. Hover over the H, then hold ${kb('thr', -1)} to land.`,
  tip: () => `Slow down early. For the landing star, line up within ${padReading(PAD_GOAL_CM)} of the H before descending.`,
  check: () => { if (!D.airborne && D.landedAt && padDist() > r && L.st.lastLandWarn !== D.landedAt) { L.st.lastLandWarn = D.landedAt; toast(`${U.d(padDist()).toFixed(1)} ${U.ud()} from the H. Take off and try again.`, 'warn'); } return !D.airborne && padDist() < r; },
  prog: padProgress
});
function returnCue() { return ['Return to the home pad', 'Hold <kbd>H</kbd> for one second']; }
const pilotBearing = () => Math.atan2(PILOT.x - D.pos.x, D.pos.z - PILOT.z);
// The instructions and the shutter share the same tests. Check the actual
// lens, including gimbal lag, before inviting the pilot to take a picture.
const churchPoint = new V3(CHURCH.x - 3, CHURCH.h * .6, CHURCH.z);
const _lens = new V3(), _subject = new V3();
function churchFrame() {
  const dir = _subject.copy(churchPoint).sub(fpvCam.position), distance = dir.length();
  if (distance <= 40 || distance >= 260) return 'range';
  const forward = _lens.set(0, 0, -1).applyQuaternion(fpvCam.quaternion);
  const halfFov = fpvFov(16 / 9) * .5;
  const limit = Math.min(9, halfFov * .9) * DEG;
  return forward.dot(dir.normalize()) > Math.cos(limit) ? 'ready' : 'aim';
}
function shutterCue() {
  if (D.video) return ['Switch to Photo', touchSticksOn() ? 'Tap Video' : 'Press <kbd>V</kbd>', 'btnPV'];
  return ['Take the photo', 'Press <kbd>P</kbd>', 'btnShutter'];
}
function frameHint() {
  if (VIEW.mode !== 'fpv') return [];
  const range = D.pos.distanceTo(churchPoint);
  if (range < 41 || range > 259) return steerHint(0, D.home.y + 20, 0, false, 1, 1);
  const turn = turnTo(churchPoint.x, churchPoint.z);
  return Math.abs(turn) > 4 * DEG ? [hint('yaw', Math.sign(turn))] : [];
}
function frameCue() {
  if (VIEW.mode !== 'fpv') return ['Select Drone camera', touchSticksOn() ? 'Tap Views' : 'Press <kbd>C</kbd>', 'btnView'];
  const status = churchFrame();
  if (status === 'range') return ['Move back towards home', 'Keep the church in view'];
  if (Math.abs(D.yawRate) > 4 * DEG || D.gimbalTarget != null) return ['Release the controls', 'Let the camera settle'];
  if (status === 'ready') return shutterCue();
  if (D.zoom > 2) return ['Zoom out to find the church', touchSticksOn() ? 'Select 1×' : 'Press <kbd>Z</kbd> to cycle zoom', 'zoomCycle'];
  const off = Math.atan2(churchPoint.y - D.pos.y, padDist(churchPoint.x, churchPoint.z)) / DEG - D.gimbal;
  if (Math.abs(off) > 3) return [off > 0 ? 'Tilt the camera up' : 'Tilt the camera down', off > 0 ? 'Hold <kbd>Q</kbd>' : 'Hold <kbd>E</kbd>'];
  return ['Centre the church', 'Line up the blue diamond'];
}
// The lamps and the row of trees between the pad and the wall are
// taller than the first photo. Cross above them before descending.
const WALL_ZONE = { type: 'zone', x: 37.4, z: -8.5, r: 2, hy: 1.7, manual: true };
const WALL_CROSSING = 12;
function wallFrame() {
  if (!inZone(COURSE.next)) return 'Move inside the blue zone';
  if (Math.abs(wrapPi(D.yaw - Math.PI / 2)) >= 16 * DEG) return 'Face the wall';
  if (Math.abs(D.gimbal) > 20) return 'Level the camera';
  return '';
}
function wallCue() {
  const why = wallFrame();
  if (why === 'Level the camera') return [why, touchSticksOn() ? 'Tap the angle, then Level' : 'Press <kbd>F</kbd>'];
  if (why || hs() > .8 || Math.abs(D.vel.y) > .65 || Math.abs(D.yawRate) > 6 * DEG) return ['Release the controls', 'Let the drone settle'];
  return shutterCue();
}
// The tallest crown inside the 10–28 m orbit reaches 14.45 m.
// Leave room to drift down without brushing the trees on the way home.
const ORBIT_HEIGHT = 18, ORBIT_FLOOR = ORBIT_HEIGHT - 1.5;
const square = [[-12.5, -6], [-12.5, -31], [12.5, -31], [12.5, -6]];

/* par: target time in seconds. nose: steer nose-first. free: no pad landing to measure. */
const COURSE_INFO = { remote: { par: 70, free: 1 }, hover: { par: 50 }, yaw: { par: 75 }, box1: { par: 70, heading: 0 }, box2: { par: 75, heading: 0 }, box3: { par: 95, nose: 1 }, nosein: { par: 60, free: 1, heading: Math.PI }, orbit: { par: 110, nose: 1, clear: ORBIT_HEIGHT }, eight: { par: 85, nose: 1 }, roof: { par: 80, clear: 15 }, atti: { par: 85 }, rth: { par: 115, free: 1 }, cine: { par: 105 }, street: { par: 120, people: 1 }, follow: { par: 110, people: 1 }, inspect: { par: 120, clear: WALL_CROSSING } };
const LESSONS = [
  {
    id: 'remote', title: 'Meet the RC-N1 remote', sum: 'Test the sticks, flight mode switch, camera tilt and brake with the motors locked.', view: 'chase', locked: true,
    setup() { resetDrone({ mode: 'C', locked: true }); },
    steps: [
      { title: 'Switch to Normal', control: 'modeBadge', text: () => touchSticksOn() ? `Tap the current mode and choose <b>Normal</b>. The motors stay locked while you practise.` : `Press <kbd>2</kbd> to select Normal. The motors stay locked while you try the controls.`, tip: () => `Select N for Normal. Cine (C) is slower and Sport (S) is faster.`, hl: ['rcMode'], check: () => D.mode === 'N' },
      { title: 'Climb', text: () => touchSticksOn() ? `Push the ${sn("thr")} all the way up. The throttle controls height.` : `Push the ${sn("thr")} all the way up with ${kb("thr", 1)}. The throttle controls height.`, tip: () => `Keep the stick fully up until the next step appears. The drone stays on the pad.`, hint: () => [hint('thr', 1)], hl: () => ['well' + axOf('thr')[0].toUpperCase()], check: () => INP.thr > 0.8 },
      { title: 'Descend', text: () => touchSticksOn() ? `Pull the ${sn('thr')} all the way down.` : `Pull the ${sn('thr')} all the way down with ${kb("thr", -1)}.`, tip: () => `Let the stick return to the middle between moves.`, hint: () => [hint('thr', -1)], check: () => INP.thr < -0.8 },
      { title: 'Turn in place', text: () => `Move the ${sn('yaw')} left ${kb('yaw',-1)}, then right ${kb('yaw',1)} to turn the nose in place.`, tip: () => `Move all the way to each side. This movement is called yaw.`, hint: () => [hint('yaw', L.st.yl ? 1 : -1)], check: () => { if (INP.yaw < -0.7) L.st.yl = 1; if (INP.yaw > 0.7) L.st.yr = 1; return L.st.yl && L.st.yr; } },
      { title: 'Fly forwards and backwards', text: () => `Move the ${sn("pit")} up ${kb("pit", 1)}, then down ${kb("pit", -1)}.`, tip: () => `Push up to fly forwards and pull down to reverse. This movement is called pitch.`, hint: () => [hint('pit', L.st.pf ? -1 : 1)], check: () => { if (INP.pit > 0.7) L.st.pf = 1; if (INP.pit < -0.7) L.st.pb = 1; return L.st.pf && L.st.pb; } },
      { title: 'Slide sideways', text: () => `Move the ${sn('rol')} left ${kb('rol',-1)}, then right ${kb('rol',1)}. The nose keeps pointing ahead.`, tip: () => `Move all the way to each side. This movement is called roll.`, hint: () => [hint('rol', L.st.rl ? 1 : -1)], check: () => { if (INP.rol < -0.7) L.st.rl = 1; if (INP.rol > 0.7) L.st.rr = 1; return L.st.rl && L.st.rr; } },
      { title: 'Tilt the camera down', control: 'tiltSlider', text: () => touchSticksOn() ? `Drag the tilt slider left past −45°.` : `Hold <kbd>E</kbd> until the camera angle drops below −45°.`, tip: () => touchSticksOn() ? `Slide all the way left to look straight down at −90°.` : `Use <kbd>Q</kbd> to tilt up. Tilting changes the view without moving the drone.`, hl: ['rcDial'], check: () => D.gimbal < -45, prog: () => `Camera angle ${Math.round(D.gimbal)}°` },
      { title: 'Level the camera', control: 'tiltCenter', text: () => touchSticksOn() ? `The camera will point straight ahead again.` : `Tap <kbd>F</kbd> once to look straight ahead.`, tip: () => `Use the angle reading to check the camera has returned to 0°.`, hl: ['rcFn'], check: () => D.gimbal > -3 && D.gimbalTarget == null },
      { title: 'Try the brake', control: 'btnPause', enter() { L.st.paused = false; }, text: () => touchSticksOn() ? `Use the pause symbol on the left. In flight with GPS, it brakes the drone and holds it in place.` : `Press <kbd>Space</kbd> once. With GPS, this brakes the drone and holds it in place.`, tip: () => touchSticksOn() ? `The drone stays on the pad so you can practise using the brake.` : `You can also click Hover on the left.`, hl: ['rcRth'], check: () => L.st.paused }
    ]
  },
  {
    id: 'hover', title: 'Take off and hover', sum: 'Start the motors, lift off, hover for five seconds, then land and stop the motors.', view: 'chase',
    setup() { resetDrone(); setCourse([{ type: 'zone', x: 0, z: 0, y: 3, r: 2.5, hy: 1.5, manual: true }]); },
    steps: [
      { title: 'Start the motors', text: () => touchSticksOn() ? `Tap <b>Start motors</b>. The drone will stay on the pad.` : `Hold <kbd>X</kbd> until the bar fills, or click <b>Start motors</b>.`, tip: () => touchSticksOn() ? `To start manually, pull both sticks down and in. Release them when the motors start.` : `To pull both sticks down and in, hold <kbd>S</kbd> + <kbd>D</kbd> and <kbd>↓</kbd> + <kbd>←</kbd> together until the bar fills.`, hint: () => [{ s: 'L', x: 1, y: -1 }, { s: 'R', x: -1, y: -1 }], hl: ['wellL', 'wellR'], check: () => D.motors },
      { title: 'Lift off', text: () => `Let both sticks return to the centre. Then hold ${kb('thr', 1)} to climb.`, tip: () => touchSticksOn() ? `If the drone stays on the pad, lift both thumbs briefly before pushing the ${sn('thr')} up.` : `If the drone stays on the pad, release all keys for a moment, then hold ${kb('thr', 1)}.`, hint: () => [hint('thr', 1)], check: () => D.airborne && D.agl > 0.6 },
      { title: 'Set your hover height', alt: 3, text: () => `Climb to about ${Math.round(U.d(3))} ${U.ud()}. Release the throttle just before you reach it.`, tip: () => `Tap ${kb('thr',1)} to climb or ${kb('thr',-1)} to descend. Stay between ${Math.round(U.d(2))} and ${Math.round(U.d(4))} ${U.ud()} for one second.`, check: () => hold('alt', relH() >= 2 && relH() <= 4 && Math.abs(D.vel.y) < 0.4, 1), prog: () => heightGoal(2, 4) },
      { title: 'Hover for 5 seconds', text: () => `Release the controls inside the blue zone. GPS helps the drone hold its position.`, tip: () => `The timer starts over if you leave the zone. Move back over the pad and settle at ${Math.round(U.d(3))} ${U.ud()}.`, check: () => hold('hov', inZone(0), 5), prog: () => `${(L.st.hov || 0).toFixed(1)} / 5.0 s` },
      { title: 'Touch down', text: () => `Hold ${kb("thr",-1)} until the drone lands. Keep holding to stop the motors.`, tip: () => `Line up with the H before descending. The drone slows down as it approaches the pad.`, hint: () => [hint('thr', -1)], check: () => !D.airborne },
      { title: 'Stop the motors', text: () => `After landing, hold ${kb('thr',-1)} fully down for 1.5 seconds.`, tip: () => touchSticksOn() ? `Pull the ${sn('thr')} all the way down until the motors stop.` : `Release <kbd>Shift</kbd> if you’re using it. Keep holding ${kb('thr',-1)} until the motors stop.`, hint: () => [hint('thr', -1)], check: () => { L.bar = D.stopProg; return !D.motors; } }
    ]
  },
  {
    id: 'yaw', title: 'Climb and turn in place', sum: 'Climb to 10 m, turn a full circle in each direction and land on the home pad.', view: 'chase',
    setup() { resetDrone(); },
    steps: [
      TAKEOFF,
      { title: 'Hold your height for 3 s', alt: 10, text: () => `Climb with ${kb('thr',1)} and stay between ${Math.round(U.d(9))} and ${Math.round(U.d(11))} ${U.ud()}.`, tip: () => `Ease off as you approach ${Math.round(U.d(10))} ${U.ud()}. Make small corrections with ${kb('thr',1)} or ${kb('thr',-1)}.`, check: () => hold('a', relH() > 9 && relH() < 11, 3), prog: () => heightGoal(9, 11) },
      { title: 'Turn 360° to the right', text: () => `Hold ${kb('yaw',1)} to turn clockwise in place.`, tip: () => `Release ${kb('yaw',1)} when the next step appears.`, enter() { L.st.yacc = 0; }, hint: () => [hint('yaw', 1)], check: () => (L.st.yacc += D.yawStep) >= 2 * Math.PI - 0.1, prog: () => `${Math.max(0, L.st.yacc / DEG).toFixed(0)}° / 360°` },
      { title: 'Turn 360° to the left', text: () => `Hold ${kb('yaw',-1)} to turn anticlockwise in place.`, tip: () => `Leave the other controls centred so only the nose turns.`, enter() { L.st.yacc = 0; }, hint: () => [hint('yaw', -1)], check: () => (L.st.yacc -= D.yawStep) >= 2 * Math.PI - 0.1, prog: () => `${Math.max(0, L.st.yacc / DEG).toFixed(0)}° / 360°` },
      { title: 'Descend and hover for 2 s', alt: 3, text: () => `Descend with ${kb('thr',-1)}. Stay between ${U.d(2.5).toFixed(1)} and ${U.d(3.5).toFixed(1)} ${U.ud()}.`, tip: () => `Release ${kb('thr',-1)} as you approach ${Math.round(U.d(3))} ${U.ud()}. Tap ${kb('thr',1)} if you go too low.`, check: () => hold('b', relH() > 2.5 && relH() < 3.5, 2), prog: () => heightGoal(2.5, 3.5) },
      LAND_PAD(1.5)
    ]
  },
  {
    id: 'box1', title: 'Fly forward, backward, and sideways', sum: 'Fly through five rings without turning the nose away from north.', view: 'chase',
    setup() { resetDrone(); setCourse([{ type: 'ring', x: 0, y: 4, z: -22, yaw: 0 }, { type: 'ring', x: -16, y: 4, z: -22, yaw: -Math.PI / 2 }, { type: 'ring', x: 16, y: 4, z: -22, yaw: Math.PI / 2 }, { type: 'ring', x: 16, y: 4, z: -4, yaw: Math.PI }, { type: 'ring', x: 0, y: 4, z: -4, yaw: -Math.PI / 2 }]); },
    always() { if (D.airborne && Math.abs(wrapPi(D.yaw)) > 25 * DEG) L.warn = 'Turn the nose back to north'; },
    steps: [
      TAKEOFF,
      ringStep(1, 'Ring 1 · fly forwards', () => `Climb to ${Math.round(U.d(4))} ${U.ud()}, then fly forwards. Keep the nose pointing north.`, () => `Use ${kb("pit",1)} to fly straight. Release before the ring to slow down.`),
      ringStep(2, 'Ring 2 · slide left', () => `Release to brake, then slide across with ${kb("rol",-1)}.`, () => `Keep the nose pointing north. If you overshoot ring 1, back up with ${kb('pit',-1)} to line up with ring 2.`),
      ringStep(3, 'Ring 3 · slide right', () => `Cross back to the right with ${kb("rol",1)}. Keep the same height.`, () => `Pass the first ring and continue to the right.`),
      ringStep(4, 'Ring 4 · fly backwards', () => `Bring the drone back with ${kb("pit",-1)}. Leave the nose facing north.`, () => `Use small sideways corrections if you drift off the line.`),
      ringStep(5, 'Ring 5 · slide left', () => `Slide left with ${kb('rol',-1)} to reach the last ring.`, () => `Keep the same height. Release ${kb('rol',-1)} as you approach ring 5.`),
      LAND_PAD(1.5)
    ]
  },
  {
    id: 'box2', title: 'Fly a square without turning', sum: 'Watch from the ground and fly a square with the tail facing you.', view: 'pilot',
    setup() { resetDrone(); setCourse(square.concat([square[0]]).map(([x, z], i) => ({ type: 'zone', x, z, y: 5, r: 2.2, hy: 1.6, label: 'ABCDA'[i] }))); },
    always() { if (D.airborne && Math.abs(wrapPi(D.yaw)) > 25 * DEG) L.warn = 'Turn the nose back to north'; },
    steps: [
      TAKEOFF,
      { title: 'Start at A', text: () => `You are watching from the ground. Climb to ${Math.round(U.d(5))} ${U.ud()}, then fly forwards and left to A.`, tip: () => `Keep the orange nose on the heading dial pointing up. Select the dial to see the map.`, check: () => COURSE.next >= 1 },
      { title: 'Fly forwards to B', text: () => `Use ${kb('pit', 1)} to reach B without turning.`, tip: () => `Stay about ${Math.round(U.d(5))} ${U.ud()} high and aim for the blue zone above cone B.`, check: () => COURSE.next >= 2 },
      { title: 'Slide right to C', text: () => `Hold ${kb('rol', 1)} to slide from B to C.`, tip: () => `Keep the tail towards you. Release ${kb('rol', 1)} as you approach C.`, check: () => COURSE.next >= 3 },
      { title: 'Fly backwards to D', text: () => `Use ${kb('pit', -1)} to fly back towards you.`, tip: () => `Keep the same height and aim for the blue zone above cone D.`, check: () => COURSE.next >= 4 },
      { title: 'Return to A', text: () => `Slide left with ${kb('rol', -1)} to finish the square.`, tip: () => `Stop above cone A before heading back to the pad.`, check: () => COURSE.next >= 5 },
      LAND_PAD(1.5)
    ]
  },
  {
    id: 'box3', title: 'Fly a square nose first', sum: 'Turn to face each corner of the square before flying forwards to it.', view: 'chase',
    setup() { resetDrone(); setCourse(square.concat([square[0]]).map(([x, z], i) => ({ type: 'zone', x, z, y: 6, r: 2.4, hy: 1.8, label: 'ABCDA'[i] }))); L.st.al = 0; L.st.mv = 0; },
    always() { if (D.airborne && hs() > 1.5) { L.st.mv += L.dt; const va = Math.atan2(D.vel.x, -D.vel.z); if (Math.abs(wrapPi(va - D.yaw)) < 30 * DEG) L.st.al += L.dt; } },
    steps: [
      TAKEOFF,
      { title: 'Face corner A', text: () => `Climb to ${Math.round(U.d(6))} ${U.ud()}. Turn left with ${kb('yaw',-1)} until A is ahead, then fly forwards.`, tip: () => touchSticksOn() ? 'Move the stick partway for a slower turn. Release before flying forwards.' : 'Hold <kbd>Shift</kbd> as you turn for a smaller correction. Release before flying forwards.', check: () => COURSE.next >= 1 },
      { title: 'Turn towards B', text: () => `Stop at A, turn right with ${kb('yaw',1)}, then fly forwards to B with ${kb('pit', 1)}.`, tip: () => `Line up with B before moving forwards. Keep your height near ${Math.round(U.d(6))} ${U.ud()}.`, check: () => COURSE.next >= 2 },
      { title: 'Turn towards C', text: () => `Turn right to face C, then fly forwards.`, tip: () => `At B, turn about 90° with ${kb('yaw',1)}. When C is ahead, hold ${kb('pit',1)}.`, check: () => COURSE.next >= 3 },
      { title: 'Turn towards D', text: () => `Turn right to face D, then fly forwards.`, tip: () => `Stop at C before turning with ${kb('yaw',1)}. Use ${kb('pit',1)} to fly towards D.`, check: () => COURSE.next >= 4 },
      { title: 'Return to A', text: () => `Turn right once more and fly to A to finish the square.`, tip: () => `Line up with A using ${kb('yaw',1)}, then hold ${kb('pit',1)} until you enter the zone.`, check: () => COURSE.next >= 5 },
      LAND_PAD(1.5)
    ],
    prog: () => `Nose first ${L.st.mv > 1 ? Math.round(L.st.al / L.st.mv * 100) : 0}%`
  },
  {
    id: 'nosein', title: 'Fly with the nose toward you', sum: 'Practise steering from the ground when the drone faces you and left and right look reversed.', view: 'pilot',
    setup() { resetDrone({ x: 0, z: -14, alt: 4, yaw: Math.PI }); setCourse([{ type: 'zone', x: -9, z: -14, y: 4, r: 1.8, hy: 1.4, label: 'L' }, { type: 'zone', x: 9, z: -14, y: 4, r: 1.8, hy: 1.4, label: 'R' }, { type: 'zone', x: 0, z: -5, y: 4, r: 1.8, hy: 1.4, label: '1' }, { type: 'zone', x: 0, z: -22, y: 4, r: 1.8, hy: 1.4, label: '2' }]); },
    steps: [
      { title: 'Marker L on your left', text: () => `The drone faces you, so its right is your left. Slide right with ${kb('rol',1)} to reach L.`, tip: () => `Use short pushes. The orange nose on the heading dial should point down.`, check: () => COURSE.next >= 1 },
      { title: 'Marker R on your right', text: () => `Slow down, then slide left with ${kb('rol', -1)} to reach R on your right.`, tip: () => `Watch the drone from the ground. Its left is your right.`, check: () => COURSE.next >= 2 },
      { title: 'Move closer to marker 1', text: () => `Slide back to the centre with ${kb('rol', 1)}, then fly forwards with ${kb('pit', 1)} to reach marker 1.`, tip: () => `Line up with marker 1 first. When the nose faces you, flying forwards brings the drone closer.`, check: () => COURSE.next >= 3 },
      { title: 'Back away to marker 2', text: () => `Fly backwards with ${kb('pit', -1)} to move away from you. Stop inside zone 2.`, tip: () => `Ease off before reaching the marker. You’ll need to hover here next.`, check: () => COURSE.next >= 4 },
      {
        title: 'Hover at 2 for 5 seconds', face: pilotBearing,
        text: () => `Stay inside the blue zone with the nose facing you. Release the controls to hover.`,
        tip: () => `If you drift past marker 2, move back inside the zone. Turn until the nose points towards you.`,
        // Keep an actual target for the hover. Keeping the point where we first
        // entered it would strand anyone who coasted through the far side.
        enter() { setCourse([{ ...COURSE.items[3].def, r: 3, manual: true }]); },
        check() {
          const inside = inZone(0), facing = Math.abs(wrapPi(pilotBearing() - D.yaw)) < 25 * DEG;
          if (!inside) L.warn = 'Move back inside 2';
          else if (!facing) L.warn = 'Turn to face the pilot';
          return hold('ni', D.airborne && inside && facing, 5);
        },
        prog: () => `${(L.st.ni || 0).toFixed(1)} / 5 s`
      },
      { title: 'Land in place', down: true, enter() { setCourse([]); }, text: () => `Hold ${kb('thr',-1)} to land at marker 2.`, tip: () => `Wait until the drone stops moving sideways before you descend.`, check: () => !D.airborne }
    ]
  },
  {
    id: 'orbit', title: 'Orbit the water tower', sum: 'Slide and turn at the same time to keep the tower in view for a full orbit.', view: 'chase',
    setup() { resetDrone(); setCourse([{ type: 'zone', x: TOWER.x, z: TOWER.z + 18, y: ORBIT_HEIGHT, r: 3, hy: 1.5, label: 'S' }]); },
    steps: [
      TAKEOFF,
      { title: 'Start at marker S', text: () => `Climb to ${Math.round(U.d(ORBIT_HEIGHT))} ${U.ud()} to clear the trees, then fly to S.`, tip: () => `Look ahead and to the right of the pad. Stop at S before turning towards the tower.`, check: () => COURSE.next >= 1 },
      { title: 'Face the water tower', text: () => `Turn with ${kb('yaw', -1)} or ${kb('yaw', 1)} until the tower is straight ahead.`, tip: () => `Stay near ${Math.round(U.d(ORBIT_HEIGHT))} ${U.ud()} and hold the nose towards the tower for a moment.`, hint: () => { if (belowOrbit()) return [hint('thr', 1)]; const turn = turnTo(TOWER.x, TOWER.z); return Math.abs(turn) > 11 * DEG ? [hint('yaw', Math.sign(turn))] : []; }, check: () => { const a = Math.atan2(TOWER.x - D.pos.x, -(TOWER.z - D.pos.z)); return hold('f', !belowOrbit() && Math.abs(wrapPi(a - D.yaw)) < 15 * DEG, 0.6); } },
      {
        title: 'Fly a full orbit', text: () => `Stay ${Math.round(U.d(10))}–${Math.round(U.d(28))} ${U.ud()} away. Slide right ${kb('rol',1)} and turn left ${kb('yaw',-1)} to keep facing the tower.`, tip: () => `Try Cine mode for slower turns. Ease off between short sideways movements so you can keep the tower in view.`,
        enter() { L.st.oa = 0; L.st.pa = null; },
        hint: orbitHint, say: () => ['Ease off', 'Let the drone coast'],
        check: () => {
          const dx = D.pos.x - TOWER.x, dz = D.pos.z - TOWER.z, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
          const face = Math.atan2(TOWER.x - D.pos.x, -(TOWER.z - D.pos.z)), ok = !belowOrbit() && r > 10 && r < 28 && Math.abs(wrapPi(face - D.yaw)) < 35 * DEG;
          if (L.st.pa != null && ok) L.st.oa += wrapPi(a - L.st.pa);
          L.st.pa = a; L.warn = ok ? '' : belowOrbit() ? 'Climb above the trees' : r <= 10 ? 'Too close' : r >= 28 ? 'Too far out' : 'Face the tower';
          return Math.abs(L.st.oa) >= 2 * Math.PI;
        }, prog: () => `${Math.round(Math.abs(L.st.oa) / DEG)}° / 360° · ${Math.round(U.d(padDist(TOWER.x, TOWER.z)))} ${U.ud()} away`
      },
      LAND_PAD(2)
    ]
  },
  {
    id: 'eight', title: 'Fly a figure eight', sum: 'Fly nose first through seven rings to link two loops.', view: 'chase',
    setup() {
      const pts = []; for (const k of [1, 2, 3, 4, 5, 6, 7]) { const t = k * Math.PI / 4; const x = 16 * Math.sin(t), z = -36 + 10 * Math.sin(2 * t); const dx = 16 * Math.cos(t), dz = 20 * Math.cos(2 * t); pts.push({ type: 'ring', x, y: 5, z, yaw: Math.atan2(dx, -dz), r: 2.4 }); }
      resetDrone(); setCourse(pts);
    },
    steps: [
      TAKEOFF,
      { title: 'Fly through all 7 rings', text: () => `Climb to ${Math.round(U.d(5))} ${U.ud()}. Follow the blue rings in order. Face each ring before flying towards it.`, tip: () => touchSticksOn() ? 'Release before each turn. Try Cine for more time to line up.' : 'Release before each turn. Hold <kbd>Shift</kbd> for small corrections.', check: () => COURSE.next >= 7, prog: ringProgress },
      LAND_PAD(1.5)
    ]
  },
  {
    id: 'roof', title: 'Land on a rooftop', sum: 'Land on the clubhouse roof, take off again and return to the home pad.', view: 'chase',
    setup() { resetDrone(); setCourse([{ type: 'pad', x: ROOF.x, z: ROOF.z, r: 1.2, label: 'H' }]); },
    steps: [
      TAKEOFF,
      { title: 'Climb above the roof', alt: 14, text: () => `Climb above ${Math.round(U.d(12))} ${U.ud()} before flying towards the clubhouse.`, tip: () => `Hold ${kb('thr', 1)} until you reach about ${Math.round(U.d(14))} ${U.ud()}. The clubhouse is ahead and to the left.`, check: () => relH() > 12, prog: () => heightGoal(12) },
      { title: 'Land on the roof', text: () => `Hover over the rooftop H. Hold ${kb("thr",-1)} to land.`, tip: () => touchSticksOn() ? "Choose Drone camera, then drag the picture down to check the pad is directly below you." : "Press <kbd>C</kbd> to select Drone camera. With the camera level, tap <kbd>F</kbd> to look straight down.", check: () => !D.airborne && padDist(ROOF.x, ROOF.z) < 1.2 && D.pos.y > ROOF.top - 0.5, prog: () => `${U.d(padDist(ROOF.x, ROOF.z)).toFixed(1)} ${U.ud()} from the rooftop pad` },
      { title: 'Lift off from the roof', lift: true, alt: 13, text: () => `Hold <kbd>T</kbd> for one second. Once airborne, climb clear of the roof with ${kb('thr', 1)}.`, tip: () => `If the motors are still running, climb straight away with ${kb('thr', 1)}. Aim for ${Math.round(U.d(13))} ${U.ud()}.`, check: () => D.airborne && D.agl > 1.5 },
      LAND_PAD(1.0)
    ]
  },
  {
    id: 'atti', title: 'Fly without GPS in ATTI mode', sum: 'Counter the wind by hand, hold position in a marked zone, then fly upwind and land.', view: 'chase', wind: 7, gps: false, noAvoid: true,
    setup() { resetDrone({ gps: false }); setCourse([{ type: 'zone', x: 0, z: -8, y: 5, r: 3, hy: 2, label: '1', manual: true }, { type: 'zone', x: -23.6, z: -16.2, y: 5, r: 2.6, hy: 2, label: '2' }]); },
    steps: [
      { title: 'Take off without GPS', lift: true, text: () => `Hold <kbd>T</kbd> for one second. Without GPS, the drone drifts back and to the right when you let go.`, tip: () => `Steer gently left ${kb('rol',-1)} and forwards ${kb('pit',1)} to counter the wind.`, check: () => D.airborne && !D.auto && D.agl > 0.8 },
      { title: 'Stay inside zone 1', text: () => `Climb to ${Math.round(U.d(5))} ${U.ud()} and fly into the blue zone. Spend a total of 15 seconds inside.`, tip: () => `The timer pauses outside the zone. Keep the nose pointing north and steer left ${kb('rol',-1)} and forwards ${kb('pit',1)}.`, check: () => accum('z', inZone(0), 15) >= 15, prog: () => `${(L.st.z || 0).toFixed(1)} / 15 s in zone` },
      { title: 'Fly upwind to zone 2', text: () => `Stay at ${Math.round(U.d(5))} ${U.ud()} and fly into the wind.`, tip: () => `The drone keeps moving when you let go. Steer briefly in the opposite direction to slow down.`, enter() { targetReached(COURSE.items[0]); }, check: () => COURSE.next >= 2 },
      { title: 'Land without GPS', land: true, text: () => `Land within ${U.d(2).toFixed(1)} ${U.ud()} of the H. Slow the drift first, then keep correcting as you descend.`, tip: () => `Steer against the drift to slow down. Descend with ${kb('thr',-1)} when you’re over the pad.`, check: () => !D.airborne && padDist() < 2, prog: () => `${U.d(padDist()).toFixed(1)} ${U.ud()} from the pad` }
    ]
  },
  {
    id: 'rth', title: 'Return to Home (RTH)', sum: 'Start an automatic return, cancel it in flight, then restart it and watch the drone land.', view: 'chase', rthAlt: 40,
    setup() { resetDrone(); setCourse([{ type: 'zone', x: 40, z: -76, y: 25, r: 5, hy: 5, label: 'F' }]); },
    steps: [
      TAKEOFF,
      { title: 'Fly to marker F', text: () => `Climb to ${Math.round(U.d(25))} ${U.ud()} and fly to F. Release the controls to slow down.`, tip: () => `Look ahead and to the right of the home pad. Aim for the blue zone marked F.`, check: () => COURSE.next >= 1 },
      { title: 'Start Return to Home', returnHome: true, text: () => `Hold <kbd>H</kbd> for one second. The drone will turn towards home.`, tip: () => `Keep holding until the circle fills.`, say: () => ['Start the return', 'Hold <kbd>H</kbd> for one second'], hl: ['rcRth'], check: () => D.auto?.type === 'rth' },
      { title: 'Watch the return', text: () => `Wait until the drone finishes climbing and starts flying home.`, tip: () => `The target height is ${Math.round(U.d(L.cur.rthAlt))} ${U.ud()} unless your altitude limit is lower.`, check: () => D.auto?.type === 'rth' && D.auto.phase === 'fly' },
      { title: 'Cancel the return and hover', cancelReturn: true, enter() { L.st.paused = false; }, text: () => touchSticksOn() ? `Tap <b>Cancel</b> on the left to stop the return and hover.` : `Press <kbd>Space</kbd> once to cancel the return and hover.`, tip: () => touchSticksOn() ? `Look for the pause symbol. Its label changes to Cancel during automatic flight.` : `Press <kbd>Space</kbd> or click <b>Cancel</b> on the left.`, hl: ['rcRth'], check: () => !D.auto && L.st.paused },
      { title: 'Restart RTH and land', returnHome: true, text: () => `Hold <kbd>H</kbd> again for one second. Let the drone fly home and land.`, tip: () => `Leave the controls centred until the drone lands on the orange pad and the motors stop.`, enter() { L.st.autoEnded = null; }, say: returnCue, check: () => L.st.autoEnded === 'rth' && !D.airborne && !D.motors && padDist() < 2.5 }
    ]
  },
  {
    id: 'cine', title: 'Photograph the village church', sum: 'Use Cine mode to frame the church in the drone camera and take a photo.', view: 'chase',
    setup() { resetDrone(); setCourse([]); L.st.photo = false; },
    onPhoto() {
      if (L.cur.steps[L.step].hint !== frameHint) return;
      const status = churchFrame();
      if (VIEW.mode !== 'fpv') toast('Switch to Drone camera to frame the church', 'warn');
      else if (status === 'ready') { L.st.photo = true; toast('Church in frame', 'ok'); }
      else toast(status === 'range' ? `Stay ${Math.round(U.d(40))}–${Math.round(U.d(260))} ${U.ud()} from the church` : 'Line up the blue diamond with the crosshair', 'warn');
    },
    steps: [
      { title: 'Switch to Cine mode', control: 'modeBadge', text: () => touchSticksOn() ? "Cine slows the drone for smoother turns and camera movements." : "Press <kbd>1</kbd> to select Cine for slower flight and smoother turns.", tip: () => touchSticksOn() ? "Tap the current mode, then choose Cine (C)." : "You can also choose Cine at the top.", hl: ['rcMode'], check: () => D.mode === 'C' },
      TAKEOFF,
      { title: 'Switch to Drone camera', control: 'btnView', text: () => touchSticksOn() ? 'Switch from Chase view to see through the drone’s lens.' : 'Choose <b>Drone camera</b> or press <kbd>C</kbd> to see through the drone’s lens.', tip: () => 'Look for <b>Drone camera</b> in the view menu at the top.', say: () => ['Use Drone camera', touchSticksOn() ? 'Tap Views' : 'Press <kbd>C</kbd> to cycle views'], check: () => VIEW.mode === 'fpv' },
      { title: 'Climb above the field', alt: 20, text: () => `Climb with ${kb('thr', 1)} to a height between ${Math.round(U.d(15))} and ${Math.round(U.d(35))} ${U.ud()}.`, tip: () => `Aim for ${Math.round(U.d(20))} ${U.ud()}. Cine mode limits the climb to ${U.s(1).toFixed(1)} ${U.us()}.`, check: () => relH() > 15 && relH() < 35, prog: () => heightGoal(15, 35) },
      { title: 'Frame and shoot',
        text: () => `Turn left with ${kb('yaw',-1)} towards the church. Line up the blue diamond with the crosshair, then take the photo.`,
        tip: () => touchSticksOn() ? 'Start at 1× zoom. Drag the picture up or down to tilt, then tap the white shutter button.' : 'Start at 1× zoom. Tilt with <kbd>Q</kbd> or <kbd>E</kbd>, zoom with <kbd>Z</kbd> and take the photo with <kbd>P</kbd>.',
        hl: ['rcShutter', 'rcDial'], hint: frameHint, say: frameCue, check: () => L.st.photo },
      LAND_PAD(2)
    ]
  }
];

LESSONS.push(
  {
    id: 'street', title: 'Fly along a city street', sum: 'Fly through four rings, pass under one cable and over the next, and keep clear of pedestrians.', view: 'chase', place: 'city',
    setup() { resetDrone(); setCourse([{ type: 'ring', x: 0, y: 6.5, z: -56, yaw: 0, r: 2.4 }, { type: 'ring', x: 0, y: 5.4, z: -86, yaw: 0, r: 2.1 }, { type: 'ring', x: 0, y: 13, z: -122, yaw: 0, r: 2.6 }, { type: 'ring', x: 0, y: 20, z: -168, yaw: 0, r: 2.8 }]); },
    steps: [
      TAKEOFF,
      ringStep(1, 'Line up with the avenue', () => `Climb to ${U.d(6.5).toFixed(1)} ${U.ud()} and fly forwards with ${kb('pit',1)} through ring 1.`, () => `Stay over the middle of the road. Watch for people on the pavements and at crossings.`),
      ringStep(2, 'Pass under the first cable', () => `Descend to ${U.d(5.4).toFixed(1)} ${U.ud()} before the first string of lights. Fly under it and stop at ring 2.`, () => `The sensors cannot detect these cables. Match the height of ring 2 before flying forwards.`),
      ringStep(3, 'Climb over the second cable', () => `Climb to ${Math.round(U.d(13))} ${U.ud()} before flying on through ring 3.`, () => `Stop at ring 2 and climb straight up. Wait until you’re above the lights before moving forwards.`),
      ringStep(4, 'Fly through ring 4', () => `Climb to ${Math.round(U.d(20))} ${U.ud()} and fly through the last ring.`, () => `Use ${kb('thr',1)} to climb as you fly forwards with ${kb('pit',1)}. Release both controls to slow down.`),
      { title: 'Bring it home', returnHome: true, say: returnCue, text: () => `Hold <kbd>H</kbd> for one second to fly home automatically, or land on the orange pad yourself.`, tip: () => `If you fly back manually, stay above the cables and check for people before descending.`, land: true, check: () => !D.airborne && padDist() < 2.5, prog: () => `${U.d(padDist()).toFixed(0)} ${U.ud()} from the pad` }
    ]
  },
  {
    id: 'follow', title: 'Follow a moving car', sum: 'Match the marked car’s speed and keep a steady distance as it moves through traffic.', view: 'chase', place: 'city',
    setup() { resetDrone(); setCourse([]); L.st.car = CITY.startFollow(); },
    always() {
      if (L.step !== 2) return;
      let c = L.st.car;
      if (!c || c.z < CITY.end + 14 || Math.abs(c.x) > 9) {
        // Only follow northbound traffic. A car crossing at an intersection
        // can momentarily have the same x coordinate as one on the avenue.
        const cars = CITY.cars.filter(k => k.kind !== 1 && k.x > 4 && k.x < 9 && k.z < -54 && k.z > -320 && Math.cos(k.yaw) > .95);
        c = cars.sort((a, b) => Math.abs(a.z - D.pos.z + 16) - Math.abs(b.z - D.pos.z + 16))[0];
        if (!c) {
          if (COURSE.items.length) setCourse([]);
          L.st.car = null; L.st.good = false; L.st.gap = null;
          L.warn = 'Wait for a car';
          return;
        }
        if (L.st.tracked) toast('New car marked. Your time carries over.');
        L.st.car = c;
      }
      L.st.tracked = true;
      if (!COURSE.items.length) setCourse([{ type: 'car', x: c.x, y: 14.5, z: c.z, manual: true }]);
      const it = COURSE.items[0];
      it.def.x = c.x - 2; it.def.z = c.z + 16; it.obj.position.set(c.x, 0, c.z);
      const gap = L.st.gap = Math.hypot(c.x - D.pos.x, c.z - D.pos.z);
      L.st.good = gap >= 8 && gap <= 25 && D.pos.y > 11.8 && D.pos.z > c.z;
      L.warn = D.pos.y <= 11.8 ? 'Climb above the cables' : D.pos.z <= c.z ? 'Car behind you' :
        gap < 8 ? 'Too close to the car' : gap > 25 ? 'Close the gap' : c.v < .4 ? 'The car has stopped' : '';
    },
    steps: [
      TAKEOFF,
      { title: 'Climb above the cables', alt: 14.5, text: () => `Climb to about ${Math.round(U.d(14))} ${U.ud()} before flying down the street. Watch for the strings of lights.`, tip: () => `Hold ${kb('thr', 1)} to climb. Release it between ${Math.round(U.d(13))} and ${Math.round(U.d(18))} ${U.ud()} and look for the marked car.`, check: () => relH() > 12.5 && relH() < 22, prog: () => heightGoal(13, 18) },
      { title: 'Follow for 20 seconds',
        text: () => `Stay above the cables. The timer runs while you’re ${Math.round(U.d(8))}–${Math.round(U.d(25))} ${U.ud()} behind the marked car.`,
        tip: () => `Catch up with ${kb('pit', 1)}. Ease off as the car slows. If it stops at a red light, let it pull away before following.`,
        check: () => accum('f', L.st.good, 20) >= 20,
        prog: () => `${(L.st.f || 0).toFixed(1)} / 20 s${L.st.gap == null ? '' : ` · ${Math.round(U.d(L.st.gap))} ${U.ud()} gap`}` },
      { title: 'Bring it home', returnHome: true, say: returnCue, enter() { L.st.car = null; setCourse([]); }, text: () => `Hold <kbd>H</kbd> for one second to fly home automatically, or land on the orange pad yourself.`, tip: () => `If you fly back manually, stay above the cables and check for people before descending.`, land: true, check: () => !D.airborne && padDist() < 2.5, prog: () => `${U.d(padDist()).toFixed(0)} ${U.ud()} from the pad` }
    ]
  },
  {
    id: 'inspect', title: 'Inspect a building', sum: 'Fly above the lamps and trees, then photograph the same brick wall from three heights.', view: 'chase', place: 'city',
    setup() { resetDrone(); setCourse([{ ...WALL_ZONE, y: WALL_CROSSING, label: 'A' }]); },
    onPhoto() {
      const it = COURSE.items[COURSE.next];
      if (!it || L.cur.steps[L.step].photo !== COURSE.next) return;
      const why = wallFrame();
      if (why) return toast(why, 'warn');
      targetReached(it);
    },
    steps: [
      TAKEOFF,
      { title: 'Cross above the lamps',
        text: () => `Climb to ${Math.round(U.d(WALL_CROSSING))} ${U.ud()} before flying to the right. Stop at A, above the first photo spot.`,
        tip: () => 'Release the controls to brake at A. If you’re in Chase view, the trainer switches to Drone camera so you can frame the wall.',
        check: () => inZone(0) && hs() < 1,
        prog: () => heightGoal(WALL_CROSSING) },
      ...[0, 1, 2].map(i => ({
        title: ['First photo', 'Second photo', 'Third photo'][i], photo: i, face: Math.PI / 2,
        enter() {
          if (i !== 0) return;
          setCourse([7, 14, 21].map((y, j) => ({ ...WALL_ZONE, y, label: String(j + 1), photo: true })));
          // Use the lens for the three shots. Preserve a view the pilot
          // selected themselves, and return to Chase for the trip home.
          if (VIEW.mode === 'chase') { L.st.lens = true; setView('fpv'); }
        },
        text: () => i ? `Climb straight up to the zone at ${Math.round(U.d(7 * (i + 1)))} ${U.ud()}. Keep facing the wall for photo ${i + 1}.` : `Turn right to face the wall, then descend to ${Math.round(U.d(7))} ${U.ud()}. ${touchSticksOn() ? 'Tap the shutter' : 'Press <kbd>P</kbd>'} to take the photo.`,
        tip: () => i ? 'Keep the drone over the same spot. Let it settle at the new height before taking the photo.' : 'Keep the camera level and the wall straight ahead. Let the drone stop moving before taking the shot.',
        hl: ['rcShutter'], say: wallCue, check: () => COURSE.next > i, prog: () => `Photo ${i + 1}/3 · ${inZone(i) ? 'In position' : heightGoal(7 * (i + 1))}`
      })),
      { ...LAND_PAD(2), enter() { if (L.st.lens && VIEW.mode === 'fpv') setView('chase'); } }
    ]
  }
);

/* ---------- Interactive First-Flight Visual Coach & Contextual Nudges ---------- */
const COACH = { active: false, step: 0, hoverT: 0, cue: '' };
const NUDGE = { key: '', dismissed: '', t: 0 };
function showNudge(key, html, actLabel, actFn) {
  if (NUDGE.dismissed === key && NUDGE.t > 0) return;
  NUDGE.key = key; NUDGE.t = 8;
  $('#nudgeMsg').innerHTML = html;
  const b = $('#nudgeAct');
  if (actLabel && actFn) { b.textContent = actLabel; b.hidden = false; b.onclick = () => { initAudio(); actFn(); hideNudge(); }; }
  else { b.hidden = true; b.onclick = null; }
  $('#nudge').hidden = false;
}
function hideNudge(dismiss) {
  if (dismiss && NUDGE.key) NUDGE.dismissed = NUDGE.key;
  NUDGE.key = '';
  $('#nudge').hidden = true;
}
$('#nudgeClose').addEventListener('click', () => hideNudge(true));

function updateNudge(dt) {
  if (NUDGE.t > 0) {
    NUDGE.t -= dt;
    if (NUDGE.t <= 0 && NUDGE.key) { hideNudge(); NUDGE.dismissed = ''; }
  }
  if (APP.paused || !APP.started || D.crashed) { if (!$('#nudge').hidden) hideNudge(); return; }
  if (D.motors && !D.airborne && D.needCenter) {
    showNudge('needCenter', touchSticksOn() ? `Release both sticks, then use ${kb('thr', 1)} to climb.` : `Release all keys, then hold ${kb('thr', 1)} to climb.`);
    return;
  }
  if (NUDGE.key === 'needCenter') hideNudge();
  const needsLift = L.cur && needsRelaunch(L.cur.steps[L.step]) && !S.hints;
  if ((!L.cur || needsLift) && !COACH.active && !D.motors && !D.locked && !D.auto) {
    const trying = Math.hypot(STK.lx, STK.ly, STK.rx, STK.ry) > 0.22;
    if ((needsLift || trying) && NUDGE.key !== 'motorsOff') {
      showNudge('motorsOff',
        touchSticksOn() ? '<b>The motors are off.</b> Hold the <b>Take off</b> button for one second.'
          : `<b>The motors are off.</b> Hold <kbd>T</kbd> for one second to take off.`,
        'Take off', () => startAuto('takeoff'));
    }
  } else if (NUDGE.key === 'motorsOff') {
    hideNudge();
  }
}

function startCoach() {
  exitLesson(); exitRace();
  hideNudge(); goPlace('valley');
  resetDrone({ mode: 'C' });
  setCourse([]);
  setView('chase', true);
  COACH.active = true; COACH.step = 0; COACH.hoverT = 0;
  APP.rcOverride = false;
  APP.started = true; applyLayout(); closeMenu(); updateCamRail();
  $('#toasts').replaceChildren(); $('#coach').hidden = false;
  renderCoach();
}
function exitCoach() {
  if (!COACH.active) return;
  COACH.active = false;
  APP.rcOverride = null;
  $('#coach').hidden = true;
  applyLayout();
  $('#btnTakeoff').classList.remove('coach-pulse');
  $('#btnRth').classList.remove('coach-pulse');
  if (!L.cur) { setCourse([]); rcHl = []; rcGhost = []; }
}
function renderCoach() {
  if (!COACH.active) return;
  COACH.cue = '';
  const st = COACH.step;
  put($('#coachStepLbl'), `First flight · ${st + 1} of 4`);
  $$('#coachDots i').forEach((d, i) => d.className = i < st ? i === st - 1 ? 'done fresh' : 'done' : i === st ? 'cur' : '');
  updateCoachCue();
}
function updateCoachCue() {
  const st = COACH.step, auto = D.auto?.type, ring = $('#coachRing');
  const pad = GP.connected, touch = touchSticksOn();
  const action = (key, button, gp) => pad ? `<b>${gp}</b>` : touch ? `the <b>${button}</b> button` : `<kbd>${key}</kbd>`;
  const stick = (fn, dir) => {
    if (!touch && !pad) return kb(fn, dir);
    const h = hint(fn, dir), name = h.s === 'L' ? 'left' : 'right';
    return `the <b>${name} stick ${h.y ? dir > 0 ? 'up' : 'down' : dir > 0 ? 'right' : 'left'}</b>`;
  };
  function tell(cue, title, copy, move = null) {
    if (COACH.cue === cue) return;
    COACH.cue = cue;
    rcHl = []; rcGhost = move ? [move] : [];
    const takeoff = cue === 'takeoff' || cue === 'retry';
    $('#btnTakeoff').classList.toggle('coach-pulse', takeoff);
    $('#btnRth').classList.toggle('coach-pulse', cue === 'return');
    if (cue === 'return') rcHl = ['rcRth'];
    ring.hidden = cue !== 'hover';
    put($('#coachTitle'), title); $('#coachDesc').innerHTML = copy;
  }
  if (auto === 'takeoff') return tell('rising','Taking off','Let the drone rise on its own.');
  if (auto === 'land' || auto === 'force' || auto === 'rth') {
    const landing = auto !== 'rth' || D.auto.phase === 'land';
    return tell(landing ? 'landing' : 'returning', landing ? 'Landing' : 'Flying home', 'Let the drone land and stop its motors.');
  }
  if (st === 3) {
    if (D.airborne) return tell('return','Bring it home', `Hold ${action('H', S.hudMode === 'pro' ? 'RTH' : 'Return', 'B')} for one second.`);
    if (D.motors) return tell('stop','Stop the motors', `Hold ${stick('thr',-1)} until the propellers stop.`, hint('thr',-1));
    return;
  }
  if (!D.airborne) return tell(st ? 'retry' : 'takeoff', st ? 'Take off again' : 'Lift off', `Hold ${action('T', 'Take off', 'Start')} for one second.`);
  if (st === 0 || st === 1) {
    tell('hover', 'Hover in place', pad || touch ? 'Release both sticks for 2.5 seconds.' : 'Release the keys for 2.5 seconds.');
    ring.style.setProperty('--p', (COACH.hoverT / 2.5).toFixed(3));
    put($('#coachRingTxt'), `${Math.max(0, 2.5 - COACH.hoverT).toFixed(1)} s`);
    return;
  }
  // Give a single instruction. Predict where the climb will stop, allowing
  // a little reaction time, then guide a turn even if the gate is behind us.
  const target = COURSE.items[COURSE.next]?.def;
  if (!target) return;
  const M = MODES[D.mode], vy = D.vel.y;
  const drift = vy * Math.abs(vy) / (2 * (vy > 0 ? M.top : M.aup)) + vy * .32;
  const dy = target.y - D.pos.y, miss = dy - drift;
  const aiming = COACH.cue === 'up' || COACH.cue === 'down';
  const targetHeight = Math.round(U.d(target.y - D.home.y)) + ' ' + U.ud();
  const up = dy > 0, direction = up ? 1 : -1;
  if (Math.abs(dy) > (aiming ? .36 : 1.05) && miss * direction > .28 && (aiming || miss * direction > .85)) {
    return tell(up ? 'up' : 'down', up ? 'Climb to ' + targetHeight : 'Descend to ' + targetHeight,
      `${pad || touch ? 'Push' : 'Hold'} ${stick('thr', direction)}.`, hint('thr', direction));
  }
  if (Math.abs(vy) > .36 || Math.abs(INP.thr) > .14) return tell('coast', 'Level off', 'Release the controls to hold this height.');
  const dx = target.x - D.pos.x, dz = target.z - D.pos.z;
  const turn = wrapPi(Math.atan2(dx, -dz) - D.yaw), distance = Math.hypot(dx, dz);
  const tolerance = clamp(Math.atan2(1.95, distance), 3 * DEG, 22 * DEG);
  // Allow time to release a turn and settle before asking for forward motion.
  // Near the gate the centre can swing sideways even on a good approach.
  const spinning = Math.abs(D.yawRate);
  const approaching = turn * D.yawRate > 0 && Math.abs(turn) < spinning * .45 + tolerance * .52;
  if ((COACH.cue === 'align' && (spinning > .025 || Math.abs(INP.yaw) > .08)) || (spinning > .04 && approaching)) {
    return tell('align', 'Stop turning', 'Release the controls to face the ring.');
  }
  if (Math.abs(turn) > tolerance && distance > 1.6 && !(distance < 4 && Math.abs(turn) < 1.25 && Math.abs(Math.sin(turn)) * distance < 2)) {
    const d = Math.sign(turn);
    return tell(d > 0 ? 'right' : 'left', 'Turn ' + (d > 0 ? 'right' : 'left') + ' to face the ring', `${pad || touch ? 'Push' : 'Hold'} ${stick('yaw', d)}.`, hint('yaw',d));
  }
  return tell('forward', 'Fly through the ring', `${pad || touch ? 'Push' : 'Hold'} ${stick('pit',1)}.`, hint('pit',1));
}
function completeCoach() {
  exitCoach(); S.coachDone = true; saveS();
  sfx.done(); say('First flight complete');
  APP.paused = true;
  showModal({
    eyebrow: 'First flight complete', title: 'Your first landing',
    body: `<p>You hovered, flew through the ring and landed. In lesson 1, you can try the remote controls with the motors locked.</p>${notKept()}`,
    buttons: [
      { label: 'Start lesson 1', cls: 'primary', fn: () => startLesson('remote') },
      { label: 'Start free flight', fn: () => { resetDrone(); APP.paused = false; toast('Free flight', 'ok'); } },
      { label: 'Menu', fn: trainingMenu }
    ]
  });
}
function updateCoach(dt) {
  if (!COACH.active || D.crashed) return;
  if (COACH.step === 0 && D.airborne && !D.auto && D.agl > .7) {
    COACH.step = 1; COACH.hoverT = 0; sfx.ding(); renderCoach();
  } else if (COACH.step === 1) {
    const handsOff = Math.hypot(STK.lx, STK.ly, STK.rx, STK.ry) < .16;
    if (D.airborne && !D.auto && handsOff && D.vel.length() < 1.4) COACH.hoverT += dt;
    if (COACH.hoverT >= 2.5) {
      COACH.step = 2; sfx.ding();
      const fx = Math.sin(D.yaw), fz = -Math.cos(D.yaw);
      setCourse([{ type: 'ring', through: true, x: D.pos.x + fx * 12, y: clamp(D.pos.y + 1.8, 3, 6), z: D.pos.z + fz * 12, yaw: D.yaw, r: 2.8 }]);
      renderCoach();
    }
  } else if (COACH.step === 2 && COURSE.next >= 1) {
    setCourse([]); COACH.step = 3; sfx.ding(); renderCoach();
  } else if (COACH.step === 3 && !D.airborne && !D.motors && !D.auto) {
    completeCoach(); return;
  }
  updateCoachCue();
}
$('#coachRestart').addEventListener('click', startCoach);
$('#coachExit').addEventListener('click', () => { exitCoach(); toast('Free flight'); });

/* ---------- live stick coach: works out the next useful stick movement and shows it ---------- */
const SAY = { thr: ['Descend', 'Climb'], yaw: ['Turn left', 'Turn right'], pit: ['Fly backwards', 'Fly forwards'], rol: ['Slide left', 'Slide right'] };
// A cue lasts through a manoeuvre. In particular, a small change in bearing
// near the forward threshold must not toggle the thumb between turn and go.
function steerHint(x, y, z, nose, slackH, slackV) {
  const st = L.st, m = MODES[D.mode], dx = x - D.pos.x, dz = z - D.pos.z;
  const speed = hs(), distance = Math.hypot(dx, dz);
  if (y != null) {
    const vy = D.vel.y, brake = vy > 0 ? m.top : m.aup;
    const stop = D.pos.y + vy * (.23 + Math.abs(vy) / (2 * brake));
    const delta = y - stop;
    if (Math.abs(delta) > slackV) {
      if (vy * delta < 0 && Math.abs(vy) > .8 && Math.abs(y - D.pos.y) <= slackV + 1) return [];
      return [hint('thr', Math.sign(delta))];
    }
    if (Math.abs(vy) > 1.2 && Math.abs(y - D.pos.y) > slackV) return [];
  }
  // In GPS mode estimate the full stopping distance, including lean recovery
  // and the pilot's reaction. In ATTI the pilot has to counter the drift.
  const look = D.gps ? .39 + speed / (2 * m.brk) : 1.5;
  const ex = dx - D.vel.x * look, ez = dz - D.vel.z * look;
  if (Math.hypot(ex, ez) < slackH) return [];
  if (D.gps && speed > 1 && ex * D.vel.x + ez * D.vel.z < -speed * .15) return [];
  if (nose && distance > 3) {
    const turn = turnTo(x, z);
    // On a keyboard a single deliberate push can turn through 15°.
    // Settle inside the wider forward cone once the nose is close.
    const turning = Math.abs(turn) > (st.turning ? 10 : 19) * DEG;
    st.turning = turning;
    if (turning) return [hint('yaw', Math.sign(turn))];
    if (Math.abs(D.yawRate) > 20 * DEG || distance < speed * look + slackH) return [];
    return [hint('pit', 1)];
  }
  const f = ex * Math.sin(D.yaw) - ez * Math.cos(D.yaw), r = ex * Math.cos(D.yaw) + ez * Math.sin(D.yaw);
  if (!D.gps) return [Math.abs(f) >= Math.abs(r) ? hint('pit', Math.sign(f)) : hint('rol', Math.sign(r))];
  // Finish a leg before switching axes, especially on diagonal approaches.
  if (!st.axis || Math.abs(st.axis === 'pit' ? f : r) < slackH * .85) st.axis = Math.abs(f) >= Math.abs(r) ? 'pit' : 'rol';
  const delta = st.axis === 'pit' ? f : r;
  const along = st.axis === 'pit' ? D.vel.x * Math.sin(D.yaw) - D.vel.z * Math.cos(D.yaw) : D.vel.x * Math.cos(D.yaw) + D.vel.z * Math.sin(D.yaw);
  if (delta * along < 0 && Math.abs(along) > .9) return [];
  return [hint(st.axis, Math.sign(delta))];
}
// A full sideways input in Normal can outrun a turn of this radius.
// Lead the turn slightly and coast between pushes instead of alternating
// forward and yaw commands while the aircraft runs wide.
function belowOrbit() { return relH() + Math.min(0, D.vel.y) * .5 < ORBIT_FLOOR; }
function orbitHint() {
  if (!D.airborne) return [];
  if (belowOrbit()) return [hint('thr', 1)];
  const st = L.st, dx = D.pos.x - TOWER.x, dz = D.pos.z - TOWER.z;
  const radius = Math.max(.1, Math.hypot(dx, dz)), speed = hs();
  const radial = (dx * D.vel.x + dz * D.vel.z) / radius;
  const predicted = radius + radial * .8;
  const direction = st.oa > .3 ? -1 : 1;
  const bearing = Math.atan2(-dx, dz);
  if (predicted > 24 || predicted < 12) st.adjustRadius = true;
  if (predicted > 16 && predicted < 21) st.adjustRadius = false;
  if (st.adjustRadius) {
    const turn = turnError(bearing);
    if (Math.abs(turn) > 10 * DEG) return [hint('yaw', Math.sign(turn))];
    return [hint('pit', predicted > 21 ? 1 : -1)];
  }
  const lead = clamp(.48 * speed / radius + .04 * (predicted - 18), -.16, .29);
  const turn = turnError(bearing - direction * lead);
  st.orbitTurn = Math.abs(turn) > (st.orbitTurn ? 2 : 12) * DEG;
  if (speed > 7.4) st.coast = true;
  if (speed < 3.8) st.coast = false;
  const moves = [];
  if (!st.coast && Math.abs(turn) < 26 * DEG) moves.push(hint('rol', direction));
  if (st.orbitTurn) moves.push(hint('yaw', Math.sign(turn)));
  return moves;
}
// ATTI has no horizontal braking. Guide the pilot to cancel velocity
// before lowering the throttle, and keep giving corrections during descent.
function driftLanding() {
  const x = D.pos.x, z = D.pos.z, vx = D.vel.x, vz = D.vel.z;
  const radius = padDist(), speed = hs();
  // Aim a little upwind to leave room to drift as the drone settles.
  const ex = -x - .5 - vx * 1.5 - D.acc.x * .17;
  const ez = -z - .2 - vz * 1.5 - D.acc.z * .17;
  const f = ex * Math.sin(D.yaw) - ez * Math.cos(D.yaw), r = ex * Math.cos(D.yaw) + ez * Math.sin(D.yaw);
  const correction = Math.abs(f) >= Math.abs(r) ? hint('pit', Math.sign(f)) : hint('rol', Math.sign(r));
  if (radius < 1.3 && speed < 1.2) L.st.descending = true;
  if (radius > 1.65 || speed > 1.75) L.st.descending = false;
  const adjust = Math.hypot(ex, ez) > .95;
  if (L.st.descending) {
    const down = hint('thr', -1);
    if (adjust && correction.s !== down.s) return [down, correction];
    if (!adjust) return [down];
  }
  return adjust ? [correction] : [];
}
function autoHint(s) {
  if (!D.airborne || D.auto || s.returnHome) return [];
  const it = COURSE.items[COURSE.next], info = COURSE_INFO[L.cur.id], nose = info.nose;
  if (s.down) return [hint('thr', -1)];
  if (!s.land && s.face == null && info.heading != null) {
    const turn = turnError(info.heading);
    if (Math.abs(turn) > 19 * DEG) return [hint('yaw', Math.sign(turn))];
    if (Math.abs(D.yawRate) > 20 * DEG) return [];
  }
  if (s.alt) return steerHint(D.pos.x, D.home.y + s.alt, D.pos.z, false, 99, .42);
  if (s.land) {
    const far = padDist();
    if (!D.gps) return driftLanding();
    // Near the pad, cue one small movement and wait for the brakes.
    // Leaving a direction lit invites a second push across the centre.
    if (far < 4 && hs() > 1.15) L.st.padBraking = true;
    if (hs() < .35 || far > 5) L.st.padBraking = false;
    if (L.st.padBraking) return [];
    // Leave a little room for the final drift before suggesting descent.
    if (far <= PAD_GOAL_CM / 100 - .07 && hs() < .8) return [hint('thr', -1)];
    const clear = far > 8 && info.clear > relH() + 1 ? info.clear : far > 6 && relH() < 2 ? 3 : null;
    return steerHint(0, clear && D.home.y + clear, 0, nose && far > 5, .4, .8);
  }
  if (!it) return [];
  const t = it.def;
  if (s.face != null) {
    const at = Math.hypot(t.x - D.pos.x, t.z - D.pos.z) < t.r * .78;
    const turn = turnError(typeof s.face === 'function' ? s.face() : s.face);
    if (at && Math.abs(turn) > 11 * DEG) return [hint('yaw', Math.sign(turn))];
  }
  if (t.type === 'pad') {
    const far = padDist(t.x, t.z), g = groundAt(t.x, t.z);
    if (far <= .7 && hs() < .8) return [hint('thr', -1)];
    return steerHint(t.x, far > 1.2 && D.pos.y < g + 3 ? g + 5 : null, t.z, false, .4, .8);
  }
  if (t.type === 'car') {
    // Predict where the car will be as we slow down. Aim for a following
    // position, not its roof, and allow the pilot to coast at a good gap.
    const c = L.st.car, lead = c.brake ? 0 : c.v * Math.min(1.3, hs() / 9);
    return steerHint(t.x, t.y, t.z - lead, false, 4, 2);
  }
  return steerHint(t.x, t.y, t.z, nose, t.type === 'ring' ? .7 : t.r * .5, t.type === 'ring' ? .8 : t.hy * .55);
}
const coachSticks = [...document.querySelectorAll('#lSticks svg')].map(e => ({ e, s: e.dataset.s, k: e.querySelector('.k'), t: e.querySelector('.t'), key: '' }));
let currentControl = null;
function highlightControl(id) {
  const next = id ? document.getElementById(id) : null;
  if (next === currentControl) return;
  currentControl?.classList.remove('lesson-target');
  next?.classList.add('lesson-target');
  currentControl = next;
}
function needsRelaunch(step) {
  return !!D.landedAt && !D.airborne && !D.locked && !D.auto && !step.lift && !(L.cur.id === 'hover' && (L.step < 2 || L.step >= 4));
}
function updateStickCoach() {
  const box = $('#lSticks'), step = L.cur.steps[L.step];
  const relaunch = needsRelaunch(step);
  const button = relaunch ? ['Lift off', 'Hold <kbd>T</kbd> for one second', 'btnTakeoff'] :
    rcGhost.length || !D.airborne || D.auto ? null : step.say?.();
  highlightControl(!S.hints ? null : D.auto ? (step.cancelReturn ? 'btnPause' : null) :
    button?.[2] || (step.lift && !D.airborne ? 'btnTakeoff' : step.returnHome ? 'btnRth' : step.control));
  // Avoid asking for a hover while a mode, lens or shutter action is due.
  const show = S.hints && !D.auto && !(L.cur.id === 'hover' && L.step === 0) &&
    !!(rcGhost.length || button || (D.airborne && !step.hl && !step.say));
  if (box.hidden === show) box.hidden = !show;
  if (!show) {
    if (updateStickCoach.html) { updateStickCoach.html = ''; $('#lSay').replaceChildren(); }
    return;
  }
  for (const c of coachSticks) {
    const a = c.s.toLowerCase(), x = STK[a + 'x'], y = STK[a + 'y'], w = rcGhost.find(h => h.s === c.s), wx = w?.x || 0, wy = w?.y || 0, key = w ? wx + ',' + wy : '';
    c.k.setAttribute('transform', `translate(${(x * 21).toFixed(1)} ${(-y * 21).toFixed(1)})`);
    if (key !== c.key) { c.key = key; c.e.classList.toggle('want', !!w); c.e.style.setProperty('--dx', wx * 21 + 'px'); c.e.style.setProperty('--dy', -wy * 21 + 'px'); c.t.setAttribute('d', `M${wx * 21 - 10} ${-wy * 21}a10 10 0 1 0 20 0a10 10 0 1 0-20 0`); }
    c.e.classList.toggle('hit', !!w && x * wx + y * wy > .5 * Math.hypot(wx, wy) ** 2);
  }
  let say;
  const touch = touchSticksOn();
  const one = h => {
    const ax = h.s.toLowerCase() + (h.x ? 'x' : 'y'), dir = h.x || h.y;
    const fn = Object.keys(MAPS[S.stickMode]).find(k => MAPS[S.stickMode][k] === ax);
    const stick = h.s === 'L' ? 'Left' : 'Right', key = kb(fn, dir);
    const arrow = (h.x ? '→←' : '↑↓')[dir > 0 ? 0 : 1];
    let verb = SAY[fn][dir > 0 ? 1 : 0];
    if (step.land && D.gps && padDist() < 4) {
      if (fn === 'rol') verb = dir > 0 ? 'Nudge right' : 'Nudge left';
      if (fn === 'pit') verb = dir > 0 ? 'Nudge forward' : 'Nudge back';
    }
    if (L.cur.id === 'nosein' && VIEW.mode === 'pilot' && Math.cos(D.yaw) < -.85) {
      if (fn === 'rol') verb = dir > 0 ? 'To your left' : 'To your right';
      if (fn === 'pit') verb = dir > 0 ? 'Come closer' : 'Move away';
    }
    return [verb, touch ? `${stick} stick <kbd>${arrow}</kbd>` : `${key} ${stick} stick`, key];
  };
  if (button) say = [button[0], lessonCopy(button[1])];
  else if (rcGhost.length > 1) {
    const [a, b] = rcGhost.map(one);
    say = [`${a[0]}, ${b[0].toLowerCase()}`, `${a[2]} + ${b[2]}`];
  } else if (rcGhost.length) say = one(rcGhost[0]);
  else if (!D.gps) say = ['Watch the drift', 'Steer against the drift'];
  else if (L.cur.id === 'follow' && L.step === 2 && L.st.good) say = ['Ease off', 'Watch the gap'];
  else if (Math.abs(D.yawRate) > 12 * DEG) say = ['Stop turning', touch ? 'Release the stick' : 'Release the key'];
  else if (L.bar > 0) say = ['Hold steady', touch ? 'Release both sticks' : 'Release the keys'];
  else say = [touch ? 'Release the sticks' : 'Release the keys', hs() > 1 ? 'Slow to a hover' : 'Let the drone settle'];
  box.classList.toggle('no-sticks', !!button || !rcGhost.length);
  box.classList.toggle('combo', rcGhost.length > 1);
  const html = `<span>${say[0]}</span> <small>${say[1]}</small>`; if (updateStickCoach.html !== html) $('#lSay').innerHTML = updateStickCoach.html = html;
}

/* ---------- lesson runtime ---------- */
// Keep a lesson link on the current exercise when Next is used, without
// adding a history entry per step or replaying a finished lesson on reload.
function reflectLessonLink(lesson) {
  const url = new URL(location.href), fragment = new URLSearchParams(url.hash.slice(1));
  if (!fragment.has('lesson') && !url.searchParams.has('lesson')) return;
  url.searchParams.delete('lesson');
  if (lesson) fragment.set('lesson', String(LESSONS.indexOf(lesson) + 1));
  else fragment.delete('lesson');
  url.hash = fragment.toString();
  try { history.replaceState(history.state, '', url); } catch { /* Some offline viewers disallow changes to file URLs. */ }
}
function trainingMenu() {
  reflectLessonLink(null);
  APP.started = false;
  goPlace('valley'); resetDrone(); setView('chase', true);
  toggleMenu(true);
  ($('#btnStart').hidden ? $('#btnFree') : $('#btnStart')).focus({ preventScroll: true });
}
function startLesson(id) {
  const les = LESSONS.find(l => l.id === id); if (!les) return;
  exitCoach(); exitRace(); hideNudge();
  L.crashes = L.last === id && L.retry ? L.crashes : 0; L.retry = false; L.last = id;
  L.cur = les; L.step = 0; L.t = 0; L.st = {}; L.warn = ''; L.hints = 0;
  goPlace(les.place || 'valley'); setCourse([]); les.setup(); setView(les.view || 'chase', true);
  APP.started = true; applyLayout(); closeMenu(); updateCamRail(); enterStep();
  reflectLessonLink(les);
  $('#lesson').hidden = false; $('#lTitle').textContent = les.title;
  $('#toasts').replaceChildren(); $('#modeCard').hidden = true;
}
function restartLesson() { if (L.cur) startLesson(L.cur.id); }
function exitLesson() { highlightControl(null); $('#app').classList.remove('remote-lesson'); if (L.cur?.locked) { D.locked = false; APP.rcOverride = null; } if (L.cur?.gps === false) { D.gps = true; D.hold = null; } L.cur = null; $('#lesson').hidden = true; $('#lCscWrap').hidden = true; $('#lHintWrap').hidden = true; setCourse([]); rcHl = []; rcGhost = []; applyLayout(); }
function enterStep() { const s = L.cur.steps[L.step]; L.st.stepT = 0; L.st.turning = false; L.st.axis = null; L.st.hintShown = L.st.open = false; s.enter?.(); renderLesson(); setBrief(false); }
function setBrief(compact) {
  $('#lesson').classList.toggle('brief', compact);
  $('#lesson').scrollTop = 0;
  $('#lExpand').setAttribute('aria-expanded', !compact);
  $('#lExpand').setAttribute('aria-label', compact ? 'Show instructions' : 'Collapse instructions');
}
// Fit once per step or resize. A deliberate expansion stays open while
// the learner reads, even if it needs to scroll on a very short phone.
function fitLesson() {
  const card = $('#lesson');
  if (!L.cur || !COMPACT.matches || L.st.open || card.hidden || card.classList.contains('brief')) return;
  if (card.scrollHeight > card.clientHeight + 2) setBrief(true);
}
if (typeof ResizeObserver !== 'undefined') {
  const fit = new ResizeObserver(fitLesson);
  for (const item of $$('#lesson, #lesson > *')) fit.observe(item);
}
function toggleBrief() { L.st.open = $('#lesson').classList.contains('brief'); setBrief(!L.st.open); }
$('#lExpand').addEventListener('click', toggleBrief);
$('#lesson').addEventListener('click', e => {
  if (L.cur && !e.target.closest('button') && $('#lesson').classList.contains('brief')) toggleBrief();
});
function nextStick(s) {
  if (D.auto || needsRelaunch(s) || (D.needCenter && !D.airborne)) return [];
  return s.hint ? s.hint() : autoHint(s);
}
// Report what is happening after a held button fires. Keeping the original
// command on screen makes it look as if the pilot needs to hold it again.
function showLessonMessage(s) {
  const returning = D.auto?.type === 'rth' && s.returnHome;
  const state = returning ? (D.auto.phase === 'land' ? 'landing' : 'returning') :
    D.auto?.type === 'takeoff' ? 'rising' : needsRelaunch(s) ? 'retry' : 'manual';
  if (state === L.st.message) return;
  L.st.message = state;
  // Keep the button rail in sync with the cue when an automatic
  // manoeuvre ends, including a landing away from the target.
  hud.t = 0;
  let title = s.title;
  if (touchSticksOn()) {
    if (s === TAKEOFF) title = 'Hold “Take off” for 1 second';
    if (s.cancelReturn) title = 'Cancel the return';
    if (s.control === 'btnView') title = 'Choose Drone camera in Views';
    if (s.control === 'modeBadge') title = L.cur.id === 'remote' ? 'Select Normal at the top' : 'Select Cine at the top';
    if (s.control === 'btnPause') title = 'Tap Hover to brake';
    if (s.control === 'tiltSlider') title = 'Tilt below −45°';
    if (s.control === 'tiltCenter') title = 'Tap Level';
  }
  let text = s === TAKEOFF && touchSticksOn()
    ? 'Release when the circle fills. Wait for the drone to hover.'
    : lessonCopy(s.text());
  if (state === 'rising') {
    title = 'Taking off';
    text = D.gps ? 'Release the control and wait for the drone to hover.' : 'Release the control. Be ready to correct for drift.';
  } else if (state === 'returning') {
    title = 'Returning home';
    text = L.cur.id === 'rth' && L.step === 2 ? 'Wait for the drone to start flying home before cancelling.' : 'Release the control. The drone will fly back and land on its own.';
  } else if (state === 'landing') {
    title = 'Landing at home';
    text = 'Leave the controls centred until the drone lands.';
  } else if (state === 'retry') {
    title = 'Continue from here';
    text = S.hints ? 'Take off again to resume this step.' : lessonCopy('Hold <kbd>T</kbd> for one second to resume this step.');
  }
  $('#lStep').innerHTML = `<div class="stt">${title}</div><p>${text}</p>`;
  $('#lHintWrap').hidden = state !== 'manual' || (!L.st.hintShown && L.st.stepT <= 8);
}
function renderLesson() {
  updateCamRail(); hud.t = 0;
  const n = L.cur.steps.length, s = L.cur.steps[L.step];
  $('#lesson').classList.toggle('score-only', !!L.cur.prog && !s.prog);
  $('#lDots').innerHTML = L.cur.steps.map((_, i) => `<i class="${i < L.step ? 'done' : i === L.step ? 'cur' : ''}${i === L.step - 1 ? ' fresh' : ''}"></i>`).join('');
  $('#lNum').textContent = `Lesson ${LESSONS.indexOf(L.cur) + 1} · Step ${L.step + 1}/${n}`;
  const stepBox = $('#lStep'); if (L.drawn !== s) { L.drawn = s; stepBox.style.animation = 'none'; void stepBox.offsetWidth; stepBox.style.animation = ''; }
  L.st.message = null;
  showLessonMessage(s);
  rcHl = typeof s.hl === 'function' ? s.hl() : s.hl || []; rcGhost = nextStick(s);
  // Refresh an open hint after changing units, sticks or instruments.
  $('#lHintText').hidden = !L.st.hintShown;
  $('#btnHint').hidden = L.st.hintShown;
  if (L.st.hintShown) $('#lHintText').innerHTML = lessonHint(s);
  $('#btnHint').textContent = COURSE_INFO[L.cur.id].free && !L.hints ? 'Show hint (costs one star)' : 'Show hint';
  const showCsc = L.cur.id === 'hover' && L.step <= 1 && !D.motors;
  $('#lCscWrap').hidden = !showCsc;
  $('#btnCscAssist').textContent = 'Start motors';
  $('#lesson').scrollTop = 0;
  $('#lCscBar').style.width = '0%';
}
function lessonHint(s) {
  return s.tip ? lessonCopy(s.tip()) : 'Make small adjustments and watch how the drone responds.';
}
$('#btnCscAssist').addEventListener('click', () => APP.startCSCAssist());
$('#btnHint').addEventListener('click', () => {
  if (!L.cur) return;
  const s = L.cur.steps[L.step];
  L.st.hintShown = L.st.open = true; setBrief(false); L.hints++;
  $('#btnHint').hidden = true;
  $('#lHintText').innerHTML = lessonHint(s);
  $('#lHintText').hidden = false;
  // The extra line can fall below the fold on short landscape displays.
  const card = $('#lesson');
  card.scrollTop = card.scrollHeight;
  if (!rcHl.length) rcHl = ['wellL', 'wellR'];
});
function updateLesson(dt) {
  if (!L.cur || D.crashed) return;
  L.dt = dt; L.t += dt; L.st.stepT += dt; L.warn = ''; L.bar = null;
  L.cur.always?.(dt); if (WORLD.city && CITY.over > .35) L.st.over = (L.st.over || 0) + dt;
  const s = L.cur.steps[L.step];
  // Cancelling before cruise should offer Return again. If the learner
  // missed the cancellation and landed, give them a fresh run out to F.
  if (L.cur.id === 'rth' && !D.auto && (L.step === 3 || (L.step === 4 && !L.st.paused))) {
    if (!D.airborne || padDist() < 5) {
      L.step = D.airborne ? 1 : 0;
      setCourse([{ ...COURSE.items[0].def }]);
      toast('Fly back to F and try cancelling again');
    } else {
      L.step = 2;
      toast('Restart the return and wait until the drone flies towards home.');
    }
    enterStep(); return;
  }
  // If a learner shuts the motors off before lifting, offer the same
  // motor-start button again rather than leaving a dead throttle prompt.
  if (L.cur.id === 'hover' && L.step === 1 && !D.motors) { L.step = 0; enterStep(); return; }
  const showCsc = (L.cur.id === 'hover' && L.step <= 1 && !D.motors) || D.cscProg > 0.01;
  $('#lCscWrap').hidden = !showCsc;
  if (showCsc) $('#lCscBar').style.width = `${Math.round(clamp(D.cscProg, 0, 1) * 100)}%`;
  showLessonMessage(s);
  if (L.st.message === 'manual' && L.st.stepT > 8 && !L.st.hintShown && $('#lHintWrap').hidden) {
    $('#lHintWrap').hidden = false;
  }
  if (s.check()) {
    L.step++; L.bar = null; L.warn = ''; sfx.ding();
    if (L.step >= L.cur.steps.length) { completeLesson(); return; }
    enterStep(); const card = $('#lesson'); card.classList.remove('pass'); void card.offsetWidth; card.classList.add('pass');
  } else rcGhost = nextStick(s);
  const bar = $('#lBar'), showBar = L.bar != null && L.bar > 0; bar.hidden = !showBar; if (showBar) bar.firstElementChild.style.transform = `scaleX(${L.bar.toFixed(3)})`;
  if (COMPACT.matches && D.airborne && L.st.stepT > 7 && !L.st.open && !$('#lesson').classList.contains('brief')) setBrief(true);
  const p = L.st.message === 'returning' ? `${Math.round(U.d(padDist()))} ${U.ud()} to the H` :
    L.st.message === 'landing' ? `${U.d(Math.max(0, D.agl)).toFixed(1)} ${U.ud()} above the ground` :
    L.cur.steps[L.step].prog?.() || L.cur.prog?.() || '';
  put($('#lProg'), p); put($('#lWarn'), L.warn || '');
}
function completeLesson() {
  const les = L.cur, idx = LESSONS.indexOf(les), t = L.t;
  // Score the same centimetres the result shows. Convert only for display
  // so changing units never changes the star for an identical landing.
  const offsetCm = Math.round(padDist() * 100);
  const info = COURSE_INFO[les.id], quick = t < info.par, over = L.st.over || 0;
  const neat = info.people ? over < 1 : info.free ? !L.hints : offsetCm <= PAD_GOAL_CM;
  const earned = 1 + quick + neat, had = S.best[les.id], isBest = !had || t < had;
  S.done[les.id] = true; S.best[les.id] = Math.min(S.best[les.id] || 1e9, t); (S.stars ||= {})[les.id] = Math.max(S.stars[les.id] || 0, earned); saveS(); sfx.done(); say('Lesson complete');
  const next = LESSONS[idx + 1], goal = (on, name, val) => `<li class="${on ? 'on' : ''}">${icon(on ? 'check' : 'close')}<span>${name}</span><b>${val}</b></li>`;
  const precision = info.people ? goal(neat, 'Stay clear of people', neat ? 'Clear' : `${over.toFixed(0)} s overhead`)
    : info.free ? goal(neat, 'Finish without a hint', neat ? 'Done' : 'Hint used')
    : goal(neat, `Land within ${padReading(PAD_GOAL_CM)} of the H`, padReading(offsetCm));
  const graduated = LESSONS.every(item => S.done[item.id]);
  APP.paused = true; if (earned === 3 || had && isBest) UI.confetti();
  showModal({
    eyebrow: graduated && !next ? `Flight school complete · ${LESSONS.length} of ${LESSONS.length}` : `Lesson ${idx + 1} complete`, title: les.title,
    body: `${UI.stars(earned)}<ul class="goals">${goal(true, 'Finish every step', les.prog ? les.prog().replace(/ of the time/, '') : L.crashes ? `${L.crashes} ${L.crashes === 1 ? 'retry' : 'retries'}` : 'Done')}${goal(quick, `Under ${fmtT(info.par)}`, fmtT(t) + (had && isBest ? ' · Best time' : ''))}${precision}</ul>
      ${next ? `<div class="nextup">${MANEUVERS[next.id]}<div><small>Next lesson ${{ valley: 'at the airfield', lake: 'at the lake', city: 'downtown' }[next.place || 'valley']}</small><b>${next.title}</b></div></div>` : ''}${notKept()}`,
    buttons: [next ? { label: 'Next lesson', cls: 'primary', fn: () => withPlace(next.place || 'valley', () => startLesson(next.id)) } : { label: 'Fly the time trial', cls: 'primary', fn: startRace }, { label: earned < 3 ? 'Try for 3 stars' : 'Repeat lesson', fn: () => startLesson(les.id) }, { label: 'Menu', fn: trainingMenu }]
  });
  if (stillMenu.matches) $('#modal .mv')?.pauseAnimations?.();
  exitLesson();
}
function startFree() { exitLesson(); exitCoach(); exitRace(); hideNudge(); goPlace(S.place); resetDrone(); setView('chase', true); APP.started = true; applyLayout(); closeMenu(); updateCamRail();  }
