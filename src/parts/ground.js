/* ---------- procedural textures ---------- */
function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true, aniso = MAX_ANISO } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}
// Painted textures and the world layout share this generator. Each layout step below restarts it from a fixed
// point, so editing a texture can never move a house, a tree or the collision shape that goes with it.
let rnd = mulberry32(1337);
function speckle(g, w, h, n, cols, size = [1, 3]) {
  for (let i = 0; i < n; i++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; const s = size[0] + rnd() * (size[1] - size[0]); g.fillRect(rnd() * w, rnd() * h, s, s); }
}
function blotches(g, w, h, n, col, rmin, rmax, a) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = rmin + rnd() * (rmax - rmin);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
}
const grassTex = grassDetail.clone();
grassTex.colorSpace = THREE.SRGBColorSpace;
const lotTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#0f0'; // green: painted bays, the tar comes from the shader
  for (let i = 0; i <= 8; i++) { g.fillRect(i * 64 - 2, 0, 4, 150); g.fillRect(i * 64 - 2, h - 150, 4, 150); }
});
const gravelTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#7d7b76'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 9000, ['#8c8a85', '#6c6a66', '#9a9893', '#5d5c58'], [1, 3]);
});

/* =====================================================================
   WORLD — terrain, field, roads, buildings, trees, hazards
   Home pad at the origin; pilot stands 8 m south of it facing north (−Z).
   ===================================================================== */
// Each place owns its obstacles, landable surfaces, wires and moving parts. Switching swaps their contents.
const OBST = [], SURF = [], WIRES = [], MOVERS = [];
const apron = {};
const WORLD = { key: 'valley', city: false, store: {}, groups: {} };
function addBox(cx, cy, cz, hx, hy, hz, name, land) { const o = { k: 0, cx, cy, cz, hx, hy, hz, name, land: !!land, R: Math.hypot(hx, hz) }; OBST.push(o); if (land) SURF.push({ x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz, y: cy + hy }); return o; }
function addCyl(cx, cz, r, y0, y1, name) { const o = { k: 1, cx, cz, r, y0, y1, name, R: r }; OBST.push(o); return o; }
function addSph(cx, cy, cz, r, name) { const o = { k: 2, cx, cy, cz, r, name, R: r }; OBST.push(o); return o; }
function sdfObs(o, x, y, z) {
  if (o.k === 0) {
    const qx = Math.abs(x - o.cx) - o.hx, qy = Math.abs(y - o.cy) - o.hy, qz = Math.abs(z - o.cz) - o.hz;
    if (o.land && qx < 0 && qz < 0 && y > o.cy + o.hy - 0.05) return 99; // resting on a landable roof
    const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
    return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0);
  }
  if (o.k === 1) {
    const dr = Math.hypot(x - o.cx, z - o.cz) - o.r, dy = Math.max(o.y0 - y, y - o.y1);
    const a = Math.max(dr, 0), b = Math.max(dy, 0);
    return Math.sqrt(a * a + b * b) + Math.min(Math.max(dr, dy), 0);
  }
  return Math.hypot(x - o.cx, y - o.cy, z - o.cz) - o.r;
}
let NEAR = [];
function updateNear(x, z, range) { NEAR.length = 0; for (const o of OBST) { const dx = o.cx - x, dz = o.cz - z, R = range + o.R; if (dx * dx + dz * dz < R * R) NEAR.push(o); } }
let sdfHit = null;
function sdfNear(x, y, z) { let d = 1e9; sdfHit = null; for (const o of NEAR) { const s = sdfObs(o, x, y, z); if (s < d) { d = s; sdfHit = o; } } return d; }
function rayDist(ox, oy, oz, dx, dy, dz, max) {
  let t = 0;
  for (let i = 0; i < 50; i++) {
    const d = sdfNear(ox + dx * t, oy + dy * t, oz + dz * t);
    if (d < 0.25) return t;
    t += Math.max(d * 0.9, 0.25);
    if (t > max) return Infinity;
  }
  return Infinity;
}

/* ---------- terrain ---------- */
const LAKE = { x: 205, z: -30, rx: 72, rz: 50, level: -0.45 }, LAKESIDE = { x: 198, z: 36 };
function lakeD(x, z) { const lx = (x - LAKE.x) / LAKE.rx, lz = (z - LAKE.z) / LAKE.rz; return lx * lx + lz * lz + (vnoise(x * 0.036, z * 0.036) - .5) * .56 + (vnoise(x * .09,z * .09)-.5)*.12; }
function terrainH(x, z) {
  if (WORLD.city) return WORLD.height(x, z);
  const r = Math.hypot(x, z);
  let h = (fbm(x * 0.006 + 11.3, z * 0.006 - 7.1, 4) - 0.5) * 2.4 * smoothstep(70, 240, r);
  const m = smoothstep(370, 1120, r);
  if (m > 0) {
    const ridge = 1 - Math.abs(fbm(x*.004,z*.003,5)*2 - 1);
    h += m * (fbm(x*.002+3.7,z*.0016+1.3,5)*84 + ridge*ridge*34 - 22);
  }
  const ld = lakeD(x, z);
  if (ld < 1.5) h = lerp(h, -2.4, smoothstep(1.2, 0.78, ld));
  return h;
}
function groundAt(x, z) { let h = terrainH(x, z); for (const s of SURF) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && s.y > h) h = s.y; return h; }
function inLake(x, z) { return !WORLD.city && lakeD(x, z) < 0.93; }

