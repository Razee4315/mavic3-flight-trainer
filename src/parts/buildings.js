/* ---------- buildings (paired PBR maps, rooftop penthouses, aviation beacons) ---------- */
const glowSpriteTex = canvasTex(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.72)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
// A bare LED: a point almost too bright to look at, and a halo that is gone a short way out.
const ledGlowTex = canvasTex(64, 64, (g, w, h) => {
  const im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = Math.min(1, Math.hypot(x - w / 2 + .5, y - h / 2 + .5) / (w / 2)), v = (1 - r) ** 2 / (1 + (r / .075) ** 2), i = (y * w + x) * 4;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = 255 * (v < .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055); im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}, { aniso: 1 });
const BEACONS = [];
function addAviationBeacon(x, y, z, phase = 0) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0x6b727a, roughness: 0.45, metalness: 0.7 }));
  pole.position.set(x, y + 0.7, z); pole.castShadow = true; scene.add(pole);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x550808, emissive: 0xff1c14, emissiveIntensity: 0, roughness: 0.2 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), bulbMat);
  bulb.position.set(x, y + 1.48, z); scene.add(bulb);
  const haloMat = new THREE.SpriteMaterial({ map: glowSpriteTex, color: 0xff2818, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  const halo = new THREE.Sprite(haloMat); halo.position.set(x, y + 1.48, z); halo.scale.set(3.2, 3.2, 1); scene.add(halo);
  BEACONS.push({ bulbMat, haloMat, phase });
}
function facade(cols, rows, cellW, cellH, drawCell, drawRM = null, opts = {}) {
  const PX = opts.px || 64, unit = PX / 64;
  const tex = canvasTex(cols * PX, rows * PX, (g) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { g.save(); g.translate(c * PX, r * PX); drawCell(g, PX, r, c); g.restore(); } }, opts);
  let roughTex = null, metalTex = null;
  if (drawRM) {
    roughTex = canvasTex(cols * PX, rows * PX, (g) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { g.save(); g.translate(c * PX, r * PX); drawRM(g, PX, 'rough'); g.restore(); } }, { srgb: false });
    metalTex = canvasTex(cols * PX, rows * PX, (g) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { g.save(); g.translate(c * PX, r * PX); drawRM(g, PX, 'metal'); g.restore(); } }, { srgb: false });
  }
  // Warm interiors for golden hour and dusk; a separate generator keeps the world layout unchanged.
  let litTex = null;
  if (opts.lit) {
    const lit = mulberry32(cols * 97 + rows);
    litTex = canvasTex(cols * PX, rows * PX, g => {
      g.fillStyle = '#000'; g.fillRect(0, 0, cols * PX, rows * PX);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (const [x, y, w, h] of opts.lit) {
        const v = lit(); if (v > .46) continue;
        g.fillStyle = `hsl(${30 + v * 26}, ${88 - v * 60}%, ${30 + v * 74}%)`; g.fillRect(c * PX + x * unit, r * PX + y * unit, w * unit, h * unit);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(c * PX + x * unit, r * PX + (y + h * .7) * unit, w * unit, h * .3 * unit);
      }
    });
  }
  return { tex, roughTex, metalTex, litTex, px: PX, cellW, cellH, tw: cols * cellW, th: rows * cellH };
}
const CHURCH = { x: -56, z: -150, h: 41 }; // the village landmark: tallest thing in the valley
/* What must never change about a building: its collision box, landing height and painted ground shadow. */
function building({ x, z, w, d, h, land = true, name = 'a building' }) {
  let floor = Infinity; for (const [ox, oz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]]) floor = Math.min(floor, terrainH(x + ox, z + oz));
  const base = floor - .4, H = h + .4; addBox(x, base + H / 2, z, w / 2, H / 2, d / 2, name, land);
  CASTERS.valley.push({ x, z, hw: w / 2, hd: d / 2, h, foot: true });
  return { top: base + H, floor };
}
function gableShadow(x, y, z, w, d, rise, over, along = false) { // on the ground, in steps
  for (const k of [0, .5, .95]) { const a = (w / 2 + over) * (1 - k), b = d / 2 + over * .85, h = y - terrainH(x, z) + rise * k; CASTERS.valley.push({ x, z, hw: along ? b : a, hd: along ? a : b, h }); }
}
{ // the village church: limewash, red-brown painted corners, a steep shingle roof and a spire to steer by
  const { x, z } = CHURCH, { at, moved, spun, sheet, quad, box, lathe, rod, wall, reveal, outline, glassOn, door, faces, core, house, gravelStrip, flowerBed, card, ink, vary, rnd: r } = KIT; KIT.zone = 'north';
  const LIME = '#f3ebdc', RED = '#a2563f', SHINGLE = '#7b756b';
  const nave = building({ x: x + 12, z, w: 24, d: 12, h: 9, land: false, name: 'the church' }); gableShadow(x + 12, nave.top, z, 12, 24, 6.5, .7, true);
  const tw = building({ x: x - 3, z, w: 7.2, d: 7.2, h: 24, land: false, name: 'the church tower' }), tx = x - 3;
  addCyl(tx, z, 2.6, tw.top, tw.top + 8, 'the church spire'); addCyl(tx, z, 1, tw.top + 8, tw.top + 16, 'the church spire'); addBox(x + 12, nave.top + 3, z, 12, 3, 3, 'the church roof');
  // A painted band around an opening, and the opening itself: a deep splayed niche with leaded glass and iron bars.
  const rim = (f, hole, wide, out, hex) => { const P = outline({ ...hole, u: hole.u, w: hole.w + wide * 2, y: hole.y - wide, h: hole.h + wide * 2 }), Q = outline(hole); P.forEach((p, i) => { const n = (i + 1) % P.length; quad('plaster', f, [at(f, ...p, out), at(f, ...P[n], out), at(f, ...Q[i], out), at(f, ...Q[n], out)], [p, P[n], Q[i], Q[n]].map(([u, v]) => [u / 2, v / 2]), ink('plaster', hex), undefined, f.c); }); };
  const niche = { fit(k, f, q, out, hex) { reveal(k, f, q, out, .36, hex, .16); glassOn(f, q.u, q.y + q.h / 2, q.w - .3, q.h - .3, out - .34, 1); rim(f, q, .17, out + .012, RED); box('trim', f, q.u, q.y - .20, out + .05, q.w + .5, .09, .18, '#8f8a80', { skip: 'C' }); for (let v = q.y + .5; v < q.y + q.h - .3; v += .55) box('metal', f, q.u, v, out - .31, q.w - .3, .025, .02, '#26241f', { skip: 'C' }); }, arch: true };
  const bay = [-8.4, -4.1, .2, 4.5, 8.8], tallLight = (u, side) => [side * u / 12, 1.45, 4.9, 1.95, niche];
  const N = house({ x: x + 12, z, y: nave.floor, w: 12, d: 24, h: 9, turn: true, rise: 6.5, over: .7, plinth: .5, plinthInk: '#a49e92',
    storeys: [{ to: 9, k: 'plaster', hex: LIME, left: bay.map(u => tallLight(u, 1)), right: bay.map(u => tallLight(u, -1)), back: [[0, 1.5, 3.4, 2.6, niche]] }],
    gable: { k: 'plaster', hex: LIME, out: 0, beam: false, back: [[0, 1.5, 1.5, 1.7, { arch: true, fit(k, f, q, out, hex) { niche.fit(k, f, { ...q, h: 1.5 }, out, hex); } }]] },
    cover: { skin: 'slate', hex: SHINGLE, gab: .32, purlins: [], rafter: 0, wood: '#6d4a3b', under: '#8d8375', gutter: '#5a4a40', guard: true } });
  // Painted corners and a band that runs up under the gables.
  const band = (f, u, v0, v1, w, out = .012) => box('plaster', f, u, (v0 + v1) / 2, out / 2, w, v1 - v0, out, RED, { skip: 'CbB' });
  for (const f of N.sides) { for (const q of [-1, 1]) band(f, q * (f.len / 2 - .30), .5, 9.1, .62); if (!f.end) band(f, 0, 8.02, 8.42, f.len); }
  for (const q of [-1, 1]) { const f = spun(moved(N.back, q * 3, 9 + 3.25 - .22, 0), 'c', -q * Math.atan2(6.5, 6)); box('plaster', f, 0, 0, .008, 8.9, .42, .016, RED, { skip: 'CabAB' }); }
  // The tower: slits, a clock on every side, paired bell openings with louvres below it.
  const T = faces({ x: tx, z, y: tw.floor, w: 7.2, d: 7.2, h: 24 }), W = 3.6; core(T.H, 7.2, 7.2, 24);
  for (const f of T.sides) {
    const south = f.side === 'back', bells = [-.85, .85].map(u => ({ u, y: 14.1, w: 1.05, h: 2.7, arch: true })), slits = [7.4, 11.2].map(y => ({ u: 0, y, w: .34, h: 1.2 })), way = south ? [{ u: 0, y: .34, w: 1.7, h: 3, arch: true }] : [];
    sheet('stone', f, -W - .06, W + .06, -.7, .5, .06, '#a49e92'); box('trim', f, 0, .515, .035, 7.32, .035, .08, '#99948a', { skip: 'C' });
    wall('plaster', f, -W, W, .5, 24, [...bells, ...slits, ...way], 0, LIME, { step: 2.4 });
    for (const q of slits) { reveal('plaster', f, q, 0, .4, LIME, .05); box('trim', f, 0, q.y + .6, -.38, .3, 1.2, .02, '#0d0c0b', { skip: 'CabAB' }); }
    for (const q of bells) { reveal('plaster', f, q, 0, .5, LIME); rim(f, q, .20, .012, RED); box('trim', f, q.u, q.y + 1.35, -.49, 1.05, 2.7, .02, '#0b0a09', { skip: 'CabAB' }); for (let i = 0; i < 9; i++) box('boards', spun(moved(f, q.u, q.y + .16 + i * .29, -.30), 'a', .75), 0, 0, 0, 1.05, .30, .03, '#6d5440', { skip: 'aA', by: vary(.1) }); }
    if (south) door('plaster', f, way[0], 0, { leaf: '#5a3a26', wallInk: LIME, depth: .45, light: false, steps: 2 });
    for (const q of [-1, 1]) band(f, q * (W - .38), .5, 23.7, .76); band(f, 0, 23.25, 23.75, 7.2);
    for (const [v, hex] of [[12.95, '#d9d2c4'], [23.95, '#cfc7b8']]) { box('plaster', f, 0, v, .10, 7.44, .22, .26, hex, { skip: 'C' }); box('plaster', f, 0, v - .16, .05, 7.32, .12, .14, hex, { by: .9, skip: 'C' }); }
  }
  // Four small gables, and between them the eight-sided spire, a little hollow in its outline.
  const S = { ...T.H, o: [tx, tw.top + .06, z] };
  T.sides.forEach((f, i) => {
    const G = moved(f, 0, 24.06, 0), rise = 4.3, half = W + .34, out = .30, apex = at(G, 0, rise, out), heart = [tx, tw.top + .06 + rise, z], T3 = 3;
    wall('plaster', G, -W, W, 0, u => rise * (1 - Math.abs(u) / W), [{ u: 0, y: 1.5, w: .26, h: .95 }, { u: -.75, y: .75, w: .26, h: .95 }, { u: .75, y: .75, w: .26, h: .95 }], 0, LIME);
    for (const u of [0, -.75, .75]) box('trim', G, u, u ? 1.22 : 1.97, -.2, .3, 1, .02, '#0d0c0b', { skip: 'CabAB' });
    for (const q of [-1, 1]) { const low = at(G, q * half, -rise * .34 / W, out), a = q < 0 ? [low, apex, heart] : [apex, low, heart], len = Math.hypot(half, rise), uv = p => p === low ? [out / T3, 0] : p === apex ? [out / T3, len / T3] : [(W + out) / T3, len / T3]; quad('slate', S, [...a, heart], [...a, heart].map(uv), ink('slate', '#7d5f4d')); // the plane runs down into the valley at the corner
      const E = spun(moved(G, q * half / 2, rise / 2 - rise * .17 / W, out), 'c', -q * Math.atan2(rise, W)); box('plaster', E, 0, -.20, -.16, len, .34, .30, RED, { skip: 'C' }); box('boards', E, 0, -.01, -.13, len + .1, .06, .36, '#5d4334'); }
  });
  { const P = [[3.62, .15], [2.95, 2.4], [2.32, 5], [1.62, 8], [.92, 11.3], [.09, 15]].map(([a, y]) => [a / Math.cos(Math.PI / 8), y]), F = spun(S, 'b', Math.PI / 8);
    for (let j = 1; j < P.length; j++) for (let i = 0; i < 8; i++) { const a = -Math.PI / 4 * i, b = a - Math.PI / 4, p = (q, [r, y]) => at(F, Math.cos(q) * r, y, Math.sin(q) * r), w0 = P[j - 1][0] * .383, w1 = P[j][0] * .383, t = ink('slate', '#7d5f4d').map(v => v * vary(.07)); quad('slate', S, [p(a, P[j - 1]), p(b, P[j - 1]), p(a, P[j]), p(b, P[j])], [[-w0 / 3 + i * .3, P[j - 1][1] / 3], [w0 / 3 + i * .3, P[j - 1][1] / 3], [-w1 / 3 + i * .3, P[j][1] / 3], [w1 / 3 + i * .3, P[j][1] / 3]], t); } }
  const gold = new THREE.MeshStandardMaterial({ color: 0xc8963c, roughness: .32, metalness: .9 }), orb = new THREE.Mesh(new THREE.SphereGeometry(.36, 18, 12), gold); orb.position.set(tx, tw.top + 15.2, z); scene.add(orb);
  for (const [w, h, y] of [[.07, 2.2, 16.6], [1.0, .07, 17.1]]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, .06), gold); bar.position.set(tx, tw.top + y, z); scene.add(bar); }
  // Clock faces: a painted ring with Roman figures and gilded hands, lit from below at night.
  const clockTex = canvasTex(256, 256, (g, w) => { const c = w / 2; g.clearRect(0, 0, w, w); g.fillStyle = '#ece4d2'; g.beginPath(); g.arc(c, c, c - 3, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#3c342c'; for (const k of [.96, .66]) { g.beginPath(); g.arc(c, c, c * k, 0, 7); g.stroke(); } g.fillStyle = '#33506b'; g.beginPath(); g.arc(c, c, c * .63, 0, 7); g.fill();
    g.fillStyle = '#2b2621'; g.font = '700 27px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; 'XII I II III IIII V VI VII VIII IX X XI'.split(' ').forEach((n, i) => { g.save(); g.translate(c, c); g.rotate(i * Math.PI / 6); g.fillText(n, 0, -c * .81, 40); g.restore(); });
    g.strokeStyle = '#d8a73f'; g.lineCap = 'round'; for (const [a, l, t] of [[-2.1, .48, 11], [.35, .74, 7]]) { g.lineWidth = t; g.beginPath(); g.moveTo(c - Math.cos(a) * 16, c - Math.sin(a) * 16); g.lineTo(c + Math.cos(a) * c * l, c + Math.sin(a) * c * l); g.stroke(); } });
  const clockM = new THREE.MeshStandardMaterial({ map: clockTex, roughness: .7, transparent: true, emissive: 0xffd9a0, emissiveMap: clockTex, emissiveIntensity: 0 }); DAY.listeners.push(p => { clockM.emissiveIntensity = p.lamps * .55; });
  for (const [dx, dz, ry] of [[0, 3.64, 0], [0, -3.64, Math.PI], [3.64, 0, Math.PI / 2], [-3.64, 0, -Math.PI / 2]]) { const f = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40), clockM); f.position.set(tx + dx, tw.top - 4, z + dz); f.rotation.y = ry; scene.add(f); }
  for (const f of T.sides) lathe('metal', spun(moved(f, 0, 20, .05), 'a', Math.PI / 2), [[1.68, -.05], [1.68, .05], [1.80, .05], [1.80, -.05]], 32, '#3a342d');
  gravelStrip(x + 12, z, 12, 6, .8);
  // Churchyard: limewashed wall under a shingle cap, gate where the path arrives, graves with iron crosses and flowers.
  const yard = [[-14, 6.3], [-14, 15], [32, 15], [32, -15], [-14, -15], [-14, 1.7]].map(([a, b]) => [x + a, z + b]), stops = [];
  yard.slice(1).forEach(([bx, bz], i) => { const [ax, az] = yard[i], n = Math.round(Math.hypot(bx - ax, bz - az) / 2.2); for (let k = i ? 1 : 0; k <= n; k++) stops.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]); });
  const tops = stops.map(([a, b]) => terrainH(a, b) + 1.12), F0 = KIT.ORIGIN; let run = 0;
  for (let i = 1; i < stops.length; i++) {
    const [ax, az] = stops[i - 1], [bx, bz] = stops[i], L = Math.hypot(bx - ax, bz - az), n = [-(bz - az) / L, (bx - ax) / L], side = (w, y0, y1, q) => [[ax + n[0] * w, y0, az + n[1] * w], [bx + n[0] * w, y1, bz + n[1] * w]], ga = terrainH(ax, az) - .3, gb = terrainH(bx, bz) - .3, t = ink('plaster', '#ddd6c8');
    for (const q of [-1, 1]) { const lo = side(q * .22, ga, gb), hi = side(q * .22, tops[i - 1], tops[i]), P = q > 0 ? [lo[0], lo[1], hi[0], hi[1]] : [lo[1], lo[0], hi[1], hi[0]], U = q > 0 ? [run, run + L] : [run + L, run]; quad('plaster', F0, P, [[U[0] / 2, 0], [U[1] / 2, 0], [U[0] / 2, .7], [U[1] / 2, .7]], t, [.68, .68, .92, .92]);
      const e = side(q * .38, tops[i - 1] - .04, tops[i] - .04), m = side(0, tops[i - 1] + .24, tops[i] + .24), C = q > 0 ? [e[0], e[1], m[0], m[1]] : [e[1], e[0], m[1], m[0]]; quad('slate', F0, C, [[U[0] / 3, 0], [U[1] / 3, 0], [U[0] / 3, .16], [U[1] / 3, .16]], ink('slate', '#8b8478'), [.9, .9, 1.05, 1.05]); } run += L;
  }
  for (const b of [6.3, 1.7]) { const X = x - 14, Z = z + b, y = terrainH(X, Z), P = { ...KIT.ORIGIN, o: [X, y, Z] }; box('plaster', P, 0, .75, 0, .62, 1.9, .62, '#e4ddcf', { skip: 'B' }); lathe('slate', spun(P, 'b', Math.PI / 4), [[.60, 1.68], [.02, 2.2]], 4, '#8b8478'); for (let i = 0; i < 7; i++) rod('metal', [X, y + .12, Z + (b > 4 ? -.4 : .4) + (b > 4 ? -1 : 1) * i * .22], [X, y + 1.25 + .12 * Math.sin(i / 6 * 3.1), Z + (b > 4 ? -.4 : .4) + (b > 4 ? -1 : 1) * i * .22], .014, .012, 5, '#25231f', { caps: true }); for (const v of [.25, 1.1]) rod('metal', [X, y + v, Z + (b > 4 ? -.3 : .3)], [X, y + v, Z + (b > 4 ? -1.8 : 1.8)], .016, .016, 5, '#25231f'); }
  townPath([[x - 14, z + 4], [x - 8, z + 5.4], [tx, z + 5.6], [tx, z + 3.6]], 1.7, pathMat, 2); townPath([[tx, z + 5.6], [x + 6, z + 9.4], [x + 26, z + 9.4]], 1.2, pathMat, 2);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 11; i++) {
    const X = x + 4 + i * 2.25 + (r() - .5) * .3, Z = z + (row ? 11.6 : 13.6) + (r() - .5) * .2; if (r() < .1) continue; const P = { ...KIT.ORIGIN, o: [X, terrainH(X, Z), Z] }, kind = r();
    if (kind < .5) { box('stone', P, 0, .12, 0, .42, .34, .30, '#8b867c', { skip: 'B' }); const y = .28, hex = '#1d1b19'; box('metal', P, 0, y + .55, 0, .035, 1.1, .03, hex); box('metal', P, 0, y + .74, 0, .56, .035, .03, hex); lathe('metal', spun(moved(P, 0, y + .74, 0), 'a', Math.PI / 2), [[.17, -.012], [.17, .012], [.145, .012], [.145, -.012]], 14, '#6d5626'); box('trim', P, 0, y + .30, .02, .22, .16, .02, '#d8d0bf'); }
    else { const h = .8 + r() * .35, hex = ['#8f8b85', '#6b6a6a', '#a89f92'][r() * 3 | 0]; box('stone', P, 0, h / 2 - .05, 0, .62, h, .15, hex, { skip: 'B', by: 1.1 }); box('trim', P, 0, h * .62, .08, .40, .26, .01, '#3b3a39', { skip: 'C' }); }
    for (const [u, w, su, sw] of [[0, .28, .8, .08], [0, 1.28, .8, .08], [-.4, .78, .08, 1.08], [.4, .78, .08, 1.08]]) box('trim', P, u, .05, w, su, .16, sw, '#8c877d', { skip: 'B' }); box('trim', P, 0, .06, .78, .76, .06, .98, '#3b2d20', { skip: 'BaAcC' });
    for (let j = 0; j < 5; j++) card(spun(moved(P, (r() - .5) * .5, .06, .45 + r() * .7), 'b', r() * 6), 0, 0, 0, .38, .30, [0, 3, 2, 6][r() * 4 | 0], { by: vary(.12) });
  }
  flowerBed(N.left, -10.6, 11, .55, .5, [7, 7, 5, 2, 6], 3.5);
}
{ // the mountain inn: two painted plaster floors, two of timber, galleries along the sunny side
  const { house, dormer, bench, pot, box, firewood, flowerBed, chimney, lantern, gravelStrip } = KIT; KIT.zone = 'north';
  const inn = building({ x: -124, z: -128, w: 25.6, d: 12.8, h: 12, land: false, name: 'the mountain inn' }), rise = 5.2; gableShadow(-124, inn.top, -128, 12.8, 25.6, rise, 1.4, true); addBox(-124, inn.top + 2.4, -128, 12, 2.4, 3.4, 'the inn roof');
  const bays = Array.from({ length: 8 }, (_, i) => (i + .5) / 4 - 1), row = (o = []) => bays.map(t => [t, ...o]), stairs = [[-.6], [0], [.6]], oak = { wood: '#7a4c2c' }, glazed = { style: { sill: null } }, high = t => [t, .96, 2.06, .10, glazed];
  const B = house({ x: -124, z: -128, y: inn.floor, w: 12.8, d: 25.6, h: 12, turn: true, rise, over: 1.4, plinth: .5, storeys: [
    { to: 3, k: 'plaster', hex: '#eadfc6', quoins: '#a7a196', style: { ...oak, paint: true }, front: stairs, back: stairs, right: row(), left: [...[0, 1, 2, 5, 6, 7].map(i => [bays[i]]), [-.12, .7, .9, 1.1, { style: { ...oak, paint: false } }], [.12, .7, .9, 1.1, { style: { ...oak, paint: false } }], [0, 1.5, 2.5, 0, { arch: true, door: { leaf: '#6a3f24', steps: 2, light: false } }]] },
    { to: 6, k: 'plaster', hex: '#eadfc6', quoins: '#a7a196', style: { ...oak, paint: true }, front: stairs, back: stairs, right: row(), left: row() },
    { to: 9, k: 'planks', hex: '#7b5337', style: { wood: '#a3774a', frame: '#5e3822', sill: null }, front: stairs, back: stairs, right: row(), left: bays.map((t, i) => i % 2 ? high(t) : [t]) },
    { to: 12, k: 'planks', hex: '#6f4a31', style: { wood: '#a3774a', frame: '#563320', sill: null }, front: stairs, back: stairs, right: row(), left: bays.map((t, i) => i % 2 ? [t] : high(t)) }],
    gable: { k: 'boards', hex: '#6d4a30', front: [[-.16], [.16]], back: [[-.16], [.16]] },
    balconies: [6.05, 9.05].map(y => ({ side: 'left', u0: -12.7, u1: 12.7, y, dep: 1.25, wood: '#865c3c', posts: y > 9 ? [-12.6, -7.6, -2.5, 2.5, 7.6, 12.6] : [], flowers: y > 9 ? 2 : 1 })),
    cover: { skin: 'tiles', hex: '#7d594a', wood: '#5f3f29', under: '#6d4a2f', gutter: '#5a4438', purlins: [.34, .66, .95] } }), F = B.left; for (const v of [-7.2, 0, 7.2]) dormer(B, -1, v, { wide: 2.4, x: 3.9, tall: 1.35, hex: '#6d4a30', cover: '#7d594a', wood: '#8a6038' });
  gravelStrip(-124, -128, 12.8, 6.4, 1.1); townPath([[-124, -121.6], [-124, -112], [-100, -106], [-84.6, -104]], 2.4, pathMat, 2.4);
  for (const [u, v] of [[2.2, -5], [-2.4, 7]]) chimney(B.H, u, 12 + rise * (1 - Math.abs(u) / 6.4) - .1, v, { w: .8, d: .8, tall: 2.1, hex: '#ddd3bd' });
  for (const u of [-1.25, 1.25]) { lantern(F, u, 2.35, 0); pot(F, u, .7, .28, 0); } for (const u of [-9.6, -6.4, 4.6, 7.8, 11]) bench(F, u, .5, 2.2, '#8a6844');
  for (const u of [-9.6, -6.4, 4.6, 7.8]) { box('boards', F, u, .75, 1.15, 2.1, .05, .78, '#94714b'); for (const s of [-.8, .8]) box('boards', F, u + s, .37, 1.15, .08, .74, .6, '#7b5d3e'); box('boards', F, u, .45, 1.85, 2.1, .045, .30, '#94714b'); for (const s of [-.8, .8]) box('boards', F, u + s, .22, 1.85, .07, .44, .26, '#7b5d3e'); }
  firewood(B.back, -4.8, -.8, 1.6, .1); flowerBed(B.back, .8, 5.8, .5, .6); flowerBed(B.front, -5.6, 5.6, .5, .6);
}
{ // a farm: a barn of unpainted boards gone brown and silver, its silo, and fields of round bales
  const { house, moved, spun, box, rod, lathe, firewood, gravelStrip, stones, bench, vary, at } = KIT; KIT.zone = 'north';
  const barn = building({ x: -36, z: -214, w: 22, d: 12, h: 6, land: false, name: 'the barn' }), DUST = { fit(k, f, q, out, hex) { KIT.fill(k, f, q, out, { wood: '#5f4a37', wallInk: hex, depth: .08, sill: null }); } };
  gableShadow(-36, barn.top, -214, 12, 22, 4.6, 1.4, true); addBox(-36, barn.top + 2, -214, 11, 2, 3, 'the barn roof');
  const B = house({ x: -36, z: -214, y: barn.floor, w: 12, d: 22, h: 6, turn: true, rise: 4.6, over: 1.4, plinth: .75, plinthInk: '#9b9486', storeys: [{ to: 6, k: 'boards', hex: '#8f7855', left: [[-.82, .7, .6, 2.1], [-.62, .7, .6, 2.1], [.78, .7, .6, 2.1]].map(q => [...q, DUST]), right: [[-.5, .7, .6, 2.1], [0, .7, .6, 2.1], [.5, .7, .6, 2.1]].map(q => [...q, DUST]) }],
    gable: { k: 'boards', hex: '#9b8460', back: [[0, .9, .9, 1.2, DUST]] }, cover: { skin: 'slate', hex: '#8b8478', wood: '#75593f', under: '#64503d', gutter: null } }), F = B.left;
  stones([B.slopes[0]]);
  const leaf = (f, u, w, tall, y = .1) => { box('boards', f, u, y + tall / 2, .13, w - .03, tall, .06, '#a08163', { by: vary(.08) }); for (const v of [.35, tall / 2, tall - .35]) box('boards', f, u, y + v, .18, w - .12, .20, .045, '#8c6d50', { skip: 'C', by: vary(.1) }); for (const s of [0, 1]) { const h = tall / 2 - .55, D = spun(moved(f, u, y + .35 + tall / 4 - .18 + s * (tall / 2 - .18), .175), 'c', Math.atan2(h, w - .3) * (s ? -1 : 1)); box('boards', D, 0, 0, 0, Math.hypot(h, w - .3), .16, .035, '#8c6d50', { skip: 'C' }); } for (const v of [.42, tall - .42]) box('metal', f, u + Math.sign(u || 1) * (w / 2 - .4), y + v, .21, .8, .07, .012, '#2a2623', { skip: 'C' }); };
  leaf(F, -1.12, 2.2, 4); leaf(F, 1.12, 2.2, 4); box('boards', F, 0, 4.24, .14, 4.9, .24, .16, '#7b5d43'); for (const s of [-1, 1]) box('boards', F, s * 2.36, 2.1, .11, .20, 4.2, .12, '#7b5d43'); leaf(B.back, 0, 1.7, 1.9, 3.1);
  { const f = moved(F, 0, .0, 0); box('stone', spun(moved(f, 0, .02, 1.1), 'a', -.07), 0, 0, 0, 4.8, .16, 2.4, '#8f897d'); } // ramp
  firewood(F, 3.4, 7.4, 1.7, .1, .5); firewood(B.back, 2.2, 5.6, 1.5, .1, .5); bench(F, -4.2, .5, 1.8, '#8b7760'); gravelStrip(-36, -214, 11, 6, 1);
  { const a = at(F, -8.6, 0, 1.1), b = at(F, -8.6, 4.9, .12); for (const s of [-.22, .22]) rod('boards', a.map((v, i) => v + F.a[i] * s), b.map((v, i) => v + F.a[i] * s), .03, .026, 6, '#a48b6c', { caps: true }); for (let i = 1; i < 15; i++) { const q = a.map((v, j) => lerp(v, b[j], i / 15.5)); rod('boards', q.map((v, j) => v - F.a[j] * .24), q.map((v, j) => v + F.a[j] * .24), .016, .016, 5, '#a48b6c'); } } // ladder against the wall
  // Silo: weathered enamel, a hoop every 1.2 m, a ladder in a safety cage and a feed pipe.
  const g = terrainH(-20, -214), S = { ...KIT.ORIGIN, o: [-20.4, g, -214] }, hoops = [[2.62, -.4], [2.62, .3], [2.585, .3]]; for (let y = 1.2; y < 12; y += 1.2) hoops.push([2.585, y - .05], [2.62, y - .05], [2.62, y + .05], [2.585, y + .05]); hoops.push([2.585, 12]);
  addCyl(-20.4, -214, 2.7, -1, g + 14.6, 'the silo');
  lathe('metal', S, hoops, 40, '#8b948c', { shade: y => .62 + .38 * clamp(y / 1.6, 0, 1) }); lathe('metal', S, Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI / 2; return [2.6 * Math.cos(a), 12 + 2.6 * Math.sin(a)]; }), 40, '#8f988f');
  const L = spun(S, 'b', .9); for (const s of [-.21, .21]) rod('metal', at(L, s, .4, 2.78), at(L, s, 13.2, 2.78), .022, .022, 5, '#6b706c'); for (let y = .7; y < 13; y += .3) rod('metal', at(L, -.21, y, 2.78), at(L, .21, y, 2.78), .012, .012, 4, '#6b706c');
  for (let y = 2.6; y < 13.3; y += 1.2) lathe('metal', moved(L, 0, y, 2.78), [[.37, 0], [.37, .05]], 12, '#6b706c', { from: Math.PI, sweep: Math.PI }); for (const a of [.25, .5, .75]) rod('metal', at(L, -.37 * Math.cos(a * Math.PI), 2.6, 2.78 + .37 * Math.sin(a * Math.PI)), at(L, -.37 * Math.cos(a * Math.PI), 13.2, 2.78 + .37 * Math.sin(a * Math.PI)), .010, .010, 4, '#6b706c');
  { const P = spun(S, 'b', 2.6); rod('metal', at(P, 0, .5, 2.75), at(P, 0, 12.6, 2.75), .09, .09, 8, '#7c837d'); rod('metal', at(P, 0, 12.6, 2.75), at(P, 0, 14.2, 1.2), .09, .09, 8, '#7c837d'); }
  const q = mulberry32(77), straw = canvasTex(512, 256, (g, w, h) => { // left: wound straw under a net, right: the spiral on the ends
    const b = mulberry32(5); g.fillStyle = '#a58b55'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const x = b() * 256, y = b() * h, l = 40 + b() * 34; g.strokeStyle = `hsla(${38 + b() * 10},${28 + b() * 22}%,${l}%,.55)`; g.lineWidth = .7 + b(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (b() - .5) * 26, y + (b() - .5) * 7); g.stroke(); }
    g.strokeStyle = 'rgba(235,232,215,.28)'; g.lineWidth = 1; for (let i = 0; i < 22; i++) { g.beginPath(); g.moveTo(0, i * 12); g.lineTo(256, i * 12); g.stroke(); }
    g.save(); g.beginPath(); g.rect(256, 0, 256, h); g.clip(); for (let i = 0; i < 4200; i++) { const q = Math.sqrt(b()) * 128, a = b() * 6.28, l = 26 + 30 * b() + 10 * Math.sin(q * .9 + a); g.strokeStyle = `hsla(${38 + b() * 9},${26 + b() * 20}%,${l}%,.7)`; g.lineWidth = 1 + b(); g.beginPath(); g.arc(384, 128, q, a, a + .12 + .2 * b()); g.stroke(); } g.restore(); }),
    roll = new THREE.CylinderGeometry(.75, .75, 1.25, 20); { const uv = roll.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (i >= 42 ? .5 : 0) + uv.getX(i) * .5); roll.clearGroups(); roll.rotateZ(Math.PI / 2); }
  const bales = new THREE.InstancedMesh(roll, new THREE.MeshLambertMaterial({ map: straw }), 34), m = new THREE.Matrix4();
  for (let i = 0; i < 34; i++) { const bx = -14 + q() * 90, bz = -172 - q() * 58; m.makeRotationY(q() * 6.3).setPosition(bx, terrainH(bx, bz) + .72, bz); bales.setMatrixAt(i, m); bales.setColorAt(i, new THREE.Color().setScalar(.82 + .3 * ((i * 7) % 10) / 10)); } bales.castShadow = bales.receiveShadow = true; scene.add(bales);
}
// rooftop-pad building next to the field (precision landing lesson)
const ROOF = building({ x: -62, z: -46, w: 16, d: 12, h: 8, name: 'the clubhouse' });
{ // the flying club: larch boards gone honey and grey, tall glazing, a flat gravel roof you can land on
  const { faces, core, wall, reveal, sheet, box, rod, glassOn, bench, pot, door, lantern, flowerBed, vary, moved, spun, gravelStrip } = KIT; KIT.zone = 'field';
  const T = faces({ x: -62, z: -46, y: ROOF.floor, w: 16, d: 12, h: 8 }), LARCH = '#a08560', DARK = '#2c2f31', hole = (u, y, w, h) => ({ u, y, w, h });
  core(T.H, 16, 12, 7.8); const plan = { right: [hole(-3.9, .12, 3.3, 2.75), hole(0, .12, 3.3, 2.75), hole(3.9, .12, 3.3, 2.75), hole(-3.9, 4.5, 3.3, 1.7), hole(0, 4.5, 3.3, 1.7), hole(3.9, 4.5, 3.3, 1.7)], back: [hole(5.6, .12, 3, 2.75), hole(1.6, .9, 2.4, 1.6), hole(-5.4, 0, 1.1, 2.2), hole(5.6, 4.5, 3, 2.1), hole(1.6, 4.5, 2.4, 1.5), hole(-3, 4.5, 2.4, 1.5)], front: [hole(-5.6, .12, 3, 2.75), hole(-1.4, .9, 2.4, 1.6), hole(-5.6, 4.5, 3, 2.1), hole(-1.4, 4.5, 2.4, 1.5), hole(4, 4.5, 2.4, 1.5)], left: [hole(-3, 1.2, 1.6, 1.2), hole(2, 1.2, 1.6, 1.2), hole(-3, 4.7, 1.6, 1.3), hole(2, 4.7, 1.6, 1.3)] };
  for (const f of T.sides) {
    const holes = plan[f.side]; f.lee.decks.push({ u: 0, half: f.len / 2 + 1, y: 7.62, dep: .16 }); sheet('trim', f, -f.len / 2 - .02, f.len / 2 + .02, -.6, .3, .02, '#8f8b84');
    wall('boards', f, -f.len / 2, f.len / 2, .3, 7.7, holes.map(q => q.y < .3 ? { ...q, h: q.h + q.y - .3, y: .3 } : q), .03, LARCH, { step: 1.8 }); box('metal', f, 0, 3.72, .05, f.len + .1, .10, .05, DARK, { skip: 'C' });
    for (const q of holes) {
      if (q.w < 1.2) { box('boards', f, q.u, 1.35, .05, 1.1, 2.1, .05, '#6d5138'); box('metal', f, q.u + .42, 1.3, .1, .03, .3, .04, '#c9cbcc'); continue; }
      const n = Math.round(q.w / 1.1), m = q.y + q.h / 2; reveal('trim', f, q, .03, .17, DARK); glassOn(f, q.u, m, q.w, q.h, -.12, 2);
      for (let i = 0; i <= n; i++) box('metal', f, q.u - q.w / 2 + .03 + i * (q.w - .06) / n, m, -.05, .06, q.h, .14, DARK, { skip: 'C' }); for (const v of [.03, q.h - .03, ...(q.h > 2.5 ? [2.1] : [])]) box('metal', f, q.u, q.y + v, -.05, q.w, .06, .13, DARK, { skip: 'C' });
      box('metal', f, q.u, q.y - .02, .06, q.w + .1, .03, .12, '#4a4d4f');
    }
    box('metal', f, 0, 7.90, .07, f.len + .28, .42, .10, '#3a3d3f', { skip: 'C' }); box('metal', f, 0, 8.10, -.05, f.len + .28, .02, .34, '#4b4f51'); // parapet cap, no higher than before
  }
  sheet('gravel', { ...T.H, b: T.H.c.map(v => -v), c: T.H.b, o: [-62, ROOF.top, -46] }, -7.9, 7.9, -5.9, 5.9, 0, '#8d8a84', { by: 1 });
  const F = T.right; for (const u of [-2, 2]) { box('metal', F, u, 3.32, .75, .06, .08, 1.5, DARK); rod('metal', KIT.at(F, u, 4.2, .05), KIT.at(F, u, 3.36, 1.4), .012, .012, 5, DARK); } box('boards', F, 0, 3.40, .78, 5.2, .05, 1.6, '#8d6b49'); lantern(F, -1.95, 2.3, .03, false); lantern(F, 1.95, 2.3, .03, false); // canopy over the way in
  for (const s of [-1, 1]) rod('metal', KIT.at(T.back, s * 7.8, .1, .1), KIT.at(T.back, s * 7.8, 7.7, .1), .045, .045, 6, '#4b4f51'); gravelStrip(-62, -46, 8, 6, .7); flowerBed(T.back, -4.6, 3.6, .5, .5, [7, 7, 5, 6]); flowerBed(T.front, .3, 7.4, .5, .5, [7, 7, 5, 6]);
  const sign = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#23282b'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e4da'; g.font = '800 66px Manrope, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ALPINE FLYING CLUB', w / 2, h * .53); });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 1.2), new THREE.MeshStandardMaterial({ map: sign, roughness: .55, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: .02 })); board.position.set(-53.84, ROOF.top - 1.0, -46); board.rotation.y = Math.PI / 2; scene.add(board); box('metal', F, 0, 7, .08, 9.76, 1.36, .10, '#1b1f22', { skip: 'C' });
  DAY.listeners.push(p => { board.material.emissiveIntensity = .02 + p.lamps * .9; });
  // Terrace: larch decking with real tables and benches.
  const y = terrainH(-51, -46) + .2 - ROOF.floor, D = moved(F, 0, y, 0); for (let i = 0; i < 34; i++) box('boards', D, 0, -.015, .12 + i * .149, 12, .03, .140, '#8f7a64', { skip: 'BC', by: vary(.12) }); box('boards', D, 0, -.13, 5.12, 12, .22, .05, '#7d6048'); for (const s of [-1, 1]) box('boards', D, s * 6.0, -.13, 2.6, .05, .22, 5.1, '#7d6048');
  for (const u of [-3.5, 0, 3.5]) { const G = spun(moved(D, u, 0, 2.6), 'b', (u ? Math.sign(u) : .4) * .05); for (let j = 0; j < 5; j++) box('boards', G, -.32 + j * .16, .74, 0, .15, .04, 1.9, '#a58460', { by: vary(.08) }); for (const s of [-1, 1]) { for (let j = 0; j < 2; j++) box('boards', G, s * (.66 + j * .15), .44, 0, .14, .04, 1.9, '#a58460', { by: vary(.08) }); for (const e of [-.7, .7]) box('boards', spun(moved(G, s * .38, .36, e), 'c', s * .38), 0, 0, 0, .09, .78, .045, '#8c6d4e'); } for (const e of [-.7, .7]) box('boards', G, 0, .42, e + .045, 1.5, .09, .04, '#8c6d4e'); }
  for (const s of [-1, 1]) pot(D, s * 5.5, 4.6, .30, 7, '#4d4f50');
}
ROOF.pad = makePad(-62, ROOF.top + 0.005, -46, 0.8); ROOF.x = -62; ROOF.z = -46;
{ // air-con unit on the clubhouse roof (an obstacle to avoid when landing)
  const { box, lathe, rod, moved, spun, ORIGIN } = KIT, U = { ...ORIGIN, o: [-67.5, ROOF.top, -49.5] }; KIT.zone = 'field'; addBox(-67.5, ROOF.top + 0.6, -49.5, 1.2, 0.6, 0.8, 'a rooftop air-con unit');
  for (const s of [-1, 1]) box('metal', U, s * .9, .05, 0, .12, .10, 1.6, '#4c4f51'); box('metal', U, 0, .64, 0, 2.36, 1.08, 1.56, '#a9adac'); box('metal', U, 0, 1.185, 0, 2.4, .03, 1.6, '#8f9493');
  for (const u of [-.6, .6]) { lathe('metal', moved(U, u, 1.2, 0), [[.52, 0], [.52, -.005], [.46, -.004]], 24, '#5a5e60'); lathe('trim', moved(U, u, 1.2, 0), [[.46, -.004], [0, -.004]], 20, '#131516'); for (let i = 0; i < 3; i++) box('metal', spun(moved(U, u, 1.199, 0), 'b', i * 1.047), 0, 0, 0, .94, .004, .02, '#747a7c'); }
  for (const s of [0, Math.PI]) for (let i = 0; i < 9; i++) box('metal', spun(U, 'b', s), .3, .30 + i * .085, .785, 1.5, .03, .02, '#6f7576'); rod('metal', KIT.at(U, 1.18, .3, .5), KIT.at(U, 2.4, .06, .5), .05, .05, 7, '#7d8384');
}
{ // lakeside: boathouse, jetty, boats and a camp fire ring
  const { x, z } = LAKESIDE, cabin = building({ x: x - 24, z: z + 6, w: 9.6, d: 9.6, h: 5.8, land: false, name: 'the boathouse' });
  gableShadow(x - 24, cabin.top, z + 6, 9.6, 9.6, 3.6, 1.2); addBox(x - 24, cabin.top + 1.8, z + 6, 3.4, 1.8, 5, 'the boathouse roof');
  { // dark timber above and below, big doors toward the water, boats and oars around it
    const { house, moved, spun, box, rod, lathe, firewood, bench, lantern, gravelStrip, at, vary } = KIT; KIT.zone = 'lake';
    const style = { wood: '#9c7a55', frame: '#4d3726', sill: null, shutters: '#5a6f70', ajar: .1 }, B = house({ x: x - 24, z: z + 6, y: cabin.floor, w: 9.6, d: 9.6, h: 5.8, rise: 3.6, over: 1.2, plinth: .6, storeys: [
      { to: 2.9, floor: 0, k: 'boards', hex: '#54402f', style, back: [[-.45], [.45]], left: [[-.5], [0], [.5]], right: [[-.5], [.5]] },
      { to: 5.8, k: 'planks', hex: '#5f4431', style, front: [[-.62], [0, .96, 2.06, .10, { style: { shutters: null } }], [.62]], back: [[-.5], [.5]], left: [[-.5], [.5]], right: [[-.5], [.5]] }],
      gable: { k: 'boards', hex: '#6b5040', front: [[0, .7, .8, .7, { style: { shutters: null } }]], back: [[0, .7, .8, .7, { style: { shutters: null } }]] }, balconies: [{ u0: -4.5, u1: 4.5, y: 2.98, dep: 1.15, wood: '#6b5138', flowers: 1 }],
      cover: { skin: 'slate', hex: '#80786c', wood: '#5a4230', under: '#5c4634', gutter: '#4c443d' } }), F = B.front;
    for (const s of [-1, 1]) { box('boards', F, s * 1.0, 1.38, .12, 1.96, 2.56, .07, '#7c6248', { by: vary(.08) }); for (const v of [.35, 1.4, 2.4]) box('boards', F, s * 1.0, v, .175, 1.84, .17, .045, '#69523b', { skip: 'C' }); box('boards', spun(moved(F, s * 1.0, .9, .175), 'c', s * .5), 0, 0, 0, 1.95, .15, .04, '#69523b', { skip: 'C' }); box('metal', F, s * .16, 1.3, .2, .03, .26, .04, '#22201e'); } box('boards', F, 0, 2.74, .13, 4.3, .18, .14, '#4d3726');
    lantern(F, 2.35, 2.2, .06); gravelStrip(x - 24, z + 6, 4.8, 4.8, .9); bench(F, 3.5, .55, 1.5, '#8b745a'); firewood(B.right, -4, -1.2, 1.3, .1);
    lathe('trim', spun(moved(F, -3.2, 1.55, .13), 'a', Math.PI / 2), [[.38, 0], [.36, .07], [.29, .09], [.22, .07], [.20, 0]], 22, '#c4512c'); // life ring, oars and a rack of canoes
    for (const u of [-3.9, -4.15]) { rod('boards', at(F, u, .1, .5), at(F, u, 2.3, .14), .022, .022, 6, '#b0905f'); box('boards', spun(moved(F, u, 2.05, .185), 'a', -.16), 0, 0, 0, .15, .55, .02, '#b0905f'); }
    for (const v of [.55, 1.15]) for (const [u, k] of [[0, 1]]) { const C = spun(moved(B.left, u, v, .55), 'c', Math.PI / 2); lathe('trim', C, [[.02, -2.3], [.17, -1.7], [.30, -.8], [.33, 0], [.30, .8], [.17, 1.7], [.02, 2.3]], 12, v > 1 ? '#2f5d57' : '#9a3b2c'); for (const s of [-1.3, 1.3]) box('boards', B.left, s, v - .30, .5, .08, .08, .9, '#5b4634'); }
  }
  let shore = z; const jx = x + 13; while (shore > -40 && terrainH(jx, shore) > LAKE.level + .1) shore -= .5; 
  const deck = LAKE.level + .62, { box, rod, lathe, ORIGIN, vary, rnd: r } = KIT; KIT.zone = 'lake';
  for (let i = 0; i < 46; i++) box('boards', ORIGIN, jx, deck, shore + 3 - i * .44, 2.3, .07, .415, '#93836f', { by: vary(.16) }); for (let i = 0; i < 6; i++) box('boards', ORIGIN, jx, deck + .004, shore - 16.5 - i * .43, 6, .07, .41, '#93836f', { by: vary(.16) });
  for (const side of [-1, 1]) { // piles gone green at the water line, carrying beams, a rubbing strip at each berth
    box('boards', ORIGIN, jx + side * .91, deck - .14, shore - 7, .15, .21, 20.4, '#6b5947');
    for (let i = 0; i < 6; i++) { const z = shore + 1.5 - i * 3.4, x = jx + side * 1.18; rod('boards', [x, deck - 1.7, z], [x + (r() - .5) * .06, deck + .62, z + (r() - .5) * .06], .12, .105, 9, '#6d5c4a', { caps: true, shade: v => v < .5 ? .45 : 1 }); lathe('metal', { ...ORIGIN, o: [x, deck + .60, z] }, [[.125, 0], [.125, .05], [0, .09]], 9, '#8f7d5c'); box('trim', ORIGIN, x + side * .13, deck - .25, z, .07, .5, .16, '#1d1f22'); }
  }
  // Build a continuous, tapered hull from cross-sections. The upper lip, planked
  // interior, stripe and seats use vertex colours in a single mesh per boat.
  const hullMat = new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.48});
  function rowboat(x,z,paint,phase) {
    const pos=[], tint=[], col=new THREE.Color();
    const panel = (a,b,c,d,ink) => {
      col.setHex(ink);
      for(const p of [a,b,c,c,b,d]) {pos.push(...p);tint.push(col.r,col.g,col.b);}
    };
    const section=(i,side)=>{
      const t=i/16, w=.014+.714*(1-Math.pow(Math.abs(t*2-1),2.15)), y=.46+.16*Math.pow(t*2-1,2);
      const at=(scale,h)=>[side*scale*w,h,3.85*t-1.925];
      return [at(0,-.22),at(.68,-.07),at(.97,y-.115),at(1,y-.055),at(1.015,y),at(.89,y),at(.61,.105),at(0,.105)];
    };
    for(const side of [-1,1]) for(let i=0;i<16;i++){
      const a=section(i,side), b=section(i+1,side);
      [0x483a2d,paint,0xffefd0,paint,0xb98043,0xe1d5b7,i%2?0x98683c:0xad7845].forEach((ink,k)=>panel(a[k],b[k],a[k+1],b[k+1],ink));
    }
    for(const seat of [-.95,0,.94]) {
      const w=seat ? .49 : .635;
      panel([-w,.39,seat-.15],[w,.39,seat-.15],[-w,.39,seat+.15],[w,.39,seat+.15],0xc79258);
      panel([-w,.39,seat+.15],[w,.39,seat+.15],[-w,.33,seat+.15],[w,.33,seat+.15],0x79502e);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
    geo.computeVertexNormals();
    const boat=new THREE.Mesh(geo,hullMat);
    boat.position.set(x,LAKE.level,z);
    boat.castShadow=boat.receiveShadow=true;
    boat.userData.moving = true;
    scene.add(boat);
    MOVERS.push(()=>{
      boat.position.y=LAKE.level+.026*Math.sin(simT*1.73+phase);
      boat.rotation.z=.037*Math.sin(simT*2.24+phase);
      boat.rotation.x=.022*Math.cos(simT*1.6+phase);
    });
  }
  rowboat(jx+2.6,shore-6,0xbe4935,0);
  rowboat(jx-2.7,shore-11,0x276287,1.8);
  for (let i = 0; i < 12; i++) { const a = i * .5236, q = .19 + .06 * r(), X = x - 9 + Math.cos(a) * .85, Z = z + 4 + Math.sin(a) * .85; lathe('stone', KIT.spun({ ...ORIGIN, o: [X, terrainH(X, Z) - .05, Z] }, 'b', r() * 6), [[q * .9, 0], [q, q * .7], [q * .65, q * 1.25], [0, q * 1.35]], 7, '#8a857b', { by: vary(.2) }); }
  for (const [a, b] of [[-2.4, 0], [2.2, .8]]) { const y = terrainH(x - 9 + a, z + 4) + .2; rod('boards', [x - 9 + a, y, z + 3 + b], [x - 9 + a, y, z + 5.1 + b], .22, .20, 10, '#7b6349', { caps: true }); }
}
// The hangar: ribbed steel over a concrete foot, sliding doors toward the apron.
const hangar = building({ x: -138, z: 22, w: 34, d: 24, h: 10, name: 'the hangar' });
{
  const { faces, core, wall, sheet, box, rod, vary, at, gravelStrip } = KIT; KIT.zone = 'field';
  const T = faces({ x: -138, z: 22, y: hangar.floor, w: 34, d: 24, h: 10 }), STEEL = '#a8aca6', DARK = '#4b5155', F = T.right; core(T.H, 34, 24, 9.8);
  for (const f of T.sides) {
    const glass = f.side === 'right' ? [] : Array.from({ length: Math.round(f.len / 4.8) }, (_, i, a) => ({ u: ((i + .5) / Math.round(f.len / 4.8) - .5) * f.len, y: 7.3, w: 2.6, h: 1 }));
    sheet('trim', f, -f.len / 2 - .05, f.len / 2 + .05, -.6, .55, .05, '#8d8a82'); box('trim', f, 0, .56, .03, f.len + .1, .03, .05, '#77746d', { skip: 'C' });
    wall('ribbed', f, -f.len / 2, f.len / 2, .55, 9.7, glass, 0, STEEL, { step: 2.4 }); for (const q of glass) { KIT.reveal('trim', f, q, 0, .1, DARK); KIT.glassOn(f, q.u, q.y + .5, q.w, q.h, -.08, 3); for (const v of [-.65, 0, .65]) box('metal', f, q.u + v, q.y + .5, -.04, .05, 1, .06, '#6b7276', { skip: 'C' }); box('metal', f, q.u, q.y - .03, .05, q.w + .2, .05, .12, '#7b8184', { skip: 'C' }); }
    box('metal', f, 0, 9.86, .06, f.len + .24, .44, .12, DARK, { skip: 'C' }); for (const s of [-1, 1]) box('metal', f, s * (f.len / 2 - .08), 5, .03, .26, 9.5, .09, '#878d8c', { skip: 'C' });
    for (const t of f === F ? [-.985, .985] : [-.96, 0, .96]) { rod('metal', at(f, t * f.len / 2, .2, .16), at(f, t * f.len / 2, 9.6, .16), .07, .07, 8, '#70777a'); for (const y of [1.5, 4.5, 7.5]) box('metal', f, t * f.len / 2, y, .1, .22, .04, .16, '#5d6467'); }
  }
  sheet('ribbed', { ...T.H, b: T.H.c.map(v => -v), c: T.H.b, o: [-138, hangar.top, 22] }, -17, 17, -12, 12, 0, '#9a9d9a');
  // Six leaves on two rails. Their middle rail, window strip and dents make the size readable.
  for (let i = 0; i < 6; i++) { const u = 8.4 - i * 3.35, w = .20 + (i % 2) * .10; box('ribbed', F, u, 3.62, w, 3.32, 7.16, .08, i % 2 ? '#5f7480' : '#677d8a', { by: vary(.05) }); for (const s of [-1, 1]) box('metal', F, u + s * 1.61, 3.62, w + .05, .09, 7.16, .05, '#4d5e68', { skip: 'C' }); for (const v of [.12, 3.2, 7.12]) box('metal', F, u, v, w + .05, 3.3, .14, .05, '#4d5e68', { skip: 'C' }); KIT.glassOn(F, u, 5.95, 2.5, .8, w + .062, 3); for (const s of [-1.25, -.42, .42, 1.25]) box('metal', F, u + s, 5.95, w + .07, .06, .9, .05, '#4d5e68', { skip: 'C' }); for (const s of [-1, 1]) box('metal', F, u, 5.95 + s * .43, w + .07, 2.6, .07, .05, '#4d5e68', { skip: 'C' }); box('metal', F, u + 1.35, 1.25, w + .08, .06, .42, .07, '#23282b'); }
  for (const w of [.16, .28]) { box('metal', F, 0, 7.42, w + .02, 21.6, .18, .10, '#3a4145'); box('metal', F, 0, .05, w, 21, .05, .05, '#3a4145'); } box('metal', F, 0, 7.62, .28, 21.8, .06, .62, DARK); // rails under a weather hood
  for (const u of [-10.8, 10.8]) { box('trim', F, u, .5, .7, .18, 1.0, .18, '#c79a2a'); box('trim', F, u, .62, .7, .185, .22, .185, '#1f1f1e'); } for (const u of [-6.7, 0, 6.7]) { box('metal', F, u, 8.42, .22, .10, .10, .4, DARK); box('lamp', F, u, 8.32, .46, .42, .10, .22, null); box('metal', F, u, 8.40, .46, .48, .07, .28, DARK); }
  { const f = T.back; box('metal', f, -11.6, 1.25, .06, 1.1, 2.2, .06, '#56666f'); box('metal', f, -11.6, 2.42, .30, 1.5, .05, .6, DARK); } gravelStrip(-138, 22, 17, 12, .9);
}
/* The eight houses along the road. No two are alike, but they share one valley's habits: a stone foot, lime plaster below or
   weathered logs all the way down, deep eaves, geraniums, firewood against a dry wall. Openings are placed from -1 to 1
   along each wall, seen from outside. */
{
  const { house, vine, bench, pot, firewood, flowerBed, chimney, lantern, splitRail, gravelStrip, box, rod, geraniums, moved, stones, dormer } = KIT;
  const RED = { flowers: 1 }, glazed = { sill: null }, tall = (t, w = .96) => [t, w, 2.06, .10, { style: glazed }], DOOR = o => [0, 1.06, 2.12, 0, { door: { ...o } }];
  const windows = (a, b, c, d) => ({ front: a, back: b, left: c, right: d }), pair = t => [[t - .10, .74], [t + .10, .74]];
  const plans = [
    w => ({ // 1 the old farm: logs from the foot up, silver shingles, one long gallery on carved posts
      plinth: .55, storeys: [
        { to: 2.9, floor: .05, k: 'planks', hex: '#6e4d36', logs: true, style: { wood: '#9a7350', frame: '#7d5a3d', sill: null }, ...windows([[-.80, .72, .86], [-.52, .72, .86], [-.27, .72, .86], DOOR({ leaf: '#54351f', steps: 2 }), [.38, .72, .86], [.62, .72, .86], [.84, .72, .86]], [[-.6, .72, .86], [.1, .72, .86], [.6, .72, .86]], [[-.55, .72, .86], [.1, .72, .86], [.6, .72, .86]], [[-.5, .72, .86], [.5, .72, .86]]) },
        { to: 5.8, k: 'planks', hex: '#5e3d29', logs: true, style: { wood: '#94704e', frame: '#6d4a31', sill: null }, ...windows([[-.74, .72, .86, .98], [-.44, .72, .86, .98], tall(0, .9), [.44, .72, .86, .98], [.74, .72, .86, .98]], [[-.5, .72, .86], [.5, .72, .86]], [[-.4, .72, .86], [.4, .72, .86]], [[-.4, .72, .86], [.4, .72, .86]]) }],
      gable: { k: 'boards', hex: '#8f6d4c', front: [[0, .8, 1.5, .25]], back: [[0, .5, .6, 1]] },
      balconies: [{ u0: -w / 2 - .5, u1: w / 2 + .5, y: 2.92, dep: 1.2, wood: '#8c7157', posts: [-w * .53, -w * .31, w * .31, w * .53] }, { u0: -w * .27, u1: w * .27, y: 5.95, dep: .85, wood: '#97785a', ends: [true, true] }],
      cover: { skin: 'slate', hex: '#79726a', wood: '#735439', under: '#64482f', gutter: null, guard: true }
    }), w => ({ // 2 plastered to the eaves, grey painted stonework, dark gable
      storeys: [
        { to: 2.95, k: 'plaster', hex: '#f0e6d6', quoins: '#a9a294', style: { paint: true, wood: '#6b4a30' }, ...windows([[-.74], [-.42], DOOR({ leaf: '#4e3322', frame: '#9b978e' }), [.42], [.74]], [[-.5], [.5]], [[-.55], [.05], [.6]], [[-.5], [.5]]) },
        { to: 5.8, k: 'plaster', hex: '#f0e6d6', quoins: '#a9a294', style: { paint: true, wood: '#6b4a30' }, ...windows([[-.74], [-.42], [0], [.42], [.74]], [[-.5], [.5]], [[-.5], [.5]], [[-.5], [.5]]) }],
      gable: { k: 'boards', hex: '#4a382b', front: [[0, .8, 1.5, .3]], back: [[-.2, .6, .7, .8], [.2, .6, .7, .8]] },
      balconies: [{ u0: -w * .24, u1: w * .24, y: 6.02, dep: .85, wood: '#6b4b33' }],
      cover: { skin: 'slate', hex: '#59534c', wood: '#4d382a', under: '#4a382b', gutter: '#4a413b' }
    }), w => ({ // 3 red-brown stain, galleries on two floors heavy with flowers
      storeys: [
        { to: 2.9, k: 'plaster', hex: '#f3ead9', style: { wood: '#6d3a24', frame: '#5c2f1d', sill: null }, ...windows([[-.80], [-.52], [-.27], DOOR({ leaf: '#7a4626', frame: '#5c2f1d' }), [.46], [.76]], [[-.6], [0], [.6]], [[-.55], [.1], [.6]], [[-.6], [-.1], [.5]]) },
        { to: 5.8, k: 'planks', hex: '#71402a', style: { wood: '#7c4a30', frame: '#5e3220', sill: null }, ...windows([[-.76], tall(-.40), [-.05], tall(.36), [.74]], [[-.5], [.5]], [[-.45], [.45]], [tall(-.5), [.4]]) }],
      gable: { k: 'boards', hex: '#6a3a26', front: [[0, 1, 1.75, .2]], back: [[0, .8, .9, .7]] },
      balconies: [{ u0: -w / 2 - .1, u1: w / 2 + 1.1, y: 2.92, wood: '#74442c', posts: [-w * .48, -w * .34, w * .34, w * .48], ends: [true, false], ...RED }, { side: 'left', u0: -4.8, u1: .6, y: 2.92, wood: '#74442c', ends: [false, true], ...RED }, { u0: -w * .30, u1: w * .30, y: 5.95, dep: .9, wood: '#74442c', ...RED }],
      cover: { skin: 'tiles', hex: '#6d4c40', wood: '#5e3423', under: '#6b3f2a', gutter: '#6a4a38' }
    }), w => ({ // 4 warm larch logs, green shutters, flower boxes instead of a balcony
      plinth: .95, plinthInk: '#cfc9bd', storeys: [
        { to: 2.9, floor: .15, k: 'planks', hex: '#8d5531', logs: true, style: { wood: '#c39a62', frame: '#9a6238', shutters: '#3f7360', ajar: .12, sill: null }, ...windows([[-.77, .84], [-.36, .84], DOOR({ leaf: '#7d4b28', steps: 3 }), [.36, .84], [.77, .84]], [[-.5], [.5]], [[-.55], [.05], [.6]], [[-.5], [.5]]) },
        { to: 5.8, k: 'planks', hex: '#80492a', logs: true, style: { wood: '#c39a62', frame: '#8f5832', shutters: '#3f7360', ajar: .12, sill: null }, ...windows([[-.64, .84], [-.22, .84], [.22, .84], [.64, .84]], [[-.5], [.5]], [[-.5], [.5]], [[-.5], [.5]]) }],
      gable: { k: 'planks', hex: '#77432a', style: { wood: '#c39a62' }, front: [[-.13, .62, .8, .75], [.13, .62, .8, .75]], back: [[0, .7, .8, .8]] },
      cover: { skin: 'tiles', hex: '#8a5843', wood: '#7a4629', under: '#8a5230', gutter: '#7a4a35' }
    }), w => ({ // 5 the one everybody photographs: white, green shutters, a band of geraniums
      storeys: [
        { to: 2.9, k: 'plaster', hex: '#f5ebda', style: { wood: '#80552f', shutters: '#3d5a47' }, ...windows([[-.76], [-.40], DOOR({ leaf: '#6b4426' }), [.40], [.76]], [[-.6], [0], [.6]], [[-.6], [0], [.6]], [[-.5], [.5]]) },
        { to: 5.8, k: 'planks', hex: '#7d5233', style: { wood: '#a87a4c', frame: '#704628', sill: null }, ...windows([[-.74], tall(-.36), [0], tall(.36), [.74]], [[-.5], [.5]], [[-.5], [.5]], [[-.5], [.5]]) }],
      gable: { k: 'boards', hex: '#8a6240', front: [[0, .84, .95, .85]], back: [[0, .84, .95, .85]] },
      balconies: [{ u0: -w * .47, u1: w * .47, y: 2.92, wood: '#80593a', ...RED }],
      cover: { skin: 'tiles', hex: '#7a5241', wood: '#6f4c30', under: '#7a5636' }
    }), w => ({ // 6 cream and silver: larch gone grey, shingles held down with stones
      storeys: [
        { to: 2.9, k: 'plaster', hex: '#e8dcc3', style: { wood: '#5d4633' }, ...windows([[-.74], [-.42], [0, 1.24, 2.3, 0, { arch: true, door: { leaf: '#5f4833', light: false } }], [.44], [.76]], [[-.5], [.5]], [[-.5], [.1], [.6]], [[-.5], [.5]]) },
        { to: 5.8, k: 'planks', hex: '#8b7d6d', style: { wood: '#7b6551', frame: '#786857', sill: null }, ...windows([[-.70], tall(-.26), tall(.26), [.70]], [[-.5], [.5]], [[-.5], [.5]], [[-.5], [.5]]) }],
      gable: { k: 'boards', hex: '#9a8b79', front: [[0, .9, 1.65, .22]], back: [[0, .7, .8, .8]] },
      balconies: [{ u0: -w * .47, u1: w * .47, y: 2.92, wood: '#95846f', flowers: 2 }, { u0: -w * .22, u1: w * .22, y: 5.95, dep: .85, wood: '#95846f', flowers: 2 }],
      cover: { skin: 'slate', hex: '#837c72', wood: '#7e6d5a', under: '#75624e', gutter: '#6e675e' }
    }), w => ({ // 7 built ten years ago: smooth render, honey larch, dark tiles, solar panels
      storeys: [
        { to: 2.9, k: 'plaster', hex: '#ebe3d6', style: { wood: '#c8a070' }, ...windows([[-.68, 1.5, 1.3, .8], [-.30, .8, 1.3, .8], DOOR({ leaf: '#8a5c34', frame: '#a9793f' }), [.52, 2.2, 2.06, .08, { style: glazed }]], [[-.6, 1.2], [.1], [.6, 1.2]], [[-.5, 1.2], [.5, 1.2]], [[-.5, 1.2], [.5, 1.2]]) },
        { to: 5.8, k: 'plaster', hex: '#ebe3d6', style: { wood: '#c8a070' }, ...windows([[-.66, 1.2], tall(-.22, 1.5), tall(.22, 1.5), [.66, 1.2]], [[-.5, 1.2], [.5, 1.2]], [[-.5, 1.2], [.5, 1.2]], [[-.5, 1.2], [.5, 1.2]]) }],
      gable: { k: 'boards', hex: '#a87a4a', style: { wood: '#c8a070' }, front: [[-.12, .9, 1.4, .4], [.12, .9, 1.4, .4]], back: [[0, 1.2, 1.1, .7]] },
      balconies: [{ u0: -w * .48, u1: w * .48, y: 2.92, dep: 1.25, wood: '#ab7c4c', holes: false, flowers: 1 }],
      cover: { skin: 'tiles', hex: '#5b5650', wood: '#9a7046', under: '#ad8050', gutter: '#4c4a48', guard: false }
    }), w => ({ // 8 oxblood shutters, a pear trained up the wall, old orange tiles
      storeys: [
        { to: 2.9, k: 'plaster', hex: '#eee1cb', style: { wood: '#77502f', shutters: '#6d3027', ajar: .10 }, ...windows([[-.72], [-.36], DOOR({ leaf: '#5d3b22' }), [.38], [.74]], [[-.5], [.5]], [[-.55], [.05], [.6]], [[-.5], [.5]]) },
        { to: 5.8, k: 'planks', hex: '#75492d', style: { wood: '#93683f', frame: '#663f26', shutters: '#6d3027', sill: null, ajar: .1 }, ...windows([[-.66], tall(0), [.66]], [[-.5], [.5]], [[-.5], [.5]], [[-.5], [.5]]) }],
      gable: { k: 'boards', hex: '#7f5a3a', front: [[0, .9, 1.55, .25]], back: [[0, .7, .8, .8]] },
      balconies: [{ u0: -w * .45, u1: w * .20, y: 2.92, wood: '#7d5535', ...RED }],
      cover: { skin: 'tiles', hex: '#955f47', wood: '#68462c', under: '#74502f', gutter: '#6b5241' }
    })];
  rnd = mulberry32(-332358951); // houses
  let n = 0;
  for (let i = 0; i < 9; i++) {
    const x = -150 + i * 34 + (rnd() - .5) * 6; if (Math.abs(x + 63) < 14) continue;
    const z = 86 + (rnd() - .5) * 6, w = 10 + rnd() * 3, d = 9.6; rnd(); rnd(); const h = 5.8;
    KIT.zone = i < 4 ? 'west' : i < 7 ? 'middle' : 'east';
    const { top, floor } = building({ x, z, w, d, h, land: false, name: 'a house' });
    const rise = 3.6 + rnd() * .7, front = z - d / 2; gableShadow(x, top, z, w, d, rise, 1.25);
    addBox(x, top + rise / 2, z, w / 2 - 1.5, rise / 2, d / 2 + .3, 'a house roof');
    const drive = x + w / 2 + 2.2, B = house({ x, z, y: floor, w, d, h, rise, ...plans[n](w) }), F = B.front, half = w / 2;
    townPath([[x, roadZ(x) + 6.4], [x, front]], 1.45, pathMat, 1.45, .055);
    townPath([[drive, roadZ(drive) + 4.5], [drive, z + 1]], 3.4, pathMat, 3.4, .048);
    gravelStrip(x, z, half, d / 2, n === 1 || n === 6 ? 1.2 : .95);
    { const s = [1, -1, 1, -1, 1, 1, -1, 1][n], cz = d * [.18, .1, -.05, .2, .18, .12, .2, .05][n], cx = s * w * .22; if (n !== 6) chimney(B.H, cx, h + rise * (1 - .44) - .1, cz, { tall: 1.95 + .3 * (n % 2), hex: ['#8f877a', '#e4ddd0', '#ded6c8', '#d8cfc0', '#e8e1d4', '#c9bfac', '', '#d9cbb4'][n], k: n === 0 ? 'stone' : 'plaster' }); }
    lantern(F, .82, 2.02, plans[n] && (n === 0 || n === 3) ? .05 : 0);
    // What people leave against a wall.
    [() => { firewood(F, -half + .3, -1.6, 1.15, .1); bench(F, 1.9, .55, 1.6, '#8b7359'); vine(F, half - .5, .3, 3.4, 1.1, .1); pot(F, 1.0, .5); },
      () => { bench(F, -2.35, .5, 1.9); pot(F, 1.05, .5, .22, 3); pot(F, -1.05, .5, .22, 3); flowerBed(F, 1.7, half - .4, .5, .6); firewood(B.left, -4.2, -1.4, 1.3, .1); },
      () => { pot(F, -1.1, .55, .2); pot(F, 1.1, .55, .2); bench(F, 2.6, .55, 1.6); flowerBed(F, -half + .3, -1.6, .45, .5); },
      () => { for (const t of [-.77, -.36, .36, .77]) geraniums(moved(F, t * half, 0, .05), -.46, .46, 1.02, .12, 1); for (const t of [-.64, -.22, .22, .64]) geraniums(moved(F, t * half, 0, .05), -.46, .46, 3.76, .12, 1); for (const [u, q] of [[1.6, 0], [2.3, 6], [-1.5, 7]]) pot(F, u, .5, .2, q); firewood(B.right, -3.6, -.6, 1.5, .1); },
      () => { bench(F, 2.4, .52, 1.8); pot(F, -1.05, .5); pot(F, 1.05, .5); pot(F, 3.8, .5, .16, 6); flowerBed(F, -half + .3, -1.7, .45, .6); firewood(B.left, .4, 4.2, 1.35, .1); },
      () => { bench(F, -2.5, .52, 1.8, '#968772'); firewood(F, 1.5, half - .4, .72, .08); pot(F, 1.15, .5, .2, 3); flowerBed(B.right, -4, 3, .5, .5); vine(B.left, 1.2, .3, 3, 1.3); },
      () => { for (const u of [-1.05, 1.05]) pot(F, u, .5, .24, 5, '#55565a'); flowerBed(F, -half + .3, -1.8, .55, .5, [5, 7, 7, 7]); const S = B.slopes[1]; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { box('metal', S, -3.2 + i * 1.06, S.L * .40 + j * 1.72, .09, 1.02, 1.68, .035, '#0d1420'); box('metal', S, -3.2 + i * 1.06, S.L * .40 + j * 1.72, .111, .012, 1.66, .004, '#8d9296', { skip: 'C' }); } rod('metal', KIT.at(B.H, -2.4, h + 1.6, 1.8), KIT.at(B.H, -2.4, h + 4.4, 1.8), .11, .11, 10, '#8c8f90'); rod('metal', KIT.at(B.H, -2.4, h + 4.5, 1.8), KIT.at(B.H, -2.4, h + 4.62, 1.8), .20, .06, 10, '#7c7f80', { caps: true }); },
      () => { vine(F, half - 1.35, .35, 5.2, 1.15); bench(F, -2.35, .52, 1.6); pot(F, 1.1, .5, .2, 3); pot(F, -1.1, .5, .2, 0); flowerBed(F, -half + .3, -3.4, .45, .6); firewood(B.right, -4, -.8, 1.2, .1); }][n]();
    if (n === 5) stones(B.slopes); if (n === 6) dormer(B, -1, -.6, { wide: 2.8, tall: 1.4, hex: '#a87a4a', cover: '#5b5650', wood: '#9a7046' }); if (n === 3) dormer(B, 1, .4, { hex: '#7f4c2e', k: 'planks', cover: '#8a5843', wood: '#b98d58' });
    // A split-rail fence keeps the cows out of the garden: along the front, and back past one side of the house.
    const west = x - half - 3, line = front - 5.4, tall = n % 3 ? 1.08 : .95; splitRail([[west, z + 3 + n % 3 * 2], [west, line], [x - 1.2, line]], { tall }); splitRail([[x + 1.2, line], [drive - 2.1, line]], { tall });
    n++;
  }
}
KIT.finish();

