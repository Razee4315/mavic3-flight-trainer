/* Pedestrians: six people made in Blender from MakeHuman's CC0 bodies and clothes, each at three levels of detail.
   Everyone shares one picture. A second picture says which threads belong to jacket, trousers, skin, hair, shirt or shoes, so
   each person gets a dye of their own. Bones live in a small table on the graphics card, so 170 people cost a few draw calls. */
/* ---------- how people move: every pose is worked out once per figure when the model loads, then stored as a small table of
   bone matrices that the graphics card reads. Joints are in metres, feet at y = 0, facing -Z. ---------- */
const GAIT = { // L is the person's own left, which is -X
  bones: ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'toeL', 'legR', 'shinR', 'footR', 'toeR', 'phone'],
  clips: ['walk', 'walkPhone', 'stand', 'standPhone', 'talk'], frames: 32
};
function bonePoses(J, brisk = 1, hands = {}) { // hands: where a standing person keeps them, see CAST
  const v = a => new V3(...a), Q = () => new THREE.Quaternion(), X = new V3(1, 0, 0), Y = new V3(0, 1, 0), D2 = Math.PI / 180, TAU = Math.PI * 2, wave = (u, p = 0) => Math.sin(TAU * (u + p));
  const mid = (a, b) => a.clone().add(b).multiplyScalar(.5), at = Object.fromEntries(Object.entries(J).map(([k, a]) => [k, v(a)]));
  const root = mid(at.hipjL, at.hipjR), pivot = [root, at.spine, at.chest, at.neck, at.head], parent = [-1, 0, 1, 2, 3];
  for (const s of 'LR') { pivot.push(at['shoulder' + s], at['elbow' + s], at['wrist' + s]); parent.push(2, pivot.length - 3, pivot.length - 2); }
  for (const s of 'LR') { pivot.push(at['hipj' + s], at['knee' + s], at['ankle' + s], at['ball' + s]); parent.push(0, pivot.length - 4, pivot.length - 3, pivot.length - 2); }
  pivot.push(at.wristR); parent.push(10);
  const frameOf = (d, p) => { const y = d.clone().normalize(), z = p.clone().addScaledVector(y, -p.dot(y)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3().crossVectors(y, z), y, z)); };
  const aim = (d0, p0, d1, p1) => frameOf(d1, p1).multiply(frameOf(d0, p0).invert()), turn = (x, y, z) => Q().setFromEuler(new THREE.Euler(x * D2, y * D2, z * D2, 'YXZ'));
  const legs = ['L', 'R'].map((s, i) => { const a = at['ankle' + s], b = at['ball' + s], k = at['knee' + s], h = at['hipj' + s], out = new V3(b.x - a.x, 0, b.z - a.z), reach = out.length(); out.normalize();
    return { i: 11 + i * 4, side: i ? 1 : -1, h, l1: h.distanceTo(k), l2: k.distanceTo(a), thigh: k.clone().sub(h), shin: a.clone().sub(k), ankleY: a.y, ballY: b.y, reach, home: Math.atan2(-out.x, -out.z), out }; });
  const arms = ['L', 'R'].map((s, i) => { const across = at['pinky' + s].clone().sub(at['index' + s]), along = at['knuckle' + s].clone().sub(at['wrist' + s]), palm = new V3().crossVectors(across, along).normalize(); if (palm.y > 0) palm.negate();
    return { i: 5 + i * 3, side: i ? 1 : -1, up: at['elbow' + s].clone().sub(at['shoulder' + s]).normalize(), fore: at['wrist' + s].clone().sub(at['elbow' + s]).normalize(), palm, along: along.normalize(), l1: at['shoulder' + s].distanceTo(at['elbow' + s]), l2: at['elbow' + s].distanceTo(at['wrist' + s]) }; });
  const leg = legs[0].l1 + legs[0].l2, stride = 1.68 * leg * brisk, STANCE = .62, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  // One foot over one stride. During the stance it is pinned to the ground: heel first, then flat, then rolling off the ball.
  function step(L, t) {
    const heel = .05, y0 = L.ankleY, flat = f => ({ z: f, y: y0 });
    const roll = (f, a) => { const c = Math.cos(a * D2), s = Math.sin(a * D2); if (a >= 0) return { z: f - heel + heel * c - y0 * s, y: y0 * c + heel * s, a, toe: a }; const dy = y0 - L.ballY; return { z: f + L.reach - L.reach * c - dy * s, y: L.ballY + dy * c - L.reach * s, a, toe: 0 }; };
    const ground = t => { const f = stride * (.232 - t); return t < .1 ? roll(f, 19 * (1 - smooth(t / .1))) : t < .34 ? { ...flat(f), a: 0, toe: 0 } : roll(f, -60 * ((t - .34) / (STANCE - .34)) ** 1.7); };
    if (t < STANCE) return ground(t);
    const u = (t - STANCE) / (1 - STANCE), a = ground(STANCE - 1e-6), b = ground(0), span = 1 - STANCE, u2 = u * u, u3 = u2 * u, h = (p, m, q, n) => (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * m + (-2 * u3 + 3 * u2) * q + (u3 - u2) * n;
    const tilt = u < .55 ? lerp(-60, 2, smooth(u / .55)) : lerp(2, 19, smooth((u - .55) / .4));
    return { z: h(a.z, stride * span * .7, b.z, -stride * span * .55), y: h(a.y, .16, b.y, -.10) - .028 * Math.sin(Math.PI * u) ** 2, a: tilt, toe: tilt * smooth(u * 3) };
  }
  // Where hips and feet are, before anybody knows how high the hips can be.
  const pelvis = (walk, u) => ({ at: new V3(root.x + (walk ? .017 * wave(u, -.03) : .034 * wave(u)), 0, root.z + (walk ? .008 * wave(2 * u) : 0)), R: walk ? turn(-3, 6 * Math.cos(TAU * u), 3.2 * wave(u, .04)) : turn(0, 3 * wave(u, .1), -2.6 * wave(u)) });
  const foot = (L, k, walk, u) => { const f = walk ? step(L, (u + (k ? 0 : .5)) % 1) : { z: k ? .02 : -.03, y: L.ankleY, a: 0, toe: 0 }; f.at = new V3(root.x + L.side * (walk ? .062 : .092), f.y, root.z - f.z); return f; };
  // The hips ride as high as the leg that carries the weight lets them: nearly straight when standing, softly bent as the foot takes the load.
  const reach = (L, bend) => Math.sqrt(L.l1 ** 2 + L.l2 ** 2 + 2 * L.l1 * L.l2 * Math.cos(bend * D2)), KNEE = [[0, 5], [.1, 13], [.22, 12], [.36, 5], [.5, 5], [.62, 5]];
  const least = t => { let i = 1; while (i < KNEE.length - 1 && KNEE[i][0] < t) i++; const [a, p] = KNEE[i - 1], [b, q] = KNEE[i]; return lerp(p, q, smooth((t - a) / (b - a))); };
  const ceiling = (walk, u) => { const { at: c, R } = pelvis(walk, u); return Math.min(...legs.map((L, k) => { const t = (u + (k ? 0 : .5)) % 1; if (walk && t > STANCE) return 9; const h = L.h.clone().sub(root).applyQuaternion(R), a = foot(L, k, walk, u).at, x = c.x + h.x - a.x, z = c.z + h.z - a.z; return a.y - h.y + Math.sqrt(reach(L, walk ? least(t) : 4) ** 2 - x * x - z * z); })); };
  // Two smooth rises and falls per stride, fitted under that ceiling.
  const roof = Array.from({ length: 64 }, (_, i) => ceiling(true, i / 64)), waves = [0, 2, 4].map(n => [Math.cos, Math.sin].map(f => roof.reduce((s, y, i) => s + y * f(TAU * n * i / 64), 0) / (n ? 32 : 64)));
  const bob = u => waves.reduce((s, [a, b], i) => s + a * Math.cos(TAU * 2 * i * u) + b * Math.sin(TAU * 2 * i * u), 0), spare = Math.max(...roof.map((y, i) => bob(i / 64) - y));
  return { stride, rest: pivot, parent, arms, pose(clip, u) {
    const walk = clip < 2, phone = clip === 1 || clip === 3, R = [], P = [], sway = wave(u), base = pelvis(walk, u);
    P[0] = base.at; P[0].y = walk ? bob(u) - spare : ceiling(false, u); R[0] = base.R;
    const nod = phone ? -15 : clip === 4 ? 3 * wave(3 * u) - 2 : 0, look = phone ? 0 : clip === 2 ? 15 * wave(u, .2) + 7 * wave(2 * u) : clip === 4 ? 6 * wave(u, .3) : 2 * wave(u);
    R[1] = walk ? turn(-2.5, 1.5 * Math.cos(TAU * u), -1.2 * wave(u)) : turn(-.5, 1.5 * wave(u, .1), 1.4 * sway);
    R[2] = walk ? turn(-3, -5.5 * Math.cos(TAU * u), -.8 * wave(u)) : turn(-1 + .5 * wave(3 * u), .5 * look * .3, 1.6 * sway);
    R[3] = turn(nod * .55 - 1, look * .5, 0); R[4] = turn(nod * 1.3 + (walk ? .8 * wave(2 * u) : 0), look, 0);
    legs.forEach((L, k) => {
      const i = L.i, H = pivot[i].clone().sub(root).applyQuaternion(R[0]).add(P[0]), f = foot(L, k, walk, u), toes = L.side * -(walk ? 6 : 13) * D2;
      const A = f.at, pole = new V3(-Math.sin(toes), 0, -Math.cos(toes)), to = A.clone().sub(H), d = Math.min(to.length(), (L.l1 + L.l2) * .9995); to.normalize();
      const c = clamp((L.l1 ** 2 + d * d - L.l2 ** 2) / (2 * L.l1 * d), -1, 1), side = pole.clone().addScaledVector(to, -pole.dot(to)).normalize(), K = H.clone().addScaledVector(to, L.l1 * c).addScaledVector(side, L.l1 * Math.sqrt(1 - c * c)), E = H.clone().addScaledVector(to, d);
      R[i] = aim(L.thigh, L.out, K.clone().sub(H), pole); R[i + 1] = aim(L.shin, L.out, E.clone().sub(K), pole);
      const head = Q().setFromAxisAngle(Y, toes), back = Q().setFromAxisAngle(Y, L.home).invert();
      R[i + 2] = head.clone().multiply(Q().setFromAxisAngle(X, f.a * D2)).multiply(back); R[i + 3] = head.clone().multiply(Q().setFromAxisAngle(X, f.toe * D2)).multiply(back);
    });
    arms.forEach((A, k) => {
      const s = A.side, i = A.i, t = u + (k ? .5 : 0), swing = Math.cos(TAU * t), wide = hands.wide ?? 5.5, rest = !walk && hands[k ? 'R' : 'L']; let up = [-3 + 20 * swing, wide], bend = [11 + 9 * (1 + swing), 1], twist = -12, fore = null; // right arm forward with the left leg
      if (!walk) { up = k ? [.5 + 1.2 * wave(u), wide] : [-3.5 + 1.2 * wave(u, .3), wide - 1]; bend = k ? [12, 1.5] : [8.5, 0]; twist = k ? -22 : -10; }
      const held = rest && !(k && clip > 2); // the right hand is busy with the phone or with talking
      if (phone && k) { up = [16 + (walk ? 1.5 * swing : 0), 7]; fore = new V3(-.42, .5 + (walk ? .02 * wave(2 * u) : .01 * wave(u)), -.86); twist = 62; }
      if (clip === 4 && k) { up = [15 + 5 * wave(2 * u), 10]; fore = new V3(-.22 + .25 * wave(2 * u, .1), .12 + .22 * wave(3 * u), -.9); twist = 45 + 18 * wave(2 * u); }
      const a = up[0] * D2, b = up[1] * D2, U = new V3(s * Math.sin(b), -Math.cos(a) * Math.cos(b), -Math.sin(a) * Math.cos(b));
      if (held) { // wrist in a pocket or on a strap: the elbow follows
        const to = new V3(s * rest.at[0], rest.at[1] + .003 * wave(u), rest.at[2]).sub(pivot[i]), d = Math.min(to.length(), (A.l1 + A.l2) * .995), c = clamp((A.l1 ** 2 + d * d - A.l2 ** 2) / (2 * A.l1 * d), -1, 1); to.normalize();
        const out = new V3(s * rest.elbow[0], rest.elbow[1], rest.elbow[2]); out.addScaledVector(to, -out.dot(to)).normalize(); U.copy(to).multiplyScalar(c).addScaledVector(out, Math.sqrt(1 - c * c)); fore = to.multiplyScalar(d).addScaledVector(U, -A.l1); twist = rest.twist;
      }
      if (!fore) { const e = a + bend[0] * D2, q = (up[1] * .4 - bend[1]) * D2; fore = new V3(s * Math.sin(q), -Math.cos(e) * Math.cos(q), -Math.sin(e) * Math.cos(q)); }
      fore.normalize(); const r5 = Q().setFromUnitVectors(A.up, U), now = A.fore.clone().applyQuaternion(r5), r6 = Q().setFromAxisAngle(fore, s * twist * D2).multiply(Q().setFromUnitVectors(now, fore)).multiply(r5);
      const r7 = r6.clone(); if (held && rest.point) r7.premultiply(Q().setFromUnitVectors(A.along.clone().applyQuaternion(r6), new V3(s * rest.point[0], rest.point[1], rest.point[2]).normalize())); // the hand bends at the wrist
      R[i] = R[2].clone().multiply(r5); R[i + 1] = R[2].clone().multiply(r6); R[i + 2] = R[2].clone().multiply(r7);
    });
    R[19] = R[10].clone();
    for (let b = 1; b < 20; b++) P[b] = pivot[b].clone().sub(pivot[parent[b]]).applyQuaternion(R[parent[b]]).add(P[parent[b]]);
    return { R, P, phone };
  } };
}
/* ---------- the packed models (see models.js for the squeezing) ---------- */
// Undoes game/people/pack_people.py: byte planes, zigzag and differences back to positions, normals, picture coordinates, bones and triangles.
function skinReader(raw) {
  const n = new DataView(raw.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), [PB, NB, UB] = head.b; let o = 4 + n;
  const ints = (count, k) => { const N = count * k, out = new Uint16Array(N); for (let c = 0; c < k; c++) for (let i = 0, a = 0; i < count; i++) { const s = o + c * count + i, v = raw[s] | raw[s + N] << 8; out[i * k + c] = a = a + (v >>> 1 ^ -(v & 1)) & 65535; } o += N * 2; return out; };
  const geometry = p => {
    const g = new THREE.BufferGeometry(), n = p.v, q = ints(n, 3), e = ints(n, 2), u = ints(n, 2), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), B = new Uint8Array(n * 4), W = new Uint8Array(n * 4), ps = p.e / (2 ** PB - 1), ns = 2 / (2 ** NB - 1), us = p.ue / (2 ** UB - 1);
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) P[i * 3 + c] = p.lo[c] + q[i * 3 + c] * ps; for (let c = 0; c < 2; c++) U[i * 2 + c] = p.ul[c] + u[i * 2 + c] * us;
      let x = e[i * 2] * ns - 1, y = e[i * 2 + 1] * ns - 1; const w = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-w, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = Math.hypot(x, y, w); N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = w / l;
      for (let c = 0; c < 3; c++) B[i * 4 + c] = raw[o + c * n + i]; W[i * 4 + 1] = raw[o + 3 * n + i]; W[i * 4 + 2] = raw[o + 4 * n + i]; W[i * 4] = 255 - W[i * 4 + 1] - W[i * 4 + 2];
    }
    o += n * 5; const I = new Uint16Array(p.i); for (let i = 0, top = 0; i < p.i; i++) { const v = top - (raw[o + i] | raw[o + p.i + i] << 8); I[i] = v; if (v === top) top++; } o += p.i * 2;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.userData = { B, W }; return g;
  };
  return { head, geometry };
}