// Far ground and far trees dissolve into the painted range behind them, on one horizon, also in the phone's live picture.
function mountainAir(sh, from = 700, to = 1500) {
  Object.assign(sh.uniforms, skyUniforms);
  sh.fragmentShader = skyShader + '\n' + sh.fragmentShader.replace('#include <fog_fragment>', `#include <fog_fragment>
    float metres = length(vFogRay);
    if (metres > ${from}.) gl_FragColor.rgb = mix(gl_FragColor.rgb, skyRadiance(vFogRay/metres, 1.5), smoothstep(${from}., ${to}., metres));
  `);
}
const forestAir = sh => mountainAir(sh);
/* Past the last modelled block the city goes on as low houses with gardens, drawn on the ground. Only a drone sees them.
   For a material that has mountainAir (sun direction) and sunOnGround (noise); the streets that carry traffic stay asphalt. */
const suburbs = `
  float suburbRoof(vec2 q, out float pick){ vec2 id = floor(q); pick = fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);
    vec2 size = vec2(.17+.12*fract(pick*31.),.15+.12*fract(pick*47.)), gap = abs(fract(q)-.5-.16*(fract(pick*vec2(61.,83.))-.5))-size; return step(.16,pick)*(1.-smoothstep(-.5,.5,max(gap.x,gap.y)/max(.002,length(fwidth(q))))); }
  vec3 outskirts(vec3 tar, vec2 p){
    float far = smoothstep(0.,14.,max(max(abs(p.x)-176.,-396.-p.y),p.y-108.));
    far *= smoothstep(11.,14.,abs(mod(p.x+46.,92.)-46.))*smoothstep(6.5,9.,min(abs(mod(p.y+88.,88.)-44.),abs(p.y-52.)));
    if (far <= 0.) return tar;
    vec2 grid = vec2(23.,25.), q = p/grid; float a, b, fine = length(fwidth(q));
    float roof = suburbRoof(q,a), shade = suburbRoof((p+sunDir.xz/max(sunDir.y,.3)*6.)/grid,b)*(1.-roof);
    vec3 garden = vec3(.070,.096,.040)*(.35+1.3*texture2D(patchMap,p*.047).g), tiles = mix(vec3(.17,.165,.16),mix(vec3(.27,.135,.088),vec3(.40,.375,.34),step(.62,fract(a*17.))),step(.28,fract(a*5.)))*(.85+.3*step(.5,fract(q.x)));
    float lane = 1.-smoothstep(2.5,3.5,abs(mod(p.x+23.,46.)-23.)); garden = mix(garden,vec3(.13,.13,.125),lane);
    return mix(tar, mix(mix(garden*(1.-.7*shade),tiles,roof),vec3(.128,.122,.090),smoothstep(.35,1.1,fine)), far);
  }`;
let groundMesh;
const terrainUniforms = { uSlopeDetail: { value: 1.0 } };
let terrainMat = null;
// Soft drifting cloud shadows, shared by every ground surface.
const cloudTex = canvasTex(128, 128, (g, w, h) => {
  const im = g.createImageData(w, h), wrap = (x, y) => { // blend four offsets so the tile repeats cleanly
    const u = x / w, v = y / h, n = (a, b) => fbm(a / 26 + 5, b / 26 + 9, 4);
    return lerp(lerp(n(x, y), n(x - w, y), u), lerp(n(x, y - h), n(x - w, y - h), u), v);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = smoothstep(.44, .60, wrap(x, y)) * 255, i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
}, { srgb: false, aniso: 1 });
// Three independent, seamless noises: lush to dry, patchiness and wear. One small texture serves every ground surface.
const patchTex = canvasTex(64, 64, (g, w, h) => {
  const im = g.createImageData(w, h);
  for (let c = 0; c < 3; c++) {
    const n = (a, b) => fbm(a / 9 + 31 * c + 7, b / 9 + 17 * c + 3, 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / h; im.data[(y * w + x) * 4 + c] = 255 * smoothstep(.18, .72, lerp(lerp(n(x, y), n(x - w, y), u), lerp(n(x, y - h), n(x - w, y - h), u), v)); }
  }
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
  g.putImageData(im, 0, 0);
}, { srgb: false, aniso: 1 });
/* Sunlight on the ground. Each world has a painted map, seen from above, of the shadows its trees and buildings throw.
   It takes over where the live shadow map around the aircraft ends, and clouds drift across everything.
   area: centre x, z and size in metres. The pictures are drawn in nature.js and city.js. */
const SHADE = { valley: { map: { value: null }, area: { value: new V3(0, 0, 880) } }, city: { map: { value: null }, area: { value: new V3(0, -145, 540) } } };
const CASTERS = { valley: [], city: [] }; // { x, z, hw, hd, h, y0, foot }: every building as boxes from y0 to h, filled as they are built; foot: it stands on the ground
function paintCasters(g, w, list, { x, y, z }) {
  const px = w / z, reach = Math.max(SUN_DIR.y, .24); g.setTransform(px, 0, 0, px, w / 2 - x * px, w / 2 - y * px); g.fillStyle = '#000';
  for (const c of list) {
    const low = (c.y0 || 0) / reach, k = c.h / reach - low, sx = -SUN_DIR.x * k, sz = -SUN_DIR.z * k, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c.x + a * c.hw - SUN_DIR.x * low, c.z + b * c.hd - SUN_DIR.z * low]);
    if (P.every(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) > z / 2)) continue;
    if (!c.y0) { g.beginPath(); P.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.fill(); }
    P.forEach(([a, b], i) => { const [e, f] = P[(i + 1) % 4]; g.beginPath(); g.moveTo(a, b); g.lineTo(e, f); g.lineTo(e + sx, f + sz); g.lineTo(a + sx, b + sz); g.fill(); });
    g.beginPath(); P.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a + sx, b + sz)); g.fill();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
