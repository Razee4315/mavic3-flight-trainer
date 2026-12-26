// The demos inside the flying guides. Each one is an extra: without this script the page still shows a finished picture and the figures in text.
// An element with data-demo="name" is handed to the function of that name. Nothing starts moving before it is seen or asked for.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), calm = matchMedia('(prefers-reduced-motion: reduce)');
const thrifty = document.documentElement.classList.contains('save') || matchMedia('(prefers-reduced-data: reduce)').matches;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const put = (parent, tag, attrs, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; parent.append(e); return e; };
// Calls draw(seconds since the last frame) until it returns false or stop() is called. Rests while the tab is hidden.
const loop = draw => { let id, last = performance.now(); const go = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; if (draw(dt) !== false) id = requestAnimationFrame(go); }; id = requestAnimationFrame(go); return () => cancelAnimationFrame(id); };

const demos = {
  /* Three drones reach the same line at full speed and let go. The distances were measured in the simulator, ten times a second. */
  stop(box) {
    const traces = JSON.parse(box.dataset.traces), lanes = $$('.g-lane', box), button = $('.g-btn', box); let halt;
    const place = (lane, x) => { $('picture', lane).style.left = `${(8 + x) / 42 * 100}%`; $('i', lane).style.width = `${Math.max(0, x) / 42 * 100}%`; };
    button.onclick = () => {
      halt?.(); let t = -8 / traces.C[0]; box.classList.add('g-go'); button.textContent = 'Fly in again';
      halt = loop(dt => {
        t += dt; let moving = false;
        for (const lane of lanes) {
          const [speed, path] = traces[lane.dataset.m], i = t * 10, a = path[Math.floor(i) - 1] ?? 0, b = path[Math.floor(i)] ?? path.at(-1);
          place(lane, t < 0 ? speed * t : t * 10 >= path.length ? path.at(-1) : a + (b - a) * (i % 1)); if (i < path.length) moving = true;
        }
        if (!moving) { box.classList.remove('g-go'); return false; }
      });
    };
  },

  /* Wind, one drone from above, and no satellites. The sums are the simulator's own: lean gives the push, air drags towards the wind's speed. */
  ring(box) {
    const sky = $('.g-sky', box), ring = $('.g-ringmark', box), craft = $('picture', sky), pad = $('.g-stick', box), knob = $('i', pad), say = $('.g-say', box), start = $('.g-btn', box), sats = $('input', box), [inside, best] = $$('.g-count dd', box);
    const wind = 7, dir = [Math.cos(.35), Math.sin(.35)], keys = new Set(), d = {}; let stick = [0, 0], held = null, halt, top = 0, pixelsPerMetre = 0;
    const show = () => { const m = pixelsPerMetre; craft.style.transform = `translate(${(d.x * m).toFixed(1)}px,${(d.y * m).toFixed(1)}px)`; knob.style.transform = `translate(${stick[0] * 46}px,${stick[1] * 46}px)`; };
    const tell = html => { if (say.innerHTML !== html) say.innerHTML = html; };
    const end = html => { halt?.(); halt = null; box.classList.remove('g-go'); start.textContent = 'Try again'; keys.clear(); if (held === null) stick = [0, 0]; tell(html); show(); };
    const step = dt => {
      const k = c => keys.has(c) ? 1 : 0; if (held === null) { const want = [k('ArrowRight') - k('ArrowLeft'), k('ArrowDown') - k('ArrowUp')]; stick = stick.map((v, i) => v + clamp(want[i] * .75 - v, -dt * 4, dt * 4)); }
      const gust = 1 + .12 * Math.sin(d.t * 1.7) + .06 * Math.sin(d.t * 4.1), wx = wind * gust * dir[0], wy = wind * gust * dir[1]; d.t += dt;
      const rx = d.vx - wx, ry = d.vy - wy, drag = .0131 * Math.hypot(rx, ry) + .03; let ax = stick[0] * 2.4, ay = stick[1] * 2.4;
      if (sats.checked) { // position hold: brake, remember the spot, lean against the wind
        const free = Math.hypot(...stick) > .06; if (free) d.hold = null; else d.hold ||= [d.x + d.vx * .5, d.y + d.vy * .5];
        const tx = free ? stick[0] * 4 : (d.hold[0] - d.x) * 1.3, ty = free ? stick[1] * 4 : (d.hold[1] - d.y) * 1.3; ax = clamp((tx - d.vx) * 2.6 + drag * rx, -5, 5); ay = clamp((ty - d.vy) * 2.6 + drag * ry, -5, 5);
      } else d.hold = null;
      const ease = 1 - Math.exp(-dt * 7); d.lx += (ax - d.lx) * ease; d.ly += (ay - d.ly) * ease;
      d.vx += (d.lx - drag * rx) * dt; d.vy += (d.ly - drag * ry) * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      const off = Math.hypot(d.x, d.y), ok = off < 3; box.classList.toggle('g-in', ok); d.in = ok ? d.in + dt : 0; if (!sats.checked) top = Math.max(top, d.in);
      inside.textContent = d.in.toFixed(1) + ' s'; best.textContent = top.toFixed(1) + ' s'; show();
      if (off > 11) return end(`<b>Blown away after ${d.t.toFixed(0)} seconds.</b> Push up and to the left, against the wind, before it gathers speed.`), false;
      if (sats.checked) tell(d.t < 60 ? '<b>Satellites on.</b> The drone leans into the wind and holds its place without you. Now untick the box.' : '<b>Still there.</b> Untick the box to feel the difference.');
      else if (d.in >= 10) return end('<b>Ten seconds, by hand.</b> That is the skill. Lesson 11 asks for fifteen, in three dimensions.'), false;
      else tell(ok ? '<b>Hold it.</b> Small pushes up and to the left. Let go a little before it stops.' : '<b>Outside the ring.</b> Lean against the drift, then ease off early.');
    };
    start.onclick = () => { halt?.(); Object.assign(d, { x: 0, y: 0, vx: 0, vy: 0, lx: 0, ly: 0, t: 0, in: 0, hold: null }); stick = [0, 0]; box.classList.add('g-go'); start.textContent = 'Start again'; pad.focus({ preventScroll: true }); halt = loop(step); };
    const move = e => { const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46; const m = Math.max(1, Math.hypot(x, y)); stick = [x / m, y / m]; show(); };
    pad.onpointerdown = e => {
      if (held !== null) return;
      pad.setPointerCapture(e.pointerId); held = e.pointerId;
      if (!halt) start.click();
      move(e);
    };
    pad.onpointermove = e => { if (held === e.pointerId) move(e); };
    pad.onpointerup = pad.onpointercancel = pad.onlostpointercapture = e => {
      if (held !== e.pointerId) return;
      held = null; stick = [0, 0]; show();
    };
    pad.onkeydown = e => { if (e.code.startsWith('Arrow') && halt) { e.preventDefault(); keys.add(e.code); } }; pad.onkeyup = e => keys.delete(e.code); pad.onblur = () => keys.clear();
    Object.assign(d, { x: 0, y: 0 }); document.addEventListener('visibilitychange', () => { if (document.hidden && halt) end('Paused. Press the button to start again.'); });
    new IntersectionObserver(l => { if (!l.at(-1).isIntersecting && halt) end('Press the button to start again.'); }).observe(box); // A six-metre ring sets the drawing scale. Rotate only the image, never the flight axes.
    new ResizeObserver(() => { pixelsPerMetre = ring.getBoundingClientRect().width / 6; show(); }).observe(sky);
  },

  /* Return to Home from the side. The route follows the rules in DJI's manual for the Preset setting. */
  home(box) {
    const svg = $('svg', box), [away, high, safe] = $$('input', box), outs = $$('output', box), say = $('.g-say', box), button = $('.g-btn', box), craft = $('image', svg)?.getAttribute('href');
    const THINGS = [{ x: 30, w: 12, h: 17, name: 'the trees' }, { x: 76, w: 9, h: 41, name: 'the church spire' }]; let halt, at = null;
    const plan = () => {
      const d = +away.value, h = +high.value, set = +safe.value, up = d > 50 ? Math.max(h, set) : Math.max(h, 2);
      const route = d < 5 ? [[d, h], [d, 0]] : [[d, h], ...(up > h ? [[d, up]] : []), [0, up], [0, 0]];
      const hit = d < 5 ? null : THINGS.filter(t => t.x + t.w / 2 < d && t.h > up - 1).sort((a, b) => b.x - a.x)[0], tall = Math.max(0, ...THINGS.filter(t => t.x - t.w / 2 < d).map(t => t.h));
      const words = d < 5 ? `<b>${d} m away: it lands right there.</b> Closer than 5 m it does not fly home first, so check what is underneath.`
        : `<b>${d} m away: ${up > h ? `it climbs to ${up} m, then flies home.` : `it flies home at ${up} m, with no climb.`}</b> ` + (hit ? `That meets ${hit.name}, ${hit.h} m tall. ${d > 50 ? 'Set a greater height.' : 'Within 50 m the set height is ignored, so climb by hand first.'}` : tall ? `It clears the tallest thing on the way by ${Math.round(up - tall)} m.` : 'Nothing is in the way.');
      return { d, h, set, up, route, hit, words: words.replace(/(\d) m\b/g, '$1\u00a0m') };
    };
    const draw = () => {
      const p = plan(), W = svg.clientWidth, H = svg.clientHeight, top = Math.max(80, p.set + 14, p.h + 14), X = m => 34 + m * (W - 68) / 125, Y = m => H - 30 - m * (H - 34) / top; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.replaceChildren();
      put(svg, 'path', { class: 'g-level', d: `M${X(0)} ${Y(p.set)}H${X(125)}` }); put(svg, 'text', { x: X(125), y: Y(p.set) - 8, 'text-anchor': 'end' }, `Return height ${p.set} m`);
      const [t, c] = THINGS, tree = (x, h) => put(svg, 'path', { class: 'g-thing', d: `M${X(x)} ${Y(h)}L${X(x + 2.6)} ${Y(1.5)}H${X(x - 2.6)}Z` }); tree(t.x - 3.4, 14); tree(t.x + 3.4, 15); tree(t.x, t.h);
      put(svg, 'path', { class: 'g-thing', d: `M${X(c.x)} ${Y(c.h)}L${X(c.x + 3.2)} ${Y(26)}V${Y(12)}H${X(c.x + 16)}V${Y(0)}H${X(c.x - 3.2)}V${Y(26)}Z` });
      put(svg, 'path', { class: 'g-ground', d: `M0 ${Y(0)}H${W}` }); put(svg, 'path', { class: 'g-homepad', d: `M${X(-3)} ${Y(0)}H${X(3)}` }); put(svg, 'text', { x: X(0), y: H - 6, 'text-anchor': 'middle' }, 'Home');
      const shown = p.hit ? p.route.slice(0, p.up > p.h ? 2 : 1).concat([[p.hit.x + 1, p.up]]) : p.route;
      put(svg, 'path', { class: 'g-route', d: 'M' + shown.map(([a, b]) => `${X(a).toFixed(1)} ${Y(b).toFixed(1)}`).join('L') });
      if (p.hit) { const [a, b] = shown.at(-1), x = X(a), y = Y(b); put(svg, 'path', { class: 'g-hit', d: `M${x - 8} ${y - 8}l16 16m0-16l-16 16` }); }
      const [a, b] = at || [p.d, p.h], w = clamp(W * .12, 58, 96); if (craft) put(svg, 'image', { href: craft, width: w, height: w * 380 / 900, x: -w / 2, y: -w * 380 / 900 * .62, transform: `translate(${X(a)} ${Y(b)}) scale(-1 1)` });
      outs[0].textContent = p.d + ' m'; outs[1].textContent = p.h + ' m'; outs[2].textContent = p.set + ' m'; if (say.innerHTML !== p.words) say.innerHTML = p.words; return shown;
    };
    for (const i of [away, high, safe]) i.oninput = () => { halt?.(); at = null; draw(); };
    button.onclick = () => {
      halt?.(); at = null; const shown = draw(); let leg = 0, gone = 0;
      halt = loop(dt => {
        const [a, b] = [shown[leg], shown[leg + 1]], long = Math.hypot(b[0] - a[0], b[1] - a[1]), last = leg === shown.length - 2 && !b[1]; gone += dt * (last ? 22 : a[0] === b[0] ? 24 : 34) * (calm.matches ? 1e4 : 1);
        const u = Math.min(1, gone / (long || 1)); at = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; draw(); if (u === 1) { leg++; gone = 0; if (leg > shown.length - 2) return false; }
      });
    };
    new ResizeObserver(draw).observe(svg);
  },

  /* How fast to turn on an orbit: speed divided by distance. */
  orbit(box) {
    const [far, fast] = $$('input', box), outs = $$('output', box), [turn, lap] = $$('.g-sum dd', box);
    const sum = () => { const r = +far.value, v = +fast.value; outs[0].textContent = r + ' m'; outs[1].textContent = v.toFixed(1) + ' m/s'; turn.textContent = (v / r * 180 / Math.PI).toFixed(1) + '° a second'; const s = Math.round(2 * Math.PI * r / v); lap.textContent = s < 100 ? s + ' seconds' : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`; };
    far.oninput = fast.oninput = sum; sum();
  },
};
for (const box of $$('[data-demo]')) demos[box.dataset.demo]?.(box);

/* Drawings that move by themselves can all be stopped with one button, and stand still for people who asked for less motion. */
{
  const art = $$('svg').filter(s => s.querySelector('animate,animateMotion,animateTransform') && !s.closest('.g-move')), lamps = $('.g-lamps'), hosts = $$('.g-allpause'); let still = calm.matches;
  const set = on => { still = on; for (const s of art) on ? s.pauseAnimations() : s.unpauseAnimations(); lamps?.classList.toggle('g-still', on); for (const h of hosts) h.firstChild.textContent = `${on ? 'Play' : 'Pause'} the ${h.dataset.what || 'drawings'}`; };
  for (const h of hosts) h.append(el('button', { type: 'button', className: 'more', onclick: () => set(!still) })); if (art.length || lamps) set(still);
}

/* Camera moves: the drawing beside each clip follows the clip's own clock. */
{
  const moves = $$('.g-move[data-clip]'), auto = !thrifty && !calm.matches && matchMedia('(min-width:900px)').matches, films = [];
  const ICON = { play: 'M8 5v14l11-7z', pause: 'M8 5v14M16 5v14' };
  for (const m of moves) {
    const host = $('.g-clip', m), map = $('.g-map', m), icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), word = el('span'), button = el('button', { type: 'button' }, icon, word), name = m.dataset.name; let v, tick, wanted = auto, seen = false;
    icon.setAttribute('viewBox', '0 0 24 24'); icon.setAttribute('aria-hidden', 'true'); const line = put(icon, 'path', { fill: 'none', stroke: 'currentColor', 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    map.pauseAnimations(); map.setCurrentTime(+m.dataset.still);
    const label = () => { const on = wanted; word.textContent = on ? 'Pause' : 'Play'; button.setAttribute('aria-label', `${on ? 'Pause' : 'Play'} the clip: ${name}`); line.setAttribute('d', on ? ICON.pause : ICON.play); };
    const follow = () => { map.setCurrentTime((v.currentTime + .6) % 6.6); tick = v.requestVideoFrameCallback ? v.requestVideoFrameCallback(follow) : requestAnimationFrame(follow); };
    const judge = () => {
      if (wanted && seen && !document.hidden) { if (!v) { v = el('video', { muted: true, playsInline: true, loop: true, preload: 'none', tabIndex: -1, src: m.dataset.clip }); v.setAttribute('aria-hidden', 'true'); v.onplaying = () => { v.classList.add('g-on'); if (!tick) follow(); }; host.prepend(v); $('picture', host).after(v); } v.play().catch(() => {}); } else v?.pause();
    };
    button.onclick = () => { wanted = !wanted; label(); judge(); }; host.append(button); label(); films.push(judge);
    new IntersectionObserver(l => { seen = l.at(-1).isIntersecting; judge(); }, { threshold: .35 }).observe(host);
  }
  document.addEventListener('visibilitychange', () => films.forEach(j => j()));
}
