// Small extras of the inner pages. Every page reads and works without them.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------- the bar under the first screen marks the section you are in ---------- */
const links = $$('.bar li a').map(a => [a, $(a.hash)]).filter(l => l[1]);
if (links.length) {
  let queued = false;
  const mark = () => { queued = false; let here = null; for (const [a, s] of links) if (s.getBoundingClientRect().top < innerHeight * .4) here = a; for (const [a] of links) a === here ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true }); mark();
}

/* ---------- lessons: your stars and best times, read from what the simulator saved in this browser ---------- */
const lessons = $$('.lesson[data-id]');
if (lessons.length) {
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('mavic3-trainer-v1')) || {}; } catch { }
  const done = saved.done || {}, stars = saved.stars || {}, best = saved.best || {}, time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  let count = 0;
  for (const el of lessons) {
    const id = el.dataset.id; if (!done[id]) continue; count++;
    const n = Math.min(3, Math.max(1, Math.round(stars[id]) || 1)), note = document.createElement('p'); note.className = 'yours';
    note.textContent = `You have ${n} of 3 stars${Number.isFinite(best[id]) ? `, best time ${time(best[id])}` : ''}.`; $('.txt', el).append(note); el.classList.add('complete');
  }
  const next = lessons.find(el => !done[el.dataset.id]), go = $('.lead .btn');
  if (count) {
    const progress = elProgress();
    $('.lead').append(progress);
    if (!next) { go.href = $('a.go', lessons[0]).href; go.textContent = 'Repeat lesson 1'; }
  }
  function elProgress() {
    const group = document.createElement('div'), track = document.createElement('progress');
    group.className = 'course-score';
    track.value = count; track.max = lessons.length;
    track.setAttribute('aria-label', 'Course completion');
    group.append(track, document.createTextNode(count + ' of ' + lessons.length + ' complete'));
    return group;
  }
  if (count && next) { go.href = $('a.go', next).href; go.textContent = `Carry on with lesson ${next.id.split('-')[1]}`; }
}

/* ---------- questions: can this device run it? Nothing leaves the page. ---------- */
const check = $('.check');
if (check) {
  const row = (name, good, text) => { const li = $(`[data-row=${name}]`, check); li.dataset.good = good; $('span', li).textContent = text; };
  const graphics = () => {
    let gl; try { gl = document.createElement('canvas').getContext('webgl2'); } catch { }
    if (!gl) return row('gl', 'no', 'Not found. Turn on hardware acceleration in the browser settings, or try another browser.');
    const info = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext();
    /swiftshader|llvmpipe|software|basic render/i.test(name) ? row('gl', 'slow', 'It works, but without your graphics chip, so it will be slow. Turn on hardware acceleration in the browser settings.') : typeof DecompressionStream === 'undefined' ? row('gl', 'slow', 'The graphics are fine, but this browser is an old version. Update it, or some places will not load.') : row('gl', 'yes', 'Ready.');
  };
  const pad = () => { const p = [...navigator.getGamepads?.() || []].find(Boolean); p ? row('pad', 'yes', `Found: ${p.id.replace(/\s*\(.*$/, '').slice(0, 60)}. ${p.mapping === 'standard' ? 'It works at once.' : 'Pick its axes under Controls in the simulator.'}`) : row('pad', 'maybe', 'None yet. Connect one and press a button on it.'); };
  const keep = () => { try { localStorage.setItem('trainer-check', '1'); localStorage.removeItem('trainer-check'); row('keep', 'yes', 'This browser keeps your stars and settings.'); } catch { row('keep', 'no', 'This browser blocks saving, so progress is lost when you close the page.'); } };
  new IntersectionObserver((l, eye) => { if (!l.some(e => e.isIntersecting)) return; eye.disconnect(); graphics(); keep(); pad();
    const touch = navigator.maxTouchPoints > 0, keys = matchMedia('(any-hover:hover)').matches; row('hands', 'yes', touch && keys ? 'Keyboard, mouse or the two sticks on the screen.' : touch ? 'Two sticks on the screen.' : 'Keyboard and mouse.'); check.classList.add('ran');
  }, { rootMargin: '200px' }).observe(check);
  addEventListener('gamepadconnected', pad); addEventListener('gamepaddisconnected', pad);
}

// Keep every guide in the HTML. Narrow the shelf only in response to a choice.
const shelf = $('.library');
if (shelf) {
  const group = $('.topics', shelf), tabs = $$('button', group), books = $$('.reading li', shelf);
  const kinds = shelf.dataset.kinds.split('|');
  group.hidden = false;
  tabs.forEach((tab,i) => tab.onclick = () => {
    tabs.forEach(b => b.setAttribute('aria-pressed', String(b === tab)));
    books.forEach((item,j) => item.hidden = i !== 0 && kinds[j] !== tab.textContent);
  });
}
