// The home page's behaviour. Everything here is an extra: the page reads and works without it.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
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
const films = !thrifty && !calm.matches, roomy = matchMedia('(min-width:900px)').matches;

/* Section links follow the viewport. Only write to the DOM when the active link changes. */
const scenes = [];
let queued = false;
function read() {
  queued = false;
  for (const scene of scenes) {
    const rect = scene.el.getBoundingClientRect();
    if (scene.always || (rect.bottom > 0 && rect.top < innerHeight)) scene.draw();
  }
}
function wake() {
  if (!queued) { queued = true; requestAnimationFrame(read); }
}
addEventListener('scroll', wake, { passive: true });
addEventListener('resize', wake);
loaded.then(wake);
{
  const bar = $('.bar'), parts = $$('.home main > section');
  const links = new Map($$('.bar li a').map(a => [$(a.hash), a]));
  let current;
  scenes.push({ el: bar, always: true, draw() {
    const y = innerHeight * .4, edge = bar.offsetHeight + 1;
    let here, dark = false;
    for (const section of parts) {
      const top = section.getBoundingClientRect().top;
      if (top > y) break;
      if (top <= edge) dark = section.dataset.tone === 'dark';
      here = links.get(section);
    }
    if (current !== here) {
      current?.removeAttribute('aria-current');
      here?.setAttribute('aria-current', 'true');
      current = here;
    }
    bar.classList.toggle('dark', dark);
  } });
}

/* One native, uninterrupted pass through the original 72 frames. The four
   stills double as a manual viewer, including when video is unavailable. */
{
  const box = $('.pre'), host = $('.unfold'), list = $('.steps', box);
  const steps = $$('.step', list), studio = el('div', { className: 'studio' });
  const pictures = steps.map(step => $('picture', step));
  const buttons = steps.map((step, i) => {
    const h = $('h3', step);
    const btn = el('button', { type: 'button', textContent: h.textContent });
    const detail = $('p', step);
    detail.id = 'pose-' + i;
    btn.setAttribute('aria-describedby', detail.id);
    btn.onclick = () => choose(i);
    h.replaceChildren(btn);
    return btn;
  });
  studio.append(...pictures);
  host.append(studio);

  let active = -1, video, transport, label, icon, raf = 0;
  let seen = false, autoplay = true, resume = false;
  function highlight(i) {
    if (i === active) return;
    active = i;
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    list.style.setProperty('--offset', (i * 100) + '%');
  }
  function pose(i) {
    highlight(i);
    pictures.forEach((pic, j) => pic.classList.toggle('on', i === j));
  }
  function setControl(text, path) {
    label.textContent = text;
    icon.setAttribute('d', path);
  }
  const replay = 'M4 11a8 8 0 1 1 2.4 6.7M4 4v7h7';
  function choose(i) {
    autoplay = resume = false;
    pose(i);
    if (!video) return;
    cancelAnimationFrame(raf);
    video.pause();
    video.classList.remove('on');
    setControl('Replay', replay);
  }
  function follow() {
    // The stills correspond to frames 0, 22, 42 and 71 at 30 fps.
    const frame = video.currentTime * 30;
    highlight(frame < 5 ? 0 : frame < 23 ? 1 : frame < 45 ? 2 : 3);
    if (!video.paused) raf = requestAnimationFrame(follow);
  }
  function play() {
    if (!video || calm.matches || document.hidden) return;
    autoplay = resume = false;
    if (!video.classList.contains('on') || video.ended) video.currentTime = 0;
    video.play().catch(() => { if (video?.paused) setControl('Play', PLAY); });
  }
  function visibility() {
    if (!video) return;
    if (!seen || document.hidden) {
      if (!video.paused) { resume = true; video.pause(); }
    } else if (autoplay || resume) play();
  }
  pose(0);
  box.classList.add('ready');
  if (films && host.dataset.clip) {
    video = el('video', { muted: true, playsInline: true, preload: 'none', tabIndex: -1 });
    video.setAttribute('aria-hidden', 'true');
    video.src = host.dataset.clip;
    // Keep the same pace on initial load, resume and replay.
    video.defaultPlaybackRate = video.playbackRate = .65;
    studio.append(video);
    label = el('span');
    transport = el('button', { type: 'button', className: 'transport' });
    transport.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path/></svg>';
    icon = $('path', transport);
    transport.append(label);
    host.append(transport);
    setControl('Play', PLAY);
    transport.onclick = () => {
      if (video.paused) play();
      else { resume = false; video.pause(); }
    };
    video.onplaying = () => {
      video.classList.add('on');
      setControl('Pause', PAUSE);
      cancelAnimationFrame(raf);
      follow();
    };
    video.onpause = () => {
      cancelAnimationFrame(raf);
      if (!video.ended && video.classList.contains('on')) setControl('Play', PLAY);
    };
    video.onended = () => choose(3);
    video.onerror = () => {
      choose(active);
      transport.remove();
      video.remove();
      video = null;
    };
    near(host, () => { if (video && !calm.matches) video.preload = 'auto'; }, '50%');
    new IntersectionObserver(([entry]) => {
      seen = entry.intersectionRatio >= .55;
      visibility();
    }, { threshold: .55 }).observe(host);
    document.addEventListener('visibilitychange', visibility);
    calm.addEventListener('change', () => {
      if (calm.matches) choose(active);
      transport.hidden = calm.matches;
    });
  }
}

