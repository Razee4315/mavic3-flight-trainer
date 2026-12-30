/* ---------- HUD ---------- */
const hud = { t: 0 };
const fix1 = v => (Math.abs(v) < .05 ? 0 : v).toFixed(1); // never "-0.0"
const COMPACT = matchMedia('(max-width: 720px), (max-height: 530px)'); // same line the phone styles use
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; }; // the HUD runs ten times a second, so leave what has not changed
const FORCED = 'Forced landing, low battery';
// What the phone on the remote shows, in the words of the real app.
function statusOf(bar) {
  if (D.crashed) return ['Aircraft crashed', 'crit'];
  if (D.locked) return ['Motors locked', ''];
  const fix = D.gps ? 'GPS' : 'ATTI', w = D.gps ? '' : 'warn';
  if (D.auto) return [{ takeoff: 'Taking off', land: 'Landing', rth: D.auto.phase === 'land' ? 'Landing at home' : 'Returning home', force: FORCED }[D.auto.type], D.auto.type === 'force' ? 'crit' : 'warn'];
  if (D.lowBatT > 0 && !bar) return [`Low battery, RTH in ${Math.ceil(D.lowBatT)} s`, 'crit']; // the top bar leaves this to the red message below it
  if (!D.airborne) return [D.motors ? `Motors on (${fix})` : `Ready to Go (${fix})`, w];
  return [`In Flight (${fix})`, w];
}
function beginnerStatusOf() {
  const short = COMPACT.matches || innerWidth <= 860;
  if (D.crashed) return ['Crashed', 'crit'];
  if (D.locked) return [short ? 'Locked' : 'Motors locked', ''];
  const w = D.gps ? '' : 'warn';
  if (D.auto) return [{ takeoff: 'Taking off', land: 'Landing', rth: D.auto.phase === 'land' ? 'Landing' : innerWidth <= 1100 || short ? 'Returning' : 'Returning home', force: innerWidth <= 1100 || short ? 'Low battery · landing' : FORCED }[D.auto.type], D.auto.type === 'force' ? 'crit' : ''];
  if (D.gps && D.airborne && Math.hypot(D.vel.x,D.vel.y,D.vel.z) < .27) return ['Hovering', ''];
  if (short && !w) return [D.airborne ? 'Flying' : D.motors ? 'Motors on' : 'Ready', ''];
  if (!D.airborne) return [D.gps ? (D.motors ? 'Motors running' : 'Ready to fly') : short ? 'No GPS' : D.motors ? 'Motors running, no GPS' : 'No GPS, will drift', w];
  return [D.gps ? 'In flight' : short ? 'Drifting' : 'Drifting, no GPS', w];
}
function updateCamRail() {
  const camera = VIEW.mode === 'fpv', shots = ['cine','inspect'].includes(L.cur?.id);
  const tutorial = L.cur?.id === 'remote' && touchSticksOn() && (L.step === 6 || L.step === 7);
  const show = camera || shots || S.hudMode === 'pro' || D.rec;
  $('#app').classList.toggle('camera-view', camera);
  $('#rightrail').hidden = !show;
  $('#camTools').hidden = !show;
  $('#btnCamToggle').hidden = tutorial;
  if (flightPop?.panel !== $('#touchTilt')) $('#touchTilt').hidden = !tutorial;
}
function applyHudMode() {
  const beg = S.hudMode !== 'pro';
  $('#app').classList.toggle('hud-beginner', beg);
  $('#app').classList.toggle('hud-pro', !beg);
  $('#hudModeLbl').textContent = beg ? 'Show pro instruments' : 'Show beginner instruments';
  $('#rthLbl').textContent = beg ? 'Return' : 'RTH';
  $('#pauseLbl').textContent = 'Hover';
  $('#lblH').textContent = beg ? 'Height' : 'H';
  $('#lblD').textContent = beg ? 'Distance' : 'D';
  $('#lblHS').textContent = beg ? 'Speed' : 'H.S';
  $('#lblVS').textContent = beg ? 'Vertical' : 'V.S';
  $('#hudChoice').value = S.hudMode;
  updateCamRail();
  hud.t = 0;
}
function setHudMode(mode, quiet) {
  S.hudMode = mode === 'pro' ? 'pro' : 'beginner';
  saveS(); applyHudMode();
  if (L.cur) renderLesson();
  if (COACH.active) renderCoach();
  if (!quiet) toast(S.hudMode === 'beginner' ? 'Beginner instruments' : 'Pro instruments', 'ok', 1300);
}
// Text, level, and the short form a phone has room for.
function warningOf() {
  if (D.crashed || D.auto?.type === 'force') return ['', ''];
  if (D.battery < 10 && !(D.lowBatT > 0)) return ['Battery critically low', 'crit', 'Battery low'];
  if (D.braking && D.airborne) return ['Braking for an obstacle', 'crit', 'Obstacle'];
  if (D.apasBypass && D.airborne) return ['', ''];
  if (WORLD.city && D.airborne && CITY.over > .35) return ['People below · Steer clear', 'warn', 'People below'];
  if (!WORLD.city && D.airborne && D.pos.x > PL_X - 14 && D.pos.x < PL_X + 14 && D.pos.y < 18) return ['Power lines nearby · Sensors miss wires', 'warn', 'Power lines'];
  if (D.altLimit) return [`Height limit reached (${Math.round(U.d(S.maxAlt))} ${U.ud()})`, 'warn', 'Height limit'];
  if (D.windSat) return ['Strong wind · Watch for drift', 'warn', 'Strong wind'];
  // Said once: by the red message while it counts down, by the status while the drone flies home, here otherwise.
  if (D.battery < 25 && !D.auto && !(D.lowBatT > 0 || D.rthPrompt)) return ['Low battery', 'warn', 'Low battery'];
  if (!D.gps) return [D.airborne ? 'Steer against the wind' : 'No position hold', 'warn', D.airborne ? 'Drifting' : 'No GPS'];
  if (D.mode === 'S' && D.airborne && D.auto?.type !== 'rth') return ['Sport · Sensors off', 'warn', 'Sensors off'];
  if (D.airborne && D.overWater) return ['Over water · Watch your height', 'warn', 'Over water'];
  if (D.airborne && Math.hypot(D.pos.x - PILOT.x, D.pos.z - PILOT.z) > 450) return ['Far from pilot · Keep the drone in sight', 'warn', 'Far away'];
  return ['', ''];
}
// One line for screen readers, only when the words change. At most every two seconds, unless it cannot wait.
function speakHUD(text, now) {
  if (APP.paused || text === hud.said || !now && performance.now() - (hud.saidAt || 0) < 2000) return;
  hud.said = text; hud.saidAt = performance.now(); $('#spoken').textContent = text;
}
function updateHUD(dt) {
  hud.t -= dt; if (hud.t > 0) return; hud.t = 0.1;
  put($('#zoomCycle'), D.zoom + '×');
  put($('#tiltReadout'), Math.round(D.gimbal) + '°');
  const heading = (Math.round(D.yaw / DEG) + 360) % 360;
  if (heading !== hud.heading) {
    hud.heading = heading;
    $('#headingArrow').setAttribute('transform', `rotate(${heading} 28 28)`);
    const point = ['N','NE','E','SE','S','SW','W','NW'][Math.round(heading / 45) % 8];
    put($('#heading'), point + ' ' + heading + '°');
    $('#mapButton').setAttribute('aria-label', `Flight map, heading ${heading} degrees ${point}`);
  }
  if (hud.recording !== !!D.rec) { hud.recording = !!D.rec; updateCamRail(); }
  if (!$('#touchTilt').hidden) {
    $('#tiltValue').textContent = Math.round(D.gimbal) + '°';
    if (!$('#tiltSlider').matches(':active')) $('#tiltSlider').value = Math.round(D.gimbal);
  }
  const beg = S.hudMode !== 'pro';
  const rthRem = D.rthPrompt ? Math.ceil(D.rthPrompt.t) : (D.lowBatT > 0 ? Math.ceil(D.lowBatT) : 0), showRth = rthRem > 0 && !D.crashed;
  if (VIEW.clean && (showRth || D.auto?.type === 'force')) setCleanView(false);
  let [st, sc] = beg || COMPACT.matches || innerWidth <= 860 || (D.auto && innerWidth <= 1100) ? beginnerStatusOf() : statusOf(true);
  const [wt, wc, short] = warningOf();
  if (innerWidth <= 980 && short && !sc && !showRth) { st = short; sc = wc; } // no room beside the status on a phone, so the warning takes its place
  $('#status').className = sc; put($('#statusText'), st);
  $('#warnText').className = wc; put($('#warnText'), wt);
  $('#rthBanner').hidden = !showRth;
  if (showRth) put($('#rthMsg'), `Low battery. Returning home in ${rthRem} s`);
  speakHUD(showRth ? `Low battery. Returning home in ${rthRem > 5 ? 10 : 5} seconds.` : [st, wt !== st && wt].filter(Boolean).join('. '), showRth || sc === 'crit');
  if (!D.crashed) hud.last = { h: D.pos.y - D.home.y, v: D.vel.length(), mode: D.mode }; // the crash card reports the moment before
  const mb = $('#modeBadge'), name = COMPACT.matches ? D.mode : MODES[D.mode].name;
  if (hud.badge !== name) { hud.badge = name; mb.innerHTML = name + icon('chevron'); mb.setAttribute('aria-label', `Flight mode, ${MODES[D.mode].name}`); }
  mb.className = D.mode === 'S' ? 's' : D.mode === 'C' ? 'c' : '';
  for (const b of $$('#modeMenu [data-mode]')) {
    const mode = b.dataset.mode, on = mode === D.mode;
    b.setAttribute('aria-pressed', on);
    put(b.querySelector('span'), `${Math.round(U.s(MODES[mode].vmax))} ${U.us()}`);
  }
  const apas = avoidOn();
  const apasEl = $('#indApas');
  apasEl.className = 'ind pro-only' + (!apas ? ' off' : D.apasBypass ? ' bypass' : '');
  put($('#apasLbl'), !apas ? 'Off' : S.avoid === 'bypass' && D.auto?.type !== 'rth' ? 'Bypass' : 'Brake');
  $('#apasIconPath').setAttribute('d', apas ? 'M9 12l2 2 4-4' : 'M9 9l6 6M15 9l-6 6');
  $('#apasChip').hidden = !(D.apasBypass && D.airborne && !D.crashed);
  D.sats = D.gps ? clamp(D.sats + (rnd() < 0.05 ? (rnd() < .5 ? -1 : 1) : 0), WORLD.city ? 10 + Math.round(clamp(D.agl / 8, 0, 8)) : 17, WORLD.city ? 13 + Math.round(clamp(D.agl / 7, 0, 9)) : 23) : 0; // towers hide part of the sky
  put($('#satN'), String(D.sats)); const gb = Math.round(D.sats / 6);
  $$('#gpsBars i').forEach((b, i) => b.classList.toggle('on', i < gb)); $('#gpsBars').classList.toggle('bad', !D.gps);
  const dist = Math.hypot(D.pos.x - PILOT.x, D.pos.z - PILOT.z), rcb = dist < 600 ? 4 : dist < 1200 ? 3 : 2;
  $$('#rcBars i').forEach((b, i) => b.classList.toggle('on', i < rcb));
  const bp = Math.ceil(D.battery); const be = $('#batPct'); put(be, bp + '%'); be.className = D.battery < 10 ? 'crit' : D.battery < 25 ? 'low' : '';
  $('#batFill').setAttribute('width', (12 * D.battery / 100).toFixed(1)); $('#batFill').style.color = D.battery < 10 ? 'var(--red)' : D.battery < 25 ? 'var(--warn)' : '';
  put($('#batV'), batteryVoltage().toFixed(1) + ' V');
  const ftStr = flightTimeStr();
  put($('#flyTime'), ftStr === '∞' ? 'No limit' : ftStr);
  const mins = parseInt(ftStr, 10);
  put($('#flyTimeBeg'), ftStr === '∞' ? '' : mins >= 1 ? `${mins} min` : 'under 1 min');
  const hh = D.pos.y - D.home.y, dd = Math.hypot(D.pos.x - D.home.x, D.pos.z - D.home.z);
  put($('#tH'), fix1(U.d(hh))); put($('#tD'), U.d(dd).toFixed(dd < 100 ? 1 : 0));
  put($('#tHS'), U.s(Math.hypot(D.vel.x, D.vel.z)).toFixed(1)); put($('#tVS'), fix1(U.s(D.vel.y)));
  $('#teleVS').hidden = beg;
  const active = D.airborne || !!D.auto, flying = active && !D.locked;
  const manual = L.cur?.id === 'hover' && L.step <= 1;
  $('#btnTakeoff').hidden = D.locked || !!D.auto || showRth || manual;
  $('#btnRth').hidden = !flying || !!D.auto || !D.gps || showRth;
  $('#btnPause').hidden = !(flying || (D.locked && L.step === 8)) || D.auto?.type === 'force' || showRth;
  put($('#pauseLbl'), D.auto ? 'Cancel' : 'Hover');
  $('#btnPause').setAttribute('aria-label', D.auto ? 'Cancel automatic flight' : 'Stop and hover');
  if ((!D.gps && !D.auto) || (D.auto?.type === 'takeoff' && !D.airborne)) $('#btnPause').hidden = true;
  $('#btnPause').title = D.auto ? 'Cancel automatic flight (Space)' : 'Brake and hover (Space)';
  $('#btnTakeoff').setAttribute('aria-label', D.airborne ? 'Hold for 1 second to land' : 'Hold for 1 second to take off');
  $('#app').classList.toggle('on-pad', !active);
  $('#app').classList.toggle('automatic', !!D.auto);
  $$('.ud').forEach(e => put(e, U.ud())); $$('.us').forEach(e => put(e, U.us()));
  put($('#toLbl'), D.airborne ? 'Land' : 'Take off');
  $('#toArrow').setAttribute('d', D.airborne ? 'M12 4v11M7 10l5 5 5-5' : 'M12 16V5M7 10l5-5 5 5');
  $('#btnTakeoff').classList.toggle('ready-go', !D.airborne && !D.crashed);
  $('#btnRth').classList.toggle('on', D.auto?.type === 'rth');
  put($('#pvLbl'), D.video ? 'Video' : 'Photo'); $('#pvIcon use').setAttribute('href', D.video ? '#i-video' : '#i-camera');
  const sh = $('#btnShutter'); sh.classList.toggle('video', D.video); sh.classList.toggle('recording', !!D.rec);
  const action = D.rec ? 'Stop recording' : D.video ? 'Start recording' : 'Take a photo';
  if (hud.shutter !== action) {
    hud.shutter = action;
    sh.setAttribute('aria-label', action); sh.title = `${action} (P)`;
    const pv = $('#btnPV'), change = D.video ? 'Switch to photo mode' : 'Switch to video mode';
    pv.setAttribute('aria-label', `${D.video ? 'Video' : 'Photo'} mode. ${change}`); pv.title = `${change} (V)`;
  }
  $('#rec').hidden = !D.rec; if (D.rec) put($('#rec span'), fmtT(D.recT));
  const pc = $('#photoCount'); pc.hidden = !APP.photos.length; put(pc, `${APP.photos.length} photo${APP.photos.length === 1 ? '' : 's'}`);
  $('#gimbalScale').style.opacity = gimbalShown > 0 && $('#touchTilt').hidden ? 1 : 0;
  const gy = (35 - D.gimbal) / 125; $('#gKnob').style.top = `calc(${(gy * 100).toFixed(1)}% - 4px)`; put($('#gVal'), Math.round(D.gimbal) + '°'); $('#gVal').style.top = `calc(${(gy * 100).toFixed(1)}% - 10px)`;
  $('#gimbalScale .zero').style.top = (35 / 125 * 100) + '%';
}

