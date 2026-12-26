/* ---------- trees: grown, photographed, planted ----------
   Each kind of tree is grown once when the page opens: a skeleton that reaches for the light, bark along it and sprays of
   leaves at its ends. The finished tree is then photographed from 32 sides into one picture, so a tree far away is a flat
   card of the very tree you meet up close, lit by the same few lines of shader. The two fade into each other.
   For every leaf we work out how much of the sky it sees through the rest of the crown (open) and toward which side (bend).
   That gives dark insides and bright rims at any hour, near and far, without a shadow map. */
const LEAVES = { // cells of leaves.webp in pixels: x, y, width, height. Stalks start at the left edge (branches) or the bottom (sprays)
  spruce: [0, 0, 1024, 512], spruceHang: [1024, 0, 512, 256], larchHang: [1536, 0, 512, 256], larch: [1024, 256, 1024, 256],
  oak: [0, 512, 256, 256], ash: [512, 512, 256, 256], birch: [1024, 512, 256, 256], pine: [1536, 512, 256, 256] // two sprays each, side by side
};
const BARK = { oak: 0, ash: 1, birch: 2, birchFoot: 3, spruce: 4, pine: 5, pineTop: 6, larch: 7 }; // columns of the bottom row, one metre around
const LEAF_GAIN = 1 / 2.6, BARK_GAIN = [.38, .38, .78, .78, .38, .38, .55, .38]; // the picture is stored brighter than life to keep detail in the darks

function treeGrower(seed) {
  const r = mulberry32(seed), pos = [], nor = [], uv = [], dye = [], index = [], area = [], up = new V3(0, 1, 0);
  const vary = k => 1 + (r() - .5) * 2 * k;
  const vertex = (p, n, u, v, c, flex, a) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(u, v); dye.push(c[0], c[1], c[2], flex); area.push(a); return area.length - 1; };
  const grid = (at, rows, cols) => { for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = at + i * (cols + 1) + j, b = a + cols + 1; index.push(a, a + 1, b, b, a + 1, b + 1); } };
  /* Bark around a path of { p, r }. The picture is mirrored up the trunk, so it never needs to repeat. */
  function tube(path, bark, tint, sides, foot = 0) {
    const at = area.length, whole = path[0].r > .09, span = whole ? 1 : path[0].r * 6.3, stride = Math.max(1, Math.round(path.length / path.reduce((s, q, i) => i ? s + q.p.distanceTo(path[i - 1].p) : .01, 0)));
    let s = null;
    path.forEach((q, i) => {
      const d = (path[i + 1] || q).p.clone().sub((path[i - 1] || q).p).normalize(); s = (s || new V3(1, 0, .2)).addScaledVector(d, -(s || new V3(1, 0, .2)).dot(d)).normalize(); const t = d.clone().cross(s), m = i / stride % 2, v = (m > 1 ? 2 - m : m) * .245 + .0025;
      for (let k = 0; k <= sides; k++) {
        const a = k / sides * 6.2832, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a)), flare = foot ? 1 + foot * Math.exp(-Math.max(0, q.p.y) * 3.2) * (1 + .45 * Math.cos(a * 4 + 1) + .25 * Math.cos(a * 3)) : 1, w = whole ? k / sides : 1 - Math.abs(k / sides * 2 - 1);
        const col = typeof bark === 'function' ? bark(q.p.y) : bark; vertex(q.p.clone().addScaledVector(n, q.r * flare), n, (col + .02 + .96 * w * span) / 8, v, tint.map(c => c * BARK_GAIN[col]), 0, 0);
      }
    });
    grid(at, path.length - 1, sides);
  }
  /* A card of leaves along a line of points. side(t) points across it, fold bends its halves down like a roof. */
  function card(line, side, width, [u0, v0, u1, v1], c, { cols = 1, fold = 0, turn = false, flex = 1, out = null } = {}) {
    const at = area.length, rows = line.length - 1, L = line.reduce((s, p, i) => i ? s + p.distanceTo(line[i - 1]) : 0, 0), a = L * Math.abs(width) / ((rows + 1) * (cols + 1));
    line.forEach((p, i) => {
      const t = i / rows, d = (line[i + 1] || p).clone().sub(line[i - 1] || p).normalize(), n = side.clone().cross(d).normalize();
      for (let j = 0; j <= cols; j++) {
        const x = j / cols * 2 - 1, q = p.clone().addScaledVector(side, x * width / 2).addScaledVector(n, -Math.abs(x) * fold * width / 2), nn = n.clone().addScaledVector(side, x * fold); if (out) nn.normalize().add(out(q)); nn.normalize();
        vertex(q, nn, turn ? lerp(u0, u1, t) : lerp(u0, u1, j / cols), turn ? lerp(v0, v1, j / cols) : lerp(v0, v1, t), c, .25 + .75 * t * flex, a);
      }
    });
    grid(at, rows, cols);
  }
  const cell = (name, two = false) => { const [x, y, w, h] = LEAVES[name], s = two && r() < .5 ? w : 0; return [(x + s + 1) / 2048, 1 - (y + h - 1) / 1024, (x + s + w - 1) / 2048, 1 - (y + 1) / 1024]; };
  const curve = (from, dir, len, n, sag) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return from.clone().addScaledVector(dir, len * t).addScaledVector(up, -sag * len * t * t); });
  /* How open each point is: march 26 ways through the leaves and see what light gets through. */
  function finish(thick) {
    const n = area.length, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); }
    const c = (hi[1] - lo[1]) / 26, D = lo.map((v, k) => Math.ceil((hi[k] - v) / c) + 1), dense = new Float32Array(D[0] * D[1] * D[2]), at = i => (Math.floor((pos[i * 3 + 2] - lo[2]) / c) * D[1] + Math.floor((pos[i * 3 + 1] - lo[1]) / c)) * D[0] + Math.floor((pos[i * 3] - lo[0]) / c);
    for (let i = 0; i < n; i++) dense[at(i)] += area[i] * thick / (c * c);
    const ways = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) { const l = Math.hypot(x, y, z); ways.push([x / l, y / l, z / l]); }
    const bend = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      let a = 0, bx = 0, by = 0, bz = 0; const leaf = dye[i * 4 + 3] > 0, px = (pos[i * 3] - lo[0]) / c, py = (pos[i * 3 + 1] - lo[1]) / c, pz = (pos[i * 3 + 2] - lo[2]) / c;
      for (const [x, y, z] of ways) {
        let k = 0; const face = leaf ? 1 : Math.max(0, x * nor[i * 3] + y * nor[i * 3 + 1] + z * nor[i * 3 + 2]) * 2; if (!face) continue;
        for (let s = .8; k < 5; s++) { const X = Math.floor(px + x * s), Y = Math.floor(py + y * s), Z = Math.floor(pz + z * s); if (X < 0 || Y < 0 || Z < 0 || X >= D[0] || Y >= D[1] || Z >= D[2]) break; k += dense[(Z * D[1] + Y) * D[0] + X]; }
        const t = Math.exp(-k) * face; a += t; bx += t * x; by += t * y; bz += t * z;
      }
      bend.set([bx * 3 / 26, by * 3 / 26, bz * 3 / 26, a / 26], i * 4);
    }
    const g = new THREE.InstancedBufferGeometry(), put = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), s));
    put('position', pos, 3); put('normal', nor, 3); put('uv', uv, 2); put('dye', dye, 4); put('bend', bend, 4); g.setIndex(new THREE.BufferAttribute(new Uint16Array(index), 1));
    let wide = 0; for (let i = 0; i < n; i++) wide = Math.max(wide, Math.hypot(pos[i * 3], pos[i * 3 + 2]));
    const foot = -.12; g.userData = { wide, half: (hi[1] - foot) / 2, mid: (hi[1] + foot) / 2 }; return g;
  }
  return { r, vary, tube, card, cell, curve, finish };
}

