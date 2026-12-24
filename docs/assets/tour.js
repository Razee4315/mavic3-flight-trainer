// Home page: footage tabs, the interactive stick demo, simulator previews and scroll reveals.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
document.documentElement.classList.add('js');

/* Keep preview video off the network until the visitor asks to watch it. */
const reel = $('#reel'), tabs = $$('.reel-tabs [data-clip]'), play = $('#reel-play');
const scene = $('#scene'), free = $('#free-flight'), folder = new URL('../video/', scene.src);
const playShape = play.querySelector('path').getAttribute('d');
let clip = tabs[0].dataset.clip;
function playback(active) {
  play.title = active ? 'Pause flight preview' : 'Play flight preview';
  play.setAttribute('aria-label', play.title);
  play.querySelector('path').setAttribute('d', active ? 'M6 5h4v14H6zm8 0h4v14h-4z' : playShape);
}
function stopPreview() {
  reel.pause();
  reel.classList.remove('show');
  playback(false);
}
tabs.forEach(button => button.onclick = () => {
  stopPreview();
  clip = button.dataset.clip;
  for (const item of tabs) item.setAttribute('aria-pressed', item === button);
  scene.src = button.querySelector('img').src;
  const url = new URL(free.href);
  url.searchParams.set('place', clip);
  free.href = url.href;
  free.setAttribute('aria-label', 'Free flight at ' + button.textContent);
});
play.onclick = () => {
  if (!reel.paused) { reel.pause(); return; }
  const src = new URL(clip + '.mp4', folder).href;
  if (reel.src !== src || reel.error) reel.src = src;
  reel.play().catch(error => { if (error.name !== 'AbortError') stopPreview(); });
};
reel.onplaying = () => { if (!reel.paused) { reel.classList.add('show'); playback(true); } };
reel.onpause = () => playback(false);
reel.onended = reel.onerror = stopPreview;
document.addEventListener('visibilitychange', () => { if (document.hidden) reel.pause(); });
new IntersectionObserver(([e]) => { if (!e.isIntersecting) reel.pause(); }).observe(reel);
$('.reel-tabs').hidden = false;

