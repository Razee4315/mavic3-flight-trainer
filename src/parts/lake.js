/* ---------- lake (custom physical water shader: wind ripples, Fresnel, shallows & downwash ripples) ---------- */
const waterNormal = canvasTex(256, 256, (g, w, h) => {
  const img = g.createImageData(w, h);
  // Integer frequencies keep slopes continuous across the repeating tile.
  const heights = new Float32Array(w*h), random = mulberry32(713);
  for (let i=0; i<24; i++) {
    const k = 3 + i*1.6, dx = Math.round(k*(random()-.45)), dz = Math.round(k*.8);
    const phase = random()*Math.PI*2;
    for (let y=0; y<h; y++) for (let x=0; x<w; x++)
      heights[y*w+x] += Math.sin(phase + 2*Math.PI*(dx*x/w + dz*y/h)) * .12/k;
  }
  const hf = (x,y) => heights[((y+h)%h)*w + (x+w)%w];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = hf(x + 1, y) - hf(x - 1, y), sy = hf(x, y + 1) - hf(x, y - 1);
    const nx = -sx * 6.5, ny = -sy * 6.5, nz = 1, l = Math.hypot(nx, ny, nz); const i = (y * w + x) * 4;
    img.data[i] = (nx / l * .5 + .5) * 255; img.data[i + 1] = (ny / l * .5 + .5) * 255; img.data[i + 2] = (nz / l * .5 + .5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}, { srgb: false });
const waterUniforms = {
  uSunDir: { value: SUN_DIR },
  ...skyUniforms, uLight: { value: 1 },
  uWaterNormal: { value: waterNormal },
  uBanks: { value: null }, uBanksLight: { value: new THREE.Vector2(0, 1) }, uBanksAt: { value: MIRROR.at.set(LAKE.x, LAKE.level + 1, LAKE.z) },
  fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, air: { value: AIR }, // kept up to date by the engine, as on every other material
  uDronePos: { value: new V3() },
  uDownwash: { value: 0 },
  uQuality: { value: 2 }
};
const waterMat = new THREE.ShaderMaterial({
  uniforms: waterUniforms, fog: true,
  transparent: true,
  depthWrite: false,
  vertexShader: `
    attribute float aDepth;
    varying vec3 vWorld;
    varying float vDepth;
    void main() {
      vDepth = aDepth;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: `
    #define SUN_DISC 0. // its highlight is drawn below, broad enough not to flicker
    ${skyShader}
    ${throughAir}
    uniform vec3 uSunDir;
    uniform sampler2D uWaterNormal;
    uniform vec3 uDronePos;
    uniform float uDownwash;
    uniform float uQuality, uLight; uniform samplerCube uBanks; uniform vec2 uBanksLight; uniform vec3 uBanksAt;
    varying vec3 vWorld;
    varying float vDepth;
    vec3 unpackN(vec2 uv) {
      vec3 n = texture2D(uWaterNormal, uv).xyz * 2.0 - 1.0;
      return vec3(n.x, n.z, n.y);
    }
    void main() {
      if (vDepth < -0.06) discard;
      vec3 V = normalize(cameraPosition - vWorld);
      float dist = length(cameraPosition - vWorld);
      // dual counter-scrolling wave octaves (quality-scaled)
      vec2 p = vWorld.xz;
      vec3 n1 = unpackN(p * 0.045 + vec2(uTime * 0.022, uTime * 0.015));
      vec3 N = n1;
      if (uQuality >= 1.0) {
        vec3 n2 = unpackN(p * 0.082 + vec2(-uTime * 0.018, uTime * 0.026));
        // Parts of the lake lie glassy while a breath of wind crosses the rest.
        float calm = 0.30 + 0.70 * smoothstep(0.42, 0.62, texture2D(uWaterNormal, p * 0.0041 + uTime * 0.0006).x);
        N = normalize(vec3((n1.x + n2.x) * 0.26 * calm, 1.55, (n1.z + n2.z) * 0.26 * calm));
        if (uQuality >= 2.0) {
          vec3 n3 = unpackN(p * 0.19 + vec2(uTime * 0.042, -uTime * 0.034));
          N = normalize(N + vec3(n3.x, 0.0, n3.z) * 0.10 * calm);
        }
      } else {
        N = normalize(vec3(n1.x * 0.55, 1.65, n1.z * 0.55));
      }
      float shelter = smoothstep(0.0, 0.65, vDepth);
      N = normalize(mix(vec3(0.0,1.0,0.0), N, (0.38 + 0.62*shelter)*(1.0-0.62*smoothstep(65.0,310.0,dist))));
      // rotor downwash ripples when hovering low over the lake
      float washSpray = 0.0;
      if (uQuality > .5 && uDownwash > 0.01) {
        vec2 dp = p - uDronePos.xz;
        float dr = length(dp);
        if (dr < 7.5) {
          vec2 dir = dp / max(dr, 0.001);
          float env = exp(-dr * 0.45) * smoothstep(0.05, 0.35, dr) * uDownwash;
          float wave = cos(dr * 9.5 - uTime * 15.0) * env * 0.48;
          N = normalize(N + vec3(dir.x * wave, 0.0, dir.y * wave));
          washSpray = (1.0 - smoothstep(0.25, 2.2, dr)) * (0.45 + 0.55 * sin(dr * 7.0 - uTime * 13.0)) * uDownwash * 0.35;
        }
      }
      // depth-based translucent sandy shallows to deep teal-navy water
      float dNorm = clamp(vDepth / 1.85, 0.0, 1.0);
      vec3 shallowCol = vec3(0.100, 0.125, 0.075);
      vec3 midCol = vec3(0.034, 0.072, 0.040);
      vec3 deepCol = vec3(0.017, 0.037, 0.022);
      vec3 waterCol = mix(shallowCol, midCol, smoothstep(0.0, 0.38, dNorm));
      waterCol = mix(waterCol, deepCol, smoothstep(0.23, 1.0, dNorm)) * uLight;
      // Sunlight converges in streaks over the gravel just under the waves.
      // Fade detail as it gets too small, and keep low light and deep water calm.
      if (uQuality > .5 && vDepth < 1.25 && dist < 52.) {
        vec2 floorPoint = p + N.xz * min(vDepth, .8);
        vec2 crest = unpackN(floorPoint * .236 + uTime * vec2(.022, -.035)).xz
                   + unpackN(floorPoint.yx * .141 + uTime * vec2(-.018, .027)).xz;
        float lines = 1. - smoothstep(.006, .060 + .002 * dist, abs(crest.x + crest.y * .63));
        float gain = (1. - smoothstep(.25, 1.25, vDepth)) * smoothstep(.03, .20, vDepth)
                   * (1. - smoothstep(14., 52., dist)) * smoothstep(.03, .52, uSunDir.y);
        waterCol *= 1. + (lines - .2) * .55 * gain;
      }
      // Schlick Fresnel sky reflection
      float ndv = clamp(dot(N, V), 0.0, 1.0);
      float fresnel = 0.03 + 0.97 * pow(1.0 - ndv, 4.5);
      vec3 R = reflect(-V, N);
      float rh = clamp(R.y, 0.0, 1.0);
      vec3 skyRefl = mix(vec3(0.34, 0.42, 0.52), vec3(0.08, 0.17, 0.34), pow(rh, 0.6)) * uLight;
      if (uQuality > .5) {
        R.y = max(R.y, .004); skyRefl = skyRadiance(normalize(R), 1.);
        // Follow the mirrored ray to the ring of trees around the lake and see what stands there.
        vec2 org=(p-vec2(${LAKE.x}.,${LAKE.z}.))/vec2(88.,66.), dir=R.xz/vec2(88.,66.);
        float d2=max(.000001,dot(dir,dir)), k=dot(org,dir), reach=(sqrt(max(0.,k*k+d2*(1.-dot(org,org))))-k)/d2;
        vec3 seen=vWorld+R*reach-uBanksAt;
        vec4 bank=textureLod(uBanks,seen,.6+1.2*smoothstep(0.,60.,dist))*uBanksLight.x;
        skyRefl=skyRefl*(1.-bank.a)+bank.rgb*uLight/uBanksLight.y;
      }
      float sunRef = clamp(dot(R, uSunDir), 0.0, 1.0);
      vec3 col = mix(waterCol, skyRefl, clamp(fresnel * 0.92, 0.03, 0.92));
      // crisp sun specular sparkle
      if (uQuality >= 2.0) {
        col += uGlow * (pow(sunRef, 360.0) * 4.2 + pow(sunRef, 48.0) * 0.32);
      } else {
        col += uGlow * pow(sunRef, 120.0) * 1.4;
      }
      // A sheltered lake has a faint moving edge instead of breaking surf.
      float wavelet = .5+.5*cos(vDepth*48.0 - uTime*1.8 + n1.x*11.);
      float edge = (.42+.94*wavelet)*(1.0-smoothstep(.0,.24,vDepth)) * max(.0,.5+n1.x+n1.z);
      col = mix(col, vec3(.55,.60,.60) * (.12 + .88*uLight), clamp(.13*edge+washSpray,.0,.65));
      col = throughAir(col, vWorld - cameraPosition);
      float alpha = smoothstep(-0.03, 0.12, vDepth) * mix(0.33, 0.98, smoothstep(0.0, 0.46, dNorm));
      gl_FragColor = vec4(col, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
const waterGeo = new THREE.PlaneGeometry(LAKE.rx * 2.8, LAKE.rz * 2.8, 96, 72);
waterGeo.rotateX(-Math.PI / 2);
{
  const wp = waterGeo.attributes.position, depth = new Float32Array(wp.count);
  for (let i = 0; i < wp.count; i++) {
    const x = wp.getX(i)+LAKE.x, z = wp.getZ(i)+LAKE.z;
    const d = LAKE.level-terrainH(x,z);
    // Vary optical depth over the flat bed while preserving the shoreline.
    depth[i] = d - smoothstep(.25,1.8,d)*.62*vnoise(x*.047,z*.047);
  }
  waterGeo.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1));
}
const water = new THREE.Mesh(waterGeo, waterMat);
water.position.set(LAKE.x, LAKE.level, LAKE.z);
water.renderOrder = 1;
scene.add(water);
DAY.listeners.push(p => { waterUniforms.uLight.value = p.water; });

