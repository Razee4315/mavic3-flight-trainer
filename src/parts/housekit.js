/* ---------- house kit: walls with real openings, roofs with real eaves, balconies, windows, gardens ----------
   Work happens in frames { o, a, b, c, lee }: an origin and three unit axes, right, up and out of the surface in front of
   you. Static parts are collected as plain numbers per neighbourhood (KIT.zone) and material and become one mesh each;
   windows, frames and shutters are instances. Colours are given as the colour a surface should have in plain daylight.
   lee describes what hangs over a wall. It darkens the wall under the eaves, and lets the shader work out where the
   roof's shadow ends when the wall is too far from the aircraft for the live shadow map. */
const KIT = (() => {
const ORIGIN = { o: [0, 0, 0], a: [1, 0, 0], b: [0, 1, 0], c: [0, 0, 1], lee: null };
const at = ({ o, a, b, c }, u, v, w = 0) => [0, 1, 2].map(i => o[i] + a[i] * u + b[i] * v + c[i] * w);
const moved = (f, u, v, w = 0) => ({ ...f, o: at(f, u, v, w) });
const spun = (f, axis, r) => { const [p, q] = { a: ['b', 'c'], b: ['c', 'a'], c: ['a', 'b'] }[axis], C = Math.cos(r), S = Math.sin(r); return { ...f, [p]: f[p].map((v, i) => v * C + f[q][i] * S), [q]: f[q].map((v, i) => v * C - f[p][i] * S) }; };
const minus = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const unit = p => { const l = Math.hypot(...p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };

const KIT = { zone: 'valley', parts: new Map(), units: {}, stamps: {}, materials: null, small: false, lamps: [], pools: [], rnd: mulberry32(90210) };
{ // materials
  const lee = (sh, extra) => { // sunlight on a wall: eaves, balcony above, passing clouds; then what weather did to it
    Object.assign(sh.uniforms, { patchMap: { value: patchTex }, cloudMap: { value: cloudTex }, uCloud: DAY.cloud, uDrift: skyUniforms.uTime, toSun: { value: SUN_DIR } });
    sh.vertexShader = `attribute vec4 roof; attribute vec2 shelf; uniform vec3 toSun; uniform sampler2D cloudMap; uniform float uCloud, uDrift; varying vec4 vLee, vSpot;\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 spot = position, out_ = normal; vec2 my = vec2(0.);
        #ifdef USE_INSTANCING
          spot = (instanceMatrix*vec4(position,1.)).xyz; out_ = normalize(mat3(instanceMatrix)*normal); my = position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        #endif
        // How far along the wall and up the light travels before it passes the edge above.
        float run = 1./max(dot(toSun,out_),.03), fall = toSun.y*run;
        vLee = vec4(roof.x+my.x+roof.w*run*(toSun.x*out_.z-toSun.z*out_.x), roof.y-my.y-roof.w*fall, roof.z, shelf.y-my.y-shelf.x*fall);
        vSpot = vec4(spot, 1.-uCloud*textureLod(cloudMap,spot.xz/430.+uDrift*vec2(.0052,.0018),0.).r); }`);
    sh.fragmentShader = `#define SUN_MASK
      varying vec4 vLee, vSpot; uniform sampler2D patchMap; float sunMask = 1., sunCloud = 1.;\n` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { float g = min(vLee.y-vLee.z*abs(vLee.x), vLee.w); sunMask = clamp(g/max(fwidth(g),.05)+.5,0.,1.); sunCloud = vSpot.w; float along = vSpot.x+vSpot.z; ${extra} }`);
  };
  const dressed = (m, key, extra = '') => { const edit = m.onBeforeCompile; m.onBeforeCompile = sh => { edit(sh); lee(sh, extra); }; m.customProgramCacheKey = () => `kit-${key}-${m.normalMap ? 1 : 0}`; return m; };
  // Timber turns orange, brown and silver in patches and long streaks. Plaster keeps rain marks, roofs grow lichen.
  const timber = `vec3 age = texture2D(patchMap, vec2(along*1.7,vSpot.y*.15+along*.05)).rgb; diffuseColor.rgb *= .74+.52*age.r;
      float grey = dot(diffuseColor.rgb,vec3(.4,.45,.15)); diffuseColor.rgb = mix(diffuseColor.rgb, grey*vec3(1.16,1.06,.95), .5*smoothstep(.35,.95,age.g));`;
  const lime = `vec3 age = texture2D(patchMap, vec2(along*.5,vSpot.y*.09)).rgb; diffuseColor.rgb *= mix(vec3(.88,.87,.845), vec3(1.04,1.035,1.03), .5*age.r+.5*age.g);`;
  const lichen = `vec3 age = texture2D(patchMap, vSpot.xz*.31).rgb; diffuseColor.rgb *= mix(vec3(.80,.80,.82), vec3(1.18,1.14,1.10), age.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17,.175,.10), .34*smoothstep(.70,.98,age.b));`;
  // Trapezoid steel sheet, a rib every 20 cm: only its slope and roughness, colour comes from the vertices.
  const ribs = canvasTex(128, 4, (g, w, h) => { const im = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { const t = (i % w) / w * 5 % 1, n = t < .10 ? .55 : t > .40 && t < .50 ? -.55 : 0; im.data.set([128 + n * 127, 128, 120, 255], i * 4); } g.putImageData(im, 0, 0); }, { srgb: false });
  KIT.materials = {
    planks: dressed(surface('planks', { tint: [.97, 1.06, .93], relief: 1.2, matt: true }), 'timber', timber), boards: dressed(surface('boards', { relief: 1.2, matt: true }), 'timber', timber),
    plaster: dressed(surface('plaster', { tint: [1.05, 1, 1.02], relief: .8, matt: true }), 'lime', lime), stone: dressed(surface('stone', { relief: 1, matt: true }), 'stone'),
    tiles: dressed(surface('tiles', { relief: 1.1, matt: true }), 'lichen', lichen), slate: dressed(surface('slate', { relief: 1.2, matt: true }), 'lichen', lichen),
    gravel: dressed(new THREE.MeshLambertMaterial({ map: gravelPath, vertexColors: true }), 'lichen', lichen),
    ribbed: dressed(surface('', { maps: [null, ribs], relief: 1, matt: true }), 'ribbed', `vec3 streak = texture2D(patchMap, vec2(along*.55,vSpot.y*.045)).rgb; diffuseColor.rgb *= mix(vec3(.80,.78,.74), vec3(1.05), .5*streak.r+.5*streak.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20,.12,.07), .30*smoothstep(.80,1.,streak.b));`),
    trim: dressed(new THREE.MeshLambertMaterial({ vertexColors: true }), 'trim'),
    metal: dressed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .55, envMapIntensity: .95 }), 'metal'),
    lamp: new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: .5, emissive: 0xffc27a, emissiveIntensity: 0, vertexColors: true }),
    flora: new THREE.MeshLambertMaterial({ map: surfaceMaps(['./textures/village.webp'])[0], vertexColors: true, alphaTest: .5, side: THREE.DoubleSide }),
    unit: dressed(new THREE.MeshLambertMaterial({ vertexColors: true }), 'trim')
  };
  KIT.materials.flora.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n reflectedLight.directDiffuse += diffuseColor.rgb*.09*directionalLights[0].color;'); }; // petals and leaves let some light through
  DAY.listeners.push(p => { KIT.materials.lamp.emissiveIntensity = p.lamps * 3.2; });

  /* Glass over a room. The room is not modelled: the shader follows the sight line through the pane to curtains, walls,
     floor and a lamp, so near windows show depth as you fly past. Every window has its own seed: 40 percent are lit at
     night, curtains differ, and each casement hangs a little out of true, which is why real windows never mirror alike.
     pane: width, height, seed, kind (0 home, 1 leaded church glass, 2 large shop glazing, 3 dusty barn). */
  const uRoom = KIT.room = { value: new V3(.1, 0, 60) }; // daylight inside, lamps, and how far the modelled casements reach
  DAY.listeners.push(p => uRoom.value.set(p.hemi * (p.skyC[0] + p.skyC[1] + p.skyC[2]) * .055, p.lamps, uRoom.value.z));
  const glass = dressed(new THREE.MeshStandardMaterial({ roughness: .05, envMapIntensity: 1.9 }), 'pane'), base = glass.onBeforeCompile;
  glass.onBeforeCompile = sh => {
    base(sh); sh.uniforms.uRoom = uRoom;
    sh.vertexShader = 'attribute vec4 pane; varying vec4 vPane; varying vec3 vSight, vWood; varying vec2 vOn; attribute vec3 wood;\n' + sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      vPane = pane; vWood = wood; vOn = position.xy*pane.xy; { vec3 s = (instanceMatrix*vec4(position,1.)).xyz-cameraPosition; vSight = vec3(dot(s,normalize(instanceMatrix[0].xyz)),dot(s,normalize(instanceMatrix[1].xyz)),dot(s,normalize(instanceMatrix[2].xyz))); }`);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', () => `varying vec4 vPane; varying vec3 vSight, vWood; varying vec2 vOn; uniform vec3 uRoom; vec3 room = vec3(0.);
      float hash(float n) { return fract(sin(vPane.z*91.7+n*37.31)*4375.85); }
      void lookInside(inout vec4 diffuseColor) {
        vec2 half_ = vPane.xy*.5, in_ = vSight.xy/max(-vSight.z,.18*length(vSight)); float day = uRoom.x, night = uRoom.y; vec3 cloth = vec3(0.);
        if (vPane.w > .5 && vPane.w < 1.5) { // small diamonds in lead, some of them tinted
          vec2 d = vec2(vOn.x+vOn.y,vOn.x-vOn.y)*5.2, f = abs(fract(d)-.5); float px = max(fwidth(d.x),fwidth(d.y)), lead = smoothstep(.44-px,.46+px*.3,max(f.x,f.y))*min(1.,.3/px), hue = fract(sin(dot(floor(d),vec2(12.9,78.2)))*437.5);
          vec3 tint = hue < .10 ? vec3(.55,.16,.08) : hue < .18 ? vec3(.12,.26,.42) : hue < .26 ? vec3(.62,.44,.12) : vec3(.44,.47,.38);
          room = tint*(1.-.9*lead)*(day*.42+night*.55); diffuseColor.rgb = vec3(.02); return;
        }
        float big = step(1.5,vPane.w)*step(vPane.w,2.5), barn = step(2.5,vPane.w), lit = step(hash(1.), mix(.42,.62,big))*night*(1.-barn);
        // Walls, floor and ceiling of a room with the window somewhere in its front wall.
        vec3 lo = vec3(-1.2-1.2*hash(2.),-half_.y-mix(.95,.1,big),-3.2-1.5*big), hi = vec3(1.2+1.2*hash(3.),half_.y+.55,0.); lo.x -= big*2.; hi.x += big*2.;
        vec3 ray = vec3(in_,-1.), from_ = vec3(vOn,0.), wall = (mix(lo,hi,step(0.,ray))-from_)/ray; float t = min(wall.x,min(wall.y,wall.z)); vec3 hit = from_+ray*t;
        float side = t == wall.y ? (ray.y > 0. ? 1.15 : .45) : t == wall.x ? .8 : 1.; vec3 paint_ = mix(vec3(.62,.52,.38),vec3(.50,.47,.42),hash(4.));
        if (t != wall.y && hit.y < lo.y+.95+.8*step(.55,fract(hit.x*.41+hash(5.)))*step(t,wall.z+.01)) paint_ *= vec3(.34,.25,.18); // furniture along the walls
        if (big > .5 && t == wall.z) { vec2 f = vec2(fract(hit.x*.62+hash(9.)),(hit.y-lo.y)/(hi.y-lo.y)); paint_ *= f.y < .36 ? .55 : step(.18,f.x)*step(f.x,.72)*step(.52,f.y)*step(f.y,.80) > .5 ? .35+1.1*fract(sin(floor(hit.x*.62+hash(9.))*77.)*43.) : 1.; } // panelling and pictures
        vec3 lamp = vec3(mix(mix(lo.x,hi.x,.5),(floor(hit.x/1.9)+.5)*1.9,big),hi.y-.55,lo.z*.45); float away = dot(hit-lamp,hit-lamp);
        room = paint_*side*(day*.75/(1.+.55*t*t) + lit*vec3(1.75,.90,.34)*1.5/(.7+away)) * (1.-.75*barn);
        room += lit*vec3(3.2,2.,1.)*(1.-smoothstep(.10,.16,length(cross(normalize(ray),lamp-from_))))*(1.-big*.4); // the lamp itself
        if (vPane.w < .5) { // curtains hang just behind the glass
          vec2 q = vOn+in_*.07; float k = hash(6.), fold = .74+.26*sin(q.x*62.+3.*sin(q.y*2.+k*9.)), across = abs(q.x)/half_.x, up = q.y/half_.y, on;
          if (k < .42) on = step(.46+.30*smoothstep(-.9,.5,-up)*step(.2,k)+.02*sin(q.x*62.),across);            // drawn to the sides
          else if (k < .62) { on = step(up,-.02+.03*sin(q.x*40.))*.92; fold *= .86+.14*step(.5,fract(q.x*19.)); } // half curtain on a rod
          else if (k < .80) { on = .62; fold = .85+.15*sin(q.x*48.+2.*sin(q.y)); }                               // sheer, right across
          else on = step(.15+.9*hash(7.),up*.5+.5)*.95;                                                         // blind, part way down
          vec3 linen = mix(vec3(.74,.70,.60),vec3(.66,.60,.52),hash(8.)); cloth = linen*on*fold;
          room = room*(1.-on) + cloth*(lit*vec3(1.45,.76,.29)*.85); diffuseColor.rgb = cloth*.36+vec3(.003);
        } else diffuseColor.rgb = vec3(.012+.10*barn*texture2D(patchMap,vOn*.6).g);
        float edge = min(half_.x-abs(vOn.x),half_.y-abs(vOn.y)); room *= .35+.65*smoothstep(0.,.10,edge); diffuseColor.rgb *= .45+.55*smoothstep(0.,.10,edge);
      }
      void farBars(inout vec4 diffuseColor) { // beyond the reach of the modelled casements
        float eye = length(vFogRay); if (eye < uRoom.z*.8 || vPane.w > .5) return; vec2 half_ = vPane.xy*.5, a = abs(vOn); float px = eye*.0009, on = max(smoothstep(-px,px,a.x-half_.x+.056), smoothstep(-px,px,a.y-half_.y+.056));
        on = max(on, max(smoothstep(px,-px,a.x-.044), .8*smoothstep(px,-px,abs(a.y-half_.y*.33)-.011)*min(1.,.02/px))); on *= smoothstep(uRoom.z*.8,uRoom.z*.92,eye); diffuseColor.rgb = mix(diffuseColor.rgb, vWood*.62, on); room *= 1.-on; // .62: the reflection setting of the glass is higher
      }
      void main() {`).replace('#include <color_fragment>', '#include <color_fragment>\n lookInside(diffuseColor);\n farBars(diffuseColor);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += room;')
        .replace('#include <normal_fragment_maps>', `{ float leaf_ = vPane.w > 1.5 ? floor(vOn.x/1.4) : step(0.,vOn.x); vec3 n = inverseTransformDirection(normal,viewMatrix), a = vec3(n.z,0.,-n.x);
          normal = normalize(normal+(viewMatrix*vec4(a*(hash(11.+leaf_)-.5)*.030+vec3(0.,(hash(17.+leaf_)-.5)*.024,0.)+a*.004*sin(vOn.y*9.+hash(3.)*6.),0.)).xyz); }`);
  };
  KIT.materials.glass = glass;
}

/* ---------- drawing ---------- */
const MEAN = { gravel: [.413, .396, .338], planks: [.120, .074, .044], boards: [.081, .059, .044], plaster: [.410, .367, .351], tiles: [.254, .186, .129], slate: [.288, .248, .187], stone: [.273, .228, .148] };
const SCALE = { ...SURF_TILE, gravel: 2, ribbed: 1, planks: 2.7, tiles: 3.5 }; // logs 20 cm high, roof tiles 32 cm wide
const CALM = { planks: .34, boards: .26, tiles: .22 }; // the film curve adds colour of its own
const inkOf = {}; // '#rrggbb' as a surface should look -> multiplier for its photograph
const ink = (k, hex) => inkOf[k + hex] ||= new THREE.Color(hex).toArray().map((v, i, c) => lerp(v, c[0] * .4 + c[1] * .45 + c[2] * .15, CALM[k] || 0) / (MEAN[k]?.[i] || 1));
const PLAIN = [1, 1, 1], tinted = (k, hex, by = 1) => { const c = Array.isArray(hex) ? hex : hex ? ink(k, hex) : PLAIN; return by === 1 ? c : c.map(v => v * by); };
const vary = (amount = .12) => 1 + (KIT.rnd() - .5) * 2 * amount;
const fine = draw => { const was = KIT.small; KIT.small = true; draw(); KIT.small = was; }; // small things nobody can make out from far away
function bucket(k) { const key = `${KIT.zone}/${KIT.small ? 'fine ' : ''}${k}`; if (!KIT.parts.has(key)) KIT.parts.set(key, { k, zone: KIT.zone, fine: KIT.small, p: [], n: [], u: [], c: [], r: [], s: [], i: [] }); return KIT.parts.get(key); }
function leeAt(lee, P) { // [along, below the roof edge, its slope, its reach], [reach of a balcony above, height to it]
  if (!lee) return [0, 99, 0, 0, 0, 99, 1];
  const d = minus(P, lee.o), u = dot(d, lee.a), y = d[1], deck = lee.decks.reduce((n, s) => s.y - y > .02 && s.y - y < n.y && Math.abs(u - s.u) < s.half + .01 ? { y: s.y - y, dep: s.dep } : n, { y: 99, dep: 0 });
  const roof = (lee.top - lee.k * Math.abs(u) - y) / 1.7, sky = 1 - lee.dim * (1 - clamp(roof, 0, 1) ** .8), shelf = .58 + .42 * clamp(deck.y / 1.7, 0, 1), ground = .70 + .30 * clamp(y / .8, 0, 1);
  return [u, lee.edge - lee.k * Math.abs(u) - y, lee.k, lee.over, deck.dep, deck.y, sky * shelf * ground];
}
function vertex(b, f, P, N, uv, shade, tint) {
  const l = leeAt(f.lee, P), s = shade * l[6]; b.p.push(P[0], P[1], P[2]); b.n.push(N[0], N[1], N[2]); b.u.push(uv[0], uv[1]); b.c.push(tint[0] * s, tint[1] * s, tint[2] * s);
  b.r.push(l[0], f.inset ? -99 : l[1], l[2], l[3]); b.s.push(l[4], l[5]); return b.p.length / 3 - 1; // inset: the sides of an opening, taken as shaded when far away
}
/* Four corners: start, along, up, far. shade darkens each of them. */
function quad(k, f, P, uv, tint, shade = [1, 1, 1, 1], N = unit(cross(minus(P[1], P[0]), minus(P[2], P[0])))) {
  const b = bucket(k), i = P.map((p, j) => vertex(b, f, p, N, uv[j], shade[j], tint)); b.i.push(i[0], i[1], i[2], i[2], i[1], i[3]);
}
// Rectangle in the plane of a frame, texture in metres. turn lays the boards the other way.
function sheet(k, f, u0, u1, v0, v1, w, hex, { shade, turn = false, by = 1 } = {}) {
  const T = SCALE[k] || 1, m = (u, v) => turn ? [v / T, u / T] : [u / T, v / T];
  quad(k, f, [at(f, u0, v0, w), at(f, u1, v0, w), at(f, u0, v1, w), at(f, u1, v1, w)], [m(u0, v0), m(u1, v0), m(u0, v1), m(u1, v1)], tinted(k, hex, by), shade);
}
/* Box centred at u, v, w. Wood grain follows its longest side and stays within one board of the photograph.
   skip leaves out faces nobody sees: letters a b c for the positive sides, A B C for the negative ones. */
function box(k, f, u, v, w, su, sv, sw, hex, { by = 1, skip = '', shade = 1 } = {}) {
  const o = at(f, u, v, w), t = tinted(k, hex, by), T = SCALE[k] || 1, r = KIT.rnd, off = r(), row = (r() * 8 | 0);
  const { a, b, c } = f, neg = p => [-p[0], -p[1], -p[2]];
  for (const [name, n, sn, e, se, g, sg] of [['c', c, sw, a, su, b, sv], ['C', neg(c), sw, neg(a), su, b, sv], ['a', a, su, neg(c), sw, b, sv], ['A', neg(a), su, c, sw, b, sv], ['b', b, sv, a, su, neg(c), sw], ['B', neg(b), sv, a, su, c, sw]]) {
    if (skip.includes(name)) continue;
    const s = [0, 1, 2].map(i => o[i] + n[i] * sn / 2 - e[i] * se / 2 - g[i] * sg / 2), along = s.map((q, i) => q + e[i] * se), up = s.map((q, i) => q + g[i] * sg), far = along.map((q, i) => q + g[i] * sg);
    const wide = se >= sg, W = Math.min(se, sg), uv = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => {
      const x = i * se / T, y = j * sg / T, l = wide ? x : y, q = wide ? y : x;
      if (k === 'boards') return [(W <= .22 ? .0605 + .1113 * row + (.1113 - W / T) / 2 : off) + q, off + l];
      if (k === 'planks') return [off + l, (W / T <= .077 ? .961 - .0769 * (row + 1) + (.0769 - W / T) / 2 : off) + q];
      return [off + x, off + y];
    });
    const dn = shade * (name === 'B' && f.b[1] > .9 ? .6 : 1); quad(k, f, [s, along, up, far], uv, t, [dn, dn, dn, dn], n);
  }
}
/* A turned shape around the up axis of a frame: profile of [radius, height]. */
function lathe(k, f, profile, n, hex, { by = 1, shade = () => 1, from = 0, sweep = Math.PI * 2 } = {}) {
  const b = bucket(k), t = tinted(k, hex, by), T = SCALE[k] || 1; let run = 0;
  for (let j = 1; j < profile.length; j++) {
    const [r0, y0] = profile[j - 1], [r1, y1] = profile[j], len = Math.hypot(r1 - r0, y1 - y0), nr = (y1 - y0) / len, ny = (r0 - r1) / len, first = b.p.length / 3;
    for (let i = 0; i <= n; i++) { const q = from + i / n * sweep, x = Math.cos(q), z = -Math.sin(q), d = [0, 1, 2].map(m => f.a[m] * x + f.c[m] * z), N = d.map((v, m) => v * nr + f.b[m] * ny), wide = Math.max(r0, r1) * sweep * i / n / T; vertex(b, f, at(f, x * r0, y0, z * r0), N, k === 'planks' ? [run / T, wide] : [wide, run / T], shade(y0), t); vertex(b, f, at(f, x * r1, y1, z * r1), N, k === 'planks' ? [(run + len) / T, wide] : [wide, (run + len) / T], shade(y1), t); }
    for (let i = 0; i < n; i++) { const p = first + i * 2; if (r0 > 0) b.i.push(p, p + 2, p + 1); if (r1 > 0) b.i.push(p + 1, p + 2, p + 3); } run += len;
  }
}
// Round bar between two points; closed ends if caps.
function rod(k, P, Q, r0, r1, n, hex, o = {}) {
  const b = unit(minus(Q, P)), L = Math.hypot(...minus(Q, P)), a = unit(cross(Math.abs(b[1]) > .9 ? [0, 0, 1] : [0, 1, 0], b)), c = cross(a, b), f = { o: P, a, b, c, lee: o.lee || null };
  lathe(k, f, o.caps ? [[0, 0], [r0, 0], [r1, L], [0, L]] : [[r0, 0], [r1, L]], n, hex, o);
}
/* Leaves and flowers from the atlas: 0, 1 red geraniums (upright, hanging), 2 leaves, 3 pink, 4 vine, 5 lavender, 6 daisies, 7 grass.
   The normal leans up and outward so sun rolls over the whole bank instead of each card. */
function card(f, u, v, w, size, tall, cell, { by = 1, low = .55, N, tint = PLAIN } = {}) {
  const x = (cell % 4) * .25 + .004, y = .75 - (cell >> 2) * .25 + .004, e = .242, d = size / 2, n = N || unit([0, 1, 2].map(i => f.b[i] * .75 + f.c[i] * .65)), flip = KIT.rnd() < .5 ? [e, 0] : [0, e];
  quad('flora', { ...f, lee: null }, [at(f, u - d, v, w), at(f, u + d, v, w), at(f, u - d, v + tall, w), at(f, u + d, v + tall, w)], [[x + flip[0], y], [x + flip[1], y], [x + flip[0], y + e], [x + flip[1], y + e]], tint.map(t => t * by), [low, low, 1, 1], n);
}

/* ---------- windows ---------- */
function stamp(name, f, u, v, w, sx, sy, tint, pane) {
  const P = at(f, u, v, w), l = leeAt(f.lee, P), list = KIT.units[name] ||= { m: [], c: [], r: [], s: [], pane: [] };
  list.m.push(f.a[0] * sx, f.a[1] * sx, f.a[2] * sx, 0, f.b[0] * sy, f.b[1] * sy, f.b[2] * sy, 0, ...f.c, 0, ...P, 1); list.c.push(...tint.map(t => t * l[6])); list.r.push(l[0], l[1], l[2], l[3]); list.s.push(l[4], l[5]); if (pane) list.pane.push(...pane);
}
function cast(draw) { // builds one shape at the origin, to be stamped many times
  const zone = KIT.zone; KIT.zone = 'shape'; draw(); const b = KIT.parts.get('shape/unit'); KIT.parts.delete('shape/unit'); KIT.zone = zone;
  const g = new THREE.BufferGeometry(); for (const [n, q, s] of [['position', b.p, 3], ['normal', b.n, 3], ['color', b.c, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(q, s)); return g.setIndex(b.i);
}
const CASEMENT = [.92, 1.16];
{
  const [w, h] = CASEMENT, bar = (u, v, su, sv, d = .055, y = 1) => box('unit', ORIGIN, u, v, d / 2, su, sv, d, null, { skip: 'C', by: y });
  KIT.stamps.casement = cast(() => { for (const s of [-1, 1]) { bar(s * (w / 2 - .028), 0, .056, h); bar(0, s * (h / 2 - .028), w, .056); bar(s * .215, h * .165, .37, .022, .03, .92); bar(s * .215, -h * .165, .37, .022, .03, .92); } bar(0, 0, .088, h, .068, 1.04); });
  KIT.stamps.frame = cast(() => { for (const s of [-1, 1]) bar(s * .53, 0, .14, h + .06, .05); bar(0, h / 2 + .08, 1.32, .15, .06); bar(0, -h / 2 - .06, 1.38, .09, .085, .9); });
  KIT.stamps.shutter = cast(() => { for (const s of [-1, 1]) { bar(s * .205, 0, .06, 1.2, .034); bar(0, s * .56, .35, .08, .034); } bar(0, .02, .35, .06, .034); box('unit', ORIGIN, 0, 0, .006, .36, 1.1, .008, null, { skip: 'CabAB', by: .42 }); for (let i = 0; i < 14; i++) { const y = -.49 + i * .0755; if (Math.abs(y - .02) > .045) quad('unit', ORIGIN, [[-.178, y - .024, .030], [.178, y - .024, .030], [-.178, y + .040, .010], [.178, y + .040, .010]], [[0, 0], [0, 0], [0, 0], [0, 0]], PLAIN, [1.05, 1.05, .72, .72]); } });
}
const glassOn = (f, u, v, w, h, out, kind = 0, wood = PLAIN) => stamp('glass', f, u, v, out, w, h, wood, [w, h, KIT.rnd() * 97, kind]);
/* The hole in the wall, seen from outside: a list of points, anticlockwise. in_ draws a splayed opening closer together. */
function outline({ u, y, w, h, arch }, in_ = 0) {
  const r = w / 2 - in_, y0 = y + in_, y1 = y + h - (arch ? w / 2 : in_), P = [[u - r, y0], [u + r, y0], [u + r, y1]];
  if (arch) for (let i = 1; i < 10; i++) P.push([u + r * Math.cos(i * Math.PI / 10), y1 + r * Math.sin(i * Math.PI / 10)]);
  P.push([u - r, y1]); return P;
}
function reveal(k, f, hole, out, depth, hex, splay = 0) {
  const P = outline(hole), Q = outline(hole, splay), T = SCALE[k] || 1; let run = 0; f = { ...f, inset: true };
  P.forEach((p, i) => { const n = (i + 1) % P.length, q = P[n], L = Math.hypot(q[0] - p[0], q[1] - p[1]), up = Math.max(0, (q[0] - p[0]) / L), dn = Math.max(0, (p[0] - q[0]) / L), s = .80 + .15 * up - .34 * dn;
    quad(k, f, [at(f, ...p, out), at(f, ...q, out), at(f, ...Q[i], out - depth), at(f, ...Q[n], out - depth)], [[run / T, 0], [(run + L) / T, 0], [run / T, depth / T], [(run + L) / T, depth / T]], tinted(k, hex), [s, s, s * .62, s * .62]); run += L; });
}
/* A stretch of wall from y0 up to top, a height or a function of u, with openings cut out of it. */
function wall(k, f, u0, u1, y0, top, holes, out, hex, { step = 1.1 } = {}) {
  const topAt = typeof top === 'function' ? top : () => top, headAt = (h, u) => h.arch ? h.y + h.h - h.w / 2 + Math.sqrt(Math.max(0, (h.w / 2) ** 2 - (u - h.u) ** 2)) : h.y + h.h, cuts = [u0, u1];
  if (typeof top === 'function') cuts.push(0); for (const s of f.lee?.decks || []) cuts.push(s.u - s.half, s.u + s.half);
  for (const h of holes) { cuts.push(h.u - h.w / 2, h.u + h.w / 2); if (h.arch) for (let i = 1; i < 10; i++) cuts.push(h.u - h.w / 2 * Math.cos(i * Math.PI / 10)); }
  const us = cuts.filter(u => u > u0 - 1e-6 && u < u1 + 1e-6).sort((p, q) => p - q), T = SCALE[k] || 1, t = tinted(k, hex);
  const piece = (a, b, la, lb, ha, hb) => { const n = Math.max(1, Math.ceil((Math.max(ha - la, hb - lb)) / step)); if (ha - la < .003 && hb - lb < .003) return;
    for (let i = 0; i < n; i++) { const p = [lerp(la, ha, i / n), lerp(lb, hb, i / n), lerp(la, ha, (i + 1) / n), lerp(lb, hb, (i + 1) / n)]; quad(k, f, [at(f, a, p[0], out), at(f, b, p[1], out), at(f, a, p[2], out), at(f, b, p[3], out)], [[a / T, p[0] / T], [b / T, p[1] / T], [a / T, p[2] / T], [b / T, p[3] / T]], t, undefined, f.c); } };
  for (let i = 1; i < us.length; i++) {
    const a = us[i - 1], b = us[i]; if (b - a < .002) continue; let la = y0, lb = y0;
    for (const h of holes.filter(h => Math.abs((a + b) / 2 - h.u) < h.w / 2).sort((p, q) => p.y - q.y)) { piece(a, b, la, lb, h.y, h.y); la = headAt(h, a); lb = headAt(h, b); }
    piece(a, b, la, lb, topAt(a), topAt(b));
  }
}
/* What fills an opening: glass, casement, sill and, by style, a timber frame, shutters or painted stonework. */
function fill(k, f, hole, out, { wood = '#7a5230', depth = .16, frame = null, shutters = null, paint = false, sill = '#a9a498', wallInk, ajar = 0 } = {}) {
  const { u, y, w, h } = hole, m = y + h / 2, sx = w / CASEMENT[0], sy = h / CASEMENT[1], tone = tinted('trim', wood, vary(.10));
  reveal(k, f, hole, out, depth, wallInk); glassOn(f, u, m, w, h, out - depth + .012, 0, tone); stamp('casement', f, u, m, out - depth + .02, sx, sy, tone);
  if (sill) box('trim', f, u, y - .02, out + .02, w + .12, .05, .16, sill, { skip: 'C' });
  if (frame) stamp('frame', f, u, m, out - .012, sx, sy, tinted('trim', frame, vary(.08)));
  if (shutters) for (const s of [-1, 1]) stamp('shutter', spun(moved(f, u + s * (w / 2 + .255 + (frame ? .13 : .02)), m, out + .01), 'b', -s * (.03 + ajar * KIT.rnd())), 0, 0, 0, 1, sy * 1.0, tinted('trim', shutters, vary(.07)));
  if (paint) { const W = w * 1.44 / .92, H = h * 2.08 / 1.16, y0 = y - .30 * h / 1.16; quad('flora', f, [at(f, u - W / 2, y0, out + .006), at(f, u + W / 2, y0, out + .006), at(f, u - W / 2, y0 + H, out + .006), at(f, u + W / 2, y0 + H, out + .006)], [[.5, 0], [.75, 0], [.5, .359], [.75, .359]], PLAIN, [1, 1, 1, 1], f.c); }
}
/* Plank door with rails, a small light in the upper half, handle and a stone step. */
function door(k, f, hole, out, { leaf = '#6b4426', wallInk, steps = 1, depth = .2, light = true, frame = '#8c6a48' } = {}) {
  const { u, y, w, h, arch } = hole, z = out - depth; if (arch) reveal(k, f, hole, out, depth, wallInk); else reveal('boards', f, hole, out + .03, depth + .03, frame);
  box('boards', f, u, y + h / 2, z - .02, w, h, .05, leaf, { skip: 'CabAB', by: 1.05 });
  fine(() => { for (const v of [.16, 1.02, h - (arch ? .52 : .14)]) box('boards', f, u, y + v, z + .02, w - .06, .16, .035, leaf, { skip: 'C', by: .9 }); });
  if (light) { box('trim', f, u, y + 1.52, z + .015, .40, .52, .04, leaf, { skip: 'C', by: .8 }); glassOn(f, u, y + 1.52, .32, .44, z + .038); }
  if (!arch) for (const s of [-1, 1]) box('boards', f, u + s * (w / 2 + .05), y + h / 2 + .03, out + .012, .13, h + .10, .05, frame, { skip: 'C' }); if (!arch) box('boards', f, u, y + h + .06, out + .02, w + .34, .15, .07, frame, { skip: 'C' });
  fine(() => { box('metal', f, u + w / 2 - .11, y + 1.02, z + .05, .028, .20, .02, '#2c2a28'); box('metal', f, u + w / 2 - .15, y + 1.06, z + .075, .12, .022, .022, '#2c2a28'); });
  for (let i = 0; i < steps; i++) { const s = steps - i; box('stone', f, u, y - .02 - .15 * i - .15, out + .18 + .30 * i, w + .5 + .36 * i, .30, .52 + .3 * i, '#8d877c', { skip: 'B', by: 1 + .06 * s }); }
}
function lantern(f, u, y, out, pool = true) { KIT.lamps.push(at(f, u, y, out + .15)); if (pool) KIT.pools.push(moved(f, u, y - .1, out + .03)); fine(() => { box('metal', f, u, y + .16, out + .06, .03, .03, .16, '#1d1c1b'); box('metal', f, u, y + .15, out + .15, .15, .03, .15, '#1d1c1b'); box('lamp', f, u, y + .03, out + .15, .10, .18, .10, null); box('metal', f, u, y - .07, out + .15, .13, .02, .13, '#1d1c1b'); }); }

/* ---------- roofs, balconies, everything around a house ---------- */
/* H is the house frame: origin on the ground in the middle, a across, c along the ridge, front gable at -c.
   Two slopes with boarded undersides, rafters, purlins with carved ends, verge boards, gutters and ridge. */
function roof(H, { w, d, h, rise, over = 1.25, gab = over * .92, skin = 'tiles', hex = '#8a5f4a', wood = '#7a5a40', under = '#6e5138', gutter = '#5d5148', guard = true, purlins = [.5, .94], rafter = .82, caps = true }) {
  const slopes = [], pitch = Math.atan2(rise, w / 2), C = Math.cos(pitch), L = (w / 2 + over) / C, len = d + 2 * gab, lift = .24, e = over / C, slate = skin === 'slate';
  for (const q of [-1, 1]) {
    const up = [0, 1, 2].map(i => -H.a[i] * q * C + H.b[i] * Math.sin(pitch)), out = [0, 1, 2].map(i => H.a[i] * q * Math.sin(pitch) + H.b[i] * C), S = { o: at(H, q * (w / 2 + over), h + rise + lift - L * Math.sin(pitch)), a: cross(up, out), b: up, c: out, lee: null, len, L }; slopes.push(S);
    const nu = Math.max(3, Math.round(len / 3)), nv = 3, wob = (i, j) => slate && i && i < nu ? .035 * Math.sin(i * 2.3 + q) * (j / nv) - .05 * Math.sin(Math.PI * i / nu) * (j / nv) : 0, tone = Array.from({ length: (nu + 1) * (nv + 1) }, (_, i) => vary(.10) * lerp(.90, 1.04, Math.floor(i / (nu + 1)) / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const u = [i, i + 1, i, i + 1], v = [j, j, j + 1, j + 1], T = SCALE[skin]; quad(skin, S, u.map((m, n) => at(S, (m / nu - .5) * len, v[n] / nv * L, wob(m, v[n]))), u.map((m, n) => [(m / nu - .5) * len / T + q * .37, v[n] / nv * L / T]), tinted(skin, hex), u.map((m, n) => tone[v[n] * (nu + 1) + m]), out); }
    // Undersides: only the parts that stick out, lit from the ground at the edge and dark against the wall.
    const D = spun(S, 'a', Math.PI), dark = (a, b) => [a, a, b, b]; // faces down; its up axis runs back to the eave
    quad('boards', D, [at(S, len / 2, 0, -.09), at(S, -len / 2, 0, -.09), at(S, len / 2, e + .25, -.09), at(S, -len / 2, e + .25, -.09)], [[0, len / 2], [0, 0], [(e + .25) / 2, len / 2], [(e + .25) / 2, 0]], tinted('boards', under, 1.5), dark(.95, .50));
    for (const s of [-1, 1]) { const a = s * len / 2, b = s * (d / 2 - .1), P = s > 0 ? [at(S, a, 0, -.095), at(S, b, 0, -.095), at(S, a, L, -.095), at(S, b, L, -.095)] : [at(S, b, 0, -.095), at(S, a, 0, -.095), at(S, b, L, -.095), at(S, a, L, -.095)]; quad('boards', D, P, [[0, 0], [0, gab / 2], [L / 2, 0], [L / 2, gab / 2]], tinted('boards', under, 1.5), s > 0 ? [.95, .52, .85, .45] : [.52, .95, .45, .85]); }
    if (rafter) fine(() => { for (let i = 0, n = Math.round(d / rafter); i <= n; i++) box('boards', S, (i / n - .5) * (d - .3), (e + .1) / 2 + .02, -.17, .10, e + .1, .15, wood, { skip: 'cb', by: vary(.15), shade: .80 }); });
    for (const s of [-1, 1]) {
      if (rafter) box('boards', S, s * (len / 2 - .32), L / 2, -.17, .11, L - .1, .15, wood, { skip: 'cb', shade: .84, by: vary() }); // the last rafter carries the overhang
      box('boards', S, s * (len / 2 + .015), L / 2 - .01, -.09, .045, L + .06, .24, wood, { by: vary(.1) * 1.05 }); box(skin, S, s * (len / 2 - .02), L / 2, .014, .20, L + .04, .06, hex, { by: .92, skip: 'C' });
    }
    box('boards', S, 0, -.012, -.09, len, .035, .15, wood, { by: .95 });
    if (gutter) fine(() => { // half round, hung under the tile edge, with a swan neck back to the wall
      const G = { o: at(S, 0, -.085, -.06), a: S.a, b: [0, 1, 0], c: unit([out[0], 0, out[2]]), lee: null }, t = tinted('metal', gutter), ends = [-len / 2 + .05, len / 2 - .05], eave = h + rise + lift - L * Math.sin(pitch);
      for (let i = 0; i < 6; i++) for (const inside of [0, 1]) { const p = [i, i + 1].map(n => [-Math.sin(n * Math.PI / 6) * .078, -Math.cos(n * Math.PI / 6) * .078]), u = inside ? [ends[1], ends[0]] : ends; quad('metal', G, [0, 1, 2, 3].map(n => at(G, u[n % 2], ...p[n >> 1])), [[0, 0], [0, 0], [0, 0], [0, 0]], t, Array(4).fill(inside ? .35 : .9)); }
      const z = q * (d / 2 - .14), A = at(H, q * (w / 2 + over + .02), eave - .13, z), B = at(H, q * (w / 2 + .15), eave - .62, z), Z = at(H, q * (w / 2 + .15), .12, z);
      rod('metal', A, B, .045, .045, 6, gutter); rod('metal', B, Z, .045, .045, 6, gutter, { shade: () => .85 }); for (const y of [.8, 2.4, eave - 1.1]) box('metal', H, q * (w / 2 + .12), y, z, .16, .03, .12, gutter, { by: .8 });
    });
    if (guard) { const v = .85; rod('boards', at(S, -len / 2 + .3, v, .17), at(S, len / 2 - .3, v, .17), .062, .055, 7, '#6d5a48', { caps: true }); fine(() => { for (let i = 0, n = Math.round(len / 1.7); i <= n; i++) box('metal', S, (i / n - .5) * (len - 1), v - .06, .08, .03, .10, .22, '#3b3632'); }); }
    for (const t of purlins) for (const s of [-1, 1]) { const px = q * t * w / 2, py = h + rise * (1 - t) - .02, m = gab - .10; box('boards', H, px, py, s * (d / 2 + m / 2), .19, .25, m, wood, { by: vary(.12), shade: .92 }); fine(() => { box('boards', H, px, py - .20, s * (d / 2 + m * .30), .17, .17, m * .62, wood, { by: vary(.12) * .9, shade: .78 }); box('boards', H, px, py - .345, s * (d / 2 + m * .15), .15, .13, m * .32, wood, { by: .85, shade: .66 }); }); }
  }
  if (purlins.length) for (const s of [-1, 1]) { const m = gab - .10; box('boards', H, 0, h + rise - .02, s * (d / 2 + m / 2), .21, .28, m, wood, { shade: .88 }); box('boards', H, 0, h + rise - .24, s * (d / 2 + m * .3), .18, .20, m * .62, wood, { shade: .72 }); }
  const top = h + rise + lift;
  if (slate) for (const q of [-1, 1]) { const R = spun(moved(H, q * .10, top - .015, 0), 'c', -q * pitch); box('boards', R, 0, .03, 0, .26, .035, len + .04, '#8d857a', { by: vary(.06) }); }
  else if (caps) fine(() => { const n = Math.round(len / .42), r = .135; for (let i = 0; i < n; i++) { const f = spun(moved(H, 0, top - .05, (i / n - .5) * len), 'a', Math.PI / 2 + .035); lathe(skin, { ...f }, [[r, 0], [r * .92, len / n + .05]], 6, hex, { by: vary(.12), from: 0, sweep: Math.PI }); } });
  return slopes; // for whatever else stands on the roof
}
/* Solid board front with cut-outs, on joists and brackets, with an unbroken bank of flowers along the rail. */
function balcony(f, { u0, u1, y, dep = 1.15, wood = '#7c5836', posts = [], flowers = 0, holes = true, ends = [true, true], brackets = true, tall = .98 }) {
  const len = u1 - u0, m = (u0 + u1) / 2, G = { ...f, lee: null }, F = { ...f, lee: { ...f.lee, o: at(f, 0, 0, dep), over: Math.max(.05, f.lee.over - dep), decks: [], top: f.lee.top + .8 } }; // the front stands almost at the drip line
  box('boards', f, m, y - .035, dep / 2, len, .07, dep, wood, { by: .9, skip: 'C' });
  if (brackets) for (let i = 0, n = Math.max(1, Math.round(len / 1.5)); i <= n; i++) { const u = u0 + .16 + i * (len - .32) / n; box('boards', G, u, y - .17, dep / 2, .14, .19, dep + .06, wood, { by: vary(.12), shade: .62, skip: 'C' }); fine(() => box('boards', G, u, y - .34, dep * .28, .13, .16, dep * .56, wood, { shade: .5, skip: 'C' })); }
  const rail = (R, len, inner) => { // boards of slightly different age, pointed at the foot
    const n = Math.max(2, Math.round(len / .165)), s = len / n;
    for (let i = 0; i < n; i++) { const a = -len / 2 + i * s + .004, b = a + s - .002, c = (a + b) / 2, t = tinted('boards', wood, vary(.20)), g = .0605 + .1113 * (KIT.rnd() * 8 | 0), v = KIT.rnd(), U = (x, y) => [g + (x - a) / 2, v + y / 2], z = .018 + .006 * KIT.rnd();
      quad('boards', R, [at(R, a, -.06, z), at(R, b, -.06, z), at(R, a, tall - .1, z), at(R, b, tall - .1, z)], [U(a, 0), U(b, 0), U(a, .9), U(b, .9)], t, [.92, .92, 1.04, 1.04], R.c);
      quad('boards', R, [at(R, c - .02, -.17, z), at(R, c + .02, -.17, z), at(R, a, -.06, z), at(R, b, -.06, z)], [U(c, 0), U(c, 0), U(a, .1), U(b, .1)], t, [.8, .8, .92, .92], R.c);
      if (holes && i % 3 === 1 && i < n - 1) fine(() => { const k = [.012, .012, .010]; for (const [hy, hw, hh] of [[.42, .035, .10], [.56, .055, .07]]) quad('trim', R, [at(R, b - hw, hy, z + .006), at(R, b + .004, hy - hh * .7, z + .006), at(R, b + .004, hy + hh, z + .006), at(R, b + hw + .008, hy, z + .006)], [[0, 0], [0, 0], [0, 0], [0, 0]], k, undefined, R.c); }); }
    quad('boards', R, [at(R, len / 2, -.06, 0), at(R, -len / 2, -.06, 0), at(R, len / 2, tall - .1, 0), at(R, -len / 2, tall - .1, 0)], [[0, 0], [len / 2, 0], [0, .5], [len / 2, .5]], tinted('boards', wood), [.4, .4, .6, .6]);
    quad('boards', R, [at(R, -len / 2, -.06, .010), at(R, len / 2, -.06, .010), at(R, -len / 2, tall - .1, .010), at(R, len / 2, tall - .1, .010)], [[0, 0], [len / 2, 0], [0, .5], [len / 2, .5]], tinted('boards', wood), [.22, .22, .22, .22]); // darkness behind the joints
    box('boards', R, 0, tall - .035, .01, len + .05, .07, .14, wood, { by: 1.08 }); box('boards', R, 0, .045, .035, len, .09, .035, wood, { by: .9, skip: 'C' }); };
  rail(moved(F, m, y, dep), len);
  for (const s of [-1, 1]) if (ends[(s + 1) / 2]) rail(moved(spun({ ...G, o: at(G, s < 0 ? u0 : u1, y, dep / 2) }, 'b', s * Math.PI / 2), 0, 0, 0), dep);
  for (const u of posts) { const top = f.lee.top - f.lee.k * Math.abs(u) - f.lee.fall * dep - y - .05; box('boards', G, u, y + top / 2, dep - .02, .13, top, .13, wood, { shade: .8, by: vary() }); for (const s of [-1, 1]) if (u + s * .3 > u0 && u + s * .3 < u1) box('boards', spun(moved(G, u + s * .22, y + top - .26, dep - .02), 'c', s * .8), 0, 0, 0, .09, .62, .09, wood, { shade: .68 }); }
  if (flowers) geraniums(F, u0 + .1, u1 - .1, y + tall - .02, dep + .10, flowers);
}
function geraniums(f, u0, u1, y, w, kind = 1) { // kind 1 red, 2 red and pink
  const r = KIT.rnd, n = Math.round((u1 - u0) * 15), G = { ...f, lee: null };
  box('boards', G, (u0 + u1) / 2, y - .07, w + .03, u1 - u0, .15, .17, '#4d3a2a', { shade: .8 });
  for (let i = 0; i < n; i++) {
    const u = lerp(u0, u1, (i + r()) / n), hang = r() < .45, s = .34 + .16 * r(), c = r() < .16 ? 2 : kind === 2 && r() < .45 ? 3 : hang ? 1 : 0, F = spun(spun(moved(G, u, y + (hang ? -.30 : -.06) + .05 * Math.sin(u * 2.1), w + (hang ? .14 : .02) + .09 * r()), 'b', (r() - .5) * 1.5), 'a', hang ? .12 : -.35 + .5 * r());
    card(F, 0, 0, 0, s, s * .95, c, { by: (hang ? .86 : 1.05) * vary(.12), low: hang ? .5 : .72 });
  }
}
function flowerBed(f, u0, u1, w, tall = .55, cells = [5, 6, 7, 7, 2], thick = 7) { const r = KIT.rnd; for (let i = 0, n = Math.round((u1 - u0) * thick); i < n; i++) { const c = cells[r() * cells.length | 0], s = tall * (.65 + .6 * r()), F = spun(moved({ ...f, lee: null }, lerp(u0, u1, (i + r()) / n), 0, w + (r() - .5) * .34), 'b', (r() - .5) * 2.6); card(F, 0, -.04, 0, s * 1.1, c === 2 ? s * .7 : s, c, { by: vary(.18), low: .42 }); } }
// A vine or pear on a trellis: a fan of leaves flat against the wall, dense low down and ragged at the rim.
function vine(f, u, y0, y1, half, out = .06) {
  const r = KIT.rnd, G = { ...f, lee: null }, tall = y1 - y0;
  for (let i = 0, n = Math.round(tall * half * 34); i < n; i++) {
    const v = r() ** .9, wide = half * (.55 + .6 * v - .55 * v * v) * (.75 + .5 * vnoise(v * 5 + u, 3)), q = (r() * 2 - 1), x = u + q * wide, s = .26 + .20 * r();
    card(spun(spun(moved(G, x, y0 + v * tall - .1, out + .04 + .14 * r()), 'b', (r() - .5) * 1.1), 'a', -.15 + .5 * r()), 0, 0, 0, s, s, 4, { by: (.62 + .3 * r()) * (1 - .25 * Math.abs(q)), low: .66 });
  }
  for (const s of [-.8, -.4, 0, .4, .8]) rod('boards', at(f, u + s * .12, y0 - .5, out + .02), at(f, u + s * half * .9, y0 + tall * (1 - .35 * s * s), out + .02), .024, .008, 5, '#54432f');
}
/* Split logs, sawn ends out, between two stakes under a board or tin cover. */
function firewood(f, u0, u1, tall, w, dep = .42, cover = '#7d7468') {
  const r = KIT.rnd, G = { ...f, lee: null };
  for (let u = u0; u < u1 - .01; u += 1) for (let v = 0; v < tall; v += 1) { const a = Math.min(1, u1 - u), b = Math.min(1, tall - v), o = ((u * 3.7 + v) % 1 + 1) % 1; quad('flora', G, [at(G, u, v, w + dep), at(G, u + a, v, w + dep), at(G, u, v + b, w + dep), at(G, u + a, v + b, w + dep)], [[.002, .002], [.002 + .496 * a, .002], [.002, .002 + .496 * b], [.002 + .496 * a, .002 + .496 * b]], [1.02, .98, .94], v ? [1, 1, 1, 1] : [.6, .6, 1, 1], f.c); }
  for (const [u, s] of [[u0, -1], [u1, 1]]) { box('planks', G, u - s * .03, tall / 2, w + dep / 2, .06, tall, dep - .02, '#8b7355', { skip: 'C', by: .9 }); rod('boards', at(G, u + s * .06, -.1, w + dep * .8), at(G, u + s * .06, tall + .25, w + dep * .8), .04, .035, 6, '#6b5946', { caps: true }); }
  fine(() => { for (let u = u0 + .07; u < u1 - .05; u += .115) { const q = .045 + .025 * r(), y = tall + q * .35; rod('boards', at(G, u, y, w + .03), at(G, u, y, w + dep + .05 * r()), q, q, 6, r() < .5 ? '#8d7253' : '#6f5a45', { caps: true, by: vary(.15) }); } });
  if (cover) box('boards', spun(moved(G, (u0 + u1) / 2, tall + .20, w + dep / 2), 'a', .16), 0, 0, 0, u1 - u0 + .3, .03, dep + .3, cover);
}
function bench(f, u, w, len = 1.7, hex = '#8a6a48') { fine(() => { for (const s of [-1, 1]) { box('boards', f, u + s * (len / 2 - .2), .21, w, .07, .42, .36, hex, { by: .85 }); box('boards', f, u + s * (len / 2 - .2), .64, w - .19, .06, .50, .05, hex, { by: .85 }); } for (const z of [-.1, .1]) box('boards', f, u, .445, w + z, len, .045, .18, hex, { by: vary(.1) }); for (const y of [.62, .80]) box('boards', f, u, y, w - .155, len, .13, .03, hex, { by: vary(.1) }); }); }
function pot(f, u, w, r = .19, cell = 0, hex = '#a4593a') { fine(() => { const P = moved({ ...f, lee: null }, u, 0, w); lathe('trim', P, [[r * .66, 0], [r * .95, r * 1.35], [r * 1.08, r * 1.35], [r * 1.08, r * 1.62], [r * .9, r * 1.62], [0, r * 1.5]], 12, hex, { by: vary(.12), shade: y => .72 + .28 * Math.min(1, y / r) }); for (let i = 0; i < 5; i++) card(spun(spun(moved(P, 0, r * 1.35, 0), 'b', i * 1.257 + KIT.rnd()), 'a', -.18), 0, 0, r * .25, r * 3, r * 2.7, cell, { by: vary(.12), low: .6 }); }); }
function chimney(H, u, v, z, { w = .62, d = .62, tall = 1.9, hex = '#e4ddd0', k = 'plaster', cap = '#77726a' } = {}) {
  box(k, H, u, v + tall / 2, z, w, tall, d, hex, { skip: 'B' }); box('metal', H, u, v + .55, z, w + .07, .5, d + .07, '#5f5750', { skip: 'bB' }); box('trim', H, u, v + tall + .03, z, w + .16, .07, d + .16, cap);
  for (const a of [-1, 1]) for (const b of [-1, 1]) box('trim', H, u + a * (w / 2 - .08), v + tall + .17, z + b * (d / 2 - .08), .10, .22, .10, cap, { skip: 'bB' }); box('trim', H, u, v + tall + .16, z, w - .2, .2, d - .2, '#141210', { skip: 'bB' }); box('trim', H, u, v + tall + .31, z, w + .22, .06, d + .22, cap, { by: .92 });
}
/* A shed dormer on slope q (-1 left, 1 right) at z along the ridge: its flat roof runs back into the main one. */
function dormer(B, q, z, { wide = 2.1, x = B.w * .30, tall = 1.25, k = 'boards', hex, skin = 'tiles', cover, wood = '#7a5230' }) {
  const { H } = B, top = B.h + B.rise + .24, y = top - B.k * x, head = y + tall, flat = .24, x0 = (top - head - flat * x) / (B.k - flat), neg = p => p.map(v => -v), F = { o: at(H, q * x, 0, z), a: q < 0 ? H.c : neg(H.c), b: H.b, c: q < 0 ? neg(H.a) : H.a, lee: null };
  const holes = [-1, 1].map(s => ({ u: s * wide * .22, y: y + .24, w: wide * .34, h: tall - .42 })); wall(k, F, -wide / 2, wide / 2, y - .4, head, holes, 0, hex); for (const h of holes) fill(k, F, h, 0, { wallInk: hex, depth: .08, wood });
  for (const s of [-1, 1]) { const P = [at(F, s * wide / 2, y - .4), at(F, s * wide / 2, head), at(F, s * wide / 2, head + flat * (x - x0), x0 - x), at(F, s * wide / 2, y - .4 + B.k * (x - x0), x0 - x)], Q = s > 0 ? [P[0], P[3], P[1], P[2]] : [P[3], P[0], P[2], P[1]]; quad(k, F, Q, [[0, 0], [1, 0], [0, .6], [1, .6]], tinted(k, hex), [.85, .85, .85, .85]); }
  const R = { o: at(F, 0, head + .08 - flat * .38, .38), a: F.a, b: unit([0, 1, 2].map(i => F.b[i] * flat - F.c[i])), c: unit([0, 1, 2].map(i => F.b[i] + F.c[i] * flat)), lee: null }, len = Math.hypot(1, flat) * (x + .38 - x0);
  sheet(skin, R, -wide / 2 - .28, wide / 2 + .28, 0, len, .03, cover); for (const s of [-1, 1]) box('boards', R, s * (wide / 2 + .28), len / 2, -.04, .04, len, .15, wood, { by: .9 }); box('boards', R, 0, 0, -.04, wide + .6, .03, .14, wood, { by: .9 }); box('boards', R, 0, len / 2, -.06, wide + .5, len, .03, wood, { by: .8, skip: 'c' });
}
/* A house: storeys from the ground up, balconies and roof. Openings are given as [place along the wall from -1 to 1, width,
   height, sill above the storey]. Returns the frames of its four walls and two roof slopes for the finishing touches. */
function faces({ x, z, y, w, d, h, turn = false, rise = 0, over = 0, gab = over * .92 }) { // turn: the ridge runs along x
  const H = { o: [x, y, z], a: turn ? [0, 0, -1] : [1, 0, 0], b: [0, 1, 0], c: turn ? [1, 0, 0] : [0, 0, 1], lee: null }, neg = p => p.map(v => -v), k = rise / (w / 2), B = { H, h, w, d, rise, k };
  for (const [side, c, a, out, len] of [['front', neg(H.c), neg(H.a), d / 2, w], ['back', H.c, H.a, d / 2, w], ['left', neg(H.a), H.c, w / 2, d], ['right', H.a, neg(H.c), w / 2, d]]) {
    const o = H.o.map((v, i) => v + c[i] * out), end = len === w && (side === 'front' || side === 'back');
    B[side] = { o, a, b: H.b, c, len, end, side, lee: { o, a, dim: .60 * Math.min(1, over / 1.2), top: end ? h + rise + .1 : h + .1, edge: over < .05 ? 99 : end ? h + rise : h + .06 - over * k, k: end ? k : 0, over: end ? gab : over, fall: end ? 0 : k, decks: [] } };
  }
  B.sides = ['front', 'back', 'left', 'right'].map(s => B[s]); return B;
}
/* The shadow map only sees faces turned away from the sun, so a hollow house needs an inner box, seen from inside, or light
   would fall through its windows and out of the far wall. */
function core(H, w, d, h, rise = 0, y0 = -.5) {
  const t = ink('plaster', '#1c1a18'), z = [[0, 0], [1, 0], [0, 1], [1, 1]], x = w / 2 - .55, c = d / 2 - .55; H = { ...H, lee: null };
  for (const [ax, az, bx, bz] of [[-x, -c, x, -c], [x, c, -x, c], [-x, c, -x, -c], [x, -c, x, c]]) quad('plaster', H, [at(H, ax, y0, az), at(H, bx, y0, bz), at(H, ax, h, az), at(H, bx, h, bz)], z, t);
  quad('plaster', H, [at(H, -x, h, -c), at(H, x, h, -c), at(H, -x, h, c), at(H, x, h, c)], z, t);
  if (rise) for (const q of [-1, 1]) quad('plaster', H, [at(H, q * x, h, q * c), at(H, -q * x, h, q * c), at(H, 0, h + rise - .4, q * c), at(H, 0, h + rise - .4, q * c)], z, t);
}
function house({ plinth = .42, plinthInk = '#8d877b', storeys, gable, balconies = [], cover, ...at_ }) {
  const { w, d, h, rise, over = 1.25 } = at_, gab = cover.gab ?? over * .92, B = faces({ ...at_, over, gab }), { H, k, sides } = B;
  core(H, w, d, h, rise);
  for (const b of balconies) B[b.side || 'front'].lee.decks.push({ u: (b.u0 + b.u1) / 2, half: (b.u1 - b.u0) / 2, y: b.y - .07, dep: b.dep || 1.15 });
  const holesOn = (f, list, from) => (list || []).map(([t, w = CASEMENT[0], h = CASEMENT[1], sill = .92, o]) => ({ u: t * f.len / 2, w, h, y: from + sill, ...o })), low = storeys[0], ground = low.floor ?? plinth;
  if (plinth) for (const f of sides) { // the stone foot, with the doorways cut through it
    const ways = holesOn(f, low[f.side], ground).filter(q => q.door && q.y < plinth - .02); wall('stone', f, -f.len / 2 - .06, f.len / 2 + .06, -.6, plinth, ways.map(q => ({ ...q, w: q.w + .2, h: plinth - q.y, arch: false })), .06, plinthInk, { step: 2 });
    const cuts = [-f.len / 2 - .06, ...ways.flatMap(q => [q.u - q.w / 2 - .1, q.u + q.w / 2 + .1]), f.len / 2 + .06]; for (let i = 0; i < cuts.length; i += 2) box('trim', f, (cuts[i] + cuts[i + 1]) / 2, plinth + .015, .035, cuts[i + 1] - cuts[i], .035, .08, '#99948a', { skip: 'C' });
  }
  let from = plinth;
  for (const s of storeys) {
    const { to, k, hex, out = k === 'plaster' ? 0 : .05, style = {} } = s, timber = k !== 'plaster';
    for (const f of sides) {
      const holes = holesOn(f, s[f.side], s.floor ?? from);
      wall(k, f, -f.len / 2 - out, f.len / 2 + out, from, to, holes, out, hex);
      for (const q of holes) if (q.fit) q.fit(k, f, q, out, hex); else if (q.door) door(k, f, q, out, { wallInk: hex, ...q.door }); else fill(k, f, q, out, { wallInk: hex, depth: timber ? .10 : .17, ...style, ...q.style });
      if (timber && from > plinth) box('planks', f, 0, from + .02, .07, f.len + .24, .24, .20, hex, { by: .82, skip: 'C' }); // the beam the timber stands on
    }
    if (timber) for (const qa of [-1, 1]) for (const qc of [-1, 1]) {
      if (s.logs) for (let v = from + .30, i = 0; v < to - .1; v += .177, i++) box('planks', H, qa * (w / 2 + (i % 2 ? .13 : -.06)), v, qc * (d / 2 + (i % 2 ? -.06 : .13)), i % 2 ? .18 : .17, .165, i % 2 ? .17 : .18, hex, { by: vary(.16) * .8 * (v > h - 1.6 ? .7 : 1), skip: 'bB' }); // crossed log ends
      else box('boards', H, qa * (w / 2 + .01), (from + to) / 2, qc * (d / 2 + .01), .20, to - from, .20, hex, { by: .8, skip: 'bB' });
    }
    if (s.quoins) for (const f of sides) for (const q of [-1, 1]) for (let v = plinth + .06, i = 0; v < to - .3; v += .42, i++) { const l = i % 2 ? .52 : .34; box('plaster', f, q * (f.len / 2 - l / 2 + .005), v + .2, .006, l, .385, .014, s.quoins, { skip: 'CbB', by: vary(.06) }); }
    from = to;
  }
  for (const f of [B.front, B.back]) { // the gable follows the roof
    const { k: m, hex, out = .05, style = {} } = gable, holes = holesOn(f, gable[f.side], from);
    wall(m, f, -w / 2 - .02, w / 2 + .02, from, u => Math.max(from, h + rise + .12 - k * Math.abs(u)), holes, out, hex); for (const q of holes) if (q.fit) q.fit(m, f, q, out, hex); else fill(m, f, q, out, { wallInk: hex, depth: .10, ...style, ...q.style });
    if (gable.beam !== false) box('boards', f, 0, from + .02, out + .04, w + .2, .20, .16, hex, { by: .8, skip: 'C' });
  }
  for (const b of balconies) balcony(B[b.side || 'front'], b);
  B.slopes = roof(H, { w, d, h, rise, over, gab, ...cover }); return B;
}
// Field stones on poles, which kept shingles on the roof before anybody nailed them.
function stones(slopes) { fine(() => { const r = KIT.rnd; for (const S of slopes) for (const v of [.28, .55, .82]) { const y = v * S.L; rod('boards', at(S, -S.len / 2 + .3, y, .09), at(S, S.len / 2 - .3, y, .09), .05, .045, 6, '#83786a', { caps: true }); for (let u = -S.len / 2 + .6; u < S.len / 2 - .5; u += .9 + r() * .8) { const q = .13 + .08 * r(), f = spun(moved(S, u, y + .15, .02), 'a', Math.PI / 2); lathe('stone', spun(f, 'b', r() * 6), [[q * .9, 0], [q, q * .5], [q * .6, q * 1.0], [0, q * 1.1]], 6, '#8f8b84', { by: vary(.2) }); } } }); }
/* Two or three rails between round posts, following the ground. points: [x, z] corners. */
function splitRail(points, { tall = 1.08, hex = '#7b6f61' } = {}) { fine(() => {
  const r = KIT.rnd;
  for (let s = 1; s < points.length; s++) {
    const [ax, az] = points[s - 1], [bx, bz] = points[s], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.3)); let last = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = lerp(ax, bx, t) + (r() - .5) * .10, z = lerp(az, bz, t) + (r() - .5) * .10;
      const y = terrainH(x, z), top = tall + (r() - .5) * .12, lean = [(r() - .5) * .07, (r() - .5) * .07]; rod('boards', [x, y - .15, z], [x + lean[0], y + top, z + lean[1]], .075, .065, 6, hex, { caps: true, by: vary(.18), shade: v => v < .2 ? .62 : 1 });
      const here = [.86, .50, .17].map(v => [x + lean[0] * v, y + v * top / tall + (r() - .5) * .05, z + lean[1] * v]);
      if (last) here.forEach((p, j) => { if (j < 2 || r() < .55) { const q = last[j], e = unit(minus(p, q)); rod('boards', q.map((v, m) => v - e[m] * .12), p.map((v, m) => v + e[m] * .12), .050 + .012 * r(), .040 + .012 * r(), 5, hex, { caps: true, by: vary(.2) }); } });
      last = here;
    }
  }
  });
}
/* Pale chippings where the wall meets the grass, ragged at the rim and dark at the wall. */
const chips = { p: [], u: [], i: [] };
function gravelStrip(x, z, hw, hd, wide = .62) {
  const base = chips.p.length / 3, ring = [], corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  corner.forEach(([a, b], i) => { const [e, g] = corner[(i + 1) % 4], n = Math.ceil((i % 2 ? hd : hw) / .9); for (let k = 0; k < n; k++) { const t = k / n; ring.push([lerp(a, e, t) * hw, lerp(b, g, t) * hd, k ? (i % 2 ? Math.sign(a) : 0) : a, k ? (i % 2 ? 0 : Math.sign(b)) : b]); } });
  for (const [px, pz, ox, oz] of ring) for (const q of [-.2, wide + .25]) { const X = x + px + ox * q, Z = z + pz + oz * q; chips.p.push(X, terrainH(X, Z) + .045, Z); chips.u.push(q, wide); }
  ring.forEach((_, i) => { const a = base + i * 2, b = base + (i + 1) % ring.length * 2; chips.i.push(a, b, a + 1, b, b + 1, a + 1); });
}
KIT.materials.chips = variant(new THREE.MeshLambertMaterial({ map: pebbleTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), 'chips', sh => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
    sunHere(); float eye = length(vFogRay), out_ = vMapUv.x, wide = vMapUv.y; vec3 rag = texture2D(patchMap, vTerrW.xz*.62).rgb, wear = texture2D(patchMap, vTerrW.xz*.15).rgb;
    vec3 grit = mix(texture2D(map, vTerrW.xz*1.1).rgb, vec3(.27,.26,.235), smoothstep(8.,40.,eye)); diffuseColor.rgb *= grit*vec3(1.25,1.22,1.16)*(.72+.45*wear.r)*(.38+.62*smoothstep(-.05,.55,out_));
    diffuseColor.a = 1.-smoothstep(wide-.22,wide+.10,out_+.42*(rag.g-.5)); diffuseColor.a *= 1.-.6*smoothstep(.75,1.,rag.b*.6+wear.g*.5);`);
  sunOnGround(sh);
});