/* The assembly is a native render of the model. A single small in-memory film
   also permits frame seeking on simple file servers without range responses. */
{
  const view = $('.build-view[data-src]');
  if (view) {
    const film = $('.build-film', view), poster = $('img', film), controls = $('.build-controls', view);
    const scrub = $('input', controls), play = $('.build-play', controls);
    const frames = Array.from({length:4}, (_,i) => view.getAttribute('data-frame-' + i));
    const names = ['Assembled drone', 'Arms and propellers', 'Camera and motors', 'Exploded view'];
    let player, url, loading = false, seen = false, autoplay = true, resume = false, manual = false;
    const icon = on => {
      play.setAttribute('aria-label', on ? 'Pause assembly animation' : 'Play assembly animation');
      play.classList.toggle('playing', on);
    };
    const set = n => {
      const index = Math.max(0, Math.min(3, Math.round(n / 24)));
      scrub.value = n;
      scrub.style.setProperty('--part', n / 72 * 100 + '%');
      scrub.setAttribute('aria-valuetext', names[index] + ', ' + Math.round(n / 72 * 100) + '%');
      if (!player) poster.src = frames[index];
    };
    function still() {
      player?.pause();
      player?.remove();
      player = null;
      if (url) URL.revokeObjectURL(url);
      url = null;
      play.hidden = true;
      scrub.step = 24;
      set(Math.round(scrub.value / 24) * 24);
    }
    const follow = () => {
      if (!player || player.paused) return;
      set(Math.min(72, Math.round(player.currentTime * 24)));
      requestAnimationFrame(follow);
    };
    function run() {
      if (!player || document.hidden || calm.matches) return;
      autoplay = resume = false;
      if (player.ended || +scrub.value >= 72) player.currentTime = 0;
      player.play().catch(() => icon(false));
    }
    const update = () => {
      if (!player) return;
      if (document.hidden || !seen) {
        if (!player.paused) { resume = true; player.pause(); }
      } else if (autoplay || resume) run();
    };
    async function load() {
      if (player || loading || calm.matches || thrifty) return;
      loading = true;
      try {
        const response = await fetch(view.dataset.src);
        if (!response.ok) throw Error();
        const data = await response.blob();
        if (calm.matches) return;
        url = URL.createObjectURL(data);
        player = el('video', { muted:true, playsInline:true, tabIndex:-1, preload:'auto' });
        player.setAttribute('aria-hidden','true');
        player.onloadedmetadata = () => {
          if (!player) return;
          player.currentTime = +scrub.value / 24;
          player.defaultPlaybackRate = player.playbackRate = .78;
          play.hidden = false; scrub.step = 1; update();
        };
        player.onloadeddata = () => player?.classList.add('loaded');
        player.onplaying = () => { icon(true); follow(); };
        player.onpause = () => icon(false);
        player.onended = () => set(72);
        player.onerror = still;
        film.append(player);
        player.src = url;
      } catch { still(); } finally { loading = false; }
    }
    const change = () => {
      manual = true; autoplay = resume = false;
      const value = +scrub.value;
      if (player) { player.pause(); player.currentTime = value / 24; }
      set(value);
    };
    scrub.addEventListener('input', change);
    play.onclick = () => {
      if (!player) return;
      manual = true; autoplay = resume = false;
      if (player.paused) run(); else player.pause();
    };
    play.hidden = true; controls.hidden = false; scrub.step = 24;
    set(films ? 0 : 72);
    new IntersectionObserver(list => {
      seen = list.at(-1).intersectionRatio >= .5;
      if (seen) load();
      update();
    }, {threshold:.5}).observe(view);
    document.addEventListener('visibilitychange', update);
    calm.addEventListener('change', () => {
      if (calm.matches) { still(); if (!manual) set(72); }
      else if (seen) load();
    });
  }
}

