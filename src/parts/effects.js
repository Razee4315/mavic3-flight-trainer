/* ---------- motion effects: rotor-wash dust and spray, sparks, light trails, wind streaks ---------- */
const FX = { n: 380, live: [], acc: 0 };
{
  const N = FX.n, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), tint = new Float32Array(N * 4), size = new Float32Array(N);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('tint', new THREE.BufferAttribute(tint, 4).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('size', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const cloud = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { uPx: glowUniforms.uPx }, transparent: true, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 tint; attribute float size; uniform float uPx; varying vec4 vT; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vT = tint; gl_Position = projectionMatrix*mv; gl_PointSize = clamp(size*uPx*projectionMatrix[1][1]/-mv.z, 1., 96.); }`,
    fragmentShader: `varying vec4 vT; void main(){ float r = max(0., 1. - 2.*length(gl_PointCoord-.5)); float a = r*r*(3.-2.*r); gl_FragColor = vT*a; }`
  }));
  cloud.frustumCulled = false; cloud.renderOrder = 4; scene.add(cloud); FX.cloud = cloud;
  // Particles: additive ones (glow = 1) carry no alpha, dust covers what is behind it.
  FX.emit = (x, y, z, vx, vy, vz, life, s, r, g, b, a, glow = 0, drag = 2.2, grav = 0) => { if (FX.live.length < N) FX.live.push({ x, y, z, vx, vy, vz, t: 0, life, s, r, g, b, a, glow, drag, grav }); };
  FX.burst = (p, yaw, r, color, count = 46) => { // sparks thrown outward from a gate
    const c = new THREE.Color(color).multiplyScalar(2.4), ax = Math.cos(yaw), az = Math.sin(yaw);
    for (let i = 0; i < count; i++) { const a = Math.random() * 6.283, u = Math.cos(a), v = Math.sin(a), sp = 1.6 + Math.random() * 4.2;
      FX.emit(p.x + ax * u * r, p.y + v * r, p.z + az * u * r, ax * u * sp + D.vel.x * .35, v * sp, az * u * sp + D.vel.z * .35, .55 + Math.random() * .75, .10 + Math.random() * .14, c.r, c.g, c.b, .95, 1, 1.9, -2.2); }
  };
  FX.puff = (x, y, z, k, wet) => { // a ring of dust, grass or spray pushed out by the rotors
    const a = Math.random() * 6.283, r = .16 + Math.random() * .3, sp = (1.7 + Math.random() * 2.3) * k, c = wet ? [.62, .74, .80] : Math.random() < .5 ? [.13, .17, .05] : [.36, .33, .23], l = .08 + .92 * waterUniforms.uLight.value;
    FX.emit(x + Math.cos(a) * r, y + .03 + Math.random() * .05, z + Math.sin(a) * r, Math.cos(a) * sp + W.x * .3, .10 + Math.random() * (wet ? .9 : .5) * k, Math.sin(a) * sp + W.z * .3, .5 + Math.random() * .7, wet ? .15 : .24, c[0] * l, c[1] * l, c[2] * l, (wet ? .34 : .13) * k, 0, 2.6, wet ? -2.4 : .1);
  };
  FX.update = dt => {
    const L2 = FX.live; let j = 0;
    for (const p of L2) {
      if ((p.t += dt) >= p.life) continue;
      const f = Math.exp(-p.drag * dt); p.vx *= f; p.vz *= f; p.vy = p.vy * f + p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const u = p.t / p.life, a = p.a * Math.min(1, u * 9) * (1 - u) ** (p.glow ? 1.1 : 1.5), s = p.s * (p.glow ? 1 - .5 * u : 1 + 2.4 * u);
      pos[j * 3] = p.x; pos[j * 3 + 1] = p.y; pos[j * 3 + 2] = p.z; size[j] = s; tint[j * 4] = p.r * a; tint[j * 4 + 1] = p.g * a; tint[j * 4 + 2] = p.b * a; tint[j * 4 + 3] = p.glow ? 0 : a; L2[j++] = p;
    }
    L2.length = j; geo.setDrawRange(0, j); cloud.visible = j > 0;
    if (j) for (const k of ['position', 'tint', 'size']) geo.attributes[k].needsUpdate = true;
  };
}
/* Twin ribbons left by the rear arm lights. Their length follows speed, so a hover stays clean. */
const TRAIL = { n: 56, pts: [[], []], acc: 0, tint: new THREE.Color(0x46c8ff) };
{
  const N = TRAIL.n, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 2 * 2 * 3), col = new Float32Array(N * 2 * 2 * 3), idx = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i < N - 1; i++) { const a = (s * N + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; scene.add(mesh); TRAIL.mesh = mesh;
  const tip = new V3(), side = new V3(), view = new V3();
  TRAIL.reset = () => { TRAIL.pts = [[], []]; mesh.visible = false; };
  TRAIL.update = (dt, eye) => {
    const speed = Math.hypot(D.vel.x, D.vel.z), on = S.trail !== false && D.airborne && !D.crashed && VIEW.mode !== 'fpv' && renderTier !== 'low';
    TRAIL.tint.lerp(D.mode === 'S' ? _trailC.setRGB(1.5, .30, .03) : _trailC.setRGB(.04, .45, 1.4), 1 - Math.exp(-dt * 4));
    TRAIL.level = lerp(TRAIL.level || 0, on ? smoothstep(3.5, 12, speed) : 0, 1 - Math.exp(-dt * 3));
    if (TRAIL.level < .01) { if (mesh.visible) TRAIL.reset(); return; }
    TRAIL.acc += dt; const push = TRAIL.acc > .016; if (push) TRAIL.acc = 0;
    for (let s = 0; s < 2; s++) {
      const P = TRAIL.pts[s]; tip.set(s ? .134 : -.134, -.040, .179); drone.localToWorld(tip);
      if (push || !P.length) { P.unshift(tip.clone()); if (P.length > N) P.pop(); } else P[0].copy(tip);
      for (let i = 0; i < N; i++) {
        const p = P[Math.min(i, P.length - 1)], q = P[Math.min(i + 1, P.length - 1)], o = (s * N + i) * 6, f = i < P.length - 1 ? (1 - i / N) ** 1.8 * TRAIL.level * .40 * smoothstep(.7, 3, eye.distanceTo(p)) : 0;
        side.subVectors(p, q); view.subVectors(eye, p); side.cross(view).normalize().multiplyScalar(.0015 + .008 * f);
        pos[o] = p.x + side.x; pos[o + 1] = p.y + side.y; pos[o + 2] = p.z + side.z; pos[o + 3] = p.x - side.x; pos[o + 4] = p.y - side.y; pos[o + 5] = p.z - side.z;
        for (let k = 0; k < 2; k++) { col[o + k * 3] = TRAIL.tint.r * f; col[o + k * 3 + 1] = TRAIL.tint.g * f; col[o + k * 3 + 2] = TRAIL.tint.b * f; }
      }
    }
    mesh.visible = true; geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  };
}
const _trailC = new THREE.Color();
/* Streaks that show which way the wind blows, and how hard. */
const STREAK = { n: 30, list: [] };
{
  const N = STREAK.n, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), col = new Float32Array(N * 6), random = mulberry32(88);
  for (let i = 0; i < N; i++) STREAK.list.push({ x: (random() - .5) * 20, y: (random() - .4) * 7, z: (random() - .5) * 20, t: random() * 2, life: 1.2 + random() });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; scene.add(mesh); STREAK.mesh = mesh;
  STREAK.update = dt => {
    const show = smoothstep(3.2, 6.5, windSpeed) * (VIEW.mode === 'fpv' ? .4 : 1); mesh.visible = show > .02 && renderTier !== 'low'; if (!mesh.visible) return;
    STREAK.list.forEach((s, i) => {
      s.t += dt; if (s.t > s.life) { s.t = 0; s.x = (Math.random() - .5) * 20 - W.x * .7; s.z = (Math.random() - .5) * 20 - W.z * .7; s.y = (Math.random() - .4) * 7; }
      s.x += W.x * 1.15 * dt; s.z += W.z * 1.15 * dt;
      const x = D.pos.x + s.x, z = D.pos.z + s.z, y = Math.max(D.pos.y + s.y + .12 * Math.sin(s.t * 3 + i), groundAt(x, z) + .3), o = i * 6, a = Math.sin(Math.PI * s.t / s.life) * .13 * show;
      pos.set([x, y, z, x - W.x * .16, y - .02, z - W.z * .16], o); col.set([a, a, a, 0, 0, 0], o);
    });
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  };
}