/* ---------- hand everything to the scene: one mesh per material and neighbourhood, one draw per kind of window ---------- */
KIT.finish = () => {
  KIT.meshes = []; const put = (mesh, shadow) => { mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.userData.moving = true; scene.add(mesh); KIT.meshes.push(mesh); return mesh; }; // the flag keeps places.js from merging it again
  for (const b of KIT.parts.values()) {
    const g = new THREE.BufferGeometry(), set = (n, list, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(list), s)), n = b.p.length / 3;
    set('position', b.p, 3); set('normal', b.n, 3); set('uv', b.u, 2); set('color', b.c, 3); if (!['flora', 'lamp'].includes(b.k)) { set('roof', b.r, 4); set('shelf', b.s, 2); }
    g.setIndex(new THREE.BufferAttribute(new (n > 65535 ? Uint32Array : Uint16Array)(b.i), 1)); put(new THREE.Mesh(g, KIT.materials[b.k]), !b.fine && !['trim', 'metal', 'lamp', 'flora'].includes(b.k)).userData.fine = b.fine;
  }
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshBasicMaterial({ map: glowSpriteTex, color: 0xffa95c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), KIT.pools.length); // lantern light on the walls
  KIT.pools.forEach(({ o, a, b, c }, i) => pools.instanceMatrix.array.set([...a, 0, ...b, 0, ...c, 0, ...o, 1], i * 16)); pools.computeBoundingSphere(); pools.renderOrder = 2; put(pools, false); DAY.listeners.push(p => { pools.visible = p.lamps > .04; pools.material.opacity = p.lamps * .20; });
  const kinds = [];
  for (const [name, l] of Object.entries(KIT.units)) {
    const n = l.m.length / 16, panes = name === 'glass', g = panes ? new THREE.PlaneGeometry(1, 1) : KIT.stamps[name], all = { roof: [l.r, 4], shelf: [l.s, 2], ...(panes && { pane: [l.pane, 4], wood: [l.c, 3] }) };
    for (const key in all) g.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(all[key][0]), all[key][1]));
    const mesh = new THREE.InstancedMesh(g, KIT.materials[panes ? 'glass' : 'unit'], n); mesh.instanceMatrix.array.set(l.m); if (!panes) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(l.c), 3); mesh.computeBoundingSphere(); put(mesh, false);
    if (!panes) kinds.push({ mesh, m: l.m, c: l.c, r: l.r, s: l.s, n });
  }
  /* Only what the camera can make out: modelled casements and shutters nearby (further off the glass draws its own bars),
     and the small things of a neighbourhood while you are close to it. */
  const small = KIT.meshes.filter(m => m.userData.fine).map(mesh => { mesh.geometry.computeBoundingBox(); return { mesh, box: mesh.geometry.boundingBox }; }), here = new V3(1e9, 0, 0); let tier = null;
  scene.onBeforeRender = (_, __, camera) => {
    let now = 'high'; try { now = renderTier; } catch { } // not set yet while the page is being built
    if (camera !== cam || WORLD.city || (tier === now && here.distanceToSquared(cam.position) < 9)) return;
    here.copy(cam.position); tier = now; const far = tier === 'high' ? 1 : tier === 'medium' ? .8 : .55; KIT.room.value.z = 66 * far;
    for (const s of small) s.mesh.visible = s.box.distanceToPoint(here) < 105 * far;
    for (const { mesh, m, c, r, s, n } of kinds) {
      const shutter = mesh.geometry === KIT.stamps.shutter, reach = (shutter ? 190 : 66) * far, g = mesh.geometry.attributes; let k = 0;
      for (let i = 0; i < n; i++) { const q = i * 16; if ((m[q + 12] - here.x) ** 2 + (m[q + 13] - here.y) ** 2 + (m[q + 14] - here.z) ** 2 > reach * reach) continue; for (let j = 0; j < 16; j++) mesh.instanceMatrix.array[k * 16 + j] = m[q + j]; for (let j = 0; j < 3; j++) mesh.instanceColor.array[k * 3 + j] = c[i * 3 + j]; for (let j = 0; j < 4; j++) g.roof.array[k * 4 + j] = r[i * 4 + j]; g.shelf.array[k * 2] = s[i * 2]; g.shelf.array[k * 2 + 1] = s[i * 2 + 1]; k++; }
      mesh.count = k; mesh.visible = k > 0; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = g.roof.needsUpdate = g.shelf.needsUpdate = true;
    }
  };
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(chips.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(chips.u, 2)); g.setIndex(chips.i); g.computeVertexNormals();
  const strip = new THREE.Mesh(g, KIT.materials.chips); strip.renderOrder = 2; put(strip, false); // over the dark rim the ground gets at every wall
  KIT.parts.clear(); KIT.units = {};
};
return Object.assign(KIT, { ORIGIN, at, moved, spun, unit, fine, minus, ink, vary, quad, sheet, box, lathe, rod, card, stamp, glassOn, outline, reveal, wall, fill, door, lantern, roof, balcony, geraniums, flowerBed, vine, firewood, bench, pot, chimney, faces, core, dormer, house, stones, splitRail, gravelStrip });
})();