/* ---------- who wears what: ordinary shop colours, weighted the way a busy square looks from above ---------- */
const WARDROBE = {
  dark: ['#2f3339', '#2f384c', '#45494f', '#34383d', '#3a4a41', '#57453a'], soft: ['#7c8086', '#5d624e', '#5f7794', '#9a8a70', '#6e3a40', '#3d666a', '#8c9a87', '#a8a298', '#b07f5c'], pale: ['#c2a883', '#cfc4ad', '#dedad0', '#c3a5a1', '#aebfd0', '#e8e6e0', '#b9c7b4', '#d9c9a4'], white: ['#efeeea', '#e6e8ea', '#f1ece2'], loud: ['#a8552f', '#c39a35', '#9a3434', '#2f68b0', '#2f8078', '#c4676c', '#d9a441'],
  denim: ['#435a7c', '#5f7a9e', '#33425e', '#2c3038', '#7a93b4'], chino: ['#a08c6b', '#82785f', '#5c6050', '#4a505a', '#3c3f46', '#b8a98c'], wool: ['#34373d', '#4a4e55', '#394158', '#686a70', '#5b5047'], light: ['#d5cbb8', '#c4c2bc', '#a9bcd2', '#cfc0a2'],
  suit: ['#39435a', '#34383f', '#4c5059', '#6a6c72', '#5b5047', '#918a7d', '#45566a'],
  shirt: ['#e8e7e2', '#dbe2ea', '#c3d0e0', '#ece4d4', '#a4a8ae', '#3a3d42', '#dcc2bc'], shoes: ['#e2e0da', '#35373e', '#6a4a35', '#7c7e82', '#434a5a', '#c9bfae'],
  skin: { light: ['#d8ad94', '#cfa288', '#c89a7b', '#bd8d6d'], tan: ['#bf8f68', '#ac7c56', '#986b4a'], deep: ['#8a5f45', '#78503a', '#6a4632', '#996d50'] }, hair: { dark: ['#231d18', '#30241b', '#3d2e22'], mid: ['#573f2c', '#6b4f34', '#875f44'], fair: ['#b08e5b', '#c4a26c'], grey: ['#99958e', '#c2beb7', '#787570'] }
};
const CAST = [ // order of the figures in people.m3d. hands: metres from the spine, height and forward of the wrist in a standing pose, then where elbow and hand point
  { top: ['dark', 'soft', 'soft', 'pale', 'pale', 'loud', 'white'], low: ['denim', 'denim', 'chino', 'light'], skin: ['light', 'light', 'tan'], hair: ['dark', 'mid', 'mid', 'fair'], share: 1, brisk: 1.03, hands: { wide: 5.5, L: { at: [.158, 1.225, -.168], elbow: [.75, -1, .45], point: [-.38, .9, -.05], twist: 40 } } }, // holds a strap of the day pack
  { top: ['dark', 'soft', 'soft', 'pale', 'pale', 'white'], low: ['chino', 'chino', 'denim', 'light'], skin: ['light', 'light', 'tan'], hair: ['grey', 'mid', 'dark'], share: 1, brisk: .97, hands: { wide: 7.5, L: { at: [.195, .985, -.125], elbow: [.8, -.2, 1], point: [-.45, -.75, .45], twist: 0 } } }, // one hand in the jacket pocket
  { top: ['suit'], low: ['wool', 'wool', 'chino'], skin: ['deep', 'deep', 'tan'], hair: ['dark'], share: .9, brisk: 1.04, hands: { wide: 6.5 } },
  { top: ['pale', 'pale', 'soft', 'dark', 'loud', 'white', 'loud'], low: ['denim', 'denim', 'wool', 'light'], skin: ['light', 'light', 'tan'], hair: ['dark', 'dark', 'mid'], share: 1.1, brisk: 1.03, hands: { wide: 7.5, L: { at: [.172, .885, -.115], elbow: [.9, -.2, 1], point: [-.45, -.75, .45], twist: 0 }, R: { at: [.172, .885, -.115], elbow: [.9, -.2, 1], point: [-.45, -.75, .45], twist: 0 } } }, // both hands in the pockets
  { top: ['pale', 'pale', 'pale', 'dark', 'soft', 'soft', 'loud'], low: ['wool'], skin: ['light', 'light', 'tan'], hair: ['mid', 'fair', 'fair', 'dark', 'grey'], share: 1, brisk: 1, hands: { wide: 9, R: { at: [.215, 1.045, -.160], elbow: [1, -.7, .6], point: [-.55, .75, -.12], twist: 40 } } }, // a hand on the strap of the bag
  { top: ['pale', 'soft', 'soft', 'loud', 'loud', 'white', 'pale'], low: ['wool', 'chino', 'light'], skin: ['deep', 'deep', 'tan'], hair: ['grey', 'dark', 'dark'], share: .7, brisk: .9, hands: { wide: 8.5, R: { at: [.262, 1.000, .010], elbow: [.7, -.2, 1], point: [-.12, -.42, -.9], twist: -25 } } }
];
const POSE_GLSL = `attribute vec4 bone, grip, gait; uniform sampler2D boneTex;
  vec4 mX, mY, mZ; // the blended bone matrix, one row each
  void gather(float row, out vec4 x, out vec4 y, out vec4 z) { x = y = z = vec4(0.); for (int i = 0; i < 3; i++) { float b = bone[i]*3., w = grip[i]; x += w*texture2D(boneTex, vec2((b+.5)/60., row)); y += w*texture2D(boneTex, vec2((b+1.5)/60., row)); z += w*texture2D(boneTex, vec2((b+2.5)/60., row)); } }
  void strike() { gather(gait.z > .001 ? gait.x : gait.y, mX, mY, mZ); if (gait.z > .001 && gait.z < .999) { vec4 a, b, c; gather(gait.y, a, b, c); mX = mix(a, mX, gait.z); mY = mix(b, mY, gait.z); mZ = mix(c, mZ, gait.z); } }
`, POSED = 'vec4 rest = vec4(position, 1.); vec3 transformed = vec3(dot(mX, rest), dot(mY, rest), dot(mZ, rest));';

