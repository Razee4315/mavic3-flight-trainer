/* =====================================================================
   UI — audio, toasts, buttons, cameras, HUD, map, overlay, RC-N1 remote
   ===================================================================== */
const APP = {
  started: false, paused: true, photos: [], photoReq: false,
  startCSCAssist() {
    initAudio();
    if (D.crashed) return;
    if (D.airborne) { toast('This motor control only works on the ground', 'warn'); return; }
    if (D.locked) { toast('Motors are locked in this lesson', 'warn'); return; }
    CSC_ASSIST.active = true; CSC_ASSIST.t = 0; CSC_ASSIST.fired = false;
  },
  confirmRth() {
    D.lowBatT = -1; D.rthPrompt = null;
    startAuto('rth');
  },
  cancelRth() {
    if (D.lowBatT > 0 || D.rthPrompt) {
      D.lowBatT = -1; D.rthPrompt = null;
      toast('Return cancelled. Land soon.', 'warn');
      sfx.beep(650);
    }
  }
};
/* ---------- flight audio: embedded location loops and reactive motor mix ---------- */
const sounds = { rotor:'./sound/rotor.mp3', valley:'./sound/valley.mp3', lake:'./sound/lake.mp3', city:'./sound/city.mp3' };
// Decode the two needed loops after a gesture. A decoder failure leaves the
// original motor model, wind and safety cues available even when offline.
function soundLoop(key) {
  if (key in AU.loops) return AU.loops[key];
  AU.loops[key] = null;
  const data = sounds[key];
  // The offline file carries its sounds inside it. The hosted page keeps them beside it.
  const bytes = data.startsWith('data:') ? Promise.resolve(Uint8Array.from(atob(data.slice(data.indexOf(',')+1)), ch => ch.charCodeAt(0)).buffer)
    : fetch(data).then(r => r.ok ? r.arrayBuffer() : Promise.reject());
  bytes.then(b => AC.decodeAudioData(b)).then(buffer => {
    const source = AC.createBufferSource(), gain = AC.createGain();
    source.buffer = buffer; source.loop = true; gain.gain.value = 0;
    source.connect(gain);
    gain.connect(key === 'rotor' ? AU.motorFilter : AU.master);
    source.start();
    AU.loops[key] = {source, gain:gain.gain};
  }).catch(() => {});
  return null;
}
let AC = null, AU = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const master = AC.createGain(); master.gain.value = S.volume; master.connect(AC.destination);
  const mg = AC.createGain(); mg.gain.value = 0;
  const pan = AC.createStereoPanner?.();
  if (pan) { mg.connect(pan); pan.connect(master); } else mg.connect(master);
  // Subtle blade-pass amplitude modulation for authentic 4-rotor harmonic beating
  const modGain = AC.createGain(); modGain.gain.value = 1; modGain.connect(mg);
  const lfo = AC.createOscillator(), lfoGain = AC.createGain();
  lfo.type = 'sine'; lfo.frequency.value = 18; lfoGain.gain.value = 0.08;
  lfo.connect(lfoGain); lfoGain.connect(modGain.gain); lfo.start();
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 0.9; lp.connect(modGain);
  // Four slightly mismatched blade-pass tones with alternating rotor directions.
  const wave = AC.createPeriodicWave(new Float32Array(9),
    new Float32Array([0, 1, .58, .26, .32, .13, .08, .12, .04]));
  const oscs = [-13, -4, 6, 15].map(detune => {
    const o = AC.createOscillator(); o.setPeriodicWave(wave); o.detune.value = detune;
    const g = AC.createGain(); g.gain.value = .24; o.connect(g); g.connect(lp); o.start();
    return o;
  });
  const buf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ns = AC.createBufferSource(); ns.buffer = buf; ns.loop = true;
  const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 820; bp.Q.value = 0.65;
  const ng = AC.createGain(); ng.gain.value = 0.52; ns.connect(bp); bp.connect(ng); ng.connect(lp); ns.start();
  const air = AC.createBiquadFilter(), airG = AC.createGain();
  air.type = 'bandpass'; air.frequency.value = 340; air.Q.value = .4; airG.gain.value = 0;
  ns.connect(air); air.connect(airG); airG.connect(master);
  const motorFilter = AC.createBiquadFilter();
  motorFilter.type = 'lowpass'; motorFilter.Q.value = -.5;
  motorFilter.connect(pan || master);
  AU = { air, airG, loops: {}, motorFilter, pan, right: new V3(), offset: new V3(), ng, master, mg, modGain, lfo, lfoGain, lp, oscs, bp, buf };
}
function tone(f, d = 0.1, v = 0.15, type = 'sine', when = 0) {
  if (!AC) return; const t = AC.currentTime + when; const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + d + 0.05);
}
function noiseBurst(d, v, f, type = 'lowpass', when = 0) {
  if (!AC) return; const t = AC.currentTime + when; const s = AC.createBufferSource(); s.buffer = AU.buf;
  const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const g = AC.createGain();
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(fl); fl.connect(g); g.connect(AU.master); s.start(t, Math.random()); s.stop(t + d + 0.05);
}
const sfx = {
  gate(n = 1) { const f = 587 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][(n - 1) % 8] / 12); tone(f * 1.5, .16, .09); tone(f * 2.25, .30, .07, 'sine', .07); noiseBurst(.22, .05, 5200, 'highpass', .02); },
  ding() { tone(1318, .12, .1); tone(1760, .18, .09, 'sine', .08); },
  start() { tone(523, .1, .08); tone(659, .1, .08, 'sine', .1); tone(784, .15, .08, 'sine', .2); },
  rcChime(on = true) { (on ? [587, 784, 988, 1175] : [1175, 988, 784, 587]).forEach((f, i) => tone(f, .14, .08, 'sine', i * .11)); },
  crash() { noiseBurst(.7, .7, 600); tone(70, .5, .3, 'sawtooth'); },
  shutter() {
    noiseBurst(.018, .42, 4200, 'highpass', 0);
    tone(1950, .025, .07, 'triangle', 0);
    noiseBurst(.026, .28, 2200, 'bandpass', .055);
    tone(1320, .02, .045, 'sine', .055);
  },
  beep(f = 900) { tone(f, .06, .07, 'square'); },
  done() { [523, 659, 784, 1046].forEach((f, i) => tone(f, .18, .08, 'triangle', i * .09)); }
};
function updateAudio(dt) {
  if (!AC || !AU) return;
  const t = AC.currentTime;
  const pilot = VIEW.mode === 'pilot', onboard = VIEW.mode === 'fpv';
  const offset = AU.offset.subVectors(D.pos, cam.position);
  const distance = onboard ? 0 : offset.length();
  const dir = offset.multiplyScalar(1 / Math.max(distance, 0.1));
  const side = onboard ? 0 : dir.dot(AU.right.set(1, 0, 0).applyQuaternion(cam.quaternion));
  AU.pan?.pan.setTargetAtTime(clamp(side * 2, -1, 1), t, .06);
  const radial = pilot ? clamp(D.vel.dot(dir), -30, 30) : 0;
  const airspeed = Math.hypot(D.vel.x - W.x, D.vel.z - W.z);
  const load = clamp((D.rpm - .45) * 2 + airspeed * .017, 0, 1);
  const f = (35 + D.rpm * 272) * 343 / (343 + radial);
  const split = D.yawRate * .012;
  AU.oscs.forEach((o, i) => {
    const drift = .003 * Math.sin(simT * (2 + i * .43) + i);
    o.frequency.setTargetAtTime(f * (1 + drift + (i % 2 ? split : -split) + (D.mot[i] - D.rpm) * .55), t, .045);
  });
  const att = 1 / Math.hypot(1, distance / (pilot ? 4 : 2.5));
  AU.lfo.frequency.setTargetAtTime(6 + D.rpm * 23, t, .08);
  AU.lfoGain.gain.setTargetAtTime(.05 + load * .09, t, .08);
  AU.lp.frequency.setTargetAtTime(400 + (onboard ? 950 : 2200) * (.4 + load) / (1 + .025 * distance), t, .09);
  AU.bp.frequency.setTargetAtTime(420 + D.rpm * 960 + airspeed * 18, t, .1);
  AU.ng.gain.setTargetAtTime(.32 + load * .48 + (onboard ? .28 : 0), t, .1);
  const on = (D.motors || D.rpm > 0.02) && !APP.paused;
  const rotor = !APP.paused && S.volume ? soundLoop('rotor') : AU.loops.rotor;
  const level = (.02 + D.rpm*.25 + load*.04)*att;
  AU.mg.gain.setTargetAtTime(on ? level*(rotor ? .33 : 1) : 0, t, .075);
  if (rotor) {
    // The recorded blade flutter follows thrust, radial speed and ground effect.
    const ground = 1-smoothstep(.1, 3, D.agl);
    rotor.source.playbackRate.setTargetAtTime(clamp(.39+D.rpm*1.12, .41, 1.52)*343/(343+radial), t, .055);
    rotor.gain.setTargetAtTime(on ? level*(2.35+.32*ground+.32*D.wash) : 0, t, .085);
    AU.motorFilter.frequency.setTargetAtTime((onboard ? 2400 : 6900)/(1+distance*.039), t, .085);
  }
  AU.master.gain.setTargetAtTime(S.volume, t, .05);
  const live = !APP.paused && S.volume && S.ambience;
  const low = 1/(1+Math.max(0,cam.position.y-2)/22);
  const rush = onboard ? airspeed*.012 : airspeed*.003;
  AU.airG.gain.setTargetAtTime(live ? S.ambience*clamp(windSpeed*.014+rush,0,.28) : 0, t, live ? .3 : .04);
  AU.air.frequency.setTargetAtTime(260+windSpeed*42+airspeed*16,t,.3);
  // Follow the shoreline even on a cross-country flight from the airfield.
  const shore = WORLD.city ? 0 : 1-smoothstep(1.7,2.5,lakeD(cam.position.x,cam.position.z));
  const bed = S.ambience*low*(onboard ? .56 : 1);
  for (const key of ['valley','lake','city']) {
    const weight = key === 'city' ? (WORLD.city ? .21 : 0) : key === 'lake' ? .64*shore :
      WORLD.city ? 0 : .34*(1-shore)*(1-.8*DAY.lamps);
    const loop = live && weight > .001 ? soundLoop(key) : AU.loops[key];
    if (loop) loop.gain.setTargetAtTime(live ? bed*weight : 0,t,live ? .42 : .045);
  }
  // Omnidirectional obstacle proximity beeps (includes upward sensor)
  if (avoidOn() && D.airborne && !APP.paused) {
    const m = Math.min(...D.radar, D.radarUp);
    if (m < 8) {
      updateAudio.bt = (updateAudio.bt || 0) - dt;
      if (updateAudio.bt <= 0) {
        tone(m < 2.5 ? 1500 : m < 4.5 ? 1200 : 980, .05, .06, 'square');
        updateAudio.bt = m < 2.5 ? 0.11 : m < 4.5 ? 0.22 : 0.38;
      }
    }
  }
  // Distinct subtle RTH slow-double-beep while RTH is active
  if (D.auto?.type === 'rth' && !APP.paused) {
    updateAudio.rt = (updateAudio.rt || 0) - dt;
    if (updateAudio.rt <= 0) {
      tone(880, 0.075, 0.045, 'sine', 0);
      tone(880, 0.075, 0.045, 'sine', 0.13);
      updateAudio.rt = 1.65;
    }
  } else updateAudio.rt = 0;
  // Slow RC warning chime during Smart Low-Battery RTH countdown
  if ((D.lowBatT > 0 || D.rthPrompt) && !APP.paused) {
    updateAudio.lt = (updateAudio.lt || 0) - dt;
    if (updateAudio.lt <= 0) {
      tone(1046, 0.09, 0.065, 'sine', 0);
      tone(784, 0.11, 0.055, 'sine', 0.12);
      updateAudio.lt = 1.0;
    }
  } else updateAudio.lt = 0;
}
let lastSay = '';
function say(text) { if (!S.voice || !S.volume) return; try { if (!window.speechSynthesis || text === lastSay && performance.now() - say.t < 4000) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.05; u.volume = Math.min(1, S.volume*1.1); speechSynthesis.speak(u); lastSay = text; say.t = performance.now(); } catch (e) { } }
say.t = 0;

