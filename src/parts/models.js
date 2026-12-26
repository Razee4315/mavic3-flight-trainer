/* ---------- packed models (.m3d): made by tools/pack_model.py from Blender's export ----------
   Positions, normals and picture coordinates are stored as small whole numbers, each as the difference from the one before,
   low bytes first, and squeezed. A packed mesh can be opened offline or streamed from the host. */
function inflateByHand(z) { // for phones that lack DecompressionStream
  let p = 2, bits = 0, hold = 0, o = 0, out = new Uint8Array(1 << 20);
  const take = n => { while (bits < n) { if (p >= z.length) throw Error('Truncated model'); hold |= z[p++] << bits; bits += 8; } const v = hold & (1 << n) - 1; hold >>>= n; bits -= n; return v; };
  const tree = lens => { const c = new Uint16Array(16), at = new Uint16Array(16), s = new Uint16Array(lens.length); for (const l of lens) c[l]++; c[0] = 0; for (let i = 1; i < 16; i++) at[i] = at[i - 1] + c[i - 1]; lens.forEach((l, i) => { if (l) s[at[l]++] = i; }); return { c, s }; };
  const next = t => { let code = 0, first = 0, i = 0; for (let l = 1; l <= 15; l++) { code |= take(1); const n = t.c[l]; if (code - n < first) return t.s[i + code - first]; i += n; first = first + n << 1; code <<= 1; } throw Error('Invalid model code'); };
  const put = b => { if (o >= 32 * 1024 * 1024) throw Error('Model too large'); if (o === out.length) { const w = new Uint8Array(o * 2); w.set(out); out = w; } out[o++] = b; };
  for (let last = 0; !last;) {
    last = take(1); const type = take(2);
    if (type === 3) throw Error('Invalid model block');
    if (!type) { bits = hold = 0; const n = z[p] | z[p + 1] << 8; p += 4; if (p + n > z.length) throw Error('Incomplete model'); for (let i = 0; i < n; i++) put(z[p++]); continue; }
    let L, D;
    if (type === 1) { L = tree(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); D = tree(Array(30).fill(5)); }
    else {
      const nl = take(5) + 257, nd = take(5) + 1, nc = take(4) + 4, k = Array(19).fill(0); for (let i = 0; i < nc; i++) k[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = take(3);
      const t = tree(k), l = []; while (l.length < nl + nd) { const v = next(t); if (v < 16) l.push(v); else { const w = v === 16 ? l.at(-1) : 0; for (let i = v === 16 ? 3 + take(2) : v === 17 ? 3 + take(3) : 11 + take(7); i > 0; i--) l.push(w); } }
      L = tree(l.slice(0, nl)); D = tree(l.slice(nl));
    }
    for (let v; (v = next(L)) !== 256;) {
      if (v < 256) { put(v); continue; }
      v -= 257; const e = v < 8 || v === 28 ? 0 : (v >> 2) - 1, len = v === 28 ? 258 : v < 8 ? v + 3 : ((4 + (v & 3)) << e) + 3 + take(e), d = next(D), f = d < 4 ? 0 : (d >> 1) - 1, far = d < 4 ? d + 1 : ((2 + (d & 1)) << f) + 1 + take(f);
      if (far > o || d > 29 || v > 28) throw Error('Invalid model reference');
      for (let i = 0; i < len; i++) put(out[o - far]);
    }
  }
  return out.subarray(0, o);
}
async function unpackFile(url) {
  if (url.startsWith('data:')) return unpackModel(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0)));
  // Retry a missing or incomplete transfer once. A 404 page is not model data.
  const fetchModel = async () => {
    const response = await fetch(url);
    if (!response.ok) throw Error('Model request failed (' + response.status + ')');
    return unpackModel(new Uint8Array(await response.arrayBuffer()));
  };
  return fetchModel().catch(fetchModel);
}
async function unpackModel(z) {
  if (z.length < 8 || z[0] !== 0x78) throw Error('Invalid model file');
  return typeof DecompressionStream === 'undefined' ? inflateByHand(z).slice() : new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
}
/* Everything big starts downloading now and is picked up further down, so no part waits for another. */
const CAR_FILES = Promise.all([unpackFile('./models/cars.m3d'), picture('./textures/cars-color.webp'), picture('./textures/cars-orm.webp')])
  .catch(error => { console.warn('Traffic assets unavailable', error); return null; });
