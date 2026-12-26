/* ---------- lights (texel-snapped sun shadow frustum scaled by quality) ---------- */
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
{ const c = sun.shadow.camera; c.left = -55; c.right = 55; c.top = 55; c.bottom = -55; c.near = 1; c.far = 620; }
sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.022;
scene.add(sun, sun.target);
const SUN_RIGHT = new V3(0, 1, 0).cross(SUN_DIR).normalize();
const SUN_UP = new V3().crossVectors(SUN_DIR, SUN_RIGHT).normalize();
/* The aircraft has a shadow map to itself, less than a millimetre per texel, drawn every frame. It gives the airframe real
   shadows on its own arms and gimbal and a crisp outline on the pad. It stays out of the wide map, where it was five texels.
   HERO.casters.children lists what counts as the aircraft. */
const HERO = { light: new THREE.DirectionalLight(0xffffff, 0), casters: new THREE.Group() };
{
  const { light, casters } = HERO, c = light.shadow.camera, maps = renderer.shadowMap, drawMaps = maps.render.bind(maps);
  light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.00002; light.shadow.normalBias = .0006;
  c.left = c.bottom = -HERO_SPAN / 2; c.right = c.top = HERO_SPAN / 2; c.near = .1; c.far = HERO_FAR;
  scene.add(light, light.target); // after the sun: the shaders count on that order
  sun.shadow.autoUpdate = light.shadow.autoUpdate = false;
  maps.render = (lights, world, camera) => {
    if (world !== scene) return;
    if (maps.needsUpdate) {
      const shown = casters.children.filter(o => o.visible); shown.forEach(o => o.visible = false);
      sun.shadow.needsUpdate = true; drawMaps([sun], scene, camera); shown.forEach(o => o.visible = true);
    }
    if (light.shadow.needsUpdate) { // also when the aircraft itself is hidden for this view
      const gone = casters.children.filter(o => !o.visible); gone.forEach(o => o.visible = true);
      maps.needsUpdate = true; drawMaps([light], casters, camera); gone.forEach(o => o.visible = false);
    }
  };
  HERO.follow = at => { light.target.position.copy(at); light.position.copy(SUN_DIR).multiplyScalar(HERO_LIFT).add(at); light.shadow.needsUpdate = true; };
  HERO.size = n => { if (light.shadow.mapSize.x !== n) { light.shadow.mapSize.set(n, n); light.shadow.map?.dispose(); light.shadow.map = null; } };
}

/* ---------- reflections: the real surroundings, photographed from above the pad ----------
   A cube camera takes the scene around you, one face per frame so nobody notices, and the seventh step blurs it into the
   map that metal, glass, paint and plastic reflect. The sun's disc is left out, the sun light already makes that highlight. */
