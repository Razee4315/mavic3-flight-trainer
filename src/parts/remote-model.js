/* ---------- the remote controller ---------- */
const rcScene = new THREE.Scene();
rcScene.environment = ENV.studio();
const rcCam = new THREE.PerspectiveCamera(25.5, 1.4, 10, 4000);
rcScene.add(new THREE.HemisphereLight(0xeff5ff, 0x43434a, 0.58));
{ // studio key + cool rims + soft pilot fill calibrated for the light cool-grey RC-N1 shell
  const k = new THREE.DirectionalLight(0xfff6eb, 1.35); k.position.set(-175, 330, 240); rcScene.add(k);
  const r = new THREE.DirectionalLight(0xb8d7ff, .60); r.position.set(180, 120, -320); rcScene.add(r);
  const r2 = new THREE.DirectionalLight(0xd4e6ff, .27); r2.position.set(-220, 80, -210); rcScene.add(r2);
  const f = new THREE.DirectionalLight(0xffffff, .10); f.position.set(0, 90, 380); rcScene.add(f);
}
const RC = {
  root: new THREE.Group(),
  well: { L: new V3(-45.7, 0, -25.1), R: new V3(45.7, 0, -25.1) },
  pivot: {}, ghost: {}, movement: {}, hl: {}, hits: [], press: {}, anchors: {},
  travel: 27 * DEG,
  knobX: { C: -2.2, N: 0, S: 2.2 }, // the real switch moves this little
  bat: 92,
  pwr: { on: true, checkT: 0, lastTap: -9, holding: false, holdT: 0, fired: false, anim: null, animT: 0 },
  rthRing: null,
  hoverId: null
};
rcScene.add(RC.root);
// The hour also falls on the remote in your hands: its lamps take the colour, the whole picture the brightness.
RC.exposure = 1;
{
  const lamps = rcScene.children.filter(o => o.isLight).map(o => [o, o.color.clone()]);
  DAY.listeners.push(p => { const k = RC.exposure = Math.max(...p.desk); for (const [o, c] of lamps) o.color.setRGB(c.r * p.desk[0] / k, c.g * p.desk[1] / k, c.b * p.desk[2] / k); });
}
const RC_ASPECT = 2.22; // phone screen, about 20:9
// The drone camera's live picture, in linear light like every other view. resize() gives it its real size.
let feed = PIPE.target(2, 2, { depth: true });
/* The RC-N1, modelled in Blender from measurements of the real one and baked onto two sheets. Millimetres, face up at y 8. */
{
  const TOP = 8; RC.top = TOP;
  const [ca, oa, cb, ob] = await FILES.remoteSheets, face = bakedMaterial(ca, oa, { aoMapIntensity: .9 }), back = bakedMaterial(cb, ob, { aoMapIntensity: .9 });
  const model = await loadModel(FILES.remote, { remote_a: face, remote_b: back }), part = name => model.node(name);
  const body = new THREE.Group(); body.position.y = TOP; RC.root.add(body);
  for (const n of ['face', 'back', 'cable', 'phone']) body.add(part(n));
  const add = (g, m, x = 0, y = 0, z = 0, parent = RC.root) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  const hit = (act, g, x, y, z) => { const o = add(g, unseen, x, y, z); o.userData.act = act; RC.hits.push(o); return o; };
  // Highlighting tints a part, so each part that can be highlighted owns its material.
  const own = (id, o) => { o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); (RC.hl[id] ||= []).push(m.material); } }); return o; };
  // Moving parts hang from a group at their real pivot. Their geometry is stored in place, so it moves back by the same amount.
  const pivoted = (o, x, y, z, parent = RC.root) => { const g = new THREE.Group(); g.position.set(x, y, z); o.position.set(-x, TOP - y, -z); g.add(o); parent.add(g); return g; };

  for (const s of ['L', 'R']) {
    const c = RC.well[s], pv = RC.pivot[s] = pivoted(own('well' + s, part('stick_' + s)), c.x, TOP - 8.8, c.z);
    // A short arc follows actual input around the socket, separate from the suggested stick position.
    const arc = add(new THREE.RingGeometry(14.6, 16.1, 22, 1, -.51, 1.02), new THREE.MeshBasicMaterial({ color: 0x62efd4, toneMapped: false, depthTest: false, transparent: true }), c.x, TOP + 3.2, c.z);
    arc.rotation.order = 'YXZ'; arc.rotation.x = -Math.PI / 2; arc.visible = false; RC.movement[s] = arc;
    const ghost = RC.ghost[s] = new THREE.Group(); ghost.position.copy(pv.position); RC.root.add(ghost); ghost.visible = false;
    for (const [r, h, y, o] of [[5.4, 7.5, 27.5, .45], [1.6, 16, 16, .35]]) add(new THREE.CylinderGeometry(r, r, h, 28), new THREE.MeshBasicMaterial({ color: 0xf5a524, transparent: true, opacity: o, depthWrite: false }), 0, y, 0, ghost);
    hit('well' + s, new THREE.CircleGeometry(16, 24), c.x, TOP + 16, c.z).rotation.x = -Math.PI / 2;
    RC.anchors['well' + s] = c.clone().setY(TOP);
  }

  for (const [id, node, act, x, y, z, r] of [['rcRth', 'btn_rth', 'rth', -26.05, 0, 3.4, 8.5], ['rcPower', 'btn_power', 'power', 26.05, 0, 3.4, 8.5], ['rcFn', 'btn_fn', 'fn', -67.1, -3, -33.5, 6.4], ['rcPV', 'btn_pv', 'pv', 67.1, -3, -33.5, 6.4]]) {
    const cap = new THREE.Group(); cap.add(own(id, part(node))); body.add(cap);
    hit(act, new THREE.CylinderGeometry(r, r, 20, 20), x, TOP + 8, z); RC.press[id] = { cap, t: 0 }; RC.anchors[id] = new V3(x, TOP + y, z);
  }
  // Return to Home lights a ring around its own button. The real remote beeps instead, which is easy to miss here.
  RC.rthRing = add(new THREE.TorusGeometry(6.7, .34, 8, 48), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xf5a524, emissiveIntensity: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), -26.05, TOP + .3, 3.4); RC.rthRing.rotation.x = Math.PI / 2;

  RC.knob = new THREE.Group(); RC.knob.add(own('rcMode', part('knob'))); RC.knob.position.y = TOP; RC.root.add(RC.knob);
  for (const [m, x] of [['C', -6.3], ['N', 0], ['S', 6.3]]) hit('mode' + m, new THREE.BoxGeometry(6.3, 10, 19), x, TOP + 5, 1); // the printed words are clickable too
  RC.anchors.rcMode = new V3(0, TOP, 3.3);

  // The four charge lamps are flush lenses, lit green.
  RC.leds = [-9, -3, 3, 9].map(x => { const o = add(new THREE.CircleGeometry(1.32, 24), new THREE.MeshStandardMaterial({ color: 0x22323e, roughness: .2, emissive: 0x48fe80, emissiveIntensity: 0 }), x, TOP + .26, 25.4); o.rotation.x = -Math.PI / 2; return o; });

  /* The dial and the shutter button sit on the far edge, under the phone, as on the real one. When a lesson points at them
     they shine through, so you learn where your finger goes without seeing it. */
  const through = (id, o, parent) => o.traverse(m => { if (!m.isMesh) return; const x = new THREE.Mesh(m.geometry, new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: .6, transparent: true, opacity: .82, depthTest: false })); x.position.copy(o.position); x.visible = false; x.name = 'through'; parent.add(x); RC.hl[id].push(x.material); (RC.through[id] ||= []).push(x); });
  RC.through = {};
  const tilt = new THREE.Group(); tilt.position.set(-51.9, TOP - 30.4, -32.665); tilt.rotation.z = -2.9 * DEG; RC.root.add(tilt);
  { const wheel = own('rcDial', part('dial')), g = new THREE.Group(), flat = new THREE.Group(); flat.rotation.z = 2.9 * DEG; wheel.position.set(51.9, 30.4, 32.665); flat.add(wheel); g.add(flat); tilt.add(g); RC.dial = g; through('rcDial', wheel, flat); }
  { const cap = new THREE.Group(), button = own('rcShutter', part('btn_shutter')); cap.add(button); body.add(cap); RC.press.rcShutter = { cap, t: 0, axis: 'z' }; through('rcShutter', button, cap); }
  hit('dial', new THREE.BoxGeometry(22, 10, 10), -52, TOP, -46.5); hit('shutter', new THREE.BoxGeometry(22, 10, 10), 52, TOP, -46.5);
  RC.anchors.rcDial = new V3(-52, TOP - 4, -47); RC.anchors.rcShutter = new V3(52, TOP - 4, -47);

  // The phone's picture: camera view, the flight app on top, then a pane that only adds what the glass reflects.
  const phone = RC.phone = new THREE.Group(), rounded = (a, b, r) => { const q = new THREE.Shape(); q.absarc(a - r, b - r, r, 0, Math.PI / 2); q.absarc(r - a, b - r, r, Math.PI / 2, Math.PI); q.absarc(r - a, r - b, r, Math.PI, 1.5 * Math.PI); q.absarc(a - r, r - b, r, 1.5 * Math.PI, 2 * Math.PI); return q; };
  phone.position.set(0, TOP - .1, -88); phone.rotation.x = -Math.PI / 2; RC.root.add(phone); RC.anchors.phone = phone.position.clone();
  const W = 157.8, H = W / RC_ASPECT, display = new THREE.ShapeGeometry(rounded(W / 2, H / 2, 6.6), 12), uv = display.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / W + .5, uv.getY(i) / H + .5);
  RC.screen = add(display, new THREE.MeshBasicMaterial({ map: feed.texture }), 0, 0, 0, phone);
  RC.uiCanvas = document.createElement('canvas'); RC.uiCanvas.width = 1024; RC.uiCanvas.height = 461;
  RC.uiTex = new THREE.CanvasTexture(RC.uiCanvas); RC.uiTex.colorSpace = THREE.SRGBColorSpace; RC.uiTex.anisotropy = MAX_ANISO;
  add(display, new THREE.MeshBasicMaterial({ map: RC.uiTex, transparent: true, toneMapped: false }), 0, 0, .05, phone);
  add(display, new THREE.MeshStandardMaterial({ color: 0, roughness: .06, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: .55 }), 0, 0, .1, phone);
  RC.root.traverse(o => { if (o.isMesh) { o.renderOrder = o.name === 'through' ? 3 : 1; o.castShadow = o.receiveShadow = false; } });
}