/* Where a wall meets the ground less sky gets in. One skirt around every footprint, dark at the wall and gone after a metre. */
function contactSkirts(list, height, lift) {
  const pos = [], ink = [], index = [], reach = [0, .32, 1.15], dark = [.62, .30, 0];
  for (const c of list) {
    if (!c.foot) continue;
    const at = pos.length / 3, turns = [[-1, -1], [1, -1], [1, 1], [-1, 1]], ring = [];
    turns.forEach(([a, b], i) => { // along each wall every few metres, so the skirt follows sloping ground
      const [e, f] = turns[(i + 1) % 4], long = i % 2 ? c.hd : c.hw, n = Math.max(1, Math.ceil(long / 2));
      for (let k = 0; k < n; k++) { const t = k / n, nx = lerp(a, e, t), nz = lerp(b, f, t); ring.push([nx, nz, k ? (i % 2 ? Math.sign(nx) : 0) : a, k ? (i % 2 ? 0 : Math.sign(nz)) : b]); }
    });
    ring.forEach(([nx, nz, ox, oz]) => reach.forEach((r, j) => { const x = c.x + nx * c.hw + ox * r, z = c.z + nz * c.hd + oz * r; pos.push(x, height(x, z) + lift, z); ink.push(0, 0, 0, dark[j]); }));
    for (let i = 0; i < ring.length; i++) for (let j = 0; j < 2; j++) { const a = at + i * 3 + j, b = at + (i + 1) % ring.length * 3 + j; index.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const geo = new THREE.BufferGeometry().setIndex(index); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(ink, 4));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  mesh.renderOrder = 1; return mesh;
}
function sunOnGround(sh, shade = SHADE.valley) {
  Object.assign(sh.uniforms, { cloudMap: { value: cloudTex }, patchMap: { value: patchTex }, uCloud: DAY.cloud, uDrift: skyUniforms.uTime, uShade: DAY.shade, shadeMap: shade.map, uShadeArea: shade.area });
  sh.vertexShader = 'varying vec3 vTerrW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vTerrW = (instanceMatrix*vec4(position,1.)).xyz;
    #else
      vTerrW = position;
    #endif`);
  sh.fragmentShader = `#define SUN_MASK
    varying vec3 vTerrW; uniform sampler2D cloudMap, patchMap, shadeMap; uniform vec3 uShadeArea; uniform float uCloud, uShade, uDrift;
    float sunMask = 1., sunCloud = 1.;
    void sunHere() {
      vec2 q = (vTerrW.xz-uShadeArea.xy)/uShadeArea.z, rim = abs(q);
      sunMask = 1. - .94*uShade*texture2D(shadeMap,vec2(.5+q.x,.5-q.y)).a*(1.-smoothstep(.44,.495,max(rim.x,rim.y)));
      sunCloud = 1. - uCloud*texture2D(cloudMap, vTerrW.xz/430. + uDrift*vec2(.0052,.0018)).r;
    }\n` + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n sunHere();');
}
// Materials that change the engine's shader text differently must say so, or they would share one program.
const variant = (mat, key, edit) => { mat.onBeforeCompile = edit; mat.customProgramCacheKey = () => key; return mat; };
/* Grass, the same everywhere: one photograph at blade scale near the camera and larger further out, so no tile ever shows,
   coloured by the noises above. Low sun shines through the blades when you look toward it. */
const grassShader = `
  vec3 grassAt(vec2 p, float eye) {
    const mat2 turnA = mat2(.6,.8,-.8,.6)*.45; vec2 px = dFdx(p), py = dFdy(p);
    vec3 wide = texture2D(grassMap, mat2(.8,-.6,.6,.8)*p*.17).rgb, near = wide; float tuft = .5;
    if (eye < 45.) { near = textureGrad(grassMap, turnA*p, turnA*px, turnA*py).rgb; tuft = textureLod(patchMap, mat2(.6,-.8,.8,.6)*p*.41, max(0.,log2(eye*.05))).b; }
    vec3 a = texture2D(patchMap, p*.0113).rgb, b = texture2D(patchMap, mat2(.8,.6,-.6,.8)*p*.083+.37).rgb;
    float dry = clamp(.62*a.r+.38*b.r+.10,0.,1.), clump = b.g*.6+a.g*.4;
    vec3 turf = mix(near, wide, .20+.55*smoothstep(3.,16.,eye)+.25*smoothstep(25.,44.,eye));
    turf = mix(turf, vec3(.112,.142,.044), .40*smoothstep(30.,180.,eye));
    turf *= mix(vec3(.72,.90,.80), vec3(1.32,1.10,1.02), dry) * (.55+.40*clump+.36*mix(tuft,.5,smoothstep(14.,44.,eye)));
    float through = max(dot(vFogRay, air[0].xyz)/eye, 0.);
    return turf * mix(vec3(1.), vec3(1.34,1.32,1.10), through*through*through);
  }`;
function grassInto(sh) { // after the engine's fog text, whose sight line it uses
  sh.uniforms.grassMap = { value: grassTex }; sh.fragmentShader = sh.fragmentShader.replace('void main() {', () => `uniform sampler2D grassMap;${grassShader}\nvoid main() {`);
}
// Upright blades catch far more of a low sun than flat ground would.
const bladesUp = ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + .30*directionalLights[0].direction);'];
function meadowTint(x, z) { // slow changes of colour across the valley, shared by the meadow and the mown field
  const n1 = fbm(x * 0.012, z * 0.012, 3), n2 = fbm(x * 0.003 + 40, z * 0.003, 3), lush = smoothstep(0.24, 0.68, n1 * 0.66 + n2 * 0.34);
  return [lerp(.86, 1.12, lush) * lerp(.95, 1.09, n2), lerp(.90, 1.05, lush), lerp(.95, .90, lush) * lerp(1.05, .88, n2)];
}
{ // warped high-density terrain: concentrates ~3 m vertex detail near flying field & lake while spanning 4600 m vista
  const SIZE = 4600, HALF = SIZE / 2, SEG = 256;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  const warp = u => Math.sign(u) * (0.22 * Math.abs(u) + 0.78 * Math.pow(Math.abs(u), 2.2));
  for (let i = 0; i < p.count; i++) {
    const x = warp(p.getX(i) / HALF) * HALF, z = warp(p.getZ(i) / HALF) * HALF;
    p.setXYZ(i, x, terrainH(x, z), z);
    uv.setXY(i, x / SIZE + 0.5, 0.5 - z / SIZE);
  }
  geo.computeVertexNormals();
  const n = geo.attributes.normal, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), h = p.getY(i), z = p.getZ(i);
    let [r, g, b] = meadowTint(x, z);
    const m = smoothstep(30, 160, h); r = lerp(r, .92, m); g = lerp(g, .84, m); b = lerp(b, .95, m); // thinner, greyer grass higher up
    // Forest floor and undergrowth under the distant tree belts.
    const edge = smoothstep(190, 460, Math.hypot(x, z)), grove = edge * smoothstep(.28, .68, .71 * vnoise(x * .006 + 12, z * .009) + .29 * vnoise(x * .027, z * .027));
    col[i * 3] = r * (1 - .68 * grove); col[i * 3 + 1] = g * (1 - .58 * grove); col[i * 3 + 2] = b * (1 - .48 * grove);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // Grass has no useful specular, so plain diffuse shading looks the same as PBR at half the cost.
  terrainMat = variant(new THREE.MeshLambertMaterial({ vertexColors: true }), 'terrain', sh => {
    sh.uniforms.uSlopeDetail = terrainUniforms.uSlopeDetail; sh.uniforms.pebbles = { value: pebbleTex };
    sh.vertexShader = 'varying float vSteep;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSteep = 1.-normal.y;');
    sh.fragmentShader = `varying float vSteep; uniform sampler2D pebbles; uniform float uSlopeDetail;\n` + sh.fragmentShader.replace('#include <map_fragment>', `
      float eye = length(vFogRay); sunHere();
      diffuseColor.rgb *= grassAt(vTerrW.xz, eye);`).replace('#include <color_fragment>', `#include <color_fragment>
      if (uSlopeDetail > .5) {
        vec3 wear = texture2D(patchMap, vTerrW.xz*.19).rgb;
        // The bank: pebbles in a ragged band, dark where the water keeps them wet.
        float bank = (1.-smoothstep(-.34,-.06,vTerrW.y+.22*(wear.b-.5)))*(1.-smoothstep(.95,1.28,length((vTerrW.xz-vec2(${LAKE.x}.,${LAKE.z}.))/vec2(${LAKE.rx}.,${LAKE.rz}.))));
        if (bank > .01) {
          vec3 stones = textureLod(pebbles, vTerrW.xz/2.2, clamp(log2(eye*.62),0.,9.)).rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, stones*mix(.34,1.05,smoothstep(-.44,-.30,vTerrW.y)), bank);
        }
        vec3 rock = vec3(.25,.24,.225)*(.62+.76*wear.g);
        diffuseColor.rgb = mix(diffuseColor.rgb, rock, .82*smoothstep(.09,.34,vSteep+.10*(wear.r-.5)));
      }`).replace(...bladesUp);
    mountainAir(sh); sunOnGround(sh); grassInto(sh);
  });
  groundMesh = geo;
  // Drawn as 4 by 4 tiles over the same points, so the ground behind you costs nothing.
  const N = SEG / 4, line = SEG + 1;
  for (let tz = 0; tz < 4; tz++) for (let tx = 0; tx < 4; tx++) {
    const index = new Uint32Array(N * N * 6), box = new THREE.Box3(), at = new V3(); let k = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (tz * N + j) * line + tx * N + i, b = a + line; index.set([a, b, a + 1, b, b + 1, a + 1], k); k += 6; box.expandByPoint(at.fromBufferAttribute(p, a)).expandByPoint(at.fromBufferAttribute(p, b + 1)); }
    const part = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1)); for (const name in geo.attributes) part.setAttribute(name, geo.attributes[name]);
    part.boundingSphere = box.expandByScalar(4).getBoundingSphere(new THREE.Sphere());
    const tile = new THREE.Mesh(part, terrainMat); tile.receiveShadow = true;
    tile.renderOrder = 900; // after everything standing on it, so covered ground is never shaded
    scene.add(tile);
  }
}