/* ---------- two sticks and a line-drawn drone ---------- */
{
  const canvas = $('#stage'), c = canvas.getContext('2d'), pads = {}, keys = new Set(), stick = { L: [0, 0], R: [0, 0] };
  const d = { x: 0, z: 0, y: 1.5, yaw: 0, vx: 0, vz: 0, vy: 0, vr: 0, pitch: 0, roll: 0, spin: 0 };
  let idle = 9, script = 0, near = false, last = 0;
  const moves = Object.fromEntries($$('#moves li').map(li => [li.dataset.m, li]));
  // With nobody touching it, the demo works through the four movements one by one.
  const demo = [[1.3, 'L', 0, .8], [.8], [1.2, 'L', 0, -.7], [.9], [1.6, 'L', .7, 0], [.8], [1.4, 'R', 0, .8], [1.2], [1.3, 'R', 0, -.8], [1.2], [1.2, 'R', .8, 0], [1.1], [1.2, 'R', -.8, 0], [1.4]];
  const total = demo.reduce((s, m) => s + m[0], 0);
  for (const el of $$('.pad')) {
    const s = el.dataset.pad, knob = el.querySelector('i'); pads[s] = { el, knob, held: false };
    const move = e => { const r = el.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .62), y = -(e.clientY - r.top - R) / (R * .62); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick[s] = [x, y]; idle = 0; };
    el.onpointerdown = e => { el.setPointerCapture(e.pointerId); pads[s].held = true; move(e); };
    el.onpointermove = e => pads[s].held && move(e);
    el.onpointerup = el.onpointercancel = () => { pads[s].held = false; stick[s] = [0, 0]; };
    el.onkeydown = e => { if (/^(Key[WASD]|Arrow)/.test(e.code)) { e.preventDefault(); keys.add(e.code); idle = 0; } };
    el.onkeyup = e => keys.delete(e.code); el.onblur = () => keys.clear();
  }
  const rotor = Array.from({ length: 28 }, (_, i) => [Math.cos(i / 28 * 6.2832), Math.sin(i / 28 * 6.2832)]);
  const arms = [[-.92, -.72], [.92, -.72], [-.80, .78], [.80, .78]];
  function draw(now) {
    if (near) requestAnimationFrame(draw);
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; idle += dt;
    const k = code => keys.has(code) ? 1 : 0;
    if (keys.size) { stick.L = [k('KeyD') - k('KeyA'), k('KeyW') - k('KeyS')]; stick.R = [k('ArrowRight') - k('ArrowLeft'), k('ArrowUp') - k('ArrowDown')]; idle = 0; }
    else { if (!pads.L.held) stick.L = [0, 0]; if (!pads.R.held) stick.R = [0, 0]; }
    if (idle > 2.2 && !calm.matches && !pads.L.held && !pads.R.held && !canvas.parentNode.contains(document.activeElement)) { script = (script + dt) % total; let t = script; for (const m of demo) { if (t < m[0]) { if (m[1]) { const e = Math.sin(Math.PI * Math.min(1, t / m[0])) ** .6; stick[m[1]] = [m[2] * e, m[3] * e]; } break; } t -= m[0]; } }
    const [yaw, thr] = stick.L, [rol, pit] = stick.R, ease = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r));
    // The same idea as the simulator: lean first, accelerate because of the lean, level out to stop.
    d.vr = ease(d.vr, yaw * 1.7, 7); d.yaw += d.vr * dt; d.vy = ease(d.vy, thr * 1.7, 5); d.y = Math.min(3.1, Math.max(.55, d.y + d.vy * dt));
    const sy = Math.sin(d.yaw), cy = Math.cos(d.yaw), f = d.vx * sy + d.vz * cy, r = d.vx * cy - d.vz * sy;
    d.pitch = ease(d.pitch, Math.max(-.5, Math.min(.5, (pit * 6 - f) * .16)), 7); d.roll = ease(d.roll, Math.max(-.5, Math.min(.5, (rol * 6 - r) * .16)), 7);
    const af = d.pitch * 11, ar = d.roll * 11; d.vx += (sy * af + cy * ar) * dt; d.vz += (cy * af - sy * ar) * dt; d.x += d.vx * dt; d.z += d.vz * dt; d.spin += dt * 22;
    if (idle > 1.2) d.y = ease(d.y, 1.5, .5);
    moves.thr.classList.toggle('on', Math.abs(thr) > .2); moves.yaw.classList.toggle('on', Math.abs(yaw) > .2); moves.pit.classList.toggle('on', Math.abs(pit) > .2); moves.rol.classList.toggle('on', Math.abs(rol) > .2);
    for (const s of ['L', 'R']) pads[s].knob.style.transform = `translate(${stick[s][0] * 82}%,${-stick[s][1] * 82}%)`;

    const box = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    // A camera behind and above. The ground slides underneath instead of the drone leaving the frame.
    const tall = W < H, cam = { y: 3.4, z: -6.6 }, F = (tall ? .98 : 1.02) * Math.min(W, H * 1.25), tilt = .30, ct = Math.cos(tilt), st = Math.sin(tilt);
    const P = (x, y, z) => { const Y = y - cam.y, Z = z - cam.z, v = Y * ct + Z * st, w = Z * ct - Y * st; return w < .3 ? null : [W / 2 + x / w * F, H * (tall ? .40 : .43) - v / w * F, w]; };
    c.clearRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round';
    const line = (a, b) => { const p = P(...a), q = P(...b); if (p && q) { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); } };
    for (let i = -9; i <= 9; i++) { const gx = i * 1.5 - ((d.x % 1.5) + 1.5) % 1.5, gz = i * 1.5 + 6 - ((d.z % 1.5) + 1.5) % 1.5; c.lineWidth = 1.2 * dpr; c.strokeStyle = `rgba(150,196,226,${.20 * (1 - Math.abs(i) / 10)})`; line([gx, 0, -4.8], [gx, 0, 19]); c.strokeStyle = `rgba(150,196,226,${.22 * Math.max(0, 1 - Math.abs(gz - 2) / 17)})`; line([-13, 0, gz], [13, 0, gz]); }
    { // landing pad, left behind as you fly
      c.strokeStyle = '#ff913e'; c.lineWidth = 3 * dpr; c.beginPath(); let on = false; for (const [a, b] of [...rotor, rotor[0]]) { const p = P(a * 1.15 - d.x, 0, b * 1.15 - d.z); if (!p) { on = false; continue; } on ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); on = true; } c.stroke(); }
    { const p = P(0, 0, 0), s = F / p[2]; c.fillStyle = `rgba(2,10,17,${.55 - d.y * .11})`; c.beginPath(); c.ellipse(p[0], p[1], s * (1.05 + d.y * .10), s * (.40 + d.y * .04), 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.24)'; c.setLineDash([4 * dpr, 7 * dpr]); c.lineWidth = 1.4 * dpr; line([0, 0, 0], [0, d.y - .25, 0]); c.setLineDash([]); }
    const cp = Math.cos(d.pitch), sp = Math.sin(d.pitch), cr = Math.cos(d.roll), sr = Math.sin(d.roll);
    const B = (x, y, z) => { let X = x * cr + y * sr, Y = -x * sr + y * cr, Z = z; const Y2 = Y * cp - Z * sp, Z2 = Y * sp + Z * cp; return P(X * cy + Z2 * sy, d.y + Y2, -X * sy + Z2 * cy); };
    const poly = (pts, fill, stroke, w) => { const q = pts.map(p => B(...p)); if (q.some(v => !v)) return; c.beginPath(); q.forEach((v, i) => i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1])); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = w * dpr; c.stroke(); } };
    const bar = (a, b, w, col) => { const p = B(...a), q = B(...b); if (!p || !q) return; c.strokeStyle = col; c.lineWidth = w * F / p[2]; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); };
    arms.forEach(([x, z], i) => { bar([Math.sign(x) * .2, .02, -z * .35], [x, .04, -z], .075, '#7d8890'); bar([x, .04, -z], [x * 1.02, i < 2 ? -.42 : -.26, -z], .06, '#59636b'); });
    poly([[-.24, -.12, .55], [.24, -.12, .55], [.27, -.12, -.55], [-.27, -.12, -.55]], '#3b444b'); poly([[-.24, -.12, -.55], [.24, -.12, -.55], [.22, .15, -.55], [-.22, .15, -.55]], '#59646c');
    for (const s of [-1, 1]) poly([[s * .26, -.12, .55], [s * .27, -.12, -.55], [s * .2, .15, -.55], [s * .18, .13, .5]], '#6d7880'); poly([[-.18, .13, .5], [.18, .13, .5], [.21, .16, -.55], [-.21, .16, -.55]], '#9aa5ac', '#c9d2d7', 1);
    for (let i = 0; i < 4; i++) poly([[-.09 + i * .05, .165, -.42], [-.06 + i * .05, .165, -.42], [-.06 + i * .05, .165, -.38], [-.09 + i * .05, .165, -.38]], '#55ec92');
    arms.forEach(([x, z], i) => { poly(rotor.map(([a, b]) => [x + a * .52, .15, -z + b * .52]), 'rgba(190,212,226,.13)', 'rgba(255,164,96,.75)', 1.6); const a = d.spin * (i % 3 ? 1 : -1) + i; bar([x - Math.cos(a) * .48, .15, -z - Math.sin(a) * .48], [x + Math.cos(a) * .48, .15, -z + Math.sin(a) * .48], .035, 'rgba(230,240,246,.5)'); const led = B(x * 1.02, i < 2 ? -.1 : -.05, -z); if (led) { const col = i < 2 ? '255,70,56' : '84,240,140', R = F / led[2] * .16, g = c.createRadialGradient(led[0], led[1], 0, led[0], led[1], R); g.addColorStop(0, `rgba(${col},.95)`); g.addColorStop(.25, `rgba(${col},.45)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(led[0] - R, led[1] - R, R * 2, R * 2); } });
  }
  new IntersectionObserver(([e]) => { const was = near; near = e.isIntersecting; if (near && !was) { last = performance.now(); requestAnimationFrame(draw); } }, { rootMargin: '80px' }).observe(canvas);
}

/* ---------- simulator previews ---------- */
const previews = $$('.views button'), shot = $('#tour-image');
for (const button of previews) button.onclick = () => {
  for (const item of previews) item.setAttribute('aria-pressed', item === button);
  const url = new URL('../img/' + button.dataset.image + '.webp', folder);
  shot.src = url; shot.alt = button.textContent + ' in the simulator';
  if (!calm.matches) shot.animate([{ opacity: .2, transform: 'scale(1.015)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.75,.2,1)' });
};

/* ---------- reveals ---------- */
const late = $$('.try-copy, .where h2, .places a, .course-head, .tour > *');
$$('.places a').forEach((a, i) => a.style.setProperty('--d', i * .09 + 's'));
const eye = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); eye.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
late.forEach(el => { el.classList.add('rise'); eye.observe(el); });
if (calm.matches) $$('.mv').forEach(s => s.pauseAnimations?.());
