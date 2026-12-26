/* ---------- geometry helpers ---------- */
function mergeGeos(geos) { // shared vertices stay shared: half the vertex work of a flat triangle list
  const count = g => g.attributes.position.count, V = geos.reduce((n, g) => n + count(g), 0), I = geos.reduce((n, g) => n + (g.index ? g.index.count : count(g)), 0);
  const P = new Float32Array(V * 3), N = new Float32Array(V * 3), uv = geos.every(g => g.attributes.uv) && new Float32Array(V * 2);
  const C = geos.some(g => g.attributes.color) && new Float32Array(V * 3).fill(1), index = new (V > 65535 ? Uint32Array : Uint16Array)(I);
  let v = 0, i = 0;
  for (const g of geos) {
    const n = count(g), a = g.attributes; P.set(a.position.array, v * 3); N.set(a.normal.array, v * 3);
    if (C && a.color) C.set(a.color.array, v * 3); if (uv) uv.set(a.uv.array, v * 2);
    if (g.index) for (const k of g.index.array) index[i++] = v + k; else for (let k = 0; k < n; k++) index[i++] = v + k;
    v += n;
  }
  const out = new THREE.BufferGeometry(); out.setIndex(new THREE.BufferAttribute(index, 1));
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (C) out.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
/* ---------- trees ---------- */
const trees = [];
function isFree(x, z, m) {
  if (x > FIELD.cx - FIELD.w / 2 - m - 4 && x < FIELD.cx + FIELD.w / 2 + m + 4 && z > FIELD.cz - FIELD.d / 2 - m - 4 && z < 20 + m) return false;
  if (Math.hypot(x, z - 8) < 18 || (Math.abs(x - LAKESIDE.x) < 26 && Math.abs(z - LAKESIDE.z) < 20)) return false;
  if (nearRoad(x,z,m+3)) return false;
  if (Math.abs(x - PL_X) < 10 + m) return false;
  if (lakeD(x, z) < 1.35) return false;
  for (const o of OBST) if (o.k === 0 && Math.abs(x - o.cx) < o.hx + m + 2 && Math.abs(z - o.cz) < o.hz + m + 2) return false;
  if (Math.hypot(x - TOWER.x, z - TOWER.z) < 12) return false;
  if (x > -130 && x < -86 && z > 4 && z < 44) return false;
  return true;
}
function addTree(x, z, kind, s) {
  const b = terrainH(x, z);
  if (kind === 0) {
    const H = (7 + rnd() * 6) * s, cr = (2.3 + rnd() * 1.8) * s, th = H - cr * 1.3;
    trees.push({ kind, x, z, b, H, cr, th, rot: rnd() * 6.28 });
    addCyl(x, z, 0.35, b - 1, b + th, 'a tree'); addSph(x, b + th + cr * 0.8, z, cr * 0.95, 'a tree');
  } else {
    const H = (10 + rnd() * 9) * s, cr = (2 + rnd() * 1.4) * s, th = H * 0.18;
    trees.push({ kind, x, z, b, H, cr, th, rot: rnd() * 6.28 });
    addCyl(x, z, cr * 0.62, b - 1, b + H, 'a pine tree');
  }
}
{
  rnd = mulberry32(-779947330); // trees
  // a hedge line of trees down both long sides of the field
  for (let z = -80; z <= 18; z += 8 + rnd() * 3) { addTree(-46 + (rnd() - .5) * 2, z, 0, 1); if (z < -30 || z > 5) addTree(46 + (rnd() - .5) * 2, z, rnd() < .3 ? 1 : 0, 1); }
  // forest belt to the north, scattered trees elsewhere
  let n = 0, tries = 0;
  while (n < 1250 && tries < 20000) {
    tries++;
    let x, z;
    const r = rnd();
    if (r < 0.55) { x = -700 + rnd() * 1400; z = -230 - Math.pow(rnd(), 0.7) * 450; }
    else if (r < 0.7) { x = 240 + rnd() * 400; z = -300 + rnd() * 600; }
    else { const a = rnd() * 6.283, d = 70 + Math.pow(rnd(), 0.8) * 520; x = Math.cos(a) * d; z = Math.sin(a) * d; }
    if (!isFree(x, z, 3)) continue;
    if (terrainH(x, z) > 120) continue;
    addTree(x, z, z < -260 || rnd() < .25 ? (rnd() < .65 ? 1 : 0) : 0, 1);
    n++;
  }
  const foliageUniforms = { uTime: { value: 0 }, uWind: { value: new THREE.Vector2(1, .35) }, uSwayAmp: { value: 1 } };
  window._foliageU = foliageUniforms;
  const random = mulberry32(942), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sc = new V3(), P = new V3(), C = new THREE.Color(), Y = new V3(0, 1, 0);
  // What each tree is. The trees with a round crown on a bare stem are oak, ash and birch around the field and the village,
  // Scots pine out in the woods; the pointed ones are spruce, now and then a larch.
  const { oak, ash, birch, pine, spruce, larch, bush } = TREES, grown = trees.map((t, i) => {
    const pick = random() > .5 ? 1 : 0, open = Math.hypot(t.x, t.z + 40) < 190 ? 1 : .22, luck = (i * .618034) % 1;
    const model = t.kind ? (luck < .14 ? larch : spruce) : luck > open ? pine : pick ? oak : i % 3 ? ash : birch, f = treeUniforms.uForm.value[model], tall = t.kind ? t.H * 1.02 : t.th + t.cr * 1.76;
    return { x: t.x, y: t.b, z: t.z, rot: t.rot, model, s: tall / (f.y + f.z), w: (t.kind ? Math.max(t.cr * 1.04, tall * .165) : t.cr * 1.08) / f.x };
  });
  // bushes (no collision)
  rnd = mulberry32(-1765781036); const low = [];
  for (let i = 0; i < 500; i++) { const a = rnd() * 6.283, d = 25 + rnd() * 300; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (isFree(x, z, 1)) low.push([x, z]); }
  for (const [x, z] of low) { const s = .55 + rnd() * .75, rot = rnd() * 6; grown.push({ x, y: terrainH(x, z) - .14 * s, z, rot, model: bush, s: s * (.9 + rnd() * .3), w: s * 1.15 }); }
  const grove = plantTrees(grown, scene, { casters: CASTERS.valley });
  // Soft contact under the canopy remains visible outside the moving sun map.
  const occlusion = canvasTex(64,64,g=>{
    const v = g.createRadialGradient(32,32,0,32,32,32);
    v.addColorStop(0,'#070f08'); v.addColorStop(.45,'#070f0880'); v.addColorStop(1,'#070f0800');
    g.fillStyle=v; g.fillRect(0,0,64,64);
  });
  // Bake canopy projections into one ground mask so distant trees stay rooted even
  // outside the drone's shadow map. Rebaked whenever the sun settles somewhere new.
  const extent = 880;
  const paintShade = (g,w)=>{
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,w,w);
    for (const t of grown) if (Math.max(Math.abs(t.x),Math.abs(t.z)) < extent/2 - 12) paintTreeShadow(g, t, w/extent, w/2 + t.x*w/extent, w/2 + t.z*w/extent);
    paintCasters(g,w,CASTERS.valley,SHADE.valley.area.value);
  };
  const groveShade = canvasTex(2048,2048,paintShade,{srgb:false});
  SHADE.valley.key = 'day'; SHADE.valley.draw = g => { grove.shade(); paintShade(g, 2048); };
  DAY.bakeShade = () => { // the world you are in, whenever the sun has moved since it was last drawn
    const s = SHADE[WORLD.key]; if (s.key === DAY.key || !s.map.value) return;
    s.key = DAY.key; s.draw(s.map.value.image.getContext('2d')); s.map.value.needsUpdate = true;
  };
  scene.add(contactSkirts(CASTERS.valley, terrainH, .035));
  groveShade.wrapS = groveShade.wrapT = THREE.ClampToEdgeWrapping;
  groveShade.anisotropy = 1;
  SHADE.valley.map.value = groveShade;
  const nearby=trees.filter(t=>Math.hypot(t.x,t.z)<385);
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:occlusion,transparent:true,opacity:.35,depthWrite:false}),nearby.length);
  nearby.forEach((t,i)=>shade.setMatrixAt(i,M.makeScale(3*t.cr,1,3*t.cr).setPosition(t.x-.45,t.b+.06,t.z-.45)));
  scene.add(shade);
  // Short wind-driven blades close to the field.
  const blade = new THREE.BufferGeometry(), verts = [], tint = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, x = Math.cos(a), z = Math.sin(a), r = .09 * i;
    const height = .68 + random()*.42;
    // Tapered blades with the upper half combed out from the crown.
    const v = (radius, width, up) => [x*radius-z*width, height*up, z*radius+x*width];
    const a0 = v(r, -.041, 0), b0 = v(r, .041, 0), a1 = v(r+.08,-.026,.62), b1 = v(r+.08,.026,.62);
    verts.push(...a0,...b0,...a1, ...a1,...b0,...b1, ...a1,...b1,...v(r+.35,0,1));
    const base = [.14,.23,.13], mid = [.58,.79,.51];
    tint.push(...base,...base,...mid, ...mid,...base,...mid, ...mid,...mid,1.32,1.27,.89);
  }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  blade.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const wash = { value: new THREE.Vector3() };
  foliageUniforms.uWash = wash; foliageUniforms.uFocus = { value: new THREE.Vector2(1e4, 2e4) }; // the launch picture lets blades out of its focus shrink away
  const turf = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  DAY.listeners.push(p => turf.color.setRGB(...p.leaf));
  turf.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, foliageUniforms);
    sh.vertexShader = 'uniform float uTime, uSwayAmp; uniform vec2 uWind, uFocus; uniform vec3 uWash;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 root = instanceMatrix[3].xyz;
      float eye = distance(cameraPosition,root);
      float gust = sin(dot(root.xz, vec2(.87, .51)) - uTime*2.8);
      vec2 away = root.xz-uWash.xy;
      float d = length(away);
      float pressure = uWash.z * (1.-smoothstep(.25,1.9,d)) * (.9+.1*sin(18.*d-uTime*13.));
      float reach = smoothstep(.22,.9,eye) * (1.-smoothstep(17.,48.,eye)) * (1.-smoothstep(uFocus.x,uFocus.y,eye));
      transformed.y *= reach; transformed.xz *= smoothstep(0.,.25,reach); // gone altogether at the end, not a dark speck
      vec2 bend = (.022*uWind + gust*vec2(.125,.055))*uSwayAmp;
      transformed.xz += transformed.y*(bend + pressure*away/max(.1,d)*1.5);
      transformed.y *= 1.-.65*pressure;
    `);
  };
  // Group by field tile so Three can reject entire patches outside the view.
  // Preserve random order within each tile for distance-based thinning.
  const tiles = new Map(), tileSize = 20;
  let count = 0;
  for (let i = 0; i < 55000 && count < 48000; i++) {
    const mown = random() < .49;
    let x = (random() - .5) * 71, z = random() * 111 - 83.5;
    if (mown) {
      if (Math.abs(x) > 32.8 || z < -80.8 || z > 24.8 || Math.abs(z+28) < .2 ||
          Math.abs(Math.hypot(x,z+28)-9) < .2 || (Math.abs(x)<6 && (z>8 || Math.abs(z%10)<1.3)) || Math.hypot(x,z)<1.1) continue;
    } else {
      x = (random() < .5 ? -1 : 1) * (36 + random() * 16);
      if (random() < .25) { x = random() * 96 - 48; z = -84 - random() * 13; }
    }
    const patch = vnoise(x*.31, z*.31);
    const size = (mown ? .054 : .20) * (.42 + random()*.62 + patch*.5);
    P.set(x, terrainH(x,z) + (mown ? .018 : -.015), z);
    Q.setFromAxisAngle(Y, random()*6.28); Sc.set(size, size, size);
    const key = 32*Math.floor(x/tileSize) + Math.floor(z/tileSize);
    if (!tiles.has(key)) tiles.set(key, {matrices:[], colors:[]});
    const tile = tiles.get(key);
    M.compose(P,Q,Sc).toArray(tile.matrices, tile.matrices.length);
    C.setHSL(.21 + patch*.066, .51, .103 + random()*.115).toArray(tile.colors, tile.colors.length);
    count++;
  }
  const patches = [];
  for (const {matrices,colors} of tiles.values()) {
    const mesh = new THREE.InstancedMesh(blade, turf, colors.length/3);
    mesh.instanceMatrix.array.set(matrices);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(colors),3);
    mesh.layers.set(GRASS_LAYER);
    mesh.computeBoundingSphere();
    mesh.visible = false; // no distant field blades in the close-up launch scene
    patches.push(mesh); scene.add(mesh);
  }
  tiles.clear();
  MOVERS.push(() => {
    const quality = foliageUniforms.uSwayAmp.value;
    const density = (quality > .5 ? .66 : quality > 0 ? .27 : 0) * (1 - .7 * smoothstep(3.5, 12, cam.position.y));
    for (const tile of patches) {
      const distance = tile.boundingSphere.center.distanceTo(cam.position);
      tile.count = Math.round(tile.instanceMatrix.count * density * (1-smoothstep(9,44,distance)));
      tile.visible = tile.count > 0;
    }
  });
  // Close-cut apron. One instanced draw, only visible near the launch mat.
  // Share the bend shader and use a fixed seed so returning to the pad looks identical.
  const lawn = new THREE.InstancedMesh(blade, turf, 8400), seed = mulberry32(847);
  let lakeHeights;
  const local = new Float32Array(lawn.count * 2);
  for (let i = 0; i < lawn.count; i++) {
    const a = seed()*6.283, r = .606 + seed()**1.23*3.8;
    const x = r*Math.cos(a), z = r*Math.sin(a);
    const size = (.019 + .034*seed())*(.68+.54*vnoise(x*3,z*3));
    const cut = Math.abs(r-2.6)<.065 ? .012 : size;
    local[i*2] = x; local[i*2+1] = z;
    Q.setFromAxisAngle(Y,seed()*6.28);
    lawn.setMatrixAt(i,M.compose(P.set(x,.018,z),Q,Sc.set(size*1.44,cut,size*1.44)));
    lawn.setColorAt(i,C.setHSL(.217+seed()*.058,.43,.10+seed()*.082));
  }
  lawn.layers.set(GRASS_LAYER);
  lawn.frustumCulled = false;
  scene.add(lawn);
  apron.place = () => {
    const atLake = WORLD.place === 'lake', m = lawn.instanceMatrix.array;
    if (atLake && !lakeHeights) {
      lakeHeights = new Float32Array(lawn.instanceMatrix.count);
      for (let i=0; i<lakeHeights.length; i++)
        lakeHeights[i] = terrainH(SPOT.x+local[i*2], SPOT.z+local[i*2+1]);
    }
    for (let i=0; i<lawn.instanceMatrix.count; i++) {
      const off = i*16;
      m[off+12] = SPOT.x + local[i*2];
      m[off+14] = SPOT.z + local[i*2+1];
      m[off+13] = atLake ? lakeHeights[i] - .005 : .018;
    }
    lawn.instanceMatrix.needsUpdate = true;
  };
  apron.mesh = lawn;
  // Reed beds follow the actual waterline rather than the ellipse used to
  // size the basin. Keep a gap at the jetty and an open view from the mat.
  // Six tapered leaves share the grass shader so rotor wash can bend them.
  {
    const rand = mulberry32(1557), roots = [];
    for (let j = 0; j < 120; j++) {
      const angle = (j + rand()) * Math.PI * 2 / 120, u = Math.cos(angle), v = Math.sin(angle);
      const dx = LAKE.rx * u, dz = LAKE.rz * v;
      let low = .76, high = 1.30;
      for (let k = 0; k < 9; k++) {
        const r = (low + high) * .5;
        if (terrainH(LAKE.x + r * dx, LAKE.z + r * dz) < LAKE.level) low = r;
        else high = r;
      }
      const cx = LAKE.x + dx * high, cz = LAKE.z + dz * high;
      const patch = vnoise(cx * .061, cz * .061);
      if (patch < .39 || (cz > 0 && (Math.abs(cx - LAKESIDE.x - 13) < 7 || Math.abs(cx - LAKESIDE.x) < 4))) continue;
      for (let k = 0; k < 36; k++) {
        const along = (rand() - .5) * 5, across = (rand() - .5) * 1.8;
        const x = cx - along * v + across * u, z = cz + along * u + across * v;
        const y = terrainH(x, z), depth = LAKE.level - y;
        if (depth < -.21 || depth > .29) continue;
        const scale = (.54 + rand() * .49) * (.55 + patch * .70) * (1 - Math.abs(depth) * .95);
        roots.push([x, y - .07, z, scale, rand()]);
      }
    }
    // Random order keeps every shore populated at the lower density setting.
    for (let i = roots.length - 1; i > 0; i--) {
      const k = Math.floor(rand() * (i + 1));
      [roots[i], roots[k]] = [roots[k], roots[i]];
    }
    const reeds = new THREE.InstancedMesh(blade, turf, roots.length);
    roots.forEach(([x, y, z, scale, hue], i) => {
      Q.setFromAxisAngle(Y, rand() * 6.28);
      reeds.setMatrixAt(i, M.compose(P.set(x, y, z), Q, Sc.set(.34 * scale, scale, .34 * scale)));
      reeds.setColorAt(i, C.setHSL(.155 + hue * .071, .43, .135 + rand() * .105));
    });
    reeds.layers.set(GRASS_LAYER);
    reeds.visible = false;
    scene.add(reeds);
    MOVERS.push(() => {
      const sway = foliageUniforms.uSwayAmp.value;
      reeds.visible = !WORLD.city && sway > 0 && Math.abs(cam.position.x - LAKE.x) < LAKE.rx + 64
        && Math.abs(cam.position.z - LAKE.z) < LAKE.rz + 60 && cam.position.y < 48;
      if (reeds.visible) reeds.count = sway > .5 ? reeds.instanceMatrix.count : Math.ceil(reeds.instanceMatrix.count * .66);
    });
  }
  // Meadow: tall grass and wildflowers wrap around the camera wherever you fly low over open ground.
  const M_N = 6400, F_N = 560, SPAN = 42, meadow = new THREE.InstancedMesh(blade, turf, M_N), seeds = [], fc = new THREE.Color();
  const petal = [], pc = [], pn = 6; for (let i = 0; i < pn; i++) { const a = i / pn * 6.283, b = a + .62; petal.push(0, 1, 0, Math.cos(a) * .16, 1.05, Math.sin(a) * .16, Math.cos(b) * .16, 1.05, Math.sin(b) * .16); pc.push(1.0, .85, .2, 1, 1, 1, 1, 1, 1); } petal.push(-.012, 0, 0, .012, 0, 0, 0, 1, 0); pc.push(.2, .34, .12, .2, .34, .12, .3, .45, .16);
  const flowerGeo = new THREE.BufferGeometry(); flowerGeo.setAttribute('position', new THREE.Float32BufferAttribute(petal, 3)); flowerGeo.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
  const flowers = new THREE.InstancedMesh(flowerGeo, turf, F_N), petals = [0xffffff, 0xf6d743, 0x8f7bd8, 0xe8658b, 0xffffff, 0xf2a33a];
  for (let i = 0; i < M_N + F_N; i++) { const f = i >= M_N; seeds.push({ x: random() * SPAN, z: random() * SPAN, cx: 1e9, cz: 0, rot: random() * 6.28, s: f ? .18 + random() * .20 : .12 + random() * .20 }); if (f) flowers.setColorAt(i - M_N, fc.setHex(petals[(random() * 6) | 0])); else meadow.setColorAt(i, fc.setHSL(.19 + random() * .07, .5, .13 + random() * .11)); }
  for (const m of [meadow, flowers]) { m.frustumCulled = false; m.layers.set(GRASS_LAYER); m.visible = false; scene.add(m); }
  const openGround = (x, z) => !(Math.abs(x - FIELD.cx) < FIELD.w / 2 + 1 && Math.abs(z - FIELD.cz) < FIELD.d / 2 + 1) && !nearRoad(x, z, 2.2) && lakeD(x, z) > 1.12 && !(x > -128 && x < -88 && z > 4 && z < 44) && !(Math.abs(x) < 3 && z > 24 && z < 60);
  MOVERS.push(() => {
    const h = WORLD.city ? 99 : cam.position.y - terrainH(cam.position.x, cam.position.z), show = h < 13 && foliageUniforms.uSwayAmp.value > 0;
    meadow.visible = flowers.visible = show; if (!show) return;
    meadow.count = Math.round((foliageUniforms.uSwayAmp.value > .5 ? M_N : M_N >> 1) * (1 - .75 * smoothstep(3.5, 11, h))); let dirtyM = false, dirtyF = false;
    // Look ahead of the camera rather than behind it.
    const ox = cam.position.x - cam.matrixWorld.elements[8] * SPAN * .32 - SPAN / 2, oz = cam.position.z - cam.matrixWorld.elements[10] * SPAN * .32 - SPAN / 2;
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i], cx = Math.ceil((ox - s.x) / SPAN), cz = Math.ceil((oz - s.z) / SPAN); if (cx === s.cx && cz === s.cz) continue; s.cx = cx; s.cz = cz;
      const x = s.x + cx * SPAN, z = s.z + cz * SPAN, f = i >= M_N, patch = vnoise(x * .07, z * .07), size = !openGround(x, z) || (f && patch < .52) ? 0 : s.s * (.40 + .90*patch) * smoothstep(1.8,4.8,Math.hypot(x-LAKESIDE.x,z-LAKESIDE.z));
      Q.setFromAxisAngle(Y, s.rot); M.compose(P.set(x, terrainH(x, z) - .02, z), Q, Sc.set(size, size, size)); if (f) { flowers.setMatrixAt(i - M_N, M); dirtyF = true; } else { meadow.setMatrixAt(i, M); dirtyM = true; }
    }
    if (dirtyM) meadow.instanceMatrix.needsUpdate = true; if (dirtyF) flowers.instanceMatrix.needsUpdate = true;
  });
}

/* Pebble bars below the bank, clustered by shoreline exposure. */
{
  const random = mulberry32(739), rocks = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1,0), new THREE.MeshStandardMaterial({roughness:.96,flatShading:true}), 1100);
  const xf = new THREE.Object3D(), color = new THREE.Color();
  let count = 0;
  for (let n=0; n<14000 && count<1100; n++) {
    const x=LAKE.x+(random()-.5)*LAKE.rx*2.5, z=LAKE.z+(random()-.5)*LAKE.rz*2.5;
    const d=lakeD(x,z), h=terrainH(x,z);
    if (d < .97 || d > 1.28 || h < LAKE.level-.22 || vnoise(x*.10,z*.10)<.39) continue;
    const r=.055+.36*random()**3;
    xf.position.set(x,h-.04,z); xf.rotation.set(random()*.55,random()*6.28,random()*.42);
    xf.scale.set(1.5*r,.63*r,r); xf.updateMatrix();
    rocks.setMatrixAt(count,xf.matrix);
    rocks.setColorAt(count++,color.setHSL(.08+random()*.04,.09,.085+random()*.17));
  }
  rocks.count=count; rocks.receiveShadow=true; scene.add(rocks);
}

/* ---------- distant woodland (scenery only): dark spruce, a few larches and pines along its edges ---------- */
{
  const random = mulberry32(8043), wood = [], { pine, spruce, larch, ash } = TREES;
  // Overlapping groves follow broad belts with smaller clearings along their edges.
  for (let z=-950; z<950; z+=8) for (let x=-950; x<950; x+=8) {
    const px=x+random()*8, pz=z+random()*8, r=Math.hypot(px,pz);
    if (r<430 || r>950) continue;
    const grove = vnoise(px*.006+12,pz*.009);
    const density = smoothstep(.43,.72,grove*.71 + .29*vnoise(px*.027,pz*.027));
    if (random() >= density*smoothstep(430,510,r)*(1-smoothstep(860,950,r))) continue;
    const luck = random() + .10*density, model = luck < .05 ? ash : luck < .11 ? larch : luck < .17 ? pine : spruce, h = (11+random()*10)*(.78+.4*grove);
    // Deep in the wood only the tops are in the sun.
    if (!nearRoad(px,pz,h*.27+2)) wood.push({ x: px, y: terrainH(px,pz)-.6, z: pz, rot: random()*6.28, model, s: h/9.7, w: h/9.7*(model === spruce ? .82 : .9), tint: .92, shade: h*.62*density });
  }
  plantTrees(wood, scene, { near: false, shadow: false });
}

/* ---------- a small herd on the far meadow ---------- */
{
  const box = (w, h, l, x, y, z, c) => { const g = new THREE.CapsuleGeometry(Math.min(w, h) / 2, Math.max(.02, l - Math.min(w, h)), 4, 10).rotateX(Math.PI / 2); g.scale(w / Math.min(w, h), h / Math.min(w, h), 1).translate(x, y, z); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const p = c === 1 ? (vnoise(g.attributes.position.getX(i) * 3.1 + 7, g.attributes.position.getZ(i) * 3.3 + g.attributes.position.getY(i) * 2) > .5 ? [.93, .90, .84] : [.42, .23, .13]) : c; a.set(p, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const pale = [.9, .86, .8], dark = [.2, .13, .1], parts = [box(.72, .82, 1.75, 0, 1.12, 0, 1), box(.36, .52, .66, 0, 1.42, -1.02, 1), box(.30, .30, .56, 0, 1.36, -1.34, pale), box(.26, .16, .16, 0, 1.30, -1.62, [.85, .62, .56]), box(.34, .22, .3, 0, .74, .48, [.88, .68, .62])];
  for (const s of [-1, 1]) { parts.push(box(.16, .05, .22, s * .26, 1.58, -1.1, dark)); for (const z of [-.62, .66]) { const g = new THREE.CylinderGeometry(.085, .07, .86, 7).translate(s * .23, .43, z), n = g.attributes.position.count, a = new Float32Array(n * 3).fill(.8); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); } }
  const herd = new THREE.InstancedMesh(mergeGeos(parts), new THREE.MeshLambertMaterial({ vertexColors: true }), 11), r = mulberry32(404), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0);
  for (let i = 0; i < 11; i++) { let x, z; do { x = 58 + r() * 34; z = -118 - r() * 38; } while (!isFree(x, z, 1)); m.compose(new V3(x, terrainH(x, z), z), q.setFromAxisAngle(up, r() * 6.3), new V3(1, 1, 1).multiplyScalar(.92 + r() * .16)); herd.setMatrixAt(i, m); addCyl(x, z, .9, -2, terrainH(x, z) + 1.8, 'a cow'); }
  herd.castShadow = true; scene.add(herd);
}

