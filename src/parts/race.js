/* ---------- time trial: race through the valley against your own best flight ---------- */
const GATES = [[0, 4, -20], [15, 6, -46], [6, 11, -76], [-20, 19, -100], [-52, 25, -104], [-84, 24, -76], [-62, 16, -46], [-31, 14, -24], [8, 8, -30], [38, 20, -50], [62, 32, -64], [74, 24, -30], [46, 13, 0], [18, 7, 8], [0, 4, -2]].map(p => new V3(...p));
const MEDALS = [['Gold', 38, '#ffc83d'], ['Silver', 50, '#c5cdd2'], ['Bronze', 75, '#d9935c']];
Object.assign(RACE, { phase: 'idle', t: 0, rec: [], splits: [], acc: 0 });
const ghost = (() => { // a single translucent copy of the aircraft
  drone.updateMatrixWorld(true); const inv = drone.matrixWorld.clone().invert(), parts = [];
  for (const part of DR.far) for (let o = part; o; o = o.parent) if (o === drone) part.traverse(q => { if (q.isMesh) parts.push(q.geometry.clone().applyMatrix4(inv.clone().multiply(q.matrixWorld))); }); // the light version, without the camera
  const m = new THREE.Mesh(mergeGeos(parts), new THREE.MeshBasicMaterial({ color: 0x58d0ff, transparent: true, opacity: .20, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.geometry.deleteAttribute('color'); m.visible = false; m.renderOrder = 3; COURSE.group.add(m); return m;
})();
function startRace() {
  exitLesson(); exitCoach(); hideNudge(); goPlace('valley');
  resetDrone({ x: 0, z: 0, alt: 2.2, mode: 'S' }); setView('chase', true);
  setCourse(GATES.map((p, i) => { const a = GATES[Math.max(0, i - 1)], b = GATES[Math.min(GATES.length - 1, i + 1)]; return { type: 'ring', x: p.x, y: p.y, z: p.z, yaw: Math.atan2(b.x - a.x, -(b.z - a.z)), r: 2.9 }; }));
  Object.assign(RACE, { active: true, phase: 'count', t: -3.2, shown: 4, rec: [], splits: [], acc: 0 });
  $('#raceHud').hidden = false; $('#raceClock').textContent = '0.00'; $('#raceBar').style.transform = 'scaleX(0)';
  $('#raceGap').className = ''; $('#raceGap').innerHTML = `<small>Best</small><b>${S.race?.best ? S.race.best.toFixed(2) : '—'}</b>`; raceGate();
  APP.started = true; applyLayout(); closeMenu(); updateCamRail(); $('#toasts').replaceChildren();
}
function exitRace() { if (!RACE.active) return; RACE.active = false; RACE.phase = 'idle'; ghost.visible = false; $('#raceHud').hidden = true; $('#count').hidden = true; setCourse([]); }
function raceGate() { $('#raceGate').textContent = `${Math.min(COURSE.next + 1, GATES.length)} / ${GATES.length}`; $('#raceBar').style.transform = `scaleX(${COURSE.next / GATES.length})`; }
function updateRace(dt) {
  if (!RACE.active || D.crashed) return;
  RACE.t += dt;
  if (RACE.phase === 'count') {
    const n = Math.ceil(-RACE.t);
    if (n !== RACE.shown && n <= 3) { RACE.shown = n; const c = $('#count'); c.hidden = false; c.innerHTML = n > 0 ? `<b>${n}</b>` : '<b class="go">Go</b>'; tone(n > 0 ? 523 : 1046, n > 0 ? .16 : .5, .13, 'triangle'); }
    if (RACE.t >= 0) { RACE.phase = 'run'; RACE.t = 0; UI.pulse('go'); setTimeout(() => { if (RACE.phase !== 'count') $('#count').hidden = true; }, 900); }
    return;
  }
  if (RACE.phase !== 'run') return;
  $('#raceClock').textContent = RACE.t.toFixed(2);
  if ((RACE.acc -= dt) <= 0) { RACE.acc += .1; RACE.rec.push(+D.pos.x.toFixed(2), +D.pos.y.toFixed(2), +D.pos.z.toFixed(2), +D.yaw.toFixed(3)); }
  const G = S.race?.ghost, k = RACE.t * 10, i = Math.floor(k) * 4; ghost.visible = !!G && i + 7 < G.length;
  if (ghost.visible) { const u = k % 1; ghost.position.set(lerp(G[i], G[i + 4], u), lerp(G[i + 1], G[i + 5], u), lerp(G[i + 2], G[i + 6], u)); ghost.rotation.set(-.3, -(G[i + 3] + wrapPi(G[i + 7] - G[i + 3]) * u), 0, 'YXZ'); }
  if (COURSE.next > RACE.splits.length) {
    RACE.splits.push(+RACE.t.toFixed(2)); raceGate();
    const old = S.race?.splits?.[RACE.splits.length - 1], gap = $('#raceGap');
    if (old) { const g = RACE.t - old; gap.className = g <= 0 ? 'up' : 'down'; gap.innerHTML = `<small>${g <= 0 ? 'Ahead' : 'Behind'}</small><b>${g <= 0 ? '−' : '+'}${Math.abs(g).toFixed(2)}</b>`; }
    if (COURSE.next >= GATES.length) finishRace();
  }
}
function finishRace() {
  const t = RACE.t, old = S.race?.best, best = !old || t < old, medal = MEDALS.find(m => t <= m[1]), up = MEDALS[Math.max(0, (medal ? MEDALS.indexOf(medal) : 3) - 1)];
  RACE.phase = 'done'; ghost.visible = false; if (best) { S.race = { best: +t.toFixed(2), splits: RACE.splits, ghost: RACE.rec }; saveS(); }
  sfx.done(); if (best) UI.confetti(); APP.paused = true;
  const badge = medal ? `<span class="medal" style="--m:${medal[2]}">${medal[0]} medal</span> ` : '';
  const target = medal?.[0] === 'Gold' ? '' : `Finish in ${up[1]} seconds or less for ${up[0].toLowerCase()}. `;
  const gain = old ? (old - t).toFixed(2) : '';
  const record = +gain > 0 ? `You beat your previous best by ${gain} s.` : old && !best ? `Your best time is ${old.toFixed(2)} s.` : '';
  const replay = S.race?.ghost?.length ? '<p>On your next run, the blue drone replays your best flight.</p>' : '';
  showModal({
    eyebrow: best ? 'New best time' : 'Time trial finished', title: `${t.toFixed(2)} seconds`,
    body: `<p>${badge}${target}${record}</p>${replay}${notKept()}`,
    buttons: [{ label: 'Race again', cls: 'primary', fn: startRace }, { label: 'Free flight', fn: startFree }, { label: 'Menu', fn: () => { exitRace(); toggleMenu(true); } }]
  });
}
$('#raceRestart').onclick = e => { e.currentTarget.blur(); startRace(); }; $('#raceExit').onclick = () => { exitRace(); toast('Free flight'); };
$('#btnRace').onclick = () => { initAudio(); startRace(); };

function friendlyCrashTitle(r) {
  // The facts below the title already report the speed.
  if (r?.startsWith('Hit ')) return 'The drone hit ' + r.slice(4).split(' at ')[0];
  if (/lake/.test(r)) return 'The drone hit the water';
  if (/CSC/.test(r)) return 'A stick command stopped the motors';
  if (/battery/.test(r)) return 'The battery ran out in flight';
  return r || 'Aircraft crashed';
}
function showCrash() {
  // The menu offers new flights itself, and an open panel shows this once it closes.
  if (!D.crashed || APP.panel || !$('#menu').hidden) return;
  APP.paused = true;
  const last = hud.last, key = touchSticksOn() ? '' : ' (R)', btnPrimary = L.cur
    ? { label: 'Retry lesson' + key, cls: 'primary', fn: () => { L.retry = true; restartLesson(); } }
    : RACE.active ? { label: 'Restart time trial' + key, cls: 'primary', fn: startRace }
    : COACH.active
      ? { label: 'Restart first flight' + key, cls: 'primary', fn: startCoach }
      : { label: 'Back to the pad' + key, cls: 'primary', fn: () => { resetDrone(); APP.paused = false; } };
  showModal({
    eyebrow: 'Flight ended', title: friendlyCrashTitle(D.crashReason),
    body: `${last && (last.h > 1 || last.v > 1) ? `<p class="facts">Before impact · Height ${Math.round(U.d(last.h))} ${U.ud()} · Speed ${Math.round(U.s(last.v))} ${U.us()} · ${MODES[last.mode].name} mode</p>` : ''}<p>${crashTip(D.crashReason)}</p>`,
    buttons: [btnPrimary, { label: 'Menu', fn: () => { exitLesson(); exitCoach(); exitRace(); toggleMenu(true); } }]
  });
}
function crashTip(r) {
  if (/power line|cable/.test(r)) return 'The simulator’s sensors miss thin wires. Look for cables along your route and leave room to clear them.';
  if (/pedestrian/.test(r)) return 'Watch where people are walking. Steer around them and avoid flying directly overhead.';
  if (/lake/.test(r)) return 'The height display measures from your home point. Leave extra room above the water as you cross the shoreline.';
  if (/ground|Hard/.test(r)) return 'Steady the drone over your landing spot. Lower the throttle gently for a softer landing.';
  if (/CSC/.test(r)) return 'Holding both sticks down and inward or outward can stop the motors in flight. In Settings, choose <b>Emergency only</b> under <b>Propeller stop</b>.';
  if (/battery/.test(r)) return D.gps ? 'Head home at the low battery warning or let the countdown finish to start the automatic return.' : 'Watch the battery level and fly back early. Return to Home needs GPS.';
  if (!D.gps) return 'Without GPS, the drone keeps drifting when you release the sticks. Steer gently against the drift to slow down.';
  if (D.mode === 'S') return 'Sport mode turns off obstacle sensing. Try Cine or Normal for more time to steer and brake.';
  if (/tree/.test(r)) return 'Leave room for branches. Release the sticks earlier so the drone has time to stop.';
  return 'Slow down near obstacles. Release the sticks early to give the drone room to brake.';
}