const ENV = { step: 7, again: false, hidden: () => [] }, MIRROR = { step: 9, cube: null, light: 1, at: new V3() };
{
  const size = 256, cube = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }), eyes = new THREE.CubeCamera(.15, 6000, cube);
  eyes.coordinateSystem = renderer.coordinateSystem; eyes.updateCoordinateSystem(); scene.add(eyes);
  const blur = new THREE.PMREMGenerator(renderer), first = new THREE.Scene(); first.add(new THREE.Mesh(new THREE.SphereGeometry(100, 40, 20), skyMat));
  // Always the same texture, painted over. A new one would make every material look up its program again.
  // Without floating-point targets there are none, and the hemisphere light takes over by itself.
  const target = PIPE.float ? blur.fromScene(first, 0, .1, 200) : null; scene.environment = target?.texture ?? null;
  function face(i, to = cube) {
    const lake = to === MIRROR.cube, out = [...ENV.hidden(), ...(lake ? [sky, water] : [])].filter(o => o?.visible), at = sky.position.clone(), disc = skyUniforms.uDisc.value; out.forEach(o => o.visible = false);
    if (lake) eyes.position.copy(MIRROR.at); else eyes.position.set(SPOT.x, terrainH(SPOT.x, SPOT.z) + (WORLD.city ? 5 : 1.4), SPOT.z);
    eyes.updateMatrixWorld(true); sky.position.copy(eyes.position); sky.updateMatrixWorld(); skyUniforms.uDisc.value = 0; skyUniforms.uProbe.value.set(...(DAY.now || TOD.day).probe);
    // The capture uses the shadows as they are. If it redrew them, whoever is hidden for it would lose theirs in the next picture.
    const maps = renderer.shadowMap, near = HERO.light.shadow, due = [maps.needsUpdate, near.needsUpdate]; if (sun.shadow.map) maps.needsUpdate = near.needsUpdate = false;
    if (lake) renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(to, i); renderer.render(scene, eyes.children[i]); renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1);
    [maps.needsUpdate, near.needsUpdate] = due;
    skyUniforms.uDisc.value = disc; skyUniforms.uProbe.value.set(1, 1, 1); sky.position.copy(at); out.forEach(o => o.visible = true);
  }
  const finish = () => blur.fromCubemap(cube.texture, target);
  ENV.cube = cube;
  ENV.request = () => { if (!target) return; if (ENV.step < 7) ENV.again = true; else ENV.step = 0; };
  // The banks of the lake, seen once from its middle: trees, houses and masts with their light, and nothing where the sky shows.
  // The water looks up in it what each ripple mirrors. Taken again, a face per frame, whenever the light has settled.
  // Low uses sky-only water. Medium keeps the six shoreline views at half resolution.
  MIRROR.resize = tier => {
    const size = tier === 'high' ? 512 : tier === 'medium' ? 256 : 0;
    if (size === MIRROR.size) return;
    MIRROR.size = size; MIRROR.step = 9;
    waterUniforms.uBanks.value = null; waterUniforms.uBanksLight.value.set(0, 1);
    MIRROR.cube?.dispose(); MIRROR.cube = null;
    if (DAY.now) MIRROR.take();
  };
  MIRROR.take = now => { if (!target || !MIRROR.size || WORLD.city) return; MIRROR.step = 0; MIRROR.light = (DAY.now || TOD.day).water; while (now && MIRROR.step < 6) MIRROR.tick(); };
  MIRROR.tick = () => {
    if (MIRROR.step > 5 || WORLD.city) return;
    if (!MIRROR.cube) { MIRROR.cube = new THREE.WebGLCubeRenderTarget(MIRROR.size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); waterUniforms.uBanks.value = MIRROR.cube.texture; }
    MIRROR.cube.texture.generateMipmaps = MIRROR.step === 5; face(MIRROR.step++, MIRROR.cube);
    if (MIRROR.step > 5) waterUniforms.uBanksLight.value.set(1, MIRROR.light);
  };
  ENV.tick = () => { if (ENV.step > 6) return MIRROR.tick(); if (ENV.step < 6) face(ENV.step); else finish(); if (++ENV.step > 6 && ENV.again) { ENV.again = false; ENV.step = 0; } };
  ENV.now = () => { if (!target) return; for (let i = 0; i < 6; i++) face(i); finish(); ENV.step = 7; ENV.again = false; }; // behind a loading picture
  // The remote is lit like a product: a big soft box over the left shoulder, two strips that draw its edges, a low card in front.
  ENV.studio = () => {
    if (!target) return null;
    const s = new THREE.Scene(), side = THREE.DoubleSide, light = (w, h, at, v, c = [1, 1, 1]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side, color: new THREE.Color(c[0] * v, c[1] * v, c[2] * v) })); m.position.set(...at); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ gl_FragColor = vec4(mix(vec3(.10,.095,.09),vec3(.30,.32,.35),smoothstep(-.5,.9,normalize(d).y)),1.); }' })));
    light(11, 6, [-7, 10, 6], 8, [1, .985, .96]); light(1.6, 13, [12, 4, -2], 7, [.93, .97, 1]); light(1.6, 13, [-12, 3, 2], 3.5, [1, .97, .93]); light(9, 2, [0, 3, 13], 1.2);
    const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03, .1, 100).texture; p.dispose();
    s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
  };
}

