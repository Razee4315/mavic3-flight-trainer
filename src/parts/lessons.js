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
// On a touch screen the same step names the button on the glass. Whole phrases first, then single keys.
const TOUCH_COPY = [
  [/\(try Cine mode <kbd>1<\/kbd>!\)/, '(try <b>Cine</b>, in the mode list at the top)'], [/Switch to Cine mode \(<kbd>1<\/kbd>\)/, 'Switch to <b>Cine</b> mode'], [/(in|or) Cine mode \(<kbd>1<\/kbd>\)/, '$1 <b>Cine</b> mode'],
  [/Press <kbd>1<\/kbd> (for Cine mode|\(or pick Cine in the top bar\))/, 'Pick <b>Cine</b> in the mode list at the top'], [/Press key <kbd>1<\/kbd> on your keyboard/, 'Open the mode list at the top and pick <b>Cine</b>'], [/press <kbd>3<\/kbd> for fast Sport mode/, 'pick fast <b>Sport</b> mode at the top'],
  [/and tilt <kbd>Q<\/kbd>\/<kbd>E<\/kbd> \(try Zoom <kbd>Z<\/kbd>!\)/, 'and tilt with the slider (try the zoom button!)'], [/Hold <kbd>Q<\/kbd>/, 'Drag the tilt slider right'], [/Hold <kbd>E<\/kbd>/, 'Drag the tilt slider left'], [/straight down \(<kbd>F<\/kbd>\)/, 'straight down with the tilt slider'],
  [/Press <kbd>C<\/kbd> \(or click View on the right\)/, 'Tap the <b>Views menu</b> on the right'], [/Press <kbd>C<\/kbd>/, 'Tap the <b>Views menu</b>'], [/\(<kbd>C<\/kbd>\)/, '(Views menu)'], [/with <kbd>C<\/kbd>/, 'with the <b>Views menu</b>'],
  [/press <kbd>P<\/kbd> or click the white shutter button/, 'tap the white <b>shutter</b>'], [/with <kbd>P<\/kbd>/, 'with the white <b>shutter</b>'], [/Press <kbd>P<\/kbd>/, 'Tap the white <b>shutter</b>'], [/press <kbd>P<\/kbd>/, 'tap the white <b>shutter</b>'],
  [/Press <kbd>Space<\/kbd> once \(or click Hover\/Pause on the left rail\)/, 'Tap <b>Hover</b> on the left once'], [/ \(or hold the Return Home button on the left\)/, ''],
  [/Let go of all keys for a split second/, 'Let go of both sticks for a moment'], [/Let go of the keys/, 'Let go of the sticks'], [/small taps of the arrow keys/, 'small pushes'], [/tapping the opposite key/, 'pushing the opposite way']
];
function lessonCopy(text) {
  if (!touchSticksOn()) return text;
  if (VIEW.mode === 'fpv' && /^Hold <kbd>[QE]<\/kbd>$/.test(text)) {
    return text.includes('>Q<') ? 'Drag the picture up' : 'Drag the picture down';
  }
  if (L.cur?.id==='hover' && L.step===0) return 'Pull both sticks down and inward, or tap <b>Start motors</b>.';
  if (L.cur?.id==='remote') {
    const intro = {
      0:'Tap the mode at the top and select <b>Normal</b>.',
      6:'Drag the tilt slider left until the camera points below −45°.',
      7:'Tap <b>Level</b> to point the camera straight ahead.',
      8:'Tap <b>Hover</b> on the left to practice braking.'
    };
    if (intro[L.step]) return intro[L.step];
  }
  for (const [from, to] of TOUCH_COPY) text = text.replace(from, to);
  const controls = { '1':'Cine', '2':'Normal', '3':'Sport', T:'Takeoff', H:'Return', Space:'Hover', C:'Views', P:'Shutter', Z:'Zoom', F:'Level', E:'Tilt left', Q:'Tilt right', X:'CSC Assist' };
  return text.replace(/<kbd>([^<]+)<\/kbd>/g, (tag,key) => controls[key] ? `<b>${controls[key]}</b>` : tag);
}
const hint = (fn, dir) => { const a = axOf(fn); return { s: a[0].toUpperCase(), [a[1]]: dir }; };
const turnTo = (x, z) => wrapPi(Math.atan2(x - D.pos.x, -(z - D.pos.z)) - D.yaw - D.yawRate * .35);
const relH = () => D.pos.y - D.home.y;
const hs = () => Math.hypot(D.vel.x, D.vel.z);
const padDist = (x = 0, z = 0) => Math.hypot(D.pos.x - x, D.pos.z - z);
function hold(key, cond, secs) { L.st[key] = cond ? (L.st[key] || 0) + L.dt : 0; L.bar = clamp(L.st[key] / secs, 0, 1); return L.st[key] >= secs; }
function accum(key, cond, secs) { if (cond) L.st[key] = (L.st[key] || 0) + L.dt; if (secs) L.bar = clamp((L.st[key] || 0) / secs, 0, 1); return L.st[key] || 0; }
const inZone = i => { const it = COURSE.items[i]; return it && itemReached(it); };
const ringStep = (n, title, text, tip) => ({ title, text, tip, check: () => COURSE.next >= n, prog: () => `Ring ${Math.min(COURSE.next + 1, COURSE.items.length)} of ${COURSE.items.length}` });
const TAKEOFF = {
  title: 'Take off',
  text: () => `Hold <kbd>T</kbd> for one second. The drone lifts off and hovers by itself.`,
  tip: () => touchSticksOn() ? `Prefer to do it by hand? Pull both sticks down and inward until the motors start, let go, then push ${kb('thr', 1)} to climb.`
    : `Prefer to do it by hand? Hold <kbd>X</kbd> to start the motors, let go, then push ${kb('thr', 1)} to climb.`,
  check: () => D.airborne && D.agl > 0.8
};
const LAND_PAD = (r = 1.5) => ({
  title: 'Land on the H pad', land: true,
  text: () => `Hover over the orange H pad and hold ${kb('thr', -1)} (Throttle down) until the drone touches down gently.`,
  tip: () => `Line up directly above the orange pad first, let go to brake, then hold ${kb('thr', -1)} smoothly down.`,
  check: () => { if (!D.airborne && D.landedAt && padDist() > r && L.st.lastLandWarn !== D.landedAt) { L.st.lastLandWarn = D.landedAt; toast(`${U.d(padDist()).toFixed(1)} ${U.ud()} off the pad. Lift off and try again`, 'warn'); } return !D.airborne && padDist() < r; },
  prog: () => `${U.d(padDist()).toFixed(1)} ${U.ud()} from the pad`
});
const square = [[-12.5, -6], [-12.5, -31], [12.5, -31], [12.5, -6]];