const PEOPLE = {
  // Loaded when downtown is first visited, together with everything that is worked out from it.
  load() {
    return this.ready ||= Promise.all([unpackFile('./models/people.m3d'), picture('./textures/people.webp'), picture('./textures/people-dye.webp')]).then(([raw, skin, dye]) => {
      const { head, geometry } = skinReader(raw), F = GAIT.frames, C = GAIT.clips.length, rows = head.figs.length * C * (F + 1), table = new Uint16Array(rows * 60 * 4), feet = new Float32Array(rows * 8), half = THREE.DataUtils.toHalfFloat, m = new THREE.Matrix4(), t = new V3(), one = new V3(1, 1, 1);
      skin.colorSpace = THREE.SRGBColorSpace; skin.anisotropy = Math.min(4, MAX_ANISO);
      const figs = head.figs.map((f, k) => {
        const motion = bonePoses(f.joints, CAST[k].brisk, CAST[k].hands);
        for (let c = 0; c < C; c++) for (let i = 0; i <= F; i++) {
          const p = motion.pose(c, i % F / F), row = (k * C + c) * (F + 1) + i;
          for (let b = 0; b < 20; b++) {
            t.copy(motion.rest[b]).applyQuaternion(p.R[b]).negate().add(p.P[b]); m.compose(t, p.R[b], one); if (b === 19 && !p.phone) { m.makeScale(0, 0, 0); m.setPosition(p.P[10]); }
            for (let r = 0; r < 3; r++) for (let j = 0; j < 4; j++) table[((row * 60 + b * 3 + r) * 4) + j] = half(m.elements[j * 4 + r]);
          }
          for (const [s, a] of [[0, 13], [1, 17]]) { const A = p.P[a], B = p.P[a + 1]; feet.set([(A.x + B.x) / 2, (A.z + B.z) / 2, Math.atan2(A.x - B.x, A.z - B.z), Math.max(0, Math.min(A.y - motion.rest[a].y, B.y - motion.rest[a + 1].y))], (row * 2 + s) * 4); }
        }
        const lods = f.lods.map((l, i) => { const g = geometry(l); return i < 2 ? withPhone(g, motion) : finish(g); });
        return { lods, stride: motion.stride };
      });
      const bones = new THREE.DataTexture(table, 60, rows, THREE.RGBAFormat, THREE.HalfFloatType); bones.minFilter = bones.magFilter = THREE.LinearFilter; bones.needsUpdate = true;
      return { figs, bones, skin, dye, feet, row: (fig, clip, u) => ((fig * C + clip) * (F + 1) + (u - Math.floor(u)) * F + .5) / rows, rows };
    });
    function finish(g) { const { B, W } = g.userData; g.setAttribute('bone', new THREE.BufferAttribute(B, 4)); g.setAttribute('grip', new THREE.BufferAttribute(W, 4, true)); g.userData = {}; return g; }
    // A phone rests in the right palm. Its own bone shrinks it to nothing for people who are not looking at one.
    function withPhone(g, motion) {
      const A = motion.arms[1], w = motion.rest[10], side = new V3().crossVectors(A.along, A.palm), at = w.clone().addScaledVector(A.along, .105).addScaledVector(A.palm, .034), box = new THREE.BoxGeometry(.072, .15, .009), p = box.attributes.position, q = box.attributes.normal, n = g.attributes.position.count, k = p.count;
      const grow = (name, size, fill) => { const a = g.attributes[name], b = new Float32Array((n + k) * size); b.set(a.array); for (let i = 0; i < k; i++) b.set(fill(i), (n + i) * size); g.setAttribute(name, new THREE.BufferAttribute(b, size)); }, turn = (a, i, o) => o.clone().addScaledVector(side, a.getX(i)).addScaledVector(A.along, a.getY(i)).addScaledVector(A.palm, a.getZ(i)).toArray();
      grow('position', 3, i => turn(p, i, at)); grow('normal', 3, i => turn(q, i, new V3())); grow('uv', 2, () => [.9975, .0025]);
      const B = new Uint8Array((n + k) * 4), W = new Uint8Array((n + k) * 4); B.set(g.userData.B); W.set(g.userData.W); for (let i = n; i < n + k; i++) { B[i * 4] = B[i * 4 + 1] = B[i * 4 + 2] = 19; W[i * 4] = 255; }
      const I = new Uint16Array(g.index.count + 36); I.set(g.index.array); box.index.array.forEach((v, i) => I[g.index.count + i] = v + n); g.setIndex(new THREE.BufferAttribute(I, 1)); g.userData = { B, W }; return finish(g);
    }
  },
  // Dyes: one row per person, six colours each.
  dress(people) {
    const a = new Uint8Array(people.length * 24), c = new THREE.Color();
    people.forEach((w, i) => {
      const r = mulberry32((w.seed * 1e9 | 0) + i * 7919), pick = l => l[(r() * l.length) | 0], cast = CAST[w.fig], shade = (hex, spread, wash = .16) => { c.set(hex); const k = 1 + (r() - .5) * spread, grey = c.r * .21 + c.g * .72 + c.b * .07; return [c.r, c.g, c.b].map(v => lerp(v, grey, wash) * k); };
      const skin = pick(cast.skin), all = [shade(pick(WARDROBE[pick(cast.top)]), .3), shade(pick(WARDROBE[pick(cast.low)]), .3), shade(pick(WARDROBE.skin[skin]), .12, .1), shade(pick(WARDROBE.hair[skin === 'light' ? pick(cast.hair) : cast.hair.includes('grey') && r() < .4 ? 'grey' : 'dark']), .3), shade(pick(WARDROBE.shirt), .15), shade(pick(WARDROBE.shoes), .2)];
      all.forEach((v, j) => { for (let k = 0; k < 3; k++) a[(i * 6 + j) * 4 + k] = Math.min(255, Math.sqrt(v[k]) * 255); a[(i * 6 + j) * 4 + 3] = 255; });
    });
    const t = new THREE.DataTexture(a, 6, people.length); t.needsUpdate = true; return t;
  },
  material(kit, dyes, count) {
    const share = { boneTex: { value: kit.bones }, skinTex: { value: kit.skin }, dyeTex: { value: kit.dye }, wearTex: { value: dyes } };
    const mat = new THREE.MeshLambertMaterial(); mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, share);
      sh.vertexShader = `${POSE_GLSL} attribute vec4 glow; uniform sampler2D wearTex; varying vec2 vSkin; varying vec3 vWear[6]; varying vec4 vGlow;\n` + sh.vertexShader.replace('#include <beginnormal_vertex>', `strike(); vec3 objectNormal = vec3(dot(mX.xyz, normal), dot(mY.xyz, normal), dot(mZ.xyz, normal));
        vSkin = uv; vGlow = vec4((viewMatrix*vec4(glow.xyz, 0.)).xyz, glow.w); for (int i = 0; i < 6; i++) { vec3 c = texture2D(wearTex, vec2((float(i)+.5)/6., (gait.w+.5)/${count.toFixed(1)})).rgb; vWear[i] = c*c; }`).replace('#include <begin_vertex>', POSED);
      sh.fragmentShader = `uniform sampler2D skinTex, dyeTex; varying vec2 vSkin; varying vec3 vWear[6]; varying vec4 vGlow; float sheen;\n` + sh.fragmentShader.replace('#include <map_fragment>', `
        vec3 a = texture2D(dyeTex, vec2(vSkin.x, .5+.5*vSkin.y)).rgb, b = texture2D(dyeTex, vec2(vSkin.x, .5*vSkin.y)).rgb; // .4 is an average thread in the picture
        vec3 worn = a.r*vWear[0] + a.g*vWear[1] + a.b*vWear[2] + b.r*vWear[3] + b.g*vWear[4] + b.b*vWear[5] + max(0., 1.-dot(a+b, vec3(1.)))*.4;
        diffuseColor.rgb = texture2D(skinTex, vSkin).rgb * worn * 2.5; sheen = .25 + .55*a.b + .9*b.r + .6*b.b;`).replace('#include <lights_fragment_end>', `
        // lamps and shop windows after dark: one soft warm light per person, from wherever most of it comes
        reflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb)*vec3(1., .70, .42)*(max(0., dot(normal, vGlow.xyz)) + vGlow.w);
        // skin, hair and leather shine a little in the sun, and every cloth catches skylight at its edges
        vec3 eye = normalize(vViewPosition), sunlit = reflectedLight.directDiffuse/max(diffuseColor.rgb, vec3(.02)); float edge = 1.-saturate(dot(normal, eye));
        reflectedLight.directDiffuse += sunlit*sheen*.16*pow(saturate(dot(normal, normalize(directionalLights[0].direction + eye))), 22.);
        reflectedLight.indirectDiffuse += irradiance*RECIPROCAL_PI*(.012 + .10*edge*edge*edge);
        #include <lights_fragment_end>`);
    };
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = sh => { sh.uniforms.boneTex = share.boneTex; sh.vertexShader = POSE_GLSL + sh.vertexShader.replace('#include <begin_vertex>', `strike(); ${POSED}`); };
    return { mat, depth };
  }
};
/* The dark patch right under a shoe, which no shadow map is fine enough to draw. One soft oval per foot, all in one draw. */
function footShade(count) {
  const mat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); mat.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute float press; varying vec3 vShade;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vShade = vec3(uv*2.-1., press);');
    sh.fragmentShader = 'varying vec3 vShade;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'float off = 1.-smoothstep(.15, 1., length(vShade.xy)); diffuseColor.a = off*vShade.z;');
  };
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, mat, count), press = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage), M = new THREE.Matrix4();
  g.setAttribute('press', press); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.renderOrder = 1; let n = 0;
  return { mesh: m, start() { n = 0; }, put(x, y, z, yaw, wide, long, k) { if (n >= count) return; const c = Math.cos(yaw), s = Math.sin(yaw), e = M.elements; e[0] = c * wide; e[2] = -s * wide; e[8] = s * long; e[10] = c * long; e[5] = 1; e[12] = x; e[13] = y + .008; e[14] = z; m.setMatrixAt(n, M); press.setX(n++, k); }, done() { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = press.needsUpdate = true; } };
}
function cityCrowd(root, count, R, blockX, blockZ) {
  const dress = new Float32Array(count * 4); for (let i = 0; i < count * 4; i++) dress[i] = R();
  // Routes: laps of a block's pavement, crossings that wait for the signal, and strolls across the square
  const folk = CITY.people = []; const spots = [[-24, -14], [24, 14], [-10, 30], [12, -26], [-30, 8], [29, -18], [-20, 34], [17, 35], [-13, -29], [30, 30]];
  for (let i = 0; i < count; i++) {
    const u = R(), w = { v: 1.05 + R() * .7, ph: R() * 6, s: .92 + R() * .16, yaw: 0, x: 0, z: 0, wait: 0, k: i };
    if (u < .56) { const a = blockX[1 + ((R() * 2) | 0)], c = blockZ[(R() * R() * 4) | 0], m = 1.1 + R() * 2.7; w.loop = [[a[0] + m, c[0] + m], [a[1] - m, c[0] + m], [a[1] - m, c[1] - m], [a[0] + m, c[1] - m]]; if (R() < .5) w.loop.reverse(); }
    else if (u < .70) { const z = CITY.zs[(R() * 3) | 0], far = -8.9 + (R() - .5) * 2.6, x0 = -14.5 - R() * 14; w.loop = [[x0, z + far], [-12, z + far], [12, z + far], [15 + R() * 14, z + far], [12, z + far - .8], [-12, z + far - .8]]; w.cross = CITY.zs.indexOf(z); }
    else { w.loop = null; w.to = spots[(R() * spots.length) | 0]; const st = spots[(R() * spots.length) | 0]; w.x = st[0] + (R() - .5) * 6; w.z = st[1] + (R() - .5) * 6; if (R() < .3) w.idle = 4 + R() * 20; }
    if (w.loop) { w.i = (R() * w.loop.length) | 0; const a = w.loop[w.i], b = w.loop[(w.i + 1) % w.loop.length], t = w.cross != null ? 0 : R(); w.x = lerp(a[0], b[0], t); w.z = lerp(a[1], b[1], t); w.i = (w.i + 1) % w.loop.length; }
    w.o = addCyl(w.x, w.z, .32, 0, 1.85, 'a pedestrian'); w.o.person = true; folk.push(w);
  }
  // Looks and habits come from the four numbers drawn above, so the routes stay exactly as they were.
  const total = CAST.reduce((a, c) => a + c.share, 0), crew = CAST.map(() => 0);
  for (const w of folk) {
    const [a, b, c, d] = dress.subarray(w.k * 4, w.k * 4 + 4); let r = a * total; w.fig = CAST.findIndex(c => (r -= c.share) < 0); if (w.fig < 0) w.fig = 0;
    // twins do not start out side by side: take the figure that is rarest nearby instead
    const near = CAST.map(() => 0); for (const o of folk) if (o.k < w.k && Math.hypot(o.x - w.x, o.z - w.z) < 9) near[o.fig]++;
    if (near[w.fig]) { const low = Math.min(...near); w.fig = near.map((n, i) => [n === low ? crew[i] / CAST[i].share : 1e9, i]).sort((p, q) => p[0] - q[0])[0][1]; } crew[w.fig]++;
    w.seed = b; w.stroll = c < .13 ? 1 : 0; w.pause = d < .34 ? 3 : 2; w.chatty = d > .55; w.lod = 2; w.rate = 4.6; if (!w.loop) w.yaw = (c - .5) * 6.28;
    w.wide = .955 + (d * 7 % 1) * .10; w.ox = w.oz = 0; w.clip = w.was = w.pause; w.turn = 1; w.mate = null;
  }
  let sets = null, kit = null, shade = null, gone = false;
  const loading = PEOPLE.load().then(k => {
    const { mat, depth } = PEOPLE.material(k, PEOPLE.dress(folk), count);
    sets = k.figs.map((f, i) => f.lods.map((g, l) => {
      const n = folk.filter(w => w.fig === i).length || 1, m = new THREE.InstancedMesh(g, mat, n), extra = () => new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage), gait = extra(), glow = extra();
      g.setAttribute('gait', gait); g.setAttribute('glow', glow); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = depth; m.frustumCulled = false; m.castShadow = l < 2; m.receiveShadow = true; m.visible = false; m.count = 0; root.add(m); return { m, gait, glow, n: 0 };
    }));
    for (const w of folk) w.rate = 2 * Math.PI / (k.figs[w.fig].stride * w.s); // one stride of the legs covers exactly one stride of pavement
    shade = footShade(count * 2); root.add(shade.mesh); kit = k;
  }).catch(e => { // nobody to be seen, so nobody to fly into either
    PEOPLE.ready = null; gone = true; console.warn('The crowd did not load', e); CITY.people = []; CITY.over = 0;
    for (const list of [OBST, WORLD.store.city?.[0]]) if (list) for (let i = list.length; i--;) if (list[i].person) list.splice(i, 1);
  });
  CITY.ready = Promise.race([loading, new Promise(done => setTimeout(done, 7000))]); // the loading picture waits for this, but not for ever
  // What stands on the pavement, and where the light comes from at night: lamp heads over the kerb, shop windows along the blocks.
  const posts = OBST.filter(o => o.k === 1 && !o.person && o.r < .4 && /lamp|tree|signal/.test(o.name || '')), lights = posts.filter(o => /lamp/.test(o.name)).map(o => { const a = CITY.xs.reduce((p, q) => Math.abs(q - o.cx) < Math.abs(p - o.cx) ? q : p); return [o.cx - Math.sign(o.cx - a) * 1.7, o.cz]; });
  const glowOf = w => {
    let x = 0, y = 0, z = 0, all = 0; const add = (dx, dy, dz, e) => { const l = Math.hypot(dx, dy, dz) || 1; x += dx / l * e; y += dy / l * e; z += dz / l * e; all += e; };
    for (const [lx, lz] of lights) { const dx = lx - w.x, dz = lz - w.z, d = dx * dx + dz * dz; if (d < 260) add(dx, 5.6, dz, 1.5 * (1 + d / 34) ** -1.5); }
    for (const [a0, a1] of blockX) for (const [c0, c1] of blockZ) { // the wall stands CITY.walk metres in from the kerb
      const x0 = a0 + CITY.walk, x1 = a1 - CITY.walk, z0 = c0 + CITY.walk, z1 = c1 - CITY.walk, dx = clamp(w.x, x0, x1) - w.x, dz = clamp(w.z, z0, z1) - w.z, d = Math.hypot(dx, dz); if (d < 26) add(dx, .2, dz, 1.35 / (1 + (d / 3.4) ** 2));
    }
    const k = DAY.lamps; return [x * k, y * k, z * k, (all * .30 + .10) * k];
  };
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), p = new V3(), s = new V3(); let clock = 0;
  const shoes = (w, y) => { // both feet from the same table as the pose
    const at = (clip, u, i) => { const n = GAIT.frames + 1, f = (u - Math.floor(u)) * GAIT.frames, j = Math.floor(f), row = (w.fig * GAIT.clips.length + clip) * n + j, a = row * 8 + i, t = f - j; return lerp(kit.feet[a], kit.feet[a + 8], t); };
    const walk = clamp(w.go, 0, 1), c = Math.cos(w.yaw), sn = Math.sin(w.yaw), u = w.ph / 6.2831853, v = clock * .085 + w.seed * 9;
    for (const side of [0, 4]) { const get = i => walk > .99 ? at(w.stroll, u, side + i) : walk < .01 ? at(w.clip, v, side + i) : lerp(at(w.clip, v, side + i), at(w.stroll, u, side + i), walk); const x = get(0) * w.s, z = get(1) * w.s, k = .62 * clamp(1 - get(3) / .05, 0, 1); if (k > .02) shade.put(w.x + w.ox + x * c + z * sn, y, w.z + w.oz - x * sn + z * c, w.yaw + get(2), .17 * w.s, .37 * w.s, k); }
  };
  return (dt, sig) => {
    if (gone) return;
    clock += dt; let over = false; const alt = D.pos.y, high = renderTier === 'high', reach = high ? 125 : renderTier === 'medium' ? 90 : 65, near0 = high ? 17 : renderTier === 'medium' ? 11 : 7, near1 = high ? 52 : renderTier === 'medium' ? 34 : 22;
    // The drone's lens reaches further than the eye. Whoever it frames is drawn as if that much closer, and in full-screen camera view the rest is left out.
    const full = VIEW.mode === 'fpv' && !VIEW.blend && !VIEW.dbg, zoom = Math.max(1, D.zoomS * (full ? 1 : .3)), L = fpvCam.matrixWorld.elements, spread = Math.tan(42 * DEG) / D.zoomS * 1.12, lit = DAY.lamps > .02;
    if (kit) { for (const f of sets) for (const l of f) l.n = 0; shade.start(); }
    // Make room for each other and for lamp posts: a gentle sideways drift on top of the route, never more than 70 cm.
    for (const w of folk) { w.px = w.pz = 0; if (w.mate && !(w.idle > 0 && w.mate.mate === w)) w.mate = w.meet = null; }
    for (let i = 0; i < count; i++) {
      const w = folk[i], wx = w.x + w.ox, wz = w.z + w.oz;
      for (let j = i + 1; j < count; j++) {
        const o = folk[j], dx = wx - o.x - o.ox; if (dx > 1.2 || dx < -1.2) continue; const dz = wz - o.z - o.oz, d2 = dx * dx + dz * dz; if (d2 > 1.44 || w.mate === o) continue;
        const d = Math.sqrt(d2) + .001, e = (1.2 - d) * 1.5, m = Math.sin(w.yaw) * Math.sin(o.yaw) + Math.cos(w.yaw) * Math.cos(o.yaw) < -.3 ? .9 : 0; // people who meet both step to their right
        w.px += dx / d * e + Math.cos(w.yaw) * m; w.pz += dz / d * e - Math.sin(w.yaw) * m; o.px -= dx / d * e - Math.cos(o.yaw) * m; o.pz -= dz / d * e + Math.sin(o.yaw) * m;
      }
      for (const b of posts) { const dx = wx - b.cx; if (dx > .9 || dx < -.9) continue; const dz = wz - b.cz, d = Math.hypot(dx, dz) + .001; if (d < .9) { const side = Math.cos(w.yaw) * dx - Math.sin(w.yaw) * dz < 0 ? -1 : 1; w.px += dx / d * (.9 - d) * 2 + Math.cos(w.yaw) * side * .8; w.pz += dz / d * (.9 - d) * 2 - Math.sin(w.yaw) * side * .8; } }
    }
    for (const w of folk) {
      let tx, tz, go = 1; if (w.loop) [tx, tz] = w.loop[w.i]; else [tx, tz] = w.to;
      let dx = tx - w.x, dz = tz - w.z, far = Math.hypot(dx, dz);
      if (w.idle > 0) { w.idle -= dt; go = 0; }
      else if (far < .5) { if (w.loop) w.i = (w.i + 1) % w.loop.length; else { w.to = [spots[(Math.random() * spots.length) | 0][0] + (Math.random() - .5) * 8, spots[(Math.random() * spots.length) | 0][1] + (Math.random() - .5) * 8]; if (Math.random() < .35) w.idle = 3 + Math.random() * 14; } }
      if (w.cross != null && Math.abs(Math.abs(w.x) - 12) < .7 && Math.abs(tx) <= 12.1 && Math.sign(tx) !== Math.sign(w.x) && sig[w.cross] !== 'ew') go = 0; // wait at the kerb while the avenue flows
      if (!w.loop) { for (const [ox, oz, r] of [[0, 0, 4.2], [0, 8, 2.4], [0, 24, 6], [22, 6, 3]]) { const ex = w.x - ox, ez = w.z - oz, e = Math.hypot(ex, ez); if (e < r) { dx = ex + -ez * .8; dz = ez + ex * .8; } } } // keep clear of the pad, pilot, fountain and kiosk
      // Two people who both stopped within a few steps of each other close the gap and talk. Nobody gestures at thin air.
      if (w.idle > 0 && !w.loop && w.chatty && !w.mate) for (const o of folk) if (o !== w && o.idle > 0 && !o.loop && !o.mate && Math.hypot(o.x - w.x, o.z - w.z) < 6) { w.mate = o; o.mate = w; w.meet = true; w.idle = o.idle = Math.max(w.idle, o.idle, 12 + w.seed * 14); break; }
      const m = w.mate; if (m && w.meet) { const ex = m.x + m.ox - w.x - w.ox, ez = m.z + m.oz - w.z - w.oz, e = Math.hypot(ex, ez); if (e > 1.12) { dx = ex; dz = ez; go = Math.min(.8, (e - 1.0) * 1.2); w.idle += dt; m.idle += dt; } else w.meet = false; }
      // people step aside from an aircraft at head height
      const ax = w.x - D.pos.x, az = w.z - D.pos.z, near = Math.hypot(ax, az); if (alt < 4 && near < 4.5 && D.airborne) { dx = ax * 3; dz = az * 3; go = 1.7; }
      if (D.airborne && near < 2.6 && alt > 1.5 && alt < 30) over = true;
      const l = Math.hypot(dx, dz) || 1; w.go = lerp(w.go ?? 1, go, Math.min(1, dt * 5)); w.x += dx / l * w.v * w.go * dt; w.z += dz / l * w.v * w.go * dt;
      if (go) w.yaw += wrapPi(Math.atan2(-dx, -dz) - w.yaw) * Math.min(1, dt * 5); else if (m) w.yaw += wrapPi(Math.atan2(w.x + w.ox - m.x - m.ox, w.z + w.oz - m.z - m.oz) - w.yaw) * Math.min(1, dt * 2.5);
      { const push = Math.hypot(w.px, w.pz), k = push > .55 ? .55 / push : 1, back = Math.exp(-dt * (push > .01 ? .15 : .8)); w.ox = w.ox * back + w.px * k * dt; w.oz = w.oz * back + w.pz * k * dt; const o = Math.hypot(w.ox, w.oz); if (o > .7) { w.ox *= .7 / o; w.oz *= .7 / o; } }
      const X = w.x + w.ox, Z = w.z + w.oz; w.ph += dt * w.v * w.go * w.rate; w.o.cx = X; w.o.cz = Z; if (!kit) continue;
      const vx = X - cam.position.x, vz = Z - cam.position.z, ahead = -(vx * cam.matrixWorld.elements[8] + vz * cam.matrixWorld.elements[10]), d2 = vx * vx + vz * vz, rx = X - fpvCam.position.x, rz = Z - fpvCam.position.z, deep = -(rx * L[8] + rz * L[10]) + 1, framed = D.zoomS > 1.05 && deep > 0 && Math.abs(rx * L[0] + rz * L[2]) < deep * spread + 5;
      const lens = framed ? zoom : 1; if (full && D.zoomS > 1.5 && !framed && near > 12) continue; if ((d2 > reach * reach || ahead < -14) && !(framed && near < Math.min(reach * lens, 420))) continue;
      const seen = Math.min(Math.sqrt(d2), Math.hypot(near, alt - 1) / lens), keep = w.lod; w.lod = seen < near0 * (keep === 0 ? 1.1 : 1) ? 0 : seen < near1 * (keep < 2 ? 1.08 : 1) ? 1 : 2;
      // Standing still, one pose melts into the next: talking and listening take turns, or back to the usual one.
      const want = m && !w.meet ? Math.sin(clock * .42 + (w.k < m.k ? w.seed : m.seed) * 9) * (w.k < m.k ? 1 : -1) > 0 ? 4 : 2 : w.pause; if (w.turn < 1) w.turn = Math.min(1, w.turn + dt * 1.4); else if (want !== w.clip) { w.was = w.clip; w.clip = want; w.turn = w.go < .01 ? 0 : 1; }
      const set = sets[w.fig][w.lod], n = set.n++, share = clamp(w.go, 0, 1), y = terrainH(X, Z), breath = clock * .085 + w.seed * 9, melt = share < .01 && w.turn < 1, e = w.turn * w.turn * (3 - 2 * w.turn);
      q.setFromAxisAngle(up, w.yaw); set.m.setMatrixAt(n, M.compose(p.set(X, y, Z), q, s.set(w.s * w.wide, w.s, w.s * w.wide)));
      set.gait.setXYZW(n, kit.row(w.fig, melt ? w.clip : w.stroll, melt ? breath : w.ph / 6.2831853), kit.row(w.fig, melt ? w.was : w.clip, breath), melt ? e : share < .01 ? 0 : share > .99 ? 1 : share, w.k);
      if (lit) set.glow.setXYZW(n, ...glowOf(w)); else if (set.lit) set.glow.setXYZW(n, 0, 0, 0, 0);
      if (w.lod < 2) shoes(w, y);
    }
    if (kit) { for (const f of sets) for (const l of f) { l.m.count = l.n; l.m.visible = l.n > 0; if (l.n) { l.m.instanceMatrix.needsUpdate = l.gait.needsUpdate = true; if (lit || l.lit) l.glow.needsUpdate = true; } if (lit) l.lit = true; else if (l.lit) { l.glow.array.fill(0); l.glow.needsUpdate = true; l.lit = false; } } shade.done(); }
    CITY.over = over ? Math.min(3, CITY.over + dt) : Math.max(0, CITY.over - dt * 2);
  };
}
