// "Try both sticks": a drone seen from above, flown over an aerial photo of the training field with two sticks.
// The markup comes from site/controls.py (demo). Without this script the photo, the sticks and the key caps still explain themselves.
//   .fly[data-say]        the sentences, in the page's language
//   .field --span         metres across the picture; --floor: metres behind the pad at its lower edge
//   .stick[data-pad=L|R]  Mode 2: left stick climbs and turns, right stick flies forward, back and sideways
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
const KEYS = { KeyW: ['L', 1, 1], KeyS: ['L', 1, -1], KeyA: ['L', 0, -1], KeyD: ['L', 0, 1], ArrowUp: ['R', 1, 1], ArrowDown: ['R', 1, -1], ArrowLeft: ['R', 0, -1], ArrowRight: ['R', 0, 1] };

for (const box of document.querySelectorAll('.fly')) {
  const $ = s => box.querySelector(s), field = $('.field'), craft = $('.craft'), shade = $('.shade'), says = $('.says b'), read = $('.says .mono'), turn = $('.turn'), say = JSON.parse(box.dataset.say);
  const stick = { L: [0, 0], R: [0, 0] }, held = {}, keys = new Set(), knobs = {}, moves = [...box.querySelectorAll('.moves li')];
  const d = { x: 0, z: -7, h: 2, yaw: 0, vx: 0, vz: 0, vh: 0, vr: 0, pitch: 0, roll: 0 };
  let run = 0, last = 0, goal = null, told = '', wide = 0, tall = 0, rotorRadius = 0, span = 46, floor = 4;
  const size = () => { const c = getComputedStyle(field); wide = field.clientWidth; tall = field.clientHeight; rotorRadius = craft.offsetWidth / Math.SQRT2; span = +c.getPropertyValue('--span'); floor = +c.getPropertyValue('--floor'); };
  const wake = () => { if (!run) { last = performance.now(); run = requestAnimationFrame(tick); } };

  for (const pad of box.querySelectorAll('.stick')) {
    const id = pad.dataset.pad; knobs[id] = pad.querySelector('i');
    const move = e => { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .62), y = (r.top + R - e.clientY) / (R * .62); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick[id] = [x, y]; wake(); };
    pad.tabIndex = 0; pad.setAttribute('role', 'application'); pad.setAttribute('aria-label', pad.dataset.label);
    pad.onpointerdown = e => {
      if (held[id] !== undefined) return;
      pad.setPointerCapture(e.pointerId); held[id] = e.pointerId; move(e);
    };
    pad.onpointermove = e => { if (held[id] === e.pointerId) move(e); };
    pad.onpointerup = pad.onpointercancel = pad.onlostpointercapture = e => {
      if (held[id] === e.pointerId) { delete held[id]; stick[id] = [0, 0]; }
    };
    pad.onkeydown = e => { if (KEYS[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); keys.add(e.code); wake(); } };
    pad.onkeyup = e => keys.delete(e.code); pad.onblur = () => keys.clear();
  }
  turn.onclick = () => { goal = Math.cos(d.yaw) > 0 ? Math.PI : 0; wake(); };

  function sentence(thr, yaw, pit, rol) {
    const facing = Math.cos(d.yaw) < -.5, big = [['rol', rol], ['pit', pit], ['yaw', yaw], ['thr', thr]].filter(m => Math.abs(m[1]) > .25).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    if (!big) return Math.hypot(d.vx, d.vz) > .6 ? say.brake : say.hover;
    return (facing && say.facing[big[0]] || say[big[0]])[big[1] > 0 ? 1 : 0];
  }
  function draw() {
    if (!wide || !tall) return;
    // Allow for the full diagonal at any heading, including after a resize or a climb.
    const px = wide / span, k = 1 + d.h * .035, edge = rotorRadius * k + 2;
    const side = Math.max(0, wide / 2 - edge) / px, end = Math.min(tall / 2, edge) / px;
    const xLimit = clamp(d.x, -side, side), zLimit = clamp(d.z, floor - tall / px + end, floor - end);
    if (xLimit !== d.x) { d.x = xLimit; d.vx = 0; }
    if (zLimit !== d.z) { d.z = zLimit; d.vz = 0; }
    const x = wide / 2 + d.x * px, y = tall - (floor - d.z) * px, turnOf = `rotate(${d.yaw - Math.PI / 2}rad)`;   // the picture's nose points right
    craft.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${k}) perspective(500px) rotate(${d.yaw}rad) rotateX(${d.pitch}rad) rotateY(${d.roll}rad) rotate(-90deg)`;
    shade.style.transform = `translate(${x + d.h * 3.2}px,${y + d.h * 5}px) translate(-50%,-50%) ${turnOf} scale(${1 + d.h * .012})`; shade.style.filter = `brightness(0) blur(${(1 + d.h * .55).toFixed(1)}px)`; shade.style.opacity = clamp(.5 - d.h * .025, .16, .5);
    read.textContent = `${say.height} ${d.h.toFixed(1)} ${say.unit}`;
    for (const id of ['L', 'R']) knobs[id].style.transform = `translate(${stick[id][0] * 92}%,${-stick[id][1] * 92}%)`;
  }
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    for (const id of ['L', 'R']) if (held[id] === undefined) { const v = [0, 0]; for (const c of keys) if (KEYS[c][0] === id) v[KEYS[c][1]] += KEYS[c][2]; stick[id] = v; }
    const [yaw, thr] = stick.L, [rol, pit] = stick.R, ease = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r));
    if (Math.abs(yaw) > .1) goal = null;
    let spin = yaw * 1.6; if (goal !== null) { const off = ((goal - d.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI; spin = clamp(off * 3, -1.8, 1.8); if (Math.abs(off) < .01) goal = null; }
    d.vr = ease(d.vr, spin, 8); d.yaw += d.vr * dt; d.vh = ease(d.vh, thr * 3, 6); d.h = clamp(d.h + d.vh * dt, .5, 12);
    // Lean first, gather speed because of the lean, level out to stop: the same order as in the simulator.
    const s = Math.sin(d.yaw), c = Math.cos(d.yaw), f = d.vx * s - d.vz * c, r = d.vx * c + d.vz * s, top = 6;
    d.pitch = ease(d.pitch, clamp((pit * top - f) * .16, -.42, .42), 7); d.roll = ease(d.roll, clamp((rol * top - r) * .16, -.42, .42), 7);
    const af = d.pitch * 11, ar = d.roll * 11; d.vx += (s * af + c * ar) * dt; d.vz += (-c * af + s * ar) * dt; d.x += d.vx * dt; d.z += d.vz * dt;
    for (const li of moves) li.classList.toggle('on', Math.abs({ yaw, thr, rol, pit }[li.dataset.m]) > .25);
    const text = sentence(thr, yaw, pit, rol); if (text !== told) says.textContent = told = text;
    const back = Math.cos(goal ?? d.yaw) > 0; if (turn.dataset.back !== String(back)) { turn.dataset.back = back; turn.textContent = back ? say.turn[0] : say.turn[1]; }
    draw();
    const busy = keys.size || held.L !== undefined || held.R !== undefined || goal !== null || Math.hypot(d.vx, d.vz, d.vh, d.vr) > .02 || Math.abs(d.pitch) + Math.abs(d.roll) > .004;
    run = busy ? requestAnimationFrame(tick) : 0;
  }
  if (!matchMedia('(any-hover:hover)').matches) says.textContent = say.touch;   // no keys to use
  size(); draw(); box.classList.add('live'); $('.deck').classList.add('live');
  new ResizeObserver(() => { size(); if (!run) draw(); }).observe(field);
}
