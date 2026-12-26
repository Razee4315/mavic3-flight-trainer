/* Downtown traffic: cars, taxis, vans and buses share the fleet in cars.js. Kinds: 0 car, 1 bus, 2 taxi, 3 van. */
function cityVehicles(root) {
  const { spec, paints, ready } = VEHICLES, MIX = ['sedan', 'hatch', 'suv', 'hatch', 'sedan', 'suv', 'hatch', 'sedan', 'suv'], count = [0, 0, 0, 0], M = new THREE.Matrix4(), p = new V3(), WARM = new V3(2.2, 2, 1.65), DARK = new V3(.9, .05, .03), LIT = new V3(2.6, .16, .09);
  const taxi = new THREE.Color(0xe9a80c), buses = [new THREE.Color(0xa8281d), new THREE.Color(0x1f5686)], vans = [0xd3d5d5, 0xd3d5d5, 0xc2c5c6, 0x555b60, 0xd3d5d5, 0x223e5b].map(h => new THREE.Color(h));
  const shape = (kind, i) => kind === 1 ? 'bus' : kind === 2 ? 'sedan' : kind === 3 ? 'van' : MIX[i % MIX.length];
  const paint = (kind, i) => kind === 2 ? taxi : kind === 1 ? buses[i % 2] : kind === 3 ? vans[i % vans.length] : paints[(i * 5 + 2) % paints.length];
  let fleet, contacts, beams, halos, n = 0, total = 0, started = false;
  // Lies on the road just above the painted lines, which are pulled towards the eye as well.
  const onRoad = (map, order, o) => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8, ...o }), n); m.frustumCulled = false; m.renderOrder = order; root.add(m); return m; };
  return {
    add: kind => ({ i: count[kind]++, n: n++ }),
    finish() {
      if (!ready) return;
      const sizes = { hatch: 0, sedan: count[2], suv: 0, van: count[3], bus: count[1], taxi: count[2] }; for (let i = 0; i < count[0]; i++) sizes[shape(0, i)]++;
      fleet = VEHICLES.fleet(root, sizes);
      contacts = onRoad(vehicleContactTex(), 1, { opacity: .84 });
      /* Light of a pair of dipped headlamps on the road, 7 x 18 m from under the bumper forward: it fades in, spreads out in two lobes that run together,
         is strongest four to six metres ahead, and is gone before every edge of the picture. */
      const beamTex = canvasTex(96, 256, (g, w, h) => {
        const d = g.createImageData(w, h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const ahead = (1 - (y + .5) / h) * 18, side = ((x + .5) / w - .5) * 7, wide = .50 + ahead * .115, lobes = Math.exp(-(((side - .62) / wide) ** 2)) + Math.exp(-(((side + .62) / wide) ** 2));
          const v = lobes * smoothstep(.4, 4.6, ahead) * Math.exp(-Math.max(0, ahead - 4.6) / 5.2) * (1 - smoothstep(10, 17.6, ahead)) * (1 - smoothstep(2.3, 3.4, Math.abs(side))) / (1 + .5 * lobes);
          d.data.set([255, 255, 255, Math.min(255, 255 * v + Math.random())], (y * w + x) * 4);
        }
        g.putImageData(d, 0, 0);
      });
      beams = onRoad(beamTex, 2, { color: 0xffe6c2, blending: THREE.AdditiveBlending });
      /* Glow round the lamps after dark, two in front and two behind. The card turns to whichever camera draws it, and a lamp that looks away goes out.
         Each instance matrix holds: direction of the lamp, colour, size, place. */
      halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
        uniforms: { uLamps: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `uniform float uLamps; varying vec2 vAt; varying vec3 vGlow;
          void main() {
            vec3 at = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz, to = cameraPosition - at; float d = length(to); to /= d;
            // close by the lamp itself is enough, far away the glow is all one sees
            vGlow = instanceMatrix[1].rgb * uLamps * clamp((d - 3.) / 40., .08, 1.) * smoothstep(-.02, .55, dot(to, instanceMatrix[0].xyz)); vAt = position.xy * 2.;
            vec4 p = viewMatrix * vec4(at + to * .04, 1.); p.xy += position.xy * instanceMatrix[2].x * clamp(.45 + d * .016, .5, 2.4); gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: `varying vec2 vAt; varying vec3 vGlow;
          void main() { float r = length(vAt); if (r > 1.) discard; gl_FragColor = vec4(vGlow * exp(-6.5 * r) * (1. - r), 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      }), n * 4);
      halos.frustumCulled = false; halos.renderOrder = 903; root.add(halos);
      DAY.listeners.push(p => { beams.visible = halos.visible = p.lamps > .05; beams.material.opacity = p.lamps * .40; halos.material.uniforms.uLamps.value = Math.min(1, p.lamps * .9); });
    },
    place(car, x, z, yaw) {
      if (!ready) return;
      if (!started) { fleet.begin(); total = 0; started = true; }
      const kind = shape(car.kind, car.id.i), moved = car.px == null ? 0 : Math.min(3, Math.hypot(x - car.px, z - car.pz)); car.px = x; car.pz = z; VEHICLES.motion(car, kind, yaw, moved);
      if (!fleet.sees(x, z, renderTier === 'high' ? 78000 : 40000)) { car.lod = null; return; }
      const t = total++, g = spec[kind], C = Math.cos(yaw), S2 = Math.sin(yaw), f = g.l / 2;
      car.on = 1; car.seed = car.id.n; car.taxi = car.kind === 2; car.dip = (car.dip || 0) + ((car.brake && car.v > .4 ? -.012 : 0) - (car.dip || 0)) * .12; car.pitch = car.dip; // the nose dips under braking
      fleet.put(kind, x, .015, z, yaw, paint(car.kind, car.id.i), car);
      contacts.setMatrixAt(t, M.makeRotationY(yaw).scale(p.set(kind === 'bus' ? 3.3 : kind === 'van' ? 2.75 : 2.5, 1, g.l + .75)).setPosition(x, .024, z));
      if (beams.visible) {
        beams.setMatrixAt(t, M.makeRotationY(yaw).scale(p.set(kind === 'bus' ? 8.4 : 7, 1, 18)).setPosition(x - (f + 8.7) * S2, .026, z - (f + 8.7) * C));
        for (let i = 0; i < 4; i++) {
          const front = i < 2, k = i & 1 ? 1 : -1, [lx, ly, lz] = front ? g.head : g.tail, glow = front ? WARM : car.brake ? LIT : DARK, a = lx * k, dx = k * .42, dz = front ? -.91 : .91; // lamps look a little to their own side
          M.fromArray([dx * C + dz * S2, 0, dz * C - dx * S2, 0, glow.x, glow.y, glow.z, 0, front ? 1.5 : car.brake ? 1.2 : .8, 0, 0, 0, x + a * C + lz * S2, ly, z - a * S2 + lz * C, 1]); halos.setMatrixAt(t * 4 + i, M);
        }
      }
    },
    flush() {
      if (!ready) return;
      if (!started) { fleet.begin(); total = 0; } started = false;
      if (beams.visible) { beams.count = total; beams.instanceMatrix.needsUpdate = true; halos.count = total * 4; halos.instanceMatrix.needsUpdate = true; }
      contacts.count = total; contacts.instanceMatrix.needsUpdate = true; fleet.flush();
    }
  };
}
