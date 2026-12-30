// The demos inside the flying guides. Each one is an extra: without this script the page still shows a finished picture and the figures in text.
// An element with data-demo="name" is handed to the function of that name. Nothing starts moving before it is seen or asked for.
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), calm = matchMedia('(prefers-reduced-motion: reduce)');
const thrifty = document.documentElement.classList.contains('save') || matchMedia('(prefers-reduced-data: reduce)').matches;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const put = (parent, tag, attrs, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; parent.append(e); return e; };
// Calls draw(seconds since the last frame) until it returns false or stop() is called. Rests while the tab is hidden.
const loop = draw => { let id, last = performance.now(); const go = now => { const dt = clamp((now - last) / 1000, 0, .05); last = now; if (draw(dt) !== false) id = requestAnimationFrame(go); }; id = requestAnimationFrame(go); return () => cancelAnimationFrame(id); };

for (const range of $$('.g-range input')) {
  const fill = () => {
    range.style.setProperty('--at', (range.value - range.min)/(range.max - range.min)*100 + '%');
    range.setAttribute('aria-valuetext', range.value + (range.step === '0.5' ? ' metres per second' : ' metres'));
  };
  range.addEventListener('input', fill); fill();
}
const demos = {
  /* Three drones reach the same line at full speed and let go. The distances were measured in the simulator, ten times a second. */
  stop(box) {
    const traces = JSON.parse(box.dataset.traces), lanes = $$('.g-lane', box), button = $('.g-btn', box); let halt;
    const place = (lane, x) => { $('picture', lane).style.left = `${(8 + x) / 42 * 100}%`; $('i', lane).style.width = `${Math.max(0, x) / 42 * 100}%`; };
    button.onclick = () => {
      halt?.(); let t = -8 / traces.C[0]; box.classList.add('g-go'); button.textContent = 'Replay braking';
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
    const progress = $('.g-ringmark circle', box), trail = $('.g-drift polyline', box), track = [];
    const wind = 7, dir = [Math.cos(.35), Math.sin(.35)], keys = new Set(), d = {}; let stick = [0, 0], held = null, halt, top = 0, pixelsPerMetre = 0;
    const show = () => { const m = pixelsPerMetre; craft.style.transform = `translate(${(d.x * m).toFixed(1)}px,${(d.y * m).toFixed(1)}px)`; knob.style.transform = `translate(${stick[0] * 46}px,${stick[1] * 46}px)`; };
    const tell = html => { if (say.innerHTML !== html) say.innerHTML = html; };
    const end = html => { halt?.(); halt = null; box.classList.remove('g-go'); start.textContent = 'Try again'; keys.clear(); if (held === null) stick = [0, 0]; tell(html); show(); };
    const timer = () => {
      inside.textContent = d.in.toFixed(1) + ' s'; best.textContent = top.toFixed(1) + ' s';
      progress.setAttribute('stroke-dashoffset', 10 - Math.min(10,d.in));
    };
    sats.onchange = () => { d.in=0; d.hold=null; timer(); };
    const step = dt => {
      const k = c => keys.has(c) ? 1 : 0; if (held === null) {
        const want = [k('ArrowRight') - k('ArrowLeft'), k('ArrowDown') - k('ArrowUp')], strength = Math.min(.75,1/Math.max(1,Math.hypot(...want)));
        stick = stick.map((v, i) => v + clamp(want[i] * strength - v, -dt * 4, dt * 4));
      }
      const gust = 1 + .12 * Math.sin(d.t * 1.7) + .06 * Math.sin(d.t * 4.1), wx = wind * gust * dir[0], wy = wind * gust * dir[1]; d.t += dt;
      const rx = d.vx - wx, ry = d.vy - wy, drag = .0131 * Math.hypot(rx, ry) + .03; let ax = stick[0] * 2.4, ay = stick[1] * 2.4;
      if (sats.checked) { // position hold: brake, remember the spot, lean against the wind
        const free = Math.hypot(...stick) > .06; if (free) d.hold = null; else d.hold ||= [d.x + d.vx * .5, d.y + d.vy * .5];
        const tx = free ? stick[0] * 4 : (d.hold[0] - d.x) * 1.3, ty = free ? stick[1] * 4 : (d.hold[1] - d.y) * 1.3; ax = clamp((tx - d.vx) * 2.6 + drag * rx, -5, 5); ay = clamp((ty - d.vy) * 2.6 + drag * ry, -5, 5);
      } else d.hold = null;
      const ease = 1 - Math.exp(-dt * 7); d.lx += (ax - d.lx) * ease; d.ly += (ay - d.ly) * ease;
      d.vx += (d.lx - drag * rx) * dt; d.vy += (d.ly - drag * ry) * dt; d.x += d.vx * dt; d.y += d.vy * dt;
      const off = Math.hypot(d.x, d.y), ok = off < 3; box.classList.toggle('g-in', ok); d.in = ok ? d.in + dt : 0; if (!sats.checked) top = Math.max(top, d.in);
      timer(); show();
      if (d.t >= d.next) {
        d.next = d.t + .06;
        track.push(d.x.toFixed(2) + ',' + d.y.toFixed(2));
        if (track.length > 120) track.shift();
        trail.setAttribute('points',track.join(' '));
      }
      if (off > 11) return end(`<b>You drifted off course after ${d.t.toFixed(0)} s.</b> Try a small correction before the drone picks up speed.`), false;
      if (sats.checked) tell(d.t < 60 ? '<b>Satellites on.</b> Release the stick to hold position. Untick the box to try without GPS.' : '<b>GPS is active.</b> Untick the box to try holding position by hand.');
      else if (d.in >= 10) return end('<b>You held position for ten seconds without GPS.</b> In lesson 11, aim for 15 seconds while controlling height too.'), false;
      else tell(ok ? '<b>Inside the ring.</b> Counter the wind with small movements up and left. Ease off as you slow down.' : '<b>Outside the ring.</b> Steer back towards the centre and ease off as you approach it.');
    };
    start.onclick = () => { halt?.(); track.length=0; trail.setAttribute('points','0,0'); Object.assign(d, { next: 0, x: 0, y: 0, vx: 0, vy: 0, lx: 0, ly: 0, t: 0, in: 0, hold: null }); stick = [0, 0]; box.classList.add('g-go'); start.textContent = 'Start again'; pad.focus({ preventScroll: true }); halt = loop(step); };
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
    pad.onkeydown = e => {
      if (e.code.startsWith('Arrow') && !e.altKey && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        if (!halt && !e.repeat) start.click();
        if (halt) keys.add(e.code);
      }
    }; pad.onkeyup = e => keys.delete(e.code); pad.onblur = () => keys.clear();
    Object.assign(d, { x: 0, y: 0 }); document.addEventListener('visibilitychange', () => { if (document.hidden && halt) end('The demo stopped. Select Try again to restart.'); });
    new IntersectionObserver(l => { if (!l.at(-1).isIntersecting && halt) end('Select Try again to restart.'); }).observe(box); // A six-metre ring sets the drawing scale. Rotate only the image, never the flight axes.
    new ResizeObserver(() => { pixelsPerMetre = ring.getBoundingClientRect().width / 6; show(); }).observe(sky);
  },

  /* Return to Home from the side. The route illustrates Straight Line RTH in the Mavic 3 manual. */
  home(box) {
    const svg = $('svg', box), [away, high, safe] = $$('input', box), outs = $$('output', box), say = $('.g-say', box), button = $('.g-btn', box), craft = $('image', svg)?.getAttribute('href');
    const THINGS = [{ x: 30, w: 12, h: 17, name: 'the trees' }, { x: 76, w: 9, h: 41, name: 'the church spire' }]; let halt, at = null;
    const plan = () => {
      const d = +away.value, h = +high.value, set = +safe.value, up = d > 50 ? Math.max(h, set) : Math.max(h, 2);
      const route = d < 5 ? [[d, h], [d, 0]] : [[d, h], ...(up > h ? [[d, up]] : []), [0, up], [0, 0]];
      const hit = d < 5 ? null : THINGS.filter(t => t.x <= d && t.h > up - 1).sort((a, b) => b.x - a.x)[0], tall = Math.max(0, ...THINGS.filter(t => t.x <= d).map(t => t.h));
      const words = d < 5 ? `<b>At ${d} m from home, the drone lands immediately.</b> Check the ground below it.`
        : `<b>From ${d} m away, the drone ${up > h ? `climbs to ${up} m and heads home.` : `heads home at ${up} m without climbing.`}</b> ` + (hit ? `The drone hits ${hit.name} (${hit.h} m high). ${d > 50 ? 'Try a higher return height in the demo.' : 'The return height does not apply this close to home. Check the route and clearance.'}` : tall ? `It clears the highest obstacle by ${Math.round(up - tall)} m.` : 'The diagram shows a clear route.');
      return { d, h, set, up, route, hit, words: words.replace(/(\d) m\b/g, '$1\u00a0m') };
    };
    // A resize or a changed slider redraws the profile. Playback only moves the aircraft.
    let plane, project;
    const movePlane = ([x, y]) => plane?.setAttribute('transform', project(x, y));
    const draw = () => {
      const p = plan(), W = svg.clientWidth, H = svg.clientHeight;
      if (!W || !H) return;
      const top = Math.max(80, p.set + 15, p.h + 15), X = m => 28 + m * (W - 56) / 125, Y = m => H - 30 - m * (H - 42) / top;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.replaceChildren();
      const path = (d, cls, fill) => put(svg, 'path', { d, ...(cls && { class: cls }), ...(fill && { fill }) });
      const label = (x, y, text, anchor = 'middle') => put(svg, 'text', { x, y, 'text-anchor': anchor }, text);
      const outline = pairs => 'M' + pairs.map(([a,b]) => `${X(a).toFixed(1)} ${Y(b).toFixed(1)}`).join('L');
      // Faint ridgelines in the distance and dark, measured obstacles on the route.
      path(outline([[-30,20],[-5,25],[3,21],[9,26],[23,17],[40,27],[44,24],[52,29],[66,21],[88,29],[106,17],[114,19],[126,14],[155,25],[155,0],[-30,0]])+'Z', '', '#dee9f3');
      path(outline([[-30,19],[-8,20],[18,12],[24,15],[35,11],[56,15],[87,9],[98,14],[105,11],[118,14],[146,9],[155,0],[-30,0]])+'Z', '', '#cbdceb');
      for (const m of [25,50,75,100,125]) {
        path(`M${X(m)} ${Y(0)}v6`, 'g-ground');
        if (m % 50 === 0) label(X(m), H-8, m + ' m');
      }
      const tree = (x,h) => path(outline([[x,h],[x+2.2,h*.5],[x+1.3,h*.5],[x+2.8,1.4],[x+.48,1.4],[x+.48,0],[x-.48,0],[x-.48,1.4],[x-2.8,1.4],[x-1.3,h*.5],[x-2.2,h*.5]])+'Z','g-thing');
      tree(26.6,14); tree(33.4,15); tree(30,17);
      path(outline([[72.8,0],[72.8,26],[76,41],[79.2,26],[79.2,12],[92,12],[92,0]])+'Z','g-thing');
      path(outline([[72.2,26],[76,41],[79.8,26]])+'Z','','#263e5b');
      path(outline([[79.2,12],[79.2,15],[90,15],[92.7,12]])+'Z','','#3f5872');
      for (const x of [82,86,90]) path(outline([[x-.65,4],[x-.65,8],[x,9],[x+.65,8],[x+.65,4]])+'Z','','#afc8dd');
      put(svg, 'circle', { cx:X(76), cy:Y(22), r: Math.min(5, X(1.65)-X(0)), fill:'#d7e5f1' });
      if (W > 460) { label(X(30),Y(17)-10,'17 m'); label(X(76),Y(41)-12,'41 m'); }
      path(`M0 ${Y(0)}H${W}`, 'g-ground');
      path(`M${X(-3)} ${Y(0)}H${X(3)}`, 'g-homepad');
      label(X(0), H-8, 'Home');
      path(`M0 ${Y(p.set)}H${W}`, 'g-level');
      // The rule's label stays out of the way of the aircraft and short approach legs.
      label(W-10,20,`Return height ${p.set} m`,'end');
      const shown = p.hit ? p.route.slice(0,p.up > p.h ? 2 : 1).concat([[Math.min(p.d,p.hit.x+1),p.up]]) : p.route;
      path(outline(shown), 'g-route');
      if (p.hit) {
        const [a,b]=shown.at(-1);
        path(`M${X(a)-7} ${Y(b)-7}l14 14m0-14l-14 14`, 'g-hit');
      } else if (p.d>20) {
        const x=X(p.d/2),y=Y(p.up);
        path(`M${x-7} ${y}l10 -6v12Z`, '', '#b74b00');
      }
      const w = clamp(W * .13, 56, 96);
      project = (x,y) => `translate(${X(x)} ${Y(y)}) scale(-1 1)`;
      if (craft) plane = put(svg,'image',{href:craft,width:w,height:w*380/900,x:-w/2,y:-w*380/900*.62});
      movePlane(at || [p.d,p.h]);
      outs[0].textContent=p.d+' m'; outs[1].textContent=p.h+' m'; outs[2].textContent=p.set+' m';
      if (say.innerHTML!==p.words) say.innerHTML=p.words;
      svg.setAttribute('aria-label',say.textContent);
      return shown;
    };
    const reset = () => { halt?.(); halt=null; at=null; button.textContent='Send it home'; draw(); };
    for (const i of [away, high, safe]) i.oninput = reset;
    button.onclick = () => {
      if (halt) return reset();
      at=null;
      const shown=draw();
      if (!shown) return;
      let leg=0, gone=0;
      button.textContent='Reset flight';
      halt=loop(dt => {
        const [a,b]=[shown[leg],shown[leg+1]], length=Math.hypot(b[0]-a[0],b[1]-a[1]), last=leg===shown.length-2 && !b[1];
        gone+=dt*(last ? 22 : a[0]===b[0] ? 24 : 34)*(calm.matches ? 1e4 : 1);
        const u=Math.min(1,gone/(length || 1));
        at=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u]; movePlane(at);
        if (u===1) {
          leg++; gone=0;
          if (leg>shown.length-2) { halt=null; button.textContent='Fly again'; return false; }
        }
      });
    };
    new ResizeObserver(draw).observe(svg);
  },

  /* Real time. Radius is scaled to fit the drawing. Angle is distance travelled divided by orbit radius. */
  orbit(box) {
    const [far,fast]=$$('input',box), outs=$$('output',box), [turn,lap]=$$('.g-sum dd',box);
    const group=$('.g-orbiting',box), button=$('button',box);
    let angle=0, rate=0, halt;
    const paint = () => group.setAttribute('transform',`rotate(${-angle*180/Math.PI})`);
    const sum = () => {
      const r=+far.value, v=+fast.value, pixels=47+Math.sqrt(r/60)*62;
      rate=v/r;
      outs[0].textContent=r+' m'; outs[1].textContent=v.toFixed(1)+' m/s';
      turn.textContent=(rate*180/Math.PI).toFixed(1)+'° a second';
      const s=Math.round(2*Math.PI/rate);
      lap.textContent=s<100 ? s+' seconds' : `${Math.floor(s/60)} min ${String(s%60).padStart(2,'0')} s`;
      $('.g-track',box).setAttribute('r',pixels);
      $('.g-orbiter',box).setAttribute('transform',`translate(0 ${pixels})`);
      $('.g-spoke',box).setAttribute('d',`M0 ${pixels}V0`);
      $('.g-field',box).setAttribute('d',`M0 ${pixels}L${-pixels*.38} 0H${pixels*.38}Z`);
    };
    const pause = () => { halt?.(); halt=null; button.textContent=angle ? 'Continue orbit' : 'Fly the orbit'; };
    button.onclick = () => {
      if (halt) return pause();
      button.textContent='Pause orbit';
      halt=loop(dt => {
        angle+=rate*dt;
        if (angle>=2*Math.PI) { angle=0; paint(); pause(); return false; }
        paint();
      });
    };
    far.oninput=fast.oninput=sum; sum();
    new IntersectionObserver(entries=>{ if (!entries.at(-1).isIntersecting && halt) pause(); }).observe(box);
  },
};

