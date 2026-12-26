// The live parts of the guides. Each block runs only where its page has the element, and every page reads and works without it.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), calm = matchMedia('(prefers-reduced-motion: reduce)');
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

/* ---------- drills: the drone flies the drawing and the two sticks show what your hands would do ---------- */
if ($('#flights')) {
  const { dt, drills } = JSON.parse($('#flights').textContent); let stop = null;
  // A smooth line through the samples, and how fast it moves there. i: 0 x, 1 z, 2 height, 3 yaw
  const read = (p, i, t) => {
    const n = p.length / 4 - 1, u = clamp(t / dt, 0, n - 1e-6), k = u | 0, f = u - k, q = j => p[clamp(j, 0, n) * 4 + i], a = q(k - 1), b = q(k), c = q(k + 1), d = q(k + 2);
    return [b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))), .5 * (c - a + f * (2 * (2 * a - 5 * b + 4 * c - d) + 3 * f * (3 * (b - c) + d - a))) / dt];
  };
  // Stick positions follow from the movement itself: climb rate, turn rate, and speed along and across the nose.
  const hands = (p, t) => { const [, vx] = read(p, 0, t), [, vz] = read(p, 1, t), [, thr] = read(p, 2, t), [yaw, yr] = read(p, 3, t), a = yaw * Math.PI / 180; return { thr, yaw: yr, pit: vx * Math.sin(a) - vz * Math.cos(a), rol: vx * Math.cos(a) + vz * Math.sin(a) }; };
  $$('.drill').forEach((box, i) => {
    const d = drills[i], p = d.p, end = (p.length / 4 - 1) * dt, plan = $('.plan', box), craft = $('.drone', plan), trail = $('.trail', plan), bar = $('.hands', box), knobs = $$('.gate .knob', box), rest = craft.getAttribute('transform');
    const top = { thr: 1, yaw: 1, move: 1 }; for (let t = 0; t < end; t += dt / 2) { const h = hands(p, t); top.thr = Math.max(top.thr, Math.abs(h.thr)); top.yaw = Math.max(top.yaw, Math.abs(h.yaw)); top.move = Math.max(top.move, Math.abs(h.pit), Math.abs(h.rol)); }
    const word = make('span', { textContent: 'Watch the sticks' });
    const run = make('button', {type:'button', className:'fly-btn'}, word);
    const out = make('span', {className:'read mono'}), name = $('h3 .name',box).textContent;
    const slider = make('input',{type:'range',min:0,max:end,step:.01,value:0});
    slider.setAttribute('aria-label', 'Move through the drill, '+name);
    out.setAttribute('aria-hidden','true');
    run.append(make('span',{className:'sr',textContent:': '+name}));
    $('.hint',bar)?.remove();
    const timeline = make('div',{className:'flight-track'},slider,out);
    bar.before(timeline); bar.append(run);
    const place = t => `${((read(p,0,t)[0]/10-d.o[0])*d.k).toFixed(1)} ${((read(p,d.s ? 2 : 1,t)[0]*(d.s ? -1 : 1)/10-d.o[1])*d.k).toFixed(1)}`;
    let frame=0, line='', drawn=0, position=0;
    const progress = (t,y) => {
      const height = (Math.max(0,y)/10).toFixed(1);
      const percent = Math.round(t/end*100);
      out.textContent=plan.classList.contains('flying') ? 'H '+height+' m' : '';
      slider.value=t; slider.style.setProperty('--at',percent+'%');
      slider.setAttribute('aria-valuetext',percent+'%, height '+height+' metres');
    };
    const reset = () => {
      cancelAnimationFrame(frame); frame=0; stop=null; position=drawn=0; line='';
      plan.classList.remove('flying'); bar.classList.remove('flying');
      craft.setAttribute('transform',rest); trail.setAttribute('d','');
      knobs.forEach(k=>k.removeAttribute('transform'));
      word.textContent='Watch again'; progress(0,p[2]);
    };
    const render = t => {
      // Forward scrubs extend the existing trace. Seeking back starts a shorter one.
      if (t<position) { drawn=0; line=''; }
      position=t;
      const [y]=read(p,2,t), [yaw]=read(p,3,t), h=hands(p,Math.min(t,end-.01)), at=place(t), [x]=read(p,0,t), [z]=read(p,1,t);
      craft.setAttribute('transform', `translate(${at}) rotate(${d.s ? 0 : yaw.toFixed(1)})`);
      for (;drawn<=t;drawn+=.04) line+=(line ? 'L' : 'M')+place(drawn);
      trail.setAttribute('d',line+'L'+at);
      const wind=d.w.length ? d.w : [0,0], reach=v=>(clamp(v,-1,1)*26).toFixed(1);
      knobs[0].setAttribute('transform', `translate(${reach(h.yaw/top.yaw)} ${reach(-h.thr/top.thr)})`);
      knobs[1].setAttribute('transform',d.w.length ? `translate(${reach(wind[0]-x/25)} ${reach(-wind[1]+z/25)})` : `translate(${reach(h.rol/top.move)} ${reach(-h.pit/top.move)})`);
      progress(t,y);
    };
    const takeOver = () => {
      if (stop!==reset) stop?.();
      stop=reset; plan.classList.add('flying'); bar.classList.add('flying');
    };
    slider.oninput=()=>{
      takeOver(); cancelAnimationFrame(frame); frame=0;
      render(+slider.value); word.textContent=position>=end ? 'Watch again' : 'Continue';
    };
    run.onclick=()=>{
      if (frame) return reset();
      if (position>=end) reset();
      takeOver();
      let start; const from=position;
      const step=now=>{
        start ??= now;
        const t=from+(now-start)/1000;
        if (t>end+.5) return reset();
        render(Math.min(t,end)); frame=requestAnimationFrame(step);
      };
      word.textContent='Stop'; frame=requestAnimationFrame(step);
    };
    progress(0,p[2]);
  });
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) stop?.(); });
}