const FILES = {
  drone: unpackFile('./models/drone.m3d'),
  droneSheets: Promise.all([picture('./textures/drone-a-color.webp'), picture('./textures/drone-a-orm.webp'), picture('./textures/drone-b-color.webp'), picture('./textures/drone-b-orm.webp')]),
  remote: unpackFile('./models/remote.m3d'),
  remoteSheets: Promise.all([picture('./textures/remote-a-color.webp'), picture('./textures/remote-a-orm.webp'), picture('./textures/remote-b-color.webp'), picture('./textures/remote-b-orm.webp')])
};
/* A baked pair of pictures: colour, and occlusion / roughness / metalness in one. */
function bakedMaterial(colour, orm, more = {}) {
  for (const t of [colour, orm]) { t.flipY = false; t.anisotropy = Math.min(8, MAX_ANISO); t.needsUpdate = true; }
  colour.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: colour, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, ...more });
  // a slightly sharper mip level than usual keeps small printed words readable
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vMapUv, -.8);'); }; m.customProgramCacheKey = () => 'baked';
  return m;
}
/* One node per Blender object, named as in Blender. mats maps Blender material names to the ones to wear here. */
async function loadModel(file, mats, other) {
  const raw = await file, n = new DataView(raw.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), [PB, NB, UB] = h.b; let o = 4 + n;
  const ints = (count, k) => { const N = count * k, out = new Uint16Array(N); for (let c = 0; c < k; c++) for (let i = 0, a = 0; i < count; i++) { const s = o + c * count + i, v = raw[s] | raw[N + s] << 8; out[i * k + c] = a = a + (v >>> 1 ^ -(v & 1)) & 65535; } o += N * 2; return out; };
  const parts = h.meshes.map(m => m.p.map(p => {
    const g = new THREE.BufferGeometry(), q = ints(p.v, 3), e = ints(p.v, 2), P = new Float32Array(p.v * 3), N = new Float32Array(p.v * 3), ps = p.e / (2 ** PB - 1), ns = 2 / (2 ** NB - 1);
    for (let i = 0; i < p.v; i++) {
      for (let c = 0; c < 3; c++) P[i * 3 + c] = p.lo[c] + q[i * 3 + c] * ps;
      let x = e[i * 2] * ns - 1, y = e[i * 2 + 1] * ns - 1; const w = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-w, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = Math.hypot(x, y, w);
      N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = w / l;
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    if (p.ul) { const u = ints(p.v, 2), U = new Float32Array(p.v * 2), us = p.ue / (2 ** UB - 1); for (let i = 0; i < p.v * 2; i++) U[i] = p.ul[i & 1] + u[i] * us; g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); }
    const I = new (p.v > 65535 ? Uint32Array : Uint16Array)(p.i); for (let i = 0, hi = 0; i < p.i; i++) { const v = I[i] = hi - (raw[o + i] | raw[o + p.i + i] << 8 | raw[o + 2 * p.i + i] << 16); if (v === hi) hi++; } o += p.i * 3;
    g.setIndex(new THREE.BufferAttribute(I, 1)); return { g, mat: h.mats[p.m] };
  }));
  const nodes = h.nodes.map(d => {
    const group = new THREE.Group(); group.name = d.name || ''; group.userData = d.extras || {};
    if (d.translation) group.position.fromArray(d.translation); if (d.rotation) group.quaternion.fromArray(d.rotation); if (d.scale) group.scale.fromArray(d.scale);
    if (d.mesh != null) for (const { g, mat } of parts[d.mesh]) { const m = new THREE.Mesh(g, mats[mat] || other?.(mat) || Object.values(mats)[0]); m.name = mat; m.castShadow = m.receiveShadow = true; group.add(m); }
    return group;
  });
  const root = new THREE.Group(), kids = new Set(h.nodes.flatMap(d => d.children || [])); h.nodes.forEach((d, i) => { (d.children || []).forEach(k => nodes[i].add(nodes[k])); if (!kids.has(i)) root.add(nodes[i]); });
  return { root, node: name => root.getObjectByName(name) };
}