/* par: target time in seconds. nose: steer nose-first. free: no pad landing to measure. */
const COURSE_INFO = { remote: { par: 70, free: 1 }, hover: { par: 50 }, yaw: { par: 75 }, box1: { par: 70 }, box2: { par: 75 }, box3: { par: 95, nose: 1 }, nosein: { par: 60, free: 1 }, orbit: { par: 110, nose: 1 }, eight: { par: 85, nose: 1 }, roof: { par: 80, clear: 15 }, atti: { par: 85 }, rth: { par: 115, free: 1 }, cine: { par: 105 }, street: { par: 120, people: 1 }, follow: { par: 110, people: 1 }, inspect: { par: 120 } };
const LESSONS = [
  {
    id: 'remote', title: 'Meet your RC-N1 remote', sum: 'Explore every stick, mode switch, and camera button on the 3D controller while the propellers stay safely locked.', view: 'chase', locked: true,
    setup() { resetDrone({ mode: 'C', locked: true }); },
    steps: [
      { title: 'Flight mode switch', text: () => `<b>C</b> (Cine) is slow &amp; smooth, <b>N</b> (Normal) is balanced, <b>S</b> (Sport) is fast with sensors off. Switch to <b>N</b>: press <kbd>2</kbd>.`, tip: () => `Press key <kbd>2</kbd> on your keyboard, or click the center <b>N</b> position on the 3D remote switch.`, hl: ['rcMode'], check: () => D.mode === 'N' },
      { title: 'Go up (Throttle up)', text: () => `Push the ${sn('thr')} up ${kb('thr', 1)} to climb.`, tip: () => `Hold ${kb('thr', 1)} or drag the highlighted stick upward on the 3D remote.`, hint: () => [hint('thr', 1)], hl: () => ['well' + axOf('thr')[0].toUpperCase()], check: () => INP.thr > 0.8 },
      { title: 'Go down (Throttle down)', text: () => `Pull the ${sn('thr')} down ${kb('thr', -1)} to descend. Letting go automatically holds height.`, tip: () => `Hold ${kb('thr', -1)} or drag the highlighted stick downward.`, hint: () => [hint('thr', -1)], check: () => INP.thr < -0.8 },
      { title: 'Turn in place (Yaw)', text: () => `Push the ${sn('yaw')} left ${kb('yaw', -1)} and right ${kb('yaw', 1)} to spin the drone left and right.`, tip: () => `Hold ${kb('yaw', -1)} briefly, then hold ${kb('yaw', 1)} briefly to test both turn directions.`, hint: () => [hint('yaw', L.st.yl ? 1 : -1)], check: () => { if (INP.yaw < -0.7) L.st.yl = 1; if (INP.yaw > 0.7) L.st.yr = 1; return L.st.yl && L.st.yr; } },
      { title: 'Fly forward & back (Pitch)', text: () => `Push the ${sn('pit')} up ${kb('pit', 1)} and down ${kb('pit', -1)} to move forward and backward.`, tip: () => `Hold ${kb('pit', 1)} for a moment, then hold ${kb('pit', -1)}.`, hint: () => [hint('pit', L.st.pf ? -1 : 1)], check: () => { if (INP.pit > 0.7) L.st.pf = 1; if (INP.pit < -0.7) L.st.pb = 1; return L.st.pf && L.st.pb; } },
      { title: 'Slide sideways (Roll)', text: () => `Push the ${sn('rol')} left ${kb('rol', -1)} and right ${kb('rol', 1)} to strafe left and right.`, tip: () => `Hold ${kb('rol', -1)} briefly, then hold ${kb('rol', 1)}.`, hint: () => [hint('rol', L.st.rl ? 1 : -1)], check: () => { if (INP.rol < -0.7) L.st.rl = 1; if (INP.rol > 0.7) L.st.rr = 1; return L.st.rl && L.st.rr; } },
      { title: 'Camera tilt (Gimbal dial)', text: () => `Tilt the stabilized camera (gimbal) down past −45°: hold <kbd>E</kbd>. (<kbd>Q</kbd> tilts back up.)`, tip: () => `Hold <kbd>E</kbd> (or scroll on the top-left shoulder wheel) until the angle passes −45°.`, hl: ['rcDial'], check: () => D.gimbal < -45, prog: () => `Camera angle ${Math.round(D.gimbal)}°` },
      { title: 'Recenter camera (Fn button)', text: () => `Tap <kbd>F</kbd> (the Fn shortcut button) to snap the camera back to level.`, tip: () => `Press and release <kbd>F</kbd> once, or click the <b>Fn</b> button on the remote.`, hl: ['rcFn'], check: () => D.gimbal > -3 && D.gimbalTarget == null },
      { title: 'Emergency brake (Pause / RTH)', text: () => `Tap <kbd>Space</kbd> anytime to brake &amp; hover instantly. (Holding <kbd>H</kbd> starts Return Home.) Tap <kbd>Space</kbd> now.`, tip: () => `Press <kbd>Space</kbd> once (or click the Pause/Hover button on the left rail).`, hl: ['rcRth'], check: () => L.st.paused }
    ]
  },
  {
    id: 'hover', title: 'First takeoff & steady hover', sum: 'Start the motors manually (or with CSC Assist), lift off, let GPS hold a steady hover, and land gently.', view: 'chase',
    setup() { resetDrone(); setCourse([{ type: 'zone', x: 0, z: 0, y: 3, r: 2.5, hy: 1.5, manual: true }]); },
    steps: [
      { title: 'Start the motors (Two-stick CSC)', text: () => `Pull both sticks down-and-in: <kbd>S</kbd>+<kbd>D</kbd> with <kbd>↓</kbd>+<kbd>←</kbd>. Or simply hold <kbd>X</kbd>, or click <b>Start motors</b> below.`, tip: () => `Laptop keyboards sometimes limit 4 keys at once. Just hold <kbd>X</kbd> or click <b>Start motors</b> below.`, hint: () => [{ s: 'L', x: 1, y: -1 }, { s: 'R', x: -1, y: -1 }], hl: ['wellL', 'wellR'], check: () => D.motors },
      { title: 'Lift off the grass', text: () => `Release the sticks to center, then push ${kb('thr', 1)} (Up) smoothly to climb.`, tip: () => `Let go of all keys for a split second so the sticks center, then hold ${kb('thr', 1)}.`, hint: () => [hint('thr', 1)], check: () => D.airborne && D.agl > 0.6 },
      { title: 'Climb to hover height', alt: 3, text: () => `Climb until Height reads ${U.d(2).toFixed(0)}–${U.d(4).toFixed(0)} ${U.ud()}, then let go so GPS holds it steady.`, tip: () => `Tap ${kb('thr', 1)} to rise or ${kb('thr', -1)} to drop until your Height sits between ${U.d(2).toFixed(0)} and ${U.d(4).toFixed(0)} ${U.ud()}.`, check: () => hold('alt', relH() >= 2 && relH() <= 4 && Math.abs(D.vel.y) < 0.4, 1), prog: () => `Height ${U.d(relH()).toFixed(1)} ${U.ud()}` },
      { title: 'Hold steady for 5 seconds', text: () => `Stay inside the blue hover cylinder. Let go of the keys. GPS does the work.`, tip: () => `If you drifted outside the blue cylinder, use small taps of the arrow keys to nudge back inside, then let go.`, check: () => hold('hov', inZone(0), 5), prog: () => `${(L.st.hov || 0).toFixed(1)} / 5.0 s` },
      { title: 'Touch down gently', text: () => `Hold ${kb('thr', -1)} (Down) until the drone settles onto the grass.`, tip: () => `Keep holding ${kb('thr', -1)} steadily until the landing skids touch the ground.`, hint: () => [hint('thr', -1)], check: () => !D.airborne },
      { title: 'Shut down the motors', text: () => `Keep holding ${kb('thr', -1)} for ~2 seconds after touchdown until the propellers stop.`, tip: () => `Don't release ${kb('thr', -1)} too early. Hold it all the way down until the motors power off.`, hint: () => [hint('thr', -1)], check: () => !D.motors }
    ]
  },
  {
    id: 'yaw', title: 'Climb & turn (Altitude & Yaw)', sum: 'Climb smoothly to 10 m, spin a full 360° circle each way in place, and land centered on the home pad.', view: 'chase',
    setup() { resetDrone(); },
    steps: [
      TAKEOFF,
      { title: 'Climb up to target height', alt: 10, text: () => `Push ${kb('thr', 1)} up to ${U.d(9).toFixed(0)}–${U.d(11).toFixed(0)} ${U.ud()} and hold steady for 3 s.`, tip: () => `Watch the Height reading. Release ${kb('thr', 1)} as you enter ${U.d(9).toFixed(0)}–${U.d(11).toFixed(0)} ${U.ud()}.`, check: () => hold('a', relH() > 9 && relH() < 11, 3), prog: () => `Height ${U.d(relH()).toFixed(1)} ${U.ud()}` },
      { title: 'Spin 360° right (Yaw right)', text: () => `Hold ${kb('yaw', 1)} to turn a full circle clockwise on the spot.`, tip: () => `Keep holding ${kb('yaw', 1)} until the counter reaches 360°.`, enter() { L.st.yacc = 0; }, hint: () => [hint('yaw', 1)], check: () => (L.st.yacc += D.yawStep) >= 2 * Math.PI - 0.1, prog: () => `${Math.max(0, L.st.yacc / DEG).toFixed(0)}° / 360°` },
      { title: 'Spin 360° left (Yaw left)', text: () => `Now hold ${kb('yaw', -1)} for a full turn counter-clockwise.`, tip: () => `Keep holding ${kb('yaw', -1)} until the counter reaches 360°.`, enter() { L.st.yacc = 0; }, hint: () => [hint('yaw', -1)], check: () => (L.st.yacc -= D.yawStep) >= 2 * Math.PI - 0.1, prog: () => `${Math.max(0, L.st.yacc / DEG).toFixed(0)}° / 360°` },
      { title: 'Descend smoothly', alt: 3, text: () => `Come down to ${U.d(2.5).toFixed(1)}–${U.d(3.5).toFixed(1)} ${U.ud()} with ${kb('thr', -1)} and hold 2 s.`, tip: () => `Tap ${kb('thr', -1)} gently as you approach ${U.d(3).toFixed(0)} ${U.ud()} so you don't overshoot.`, check: () => hold('b', relH() > 2.5 && relH() < 3.5, 2), prog: () => `Height ${U.d(relH()).toFixed(1)} ${U.ud()}` },
      LAND_PAD(1.5)
    ]
  },
  {
    id: 'box1', title: 'Fly forward, back & sideways', sum: 'Glide through five floating gates using forward/back (Pitch) and sideways slide (Roll) while pointing away.', view: 'chase',
    setup() { resetDrone(); setCourse([{ type: 'ring', x: 0, y: 4, z: -22, yaw: 0 }, { type: 'ring', x: -16, y: 4, z: -22, yaw: -Math.PI / 2 }, { type: 'ring', x: 16, y: 4, z: -22, yaw: Math.PI / 2 }, { type: 'ring', x: 16, y: 4, z: -4, yaw: Math.PI }, { type: 'ring', x: 0, y: 4, z: -4, yaw: -Math.PI / 2 }]); },
    always() { if (D.airborne && Math.abs(wrapPi(D.yaw)) > 25 * DEG) L.warn = 'Turn back to face north (away from you)'; },
    steps: [
      TAKEOFF,
      ringStep(1, 'Ring 1: fly forward', () => `Climb to ~${Math.round(U.d(4))} ${U.ud()}, then fly <b>forward</b> through ring 1 with ${kb('pit', 1)} (Pitch). Don't turn in this lesson.`, () => `Match the ring height (~${Math.round(U.d(4))} ${U.ud()}) with ${kb('thr', 1)}, then hold ${kb('pit', 1)} straight ahead.`),
      ringStep(2, 'Ring 2: slide left', () => `Slide <b>left</b> with ${kb('rol', -1)} (Roll left) through ring 2.`, () => `Hold ${kb('rol', -1)} to strafe sideways left into ring 2.`),
      ringStep(3, 'Ring 3: slide right', () => `Slide all the way <b>right</b> with ${kb('rol', 1)} (Roll right) to ring 3.`, () => `Follow the cyan arrow to the right using ${kb('rol', 1)}.`),
      ringStep(4, 'Ring 4: fly backward', () => `Fly <b>backward</b> toward yourself with ${kb('pit', -1)} through ring 4.`, () => `Hold ${kb('pit', -1)} to back up smoothly into ring 4.`),
      ringStep(5, 'Ring 5: slide left', () => `Slide <b>left</b> with ${kb('rol', -1)} through the final ring.`, () => `Hold ${kb('rol', -1)} to finish ring 5, then land on the orange pad.`),
      LAND_PAD(1.5)
    ]
  },
  {
    id: 'box2', title: 'Square pattern, facing away (Tail-in)', sum: 'Fly to all four corners of a square while keeping the drone pointed away from you (Tail-in) so left and right stay intuitive.', view: 'pilot',
    setup() { resetDrone(); setCourse(square.concat([square[0]]).map(([x, z], i) => ({ type: 'zone', x, z, y: 5, r: 2.2, hy: 1.6, label: 'ABCDA'[i] }))); },
    always() { if (D.airborne && Math.abs(wrapPi(D.yaw)) > 25 * DEG) L.warn = 'Keep the drone facing away (north)'; },
    steps: [
      TAKEOFF,
      { title: 'Corner A', text: () => `Climb to ~${Math.round(U.d(5))} ${U.ud()} and fly to cone A. Press <kbd>C</kbd> anytime to switch camera view.`, tip: () => `From Pilot view you're standing on the ground watching the drone. Fly left-forward to cone A at ${Math.round(U.d(5))} ${U.ud()} height.`, check: () => COURSE.next >= 1 },
      { title: 'Corner B', text: () => `Fly forward ${kb('pit', 1)} to cone B.`, tip: () => `Hold ${kb('pit', 1)} to move away from yourself toward cone B.`, check: () => COURSE.next >= 2 },
      { title: 'Corner C', text: () => `Slide right ${kb('rol', 1)} to cone C.`, tip: () => `Hold ${kb('rol', 1)} to slide sideways to cone C.`, check: () => COURSE.next >= 3 },
      { title: 'Corner D', text: () => `Fly backward ${kb('pit', -1)} to cone D.`, tip: () => `Hold ${kb('pit', -1)} to bring the drone back toward cone D.`, check: () => COURSE.next >= 4 },
      { title: 'Back to A', text: () => `Slide left ${kb('rol', -1)} back to cone A.`, tip: () => `Hold ${kb('rol', -1)} until you enter cylinder A.`, check: () => COURSE.next >= 5 },
      LAND_PAD(1.5)
    ]
  },
  {
    id: 'box3', title: 'Nose-forward circuit', sum: 'Fly the square again, turning at each corner so the camera always faces the direction you travel.', view: 'chase',
    setup() { resetDrone(); setCourse(square.concat([square[0]]).map(([x, z], i) => ({ type: 'zone', x, z, y: 6, r: 2.4, hy: 1.8, label: 'ABCDA'[i] }))); L.st.al = 0; L.st.mv = 0; },
    always() { if (D.airborne && hs() > 1.5) { L.st.mv += L.dt; const va = Math.atan2(D.vel.x, -D.vel.z); if (Math.abs(wrapPi(va - D.yaw)) < 30 * DEG) L.st.al += L.dt; } },
    steps: [
      TAKEOFF,
      { title: 'Turn & fly to A', text: () => `Turn left ${kb('yaw', -1)} to point the camera at cone A, then fly forward ${kb('pit', 1)} at ~${Math.round(U.d(6))} ${U.ud()}.`, tip: () => `Stop, spin with ${kb('yaw', -1)}/${kb('yaw', 1)} until cone A is centered ahead, then push ${kb('pit', 1)}.`, check: () => COURSE.next >= 1 },
      { title: 'Turn & fly to B', text: () => `Pause, turn to face cone B, then fly forward ${kb('pit', 1)}.`, tip: () => `Turn right with ${kb('yaw', 1)} toward cone B, then push ${kb('pit', 1)}.`, check: () => COURSE.next >= 2 },
      { title: 'Turn & fly to C', text: () => `Turn right to face cone C, then fly forward.`, tip: () => `Use ${kb('yaw', 1)} to point straight at C before flying forward.`, check: () => COURSE.next >= 3 },
      { title: 'Turn & fly to D', text: () => `Turn to face cone D and fly forward. Notice how Chase camera follows behind the nose.`, tip: () => `Point the nose at D using ${kb('yaw', 1)}, then hold ${kb('pit', 1)}.`, check: () => COURSE.next >= 4 },
      { title: 'Back to A', text: () => `Turn toward A and finish the circuit.`, tip: () => `Turn right toward A, fly forward into the zone, then head back to the orange pad.`, check: () => COURSE.next >= 5 },
      LAND_PAD(1.5)
    ],
    prog: () => `Nose first ${L.st.mv > 1 ? Math.round(L.st.al / L.st.mv * 100) : 0}% of the time`
  },
  {
    id: 'nosein', title: 'Facing you, reversed controls (Nose-in)', sum: 'Hover and steer while the drone points toward you (Nose-in), building calm muscle memory when left and right feel mirrored.', view: 'pilot',
    setup() { resetDrone({ x: 0, z: -14, alt: 4, yaw: Math.PI }); setCourse([{ type: 'zone', x: -9, z: -14, y: 4, r: 1.8, hy: 1.4, label: 'L' }, { type: 'zone', x: 9, z: -14, y: 4, r: 1.8, hy: 1.4, label: 'R' }, { type: 'zone', x: 0, z: -5, y: 4, r: 1.8, hy: 1.4, label: '1' }, { type: 'zone', x: 0, z: -22, y: 4, r: 1.8, hy: 1.4, label: '2' }]); },
    steps: [
      { title: 'Fly to your left (L)', text: () => `The drone faces you, so its right is your left! To move toward <b>L</b>, tap ${kb('rol', 1)} (Roll right).`, tip: () => `Think "push the stick toward the low side you want": hold ${kb('rol', 1)} gently to move to marker L on your left.`, check: () => COURSE.next >= 1 },
      { title: 'Fly to your right (R)', text: () => `Now move to <b>R</b> on your right by pushing ${kb('rol', -1)} (Roll left).`, tip: () => `Because it faces you, ${kb('rol', -1)} slides the drone across to your right (marker R).`, check: () => COURSE.next >= 2 },
      { title: 'Come closer (Marker 1)', text: () => `Push forward ${kb('pit', 1)} to fly toward yourself into marker 1.`, tip: () => `Since the nose points at you, forward (${kb('pit', 1)}) brings the drone closer.`, check: () => COURSE.next >= 3 },
      { title: 'Back away (Marker 2)', text: () => `Pull backward ${kb('pit', -1)} to fly away into marker 2.`, tip: () => `Hold ${kb('pit', -1)} smoothly to move backward to marker 2.`, check: () => COURSE.next >= 4 },
      { title: 'Hold steady facing you (5 s)', text: () => `Hover calmly facing you for 5 seconds. Let go and GPS keeps it steady.`, tip: () => `Make sure the red front LEDs face you, then release the sticks for 5 s.`, enter() { L.st.hp = D.pos.clone(); }, check: () => { const face = Math.atan2(PILOT.x - D.pos.x, -(PILOT.z - D.pos.z)); return hold('ni', Math.abs(wrapPi(face - D.yaw)) < 25 * DEG && D.pos.distanceTo(L.st.hp) < 3, 5); }, prog: () => `${(L.st.ni || 0).toFixed(1)} / 5.0 s` },
      { title: 'Land gently', down: true, text: () => `Hold ${kb('thr', -1)} (Down) until the drone lands.`, tip: () => `Hold ${kb('thr', -1)} straight down to land cleanly right where you are.`, check: () => !D.airborne }
    ]
  },
  {
    id: 'orbit', title: 'Orbit the water tower', sum: 'Blend sideways slide and gentle turning to circle a landmark smoothly while keeping it centered in the camera.', view: 'chase',
    setup() { resetDrone(); setCourse([{ type: 'zone', x: TOWER.x, z: TOWER.z + 18, y: 14, r: 3, hy: 2.5, label: 'S' }]); },
    steps: [
      TAKEOFF,
      { title: 'Fly to start marker S', text: () => `Climb to ~${Math.round(U.d(14))} ${U.ud()} and fly to marker S near the water tower. Watch out for the power lines!`, tip: () => `Climb above the wires first (~${Math.round(U.d(14))} ${U.ud()}), then follow the cyan indicator to marker S.`, check: () => COURSE.next >= 1 },
      { title: 'Point camera at tower', text: () => `Turn with ${kb('yaw', -1)}/${kb('yaw', 1)} until the nose faces the water tower.`, tip: () => `Rotate until the water tower sits right in front of the drone.`, hint: () => { const turn = turnTo(TOWER.x, TOWER.z); return Math.abs(turn) > 9 * DEG ? [hint('yaw', Math.sign(turn))] : []; }, check: () => { const a = Math.atan2(TOWER.x - D.pos.x, -(TOWER.z - D.pos.z)); return hold('f', Math.abs(wrapPi(a - D.yaw)) < 15 * DEG, 0.6); } },
      {
        title: 'Circle 360° around tower', text: () => `Stay ${Math.round(U.d(10))}–${Math.round(U.d(28))} ${U.ud()} away: slide right ${kb('rol', 1)} while gently turning left ${kb('yaw', -1)} (try Cine mode <kbd>1</kbd>!).`,
        tip: () => `Switch to Cine mode (<kbd>1</kbd>) for silky control! Hold ${kb('rol', 1)} and tap ${kb('yaw', -1)} to keep the tower centered.`,
        enter() { L.st.oa = 0; L.st.pa = null; },
        hint: () => { // keep the tower ahead, hold the distance, and carry on in whichever direction the pilot chose
          const turn = turnTo(TOWER.x, TOWER.z), r = Math.hypot(TOWER.x - D.pos.x, TOWER.z - D.pos.z), slide = hint('rol', L.st.oa > .3 ? -1 : 1);
          if (Math.abs(turn) > 24 * DEG) return [hint('yaw', Math.sign(turn))];
          if (r < 13 || r > 24) return [hint('pit', r > 24 ? 1 : -1)];
          return Math.abs(turn) > 6 * DEG ? [slide, hint('yaw', Math.sign(turn))] : [slide];
        },
        check: () => {
          const dx = D.pos.x - TOWER.x, dz = D.pos.z - TOWER.z, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
          const face = Math.atan2(TOWER.x - D.pos.x, -(TOWER.z - D.pos.z)), ok = r > 10 && r < 28 && Math.abs(wrapPi(face - D.yaw)) < 35 * DEG;
          if (L.st.pa != null && ok) L.st.oa += wrapPi(a - L.st.pa);
          L.st.pa = a; L.warn = ok ? '' : r <= 10 ? 'Too close to the tower' : r >= 28 ? 'Too far from the tower' : 'Keep the camera aimed at the tower';
          return Math.abs(L.st.oa) >= 2 * Math.PI;
        }, prog: () => `${Math.round(Math.abs(L.st.oa) / DEG)}° / 360°`
      },
      LAND_PAD(2)
    ]
  },
  {
    id: 'eight', title: 'Figure-eight course', sum: 'Thread seven gates along a figure-eight track with smooth, continuous banked turns.', view: 'chase',
    setup() {
      const pts = []; for (const k of [1, 2, 3, 4, 5, 6, 7]) { const t = k * Math.PI / 4; const x = 16 * Math.sin(t), z = -36 + 10 * Math.sin(2 * t); const dx = 16 * Math.cos(t), dz = 20 * Math.cos(2 * t); pts.push({ type: 'ring', x, y: 5, z, yaw: Math.atan2(dx, -dz), r: 2.4 }); }
      resetDrone(); setCourse(pts);
    },
    steps: [
      TAKEOFF,
      { title: 'Fly all 7 gates', text: () => `Thread rings 1–7 at ~${Math.round(U.d(5))} ${U.ud()} height, nose first. Want smoother turns? Press <kbd>1</kbd> for Cine mode.`, tip: () => `Hold forward (${kb('pit', 1)}) and steer smoothly with ${kb('yaw', -1)}/${kb('yaw', 1)} in Cine mode (<kbd>1</kbd>).`, check: () => COURSE.next >= 7, prog: () => `Ring ${Math.min(COURSE.next + 1, 7)} of 7` },
      LAND_PAD(1.5)
    ]
  },
  {
    id: 'roof', title: 'Rooftop precision landing', sum: 'Climb above the clubhouse roof, line up carefully, land on the rooftop H pad, and fly back home.', view: 'chase',
    setup() { resetDrone(); setCourse([{ type: 'pad', x: ROOF.x, z: ROOF.z, r: 1.2, label: 'H' }]); },
    steps: [
      TAKEOFF,
      { title: 'Climb above the roof', alt: 14, text: () => `Climb higher than ${Math.round(U.d(12))} ${U.ud()} so you clear the clubhouse roof safely.`, tip: () => `Hold ${kb('thr', 1)} until Height passes ${Math.round(U.d(12))} ${U.ud()}.`, check: () => relH() > 12, prog: () => `Height ${U.d(relH()).toFixed(1)} ${U.ud()}` },
      { title: 'Land on the rooftop H', text: () => `Hover directly over the roof pad (watch the AC unit!), then descend gently with ${kb('thr', -1)}.`, tip: () => `Tip: point the camera straight down (<kbd>F</kbd>) and switch to Drone camera (<kbd>C</kbd>) or Cine mode (<kbd>1</kbd>) to line up cleanly!`, check: () => !D.airborne && padDist(ROOF.x, ROOF.z) < 1.2 && D.pos.y > ROOF.top - 0.5, prog: () => `${U.d(padDist(ROOF.x, ROOF.z)).toFixed(1)} ${U.ud()} from roof pad` },
      { title: 'Lift off from the roof', alt: 13, text: () => `Push ${kb('thr', 1)} up to take off from the rooftop.`, tip: () => `Hold ${kb('thr', 1)} (or hold <kbd>T</kbd> if motors stopped) to climb clear of the roof.`, check: () => D.airborne && D.agl > 1.5 },
      LAND_PAD(1.0)
    ]
  },
  {
    id: 'atti', title: 'Wind & no-GPS drift (ATTI mode)', sum: 'Lose GPS position hold in a crosswind and manually lean against the breeze to hold your spot in Attitude (ATTI) mode.', view: 'chase', wind: 7, gps: false, noAvoid: true,
    setup() { resetDrone({ gps: false }); setCourse([{ type: 'zone', x: 0, z: -8, y: 5, r: 3, hy: 2, label: '1', manual: true }, { type: 'zone', x: -23.6, z: -16.2, y: 5, r: 2.6, hy: 2, label: '2' }]); },
    steps: [
      { title: 'Take off without GPS', text: () => `<b>ATTI mode (No GPS):</b> the drone won't brake by itself and drifts with the ${Math.round(U.s(7))} ${U.us()} wind. Lift off when ready!`, tip: () => `Hold <kbd>T</kbd> to take off, then be ready to counter the sideways drift with ${kb('rol', -1)}.`, check: () => D.airborne && D.agl > 0.8 },
      { title: 'Hold in zone 1 (15 s)', text: () => `Stay inside blue cylinder 1 by leaning gently into the wind.`, tip: () => `The wind pushes to the right and back. Tap ${kb('rol', -1)} and ${kb('pit', 1)} to hold your spot against the breeze.`, check: () => accum('z', inZone(0), 15) >= 15, prog: () => `${(L.st.z || 0).toFixed(1)} / 15 s in zone` },
      { title: 'Fly upwind to zone 2', text: () => `Push into the breeze to reach zone 2.`, tip: () => `Follow the cyan marker upwind into zone 2 using steady inputs.`, check: () => { COURSE.next = Math.max(COURSE.next, 1); return COURSE.next >= 2; } },
      { title: 'Land on the H pad', land: true, text: () => `Land within ${U.d(2).toFixed(1)} ${U.ud()} of the home pad. Counter-steer early: without GPS it keeps coasting.`, tip: () => `Approach slowly from downwind, brake manually by tapping the opposite key, then descend with ${kb('thr', -1)}.`, check: () => !D.airborne && padDist() < 2, prog: () => `${U.d(padDist()).toFixed(1)} ${U.ud()} from the pad` }
    ]
  },
  {
    id: 'rth', title: 'Return to Home (RTH)', sum: 'Fly across the training field, trigger automatic Return to Home, practice cancelling mid-flight, then let the Mavic 3 land itself.', view: 'chase', rthAlt: 40,
    setup() { resetDrone(); setCourse([{ type: 'zone', x: 40, z: -76, y: 25, r: 5, hy: 5, label: 'F' }]); },
    steps: [
      TAKEOFF,
      { title: 'Fly out to marker F', text: () => `Fly ~${Math.round(U.d(85))} ${U.ud()} out to marker F (press <kbd>3</kbd> for fast Sport mode if you like!).`, tip: () => `Climb to ~${Math.round(U.d(25))} ${U.ud()} and follow the cyan marker out to F.`, check: () => COURSE.next >= 1 },
      { title: 'Start Return to Home', text: () => `Hold <kbd>H</kbd> (or hold the Return Home button on the left) for 1 second until it beeps.`, tip: () => `Keep holding <kbd>H</kbd> for a full second without releasing early.`, say: () => ['Start Return Home', 'Hold <kbd>H</kbd> for one second'], hl: ['rcRth'], check: () => D.auto?.type === 'rth' },
      { title: 'Watch it climb & turn', text: () => `Hands off! It automatically climbs to ${Math.round(U.d(40))} ${U.ud()} to clear obstacles, then turns home.`, tip: () => `Just watch for a few seconds as it climbs and begins flying back toward Home.`, check: () => D.auto?.type === 'rth' && D.auto.phase === 'fly' },
      { title: 'Cancel RTH with Pause', enter() { L.st.paused = false; }, text: () => `Tap <kbd>Space</kbd> once to cancel Return Home and take back manual control.`, tip: () => `Press <kbd>Space</kbd> once (or click Hover/Pause on the left rail).`, hl: ['rcRth'], check: () => !D.auto && L.st.paused },
      { title: 'Trigger RTH & auto-land', text: () => `Hold <kbd>H</kbd> again and let the Mavic 3 fly all the way home and land itself.`, tip: () => `Hold <kbd>H</kbd> for 1 second, then hands off until it touches down on the orange pad!`, say: () => ['Start Return Home', 'Hold <kbd>H</kbd> for one second'], check: () => !D.airborne && !D.motors && padDist() < 2.5 }
    ]
  },
  {
    id: 'cine', title: 'Cinematic gimbal & zoom shot', sum: 'Switch to gentle Cine mode, tilt the stabilized camera, frame the village church with 1x–28x Explore Zoom, and snap a photo.', view: 'chase',
    setup() { resetDrone(); setCourse([]); L.st.photo = false; },
    onPhoto() {
      const tp = new V3(CHURCH.x - 3, CHURCH.h * 0.6, CHURCH.z), dir = tp.clone().sub(fpvCam.position), dist = dir.length(); dir.normalize();
      const fwd = new V3(0, 0, -1).applyQuaternion(fpvCam.quaternion), ang = Math.acos(clamp(fwd.dot(dir), -1, 1)) / DEG;
      if (L.cur.steps[L.step].title !== 'Frame and shoot') return;
      if (ang < 9 && dist > 40 && dist < 260) { L.st.photo = true; toast('Good shot', 'ok'); }
      else toast(ang >= 9 ? `The church is ${ang.toFixed(0)}° off centre, aim closer` : `Stay ${Math.round(U.d(40))}–${Math.round(U.d(260))} ${U.ud()} from the church`, 'warn');
    },
    steps: [
      { title: 'Switch to Cine mode', text: () => `Cine mode slows everything down for smooth video. Press <kbd>1</kbd> (or pick Cine in the top bar).`, tip: () => `Press key <kbd>1</kbd> on your keyboard.`, hl: ['rcMode'], check: () => D.mode === 'C' },
      TAKEOFF,
      { title: 'Switch to Drone camera', text: () => touchSticksOn() ? 'Select <b>Drone camera</b> from <b>Views</b> to see through the lens.' : 'Choose <b>Drone camera</b> or press <kbd>C</kbd> to see through the lens.', tip: () => 'Open the view list and choose <b>Drone camera</b>.', say: () => ['Use Drone camera', touchSticksOn() ? 'Tap Views' : 'Press <kbd>C</kbd> to cycle views'], check: () => VIEW.mode === 'fpv' },
      { title: 'Climb to framing height', alt: 20, text: () => `Climb slowly to ${Math.round(U.d(15))}–${Math.round(U.d(35))} ${U.ud()}.`, tip: () => `Hold ${kb('thr', 1)} gently. Cine mode climbs at a steady ${U.s(1).toFixed(1)} ${U.us()}.`, check: () => relH() > 15 && relH() < 35, prog: () => `Height ${U.d(relH()).toFixed(1)} ${U.ud()}` },
      { title: 'Frame and shoot', text: () => `Aim at the village church (north-west) with ${kb('yaw', -1)}/${kb('yaw', 1)} and tilt <kbd>Q</kbd>/<kbd>E</kbd> (try Zoom <kbd>Z</kbd>!), then press <kbd>P</kbd>.`, tip: () => `Turn left (${kb('yaw', -1)}) until the church spire is centered on the crosshair, then press <kbd>P</kbd> or click the white shutter button.`, hl: ['rcShutter', 'rcDial'],
        hint: () => { const turn = turnTo(CHURCH.x - 3, CHURCH.z); return Math.abs(turn) > 4 * DEG ? [hint('yaw', Math.sign(turn))] : []; },
        say: () => { const off = Math.atan2(CHURCH.h * .6 - D.pos.y, Math.hypot(CHURCH.x - 3 - D.pos.x, CHURCH.z - D.pos.z)) / DEG - D.gimbal; return Math.abs(off) > 5 ? [off > 0 ? 'Tilt the camera up' : 'Tilt the camera down', off > 0 ? 'Hold <kbd>Q</kbd>' : 'Hold <kbd>E</kbd>'] : ['Now take the photo', 'Press <kbd>P</kbd>']; },
        check: () => L.st.photo },
      LAND_PAD(2)
    ]
  }
];