/* ---------- two sticks ---------- */
{
  const stage = $('.stage'), deck = $('.deck'), lede = $('.sticks .lede'), { model, script } = stage.dataset;
  // Creating the WebGL scene while scrolling can stall the video and the
  // location selector. Keep the poster until the pilot chooses to practise.
  if (model && 'DecompressionStream' in window && 'WebGL2RenderingContext' in window) {
    const go = el('button', { type: 'button', className: 'btn try-btn', textContent: 'Try the sticks' });
    $('.sticks .foot-link').prepend(go);
    const pads = $$('.stick', deck);
    const start = async pad => {
      if (go.disabled) return;
      go.disabled = true;
      go.textContent = 'Loading…';
      if (stage.getBoundingClientRect().top < 64 || deck.getBoundingClientRect().bottom > innerHeight) {
        stage.parentElement.scrollIntoView({ block: 'center', behavior: calm.matches ? 'instant' : 'smooth' });
      }
      try {
        await (await import(script)).start(stage, deck, calm);
        lede.textContent = matchMedia('(hover:none) and (pointer:coarse)').matches
          ? 'Drag a stick. Let go to hover.' : lede.dataset.live;
        go.remove();
        if (pad) pad.focus({ preventScroll: true });
      } catch {
        lede.textContent = 'The interactive preview needs WebGL. The control diagram is still available.';
        go.remove();
      }
      for (const pad of pads) pad.removeEventListener('click', activate);
      deck.classList.remove('waiting');
    };
    const activate = event => start(event.currentTarget);
    go.onclick = () => start(pads[0]);
    for (const pad of pads) pad.addEventListener('click', activate);
    deck.classList.add('waiting');
  }
}

/* Keep the outgoing image visible until the incoming one has decoded. */
{
  const box = $('.places'), places = $$('.place', box), picks = $$('.picks button', box);
  let target;
  function show(i) {
    places.forEach((p, j) => {
      p.classList.toggle('active', i === j);
      p.inert = i !== j;
      picks[j].setAttribute('aria-pressed', String(i === j));
    });
  }
  async function select(i) {
    target = i;
    const img = $('img', places[i]);
    img.loading = 'eager';
    try { await img.decode(); } catch { /* The location link still works. */ }
    if (target === i) show(i);
  }
  picks.forEach((button, i) => { button.onclick = () => select(i); });
  const fromHash = () => places.findIndex(p => location.hash === '#' + p.id);
  show(Math.max(0, fromHash()));
  box.classList.add('ready');
  addEventListener('hashchange', () => { if (fromHash() >= 0) select(fromHash()); });
}