/* Broadleaved trees, pines and bushes: branches grow toward points scattered through the crown until each has been reached. */
function crownTree(seed, { stems, lobes, points, step, radius, bark, rib = [1, 1, 1], leaf, size, sprays, sag = .2, thick, leafy, bends = 1, foot = 1.1, rise = .25, skip = .011 }) {
  const T = treeGrower(seed), { r, vary } = T, nodes = [], goals = [], mid = new V3(); let mass = 0;
  for (const l of lobes) { mass += l[3] ** 2 * l[4]; mid.add(new V3(l[0], l[1], l[2]).multiplyScalar(l[3] ** 2 * l[4])); } mid.divideScalar(mass);
  for (const [x, y, z, w, h] of lobes) for (let i = 0, n = points * w * w * h / mass; i < n; i++) { const a = r() * 6.2832, c = r() * 2 - 1, q = Math.sqrt(1 - c * c), k = Math.cbrt(lerp(.18, 1, r())); goals.push({ p: new V3(x + Math.cos(a) * q * k * w, y + c * k * h, z + Math.sin(a) * q * k * w), near: 0, d: 1e9 }); }
  const reach = i => { for (const g of goals) { const d = g.p.distanceToSquared(nodes[i].p); if (d < g.d) { g.d = d; g.near = i; } } };
  for (const stem of stems) stem.forEach((p, i) => { nodes.push({ p: new V3(...p), up: i ? nodes.length - 1 : -1, kids: [], d: new V3(0, 1, 0), stem: true }); if (i) { const q = nodes[nodes.length - 2]; q.kids.push(nodes.length - 1); nodes.at(-1).d.copy(nodes.at(-1).p).sub(q.p).normalize(); } reach(nodes.length - 1); });
  for (let turn = 0; turn < 60 && goals.length; turn++) {
    const pull = new Map(); for (let i = goals.length; i--;) { const g = goals[i]; if (g.d < (step * 1.25) ** 2) { goals.splice(i, 1); continue; } const s = pull.get(g.near) || pull.set(g.near, new V3()).get(g.near), n = nodes[g.near]; if (g.p.y > n.p.y - step * 3) s.add(g.p.clone().sub(n.p).normalize()); }
    let grew = false;
    for (const [i, s] of pull) {
      const n = nodes[i]; if (s.lengthSq() < .01) continue; s.normalize().addScaledVector(n.d, n.stem ? .1 : .55).add(new V3((r() - .5) * .5, rise + (r() - .5) * .4, (r() - .5) * .5)).normalize();
      const p = n.p.clone().addScaledVector(s, step * vary(.2)); if (n.kids.some(k => nodes[k].p.distanceTo(p) < step * .55)) continue;
      nodes.push({ p, up: i, kids: [], d: s }); n.kids.push(nodes.length - 1); reach(nodes.length - 1); grew = true;
    }
    if (!grew) break;
  }
  // Thickness: every fork carries what its branches carry.
  let ends = 0; for (const n of nodes) if (!n.kids.length) ends++;
  const e = Math.log(ends / stems.length) / Math.log(radius / .007); for (let i = nodes.length; i--;) { const n = nodes[i]; n.r = n.kids.length ? n.kids.reduce((s, k) => s + nodes[k].r ** e, 0) ** (1 / e) : .007; }
  const branch = (from, i, first) => { // follow the thickest way out, start a new tube at every other
    const path = from ? [{ p: from.p, r: Math.min(from.r * .85, nodes[i].r * 1.25) }] : [];
    for (; ;) { const n = nodes[i], kids = n.kids.slice().sort((a, b) => nodes[b].r - nodes[a].r); path.push({ p: n.p, r: n.r }); for (const k of kids.slice(1)) branch(n, k); if (!kids.length) break; i = kids[0]; }
    while (path.length > 2 && path.at(-1).r < skip) path.pop();
    if (path[0].r > skip || first) T.tube(path, bark, rib.map(v => v * vary(.08)), path[0].r > .09 ? 9 : path[0].r > .035 ? 6 : path[0].r > .018 ? 4 : 3, first ? foot : 0);
  };
  nodes.forEach((n, i) => { if (n.up < 0) branch(null, i, true); });
  const outward = q => q.clone().sub(mid).normalize().multiplyScalar(.8);
  for (const n of nodes) {
    const many = n.kids.length ? (n.r < .014 && r() < leafy ? 1 : 0) : sprays; if (!many) continue;
    const hue = vary(.10), light = vary(.16), turn = r() * 6;
    for (let k = 0; k < many; k++) {
      const s = size * vary(.22), a = turn + k * 2.2, side = n.d.clone().cross(new V3(.13, .97, .2)).normalize(), other = side.clone().cross(n.d), d = n.d.clone().addScaledVector(side, Math.cos(a) * (n.kids.length ? 1.2 : .62)).addScaledVector(other, Math.sin(a) * (n.kids.length ? 1.2 : .62)).add(new V3(0, rise * .6, 0)).normalize();
      const face = new V3((r() - .5) * 1.1, 1, (r() - .5) * 1.1).add(outward(n.p)).normalize(), across = d.clone().cross(face).normalize();
      T.card(T.curve(n.p.clone().addScaledVector(d, -.06), d, s, bends, sag * vary(.5)), across, s, T.cell(leaf, true), [LEAF_GAIN * light * hue, LEAF_GAIN * light, LEAF_GAIN * light * (2 - hue)], { fold: .22, cols: 1, out: outward });
    }
  }
  return T.finish(thick);
}

