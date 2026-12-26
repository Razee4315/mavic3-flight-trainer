/* ---------- main loop ---------- */
let last = performance.now(), radarT = 0;
const pipEl = $('#pipFrame'), scopeCam = new THREE.PerspectiveCamera(5, 1.6, .3, 9000);
let menuPoll = 0, nextMenuDraw = 0, presentStill = false;
const copyAfterResize = afterCanvasResize(glCanvas);
const menuCam = new THREE.PerspectiveCamera(36,1,.025,9000);
menuCam.layers.enable(GRASS_LAYER);

// Product close-up, photographed with a wide aperture: the distant field goes to a small plate, and the pad, grass
// and aircraft are drawn sharp over a blurred copy of it. Both use the same lens.
const launchLens = {
  plate: null,
  quad: new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    uniforms: { plate: { value:null }, spread: { value:new THREE.Vector2() } },
    vertexShader: `varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `varying vec2 vUv;
      uniform sampler2D plate; uniform vec2 spread;
      void main(){
        // Points spread over a disc, not a bell curve: bright spots open into round highlights as they do in a lens.
        float r = .48+.72*smoothstep(.2,.68,vUv.y);
        vec3 c = texture2D(plate,vUv).rgb; float w = 1.;
        for(int i=0;i<20;i++){
          float a=2.39996*float(i), q=sqrt((float(i)+.5)/20.);
          vec3 s=texture2D(plate,vUv+spread*r*q*vec2(cos(a),sin(a))).rgb; float k=1.+.35*min(4.,dot(s,vec3(.33)));
          c+=s*k; w+=k;
        }
        gl_FragColor=vec4(c/w,1.);
      }`,
    depthTest:false, depthWrite:false
  })),
  release() { this.plate?.dispose(); this.plate = this.quad.material.uniforms.plate.value = null; }
};
launchLens.quad.frustumCulled=false; launchLens.quad.renderOrder=-1000; launchLens.quad.visible=false; scene.add(launchLens.quad);
function drawLaunch() {
  const scale = Math.min(.5,720/glCanvas.width), lens = launchLens, uniforms = lens.quad.material.uniforms;
  const fw = Math.max(1,Math.floor(glCanvas.width*scale)), fh = Math.max(1,Math.floor(glCanvas.height*scale));
  if (!lens.plate || lens.plate.width !== fw || lens.plate.height !== fh) {
    lens.release(); lens.plate = PIPE.target(fw,fh,{depth:true});
    uniforms.plate.value = lens.plate.texture;
    uniforms.spread.value.set(.0062*fh/fw,.0062);
  }
  const foreground = [drone,gimbal,gimbalYoke,blobShadow,BASE.children[0],apron.mesh];
  const background = [WORLD.groups.valley,sky,pilot,...BASE.children.slice(1)];
  const shadow = renderer.shadowMap.needsUpdate;
  const hidden = foreground.filter(o=>o.visible);
  hidden.forEach(o=>o.visible=false);
  renderer.shadowMap.needsUpdate=false;
  PIPE.scene(menuCam,lens.plate);
  hidden.forEach(o=>o.visible=true);
  const far = background.filter(o=>o.visible);
  far.forEach(o=>o.visible=false); lens.quad.visible=launchTurf.visible=true; window._foliageU?.uFocus?.value.set(1.3,3.4);
  renderer.shadowMap.needsUpdate=shadow;
  PIPE.scene(menuCam);
  lens.quad.visible=launchTurf.visible=false; window._foliageU?.uFocus?.value.set(1e4,2e4); far.forEach(o=>o.visible=true);
}

function renderMenu(now) {
  if (document.hidden || $('#menu').hidden || APP.panel || $('#training').open || !$('#loader').hidden) return;
  if (now < nextMenuDraw) {
    // WebKit may clear the first composited frame after revealing or resizing the canvas.
    // Present the saved picture once more, without advancing the scene or starting a loop.
    if (presentStill) {
      presentStill = false;
      PIPE.show(PIPE.hdr, 0, 0, innerWidth, innerHeight);
      copyAfterResize?.();
    }
    return;
  }
  if ($('#places').open && !DAY.from) return;
  // A CPU renderer can spend seconds on each decorative frame. Keep the
  // preview interactive, drawing on a drag, tour step or lighting change.
  const still = APP.started || stillMenu.matches || softwareGPU, opening = !still && (INTRO.t < 4.4 || !!DAY.from), dt = clamp((now - (INTRO.last || now)) / 1000, 0, .1); INTRO.last = now;
  // Full rate while something is happening, then ease off. Slow machines settle at 15 fps.
  if (opening && dt) { INTRO.gaps += dt; INTRO.n++; }
  const w = innerWidth, h = innerHeight, r = preview.getBoundingClientRect();
  if (!r.width || !r.height) return;
  presentStill = still && !DAY.from;
  nextMenuDraw = presentStill ? Infinity : opening ? 0 : now + (INTRO.n && INTRO.gaps / INTRO.n > .042 ? 1000/15 : 1000/31);
  padStakes.visible = APP.started;
  INTRO.sx = .5 - (r.left + .5*r.width) / w;
  INTRO.sy = .5 - (r.top + .5*r.height) / h;
  if (APP.started) {
    // Center the paused flight inside the same preview window.
    menuCam.copy(cam);
    menuCam.setViewOffset(w,h,INTRO.sx*w,INTRO.sy*h,w,h);
    updateWorldAnim(dt,skyUniforms.uTime.value);
  } else {
    const e = launchSequence(dt,still), t = still ? 0 : INTRO.t, inspect = INTRO.part >= 0;
    const angle = inspect ? PARTS[INTRO.part][3] : INTRO.angle + (1-e)*.74;
    const d = lerp(.69,.93,e), span = Math.min(.79*r.width,1.55*r.height);
    menuCam.position.set(Math.sin(angle)*d,.243 + (1-e)*.094,-Math.cos(angle)*d);
    menuCam.lookAt(0,.092,0);
    menuCam.fov = 2 * Math.atan(.24*h / (span*d)) / DEG;
    menuCam.setViewOffset(w,h,INTRO.sx*w,INTRO.sy*h,w,h);
    VIEW.beauty = true;
    updateWorldAnim(still ? .066 : dt,t);
    updateDroneVisual(still ? 0 : dt,t);
    updatePilot(0,t);
    HERO.follow(drone.position);
    if (opening || renderer.shadowMap.needsUpdate) { sun.target.position.set(0,0,0); sun.position.copy(SUN_DIR).multiplyScalar(260); renderer.shadowMap.needsUpdate = true; }
  }
  glowUniforms.uPx.value = glCanvas.height / 2;
  menuCam.aspect = w/h;
  menuCam.updateProjectionMatrix();
  sky.position.copy(menuCam.position);
  renderer.info.reset();
  const guides = COURSE.group.visible;
  COURSE.group.visible = false;
  if (APP.started || renderTier === 'low') PIPE.scene(menuCam);
  else drawLaunch();
  PIPE.show(PIPE.hdr, 0, 0, w, h);
  copyAfterResize?.();
  COURSE.group.visible = guides;
  pointAtPart(r);
  if (!preview.classList.contains('live')) preview.classList.add('live');
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, .085); last = now;
  if (APP.lost) { updateAudio(0); return; }
  if (APP.paused) {
    timing.start = timing.frames = 0;
    renderMenu(now);
    if (now >= menuPoll) {
      menuPoll = now + (APP.panel === 'controls' || GP.connected ? 45 : 175); // quick button taps must not fall between polls
      const connected = GP.connected;
      pollGamepad(); updateAudio(dt);
      if (connected !== GP.connected) inputStatus();
      if (APP.panel === 'controls') updateAxesLive();
    }
    return;
  }
  adaptQuality(now);
  tick(dt, now / 1000);
}
stillMenu.addEventListener('change', () => {
  nextMenuDraw = 0;
  if (stillMenu.matches) INTRO.t = Math.max(4.4, INTRO.t);
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) nextMenuDraw = 0;
  if (document.hidden && APP.started && !APP.paused) { toggleMenu(true); updateAudio(0); }
  last = performance.now();
});
function tick(dt, t) { update(dt, t); draw(dt, t); }
function update(dt, t) {
  pollGamepad(); combineSticks(dt); mapSticks();
  if (!APP.paused) {
    checkCSC(dt); updateHolds(dt); updateGimbal(dt);
    simT += dt; updateWind(dt); updateNear(D.pos.x, D.pos.z, 45);
    if ((radarT -= dt) <= 0) { radarT = 0.066; scanRadar(); }
    D.yawStep = 0;
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) stepFlight(h);
    updateBattery(dt);
    if (D.lowBatT > 0) {
      D.lowBatT -= dt;
      if (D.rthPrompt) D.rthPrompt.t = Math.max(0, D.lowBatT);
      if (D.lowBatT <= 0) { D.lowBatT = -1; D.rthPrompt = null; startAuto('rth'); }
    }
    if (D.rec) D.recT += dt;
    if (WORLD.city) CITY.update(dt); else for (const m of MOVERS) m(dt);
    updateLesson(dt);
    updateCoach(dt);
    updateRace(dt);
    updateNudge(dt);
    gimbalShown -= dt;
  }
  updateCourse(t, !APP.paused && (!!L.cur || COACH.active || RACE.active) && !D.crashed, dt);
}
const _sunSnap = new V3();
function updateWorldAnim(dt, t) {
  skyUniforms.uTime.value = t;
  updateTod(dt); DAY.ambient(); ENV.tick();
  treeSway.uTime.value = t;
  if (window._foliageU) {
    window._foliageU.uTime.value = t;
    const lawn = apron.mesh;
    lawn.visible = !WORLD.city && renderTier !== 'low';
    const range = APP.started ? cam.position.distanceTo(BASE.position) : 0;
    lawn.count = Math.floor((renderTier === 'high' ? lawn.instanceMatrix.count : 3400)*(1-smoothstep(2.4,6.5,range))); // two-centimetre blades are gone from sight a few metres up
    window._foliageU.uWind.value.set(W.x, W.z);
  }
  // 3D animated windsock: yaw tracks downwind vector W, droop & ripple scale with windSpeed
  if (WINDSOCK.pivot) {
    const ws = windSpeed;
    const tgtYaw = ws > 0.15 ? Math.atan2(W.x, W.z) : Math.atan2(WIND_DIR.x, WIND_DIR.z);
    WINDSOCK.yaw += wrapPi(tgtYaw - WINDSOCK.yaw) * (1 - Math.exp(-dt * 4));
    WINDSOCK.pivot.rotation.y = WINDSOCK.yaw;
    const tgtDroop = lerp(1.18, 0.06, smoothstep(0.0, 9.5, ws)); // +X rot dips +Z tail downward
    WINDSOCK.droop = lerp(WINDSOCK.droop, tgtDroop, 1 - Math.exp(-dt * 5));
    const flutter = 0.03 + clamp(ws / 10, 0, 1) * 0.09;
    WINDSOCK.segs.forEach((seg, i) => {
      const wave = Math.sin(t * (3.8 + ws * 1.45) - i * 1.25) * flutter;
      seg.rotation.x = (i === 0 ? WINDSOCK.droop * 0.58 : WINDSOCK.droop * 0.14) + wave * 0.5;
      seg.rotation.y = Math.cos(t * (4.2 + ws * 1.3) - i * 1.1) * flutter * (0.6 + i * 0.25);
    });
  }
  // blinking red aviation obstruction beacons
  for (const b of BEACONS) {
    const ph = (t * 0.72 + b.phase) % 1;
    const pulse = ph < 0.28 ? Math.sin(ph / 0.28 * Math.PI) : 0;
    b.bulbMat.emissiveIntensity = 0.35 + pulse * 6.0;
    b.haloMat.opacity = 0.12 + pulse * 0.88;
  }
}
// Everything that would not be there, or would tint the light, when the reflections are photographed.
HERO.casters.children = [drone, gimbal, gimbalYoke];
// Screws, lights and hinge pins throw no shadow worth a draw call.
for (const part of HERO.casters.children) part.traverse(o => { if (o.isMesh && o.castShadow) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < .0145) o.castShadow = false; } });
ENV.hidden = () => [drone, gimbal, gimbalYoke, pilot, BASE, blobShadow, DR.auxPool, DR.downwash, FX.cloud, TRAIL.mesh, STREAK.mesh, COURSE.group];
function draw(dt, t) {
  draw.f = (draw.f || 0) + 1; renderer.info.reset();
  updateWorldAnim(dt, t);
  updateDroneVisual(dt, t); updatePilot(dt, t);
  const W = innerWidth, H = innerHeight; padStakes.visible = true;
  updateCameras(dt, W / H); if (DAY.moved || renderTier === 'high' || draw.f % 2 || D.vel.lengthSq() > .1) HERO.follow(drone.position); // a hovering drone's shadow can wait a frame
  FX.update(dt); TRAIL.update(dt, cam.position); STREAK.update(dt);
  const rcWrapEl = $('#rcWrap'), rcOn = APP.started && !rcWrapEl.hidden && $('#menu').hidden;
  // with the remote docked at the bottom, shift the view so the drone sits in the open sky above it, not behind the phone
  VIEW.lift = lerp(VIEW.lift || 0, rcOn && VIEW.mode !== 'fpv' ? Math.min(rcWrapEl.offsetHeight * .32, H * (L.cur?.locked ? .17 : .105)) / H : 0, VIEW.blend ? 1 : 1 - Math.exp(-dt * 7));
  const ox = VIEW.sx * W, oy = VIEW.sy * H + VIEW.lift * H * (VIEW.blend ? clamp(VIEW.blend.t * 1.4 - .4, 0, 1) : 1);
  if (!VIEW.dbg && (Math.abs(ox) > .5 || Math.abs(oy) > .5)) cam.setViewOffset(W, H, ox, oy, W, H); else cam.clearViewOffset();
  cam.updateProjectionMatrix();
  // texel-snapped directional shadows (eliminates edge shimmer & popping)
  if (draw.f <= 2 || DAY.moved || ((D.airborne || D.crashed) && draw.f % shadowCadence === 0) || draw.f % 15 === 0) {
    DAY.moved = false;
    const texel = (shadowHalf * 2) / sun.shadow.mapSize.x;
    const sr = Math.round(D.pos.dot(SUN_RIGHT) / texel) * texel;
    const su = Math.round(D.pos.dot(SUN_UP) / texel) * texel;
    const sf = D.pos.dot(SUN_DIR);
    _sunSnap.copy(SUN_RIGHT).multiplyScalar(sr).addScaledVector(SUN_UP, su).addScaledVector(SUN_DIR, sf);
    sun.target.position.copy(_sunSnap);
    sun.position.copy(_sunSnap).addScaledVector(SUN_DIR, 260);
    renderer.shadowMap.needsUpdate = true;
  }
  if (APP.photoReq) { APP.photoReq = false; capturePhoto(W, H); }
  if (D.rec) captureVideoFrame(); else PIPE.release('capture');
  if (rcOn && (!draw.hadRemote || draw.f % (D.airborne ? rcCadence : 8) === 0)) { // live camera feed for the phone on the remote
    fpvCam.aspect = RC_ASPECT; fpvCam.fov = fpvFov(RC_ASPECT); fpvCam.updateProjectionMatrix(); sky.position.copy(fpvCam.position);
    PIL.screen.visible = false; glowUniforms.uPx.value = feed.height / 2;
    PIPE.scene(fpvCam, feed);
    PIL.screen.visible = true;
  }
  draw.hadRemote = rcOn;
  sky.position.copy(cam.position); glowUniforms.uPx.value = glCanvas.height / 2;
  PIPE.look.uTime.value = t % 7 * 61; PIPE.frame(cam);
  if (rcOn) {
    const hand = VIEW.hand ||= { yaw: 0, y: 0, x: 0 }, e = cam.matrixWorld.elements;
    if (VIEW.mode === 'pilot') { const yaw = Math.atan2(e[8], e[10]), up = Math.asin(clamp(-e[9], -1, 1)); hand.yaw += wrapPi(yaw - hand.yaw) * (1 - Math.exp(-dt * 2.6)); hand.x = clamp(wrapPi(yaw - hand.yaw) * W * .42, -150, 150); hand.y = lerp(hand.y, clamp((up - .04) * H * .42, -14, rcWrapEl.offsetHeight * .46), 1 - Math.exp(-dt * 6)); }
    else { hand.x *= Math.exp(-dt * 8); hand.y *= Math.exp(-dt * 8); hand.yaw = Math.atan2(e[8], e[10]); }
    const shift = Math.abs(hand.x) + Math.abs(hand.y) > .4 ? `${hand.x.toFixed(1)}px ${(hand.y + 1.5 * Math.sin(simT * 1.55)).toFixed(1)}px` : ''; if (hand.css !== shift) rcWrapEl.style.translate = hand.css = shift;
    const r = rcWrapEl.getBoundingClientRect(); frameRC(r.width / r.height); updateRC(dt, t);
    RC.screen.material.color.setScalar(renderer.toneMappingExposure / RC.exposure); // the phone shows the picture as the drone's camera exposed it
    PIPE.overlay(rcScene, rcCam, r.left, H - r.bottom, r.width, r.height, RC.exposure);
    placeLabels(r.width, r.height);
  }
  // On the ground a distant aircraft shrinks to a few pixels, so a spotting scope keeps it readable.
  const scope = VIEW.mode === 'pilot' && !D.crashed && cam.position.distanceTo(D.pos) > 15;
  const pipOn = (scope || S.pip && !COACH.active) && W > 900 && H > 510 && APP.started && !APP.paused && VIEW.mode !== 'fpv' && !VIEW.blend && (scope || (renderTier !== 'low' && !rcOn && VIEW.mode !== 'pilot'));
  pipEl.hidden = !pipOn; if (pipOn && pipEl.scope !== scope) { pipEl.scope = scope; pipEl.classList.toggle('scope', scope); pipEl.firstElementChild.textContent = scope ? 'Spotting scope' : 'Drone camera'; }
  if (pipOn) {
    const r = pipEl.getBoundingClientRect(), x = r.left, y = H - r.bottom, w = r.width, h = r.height;
    if (scope) { scopeCam.position.copy(cam.position); scopeCam.lookAt(VIEW.pt.distanceTo(D.pos) < 3 ? D.pos : VIEW.pt); scopeCam.aspect = w / h; scopeCam.fov = clamp(2 * Math.atan(1.05 / cam.position.distanceTo(D.pos)) / DEG, .8, 30); scopeCam.updateProjectionMatrix(); }
    const pipCam = scope ? scopeCam : fpvCam; glowUniforms.uPx.value = h * renderer.getPixelRatio() / 2;
    fpvCam.aspect = w / h; fpvCam.fov = fpvFov(w / h); fpvCam.updateProjectionMatrix();
    sky.position.copy(pipCam.position);
    PIPE.inset(pipCam, x, y, w, h);
  }
  copyAfterResize?.();
  updateHUD(dt);
  if (!$('#mapPanel').hidden && (!draw.nextMap || t >= draw.nextMap)) { drawNav(); draw.nextMap = t + .045; }
  if (!VIEW.clean) drawOverlay(W, H);
  updateTouch(); updateKeybar(); updateAudio(dt); updateMotionUI();
  if (APP.panel === 'controls') updateAxesLive();

}
if (/debug/.test(location.search)) window.__T = { audio: () => AU, apron, tick, update, draw, cam, scene, THREE, D, keys, trees, nearRoad, roads, L, COACH, S, VIEW, MODES, avoidOn, batteryVoltage, flightTimeStr, startLesson, startCoach, startFree, setHudMode, INP: () => INP, STK, COURSE, lessonText: lessonCopy, coachHint: () => rcGhost, coachSay: () => { updateStickCoach.html = ''; updateStickCoach(); return $('#lSay').innerHTML; }, setTod, chooseTod, DAY, FX, TRAIL, poseFold, DR, RACE, GATES, startRace, goPlace, applyQuality, WORLD, CITY, PLACES, wireDist, INTRO, VIEW, UI, OBST, terrainH, sdfObs, renderer, drone, gimbal, pilot, PILOT, RC, rcScene, rcCam, frameRC, setView, sky, APP, PIPE, ENV, MIRROR, HERO, TOD, SKIES, hangSky, applyTod, skyUniforms, sun, hemi, plantTrees, TREES, GROVES };

/* ---------- boot ---------- */
buildRC(); resetDrone(); setView('chase', true); applyHudMode(); applyQuality(); refreshMenu(); chooseTod(S.tod, true);
if (!stillMenu.matches && !softwareGPU) { poseFold(1); DR.dark = true; }
// Link main and controller programs before handing the sticks to the pilot.
$('#bootStatus').textContent = 'Preparing the aircraft…';
await Promise.all([PIPE.compile(scene, cam), PIPE.compile(rcScene, rcCam, PIPE.overlayTarget(2, 2))]);
ENV.now(); MIRROR.take(true);
$('#bootStatus').hidden = true;
$$('#btnStart, #btnFree, #btnRace, #btnShowLessons, #tour, #btnLaunchCoach, #hudChoice, #stickChoice, .launch-nav [data-panel]').forEach(b => b.disabled = false);
window.removeEventListener('error', showBootError);
window.removeEventListener('unhandledrejection', showBootError);
// The website links to app/#lesson=3 so that search engines see one page, not twenty. ?lesson=3 keeps working.
const entry = new URLSearchParams(location.search);
for (const [k, v] of new URLSearchParams(location.hash.slice(1))) entry.set(k, v);
const chosen = LESSONS[Number(entry.get('lesson')) - 1];
if (chosen) withPlace(chosen.place || 'valley', () => startLesson(chosen.id));
else if (entry.get('fly') === 'coach') startCoach();
else if (entry.get('fly') === 'free') { const at = entry.get('place'); if (PLACES[at]) S.place = at; withPlace(S.place, startFree); }
else if (entry.get('fly') === 'race') startRace();
requestAnimationFrame(frame);

