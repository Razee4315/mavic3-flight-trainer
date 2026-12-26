// Interactive Mode 2 lesson. Loading this module does not create a WebGL context.
// poster(stage, w, h) still renders the first frame for the static diagram.
import { afterCanvasResize } from './canvas-resize.js';

const VIEW = { dist: 1.55, el: 13, fov: 32, aim: -.105 }, HOVER = .36, UNIT = .28; // metres, degrees; UNIT turns the flight sums below into metres
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Byte planes, octahedral normals and delta-coded triangle indices, as in src/parts/models.js.
async function unpack(THREE, file, mats, other) {
  const raw = await file, n = new DataView(raw.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), [PB, NB, UB] = h.b; let o = 4 + n;
  const ints = (count, k) => { const N = count * k, out = new Uint16Array(N); for (let c = 0; c < k; c++) for (let i = 0, a = 0; i < count; i++) { const s = o + c * count + i, v = raw[s] | raw[N + s] << 8; out[i * k + c] = a = a + (v >>> 1 ^ -(v & 1)) & 65535; } o += N * 2; return out; };
  const parts = h.meshes.map(m => m.p.map(p => {
    const g = new THREE.BufferGeometry(), q = ints(p.v, 3), e = ints(p.v, 2), P = new Float32Array(p.v * 3), N = new Float32Array(p.v * 3), ps = p.e / (2 ** PB - 1), ns = 2 / (2 ** NB - 1);
    for (let i = 0; i < p.v; i++) {
      for (let c = 0; c < 3; c++) P[i * 3 + c] = p.lo[c] + q[i * 3 + c] * ps;
      let x = e[i * 2] * ns - 1, y = e[i * 2 + 1] * ns - 1; const w = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-w, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = Math.hypot(x, y, w);
      N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = w / l;
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    if (p.ul) { const u = ints(p.v, 2), U = new Float32Array(p.v * 2), us = p.ue / (2 ** UB - 1); for (let i = 0; i < p.v * 2; i++) U[i] = p.ul[i & 1] + u[i] * us; g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); }
    const I = new (p.v > 65535 ? Uint32Array : Uint16Array)(p.i); for (let i = 0, hi = 0; i < p.i; i++) { const v = I[i] = hi - (raw[o + i] | raw[o + p.i + i] << 8 | raw[o + 2 * p.i + i] << 16); if (v === hi) hi++; } o += p.i * 3;
    g.setIndex(new THREE.BufferAttribute(I, 1)); return { g, mat: h.mats[p.m] };
  }));
  const nodes = h.nodes.map(d => {
    const group = new THREE.Group(); group.name = d.name || ''; group.userData = d.extras || {};
    if (d.translation) group.position.fromArray(d.translation); if (d.rotation) group.quaternion.fromArray(d.rotation); if (d.scale) group.scale.fromArray(d.scale);
    if (d.mesh != null) for (const { g, mat } of parts[d.mesh]) { const m = new THREE.Mesh(g, mats[mat] || other?.(mat) || Object.values(mats)[0]); m.name = mat; m.castShadow = m.receiveShadow = true; group.add(m); }
    return group;
  });
  const root = new THREE.Group(), kids = new Set(h.nodes.flatMap(d => d.children || [])); h.nodes.forEach((d, i) => { (d.children || []).forEach(k => nodes[i].add(nodes[k])); if (!kids.has(i)) root.add(nodes[i]); });
  return root;
}

