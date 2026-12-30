/* ---------- quality, resize ---------- */
let renderTier = 'high';
// modestGPU (render.js): integrated and mobile graphics start one step down, so the first seconds are smooth. Auto still climbs if there is room.
const timing = { start:0, frames:0, slow:0, fast:0 };
let resScale = 1, eased = 0; // steps already given up inside the current tier
const drops = { high: 0, medium: 0 };
function adaptQuality(now) {
  if (S.quality !== 'auto') return;
  if (!timing.start) timing.start = now;
  timing.frames++;
  const span = now - timing.start;
  if (span < 1400) return;
  const fps = timing.frames * 1000 / span;
  timing.start = now; timing.frames = 0;
  timing.slow = fps < (resScale < 1 ? 27 : 40) ? timing.slow + 1 : 0;
  timing.fast = fps > 57 ? timing.fast + 1 : 0;
  // Give up what is missed least first: contact shading, half the edge samples, a little sharpness, and only then scenery.
  if (timing.slow >= 2 && renderTier !== 'low') {
    if (++eased === 1 && !(renderTier === 'high' && !modestGPU)) eased = 2; // nothing to give up here, on to the next step
    if (eased === 2 && modestGPU) eased = 3;
    if (eased > 3) { drops[renderTier]++; applyQuality(renderTier === 'high' ? 'medium' : 'low'); }
    else { timing.slow = 0; if (eased === 3) resScale = .8; pictureQuality(); resize(); }
  }
  // Separate thresholds, a long recovery window and a memory of what failed avoid switching back and forth.
  if (timing.fast >= 8 && renderTier !== 'high') { const up = renderTier === 'low' ? 'medium' : 'high'; if (drops[up] < 2) applyQuality(up); else timing.fast = 0; }
}
// Two edge samples instead of four save 2.4 ms on an Intel chip and are hard to tell apart in motion. Contact shading
// needs the depth picture, so only separate graphics cards get it. Call resize() afterwards.
function pictureQuality() {
  const low = renderTier === 'low';
  PIPE.setup({ msaa: low ? 0 : eased > 1 || modestGPU ? 2 : 4, smooth: low, bloom: !low, ao: renderTier === 'high' && !modestGPU && !eased }, false);
}
function applyQuality(tier) {
  const initial = softwareGPU ? 'low' : modestGPU || matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
  const q = renderTier = S.quality === 'auto' ? tier || initial : S.quality;
  timing.start = timing.frames = timing.slow = timing.fast = 0; resScale = 1; eased = 0;
  // shadow map size, frustum & update cadence
  const ms = q === 'low' ? 1024 : 2048;
  shadowHalf = q === 'high' ? 55 : q === 'medium' ? 42 : 28;
  shadowCadence = q === 'high' ? 2 : q === 'medium' ? 3 : 5;
  sunFraming(APP.started ? shadowHalf : 2.2);
  if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  HERO.size(q === 'low' ? 512 : q === 'high' && !modestGPU ? 2048 : 1024);
  renderer.shadowMap.needsUpdate = true;
  rcCadence = q === 'low' ? 4 : q === 'medium' ? 3 : 2;
  uiCadence = q === 'high' ? 4 : q === 'medium' ? 6 : 10;
  // water, terrain & foliage detail tiers
  waterUniforms.uQuality.value = q === 'high' ? 2 : q === 'medium' ? 1 : 0;
  MIRROR.resize(q);
  terrainUniforms.uSlopeDetail.value = q === 'low' ? 0 : 1; surfaceDetail(q !== 'low');
  if (window._foliageU) window._foliageU.uSwayAmp.value = q === 'high' ? 1.0 : q === 'medium' ? 0.45 : 0.0;
  treeSway.uSwayAmp.value = q === 'low' ? 0 : 1;
  pictureQuality(); resize();
}
function resize() {
  nextMenuDraw = 0;
  const W = innerWidth, H = innerHeight;
  const budget = renderTier === 'high' ? 3200000 : renderTier === 'medium' ? 1700000 : 850000;
  const ratio = Math.min(devicePixelRatio, renderTier === 'high' ? 2 : renderTier === 'medium' ? 1.25 : .88, Math.sqrt(budget / (W*H))) * resScale;
  if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  renderer.setSize(W, H, false);
  const width = Math.floor(Math.min(glCanvas.width, glCanvas.height*RC_ASPECT, renderTier==='high'?560:renderTier==='medium'?440:320));
  if (feed.width !== width) {
    feed.dispose();
    feed = PIPE.target(width, Math.floor(width / RC_ASPECT), { samples: renderTier === 'low' || modestGPU ? 0 : 4, depth: true });
    RC.screen.material.map = PIL.screen.material.map = feed.texture;
    draw.hadRemote = false;
  }
  PIPE.resize(glCanvas.width, glCanvas.height);
  const dpr = Math.min(devicePixelRatio || 1, 2); ov.width = W * dpr; ov.height = H * dpr; oc.setTransform(dpr, 0, 0, dpr, 0, 0);
  cam.aspect = W / H; cam.updateProjectionMatrix(); applyLayout();
}
addEventListener('resize', resize);