/* ---------- stick modes: the same four moves, handed to different thumbs ---------- */
if ($('.modes')) {
  const box = $('.modes'), craft = $('.air', box), shade = $('.shade', box), land = $('.land-it', box), stem = $('.stem', box), out = $('.read', box), say = $('.told', box);
  const AXES = { 1: ['yaw', 'pit', 'rol', 'thr'], 2: ['yaw', 'thr', 'rol', 'pit'], 3: ['rol', 'pit', 'yaw', 'thr'] };   // left x, left y, right x, right y
  const NAMES = { thr: 'Climb and descend', yaw: 'Turn', pit: 'Forward and back', rol: 'Slide left and right' }, DONE = { thr: 'Climbing', yaw: 'Turning', pit: 'Flying forward', rol: 'Sliding right' };
  const CODES = { KeyA: [0, -1], KeyD: [0, 1], KeyS: [1, -1], KeyW: [1, 1], ArrowLeft: [2, -1], ArrowRight: [2, 1], ArrowDown: [3, -1], ArrowUp: [3, 1] };
  const stick = [0, 0, 0, 0], keys = new Set(), pads = $$('.stick', box), labels = $$('[data-axis]', box), tries = $$('.tries button', box), picks = $$('.pick button', box), layouts = $$('.layout', document);
  const d = { x: 0, z: 0, y: 1.2, yaw: 0, vx: 0, vz: 0, vy: 0, vr: 0, pitch: 0, roll: 0 }; let mode = 2, run = 0, last = 0, idle = 0, seen = false, act = null, held = 0;
  const ease = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-dt * r)), wake = () => { idle = 0; if (!run && seen) { last = performance.now(); run = requestAnimationFrame(tick); } };
  const paint = () => {
    const deg = v => (v * 180 / Math.PI).toFixed(1), h = d.y * 74;
    land.style.transform = `translate(${(-d.x * 74).toFixed(1)}px,${(d.z * 74).toFixed(1)}px)`; box.style.setProperty('--gx', (-d.x * 74).toFixed(1) + 'px'); box.style.setProperty('--gy', (d.z * 74).toFixed(1) + 'px');
    craft.style.transform = `translateZ(${h.toFixed(1)}px) rotateZ(${deg(d.yaw)}deg) rotateX(${deg(d.pitch)}deg) rotateY(${deg(d.roll)}deg)`;
    shade.style.transform = `rotateZ(${deg(d.yaw)}deg) scale(${(1 + d.y * .06).toFixed(3)})`; shade.style.opacity = (.62 - d.y * .13).toFixed(3); stem.style.height = h.toFixed(1) + 'px';
    out.textContent = `H ${d.y.toFixed(1)} m`; pads.forEach((p, i) => p.firstElementChild.style.transform = `translate(${(stick[i * 2] * 92).toFixed(1)}%,${(-stick[i * 2 + 1] * 92).toFixed(1)}%)`);
    labels.forEach(l => l.classList.toggle('on', Math.abs(stick[+l.dataset.axis]) > .25));
  };
  const demoInput = t => .9 * Math.sqrt(Math.sin(Math.PI * t / 1.5));
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; idle += dt; const a = AXES[mode], in_ = { thr: 0, yaw: 0, pit: 0, rol: 0 };
    if (!held) stick.fill(0);
    if (keys.size) for (const k of keys) { const [i, v] = CODES[k]; stick[i] = clamp(stick[i] + v, -1, 1); }
    if (act) { act.t += dt; const i = a.indexOf(act.fn); if (act.t < 1.5) stick[i] = demoInput(act.t); else if (act.t > 2.2) { act = null; box.classList.remove('acting'); } }
    a.forEach((fn, i) => in_[fn] = stick[i]); if (held || keys.size || act) idle = 0;
    d.vr = ease(d.vr, in_.yaw * 1.7, 7, dt); d.yaw += d.vr * dt; d.vy = ease(d.vy, in_.thr * 1.5, 5, dt); d.y = clamp(d.y + d.vy * dt, .45, 2.6);
    const s = Math.sin(d.yaw), c = Math.cos(d.yaw), f = d.vx * s + d.vz * c, r = d.vx * c - d.vz * s;   // lean first, gather speed because of the lean, level out to stop
    d.pitch = ease(d.pitch, clamp((in_.pit * 3.2 - f) * .3, -.42, .42), 7, dt); d.roll = ease(d.roll, clamp((in_.rol * 3.2 - r) * .3, -.42, .42), 7, dt);
    d.vx += (s * d.pitch + c * d.roll) * 9 * dt; d.vz += (c * d.pitch - s * d.roll) * 9 * dt; d.x += d.vx * dt; d.z += d.vz * dt;
    if (idle > .9) { d.x = ease(d.x, 0, 1.6, dt); d.z = ease(d.z, 0, 1.6, dt); d.y = ease(d.y, 1.2, 1.4, dt); const home = Math.round(d.yaw / (2 * Math.PI)) * 2 * Math.PI; d.yaw = ease(d.yaw, home, 1.6, dt); }
    paint(); run = seen && !document.hidden && idle < 6 ? requestAnimationFrame(tick) : 0;
  }
  const show = fn => {
    const i = AXES[mode].indexOf(fn);
    // Show the new input immediately, even when scrolling or waiting for the first animation frame.
    keys.clear(); stick.fill(0); act = { fn, t: .1 }; stick[i] = demoInput(act.t);
    box.classList.add('acting'); paint();
    say.textContent = `${DONE[fn]}. In Mode ${mode} that is the ${i < 2 ? 'left' : 'right'} stick, ${i % 2 ? 'up' : 'to the right'}.`;
    tries.forEach(b => b.setAttribute('aria-pressed', b.dataset.fn === fn)); wake();
  };
  const choose = m => {
    mode = m; box.dataset.mode = m; picks.forEach(b => b.setAttribute('aria-pressed', +b.dataset.mode === m)); layouts.forEach(l => l.classList.toggle('on', +l.dataset.mode === m));
    labels.forEach(l => { const name = NAMES[AXES[m][+l.dataset.axis]]; if (l.lastElementChild.textContent !== name) { l.lastElementChild.textContent = name; l.classList.remove('new'); void l.offsetWidth; l.classList.add('new'); } });
    pads.forEach((p, i) => p.setAttribute('aria-label', `${i ? 'Right' : 'Left'} stick in Mode ${m}. Up and down: ${NAMES[AXES[m][i * 2 + 1]].toLowerCase()}. Left and right: ${NAMES[AXES[m][i * 2]].toLowerCase()}. ${i ? 'Use the arrow keys.' : 'Use the W, A, S and D keys.'}`));
  };
  pads.forEach((el, i) => {
    let pointer = null; el.tabIndex = 0; el.setAttribute('role', 'application');
    const move = e => { const r = el.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .62), y = -(e.clientY - r.top - R) / (R * .62); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick[i * 2] = x; stick[i * 2 + 1] = y; wake(); };
    el.onpointerdown = e => {
      if (pointer !== null) return;
      el.setPointerCapture(e.pointerId); pointer = e.pointerId; held++;
      act = null; box.classList.remove('acting'); move(e);
    };
    el.onpointermove = e => { if (e.pointerId === pointer) move(e); };
    el.onpointerup = el.onpointercancel = el.onlostpointercapture = e => {
      if (e.pointerId !== pointer) return;
      pointer = null; held--; stick[i * 2] = stick[i * 2 + 1] = 0;
    };
    el.onkeydown = e => { if (CODES[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); act = null; box.classList.remove('acting'); keys.add(e.code); wake(); } }; el.onkeyup = e => keys.delete(e.code); el.onblur = () => keys.clear();
  });
  picks.forEach(b => b.onclick = () => { choose(+b.dataset.mode); show($('.tries [aria-pressed=true]', box)?.dataset.fn || 'thr'); }); tries.forEach(b => b.onclick = () => show(b.dataset.fn));
  box.classList.add('live'); choose(2); paint();
  // Focus can scroll a stick into view after its first keydown. Resume manual input as well as the demonstration.
  const resume = () => { if (seen && !document.hidden && (act || keys.size || held || idle < 6)) wake(); };
  new IntersectionObserver(l => { seen = l.at(-1).isIntersecting; resume(); }, { rootMargin: '40px' }).observe(box);
  document.addEventListener('visibilitychange', () => { if (document.hidden) keys.clear(); else resume(); });
}

