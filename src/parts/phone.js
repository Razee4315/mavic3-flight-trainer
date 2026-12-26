/* ---------- the flight app on the remote's phone (1024×461) ----------
   The phone is about 250 px wide on a laptop, so everything here is drawn at 34 px or more. Smaller text turned to dust. */
function drawPhoneUI() {
  const c = RC.uiCanvas.getContext('2d', { willReadFrequently: true }), w = c.canvas.width, h = c.canvas.height;
  const text = (t, x, y, size, col = '#fff', align = 'left', weight = 700) => { c.font = `${weight} ${size}px ${UI_FONT}`; c.textAlign = align; c.fillStyle = col; c.fillText(t, x, y); };
  const disc = (x, y, r, fill, line, lw = 4) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(); } };
  const level = D.battery < 10 ? '#ff5a5f' : D.battery < 25 ? '#ffc83d' : '#3ddc84';
  c.clearRect(0, 0, w, h); c.textBaseline = 'middle'; c.lineCap = c.lineJoin = 'round';
  for (const [y0, y1, a] of [[0, 104, .78], [h, h - 170, .78]]) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0)); }

  // top left: mode and status. A problem fills the status, as in the real app.
  const [st, sc] = statusOf(), mode = `${D.mode} Mode`;
  text(mode, 30, 42, 34, D.mode === 'S' ? '#ffc83d' : '#fff'); const mx = 30 + c.measureText(mode).width + 20;
  c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(mx, 26, 3, 32);
  c.font = `600 34px ${UI_FONT}`; const tw = Math.min(470, c.measureText(st).width);
  if (sc) { c.fillStyle = sc === 'crit' ? '#d92d34' : '#ffc83d'; c.beginPath(); c.roundRect(mx + 16, 14, tw + 32, 56, 12); c.fill(); }
  c.textAlign = 'left'; c.fillStyle = sc === 'warn' ? '#191400' : sc === 'crit' ? '#fff' : '#7df0ae'; c.fillText(st, mx + 32, 43, tw);

  // top right: battery ring and time left, signal
  disc(w - 56, 46, 31, null, 'rgba(255,255,255,.25)', 7);
  c.beginPath(); c.arc(w - 56, 46, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(D.battery / 100, .001, 1)); c.strokeStyle = level; c.lineWidth = 7; c.stroke();
  text(String(Math.ceil(D.battery)), w - 56, 48, D.battery > 99 ? 26 : 32, '#fff', 'center');
  text(flightTimeStr(), w - 104, 48, 34, '#fff', 'right', 600);
  const far = Math.hypot(D.pos.x - PILOT.x, D.pos.z - PILOT.z), bars = far < 600 ? 4 : far < 1200 ? 3 : 2;
  for (let i = 0; i < 4; i++) { c.fillStyle = i < bars ? '#fff' : 'rgba(255,255,255,.3)'; c.fillRect(w - 252 + i * 11, 58 - i * 9, 7, 6 + i * 9); }
  if (D.rec) { c.fillStyle = '#d92d34'; c.beginPath(); c.roundRect(w / 2 - 84, 92, 168, 52, 26); c.fill(); disc(w / 2 - 54, 118, 9, '#fff'); text(fmtT(D.recT), w / 2 + 14, 120, 34, '#fff', 'center'); }

  // centre mark and anything close
  c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2 - 20, h / 2); c.lineTo(w / 2 + 20, h / 2); c.moveTo(w / 2, h / 2 - 20); c.lineTo(w / 2, h / 2 + 20); c.stroke();
  if (avoidOn() && D.airborne && !D.crashed) D.radar.forEach((d, i) => { if (d > 10) return; const a = -Math.PI / 2 + i * Math.PI / 4; c.strokeStyle = d < 3 ? '#ff5a5f' : d < 7 ? '#ffc83d' : 'rgba(255,255,255,.7)'; c.lineWidth = 12; c.beginPath(); c.arc(w / 2, h / 2, 124, a - .28, a + .28); c.stroke(); });

  // left: take off or land, and the way home while it is flying there
  const home = D.auto?.type === 'rth', busy = home || D.auto;
  disc(56, 206, 38, busy ? '#fff' : 'rgba(10,12,14,.6)', busy ? null : 'rgba(255,255,255,.9)');
  if (home) text('H', 56, 208, 42, '#111416', 'center');
  else { c.strokeStyle = busy ? '#111416' : '#fff'; c.lineWidth = 6; c.beginPath(); const s = D.airborne ? 1 : -1; c.moveTo(56, 206 - s * 18); c.lineTo(56, 206 + s * 12); c.moveTo(43, 206 - s * 1); c.lineTo(56, 206 + s * 13); c.lineTo(69, 206 - s * 1); c.moveTo(42, 228); c.lineTo(70, 228); c.stroke(); }

  // right: zoom and shutter
  disc(w - 60, 150, 34, 'rgba(10,12,14,.6)'); text(`${D.zoom}×`, w - 60, 152, 34, '#fff', 'center');
  disc(w - 60, 246, 44, null, '#fff', 6);
  c.fillStyle = D.video ? '#ff5a5f' : '#fff'; c.beginPath(); if (D.rec) c.roundRect(w - 76, 230, 32, 32, 7); else c.arc(w - 60, 246, 33, 0, 7); c.fill();

  // bottom left: which way home is, with height and distance beside it
  const x0 = 92, y0 = h - 88, R = 70, hx = D.home.x - D.pos.x, hz = D.home.z - D.pos.z, k = (R - 14) / Math.max(40, Math.hypot(hx, hz));
  disc(x0, y0, R, 'rgba(10,12,14,.72)', 'rgba(255,255,255,.6)', 3);
  c.strokeStyle = '#ff7a1a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + hx * k, y0 + hz * k); c.stroke();
  disc(x0 + hx * k, y0 + hz * k, 13, '#ff7a1a'); text('H', x0 + hx * k, y0 + hz * k + 1, 18, '#111416', 'center');
  c.save(); c.translate(x0, y0); c.rotate(D.yaw); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -24); c.lineTo(16, 17); c.lineTo(0, 8); c.lineTo(-16, 17); c.closePath(); c.fill(); c.restore();
  const up = U.d(D.pos.y - D.home.y), away = U.d(Math.hypot(hx, hz)), read = (name, v, x) => { text(name, x, h - 46, 34, 'rgba(255,255,255,.75)', 'left', 600); text(`${v} ${U.ud()}`, x + 38, h - 46, 40); };
  read('H', up < 100 ? fix1(up) : up.toFixed(0), 186); read('D', away < 100 ? away.toFixed(1) : away.toFixed(0), 416);

  const shine = c.createLinearGradient(0, 0, w, h * .8);
  for (const [at, a] of [[0, .14], [.32, .045], [.325, .01], [1, 0]]) shine.addColorStop(at, `rgba(255,255,255,${a})`);
  c.fillStyle = shine; c.fillRect(0, 0, w, h);
  RC.uiTex.needsUpdate = true;
}
