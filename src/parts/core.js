/* =====================================================================
   CORE — utilities, settings, renderer, sky, lights
   ===================================================================== */
const V3 = THREE.Vector3;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
window.trainerLoaded = true; clearTimeout(slowLoad); // the whole file arrived
$('#bootStatus').textContent = 'Preparing the training field…';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const DEG = Math.PI / 180, G = 9.81;
const wrapPi = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y, o = 5) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= .5; } return s; }

/* ---------- settings (per-viewer convenience, safe if storage is blocked) ---------- */
const SKEY = 'mavic3-trainer-v1';
const DEF = { coachDone: false, tod: 'day', place: 'valley', trail: false, guide: true, stars: {}, race: {}, stickMode: 2, units: 'm', avoid: 'bypass', cscStop: 'emergency', hudMode: 'beginner', rcLabels: true, remoteSize: 'Auto', rcLabelMode: 'clean', wind: 2, quality: 'auto', volume: 0.7, ambience: .65, voice: true, showRC: false, hints: true, expo: 0.3, sensitivity: 75, rthAlt: 50, maxAlt: 120, pip: false, battery: 'real', touch: 'auto', gp: { lx: [0, 0], ly: [1, 1], rx: [2, 0], ry: [3, 1] }, done: {}, best: {} };
const stillMenu = matchMedia('(prefers-reduced-motion: reduce)');
const CHOICES = { remoteSize: ['Auto','Large','Small'], tod: ['day', 'golden', 'dusk'], place: ['valley', 'lake', 'city'], stickMode: [1, 2, 3], units: ['m', 'ft'], avoid: ['bypass', 'brake', 'off'], cscStop: ['emergency', 'anytime'], hudMode: ['beginner', 'pro'], rcLabelMode: ['clean', 'all', 'off'], quality: ['auto', 'high', 'medium', 'low'], battery: ['real', 'fast', 'off'], touch: ['auto', 'on', 'off'] };
const RANGES = { wind: [0, 12], volume: [0, 1], ambience: [0, 1], expo: [0, .6], sensitivity: [45, 100], rthAlt: [20, 120], maxAlt: [30, 500] };
// What was saved can be older than this version, half written or damaged. Keep every value that is still
// usable and fall back for the rest, so a bad one can never stop the simulator from opening.
function readSettings(j) {
  const plain = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, num = v => typeof v === 'number' && Number.isFinite(v);
  j = plain(j); const s = { ...j, ...JSON.parse(JSON.stringify(DEF)) };
  if (typeof j.avoid === 'boolean') j.avoid = j.avoid ? 'bypass' : 'off';
  if (!CHOICES.rcLabelMode.includes(j.rcLabelMode) && j.rcLabels === false) j.rcLabelMode = 'off';
  for (const k in DEF) {
    const v = j[k];
    if (CHOICES[k]) { if (CHOICES[k].includes(v)) s[k] = v; }
    else if (RANGES[k]) { if (num(v)) s[k] = clamp(v, ...RANGES[k]); }
    else if (typeof DEF[k] === 'boolean' && typeof v === 'boolean') s[k] = v;
  }
  s.rcLabels = s.rcLabelMode !== 'off';
  for (const a in DEF.gp) { const m = plain(j.gp)[a]; if (Array.isArray(m) && Number.isInteger(m[0]) && m[0] >= 0) s.gp[a] = [m[0], m[1] ? 1 : 0]; }
  for (const [id, v] of Object.entries(plain(j.done))) if (v) s.done[id] = true;
  for (const [id, v] of Object.entries(plain(j.best))) if (num(v) && v > 0) s.best[id] = v;
  for (const [id, v] of Object.entries(plain(j.stars))) if (num(v)) s.stars[id] = clamp(Math.round(v), 0, 3);
  const r = plain(j.race), list = v => Array.isArray(v) && v.every(num) ? v : [];
  if (num(r.best) && r.best > 0) s.race = { best: r.best, splits: list(r.splits), ghost: list(r.ghost) };
  return s;
}
let S = readSettings(null);
try { S = readSettings(JSON.parse(localStorage.getItem(SKEY) || 'null')); } catch (e) { }
function saveS() { try { localStorage.setItem(SKEY, JSON.stringify(S)); saveS.failed = false; } catch (e) { saveS.failed = true; } }
const notKept = () => saveS.failed ? '<p class="note">This browser is not letting the trainer save, so this result will be gone when you close the page.</p>' : '';
const U = {
  d: m => S.units === 'ft' ? m * 3.28084 : m, ud: () => S.units === 'ft' ? 'ft' : 'm',
  s: v => S.units === 'ft' ? v * 2.23694 : v, us: () => S.units === 'ft' ? 'mph' : 'm/s'
};