/* Spruce and larch: one straight stem, branches in whorls that sweep out and down, twigs hanging from them. */
function coneTree(seed, { height, wide, low, whorl, arms, between, leaf, hang, bark, rib = [1, 1, 1], trunk, droop, lift, aspect, curtain, ragged, thick, profile, roll, gain = 1 }) {
  const T = treeGrower(seed), { r, vary } = T, lean = [r() - .5, r() - .5].map(v => v * .25), core = y => new V3(lean[0] * Math.sin(y * .45), y, lean[1] * Math.sin(y * .38));
  T.tube([-.35, 0, .12, .35, .8, ...Array.from({ length: 9 }, (_, i) => lerp(1.4, height * .985, i / 8))].map(y => ({ p: core(y), r: trunk * (1 - y / height) ** .85 + .006 })), BARK[bark], rib, 8, .75);
  const arm = (y, a, k) => {
    const u = clamp((y - low) / (height - low), 0, 1), L = wide * profile(u) * k; if (L < .16) return;
    const dir = new V3(Math.sin(a), 0, Math.cos(a)), pitch = lerp(lift[0], lift[1], u ** 1.4) + (r() - .5) * .22, sagging = droop * (1 - u) * vary(.35), rows = L > 1 ? 4 : L > .5 ? 3 : 2;
    const line = Array.from({ length: rows + 1 }, (_, i) => { const t = i / rows; return core(y).addScaledVector(dir, L * t * Math.cos(pitch)).add(new V3(0, L * (t * Math.sin(pitch) - sagging * Math.sin(t * 2.6)), 0)); });
    const [u0, v0, u1, v1] = T.cell(leaf), keep = clamp(L / wide * 1.25, .45, 1), side = new V3(Math.cos(a), (r() - .5) * roll, -Math.sin(a)).normalize(), light = LEAF_GAIN * gain * vary(.18) * lerp(.92, 1.14, u), hue = vary(.07), c = [light * hue, light, light * (2 - hue)];
    const out = () => new V3(dir.x * .55, .35, dir.z * .55);
    T.card(line, side, L * aspect * vary(.15) / keep * (r() < .5 ? 1 : -1), [lerp(u1, u0, keep), v0, u1, v1], c, { cols: 2, fold: .30 * vary(.6), turn: true, flex: .8, out });
    if (L > .55) { const h = T.cell(hang), drop = L * curtain * vary(.3), low = new V3((r() - .5) * .5, -1, (r() - .5) * .5).normalize(); T.card(line.map(p => p.clone().addScaledVector(low, drop * .39)), low, drop, [h[0], h[3], h[2], h[1]], c.map(v => v * .92), { turn: true, flex: .8, out }); }
  };
  for (let y = low; y < height * .97; y += whorl * vary(.3) * lerp(1.1, .75, y / height)) {
    const turn = r() * 6.2832, n = Math.round(arms * vary(.2)); for (let j = 0; j < n; j++) if (r() > ragged) arm(y + (r() - .5) * whorl * .5, turn + (j + (r() - .5) * .5) / n * 6.2832, vary(.20));
    for (let j = 0; j < between; j++) arm(y + r() * whorl, r() * 6.2832, .35 + r() * .45);
  }
  for (let j = 0; j < 3; j++) { const [u0, v0, u1, v1] = T.cell(leaf), a = j * 1.05; T.card([core(height * .925), core(height * .965), core(height * 1.004)], new V3(Math.cos(a), 0, Math.sin(a)), height * .055, [lerp(u0, u1, .62), v0, u1, v1], [LEAF_GAIN, LEAF_GAIN, LEAF_GAIN], { turn: true, flex: .5 }); }
  return T.finish(thick);
}

