/* ---------- fold static scenery into a few draw calls ---------- */
{
  scene.updateMatrixWorld(true);
  const buckets = new Map();
  const visit = o => {
    const m = o.material;
    if (o.isMesh && !o.isInstancedMesh && m.isMeshStandardMaterial && !m.transparent && !m.polygonOffset && o.geometry.attributes.position.count < 3500) {
      const key = `${m.uuid}${o.castShadow}${o.receiveShadow}`;
      (buckets.get(key) || buckets.set(key, []).get(key)).push(o);
    }
    o.children.forEach(visit);
  };
  for (const o of scene.children) if (o !== WINDSOCK.pivot && !o.userData.moving) visit(o);
  for (const parts of buckets.values()) {
    if (parts.length < 2) continue;
    const src = parts[0], merged = new THREE.Mesh(mergeGeos(parts.map(o => { o.removeFromParent(); return o.geometry.clone().applyMatrix4(o.matrixWorld); })), src.material);
    merged.castShadow = src.castShadow; merged.receiveShadow = src.receiveShadow; scene.add(merged);
  }
  scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.parent === scene && !o.userData.moving) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
}

/* ---------- places: everything built so far is the valley; downtown is built when first visited ---------- */
// Parked cars and lamp posts join the painted shadows. The map is drawn again the first time the light settles.
for (const o of OBST) if (o.name === 'a parked car') CASTERS.valley.push({ x: o.cx, z: o.cz, hw: o.hx, hd: o.hz * .55, h: 1.42 }, { x: o.cx, z: o.cz, hw: o.hx, hd: o.hz, h: .9 });
for (const [x, , z] of LAMPS) CASTERS.valley.push({ x, z: z - 1.4, hw: .14, hd: .14, h: 7.9 });
SHADE.valley.key = '';
WORLD.groups.valley = new THREE.Group();
for (const o of [...scene.children]) if (!o.isLight && o !== sky && o !== sun.target && o !== BASE && o !== apron.mesh && o !== launchTurf) WORLD.groups.valley.add(o);
scene.add(WORLD.groups.valley);
WORLD.warm = { valley: true };
const PLACES = {
  valley: { name: 'Alpine airfield', note: 'Practise hovering over the grass, then circle the water tower.', world: 'valley', x: 0, z: 0 },
  lake: { name: 'Lakeside', note: 'Follow the shoreline past the pier and watch for the power line.', world: 'valley', x: LAKESIDE.x, z: LAKESIDE.z },
  city: { name: 'Downtown', note: 'Fly between towers and watch for traffic, pedestrians and cables.', world: 'city', x: 0, z: 0 }
};
function showWorld(key) {
  if (key !== WORLD.key) {
    WORLD.store[WORLD.key] = [OBST, SURF, WIRES].map(a => a.splice(0));
    WORLD.key = key; WORLD.city = key === 'city';
    AIR_PLACE.base = WORLD.city ? .0014 : .0009;
    if (WORLD.store[key]) [OBST, SURF, WIRES].forEach((a, i) => a.push(...WORLD.store[key][i])); else WORLD.groups[key] = buildCity();
    for (const k in WORLD.groups) WORLD.groups[k].visible = k === key;
    DAY.bakeShade(); MAPBOXES = OBST.filter(o => o.k === 0 && o.hx > 3); applyTod(DAY.now = todCopy(palette(DAY.key)));
  }
}
function goPlace(key) {
  // The phone normally reuses the last frame between updates. A new launch needs its own view immediately.
  draw.hadRemote = false; draw.nextMap = 0; updateRC.n = uiCadence - 1; DAY.moved = true;
  const P = PLACES[key] || PLACES.valley; WORLD.place = PLACES[key] ? key : 'valley'; showWorld(P.world);
  SPOT.x = P.x; SPOT.z = P.z; BASE.position.set(P.x, terrainH(P.x, P.z), P.z); PILOT.set(P.x, terrainH(P.x, P.z + 8), P.z + 8); pilot.position.copy(PILOT); apron.place(); renderer.shadowMap.needsUpdate = true; ENV.request(); MIRROR.take();
}

