/* =====================================================================
   DRONE: a DJI Mavic 3 modelled in Blender from DJI's own three-view drawing and photographs, high-resolution geometry
   baked down to a light version. Unofficial, so the maker's marks are left off.
   Origin = body centre, forward = -Z, metres. Numbers below come from the model's anchor files.
   ===================================================================== */
const CONTACT = .0628; // body centre to ground when resting on the feet
const ARMS = { // rotor centre and shaft, spin seen from above (1 = counter-clockwise), fold hinge, lamp
  FL: { at: [-.16278, .0012, -.07478], axis: [-0.12359, 0.99221, -0.01559], spin: -1, hinge: [-.03221, .00406, -.03205], turn: [-0.17041, 0.98284, -0.0706], fold: 107.3, lamp: [-.16659, -.03787, -.07975], face: [-0.6945, -0.5263, -0.4905] },
  FR: { at: [.16278, .0012, -.07478], axis: [0.12359, 0.99221, -0.01559], spin: 1, hinge: [.03221, .00406, -.03205], turn: [-0.17041, -0.98284, 0.0706], fold: 107.3, lamp: [.16659, -.03787, -.07975], face: [0.6945, -0.5263, -0.4905] },
  RL: { at: [-.1298, -.0055, .16772], axis: [-0.14775, 0.98864, -0.02762], spin: 1, hinge: [-.03302, -.01703, .07924], turn: [0.91839, 0.0376, 0.39389], fold: 172.6, lamp: [-.13378, -.04035, .17705], face: [-0.7243, -0.1546, 0.6719] },
  RR: { at: [.1298, -.0055, .16772], axis: [0.14775, 0.98864, -0.02762], spin: -1, hinge: [.03302, -.01703, .07924], turn: [0.91839, -0.0376, -0.39389], fold: 172.6, lamp: [.13378, -.04035, .17705], face: [0.7243, -0.1546, 0.6719] }
};
const MOTORS = Object.values(ARMS).map(a => [...a.at, a.spin]); // front left, front right, rear left, rear right
const drone = new THREE.Group(); scene.add(drone);
const gimbal = new THREE.Group(); scene.add(gimbal);         // camera head: pitches and holds the horizon
const gimbalYoke = new THREE.Group(); scene.add(gimbalYoke); // the fork around it, moves with the airframe
const GIMBAL_PIVOT = new V3(0, -.0172, -.0824);
const DR = { arms: [], fold: 0, props: [], blades: [], bladeMats: [], discs: [], front: [], rear: [], frontGlow: [], rearGlow: [], batLeds: [], bottom: null, auxPool: null, downwash: null, near: [], far: [] };
{
  const [ca, oa, cb, ob] = await FILES.droneSheets;
  // The shell's moulded grain: finer than the baked sheets can hold, so it is added close up, on plastic only.
  const grain = canvasTex(256, 256, (g, w, h) => {
    const r = mulberry32(77), im = g.createImageData(w, h), v = new Float32Array(w * h);
    for (let k = 0; k < 2600; k++) { const x = r() * w, y = r() * h, s = 1.6 + r() * 2.2, a = .35 + r() * .65; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const q = ((y + j | 0) + h) % h * w + ((x + i | 0) + w) % w; v[q] = Math.max(v[q], a * Math.exp(-(i * i + j * j) / (s * s))); } }
    for (let i = 0; i < w * h; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v[i] * 255; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
  }, { srgb: false, repeat: [34, 34] });
  const skin = (colour, orm, depth) => {
    const m = bakedMaterial(colour, orm, { bumpMap: grain, bumpScale: depth, aoMapIntensity: .95 }), sharper = m.onBeforeCompile;
    m.onBeforeCompile = sh => { sharper(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = perturbNormalArb(-vViewPosition, normal, dHdxy_fwd() * smoothstep(.36, .52, roughnessFactor) * (1. - metalnessFactor) * (1. - smoothstep(.5, 3., vViewPosition.z)), faceDirection);')
      // Its own body and the ground it hovers over block most of what would shine up from the meadow.
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n float below = 1. - smoothstep(-.75, .15, inverseTransformDirection(normal, viewMatrix).y); reflectedLight.indirectDiffuse *= 1. - .55 * below; reflectedLight.indirectSpecular *= 1. - .65 * below;'); };
    m.customProgramCacheKey = () => 'grained'; return m;
  };
  const shell = skin(ca, oa, .34), parts = skin(cb, ob, .30), head = skin(cb, ob, .10), blade = parts.clone(); blade.onBeforeCompile = parts.onBeforeCompile; blade.customProgramCacheKey = parts.customProgramCacheKey;
  blade.transparent = true; blade.side = THREE.DoubleSide; DR.bladeMats.push(blade);
  // Lift the airframe slightly after dark: you should never lose sight of your own aircraft.
  for (const m of [shell, parts, head, blade]) { m.emissive.setHex(0x9fb2cc); m.emissiveMap = null; DAY.listeners.push(p => { m.emissiveIntensity = p.night * .016; }); }
  // Glass only adds what it reflects, tinted by its coating. What lies behind it stays visible.
  const glass = (tint, k = 1) => new THREE.MeshStandardMaterial({ color: tint, metalness: 1, roughness: .045, transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1.1 });
  const clear = glass(0x181a1c), coat = { green: glass(0x1c5a40), violet: glass(0x3a2c66), amber: glass(0x5c4320) }, mirrorBlue = new THREE.MeshStandardMaterial({ color: 0x1d6fae, metalness: .85, roughness: .1 });
  const smoked = new THREE.MeshStandardMaterial({ color: 0x5a5148, metalness: .1, roughness: .08, transparent: true, opacity: .42, depthWrite: false }), white = new THREE.MeshStandardMaterial({ color: 0xc9ccce, roughness: .55 }), dark = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: .3 });
  const black = new THREE.MeshPhysicalMaterial({ color: 0x050607, roughness: .05, clearcoat: 1, clearcoatRoughness: .02 });
  const lens = name => /^ir/.test(name) ? mirrorBlue : /green|lens_coat|iris/.test(name) ? coat.green : /violet/.test(name) ? coat.violet : /amber/.test(name) ? coat.amber : /eye_glass|up_glass|sensor_glass|black_gloss|lens_dark/.test(name) ? black : clear;
  const model = await loadModel(FILES.drone, { drone_a: shell, drone_b: parts }, name => /led|die|cell|lamp|bat/.test(name) ? dark : /print|white|letter/.test(name) ? white : lens(name));
  const all = [...model.root.children], kin = p => all.filter(o => o.name === p || o.name.startsWith(p + '_') && /^\d+$/.test(o.name.slice(p.length + 1)));
  /* Every part comes twice: detailed, and light for the distance, the race ghost and small screens. */
  const place = (parent, name, set = o => o) => { const near = model.node(name), far = model.node(name + '_L1'), put = (o, list) => { if (!o) return; const c = set(o.clone()); parent.add(c); list.push(c); if (list === DR.far) c.visible = false; }; put(near, DR.near); put(far, DR.far); };

  for (const n of ['body', 'gimbal_mount']) place(drone, n);
  kin('body_glass').forEach(o => drone.add(o));
  const at = (g, p) => { const q = new THREE.Group(); q.position.copy(p).negate(); g.add(q); return q; };
  { const eye = at(gimbal, GIMBAL_PIVOT), fork = at(gimbalYoke, GIMBAL_PIVOT), fine = o => { o.traverse(q => { if (q.isMesh) q.material = head; }); return o; }; place(eye, 'camera', fine); kin('camera_glass').forEach(o => eye.add(o));
    // Keep the fine print attached to the moving lens, not the stationary fork.
    kin('camera_print').forEach(o => {
      o.traverse(q => { if (q.isMesh) { q.material = white; q.castShadow = false; } });
      eye.add(o); DR.near.push(o);
    });
    place(fork, 'yoke', fine); }

  /* Motion-blurred rotor, from photographs of one hovering: dense at the hub, almost clear outside, a faint warm rim. */
  const discTex = canvasTex(512, 512, (g, w) => {
    const c = w / 2, R = w / 2, film = g.createRadialGradient(c, c, 0, c, c, R); g.clearRect(0, 0, w, w);
    for (const [r, a] of [[0, .40], [32, .34], [45, .25], [59, .19], [85, .125], [111, .08]]) film.addColorStop(r / 122, `rgba(40,42,46,${a})`);
    film.addColorStop(114 / 122, 'rgba(150,110,84,.075)'); film.addColorStop(120 / 122, 'rgba(170,118,84,.05)'); film.addColorStop(1, 'rgba(232,150,92,0)');
    g.fillStyle = film; g.fillRect(0, 0, w, w);
    for (let k = 0; k < 2; k++) for (let j = 0; j < 26; j++) { const u = j / 26, a0 = k * Math.PI + u * 1.25; g.fillStyle = `rgba(20,22,25,${.13 * (1 - u) ** 1.6})`; g.beginPath(); g.moveTo(c, c); g.arc(c, c, R * .9, a0, a0 + .065); g.closePath(); g.fill(); }
  });
  DAY.listeners.push(p => DR.discs.forEach(m => m.material.color.setScalar(.35 + .65 * p.water)));

  Object.entries(ARMS).forEach(([key, A], i) => {
    const left = key[1] === 'L', twin = key[0] + 'R', colour = i < 2 ? 0xff2214 : 0x22ff55;
    // Each arm turns about its real hinge, so the aircraft folds like the real one. Left arms are the right ones mirrored.
    const arm = new THREE.Group(), hinge = new V3(...A.hinge); arm.position.copy(hinge); drone.add(arm);
    const inner = at(arm, hinge), side = new THREE.Group(); side.scale.x = left ? -1 : 1; inner.add(side); place(side, 'arm_' + twin);
    if (key === 'FL') kin('letters').forEach(o => inner.add(o));
    const cells = new THREE.MeshStandardMaterial({ color: 0x565047, roughness: .45, emissive: colour, emissiveIntensity: 0 }); let lamp = null;
    kin('led_' + twin).forEach(o => { const c = o.clone(); c.traverse(q => { if (!q.isMesh) return; const pane = /glass/.test(q.name); q.material = pane ? smoked : cells; q.castShadow = false; if (!pane) lamp = q; }); side.add(c); });
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSpriteTex, color: i < 2 ? 0xff2a18 : 0x22ff55, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.set(...A.lamp).addScaledVector(new V3(...A.face), .004); glow.scale.set(.08, .08, 1); inner.add(glow);
    (i < 2 ? DR.front : DR.rear).push(lamp); (i < 2 ? DR.frontGlow : DR.rearGlow).push(glow);
    // The shaft leans outward by 7 to 8.5 degrees. The rotor turns inside that lean.
    const mount = new THREE.Group(), prop = new THREE.Group(), blades = new THREE.Group(), smear = new THREE.Group(), kind = A.spin > 0 ? 'FR' : 'RR'; // the two handed propellers
    mount.position.set(...A.at); mount.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(...A.axis)); inner.add(mount); mount.add(prop); prop.add(blades, smear);
    place(prop, 'hub_' + kind); place(blades, 'blade_' + kind, o => { o.traverse(q => { if (q.isMesh) q.material = blade; }); return o; });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(.122, 64), new THREE.MeshBasicMaterial({ map: discTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.x = -Math.PI / 2; disc.position.y = .004; smear.add(disc);
    const reach = hinge.clone().sub(mount.position).applyQuaternion(mount.quaternion.clone().invert()); // from the shaft toward the hinge
    DR.arms.push({ g: arm, inner, fold: new THREE.Quaternion().setFromAxisAngle(new V3(...A.turn).normalize(), A.fold * DEG), along: Math.atan2(-reach.z, reach.x) });
    DR.props.push({ g: prop, dir: A.spin, ang: rnd() * 6, sweep: 0 }); DR.blades.push(blades); DR.discs.push(disc);
  });

  const lamps = (name, colour, k) => kin(name).map(o => { const c = o; let mesh = null; c.traverse(q => { if (q.isMesh) { q.material = new THREE.MeshStandardMaterial({ color: 0x24282a, roughness: .35, emissive: colour, emissiveIntensity: k }); q.castShadow = false; mesh = q; } }); drone.add(c); return mesh; });
  DR.batLeds = lamps('bat_led', 0x9dffb8, 0);
  { const pair = lamps('lamp', 0x000000, 3.5), one = new THREE.MeshStandardMaterial({ color: 0xe9e4d2, roughness: .3, emissive: 0x000000, emissiveIntensity: 3.5 }); pair.forEach(q => q.material = one); DR.bottom = pair[0]; }
  // the pool of light it throws on the ground
  DR.auxPool = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), new THREE.MeshBasicMaterial({ map: glowSpriteTex, color: 0x8f9470, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  DR.auxPool.rotation.x = -Math.PI / 2; scene.add(DR.auxPool);
  /* Which version is drawn. Swapped by distance, with a margin so it never flickers at the boundary. */
  DR.detail = near => { if (DR.isNear === near) return; DR.isNear = near; DR.near.forEach(o => o.visible = near); DR.far.forEach(o => o.visible = !near); };
  DR.detail(true);
  // ground-effect rotor downwash mist / concentric water-spray ring
  const washTex = canvasTex(256, 256, (g, w, h) => {
    const cx = w / 2, cy = h / 2, R = w / 2;
    g.clearRect(0, 0, w, h);
    const gr = g.createRadialGradient(cx, cy, R * 0.16, cx, cy, R);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.22)');
    gr.addColorStop(0.62, 'rgba(255,255,255,0.48)');
    gr.addColorStop(0.84, 'rgba(255,255,255,0.18)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // wispy swirling dust/spray arcs
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 6; g.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI * 0.2 + rnd() * 0.2, rr = R * (0.42 + rnd() * 0.36);
      g.beginPath(); g.arc(cx, cy, rr, a, a + 0.75); g.stroke();
    }
  });
  DR.downwash = new THREE.Mesh(new THREE.CircleGeometry(1.1, 36), new THREE.MeshBasicMaterial({ map: washTex, color: 0xd8d2c2, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -8 }));
  DR.downwash.rotation.x = -Math.PI / 2; DR.downwash.renderOrder = 2; scene.add(DR.downwash);
}
// cheap blob shadow so altitude is readable even outside the shadow-map area
const blobShadow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -10, map: canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) }));
blobShadow.rotation.x = -Math.PI / 2; scene.add(blobShadow);

