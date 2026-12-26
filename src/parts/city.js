/* =====================================================================
   DOWNTOWN — a closed-off square at the foot of an avenue: towers, shops, traffic
   that obeys the signals, and people going about their day. Built on first visit.
   Blocks sit on a grid: avenues run north-south, streets run east-west.
   ===================================================================== */
const CITY = { ave: 11, side: 6.5, walk: 5, xs: [-92, 0, 92], zs: [-44, -132, -220, -308], end: -560, people: [], cars: [], update: null, over: 0 };
WORLD.height = (x, z) => { // flat streets with raised pavements
  const square = Math.abs(x) < 40 && z > -34 && z < 40; if (square) return .14;
  for (const s of CITY.zs) if (Math.abs(z - s) < CITY.side) return 0;
  for (const a of CITY.xs) if (Math.abs(x - a) < CITY.ave && (a !== 0 || z < CITY.zs[0])) return 0;
  return Math.abs(z - 52) < CITY.side ? 0 : .14;
};
function buildCity() {
  let R = mulberry32(5150); // restarted before each layout step, like rnd in the valley
  const root = new THREE.Group(), pick = a => a[(R() * a.length) | 0], boxes = [], add = o => { root.add(o); return o; };
  const bx = (x, y, z, w, h, d, c) => boxes.push([x, y, z, w, h, d, c]);
  const flat = (tex, o = {}) => new THREE.MeshLambertMaterial({ map: tex, ...o });
  /* ----- buildings: the layout below only writes down what stands where, raiseHouses (facades.js) builds it -----
     Every R() call stays, also where its result is no longer used: the generator places the next building. */
  const keys = Object.keys(FAMILY), glassy = { curtain: 1, dark: 1 }, houses = []; let house = null;
  const walls = (k, x, z, w, d, y0, y1) => { R(); house.tiers.push({ x, z, w, d, y0, y1 }); };
  const shops = (x, z, w, d) => { house.shops = []; [w, w, d, d].forEach((len, face) => { const k = Math.max(1, Math.round(len / 6.6)); for (let i = 0; i < k; i++) house.shops.push({ face, i, u0: i / k * len, u1: (i + 1) / k * len, trade: (R() * 12) | 0, awning: R() < .42 }); }); };
  const roofKit = (x, z, w, d, y) => { const units = []; for (let i = 0; i < 3 + R() * 4; i++) { const ax = x + (R() - .5) * w * .7, az = z + (R() - .5) * d * .7, s = 1 + R() * 1.4; units.push([ax, az, s]); } house.kit = { x, z, w, d, y, units }; };
  const cylinders = [], cones = [], beacons = [], cyl = (x, y, z, r, h, c) => cylinders.push([x, y, z, r, h, c]); let park = null;
  const tower = (x, z, w, d, h, k, o = {}) => {
    const v = .86 + R() * .24, warm = (R() - .5) * .08; houses.push(house = { x, z, w, d, h, k, tint: glassy[k] ? [v, v, v] : [v + warm, v, v - warm], tiers: [], red: o.red, civic: o.civic });
    if (o.civic) walls(k, x, z, w, d, .14, 5); else shops(x, z, w, d); let y = 5, cw = w, cd = d; const tiers = o.tiers || (h > 58 ? 3 : h > 36 && R() < .6 ? 2 : 1);
    for (let i = 0; i < tiers; i++) { const top = i === tiers - 1 ? h : 5 + (h - 5) * [.46, .78][i]; walls(k, x, z, cw, cd, y, top); addBox(x, (top + (i ? y : 0)) / 2, z, cw / 2, (top - (i ? y : 0)) / 2, cd / 2, o.name || 'a building', i === tiers - 1); CASTERS.city.push({ x, z, hw: cw / 2, hd: cd / 2, h: top, foot: !i }); if (i < tiers - 1) { y = top; cw *= .76; cd *= .76; } }
    roofKit(x, z, cw, cd, h); if (h > 70) { cyl(x, h + 7, z, .22, 14, 0xaab2b8); addCyl(x, z, .4, h, h + 14, 'a rooftop mast'); beacons.push([x, h + 14.2, z]); } else if (h < 34 && R() < .5) house.kit.tank = [x - cw * .22, z + cd * .18];
  };
  R = mulberry32(-842225731);
  /* ----- lay out the blocks ----- */
  const blockX = [[-172, -103], [-81, -11], [11, 81], [103, 172]], blockZ = [[-125.5, -50.5], [-213.5, -138.5], [-301.5, -226.5], [-392, -314.5]];
  blockX.forEach(([a0, a1], bi) => blockZ.forEach(([c0, c1], bj) => {
    const X0 = a0 + CITY.walk, X1 = a1 - CITY.walk, Z0 = c0 + CITY.walk, Z1 = c1 - CITY.walk, cols = 2, rows = 3, inner = bi === 1 || bi === 2;
    if (bi === 2 && bj === 1) { park = [X0, X1, Z0, Z1]; return; } // one block is a park
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const w = (X1 - X0) / cols - .6, d = (Z1 - Z0) / rows - .6, x = X0 + (i + .5) * (X1 - X0) / cols, z = Z0 + (j + .5) * (Z1 - Z0) / rows, near = inner ? 1 : .8; const h = Math.round((R() < .3 ? 44 + R() * 52 : 17 + R() * 25) * near * (bj === 0 && inner ? .82 : 1)), k = h > 46 ? pick(['curtain', 'dark', 'deco', 'grid']) : pick(keys); tower(x, z, w, d, h, k); }
  }));
  // The square is framed on three sides; the avenue opens to the north.
  for (const s of [-1, 1]) { tower(s * 60, -14, 28, 30, 27, s < 0 ? 'stone' : 'brick', { red: s > 0 }); tower(s * 60, 19, 28, 30, 21, s < 0 ? 'terra' : 'stone'); }
  tower(-62, 78, 46, 26, 34, 'grid'); tower(62, 78, 46, 26, 40, 'deco'); tower(0, 82, 50, 24, 19, 'stone', { tiers: 1, civic: true, name: 'the city hall' });
  addCyl(0, 82, 5, 19, 33, 'the city hall dome');
  const domeM = add(new THREE.Mesh(new THREE.SphereGeometry(5.2, 28, 14, 0, 7, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4f7f70, roughness: .62, envMapIntensity: .6 }))); domeM.castShadow = domeM.receiveShadow = true; domeM.position.set(0, 27, 82);
  for (const s of [-1, 1]) for (let j = 0; j < 2; j++) tower(s * 137, -14 + j * 33, 58, 31, 24 + R() * 24, pick(keys));
  // Skyline beyond the streets: plain volumes that share the same facades
  for (let i = 0; i < 150; i++) { const a = R() * 6.283, q = 235 + R() * 420, x = Math.cos(a) * q, z = Math.sin(a) * q - 160; if (x > -180 && x < 180 && z > -400 && z < 100) continue; if (Math.abs(x) < 24 || CITY.zs.some(s => Math.abs(z - s) < 22) || CITY.xs.some(s => Math.abs(x - s) < 24)) continue; const w = 20 + R() * 22, d2 = 20 + R() * 22, h = 16 + R() ** 2 * 74; houses.push(house = { x, z, w, d: d2, h, k: pick(keys), tint: [.92, .93, .95], tiers: [], far: 1 }); walls(house.k, x, z, w, d2, 0, h); addBox(x, h / 2, z, w / 2, h / 2, d2 / 2, 'a building', true); CASTERS.city.push({ x, z, hw: w / 2, hd: d2 / 2, h }); }
  const town = raiseHouses(root, houses);
  /* ----- ground: asphalt, markings, pavements, square ----- */
  const ground = (x0, x1, z0, z1, y, mat, rep) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / rep, uv.getY(i) * (z1 - z0) / rep); const m = add(new THREE.Mesh(g, mat)); m.receiveShadow = true; m.renderOrder = 900; return m; };
  // The coarse atlas carries the colour of each stone, including the rings of
  // red porphyry in the square. The joints below are measured in metres so
  // that they stay narrow when the aircraft is sitting on its mat.
  const paving = (n, plaza) => {
    const texture = canvasTex(n * 8, n * 8, (g, w, h) => {
      const rand = mulberry32(plaza ? 312 : 916);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const r = Math.hypot(x - 15.5, y - 15.5), red = plaza && (Math.abs(r - 14) < .7 || Math.abs(r - 6) < .6);
        const v = rand(), tone = rand(), light = (plaza ? 45 : 44) + 11 * v;
        g.fillStyle = red ? `hsl(14,${17 + tone * 8}%,${34 + v * 10}%)`
          : `hsl(${30 + tone * 12},${2 + 6 * tone}%,${light}%)`;
        g.fillRect(x * 8, y * 8, 8, 8);
      }
    });
    texture.anisotropy = Math.min(4, MAX_ANISO);
    return variant(flat(texture), 'paving' + n, sh => {
      sh.uniforms.aggregate = { value: asphaltTex };
      sh.fragmentShader = 'uniform sampler2D aggregate;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 p = vTerrW.xz;
        vec3 wear = texture2D(patchMap, p * .049).rgb;
        vec3 grit = texture2D(aggregate, p * .68).rgb;
        float grain = dot(grit, vec3(.25,.55,.20));
        // A thin dark bed of sand and a lighter arris facing the sun.
        vec2 cell = fract(vMapUv * ${n}.) - .5;
        vec2 rim = (.5 - abs(cell)) * ${plaza ? '.50' : '.60'};
        vec2 pixel = max(fwidth(p), vec2(.001));
        vec2 gap = max(vec2(.002), .005 + .014 * (grit.rg - .22));
        vec2 joint = clamp((gap - rim) / pixel + .5, 0., 1.) * min(vec2(1.), gap * 2. / pixel);
        vec2 bevel = clamp((gap + .008 - rim) / pixel + .5, 0., 1.) * min(vec2(1.), .016 / pixel);
        vec2 face = sign(cell) * vec2(1., -1.);
        float edge = dot(max(bevel - joint, 0.) * face, sunDir.xz);
        float depth = .66 * max(joint.x, joint.y);
        float stain = .81 + .24 * wear.g + .13 * wear.b - .18 * smoothstep(.75, .95, wear.r);
        diffuseColor.rgb *= stain * clamp(.57 + 1.88 * grain, .52, 1.60) * (1. - depth + .21 * edge);
      `);
      mountainAir(sh, 560, 900); sunOnGround(sh, SHADE.city);
    });
  };
  const clouded = (m, key = 'city') => variant(m, key, sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { vec3 wear = texture2D(patchMap, vTerrW.xz*.043).rgb; diffuseColor.rgb *= .80+.40*wear.r; }`); mountainAir(sh, 560, 900); sunOnGround(sh, SHADE.city); });
  const tarM = flat(asphaltTex, { color: 0xc4c8cc }), paveM = paving(8, false), settM = paving(32, true);
  // One extra sample covers both the road surface and all painted details, in metres.
  // Draw a reusable 22 x 88 m city block from kerb to kerb. Edges meet on a crossing.
  const roadPrint = canvasTex(512,2048,(g,w,h)=>{
    const rand = mulberry32(320);
    g.fillStyle='#fff'; g.fillRect(0,0,w,h);
    g.scale(w/22,h/88); g.translate(11,0);
    for(const side of [-1,1]) {
      g.save(); g.scale(side,1);
      const strip = (x,r,ink,top=0,len=88)=>{
        const gr=g.createLinearGradient(x-r,0,x+r,0);
        gr.addColorStop(0,'#ffffff00'); gr.addColorStop(.5,ink); gr.addColorStop(1,'#ffffff00');
        g.fillStyle=gr; g.fillRect(x-r,top,r*2,len);
      };
      for(const centre of [2.3,6.4]) {
        for(const sign of [-1,1]) strip(centre+.83*sign,.46,'#4e484434',6,76);
        strip(centre,1.38,'#302e2b26',11,66);
      }
      // Coloured cycle track, inset edging and storm drains.
      g.fillStyle='#c9907c'; g.fillRect(8.89,8,1.72,72); // a cycle track in worn brick red
      g.fillStyle='#c1bdb2'; g.fillRect(10.61,6.5,.39,75);
      strip(11,1.1,'#202732ba',6.5,75);
      for (let z=14; z<80; z+=21) {
        g.fillStyle='#4a5358'; g.fillRect(10.38,z,.45,.81);
        g.fillStyle='#181b21';
        for(let i=0;i<7;i++) g.fillRect(10.43,z+.07+i*.10,.36,.05);
      }
      for(const z of [25,61]) {
        g.fillStyle='#85898c'; g.beginPath(); g.arc(3.55,z,.39,0,Math.PI*2);g.fill();
        g.strokeStyle='#45474b'; g.lineWidth=.04;g.stroke();
        for(let i=-2;i<=2;i++) g.fillRect(3.31,z+i*.096,.48,.042);
      }
      for(let i=0;i<95;i++) {
        g.fillStyle=rand()<.5?'#2c28241c':'#494e5617';
        g.fillRect(rand()*8,rand()*88,rand()*.14,rand()*1.7);
      }
      g.restore();
    }
  });
  // Bright edges and interiors on the paint multiply into the road grain.
  variant(tarM, 'avenue', sh => {
    sh.uniforms.printMap={value:roadPrint};
    sh.fragmentShader=sh.fragmentShader.replace('void main() {',()=>'uniform sampler2D printMap;\n'+suburbs+'\nvoid main() {').replace('#include <map_fragment>',`
      #include <map_fragment>
      float x = mod(vTerrW.x+46.,92.)-46.;
      vec2 coords = vec2(x/22.+.5,(vTerrW.z+44.)/88.);
      vec3 printCol = texture2D(printMap,coords).rgb;
      float avenue = step(abs(x),11.)*step(abs(vTerrW.x),103.)*step(-392.,vTerrW.z)*step(vTerrW.z,-44.);
      diffuseColor.rgb *= mix(vec3(1.),printCol,avenue);
      float wheel = abs(mod(vTerrW.z+88.,88.)-44.);
      diffuseColor.rgb *= 1.-.16*(1.-smoothstep(.2,1.5,abs(wheel-3.2)))*step(12.,abs(x))*step(-392.,vTerrW.z)*step(vTerrW.z,0.);
      diffuseColor.rgb = outskirts(diffuseColor.rgb, vTerrW.xz);
    `); mountainAir(sh, 560, 900); sunOnGround(sh, SHADE.city);
  });
  ground(-900, 900, -900, 700, 0, tarM, 4);
  const kerb = (x0, x1, z0, z1, mat = paveM, rep = 4.8) => { ground(x0, x1, z0, z1, .14, mat, rep); for (const z of [z0, z1]) bx((x0 + x1) / 2, .07, z, x1 - x0, .15, .26, 0xc4c1b8); for (const x of [x0, x1]) bx(x, .07, (z0 + z1) / 2, .26, .15, z1 - z0, 0xc4c1b8); };
  for (const [a0, a1] of blockX) { for (const [c0, c1] of blockZ) kerb(a0, a1, c0, c1); }
  kerb(-81, -40, -37.5, 45.5); kerb(40, 81, -37.5, 45.5); kerb(-40, 40, -37.5, 45.5, settM, 16); for (const s of [-1, 1]) kerb(s < 0 ? -172 : 103, s < 0 ? -103 : 172, -37.5, 45.5); kerb(-81, 81, 58.5, 104);
  // paint
  const paint = []; const line = (x, z, w, d, c = 0xdad9ce, angle = 0) => paint.push([x, z, w, d, c, angle]);
  for (let z = -56; z > CITY.end; z -= 9) { if (CITY.zs.some(s => Math.abs(z - s) < 12)) continue; for (const a of CITY.xs) { for (const s of [-1, 1]) line(a + s * 4.4, z, .14, 3.4); } }
  for (const a of CITY.xs) for (let j = 0; j < CITY.zs.length; j++) { const z1 = CITY.zs[j] - 11.5, z0 = j + 1 < CITY.zs.length ? CITY.zs[j + 1] + 11.5 : CITY.end; for (const s of [-1, 1]) line(a + s * .16, (z0 + z1) / 2, .13, z1 - z0, 0xe0b23c); }
  for (const z of [...CITY.zs, 52]) for (let x = -400; x < 400; x += 8) { if (CITY.xs.some(a => Math.abs(x - a) < 15)) continue; line(x, z, 3.2, .14, 0xe0b23c); }
  // Approach arrows, solid edge lines and a stop line at each signal.
  for(const a of CITY.xs) for(const z of CITY.zs) for(const side of [-1,1]) {
    const mid = z-44;
    line(a+side*8.75,mid,.13,72);
    line(a+side*4.36,mid-side*32,8.45,.32);
    const x = a+side*2.3, y = mid-side*21;
    line(x,y,.22,3.6);
    for (const arm of [-1,1]) line(x+.33*arm,y-1.37*side,.23,1.48,0xe6e4da,-arm*side*.53);
    for (let k=-2;k<=2;k++) line(a+side*9.75,mid+k*13,.32,.14);
    for(const dir of [-1,1]) {
      const edge = mid+dir*35.3;
      for(let j=0;j<3;j++) line(a+side*(11.4+j*.5),edge,.36,2.45,0xe1b062);
    }
  }
  const zebra = (x, z, ns) => { for (let i = -5; i <= 5; i++) ns ? line(x + i * 1.7, z, .95, 3.4) : line(x, z + i * 1.05, 3.4, .58); };
  for (const z of CITY.zs) for (const a of CITY.xs) { if (!(a === 0 && z === CITY.zs[0])) zebra(a, z + 8.9, 1); zebra(a, z - 8.9, 1); zebra(a - 13.4, z, 0); zebra(a + 13.4, z, 0); }
  { const m = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), clouded(new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 'paint'), paint.length)), M = new THREE.Matrix4(), c = new THREE.Color(); paint.forEach(([x, z, w, dd, col, angle], i) => { m.setMatrixAt(i, M.makeRotationY(angle).scale(new V3(w,1,dd)).setPosition(x, col === 0xe1b062 ? .153 : .018, z)); m.setColorAt(i, c.setHex(col)); }); m.receiveShadow = true; m.renderOrder = 901; m.frustumCulled = false; }
  /* ----- street furniture ----- */
  R = mulberry32(87760382);
  const plants = [], lamps = [], signals = [];
  const lamp = (x, z, dx) => { cyl(x, 3.6, z, .085, 7, 0x2f363b); bx(x + dx * .9, 7.05, z, 1.9, .10, .14, 0x2f363b); bx(x + dx * 1.7, 6.97, z, .7, .10, .26, 0xf4ead2); lamps.push([x + dx * 1.7, 6.85, z]); addCyl(x, z, .2, 0, 7.2, 'a street lamp'); };
  for (const a of CITY.xs) for (let z = -60; z > -392; z -= 22) { if (CITY.zs.some(s => Math.abs(z - s) < 13)) continue; for (const s of [-1, 1]) { lamp(a + s * 12.2, z, -s); const tx = a + s * 12.7, tz = z - 11; if (!CITY.zs.some(q => Math.abs(tz - q) < 13)) { plants.push({ x: tx, z: tz, y: .14, model: 2, s: .62 + R() * .16, w: .72, rot: R() * 6 }); bx(tx, .17, tz, 1.5, .06, 1.5, 0x4e3f31); } } }
  for (const s of [-1, 1]) { for (let z = -28; z <= 38; z += 13) plants.push({ x: s * 33, z, y: .14, model: R() < .5 ? 0 : 1, s: .82 + R() * .14, w: .85, rot: R() * 6 }); for (let z = -26; z <= 34; z += 15) lamp(s * 27.5, z, -s); for (let i = 0; i < 4; i++) { const z = -21.5 + i * 13; bx(s * 29, .58, z, .55, .08, 2.1, 0x9a6b3f); bx(s * 29.24, .92, z, .08, .5, 2.1, 0x9a6b3f); for (const q of [-.8, .8]) bx(s * 29, .34, z + q, .5, .42, .08, 0x34393d); } }
  // bollards along the avenue side, planters, kiosk, cafe parasols, fountain
  for (let x = -37; x <= 37; x += 2.6) cyl(x, .62, -35.6, .11, .96, 0x33393e);
  for (const [x, z] of [[-17, -24], [17, -24], [-17, 27], [17, 27]]) { cyl(x, .45, z, 1.5, .64, 0xb8b2a4); plants.push({ x, z, y: .6, model: 2, s: .34, w: .5, rot: x }); }
  bx(22, 1.6, 6, 3.4, 2.9, 3, 0x2e5d57); bx(22, 3.2, 6, 4.2, .2, 3.8, 0xe8e1d0); bx(20.2, 1.8, 6, .1, 1.3, 2.4, 0xf5d9a0); addBox(22, 1.7, 6, 1.7, 1.6, 1.5, 'a news kiosk');
  for (let i = 0; i < 6; i++) { const x = -24.5 + (i % 2) * 4, z = -4 + (i / 2 | 0) * 4.6; cyl(x, 1.3, z, .04, 2.4, 0x777b7e); cones.push([x, 2.55, z, 1.55, .55, i % 2 ? 0xe9dfca : 0xd2562f]); cyl(x, .85, z, .48, .05, 0xf2efe8); cyl(x, .5, z, .05, .7, 0x55595c); for (const a of [0, 2.1, 4.2]) bx(x + Math.cos(a) * .95, .55, z + Math.sin(a) * .95, .42, .06, .42, 0x8a5a35); }
  cyl(0, .42, 24, 5.2, .56, 0xbdb5a4); cyl(0, .72, 24, 4.75, .06, 0x5d9bb5); cyl(0, 1.3, 24, .42, 1.6, 0xc9c1b0); cyl(0, 2.15, 24, 1.7, .22, 0xc9c1b0); cyl(0, 2.9, 24, .24, 1.3, 0xc9c1b0); cyl(0, 3.6, 24, .85, .16, 0xc9c1b0); addCyl(0, 24, 1.5, 0, 3.8, 'the fountain');
  // Street trees have a cast-iron grate, a guard ring and a paved border.
  for(const t of plants) if(t.y===.14 && t.s<.82) {
    for(const s of [-1,1]) {
      bx(t.x+s*.75,.197,t.z,.065,.08,1.54,0x565957);
      bx(t.x,.197,t.z+s*.75,1.54,.08,.065,0x565957);
      for (let i=-3;i<=3;i++) bx(t.x+s*.48,.21,t.z+i*.2,.46,.04,.09,0x373b3d);
    }
  }
  // festoon lights across the avenue: another wire the sensors cannot see
  for (const z of [-74, -98]) { const pts = Array.from({ length: 13 }, (_, i) => new V3(lerp(-15.5, 15.5, i / 12), 11.4 - 2.2 * Math.sin(Math.PI * i / 12), z)); for (let i = 0; i < 12; i++) { WIRES.push([pts[i], pts[i + 1]]); lamps.push([pts[i].x, pts[i].y - .16, z, .35]); } add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .024, 4), new THREE.MeshLambertMaterial({ color: 0x1c1f22 }))); }
  // the park
  if (park) { const [x0, x1, z0, z1] = park, lawn = clouded(flat(grassTex.clone(), { color: 0xdfe8c8 })); lawn.map.needsUpdate = true; ground(x0, x1, z0, z1, .17, lawn, 3); const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; ground(cx - 1.6, cx + 1.6, z0, z1, .19, paveM, 4.8); ground(x0, x1, cz - 1.6, cz + 1.6, .195, paveM, 4.8); cyl(cx, .21, cz, 7, .06, 0xb5b0a4); cyl(cx, 1.4, cz, .9, 2.4, 0xcac3b3); cyl(cx, 3.6, cz, .3, 2, 0x6b7a5c); for (let i = 0; i < 30; i++) { const x = x0 + 3 + R() * (x1 - x0 - 6), z = z0 + 3 + R() * (z1 - z0 - 6); if (Math.abs(x - cx) < 4 || Math.abs(z - cz) < 4 || Math.hypot(x - cx, z - cz) < 10) continue; plants.push({ x, z, y: .15, model: (R() * 3) | 0, s: .8 + R() * .5, w: .9 + R() * .4, rot: R() * 6 }); } }
  const grove = plantTrees(plants, root, { casters: CASTERS.city, room: 40 }); for (const t of plants) if (t.s > .5) { const h = 9.6 * t.s; addCyl(t.x, t.z, .25, 0, h * .4, 'a street tree'); addSph(t.x, h * .62, t.z, (t.model === 2 ? 2.1 : 3.2) * t.w, 'a street tree'); }
  /* ----- traffic signals: one cycle for the whole grid ----- */
  const CYCLE = 26, phase = (t, k) => { const u = (t + k * 5) % CYCLE; return u < 12 ? 'ns' : u < 14 ? 'nsY' : u < 15 ? '' : u < 23 ? 'ew' : u < 25 ? 'ewY' : ''; };
  const heads = []; for (const [k, z] of CITY.zs.entries()) for (const a of CITY.xs) for (const [dx, dz, way] of [[12.2, 11.8, 'ns'], [-12.2, -11.8, 'ns'], [15.6, -7.6, 'ew'], [-15.6, 7.6, 'ew']]) { const x = a + dx, zz = z + dz; cyl(x, 2.4, zz, .08, 4.6, 0x2b3035); const ox = way === 'ns' ? -Math.sign(dx) * 2.6 : 0, oz = way === 'ew' ? -Math.sign(dz) * 2.2 : 0; bx(x + ox / 2, 4.7, zz + oz / 2, Math.abs(ox) || .09, .09, Math.abs(oz) || .09, 0x2b3035); bx(x + ox, 4.35, zz + oz, .34, .98, .34, 0x15181b); heads.push([x + ox, 4.35, zz + oz, k, way, way === 'ns' ? [0, Math.sign(dz) * .19] : [Math.sign(dx) * .19, 0]]); addCyl(x, zz, .2, 0, 4.9, 'a traffic light'); }
  const bulbs = add(new THREE.InstancedMesh(new THREE.SphereGeometry(.105, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.2) }), heads.length * 3)); bulbs.frustumCulled = false; { const M = new THREE.Matrix4(); heads.forEach((h, i) => { for (let j = 0; j < 3; j++) { bulbs.setMatrixAt(i * 3 + j, M.makeTranslation(h[0] + h[5][0], h[1] + .3 - j * .3, h[2] + h[5][1])); bulbs.setColorAt(i * 3 + j, new THREE.Color(0x222222)); } }); }
  /* ----- vehicles ----- */
  R = mulberry32(-709839182);
  const V = cityVehicles(root), lanes = [];
  const lane = (pts, stops, n, speed) => { const P = pts.map(([x, z]) => new V3(x, 0, z)), L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1])); lanes.push({ P, L, len: L.at(-1), stops, cars: [], speed, n }); };
  const bend = (cx, cz, r, a0, a1) => Array.from({ length: 9 }, (_, i) => { const a = lerp(a0, a1, i / 8); return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
  const Z = CITY.zs, far0 = CITY.end, nsStops = (dir, first) => Z.slice(first).map((z, i) => ({ k: i + first, way: 'ns', z: z + dir * 11.4 }));
  const zStop = (list, startZ, dir) => list.map(s => ({ ...s, s: Math.abs(s.z - startZ) })).sort((a, b) => a.s - b.s);
  for (const a of [-92, 92]) for (const off of [2.3, 6.4]) { lane([[a + off, 300], [a + off, far0]], zStop(nsStops(1, 0), 300, -1), 9, 11 + R() * 2); lane([[a - off, far0], [a - off, 300]], zStop(nsStops(-1, 0), far0, 1), 9, 11 + R() * 2); }
  // the avenue ends at the square, so its traffic turns
  const zA = Z[0]; { const inb = [[420, zA - 3.2], [14.4, zA - 3.2], ...bend(14.4, zA - 11.2, 8, Math.PI / 2, Math.PI), [6.4, far0]]; lane(inb, [{ k: 0, way: 'ew', s: 420 - 107 }, { k: 0, way: 'ew', s: 420 - 16.5 }, ...Z.slice(1).map((z, i) => ({ k: i + 1, way: 'ns', s: 420 - 14.4 + 12.6 + Math.abs(z + 11.4 - (zA - 11.2)) }))], 13, 10.5);
    // Stage the exercise once, while the lesson is loading. The incoming
    // lane runs straight north from the bend to far0. Prefer a car already
    // on this block. If it is empty, start a distant car in an open gap.
    const avenue = lanes.at(-1);
    CITY.startFollow = () => {
      const cars = avenue.cars, zero = avenue.len + far0;
      const nearby = cars.filter(c => c.kind !== 1 && c.s >= zero + 56 && c.s <= zero + 110);
      if (nearby.length) return nearby.sort((a, b) => a.s - b.s)[0];
      const car = cars.find(c => c.kind !== 1 && Math.abs(c.s - zero) > 260);
      const start = [72, 85, 98].map(d => zero + d).find(s => cars.every(c => Math.abs(c.s - s) > 26));
      if (!car || start == null) return null;
      car.s = start; car.v = 2; car.yaw = 0;
      return car;
    };
    const out = [[-6.4, far0], [-6.4, zA - 11.2], ...bend(-14.4, zA - 11.2, 8, 0, Math.PI / 2), [-420, zA - 3.2]]; lane(out, [...Z.slice(1).map((z, i) => ({ k: i + 1, way: 'ns', s: Math.abs(z - 11.4 - far0) })).sort((a, b) => a.s - b.s), { k: 0, way: 'ns', s: Math.abs(zA - 12 - far0) }, { k: 0, way: 'ew', s: Math.abs(zA - 11.2 - far0) + 12.6 + 92 - 14.4 - 16.5 }], 13, 10.5); }
  for (const [k, z] of Z.entries()) { const e = [-92, 0, 92]; lane([[-420, z + 3.2], [420, z + 3.2]], e.map(x => ({ k, way: 'ew', s: x - 16.5 + 420 })), k ? 8 : 10, 9.5); if (k) lane([[420, z - 3.2], [-420, z - 3.2]], e.map(x => ({ k, way: 'ew', s: 420 - x - 16.5 })).sort((a, b) => a.s - b.s), 8, 9.5); }
  lane([[-420, 55.2], [420, 55.2]], [], 7, 9); lane([[420, 48.8], [-420, 48.8]], [], 7, 9);
  for (const l of lanes) for (let i = 0; i < l.n; i++) { const kind = R() < .10 ? 1 : R() < .24 ? 2 : R() < .3 ? 3 : 0; l.cars.push({ s: (i + R() * .5) / l.n * l.len, v: l.speed * .7, kind, len: kind === 1 ? 11.4 : kind === 3 ? 5.6 : 4.5, id: V.add(kind) }); }
  V.finish(); CITY.cars = lanes.flatMap(l => l.cars);
  /* ----- people ----- */
  R = mulberry32(-2041697222);
  const crowd = cityCrowd(root, 170, R, blockX, blockZ); CITY.ready = Promise.all([CITY.ready, CITY_ART.ready]); // the loading picture waits for both
  /* ----- static batches ----- */
  { const m = add(new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), boxes.length)), M = new THREE.Matrix4(), c = new THREE.Color(); boxes.forEach(([x, y, z, w, h, dd, col], i) => { m.setMatrixAt(i, M.makeScale(w, h, dd).setPosition(x, y, z)); m.setColorAt(i, c.setHex(col)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }
  { const m = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 12), new THREE.MeshLambertMaterial(), cylinders.length)), M = new THREE.Matrix4(), c = new THREE.Color(); cylinders.forEach(([x, y, z, r, h, col], i) => { m.setMatrixAt(i, M.makeScale(r, h, r).setPosition(x, y, z)); m.setColorAt(i, c.setHex(col)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }
  { const m = add(new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 8), new THREE.MeshLambertMaterial(), cones.length)), M = new THREE.Matrix4(), c = new THREE.Color(); cones.forEach(([x, y, z, r, h, col], i) => { m.setMatrixAt(i, M.makeScale(r, h, r).setPosition(x, y, z)); m.setColorAt(i, c.setHex(col)); }); m.castShadow = true; m.frustumCulled = false; }
  glowLights(root, [...lamps.map(([x, y, z, s]) => [x, y, z, [1, .80, .52], s ? .7 : 3.2, 0, 0]), ...beacons.map(([x, y, z]) => [x, y, z, [1, .12, .08], 3, 0, 1]), ...Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4 + Math.PI / 8; return [Math.cos(a) * .66, .206, Math.sin(a) * .66, [1, .46, .13], .13, i / 8, 1]; })]);
  { // Pools of light under the street lamps. They lie on the ground itself, so they never cover a wheel or a shoe: one half on the road, the other 12 cm higher on the pavement.
    const real = lamps.filter(l => !l[3]), g = new THREE.PlaneGeometry(1, 1, 2, 1).rotateX(-Math.PI / 2), at = g.attributes.position, KERB = .5 / 15; // the kerb runs half a metre behind the lamp head
    const uv = g.attributes.uv, P = [], T = []; for (const i of [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4]) { const mid = at.getX(i) === 0; P.push(mid ? KERB : at.getX(i), P.length / 3 > 5 ? .125 : 0, at.getZ(i)); T.push(mid ? .5 + KERB : uv.getX(i), uv.getY(i)); }
    const split = new THREE.BufferGeometry(); split.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); split.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
    const pools = add(new THREE.InstancedMesh(split, new THREE.MeshBasicMaterial({ map: glowSpriteTex, color: 0xffc27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 }), real.length)), M = new THREE.Matrix4();
    real.forEach(([x, , z], i) => { const a = z < -50 ? CITY.xs.find(a => Math.abs(Math.abs(x - a) - 10.5) < .2) : undefined; pools.setMatrixAt(i, a === undefined ? M.makeScale(15, 0, 15).setPosition(x, .155, z) : M.makeScale(x > a ? 15 : -15, 1, 15).setPosition(x, .03, z)); }); // on the square everything is pavement
    pools.renderOrder = 902; pools.frustumCulled = false; DAY.listeners.push(p => { pools.material.opacity = p.lamps * .5; pools.visible = p.lamps > .04; });
  }
  /* ----- motion ----- */
  const red = new THREE.Color(0xff3a2e), amber = new THREE.Color(0xffb020), green = new THREE.Color(0x35e07a), off = new THREE.Color(0x1d2023), at = new V3(), dir = new V3(); let clock = 7, shown = '';
  CITY.phase = k => phase(clock, k);
  CITY.update = dt => {
    clock += dt; const sig = Z.map((_, k) => phase(clock, k)), key = sig.join();
    if (key !== shown) { shown = key; heads.forEach((h, i) => { const s = sig[h[3]], go = s === h[4], slow = s === h[4] + 'Y'; bulbs.setColorAt(i * 3, go || slow ? off : red); bulbs.setColorAt(i * 3 + 1, slow ? amber : off); bulbs.setColorAt(i * 3 + 2, go ? green : off); }); bulbs.instanceColor.needsUpdate = true; }
    for (const l of lanes) {
      l.cars.sort((a, b) => a.s - b.s); const n = l.cars.length;
      for (let i = 0; i < n; i++) {
        const c = l.cars[i], f = l.cars[(i + 1) % n]; let gap = f.s - c.s - (f.len + c.len) / 2; if (i === n - 1) gap += l.len; let vf = f.v;
        for (const st of l.stops) { const dS = st.s - c.s - c.len / 2; if (dS > -.5 && dS < gap && sig[st.k] !== st.way && dS > c.v * c.v / 11 - 1) { gap = dS; vf = 0; } }
        // intelligent-driver model: keep a time gap, brake smoothly, pull away gently
        // The subject of the tracking exercise drives at a practice pace.
        // It still obeys lights and the same following distance as traffic.
        const subject = L.cur?.id === 'follow' && L.st.car === c;
        const speed = !subject ? l.speed : L.st.gap == null ? 2 : lerp(6.5, 3.5, smoothstep(25, 65, L.st.gap));
        const want = 2 + Math.max(0, c.v * 1.25 + c.v * (c.v - vf) / 5.2), acc = 2 * (1 - (c.v / speed) ** 4 - (want / Math.max(.4, gap)) ** 2); c.brake = acc < -.7 || c.v < .3; c.v = Math.max(0, c.v + clamp(acc, -7, 2.2) * dt); c.s += c.v * dt;
      }
      for (const c of l.cars) { if (c.s > l.len) c.s -= l.len; let j = 1; while (j < l.L.length - 1 && l.L[j] < c.s) j++; const a = l.P[j - 1], b = l.P[j], u = (c.s - l.L[j - 1]) / (l.L[j] - l.L[j - 1]); at.lerpVectors(a, b, u); dir.subVectors(b, a); const yaw = Math.atan2(-dir.x, -dir.z); c.yaw = c.yaw == null ? yaw : c.yaw + wrapPi(yaw - c.yaw) * Math.min(1, dt * 7); c.x = at.x; c.z = at.z; V.place(c, at.x, at.z, c.yaw); }
    }
    V.flush(); crowd(dt, sig); town.update();
  };
  // Shadows of the towers on streets and pavements beyond the live map, and the dark line where walls meet the ground.
  SHADE.city.draw = g => { grove.shade(); g.clearRect(0, 0, g.canvas.width, g.canvas.height); paintCasters(g, g.canvas.width, CASTERS.city, SHADE.city.area.value); town.shadeWalls(); };
  SHADE.city.map.value = canvasTex(1024, 1024, SHADE.city.draw, { srgb: false, aniso: 1 }); SHADE.city.key = DAY.key;
  for (const s of ['wrapS', 'wrapT']) SHADE.city.map.value[s] = THREE.ClampToEdgeWrapping;
  add(contactSkirts(CASTERS.city, WORLD.height, .02));
  scene.add(root); return root;
}
/* Cars, buses, taxis and vans: painted bodies share one instanced set per shape. */