{
  const pavement = new THREE.BufferGeometry();
  pavement.setAttribute('position', new THREE.Float32BufferAttribute(paving.positions, 3));
  pavement.setAttribute('uv', new THREE.Float32BufferAttribute(paving.uvs, 2));
  pavement.setIndex(paving.indices);
  pavement.computeVertexNormals();
  const paths = new THREE.Mesh(pavement, pathMat);
  paths.receiveShadow = true;
  scene.add(paths);
  const details = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ roughness: .76 }), townParts.length);
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  townParts.forEach(({ x, y, z, w, h, d, color }, i) => {
    details.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z));
    details.setColorAt(i, tint.setHex(color));
  });
  details.castShadow = details.receiveShadow = true;
  scene.add(details);
  townParts.length = 0;
}

/* ---------- water tower (orbit target: riser pipe, steel catwalk, ladder, aviation beacon) ---------- */
const TOWER = { x: 62, z: -64 };
CASTERS.valley.push({ x: TOWER.x, z: TOWER.z, hw: 4, hd: 4, y0: 13, h: 21 }, { x: TOWER.x, z: TOWER.z, hw: .6, hd: .6, h: 14 }, { x: -20.4, z: -214, hw: 2.3, hd: 2.3, h: 14, foot: true });
{
  const base = terrainH(TOWER.x, TOWER.z);
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d969d, roughness: 0.42, metalness: 0.72 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x4b535b, roughness: 0.52, metalness: 0.75 });
  const tankTex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#c9d4da'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(80,90,100,.18)'; g.fillRect(i * w / 16, 0, 2, h); } g.fillStyle = 'rgba(70,80,90,.25)'; g.fillRect(0, h * .48, w, 3); g.fillStyle = '#2f5d7e'; g.font = '800 34px Manrope, sans-serif'; g.textAlign = 'center'; for (const u of [.25, .75]) { g.fillText('ALPINE', w * u, h * .40, w * .4); g.font = '700 25px Manrope, sans-serif'; g.fillText('FLYING FIELD', w * u, h * .74, w * .42); g.font = '800 34px Manrope, sans-serif'; } });
  const tankM = new THREE.MeshStandardMaterial({ map: tankTex, roughness: 0.48, metalness: 0.42 });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, 6.2, 40), tankM); tank.position.set(TOWER.x, base + 17, TOWER.z);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.6, 40), steel); roof.position.set(TOWER.x, base + 21.4, TOWER.z);
  const bot = new THREE.Mesh(new THREE.SphereGeometry(4.3, 40, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), steel); bot.position.set(TOWER.x, base + 13.9, TOWER.z); bot.scale.y = 0.45;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), steel); ball.position.set(TOWER.x, base + 22.9, TOWER.z);
  // central vertical riser pipe
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 14.2, 16), steel); riser.position.set(TOWER.x, base + 7.1, TOWER.z);
  for (const o of [tank, roof, bot, ball, riser]) { o.castShadow = o.receiveShadow = true; scene.add(o); }
  // circular steel catwalk + handrail + stanchions
  const walk = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.1, 0.14, 36, 1, false), darkSteel);
  walk.position.set(TOWER.x, base + 13.85, TOWER.z); walk.castShadow = walk.receiveShadow = true; scene.add(walk);
  for (const ry of [14.4, 14.9]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(5.05, 0.045, 6, 36), darkSteel);
    rail.rotation.x = Math.PI / 2; rail.position.set(TOWER.x, base + ry, TOWER.z); scene.add(rail);
  }
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6), darkSteel);
    post.position.set(TOWER.x + Math.cos(a) * 5.05, base + 14.4, TOWER.z + Math.sin(a) * 5.05); scene.add(post);
  }
  // access ladder along central riser up to catwalk
  for (const sx of [-0.22, 0.22]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 13.9, 6), darkSteel);
    st.position.set(TOWER.x + sx, base + 6.95, TOWER.z + 0.85); scene.add(st);
  }
  for (let y = 0.6; y < 13.8; y += 0.55) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), darkSteel);
    rung.rotation.z = Math.PI / 2; rung.position.set(TOWER.x, base + y, TOWER.z + 0.85); scene.add(rung);
  }
  addAviationBeacon(TOWER.x, base + 23.0, TOWER.z, 0.55);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const a = new V3(TOWER.x + sx * 3.4, base, TOWER.z + sz * 3.4), b = new V3(TOWER.x + sx * 2.6, base + 14, TOWER.z + sz * 2.6);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, a.distanceTo(b), 10), steel);
    leg.position.copy(a).add(b).multiplyScalar(.5); leg.lookAt(b); leg.rotateX(Math.PI / 2); leg.castShadow = true; scene.add(leg);
    addCyl(TOWER.x + sx * 3.0, TOWER.z + sz * 3.0, 0.45, base - 1, base + 14, 'a water-tower leg');
  }
  for (const y of [4.5, 9.5]) for (let i = 0; i < 4; i++) { // cross braces
    const r = 3.4 - y / 14 * 0.8, a0 = i * Math.PI / 2 + Math.PI / 4, a1 = a0 + Math.PI / 2;
    const A = new V3(TOWER.x + Math.cos(a0) * r * 1.414, base + y, TOWER.z + Math.sin(a0) * r * 1.414), B = new V3(TOWER.x + Math.cos(a1) * r * 1.414, base + y, TOWER.z + Math.sin(a1) * r * 1.414);
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, A.distanceTo(B), 6), steel); br.position.copy(A).add(B).multiplyScalar(.5); br.lookAt(B); br.rotateX(Math.PI / 2); br.castShadow = true; scene.add(br);
  }
  addCyl(TOWER.x, TOWER.z, 0.85, base - 1, base + 14, 'the water-tower riser');
  addCyl(TOWER.x, TOWER.z, 4.5, base + 12.5, base + 20.3, 'the water tower');
  addCyl(TOWER.x, TOWER.z, 3.4, base + 20.3, base + 23.3, 'the water tower roof');
  TOWER.y = base + 17;
}

