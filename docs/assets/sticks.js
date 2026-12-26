// Two sticks flying the simulator's own drone model. home.js loads this on activation; the picture in the
// page stays until the first frame is ready, and for good if anything here fails.
//
//   start(stage, deck, calm)   stage: the element with data-three and data-model. deck: holds .stick[data-pad=L|R] and .moves li[data-m]
//   deck.dataset.mode          stick mode 1, 2 (default) or 3, so a guide can switch it while it runs
//   poster(stage, w, h)        the first frame as a PNG address, for game/site-shots/shoot_sticks.py
import { afterCanvasResize } from './canvas-resize.js';

const AXES = { 1: ['yaw', 'pit', 'rol', 'thr'], 2: ['yaw', 'thr', 'rol', 'pit'], 3: ['rol', 'pit', 'yaw', 'thr'] }; // left x, left y, right x, right y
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
    craft.position.set(0, y, 0); craft.rotation.set(-d.pitch, -d.yaw, -d.roll, 'YXZ');
    pad.position.x = -d.x * UNIT; pad.position.z = d.z * UNIT; dots.material.uniforms.at.value.set(d.x * UNIT, -d.z * UNIT);
    sun.position.set(-.16, y + 2.6, .1); sun.target.position.set(0, y, 0); sun.shadow.radius = 3 + 22 * y;
    for (const r of spin) r.g.rotation.y += r.dir * dt * 9; // slow turn of a smeared blade: fast rotors look still to a camera
    gl.render(scene, cam);
    copyAfterResize?.();
  };
  return { T, gl, canvas, d, fit, place, get dirty() { return dirty; }, set dirty(v) { dirty = v; } };
}

export async function poster(stage, w, h) {
  const s = await build(stage, true); s.fit(w, h, 1); await new Promise(r => setTimeout(r, 1500)); s.place(0); return s.canvas.toDataURL('image/png');
}

export async function start(stage, deck, calm) {
  const s = await build(stage), { d } = s, pads = {}, keys = new Set(), stick = { L: [0, 0], R: [0, 0] }, lines = [...deck.querySelectorAll('.moves li')];
  const size = () => s.fit(stage.clientWidth, s.canvas.clientHeight || stage.clientHeight, Math.min(1.5, devicePixelRatio || 1));
  s.canvas.setAttribute('aria-hidden', 'true'); stage.append(s.canvas); size(); s.place(0); stage.classList.add('live'); deck.classList.add('live');
  new ResizeObserver(() => { size(); if (!run) s.place(0); }).observe(stage);

  let run = 0, seen = false, last = 0, idle = 0, script = 0, shown = false;
  // Nobody touching it: the four moves, one after another, once.
  const show = [[1.1], [1.3, 'thr', .8], [.8], [1.2, 'thr', -.7], [.9], [1.6, 'yaw', .7], [.9], [1.4, 'pit', .8], [1.2], [1.3, 'pit', -.8], [1.2], [1.2, 'rol', .8], [1.1], [1.2, 'rol', -.8], [1.4]];
  const wake = () => { idle = 0; if (!run && seen) { last = performance.now(); run = requestAnimationFrame(tick); } };
  for (const el of deck.querySelectorAll('.stick')) {
    const id = el.dataset.pad, knob = el.querySelector('i'), p = pads[id] = { el, knob, held: false };
    const move = e => { const r = el.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .62), y = -(e.clientY - r.top - R) / (R * .62); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick[id] = [x, y]; shown = true; wake(); };
    el.tabIndex = 0; el.setAttribute('role', 'application'); el.setAttribute('aria-label', el.dataset.label);
    el.onpointerdown = e => { el.setPointerCapture(e.pointerId); p.held = true; move(e); }; el.onpointermove = e => p.held && move(e);
    el.onpointerup = el.onpointercancel = () => { p.held = false; stick[id] = [0, 0]; };
    el.onkeydown = e => { if (/^(Key[WASD]|Arrow)/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); keys.add(e.code); shown = true; wake(); } };
    el.onkeyup = e => keys.delete(e.code); el.onblur = () => keys.clear();
  }
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; idle += dt; const k = c => keys.has(c) ? 1 : 0;
    if (keys.size) { stick.L = [k('KeyD') - k('KeyA'), k('KeyW') - k('KeyS')]; stick.R = [k('ArrowRight') - k('ArrowLeft'), k('ArrowUp') - k('ArrowDown')]; idle = 0; }
    else for (const id of ['L', 'R']) if (!pads[id].held) stick[id] = [0, 0]; else idle = 0;
    const axes = AXES[deck.dataset.mode] || AXES[2], in_ = { [axes[0]]: stick.L[0], [axes[1]]: stick.L[1], [axes[2]]: stick.R[0], [axes[3]]: stick.R[1] };
    if (!shown && !calm.matches) {
      let t = script += dt; const part = show.find(m => t < m[0] || (t -= m[0], false));
      if (!part) { shown = true; idle = 0; } else if (part[1]) { in_[part[1]] = part[2] * Math.sin(Math.PI * Math.min(1, t / part[0])) ** .6; const at = axes.indexOf(part[1]); stick[at < 2 ? 'L' : 'R'][at % 2] = in_[part[1]]; }
      idle = 0;
    }
    // The same idea as the simulator: lean first, gather speed because of the lean, level out to stop.
    const { yaw = 0, thr = 0, rol = 0, pit = 0 } = in_, ease = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r));
    d.vr = ease(d.vr, yaw * 1.7, 7); d.yaw += d.vr * dt; d.vy = ease(d.vy, thr * 1.5, 5); d.y = clamp(d.y + d.vy * dt, .5, 1.95);
    const sy = Math.sin(d.yaw), cy = Math.cos(d.yaw), f = d.vx * sy + d.vz * cy, r = d.vx * cy - d.vz * sy;
    d.pitch = ease(d.pitch, clamp((pit * 6 - f) * .16, -.42, .42), 7); d.roll = ease(d.roll, clamp((rol * 6 - r) * .16, -.42, .42), 7);
    const af = d.pitch * 11, ar = d.roll * 11; d.vx += (sy * af + cy * ar) * dt; d.vz += (cy * af - sy * ar) * dt; d.x += d.vx * dt; d.z += d.vz * dt;
    if (idle > 1.4) d.y = ease(d.y, HOVER / UNIT, .8);
    const far = Math.hypot(d.x, d.z); if (idle > 1.6 && far > .01) { d.x = ease(d.x, 0, .9); d.z = ease(d.z, 0, .9); } // drifts home, so the pad is back in view
    for (const li of lines) li.classList.toggle('on', Math.abs({ yaw, thr, rol, pit }[li.dataset.m]) > .2);
    for (const id of ['L', 'R']) pads[id].knob.style.transform = `translate(${stick[id][0] * 92}%,${-stick[id][1] * 92}%)`;
    s.place(dt);
    run = seen && !document.hidden && idle < 20 ? requestAnimationFrame(tick) : 0; // rests off screen and after 20 seconds of nothing
  }
  new IntersectionObserver(l => { seen = l.at(-1).isIntersecting; if (seen && !calm.matches) wake(); }, { rootMargin: '40px' }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !calm.matches) wake(); }); stage.addEventListener('pointerenter', wake);
}