/* ---------- interface motion ---------- */
const RACE = { active: false }; // filled in with the time trial, further down
const MANEUVERS = /* maneuver drawings */ {};
const icon = (name, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const UI = {
  rumble(strong, weak, ms) { try { GP.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); if (!GP.connected && touchSticksOn()) navigator.vibrate?.(ms / 5); } catch { } },
  pulse(kind = 'ok') { // a glow at the edge of the screen: green for a hit, red for a crash
    const p = $('#pulse'); p.className = kind; if (!stillMenu.matches) p.animate([{ opacity: 0 }, { opacity: 1, offset: .18 }, { opacity: 0 }], { duration: kind === 'bad' ? 1100 : 650, easing: 'ease-out' });
  },
  slide(seg, on) { // move the thumb of a segmented switch under the active button
    const b = [...seg.querySelectorAll('button')].find(on), t = seg.querySelector('i'); if (!b) return;
    seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    if (b.offsetWidth) { t.style.width = b.offsetWidth + 'px'; t.style.transform = `translateX(${b.offsetLeft}px)`; }
  },
  modeCard(m) {
    const e = $('#modeCard');
    clearTimeout(UI.mt);
    e.hidden = false;
    e.innerHTML = `<b>${MODES[m].name}</b> ${Math.round(U.s(MODES[m].vmax))} ${U.us()}  ·  ${avoidOn() ? 'Sensors on' : 'Sensors off'}`;
    UI.mt = setTimeout(() => e.hidden = true, 1800);
  },
  stars: n => `<div class="stars" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => `<span class="${i < n ? 'on' : ''}" style="--i:${i}">${icon('star')}</span>`).join('')}</div>`,
  confetti() {
    if (stillMenu.matches) return;
    const c = $('#fx'), g = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, cols = ['#ff7a1a', '#46c8ff', '#f3f5f6', '#3ddc84', '#ffc83d']; c.hidden = false;
    const P = Array.from({ length: 130 }, (_, i) => { const s = i % 2 ? 1 : -1, a = -Math.PI / 2 - s * (.25 + Math.random() * .6), v = H * (.9 + Math.random() * .8); return { x: W / 2 - s * W * .34, y: H * .82, vx: Math.cos(a) * v * .72, vy: Math.sin(a) * v, r: Math.random() * 6, w: 5 + Math.random() * 7, h: 8 + Math.random() * 9, s: (Math.random() - .5) * 14, c: cols[i % 5] }; });
    let last = performance.now(), t = 0; const id = UI.cid = {};
    const step = now => {
      const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; if (UI.cid !== id) return; g.clearRect(0, 0, W, H);
      if (t > 3.4) { c.hidden = true; return; }
      for (const p of P) { p.vy += H * 1.5 * dt; p.vx *= 1 - 1.6 * dt; p.vy *= 1 - 1.1 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.s * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.r * 1.7)); g.globalAlpha = clamp(3.4 - t, 0, 1); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); }
      requestAnimationFrame(step);
    }; requestAnimationFrame(step);
  }
};
// Per-frame interface state that has to feel immediate.
function updateMotionUI() {
  const hs = Math.hypot(D.vel.x, D.vel.z);
  $('#speedVig').style.opacity = (smoothstep(8, 21, hs) * .85).toFixed(2);
  if (L.cur && !D.crashed) updateStickCoach();
  showInputHint();
}
/* ---------- toasts ---------- */
let lastToast = '', lastToastT = 0;
function toast(msg, cls = '', ms = 2600) {
  const now = performance.now(); if (msg === lastToast && now - lastToastT < 1500) return; lastToast = msg; lastToastT = now;
  const box = $('#toasts'), t = document.createElement('div'); t.className = 'toast ' + cls; t.textContent = msg; box.appendChild(t);
  // Reserve the picture for flying. Keep an urgent warning ahead of routine feedback.
  for (const old of [...box.children]) if (old !== t && (cls === 'crit' || !old.classList.contains('crit'))) old.remove();
  if (box.children.length > 1) t.remove();
  setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.remove(), 400); }, ms);
}

