// The home page's behaviour. Everything here is an extra: the page reads and works without it.
// Scroll drives pictures, time drives small replies, and nothing moves for people who asked for less motion.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const calm = matchMedia('(prefers-reduced-motion: reduce)'), pinned = matchMedia('(min-width:1024px) and (min-height:620px) and (prefers-reduced-motion:no-preference)');
const thrifty = root.classList.contains('save') || matchMedia('(prefers-reduced-data: reduce)').matches;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const loaded = new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true }));
const near = (node, fn, margin = '100%') => new IntersectionObserver((list, eye) => { if (list.some(e => e.isIntersecting)) { eye.disconnect(); fn(); } }, { rootMargin: margin }).observe(node);

/* ---------- clips: fetched when close, played only while seen, always with a pause button ---------- */
const PAUSE = 'M8 5v14M16 5v14', PLAY = 'M8 5v14l11-7z';
function pauseButton(host, films) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), word = el('span');
  icon.setAttribute('viewBox', '0 0 24 24'); icon.setAttribute('aria-hidden', 'true'); icon.innerHTML = '<path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>';
  const button = el('button', { type: 'button', className: 'pause' }, icon, word); let stopped = false;
  const show = () => { word.textContent = stopped ? 'Play video' : 'Pause video'; icon.firstChild.setAttribute('d', stopped ? PLAY : PAUSE); };
  button.onclick = () => { stopped = !stopped; show(); films.forEach(f => f.hold(stopped)); };
  show(); host.append(button);
}
function film(host, url, into = host) {
  const v = el('video', { muted: true, playsInline: true, loop: true, preload: 'none', tabIndex: -1 }); v.setAttribute('aria-hidden', 'true');
  let seen = false, held = false, wanted = true;
  const judge = () => { if (seen && wanted && !held && !document.hidden && !calm.matches) { if (!v.src) v.src = url; v.play().catch(() => {}); } else v.pause(); };
  v.onplaying = () => v.classList.add('on');
  into.append(v); new IntersectionObserver(l => { seen = l.at(-1).isIntersecting; judge(); }, { rootMargin: '10%' }).observe(host);
  document.addEventListener('visibilitychange', judge); calm.addEventListener('change', () => { if (calm.matches) v.classList.remove('on'); judge(); });
  return { v, hold(on) { held = on; judge(); }, want(on) { if (wanted !== on) { wanted = on; judge(); } } };
}
const films = !thrifty && !calm.matches, roomy = matchMedia('(min-width:900px)').matches; // phones keep the stills

/* ---------- hero: the still first, then four quiet seconds of the same frame ---------- */
const sky = $('.hero-pic');
if (films && sky.dataset.clip && matchMedia('(min-width:1024px) and (min-aspect-ratio:1/1)').matches) loaded.then(() => setTimeout(() => pauseButton($('.hero'), [film(sky, sky.dataset.clip)]), 900));

/* ---------- one scroll reader for the whole page ---------- */
const scenes = []; let queued = false;
const read = () => { queued = false; const h = innerHeight; for (const s of scenes) { const r = s.el.getBoundingClientRect(); if (s.always || r.bottom > -h && r.top < 2 * h) s.draw(clamp(-r.top / Math.max(1, r.height - h)), r); } };
const wake = () => { if (!queued) { queued = true; requestAnimationFrame(read); } };
addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake); pinned.addEventListener('change', wake); loaded.then(wake);

/* ---------- flight bar: where you are, how high, and light or dark ---------- */
{
  const bar = $('.bar'), links = $$('.bar li a').map(a => [a, $(a.hash)]), parts = $$('.home main > section'), out = $('.bar .read'), at = [1.2, 0]; let goal = [1.2, 0], run = 0;
  const write = () => out.textContent = `H ${at[0].toFixed(1)} m  D ${at[1].toFixed(1)} m`;
  const settle = () => { const k = calm.matches ? 1 : .16; let far = false; for (const i of [0, 1]) { at[i] += (goal[i] - at[i]) * k; if (Math.abs(goal[i] - at[i]) < .05) at[i] = goal[i]; else far = true; } write(); run = far ? requestAnimationFrame(settle) : 0; };
  window.flightAt = (h, d) => { if (h !== goal[0] || d !== goal[1]) { goal = [h, d]; if (!run) run = requestAnimationFrame(settle); } };
  scenes.push({ el: bar, always: true, draw() {
    const y = innerHeight * .4; let here = null, under = parts[0];
    for (const [a, s] of links) if (s.getBoundingClientRect().top < y) here = a;
    for (const s of parts) { const r = s.getBoundingClientRect(); if (r.top < y && s.dataset.h !== undefined) flightAt(+s.dataset.h, +s.dataset.d); if (r.top <= 28) under = s; }
    if (links.at(-1)[1].getBoundingClientRect().bottom < y) here = null;
    for (const [a] of links) a === here ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    bar.classList.toggle('dark', under.dataset.tone === 'dark');
  } });
}