/* ---------- power line (thin wires: obstacle sensors can't see them) ---------- */
const PL_X = 104;
{
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b5139, roughness: 0.9 });
  const wireM = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.6, metalness: 0.4 });
  const tops = [];
  for (let z = -420; z <= 420; z += 60) {
    const x = PL_X + Math.sin(z * 0.01) * 3, b = terrainH(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 13, 8), wood); pole.position.set(x, b + 6.5, z); pole.castShadow = true; scene.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 0.18), wood); arm.position.set(x, b + 12.4, z); arm.castShadow = true; scene.add(arm);
    addCyl(x, z, 0.3, b - 1, b + 13, 'an electricity pole');
    tops.push({ x, z, y: b + 12.65 });
  }
  const geos = [];
  for (let i = 0; i < tops.length - 1; i++) for (const off of [-1.8, 0, 1.8]) {
    const A = tops[i], B = tops[i + 1], pts = [];
    for (let k = 0; k <= 14; k++) { const t = k / 14; pts.push(new V3(lerp(A.x, B.x, t) + off, lerp(A.y, B.y, t) - 1.6 * 4 * t * (1 - t), lerp(A.z, B.z, t))); }
    for (let k = 0; k < pts.length - 1; k++) WIRES.push([pts[k], pts[k + 1]]);
    geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.022, 4, false));
  }
  for (const g of geos) scene.add(new THREE.Mesh(g, wireM));
}
const _ab = new V3(), _ap = new V3();
function wireDist(p) {
  if (!WORLD.city && Math.abs(p.x - PL_X) > 6) return 99;
  let d = 99;
  for (const [a, b] of WIRES) {
    if (Math.abs(a.z - p.z) > 6 && Math.abs(b.z - p.z) > 6) continue;
    _ab.subVectors(b, a); _ap.subVectors(p, a); const t = clamp(_ap.dot(_ab) / _ab.lengthSq(), 0, 1);
    d = Math.min(d, _ap.sub(_ab.multiplyScalar(t)).length());
  }
  return d;
}

