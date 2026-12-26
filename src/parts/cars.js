/* ---------- road vehicles: Blender models at three distances on one texture sheet ----------
   The model file holds car_hatch, car_sedan, car_suv, car_van, car_bus (near), the same names with _L1 and _L2 (far),
   their _glass, _lamp_head, _lamp_tail, _sign and _cabin parts, car_sedan_taxi (roof sign), wheel_car, wheel_suv, wheel_van, wheel_bus,
   person_driver and person_rider. Texture sheet: colour, with the paint mask in the upper half of the alpha channel, and occlusion /
   roughness / metalness. Corners on a shut line carry a u above 1; the shader draws the line from that. */
const VEHICLES = await (async () => {
  // l: length, wx/zf/zr: wheel centres, r: tyre radius, wheel: which wheel and its own radius, seat: the driver's cushion
  const spec = {
    hatch: { l: 4.28, wx: .786, zf: -1.30, zr: 1.33, r: .322, wheel: ['car', .334], seat: [-.36, .60, -.04] },
    sedan: { l: 4.70, wx: .804, zf: -1.43, zr: 1.36, r: .334, wheel: ['car', .334], seat: [-.36, .60, -.12] },
    suv: { l: 4.50, wx: .818, zf: -1.34, zr: 1.33, r: .358, wheel: ['suv', .358], seat: [-.36, .70, -.04] },
    van: { l: 5.56, wx: .885, zf: -1.76, zr: 1.56, r: .345, wheel: ['van', .345], seat: [-.45, .84, -.80] },
    bus: { l: 12.0, wx: 1.115, zf: -3.30, zr: 2.55, r: .480, wheel: ['bus', .480], seat: [-.66, 1.00, -5.02] }
  };
  const BENCHES = [[-2.35, .85], [-1.5, .85], [.95, .85], [1.68, .85], [2.9, 1.21], [3.7, 1.21], [4.5, 1.21]]; // z and cushion height of the bus seats
  // colours in the proportions seen on real streets: mostly white, black, greys and silver, some blue and red. m: metal flakes in the paint
  const colour = (h, m) => Object.assign(new THREE.Color(h), { m }), paints = [colour(0xd2d5d5, 0), colour(0x101214, .3), colour(0x565b5f, .8), colour(0xa9adb0, 1), colour(0x213c5a, .7), colour(0xcacdce, .25), colour(0x7a1518, .4), colour(0x2b2f32, .7), colour(0x82878b, 1), colour(0x16253a, .7), colour(0x38443b, .6), colour(0x8f8574, .9)];
  const CLOTHES = [0x2c3644, 0x74706a, 0x5a2f2c, 0x1d1f22, 0x8d9299, 0x36503f, 0xb9b2a4].map(h => new THREE.Color(h));
  /* Rolling and steering, worked out from how a vehicle moved since the last frame. */
  function motion(c, kind, yaw, moved) {
    const g = spec[kind]; c.spin = ((c.spin || 0) + moved / g.r) % (Math.PI * 2);
    const turn = Math.abs(moved) > .002 ? clamp(Math.atan(wrapPi(yaw - (c.lastYaw ?? yaw)) / moved * (g.zr - g.zf)), -.55, .55) : c.steer || 0; c.steer = (c.steer || 0) + (turn - (c.steer || 0)) * .18; c.lastYaw = yaw; return c;
  }
  const files = await CAR_FILES;
  if (!files) return { spec, paints, motion, all: [], ready: false, fleet: () => ({ meshes: [], sets: {}, begin() {}, put() {}, flush() {}, sees: () => false }) }; // the trainer flies without traffic

  function unpack(raw) {
    const n = new DataView(raw.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), [PB, NB, UB] = h.b; let o = 4 + n;
    const ints = (count, k) => { const N = count * k, out = new Uint16Array(N); for (let c = 0; c < k; c++) for (let i = 0, a = 0; i < count; i++) { const s = o + c * count + i, v = raw[s] | raw[N + s] << 8; out[i * k + c] = a = a + (v >>> 1 ^ -(v & 1)) & 65535; } o += N * 2; return out; };
    const meshes = h.meshes.map(m => m.p.map(p => {
      const q = ints(p.v, 3), e = ints(p.v, 2), P = new Float32Array(p.v * 3), N = new Float32Array(p.v * 3), U = new Float32Array(p.v * 2), ps = p.e / (2 ** PB - 1), ns = 2 / (2 ** NB - 1);
      for (let i = 0; i < p.v; i++) {
        for (let c = 0; c < 3; c++) P[i * 3 + c] = p.lo[c] + q[i * 3 + c] * ps;
        let x = e[i * 2] * ns - 1, y = e[i * 2 + 1] * ns - 1; const w = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-w, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = Math.hypot(x, y, w); N.set([x / l, y / l, w / l], i * 3);
      }
      if (p.ul) { const u = ints(p.v, 2), us = p.ue / (2 ** UB - 1); for (let i = 0; i < p.v * 2; i++) U[i] = p.ul[i & 1] + u[i] * us; }
      const I = new Uint32Array(p.i); for (let i = 0, hi = 0; i < p.i; i++) { const v = I[i] = hi - (raw[o + i] | raw[o + p.i + i] << 8 | raw[o + 2 * p.i + i] << 16); if (v === hi) hi++; } o += p.i * 3;
      return { P, N, U, I, mat: h.mats[p.m] };
    }));
    const gather = (d, flip) => [...(d.mesh != null ? meshes[d.mesh].map(p => ({ ...p, flip })) : []), ...(d.children || []).flatMap(k => gather(h.nodes[k], h.nodes[k].scale?.[0] < 0))]; // symmetrical halves are stored once
    return Object.fromEntries(h.nodes.map(d => [d.name, gather(d, false)]));
  }
  const [raw, sheet, orm] = files, model = unpack(raw);
  sheet.colorSpace = THREE.SRGBColorSpace;
  for (const t of [sheet, orm]) { t.flipY = false; t.anisotropy = MAX_ANISO; t.needsUpdate = true; }

  /* What each part is, per vertex: 0 plain, 1 head lamp, 2 tail lamp, 3 lit sign, 4 bus interior, 5 bus seen from afar, 6 head lamp seen from afar;
     for glass the opacity. Second number: 0 on a shut line, 1 away from it. */
  const KIND = { '': 0, _lamp_head: 1, _lamp_tail: 2, _sign: 3, _cabin: 4 }, CLEAR = { glass: .56, glassd: .72, lens: .06 };
  function join(parts) { // [[prims, value], ...] -> one geometry
    const all = parts.flatMap(([prims, v]) => (prims || []).map(p => ({ ...p, v: v ?? CLEAR[p.mat] }))), nv = all.reduce((s, p) => s + p.P.length / 3, 0), g = new THREE.BufferGeometry();
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), K = new Float32Array(nv * 2), I = new (nv > 65535 ? Uint32Array : Uint16Array)(all.reduce((s, p) => s + p.I.length, 0)); let a = 0, b = 0;
    for (const p of all) {
      const n = p.P.length / 3, x = p.flip ? -1 : 1; P.set(p.P, a * 3); N.set(p.N, a * 3); U.set(p.U, a * 2);
      for (let i = a; i < a + n; i++) { const line = U[i * 2] > 1; if (line) U[i * 2] -= 1; K[i * 2] = p.v; K[i * 2 + 1] = line ? 0 : 1; if (p.flip) { P[i * 3] *= -1; N[i * 3] *= -1; } }
      for (let i = 0; i < p.I.length; i += 3, b += 3) { I[b] = p.I[i] + a; I[b + 1] = p.I[i + (x > 0 ? 1 : 2)] + a; I[b + 2] = p.I[i + (x > 0 ? 2 : 1)] + a; } a += n;
    }
    for (const [k, v, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['aPart', K, 2]]) g.setAttribute(k, new THREE.BufferAttribute(v, n)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
  }
  const solid = (name, plain = 0, swap = {}) => join(Object.entries(KIND).map(([k, v]) => [model[name + k], swap[v] || v || plain])), afar = k => [k === 'bus' ? 5 : 0, { 1: 6 }], geo = {};
  for (const k in spec) geo[k] = { near: solid('car_' + k), glass: join([[model[`car_${k}_glass`]]]), mid: solid(`car_${k}_L1`, ...afar(k)), far: solid(`car_${k}_L2`, ...afar(k)) };
  geo.taxi = solid('car_sedan_taxi'); for (const k of ['car', 'suv', 'van', 'bus']) geo['wheel_' + k] = solid('wheel_' + k);
  geo.driver = solid('person_driver'); geo.driverLit = solid('person_driver', 4); geo.rider = solid('person_rider', 4);
  // Where the light leaves the lamps: [x, y, z] of the right-hand one, from the lamp parts themselves.
  for (const k in spec) for (const [end, part] of [['head', '_lamp_head'], ['tail', '_lamp_tail']]) {
    const c = [0, 0, 0]; let n = 0; for (const p of model[`car_${k}${part}`]) for (let i = 0; i < p.P.length; i += 3) if (Math.abs(p.P[i]) > .3) { c[0] += Math.abs(p.P[i]); c[1] += p.P[i + 1]; c[2] += p.P[i + 2]; n++; }
    spec[k][end] = c.map(v => v / n);
  }

  /* One material for everything opaque and one for glass. iTint: paint colour. iState: brake light, lamps on, metal flakes, share of the picture while
     two levels of detail change over (negative: the one that leaves). */
  const night = { value: 0 }; DAY.listeners.push(p => { night.value = p.lamps; });
  const vert = sh => { sh.uniforms.uNight = night; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aPart; attribute vec3 iTint; attribute vec4 iState; varying vec3 vTint; varying vec2 vPart; varying vec4 vState;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = iTint; vPart = aPart; vState = iState;'); };
  const head = '#include <common>\nuniform float uNight; varying vec3 vTint; varying vec2 vPart; varying vec4 vState;';
  /* The captured surroundings were photographed above the grass. A car stands on a road, so what reaches it from below is grey, and darker than the sky;
     that gives a car its dark lower half. */
  const street = `#include <lights_fragment_maps>
    vec3 mirrorWay = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); float skyward = smoothstep(-.10, .16, mirrorWay.y), above = .5 + .5 * inverseTransformDirection(geometryNormal, viewMatrix).y;
    #define GREY(c) mix(vec3(dot(c, vec3(.2126, .7152, .0722))) * vec3(1., .975, .935), c, .10)
    radiance = mix(GREY(radiance) * .62, radiance, skyward); iblIrradiance = mix(GREY(iblIrradiance) * mix(.62, 1., above * above), iblIrradiance, smoothstep(.45, .95, above));`;
  const body = new THREE.MeshStandardMaterial({ map: sheet, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, shadowSide: THREE.DoubleSide });
  body.onBeforeCompile = sh => {
    vert(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', head)
      .replace('#include <map_fragment>', `
        if (abs(vState.w) < .999) { float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (vState.w > 0. ? grain > vState.w : grain <= -vState.w) discard; }
        #include <map_fragment>
        float paint = clamp(sampledDiffuseColor.a * 2. - 1., 0., 1.), flake = paint * vState.z; vec3 coat = min(diffuseColor.rgb, vec3(.9 * paint)); diffuseColor.rgb += coat * (vTint - 1.); diffuseColor.a = 1.; // edges between paint and glass stay free of a pale rim
        // Shut lines, 5 mm wide: how much of this pixel the nearest one covers. Distance = value / slope along the surface.
        vec3 eastward = dFdx(vViewPosition), northward = dFdy(vViewPosition), facing = cross(eastward, northward); vec2 change = vec2(dFdx(vPart.y), dFdy(vPart.y));
        float slope = max(1e-4, length(change.x * cross(northward, facing) + change.y * cross(facing, eastward)) / max(dot(facing, facing), 1e-20)), away = vPart.y / slope, half_ = max(5e-5, .5 * (abs(change.x) + abs(change.y)) / slope);
        float seam = clamp((min(.0025, away + half_) - max(-.0025, away - half_)) / (2. * half_), 0., 1.); diffuseColor.rgb *= 1. - .95 * seam;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= mix(1., .55, paint); // clear lacquer over the paint')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= 1. - seam; material.specularF90 *= 1. - seam;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vPart.x > .5) { // lamps glow by themselves
          vec3 c = sampledDiffuseColor.rgb; float lit = dot(c, vec3(.3, .6, .1));
          totalEmissiveRadiance += vPart.x < 1.5 ? vec3(1., .95, .87) * vState.y * mix(1.3, 5., uNight) : vPart.x < 2.5 ? vec3(1., .035, .02) * (.10 + 1.5 * c.r * max(0., 1. - 3. * c.g)) * (vState.x * 4. + vState.y * mix(.12, 1.5, uNight))
            : vPart.x < 3.5 ? c * mix(.75, 2.2, uNight) : vPart.x < 4.5 ? (c + .05) * vec3(1., .92, .78) * uNight * .85 : vPart.x < 5.5 ? vec3(1., .90, .74) * .30 * uNight * (1. - smoothstep(.05, .10, texture2D(roughnessMap, vRoughnessMapUv).g)) * (1. - paint)
            : vec3(1., .95, .87) * (.12 + 1.2 * lit) * vState.y * mix(1.3, 5., uNight);
        }`)
      .replace('#include <lights_fragment_maps>', street + `
        vec3 glitter = vec3(0.);
        #ifdef USE_ENVMAP
        if (flake > .01) { // metal flakes under the lacquer: a broad second reflection in the colour of the paint takes the place of most of the matt light
          glitter = getIBLRadiance(geometryViewDir, geometryNormal, .48); glitter = mix(GREY(glitter) * .62, glitter, smoothstep(-.30, .30, mirrorWay.y)) * diffuseColor.rgb * flake * (1. - seam); material.diffuseColor *= 1. - .72 * flake;
        }
        #endif
        `)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular += glitter;');
  };
  body.customProgramCacheKey = () => 'vehicle-body';
  const glass = new THREE.MeshStandardMaterial({ map: sheet, roughness: .05, metalness: 0, transparent: true, depthWrite: false });
  glass.onBeforeCompile = sh => {
    vert(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', head).replace('#include <lights_fragment_maps>', street)
      .replace('#include <opaque_fragment>', `{ // reflections stay bright however clear the pane is
          vec3 shine = (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * (vPart.x < .2 ? .6 : 1.); float a = clamp(vPart.x + dot(shine, vec3(.33)), 0., 1.);
          outgoingLight = (outgoingLight - shine) * vPart.x / max(a, .001) + shine / max(a, .001); diffuseColor.a = a * (vState.w > 0. ? vState.w : 1. + vState.w); }
        #include <opaque_fragment>`);
  };
  glass.customProgramCacheKey = () => 'vehicle-glass';

  const tier = () => { try { return renderTier; } catch { return 'high'; } }; // not set yet while the valley is being built
  /* Who is looking: your own camera, and the drone's whenever its picture is drawn as well. That one is full size for photos and clips, small on the
     phone and in the corner. k: how far detail reaches, longer when zoomed in. */
  const eyes = [], small = ['#rcWrap', '#pipFrame'].map($);
  function look() {
    const q = { medium: .72, low: .45 }[tier()] || 1; eyes.length = 0; eyes.push({ p: cam.position, f: new V3(0, 0, -1).applyQuaternion(cam.quaternion), k: q / Math.max(.2, Math.tan(cam.fov * DEG / 2) / .577) });
    try { const share = VIEW.mode === 'fpv' && !VIEW.blend ? 0 : APP.photoReq || D.rec ? 1 : APP.started && small.some(e => e && !e.hidden) ? .42 : 0; if (share) eyes.push({ p: D.pos, f: new V3(0, 0, -1).applyQuaternion(fpvCam.quaternion), k: q * share * Math.min(5, 1.3 * D.zoomS), sharp: share === 1 }); } catch {} // the aircraft does not exist yet
  }
  /* A fleet draws any number of vehicles of each shape. put() one per vehicle and frame, then flush(). */
  const M = new THREE.Matrix4(), C = new THREE.Matrix4(), W = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new V3(), one = new V3(1, 1, 1), s = new V3(), all = [];
  function fleet(root, sizes) { // sizes = { hatch: 12, ... }
    const batch = (g, n, m, shadow, order) => {
      const geom = new THREE.BufferGeometry(); for (const k in g.attributes) geom.setAttribute(k, g.attributes[k]); geom.setIndex(g.index); // shares the buffers, only the per-vehicle data is new
      const mesh = new THREE.InstancedMesh(geom, m, n);
      geom.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); geom.setAttribute('iState', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
      for (const a of [mesh.instanceMatrix, geom.attributes.iTint, geom.attributes.iState]) a.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = shadow; mesh.receiveShadow = m === body; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; if (order) mesh.renderOrder = order; root.add(mesh); return mesh;
    };
    const sets = {}, wheels = {}, need = {}, NEAR = 24; let taxis = null;
    for (const k in spec) if (sizes[k]) { const n = sizes[k], g = geo[k]; sets[k] = { near: batch(g.near, Math.min(n, NEAR), body, true), glass: batch(g.glass, Math.min(n, NEAR), glass, false, 2), mid: batch(g.mid, n, body, true), far: batch(g.far, n, body, true) }; need[spec[k].wheel[0]] = (need[spec[k].wheel[0]] || 0) + Math.min(n, NEAR) * 4; }
    for (const k in need) wheels[k] = batch(geo['wheel_' + k], need[k], body, true);
    if (sizes.taxi) taxis = batch(geo.taxi, sizes.taxi, body, false);
    const drivers = batch(geo.driver, 40, body, false), lit = sizes.bus ? batch(geo.driverLit, 8, body, false) : null, riders = sizes.bus ? batch(geo.rider, 80, body, false) : null;
    const meshes = [...Object.values(sets).flatMap(Object.values), ...Object.values(wheels), ...[taxis, drivers, lit, riders].filter(Boolean)];
    const set = (mesh, m, tint, brake, on, flake, share) => { const i = mesh.count; if (i >= mesh.instanceMatrix.count) return false; mesh.count++; mesh.setMatrixAt(i, m); const a = mesh.geometry.attributes; a.iTint.setXYZ(i, tint.r, tint.g, tint.b); a.iState.setXYZW(i, brake, on, flake, share); return true; };
    let then = 0, step = 0;
    function draw(level, S, c, kind, tint, o, share) {
      const brake = o.brake ? 1 : 0, on = o.on ? 1 : 0, flake = tint.m || 0;
      if (level || !set(S.near, C, tint, brake, on, flake, share)) { set(level < 2 ? S.mid : S.far, C, tint, brake, on, flake, share); return; }
      set(S.glass, C, tint, brake, on, 0, share);
      const w = wheels[c.wheel[0]], k = c.r / c.wheel[1];
      for (let i = 0; i < 4; i++) { const left = i & 1, zz = i < 2 ? c.zf : c.zr; q.setFromEuler(e.set(left ? o.spin || 0 : -(o.spin || 0), (left ? Math.PI : 0) + (i < 2 ? o.steer || 0 : 0), 0)); W.compose(p.set(left ? -c.wx : c.wx, c.r, zz), q, s.set(k, k, k)); set(w, M.multiplyMatrices(C, W), tint, 0, 0, 0, share); }
      if (!on) return; // nobody sits in a parked car
      const id = o.seed || 0; set(kind === 'bus' ? lit : drivers, M.multiplyMatrices(C, W.makeTranslation(...c.seat)), CLOTHES[id % 7], 0, 0, 0, share);
      if (kind === 'bus') for (let i = 0; i < 28; i++) if ((i * 7 + id * 5) % 9 < 3) { const [z, y] = BENCHES[i >> 2]; set(riders, M.multiplyMatrices(C, W.makeTranslation([-.95, .53, -.53, .95][i & 3], y, z)), CLOTHES[(i * 3 + id) % 7], 0, 0, 0, share); }
    }
    const f = {
      meshes, sets,
      begin() { for (const m of meshes) m.count = 0; look(); const now = performance.now(); step = Math.min(.1, (now - then) / 1000) / .3; then = now; },
      // Is this spot in reach of any of the cameras and not well behind it?
      sees: (x, z, reach) => eyes.some(v => { const a = x - v.p.x, b = z - v.p.z; return a * a + b * b < reach && a * v.f.x + b * v.f.z > -16; }),
      /* o belongs to the vehicle and is kept between frames: { brake, on, spin, steer, pitch, taxi, seed } */
      put(kind, x, y, z, yaw, tint, o) {
        const S = sets[kind], c = spec[kind], long = kind === 'bus' ? 5 : 1.5; let d = 1e9; for (const v of eyes) d = Math.min(d, Math.max(0, Math.hypot(x - v.p.x, y + .7 - v.p.y, z - v.p.z) - long) / v.k);
        q.setFromEuler(e.set(o.pitch || 0, yaw, 0)); C.compose(p.set(x, y, z), q, one);
        // Detail comes in at 25 m and goes at 30, so a car at the limit does not flicker, and the two models change over in a third of a second. After a jump of the camera it is there at once.
        const want = d < (o.lod === 0 ? 30 : 25) ? 0 : d < (o.lod === 2 ? 80 : 88) ? 1 : 2;
        if (o.lod == null || Math.abs(d - o.far) > 4 || eyes[1]?.sharp) { o.lod = want; o.share = 1; } else if (want !== o.lod && o.share >= 1) { o.was = o.lod; o.lod = want; o.share = 0; }
        o.far = d; if (o.share < 1) o.share = Math.min(1, o.share + step);
        draw(o.lod, S, c, kind, tint, o, Math.max(.01, o.share)); if (o.share < 1) draw(o.was, S, c, kind, tint, o, -Math.max(.01, o.share));
        if (o.taxi && d < 120) set(taxis, C, tint, 0, o.on ? 1 : 0, 0, 1);
      },
      flush() { for (const m of meshes) { m.visible = m.count > 0; if (!m.visible) continue; m.instanceMatrix.needsUpdate = m.geometry.attributes.iTint.needsUpdate = m.geometry.attributes.iState.needsUpdate = true; } }
    };
    all.push(f); return f;
  }
  return { spec, geo, body, glass, fleet, motion, paints, all, eyes, ready: true };
})();

/* ---------- valley: the car park and four cars on the road ---------- */
{
  const parked = [];
  rnd = mulberry32(1854308881); // parked cars
  for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) if (rnd() < 0.75) parked.push({ x: -108 - 18 + 2 + i * 4.0 + 0.05, z: 24 + (row ? 12 : -12), yaw: row ? 0 : Math.PI });
  const traffic = [{ lane: 1, s: -200, v: 13 }, { lane: 1, s: 120, v: 11 }, { lane: -1, s: 40, v: 12 }, { lane: -1, s: -320, v: 14 }];
  const SHAPES = ['hatch', 'suv', 'sedan', 'hatch', 'sedan', 'suv', 'hatch', 'suv'], P = VEHICLES.paints, size = { hatch: 0, sedan: 0, suv: 0, van: 1 };
  parked.forEach((c, i) => {
    c.kind = SHAPES[(i * 5 + 1) % 8]; c.tint = P[(rnd() * P.length) | 0]; size[c.kind]++;
    if (c.x < -122) { if (c.yaw) c.hidden = true; else c.z += .9; } // the first bay runs under the hangar
    c.x += ((i * 37) % 7 - 3) * .03; c.at = c.yaw + ((i * 53) % 9 - 4) * .006; // nobody parks perfectly straight
    c.y = terrainH(c.x, c.z) + .052;
    if (VEHICLES.ready && !c.hidden) addBox(c.x, c.y + .80, c.z, .95, .85, VEHICLES.spec[c.kind].l * .5, 'a parked car');
  });
  if (VEHICLES.ready) {
    traffic.forEach((c, j) => { c.kind = ['sedan', 'van', 'suv', 'hatch'][j]; c.tint = P[[4, 0, 6, 3][j]]; c.seed = j * 3 + 1; if (c.kind !== 'van') size[c.kind]++; c.o = addBox(0, 0, 0, 1.1, 0.85, 1.1, 'a passing car'); c.o.k = 2; c.o.r = 1.6; });
    const fleet = VEHICLES.fleet(scene, size), n = parked.length + traffic.length;
    // soft darkening where a car stands on the ground
    const contacts = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: vehicleContactTex(), transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), n), M = new THREE.Matrix4(), sc = new V3();
    contacts.frustumCulled = false; contacts.renderOrder = 1; scene.add(contacts);
    const shade = (i, c, x, y, z, yaw) => contacts.setMatrixAt(i, M.makeRotationY(yaw).scale(sc.set(2.5, 1, VEHICLES.spec[c.kind].l + .7)).setPosition(x, y + .012, z));
    parked.forEach((c, i) => shade(i, c, c.x, c.hidden ? -50 : c.y, c.z, c.at));
    MOVERS.push(dt => {
      fleet.begin();
      for (const c of parked) if (!c.hidden) fleet.put(c.kind, c.x, c.y, c.z, c.at, c.tint, c);
      traffic.forEach((c, j) => {
        c.s += c.v * dt * c.lane; if (c.s > 880) c.s = -880; if (c.s < -880) c.s = 880;
        const x = c.s, z = roadZ(x) + (c.lane > 0 ? 2.2 : -2.2), y = terrainH(x, z) + .045, ahead = x + c.lane * 1.5, slope = Math.atan2(terrainH(ahead, z) - y + .045, 1.5), yaw = Math.atan2(-c.lane, -(roadZ(x + c.lane) - roadZ(x)));
        VEHICLES.motion(c, c.kind, yaw, c.v * dt); c.on = 1; c.pitch = slope; fleet.put(c.kind, x, y, z, yaw, c.tint, c); shade(parked.length + j, c, x, y, z, yaw);
        c.o.cx = x; c.o.cz = z; c.o.cy = terrainH(x, z) + 0.9;
      });
      contacts.instanceMatrix.needsUpdate = true; fleet.flush();
    });
    MOVERS[MOVERS.length - 1](0); // place traffic before the first frame
  }
}
function vehicleContactTex() {
  return canvasTex(64, 160, (g, w, h) => { const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.abs(x + .5 - w / 2) / (w / 2), b = Math.abs(y + .5 - h / 2) / (h / 2), ex = Math.max(0, a - .62) / .38, ey = Math.max(0, b - .80) / .20, k = Math.max(0, 1 - Math.hypot(ex, ey)); d.data[(y * w + x) * 4 + 3] = 255 * k * k * (3 - 2 * k); } g.putImageData(d, 0, 0); });
}