/* ---------- time of day: a short timelapse sweeps the sun and every colour to the next palette ---------- */
const DAY = { key: 'day', from: null, now: null, k: 1, lamps: 0, listeners: [], bakeShade: null, shade: { value: 1 }, cloud: { value: TOD.day.cloud } };
const AIR_PLACE = { base: .0009 }; // fog per metre, thicker downtown (see places.js)
const todCopy = p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? v.slice() : v]));
function applyAir(p) {
  scene.fog.density = AIR_PLACE.base * p.fog; scene.fog.color.setRGB(...p.haze);
  AIR.set([GLOW_DIR.x, GLOW_DIR.y, GLOW_DIR.z, 0, ...p.glow, p.mist * (WORLD.city ? .4 : 1)]);
}
function applyTod(p) {
  SUN_DIR.set(...p.sun).normalize(); GLOW_DIR.set(...p.glowAt).normalize();
  SUN_RIGHT.set(0, 1, 0).cross(SUN_DIR).normalize(); SUN_UP.crossVectors(SUN_DIR, SUN_RIGHT).normalize();
  DAY.moved = true; // draw() turns the shadow map with the light
  sun.color.setRGB(...p.sunC); sun.intensity = p.sunI;
  hemi.color.setRGB(...p.skyC); hemi.groundColor.setRGB(...p.gndC); hemi.intensity = p.hemi;
  renderer.toneMappingExposure = p.expo; PIPE.look.uGrain.value = p.grain; PIPE.look.uDim.value = .42 * p.night; PIPE.look.uTint.value.set(...p.tint);
  const u = skyUniforms; u.uHaze.value.set(...p.haze); u.uGlow.value.set(...p.glow); u.uSunC.value.set(...p.sunC); u.uFloor.value.set(...p.floor);
  u.uRockSun.value.set(...p.rockSun); u.uRockSky.value.set(...p.rockSky); u.uDisc.value = p.disc; u.uNight.value = p.night; u.uVeil.value = p.veil;
  applyAir(p);
  DAY.cloud.value = p.cloud; DAY.lamps = p.lamps;
  for (const fn of DAY.listeners) fn(p);
}
function finishTod() {
  hangSky(SKY_A, DAY.key); skyUniforms.uMix.value = 0; DAY.now = todCopy(palette(DAY.key));
  applyTod(DAY.now); DAY.from = null;
  ENV.request(); MIRROR.take(); DAY.bakeShade?.();
}
function setTod(key, instant) {
  if (!TOD[key]) key = 'day';
  if (key === DAY.key && !DAY.from && DAY.now) return;
  if (DAY.from && DAY.k > .5) hangSky(SKY_A, DAY.hung); // changed again on the way: start from whichever sky is stronger
  DAY.from = todCopy(DAY.now || palette(DAY.key)); DAY.key = DAY.hung = key; DAY.k = instant ? 1 : 0; hangSky(SKY_B, key);
  if (instant) { DAY.shade.value = 1; finishTod(); }
}
function updateTod(dt) {
  if (!DAY.from) { DAY.shade.value = Math.min(1, DAY.shade.value + dt * 1.8); return; }
  DAY.k = Math.min(1, DAY.k + dt / 2.6);
  const e = DAY.k * DAY.k * (3 - 2 * DAY.k), a = DAY.from, b = palette(DAY.key), now = DAY.now ||= todCopy(a);
  for (const k in b) now[k] = Array.isArray(b[k]) ? b[k].map((v, i) => lerp(a[k][i], v, e)) : lerp(a[k], b[k], e);
  DAY.shade.value = Math.max(0, DAY.shade.value - dt * 3.2); // painted shadows fade while the sun moves
  skyUniforms.uMix.value = e; applyTod(now); renderer.shadowMap.needsUpdate = true;
  if (ENV.step > 6) ENV.request(); // reflections follow the sweep
  if (DAY.k >= 1) finishTod();
}
function sunFraming(radius) {
  const c = sun.shadow.camera;
  if (c.right === radius) return;
  c.left = c.bottom = -radius; c.right = c.top = radius;
  c.updateProjectionMatrix();
  sun.shadow.normalBias = radius < 10 ? .001 : .022;
  sun.shadow.bias = radius < 10 ? -.000006 : -.00025;
  renderer.shadowMap.needsUpdate = true;
}
let shadowHalf = 55, shadowCadence = 1, rcCadence = 1, uiCadence = 4;