/* About ten metres tall at scale 1, bushes about 1.7. Order matters: city.js and nature.js name them by number. */
const TREES = { oak: 0, ash: 1, birch: 2, pine: 3, spruce: 4, larch: 5, bush: 6 };
const TREE_MODELS = [
  crownTree(11, { stems: [[[0, -.35, 0], [.02, 0, 0], [.03, .3, .01], [.05, .8, .02], [.02, 1.5, .06], [-.06, 2.2, .08], [-.02, 2.9, .02], [.10, 3.6, -.04]]], lobes: [[0, 6.9, 0, 2.4, 2.5], [1.6, 5.6, .5, 1.6, 1.4], [-1.5, 5.9, 1.0, 1.6, 1.5], [.1, 5.3, -1.8, 1.5, 1.4], [-1.2, 7.6, -1.0, 1.5, 1.5], [.9, 7.7, 1.2, 1.4, 1.4], [-.2, 4.7, 1.9, 1.2, .9]],
    points: 900, step: .36, radius: .21, bark: BARK.oak, leaf: 'oak', size: .70, sprays: 5, leafy: .9, thick: .24 }),
  crownTree(29, { stems: [[[0, -.35, 0], [0, 0, 0], [.02, .3, 0], [.05, .9, .02], [.10, 1.7, 0], [.08, 2.5, -.05], [.02, 3.3, -.03], [0, 4.1, .05], [.06, 4.9, .08]]], lobes: [[.1, 7.7, 0, 1.9, 2.0], [1.3, 6.0, -.6, 1.5, 1.7], [-1.3, 6.2, .5, 1.5, 1.8], [.2, 5.4, 1.5, 1.4, 1.5], [-.5, 5.0, -1.4, 1.4, 1.3], [.9, 8.1, .7, 1.1, 1.1], [-1.9, 4.6, -.3, 1.0, .9]],
    points: 800, step: .38, radius: .18, bark: BARK.ash, leaf: 'ash', size: .68, sprays: 6, leafy: .8, thick: .22, sag: .34 }),
  crownTree(5, { stems: [[[0, -.35, 0], [0, 0, 0], [.03, .4, 0], [.06, 1.2, .03], [.04, 2.1, .06], [-.03, 3.0, .04], [-.05, 3.9, -.02], [.02, 4.8, -.05], [.06, 5.7, 0], [.03, 6.6, .04], [0, 7.5, .02]]], lobes: [[0, 7.9, 0, .95, 1.75], [.6, 6.3, .4, 1.1, 1.5], [-.6, 6.0, -.4, 1.1, 1.6], [.2, 4.9, -.8, 1.0, 1.3], [-.3, 4.6, .9, 1.0, 1.3], [.9, 4.3, .1, .8, 1.0]],
    points: 600, step: .32, radius: .125, bark: y => y < 1.1 ? BARK.birchFoot : BARK.birch, leaf: 'birch', size: .60, sprays: 5, leafy: .9, bends: 2, thick: .20, sag: .95, foot: .6, rise: .42 }),
  crownTree(17, { stems: [[[0, -.35, 0], [.0, 0, 0], [.03, .35, 0], [.10, 1.1, .02], [.18, 2.0, .05], [.20, 2.9, .02], [.12, 3.8, -.06], [.04, 4.7, -.08], [.08, 5.6, 0], [.18, 6.5, .06], [.15, 7.4, .04]]], lobes: [[.2, 8.4, 0, 1.6, 1.0], [1.6, 7.2, .4, 1.5, .8], [-1.4, 7.4, .7, 1.5, .8], [-.3, 6.2, -1.7, 1.4, .7], [.6, 5.7, 1.8, 1.3, .6], [-1.7, 5.9, -.6, 1.2, .6], [1.5, 5.6, -1.2, 1.1, .55]],
    points: 650, step: .34, radius: .185, bark: y => y < 3.6 ? BARK.pine : BARK.pineTop, leaf: 'pine', size: .56, sprays: 6, leafy: .8, thick: .28, sag: -.10, foot: .55, rise: .45 }),
  coneTree(7, { height: 9.7, wide: 2.05, low: .55, whorl: .36, arms: 6, between: 3, leaf: 'spruce', hang: 'spruceHang', bark: 'spruce', trunk: .175, droop: .20, lift: [-.16, .62], aspect: .62, curtain: .42, ragged: .16, thick: .22, profile: u => (1 - u) ** .82 * (.86 + .14 * Math.min(1, u * 7)) + .03, roll: .7, gain: 1.3 }),
  coneTree(31, { height: 9.7, wide: 2.0, low: 1.35, whorl: .40, arms: 5, between: 4, leaf: 'larch', hang: 'larchHang', bark: 'larch', trunk: .165, droop: .14, lift: [-.10, .45], aspect: .56, curtain: .50, ragged: .16, thick: .15, profile: u => (1 - u) ** .74 * (.70 + .30 * Math.min(1, u * 4)) + .03, roll: 1.0, gain: 1.3 }),
  crownTree(43, { stems: [[[.1, -.2, 0], [.16, .1, .02], [.28, .35, .05]], [[-.1, -.2, .08], [-.18, .1, .14], [-.3, .32, .24]], [[0, -.2, -.1], [0, .12, -.18], [.04, .36, -.32]]], lobes: [[0, .85, 0, .95, .75], [.55, .6, .3, .65, .5], [-.55, .62, .25, .65, .55], [.1, .58, -.6, .65, .5]],
    points: 330, step: .18, radius: .035, bark: BARK.ash, leaf: 'birch', size: .36, sprays: 5, leafy: .9, thick: .30, foot: 0, skip: .012 })
];

/* One light for bark, leaves and cards. s: share of the sun that gets through the crown, lit: share left by buildings and
   neighbouring trees, n: slope of this leaf (zero when unknown), leaf: 1 for leaves, 0 for bark. */
const treeLight = `uniform vec3 uSun;
  vec3 treeLight(vec3 albedo, vec3 b, float a, vec3 n, float lit, float leaf) {
    vec3 V = -normalize(vFogRay); float to = dot(V,uSun), nl = dot(n,uSun)*(dot(n,V) < 0. ? -1. : 1.);
    float s = clamp(a*1.05+dot(b,uSun), 0., 1.); s = s*(.55+.45*s)*lit;
    vec3 through = albedo*vec3(1.35,1.30,.42); // light that has passed a leaf is yellower
    vec3 even = mix(through, albedo, .5+.5*to)*.52, own = nl > 0. ? albedo*nl : through*-nl*.85;
    vec3 sunny = mix(albedo*max(nl,0.), mix(even, own, .75*step(.001,dot(n,n))), leaf) * s;
    vec3 sky = hemisphereLights[0].skyColor*sqrt(clamp(a+.5*b.y,0.,1.)) + hemisphereLights[0].groundColor*sqrt(clamp(a-.5*b.y,0.,1.))*.7;
    return RECIPROCAL_PI*(directionalLights[0].color*sunny + albedo*sky*mix(.85,.90,leaf));
  }
  float treeEdge(float a, float at) { // soft edges where the target takes several samples a pixel, hard ones elsewhere
    a = uEdge > .5 ? clamp((a-at)/max(fwidth(a),.0001)+.5, 0., 1.) : step(at,a); if (a < .02) discard; return a;
  }
  float treeGrain(vec2 cell) { return fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453); }
  float treeNoise(vec2 p) { return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;
const treeSway = { uTime: { value: 0 }, uSwayAmp: { value: 1 } };
const treeUniforms = { ...treeSway, uSun: { value: SUN_DIR }, uEdge: { value: 1 }, leaves: { value: leafTex }, leavesNr: { value: leafSlope }, shots: { value: null }, shotsOpen: { value: null }, uForm: { value: TREE_MODELS.map(g => new V3(g.userData.wide, g.userData.half, g.userData.mid)) } };
const treePlace = `attribute vec4 iRoot, iForm, iTint; uniform float uTime, uSwayAmp;
  vec2 treeWind(vec3 root, float y) { float t = uTime*1.25+dot(root.xz,vec2(.19,.13)); return vec2(sin(t)+.4*sin(t*2.3+1.), cos(t*.8)*.7)*y*y*.0011*uSwayAmp; }`;
const treeEnd = `#include <fog_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