LESSONS.push(
  {
    id: 'street', title: 'Fly a street between towers', sum: 'Follow the middle of a busy avenue, duck under a cable your sensors cannot see, and keep clear of people.', view: 'chase', place: 'city',
    setup() { resetDrone(); setCourse([{ type: 'ring', x: 0, y: 6.5, z: -56, yaw: 0, r: 2.4 }, { type: 'ring', x: 0, y: 5.4, z: -86, yaw: 0, r: 2.1 }, { type: 'ring', x: 0, y: 13, z: -122, yaw: 0, r: 2.6 }, { type: 'ring', x: 0, y: 20, z: -168, yaw: 0, r: 2.8 }]); },
    steps: [
      TAKEOFF,
      ringStep(1, 'Line up with the avenue', () => `Climb to about ${Math.round(U.d(6))} ${U.ud()} and fly forward ${kb('pit', 1)} over the road, through ring 1.`, () => `Stay over the middle of the road. People walk on both pavements, and you never fly over people.`),
      ringStep(2, 'Under the cable', () => `A cable of lights hangs across the street. Your sensors cannot see it. Drop a little and pass <b>underneath</b>.`, () => `Ring 2 marks the safe height. Match it before you move forward.`),
      ringStep(3, 'Over the crossing', () => `Climb ${kb('thr', 1)} above the traffic lights and buses, then carry on through ring 3.`, () => `Stop first if you need to. Climb, then go forward.`),
      ringStep(4, 'Rooftop height', () => `Keep climbing up the street to ring 4.`, () => `Forward and up together is fine. Let go to stop.`),
      { title: 'Bring it home', text: () => `Hold <kbd>H</kbd> to return home, or fly back and land on the H.`, tip: () => `Return Home climbs above the obstacles first, then flies back by itself.`, land: true, check: () => !D.airborne && padDist() < 2.5, prog: () => `${U.d(padDist()).toFixed(0)} ${U.ud()} from the pad` }
    ]
  },
  {
    id: 'follow', title: 'Follow a moving car', sum: 'Track a car along the avenue at a steady distance, the way film crews do.', view: 'chase', place: 'city',
    setup() { resetDrone(); setCourse([]); L.st.car = null; },
    always() { // keep a marker over the chosen car; pick a new one when it leaves the avenue
      if (L.step !== 2) return; let c = L.st.car;
      if (!c || c.z < -470 || Math.abs(c.x) > 9) { c = L.st.car = CITY.cars.filter(k => k.kind !== 1 && k.x > 4 && k.x < 9 && k.z < -60 && k.z > -330).sort((a, b) => Math.abs(a.z - D.pos.z + 14) - Math.abs(b.z - D.pos.z + 14))[0] || c; }
      if (!c) return; if (!COURSE.items.length) setCourse([{ type: 'car', x: c.x, y: 8, z: c.z, manual: true }]);
      const it = COURSE.items[0]; it.def.x = c.x - 2; it.def.z = c.z + 13; it.def.y = 14.5; it.obj.position.set(c.x, 0, c.z);
      const far = Math.hypot(c.x - D.pos.x, c.z - D.pos.z); L.st.good = far > 6 && far < 26 && D.pos.y > 11.8 && D.pos.z > c.z; L.warn = L.step === 2 && !L.st.good ? (far >= 26 ? 'Too far back' : far <= 6 ? 'Too close' : D.pos.y <= 11.8 ? 'Higher, above the cables' : 'Stay behind the car') : '';
    },
    steps: [
      TAKEOFF,
      { title: 'Climb above the cables', alt: 14.5, text: () => `Climb to about ${Math.round(U.d(14))} ${U.ud()}. Light cables cross this street at ${Math.round(U.d(11))} ${U.ud()}.`, tip: () => `Hold ${kb('thr', 1)} and let go when Height reads ${Math.round(U.d(13))} to ${Math.round(U.d(18))} ${U.ud()}.`, check: () => relH() > 12.5 && relH() < 22, prog: () => `Height ${U.d(relH()).toFixed(1)} ${U.ud()}` },
      { title: 'Follow for 20 seconds', text: () => `Stay ${Math.round(U.d(8))} to ${Math.round(U.d(25))} ${U.ud()} behind the marked car. It stops at red lights, so you must too.`, tip: () => `Small forward pushes ${kb('pit', 1)} work better than full stick. Let go when the car slows.`, check: () => accum('f', L.st.good, 20) >= 20, prog: () => `${(L.st.f || 0).toFixed(1)} / 20 s on target` },
      { title: 'Bring it home', enter() { setCourse([]); }, text: () => `Nicely tracked. Hold <kbd>H</kbd> to return home, or fly back and land on the H.`, tip: () => `Return Home is the easy way back from here.`, land: true, check: () => !D.airborne && padDist() < 2.5, prog: () => `${U.d(padDist()).toFixed(0)} ${U.ud()} from the pad` }
    ]
  },
  {
    id: 'inspect', title: 'Inspect a building', sum: 'Hold a safe distance from a wall and photograph it at three heights, like a survey pilot.', view: 'chase', place: 'city',
    setup() { resetDrone(); setCourse([7, 14, 21].map((y, i) => ({ type: 'zone', x: 37.4, y, z: -8.5, r: 2, hy: 1.7, label: String(i + 1), manual: true }))); L.st.shots = 0; },
    onPhoto() { const it = COURSE.items[COURSE.next], face = Math.abs(wrapPi(D.yaw - Math.PI / 2)) < 16 * DEG; if (!it || !itemReached(it)) toast('Move into the marked zone first', 'warn'); else if (!face) toast('Turn to face the wall', 'warn'); else { targetReached(it); L.st.shots++; } },
    steps: [
      TAKEOFF,
      ...[0, 1, 2].map(i => ({ title: ['Photo one, low', 'Photo two, middle', 'Photo three, top'][i], face: Math.PI / 2, text: () => i ? `Climb ${kb('thr', 1)} straight up to marker ${i + 1} and take the next photo with <kbd>P</kbd>.` : `Fly right to marker 1, turn ${kb('yaw', 1)} to face the brick wall, then press <kbd>P</kbd>.`, tip: () => i ? `Only the height changes now. Keep off the other sticks.` : `The camera should look squarely at the wall. Switch to Drone camera with <kbd>C</kbd> to check.`, hl: ['rcShutter'], say: () => { const it = COURSE.items[COURSE.next]; return it && itemReached(it) && Math.abs(wrapPi(D.yaw - Math.PI / 2)) < 14 * DEG ? ['Now take the photo', 'Press <kbd>P</kbd>'] : null; }, check: () => L.st.shots > i, prog: () => `${L.st.shots} of 3 photos` })),
      LAND_PAD(2)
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
    showNudge('needCenter', touchSticksOn() ? `Let go of both sticks, then push ${kb('thr', 1)} to climb.` : `Let go of the keys to centre the sticks, then press ${kb('thr', 1)} to climb.`);
    return;
  }
  if (NUDGE.key === 'needCenter') hideNudge();
  const needsLift = L.cur && !D.locked && L.step > 0 && !(L.cur.id === 'hover' && (L.step < 2 || L.step > 3));
  if ((!L.cur || needsLift) && !COACH.active && !D.motors && !D.locked && !D.auto) {
    const trying = Math.hypot(STK.lx, STK.ly, STK.rx, STK.ry) > 0.22;
    if ((needsLift || trying) && NUDGE.key !== 'motorsOff') {
      showNudge('motorsOff',
        touchSticksOn() ? '<b>The motors are off.</b> Hold <b>Takeoff</b> on the left.'
          : `<b>The motors are off.</b> Hold <kbd>T</kbd> to take off.`,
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
  const action = (key, button, gp) => pad ? `<b>${gp}</b>` : touch ? `<b>${button}</b>` : `<kbd>${key}</kbd>`;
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
    if (D.airborne) return tell('return','Bring it home', `Hold ${action('H', 'Return', 'B')} for one second.`);
    if (D.motors) return tell('stop','Stop the motors', `Hold ${stick('thr',-1)} until the propellers stop.`, hint('thr',-1));
    return;
  }
  if (!D.airborne) return tell(st ? 'retry' : 'takeoff', st ? 'Take off again' : 'Lift off', `Hold ${action('T', 'Takeoff', 'Start')} for one second.`);
  if (st === 0 || st === 1) {
    tell('hover', 'Hover in place', pad || touch ? 'Let go of both sticks.' : 'Release the keys to hold steady.');
    ring.style.setProperty('--p', (COACH.hoverT / 2.5).toFixed(3));
    put($('#coachRingTxt'), `${Math.max(0, 2.5 - COACH.hoverT).toFixed(1)}s`);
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
  if (Math.abs(vy) > .36 || Math.abs(INP.thr) > .14) return tell('coast', 'Level off', 'Let go to hold your height.');
  const dx = target.x - D.pos.x, dz = target.z - D.pos.z;
  const turn = wrapPi(Math.atan2(dx, -dz) - D.yaw), distance = Math.hypot(dx, dz);
  const tolerance = clamp(Math.atan2(1.95, distance), 3 * DEG, 22 * DEG);
  // Allow time to release a turn and settle before asking for forward motion.
  // Near the gate the centre can swing sideways even on a good approach.
  const spinning = Math.abs(D.yawRate);
  const approaching = turn * D.yawRate > 0 && Math.abs(turn) < spinning * .45 + tolerance * .52;
  if ((COACH.cue === 'align' && (spinning > .025 || Math.abs(INP.yaw) > .08)) || (spinning > .04 && approaching)) {
    return tell('align', 'Stop turning', 'Let go to face the ring.');
  }
  if (Math.abs(turn) > tolerance && distance > 1.6 && !(distance < 4 && Math.abs(turn) < 1.25 && Math.abs(Math.sin(turn)) * distance < 2)) {
    const d = Math.sign(turn);
    return tell(d > 0 ? 'right' : 'left', 'Turn ' + (d > 0 ? 'right' : 'left') + ' to the ring', `${pad || touch ? 'Push' : 'Hold'} ${stick('yaw', d)}.`, hint('yaw',d));
  }
  return tell('forward', 'Fly through the ring', `${pad || touch ? 'Push' : 'Hold'} ${stick('pit',1)}.`, hint('pit',1));
}
function completeCoach() {
  exitCoach(); S.coachDone = true; saveS();
  sfx.done(); say('First flight complete');
  APP.paused = true;
  showModal({
    eyebrow: 'First flight complete', title: 'Your first landing',
    body: `<p>You hovered, flew through the ring and landed. Next, try the remote controls with the motors locked.</p>${notKept()}`,
    buttons: [
      { label: 'Start lesson 1', cls: 'primary', fn: () => startLesson('remote') },
      { label: 'Fly on my own', fn: () => { resetDrone(); APP.paused = false; toast('Free flight', 'ok'); } },
      { label: 'Menu', fn: () => toggleMenu(true) }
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
const SAY = { thr: ['Come down', 'Climb'], yaw: ['Turn left', 'Turn right'], pit: ['Fly backward', 'Fly forward'], rol: ['Slide left', 'Slide right'] };
const _aim = new V3();
function steerHint(x, y, z, nose, slackH, slackV) {
  // Aim from where the aircraft will be in a moment, so the advice to let go comes in time to coast in.
  const look = D.gps ? .75 : 1.5, ex = x - D.pos.x - D.vel.x * look, ez = z - D.pos.z - D.vel.z * look, ey = y == null ? 0 : y - D.pos.y - D.vel.y * .5, far = Math.hypot(ex, ez);
  if (Math.abs(ey) > slackV) return [hint('thr', Math.sign(ey))];
  if (far < slackH) return [];
  if (nose && Math.hypot(x - D.pos.x, z - D.pos.z) > 3) { const turn = wrapPi(Math.atan2(x - D.pos.x, -(z - D.pos.z)) - D.yaw - D.yawRate * .35); return Math.abs(turn) > 16 * DEG ? [hint('yaw', Math.sign(turn))] : [hint('pit', 1)]; }
  const f = ex * Math.sin(D.yaw) - ez * Math.cos(D.yaw), r = ex * Math.cos(D.yaw) + ez * Math.sin(D.yaw);
  return [Math.abs(f) >= Math.abs(r) ? hint('pit', Math.sign(f)) : hint('rol', Math.sign(r))];
}
function autoHint(s) {
  if (!D.airborne || D.auto) return [];
  const it = COURSE.items[COURSE.next], nose = COURSE_INFO[L.cur.id].nose;
  if (s.down) return [hint('thr', -1)];
  if (s.alt) return steerHint(D.pos.x, D.home.y + s.alt, D.pos.z, false, 99, .45);
  if (s.land) { const far = padDist(); return far > .7 ? steerHint(0, far > 8 && COURSE_INFO[L.cur.id].clear > relH() + 1 ? D.home.y + COURSE_INFO[L.cur.id].clear : far > 6 && relH() < 2 ? D.home.y + 3 : null, 0, nose && far > 5, .45, .8) : [hint('thr', -1)]; }
  if (!it) return [];
  const t = it.def;
  if (s.face != null) { const at = Math.hypot(t.x - D.pos.x, t.z - D.pos.z) < t.r * .7, turn = wrapPi(s.face - D.yaw - D.yawRate * .35); if (at && Math.abs(turn) > 8 * DEG) return [hint('yaw', Math.sign(turn))]; }
  if (t.type === 'pad') { const far = padDist(t.x, t.z), g = groundAt(t.x, t.z); return far > .7 ? steerHint(t.x, D.pos.y < g + 3 ? g + 5 : null, t.z, false, .4, .8) : [hint('thr', -1)]; }
  if (t.type === 'car') return steerHint(t.x, t.y, t.z, false, 3.5, 2);
  return steerHint(t.x, t.y, t.z, nose, t.type === 'ring' ? .4 : t.r * .45, t.type === 'ring' ? .8 : t.hy * .55);
}
const coachSticks = [...document.querySelectorAll('#lSticks svg')].map(e => ({ e, s: e.dataset.s, k: e.querySelector('.k'), t: e.querySelector('.t'), key: '' }));
function updateStickCoach() {
  const box = $('#lSticks'), step = L.cur.steps[L.step];
  const button = rcGhost.length || !D.airborne || D.auto ? null : step.say?.();
  // Avoid asking for a hover while a mode, lens or shutter action is due.
  const show = S.hints && !D.auto && !!(rcGhost.length || button || (D.airborne && !step.hl && !step.say));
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
  const one = h => { const ax = h.s.toLowerCase() + (h.x ? 'x' : 'y'), dir = h.x || h.y, fn = Object.keys(MAPS[S.stickMode]).find(k => MAPS[S.stickMode][k] === ax); return [SAY[fn][dir > 0 ? 1 : 0], `${h.s === 'L' ? 'Left' : 'Right'} stick ${kb(fn, dir)}`, kb(fn, dir)]; };
  if (rcGhost.length > 1 && rcGhost[0].x && rcGhost[0].y) say = ['Both sticks down and in', touchSticksOn() ? '' : '<kbd>S</kbd><kbd>D</kbd> with <kbd>↓</kbd><kbd>←</kbd>'];
  else if (rcGhost.length > 1) { const [a, b] = rcGhost.map(one); say = [`${a[0]}, ${b[0].toLowerCase()}`, `Together: ${a[2]} ${b[2]}`]; }
  else if (rcGhost.length) say = one(rcGhost[0]);
  else if (button) say = [button[0], lessonCopy(button[1])];
  else say = D.gps ? ['Let go of the sticks', 'GPS brakes and holds the spot'] : ['Small, early taps', 'Nothing brakes for you here'];
  const html = `${say[0]}<small>${say[1]}</small>`; if (updateStickCoach.html !== html) $('#lSay').innerHTML = updateStickCoach.html = html;
}

/* ---------- lesson runtime ---------- */
function startLesson(id) {
  const les = LESSONS.find(l => l.id === id); if (!les) return;
  exitCoach(); exitRace(); hideNudge();
  L.crashes = L.last === id && L.retry ? L.crashes : 0; L.retry = false; L.last = id;
  L.cur = les; L.step = 0; L.t = 0; L.st = {}; L.warn = ''; L.hints = 0;
  goPlace(les.place || 'valley'); setCourse([]); les.setup(); setView(les.view || 'chase', true);
  APP.started = true; applyLayout(); closeMenu(); updateCamRail(); enterStep();
  $('#lesson').hidden = false; $('#lTitle').textContent = les.title;
  $('#toasts').replaceChildren();
}
function restartLesson() { if (L.cur) startLesson(L.cur.id); }
function exitLesson() { $('#app').classList.remove('remote-lesson'); if (L.cur?.locked) { D.locked = false; APP.rcOverride = null; } if (L.cur?.gps === false) { D.gps = true; D.hold = null; } L.cur = null; $('#lesson').hidden = true; $('#lCscWrap').hidden = true; $('#lHintWrap').hidden = true; setCourse([]); rcHl = []; rcGhost = []; applyLayout(); }
function enterStep() { const s = L.cur.steps[L.step]; L.st.stepT = 0; L.st.hintShown = L.st.open = false; s.enter?.(); renderLesson(); setBrief(false); }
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
function renderLesson() {
  updateCamRail(); hud.t = 0;
  const n = L.cur.steps.length, s = L.cur.steps[L.step];
  $('#lDots').innerHTML = L.cur.steps.map((_, i) => `<i class="${i < L.step ? 'done' : i === L.step ? 'cur' : ''}${i === L.step - 1 ? ' fresh' : ''}"></i>`).join('');
  $('#lNum').textContent = `Lesson ${LESSONS.indexOf(L.cur) + 1}, step ${L.step + 1} of ${n}`;
  const stepBox = $('#lStep'); if (L.drawn !== s) { L.drawn = s; stepBox.style.animation = 'none'; void stepBox.offsetWidth; stepBox.style.animation = ''; }
  let title = s.title;
  if (touchSticksOn()) {
    if (L.cur.id === 'remote') title = ['Select Normal at the top', 'Push the stick up', 'Pull the stick down', 'Turn left and right', 'Move forward and back', 'Slide left and right', 'Tilt below −45°', 'Tap Level', 'Tap Hover to brake'][L.step] || title;
    else if (s === TAKEOFF) title = 'Hold Takeoff for 1 second';
    else if (title === 'Switch to Cine mode') title = 'Select Cine at the top';
    else if (title === 'Switch to Drone camera') title = 'Choose Drone camera in Views';
  }
  $('#lStep').innerHTML = `<div class="stt">${title}</div><p>${lessonCopy(s.text())}</p>`;
  rcHl = typeof s.hl === 'function' ? s.hl() : s.hl || []; rcGhost = s.hint ? s.hint() : [];
  $('#lHintWrap').hidden = true;
  $('#lHintText').hidden = true;
  $('#btnHint').hidden = false;
  const showCsc = L.cur.id === 'hover' && L.step <= 1 && !D.motors;
  $('#lCscWrap').hidden = !showCsc;
  $('#btnCscAssist').textContent = 'Start motors';
  $('#lesson').scrollTop = 0;
  $('#lCscBar').style.width = '0%';
}
$('#btnCscAssist').addEventListener('click', () => APP.startCSCAssist());
$('#btnHint').addEventListener('click', () => {
  if (!L.cur) return;
  const s = L.cur.steps[L.step];
  L.st.hintShown = L.st.open = true; setBrief(false); L.hints++;
  $('#btnHint').hidden = true;
  $('#lHintText').innerHTML = s.tip ? lessonCopy(s.tip()) : `Take your time. Small taps work best, and letting go of the sticks brakes for you.`;
  $('#lHintText').hidden = false;
  if (!rcHl.length) rcHl = ['wellL', 'wellR'];
});
function updateLesson(dt) {
  if (!L.cur || D.crashed) return;
  L.dt = dt; L.t += dt; L.st.stepT += dt; L.warn = ''; L.bar = null;
  L.cur.always?.(dt); if (WORLD.city && CITY.over > .35) L.st.over = (L.st.over || 0) + dt;
  const s = L.cur.steps[L.step];
  // If a learner shuts the motors off before lifting, offer the same
  // motor-start button again rather than leaving a dead throttle prompt.
  if (L.cur.id === 'hover' && L.step === 1 && !D.motors) { L.step = 0; enterStep(); return; }
  const showCsc = (L.cur.id === 'hover' && L.step <= 1 && !D.motors) || D.cscProg > 0.01;
  $('#lCscWrap').hidden = !showCsc;
  if (showCsc) $('#lCscBar').style.width = `${Math.round(clamp(D.cscProg, 0, 1) * 100)}%`;
  if (L.st.stepT > 12 && !L.st.hintShown && $('#lHintWrap').hidden) {
    $('#lHintWrap').hidden = false;
  }
  if (s.check()) {
    L.step++; sfx.ding();
    if (L.step >= L.cur.steps.length) { completeLesson(); return; }
    enterStep(); const card = $('#lesson'); card.classList.remove('pass'); void card.offsetWidth; card.classList.add('pass');
  } else rcGhost = s.hint ? s.hint() : autoHint(s);
  const bar = $('#lBar'), showBar = L.bar != null && L.bar > 0; bar.hidden = !showBar; if (showBar) bar.firstElementChild.style.transform = `scaleX(${L.bar.toFixed(3)})`;
  if (COMPACT.matches && D.airborne && L.st.stepT > 7 && !L.st.open && !$('#lesson').classList.contains('brief')) setBrief(true);
  const p = s.prog?.() || L.cur.prog?.() || '';
  put($('#lProg'), p); put($('#lWarn'), L.warn || '');
}
function completeLesson() {
  const les = L.cur, idx = LESSONS.indexOf(les), t = L.t;
  const info = COURSE_INFO[les.id], off = padDist(), quick = t <= info.par, over = L.st.over || 0, neat = info.people ? over < 1 : info.free ? !L.hints : off <= .6;
  const earned = 1 + quick + neat, had = S.best[les.id], isBest = !had || t < had;
  S.done[les.id] = true; S.best[les.id] = Math.min(S.best[les.id] || 1e9, t); (S.stars ||= {})[les.id] = Math.max(S.stars[les.id] || 0, earned); saveS(); sfx.done(); say('Lesson complete');
  const next = LESSONS[idx + 1], goal = (on, name, val) => `<li class="${on ? 'on' : ''}">${icon(on ? 'check' : 'close')}<span>${name}</span><b>${val}</b></li>`;
  APP.paused = true; if (earned === 3 || had && isBest) UI.confetti();
  showModal({
    eyebrow: `Lesson ${idx + 1} complete`, title: les.title,
    body: `${UI.stars(earned)}<ul class="goals">${goal(true, 'Finish every step', les.prog ? les.prog().replace(/ of the time/, '') : L.crashes ? `${L.crashes} ${L.crashes === 1 ? 'retry' : 'retries'}` : 'Done')}${goal(quick, `Under ${fmtT(info.par)}`, fmtT(t) + (had && isBest ? ', your best' : ''))}${info.people ? goal(neat, 'Stay clear of people', neat ? 'Clear' : `${over.toFixed(0)} s overhead`) : info.free ? goal(neat, 'Without a hint', neat ? 'Done' : 'Hint used') : goal(neat, `Land within ${U.d(.6).toFixed(1)} ${U.ud()} of the H`, `${U.d(off).toFixed(2)} ${U.ud()}`)}</ul>
      ${next ? `<div class="nextup">${MANEUVERS[next.id]}<div><small>Next, ${{ valley: 'at the airfield', lake: 'at the lake', city: 'downtown' }[next.place || 'valley']}</small><b>${next.title}</b></div></div>` : ''}${notKept()}`,
    buttons: [next ? { label: 'Next lesson', cls: 'primary', fn: () => withPlace(next.place || 'valley', () => startLesson(next.id)) } : { label: 'Fly the time trial', cls: 'primary', fn: startRace }, { label: earned < 3 ? 'Try for 3 stars' : 'Fly it again', fn: () => startLesson(les.id) }, { label: 'Menu', fn: () => { exitLesson(); toggleMenu(true); } }]
  });
  if (stillMenu.matches) $('#modal .mv')?.pauseAnimations?.();
  exitLesson();
}
function startFree() { exitLesson(); exitCoach(); exitRace(); hideNudge(); goPlace(S.place); resetDrone(); setView('chase', true); APP.started = true; applyLayout(); closeMenu(); updateCamRail();  }