/* ---------- preflight: scrolling is the hand that unfolds the drone ---------- */
{
  const box = $('.pre'), pin = $('.pre .pin'), steps = $$('.pre .step'), ends = [.32, .55, .75]; let v, want = 0;
  const seek = () => { if (v && !v.seeking && Math.abs(v.currentTime - want) > .008) v.currentTime = want; };   // one seek at a time
  pin.classList.add('live'); steps[0].classList.add('on');
  if (films && pin.dataset.clip) near(box, () => loaded.then(() => {
    if (!pinned.matches) return;
    v = el('video', { muted: true, playsInline: true, preload: 'auto', src: pin.dataset.clip, className: 'film', tabIndex: -1 }); v.setAttribute('aria-hidden', 'true');
    v.style.visibility = 'hidden'; v.onseeked = seek; v.onloadeddata = () => { want = want || .001; seek(); v.style.visibility = ''; wake(); };
    pin.prepend(v);
  }));
  scenes.push({ el: box, draw(p) { if (!pinned.matches) return; const at = ends.filter(e => p >= e).length; steps.forEach((s, i) => s.classList.toggle('on', i === at)); if (v?.duration) { want = p * (v.duration - .001); seek(); } } });
}

/* ---------- two sticks ---------- */
{
  const stage = $('.stage'), deck = $('.deck'), lede = $('.sticks .lede'), { model, script } = stage.dataset;
  const able = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
  const start = async () => { try { await (await import(script)).start(stage, deck, calm); lede.textContent = lede.dataset.live; } catch (error) { console.info('The live drone did not start. The picture stays.', error); } };
  if (model && 'DecompressionStream' in window) near(stage, () => loaded.then(() => {
    if (!able()) return;
    if (!thrifty && matchMedia('(min-width:761px) and (pointer:fine)').matches) return (window.requestIdleCallback || setTimeout)(start);
    const go = el('button', { type: 'button', className: 'try-btn', textContent: 'Try the sticks' }); go.onclick = () => { go.disabled = true; go.textContent = 'Loading the drone'; start().then(() => go.remove()); };
    $('.sticks .foot-link').prepend(go);
  }));
}

/* ---------- three places: the next one is drawn in from the right ---------- */
{
  const box = $('.places'), places = $$('.place'), picks = $$('.picks button'), starts = [.22, .61], wipe = .17, rest = [0, .5, 1]; let now = -1;
  const clips = films && roomy ? places.map(p => p.dataset.clip && film(p, p.dataset.clip)).filter(Boolean) : [];
  if (clips.length) pauseButton($('.places .pin'), clips);
  scenes.push({ el: box, draw(p, r) {
    if (!pinned.matches) { clips.forEach(c => c.want(true)); return; }
    const cut = starts.map(s => 1 - clamp((p - s) / wipe)), at = cut[1] < .5 ? 2 : cut[0] < .5 ? 1 : 0;
    cut.forEach((c, i) => places[i + 1].style.setProperty('--cut', (c * 100).toFixed(2) + '%'));
    clips.forEach((c, i) => c.want(i === 0 ? cut[0] > 0 : i === 1 ? cut[0] < 1 && cut[1] > 0 : cut[1] < 1));
    if (at !== now) { now = at; picks.forEach((b, i) => b.setAttribute('aria-pressed', i === at)); }
    if (r.top < innerHeight * .4 && r.bottom > innerHeight * .4) flightAt(+places[at].dataset.h, +places[at].dataset.d);
  } });
  const show = i => scrollTo({ top: scrollY + box.getBoundingClientRect().top + rest[i] * (box.offsetHeight - innerHeight) + (i ? 0 : 1), behavior: 'smooth' });
  picks.forEach((b, i) => b.onclick = () => show(i));
  places.forEach((p, i) => p.addEventListener('focusin', e => { if (pinned.matches && i !== now && e.target.matches(':focus-visible')) show(i); }));
}