/* ---------- what the browser sees: every gamepad or joystick, moving as you move it ---------- */
if ($('.pads')) {
  const box = $('.pads'), name = $('.found', box), knobs = $$('.knob', box), bars = $('.bars', box); let run = 0, shown = '';
  const list = () => [...(navigator.getGamepads?.() || [])].filter(Boolean);
  const look = () => {
    const g = list()[0]; run = g ? requestAnimationFrame(look) : 0; const id = g ? g.id : ''; box.classList.toggle('live', !!g);
    if (id !== shown) { shown = id; name.textContent = g ? `Seen: ${g.id.replace(/\s*\((?:STANDARD GAMEPAD|Vendor)[^)]*\)*/i, '') || 'a game controller'}. Move both sticks.` : 'The controller is gone. Plug it in again and press a button on it.'; bars.replaceChildren(...(g ? [...g.axes].map((_, i) => make('li', {}, make('span', { className: 'mono', textContent: `Axis ${i}` }), make('i'))) : [])); }
    if (!g) return knobs.forEach(k => k.removeAttribute('transform'));
    knobs.forEach((k, i) => k.setAttribute('transform', `translate(${clamp(g.axes[i * 2] || 0, -1, 1) * 26} ${clamp(g.axes[i * 2 + 1] || 0, -1, 1) * 26})`));
    [...bars.children].forEach((li, i) => li.lastChild.style.setProperty('--v', clamp(g.axes[i], -1, 1).toFixed(3)));
  };
  const wake = () => { if (!run) look(); };
  if (!navigator.getGamepads) name.textContent = 'This browser does not let a web page read controllers.';
  else { addEventListener('gamepadconnected', wake); if (list().length) wake(); }
}

/* ---------- can this browser run the simulator? The same test the simulator makes when it starts ---------- */
if ($('.able')) {
  const try_ = o => { try { const gl = document.createElement('canvas').getContext('webgl2', o); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return !!gl; } catch { return false; } };
  $('.able').textContent = !try_() ? 'This browser has no WebGL 2 at the moment, so the simulator will not start here. Turn on hardware acceleration in the browser settings, or try another browser.'
    : !try_({ failIfMajorPerformanceCaveat: true }) ? 'This browser can start the simulator, but it is drawing without the graphics chip, so it will be slow. Look for hardware acceleration in the browser settings.'
      : 'This browser is ready: WebGL 2 is on.';
}
