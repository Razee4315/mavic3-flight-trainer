/* ---------- pilot (you): a person holding the remote whose head and shoulders follow the drone ----------
   Faces −Z. Units: metres, feet at y = 0. The figure is a MakeHuman body (CC0) posed and dressed in Blender; see game/people/pack_people.py. */
// Bake rigid details in local coordinates while retaining each independently animated pivot.
function batchRigid(root, skip = []) {
  const buckets = new Map();
  function visit(parent, transform) {
    for (const child of parent.children) {
      if (skip.includes(child) || child.isSprite) continue;
      child.updateMatrix();
      const local = transform.clone().multiply(child.matrix);
      if (child.isMesh) {
        const key = child.material.uuid + child.castShadow;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push([child, local]);
      } else visit(child, local);
    }
  }
  visit(root, new THREE.Matrix4());
  for (const parts of buckets.values()) {
    if (parts.length < 2) continue;
    const src = parts[0][0];
    const combined = new THREE.Mesh(mergeGeos(parts.map(([m, transform]) => {
      m.removeFromParent();
      return m.geometry.clone().applyMatrix4(transform);
    })), src.material);
    combined.castShadow = src.castShadow;
    combined.receiveShadow = src.receiveShadow;
    root.add(combined);
  }
}
const pilot = new THREE.Group();
// Torso and head are bones, so turning them bends the jacket and the neck instead of rotating a block.
const PIL = { torso: new THREE.Bone(), head: new THREE.Bone(), screen: null, yaw: 0, pit: 0.1, sticks: [] };
{
  const HIP = new V3(0, .95, 0), T = PIL.torso, H = PIL.head, hips = new THREE.Bone(), body = new THREE.Group(), at = a => new V3(...a); body.position.y = .013; pilot.add(body); // he stands on the mat, not in it
  T.position.copy(HIP); H.position.set(0, .585, -.012); body.add(hips, T); T.add(H);
  const mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const M = (color, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

  // the remote in his hands: sticks and picture move, the rest is part of the model. Millimetres, origin on the face.
  const R = new THREE.Group(); R.position.set(0, 1.165, -.335).sub(HIP); R.rotation.x = 26 * DEG; // the place and tilt he was posed with
  R.scale.setScalar(.001); T.add(R);
  const steel = M(0x9a9fa5, .32, { metalness: .85 }), rubber = M(0x17181a, .8), turned = new THREE.LatheGeometry([[3.15, 13.6], [2.5, 14.4], [2.15, 15.2], [2.15, 20], [3.3, 23], [4, 23.2]].map(([r, y]) => new THREE.Vector2(r, y)), 10), sleeve = new THREE.LatheGeometry([[0, 23.1], [4, 23.2], [4.65, 25.3], [4.75, 29.3], [4.2, 29.9], [3.2, 31.6], [0, 31.2]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  for (const s of [-1, 1]) {
    const stick = new THREE.Group(); stick.position.set(s * 45.7, -8.8, -25.2); R.add(stick); mesh(turned, steel, stick); mesh(sleeve, rubber, stick); // it pivots at the middle of the dome
    PIL.sticks.push({ stick, thumb: new THREE.Bone(), base: new V3(), reach: new V3(0, 0, -.05), s });
  }
  PIL.screen = mesh(new THREE.PlaneGeometry(150, 67.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9cc4e8 }), R, 0, 1.6, -96); PIL.screen.castShadow = PIL.screen.receiveShadow = false;

  // Camera bag at his feet: a soft padded shoulder bag that sags where nothing holds it up, with zips, a front pocket and a webbing strap.
  const bag = new THREE.Group(); bag.position.set(.52, 0, .1); bag.rotation.y = .5; body.add(bag);
  {
    const cloth = canvasTex(256, 256, (g, w, h) => { // canvas weave, a piped seam round every panel and a row of stitches inside it
      g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const v = ((x + y) / 4 & 1 ? 196 : 176) + Math.sin(x * 12.98 + y * 78.2) * 14 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 3, 3); }
      g.lineWidth = 5; g.strokeStyle = '#8b8b8b'; g.strokeRect(6, 6, w - 12, h - 12); g.lineWidth = 2; g.strokeStyle = '#555'; g.strokeRect(10, 10, w - 20, h - 20); g.setLineDash([7, 4]); g.strokeStyle = '#efefef'; g.strokeRect(17, 17, w - 34, h - 34);
    }, { srgb: false }), weave = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#aaa'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) { g.fillStyle = y / 4 & 1 ? '#c4c4c4' : '#8e8e8e'; g.fillRect(0, y, w, 3); } g.fillStyle = '#666'; g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h); }, { srgb: false });
    const pack = M(0x4a5157, .93, { map: cloth, bumpMap: cloth, bumpScale: 1.4 }), webbing = M(0x3a3c40, .9, { map: weave, bumpMap: weave, bumpScale: 1, side: THREE.DoubleSide }), zip = M(0x1a1b1d, .55), pull = M(0x9da1a6, .35, { metalness: .85 });
    // a box with rounded, slightly blown-out sides; the top hangs a little in the middle
    const soft = (w, h, d, sag, bulge, n = 12) => { const g = new THREE.BoxGeometry(2, 2, 2, n, Math.ceil(n * .7), Math.ceil(n * .7)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const X = x * Math.sqrt(1 - .16 * y * y - .16 * z * z + .03 * y * y * z * z), Y = y * Math.sqrt(1 - .16 * x * x - .16 * z * z), Z = z * Math.sqrt(1 - .16 * x * x - .16 * y * y), low = y < 0 ? -y : 0; p.setXYZ(i, X * w / 2 * (1 + bulge * .4 * (1 - y * y) * (1 - z * z)) * (1 + .03 * low), Math.max(-h / 2 * .93, Y * h / 2 - (y > 0 ? sag * (1 - x * x) * y : 0) + .003 * Math.sin(x * 7 + z * 4) * (y > .3 ? 1 : 0)), Z * d / 2 * (1 + bulge * (1 - x * x) * (1 - y * y)) * (1 + .05 * low)); } g.computeVertexNormals(); return g; };
    mesh(soft(.37, .205, .2, .014, .10), pack, bag, 0, .096, 0); mesh(soft(.27, .125, .06, .006, .16, 8), pack, bag, 0, .073, .104); for (const s of [-1, 1]) mesh(soft(.05, .115, .14, .006, .12, 6), pack, bag, s * .183, .068, 0);
    const line = (pts, r, m, n = 28) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(at)), n, r, 5), m, bag);
    line([[-.165, .15, -.05], [-.17, .153, .03], [-.13, .155, .094], [0, .156, .106], [.13, .155, .094], [.17, .153, .03], [.165, .15, -.05]], .0042, zip, 40); line([[-.115, .118, .124], [0, .121, .139], [.115, .118, .124]], .0036, zip);
    // zip pulls: a slider and a short cord loop
    for (const [x, y, z, a] of [[.118, .154, .101, .5], [.06, .119, .139, .15]]) { const q = mesh(new THREE.BoxGeometry(.012, .008, .006), pull, bag, x, y, z); q.rotation.y = a; const c = mesh(new THREE.BoxGeometry(.005, .026, .0025), webbing, bag, x + .002, y - .017, z + .005); c.rotation.set(.18, a, .12); }
    const strap = (pts, wide, n, thick = .0022) => { // a flat band that lies on what is under it
      const c = new THREE.CatmullRomCurve3(pts.map(at)), P = [], U = [], I = [], up = new V3(), side = new V3(), out = new V3(), p = new V3(), d = new V3();
      for (let i = 0; i <= n; i++) { c.getPoint(i / n, p); c.getTangent(i / n, d); out.set(p.x * .55, p.y - .09, p.z).normalize(); if (p.y < .02) out.set(0, 1, 0); side.crossVectors(d, out).normalize().multiplyScalar(wide / 2); up.crossVectors(side, d).normalize().multiplyScalar(thick); for (const [s, t, u] of [[-1, 0, 0], [-1, 1, .02], [1, 1, .98], [1, 0, 1], [-1, 0, 0]]) { P.push(p.x + side.x * s + up.x * t, p.y + side.y * s + up.y * t, p.z + side.z * s + up.z * t); U.push(u, i / n * c.getLength() / wide * .5); } if (i) for (let k = 0; k < 4; k++) { const a = i * 5 + k; I.push(a - 5, a - 4, a, a, a - 4, a + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return mesh(g.toNonIndexed(), webbing, bag);
    };
    strap([[-.196, .128, -.02], [-.21, .17, -.005], [-.165, .206, .035], [-.09, .203, .09], [-.02, .155, .15], [.05, .075, .178], [.11, .018, .186], [.185, .006, .165], [.24, .006, .10], [.236, .035, .03], [.212, .09, -.01], [.196, .128, -.02]], .036, 64);
    strap([[-.066, .188, 0], [-.058, .214, 0], [-.03, .228, .004], [.03, .228, .004], [.058, .214, 0], [.066, .188, 0]], .024, 18);
    for (const s of [-1, 1]) { const ring = mesh(new THREE.TorusGeometry(.0125, .0021, 6, 14), pull, bag, s * .199, .122, -.02); ring.rotation.y = Math.PI / 2; ring.scale.y = .8; }
    batchRigid(bag);
  }
  const ground = footShade(3); ground.start(); ground.put(.52, .003, .1, .5, .56, .40, .72); ground.done(); body.add(ground.mesh); // the dark line under bag and shoes

  // The figure. It is fetched on the side: the first screen does not wait, and if a file never arrives the simulator simply has no pilot.
  Promise.all([unpackFile('./models/pilot.m3d'), picture('./textures/pilot.webp'), picture('./textures/pilot-nr.webp')]).then(async ([raw, picture, relief]) => {
    const { head: file, geometry } = skinReader(raw), parts = [];
    picture.colorSpace = THREE.SRGBColorSpace; picture.anisotropy = relief.anisotropy = Math.min(4, MAX_ANISO);
    // Hips and legs stand still, the torso turns with arms and remote, then the head, then one bone in each thumb. Bind them in the pose he was made in, whatever he is doing by now.
    const pose = [T, H].map(b => [b, b.position.clone(), b.quaternion.clone()]); T.position.copy(HIP); T.quaternion.identity(); H.quaternion.identity(); H.position.copy(at(file.neck)).sub(HIP); pose[1][1].copy(H.position);
    for (const p of PIL.sticks) { const f = file.thumbs[p.s < 0 ? 'L' : 'R']; p.base.copy(at(f.mcp)).sub(HIP); p.thumb.position.copy(p.base); p.thumb.quaternion.identity(); p.reach.copy(at(f.tip)).sub(at(f.mcp)); T.add(p.thumb); }
    pilot.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton([hips, T, H, PIL.sticks[1].thumb, PIL.sticks[0].thumb]);
    const dressed = (part, material) => {
      const g = geometry(part), { B, W } = g.userData; g.userData = {}; g.setAttribute('skinIndex', new THREE.BufferAttribute(B, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true));
      const o = new THREE.SkinnedMesh(g, material); o.visible = false; body.add(o); o.updateMatrixWorld(true); o.bind(skeleton); o.boundingSphere = new THREE.Sphere(new V3(0, .9, 0), 1.3); o.castShadow = o.receiveShadow = true; parts.push(o); return o;
    };
    // red and green hold the slope of every seam and fold, blue holds how matt the surface is
    const cloth = new THREE.MeshStandardMaterial({ map: picture, normalMap: relief, roughness: 1, side: THREE.DoubleSide });
    cloth.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'vec3 relief = texture2D(normalMap, vNormalMapUv).xyz; float roughnessFactor = relief.b;').replace('#include <normal_fragment_maps>', 'vec2 slope = relief.xy*2.-1.; normal = normalize(tbn * vec3(slope, sqrt(max(.05, 1.-dot(slope, slope)))));'); };
    dressed(file.body, cloth);
    dressed(file.lens, new THREE.MeshPhysicalMaterial({ color: 0x0b0d10, roughness: .07, metalness: .2, clearcoat: 1, side: THREE.DoubleSide })).receiveShadow = false;
    for (const [b, p, q] of pose) { b.position.copy(p); b.quaternion.copy(q); }
    ground.start(); ground.put(.52, .003, .1, .5, .56, .40, .72); for (const [x, z, yaw, wide, long] of file.feet) ground.put(x, .003, z, yaw, wide * 1.75, long * 1.45, .85); ground.done();
    await PIPE.compile(scene, cam).catch(() => {}); // linked before he is shown, so nothing stutters
    for (const o of parts) o.visible = true; renderer.shadowMap.needsUpdate = true;
  }).catch(e => console.warn('The pilot did not load', e));
  pilot.position.copy(PILOT); scene.add(pilot);
}
const _pe = new V3(), _tip = new V3(), _dir = new V3();
function updatePilot(dt, t) {
  pilot.visible = VIEW.mode !== 'pilot' || !APP.started || APP.paused && !APP.started;
  const dx = D.pos.x - PILOT.x, dz = D.pos.z - PILOT.z, dy = D.pos.y - (PILOT.y + 1.66);
  const yaw = clamp(Math.atan2(-dx, -dz), -2.3, 2.3), pit = clamp(Math.atan2(dy, Math.max(0.5, Math.hypot(dx, dz))), -0.55, 1.15);
  const k = 1 - Math.exp(-dt * 5);
  PIL.yaw += (yaw - PIL.yaw) * k; PIL.pit += (pit - PIL.pit) * k;
  PIL.torso.rotation.y = PIL.yaw * 0.4; PIL.torso.position.y = 0.95 + Math.sin(t * 1.4) * 0.0025;
  PIL.torso.rotation.x = -.036 + .008*Math.sin(t*1.4) + .05*PIL.pit;
  PIL.torso.rotation.z = .009*Math.sin(t*.69);
  for (const { stick, thumb, base, reach, s } of PIL.sticks) {
    const x = s < 0 ? STK.lx : STK.rx, y = s < 0 ? STK.ly : STK.ry;
    stick.rotation.set(-y * .46, 0, -x * .46);
    // the thumb pad rides on the crown, 32 mm above the pivot: the thumb turns toward it and stretches the last bit
    _pe.set(0, .032, 0); _tip.copy(_pe).applyQuaternion(stick.quaternion).sub(_pe).applyQuaternion(stick.parent.quaternion).add(reach);
    thumb.quaternion.setFromUnitVectors(_pe.copy(reach).normalize(), _dir.copy(_tip).normalize());
    thumb.position.copy(base).add(_tip).sub(_pe.copy(reach).applyQuaternion(thumb.quaternion));
  }
  PIL.head.rotation.set(PIL.pit * 0.81, PIL.yaw * 0.6, -.025*PIL.yaw, 'YXZ');
}