/* Each group fits in a single view. Native horizontal scroll keeps keyboard focus,
   swipes, and zoom working. Without JavaScript the entire course is a list. */
{
  const book = $('.book'), rows = $$('.book li'), side = $('.log .side'), says = $('figcaption', side);
  const groups = $$('.part', book), units = $('.units'), tabs = $$('button', units);
  const sheets = $$('picture.sheet', side), routes = $$('svg.sheet', side);
  let now, selected = -1, queued = false;
  const show = n => {
    if (n === now) return;
    const route = routes.find(s => s.dataset.n === n);
    if (!route) return;
    now = n;
    rows.forEach(r => r.classList.toggle('on', r.dataset.n === n));
    routes.forEach(s => s.classList.toggle('on', s === route));
    sheets.forEach(s => s.classList.toggle('on', s.dataset.base === route.dataset.base));
    says.textContent = route.dataset.says;
    side.dataset.label = 'Lesson ' + n;
  };
  const choose = (i, scroll = true, selectedRow) => {
    if (!groups[i]) return;
    if (selected !== i) {
      tabs.forEach((tab, j) => tab.setAttribute('aria-pressed', String(i === j)));
      selected = i;
      groups.forEach((group,j) => {
        group.inert = i !== j;
        group.classList.toggle('current', i === j);
      });
      show(selectedRow || groups[i].dataset.route);
    }
    if (scroll) book.scrollTo({left: groups[i].offsetLeft, behavior:'instant'});
  };
  units.hidden = false;
  book.classList.add('grouped');
  rows.forEach(r => {
    r.addEventListener('pointerenter', () => { if (groups[selected]?.contains(r)) show(r.dataset.n); });
    r.addEventListener('focusin', () => {
      choose(groups.indexOf(r.closest('.part')), true, r.dataset.n);
      show(r.dataset.n);
    });
  });
  tabs.forEach((tab,i) => { tab.onclick = () => choose(i); });
  book.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (book.clientWidth) choose(Math.round(book.scrollLeft / book.clientWidth), false);
    });
  }, {passive:true});
  let save;
  try { save = JSON.parse(localStorage.getItem('mavic3-trainer-v1')); } catch {}
  let start = 0, next;
  const done = rows.filter(r => save?.done?.[r.dataset.id]);
  if (done.length) {
    for (const row of done) {
      row.classList.add('complete');
      $('a',row).append(el('span', {className:'sr',textContent:'Completed'}));
    }
    next = rows.find(r => !done.includes(r));
    if (next) {
      start = groups.indexOf(next.closest('.part'));
      $('.lesson-links').prepend(el('a', {className:'btn', href:$('a',next).href, textContent:'Resume lesson ' + next.dataset.n}));
    }
  }
  choose(start, true, next?.dataset.n);
}

/* ---------- the remote: a line from each name to its part ---------- */
{
  const grid = $('.rc .grid'), shot = $('.rc .shot'), parts = $$('.part-row'), wide = matchMedia('(min-width:901px)'); let open = 0;
  const ns = 'http://www.w3.org/2000/svg', ink = document.createElementNS(ns, 'svg'), line = document.createElementNS(ns, 'path'), dot = document.createElementNS(ns, 'circle');
  ink.setAttribute('class', 'ink'); ink.setAttribute('aria-hidden', 'true'); dot.setAttribute('r', 11); ink.append(line, dot); grid.append(ink);
  const pin = el('span', {className:'target-pin'});
  pin.setAttribute('aria-hidden','true');
  shot.append(pin);
  const draw = () => {
    const [x, y] = (parts[open].dataset.at || '').split(' ').map(Number), ok = wide.matches && x >= 0;
    pin.style.left = x * 100 + '%'; pin.style.top = y * 100 + '%';
    ink.style.display = ok ? '' : 'none'; if (!ok) return;
    const g = grid.getBoundingClientRect(), s = shot.getBoundingClientRect(), b = $('h3', parts[open]).getBoundingClientRect(), list = parts[open].getBoundingClientRect();
    const range = document.createRange(); range.selectNodeContents($('button', parts[open]) || $('h3', parts[open])); const text = range.getBoundingClientRect();
    const px = s.left - g.left + x * s.width, py = s.top - g.top + y * s.height, sy = b.top - g.top + b.height / 2, sx = text.right - g.left + 14, ex = Math.max(sx, list.right - g.left), a = Math.atan2(py - sy, px - ex);
    line.setAttribute('d', `M${sx} ${sy}H${ex}L${px - 11 * Math.cos(a)} ${py - 11 * Math.sin(a)}`); dot.setAttribute('cx', px); dot.setAttribute('cy', py);
  };
  const lay = () => {
    parts.forEach((p, i) => {
      const h = $('h3', p), t = $('p', p), b = $('button', h); t.id = 'part-' + i;
      if (!b) { const n = el('button', { type: 'button', textContent: h.textContent }); n.setAttribute('aria-controls', t.id); n.onclick = () => { open = i; lay(); }; h.replaceChildren(n); }
      t.hidden = i !== open; $('button', h)?.setAttribute('aria-expanded', i === open);
    }); draw();
  };
  wide.addEventListener('change', lay); new ResizeObserver(draw).observe(grid); lay();
  document.fonts.ready.then(draw);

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