/* terrain-conforming flat patches and ribbons (field, lots, roads) */
function terrainPatch(cx, cz, w, d, mat, yOff = 0.03, seg = 2, uvRep = [1, 1]) {
  const geo = new THREE.PlaneGeometry(w, d, Math.max(1, Math.ceil(w / seg)), Math.max(1, Math.ceil(d / seg)));
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setXYZ(i, x, terrainH(x, z) + yOff, z); uv.setXY(i, uv.getX(i) * uvRep[0], uv.getY(i) * uvRep[1]); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m); return m;
}
function ribbon(points, width, mat, vScale, yOff = 0.04) {
  const pts = [];
  for (let i = 0; i < points.length - 1; i++) { const [ax, az] = points[i], [bx, bz] = points[i + 1]; const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 4)); for (let j = 0; j < n; j++) { const t = j / n; pts.push([ax + (bx - ax) * t, az + (bz - az) * t]); } }
  pts.push(points[points.length - 1]);
  const pos = [], uv = [], idx = []; let dist = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    let dx = q[0] - o[0], dz = q[1] - o[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (i > 0) dist += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    for (const s of [-1, 1]) { const x = p[0] - dz * width / 2 * s, z = p[1] + dx * width / 2 * s; pos.push(x, terrainH(x, z) + yOff, z); uv.push(s < 0 ? 0 : 1, dist / vScale); }
    if (i < pts.length - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m); return m;
}
const offMat = (o) => Object.assign(o, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });

/* ---------- the flying field: mowed stripes + pitch lines (they help judge distance) ----------
   The field is the meadow, cut short. Stripes are not paint: the mower lays the blades away from you or toward you, so
   they change places as you turn. The picture stores red: mowing direction, green: chalk. */
const FIELD = { cx: 0, cz: -28, w: 72, d: 112 };
let launchTurf; // the turf around the pad once more, for the launch picture: sharp where the lens is focused, gone further back
{
  const PX = 18; // px per metre
  const tex = canvasTex(FIELD.w * PX, FIELD.d * PX, (g, w, h) => {
    for (let i = 0; i < FIELD.w / 6; i++) { g.fillStyle = i % 2 ? '#000' : '#f00'; g.fillRect(i * 6 * PX, 0, 6 * PX + 1, h); }
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = g.fillStyle = '#0f0'; g.lineWidth = 0.12 * PX;
    const m = 3 * PX; g.strokeRect(m, m, w - 2 * m, h - 2 * m);
    g.beginPath(); g.moveTo(m, h / 2); g.lineTo(w - m, h / 2); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 9 * PX, 0, Math.PI * 2); g.stroke();
    // A range ruler runs north from the home pad: ticks every 5 m, figures every 10 m.
    const homeY = h / 2 + 28 * PX; g.textAlign = 'left'; g.textBaseline = 'middle';
    for (let dz = 5; dz <= 80; dz += 5) {
      const y = homeY - dz * PX, long = dz % 10 === 0;
      g.fillRect(w / 2 - (long ? 1.3 : .6) * PX, y - 0.05 * PX, (long ? 2.6 : 1.2) * PX, 0.10 * PX);
      if (long) { g.font = `800 ${1.35 * PX}px Manrope, sans-serif`; g.fillText(dz, w / 2 + 1.75 * PX, y + .06 * PX); }
    }
    // Heading marks around the pad and a dashed taxi ring for first hovers.
    g.lineWidth = .08 * PX; g.setLineDash([.5 * PX, .42 * PX]); g.beginPath(); g.arc(w / 2, homeY, 2.6 * PX, 0, 7); g.stroke(); g.setLineDash([]);
  }, { srgb: false });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const mown = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      float eye = length(vFogRay); sunHere(); vec3 toEye = -vFogRay/eye;
      vec3 turf = grassAt(vTerrW.xz, eye), mark = texture2D(map, vMapUv).rgb, wear = texture2D(patchMap, vTerrW.xz*.23).rgb;
      vec2 rim = vec2(${FIELD.w / 2}.,${FIELD.d / 2}.) - abs(vTerrW.xz-vec2(${FIELD.cx}.,${FIELD.cz}.));
      float mown = smoothstep(.1,1.5,min(rim.x,rim.y)+.9*(wear.b-.5));
      float lay = (mark.r*2.-1.)*(.022 + .115*toEye.z);
      turf = mix(turf, mix(turf,vec3(.112,.142,.044),.25)*vec3(1.05,1.08,1.05)*(1.+lay), mown);
      // Chalk: worn thin where people walk, never quite white, grass showing through.
      float chalk = mark.g*mown*(.42+.46*smoothstep(.15,.6,wear.g))*(.72+.28*smoothstep(.03,.16,turf.g));
      diffuseColor.rgb *= mix(turf, vec3(.66,.66,.62), chalk);`).replace(...bladesUp);
    sunOnGround(sh); grassInto(sh);
  };
  const mat = variant(offMat(new THREE.MeshLambertMaterial({ map: tex, vertexColors: true })), 'field', mown);
  const patch = terrainPatch(FIELD.cx, FIELD.cz, FIELD.w, FIELD.d, mat, 0.02, 3), at = patch.geometry.attributes.position, tint = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) tint.set(meadowTint(at.getX(i), at.getZ(i)), i * 3);
  patch.geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  const near = new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), np = near.attributes.position; near.deleteAttribute('uv');
  near.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(i => [(np.getX(i) - FIELD.cx) / FIELD.w + .5, .5 - (np.getZ(i) - FIELD.cz) / FIELD.d]), 2));
  near.setAttribute('color', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(i => meadowTint(np.getX(i), np.getZ(i))), 3)); near.translate(0, terrainH(0, 0) + .02, 0);
  launchTurf = new THREE.Mesh(near, variant(new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false }), 'fieldNear', sh => {
    mown(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = 1.-smoothstep(1.5,3.9,length(vFogRay));');
  }));
  launchTurf.receiveShadow = true; launchTurf.visible = false; launchTurf.renderOrder = -5; scene.add(launchTurf);
}

/* ---------- 3D neoprene landing pads, windsock & field props ---------- */
const padTex = canvasTex(512, 512, (g, w, h) => {
  const cx = w / 2, cy = h / 2;
  g.clearRect(0, 0, w, h);
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, cx);
  gr.addColorStop(0, '#ff7d24'); gr.addColorStop(.86, '#ef6010'); gr.addColorStop(.90, '#2a2e34'); gr.addColorStop(1, '#1d2024');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, cx - 2, 0, Math.PI * 2); g.fill();
  // subtle neoprene fabric weave
  g.strokeStyle = 'rgba(0,0,0,.05)'; g.lineWidth = 1;
  for (let i = 0; i < w; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  // stitched perimeter dashed ring
  g.strokeStyle = 'rgba(235,240,245,.32)'; g.lineWidth = 2.5; g.setLineDash([7, 6]);
  g.beginPath(); g.arc(cx, cy, cx * 0.93, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
  // inner white circle + compass ticks & N/E/S/W
  g.strokeStyle = '#ffffff'; g.lineWidth = 13; g.beginPath(); g.arc(cx, cy, w * 0.36, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.78)'; g.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, r0 = w * (i % 3 === 0 ? 0.38 : 0.405), r1 = w * 0.435;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
  }
  g.fillStyle = '#fff'; g.font = '800 22px Manrope, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('N', cx, cy - w * 0.455); g.fillText('S', cx, cy + w * 0.455); g.fillText('W', cx - w * 0.455, cy); g.fillText('E', cx + w * 0.455, cy);
  // bold H
  g.fillRect(w * .365, h * .31, w * .068, h * .38); g.fillRect(w * .567, h * .31, w * .068, h * .38); g.fillRect(w * .365, h * .466, w * .27, h * .068);
});
const padTopMat = new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.78, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const padTrimMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.85, metalness: 0.05 });
const padPegMat = new THREE.MeshStandardMaterial({ color: 0x383d44, roughness: 0.55, metalness: 0.65 });
const padLampMat = new THREE.MeshStandardMaterial({ color: 0xb9ae98, emissive: 0xff8a2a, emissiveIntensity: 0, roughness: .25 });
function makePad(x, y, z, r = 0.8) {
  const grp = new THREE.Group(); grp.position.set(x, y, z);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.97, r, 0.016, 36), [padTrimMat, padTopMat, padTrimMat]);
  disc.position.y = 0.008; disc.receiveShadow = true; grp.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.985, 0.009, 8, 36), padTrimMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.014; rim.receiveShadow = true; grp.add(rim);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.01, 0.032, 8), padPegMat);
    peg.position.set(Math.cos(a) * r * 1.02, 0.016, Math.sin(a) * r * 1.02); peg.castShadow = true; grp.add(peg);
  }
  const stakes = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0085, .007, .05, 8).translate(0, .025, 0), padTrimMat, 8), caps = new THREE.InstancedMesh(new THREE.SphereGeometry(.0105, 10, 8).scale(1, .8, 1), padLampMat, 8), m = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8, px = Math.cos(a) * r * 1.138, pz = Math.sin(a) * r * 1.138; stakes.setMatrixAt(i, m.makeTranslation(px, -.012, pz)); caps.setMatrixAt(i, m.makeTranslation(px, .041, pz)); }
  stakes.castShadow = true; padStakes.add(stakes, caps); grp.add(padStakes);
  scene.add(grp); return grp;
}
// Pad, pilot mat and cones form one kit that is set up wherever you choose to fly.
const padStakes = new THREE.Group(); // eight little lights around the mat, left out of the launch close-up
const BASE = new THREE.Group(), SPOT = { x: 0, z: 0 }; scene.add(BASE);
BASE.add(makePad(0, terrainH(0, 0) + 0.024, 0, 0.58));
const PILOT = new V3(0, terrainH(0, 8), 8);
const WINDSOCK = { pivot: null, segs: [], yaw: 0, droop: -0.7 };
{ // 3D animated windsock near flying field (x = 24, z = 4) + pilot mat + safety cones
  const wx = 24, wz = 4, wb = terrainH(wx, wz);
  const mastM = new THREE.MeshStandardMaterial({ color: 0xc2c7cc, roughness: 0.35, metalness: 0.78 });
  const sockOr = new THREE.MeshStandardMaterial({ color: 0xff5a12, roughness: 0.72, side: THREE.DoubleSide });
  const sockWh = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.72, side: THREE.DoubleSide });
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0x8e918e, roughness: 0.9 }));
  foot.position.set(wx, wb + 0.08, wz); foot.castShadow = foot.receiveShadow = true; scene.add(foot);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, 4.3, 12), mastM);
  mast.position.set(wx, wb + 2.15, wz); mast.castShadow = true; scene.add(mast);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), mastM);
  cap.position.set(wx, wb + 4.32, wz); scene.add(cap);
  const piv = new THREE.Group(); piv.position.set(wx, wb + 4.18, wz); scene.add(piv); WINDSOCK.pivot = piv;
  // swivel standoff arm + metal hoop
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 8), mastM);
  arm.rotation.x = Math.PI / 2; arm.position.set(0, 0, 0.19); piv.add(arm);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 8, 20), mastM);
  hoop.position.set(0, 0, 0.38); piv.add(hoop);
  // 5 articulated orange/white fabric sleeves extending along +Z
  let parent = piv, zOff = 0.38;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group(); seg.position.set(0, 0, zOff); parent.add(seg);
    const r0 = lerp(0.22, 0.085, i / 5), r1 = lerp(0.22, 0.085, (i + 1) / 5), len = 0.34;
    const g = new THREE.CylinderGeometry(r1, r0, len, 18, 1, true);
    g.rotateX(Math.PI / 2); g.translate(0, 0, len / 2);
    const m = new THREE.Mesh(g, i % 2 === 0 ? sockOr : sockWh); m.castShadow = true; seg.add(m);
    WINDSOCK.segs.push(seg); parent = seg; zOff = len * 0.96;
  }
  addCyl(wx, wz, 0.14, wb - 1, wb + 4.4, 'the windsock mast');
  // pilot standing mat at PILOT
  const pMatTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#23272d'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 3500, ['#2b3038', '#1c2025', '#323840'], [1, 2]);
    g.strokeStyle = '#f5a524'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = 'rgba(245,165,36,.85)'; g.font = '700 32px Manrope, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('PILOT AREA', w / 2, h - 36);
  });
  const pMat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.014, 1.35), new THREE.MeshStandardMaterial({ map: pMatTex, roughness: 0.85 }));
  pMat.position.set(PILOT.x, PILOT.y + 0.008, PILOT.z); pMat.receiveShadow = true; BASE.add(pMat);
  // field safety cones framing the pilot area
  const coneBaseM = new THREE.MeshStandardMaterial({ color: 0x202328, roughness: 0.85 });
  const coneTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ff5c14'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#eef2f5'; g.fillRect(0, h * 0.28, w, h * 0.16); g.fillRect(0, h * 0.56, w, h * 0.14);
  });
  const coneM = new THREE.MeshStandardMaterial({ map: coneTex, roughness: 0.55 });
  for (const [cx, cz] of [[-3.2, 5.6], [3.2, 5.6], [-3.2, 10.2], [3.2, 10.2]]) {
    const cy = terrainH(cx, cz), cg = new THREE.Group(); cg.position.set(cx, cy, cz);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.34), coneBaseM); b.position.y = 0.02; b.castShadow = b.receiveShadow = true; cg.add(b);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.13, 0.52, 14), coneM); c.position.y = 0.29; c.castShadow = true; cg.add(c);
    BASE.add(cg);
  }
}

/* ---------- roads, paths, lots ---------- */
const ROAD_PTS = [[-900, 62], [-300, 62], [-120, 60], [120, 60], [300, 66], [900, 72]];
const SIDE_ROAD = [[-62,60],[-64,20],[-70,-10],[-82,-60],[-86,-170],[-80,-420],[-119,-570],[-128,-700],[-260,-1050]];
const roads = [{points: ROAD_PTS, width: 9}, {points: SIDE_ROAD, width: 7}];
const roadSegments = roads.flatMap(({points,width}) => points.slice(1).map(([x,z],i) => {
  const [ax,az] = points[i], dx = x-ax, dz = z-az;
  return {ax,az,dx,dz,len2:dx*dx+dz*dz,half:width/2};
}));
function nearRoad(x,z,margin) {
  return roadSegments.some(({ax,az,dx,dz,len2,half}) => {
    const t = clamp(((x-ax)*dx + (z-az)*dz)/len2,0,1);
    const u = x-ax-t*dx, v = z-az-t*dz;
    return u*u+v*v < (half+margin)**2;
  });
}
function roadZ(x) { for (let i = 0; i < ROAD_PTS.length - 1; i++) { const [ax, az] = ROAD_PTS[i], [bx, bz] = ROAD_PTS[i + 1]; if (x <= bx) return lerp(az, bz, clamp((x - ax) / (bx - ax), 0, 1)); } return 72; }
/* Asphalt with everything a road collects: polished wheel tracks, an oil line, old repairs, worn white lines and a crumbling
   edge with grit washed into the grass. Lines are drawn in the shader, so they stay crisp at any distance.
   The strip's texture coordinates are metres from the centre line and metres along it. */
const roadMaterial = (width, centreLine) => variant(offMat(new THREE.MeshLambertMaterial({ map: asphaltTex, transparent: true })), `road${width}`, sh => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
    float eye = length(vFogRay), x = vMapUv.x, along = vMapUv.y, off = abs(x); sunHere();
    vec3 tar = texture2D(map, vTerrW.xz*.25).rgb, wear = texture2D(patchMap, vTerrW.xz*.047).rgb, grit = texture2D(patchMap, vec2(x*.31,along*.083)+.5).rgb;
    tar = mix(tar, vec3(.226,.215,.205), .35*smoothstep(30.,120.,eye)) * vec3(.64,.665,.69);
    float wheels = exp(-pow((abs(off-${(width / 4).toFixed(2)})-.80)*2.6,2.)), oil = exp(-pow((off-${(width / 4).toFixed(2)})*2.2,2.));
    float px = max(.004, eye*.0011), half_ = ${(width / 2).toFixed(2)};
    tar *= (.95+.10*wear.r)*(1.+.15*wheels*(.6+.6*grit.g)-.10*oil*(.5+wear.b));
    // Here and there a rectangle has been dug up and filled with newer, darker tar.
    vec2 slab = vec2(x+half_,along)/vec2(${(width / 4).toFixed(2)},11.), id = floor(slab); float pick = fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);
    if (pick > .84) {
      vec2 size = vec2(.55,.8)+vec2(.35,2.6)*fract(pick*vec2(97.,53.)), gap = size-abs((fract(slab)-.5)*vec2(${(width / 4).toFixed(2)},11.)-vec2(.10,1.5)*(fract(pick*vec2(31.,71.))-.5)); float in_ = min(gap.x,gap.y);
      tar *= 1.-.24*smoothstep(-px,px,in_)-.18*smoothstep(.05+px,0.,abs(in_)); // sealed along the cut
    }
    float edge = smoothstep(.06+px,.06-px*.5,abs(off-half_+.62)), dash = ${centreLine ? 'smoothstep(.06+px,.06-px*.5,off)*step(fract(along/12.),.3334)' : '0.'};
    float line = max(edge,dash)*(.38+.50*smoothstep(.12,.62,grit.g))*min(1.,.12/(px*2.));
    tar = mix(tar, vec3(.62,.62,.60), line);
    // Last half metre: grit, then grass.
    float out_ = smoothstep(half_-.50,half_-.20,off+.34*(grit.b-.5)); tar = mix(tar, vec3(.25,.225,.185)*(.6+.7*wear.b), out_*.85);
    diffuseColor.rgb *= tar; diffuseColor.a = 1.-smoothstep(half_-.26,half_-.04,off+.30*(texture2D(patchMap,vTerrW.xz*.61).g-.5));`);
  mountainAir(sh); sunOnGround(sh);
});
// Cut the asphalt out of the actual terrain triangles. Sampling the height
// function independently left gaps where the distant terrain grid gets coarser.
function layRoad({points,width}, offset, mat) {
  const pos = [], uv = [], idx = [], grid = groundMesh.attributes.position;
  const stride = groundMesh.parameters.widthSegments + 1;
  function clip(poly, distance) {
    const out = [];
    let a = poly[poly.length-1];
    for (const b of poly) {
      const da = distance(a), db = distance(b);
      if ((da < 0) !== (db < 0)) out.push(a.clone().lerp(b,da/(da-db)));
      if (db >= 0) out.push(b);
      a = b;
    }
    return out;
  }
  const dirs = points.slice(1).map(([x,z],i) => new V3(x-points[i][0],0,z-points[i][1]).normalize());
  let travelled = 0;
  dirs.forEach((dir,i) => {
    const [x,z] = points[i], [ex,ez] = points[i+1];
    const start = dir.clone().add(dirs[i-1] || dir);
    const end = dir.clone().add(dirs[i+1] || dir);
    const cross = p => (p.z-z)*dir.x - (p.x-x)*dir.z;
    for (let row=0; row<stride-1; row++) {
      const r = row*stride;
      if (grid.getZ(r+stride)<Math.min(z,ez)-width || grid.getZ(r)>Math.max(z,ez)+width) continue;
      for (let col=0;col<stride-1;col++) {
        if (grid.getX(col+1)<Math.min(x,ex)-width || grid.getX(col)>Math.max(x,ex)+width) continue;
        const a = r+col, b = a+stride;
        for (const tri of [[a,b,a+1],[b,b+1,a+1]]) {
          let poly = tri.map(j => new V3().fromBufferAttribute(grid,j));
          poly = clip(poly,p => (p.x-x)*start.x+(p.z-z)*start.z);
          poly = clip(poly,p => (ex-p.x)*end.x+(ez-p.z)*end.z);
          poly = clip(poly,p => width/2-cross(p));
          poly = clip(poly,p => width/2+cross(p));
          const first = pos.length/3;
          for (const p of poly) {
            pos.push(p.x,p.y+offset,p.z);
            uv.push(cross(p), travelled+(p.x-x)*dir.x+(p.z-z)*dir.z);
          }
          for (let k=2;k<poly.length;k++) idx.push(first,first+k-1,first+k);
        }
      }
    }
    travelled += Math.hypot(ex-x,ez-z);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const strip = new THREE.Mesh(geo,mat);
  strip.receiveShadow = true; scene.add(strip);
}
layRoad(roads[0],.04,roadMaterial(9,true));
layRoad(roads[1],.03,roadMaterial(7,false));
// Garden and field paths: rolled gravel with a trodden middle and edges the grass keeps taking back.
const pathMat = variant(offMat(new THREE.MeshLambertMaterial({ map: gravelPath, transparent: true })), 'path', sh => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
    sunHere(); vec3 wear = texture2D(patchMap, vTerrW.xz*.17).rgb, fringe = texture2D(patchMap, vTerrW.xz*.55).rgb; float off = abs(vMapUv.x-.5)*2.;
    vec3 grit = texture2D(map, vTerrW.xz*.5).rgb*vec3(.62,.59,.54)*(.88+.22*wear.r); grit *= 1.-.30*smoothstep(.45,1.,off);
    diffuseColor.rgb *= grit; diffuseColor.a = 1.-smoothstep(.74,.97,off+.34*(fringe.g-.5)); diffuseColor.a *= 1.-.55*smoothstep(.72,1.,fringe.b*.7+wear.g*.4);
    if (vTerrW.z < 12. && abs(vTerrW.x) < 3.) diffuseColor.a *= smoothstep(9.6,11.4,vTerrW.z+1.6*(wear.b-.5)); // peters out behind the pilot`);
  sunOnGround(sh);
});
ribbon([[0, 9.5], [0, 30], [-4, 45], [-6, 58]], 2.2, pathMat, 2.2);
ribbon([[-36, 34], [0, 34], [36, 34]], 2.2, pathMat, 2.2);
const lotMat = variant(offMat(new THREE.MeshLambertMaterial({ map: lotTex })), 'lot', sh => {
  sh.uniforms.asphalt = { value: asphaltTex };
  sh.fragmentShader = 'uniform sampler2D asphalt;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
    sunHere(); vec3 wear = texture2D(patchMap, vTerrW.xz*.06).rgb, tar = texture2D(asphalt, vTerrW.xz*.25).rgb*vec3(.68,.70,.72)*(.95+.10*wear.r);
    diffuseColor.rgb *= mix(tar, vec3(.60,.60,.58), texture2D(map,vMapUv).g*(.35+.5*smoothstep(.15,.6,wear.g)));`);
  sunOnGround(sh);
});
lotTex.repeat.set(1, 1);
terrainPatch(-108, 24, 36, 34, lotMat, 0.05, 2, [36 / 32, 1]);
// Collect static trim and street furniture in a single colored instance buffer.
const townParts = [];
const paving = { positions: [], uvs: [], indices: [] };
function townPath(...args) {
  const mesh = ribbon(...args), geo = mesh.geometry;
  const offset = paving.positions.length / 3;
  paving.positions.push(...geo.attributes.position.array);
  paving.uvs.push(...geo.attributes.uv.array);
  for (const index of geo.index.array) paving.indices.push(offset + index);
  scene.remove(mesh);
  geo.dispose();
}
function townBox(x, y, z, w, h, d, color) {
  townParts.push({ x, y, z, w, h, d, color });
}
townPath([[-177, roadZ(-177) + 5.5], [-120, 65.5], [120, 65.5], [149, roadZ(149) + 5.5]], 1.9, pathMat, 2, .06);
townPath([[-108, 40], [-108, 55.6]], 6, pathMat, 3);
townPath([[-82, -146], [-68, -146]], 4, pathMat, 2);
for (let i = 0; i < 9; i++) {
  const z = 56.4 + i * .9;
  townBox(-6, terrainH(-6, z) + .058, z, 3.6, .02, .44, 0xdad8ca);
}