for (const box of $$('[data-demo]')) demos[box.dataset.demo]?.(box);

/* Drawings that move by themselves can all be stopped with one button, and stand still for people who asked for less motion. */
{
  const art = $$('svg').filter(s => s.querySelector('animate,animateMotion,animateTransform') && !s.closest('.g-move')), lamps = $('.g-lamps'), hosts = $$('.g-allpause'); let still = calm.matches;
  const set = on => { still = on; for (const s of art) on ? s.pauseAnimations() : s.unpauseAnimations(); lamps?.classList.toggle('g-still', on); for (const h of hosts) h.firstChild.textContent = `${on ? 'Play' : 'Pause'} ${h.dataset.what === 'lamps' ? 'light patterns' : 'diagrams'}`; };
  for (const h of hosts) h.append(el('button', { type: 'button', className: 'more', onclick: () => set(!still) })); if (art.length || lamps) set(still);
}

/* The exported six-second loops start 0.6 seconds into the 6.6-second recorded flight. */
{
  const moves = $$('.g-move[data-clip]'), auto = !thrifty && !calm.matches && matchMedia('(min-width:900px)').matches, films = [];
  const ICON = { play: 'M7 4v16l13-8z', pause: 'M8 5v14M16 5v14' };
  for (const m of moves) {
    const host = $('.g-clip', m), map = $('.g-map', m), name = m.dataset.name;
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), word = el('span');
    const button = el('button', {type:'button'}, icon, word);
    const scrub = el('input', {type:'range',min:0,max:6,step:1/30,value:0}), time = el('span', { className:'g-time' });
    const controls = el('div', {className:'g-transport'},button,scrub,time);
    scrub.setAttribute('aria-label',`Seek through ${name}`); time.setAttribute('aria-hidden','true');
    icon.setAttribute('viewBox','0 0 24 24'); icon.setAttribute('aria-hidden','true');
    const line = put(icon,'path',{fill:'none',stroke:'currentColor','stroke-width':2.6,'stroke-linecap':'round','stroke-linejoin':'round'});
    let v, tick=null, wanted=auto, seen=false, seek=null;
    map.pauseAnimations(); map.setCurrentTime(+m.dataset.still);
    const label = () => {
      word.textContent = wanted ? 'Pause' : 'Play';
      button.setAttribute('aria-label', `${wanted ? 'Pause' : 'Play'} ${name} clip`);
      line.setAttribute('d',wanted ? ICON.pause : ICON.play);
    };
    const clock = t => {
      const length=Number(scrub.max);
      scrub.value=t; scrub.style.setProperty('--at',100*t/length+'%');
      const seconds=t.toFixed(1);
      if (time.dataset.seconds!==seconds) {
        time.dataset.seconds=seconds;
        time.textContent=seconds+' / '+length.toFixed(1)+' s';
        scrub.setAttribute('aria-valuetext',seconds+' seconds');
      }
    };
    const sync = t => { map.setCurrentTime((t+.6)%6.6); clock(t); };
    const follow = () => {
      tick=null;
      if (v.paused || !seen || !wanted) return;
      sync(v.currentTime); tick=v.requestVideoFrameCallback ? v.requestVideoFrameCallback(follow) : requestAnimationFrame(follow);
    };
    // Python's local preview server returns a whole file without byte ranges.
    // Use a local blob only when a seek is requested on such a connection.
    let localSource=false;
    const seekFrame = async () => {
      if (seek===null || !v.readyState) return;
      if (!localSource && (!v.seekable.length || !v.seekable.end(0))) {
        localSource=true;
        try {
          const response=await fetch(m.dataset.clip);
          if (!response.ok) throw Error();
          v.src=URL.createObjectURL(await response.blob());
          if (wanted) judge();
        } catch {
          scrub.disabled=true;
          scrub.title='This browser cannot seek in this clip.';
          sync(v.currentTime);
        }
      } else v.currentTime=seek;
    };
    const load = () => {
      if (v) return;
      v=el('video',{muted:true,playsInline:true,loop:true,preload:'metadata',tabIndex:-1,src:m.dataset.clip});
      v.setAttribute('aria-hidden','true');
      v.onloadedmetadata=()=>{ if (Number.isFinite(v.duration)) scrub.max=v.duration; seekFrame(); };
      v.onseeked=()=>{ v.classList.add('g-on'); if (v.paused) sync(v.currentTime); };
      v.onplaying=()=>{ v.classList.add('g-on'); if (tick===null) follow(); };
      v.onerror=()=>{ controls.hidden=true; v.classList.remove('g-on'); map.setCurrentTime(+m.dataset.still); };
      $('picture',host).after(v);
    };
    const judge = () => {
      if (wanted && seen && !document.hidden) {
        load();
        v.play().catch(e=>{ if (e.name!=='AbortError') { wanted=false; label(); } });
      } else if (v) {
        v.pause();
        if (tick!==null) {
          if (v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(tick); else cancelAnimationFrame(tick);
          tick=null;
        }
      }
    };
    button.onclick=()=>{ wanted=!wanted; seek=null; label(); judge(); };
    scrub.oninput=()=>{
      wanted=false; label(); load(); judge(); seek=+scrub.value;
      seekFrame();
      sync(seek);
    };
    host.after(controls); label(); clock(0); films.push(judge);
    new IntersectionObserver(l=>{ seen=l.at(-1).isIntersecting; judge(); },{threshold:.35}).observe(host);
  }
  document.addEventListener('visibilitychange',()=>films.forEach(j=>j()));
}