/* ---------- mini map (north up) ---------- */
const navCtx = $('#navmap').getContext('2d');
let MAPBOXES = OBST.filter(o => o.k === 0 && o.hx > 3);
function drawNav() {
  const c = navCtx, S2 = 280, R = 108, cx = 140, cy = 140;
  const far = Math.max(Math.hypot(D.pos.x - D.home.x, D.pos.z - D.home.z), Math.hypot(D.pos.x - PILOT.x, D.pos.z - PILOT.z));
  const range = far < 30 ? 40 : far < 80 ? 100 : far < 200 ? 250 : far < 500 ? 600 : 1500; const sc = R / range;
  c.clearRect(0, 0, S2, S2);
  c.save(); c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fillStyle = 'rgba(10,13,14,.8)'; c.fill(); c.clip();
  if (!WORLD.city) { c.fillStyle = '#26351f'; c.fillRect(cx - R, cy - R, 2 * R, 2 * R); } // meadow all the way to the rim
  const ox = D.pos.x, oz = D.pos.z, P = (x, z) => [cx + (x - ox) * sc, cy + (z - oz) * sc];
  // lake, field, buildings
  if (!WORLD.city) {
  c.fillStyle = 'rgba(40,110,140,.55)'; c.beginPath(); const [lx, lz] = P(LAKE.x, LAKE.z); c.ellipse(lx, lz, LAKE.rx * sc * .95, LAKE.rz * sc * .95, 0, 0, 7); c.fill();
  { const [fx, fz] = P(FIELD.cx - FIELD.w / 2, FIELD.cz - FIELD.d / 2); c.fillStyle = 'rgba(120,170,88,.30)'; c.fillRect(fx, fz, FIELD.w * sc, FIELD.d * sc); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.5; c.strokeRect(fx, fz, FIELD.w * sc, FIELD.d * sc); }
  }
  c.fillStyle = 'rgba(200,205,210,.45)'; for (const o of MAPBOXES) { const [bx, bz] = P(o.cx - o.hx, o.cz - o.hz); c.fillRect(bx, bz, o.hx * 2 * sc, o.hz * 2 * sc); }
  if (WORLD.city) { c.fillStyle = 'rgba(255,196,96,.9)'; for (const v of CITY.cars) { const [a, b] = P(v.x, v.z); if (Math.hypot(a - cx, b - cy) < R) c.fillRect(a - 1.5, b - 1.5, 3, 3); } } else {
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 3; c.beginPath(); ROAD_PTS.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.stroke();
  c.strokeStyle = 'rgba(255,180,60,.45)'; c.setLineDash([4, 4]); c.lineWidth = 1.5; c.beginPath(); { const [a, b] = P(PL_X, -500), [a2, b2] = P(PL_X, 500); c.moveTo(a, b); c.lineTo(a2, b2); } c.stroke(); c.setLineDash([]); }
  // rings
  c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; for (const f of [.5, 1]) { c.beginPath(); c.arc(cx, cy, R * f, 0, 7); c.stroke(); }
  // course targets
  COURSE.items.forEach((it, i) => { if (it.done) return; const [a, b] = P(it.def.x, it.def.z); c.fillStyle = i === COURSE.next ? '#46c8ff' : 'rgba(70,200,255,.45)'; c.beginPath(); c.arc(a, b, i === COURSE.next ? 6 : 4, 0, 7); c.fill(); });
  // pilot first, then home on top. At take-off they share a spot, so the dot waits until there is room for both.
  const [hx, hz] = P(D.home.x, D.home.z), [px, pz] = P(PILOT.x, PILOT.z);
  if (Math.hypot(px - hx, pz - hz) > 15) { c.fillStyle = '#3f8cff'; c.beginPath(); c.arc(px, pz, 6, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
  c.strokeStyle = 'rgba(255,122,26,.85)'; c.setLineDash([5, 4]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, cy); c.lineTo(hx, hz); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc(hx, hz, 10, 0, 7); c.fill(); c.fillStyle = '#111416'; c.font = `700 14px ${UI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', hx, hz + 1);
  // camera cone + aircraft arrow
  c.save(); c.translate(cx, cy); c.rotate(D.yaw);
  c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 60, -Math.PI / 2 - 0.65, -Math.PI / 2 + 0.65); c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.strokeStyle = '#0b0f13'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -14); c.lineTo(10, 11); c.lineTo(0, 5); c.lineTo(-10, 11); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#ff5a5f'; c.beginPath(); c.moveTo(0, -14); c.lineTo(4.5, -3); c.lineTo(-4.5, -3); c.closePath(); c.fill();
  c.restore(); c.restore();
  c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
  c.textAlign = 'center'; c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 5;
  c.fillStyle = '#fff'; c.font = `700 19px ${UI_FONT}`; c.fillText('N', cx, cy - R + 17);
  c.font = `600 18px ${UI_FONT}`; c.fillText(`${Math.round(U.d(range))} ${U.ud()}`, cx, cy + R - 18); c.shadowBlur = 0;
  // Gauges wrap the map: height rises on the left, speed on the right. The bright part of the speed track is this mode's limit.
  hud.sv = lerp(hud.sv || 0, Math.hypot(D.vel.x, D.vel.z), .4); hud.hv = lerp(hud.hv || 0, Math.max(0, D.pos.y - D.home.y), .4);
  const span = 56 * DEG, M = MODES[D.mode], low = Math.PI - span, gauge = (from, to, ccw, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(cx, cy, 127, from, to, ccw); c.stroke(); };
  c.lineCap = 'round';
  gauge(low, Math.PI + span, false, 'rgba(6,8,10,.55)', 10); gauge(span, -span, true, 'rgba(6,8,10,.55)', 10);
  gauge(low, Math.PI + span, false, 'rgba(255,255,255,.26)', 5); gauge(span, -span, true, 'rgba(255,255,255,.16)', 5);
  gauge(span, span - 2 * span * M.vmax / 21, true, 'rgba(255,255,255,.26)', 5);
  const up = Math.sqrt(clamp(hud.hv / 120, 0, 1)), sp = clamp(hud.sv / 21, 0, 1);
  if (up > .02) gauge(low, low + 2 * span * up, false, '#46c8ff', 7);
  if (sp > .01) gauge(span, span - 2 * span * sp, true, '#ff7a1a', 7);
  c.lineCap = 'butt';
}

/* ---------- screen overlay (radar, markers) ---------- */
const ov = $('#ov'), oc = ov.getContext('2d');
function proj(v, W, H) { _tmpV.copy(v).project(cam); return { x: (_tmpV.x + 1) / 2 * W, y: (1 - _tmpV.y) / 2 * H, front: _tmpV.z < 1, ndc: [_tmpV.x, _tmpV.y] }; }
function tag(c, text, x, y) { c.save(); c.fillStyle = '#fff'; c.font = `600 14px ${UI_FONT}`; c.textAlign = 'center'; c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 5; c.fillText(text, x, y); c.fillText(text, x, y); c.restore(); }
function edgeArrow(c, p, W, H, col, label) {
  let [nx, ny] = p.ndc; if (!p.front) { nx = -nx; ny = -ny; }
  // Keep off-screen directions clear of the phone's two button rails.
  const portrait = W <= 720 && H > W, mx = portrait ? 96 : 46;
  const a = Math.atan2(-ny, nx), ex = W / 2 + Math.cos(a) * (W / 2 - mx), ey = H / 2 + Math.sin(a) * (H / 2 - 46);
  const x = clamp(ex, mx, W - mx), y = portrait ? clamp(ey, H * .38, H * .62) : clamp(ey, 96, H - 46);
  c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -10); c.lineTo(-3, 0); c.lineTo(-8, 10); c.closePath(); c.fill(); c.restore();
  if (label) tag(c, label, x, y + 26);
}
function marker(c, v, W, H, col, label, ring = 12) {
  const p = proj(v, W, H);
  const margin = W <= 720 && H > W ? 79 : 0;
  const on = p.front && p.x > margin && p.x < W - margin && p.y > 0 && p.y < H;
  if (!on) { edgeArrow(c, p, W, H, col, label); return; }
  c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x, p.y - ring); c.lineTo(p.x + ring, p.y); c.lineTo(p.x, p.y + ring); c.lineTo(p.x - ring, p.y); c.closePath(); c.stroke();
  if (label) tag(c, label, p.x, p.y - ring - 8);
}
function drawOverlay(W, H) {
  const c = oc; c.clearRect(0, 0, W, H);
  if (!APP.started || APP.paused && !APP.started) return;
  const it = COURSE.items[COURSE.next];
  if (L.cur?.id === 'cine' && L.cur.steps[L.step].hint === frameHint && VIEW.mode === 'fpv') {
    marker(c, churchPoint, W, H, '#46c8ff', churchFrame() === 'ready' ? '' : 'Church', 10);
  } else if (it?.def.type === 'car' && L.st.car) {
    const c1 = L.st.car;
    marker(c, _hv.set(c1.x, 3.8, c1.z), W, H, L.st.good ? '#67f6af' : '#46c8ff', `${Math.round(U.d(L.st.gap))} ${U.ud()}`, 9);
  } else if (it && !framingWall(it.def)) { const d = it.def; const tgt = _hv.set(d.x, d.type === 'pad' ? groundAt(d.x, d.z) + 0.3 : d.y, d.z); marker(c, tgt, W, H, '#46c8ff', `${Math.round(U.d(D.pos.distanceTo(tgt)))} ${U.ud()}`, 11); }
  if (VIEW.mode === 'pilot' && !D.crashed) {
    const p = proj(D.pos, W, H), on = p.front && p.x > 0 && p.x < W && p.y > 0 && p.y < H;
    const dist = D.pos.distanceTo(cam.position), lab = `${Math.round(U.d(dist))} ${U.ud()} away, ${U.d(D.pos.y - D.home.y).toFixed(0)} ${U.ud()} up`;
    if (on) { const r = 18; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.beginPath(); c.moveTo(p.x + sx * r, p.y + sy * (r - 7)); c.lineTo(p.x + sx * r, p.y + sy * r); c.lineTo(p.x + sx * (r - 7), p.y + sy * r); c.stroke(); } tag(c, lab, p.x, p.y + r + 18);
      // From the ground a distant drone is a speck, so show which way its nose points as you would see it from above.
      if (dist > 9) { const rel = D.yaw - Math.atan2(D.pos.x - cam.position.x, cam.position.z - D.pos.z), gy = p.y - r - 24; c.save(); c.translate(p.x, gy); c.fillStyle = 'rgba(6,16,25,.72)'; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill(); c.rotate(rel);
        c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, -6); c.lineTo(6, 6); c.moveTo(6, -6); c.lineTo(-6, 6); c.stroke(); c.lineWidth = 1.6; for (const [x, y] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) { c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.stroke(); }
        c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(0, -15); c.lineTo(5, -7); c.lineTo(-5, -7); c.closePath(); c.fill(); c.restore(); } }
    else edgeArrow(c, p, W, H, '#fff', lab);
  }
  if (VIEW.mode === 'fpv') {
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.5; const cx = W / 2, cy = H / 2;
    c.beginPath(); c.moveTo(cx - 14, cy); c.lineTo(cx - 5, cy); c.moveTo(cx + 5, cy); c.lineTo(cx + 14, cy); c.moveTo(cx, cy - 14); c.lineTo(cx, cy - 5); c.moveTo(cx, cy + 5); c.lineTo(cx, cy + 14); c.stroke();
    if (S.hudMode === 'pro' && D.airborne && padDist(D.home.x, D.home.z) > 1) marker(c, _hv.set(D.home.x, D.home.y + 0.1, D.home.z), W, H, '#ff7a1a', 'H', 9);
    // a small frame round the centre, to compose by
    if (!COMPACT.matches && S.hudMode === 'pro') { const sx = Math.min(W * .16, H * .34), sy = sx * .62, n = 24; c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2; c.beginPath(); for (const x of [-1, 1]) for (const y of [-1, 1]) { c.moveTo(cx + x * (sx - n), cy + y * sy); c.lineTo(cx + x * sx, cy + y * sy); c.lineTo(cx + x * sx, cy + y * (sy - n)); } c.stroke(); }
  }
  if ((VIEW.mode === 'fpv' || VIEW.mode === 'chase') && D.airborne && !D.crashed) {
    if (!avoidOn()) return;
    const R = Math.min(W, H) * 0.3, pd = VIEW.mode === 'chase' ? proj(D.pos, W, H) : null, cx = pd ? pd.x : W / 2, cy = pd ? pd.y : H / 2;
    for (let i = 0; i < 8; i++) {
      const d = D.radar[i]; if (d > 10) continue;
      const a = -Math.PI / 2 + i * Math.PI / 4; c.lineCap = 'round'; c.strokeStyle = d < 3 ? '#ff5a5f' : d < 7 ? '#ffc83d' : 'rgba(255,255,255,.7)';
      c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, R, a - 0.3, a + 0.3); c.stroke(); c.lineCap = 'butt';
      tag(c, `${U.d(d).toFixed(1)} ${U.ud()}`, cx + Math.cos(a) * (R - 26), cy + Math.sin(a) * (R - 26) + 5);
    }
    if (D.radarUp < 8) {
      c.strokeStyle = D.radarUp < 2.5 ? '#ff5a5f' : '#ffc83d'; c.lineWidth = 6;
      c.beginPath(); c.moveTo(cx - 28, cy - R - 18); c.lineTo(cx + 28, cy - R - 18); c.stroke();
      tag(c, `Above ${U.d(D.radarUp).toFixed(1)} ${U.ud()}`, cx, cy - R - 28);
    }
  }
}
const _hv = new V3();

