const LAMPS = [];
/* ---------- street lights ---------- */
{
  const poleM = new THREE.MeshStandardMaterial({ color: 0x40464c, roughness: 0.5, metalness: 0.6 });
  const lampM = new THREE.MeshStandardMaterial({ color: 0xe9eef0, emissive: 0xffdca8, emissiveIntensity: .1 });
  DAY.listeners.push(p => { lampM.emissiveIntensity = .1 + p.lamps * 3; });
  for (let x = -280; x <= 280; x += 40) {
    const z = roadZ(x)-5.55, b = terrainH(x, z);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 8, 8), poleM); p.position.set(x, b + 4, z); p.castShadow = true; scene.add(p);
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.6), poleM); a.position.set(x, b + 7.9, z + 0.75); scene.add(a);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.6), lampM); LAMPS.push([x, b + 7.7, z + 1.4, b]); l.position.set(x, b + 7.82, z + 1.4); scene.add(l);
    addCyl(x, z, 0.25, b - 1, b + 8.1, 'a street light');
  }
}

/* ---------- after-dark lighting: street lamps, pitch markers and pad lights in one draw ---------- */
const glowUniforms = { uTime: skyUniforms.uTime, uLamp: { value: 0 }, uPx: { value: 400 } };
function glowPoints(parent, pos, tint, data) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); geo.setAttribute('data', new THREE.Float32BufferAttribute(data, 3));
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: glowUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 tint, data; uniform float uTime, uLamp, uPx; varying vec3 vC;
      void main(){
        float run = pow(max(0., 1. - abs(fract(uTime*.34 - data.y*.8)*7. - 1.)), 2.);
        float k = data.z < .5 ? uLamp : uLamp*(.56 + 1.35*run); // nothing glows by day
        vec4 mv = modelViewMatrix * vec4(position,1.); vC = tint*k;
        gl_Position = k < .01 ? vec4(2.,2.,2.,1.) : projectionMatrix * mv;
        gl_PointSize = clamp(data.x*(.45+.55*uLamp)*uPx*projectionMatrix[1][1]/-mv.z, 1.6, 120.);
      }`,
    fragmentShader: `varying vec3 vC; void main(){ float r = max(0., 1. - 2.*length(gl_PointCoord-.5)); gl_FragColor = vec4(vC*(pow(r,3.2)*.34 + pow(r,14.)*3.2), 1.); }`
  }));
  points.frustumCulled = false; points.renderOrder = 3; parent.add(points);
}
function glowLights(parent, list) { const pos = [], tint = [], data = []; for (const [x, y, z, c, size, phase, kind] of list) { pos.push(x, y, z); tint.push(...c); data.push(size, phase, kind); } glowPoints(parent, pos, tint, data); }
{
  const pos = [], tint = [], data = [];
  const glow = (x, y, z, c, size, phase, kind) => { pos.push(x, y, z); tint.push(...c); data.push(size, phase, kind); };
  for (const [x, y, z] of LAMPS) glow(x, y, z, [1, .74, .42], 3.4, 0, 0);
  for (const [x, y, z] of KIT.lamps) glow(x, y, z, [1, .68, .36], 1.2, 0, 0); // lanterns beside the doors
  // Flush markers follow the painted boundary; a pulse runs from the pilot toward the far line.
  const pucks = [], hw = FIELD.w / 2 - 3, z0 = FIELD.cz + FIELD.d / 2 - 3, z1 = FIELD.cz - FIELD.d / 2 + 3;
  for (let z = z0; z >= z1 - .1; z -= 6.625) for (const s of [-1, 1]) pucks.push([s * hw, z, (z0 - z) / 110]);
  for (let x = -hw + 6.6; x < hw - 3; x += 6.6) pucks.push([x, z1, 1 - Math.abs(x) / 300]);
  for (const [x, z, ph] of pucks) glow(x, terrainH(x, z) + .10, z, [1, .80, .50], .95, ph, 1);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; glow(Math.cos(a) * .66, terrainH(0, 0) + .068, Math.sin(a) * .66, [1, .46, .13], .13, i / 8, 1); }
  const puck = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .10, .07, 10), new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: .6 }), pucks.length);
  const m = new THREE.Matrix4(); pucks.forEach(([x, z], i) => puck.setMatrixAt(i, m.makeTranslation(x, terrainH(x, z) + .035, z))); scene.add(puck);
  glowPoints(scene, pos, tint, data);
  // Pools of lamp light on the asphalt.
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowSpriteTex, color: 0xffbf7a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), LAMPS.length);
  LAMPS.forEach(([x, , z, b], i) => pools.setMatrixAt(i, m.makeScale(17, 1, 13).setPosition(x, b + .12, z + 1.5)));
  pools.renderOrder = 2; scene.add(pools);
  DAY.listeners.push(p => { glowUniforms.uLamp.value = p.lamps; padLampMat.emissiveIntensity = 2.5 * p.lamps; pools.material.opacity = p.lamps * .55; pools.visible = p.lamps > .04; });
}

/* ---------- birds riding a thermal, and hot-air balloons over the forest ---------- */
{
  const geo = new THREE.InstancedBufferGeometry(), N = 13, seed = [], random = mulberry32(611);
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.16, .52, 0, .02, 0, 0, .10, .52, 0, .02, 1.05, 0, .16, .40, 0, .12, 0, 0, -.16, 0, 0, .10, -.52, 0, .02, -.52, 0, .02, -.40, 0, .12, -1.05, 0, .16, -.045, 0, -.3, .045, 0, -.3, 0, 0, .36], 3));
  for (let i = 0; i < N; i++) seed.push(11 + random() * 22, random() * 6.283, random() * 16, .8 + random() * .4);
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 4)); geo.instanceCount = N;
  const birds = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { uTime: skyUniforms.uTime, uInk: { value: new V3(.006, .007, .008) } }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seed; uniform float uTime;
      void main(){
        float t = uTime*.23*seed.w + seed.y, r = seed.x;
        vec3 c = vec3(34. + 60.*sin(uTime*.021), 44. + seed.z + 3.*sin(uTime*.3+seed.y), -118. + 46.*cos(uTime*.027));
        vec3 f = vec3(-sin(t),0.,cos(t)), s = vec3(cos(t),.32,sin(t)); // banked into the turn
        float glide = smoothstep(-.2,.5,sin(uTime*.5+seed.y*3.)); // flap in bursts, then coast
        float flap = sin(uTime*11.*seed.w+seed.y*7.)*glide*.55 + .16;
        vec3 p = position*1.25;
        vec3 w = c + vec3(cos(t),0.,sin(t))*r + s*p.x - f*p.z + vec3(0.,abs(p.x)*flap,0.);
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: `uniform vec3 uInk; void main(){ gl_FragColor = vec4(uInk,1.); }`
  }));
  birds.frustumCulled = false; scene.add(birds);

  const paint = (g, r, gg, b) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, gg, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const outline = [[.9, -9.6], [2.1, -7.9], [4.6, -4.6], [7.1, -1.0], [8.3, 2.2], [8.1, 5.1], [6.4, 7.7], [3.6, 9.3], [.02, 9.9]];
  const env = new THREE.LatheGeometry(new THREE.SplineCurve(outline.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(22), 32).toNonIndexed();
  { const p = env.attributes.position, c = new Float32Array(p.count * 3); // alternate gores, plus a light belt
    for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      const light = Math.floor((Math.atan2(z, x) / Math.PI + 1) * 8) % 2 === 0 || (y > .6 && y < 2.3); for (let j = 0; j < 9; j++) c[i * 3 + j] = light ? 1.0 : .30; }
    env.setAttribute('color', new THREE.BufferAttribute(c, 3)); env.computeVertexNormals(); }
  const parts = [env, paint(new THREE.BoxGeometry(1.7, 1.25, 1.5).translate(0, -13.2, 0), .34, .20, .10)];
  for (const [x, z] of [[-.8, -.7], [.8, -.7], [-.8, .7], [.8, .7]]) parts.push(paint(new THREE.CylinderGeometry(.03, .03, 3.2, 5).translate(x, -11.1, z), .1, .1, .1));
  for (const g of parts) g.deleteAttribute('uv');
  const skin = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0xff8a3a, emissiveIntensity: 0 });
  const homes = [[-104, 62, -318, 0xff7a2e], [118, 88, -352, 0x2f9fd8], [318, 54, -205, 0xf2b52f], [-318, 78, -40, 0xd8455a]];
  const fleet = new THREE.InstancedMesh(mergeGeos(parts), skin, homes.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), one = new V3(1, 1, 1), at = new V3();
  fleet.frustumCulled = false; scene.add(fleet);
  const flight = homes.map(([x, y, z, c], i) => { fleet.setColorAt(i, new THREE.Color(c)); return { x, y, z, o: addSph(x, y, z, 9.4, 'a hot-air balloon') }; });
  const drift = () => { const t = skyUniforms.uTime.value;
    flight.forEach((b, i) => { at.set(b.x + 11 * Math.sin(t * .031 + i * 2), b.y + 2.4 * Math.sin(t * .13 + i * 1.7), b.z + 9 * Math.cos(t * .027 + i)); q.setFromAxisAngle(up, t * .02 + i); fleet.setMatrixAt(i, m.compose(at, q, one)); b.o.cx = at.x; b.o.cy = at.y; b.o.cz = at.z; });
    fleet.instanceMatrix.needsUpdate = true;
    if (DAY.lamps > .05) skin.emissiveIntensity = DAY.lamps * (.05 + .22 * Math.max(0, Math.sin(t * .7)) ** 6); // burner firing
  };
  DAY.listeners.push(p => { skin.emissiveIntensity = p.lamps * .05; });
  drift(); DAY.ambient = drift;
}

