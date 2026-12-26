/* ---------- lesson course objects (rings, zones, pylons) ----------
   Colours are light, not paint: values above 1 glow through the lens. */
const GLOW = { live: [.02, .62, 1.55], done: [.12, 1.25, .42], later: [.22, .42, .52] };
const COURSE = { items: [], next: 0, group: new THREE.Group(), rings: new THREE.Group() };
scene.add(COURSE.group); COURSE.group.add(COURSE.rings);
{ // chevrons that flow from the aircraft to the next target
  const sh = new THREE.Shape(); sh.moveTo(-.5, -.36); sh.lineTo(0, .18); sh.lineTo(.5, -.36); sh.lineTo(.5, -.08); sh.lineTo(0, .46); sh.lineTo(-.5, -.08); sh.closePath();
  const geo = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 16);
  mesh.setColorAt(0, new THREE.Color(0)); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3; COURSE.group.add(mesh); COURSE.guide = mesh;
}
const _g0 = new V3(), _g1 = new V3(), _g2 = new V3(), _g3 = new V3(), _gm = new THREE.Object3D(), _gc = new THREE.Color();
function updateGuide(t, it) {
  const mesh = COURSE.guide, show = it && S.guide !== false && D.airborne && !D.crashed && !D.auto && !it.def.manual;
  if (show) _g2.set(it.def.x, it.def.type === 'pad' ? groundAt(it.def.x, it.def.z) + .6 : it.def.y, it.def.z);
  const dist = show ? _g2.distanceTo(D.pos) : 0; mesh.visible = !!show && dist > 4.5; if (!mesh.visible) return;
  // Leave along the current motion, bend toward the target.
  _g0.copy(D.pos).addScaledVector(D.vel, .22); _g0.y -= .12;
  _g1.copy(_g0).lerp(_g2, .45); _g1.y = Math.max(_g1.y, Math.min(_g0.y, _g2.y) + .3) + dist * .02; _g1.addScaledVector(D.vel, .3);
  const n = mesh.count = Math.min(16, Math.max(5, Math.round(dist / 1.9)));
  for (let i = 0; i < n; i++) {
    const u = (i + (t * 1.5) % 1) / n, v = 1 - u;
    _g3.set(0, 0, 0).addScaledVector(_g0, v * v).addScaledVector(_g1, 2 * v * u).addScaledVector(_g2, u * u);
    _gm.position.copy(_g3); _g3.set(0, 0, 0).addScaledVector(_g0, -2 * v).addScaledVector(_g1, 2 * v - 2 * u).addScaledVector(_g2, 2 * u).add(_gm.position);
    _gm.lookAt(_g3); _gm.rotateY(Math.PI); const s = .34 + .012 * dist; _gm.scale.set(s, s, s); _gm.updateMatrix(); mesh.setMatrixAt(i, _gm.matrix);
    const a = Math.sin(Math.PI * u) * .8 * smoothstep(0, .12, u); mesh.setColorAt(i, _gc.setRGB(.02 * a, .52 * a, 1.25 * a));
  }
  mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
}
function labelSprite(text, color = '#3fd0ff') {
  const t = canvasTex(128, 128, (g, w, h) => { g.fillStyle = 'rgba(5,10,14,.75)'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill(); g.strokeStyle = color; g.lineWidth = 6; g.stroke(); g.fillStyle = '#fff'; g.font = '700 64px Manrope, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 68); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: new THREE.Color(1.9, 1.9, 1.9), depthTest: false, transparent: true })); s.scale.set(1.3, 1.3, 1); s.renderOrder = 5; return s;
}
function setCourse(defs = []) {
  for (const it of COURSE.items) {
    it.obj.traverse(o => {
      if (!o.isSprite) o.geometry?.dispose();
      if (o.material !== it.mat) { o.material?.map?.dispose(); o.material?.dispose(); }
    });
    it.mat.dispose();
  }
  COURSE.rings.clear(); COURSE.items = []; COURSE.next = 0; COURSE.guide.visible = false;
  defs.forEach((d, i) => {
    const g = new THREE.Group(); const base = groundAt(d.x, d.z);
    const mat = new THREE.MeshBasicMaterial({ color: 0x3fd0ff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    if (d.type === 'ring') {
      const r = d.r || 2.2;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.085, 10, 72), mat); ring.position.set(d.x, d.y, d.z); ring.rotation.y = -(d.yaw || 0); g.add(ring);
      // a broken outer band turns around the live gate
      const arcs = mergeGeos(Array.from({ length: 6 }, (_, k) => new THREE.RingGeometry(r + .26, r + .36, 12, 1, k * Math.PI / 3, Math.PI / 5)));
      const spin = new THREE.Mesh(arcs, mat); ring.add(spin); g.userData = { ring, spin };
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, Math.max(0.1, d.y - r - base), 6), new THREE.MeshBasicMaterial({ color: 0x3fd0ff, transparent: true, opacity: 0.35 }));
      pole.position.set(d.x, base + (d.y - r - base) / 2, d.z); g.add(pole); pole.userData.pole = true;
      const lab = labelSprite(d.label || String(i + 1)); lab.position.set(d.x, d.y + r + 0.9, d.z); g.add(lab);
    } else if (d.type === 'zone') {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r, d.hy * 2, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0x3fd0ff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
      cyl.position.set(d.x, d.y, d.z); g.add(cyl);
      for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.05, 6, 64), mat); r.rotation.x = Math.PI / 2; r.position.set(d.x, d.y + s * d.hy, d.z); g.add(r); }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, d.y - d.hy - base, 6), mat); pole.position.set(d.x, base + (d.y - d.hy - base) / 2, d.z); g.add(pole);
      if (Math.hypot(d.x,d.z) > 1.5) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.75, 16), new THREE.MeshStandardMaterial({ color: 0xff6a13, roughness: 0.5 })); cone.position.set(d.x, base + 0.37, d.z); cone.castShadow = true; g.add(cone);
      } else g.remove(pole);
      if (d.label) { const lab = labelSprite(d.label); lab.position.set(d.x, d.y + d.hy + 0.9, d.z); g.add(lab); }
    } else if (d.type === 'car') { // a marker that rides above a vehicle
      const r = new THREE.Mesh(new THREE.TorusGeometry(2.7, .07, 6, 48), mat); r.rotation.x = Math.PI / 2; r.position.y = .25; g.add(r);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(.42, .8, 4), mat); tip.rotation.x = Math.PI; tip.position.y = 3.6; g.add(tip);
    } else if (d.type === 'pad') {
      const r = new THREE.Mesh(new THREE.TorusGeometry(d.r || 1.2, 0.05, 6, 64), mat); r.rotation.x = Math.PI / 2; r.position.set(d.x, base + 0.1, d.z); g.add(r);
      const lab = labelSprite(d.label || 'H'); lab.position.set(d.x, base + 2.2, d.z); g.add(lab);
    }
    COURSE.rings.add(g);
    COURSE.items.push({ def: d, obj: g, mat, done: false, pop: 0 });
  });
}
function itemReached(it) {
  const d = it.def, p = D.pos;
  if (d.type === 'ring' && d.through) {
    // Credit a pass across the opening, even between two long frames.
    const dx = p.x - d.x, dz = p.z - d.z, sin = Math.sin(d.yaw), cos = Math.cos(d.yaw);
    const depth = dx * sin - dz * cos, last = it.depth;
    it.depth = depth;
    return (Math.abs(depth) < .1 || last * depth <= 0) && Math.hypot(dx * cos + dz * sin, p.y - d.y) < d.r * .92;
  }
  if (d.type === 'ring') return p.distanceTo(_tmpV.set(d.x, d.y, d.z)) < (d.r || 2.2) * 0.92;
  if (d.type === 'zone') return Math.hypot(p.x - d.x, p.z - d.z) < d.r && Math.abs(p.y - d.y) < d.hy;
  if (d.type === 'pad') return !D.airborne && Math.hypot(p.x - d.x, p.z - d.z) < (d.r || 1.2);
  return false;
}
const _tmpV = new V3();
// The three camera zones share a vertical axis. Hide the poles and
// translucent cylinders once aligned so the pilot can see the subject.
function framingWall(d) { return d.photo && padDist(d.x, d.z) < d.r; }
function updateCourse(t, auto = true, dt = 0) {
  COURSE.items.forEach((it, i) => {
    const cur = i === COURSE.next, { ring, spin } = it.obj.userData;
    if (it.def.photo) it.obj.visible = cur && !framingWall(it.def);
    if (it.done) it.pop = Math.min(1, it.pop + dt * 1.7);
    it.mat.color.setRGB(...(it.done ? GLOW.done : cur ? GLOW.live : GLOW.later));
    // Only the live gate and the one after it compete for attention.
    it.mat.opacity = it.done ? lerp(1, .05, 1 - (1 - it.pop) ** 3) : cur ? 0.8 + 0.2 * Math.sin(t * 5) : i === COURSE.next + 1 ? 0.24 : 0.07;
    if (ring) { spin.visible = cur && !it.done; spin.rotation.z = t * .7; const s = it.done ? 1 + .55 * Math.sin(Math.PI * Math.min(1, it.pop * 1.25)) * (1 - it.pop) : cur ? 1 + .018 * Math.sin(t * 5) : 1; ring.scale.set(s, s, 1); }
    it.obj.children.forEach(c => { if (c.userData.pole) c.material.opacity = it.done ? 0 : cur ? .30 : i === COURSE.next + 1 ? .10 : 0; if (c.isSprite) { c.visible = !it.done; c.material.opacity = cur ? 1 : i === COURSE.next + 1 ? .55 : .18; } });
  });
  updateGuide(t, auto ? COURSE.items[COURSE.next] : null);
  if (!auto) return;
  const it = COURSE.items[COURSE.next];
  if (it && !it.def.manual && itemReached(it)) targetReached(it);
}
function targetReached(it) {
  it.done = true; it.pop = 0; COURSE.next++;
  sfx.gate(COURSE.next); UI.pulse('ok'); UI.rumble(.1, .55, 90);
  if (it.def.type === 'ring') FX.burst(it.def, it.def.yaw || 0, it.def.r || 2.2, 0x6fe8ff);
  else FX.burst({ x: it.def.x, y: it.def.y ?? groundAt(it.def.x, it.def.z) + .4, z: it.def.z }, D.yaw, .8, 0x7dffb2, 30);
}