/* ---------- controls ---------- */
const ZOOM_STEPS = [1, 2, 4, 7, 14, 28];
const FN = { held: false, usedZoom: false, cooldown: 0 };
function setMode(m) { if (D.mode === m) return; D.mode = m; if (L.cur?.steps[L.step].control !== 'modeBadge') UI.modeCard(m); sfx.beep(m === 'S' ? 1200 : 900); }
function togglePV() { rcPress('rcPV'); if (D.rec) stopRec(); D.video = !D.video; toast(D.video ? 'Video mode' : 'Photo mode'); }
function startRec() {
  if (APP.paused || recording) return;
  const canvas = document.createElement('canvas');
  if (!window.MediaRecorder || !canvas.captureStream) return toast('This browser cannot record video');
  canvas.width = 960; canvas.height = 540;
  let stream;
  try {
    const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    stream = canvas.captureStream(24);
    const mimeType = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find(type => MediaRecorder.isTypeSupported?.(type));
    const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), videoBitsPerSecond: 2500000 });
    const session = { ctx, recorder, next: 0, started: performance.now(), chunks: [] };
    recorder.ondataavailable = e => { if (e.data.size) session.chunks.push(e.data); };
    recorder.onerror = () => { session.failed = true; if (recording === session) stopRec(); };
    recorder.onstop = () => {
      if (recording === session) stopRec();
      if (session.failed || !session.chunks.length) return toast('Couldn’t save the clip. Close other tabs or lower the graphics quality in Settings and try again.', 'warn', 4200);
      const type = session.chunks[0].type || recorder.mimeType;
      const blob = new Blob(session.chunks, { type });
      if (blob.size < 32) return toast('Clip too short to save. Try recording for longer.', 'warn');
      saveMedia(clips, blob, type.includes('mp4') ? 'mp4' : 'webm', 5);
      toast(`Clip added to Gallery (${fmtT(session.duration)})`, 'ok');
    };
    recorder.start(1000);
    recording = session; D.rec = true; D.recT = 0;
  } catch {
    stream?.getTracks().forEach(track => track.stop());
    return toast('Couldn’t start recording. Try again.', 'warn');
  }
  sfx.beep(1000);
}
function stopRec() {
  if (!recording) return;
  const { recorder, started, failed } = recording;
  recording.duration = (performance.now() - recording.started) / 1000;
  recording = null; D.rec = false;
  // Give a newly started encoder time to flush its first frame on a quick double tap.
  const finish = () => {
    if (recorder.state !== 'inactive') recorder.stop();
    recorder.stream.getTracks().forEach(track => track.stop());
  };
  const remaining = 1000 - (performance.now() - started);
  if (!failed && remaining > 0) setTimeout(finish, remaining);
  else finish();
  sfx.beep(700);
}
function shutter() { if (APP.paused) return; rcPress('rcShutter'); if (D.video) { D.rec ? stopRec() : startRec(); } else APP.photoReq = true; }
function fnButton() { rcPress('rcFn'); D.gimbalTarget = Math.abs(D.gimbal) > 2 ? 0 : -90; sfx.beep(800); }
function cycleZoom() { const i = ZOOM_STEPS.indexOf(D.zoom); setZoom(ZOOM_STEPS[(i + 1) % ZOOM_STEPS.length]); }
function stepZoom(dir) { const i = ZOOM_STEPS.indexOf(D.zoom), cur = i < 0 ? 0 : i, nx = clamp(cur + dir, 0, ZOOM_STEPS.length - 1); if (nx !== cur) setZoom(ZOOM_STEPS[nx]); }
function setZoom(z) {
  D.zoom = z;
  for (const b of $$('#zoom button')) {
    b.classList.toggle('on', +b.dataset.z === z);
    b.setAttribute('aria-pressed', +b.dataset.z === z);
  }
  if (VIEW.mode !== 'fpv' && !D.locked) toast(`${z}× zoom · ${z >= 7 ? 'Telephoto' : 'Wide'} lens`, '', 1400);
}
function pausePress() {
  if (L.cur) L.st.paused = true;
  const countdown = D.lowBatT > 0 || D.rthPrompt, automatic = D.auto?.type;
  if (countdown) APP.cancelRth();
  if (!D.gps) {
    if (automatic && automatic !== 'force') endAuto();
    if (automatic === 'force') toast('Battery critically low. Landing continues.', 'crit');
    else toast('No GPS. Steer gently against the drift to slow down.', 'warn');
    return;
  }
  if (automatic && automatic !== 'force') endAuto({ rth: 'Return cancelled', land: 'Landing cancelled', takeoff: 'Take-off cancelled' }[automatic]);
  if (D.airborne) { D.pauseT = 2.5; D.pauseAge = 0; D.pauseNeutral = false; D.hold = null; D.altHold = null; }
  if (automatic === 'force') toast('Battery critically low. Landing continues.', 'crit');
  else if (!automatic && !countdown) toast(D.airborne ? 'Braking to a hover' : 'Use this in flight to brake and hover.');
  sfx.beep(700);
}
const HOLD = { rth: { t: 0, on: false, fired: false, btn: '#btnRth' }, to: { t: 0, on: false, fired: false, btn: '#btnTakeoff' } };
// Track who pressed each button. A released key or unplugged controller
// must never finish (or cancel) another input device’s command.
function holdStart(k, source = 'remote') {
  if (APP.paused || D.crashed) return;
  initAudio();
  const H = HOLD[k]; if (H.on) return;
  H.on = true; H.t = 0; H.at = performance.now(); H.fired = false;
  H.source = source; H.command = k === 'rth' ? 'rth' : D.airborne ? 'land' : 'takeoff';
  $(H.btn).classList.add('holding');
}
function holdCancel(k, source) {
  const H = HOLD[k]; if (source != null && H.source !== source) return;
  H.on = false; H.t = 0; H.source = null;
  const b = $(H.btn); b.classList.remove('holding'); b.querySelector('.prog').style.setProperty('--p', 0);
}
function holdAge(H) { return H.on ? Math.max(H.t, (performance.now() - H.at) / 1000) : 0; }
function fireHold(H) {
  if (H.fired || !H.on || APP.paused || D.crashed) return;
  H.fired = true;
  sfx.beep(1300);
  startAuto(H.command);
}
function holdEnd(k, source = 'remote') {
  const H = HOLD[k]; if (!H.on || H.source !== source) return;
  // Even if the GPU stalled across the one-second mark, honour the real hold.
  if (holdAge(H) >= 1) fireHold(H);
  if (!H.fired && !APP.paused && !D.crashed) {
    if (k === 'rth' && source === 'button' && D.auto?.type !== 'rth' && !D.rthPrompt) toast(D.airborne ? `Hold ${$('#rthLbl').textContent} for 1 second` : 'Take off before returning home');
    else if (k === 'rth') pausePress();
    else if (source === 'button') toast(D.airborne ? 'Hold for 1 second to land' : 'Hold for 1 second to take off');
    else toast(`Hold ${source === 'gamepad' ? 'Start' : 'T'} for 1 second to ${D.airborne ? 'land' : 'take off'}`);
  }
  holdCancel(k);
}
function updateHolds(dt) {
  for (const k in HOLD) {
    const H = HOLD[k]; if (!H.on) continue;
    H.t += dt;
    const age = holdAge(H);
    if (age >= 1) fireHold(H);
    $(H.btn + ' .prog').style.setProperty('--p', H.fired ? 1 : age);
  }
}
const fmtT = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