/* ---------- lessons: the map follows the row ---------- */
{
  const book = $('.book'), rows = $$('.book li'), side = $('.log .side'), says = $('figcaption', side), sheets = $$('picture.sheet', side), routes = $$('svg.sheet', side); let now = '2';
  const show = n => {
    if (n === now) return; now = n; const route = routes.find(s => s.dataset.n === n);
    rows.forEach(r => r.classList.toggle('on', r.dataset.n === n)); routes.forEach(s => s.classList.toggle('on', s === route)); sheets.forEach(s => s.classList.toggle('on', s.dataset.base === route.dataset.base)); says.textContent = route.dataset.says;
  };
  rows.forEach(r => { r.addEventListener('pointerenter', () => show(r.dataset.n)); r.addEventListener('focusin', () => show(r.dataset.n)); });
  rows[1].classList.add('on');
  scenes.push({ el: book, draw() { if (book.matches(':hover') || book.contains(document.activeElement)) return; const y = innerHeight * .45; const r = rows.find(r => r.getBoundingClientRect().bottom > y) || rows.at(-1); show(r.dataset.n); } });
}

/* ---------- the remote: a line from each name to its part ---------- */
{
  const grid = $('.rc .grid'), shot = $('.rc .shot'), parts = $$('.part-row'), wide = matchMedia('(min-width:901px)'); let open = 0;
  const ns = 'http://www.w3.org/2000/svg', ink = document.createElementNS(ns, 'svg'), line = document.createElementNS(ns, 'path'), dot = document.createElementNS(ns, 'circle');
  ink.setAttribute('class', 'ink'); ink.setAttribute('aria-hidden', 'true'); dot.setAttribute('r', 11); ink.append(line, dot); grid.append(ink);
  const draw = () => {
    const [x, y] = (parts[open].dataset.at || '').split(' ').map(Number), ok = wide.matches && x >= 0; ink.style.display = ok ? '' : 'none'; if (!ok) return;
    const g = grid.getBoundingClientRect(), s = shot.getBoundingClientRect(), b = $('h3', parts[open]).getBoundingClientRect(), list = parts[open].getBoundingClientRect();
    const range = document.createRange(); range.selectNodeContents($('h3', parts[open])); const text = range.getBoundingClientRect();
    const px = s.left - g.left + x * s.width, py = s.top - g.top + y * s.height, sy = b.top - g.top + b.height / 2, sx = text.right - g.left + 14, ex = Math.max(sx, list.right - g.left), a = Math.atan2(py - sy, px - ex);
    line.setAttribute('d', `M${sx} ${sy}H${ex}L${px - 11 * Math.cos(a)} ${py - 11 * Math.sin(a)}`); dot.setAttribute('cx', px); dot.setAttribute('cy', py);
  };
  const lay = () => { // buttons where a line can be drawn, plain open text everywhere else
    parts.forEach((p, i) => {
      const h = $('h3', p), t = $('p', p), b = $('button', h); t.id = 'part-' + i;
      if (wide.matches && !b) { const n = el('button', { type: 'button', textContent: h.textContent }); n.setAttribute('aria-controls', t.id); n.onclick = () => { open = i; lay(); }; h.replaceChildren(n); }
      if (!wide.matches && b) h.textContent = b.textContent;
      t.hidden = wide.matches && i !== open; $('button', h)?.setAttribute('aria-expanded', i === open);
    }); draw();
  };
  wide.addEventListener('change', lay); new ResizeObserver(draw).observe(grid); lay();

  const corners = (shot.dataset.screen || '').split(' ').map(Number);
  if (films && roomy && shot.dataset.clip && corners.length === 8) near(shot, () => loaded.then(() => {
    const f = film(shot, shot.dataset.clip), W = 960, H = 432; Object.assign(f.v, { className: 'screen', width: W, height: H });
    const fitScreen = () => { // the perspective that carries a flat clip onto the phone's glass
      const w = shot.offsetWidth, h = shot.offsetHeight, [x0, y0, x1, y1, x2, y2, x3, y3] = corners.map((v, i) => v * (i % 2 ? h : w));
      const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, det = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / det, k = (dx1 * sy - sx * dy1) / det;
      const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
      f.v.style.transform = `matrix3d(${[a / W, d / W, 0, g / W, b / H, e / H, 0, k / H, 0, 0, 1, 0, x0, y0, 0, 1].join(',')})`;
    };
    new ResizeObserver(fitScreen).observe(shot); fitScreen(); pauseButton(shot, [f]);
  }), '40%');
}

/* ---------- three speeds: one real second ---------- */
{
  const box = $('.fast'), go = () => { box.classList.remove('go'); void box.offsetWidth; box.classList.add('go'); };
  const again = el('button', { type: 'button', className: 'again', textContent: 'Run again' }); again.onclick = go;
  const judge = () => { calm.matches ? again.remove() : $('.runs-note').append(again); }; judge(); calm.addEventListener('change', judge);
  if (!calm.matches) near($('.runs'), go, '-25% 0px');
}