/* ---------- the graphics driver can reset under any page: say so instead of showing a black screen ---------- */
function graphicsLost() {
  APP.lost = true; APP.paused = true;
  const media = APP.photos.length + clips.length;
  showModal({
    eyebrow: 'Flight paused', title: 'The 3D view stopped working',
    body: `<p>${media ? 'Reloading clears the gallery. Download any photos or clips you want to keep, then reload the trainer with graphics set to Low.' : 'Reload the trainer with graphics set to Low.'}</p>`,
    buttons: [{ label: 'Reload with low graphics', cls: 'primary', fn: () => { S.quality = 'low'; saveS(); location.reload(); } }, ...(media ? [{ label: 'Open gallery', fn: () => openPanel('photos') }] : [])]
  });
}
glCanvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (VIEW.clean) setCleanView(false); pauseFlight(); if (!APP.panel) graphicsLost(); else APP.lost = true; });

/* ---------- photos ---------- */
const clips = [];
let recording = null;
document.addEventListener('visibilitychange', () => { if (document.hidden && recording) stopRec(); });
function saveMedia(list, blob, ext, limit) {
  list.unshift({ url: URL.createObjectURL(blob), name: `mavic-${Date.now()}.${ext}`, kept: !!L.cur }); // lesson shots are practice
  if (list.length > limit) URL.revokeObjectURL(list.pop().url);
  if (APP.panel === 'photos') openPanel('photos');
}
// Photos and clips live in this tab only, so ask before a free-flight shot is lost.
addEventListener('beforeunload', e => { if (!APP.lost && [...clips, ...APP.photos].some(m => !m.kept)) e.preventDefault(); });
function captureGimbal(ctx) {
  // Develop the picture on the canvas and copy it before the main view takes its place.
  const { width, height } = ctx.canvas;
  const scale = Math.min(1, glCanvas.width / width, glCanvas.height / height);
  const w = Math.floor(width * scale), h = Math.floor(height * scale), ratio = renderer.getPixelRatio();
  const screen = PIL.screen.visible, guides = COURSE.group.visible;
  try {
    PIL.screen.visible = COURSE.group.visible = false;
    fpvCam.layers.enable(GRASS_LAYER);
    fpvCam.aspect = width / height; fpvCam.fov = fpvFov(fpvCam.aspect); fpvCam.updateProjectionMatrix();
    sky.position.copy(fpvCam.position); glowUniforms.uPx.value = glCanvas.height / 2;
    PIPE.inset(fpvCam, 0, 0, w / ratio, h / ratio, true, 'capture');
    ctx.drawImage(glCanvas, 0, glCanvas.height - h, w, h, 0, 0, width, height);
  } finally {
    fpvCam.layers.disable(GRASS_LAYER);
    PIL.screen.visible = screen; COURSE.group.visible = guides;
  }
}
function captureVideoFrame() {
  if (APP.paused) return stopRec();
  const now = performance.now();
  if (now < recording.next) return;
  recording.next = Math.max(now - 16, recording.next) + 1000 / 24;
  try {
    captureGimbal(recording.ctx);
    recording.recorder.stream.getVideoTracks()[0].requestFrame?.();
  }
  catch { recording.failed = true; stopRec(); }
}
function capturePhoto(W, H) {
  D.shutterT = 0.35;
  const c = document.createElement('canvas');
  const scale = Math.min(1, 1920 / Math.max(glCanvas.width, glCanvas.height));
  c.width = Math.round(glCanvas.width * scale); c.height = Math.round(glCanvas.height * scale);
  try {
    captureGimbal(c.getContext('2d'));
    c.toBlob(blob => {
      if (!blob?.size) return toast('Couldn’t save the photo. Try again.', 'warn');
      saveMedia(APP.photos, blob, 'jpg', 30);
      toast('Photo added to Gallery', 'ok');
    }, 'image/jpeg', 0.92);
  } catch { return toast('Couldn’t save the photo. Try again.', 'warn'); }
  const f = $('#flash'); f.style.transition = 'none'; f.style.opacity = 0.75; void f.offsetWidth; f.style.transition = 'opacity .35s'; f.style.opacity = 0;
  sfx.shutter();
  L.cur?.onPhoto?.();
}

