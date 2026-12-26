/* ---------- folding airframe: 0 = ready to fly, 1 = packed; front arms open first, as in the manual ---------- */
const _fold = new THREE.Quaternion(), backOut = u => { const c = 1.35, v = u - 1; return 1 + (c + 1) * v * v * v + c * v * v; };
function poseFold(f) {
  DR.fold = f;
  DR.arms.forEach((arm, i) => {
    const u = clamp(((1 - f) * 1.55 - (i < 2 ? 0 : .55)), 0, 1), k = 1 - backOut(u);
    arm.g.quaternion.identity().slerp(arm.fold, clamp(k, -.06, 1));
    if (f > 0) DR.props[i].ang = arm.along + (1 - k) * 5.2 * DR.props[i].dir; // blades lie along the arm, then swing free
  });
}

for (const s of [...DR.frontGlow, ...DR.rearGlow]) s.material.map = ledGlowTex;
/* ---------- drone visuals (rotor crossfade, downwash, authentic DJI LEDs + halos, battery LEDs, aux light pool) ---------- */
function updateDroneVisual(dt, t) {
  drone.position.copy(D.pos);
  // Keep the landing feet on the top of the fabric as the craft settles.
  const padLift = .04 * (1-smoothstep(.47,.61,Math.hypot(D.pos.x-SPOT.x,D.pos.z-SPOT.z)));
  drone.position.y += padLift * (1-smoothstep(0,.35,D.agl));
  const fx = Math.sin(D.yaw), fz = -Math.cos(D.yaw), rx = Math.cos(D.yaw), rz = Math.sin(D.yaw);
  const pitch = Math.atan((D.tilt.x * fx + D.tilt.y * fz) / G), roll = Math.atan((D.tilt.x * rx + D.tilt.y * rz) / G);
  const wob = D.airborne ? 0.005 + .030 * D.wash : 0;
  // Parked, it stands on long front legs and short rear stubs, nose 4.6 degrees up.
  const groundPitch = D.crashed ? 0 : lerp(.080, 0, smoothstep(0.0, 0.28, D.agl));
  if (D.crashed) drone.rotation.set(-pitch + D.crashRot.x, -D.yaw + D.crashRot.y, -roll + D.crashRot.z, 'YXZ');
  else drone.rotation.set(-pitch + groundPitch + Math.sin(t * 7.1) * wob, -D.yaw, -roll + Math.sin(t * 6.3 + 1) * wob, 'YXZ');
  const r = D.rpm;
  const bladeAlpha = 1 - smoothstep(0.20, 0.54, r);
  for (const bm of DR.bladeMats) bm.opacity = bladeAlpha;
  DR.props.forEach((p, i) => {
    const m = D.mot[i] * (r > .05 ? 1 : r * 20); // each motor turns at its own speed
    p.ang = (p.ang + (66 + i*1.2) * m * dt * p.dir) % (2*Math.PI);
    p.sweep = (p.sweep + (3 + 9 * m) * dt * p.dir) % (2*Math.PI); // the smear drifts slowly instead of strobing
    const disc = DR.discs[i].parent; disc.visible = r > .14; disc.rotation.y = p.sweep - p.ang;
    p.g.rotation.y = p.ang;
    DR.blades[i].visible = bladeAlpha > 0.02;
    DR.discs[i].material.opacity = smoothstep(0.14, 0.48, r) * clamp(.62 + m * .5, .6, 1);
  });
  const powered = !D.crashed && !DR.dark;
  const camDist = cam.position.distanceTo(D.pos); DR.detail(camDist * Math.tan(cam.fov * DEG / 2) < (DR.isNear ? 2.6 : 2.3) && renderTier !== 'low');
  const haloScale = clamp(.026 + camDist * .010, .026, 1.3) * (1 + .35*DAY.lamps), glare = lerp(1.6, 5, DAY.lamps); // its core is bright enough to bleach, bloom adds the rest
  // front LEDs: solid red when powered, automatically dim during video recording or photo capture
  if (D.shutterT > 0) D.shutterT = Math.max(0, D.shutterT - dt);
  const frontOn = powered && !D.rec && !(D.shutterT > 0);
  DR.front.forEach((l, i) => {
    l.material.emissiveIntensity = frontOn ? 3.2 : (powered ? 0.25 : 0);
    const sp = DR.frontGlow[i];
    sp.material.color.setRGB(glare, .10*glare, .055*glare);
    sp.material.opacity = frontOn ? 0.85 : 0;
    sp.scale.set(haloScale, haloScale, 1);
  });
  // rear status LEDs: full DJI Mavic 3 blink state table
  let rc = 0x22ff55, on = false;
  if (D.crashed) { rc = 0xff1818; on = true; }
  else if (D.battery < 15 || D.auto?.type === 'force') { rc = 0xff2020; on = (t * 4) % 1 < 0.5; }
  else if (D.battery < 25) { rc = 0xff2020; on = (t % 1) < 0.25; }
  else if (D.auto?.type === 'rth') {
    const p2 = t % 1.2;
    if (p2 < 0.16) { rc = 0xffa820; on = true; }
    else if (p2 > 0.26 && p2 < 0.42) { rc = 0x22ff55; on = true; }
  } else if (!D.gps) { rc = 0xffc020; on = (t % 1) < 0.25; }
  else { rc = 0x22ff55; on = (t % 1) < 0.20; }
  DR.rear.forEach((l, i) => {
    l.material.emissive.setHex(rc);
    l.material.emissiveIntensity = on ? 4.2 : 0;
    const sp = DR.rearGlow[i];
    sp.material.color.setHex(rc).multiplyScalar(glare);
    sp.material.opacity = on ? 0.92 : 0;
    sp.scale.set(haloScale * 1.12, haloScale * 1.12, 1);
  });
  // rear battery 4 live green LEDs
  const batCount = Math.ceil(D.battery / 25);
  const batCritBlink = D.battery <= 15 && ((t * 4) % 1 < 0.5);
  DR.batLeds.forEach((l, i) => {
    const lit = powered && (i < batCount) && !(D.battery <= 15 && i === 0 && !batCritBlink);
    l.material.emissiveIntensity = lit ? 2.6 : 0;
  });
  // bottom auxiliary LED + ground illumination pool when descending below 5 m
  const g = groundAt(D.pos.x, D.pos.z), a = Math.max(0, D.pos.y - g);
  const overLake = inLake(D.pos.x, D.pos.z);
  const surfY = overLake ? Math.max(g, LAKE.level) : g;
  const aglSurf = Math.max(0, D.pos.y - CONTACT - surfY);
  const auxOn = powered && D.airborne && aglSurf < 5.0 && (D.vel.y < -0.06 || aglSurf < 2.2);
  DR.bottom.material.emissive.setHex(auxOn ? 0xfff8ea : 0x000000);
  if (DR.auxPool) {
    const poolStr = auxOn ? smoothstep(5.0, 0.3, aglSurf) : 0;
    DR.auxPool.visible = poolStr > 0.01;
    if (DR.auxPool.visible) {
      DR.auxPool.position.set(D.pos.x, surfY + 0.035, D.pos.z);
      const pr = 0.55 + aglSurf * 0.42;
      DR.auxPool.scale.set(pr, pr, 1);
      DR.auxPool.material.opacity = poolStr * .42 * (.02 + .98*DAY.lamps); // the sun drowns it
    }
  }
  // ground-effect rotor downwash ring (dust/air mist over land, spray/ripples over lake)
  const washStr = powered ? smoothstep(0.24, 0.68, r) * smoothstep(4.2, 0.15, aglSurf) : 0;
  window._foliageU.uWash.value.set(D.pos.x, D.pos.z, washStr);
  waterUniforms.uDronePos.value.copy(D.pos);
  waterUniforms.uDownwash.value = overLake ? washStr : 0;
  if (washStr > .05 && D.motors && dt > 0 && renderTier !== 'low') { // loose dust, clippings or spray blown outward
    FX.acc += dt * (renderTier === 'high' ? 85 : 45) * washStr * (overLake ? 1.3 : 1);
    while (FX.acc > 1) { FX.acc--; FX.puff(D.pos.x, surfY, D.pos.z, .5 + washStr * .7, overLake); }
  }
  if (DR.downwash) {
    const showWash = renderTier !== 'low' && washStr > 0.015;
    DR.downwash.visible = showWash;
    if (showWash) {
      DR.downwash.position.set(D.pos.x, surfY + 0.04, D.pos.z);
      const ws = 0.55 + aglSurf * 0.34 + Math.sin(t * 9) * 0.04;
      DR.downwash.scale.set(ws, ws, 1);
      DR.downwash.rotation.z = t * 2.8;
      DR.downwash.material.color.setHex(overLake ? 0xe2f7ff : 0x6d6a5c);
      DR.downwash.material.opacity = washStr * (overLake ? 0.34 : 0.05) * waterUniforms.uLight.value;
    }
  }
  // gimbal: holds the horizon, follows yaw
  gimbal.position.copy(drone.localToWorld(_gp.copy(GIMBAL_PIVOT)));
  if (D.crashed) gimbal.quaternion.copy(drone.quaternion);
  else {
    // Follow the aircraft's heading with the gimbal's limited yaw travel. The horizon stays level even at 28x.
    const delta = wrapPi((VIEW.gy ?? -D.yaw) + D.yaw) * Math.exp(-dt * 14);
    VIEW.gy = -D.yaw + clamp(delta, -5 * DEG, 5 * DEG);
    gimbal.rotation.set(D.gimbal * DEG, VIEW.gy, 0, 'YXZ');
  }
  gimbalYoke.position.copy(gimbal.position); gimbalYoke.quaternion.copy(drone.quaternion);
  blobShadow.position.set(D.pos.x, g + .024 + padLift*.45, D.pos.z);
  const s = 1 + aglSurf*.27;
  blobShadow.scale.set(s*.85, s*1.12, s);
  blobShadow.rotation.z = D.yaw;
  blobShadow.material.opacity = .60 / (1 + aglSurf*2.8);
}
function updateGimbal(dt) {
  if (FN.cooldown > 0) FN.cooldown = Math.max(0, FN.cooldown - dt);
  if (FN.held && keys.has('KeyF')) {
    const zDir = (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0) + (D.dialImp ? Math.sign(D.dialImp) : 0);
    D.dialImp = 0;
    if (zDir !== 0 && FN.cooldown <= 0) {
      FN.usedZoom = true;
      stepZoom(zDir);
      sfx.beep(zDir > 0 ? 980 : 820);
      FN.cooldown = 0.28;
    }
    return;
  }
  const inp = (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0) + (GP.lt - GP.rt) + (dialDrag || 0) + (D.dialImp || 0);
  D.dialImp = 0;
  if (Math.abs(inp) > 0.02) { D.gimbalTarget = null; D.gimbal += clamp(inp, -1, 1) * 55 * dt; gimbalShown = 1.6; }
  else if (D.gimbalTarget != null) { const d = D.gimbalTarget - D.gimbal; D.gimbal += Math.sign(d) * Math.min(Math.abs(d), 120 * dt); gimbalShown = 1.6; if (Math.abs(d) < 0.1) D.gimbalTarget = null; }
  D.gimbal = clamp(D.gimbal, -90, 35);
}
let gimbalShown = 0, dialDrag = 0;