export async function loadAircraft(T, stage) {
  const loader = new T.TextureLoader(), maps = JSON.parse(stage.dataset.maps), mats = {};
  const file = fetch(stage.dataset.model).then(res => {
    if (!res.ok) throw new Error('Model request failed');
    return new Response(res.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  }).then(buf => new Uint8Array(buf));
  const textures = await Promise.all(Object.entries(maps).map(async ([key, path]) => {
    const tex = await loader.loadAsync(path);
    tex.flipY = false; tex.anisotropy = 4; if (key.endsWith('_color')) tex.colorSpace = T.SRGBColorSpace;
    return [key, tex];
  }));
  const atlas = Object.fromEntries(textures);
  for (const sheet of ['drone_a', 'drone_b']) {
    const map = atlas[sheet + '_color'], orm = atlas[sheet + '_orm'];
    if (!map || !orm) throw new Error('Missing aircraft textures');
    mats[sheet] = new T.MeshStandardMaterial({map, aoMap: orm, metalnessMap: orm, roughnessMap: orm, roughness: 1, metalness: 1});
  }
  const lens = new T.MeshStandardMaterial({color: 0x102026, metalness: .48, roughness: .07, transparent: true, opacity: .5, depthWrite:false});
  const black = new T.MeshStandardMaterial({color: 0x0c1115, roughness: .12});
  const off = new T.MeshStandardMaterial({color: 0x3b403b, roughness: .3});
  const root = await unpack(T, file, mats, k => /coat|window/.test(k) ? lens : /led/.test(k) ? off : black);
  // Mirror the whole assembly, as in the simulator. The exported nodes
  // already carry a 0.001 scale that converts millimetres to metres.
  const craft = new T.Group(), left = new T.Group();
  left.scale.x = -1;
  craft.add(left);
  for (const o of root.children.slice()) {
    if (/_L1|^brand|^(blade|hub)_/.test(o.name)) continue;
    craft.add(o);
    if (/^(arm|led)_(FR|RR)/.test(o.name)) left.add(o.clone());
  }
  return {craft, root};
}
async function build(stage, size) {
  const T = await import(stage.dataset.three), {craft, root} = await loadAircraft(T, stage);
  const canvas = document.createElement('canvas'), gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'default', preserveDrawingBuffer: !!size });
  const copyAfterResize = afterCanvasResize(canvas);
  gl.toneMapping = T.AgXToneMapping; gl.toneMappingExposure = 1.02; gl.shadowMap.enabled = true; gl.shadowMap.type = T.VSMShadowMap; gl.setClearColor(0, 0);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(VIEW.fov, 2, .05, 40);

  // The same softboxes as the studio pictures, seen in the paint.
  const studio = new T.Scene(); studio.background = new T.Color(0x8d9296);
  for (const [w, h, x, y, z, k] of [[14, 8, 0, 9, 0, 5], [5, 9, -9, 3, -3, 7], [3, 9, 9, 2, 2, 3.2], [12, 2, 0, 2, 9, 1.6]]) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide, toneMapped: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); }
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(studio, .03).texture; pm.dispose();
  const sun = new T.DirectionalLight(0xffffff, 1.5), box = sun.shadow.camera; sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.blurSamples = 20; sun.shadow.bias = -.0005;
  box.left = box.bottom = -.55; box.right = box.top = .55; box.near = .5; box.far = 5; scene.add(sun, sun.target);

  let dirty = true;
  const smear = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec2 p; void main(){ p = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 p; void main(){ float r = length(p), a = atan(p.y,p.x), lobe = pow(.5+.5*cos(2.*a),3.); float edge = smoothstep(1.,.985,r)*smoothstep(.08,.16,r);
      vec3 c = mix(vec3(.075,.08,.088), vec3(.86,.34,.08), smoothstep(.915,.93,r)*.85); gl_FragColor = vec4(c, edge*(.05+.42*lobe*(1.-.45*r))); #include <colorspace_fragment>
    }`.replace(' #include', '\n#include') });
  // The right arm shells are mirrored. The clockwise and anticlockwise rotors are distinct meshes.
  const spin = [
    [-.16278, .0012, -.07478, -.12359, -.01559, -1], [.16278, .0012, -.07478, .12359, -.01559, 1],
    [-.1298, -.0055, .16772, -.14775, -.02762, 1], [.1298, -.0055, .16772, .14775, -.02762, -1]
  ].map(([x,y,z,ax,az,dir]) => {
    const mount = new T.Group(), g = new T.Group(), k = dir > 0 ? 'FR' : 'RR';
    mount.position.set(x,y,z); mount.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), new T.Vector3(ax,Math.sqrt(1-ax*ax-az*az),az));
    const blades = root.getObjectByName('blade_' + k).clone();
    blades.traverse(m => { if (m.isMesh) m.material = Object.assign(m.material.clone(), { transparent:true, opacity:.16, depthWrite:false, side:T.DoubleSide }); });
    const disc = new T.Mesh(new T.PlaneGeometry(.244,.244).rotateX(-Math.PI / 2),smear); disc.position.y = .004;
    g.add(root.getObjectByName('hub_' + k).clone(), blades, disc); mount.add(g); craft.add(mount); return {g,dir};
  });
  scene.add(craft);

  // Ground: a landing pad, and faint dots that show how the drone moves over it.
  const art = document.createElement('canvas'), c = art.getContext('2d'); art.width = art.height = 1024; c.translate(512, 512);
  const ring = (r, w, col) => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc(0, 0, 500, 0, 7); c.fill(); ring(494, 14, '#22272a'); ring(400, 14, '#f3f5f6'); c.fillStyle = '#f3f5f6'; for (const x of [-190, 126]) c.fillRect(x, -190, 64, 380); c.fillRect(-140, -32, 280, 64);
  const face = new T.CanvasTexture(art); face.colorSpace = T.SRGBColorSpace; face.anisotropy = 8;
  const pad = new T.Mesh(new T.CircleGeometry(.30, 96).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: face, toneMapped: false })); pad.position.y = .0006; pad.renderOrder = 1; scene.add(pad);
  const shade = new T.Mesh(new T.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: 0x14191c, opacity: .5 })); shade.position.y = .0014; shade.receiveShadow = true; shade.renderOrder = 2; scene.add(shade);
  const dots = new T.Mesh(new T.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { at: { value: new T.Vector2() } }, vertexShader: 'varying vec3 w; void main(){ vec4 q = modelMatrix*vec4(position,1.); w = q.xyz; gl_Position = projectionMatrix*viewMatrix*q; }',
    fragmentShader: `uniform vec2 at; varying vec3 w; void main(){ vec2 q = (w.xz+at)/.22, f = fract(q)-.5; float d = length(f*vec2(.22)), px = fwidth(w.x)+.0004; float a = 1.-smoothstep(.0058-px*.5,.0058+px,d); a *= (1.-smoothstep(.8,3.,length(w.xz)))*(1.-smoothstep(.42,.72,abs(w.x)))*step(.315,length(w.xz+at)); gl_FragColor = vec4(.38,.42,.45,a*.75); }` }));
  scene.add(dots);

  const d = { x: 0, z: 0, y: HOVER / UNIT, yaw: 0, vx: 0, vz: 0, vy: 0, vr: 0, pitch: 0, roll: 0 };
  const fit = (w, h, ratio) => { gl.setPixelRatio(ratio); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = true; };
  const place = dt => {
    const e = VIEW.el * Math.PI / 180, y = d.y * UNIT;
    cam.position.set(0, HOVER + VIEW.aim + Math.sin(e) * VIEW.dist, Math.cos(e) * VIEW.dist); cam.lookAt(0, HOVER + VIEW.aim, 0);
    // Let the drone travel a little within the frame before the camera follows.
    const x = .14 * Math.tanh(d.x * .8), z = -.22 * Math.tanh(d.z * .8);
    craft.position.set(x, y, z); craft.rotation.set(-d.pitch, -d.yaw, -d.roll, 'YXZ');
    pad.position.x = x - d.x * UNIT; pad.position.z = z + d.z * UNIT; dots.material.uniforms.at.value.set(-pad.position.x, -pad.position.z);
    sun.position.set(x - .16, y + 2.6, z + .1); sun.target.position.set(x, y, z); sun.shadow.radius = 3 + 22 * y;
    for (const r of spin) r.g.rotation.y += r.dir * dt * 9; // slow turn of a smeared blade: fast rotors look still to a camera
    gl.render(scene, cam);
    copyAfterResize?.();
  };
  return { T, gl, canvas, d, fit, place, get dirty() { return dirty; }, set dirty(v) { dirty = v; } };
}

export async function poster(stage, w, h) {
  const s = await build(stage, true); s.fit(w, h, 1); await new Promise(r => setTimeout(r, 1500)); s.place(0); return s.canvas.toDataURL('image/png');
}

// In Mode 2 the two sticks share the same gestures, but have different effects.
// Each array gives an axis's positive key, negative key and live action labels.
const axes = {
  thr: ['KeyW', 'KeyS', 'Climbing', 'Descending'],
  yaw: ['KeyD', 'KeyA', 'Turning right', 'Turning left'],
  pit: ['ArrowUp', 'ArrowDown', 'Flying forward', 'Flying back'],
  rol: ['ArrowRight', 'ArrowLeft', 'Sliding right', 'Sliding left']
};
const names = Object.keys(axes);
function fly(d, { yaw, thr, rol, pit }, dt) {
  // Lean first, gather speed because of the lean, level out to stop.
  const ease = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r));
  d.vr = ease(d.vr, yaw * 1.7, 7); d.yaw += d.vr * dt; d.vy = ease(d.vy, thr * .9, 5); d.y = clamp(d.y + d.vy * dt, .63, 1.67);
  const sy = Math.sin(d.yaw), cy = Math.cos(d.yaw), f = d.vx * sy + d.vz * cy, r = d.vx * cy - d.vz * sy;
  d.pitch = ease(d.pitch, clamp((pit * 4 - f) * .16, -.42, .42), 7); d.roll = ease(d.roll, clamp((rol * 4 - r) * .16, -.42, .42), 7);
  const af = d.pitch * 11, ar = d.roll * 11; d.vx += (sy * af + cy * ar) * dt; d.vz += (cy * af - sy * ar) * dt; d.x += d.vx * dt; d.z += d.vz * dt;
}

export function start(stage, deck, calm) {
  const box = stage.closest('.sticks'), demo = box.querySelector('.stick-demo');
  const go = box.querySelector('.try-btn'), reset = box.querySelector('.reset-demo'), reply = box.querySelector('.reply');
  const picks = [...box.querySelectorAll('[data-m]')], cues = [...box.querySelectorAll('[data-cue]')];
  const pads = [...deck.querySelectorAll('.stick')].map((pad, i) => ({
    pad, knob: pad.querySelector('i'), bearings: [...pad.querySelectorAll('.bearing')],
    y: names[2 * i], x: names[2 * i + 1], pointer: null
  }));
  const keys = new Set(), finger = { thr: 0, yaw: 0, pit: 0, rol: 0 };
  let scene, initial, loading, run, last, rest = 0, seen = false;
  let chosen = 'thr', example = null, matched = false, action = '';

  function say(text = '', good = false) {
    for (const cue of cues) cue.hidden = !!text || cue.dataset.cue !== chosen;
    reply.hidden = !text;
    if (text !== reply.textContent) reply.textContent = text;
    reply.classList.toggle('good', good);
  }
  function paint(input) {
    const free = example === null && names.some(m => Math.abs(input[m]) > .05);
    for (const { pad, knob, bearings, x, y } of pads) {
      const h = input[x], v = input[y], guided = !free && (x === chosen || y === chosen);
      pad.classList.toggle('target', guided);
      pad.classList.toggle('active', Math.hypot(h, v) > .05);
      knob.style.transform = 'translate(' + (h * 92) + '%, ' + (-v * 92) + '%)';
      bearings.forEach((b, i) => {
        b.classList.toggle('aim', guided && chosen === [y, x][i]);
        b.classList.toggle('held', [v, h, -v, -h][i] > .22);
      });
    }
  }
  function controls() {
    const input = { ...finger };
    for (const m of names) {
      const [plus, minus] = axes[m];
      if (keys.has(plus) || keys.has(minus)) input[m] = Number(keys.has(plus)) - Number(keys.has(minus));
    }
    return input;
  }
  function stop() {
    example = null; action = ''; matched = false; keys.clear();
    for (const p of pads) { p.pointer = null; finger[p.x] = finger[p.y] = 0; }
    paint(finger); say();
  }
  function home() {
    stop();
    if (scene) { Object.assign(scene.d, initial); scene.place(0); }
  }
  function feedback(input) {
    const active = names.filter(m => Math.abs(input[m]) > .2);
    const next = active.slice(0, 2).map(m => axes[m][input[m] > 0 ? 2 : 3]).join(' + ');
    if (next === action) return;
    if (next) {
      matched = active.length === 1 && input[chosen] > .2;
      say(active.length === 1 ? next + '. Let go to hover.' : next, matched);
    } else if (matched) {
      say({ thr: 'Nice climb. Drag down to descend.', yaw: 'Right turn. Try turning left.', pit: 'Forward. Drag down to fly back.', rol: 'Nice slide. Try sliding left.' }[chosen], true);
    } else say();
    action = next;
  }
  function tick(now) {
    run = 0;
    const dt = clamp((now - last) / 1000, 0, .05); last = now;
    const input = controls();
    if (example !== null) {
      example += dt;
      if (example > 1.95) {
        home();
        say('Your turn. ' + box.querySelector('[data-cue="' + chosen + '"]').firstChild.textContent + '.');
      } else {
        // A single positive gesture. Keep the other three axes at zero.
        input[chosen] = .78 * Math.sin(Math.PI * Math.min(1, example / 1.16)) ** .6;
      }
    } else feedback(input);
    rest = example !== null || names.some(m => input[m]) ? 0 : rest + dt;
    fly(scene.d, input, dt); paint(input); scene.place(dt);
    if (seen && !document.hidden && rest < 3) run = requestAnimationFrame(tick);
  }
  function wake() {
    rest = 0;
    if (!run && scene && seen && !document.hidden) { last = performance.now(); run = requestAnimationFrame(tick); }
  }
  async function launch() {
    if (scene) return wake();
    if (loading) return;
    loading = true; say('Loading the drone…');
    try {
      const s = await build(stage);
      const size = () => { s.fit(stage.clientWidth, stage.clientHeight, Math.min(1.5, devicePixelRatio || 1)); s.place(0); };
      s.canvas.setAttribute('aria-hidden', 'true'); stage.append(s.canvas); size();
      new ResizeObserver(size).observe(stage);
      scene = s; initial = { ...s.d }; stage.classList.add('live'); say(); wake();
    } catch {
      stop(); box.classList.remove('ready'); box.querySelector('h2').textContent = 'How the sticks work';
      for (const el of [go, reset, box.querySelector('.flight-picks')]) el.hidden = true;
      for (const { pad } of pads) { pad.removeAttribute('tabindex'); pad.removeAttribute('role'); }
      say('The 3D view is unavailable. See the controls below.');
    }
  }
  function show(m) {
    chosen = m;
    for (const pick of picks) pick.setAttribute('aria-pressed', String(pick.dataset.m === m));
    home(); example = 0;
    const r = demo.getBoundingClientRect();
    const heading = box.querySelector('h2').getBoundingClientRect();
    if (r.top < 64 || r.bottom > innerHeight || (heading.top < 64 && heading.bottom > 64)) demo.scrollIntoView({ block: 'start', behavior: calm.matches ? 'instant' : 'smooth' });
    launch();
  }
  function command() {
    if (example !== null) {
      example = null;
      if (scene) Object.assign(scene.d, initial);
    }
    paint(controls()); launch();
  }
  for (const p of pads) {
    const { pad, x, y } = p;
    const move = e => {
      if (p.pointer !== e.pointerId) return;
      const r = pad.getBoundingClientRect(), radius = r.width / 2;
      const h = e.clientX - r.left - radius, v = r.top + radius - e.clientY;
      const len = Math.max(radius * .62, Math.hypot(h, v));
      finger[x] = h / len; finger[y] = v / len; command();
    };
    pad.tabIndex = 0; pad.setAttribute('role', 'application');
    pad.setAttribute('aria-label', pad.dataset.label + (y === 'thr' ? ' Use W, A, S and D.' : ' Use the arrow keys.'));
    pad.onpointerdown = e => {
      if (!box.classList.contains('ready') || p.pointer !== null || e.button !== 0) return;
      pad.setPointerCapture(e.pointerId); p.pointer = e.pointerId; move(e);
    };
    pad.onpointermove = move;
    pad.onlostpointercapture = pad.onpointerup = pad.onpointercancel = e => {
      if (p.pointer !== e.pointerId) return;
      p.pointer = null; finger[x] = finger[y] = 0; paint(controls());
    };
  }
  // On first arrival the page may still have focus. A letter key starts
  // practice only when the complete control deck is in view. Arrow keys
  // continue to scroll the page until the visitor engages the demo.
  document.addEventListener('keydown', e => {
    if (!seen || !box.classList.contains('ready') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!demo.contains(e.target) && e.target !== go && e.target !== reset) {
      if (e.target !== document.body || !/^Key[WASD]$/.test(e.code)) return;
      const r = deck.getBoundingClientRect();
      if (r.top < 62 || r.bottom > innerHeight) return;
      pads[0].pad.focus({ preventScroll: true });
    }
    if (e.key === 'Escape') return home();
    if (!names.some(m => axes[m].slice(0, 2).includes(e.code))) return;
    e.preventDefault();
    if (!e.repeat) { keys.add(e.code); command(); }
  });
  box.addEventListener('keyup', e => { if (keys.delete(e.code)) paint(controls()); });
  box.addEventListener('focusout', () => keys.clear());
  window.addEventListener('blur', stop);
  new IntersectionObserver(entries => {
    seen = entries.at(-1).isIntersecting;
    if (!seen) stop(); else if (example !== null) wake();
  }).observe(deck);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  for (const pick of picks) pick.onclick = () => show(pick.dataset.m);
  go.onclick = () => show(chosen); reset.onclick = home;
  for (const el of [go, reset, box.querySelector('.flight-picks'), box.querySelector('.stick-tip')]) el.hidden = false;
  box.querySelector('h2').textContent = 'Try the controls';
  box.classList.add('ready'); paint(finger);
}