/* ---------- the photographs: 8 sides at 4 heights of every tree, colour in one picture, openness in another ----------
   Two heights lie side by side, so a kind of tree fills two rows of 16 pictures. */
// The atlas keeps all 224 viewpoints at every tier. Reduce the number of stored
// pixels and temporary samples on shared-memory GPUs, especially on phones.
const compactTrees = modestGPU || renderer.capabilities.maxTextureSize < 4096 || S.quality === 'low';
const TREE_PICS = { w: compactTrees ? 104 : 144, h: compactTrees ? 144 : 200, turns: 8, rise: [5, 25, 45, 70].map(d => d * DEG), kinds: TREE_MODELS.length, cols: 16, rows: 2 * TREE_MODELS.length, at: (kind, j) => [(j & 1) * 8, kind * 2 + (j >> 1)] };
{
  const { w, h, turns, rise, kinds, cols, rows, at } = TREE_PICS, over = compactTrees ? 2 : 3, W = w * cols, H = h * rows;
  const target = (w, h, o) => new THREE.WebGLRenderTarget(w, h, { generateMipmaps: false, depthBuffer: false, ...o });
  const big = target(w * turns * over, h * over, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const colour = target(W, H, { minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 2 }), open = target(W / 2, H / 2, { minFilter: THREE.LinearMipmapLinearFilter });
  const view = { uForm: { value: new V3() }, uRise: { value: 0 }, leaves: { value: leafTex }, uOpen: { value: 0 } };
  const pose = new THREE.ShaderMaterial({ uniforms: view, side: THREE.DoubleSide, vertexShader: `attribute vec4 dye, bend; uniform vec3 uForm; uniform float uRise; varying vec2 vUv; varying vec3 vDye; varying vec4 vBend;
      void main(){ vUv = uv; vDye = dye.rgb; vBend = bend; float a = float(gl_InstanceID)*${(6.283185 / turns).toFixed(6)}, c = cos(uRise), s = sin(uRise); vec3 r = vec3(cos(a),0.,-sin(a)), d = vec3(sin(a)*c,s,cos(a)*c), u = cross(d,r), p = position-vec3(0.,uForm.z,0.);
        gl_Position = vec4((float(gl_InstanceID)+.5+.48*dot(p,r)/uForm.x)/${turns}.*2.-1., .96*dot(p,u)/(uForm.y*c+uForm.x*s), -dot(p,d)*.05, 1.); }`,
    fragmentShader: 'uniform sampler2D leaves; uniform float uOpen; varying vec2 vUv; varying vec3 vDye; varying vec4 vBend; void main(){ vec4 t = texture2D(leaves,vUv,-1.3); if (t.a < .42) discard; gl_FragColor = uOpen > .5 ? vec4(vBend.xyz*.6+.5, vBend.w) : vec4(sqrt(t.rgb*vDye*min(1.35,.50+1.35*vBend.w)),1.); }' }); // small pictures even out the light in a crown, so its depths are printed a little darker
  const src = { value: big.texture }, step = { value: 1 }, corner = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const shrink = new THREE.ShaderMaterial({ uniforms: { src, step }, depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: `uniform sampler2D src; uniform vec2 from; uniform int step; uniform float crisp;
      void main(){ ivec2 q = (ivec2(gl_FragCoord.xy)-ivec2(from))*step; vec4 c = vec4(0.); for (int y=0;y<step;y++) for (int x=0;x<step;x++) c += texelFetch(src,q+ivec2(x,y),0); c /= float(step*step);
        if (crisp > 0.) { vec4 m = vec4(0.); for (int k=0;k<12;k++) { float a = float(k)*.5236; m += texelFetch(src,q+1+ivec2(vec2(cos(a),sin(a))*(k%2 == 0 ? 4.5 : 8.)),0); } c.rgb = clamp(c.rgb+crisp*(c.rgb-m.rgb/max(m.a,.1)*c.a),0.,1.); } // keep single branches apart
        gl_FragColor = c; }` });
  shrink.uniforms.from = { value: new THREE.Vector2() }; shrink.uniforms.crisp = { value: 0 };
  const world = new THREE.Scene(), tree = new THREE.Mesh(TREE_MODELS[0], pose), sheet = new THREE.Mesh(corner, shrink), eye = new THREE.Camera(); tree.frustumCulled = sheet.frustumCulled = false; world.add(tree, sheet);
  const keep = [renderer.autoClear, renderer.getClearColor(new THREE.Color()).getHex(), renderer.getClearAlpha()]; renderer.autoClear = false;
  for (const [k, to] of [[0, colour], [1, open]]) {
    view.uOpen.value = k; shrink.uniforms.crisp.value = k ? 0 : .9; step.value = k ? over * 2 : over; renderer.setRenderTarget(to); renderer.setClearColor(0, 0); renderer.clear();
    TREE_MODELS.forEach((g, i) => rise.forEach((up, j) => {
      const last = i === kinds - 1 && j === rise.length - 1, cw = w / (k + 1), ch = h / (k + 1), [x, y] = at(i, j); g.instanceCount = turns; tree.geometry = g; view.uForm.value.copy(treeUniforms.uForm.value[i]); view.uRise.value = up;
      tree.visible = true; sheet.visible = false; renderer.setRenderTarget(big); renderer.setClearColor(k ? new THREE.Color(.833, .917, .833) : 0, k ? .6 : 0); renderer.clear(); renderer.render(world, eye);
      tree.visible = false; sheet.visible = true; to.texture.generateMipmaps = last; to.viewport.set(x * cw, y * ch, cw * turns, ch); shrink.uniforms.from.value.set(x * cw, y * ch); renderer.setRenderTarget(to); renderer.render(world, eye);
    }));
  }
  // Outlines for the shadows painted on the ground, in the same layout at a quarter of the size.
  const small = target(W / 4, H / 4), ink = new Uint8Array(W * H / 4); step.value = 4; shrink.uniforms.crisp.value = 0; src.value = colour.texture; shrink.uniforms.from.value.set(0, 0); renderer.setRenderTarget(small); renderer.render(world, eye); renderer.readRenderTargetPixels(small, 0, 0, W / 4, H / 4, ink);
  TREE_PICS.outline = Object.assign(document.createElement('canvas'), { width: W / 4, height: H / 4 }); { const g = TREE_PICS.outline.getContext('2d'), im = g.createImageData(W / 4, H / 4), row = W; for (let y = 0; y < H / 4; y++) for (let x = 3; x < row; x += 4) im.data[(H / 4 - 1 - y) * row + x] = ink[y * row + x]; g.putImageData(im, 0, 0); }
  renderer.setRenderTarget(null); renderer.autoClear = keep[0]; renderer.setClearColor(keep[1], keep[2]); [big, small, pose, shrink, corner].forEach(o => o.dispose());
  treeUniforms.shots.value = colour.texture; treeUniforms.shotsOpen.value = open.texture;
}
// One tree's shadow on the ground, drawn into a map seen from above: px pixels a metre, the tree at cx, cz.
function paintTreeShadow(g, t, px, cx, cz) {
  const flat = Math.hypot(SUN_DIR.x, SUN_DIR.z), slope = Math.max(SUN_DIR.y / flat, .25), f = treeUniforms.uForm.value[t.model], sx = -SUN_DIR.x / flat, sz = -SUN_DIR.z / flat, half = f.x * t.w, long = 2 * f.y * t.s / slope + half * 2;
  const up = Math.atan(slope), j = TREE_PICS.rise.findIndex((e, i, all) => i === all.length - 1 || up < (e + all[i + 1]) / 2), [x, y] = TREE_PICS.at(t.model, j), o = TREE_PICS.outline, cw = TREE_PICS.w / 4, ch = TREE_PICS.h / 4, n = Math.floor((t.rot * 1.27 + 9) % 1 * TREE_PICS.turns);
  const ax = -sz * half * px, az = sx * half * px, tip = long - half; // the crown's width lies across the light
  g.setTransform(2 * ax, 2 * az, -sx * long * px, -sz * long * px, cx + sx * tip * px - ax, cz + sz * tip * px - az);
  g.drawImage(o, (x + n) * cw, o.height - (y + 1) * ch, cw, ch, 0, 0, 1, 1);
}

/* ---------- planting ---------- */
const cardVertex = `${treePlace} uniform vec3 uForm[${TREE_PICS.kinds}], uSun; varying vec2 vAt; flat varying vec4 vShot; flat varying vec3 vTint; varying vec3 vRest; flat varying vec4 vTurn;
  void main() {
    int kind = int(iForm.z+.5); vec3 f = uForm[kind], size = vec3(f.x*iForm.x, f.y*iForm.y, f.z*iForm.y), mid = iRoot.xyz+vec3(0.,size.z,0.);
    #ifdef TO_SUN
      vec3 d = uSun; const float shown = 1.;
    #else
      vec3 d = normalize(cameraPosition-mid); float shown = step(iTint.w,.996);
    #endif
    vec2 way = length(d.xz) > .001 ? normalize(d.xz) : vec2(0.,1.); vec3 dm = normalize(d/vec3(iForm.x,iForm.y,iForm.x));
    float el = max(asin(clamp(d.y,-1.,1.)),0.), elm = max(asin(clamp(dm.y,-1.,1.)),0.), high = size.y*cos(el)+size.x*sin(el);
    vec3 right = vec3(way.y,0.,-way.x), up = vec3(-way.x*sin(el),cos(el),-way.y*sin(el));
    vec3 p = (right*position.x*size.x+up*position.y*high)*shown*1.08; p.xz += treeWind(iRoot.xyz, max(0.,position.y)*2.*f.y);
    vAt = position.xy*1.0368; float turn = (atan(way.x,way.y)-iRoot.w)*${(TREE_PICS.turns / 6.283185).toFixed(6)}, a = floor(turn);
    vShot = vec4(mod(a,${TREE_PICS.turns}.), mod(a+1.,${TREE_PICS.turns}.), smoothstep(.32,.68,turn-a), float(kind));
    // Between which two heights we look. Both pictures are matched along the stem, so nothing jumps when one hands over to the other.
    const vec4 rise = vec4(${TREE_PICS.rise.map(v => v.toFixed(4)).join()}); int j = elm < rise.y ? 0 : elm < rise.z ? 1 : 2;
    float g = clamp((elm-rise[j])/(rise[j+1]-rise[j]),0.,1.), stem = (f.y*cos(elm)+f.x*sin(elm))/max(cos(elm),.3);
    vTurn = vec4(iRoot.w, float(j)+smoothstep(.38,.62,g), stem*cos(rise[j])/(f.y*cos(rise[j])+f.x*sin(rise[j])), stem*cos(rise[j+1])/(f.y*cos(rise[j+1])+f.x*sin(rise[j+1])));
    vTint = iTint.rgb; vRest = vec3(size.z+p.y, iForm.w, iTint.w);
    vec4 mvPosition = viewMatrix*vec4(mid+p,1.); gl_Position = projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`;
const cardPicture = `uniform sampler2D shots; varying vec2 vAt; flat varying vec4 vShot; flat varying vec3 vTint; varying vec3 vRest; flat varying vec4 vTurn;
  float row; vec2 inCell;
  void pickRow(float dither) { row = min(floor(vTurn.y+dither),3.); inCell = vec2(vAt.x, vAt.y*(row > floor(vTurn.y) ? vTurn.w : vTurn.z)); if (max(abs(inCell.x),abs(inCell.y)) > .99) discard; }
  vec2 cellUv(float side) { return vec2((mod(row,2.)*${TREE_PICS.turns}.+side+.5+.5*inCell.x)/${TREE_PICS.cols}., (vShot.w*2.+floor(row*.5)+.5+.5*inCell.y)/${TREE_PICS.rows}.); }`;
const cardMat = variant(new THREE.MeshLambertMaterial(), 'treeCard', sh => {
  Object.assign(sh.uniforms, treeUniforms); sh.vertexShader = '#include <fog_pars_vertex>\n' + cardVertex;
  sh.fragmentShader = `#include <common>\n#include <lights_pars_begin>\n#include <fog_pars_fragment>\nuniform float uEdge; uniform sampler2D shotsOpen;\n${treeLight}\n${cardPicture}
    void main() {
      float grain = treeNoise(gl_FragCoord.xy); if (grain < vRest.z) discard;
      pickRow(treeNoise(gl_FragCoord.yx+37.)); vec2 p = cellUv(vShot.x), q = cellUv(vShot.y);
      vec2 dx = dFdx(vAt)*vec2(${TREE_PICS.w / 2}.,${TREE_PICS.h / 2}.), dy = dFdy(vAt)*vec2(${TREE_PICS.w / 2}.,${TREE_PICS.h / 2}.); float lod = clamp(.5*log2(max(dot(dx,dx),dot(dy,dy)))-.5,0.,4.5);
      vec4 c = mix(textureLod(shots,p,lod), textureLod(shots,q,lod), vShot.z); float alpha = treeEdge(c.a, .43+(treeGrain(floor(p*vec2(${TREE_PICS.w * TREE_PICS.cols}.,${TREE_PICS.h * TREE_PICS.rows}.)/exp2(floor(lod+.5))))-.5)*mix(.32,.18,smoothstep(1.,4.,lod)));
      c.rgb /= max(c.a,.02); vec4 o = textureLod(shotsOpen, vShot.z < treeNoise(gl_FragCoord.xy+17.) ? p : q, max(lod-1.,0.));
      vec3 b = (o.xyz-.5)/.6; float k = cos(vTurn.x), s = sin(vTurn.x); b.xz = vec2(b.x*k+b.z*s, b.z*k-b.x*s);
      float lit = smoothstep(vRest.y-.7,vRest.y+.9,vRest.x);
      gl_FragColor = vec4(treeLight(c.rgb*c.rgb*vTint, b, o.a, vec3(0.), lit, 1.), alpha);
      ${treeEnd}
    }`;
  mountainAir(sh);
});
cardMat.alphaToCoverage = true; cardMat.shadowSide = THREE.DoubleSide;
const cardShadow = new THREE.ShaderMaterial({ defines: { TO_SUN: '' }, uniforms: treeUniforms, vertexShader: cardVertex.replace('#include <fog_vertex>', ''), fragmentShader: `#include <packing>\n${cardPicture}\nvoid main(){ pickRow(.5); if (texture2D(shots,cellUv(vShot.z < .5 ? vShot.x : vShot.y)).a < .45) discard; gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }` });
const treeMat = variant(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'treeNear', sh => {
  Object.assign(sh.uniforms, treeUniforms);
  sh.vertexShader = `#include <fog_pars_vertex>\n${treePlace} attribute vec4 dye, bend; varying vec2 vUv; varying vec3 vDye, vSlope; varying vec4 vBend; varying vec4 vRest;
    void main() {
      float k = cos(iRoot.w), s = sin(iRoot.w); vec3 size = iForm.xyx, p = position*size, n = normal/size, b = bend.xyz; float flex = dye.a;
      p.xz = vec2(p.x*k+p.z*s, p.z*k-p.x*s); n.xz = vec2(n.x*k+n.z*s, n.z*k-n.x*s); b.xz = vec2(b.x*k+b.z*s, b.z*k-b.x*s);
      p.xz += treeWind(iRoot.xyz, max(0.,p.y)/iForm.y);
      float t = uTime*2.6+dot(iRoot.xz+p.xz,vec2(1.7,1.3))+p.y*.9; p += vec3(sin(t),.6*sin(t*1.7+2.),cos(t*1.2))*.022*flex*uSwayAmp;
      vUv = uv; vDye = dye.rgb*(flex > 0. ? iTint.rgb : vec3(1.)); vSlope = n; vBend = vec4(b,bend.w); vRest = vec4(p.y, iForm.w, iTint.w, step(.01,flex));
      vec4 mvPosition = viewMatrix*vec4(iRoot.xyz+p,1.); gl_Position = projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`;
  sh.fragmentShader = `#include <common>\n#include <lights_pars_begin>\n#include <fog_pars_fragment>\nuniform float uEdge; uniform sampler2D leaves, leavesNr;\n${treeLight}\nvarying vec2 vUv; varying vec3 vDye, vSlope; varying vec4 vBend, vRest;
    void main() {
      if (treeNoise(gl_FragCoord.xy) >= vRest.z) discard;
      vec2 dx = dFdx(vUv), dy = dFdy(vUv); vec4 c = texture2D(leaves,vUv,-.7); float lod = max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))+11.), alpha = 1.;
      if (vRest.w > .5) { // from further off a spray would blur into one big leaf: break it up again, grain by grain
        float grain = treeGrain(floor(vUv*vec2(2048.,1024.)/exp2(floor(lod)+.6)));
        alpha = treeEdge(c.a, mix(.45, .22+.56*grain, smoothstep(.6,2.,lod)));
      }
      vec3 n = normalize(vSlope), T = normalize(dFdx(vFogRay)*dy.y-dFdy(vFogRay)*dx.y), o = texture2D(leavesNr,vUv,-.7).xyz; vec2 m = (o.xy*2.-1.)*(vRest.w > .5 ? .9 : 1.3);
      T = normalize(T-n*dot(n,T)); if (dx.x*dy.y-dx.y*dy.x < 0.) T = -T; n = normalize(n+T*m.x+cross(n,T)*m.y);
      float lit = smoothstep(vRest.y-.7,vRest.y+.9,vRest.x);
      gl_FragColor = vec4(treeLight(c.rgb*vDye, vBend.xyz, vBend.w, n, lit, vRest.w), alpha);
      ${treeEnd}
    }`;
});
treeMat.alphaToCoverage = true;

const GROVES = [], GROVE_REACH = { high: [44, 54], medium: [30, 38], low: [15, 20] };
/* list: { x, y, z, model, s (height), w (width), rot, tint?, shade? }. Trees near the camera are drawn in full, up to `room` of a
   kind, the rest as cards. casters: buildings that can stand between a tree and the sun. */
function plantTrees(list, parent = scene, { near = true, casters = [], room = 28, shadow = true } = {}) {
  const n = list.length, root = new Float32Array(n * 4), form = new Float32Array(n * 4), tint = new Float32Array(n * 4), rr = mulberry32(n + 9);
  list.forEach((t, i) => { const v = .86 + rr() * .28, h = (rr() - .5) * .16; root.set([t.x, t.y, t.z, t.rot], i * 4); form.set([t.w, t.s, t.model, t.shade ?? -9], i * 4); tint.set([v * (1 + h) * (t.tint || 1), v * (t.tint || 1), v * (1 - h) * (t.tint || 1), 0], i * 4); });
  const seat = (g, size, from) => ['iRoot', 'iForm', 'iTint'].map((k, j) => { const a = new THREE.InstancedBufferAttribute(from ? from[j] : new Float32Array(size * 4), 4); if (!from) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
  const quad = new THREE.InstancedBufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); quad.setIndex([0, 1, 2, 2, 1, 3]); quad.instanceCount = n;
  const cards = new THREE.Mesh(quad, cardMat), [, formAt, tintAt] = seat(quad, n, [root, form, tint]); cards.frustumCulled = false; cards.castShadow = shadow; cards.customDepthMaterial = cardShadow; parent.add(cards);
  const grove = { list, cards, models: [] };
  if (near) TREE_MODELS.forEach((g, k) => {
    if (!list.some(t => t.model === k)) return;
    const geo = new THREE.InstancedBufferGeometry(); geo.setIndex(g.index); for (const a of ['position', 'normal', 'uv', 'dye', 'bend']) geo.setAttribute(a, g.attributes[a]);
    const mesh = new THREE.Mesh(geo, treeMat); mesh.frustumCulled = false; geo.instanceCount = 0; parent.add(mesh); grove.models[k] = { mesh, geo, seats: seat(geo, room) };
  });
  grove.look = (eye, ahead, zoom) => {
    let tier = 'high'; try { tier = renderTier; } catch { /* not set yet while the valley is being built */ }
    const [from, to] = GROVE_REACH[tier].map(v => v * zoom); let dirty = false; for (const m of grove.models) if (m) m.geo.instanceCount = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 4, dx = root[o] - eye.x, dy = root[o + 1] + 5 * form[o + 1] - eye.y, dz = root[o + 2] - eye.z, d = Math.hypot(dx, dy, dz) * (form[o + 2] === TREES.bush ? 1.7 : 1), m = grove.models[form[o + 2]]; let k = 0;
      if (d < to && dx * ahead.x + dy * ahead.y + dz * ahead.z > -7 && m && m.geo.instanceCount < room) {
        k = 1 - smoothstep(from, to, d); if (k > .996) k = 1; const at = m.geo.instanceCount++ * 4;
        for (let j = 0; j < 4; j++) { m.seats[0].array[at + j] = root[o + j]; m.seats[1].array[at + j] = form[o + j]; m.seats[2].array[at + j] = j < 3 ? tint[o + j] : k; }
      }
      if (tint[o + 3] !== k) { tint[o + 3] = k; dirty = true; }
    }
    if (dirty) tintAt.needsUpdate = true;
    for (const m of grove.models) if (m) { m.mesh.visible = m.geo.instanceCount > 0; if (m.mesh.visible) for (const a of m.seats) a.needsUpdate = true; }
  };
  // Below which height a crown stands in the shadow of a building or of its neighbours. Worked out again when the sun settles.
  grove.shade = () => {
    const flat = Math.hypot(SUN_DIR.x, SUN_DIR.z), rise = SUN_DIR.y / flat, hx = SUN_DIR.x / flat, hz = SUN_DIR.z / flat;
    for (let i = 0; i < n; i++) {
      const t = list[i], x = t.x, z = t.z; let top = -9;
      for (const c of casters) { // where the line toward the sun enters this box
        const ax = (c.x - c.hw - x) / hx, bx = (c.x + c.hw - x) / hx, az = (c.z - c.hd - z) / hz, bz = (c.z + c.hd - z) / hz, a = Math.max(Math.min(ax, bx), Math.min(az, bz), 0), b = Math.min(Math.max(ax, bx), Math.max(az, bz));
        if (a < b) top = Math.max(top, c.h - a * rise - t.y);
      }
      for (const q of list) { const dx = q.x - x, dz = q.z - z, a = dx * hx + dz * hz; if (a < .5 || a > 26) continue; const f = treeUniforms.uForm.value[q.model], off = Math.abs(dx * hz - dz * hx) / (.85 * f.x * q.w); if (off < 1) top = Math.max(top, (q.y + (f.y + f.z) * q.s * (.95 - .65 * off * off) - a * rise - t.y) * .9); }
      form[i * 4 + 3] = t.shade ?? top;
    }
    formAt.needsUpdate = true;
  };
  if (near) { grove.shade(); GROVES.push(grove); } return grove;
}
/* Choose which trees to draw in full just before a main view is drawn. The phone and the reflections use the same choice. */
{
  const ahead = new V3(), updateVillage = scene.onBeforeRender;
  scene.onBeforeRender = (renderer, world, camera, target) => {
    updateVillage.call(scene, renderer, world, camera, target);
    treeUniforms.uEdge.value = target?.samples ? 1 : 0;
    if (!camera.isPerspectiveCamera || !camera.layers.isEnabled(GRASS_LAYER)) return;
    camera.getWorldDirection(ahead); const zoom = clamp(.577 / Math.tan(camera.fov * DEG / 2), 1, 3.5);
    for (const g of GROVES) if (g.cards.parent.visible) g.look(camera.getWorldPosition(g.eye ||= new V3()), ahead, zoom);
  };
}
