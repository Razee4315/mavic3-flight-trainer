/* ---------- the sky: three photographed skies, a ridge of mountains that is relit for the hour, and the air in between ---------- */
const loader = new THREE.TextureLoader(), picture = url => loader.loadAsync(url).catch(() => loader.loadAsync(url)); // one more try on a shaky connection
const [ridgeTex, skyDay, skyGolden, skyDusk, leafTex, leafSlope, grassDetail, asphaltTex, gravelPath, pebbleTex] = await Promise.all([
  picture('./textures/ridge.webp'),   // 180 degrees of mountains, sky cut away in the alpha channel. A sharper picture with the same outline can replace it.
  picture('./textures/sky-day.webp'),
  picture('./textures/sky-golden.webp'),
  picture('./textures/sky-dusk.webp'),
  picture('./textures/leaves.webp'),  // sprays of leaves and needles, bark along the bottom
  picture('./textures/leaves-nr.webp'), // their slopes
  picture('./textures/grass.webp'),
  picture('./textures/asphalt.webp'), // 4 m across
  picture('./textures/gravel.webp'),  // 2 m
  picture('./textures/pebbles.webp')  // 2.2 m
]);
for (const t of [ridgeTex, skyDay, skyGolden, skyDusk, leafTex, asphaltTex, gravelPath, pebbleTex]) t.colorSpace = THREE.SRGBColorSpace;
ridgeTex.wrapS = THREE.RepeatWrapping;
for (const t of [skyDay, skyGolden, skyDusk]) { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
for (const t of [grassDetail, asphaltTex, gravelPath, pebbleTex]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(modestGPU ? 2 : 4, MAX_ANISO); }
leafTex.anisotropy = Math.min(modestGPU ? 2 : 4, MAX_ANISO);

/* One palette drives the sky, sun, air, foliage, water and lamps, so the whole valley changes together.
   Everything is in linear light on one scale: a white wall in the midday sun is about 1.6, sunlit grass .17.
   sun      where the key light comes from (the moon at dusk); glowAt where the sky is brightest
   sunI     strength of the key light; skyC/gndC/hemi the light from sky and ground on matt surfaces
   haze     colour of the air at a distance, glow what it adds toward the sun, fog and mist how thick it is
   rockSun, rockSky, veil   light on the painted mountains and the haze in front of them; floor the far valley floor
   probe    how strongly the pictured sky lights shiny materials, to agree with skyC on matt ones
   leaf     light on the unlit grass blades, card on the flat tree cards; lamps switches on lights; expo and tint the camera's exposure and white balance; desk tints the light on the remote */
const TOD = {
  day: { sun: [.67, .58, -.36], glowAt: [.67, .58, -.36], sunC: [1, .95, .87], sunI: 5.6, skyC: [.66, .82, 1], gndC: [.34, .36, .20], hemi: .66,
    haze: [.265, .345, .445], glow: [.18, .16, .13], fog: .5, mist: 0, rockSun: [.66, .63, .57], rockSky: [.14, .175, .225], floor: [.085, .115, .075], veil: .34, probe: [.62, .60, .57],
    leaf: [.95, .95, .90], card: [.31, .31, .30], water: 1, lamps: 0, night: 0, disc: 1, cloud: .55, expo: 2.6, grain: .010, tint: [1, 1, 1], desk: [1, 1, 1] },
  golden: { sun: [-.80, .27, -.42], glowAt: [-.80, .27, -.42], sunC: [1, .83, .65], sunI: 5.6, skyC: [.66, .78, 1], gndC: [.34, .28, .17], hemi: .66,
    haze: [.225, .215, .235], glow: [.72, .43, .19], fog: .7, mist: .0009, rockSun: [.95, .62, .40], rockSky: [.12, .15, .22], floor: [.070, .070, .050], veil: .22, probe: [.78, .80, .84],
    leaf: [.80, .64, .44], card: [.52, .41, .28], water: .72, lamps: .12, night: 0, disc: 1, cloud: .25, expo: 2.45, grain: .012, tint: [1.02, 1, .97], desk: [1.02, .88, .70] },
  dusk: { sun: [-.46, .52, -.58], glowAt: [-.88, .04, -.46], sunC: [.62, .72, 1], sunI: .55, skyC: [.56, .64, 1], gndC: [.12, .12, .16], hemi: .95,
    haze: [.105, .105, .170], glow: [.62, .26, .14], fog: .9, mist: .0006, rockSun: [.10, .065, .07], rockSky: [.055, .062, .100], floor: [.030, .033, .048], veil: .16, probe: [1.6, 1.6, 1.5],
    leaf: [.10, .115, .15], card: [.085, .098, .128], water: .16, lamps: 1, night: 1, disc: 0, cloud: 0, expo: 2.15, grain: .020, tint: [.99, .98, 1.03], desk: [.44, .47, .58] }
};
/* Downtown the walls colour the light and close off the sky, and a camera would open up for the shade. The land ends in the
   colour of the air itself (floor = haze), and the mountains stand further back in it than any tower does. */
const TOD_CITY = {
  day: { hemi: .66, fog: .65, haze: [.27, .34, .43], floor: [.215, .275, .325], veil: .58, expo: 2.4 },
  golden: { hemi: .72, fog: 1.1, gndC: [.44, .34, .24], haze: [.30, .265, .255], floor: [.245, .215, .205], veil: .52, expo: 2.75 },
  dusk: { hemi: .85, fog: 1.2, haze: [.075, .072, .115], floor: [.055, .055, .088], veil: .60, expo: 1.85 }
};
const palette = key => WORLD.city ? { ...TOD[key], ...TOD_CITY[key] } : TOD[key];
/* How each photograph lies on the sky. at: column and height (part of a quarter turn) of the sun in the picture.
   gain and lift spread its 0 to 1 colours back over the range of real light, azure cools a violet blue, warm tints it. */
const SKIES = {
  day: { tex: skyDay, at: [.5952, 48.0 / 90], gain: .84, lift: .73, azure: .45, warm: [1, 1, 1] },
  golden: { tex: skyGolden, at: [.6021, 16.3 / 90], gain: .62, lift: .60, azure: 0, warm: [1.25, .91, .57] },
  dusk: { tex: skyDusk, at: [.6040, 2.3 / 90], gain: .27, lift: .62, azure: .30, warm: [.96, .96, 1.06] }
};
const SUN_DIR = new V3(...TOD.day.sun).normalize(), GLOW_DIR = SUN_DIR.clone();
const slot = () => ({ map: { value: null }, at: { value: new THREE.Vector4() }, tone: { value: new THREE.Vector3() }, warm: { value: new V3(1, 1, 1) } }), SKY_A = slot(), SKY_B = slot();
function hangSky(slot, key) {
  const s = SKIES[key], g = new V3(...TOD[key].glowAt).normalize();
  slot.map.value = s.tex; slot.tone.value.set(s.gain, s.lift, s.azure); slot.warm.value.set(...s.warm);
  slot.at.value.set(s.at[0] - Math.atan2(g.x, -g.z) / (2 * Math.PI), s.at[1], Math.asin(g.y) / (Math.PI / 2), 0);
}
hangSky(SKY_A, 'day'); hangSky(SKY_B, 'day');
const skyUniforms = {
  ridge: { value: ridgeTex }, sunDir: { value: SUN_DIR }, glowDir: { value: GLOW_DIR }, uTime: { value: 0 }, uMix: { value: 0 },
  skyA: SKY_A.map, skyAtA: SKY_A.at, skyToneA: SKY_A.tone, skyWarmA: SKY_A.warm, skyB: SKY_B.map, skyAtB: SKY_B.at, skyToneB: SKY_B.tone, skyWarmB: SKY_B.warm,
  uHaze: { value: new V3() }, uGlow: { value: new V3() }, uSunC: { value: new V3() }, uFloor: { value: new V3() }, uRockSun: { value: new V3() }, uRockSky: { value: new V3() },
  uDisc: { value: 1 }, uNight: { value: 0 }, uVeil: { value: .1 }, uProbe: { value: new V3(1, 1, 1) }
};
/* skyRadiance(direction, detail): light arriving from anywhere around you, sky, mountains and far valley floor.
   Water, the distant ground and the far woods use it too, so everything meets on one horizon. */
const skyShader = `#ifndef SUN_DISC
  #define SUN_DISC 90.
  #endif
  uniform vec3 sunDir, glowDir, uHaze, uGlow, uSunC, uFloor, uRockSun, uRockSky; uniform float uTime, uMix, uDisc, uNight, uVeil;
  uniform sampler2D ridge, skyA, skyB; uniform vec4 skyAtA, skyAtB; uniform vec3 skyToneA, skyToneB, skyWarmA, skyWarmB;
  vec3 airColour(float s){ float q = s*s; return uHaze + uGlow*(.30*q + .55*q*q*q*q); }
  vec3 photograph(sampler2D t, vec4 at, vec3 tone, vec3 warm, float turn, float v){
    // The picture's sun sits on ours: stretch heights below it, ease back to straight overhead above it.
    v = v < at.z ? v*at.y/at.z : at.y+(v-at.z)*(1.-at.y)/(1.-at.z);
    vec3 c = textureLod(t, vec2(at.x+turn,v), 0.).rgb;
    float blue = 1.-min(1.,c.r/max(c.b,.001)); c.r *= 1.-tone.z*blue; c.g *= 1.+.12*tone.z*blue;
    c *= mix(warm, vec3(1.), min(1.,blue*1.5)); // clouds take the colour of the light, open sky stays blue
    return c*tone.x/(1.-tone.y*min(c,vec3(.99)));
  }
  vec3 skyRadiance(vec3 d, float detail){
    float h = asin(clamp(d.y,-1.,1.)), toward = dot(d,glowDir), s = max(toward,0.); vec3 air = airColour(s), valley = mix(uFloor, air, .94*exp(min(h,0.)*11.));
    if (h < -.012) return valley; // far ground, no picture needed
    float up = max(h,0.), turn = atan(d.x,-d.z)*.15915494;
    // Clouds wander a few degrees and back. Close to the sun the picture holds still, so its glow never leaves the light.
    float u = turn + .0125*sin(uTime*.01)*(1.-smoothstep(.45,.93,s)), v = up*.63661977, side_ = .30+.70*smoothstep(-.7,.85,toward);
    vec3 col = photograph(skyA,skyAtA,skyToneA,mix(vec3(1.),skyWarmA,side_),u,v);
    if (uMix > 0.) col = mix(col, photograph(skyB,skyAtB,skyToneB,mix(vec3(1.),skyWarmB,side_),u,v), uMix);
    // The sun is half a degree wide. Around it the light falls away steeply at first and then over many degrees.
    float off = max(1.-dot(d,sunDir),0.);
    col += uGlow*.34*pow(s,22.) + uSunC*uDisc*(SUN_DISC*smoothstep(-1.9e-5,-1.1e-5,-off) + 2.6/(1.+off*12000.) + .55/(1.+off*500.));
    col = mix(col, air, .50*exp(-up*13.));
    // The range is drawn twice around the circle, taller to the north, and sinks a little as you climb.
    float rise = (h + min(cameraPosition.y/7000.,.05))/(.2067*(.94+.17*cos((turn-.03)*6.2831853))) + .0238;
    if (rise < 1.) {
      vec2 q = vec2(turn*2.+.31, max(rise,.004)); vec4 r = textureLod(ridge,q,detail);
      // Whole slopes that are bright in the picture face left. Light them again for where the sun really stands, and leave
      // the fine detail of the rock alone.
      float l = dot(textureLod(ridge,q,3.).rgb,vec3(.21,.72,.07)), m = dot(textureLod(ridge,q,6.).rgb,vec3(.21,.72,.07));
      vec2 a = normalize(d.xz), b = normalize(glowDir.xz); float side = clamp((l-m)/(m+.03)*1.2,-1.,1.);
      float lit = clamp(.52 - .36*dot(a,b) + .42*side*(b.x*a.y-b.y*a.x), 0., 1.3);
      vec3 rock = r.rgb*(uRockSky + uRockSun*lit)*1.5;
      col = mix(col, mix(rock, air, uVeil+.36*exp(-up*17.)), r.a);
    }
    if (h < 0.) col = mix(col, valley, smoothstep(0.,.012,-h));
    return col;
  }`;
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyUniforms,
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `${skyShader}
  varying vec3 vDir; uniform vec3 uProbe;
  float grain(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  void main(){
    vec3 dir = normalize(vDir);
    vec3 col = skyRadiance(dir, max(0.,log2(length(fwidth(dir))*1000.)));
    if (uNight > .01 && dir.y > .22) { // sparse stars, only where the last light has gone
      vec2 cell = vec2(atan(dir.x,-dir.z)*64., asin(dir.y)*78.), id = floor(cell), f = fract(cell)-.5;
      float r = fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);
      vec2 o = vec2(fract(r*91.7),fract(r*37.3))*.6-.3;
      float star = smoothstep(-.085,.0,-length(f-o))*step(.88,r)*(.65+.35*sin(uTime*(1.+3.*r)+r*50.));
      col += vec3(.80,.88,1.)*star*uNight*smoothstep(.22,.75,dir.y)*(.25+.9*fract(r*17.))*(1.-smoothstep(-.2,.6,dot(dir,glowDir)));
    }
    // The packed target has few steps in the blues: a touch of noise keeps the gradient smooth.
    col *= 1. + .030*(grain(gl_FragCoord.xy+311.)-.5);
    gl_FragColor = vec4(col*uProbe,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
  side: THREE.BackSide, depthWrite: false, fog: false
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), skyMat);
sky.frustumCulled = false; sky.renderOrder = 1000;
scene.add(sky);
