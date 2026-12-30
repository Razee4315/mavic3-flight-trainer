import * as THREE from './three.3e690ac7d1.js';
window.trainerLoaded = true;
// Text painted on canvases (map, signs, phone screen) uses the interface font, so wait for it, but not for long.
const UI_FONT = getComputedStyle(document.documentElement).getPropertyValue('--flight-font').trim();
await Promise.race([document.fonts.load(`700 16px ${UI_FONT}`), new Promise(done => setTimeout(done, 1500))]).catch(() => {});
/* =====================================================================
   CORE — utilities, settings, renderer, sky, lights
   ===================================================================== */
const V3 = THREE.Vector3;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
window.trainerLoaded = true; clearTimeout(slowLoad); // the whole file arrived
$('#bootStatus').textContent = 'Preparing the training field…';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const DEG = Math.PI / 180, G = 9.81;
const wrapPi = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y, o = 5) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= .5; } return s; }

/* ---------- settings (per-viewer convenience, safe if storage is blocked) ---------- */
const SKEY = 'mavic3-trainer-v1';
const DEF = { coachDone: false, tod: 'day', place: 'valley', trail: false, guide: true, stars: {}, race: {}, stickMode: 2, units: 'm', avoid: 'bypass', cscStop: 'emergency', hudMode: 'beginner', rcLabels: true, remoteSize: 'Auto', rcLabelMode: 'clean', wind: 2, quality: 'auto', volume: 0.7, ambience: .65, voice: true, showRC: false, hints: true, expo: 0.3, sensitivity: 75, rthAlt: 50, maxAlt: 120, pip: false, battery: 'real', touch: 'auto', gp: { lx: [0, 0], ly: [1, 1], rx: [2, 0], ry: [3, 1] }, done: {}, best: {} };
const stillMenu = matchMedia('(prefers-reduced-motion: reduce)');
const CHOICES = { remoteSize: ['Auto','Large','Small'], tod: ['day', 'golden', 'dusk'], place: ['valley', 'lake', 'city'], stickMode: [1, 2, 3], units: ['m', 'ft'], avoid: ['bypass', 'brake', 'off'], cscStop: ['emergency', 'anytime'], hudMode: ['beginner', 'pro'], rcLabelMode: ['clean', 'all', 'off'], quality: ['auto', 'high', 'medium', 'low'], battery: ['real', 'fast', 'off'], touch: ['auto', 'on', 'off'] };
const RANGES = { wind: [0, 12], volume: [0, 1], ambience: [0, 1], expo: [0, .6], sensitivity: [45, 100], rthAlt: [20, 120], maxAlt: [30, 500] };
// What was saved can be older than this version, half written or damaged. Keep every value that is still
// usable and fall back for the rest, so a bad one can never stop the simulator from opening.
function readSettings(j) {
  const plain = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, num = v => typeof v === 'number' && Number.isFinite(v);
  j = plain(j); const s = { ...j, ...JSON.parse(JSON.stringify(DEF)) };
  if (typeof j.avoid === 'boolean') j.avoid = j.avoid ? 'bypass' : 'off';
  if (!CHOICES.rcLabelMode.includes(j.rcLabelMode) && j.rcLabels === false) j.rcLabelMode = 'off';
  for (const k in DEF) {
    const v = j[k];
    if (CHOICES[k]) { if (CHOICES[k].includes(v)) s[k] = v; }
    else if (RANGES[k]) { if (num(v)) s[k] = clamp(v, ...RANGES[k]); }
    else if (typeof DEF[k] === 'boolean' && typeof v === 'boolean') s[k] = v;
  }
  s.rcLabels = s.rcLabelMode !== 'off';
  for (const a in DEF.gp) { const m = plain(j.gp)[a]; if (Array.isArray(m) && Number.isInteger(m[0]) && m[0] >= 0) s.gp[a] = [m[0], m[1] ? 1 : 0]; }
  for (const [id, v] of Object.entries(plain(j.done))) if (v) s.done[id] = true;
  for (const [id, v] of Object.entries(plain(j.best))) if (num(v) && v > 0) s.best[id] = v;
  for (const [id, v] of Object.entries(plain(j.stars))) if (num(v)) s.stars[id] = clamp(Math.round(v), 0, 3);
  const r = plain(j.race), list = v => Array.isArray(v) && v.every(num) ? v : [];
  if (num(r.best) && r.best > 0) s.race = { best: r.best, splits: list(r.splits), ghost: list(r.ghost) };
  return s;
}
let S = readSettings(null);
try { S = readSettings(JSON.parse(localStorage.getItem(SKEY) || 'null')); } catch (e) { }
function saveS() { try { localStorage.setItem(SKEY, JSON.stringify(S)); saveS.failed = false; } catch (e) { saveS.failed = true; } }
const notKept = () => saveS.failed ? '<p class="note">The trainer couldn’t save your progress. You’ll lose this result when you reload or close the tab.</p>' : '';
const U = {
  d: m => S.units === 'ft' ? m * 3.28084 : m, ud: () => S.units === 'ft' ? 'ft' : 'm',
  s: v => S.units === 'ft' ? v * 2.23694 : v, us: () => S.units === 'ft' ? 'mph' : 'm/s'
};

// On the Windows port of WebKit, an existing WebGL canvas can become transparent
// after its drawing buffer changes size. WebGL still draws the right pixels.
// Only on that port, present the finished image on a 2D layer after the first
// resize. Keep the original canvas in place for gestures and context recovery.
export function afterCanvasResize(source) {
  if (!/^Win/.test(navigator.platform) || navigator.vendor !== 'Apple Computer, Inc.') return null;
  let width, height, ctx;
  return () => {
    if (width === undefined) { width = source.width; height = source.height; return; }
    if (!ctx) {
      if (width === source.width && height === source.height) return;
      const layer = document.createElement('canvas');
      layer.className = 'canvas-copy';
      layer.setAttribute('aria-hidden', 'true');
      layer.style.pointerEvents = 'none';
      ctx = layer.getContext('2d');
      if (!ctx) return;
      source.after(layer);
    }
    if (ctx.canvas.width !== source.width) ctx.canvas.width = source.width;
    if (ctx.canvas.height !== source.height) ctx.canvas.height = source.height;
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(source, 0, 0);
  };
}
/* ---------- renderer ---------- */
const glCanvas = $('#gl');
// The canvas only ever receives finished pictures from PIPE below, so it needs no edge smoothing or stencil of its own.
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, stencil: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.info.autoReset = false; // counted over a whole frame, reset in draw()
const graphicsName = (() => {
  try {
    const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info');
    return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER);
  } catch { return ''; }
})();
const softwareGPU = /SwiftShader|llvmpipe|softpipe|Basic Render|Software Rasterizer/i.test(graphicsName);
const modestGPU = softwareGPU || /Intel|Mali|Adreno|PowerVR/i.test(graphicsName);
// Integrated GPUs pay dearly for wide anisotropic filtering across a full-screen lawn.
const MAX_ANISO = Math.min(4, renderer.capabilities.getMaxAnisotropy());


/* Changes to the engine's own shader text. The bundled r160 reads these when a material is first compiled,
   so they run before anything is drawn. */
function patchShader(chunk, from, to) {
  const was = THREE.ShaderChunk[chunk], now = was.replace(from, to);
  if (was === now) throw new Error(`Shader text not found in ${chunk}`);
  THREE.ShaderChunk[chunk] = now;
}
{ // Film curve: AgX with more contrast and colour. Every shader that ends in <tonemapping_fragment> gets it.
  const c = THREE.ShaderChunk.tonemapping_pars_fragment, a = c.indexOf('vec3 AgXToneMapping('), z = c.indexOf('vec3 CustomToneMapping(');
  THREE.ShaderChunk.tonemapping_pars_fragment = c.slice(0, z) + c.slice(a, z).replace('AgXToneMapping', 'CustomToneMapping')
    .replace('AgxMinEv = - 12.47393', 'AgxMinEv = - 11.0').replace('AgxMaxEv = 4.026069', 'AgxMaxEv = 3.0') // 14 stops instead of 16.5: deep shade goes near black, clouds and white walls near white
    .replace('color = agxDefaultContrastApprox( color );', `$&
	color = pow( max( color, 0.0 ), vec3( 1.38 ) ); { float l = dot( color, vec3( .2126, .7152, .0722 ) ); color = l + 1.12 * ( color - l ); }`);
  renderer.toneMapping = THREE.CustomToneMapping;
}
// Shiny materials take their skylight from the captured surroundings. Adding the hemisphere light as well counted it twice.
// The pictured sky is as bright as it looks to the eye. On matt surfaces a clear sky gives less than that beside the sun.
patchShader('envmap_physical_pars_fragment', 'return PI * envMapColor.rgb * envMapIntensity;', `
		#ifdef USE_FOG // the world, not the remote's studio
			envMapColor.rgb *= .60;
		#endif
		return PI * envMapColor.rgb * envMapIntensity;`);
patchShader('lights_fragment_begin', '( NUM_HEMI_LIGHTS > 0 )', '( NUM_HEMI_LIGHTS > 0 ) && ! ( defined( STANDARD ) && defined( USE_ENVMAP ) )');
/* Sunlight. Light 0 is the sun with its wide shadow map around the aircraft, light 1 a twin without any light of its own
   whose sharp map holds only the aircraft (see HERO in light.js). Ground materials define SUN_MASK and set two values:
   sunMask, the painted shadows of trees and buildings, which take over where the live map ends, and sunCloud. */
patchShader('lights_fragment_begin', /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/, `
		#if UNROLLED_LOOP_INDEX == 0
		{
			float live = receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
			vec2 rim = abs( vDirectionalShadowCoord[ i ].xy - .5 ); float beyond = receiveShadow ? smoothstep( .425, .49, max( rim.x, rim.y ) ) : 1.0;
			live = mix( live, 1.0, beyond );
			#ifdef SUN_MASK
				live *= mix( 1.0, sunMask, beyond ) * sunCloud;
			#endif
			#if NUM_DIR_LIGHT_SHADOWS > 1
				if ( receiveShadow ) live *= heroShadow( directionalShadowMap[ 1 ], vDirectionalShadowCoord[ 1 ].xyz );
			#endif
			directLight.color *= live;
		}
		#endif`);
{
  const c = THREE.ShaderChunk.lights_fragment_begin, at = c.indexOf('RE_Direct(', c.indexOf('float beyond')), end = c.indexOf(';', at) + 1;
  THREE.ShaderChunk.lights_fragment_begin = c.slice(0, at) + '\n#if UNROLLED_LOOP_INDEX != 1 || NUM_DIR_LIGHT_SHADOWS < 2\n' + c.slice(at, end) + '\n#endif\n' + c.slice(end);
}
const HERO_SPAN = .84, HERO_LIFT = 15, HERO_FAR = 90; // metres: width of the sharp map, light above the aircraft, reach
patchShader('shadowmap_pars_fragment', 'unpackRGBAToDepth( texture2D( depths, uv ) )', 'unpackRGBAToDepth( textureLod( depths, uv, 0.0 ) )'); // allowed inside loops and branches
// Most of the picture is plainly lit or plainly shaded. Five samples settle that, only the edges pay for the soft filter's sixteen.
patchShader('shadowmap_pars_fragment', 'vec2 uv = shadowCoord.xy;', `vec2 uv = shadowCoord.xy;
			vec2 far = texelSize * 1.5;
			float probe = texture2DCompare( shadowMap, uv, shadowCoord.z ) + texture2DCompare( shadowMap, uv - far, shadowCoord.z ) + texture2DCompare( shadowMap, uv + far, shadowCoord.z )
				+ texture2DCompare( shadowMap, uv + vec2( far.x, - far.y ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + vec2( - far.x, far.y ), shadowCoord.z );
			`);
patchShader('shadowmap_pars_fragment', /uv -= f \* texelSize;\s*shadow = \(/, `uv -= f * texelSize;
			if ( probe < .5 || probe > 4.5 ) shadow = probe * .2; else shadow = (`);
patchShader('shadowmap_pars_fragment', 'vec2 cubeToUV(', `
	#if NUM_DIR_LIGHT_SHADOWS > 1
	float heroShadow( sampler2D map, vec3 p ) {
		vec2 rim = abs( p.xy - .5 ); float edge = max( rim.x, rim.y );
		if ( edge > .49 || p.z > 1.0 ) return 1.0;
		float below = p.z * ${(HERO_FAR - .1).toFixed(1)} - ${(HERO_LIFT - .1).toFixed(1)}; // metres from the aircraft to this surface along the light
		if ( below < .5 ) return getShadow( map, directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowBias, 1.0, vec4( p, 1.0 ) );
		// The sun is half a degree wide, so the shadow softens with height.
		float r = below * .00465 / ${HERO_SPAN.toFixed(2)}, turn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) * 6.2832, lit = 0.0;
		for ( int k = 0; k < 14; k ++ ) { float a = turn + float( k ) * 2.39996, q = r * sqrt( ( float( k ) + .5 ) / 14.0 ); lit += texture2DCompare( map, p.xy + q * vec2( cos( a ), sin( a ) ), p.z - .0002 ); }
		return mix( lit / 14.0, 1.0, smoothstep( .40, .49, edge ) );
	}
	#endif
	vec2 cubeToUV(`);
/* Air. Fog follows the straight distance, takes the colour of the sky in that direction and can lie thicker near the ground.
   The values sit in one typed array that every built-in material shares: the engine copies a uniform's vectors and
   colours per material, but hands typed arrays through as they are. */
const AIR = new Float32Array(8); // toward the bright side of the sky (3), ground height; colour added there (3), mist per metre
for (const s of Object.values(THREE.ShaderLib)) if (s.uniforms.fogColor) s.uniforms.air = { value: AIR };
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogRay;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogRay = mvPosition.xyz * mat3( viewMatrix );\n#endif'; // from the camera, in world directions
const throughAir = `#ifdef USE_FOG
	uniform vec3 fogColor; uniform float fogDensity; uniform vec4 air[ 2 ]; varying vec3 vFogRay;
	vec3 throughAir( vec3 colour, vec3 sight ) {
		float metres = length( sight ), s = max( dot( sight / metres, air[ 0 ].xyz ), 0.0 ), q = s * s, thick = metres * fogDensity;
		float clear = exp( - thick * thick );
		if ( air[ 1 ].w > 0.0 ) { // mist thins out with height: average it along the sight line
			float a = max( cameraPosition.y - air[ 0 ].w, 0.0 ) / 9.0, b = max( cameraPosition.y + sight.y - air[ 0 ].w, 0.0 ) / 9.0;
			clear *= exp( - air[ 1 ].w * metres * ( abs( b - a ) < .02 ? exp( - a ) : ( exp( - a ) - exp( - b ) ) / ( b - a ) ) );
		}
		return mix( fogColor + air[ 1 ].rgb * ( .30 * q + .55 * q * q * q * q ), colour, clear );
	}
#endif`;
THREE.ShaderChunk.fog_pars_fragment = throughAir;
THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\n gl_FragColor.rgb = throughAir( gl_FragColor.rgb, vFogRay );\n#endif';

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xb5ccdf, 0.00124);
const cam = new THREE.PerspectiveCamera(60, 1, 0.05, 9000);
const fpvCam = new THREE.PerspectiveCamera(47, 16 / 9, 0.03, 9000);
// The small live monitors use the textured ground without individual blades.
const GRASS_LAYER = 1;
cam.layers.enable(GRASS_LAYER);

/* ---------- picture pipeline: every view is drawn in linear light to a floating-point target, then one pass adds
   lens glow, vignette and grain and develops it with the film curve ---------- */
const PIPE = (() => {
  const gl = renderer.getContext(), float = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  // Packed 32-bit colour is half the memory traffic of half floats, which matters on integrated graphics.
  const packed = !!gl.getExtension('EXT_color_buffer_float') && (gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES) || [])[0] >= 4;
  function target(w, h, { samples = 0, depth = false, readDepth = false } = {}) {
    const t = new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: float ? THREE.HalfFloatType : THREE.UnsignedByteType, samples, depthBuffer: depth, generateMipmaps: false });
    if (packed) { t.texture.format = 'RGB'; t.texture.internalFormat = 'R11F_G11F_B10F'; } // the engine hands unknown names straight to WebGL
    if (!float) { t.texture.colorSpace = THREE.SRGBColorSpace; t.texture.internalFormat = 'RGBA8'; t.isXRRenderTarget = true; } // very old devices: develop inside each material instead
    if (readDepth) t.depthTexture = new THREE.DepthTexture(t.width, t.height, THREE.UnsignedIntType);
    else renderer.properties.get(t).__ignoreDepthValues = true; // engine-private: do not copy multisampled depth nobody reads (3.7 ms on Intel)
    return t;
  }
  const corner = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const sheet = new THREE.Mesh(corner), flat = new THREE.Scene(), eye = new THREE.Camera(); sheet.frustumCulled = false; flat.add(sheet);
  const pass = (fragmentShader, uniforms, o) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vUv; uniform sampler2D src; uniform vec2 px;\n' + fragmentShader, uniforms: { src, px, ...uniforms }, depthTest: false, depthWrite: false, ...o });
  const src = { value: null }, px = { value: new THREE.Vector2() }, look = { glow: { value: null }, uBloom: { value: .05 }, uGrain: { value: .010 }, uVignette: { value: .30 }, uTime: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uDark: { value: 0 }, uDim: { value: 0 } };
  // Bloom: quarter size, three or four halvings and back. The first step weighs down single hot pixels so water glints do not flicker.
  const ring = `const vec2 I[4] = vec2[4](vec2(-1.,-1.),vec2(1.,-1.),vec2(-1.,1.),vec2(1.,1.)), O[8] = vec2[8](vec2(-2.,-2.),vec2(0.,-2.),vec2(2.,-2.),vec2(-2.,0.),vec2(2.,0.),vec2(-2.,2.),vec2(0.,2.),vec2(2.,2.));`;
  const down = [true, false].map(first => pass(`${ring}
    vec3 soft(vec3 c){ return ${first ? 'min(c,vec3(60.))/(1.+.2*max(c.r,max(c.g,c.b)))' : 'c'}; }
    void main(){ vec3 c = soft(texture2D(src,vUv).rgb)*.125; for(int i=0;i<4;i++) c += soft(texture2D(src,vUv+I[i]*px).rgb)*.125; for(int i=0;i<8;i++) c += soft(texture2D(src,vUv+O[i]*px).rgb)*(i==1||i==3||i==4||i==6?.0625:.03125);
      ${first ? 'c /= 1.-.2*min(4.,max(c.r,max(c.g,c.b)));' : ''} gl_FragColor = vec4(c,1.); }`));
  const up = pass(`${ring} void main(){ vec3 c = texture2D(src,vUv).rgb*.25; for(int i=0;i<4;i++) c += texture2D(src,vUv+I[i]*px).rgb*.0625; c += (texture2D(src,vUv+vec2(px.x,0.)).rgb+texture2D(src,vUv-vec2(px.x,0.)).rgb+texture2D(src,vUv+vec2(0.,px.y)).rgb+texture2D(src,vUv-vec2(0.,px.y)).rgb)*.125; gl_FragColor = vec4(c,.62); }`, {}, { transparent: true });
  /* Ambient occlusion at half size, for graphics cards with room to spare: how much of the sky each point loses to what
     stands close to it, from the depth picture alone. The radius grows with distance, so it works on a gimbal and on a street. */
  const deep = { depth: { value: null }, uInv: { value: new THREE.Matrix4() }, shade: { value: null } };
  const occlude = pass(`uniform sampler2D depth; uniform mat4 uInv;
    vec3 at(vec2 u){ vec4 v = uInv*vec4(vec3(u,textureLod(depth,u,0.).r)*2.-1.,1.); return v.xyz/v.w; }
    void main(){
      vec3 p = at(vUv); float far = -p.z; vec3 n = normalize(cross(dFdx(p),dFdy(p)));
      float world = clamp(far*.055,.03,1.6), reach = world/(far*uInv[1][1]*2.), turn = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, sum = 0.;
      for (int i=0;i<10;i++){ float k=(float(i)+.5)/10., a=turn+float(i)*2.39996; vec2 u=vUv+vec2(cos(a)*px.x/px.y,sin(a))*reach*sqrt(k); vec3 q=at(u)-p; float l=length(q)+1e-5; sum+=max(0.,dot(n,q)/l-.10-.0012*far/l)*smoothstep(-1.6,-.4,-l/world); }
      gl_FragColor = vec4(vec3(mix(clamp(1.-sum*.32,0.,1.),1.,smoothstep(70.,130.,far))),1.);
    }`, deep);
  const settle = pass(`uniform sampler2D depth; uniform mat4 uInv;
    float far(vec2 u){ float z=textureLod(depth,u,0.).r*2.-1.; return -(uInv[2][2]*z+uInv[3][2])/(uInv[2][3]*z+uInv[3][3]); }
    void main(){ float z=far(vUv), a=0., w=0.; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 u=vUv+(vec2(x,y)-.5)*px; float k=step(abs(far(u)-z),.03*z)+.001; a+=texture2D(src,u).r*k; w+=k; } gl_FragColor=vec4(vec3(a/w),1.); }`, deep);
  const develop = (smooth, shaded) => pass(`uniform sampler2D glow${shaded ? ', shade' : ''}; uniform float uBloom, uGrain, uVignette, uTime, uDark, uDim; uniform vec3 uTint;
    vec3 at(vec2 u){ return texture2D(src,u).rgb; }
    float tone(vec3 c){ float l = dot(c,vec3(.3,.59,.11)); return sqrt(l/(1.+l)); }
    float grain(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    void main(){
      vec3 c = at(vUv);
      ${smooth ? `{ // Edge smoothing for the tier that cannot afford multisampling, measured on developed brightness.
        float m = tone(c), a = tone(at(vUv+px*vec2(-1.,-1.))), b = tone(at(vUv+px*vec2(1.,-1.))), d = tone(at(vUv+px*vec2(-1.,1.))), e = tone(at(vUv+px));
        float lo = min(m,min(min(a,b),min(d,e))), hi = max(m,max(max(a,b),max(d,e)));
        if (hi-lo > max(.035,hi*.10)) {
          vec2 g = vec2(-((a+b)-(d+e)),(a+d)-(b+e)); g = clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+d+e)*.03125,.0078)),-6.,6.)*px;
          vec3 A = .5*(at(vUv-g*.1667)+at(vUv+g*.1667)), B = A*.5+.25*(at(vUv-g*.5)+at(vUv+g*.5)); float l = tone(B); c = l<lo||l>hi ? A : B;
        } }` : ''}
      ${shaded ? 'c *= mix(texture2D(shade,vUv).r, 1., .5*smoothstep(.12,.70,dot(c,vec3(.3,.59,.11)))); // sunlit surfaces keep most of their light' : ''}
      if (uBloom > 0.) c = mix(c, texture2D(glow,vUv).rgb, uBloom);
      vec2 q = vUv-.5; c *= uTint*(1.-uVignette*dot(q,q));
      if (uDim > 0.) { float l = dot(c,vec3(.2126,.7152,.0722)); c = mix(c, l*vec3(.92,1.,1.34), uDim*(1.-smoothstep(.008,.09,l))); } // in the last light the shadows lose their colour and turn blue
      gl_FragColor = vec4(c,1.);
      ${float ? '#include <tonemapping_fragment>\n#include <colorspace_fragment>' : ''}
      gl_FragColor.rgb *= 1.-uDark;
      vec2 p = gl_FragCoord.xy+uTime; gl_FragColor.rgb += (grain(p)+grain(p+71.7)-1.)*uGrain; // new every frame, small steps far more often than big ones
    }`, { ...look, shade: deep.shade }, { toneMapped: float });
  const crisp = develop(false), smoothed = develop(true), shaded = develop(false, true);
  const overlay = pass('void main(){ gl_FragColor = texture2D(src,vUv); }', {}, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false });
  let hdr = null, steps = [], remote = null, small = {}, ao = [], set = { msaa: 4, bloom: true, ao: false, smooth: false };
  function run(material, to) {
    sheet.material = material; if (to !== undefined) renderer.setRenderTarget(to);
    const keep = renderer.autoClear; renderer.autoClear = false; renderer.render(flat, eye); renderer.autoClear = keep;
  }
  const from = t => { src.value = t.texture; px.value.set(1 / t.width, 1 / t.height); };
  return {
    look, target, float, get hdr() { return hdr; }, get samples() { return hdr?.samples; },
    setup(options, now = true) { set = { ...set, ...options }; if (hdr && now) this.resize(hdr.width, hdr.height); },
    resize(w, h) {
      if (hdr && hdr.width === w && hdr.height === h && hdr.samples === set.msaa && !!steps.length === set.bloom && !!ao.length === set.ao) return;
      hdr?.depthTexture?.dispose(); hdr?.dispose(); [...steps, ...ao].forEach(t => t.dispose()); steps = []; ao = [];
      hdr = target(w, h, { samples: set.msaa, depth: true, readDepth: set.ao });
      if (set.ao) for (let i = 0; i < 2; i++) ao.push(new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false, generateMipmaps: false }));
      if (set.bloom) for (let i = 2; i < (modestGPU ? 5 : 6); i++) steps.push(target(w >> i, h >> i));
    },
    // Draw the world into a target: the main one, or a small one for the phone and the inset views.
    scene(camera, to = hdr) {
      renderer.setRenderTarget(to);
      // The phone, saved clips, camera-only mode and the main onboard view all share this rule.
      const onboard = camera === fpvCam || (!VIEW.dbg && APP.started &&
        ((VIEW.mode === 'fpv' && !VIEW.blend) || camera.position.distanceToSquared(drone.position) < .36));
      const leavingPilot = camera === cam && VIEW.blend?.from === 'pilot' && camera.position.distanceToSquared(VIEW.blend.pilotEye) < 1;
      if (onboard || leavingPilot) {
        const body = drone.visible, head = gimbal.visible, fork = gimbalYoke.visible, person = pilot.visible;
        if (onboard) drone.visible = gimbal.visible = gimbalYoke.visible = false;
        if (leavingPilot) pilot.visible = false;
        try { renderer.render(scene, camera); }
        finally { drone.visible = body; gimbal.visible = head; gimbalYoke.visible = fork; pilot.visible = person; }
      } else renderer.render(scene, camera);
      if (to === hdr) deep.uInv.value.copy(camera.projectionMatrixInverse);
    },
    // Develop a target into a rectangle of the canvas, in CSS pixels from the bottom left.
    show(t, x, y, w, h, glow = t === hdr) {
      glow = glow && steps.length > 0; look.uBloom.value = glow ? PIPE.bloom : 0;
      if (glow) {
        let last = t; steps.forEach((s, i) => { from(last); run(down[i ? 1 : 0], s); last = s; });
        for (let i = steps.length - 1; i > 0; i--) { from(steps[i]); run(up, steps[i - 1]); }
        look.glow.value = steps[0].texture;
      }
      const soft = t === hdr && ao.length > 0;
      if (soft) { deep.depth.value = hdr.depthTexture; from(ao[0]); run(occlude, ao[0]); from(ao[0]); run(settle, ao[1]); deep.shade.value = ao[1].texture; }
      from(t); renderer.setRenderTarget(null); renderer.setViewport(x, y, w, h); run(soft ? shaded : t === hdr && set.smooth ? smoothed : crisp);
    },
    bloom: .05,
    // One finished frame of any camera on the whole canvas.
    frame(camera) { this.scene(camera); this.show(hdr, 0, 0, innerWidth, innerHeight); },
    /* The remote is developed inside its own materials, so the phone's interface keeps its exact colours, and is then
       laid over the picture. The engine only develops inside a target it believes belongs to a headset. */
    overlayTarget(w, h) {
      const k = renderer.getPixelRatio(), W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k));
      if (!remote || remote.width !== W || remote.height !== H) { remote?.dispose(); remote = new THREE.WebGLRenderTarget(W, H, { samples: 4, generateMipmaps: false, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' }); remote.isXRRenderTarget = true; renderer.properties.get(remote).__ignoreDepthValues = true; }
      return remote;
    },
    overlay(world, camera, x, y, w, h, exposure = 1) {
      this.overlayTarget(w, h); const was = renderer.toneMappingExposure; renderer.toneMappingExposure = exposure;
      renderer.setRenderTarget(remote); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(world, camera); renderer.setClearColor(0x000000, 1);
      renderer.toneMappingExposure = was; from(remote); renderer.setRenderTarget(null); renderer.setViewport(x, y, w, h); run(overlay);
    },
    // A camera's finished picture in a corner of the canvas, or on its way to a photo or clip.
    // Each use keeps its own target: a clip and the corner view differ in size and take turns every frame.
    inset(camera, x, y, w, h, glow = false, use = 'corner') {
      const k = renderer.getPixelRatio(), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)); let t = small[use];
      if (!t || t.width !== W || t.height !== H || t.samples !== set.msaa) { t?.dispose(); t = small[use] = target(W, H, { samples: set.msaa, depth: true }); }
      this.scene(camera, t); this.show(t, x, y, w, h, glow);
    },
    release(use) { small[use]?.dispose(); delete small[use]; },
    // Shaders differ by where they draw, so link them for the target they will really use.
    async compile(world, camera, to = hdr) {
      const old = renderer.getRenderTarget(); renderer.setRenderTarget(to);
      let linked; try { linked = renderer.compileAsync(world, camera); } finally { renderer.setRenderTarget(old); }
      await linked;
    }
  };
})();
/* ---------- the sky: three photographed skies, a ridge of mountains that is relit for the hour, and the air in between ---------- */
const loader = new THREE.TextureLoader(), picture = url => loader.loadAsync(url).catch(() => loader.loadAsync(url)); // one more try on a shaky connection
const [ridgeTex, skyDay, skyGolden, skyDusk, leafTex, leafSlope, grassDetail, asphaltTex, gravelPath, pebbleTex] = await Promise.all([
  picture('files/ridge.c8c3ff4d50.webp'),   // 180 degrees of mountains, sky cut away in the alpha channel. A sharper picture with the same outline can replace it.
  picture('files/sky-day.b7f1ed0b81.webp'),
  picture('files/sky-golden.3d11154500.webp'),
  picture('files/sky-dusk.c7f8d288d3.webp'),
  picture('files/leaves.f5d1d6656f.webp'),  // sprays of leaves and needles, bark along the bottom
  picture('files/leaves-nr.8380c7644e.webp'), // their slopes
  picture('files/grass.0e3f3ca99f.webp'),
  picture('files/asphalt.68d4e83a17.webp'), // 4 m across
  picture('files/gravel.4c3c5ee59c.webp'),  // 2 m
  picture('files/pebbles.097336c980.webp')  // 2.2 m
]);
for (const t of [ridgeTex, skyDay, skyGolden, skyDusk, leafTex, asphaltTex, gravelPath, pebbleTex]) t.colorSpace = THREE.SRGBColorSpace;
ridgeTex.wrapS = THREE.RepeatWrapping;
for (const t of [skyDay, skyGolden, skyDusk]) { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
for (const t of [grassDetail, asphaltTex, gravelPath, pebbleTex]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(modestGPU ? 2 : 4, MAX_ANISO); }
leafTex.anisotropy = Math.min(modestGPU ? 2 : 4, MAX_ANISO);

/* One palette drives the sky, sun, air, foliage, water and lamps, so the whole valley changes together.
   Everything is in linear light on one scale: a white wall in the midday sun is about 1.6, sunlit grass .17.
   sun      where the key light comes from (the moon at dusk); glowAt where the sky is brightest
   sunI     strength of the key light; skyC/gndC/hemi the light from sky and ground on matt surfaces
   haze     colour of the air at a distance, glow what it adds toward the sun, fog and mist how thick it is
   rockSun, rockSky, veil   light on the painted mountains and the haze in front of them; floor the far valley floor
   probe    how strongly the pictured sky lights shiny materials, to agree with skyC on matt ones
   leaf     light on the unlit grass blades, card on the flat tree cards; lamps switches on lights; expo and tint the camera's exposure and white balance; desk tints the light on the remote */
const TOD = {
  day: { sun: [.67, .58, -.36], glowAt: [.67, .58, -.36], sunC: [1, .95, .87], sunI: 5.6, skyC: [.66, .82, 1], gndC: [.34, .36, .20], hemi: .66,
    haze: [.265, .345, .445], glow: [.18, .16, .13], fog: .5, mist: 0, rockSun: [.66, .63, .57], rockSky: [.14, .175, .225], floor: [.085, .115, .075], veil: .34, probe: [.62, .60, .57],
    leaf: [.95, .95, .90], card: [.31, .31, .30], water: 1, lamps: 0, night: 0, disc: 1, cloud: .55, expo: 2.6, grain: .010, tint: [1, 1, 1], desk: [1, 1, 1] },
  golden: { sun: [-.80, .27, -.42], glowAt: [-.80, .27, -.42], sunC: [1, .83, .65], sunI: 5.6, skyC: [.66, .78, 1], gndC: [.34, .28, .17], hemi: .66,
    haze: [.225, .215, .235], glow: [.72, .43, .19], fog: .7, mist: .0009, rockSun: [.95, .62, .40], rockSky: [.12, .15, .22], floor: [.070, .070, .050], veil: .22, probe: [.78, .80, .84],
    leaf: [.80, .64, .44], card: [.52, .41, .28], water: .72, lamps: .12, night: 0, disc: 1, cloud: .25, expo: 2.45, grain: .012, tint: [1.02, 1, .97], desk: [1.02, .88, .70] },
  dusk: { sun: [-.46, .52, -.58], glowAt: [-.88, .04, -.46], sunC: [.62, .72, 1], sunI: .55, skyC: [.56, .64, 1], gndC: [.12, .12, .16], hemi: .95,
    haze: [.105, .105, .170], glow: [.62, .26, .14], fog: .9, mist: .0006, rockSun: [.10, .065, .07], rockSky: [.055, .062, .100], floor: [.030, .033, .048], veil: .16, probe: [1.6, 1.6, 1.5],
    leaf: [.10, .115, .15], card: [.085, .098, .128], water: .16, lamps: 1, night: 1, disc: 0, cloud: 0, expo: 2.15, grain: .020, tint: [.99, .98, 1.03], desk: [.44, .47, .58] }
};
/* Downtown the walls colour the light and close off the sky, and a camera would open up for the shade. The land ends in the
   colour of the air itself (floor = haze), and the mountains stand further back in it than any tower does. */
const TOD_CITY = {
  day: { hemi: .66, fog: .65, haze: [.27, .34, .43], floor: [.215, .275, .325], veil: .58, expo: 2.4 },
  golden: { hemi: .72, fog: 1.1, gndC: [.44, .34, .24], haze: [.30, .265, .255], floor: [.245, .215, .205], veil: .52, expo: 2.75 },
  dusk: { hemi: .85, fog: 1.2, haze: [.075, .072, .115], floor: [.055, .055, .088], veil: .60, expo: 1.85 }
};
const palette = key => WORLD.city ? { ...TOD[key], ...TOD_CITY[key] } : TOD[key];
/* How each photograph lies on the sky. at: column and height (part of a quarter turn) of the sun in the picture.
   gain and lift spread its 0 to 1 colours back over the range of real light, azure cools a violet blue, warm tints it. */
const SKIES = {
  day: { tex: skyDay, at: [.5952, 48.0 / 90], gain: .84, lift: .73, azure: .45, warm: [1, 1, 1] },
  golden: { tex: skyGolden, at: [.6021, 16.3 / 90], gain: .62, lift: .60, azure: 0, warm: [1.25, .91, .57] },
  dusk: { tex: skyDusk, at: [.6040, 2.3 / 90], gain: .27, lift: .62, azure: .30, warm: [.96, .96, 1.06] }
};
const SUN_DIR = new V3(...TOD.day.sun).normalize(), GLOW_DIR = SUN_DIR.clone();
const slot = () => ({ map: { value: null }, at: { value: new THREE.Vector4() }, tone: { value: new THREE.Vector3() }, warm: { value: new V3(1, 1, 1) } }), SKY_A = slot(), SKY_B = slot();
function hangSky(slot, key) {
  const s = SKIES[key], g = new V3(...TOD[key].glowAt).normalize();
  slot.map.value = s.tex; slot.tone.value.set(s.gain, s.lift, s.azure); slot.warm.value.set(...s.warm);
  slot.at.value.set(s.at[0] - Math.atan2(g.x, -g.z) / (2 * Math.PI), s.at[1], Math.asin(g.y) / (Math.PI / 2), 0);
}
hangSky(SKY_A, 'day'); hangSky(SKY_B, 'day');
const skyUniforms = {
  ridge: { value: ridgeTex }, sunDir: { value: SUN_DIR }, glowDir: { value: GLOW_DIR }, uTime: { value: 0 }, uMix: { value: 0 },
  skyA: SKY_A.map, skyAtA: SKY_A.at, skyToneA: SKY_A.tone, skyWarmA: SKY_A.warm, skyB: SKY_B.map, skyAtB: SKY_B.at, skyToneB: SKY_B.tone, skyWarmB: SKY_B.warm,
  uHaze: { value: new V3() }, uGlow: { value: new V3() }, uSunC: { value: new V3() }, uFloor: { value: new V3() }, uRockSun: { value: new V3() }, uRockSky: { value: new V3() },
  uDisc: { value: 1 }, uNight: { value: 0 }, uVeil: { value: .1 }, uProbe: { value: new V3(1, 1, 1) }
};
/* skyRadiance(direction, detail): light arriving from anywhere around you, sky, mountains and far valley floor.
   Water, the distant ground and the far woods use it too, so everything meets on one horizon. */
const skyShader = `#ifndef SUN_DISC
  #define SUN_DISC 90.
  #endif
  uniform vec3 sunDir, glowDir, uHaze, uGlow, uSunC, uFloor, uRockSun, uRockSky; uniform float uTime, uMix, uDisc, uNight, uVeil;
  uniform sampler2D ridge, skyA, skyB; uniform vec4 skyAtA, skyAtB; uniform vec3 skyToneA, skyToneB, skyWarmA, skyWarmB;
  vec3 airColour(float s){ float q = s*s; return uHaze + uGlow*(.30*q + .55*q*q*q*q); }
  vec3 photograph(sampler2D t, vec4 at, vec3 tone, vec3 warm, float turn, float v){
    // The picture's sun sits on ours: stretch heights below it, ease back to straight overhead above it.
    v = v < at.z ? v*at.y/at.z : at.y+(v-at.z)*(1.-at.y)/(1.-at.z);
    vec3 c = textureLod(t, vec2(at.x+turn,v), 0.).rgb;
    float blue = 1.-min(1.,c.r/max(c.b,.001)); c.r *= 1.-tone.z*blue; c.g *= 1.+.12*tone.z*blue;
    c *= mix(warm, vec3(1.), min(1.,blue*1.5)); // clouds take the colour of the light, open sky stays blue
    return c*tone.x/(1.-tone.y*min(c,vec3(.99)));
  }
  vec3 skyRadiance(vec3 d, float detail){
    float h = asin(clamp(d.y,-1.,1.)), toward = dot(d,glowDir), s = max(toward,0.); vec3 air = airColour(s), valley = mix(uFloor, air, .94*exp(min(h,0.)*11.));
    if (h < -.012) return valley; // far ground, no picture needed
    float up = max(h,0.), turn = atan(d.x,-d.z)*.15915494;
    // Clouds wander a few degrees and back. Close to the sun the picture holds still, so its glow never leaves the light.
    float u = turn + .0125*sin(uTime*.01)*(1.-smoothstep(.45,.93,s)), v = up*.63661977, side_ = .30+.70*smoothstep(-.7,.85,toward);
    vec3 col = photograph(skyA,skyAtA,skyToneA,mix(vec3(1.),skyWarmA,side_),u,v);
    if (uMix > 0.) col = mix(col, photograph(skyB,skyAtB,skyToneB,mix(vec3(1.),skyWarmB,side_),u,v), uMix);
    // The sun is half a degree wide. Around it the light falls away steeply at first and then over many degrees.
    float off = max(1.-dot(d,sunDir),0.);
    col += uGlow*.34*pow(s,22.) + uSunC*uDisc*(SUN_DISC*smoothstep(-1.9e-5,-1.1e-5,-off) + 2.6/(1.+off*12000.) + .55/(1.+off*500.));
    col = mix(col, air, .50*exp(-up*13.));
    // The range is drawn twice around the circle, taller to the north, and sinks a little as you climb.
    float rise = (h + min(cameraPosition.y/7000.,.05))/(.2067*(.94+.17*cos((turn-.03)*6.2831853))) + .0238;
    if (rise < 1.) {
      vec2 q = vec2(turn*2.+.31, max(rise,.004)); vec4 r = textureLod(ridge,q,detail);
      // Whole slopes that are bright in the picture face left. Light them again for where the sun really stands, and leave
      // the fine detail of the rock alone.
      float l = dot(textureLod(ridge,q,3.).rgb,vec3(.21,.72,.07)), m = dot(textureLod(ridge,q,6.).rgb,vec3(.21,.72,.07));
      vec2 a = normalize(d.xz), b = normalize(glowDir.xz); float side = clamp((l-m)/(m+.03)*1.2,-1.,1.);
      float lit = clamp(.52 - .36*dot(a,b) + .42*side*(b.x*a.y-b.y*a.x), 0., 1.3);
      vec3 rock = r.rgb*(uRockSky + uRockSun*lit)*1.5;
      col = mix(col, mix(rock, air, uVeil+.36*exp(-up*17.)), r.a);
    }
    if (h < 0.) col = mix(col, valley, smoothstep(0.,.012,-h));
    return col;
  }`;
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyUniforms,
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `${skyShader}
  varying vec3 vDir; uniform vec3 uProbe;
  float grain(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  void main(){
    vec3 dir = normalize(vDir);
    vec3 col = skyRadiance(dir, max(0.,log2(length(fwidth(dir))*1000.)));
    if (uNight > .01 && dir.y > .22) { // sparse stars, only where the last light has gone
      vec2 cell = vec2(atan(dir.x,-dir.z)*64., asin(dir.y)*78.), id = floor(cell), f = fract(cell)-.5;
      float r = fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);
      vec2 o = vec2(fract(r*91.7),fract(r*37.3))*.6-.3;
      float star = smoothstep(-.085,.0,-length(f-o))*step(.88,r)*(.65+.35*sin(uTime*(1.+3.*r)+r*50.));
      col += vec3(.80,.88,1.)*star*uNight*smoothstep(.22,.75,dir.y)*(.25+.9*fract(r*17.))*(1.-smoothstep(-.2,.6,dot(dir,glowDir)));
    }
    // The packed target has few steps in the blues: a touch of noise keeps the gradient smooth.
    col *= 1. + .030*(grain(gl_FragCoord.xy+311.)-.5);
    gl_FragColor = vec4(col*uProbe,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
  side: THREE.BackSide, depthWrite: false, fog: false
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), skyMat);
sky.frustumCulled = false; sky.renderOrder = 1000;
scene.add(sky);
/* ---------- packed models (.m3d): made by tools/pack_model.py from Blender's export ----------
   Positions, normals and picture coordinates are stored as small whole numbers, each as the difference from the one before,
   low bytes first, and squeezed. A packed mesh can be opened offline or streamed from the host. */
function inflateByHand(z) { // for phones that lack DecompressionStream
  let p = 2, bits = 0, hold = 0, o = 0, out = new Uint8Array(1 << 20);
  const take = n => { while (bits < n) { if (p >= z.length) throw Error('Truncated model'); hold |= z[p++] << bits; bits += 8; } const v = hold & (1 << n) - 1; hold >>>= n; bits -= n; return v; };
  const tree = lens => { const c = new Uint16Array(16), at = new Uint16Array(16), s = new Uint16Array(lens.length); for (const l of lens) c[l]++; c[0] = 0; for (let i = 1; i < 16; i++) at[i] = at[i - 1] + c[i - 1]; lens.forEach((l, i) => { if (l) s[at[l]++] = i; }); return { c, s }; };
  const next = t => { let code = 0, first = 0, i = 0; for (let l = 1; l <= 15; l++) { code |= take(1); const n = t.c[l]; if (code - n < first) return t.s[i + code - first]; i += n; first = first + n << 1; code <<= 1; } throw Error('Invalid model code'); };
  const put = b => { if (o >= 32 * 1024 * 1024) throw Error('Model too large'); if (o === out.length) { const w = new Uint8Array(o * 2); w.set(out); out = w; } out[o++] = b; };
  for (let last = 0; !last;) {
    last = take(1); const type = take(2);
    if (type === 3) throw Error('Invalid model block');
    if (!type) { bits = hold = 0; const n = z[p] | z[p + 1] << 8; p += 4; if (p + n > z.length) throw Error('Incomplete model'); for (let i = 0; i < n; i++) put(z[p++]); continue; }
    let L, D;
    if (type === 1) { L = tree(Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); D = tree(Array(30).fill(5)); }
    else {
      const nl = take(5) + 257, nd = take(5) + 1, nc = take(4) + 4, k = Array(19).fill(0); for (let i = 0; i < nc; i++) k[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = take(3);
      const t = tree(k), l = []; while (l.length < nl + nd) { const v = next(t); if (v < 16) l.push(v); else { const w = v === 16 ? l.at(-1) : 0; for (let i = v === 16 ? 3 + take(2) : v === 17 ? 3 + take(3) : 11 + take(7); i > 0; i--) l.push(w); } }
      L = tree(l.slice(0, nl)); D = tree(l.slice(nl));
    }
    for (let v; (v = next(L)) !== 256;) {
      if (v < 256) { put(v); continue; }
      v -= 257; const e = v < 8 || v === 28 ? 0 : (v >> 2) - 1, len = v === 28 ? 258 : v < 8 ? v + 3 : ((4 + (v & 3)) << e) + 3 + take(e), d = next(D), f = d < 4 ? 0 : (d >> 1) - 1, far = d < 4 ? d + 1 : ((2 + (d & 1)) << f) + 1 + take(f);
      if (far > o || d > 29 || v > 28) throw Error('Invalid model reference');
      for (let i = 0; i < len; i++) put(out[o - far]);
    }
  }
  return out.subarray(0, o);
}
async function unpackFile(url) {
  if (url.startsWith('data:')) return unpackModel(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0)));
  // Retry a missing or incomplete transfer once. A 404 page is not model data.
  const fetchModel = async () => {
    const response = await fetch(url);
    if (!response.ok) throw Error('Model request failed (' + response.status + ')');
    return unpackModel(new Uint8Array(await response.arrayBuffer()));
  };
  return fetchModel().catch(fetchModel);
}
async function unpackModel(z) {
  if (z.length < 8 || z[0] !== 0x78) throw Error('Invalid model file');
  return typeof DecompressionStream === 'undefined' ? inflateByHand(z).slice() : new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
}
/* Everything big starts downloading now and is picked up further down, so no part waits for another. */
const CAR_FILES = Promise.all([unpackFile('files/cars.c6d9ee5f6f.m3d'), picture('files/cars-color.8102c45491.webp'), picture('files/cars-orm.9ac957d278.webp')])
  .catch(error => { console.warn('Traffic assets unavailable', error); return null; });
const FILES = {
  drone: unpackFile('files/drone.b38b49f227.m3d'),
  droneSheets: Promise.all([picture('files/drone-a-color.2d2ae96555.webp'), picture('files/drone-a-orm.5d5e560dd1.webp'), picture('files/drone-b-color.24557acf70.webp'), picture('files/drone-b-orm.9a9336320e.webp')]),
  remote: unpackFile('files/remote.4a82e89430.m3d'),
  remoteSheets: Promise.all([picture('files/remote-a-color.4d664b8eac.webp'), picture('files/remote-a-orm.49b17d0b25.webp'), picture('files/remote-b-color.f0a48e4578.webp'), picture('files/remote-b-orm.daffd09f82.webp')])
};
/* A baked pair of pictures: colour, and occlusion / roughness / metalness in one. */
function bakedMaterial(colour, orm, more = {}) {
  for (const t of [colour, orm]) { t.flipY = false; t.anisotropy = Math.min(8, MAX_ANISO); t.needsUpdate = true; }
  colour.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: colour, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, ...more });
  // a slightly sharper mip level than usual keeps small printed words readable
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D(map, vMapUv, -.8);'); }; m.customProgramCacheKey = () => 'baked';
  return m;
}
/* One node per Blender object, named as in Blender. mats maps Blender material names to the ones to wear here. */
async function loadModel(file, mats, other) {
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
  return { root, node: name => root.getObjectByName(name) };
}
/* ---------- lights (texel-snapped sun shadow frustum scaled by quality) ---------- */
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
{ const c = sun.shadow.camera; c.left = -55; c.right = 55; c.top = 55; c.bottom = -55; c.near = 1; c.far = 620; }
sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.022;
scene.add(sun, sun.target);
const SUN_RIGHT = new V3(0, 1, 0).cross(SUN_DIR).normalize();
const SUN_UP = new V3().crossVectors(SUN_DIR, SUN_RIGHT).normalize();
/* The aircraft has a shadow map to itself, less than a millimetre per texel, drawn every frame. It gives the airframe real
   shadows on its own arms and gimbal and a crisp outline on the pad. It stays out of the wide map, where it was five texels.
   HERO.casters.children lists what counts as the aircraft. */
const HERO = { light: new THREE.DirectionalLight(0xffffff, 0), casters: new THREE.Group() };
{
  const { light, casters } = HERO, c = light.shadow.camera, maps = renderer.shadowMap, drawMaps = maps.render.bind(maps);
  light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.00002; light.shadow.normalBias = .0006;
  c.left = c.bottom = -HERO_SPAN / 2; c.right = c.top = HERO_SPAN / 2; c.near = .1; c.far = HERO_FAR;
  scene.add(light, light.target); // after the sun: the shaders count on that order
  sun.shadow.autoUpdate = light.shadow.autoUpdate = false;
  maps.render = (lights, world, camera) => {
    if (world !== scene) return;
    if (maps.needsUpdate) {
      const shown = casters.children.filter(o => o.visible); shown.forEach(o => o.visible = false);
      sun.shadow.needsUpdate = true; drawMaps([sun], scene, camera); shown.forEach(o => o.visible = true);
    }
    if (light.shadow.needsUpdate) { // also when the aircraft itself is hidden for this view
      const gone = casters.children.filter(o => !o.visible); gone.forEach(o => o.visible = true);
      maps.needsUpdate = true; drawMaps([light], casters, camera); gone.forEach(o => o.visible = false);
    }
  };
  HERO.follow = at => { light.target.position.copy(at); light.position.copy(SUN_DIR).multiplyScalar(HERO_LIFT).add(at); light.shadow.needsUpdate = true; };
  HERO.size = n => { if (light.shadow.mapSize.x !== n) { light.shadow.mapSize.set(n, n); light.shadow.map?.dispose(); light.shadow.map = null; } };
}

/* ---------- reflections: the real surroundings, photographed from above the pad ----------
   A cube camera takes the scene around you, one face per frame so nobody notices, and the seventh step blurs it into the
   map that metal, glass, paint and plastic reflect. The sun's disc is left out, the sun light already makes that highlight. */
const ENV = { step: 7, again: false, hidden: () => [] }, MIRROR = { step: 9, cube: null, light: 1, at: new V3() };
{
  const size = 256, cube = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false }), eyes = new THREE.CubeCamera(.15, 6000, cube);
  eyes.coordinateSystem = renderer.coordinateSystem; eyes.updateCoordinateSystem(); scene.add(eyes);
  const blur = new THREE.PMREMGenerator(renderer), first = new THREE.Scene(); first.add(new THREE.Mesh(new THREE.SphereGeometry(100, 40, 20), skyMat));
  // Always the same texture, painted over. A new one would make every material look up its program again.
  // Without floating-point targets there are none, and the hemisphere light takes over by itself.
  const target = PIPE.float ? blur.fromScene(first, 0, .1, 200) : null; scene.environment = target?.texture ?? null;
  function face(i, to = cube) {
    const lake = to === MIRROR.cube, out = [...ENV.hidden(), ...(lake ? [sky, water] : [])].filter(o => o?.visible), at = sky.position.clone(), disc = skyUniforms.uDisc.value; out.forEach(o => o.visible = false);
    if (lake) eyes.position.copy(MIRROR.at); else eyes.position.set(SPOT.x, terrainH(SPOT.x, SPOT.z) + (WORLD.city ? 5 : 1.4), SPOT.z);
    eyes.updateMatrixWorld(true); sky.position.copy(eyes.position); sky.updateMatrixWorld(); skyUniforms.uDisc.value = 0; skyUniforms.uProbe.value.set(...(DAY.now || TOD.day).probe);
    // The capture uses the shadows as they are. If it redrew them, whoever is hidden for it would lose theirs in the next picture.
    const maps = renderer.shadowMap, near = HERO.light.shadow, due = [maps.needsUpdate, near.needsUpdate]; if (sun.shadow.map) maps.needsUpdate = near.needsUpdate = false;
    if (lake) renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(to, i); renderer.render(scene, eyes.children[i]); renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1);
    [maps.needsUpdate, near.needsUpdate] = due;
    skyUniforms.uDisc.value = disc; skyUniforms.uProbe.value.set(1, 1, 1); sky.position.copy(at); out.forEach(o => o.visible = true);
  }
  const finish = () => blur.fromCubemap(cube.texture, target);
  ENV.cube = cube;
  ENV.request = () => { if (!target) return; if (ENV.step < 7) ENV.again = true; else ENV.step = 0; };
  // The banks of the lake, seen once from its middle: trees, houses and masts with their light, and nothing where the sky shows.
  // The water looks up in it what each ripple mirrors. Taken again, a face per frame, whenever the light has settled.
  // Low uses sky-only water. Medium keeps the six shoreline views at half resolution.
  MIRROR.resize = tier => {
    const size = tier === 'high' ? 512 : tier === 'medium' ? 256 : 0;
    if (size === MIRROR.size) return;
    MIRROR.size = size; MIRROR.step = 9;
    waterUniforms.uBanks.value = null; waterUniforms.uBanksLight.value.set(0, 1);
    MIRROR.cube?.dispose(); MIRROR.cube = null;
    if (DAY.now) MIRROR.take();
  };
  MIRROR.take = now => { if (!target || !MIRROR.size || WORLD.city) return; MIRROR.step = 0; MIRROR.light = (DAY.now || TOD.day).water; while (now && MIRROR.step < 6) MIRROR.tick(); };
  MIRROR.tick = () => {
    if (MIRROR.step > 5 || WORLD.city) return;
    if (!MIRROR.cube) { MIRROR.cube = new THREE.WebGLCubeRenderTarget(MIRROR.size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); waterUniforms.uBanks.value = MIRROR.cube.texture; }
    MIRROR.cube.texture.generateMipmaps = MIRROR.step === 5; face(MIRROR.step++, MIRROR.cube);
    if (MIRROR.step > 5) waterUniforms.uBanksLight.value.set(1, MIRROR.light);
  };
  ENV.tick = () => { if (ENV.step > 6) return MIRROR.tick(); if (ENV.step < 6) face(ENV.step); else finish(); if (++ENV.step > 6 && ENV.again) { ENV.again = false; ENV.step = 0; } };
  ENV.now = () => { if (!target) return; for (let i = 0; i < 6; i++) face(i); finish(); ENV.step = 7; ENV.again = false; }; // behind a loading picture
  // The remote is lit like a product: a big soft box over the left shoulder, two strips that draw its edges, a low card in front.
  ENV.studio = () => {
    if (!target) return null;
    const s = new THREE.Scene(), side = THREE.DoubleSide, light = (w, h, at, v, c = [1, 1, 1]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side, color: new THREE.Color(c[0] * v, c[1] * v, c[2] * v) })); m.position.set(...at); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ gl_FragColor = vec4(mix(vec3(.10,.095,.09),vec3(.30,.32,.35),smoothstep(-.5,.9,normalize(d).y)),1.); }' })));
    light(11, 6, [-7, 10, 6], 8, [1, .985, .96]); light(1.6, 13, [12, 4, -2], 7, [.93, .97, 1]); light(1.6, 13, [-12, 3, 2], 3.5, [1, .97, .93]); light(9, 2, [0, 3, 13], 1.2);
    const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03, .1, 100).texture; p.dispose();
    s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
  };
}

/* ---------- time of day: a short timelapse sweeps the sun and every colour to the next palette ---------- */
const DAY = { key: 'day', from: null, now: null, k: 1, lamps: 0, listeners: [], bakeShade: null, shade: { value: 1 }, cloud: { value: TOD.day.cloud } };
const AIR_PLACE = { base: .0009 }; // fog per metre, thicker downtown (see places.js)
const todCopy = p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? v.slice() : v]));
function applyAir(p) {
  scene.fog.density = AIR_PLACE.base * p.fog; scene.fog.color.setRGB(...p.haze);
  AIR.set([GLOW_DIR.x, GLOW_DIR.y, GLOW_DIR.z, 0, ...p.glow, p.mist * (WORLD.city ? .4 : 1)]);
}
function applyTod(p) {
  SUN_DIR.set(...p.sun).normalize(); GLOW_DIR.set(...p.glowAt).normalize();
  SUN_RIGHT.set(0, 1, 0).cross(SUN_DIR).normalize(); SUN_UP.crossVectors(SUN_DIR, SUN_RIGHT).normalize();
  DAY.moved = true; // draw() turns the shadow map with the light
  sun.color.setRGB(...p.sunC); sun.intensity = p.sunI;
  hemi.color.setRGB(...p.skyC); hemi.groundColor.setRGB(...p.gndC); hemi.intensity = p.hemi;
  renderer.toneMappingExposure = p.expo; PIPE.look.uGrain.value = p.grain; PIPE.look.uDim.value = .42 * p.night; PIPE.look.uTint.value.set(...p.tint);
  const u = skyUniforms; u.uHaze.value.set(...p.haze); u.uGlow.value.set(...p.glow); u.uSunC.value.set(...p.sunC); u.uFloor.value.set(...p.floor);
  u.uRockSun.value.set(...p.rockSun); u.uRockSky.value.set(...p.rockSky); u.uDisc.value = p.disc; u.uNight.value = p.night; u.uVeil.value = p.veil;
  applyAir(p);
  DAY.cloud.value = p.cloud; DAY.lamps = p.lamps;
  for (const fn of DAY.listeners) fn(p);
}
function finishTod() {
  hangSky(SKY_A, DAY.key); skyUniforms.uMix.value = 0; DAY.now = todCopy(palette(DAY.key));
  applyTod(DAY.now); DAY.from = null;
  ENV.request(); MIRROR.take(); DAY.bakeShade?.();
}
function setTod(key, instant) {
  if (!TOD[key]) key = 'day';
  if (key === DAY.key && !DAY.from && DAY.now) return;
  if (DAY.from && DAY.k > .5) hangSky(SKY_A, DAY.hung); // changed again on the way: start from whichever sky is stronger
  DAY.from = todCopy(DAY.now || palette(DAY.key)); DAY.key = DAY.hung = key; DAY.k = instant ? 1 : 0; hangSky(SKY_B, key);
  if (instant) { DAY.shade.value = 1; finishTod(); }
}
function updateTod(dt) {
  if (!DAY.from) { DAY.shade.value = Math.min(1, DAY.shade.value + dt * 1.8); return; }
  DAY.k = Math.min(1, DAY.k + dt / 2.6);
  const e = DAY.k * DAY.k * (3 - 2 * DAY.k), a = DAY.from, b = palette(DAY.key), now = DAY.now ||= todCopy(a);
  for (const k in b) now[k] = Array.isArray(b[k]) ? b[k].map((v, i) => lerp(a[k][i], v, e)) : lerp(a[k], b[k], e);
  DAY.shade.value = Math.max(0, DAY.shade.value - dt * 3.2); // painted shadows fade while the sun moves
  skyUniforms.uMix.value = e; applyTod(now); renderer.shadowMap.needsUpdate = true;
  if (ENV.step > 6) ENV.request(); // reflections follow the sweep
  if (DAY.k >= 1) finishTod();
}
function sunFraming(radius) {
  const c = sun.shadow.camera;
  if (c.right === radius) return;
  c.left = c.bottom = -radius; c.right = c.top = radius;
  c.updateProjectionMatrix();
  sun.shadow.normalBias = radius < 10 ? .001 : .022;
  sun.shadow.bias = radius < 10 ? -.000006 : -.00025;
  renderer.shadowMap.needsUpdate = true;
}
let shadowHalf = 55, shadowCadence = 1, rcCadence = 1, uiCadence = 4;
/* ---------- procedural textures ---------- */
function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true, aniso = MAX_ANISO } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}
// Painted textures and the world layout share this generator. Each layout step below restarts it from a fixed
// point, so editing a texture can never move a house, a tree or the collision shape that goes with it.
let rnd = mulberry32(1337);
function speckle(g, w, h, n, cols, size = [1, 3]) {
  for (let i = 0; i < n; i++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; const s = size[0] + rnd() * (size[1] - size[0]); g.fillRect(rnd() * w, rnd() * h, s, s); }
}
function blotches(g, w, h, n, col, rmin, rmax, a) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = rmin + rnd() * (rmax - rmin);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
}
const grassTex = grassDetail.clone();
grassTex.colorSpace = THREE.SRGBColorSpace;
const lotTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#0f0'; // green: painted bays, the tar comes from the shader
  for (let i = 0; i <= 8; i++) { g.fillRect(i * 64 - 2, 0, 4, 150); g.fillRect(i * 64 - 2, h - 150, 4, 150); }
});
const gravelTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#7d7b76'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 9000, ['#8c8a85', '#6c6a66', '#9a9893', '#5d5c58'], [1, 3]);
});

/* =====================================================================
   WORLD — terrain, field, roads, buildings, trees, hazards
   Home pad at the origin; pilot stands 8 m south of it facing north (−Z).
   ===================================================================== */
// Each place owns its obstacles, landable surfaces, wires and moving parts. Switching swaps their contents.
const OBST = [], SURF = [], WIRES = [], MOVERS = [];
const apron = {};
const WORLD = { key: 'valley', city: false, store: {}, groups: {} };
function addBox(cx, cy, cz, hx, hy, hz, name, land) { const o = { k: 0, cx, cy, cz, hx, hy, hz, name, land: !!land, R: Math.hypot(hx, hz) }; OBST.push(o); if (land) SURF.push({ x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz, y: cy + hy }); return o; }
function addCyl(cx, cz, r, y0, y1, name) { const o = { k: 1, cx, cz, r, y0, y1, name, R: r }; OBST.push(o); return o; }
function addSph(cx, cy, cz, r, name) { const o = { k: 2, cx, cy, cz, r, name, R: r }; OBST.push(o); return o; }
function sdfObs(o, x, y, z) {
  if (o.k === 0) {
    const qx = Math.abs(x - o.cx) - o.hx, qy = Math.abs(y - o.cy) - o.hy, qz = Math.abs(z - o.cz) - o.hz;
    if (o.land && qx < 0 && qz < 0 && y > o.cy + o.hy - 0.05) return 99; // resting on a landable roof
    const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
    return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0);
  }
  if (o.k === 1) {
    const dr = Math.hypot(x - o.cx, z - o.cz) - o.r, dy = Math.max(o.y0 - y, y - o.y1);
    const a = Math.max(dr, 0), b = Math.max(dy, 0);
    return Math.sqrt(a * a + b * b) + Math.min(Math.max(dr, dy), 0);
  }
  return Math.hypot(x - o.cx, y - o.cy, z - o.cz) - o.r;
}
let NEAR = [];
function updateNear(x, z, range) { NEAR.length = 0; for (const o of OBST) { const dx = o.cx - x, dz = o.cz - z, R = range + o.R; if (dx * dx + dz * dz < R * R) NEAR.push(o); } }
let sdfHit = null;
function sdfNear(x, y, z) { let d = 1e9; sdfHit = null; for (const o of NEAR) { const s = sdfObs(o, x, y, z); if (s < d) { d = s; sdfHit = o; } } return d; }
function rayDist(ox, oy, oz, dx, dy, dz, max) {
  let t = 0;
  for (let i = 0; i < 50; i++) {
    const d = sdfNear(ox + dx * t, oy + dy * t, oz + dz * t);
    if (d < 0.25) return t;
    t += Math.max(d * 0.9, 0.25);
    if (t > max) return Infinity;
  }
  return Infinity;
}

/* ---------- terrain ---------- */
const LAKE = { x: 205, z: -30, rx: 72, rz: 50, level: -0.45 }, LAKESIDE = { x: 198, z: 36 };
function lakeD(x, z) { const lx = (x - LAKE.x) / LAKE.rx, lz = (z - LAKE.z) / LAKE.rz; return lx * lx + lz * lz + (vnoise(x * 0.036, z * 0.036) - .5) * .56 + (vnoise(x * .09,z * .09)-.5)*.12; }
function terrainH(x, z) {
  if (WORLD.city) return WORLD.height(x, z);
  const r = Math.hypot(x, z);
  let h = (fbm(x * 0.006 + 11.3, z * 0.006 - 7.1, 4) - 0.5) * 2.4 * smoothstep(70, 240, r);
  const m = smoothstep(370, 1120, r);
  if (m > 0) {
    const ridge = 1 - Math.abs(fbm(x*.004,z*.003,5)*2 - 1);
    h += m * (fbm(x*.002+3.7,z*.0016+1.3,5)*84 + ridge*ridge*34 - 22);
  }
  const ld = lakeD(x, z);
  if (ld < 1.5) h = lerp(h, -2.4, smoothstep(1.2, 0.78, ld));
  return h;
}
function groundAt(x, z) { let h = terrainH(x, z); for (const s of SURF) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && s.y > h) h = s.y; return h; }
function inLake(x, z) { return !WORLD.city && lakeD(x, z) < 0.93; }

// Far ground and far trees dissolve into the painted range behind them, on one horizon, also in the phone's live picture.
function mountainAir(sh, from = 700, to = 1500) {
  Object.assign(sh.uniforms, skyUniforms);
  sh.fragmentShader = skyShader + '\n' + sh.fragmentShader.replace('#include <fog_fragment>', `#include <fog_fragment>
    float metres = length(vFogRay);
    if (metres > ${from}.) gl_FragColor.rgb = mix(gl_FragColor.rgb, skyRadiance(vFogRay/metres, 1.5), smoothstep(${from}., ${to}., metres));
  `);
}
const forestAir = sh => mountainAir(sh);
/* Past the last modelled block the city goes on as low houses with gardens, drawn on the ground. Only a drone sees them.
   For a material that has mountainAir (sun direction) and sunOnGround (noise); the streets that carry traffic stay asphalt. */
const suburbs = `
  float suburbRoof(vec2 q, out float pick){ vec2 id = floor(q); pick = fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);
    vec2 size = vec2(.17+.12*fract(pick*31.),.15+.12*fract(pick*47.)), gap = abs(fract(q)-.5-.16*(fract(pick*vec2(61.,83.))-.5))-size; return step(.16,pick)*(1.-smoothstep(-.5,.5,max(gap.x,gap.y)/max(.002,length(fwidth(q))))); }
  vec3 outskirts(vec3 tar, vec2 p){
    float far = smoothstep(0.,14.,max(max(abs(p.x)-176.,-396.-p.y),p.y-108.));
    far *= smoothstep(11.,14.,abs(mod(p.x+46.,92.)-46.))*smoothstep(6.5,9.,min(abs(mod(p.y+88.,88.)-44.),abs(p.y-52.)));
    if (far <= 0.) return tar;
    vec2 grid = vec2(23.,25.), q = p/grid; float a, b, fine = length(fwidth(q));
    float roof = suburbRoof(q,a), shade = suburbRoof((p+sunDir.xz/max(sunDir.y,.3)*6.)/grid,b)*(1.-roof);
    vec3 garden = vec3(.070,.096,.040)*(.35+1.3*texture2D(patchMap,p*.047).g), tiles = mix(vec3(.17,.165,.16),mix(vec3(.27,.135,.088),vec3(.40,.375,.34),step(.62,fract(a*17.))),step(.28,fract(a*5.)))*(.85+.3*step(.5,fract(q.x)));
    float lane = 1.-smoothstep(2.5,3.5,abs(mod(p.x+23.,46.)-23.)); garden = mix(garden,vec3(.13,.13,.125),lane);
    return mix(tar, mix(mix(garden*(1.-.7*shade),tiles,roof),vec3(.128,.122,.090),smoothstep(.35,1.1,fine)), far);
  }`;
let groundMesh;
const terrainUniforms = { uSlopeDetail: { value: 1.0 } };
let terrainMat = null;
// Soft drifting cloud shadows, shared by every ground surface.
const cloudTex = canvasTex(128, 128, (g, w, h) => {
  const im = g.createImageData(w, h), wrap = (x, y) => { // blend four offsets so the tile repeats cleanly
    const u = x / w, v = y / h, n = (a, b) => fbm(a / 26 + 5, b / 26 + 9, 4);
    return lerp(lerp(n(x, y), n(x - w, y), u), lerp(n(x, y - h), n(x - w, y - h), u), v);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = smoothstep(.44, .60, wrap(x, y)) * 255, i = (y * w + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
}, { srgb: false, aniso: 1 });
// Three independent, seamless noises: lush to dry, patchiness and wear. One small texture serves every ground surface.
const patchTex = canvasTex(64, 64, (g, w, h) => {
  const im = g.createImageData(w, h);
  for (let c = 0; c < 3; c++) {
    const n = (a, b) => fbm(a / 9 + 31 * c + 7, b / 9 + 17 * c + 3, 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / h; im.data[(y * w + x) * 4 + c] = 255 * smoothstep(.18, .72, lerp(lerp(n(x, y), n(x - w, y), u), lerp(n(x, y - h), n(x - w, y - h), u), v)); }
  }
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
  g.putImageData(im, 0, 0);
}, { srgb: false, aniso: 1 });
/* Sunlight on the ground. Each world has a painted map, seen from above, of the shadows its trees and buildings throw.
   It takes over where the live shadow map around the aircraft ends, and clouds drift across everything.
   area: centre x, z and size in metres. The pictures are drawn in nature.js and city.js. */
const SHADE = { valley: { map: { value: null }, area: { value: new V3(0, 0, 880) } }, city: { map: { value: null }, area: { value: new V3(0, -145, 540) } } };
const CASTERS = { valley: [], city: [] }; // { x, z, hw, hd, h, y0, foot }: every building as boxes from y0 to h, filled as they are built; foot: it stands on the ground
function paintCasters(g, w, list, { x, y, z }) {
  const px = w / z, reach = Math.max(SUN_DIR.y, .24); g.setTransform(px, 0, 0, px, w / 2 - x * px, w / 2 - y * px); g.fillStyle = '#000';
  for (const c of list) {
    const low = (c.y0 || 0) / reach, k = c.h / reach - low, sx = -SUN_DIR.x * k, sz = -SUN_DIR.z * k, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c.x + a * c.hw - SUN_DIR.x * low, c.z + b * c.hd - SUN_DIR.z * low]);
    if (P.every(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) > z / 2)) continue;
    if (!c.y0) { g.beginPath(); P.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.fill(); }
    P.forEach(([a, b], i) => { const [e, f] = P[(i + 1) % 4]; g.beginPath(); g.moveTo(a, b); g.lineTo(e, f); g.lineTo(e + sx, f + sz); g.lineTo(a + sx, b + sz); g.fill(); });
    g.beginPath(); P.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a + sx, b + sz)); g.fill();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
/* Where a wall meets the ground less sky gets in. One skirt around every footprint, dark at the wall and gone after a metre. */
function contactSkirts(list, height, lift) {
  const pos = [], ink = [], index = [], reach = [0, .32, 1.15], dark = [.62, .30, 0];
  for (const c of list) {
    if (!c.foot) continue;
    const at = pos.length / 3, turns = [[-1, -1], [1, -1], [1, 1], [-1, 1]], ring = [];
    turns.forEach(([a, b], i) => { // along each wall every few metres, so the skirt follows sloping ground
      const [e, f] = turns[(i + 1) % 4], long = i % 2 ? c.hd : c.hw, n = Math.max(1, Math.ceil(long / 2));
      for (let k = 0; k < n; k++) { const t = k / n, nx = lerp(a, e, t), nz = lerp(b, f, t); ring.push([nx, nz, k ? (i % 2 ? Math.sign(nx) : 0) : a, k ? (i % 2 ? 0 : Math.sign(nz)) : b]); }
    });
    ring.forEach(([nx, nz, ox, oz]) => reach.forEach((r, j) => { const x = c.x + nx * c.hw + ox * r, z = c.z + nz * c.hd + oz * r; pos.push(x, height(x, z) + lift, z); ink.push(0, 0, 0, dark[j]); }));
    for (let i = 0; i < ring.length; i++) for (let j = 0; j < 2; j++) { const a = at + i * 3 + j, b = at + (i + 1) % ring.length * 3 + j; index.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const geo = new THREE.BufferGeometry().setIndex(index); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(ink, 4));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  mesh.renderOrder = 1; return mesh;
}
function sunOnGround(sh, shade = SHADE.valley) {
  Object.assign(sh.uniforms, { cloudMap: { value: cloudTex }, patchMap: { value: patchTex }, uCloud: DAY.cloud, uDrift: skyUniforms.uTime, uShade: DAY.shade, shadeMap: shade.map, uShadeArea: shade.area });
  sh.vertexShader = 'varying vec3 vTerrW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vTerrW = (instanceMatrix*vec4(position,1.)).xyz;
    #else
      vTerrW = position;
    #endif`);
  sh.fragmentShader = `#define SUN_MASK
    varying vec3 vTerrW; uniform sampler2D cloudMap, patchMap, shadeMap; uniform vec3 uShadeArea; uniform float uCloud, uShade, uDrift;
    float sunMask = 1., sunCloud = 1.;
    void sunHere() {
      vec2 q = (vTerrW.xz-uShadeArea.xy)/uShadeArea.z, rim = abs(q);
      sunMask = 1. - .94*uShade*texture2D(shadeMap,vec2(.5+q.x,.5-q.y)).a*(1.-smoothstep(.44,.495,max(rim.x,rim.y)));
      sunCloud = 1. - uCloud*texture2D(cloudMap, vTerrW.xz/430. + uDrift*vec2(.0052,.0018)).r;
    }\n` + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n sunHere();');
}
// Materials that change the engine's shader text differently must say so, or they would share one program.
const variant = (mat, key, edit) => { mat.onBeforeCompile = edit; mat.customProgramCacheKey = () => key; return mat; };
/* Grass, the same everywhere: one photograph at blade scale near the camera and larger further out, so no tile ever shows,
   coloured by the noises above. Low sun shines through the blades when you look toward it. */
const grassShader = `
  vec3 grassAt(vec2 p, float eye) {
    const mat2 turnA = mat2(.6,.8,-.8,.6)*.45; vec2 px = dFdx(p), py = dFdy(p);
    vec3 wide = texture2D(grassMap, mat2(.8,-.6,.6,.8)*p*.17).rgb, near = wide; float tuft = .5;
    if (eye < 45.) { near = textureGrad(grassMap, turnA*p, turnA*px, turnA*py).rgb; tuft = textureLod(patchMap, mat2(.6,-.8,.8,.6)*p*.41, max(0.,log2(eye*.05))).b; }
    vec3 a = texture2D(patchMap, p*.0113).rgb, b = texture2D(patchMap, mat2(.8,.6,-.6,.8)*p*.083+.37).rgb;
    float dry = clamp(.62*a.r+.38*b.r+.10,0.,1.), clump = b.g*.6+a.g*.4;
    vec3 turf = mix(near, wide, .20+.55*smoothstep(3.,16.,eye)+.25*smoothstep(25.,44.,eye));
    turf = mix(turf, vec3(.112,.142,.044), .40*smoothstep(30.,180.,eye));
    turf *= mix(vec3(.72,.90,.80), vec3(1.32,1.10,1.02), dry) * (.55+.40*clump+.36*mix(tuft,.5,smoothstep(14.,44.,eye)));
    float through = max(dot(vFogRay, air[0].xyz)/eye, 0.);
    return turf * mix(vec3(1.), vec3(1.34,1.32,1.10), through*through*through);
  }`;
function grassInto(sh) { // after the engine's fog text, whose sight line it uses
  sh.uniforms.grassMap = { value: grassTex }; sh.fragmentShader = sh.fragmentShader.replace('void main() {', () => `uniform sampler2D grassMap;${grassShader}\nvoid main() {`);
}
// Upright blades catch far more of a low sun than flat ground would.
const bladesUp = ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + .30*directionalLights[0].direction);'];
function meadowTint(x, z) { // slow changes of colour across the valley, shared by the meadow and the mown field
  const n1 = fbm(x * 0.012, z * 0.012, 3), n2 = fbm(x * 0.003 + 40, z * 0.003, 3), lush = smoothstep(0.24, 0.68, n1 * 0.66 + n2 * 0.34);
  return [lerp(.86, 1.12, lush) * lerp(.95, 1.09, n2), lerp(.90, 1.05, lush), lerp(.95, .90, lush) * lerp(1.05, .88, n2)];
}
{ // warped high-density terrain: concentrates ~3 m vertex detail near flying field & lake while spanning 4600 m vista
  const SIZE = 4600, HALF = SIZE / 2, SEG = 256;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  const warp = u => Math.sign(u) * (0.22 * Math.abs(u) + 0.78 * Math.pow(Math.abs(u), 2.2));
  for (let i = 0; i < p.count; i++) {
    const x = warp(p.getX(i) / HALF) * HALF, z = warp(p.getZ(i) / HALF) * HALF;
    p.setXYZ(i, x, terrainH(x, z), z);
    uv.setXY(i, x / SIZE + 0.5, 0.5 - z / SIZE);
  }
  geo.computeVertexNormals();
  const n = geo.attributes.normal, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), h = p.getY(i), z = p.getZ(i);
    let [r, g, b] = meadowTint(x, z);
    const m = smoothstep(30, 160, h); r = lerp(r, .92, m); g = lerp(g, .84, m); b = lerp(b, .95, m); // thinner, greyer grass higher up
    // Forest floor and undergrowth under the distant tree belts.
    const edge = smoothstep(190, 460, Math.hypot(x, z)), grove = edge * smoothstep(.28, .68, .71 * vnoise(x * .006 + 12, z * .009) + .29 * vnoise(x * .027, z * .027));
    col[i * 3] = r * (1 - .68 * grove); col[i * 3 + 1] = g * (1 - .58 * grove); col[i * 3 + 2] = b * (1 - .48 * grove);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // Grass has no useful specular, so plain diffuse shading looks the same as PBR at half the cost.
  terrainMat = variant(new THREE.MeshLambertMaterial({ vertexColors: true }), 'terrain', sh => {
    sh.uniforms.uSlopeDetail = terrainUniforms.uSlopeDetail; sh.uniforms.pebbles = { value: pebbleTex };
    sh.vertexShader = 'varying float vSteep;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSteep = 1.-normal.y;');
    sh.fragmentShader = `varying float vSteep; uniform sampler2D pebbles; uniform float uSlopeDetail;\n` + sh.fragmentShader.replace('#include <map_fragment>', `
      float eye = length(vFogRay); sunHere();
      diffuseColor.rgb *= grassAt(vTerrW.xz, eye);`).replace('#include <color_fragment>', `#include <color_fragment>
      if (uSlopeDetail > .5) {
        vec3 wear = texture2D(patchMap, vTerrW.xz*.19).rgb;
        // The bank: pebbles in a ragged band, dark where the water keeps them wet.
        float bank = (1.-smoothstep(-.34,-.06,vTerrW.y+.22*(wear.b-.5)))*(1.-smoothstep(.95,1.28,length((vTerrW.xz-vec2(${LAKE.x}.,${LAKE.z}.))/vec2(${LAKE.rx}.,${LAKE.rz}.))));
        if (bank > .01) {
          vec3 stones = textureLod(pebbles, vTerrW.xz/2.2, clamp(log2(eye*.62),0.,9.)).rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, stones*mix(.34,1.05,smoothstep(-.44,-.30,vTerrW.y)), bank);
        }
        vec3 rock = vec3(.25,.24,.225)*(.62+.76*wear.g);
        diffuseColor.rgb = mix(diffuseColor.rgb, rock, .82*smoothstep(.09,.34,vSteep+.10*(wear.r-.5)));
      }`).replace(...bladesUp);
    mountainAir(sh); sunOnGround(sh); grassInto(sh);
  });
  groundMesh = geo;
  // Drawn as 4 by 4 tiles over the same points, so the ground behind you costs nothing.
  const N = SEG / 4, line = SEG + 1;
  for (let tz = 0; tz < 4; tz++) for (let tx = 0; tx < 4; tx++) {
    const index = new Uint32Array(N * N * 6), box = new THREE.Box3(), at = new V3(); let k = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (tz * N + j) * line + tx * N + i, b = a + line; index.set([a, b, a + 1, b, b + 1, a + 1], k); k += 6; box.expandByPoint(at.fromBufferAttribute(p, a)).expandByPoint(at.fromBufferAttribute(p, b + 1)); }
    const part = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1)); for (const name in geo.attributes) part.setAttribute(name, geo.attributes[name]);
    part.boundingSphere = box.expandByScalar(4).getBoundingSphere(new THREE.Sphere());
    const tile = new THREE.Mesh(part, terrainMat); tile.receiveShadow = true;
    tile.renderOrder = 900; // after everything standing on it, so covered ground is never shaded
    scene.add(tile);
  }
}

/* terrain-conforming flat patches and ribbons (field, lots, roads) */
function terrainPatch(cx, cz, w, d, mat, yOff = 0.03, seg = 2, uvRep = [1, 1]) {
  const geo = new THREE.PlaneGeometry(w, d, Math.max(1, Math.ceil(w / seg)), Math.max(1, Math.ceil(d / seg)));
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setXYZ(i, x, terrainH(x, z) + yOff, z); uv.setXY(i, uv.getX(i) * uvRep[0], uv.getY(i) * uvRep[1]); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m); return m;
}
function ribbon(points, width, mat, vScale, yOff = 0.04) {
  const pts = [];
  for (let i = 0; i < points.length - 1; i++) { const [ax, az] = points[i], [bx, bz] = points[i + 1]; const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 4)); for (let j = 0; j < n; j++) { const t = j / n; pts.push([ax + (bx - ax) * t, az + (bz - az) * t]); } }
  pts.push(points[points.length - 1]);
  const pos = [], uv = [], idx = []; let dist = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    let dx = q[0] - o[0], dz = q[1] - o[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (i > 0) dist += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    for (const s of [-1, 1]) { const x = p[0] - dz * width / 2 * s, z = p[1] + dx * width / 2 * s; pos.push(x, terrainH(x, z) + yOff, z); uv.push(s < 0 ? 0 : 1, dist / vScale); }
    if (i < pts.length - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; scene.add(m); return m;
}
const offMat = (o) => Object.assign(o, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });

/* ---------- the flying field: mowed stripes + pitch lines (they help judge distance) ----------
   The field is the meadow, cut short. Stripes are not paint: the mower lays the blades away from you or toward you, so
   they change places as you turn. The picture stores red: mowing direction, green: chalk. */
const FIELD = { cx: 0, cz: -28, w: 72, d: 112 };
let launchTurf; // the turf around the pad once more, for the launch picture: sharp where the lens is focused, gone further back
{
  const PX = 18; // px per metre
  const tex = canvasTex(FIELD.w * PX, FIELD.d * PX, (g, w, h) => {
    for (let i = 0; i < FIELD.w / 6; i++) { g.fillStyle = i % 2 ? '#000' : '#f00'; g.fillRect(i * 6 * PX, 0, 6 * PX + 1, h); }
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = g.fillStyle = '#0f0'; g.lineWidth = 0.12 * PX;
    const m = 3 * PX; g.strokeRect(m, m, w - 2 * m, h - 2 * m);
    g.beginPath(); g.moveTo(m, h / 2); g.lineTo(w - m, h / 2); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 9 * PX, 0, Math.PI * 2); g.stroke();
    // A range ruler runs north from the home pad: ticks every 5 m, figures every 10 m.
    const homeY = h / 2 + 28 * PX; g.textAlign = 'left'; g.textBaseline = 'middle';
    for (let dz = 5; dz <= 80; dz += 5) {
      const y = homeY - dz * PX, long = dz % 10 === 0;
      g.fillRect(w / 2 - (long ? 1.3 : .6) * PX, y - 0.05 * PX, (long ? 2.6 : 1.2) * PX, 0.10 * PX);
      if (long) { g.font = `800 ${1.35 * PX}px Manrope, sans-serif`; g.fillText(dz, w / 2 + 1.75 * PX, y + .06 * PX); }
    }
    // Heading marks around the pad and a dashed taxi ring for first hovers.
    g.lineWidth = .08 * PX; g.setLineDash([.5 * PX, .42 * PX]); g.beginPath(); g.arc(w / 2, homeY, 2.6 * PX, 0, 7); g.stroke(); g.setLineDash([]);
  }, { srgb: false });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const mown = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      float eye = length(vFogRay); sunHere(); vec3 toEye = -vFogRay/eye;
      vec3 turf = grassAt(vTerrW.xz, eye), mark = texture2D(map, vMapUv).rgb, wear = texture2D(patchMap, vTerrW.xz*.23).rgb;
      vec2 rim = vec2(${FIELD.w / 2}.,${FIELD.d / 2}.) - abs(vTerrW.xz-vec2(${FIELD.cx}.,${FIELD.cz}.));
      float mown = smoothstep(.1,1.5,min(rim.x,rim.y)+.9*(wear.b-.5));
      float lay = (mark.r*2.-1.)*(.022 + .115*toEye.z);
      turf = mix(turf, mix(turf,vec3(.112,.142,.044),.25)*vec3(1.05,1.08,1.05)*(1.+lay), mown);
      // Chalk: worn thin where people walk, never quite white, grass showing through.
      float chalk = mark.g*mown*(.42+.46*smoothstep(.15,.6,wear.g))*(.72+.28*smoothstep(.03,.16,turf.g));
      diffuseColor.rgb *= mix(turf, vec3(.66,.66,.62), chalk);`).replace(...bladesUp);
    sunOnGround(sh); grassInto(sh);
  };
  const mat = variant(offMat(new THREE.MeshLambertMaterial({ map: tex, vertexColors: true })), 'field', mown);
  const patch = terrainPatch(FIELD.cx, FIELD.cz, FIELD.w, FIELD.d, mat, 0.02, 3), at = patch.geometry.attributes.position, tint = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) tint.set(meadowTint(at.getX(i), at.getZ(i)), i * 3);
  patch.geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  const near = new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), np = near.attributes.position; near.deleteAttribute('uv');
  near.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(i => [(np.getX(i) - FIELD.cx) / FIELD.w + .5, .5 - (np.getZ(i) - FIELD.cz) / FIELD.d]), 2));
  near.setAttribute('color', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(i => meadowTint(np.getX(i), np.getZ(i))), 3)); near.translate(0, terrainH(0, 0) + .02, 0);
  launchTurf = new THREE.Mesh(near, variant(new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false }), 'fieldNear', sh => {
    mown(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = 1.-smoothstep(1.5,3.9,length(vFogRay));');
  }));
  launchTurf.receiveShadow = true; launchTurf.visible = false; launchTurf.renderOrder = -5; scene.add(launchTurf);
}

/* ---------- 3D neoprene landing pads, windsock & field props ---------- */
const padTex = canvasTex(512, 512, (g, w, h) => {
  const cx = w / 2, cy = h / 2;
  g.clearRect(0, 0, w, h);
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, cx);
  gr.addColorStop(0, '#ff7d24'); gr.addColorStop(.86, '#ef6010'); gr.addColorStop(.90, '#2a2e34'); gr.addColorStop(1, '#1d2024');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, cx - 2, 0, Math.PI * 2); g.fill();
  // subtle neoprene fabric weave
  g.strokeStyle = 'rgba(0,0,0,.05)'; g.lineWidth = 1;
  for (let i = 0; i < w; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  // stitched perimeter dashed ring
  g.strokeStyle = 'rgba(235,240,245,.32)'; g.lineWidth = 2.5; g.setLineDash([7, 6]);
  g.beginPath(); g.arc(cx, cy, cx * 0.93, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
  // inner white circle + compass ticks & N/E/S/W
  g.strokeStyle = '#ffffff'; g.lineWidth = 13; g.beginPath(); g.arc(cx, cy, w * 0.36, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.78)'; g.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, r0 = w * (i % 3 === 0 ? 0.38 : 0.405), r1 = w * 0.435;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
  }
  g.fillStyle = '#fff'; g.font = '800 22px Manrope, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('N', cx, cy - w * 0.455); g.fillText('S', cx, cy + w * 0.455); g.fillText('W', cx - w * 0.455, cy); g.fillText('E', cx + w * 0.455, cy);
  // bold H
  g.fillRect(w * .365, h * .31, w * .068, h * .38); g.fillRect(w * .567, h * .31, w * .068, h * .38); g.fillRect(w * .365, h * .466, w * .27, h * .068);
});
const padTopMat = new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.78, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const padTrimMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.85, metalness: 0.05 });
const padPegMat = new THREE.MeshStandardMaterial({ color: 0x383d44, roughness: 0.55, metalness: 0.65 });
const padLampMat = new THREE.MeshStandardMaterial({ color: 0xb9ae98, emissive: 0xff8a2a, emissiveIntensity: 0, roughness: .25 });
function makePad(x, y, z, r = 0.8) {
  const grp = new THREE.Group(); grp.position.set(x, y, z);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.97, r, 0.016, 36), [padTrimMat, padTopMat, padTrimMat]);
  disc.position.y = 0.008; disc.receiveShadow = true; grp.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.985, 0.009, 8, 36), padTrimMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.014; rim.receiveShadow = true; grp.add(rim);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.01, 0.032, 8), padPegMat);
    peg.position.set(Math.cos(a) * r * 1.02, 0.016, Math.sin(a) * r * 1.02); peg.castShadow = true; grp.add(peg);
  }
  const stakes = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0085, .007, .05, 8).translate(0, .025, 0), padTrimMat, 8), caps = new THREE.InstancedMesh(new THREE.SphereGeometry(.0105, 10, 8).scale(1, .8, 1), padLampMat, 8), m = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8, px = Math.cos(a) * r * 1.138, pz = Math.sin(a) * r * 1.138; stakes.setMatrixAt(i, m.makeTranslation(px, -.012, pz)); caps.setMatrixAt(i, m.makeTranslation(px, .041, pz)); }
  stakes.castShadow = true; padStakes.add(stakes, caps); grp.add(padStakes);
  scene.add(grp); return grp;
}
// Pad, pilot mat and cones form one kit that is set up wherever you choose to fly.
const padStakes = new THREE.Group(); // eight little lights around the mat, left out of the launch close-up
const BASE = new THREE.Group(), SPOT = { x: 0, z: 0 }; scene.add(BASE);
BASE.add(makePad(0, terrainH(0, 0) + 0.024, 0, 0.58));
const PILOT = new V3(0, terrainH(0, 8), 8);
const WINDSOCK = { pivot: null, segs: [], yaw: 0, droop: -0.7 };
{ // 3D animated windsock near flying field (x = 24, z = 4) + pilot mat + safety cones
  const wx = 24, wz = 4, wb = terrainH(wx, wz);
  const mastM = new THREE.MeshStandardMaterial({ color: 0xc2c7cc, roughness: 0.35, metalness: 0.78 });
  const sockOr = new THREE.MeshStandardMaterial({ color: 0xff5a12, roughness: 0.72, side: THREE.DoubleSide });
  const sockWh = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.72, side: THREE.DoubleSide });
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0x8e918e, roughness: 0.9 }));
  foot.position.set(wx, wb + 0.08, wz); foot.castShadow = foot.receiveShadow = true; scene.add(foot);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, 4.3, 12), mastM);
  mast.position.set(wx, wb + 2.15, wz); mast.castShadow = true; scene.add(mast);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), mastM);
  cap.position.set(wx, wb + 4.32, wz); scene.add(cap);
  const piv = new THREE.Group(); piv.position.set(wx, wb + 4.18, wz); scene.add(piv); WINDSOCK.pivot = piv;
  // swivel standoff arm + metal hoop
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 8), mastM);
  arm.rotation.x = Math.PI / 2; arm.position.set(0, 0, 0.19); piv.add(arm);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 8, 20), mastM);
  hoop.position.set(0, 0, 0.38); piv.add(hoop);
  // 5 articulated orange/white fabric sleeves extending along +Z
  let parent = piv, zOff = 0.38;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group(); seg.position.set(0, 0, zOff); parent.add(seg);
    const r0 = lerp(0.22, 0.085, i / 5), r1 = lerp(0.22, 0.085, (i + 1) / 5), len = 0.34;
    const g = new THREE.CylinderGeometry(r1, r0, len, 18, 1, true);
    g.rotateX(Math.PI / 2); g.translate(0, 0, len / 2);
    const m = new THREE.Mesh(g, i % 2 === 0 ? sockOr : sockWh); m.castShadow = true; seg.add(m);
    WINDSOCK.segs.push(seg); parent = seg; zOff = len * 0.96;
  }
  addCyl(wx, wz, 0.14, wb - 1, wb + 4.4, 'the windsock mast');
  // pilot standing mat at PILOT
  const pMatTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#23272d'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 3500, ['#2b3038', '#1c2025', '#323840'], [1, 2]);
    g.strokeStyle = '#f5a524'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = 'rgba(245,165,36,.85)'; g.font = '700 32px Manrope, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('PILOT AREA', w / 2, h - 36);
  });
  const pMat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.014, 1.35), new THREE.MeshStandardMaterial({ map: pMatTex, roughness: 0.85 }));
  pMat.position.set(PILOT.x, PILOT.y + 0.008, PILOT.z); pMat.receiveShadow = true; BASE.add(pMat);
  // field safety cones framing the pilot area
  const coneBaseM = new THREE.MeshStandardMaterial({ color: 0x202328, roughness: 0.85 });
  const coneTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ff5c14'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#eef2f5'; g.fillRect(0, h * 0.28, w, h * 0.16); g.fillRect(0, h * 0.56, w, h * 0.14);
  });
  const coneM = new THREE.MeshStandardMaterial({ map: coneTex, roughness: 0.55 });
  for (const [cx, cz] of [[-3.2, 5.6], [3.2, 5.6], [-3.2, 10.2], [3.2, 10.2]]) {
    const cy = terrainH(cx, cz), cg = new THREE.Group(); cg.position.set(cx, cy, cz);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.34), coneBaseM); b.position.y = 0.02; b.castShadow = b.receiveShadow = true; cg.add(b);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.13, 0.52, 14), coneM); c.position.y = 0.29; c.castShadow = true; cg.add(c);
    BASE.add(cg);
  }
}

/* ---------- roads, paths, lots ---------- */
const ROAD_PTS = [[-900, 62], [-300, 62], [-120, 60], [120, 60], [300, 66], [900, 72]];
const SIDE_ROAD = [[-62,60],[-64,20],[-70,-10],[-82,-60],[-86,-170],[-80,-420],[-119,-570],[-128,-700],[-260,-1050]];
const roads = [{points: ROAD_PTS, width: 9}, {points: SIDE_ROAD, width: 7}];
const roadSegments = roads.flatMap(({points,width}) => points.slice(1).map(([x,z],i) => {
  const [ax,az] = points[i], dx = x-ax, dz = z-az;
  return {ax,az,dx,dz,len2:dx*dx+dz*dz,half:width/2};
}));
function nearRoad(x,z,margin) {
  return roadSegments.some(({ax,az,dx,dz,len2,half}) => {
    const t = clamp(((x-ax)*dx + (z-az)*dz)/len2,0,1);
    const u = x-ax-t*dx, v = z-az-t*dz;
    return u*u+v*v < (half+margin)**2;
  });
}
function roadZ(x) { for (let i = 0; i < ROAD_PTS.length - 1; i++) { const [ax, az] = ROAD_PTS[i], [bx, bz] = ROAD_PTS[i + 1]; if (x <= bx) return lerp(az, bz, clamp((x - ax) / (bx - ax), 0, 1)); } return 72; }
/* Asphalt with everything a road collects: polished wheel tracks, an oil line, old repairs, worn white lines and a crumbling
   edge with grit washed into the grass. Lines are drawn in the shader, so they stay crisp at any distance.
   The strip's texture coordinates are metres from the centre line and metres along it. */
const roadMaterial = (width, centreLine) => variant(offMat(new THREE.MeshLambertMaterial({ map: asphaltTex, transparent: true })), `road${width}`, sh => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
    float eye = length(vFogRay), x = vMapUv.x, along = vMapUv.y, off = abs(x); sunHere();
    vec3 tar = texture2D(map, vTerrW.xz*.25).rgb, wear = texture2D(patchMap, vTerrW.xz*.047).rgb, grit = texture2D(patchMap, vec2(x*.31,along*.083)+.5).rgb;
    tar = mix(tar, vec3(.226,.215,.205), .35*smoothstep(30.,120.,eye)) * vec3(.64,.665,.69);
    float wheels = exp(-pow((abs(off-${(width / 4).toFixed(2)})-.80)*2.6,2.)), oil = exp(-pow((off-${(width / 4).toFixed(2)})*2.2,2.));
    float px = max(.004, eye*.0011), half_ = ${(width / 2).toFixed(2)};
    tar *= (.95+.10*wear.r)*(1.+.15*wheels*(.6+.6*grit.g)-.10*oil*(.5+wear.b));
    // Here and there a rectangle has been dug up and filled with newer, darker tar.
    vec2 slab = vec2(x+half_,along)/vec2(${(width / 4).toFixed(2)},11.), id = floor(slab); float pick = fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);
    if (pick > .84) {
      vec2 size = vec2(.55,.8)+vec2(.35,2.6)*fract(pick*vec2(97.,53.)), gap = size-abs((fract(slab)-.5)*vec2(${(width / 4).toFixed(2)},11.)-vec2(.10,1.5)*(fract(pick*vec2(31.,71.))-.5)); float in_ = min(gap.x,gap.y);
      tar *= 1.-.24*smoothstep(-px,px,in_)-.18*smoothstep(.05+px,0.,abs(in_)); // sealed along the cut
    }
    float edge = smoothstep(.06+px,.06-px*.5,abs(off-half_+.62)), dash = ${centreLine ? 'smoothstep(.06+px,.06-px*.5,off)*step(fract(along/12.),.3334)' : '0.'};
    float line = max(edge,dash)*(.38+.50*smoothstep(.12,.62,grit.g))*min(1.,.12/(px*2.));
    tar = mix(tar, vec3(.62,.62,.60), line);
    // Last half metre: grit, then grass.
    float out_ = smoothstep(half_-.50,half_-.20,off+.34*(grit.b-.5)); tar = mix(tar, vec3(.25,.225,.185)*(.6+.7*wear.b), out_*.85);
    diffuseColor.rgb *= tar; diffuseColor.a = 1.-smoothstep(half_-.26,half_-.04,off+.30*(texture2D(patchMap,vTerrW.xz*.61).g-.5));`);
  mountainAir(sh); sunOnGround(sh);
});
// Cut the asphalt out of the actual terrain triangles. Sampling the height
// function independently left gaps where the distant terrain grid gets coarser.
function layRoad({points,width}, offset, mat) {
  const pos = [], uv = [], idx = [], grid = groundMesh.attributes.position;
  const stride = groundMesh.parameters.widthSegments + 1;
  function clip(poly, distance) {
    const out = [];
    let a = poly[poly.length-1];
    for (const b of poly) {
      const da = distance(a), db = distance(b);
      if ((da < 0) !== (db < 0)) out.push(a.clone().lerp(b,da/(da-db)));
      if (db >= 0) out.push(b);
      a = b;
    }
    return out;
  }
  const dirs = points.slice(1).map(([x,z],i) => new V3(x-points[i][0],0,z-points[i][1]).normalize());
  let travelled = 0;
  dirs.forEach((dir,i) => {
    const [x,z] = points[i], [ex,ez] = points[i+1];
    const start = dir.clone().add(dirs[i-1] || dir);
    const end = dir.clone().add(dirs[i+1] || dir);
    const cross = p => (p.z-z)*dir.x - (p.x-x)*dir.z;
    for (let row=0; row<stride-1; row++) {
      const r = row*stride;
      if (grid.getZ(r+stride)<Math.min(z,ez)-width || grid.getZ(r)>Math.max(z,ez)+width) continue;
      for (let col=0;col<stride-1;col++) {
        if (grid.getX(col+1)<Math.min(x,ex)-width || grid.getX(col)>Math.max(x,ex)+width) continue;
        const a = r+col, b = a+stride;
        for (const tri of [[a,b,a+1],[b,b+1,a+1]]) {
          let poly = tri.map(j => new V3().fromBufferAttribute(grid,j));
          poly = clip(poly,p => (p.x-x)*start.x+(p.z-z)*start.z);
          poly = clip(poly,p => (ex-p.x)*end.x+(ez-p.z)*end.z);
          poly = clip(poly,p => width/2-cross(p));
          poly = clip(poly,p => width/2+cross(p));
          const first = pos.length/3;
          for (const p of poly) {
            pos.push(p.x,p.y+offset,p.z);
            uv.push(cross(p), travelled+(p.x-x)*dir.x+(p.z-z)*dir.z);
          }
          for (let k=2;k<poly.length;k++) idx.push(first,first+k-1,first+k);
        }
      }
    }
    travelled += Math.hypot(ex-x,ez-z);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const strip = new THREE.Mesh(geo,mat);
  strip.receiveShadow = true; scene.add(strip);
}
layRoad(roads[0],.04,roadMaterial(9,true));
layRoad(roads[1],.03,roadMaterial(7,false));
// Garden and field paths: rolled gravel with a trodden middle and edges the grass keeps taking back.
const pathMat = variant(offMat(new THREE.MeshLambertMaterial({ map: gravelPath, transparent: true })), 'path', sh => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
    sunHere(); vec3 wear = texture2D(patchMap, vTerrW.xz*.17).rgb, fringe = texture2D(patchMap, vTerrW.xz*.55).rgb; float off = abs(vMapUv.x-.5)*2.;
    vec3 grit = texture2D(map, vTerrW.xz*.5).rgb*vec3(.62,.59,.54)*(.88+.22*wear.r); grit *= 1.-.30*smoothstep(.45,1.,off);
    diffuseColor.rgb *= grit; diffuseColor.a = 1.-smoothstep(.74,.97,off+.34*(fringe.g-.5)); diffuseColor.a *= 1.-.55*smoothstep(.72,1.,fringe.b*.7+wear.g*.4);
    if (vTerrW.z < 12. && abs(vTerrW.x) < 3.) diffuseColor.a *= smoothstep(9.6,11.4,vTerrW.z+1.6*(wear.b-.5)); // peters out behind the pilot`);
  sunOnGround(sh);
});
ribbon([[0, 9.5], [0, 30], [-4, 45], [-6, 58]], 2.2, pathMat, 2.2);
ribbon([[-36, 34], [0, 34], [36, 34]], 2.2, pathMat, 2.2);
const lotMat = variant(offMat(new THREE.MeshLambertMaterial({ map: lotTex })), 'lot', sh => {
  sh.uniforms.asphalt = { value: asphaltTex };
  sh.fragmentShader = 'uniform sampler2D asphalt;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
    sunHere(); vec3 wear = texture2D(patchMap, vTerrW.xz*.06).rgb, tar = texture2D(asphalt, vTerrW.xz*.25).rgb*vec3(.68,.70,.72)*(.95+.10*wear.r);
    diffuseColor.rgb *= mix(tar, vec3(.60,.60,.58), texture2D(map,vMapUv).g*(.35+.5*smoothstep(.15,.6,wear.g)));`);
  sunOnGround(sh);
});
lotTex.repeat.set(1, 1);
terrainPatch(-108, 24, 36, 34, lotMat, 0.05, 2, [36 / 32, 1]);
// Collect static trim and street furniture in a single colored instance buffer.
const townParts = [];
const paving = { positions: [], uvs: [], indices: [] };
function townPath(...args) {
  const mesh = ribbon(...args), geo = mesh.geometry;
  const offset = paving.positions.length / 3;
  paving.positions.push(...geo.attributes.position.array);
  paving.uvs.push(...geo.attributes.uv.array);
  for (const index of geo.index.array) paving.indices.push(offset + index);
  scene.remove(mesh);
  geo.dispose();
}
function townBox(x, y, z, w, h, d, color) {
  townParts.push({ x, y, z, w, h, d, color });
}
townPath([[-177, roadZ(-177) + 5.5], [-120, 65.5], [120, 65.5], [149, roadZ(149) + 5.5]], 1.9, pathMat, 2, .06);
townPath([[-108, 40], [-108, 55.6]], 6, pathMat, 3);
townPath([[-82, -146], [-68, -146]], 4, pathMat, 2);
for (let i = 0; i < 9; i++) {
  const z = 56.4 + i * .9;
  townBox(-6, terrainH(-6, z) + .058, z, 3.6, .02, .44, 0xdad8ca);
}

/* ---------- photographed surfaces at real scale ----------
   Two files each: colour, and one that packs the surface slope (red, green) with roughness (blue), so one fetch does the
   work of three. UVs are in metres divided by the tile size: use SURF_TILE[name], so every wall and roof has the same
   sharpness whatever its size. All CC0, sources in site/photography.md. */
const SURF_TILE = { tiles: 4, slate: 3, planks: 1.8, boards: 2, plaster: 2, stone: 2.5 };
const SURF_FILE = {
  tiles: ['files/tiles.facf045cd7.webp', 'files/tiles-nr.339f88536f.webp'],       // clay and concrete roof tiles
  slate: ['files/slate.9bdffa6406.webp', 'files/slate-nr.e9dc932f5b.webp'],       // split slate or grey shingle
  planks: ['files/planks.bb317050a0.webp', 'files/planks-nr.856d14e8d6.webp'],    // brown log siding, boards run along u
  boards: ['files/boards.553db5d6b4.webp', 'files/boards-nr.238832d0d9.webp'],    // weathered planks, boards run along u
  plaster: ['files/plaster.da145e4bd6.webp', 'files/plaster-nr.55c565d2e2.webp'],
  stone: ['files/stone.0c63017723.webp', 'files/stone-nr.530c79713f.webp']
};
const SURF_LOOK = { list: [], detail: true };
function surfaceMaps(files) { // colour first; the second file is optional
  const set = (t, srgb) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, MAX_ANISO); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; };
  return files.map((f, i) => set(loader.load(f), !i));
}
const surfMaps = {};
/* A lit material from a packed pair. tint multiplies the photograph (values above 1 are fine), relief scales the bumps.
   Vertex colours are on: use them for dirt, damp, sun-bleaching and the dark under the eaves.
   matt drops highlights and reflections, which lime, old wood and roof tiles hardly have, for about half the cost per pixel. */
function surface(name, { tint = [1, 1, 1], relief = 1.1, env = .55, maps = null, side = THREE.FrontSide, vertexColors = true, matt = false } = {}) {
  const [c, nr] = maps || (surfMaps[name] ||= surfaceMaps(SURF_FILE[name]));
  const m = matt ? new THREE.MeshLambertMaterial({ map: c, normalMap: nr, vertexColors, side }) : new THREE.MeshStandardMaterial({ map: c, normalMap: nr, roughness: 1, metalness: 0, vertexColors, side, envMapIntensity: env });
  m.color.setRGB(...tint); m.normalScale.setScalar(relief);
  m.onBeforeCompile = sh => {
    if (!m.normalMap) return;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'vec3 packed_ = texture2D(normalMap, vNormalMapUv).rgb; float roughnessFactor = roughness * clamp(packed_.b * 1.05, .3, 1.);')
      .replace('#include <normal_fragment_maps>', (matt ? 'vec3 packed_ = texture2D(normalMap, vNormalMapUv).rgb; ' : '') + 'vec3 mapN = vec3(packed_.rg * 2. - 1., 0.); mapN.xy *= normalScale; mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN);');
  };
  m.customProgramCacheKey = () => (matt ? 'matt-' : '') + (m.normalMap ? 'packed' : 'plain');
  SURF_LOOK.list.push([m, nr]); if (!SURF_LOOK.detail) { m.normalMap = null; m.roughness = .88; }
  return m;
}
/* Low quality keeps the photographs and drops the bumps. */
function surfaceDetail(on) {
  if (on === SURF_LOOK.detail) return;
  SURF_LOOK.detail = on;
  for (const [m, nr] of SURF_LOOK.list) { m.normalMap = on ? nr : null; m.roughness = on ? 1 : .88; m.needsUpdate = true; }
}
/* ---------- house kit: walls with real openings, roofs with real eaves, balconies, windows, gardens ----------
   Work happens in frames { o, a, b, c, lee }: an origin and three unit axes, right, up and out of the surface in front of
   you. Static parts are collected as plain numbers per neighbourhood (KIT.zone) and material and become one mesh each;
   windows, frames and shutters are instances. Colours are given as the colour a surface should have in plain daylight.
   lee describes what hangs over a wall. It darkens the wall under the eaves, and lets the shader work out where the
   roof's shadow ends when the wall is too far from the aircraft for the live shadow map. */
const KIT = (() => {
const ORIGIN = { o: [0, 0, 0], a: [1, 0, 0], b: [0, 1, 0], c: [0, 0, 1], lee: null };
const at = ({ o, a, b, c }, u, v, w = 0) => [0, 1, 2].map(i => o[i] + a[i] * u + b[i] * v + c[i] * w);
const moved = (f, u, v, w = 0) => ({ ...f, o: at(f, u, v, w) });
const spun = (f, axis, r) => { const [p, q] = { a: ['b', 'c'], b: ['c', 'a'], c: ['a', 'b'] }[axis], C = Math.cos(r), S = Math.sin(r); return { ...f, [p]: f[p].map((v, i) => v * C + f[q][i] * S), [q]: f[q].map((v, i) => v * C - f[p][i] * S) }; };
const minus = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const unit = p => { const l = Math.hypot(...p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };

const KIT = { zone: 'valley', parts: new Map(), units: {}, stamps: {}, materials: null, small: false, lamps: [], pools: [], rnd: mulberry32(90210) };
{ // materials
  const lee = (sh, extra) => { // sunlight on a wall: eaves, balcony above, passing clouds; then what weather did to it
    Object.assign(sh.uniforms, { patchMap: { value: patchTex }, cloudMap: { value: cloudTex }, uCloud: DAY.cloud, uDrift: skyUniforms.uTime, toSun: { value: SUN_DIR } });
    sh.vertexShader = `attribute vec4 roof; attribute vec2 shelf; uniform vec3 toSun; uniform sampler2D cloudMap; uniform float uCloud, uDrift; varying vec4 vLee, vSpot;\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 spot = position, out_ = normal; vec2 my = vec2(0.);
        #ifdef USE_INSTANCING
          spot = (instanceMatrix*vec4(position,1.)).xyz; out_ = normalize(mat3(instanceMatrix)*normal); my = position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        #endif
        // How far along the wall and up the light travels before it passes the edge above.
        float run = 1./max(dot(toSun,out_),.03), fall = toSun.y*run;
        vLee = vec4(roof.x+my.x+roof.w*run*(toSun.x*out_.z-toSun.z*out_.x), roof.y-my.y-roof.w*fall, roof.z, shelf.y-my.y-shelf.x*fall);
        vSpot = vec4(spot, 1.-uCloud*textureLod(cloudMap,spot.xz/430.+uDrift*vec2(.0052,.0018),0.).r); }`);
    sh.fragmentShader = `#define SUN_MASK
      varying vec4 vLee, vSpot; uniform sampler2D patchMap; float sunMask = 1., sunCloud = 1.;\n` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { float g = min(vLee.y-vLee.z*abs(vLee.x), vLee.w); sunMask = clamp(g/max(fwidth(g),.05)+.5,0.,1.); sunCloud = vSpot.w; float along = vSpot.x+vSpot.z; ${extra} }`);
  };
  const dressed = (m, key, extra = '') => { const edit = m.onBeforeCompile; m.onBeforeCompile = sh => { edit(sh); lee(sh, extra); }; m.customProgramCacheKey = () => `kit-${key}-${m.normalMap ? 1 : 0}`; return m; };
  // Timber turns orange, brown and silver in patches and long streaks. Plaster keeps rain marks, roofs grow lichen.
  const timber = `vec3 age = texture2D(patchMap, vec2(along*1.7,vSpot.y*.15+along*.05)).rgb; diffuseColor.rgb *= .74+.52*age.r;
      float grey = dot(diffuseColor.rgb,vec3(.4,.45,.15)); diffuseColor.rgb = mix(diffuseColor.rgb, grey*vec3(1.16,1.06,.95), .5*smoothstep(.35,.95,age.g));`;
  const lime = `vec3 age = texture2D(patchMap, vec2(along*.5,vSpot.y*.09)).rgb; diffuseColor.rgb *= mix(vec3(.88,.87,.845), vec3(1.04,1.035,1.03), .5*age.r+.5*age.g);`;
  const lichen = `vec3 age = texture2D(patchMap, vSpot.xz*.31).rgb; diffuseColor.rgb *= mix(vec3(.80,.80,.82), vec3(1.18,1.14,1.10), age.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17,.175,.10), .34*smoothstep(.70,.98,age.b));`;
  // Trapezoid steel sheet, a rib every 20 cm: only its slope and roughness, colour comes from the vertices.
  const ribs = canvasTex(128, 4, (g, w, h) => { const im = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { const t = (i % w) / w * 5 % 1, n = t < .10 ? .55 : t > .40 && t < .50 ? -.55 : 0; im.data.set([128 + n * 127, 128, 120, 255], i * 4); } g.putImageData(im, 0, 0); }, { srgb: false });
  KIT.materials = {
    planks: dressed(surface('planks', { tint: [.97, 1.06, .93], relief: 1.2, matt: true }), 'timber', timber), boards: dressed(surface('boards', { relief: 1.2, matt: true }), 'timber', timber),
    plaster: dressed(surface('plaster', { tint: [1.05, 1, 1.02], relief: .8, matt: true }), 'lime', lime), stone: dressed(surface('stone', { relief: 1, matt: true }), 'stone'),
    tiles: dressed(surface('tiles', { relief: 1.1, matt: true }), 'lichen', lichen), slate: dressed(surface('slate', { relief: 1.2, matt: true }), 'lichen', lichen),
    gravel: dressed(new THREE.MeshLambertMaterial({ map: gravelPath, vertexColors: true }), 'lichen', lichen),
    ribbed: dressed(surface('', { maps: [null, ribs], relief: 1, matt: true }), 'ribbed', `vec3 streak = texture2D(patchMap, vec2(along*.55,vSpot.y*.045)).rgb; diffuseColor.rgb *= mix(vec3(.80,.78,.74), vec3(1.05), .5*streak.r+.5*streak.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20,.12,.07), .30*smoothstep(.80,1.,streak.b));`),
    trim: dressed(new THREE.MeshLambertMaterial({ vertexColors: true }), 'trim'),
    metal: dressed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .55, envMapIntensity: .95 }), 'metal'),
    lamp: new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: .5, emissive: 0xffc27a, emissiveIntensity: 0, vertexColors: true }),
    flora: new THREE.MeshLambertMaterial({ map: surfaceMaps(['files/village.074b66ca9b.webp'])[0], vertexColors: true, alphaTest: .5, side: THREE.DoubleSide }),
    unit: dressed(new THREE.MeshLambertMaterial({ vertexColors: true }), 'trim')
  };
  KIT.materials.flora.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n reflectedLight.directDiffuse += diffuseColor.rgb*.09*directionalLights[0].color;'); }; // petals and leaves let some light through
  DAY.listeners.push(p => { KIT.materials.lamp.emissiveIntensity = p.lamps * 3.2; });

  /* Glass over a room. The room is not modelled: the shader follows the sight line through the pane to curtains, walls,
     floor and a lamp, so near windows show depth as you fly past. Every window has its own seed: 40 percent are lit at
     night, curtains differ, and each casement hangs a little out of true, which is why real windows never mirror alike.
     pane: width, height, seed, kind (0 home, 1 leaded church glass, 2 large shop glazing, 3 dusty barn). */
  const uRoom = KIT.room = { value: new V3(.1, 0, 60) }; // daylight inside, lamps, and how far the modelled casements reach
  DAY.listeners.push(p => uRoom.value.set(p.hemi * (p.skyC[0] + p.skyC[1] + p.skyC[2]) * .055, p.lamps, uRoom.value.z));
  const glass = dressed(new THREE.MeshStandardMaterial({ roughness: .05, envMapIntensity: 1.9 }), 'pane'), base = glass.onBeforeCompile;
  glass.onBeforeCompile = sh => {
    base(sh); sh.uniforms.uRoom = uRoom;
    sh.vertexShader = 'attribute vec4 pane; varying vec4 vPane; varying vec3 vSight, vWood; varying vec2 vOn; attribute vec3 wood;\n' + sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      vPane = pane; vWood = wood; vOn = position.xy*pane.xy; { vec3 s = (instanceMatrix*vec4(position,1.)).xyz-cameraPosition; vSight = vec3(dot(s,normalize(instanceMatrix[0].xyz)),dot(s,normalize(instanceMatrix[1].xyz)),dot(s,normalize(instanceMatrix[2].xyz))); }`);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', () => `varying vec4 vPane; varying vec3 vSight, vWood; varying vec2 vOn; uniform vec3 uRoom; vec3 room = vec3(0.);
      float hash(float n) { return fract(sin(vPane.z*91.7+n*37.31)*4375.85); }
      void lookInside(inout vec4 diffuseColor) {
        vec2 half_ = vPane.xy*.5, in_ = vSight.xy/max(-vSight.z,.18*length(vSight)); float day = uRoom.x, night = uRoom.y; vec3 cloth = vec3(0.);
        if (vPane.w > .5 && vPane.w < 1.5) { // small diamonds in lead, some of them tinted
          vec2 d = vec2(vOn.x+vOn.y,vOn.x-vOn.y)*5.2, f = abs(fract(d)-.5); float px = max(fwidth(d.x),fwidth(d.y)), lead = smoothstep(.44-px,.46+px*.3,max(f.x,f.y))*min(1.,.3/px), hue = fract(sin(dot(floor(d),vec2(12.9,78.2)))*437.5);
          vec3 tint = hue < .10 ? vec3(.55,.16,.08) : hue < .18 ? vec3(.12,.26,.42) : hue < .26 ? vec3(.62,.44,.12) : vec3(.44,.47,.38);
          room = tint*(1.-.9*lead)*(day*.42+night*.55); diffuseColor.rgb = vec3(.02); return;
        }
        float big = step(1.5,vPane.w)*step(vPane.w,2.5), barn = step(2.5,vPane.w), lit = step(hash(1.), mix(.42,.62,big))*night*(1.-barn);
        // Walls, floor and ceiling of a room with the window somewhere in its front wall.
        vec3 lo = vec3(-1.2-1.2*hash(2.),-half_.y-mix(.95,.1,big),-3.2-1.5*big), hi = vec3(1.2+1.2*hash(3.),half_.y+.55,0.); lo.x -= big*2.; hi.x += big*2.;
        vec3 ray = vec3(in_,-1.), from_ = vec3(vOn,0.), wall = (mix(lo,hi,step(0.,ray))-from_)/ray; float t = min(wall.x,min(wall.y,wall.z)); vec3 hit = from_+ray*t;
        float side = t == wall.y ? (ray.y > 0. ? 1.15 : .45) : t == wall.x ? .8 : 1.; vec3 paint_ = mix(vec3(.62,.52,.38),vec3(.50,.47,.42),hash(4.));
        if (t != wall.y && hit.y < lo.y+.95+.8*step(.55,fract(hit.x*.41+hash(5.)))*step(t,wall.z+.01)) paint_ *= vec3(.34,.25,.18); // furniture along the walls
        if (big > .5 && t == wall.z) { vec2 f = vec2(fract(hit.x*.62+hash(9.)),(hit.y-lo.y)/(hi.y-lo.y)); paint_ *= f.y < .36 ? .55 : step(.18,f.x)*step(f.x,.72)*step(.52,f.y)*step(f.y,.80) > .5 ? .35+1.1*fract(sin(floor(hit.x*.62+hash(9.))*77.)*43.) : 1.; } // panelling and pictures
        vec3 lamp = vec3(mix(mix(lo.x,hi.x,.5),(floor(hit.x/1.9)+.5)*1.9,big),hi.y-.55,lo.z*.45); float away = dot(hit-lamp,hit-lamp);
        room = paint_*side*(day*.75/(1.+.55*t*t) + lit*vec3(1.75,.90,.34)*1.5/(.7+away)) * (1.-.75*barn);
        room += lit*vec3(3.2,2.,1.)*(1.-smoothstep(.10,.16,length(cross(normalize(ray),lamp-from_))))*(1.-big*.4); // the lamp itself
        if (vPane.w < .5) { // curtains hang just behind the glass
          vec2 q = vOn+in_*.07; float k = hash(6.), fold = .74+.26*sin(q.x*62.+3.*sin(q.y*2.+k*9.)), across = abs(q.x)/half_.x, up = q.y/half_.y, on;
          if (k < .42) on = step(.46+.30*smoothstep(-.9,.5,-up)*step(.2,k)+.02*sin(q.x*62.),across);            // drawn to the sides
          else if (k < .62) { on = step(up,-.02+.03*sin(q.x*40.))*.92; fold *= .86+.14*step(.5,fract(q.x*19.)); } // half curtain on a rod
          else if (k < .80) { on = .62; fold = .85+.15*sin(q.x*48.+2.*sin(q.y)); }                               // sheer, right across
          else on = step(.15+.9*hash(7.),up*.5+.5)*.95;                                                         // blind, part way down
          vec3 linen = mix(vec3(.74,.70,.60),vec3(.66,.60,.52),hash(8.)); cloth = linen*on*fold;
          room = room*(1.-on) + cloth*(lit*vec3(1.45,.76,.29)*.85); diffuseColor.rgb = cloth*.36+vec3(.003);
        } else diffuseColor.rgb = vec3(.012+.10*barn*texture2D(patchMap,vOn*.6).g);
        float edge = min(half_.x-abs(vOn.x),half_.y-abs(vOn.y)); room *= .35+.65*smoothstep(0.,.10,edge); diffuseColor.rgb *= .45+.55*smoothstep(0.,.10,edge);
      }
      void farBars(inout vec4 diffuseColor) { // beyond the reach of the modelled casements
        float eye = length(vFogRay); if (eye < uRoom.z*.8 || vPane.w > .5) return; vec2 half_ = vPane.xy*.5, a = abs(vOn); float px = eye*.0009, on = max(smoothstep(-px,px,a.x-half_.x+.056), smoothstep(-px,px,a.y-half_.y+.056));
        on = max(on, max(smoothstep(px,-px,a.x-.044), .8*smoothstep(px,-px,abs(a.y-half_.y*.33)-.011)*min(1.,.02/px))); on *= smoothstep(uRoom.z*.8,uRoom.z*.92,eye); diffuseColor.rgb = mix(diffuseColor.rgb, vWood*.62, on); room *= 1.-on; // .62: the reflection setting of the glass is higher
      }
      void main() {`).replace('#include <color_fragment>', '#include <color_fragment>\n lookInside(diffuseColor);\n farBars(diffuseColor);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += room;')
        .replace('#include <normal_fragment_maps>', `{ float leaf_ = vPane.w > 1.5 ? floor(vOn.x/1.4) : step(0.,vOn.x); vec3 n = inverseTransformDirection(normal,viewMatrix), a = vec3(n.z,0.,-n.x);
          normal = normalize(normal+(viewMatrix*vec4(a*(hash(11.+leaf_)-.5)*.030+vec3(0.,(hash(17.+leaf_)-.5)*.024,0.)+a*.004*sin(vOn.y*9.+hash(3.)*6.),0.)).xyz); }`);
  };
  KIT.materials.glass = glass;
}

/* ---------- drawing ---------- */
const MEAN = { gravel: [.413, .396, .338], planks: [.120, .074, .044], boards: [.081, .059, .044], plaster: [.410, .367, .351], tiles: [.254, .186, .129], slate: [.288, .248, .187], stone: [.273, .228, .148] };
const SCALE = { ...SURF_TILE, gravel: 2, ribbed: 1, planks: 2.7, tiles: 3.5 }; // logs 20 cm high, roof tiles 32 cm wide
const CALM = { planks: .34, boards: .26, tiles: .22 }; // the film curve adds colour of its own
const inkOf = {}; // '#rrggbb' as a surface should look -> multiplier for its photograph
const ink = (k, hex) => inkOf[k + hex] ||= new THREE.Color(hex).toArray().map((v, i, c) => lerp(v, c[0] * .4 + c[1] * .45 + c[2] * .15, CALM[k] || 0) / (MEAN[k]?.[i] || 1));
const PLAIN = [1, 1, 1], tinted = (k, hex, by = 1) => { const c = Array.isArray(hex) ? hex : hex ? ink(k, hex) : PLAIN; return by === 1 ? c : c.map(v => v * by); };
const vary = (amount = .12) => 1 + (KIT.rnd() - .5) * 2 * amount;
const fine = draw => { const was = KIT.small; KIT.small = true; draw(); KIT.small = was; }; // small things nobody can make out from far away
function bucket(k) { const key = `${KIT.zone}/${KIT.small ? 'fine ' : ''}${k}`; if (!KIT.parts.has(key)) KIT.parts.set(key, { k, zone: KIT.zone, fine: KIT.small, p: [], n: [], u: [], c: [], r: [], s: [], i: [] }); return KIT.parts.get(key); }
function leeAt(lee, P) { // [along, below the roof edge, its slope, its reach], [reach of a balcony above, height to it]
  if (!lee) return [0, 99, 0, 0, 0, 99, 1];
  const d = minus(P, lee.o), u = dot(d, lee.a), y = d[1], deck = lee.decks.reduce((n, s) => s.y - y > .02 && s.y - y < n.y && Math.abs(u - s.u) < s.half + .01 ? { y: s.y - y, dep: s.dep } : n, { y: 99, dep: 0 });
  const roof = (lee.top - lee.k * Math.abs(u) - y) / 1.7, sky = 1 - lee.dim * (1 - clamp(roof, 0, 1) ** .8), shelf = .58 + .42 * clamp(deck.y / 1.7, 0, 1), ground = .70 + .30 * clamp(y / .8, 0, 1);
  return [u, lee.edge - lee.k * Math.abs(u) - y, lee.k, lee.over, deck.dep, deck.y, sky * shelf * ground];
}
function vertex(b, f, P, N, uv, shade, tint) {
  const l = leeAt(f.lee, P), s = shade * l[6]; b.p.push(P[0], P[1], P[2]); b.n.push(N[0], N[1], N[2]); b.u.push(uv[0], uv[1]); b.c.push(tint[0] * s, tint[1] * s, tint[2] * s);
  b.r.push(l[0], f.inset ? -99 : l[1], l[2], l[3]); b.s.push(l[4], l[5]); return b.p.length / 3 - 1; // inset: the sides of an opening, taken as shaded when far away
}
/* Four corners: start, along, up, far. shade darkens each of them. */
function quad(k, f, P, uv, tint, shade = [1, 1, 1, 1], N = unit(cross(minus(P[1], P[0]), minus(P[2], P[0])))) {
  const b = bucket(k), i = P.map((p, j) => vertex(b, f, p, N, uv[j], shade[j], tint)); b.i.push(i[0], i[1], i[2], i[2], i[1], i[3]);
}
// Rectangle in the plane of a frame, texture in metres. turn lays the boards the other way.
function sheet(k, f, u0, u1, v0, v1, w, hex, { shade, turn = false, by = 1 } = {}) {
  const T = SCALE[k] || 1, m = (u, v) => turn ? [v / T, u / T] : [u / T, v / T];
  quad(k, f, [at(f, u0, v0, w), at(f, u1, v0, w), at(f, u0, v1, w), at(f, u1, v1, w)], [m(u0, v0), m(u1, v0), m(u0, v1), m(u1, v1)], tinted(k, hex, by), shade);
}
/* Box centred at u, v, w. Wood grain follows its longest side and stays within one board of the photograph.
   skip leaves out faces nobody sees: letters a b c for the positive sides, A B C for the negative ones. */
function box(k, f, u, v, w, su, sv, sw, hex, { by = 1, skip = '', shade = 1 } = {}) {
  const o = at(f, u, v, w), t = tinted(k, hex, by), T = SCALE[k] || 1, r = KIT.rnd, off = r(), row = (r() * 8 | 0);
  const { a, b, c } = f, neg = p => [-p[0], -p[1], -p[2]];
  for (const [name, n, sn, e, se, g, sg] of [['c', c, sw, a, su, b, sv], ['C', neg(c), sw, neg(a), su, b, sv], ['a', a, su, neg(c), sw, b, sv], ['A', neg(a), su, c, sw, b, sv], ['b', b, sv, a, su, neg(c), sw], ['B', neg(b), sv, a, su, c, sw]]) {
    if (skip.includes(name)) continue;
    const s = [0, 1, 2].map(i => o[i] + n[i] * sn / 2 - e[i] * se / 2 - g[i] * sg / 2), along = s.map((q, i) => q + e[i] * se), up = s.map((q, i) => q + g[i] * sg), far = along.map((q, i) => q + g[i] * sg);
    const wide = se >= sg, W = Math.min(se, sg), uv = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => {
      const x = i * se / T, y = j * sg / T, l = wide ? x : y, q = wide ? y : x;
      if (k === 'boards') return [(W <= .22 ? .0605 + .1113 * row + (.1113 - W / T) / 2 : off) + q, off + l];
      if (k === 'planks') return [off + l, (W / T <= .077 ? .961 - .0769 * (row + 1) + (.0769 - W / T) / 2 : off) + q];
      return [off + x, off + y];
    });
    const dn = shade * (name === 'B' && f.b[1] > .9 ? .6 : 1); quad(k, f, [s, along, up, far], uv, t, [dn, dn, dn, dn], n);
  }
}
/* A turned shape around the up axis of a frame: profile of [radius, height]. */
function lathe(k, f, profile, n, hex, { by = 1, shade = () => 1, from = 0, sweep = Math.PI * 2 } = {}) {
  const b = bucket(k), t = tinted(k, hex, by), T = SCALE[k] || 1; let run = 0;
  for (let j = 1; j < profile.length; j++) {
    const [r0, y0] = profile[j - 1], [r1, y1] = profile[j], len = Math.hypot(r1 - r0, y1 - y0), nr = (y1 - y0) / len, ny = (r0 - r1) / len, first = b.p.length / 3;
    for (let i = 0; i <= n; i++) { const q = from + i / n * sweep, x = Math.cos(q), z = -Math.sin(q), d = [0, 1, 2].map(m => f.a[m] * x + f.c[m] * z), N = d.map((v, m) => v * nr + f.b[m] * ny), wide = Math.max(r0, r1) * sweep * i / n / T; vertex(b, f, at(f, x * r0, y0, z * r0), N, k === 'planks' ? [run / T, wide] : [wide, run / T], shade(y0), t); vertex(b, f, at(f, x * r1, y1, z * r1), N, k === 'planks' ? [(run + len) / T, wide] : [wide, (run + len) / T], shade(y1), t); }
    for (let i = 0; i < n; i++) { const p = first + i * 2; if (r0 > 0) b.i.push(p, p + 2, p + 1); if (r1 > 0) b.i.push(p + 1, p + 2, p + 3); } run += len;
  }
}
// Round bar between two points; closed ends if caps.
function rod(k, P, Q, r0, r1, n, hex, o = {}) {
  const b = unit(minus(Q, P)), L = Math.hypot(...minus(Q, P)), a = unit(cross(Math.abs(b[1]) > .9 ? [0, 0, 1] : [0, 1, 0], b)), c = cross(a, b), f = { o: P, a, b, c, lee: o.lee || null };
  lathe(k, f, o.caps ? [[0, 0], [r0, 0], [r1, L], [0, L]] : [[r0, 0], [r1, L]], n, hex, o);
}
/* Leaves and flowers from the atlas: 0, 1 red geraniums (upright, hanging), 2 leaves, 3 pink, 4 vine, 5 lavender, 6 daisies, 7 grass.
   The normal leans up and outward so sun rolls over the whole bank instead of each card. */
function card(f, u, v, w, size, tall, cell, { by = 1, low = .55, N, tint = PLAIN } = {}) {
  const x = (cell % 4) * .25 + .004, y = .75 - (cell >> 2) * .25 + .004, e = .242, d = size / 2, n = N || unit([0, 1, 2].map(i => f.b[i] * .75 + f.c[i] * .65)), flip = KIT.rnd() < .5 ? [e, 0] : [0, e];
  quad('flora', { ...f, lee: null }, [at(f, u - d, v, w), at(f, u + d, v, w), at(f, u - d, v + tall, w), at(f, u + d, v + tall, w)], [[x + flip[0], y], [x + flip[1], y], [x + flip[0], y + e], [x + flip[1], y + e]], tint.map(t => t * by), [low, low, 1, 1], n);
}

/* ---------- windows ---------- */
function stamp(name, f, u, v, w, sx, sy, tint, pane) {
  const P = at(f, u, v, w), l = leeAt(f.lee, P), list = KIT.units[name] ||= { m: [], c: [], r: [], s: [], pane: [] };
  list.m.push(f.a[0] * sx, f.a[1] * sx, f.a[2] * sx, 0, f.b[0] * sy, f.b[1] * sy, f.b[2] * sy, 0, ...f.c, 0, ...P, 1); list.c.push(...tint.map(t => t * l[6])); list.r.push(l[0], l[1], l[2], l[3]); list.s.push(l[4], l[5]); if (pane) list.pane.push(...pane);
}
function cast(draw) { // builds one shape at the origin, to be stamped many times
  const zone = KIT.zone; KIT.zone = 'shape'; draw(); const b = KIT.parts.get('shape/unit'); KIT.parts.delete('shape/unit'); KIT.zone = zone;
  const g = new THREE.BufferGeometry(); for (const [n, q, s] of [['position', b.p, 3], ['normal', b.n, 3], ['color', b.c, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(q, s)); return g.setIndex(b.i);
}
const CASEMENT = [.92, 1.16];
{
  const [w, h] = CASEMENT, bar = (u, v, su, sv, d = .055, y = 1) => box('unit', ORIGIN, u, v, d / 2, su, sv, d, null, { skip: 'C', by: y });
  KIT.stamps.casement = cast(() => { for (const s of [-1, 1]) { bar(s * (w / 2 - .028), 0, .056, h); bar(0, s * (h / 2 - .028), w, .056); bar(s * .215, h * .165, .37, .022, .03, .92); bar(s * .215, -h * .165, .37, .022, .03, .92); } bar(0, 0, .088, h, .068, 1.04); });
  KIT.stamps.frame = cast(() => { for (const s of [-1, 1]) bar(s * .53, 0, .14, h + .06, .05); bar(0, h / 2 + .08, 1.32, .15, .06); bar(0, -h / 2 - .06, 1.38, .09, .085, .9); });
  KIT.stamps.shutter = cast(() => { for (const s of [-1, 1]) { bar(s * .205, 0, .06, 1.2, .034); bar(0, s * .56, .35, .08, .034); } bar(0, .02, .35, .06, .034); box('unit', ORIGIN, 0, 0, .006, .36, 1.1, .008, null, { skip: 'CabAB', by: .42 }); for (let i = 0; i < 14; i++) { const y = -.49 + i * .0755; if (Math.abs(y - .02) > .045) quad('unit', ORIGIN, [[-.178, y - .024, .030], [.178, y - .024, .030], [-.178, y + .040, .010], [.178, y + .040, .010]], [[0, 0], [0, 0], [0, 0], [0, 0]], PLAIN, [1.05, 1.05, .72, .72]); } });
}
const glassOn = (f, u, v, w, h, out, kind = 0, wood = PLAIN) => stamp('glass', f, u, v, out, w, h, wood, [w, h, KIT.rnd() * 97, kind]);
/* The hole in the wall, seen from outside: a list of points, anticlockwise. in_ draws a splayed opening closer together. */
function outline({ u, y, w, h, arch }, in_ = 0) {
  const r = w / 2 - in_, y0 = y + in_, y1 = y + h - (arch ? w / 2 : in_), P = [[u - r, y0], [u + r, y0], [u + r, y1]];
  if (arch) for (let i = 1; i < 10; i++) P.push([u + r * Math.cos(i * Math.PI / 10), y1 + r * Math.sin(i * Math.PI / 10)]);
  P.push([u - r, y1]); return P;
}
function reveal(k, f, hole, out, depth, hex, splay = 0) {
  const P = outline(hole), Q = outline(hole, splay), T = SCALE[k] || 1; let run = 0; f = { ...f, inset: true };
  P.forEach((p, i) => { const n = (i + 1) % P.length, q = P[n], L = Math.hypot(q[0] - p[0], q[1] - p[1]), up = Math.max(0, (q[0] - p[0]) / L), dn = Math.max(0, (p[0] - q[0]) / L), s = .80 + .15 * up - .34 * dn;
    quad(k, f, [at(f, ...p, out), at(f, ...q, out), at(f, ...Q[i], out - depth), at(f, ...Q[n], out - depth)], [[run / T, 0], [(run + L) / T, 0], [run / T, depth / T], [(run + L) / T, depth / T]], tinted(k, hex), [s, s, s * .62, s * .62]); run += L; });
}
/* A stretch of wall from y0 up to top, a height or a function of u, with openings cut out of it. */
function wall(k, f, u0, u1, y0, top, holes, out, hex, { step = 1.1 } = {}) {
  const topAt = typeof top === 'function' ? top : () => top, headAt = (h, u) => h.arch ? h.y + h.h - h.w / 2 + Math.sqrt(Math.max(0, (h.w / 2) ** 2 - (u - h.u) ** 2)) : h.y + h.h, cuts = [u0, u1];
  if (typeof top === 'function') cuts.push(0); for (const s of f.lee?.decks || []) cuts.push(s.u - s.half, s.u + s.half);
  for (const h of holes) { cuts.push(h.u - h.w / 2, h.u + h.w / 2); if (h.arch) for (let i = 1; i < 10; i++) cuts.push(h.u - h.w / 2 * Math.cos(i * Math.PI / 10)); }
  const us = cuts.filter(u => u > u0 - 1e-6 && u < u1 + 1e-6).sort((p, q) => p - q), T = SCALE[k] || 1, t = tinted(k, hex);
  const piece = (a, b, la, lb, ha, hb) => { const n = Math.max(1, Math.ceil((Math.max(ha - la, hb - lb)) / step)); if (ha - la < .003 && hb - lb < .003) return;
    for (let i = 0; i < n; i++) { const p = [lerp(la, ha, i / n), lerp(lb, hb, i / n), lerp(la, ha, (i + 1) / n), lerp(lb, hb, (i + 1) / n)]; quad(k, f, [at(f, a, p[0], out), at(f, b, p[1], out), at(f, a, p[2], out), at(f, b, p[3], out)], [[a / T, p[0] / T], [b / T, p[1] / T], [a / T, p[2] / T], [b / T, p[3] / T]], t, undefined, f.c); } };
  for (let i = 1; i < us.length; i++) {
    const a = us[i - 1], b = us[i]; if (b - a < .002) continue; let la = y0, lb = y0;
    for (const h of holes.filter(h => Math.abs((a + b) / 2 - h.u) < h.w / 2).sort((p, q) => p.y - q.y)) { piece(a, b, la, lb, h.y, h.y); la = headAt(h, a); lb = headAt(h, b); }
    piece(a, b, la, lb, topAt(a), topAt(b));
  }
}
/* What fills an opening: glass, casement, sill and, by style, a timber frame, shutters or painted stonework. */
function fill(k, f, hole, out, { wood = '#7a5230', depth = .16, frame = null, shutters = null, paint = false, sill = '#a9a498', wallInk, ajar = 0 } = {}) {
  const { u, y, w, h } = hole, m = y + h / 2, sx = w / CASEMENT[0], sy = h / CASEMENT[1], tone = tinted('trim', wood, vary(.10));
  reveal(k, f, hole, out, depth, wallInk); glassOn(f, u, m, w, h, out - depth + .012, 0, tone); stamp('casement', f, u, m, out - depth + .02, sx, sy, tone);
  if (sill) box('trim', f, u, y - .02, out + .02, w + .12, .05, .16, sill, { skip: 'C' });
  if (frame) stamp('frame', f, u, m, out - .012, sx, sy, tinted('trim', frame, vary(.08)));
  if (shutters) for (const s of [-1, 1]) stamp('shutter', spun(moved(f, u + s * (w / 2 + .255 + (frame ? .13 : .02)), m, out + .01), 'b', -s * (.03 + ajar * KIT.rnd())), 0, 0, 0, 1, sy * 1.0, tinted('trim', shutters, vary(.07)));
  if (paint) { const W = w * 1.44 / .92, H = h * 2.08 / 1.16, y0 = y - .30 * h / 1.16; quad('flora', f, [at(f, u - W / 2, y0, out + .006), at(f, u + W / 2, y0, out + .006), at(f, u - W / 2, y0 + H, out + .006), at(f, u + W / 2, y0 + H, out + .006)], [[.5, 0], [.75, 0], [.5, .359], [.75, .359]], PLAIN, [1, 1, 1, 1], f.c); }
}
/* Plank door with rails, a small light in the upper half, handle and a stone step. */
function door(k, f, hole, out, { leaf = '#6b4426', wallInk, steps = 1, depth = .2, light = true, frame = '#8c6a48' } = {}) {
  const { u, y, w, h, arch } = hole, z = out - depth; if (arch) reveal(k, f, hole, out, depth, wallInk); else reveal('boards', f, hole, out + .03, depth + .03, frame);
  box('boards', f, u, y + h / 2, z - .02, w, h, .05, leaf, { skip: 'CabAB', by: 1.05 });
  fine(() => { for (const v of [.16, 1.02, h - (arch ? .52 : .14)]) box('boards', f, u, y + v, z + .02, w - .06, .16, .035, leaf, { skip: 'C', by: .9 }); });
  if (light) { box('trim', f, u, y + 1.52, z + .015, .40, .52, .04, leaf, { skip: 'C', by: .8 }); glassOn(f, u, y + 1.52, .32, .44, z + .038); }
  if (!arch) for (const s of [-1, 1]) box('boards', f, u + s * (w / 2 + .05), y + h / 2 + .03, out + .012, .13, h + .10, .05, frame, { skip: 'C' }); if (!arch) box('boards', f, u, y + h + .06, out + .02, w + .34, .15, .07, frame, { skip: 'C' });
  fine(() => { box('metal', f, u + w / 2 - .11, y + 1.02, z + .05, .028, .20, .02, '#2c2a28'); box('metal', f, u + w / 2 - .15, y + 1.06, z + .075, .12, .022, .022, '#2c2a28'); });
  for (let i = 0; i < steps; i++) { const s = steps - i; box('stone', f, u, y - .02 - .15 * i - .15, out + .18 + .30 * i, w + .5 + .36 * i, .30, .52 + .3 * i, '#8d877c', { skip: 'B', by: 1 + .06 * s }); }
}
function lantern(f, u, y, out, pool = true) { KIT.lamps.push(at(f, u, y, out + .15)); if (pool) KIT.pools.push(moved(f, u, y - .1, out + .03)); fine(() => { box('metal', f, u, y + .16, out + .06, .03, .03, .16, '#1d1c1b'); box('metal', f, u, y + .15, out + .15, .15, .03, .15, '#1d1c1b'); box('lamp', f, u, y + .03, out + .15, .10, .18, .10, null); box('metal', f, u, y - .07, out + .15, .13, .02, .13, '#1d1c1b'); }); }

/* ---------- roofs, balconies, everything around a house ---------- */
/* H is the house frame: origin on the ground in the middle, a across, c along the ridge, front gable at -c.
   Two slopes with boarded undersides, rafters, purlins with carved ends, verge boards, gutters and ridge. */
function roof(H, { w, d, h, rise, over = 1.25, gab = over * .92, skin = 'tiles', hex = '#8a5f4a', wood = '#7a5a40', under = '#6e5138', gutter = '#5d5148', guard = true, purlins = [.5, .94], rafter = .82, caps = true }) {
  const slopes = [], pitch = Math.atan2(rise, w / 2), C = Math.cos(pitch), L = (w / 2 + over) / C, len = d + 2 * gab, lift = .24, e = over / C, slate = skin === 'slate';
  for (const q of [-1, 1]) {
    const up = [0, 1, 2].map(i => -H.a[i] * q * C + H.b[i] * Math.sin(pitch)), out = [0, 1, 2].map(i => H.a[i] * q * Math.sin(pitch) + H.b[i] * C), S = { o: at(H, q * (w / 2 + over), h + rise + lift - L * Math.sin(pitch)), a: cross(up, out), b: up, c: out, lee: null, len, L }; slopes.push(S);
    const nu = Math.max(3, Math.round(len / 3)), nv = 3, wob = (i, j) => slate && i && i < nu ? .035 * Math.sin(i * 2.3 + q) * (j / nv) - .05 * Math.sin(Math.PI * i / nu) * (j / nv) : 0, tone = Array.from({ length: (nu + 1) * (nv + 1) }, (_, i) => vary(.10) * lerp(.90, 1.04, Math.floor(i / (nu + 1)) / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const u = [i, i + 1, i, i + 1], v = [j, j, j + 1, j + 1], T = SCALE[skin]; quad(skin, S, u.map((m, n) => at(S, (m / nu - .5) * len, v[n] / nv * L, wob(m, v[n]))), u.map((m, n) => [(m / nu - .5) * len / T + q * .37, v[n] / nv * L / T]), tinted(skin, hex), u.map((m, n) => tone[v[n] * (nu + 1) + m]), out); }
    // Undersides: only the parts that stick out, lit from the ground at the edge and dark against the wall.
    const D = spun(S, 'a', Math.PI), dark = (a, b) => [a, a, b, b]; // faces down; its up axis runs back to the eave
    quad('boards', D, [at(S, len / 2, 0, -.09), at(S, -len / 2, 0, -.09), at(S, len / 2, e + .25, -.09), at(S, -len / 2, e + .25, -.09)], [[0, len / 2], [0, 0], [(e + .25) / 2, len / 2], [(e + .25) / 2, 0]], tinted('boards', under, 1.5), dark(.95, .50));
    for (const s of [-1, 1]) { const a = s * len / 2, b = s * (d / 2 - .1), P = s > 0 ? [at(S, a, 0, -.095), at(S, b, 0, -.095), at(S, a, L, -.095), at(S, b, L, -.095)] : [at(S, b, 0, -.095), at(S, a, 0, -.095), at(S, b, L, -.095), at(S, a, L, -.095)]; quad('boards', D, P, [[0, 0], [0, gab / 2], [L / 2, 0], [L / 2, gab / 2]], tinted('boards', under, 1.5), s > 0 ? [.95, .52, .85, .45] : [.52, .95, .45, .85]); }
    if (rafter) fine(() => { for (let i = 0, n = Math.round(d / rafter); i <= n; i++) box('boards', S, (i / n - .5) * (d - .3), (e + .1) / 2 + .02, -.17, .10, e + .1, .15, wood, { skip: 'cb', by: vary(.15), shade: .80 }); });
    for (const s of [-1, 1]) {
      if (rafter) box('boards', S, s * (len / 2 - .32), L / 2, -.17, .11, L - .1, .15, wood, { skip: 'cb', shade: .84, by: vary() }); // the last rafter carries the overhang
      box('boards', S, s * (len / 2 + .015), L / 2 - .01, -.09, .045, L + .06, .24, wood, { by: vary(.1) * 1.05 }); box(skin, S, s * (len / 2 - .02), L / 2, .014, .20, L + .04, .06, hex, { by: .92, skip: 'C' });
    }
    box('boards', S, 0, -.012, -.09, len, .035, .15, wood, { by: .95 });
    if (gutter) fine(() => { // half round, hung under the tile edge, with a swan neck back to the wall
      const G = { o: at(S, 0, -.085, -.06), a: S.a, b: [0, 1, 0], c: unit([out[0], 0, out[2]]), lee: null }, t = tinted('metal', gutter), ends = [-len / 2 + .05, len / 2 - .05], eave = h + rise + lift - L * Math.sin(pitch);
      for (let i = 0; i < 6; i++) for (const inside of [0, 1]) { const p = [i, i + 1].map(n => [-Math.sin(n * Math.PI / 6) * .078, -Math.cos(n * Math.PI / 6) * .078]), u = inside ? [ends[1], ends[0]] : ends; quad('metal', G, [0, 1, 2, 3].map(n => at(G, u[n % 2], ...p[n >> 1])), [[0, 0], [0, 0], [0, 0], [0, 0]], t, Array(4).fill(inside ? .35 : .9)); }
      const z = q * (d / 2 - .14), A = at(H, q * (w / 2 + over + .02), eave - .13, z), B = at(H, q * (w / 2 + .15), eave - .62, z), Z = at(H, q * (w / 2 + .15), .12, z);
      rod('metal', A, B, .045, .045, 6, gutter); rod('metal', B, Z, .045, .045, 6, gutter, { shade: () => .85 }); for (const y of [.8, 2.4, eave - 1.1]) box('metal', H, q * (w / 2 + .12), y, z, .16, .03, .12, gutter, { by: .8 });
    });
    if (guard) { const v = .85; rod('boards', at(S, -len / 2 + .3, v, .17), at(S, len / 2 - .3, v, .17), .062, .055, 7, '#6d5a48', { caps: true }); fine(() => { for (let i = 0, n = Math.round(len / 1.7); i <= n; i++) box('metal', S, (i / n - .5) * (len - 1), v - .06, .08, .03, .10, .22, '#3b3632'); }); }
    for (const t of purlins) for (const s of [-1, 1]) { const px = q * t * w / 2, py = h + rise * (1 - t) - .02, m = gab - .10; box('boards', H, px, py, s * (d / 2 + m / 2), .19, .25, m, wood, { by: vary(.12), shade: .92 }); fine(() => { box('boards', H, px, py - .20, s * (d / 2 + m * .30), .17, .17, m * .62, wood, { by: vary(.12) * .9, shade: .78 }); box('boards', H, px, py - .345, s * (d / 2 + m * .15), .15, .13, m * .32, wood, { by: .85, shade: .66 }); }); }
  }
  if (purlins.length) for (const s of [-1, 1]) { const m = gab - .10; box('boards', H, 0, h + rise - .02, s * (d / 2 + m / 2), .21, .28, m, wood, { shade: .88 }); box('boards', H, 0, h + rise - .24, s * (d / 2 + m * .3), .18, .20, m * .62, wood, { shade: .72 }); }
  const top = h + rise + lift;
  if (slate) for (const q of [-1, 1]) { const R = spun(moved(H, q * .10, top - .015, 0), 'c', -q * pitch); box('boards', R, 0, .03, 0, .26, .035, len + .04, '#8d857a', { by: vary(.06) }); }
  else if (caps) fine(() => { const n = Math.round(len / .42), r = .135; for (let i = 0; i < n; i++) { const f = spun(moved(H, 0, top - .05, (i / n - .5) * len), 'a', Math.PI / 2 + .035); lathe(skin, { ...f }, [[r, 0], [r * .92, len / n + .05]], 6, hex, { by: vary(.12), from: 0, sweep: Math.PI }); } });
  return slopes; // for whatever else stands on the roof
}
/* Solid board front with cut-outs, on joists and brackets, with an unbroken bank of flowers along the rail. */
function balcony(f, { u0, u1, y, dep = 1.15, wood = '#7c5836', posts = [], flowers = 0, holes = true, ends = [true, true], brackets = true, tall = .98 }) {
  const len = u1 - u0, m = (u0 + u1) / 2, G = { ...f, lee: null }, F = { ...f, lee: { ...f.lee, o: at(f, 0, 0, dep), over: Math.max(.05, f.lee.over - dep), decks: [], top: f.lee.top + .8 } }; // the front stands almost at the drip line
  box('boards', f, m, y - .035, dep / 2, len, .07, dep, wood, { by: .9, skip: 'C' });
  if (brackets) for (let i = 0, n = Math.max(1, Math.round(len / 1.5)); i <= n; i++) { const u = u0 + .16 + i * (len - .32) / n; box('boards', G, u, y - .17, dep / 2, .14, .19, dep + .06, wood, { by: vary(.12), shade: .62, skip: 'C' }); fine(() => box('boards', G, u, y - .34, dep * .28, .13, .16, dep * .56, wood, { shade: .5, skip: 'C' })); }
  const rail = (R, len, inner) => { // boards of slightly different age, pointed at the foot
    const n = Math.max(2, Math.round(len / .165)), s = len / n;
    for (let i = 0; i < n; i++) { const a = -len / 2 + i * s + .004, b = a + s - .002, c = (a + b) / 2, t = tinted('boards', wood, vary(.20)), g = .0605 + .1113 * (KIT.rnd() * 8 | 0), v = KIT.rnd(), U = (x, y) => [g + (x - a) / 2, v + y / 2], z = .018 + .006 * KIT.rnd();
      quad('boards', R, [at(R, a, -.06, z), at(R, b, -.06, z), at(R, a, tall - .1, z), at(R, b, tall - .1, z)], [U(a, 0), U(b, 0), U(a, .9), U(b, .9)], t, [.92, .92, 1.04, 1.04], R.c);
      quad('boards', R, [at(R, c - .02, -.17, z), at(R, c + .02, -.17, z), at(R, a, -.06, z), at(R, b, -.06, z)], [U(c, 0), U(c, 0), U(a, .1), U(b, .1)], t, [.8, .8, .92, .92], R.c);
      if (holes && i % 3 === 1 && i < n - 1) fine(() => { const k = [.012, .012, .010]; for (const [hy, hw, hh] of [[.42, .035, .10], [.56, .055, .07]]) quad('trim', R, [at(R, b - hw, hy, z + .006), at(R, b + .004, hy - hh * .7, z + .006), at(R, b + .004, hy + hh, z + .006), at(R, b + hw + .008, hy, z + .006)], [[0, 0], [0, 0], [0, 0], [0, 0]], k, undefined, R.c); }); }
    quad('boards', R, [at(R, len / 2, -.06, 0), at(R, -len / 2, -.06, 0), at(R, len / 2, tall - .1, 0), at(R, -len / 2, tall - .1, 0)], [[0, 0], [len / 2, 0], [0, .5], [len / 2, .5]], tinted('boards', wood), [.4, .4, .6, .6]);
    quad('boards', R, [at(R, -len / 2, -.06, .010), at(R, len / 2, -.06, .010), at(R, -len / 2, tall - .1, .010), at(R, len / 2, tall - .1, .010)], [[0, 0], [len / 2, 0], [0, .5], [len / 2, .5]], tinted('boards', wood), [.22, .22, .22, .22]); // darkness behind the joints
    box('boards', R, 0, tall - .035, .01, len + .05, .07, .14, wood, { by: 1.08 }); box('boards', R, 0, .045, .035, len, .09, .035, wood, { by: .9, skip: 'C' }); };
  rail(moved(F, m, y, dep), len);
  for (const s of [-1, 1]) if (ends[(s + 1) / 2]) rail(moved(spun({ ...G, o: at(G, s < 0 ? u0 : u1, y, dep / 2) }, 'b', s * Math.PI / 2), 0, 0, 0), dep);
  for (const u of posts) { const top = f.lee.top - f.lee.k * Math.abs(u) - f.lee.fall * dep - y - .05; box('boards', G, u, y + top / 2, dep - .02, .13, top, .13, wood, { shade: .8, by: vary() }); for (const s of [-1, 1]) if (u + s * .3 > u0 && u + s * .3 < u1) box('boards', spun(moved(G, u + s * .22, y + top - .26, dep - .02), 'c', s * .8), 0, 0, 0, .09, .62, .09, wood, { shade: .68 }); }
  if (flowers) geraniums(F, u0 + .1, u1 - .1, y + tall - .02, dep + .10, flowers);
}
function geraniums(f, u0, u1, y, w, kind = 1) { // kind 1 red, 2 red and pink
  const r = KIT.rnd, n = Math.round((u1 - u0) * 15), G = { ...f, lee: null };
  box('boards', G, (u0 + u1) / 2, y - .07, w + .03, u1 - u0, .15, .17, '#4d3a2a', { shade: .8 });
  for (let i = 0; i < n; i++) {
    const u = lerp(u0, u1, (i + r()) / n), hang = r() < .45, s = .34 + .16 * r(), c = r() < .16 ? 2 : kind === 2 && r() < .45 ? 3 : hang ? 1 : 0, F = spun(spun(moved(G, u, y + (hang ? -.30 : -.06) + .05 * Math.sin(u * 2.1), w + (hang ? .14 : .02) + .09 * r()), 'b', (r() - .5) * 1.5), 'a', hang ? .12 : -.35 + .5 * r());
    card(F, 0, 0, 0, s, s * .95, c, { by: (hang ? .86 : 1.05) * vary(.12), low: hang ? .5 : .72 });
  }
}
function flowerBed(f, u0, u1, w, tall = .55, cells = [5, 6, 7, 7, 2], thick = 7) { const r = KIT.rnd; for (let i = 0, n = Math.round((u1 - u0) * thick); i < n; i++) { const c = cells[r() * cells.length | 0], s = tall * (.65 + .6 * r()), F = spun(moved({ ...f, lee: null }, lerp(u0, u1, (i + r()) / n), 0, w + (r() - .5) * .34), 'b', (r() - .5) * 2.6); card(F, 0, -.04, 0, s * 1.1, c === 2 ? s * .7 : s, c, { by: vary(.18), low: .42 }); } }
// A vine or pear on a trellis: a fan of leaves flat against the wall, dense low down and ragged at the rim.
function vine(f, u, y0, y1, half, out = .06) {
  const r = KIT.rnd, G = { ...f, lee: null }, tall = y1 - y0;
  for (let i = 0, n = Math.round(tall * half * 34); i < n; i++) {
    const v = r() ** .9, wide = half * (.55 + .6 * v - .55 * v * v) * (.75 + .5 * vnoise(v * 5 + u, 3)), q = (r() * 2 - 1), x = u + q * wide, s = .26 + .20 * r();
    card(spun(spun(moved(G, x, y0 + v * tall - .1, out + .04 + .14 * r()), 'b', (r() - .5) * 1.1), 'a', -.15 + .5 * r()), 0, 0, 0, s, s, 4, { by: (.62 + .3 * r()) * (1 - .25 * Math.abs(q)), low: .66 });
  }
  for (const s of [-.8, -.4, 0, .4, .8]) rod('boards', at(f, u + s * .12, y0 - .5, out + .02), at(f, u + s * half * .9, y0 + tall * (1 - .35 * s * s), out + .02), .024, .008, 5, '#54432f');
}
/* Split logs, sawn ends out, between two stakes under a board or tin cover. */
function firewood(f, u0, u1, tall, w, dep = .42, cover = '#7d7468') {
  const r = KIT.rnd, G = { ...f, lee: null };
  for (let u = u0; u < u1 - .01; u += 1) for (let v = 0; v < tall; v += 1) { const a = Math.min(1, u1 - u), b = Math.min(1, tall - v), o = ((u * 3.7 + v) % 1 + 1) % 1; quad('flora', G, [at(G, u, v, w + dep), at(G, u + a, v, w + dep), at(G, u, v + b, w + dep), at(G, u + a, v + b, w + dep)], [[.002, .002], [.002 + .496 * a, .002], [.002, .002 + .496 * b], [.002 + .496 * a, .002 + .496 * b]], [1.02, .98, .94], v ? [1, 1, 1, 1] : [.6, .6, 1, 1], f.c); }
  for (const [u, s] of [[u0, -1], [u1, 1]]) { box('planks', G, u - s * .03, tall / 2, w + dep / 2, .06, tall, dep - .02, '#8b7355', { skip: 'C', by: .9 }); rod('boards', at(G, u + s * .06, -.1, w + dep * .8), at(G, u + s * .06, tall + .25, w + dep * .8), .04, .035, 6, '#6b5946', { caps: true }); }
  fine(() => { for (let u = u0 + .07; u < u1 - .05; u += .115) { const q = .045 + .025 * r(), y = tall + q * .35; rod('boards', at(G, u, y, w + .03), at(G, u, y, w + dep + .05 * r()), q, q, 6, r() < .5 ? '#8d7253' : '#6f5a45', { caps: true, by: vary(.15) }); } });
  if (cover) box('boards', spun(moved(G, (u0 + u1) / 2, tall + .20, w + dep / 2), 'a', .16), 0, 0, 0, u1 - u0 + .3, .03, dep + .3, cover);
}
function bench(f, u, w, len = 1.7, hex = '#8a6a48') { fine(() => { for (const s of [-1, 1]) { box('boards', f, u + s * (len / 2 - .2), .21, w, .07, .42, .36, hex, { by: .85 }); box('boards', f, u + s * (len / 2 - .2), .64, w - .19, .06, .50, .05, hex, { by: .85 }); } for (const z of [-.1, .1]) box('boards', f, u, .445, w + z, len, .045, .18, hex, { by: vary(.1) }); for (const y of [.62, .80]) box('boards', f, u, y, w - .155, len, .13, .03, hex, { by: vary(.1) }); }); }
function pot(f, u, w, r = .19, cell = 0, hex = '#a4593a') { fine(() => { const P = moved({ ...f, lee: null }, u, 0, w); lathe('trim', P, [[r * .66, 0], [r * .95, r * 1.35], [r * 1.08, r * 1.35], [r * 1.08, r * 1.62], [r * .9, r * 1.62], [0, r * 1.5]], 12, hex, { by: vary(.12), shade: y => .72 + .28 * Math.min(1, y / r) }); for (let i = 0; i < 5; i++) card(spun(spun(moved(P, 0, r * 1.35, 0), 'b', i * 1.257 + KIT.rnd()), 'a', -.18), 0, 0, r * .25, r * 3, r * 2.7, cell, { by: vary(.12), low: .6 }); }); }
function chimney(H, u, v, z, { w = .62, d = .62, tall = 1.9, hex = '#e4ddd0', k = 'plaster', cap = '#77726a' } = {}) {
  box(k, H, u, v + tall / 2, z, w, tall, d, hex, { skip: 'B' }); box('metal', H, u, v + .55, z, w + .07, .5, d + .07, '#5f5750', { skip: 'bB' }); box('trim', H, u, v + tall + .03, z, w + .16, .07, d + .16, cap);
  for (const a of [-1, 1]) for (const b of [-1, 1]) box('trim', H, u + a * (w / 2 - .08), v + tall + .17, z + b * (d / 2 - .08), .10, .22, .10, cap, { skip: 'bB' }); box('trim', H, u, v + tall + .16, z, w - .2, .2, d - .2, '#141210', { skip: 'bB' }); box('trim', H, u, v + tall + .31, z, w + .22, .06, d + .22, cap, { by: .92 });
}
/* A shed dormer on slope q (-1 left, 1 right) at z along the ridge: its flat roof runs back into the main one. */
function dormer(B, q, z, { wide = 2.1, x = B.w * .30, tall = 1.25, k = 'boards', hex, skin = 'tiles', cover, wood = '#7a5230' }) {
  const { H } = B, top = B.h + B.rise + .24, y = top - B.k * x, head = y + tall, flat = .24, x0 = (top - head - flat * x) / (B.k - flat), neg = p => p.map(v => -v), F = { o: at(H, q * x, 0, z), a: q < 0 ? H.c : neg(H.c), b: H.b, c: q < 0 ? neg(H.a) : H.a, lee: null };
  const holes = [-1, 1].map(s => ({ u: s * wide * .22, y: y + .24, w: wide * .34, h: tall - .42 })); wall(k, F, -wide / 2, wide / 2, y - .4, head, holes, 0, hex); for (const h of holes) fill(k, F, h, 0, { wallInk: hex, depth: .08, wood });
  for (const s of [-1, 1]) { const P = [at(F, s * wide / 2, y - .4), at(F, s * wide / 2, head), at(F, s * wide / 2, head + flat * (x - x0), x0 - x), at(F, s * wide / 2, y - .4 + B.k * (x - x0), x0 - x)], Q = s > 0 ? [P[0], P[3], P[1], P[2]] : [P[3], P[0], P[2], P[1]]; quad(k, F, Q, [[0, 0], [1, 0], [0, .6], [1, .6]], tinted(k, hex), [.85, .85, .85, .85]); }
  const R = { o: at(F, 0, head + .08 - flat * .38, .38), a: F.a, b: unit([0, 1, 2].map(i => F.b[i] * flat - F.c[i])), c: unit([0, 1, 2].map(i => F.b[i] + F.c[i] * flat)), lee: null }, len = Math.hypot(1, flat) * (x + .38 - x0);
  sheet(skin, R, -wide / 2 - .28, wide / 2 + .28, 0, len, .03, cover); for (const s of [-1, 1]) box('boards', R, s * (wide / 2 + .28), len / 2, -.04, .04, len, .15, wood, { by: .9 }); box('boards', R, 0, 0, -.04, wide + .6, .03, .14, wood, { by: .9 }); box('boards', R, 0, len / 2, -.06, wide + .5, len, .03, wood, { by: .8, skip: 'c' });
}
/* A house: storeys from the ground up, balconies and roof. Openings are given as [place along the wall from -1 to 1, width,
   height, sill above the storey]. Returns the frames of its four walls and two roof slopes for the finishing touches. */
function faces({ x, z, y, w, d, h, turn = false, rise = 0, over = 0, gab = over * .92 }) { // turn: the ridge runs along x
  const H = { o: [x, y, z], a: turn ? [0, 0, -1] : [1, 0, 0], b: [0, 1, 0], c: turn ? [1, 0, 0] : [0, 0, 1], lee: null }, neg = p => p.map(v => -v), k = rise / (w / 2), B = { H, h, w, d, rise, k };
  for (const [side, c, a, out, len] of [['front', neg(H.c), neg(H.a), d / 2, w], ['back', H.c, H.a, d / 2, w], ['left', neg(H.a), H.c, w / 2, d], ['right', H.a, neg(H.c), w / 2, d]]) {
    const o = H.o.map((v, i) => v + c[i] * out), end = len === w && (side === 'front' || side === 'back');
    B[side] = { o, a, b: H.b, c, len, end, side, lee: { o, a, dim: .60 * Math.min(1, over / 1.2), top: end ? h + rise + .1 : h + .1, edge: over < .05 ? 99 : end ? h + rise : h + .06 - over * k, k: end ? k : 0, over: end ? gab : over, fall: end ? 0 : k, decks: [] } };
  }
  B.sides = ['front', 'back', 'left', 'right'].map(s => B[s]); return B;
}
/* The shadow map only sees faces turned away from the sun, so a hollow house needs an inner box, seen from inside, or light
   would fall through its windows and out of the far wall. */
function core(H, w, d, h, rise = 0, y0 = -.5) {
  const t = ink('plaster', '#1c1a18'), z = [[0, 0], [1, 0], [0, 1], [1, 1]], x = w / 2 - .55, c = d / 2 - .55; H = { ...H, lee: null };
  for (const [ax, az, bx, bz] of [[-x, -c, x, -c], [x, c, -x, c], [-x, c, -x, -c], [x, -c, x, c]]) quad('plaster', H, [at(H, ax, y0, az), at(H, bx, y0, bz), at(H, ax, h, az), at(H, bx, h, bz)], z, t);
  quad('plaster', H, [at(H, -x, h, -c), at(H, x, h, -c), at(H, -x, h, c), at(H, x, h, c)], z, t);
  if (rise) for (const q of [-1, 1]) quad('plaster', H, [at(H, q * x, h, q * c), at(H, -q * x, h, q * c), at(H, 0, h + rise - .4, q * c), at(H, 0, h + rise - .4, q * c)], z, t);
}
function house({ plinth = .42, plinthInk = '#8d877b', storeys, gable, balconies = [], cover, ...at_ }) {
  const { w, d, h, rise, over = 1.25 } = at_, gab = cover.gab ?? over * .92, B = faces({ ...at_, over, gab }), { H, k, sides } = B;
  core(H, w, d, h, rise);
  for (const b of balconies) B[b.side || 'front'].lee.decks.push({ u: (b.u0 + b.u1) / 2, half: (b.u1 - b.u0) / 2, y: b.y - .07, dep: b.dep || 1.15 });
  const holesOn = (f, list, from) => (list || []).map(([t, w = CASEMENT[0], h = CASEMENT[1], sill = .92, o]) => ({ u: t * f.len / 2, w, h, y: from + sill, ...o })), low = storeys[0], ground = low.floor ?? plinth;
  if (plinth) for (const f of sides) { // the stone foot, with the doorways cut through it
    const ways = holesOn(f, low[f.side], ground).filter(q => q.door && q.y < plinth - .02); wall('stone', f, -f.len / 2 - .06, f.len / 2 + .06, -.6, plinth, ways.map(q => ({ ...q, w: q.w + .2, h: plinth - q.y, arch: false })), .06, plinthInk, { step: 2 });
    const cuts = [-f.len / 2 - .06, ...ways.flatMap(q => [q.u - q.w / 2 - .1, q.u + q.w / 2 + .1]), f.len / 2 + .06]; for (let i = 0; i < cuts.length; i += 2) box('trim', f, (cuts[i] + cuts[i + 1]) / 2, plinth + .015, .035, cuts[i + 1] - cuts[i], .035, .08, '#99948a', { skip: 'C' });
  }
  let from = plinth;
  for (const s of storeys) {
    const { to, k, hex, out = k === 'plaster' ? 0 : .05, style = {} } = s, timber = k !== 'plaster';
    for (const f of sides) {
      const holes = holesOn(f, s[f.side], s.floor ?? from);
      wall(k, f, -f.len / 2 - out, f.len / 2 + out, from, to, holes, out, hex);
      for (const q of holes) if (q.fit) q.fit(k, f, q, out, hex); else if (q.door) door(k, f, q, out, { wallInk: hex, ...q.door }); else fill(k, f, q, out, { wallInk: hex, depth: timber ? .10 : .17, ...style, ...q.style });
      if (timber && from > plinth) box('planks', f, 0, from + .02, .07, f.len + .24, .24, .20, hex, { by: .82, skip: 'C' }); // the beam the timber stands on
    }
    if (timber) for (const qa of [-1, 1]) for (const qc of [-1, 1]) {
      if (s.logs) for (let v = from + .30, i = 0; v < to - .1; v += .177, i++) box('planks', H, qa * (w / 2 + (i % 2 ? .13 : -.06)), v, qc * (d / 2 + (i % 2 ? -.06 : .13)), i % 2 ? .18 : .17, .165, i % 2 ? .17 : .18, hex, { by: vary(.16) * .8 * (v > h - 1.6 ? .7 : 1), skip: 'bB' }); // crossed log ends
      else box('boards', H, qa * (w / 2 + .01), (from + to) / 2, qc * (d / 2 + .01), .20, to - from, .20, hex, { by: .8, skip: 'bB' });
    }
    if (s.quoins) for (const f of sides) for (const q of [-1, 1]) for (let v = plinth + .06, i = 0; v < to - .3; v += .42, i++) { const l = i % 2 ? .52 : .34; box('plaster', f, q * (f.len / 2 - l / 2 + .005), v + .2, .006, l, .385, .014, s.quoins, { skip: 'CbB', by: vary(.06) }); }
    from = to;
  }
  for (const f of [B.front, B.back]) { // the gable follows the roof
    const { k: m, hex, out = .05, style = {} } = gable, holes = holesOn(f, gable[f.side], from);
    wall(m, f, -w / 2 - .02, w / 2 + .02, from, u => Math.max(from, h + rise + .12 - k * Math.abs(u)), holes, out, hex); for (const q of holes) if (q.fit) q.fit(m, f, q, out, hex); else fill(m, f, q, out, { wallInk: hex, depth: .10, ...style, ...q.style });
    if (gable.beam !== false) box('boards', f, 0, from + .02, out + .04, w + .2, .20, .16, hex, { by: .8, skip: 'C' });
  }
  for (const b of balconies) balcony(B[b.side || 'front'], b);
  B.slopes = roof(H, { w, d, h, rise, over, gab, ...cover }); return B;
}
// Field stones on poles, which kept shingles on the roof before anybody nailed them.
function stones(slopes) { fine(() => { const r = KIT.rnd; for (const S of slopes) for (const v of [.28, .55, .82]) { const y = v * S.L; rod('boards', at(S, -S.len / 2 + .3, y, .09), at(S, S.len / 2 - .3, y, .09), .05, .045, 6, '#83786a', { caps: true }); for (let u = -S.len / 2 + .6; u < S.len / 2 - .5; u += .9 + r() * .8) { const q = .13 + .08 * r(), f = spun(moved(S, u, y + .15, .02), 'a', Math.PI / 2); lathe('stone', spun(f, 'b', r() * 6), [[q * .9, 0], [q, q * .5], [q * .6, q * 1.0], [0, q * 1.1]], 6, '#8f8b84', { by: vary(.2) }); } } }); }
/* Two or three rails between round posts, following the ground. points: [x, z] corners. */
function splitRail(points, { tall = 1.08, hex = '#7b6f61' } = {}) { fine(() => {
  const r = KIT.rnd;
  for (let s = 1; s < points.length; s++) {
    const [ax, az] = points[s - 1], [bx, bz] = points[s], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.3)); let last = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = lerp(ax, bx, t) + (r() - .5) * .10, z = lerp(az, bz, t) + (r() - .5) * .10;
      const y = terrainH(x, z), top = tall + (r() - .5) * .12, lean = [(r() - .5) * .07, (r() - .5) * .07]; rod('boards', [x, y - .15, z], [x + lean[0], y + top, z + lean[1]], .075, .065, 6, hex, { caps: true, by: vary(.18), shade: v => v < .2 ? .62 : 1 });
      const here = [.86, .50, .17].map(v => [x + lean[0] * v, y + v * top / tall + (r() - .5) * .05, z + lean[1] * v]);
      if (last) here.forEach((p, j) => { if (j < 2 || r() < .55) { const q = last[j], e = unit(minus(p, q)); rod('boards', q.map((v, m) => v - e[m] * .12), p.map((v, m) => v + e[m] * .12), .050 + .012 * r(), .040 + .012 * r(), 5, hex, { caps: true, by: vary(.2) }); } });
      last = here;
    }
  }
  });
}
/* Pale chippings where the wall meets the grass, ragged at the rim and dark at the wall. */
const chips = { p: [], u: [], i: [] };
function gravelStrip(x, z, hw, hd, wide = .62) {
  const base = chips.p.length / 3, ring = [], corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  corner.forEach(([a, b], i) => { const [e, g] = corner[(i + 1) % 4], n = Math.ceil((i % 2 ? hd : hw) / .9); for (let k = 0; k < n; k++) { const t = k / n; ring.push([lerp(a, e, t) * hw, lerp(b, g, t) * hd, k ? (i % 2 ? Math.sign(a) : 0) : a, k ? (i % 2 ? 0 : Math.sign(b)) : b]); } });
  for (const [px, pz, ox, oz] of ring) for (const q of [-.2, wide + .25]) { const X = x + px + ox * q, Z = z + pz + oz * q; chips.p.push(X, terrainH(X, Z) + .045, Z); chips.u.push(q, wide); }
  ring.forEach((_, i) => { const a = base + i * 2, b = base + (i + 1) % ring.length * 2; chips.i.push(a, b, a + 1, b, b + 1, a + 1); });
}
KIT.materials.chips = variant(new THREE.MeshLambertMaterial({ map: pebbleTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), 'chips', sh => {
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
    sunHere(); float eye = length(vFogRay), out_ = vMapUv.x, wide = vMapUv.y; vec3 rag = texture2D(patchMap, vTerrW.xz*.62).rgb, wear = texture2D(patchMap, vTerrW.xz*.15).rgb;
    vec3 grit = mix(texture2D(map, vTerrW.xz*1.1).rgb, vec3(.27,.26,.235), smoothstep(8.,40.,eye)); diffuseColor.rgb *= grit*vec3(1.25,1.22,1.16)*(.72+.45*wear.r)*(.38+.62*smoothstep(-.05,.55,out_));
    diffuseColor.a = 1.-smoothstep(wide-.22,wide+.10,out_+.42*(rag.g-.5)); diffuseColor.a *= 1.-.6*smoothstep(.75,1.,rag.b*.6+wear.g*.5);`);
  sunOnGround(sh);
});

/* ---------- hand everything to the scene: one mesh per material and neighbourhood, one draw per kind of window ---------- */
KIT.finish = () => {
  KIT.meshes = []; const put = (mesh, shadow) => { mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.userData.moving = true; scene.add(mesh); KIT.meshes.push(mesh); return mesh; }; // the flag keeps places.js from merging it again
  for (const b of KIT.parts.values()) {
    const g = new THREE.BufferGeometry(), set = (n, list, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(list), s)), n = b.p.length / 3;
    set('position', b.p, 3); set('normal', b.n, 3); set('uv', b.u, 2); set('color', b.c, 3); if (!['flora', 'lamp'].includes(b.k)) { set('roof', b.r, 4); set('shelf', b.s, 2); }
    g.setIndex(new THREE.BufferAttribute(new (n > 65535 ? Uint32Array : Uint16Array)(b.i), 1)); put(new THREE.Mesh(g, KIT.materials[b.k]), !b.fine && !['trim', 'metal', 'lamp', 'flora'].includes(b.k)).userData.fine = b.fine;
  }
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshBasicMaterial({ map: glowSpriteTex, color: 0xffa95c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), KIT.pools.length); // lantern light on the walls
  KIT.pools.forEach(({ o, a, b, c }, i) => pools.instanceMatrix.array.set([...a, 0, ...b, 0, ...c, 0, ...o, 1], i * 16)); pools.computeBoundingSphere(); pools.renderOrder = 2; put(pools, false); DAY.listeners.push(p => { pools.visible = p.lamps > .04; pools.material.opacity = p.lamps * .20; });
  const kinds = [];
  for (const [name, l] of Object.entries(KIT.units)) {
    const n = l.m.length / 16, panes = name === 'glass', g = panes ? new THREE.PlaneGeometry(1, 1) : KIT.stamps[name], all = { roof: [l.r, 4], shelf: [l.s, 2], ...(panes && { pane: [l.pane, 4], wood: [l.c, 3] }) };
    for (const key in all) g.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(all[key][0]), all[key][1]));
    const mesh = new THREE.InstancedMesh(g, KIT.materials[panes ? 'glass' : 'unit'], n); mesh.instanceMatrix.array.set(l.m); if (!panes) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(l.c), 3); mesh.computeBoundingSphere(); put(mesh, false);
    if (!panes) kinds.push({ mesh, m: l.m, c: l.c, r: l.r, s: l.s, n });
  }
  /* Only what the camera can make out: modelled casements and shutters nearby (further off the glass draws its own bars),
     and the small things of a neighbourhood while you are close to it. */
  const small = KIT.meshes.filter(m => m.userData.fine).map(mesh => { mesh.geometry.computeBoundingBox(); return { mesh, box: mesh.geometry.boundingBox }; }), here = new V3(1e9, 0, 0); let tier = null;
  scene.onBeforeRender = (_, __, camera) => {
    let now = 'high'; try { now = renderTier; } catch { } // not set yet while the page is being built
    if (camera !== cam || WORLD.city || (tier === now && here.distanceToSquared(cam.position) < 9)) return;
    here.copy(cam.position); tier = now; const far = tier === 'high' ? 1 : tier === 'medium' ? .8 : .55; KIT.room.value.z = 66 * far;
    for (const s of small) s.mesh.visible = s.box.distanceToPoint(here) < 105 * far;
    for (const { mesh, m, c, r, s, n } of kinds) {
      const shutter = mesh.geometry === KIT.stamps.shutter, reach = (shutter ? 190 : 66) * far, g = mesh.geometry.attributes; let k = 0;
      for (let i = 0; i < n; i++) { const q = i * 16; if ((m[q + 12] - here.x) ** 2 + (m[q + 13] - here.y) ** 2 + (m[q + 14] - here.z) ** 2 > reach * reach) continue; for (let j = 0; j < 16; j++) mesh.instanceMatrix.array[k * 16 + j] = m[q + j]; for (let j = 0; j < 3; j++) mesh.instanceColor.array[k * 3 + j] = c[i * 3 + j]; for (let j = 0; j < 4; j++) g.roof.array[k * 4 + j] = r[i * 4 + j]; g.shelf.array[k * 2] = s[i * 2]; g.shelf.array[k * 2 + 1] = s[i * 2 + 1]; k++; }
      mesh.count = k; mesh.visible = k > 0; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = g.roof.needsUpdate = g.shelf.needsUpdate = true;
    }
  };
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(chips.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(chips.u, 2)); g.setIndex(chips.i); g.computeVertexNormals();
  const strip = new THREE.Mesh(g, KIT.materials.chips); strip.renderOrder = 2; put(strip, false); // over the dark rim the ground gets at every wall
  KIT.parts.clear(); KIT.units = {};
};
return Object.assign(KIT, { ORIGIN, at, moved, spun, unit, fine, minus, ink, vary, quad, sheet, box, lathe, rod, card, stamp, glassOn, outline, reveal, wall, fill, door, lantern, roof, balcony, geraniums, flowerBed, vine, firewood, bench, pot, chimney, faces, core, dormer, house, stones, splitRail, gravelStrip });
})();
/* ---------- buildings (paired PBR maps, rooftop penthouses, aviation beacons) ---------- */
const glowSpriteTex = canvasTex(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.72)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
// A bare LED: a point almost too bright to look at, and a halo that is gone a short way out.
const ledGlowTex = canvasTex(64, 64, (g, w, h) => {
  const im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = Math.min(1, Math.hypot(x - w / 2 + .5, y - h / 2 + .5) / (w / 2)), v = (1 - r) ** 2 / (1 + (r / .075) ** 2), i = (y * w + x) * 4;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = 255 * (v < .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055); im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}, { aniso: 1 });
const BEACONS = [];
function addAviationBeacon(x, y, z, phase = 0) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0x6b727a, roughness: 0.45, metalness: 0.7 }));
  pole.position.set(x, y + 0.7, z); pole.castShadow = true; scene.add(pole);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x550808, emissive: 0xff1c14, emissiveIntensity: 0, roughness: 0.2 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), bulbMat);
  bulb.position.set(x, y + 1.48, z); scene.add(bulb);
  const haloMat = new THREE.SpriteMaterial({ map: glowSpriteTex, color: 0xff2818, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  const halo = new THREE.Sprite(haloMat); halo.position.set(x, y + 1.48, z); halo.scale.set(3.2, 3.2, 1); scene.add(halo);
  BEACONS.push({ bulbMat, haloMat, phase });
}
function facade(cols, rows, cellW, cellH, drawCell, drawRM = null, opts = {}) {
  const PX = opts.px || 64, unit = PX / 64;
  const tex = canvasTex(cols * PX, rows * PX, (g) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { g.save(); g.translate(c * PX, r * PX); drawCell(g, PX, r, c); g.restore(); } }, opts);
  let roughTex = null, metalTex = null;
  if (drawRM) {
    roughTex = canvasTex(cols * PX, rows * PX, (g) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { g.save(); g.translate(c * PX, r * PX); drawRM(g, PX, 'rough'); g.restore(); } }, { srgb: false });
    metalTex = canvasTex(cols * PX, rows * PX, (g) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { g.save(); g.translate(c * PX, r * PX); drawRM(g, PX, 'metal'); g.restore(); } }, { srgb: false });
  }
  // Warm interiors for golden hour and dusk; a separate generator keeps the world layout unchanged.
  let litTex = null;
  if (opts.lit) {
    const lit = mulberry32(cols * 97 + rows);
    litTex = canvasTex(cols * PX, rows * PX, g => {
      g.fillStyle = '#000'; g.fillRect(0, 0, cols * PX, rows * PX);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (const [x, y, w, h] of opts.lit) {
        const v = lit(); if (v > .46) continue;
        g.fillStyle = `hsl(${30 + v * 26}, ${88 - v * 60}%, ${30 + v * 74}%)`; g.fillRect(c * PX + x * unit, r * PX + y * unit, w * unit, h * unit);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(c * PX + x * unit, r * PX + (y + h * .7) * unit, w * unit, h * .3 * unit);
      }
    });
  }
  return { tex, roughTex, metalTex, litTex, px: PX, cellW, cellH, tw: cols * cellW, th: rows * cellH };
}
const CHURCH = { x: -56, z: -150, h: 41 }; // the village landmark: tallest thing in the valley
/* What must never change about a building: its collision box, landing height and painted ground shadow. */
function building({ x, z, w, d, h, land = true, name = 'a building' }) {
  let floor = Infinity; for (const [ox, oz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]]) floor = Math.min(floor, terrainH(x + ox, z + oz));
  const base = floor - .4, H = h + .4; addBox(x, base + H / 2, z, w / 2, H / 2, d / 2, name, land);
  CASTERS.valley.push({ x, z, hw: w / 2, hd: d / 2, h, foot: true });
  return { top: base + H, floor };
}
function gableShadow(x, y, z, w, d, rise, over, along = false) { // on the ground, in steps
  for (const k of [0, .5, .95]) { const a = (w / 2 + over) * (1 - k), b = d / 2 + over * .85, h = y - terrainH(x, z) + rise * k; CASTERS.valley.push({ x, z, hw: along ? b : a, hd: along ? a : b, h }); }
}
{ // the village church: limewash, red-brown painted corners, a steep shingle roof and a spire to steer by
  const { x, z } = CHURCH, { at, moved, spun, sheet, quad, box, lathe, rod, wall, reveal, outline, glassOn, door, faces, core, house, gravelStrip, flowerBed, card, ink, vary, rnd: r } = KIT; KIT.zone = 'north';
  const LIME = '#f3ebdc', RED = '#a2563f', SHINGLE = '#7b756b';
  const nave = building({ x: x + 12, z, w: 24, d: 12, h: 9, land: false, name: 'the church' }); gableShadow(x + 12, nave.top, z, 12, 24, 6.5, .7, true);
  const tw = building({ x: x - 3, z, w: 7.2, d: 7.2, h: 24, land: false, name: 'the church tower' }), tx = x - 3;
  addCyl(tx, z, 2.6, tw.top, tw.top + 8, 'the church spire'); addCyl(tx, z, 1, tw.top + 8, tw.top + 16, 'the church spire'); addBox(x + 12, nave.top + 3, z, 12, 3, 3, 'the church roof');
  // A painted band around an opening, and the opening itself: a deep splayed niche with leaded glass and iron bars.
  const rim = (f, hole, wide, out, hex) => { const P = outline({ ...hole, u: hole.u, w: hole.w + wide * 2, y: hole.y - wide, h: hole.h + wide * 2 }), Q = outline(hole); P.forEach((p, i) => { const n = (i + 1) % P.length; quad('plaster', f, [at(f, ...p, out), at(f, ...P[n], out), at(f, ...Q[i], out), at(f, ...Q[n], out)], [p, P[n], Q[i], Q[n]].map(([u, v]) => [u / 2, v / 2]), ink('plaster', hex), undefined, f.c); }); };
  const niche = { fit(k, f, q, out, hex) { reveal(k, f, q, out, .36, hex, .16); glassOn(f, q.u, q.y + q.h / 2, q.w - .3, q.h - .3, out - .34, 1); rim(f, q, .17, out + .012, RED); box('trim', f, q.u, q.y - .20, out + .05, q.w + .5, .09, .18, '#8f8a80', { skip: 'C' }); for (let v = q.y + .5; v < q.y + q.h - .3; v += .55) box('metal', f, q.u, v, out - .31, q.w - .3, .025, .02, '#26241f', { skip: 'C' }); }, arch: true };
  const bay = [-8.4, -4.1, .2, 4.5, 8.8], tallLight = (u, side) => [side * u / 12, 1.45, 4.9, 1.95, niche];
  const N = house({ x: x + 12, z, y: nave.floor, w: 12, d: 24, h: 9, turn: true, rise: 6.5, over: .7, plinth: .5, plinthInk: '#a49e92',
    storeys: [{ to: 9, k: 'plaster', hex: LIME, left: bay.map(u => tallLight(u, 1)), right: bay.map(u => tallLight(u, -1)), back: [[0, 1.5, 3.4, 2.6, niche]] }],
    gable: { k: 'plaster', hex: LIME, out: 0, beam: false, back: [[0, 1.5, 1.5, 1.7, { arch: true, fit(k, f, q, out, hex) { niche.fit(k, f, { ...q, h: 1.5 }, out, hex); } }]] },
    cover: { skin: 'slate', hex: SHINGLE, gab: .32, purlins: [], rafter: 0, wood: '#6d4a3b', under: '#8d8375', gutter: '#5a4a40', guard: true } });
  // Painted corners and a band that runs up under the gables.
  const band = (f, u, v0, v1, w, out = .012) => box('plaster', f, u, (v0 + v1) / 2, out / 2, w, v1 - v0, out, RED, { skip: 'CbB' });
  for (const f of N.sides) { for (const q of [-1, 1]) band(f, q * (f.len / 2 - .30), .5, 9.1, .62); if (!f.end) band(f, 0, 8.02, 8.42, f.len); }
  for (const q of [-1, 1]) { const f = spun(moved(N.back, q * 3, 9 + 3.25 - .22, 0), 'c', -q * Math.atan2(6.5, 6)); box('plaster', f, 0, 0, .008, 8.9, .42, .016, RED, { skip: 'CabAB' }); }
  // The tower: slits, a clock on every side, paired bell openings with louvres below it.
  const T = faces({ x: tx, z, y: tw.floor, w: 7.2, d: 7.2, h: 24 }), W = 3.6; core(T.H, 7.2, 7.2, 24);
  for (const f of T.sides) {
    const south = f.side === 'back', bells = [-.85, .85].map(u => ({ u, y: 14.1, w: 1.05, h: 2.7, arch: true })), slits = [7.4, 11.2].map(y => ({ u: 0, y, w: .34, h: 1.2 })), way = south ? [{ u: 0, y: .34, w: 1.7, h: 3, arch: true }] : [];
    sheet('stone', f, -W - .06, W + .06, -.7, .5, .06, '#a49e92'); box('trim', f, 0, .515, .035, 7.32, .035, .08, '#99948a', { skip: 'C' });
    wall('plaster', f, -W, W, .5, 24, [...bells, ...slits, ...way], 0, LIME, { step: 2.4 });
    for (const q of slits) { reveal('plaster', f, q, 0, .4, LIME, .05); box('trim', f, 0, q.y + .6, -.38, .3, 1.2, .02, '#0d0c0b', { skip: 'CabAB' }); }
    for (const q of bells) { reveal('plaster', f, q, 0, .5, LIME); rim(f, q, .20, .012, RED); box('trim', f, q.u, q.y + 1.35, -.49, 1.05, 2.7, .02, '#0b0a09', { skip: 'CabAB' }); for (let i = 0; i < 9; i++) box('boards', spun(moved(f, q.u, q.y + .16 + i * .29, -.30), 'a', .75), 0, 0, 0, 1.05, .30, .03, '#6d5440', { skip: 'aA', by: vary(.1) }); }
    if (south) door('plaster', f, way[0], 0, { leaf: '#5a3a26', wallInk: LIME, depth: .45, light: false, steps: 2 });
    for (const q of [-1, 1]) band(f, q * (W - .38), .5, 23.7, .76); band(f, 0, 23.25, 23.75, 7.2);
    for (const [v, hex] of [[12.95, '#d9d2c4'], [23.95, '#cfc7b8']]) { box('plaster', f, 0, v, .10, 7.44, .22, .26, hex, { skip: 'C' }); box('plaster', f, 0, v - .16, .05, 7.32, .12, .14, hex, { by: .9, skip: 'C' }); }
  }
  // Four small gables, and between them the eight-sided spire, a little hollow in its outline.
  const S = { ...T.H, o: [tx, tw.top + .06, z] };
  T.sides.forEach((f, i) => {
    const G = moved(f, 0, 24.06, 0), rise = 4.3, half = W + .34, out = .30, apex = at(G, 0, rise, out), heart = [tx, tw.top + .06 + rise, z], T3 = 3;
    wall('plaster', G, -W, W, 0, u => rise * (1 - Math.abs(u) / W), [{ u: 0, y: 1.5, w: .26, h: .95 }, { u: -.75, y: .75, w: .26, h: .95 }, { u: .75, y: .75, w: .26, h: .95 }], 0, LIME);
    for (const u of [0, -.75, .75]) box('trim', G, u, u ? 1.22 : 1.97, -.2, .3, 1, .02, '#0d0c0b', { skip: 'CabAB' });
    for (const q of [-1, 1]) { const low = at(G, q * half, -rise * .34 / W, out), a = q < 0 ? [low, apex, heart] : [apex, low, heart], len = Math.hypot(half, rise), uv = p => p === low ? [out / T3, 0] : p === apex ? [out / T3, len / T3] : [(W + out) / T3, len / T3]; quad('slate', S, [...a, heart], [...a, heart].map(uv), ink('slate', '#7d5f4d')); // the plane runs down into the valley at the corner
      const E = spun(moved(G, q * half / 2, rise / 2 - rise * .17 / W, out), 'c', -q * Math.atan2(rise, W)); box('plaster', E, 0, -.20, -.16, len, .34, .30, RED, { skip: 'C' }); box('boards', E, 0, -.01, -.13, len + .1, .06, .36, '#5d4334'); }
  });
  { const P = [[3.62, .15], [2.95, 2.4], [2.32, 5], [1.62, 8], [.92, 11.3], [.09, 15]].map(([a, y]) => [a / Math.cos(Math.PI / 8), y]), F = spun(S, 'b', Math.PI / 8);
    for (let j = 1; j < P.length; j++) for (let i = 0; i < 8; i++) { const a = -Math.PI / 4 * i, b = a - Math.PI / 4, p = (q, [r, y]) => at(F, Math.cos(q) * r, y, Math.sin(q) * r), w0 = P[j - 1][0] * .383, w1 = P[j][0] * .383, t = ink('slate', '#7d5f4d').map(v => v * vary(.07)); quad('slate', S, [p(a, P[j - 1]), p(b, P[j - 1]), p(a, P[j]), p(b, P[j])], [[-w0 / 3 + i * .3, P[j - 1][1] / 3], [w0 / 3 + i * .3, P[j - 1][1] / 3], [-w1 / 3 + i * .3, P[j][1] / 3], [w1 / 3 + i * .3, P[j][1] / 3]], t); } }
  const gold = new THREE.MeshStandardMaterial({ color: 0xc8963c, roughness: .32, metalness: .9 }), orb = new THREE.Mesh(new THREE.SphereGeometry(.36, 18, 12), gold); orb.position.set(tx, tw.top + 15.2, z); scene.add(orb);
  for (const [w, h, y] of [[.07, 2.2, 16.6], [1.0, .07, 17.1]]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, .06), gold); bar.position.set(tx, tw.top + y, z); scene.add(bar); }
  // Clock faces: a painted ring with Roman figures and gilded hands, lit from below at night.
  const clockTex = canvasTex(256, 256, (g, w) => { const c = w / 2; g.clearRect(0, 0, w, w); g.fillStyle = '#ece4d2'; g.beginPath(); g.arc(c, c, c - 3, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#3c342c'; for (const k of [.96, .66]) { g.beginPath(); g.arc(c, c, c * k, 0, 7); g.stroke(); } g.fillStyle = '#33506b'; g.beginPath(); g.arc(c, c, c * .63, 0, 7); g.fill();
    g.fillStyle = '#2b2621'; g.font = '700 27px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; 'XII I II III IIII V VI VII VIII IX X XI'.split(' ').forEach((n, i) => { g.save(); g.translate(c, c); g.rotate(i * Math.PI / 6); g.fillText(n, 0, -c * .81, 40); g.restore(); });
    g.strokeStyle = '#d8a73f'; g.lineCap = 'round'; for (const [a, l, t] of [[-2.1, .48, 11], [.35, .74, 7]]) { g.lineWidth = t; g.beginPath(); g.moveTo(c - Math.cos(a) * 16, c - Math.sin(a) * 16); g.lineTo(c + Math.cos(a) * c * l, c + Math.sin(a) * c * l); g.stroke(); } });
  const clockM = new THREE.MeshStandardMaterial({ map: clockTex, roughness: .7, transparent: true, emissive: 0xffd9a0, emissiveMap: clockTex, emissiveIntensity: 0 }); DAY.listeners.push(p => { clockM.emissiveIntensity = p.lamps * .55; });
  for (const [dx, dz, ry] of [[0, 3.64, 0], [0, -3.64, Math.PI], [3.64, 0, Math.PI / 2], [-3.64, 0, -Math.PI / 2]]) { const f = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40), clockM); f.position.set(tx + dx, tw.top - 4, z + dz); f.rotation.y = ry; scene.add(f); }
  for (const f of T.sides) lathe('metal', spun(moved(f, 0, 20, .05), 'a', Math.PI / 2), [[1.68, -.05], [1.68, .05], [1.80, .05], [1.80, -.05]], 32, '#3a342d');
  gravelStrip(x + 12, z, 12, 6, .8);
  // Churchyard: limewashed wall under a shingle cap, gate where the path arrives, graves with iron crosses and flowers.
  const yard = [[-14, 6.3], [-14, 15], [32, 15], [32, -15], [-14, -15], [-14, 1.7]].map(([a, b]) => [x + a, z + b]), stops = [];
  yard.slice(1).forEach(([bx, bz], i) => { const [ax, az] = yard[i], n = Math.round(Math.hypot(bx - ax, bz - az) / 2.2); for (let k = i ? 1 : 0; k <= n; k++) stops.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]); });
  const tops = stops.map(([a, b]) => terrainH(a, b) + 1.12), F0 = KIT.ORIGIN; let run = 0;
  for (let i = 1; i < stops.length; i++) {
    const [ax, az] = stops[i - 1], [bx, bz] = stops[i], L = Math.hypot(bx - ax, bz - az), n = [-(bz - az) / L, (bx - ax) / L], side = (w, y0, y1, q) => [[ax + n[0] * w, y0, az + n[1] * w], [bx + n[0] * w, y1, bz + n[1] * w]], ga = terrainH(ax, az) - .3, gb = terrainH(bx, bz) - .3, t = ink('plaster', '#ddd6c8');
    for (const q of [-1, 1]) { const lo = side(q * .22, ga, gb), hi = side(q * .22, tops[i - 1], tops[i]), P = q > 0 ? [lo[0], lo[1], hi[0], hi[1]] : [lo[1], lo[0], hi[1], hi[0]], U = q > 0 ? [run, run + L] : [run + L, run]; quad('plaster', F0, P, [[U[0] / 2, 0], [U[1] / 2, 0], [U[0] / 2, .7], [U[1] / 2, .7]], t, [.68, .68, .92, .92]);
      const e = side(q * .38, tops[i - 1] - .04, tops[i] - .04), m = side(0, tops[i - 1] + .24, tops[i] + .24), C = q > 0 ? [e[0], e[1], m[0], m[1]] : [e[1], e[0], m[1], m[0]]; quad('slate', F0, C, [[U[0] / 3, 0], [U[1] / 3, 0], [U[0] / 3, .16], [U[1] / 3, .16]], ink('slate', '#8b8478'), [.9, .9, 1.05, 1.05]); } run += L;
  }
  for (const b of [6.3, 1.7]) { const X = x - 14, Z = z + b, y = terrainH(X, Z), P = { ...KIT.ORIGIN, o: [X, y, Z] }; box('plaster', P, 0, .75, 0, .62, 1.9, .62, '#e4ddcf', { skip: 'B' }); lathe('slate', spun(P, 'b', Math.PI / 4), [[.60, 1.68], [.02, 2.2]], 4, '#8b8478'); for (let i = 0; i < 7; i++) rod('metal', [X, y + .12, Z + (b > 4 ? -.4 : .4) + (b > 4 ? -1 : 1) * i * .22], [X, y + 1.25 + .12 * Math.sin(i / 6 * 3.1), Z + (b > 4 ? -.4 : .4) + (b > 4 ? -1 : 1) * i * .22], .014, .012, 5, '#25231f', { caps: true }); for (const v of [.25, 1.1]) rod('metal', [X, y + v, Z + (b > 4 ? -.3 : .3)], [X, y + v, Z + (b > 4 ? -1.8 : 1.8)], .016, .016, 5, '#25231f'); }
  townPath([[x - 14, z + 4], [x - 8, z + 5.4], [tx, z + 5.6], [tx, z + 3.6]], 1.7, pathMat, 2); townPath([[tx, z + 5.6], [x + 6, z + 9.4], [x + 26, z + 9.4]], 1.2, pathMat, 2);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 11; i++) {
    const X = x + 4 + i * 2.25 + (r() - .5) * .3, Z = z + (row ? 11.6 : 13.6) + (r() - .5) * .2; if (r() < .1) continue; const P = { ...KIT.ORIGIN, o: [X, terrainH(X, Z), Z] }, kind = r();
    if (kind < .5) { box('stone', P, 0, .12, 0, .42, .34, .30, '#8b867c', { skip: 'B' }); const y = .28, hex = '#1d1b19'; box('metal', P, 0, y + .55, 0, .035, 1.1, .03, hex); box('metal', P, 0, y + .74, 0, .56, .035, .03, hex); lathe('metal', spun(moved(P, 0, y + .74, 0), 'a', Math.PI / 2), [[.17, -.012], [.17, .012], [.145, .012], [.145, -.012]], 14, '#6d5626'); box('trim', P, 0, y + .30, .02, .22, .16, .02, '#d8d0bf'); }
    else { const h = .8 + r() * .35, hex = ['#8f8b85', '#6b6a6a', '#a89f92'][r() * 3 | 0]; box('stone', P, 0, h / 2 - .05, 0, .62, h, .15, hex, { skip: 'B', by: 1.1 }); box('trim', P, 0, h * .62, .08, .40, .26, .01, '#3b3a39', { skip: 'C' }); }
    for (const [u, w, su, sw] of [[0, .28, .8, .08], [0, 1.28, .8, .08], [-.4, .78, .08, 1.08], [.4, .78, .08, 1.08]]) box('trim', P, u, .05, w, su, .16, sw, '#8c877d', { skip: 'B' }); box('trim', P, 0, .06, .78, .76, .06, .98, '#3b2d20', { skip: 'BaAcC' });
    for (let j = 0; j < 5; j++) card(spun(moved(P, (r() - .5) * .5, .06, .45 + r() * .7), 'b', r() * 6), 0, 0, 0, .38, .30, [0, 3, 2, 6][r() * 4 | 0], { by: vary(.12) });
  }
  flowerBed(N.left, -10.6, 11, .55, .5, [7, 7, 5, 2, 6], 3.5);
}
{ // the mountain inn: two painted plaster floors, two of timber, galleries along the sunny side
  const { house, dormer, bench, pot, box, firewood, flowerBed, chimney, lantern, gravelStrip } = KIT; KIT.zone = 'north';
  const inn = building({ x: -124, z: -128, w: 25.6, d: 12.8, h: 12, land: false, name: 'the mountain inn' }), rise = 5.2; gableShadow(-124, inn.top, -128, 12.8, 25.6, rise, 1.4, true); addBox(-124, inn.top + 2.4, -128, 12, 2.4, 3.4, 'the inn roof');
  const bays = Array.from({ length: 8 }, (_, i) => (i + .5) / 4 - 1), row = (o = []) => bays.map(t => [t, ...o]), stairs = [[-.6], [0], [.6]], oak = { wood: '#7a4c2c' }, glazed = { style: { sill: null } }, high = t => [t, .96, 2.06, .10, glazed];
  const B = house({ x: -124, z: -128, y: inn.floor, w: 12.8, d: 25.6, h: 12, turn: true, rise, over: 1.4, plinth: .5, storeys: [
    { to: 3, k: 'plaster', hex: '#eadfc6', quoins: '#a7a196', style: { ...oak, paint: true }, front: stairs, back: stairs, right: row(), left: [...[0, 1, 2, 5, 6, 7].map(i => [bays[i]]), [-.12, .7, .9, 1.1, { style: { ...oak, paint: false } }], [.12, .7, .9, 1.1, { style: { ...oak, paint: false } }], [0, 1.5, 2.5, 0, { arch: true, door: { leaf: '#6a3f24', steps: 2, light: false } }]] },
    { to: 6, k: 'plaster', hex: '#eadfc6', quoins: '#a7a196', style: { ...oak, paint: true }, front: stairs, back: stairs, right: row(), left: row() },
    { to: 9, k: 'planks', hex: '#7b5337', style: { wood: '#a3774a', frame: '#5e3822', sill: null }, front: stairs, back: stairs, right: row(), left: bays.map((t, i) => i % 2 ? high(t) : [t]) },
    { to: 12, k: 'planks', hex: '#6f4a31', style: { wood: '#a3774a', frame: '#563320', sill: null }, front: stairs, back: stairs, right: row(), left: bays.map((t, i) => i % 2 ? [t] : high(t)) }],
    gable: { k: 'boards', hex: '#6d4a30', front: [[-.16], [.16]], back: [[-.16], [.16]] },
    balconies: [6.05, 9.05].map(y => ({ side: 'left', u0: -12.7, u1: 12.7, y, dep: 1.25, wood: '#865c3c', posts: y > 9 ? [-12.6, -7.6, -2.5, 2.5, 7.6, 12.6] : [], flowers: y > 9 ? 2 : 1 })),
    cover: { skin: 'tiles', hex: '#7d594a', wood: '#5f3f29', under: '#6d4a2f', gutter: '#5a4438', purlins: [.34, .66, .95] } }), F = B.left; for (const v of [-7.2, 0, 7.2]) dormer(B, -1, v, { wide: 2.4, x: 3.9, tall: 1.35, hex: '#6d4a30', cover: '#7d594a', wood: '#8a6038' });
  gravelStrip(-124, -128, 12.8, 6.4, 1.1); townPath([[-124, -121.6], [-124, -112], [-100, -106], [-84.6, -104]], 2.4, pathMat, 2.4);
  for (const [u, v] of [[2.2, -5], [-2.4, 7]]) chimney(B.H, u, 12 + rise * (1 - Math.abs(u) / 6.4) - .1, v, { w: .8, d: .8, tall: 2.1, hex: '#ddd3bd' });
  for (const u of [-1.25, 1.25]) { lantern(F, u, 2.35, 0); pot(F, u, .7, .28, 0); } for (const u of [-9.6, -6.4, 4.6, 7.8, 11]) bench(F, u, .5, 2.2, '#8a6844');
  for (const u of [-9.6, -6.4, 4.6, 7.8]) { box('boards', F, u, .75, 1.15, 2.1, .05, .78, '#94714b'); for (const s of [-.8, .8]) box('boards', F, u + s, .37, 1.15, .08, .74, .6, '#7b5d3e'); box('boards', F, u, .45, 1.85, 2.1, .045, .30, '#94714b'); for (const s of [-.8, .8]) box('boards', F, u + s, .22, 1.85, .07, .44, .26, '#7b5d3e'); }
  firewood(B.back, -4.8, -.8, 1.6, .1); flowerBed(B.back, .8, 5.8, .5, .6); flowerBed(B.front, -5.6, 5.6, .5, .6);
}
{ // a farm: a barn of unpainted boards gone brown and silver, its silo, and fields of round bales
  const { house, moved, spun, box, rod, lathe, firewood, gravelStrip, stones, bench, vary, at } = KIT; KIT.zone = 'north';
  const barn = building({ x: -36, z: -214, w: 22, d: 12, h: 6, land: false, name: 'the barn' }), DUST = { fit(k, f, q, out, hex) { KIT.fill(k, f, q, out, { wood: '#5f4a37', wallInk: hex, depth: .08, sill: null }); } };
  gableShadow(-36, barn.top, -214, 12, 22, 4.6, 1.4, true); addBox(-36, barn.top + 2, -214, 11, 2, 3, 'the barn roof');
  const B = house({ x: -36, z: -214, y: barn.floor, w: 12, d: 22, h: 6, turn: true, rise: 4.6, over: 1.4, plinth: .75, plinthInk: '#9b9486', storeys: [{ to: 6, k: 'boards', hex: '#8f7855', left: [[-.82, .7, .6, 2.1], [-.62, .7, .6, 2.1], [.78, .7, .6, 2.1]].map(q => [...q, DUST]), right: [[-.5, .7, .6, 2.1], [0, .7, .6, 2.1], [.5, .7, .6, 2.1]].map(q => [...q, DUST]) }],
    gable: { k: 'boards', hex: '#9b8460', back: [[0, .9, .9, 1.2, DUST]] }, cover: { skin: 'slate', hex: '#8b8478', wood: '#75593f', under: '#64503d', gutter: null } }), F = B.left;
  stones([B.slopes[0]]);
  const leaf = (f, u, w, tall, y = .1) => { box('boards', f, u, y + tall / 2, .13, w - .03, tall, .06, '#a08163', { by: vary(.08) }); for (const v of [.35, tall / 2, tall - .35]) box('boards', f, u, y + v, .18, w - .12, .20, .045, '#8c6d50', { skip: 'C', by: vary(.1) }); for (const s of [0, 1]) { const h = tall / 2 - .55, D = spun(moved(f, u, y + .35 + tall / 4 - .18 + s * (tall / 2 - .18), .175), 'c', Math.atan2(h, w - .3) * (s ? -1 : 1)); box('boards', D, 0, 0, 0, Math.hypot(h, w - .3), .16, .035, '#8c6d50', { skip: 'C' }); } for (const v of [.42, tall - .42]) box('metal', f, u + Math.sign(u || 1) * (w / 2 - .4), y + v, .21, .8, .07, .012, '#2a2623', { skip: 'C' }); };
  leaf(F, -1.12, 2.2, 4); leaf(F, 1.12, 2.2, 4); box('boards', F, 0, 4.24, .14, 4.9, .24, .16, '#7b5d43'); for (const s of [-1, 1]) box('boards', F, s * 2.36, 2.1, .11, .20, 4.2, .12, '#7b5d43'); leaf(B.back, 0, 1.7, 1.9, 3.1);
  { const f = moved(F, 0, .0, 0); box('stone', spun(moved(f, 0, .02, 1.1), 'a', -.07), 0, 0, 0, 4.8, .16, 2.4, '#8f897d'); } // ramp
  firewood(F, 3.4, 7.4, 1.7, .1, .5); firewood(B.back, 2.2, 5.6, 1.5, .1, .5); bench(F, -4.2, .5, 1.8, '#8b7760'); gravelStrip(-36, -214, 11, 6, 1);
  { const a = at(F, -8.6, 0, 1.1), b = at(F, -8.6, 4.9, .12); for (const s of [-.22, .22]) rod('boards', a.map((v, i) => v + F.a[i] * s), b.map((v, i) => v + F.a[i] * s), .03, .026, 6, '#a48b6c', { caps: true }); for (let i = 1; i < 15; i++) { const q = a.map((v, j) => lerp(v, b[j], i / 15.5)); rod('boards', q.map((v, j) => v - F.a[j] * .24), q.map((v, j) => v + F.a[j] * .24), .016, .016, 5, '#a48b6c'); } } // ladder against the wall
  // Silo: weathered enamel, a hoop every 1.2 m, a ladder in a safety cage and a feed pipe.
  const g = terrainH(-20, -214), S = { ...KIT.ORIGIN, o: [-20.4, g, -214] }, hoops = [[2.62, -.4], [2.62, .3], [2.585, .3]]; for (let y = 1.2; y < 12; y += 1.2) hoops.push([2.585, y - .05], [2.62, y - .05], [2.62, y + .05], [2.585, y + .05]); hoops.push([2.585, 12]);
  addCyl(-20.4, -214, 2.7, -1, g + 14.6, 'the silo');
  lathe('metal', S, hoops, 40, '#8b948c', { shade: y => .62 + .38 * clamp(y / 1.6, 0, 1) }); lathe('metal', S, Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI / 2; return [2.6 * Math.cos(a), 12 + 2.6 * Math.sin(a)]; }), 40, '#8f988f');
  const L = spun(S, 'b', .9); for (const s of [-.21, .21]) rod('metal', at(L, s, .4, 2.78), at(L, s, 13.2, 2.78), .022, .022, 5, '#6b706c'); for (let y = .7; y < 13; y += .3) rod('metal', at(L, -.21, y, 2.78), at(L, .21, y, 2.78), .012, .012, 4, '#6b706c');
  for (let y = 2.6; y < 13.3; y += 1.2) lathe('metal', moved(L, 0, y, 2.78), [[.37, 0], [.37, .05]], 12, '#6b706c', { from: Math.PI, sweep: Math.PI }); for (const a of [.25, .5, .75]) rod('metal', at(L, -.37 * Math.cos(a * Math.PI), 2.6, 2.78 + .37 * Math.sin(a * Math.PI)), at(L, -.37 * Math.cos(a * Math.PI), 13.2, 2.78 + .37 * Math.sin(a * Math.PI)), .010, .010, 4, '#6b706c');
  { const P = spun(S, 'b', 2.6); rod('metal', at(P, 0, .5, 2.75), at(P, 0, 12.6, 2.75), .09, .09, 8, '#7c837d'); rod('metal', at(P, 0, 12.6, 2.75), at(P, 0, 14.2, 1.2), .09, .09, 8, '#7c837d'); }
  const q = mulberry32(77), straw = canvasTex(512, 256, (g, w, h) => { // left: wound straw under a net, right: the spiral on the ends
    const b = mulberry32(5); g.fillStyle = '#a58b55'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const x = b() * 256, y = b() * h, l = 40 + b() * 34; g.strokeStyle = `hsla(${38 + b() * 10},${28 + b() * 22}%,${l}%,.55)`; g.lineWidth = .7 + b(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (b() - .5) * 26, y + (b() - .5) * 7); g.stroke(); }
    g.strokeStyle = 'rgba(235,232,215,.28)'; g.lineWidth = 1; for (let i = 0; i < 22; i++) { g.beginPath(); g.moveTo(0, i * 12); g.lineTo(256, i * 12); g.stroke(); }
    g.save(); g.beginPath(); g.rect(256, 0, 256, h); g.clip(); for (let i = 0; i < 4200; i++) { const q = Math.sqrt(b()) * 128, a = b() * 6.28, l = 26 + 30 * b() + 10 * Math.sin(q * .9 + a); g.strokeStyle = `hsla(${38 + b() * 9},${26 + b() * 20}%,${l}%,.7)`; g.lineWidth = 1 + b(); g.beginPath(); g.arc(384, 128, q, a, a + .12 + .2 * b()); g.stroke(); } g.restore(); }),
    roll = new THREE.CylinderGeometry(.75, .75, 1.25, 20); { const uv = roll.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (i >= 42 ? .5 : 0) + uv.getX(i) * .5); roll.clearGroups(); roll.rotateZ(Math.PI / 2); }
  const bales = new THREE.InstancedMesh(roll, new THREE.MeshLambertMaterial({ map: straw }), 34), m = new THREE.Matrix4();
  for (let i = 0; i < 34; i++) { const bx = -14 + q() * 90, bz = -172 - q() * 58; m.makeRotationY(q() * 6.3).setPosition(bx, terrainH(bx, bz) + .72, bz); bales.setMatrixAt(i, m); bales.setColorAt(i, new THREE.Color().setScalar(.82 + .3 * ((i * 7) % 10) / 10)); } bales.castShadow = bales.receiveShadow = true; scene.add(bales);
}
// rooftop-pad building next to the field (precision landing lesson)
const ROOF = building({ x: -62, z: -46, w: 16, d: 12, h: 8, name: 'the clubhouse' });
{ // the flying club: larch boards gone honey and grey, tall glazing, a flat gravel roof you can land on
  const { faces, core, wall, reveal, sheet, box, rod, glassOn, bench, pot, door, lantern, flowerBed, vary, moved, spun, gravelStrip } = KIT; KIT.zone = 'field';
  const T = faces({ x: -62, z: -46, y: ROOF.floor, w: 16, d: 12, h: 8 }), LARCH = '#a08560', DARK = '#2c2f31', hole = (u, y, w, h) => ({ u, y, w, h });
  core(T.H, 16, 12, 7.8); const plan = { right: [hole(-3.9, .12, 3.3, 2.75), hole(0, .12, 3.3, 2.75), hole(3.9, .12, 3.3, 2.75), hole(-3.9, 4.5, 3.3, 1.7), hole(0, 4.5, 3.3, 1.7), hole(3.9, 4.5, 3.3, 1.7)], back: [hole(5.6, .12, 3, 2.75), hole(1.6, .9, 2.4, 1.6), hole(-5.4, 0, 1.1, 2.2), hole(5.6, 4.5, 3, 2.1), hole(1.6, 4.5, 2.4, 1.5), hole(-3, 4.5, 2.4, 1.5)], front: [hole(-5.6, .12, 3, 2.75), hole(-1.4, .9, 2.4, 1.6), hole(-5.6, 4.5, 3, 2.1), hole(-1.4, 4.5, 2.4, 1.5), hole(4, 4.5, 2.4, 1.5)], left: [hole(-3, 1.2, 1.6, 1.2), hole(2, 1.2, 1.6, 1.2), hole(-3, 4.7, 1.6, 1.3), hole(2, 4.7, 1.6, 1.3)] };
  for (const f of T.sides) {
    const holes = plan[f.side]; f.lee.decks.push({ u: 0, half: f.len / 2 + 1, y: 7.62, dep: .16 }); sheet('trim', f, -f.len / 2 - .02, f.len / 2 + .02, -.6, .3, .02, '#8f8b84');
    wall('boards', f, -f.len / 2, f.len / 2, .3, 7.7, holes.map(q => q.y < .3 ? { ...q, h: q.h + q.y - .3, y: .3 } : q), .03, LARCH, { step: 1.8 }); box('metal', f, 0, 3.72, .05, f.len + .1, .10, .05, DARK, { skip: 'C' });
    for (const q of holes) {
      if (q.w < 1.2) { box('boards', f, q.u, 1.35, .05, 1.1, 2.1, .05, '#6d5138'); box('metal', f, q.u + .42, 1.3, .1, .03, .3, .04, '#c9cbcc'); continue; }
      const n = Math.round(q.w / 1.1), m = q.y + q.h / 2; reveal('trim', f, q, .03, .17, DARK); glassOn(f, q.u, m, q.w, q.h, -.12, 2);
      for (let i = 0; i <= n; i++) box('metal', f, q.u - q.w / 2 + .03 + i * (q.w - .06) / n, m, -.05, .06, q.h, .14, DARK, { skip: 'C' }); for (const v of [.03, q.h - .03, ...(q.h > 2.5 ? [2.1] : [])]) box('metal', f, q.u, q.y + v, -.05, q.w, .06, .13, DARK, { skip: 'C' });
      box('metal', f, q.u, q.y - .02, .06, q.w + .1, .03, .12, '#4a4d4f');
    }
    box('metal', f, 0, 7.90, .07, f.len + .28, .42, .10, '#3a3d3f', { skip: 'C' }); box('metal', f, 0, 8.10, -.05, f.len + .28, .02, .34, '#4b4f51'); // parapet cap, no higher than before
  }
  sheet('gravel', { ...T.H, b: T.H.c.map(v => -v), c: T.H.b, o: [-62, ROOF.top, -46] }, -7.9, 7.9, -5.9, 5.9, 0, '#8d8a84', { by: 1 });
  const F = T.right; for (const u of [-2, 2]) { box('metal', F, u, 3.32, .75, .06, .08, 1.5, DARK); rod('metal', KIT.at(F, u, 4.2, .05), KIT.at(F, u, 3.36, 1.4), .012, .012, 5, DARK); } box('boards', F, 0, 3.40, .78, 5.2, .05, 1.6, '#8d6b49'); lantern(F, -1.95, 2.3, .03, false); lantern(F, 1.95, 2.3, .03, false); // canopy over the way in
  for (const s of [-1, 1]) rod('metal', KIT.at(T.back, s * 7.8, .1, .1), KIT.at(T.back, s * 7.8, 7.7, .1), .045, .045, 6, '#4b4f51'); gravelStrip(-62, -46, 8, 6, .7); flowerBed(T.back, -4.6, 3.6, .5, .5, [7, 7, 5, 6]); flowerBed(T.front, .3, 7.4, .5, .5, [7, 7, 5, 6]);
  const sign = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#23282b'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e4da'; g.font = '800 66px Manrope, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ALPINE FLYING CLUB', w / 2, h * .53); });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 1.2), new THREE.MeshStandardMaterial({ map: sign, roughness: .55, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: .02 })); board.position.set(-53.84, ROOF.top - 1.0, -46); board.rotation.y = Math.PI / 2; scene.add(board); box('metal', F, 0, 7, .08, 9.76, 1.36, .10, '#1b1f22', { skip: 'C' });
  DAY.listeners.push(p => { board.material.emissiveIntensity = .02 + p.lamps * .9; });
  // Terrace: larch decking with real tables and benches.
  const y = terrainH(-51, -46) + .2 - ROOF.floor, D = moved(F, 0, y, 0); for (let i = 0; i < 34; i++) box('boards', D, 0, -.015, .12 + i * .149, 12, .03, .140, '#8f7a64', { skip: 'BC', by: vary(.12) }); box('boards', D, 0, -.13, 5.12, 12, .22, .05, '#7d6048'); for (const s of [-1, 1]) box('boards', D, s * 6.0, -.13, 2.6, .05, .22, 5.1, '#7d6048');
  for (const u of [-3.5, 0, 3.5]) { const G = spun(moved(D, u, 0, 2.6), 'b', (u ? Math.sign(u) : .4) * .05); for (let j = 0; j < 5; j++) box('boards', G, -.32 + j * .16, .74, 0, .15, .04, 1.9, '#a58460', { by: vary(.08) }); for (const s of [-1, 1]) { for (let j = 0; j < 2; j++) box('boards', G, s * (.66 + j * .15), .44, 0, .14, .04, 1.9, '#a58460', { by: vary(.08) }); for (const e of [-.7, .7]) box('boards', spun(moved(G, s * .38, .36, e), 'c', s * .38), 0, 0, 0, .09, .78, .045, '#8c6d4e'); } for (const e of [-.7, .7]) box('boards', G, 0, .42, e + .045, 1.5, .09, .04, '#8c6d4e'); }
  for (const s of [-1, 1]) pot(D, s * 5.5, 4.6, .30, 7, '#4d4f50');
}
ROOF.pad = makePad(-62, ROOF.top + 0.005, -46, 0.8); ROOF.x = -62; ROOF.z = -46;
{ // air-con unit on the clubhouse roof (an obstacle to avoid when landing)
  const { box, lathe, rod, moved, spun, ORIGIN } = KIT, U = { ...ORIGIN, o: [-67.5, ROOF.top, -49.5] }; KIT.zone = 'field'; addBox(-67.5, ROOF.top + 0.6, -49.5, 1.2, 0.6, 0.8, 'a rooftop air-con unit');
  for (const s of [-1, 1]) box('metal', U, s * .9, .05, 0, .12, .10, 1.6, '#4c4f51'); box('metal', U, 0, .64, 0, 2.36, 1.08, 1.56, '#a9adac'); box('metal', U, 0, 1.185, 0, 2.4, .03, 1.6, '#8f9493');
  for (const u of [-.6, .6]) { lathe('metal', moved(U, u, 1.2, 0), [[.52, 0], [.52, -.005], [.46, -.004]], 24, '#5a5e60'); lathe('trim', moved(U, u, 1.2, 0), [[.46, -.004], [0, -.004]], 20, '#131516'); for (let i = 0; i < 3; i++) box('metal', spun(moved(U, u, 1.199, 0), 'b', i * 1.047), 0, 0, 0, .94, .004, .02, '#747a7c'); }
  for (const s of [0, Math.PI]) for (let i = 0; i < 9; i++) box('metal', spun(U, 'b', s), .3, .30 + i * .085, .785, 1.5, .03, .02, '#6f7576'); rod('metal', KIT.at(U, 1.18, .3, .5), KIT.at(U, 2.4, .06, .5), .05, .05, 7, '#7d8384');
}
{ // lakeside: boathouse, jetty, boats and a camp fire ring
  const { x, z } = LAKESIDE, cabin = building({ x: x - 24, z: z + 6, w: 9.6, d: 9.6, h: 5.8, land: false, name: 'the boathouse' });
  gableShadow(x - 24, cabin.top, z + 6, 9.6, 9.6, 3.6, 1.2); addBox(x - 24, cabin.top + 1.8, z + 6, 3.4, 1.8, 5, 'the boathouse roof');
  { // dark timber above and below, big doors toward the water, boats and oars around it
    const { house, moved, spun, box, rod, lathe, firewood, bench, lantern, gravelStrip, at, vary } = KIT; KIT.zone = 'lake';
    const style = { wood: '#9c7a55', frame: '#4d3726', sill: null, shutters: '#5a6f70', ajar: .1 }, B = house({ x: x - 24, z: z + 6, y: cabin.floor, w: 9.6, d: 9.6, h: 5.8, rise: 3.6, over: 1.2, plinth: .6, storeys: [
      { to: 2.9, floor: 0, k: 'boards', hex: '#54402f', style, back: [[-.45], [.45]], left: [[-.5], [0], [.5]], right: [[-.5], [.5]] },
      { to: 5.8, k: 'planks', hex: '#5f4431', style, front: [[-.62], [0, .96, 2.06, .10, { style: { shutters: null } }], [.62]], back: [[-.5], [.5]], left: [[-.5], [.5]], right: [[-.5], [.5]] }],
      gable: { k: 'boards', hex: '#6b5040', front: [[0, .7, .8, .7, { style: { shutters: null } }]], back: [[0, .7, .8, .7, { style: { shutters: null } }]] }, balconies: [{ u0: -4.5, u1: 4.5, y: 2.98, dep: 1.15, wood: '#6b5138', flowers: 1 }],
      cover: { skin: 'slate', hex: '#80786c', wood: '#5a4230', under: '#5c4634', gutter: '#4c443d' } }), F = B.front;
    for (const s of [-1, 1]) { box('boards', F, s * 1.0, 1.38, .12, 1.96, 2.56, .07, '#7c6248', { by: vary(.08) }); for (const v of [.35, 1.4, 2.4]) box('boards', F, s * 1.0, v, .175, 1.84, .17, .045, '#69523b', { skip: 'C' }); box('boards', spun(moved(F, s * 1.0, .9, .175), 'c', s * .5), 0, 0, 0, 1.95, .15, .04, '#69523b', { skip: 'C' }); box('metal', F, s * .16, 1.3, .2, .03, .26, .04, '#22201e'); } box('boards', F, 0, 2.74, .13, 4.3, .18, .14, '#4d3726');
    lantern(F, 2.35, 2.2, .06); gravelStrip(x - 24, z + 6, 4.8, 4.8, .9); bench(F, 3.5, .55, 1.5, '#8b745a'); firewood(B.right, -4, -1.2, 1.3, .1);
    lathe('trim', spun(moved(F, -3.2, 1.55, .13), 'a', Math.PI / 2), [[.38, 0], [.36, .07], [.29, .09], [.22, .07], [.20, 0]], 22, '#c4512c'); // life ring, oars and a rack of canoes
    for (const u of [-3.9, -4.15]) { rod('boards', at(F, u, .1, .5), at(F, u, 2.3, .14), .022, .022, 6, '#b0905f'); box('boards', spun(moved(F, u, 2.05, .185), 'a', -.16), 0, 0, 0, .15, .55, .02, '#b0905f'); }
    for (const v of [.55, 1.15]) for (const [u, k] of [[0, 1]]) { const C = spun(moved(B.left, u, v, .55), 'c', Math.PI / 2); lathe('trim', C, [[.02, -2.3], [.17, -1.7], [.30, -.8], [.33, 0], [.30, .8], [.17, 1.7], [.02, 2.3]], 12, v > 1 ? '#2f5d57' : '#9a3b2c'); for (const s of [-1.3, 1.3]) box('boards', B.left, s, v - .30, .5, .08, .08, .9, '#5b4634'); }
  }
  let shore = z; const jx = x + 13; while (shore > -40 && terrainH(jx, shore) > LAKE.level + .1) shore -= .5; 
  const deck = LAKE.level + .62, { box, rod, lathe, ORIGIN, vary, rnd: r } = KIT; KIT.zone = 'lake';
  for (let i = 0; i < 46; i++) box('boards', ORIGIN, jx, deck, shore + 3 - i * .44, 2.3, .07, .415, '#93836f', { by: vary(.16) }); for (let i = 0; i < 6; i++) box('boards', ORIGIN, jx, deck + .004, shore - 16.5 - i * .43, 6, .07, .41, '#93836f', { by: vary(.16) });
  for (const side of [-1, 1]) { // piles gone green at the water line, carrying beams, a rubbing strip at each berth
    box('boards', ORIGIN, jx + side * .91, deck - .14, shore - 7, .15, .21, 20.4, '#6b5947');
    for (let i = 0; i < 6; i++) { const z = shore + 1.5 - i * 3.4, x = jx + side * 1.18; rod('boards', [x, deck - 1.7, z], [x + (r() - .5) * .06, deck + .62, z + (r() - .5) * .06], .12, .105, 9, '#6d5c4a', { caps: true, shade: v => v < .5 ? .45 : 1 }); lathe('metal', { ...ORIGIN, o: [x, deck + .60, z] }, [[.125, 0], [.125, .05], [0, .09]], 9, '#8f7d5c'); box('trim', ORIGIN, x + side * .13, deck - .25, z, .07, .5, .16, '#1d1f22'); }
  }
  // Build a continuous, tapered hull from cross-sections. The upper lip, planked
  // interior, stripe and seats use vertex colours in a single mesh per boat.
  const hullMat = new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.48});
  function rowboat(x,z,paint,phase) {
    const pos=[], tint=[], col=new THREE.Color();
    const panel = (a,b,c,d,ink) => {
      col.setHex(ink);
      for(const p of [a,b,c,c,b,d]) {pos.push(...p);tint.push(col.r,col.g,col.b);}
    };
    const section=(i,side)=>{
      const t=i/16, w=.014+.714*(1-Math.pow(Math.abs(t*2-1),2.15)), y=.46+.16*Math.pow(t*2-1,2);
      const at=(scale,h)=>[side*scale*w,h,3.85*t-1.925];
      return [at(0,-.22),at(.68,-.07),at(.97,y-.115),at(1,y-.055),at(1.015,y),at(.89,y),at(.61,.105),at(0,.105)];
    };
    for(const side of [-1,1]) for(let i=0;i<16;i++){
      const a=section(i,side), b=section(i+1,side);
      [0x483a2d,paint,0xffefd0,paint,0xb98043,0xe1d5b7,i%2?0x98683c:0xad7845].forEach((ink,k)=>panel(a[k],b[k],a[k+1],b[k+1],ink));
    }
    for(const seat of [-.95,0,.94]) {
      const w=seat ? .49 : .635;
      panel([-w,.39,seat-.15],[w,.39,seat-.15],[-w,.39,seat+.15],[w,.39,seat+.15],0xc79258);
      panel([-w,.39,seat+.15],[w,.39,seat+.15],[-w,.33,seat+.15],[w,.33,seat+.15],0x79502e);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
    geo.computeVertexNormals();
    const boat=new THREE.Mesh(geo,hullMat);
    boat.position.set(x,LAKE.level,z);
    boat.castShadow=boat.receiveShadow=true;
    boat.userData.moving = true;
    scene.add(boat);
    MOVERS.push(()=>{
      boat.position.y=LAKE.level+.026*Math.sin(simT*1.73+phase);
      boat.rotation.z=.037*Math.sin(simT*2.24+phase);
      boat.rotation.x=.022*Math.cos(simT*1.6+phase);
    });
  }
  rowboat(jx+2.6,shore-6,0xbe4935,0);
  rowboat(jx-2.7,shore-11,0x276287,1.8);
  for (let i = 0; i < 12; i++) { const a = i * .5236, q = .19 + .06 * r(), X = x - 9 + Math.cos(a) * .85, Z = z + 4 + Math.sin(a) * .85; lathe('stone', KIT.spun({ ...ORIGIN, o: [X, terrainH(X, Z) - .05, Z] }, 'b', r() * 6), [[q * .9, 0], [q, q * .7], [q * .65, q * 1.25], [0, q * 1.35]], 7, '#8a857b', { by: vary(.2) }); }
  for (const [a, b] of [[-2.4, 0], [2.2, .8]]) { const y = terrainH(x - 9 + a, z + 4) + .2; rod('boards', [x - 9 + a, y, z + 3 + b], [x - 9 + a, y, z + 5.1 + b], .22, .20, 10, '#7b6349', { caps: true }); }
}
// The hangar: ribbed steel over a concrete foot, sliding doors toward the apron.
const hangar = building({ x: -138, z: 22, w: 34, d: 24, h: 10, name: 'the hangar' });
{
  const { faces, core, wall, sheet, box, rod, vary, at, gravelStrip } = KIT; KIT.zone = 'field';
  const T = faces({ x: -138, z: 22, y: hangar.floor, w: 34, d: 24, h: 10 }), STEEL = '#a8aca6', DARK = '#4b5155', F = T.right; core(T.H, 34, 24, 9.8);
  for (const f of T.sides) {
    const glass = f.side === 'right' ? [] : Array.from({ length: Math.round(f.len / 4.8) }, (_, i, a) => ({ u: ((i + .5) / Math.round(f.len / 4.8) - .5) * f.len, y: 7.3, w: 2.6, h: 1 }));
    sheet('trim', f, -f.len / 2 - .05, f.len / 2 + .05, -.6, .55, .05, '#8d8a82'); box('trim', f, 0, .56, .03, f.len + .1, .03, .05, '#77746d', { skip: 'C' });
    wall('ribbed', f, -f.len / 2, f.len / 2, .55, 9.7, glass, 0, STEEL, { step: 2.4 }); for (const q of glass) { KIT.reveal('trim', f, q, 0, .1, DARK); KIT.glassOn(f, q.u, q.y + .5, q.w, q.h, -.08, 3); for (const v of [-.65, 0, .65]) box('metal', f, q.u + v, q.y + .5, -.04, .05, 1, .06, '#6b7276', { skip: 'C' }); box('metal', f, q.u, q.y - .03, .05, q.w + .2, .05, .12, '#7b8184', { skip: 'C' }); }
    box('metal', f, 0, 9.86, .06, f.len + .24, .44, .12, DARK, { skip: 'C' }); for (const s of [-1, 1]) box('metal', f, s * (f.len / 2 - .08), 5, .03, .26, 9.5, .09, '#878d8c', { skip: 'C' });
    for (const t of f === F ? [-.985, .985] : [-.96, 0, .96]) { rod('metal', at(f, t * f.len / 2, .2, .16), at(f, t * f.len / 2, 9.6, .16), .07, .07, 8, '#70777a'); for (const y of [1.5, 4.5, 7.5]) box('metal', f, t * f.len / 2, y, .1, .22, .04, .16, '#5d6467'); }
  }
  sheet('ribbed', { ...T.H, b: T.H.c.map(v => -v), c: T.H.b, o: [-138, hangar.top, 22] }, -17, 17, -12, 12, 0, '#9a9d9a');
  // Six leaves on two rails. Their middle rail, window strip and dents make the size readable.
  for (let i = 0; i < 6; i++) { const u = 8.4 - i * 3.35, w = .20 + (i % 2) * .10; box('ribbed', F, u, 3.62, w, 3.32, 7.16, .08, i % 2 ? '#5f7480' : '#677d8a', { by: vary(.05) }); for (const s of [-1, 1]) box('metal', F, u + s * 1.61, 3.62, w + .05, .09, 7.16, .05, '#4d5e68', { skip: 'C' }); for (const v of [.12, 3.2, 7.12]) box('metal', F, u, v, w + .05, 3.3, .14, .05, '#4d5e68', { skip: 'C' }); KIT.glassOn(F, u, 5.95, 2.5, .8, w + .062, 3); for (const s of [-1.25, -.42, .42, 1.25]) box('metal', F, u + s, 5.95, w + .07, .06, .9, .05, '#4d5e68', { skip: 'C' }); for (const s of [-1, 1]) box('metal', F, u, 5.95 + s * .43, w + .07, 2.6, .07, .05, '#4d5e68', { skip: 'C' }); box('metal', F, u + 1.35, 1.25, w + .08, .06, .42, .07, '#23282b'); }
  for (const w of [.16, .28]) { box('metal', F, 0, 7.42, w + .02, 21.6, .18, .10, '#3a4145'); box('metal', F, 0, .05, w, 21, .05, .05, '#3a4145'); } box('metal', F, 0, 7.62, .28, 21.8, .06, .62, DARK); // rails under a weather hood
  for (const u of [-10.8, 10.8]) { box('trim', F, u, .5, .7, .18, 1.0, .18, '#c79a2a'); box('trim', F, u, .62, .7, .185, .22, .185, '#1f1f1e'); } for (const u of [-6.7, 0, 6.7]) { box('metal', F, u, 8.42, .22, .10, .10, .4, DARK); box('lamp', F, u, 8.32, .46, .42, .10, .22, null); box('metal', F, u, 8.40, .46, .48, .07, .28, DARK); }
  { const f = T.back; box('metal', f, -11.6, 1.25, .06, 1.1, 2.2, .06, '#56666f'); box('metal', f, -11.6, 2.42, .30, 1.5, .05, .6, DARK); } gravelStrip(-138, 22, 17, 12, .9);
}
/* The eight houses along the road. No two are alike, but they share one valley's habits: a stone foot, lime plaster below or
   weathered logs all the way down, deep eaves, geraniums, firewood against a dry wall. Openings are placed from -1 to 1
   along each wall, seen from outside. */
{
  const { house, vine, bench, pot, firewood, flowerBed, chimney, lantern, splitRail, gravelStrip, box, rod, geraniums, moved, stones, dormer } = KIT;
  const RED = { flowers: 1 }, glazed = { sill: null }, tall = (t, w = .96) => [t, w, 2.06, .10, { style: glazed }], DOOR = o => [0, 1.06, 2.12, 0, { door: { ...o } }];
  const windows = (a, b, c, d) => ({ front: a, back: b, left: c, right: d }), pair = t => [[t - .10, .74], [t + .10, .74]];
  const plans = [
    w => ({ // 1 the old farm: logs from the foot up, silver shingles, one long gallery on carved posts
      plinth: .55, storeys: [
        { to: 2.9, floor: .05, k: 'planks', hex: '#6e4d36', logs: true, style: { wood: '#9a7350', frame: '#7d5a3d', sill: null }, ...windows([[-.80, .72, .86], [-.52, .72, .86], [-.27, .72, .86], DOOR({ leaf: '#54351f', steps: 2 }), [.38, .72, .86], [.62, .72, .86], [.84, .72, .86]], [[-.6, .72, .86], [.1, .72, .86], [.6, .72, .86]], [[-.55, .72, .86], [.1, .72, .86], [.6, .72, .86]], [[-.5, .72, .86], [.5, .72, .86]]) },
        { to: 5.8, k: 'planks', hex: '#5e3d29', logs: true, style: { wood: '#94704e', frame: '#6d4a31', sill: null }, ...windows([[-.74, .72, .86, .98], [-.44, .72, .86, .98], tall(0, .9), [.44, .72, .86, .98], [.74, .72, .86, .98]], [[-.5, .72, .86], [.5, .72, .86]], [[-.4, .72, .86], [.4, .72, .86]], [[-.4, .72, .86], [.4, .72, .86]]) }],
      gable: { k: 'boards', hex: '#8f6d4c', front: [[0, .8, 1.5, .25]], back: [[0, .5, .6, 1]] },
      balconies: [{ u0: -w / 2 - .5, u1: w / 2 + .5, y: 2.92, dep: 1.2, wood: '#8c7157', posts: [-w * .53, -w * .31, w * .31, w * .53] }, { u0: -w * .27, u1: w * .27, y: 5.95, dep: .85, wood: '#97785a', ends: [true, true] }],
      cover: { skin: 'slate', hex: '#79726a', wood: '#735439', under: '#64482f', gutter: null, guard: true }
    }), w => ({ // 2 plastered to the eaves, grey painted stonework, dark gable
      storeys: [
        { to: 2.95, k: 'plaster', hex: '#f0e6d6', quoins: '#a9a294', style: { paint: true, wood: '#6b4a30' }, ...windows([[-.74], [-.42], DOOR({ leaf: '#4e3322', frame: '#9b978e' }), [.42], [.74]], [[-.5], [.5]], [[-.55], [.05], [.6]], [[-.5], [.5]]) },
        { to: 5.8, k: 'plaster', hex: '#f0e6d6', quoins: '#a9a294', style: { paint: true, wood: '#6b4a30' }, ...windows([[-.74], [-.42], [0], [.42], [.74]], [[-.5], [.5]], [[-.5], [.5]], [[-.5], [.5]]) }],
      gable: { k: 'boards', hex: '#4a382b', front: [[0, .8, 1.5, .3]], back: [[-.2, .6, .7, .8], [.2, .6, .7, .8]] },
      balconies: [{ u0: -w * .24, u1: w * .24, y: 6.02, dep: .85, wood: '#6b4b33' }],
      cover: { skin: 'slate', hex: '#59534c', wood: '#4d382a', under: '#4a382b', gutter: '#4a413b' }
    }), w => ({ // 3 red-brown stain, galleries on two floors heavy with flowers
      storeys: [
        { to: 2.9, k: 'plaster', hex: '#f3ead9', style: { wood: '#6d3a24', frame: '#5c2f1d', sill: null }, ...windows([[-.80], [-.52], [-.27], DOOR({ leaf: '#7a4626', frame: '#5c2f1d' }), [.46], [.76]], [[-.6], [0], [.6]], [[-.55], [.1], [.6]], [[-.6], [-.1], [.5]]) },
        { to: 5.8, k: 'planks', hex: '#71402a', style: { wood: '#7c4a30', frame: '#5e3220', sill: null }, ...windows([[-.76], tall(-.40), [-.05], tall(.36), [.74]], [[-.5], [.5]], [[-.45], [.45]], [tall(-.5), [.4]]) }],
      gable: { k: 'boards', hex: '#6a3a26', front: [[0, 1, 1.75, .2]], back: [[0, .8, .9, .7]] },
      balconies: [{ u0: -w / 2 - .1, u1: w / 2 + 1.1, y: 2.92, wood: '#74442c', posts: [-w * .48, -w * .34, w * .34, w * .48], ends: [true, false], ...RED }, { side: 'left', u0: -4.8, u1: .6, y: 2.92, wood: '#74442c', ends: [false, true], ...RED }, { u0: -w * .30, u1: w * .30, y: 5.95, dep: .9, wood: '#74442c', ...RED }],
      cover: { skin: 'tiles', hex: '#6d4c40', wood: '#5e3423', under: '#6b3f2a', gutter: '#6a4a38' }
    }), w => ({ // 4 warm larch logs, green shutters, flower boxes instead of a balcony
      plinth: .95, plinthInk: '#cfc9bd', storeys: [
        { to: 2.9, floor: .15, k: 'planks', hex: '#8d5531', logs: true, style: { wood: '#c39a62', frame: '#9a6238', shutters: '#3f7360', ajar: .12, sill: null }, ...windows([[-.77, .84], [-.36, .84], DOOR({ leaf: '#7d4b28', steps: 3 }), [.36, .84], [.77, .84]], [[-.5], [.5]], [[-.55], [.05], [.6]], [[-.5], [.5]]) },
        { to: 5.8, k: 'planks', hex: '#80492a', logs: true, style: { wood: '#c39a62', frame: '#8f5832', shutters: '#3f7360', ajar: .12, sill: null }, ...windows([[-.64, .84], [-.22, .84], [.22, .84], [.64, .84]], [[-.5], [.5]], [[-.5], [.5]], [[-.5], [.5]]) }],
      gable: { k: 'planks', hex: '#77432a', style: { wood: '#c39a62' }, front: [[-.13, .62, .8, .75], [.13, .62, .8, .75]], back: [[0, .7, .8, .8]] },
      cover: { skin: 'tiles', hex: '#8a5843', wood: '#7a4629', under: '#8a5230', gutter: '#7a4a35' }
    }), w => ({ // 5 the one everybody photographs: white, green shutters, a band of geraniums
      storeys: [
        { to: 2.9, k: 'plaster', hex: '#f5ebda', style: { wood: '#80552f', shutters: '#3d5a47' }, ...windows([[-.76], [-.40], DOOR({ leaf: '#6b4426' }), [.40], [.76]], [[-.6], [0], [.6]], [[-.6], [0], [.6]], [[-.5], [.5]]) },
        { to: 5.8, k: 'planks', hex: '#7d5233', style: { wood: '#a87a4c', frame: '#704628', sill: null }, ...windows([[-.74], tall(-.36), [0], tall(.36), [.74]], [[-.5], [.5]], [[-.5], [.5]], [[-.5], [.5]]) }],
      gable: { k: 'boards', hex: '#8a6240', front: [[0, .84, .95, .85]], back: [[0, .84, .95, .85]] },
      balconies: [{ u0: -w * .47, u1: w * .47, y: 2.92, wood: '#80593a', ...RED }],
      cover: { skin: 'tiles', hex: '#7a5241', wood: '#6f4c30', under: '#7a5636' }
    }), w => ({ // 6 cream and silver: larch gone grey, shingles held down with stones
      storeys: [
        { to: 2.9, k: 'plaster', hex: '#e8dcc3', style: { wood: '#5d4633' }, ...windows([[-.74], [-.42], [0, 1.24, 2.3, 0, { arch: true, door: { leaf: '#5f4833', light: false } }], [.44], [.76]], [[-.5], [.5]], [[-.5], [.1], [.6]], [[-.5], [.5]]) },
        { to: 5.8, k: 'planks', hex: '#8b7d6d', style: { wood: '#7b6551', frame: '#786857', sill: null }, ...windows([[-.70], tall(-.26), tall(.26), [.70]], [[-.5], [.5]], [[-.5], [.5]], [[-.5], [.5]]) }],
      gable: { k: 'boards', hex: '#9a8b79', front: [[0, .9, 1.65, .22]], back: [[0, .7, .8, .8]] },
      balconies: [{ u0: -w * .47, u1: w * .47, y: 2.92, wood: '#95846f', flowers: 2 }, { u0: -w * .22, u1: w * .22, y: 5.95, dep: .85, wood: '#95846f', flowers: 2 }],
      cover: { skin: 'slate', hex: '#837c72', wood: '#7e6d5a', under: '#75624e', gutter: '#6e675e' }
    }), w => ({ // 7 built ten years ago: smooth render, honey larch, dark tiles, solar panels
      storeys: [
        { to: 2.9, k: 'plaster', hex: '#ebe3d6', style: { wood: '#c8a070' }, ...windows([[-.68, 1.5, 1.3, .8], [-.30, .8, 1.3, .8], DOOR({ leaf: '#8a5c34', frame: '#a9793f' }), [.52, 2.2, 2.06, .08, { style: glazed }]], [[-.6, 1.2], [.1], [.6, 1.2]], [[-.5, 1.2], [.5, 1.2]], [[-.5, 1.2], [.5, 1.2]]) },
        { to: 5.8, k: 'plaster', hex: '#ebe3d6', style: { wood: '#c8a070' }, ...windows([[-.66, 1.2], tall(-.22, 1.5), tall(.22, 1.5), [.66, 1.2]], [[-.5, 1.2], [.5, 1.2]], [[-.5, 1.2], [.5, 1.2]], [[-.5, 1.2], [.5, 1.2]]) }],
      gable: { k: 'boards', hex: '#a87a4a', style: { wood: '#c8a070' }, front: [[-.12, .9, 1.4, .4], [.12, .9, 1.4, .4]], back: [[0, 1.2, 1.1, .7]] },
      balconies: [{ u0: -w * .48, u1: w * .48, y: 2.92, dep: 1.25, wood: '#ab7c4c', holes: false, flowers: 1 }],
      cover: { skin: 'tiles', hex: '#5b5650', wood: '#9a7046', under: '#ad8050', gutter: '#4c4a48', guard: false }
    }), w => ({ // 8 oxblood shutters, a pear trained up the wall, old orange tiles
      storeys: [
        { to: 2.9, k: 'plaster', hex: '#eee1cb', style: { wood: '#77502f', shutters: '#6d3027', ajar: .10 }, ...windows([[-.72], [-.36], DOOR({ leaf: '#5d3b22' }), [.38], [.74]], [[-.5], [.5]], [[-.55], [.05], [.6]], [[-.5], [.5]]) },
        { to: 5.8, k: 'planks', hex: '#75492d', style: { wood: '#93683f', frame: '#663f26', shutters: '#6d3027', sill: null, ajar: .1 }, ...windows([[-.66], tall(0), [.66]], [[-.5], [.5]], [[-.5], [.5]], [[-.5], [.5]]) }],
      gable: { k: 'boards', hex: '#7f5a3a', front: [[0, .9, 1.55, .25]], back: [[0, .7, .8, .8]] },
      balconies: [{ u0: -w * .45, u1: w * .20, y: 2.92, wood: '#7d5535', ...RED }],
      cover: { skin: 'tiles', hex: '#955f47', wood: '#68462c', under: '#74502f', gutter: '#6b5241' }
    })];
  rnd = mulberry32(-332358951); // houses
  let n = 0;
  for (let i = 0; i < 9; i++) {
    const x = -150 + i * 34 + (rnd() - .5) * 6; if (Math.abs(x + 63) < 14) continue;
    const z = 86 + (rnd() - .5) * 6, w = 10 + rnd() * 3, d = 9.6; rnd(); rnd(); const h = 5.8;
    KIT.zone = i < 4 ? 'west' : i < 7 ? 'middle' : 'east';
    const { top, floor } = building({ x, z, w, d, h, land: false, name: 'a house' });
    const rise = 3.6 + rnd() * .7, front = z - d / 2; gableShadow(x, top, z, w, d, rise, 1.25);
    addBox(x, top + rise / 2, z, w / 2 - 1.5, rise / 2, d / 2 + .3, 'a house roof');
    const drive = x + w / 2 + 2.2, B = house({ x, z, y: floor, w, d, h, rise, ...plans[n](w) }), F = B.front, half = w / 2;
    townPath([[x, roadZ(x) + 6.4], [x, front]], 1.45, pathMat, 1.45, .055);
    townPath([[drive, roadZ(drive) + 4.5], [drive, z + 1]], 3.4, pathMat, 3.4, .048);
    gravelStrip(x, z, half, d / 2, n === 1 || n === 6 ? 1.2 : .95);
    { const s = [1, -1, 1, -1, 1, 1, -1, 1][n], cz = d * [.18, .1, -.05, .2, .18, .12, .2, .05][n], cx = s * w * .22; if (n !== 6) chimney(B.H, cx, h + rise * (1 - .44) - .1, cz, { tall: 1.95 + .3 * (n % 2), hex: ['#8f877a', '#e4ddd0', '#ded6c8', '#d8cfc0', '#e8e1d4', '#c9bfac', '', '#d9cbb4'][n], k: n === 0 ? 'stone' : 'plaster' }); }
    lantern(F, .82, 2.02, plans[n] && (n === 0 || n === 3) ? .05 : 0);
    // What people leave against a wall.
    [() => { firewood(F, -half + .3, -1.6, 1.15, .1); bench(F, 1.9, .55, 1.6, '#8b7359'); vine(F, half - .5, .3, 3.4, 1.1, .1); pot(F, 1.0, .5); },
      () => { bench(F, -2.35, .5, 1.9); pot(F, 1.05, .5, .22, 3); pot(F, -1.05, .5, .22, 3); flowerBed(F, 1.7, half - .4, .5, .6); firewood(B.left, -4.2, -1.4, 1.3, .1); },
      () => { pot(F, -1.1, .55, .2); pot(F, 1.1, .55, .2); bench(F, 2.6, .55, 1.6); flowerBed(F, -half + .3, -1.6, .45, .5); },
      () => { for (const t of [-.77, -.36, .36, .77]) geraniums(moved(F, t * half, 0, .05), -.46, .46, 1.02, .12, 1); for (const t of [-.64, -.22, .22, .64]) geraniums(moved(F, t * half, 0, .05), -.46, .46, 3.76, .12, 1); for (const [u, q] of [[1.6, 0], [2.3, 6], [-1.5, 7]]) pot(F, u, .5, .2, q); firewood(B.right, -3.6, -.6, 1.5, .1); },
      () => { bench(F, 2.4, .52, 1.8); pot(F, -1.05, .5); pot(F, 1.05, .5); pot(F, 3.8, .5, .16, 6); flowerBed(F, -half + .3, -1.7, .45, .6); firewood(B.left, .4, 4.2, 1.35, .1); },
      () => { bench(F, -2.5, .52, 1.8, '#968772'); firewood(F, 1.5, half - .4, .72, .08); pot(F, 1.15, .5, .2, 3); flowerBed(B.right, -4, 3, .5, .5); vine(B.left, 1.2, .3, 3, 1.3); },
      () => { for (const u of [-1.05, 1.05]) pot(F, u, .5, .24, 5, '#55565a'); flowerBed(F, -half + .3, -1.8, .55, .5, [5, 7, 7, 7]); const S = B.slopes[1]; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { box('metal', S, -3.2 + i * 1.06, S.L * .40 + j * 1.72, .09, 1.02, 1.68, .035, '#0d1420'); box('metal', S, -3.2 + i * 1.06, S.L * .40 + j * 1.72, .111, .012, 1.66, .004, '#8d9296', { skip: 'C' }); } rod('metal', KIT.at(B.H, -2.4, h + 1.6, 1.8), KIT.at(B.H, -2.4, h + 4.4, 1.8), .11, .11, 10, '#8c8f90'); rod('metal', KIT.at(B.H, -2.4, h + 4.5, 1.8), KIT.at(B.H, -2.4, h + 4.62, 1.8), .20, .06, 10, '#7c7f80', { caps: true }); },
      () => { vine(F, half - 1.35, .35, 5.2, 1.15); bench(F, -2.35, .52, 1.6); pot(F, 1.1, .5, .2, 3); pot(F, -1.1, .5, .2, 0); flowerBed(F, -half + .3, -3.4, .45, .6); firewood(B.right, -4, -.8, 1.2, .1); }][n]();
    if (n === 5) stones(B.slopes); if (n === 6) dormer(B, -1, -.6, { wide: 2.8, tall: 1.4, hex: '#a87a4a', cover: '#5b5650', wood: '#9a7046' }); if (n === 3) dormer(B, 1, .4, { hex: '#7f4c2e', k: 'planks', cover: '#8a5843', wood: '#b98d58' });
    // A split-rail fence keeps the cows out of the garden: along the front, and back past one side of the house.
    const west = x - half - 3, line = front - 5.4, tall = n % 3 ? 1.08 : .95; splitRail([[west, z + 3 + n % 3 * 2], [west, line], [x - 1.2, line]], { tall }); splitRail([[x + 1.2, line], [drive - 2.1, line]], { tall });
    n++;
  }
}
KIT.finish();

{
  const pavement = new THREE.BufferGeometry();
  pavement.setAttribute('position', new THREE.Float32BufferAttribute(paving.positions, 3));
  pavement.setAttribute('uv', new THREE.Float32BufferAttribute(paving.uvs, 2));
  pavement.setIndex(paving.indices);
  pavement.computeVertexNormals();
  const paths = new THREE.Mesh(pavement, pathMat);
  paths.receiveShadow = true;
  scene.add(paths);
  const details = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ roughness: .76 }), townParts.length);
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  townParts.forEach(({ x, y, z, w, h, d, color }, i) => {
    details.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z));
    details.setColorAt(i, tint.setHex(color));
  });
  details.castShadow = details.receiveShadow = true;
  scene.add(details);
  townParts.length = 0;
}

/* ---------- water tower (orbit target: riser pipe, steel catwalk, ladder, aviation beacon) ---------- */
const TOWER = { x: 62, z: -64 };
CASTERS.valley.push({ x: TOWER.x, z: TOWER.z, hw: 4, hd: 4, y0: 13, h: 21 }, { x: TOWER.x, z: TOWER.z, hw: .6, hd: .6, h: 14 }, { x: -20.4, z: -214, hw: 2.3, hd: 2.3, h: 14, foot: true });
{
  const base = terrainH(TOWER.x, TOWER.z);
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d969d, roughness: 0.42, metalness: 0.72 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x4b535b, roughness: 0.52, metalness: 0.75 });
  const tankTex = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#c9d4da'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(80,90,100,.18)'; g.fillRect(i * w / 16, 0, 2, h); } g.fillStyle = 'rgba(70,80,90,.25)'; g.fillRect(0, h * .48, w, 3); g.fillStyle = '#2f5d7e'; g.font = '800 34px Manrope, sans-serif'; g.textAlign = 'center'; for (const u of [.25, .75]) { g.fillText('ALPINE', w * u, h * .40, w * .4); g.font = '700 25px Manrope, sans-serif'; g.fillText('FLYING FIELD', w * u, h * .74, w * .42); g.font = '800 34px Manrope, sans-serif'; } });
  const tankM = new THREE.MeshStandardMaterial({ map: tankTex, roughness: 0.48, metalness: 0.42 });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, 6.2, 40), tankM); tank.position.set(TOWER.x, base + 17, TOWER.z);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.6, 40), steel); roof.position.set(TOWER.x, base + 21.4, TOWER.z);
  const bot = new THREE.Mesh(new THREE.SphereGeometry(4.3, 40, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), steel); bot.position.set(TOWER.x, base + 13.9, TOWER.z); bot.scale.y = 0.45;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), steel); ball.position.set(TOWER.x, base + 22.9, TOWER.z);
  // central vertical riser pipe
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 14.2, 16), steel); riser.position.set(TOWER.x, base + 7.1, TOWER.z);
  for (const o of [tank, roof, bot, ball, riser]) { o.castShadow = o.receiveShadow = true; scene.add(o); }
  // circular steel catwalk + handrail + stanchions
  const walk = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.1, 0.14, 36, 1, false), darkSteel);
  walk.position.set(TOWER.x, base + 13.85, TOWER.z); walk.castShadow = walk.receiveShadow = true; scene.add(walk);
  for (const ry of [14.4, 14.9]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(5.05, 0.045, 6, 36), darkSteel);
    rail.rotation.x = Math.PI / 2; rail.position.set(TOWER.x, base + ry, TOWER.z); scene.add(rail);
  }
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6), darkSteel);
    post.position.set(TOWER.x + Math.cos(a) * 5.05, base + 14.4, TOWER.z + Math.sin(a) * 5.05); scene.add(post);
  }
  // access ladder along central riser up to catwalk
  for (const sx of [-0.22, 0.22]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 13.9, 6), darkSteel);
    st.position.set(TOWER.x + sx, base + 6.95, TOWER.z + 0.85); scene.add(st);
  }
  for (let y = 0.6; y < 13.8; y += 0.55) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), darkSteel);
    rung.rotation.z = Math.PI / 2; rung.position.set(TOWER.x, base + y, TOWER.z + 0.85); scene.add(rung);
  }
  addAviationBeacon(TOWER.x, base + 23.0, TOWER.z, 0.55);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const a = new V3(TOWER.x + sx * 3.4, base, TOWER.z + sz * 3.4), b = new V3(TOWER.x + sx * 2.6, base + 14, TOWER.z + sz * 2.6);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, a.distanceTo(b), 10), steel);
    leg.position.copy(a).add(b).multiplyScalar(.5); leg.lookAt(b); leg.rotateX(Math.PI / 2); leg.castShadow = true; scene.add(leg);
    addCyl(TOWER.x + sx * 3.0, TOWER.z + sz * 3.0, 0.45, base - 1, base + 14, 'a water-tower leg');
  }
  for (const y of [4.5, 9.5]) for (let i = 0; i < 4; i++) { // cross braces
    const r = 3.4 - y / 14 * 0.8, a0 = i * Math.PI / 2 + Math.PI / 4, a1 = a0 + Math.PI / 2;
    const A = new V3(TOWER.x + Math.cos(a0) * r * 1.414, base + y, TOWER.z + Math.sin(a0) * r * 1.414), B = new V3(TOWER.x + Math.cos(a1) * r * 1.414, base + y, TOWER.z + Math.sin(a1) * r * 1.414);
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, A.distanceTo(B), 6), steel); br.position.copy(A).add(B).multiplyScalar(.5); br.lookAt(B); br.rotateX(Math.PI / 2); br.castShadow = true; scene.add(br);
  }
  addCyl(TOWER.x, TOWER.z, 0.85, base - 1, base + 14, 'the water-tower riser');
  addCyl(TOWER.x, TOWER.z, 4.5, base + 12.5, base + 20.3, 'the water tower');
  addCyl(TOWER.x, TOWER.z, 3.4, base + 20.3, base + 23.3, 'the water tower roof');
  TOWER.y = base + 17;
}

/* ---------- power line (thin wires: obstacle sensors can't see them) ---------- */
const PL_X = 104;
{
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b5139, roughness: 0.9 });
  const wireM = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.6, metalness: 0.4 });
  const tops = [];
  for (let z = -420; z <= 420; z += 60) {
    const x = PL_X + Math.sin(z * 0.01) * 3, b = terrainH(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 13, 8), wood); pole.position.set(x, b + 6.5, z); pole.castShadow = true; scene.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 0.18), wood); arm.position.set(x, b + 12.4, z); arm.castShadow = true; scene.add(arm);
    addCyl(x, z, 0.3, b - 1, b + 13, 'an electricity pole');
    tops.push({ x, z, y: b + 12.65 });
  }
  const geos = [];
  for (let i = 0; i < tops.length - 1; i++) for (const off of [-1.8, 0, 1.8]) {
    const A = tops[i], B = tops[i + 1], pts = [];
    for (let k = 0; k <= 14; k++) { const t = k / 14; pts.push(new V3(lerp(A.x, B.x, t) + off, lerp(A.y, B.y, t) - 1.6 * 4 * t * (1 - t), lerp(A.z, B.z, t))); }
    for (let k = 0; k < pts.length - 1; k++) WIRES.push([pts[k], pts[k + 1]]);
    geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.022, 4, false));
  }
  for (const g of geos) scene.add(new THREE.Mesh(g, wireM));
}
const _ab = new V3(), _ap = new V3();
function wireDist(p) {
  if (!WORLD.city && Math.abs(p.x - PL_X) > 6) return 99;
  let d = 99;
  for (const [a, b] of WIRES) {
    if (Math.abs(a.z - p.z) > 6 && Math.abs(b.z - p.z) > 6) continue;
    _ab.subVectors(b, a); _ap.subVectors(p, a); const t = clamp(_ap.dot(_ab) / _ab.lengthSq(), 0, 1);
    d = Math.min(d, _ap.sub(_ab.multiplyScalar(t)).length());
  }
  return d;
}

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

/* ---------- trees: grown, photographed, planted ----------
   Each kind of tree is grown once when the page opens: a skeleton that reaches for the light, bark along it and sprays of
   leaves at its ends. The finished tree is then photographed from 32 sides into one picture, so a tree far away is a flat
   card of the very tree you meet up close, lit by the same few lines of shader. The two fade into each other.
   For every leaf we work out how much of the sky it sees through the rest of the crown (open) and toward which side (bend).
   That gives dark insides and bright rims at any hour, near and far, without a shadow map. */
const LEAVES = { // cells of leaves.webp in pixels: x, y, width, height. Stalks start at the left edge (branches) or the bottom (sprays)
  spruce: [0, 0, 1024, 512], spruceHang: [1024, 0, 512, 256], larchHang: [1536, 0, 512, 256], larch: [1024, 256, 1024, 256],
  oak: [0, 512, 256, 256], ash: [512, 512, 256, 256], birch: [1024, 512, 256, 256], pine: [1536, 512, 256, 256] // two sprays each, side by side
};
const BARK = { oak: 0, ash: 1, birch: 2, birchFoot: 3, spruce: 4, pine: 5, pineTop: 6, larch: 7 }; // columns of the bottom row, one metre around
const LEAF_GAIN = 1 / 2.6, BARK_GAIN = [.38, .38, .78, .78, .38, .38, .55, .38]; // the picture is stored brighter than life to keep detail in the darks

function treeGrower(seed) {
  const r = mulberry32(seed), pos = [], nor = [], uv = [], dye = [], index = [], area = [], up = new V3(0, 1, 0);
  const vary = k => 1 + (r() - .5) * 2 * k;
  const vertex = (p, n, u, v, c, flex, a) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(u, v); dye.push(c[0], c[1], c[2], flex); area.push(a); return area.length - 1; };
  const grid = (at, rows, cols) => { for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = at + i * (cols + 1) + j, b = a + cols + 1; index.push(a, a + 1, b, b, a + 1, b + 1); } };
  /* Bark around a path of { p, r }. The picture is mirrored up the trunk, so it never needs to repeat. */
  function tube(path, bark, tint, sides, foot = 0) {
    const at = area.length, whole = path[0].r > .09, span = whole ? 1 : path[0].r * 6.3, stride = Math.max(1, Math.round(path.length / path.reduce((s, q, i) => i ? s + q.p.distanceTo(path[i - 1].p) : .01, 0)));
    let s = null;
    path.forEach((q, i) => {
      const d = (path[i + 1] || q).p.clone().sub((path[i - 1] || q).p).normalize(); s = (s || new V3(1, 0, .2)).addScaledVector(d, -(s || new V3(1, 0, .2)).dot(d)).normalize(); const t = d.clone().cross(s), m = i / stride % 2, v = (m > 1 ? 2 - m : m) * .245 + .0025;
      for (let k = 0; k <= sides; k++) {
        const a = k / sides * 6.2832, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a)), flare = foot ? 1 + foot * Math.exp(-Math.max(0, q.p.y) * 3.2) * (1 + .45 * Math.cos(a * 4 + 1) + .25 * Math.cos(a * 3)) : 1, w = whole ? k / sides : 1 - Math.abs(k / sides * 2 - 1);
        const col = typeof bark === 'function' ? bark(q.p.y) : bark; vertex(q.p.clone().addScaledVector(n, q.r * flare), n, (col + .02 + .96 * w * span) / 8, v, tint.map(c => c * BARK_GAIN[col]), 0, 0);
      }
    });
    grid(at, path.length - 1, sides);
  }
  /* A card of leaves along a line of points. side(t) points across it, fold bends its halves down like a roof. */
  function card(line, side, width, [u0, v0, u1, v1], c, { cols = 1, fold = 0, turn = false, flex = 1, out = null } = {}) {
    const at = area.length, rows = line.length - 1, L = line.reduce((s, p, i) => i ? s + p.distanceTo(line[i - 1]) : 0, 0), a = L * Math.abs(width) / ((rows + 1) * (cols + 1));
    line.forEach((p, i) => {
      const t = i / rows, d = (line[i + 1] || p).clone().sub(line[i - 1] || p).normalize(), n = side.clone().cross(d).normalize();
      for (let j = 0; j <= cols; j++) {
        const x = j / cols * 2 - 1, q = p.clone().addScaledVector(side, x * width / 2).addScaledVector(n, -Math.abs(x) * fold * width / 2), nn = n.clone().addScaledVector(side, x * fold); if (out) nn.normalize().add(out(q)); nn.normalize();
        vertex(q, nn, turn ? lerp(u0, u1, t) : lerp(u0, u1, j / cols), turn ? lerp(v0, v1, j / cols) : lerp(v0, v1, t), c, .25 + .75 * t * flex, a);
      }
    });
    grid(at, rows, cols);
  }
  const cell = (name, two = false) => { const [x, y, w, h] = LEAVES[name], s = two && r() < .5 ? w : 0; return [(x + s + 1) / 2048, 1 - (y + h - 1) / 1024, (x + s + w - 1) / 2048, 1 - (y + 1) / 1024]; };
  const curve = (from, dir, len, n, sag) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return from.clone().addScaledVector(dir, len * t).addScaledVector(up, -sag * len * t * t); });
  /* How open each point is: march 26 ways through the leaves and see what light gets through. */
  function finish(thick) {
    const n = area.length, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); }
    const c = (hi[1] - lo[1]) / 26, D = lo.map((v, k) => Math.ceil((hi[k] - v) / c) + 1), dense = new Float32Array(D[0] * D[1] * D[2]), at = i => (Math.floor((pos[i * 3 + 2] - lo[2]) / c) * D[1] + Math.floor((pos[i * 3 + 1] - lo[1]) / c)) * D[0] + Math.floor((pos[i * 3] - lo[0]) / c);
    for (let i = 0; i < n; i++) dense[at(i)] += area[i] * thick / (c * c);
    const ways = []; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) { const l = Math.hypot(x, y, z); ways.push([x / l, y / l, z / l]); }
    const bend = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      let a = 0, bx = 0, by = 0, bz = 0; const leaf = dye[i * 4 + 3] > 0, px = (pos[i * 3] - lo[0]) / c, py = (pos[i * 3 + 1] - lo[1]) / c, pz = (pos[i * 3 + 2] - lo[2]) / c;
      for (const [x, y, z] of ways) {
        let k = 0; const face = leaf ? 1 : Math.max(0, x * nor[i * 3] + y * nor[i * 3 + 1] + z * nor[i * 3 + 2]) * 2; if (!face) continue;
        for (let s = .8; k < 5; s++) { const X = Math.floor(px + x * s), Y = Math.floor(py + y * s), Z = Math.floor(pz + z * s); if (X < 0 || Y < 0 || Z < 0 || X >= D[0] || Y >= D[1] || Z >= D[2]) break; k += dense[(Z * D[1] + Y) * D[0] + X]; }
        const t = Math.exp(-k) * face; a += t; bx += t * x; by += t * y; bz += t * z;
      }
      bend.set([bx * 3 / 26, by * 3 / 26, bz * 3 / 26, a / 26], i * 4);
    }
    const g = new THREE.InstancedBufferGeometry(), put = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), s));
    put('position', pos, 3); put('normal', nor, 3); put('uv', uv, 2); put('dye', dye, 4); put('bend', bend, 4); g.setIndex(new THREE.BufferAttribute(new Uint16Array(index), 1));
    let wide = 0; for (let i = 0; i < n; i++) wide = Math.max(wide, Math.hypot(pos[i * 3], pos[i * 3 + 2]));
    const foot = -.12; g.userData = { wide, half: (hi[1] - foot) / 2, mid: (hi[1] + foot) / 2 }; return g;
  }
  return { r, vary, tube, card, cell, curve, finish };
}

/* Broadleaved trees, pines and bushes: branches grow toward points scattered through the crown until each has been reached. */
function crownTree(seed, { stems, lobes, points, step, radius, bark, rib = [1, 1, 1], leaf, size, sprays, sag = .2, thick, leafy, bends = 1, foot = 1.1, rise = .25, skip = .011 }) {
  const T = treeGrower(seed), { r, vary } = T, nodes = [], goals = [], mid = new V3(); let mass = 0;
  for (const l of lobes) { mass += l[3] ** 2 * l[4]; mid.add(new V3(l[0], l[1], l[2]).multiplyScalar(l[3] ** 2 * l[4])); } mid.divideScalar(mass);
  for (const [x, y, z, w, h] of lobes) for (let i = 0, n = points * w * w * h / mass; i < n; i++) { const a = r() * 6.2832, c = r() * 2 - 1, q = Math.sqrt(1 - c * c), k = Math.cbrt(lerp(.18, 1, r())); goals.push({ p: new V3(x + Math.cos(a) * q * k * w, y + c * k * h, z + Math.sin(a) * q * k * w), near: 0, d: 1e9 }); }
  const reach = i => { for (const g of goals) { const d = g.p.distanceToSquared(nodes[i].p); if (d < g.d) { g.d = d; g.near = i; } } };
  for (const stem of stems) stem.forEach((p, i) => { nodes.push({ p: new V3(...p), up: i ? nodes.length - 1 : -1, kids: [], d: new V3(0, 1, 0), stem: true }); if (i) { const q = nodes[nodes.length - 2]; q.kids.push(nodes.length - 1); nodes.at(-1).d.copy(nodes.at(-1).p).sub(q.p).normalize(); } reach(nodes.length - 1); });
  for (let turn = 0; turn < 60 && goals.length; turn++) {
    const pull = new Map(); for (let i = goals.length; i--;) { const g = goals[i]; if (g.d < (step * 1.25) ** 2) { goals.splice(i, 1); continue; } const s = pull.get(g.near) || pull.set(g.near, new V3()).get(g.near), n = nodes[g.near]; if (g.p.y > n.p.y - step * 3) s.add(g.p.clone().sub(n.p).normalize()); }
    let grew = false;
    for (const [i, s] of pull) {
      const n = nodes[i]; if (s.lengthSq() < .01) continue; s.normalize().addScaledVector(n.d, n.stem ? .1 : .55).add(new V3((r() - .5) * .5, rise + (r() - .5) * .4, (r() - .5) * .5)).normalize();
      const p = n.p.clone().addScaledVector(s, step * vary(.2)); if (n.kids.some(k => nodes[k].p.distanceTo(p) < step * .55)) continue;
      nodes.push({ p, up: i, kids: [], d: s }); n.kids.push(nodes.length - 1); reach(nodes.length - 1); grew = true;
    }
    if (!grew) break;
  }
  // Thickness: every fork carries what its branches carry.
  let ends = 0; for (const n of nodes) if (!n.kids.length) ends++;
  const e = Math.log(ends / stems.length) / Math.log(radius / .007); for (let i = nodes.length; i--;) { const n = nodes[i]; n.r = n.kids.length ? n.kids.reduce((s, k) => s + nodes[k].r ** e, 0) ** (1 / e) : .007; }
  const branch = (from, i, first) => { // follow the thickest way out, start a new tube at every other
    const path = from ? [{ p: from.p, r: Math.min(from.r * .85, nodes[i].r * 1.25) }] : [];
    for (; ;) { const n = nodes[i], kids = n.kids.slice().sort((a, b) => nodes[b].r - nodes[a].r); path.push({ p: n.p, r: n.r }); for (const k of kids.slice(1)) branch(n, k); if (!kids.length) break; i = kids[0]; }
    while (path.length > 2 && path.at(-1).r < skip) path.pop();
    if (path[0].r > skip || first) T.tube(path, bark, rib.map(v => v * vary(.08)), path[0].r > .09 ? 9 : path[0].r > .035 ? 6 : path[0].r > .018 ? 4 : 3, first ? foot : 0);
  };
  nodes.forEach((n, i) => { if (n.up < 0) branch(null, i, true); });
  const outward = q => q.clone().sub(mid).normalize().multiplyScalar(.8);
  for (const n of nodes) {
    const many = n.kids.length ? (n.r < .014 && r() < leafy ? 1 : 0) : sprays; if (!many) continue;
    const hue = vary(.10), light = vary(.16), turn = r() * 6;
    for (let k = 0; k < many; k++) {
      const s = size * vary(.22), a = turn + k * 2.2, side = n.d.clone().cross(new V3(.13, .97, .2)).normalize(), other = side.clone().cross(n.d), d = n.d.clone().addScaledVector(side, Math.cos(a) * (n.kids.length ? 1.2 : .62)).addScaledVector(other, Math.sin(a) * (n.kids.length ? 1.2 : .62)).add(new V3(0, rise * .6, 0)).normalize();
      const face = new V3((r() - .5) * 1.1, 1, (r() - .5) * 1.1).add(outward(n.p)).normalize(), across = d.clone().cross(face).normalize();
      T.card(T.curve(n.p.clone().addScaledVector(d, -.06), d, s, bends, sag * vary(.5)), across, s, T.cell(leaf, true), [LEAF_GAIN * light * hue, LEAF_GAIN * light, LEAF_GAIN * light * (2 - hue)], { fold: .22, cols: 1, out: outward });
    }
  }
  return T.finish(thick);
}

/* Spruce and larch: one straight stem, branches in whorls that sweep out and down, twigs hanging from them. */
function coneTree(seed, { height, wide, low, whorl, arms, between, leaf, hang, bark, rib = [1, 1, 1], trunk, droop, lift, aspect, curtain, ragged, thick, profile, roll, gain = 1 }) {
  const T = treeGrower(seed), { r, vary } = T, lean = [r() - .5, r() - .5].map(v => v * .25), core = y => new V3(lean[0] * Math.sin(y * .45), y, lean[1] * Math.sin(y * .38));
  T.tube([-.35, 0, .12, .35, .8, ...Array.from({ length: 9 }, (_, i) => lerp(1.4, height * .985, i / 8))].map(y => ({ p: core(y), r: trunk * (1 - y / height) ** .85 + .006 })), BARK[bark], rib, 8, .75);
  const arm = (y, a, k) => {
    const u = clamp((y - low) / (height - low), 0, 1), L = wide * profile(u) * k; if (L < .16) return;
    const dir = new V3(Math.sin(a), 0, Math.cos(a)), pitch = lerp(lift[0], lift[1], u ** 1.4) + (r() - .5) * .22, sagging = droop * (1 - u) * vary(.35), rows = L > 1 ? 4 : L > .5 ? 3 : 2;
    const line = Array.from({ length: rows + 1 }, (_, i) => { const t = i / rows; return core(y).addScaledVector(dir, L * t * Math.cos(pitch)).add(new V3(0, L * (t * Math.sin(pitch) - sagging * Math.sin(t * 2.6)), 0)); });
    const [u0, v0, u1, v1] = T.cell(leaf), keep = clamp(L / wide * 1.25, .45, 1), side = new V3(Math.cos(a), (r() - .5) * roll, -Math.sin(a)).normalize(), light = LEAF_GAIN * gain * vary(.18) * lerp(.92, 1.14, u), hue = vary(.07), c = [light * hue, light, light * (2 - hue)];
    const out = () => new V3(dir.x * .55, .35, dir.z * .55);
    T.card(line, side, L * aspect * vary(.15) / keep * (r() < .5 ? 1 : -1), [lerp(u1, u0, keep), v0, u1, v1], c, { cols: 2, fold: .30 * vary(.6), turn: true, flex: .8, out });
    if (L > .55) { const h = T.cell(hang), drop = L * curtain * vary(.3), low = new V3((r() - .5) * .5, -1, (r() - .5) * .5).normalize(); T.card(line.map(p => p.clone().addScaledVector(low, drop * .39)), low, drop, [h[0], h[3], h[2], h[1]], c.map(v => v * .92), { turn: true, flex: .8, out }); }
  };
  for (let y = low; y < height * .97; y += whorl * vary(.3) * lerp(1.1, .75, y / height)) {
    const turn = r() * 6.2832, n = Math.round(arms * vary(.2)); for (let j = 0; j < n; j++) if (r() > ragged) arm(y + (r() - .5) * whorl * .5, turn + (j + (r() - .5) * .5) / n * 6.2832, vary(.20));
    for (let j = 0; j < between; j++) arm(y + r() * whorl, r() * 6.2832, .35 + r() * .45);
  }
  for (let j = 0; j < 3; j++) { const [u0, v0, u1, v1] = T.cell(leaf), a = j * 1.05; T.card([core(height * .925), core(height * .965), core(height * 1.004)], new V3(Math.cos(a), 0, Math.sin(a)), height * .055, [lerp(u0, u1, .62), v0, u1, v1], [LEAF_GAIN, LEAF_GAIN, LEAF_GAIN], { turn: true, flex: .5 }); }
  return T.finish(thick);
}

/* About ten metres tall at scale 1, bushes about 1.7. Order matters: city.js and nature.js name them by number. */
const TREES = { oak: 0, ash: 1, birch: 2, pine: 3, spruce: 4, larch: 5, bush: 6 };
const TREE_MODELS = [
  crownTree(11, { stems: [[[0, -.35, 0], [.02, 0, 0], [.03, .3, .01], [.05, .8, .02], [.02, 1.5, .06], [-.06, 2.2, .08], [-.02, 2.9, .02], [.10, 3.6, -.04]]], lobes: [[0, 6.9, 0, 2.4, 2.5], [1.6, 5.6, .5, 1.6, 1.4], [-1.5, 5.9, 1.0, 1.6, 1.5], [.1, 5.3, -1.8, 1.5, 1.4], [-1.2, 7.6, -1.0, 1.5, 1.5], [.9, 7.7, 1.2, 1.4, 1.4], [-.2, 4.7, 1.9, 1.2, .9]],
    points: 900, step: .36, radius: .21, bark: BARK.oak, leaf: 'oak', size: .70, sprays: 5, leafy: .9, thick: .24 }),
  crownTree(29, { stems: [[[0, -.35, 0], [0, 0, 0], [.02, .3, 0], [.05, .9, .02], [.10, 1.7, 0], [.08, 2.5, -.05], [.02, 3.3, -.03], [0, 4.1, .05], [.06, 4.9, .08]]], lobes: [[.1, 7.7, 0, 1.9, 2.0], [1.3, 6.0, -.6, 1.5, 1.7], [-1.3, 6.2, .5, 1.5, 1.8], [.2, 5.4, 1.5, 1.4, 1.5], [-.5, 5.0, -1.4, 1.4, 1.3], [.9, 8.1, .7, 1.1, 1.1], [-1.9, 4.6, -.3, 1.0, .9]],
    points: 800, step: .38, radius: .18, bark: BARK.ash, leaf: 'ash', size: .68, sprays: 6, leafy: .8, thick: .22, sag: .34 }),
  crownTree(5, { stems: [[[0, -.35, 0], [0, 0, 0], [.03, .4, 0], [.06, 1.2, .03], [.04, 2.1, .06], [-.03, 3.0, .04], [-.05, 3.9, -.02], [.02, 4.8, -.05], [.06, 5.7, 0], [.03, 6.6, .04], [0, 7.5, .02]]], lobes: [[0, 7.9, 0, .95, 1.75], [.6, 6.3, .4, 1.1, 1.5], [-.6, 6.0, -.4, 1.1, 1.6], [.2, 4.9, -.8, 1.0, 1.3], [-.3, 4.6, .9, 1.0, 1.3], [.9, 4.3, .1, .8, 1.0]],
    points: 600, step: .32, radius: .125, bark: y => y < 1.1 ? BARK.birchFoot : BARK.birch, leaf: 'birch', size: .60, sprays: 5, leafy: .9, bends: 2, thick: .20, sag: .95, foot: .6, rise: .42 }),
  crownTree(17, { stems: [[[0, -.35, 0], [.0, 0, 0], [.03, .35, 0], [.10, 1.1, .02], [.18, 2.0, .05], [.20, 2.9, .02], [.12, 3.8, -.06], [.04, 4.7, -.08], [.08, 5.6, 0], [.18, 6.5, .06], [.15, 7.4, .04]]], lobes: [[.2, 8.4, 0, 1.6, 1.0], [1.6, 7.2, .4, 1.5, .8], [-1.4, 7.4, .7, 1.5, .8], [-.3, 6.2, -1.7, 1.4, .7], [.6, 5.7, 1.8, 1.3, .6], [-1.7, 5.9, -.6, 1.2, .6], [1.5, 5.6, -1.2, 1.1, .55]],
    points: 650, step: .34, radius: .185, bark: y => y < 3.6 ? BARK.pine : BARK.pineTop, leaf: 'pine', size: .56, sprays: 6, leafy: .8, thick: .28, sag: -.10, foot: .55, rise: .45 }),
  coneTree(7, { height: 9.7, wide: 2.05, low: .55, whorl: .36, arms: 6, between: 3, leaf: 'spruce', hang: 'spruceHang', bark: 'spruce', trunk: .175, droop: .20, lift: [-.16, .62], aspect: .62, curtain: .42, ragged: .16, thick: .22, profile: u => (1 - u) ** .82 * (.86 + .14 * Math.min(1, u * 7)) + .03, roll: .7, gain: 1.3 }),
  coneTree(31, { height: 9.7, wide: 2.0, low: 1.35, whorl: .40, arms: 5, between: 4, leaf: 'larch', hang: 'larchHang', bark: 'larch', trunk: .165, droop: .14, lift: [-.10, .45], aspect: .56, curtain: .50, ragged: .16, thick: .15, profile: u => (1 - u) ** .74 * (.70 + .30 * Math.min(1, u * 4)) + .03, roll: 1.0, gain: 1.3 }),
  crownTree(43, { stems: [[[.1, -.2, 0], [.16, .1, .02], [.28, .35, .05]], [[-.1, -.2, .08], [-.18, .1, .14], [-.3, .32, .24]], [[0, -.2, -.1], [0, .12, -.18], [.04, .36, -.32]]], lobes: [[0, .85, 0, .95, .75], [.55, .6, .3, .65, .5], [-.55, .62, .25, .65, .55], [.1, .58, -.6, .65, .5]],
    points: 330, step: .18, radius: .035, bark: BARK.ash, leaf: 'birch', size: .36, sprays: 5, leafy: .9, thick: .30, foot: 0, skip: .012 })
];

/* One light for bark, leaves and cards. s: share of the sun that gets through the crown, lit: share left by buildings and
   neighbouring trees, n: slope of this leaf (zero when unknown), leaf: 1 for leaves, 0 for bark. */
const treeLight = `uniform vec3 uSun;
  vec3 treeLight(vec3 albedo, vec3 b, float a, vec3 n, float lit, float leaf) {
    vec3 V = -normalize(vFogRay); float to = dot(V,uSun), nl = dot(n,uSun)*(dot(n,V) < 0. ? -1. : 1.);
    float s = clamp(a*1.05+dot(b,uSun), 0., 1.); s = s*(.55+.45*s)*lit;
    vec3 through = albedo*vec3(1.35,1.30,.42); // light that has passed a leaf is yellower
    vec3 even = mix(through, albedo, .5+.5*to)*.52, own = nl > 0. ? albedo*nl : through*-nl*.85;
    vec3 sunny = mix(albedo*max(nl,0.), mix(even, own, .75*step(.001,dot(n,n))), leaf) * s;
    vec3 sky = hemisphereLights[0].skyColor*sqrt(clamp(a+.5*b.y,0.,1.)) + hemisphereLights[0].groundColor*sqrt(clamp(a-.5*b.y,0.,1.))*.7;
    return RECIPROCAL_PI*(directionalLights[0].color*sunny + albedo*sky*mix(.85,.90,leaf));
  }
  float treeEdge(float a, float at) { // soft edges where the target takes several samples a pixel, hard ones elsewhere
    a = uEdge > .5 ? clamp((a-at)/max(fwidth(a),.0001)+.5, 0., 1.) : step(at,a); if (a < .02) discard; return a;
  }
  float treeGrain(vec2 cell) { return fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453); }
  float treeNoise(vec2 p) { return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;
const treeSway = { uTime: { value: 0 }, uSwayAmp: { value: 1 } };
const treeUniforms = { ...treeSway, uSun: { value: SUN_DIR }, uEdge: { value: 1 }, leaves: { value: leafTex }, leavesNr: { value: leafSlope }, shots: { value: null }, shotsOpen: { value: null }, uForm: { value: TREE_MODELS.map(g => new V3(g.userData.wide, g.userData.half, g.userData.mid)) } };
const treePlace = `attribute vec4 iRoot, iForm, iTint; uniform float uTime, uSwayAmp;
  vec2 treeWind(vec3 root, float y) { float t = uTime*1.25+dot(root.xz,vec2(.19,.13)); return vec2(sin(t)+.4*sin(t*2.3+1.), cos(t*.8)*.7)*y*y*.0011*uSwayAmp; }`;
const treeEnd = `#include <fog_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

/* ---------- the photographs: 8 sides at 4 heights of every tree, colour in one picture, openness in another ----------
   Two heights lie side by side, so a kind of tree fills two rows of 16 pictures. */
// The atlas keeps all 224 viewpoints at every tier. Reduce the number of stored
// pixels and temporary samples on shared-memory GPUs, especially on phones.
const compactTrees = modestGPU || renderer.capabilities.maxTextureSize < 4096 || S.quality === 'low';
const TREE_PICS = { w: compactTrees ? 104 : 144, h: compactTrees ? 144 : 200, turns: 8, rise: [5, 25, 45, 70].map(d => d * DEG), kinds: TREE_MODELS.length, cols: 16, rows: 2 * TREE_MODELS.length, at: (kind, j) => [(j & 1) * 8, kind * 2 + (j >> 1)] };
{
  const { w, h, turns, rise, kinds, cols, rows, at } = TREE_PICS, over = compactTrees ? 2 : 3, W = w * cols, H = h * rows;
  const target = (w, h, o) => new THREE.WebGLRenderTarget(w, h, { generateMipmaps: false, depthBuffer: false, ...o });
  const big = target(w * turns * over, h * over, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const colour = target(W, H, { minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 2 }), open = target(W / 2, H / 2, { minFilter: THREE.LinearMipmapLinearFilter });
  const view = { uForm: { value: new V3() }, uRise: { value: 0 }, leaves: { value: leafTex }, uOpen: { value: 0 } };
  const pose = new THREE.ShaderMaterial({ uniforms: view, side: THREE.DoubleSide, vertexShader: `attribute vec4 dye, bend; uniform vec3 uForm; uniform float uRise; varying vec2 vUv; varying vec3 vDye; varying vec4 vBend;
      void main(){ vUv = uv; vDye = dye.rgb; vBend = bend; float a = float(gl_InstanceID)*${(6.283185 / turns).toFixed(6)}, c = cos(uRise), s = sin(uRise); vec3 r = vec3(cos(a),0.,-sin(a)), d = vec3(sin(a)*c,s,cos(a)*c), u = cross(d,r), p = position-vec3(0.,uForm.z,0.);
        gl_Position = vec4((float(gl_InstanceID)+.5+.48*dot(p,r)/uForm.x)/${turns}.*2.-1., .96*dot(p,u)/(uForm.y*c+uForm.x*s), -dot(p,d)*.05, 1.); }`,
    fragmentShader: 'uniform sampler2D leaves; uniform float uOpen; varying vec2 vUv; varying vec3 vDye; varying vec4 vBend; void main(){ vec4 t = texture2D(leaves,vUv,-1.3); if (t.a < .42) discard; gl_FragColor = uOpen > .5 ? vec4(vBend.xyz*.6+.5, vBend.w) : vec4(sqrt(t.rgb*vDye*min(1.35,.50+1.35*vBend.w)),1.); }' }); // small pictures even out the light in a crown, so its depths are printed a little darker
  const src = { value: big.texture }, step = { value: 1 }, corner = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const shrink = new THREE.ShaderMaterial({ uniforms: { src, step }, depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: `uniform sampler2D src; uniform vec2 from; uniform int step; uniform float crisp;
      void main(){ ivec2 q = (ivec2(gl_FragCoord.xy)-ivec2(from))*step; vec4 c = vec4(0.); for (int y=0;y<step;y++) for (int x=0;x<step;x++) c += texelFetch(src,q+ivec2(x,y),0); c /= float(step*step);
        if (crisp > 0.) { vec4 m = vec4(0.); for (int k=0;k<12;k++) { float a = float(k)*.5236; m += texelFetch(src,q+1+ivec2(vec2(cos(a),sin(a))*(k%2 == 0 ? 4.5 : 8.)),0); } c.rgb = clamp(c.rgb+crisp*(c.rgb-m.rgb/max(m.a,.1)*c.a),0.,1.); } // keep single branches apart
        gl_FragColor = c; }` });
  shrink.uniforms.from = { value: new THREE.Vector2() }; shrink.uniforms.crisp = { value: 0 };
  const world = new THREE.Scene(), tree = new THREE.Mesh(TREE_MODELS[0], pose), sheet = new THREE.Mesh(corner, shrink), eye = new THREE.Camera(); tree.frustumCulled = sheet.frustumCulled = false; world.add(tree, sheet);
  const keep = [renderer.autoClear, renderer.getClearColor(new THREE.Color()).getHex(), renderer.getClearAlpha()]; renderer.autoClear = false;
  for (const [k, to] of [[0, colour], [1, open]]) {
    view.uOpen.value = k; shrink.uniforms.crisp.value = k ? 0 : .9; step.value = k ? over * 2 : over; renderer.setRenderTarget(to); renderer.setClearColor(0, 0); renderer.clear();
    TREE_MODELS.forEach((g, i) => rise.forEach((up, j) => {
      const last = i === kinds - 1 && j === rise.length - 1, cw = w / (k + 1), ch = h / (k + 1), [x, y] = at(i, j); g.instanceCount = turns; tree.geometry = g; view.uForm.value.copy(treeUniforms.uForm.value[i]); view.uRise.value = up;
      tree.visible = true; sheet.visible = false; renderer.setRenderTarget(big); renderer.setClearColor(k ? new THREE.Color(.833, .917, .833) : 0, k ? .6 : 0); renderer.clear(); renderer.render(world, eye);
      tree.visible = false; sheet.visible = true; to.texture.generateMipmaps = last; to.viewport.set(x * cw, y * ch, cw * turns, ch); shrink.uniforms.from.value.set(x * cw, y * ch); renderer.setRenderTarget(to); renderer.render(world, eye);
    }));
  }
  // Outlines for the shadows painted on the ground, in the same layout at a quarter of the size.
  const small = target(W / 4, H / 4), ink = new Uint8Array(W * H / 4); step.value = 4; shrink.uniforms.crisp.value = 0; src.value = colour.texture; shrink.uniforms.from.value.set(0, 0); renderer.setRenderTarget(small); renderer.render(world, eye); renderer.readRenderTargetPixels(small, 0, 0, W / 4, H / 4, ink);
  TREE_PICS.outline = Object.assign(document.createElement('canvas'), { width: W / 4, height: H / 4 }); { const g = TREE_PICS.outline.getContext('2d'), im = g.createImageData(W / 4, H / 4), row = W; for (let y = 0; y < H / 4; y++) for (let x = 3; x < row; x += 4) im.data[(H / 4 - 1 - y) * row + x] = ink[y * row + x]; g.putImageData(im, 0, 0); }
  renderer.setRenderTarget(null); renderer.autoClear = keep[0]; renderer.setClearColor(keep[1], keep[2]); [big, small, pose, shrink, corner].forEach(o => o.dispose());
  treeUniforms.shots.value = colour.texture; treeUniforms.shotsOpen.value = open.texture;
}
// One tree's shadow on the ground, drawn into a map seen from above: px pixels a metre, the tree at cx, cz.
function paintTreeShadow(g, t, px, cx, cz) {
  const flat = Math.hypot(SUN_DIR.x, SUN_DIR.z), slope = Math.max(SUN_DIR.y / flat, .25), f = treeUniforms.uForm.value[t.model], sx = -SUN_DIR.x / flat, sz = -SUN_DIR.z / flat, half = f.x * t.w, long = 2 * f.y * t.s / slope + half * 2;
  const up = Math.atan(slope), j = TREE_PICS.rise.findIndex((e, i, all) => i === all.length - 1 || up < (e + all[i + 1]) / 2), [x, y] = TREE_PICS.at(t.model, j), o = TREE_PICS.outline, cw = TREE_PICS.w / 4, ch = TREE_PICS.h / 4, n = Math.floor((t.rot * 1.27 + 9) % 1 * TREE_PICS.turns);
  const ax = -sz * half * px, az = sx * half * px, tip = long - half; // the crown's width lies across the light
  g.setTransform(2 * ax, 2 * az, -sx * long * px, -sz * long * px, cx + sx * tip * px - ax, cz + sz * tip * px - az);
  g.drawImage(o, (x + n) * cw, o.height - (y + 1) * ch, cw, ch, 0, 0, 1, 1);
}

/* ---------- planting ---------- */
const cardVertex = `${treePlace} uniform vec3 uForm[${TREE_PICS.kinds}], uSun; varying vec2 vAt; flat varying vec4 vShot; flat varying vec3 vTint; varying vec3 vRest; flat varying vec4 vTurn;
  void main() {
    int kind = int(iForm.z+.5); vec3 f = uForm[kind], size = vec3(f.x*iForm.x, f.y*iForm.y, f.z*iForm.y), mid = iRoot.xyz+vec3(0.,size.z,0.);
    #ifdef TO_SUN
      vec3 d = uSun; const float shown = 1.;
    #else
      vec3 d = normalize(cameraPosition-mid); float shown = step(iTint.w,.996);
    #endif
    vec2 way = length(d.xz) > .001 ? normalize(d.xz) : vec2(0.,1.); vec3 dm = normalize(d/vec3(iForm.x,iForm.y,iForm.x));
    float el = max(asin(clamp(d.y,-1.,1.)),0.), elm = max(asin(clamp(dm.y,-1.,1.)),0.), high = size.y*cos(el)+size.x*sin(el);
    vec3 right = vec3(way.y,0.,-way.x), up = vec3(-way.x*sin(el),cos(el),-way.y*sin(el));
    vec3 p = (right*position.x*size.x+up*position.y*high)*shown*1.08; p.xz += treeWind(iRoot.xyz, max(0.,position.y)*2.*f.y);
    vAt = position.xy*1.0368; float turn = (atan(way.x,way.y)-iRoot.w)*${(TREE_PICS.turns / 6.283185).toFixed(6)}, a = floor(turn);
    vShot = vec4(mod(a,${TREE_PICS.turns}.), mod(a+1.,${TREE_PICS.turns}.), smoothstep(.32,.68,turn-a), float(kind));
    // Between which two heights we look. Both pictures are matched along the stem, so nothing jumps when one hands over to the other.
    const vec4 rise = vec4(${TREE_PICS.rise.map(v => v.toFixed(4)).join()}); int j = elm < rise.y ? 0 : elm < rise.z ? 1 : 2;
    float g = clamp((elm-rise[j])/(rise[j+1]-rise[j]),0.,1.), stem = (f.y*cos(elm)+f.x*sin(elm))/max(cos(elm),.3);
    vTurn = vec4(iRoot.w, float(j)+smoothstep(.38,.62,g), stem*cos(rise[j])/(f.y*cos(rise[j])+f.x*sin(rise[j])), stem*cos(rise[j+1])/(f.y*cos(rise[j+1])+f.x*sin(rise[j+1])));
    vTint = iTint.rgb; vRest = vec3(size.z+p.y, iForm.w, iTint.w);
    vec4 mvPosition = viewMatrix*vec4(mid+p,1.); gl_Position = projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`;
const cardPicture = `uniform sampler2D shots; varying vec2 vAt; flat varying vec4 vShot; flat varying vec3 vTint; varying vec3 vRest; flat varying vec4 vTurn;
  float row; vec2 inCell;
  void pickRow(float dither) { row = min(floor(vTurn.y+dither),3.); inCell = vec2(vAt.x, vAt.y*(row > floor(vTurn.y) ? vTurn.w : vTurn.z)); if (max(abs(inCell.x),abs(inCell.y)) > .99) discard; }
  vec2 cellUv(float side) { return vec2((mod(row,2.)*${TREE_PICS.turns}.+side+.5+.5*inCell.x)/${TREE_PICS.cols}., (vShot.w*2.+floor(row*.5)+.5+.5*inCell.y)/${TREE_PICS.rows}.); }`;
const cardMat = variant(new THREE.MeshLambertMaterial(), 'treeCard', sh => {
  Object.assign(sh.uniforms, treeUniforms); sh.vertexShader = '#include <fog_pars_vertex>\n' + cardVertex;
  sh.fragmentShader = `#include <common>\n#include <lights_pars_begin>\n#include <fog_pars_fragment>\nuniform float uEdge; uniform sampler2D shotsOpen;\n${treeLight}\n${cardPicture}
    void main() {
      float grain = treeNoise(gl_FragCoord.xy); if (grain < vRest.z) discard;
      pickRow(treeNoise(gl_FragCoord.yx+37.)); vec2 p = cellUv(vShot.x), q = cellUv(vShot.y);
      vec2 dx = dFdx(vAt)*vec2(${TREE_PICS.w / 2}.,${TREE_PICS.h / 2}.), dy = dFdy(vAt)*vec2(${TREE_PICS.w / 2}.,${TREE_PICS.h / 2}.); float lod = clamp(.5*log2(max(dot(dx,dx),dot(dy,dy)))-.5,0.,4.5);
      vec4 c = mix(textureLod(shots,p,lod), textureLod(shots,q,lod), vShot.z); float alpha = treeEdge(c.a, .43+(treeGrain(floor(p*vec2(${TREE_PICS.w * TREE_PICS.cols}.,${TREE_PICS.h * TREE_PICS.rows}.)/exp2(floor(lod+.5))))-.5)*mix(.32,.18,smoothstep(1.,4.,lod)));
      c.rgb /= max(c.a,.02); vec4 o = textureLod(shotsOpen, vShot.z < treeNoise(gl_FragCoord.xy+17.) ? p : q, max(lod-1.,0.));
      vec3 b = (o.xyz-.5)/.6; float k = cos(vTurn.x), s = sin(vTurn.x); b.xz = vec2(b.x*k+b.z*s, b.z*k-b.x*s);
      float lit = smoothstep(vRest.y-.7,vRest.y+.9,vRest.x);
      gl_FragColor = vec4(treeLight(c.rgb*c.rgb*vTint, b, o.a, vec3(0.), lit, 1.), alpha);
      ${treeEnd}
    }`;
  mountainAir(sh);
});
cardMat.alphaToCoverage = true; cardMat.shadowSide = THREE.DoubleSide;
const cardShadow = new THREE.ShaderMaterial({ defines: { TO_SUN: '' }, uniforms: treeUniforms, vertexShader: cardVertex.replace('#include <fog_vertex>', ''), fragmentShader: `#include <packing>\n${cardPicture}\nvoid main(){ pickRow(.5); if (texture2D(shots,cellUv(vShot.z < .5 ? vShot.x : vShot.y)).a < .45) discard; gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }` });
const treeMat = variant(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 'treeNear', sh => {
  Object.assign(sh.uniforms, treeUniforms);
  sh.vertexShader = `#include <fog_pars_vertex>\n${treePlace} attribute vec4 dye, bend; varying vec2 vUv; varying vec3 vDye, vSlope; varying vec4 vBend; varying vec4 vRest;
    void main() {
      float k = cos(iRoot.w), s = sin(iRoot.w); vec3 size = iForm.xyx, p = position*size, n = normal/size, b = bend.xyz; float flex = dye.a;
      p.xz = vec2(p.x*k+p.z*s, p.z*k-p.x*s); n.xz = vec2(n.x*k+n.z*s, n.z*k-n.x*s); b.xz = vec2(b.x*k+b.z*s, b.z*k-b.x*s);
      p.xz += treeWind(iRoot.xyz, max(0.,p.y)/iForm.y);
      float t = uTime*2.6+dot(iRoot.xz+p.xz,vec2(1.7,1.3))+p.y*.9; p += vec3(sin(t),.6*sin(t*1.7+2.),cos(t*1.2))*.022*flex*uSwayAmp;
      vUv = uv; vDye = dye.rgb*(flex > 0. ? iTint.rgb : vec3(1.)); vSlope = n; vBend = vec4(b,bend.w); vRest = vec4(p.y, iForm.w, iTint.w, step(.01,flex));
      vec4 mvPosition = viewMatrix*vec4(iRoot.xyz+p,1.); gl_Position = projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`;
  sh.fragmentShader = `#include <common>\n#include <lights_pars_begin>\n#include <fog_pars_fragment>\nuniform float uEdge; uniform sampler2D leaves, leavesNr;\n${treeLight}\nvarying vec2 vUv; varying vec3 vDye, vSlope; varying vec4 vBend, vRest;
    void main() {
      if (treeNoise(gl_FragCoord.xy) >= vRest.z) discard;
      vec2 dx = dFdx(vUv), dy = dFdy(vUv); vec4 c = texture2D(leaves,vUv,-.7); float lod = max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))+11.), alpha = 1.;
      if (vRest.w > .5) { // from further off a spray would blur into one big leaf: break it up again, grain by grain
        float grain = treeGrain(floor(vUv*vec2(2048.,1024.)/exp2(floor(lod)+.6)));
        alpha = treeEdge(c.a, mix(.45, .22+.56*grain, smoothstep(.6,2.,lod)));
      }
      vec3 n = normalize(vSlope), T = normalize(dFdx(vFogRay)*dy.y-dFdy(vFogRay)*dx.y), o = texture2D(leavesNr,vUv,-.7).xyz; vec2 m = (o.xy*2.-1.)*(vRest.w > .5 ? .9 : 1.3);
      T = normalize(T-n*dot(n,T)); if (dx.x*dy.y-dx.y*dy.x < 0.) T = -T; n = normalize(n+T*m.x+cross(n,T)*m.y);
      float lit = smoothstep(vRest.y-.7,vRest.y+.9,vRest.x);
      gl_FragColor = vec4(treeLight(c.rgb*vDye, vBend.xyz, vBend.w, n, lit, vRest.w), alpha);
      ${treeEnd}
    }`;
});
treeMat.alphaToCoverage = true;

const GROVES = [], GROVE_REACH = { high: [44, 54], medium: [30, 38], low: [15, 20] };
/* list: { x, y, z, model, s (height), w (width), rot, tint?, shade? }. Trees near the camera are drawn in full, up to `room` of a
   kind, the rest as cards. casters: buildings that can stand between a tree and the sun. */
function plantTrees(list, parent = scene, { near = true, casters = [], room = 28, shadow = true } = {}) {
  const n = list.length, root = new Float32Array(n * 4), form = new Float32Array(n * 4), tint = new Float32Array(n * 4), rr = mulberry32(n + 9);
  list.forEach((t, i) => { const v = .86 + rr() * .28, h = (rr() - .5) * .16; root.set([t.x, t.y, t.z, t.rot], i * 4); form.set([t.w, t.s, t.model, t.shade ?? -9], i * 4); tint.set([v * (1 + h) * (t.tint || 1), v * (t.tint || 1), v * (1 - h) * (t.tint || 1), 0], i * 4); });
  const seat = (g, size, from) => ['iRoot', 'iForm', 'iTint'].map((k, j) => { const a = new THREE.InstancedBufferAttribute(from ? from[j] : new Float32Array(size * 4), 4); if (!from) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
  const quad = new THREE.InstancedBufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); quad.setIndex([0, 1, 2, 2, 1, 3]); quad.instanceCount = n;
  const cards = new THREE.Mesh(quad, cardMat), [, formAt, tintAt] = seat(quad, n, [root, form, tint]); cards.frustumCulled = false; cards.castShadow = shadow; cards.customDepthMaterial = cardShadow; parent.add(cards);
  const grove = { list, cards, models: [] };
  if (near) TREE_MODELS.forEach((g, k) => {
    if (!list.some(t => t.model === k)) return;
    const geo = new THREE.InstancedBufferGeometry(); geo.setIndex(g.index); for (const a of ['position', 'normal', 'uv', 'dye', 'bend']) geo.setAttribute(a, g.attributes[a]);
    const mesh = new THREE.Mesh(geo, treeMat); mesh.frustumCulled = false; geo.instanceCount = 0; parent.add(mesh); grove.models[k] = { mesh, geo, seats: seat(geo, room) };
  });
  grove.look = (eye, ahead, zoom) => {
    let tier = 'high'; try { tier = renderTier; } catch { /* not set yet while the valley is being built */ }
    const [from, to] = GROVE_REACH[tier].map(v => v * zoom); let dirty = false; for (const m of grove.models) if (m) m.geo.instanceCount = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 4, dx = root[o] - eye.x, dy = root[o + 1] + 5 * form[o + 1] - eye.y, dz = root[o + 2] - eye.z, d = Math.hypot(dx, dy, dz) * (form[o + 2] === TREES.bush ? 1.7 : 1), m = grove.models[form[o + 2]]; let k = 0;
      if (d < to && dx * ahead.x + dy * ahead.y + dz * ahead.z > -7 && m && m.geo.instanceCount < room) {
        k = 1 - smoothstep(from, to, d); if (k > .996) k = 1; const at = m.geo.instanceCount++ * 4;
        for (let j = 0; j < 4; j++) { m.seats[0].array[at + j] = root[o + j]; m.seats[1].array[at + j] = form[o + j]; m.seats[2].array[at + j] = j < 3 ? tint[o + j] : k; }
      }
      if (tint[o + 3] !== k) { tint[o + 3] = k; dirty = true; }
    }
    if (dirty) tintAt.needsUpdate = true;
    for (const m of grove.models) if (m) { m.mesh.visible = m.geo.instanceCount > 0; if (m.mesh.visible) for (const a of m.seats) a.needsUpdate = true; }
  };
  // Below which height a crown stands in the shadow of a building or of its neighbours. Worked out again when the sun settles.
  grove.shade = () => {
    const flat = Math.hypot(SUN_DIR.x, SUN_DIR.z), rise = SUN_DIR.y / flat, hx = SUN_DIR.x / flat, hz = SUN_DIR.z / flat;
    for (let i = 0; i < n; i++) {
      const t = list[i], x = t.x, z = t.z; let top = -9;
      for (const c of casters) { // where the line toward the sun enters this box
        const ax = (c.x - c.hw - x) / hx, bx = (c.x + c.hw - x) / hx, az = (c.z - c.hd - z) / hz, bz = (c.z + c.hd - z) / hz, a = Math.max(Math.min(ax, bx), Math.min(az, bz), 0), b = Math.min(Math.max(ax, bx), Math.max(az, bz));
        if (a < b) top = Math.max(top, c.h - a * rise - t.y);
      }
      for (const q of list) { const dx = q.x - x, dz = q.z - z, a = dx * hx + dz * hz; if (a < .5 || a > 26) continue; const f = treeUniforms.uForm.value[q.model], off = Math.abs(dx * hz - dz * hx) / (.85 * f.x * q.w); if (off < 1) top = Math.max(top, (q.y + (f.y + f.z) * q.s * (.95 - .65 * off * off) - a * rise - t.y) * .9); }
      form[i * 4 + 3] = t.shade ?? top;
    }
    formAt.needsUpdate = true;
  };
  if (near) { grove.shade(); GROVES.push(grove); } return grove;
}
/* Choose which trees to draw in full just before a main view is drawn. The phone and the reflections use the same choice. */
{
  const ahead = new V3(), updateVillage = scene.onBeforeRender;
  scene.onBeforeRender = (renderer, world, camera, target) => {
    updateVillage.call(scene, renderer, world, camera, target);
    treeUniforms.uEdge.value = target?.samples ? 1 : 0;
    if (!camera.isPerspectiveCamera || !camera.layers.isEnabled(GRASS_LAYER)) return;
    camera.getWorldDirection(ahead); const zoom = clamp(.577 / Math.tan(camera.fov * DEG / 2), 1, 3.5);
    for (const g of GROVES) if (g.cards.parent.visible) g.look(camera.getWorldPosition(g.eye ||= new V3()), ahead, zoom);
  };
}
/* ---------- geometry helpers ---------- */
function mergeGeos(geos) { // shared vertices stay shared: half the vertex work of a flat triangle list
  const count = g => g.attributes.position.count, V = geos.reduce((n, g) => n + count(g), 0), I = geos.reduce((n, g) => n + (g.index ? g.index.count : count(g)), 0);
  const P = new Float32Array(V * 3), N = new Float32Array(V * 3), uv = geos.every(g => g.attributes.uv) && new Float32Array(V * 2);
  const C = geos.some(g => g.attributes.color) && new Float32Array(V * 3).fill(1), index = new (V > 65535 ? Uint32Array : Uint16Array)(I);
  let v = 0, i = 0;
  for (const g of geos) {
    const n = count(g), a = g.attributes; P.set(a.position.array, v * 3); N.set(a.normal.array, v * 3);
    if (C && a.color) C.set(a.color.array, v * 3); if (uv) uv.set(a.uv.array, v * 2);
    if (g.index) for (const k of g.index.array) index[i++] = v + k; else for (let k = 0; k < n; k++) index[i++] = v + k;
    v += n;
  }
  const out = new THREE.BufferGeometry(); out.setIndex(new THREE.BufferAttribute(index, 1));
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (C) out.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
/* ---------- trees ---------- */
const trees = [];
function isFree(x, z, m) {
  if (x > FIELD.cx - FIELD.w / 2 - m - 4 && x < FIELD.cx + FIELD.w / 2 + m + 4 && z > FIELD.cz - FIELD.d / 2 - m - 4 && z < 20 + m) return false;
  if (Math.hypot(x, z - 8) < 18 || (Math.abs(x - LAKESIDE.x) < 26 && Math.abs(z - LAKESIDE.z) < 20)) return false;
  if (nearRoad(x,z,m+3)) return false;
  if (Math.abs(x - PL_X) < 10 + m) return false;
  if (lakeD(x, z) < 1.35) return false;
  for (const o of OBST) if (o.k === 0 && Math.abs(x - o.cx) < o.hx + m + 2 && Math.abs(z - o.cz) < o.hz + m + 2) return false;
  if (Math.hypot(x - TOWER.x, z - TOWER.z) < 12) return false;
  if (x > -130 && x < -86 && z > 4 && z < 44) return false;
  return true;
}
function addTree(x, z, kind, s) {
  const b = terrainH(x, z);
  if (kind === 0) {
    const H = (7 + rnd() * 6) * s, cr = (2.3 + rnd() * 1.8) * s, th = H - cr * 1.3;
    trees.push({ kind, x, z, b, H, cr, th, rot: rnd() * 6.28 });
    addCyl(x, z, 0.35, b - 1, b + th, 'a tree'); addSph(x, b + th + cr * 0.8, z, cr * 0.95, 'a tree');
  } else {
    const H = (10 + rnd() * 9) * s, cr = (2 + rnd() * 1.4) * s, th = H * 0.18;
    trees.push({ kind, x, z, b, H, cr, th, rot: rnd() * 6.28 });
    addCyl(x, z, cr * 0.62, b - 1, b + H, 'a pine tree');
  }
}
{
  rnd = mulberry32(-779947330); // trees
  // a hedge line of trees down both long sides of the field
  for (let z = -80; z <= 18; z += 8 + rnd() * 3) { addTree(-46 + (rnd() - .5) * 2, z, 0, 1); if (z < -30 || z > 5) addTree(46 + (rnd() - .5) * 2, z, rnd() < .3 ? 1 : 0, 1); }
  // forest belt to the north, scattered trees elsewhere
  let n = 0, tries = 0;
  while (n < 1250 && tries < 20000) {
    tries++;
    let x, z;
    const r = rnd();
    if (r < 0.55) { x = -700 + rnd() * 1400; z = -230 - Math.pow(rnd(), 0.7) * 450; }
    else if (r < 0.7) { x = 240 + rnd() * 400; z = -300 + rnd() * 600; }
    else { const a = rnd() * 6.283, d = 70 + Math.pow(rnd(), 0.8) * 520; x = Math.cos(a) * d; z = Math.sin(a) * d; }
    if (!isFree(x, z, 3)) continue;
    if (terrainH(x, z) > 120) continue;
    addTree(x, z, z < -260 || rnd() < .25 ? (rnd() < .65 ? 1 : 0) : 0, 1);
    n++;
  }
  const foliageUniforms = { uTime: { value: 0 }, uWind: { value: new THREE.Vector2(1, .35) }, uSwayAmp: { value: 1 } };
  window._foliageU = foliageUniforms;
  const random = mulberry32(942), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sc = new V3(), P = new V3(), C = new THREE.Color(), Y = new V3(0, 1, 0);
  // What each tree is. The trees with a round crown on a bare stem are oak, ash and birch around the field and the village,
  // Scots pine out in the woods; the pointed ones are spruce, now and then a larch.
  const { oak, ash, birch, pine, spruce, larch, bush } = TREES, grown = trees.map((t, i) => {
    const pick = random() > .5 ? 1 : 0, open = Math.hypot(t.x, t.z + 40) < 190 ? 1 : .22, luck = (i * .618034) % 1;
    const model = t.kind ? (luck < .14 ? larch : spruce) : luck > open ? pine : pick ? oak : i % 3 ? ash : birch, f = treeUniforms.uForm.value[model], tall = t.kind ? t.H * 1.02 : t.th + t.cr * 1.76;
    return { x: t.x, y: t.b, z: t.z, rot: t.rot, model, s: tall / (f.y + f.z), w: (t.kind ? Math.max(t.cr * 1.04, tall * .165) : t.cr * 1.08) / f.x };
  });
  // bushes (no collision)
  rnd = mulberry32(-1765781036); const low = [];
  for (let i = 0; i < 500; i++) { const a = rnd() * 6.283, d = 25 + rnd() * 300; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (isFree(x, z, 1)) low.push([x, z]); }
  for (const [x, z] of low) { const s = .55 + rnd() * .75, rot = rnd() * 6; grown.push({ x, y: terrainH(x, z) - .14 * s, z, rot, model: bush, s: s * (.9 + rnd() * .3), w: s * 1.15 }); }
  const grove = plantTrees(grown, scene, { casters: CASTERS.valley });
  // Soft contact under the canopy remains visible outside the moving sun map.
  const occlusion = canvasTex(64,64,g=>{
    const v = g.createRadialGradient(32,32,0,32,32,32);
    v.addColorStop(0,'#070f08'); v.addColorStop(.45,'#070f0880'); v.addColorStop(1,'#070f0800');
    g.fillStyle=v; g.fillRect(0,0,64,64);
  });
  // Bake canopy projections into one ground mask so distant trees stay rooted even
  // outside the drone's shadow map. Rebaked whenever the sun settles somewhere new.
  const extent = 880;
  const paintShade = (g,w)=>{
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,w,w);
    for (const t of grown) if (Math.max(Math.abs(t.x),Math.abs(t.z)) < extent/2 - 12) paintTreeShadow(g, t, w/extent, w/2 + t.x*w/extent, w/2 + t.z*w/extent);
    paintCasters(g,w,CASTERS.valley,SHADE.valley.area.value);
  };
  const groveShade = canvasTex(2048,2048,paintShade,{srgb:false});
  SHADE.valley.key = 'day'; SHADE.valley.draw = g => { grove.shade(); paintShade(g, 2048); };
  DAY.bakeShade = () => { // the world you are in, whenever the sun has moved since it was last drawn
    const s = SHADE[WORLD.key]; if (s.key === DAY.key || !s.map.value) return;
    s.key = DAY.key; s.draw(s.map.value.image.getContext('2d')); s.map.value.needsUpdate = true;
  };
  scene.add(contactSkirts(CASTERS.valley, terrainH, .035));
  groveShade.wrapS = groveShade.wrapT = THREE.ClampToEdgeWrapping;
  groveShade.anisotropy = 1;
  SHADE.valley.map.value = groveShade;
  const nearby=trees.filter(t=>Math.hypot(t.x,t.z)<385);
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:occlusion,transparent:true,opacity:.35,depthWrite:false}),nearby.length);
  nearby.forEach((t,i)=>shade.setMatrixAt(i,M.makeScale(3*t.cr,1,3*t.cr).setPosition(t.x-.45,t.b+.06,t.z-.45)));
  scene.add(shade);
  // Short wind-driven blades close to the field.
  const blade = new THREE.BufferGeometry(), verts = [], tint = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, x = Math.cos(a), z = Math.sin(a), r = .09 * i;
    const height = .68 + random()*.42;
    // Tapered blades with the upper half combed out from the crown.
    const v = (radius, width, up) => [x*radius-z*width, height*up, z*radius+x*width];
    const a0 = v(r, -.041, 0), b0 = v(r, .041, 0), a1 = v(r+.08,-.026,.62), b1 = v(r+.08,.026,.62);
    verts.push(...a0,...b0,...a1, ...a1,...b0,...b1, ...a1,...b1,...v(r+.35,0,1));
    const base = [.14,.23,.13], mid = [.58,.79,.51];
    tint.push(...base,...base,...mid, ...mid,...base,...mid, ...mid,...mid,1.32,1.27,.89);
  }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  blade.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const wash = { value: new THREE.Vector3() };
  foliageUniforms.uWash = wash; foliageUniforms.uFocus = { value: new THREE.Vector2(1e4, 2e4) }; // the launch picture lets blades out of its focus shrink away
  const turf = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  DAY.listeners.push(p => turf.color.setRGB(...p.leaf));
  turf.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, foliageUniforms);
    sh.vertexShader = 'uniform float uTime, uSwayAmp; uniform vec2 uWind, uFocus; uniform vec3 uWash;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 root = instanceMatrix[3].xyz;
      float eye = distance(cameraPosition,root);
      float gust = sin(dot(root.xz, vec2(.87, .51)) - uTime*2.8);
      vec2 away = root.xz-uWash.xy;
      float d = length(away);
      float pressure = uWash.z * (1.-smoothstep(.25,1.9,d)) * (.9+.1*sin(18.*d-uTime*13.));
      float reach = smoothstep(.22,.9,eye) * (1.-smoothstep(17.,48.,eye)) * (1.-smoothstep(uFocus.x,uFocus.y,eye));
      transformed.y *= reach; transformed.xz *= smoothstep(0.,.25,reach); // gone altogether at the end, not a dark speck
      vec2 bend = (.022*uWind + gust*vec2(.125,.055))*uSwayAmp;
      transformed.xz += transformed.y*(bend + pressure*away/max(.1,d)*1.5);
      transformed.y *= 1.-.65*pressure;
    `);
  };
  // Group by field tile so Three can reject entire patches outside the view.
  // Preserve random order within each tile for distance-based thinning.
  const tiles = new Map(), tileSize = 20;
  let count = 0;
  for (let i = 0; i < 55000 && count < 48000; i++) {
    const mown = random() < .49;
    let x = (random() - .5) * 71, z = random() * 111 - 83.5;
    if (mown) {
      if (Math.abs(x) > 32.8 || z < -80.8 || z > 24.8 || Math.abs(z+28) < .2 ||
          Math.abs(Math.hypot(x,z+28)-9) < .2 || (Math.abs(x)<6 && (z>8 || Math.abs(z%10)<1.3)) || Math.hypot(x,z)<1.1) continue;
    } else {
      x = (random() < .5 ? -1 : 1) * (36 + random() * 16);
      if (random() < .25) { x = random() * 96 - 48; z = -84 - random() * 13; }
    }
    const patch = vnoise(x*.31, z*.31);
    const size = (mown ? .054 : .20) * (.42 + random()*.62 + patch*.5);
    P.set(x, terrainH(x,z) + (mown ? .018 : -.015), z);
    Q.setFromAxisAngle(Y, random()*6.28); Sc.set(size, size, size);
    const key = 32*Math.floor(x/tileSize) + Math.floor(z/tileSize);
    if (!tiles.has(key)) tiles.set(key, {matrices:[], colors:[]});
    const tile = tiles.get(key);
    M.compose(P,Q,Sc).toArray(tile.matrices, tile.matrices.length);
    C.setHSL(.21 + patch*.066, .51, .103 + random()*.115).toArray(tile.colors, tile.colors.length);
    count++;
  }
  const patches = [];
  for (const {matrices,colors} of tiles.values()) {
    const mesh = new THREE.InstancedMesh(blade, turf, colors.length/3);
    mesh.instanceMatrix.array.set(matrices);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(colors),3);
    mesh.layers.set(GRASS_LAYER);
    mesh.computeBoundingSphere();
    mesh.visible = false; // no distant field blades in the close-up launch scene
    patches.push(mesh); scene.add(mesh);
  }
  tiles.clear();
  MOVERS.push(() => {
    const quality = foliageUniforms.uSwayAmp.value;
    const density = (quality > .5 ? .66 : quality > 0 ? .27 : 0) * (1 - .7 * smoothstep(3.5, 12, cam.position.y));
    for (const tile of patches) {
      const distance = tile.boundingSphere.center.distanceTo(cam.position);
      tile.count = Math.round(tile.instanceMatrix.count * density * (1-smoothstep(9,44,distance)));
      tile.visible = tile.count > 0;
    }
  });
  // Close-cut apron. One instanced draw, only visible near the launch mat.
  // Share the bend shader and use a fixed seed so returning to the pad looks identical.
  const lawn = new THREE.InstancedMesh(blade, turf, 8400), seed = mulberry32(847);
  let lakeHeights;
  const local = new Float32Array(lawn.count * 2);
  for (let i = 0; i < lawn.count; i++) {
    const a = seed()*6.283, r = .606 + seed()**1.23*3.8;
    const x = r*Math.cos(a), z = r*Math.sin(a);
    const size = (.019 + .034*seed())*(.68+.54*vnoise(x*3,z*3));
    const cut = Math.abs(r-2.6)<.065 ? .012 : size;
    local[i*2] = x; local[i*2+1] = z;
    Q.setFromAxisAngle(Y,seed()*6.28);
    lawn.setMatrixAt(i,M.compose(P.set(x,.018,z),Q,Sc.set(size*1.44,cut,size*1.44)));
    lawn.setColorAt(i,C.setHSL(.217+seed()*.058,.43,.10+seed()*.082));
  }
  lawn.layers.set(GRASS_LAYER);
  lawn.frustumCulled = false;
  scene.add(lawn);
  apron.place = () => {
    const atLake = WORLD.place === 'lake', m = lawn.instanceMatrix.array;
    if (atLake && !lakeHeights) {
      lakeHeights = new Float32Array(lawn.instanceMatrix.count);
      for (let i=0; i<lakeHeights.length; i++)
        lakeHeights[i] = terrainH(SPOT.x+local[i*2], SPOT.z+local[i*2+1]);
    }
    for (let i=0; i<lawn.instanceMatrix.count; i++) {
      const off = i*16;
      m[off+12] = SPOT.x + local[i*2];
      m[off+14] = SPOT.z + local[i*2+1];
      m[off+13] = atLake ? lakeHeights[i] - .005 : .018;
    }
    lawn.instanceMatrix.needsUpdate = true;
  };
  apron.mesh = lawn;
  // Reed beds follow the actual waterline rather than the ellipse used to
  // size the basin. Keep a gap at the jetty and an open view from the mat.
  // Six tapered leaves share the grass shader so rotor wash can bend them.
  {
    const rand = mulberry32(1557), roots = [];
    for (let j = 0; j < 120; j++) {
      const angle = (j + rand()) * Math.PI * 2 / 120, u = Math.cos(angle), v = Math.sin(angle);
      const dx = LAKE.rx * u, dz = LAKE.rz * v;
      let low = .76, high = 1.30;
      for (let k = 0; k < 9; k++) {
        const r = (low + high) * .5;
        if (terrainH(LAKE.x + r * dx, LAKE.z + r * dz) < LAKE.level) low = r;
        else high = r;
      }
      const cx = LAKE.x + dx * high, cz = LAKE.z + dz * high;
      const patch = vnoise(cx * .061, cz * .061);
      if (patch < .39 || (cz > 0 && (Math.abs(cx - LAKESIDE.x - 13) < 7 || Math.abs(cx - LAKESIDE.x) < 4))) continue;
      for (let k = 0; k < 36; k++) {
        const along = (rand() - .5) * 5, across = (rand() - .5) * 1.8;
        const x = cx - along * v + across * u, z = cz + along * u + across * v;
        const y = terrainH(x, z), depth = LAKE.level - y;
        if (depth < -.21 || depth > .29) continue;
        const scale = (.54 + rand() * .49) * (.55 + patch * .70) * (1 - Math.abs(depth) * .95);
        roots.push([x, y - .07, z, scale, rand()]);
      }
    }
    // Random order keeps every shore populated at the lower density setting.
    for (let i = roots.length - 1; i > 0; i--) {
      const k = Math.floor(rand() * (i + 1));
      [roots[i], roots[k]] = [roots[k], roots[i]];
    }
    const reeds = new THREE.InstancedMesh(blade, turf, roots.length);
    roots.forEach(([x, y, z, scale, hue], i) => {
      Q.setFromAxisAngle(Y, rand() * 6.28);
      reeds.setMatrixAt(i, M.compose(P.set(x, y, z), Q, Sc.set(.34 * scale, scale, .34 * scale)));
      reeds.setColorAt(i, C.setHSL(.155 + hue * .071, .43, .135 + rand() * .105));
    });
    reeds.layers.set(GRASS_LAYER);
    reeds.visible = false;
    scene.add(reeds);
    MOVERS.push(() => {
      const sway = foliageUniforms.uSwayAmp.value;
      reeds.visible = !WORLD.city && sway > 0 && Math.abs(cam.position.x - LAKE.x) < LAKE.rx + 64
        && Math.abs(cam.position.z - LAKE.z) < LAKE.rz + 60 && cam.position.y < 48;
      if (reeds.visible) reeds.count = sway > .5 ? reeds.instanceMatrix.count : Math.ceil(reeds.instanceMatrix.count * .66);
    });
  }
  // Meadow: tall grass and wildflowers wrap around the camera wherever you fly low over open ground.
  const M_N = 6400, F_N = 560, SPAN = 42, meadow = new THREE.InstancedMesh(blade, turf, M_N), seeds = [], fc = new THREE.Color();
  const petal = [], pc = [], pn = 6; for (let i = 0; i < pn; i++) { const a = i / pn * 6.283, b = a + .62; petal.push(0, 1, 0, Math.cos(a) * .16, 1.05, Math.sin(a) * .16, Math.cos(b) * .16, 1.05, Math.sin(b) * .16); pc.push(1.0, .85, .2, 1, 1, 1, 1, 1, 1); } petal.push(-.012, 0, 0, .012, 0, 0, 0, 1, 0); pc.push(.2, .34, .12, .2, .34, .12, .3, .45, .16);
  const flowerGeo = new THREE.BufferGeometry(); flowerGeo.setAttribute('position', new THREE.Float32BufferAttribute(petal, 3)); flowerGeo.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
  const flowers = new THREE.InstancedMesh(flowerGeo, turf, F_N), petals = [0xffffff, 0xf6d743, 0x8f7bd8, 0xe8658b, 0xffffff, 0xf2a33a];
  for (let i = 0; i < M_N + F_N; i++) { const f = i >= M_N; seeds.push({ x: random() * SPAN, z: random() * SPAN, cx: 1e9, cz: 0, rot: random() * 6.28, s: f ? .18 + random() * .20 : .12 + random() * .20 }); if (f) flowers.setColorAt(i - M_N, fc.setHex(petals[(random() * 6) | 0])); else meadow.setColorAt(i, fc.setHSL(.19 + random() * .07, .5, .13 + random() * .11)); }
  for (const m of [meadow, flowers]) { m.frustumCulled = false; m.layers.set(GRASS_LAYER); m.visible = false; scene.add(m); }
  const openGround = (x, z) => !(Math.abs(x - FIELD.cx) < FIELD.w / 2 + 1 && Math.abs(z - FIELD.cz) < FIELD.d / 2 + 1) && !nearRoad(x, z, 2.2) && lakeD(x, z) > 1.12 && !(x > -128 && x < -88 && z > 4 && z < 44) && !(Math.abs(x) < 3 && z > 24 && z < 60);
  MOVERS.push(() => {
    const h = WORLD.city ? 99 : cam.position.y - terrainH(cam.position.x, cam.position.z), show = h < 13 && foliageUniforms.uSwayAmp.value > 0;
    meadow.visible = flowers.visible = show; if (!show) return;
    meadow.count = Math.round((foliageUniforms.uSwayAmp.value > .5 ? M_N : M_N >> 1) * (1 - .75 * smoothstep(3.5, 11, h))); let dirtyM = false, dirtyF = false;
    // Look ahead of the camera rather than behind it.
    const ox = cam.position.x - cam.matrixWorld.elements[8] * SPAN * .32 - SPAN / 2, oz = cam.position.z - cam.matrixWorld.elements[10] * SPAN * .32 - SPAN / 2;
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i], cx = Math.ceil((ox - s.x) / SPAN), cz = Math.ceil((oz - s.z) / SPAN); if (cx === s.cx && cz === s.cz) continue; s.cx = cx; s.cz = cz;
      const x = s.x + cx * SPAN, z = s.z + cz * SPAN, f = i >= M_N, patch = vnoise(x * .07, z * .07), size = !openGround(x, z) || (f && patch < .52) ? 0 : s.s * (.40 + .90*patch) * smoothstep(1.8,4.8,Math.hypot(x-LAKESIDE.x,z-LAKESIDE.z));
      Q.setFromAxisAngle(Y, s.rot); M.compose(P.set(x, terrainH(x, z) - .02, z), Q, Sc.set(size, size, size)); if (f) { flowers.setMatrixAt(i - M_N, M); dirtyF = true; } else { meadow.setMatrixAt(i, M); dirtyM = true; }
    }
    if (dirtyM) meadow.instanceMatrix.needsUpdate = true; if (dirtyF) flowers.instanceMatrix.needsUpdate = true;
  });
}

/* Pebble bars below the bank, clustered by shoreline exposure. */
{
  const random = mulberry32(739), rocks = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1,0), new THREE.MeshStandardMaterial({roughness:.96,flatShading:true}), 1100);
  const xf = new THREE.Object3D(), color = new THREE.Color();
  let count = 0;
  for (let n=0; n<14000 && count<1100; n++) {
    const x=LAKE.x+(random()-.5)*LAKE.rx*2.5, z=LAKE.z+(random()-.5)*LAKE.rz*2.5;
    const d=lakeD(x,z), h=terrainH(x,z);
    if (d < .97 || d > 1.28 || h < LAKE.level-.22 || vnoise(x*.10,z*.10)<.39) continue;
    const r=.055+.36*random()**3;
    xf.position.set(x,h-.04,z); xf.rotation.set(random()*.55,random()*6.28,random()*.42);
    xf.scale.set(1.5*r,.63*r,r); xf.updateMatrix();
    rocks.setMatrixAt(count,xf.matrix);
    rocks.setColorAt(count++,color.setHSL(.08+random()*.04,.09,.085+random()*.17));
  }
  rocks.count=count; rocks.receiveShadow=true; scene.add(rocks);
}

/* ---------- distant woodland (scenery only): dark spruce, a few larches and pines along its edges ---------- */
{
  const random = mulberry32(8043), wood = [], { pine, spruce, larch, ash } = TREES;
  // Overlapping groves follow broad belts with smaller clearings along their edges.
  for (let z=-950; z<950; z+=8) for (let x=-950; x<950; x+=8) {
    const px=x+random()*8, pz=z+random()*8, r=Math.hypot(px,pz);
    if (r<430 || r>950) continue;
    const grove = vnoise(px*.006+12,pz*.009);
    const density = smoothstep(.43,.72,grove*.71 + .29*vnoise(px*.027,pz*.027));
    if (random() >= density*smoothstep(430,510,r)*(1-smoothstep(860,950,r))) continue;
    const luck = random() + .10*density, model = luck < .05 ? ash : luck < .11 ? larch : luck < .17 ? pine : spruce, h = (11+random()*10)*(.78+.4*grove);
    // Deep in the wood only the tops are in the sun.
    if (!nearRoad(px,pz,h*.27+2)) wood.push({ x: px, y: terrainH(px,pz)-.6, z: pz, rot: random()*6.28, model, s: h/9.7, w: h/9.7*(model === spruce ? .82 : .9), tint: .92, shade: h*.62*density });
  }
  plantTrees(wood, scene, { near: false, shadow: false });
}

/* ---------- a small herd on the far meadow ---------- */
{
  const box = (w, h, l, x, y, z, c) => { const g = new THREE.CapsuleGeometry(Math.min(w, h) / 2, Math.max(.02, l - Math.min(w, h)), 4, 10).rotateX(Math.PI / 2); g.scale(w / Math.min(w, h), h / Math.min(w, h), 1).translate(x, y, z); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const p = c === 1 ? (vnoise(g.attributes.position.getX(i) * 3.1 + 7, g.attributes.position.getZ(i) * 3.3 + g.attributes.position.getY(i) * 2) > .5 ? [.93, .90, .84] : [.42, .23, .13]) : c; a.set(p, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const pale = [.9, .86, .8], dark = [.2, .13, .1], parts = [box(.72, .82, 1.75, 0, 1.12, 0, 1), box(.36, .52, .66, 0, 1.42, -1.02, 1), box(.30, .30, .56, 0, 1.36, -1.34, pale), box(.26, .16, .16, 0, 1.30, -1.62, [.85, .62, .56]), box(.34, .22, .3, 0, .74, .48, [.88, .68, .62])];
  for (const s of [-1, 1]) { parts.push(box(.16, .05, .22, s * .26, 1.58, -1.1, dark)); for (const z of [-.62, .66]) { const g = new THREE.CylinderGeometry(.085, .07, .86, 7).translate(s * .23, .43, z), n = g.attributes.position.count, a = new Float32Array(n * 3).fill(.8); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); } }
  const herd = new THREE.InstancedMesh(mergeGeos(parts), new THREE.MeshLambertMaterial({ vertexColors: true }), 11), r = mulberry32(404), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0);
  for (let i = 0; i < 11; i++) { let x, z; do { x = 58 + r() * 34; z = -118 - r() * 38; } while (!isFree(x, z, 1)); m.compose(new V3(x, terrainH(x, z), z), q.setFromAxisAngle(up, r() * 6.3), new V3(1, 1, 1).multiplyScalar(.92 + r() * .16)); herd.setMatrixAt(i, m); addCyl(x, z, .9, -2, terrainH(x, z) + 1.8, 'a cow'); }
  herd.castShadow = true; scene.add(herd);
}

/* ---------- road vehicles: Blender models at three distances on one texture sheet ----------
   The model file holds car_hatch, car_sedan, car_suv, car_van, car_bus (near), the same names with _L1 and _L2 (far),
   their _glass, _lamp_head, _lamp_tail, _sign and _cabin parts, car_sedan_taxi (roof sign), wheel_car, wheel_suv, wheel_van, wheel_bus,
   person_driver and person_rider. Texture sheet: colour, with the paint mask in the upper half of the alpha channel, and occlusion /
   roughness / metalness. Corners on a shut line carry a u above 1; the shader draws the line from that. */
const VEHICLES = await (async () => {
  // l: length, wx/zf/zr: wheel centres, r: tyre radius, wheel: which wheel and its own radius, seat: the driver's cushion
  const spec = {
    hatch: { l: 4.28, wx: .786, zf: -1.30, zr: 1.33, r: .322, wheel: ['car', .334], seat: [-.36, .60, -.04] },
    sedan: { l: 4.70, wx: .804, zf: -1.43, zr: 1.36, r: .334, wheel: ['car', .334], seat: [-.36, .60, -.12] },
    suv: { l: 4.50, wx: .818, zf: -1.34, zr: 1.33, r: .358, wheel: ['suv', .358], seat: [-.36, .70, -.04] },
    van: { l: 5.56, wx: .885, zf: -1.76, zr: 1.56, r: .345, wheel: ['van', .345], seat: [-.45, .84, -.80] },
    bus: { l: 12.0, wx: 1.115, zf: -3.30, zr: 2.55, r: .480, wheel: ['bus', .480], seat: [-.66, 1.00, -5.02] }
  };
  const BENCHES = [[-2.35, .85], [-1.5, .85], [.95, .85], [1.68, .85], [2.9, 1.21], [3.7, 1.21], [4.5, 1.21]]; // z and cushion height of the bus seats
  // colours in the proportions seen on real streets: mostly white, black, greys and silver, some blue and red. m: metal flakes in the paint
  const colour = (h, m) => Object.assign(new THREE.Color(h), { m }), paints = [colour(0xd2d5d5, 0), colour(0x101214, .3), colour(0x565b5f, .8), colour(0xa9adb0, 1), colour(0x213c5a, .7), colour(0xcacdce, .25), colour(0x7a1518, .4), colour(0x2b2f32, .7), colour(0x82878b, 1), colour(0x16253a, .7), colour(0x38443b, .6), colour(0x8f8574, .9)];
  const CLOTHES = [0x2c3644, 0x74706a, 0x5a2f2c, 0x1d1f22, 0x8d9299, 0x36503f, 0xb9b2a4].map(h => new THREE.Color(h));
  /* Rolling and steering, worked out from how a vehicle moved since the last frame. */
  function motion(c, kind, yaw, moved) {
    const g = spec[kind]; c.spin = ((c.spin || 0) + moved / g.r) % (Math.PI * 2);
    const turn = Math.abs(moved) > .002 ? clamp(Math.atan(wrapPi(yaw - (c.lastYaw ?? yaw)) / moved * (g.zr - g.zf)), -.55, .55) : c.steer || 0; c.steer = (c.steer || 0) + (turn - (c.steer || 0)) * .18; c.lastYaw = yaw; return c;
  }
  const files = await CAR_FILES;
  if (!files) return { spec, paints, motion, all: [], ready: false, fleet: () => ({ meshes: [], sets: {}, begin() {}, put() {}, flush() {}, sees: () => false }) }; // the trainer flies without traffic

  function unpack(raw) {
    const n = new DataView(raw.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), [PB, NB, UB] = h.b; let o = 4 + n;
    const ints = (count, k) => { const N = count * k, out = new Uint16Array(N); for (let c = 0; c < k; c++) for (let i = 0, a = 0; i < count; i++) { const s = o + c * count + i, v = raw[s] | raw[N + s] << 8; out[i * k + c] = a = a + (v >>> 1 ^ -(v & 1)) & 65535; } o += N * 2; return out; };
    const meshes = h.meshes.map(m => m.p.map(p => {
      const q = ints(p.v, 3), e = ints(p.v, 2), P = new Float32Array(p.v * 3), N = new Float32Array(p.v * 3), U = new Float32Array(p.v * 2), ps = p.e / (2 ** PB - 1), ns = 2 / (2 ** NB - 1);
      for (let i = 0; i < p.v; i++) {
        for (let c = 0; c < 3; c++) P[i * 3 + c] = p.lo[c] + q[i * 3 + c] * ps;
        let x = e[i * 2] * ns - 1, y = e[i * 2 + 1] * ns - 1; const w = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-w, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = Math.hypot(x, y, w); N.set([x / l, y / l, w / l], i * 3);
      }
      if (p.ul) { const u = ints(p.v, 2), us = p.ue / (2 ** UB - 1); for (let i = 0; i < p.v * 2; i++) U[i] = p.ul[i & 1] + u[i] * us; }
      const I = new Uint32Array(p.i); for (let i = 0, hi = 0; i < p.i; i++) { const v = I[i] = hi - (raw[o + i] | raw[o + p.i + i] << 8 | raw[o + 2 * p.i + i] << 16); if (v === hi) hi++; } o += p.i * 3;
      return { P, N, U, I, mat: h.mats[p.m] };
    }));
    const gather = (d, flip) => [...(d.mesh != null ? meshes[d.mesh].map(p => ({ ...p, flip })) : []), ...(d.children || []).flatMap(k => gather(h.nodes[k], h.nodes[k].scale?.[0] < 0))]; // symmetrical halves are stored once
    return Object.fromEntries(h.nodes.map(d => [d.name, gather(d, false)]));
  }
  const [raw, sheet, orm] = files, model = unpack(raw);
  sheet.colorSpace = THREE.SRGBColorSpace;
  for (const t of [sheet, orm]) { t.flipY = false; t.anisotropy = MAX_ANISO; t.needsUpdate = true; }

  /* What each part is, per vertex: 0 plain, 1 head lamp, 2 tail lamp, 3 lit sign, 4 bus interior, 5 bus seen from afar, 6 head lamp seen from afar;
     for glass the opacity. Second number: 0 on a shut line, 1 away from it. */
  const KIND = { '': 0, _lamp_head: 1, _lamp_tail: 2, _sign: 3, _cabin: 4 }, CLEAR = { glass: .56, glassd: .72, lens: .06 };
  function join(parts) { // [[prims, value], ...] -> one geometry
    const all = parts.flatMap(([prims, v]) => (prims || []).map(p => ({ ...p, v: v ?? CLEAR[p.mat] }))), nv = all.reduce((s, p) => s + p.P.length / 3, 0), g = new THREE.BufferGeometry();
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), K = new Float32Array(nv * 2), I = new (nv > 65535 ? Uint32Array : Uint16Array)(all.reduce((s, p) => s + p.I.length, 0)); let a = 0, b = 0;
    for (const p of all) {
      const n = p.P.length / 3, x = p.flip ? -1 : 1; P.set(p.P, a * 3); N.set(p.N, a * 3); U.set(p.U, a * 2);
      for (let i = a; i < a + n; i++) { const line = U[i * 2] > 1; if (line) U[i * 2] -= 1; K[i * 2] = p.v; K[i * 2 + 1] = line ? 0 : 1; if (p.flip) { P[i * 3] *= -1; N[i * 3] *= -1; } }
      for (let i = 0; i < p.I.length; i += 3, b += 3) { I[b] = p.I[i] + a; I[b + 1] = p.I[i + (x > 0 ? 1 : 2)] + a; I[b + 2] = p.I[i + (x > 0 ? 2 : 1)] + a; } a += n;
    }
    for (const [k, v, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['aPart', K, 2]]) g.setAttribute(k, new THREE.BufferAttribute(v, n)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
  }
  const solid = (name, plain = 0, swap = {}) => join(Object.entries(KIND).map(([k, v]) => [model[name + k], swap[v] || v || plain])), afar = k => [k === 'bus' ? 5 : 0, { 1: 6 }], geo = {};
  for (const k in spec) geo[k] = { near: solid('car_' + k), glass: join([[model[`car_${k}_glass`]]]), mid: solid(`car_${k}_L1`, ...afar(k)), far: solid(`car_${k}_L2`, ...afar(k)) };
  geo.taxi = solid('car_sedan_taxi'); for (const k of ['car', 'suv', 'van', 'bus']) geo['wheel_' + k] = solid('wheel_' + k);
  geo.driver = solid('person_driver'); geo.driverLit = solid('person_driver', 4); geo.rider = solid('person_rider', 4);
  // Where the light leaves the lamps: [x, y, z] of the right-hand one, from the lamp parts themselves.
  for (const k in spec) for (const [end, part] of [['head', '_lamp_head'], ['tail', '_lamp_tail']]) {
    const c = [0, 0, 0]; let n = 0; for (const p of model[`car_${k}${part}`]) for (let i = 0; i < p.P.length; i += 3) if (Math.abs(p.P[i]) > .3) { c[0] += Math.abs(p.P[i]); c[1] += p.P[i + 1]; c[2] += p.P[i + 2]; n++; }
    spec[k][end] = c.map(v => v / n);
  }

  /* One material for everything opaque and one for glass. iTint: paint colour. iState: brake light, lamps on, metal flakes, share of the picture while
     two levels of detail change over (negative: the one that leaves). */
  const night = { value: 0 }; DAY.listeners.push(p => { night.value = p.lamps; });
  const vert = sh => { sh.uniforms.uNight = night; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aPart; attribute vec3 iTint; attribute vec4 iState; varying vec3 vTint; varying vec2 vPart; varying vec4 vState;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = iTint; vPart = aPart; vState = iState;'); };
  const head = '#include <common>\nuniform float uNight; varying vec3 vTint; varying vec2 vPart; varying vec4 vState;';
  /* The captured surroundings were photographed above the grass. A car stands on a road, so what reaches it from below is grey, and darker than the sky;
     that gives a car its dark lower half. */
  const street = `#include <lights_fragment_maps>
    vec3 mirrorWay = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); float skyward = smoothstep(-.10, .16, mirrorWay.y), above = .5 + .5 * inverseTransformDirection(geometryNormal, viewMatrix).y;
    #define GREY(c) mix(vec3(dot(c, vec3(.2126, .7152, .0722))) * vec3(1., .975, .935), c, .10)
    radiance = mix(GREY(radiance) * .62, radiance, skyward); iblIrradiance = mix(GREY(iblIrradiance) * mix(.62, 1., above * above), iblIrradiance, smoothstep(.45, .95, above));`;
  const body = new THREE.MeshStandardMaterial({ map: sheet, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, shadowSide: THREE.DoubleSide });
  body.onBeforeCompile = sh => {
    vert(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', head)
      .replace('#include <map_fragment>', `
        if (abs(vState.w) < .999) { float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (vState.w > 0. ? grain > vState.w : grain <= -vState.w) discard; }
        #include <map_fragment>
        float paint = clamp(sampledDiffuseColor.a * 2. - 1., 0., 1.), flake = paint * vState.z; vec3 coat = min(diffuseColor.rgb, vec3(.9 * paint)); diffuseColor.rgb += coat * (vTint - 1.); diffuseColor.a = 1.; // edges between paint and glass stay free of a pale rim
        // Shut lines, 5 mm wide: how much of this pixel the nearest one covers. Distance = value / slope along the surface.
        vec3 eastward = dFdx(vViewPosition), northward = dFdy(vViewPosition), facing = cross(eastward, northward); vec2 change = vec2(dFdx(vPart.y), dFdy(vPart.y));
        float slope = max(1e-4, length(change.x * cross(northward, facing) + change.y * cross(facing, eastward)) / max(dot(facing, facing), 1e-20)), away = vPart.y / slope, half_ = max(5e-5, .5 * (abs(change.x) + abs(change.y)) / slope);
        float seam = clamp((min(.0025, away + half_) - max(-.0025, away - half_)) / (2. * half_), 0., 1.); diffuseColor.rgb *= 1. - .95 * seam;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= mix(1., .55, paint); // clear lacquer over the paint')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= 1. - seam; material.specularF90 *= 1. - seam;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vPart.x > .5) { // lamps glow by themselves
          vec3 c = sampledDiffuseColor.rgb; float lit = dot(c, vec3(.3, .6, .1));
          totalEmissiveRadiance += vPart.x < 1.5 ? vec3(1., .95, .87) * vState.y * mix(1.3, 5., uNight) : vPart.x < 2.5 ? vec3(1., .035, .02) * (.10 + 1.5 * c.r * max(0., 1. - 3. * c.g)) * (vState.x * 4. + vState.y * mix(.12, 1.5, uNight))
            : vPart.x < 3.5 ? c * mix(.75, 2.2, uNight) : vPart.x < 4.5 ? (c + .05) * vec3(1., .92, .78) * uNight * .85 : vPart.x < 5.5 ? vec3(1., .90, .74) * .30 * uNight * (1. - smoothstep(.05, .10, texture2D(roughnessMap, vRoughnessMapUv).g)) * (1. - paint)
            : vec3(1., .95, .87) * (.12 + 1.2 * lit) * vState.y * mix(1.3, 5., uNight);
        }`)
      .replace('#include <lights_fragment_maps>', street + `
        vec3 glitter = vec3(0.);
        #ifdef USE_ENVMAP
        if (flake > .01) { // metal flakes under the lacquer: a broad second reflection in the colour of the paint takes the place of most of the matt light
          glitter = getIBLRadiance(geometryViewDir, geometryNormal, .48); glitter = mix(GREY(glitter) * .62, glitter, smoothstep(-.30, .30, mirrorWay.y)) * diffuseColor.rgb * flake * (1. - seam); material.diffuseColor *= 1. - .72 * flake;
        }
        #endif
        `)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular += glitter;');
  };
  body.customProgramCacheKey = () => 'vehicle-body';
  const glass = new THREE.MeshStandardMaterial({ map: sheet, roughness: .05, metalness: 0, transparent: true, depthWrite: false });
  glass.onBeforeCompile = sh => {
    vert(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', head).replace('#include <lights_fragment_maps>', street)
      .replace('#include <opaque_fragment>', `{ // reflections stay bright however clear the pane is
          vec3 shine = (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * (vPart.x < .2 ? .6 : 1.); float a = clamp(vPart.x + dot(shine, vec3(.33)), 0., 1.);
          outgoingLight = (outgoingLight - shine) * vPart.x / max(a, .001) + shine / max(a, .001); diffuseColor.a = a * (vState.w > 0. ? vState.w : 1. + vState.w); }
        #include <opaque_fragment>`);
  };
  glass.customProgramCacheKey = () => 'vehicle-glass';

  const tier = () => { try { return renderTier; } catch { return 'high'; } }; // not set yet while the valley is being built
  /* Who is looking: your own camera, and the drone's whenever its picture is drawn as well. That one is full size for photos and clips, small on the
     phone and in the corner. k: how far detail reaches, longer when zoomed in. */
  const eyes = [], small = ['#rcWrap', '#pipFrame'].map($);
  function look() {
    const q = { medium: .72, low: .45 }[tier()] || 1; eyes.length = 0; eyes.push({ p: cam.position, f: new V3(0, 0, -1).applyQuaternion(cam.quaternion), k: q / Math.max(.2, Math.tan(cam.fov * DEG / 2) / .577) });
    try { const share = VIEW.mode === 'fpv' && !VIEW.blend ? 0 : APP.photoReq || D.rec ? 1 : APP.started && small.some(e => e && !e.hidden) ? .42 : 0; if (share) eyes.push({ p: D.pos, f: new V3(0, 0, -1).applyQuaternion(fpvCam.quaternion), k: q * share * Math.min(5, 1.3 * D.zoomS), sharp: share === 1 }); } catch {} // the aircraft does not exist yet
  }
  /* A fleet draws any number of vehicles of each shape. put() one per vehicle and frame, then flush(). */
  const M = new THREE.Matrix4(), C = new THREE.Matrix4(), W = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new V3(), one = new V3(1, 1, 1), s = new V3(), all = [];
  function fleet(root, sizes) { // sizes = { hatch: 12, ... }
    const batch = (g, n, m, shadow, order) => {
      const geom = new THREE.BufferGeometry(); for (const k in g.attributes) geom.setAttribute(k, g.attributes[k]); geom.setIndex(g.index); // shares the buffers, only the per-vehicle data is new
      const mesh = new THREE.InstancedMesh(geom, m, n);
      geom.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); geom.setAttribute('iState', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
      for (const a of [mesh.instanceMatrix, geom.attributes.iTint, geom.attributes.iState]) a.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = shadow; mesh.receiveShadow = m === body; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; if (order) mesh.renderOrder = order; root.add(mesh); return mesh;
    };
    const sets = {}, wheels = {}, need = {}, NEAR = 24; let taxis = null;
    for (const k in spec) if (sizes[k]) { const n = sizes[k], g = geo[k]; sets[k] = { near: batch(g.near, Math.min(n, NEAR), body, true), glass: batch(g.glass, Math.min(n, NEAR), glass, false, 2), mid: batch(g.mid, n, body, true), far: batch(g.far, n, body, true) }; need[spec[k].wheel[0]] = (need[spec[k].wheel[0]] || 0) + Math.min(n, NEAR) * 4; }
    for (const k in need) wheels[k] = batch(geo['wheel_' + k], need[k], body, true);
    if (sizes.taxi) taxis = batch(geo.taxi, sizes.taxi, body, false);
    const drivers = batch(geo.driver, 40, body, false), lit = sizes.bus ? batch(geo.driverLit, 8, body, false) : null, riders = sizes.bus ? batch(geo.rider, 80, body, false) : null;
    const meshes = [...Object.values(sets).flatMap(Object.values), ...Object.values(wheels), ...[taxis, drivers, lit, riders].filter(Boolean)];
    const set = (mesh, m, tint, brake, on, flake, share) => { const i = mesh.count; if (i >= mesh.instanceMatrix.count) return false; mesh.count++; mesh.setMatrixAt(i, m); const a = mesh.geometry.attributes; a.iTint.setXYZ(i, tint.r, tint.g, tint.b); a.iState.setXYZW(i, brake, on, flake, share); return true; };
    let then = 0, step = 0;
    function draw(level, S, c, kind, tint, o, share) {
      const brake = o.brake ? 1 : 0, on = o.on ? 1 : 0, flake = tint.m || 0;
      if (level || !set(S.near, C, tint, brake, on, flake, share)) { set(level < 2 ? S.mid : S.far, C, tint, brake, on, flake, share); return; }
      set(S.glass, C, tint, brake, on, 0, share);
      const w = wheels[c.wheel[0]], k = c.r / c.wheel[1];
      for (let i = 0; i < 4; i++) { const left = i & 1, zz = i < 2 ? c.zf : c.zr; q.setFromEuler(e.set(left ? o.spin || 0 : -(o.spin || 0), (left ? Math.PI : 0) + (i < 2 ? o.steer || 0 : 0), 0)); W.compose(p.set(left ? -c.wx : c.wx, c.r, zz), q, s.set(k, k, k)); set(w, M.multiplyMatrices(C, W), tint, 0, 0, 0, share); }
      if (!on) return; // nobody sits in a parked car
      const id = o.seed || 0; set(kind === 'bus' ? lit : drivers, M.multiplyMatrices(C, W.makeTranslation(...c.seat)), CLOTHES[id % 7], 0, 0, 0, share);
      if (kind === 'bus') for (let i = 0; i < 28; i++) if ((i * 7 + id * 5) % 9 < 3) { const [z, y] = BENCHES[i >> 2]; set(riders, M.multiplyMatrices(C, W.makeTranslation([-.95, .53, -.53, .95][i & 3], y, z)), CLOTHES[(i * 3 + id) % 7], 0, 0, 0, share); }
    }
    const f = {
      meshes, sets,
      begin() { for (const m of meshes) m.count = 0; look(); const now = performance.now(); step = Math.min(.1, (now - then) / 1000) / .3; then = now; },
      // Is this spot in reach of any of the cameras and not well behind it?
      sees: (x, z, reach) => eyes.some(v => { const a = x - v.p.x, b = z - v.p.z; return a * a + b * b < reach && a * v.f.x + b * v.f.z > -16; }),
      /* o belongs to the vehicle and is kept between frames: { brake, on, spin, steer, pitch, taxi, seed } */
      put(kind, x, y, z, yaw, tint, o) {
        const S = sets[kind], c = spec[kind], long = kind === 'bus' ? 5 : 1.5; let d = 1e9; for (const v of eyes) d = Math.min(d, Math.max(0, Math.hypot(x - v.p.x, y + .7 - v.p.y, z - v.p.z) - long) / v.k);
        q.setFromEuler(e.set(o.pitch || 0, yaw, 0)); C.compose(p.set(x, y, z), q, one);
        // Detail comes in at 25 m and goes at 30, so a car at the limit does not flicker, and the two models change over in a third of a second. After a jump of the camera it is there at once.
        const want = d < (o.lod === 0 ? 30 : 25) ? 0 : d < (o.lod === 2 ? 80 : 88) ? 1 : 2;
        if (o.lod == null || Math.abs(d - o.far) > 4 || eyes[1]?.sharp) { o.lod = want; o.share = 1; } else if (want !== o.lod && o.share >= 1) { o.was = o.lod; o.lod = want; o.share = 0; }
        o.far = d; if (o.share < 1) o.share = Math.min(1, o.share + step);
        draw(o.lod, S, c, kind, tint, o, Math.max(.01, o.share)); if (o.share < 1) draw(o.was, S, c, kind, tint, o, -Math.max(.01, o.share));
        if (o.taxi && d < 120) set(taxis, C, tint, 0, o.on ? 1 : 0, 0, 1);
      },
      flush() { for (const m of meshes) { m.visible = m.count > 0; if (!m.visible) continue; m.instanceMatrix.needsUpdate = m.geometry.attributes.iTint.needsUpdate = m.geometry.attributes.iState.needsUpdate = true; } }
    };
    all.push(f); return f;
  }
  return { spec, geo, body, glass, fleet, motion, paints, all, eyes, ready: true };
})();

/* ---------- valley: the car park and four cars on the road ---------- */
{
  const parked = [];
  rnd = mulberry32(1854308881); // parked cars
  for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) if (rnd() < 0.75) parked.push({ x: -108 - 18 + 2 + i * 4.0 + 0.05, z: 24 + (row ? 12 : -12), yaw: row ? 0 : Math.PI });
  const traffic = [{ lane: 1, s: -200, v: 13 }, { lane: 1, s: 120, v: 11 }, { lane: -1, s: 40, v: 12 }, { lane: -1, s: -320, v: 14 }];
  const SHAPES = ['hatch', 'suv', 'sedan', 'hatch', 'sedan', 'suv', 'hatch', 'suv'], P = VEHICLES.paints, size = { hatch: 0, sedan: 0, suv: 0, van: 1 };
  parked.forEach((c, i) => {
    c.kind = SHAPES[(i * 5 + 1) % 8]; c.tint = P[(rnd() * P.length) | 0]; size[c.kind]++;
    if (c.x < -122) { if (c.yaw) c.hidden = true; else c.z += .9; } // the first bay runs under the hangar
    c.x += ((i * 37) % 7 - 3) * .03; c.at = c.yaw + ((i * 53) % 9 - 4) * .006; // nobody parks perfectly straight
    c.y = terrainH(c.x, c.z) + .052;
    if (VEHICLES.ready && !c.hidden) addBox(c.x, c.y + .80, c.z, .95, .85, VEHICLES.spec[c.kind].l * .5, 'a parked car');
  });
  if (VEHICLES.ready) {
    traffic.forEach((c, j) => { c.kind = ['sedan', 'van', 'suv', 'hatch'][j]; c.tint = P[[4, 0, 6, 3][j]]; c.seed = j * 3 + 1; if (c.kind !== 'van') size[c.kind]++; c.o = addBox(0, 0, 0, 1.1, 0.85, 1.1, 'a passing car'); c.o.k = 2; c.o.r = 1.6; });
    const fleet = VEHICLES.fleet(scene, size), n = parked.length + traffic.length;
    // soft darkening where a car stands on the ground
    const contacts = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: vehicleContactTex(), transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), n), M = new THREE.Matrix4(), sc = new V3();
    contacts.frustumCulled = false; contacts.renderOrder = 1; scene.add(contacts);
    const shade = (i, c, x, y, z, yaw) => contacts.setMatrixAt(i, M.makeRotationY(yaw).scale(sc.set(2.5, 1, VEHICLES.spec[c.kind].l + .7)).setPosition(x, y + .012, z));
    parked.forEach((c, i) => shade(i, c, c.x, c.hidden ? -50 : c.y, c.z, c.at));
    MOVERS.push(dt => {
      fleet.begin();
      for (const c of parked) if (!c.hidden) fleet.put(c.kind, c.x, c.y, c.z, c.at, c.tint, c);
      traffic.forEach((c, j) => {
        c.s += c.v * dt * c.lane; if (c.s > 880) c.s = -880; if (c.s < -880) c.s = 880;
        const x = c.s, z = roadZ(x) + (c.lane > 0 ? 2.2 : -2.2), y = terrainH(x, z) + .045, ahead = x + c.lane * 1.5, slope = Math.atan2(terrainH(ahead, z) - y + .045, 1.5), yaw = Math.atan2(-c.lane, -(roadZ(x + c.lane) - roadZ(x)));
        VEHICLES.motion(c, c.kind, yaw, c.v * dt); c.on = 1; c.pitch = slope; fleet.put(c.kind, x, y, z, yaw, c.tint, c); shade(parked.length + j, c, x, y, z, yaw);
        c.o.cx = x; c.o.cz = z; c.o.cy = terrainH(x, z) + 0.9;
      });
      contacts.instanceMatrix.needsUpdate = true; fleet.flush();
    });
    MOVERS[MOVERS.length - 1](0); // place traffic before the first frame
  }
}
function vehicleContactTex() {
  return canvasTex(64, 160, (g, w, h) => { const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.abs(x + .5 - w / 2) / (w / 2), b = Math.abs(y + .5 - h / 2) / (h / 2), ex = Math.max(0, a - .62) / .38, ey = Math.max(0, b - .80) / .20, k = Math.max(0, 1 - Math.hypot(ex, ey)); d.data[(y * w + x) * 4 + 3] = 255 * k * k * (3 - 2 * k); } g.putImageData(d, 0, 0); });
}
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

/* =====================================================================
   DOWNTOWN WALLS — one material draws every facade, shop front and roof.
   Windows are measured, not painted: the shader knows each opening in metres, so the recess has true depth, the sun
   throws the right shadow into it, and a sight line through the glass goes on until it meets the room behind.
   What sticks out of the wall (sills, cornices, balconies, piers) is real geometry, added to the buildings near you.
   ===================================================================== */
const WALL_TILE = [1.8, 2.4, 2.4, 2, 2, 3], BRICK = 0, ASHLAR = 1, PRECAST = 2, STUCCO = 3, GRAVEL = 4, FELT = 5; // layers of city-walls.webp and metres per picture
/* open: width, height of the sill, height, depth of the recess. frame: width, panes across, panes up (below 1: one bar at that part of the height).
   trim: dressed stone above, below and beside the opening, layer and colour. glass: how much it mirrors straight on.
   home: curtains and lamps of flats, otherwise blinds and ceiling lights of offices. sheer: glass from floor to floor. */
const FAMILY = {
  brick:   { cell: [3.1, 3.3], open: [1.25, .92, 1.9, .16], frame: [.06, 2, .5], paint: [.62, .60, .54], wall: BRICK, trim: [.27, .13, .0], trimIs: [PRECAST, 1, .98, .92], glass: .10, home: 1 },
  stone:   { cell: [3.3, 3.8], open: [1.45, .40, 2.75, .28], frame: [.055, 2, .77], paint: [.50, .49, .45], wall: ASHLAR, trim: [.24, .14, .20], trimIs: [PRECAST, 1.10, 1.02, .88], glass: .10, home: 1 },
  deco:    { cell: [2.6, 3.6], open: [1.62, .98, 2.25, .24], frame: [.05, 2, .64], paint: [.10, .095, .08], wall: PRECAST, trim: [.0, .96, .0], trimIs: [PRECAST, .26, .23, .16], glass: .13, home: 0 },
  curtain: { cell: [3, 3.9], open: [2.95, .02, 3.86, .035], frame: [.03, 2, .25], paint: [.30, .32, .33], wall: PRECAST, trim: [0, 0, 0], trimIs: [PRECAST, 1, 1, 1], glass: .27, home: 0, sheer: 1 },
  dark:    { cell: [3.4, 3.8], open: [3.18, .80, 2.70, .10], frame: [.045, 3, 0], paint: [.045, .045, .045], wall: PRECAST, trim: [0, 0, 0], trimIs: [PRECAST, 1, 1, 1], glass: .20, home: 0 },
  grid:    { cell: [3.6, 3.5], open: [2.85, .52, 2.55, .42], frame: [.055, 2, 0], paint: [.16, .165, .17], wall: PRECAST, trim: [0, .10, 0], trimIs: [PRECAST, .92, .92, .92], glass: .14, home: 0 },
  white:   { cell: [4, 3.2], open: [2.3, .06, 2.38, .20], frame: [.055, 3, 0], paint: [.15, .155, .16], wall: STUCCO, trim: [0, 0, 0], trimIs: [PRECAST, 1, 1, 1], glass: .11, home: 1 },
  terra:   { cell: [3.1, 3.5], open: [2.3, .72, 2.4, .20], frame: [.04, 4, 3], paint: [.06, .062, .062], wall: BRICK, trim: [.30, .15, .0], trimIs: [PRECAST, 1.02, .98, .90], glass: .12, home: 0 }
};
const FAMILIES = Object.keys(FAMILY);
/* Colours the wall layer is multiplied with. A building picks one from its own seed. */
const WALL_INK = {
  brick: [[1, 1, 1], [.80, .86, .92], [.92, .78, .74], [1.18, 1.42, 1.55]], stone: [[1.04, 1.04, 1.04], [.94, .97, 1.03], [1.12, 1.07, .98]], deco: [[1.12, 1.02, .84], [.98, .94, .86], [1.20, 1.14, 1.02]],
  curtain: [[.62, .66, .68]], dark: [[.16, .165, .17], [.24, .20, .165], [.12, .13, .14]], grid: [[1.16, 1.16, 1.15], [.92, .92, .93], [1.18, 1.10, .98]],
  white: [[1.18, 1.17, 1.14], [1.12, .96, .70], [1.10, .86, .72], [.92, 1.0, 1.06], [1.20, 1.10, .92]], terra: [[1.34, 1.72, 1.72], [.62, .74, .86], [1.12, 1.28, 1.20]]
};
const ROOMS_DEEP = [4.6, 4.4, 4.2, 4.4, 7, 5, 4.4, 5]; // metres, in the order of city-rooms.webp: four flats, four offices
const CITY_ART = { fine: { value: 2 }, ready: null };
/* Pictures of downtown only, fetched when the city is first built. The wall layers go into an array texture, so one draw can mix them. */
function cityPictures() {
  const later = (t, srgb = true) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = Math.min(2, MAX_ANISO); return t; }, wait = [];
  const plain = url => { const t = later(new THREE.Texture()); wait.push(picture(url).then(p => { t.image = p.image; t.needsUpdate = true; })); return t; };
  const stack = (url, srgb, blank) => {
    const t = later(new THREE.DataArrayTexture(new Uint8Array(blank), 1, 1, 1), srgb); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = MAX_ANISO;
    t.needsUpdate = true; wait.push(picture(url).then(({ image }) => {
      const s = image.width, n = image.height / s, c = document.createElement('canvas'); c.width = s; c.height = image.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0);
      const px = g.getImageData(0, 0, s, image.height).data, up = new Uint8Array(px.length), row = s * 4; // each layer starts at its foot
      for (let k = 0; k < n; k++) for (let y = 0; y < s; y++) up.set(px.subarray((k * s + y) * row, (k * s + y + 1) * row), (k * s + s - 1 - y) * row);
      t.dispose(); t.image = { data: up, width: s, height: s, depth: n }; t.needsUpdate = true;
    })); return t;
  };
  const art = { wallMap: { value: stack('files/city-walls.95749f88bb.webp', true, [130, 122, 112, 255]) }, wallSlope: { value: stack('files/city-walls-nr.b8cfe33fbe.webp', false, [128, 128, 225, 255]) },
    roomMap: { value: plain('files/city-rooms.400db4a48e.webp') }, shopMap: { value: plain('files/city-shops.956ec4715a.webp') }, showMap: { value: plain('files/city-windows.573312f538.webp') } };
  CITY_ART.ready = Promise.all(wait).catch(e => console.warn(e));
  return art;
}

const FACADE_GLSL = `
  precision highp sampler2DArray;
  uniform sampler2DArray wallMap, wallSlope; uniform sampler2D roomMap, shopMap, showMap, signMap, patchMap, skyline, shades;
  uniform vec4 uFamily[${FAMILIES.length * 6}]; uniform float uTile[6], uDeep[8], uFine, uLamp, uShadeRows, uShadeWide; uniform vec3 uSun, uSunC, uSky;
  varying vec4 vWall; varying vec3 vFace, vAt, vInk; varying vec2 vM; // vWall and vFace are the same on a whole face. Not marked flat: Windows would run a geometry shader for that, 8 ms a frame on an Intel chip.
  float sunMask = 1., sunCloud = 1., skyOpen = 1.; vec3 bump = vec3(0.,0.,1.), glow = vec3(0.);
  // how much of the pixel (w wide) lies between a and b: edges stay smooth at any distance
  float span(float x, float a, float b, float w) { return clamp((min(x+.5*w,b)-max(x-.5*w,a))/w, 0., 1.); }
  float span(vec2 p, vec2 a, vec2 b, vec2 w) { return span(p.x,a.x,b.x,w.x)*span(p.y,a.y,b.y,w.y); }
  vec4 dice(vec3 p) { vec4 q = fract(vec4(p.xyzx)*vec4(.1031,.1030,.0973,.1099)); q += dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
  /* Light mirrored in a pane. The surroundings were captured on the square; here they are folded onto the opposite side of the
     street, so the picture slides as you pass and upper floors see over the roofs. */
  vec3 mirrored(vec3 r, vec3 along) {
    float reach = 24./max(abs(dot(r,vFace)),.12), walk = dot(vAt,along);
    vec3 far = r*reach + vec3(0.,max(vAt.y-5.,0.)*.8,0.) + along*(abs(fract(walk/150.)-.5)*76.-19.);
    #ifdef HAS_SKYLINE
      return bilinearCubeUV(skyline, normalize(far), CUBEUV_MAX_MIP);
    #else
      return uSky*.4;
    #endif
  }
  // From the glass into a box with its front at z = 0: where the sight line ends, folded back into the picture that was rendered from five metres in front.
  vec2 indoors(vec2 q, vec3 d, vec3 room, float eye) {
    vec2 wall = (vec2(d.x>0.?room.x:0., d.y>0.?room.y:0.)-q)/(d.xy+vec2(1e-5)); float t = min(min(wall.x,wall.y), room.z/-d.z);
    vec3 e = vec3(q+d.xy*t, -d.z*t); vec2 c = vec2(.5*room.x, eye*room.y); return (c+(e.xy-c)*5./(5.+e.z))/room.xy;
  }`;
const FACADE_MAIN = `
  vec3 sight = vAt-cameraPosition; float metres = length(sight); sight /= metres;
  vec3 along = abs(vFace.y)>.5 ? vec3(1.,0.,0.) : vec3(vFace.z,0.,-vFace.x), upward = cross(vFace,along);
  vec3 d = vec3(dot(sight,along),dot(sight,upward),min(dot(sight,vFace),-.03)), sunward = vec3(dot(uSun,along),dot(uSun,upward),dot(uSun,vFace));
  vec2 px = max(fwidth(vM),vec2(.0004)), at = vWall.x>150. ? vec2(dot(vAt,along),vAt.y) : vM; // at: the spot on the photographed surface
  vec3 ink = vInk, face = vFace, pane = vec3(0.); float layer = 0., photo = 1., glass = 0., solid = 1., own = floor(vWall.w*256.+.5)/256., lit = 1., mirror = 0.;
  // Branches below may only read pictures at a chosen level: a plain lookup there would make the graphics card run every branch for every pixel.
  float row = floor(own); own = own-row; vec3 noise = texture2D(patchMap, at*.021+own*7.).rgb; float streak = texture2D(patchMap, vec2(at.x*.9+own*5.,at.y*.015)).g;
  float grime = .90+.20*noise.r - .16*smoothstep(.45,.95,streak);
  if (vWall.x < -.5) { layer = floor(-vWall.x-.5); photo = vWall.y; own = .5; if (vWall.z>0.) glow = ink*vWall.z*uLamp; } // plain surface: layer, how much of the photograph shows, light of its own
  else if (vWall.x < 50.) {
    int k = int(vWall.x+.5)*6; vec4 o = uFamily[k], f = uFamily[k+1], tr = uFamily[k+2], paint = uFamily[k+3], kind = uFamily[k+4], stone = uFamily[k+5];
    vec2 cell = vWall.yz, c = vM/cell, id = floor(c), p = (c-id)*cell, a = vec2(.5*(cell.x-o.x),o.y), b = a+o.xz; vec4 h = dice(vec3(id,own*91.));
    float blur = smoothstep(.25,.75,max(px.x/cell.x,px.y/cell.y)), open = span(p,a,b,px); // blur: windows smaller than pixels fade to their average
    layer = kind.x;
    if (tr.x+tr.y > 0.) { // dressed stone around the opening
      float t = max(span(p,vec2(a.x-tr.z-.10*step(tr.z,.01)*step(tr.y,.5),a.y-tr.y),vec2(b.x+tr.z+.10*step(tr.z,.01)*step(tr.y,.5),b.y+tr.x),px),0.);
      if (t>.5) { layer = kind.y; float gap = min(abs(p.y-b.y),abs(p.y-a.y)); }
      ink = mix(ink, stone.rgb*mix(1.,dot(ink,vec3(.33)),.5), t);
    }
    // rain washes over the sill and leaves its dirt underneath
    float below = a.y-tr.y-p.y, drip = below>0. ? exp(-below*1.1)*span(p.x,a.x-.12,b.x+.12,px.x) : 0.;
    grime *= 1.-(.34*drip*smoothstep(.25,.85,streak))*(1.-blur);
    if (open>.004) {
      float deep = o.w/-d.z; vec2 q = p+d.xy*deep; float back = span(q,a,b,px*1.05);
      vec2 side = (vec2(d.x>0.?b.x:a.x,d.y>0.?b.y:a.y)-p)/(d.xy+vec2(1e-5)); bool jamb = side.x<side.y; float s = min(min(side.x,side.y),deep), in_ = -d.z*s; // the four sides of the recess
      vec2 r = p+d.xy*s, slant = sunward.xy/max(sunward.z,.02);
      if (open>.5) { if (back<.5) { face = jamb ? -sign(d.x)*along : -sign(d.y)*upward; ink = tr.x+tr.y+tr.z>0. ? mix(ink,stone.rgb,step(.01,tr.z)) : ink; } else face = vFace; }
      float shadeAt = back>.5 ? o.w : in_; vec2 from = (back>.5?q:r)+slant*shadeAt; lit = mix(1., sunward.z>.02 ? span(from,a,b,vec2(.03)+px) : 0., open); // the sun looks in through the same opening
      skyOpen = mix(1.,.62+.22*smoothstep(0.,1.1,b.y-(back>.5?q.y:r.y))/(1.+o.w),open);
      vec2 size = b-a, w = q-a; float bar = f.x*.8, frame = 1.-span(w,vec2(f.x),size-f.x,px);
      if (f.y>1.) { float pitch = size.x/f.y; frame = max(frame, span(mod(w.x+.5*pitch,pitch)-.5*pitch,-.5*bar,.5*bar,px.x)); }
      if (f.z>0.) { float pitch = f.z<1. ? size.y*4. : size.y/f.z, off = f.z<1. ? size.y*f.z : 0.; frame = max(frame, span(mod(w.y-off+.5*pitch,pitch)-.5*pitch,-.5*bar,.5*bar,px.y)); }
      glass = open*back*(1.-frame); solid = 1.-open*back; mirror = paint.w;
      bool dim = kind.z>.5 && w.y<size.y*f.z; // curtain wall: the strip in front of the floor is closed
      float awake = kind.w>.5 ? mix(.05,.50,uLamp) : mix(.20,.46,uLamp); awake = mix(step(h.x,awake),awake,blur);
      vec3 frameInk = kind.w>.5 && own>.55 ? (own>.8 ? vec3(.055,.075,.065) : vec3(.070,.060,.055)) : paint.rgb, lamp = kind.w>.5 ? mix(vec3(1.,.56,.25),vec3(1.,.76,.50),h.y) : h.x*7.<1.6 ? vec3(.80,.93,1.) : mix(vec3(1.,.68,.38),vec3(1.,.86,.66),h.y); // flats warm, offices from warm to a few cold tubes
      vec3 cloth = mix(vec3(.60,.57,.50),vec3(.70,.69,.66),h.z); float veil = 0.;
      if (dim) { veil = 1.; cloth = ink*.55; }
      else if (kind.w>.5) { // flats: side curtains, sometimes nets or a blind
        float wide = size.x*(.10+.24*h.w); veil = h.z<.62 ? 1.-span(w.x,wide,size.x-wide,px.x+.02) : h.z<.80 ? .55 : h.z<.90 ? smoothstep(-.02,.02,w.y-size.y*(.25+.6*h.y)) : 0.;
        float fold = .74+.26*sin(w.x*(38.+30.*h.y)+2.*sin(w.x*9.)); cloth = (h.w>.75 ? vec3(.42,.20,.14)*(.6+h.y) : h.w<.2 ? vec3(.22,.28,.30) : cloth)*mix(fold,.8,smoothstep(.01,.05,px.x));
      } else { // offices: blinds let down as far as somebody liked
        float down = h.z<.45 ? h.w*.85 : 0.; veil = smoothstep(-.01-px.y,.01+px.y,w.y-size.y*(1.-down)); cloth *= mix(.62+.38*smoothstep(.15,.5,abs(fract(w.y/.055)-.5)),.82,smoothstep(.006,.022,px.y));
      }
      veil = mix(veil,.35,blur)*glass;
      vec3 seen = vec3(0.);
      if (veil<.97*glass) {
        float which = floor(h.y*3.999)+(kind.w>.5?0.:4.); vec3 room = vec3(cell.x,cell.y-.22,uDeep[int(which)]); vec2 u = indoors(q,d,room,.5); if (h.w>.5) u.x = 1.-u.x;
        float lod = clamp(log2(max(px.x/room.x,px.y/room.y)*256.),0.,5.), rim = .5*exp2(lod)/256.; u = (clamp(u,rim,1.-rim)+vec2(mod(which,4.),1.-floor(which/4.)))*vec2(.25,.5);
        seen = textureLod(roomMap,u,lod).rgb*mix(uSky*.20, lamp*mix(1.0,1.9,uLamp)*(.45+.8*h.w), awake);
      }
      seen = mix(seen, cloth*lamp*awake*mix(.10,.62,uLamp), glass>0.?veil/glass:0.);
      if (!dim) glow += glass*seen*(kind.z>.5||mirror>.18?vec3(.62,.78,.80):vec3(.86,.90,.88)); else mirror *= .8;
      vec3 stoneInk = ink; ink = mix(ink, mix(frameInk,cloth*.55,veil/max(open*back,.001)), 1.-solid); photo = mix(photo,0.,1.-solid);
      ink = mix(ink, vec3(0.), clamp(glass-veil,0.,1.)); pane = (h.xyz-.5)*vec3(.022,.016,0.)+vec3(sin(q.x*2.1+h.x*6.)*.003,sin(q.y*1.7+h.y*6.)*.003,0.);
    }
  } else if (vWall.x < 150.) { // shop glass: a deep room and, in front of it, what is on show
    float shop = floor(vWall.x-100.+.1); vec2 room = vWall.yz, cellAt = vec2(mod(shop,4.),2.-floor(shop/4.)); d.x = d.x*1.; vec2 q = vM; bool turned = fract(own*13.)>.5;
    float lod = clamp(log2(max(px.x/room.x*512.,px.y/room.y*256.)),0.,5.), rim = .6*exp2(lod)/256.; vec2 u = indoors(q-d.xy/-d.z*0.,d,vec3(room,6.5),.485); if (turned) u.x = 1.-u.x;
    vec3 seen = textureLod(shopMap,(clamp(u,rim,1.-rim)+cellAt)/vec2(4.,3.),lod).rgb*mix(uSky*.10+vec3(1.02,.97,.90)*.62,vec3(1.,.90,.76)*2.1,uLamp);
    vec2 v = q+d.xy/-d.z*.55; v /= room; if (turned) v.x = 1.-v.x;
    if (v.x>.004&&v.x<.996&&v.y>.004&&v.y<.996) { vec4 s = textureLod(showMap,(clamp(v,rim,1.-rim)+cellAt)/vec2(4.,3.),lod); seen = mix(seen, s.rgb*mix(uSky*.42+vec3(.40,.37,.33),vec3(1.,.88,.72)*2.0,uLamp), smoothstep(.3,.7,s.a)); }
    glow = seen*.86; glass = 1.; solid = 0.; photo = 0.; ink = vec3(0.); mirror = .085; pane = vec3(sin(q.x*1.3+own*9.)*.004,sin(q.y*1.1)*.004,0.);
  } else { // lettering on a board or straight on the wall: number of the sign, then its uv in vM
    layer = CAST_LAYER; vec4 s = textureLod(signMap,vM,max(0.,log2(max(px.x*2048.,px.y*1024.))-.8)); vec3 letters = s.rgb/max(s.a,.05); const vec3 grey = vec3(.3,.6,.1); bool pale = dot(vInk,grey)>.16; if (pale == (dot(letters,grey)>.2)) letters = pale ? vec3(.040,.036,.032) : vec3(.78,.68,.48); photo = vWall.y*(1.-s.a);
    ink = mix(ink,letters,s.a); glow = mix(vInk*.35,letters,s.a)*vWall.z*uLamp; own = 0.;
  }
  vec3 spot = vec3(at/uTile[int(layer+.5)]+own*3.7,layer); ink = mix(ink, ink*texture(wallMap,spot).rgb, photo);
  if (uFine>.5) bump.xy = (texture(wallSlope,spot).rg*2.-1.)*photo*1.15;
  if (solid>.01) { grime *= 1.-.42*exp(-max(vAt.y-.14,0.)*1.6)*(.5+noise.g); ink *= mix(1.,grime,solid*(photo>.05?1.:.5)); }
  diffuseColor.rgb = ink; skyOpen *= mix(.70,1.,smoothstep(0.,24.,vAt.y));
  vec3 n = normalize(along*0.+face); if (abs(dot(face,vFace))>.5) n = normalize(along*bump.x+upward*bump.y+vFace*sqrt(max(.1,1.-dot(bump.xy,bump.xy))));
  if (glass>.01) {
    vec3 m = normalize(vFace+along*pane.x+upward*pane.y), r = reflect(sight,m); float f = mirror+(1.-mirror)*pow(1.-max(dot(-sight,m),0.),5.);
    glow = glow*(1.-f) + glass*f*(mirrored(r,along) + uSunC*lit*28.*pow(max(dot(r,uSun),0.),2600.));
  }
  // Beyond the reach of the live shadow map: how high the shadow of the houses across the street climbs up this wall.
  if (vWall.x>-.5&&vWall.x<50.) sunMask = smoothstep(-.8,.8,vAt.y-textureLod(shades,vec2((vM.x/uShadeWide+.5)/16.,(row+.5)/uShadeRows),0.).r);
  sunCloud = lit; normal = normalize((viewMatrix*vec4(n,0.)).xyz);`;
function facadeMaterial(art, signMap, shades) {
  const m = new THREE.MeshLambertMaterial(), sky = scene.environment, H = sky?.image?.height || 1024, max = Math.log2(H) - 2;
  const lamp = { value: DAY.lamps }, sunC = { value: new V3() }, skyC = { value: new V3() };
  DAY.listeners.push(p => { lamp.value = p.lamps; sunC.value.set(...p.sunC).multiplyScalar(p.sunI); skyC.value.set(...p.skyC).multiplyScalar(p.hemi); });
  const rows = Object.values(FAMILY).flatMap(f => [f.open, [...f.frame, 0], [...f.trim, 0], [...f.paint, f.glass], [f.wall, f.trimIs[0], f.sheer || 0, f.home], [...f.trimIs.slice(1), 0]]).map(v => new THREE.Vector4(...v));
  return variant(m, 'facade', sh => {
    Object.assign(sh.uniforms, art, { signMap: { value: signMap }, shades: { value: shades }, uShadeRows: { value: shades.image.height }, uShadeWide: { value: 5 }, patchMap: { value: patchTex }, skyline: { value: sky }, uFamily: { value: rows }, uTile: { value: WALL_TILE }, uDeep: { value: ROOMS_DEEP }, uFine: CITY_ART.fine, uLamp: lamp, uSun: { value: SUN_DIR }, uSunC: sunC, uSky: skyC });
    sh.vertexShader = `attribute vec4 aWall; attribute vec3 aInk; attribute vec2 aAt; varying vec4 vWall; varying vec3 vFace; varying vec3 vAt, vInk; varying vec2 vM; uniform sampler2D uNear; attribute float aHouse;
      ` + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWall = aWall; vFace = normal; vAt = (modelMatrix*vec4(position,1.)).xyz; vInk = aInk*2.; vM = aAt;').replace('#include <project_vertex>', `#include <project_vertex>
      if (aHouse > .5 && texelFetch(uNear, ivec2(int(aHouse), 0), 0).r > .5) gl_Position = vec4(2.,2.,2.,1.); // the detailed shop front stands here now`);
    sh.uniforms.uNear = { value: CITY_ART.near };
    sh.fragmentShader = `#define SUN_MASK\n#define CAST_LAYER ${PRECAST}.\n#define ENVMAP_TYPE_CUBE_UV\n#define CUBEUV_TEXEL_WIDTH ${1 / (3 * Math.max(2 ** max, 112))}\n#define CUBEUV_TEXEL_HEIGHT ${1 / H}\n#define CUBEUV_MAX_MIP ${max.toFixed(1)}\n${sky ? '#define HAS_SKYLINE\n' : ''}${THREE.ShaderChunk.cube_uv_reflection_fragment.replace(/return texture2D(GradEXT)?\( envMap, uv[^;]*;/g, 'return textureLod( envMap, uv, 0.0 ).rgb;')}\n${FACADE_GLSL}\n`
      + sh.fragmentShader.replace('#include <normal_fragment_maps>', FACADE_MAIN).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse *= skyOpen;');
  });
}
/* Railings and gratings are drawn as sheets whose bars are measured in the shader, blended by how much of the pixel they fill. */
function railMaterial() {
  return variant(new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'rails', sh => {
    sh.vertexShader = 'attribute vec4 aWall; attribute vec3 aInk; attribute vec2 aAt; varying vec4 vWall; varying vec3 vInk; varying vec2 vM;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWall = aWall; vInk = aInk*2.; vM = aAt;');
    // aWall: pattern (0 upright bars, 1 bars with rings, 2 grating, 3 glass), width, height, spacing
    sh.fragmentShader = `varying vec4 vWall; varying vec3 vInk; varying vec2 vM;
      float line(float x, float r, float w) { return clamp((min(x+.5*w,r)-max(x-.5*w,-r))/w,0.,1.); }\n` + sh.fragmentShader.replace('#include <map_fragment>', `
      vec2 px = max(fwidth(vM),vec2(.0004)), s = vWall.yz; float g = vWall.w, x = mod(vM.x+.5*g,g)-.5*g, bars = line(x,.0085,px.x);
      float rail = max(line(vM.y-s.y+.022,.022,px.y), line(vM.y-.07,.012,px.y));
      if (vWall.x>.5 && vWall.x<1.5) { vec2 c = vec2(mod(vM.x,g)-.5*g,vM.y-s.y+.05+.5*g); float r = length(c); rail = max(rail, max(line(r-.36*g,.008,px.x+px.y), line(vM.y-s.y+.06+g,.009,px.y))); }
      if (vWall.x>1.5 && vWall.x<2.5) rail = max(rail, line(mod(vM.y+.5*g,g)-.5*g,.008,px.y));
      float ends = line(min(vM.x,s.x-vM.x),.02,px.x), a = max(max(bars,rail),ends); if (vWall.x>2.5) a = max(.22, max(line(vM.y-s.y+.02,.02,px.y),ends));
      if (a<.012) discard; diffuseColor = vec4(vInk,a);`);
  });
}

/* ---------- laying walls: quads and boxes with places in metres ---------- */
class Mason {
  constructor(room = 1024) { this.n = 0; this.house = 0; this.fine = false; this.bold = []; this.small = []; this.grow(room); } // fine: parts too small to throw a shadow or to be seen across the street, kept apart in the index
  grow(room) { const more = (T, k, was) => { const a = new T(room * 4 * k); if (was) a.set(was); return a; }; this.room = room; this.p = more(Float32Array, 3, this.p); this.d = more(Int8Array, 4, this.d); this.u = more(Float32Array, 2, this.u); this.c = more(Uint8Array, 3, this.c); this.w = more(Float32Array, 4, this.w); this.h = more(Float32Array, 1, this.h); }
  detail(fn) { const was = this.fine; this.fine = true; fn(); this.fine = was; }
  // corners: foot left, foot right, head left, head right, seen from outside. low: colour of the foot, if it differs
  put(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz, ink, low, wall) {
    if (this.n === this.room) this.grow(this.room * 2); const q = this.n++, v = q * 4, { p, d, u, c, w, h } = this;
    p[v * 3] = ax; p[v * 3 + 1] = ay; p[v * 3 + 2] = az; p[v * 3 + 3] = bx; p[v * 3 + 4] = by; p[v * 3 + 5] = bz; p[v * 3 + 6] = cx; p[v * 3 + 7] = cy; p[v * 3 + 8] = cz; p[v * 3 + 9] = dx; p[v * 3 + 10] = dy; p[v * 3 + 11] = dz;
    const level = Math.abs(ny) > .7, up = ny < 0 ? 1 : -1;
    for (let i = v; i < v + 4; i++) { const k = i < v + 2 ? low : ink, X = p[i * 3], Z = p[i * 3 + 2]; d[i * 4] = nx * 127; d[i * 4 + 1] = ny * 127; d[i * 4 + 2] = nz * 127; for (let j = 0; j < 3; j++) c[i * 3 + j] = Math.min(255, k[j] * 127.5); for (let j = 0; j < 4; j++) w[i * 4 + j] = wall[j]; h[i] = this.house; u[i * 2] = level ? X : X * nz - Z * nx; u[i * 2 + 1] = level ? Z * up : p[i * 3 + 1]; }
    (this.fine ? this.small : this.bold).push(v);
  }
  quad(A, B, C, D, n, ink, wall, uv) { this.put(...A, ...B, ...C, ...D, ...n, ink, ink, wall); if (uv) for (let i = 0; i < 4; i++) { this.u[(this.n - 1) * 8 + i * 2] = uv[i][0]; this.u[(this.n - 1) * 8 + i * 2 + 1] = uv[i][1]; } }
  /* A box standing on or in a wall. F: { o: foot left corner [x, z], n: [nx, nz] } and u along it, y up, out from the wall. skip: sides nobody sees (l r t b f k). foot: how much darker it is at the bottom. */
  box(F, u0, u1, y0, y1, d0, d1, ink, layer = PRECAST, { skip = 'k', photo = 1, glow = 0, foot = 1 } = {}) {
    const [nx, nz] = F.n, tx = nz, tz = -nx, w = [-layer - 1, photo, glow, 0], low = foot === 1 ? ink : shadeInk(ink, foot), x = (u, d) => F.o[0] + tx * u + nx * d, z = (u, d) => F.o[1] + tz * u + nz * d;
    const lfx = x(u0, d1), lfz = z(u0, d1), rfx = x(u1, d1), rfz = z(u1, d1), lbx = x(u0, d0), lbz = z(u0, d0), rbx = x(u1, d0), rbz = z(u1, d0); // left and right, front and back
    if (!skip.includes('f')) this.put(lfx, y0, lfz, rfx, y0, rfz, lfx, y1, lfz, rfx, y1, rfz, nx, 0, nz, ink, low, w);
    if (!skip.includes('l')) this.put(lbx, y0, lbz, lfx, y0, lfz, lbx, y1, lbz, lfx, y1, lfz, -tx, 0, -tz, ink, low, w);
    if (!skip.includes('r')) this.put(rfx, y0, rfz, rbx, y0, rbz, rfx, y1, rfz, rbx, y1, rbz, tx, 0, tz, ink, low, w);
    if (!skip.includes('t')) this.put(lfx, y1, lfz, rfx, y1, rfz, lbx, y1, lbz, rbx, y1, rbz, 0, 1, 0, ink, ink, w);
    if (!skip.includes('b')) { const dark = shadeInk(ink, .7); this.put(lbx, y0, lbz, rbx, y0, rbz, lfx, y0, lfz, rfx, y0, rfz, 0, -1, 0, dark, dark, w); }
    if (!skip.includes('k')) this.put(rbx, y0, rbz, lbx, y0, lbz, rbx, y1, rbz, lbx, y1, lbz, -nx, 0, -nz, ink, low, w);
  }
  // a block given by its middle, as elsewhere in the city
  block(x, y, z, w, h, d, ink, layer = PRECAST, o = {}) { this.box({ o: [x - w / 2, z + d / 2], n: [0, 1] }, 0, w, y - h / 2, y + h / 2, -d, 0, ink, layer, { skip: 'b', ...o }); }
  // a sheet in a wall's own directions
  sheet(F, u0, u1, y0, y1, d, ink, wall, uv) { const [nx, nz] = F.n, at = (u, y) => [F.o[0] + nz * u + nx * d, y, F.o[1] - nx * u + nz * d]; this.quad(at(u0, y0), at(u1, y0), at(u0, y1), at(u1, y1), [nx, 0, nz], ink, wall, uv); }
  tube(x, y, z, r0, r1, h, sides, inks, layer = PRECAST, { top = true, photo = 1 } = {}) { // inks: one colour or one per side
    const w = [-layer - 1, photo, 0, 0], many = Array.isArray(inks[0]), lean = (r0 - r1) / h;
    for (let i = 0; i < sides; i++) { const a = i / sides * 6.2832, b = (i + 1) / sides * 6.2832, m = (a + b) / 2, c = many ? inks[i % inks.length] : inks, l = Math.hypot(1, lean), P = (q, r, Y) => [x + Math.sin(q) * r, Y, z + Math.cos(q) * r], arc = r0 * 6.2832 / sides;
      this.quad(P(a, r0, y), P(b, r0, y), P(a, r1, y + h), P(b, r1, y + h), [Math.sin(m) / l, lean / l, Math.cos(m) / l], c, w, [[i * arc, y], [(i + 1) * arc, y], [i * arc, y + h], [(i + 1) * arc, y + h]]);
      if (top && r1 > .01) this.quad(P(a, r1, y + h), P(b, r1, y + h), [x, y + h, z], [x, y + h, z], [0, 1, 0], c, w); }
  }
  get empty() { return !this.n; }
  geometry(house = false) { // around its own middle: the engine sorts by that point, near walls first, and never shades what they hide
    const g = new THREE.BufferGeometry(), V = this.n * 4, set = (k, a, n, norm = false) => g.setAttribute(k, new THREE.BufferAttribute(a.slice(0, V * n), n, norm)), mid = this.mid = [0, 1, 2].map(k => { let lo = 1e9, hi = -1e9; for (let i = k; i < V * 3; i += 3) { lo = Math.min(lo, this.p[i]); hi = Math.max(hi, this.p[i]); } return (lo + hi) / 2; });
    for (let i = 0; i < V * 3; i++) this.p[i] -= mid[i % 3];
    set('position', this.p, 3); set('normal', this.d, 4, true); set('aAt', this.u, 2); set('aInk', this.c, 3, true); set('aWall', this.w, 4); if (house) set('aHouse', this.h, 1);
    const index = new (V > 65535 ? Uint32Array : Uint16Array)(this.n * 6); let i = 0; for (const list of [this.bold, this.small]) for (const v of list) { index[i++] = v; index[i++] = v + 1; index[i++] = v + 2; index[i++] = v + 2; index[i++] = v + 1; index[i++] = v + 3; }
    g.setIndex(new THREE.BufferAttribute(index, 1)); g.userData.bold = this.bold.length * 6; g.computeBoundingSphere(); return g;
  }
}
/* ---------- a building's four walls, and what each family wears ---------- */
// F: foot left corner seen from outside, the way it faces, and its length
const wallsOf = (x, z, w, d) => [{ o: [x - w / 2, z + d / 2], n: [0, 1], len: w }, { o: [x + w / 2, z - d / 2], n: [0, -1], len: w }, { o: [x + w / 2, z + d / 2], n: [1, 0], len: d }, { o: [x - w / 2, z - d / 2], n: [-1, 0], len: d }];
const inkOf = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; }, shadeInk = (c, k) => c.map(v => v * k);
const bays = (f, len, rise) => [Math.max(1, Math.round(len / f.cell[0])), Math.max(1, Math.round(rise / f.cell[1]))];
function eachWindow(w, fn) { for (let j = 0; j < w.floors; j++) for (let i = 0; i < w.bays; i++) fn(i * w.cw + (w.cw - w.f.open[0]) / 2, w.y0 + j * w.ch + w.f.open[1], i, j); }
const DRESS = {
  brick(M, w, S) {
    const [W, , H] = w.f.open;
    M.detail(() => eachWindow(w, (u, y) => { M.box(w.F, u - .11, u + W + .11, y - .13, y, 0, .085, S.stone, PRECAST, { skip: 'k' }); M.box(w.F, u - .10, u + W + .10, y + H, y + H + .27, 0, .035, S.stone, PRECAST, { skip: 'k' }); }));
    for (let j = 1; j < w.floors; j += w.floors > 5 ? 3 : 2) M.box(w.F, 0, w.F.len, w.y0 + j * w.ch - .12, w.y0 + j * w.ch + .10, 0, .06, S.stone);
    if (S.seed > .5) M.detail(() => { for (const u of [0, w.F.len - .62]) for (let y = w.y0; y < w.y1 - .5; y += .66) M.box(w.F, u, u + .62, y, y + .33, 0, .035, S.stone); }); // corner stones
  },
  stone(M, w, S, rails) {
    const [W, , H] = w.f.open, iron = [.028, .030, .032];
    M.detail(() => eachWindow(w, (u, y, i, j) => {
      for (const s of [u - .2, u + W]) M.box(w.F, s, s + .2, y, y + H, 0, .055, S.stone, PRECAST, { skip: 'ktb' }); M.box(w.F, u - .23, u + W + .23, y + H, y + H + .24, 0, .09, S.stone); M.box(w.F, u + W / 2 - .13, u + W / 2 + .13, y + H - .04, y + H + .30, .09, .15, S.stone, PRECAST, { skip: 'k' });
      if (!j || j === w.floors - 2) M.box(w.F, u - .32, u + W + .32, y + H + .24, y + H + .36, 0, .27, S.stone);
      if (w.floors > 2 && (j === 1 || j === w.floors - 2)) return; M.box(w.F, u - .24, u + W + .24, y - .14, y, 0, .16, S.stone); rails.sheet(w.F, u - .06, u + W + .06, y, y + .92, .12, iron, [1, W + .12, .92, .105], [[0, 0], [W + .12, 0], [0, .92], [W + .12, .92]]);
    }));
    for (let j = 1; j < w.floors; j++) { const y = w.y0 + j * w.ch, long = w.floors > 2 && (j === 1 || j === w.floors - 2), L = w.F.len; M.detail(() => M.box(w.F, 0, L, y - .14, y + .06, 0, .08, S.stone));
      if (long) { const a = .35, b = L - .35, reach = .82; M.box(w.F, a, b, y + .08, y + .24, 0, reach, S.stone); M.detail(() => { M.box(w.F, a + .06, b - .06, y - .02, y + .08, 0, reach - .10, S.stone); for (let i = 0; i <= w.bays; i++) { const u = clamp(i * w.cw, a + .25, b - .25); M.box(w.F, u - .09, u + .09, y - .42, y - .02, 0, .30, S.stone); M.box(w.F, u - .09, u + .09, y - .20, y - .02, .30, .60, S.stone); } });
        const h = .98, Y = y + .24; rails.sheet(w.F, a, b, Y, Y + h, reach - .06, iron, [1, b - a, h, .115], [[0, 0], [b - a, 0], [0, h], [b - a, h]]); M.box(w.F, a, b, Y + h - .03, Y + h + .01, reach - .085, reach - .04, iron, PRECAST, { skip: 'kb', photo: 0 }); for (const u of [a, b]) sideRail(rails, w.F, u, Y, h, 0, reach - .06, iron, 1, .115); } }
    for (const u of [0, w.F.len - .55]) M.box(w.F, u, u + .55, w.y0, w.y1, 0, .07, S.wall, ASHLAR, { skip: 'ktb' });
  },
  deco(M, w, S) {
    const [W] = w.f.open, bronze = S.seed > .5 ? [.30, .23, .13] : [.12, .19, .17];
    for (let i = 0; i <= w.bays; i++) { const u = clamp(i * w.cw, .24, w.F.len - .24); M.box(w.F, u - .24, u + .24, w.y0, w.y1 + .55, 0, .26, S.wall, PRECAST, { skip: 'kb' }); M.box(w.F, u - .10, u + .10, w.y0 + 1, w.y1 + .95, .26, .36, S.wall, PRECAST, { skip: 'kb' }); }
    M.detail(() => eachWindow(w, (u, y) => { for (let k = 0; k < 3; k++) { const v = u + W * (.2 + k * .3); M.box(w.F, v - .05, v + .05, y - .86, y - .10, 0, .05, bronze, PRECAST, { skip: 'k', photo: .5 }); } M.box(w.F, u, u + W, y - .07, y, 0, .07, bronze, PRECAST, { skip: 'k', photo: .5 }); }));
  },
  curtain(M, w) {
    const alloy = [.30, .32, .33], o = { skip: 'ktb', photo: .3 }; M.detail(() => { for (let i = 0; i <= w.bays * 2; i++) { const u = clamp(i * w.cw / 2, .03, w.F.len - .03), a = i % 2 ? .022 : .035; M.box(w.F, u - a, u + a, w.y0, w.y1, 0, i % 2 ? .07 : .13, alloy, PRECAST, o); }
    for (let j = 0; j <= w.floors; j++) M.box(w.F, 0, w.F.len, w.y0 + j * w.ch - .035, w.y0 + j * w.ch + .035, 0, .05, alloy, PRECAST, { skip: 'klr', photo: .3 }); });
  },
  dark(M, w, S) {
    for (let i = 0; i <= w.bays; i++) { const u = clamp(i * w.cw, .10, w.F.len - .10); M.box(w.F, u - .06, u + .06, w.y0, w.y1, 0, .20, S.wall, PRECAST, { skip: 'ktb', photo: .4 }); }
    M.detail(() => { for (let j = 0; j <= w.floors; j++) M.box(w.F, 0, w.F.len, w.y0 + j * w.ch - .06, w.y0 + j * w.ch + .06, 0, .10, [.20, .115, .055], PRECAST, { skip: 'klr', photo: .5 }); });
  },
  grid(M, w, S) {
    for (let i = 0; i <= w.bays; i++) { const u = clamp(i * w.cw, .19, w.F.len - .19); M.box(w.F, u - .19, u + .19, w.y0, w.y1, 0, .30, S.wall, PRECAST, { skip: 'ktb' }); }
    for (let j = 0; j <= w.floors; j++) M.box(w.F, 0, w.F.len, w.y0 + j * w.ch - .17, w.y0 + j * w.ch + .17, 0, .26, S.wall, PRECAST, { skip: 'klr' });
  },
  white(M, w, S, rails) {
    const [W] = w.f.open, glassy = S.seed > .45, reach = 1.25, bar = glassy ? [.46, .55, .56] : [.05, .052, .055];
    eachWindow(w, (u, y, i, j) => {
      if ((i + (S.seed * 7 | 0)) % 3 === 2) { M.detail(() => M.box(w.F, u - .04, u + W + .04, y - .08, y, 0, .06, S.stone)); rails.sheet(w.F, u - .05, u + W + .05, y, y + 1.0, .05, bar, [glassy ? 3 : 0, W + .1, 1.0, .11], [[0, 0], [W + .1, 0], [0, 1.0], [W + .1, 1.0]]); return; }
      const a = u - .32, b = u + W + .32, h = 1.05; M.box(w.F, a, b, y - .22, y - .02, 0, reach, shadeInk(S.wall, .96), STUCCO); rails.sheet(w.F, a, b, y, y + h, reach - .05, bar, [glassy ? 3 : 0, b - a, h, .11], [[0, 0], [b - a, 0], [0, h], [b - a, h]]); M.detail(() => M.box(w.F, a, b, y + h - .03, y + h + .015, reach - .075, reach - .03, [.10, .10, .105], PRECAST, { skip: 'kb', photo: 0 })); for (const s of [a, b]) sideRail(rails, w.F, s, y, h, 0, reach - .05, bar, glassy ? 3 : 0, .11);
      const r = hash2(i * 7 + j * 131, S.seed * 999 | 0); if (r < .35) M.detail(() => { const p = a + .15 + r * 2; M.box(w.F, p, p + .7, y - .02, y + .30, reach - .42, reach - .12, [.10, .10, .10], PRECAST, { photo: .3 }); M.box(w.F, p + .03, p + .67, y + .30, y + .62, reach - .40, reach - .14, [.060, .125, .035], GRAVEL); }); // a planted trough
    });
  },
  terra(M, w, S) {
    const [W, , H] = w.f.open; for (let i = 0; i <= w.bays; i++) { const u = clamp(i * w.cw, .30, w.F.len - .30); M.box(w.F, u - .27, u + .27, w.y0, w.y1 - .1, 0, .15, S.wall, BRICK, { skip: 'kb' }); }
    M.detail(() => eachWindow(w, (u, y) => { M.box(w.F, u - .10, u + W + .10, y - .15, y, 0, .12, S.stone); M.box(w.F, u - .10, u + W + .10, y + H, y + H + .30, 0, .05, S.stone); }));
  }
};
function sideRail(rails, F, u, y, h, d0, d1, ink, kind, gap) { const [nx, nz] = F.n, at = (Y, d) => [F.o[0] + nz * u + nx * d, Y, F.o[1] - nx * u + nz * d], l = d1 - d0; rails.quad(at(y, d0), at(y, d1), at(y + h, d0), at(y + h, d1), [nz, 0, -nx], ink, [kind, l, h, gap], [[0, 0], [l, 0], [0, h], [l, h]]); }
/* An iron fire escape: a landing at each floor, stairs folded between them. */
function fireEscape(M, rails, w) {
  const F = w.F, [nx, nz] = F.n, iron = [.030, .028, .027], L = 5.2, u0 = w.cw * Math.min(1, w.bays - 2) + .3, deep = 1.05, at = (u, y, d) => [F.o[0] + nz * u + nx * d, y, F.o[1] - nx * u + nz * d];
  for (let j = 1; j < w.floors; j++) { const y = w.y0 + j * w.ch + w.f.open[1] - .35, h = .95; rails.quad(at(u0, y, deep), at(u0 + L, y, deep), at(u0, y, 0), at(u0 + L, y, 0), [0, 1, 0], iron, [2, L, deep, .075], [[0, 0], [L, 0], [0, deep], [L, deep]]);
    rails.sheet(F, u0, u0 + L, y, y + h, deep, iron, [0, L, h, .13], [[0, 0], [L, 0], [0, h], [L, h]]); for (const u of [u0, u0 + L]) sideRail(rails, F, u, y, h, 0, deep, iron, 0, .13); M.box(F, u0, u0 + L, y - .07, y, deep - .05, deep, iron, PRECAST, { photo: .2, skip: '' }); for (const u of [u0 + .3, u0 + L - .3]) M.box(F, u - .03, u + .03, y - .55, y - .07, 0, .5, iron, PRECAST, { photo: .2 });
    if (j > 1) { const flip = j % 2, a = u0 + (flip ? .5 : L - .5), b = u0 + (flip ? L - 1 : 1), Y = y - w.ch; for (const d of [.42, .95]) rails.quad(at(a, Y, d), at(b, y, d), at(a, Y + .85, d), at(b, y + .85, d), [nx, 0, nz], iron, [0, 9, .85, .16], [[0, 0], [w.ch * 1.4, 0], [0, .85], [w.ch * 1.4, .85]]); rails.quad(at(a, Y, .95), at(b, y, .95), at(a, Y, .42), at(b, y, .42), [0, 1, 0], iron, [0, 9, .53, .22], [[0, 0], [w.ch * 1.4, 0], [0, .53], [w.ch * 1.4, .53]]); } }
}
/* What every building shows from any distance: walls, the crown of the wall, roof, and the shop floor in simple shapes. */
function crown(M, h, F, i, top, last, S) {
  const L = F.len, over = d => i < 2 ? [-d, L + d] : [0, L], run = (y0, y1, d, ink, layer, o) => M.box(F, ...over(d), y0, y1, 0, d, ink, layer, o), rise = last ? .9 : .55, f = FAMILY[h.k], alloy = [.20, .21, .22];
  const thick = .30, wall = f.sheer || h.k === 'dark' ? [alloy, PRECAST, { photo: .4 }] : [S.wall, f.wall, {}];
  M.sheet(F, 0, L, top, top + rise, 0, wall[0], [-wall[1] - 1, wall[2].photo ?? 1, 0, 0]); const G = { o: [F.o[0] - F.n[0] * thick + F.n[1] * (L - thick), F.o[1] - F.n[1] * thick - F.n[0] * (L - thick)], n: F.n.map(v => -v) }; M.sheet(G, 0, L - 2 * thick, top, top + rise, 0, shadeInk(S.stone, .72), [-PRECAST - 1, 1, 0, 0]); // parapet, outside and in
  M.box(F, ...over(.06), top + rise, top + rise + .09, -thick - .05, .06, f.sheer || h.k === 'dark' ? alloy : S.stone, PRECAST, { skip: '', photo: f.sheer ? .3 : 1 });
  if (h.k === 'brick') { run(top - .62, top - .40, .10, S.stone); run(top - .10, top + .10, .34, S.stone); run(top + .10, top + .26, .46, S.stone); }
  else if (h.k === 'stone') { run(top - .85, top - .70, .10, S.stone); run(top - .22, top, .30, S.stone); run(top, top + .20, .55, S.stone); run(top + .20, top + .32, .66, S.stone); }
  else if (h.k === 'deco') run(top - .16, top + .12, .16, S.stone);
  else if (h.k === 'grid') run(top - .20, top + .28, .32, S.wall);
  else if (h.k === 'white') run(top + rise - .05, top + rise + .1, .22, S.stone);
  else if (h.k === 'terra') { run(top - .45, top - .25, .18, S.wall, BRICK); run(top - .25, top - .05, .26, S.wall, BRICK); run(top + .30, top + .55, .20, S.stone); }
}
function crownNear(M, h, F, top, S) { // brackets, dentils and corbels under the cornice
  const L = F.len, row = (step, w, y0, y1, d, ink = S.stone, layer = PRECAST) => { const n = Math.round(L / step); for (let i = 0; i < n; i++) { const u = (i + .5) * L / n; M.box(F, u - w / 2, u + w / 2, y0, y1, 0, d, ink, layer, { skip: 'kt' }); } };
  if (h.k === 'brick') row(.72, .20, top - .42, top - .10, .26); if (h.k === 'stone') { row(.62, .24, top - .46, top - .22, .30); row(.26, .13, top - .70, top - .56, .13); } if (h.k === 'terra') row(.45, .22, top - .75, top - .45, .14, S.wall, BRICK);
}
const zinc = v => [v, v * 1.01, v * 1.02], FLUE = [.10, .10, .105];
function roofPlant(M, h, { x, z, y, w, d, units, tank }, S, near) { // lift house, air conditioning, ducts, vents and, on some, a timber water tank. near: the parts you only see up close
  const q = mulberry32(h.id * 77 + 5), lx = x + w * .12, lz = z - d * .1, wood = Array.from({ length: 16 }, () => { const v = .75 + q() * .5; return [.185 * v, .118 * v, .074 * v]; }), hull = units.map(() => .44 + q() * .16);
  if (!near) {
    const wall = FAMILY[h.k].sheer || h.k === 'dark' ? [[.62, .63, .63], PRECAST] : [S.wall, FAMILY[h.k].wall === ASHLAR ? PRECAST : FAMILY[h.k].wall]; M.block(lx, y + 1.6, lz, 4.4, 3.2, 3.6, ...wall); M.block(lx, y + 3.26, lz, 4.7, .14, 3.9, S.stone);
    units.forEach(([ax, az, s], i) => M.block(ax, y + s * .4 + .05, az, s * 1.5, s * .8 - .1, s, zinc(hull[i]), PRECAST, { photo: .45 }));
    if (tank) { const [tx, tz] = tank; M.tube(tx, y + 1.95, tz, 1.5, 1.46, 2.9, 12, wood, STUCCO, { photo: .6 }); M.tube(tx, y + 4.85, tz, 1.66, .06, .95, 12, wood.map(c => shadeInk(c, .55)), STUCCO, { photo: .5 }); M.block(tx, y + 1.87, tz, 3.0, .16, 3.0, [.12, .085, .06], PRECAST, { photo: .4, skip: '' }); for (const [a, b] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) M.block(tx + a, y + .9, tz + b, .15, 1.8, .15, [.075, .072, .07], PRECAST, { photo: .3, skip: 'tb' }); }
    return;
  }
  const front = { o: [lx - 2.2, lz + 1.8], n: [0, 1] }; M.box(front, .5, 1.5, y, y + 2.1, 0, .05, [.13, .15, .16], PRECAST, { photo: .3 }); for (let i = 0; i < 6; i++) M.box(front, 2.3, 3.6, y + 1.5 + i * .16, y + 1.6 + i * .16, 0, .06, zinc(.24), PRECAST, { photo: .2 }); M.tube(lx + 1.2, y + 3.3, lz - .8, .16, .16, 1.1, 8, zinc(.42), PRECAST, { photo: .3 }); M.tube(lx + 1.2, y + 4.4, lz - .8, .30, .02, .22, 8, zinc(.36), PRECAST, { photo: .3 });
  units.forEach(([ax, az, s], n) => {
    const W = s * 1.5, H = s * .8, D = s, v = hull[n]; M.block(ax, y + .05, az, W * .9, .1, D * .9, FLUE, PRECAST, { photo: .2 });
    for (const f of [{ o: [ax - W / 2, az + D / 2], n: [0, 1] }, { o: [ax + W / 2, az - D / 2], n: [0, -1] }]) for (let i = 0; i < 6; i++) { const Y = y + .22 + i * (H - .3) / 6; M.box(f, W * .08, W * .60, Y, Y + (H - .3) / 12, 0, .025, FLUE, PRECAST, { photo: .2, skip: 'klr' }); }
    const fans = W > 2.4 ? 2 : 1; for (let i = 0; i < fans; i++) { const r = Math.min(D * .36, W / fans * .36), cx = ax + (i - (fans - 1) / 2) * W / fans; M.tube(cx, y + H, az, r * 1.08, r * 1.02, .14, 12, zinc(v * .9), PRECAST, { top: false, photo: .3 }); M.tube(cx, y + H + .02, az, r, r, .05, 12, [.03, .03, .032], PRECAST, { photo: .1 }); for (let b = 0; b < 2; b++) M.block(cx, y + H + .12, az, b ? .05 : r * 2, .02, b ? r * 2 : .05, zinc(.3), PRECAST, { photo: .2 }); }
    if (q() > .6) return; const duct = (cx, cz, l, m) => M.block(cx, y + .62, cz, l, .42, m, zinc(.50), PRECAST, { photo: .4, skip: '' }), ex = lx + Math.sign(ax - lx) * 2.2, ez = lz + Math.sign(az - lz) * 1.8, to = clamp(ax, lx - 1.9, lx + 1.9); // a duct to the lift house
    if (Math.abs(ax - lx) > 2.6 && Math.abs(az - lz) < 1.6) duct((ax + ex) / 2, az, Math.abs(ax - ex) - W / 2, .5); else if (Math.abs(az - lz) > 2.4) { duct(to, (az + ez) / 2, .5, Math.abs(az - ez)); if (Math.abs(ax - to) > .3) duct((ax + to) / 2, az, Math.abs(ax - to) + .5, .5); }
  });
  for (let i = 0; i < 6; i++) { const ax = x + (q() - .5) * w * .8, az = z + (q() - .5) * d * .8, r = .06 + q() * .10, t = .4 + q() * .8; M.tube(ax, y, az, r * 1.8, r * 1.5, .1, 8, FLUE, FELT); M.tube(ax, y + .1, az, r, r, t, 8, zinc(.4), PRECAST, { photo: .3 }); if (q() < .5) M.tube(ax, y + .1 + t, az, r * 1.9, .01, .14, 8, zinc(.34), PRECAST, { photo: .3 }); }
  for (let i = 0; i < 2; i++) { const ax = x + (q() - .5) * w * .6, l = d * (.25 + q() * .3), az = z + (q() - .5) * (d * .8 - l); M.block(ax, y + .13, az, .09, .09, l, zinc(.42), PRECAST, { photo: .3 }); for (let k = 0; k < 4; k++) M.block(ax, y + .05, az - l / 2 + (k + .5) * l / 4, .3, .08, .12, FLUE, PRECAST, { photo: .2 }); }
  if (tank) { const [tx, tz] = tank, steel = [.075, .072, .07]; for (let i = 0; i < 6; i++) M.tube(tx, y + 2.1 + i * i * .035 + i * .32, tz, 1.525, 1.52, .045, 12, [.06, .055, .05], PRECAST, { top: false, photo: .2 }); for (const s of [-1, 1]) for (const Y of [.55, 1.3]) { M.block(tx, y + Y, tz + s, 2, .08, .06, steel, PRECAST, { photo: .3 }); M.block(tx + s, y + Y, tz, .06, .08, 2, steel, PRECAST, { photo: .3 }); } M.tube(tx, y, tz, .09, .09, 1.9, 8, zinc(.3), PRECAST, { photo: .3 }); }
}
/* The city hall: steps, a portico of columns with a gable over it, a drum and a lantern for the dome. */
function cityHall(M, S) {
  const c = S.stone, F = { o: [21, 70], n: [0, -1] }, L = 42; // the front looks north at the square
  for (let i = 0; i < 4; i++) M.block(0, .14 + (i + .5) * .18, 68.7 + i * .16, 46 - i * .8, .18, 4.6 - i * .32, shadeInk(c, .96));
  for (let i = -4; i <= 4; i++) { const x = i * 4.6, z = 69.2 - .7; M.block(x, .98, z, 1.55, .24, 1.55, c); M.tube(x, 1.10, z, .74, .66, .18, 18, c, PRECAST, { top: false }); M.tube(x, 1.28, z, .60, .50, 10.6, 18, Array.from({ length: 18 }, (_, k) => shadeInk(c, k % 2 ? .90 : 1.04)), PRECAST, { top: false }); M.tube(x, 11.88, z, .52, .76, .34, 18, c); M.block(x, 12.34, z, 1.5, .24, 1.5, c); }
  M.block(0, 13.1, 68.9, L + .4, 1.3, 2.6, c, PRECAST, { skip: '' }); M.block(0, 13.86, 68.8, L + 1.2, .22, 3.4, c, PRECAST, { skip: '' }); for (let i = 0; i < 70; i++) M.block(-20.7 + i * .6, 13.62, 67.45, .28, .26, .34, c, PRECAST, { skip: '' });
  const y = 13.97, top = y + 4.1, z = 67.6, w = [-PRECAST - 1, 1, 0, 0]; M.quad([L / 2, y, z], [-L / 2, y, z], [0, top, z], [0, top, z], [0, 0, -1], shadeInk(c, .97), w); // gable
  for (const s of [-1, 1]) { const A = [s * (L / 2 + .6), y, 67.1], n = [s * .19, .98, 0], up = [0, top + .35, 67.1], B = [A[0], y, 70.1], T = [0, top + .35, 70.1]; M.quad(...(s > 0 ? [A, B, up, T] : [B, A, T, up]), n, shadeInk(c, .9), w); const a2 = [A[0], y + .0, 67.1], b2 = [0, top + .35, 67.1], a1 = [A[0] - s * 2.4, y, 67.1], b1 = [0, top - .10, 67.1]; M.quad(...(s > 0 ? [a2, a1, b2, b1] : [a1, a2, b1, b2]), [0, 0, -1], c, w); }
  for (let i = -1; i <= 1; i++) { const u = 21 - i * 4.6, wood = [.105, .060, .034]; M.box(F, u - 1.35, u + 1.35, .86, 5.0, 0, .24, c); M.box(F, u - 1.0, u + 1.0, .86, 4.6, .24, .27, wood, PRECAST, { photo: .4 }); for (const s of [-1, 1]) for (const [lo, hi] of [[1.1, 2.2], [2.4, 3.9]]) M.box(F, u + s * .5 - .34, u + s * .5 + .34, lo, hi, .27, .31, shadeInk(wood, 1.25), PRECAST, { photo: .4 }); M.box(F, u - 1.7, u + 1.7, 5.0, 5.3, 0, .5, c); }
  M.tube(0, 19, 82, 5.6, 5.6, .5, 32, c); M.tube(0, 19.5, 82, 5.0, 5.0, 6.6, 32, Array.from({ length: 32 }, (_, k) => k % 4 ? c : shadeInk(c, .95)), PRECAST, { top: false }); for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * 6.2832, x = Math.sin(a), q = Math.cos(a); if (i % 2) M.tube(x * 5.05, 19.5, 82 + q * 5.05, .30, .27, 6.4, 8, c, PRECAST, { top: false }); else M.tube(x * 4.72, 21, 82 + q * 4.72, .55, .55, 3.6, 8, [.05, .06, .07], PRECAST, { photo: .1 }); }
  M.tube(0, 26.1, 82, 5.55, 5.7, .55, 32, c); M.tube(0, 26.65, 82, 5.7, 5.2, .35, 32, c); M.tube(0, 32.0, 82, .95, .85, 1.3, 12, c); M.tube(0, 33.3, 82, 1.15, .05, 1.1, 12, [.16, .30, .25], PRECAST, { photo: .5 }); M.tube(0, 34.3, 82, .06, .03, 1.4, 6, [.65, .50, .18], PRECAST, { photo: .1 });
}

/* ---------- raising the city ----------
   houses: what the layout asked for, { x, z, w, d, h, k, tint, tiers, shops, kit }. Neighbours in one block share a mesh that is always there.
   Close to the camera a building also gets its sills, cornices, balconies and finished shop fronts, made when you first come near. */
function raiseHouses(root, houses) {
  const art = cityPictures(), signs = paintSigns(), rows = []; // rows: every wall with windows
  const flags = new Uint8Array(256), near = CITY_ART.near = new THREE.DataTexture(flags, 256, 1, THREE.RedFormat); near.needsUpdate = true;
  const rail = railMaterial(), depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  variant(depth, 'facadeDepth', sh => { sh.uniforms.uNear = { value: near }; sh.vertexShader = 'uniform sampler2D uNear; attribute float aHouse;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n if (aHouse > .5 && texelFetch(uNear, ivec2(int(aHouse), 0), 0).r > .5) gl_Position = vec4(2.,2.,2.,1.);'); });
  const under = (x, z, not) => houses.find(o => o !== not && Math.abs(x - o.x) < o.w / 2 && Math.abs(z - o.z) < o.d / 2), groups = new Map(), at = (F, u, d) => [F.o[0] + F.n[1] * u + F.n[0] * d, F.o[1] - F.n[0] * u + F.n[1] * d];
  houses.forEach((h, id) => {
    const q = mulberry32(id * 131 + 17), f = FAMILY[h.k], choice = WALL_INK[h.k][h.red ? 0 : (q() * WALL_INK[h.k].length) | 0], wall = choice.map((v, i) => v * h.tint[i]), t = f.trimIs.slice(1);
    h.id = id + 1; h.S = { seed: q(), wall, layer: f.wall, stone: h.k === 'deco' || h.k === 'grid' ? shadeInk(wall, .96) : h.k === 'brick' || h.k === 'terra' || h.k === 'stone' ? t.map(v => v * h.tint[0]) : shadeInk(wall, .9) };
    h.walls = wallsOf(h.x, h.z, h.w, h.d); h.party = h.walls.map(F => { const p = at(F, F.len / 2, 1.4), o = under(...p, h); return !!o; });
    const key = h.far ? 'far' + Math.round(Math.atan2(h.x, h.z + 160) * 1.3) : Math.round(h.x / 60) + ',' + Math.round((h.z + 44) / 88), M = groups.get(key) || groups.set(key, new Mason()).get(key), S = h.S;
    h.sides = [];
    h.tiers.forEach((e, n) => {
      const last = n === h.tiers.length - 1, top = e.y1, civic = h.civic && !n;
      wallsOf(e.x, e.z, e.w, e.d).forEach((F, i) => {
        const party = h.party[i] && e.w === h.w, [bay, floors] = bays(f, F.len, e.y1 - e.y0), cw = F.len / bay, ch = (e.y1 - e.y0) / floors, H = e.y1 - e.y0, seed = (S.seed * 7 + i * .137 + n * .31) % 1;
        if (party) M.sheet(F, 0, F.len, e.y0, e.y1, 0, shadeInk(wall, .82), [-(f.wall === ASHLAR ? STUCCO : f.wall) - 1, 1, 0, 0]);
        else { M.sheet(F, 0, F.len, e.y0, e.y1, 0, wall, [FAMILIES.indexOf(h.k), cw, ch, rows.length + Math.floor(seed * 256) / 256], [[0, 0], [F.len, 0], [0, H], [F.len, H]]); h.sides.push({ F, i, top, f, y0: e.y0, y1: e.y1, bays: bay, floors, cw, ch, last }); rows.push(F); }
        if (!civic && (last || n >= 0) && !(h.far && !last)) crown(M, h, F, i, top, last, S);
        if (!n || (h.civic && n === 1)) { const [px, pz] = at(F, F.len + 1.2, -2), o = !party && under(px, pz, h); if (o) { const y = Math.min(e.y1, o.h); M.sheet(F, F.len, F.len + .62, h.tiers[0].y0 > 1 ? .14 : e.y0, y, -.28, shadeInk(wall, .6), [-STUCCO - 1, 1, 0, 0]); M.box(F, F.len + .24, F.len + .36, .14, y - .3, -.28, -.14, [.10, .10, .105], PRECAST, { photo: .2, skip: 'ktb' }); } } // the slit between two houses, with its rain pipe
      });
      const x0 = e.x - e.w / 2, x1 = e.x + e.w / 2, z0 = e.z - e.d / 2, z1 = e.z + e.d / 2; if (!civic) M.quad([x0, top, z1], [x1, top, z1], [x0, top, z0], [x1, top, z0], [0, 1, 0], S.seed > .42 ? [1, 1, 1] : [1.05, 1.04, 1.02], [-(S.seed > .42 ? GRAVEL : FELT) - 1, 1, 0, 0]);
    });
    if (h.kit) roofPlant(M, h, h.kit, S, false);
    if (h.shops) {
      h.walls.forEach((F, i) => { if (!h.party[i]) { M.box(F, i < 2 ? -.25 : 0, i < 2 ? F.len + .25 : F.len, 4.68, 4.86, 0, .16, S.stone); M.box(F, i < 2 ? -.25 : 0, i < 2 ? F.len + .25 : F.len, 4.86, 5.02, 0, .26, S.stone); } }); // the ledge over the shops
      const row = []; h.shops = h.shops.filter(s => !h.party[s.face]); for (const s of h.shops) { while (row.slice(-4).includes(s.trade)) s.trade = (s.trade + 5) % 12; row.push(s.trade); } // no two of a kind side by side
      h.shops = h.shops.map(s => ({ ...s, F: h.walls[s.face], look: shopLook(s.trade, s.awning, (id * 7919 + s.face * 613 + s.i * 97) | 0) })); M.house = h.id < 256 ? h.id : 0; for (const s of h.shops) shopFront(M, s.F, s.u0, s.u1, s.look, S, false); M.house = 0;
    }
    if (h.civic) cityHall(M, S);
  });
  const reachUp = new Uint16Array(16 * rows.length), shades = new THREE.DataTexture(reachUp, 16, rows.length, THREE.RedFormat, THREE.HalfFloatType); shades.minFilter = shades.magFilter = THREE.LinearFilter;
  const mat = facadeMaterial(art, signs, shades);
  const hang = (M, m, cast, house) => { const o = new THREE.Mesh(M.geometry(house), m); o.position.set(...M.mid); o.updateMatrix(); o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; root.add(o);
    o.onBeforeShadow = (r, m, c, l, g) => { o.userData.shown = g.drawRange.count; g.drawRange.count = g.userData.bold; }; o.onAfterShadow = (r, m, c, l, g) => { g.drawRange.count = o.userData.shown; }; return o; };
  for (const [key, M] of groups) { const m = hang(M, mat, !key.startsWith('far'), true); m.customDepthMaterial = depth; }
  function* dress(h) { // pauses between walls and shops, so it can be spread over frames
    const M = new Mason(), rails = new Mason(), S = h.S;
    for (const w of h.sides) { DRESS[h.k](M, w, S, rails); if (!(h.civic && w.y0 < 1)) M.detail(() => crownNear(M, h, w.F, w.top, S)); yield; }
    if ((h.k === 'terra' || h.k === 'brick') && !h.red && S.seed < .6) { const w = h.sides.find(s => s.floors > 2 && s.bays > 5 && s.y0 === 5); if (w) fireEscape(M, rails, w); }
    yield;
    if (h.shops) for (const [i, s] of h.shops.entries()) { shopFront(M, s.F, s.u0, s.u1, s.look, S, true); if (i % 3 === 2) yield; } if (h.kit) M.detail(() => roofPlant(M, h, h.kit, S, true));
    h.near = [hang(M, mat, true)]; if (!rails.empty) h.near.push(hang(rails, rail, false));
  }
  /* The sun stands still between two hours of the day, so the shadow line on every wall is worked out once: from sixteen points along it
     look toward the sun and keep the highest roof that gets in the way. */
  const cast = CASTERS.city.map(c => [c.x - c.hw, c.x + c.hw, c.z - c.hd, c.z + c.hd, c.h]);
  const shadeWalls = () => {
    const flat = Math.hypot(SUN_DIR.x, SUN_DIR.z), sx = SUN_DIR.x / flat, sz = SUN_DIR.z / flat, climb = SUN_DIR.y / flat, half = THREE.DataUtils.toHalfFloat; reachUp.fill(half(-3));
    rows.forEach((F, r) => { if (F.n[0] * sx + F.n[1] * sz <= .01) return; const mid = [F.o[0] + F.n[1] * F.len / 2, F.o[1] - F.n[0] * F.len / 2], list = cast.filter(c => { const x = (c[0] + c[1]) / 2 - mid[0], z = (c[2] + c[3]) / 2 - mid[1], ahead = x * sx + z * sz; return ahead > 0 && ahead < 220 && Math.abs(x * sz - z * sx) < 60; });
      for (let i = 0; i < 16; i++) { const u = Math.min(i * 5, F.len), x = F.o[0] + F.n[1] * u + F.n[0] * .4, z = F.o[1] - F.n[0] * u + F.n[1] * .4; let top = -3; for (const [x0, x1, z0, z1, h] of list) { const a = (x0 - x) / sx, b = (x1 - x) / sx, c = (z0 - z) / sz, d = (z1 - z) / sz, near = Math.max(Math.min(a, b), Math.min(c, d), 0), far = Math.min(Math.max(a, b), Math.max(c, d)); if (near < far) top = Math.max(top, h - near * climb); } reachUp[r * 16 + i] = half(top); } });
    shades.needsUpdate = true;
  };
  const close = houses.filter(h => !h.far && h.id < 256), queue = []; let turn = 0, job = null;
  const work = until => { while (job || queue.length) { job ||= dress(queue.shift()); if (job.next().done) job = null; if (performance.now() > until) return; } };
  const look = at => {
    CITY_ART.fine.value = renderTier === 'low' ? 0 : renderTier === 'medium' ? 1 : 2; const reach = (renderTier === 'high' ? 110 : renderTier === 'medium' ? 80 : 40) * Math.max(1, 40 / cam.fov); let changed = false;
    for (const h of close) {
      const far = Math.hypot(Math.max(Math.abs(at.x - h.x) - h.w / 2, 0), Math.max(at.y - h.h, 0), Math.max(Math.abs(at.z - h.z) - h.d / 2, 0)), want = far < reach * (h.shown ? 1.06 : 1);
      if (want && !h.near && !h.due) { h.due = true; queue.push(h); } if (h.near && far > reach * 2.5 + 60) { for (const m of h.near) { m.removeFromParent(); m.geometry.dispose(); } h.near = null; h.due = false; }
      const now = want && !!h.near; if (h.near) h.near[0].geometry.drawRange.count = far < reach * .5 ? Infinity : h.near[0].geometry.userData.bold;
      if (now !== !!h.shown) { h.shown = now; for (const m of h.near || []) m.visible = now; flags[h.id] = now ? 255 : 0; changed = true; }
    }
    if (changed) { near.needsUpdate = true; renderer.shadowMap.needsUpdate = true; }
  };
  look(new V3(0, 3, 0)); work(Infinity); look(new V3(0, 3, 0)); // everything around the square is ready before you see it
  return { shadeWalls, update: () => { if (++turn % 8 === 0) look(cam.position); work(performance.now() + 2); } };
}
/* ---------- shops: twelve trades behind real shop windows ----------
   Each front is chosen from its own seed: painted timber, stone with cut letters, slim steel, or plain wall with a door.
   Interiors and window displays are pictures from our own small path tracer; the wall shader folds them back into depth. */
const TRADES = ['cafe', 'books', 'bakery', 'florist', 'noodles', 'tailor', 'hotel', 'pharmacy', 'wine', 'grocer', 'bicycles', 'gallery']; // same order as the cells of city-shops.webp
const SIGN = { cells: [], icons: [], map: null };
function paintSigns() { // letters only, clear around them: the board behind is geometry in its own colour
  const serif = 'Georgia, "Times New Roman", serif', old = '"Palatino Linotype", Palatino, Georgia, serif', plain = 'Manrope, "Segoe UI", sans-serif', round = '"Trebuchet MS", "Century Gothic", sans-serif', stamp = 'Rockwell, "Courier New", serif';
  const list = [['Coffee & Cake', `italic 700 60px ${serif}`, '#f3e6c8', 1], ['SECOND-HAND BOOKS', `600 46px ${old}`, '#d9b968', 5], ['Bakery', `italic 700 68px ${old}`, '#f6ead2', 1], ['FLOWERS', `400 54px ${old}`, '#f2efe4', 12], ['NOODLES', `800 58px ${plain}`, '#ffe9c4', 8], ['TAILOR', `400 58px ${old}`, '#d9c08a', 16],
    ['HOTEL', `600 62px ${old}`, '#f0dba8', 22], ['PHARMACY', `800 54px ${plain}`, '#f4fbf6', 6], ['Wine Merchant', `italic 700 58px ${old}`, '#e2c581', 1], ['Greengrocer', `700 58px ${round}`, '#f6f2e0', 1], ['BICYCLES', `800 54px ${plain}`, '#f4f1e8', 7], ['GALLERY', `400 52px ${plain}`, '#191a1b', 20],
    ['ESPRESSO', `800 54px ${plain}`, '#f6efe2', 10], ['BREAD & PASTRY', `600 50px ${stamp}`, '#3b2413', 3], ['Dresses & Coats', `400 56px ${old}`, '#efe7d8', 2], ['Chemist', `700 62px ${round}`, '#f4fbf6', 1], ['FRUIT & VEG', `800 56px ${round}`, '#fdf3cf', 4], ['CYCLE REPAIRS', `600 48px ${stamp}`, '#f0e8d6', 3]];
  SIGN.map = canvasTex(2048, 1024, (g, W, H) => {
    g.clearRect(0, 0, W, H); g.textAlign = 'left'; g.textBaseline = 'middle';
    list.forEach(([text, font, ink, gap], i) => { const x = i % 2 * 1024, y = (i / 2 | 0) * 96; g.font = font; if ('letterSpacing' in g) g.letterSpacing = gap + 'px'; g.fillStyle = ink; const w = Math.min(1000, g.measureText(text).width); g.fillText(text, x + 12, y + 50, 1000); SIGN.cells[i] = { u0: x / W, u1: (x + w + 24) / W, v0: 1 - (y + 82) / H, v1: 1 - (y + 16) / H, wide: (w + 24) / 66 }; });
    const draw = [ // small pictures for the hanging signs
      () => { g.fillRect(-24, -10, 38, 34); g.beginPath(); g.arc(16, 4, 11, -1.4, 1.4); g.stroke(); for (const x of [-14, 0]) { g.beginPath(); g.moveTo(x, -18); g.quadraticCurveTo(x + 8, -26, x, -36); g.stroke(); } }, () => { g.fillRect(-32, -20, 29, 40); g.fillRect(3, -20, 29, 40); }, () => { g.beginPath(); g.ellipse(0, 2, 36, 18, -.5, 0, 7); g.fill(); }, () => { for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(Math.cos(i * 1.047) * 18, Math.sin(i * 1.047) * 18 - 4, 11, 0, 7); g.fill(); } },
      () => { g.beginPath(); g.arc(0, -2, 30, 0, Math.PI); g.fill(); for (const x of [-6, 6]) { g.beginPath(); g.moveTo(x, -6); g.lineTo(x + 26, -40); g.stroke(); } }, () => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-16 * s, -36); g.lineTo(12 * s, 14); g.stroke(); g.beginPath(); g.arc(18 * s, 25, 10, 0, 7); g.stroke(); } }, () => { g.beginPath(); g.arc(-20, 0, 13, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-6, 0); g.lineTo(34, 0); g.lineTo(34, 14); g.moveTo(22, 0); g.lineTo(22, 12); g.stroke(); }, () => { g.fillRect(-11, -34, 22, 68); g.fillRect(-34, -11, 68, 22); },
      () => { for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - r; i++) { g.beginPath(); g.arc((i - (3 - r) / 2) * 17, r * 15 - 14, 8, 0, 7); g.fill(); } }, () => { g.beginPath(); g.arc(-9, 6, 21, 0, 7); g.arc(9, 6, 21, 0, 7); g.fill(); g.beginPath(); g.moveTo(0, -12); g.lineTo(6, -34); g.stroke(); }, () => { for (const r of [32, 7]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(i * 1.047) * 32, Math.sin(i * 1.047) * 32); g.stroke(); } }, () => { g.strokeRect(-32, -26, 64, 52); g.beginPath(); g.moveTo(-24, 18); g.lineTo(-4, -8); g.lineTo(8, 8); g.lineTo(16, 0); g.lineTo(26, 18); g.fill(); }];
    draw.forEach((d, i) => { const x = i * 128; g.save(); g.translate(x + 64, 940); g.fillStyle = g.strokeStyle = i === 7 ? '#7dffb4' : '#efe0ba'; g.lineWidth = 6; g.lineCap = 'round'; d(); g.restore(); SIGN.icons[i] = { u0: x / W, u1: (x + 128) / W, v0: 1 - 1004 / H, v1: 1 - 876 / H }; });
  }, { aniso: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  return SIGN.map;
}
const SHOP_PAINT = ['#243b34', '#2b3440', '#1d1e20', '#4a2326', '#d9d1bf', '#6b716e', '#5b4433', '#3a5150', '#b5a888', '#7e827f', '#7d3f2f', '#424a3b'], SHOP_CLOTH = [['#8f2b27', '#e9e1d0'], ['#23473c', '#23473c'], ['#e8dfca', '#e8dfca'], ['#24364f', '#e6e0d2'], ['#1f2022', '#1f2022'], ['#b9502d', '#ecdcc0'], ['#4c5f45', '#e4dfcd'], ['#6d1f24', '#6d1f24']];
const ALTERNATE = { 0: 12, 2: 13, 5: 14, 7: 15, 9: 16, 10: 17 };
function shopLook(trade, awning, seed) {
  const q = mulberry32(seed), pick = a => a[(q() * a.length) | 0], r = (a, b) => a + q() * (b - a), style = q() < .13 ? 'wall' : pick(['timber', 'timber', 'stone', 'steel']), foot = style === 'steel' ? r(.08, .25) : r(.42, .78), under = r(3.25, 3.55);
  const paint = trade === 7 ? pick(['#3a5a4c', '#dfe3e1']) : trade === 6 ? pick(['#1d1e20', '#4a2326', '#2b3440']) : trade === 11 ? pick(['#ded9ce', '#e3dac6']) : pick(SHOP_PAINT), pale = new THREE.Color(paint).getHSL({}).l > .5;
  return { trade, style, foot: .14 + foot, under, head: under + r(.52, .80), paint: inkOf(paint), pale, recess: style === 'stone' ? .34 : style === 'steel' ? .12 : .20, door: r(.24, .76), doorWide: trade === 6 ? 1.9 : r(1.0, 1.25), doorDeep: r(.75, 1.15), bar: q() < .55 ? r(2.55, 2.75) : 0, panes: pick([1.1, 1.5, 2.2]), pier: r(.24, .40), sign: q() < .3 ? ALTERNATE[trade] ?? trade : trade, letters: r(.42, .60), at: pick([.5, .5, .5, .2]), lit: q() < .5 ? r(.5, 1.3) : 0, blade: q() < .34, awning: awning ? { reach: r(.85, 1.65), drop: r(.45, .75), cloth: pick(SHOP_CLOTH), stripe: r(.24, .42), skirt: r(.14, .28) } : null, tiles: pick([[.18, .30, .26], [.10, .10, .11], [.42, .40, .36], [.16, .20, .32]]), seed: q(), gate: q() < .5, lamps: q() < .4 };
}
/* One shop between u0 and u1 of a wall. near: every bar and handle; otherwise the same front in a dozen flat pieces. */
function shopFront(M, F, u0, u1, L, S, near) {
  const y0 = .14, y1 = 4.68, W = u1 - u0, wall = [S.wall, S.layer], glass = [100 + L.trade, W, 3.3, Math.floor(L.seed * 256) / 256], pane = (a, b, lo, hi, d) => M.sheet(F, a, b, lo, hi, d, [0, 0, 0], glass, [[a - u0, lo - y0], [b - u0, lo - y0], [a - u0, hi - y0], [b - u0, hi - y0]]);
  if (L.style === 'wall') { // plain masonry with a side door or a barred window
    M.sheet(F, u0, u1, y0, y1, 0, wall[0], [-wall[1] - 1, 1, 0, 0]); if (!near) { M.sheet(F, u0 + W * L.door - .55, u0 + W * L.door + .55, y0, 2.5, .01, [.07, .075, .075], [-PRECAST - 1, .3, 0, 0]); return; }
    M.box(F, u0, u1, y0, .75, 0, .06, S.stone, PRECAST); const a = u0 + W * L.door; for (const s of [a - .75, a + .57]) M.box(F, s, s + .18, y0, 2.62, 0, .07, S.stone); M.box(F, a - .85, a + .85, 2.62, 2.90, 0, .12, S.stone); M.box(F, a - .57, a + .57, y0, 2.62, 0, .015, L.gate ? [.045, .05, .05] : L.paint, PRECAST, { photo: .3 }); for (const [p, r] of [[-.42, -.05], [.05, .42]]) for (const [lo, hi] of [[.4, 1.15], [1.3, 2.35]]) M.box(F, a + p, a + r, lo, hi, .015, .04, L.gate ? [.055, .06, .06] : L.paint, PRECAST, { photo: .3 });
    M.tube(F.o[0] + F.n[1] * (a + 1.05) + F.n[0] * .16, 2.35, F.o[1] - F.n[0] * (a + 1.05) + F.n[1] * .16, .07, .10, .22, 8, [.05, .05, .05], PRECAST, { photo: .2 }); return;
  }
  const stone = L.style === 'stone', steel = L.style === 'steel', side = stone ? S.stone : steel ? [.05, .052, .055] : L.paint, sideAs = stone ? 1 : steel ? .25 : .30, pier = steel ? .14 : L.pier, a = u0 + pier / 2, b = u1 - pier / 2, out = steel ? .04 : .09, back = -L.recess, o = { photo: sideAs };
  const signInk = stone ? S.stone : L.style === 'steel' && L.pale ? [.62, .61, .58] : L.paint, cell = SIGN.cells[L.sign];
  const board = (d, inset) => { // the name, on the band above the window
    const lo = L.under + inset, hi = L.head - inset, tall = Math.min(hi - lo, L.letters), wide = Math.min(b - a - .3, tall * cell.wide), mid = lerp(a + .15 + wide / 2, b - .15 - wide / 2, L.at), y = (lo + hi) / 2, w = [200, sideAs, L.lit, 0], ink = signInk;
    M.sheet(F, mid - wide / 2, mid + wide / 2, y - tall / 2, y + tall / 2, d + .004, ink, w, [[cell.u0, cell.v0], [cell.u1, cell.v0], [cell.u0, cell.v1], [cell.u1, cell.v1]]);
  };
  const awn = (n, under) => { const A = L.awning; if (!A) return; const cl = A.cloth.map(c => inkOf(c)), top = L.under + .06, lo = top - A.drop, w = [-STUCCO - 1, .35, .03, 0], x0 = a + .05, x1 = b - .05, k = A.cloth[0] === A.cloth[1] || !n ? 1 : Math.round((x1 - x0) / A.stripe), l = Math.hypot(A.reach, A.drop), [nx, nz] = F.n, at = (u, y, d) => [F.o[0] + nz * u + nx * d, y, F.o[1] - nx * u + nz * d];
    for (let i = 0; i < k; i++) { const p = lerp(x0, x1, i / k), r = lerp(x0, x1, (i + 1) / k), c = k === 1 ? cl[0].map((v, j) => (v + cl[1][j]) / 2) : cl[i % 2]; M.quad(at(p, lo, A.reach), at(r, lo, A.reach), at(p, top, .1), at(r, top, .1), [nx * A.drop / l, A.reach / l, nz * A.drop / l], c, w); M.quad(at(r, lo, A.reach), at(p, lo, A.reach), at(r, top, .1), at(p, top, .1), [-nx * A.drop / l, -A.reach / l, -nz * A.drop / l], c.map(v => v * .7), w); M.sheet(F, p, r, lo - A.skirt, lo, A.reach, c, w); }
    M.quad(at(x1, lo - A.skirt, A.reach - .01), at(x0, lo - A.skirt, A.reach - .01), at(x1, lo, A.reach - .01), at(x0, lo, A.reach - .01), [-nx, 0, -nz], shadeInk(cl[0], .7), w);
    if (n) for (const u of [x0, x1]) { const s = u === x0 ? -1 : 1; M.quad(...(s < 0 ? [at(u, lo, .1), at(u, lo, A.reach), at(u, top, .1), at(u, lo, A.reach)] : [at(u, lo, A.reach), at(u, lo, .1), at(u, lo, A.reach), at(u, top, .1)]), [nz * s, 0, -nx * s], cl[0], w); M.box(F, u - .015, u + .015, lo - .02, lo + .01, .1, A.reach, [.35, .35, .35], PRECAST, { photo: .2, skip: '' }); } };
  if (!near) { M.box(F, u0, a + pier / 2, y0, L.head, 0, out, side, PRECAST, { ...o, skip: 'ktb' }); M.box(F, b - pier / 2, u1, y0, L.head, 0, out, side, PRECAST, { ...o, skip: 'ktb' }); M.box(F, a, b, y0, L.foot, 0, .02, stone ? S.stone : shadeInk(side, .8), PRECAST, { ...o, skip: 'klrb' }); pane(a, b, L.foot, L.under, .005); M.box(F, u0, u1, L.under, L.head, 0, .12, signInk, PRECAST, { ...o, skip: 'k' }); board(.12, .08); M.sheet(F, u0, u1, L.head, y1, 0, wall[0], [-wall[1] - 1, 1, 0, 0]); awn(0); return; }
  /* near: piers with a foot and a head, a stall board, recessed glass in frames, a door set back in a lobby */
  for (const [p, r] of [[u0, a + pier / 2], [b - pier / 2, u1]]) { M.box(F, p, r, y0, L.head - .02, back - .1, out, side, PRECAST, { ...o, skip: 'ktb' }); M.detail(() => { M.box(F, p - .02, r + .02, y0, y0 + .32, out, out + .035, side, PRECAST, o); if (!steel) { M.box(F, p - .02, r + .02, L.under - .16, L.under - .04, out, out + .04, side, PRECAST, o); if (!stone) M.box(F, p + .06, r - .06, y0 + .45, L.under - .28, out, out + .018, shadeInk(side, 1.12), PRECAST, o); } }); }
  const x0 = a + pier / 2, x1 = b - pier / 2, room = x1 - x0, mid = clamp(x0 + room * L.door, x0 + L.doorWide / 2 + .12, x1 - L.doorWide / 2 - .12), d0 = mid - L.doorWide / 2, d1 = mid + L.doorWide / 2, frame = steel ? [.045, .047, .05] : stone ? [.09, .075, .055] : shadeInk(L.paint, .92), f = .055, fo = { photo: .2 }, deep = back - L.doorDeep;
  M.box(F, u0, u1, L.under, L.head, 0, .13, signInk, PRECAST, { ...o, skip: 'k' }); M.detail(() => M.box(F, u0, u1, L.under, L.under + .05, .13, .16, signInk, PRECAST, o)); M.box(F, u0, u1, L.head - .05, L.head + .06, 0, steel ? .15 : .26, side, PRECAST, o); if (!steel) M.detail(() => M.box(F, u0, u1, L.head - .11, L.head - .05, 0, .19, side, PRECAST, o)); board(.13, .09);
  M.sheet(F, u0, u1, L.head + .06, y1, 0, wall[0], [-wall[1] - 1, 1, 0, 0]); M.box(F, x0, x1, L.under - .01, L.under, deep, 0, [.30, .29, .27], PRECAST, { skip: 'klrft', photo: .3 }); // soffit
  for (const [p, r] of [[x0, d0], [d1, x1]]) { if (r - p < .1) continue;
    const tile = stone ? S.stone : steel ? frame : q0(L) ? L.tiles : side; M.box(F, p, r, y0, L.foot - .06, back - .02, back + .09, tile, PRECAST, { ...o, skip: 'ktb', foot: .7 }); if (!steel && L.foot > .6) for (let k = 0, n = Math.max(1, Math.round((r - p) / .8)); k < n; k++) M.detail(() => { const s = (r - p) / n; M.box(F, p + k * s + .09, p + (k + 1) * s - .09, y0 + .14, L.foot - .16, back + .09, back + .11, shadeInk(tile, 1.1), PRECAST, o); });
    M.box(F, p, r, L.foot - .06, L.foot, back - .02, back + .17, stone ? S.stone : frame, PRECAST, { ...o, skip: 'k' }); pane(p, r, L.foot, L.under, back); M.detail(() => { M.box(F, p, r, L.under - f, L.under, back, back + .06, frame, PRECAST, fo); if (L.bar) M.box(F, p, r, L.bar, L.bar + .05, back, back + .055, frame, PRECAST, fo); M.box(F, p, p + f, L.foot, L.under, back, back + .06, frame, PRECAST, fo); M.box(F, r - f, r, L.foot, L.under, back, back + .06, frame, PRECAST, fo);
    for (let k = 1, n = Math.max(1, Math.round((r - p) / L.panes)); k < n; k++) { const u = p + (r - p) * k / n; M.box(F, u - .022, u + .022, L.foot, L.under - f, back, back + .055, frame, PRECAST, fo); } }); }
  const door = L.trade === 6 ? 2 : 1, dw = L.doorWide / door, [nx, nz] = F.n, at = (u, y, d) => [F.o[0] + nz * u + nx * d, y, F.o[1] - nx * u + nz * d], low = shadeInk(frame, .9);
  M.quad(at(d0, y0 + .012, back), at(d1, y0 + .012, back), at(d0, y0 + .012, deep), at(d1, y0 + .012, deep), [0, 1, 0], [.62, .60, .56], [-PRECAST - 1, 1, 0, 0]);
  for (const [u, s] of [[d0, 1], [d1, -1]]) { const A = at(u, L.foot, s > 0 ? back : deep), B = at(u, L.foot, s > 0 ? deep : back), up = v => [v[0], L.under, v[2]], n = [nz * s, 0, -nx * s], c = W * .5; M.quad(A, B, up(A), up(B), n, [0, 0, 0], glass, [[c, L.foot - y0], [c + L.doorDeep, L.foot - y0], [c, L.under - y0], [c + L.doorDeep, L.under - y0]]); const lo = v => [v[0], y0, v[2]]; M.quad(lo(A), lo(B), A, B, n, low, [-PRECAST - 1, .3, 0, 0]); } // the sides of the lobby
  M.box(F, d0, d1, L.under - .5, L.under, deep, deep + .06, frame, PRECAST, fo); pane(d0, d1, y0 + .02, L.under - .5, deep + .01); M.detail(() => { for (let k = 0; k < door; k++) { const p = d0 + k * dw, r = p + dw; for (const s of [p, r - .10]) M.box(F, s, s + .10, y0, L.under - .5, deep, deep + .055, frame, PRECAST, fo); M.box(F, p, r, y0, y0 + (steel ? .12 : .75), deep, deep + .05, frame, PRECAST, fo); M.box(F, p, r, 2.32, 2.40, deep, deep + .055, frame, PRECAST, fo); const g = k ? p + .14 : r - .17; M.box(F, g, g + .03, 1.0, 1.55, deep + .09, deep + .12, [.52, .40, .18], PRECAST, { skip: '', photo: .1 }); } });
  awn(1); if (L.lamps && !L.awning && !steel) for (let k = 0, n = 3; k < n; k++) { const u = lerp(x0, x1, (k + .5) / n); M.box(F, u - .012, u + .012, L.head + .16, L.head + .19, 0, .42, [.04, .04, .042], PRECAST, { skip: '', photo: .1 }); const P = at(u, L.head + .02, .42); M.tube(P[0], P[1], P[2], .11, .04, .15, 8, [.04, .04, .042], PRECAST, { photo: .1 }); }
  if (L.blade) { const c = SIGN.icons[L.trade], y = L.head + .30, s = .30, u = u0 + pier * .5, B = at(u, y, .92 + s); M.box(F, u - .015, u + .015, y + .66, y + .69, 0, 1.0, [.035, .035, .037], PRECAST, { skip: '', photo: .1 }); M.box(F, u - .03, u + .03, y, y + .62, .34, .96, L.trade === 7 ? [.03, .16, .09] : [.045, .055, .05], PRECAST, { skip: '', photo: .2 });
    for (const k of [-1, 1]) { const p = at(u + k * .036, y, k > 0 ? .96 : .34), r = at(u + k * .036, y, k > 0 ? .34 : .96), up = v => [v[0], y + .62, v[2]]; M.quad(p, r, up(p), up(r), [nz * k, 0, -nx * k], L.trade === 7 ? [.03, .16, .09] : [.045, .055, .05], [200, .2, L.trade === 7 ? 1.6 : .5, 0], [[c.u0, c.v0], [c.u1, c.v0], [c.u0, c.v1], [c.u1, c.v1]]); } }
}
const q0 = L => L.seed > .5;
/* =====================================================================
   DOWNTOWN — a closed-off square at the foot of an avenue: towers, shops, traffic
   that obeys the signals, and people going about their day. Built on first visit.
   Blocks sit on a grid: avenues run north-south, streets run east-west.
   ===================================================================== */
const CITY = { ave: 11, side: 6.5, walk: 5, xs: [-92, 0, 92], zs: [-44, -132, -220, -308], end: -560, people: [], cars: [], update: null, over: 0 };
WORLD.height = (x, z) => { // flat streets with raised pavements
  const square = Math.abs(x) < 40 && z > -34 && z < 40; if (square) return .14;
  for (const s of CITY.zs) if (Math.abs(z - s) < CITY.side) return 0;
  for (const a of CITY.xs) if (Math.abs(x - a) < CITY.ave && (a !== 0 || z < CITY.zs[0])) return 0;
  return Math.abs(z - 52) < CITY.side ? 0 : .14;
};
function buildCity() {
  let R = mulberry32(5150); // restarted before each layout step, like rnd in the valley
  const root = new THREE.Group(), pick = a => a[(R() * a.length) | 0], boxes = [], add = o => { root.add(o); return o; };
  const bx = (x, y, z, w, h, d, c) => boxes.push([x, y, z, w, h, d, c]);
  const flat = (tex, o = {}) => new THREE.MeshLambertMaterial({ map: tex, ...o });
  /* ----- buildings: the layout below only writes down what stands where, raiseHouses (facades.js) builds it -----
     Every R() call stays, also where its result is no longer used: the generator places the next building. */
  const keys = Object.keys(FAMILY), glassy = { curtain: 1, dark: 1 }, houses = []; let house = null;
  const walls = (k, x, z, w, d, y0, y1) => { R(); house.tiers.push({ x, z, w, d, y0, y1 }); };
  const shops = (x, z, w, d) => { house.shops = []; [w, w, d, d].forEach((len, face) => { const k = Math.max(1, Math.round(len / 6.6)); for (let i = 0; i < k; i++) house.shops.push({ face, i, u0: i / k * len, u1: (i + 1) / k * len, trade: (R() * 12) | 0, awning: R() < .42 }); }); };
  const roofKit = (x, z, w, d, y) => { const units = []; for (let i = 0; i < 3 + R() * 4; i++) { const ax = x + (R() - .5) * w * .7, az = z + (R() - .5) * d * .7, s = 1 + R() * 1.4; units.push([ax, az, s]); } house.kit = { x, z, w, d, y, units }; };
  const cylinders = [], cones = [], beacons = [], cyl = (x, y, z, r, h, c) => cylinders.push([x, y, z, r, h, c]); let park = null;
  const tower = (x, z, w, d, h, k, o = {}) => {
    const v = .86 + R() * .24, warm = (R() - .5) * .08; houses.push(house = { x, z, w, d, h, k, tint: glassy[k] ? [v, v, v] : [v + warm, v, v - warm], tiers: [], red: o.red, civic: o.civic });
    if (o.civic) walls(k, x, z, w, d, .14, 5); else shops(x, z, w, d); let y = 5, cw = w, cd = d; const tiers = o.tiers || (h > 58 ? 3 : h > 36 && R() < .6 ? 2 : 1);
    for (let i = 0; i < tiers; i++) { const top = i === tiers - 1 ? h : 5 + (h - 5) * [.46, .78][i]; walls(k, x, z, cw, cd, y, top); addBox(x, (top + (i ? y : 0)) / 2, z, cw / 2, (top - (i ? y : 0)) / 2, cd / 2, o.name || 'a building', i === tiers - 1); CASTERS.city.push({ x, z, hw: cw / 2, hd: cd / 2, h: top, foot: !i }); if (i < tiers - 1) { y = top; cw *= .76; cd *= .76; } }
    roofKit(x, z, cw, cd, h); if (h > 70) { cyl(x, h + 7, z, .22, 14, 0xaab2b8); addCyl(x, z, .4, h, h + 14, 'a rooftop mast'); beacons.push([x, h + 14.2, z]); } else if (h < 34 && R() < .5) house.kit.tank = [x - cw * .22, z + cd * .18];
  };
  R = mulberry32(-842225731);
  /* ----- lay out the blocks ----- */
  const blockX = [[-172, -103], [-81, -11], [11, 81], [103, 172]], blockZ = [[-125.5, -50.5], [-213.5, -138.5], [-301.5, -226.5], [-392, -314.5]];
  blockX.forEach(([a0, a1], bi) => blockZ.forEach(([c0, c1], bj) => {
    const X0 = a0 + CITY.walk, X1 = a1 - CITY.walk, Z0 = c0 + CITY.walk, Z1 = c1 - CITY.walk, cols = 2, rows = 3, inner = bi === 1 || bi === 2;
    if (bi === 2 && bj === 1) { park = [X0, X1, Z0, Z1]; return; } // one block is a park
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const w = (X1 - X0) / cols - .6, d = (Z1 - Z0) / rows - .6, x = X0 + (i + .5) * (X1 - X0) / cols, z = Z0 + (j + .5) * (Z1 - Z0) / rows, near = inner ? 1 : .8; const h = Math.round((R() < .3 ? 44 + R() * 52 : 17 + R() * 25) * near * (bj === 0 && inner ? .82 : 1)), k = h > 46 ? pick(['curtain', 'dark', 'deco', 'grid']) : pick(keys); tower(x, z, w, d, h, k); }
  }));
  // The square is framed on three sides; the avenue opens to the north.
  for (const s of [-1, 1]) { tower(s * 60, -14, 28, 30, 27, s < 0 ? 'stone' : 'brick', { red: s > 0 }); tower(s * 60, 19, 28, 30, 21, s < 0 ? 'terra' : 'stone'); }
  tower(-62, 78, 46, 26, 34, 'grid'); tower(62, 78, 46, 26, 40, 'deco'); tower(0, 82, 50, 24, 19, 'stone', { tiers: 1, civic: true, name: 'city hall' });
  addCyl(0, 82, 5, 19, 33, 'the city hall dome');
  const domeM = add(new THREE.Mesh(new THREE.SphereGeometry(5.2, 28, 14, 0, 7, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4f7f70, roughness: .62, envMapIntensity: .6 }))); domeM.castShadow = domeM.receiveShadow = true; domeM.position.set(0, 27, 82);
  for (const s of [-1, 1]) for (let j = 0; j < 2; j++) tower(s * 137, -14 + j * 33, 58, 31, 24 + R() * 24, pick(keys));
  // Skyline beyond the streets: plain volumes that share the same facades
  for (let i = 0; i < 150; i++) { const a = R() * 6.283, q = 235 + R() * 420, x = Math.cos(a) * q, z = Math.sin(a) * q - 160; if (x > -180 && x < 180 && z > -400 && z < 100) continue; if (Math.abs(x) < 24 || CITY.zs.some(s => Math.abs(z - s) < 22) || CITY.xs.some(s => Math.abs(x - s) < 24)) continue; const w = 20 + R() * 22, d2 = 20 + R() * 22, h = 16 + R() ** 2 * 74; houses.push(house = { x, z, w, d: d2, h, k: pick(keys), tint: [.92, .93, .95], tiers: [], far: 1 }); walls(house.k, x, z, w, d2, 0, h); addBox(x, h / 2, z, w / 2, h / 2, d2 / 2, 'a building', true); CASTERS.city.push({ x, z, hw: w / 2, hd: d2 / 2, h }); }
  const town = raiseHouses(root, houses);
  /* ----- ground: asphalt, markings, pavements, square ----- */
  const ground = (x0, x1, z0, z1, y, mat, rep) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / rep, uv.getY(i) * (z1 - z0) / rep); const m = add(new THREE.Mesh(g, mat)); m.receiveShadow = true; m.renderOrder = 900; return m; };
  // The coarse atlas carries the colour of each stone, including the rings of
  // red porphyry in the square. The joints below are measured in metres so
  // that they stay narrow when the aircraft is sitting on its mat.
  const paving = (n, plaza) => {
    const texture = canvasTex(n * 8, n * 8, (g, w, h) => {
      const rand = mulberry32(plaza ? 312 : 916);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const r = Math.hypot(x - 15.5, y - 15.5), red = plaza && (Math.abs(r - 14) < .7 || Math.abs(r - 6) < .6);
        const v = rand(), tone = rand(), light = (plaza ? 45 : 44) + 11 * v;
        g.fillStyle = red ? `hsl(14,${17 + tone * 8}%,${34 + v * 10}%)`
          : `hsl(${30 + tone * 12},${2 + 6 * tone}%,${light}%)`;
        g.fillRect(x * 8, y * 8, 8, 8);
      }
    });
    texture.anisotropy = Math.min(4, MAX_ANISO);
    return variant(flat(texture), 'paving' + n, sh => {
      sh.uniforms.aggregate = { value: asphaltTex };
      sh.fragmentShader = 'uniform sampler2D aggregate;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 p = vTerrW.xz;
        vec3 wear = texture2D(patchMap, p * .049).rgb;
        vec3 grit = texture2D(aggregate, p * .68).rgb;
        float grain = dot(grit, vec3(.25,.55,.20));
        // A thin dark bed of sand and a lighter arris facing the sun.
        vec2 cell = fract(vMapUv * ${n}.) - .5;
        vec2 rim = (.5 - abs(cell)) * ${plaza ? '.50' : '.60'};
        vec2 pixel = max(fwidth(p), vec2(.001));
        vec2 gap = max(vec2(.002), .005 + .014 * (grit.rg - .22));
        vec2 joint = clamp((gap - rim) / pixel + .5, 0., 1.) * min(vec2(1.), gap * 2. / pixel);
        vec2 bevel = clamp((gap + .008 - rim) / pixel + .5, 0., 1.) * min(vec2(1.), .016 / pixel);
        vec2 face = sign(cell) * vec2(1., -1.);
        float edge = dot(max(bevel - joint, 0.) * face, sunDir.xz);
        float depth = .66 * max(joint.x, joint.y);
        float stain = .81 + .24 * wear.g + .13 * wear.b - .18 * smoothstep(.75, .95, wear.r);
        diffuseColor.rgb *= stain * clamp(.57 + 1.88 * grain, .52, 1.60) * (1. - depth + .21 * edge);
      `);
      mountainAir(sh, 560, 900); sunOnGround(sh, SHADE.city);
    });
  };
  const clouded = (m, key = 'city') => variant(m, key, sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { vec3 wear = texture2D(patchMap, vTerrW.xz*.043).rgb; diffuseColor.rgb *= .80+.40*wear.r; }`); mountainAir(sh, 560, 900); sunOnGround(sh, SHADE.city); });
  const tarM = flat(asphaltTex, { color: 0xc4c8cc }), paveM = paving(8, false), settM = paving(32, true);
  // One extra sample covers both the road surface and all painted details, in metres.
  // Draw a reusable 22 x 88 m city block from kerb to kerb. Edges meet on a crossing.
  const roadPrint = canvasTex(512,2048,(g,w,h)=>{
    const rand = mulberry32(320);
    g.fillStyle='#fff'; g.fillRect(0,0,w,h);
    g.scale(w/22,h/88); g.translate(11,0);
    for(const side of [-1,1]) {
      g.save(); g.scale(side,1);
      const strip = (x,r,ink,top=0,len=88)=>{
        const gr=g.createLinearGradient(x-r,0,x+r,0);
        gr.addColorStop(0,'#ffffff00'); gr.addColorStop(.5,ink); gr.addColorStop(1,'#ffffff00');
        g.fillStyle=gr; g.fillRect(x-r,top,r*2,len);
      };
      for(const centre of [2.3,6.4]) {
        for(const sign of [-1,1]) strip(centre+.83*sign,.46,'#4e484434',6,76);
        strip(centre,1.38,'#302e2b26',11,66);
      }
      // Coloured cycle track, inset edging and storm drains.
      g.fillStyle='#c9907c'; g.fillRect(8.89,8,1.72,72); // a cycle track in worn brick red
      g.fillStyle='#c1bdb2'; g.fillRect(10.61,6.5,.39,75);
      strip(11,1.1,'#202732ba',6.5,75);
      for (let z=14; z<80; z+=21) {
        g.fillStyle='#4a5358'; g.fillRect(10.38,z,.45,.81);
        g.fillStyle='#181b21';
        for(let i=0;i<7;i++) g.fillRect(10.43,z+.07+i*.10,.36,.05);
      }
      for(const z of [25,61]) {
        g.fillStyle='#85898c'; g.beginPath(); g.arc(3.55,z,.39,0,Math.PI*2);g.fill();
        g.strokeStyle='#45474b'; g.lineWidth=.04;g.stroke();
        for(let i=-2;i<=2;i++) g.fillRect(3.31,z+i*.096,.48,.042);
      }
      for(let i=0;i<95;i++) {
        g.fillStyle=rand()<.5?'#2c28241c':'#494e5617';
        g.fillRect(rand()*8,rand()*88,rand()*.14,rand()*1.7);
      }
      g.restore();
    }
  });
  // Bright edges and interiors on the paint multiply into the road grain.
  variant(tarM, 'avenue', sh => {
    sh.uniforms.printMap={value:roadPrint};
    sh.fragmentShader=sh.fragmentShader.replace('void main() {',()=>'uniform sampler2D printMap;\n'+suburbs+'\nvoid main() {').replace('#include <map_fragment>',`
      #include <map_fragment>
      float x = mod(vTerrW.x+46.,92.)-46.;
      vec2 coords = vec2(x/22.+.5,(vTerrW.z+44.)/88.);
      vec3 printCol = texture2D(printMap,coords).rgb;
      float avenue = step(abs(x),11.)*step(abs(vTerrW.x),103.)*step(-392.,vTerrW.z)*step(vTerrW.z,-44.);
      diffuseColor.rgb *= mix(vec3(1.),printCol,avenue);
      float wheel = abs(mod(vTerrW.z+88.,88.)-44.);
      diffuseColor.rgb *= 1.-.16*(1.-smoothstep(.2,1.5,abs(wheel-3.2)))*step(12.,abs(x))*step(-392.,vTerrW.z)*step(vTerrW.z,0.);
      diffuseColor.rgb = outskirts(diffuseColor.rgb, vTerrW.xz);
    `); mountainAir(sh, 560, 900); sunOnGround(sh, SHADE.city);
  });
  ground(-900, 900, -900, 700, 0, tarM, 4);
  const kerb = (x0, x1, z0, z1, mat = paveM, rep = 4.8) => { ground(x0, x1, z0, z1, .14, mat, rep); for (const z of [z0, z1]) bx((x0 + x1) / 2, .07, z, x1 - x0, .15, .26, 0xc4c1b8); for (const x of [x0, x1]) bx(x, .07, (z0 + z1) / 2, .26, .15, z1 - z0, 0xc4c1b8); };
  for (const [a0, a1] of blockX) { for (const [c0, c1] of blockZ) kerb(a0, a1, c0, c1); }
  kerb(-81, -40, -37.5, 45.5); kerb(40, 81, -37.5, 45.5); kerb(-40, 40, -37.5, 45.5, settM, 16); for (const s of [-1, 1]) kerb(s < 0 ? -172 : 103, s < 0 ? -103 : 172, -37.5, 45.5); kerb(-81, 81, 58.5, 104);
  // paint
  const paint = []; const line = (x, z, w, d, c = 0xdad9ce, angle = 0) => paint.push([x, z, w, d, c, angle]);
  for (let z = -56; z > CITY.end; z -= 9) { if (CITY.zs.some(s => Math.abs(z - s) < 12)) continue; for (const a of CITY.xs) { for (const s of [-1, 1]) line(a + s * 4.4, z, .14, 3.4); } }
  for (const a of CITY.xs) for (let j = 0; j < CITY.zs.length; j++) { const z1 = CITY.zs[j] - 11.5, z0 = j + 1 < CITY.zs.length ? CITY.zs[j + 1] + 11.5 : CITY.end; for (const s of [-1, 1]) line(a + s * .16, (z0 + z1) / 2, .13, z1 - z0, 0xe0b23c); }
  for (const z of [...CITY.zs, 52]) for (let x = -400; x < 400; x += 8) { if (CITY.xs.some(a => Math.abs(x - a) < 15)) continue; line(x, z, 3.2, .14, 0xe0b23c); }
  // Approach arrows, solid edge lines and a stop line at each signal.
  for(const a of CITY.xs) for(const z of CITY.zs) for(const side of [-1,1]) {
    const mid = z-44;
    line(a+side*8.75,mid,.13,72);
    line(a+side*4.36,mid-side*32,8.45,.32);
    const x = a+side*2.3, y = mid-side*21;
    line(x,y,.22,3.6);
    for (const arm of [-1,1]) line(x+.33*arm,y-1.37*side,.23,1.48,0xe6e4da,-arm*side*.53);
    for (let k=-2;k<=2;k++) line(a+side*9.75,mid+k*13,.32,.14);
    for(const dir of [-1,1]) {
      const edge = mid+dir*35.3;
      for(let j=0;j<3;j++) line(a+side*(11.4+j*.5),edge,.36,2.45,0xe1b062);
    }
  }
  const zebra = (x, z, ns) => { for (let i = -5; i <= 5; i++) ns ? line(x + i * 1.7, z, .95, 3.4) : line(x, z + i * 1.05, 3.4, .58); };
  for (const z of CITY.zs) for (const a of CITY.xs) { if (!(a === 0 && z === CITY.zs[0])) zebra(a, z + 8.9, 1); zebra(a, z - 8.9, 1); zebra(a - 13.4, z, 0); zebra(a + 13.4, z, 0); }
  { const m = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), clouded(new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 'paint'), paint.length)), M = new THREE.Matrix4(), c = new THREE.Color(); paint.forEach(([x, z, w, dd, col, angle], i) => { m.setMatrixAt(i, M.makeRotationY(angle).scale(new V3(w,1,dd)).setPosition(x, col === 0xe1b062 ? .153 : .018, z)); m.setColorAt(i, c.setHex(col)); }); m.receiveShadow = true; m.renderOrder = 901; m.frustumCulled = false; }
  /* ----- street furniture ----- */
  R = mulberry32(87760382);
  const plants = [], lamps = [], signals = [];
  const lamp = (x, z, dx) => { cyl(x, 3.6, z, .085, 7, 0x2f363b); bx(x + dx * .9, 7.05, z, 1.9, .10, .14, 0x2f363b); bx(x + dx * 1.7, 6.97, z, .7, .10, .26, 0xf4ead2); lamps.push([x + dx * 1.7, 6.85, z]); addCyl(x, z, .2, 0, 7.2, 'a street lamp'); };
  for (const a of CITY.xs) for (let z = -60; z > -392; z -= 22) { if (CITY.zs.some(s => Math.abs(z - s) < 13)) continue; for (const s of [-1, 1]) { lamp(a + s * 12.2, z, -s); const tx = a + s * 12.7, tz = z - 11; if (!CITY.zs.some(q => Math.abs(tz - q) < 13)) { plants.push({ x: tx, z: tz, y: .14, model: 2, s: .62 + R() * .16, w: .72, rot: R() * 6 }); bx(tx, .17, tz, 1.5, .06, 1.5, 0x4e3f31); } } }
  for (const s of [-1, 1]) { for (let z = -28; z <= 38; z += 13) plants.push({ x: s * 33, z, y: .14, model: R() < .5 ? 0 : 1, s: .82 + R() * .14, w: .85, rot: R() * 6 }); for (let z = -26; z <= 34; z += 15) lamp(s * 27.5, z, -s); for (let i = 0; i < 4; i++) { const z = -21.5 + i * 13; bx(s * 29, .58, z, .55, .08, 2.1, 0x9a6b3f); bx(s * 29.24, .92, z, .08, .5, 2.1, 0x9a6b3f); for (const q of [-.8, .8]) bx(s * 29, .34, z + q, .5, .42, .08, 0x34393d); } }
  // bollards along the avenue side, planters, kiosk, cafe parasols, fountain
  for (let x = -37; x <= 37; x += 2.6) cyl(x, .62, -35.6, .11, .96, 0x33393e);
  for (const [x, z] of [[-17, -24], [17, -24], [-17, 27], [17, 27]]) { cyl(x, .45, z, 1.5, .64, 0xb8b2a4); plants.push({ x, z, y: .6, model: 2, s: .34, w: .5, rot: x }); }
  bx(22, 1.6, 6, 3.4, 2.9, 3, 0x2e5d57); bx(22, 3.2, 6, 4.2, .2, 3.8, 0xe8e1d0); bx(20.2, 1.8, 6, .1, 1.3, 2.4, 0xf5d9a0); addBox(22, 1.7, 6, 1.7, 1.6, 1.5, 'a news kiosk');
  for (let i = 0; i < 6; i++) { const x = -24.5 + (i % 2) * 4, z = -4 + (i / 2 | 0) * 4.6; cyl(x, 1.3, z, .04, 2.4, 0x777b7e); cones.push([x, 2.55, z, 1.55, .55, i % 2 ? 0xe9dfca : 0xd2562f]); cyl(x, .85, z, .48, .05, 0xf2efe8); cyl(x, .5, z, .05, .7, 0x55595c); for (const a of [0, 2.1, 4.2]) bx(x + Math.cos(a) * .95, .55, z + Math.sin(a) * .95, .42, .06, .42, 0x8a5a35); }
  cyl(0, .42, 24, 5.2, .56, 0xbdb5a4); cyl(0, .72, 24, 4.75, .06, 0x5d9bb5); cyl(0, 1.3, 24, .42, 1.6, 0xc9c1b0); cyl(0, 2.15, 24, 1.7, .22, 0xc9c1b0); cyl(0, 2.9, 24, .24, 1.3, 0xc9c1b0); cyl(0, 3.6, 24, .85, .16, 0xc9c1b0); addCyl(0, 24, 1.5, 0, 3.8, 'the fountain');
  // Street trees have a cast-iron grate, a guard ring and a paved border.
  for(const t of plants) if(t.y===.14 && t.s<.82) {
    for(const s of [-1,1]) {
      bx(t.x+s*.75,.197,t.z,.065,.08,1.54,0x565957);
      bx(t.x,.197,t.z+s*.75,1.54,.08,.065,0x565957);
      for (let i=-3;i<=3;i++) bx(t.x+s*.48,.21,t.z+i*.2,.46,.04,.09,0x373b3d);
    }
  }
  // festoon lights across the avenue: another wire the sensors cannot see
  for (const z of [-74, -98]) { const pts = Array.from({ length: 13 }, (_, i) => new V3(lerp(-15.5, 15.5, i / 12), 11.4 - 2.2 * Math.sin(Math.PI * i / 12), z)); for (let i = 0; i < 12; i++) { WIRES.push([pts[i], pts[i + 1]]); lamps.push([pts[i].x, pts[i].y - .16, z, .35]); } add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .024, 4), new THREE.MeshLambertMaterial({ color: 0x1c1f22 }))); }
  // the park
  if (park) { const [x0, x1, z0, z1] = park, lawn = clouded(flat(grassTex.clone(), { color: 0xdfe8c8 })); lawn.map.needsUpdate = true; ground(x0, x1, z0, z1, .17, lawn, 3); const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; ground(cx - 1.6, cx + 1.6, z0, z1, .19, paveM, 4.8); ground(x0, x1, cz - 1.6, cz + 1.6, .195, paveM, 4.8); cyl(cx, .21, cz, 7, .06, 0xb5b0a4); cyl(cx, 1.4, cz, .9, 2.4, 0xcac3b3); cyl(cx, 3.6, cz, .3, 2, 0x6b7a5c); for (let i = 0; i < 30; i++) { const x = x0 + 3 + R() * (x1 - x0 - 6), z = z0 + 3 + R() * (z1 - z0 - 6); if (Math.abs(x - cx) < 4 || Math.abs(z - cz) < 4 || Math.hypot(x - cx, z - cz) < 10) continue; plants.push({ x, z, y: .15, model: (R() * 3) | 0, s: .8 + R() * .5, w: .9 + R() * .4, rot: R() * 6 }); } }
  const grove = plantTrees(plants, root, { casters: CASTERS.city, room: 40 }); for (const t of plants) if (t.s > .5) { const h = 9.6 * t.s; addCyl(t.x, t.z, .25, 0, h * .4, 'a street tree'); addSph(t.x, h * .62, t.z, (t.model === 2 ? 2.1 : 3.2) * t.w, 'a street tree'); }
  /* ----- traffic signals: one cycle for the whole grid ----- */
  const CYCLE = 26, phase = (t, k) => { const u = (t + k * 5) % CYCLE; return u < 12 ? 'ns' : u < 14 ? 'nsY' : u < 15 ? '' : u < 23 ? 'ew' : u < 25 ? 'ewY' : ''; };
  const heads = []; for (const [k, z] of CITY.zs.entries()) for (const a of CITY.xs) for (const [dx, dz, way] of [[12.2, 11.8, 'ns'], [-12.2, -11.8, 'ns'], [15.6, -7.6, 'ew'], [-15.6, 7.6, 'ew']]) { const x = a + dx, zz = z + dz; cyl(x, 2.4, zz, .08, 4.6, 0x2b3035); const ox = way === 'ns' ? -Math.sign(dx) * 2.6 : 0, oz = way === 'ew' ? -Math.sign(dz) * 2.2 : 0; bx(x + ox / 2, 4.7, zz + oz / 2, Math.abs(ox) || .09, .09, Math.abs(oz) || .09, 0x2b3035); bx(x + ox, 4.35, zz + oz, .34, .98, .34, 0x15181b); heads.push([x + ox, 4.35, zz + oz, k, way, way === 'ns' ? [0, Math.sign(dz) * .19] : [Math.sign(dx) * .19, 0]]); addCyl(x, zz, .2, 0, 4.9, 'a traffic light'); }
  const bulbs = add(new THREE.InstancedMesh(new THREE.SphereGeometry(.105, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.2) }), heads.length * 3)); bulbs.frustumCulled = false; { const M = new THREE.Matrix4(); heads.forEach((h, i) => { for (let j = 0; j < 3; j++) { bulbs.setMatrixAt(i * 3 + j, M.makeTranslation(h[0] + h[5][0], h[1] + .3 - j * .3, h[2] + h[5][1])); bulbs.setColorAt(i * 3 + j, new THREE.Color(0x222222)); } }); }
  /* ----- vehicles ----- */
  R = mulberry32(-709839182);
  const V = cityVehicles(root), lanes = [];
  const lane = (pts, stops, n, speed) => { const P = pts.map(([x, z]) => new V3(x, 0, z)), L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1])); lanes.push({ P, L, len: L.at(-1), stops, cars: [], speed, n }); };
  const bend = (cx, cz, r, a0, a1) => Array.from({ length: 9 }, (_, i) => { const a = lerp(a0, a1, i / 8); return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
  const Z = CITY.zs, far0 = CITY.end, nsStops = (dir, first) => Z.slice(first).map((z, i) => ({ k: i + first, way: 'ns', z: z + dir * 11.4 }));
  const zStop = (list, startZ, dir) => list.map(s => ({ ...s, s: Math.abs(s.z - startZ) })).sort((a, b) => a.s - b.s);
  for (const a of [-92, 92]) for (const off of [2.3, 6.4]) { lane([[a + off, 300], [a + off, far0]], zStop(nsStops(1, 0), 300, -1), 9, 11 + R() * 2); lane([[a - off, far0], [a - off, 300]], zStop(nsStops(-1, 0), far0, 1), 9, 11 + R() * 2); }
  // the avenue ends at the square, so its traffic turns
  const zA = Z[0]; { const inb = [[420, zA - 3.2], [14.4, zA - 3.2], ...bend(14.4, zA - 11.2, 8, Math.PI / 2, Math.PI), [6.4, far0]]; lane(inb, [{ k: 0, way: 'ew', s: 420 - 107 }, { k: 0, way: 'ew', s: 420 - 16.5 }, ...Z.slice(1).map((z, i) => ({ k: i + 1, way: 'ns', s: 420 - 14.4 + 12.6 + Math.abs(z + 11.4 - (zA - 11.2)) }))], 13, 10.5);
    // Stage the exercise once, while the lesson is loading. The incoming
    // lane runs straight north from the bend to far0. Prefer a car already
    // on this block. If it is empty, start a distant car in an open gap.
    const avenue = lanes.at(-1);
    CITY.startFollow = () => {
      const cars = avenue.cars, zero = avenue.len + far0;
      const nearby = cars.filter(c => c.kind !== 1 && c.s >= zero + 56 && c.s <= zero + 110);
      if (nearby.length) return nearby.sort((a, b) => a.s - b.s)[0];
      const car = cars.find(c => c.kind !== 1 && Math.abs(c.s - zero) > 260);
      const start = [72, 85, 98].map(d => zero + d).find(s => cars.every(c => Math.abs(c.s - s) > 26));
      if (!car || start == null) return null;
      car.s = start; car.v = 2; car.yaw = 0;
      return car;
    };
    const out = [[-6.4, far0], [-6.4, zA - 11.2], ...bend(-14.4, zA - 11.2, 8, 0, Math.PI / 2), [-420, zA - 3.2]]; lane(out, [...Z.slice(1).map((z, i) => ({ k: i + 1, way: 'ns', s: Math.abs(z - 11.4 - far0) })).sort((a, b) => a.s - b.s), { k: 0, way: 'ns', s: Math.abs(zA - 12 - far0) }, { k: 0, way: 'ew', s: Math.abs(zA - 11.2 - far0) + 12.6 + 92 - 14.4 - 16.5 }], 13, 10.5); }
  for (const [k, z] of Z.entries()) { const e = [-92, 0, 92]; lane([[-420, z + 3.2], [420, z + 3.2]], e.map(x => ({ k, way: 'ew', s: x - 16.5 + 420 })), k ? 8 : 10, 9.5); if (k) lane([[420, z - 3.2], [-420, z - 3.2]], e.map(x => ({ k, way: 'ew', s: 420 - x - 16.5 })).sort((a, b) => a.s - b.s), 8, 9.5); }
  lane([[-420, 55.2], [420, 55.2]], [], 7, 9); lane([[420, 48.8], [-420, 48.8]], [], 7, 9);
  for (const l of lanes) for (let i = 0; i < l.n; i++) { const kind = R() < .10 ? 1 : R() < .24 ? 2 : R() < .3 ? 3 : 0; l.cars.push({ s: (i + R() * .5) / l.n * l.len, v: l.speed * .7, kind, len: kind === 1 ? 11.4 : kind === 3 ? 5.6 : 4.5, id: V.add(kind) }); }
  V.finish(); CITY.cars = lanes.flatMap(l => l.cars);
  /* ----- people ----- */
  R = mulberry32(-2041697222);
  const crowd = cityCrowd(root, 170, R, blockX, blockZ); CITY.ready = Promise.all([CITY.ready, CITY_ART.ready]); // the loading picture waits for both
  /* ----- static batches ----- */
  { const m = add(new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), boxes.length)), M = new THREE.Matrix4(), c = new THREE.Color(); boxes.forEach(([x, y, z, w, h, dd, col], i) => { m.setMatrixAt(i, M.makeScale(w, h, dd).setPosition(x, y, z)); m.setColorAt(i, c.setHex(col)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }
  { const m = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 12), new THREE.MeshLambertMaterial(), cylinders.length)), M = new THREE.Matrix4(), c = new THREE.Color(); cylinders.forEach(([x, y, z, r, h, col], i) => { m.setMatrixAt(i, M.makeScale(r, h, r).setPosition(x, y, z)); m.setColorAt(i, c.setHex(col)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }
  { const m = add(new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 8), new THREE.MeshLambertMaterial(), cones.length)), M = new THREE.Matrix4(), c = new THREE.Color(); cones.forEach(([x, y, z, r, h, col], i) => { m.setMatrixAt(i, M.makeScale(r, h, r).setPosition(x, y, z)); m.setColorAt(i, c.setHex(col)); }); m.castShadow = true; m.frustumCulled = false; }
  glowLights(root, [...lamps.map(([x, y, z, s]) => [x, y, z, [1, .80, .52], s ? .7 : 3.2, 0, 0]), ...beacons.map(([x, y, z]) => [x, y, z, [1, .12, .08], 3, 0, 1]), ...Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4 + Math.PI / 8; return [Math.cos(a) * .66, .206, Math.sin(a) * .66, [1, .46, .13], .13, i / 8, 1]; })]);
  { // Pools of light under the street lamps. They lie on the ground itself, so they never cover a wheel or a shoe: one half on the road, the other 12 cm higher on the pavement.
    const real = lamps.filter(l => !l[3]), g = new THREE.PlaneGeometry(1, 1, 2, 1).rotateX(-Math.PI / 2), at = g.attributes.position, KERB = .5 / 15; // the kerb runs half a metre behind the lamp head
    const uv = g.attributes.uv, P = [], T = []; for (const i of [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4]) { const mid = at.getX(i) === 0; P.push(mid ? KERB : at.getX(i), P.length / 3 > 5 ? .125 : 0, at.getZ(i)); T.push(mid ? .5 + KERB : uv.getX(i), uv.getY(i)); }
    const split = new THREE.BufferGeometry(); split.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); split.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
    const pools = add(new THREE.InstancedMesh(split, new THREE.MeshBasicMaterial({ map: glowSpriteTex, color: 0xffc27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 }), real.length)), M = new THREE.Matrix4();
    real.forEach(([x, , z], i) => { const a = z < -50 ? CITY.xs.find(a => Math.abs(Math.abs(x - a) - 10.5) < .2) : undefined; pools.setMatrixAt(i, a === undefined ? M.makeScale(15, 0, 15).setPosition(x, .155, z) : M.makeScale(x > a ? 15 : -15, 1, 15).setPosition(x, .03, z)); }); // on the square everything is pavement
    pools.renderOrder = 902; pools.frustumCulled = false; DAY.listeners.push(p => { pools.material.opacity = p.lamps * .5; pools.visible = p.lamps > .04; });
  }
  /* ----- motion ----- */
  const red = new THREE.Color(0xff3a2e), amber = new THREE.Color(0xffb020), green = new THREE.Color(0x35e07a), off = new THREE.Color(0x1d2023), at = new V3(), dir = new V3(); let clock = 7, shown = '';
  CITY.phase = k => phase(clock, k);
  CITY.update = dt => {
    clock += dt; const sig = Z.map((_, k) => phase(clock, k)), key = sig.join();
    if (key !== shown) { shown = key; heads.forEach((h, i) => { const s = sig[h[3]], go = s === h[4], slow = s === h[4] + 'Y'; bulbs.setColorAt(i * 3, go || slow ? off : red); bulbs.setColorAt(i * 3 + 1, slow ? amber : off); bulbs.setColorAt(i * 3 + 2, go ? green : off); }); bulbs.instanceColor.needsUpdate = true; }
    for (const l of lanes) {
      l.cars.sort((a, b) => a.s - b.s); const n = l.cars.length;
      for (let i = 0; i < n; i++) {
        const c = l.cars[i], f = l.cars[(i + 1) % n]; let gap = f.s - c.s - (f.len + c.len) / 2; if (i === n - 1) gap += l.len; let vf = f.v;
        for (const st of l.stops) { const dS = st.s - c.s - c.len / 2; if (dS > -.5 && dS < gap && sig[st.k] !== st.way && dS > c.v * c.v / 11 - 1) { gap = dS; vf = 0; } }
        // intelligent-driver model: keep a time gap, brake smoothly, pull away gently
        // The subject of the tracking exercise drives at a practice pace.
        // It still obeys lights and the same following distance as traffic.
        const subject = L.cur?.id === 'follow' && L.st.car === c;
        const speed = !subject ? l.speed : L.st.gap == null ? 2 : lerp(6.5, 3.5, smoothstep(25, 65, L.st.gap));
        const want = 2 + Math.max(0, c.v * 1.25 + c.v * (c.v - vf) / 5.2), acc = 2 * (1 - (c.v / speed) ** 4 - (want / Math.max(.4, gap)) ** 2); c.brake = acc < -.7 || c.v < .3; c.v = Math.max(0, c.v + clamp(acc, -7, 2.2) * dt); c.s += c.v * dt;
      }
      for (const c of l.cars) { if (c.s > l.len) c.s -= l.len; let j = 1; while (j < l.L.length - 1 && l.L[j] < c.s) j++; const a = l.P[j - 1], b = l.P[j], u = (c.s - l.L[j - 1]) / (l.L[j] - l.L[j - 1]); at.lerpVectors(a, b, u); dir.subVectors(b, a); const yaw = Math.atan2(-dir.x, -dir.z); c.yaw = c.yaw == null ? yaw : c.yaw + wrapPi(yaw - c.yaw) * Math.min(1, dt * 7); c.x = at.x; c.z = at.z; V.place(c, at.x, at.z, c.yaw); }
    }
    V.flush(); crowd(dt, sig); town.update();
  };
  // Shadows of the towers on streets and pavements beyond the live map, and the dark line where walls meet the ground.
  SHADE.city.draw = g => { grove.shade(); g.clearRect(0, 0, g.canvas.width, g.canvas.height); paintCasters(g, g.canvas.width, CASTERS.city, SHADE.city.area.value); town.shadeWalls(); };
  SHADE.city.map.value = canvasTex(1024, 1024, SHADE.city.draw, { srgb: false, aniso: 1 }); SHADE.city.key = DAY.key;
  for (const s of ['wrapS', 'wrapT']) SHADE.city.map.value[s] = THREE.ClampToEdgeWrapping;
  add(contactSkirts(CASTERS.city, WORLD.height, .02));
  scene.add(root); return root;
}
/* Cars, buses, taxis and vans: painted bodies share one instanced set per shape. */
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
/* Pedestrians: six people made in Blender from MakeHuman's CC0 bodies and clothes, each at three levels of detail.
   Everyone shares one picture. A second picture says which threads belong to jacket, trousers, skin, hair, shirt or shoes, so
   each person gets a dye of their own. Bones live in a small table on the graphics card, so 170 people cost a few draw calls. */
/* ---------- how people move: every pose is worked out once per figure when the model loads, then stored as a small table of
   bone matrices that the graphics card reads. Joints are in metres, feet at y = 0, facing -Z. ---------- */
const GAIT = { // L is the person's own left, which is -X
  bones: ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'toeL', 'legR', 'shinR', 'footR', 'toeR', 'phone'],
  clips: ['walk', 'walkPhone', 'stand', 'standPhone', 'talk'], frames: 32
};
function bonePoses(J, brisk = 1, hands = {}) { // hands: where a standing person keeps them, see CAST
  const v = a => new V3(...a), Q = () => new THREE.Quaternion(), X = new V3(1, 0, 0), Y = new V3(0, 1, 0), D2 = Math.PI / 180, TAU = Math.PI * 2, wave = (u, p = 0) => Math.sin(TAU * (u + p));
  const mid = (a, b) => a.clone().add(b).multiplyScalar(.5), at = Object.fromEntries(Object.entries(J).map(([k, a]) => [k, v(a)]));
  const root = mid(at.hipjL, at.hipjR), pivot = [root, at.spine, at.chest, at.neck, at.head], parent = [-1, 0, 1, 2, 3];
  for (const s of 'LR') { pivot.push(at['shoulder' + s], at['elbow' + s], at['wrist' + s]); parent.push(2, pivot.length - 3, pivot.length - 2); }
  for (const s of 'LR') { pivot.push(at['hipj' + s], at['knee' + s], at['ankle' + s], at['ball' + s]); parent.push(0, pivot.length - 4, pivot.length - 3, pivot.length - 2); }
  pivot.push(at.wristR); parent.push(10);
  const frameOf = (d, p) => { const y = d.clone().normalize(), z = p.clone().addScaledVector(y, -p.dot(y)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3().crossVectors(y, z), y, z)); };
  const aim = (d0, p0, d1, p1) => frameOf(d1, p1).multiply(frameOf(d0, p0).invert()), turn = (x, y, z) => Q().setFromEuler(new THREE.Euler(x * D2, y * D2, z * D2, 'YXZ'));
  const legs = ['L', 'R'].map((s, i) => { const a = at['ankle' + s], b = at['ball' + s], k = at['knee' + s], h = at['hipj' + s], out = new V3(b.x - a.x, 0, b.z - a.z), reach = out.length(); out.normalize();
    return { i: 11 + i * 4, side: i ? 1 : -1, h, l1: h.distanceTo(k), l2: k.distanceTo(a), thigh: k.clone().sub(h), shin: a.clone().sub(k), ankleY: a.y, ballY: b.y, reach, home: Math.atan2(-out.x, -out.z), out }; });
  const arms = ['L', 'R'].map((s, i) => { const across = at['pinky' + s].clone().sub(at['index' + s]), along = at['knuckle' + s].clone().sub(at['wrist' + s]), palm = new V3().crossVectors(across, along).normalize(); if (palm.y > 0) palm.negate();
    return { i: 5 + i * 3, side: i ? 1 : -1, up: at['elbow' + s].clone().sub(at['shoulder' + s]).normalize(), fore: at['wrist' + s].clone().sub(at['elbow' + s]).normalize(), palm, along: along.normalize(), l1: at['shoulder' + s].distanceTo(at['elbow' + s]), l2: at['elbow' + s].distanceTo(at['wrist' + s]) }; });
  const leg = legs[0].l1 + legs[0].l2, stride = 1.68 * leg * brisk, STANCE = .62, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  // One foot over one stride. During the stance it is pinned to the ground: heel first, then flat, then rolling off the ball.
  function step(L, t) {
    const heel = .05, y0 = L.ankleY, flat = f => ({ z: f, y: y0 });
    const roll = (f, a) => { const c = Math.cos(a * D2), s = Math.sin(a * D2); if (a >= 0) return { z: f - heel + heel * c - y0 * s, y: y0 * c + heel * s, a, toe: a }; const dy = y0 - L.ballY; return { z: f + L.reach - L.reach * c - dy * s, y: L.ballY + dy * c - L.reach * s, a, toe: 0 }; };
    const ground = t => { const f = stride * (.232 - t); return t < .1 ? roll(f, 19 * (1 - smooth(t / .1))) : t < .34 ? { ...flat(f), a: 0, toe: 0 } : roll(f, -60 * ((t - .34) / (STANCE - .34)) ** 1.7); };
    if (t < STANCE) return ground(t);
    const u = (t - STANCE) / (1 - STANCE), a = ground(STANCE - 1e-6), b = ground(0), span = 1 - STANCE, u2 = u * u, u3 = u2 * u, h = (p, m, q, n) => (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * m + (-2 * u3 + 3 * u2) * q + (u3 - u2) * n;
    const tilt = u < .55 ? lerp(-60, 2, smooth(u / .55)) : lerp(2, 19, smooth((u - .55) / .4));
    return { z: h(a.z, stride * span * .7, b.z, -stride * span * .55), y: h(a.y, .16, b.y, -.10) - .028 * Math.sin(Math.PI * u) ** 2, a: tilt, toe: tilt * smooth(u * 3) };
  }
  // Where hips and feet are, before anybody knows how high the hips can be.
  const pelvis = (walk, u) => ({ at: new V3(root.x + (walk ? .017 * wave(u, -.03) : .034 * wave(u)), 0, root.z + (walk ? .008 * wave(2 * u) : 0)), R: walk ? turn(-3, 6 * Math.cos(TAU * u), 3.2 * wave(u, .04)) : turn(0, 3 * wave(u, .1), -2.6 * wave(u)) });
  const foot = (L, k, walk, u) => { const f = walk ? step(L, (u + (k ? 0 : .5)) % 1) : { z: k ? .02 : -.03, y: L.ankleY, a: 0, toe: 0 }; f.at = new V3(root.x + L.side * (walk ? .062 : .092), f.y, root.z - f.z); return f; };
  // The hips ride as high as the leg that carries the weight lets them: nearly straight when standing, softly bent as the foot takes the load.
  const reach = (L, bend) => Math.sqrt(L.l1 ** 2 + L.l2 ** 2 + 2 * L.l1 * L.l2 * Math.cos(bend * D2)), KNEE = [[0, 5], [.1, 13], [.22, 12], [.36, 5], [.5, 5], [.62, 5]];
  const least = t => { let i = 1; while (i < KNEE.length - 1 && KNEE[i][0] < t) i++; const [a, p] = KNEE[i - 1], [b, q] = KNEE[i]; return lerp(p, q, smooth((t - a) / (b - a))); };
  const ceiling = (walk, u) => { const { at: c, R } = pelvis(walk, u); return Math.min(...legs.map((L, k) => { const t = (u + (k ? 0 : .5)) % 1; if (walk && t > STANCE) return 9; const h = L.h.clone().sub(root).applyQuaternion(R), a = foot(L, k, walk, u).at, x = c.x + h.x - a.x, z = c.z + h.z - a.z; return a.y - h.y + Math.sqrt(reach(L, walk ? least(t) : 4) ** 2 - x * x - z * z); })); };
  // Two smooth rises and falls per stride, fitted under that ceiling.
  const roof = Array.from({ length: 64 }, (_, i) => ceiling(true, i / 64)), waves = [0, 2, 4].map(n => [Math.cos, Math.sin].map(f => roof.reduce((s, y, i) => s + y * f(TAU * n * i / 64), 0) / (n ? 32 : 64)));
  const bob = u => waves.reduce((s, [a, b], i) => s + a * Math.cos(TAU * 2 * i * u) + b * Math.sin(TAU * 2 * i * u), 0), spare = Math.max(...roof.map((y, i) => bob(i / 64) - y));
  return { stride, rest: pivot, parent, arms, pose(clip, u) {
    const walk = clip < 2, phone = clip === 1 || clip === 3, R = [], P = [], sway = wave(u), base = pelvis(walk, u);
    P[0] = base.at; P[0].y = walk ? bob(u) - spare : ceiling(false, u); R[0] = base.R;
    const nod = phone ? -15 : clip === 4 ? 3 * wave(3 * u) - 2 : 0, look = phone ? 0 : clip === 2 ? 15 * wave(u, .2) + 7 * wave(2 * u) : clip === 4 ? 6 * wave(u, .3) : 2 * wave(u);
    R[1] = walk ? turn(-2.5, 1.5 * Math.cos(TAU * u), -1.2 * wave(u)) : turn(-.5, 1.5 * wave(u, .1), 1.4 * sway);
    R[2] = walk ? turn(-3, -5.5 * Math.cos(TAU * u), -.8 * wave(u)) : turn(-1 + .5 * wave(3 * u), .5 * look * .3, 1.6 * sway);
    R[3] = turn(nod * .55 - 1, look * .5, 0); R[4] = turn(nod * 1.3 + (walk ? .8 * wave(2 * u) : 0), look, 0);
    legs.forEach((L, k) => {
      const i = L.i, H = pivot[i].clone().sub(root).applyQuaternion(R[0]).add(P[0]), f = foot(L, k, walk, u), toes = L.side * -(walk ? 6 : 13) * D2;
      const A = f.at, pole = new V3(-Math.sin(toes), 0, -Math.cos(toes)), to = A.clone().sub(H), d = Math.min(to.length(), (L.l1 + L.l2) * .9995); to.normalize();
      const c = clamp((L.l1 ** 2 + d * d - L.l2 ** 2) / (2 * L.l1 * d), -1, 1), side = pole.clone().addScaledVector(to, -pole.dot(to)).normalize(), K = H.clone().addScaledVector(to, L.l1 * c).addScaledVector(side, L.l1 * Math.sqrt(1 - c * c)), E = H.clone().addScaledVector(to, d);
      R[i] = aim(L.thigh, L.out, K.clone().sub(H), pole); R[i + 1] = aim(L.shin, L.out, E.clone().sub(K), pole);
      const head = Q().setFromAxisAngle(Y, toes), back = Q().setFromAxisAngle(Y, L.home).invert();
      R[i + 2] = head.clone().multiply(Q().setFromAxisAngle(X, f.a * D2)).multiply(back); R[i + 3] = head.clone().multiply(Q().setFromAxisAngle(X, f.toe * D2)).multiply(back);
    });
    arms.forEach((A, k) => {
      const s = A.side, i = A.i, t = u + (k ? .5 : 0), swing = Math.cos(TAU * t), wide = hands.wide ?? 5.5, rest = !walk && hands[k ? 'R' : 'L']; let up = [-3 + 20 * swing, wide], bend = [11 + 9 * (1 + swing), 1], twist = -12, fore = null; // right arm forward with the left leg
      if (!walk) { up = k ? [.5 + 1.2 * wave(u), wide] : [-3.5 + 1.2 * wave(u, .3), wide - 1]; bend = k ? [12, 1.5] : [8.5, 0]; twist = k ? -22 : -10; }
      const held = rest && !(k && clip > 2); // the right hand is busy with the phone or with talking
      if (phone && k) { up = [16 + (walk ? 1.5 * swing : 0), 7]; fore = new V3(-.42, .5 + (walk ? .02 * wave(2 * u) : .01 * wave(u)), -.86); twist = 62; }
      if (clip === 4 && k) { up = [15 + 5 * wave(2 * u), 10]; fore = new V3(-.22 + .25 * wave(2 * u, .1), .12 + .22 * wave(3 * u), -.9); twist = 45 + 18 * wave(2 * u); }
      const a = up[0] * D2, b = up[1] * D2, U = new V3(s * Math.sin(b), -Math.cos(a) * Math.cos(b), -Math.sin(a) * Math.cos(b));
      if (held) { // wrist in a pocket or on a strap: the elbow follows
        const to = new V3(s * rest.at[0], rest.at[1] + .003 * wave(u), rest.at[2]).sub(pivot[i]), d = Math.min(to.length(), (A.l1 + A.l2) * .995), c = clamp((A.l1 ** 2 + d * d - A.l2 ** 2) / (2 * A.l1 * d), -1, 1); to.normalize();
        const out = new V3(s * rest.elbow[0], rest.elbow[1], rest.elbow[2]); out.addScaledVector(to, -out.dot(to)).normalize(); U.copy(to).multiplyScalar(c).addScaledVector(out, Math.sqrt(1 - c * c)); fore = to.multiplyScalar(d).addScaledVector(U, -A.l1); twist = rest.twist;
      }
      if (!fore) { const e = a + bend[0] * D2, q = (up[1] * .4 - bend[1]) * D2; fore = new V3(s * Math.sin(q), -Math.cos(e) * Math.cos(q), -Math.sin(e) * Math.cos(q)); }
      fore.normalize(); const r5 = Q().setFromUnitVectors(A.up, U), now = A.fore.clone().applyQuaternion(r5), r6 = Q().setFromAxisAngle(fore, s * twist * D2).multiply(Q().setFromUnitVectors(now, fore)).multiply(r5);
      const r7 = r6.clone(); if (held && rest.point) r7.premultiply(Q().setFromUnitVectors(A.along.clone().applyQuaternion(r6), new V3(s * rest.point[0], rest.point[1], rest.point[2]).normalize())); // the hand bends at the wrist
      R[i] = R[2].clone().multiply(r5); R[i + 1] = R[2].clone().multiply(r6); R[i + 2] = R[2].clone().multiply(r7);
    });
    R[19] = R[10].clone();
    for (let b = 1; b < 20; b++) P[b] = pivot[b].clone().sub(pivot[parent[b]]).applyQuaternion(R[parent[b]]).add(P[parent[b]]);
    return { R, P, phone };
  } };
}
/* ---------- the packed models (see models.js for the squeezing) ---------- */
// Undoes game/people/pack_people.py: byte planes, zigzag and differences back to positions, normals, picture coordinates, bones and triangles.
function skinReader(raw) {
  const n = new DataView(raw.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), [PB, NB, UB] = head.b; let o = 4 + n;
  const ints = (count, k) => { const N = count * k, out = new Uint16Array(N); for (let c = 0; c < k; c++) for (let i = 0, a = 0; i < count; i++) { const s = o + c * count + i, v = raw[s] | raw[s + N] << 8; out[i * k + c] = a = a + (v >>> 1 ^ -(v & 1)) & 65535; } o += N * 2; return out; };
  const geometry = p => {
    const g = new THREE.BufferGeometry(), n = p.v, q = ints(n, 3), e = ints(n, 2), u = ints(n, 2), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), B = new Uint8Array(n * 4), W = new Uint8Array(n * 4), ps = p.e / (2 ** PB - 1), ns = 2 / (2 ** NB - 1), us = p.ue / (2 ** UB - 1);
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) P[i * 3 + c] = p.lo[c] + q[i * 3 + c] * ps; for (let c = 0; c < 2; c++) U[i * 2 + c] = p.ul[c] + u[i * 2 + c] * us;
      let x = e[i * 2] * ns - 1, y = e[i * 2 + 1] * ns - 1; const w = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-w, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = Math.hypot(x, y, w); N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = w / l;
      for (let c = 0; c < 3; c++) B[i * 4 + c] = raw[o + c * n + i]; W[i * 4 + 1] = raw[o + 3 * n + i]; W[i * 4 + 2] = raw[o + 4 * n + i]; W[i * 4] = 255 - W[i * 4 + 1] - W[i * 4 + 2];
    }
    o += n * 5; const I = new Uint16Array(p.i); for (let i = 0, top = 0; i < p.i; i++) { const v = top - (raw[o + i] | raw[o + p.i + i] << 8); I[i] = v; if (v === top) top++; } o += p.i * 2;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.userData = { B, W }; return g;
  };
  return { head, geometry };
}

/* ---------- who wears what: ordinary shop colours, weighted the way a busy square looks from above ---------- */
const WARDROBE = {
  dark: ['#2f3339', '#2f384c', '#45494f', '#34383d', '#3a4a41', '#57453a'], soft: ['#7c8086', '#5d624e', '#5f7794', '#9a8a70', '#6e3a40', '#3d666a', '#8c9a87', '#a8a298', '#b07f5c'], pale: ['#c2a883', '#cfc4ad', '#dedad0', '#c3a5a1', '#aebfd0', '#e8e6e0', '#b9c7b4', '#d9c9a4'], white: ['#efeeea', '#e6e8ea', '#f1ece2'], loud: ['#a8552f', '#c39a35', '#9a3434', '#2f68b0', '#2f8078', '#c4676c', '#d9a441'],
  denim: ['#435a7c', '#5f7a9e', '#33425e', '#2c3038', '#7a93b4'], chino: ['#a08c6b', '#82785f', '#5c6050', '#4a505a', '#3c3f46', '#b8a98c'], wool: ['#34373d', '#4a4e55', '#394158', '#686a70', '#5b5047'], light: ['#d5cbb8', '#c4c2bc', '#a9bcd2', '#cfc0a2'],
  suit: ['#39435a', '#34383f', '#4c5059', '#6a6c72', '#5b5047', '#918a7d', '#45566a'],
  shirt: ['#e8e7e2', '#dbe2ea', '#c3d0e0', '#ece4d4', '#a4a8ae', '#3a3d42', '#dcc2bc'], shoes: ['#e2e0da', '#35373e', '#6a4a35', '#7c7e82', '#434a5a', '#c9bfae'],
  skin: { light: ['#d8ad94', '#cfa288', '#c89a7b', '#bd8d6d'], tan: ['#bf8f68', '#ac7c56', '#986b4a'], deep: ['#8a5f45', '#78503a', '#6a4632', '#996d50'] }, hair: { dark: ['#231d18', '#30241b', '#3d2e22'], mid: ['#573f2c', '#6b4f34', '#875f44'], fair: ['#b08e5b', '#c4a26c'], grey: ['#99958e', '#c2beb7', '#787570'] }
};
const CAST = [ // order of the figures in people.m3d. hands: metres from the spine, height and forward of the wrist in a standing pose, then where elbow and hand point
  { top: ['dark', 'soft', 'soft', 'pale', 'pale', 'loud', 'white'], low: ['denim', 'denim', 'chino', 'light'], skin: ['light', 'light', 'tan'], hair: ['dark', 'mid', 'mid', 'fair'], share: 1, brisk: 1.03, hands: { wide: 5.5, L: { at: [.158, 1.225, -.168], elbow: [.75, -1, .45], point: [-.38, .9, -.05], twist: 40 } } }, // holds a strap of the day pack
  { top: ['dark', 'soft', 'soft', 'pale', 'pale', 'white'], low: ['chino', 'chino', 'denim', 'light'], skin: ['light', 'light', 'tan'], hair: ['grey', 'mid', 'dark'], share: 1, brisk: .97, hands: { wide: 7.5, L: { at: [.195, .985, -.125], elbow: [.8, -.2, 1], point: [-.45, -.75, .45], twist: 0 } } }, // one hand in the jacket pocket
  { top: ['suit'], low: ['wool', 'wool', 'chino'], skin: ['deep', 'deep', 'tan'], hair: ['dark'], share: .9, brisk: 1.04, hands: { wide: 6.5 } },
  { top: ['pale', 'pale', 'soft', 'dark', 'loud', 'white', 'loud'], low: ['denim', 'denim', 'wool', 'light'], skin: ['light', 'light', 'tan'], hair: ['dark', 'dark', 'mid'], share: 1.1, brisk: 1.03, hands: { wide: 7.5, L: { at: [.172, .885, -.115], elbow: [.9, -.2, 1], point: [-.45, -.75, .45], twist: 0 }, R: { at: [.172, .885, -.115], elbow: [.9, -.2, 1], point: [-.45, -.75, .45], twist: 0 } } }, // both hands in the pockets
  { top: ['pale', 'pale', 'pale', 'dark', 'soft', 'soft', 'loud'], low: ['wool'], skin: ['light', 'light', 'tan'], hair: ['mid', 'fair', 'fair', 'dark', 'grey'], share: 1, brisk: 1, hands: { wide: 9, R: { at: [.215, 1.045, -.160], elbow: [1, -.7, .6], point: [-.55, .75, -.12], twist: 40 } } }, // a hand on the strap of the bag
  { top: ['pale', 'soft', 'soft', 'loud', 'loud', 'white', 'pale'], low: ['wool', 'chino', 'light'], skin: ['deep', 'deep', 'tan'], hair: ['grey', 'dark', 'dark'], share: .7, brisk: .9, hands: { wide: 8.5, R: { at: [.262, 1.000, .010], elbow: [.7, -.2, 1], point: [-.12, -.42, -.9], twist: -25 } } }
];
const POSE_GLSL = `attribute vec4 bone, grip, gait; uniform sampler2D boneTex;
  vec4 mX, mY, mZ; // the blended bone matrix, one row each
  void gather(float row, out vec4 x, out vec4 y, out vec4 z) { x = y = z = vec4(0.); for (int i = 0; i < 3; i++) { float b = bone[i]*3., w = grip[i]; x += w*texture2D(boneTex, vec2((b+.5)/60., row)); y += w*texture2D(boneTex, vec2((b+1.5)/60., row)); z += w*texture2D(boneTex, vec2((b+2.5)/60., row)); } }
  void strike() { gather(gait.z > .001 ? gait.x : gait.y, mX, mY, mZ); if (gait.z > .001 && gait.z < .999) { vec4 a, b, c; gather(gait.y, a, b, c); mX = mix(a, mX, gait.z); mY = mix(b, mY, gait.z); mZ = mix(c, mZ, gait.z); } }
`, POSED = 'vec4 rest = vec4(position, 1.); vec3 transformed = vec3(dot(mX, rest), dot(mY, rest), dot(mZ, rest));';

const PEOPLE = {
  // Loaded when downtown is first visited, together with everything that is worked out from it.
  load() {
    return this.ready ||= Promise.all([unpackFile('files/people.605f6373de.m3d'), picture('files/people.76fa05521c.webp'), picture('files/people-dye.0678c46590.webp')]).then(([raw, skin, dye]) => {
      const { head, geometry } = skinReader(raw), F = GAIT.frames, C = GAIT.clips.length, rows = head.figs.length * C * (F + 1), table = new Uint16Array(rows * 60 * 4), feet = new Float32Array(rows * 8), half = THREE.DataUtils.toHalfFloat, m = new THREE.Matrix4(), t = new V3(), one = new V3(1, 1, 1);
      skin.colorSpace = THREE.SRGBColorSpace; skin.anisotropy = Math.min(4, MAX_ANISO);
      const figs = head.figs.map((f, k) => {
        const motion = bonePoses(f.joints, CAST[k].brisk, CAST[k].hands);
        for (let c = 0; c < C; c++) for (let i = 0; i <= F; i++) {
          const p = motion.pose(c, i % F / F), row = (k * C + c) * (F + 1) + i;
          for (let b = 0; b < 20; b++) {
            t.copy(motion.rest[b]).applyQuaternion(p.R[b]).negate().add(p.P[b]); m.compose(t, p.R[b], one); if (b === 19 && !p.phone) { m.makeScale(0, 0, 0); m.setPosition(p.P[10]); }
            for (let r = 0; r < 3; r++) for (let j = 0; j < 4; j++) table[((row * 60 + b * 3 + r) * 4) + j] = half(m.elements[j * 4 + r]);
          }
          for (const [s, a] of [[0, 13], [1, 17]]) { const A = p.P[a], B = p.P[a + 1]; feet.set([(A.x + B.x) / 2, (A.z + B.z) / 2, Math.atan2(A.x - B.x, A.z - B.z), Math.max(0, Math.min(A.y - motion.rest[a].y, B.y - motion.rest[a + 1].y))], (row * 2 + s) * 4); }
        }
        const lods = f.lods.map((l, i) => { const g = geometry(l); return i < 2 ? withPhone(g, motion) : finish(g); });
        return { lods, stride: motion.stride };
      });
      const bones = new THREE.DataTexture(table, 60, rows, THREE.RGBAFormat, THREE.HalfFloatType); bones.minFilter = bones.magFilter = THREE.LinearFilter; bones.needsUpdate = true;
      return { figs, bones, skin, dye, feet, row: (fig, clip, u) => ((fig * C + clip) * (F + 1) + (u - Math.floor(u)) * F + .5) / rows, rows };
    });
    function finish(g) { const { B, W } = g.userData; g.setAttribute('bone', new THREE.BufferAttribute(B, 4)); g.setAttribute('grip', new THREE.BufferAttribute(W, 4, true)); g.userData = {}; return g; }
    // A phone rests in the right palm. Its own bone shrinks it to nothing for people who are not looking at one.
    function withPhone(g, motion) {
      const A = motion.arms[1], w = motion.rest[10], side = new V3().crossVectors(A.along, A.palm), at = w.clone().addScaledVector(A.along, .105).addScaledVector(A.palm, .034), box = new THREE.BoxGeometry(.072, .15, .009), p = box.attributes.position, q = box.attributes.normal, n = g.attributes.position.count, k = p.count;
      const grow = (name, size, fill) => { const a = g.attributes[name], b = new Float32Array((n + k) * size); b.set(a.array); for (let i = 0; i < k; i++) b.set(fill(i), (n + i) * size); g.setAttribute(name, new THREE.BufferAttribute(b, size)); }, turn = (a, i, o) => o.clone().addScaledVector(side, a.getX(i)).addScaledVector(A.along, a.getY(i)).addScaledVector(A.palm, a.getZ(i)).toArray();
      grow('position', 3, i => turn(p, i, at)); grow('normal', 3, i => turn(q, i, new V3())); grow('uv', 2, () => [.9975, .0025]);
      const B = new Uint8Array((n + k) * 4), W = new Uint8Array((n + k) * 4); B.set(g.userData.B); W.set(g.userData.W); for (let i = n; i < n + k; i++) { B[i * 4] = B[i * 4 + 1] = B[i * 4 + 2] = 19; W[i * 4] = 255; }
      const I = new Uint16Array(g.index.count + 36); I.set(g.index.array); box.index.array.forEach((v, i) => I[g.index.count + i] = v + n); g.setIndex(new THREE.BufferAttribute(I, 1)); g.userData = { B, W }; return finish(g);
    }
  },
  // Dyes: one row per person, six colours each.
  dress(people) {
    const a = new Uint8Array(people.length * 24), c = new THREE.Color();
    people.forEach((w, i) => {
      const r = mulberry32((w.seed * 1e9 | 0) + i * 7919), pick = l => l[(r() * l.length) | 0], cast = CAST[w.fig], shade = (hex, spread, wash = .16) => { c.set(hex); const k = 1 + (r() - .5) * spread, grey = c.r * .21 + c.g * .72 + c.b * .07; return [c.r, c.g, c.b].map(v => lerp(v, grey, wash) * k); };
      const skin = pick(cast.skin), all = [shade(pick(WARDROBE[pick(cast.top)]), .3), shade(pick(WARDROBE[pick(cast.low)]), .3), shade(pick(WARDROBE.skin[skin]), .12, .1), shade(pick(WARDROBE.hair[skin === 'light' ? pick(cast.hair) : cast.hair.includes('grey') && r() < .4 ? 'grey' : 'dark']), .3), shade(pick(WARDROBE.shirt), .15), shade(pick(WARDROBE.shoes), .2)];
      all.forEach((v, j) => { for (let k = 0; k < 3; k++) a[(i * 6 + j) * 4 + k] = Math.min(255, Math.sqrt(v[k]) * 255); a[(i * 6 + j) * 4 + 3] = 255; });
    });
    const t = new THREE.DataTexture(a, 6, people.length); t.needsUpdate = true; return t;
  },
  material(kit, dyes, count) {
    const share = { boneTex: { value: kit.bones }, skinTex: { value: kit.skin }, dyeTex: { value: kit.dye }, wearTex: { value: dyes } };
    const mat = new THREE.MeshLambertMaterial(); mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, share);
      sh.vertexShader = `${POSE_GLSL} attribute vec4 glow; uniform sampler2D wearTex; varying vec2 vSkin; varying vec3 vWear[6]; varying vec4 vGlow;\n` + sh.vertexShader.replace('#include <beginnormal_vertex>', `strike(); vec3 objectNormal = vec3(dot(mX.xyz, normal), dot(mY.xyz, normal), dot(mZ.xyz, normal));
        vSkin = uv; vGlow = vec4((viewMatrix*vec4(glow.xyz, 0.)).xyz, glow.w); for (int i = 0; i < 6; i++) { vec3 c = texture2D(wearTex, vec2((float(i)+.5)/6., (gait.w+.5)/${count.toFixed(1)})).rgb; vWear[i] = c*c; }`).replace('#include <begin_vertex>', POSED);
      sh.fragmentShader = `uniform sampler2D skinTex, dyeTex; varying vec2 vSkin; varying vec3 vWear[6]; varying vec4 vGlow; float sheen;\n` + sh.fragmentShader.replace('#include <map_fragment>', `
        vec3 a = texture2D(dyeTex, vec2(vSkin.x, .5+.5*vSkin.y)).rgb, b = texture2D(dyeTex, vec2(vSkin.x, .5*vSkin.y)).rgb; // .4 is an average thread in the picture
        vec3 worn = a.r*vWear[0] + a.g*vWear[1] + a.b*vWear[2] + b.r*vWear[3] + b.g*vWear[4] + b.b*vWear[5] + max(0., 1.-dot(a+b, vec3(1.)))*.4;
        diffuseColor.rgb = texture2D(skinTex, vSkin).rgb * worn * 2.5; sheen = .25 + .55*a.b + .9*b.r + .6*b.b;`).replace('#include <lights_fragment_end>', `
        // lamps and shop windows after dark: one soft warm light per person, from wherever most of it comes
        reflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb)*vec3(1., .70, .42)*(max(0., dot(normal, vGlow.xyz)) + vGlow.w);
        // skin, hair and leather shine a little in the sun, and every cloth catches skylight at its edges
        vec3 eye = normalize(vViewPosition), sunlit = reflectedLight.directDiffuse/max(diffuseColor.rgb, vec3(.02)); float edge = 1.-saturate(dot(normal, eye));
        reflectedLight.directDiffuse += sunlit*sheen*.16*pow(saturate(dot(normal, normalize(directionalLights[0].direction + eye))), 22.);
        reflectedLight.indirectDiffuse += irradiance*RECIPROCAL_PI*(.012 + .10*edge*edge*edge);
        #include <lights_fragment_end>`);
    };
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = sh => { sh.uniforms.boneTex = share.boneTex; sh.vertexShader = POSE_GLSL + sh.vertexShader.replace('#include <begin_vertex>', `strike(); ${POSED}`); };
    return { mat, depth };
  }
};
/* The dark patch right under a shoe, which no shadow map is fine enough to draw. One soft oval per foot, all in one draw. */
function footShade(count) {
  const mat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); mat.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute float press; varying vec3 vShade;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vShade = vec3(uv*2.-1., press);');
    sh.fragmentShader = 'varying vec3 vShade;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'float off = 1.-smoothstep(.15, 1., length(vShade.xy)); diffuseColor.a = off*vShade.z;');
  };
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, mat, count), press = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage), M = new THREE.Matrix4();
  g.setAttribute('press', press); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.renderOrder = 1; let n = 0;
  return { mesh: m, start() { n = 0; }, put(x, y, z, yaw, wide, long, k) { if (n >= count) return; const c = Math.cos(yaw), s = Math.sin(yaw), e = M.elements; e[0] = c * wide; e[2] = -s * wide; e[8] = s * long; e[10] = c * long; e[5] = 1; e[12] = x; e[13] = y + .008; e[14] = z; m.setMatrixAt(n, M); press.setX(n++, k); }, done() { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = press.needsUpdate = true; } };
}
function cityCrowd(root, count, R, blockX, blockZ) {
  const dress = new Float32Array(count * 4); for (let i = 0; i < count * 4; i++) dress[i] = R();
  // Routes: laps of a block's pavement, crossings that wait for the signal, and strolls across the square
  const folk = CITY.people = []; const spots = [[-24, -14], [24, 14], [-10, 30], [12, -26], [-30, 8], [29, -18], [-20, 34], [17, 35], [-13, -29], [30, 30]];
  for (let i = 0; i < count; i++) {
    const u = R(), w = { v: 1.05 + R() * .7, ph: R() * 6, s: .92 + R() * .16, yaw: 0, x: 0, z: 0, wait: 0, k: i };
    if (u < .56) { const a = blockX[1 + ((R() * 2) | 0)], c = blockZ[(R() * R() * 4) | 0], m = 1.1 + R() * 2.7; w.loop = [[a[0] + m, c[0] + m], [a[1] - m, c[0] + m], [a[1] - m, c[1] - m], [a[0] + m, c[1] - m]]; if (R() < .5) w.loop.reverse(); }
    else if (u < .70) { const z = CITY.zs[(R() * 3) | 0], far = -8.9 + (R() - .5) * 2.6, x0 = -14.5 - R() * 14; w.loop = [[x0, z + far], [-12, z + far], [12, z + far], [15 + R() * 14, z + far], [12, z + far - .8], [-12, z + far - .8]]; w.cross = CITY.zs.indexOf(z); }
    else { w.loop = null; w.to = spots[(R() * spots.length) | 0]; const st = spots[(R() * spots.length) | 0]; w.x = st[0] + (R() - .5) * 6; w.z = st[1] + (R() - .5) * 6; if (R() < .3) w.idle = 4 + R() * 20; }
    if (w.loop) { w.i = (R() * w.loop.length) | 0; const a = w.loop[w.i], b = w.loop[(w.i + 1) % w.loop.length], t = w.cross != null ? 0 : R(); w.x = lerp(a[0], b[0], t); w.z = lerp(a[1], b[1], t); w.i = (w.i + 1) % w.loop.length; }
    w.o = addCyl(w.x, w.z, .32, 0, 1.85, 'a pedestrian'); w.o.person = true; folk.push(w);
  }
  // Looks and habits come from the four numbers drawn above, so the routes stay exactly as they were.
  const total = CAST.reduce((a, c) => a + c.share, 0), crew = CAST.map(() => 0);
  for (const w of folk) {
    const [a, b, c, d] = dress.subarray(w.k * 4, w.k * 4 + 4); let r = a * total; w.fig = CAST.findIndex(c => (r -= c.share) < 0); if (w.fig < 0) w.fig = 0;
    // twins do not start out side by side: take the figure that is rarest nearby instead
    const near = CAST.map(() => 0); for (const o of folk) if (o.k < w.k && Math.hypot(o.x - w.x, o.z - w.z) < 9) near[o.fig]++;
    if (near[w.fig]) { const low = Math.min(...near); w.fig = near.map((n, i) => [n === low ? crew[i] / CAST[i].share : 1e9, i]).sort((p, q) => p[0] - q[0])[0][1]; } crew[w.fig]++;
    w.seed = b; w.stroll = c < .13 ? 1 : 0; w.pause = d < .34 ? 3 : 2; w.chatty = d > .55; w.lod = 2; w.rate = 4.6; if (!w.loop) w.yaw = (c - .5) * 6.28;
    w.wide = .955 + (d * 7 % 1) * .10; w.ox = w.oz = 0; w.clip = w.was = w.pause; w.turn = 1; w.mate = null;
  }
  let sets = null, kit = null, shade = null, gone = false;
  const loading = PEOPLE.load().then(k => {
    const { mat, depth } = PEOPLE.material(k, PEOPLE.dress(folk), count);
    sets = k.figs.map((f, i) => f.lods.map((g, l) => {
      const n = folk.filter(w => w.fig === i).length || 1, m = new THREE.InstancedMesh(g, mat, n), extra = () => new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage), gait = extra(), glow = extra();
      g.setAttribute('gait', gait); g.setAttribute('glow', glow); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = depth; m.frustumCulled = false; m.castShadow = l < 2; m.receiveShadow = true; m.visible = false; m.count = 0; root.add(m); return { m, gait, glow, n: 0 };
    }));
    for (const w of folk) w.rate = 2 * Math.PI / (k.figs[w.fig].stride * w.s); // one stride of the legs covers exactly one stride of pavement
    shade = footShade(count * 2); root.add(shade.mesh); kit = k;
  }).catch(e => { // nobody to be seen, so nobody to fly into either
    PEOPLE.ready = null; gone = true; console.warn('The crowd did not load', e); CITY.people = []; CITY.over = 0;
    for (const list of [OBST, WORLD.store.city?.[0]]) if (list) for (let i = list.length; i--;) if (list[i].person) list.splice(i, 1);
  });
  CITY.ready = Promise.race([loading, new Promise(done => setTimeout(done, 7000))]); // the loading picture waits for this, but not for ever
  // What stands on the pavement, and where the light comes from at night: lamp heads over the kerb, shop windows along the blocks.
  const posts = OBST.filter(o => o.k === 1 && !o.person && o.r < .4 && /lamp|tree|signal/.test(o.name || '')), lights = posts.filter(o => /lamp/.test(o.name)).map(o => { const a = CITY.xs.reduce((p, q) => Math.abs(q - o.cx) < Math.abs(p - o.cx) ? q : p); return [o.cx - Math.sign(o.cx - a) * 1.7, o.cz]; });
  const glowOf = w => {
    let x = 0, y = 0, z = 0, all = 0; const add = (dx, dy, dz, e) => { const l = Math.hypot(dx, dy, dz) || 1; x += dx / l * e; y += dy / l * e; z += dz / l * e; all += e; };
    for (const [lx, lz] of lights) { const dx = lx - w.x, dz = lz - w.z, d = dx * dx + dz * dz; if (d < 260) add(dx, 5.6, dz, 1.5 * (1 + d / 34) ** -1.5); }
    for (const [a0, a1] of blockX) for (const [c0, c1] of blockZ) { // the wall stands CITY.walk metres in from the kerb
      const x0 = a0 + CITY.walk, x1 = a1 - CITY.walk, z0 = c0 + CITY.walk, z1 = c1 - CITY.walk, dx = clamp(w.x, x0, x1) - w.x, dz = clamp(w.z, z0, z1) - w.z, d = Math.hypot(dx, dz); if (d < 26) add(dx, .2, dz, 1.35 / (1 + (d / 3.4) ** 2));
    }
    const k = DAY.lamps; return [x * k, y * k, z * k, (all * .30 + .10) * k];
  };
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), p = new V3(), s = new V3(); let clock = 0;
  const shoes = (w, y) => { // both feet from the same table as the pose
    const at = (clip, u, i) => { const n = GAIT.frames + 1, f = (u - Math.floor(u)) * GAIT.frames, j = Math.floor(f), row = (w.fig * GAIT.clips.length + clip) * n + j, a = row * 8 + i, t = f - j; return lerp(kit.feet[a], kit.feet[a + 8], t); };
    const walk = clamp(w.go, 0, 1), c = Math.cos(w.yaw), sn = Math.sin(w.yaw), u = w.ph / 6.2831853, v = clock * .085 + w.seed * 9;
    for (const side of [0, 4]) { const get = i => walk > .99 ? at(w.stroll, u, side + i) : walk < .01 ? at(w.clip, v, side + i) : lerp(at(w.clip, v, side + i), at(w.stroll, u, side + i), walk); const x = get(0) * w.s, z = get(1) * w.s, k = .62 * clamp(1 - get(3) / .05, 0, 1); if (k > .02) shade.put(w.x + w.ox + x * c + z * sn, y, w.z + w.oz - x * sn + z * c, w.yaw + get(2), .17 * w.s, .37 * w.s, k); }
  };
  return (dt, sig) => {
    if (gone) return;
    clock += dt; let over = false; const alt = D.pos.y, high = renderTier === 'high', reach = high ? 125 : renderTier === 'medium' ? 90 : 65, near0 = high ? 17 : renderTier === 'medium' ? 11 : 7, near1 = high ? 52 : renderTier === 'medium' ? 34 : 22;
    // The drone's lens reaches further than the eye. Whoever it frames is drawn as if that much closer, and in full-screen camera view the rest is left out.
    const full = VIEW.mode === 'fpv' && !VIEW.blend && !VIEW.dbg, zoom = Math.max(1, D.zoomS * (full ? 1 : .3)), L = fpvCam.matrixWorld.elements, spread = Math.tan(42 * DEG) / D.zoomS * 1.12, lit = DAY.lamps > .02;
    if (kit) { for (const f of sets) for (const l of f) l.n = 0; shade.start(); }
    // Make room for each other and for lamp posts: a gentle sideways drift on top of the route, never more than 70 cm.
    for (const w of folk) { w.px = w.pz = 0; if (w.mate && !(w.idle > 0 && w.mate.mate === w)) w.mate = w.meet = null; }
    for (let i = 0; i < count; i++) {
      const w = folk[i], wx = w.x + w.ox, wz = w.z + w.oz;
      for (let j = i + 1; j < count; j++) {
        const o = folk[j], dx = wx - o.x - o.ox; if (dx > 1.2 || dx < -1.2) continue; const dz = wz - o.z - o.oz, d2 = dx * dx + dz * dz; if (d2 > 1.44 || w.mate === o) continue;
        const d = Math.sqrt(d2) + .001, e = (1.2 - d) * 1.5, m = Math.sin(w.yaw) * Math.sin(o.yaw) + Math.cos(w.yaw) * Math.cos(o.yaw) < -.3 ? .9 : 0; // people who meet both step to their right
        w.px += dx / d * e + Math.cos(w.yaw) * m; w.pz += dz / d * e - Math.sin(w.yaw) * m; o.px -= dx / d * e - Math.cos(o.yaw) * m; o.pz -= dz / d * e + Math.sin(o.yaw) * m;
      }
      for (const b of posts) { const dx = wx - b.cx; if (dx > .9 || dx < -.9) continue; const dz = wz - b.cz, d = Math.hypot(dx, dz) + .001; if (d < .9) { const side = Math.cos(w.yaw) * dx - Math.sin(w.yaw) * dz < 0 ? -1 : 1; w.px += dx / d * (.9 - d) * 2 + Math.cos(w.yaw) * side * .8; w.pz += dz / d * (.9 - d) * 2 - Math.sin(w.yaw) * side * .8; } }
    }
    for (const w of folk) {
      let tx, tz, go = 1; if (w.loop) [tx, tz] = w.loop[w.i]; else [tx, tz] = w.to;
      let dx = tx - w.x, dz = tz - w.z, far = Math.hypot(dx, dz);
      if (w.idle > 0) { w.idle -= dt; go = 0; }
      else if (far < .5) { if (w.loop) w.i = (w.i + 1) % w.loop.length; else { w.to = [spots[(Math.random() * spots.length) | 0][0] + (Math.random() - .5) * 8, spots[(Math.random() * spots.length) | 0][1] + (Math.random() - .5) * 8]; if (Math.random() < .35) w.idle = 3 + Math.random() * 14; } }
      if (w.cross != null && Math.abs(Math.abs(w.x) - 12) < .7 && Math.abs(tx) <= 12.1 && Math.sign(tx) !== Math.sign(w.x) && sig[w.cross] !== 'ew') go = 0; // wait at the kerb while the avenue flows
      if (!w.loop) { for (const [ox, oz, r] of [[0, 0, 4.2], [0, 8, 2.4], [0, 24, 6], [22, 6, 3]]) { const ex = w.x - ox, ez = w.z - oz, e = Math.hypot(ex, ez); if (e < r) { dx = ex + -ez * .8; dz = ez + ex * .8; } } } // keep clear of the pad, pilot, fountain and kiosk
      // Two people who both stopped within a few steps of each other close the gap and talk. Nobody gestures at thin air.
      if (w.idle > 0 && !w.loop && w.chatty && !w.mate) for (const o of folk) if (o !== w && o.idle > 0 && !o.loop && !o.mate && Math.hypot(o.x - w.x, o.z - w.z) < 6) { w.mate = o; o.mate = w; w.meet = true; w.idle = o.idle = Math.max(w.idle, o.idle, 12 + w.seed * 14); break; }
      const m = w.mate; if (m && w.meet) { const ex = m.x + m.ox - w.x - w.ox, ez = m.z + m.oz - w.z - w.oz, e = Math.hypot(ex, ez); if (e > 1.12) { dx = ex; dz = ez; go = Math.min(.8, (e - 1.0) * 1.2); w.idle += dt; m.idle += dt; } else w.meet = false; }
      // people step aside from an aircraft at head height
      const ax = w.x - D.pos.x, az = w.z - D.pos.z, near = Math.hypot(ax, az); if (alt < 4 && near < 4.5 && D.airborne) { dx = ax * 3; dz = az * 3; go = 1.7; }
      if (D.airborne && near < 2.6 && alt > 1.5 && alt < 30) over = true;
      const l = Math.hypot(dx, dz) || 1; w.go = lerp(w.go ?? 1, go, Math.min(1, dt * 5)); w.x += dx / l * w.v * w.go * dt; w.z += dz / l * w.v * w.go * dt;
      if (go) w.yaw += wrapPi(Math.atan2(-dx, -dz) - w.yaw) * Math.min(1, dt * 5); else if (m) w.yaw += wrapPi(Math.atan2(w.x + w.ox - m.x - m.ox, w.z + w.oz - m.z - m.oz) - w.yaw) * Math.min(1, dt * 2.5);
      { const push = Math.hypot(w.px, w.pz), k = push > .55 ? .55 / push : 1, back = Math.exp(-dt * (push > .01 ? .15 : .8)); w.ox = w.ox * back + w.px * k * dt; w.oz = w.oz * back + w.pz * k * dt; const o = Math.hypot(w.ox, w.oz); if (o > .7) { w.ox *= .7 / o; w.oz *= .7 / o; } }
      const X = w.x + w.ox, Z = w.z + w.oz; w.ph += dt * w.v * w.go * w.rate; w.o.cx = X; w.o.cz = Z; if (!kit) continue;
      const vx = X - cam.position.x, vz = Z - cam.position.z, ahead = -(vx * cam.matrixWorld.elements[8] + vz * cam.matrixWorld.elements[10]), d2 = vx * vx + vz * vz, rx = X - fpvCam.position.x, rz = Z - fpvCam.position.z, deep = -(rx * L[8] + rz * L[10]) + 1, framed = D.zoomS > 1.05 && deep > 0 && Math.abs(rx * L[0] + rz * L[2]) < deep * spread + 5;
      const lens = framed ? zoom : 1; if (full && D.zoomS > 1.5 && !framed && near > 12) continue; if ((d2 > reach * reach || ahead < -14) && !(framed && near < Math.min(reach * lens, 420))) continue;
      const seen = Math.min(Math.sqrt(d2), Math.hypot(near, alt - 1) / lens), keep = w.lod; w.lod = seen < near0 * (keep === 0 ? 1.1 : 1) ? 0 : seen < near1 * (keep < 2 ? 1.08 : 1) ? 1 : 2;
      // Standing still, one pose melts into the next: talking and listening take turns, or back to the usual one.
      const want = m && !w.meet ? Math.sin(clock * .42 + (w.k < m.k ? w.seed : m.seed) * 9) * (w.k < m.k ? 1 : -1) > 0 ? 4 : 2 : w.pause; if (w.turn < 1) w.turn = Math.min(1, w.turn + dt * 1.4); else if (want !== w.clip) { w.was = w.clip; w.clip = want; w.turn = w.go < .01 ? 0 : 1; }
      const set = sets[w.fig][w.lod], n = set.n++, share = clamp(w.go, 0, 1), y = terrainH(X, Z), breath = clock * .085 + w.seed * 9, melt = share < .01 && w.turn < 1, e = w.turn * w.turn * (3 - 2 * w.turn);
      q.setFromAxisAngle(up, w.yaw); set.m.setMatrixAt(n, M.compose(p.set(X, y, Z), q, s.set(w.s * w.wide, w.s, w.s * w.wide)));
      set.gait.setXYZW(n, kit.row(w.fig, melt ? w.clip : w.stroll, melt ? breath : w.ph / 6.2831853), kit.row(w.fig, melt ? w.was : w.clip, breath), melt ? e : share < .01 ? 0 : share > .99 ? 1 : share, w.k);
      if (lit) set.glow.setXYZW(n, ...glowOf(w)); else if (set.lit) set.glow.setXYZW(n, 0, 0, 0, 0);
      if (w.lod < 2) shoes(w, y);
    }
    if (kit) { for (const f of sets) for (const l of f) { l.m.count = l.n; l.m.visible = l.n > 0; if (l.n) { l.m.instanceMatrix.needsUpdate = l.gait.needsUpdate = true; if (lit || l.lit) l.glow.needsUpdate = true; } if (lit) l.lit = true; else if (l.lit) { l.glow.array.fill(0); l.glow.needsUpdate = true; l.lit = false; } } shade.done(); }
    CITY.over = over ? Math.min(3, CITY.over + dt) : Math.max(0, CITY.over - dt * 2);
  };
}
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

/* ---------- motion effects: rotor-wash dust and spray, sparks, light trails, wind streaks ---------- */
const FX = { n: 380, live: [], acc: 0 };
{
  const N = FX.n, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), tint = new Float32Array(N * 4), size = new Float32Array(N);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('tint', new THREE.BufferAttribute(tint, 4).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('size', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const cloud = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { uPx: glowUniforms.uPx }, transparent: true, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 tint; attribute float size; uniform float uPx; varying vec4 vT; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vT = tint; gl_Position = projectionMatrix*mv; gl_PointSize = clamp(size*uPx*projectionMatrix[1][1]/-mv.z, 1., 96.); }`,
    fragmentShader: `varying vec4 vT; void main(){ float r = max(0., 1. - 2.*length(gl_PointCoord-.5)); float a = r*r*(3.-2.*r); gl_FragColor = vT*a; }`
  }));
  cloud.frustumCulled = false; cloud.renderOrder = 4; scene.add(cloud); FX.cloud = cloud;
  // Particles: additive ones (glow = 1) carry no alpha, dust covers what is behind it.
  FX.emit = (x, y, z, vx, vy, vz, life, s, r, g, b, a, glow = 0, drag = 2.2, grav = 0) => { if (FX.live.length < N) FX.live.push({ x, y, z, vx, vy, vz, t: 0, life, s, r, g, b, a, glow, drag, grav }); };
  FX.burst = (p, yaw, r, color, count = 46) => { // sparks thrown outward from a gate
    const c = new THREE.Color(color).multiplyScalar(2.4), ax = Math.cos(yaw), az = Math.sin(yaw);
    for (let i = 0; i < count; i++) { const a = Math.random() * 6.283, u = Math.cos(a), v = Math.sin(a), sp = 1.6 + Math.random() * 4.2;
      FX.emit(p.x + ax * u * r, p.y + v * r, p.z + az * u * r, ax * u * sp + D.vel.x * .35, v * sp, az * u * sp + D.vel.z * .35, .55 + Math.random() * .75, .10 + Math.random() * .14, c.r, c.g, c.b, .95, 1, 1.9, -2.2); }
  };
  FX.puff = (x, y, z, k, wet) => { // a ring of dust, grass or spray pushed out by the rotors
    const a = Math.random() * 6.283, r = .16 + Math.random() * .3, sp = (1.7 + Math.random() * 2.3) * k, c = wet ? [.62, .74, .80] : Math.random() < .5 ? [.13, .17, .05] : [.36, .33, .23], l = .08 + .92 * waterUniforms.uLight.value;
    FX.emit(x + Math.cos(a) * r, y + .03 + Math.random() * .05, z + Math.sin(a) * r, Math.cos(a) * sp + W.x * .3, .10 + Math.random() * (wet ? .9 : .5) * k, Math.sin(a) * sp + W.z * .3, .5 + Math.random() * .7, wet ? .15 : .24, c[0] * l, c[1] * l, c[2] * l, (wet ? .34 : .13) * k, 0, 2.6, wet ? -2.4 : .1);
  };
  FX.update = dt => {
    const L2 = FX.live; let j = 0;
    for (const p of L2) {
      if ((p.t += dt) >= p.life) continue;
      const f = Math.exp(-p.drag * dt); p.vx *= f; p.vz *= f; p.vy = p.vy * f + p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const u = p.t / p.life, a = p.a * Math.min(1, u * 9) * (1 - u) ** (p.glow ? 1.1 : 1.5), s = p.s * (p.glow ? 1 - .5 * u : 1 + 2.4 * u);
      pos[j * 3] = p.x; pos[j * 3 + 1] = p.y; pos[j * 3 + 2] = p.z; size[j] = s; tint[j * 4] = p.r * a; tint[j * 4 + 1] = p.g * a; tint[j * 4 + 2] = p.b * a; tint[j * 4 + 3] = p.glow ? 0 : a; L2[j++] = p;
    }
    L2.length = j; geo.setDrawRange(0, j); cloud.visible = j > 0;
    if (j) for (const k of ['position', 'tint', 'size']) geo.attributes[k].needsUpdate = true;
  };
}
/* Twin ribbons left by the rear arm lights. Their length follows speed, so a hover stays clean. */
const TRAIL = { n: 56, pts: [[], []], acc: 0, tint: new THREE.Color(0x46c8ff) };
{
  const N = TRAIL.n, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 2 * 2 * 3), col = new Float32Array(N * 2 * 2 * 3), idx = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i < N - 1; i++) { const a = (s * N + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; scene.add(mesh); TRAIL.mesh = mesh;
  const tip = new V3(), side = new V3(), view = new V3();
  TRAIL.reset = () => { TRAIL.pts = [[], []]; mesh.visible = false; };
  TRAIL.update = (dt, eye) => {
    const speed = Math.hypot(D.vel.x, D.vel.z), on = S.trail !== false && D.airborne && !D.crashed && VIEW.mode !== 'fpv' && renderTier !== 'low';
    TRAIL.tint.lerp(D.mode === 'S' ? _trailC.setRGB(1.5, .30, .03) : _trailC.setRGB(.04, .45, 1.4), 1 - Math.exp(-dt * 4));
    TRAIL.level = lerp(TRAIL.level || 0, on ? smoothstep(3.5, 12, speed) : 0, 1 - Math.exp(-dt * 3));
    if (TRAIL.level < .01) { if (mesh.visible) TRAIL.reset(); return; }
    TRAIL.acc += dt; const push = TRAIL.acc > .016; if (push) TRAIL.acc = 0;
    for (let s = 0; s < 2; s++) {
      const P = TRAIL.pts[s]; tip.set(s ? .134 : -.134, -.040, .179); drone.localToWorld(tip);
      if (push || !P.length) { P.unshift(tip.clone()); if (P.length > N) P.pop(); } else P[0].copy(tip);
      for (let i = 0; i < N; i++) {
        const p = P[Math.min(i, P.length - 1)], q = P[Math.min(i + 1, P.length - 1)], o = (s * N + i) * 6, f = i < P.length - 1 ? (1 - i / N) ** 1.8 * TRAIL.level * .40 * smoothstep(.7, 3, eye.distanceTo(p)) : 0;
        side.subVectors(p, q); view.subVectors(eye, p); side.cross(view).normalize().multiplyScalar(.0015 + .008 * f);
        pos[o] = p.x + side.x; pos[o + 1] = p.y + side.y; pos[o + 2] = p.z + side.z; pos[o + 3] = p.x - side.x; pos[o + 4] = p.y - side.y; pos[o + 5] = p.z - side.z;
        for (let k = 0; k < 2; k++) { col[o + k * 3] = TRAIL.tint.r * f; col[o + k * 3 + 1] = TRAIL.tint.g * f; col[o + k * 3 + 2] = TRAIL.tint.b * f; }
      }
    }
    mesh.visible = true; geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  };
}
const _trailC = new THREE.Color();
/* Streaks that show which way the wind blows, and how hard. */
const STREAK = { n: 30, list: [] };
{
  const N = STREAK.n, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), col = new Float32Array(N * 6), random = mulberry32(88);
  for (let i = 0; i < N; i++) STREAK.list.push({ x: (random() - .5) * 20, y: (random() - .4) * 7, z: (random() - .5) * 20, t: random() * 2, life: 1.2 + random() });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; scene.add(mesh); STREAK.mesh = mesh;
  STREAK.update = dt => {
    const show = smoothstep(3.2, 6.5, windSpeed) * (VIEW.mode === 'fpv' ? .4 : 1); mesh.visible = show > .02 && renderTier !== 'low'; if (!mesh.visible) return;
    STREAK.list.forEach((s, i) => {
      s.t += dt; if (s.t > s.life) { s.t = 0; s.x = (Math.random() - .5) * 20 - W.x * .7; s.z = (Math.random() - .5) * 20 - W.z * .7; s.y = (Math.random() - .4) * 7; }
      s.x += W.x * 1.15 * dt; s.z += W.z * 1.15 * dt;
      const x = D.pos.x + s.x, z = D.pos.z + s.z, y = Math.max(D.pos.y + s.y + .12 * Math.sin(s.t * 3 + i), groundAt(x, z) + .3), o = i * 6, a = Math.sin(Math.PI * s.t / s.life) * .13 * show;
      pos.set([x, y, z, x - W.x * .16, y - .02, z - W.z * .16], o); col.set([a, a, a, 0, 0, 0], o);
    });
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  };
}

/* ---------- pilot (you): a person holding the remote whose head and shoulders follow the drone ----------
   Faces −Z. Units: metres, feet at y = 0. The figure is a MakeHuman body (CC0) posed and dressed in Blender; see game/people/pack_people.py. */
// Bake rigid details in local coordinates while retaining each independently animated pivot.
function batchRigid(root, skip = []) {
  const buckets = new Map();
  function visit(parent, transform) {
    for (const child of parent.children) {
      if (skip.includes(child) || child.isSprite) continue;
      child.updateMatrix();
      const local = transform.clone().multiply(child.matrix);
      if (child.isMesh) {
        const key = child.material.uuid + child.castShadow;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push([child, local]);
      } else visit(child, local);
    }
  }
  visit(root, new THREE.Matrix4());
  for (const parts of buckets.values()) {
    if (parts.length < 2) continue;
    const src = parts[0][0];
    const combined = new THREE.Mesh(mergeGeos(parts.map(([m, transform]) => {
      m.removeFromParent();
      return m.geometry.clone().applyMatrix4(transform);
    })), src.material);
    combined.castShadow = src.castShadow;
    combined.receiveShadow = src.receiveShadow;
    root.add(combined);
  }
}
const pilot = new THREE.Group();
// Torso and head are bones, so turning them bends the jacket and the neck instead of rotating a block.
const PIL = { torso: new THREE.Bone(), head: new THREE.Bone(), screen: null, yaw: 0, pit: 0.1, sticks: [] };
{
  const HIP = new V3(0, .95, 0), T = PIL.torso, H = PIL.head, hips = new THREE.Bone(), body = new THREE.Group(), at = a => new V3(...a); body.position.y = .013; pilot.add(body); // he stands on the mat, not in it
  T.position.copy(HIP); H.position.set(0, .585, -.012); body.add(hips, T); T.add(H);
  const mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const M = (color, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

  // the remote in his hands: sticks and picture move, the rest is part of the model. Millimetres, origin on the face.
  const R = new THREE.Group(); R.position.set(0, 1.165, -.335).sub(HIP); R.rotation.x = 26 * DEG; // the place and tilt he was posed with
  R.scale.setScalar(.001); T.add(R);
  const steel = M(0x9a9fa5, .32, { metalness: .85 }), rubber = M(0x17181a, .8), turned = new THREE.LatheGeometry([[3.15, 13.6], [2.5, 14.4], [2.15, 15.2], [2.15, 20], [3.3, 23], [4, 23.2]].map(([r, y]) => new THREE.Vector2(r, y)), 10), sleeve = new THREE.LatheGeometry([[0, 23.1], [4, 23.2], [4.65, 25.3], [4.75, 29.3], [4.2, 29.9], [3.2, 31.6], [0, 31.2]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  for (const s of [-1, 1]) {
    const stick = new THREE.Group(); stick.position.set(s * 45.7, -8.8, -25.2); R.add(stick); mesh(turned, steel, stick); mesh(sleeve, rubber, stick); // it pivots at the middle of the dome
    PIL.sticks.push({ stick, thumb: new THREE.Bone(), base: new V3(), reach: new V3(0, 0, -.05), s });
  }
  PIL.screen = mesh(new THREE.PlaneGeometry(150, 67.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9cc4e8 }), R, 0, 1.6, -96); PIL.screen.castShadow = PIL.screen.receiveShadow = false;

  // Camera bag at his feet: a soft padded shoulder bag that sags where nothing holds it up, with zips, a front pocket and a webbing strap.
  const bag = new THREE.Group(); bag.position.set(.52, 0, .1); bag.rotation.y = .5; body.add(bag);
  {
    const cloth = canvasTex(256, 256, (g, w, h) => { // canvas weave, a piped seam round every panel and a row of stitches inside it
      g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const v = ((x + y) / 4 & 1 ? 196 : 176) + Math.sin(x * 12.98 + y * 78.2) * 14 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 3, 3); }
      g.lineWidth = 5; g.strokeStyle = '#8b8b8b'; g.strokeRect(6, 6, w - 12, h - 12); g.lineWidth = 2; g.strokeStyle = '#555'; g.strokeRect(10, 10, w - 20, h - 20); g.setLineDash([7, 4]); g.strokeStyle = '#efefef'; g.strokeRect(17, 17, w - 34, h - 34);
    }, { srgb: false }), weave = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#aaa'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) { g.fillStyle = y / 4 & 1 ? '#c4c4c4' : '#8e8e8e'; g.fillRect(0, y, w, 3); } g.fillStyle = '#666'; g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h); }, { srgb: false });
    const pack = M(0x4a5157, .93, { map: cloth, bumpMap: cloth, bumpScale: 1.4 }), webbing = M(0x3a3c40, .9, { map: weave, bumpMap: weave, bumpScale: 1, side: THREE.DoubleSide }), zip = M(0x1a1b1d, .55), pull = M(0x9da1a6, .35, { metalness: .85 });
    // a box with rounded, slightly blown-out sides; the top hangs a little in the middle
    const soft = (w, h, d, sag, bulge, n = 12) => { const g = new THREE.BoxGeometry(2, 2, 2, n, Math.ceil(n * .7), Math.ceil(n * .7)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const X = x * Math.sqrt(1 - .16 * y * y - .16 * z * z + .03 * y * y * z * z), Y = y * Math.sqrt(1 - .16 * x * x - .16 * z * z), Z = z * Math.sqrt(1 - .16 * x * x - .16 * y * y), low = y < 0 ? -y : 0; p.setXYZ(i, X * w / 2 * (1 + bulge * .4 * (1 - y * y) * (1 - z * z)) * (1 + .03 * low), Math.max(-h / 2 * .93, Y * h / 2 - (y > 0 ? sag * (1 - x * x) * y : 0) + .003 * Math.sin(x * 7 + z * 4) * (y > .3 ? 1 : 0)), Z * d / 2 * (1 + bulge * (1 - x * x) * (1 - y * y)) * (1 + .05 * low)); } g.computeVertexNormals(); return g; };
    mesh(soft(.37, .205, .2, .014, .10), pack, bag, 0, .096, 0); mesh(soft(.27, .125, .06, .006, .16, 8), pack, bag, 0, .073, .104); for (const s of [-1, 1]) mesh(soft(.05, .115, .14, .006, .12, 6), pack, bag, s * .183, .068, 0);
    const line = (pts, r, m, n = 28) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(at)), n, r, 5), m, bag);
    line([[-.165, .15, -.05], [-.17, .153, .03], [-.13, .155, .094], [0, .156, .106], [.13, .155, .094], [.17, .153, .03], [.165, .15, -.05]], .0042, zip, 40); line([[-.115, .118, .124], [0, .121, .139], [.115, .118, .124]], .0036, zip);
    // zip pulls: a slider and a short cord loop
    for (const [x, y, z, a] of [[.118, .154, .101, .5], [.06, .119, .139, .15]]) { const q = mesh(new THREE.BoxGeometry(.012, .008, .006), pull, bag, x, y, z); q.rotation.y = a; const c = mesh(new THREE.BoxGeometry(.005, .026, .0025), webbing, bag, x + .002, y - .017, z + .005); c.rotation.set(.18, a, .12); }
    const strap = (pts, wide, n, thick = .0022) => { // a flat band that lies on what is under it
      const c = new THREE.CatmullRomCurve3(pts.map(at)), P = [], U = [], I = [], up = new V3(), side = new V3(), out = new V3(), p = new V3(), d = new V3();
      for (let i = 0; i <= n; i++) { c.getPoint(i / n, p); c.getTangent(i / n, d); out.set(p.x * .55, p.y - .09, p.z).normalize(); if (p.y < .02) out.set(0, 1, 0); side.crossVectors(d, out).normalize().multiplyScalar(wide / 2); up.crossVectors(side, d).normalize().multiplyScalar(thick); for (const [s, t, u] of [[-1, 0, 0], [-1, 1, .02], [1, 1, .98], [1, 0, 1], [-1, 0, 0]]) { P.push(p.x + side.x * s + up.x * t, p.y + side.y * s + up.y * t, p.z + side.z * s + up.z * t); U.push(u, i / n * c.getLength() / wide * .5); } if (i) for (let k = 0; k < 4; k++) { const a = i * 5 + k; I.push(a - 5, a - 4, a, a, a - 4, a + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return mesh(g.toNonIndexed(), webbing, bag);
    };
    strap([[-.196, .128, -.02], [-.21, .17, -.005], [-.165, .206, .035], [-.09, .203, .09], [-.02, .155, .15], [.05, .075, .178], [.11, .018, .186], [.185, .006, .165], [.24, .006, .10], [.236, .035, .03], [.212, .09, -.01], [.196, .128, -.02]], .036, 64);
    strap([[-.066, .188, 0], [-.058, .214, 0], [-.03, .228, .004], [.03, .228, .004], [.058, .214, 0], [.066, .188, 0]], .024, 18);
    for (const s of [-1, 1]) { const ring = mesh(new THREE.TorusGeometry(.0125, .0021, 6, 14), pull, bag, s * .199, .122, -.02); ring.rotation.y = Math.PI / 2; ring.scale.y = .8; }
    batchRigid(bag);
  }
  const ground = footShade(3); ground.start(); ground.put(.52, .003, .1, .5, .56, .40, .72); ground.done(); body.add(ground.mesh); // the dark line under bag and shoes

  // The figure. It is fetched on the side: the first screen does not wait, and if a file never arrives the simulator simply has no pilot.
  Promise.all([unpackFile('files/pilot.d7f6cc9e86.m3d'), picture('files/pilot.7bc5c6f577.webp'), picture('files/pilot-nr.bc3bba1565.webp')]).then(async ([raw, picture, relief]) => {
    const { head: file, geometry } = skinReader(raw), parts = [];
    picture.colorSpace = THREE.SRGBColorSpace; picture.anisotropy = relief.anisotropy = Math.min(4, MAX_ANISO);
    // Hips and legs stand still, the torso turns with arms and remote, then the head, then one bone in each thumb. Bind them in the pose he was made in, whatever he is doing by now.
    const pose = [T, H].map(b => [b, b.position.clone(), b.quaternion.clone()]); T.position.copy(HIP); T.quaternion.identity(); H.quaternion.identity(); H.position.copy(at(file.neck)).sub(HIP); pose[1][1].copy(H.position);
    for (const p of PIL.sticks) { const f = file.thumbs[p.s < 0 ? 'L' : 'R']; p.base.copy(at(f.mcp)).sub(HIP); p.thumb.position.copy(p.base); p.thumb.quaternion.identity(); p.reach.copy(at(f.tip)).sub(at(f.mcp)); T.add(p.thumb); }
    pilot.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton([hips, T, H, PIL.sticks[1].thumb, PIL.sticks[0].thumb]);
    const dressed = (part, material) => {
      const g = geometry(part), { B, W } = g.userData; g.userData = {}; g.setAttribute('skinIndex', new THREE.BufferAttribute(B, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true));
      const o = new THREE.SkinnedMesh(g, material); o.visible = false; body.add(o); o.updateMatrixWorld(true); o.bind(skeleton); o.boundingSphere = new THREE.Sphere(new V3(0, .9, 0), 1.3); o.castShadow = o.receiveShadow = true; parts.push(o); return o;
    };
    // red and green hold the slope of every seam and fold, blue holds how matt the surface is
    const cloth = new THREE.MeshStandardMaterial({ map: picture, normalMap: relief, roughness: 1, side: THREE.DoubleSide });
    cloth.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'vec3 relief = texture2D(normalMap, vNormalMapUv).xyz; float roughnessFactor = relief.b;').replace('#include <normal_fragment_maps>', 'vec2 slope = relief.xy*2.-1.; normal = normalize(tbn * vec3(slope, sqrt(max(.05, 1.-dot(slope, slope)))));'); };
    dressed(file.body, cloth);
    dressed(file.lens, new THREE.MeshPhysicalMaterial({ color: 0x0b0d10, roughness: .07, metalness: .2, clearcoat: 1, side: THREE.DoubleSide })).receiveShadow = false;
    for (const [b, p, q] of pose) { b.position.copy(p); b.quaternion.copy(q); }
    ground.start(); ground.put(.52, .003, .1, .5, .56, .40, .72); for (const [x, z, yaw, wide, long] of file.feet) ground.put(x, .003, z, yaw, wide * 1.75, long * 1.45, .85); ground.done();
    await PIPE.compile(scene, cam).catch(() => {}); // linked before he is shown, so nothing stutters
    for (const o of parts) o.visible = true; renderer.shadowMap.needsUpdate = true;
  }).catch(e => console.warn('The pilot did not load', e));
  pilot.position.copy(PILOT); scene.add(pilot);
}
const _pe = new V3(), _tip = new V3(), _dir = new V3();
function updatePilot(dt, t) {
  pilot.visible = VIEW.mode !== 'pilot' || !APP.started || APP.paused && !APP.started;
  const dx = D.pos.x - PILOT.x, dz = D.pos.z - PILOT.z, dy = D.pos.y - (PILOT.y + 1.66);
  const yaw = clamp(Math.atan2(-dx, -dz), -2.3, 2.3), pit = clamp(Math.atan2(dy, Math.max(0.5, Math.hypot(dx, dz))), -0.55, 1.15);
  const k = 1 - Math.exp(-dt * 5);
  PIL.yaw += (yaw - PIL.yaw) * k; PIL.pit += (pit - PIL.pit) * k;
  PIL.torso.rotation.y = PIL.yaw * 0.4; PIL.torso.position.y = 0.95 + Math.sin(t * 1.4) * 0.0025;
  PIL.torso.rotation.x = -.036 + .008*Math.sin(t*1.4) + .05*PIL.pit;
  PIL.torso.rotation.z = .009*Math.sin(t*.69);
  for (const { stick, thumb, base, reach, s } of PIL.sticks) {
    const x = s < 0 ? STK.lx : STK.rx, y = s < 0 ? STK.ly : STK.ry;
    stick.rotation.set(-y * .46, 0, -x * .46);
    // the thumb pad rides on the crown, 32 mm above the pivot: the thumb turns toward it and stretches the last bit
    _pe.set(0, .032, 0); _tip.copy(_pe).applyQuaternion(stick.quaternion).sub(_pe).applyQuaternion(stick.parent.quaternion).add(reach);
    thumb.quaternion.setFromUnitVectors(_pe.copy(reach).normalize(), _dir.copy(_tip).normalize());
    thumb.position.copy(base).add(_tip).sub(_pe.copy(reach).applyQuaternion(thumb.quaternion));
  }
  PIL.head.rotation.set(PIL.pit * 0.81, PIL.yaw * 0.6, -.025*PIL.yaw, 'YXZ');
}
/* ---------- lesson course objects (rings, zones, pylons) ----------
   Colours are light, not paint: values above 1 glow through the lens. */
const GLOW = { live: [.02, .62, 1.55], done: [.12, 1.25, .42], later: [.22, .42, .52] };
const COURSE = { items: [], next: 0, group: new THREE.Group(), rings: new THREE.Group() };
scene.add(COURSE.group); COURSE.group.add(COURSE.rings);
{ // chevrons that flow from the aircraft to the next target
  const sh = new THREE.Shape(); sh.moveTo(-.5, -.36); sh.lineTo(0, .18); sh.lineTo(.5, -.36); sh.lineTo(.5, -.08); sh.lineTo(0, .46); sh.lineTo(-.5, -.08); sh.closePath();
  const geo = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 16);
  mesh.setColorAt(0, new THREE.Color(0)); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3; COURSE.group.add(mesh); COURSE.guide = mesh;
}
const _g0 = new V3(), _g1 = new V3(), _g2 = new V3(), _g3 = new V3(), _gm = new THREE.Object3D(), _gc = new THREE.Color();
function updateGuide(t, it) {
  const mesh = COURSE.guide, show = it && S.guide !== false && D.airborne && !D.crashed && !D.auto && !it.def.manual;
  if (show) _g2.set(it.def.x, it.def.type === 'pad' ? groundAt(it.def.x, it.def.z) + .6 : it.def.y, it.def.z);
  const dist = show ? _g2.distanceTo(D.pos) : 0; mesh.visible = !!show && dist > 4.5; if (!mesh.visible) return;
  // Leave along the current motion, bend toward the target.
  _g0.copy(D.pos).addScaledVector(D.vel, .22); _g0.y -= .12;
  _g1.copy(_g0).lerp(_g2, .45); _g1.y = Math.max(_g1.y, Math.min(_g0.y, _g2.y) + .3) + dist * .02; _g1.addScaledVector(D.vel, .3);
  const n = mesh.count = Math.min(16, Math.max(5, Math.round(dist / 1.9)));
  for (let i = 0; i < n; i++) {
    const u = (i + (t * 1.5) % 1) / n, v = 1 - u;
    _g3.set(0, 0, 0).addScaledVector(_g0, v * v).addScaledVector(_g1, 2 * v * u).addScaledVector(_g2, u * u);
    _gm.position.copy(_g3); _g3.set(0, 0, 0).addScaledVector(_g0, -2 * v).addScaledVector(_g1, 2 * v - 2 * u).addScaledVector(_g2, 2 * u).add(_gm.position);
    _gm.lookAt(_g3); _gm.rotateY(Math.PI); const s = .34 + .012 * dist; _gm.scale.set(s, s, s); _gm.updateMatrix(); mesh.setMatrixAt(i, _gm.matrix);
    const a = Math.sin(Math.PI * u) * .8 * smoothstep(0, .12, u); mesh.setColorAt(i, _gc.setRGB(.02 * a, .52 * a, 1.25 * a));
  }
  mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
}
function labelSprite(text, color = '#3fd0ff') {
  const t = canvasTex(128, 128, (g, w, h) => { g.fillStyle = 'rgba(5,10,14,.75)'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill(); g.strokeStyle = color; g.lineWidth = 6; g.stroke(); g.fillStyle = '#fff'; g.font = '700 64px Manrope, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 68); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: new THREE.Color(1.9, 1.9, 1.9), depthTest: false, transparent: true })); s.scale.set(1.3, 1.3, 1); s.renderOrder = 5; return s;
}
function setCourse(defs = []) {
  for (const it of COURSE.items) {
    it.obj.traverse(o => {
      if (!o.isSprite) o.geometry?.dispose();
      if (o.material !== it.mat) { o.material?.map?.dispose(); o.material?.dispose(); }
    });
    it.mat.dispose();
  }
  COURSE.rings.clear(); COURSE.items = []; COURSE.next = 0; COURSE.guide.visible = false;
  defs.forEach((d, i) => {
    const g = new THREE.Group(); const base = groundAt(d.x, d.z);
    const mat = new THREE.MeshBasicMaterial({ color: 0x3fd0ff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    if (d.type === 'ring') {
      const r = d.r || 2.2;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.085, 10, 72), mat); ring.position.set(d.x, d.y, d.z); ring.rotation.y = -(d.yaw || 0); g.add(ring);
      // a broken outer band turns around the live gate
      const arcs = mergeGeos(Array.from({ length: 6 }, (_, k) => new THREE.RingGeometry(r + .26, r + .36, 12, 1, k * Math.PI / 3, Math.PI / 5)));
      const spin = new THREE.Mesh(arcs, mat); ring.add(spin); g.userData = { ring, spin };
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, Math.max(0.1, d.y - r - base), 6), new THREE.MeshBasicMaterial({ color: 0x3fd0ff, transparent: true, opacity: 0.35 }));
      pole.position.set(d.x, base + (d.y - r - base) / 2, d.z); g.add(pole); pole.userData.pole = true;
      const lab = labelSprite(d.label || String(i + 1)); lab.position.set(d.x, d.y + r + 0.9, d.z); g.add(lab);
    } else if (d.type === 'zone') {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(d.r, d.r, d.hy * 2, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0x3fd0ff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
      cyl.position.set(d.x, d.y, d.z); g.add(cyl);
      for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.05, 6, 64), mat); r.rotation.x = Math.PI / 2; r.position.set(d.x, d.y + s * d.hy, d.z); g.add(r); }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, d.y - d.hy - base, 6), mat); pole.position.set(d.x, base + (d.y - d.hy - base) / 2, d.z); g.add(pole);
      if (Math.hypot(d.x,d.z) > 1.5) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.75, 16), new THREE.MeshStandardMaterial({ color: 0xff6a13, roughness: 0.5 })); cone.position.set(d.x, base + 0.37, d.z); cone.castShadow = true; g.add(cone);
      } else g.remove(pole);
      if (d.label) { const lab = labelSprite(d.label); lab.position.set(d.x, d.y + d.hy + 0.9, d.z); g.add(lab); }
    } else if (d.type === 'car') { // a marker that rides above a vehicle
      const r = new THREE.Mesh(new THREE.TorusGeometry(2.7, .07, 6, 48), mat); r.rotation.x = Math.PI / 2; r.position.y = .25; g.add(r);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(.42, .8, 4), mat); tip.rotation.x = Math.PI; tip.position.y = 3.6; g.add(tip);
    } else if (d.type === 'pad') {
      const r = new THREE.Mesh(new THREE.TorusGeometry(d.r || 1.2, 0.05, 6, 64), mat); r.rotation.x = Math.PI / 2; r.position.set(d.x, base + 0.1, d.z); g.add(r);
      const lab = labelSprite(d.label || 'H'); lab.position.set(d.x, base + 2.2, d.z); g.add(lab);
    }
    COURSE.rings.add(g);
    COURSE.items.push({ def: d, obj: g, mat, done: false, pop: 0 });
  });
}
function itemReached(it) {
  const d = it.def, p = D.pos;
  if (d.type === 'ring' && d.through) {
    // Credit a pass across the opening, even between two long frames.
    const dx = p.x - d.x, dz = p.z - d.z, sin = Math.sin(d.yaw), cos = Math.cos(d.yaw);
    const depth = dx * sin - dz * cos, last = it.depth;
    it.depth = depth;
    return (Math.abs(depth) < .1 || last * depth <= 0) && Math.hypot(dx * cos + dz * sin, p.y - d.y) < d.r * .92;
  }
  if (d.type === 'ring') return p.distanceTo(_tmpV.set(d.x, d.y, d.z)) < (d.r || 2.2) * 0.92;
  if (d.type === 'zone') return Math.hypot(p.x - d.x, p.z - d.z) < d.r && Math.abs(p.y - d.y) < d.hy;
  if (d.type === 'pad') return !D.airborne && Math.hypot(p.x - d.x, p.z - d.z) < (d.r || 1.2);
  return false;
}
const _tmpV = new V3();
// The three camera zones share a vertical axis. Hide the poles and
// translucent cylinders once aligned so the pilot can see the subject.
function framingWall(d) { return d.photo && padDist(d.x, d.z) < d.r; }
function updateCourse(t, auto = true, dt = 0) {
  COURSE.items.forEach((it, i) => {
    const cur = i === COURSE.next, { ring, spin } = it.obj.userData;
    if (it.def.photo) it.obj.visible = cur && !framingWall(it.def);
    if (it.done) it.pop = Math.min(1, it.pop + dt * 1.7);
    it.mat.color.setRGB(...(it.done ? GLOW.done : cur ? GLOW.live : GLOW.later));
    // Only the live gate and the one after it compete for attention.
    it.mat.opacity = it.done ? lerp(1, .05, 1 - (1 - it.pop) ** 3) : cur ? 0.8 + 0.2 * Math.sin(t * 5) : i === COURSE.next + 1 ? 0.24 : 0.07;
    if (ring) { spin.visible = cur && !it.done; spin.rotation.z = t * .7; const s = it.done ? 1 + .55 * Math.sin(Math.PI * Math.min(1, it.pop * 1.25)) * (1 - it.pop) : cur ? 1 + .018 * Math.sin(t * 5) : 1; ring.scale.set(s, s, 1); }
    it.obj.children.forEach(c => { if (c.userData.pole) c.material.opacity = it.done ? 0 : cur ? .30 : i === COURSE.next + 1 ? .10 : 0; if (c.isSprite) { c.visible = !it.done; c.material.opacity = cur ? 1 : i === COURSE.next + 1 ? .55 : .18; } });
  });
  updateGuide(t, auto ? COURSE.items[COURSE.next] : null);
  if (!auto) return;
  const it = COURSE.items[COURSE.next];
  if (it && !it.def.manual && itemReached(it)) targetReached(it);
}
function targetReached(it) {
  it.done = true; it.pop = 0; COURSE.next++;
  sfx.gate(COURSE.next); UI.pulse('ok'); UI.rumble(.1, .55, 90);
  if (it.def.type === 'ring') FX.burst(it.def, it.def.yaw || 0, it.def.r || 2.2, 0x6fe8ff);
  else FX.burst({ x: it.def.x, y: it.def.y ?? groundAt(it.def.x, it.def.z) + .4, z: it.def.z }, D.yaw, .8, 0x7dffb2, 30);
}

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

/* ---------- aircraft state ---------- */
const D = {
  pos: new V3(0, CONTACT, 0), vel: new V3(), yaw: 0, yawRate: 0, tilt: new THREE.Vector2(),
  tiltV: new THREE.Vector2(), acc: new V3(), mot: [0, 0, 0, 0], liftLag: 1, wash: 0, vCmd: 0, impact: 0, zoomS: 1,
  motors: false, airborne: false, rpm: 0, spool: 0, mode: 'N', gps: true,
  battery: 100, flightTime: 0, home: new V3(), homeSet: false,
  gimbal: 0, gimbalRate: 0, zoom: 1, auto: null, hold: null, altHold: null,
  crashed: false, crashT: 0, crashReason: '', spin: new V3(), crashRot: new THREE.Euler(),
  downT: 0, stopProg: 0, cscT: 0, cscProg: 0, cscFired: false, cscCut: false, needCenter: false, centerToastT: 0, locked: false,
  agl: 0, braking: false, apasBypass: false, bypassSide: 1, altLimit: false, windSat: false, overWater: false, yawStep: 0, sats: 20,
  lowBatPrompt: 0, lowBatT: -1, rthPrompt: null, pauseT: 0, pauseAge: 0, pauseNeutral: false, video: false, recT: 0, landedAt: null,
  radar: new Array(8).fill(Infinity), radarUp: Infinity, radarDown: Infinity
};
const CSC_ASSIST = { active: false, t: 0, fired: false, keyT: 0, keyFired: false };
function resetDrone(o = {}) {
  if (VIEW.clean) setCleanView(false);
  clearFlightInputs(); dismissFlightPop();
  VIEW.blend = null; VIEW.op = CHASE.pitch; VIEW.oy = 0; VIEW.dist = CHASE.dist; VIEW.pz = 1;
  APP.rcOverride = null; APP.photoReq = false; VIEW.cameraRemote = false;
  if (D.rec) stopRec();
  const x = o.x ?? SPOT.x, z = o.z ?? SPOT.z;
  D.pos.set(x, groundAt(x, z) + CONTACT + (o.alt || 0), z); D.vel.set(0, 0, 0); D.tilt.set(0, 0);
  D.tiltV.set(0, 0); D.acc.set(0, 0, 0); D.mot.fill(o.alt ? .55 : 0); D.liftLag = 1; D.wash = 0; D.vCmd = 0; D.impact = 0; D.zoomS = 1;
  FX.live.length = 0; TRAIL.reset(); poseFold(0); DR.dark = false;
  D.yaw = o.yaw ?? 0; D.yawRate = 0; D.mode = o.mode || 'N'; D.gps = o.gps ?? true;
  D.airborne = !!o.alt; D.motors = !!o.alt; D.rpm = o.alt ? 0.55 : 0; D.spool = o.alt ? 1 : 0;
  D.battery = o.battery ?? 100; D.flightTime = 0; D.home.set(SPOT.x, groundAt(SPOT.x, SPOT.z) + CONTACT, SPOT.z); D.homeSet = !!o.alt && D.gps;
  D.gimbalTarget = null; D.gimbal = o.gimbal ?? 0; D.zoom = 1; $$('#zoom button').forEach(b => { b.classList.toggle('on', +b.dataset.z === 1); b.setAttribute('aria-pressed', +b.dataset.z === 1); });
  D.auto = null; D.hold = null; D.altHold = null;
  D.crashed = false; D.crashT = 0; D.crashRot.set(0, 0, 0);
  D.downT = 0; D.stopProg = 0; D.cscT = 0; D.cscProg = 0; D.cscFired = false; D.cscCut = false; D.needCenter = false; D.centerToastT = 0;
  D.braking = false; D.apasBypass = false; D.overWater = false;
  D.locked = !!o.locked; D.lowBatPrompt = 0; D.lowBatT = -1; D.rthPrompt = null;
  D.landedAt = null; D.pauseT = 0; D.pauseAge = 0; D.pauseNeutral = false; D.video = false; D.recT = 0; D.sats = D.gps ? 20 : 0;
  D.radar.fill(Infinity); D.radarUp = Infinity; D.radarDown = Infinity;
  CSC_ASSIST.active = false; CSC_ASSIST.t = 0; CSC_ASSIST.fired = false; CSC_ASSIST.keyT = 0; CSC_ASSIST.keyFired = false;
  modalClose?.();
}

/* =====================================================================
   FLIGHT — inputs, stick modes, flight controller and physics
   Speeds from the Mavic 3 spec sheet (sea level, no wind).
   ===================================================================== */
// kv: velocity loop gain. wn: attitude bandwidth (rad/s), the airframe has inertia and eases into a lean.
// rate: lean rate limit. aup/adn: vertical acceleration (m/s²). top: stopping a climb, which gravity helps. brk: how hard GPS leans back to stop.
const MODES = {
  C: { name: 'Cine', vmax: 5, vlat: 5, up: 1, down: 1, vup: 1, vdn: 1, yaw: 30, yawAcc: 90, tilt: 25, kv: 0.9, wn: 7.5, rate: 60, aup: 1.7, adn: 1.5, top: 2.6, brk: 3.6 },
  N: { name: 'Normal', vmax: 15, vlat: 15, up: 6, down: 6, vup: 6, vdn: 6, yaw: 80, yawAcc: 240, tilt: 30, kv: 1.7, wn: 13, rate: 170, aup: 4.6, adn: 3.9, top: 7, brk: 5.3 },
  S: { name: 'Sport', vmax: 21, vlat: 21, up: 8, down: 6, vup: 8, vdn: 6, yaw: 150, yawAcc: 480, tilt: 35, kv: 2.4, wn: 17, rate: 230, aup: 6.4, adn: 4.8, top: 8, brk: 5.0 }
};
/* ---------- physical sticks: keyboard + gamepad + on-screen ---------- */
const keys = new Set();
const KB = { lx: 0, ly: 0, rx: 0, ry: 0 };
const GP = { lx: 0, ly: 0, rx: 0, ry: 0, connected: false, id: '', axes: [], btn: [], lt: 0, rt: 0 };
const PTR = { L: { x: 0, y: 0, on: false }, R: { x: 0, y: 0, on: false } };
const STK = { lx: 0, ly: 0, rx: 0, ry: 0 };
let INP = { thr: 0, yaw: 0, pit: 0, rol: 0 };
function kbSticks(dt) {
  const k = c => keys.has(c) || screenKeys.has(c) ? 1 : 0;
  const fine = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 0.35 : 1;
  const T = { ly: k('KeyW') - k('KeyS'), lx: k('KeyD') - k('KeyA'), ry: (k('ArrowUp') || k('KeyI')) - (k('ArrowDown') || k('KeyK')), rx: (k('ArrowRight') || k('KeyL')) - (k('ArrowLeft') || k('KeyJ')) };
  for (const a in T) {
    const tgt = T[a] * fine, v = KB[a];
    // Digital inputs ease in, but releasing must immediately command neutral.
    // The flight model supplies the actual braking distance and momentum.
    const start = v*tgt < 0 ? 0 : v;
    const rate = 3.2 * (S.sensitivity / 100) ** 1.8;
    KB[a] = Math.abs(tgt) <= Math.abs(start) ? tgt : start + clamp(tgt-start, -rate*dt, rate*dt);
  }
}
// In menus the pad works like a keyboard: up and down move, left and right change a slider or list, A presses, B goes back.
function padMenu(edge) {
  const box = !$('#modal').hidden ? $('#modal') : APP.panel ? $('#panel') : $('#places').open ? $('#places') : $('#training').open ? $('#training') : !$('#menu').hidden ? $('#menu') : null; if (!box) return;
  const stops = [...box.querySelectorAll('button,a[href],input,select')].filter(x => !x.disabled && x.offsetParent && (box !== $('#menu') || !x.closest('dialog'))), at = stops.indexOf(document.activeElement), on = stops[at];
  const side = edge(14) ? -1 : edge(15) ? 1 : 0, move = edge(12) ? -1 : edge(13) ? 1 : 0;
  if (side && (on?.type === 'range' || on?.tagName === 'SELECT')) {
    if (on.type === 'range') on[side < 0 ? 'stepDown' : 'stepUp'](); else on.selectedIndex = clamp(on.selectedIndex + side, 0, on.options.length - 1);
    on.dispatchEvent(new Event(on.type === 'range' ? 'input' : 'change', { bubbles: true }));
  } else if (side || move) {
    const next = stops[at < 0 ? 0 : (at + (side || move) + stops.length) % stops.length]; next?.focus({ focusVisible: true }); next?.scrollIntoView({ block: 'nearest' });
  } else if (edge(0)) { if (on) on.click(); else (box.querySelector('.primary:not([hidden]):not(:disabled)') || stops[0])?.focus({ focusVisible: true }); }
  else if (edge(1)) { if (box === $('#panel')) closePanel(); else if (box.tagName === 'DIALOG') box.close(); else if (box === $('#menu') && !$('#btnResume').hidden) closeMenu(); }
}
let gpPrev = [];
function pollGamepad() {
  let pads = []; try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { }
  let p = null; for (const g of pads) if (g && g.connected) { p = g; break; }
  if (GP.connected && (!p || p.index !== GP.pad.index || p.id !== GP.id)) {
    holdCancel('to', 'gamepad'); holdCancel('rth', 'gamepad');
    gpPrev = []; GP.pad = null; GP.connected = false;
    GP.lx = GP.ly = GP.rx = GP.ry = GP.lt = GP.rt = 0;
    if (COACH.active) renderCoach();
  }
  if (!p) return;
  const joined = !GP.connected;
  GP.connected = true; GP.pad = p; GP.id = p.id; GP.axes = Array.from(p.axes);
  for (const a of ['lx', 'ly', 'rx', 'ry']) { const [i, inv] = S.gp[a]; let v = p.axes[i] ?? 0; if (inv) v = -v; GP[a] = Math.sign(v) * clamp((Math.abs(v) - .07) / .93, 0, 1); }
  const b = p.buttons.map(x => x.pressed), val = i => p.buttons[i]?.value || 0;
  GP.lt = val(6); GP.rt = val(7);
  if (joined && COACH.active) renderCoach();
  const edge = i => b[i] && !gpPrev[i], rel = i => !b[i] && gpPrev[i];
  if (APP.paused) { if (edge(8) && APP.started && !APP.panel && !$('#training').open && $('#modal').hidden) toggleMenu(); else padMenu(edge); gpPrev = b; return; }
  if (edge(0)) shutter(); if (edge(2)) togglePV(); if (edge(3)) cycleView(); if (edge(4)) fnButton(); if (edge(5)) cycleZoom();
  if (edge(14)) setMode('C'); if (edge(12)) setMode('N'); if (edge(15)) setMode('S');
  if (edge(8)) { toggleMenu(); gpPrev = b; return; }
  if (edge(1)) holdStart('rth', 'gamepad'); if (rel(1)) holdEnd('rth', 'gamepad');
  if (edge(9)) holdStart('to', 'gamepad'); if (rel(9)) holdEnd('to', 'gamepad');
  gpPrev = b;
}
function combineSticks(dt) {
  kbSticks(dt);
  for (const s of ['L', 'R']) if (!PTR[s].on) { PTR[s].x = PTR[s].y = 0; }
  STK.lx = clamp(KB.lx + GP.lx + PTR.L.x, -1, 1); STK.ly = clamp(KB.ly + GP.ly + PTR.L.y, -1, 1);
  STK.rx = clamp(KB.rx + GP.rx + PTR.R.x, -1, 1); STK.ry = clamp(KB.ry + GP.ry + PTR.R.y, -1, 1);
  if (CSC_ASSIST.active) {
    if (D.airborne || D.crashed || APP.paused) {
      CSC_ASSIST.active = false; CSC_ASSIST.t = 0; CSC_ASSIST.fired = false;
    } else {
      CSC_ASSIST.t += dt;
      const f = CSC_ASSIST.t < 0.85 ? clamp(CSC_ASSIST.t / 0.16, 0, 1) : clamp((1.05 - CSC_ASSIST.t) / 0.2, 0, 1);
      STK.lx = f; STK.ly = -f; STK.rx = -f; STK.ry = -f;
      if (CSC_ASSIST.t >= 1.05) { CSC_ASSIST.active = false; CSC_ASSIST.t = 0; CSC_ASSIST.fired = false; }
    }
  } else if (keys.has('KeyX') && !D.airborne && !D.crashed && !APP.paused) {
    CSC_ASSIST.keyT += dt;
    const f = clamp(CSC_ASSIST.keyT / 0.14, 0, 1);
    STK.lx = f; STK.ly = -f; STK.rx = -f; STK.ry = -f;
  } else {
    CSC_ASSIST.keyT = 0; CSC_ASSIST.keyFired = false;
  }
}
const MAPS = { 2: { thr: 'ly', yaw: 'lx', pit: 'ry', rol: 'rx' }, 1: { pit: 'ly', yaw: 'lx', thr: 'ry', rol: 'rx' }, 3: { pit: 'ly', rol: 'lx', thr: 'ry', yaw: 'rx' } };
function mapSticks() {
  const m = MAPS[S.stickMode], e = S.expo;
  const dz = v => Math.abs(v) < 0.04 ? 0 : (v - Math.sign(v) * 0.04) / 0.96;
  // Keep both end stops available for full-stick lessons and mode limits.
  const ex = (v, k) => {
    const soft = v * (1 - k + k * v * v);
    return soft * (S.sensitivity / 100 + (1 - S.sensitivity / 100)*v*v);
  };
  let pit = ex(dz(STK[m.pit]), e), rol = ex(dz(STK[m.rol]), e);
  const hMag = Math.hypot(pit, rol);
  if (hMag > 1) { pit /= hMag; rol /= hMag; }
  INP = RACE.active && RACE.phase === 'count' ? { thr: 0, yaw: 0, pit: 0, rol: 0 } : { thr: ex(dz(STK[m.thr]), e * 0.5), yaw: ex(dz(STK[m.yaw]), e), pit, rol };
}
/* Combination Stick Command: both sticks down-and-in (or down-and-out), plus accessible CSC Assist */
function triggerGroundCSC() {
  if (D.locked) toast('Motors are locked in this lesson', 'warn');
  else if (!D.motors && !D.crashed) startMotors();
  else if (D.motors && !D.airborne) stopMotors('Motors stopped (stick command)');
}
function checkCSC(dt) {
  if (CSC_ASSIST.active) {
    D.cscProg = CSC_ASSIST.fired ? 0 : clamp(CSC_ASSIST.t / 0.8, 0, 1);
    if (CSC_ASSIST.t >= 0.8 && !CSC_ASSIST.fired) {
      CSC_ASSIST.fired = true; D.cscFired = true; D.cscProg = 0;
      triggerGroundCSC();
    }
    return;
  }
  if (keys.has('KeyX') && !D.airborne && !D.crashed) {
    D.cscProg = CSC_ASSIST.keyFired ? 0 : clamp(CSC_ASSIST.keyT / 0.6, 0, 1);
    if (CSC_ASSIST.keyT >= 0.6 && !CSC_ASSIST.keyFired) {
      CSC_ASSIST.keyFired = true; D.cscFired = true; D.cscProg = 0;
      triggerGroundCSC();
    }
    return;
  }
  const inner = STK.lx > 0.7 && STK.ly < -0.7 && STK.rx < -0.7 && STK.ry < -0.7;
  const outer = STK.lx < -0.7 && STK.ly < -0.7 && STK.rx > 0.7 && STK.ry < -0.7;
  if (inner || outer) {
    D.cscT += dt;
    D.cscProg = D.cscFired ? 0 : clamp(D.cscT / 0.8, 0, 1);
    if (D.cscT >= 0.8 && !D.cscFired) {
      D.cscFired = true; D.cscProg = 0;
      if (D.locked) toast('Motors are locked in this lesson', 'warn');
      else if (!D.motors && !D.crashed) startMotors();
      else if (D.motors && !D.airborne) stopMotors('Motors stopped (stick command)');
      else if (D.motors && D.airborne) {
        const tiltDeg = Math.atan(Math.hypot(D.tilt.x, D.tilt.y) / G) / DEG;
        if (S.cscStop === 'anytime' || tiltDeg > 60) {
          D.cscCut = true; D.motors = false; D.auto = null;
          toast('Stick command stopped the motors in flight', 'crit');
        } else {
          sfx.beep(520);
          toast('Motor stop blocked · Emergency only', 'warn');
        }
      }
    }
  } else { D.cscT = 0; D.cscProg = 0; D.cscFired = false; }
}
function startMotors() {
  if (D.motors) return;
  D.motors = true; D.spool = 0; D.needCenter = true; D.centerToastT = 0;
  D.downT = 0; D.stopProg = 0; D.cscCut = false;
  sfx.start();
  // Automatic takeoff already has a status readout and a spoken cue.
  if (D.auto?.type !== 'takeoff') toast('Motors started', 'ok');
}
function stopMotors(msg = 'Motors stopped') {
  const wasGround = !D.airborne;
  D.motors = false; D.airborne = false; D.auto = null; D.downT = 0; D.stopProg = 0;
  if (wasGround && !L.cur) D.homeSet = false;
  toast(msg);
}

/* ---------- wind ---------- */
const WIND_DIR = new V3(1, 0, 0.35).normalize();
const W = new V3(), TURB = new V3();
let windSpeed = 0, simT = 0;
function updateWind(dt) {
  const base = L.cur?.wind ?? S.wind;
  const hf = 0.55 + 0.45 * smoothstep(0, 40, D.agl);
  const gust = 1 + 0.45 * (vnoise(simT * 0.22, 3.3) - 0.5) * 2 + 0.15 * (vnoise(simT * 1.3, 9.1) - 0.5);
  windSpeed = Math.max(0, base * gust * hf);
  const a = (vnoise(simT * 0.05, 17) - 0.5) * 0.6;
  W.set(WIND_DIR.x * Math.cos(a) - WIND_DIR.z * Math.sin(a), 0, WIND_DIR.x * Math.sin(a) + WIND_DIR.z * Math.cos(a)).multiplyScalar(windSpeed);
  // Shelter near the ground also attenuates short gusts.
  const tq = 0.14 * windSpeed;
  TURB.set((vnoise(simT * 2.1, 1) - .5) * 2 * tq, (vnoise(simT * 1.7, 2) - .5) * 1.2 * tq, (vnoise(simT * 2.3, 3) - .5) * 2 * tq);
}

/* ---------- omnidirectional APAS 5.0 obstacle sensing (Brake & Bypass) ---------- */
const RADAR_RANGE = [20, 21, 25, 21, 16, 21, 25, 21]; // Fwd 20m, Diag ~21m, Lat 25m, Back 16m
const avoidOn = () => S.avoid !== 'off' && (D.mode !== 'S' || D.auto?.type === 'rth') && !D.crashed && !L.cur?.noAvoid;
function capsuleRay(ox, oy, oz, dx, dy, dz, max) {
  let d = rayDist(ox, oy, oz, dx, dy, dz, max);
  const hLen = Math.hypot(dx, dz);
  if (hLen > 1e-4) {
    const px = (-dz / hLen) * 0.22, pz = (dx / hLen) * 0.22;
    const dl = rayDist(ox + px, oy, oz + pz, dx, dy, dz, max);
    const dr = rayDist(ox - px, oy, oz - pz, dx, dy, dz, max);
    if (dl < d) d = dl;
    if (dr < d) d = dr;
    // Undercarriage and rotor height count too, so skimming a crown is not "clear".
    if (d > .3) { const dn = rayDist(ox, oy - .34, oz, dx, dy, dz, Math.min(max, d)), dp = rayDist(ox, oy + .22, oz, dx, dy, dz, Math.min(max, d)); if (dn < d) d = dn; if (dp < d) d = dp; }
  }
  return d;
}
function senseRange(dx, dz, forBraking = false) {
  const fx = Math.sin(D.yaw), fz = -Math.cos(D.yaw), rx = Math.cos(D.yaw), rz = Math.sin(D.yaw);
  const fwd = dx * fx + dz * fz;
  const lat = Math.abs(dx * rx + dz * rz);
  const longMax = fwd >= 0 ? (forBraking ? 25 : 20) : 16;
  const wLat = lat * lat;
  return longMax * (1 - wLat) + 25 * wLat;
}
function avoidLimit(vx, vz, M = MODES[D.mode]) {
  const sp = Math.hypot(vx, vz); if (sp < 0.05) return [vx, vz, 0];
  const dx = vx / sp, dz = vz / sp;
  const maxR = senseRange(dx, dz, true);
  const d = capsuleRay(D.pos.x, D.pos.y, D.pos.z, dx, 0, dz, maxR);
  const ab = G * Math.tan(M.tilt * DEG) * 0.32;
  const allow = Math.sqrt(2 * ab * Math.max(0, d - 3.5));
  if (sp <= allow) return [vx, vz, 0];
  if (S.avoid === 'bypass' && D.auto?.type !== 'rth') {
    const minClear = Math.max(d + 2.5, 6.2);
    for (const deg of [35, 65]) {
      let best = null;
      for (const side of [D.bypassSide, -D.bypassSide]) {
        const ang = side * deg * DEG, ca = Math.cos(ang), sa = Math.sin(ang);
        const bx = dx * ca - dz * sa, bz = dx * sa + dz * ca;
        const bMax = senseRange(bx, bz, true);
        const bd = capsuleRay(D.pos.x, D.pos.y, D.pos.z, bx, 0, bz, bMax);
        if (bd > minClear) {
          const score = Math.min(bd, 25) + (side === D.bypassSide ? 1.5 : 0);
          if (!best || score > best.score) best = { bx, bz, bd, side, score };
        }
      }
      if (best) {
        D.apasBypass = true; D.bypassSide = best.side;
        const bAllow = Math.sqrt(2 * ab * Math.max(0, best.bd - 3.0));
        const bSp = Math.min(sp, bAllow, Math.min(M.vmax, 9));
        const blend = d < 5.0 ? 1 : clamp(0.6 + (sp - allow) / Math.max(1, sp) * 0.4, 0.6, 1);
        let nx = lerp(dx, best.bx, blend), nz = lerp(dz, best.bz, blend);
        const nl = Math.hypot(nx, nz) || 1;
        return [nx / nl * bSp, nz / nl * bSp, 0];
      }
    }
    // Upward +25° APAS bypass corridor if lateral paths are blocked
    if (D.radarUp > 3.0 && (D.pos.y - D.home.y) < S.maxAlt - 2) {
      const ca = Math.cos(25 * DEG), sa = Math.sin(25 * DEG);
      const ud = capsuleRay(D.pos.x, D.pos.y, D.pos.z, dx * ca, sa, dz * ca, Math.min(maxR, 14));
      if (ud > Math.max(d + 2.5, 6.0)) {
        D.apasBypass = true;
        const bSp = Math.min(sp, Math.max(allow, 2.8), 6.0);
        const climbVy = clamp(bSp * Math.tan(25 * DEG) + 1.2, 1.5, M.vup);
        return [dx * bSp * 0.72, dz * bSp * 0.72, climbVy];
      }
    }
  }
  D.braking = true;
  const k = allow / sp;
  return [vx * k, vz * k, 0];
}
function scanRadar() {
  for (let i = 0; i < 8; i++) {
    const a = D.yaw + i * Math.PI / 4;
    D.radar[i] = rayDist(D.pos.x, D.pos.y, D.pos.z, Math.sin(a), 0, -Math.cos(a), RADAR_RANGE[i]);
  }
  D.radarUp = rayDist(D.pos.x, D.pos.y, D.pos.z, 0, 1, 0, 10);
  const dObs = rayDist(D.pos.x, D.pos.y, D.pos.z, 0, -1, 0, 18);
  const dGnd = D.agl >= 0 && D.agl <= 18 ? D.agl : Infinity;
  D.radarDown = Math.min(dObs, dGnd);
  D.overWater = inLake(D.pos.x, D.pos.z) && D.agl < 18;
}

/* ---------- autonomous modes: takeoff, landing, RTH, forced landing ---------- */
function startAuto(type) {
  if (D.crashed || D.auto?.type === 'force') return;
  if (type === 'takeoff') { if (D.airborne) return; if (D.locked) { toast('Motors are locked in this lesson', 'warn'); return; } D.auto = { type, t: 0 }; if (!D.motors) startMotors(); say('Taking off'); }
  else if (type === 'land') { if (!D.airborne) return; D.auto = { type, t: 0 }; say('Landing'); }
  else if (type === 'rth') {
    if (!D.gps) { toast('Cannot return home without GPS', 'crit'); return; }
    if (!D.airborne) { toast('Already on the ground'); return; }
    D.lowBatT = -1; D.rthPrompt = null;
    D.auto = { type, t: 0, phase: 'init' };
    say('Returning home');
  }
  else if (type === 'force') { D.lowBatT = -1; D.rthPrompt = null; D.auto = { type, t: 0 }; say('Battery critically low. Landing now.'); toast('Battery critically low · Landing now', 'crit'); }
}
function endAuto(msg) { if (!D.auto) return; const t = D.auto.type; D.auto = null; D.hold = null; D.altHold = null; if (msg) toast(msg); if (L.cur) L.st.autoEnded = t; }
function autoUpdate(h, inp) {
  const A = D.auto; if (!A) return;
  A.t += h; A.vd = null; A.vy = null; A.yawTo = null;
  const dx = D.home.x - D.pos.x, dz = D.home.z - D.pos.z, dist = Math.hypot(dx, dz);
  if (A.type === 'takeoff') {
    inp.thr = inp.pit = inp.rol = inp.yaw = 0;
    // Slow before the hover height. Cutting power at the target would
    // carry the drone another 20–40 cm upward, especially in Cine mode.
    A.vy = clamp((1.2 - D.agl) * 2.8, .12, 1.2);
    A.vd = { x: 0, z: 0 };
    if (D.airborne && D.agl >= 1.15) {
      endAuto();
      D.altHold = D.pos.y + 1.2 - D.agl;
    }
  } else if (A.type === 'land') {
    inp.pit = inp.rol = inp.yaw = 0;
    if (inp.thr > 0.5) { endAuto('Landing cancelled'); return; }
    inp.thr = 0; A.vy = -2.2; A.vd = { x: 0, z: 0 };
  } else if (A.type === 'force') {
    // Critical low-battery forced landing: retain pitch/roll/yaw avoidance & throttle-up descent control
    const holdLift = D.battery > 2 && inp.thr > 0 ? inp.thr * 2.0 : 0;
    inp.thr = 0; A.vy = -1.2 + holdLift;
  } else if (A.type === 'rth') {
    inp.thr = inp.pit = inp.rol = inp.yaw = 0;
    const rthAlt = L.cur?.rthAlt ?? S.rthAlt;
    if (A.phase === 'init') {
      // Never aim above the altitude limit: the climb would stop there and the way home would never begin.
      A.alt = dist > 50 ? Math.max(D.pos.y, D.home.y + Math.min(rthAlt, S.maxAlt - .5)) : Math.max(D.pos.y, D.home.y + 2.0);
      A.phase = dist < 5 ? 'land' : 'climb';
    }
    if (A.phase === 'climb') {
      A.vd = { x: 0, z: 0 }; A.vy = clamp((A.alt - D.pos.y) * 1.5, -3, 6);
      A.yawTo = Math.atan2(dx, -dz);
      if (D.pos.y >= A.alt - 0.4) A.phase = 'fly';
    }
    if (A.phase === 'fly') {
      const hx = dist > 1e-4 ? dx / dist : 0, hz = dist > 1e-4 ? dz / dist : 0;
      let sp = Math.min(15, dist * 0.65);
      A.yawTo = Math.atan2(dx, -dz);
      A.vy = clamp((A.alt - D.pos.y) * 1.5, -2, 5);
      const dAhead = Math.min(
        capsuleRay(D.pos.x, D.pos.y, D.pos.z, hx, 0, hz, 24),
        capsuleRay(D.pos.x, D.pos.y + 1.0, D.pos.z, hx, 0, hz, 22)
      );
      if (dAhead < 22) {
        const slow = clamp((dAhead - 6) / 16, 0.08, 1);
        sp *= slow;
        const climbRate = dAhead < 12 ? 5.5 : 4.0;
        A.alt = Math.min(D.home.y + S.maxAlt - 1, Math.max(A.alt, D.pos.y + 3) + h * climbRate);
        A.vy = climbRate;
      }
      A.vd = { x: hx * sp, z: hz * sp };
      if (dist < 1.2) { A.phase = 'land'; toast('Landing at home'); }
    }
    if (A.phase === 'land') { A.vd = { x: dx * 0.8, z: dz * 0.8 }; A.vy = -3; }
  }
}

/* ---------- one physics step ---------- */
function stepFlight(h) {
  const inp = { ...INP };
  const pMag = Math.hypot(inp.pit, inp.rol);
  if (pMag > 1) { inp.pit /= pMag; inp.rol /= pMag; }
  // During RTH, force effective mode Normal (15 m/s cruise + sensing) regardless of C/N/S switch
  const M = MODES[D.auto?.type === 'rth' ? 'N' : D.mode];
  const gnd = groundAt(D.pos.x, D.pos.z);
  D.agl = D.pos.y - CONTACT - gnd;
  if (D.crashed) { crashStep(h, gnd); return; }
  D.spool = D.motors ? Math.min(1, D.spool + h * 1.4) : Math.max(0, D.spool - h * 0.7);
  if (!D.motors) {
    D.rpm = Math.max(0, D.rpm - h * 0.6); D.mot.fill(D.rpm); D.acc.set(0, 0, 0);
    if (D.airborne) { crash(D.cscCut ? 'Motors cut in mid-air (CSC Anytime mode)' : 'Motors stopped in the air — the battery ran flat'); }
    return;
  }
  if (D.centerToastT > 0) D.centerToastT = Math.max(0, D.centerToastT - h);
  if (D.needCenter && Math.abs(STK.lx) < 0.25 && Math.abs(STK.ly) < 0.25 && Math.abs(STK.rx) < 0.25 && Math.abs(STK.ry) < 0.25) D.needCenter = false;
  autoUpdate(h, inp);
  const A = D.auto;

  if (!D.airborne) {
    D.vel.set(0, 0, 0); D.tilt.set(0, 0); D.yawRate = 0;
    D.rpm = lerp(D.rpm, 0.22 * D.spool, 1 - Math.exp(-h * 4)); D.mot.fill(D.rpm); D.tiltV.set(0, 0); D.vCmd = 0; D.acc.set(0, 0, 0); D.liftLag = 1; D.wash = 0;
    if (!A && inp.thr > 0.22 && D.needCenter && D.centerToastT <= 0) {
      D.centerToastT = 2.8;
      toast('Release both sticks, then raise the throttle', 'warn');
    }
    const go = A ? (A.type === 'takeoff' && A.t > 1.2) : (inp.thr > 0.22 && !D.needCenter && D.spool > 0.6);
    if (go) {
      D.airborne = true; D.vel.y = 0.4; D.altHold = null; D.hold = null; D.downT = 0; D.stopProg = 0;
      if (D.gps && !D.homeSet) { D.home.copy(D.pos); D.homeSet = true; }
    } else {
      if (A && (A.type === 'land' || A.type === 'force' || (A.type === 'rth' && A.phase === 'land'))) {
        A.done = (A.done || 0) + h;
        if (A.done > 0.8) { endAuto(); stopMotors(A.type === 'rth' ? 'Home reached. Motors stopped' : 'Landed. Motors stopped'); }
      } else if (inp.thr < -0.85 && !D.needCenter) {
        D.downT += h; D.stopProg = clamp(D.downT / 1.5, 0, 1);
        if (D.downT >= 1.5) { D.stopProg = 0; stopMotors(); }
      } else { D.downT = 0; D.stopProg = 0; }
      return;
    }
  }

  // True 4-axis Flight Pause: brake & hold X, Y, Z, and Yaw (clears early on fresh stick input after 0.6 s)
  if (D.pauseT > 0) {
    D.pauseAge += h;
    const anyStick = Math.abs(inp.pit) > 0.08 || Math.abs(inp.rol) > 0.08 || Math.abs(inp.thr) > 0.08 || Math.abs(inp.yaw) > 0.08;
    if (!anyStick) D.pauseNeutral = true;
    else if (D.pauseNeutral && D.pauseAge >= 0.6) { D.pauseT = 0; D.pauseAge = 0; D.pauseNeutral = false; }
    if (D.pauseT > 0) { inp.pit = 0; inp.rol = 0; inp.thr = 0; inp.yaw = 0; }
  }

  const fx = Math.sin(D.yaw), fz = -Math.cos(D.yaw), rx = Math.cos(D.yaw), rz = Math.sin(D.yaw);
  const amax = G * Math.tan(M.tilt * DEG);
  const vrx = D.vel.x - W.x, vrz = D.vel.z - W.z, vr = Math.hypot(vrx, vrz);
  const kd = 0.0131 * vr + 0.03, dax = -kd * vrx, daz = -kd * vrz;
  const stickH = Math.abs(inp.pit) > 0.01 || Math.abs(inp.rol) > 0.01;
  const centering = D.gps && !stickH && !A?.vd;
  let tcx, tcz, apasVy = 0;
  D.braking = false; D.apasBypass = false;
  if (D.gps) {
    let vdx = 0, vdz = 0;
    if (A && A.vd) { vdx = A.vd.x; vdz = A.vd.z; D.hold = null; }
    else if (stickH) {
      vdx = fx * inp.pit * M.vmax + rx * inp.rol * M.vlat;
      vdz = fz * inp.pit * M.vmax + rz * inp.rol * M.vlat;
      const vmag = Math.hypot(vdx, vdz);
      if (vmag > M.vmax) { vdx *= M.vmax / vmag; vdz *= M.vmax / vmag; }
      D.hold = null;
    } else {
      const sp = Math.hypot(D.vel.x, D.vel.z);
      if (!D.hold && sp < .045 && Math.hypot(D.tilt.x+dax, D.tilt.y+daz) < .42) D.hold = { x: D.pos.x, z: D.pos.z };
      if (D.hold) { vdx = clamp((D.hold.x - D.pos.x) * 1.1, -2, 2); vdz = clamp((D.hold.z - D.pos.z) * 1.1, -2, 2); }
    }
    if (avoidOn()) {
      [vdx, vdz, apasVy] = avoidLimit(vdx, vdz, M);
      // Momentum matters as well as the stick: stop if the present course cannot be braked in time.
      const v = Math.hypot(D.vel.x, D.vel.z);
      if (v > .8) { const reach = v * v / (2 * M.brk) + v * .22 + 1.3, ahead = capsuleRay(D.pos.x, D.pos.y, D.pos.z, D.vel.x / v, 0, D.vel.z / v, reach + 1); if (ahead < reach) { const k = clamp((ahead - 1.1) / reach, 0, 1) * .5, along = (vdx * D.vel.x + vdz * D.vel.z) / v; if (along > k * v) { vdx -= (along - k * v) * D.vel.x / v; vdz -= (along - k * v) * D.vel.z / v; } D.braking = true; if (D.radarUp > 3 && ahead < 5 && apasVy <= 0) apasVy = 1.2; } }
    }
    // Keep velocity tracking gentle in motion and damp neutral-stick coasting.
    const gain = centering ? (D.mode === 'C' ? 2.8 : 3.9) : M.kv;
    tcx = (vdx - D.vel.x) * gain - dax; tcz = (vdz - D.vel.z) * gain - daz;
  } else { // ATTI: sticks command attitude directly, nothing holds position
    tcx = (fx * inp.pit + rx * inp.rol) * amax; tcz = (fz * inp.pit + rz * inp.rol) * amax;
  }
  const tm = Math.hypot(tcx, tcz);
  D.windSat = D.gps && !stickH && tm > amax * 0.95 && windSpeed > 6;
  // From speed, coming to a stop uses a gentler lean than full authority. Short nudges stop crisply,
  // and holding against wind or avoiding a wall may use everything.
  const urgent = D.braking || D.pauseT > 0;
  const lim = centering && !urgent ? lerp(amax, Math.min(amax, M.brk + Math.hypot(W.x, W.z) * .35), smoothstep(5, 13, Math.hypot(D.vel.x, D.vel.z))) : amax;
  if (tm > lim) { tcx *= lim / tm; tcz *= lim / tm; }
  // Attitude: a critically damped second-order response with a lean-rate limit, so
  // the nose dips in, builds, and flares back instead of snapping to an angle.
  const wn = urgent ? 26 : centering ? (D.mode === 'C' ? 21 : 27) : M.wn;
  D.tiltV.x += ((tcx - D.tilt.x) * wn * wn - 2 * wn * D.tiltV.x) * h; D.tiltV.y += ((tcz - D.tilt.y) * wn * wn - 2 * wn * D.tiltV.y) * h;
  const tr = Math.hypot(D.tiltV.x, D.tiltV.y), trMax = (urgent || centering ? 420 : M.rate) * DEG * G;
  if (tr > trMax) { D.tiltV.x *= trMax / tr; D.tiltV.y *= trMax / tr; }
  D.tilt.x += D.tiltV.x * h; D.tilt.y += D.tiltV.y * h;
  // Descending into your own rotor wash shakes the aircraft, and so does the ground cushion.
  const through = Math.hypot(vrx, vrz), sink = smoothstep(3.2, 6, -D.vel.y) * (1 - smoothstep(2, 6, through)), cushion = .22 * Math.pow(1 - clamp(D.agl / 1.1, 0, 1), 2);
  D.wash = lerp(D.wash, sink, 1 - Math.exp(-h * 3));
  const buffet = D.wash * 1.5 + cushion, bx = (vnoise(simT * 6.1 + h, 21) - .5) * 2 * buffet, bz = (vnoise(simT * 5.3, 47) - .5) * 2 * buffet;
  const axNow = D.tilt.x + dax + TURB.x + bx, azNow = D.tilt.y + daz + TURB.z + bz;
  D.vel.x += axNow * h; D.vel.z += azNow * h;

  // vertical
  let vyd = inp.thr >= 0 ? inp.thr * M.vup : inp.thr * M.vdn;
  if (A && A.vy != null) { vyd = A.vy; D.altHold = null; }
  else if (apasVy > 0) { vyd = Math.max(vyd, apasVy); D.altHold = null; }
  else if (Math.abs(inp.thr) < 0.02) { if (D.altHold == null) D.altHold = D.pos.y + D.vel.y * Math.abs(D.vel.y) / (2 * (D.vel.y > 0 ? M.top : M.aup)) + D.vel.y * .09; vyd = D.altHold != null ? clamp((D.altHold - D.pos.y) * 1.4, -1.5, 1.5) : 0; }
  else D.altHold = null;
  if (vyd < 0 && D.agl < 9) vyd = Math.max(vyd, -Math.max(0.7, Math.sqrt(2 * 2.4 * Math.max(0, D.agl - 0.3)))); // landing protection: a braking curve down to a soft 0.7 m/s
  const relH = D.pos.y - D.home.y; D.altLimit = false;
  if (relH >= S.maxAlt - 0.3 && vyd > 0) { vyd = Math.min(vyd, (S.maxAlt - relH) * 2); D.altLimit = true; }
  if (vyd > 0 && avoidOn() && D.radarUp < 10) vyd = Math.min(vyd, Math.sqrt(2 * 3 * Math.max(0, D.radarUp - 1.6)));
  const groundEffect = 0.35 * Math.pow(1 - clamp(D.agl / 0.6, 0, 1), 2);
  // Thrust builds through the rotors' own inertia. Leaning spills lift until the controller catches up.
  const flare = D.vel.y < -1 && D.agl < 6 ? 6.5 : M.aup;
  D.vCmd = lerp(D.vCmd, clamp((vyd - D.vel.y) * 4.2, D.vel.y > .2 ? -M.top : -M.adn, vyd <= 0 ? Math.max(flare, 4) : M.aup), 1 - Math.exp(-h / .055));
  const level = Math.cos(Math.atan(Math.hypot(D.tilt.x, D.tilt.y) / G)); D.liftLag = lerp(D.liftLag, level, 1 - Math.exp(-h / .16));
  const ay = D.vCmd + groundEffect + (level - D.liftLag) * G - .012 * D.vel.y * Math.abs(D.vel.y) * (vyd === 0 ? 1 : 0);
  D.vel.y += (ay + TURB.y + (vnoise(simT * 7.7, 71) - .5) * 2.4 * D.wash) * h;
  D.acc.set(axNow, ay, azNow);

  // yaw
  let yr = inp.yaw * M.yaw * DEG;
  if (A && A.yawTo != null) yr = clamp(wrapPi(A.yawTo - D.yaw) * 2.2, -M.yaw * DEG * 0.6, M.yaw * DEG * 0.6);
  const yawStop = Math.abs(yr) < .001 || D.yawRate * yr < 0;
  const ya = M.yawAcc * DEG * h * (yawStop ? 2.6 : 1);
  const yawBlend = 1 - Math.exp(-h / (yawStop ? .033 : .035 + .4 / M.wn));
  D.yawRate += clamp((yr - D.yawRate) * yawBlend, -ya, ya);
  D.yaw = wrapPi(D.yaw + D.yawRate * h); D.yawStep += D.yawRate * h;

  D.pos.addScaledVector(D.vel, h);
  if (D.pauseT > 0) { D.pauseT = Math.max(0, D.pauseT - h); if (D.pauseT <= 0) { D.pauseAge = 0; D.pauseNeutral = false; } }

  // rotor speed (visual + audio): hover ~0.55, more with climb and tilt
  const tilt = Math.hypot(D.tilt.x, D.tilt.y) / G;
  // Rotor speed tracks the square root of thrust plus sustained climb load.
  const thrust = Math.hypot(1 + ay / G, tilt);
  const rpm = 0.55 * Math.sqrt(thrust) + 0.014 * D.vel.y + 0.002 * vr;
  D.rpm = lerp(D.rpm, clamp(rpm, 0.3, 1), 1 - Math.exp(-h * 10));
  // Motor mix: the pair behind a lean speeds up to start it, diagonals split to yaw.
  const mp = (D.tiltV.x * fx + D.tiltV.y * fz) * .0042, mr = (D.tiltV.x * rx + D.tiltV.y * rz) * .0042, my = clamp((yr - D.yawRate) * .05, -.07, .07);
  for (let i = 0; i < 4; i++) D.mot[i] = lerp(D.mot[i], clamp(D.rpm + (i < 2 ? -mp : mp) + (i % 2 ? -mr : mr) + MOTORS[i][3] * my, .2, 1.1), 1 - Math.exp(-h * 22));

  // collisions
  const d = sdfNear(D.pos.x, D.pos.y, D.pos.z);
  if (d < 0.17) { const sp = D.vel.length(); crash(`Hit ${sdfHit.name} at ${U.s(sp).toFixed(1)} ${U.us()}`); return; }
  if (D.pos.y < 16 && wireDist(D.pos) < 0.2) { crash(`Hit a ${WORLD.city ? 'hanging cable' : 'power line'}`); return; }
  if (inLake(D.pos.x, D.pos.z) && D.pos.y - CONTACT < LAKE.level + 0.02) { crash('Ditched in the lake'); return; }
  const g2 = groundAt(D.pos.x, D.pos.z);
  if (D.pos.y - CONTACT <= g2) {
    const hs = Math.hypot(D.vel.x, D.vel.z), vs = -D.vel.y;
    if (vs > 2.6 || hs > 4) { crash(hs > 4 ? `Hit the ground at ${U.s(hs).toFixed(1)} ${U.us()}` : 'Hard landing'); return; }
    D.pos.y = g2 + CONTACT;
    if (D.vel.y <= 0.05) { D.impact = clamp(vs / 1.6, .15, 1); UI.rumble(.25 + .6 * D.impact, .3, 130); for (let i = 0; i < 26; i++) FX.puff(D.pos.x, g2, D.pos.z, .55 + D.impact * .6, false); D.vel.set(0, 0, 0); D.tilt.set(0, 0); D.airborne = false; D.downT = 0; D.stopProg = 0; D.landedAt = { x: D.pos.x, z: D.pos.z, y: g2 }; D.hold = null; D.altHold = null; if (!D.auto) toast('Landed'); }
  }
}
function crash(reason) {
  if (D.crashed) return;
  D.crashed = true; D.motors = false; D.auto = null; D.rthPrompt = null; D.lowBatT = -1; D.crashReason = reason; D.crashT = 0;
  D.spin.set((rnd() - .5) * 14, (rnd() - .5) * 10, (rnd() - .5) * 14);
  const n = sdfHit && sdfNear(D.pos.x, D.pos.y, D.pos.z) < 0.3;
  if (n) { D.vel.x *= -0.3; D.vel.z *= -0.3; }
  D.impact = 2.2; UI.pulse('bad'); UI.rumble(1, 1, 420); FX.burst(D.pos, D.yaw, .1, 0xffa050, 40); for (let i = 0; i < 30; i++) FX.puff(D.pos.x, D.pos.y - .05, D.pos.z, 1, false);
  sfx.crash(); say('Aircraft crashed');
  if (L.cur) {
    L.crashes++;
    $('#lesson').hidden = true;
    rcHl = []; rcGhost = []; highlightControl(null);
  }
  clearTimeout(crash.timer); crash.timer = setTimeout(showCrash, 1700);
}
function crashStep(h, gnd) {
  D.crashT += h; D.rpm = Math.max(0, D.rpm - h * 1.5); D.mot.fill(D.rpm);
  const wet = inLake(D.pos.x, D.pos.z) && D.pos.y < LAKE.level + 0.1;
  D.vel.y -= G * h * (wet ? 0.1 : 1); D.vel.multiplyScalar(wet ? 0.92 : 0.998);
  D.pos.addScaledVector(D.vel, h);
  if (sdfNear(D.pos.x, D.pos.y, D.pos.z) < 0.12) { D.pos.addScaledVector(D.vel, -h); D.vel.x *= -0.3; D.vel.z *= -0.3; D.vel.y = Math.min(D.vel.y, 0); }
  const fl = (wet ? LAKE.level - 0.08 : gnd) + 0.06;
  if (D.pos.y < fl) { D.pos.y = fl; D.vel.y *= -0.25; D.vel.x *= 0.55; D.vel.z *= 0.55; D.spin.multiplyScalar(0.55); }
  D.crashRot.x += D.spin.x * h; D.crashRot.y += D.spin.y * h; D.crashRot.z += D.spin.z * h;
}

/* ---------- 4S LiHV Intelligent Flight Battery (5000 mAh, 15.4 V nominal, 77 Wh) ---------- */
function batteryVoltage() {
  const p = clamp(D.battery / 100, 0, 1);
  // 4S LiHV curve: 17.6 V at 100% idle, ~15.4 V nominal at 50% flight, ~13.9 V at 15%, ~13.2 V critical under load
  const vRest = 13.2 + 4.4 * (0.40 * Math.sqrt(p) + 0.50 * smoothstep(0, 1, p) + 0.10 * p * p * p);
  const thrust = D.motors ? (0.08 + 0.26 * D.rpm) : 0;
  return clamp(vRest - thrust, 13.0, 17.6);
}
function flightTimeStr() {
  if (S.battery === 'off' || L.cur?.noDrain) return '∞';
  const mult = (S.battery === 'fast' ? 6 : 1) * (L.cur?.drain || 1);
  return fmtT(D.battery * 24 / mult);
}
function updateBattery(dt) {
  if (!D.motors || S.battery === 'off' || L.cur?.noDrain) return;
  const hover = 100 / (40 * 60); // 2.5%/min hover (~40 min), ~2.17%/min at 9 m/s cruise (~46 min via translational lift)
  const sp = Math.hypot(D.vel.x, D.vel.z);
  const load = 1.018 - 0.265 * Math.exp(-Math.pow((sp - 9) / 5.5, 2)) + 0.65 * Math.pow(sp / 21, 2) + 0.35 * Math.max(0, D.vel.y) / 8 + 0.02 * windSpeed + (D.airborne ? 0 : -0.82);
  const mult = (S.battery === 'fast' ? 6 : 1) * (L.cur?.drain || 1);
  D.battery = Math.max(0, D.battery - hover * Math.max(0.1, load) * dt * mult);
  if (!D.airborne) return;
  const dist = Math.hypot(D.pos.x - D.home.x, D.pos.z - D.home.z), hh = D.pos.y - D.home.y;
  const rthH = L.cur?.rthAlt ?? S.rthAlt;
  const need = clamp(15 + (dist / 10 + Math.max(0, rthH - hh) / 5 + (Math.max(hh, rthH) + 10) / 3 + 20) * hover * 1.4 * mult, 15, 85);
  if (D.battery <= 10 && (!D.auto || D.auto.type !== 'force')) startAuto('force');
  else if (D.gps && D.battery <= need && D.lowBatPrompt === 0 && D.battery > 10 && (!D.auto || D.auto.type !== 'rth')) {
    D.lowBatPrompt = 1; D.lowBatT = 10;
    D.rthPrompt = { t: 10, max: 10, reason: 'Low battery' };
    say('Low battery. Returning home in ten seconds.'); // the banner shows the countdown and the choices
  }
  if (D.battery <= 0 && D.airborne) { D.motors = false; }
}

/* =====================================================================
   UI — audio, toasts, buttons, cameras, HUD, map, overlay, RC-N1 remote
   ===================================================================== */
const APP = {
  started: false, paused: true, photos: [], photoReq: false,
  startCSCAssist() {
    initAudio();
    if (D.crashed) return;
    if (D.airborne) { toast('This motor control only works on the ground', 'warn'); return; }
    if (D.locked) { toast('Motors are locked in this lesson', 'warn'); return; }
    CSC_ASSIST.active = true; CSC_ASSIST.t = 0; CSC_ASSIST.fired = false;
  },
  confirmRth() {
    D.lowBatT = -1; D.rthPrompt = null;
    startAuto('rth');
  },
  cancelRth() {
    if (D.lowBatT > 0 || D.rthPrompt) {
      D.lowBatT = -1; D.rthPrompt = null;
      toast('Return cancelled. Land soon.', 'warn');
      sfx.beep(650);
    }
  }
};
/* ---------- flight audio: embedded location loops and reactive motor mix ---------- */
const sounds = { rotor:'files/rotor.1a5689010b.mp3', valley:'files/valley.bea088046b.mp3', lake:'files/lake.410dd91fef.mp3', city:'files/city.e463c75b90.mp3' };
// Decode the two needed loops after a gesture. A decoder failure leaves the
// original motor model, wind and safety cues available even when offline.
function soundLoop(key) {
  if (key in AU.loops) return AU.loops[key];
  AU.loops[key] = null;
  const data = sounds[key];
  // The offline file carries its sounds inside it. The hosted page keeps them beside it.
  const bytes = data.startsWith('data:') ? Promise.resolve(Uint8Array.from(atob(data.slice(data.indexOf(',')+1)), ch => ch.charCodeAt(0)).buffer)
    : fetch(data).then(r => r.ok ? r.arrayBuffer() : Promise.reject());
  bytes.then(b => AC.decodeAudioData(b)).then(buffer => {
    const source = AC.createBufferSource(), gain = AC.createGain();
    source.buffer = buffer; source.loop = true; gain.gain.value = 0;
    source.connect(gain);
    gain.connect(key === 'rotor' ? AU.motorFilter : AU.master);
    source.start();
    AU.loops[key] = {source, gain:gain.gain};
  }).catch(() => {});
  return null;
}
let AC = null, AU = null;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const master = AC.createGain(); master.gain.value = S.volume; master.connect(AC.destination);
  const mg = AC.createGain(); mg.gain.value = 0;
  const pan = AC.createStereoPanner?.();
  if (pan) { mg.connect(pan); pan.connect(master); } else mg.connect(master);
  // Subtle blade-pass amplitude modulation for authentic 4-rotor harmonic beating
  const modGain = AC.createGain(); modGain.gain.value = 1; modGain.connect(mg);
  const lfo = AC.createOscillator(), lfoGain = AC.createGain();
  lfo.type = 'sine'; lfo.frequency.value = 18; lfoGain.gain.value = 0.08;
  lfo.connect(lfoGain); lfoGain.connect(modGain.gain); lfo.start();
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 0.9; lp.connect(modGain);
  // Four slightly mismatched blade-pass tones with alternating rotor directions.
  const wave = AC.createPeriodicWave(new Float32Array(9),
    new Float32Array([0, 1, .58, .26, .32, .13, .08, .12, .04]));
  const oscs = [-13, -4, 6, 15].map(detune => {
    const o = AC.createOscillator(); o.setPeriodicWave(wave); o.detune.value = detune;
    const g = AC.createGain(); g.gain.value = .24; o.connect(g); g.connect(lp); o.start();
    return o;
  });
  const buf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ns = AC.createBufferSource(); ns.buffer = buf; ns.loop = true;
  const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 820; bp.Q.value = 0.65;
  const ng = AC.createGain(); ng.gain.value = 0.52; ns.connect(bp); bp.connect(ng); ng.connect(lp); ns.start();
  const air = AC.createBiquadFilter(), airG = AC.createGain();
  air.type = 'bandpass'; air.frequency.value = 340; air.Q.value = .4; airG.gain.value = 0;
  ns.connect(air); air.connect(airG); airG.connect(master);
  const motorFilter = AC.createBiquadFilter();
  motorFilter.type = 'lowpass'; motorFilter.Q.value = -.5;
  motorFilter.connect(pan || master);
  AU = { air, airG, loops: {}, motorFilter, pan, right: new V3(), offset: new V3(), ng, master, mg, modGain, lfo, lfoGain, lp, oscs, bp, buf };
}
function tone(f, d = 0.1, v = 0.15, type = 'sine', when = 0) {
  if (!AC) return; const t = AC.currentTime + when; const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + d + 0.05);
}
function noiseBurst(d, v, f, type = 'lowpass', when = 0) {
  if (!AC) return; const t = AC.currentTime + when; const s = AC.createBufferSource(); s.buffer = AU.buf;
  const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const g = AC.createGain();
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(fl); fl.connect(g); g.connect(AU.master); s.start(t, Math.random()); s.stop(t + d + 0.05);
}
const sfx = {
  gate(n = 1) { const f = 587 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][(n - 1) % 8] / 12); tone(f * 1.5, .16, .09); tone(f * 2.25, .30, .07, 'sine', .07); noiseBurst(.22, .05, 5200, 'highpass', .02); },
  ding() { tone(1318, .12, .1); tone(1760, .18, .09, 'sine', .08); },
  start() { tone(523, .1, .08); tone(659, .1, .08, 'sine', .1); tone(784, .15, .08, 'sine', .2); },
  rcChime(on = true) { (on ? [587, 784, 988, 1175] : [1175, 988, 784, 587]).forEach((f, i) => tone(f, .14, .08, 'sine', i * .11)); },
  crash() { noiseBurst(.7, .7, 600); tone(70, .5, .3, 'sawtooth'); },
  shutter() {
    noiseBurst(.018, .42, 4200, 'highpass', 0);
    tone(1950, .025, .07, 'triangle', 0);
    noiseBurst(.026, .28, 2200, 'bandpass', .055);
    tone(1320, .02, .045, 'sine', .055);
  },
  beep(f = 900) { tone(f, .06, .07, 'square'); },
  done() { [523, 659, 784, 1046].forEach((f, i) => tone(f, .18, .08, 'triangle', i * .09)); }
};
function updateAudio(dt) {
  if (!AC || !AU) return;
  const t = AC.currentTime;
  const pilot = VIEW.mode === 'pilot', onboard = VIEW.mode === 'fpv';
  const offset = AU.offset.subVectors(D.pos, cam.position);
  const distance = onboard ? 0 : offset.length();
  const dir = offset.multiplyScalar(1 / Math.max(distance, 0.1));
  const side = onboard ? 0 : dir.dot(AU.right.set(1, 0, 0).applyQuaternion(cam.quaternion));
  AU.pan?.pan.setTargetAtTime(clamp(side * 2, -1, 1), t, .06);
  const radial = pilot ? clamp(D.vel.dot(dir), -30, 30) : 0;
  const airspeed = Math.hypot(D.vel.x - W.x, D.vel.z - W.z);
  const load = clamp((D.rpm - .45) * 2 + airspeed * .017, 0, 1);
  const f = (35 + D.rpm * 272) * 343 / (343 + radial);
  const split = D.yawRate * .012;
  AU.oscs.forEach((o, i) => {
    const drift = .003 * Math.sin(simT * (2 + i * .43) + i);
    o.frequency.setTargetAtTime(f * (1 + drift + (i % 2 ? split : -split) + (D.mot[i] - D.rpm) * .55), t, .045);
  });
  const att = 1 / Math.hypot(1, distance / (pilot ? 4 : 2.5));
  AU.lfo.frequency.setTargetAtTime(6 + D.rpm * 23, t, .08);
  AU.lfoGain.gain.setTargetAtTime(.05 + load * .09, t, .08);
  AU.lp.frequency.setTargetAtTime(400 + (onboard ? 950 : 2200) * (.4 + load) / (1 + .025 * distance), t, .09);
  AU.bp.frequency.setTargetAtTime(420 + D.rpm * 960 + airspeed * 18, t, .1);
  AU.ng.gain.setTargetAtTime(.32 + load * .48 + (onboard ? .28 : 0), t, .1);
  const on = (D.motors || D.rpm > 0.02) && !APP.paused;
  const rotor = !APP.paused && S.volume ? soundLoop('rotor') : AU.loops.rotor;
  const level = (.02 + D.rpm*.25 + load*.04)*att;
  AU.mg.gain.setTargetAtTime(on ? level*(rotor ? .33 : 1) : 0, t, .075);
  if (rotor) {
    // The recorded blade flutter follows thrust, radial speed and ground effect.
    const ground = 1-smoothstep(.1, 3, D.agl);
    rotor.source.playbackRate.setTargetAtTime(clamp(.39+D.rpm*1.12, .41, 1.52)*343/(343+radial), t, .055);
    rotor.gain.setTargetAtTime(on ? level*(2.35+.32*ground+.32*D.wash) : 0, t, .085);
    AU.motorFilter.frequency.setTargetAtTime((onboard ? 2400 : 6900)/(1+distance*.039), t, .085);
  }
  AU.master.gain.setTargetAtTime(S.volume, t, .05);
  const live = !APP.paused && S.volume && S.ambience;
  const low = 1/(1+Math.max(0,cam.position.y-2)/22);
  const rush = onboard ? airspeed*.012 : airspeed*.003;
  AU.airG.gain.setTargetAtTime(live ? S.ambience*clamp(windSpeed*.014+rush,0,.28) : 0, t, live ? .3 : .04);
  AU.air.frequency.setTargetAtTime(260+windSpeed*42+airspeed*16,t,.3);
  // Follow the shoreline even on a cross-country flight from the airfield.
  const shore = WORLD.city ? 0 : 1-smoothstep(1.7,2.5,lakeD(cam.position.x,cam.position.z));
  const bed = S.ambience*low*(onboard ? .56 : 1);
  for (const key of ['valley','lake','city']) {
    const weight = key === 'city' ? (WORLD.city ? .21 : 0) : key === 'lake' ? .64*shore :
      WORLD.city ? 0 : .34*(1-shore)*(1-.8*DAY.lamps);
    const loop = live && weight > .001 ? soundLoop(key) : AU.loops[key];
    if (loop) loop.gain.setTargetAtTime(live ? bed*weight : 0,t,live ? .42 : .045);
  }
  // Omnidirectional obstacle proximity beeps (includes upward sensor)
  if (avoidOn() && D.airborne && !APP.paused) {
    const m = Math.min(...D.radar, D.radarUp);
    if (m < 8) {
      updateAudio.bt = (updateAudio.bt || 0) - dt;
      if (updateAudio.bt <= 0) {
        tone(m < 2.5 ? 1500 : m < 4.5 ? 1200 : 980, .05, .06, 'square');
        updateAudio.bt = m < 2.5 ? 0.11 : m < 4.5 ? 0.22 : 0.38;
      }
    }
  }
  // Distinct subtle RTH slow-double-beep while RTH is active
  if (D.auto?.type === 'rth' && !APP.paused) {
    updateAudio.rt = (updateAudio.rt || 0) - dt;
    if (updateAudio.rt <= 0) {
      tone(880, 0.075, 0.045, 'sine', 0);
      tone(880, 0.075, 0.045, 'sine', 0.13);
      updateAudio.rt = 1.65;
    }
  } else updateAudio.rt = 0;
  // Slow RC warning chime during Smart Low-Battery RTH countdown
  if ((D.lowBatT > 0 || D.rthPrompt) && !APP.paused) {
    updateAudio.lt = (updateAudio.lt || 0) - dt;
    if (updateAudio.lt <= 0) {
      tone(1046, 0.09, 0.065, 'sine', 0);
      tone(784, 0.11, 0.055, 'sine', 0.12);
      updateAudio.lt = 1.0;
    }
  } else updateAudio.lt = 0;
}
let lastSay = '';
function say(text) { if (!S.voice || !S.volume) return; try { if (!window.speechSynthesis || text === lastSay && performance.now() - say.t < 4000) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.05; u.volume = Math.min(1, S.volume*1.1); speechSynthesis.speak(u); lastSay = text; say.t = performance.now(); } catch (e) { } }
say.t = 0;

/* ---------- interface motion ---------- */
const RACE = { active: false }; // filled in with the time trial, further down
const MANEUVERS = {"remote": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><circle class=\"mv-l\" cx=\"50\" cy=\"48\" r=\"25\" style=\"stroke-dasharray:none\"/><path class=\"mv-g\" d=\"M25 48h50M50 23v50\"/><g transform=\"translate(50 48)\"><circle class=\"mv-k\" r=\"8\"><animateMotion dur=\"5s\" begin=\"0s\" repeatCount=\"indefinite\" path=\"M0 0V-14V14V0H-14H14H0\"/></circle></g><circle class=\"mv-l\" cx=\"110\" cy=\"48\" r=\"25\" style=\"stroke-dasharray:none\"/><path class=\"mv-g\" d=\"M85 48h50M110 23v50\"/><g transform=\"translate(110 48)\"><circle class=\"mv-k\" r=\"8\"><animateMotion dur=\"5s\" begin=\"-2.5s\" repeatCount=\"indefinite\" path=\"M0 0V-14V14V0H-14H14H0\"/></circle></g></svg>", "hover": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><path class=\"mv-g\" d=\"M14 82h132\"/><path class=\"mv-p\" d=\"M71 82h18\"/><path class=\"mv-c\" d=\"M62 22h36M62 46h36\"/><path class=\"mv-l\" d=\"M80 76V34\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M80 76V34\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0;0;1;1\" keyTimes=\"0;.28;.62;.92;1\" dur=\"6s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(0)\"><path class=\"mv-b\" d=\"M-8 0H8M-8 0v-3M8 0v-3\"/><path class=\"mv-r\" d=\"M-12.5-3.4h9M3.5-3.4h9\"/><path class=\"mv-n\" d=\"M-2.4 1.4h4.8v2.8h-4.8z\"/></g><animateMotion dur=\"6s\" repeatCount=\"indefinite\" rotate=\"0\" path=\"M80 76V34\" keyTimes=\"0;.28;.62;.92;1\" keyPoints=\"0;1;1;0;0\" calcMode=\"linear\"/></g></svg>", "yaw": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><path class=\"mv-g\" d=\"M14 82h132\"/><path class=\"mv-p\" d=\"M71 82h18\"/><path class=\"mv-l\" d=\"M80 78V44\"/><path class=\"mv-c\" d=\"M56 34a24 24 0 0 1 48 0M56 34a24 24 0 0 0 48 0\"/><g transform=\"translate(80 34)\"><g class=\"mv-d\"><path class=\"mv-b\" d=\"M-4.6-4.6 4.6 4.6M-4.6 4.6 4.6-4.6\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"5\" r=\"3\"/><path class=\"mv-n\" d=\"m0-13 4 6.6h-8z\"/><animateTransform attributeName=\"transform\" type=\"rotate\" values=\"0;360;360;0;0\" keyTimes=\"0;.42;.5;.92;1\" dur=\"7s\" repeatCount=\"indefinite\"/></g></g></svg>", "box1": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><circle class=\"mv-p\" cx=\"80\" cy=\"80\" r=\"6.5\"/><path class=\"mv-c\" d=\"M73 30h14\"/><path class=\"mv-c\" d=\"M48 23v14\"/><path class=\"mv-c\" d=\"M116 23v14\"/><path class=\"mv-c\" d=\"M109 58h14\"/><path class=\"mv-l\" d=\"M80 80V30H40H116V66H80\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M80 80V30H40H116V66H80\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0\" dur=\"8s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(0)\"><path class=\"mv-b\" d=\"M-4.6-4.6 4.6 4.6M-4.6 4.6 4.6-4.6\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"5\" r=\"3\"/><path class=\"mv-n\" d=\"m0-13 4 6.6h-8z\"/></g><animateMotion dur=\"8s\" repeatCount=\"indefinite\" rotate=\"0\" path=\"M80 80V30H40H116V66H80\" calcMode=\"linear\"/></g></svg>", "box2": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><circle class=\"mv-p\" cx=\"80\" cy=\"84\" r=\"6.5\"/><circle class=\"mv-c\" cx=\"52\" cy=\"72\" r=\"8\"/><circle class=\"mv-c\" cx=\"52\" cy=\"26\" r=\"8\"/><circle class=\"mv-c\" cx=\"108\" cy=\"26\" r=\"8\"/><circle class=\"mv-c\" cx=\"108\" cy=\"72\" r=\"8\"/><path class=\"mv-l\" d=\"M80 80 52 72V26H108V72H52\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M80 80 52 72V26H108V72H52\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0\" dur=\"8s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(0)\"><path class=\"mv-b\" d=\"M-4.6-4.6 4.6 4.6M-4.6 4.6 4.6-4.6\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"5\" r=\"3\"/><path class=\"mv-n\" d=\"m0-13 4 6.6h-8z\"/></g><animateMotion dur=\"8s\" repeatCount=\"indefinite\" rotate=\"0\" path=\"M80 80 52 72V26H108V72H52\" calcMode=\"linear\"/></g></svg>", "box3": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><circle class=\"mv-p\" cx=\"80\" cy=\"84\" r=\"6.5\"/><circle class=\"mv-c\" cx=\"52\" cy=\"72\" r=\"8\"/><circle class=\"mv-c\" cx=\"52\" cy=\"26\" r=\"8\"/><circle class=\"mv-c\" cx=\"108\" cy=\"26\" r=\"8\"/><circle class=\"mv-c\" cx=\"108\" cy=\"72\" r=\"8\"/><path class=\"mv-l\" d=\"M80 80 52 72V26H108V72H52\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M80 80 52 72V26H108V72H52\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0\" dur=\"8s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(90)\"><path class=\"mv-b\" d=\"M-4.6-4.6 4.6 4.6M-4.6 4.6 4.6-4.6\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"5\" r=\"3\"/><path class=\"mv-n\" d=\"m0-13 4 6.6h-8z\"/></g><animateMotion dur=\"8s\" repeatCount=\"indefinite\" rotate=\"auto\" path=\"M80 80 52 72V26H108V72H52\" calcMode=\"linear\"/></g></svg>", "nosein": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><circle class=\"mv-u\" cx=\"80\" cy=\"86\" r=\"4\"/><path class=\"mv-g\" d=\"M80 80v-8\"/><circle class=\"mv-c\" cx=\"40\" cy=\"40\" r=\"8\"/><circle class=\"mv-c\" cx=\"120\" cy=\"40\" r=\"8\"/><path class=\"mv-l\" d=\"M80 40H40H120H80V62V18V40\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M80 40H40H120H80V62V18V40\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0\" dur=\"9s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(180)\"><path class=\"mv-b\" d=\"M-4.6-4.6 4.6 4.6M-4.6 4.6 4.6-4.6\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"5\" r=\"3\"/><path class=\"mv-n\" d=\"m0-13 4 6.6h-8z\"/></g><animateMotion dur=\"9s\" repeatCount=\"indefinite\" rotate=\"0\" path=\"M80 40H40H120H80V62V18V40\" calcMode=\"linear\"/></g></svg>", "orbit": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><circle class=\"mv-l\" cx=\"80\" cy=\"48\" r=\"34\"/><path class=\"mv-h\" d=\"M71 39h18v18H71z\"/><path class=\"mv-g\" d=\"m71 39 18 18M89 39 71 57\"/><g><g transform=\"translate(80 14) rotate(180)\" class=\"mv-d\"><path class=\"mv-b\" d=\"M-4.6-4.6 4.6 4.6M-4.6 4.6 4.6-4.6\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"5\" r=\"3\"/><path class=\"mv-n\" d=\"m0-13 4 6.6h-8z\"/></g><path class=\"mv-v\" d=\"m80 24-9 14h18z\"/><animateTransform attributeName=\"transform\" type=\"rotate\" from=\"360 80 48\" to=\"0 80 48\" dur=\"8s\" repeatCount=\"indefinite\"/></g></svg>", "eight": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><path class=\"mv-c\" d=\"M80 41v14\"/><path class=\"mv-c\" d=\"M131 48h14\"/><path class=\"mv-c\" d=\"M15 48h14\"/><path class=\"mv-l\" d=\"M80 48C96 14 138 14 138 48S96 82 80 48 22 14 22 48 64 82 80 48Z\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M80 48C96 14 138 14 138 48S96 82 80 48 22 14 22 48 64 82 80 48Z\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0\" dur=\"7s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(90)\"><path class=\"mv-b\" d=\"M-4.6-4.6 4.6 4.6M-4.6 4.6 4.6-4.6\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"5\" r=\"3\"/><path class=\"mv-n\" d=\"m0-13 4 6.6h-8z\"/></g><animateMotion dur=\"7s\" repeatCount=\"indefinite\" rotate=\"auto\" path=\"M80 48C96 14 138 14 138 48S96 82 80 48 22 14 22 48 64 82 80 48Z\" calcMode=\"linear\"/></g></svg>", "roof": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><path class=\"mv-g\" d=\"M14 82h132\"/><path class=\"mv-p\" d=\"M21 82h18\"/><path class=\"mv-h\" d=\"M92 50h44v32H92z\"/><path class=\"mv-g\" d=\"M100 58h8M116 58h8M100 68h8M116 68h8\"/><path class=\"mv-p\" d=\"M105 50h18\"/><path class=\"mv-l\" d=\"M30 76V24H114V44\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M30 76V24H114V44\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0;0;0\" keyTimes=\"0;.62;.8;1\" dur=\"8s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(0)\"><path class=\"mv-b\" d=\"M-8 0H8M-8 0v-3M8 0v-3\"/><path class=\"mv-r\" d=\"M-12.5-3.4h9M3.5-3.4h9\"/><path class=\"mv-n\" d=\"M-2.4 1.4h4.8v2.8h-4.8z\"/></g><animateMotion dur=\"8s\" repeatCount=\"indefinite\" rotate=\"0\" path=\"M30 76V24H114V44\" keyTimes=\"0;.62;.8;1\" keyPoints=\"0;1;1;1\" calcMode=\"linear\"/></g></svg>", "atti": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><path class=\"mv-w\" d=\"M8 20h26\" style=\"animation-delay:0s\"/><path class=\"mv-w\" d=\"M44 34h26\" style=\"animation-delay:-0.7s\"/><path class=\"mv-w\" d=\"M4 58h26\" style=\"animation-delay:-1.2s\"/><path class=\"mv-w\" d=\"M40 78h26\" style=\"animation-delay:-0.3s\"/><path class=\"mv-w\" d=\"M100 14h26\" style=\"animation-delay:-1.6s\"/><path class=\"mv-w\" d=\"M112 70h26\" style=\"animation-delay:-0.9s\"/><circle class=\"mv-c\" cx=\"80\" cy=\"48\" r=\"26\"/><path class=\"mv-l\" d=\"M80 48C96 44 98 58 86 58S66 60 68 48 72 36 82 40 90 50 80 48\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M80 48C96 44 98 58 86 58S66 60 68 48 72 36 82 40 90 50 80 48\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0\" dur=\"6s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(0)\"><path class=\"mv-b\" d=\"M-4.6-4.6 4.6 4.6M-4.6 4.6 4.6-4.6\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"5\" r=\"3\"/><path class=\"mv-n\" d=\"m0-13 4 6.6h-8z\"/></g><animateMotion dur=\"6s\" repeatCount=\"indefinite\" rotate=\"0\" path=\"M80 48C96 44 98 58 86 58S66 60 68 48 72 36 82 40 90 50 80 48\" calcMode=\"linear\"/></g></svg>", "rth": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><path class=\"mv-g\" d=\"M14 82h132\"/><path class=\"mv-p\" d=\"M23 82h18\"/><path class=\"mv-h\" d=\"m92 82 9-26 9 26z\"/><path class=\"mv-l\" d=\"M134 62V22H32V76\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M134 62V22H32V76\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0;0\" keyTimes=\"0;.9;1\" dur=\"7s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(0)\"><path class=\"mv-b\" d=\"M-8 0H8M-8 0v-3M8 0v-3\"/><path class=\"mv-r\" d=\"M-12.5-3.4h9M3.5-3.4h9\"/><path class=\"mv-n\" d=\"M-2.4 1.4h4.8v2.8h-4.8z\"/></g><animateMotion dur=\"7s\" repeatCount=\"indefinite\" rotate=\"0\" path=\"M134 62V22H32V76\" keyTimes=\"0;.9;1\" keyPoints=\"0;1;1\" calcMode=\"linear\"/></g></svg>", "cine": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><path class=\"mv-g\" d=\"M14 82h132\"/><path class=\"mv-h\" d=\"M116 22h20v60h-20z\"/><path class=\"mv-g\" d=\"M121 30h10M121 40h10M121 50h10M121 60h10\"/><g transform=\"translate(36 40)\"><g class=\"mv-d\"><path class=\"mv-b\" d=\"M-8 0H8M-8 0v-3M8 0v-3\"/><path class=\"mv-r\" d=\"M-12.5-3.4h9M3.5-3.4h9\"/><path class=\"mv-n\" d=\"M-2.4 1.4h4.8v2.8h-4.8z\"/></g><path class=\"mv-v\" d=\"M4 4 76-22V26z\"><animateTransform attributeName=\"transform\" type=\"rotate\" values=\"14;-4;14\" keyTimes=\"0;.5;1\" calcMode=\"spline\" keySplines=\".4 0 .2 1;.4 0 .2 1\" dur=\"6s\" repeatCount=\"indefinite\"/></path></g></svg>", "street": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><path class=\"mv-h\" d=\"M18 8h34v22h-34z\"/><path class=\"mv-h\" d=\"M18 37h34v22h-34z\"/><path class=\"mv-h\" d=\"M18 66h34v22h-34z\"/><path class=\"mv-h\" d=\"M108 8h34v22h-34z\"/><path class=\"mv-h\" d=\"M108 37h34v22h-34z\"/><path class=\"mv-h\" d=\"M108 66h34v22h-34z\"/><path class=\"mv-g\" d=\"M80 6v84\" style=\"stroke-dasharray:5 6\"/><path class=\"mv-c\" d=\"M73 66h14\"/><path class=\"mv-c\" d=\"M73 42h14\"/><path class=\"mv-c\" d=\"M73 18h14\"/><path class=\"mv-l\" d=\"M80 88V10\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M80 88V10\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0;0\" keyTimes=\"0;.8;1\" dur=\"5s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(0)\"><path class=\"mv-b\" d=\"M-4.6-4.6 4.6 4.6M-4.6 4.6 4.6-4.6\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"5\" r=\"3\"/><path class=\"mv-n\" d=\"m0-13 4 6.6h-8z\"/></g><animateMotion dur=\"5s\" repeatCount=\"indefinite\" rotate=\"0\" path=\"M80 88V10\" keyTimes=\"0;.8;1\" keyPoints=\"0;1;1\" calcMode=\"linear\"/></g></svg>", "follow": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><path class=\"mv-g\" d=\"M10 62h140M10 86h140\"/><path class=\"mv-g\" d=\"M14 74h132\" style=\"stroke-dasharray:7 7\"/><g><path class=\"mv-p\" style=\"fill:var(--mv-hot);stroke:none\" d=\"M-9-4h18v8h-18z\"/><animateMotion dur=\"6s\" repeatCount=\"indefinite\" path=\"M46 69C70 69 80 79 104 79H142\" keyTimes=\"0;1\" keyPoints=\"0;1\" calcMode=\"linear\"/></g><path class=\"mv-l\" d=\"M14 40C40 40 52 46 76 46H112\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M14 40C40 40 52 46 76 46H112\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0\" dur=\"6s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(90)\"><path class=\"mv-b\" d=\"M-4.6-4.6 4.6 4.6M-4.6 4.6 4.6-4.6\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"5\" r=\"3\"/><path class=\"mv-n\" d=\"m0-13 4 6.6h-8z\"/></g><animateMotion dur=\"6s\" repeatCount=\"indefinite\" rotate=\"auto\" path=\"M14 40C40 40 52 46 76 46H112\" calcMode=\"linear\"/></g></svg>", "inspect": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><path class=\"mv-g\" d=\"M14 82h132\"/><path class=\"mv-h\" d=\"M104 12h40v70h-40z\"/><path class=\"mv-g\" d=\"M112 22h8M128 22h8M112 36h8M128 36h8M112 50h8M128 50h8M112 64h8M128 64h8\"/><path class=\"mv-c\" d=\"M50 66h14\"/><path class=\"mv-c\" d=\"M50 44h14\"/><path class=\"mv-c\" d=\"M50 22h14\"/><g><path class=\"mv-v\" d=\"M66 0 104-9V9z\"/><animateMotion dur=\"8s\" repeatCount=\"indefinite\" path=\"M0 72V22\" keyTimes=\"0;.12;.3;.45;.62;.8;1\" keyPoints=\"0;.12;.12;.56;.56;1;1\" calcMode=\"linear\"/></g><path class=\"mv-l\" d=\"M57 72V22\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M57 72V22\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0.88;0.88;0.44;0.44;0;0\" keyTimes=\"0;.12;.3;.45;.62;.8;1\" dur=\"8s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(0)\"><path class=\"mv-b\" d=\"M-8 0H8M-8 0v-3M8 0v-3\"/><path class=\"mv-r\" d=\"M-12.5-3.4h9M3.5-3.4h9\"/><path class=\"mv-n\" d=\"M-2.4 1.4h4.8v2.8h-4.8z\"/></g><animateMotion dur=\"8s\" repeatCount=\"indefinite\" rotate=\"0\" path=\"M57 72V22\" keyTimes=\"0;.12;.3;.45;.62;.8;1\" keyPoints=\"0;.12;.12;.56;.56;1;1\" calcMode=\"linear\"/></g></svg>", "race": "<svg class=\"mv\" viewBox=\"0 0 160 96\" fill=\"none\" aria-hidden=\"true\"><path class=\"mv-c\" d=\"M38 53v14\"/><path class=\"mv-c\" d=\"M73 22h14\"/><path class=\"mv-c\" d=\"M119 40h14\"/><path class=\"mv-c\" d=\"M96 67v14\"/><path class=\"mv-l\" d=\"M22 74C22 40 52 60 60 38S92 6 110 22 140 60 112 72 50 88 22 74Z\"/><path class=\"mv-t\" pathLength=\"1\" d=\"M22 74C22 40 52 60 60 38S92 6 110 22 140 60 112 72 50 88 22 74Z\"><animate attributeName=\"stroke-dashoffset\" values=\"1;0\" dur=\"5s\" repeatCount=\"indefinite\"/></path><g class=\"mv-d\"><g transform=\"rotate(90)\"><path class=\"mv-b\" d=\"M-4.6-4.6 4.6 4.6M-4.6 4.6 4.6-4.6\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"-5\" r=\"3\"/><circle class=\"mv-r\" cx=\"-5\" cy=\"5\" r=\"3\"/><circle class=\"mv-r\" cx=\"5\" cy=\"5\" r=\"3\"/><path class=\"mv-n\" d=\"m0-13 4 6.6h-8z\"/></g><animateMotion dur=\"5s\" repeatCount=\"indefinite\" rotate=\"auto\" path=\"M22 74C22 40 52 60 60 38S92 6 110 22 140 60 112 72 50 88 22 74Z\" calcMode=\"linear\"/></g></svg>"};
const icon = (name, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const UI = {
  rumble(strong, weak, ms) { try { GP.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); if (!GP.connected && touchSticksOn()) navigator.vibrate?.(ms / 5); } catch { } },
  pulse(kind = 'ok') { // a glow at the edge of the screen: green for a hit, red for a crash
    const p = $('#pulse'); p.className = kind; if (!stillMenu.matches) p.animate([{ opacity: 0 }, { opacity: 1, offset: .18 }, { opacity: 0 }], { duration: kind === 'bad' ? 1100 : 650, easing: 'ease-out' });
  },
  slide(seg, on) { // move the thumb of a segmented switch under the active button
    const b = [...seg.querySelectorAll('button')].find(on), t = seg.querySelector('i'); if (!b) return;
    seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    if (b.offsetWidth) { t.style.width = b.offsetWidth + 'px'; t.style.transform = `translateX(${b.offsetLeft}px)`; }
  },
  modeCard(m) {
    const e = $('#modeCard');
    clearTimeout(UI.mt);
    e.hidden = false;
    e.innerHTML = `<b>${MODES[m].name}</b> ${Math.round(U.s(MODES[m].vmax))} ${U.us()}  ·  ${avoidOn() ? 'Sensors on' : 'Sensors off'}`;
    UI.mt = setTimeout(() => e.hidden = true, 1800);
  },
  stars: n => `<div class="stars" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => `<span class="${i < n ? 'on' : ''}" style="--i:${i}">${icon('star')}</span>`).join('')}</div>`,
  confetti() {
    if (stillMenu.matches) return;
    const c = $('#fx'), g = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, cols = ['#ff7a1a', '#46c8ff', '#f3f5f6', '#3ddc84', '#ffc83d']; c.hidden = false;
    const P = Array.from({ length: 130 }, (_, i) => { const s = i % 2 ? 1 : -1, a = -Math.PI / 2 - s * (.25 + Math.random() * .6), v = H * (.9 + Math.random() * .8); return { x: W / 2 - s * W * .34, y: H * .82, vx: Math.cos(a) * v * .72, vy: Math.sin(a) * v, r: Math.random() * 6, w: 5 + Math.random() * 7, h: 8 + Math.random() * 9, s: (Math.random() - .5) * 14, c: cols[i % 5] }; });
    let last = performance.now(), t = 0; const id = UI.cid = {};
    const step = now => {
      const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; if (UI.cid !== id) return; g.clearRect(0, 0, W, H);
      if (t > 3.4) { c.hidden = true; return; }
      for (const p of P) { p.vy += H * 1.5 * dt; p.vx *= 1 - 1.6 * dt; p.vy *= 1 - 1.1 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.s * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.r * 1.7)); g.globalAlpha = clamp(3.4 - t, 0, 1); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); }
      requestAnimationFrame(step);
    }; requestAnimationFrame(step);
  }
};
// Per-frame interface state that has to feel immediate.
function updateMotionUI() {
  const hs = Math.hypot(D.vel.x, D.vel.z);
  $('#speedVig').style.opacity = (smoothstep(8, 21, hs) * .85).toFixed(2);
  if (L.cur && !D.crashed) updateStickCoach();
  showInputHint();
}
/* ---------- toasts ---------- */
let lastToast = '', lastToastT = 0;
function toast(msg, cls = '', ms = 2600) {
  const now = performance.now(); if (msg === lastToast && now - lastToastT < 1500) return; lastToast = msg; lastToastT = now;
  const box = $('#toasts'), t = document.createElement('div'); t.className = 'toast ' + cls; t.textContent = msg; box.appendChild(t);
  // Reserve the picture for flying. Keep an urgent warning ahead of routine feedback.
  for (const old of [...box.children]) if (old !== t && (cls === 'crit' || !old.classList.contains('crit'))) old.remove();
  if (box.children.length > 1) t.remove();
  setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.remove(), 400); }, ms);
}

/* ---------- controls ---------- */
const ZOOM_STEPS = [1, 2, 4, 7, 14, 28];
const FN = { held: false, usedZoom: false, cooldown: 0 };
function setMode(m) { if (D.mode === m) return; D.mode = m; if (L.cur?.steps[L.step].control !== 'modeBadge') UI.modeCard(m); sfx.beep(m === 'S' ? 1200 : 900); }
function togglePV() { rcPress('rcPV'); if (D.rec) stopRec(); D.video = !D.video; toast(D.video ? 'Video mode' : 'Photo mode'); }
function startRec() {
  if (APP.paused || recording) return;
  const canvas = document.createElement('canvas');
  if (!window.MediaRecorder || !canvas.captureStream) return toast('This browser cannot record video');
  canvas.width = 960; canvas.height = 540;
  let stream;
  try {
    const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    stream = canvas.captureStream(24);
    const mimeType = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find(type => MediaRecorder.isTypeSupported?.(type));
    const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), videoBitsPerSecond: 2500000 });
    const session = { ctx, recorder, next: 0, started: performance.now(), chunks: [] };
    recorder.ondataavailable = e => { if (e.data.size) session.chunks.push(e.data); };
    recorder.onerror = () => { session.failed = true; if (recording === session) stopRec(); };
    recorder.onstop = () => {
      if (recording === session) stopRec();
      if (session.failed || !session.chunks.length) return toast('Couldn’t save the clip. Close other tabs or lower the graphics quality in Settings and try again.', 'warn', 4200);
      const type = session.chunks[0].type || recorder.mimeType;
      const blob = new Blob(session.chunks, { type });
      if (blob.size < 32) return toast('Clip too short to save. Try recording for longer.', 'warn');
      saveMedia(clips, blob, type.includes('mp4') ? 'mp4' : 'webm', 5);
      toast(`Clip added to Gallery (${fmtT(session.duration)})`, 'ok');
    };
    recorder.start(1000);
    recording = session; D.rec = true; D.recT = 0;
  } catch {
    stream?.getTracks().forEach(track => track.stop());
    return toast('Couldn’t start recording. Try again.', 'warn');
  }
  sfx.beep(1000);
}
function stopRec() {
  if (!recording) return;
  const { recorder, started, failed } = recording;
  recording.duration = (performance.now() - recording.started) / 1000;
  recording = null; D.rec = false;
  // Give a newly started encoder time to flush its first frame on a quick double tap.
  const finish = () => {
    if (recorder.state !== 'inactive') recorder.stop();
    recorder.stream.getTracks().forEach(track => track.stop());
  };
  const remaining = 1000 - (performance.now() - started);
  if (!failed && remaining > 0) setTimeout(finish, remaining);
  else finish();
  sfx.beep(700);
}
function shutter() { if (APP.paused) return; rcPress('rcShutter'); if (D.video) { D.rec ? stopRec() : startRec(); } else APP.photoReq = true; }
function fnButton() { rcPress('rcFn'); D.gimbalTarget = Math.abs(D.gimbal) > 2 ? 0 : -90; sfx.beep(800); }
function cycleZoom() { const i = ZOOM_STEPS.indexOf(D.zoom); setZoom(ZOOM_STEPS[(i + 1) % ZOOM_STEPS.length]); }
function stepZoom(dir) { const i = ZOOM_STEPS.indexOf(D.zoom), cur = i < 0 ? 0 : i, nx = clamp(cur + dir, 0, ZOOM_STEPS.length - 1); if (nx !== cur) setZoom(ZOOM_STEPS[nx]); }
function setZoom(z) {
  D.zoom = z;
  for (const b of $$('#zoom button')) {
    b.classList.toggle('on', +b.dataset.z === z);
    b.setAttribute('aria-pressed', +b.dataset.z === z);
  }
  if (VIEW.mode !== 'fpv' && !D.locked) toast(`${z}× zoom · ${z >= 7 ? 'Telephoto' : 'Wide'} lens`, '', 1400);
}
function pausePress() {
  if (L.cur) L.st.paused = true;
  const countdown = D.lowBatT > 0 || D.rthPrompt, automatic = D.auto?.type;
  if (countdown) APP.cancelRth();
  if (!D.gps) {
    if (automatic && automatic !== 'force') endAuto();
    if (automatic === 'force') toast('Battery critically low. Landing continues.', 'crit');
    else toast('No GPS. Steer gently against the drift to slow down.', 'warn');
    return;
  }
  if (automatic && automatic !== 'force') endAuto({ rth: 'Return cancelled', land: 'Landing cancelled', takeoff: 'Take-off cancelled' }[automatic]);
  if (D.airborne) { D.pauseT = 2.5; D.pauseAge = 0; D.pauseNeutral = false; D.hold = null; D.altHold = null; }
  if (automatic === 'force') toast('Battery critically low. Landing continues.', 'crit');
  else if (!automatic && !countdown) toast(D.airborne ? 'Braking to a hover' : 'Use this in flight to brake and hover.');
  sfx.beep(700);
}
const HOLD = { rth: { t: 0, on: false, fired: false, btn: '#btnRth' }, to: { t: 0, on: false, fired: false, btn: '#btnTakeoff' } };
// Track who pressed each button. A released key or unplugged controller
// must never finish (or cancel) another input device’s command.
function holdStart(k, source = 'remote') {
  if (APP.paused || D.crashed) return;
  initAudio();
  const H = HOLD[k]; if (H.on) return;
  H.on = true; H.t = 0; H.at = performance.now(); H.fired = false;
  H.source = source; H.command = k === 'rth' ? 'rth' : D.airborne ? 'land' : 'takeoff';
  $(H.btn).classList.add('holding');
}
function holdCancel(k, source) {
  const H = HOLD[k]; if (source != null && H.source !== source) return;
  H.on = false; H.t = 0; H.source = null;
  const b = $(H.btn); b.classList.remove('holding'); b.querySelector('.prog').style.setProperty('--p', 0);
}
function holdAge(H) { return H.on ? Math.max(H.t, (performance.now() - H.at) / 1000) : 0; }
function fireHold(H) {
  if (H.fired || !H.on || APP.paused || D.crashed) return;
  H.fired = true;
  sfx.beep(1300);
  startAuto(H.command);
}
function holdEnd(k, source = 'remote') {
  const H = HOLD[k]; if (!H.on || H.source !== source) return;
  // Even if the GPU stalled across the one-second mark, honour the real hold.
  if (holdAge(H) >= 1) fireHold(H);
  if (!H.fired && !APP.paused && !D.crashed) {
    if (k === 'rth' && source === 'button' && D.auto?.type !== 'rth' && !D.rthPrompt) toast(D.airborne ? `Hold ${$('#rthLbl').textContent} for 1 second` : 'Take off before returning home');
    else if (k === 'rth') pausePress();
    else if (source === 'button') toast(D.airborne ? 'Hold for 1 second to land' : 'Hold for 1 second to take off');
    else toast(`Hold ${source === 'gamepad' ? 'Start' : 'T'} for 1 second to ${D.airborne ? 'land' : 'take off'}`);
  }
  holdCancel(k);
}
function updateHolds(dt) {
  for (const k in HOLD) {
    const H = HOLD[k]; if (!H.on) continue;
    H.t += dt;
    const age = holdAge(H);
    if (age >= 1) fireHold(H);
    $(H.btn + ' .prog').style.setProperty('--p', H.fired ? 1 : age);
  }
}
const fmtT = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ---------- cameras ---------- */
const CHASE = { dist: 1.22, pitch: .126 };
const VIEW = { mode: 'chase', oy: 0, op: CHASE.pitch, dist: CHASE.dist, chaseYaw: 0, off: new V3(0, .4, CHASE.dist), pt: new V3(), pz: 1, az: 1, vel: new V3(), roll: 0, blend: null, shot: null, sx: 0, sy: 0 };
const VIEWNAME = { chase: 'Chase', fpv: 'Drone camera', pilot: 'Pilot', cine: 'Cinema' };
// Glide between viewpoints instead of cutting. The start is stored relative to the aircraft so it keeps up.
function blendFrom(source, secs, lift = 0, sx = 0, sy = 0) {
  if (stillMenu.matches) return;
  VIEW.blend = {
    t: 0, secs, lift, from: VIEW.mode, pilotEye: VIEW.mode === 'pilot' ? source.position.clone() : null,
    pos: source.position.clone().sub(D.pos), quat: source.quaternion.clone(), fov: source.fov, sx, sy
  };
}
let cleanTimer;
function setCleanView(on) {
  if (!!VIEW.clean === on) return;
  dismissFlightPop();
  VIEW.blend = null;
  clearTimeout(cleanTimer);
  const hint = $('#cleanHint');
  hint.hidden = true;
  if (on) {
    VIEW.previousView = VIEW.mode;
    VIEW.previousRemote = VIEW.cameraRemote;
    setView('fpv', true);
    VIEW.cameraRemote = false;
    hint.textContent = touchSticksOn() ? 'Drag in the bottom corners to fly. Tap the centre to show controls.' : 'Press B or click the view to show controls.';
    hint.hidden = false;
    cleanTimer = setTimeout(() => hint.hidden = true, 2400);
  }
  VIEW.clean = on;
  COURSE.group.visible = !on;
  $('#app').classList.toggle('camera-only',on);
  if (!on) {
    setView(VIEW.previousView || 'chase', true);
    VIEW.cameraRemote = VIEW.previousRemote;
  }
  applyLayout();
}
$('#btnClean').onclick = () => setCleanView(true);
glCanvas.addEventListener('click', () => { if (VIEW.clean) setCleanView(false); });
function setView(m, quiet) {
  if (VIEW.clean) setCleanView(false);
  dismissFlightPop();
  if (m !== VIEW.mode) {
    if (!quiet && !APP.paused) blendFrom(cam, m === 'fpv' || VIEW.mode === 'fpv' ? .62 : .85, m === 'fpv' || VIEW.mode === 'fpv' ? .32 : 0);
    VIEW.cameraRemote = false; VIEW.shot = null;
    VIEW.pt.copy(D.pos);
  }
  VIEW.mode = m;
  if (quiet) {
    VIEW.blend = null; VIEW.chaseYaw = D.yaw; VIEW.gy = -D.yaw; VIEW.oy = 0;
    VIEW.vel.copy(D.vel); VIEW.roll = 0;
    VIEW.off.set(-Math.sin(D.yaw)*VIEW.dist,.075+Math.sin(VIEW.op)*VIEW.dist,Math.cos(D.yaw)*VIEW.dist);
  }
  applyLayout();
  if (L.cur) L.st.view = m;
}
function refreshViewButtons() {
  const m = VIEW.mode, name = VIEWNAME[m];
  $('#viewLbl').textContent = name;
  $('#btnView').setAttribute('aria-label', `Choose camera view, now ${name}`);
  $('#btnView .viewIcon use').setAttribute('href', '#i-' + ({fpv:'onboard', cine:'film'}[m] || m));
  $('#viewSwitch').classList.toggle('other-view', m === 'pilot' || m === 'cine');
  $$('#viewSwitch [data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === m));
}
function cycleView() { const o = ['chase', 'fpv', 'pilot', 'cine']; setView(o[(o.indexOf(VIEW.mode) + 1) % 4]); }
function fpvFov(aspect) { return 2 * Math.atan(Math.tan(42 * DEG) / Math.hypot(1, aspect) / D.zoomS) / DEG; }
const _gp = new V3(), _q = new THREE.Quaternion();
const _bp = new V3(), _bq = new V3(), _look = new V3(), _bs = new THREE.Quaternion();
function updateCameras(dt, aspect) {
  D.zoomS *= Math.pow(D.zoom / D.zoomS, 1 - Math.exp(-dt * 9));
  // The tele window sits 15 mm higher and slightly to the left of the wide lens.
  const tele = smoothstep(4, 7, D.zoomS);
  VIEW.lensY = lerp(-.0026, .01248, tele);
  fpvCam.position.copy(gimbal.localToWorld(_gp.set(lerp(-.00015, -.0032, tele), VIEW.lensY, -.0195)));
  fpvCam.quaternion.copy(gimbal.quaternion);
  if (VIEW.dbg) { cam.position.set(...VIEW.dbg.pos); cam.lookAt(...VIEW.dbg.tgt); cam.fov = VIEW.dbg.fov || 35; cam.near = 0.01; return; }
  const changed = VIEW.lastMode !== VIEW.mode;
  if (changed) { VIEW.clearance = Infinity; VIEW.lastMode = VIEW.mode; }
  cam.near = VIEW.mode === 'fpv' ? .03 : .05;
  VIEW.sx = VIEW.sy = 0;
  if (VIEW.mode === 'fpv') {
    cam.position.copy(fpvCam.position); cam.quaternion.copy(fpvCam.quaternion); cam.fov = fpvFov(aspect);
  } else if (VIEW.mode === 'chase') chaseCamera(dt, aspect, changed);
  else if (VIEW.mode === 'cine') cinemaCamera(dt, aspect);
  else pilotCamera(dt, aspect, changed);
  D.impact = Math.max(0, D.impact - dt * 2.6);
  if (stillMenu.matches) VIEW.blend = null;
  if (VIEW.blend) blendCameras(dt, VIEW.blend);
}
function blendCameras(dt, b) {
  b.t += dt / b.secs;
  if (b.t >= 1) { VIEW.blend = null; return; }
  const e = smoothstep(0, 1, b.t);
  _bq.subVectors(cam.position, D.pos); _q.copy(cam.quaternion);
  _bp.copy(b.pos);
  if (b.pilotEye) _bp.subVectors(b.pilotEye, D.pos);
  if (VIEW.mode === 'fpv' || b.from === 'fpv') {
    // Approach from above the airframe so the moving lens does not pass through the battery.
    const close = b.from === 'fpv' ? 1 - e : e;
    const travel = b.from === 'pilot' || VIEW.mode === 'pilot' ? close * (2 - close) : close;
    cam.position.lerpVectors(_bp, _bq, b.from === 'fpv' ? 1 - travel : travel).add(D.pos);
    cam.position.y += Math.sin(Math.PI * close) * .66;
    cam.quaternion.slerpQuaternions(b.quat, _q, e);
  } else {
    // Travel around the subject, interpolating the distance on a log scale for the long trip to the pilot.
    const a0 = Math.atan2(_bp.x, _bp.z), a1 = Math.atan2(_bq.x, _bq.z);
    b.turn ??= wrapPi(a1 - a0);
    b.turn += wrapPi(a1 - a0 - b.turn);
    const a = a0 + b.turn * e;
    const r = Math.max(.001, Math.hypot(_bp.x, _bp.z)), to = Math.max(.001, Math.hypot(_bq.x, _bq.z));
    const fromDist = Math.hypot(_bp.y, r), toDist = Math.hypot(_bq.y, to);
    const dist = fromDist * Math.pow(toDist / fromDist, e);
    const pitch = lerp(Math.atan2(_bp.y, r), Math.atan2(_bq.y, to), e);
    const span = dist * Math.cos(pitch);
    const y = dist * Math.sin(pitch) + Math.sin(Math.PI * e) * b.lift;
    cam.position.set(D.pos.x + Math.sin(a) * span, D.pos.y + y, D.pos.z + Math.cos(a) * span);
    cam.position.y = Math.max(cam.position.y, terrainH(cam.position.x, cam.position.z) + .12);
    cam.lookAt(D.pos); _bs.copy(cam.quaternion);
    cam.quaternion.slerpQuaternions(b.quat, _bs, smoothstep(0, .42, e)).slerp(_q, smoothstep(.58, 1, e));
  }
  cam.fov = lerp(b.fov, cam.fov, e);
  VIEW.sx = b.sx * (1 - e); VIEW.sy = b.sy * (1 - e);
}
// Set elevation and radius independently. A rapid reversal never pulls a chord through the aircraft.
function frameAircraft(dt, aspect, angle, pitch, radius, frameY) {
  const narrow = clamp(.765 / aspect, 1, 2.8);
  radius *= narrow;
  const flat = Math.cos(pitch) * radius;
  cam.position.set(Math.sin(angle) * flat, Math.sin(pitch) * radius, Math.cos(angle) * flat).add(drone.position);
  clipCam(drone.position, cam.position);
  const reach = cam.position.distanceTo(drone.position);
  // Pull in immediately at a wall, ease back out once the line of sight clears.
  VIEW.clearance = reach <= VIEW.clearance ? reach : lerp(VIEW.clearance, reach, 1 - Math.exp(-dt * 6));
  VIEW.off.subVectors(cam.position, drone.position).setLength(VIEW.clearance);
  const safe = .84 * narrow;
  if (VIEW.clearance < safe) {
    // Rise along a wall rather than looking through it. Preserve heading even if the nose touches it.
    if (!reach) VIEW.off.set(Math.sin(angle) * .01, 0, Math.cos(angle) * .01);
    VIEW.off.y = Math.sqrt(safe * safe - VIEW.off.x ** 2 - VIEW.off.z ** 2);
  }
  cam.position.copy(drone.position).add(VIEW.off);
  cam.position.y = Math.max(cam.position.y, terrainH(cam.position.x, cam.position.z) + .20);
  cam.lookAt(drone.position);
  // Aim above the subject, expressed as a fraction of the frame so a wide display keeps its horizon.
  cam.rotateX(Math.atan((2 * frameY - 1) * Math.tan(.5 * cam.fov * DEG)));
}
function chaseCamera(dt, aspect, changed) {
  const still = stillMenu.matches;
  const k = 1 - Math.exp(-dt * 8);
  VIEW.chaseYaw = wrapPi(VIEW.chaseYaw + wrapPi(D.yaw + D.yawRate * .06 - VIEW.chaseYaw) * k);
  VIEW.vel.lerp(D.vel, 1 - Math.exp(-dt * 4.8));
  const speed = still ? 0 : smoothstep(1, 19, Math.hypot(VIEW.vel.x, VIEW.vel.z));
  const follow = changed || still ? 1 : 1 - Math.exp(-dt * 15);
  VIEW.orbit ??= 0;
  VIEW.orbit = wrapPi(VIEW.orbit + wrapPi(VIEW.oy - VIEW.orbit) * follow);
  VIEW.pitch = lerp(VIEW.pitch ?? CHASE.pitch, VIEW.op, follow);
  VIEW.range = lerp(VIEW.range ?? CHASE.dist, VIEW.dist, follow);
  const yaw = VIEW.chaseYaw + VIEW.orbit;
  const pitch = VIEW.pitch + .024 * smoothstep(1, 12, D.agl) + speed * .035;
  const elevation = clamp(VIEW.vel.y * .004, -.02, .025);
  cam.fov = 50 + 10 * smoothstep(.98, .45, aspect) + speed * 6;
  const framing = lerp(.55, .587, smoothstep(.55, 1.15, aspect));
  frameAircraft(dt, aspect, -yaw, pitch, VIEW.range * (1 + speed * .07), framing + elevation);
  const side = D.tilt.x * Math.cos(yaw) + D.tilt.y * Math.sin(yaw);
  VIEW.roll = lerp(VIEW.roll, clamp(-side * .003 - D.yawRate * .008 * speed, -.027, .027), 1 - Math.exp(-dt * 4));
  if (!still) cam.rotateZ(VIEW.roll);
}
function pilotCamera(dt, aspect, changed) {
  const still = stillMenu.matches, t = simT;
  cam.position.set(PILOT.x, PILOT.y + 1.66, PILOT.z);
  if (!still) cam.position.y += .003 * Math.sin(t * 1.55);
  const far = cam.position.distanceTo(D.pos);
  // Follow the angle a spotter would turn through, keeping a fast pass inside the view at high magnification.
  const zoom = clamp(far / 10, 1, 4.6);
  VIEW.az = lerp(VIEW.az, zoom, changed ? 1 : 1 - Math.exp(-dt * 3.8));
  VIEW.scopeZoom = lerp(VIEW.scopeZoom ?? 1, VIEW.pz, changed || still ? 1 : 1 - Math.exp(-dt * 10));
  const span = Math.max(.46 / Math.max(.4, far) / Math.min(1, aspect), .424 / (VIEW.scopeZoom * VIEW.az));
  cam.fov = clamp(2 * Math.atan(span) / DEG, 3, 80);
  VIEW.pt.lerp(D.pos, changed || still ? 1 : 1 - Math.exp(-dt * 11));
  _look.subVectors(VIEW.pt, D.pos).clampLength(0, far * span * Math.min(aspect, 1) * .25);
  VIEW.pt.copy(D.pos).add(_look);
  // Near the zenith the apparent azimuth can jump by half a turn in one frame. Turn the head
  // gradually there and ease back to a level horizon as the aircraft clears the pilot.
  _look.subVectors(VIEW.pt, cam.position);
  const bearing = Math.atan2(-_look.x, -_look.z);
  const up = Math.atan2(_look.y, Math.hypot(_look.x, _look.z));
  if (changed) VIEW.bearing = bearing;
  const delta = wrapPi(bearing - VIEW.bearing);
  VIEW.bearing = wrapPi(VIEW.bearing + clamp(delta, -dt * 3.8, dt * 3.8));
  cam.rotation.set(up, bearing, 0, 'YXZ');
  cam.rotateZ(wrapPi(bearing - VIEW.bearing) * Math.sign(up) * smoothstep(1.14, 1.48, Math.abs(up)));
  cam.rotateY(VIEW.lookX || 0); cam.rotateX(VIEW.lookY || 0);
  if (!VIEW.looking) {
    VIEW.lookX = (VIEW.lookX || 0) * Math.exp(-dt * 3.8);
    VIEW.lookY = (VIEW.lookY || 0) * Math.exp(-dt * 3.8);
  }
}
// One continuous dolly. Hovering reveals successive sides of the aircraft. In motion the camera
// eases behind its path and stays on the same shoulder even when the pilot yaws independently.
function cinemaCamera(dt, aspect) {
  const still = stillMenu.matches;
  const s = VIEW.shot ||= { angle: -D.yaw + .65, time: 0, moving: 0 };
  const speed = Math.hypot(D.vel.x, D.vel.z);
  if (still) s.angle = -D.yaw + .65;
  else {
    s.time += dt;
    s.moving = lerp(s.moving, smoothstep(.8, 4, speed), 1 - Math.exp(-dt * 1.6));
    const target = Math.atan2(-D.vel.x, -D.vel.z) + .66;
    const turn = clamp(wrapPi(target - s.angle) * 1.5, -.82, .82);
    s.angle = wrapPi(s.angle + dt * lerp(.21, turn, s.moving));
  }
  const glide = .5 - .5 * Math.cos(s.time * .39);
  const pitch = lerp(.135, .49, glide) + .06 * s.moving;
  const radius = lerp(1.38, 2.42, glide) + .42 * s.moving;
  cam.fov = 40 + 7 * s.moving + 12 * smoothstep(.98, .45, aspect);
  frameAircraft(dt, aspect, s.angle, pitch, radius, .558);
}
// A swept line to the camera covers roofs, walls, tree canopies, trunks and lamp posts.
function clipCam(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz);
  if (len < .01) return;
  const ux = dx / len, uy = dy / len, uz = dz / len;
  let stop = len;
  for (const o of NEAR) {
    if (Math.abs(o.cx - a.x) > o.R + stop + .12 || Math.abs(o.cz - a.z) > o.R + stop + .12) continue;
    let t = 0;
    for (let i = 0; i < 12 && t < stop; i++) {
      const free = sdfObs(o, a.x + ux*t, a.y + uy*t, a.z + uz*t) - .09;
      if (free < .004) { stop = t; break; }
      t += free;
    }
  }
  if (stop < len) b.set(a.x + ux * stop, a.y + uy * stop, a.z + uz * stop);
}
function centerCamera() {
  if (VIEW.mode === 'fpv') D.gimbalTarget = 0;
  else if (VIEW.mode === 'pilot') { VIEW.pz = 1; VIEW.lookX = VIEW.lookY = 0; }
  else if (VIEW.mode === 'chase') { VIEW.oy = 0; VIEW.op = CHASE.pitch; VIEW.dist = CHASE.dist; }
}
{
  // Only gestures that begin on the picture belong to the camera. The two sticks keep their own pointers.
  let drag = null, tap = null, ignoreClick = false;
  glCanvas.addEventListener('pointerdown', e => {
    if (drag || e.button !== 0 || APP.paused || VIEW.mode === 'cine') return;
    initAudio();
    const x = e.clientX, y = e.clientY;
    ignoreClick = false;
    drag = { id: e.pointerId, x, y, mode: VIEW.mode, time: e.timeStamp, oy: VIEW.oy, op: VIEW.op,
      lookX: VIEW.lookX || 0, lookY: VIEW.lookY || 0, tilt: D.gimbal, moving: false };
    glCanvas.setPointerCapture(e.pointerId);
  });
  glCanvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId || APP.paused || VIEW.mode !== drag.mode) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moving && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 6 : 3)) return;
    drag.moving = ignoreClick = true;
    if (VIEW.mode === 'chase') {
      VIEW.oy = wrapPi(drag.oy - dx * Math.PI / clamp(innerWidth * .56, 310, 680));
      VIEW.op = clamp(drag.op + dy * 2.1 / clamp(innerHeight, 380, 850), .03, 1.36);
    } else if (VIEW.mode === 'pilot') {
      VIEW.looking = true;
      const k = 2 * Math.tan(.5 * cam.fov * DEG) / innerHeight;
      VIEW.lookX = clamp(drag.lookX + dx * k, -2.4, 2.4);
      VIEW.lookY = clamp(drag.lookY + dy * k, -1.2, 1.2);
    } else if (VIEW.mode === 'fpv') {
      const range = clamp(fpvFov(innerWidth / innerHeight) * 1.7, 18, 125);
      D.gimbalTarget = clamp(drag.tilt - dy * range / innerHeight, -90, 35);
      gimbalShown = 1.6;
    }
  });
  const release = e => {
    if (drag?.id !== e.pointerId) return;
    if (e.type === 'pointerup' && !drag.moving && e.pointerType === 'touch' && e.timeStamp - drag.time < 500) {
      if (VIEW.clean) {
        // A tap following a swipe does not always produce a click on mobile.
        setCleanView(false); tap = null; ignoreClick = true;
      } else if (tap && tap.mode === VIEW.mode && e.timeStamp - tap.time < 325 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 26) {
        centerCamera(); tap = null; ignoreClick = true;
      } else tap = { mode: VIEW.mode, x: e.clientX, y: e.clientY, time: e.timeStamp };
    } else tap = null;
    drag = null; VIEW.looking = false;
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) glCanvas.addEventListener(type, release);
  glCanvas.addEventListener('click', e => {
    if (ignoreClick) { e.stopImmediatePropagation(); e.preventDefault(); ignoreClick = false; }
  }, true);
  glCanvas.addEventListener('dblclick', centerCamera);
  glCanvas.addEventListener('wheel', e => {
    if (APP.paused || e.ctrlKey || (VIEW.mode !== 'chase' && VIEW.mode !== 'pilot')) return;
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    const factor = Math.exp(clamp(pixels * .0012, -.24, .24));
    if (VIEW.mode === 'chase') VIEW.dist = clamp(VIEW.dist * factor, .90, 30);
    else VIEW.pz = clamp(VIEW.pz / factor, 1, 6);
  }, { passive: false });
}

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

/* ---------- HUD ---------- */
const hud = { t: 0 };
const fix1 = v => (Math.abs(v) < .05 ? 0 : v).toFixed(1); // never "-0.0"
const COMPACT = matchMedia('(max-width: 720px), (max-height: 530px)'); // same line the phone styles use
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; }; // the HUD runs ten times a second, so leave what has not changed
const FORCED = 'Forced landing, low battery';
// What the phone on the remote shows, in the words of the real app.
function statusOf(bar) {
  if (D.crashed) return ['Aircraft crashed', 'crit'];
  if (D.locked) return ['Motors locked', ''];
  const fix = D.gps ? 'GPS' : 'ATTI', w = D.gps ? '' : 'warn';
  if (D.auto) return [{ takeoff: 'Taking off', land: 'Landing', rth: D.auto.phase === 'land' ? 'Landing at home' : 'Returning home', force: FORCED }[D.auto.type], D.auto.type === 'force' ? 'crit' : 'warn'];
  if (D.lowBatT > 0 && !bar) return [`Low battery, RTH in ${Math.ceil(D.lowBatT)} s`, 'crit']; // the top bar leaves this to the red message below it
  if (!D.airborne) return [D.motors ? `Motors on (${fix})` : `Ready to Go (${fix})`, w];
  return [`In Flight (${fix})`, w];
}
function beginnerStatusOf() {
  const short = COMPACT.matches || innerWidth <= 860;
  if (D.crashed) return ['Crashed', 'crit'];
  if (D.locked) return [short ? 'Locked' : 'Motors locked', ''];
  const w = D.gps ? '' : 'warn';
  if (D.auto) return [{ takeoff: 'Taking off', land: 'Landing', rth: D.auto.phase === 'land' ? 'Landing' : innerWidth <= 1100 || short ? 'Returning' : 'Returning home', force: innerWidth <= 1100 || short ? 'Low battery · landing' : FORCED }[D.auto.type], D.auto.type === 'force' ? 'crit' : ''];
  if (D.gps && D.airborne && Math.hypot(D.vel.x,D.vel.y,D.vel.z) < .27) return ['Hovering', ''];
  if (short && !w) return [D.airborne ? 'Flying' : D.motors ? 'Motors on' : 'Ready', ''];
  if (!D.airborne) return [D.gps ? (D.motors ? 'Motors running' : 'Ready to fly') : short ? 'No GPS' : D.motors ? 'Motors running, no GPS' : 'No GPS, will drift', w];
  return [D.gps ? 'In flight' : short ? 'Drifting' : 'Drifting, no GPS', w];
}
function updateCamRail() {
  const camera = VIEW.mode === 'fpv', shots = ['cine','inspect'].includes(L.cur?.id);
  const tutorial = L.cur?.id === 'remote' && touchSticksOn() && (L.step === 6 || L.step === 7);
  const show = camera || shots || S.hudMode === 'pro' || D.rec;
  $('#app').classList.toggle('camera-view', camera);
  $('#rightrail').hidden = !show;
  $('#camTools').hidden = !show;
  $('#btnCamToggle').hidden = tutorial;
  if (flightPop?.panel !== $('#touchTilt')) $('#touchTilt').hidden = !tutorial;
}
function applyHudMode() {
  const beg = S.hudMode !== 'pro';
  $('#app').classList.toggle('hud-beginner', beg);
  $('#app').classList.toggle('hud-pro', !beg);
  $('#hudModeLbl').textContent = beg ? 'Show pro instruments' : 'Show beginner instruments';
  $('#rthLbl').textContent = beg ? 'Return' : 'RTH';
  $('#pauseLbl').textContent = 'Hover';
  $('#lblH').textContent = beg ? 'Height' : 'H';
  $('#lblD').textContent = beg ? 'Distance' : 'D';
  $('#lblHS').textContent = beg ? 'Speed' : 'H.S';
  $('#lblVS').textContent = beg ? 'Vertical' : 'V.S';
  $('#hudChoice').value = S.hudMode;
  updateCamRail();
  hud.t = 0;
}
function setHudMode(mode, quiet) {
  S.hudMode = mode === 'pro' ? 'pro' : 'beginner';
  saveS(); applyHudMode();
  if (L.cur) renderLesson();
  if (COACH.active) renderCoach();
  if (!quiet) toast(S.hudMode === 'beginner' ? 'Beginner instruments' : 'Pro instruments', 'ok', 1300);
}
// Text, level, and the short form a phone has room for.
function warningOf() {
  if (D.crashed || D.auto?.type === 'force') return ['', ''];
  if (D.battery < 10 && !(D.lowBatT > 0)) return ['Battery critically low', 'crit', 'Battery low'];
  if (D.braking && D.airborne) return ['Braking for an obstacle', 'crit', 'Obstacle'];
  if (D.apasBypass && D.airborne) return ['', ''];
  if (WORLD.city && D.airborne && CITY.over > .35) return ['People below · Steer clear', 'warn', 'People below'];
  if (!WORLD.city && D.airborne && D.pos.x > PL_X - 14 && D.pos.x < PL_X + 14 && D.pos.y < 18) return ['Power lines nearby · Sensors miss wires', 'warn', 'Power lines'];
  if (D.altLimit) return [`Height limit reached (${Math.round(U.d(S.maxAlt))} ${U.ud()})`, 'warn', 'Height limit'];
  if (D.windSat) return ['Strong wind · Watch for drift', 'warn', 'Strong wind'];
  // Said once: by the red message while it counts down, by the status while the drone flies home, here otherwise.
  if (D.battery < 25 && !D.auto && !(D.lowBatT > 0 || D.rthPrompt)) return ['Low battery', 'warn', 'Low battery'];
  if (!D.gps) return [D.airborne ? 'Steer against the wind' : 'No position hold', 'warn', D.airborne ? 'Drifting' : 'No GPS'];
  if (D.mode === 'S' && D.airborne && D.auto?.type !== 'rth') return ['Sport · Sensors off', 'warn', 'Sensors off'];
  if (D.airborne && D.overWater) return ['Over water · Watch your height', 'warn', 'Over water'];
  if (D.airborne && Math.hypot(D.pos.x - PILOT.x, D.pos.z - PILOT.z) > 450) return ['Far from pilot · Keep the drone in sight', 'warn', 'Far away'];
  return ['', ''];
}
// One line for screen readers, only when the words change. At most every two seconds, unless it cannot wait.
function speakHUD(text, now) {
  if (APP.paused || text === hud.said || !now && performance.now() - (hud.saidAt || 0) < 2000) return;
  hud.said = text; hud.saidAt = performance.now(); $('#spoken').textContent = text;
}
function updateHUD(dt) {
  hud.t -= dt; if (hud.t > 0) return; hud.t = 0.1;
  put($('#zoomCycle'), D.zoom + '×');
  put($('#tiltReadout'), Math.round(D.gimbal) + '°');
  const heading = (Math.round(D.yaw / DEG) + 360) % 360;
  if (heading !== hud.heading) {
    hud.heading = heading;
    $('#headingArrow').setAttribute('transform', `rotate(${heading} 28 28)`);
    const point = ['N','NE','E','SE','S','SW','W','NW'][Math.round(heading / 45) % 8];
    put($('#heading'), point + ' ' + heading + '°');
    $('#mapButton').setAttribute('aria-label', `Flight map, heading ${heading} degrees ${point}`);
  }
  if (hud.recording !== !!D.rec) { hud.recording = !!D.rec; updateCamRail(); }
  if (!$('#touchTilt').hidden) {
    $('#tiltValue').textContent = Math.round(D.gimbal) + '°';
    if (!$('#tiltSlider').matches(':active')) $('#tiltSlider').value = Math.round(D.gimbal);
  }
  const beg = S.hudMode !== 'pro';
  const rthRem = D.rthPrompt ? Math.ceil(D.rthPrompt.t) : (D.lowBatT > 0 ? Math.ceil(D.lowBatT) : 0), showRth = rthRem > 0 && !D.crashed;
  if (VIEW.clean && (showRth || D.auto?.type === 'force')) setCleanView(false);
  let [st, sc] = beg || COMPACT.matches || innerWidth <= 860 || (D.auto && innerWidth <= 1100) ? beginnerStatusOf() : statusOf(true);
  const [wt, wc, short] = warningOf();
  if (innerWidth <= 980 && short && !sc && !showRth) { st = short; sc = wc; } // no room beside the status on a phone, so the warning takes its place
  $('#status').className = sc; put($('#statusText'), st);
  $('#warnText').className = wc; put($('#warnText'), wt);
  $('#rthBanner').hidden = !showRth;
  if (showRth) put($('#rthMsg'), `Low battery. Returning home in ${rthRem} s`);
  speakHUD(showRth ? `Low battery. Returning home in ${rthRem > 5 ? 10 : 5} seconds.` : [st, wt !== st && wt].filter(Boolean).join('. '), showRth || sc === 'crit');
  if (!D.crashed) hud.last = { h: D.pos.y - D.home.y, v: D.vel.length(), mode: D.mode }; // the crash card reports the moment before
  const mb = $('#modeBadge'), name = COMPACT.matches ? D.mode : MODES[D.mode].name;
  if (hud.badge !== name) { hud.badge = name; mb.innerHTML = name + icon('chevron'); mb.setAttribute('aria-label', `Flight mode, ${MODES[D.mode].name}`); }
  mb.className = D.mode === 'S' ? 's' : D.mode === 'C' ? 'c' : '';
  for (const b of $$('#modeMenu [data-mode]')) {
    const mode = b.dataset.mode, on = mode === D.mode;
    b.setAttribute('aria-pressed', on);
    put(b.querySelector('span'), `${Math.round(U.s(MODES[mode].vmax))} ${U.us()}`);
  }
  const apas = avoidOn();
  const apasEl = $('#indApas');
  apasEl.className = 'ind pro-only' + (!apas ? ' off' : D.apasBypass ? ' bypass' : '');
  put($('#apasLbl'), !apas ? 'Off' : S.avoid === 'bypass' && D.auto?.type !== 'rth' ? 'Bypass' : 'Brake');
  $('#apasIconPath').setAttribute('d', apas ? 'M9 12l2 2 4-4' : 'M9 9l6 6M15 9l-6 6');
  $('#apasChip').hidden = !(D.apasBypass && D.airborne && !D.crashed);
  D.sats = D.gps ? clamp(D.sats + (rnd() < 0.05 ? (rnd() < .5 ? -1 : 1) : 0), WORLD.city ? 10 + Math.round(clamp(D.agl / 8, 0, 8)) : 17, WORLD.city ? 13 + Math.round(clamp(D.agl / 7, 0, 9)) : 23) : 0; // towers hide part of the sky
  put($('#satN'), String(D.sats)); const gb = Math.round(D.sats / 6);
  $$('#gpsBars i').forEach((b, i) => b.classList.toggle('on', i < gb)); $('#gpsBars').classList.toggle('bad', !D.gps);
  const dist = Math.hypot(D.pos.x - PILOT.x, D.pos.z - PILOT.z), rcb = dist < 600 ? 4 : dist < 1200 ? 3 : 2;
  $$('#rcBars i').forEach((b, i) => b.classList.toggle('on', i < rcb));
  const bp = Math.ceil(D.battery); const be = $('#batPct'); put(be, bp + '%'); be.className = D.battery < 10 ? 'crit' : D.battery < 25 ? 'low' : '';
  $('#batFill').setAttribute('width', (12 * D.battery / 100).toFixed(1)); $('#batFill').style.color = D.battery < 10 ? 'var(--red)' : D.battery < 25 ? 'var(--warn)' : '';
  put($('#batV'), batteryVoltage().toFixed(1) + ' V');
  const ftStr = flightTimeStr();
  put($('#flyTime'), ftStr === '∞' ? 'No limit' : ftStr);
  const mins = parseInt(ftStr, 10);
  put($('#flyTimeBeg'), ftStr === '∞' ? '' : mins >= 1 ? `${mins} min` : 'under 1 min');
  const hh = D.pos.y - D.home.y, dd = Math.hypot(D.pos.x - D.home.x, D.pos.z - D.home.z);
  put($('#tH'), fix1(U.d(hh))); put($('#tD'), U.d(dd).toFixed(dd < 100 ? 1 : 0));
  put($('#tHS'), U.s(Math.hypot(D.vel.x, D.vel.z)).toFixed(1)); put($('#tVS'), fix1(U.s(D.vel.y)));
  $('#teleVS').hidden = beg;
  const active = D.airborne || !!D.auto, flying = active && !D.locked;
  const manual = L.cur?.id === 'hover' && L.step <= 1;
  $('#btnTakeoff').hidden = D.locked || !!D.auto || showRth || manual;
  $('#btnRth').hidden = !flying || !!D.auto || !D.gps || showRth;
  $('#btnPause').hidden = !(flying || (D.locked && L.step === 8)) || D.auto?.type === 'force' || showRth;
  put($('#pauseLbl'), D.auto ? 'Cancel' : 'Hover');
  $('#btnPause').setAttribute('aria-label', D.auto ? 'Cancel automatic flight' : 'Stop and hover');
  if ((!D.gps && !D.auto) || (D.auto?.type === 'takeoff' && !D.airborne)) $('#btnPause').hidden = true;
  $('#btnPause').title = D.auto ? 'Cancel automatic flight (Space)' : 'Brake and hover (Space)';
  $('#btnTakeoff').setAttribute('aria-label', D.airborne ? 'Hold for 1 second to land' : 'Hold for 1 second to take off');
  $('#app').classList.toggle('on-pad', !active);
  $('#app').classList.toggle('automatic', !!D.auto);
  $$('.ud').forEach(e => put(e, U.ud())); $$('.us').forEach(e => put(e, U.us()));
  put($('#toLbl'), D.airborne ? 'Land' : 'Take off');
  $('#toArrow').setAttribute('d', D.airborne ? 'M12 4v11M7 10l5 5 5-5' : 'M12 16V5M7 10l5-5 5 5');
  $('#btnTakeoff').classList.toggle('ready-go', !D.airborne && !D.crashed);
  $('#btnRth').classList.toggle('on', D.auto?.type === 'rth');
  put($('#pvLbl'), D.video ? 'Video' : 'Photo'); $('#pvIcon use').setAttribute('href', D.video ? '#i-video' : '#i-camera');
  const sh = $('#btnShutter'); sh.classList.toggle('video', D.video); sh.classList.toggle('recording', !!D.rec);
  const action = D.rec ? 'Stop recording' : D.video ? 'Start recording' : 'Take a photo';
  if (hud.shutter !== action) {
    hud.shutter = action;
    sh.setAttribute('aria-label', action); sh.title = `${action} (P)`;
    const pv = $('#btnPV'), change = D.video ? 'Switch to photo mode' : 'Switch to video mode';
    pv.setAttribute('aria-label', `${D.video ? 'Video' : 'Photo'} mode. ${change}`); pv.title = `${change} (V)`;
  }
  $('#rec').hidden = !D.rec; if (D.rec) put($('#rec span'), fmtT(D.recT));
  const pc = $('#photoCount'); pc.hidden = !APP.photos.length; put(pc, `${APP.photos.length} photo${APP.photos.length === 1 ? '' : 's'}`);
  $('#gimbalScale').style.opacity = gimbalShown > 0 && $('#touchTilt').hidden ? 1 : 0;
  const gy = (35 - D.gimbal) / 125; $('#gKnob').style.top = `calc(${(gy * 100).toFixed(1)}% - 4px)`; put($('#gVal'), Math.round(D.gimbal) + '°'); $('#gVal').style.top = `calc(${(gy * 100).toFixed(1)}% - 10px)`;
  $('#gimbalScale .zero').style.top = (35 / 125 * 100) + '%';
}

/* ---------- mini map (north up) ---------- */
const navCtx = $('#navmap').getContext('2d');
let MAPBOXES = OBST.filter(o => o.k === 0 && o.hx > 3);
function drawNav() {
  const c = navCtx, S2 = 280, R = 108, cx = 140, cy = 140;
  const far = Math.max(Math.hypot(D.pos.x - D.home.x, D.pos.z - D.home.z), Math.hypot(D.pos.x - PILOT.x, D.pos.z - PILOT.z));
  const range = far < 30 ? 40 : far < 80 ? 100 : far < 200 ? 250 : far < 500 ? 600 : 1500; const sc = R / range;
  c.clearRect(0, 0, S2, S2);
  c.save(); c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fillStyle = 'rgba(10,13,14,.8)'; c.fill(); c.clip();
  if (!WORLD.city) { c.fillStyle = '#26351f'; c.fillRect(cx - R, cy - R, 2 * R, 2 * R); } // meadow all the way to the rim
  const ox = D.pos.x, oz = D.pos.z, P = (x, z) => [cx + (x - ox) * sc, cy + (z - oz) * sc];
  // lake, field, buildings
  if (!WORLD.city) {
  c.fillStyle = 'rgba(40,110,140,.55)'; c.beginPath(); const [lx, lz] = P(LAKE.x, LAKE.z); c.ellipse(lx, lz, LAKE.rx * sc * .95, LAKE.rz * sc * .95, 0, 0, 7); c.fill();
  { const [fx, fz] = P(FIELD.cx - FIELD.w / 2, FIELD.cz - FIELD.d / 2); c.fillStyle = 'rgba(120,170,88,.30)'; c.fillRect(fx, fz, FIELD.w * sc, FIELD.d * sc); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.5; c.strokeRect(fx, fz, FIELD.w * sc, FIELD.d * sc); }
  }
  c.fillStyle = 'rgba(200,205,210,.45)'; for (const o of MAPBOXES) { const [bx, bz] = P(o.cx - o.hx, o.cz - o.hz); c.fillRect(bx, bz, o.hx * 2 * sc, o.hz * 2 * sc); }
  if (WORLD.city) { c.fillStyle = 'rgba(255,196,96,.9)'; for (const v of CITY.cars) { const [a, b] = P(v.x, v.z); if (Math.hypot(a - cx, b - cy) < R) c.fillRect(a - 1.5, b - 1.5, 3, 3); } } else {
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 3; c.beginPath(); ROAD_PTS.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.stroke();
  c.strokeStyle = 'rgba(255,180,60,.45)'; c.setLineDash([4, 4]); c.lineWidth = 1.5; c.beginPath(); { const [a, b] = P(PL_X, -500), [a2, b2] = P(PL_X, 500); c.moveTo(a, b); c.lineTo(a2, b2); } c.stroke(); c.setLineDash([]); }
  // rings
  c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; for (const f of [.5, 1]) { c.beginPath(); c.arc(cx, cy, R * f, 0, 7); c.stroke(); }
  // course targets
  COURSE.items.forEach((it, i) => { if (it.done) return; const [a, b] = P(it.def.x, it.def.z); c.fillStyle = i === COURSE.next ? '#46c8ff' : 'rgba(70,200,255,.45)'; c.beginPath(); c.arc(a, b, i === COURSE.next ? 6 : 4, 0, 7); c.fill(); });
  // pilot first, then home on top. At take-off they share a spot, so the dot waits until there is room for both.
  const [hx, hz] = P(D.home.x, D.home.z), [px, pz] = P(PILOT.x, PILOT.z);
  if (Math.hypot(px - hx, pz - hz) > 15) { c.fillStyle = '#3f8cff'; c.beginPath(); c.arc(px, pz, 6, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
  c.strokeStyle = 'rgba(255,122,26,.85)'; c.setLineDash([5, 4]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, cy); c.lineTo(hx, hz); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc(hx, hz, 10, 0, 7); c.fill(); c.fillStyle = '#111416'; c.font = `700 14px ${UI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', hx, hz + 1);
  // camera cone + aircraft arrow
  c.save(); c.translate(cx, cy); c.rotate(D.yaw);
  c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 60, -Math.PI / 2 - 0.65, -Math.PI / 2 + 0.65); c.closePath(); c.fill();
  c.fillStyle = '#fff'; c.strokeStyle = '#0b0f13'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -14); c.lineTo(10, 11); c.lineTo(0, 5); c.lineTo(-10, 11); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#ff5a5f'; c.beginPath(); c.moveTo(0, -14); c.lineTo(4.5, -3); c.lineTo(-4.5, -3); c.closePath(); c.fill();
  c.restore(); c.restore();
  c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
  c.textAlign = 'center'; c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 5;
  c.fillStyle = '#fff'; c.font = `700 19px ${UI_FONT}`; c.fillText('N', cx, cy - R + 17);
  c.font = `600 18px ${UI_FONT}`; c.fillText(`${Math.round(U.d(range))} ${U.ud()}`, cx, cy + R - 18); c.shadowBlur = 0;
  // Gauges wrap the map: height rises on the left, speed on the right. The bright part of the speed track is this mode's limit.
  hud.sv = lerp(hud.sv || 0, Math.hypot(D.vel.x, D.vel.z), .4); hud.hv = lerp(hud.hv || 0, Math.max(0, D.pos.y - D.home.y), .4);
  const span = 56 * DEG, M = MODES[D.mode], low = Math.PI - span, gauge = (from, to, ccw, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(cx, cy, 127, from, to, ccw); c.stroke(); };
  c.lineCap = 'round';
  gauge(low, Math.PI + span, false, 'rgba(6,8,10,.55)', 10); gauge(span, -span, true, 'rgba(6,8,10,.55)', 10);
  gauge(low, Math.PI + span, false, 'rgba(255,255,255,.26)', 5); gauge(span, -span, true, 'rgba(255,255,255,.16)', 5);
  gauge(span, span - 2 * span * M.vmax / 21, true, 'rgba(255,255,255,.26)', 5);
  const up = Math.sqrt(clamp(hud.hv / 120, 0, 1)), sp = clamp(hud.sv / 21, 0, 1);
  if (up > .02) gauge(low, low + 2 * span * up, false, '#46c8ff', 7);
  if (sp > .01) gauge(span, span - 2 * span * sp, true, '#ff7a1a', 7);
  c.lineCap = 'butt';
}

/* ---------- screen overlay (radar, markers) ---------- */
const ov = $('#ov'), oc = ov.getContext('2d');
function proj(v, W, H) { _tmpV.copy(v).project(cam); return { x: (_tmpV.x + 1) / 2 * W, y: (1 - _tmpV.y) / 2 * H, front: _tmpV.z < 1, ndc: [_tmpV.x, _tmpV.y] }; }
function tag(c, text, x, y) { c.save(); c.fillStyle = '#fff'; c.font = `600 14px ${UI_FONT}`; c.textAlign = 'center'; c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 5; c.fillText(text, x, y); c.fillText(text, x, y); c.restore(); }
function edgeArrow(c, p, W, H, col, label) {
  let [nx, ny] = p.ndc; if (!p.front) { nx = -nx; ny = -ny; }
  // Keep off-screen directions clear of the phone's two button rails.
  const portrait = W <= 720 && H > W, mx = portrait ? 96 : 46;
  const a = Math.atan2(-ny, nx), ex = W / 2 + Math.cos(a) * (W / 2 - mx), ey = H / 2 + Math.sin(a) * (H / 2 - 46);
  const x = clamp(ex, mx, W - mx), y = portrait ? clamp(ey, H * .38, H * .62) : clamp(ey, 96, H - 46);
  c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -10); c.lineTo(-3, 0); c.lineTo(-8, 10); c.closePath(); c.fill(); c.restore();
  if (label) tag(c, label, x, y + 26);
}
function marker(c, v, W, H, col, label, ring = 12) {
  const p = proj(v, W, H);
  const margin = W <= 720 && H > W ? 79 : 0;
  const on = p.front && p.x > margin && p.x < W - margin && p.y > 0 && p.y < H;
  if (!on) { edgeArrow(c, p, W, H, col, label); return; }
  c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x, p.y - ring); c.lineTo(p.x + ring, p.y); c.lineTo(p.x, p.y + ring); c.lineTo(p.x - ring, p.y); c.closePath(); c.stroke();
  if (label) tag(c, label, p.x, p.y - ring - 8);
}
function drawOverlay(W, H) {
  const c = oc; c.clearRect(0, 0, W, H);
  if (!APP.started || APP.paused && !APP.started) return;
  const it = COURSE.items[COURSE.next];
  if (L.cur?.id === 'cine' && L.cur.steps[L.step].hint === frameHint && VIEW.mode === 'fpv') {
    marker(c, churchPoint, W, H, '#46c8ff', churchFrame() === 'ready' ? '' : 'Church', 10);
  } else if (it?.def.type === 'car' && L.st.car) {
    const c1 = L.st.car;
    marker(c, _hv.set(c1.x, 3.8, c1.z), W, H, L.st.good ? '#67f6af' : '#46c8ff', `${Math.round(U.d(L.st.gap))} ${U.ud()}`, 9);
  } else if (it && !framingWall(it.def)) { const d = it.def; const tgt = _hv.set(d.x, d.type === 'pad' ? groundAt(d.x, d.z) + 0.3 : d.y, d.z); marker(c, tgt, W, H, '#46c8ff', `${Math.round(U.d(D.pos.distanceTo(tgt)))} ${U.ud()}`, 11); }
  if (VIEW.mode === 'pilot' && !D.crashed) {
    const p = proj(D.pos, W, H), on = p.front && p.x > 0 && p.x < W && p.y > 0 && p.y < H;
    const dist = D.pos.distanceTo(cam.position), lab = `${Math.round(U.d(dist))} ${U.ud()} away, ${U.d(D.pos.y - D.home.y).toFixed(0)} ${U.ud()} up`;
    if (on) { const r = 18; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.beginPath(); c.moveTo(p.x + sx * r, p.y + sy * (r - 7)); c.lineTo(p.x + sx * r, p.y + sy * r); c.lineTo(p.x + sx * (r - 7), p.y + sy * r); c.stroke(); } tag(c, lab, p.x, p.y + r + 18);
      // From the ground a distant drone is a speck, so show which way its nose points as you would see it from above.
      if (dist > 9) { const rel = D.yaw - Math.atan2(D.pos.x - cam.position.x, cam.position.z - D.pos.z), gy = p.y - r - 24; c.save(); c.translate(p.x, gy); c.fillStyle = 'rgba(6,16,25,.72)'; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill(); c.rotate(rel);
        c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, -6); c.lineTo(6, 6); c.moveTo(6, -6); c.lineTo(-6, 6); c.stroke(); c.lineWidth = 1.6; for (const [x, y] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) { c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.stroke(); }
        c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(0, -15); c.lineTo(5, -7); c.lineTo(-5, -7); c.closePath(); c.fill(); c.restore(); } }
    else edgeArrow(c, p, W, H, '#fff', lab);
  }
  if (VIEW.mode === 'fpv') {
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.5; const cx = W / 2, cy = H / 2;
    c.beginPath(); c.moveTo(cx - 14, cy); c.lineTo(cx - 5, cy); c.moveTo(cx + 5, cy); c.lineTo(cx + 14, cy); c.moveTo(cx, cy - 14); c.lineTo(cx, cy - 5); c.moveTo(cx, cy + 5); c.lineTo(cx, cy + 14); c.stroke();
    if (S.hudMode === 'pro' && D.airborne && padDist(D.home.x, D.home.z) > 1) marker(c, _hv.set(D.home.x, D.home.y + 0.1, D.home.z), W, H, '#ff7a1a', 'H', 9);
    // a small frame round the centre, to compose by
    if (!COMPACT.matches && S.hudMode === 'pro') { const sx = Math.min(W * .16, H * .34), sy = sx * .62, n = 24; c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2; c.beginPath(); for (const x of [-1, 1]) for (const y of [-1, 1]) { c.moveTo(cx + x * (sx - n), cy + y * sy); c.lineTo(cx + x * sx, cy + y * sy); c.lineTo(cx + x * sx, cy + y * (sy - n)); } c.stroke(); }
  }
  if ((VIEW.mode === 'fpv' || VIEW.mode === 'chase') && D.airborne && !D.crashed) {
    if (!avoidOn()) return;
    const R = Math.min(W, H) * 0.3, pd = VIEW.mode === 'chase' ? proj(D.pos, W, H) : null, cx = pd ? pd.x : W / 2, cy = pd ? pd.y : H / 2;
    for (let i = 0; i < 8; i++) {
      const d = D.radar[i]; if (d > 10) continue;
      const a = -Math.PI / 2 + i * Math.PI / 4; c.lineCap = 'round'; c.strokeStyle = d < 3 ? '#ff5a5f' : d < 7 ? '#ffc83d' : 'rgba(255,255,255,.7)';
      c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, R, a - 0.3, a + 0.3); c.stroke(); c.lineCap = 'butt';
      tag(c, `${U.d(d).toFixed(1)} ${U.ud()}`, cx + Math.cos(a) * (R - 26), cy + Math.sin(a) * (R - 26) + 5);
    }
    if (D.radarUp < 8) {
      c.strokeStyle = D.radarUp < 2.5 ? '#ff5a5f' : '#ffc83d'; c.lineWidth = 6;
      c.beginPath(); c.moveTo(cx - 28, cy - R - 18); c.lineTo(cx + 28, cy - R - 18); c.stroke();
      tag(c, `Above ${U.d(D.radarUp).toFixed(1)} ${U.ud()}`, cx, cy - R - 28);
    }
  }
}
const _hv = new V3();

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
/* ---------- RC-N1 remote (Model RC231) — authentic light cool-grey shell, rubber rear grips,
   knurled aluminum thumbsticks, exact front layout, integrated telescoping top phone clamp & DJI Fly UI.
   Units: millimetres. Face of the remote is the XZ plane (Y up), the pilot is toward +Z. */
function rcLabels() {
  const m = MAPS[S.stickMode], inv = {}; for (const k in m) inv[m[k]] = k;
  const N = {
    thr: ['Climb', 'Descend', 'THROTTLE', 'Up, down'],
    yaw: ['Turn left', 'Turn right', 'YAW', 'turn'],
    pit: ['Forward', 'Back', 'PITCH', 'Forward, back'],
    rol: ['Left', 'Right', 'ROLL', 'slide']
  };
  const plain = (y, x) => (y === N.pit && x === N.rol) ? 'Move' : `${y[3]}, ${x[3]}`;
  const full = (y, x) => (y === N.pit && x === N.rol) ? 'Forward / Back & Slide Left / Right' : `${y[3].replace('/', ' / ')} & ${x[3]} Left / Right`;
  const L = { y: N[inv.ly], x: N[inv.lx] }, R = { y: N[inv.ry], x: N[inv.rx] };
  L.plain = plain(L.y, L.x); L.full = full(L.y, L.x);
  R.plain = plain(R.y, R.x); R.full = full(R.y, R.x);
  return { L, R };
}
PIL.screen.material.map = feed.texture; PIL.screen.material.color.set(0xffffff); PIL.screen.material.needsUpdate = true;
function frameRC(aspect) {
  rcCam.aspect = aspect;
  rcCam.fov = 26.2;
  rcCam.position.set(0, 411, 156); // steep enough to read the phone, which lies flat like the real one
  rcCam.lookAt(0, 2, -43);
  rcCam.updateProjectionMatrix();
}

/* labels: clean collision-free HTML chips projected onto the 3D RC-N1 */
const rcLab = $('#rcLabels');
function buildRC() {
  const lab = rcLabels(), mk = (id, html, cls = '') => `<span class="rl ${cls}" data-a="${id}">${html}<i class="to"></i></span>`;
  const keys2 = { L: ['W', 'S', 'A', 'D'], R: ['↑', '↓', '←', '→'] };
  let h = '';
  for (const s of ['L', 'R']) {
    const l = lab[s], k = keys2[s], kTag = s === 'L' ? 'WASD' : 'Arrows';
    h += mk('cap' + s, `${l.plain} <kbd>${kTag}</kbd>`, 'stick-hdr');
    // Around the stick itself there is only room for the key. The word appears when a lesson asks for that direction.
    ['up', 'dn', 'lt', 'rt'].forEach((d, i) => { h += mk(d + s, `<b>${[...l.y, ...l.x][[0, 1, 4, 5][i]]}</b><kbd>${k[i]}</kbd>`, 'dir'); });
  }
  h += mk('rcDial', 'Gimbal dial <kbd>Q</kbd><kbd>E</kbd>', 'btn-chip')
    + mk('rcShutter', 'Shutter <kbd>P</kbd>', 'btn-chip')
    + mk('rcRth', 'Hover / RTH <kbd>Space</kbd><kbd>H</kbd>', 'btn-chip')
    + mk('rcMode', 'Flight mode <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd>', 'btn-chip')
    + mk('rcFn', 'Fn · Level / down <kbd>F</kbd>', 'btn-chip')
    + mk('rcPV', 'Photo or video <kbd>V</kbd>', 'btn-chip')
    + mk('rcPower', 'Power · Check battery', 'btn-chip');
  rcLab.innerHTML = h;
  const tl = $('#tLlbl'), tr = $('#tRlbl');
  tl.textContent = lab.L.plain;
  tr.textContent = lab.R.plain;
  $('#kbLblL').textContent = lab.L.plain;
  $('#kbLblR').textContent = lab.R.plain;
  for (const el of $$('#keybar [data-k]')) {
    const key = el.dataset.k, labels = key.startsWith('Key') ? lab.L : lab.R;
    const action = { KeyW: labels.y[0], KeyS: labels.y[1], KeyA: labels.x[0], KeyD: labels.x[1],
      ArrowUp: labels.y[0], ArrowDown: labels.y[1], ArrowLeft: labels.x[0], ArrowRight: labels.x[1] }[key];
    el.title = action; el.setAttribute('aria-label', action);
  }
  RC.labEls = [...rcLab.children];
}
const _la = new V3();
function labelAnchor(id) {
  const m = id.match(/^(cap|up|dn|lt|rt)([LR])$/);
  if (m) { const c = RC.well[m[2]], T = RC.top; return _la.set(c.x + (m[1] === 'lt' ? -17 : m[1] === 'rt' ? 17 : 0), T, c.z + (m[1] === 'up' ? -23 : m[1] === 'dn' ? 21 : m[1] === 'cap' ? 62 : 1)); }
  _la.copy(RC.anchors[id] || RC.well.L);
  if (id === 'rcRth') { _la.z -= 12; _la.x -= 4; }
  if (id === 'rcPower') { _la.z -= 12; _la.x += 4; }
  if (id === 'rcMode') _la.z -= 12;
  if (id === 'rcFn' || id === 'rcPV') _la.z += 12;
  if (id === 'rcDial') { _la.x -= 6; _la.z -= 6; }
  if (id === 'rcShutter') { _la.x += 6; _la.z -= 6; }
  return _la;
}
function actToRcId(a) {
  if (!a) return null;
  if (a.startsWith('well')) return a;
  if (a.startsWith('mode')) return 'rcMode';
  return { rth: 'rcRth', dial: 'rcDial', shutter: 'rcShutter', fn: 'rcFn', pv: 'rcPV', power: 'rcPower' }[a] || null;
}
function placeLabels(w, h) {
  if (!RC.labEls) return;
  const hov = RC.hoverId, at = {};
  for (const e of RC.labEls) {
    const id = e.dataset.a;
    labelAnchor(id).project(rcCam);
    at[id] = { x: (_la.x + 1) / 2 * w, y: (1 - _la.y) / 2 * h, half: (e.half ||= e.offsetWidth / 2) };
  }
  for (const s of ['L', 'R']) { at['lt' + s].x -= at['lt' + s].half; at['rt' + s].x += at['rt' + s].half; } // beside the stick, never over it
  // On a small remote the turn and slide labels meet in the middle. Keep each pair on its own half.
  at.rtL.x = Math.min(at.rtL.x, w / 2 - at.rtL.half - 2); at.ltL.x = Math.min(at.ltL.x, at.rtL.x - at.rtL.half - at.ltL.half - 3);
  at.capL.x = Math.min(at.capL.x, w / 2 - at.capL.half - 2); at.capR.x = Math.max(at.capR.x, w / 2 + at.capR.half + 2); // long names in modes 1 and 3
  at.ltR.x = Math.max(at.ltR.x, w / 2 + at.ltR.half + 2); at.rtR.x = Math.max(at.rtR.x, at.ltR.x + at.ltR.half + at.rtR.half + 3);
  // Button names would cover the very buttons they point at. Stack them beside the remote, each with a line.
  const roomy = innerWidth > 980;
  // Keep the molded face readable. Park captions on either side of the sticks.
  if (roomy && !touchSticksOn()) {
    for (const side of ['L','R']) {
      const cap = at['cap'+side], sign = side === 'L' ? -1 : 1;
      const gap = w*.345 + cap.half + 9;
      if (innerWidth/2 - gap - cap.half > 330) {
        cap.x = w/2 + sign*gap;
        cap.y = h*.60;
      }
    }
  }
  for (const [side, ids] of [['l', ['rcDial', 'rcRth', 'rcMode', 'rcFn']], ['r', ['rcShutter', 'rcPower', 'rcPV']]]) {
    const step = Math.min(30, h * .11);
    ids.forEach((id, i) => {
      const e = RC.labEls.find(x => x.dataset.a === id), L = side === 'l', beside = roomy && (S.rcLabelMode === 'all' || rcHl.includes(id)); e.classList.toggle('side', beside); e.classList.toggle(side, beside); if (!beside) return;
      _la.copy(RC.anchors[id]).project(rcCam);
      const x = L ? -at[id].half - 2 : w + at[id].half + 2, y = h * .07 + i * step, // above the readouts, clear of the sticks
        edge = L ? -2 : w + 2, dx = (_la.x + 1) / 2 * w - edge, dy = (1 - _la.y) / 2 * h - y;
      at[id].x = x; at[id].y = y;
      e.style.setProperty('--w', Math.hypot(dx, dy).toFixed(1) + 'px'); e.style.setProperty('--a', (L ? Math.atan2(dy, dx) : Math.atan2(-dy, -dx)).toFixed(3) + 'rad');
    });
  }
  for (const e of RC.labEls) {
    const id = e.dataset.a;
    e.style.transform = `translate(${at[id].x.toFixed(1)}px, ${at[id].y.toFixed(1)}px) translate(-50%, -50%)`;
    const isHl = rcHl.includes(id) || (id.endsWith('L') && rcHl.includes('wellL') && !id.startsWith('rc')) || (id.endsWith('R') && rcHl.includes('wellR') && !id.startsWith('rc'));
    const isHov = hov && (hov === id || (id === 'capL' && hov === 'wellL') || (id === 'capR' && hov === 'wellR'));
    const hint = id.match(/^(up|dn|lt|rt)([LR])$/);
    const move = hint && rcGhost.find(m=>m.s === hint[2]);
    const aim = move && (hint[1]==='up' ? move.y>0 : hint[1]==='dn' ? move.y<0 : hint[1]==='lt' ? move.x<0 : move.x>0);
    const lit = !!(hint && move ? aim : isHl); if (e.classList.contains('hl') !== lit) { e.classList.toggle('hl', lit); e.half = 0; } // its width changes
    e.classList.toggle('hov', !!isHov);
  }
}
/* pointer: drag the sticks, click buttons, flip the switch, roll the dial, authentic Power tap & tap-then-hold */
{
  const wrap = $('#rcWrap'), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new V3(0, 1, 0), -(RC.top + 16)), hp = new V3();
  let drag = null;
  const pick = e => { const r = wrap.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, rcCam); return ray.intersectObjects(RC.hits, false)[0]; };
  const setStick = (s, e) => { const r = wrap.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, rcCam); if (!ray.ray.intersectPlane(plane, hp)) return; const c = RC.well[s]; PTR[s].x = clamp((hp.x - c.x) / 13, -1, 1); PTR[s].y = clamp(-(hp.z - c.z) / 13, -1, 1); };
  wrap.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    initAudio(); const hit = pick(e); if (!hit) return; e.preventDefault();
    const a = hit.object.userData.act; wrap.setPointerCapture(e.pointerId);
    if (a.startsWith('well')) { const s = a[4]; drag = { s }; PTR[s].on = true; setStick(s, e); wrap.style.cursor = 'grabbing'; }
    else if (a.startsWith('mode')) setMode(a[4]);
    else if (a === 'rth') { holdStart('rth'); drag = { rth: true }; }
    else if (a === 'dial') drag = { dial: e.clientX, dy: e.clientY };
    else if (a === 'shutter') { rcPress('rcShutter'); shutter(); }
    else if (a === 'fn') { rcPress('rcFn'); fnButton(); }
    else if (a === 'pv') { rcPress('rcPV'); togglePV(); }
    else if (a === 'power') {
      rcPress('rcPower');
      const now = performance.now() / 1000, p = RC.pwr;
      p.holding = true; p.holdT = 0; p.fired = false;
      p.doubleTap = (now - p.lastTap) < 0.65;
      p.lastTap = now;
      drag = { power: true };
    }
  });
  wrap.addEventListener('pointermove', e => {
    if (drag?.s) setStick(drag.s, e);
    else if (drag?.dial != null) dialDrag = clamp(-(e.clientY - drag.dy + (e.clientX - drag.dial) * 0.5) / 25, -1, 1);
    else {
      const h = e.target.closest('button') ? null : pick(e);
      const act = h?.object.userData.act || null;
      RC.hoverId = actToRcId(act);
      wrap.style.cursor = act ? (act.startsWith('well') ? 'grab' : 'pointer') : 'default';
    }
  });
  wrap.addEventListener('pointerleave', () => { RC.hoverId = null; if (!drag) wrap.style.cursor = 'default'; });
  const up = () => {
    if (drag?.s) PTR[drag.s].on = false;
    if (drag?.rth) holdEnd('rth');
    if (drag?.power) {
      const p = RC.pwr;
      if (!p.fired) {
        p.checkT = 2.2; sfx.beep(1040);
        const leds = Math.max(1, Math.ceil(RC.bat / 25));
        toast(`RC-N1 battery ${Math.round(RC.bat)}%. Tap once, then hold to turn it ${p.on ? 'off' : 'on'}.`);
      }
      p.holding = false; p.holdT = 0;
    }
    dialDrag = 0; drag = null; wrap.style.cursor = 'default';
  };
  wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
  wrap.addEventListener('wheel', e => { const h = pick(e); if (h?.object.userData.act === 'dial') { e.preventDefault(); D.dialImp = (e.deltaY > 0 ? -1 : 1) * 6; } }, { passive: false });
}
function rcPress(id) { if (RC.press[id]) RC.press[id].t = 0.18; }
let rcHl = [], rcGhost = [];
function updateRC(dt, t) {
  for (const s of ['L', 'R']) {
    const x = STK[s.toLowerCase() + 'x'], y = STK[s.toLowerCase() + 'y'];
    RC.pivot[s].rotation.set(-y * RC.travel, 0, -x * RC.travel, 'XZY');
    const arc = RC.movement[s];
    arc.visible = Math.hypot(x,y) > .06;
    if (arc.visible) arc.rotation.y = Math.atan2(y,x);
    const hint = S.hints ? rcGhost.find(h => h.s === s) : null, g = RC.ghost[s];
    g.visible = !!hint;
    if (hint) { g.rotation.set(-(hint.y || 0) * RC.travel, 0, -(hint.x || 0) * RC.travel, 'XZY'); g.children.forEach(m => m.material.opacity = (m.geometry.parameters.radiusTop > 2 ? 0.3 : 0.2) + 0.25 * (0.5 + 0.5 * Math.sin(t * 5))); }
  }
  // centered Flight Mode Switch animation (x = 0 + RC.knobX[D.mode])
  RC.knob.position.x = lerp(RC.knob.position.x, 0 + RC.knobX[D.mode], 1 - Math.exp(-dt * 25));
  const gi = (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0) + GP.lt - GP.rt + dialDrag + (D.dialImp || 0) * 0.2;
  RC.dial.rotation.y += gi * dt * 3;
  // authentic RC-N1 Power button & 4 pinhole Battery Level LEDs state machine
  const pwr = RC.pwr;
  if (pwr.holding && !pwr.fired) {
    pwr.holdT += dt;
    if (pwr.doubleTap && pwr.holdT >= 0.9) {
      pwr.fired = true;
      pwr.on = !pwr.on;
      pwr.anim = pwr.on ? 'on' : 'off';
      pwr.animT = 0;
      sfx.rcChime(pwr.on);
      toast(pwr.on ? 'Remote on' : 'Remote off. Flight controls stay active.', pwr.on ? 'ok' : 'warn');
    }
  }
  if (pwr.checkT > 0) pwr.checkT = Math.max(0, pwr.checkT - dt);
  if (pwr.anim) { pwr.animT += dt; if (pwr.animT >= 1.1) pwr.anim = null; }
  const rcLedCount = Math.max(1, Math.ceil(RC.bat / 25));
  RC.leds.forEach((led, i) => {
    let intens = 0;
    if (pwr.anim === 'on') {
      intens = (pwr.animT / 0.85) * 4 > i ? 3.0 : 0;
    } else if (pwr.anim === 'off') {
      intens = (1 - pwr.animT / 0.85) * 4 > i ? 3.0 : 0;
    } else if (pwr.checkT > 0) {
      intens = i < rcLedCount ? 3.2 : 0;
    } else if (pwr.on) {
      intens = i < rcLedCount ? 1.55 : 0;
    }
    led.material.emissiveIntensity = intens;
  });
  // RTH button active ring pulse when RTH is engaged
  if (RC.rthRing) {
    const rthAct = D.auto?.type === 'rth';
    RC.rthRing.material.emissiveIntensity = rthAct ? (1.2 + 1.4 * (0.5 + 0.5 * Math.sin(t * 7))) : 0;
  }
  for (const id in RC.press) {
    const p = RC.press[id];
    const held = (id === 'rcRth' && HOLD.rth.on) || (id === 'rcPower' && pwr.holding);
    p.t = Math.max(0, p.t - dt);
    const d = held || p.t > 0 ? 1 : 0;
    if (p.axis === 'z') p.cap.position.z = lerp(p.cap.position.z, d * .8, .5);
    else p.cap.position.y = lerp(p.cap.position.y, -d * .6, .5);
  }
  for (const id in RC.through) for (const m of RC.through[id]) m.visible = rcHl.includes(id) || RC.hoverId === id;
  const pulse = stillMenu.matches ? .7 : .5 + .5 * Math.sin(t * 6);
  for (const id in RC.hl) for (const m of RC.hl[id]) {
    const on = rcHl.includes(id), hov = RC.hoverId === id;
    if (on) { m.emissive.setHex(0xf5a524); m.emissiveIntensity = 0.35 + pulse * 0.9; }
    else if (hov) { m.emissive.setHex(0x3fd0ff); m.emissiveIntensity = 0.55; }
    else { m.emissive.setHex(0x000000); m.emissiveIntensity = 0; }
  }
  if (((updateRC.n = (updateRC.n || 0) + 1) % uiCadence) === 0) drawPhoneUI();
}

function toggleRC(force) { if (VIEW.clean) setCleanView(false); const show = force ?? $('#rcWrap').hidden; if (VIEW.mode === 'fpv') VIEW.cameraRemote = show; else if (COACH.active || L.cur?.locked) APP.rcOverride = show; else { S.showRC = show; saveS(); } applyLayout(); }

/* ---------- the flight app on the remote's phone (1024×461) ----------
   The phone is about 250 px wide on a laptop, so everything here is drawn at 34 px or more. Smaller text turned to dust. */
function drawPhoneUI() {
  const c = RC.uiCanvas.getContext('2d', { willReadFrequently: true }), w = c.canvas.width, h = c.canvas.height;
  const text = (t, x, y, size, col = '#fff', align = 'left', weight = 700) => { c.font = `${weight} ${size}px ${UI_FONT}`; c.textAlign = align; c.fillStyle = col; c.fillText(t, x, y); };
  const disc = (x, y, r, fill, line, lw = 4) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(); } };
  const level = D.battery < 10 ? '#ff5a5f' : D.battery < 25 ? '#ffc83d' : '#3ddc84';
  c.clearRect(0, 0, w, h); c.textBaseline = 'middle'; c.lineCap = c.lineJoin = 'round';
  for (const [y0, y1, a] of [[0, 104, .78], [h, h - 170, .78]]) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0)); }

  // top left: mode and status. A problem fills the status, as in the real app.
  const [st, sc] = statusOf(), mode = `${D.mode} Mode`;
  text(mode, 30, 42, 34, D.mode === 'S' ? '#ffc83d' : '#fff'); const mx = 30 + c.measureText(mode).width + 20;
  c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(mx, 26, 3, 32);
  c.font = `600 34px ${UI_FONT}`; const tw = Math.min(470, c.measureText(st).width);
  if (sc) { c.fillStyle = sc === 'crit' ? '#d92d34' : '#ffc83d'; c.beginPath(); c.roundRect(mx + 16, 14, tw + 32, 56, 12); c.fill(); }
  c.textAlign = 'left'; c.fillStyle = sc === 'warn' ? '#191400' : sc === 'crit' ? '#fff' : '#7df0ae'; c.fillText(st, mx + 32, 43, tw);

  // top right: battery ring and time left, signal
  disc(w - 56, 46, 31, null, 'rgba(255,255,255,.25)', 7);
  c.beginPath(); c.arc(w - 56, 46, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(D.battery / 100, .001, 1)); c.strokeStyle = level; c.lineWidth = 7; c.stroke();
  text(String(Math.ceil(D.battery)), w - 56, 48, D.battery > 99 ? 26 : 32, '#fff', 'center');
  text(flightTimeStr(), w - 104, 48, 34, '#fff', 'right', 600);
  const far = Math.hypot(D.pos.x - PILOT.x, D.pos.z - PILOT.z), bars = far < 600 ? 4 : far < 1200 ? 3 : 2;
  for (let i = 0; i < 4; i++) { c.fillStyle = i < bars ? '#fff' : 'rgba(255,255,255,.3)'; c.fillRect(w - 252 + i * 11, 58 - i * 9, 7, 6 + i * 9); }
  if (D.rec) { c.fillStyle = '#d92d34'; c.beginPath(); c.roundRect(w / 2 - 84, 92, 168, 52, 26); c.fill(); disc(w / 2 - 54, 118, 9, '#fff'); text(fmtT(D.recT), w / 2 + 14, 120, 34, '#fff', 'center'); }

  // centre mark and anything close
  c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2 - 20, h / 2); c.lineTo(w / 2 + 20, h / 2); c.moveTo(w / 2, h / 2 - 20); c.lineTo(w / 2, h / 2 + 20); c.stroke();
  if (avoidOn() && D.airborne && !D.crashed) D.radar.forEach((d, i) => { if (d > 10) return; const a = -Math.PI / 2 + i * Math.PI / 4; c.strokeStyle = d < 3 ? '#ff5a5f' : d < 7 ? '#ffc83d' : 'rgba(255,255,255,.7)'; c.lineWidth = 12; c.beginPath(); c.arc(w / 2, h / 2, 124, a - .28, a + .28); c.stroke(); });

  // left: take off or land, and the way home while it is flying there
  const home = D.auto?.type === 'rth', busy = home || D.auto;
  disc(56, 206, 38, busy ? '#fff' : 'rgba(10,12,14,.6)', busy ? null : 'rgba(255,255,255,.9)');
  if (home) text('H', 56, 208, 42, '#111416', 'center');
  else { c.strokeStyle = busy ? '#111416' : '#fff'; c.lineWidth = 6; c.beginPath(); const s = D.airborne ? 1 : -1; c.moveTo(56, 206 - s * 18); c.lineTo(56, 206 + s * 12); c.moveTo(43, 206 - s * 1); c.lineTo(56, 206 + s * 13); c.lineTo(69, 206 - s * 1); c.moveTo(42, 228); c.lineTo(70, 228); c.stroke(); }

  // right: zoom and shutter
  disc(w - 60, 150, 34, 'rgba(10,12,14,.6)'); text(`${D.zoom}×`, w - 60, 152, 34, '#fff', 'center');
  disc(w - 60, 246, 44, null, '#fff', 6);
  c.fillStyle = D.video ? '#ff5a5f' : '#fff'; c.beginPath(); if (D.rec) c.roundRect(w - 76, 230, 32, 32, 7); else c.arc(w - 60, 246, 33, 0, 7); c.fill();

  // bottom left: which way home is, with height and distance beside it
  const x0 = 92, y0 = h - 88, R = 70, hx = D.home.x - D.pos.x, hz = D.home.z - D.pos.z, k = (R - 14) / Math.max(40, Math.hypot(hx, hz));
  disc(x0, y0, R, 'rgba(10,12,14,.72)', 'rgba(255,255,255,.6)', 3);
  c.strokeStyle = '#ff7a1a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + hx * k, y0 + hz * k); c.stroke();
  disc(x0 + hx * k, y0 + hz * k, 13, '#ff7a1a'); text('H', x0 + hx * k, y0 + hz * k + 1, 18, '#111416', 'center');
  c.save(); c.translate(x0, y0); c.rotate(D.yaw); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -24); c.lineTo(16, 17); c.lineTo(0, 8); c.lineTo(-16, 17); c.closePath(); c.fill(); c.restore();
  const up = U.d(D.pos.y - D.home.y), away = U.d(Math.hypot(hx, hz)), read = (name, v, x) => { text(name, x, h - 46, 34, 'rgba(255,255,255,.75)', 'left', 600); text(`${v} ${U.ud()}`, x + 38, h - 46, 40); };
  read('H', up < 100 ? fix1(up) : up.toFixed(0), 186); read('D', away < 100 ? away.toFixed(1) : away.toFixed(0), 416);

  const shine = c.createLinearGradient(0, 0, w, h * .8);
  for (const [at, a] of [[0, .14], [.32, .045], [.325, .01], [1, 0]]) shine.addColorStop(at, `rgba(255,255,255,${a})`);
  c.fillStyle = shine; c.fillRect(0, 0, w, h);
  RC.uiTex.needsUpdate = true;
}
/* ---------- touch sticks ---------- */
function touchSticksOn() { return S.touch === 'on' || (S.touch === 'auto' && matchMedia('(pointer: coarse)').matches); }
for (const s of ['L', 'R']) {
  const el = $('#touch' + s), stick = PTR[s];
  el.knob = el.querySelector('i');
  const move = e => {
    const r = el.getBoundingClientRect(), reach = r.width * .35;
    // Ignore small sideways errors on a straight push, keeping diagonal corners
    // available for the two-stick motor command.
    const x = (e.clientX - r.left - r.width / 2) / reach, y = -(e.clientY - r.top - r.height / 2) / reach;
    const axis = (v, across) => {
      const margin = Math.min(.12, Math.abs(across) * .15);
      return Math.sign(v) * clamp((Math.abs(v) - margin) / (1 - margin), 0, 1);
    };
    stick.x = axis(x, y); stick.y = axis(y, x);
  };
  el.addEventListener('pointerdown', e => {
    if (APP.paused || stick.on || e.button !== 0) return;
    initAudio(); e.preventDefault(); el.setPointerCapture(e.pointerId);
    stick.pointer = e.pointerId; stick.on = true; el.classList.add('pressed'); move(e);
  });
  el.addEventListener('pointermove', e => { if (stick.on && stick.pointer === e.pointerId) move(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, e => {
    if (e.pointerId !== stick.pointer) return;
    releaseStick(s);
  });
}
function releaseStick(s) {
  const stick = PTR[s];
  stick.on = false; stick.x = stick.y = 0; stick.pointer = null;
  $('#touch' + s).classList.remove('pressed');
}
function updateTouch() {
  if ($('#touchL').hidden) return;
  for (const s of ['L', 'R']) {
    const el = $('#touch' + s), x = STK[s.toLowerCase() + 'x'], y = STK[s.toLowerCase() + 'y'];
    const reach = el.clientWidth * .335 / Math.max(1, Math.hypot(x,y));
    const pos = `translate(${(x * reach).toFixed(1)}px, ${(-y * reach).toFixed(1)}px)`;
    if (el.knob.style.transform !== pos) el.knob.style.transform = pos;
  }
}
function applyRcLabels() {
  const m = S.rcLabelMode || 'clean';
  const w = $('#rcWrap');
  w.classList.toggle('lbl-clean', m === 'clean');
  w.classList.toggle('lbl-all', m === 'all');
  w.classList.toggle('lbl-off', m === 'off');
  $('#rcLabBtn').textContent = m === 'clean' ? 'All labels' : m === 'all' ? 'Hide labels' : 'Show labels';
}
function applyLayout() {
  const size = S.remoteSize;
  $('#app').classList.toggle('rc-small',size === 'Small');
  $('#app').classList.toggle('rc-large',size === 'Large');
  $('#rcSize span').textContent = size;
  $('#rcSize').setAttribute('aria-label','Remote size, '+size+'. Press to change.');
  for (const label of RC.labEls || []) label.half = 0;
  $('#app').classList.toggle('remote-lesson', L.cur?.id === 'remote');
  const touch = touchSticksOn(), narrow = innerWidth < 900 || innerHeight < 520;
  $('#app').classList.toggle('touch-ui', touch);
  updateCamRail();
  $('#touchL').hidden = $('#touchR').hidden = !touch;
  const requested = APP.rcOverride ?? (L.cur?.locked ? true : COACH.active ? false : S.showRC);
  const rcOn = !!(VIEW.mode === 'fpv' ? VIEW.cameraRemote : requested) && !(touch && narrow) && APP.started && !VIEW.clean;
  $('#rcWrap').hidden = !rcOn;
  $('#app').classList.toggle('rc-visible', rcOn);
  const showBar = !rcOn && !touch && APP.started;
  $('#keybar').hidden = !showBar;
  $('#rcShowFloat').hidden = rcOn || (touch && narrow) || !APP.started || (showBar && innerWidth > 860);
  if (!touch) for (const s of ['L','R']) if (PTR[s].pointer != null) releaseStick(s);
  hud.t = 0;
  refreshViewButtons();
}
const kbCaps = [...document.querySelectorAll('#keybar .kcap')];
function updateKeybar() {
  if ($('#keybar').hidden) return;
  const act = {
    KeyW: keys.has('KeyW') || STK.ly > 0.18,
    KeyS: keys.has('KeyS') || STK.ly < -0.18,
    KeyA: keys.has('KeyA') || STK.lx < -0.18,
    KeyD: keys.has('KeyD') || STK.lx > 0.18,
    ArrowUp: keys.has('ArrowUp') || keys.has('KeyI') || STK.ry > 0.18,
    ArrowDown: keys.has('ArrowDown') || keys.has('KeyK') || STK.ry < -0.18,
    ArrowLeft: keys.has('ArrowLeft') || keys.has('KeyJ') || STK.rx < -0.18,
    ArrowRight: keys.has('ArrowRight') || keys.has('KeyL') || STK.rx > 0.18,
    Space: keys.has('Space') || D.pauseT > 0
  };
  for (const el of kbCaps) el.classList.toggle('on', !!act[el.dataset.k]);
  $('#btnPause').classList.toggle('braking', act.Space);
}
// The same hint appears on the actual key or stick the learner needs.
const capCodes = { L: { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD' }, R: { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight' } };
function showInputHint() {
  const hints = (COACH.active || (L.cur && S.hints)) && !D.auto ? rcGhost : [];
  for (const s of ['L', 'R']) {
    const h = hints.find?.(x => x.s === s);
    const dirs = h ? (h.x ? (h.x < 0 ? 'l' : 'r') : '') + (h.y ? (h.y < 0 ? 'd' : 'u') : '') : '';
    const pad = $('#touch' + s);
    if (pad.prompt === dirs) continue;
    pad.prompt = dirs; pad.classList.toggle('prompt', !!dirs);
    for (const a of pad.querySelectorAll('[data-dir]')) a.classList.toggle('hint', dirs.includes(a.dataset.dir));
    for (const [d, code] of Object.entries(capCodes[s])) $('#keybar [data-k=' + code + ']').classList.toggle('hint', dirs.includes(d));
  }
}
// Mouse users can also hold a key on the screen.
const screenKeys = new Set();
for (const el of kbCaps) {
  const key = el.dataset.k;
  el.addEventListener('pointerdown', e => {
    if (APP.paused || e.button !== 0) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId); screenKeys.add(key);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) el.addEventListener(type, () => screenKeys.delete(key));
}
$('#rcSize').addEventListener('click', () => {
  const sizes = CHOICES.remoteSize;
  S.remoteSize = sizes[(sizes.indexOf(S.remoteSize)+1)%sizes.length];
  saveS(); applyLayout();
});
$('#rcToggle').addEventListener('click', () => toggleRC(false));
$('#rcLabBtn').addEventListener('click', () => {
  const order = ['clean', 'all', 'off'];
  S.rcLabelMode = order[(order.indexOf(S.rcLabelMode || 'clean') + 1) % 3];
  S.rcLabels = S.rcLabelMode !== 'off';
  saveS(); applyRcLabels();
});
applyRcLabels();
$('#rcShow').addEventListener('click', () => toggleRC(true));
$('#rcShowFloat').addEventListener('click', () => toggleRC(true));

/* ---------- HUD buttons ---------- */
// The hold itself performs the command. Touch browsers can dispatch a
// second click to whichever button replaces it under the released finger
// (notably Cancel, once Return starts). Swallow only that gesture's click.
const holdPointers = new Set();
let releasedHold;
document.addEventListener('pointerdown', () => { releasedHold = null; }, true);
document.addEventListener('pointercancel', e => holdPointers.delete(e.pointerId), true);
document.addEventListener('pointerup', e => {
  releasedHold = holdPointers.delete(e.pointerId) ? e : null;
}, true);
document.addEventListener('click', e => {
  const up = releasedHold;
  releasedHold = null;
  if (!up || !e.detail || e.timeStamp - up.timeStamp > 700) return;
  if (e.pointerId != null && e.pointerId >= 0 ? e.pointerId !== up.pointerId :
      Math.hypot(e.clientX - up.clientX, e.clientY - up.clientY) > 12) return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
for (const [id, k] of [['#btnTakeoff', 'to'], ['#btnRth', 'rth']]) {
  const b = $(id); let pointer;
  b.addEventListener('pointerdown', e => {
    if (e.button !== 0 || APP.paused || pointer != null) return;
    e.preventDefault(); b.setPointerCapture(e.pointerId); pointer = e.pointerId;
    holdPointers.add(e.pointerId);
    holdStart(k, 'button');
  });
  b.addEventListener('pointermove', e => {
    if (pointer !== e.pointerId) return;
    const r = b.getBoundingClientRect(), slack = e.pointerType === 'touch' ? 22 : 5;
    if (e.clientX < r.left-slack || e.clientX > r.right+slack || e.clientY < r.top-slack || e.clientY > r.bottom+slack) holdCancel(k, 'button');
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) b.addEventListener(type, e => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    if (type === 'pointerup') holdEnd(k, 'button'); else holdCancel(k, 'button');
  });
  b.addEventListener('contextmenu', e => e.preventDefault());
  // Enter and screen readers send a click without a pointer.
  b.addEventListener('click', e => { if (!APP.paused && e.detail === 0) { initAudio(); startAuto(k === 'rth' ? 'rth' : D.airborne ? 'land' : 'takeoff'); } });
}
$('#btnPause').addEventListener('click', pausePress);
$('#btnShutter').addEventListener('click', () => { initAudio(); shutter(); });
$('#btnPV').addEventListener('click', togglePV);
$('#tiltSlider').oninput = e => { D.gimbalTarget = null; D.gimbal = +e.target.value; };
$('#tiltSlider').onpointerup = e => e.target.blur();
$('#tiltCenter').onclick = () => { D.gimbalTarget = 0; };
$('#tiltDown').onclick = () => { D.gimbalTarget = -90; };
$$('#zoom button').forEach(b => b.addEventListener('click', () => { setZoom(+b.dataset.z); dismissFlightPop(true); }));
$$('#viewSwitch [data-view]').forEach(b => b.addEventListener('click', () => {
  dismissFlightPop(true); initAudio(); setView(b.dataset.view);
}));
$('#mapClose').onclick = () => dismissFlightPop(true);
$('#btnMenu').addEventListener('click', () => toggleMenu(true));
$('#btnHudMode').addEventListener('click', () => { dismissFlightPop(true); setHudMode(S.hudMode === 'beginner' ? 'pro' : 'beginner'); });
$('#btnHelp').addEventListener('click', () => openPanel('controls'));
$('#btnRthNow').addEventListener('click', () => { initAudio(); APP.confirmRth(); });
$('#btnRthCancel').addEventListener('click', () => { initAudio(); APP.cancelRth(); });
// All in-flight disclosures share one focus and dismissal model.
let flightPop = null;
function dismissFlightPop(restore = false) {
  if (!flightPop) return;
  const { button, panel } = flightPop; flightPop = null;
  button.setAttribute('aria-expanded', 'false'); panel.hidden = true;
  if (restore) button.focus({ preventScroll: true });
}
for (const id of ['modeBadge','btnView','mapButton','zoomCycle','btnCamToggle']) {
  const button = $('#' + id), panel = $('#' + button.getAttribute('aria-controls'));
  button.addEventListener('click', e => {
    if (flightPop?.panel === panel) { dismissFlightPop(true); return; }
    dismissFlightPop();
    panel.hidden = false; flightPop = { button, panel };
    button.setAttribute('aria-expanded', 'true');
    if (id === 'mapButton') drawNav();
    if (!e.detail) (panel.querySelector('[aria-pressed=true]') || panel.querySelector('button'))?.focus({ preventScroll: true });
  });
}
$$('#modeMenu [data-mode]').forEach(b => b.addEventListener('click', () => { initAudio(); setMode(b.dataset.mode); dismissFlightPop(true); }));
function outsideFlightPop(e) {
  if (!flightPop || flightPop.panel.contains(e.target) || flightPop.button.contains(e.target)) return;
  dismissFlightPop();
}
document.addEventListener('pointerdown', outsideFlightPop, true);
document.addEventListener('focusin', outsideFlightPop);
addEventListener('orientationchange', () => { dismissFlightPop(); clearFlightInputs(); });
// A finger never sees a tooltip. Holding any flight button shows its explanation instead of pressing it.
{
  let timer, shown;
  const stop = () => clearTimeout(timer);
  $('#app').addEventListener('pointerdown', e => {
    stop(); shown = false;
    const b = e.pointerType === 'touch' && e.target.closest('button[title]');
    if (b && !b.closest('#menu, .overlay') && b.id !== 'btnTakeoff' && b.id !== 'btnRth') timer = setTimeout(() => { shown = true; toast(b.title.replace(/ \([^)]*\)$/, '')); }, 600);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointermove']) $('#app').addEventListener(type, e => { if (type !== 'pointermove' || Math.hypot(e.movementX, e.movementY) > 6) stop(); });
  $('#app').addEventListener('click', e => { if (shown) { shown = false; e.stopPropagation(); e.preventDefault(); } }, true);
}

/* ---------- keyboard ---------- */
addEventListener('keydown', e => {
  if (e.code !== 'Escape' && e.target.closest?.('input,select,textarea')) return;
  // Browser shortcuts are not stick input. macOS also never reports the release of a key held with Command.
  if (e.ctrlKey || e.metaKey || e.altKey) { if (e.metaKey) clearFlightInputs(); return; }
  const c = e.code;
  if ($('#training').open || $('#places').open) return;
  if (flightPop && (c === 'Escape' || c === 'Tab' && !flightPop.panel.contains(e.target) && e.shiftKey)) {
    dismissFlightPop(true); if (c === 'Escape') { e.preventDefault(); return; }
  }
  if (flightPop && !APP.paused && c.startsWith('Arrow') && flightPop.panel.contains(e.target)) {
    e.preventDefault();
    const rows = [...flightPop.panel.querySelectorAll('button')], d = c === 'ArrowUp' || c === 'ArrowLeft' ? -1 : 1;
    rows[(rows.indexOf(e.target) + rows.length + d) % rows.length]?.focus(); return;
  }
  if (c === 'Space' && e.target.matches?.('button:focus-visible') && !e.repeat && e.target.matches('#modeBadge,#btnView,[data-view],.flight-pop button,#mapButton,#btnTakeoff,#btnRth,#btnClean,#btnCamToggle,#btnShutter,#btnPV,#zoomCycle')) return;
  if (!APP.paused && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) e.preventDefault();
  initAudio();
  if (c === 'Escape') {
    if (!APP.panel && !$('#menu').hidden && INTRO.part >= 0) { inspectPart(-1); $('#tour').focus(); return; }
    if (VIEW.clean) { setCleanView(false); return; }
    if (!$('#panel').hidden) closePanel(); else if (!$('#modal').hidden) { } else if (APP.started) toggleMenu(); return;
  }
  if (c === 'KeyR' && D.crashed && !$('#modal').hidden && $('#menu').hidden) {
    modalClose();
    if (L.cur) { L.retry = true; restartLesson(); }
    else if (RACE.active) startRace();
    else if (COACH.active) startCoach();
    else { resetDrone(); APP.paused = false; toast('Back on the home pad', 'ok'); }
    return;
  }
  if (e.repeat || APP.paused || APP.panel) return;
  if (flightPop && ['KeyC','KeyB','KeyM','KeyR'].includes(c)) dismissFlightPop();
  keys.add(c);
  switch (c) {
    case 'Digit1': case 'Numpad1': setMode('C'); break;
    case 'Digit2': case 'Numpad2': setMode('N'); break;
    case 'Digit3': case 'Numpad3': setMode('S'); break;
    case 'KeyF': FN.held = true; FN.usedZoom = false; FN.cooldown = 0; rcPress('rcFn'); break;
    case 'KeyQ': if (FN.held) { FN.usedZoom = true; stepZoom(1); sfx.beep(980); FN.cooldown = 0.28; } break;
    case 'KeyE': if (FN.held) { FN.usedZoom = true; stepZoom(-1); sfx.beep(820); FN.cooldown = 0.28; } break;
    case 'KeyP': shutter(); break;
    case 'KeyV': togglePV(); break;
    case 'KeyB': setCleanView(!VIEW.clean); break;
    case 'KeyC': cycleView(); break;
    case 'KeyZ': cycleZoom(); break;
    case 'KeyM': toggleRC(); break;
    case 'Space': rcPress('rcRth'); pausePress(); break;
    case 'KeyH': holdStart('rth', 'keyboard'); break;
    case 'KeyT': holdStart('to', 'keyboard'); break;
    case 'KeyN': cycleTod(); break;
    case 'KeyR': if (L.cur) restartLesson(); else if (RACE.active) startRace(); else if (COACH.active) startCoach(); else { resetDrone(); toast('Back on the home pad'); } break;
  }
});
addEventListener('keyup', e => {
  keys.delete(e.code);
  if (e.code === 'KeyF') {
    const tap = FN.held && !FN.usedZoom && !APP.paused;
    FN.held = false; FN.usedZoom = false;
    if (tap) fnButton();
  }
  if (e.code === 'KeyH') holdEnd('rth', 'keyboard');
  if (e.code === 'KeyT') holdEnd('to', 'keyboard');
});
addEventListener('blur', clearFlightInputs);

/* =====================================================================
   LESSONS — a progressive course; text adapts to the chosen stick mode
   ===================================================================== */
const L = { cur: null, step: 0, t: 0, st: {}, crashes: 0, dt: 0 };
const AX = { thr: 'throttle', yaw: 'yaw', pit: 'pitch', rol: 'roll' };
const axOf = fn => MAPS[S.stickMode][fn]; // e.g. 'ly'
const sn = fn => `<b>${axOf(fn)[0] === 'l' ? 'left' : 'right'} stick</b>`;
const KEYMAP = { ly: ['W', 'S'], lx: ['D', 'A'], ry: ['↑', '↓'], rx: ['→', '←'] };
function kb(fn, dir) {
  const a = axOf(fn), k = dir > 0 ? 0 : 1;
  if (!touchSticksOn()) return `<kbd>${KEYMAP[a][k]}</kbd>`;
  return `<kbd>${a[0] === 'l' ? 'L' : 'R'} ${(a[1]==='y' ? '↑↓' : '→←')[k]}</kbd>`;
}
// Only translate action keys. Instructions that differ by device live
// alongside the step, so editing a sentence never breaks a touch prompt.
function lessonCopy(text) {
  if (!touchSticksOn()) return text;
  const controls = { T: 'Take off', H: S.hudMode === 'pro' ? 'RTH' : 'Return', Space: D.auto ? 'Cancel' : 'Hover', C: 'Views', P: 'Shutter', Z: 'Zoom', F: 'Level' };
  if (text === 'Hold <kbd>Q</kbd>') return 'Drag the picture up';
  if (text === 'Hold <kbd>E</kbd>') return 'Drag the picture down';
  if (text === 'Press <kbd>P</kbd>') return 'Tap the shutter button';
  return text.replace(/<kbd>([^<]+)<\/kbd>/g, (tag, key) => controls[key] ? (key === 'T' ? `the <b>${controls[key]}</b> button` : `<b>${controls[key]}</b>`) : tag);
}
const hint = (fn, dir) => { const a = axOf(fn); return { s: a[0].toUpperCase(), [a[1]]: dir }; };
// Leave time to release a key or lift a thumb. Turning stops much faster than flight.
function turnError(angle) {
  const coast = Math.abs(D.yawRate) / (2 * MODES[D.mode].yawAcc * DEG * 2.6);
  const turn = wrapPi(angle - D.yaw - D.yawRate * (.09 + coast));
  // Releasing is a faster way to stop yaw than chasing the other key.
  // Do not reverse a cue while the aircraft is still finishing this turn.
  if (Math.abs(D.yawRate) > 5 * DEG && Math.abs(turn) < 65 * DEG && turn * D.yawRate < 0) return 0;
  return turn;
}
const turnTo = (x, z) => turnError(Math.atan2(x - D.pos.x, D.pos.z - z));
const relH = () => D.pos.y - D.home.y;
const hs = () => Math.hypot(D.vel.x, D.vel.z);
const padDist = (x = 0, z = 0) => Math.hypot(D.pos.x - x, D.pos.z - z);
const PAD_GOAL_CM = 60;
const padReading = cm => `${U.d(cm / 100).toFixed(2)} ${U.ud()}`;
function padProgress() {
  const d = padDist();
  const distance = d < 2 ? padReading(Math.round(d * 100)) : `${U.d(d).toFixed(1)} ${U.ud()}`;
  return `${distance} from the pad`;
}
function heightGoal(min, max = min) {
  const value = n => U.d(n).toFixed(Number.isInteger(n) ? 0 : 1);
  const target = min === max ? value(min) : `${value(min)}–${value(max)}`;
  return `${U.d(relH()).toFixed(1)} → ${target} ${U.ud()}`;
}
function hold(key, cond, secs) { L.st[key] = cond ? (L.st[key] || 0) + L.dt : 0; L.bar = clamp(L.st[key] / secs, 0, 1); return L.st[key] >= secs; }
function accum(key, cond, secs) { if (cond) L.st[key] = (L.st[key] || 0) + L.dt; if (secs) L.bar = clamp((L.st[key] || 0) / secs, 0, 1); return L.st[key] || 0; }
const inZone = i => { const it = COURSE.items[i]; return it && itemReached(it); };
function ringProgress() {
  const n = Math.min(COURSE.next + 1, COURSE.items.length), target = COURSE.items[n - 1]?.def;
  return target ? `Ring ${n} of ${COURSE.items.length} · ${Number(U.d(target.y).toFixed(1))} ${U.ud()} high` : '';
}
const ringStep = (n, title, text, tip) => ({ title, text, tip, check: () => COURSE.next >= n, prog: ringProgress });
const TAKEOFF = {
  title: 'Take off', lift: true,
  text: () => `Hold <kbd>T</kbd> for one second, then release it. Wait for the drone to hover.`,
  tip: () => touchSticksOn() ? `To start manually, pull both sticks down and in. When the motors start, release both sticks and climb with ${kb('thr', 1)}.`
    : `To start manually, hold <kbd>X</kbd> until the motors start. Release it, then hold ${kb('thr', 1)} to climb.`,
  check: () => D.airborne && !D.auto && D.agl > 0.8
};
const LAND_PAD = (r = 1.5) => ({
  title: 'Land on the home pad', land: true,
  text: () => `Fly back to the orange pad. Hover over the H, then hold ${kb('thr', -1)} to land.`,
  tip: () => `Slow down early. For the landing star, line up within ${padReading(PAD_GOAL_CM)} of the H before descending.`,
  check: () => { if (!D.airborne && D.landedAt && padDist() > r && L.st.lastLandWarn !== D.landedAt) { L.st.lastLandWarn = D.landedAt; toast(`${U.d(padDist()).toFixed(1)} ${U.ud()} from the H. Take off and try again.`, 'warn'); } return !D.airborne && padDist() < r; },
  prog: padProgress
});
function returnCue() { return ['Return to the home pad', 'Hold <kbd>H</kbd> for one second']; }
const pilotBearing = () => Math.atan2(PILOT.x - D.pos.x, D.pos.z - PILOT.z);
// The instructions and the shutter share the same tests. Check the actual
// lens, including gimbal lag, before inviting the pilot to take a picture.
const churchPoint = new V3(CHURCH.x - 3, CHURCH.h * .6, CHURCH.z);
const _lens = new V3(), _subject = new V3();
function churchFrame() {
  const dir = _subject.copy(churchPoint).sub(fpvCam.position), distance = dir.length();
  if (distance <= 40 || distance >= 260) return 'range';
  const forward = _lens.set(0, 0, -1).applyQuaternion(fpvCam.quaternion);
  const halfFov = fpvFov(16 / 9) * .5;
  const limit = Math.min(9, halfFov * .9) * DEG;
  return forward.dot(dir.normalize()) > Math.cos(limit) ? 'ready' : 'aim';
}
function shutterCue() {
  if (D.video) return ['Switch to Photo', touchSticksOn() ? 'Tap Video' : 'Press <kbd>V</kbd>', 'btnPV'];
  return ['Take the photo', 'Press <kbd>P</kbd>', 'btnShutter'];
}
function frameHint() {
  if (VIEW.mode !== 'fpv') return [];
  const range = D.pos.distanceTo(churchPoint);
  if (range < 41 || range > 259) return steerHint(0, D.home.y + 20, 0, false, 1, 1);
  const turn = turnTo(churchPoint.x, churchPoint.z);
  return Math.abs(turn) > 4 * DEG ? [hint('yaw', Math.sign(turn))] : [];
}
function frameCue() {
  if (VIEW.mode !== 'fpv') return ['Select Drone camera', touchSticksOn() ? 'Tap Views' : 'Press <kbd>C</kbd>', 'btnView'];
  const status = churchFrame();
  if (status === 'range') return ['Move back towards home', 'Keep the church in view'];
  if (Math.abs(D.yawRate) > 4 * DEG || D.gimbalTarget != null) return ['Release the controls', 'Let the camera settle'];
  if (status === 'ready') return shutterCue();
  if (D.zoom > 2) return ['Zoom out to find the church', touchSticksOn() ? 'Select 1×' : 'Press <kbd>Z</kbd> to cycle zoom', 'zoomCycle'];
  const off = Math.atan2(churchPoint.y - D.pos.y, padDist(churchPoint.x, churchPoint.z)) / DEG - D.gimbal;
  if (Math.abs(off) > 3) return [off > 0 ? 'Tilt the camera up' : 'Tilt the camera down', off > 0 ? 'Hold <kbd>Q</kbd>' : 'Hold <kbd>E</kbd>'];
  return ['Centre the church', 'Line up the blue diamond'];
}
// The lamps and the row of trees between the pad and the wall are
// taller than the first photo. Cross above them before descending.
const WALL_ZONE = { type: 'zone', x: 37.4, z: -8.5, r: 2, hy: 1.7, manual: true };
const WALL_CROSSING = 12;
function wallFrame() {
  if (!inZone(COURSE.next)) return 'Move inside the blue zone';
  if (Math.abs(wrapPi(D.yaw - Math.PI / 2)) >= 16 * DEG) return 'Face the wall';
  if (Math.abs(D.gimbal) > 20) return 'Level the camera';
  return '';
}
function wallCue() {
  const why = wallFrame();
  if (why === 'Level the camera') return [why, touchSticksOn() ? 'Tap the angle, then Level' : 'Press <kbd>F</kbd>'];
  if (why || hs() > .8 || Math.abs(D.vel.y) > .65 || Math.abs(D.yawRate) > 6 * DEG) return ['Release the controls', 'Let the drone settle'];
  return shutterCue();
}
// The tallest crown inside the 10–28 m orbit reaches 14.45 m.
// Leave room to drift down without brushing the trees on the way home.
const ORBIT_HEIGHT = 18, ORBIT_FLOOR = ORBIT_HEIGHT - 1.5;
const square = [[-12.5, -6], [-12.5, -31], [12.5, -31], [12.5, -6]];

/* par: target time in seconds. nose: steer nose-first. free: no pad landing to measure. */
const COURSE_INFO = { remote: { par: 70, free: 1 }, hover: { par: 50 }, yaw: { par: 75 }, box1: { par: 70, heading: 0 }, box2: { par: 75, heading: 0 }, box3: { par: 95, nose: 1 }, nosein: { par: 60, free: 1, heading: Math.PI }, orbit: { par: 110, nose: 1, clear: ORBIT_HEIGHT }, eight: { par: 85, nose: 1 }, roof: { par: 80, clear: 15 }, atti: { par: 85 }, rth: { par: 115, free: 1 }, cine: { par: 105 }, street: { par: 120, people: 1 }, follow: { par: 110, people: 1 }, inspect: { par: 120, clear: WALL_CROSSING } };
const LESSONS = [
  {
    id: 'remote', title: 'Meet the RC-N1 remote', sum: 'Test the sticks, flight mode switch, camera tilt and brake with the motors locked.', view: 'chase', locked: true,
    setup() { resetDrone({ mode: 'C', locked: true }); },
    steps: [
      { title: 'Switch to Normal', control: 'modeBadge', text: () => touchSticksOn() ? `Tap the current mode and choose <b>Normal</b>. The motors stay locked while you practise.` : `Press <kbd>2</kbd> to select Normal. The motors stay locked while you try the controls.`, tip: () => `Select N for Normal. Cine (C) is slower and Sport (S) is faster.`, hl: ['rcMode'], check: () => D.mode === 'N' },
      { title: 'Climb', text: () => touchSticksOn() ? `Push the ${sn("thr")} all the way up. The throttle controls height.` : `Push the ${sn("thr")} all the way up with ${kb("thr", 1)}. The throttle controls height.`, tip: () => `Keep the stick fully up until the next step appears. The drone stays on the pad.`, hint: () => [hint('thr', 1)], hl: () => ['well' + axOf('thr')[0].toUpperCase()], check: () => INP.thr > 0.8 },
      { title: 'Descend', text: () => touchSticksOn() ? `Pull the ${sn('thr')} all the way down.` : `Pull the ${sn('thr')} all the way down with ${kb("thr", -1)}.`, tip: () => `Let the stick return to the middle between moves.`, hint: () => [hint('thr', -1)], check: () => INP.thr < -0.8 },
      { title: 'Turn in place', text: () => `Move the ${sn('yaw')} left ${kb('yaw',-1)}, then right ${kb('yaw',1)} to turn the nose in place.`, tip: () => `Move all the way to each side. This movement is called yaw.`, hint: () => [hint('yaw', L.st.yl ? 1 : -1)], check: () => { if (INP.yaw < -0.7) L.st.yl = 1; if (INP.yaw > 0.7) L.st.yr = 1; return L.st.yl && L.st.yr; } },
      { title: 'Fly forwards and backwards', text: () => `Move the ${sn("pit")} up ${kb("pit", 1)}, then down ${kb("pit", -1)}.`, tip: () => `Push up to fly forwards and pull down to reverse. This movement is called pitch.`, hint: () => [hint('pit', L.st.pf ? -1 : 1)], check: () => { if (INP.pit > 0.7) L.st.pf = 1; if (INP.pit < -0.7) L.st.pb = 1; return L.st.pf && L.st.pb; } },
      { title: 'Slide sideways', text: () => `Move the ${sn('rol')} left ${kb('rol',-1)}, then right ${kb('rol',1)}. The nose keeps pointing ahead.`, tip: () => `Move all the way to each side. This movement is called roll.`, hint: () => [hint('rol', L.st.rl ? 1 : -1)], check: () => { if (INP.rol < -0.7) L.st.rl = 1; if (INP.rol > 0.7) L.st.rr = 1; return L.st.rl && L.st.rr; } },
      { title: 'Tilt the camera down', control: 'tiltSlider', text: () => touchSticksOn() ? `Drag the tilt slider left past −45°.` : `Hold <kbd>E</kbd> until the camera angle drops below −45°.`, tip: () => touchSticksOn() ? `Slide all the way left to look straight down at −90°.` : `Use <kbd>Q</kbd> to tilt up. Tilting changes the view without moving the drone.`, hl: ['rcDial'], check: () => D.gimbal < -45, prog: () => `Camera angle ${Math.round(D.gimbal)}°` },
      { title: 'Level the camera', control: 'tiltCenter', text: () => touchSticksOn() ? `The camera will point straight ahead again.` : `Tap <kbd>F</kbd> once to look straight ahead.`, tip: () => `Use the angle reading to check the camera has returned to 0°.`, hl: ['rcFn'], check: () => D.gimbal > -3 && D.gimbalTarget == null },
      { title: 'Try the brake', control: 'btnPause', enter() { L.st.paused = false; }, text: () => touchSticksOn() ? `Use the pause symbol on the left. In flight with GPS, it brakes the drone and holds it in place.` : `Press <kbd>Space</kbd> once. With GPS, this brakes the drone and holds it in place.`, tip: () => touchSticksOn() ? `The drone stays on the pad so you can practise using the brake.` : `You can also click Hover on the left.`, hl: ['rcRth'], check: () => L.st.paused }
    ]
  },
  {
    id: 'hover', title: 'Take off and hover', sum: 'Start the motors, lift off, hover for five seconds, then land and stop the motors.', view: 'chase',
    setup() { resetDrone(); setCourse([{ type: 'zone', x: 0, z: 0, y: 3, r: 2.5, hy: 1.5, manual: true }]); },
    steps: [
      { title: 'Start the motors', text: () => touchSticksOn() ? `Tap <b>Start motors</b>. The drone will stay on the pad.` : `Hold <kbd>X</kbd> until the bar fills, or click <b>Start motors</b>.`, tip: () => touchSticksOn() ? `To start manually, pull both sticks down and in. Release them when the motors start.` : `To pull both sticks down and in, hold <kbd>S</kbd> + <kbd>D</kbd> and <kbd>↓</kbd> + <kbd>←</kbd> together until the bar fills.`, hint: () => [{ s: 'L', x: 1, y: -1 }, { s: 'R', x: -1, y: -1 }], hl: ['wellL', 'wellR'], check: () => D.motors },
      { title: 'Lift off', text: () => `Let both sticks return to the centre. Then hold ${kb('thr', 1)} to climb.`, tip: () => touchSticksOn() ? `If the drone stays on the pad, lift both thumbs briefly before pushing the ${sn('thr')} up.` : `If the drone stays on the pad, release all keys for a moment, then hold ${kb('thr', 1)}.`, hint: () => [hint('thr', 1)], check: () => D.airborne && D.agl > 0.6 },
      { title: 'Set your hover height', alt: 3, text: () => `Climb to about ${Math.round(U.d(3))} ${U.ud()}. Release the throttle just before you reach it.`, tip: () => `Tap ${kb('thr',1)} to climb or ${kb('thr',-1)} to descend. Stay between ${Math.round(U.d(2))} and ${Math.round(U.d(4))} ${U.ud()} for one second.`, check: () => hold('alt', relH() >= 2 && relH() <= 4 && Math.abs(D.vel.y) < 0.4, 1), prog: () => heightGoal(2, 4) },
      { title: 'Hover for 5 seconds', text: () => `Release the controls inside the blue zone. GPS helps the drone hold its position.`, tip: () => `The timer starts over if you leave the zone. Move back over the pad and settle at ${Math.round(U.d(3))} ${U.ud()}.`, check: () => hold('hov', inZone(0), 5), prog: () => `${(L.st.hov || 0).toFixed(1)} / 5.0 s` },
      { title: 'Touch down', text: () => `Hold ${kb("thr",-1)} until the drone lands. Keep holding to stop the motors.`, tip: () => `Line up with the H before descending. The drone slows down as it approaches the pad.`, hint: () => [hint('thr', -1)], check: () => !D.airborne },
      { title: 'Stop the motors', text: () => `After landing, hold ${kb('thr',-1)} fully down for 1.5 seconds.`, tip: () => touchSticksOn() ? `Pull the ${sn('thr')} all the way down until the motors stop.` : `Release <kbd>Shift</kbd> if you’re using it. Keep holding ${kb('thr',-1)} until the motors stop.`, hint: () => [hint('thr', -1)], check: () => { L.bar = D.stopProg; return !D.motors; } }
    ]
  },
  {
    id: 'yaw', title: 'Climb and turn in place', sum: 'Climb to 10 m, turn a full circle in each direction and land on the home pad.', view: 'chase',
    setup() { resetDrone(); },
    steps: [
      TAKEOFF,
      { title: 'Hold your height for 3 s', alt: 10, text: () => `Climb with ${kb('thr',1)} and stay between ${Math.round(U.d(9))} and ${Math.round(U.d(11))} ${U.ud()}.`, tip: () => `Ease off as you approach ${Math.round(U.d(10))} ${U.ud()}. Make small corrections with ${kb('thr',1)} or ${kb('thr',-1)}.`, check: () => hold('a', relH() > 9 && relH() < 11, 3), prog: () => heightGoal(9, 11) },
      { title: 'Turn 360° to the right', text: () => `Hold ${kb('yaw',1)} to turn clockwise in place.`, tip: () => `Release ${kb('yaw',1)} when the next step appears.`, enter() { L.st.yacc = 0; }, hint: () => [hint('yaw', 1)], check: () => (L.st.yacc += D.yawStep) >= 2 * Math.PI - 0.1, prog: () => `${Math.max(0, L.st.yacc / DEG).toFixed(0)}° / 360°` },
      { title: 'Turn 360° to the left', text: () => `Hold ${kb('yaw',-1)} to turn anticlockwise in place.`, tip: () => `Leave the other controls centred so only the nose turns.`, enter() { L.st.yacc = 0; }, hint: () => [hint('yaw', -1)], check: () => (L.st.yacc -= D.yawStep) >= 2 * Math.PI - 0.1, prog: () => `${Math.max(0, L.st.yacc / DEG).toFixed(0)}° / 360°` },
      { title: 'Descend and hover for 2 s', alt: 3, text: () => `Descend with ${kb('thr',-1)}. Stay between ${U.d(2.5).toFixed(1)} and ${U.d(3.5).toFixed(1)} ${U.ud()}.`, tip: () => `Release ${kb('thr',-1)} as you approach ${Math.round(U.d(3))} ${U.ud()}. Tap ${kb('thr',1)} if you go too low.`, check: () => hold('b', relH() > 2.5 && relH() < 3.5, 2), prog: () => heightGoal(2.5, 3.5) },
      LAND_PAD(1.5)
    ]
  },
  {
    id: 'box1', title: 'Fly forward, backward, and sideways', sum: 'Fly through five rings without turning the nose away from north.', view: 'chase',
    setup() { resetDrone(); setCourse([{ type: 'ring', x: 0, y: 4, z: -22, yaw: 0 }, { type: 'ring', x: -16, y: 4, z: -22, yaw: -Math.PI / 2 }, { type: 'ring', x: 16, y: 4, z: -22, yaw: Math.PI / 2 }, { type: 'ring', x: 16, y: 4, z: -4, yaw: Math.PI }, { type: 'ring', x: 0, y: 4, z: -4, yaw: -Math.PI / 2 }]); },
    always() { if (D.airborne && Math.abs(wrapPi(D.yaw)) > 25 * DEG) L.warn = 'Turn the nose back to north'; },
    steps: [
      TAKEOFF,
      ringStep(1, 'Ring 1 · fly forwards', () => `Climb to ${Math.round(U.d(4))} ${U.ud()}, then fly forwards. Keep the nose pointing north.`, () => `Use ${kb("pit",1)} to fly straight. Release before the ring to slow down.`),
      ringStep(2, 'Ring 2 · slide left', () => `Release to brake, then slide across with ${kb("rol",-1)}.`, () => `Keep the nose pointing north. If you overshoot ring 1, back up with ${kb('pit',-1)} to line up with ring 2.`),
      ringStep(3, 'Ring 3 · slide right', () => `Cross back to the right with ${kb("rol",1)}. Keep the same height.`, () => `Pass the first ring and continue to the right.`),
      ringStep(4, 'Ring 4 · fly backwards', () => `Bring the drone back with ${kb("pit",-1)}. Leave the nose facing north.`, () => `Use small sideways corrections if you drift off the line.`),
      ringStep(5, 'Ring 5 · slide left', () => `Slide left with ${kb('rol',-1)} to reach the last ring.`, () => `Keep the same height. Release ${kb('rol',-1)} as you approach ring 5.`),
      LAND_PAD(1.5)
    ]
  },
  {
    id: 'box2', title: 'Fly a square without turning', sum: 'Watch from the ground and fly a square with the tail facing you.', view: 'pilot',
    setup() { resetDrone(); setCourse(square.concat([square[0]]).map(([x, z], i) => ({ type: 'zone', x, z, y: 5, r: 2.2, hy: 1.6, label: 'ABCDA'[i] }))); },
    always() { if (D.airborne && Math.abs(wrapPi(D.yaw)) > 25 * DEG) L.warn = 'Turn the nose back to north'; },
    steps: [
      TAKEOFF,
      { title: 'Start at A', text: () => `You are watching from the ground. Climb to ${Math.round(U.d(5))} ${U.ud()}, then fly forwards and left to A.`, tip: () => `Keep the orange nose on the heading dial pointing up. Select the dial to see the map.`, check: () => COURSE.next >= 1 },
      { title: 'Fly forwards to B', text: () => `Use ${kb('pit', 1)} to reach B without turning.`, tip: () => `Stay about ${Math.round(U.d(5))} ${U.ud()} high and aim for the blue zone above cone B.`, check: () => COURSE.next >= 2 },
      { title: 'Slide right to C', text: () => `Hold ${kb('rol', 1)} to slide from B to C.`, tip: () => `Keep the tail towards you. Release ${kb('rol', 1)} as you approach C.`, check: () => COURSE.next >= 3 },
      { title: 'Fly backwards to D', text: () => `Use ${kb('pit', -1)} to fly back towards you.`, tip: () => `Keep the same height and aim for the blue zone above cone D.`, check: () => COURSE.next >= 4 },
      { title: 'Return to A', text: () => `Slide left with ${kb('rol', -1)} to finish the square.`, tip: () => `Stop above cone A before heading back to the pad.`, check: () => COURSE.next >= 5 },
      LAND_PAD(1.5)
    ]
  },
  {
    id: 'box3', title: 'Fly a square nose first', sum: 'Turn to face each corner of the square before flying forwards to it.', view: 'chase',
    setup() { resetDrone(); setCourse(square.concat([square[0]]).map(([x, z], i) => ({ type: 'zone', x, z, y: 6, r: 2.4, hy: 1.8, label: 'ABCDA'[i] }))); L.st.al = 0; L.st.mv = 0; },
    always() { if (D.airborne && hs() > 1.5) { L.st.mv += L.dt; const va = Math.atan2(D.vel.x, -D.vel.z); if (Math.abs(wrapPi(va - D.yaw)) < 30 * DEG) L.st.al += L.dt; } },
    steps: [
      TAKEOFF,
      { title: 'Face corner A', text: () => `Climb to ${Math.round(U.d(6))} ${U.ud()}. Turn left with ${kb('yaw',-1)} until A is ahead, then fly forwards.`, tip: () => touchSticksOn() ? 'Move the stick partway for a slower turn. Release before flying forwards.' : 'Hold <kbd>Shift</kbd> as you turn for a smaller correction. Release before flying forwards.', check: () => COURSE.next >= 1 },
      { title: 'Turn towards B', text: () => `Stop at A, turn right with ${kb('yaw',1)}, then fly forwards to B with ${kb('pit', 1)}.`, tip: () => `Line up with B before moving forwards. Keep your height near ${Math.round(U.d(6))} ${U.ud()}.`, check: () => COURSE.next >= 2 },
      { title: 'Turn towards C', text: () => `Turn right to face C, then fly forwards.`, tip: () => `At B, turn about 90° with ${kb('yaw',1)}. When C is ahead, hold ${kb('pit',1)}.`, check: () => COURSE.next >= 3 },
      { title: 'Turn towards D', text: () => `Turn right to face D, then fly forwards.`, tip: () => `Stop at C before turning with ${kb('yaw',1)}. Use ${kb('pit',1)} to fly towards D.`, check: () => COURSE.next >= 4 },
      { title: 'Return to A', text: () => `Turn right once more and fly to A to finish the square.`, tip: () => `Line up with A using ${kb('yaw',1)}, then hold ${kb('pit',1)} until you enter the zone.`, check: () => COURSE.next >= 5 },
      LAND_PAD(1.5)
    ],
    prog: () => `Nose first ${L.st.mv > 1 ? Math.round(L.st.al / L.st.mv * 100) : 0}%`
  },
  {
    id: 'nosein', title: 'Fly with the nose toward you', sum: 'Practise steering from the ground when the drone faces you and left and right look reversed.', view: 'pilot',
    setup() { resetDrone({ x: 0, z: -14, alt: 4, yaw: Math.PI }); setCourse([{ type: 'zone', x: -9, z: -14, y: 4, r: 1.8, hy: 1.4, label: 'L' }, { type: 'zone', x: 9, z: -14, y: 4, r: 1.8, hy: 1.4, label: 'R' }, { type: 'zone', x: 0, z: -5, y: 4, r: 1.8, hy: 1.4, label: '1' }, { type: 'zone', x: 0, z: -22, y: 4, r: 1.8, hy: 1.4, label: '2' }]); },
    steps: [
      { title: 'Marker L on your left', text: () => `The drone faces you, so its right is your left. Slide right with ${kb('rol',1)} to reach L.`, tip: () => `Use short pushes. The orange nose on the heading dial should point down.`, check: () => COURSE.next >= 1 },
      { title: 'Marker R on your right', text: () => `Slow down, then slide left with ${kb('rol', -1)} to reach R on your right.`, tip: () => `Watch the drone from the ground. Its left is your right.`, check: () => COURSE.next >= 2 },
      { title: 'Move closer to marker 1', text: () => `Slide back to the centre with ${kb('rol', 1)}, then fly forwards with ${kb('pit', 1)} to reach marker 1.`, tip: () => `Line up with marker 1 first. When the nose faces you, flying forwards brings the drone closer.`, check: () => COURSE.next >= 3 },
      { title: 'Back away to marker 2', text: () => `Fly backwards with ${kb('pit', -1)} to move away from you. Stop inside zone 2.`, tip: () => `Ease off before reaching the marker. You’ll need to hover here next.`, check: () => COURSE.next >= 4 },
      {
        title: 'Hover at 2 for 5 seconds', face: pilotBearing,
        text: () => `Stay inside the blue zone with the nose facing you. Release the controls to hover.`,
        tip: () => `If you drift past marker 2, move back inside the zone. Turn until the nose points towards you.`,
        // Keep an actual target for the hover. Keeping the point where we first
        // entered it would strand anyone who coasted through the far side.
        enter() { setCourse([{ ...COURSE.items[3].def, r: 3, manual: true }]); },
        check() {
          const inside = inZone(0), facing = Math.abs(wrapPi(pilotBearing() - D.yaw)) < 25 * DEG;
          if (!inside) L.warn = 'Move back inside 2';
          else if (!facing) L.warn = 'Turn to face the pilot';
          return hold('ni', D.airborne && inside && facing, 5);
        },
        prog: () => `${(L.st.ni || 0).toFixed(1)} / 5 s`
      },
      { title: 'Land in place', down: true, enter() { setCourse([]); }, text: () => `Hold ${kb('thr',-1)} to land at marker 2.`, tip: () => `Wait until the drone stops moving sideways before you descend.`, check: () => !D.airborne }
    ]
  },
  {
    id: 'orbit', title: 'Orbit the water tower', sum: 'Slide and turn at the same time to keep the tower in view for a full orbit.', view: 'chase',
    setup() { resetDrone(); setCourse([{ type: 'zone', x: TOWER.x, z: TOWER.z + 18, y: ORBIT_HEIGHT, r: 3, hy: 1.5, label: 'S' }]); },
    steps: [
      TAKEOFF,
      { title: 'Start at marker S', text: () => `Climb to ${Math.round(U.d(ORBIT_HEIGHT))} ${U.ud()} to clear the trees, then fly to S.`, tip: () => `Look ahead and to the right of the pad. Stop at S before turning towards the tower.`, check: () => COURSE.next >= 1 },
      { title: 'Face the water tower', text: () => `Turn with ${kb('yaw', -1)} or ${kb('yaw', 1)} until the tower is straight ahead.`, tip: () => `Stay near ${Math.round(U.d(ORBIT_HEIGHT))} ${U.ud()} and hold the nose towards the tower for a moment.`, hint: () => { if (belowOrbit()) return [hint('thr', 1)]; const turn = turnTo(TOWER.x, TOWER.z); return Math.abs(turn) > 11 * DEG ? [hint('yaw', Math.sign(turn))] : []; }, check: () => { const a = Math.atan2(TOWER.x - D.pos.x, -(TOWER.z - D.pos.z)); return hold('f', !belowOrbit() && Math.abs(wrapPi(a - D.yaw)) < 15 * DEG, 0.6); } },
      {
        title: 'Fly a full orbit', text: () => `Stay ${Math.round(U.d(10))}–${Math.round(U.d(28))} ${U.ud()} away. Slide right ${kb('rol',1)} and turn left ${kb('yaw',-1)} to keep facing the tower.`, tip: () => `Try Cine mode for slower turns. Ease off between short sideways movements so you can keep the tower in view.`,
        enter() { L.st.oa = 0; L.st.pa = null; },
        hint: orbitHint, say: () => ['Ease off', 'Let the drone coast'],
        check: () => {
          const dx = D.pos.x - TOWER.x, dz = D.pos.z - TOWER.z, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
          const face = Math.atan2(TOWER.x - D.pos.x, -(TOWER.z - D.pos.z)), ok = !belowOrbit() && r > 10 && r < 28 && Math.abs(wrapPi(face - D.yaw)) < 35 * DEG;
          if (L.st.pa != null && ok) L.st.oa += wrapPi(a - L.st.pa);
          L.st.pa = a; L.warn = ok ? '' : belowOrbit() ? 'Climb above the trees' : r <= 10 ? 'Too close' : r >= 28 ? 'Too far out' : 'Face the tower';
          return Math.abs(L.st.oa) >= 2 * Math.PI;
        }, prog: () => `${Math.round(Math.abs(L.st.oa) / DEG)}° / 360° · ${Math.round(U.d(padDist(TOWER.x, TOWER.z)))} ${U.ud()} away`
      },
      LAND_PAD(2)
    ]
  },
  {
    id: 'eight', title: 'Fly a figure eight', sum: 'Fly nose first through seven rings to link two loops.', view: 'chase',
    setup() {
      const pts = []; for (const k of [1, 2, 3, 4, 5, 6, 7]) { const t = k * Math.PI / 4; const x = 16 * Math.sin(t), z = -36 + 10 * Math.sin(2 * t); const dx = 16 * Math.cos(t), dz = 20 * Math.cos(2 * t); pts.push({ type: 'ring', x, y: 5, z, yaw: Math.atan2(dx, -dz), r: 2.4 }); }
      resetDrone(); setCourse(pts);
    },
    steps: [
      TAKEOFF,
      { title: 'Fly through all 7 rings', text: () => `Climb to ${Math.round(U.d(5))} ${U.ud()}. Follow the blue rings in order. Face each ring before flying towards it.`, tip: () => touchSticksOn() ? 'Release before each turn. Try Cine for more time to line up.' : 'Release before each turn. Hold <kbd>Shift</kbd> for small corrections.', check: () => COURSE.next >= 7, prog: ringProgress },
      LAND_PAD(1.5)
    ]
  },
  {
    id: 'roof', title: 'Land on a rooftop', sum: 'Land on the clubhouse roof, take off again and return to the home pad.', view: 'chase',
    setup() { resetDrone(); setCourse([{ type: 'pad', x: ROOF.x, z: ROOF.z, r: 1.2, label: 'H' }]); },
    steps: [
      TAKEOFF,
      { title: 'Climb above the roof', alt: 14, text: () => `Climb above ${Math.round(U.d(12))} ${U.ud()} before flying towards the clubhouse.`, tip: () => `Hold ${kb('thr', 1)} until you reach about ${Math.round(U.d(14))} ${U.ud()}. The clubhouse is ahead and to the left.`, check: () => relH() > 12, prog: () => heightGoal(12) },
      { title: 'Land on the roof', text: () => `Hover over the rooftop H. Hold ${kb("thr",-1)} to land.`, tip: () => touchSticksOn() ? "Choose Drone camera, then drag the picture down to check the pad is directly below you." : "Press <kbd>C</kbd> to select Drone camera. With the camera level, tap <kbd>F</kbd> to look straight down.", check: () => !D.airborne && padDist(ROOF.x, ROOF.z) < 1.2 && D.pos.y > ROOF.top - 0.5, prog: () => `${U.d(padDist(ROOF.x, ROOF.z)).toFixed(1)} ${U.ud()} from the rooftop pad` },
      { title: 'Lift off from the roof', lift: true, alt: 13, text: () => `Hold <kbd>T</kbd> for one second. Once airborne, climb clear of the roof with ${kb('thr', 1)}.`, tip: () => `If the motors are still running, climb straight away with ${kb('thr', 1)}. Aim for ${Math.round(U.d(13))} ${U.ud()}.`, check: () => D.airborne && D.agl > 1.5 },
      LAND_PAD(1.0)
    ]
  },
  {
    id: 'atti', title: 'Fly without GPS in ATTI mode', sum: 'Counter the wind by hand, hold position in a marked zone, then fly upwind and land.', view: 'chase', wind: 7, gps: false, noAvoid: true,
    setup() { resetDrone({ gps: false }); setCourse([{ type: 'zone', x: 0, z: -8, y: 5, r: 3, hy: 2, label: '1', manual: true }, { type: 'zone', x: -23.6, z: -16.2, y: 5, r: 2.6, hy: 2, label: '2' }]); },
    steps: [
      { title: 'Take off without GPS', lift: true, text: () => `Hold <kbd>T</kbd> for one second. Without GPS, the drone drifts back and to the right when you let go.`, tip: () => `Steer gently left ${kb('rol',-1)} and forwards ${kb('pit',1)} to counter the wind.`, check: () => D.airborne && !D.auto && D.agl > 0.8 },
      { title: 'Stay inside zone 1', text: () => `Climb to ${Math.round(U.d(5))} ${U.ud()} and fly into the blue zone. Spend a total of 15 seconds inside.`, tip: () => `The timer pauses outside the zone. Keep the nose pointing north and steer left ${kb('rol',-1)} and forwards ${kb('pit',1)}.`, check: () => accum('z', inZone(0), 15) >= 15, prog: () => `${(L.st.z || 0).toFixed(1)} / 15 s in zone` },
      { title: 'Fly upwind to zone 2', text: () => `Stay at ${Math.round(U.d(5))} ${U.ud()} and fly into the wind.`, tip: () => `The drone keeps moving when you let go. Steer briefly in the opposite direction to slow down.`, enter() { targetReached(COURSE.items[0]); }, check: () => COURSE.next >= 2 },
      { title: 'Land without GPS', land: true, text: () => `Land within ${U.d(2).toFixed(1)} ${U.ud()} of the H. Slow the drift first, then keep correcting as you descend.`, tip: () => `Steer against the drift to slow down. Descend with ${kb('thr',-1)} when you’re over the pad.`, check: () => !D.airborne && padDist() < 2, prog: () => `${U.d(padDist()).toFixed(1)} ${U.ud()} from the pad` }
    ]
  },
  {
    id: 'rth', title: 'Return to Home (RTH)', sum: 'Start an automatic return, cancel it in flight, then restart it and watch the drone land.', view: 'chase', rthAlt: 40,
    setup() { resetDrone(); setCourse([{ type: 'zone', x: 40, z: -76, y: 25, r: 5, hy: 5, label: 'F' }]); },
    steps: [
      TAKEOFF,
      { title: 'Fly to marker F', text: () => `Climb to ${Math.round(U.d(25))} ${U.ud()} and fly to F. Release the controls to slow down.`, tip: () => `Look ahead and to the right of the home pad. Aim for the blue zone marked F.`, check: () => COURSE.next >= 1 },
      { title: 'Start Return to Home', returnHome: true, text: () => `Hold <kbd>H</kbd> for one second. The drone will turn towards home.`, tip: () => `Keep holding until the circle fills.`, say: () => ['Start the return', 'Hold <kbd>H</kbd> for one second'], hl: ['rcRth'], check: () => D.auto?.type === 'rth' },
      { title: 'Watch the return', text: () => `Wait until the drone finishes climbing and starts flying home.`, tip: () => `The target height is ${Math.round(U.d(L.cur.rthAlt))} ${U.ud()} unless your altitude limit is lower.`, check: () => D.auto?.type === 'rth' && D.auto.phase === 'fly' },
      { title: 'Cancel the return and hover', cancelReturn: true, enter() { L.st.paused = false; }, text: () => touchSticksOn() ? `Tap <b>Cancel</b> on the left to stop the return and hover.` : `Press <kbd>Space</kbd> once to cancel the return and hover.`, tip: () => touchSticksOn() ? `Look for the pause symbol. Its label changes to Cancel during automatic flight.` : `Press <kbd>Space</kbd> or click <b>Cancel</b> on the left.`, hl: ['rcRth'], check: () => !D.auto && L.st.paused },
      { title: 'Restart RTH and land', returnHome: true, text: () => `Hold <kbd>H</kbd> again for one second. Let the drone fly home and land.`, tip: () => `Leave the controls centred until the drone lands on the orange pad and the motors stop.`, enter() { L.st.autoEnded = null; }, say: returnCue, check: () => L.st.autoEnded === 'rth' && !D.airborne && !D.motors && padDist() < 2.5 }
    ]
  },
  {
    id: 'cine', title: 'Photograph the village church', sum: 'Use Cine mode to frame the church in the drone camera and take a photo.', view: 'chase',
    setup() { resetDrone(); setCourse([]); L.st.photo = false; },
    onPhoto() {
      if (L.cur.steps[L.step].hint !== frameHint) return;
      const status = churchFrame();
      if (VIEW.mode !== 'fpv') toast('Switch to Drone camera to frame the church', 'warn');
      else if (status === 'ready') { L.st.photo = true; toast('Church in frame', 'ok'); }
      else toast(status === 'range' ? `Stay ${Math.round(U.d(40))}–${Math.round(U.d(260))} ${U.ud()} from the church` : 'Line up the blue diamond with the crosshair', 'warn');
    },
    steps: [
      { title: 'Switch to Cine mode', control: 'modeBadge', text: () => touchSticksOn() ? "Cine slows the drone for smoother turns and camera movements." : "Press <kbd>1</kbd> to select Cine for slower flight and smoother turns.", tip: () => touchSticksOn() ? "Tap the current mode, then choose Cine (C)." : "You can also choose Cine at the top.", hl: ['rcMode'], check: () => D.mode === 'C' },
      TAKEOFF,
      { title: 'Switch to Drone camera', control: 'btnView', text: () => touchSticksOn() ? 'Switch from Chase view to see through the drone’s lens.' : 'Choose <b>Drone camera</b> or press <kbd>C</kbd> to see through the drone’s lens.', tip: () => 'Look for <b>Drone camera</b> in the view menu at the top.', say: () => ['Use Drone camera', touchSticksOn() ? 'Tap Views' : 'Press <kbd>C</kbd> to cycle views'], check: () => VIEW.mode === 'fpv' },
      { title: 'Climb above the field', alt: 20, text: () => `Climb with ${kb('thr', 1)} to a height between ${Math.round(U.d(15))} and ${Math.round(U.d(35))} ${U.ud()}.`, tip: () => `Aim for ${Math.round(U.d(20))} ${U.ud()}. Cine mode limits the climb to ${U.s(1).toFixed(1)} ${U.us()}.`, check: () => relH() > 15 && relH() < 35, prog: () => heightGoal(15, 35) },
      { title: 'Frame and shoot',
        text: () => `Turn left with ${kb('yaw',-1)} towards the church. Line up the blue diamond with the crosshair, then take the photo.`,
        tip: () => touchSticksOn() ? 'Start at 1× zoom. Drag the picture up or down to tilt, then tap the white shutter button.' : 'Start at 1× zoom. Tilt with <kbd>Q</kbd> or <kbd>E</kbd>, zoom with <kbd>Z</kbd> and take the photo with <kbd>P</kbd>.',
        hl: ['rcShutter', 'rcDial'], hint: frameHint, say: frameCue, check: () => L.st.photo },
      LAND_PAD(2)
    ]
  }
];

LESSONS.push(
  {
    id: 'street', title: 'Fly along a city street', sum: 'Fly through four rings, pass under one cable and over the next, and keep clear of pedestrians.', view: 'chase', place: 'city',
    setup() { resetDrone(); setCourse([{ type: 'ring', x: 0, y: 6.5, z: -56, yaw: 0, r: 2.4 }, { type: 'ring', x: 0, y: 5.4, z: -86, yaw: 0, r: 2.1 }, { type: 'ring', x: 0, y: 13, z: -122, yaw: 0, r: 2.6 }, { type: 'ring', x: 0, y: 20, z: -168, yaw: 0, r: 2.8 }]); },
    steps: [
      TAKEOFF,
      ringStep(1, 'Line up with the avenue', () => `Climb to ${U.d(6.5).toFixed(1)} ${U.ud()} and fly forwards with ${kb('pit',1)} through ring 1.`, () => `Stay over the middle of the road. Watch for people on the pavements and at crossings.`),
      ringStep(2, 'Pass under the first cable', () => `Descend to ${U.d(5.4).toFixed(1)} ${U.ud()} before the first string of lights. Fly under it and stop at ring 2.`, () => `The sensors cannot detect these cables. Match the height of ring 2 before flying forwards.`),
      ringStep(3, 'Climb over the second cable', () => `Climb to ${Math.round(U.d(13))} ${U.ud()} before flying on through ring 3.`, () => `Stop at ring 2 and climb straight up. Wait until you’re above the lights before moving forwards.`),
      ringStep(4, 'Fly through ring 4', () => `Climb to ${Math.round(U.d(20))} ${U.ud()} and fly through the last ring.`, () => `Use ${kb('thr',1)} to climb as you fly forwards with ${kb('pit',1)}. Release both controls to slow down.`),
      { title: 'Bring it home', returnHome: true, say: returnCue, text: () => `Hold <kbd>H</kbd> for one second to fly home automatically, or land on the orange pad yourself.`, tip: () => `If you fly back manually, stay above the cables and check for people before descending.`, land: true, check: () => !D.airborne && padDist() < 2.5, prog: () => `${U.d(padDist()).toFixed(0)} ${U.ud()} from the pad` }
    ]
  },
  {
    id: 'follow', title: 'Follow a moving car', sum: 'Match the marked car’s speed and keep a steady distance as it moves through traffic.', view: 'chase', place: 'city',
    setup() { resetDrone(); setCourse([]); L.st.car = CITY.startFollow(); },
    always() {
      if (L.step !== 2) return;
      let c = L.st.car;
      if (!c || c.z < CITY.end + 14 || Math.abs(c.x) > 9) {
        // Only follow northbound traffic. A car crossing at an intersection
        // can momentarily have the same x coordinate as one on the avenue.
        const cars = CITY.cars.filter(k => k.kind !== 1 && k.x > 4 && k.x < 9 && k.z < -54 && k.z > -320 && Math.cos(k.yaw) > .95);
        c = cars.sort((a, b) => Math.abs(a.z - D.pos.z + 16) - Math.abs(b.z - D.pos.z + 16))[0];
        if (!c) {
          if (COURSE.items.length) setCourse([]);
          L.st.car = null; L.st.good = false; L.st.gap = null;
          L.warn = 'Wait for a car';
          return;
        }
        if (L.st.tracked) toast('New car marked. Your time carries over.');
        L.st.car = c;
      }
      L.st.tracked = true;
      if (!COURSE.items.length) setCourse([{ type: 'car', x: c.x, y: 14.5, z: c.z, manual: true }]);
      const it = COURSE.items[0];
      it.def.x = c.x - 2; it.def.z = c.z + 16; it.obj.position.set(c.x, 0, c.z);
      const gap = L.st.gap = Math.hypot(c.x - D.pos.x, c.z - D.pos.z);
      L.st.good = gap >= 8 && gap <= 25 && D.pos.y > 11.8 && D.pos.z > c.z;
      L.warn = D.pos.y <= 11.8 ? 'Climb above the cables' : D.pos.z <= c.z ? 'Car behind you' :
        gap < 8 ? 'Too close to the car' : gap > 25 ? 'Close the gap' : c.v < .4 ? 'The car has stopped' : '';
    },
    steps: [
      TAKEOFF,
      { title: 'Climb above the cables', alt: 14.5, text: () => `Climb to about ${Math.round(U.d(14))} ${U.ud()} before flying down the street. Watch for the strings of lights.`, tip: () => `Hold ${kb('thr', 1)} to climb. Release it between ${Math.round(U.d(13))} and ${Math.round(U.d(18))} ${U.ud()} and look for the marked car.`, check: () => relH() > 12.5 && relH() < 22, prog: () => heightGoal(13, 18) },
      { title: 'Follow for 20 seconds',
        text: () => `Stay above the cables. The timer runs while you’re ${Math.round(U.d(8))}–${Math.round(U.d(25))} ${U.ud()} behind the marked car.`,
        tip: () => `Catch up with ${kb('pit', 1)}. Ease off as the car slows. If it stops at a red light, let it pull away before following.`,
        check: () => accum('f', L.st.good, 20) >= 20,
        prog: () => `${(L.st.f || 0).toFixed(1)} / 20 s${L.st.gap == null ? '' : ` · ${Math.round(U.d(L.st.gap))} ${U.ud()} gap`}` },
      { title: 'Bring it home', returnHome: true, say: returnCue, enter() { L.st.car = null; setCourse([]); }, text: () => `Hold <kbd>H</kbd> for one second to fly home automatically, or land on the orange pad yourself.`, tip: () => `If you fly back manually, stay above the cables and check for people before descending.`, land: true, check: () => !D.airborne && padDist() < 2.5, prog: () => `${U.d(padDist()).toFixed(0)} ${U.ud()} from the pad` }
    ]
  },
  {
    id: 'inspect', title: 'Inspect a building', sum: 'Fly above the lamps and trees, then photograph the same brick wall from three heights.', view: 'chase', place: 'city',
    setup() { resetDrone(); setCourse([{ ...WALL_ZONE, y: WALL_CROSSING, label: 'A' }]); },
    onPhoto() {
      const it = COURSE.items[COURSE.next];
      if (!it || L.cur.steps[L.step].photo !== COURSE.next) return;
      const why = wallFrame();
      if (why) return toast(why, 'warn');
      targetReached(it);
    },
    steps: [
      TAKEOFF,
      { title: 'Cross above the lamps',
        text: () => `Climb to ${Math.round(U.d(WALL_CROSSING))} ${U.ud()} before flying to the right. Stop at A, above the first photo spot.`,
        tip: () => 'Release the controls to brake at A. If you’re in Chase view, the trainer switches to Drone camera so you can frame the wall.',
        check: () => inZone(0) && hs() < 1,
        prog: () => heightGoal(WALL_CROSSING) },
      ...[0, 1, 2].map(i => ({
        title: ['First photo', 'Second photo', 'Third photo'][i], photo: i, face: Math.PI / 2,
        enter() {
          if (i !== 0) return;
          setCourse([7, 14, 21].map((y, j) => ({ ...WALL_ZONE, y, label: String(j + 1), photo: true })));
          // Use the lens for the three shots. Preserve a view the pilot
          // selected themselves, and return to Chase for the trip home.
          if (VIEW.mode === 'chase') { L.st.lens = true; setView('fpv'); }
        },
        text: () => i ? `Climb straight up to the zone at ${Math.round(U.d(7 * (i + 1)))} ${U.ud()}. Keep facing the wall for photo ${i + 1}.` : `Turn right to face the wall, then descend to ${Math.round(U.d(7))} ${U.ud()}. ${touchSticksOn() ? 'Tap the shutter' : 'Press <kbd>P</kbd>'} to take the photo.`,
        tip: () => i ? 'Keep the drone over the same spot. Let it settle at the new height before taking the photo.' : 'Keep the camera level and the wall straight ahead. Let the drone stop moving before taking the shot.',
        hl: ['rcShutter'], say: wallCue, check: () => COURSE.next > i, prog: () => `Photo ${i + 1}/3 · ${inZone(i) ? 'In position' : heightGoal(7 * (i + 1))}`
      })),
      { ...LAND_PAD(2), enter() { if (L.st.lens && VIEW.mode === 'fpv') setView('chase'); } }
    ]
  }
);

/* ---------- Interactive First-Flight Visual Coach & Contextual Nudges ---------- */
const COACH = { active: false, step: 0, hoverT: 0, cue: '' };
const NUDGE = { key: '', dismissed: '', t: 0 };
function showNudge(key, html, actLabel, actFn) {
  if (NUDGE.dismissed === key && NUDGE.t > 0) return;
  NUDGE.key = key; NUDGE.t = 8;
  $('#nudgeMsg').innerHTML = html;
  const b = $('#nudgeAct');
  if (actLabel && actFn) { b.textContent = actLabel; b.hidden = false; b.onclick = () => { initAudio(); actFn(); hideNudge(); }; }
  else { b.hidden = true; b.onclick = null; }
  $('#nudge').hidden = false;
}
function hideNudge(dismiss) {
  if (dismiss && NUDGE.key) NUDGE.dismissed = NUDGE.key;
  NUDGE.key = '';
  $('#nudge').hidden = true;
}
$('#nudgeClose').addEventListener('click', () => hideNudge(true));

function updateNudge(dt) {
  if (NUDGE.t > 0) {
    NUDGE.t -= dt;
    if (NUDGE.t <= 0 && NUDGE.key) { hideNudge(); NUDGE.dismissed = ''; }
  }
  if (APP.paused || !APP.started || D.crashed) { if (!$('#nudge').hidden) hideNudge(); return; }
  if (D.motors && !D.airborne && D.needCenter) {
    showNudge('needCenter', touchSticksOn() ? `Release both sticks, then use ${kb('thr', 1)} to climb.` : `Release all keys, then hold ${kb('thr', 1)} to climb.`);
    return;
  }
  if (NUDGE.key === 'needCenter') hideNudge();
  const needsLift = L.cur && needsRelaunch(L.cur.steps[L.step]) && !S.hints;
  if ((!L.cur || needsLift) && !COACH.active && !D.motors && !D.locked && !D.auto) {
    const trying = Math.hypot(STK.lx, STK.ly, STK.rx, STK.ry) > 0.22;
    if ((needsLift || trying) && NUDGE.key !== 'motorsOff') {
      showNudge('motorsOff',
        touchSticksOn() ? '<b>The motors are off.</b> Hold the <b>Take off</b> button for one second.'
          : `<b>The motors are off.</b> Hold <kbd>T</kbd> for one second to take off.`,
        'Take off', () => startAuto('takeoff'));
    }
  } else if (NUDGE.key === 'motorsOff') {
    hideNudge();
  }
}

function startCoach() {
  exitLesson(); exitRace();
  hideNudge(); goPlace('valley');
  resetDrone({ mode: 'C' });
  setCourse([]);
  setView('chase', true);
  COACH.active = true; COACH.step = 0; COACH.hoverT = 0;
  APP.rcOverride = false;
  APP.started = true; applyLayout(); closeMenu(); updateCamRail();
  $('#toasts').replaceChildren(); $('#coach').hidden = false;
  renderCoach();
}
function exitCoach() {
  if (!COACH.active) return;
  COACH.active = false;
  APP.rcOverride = null;
  $('#coach').hidden = true;
  applyLayout();
  $('#btnTakeoff').classList.remove('coach-pulse');
  $('#btnRth').classList.remove('coach-pulse');
  if (!L.cur) { setCourse([]); rcHl = []; rcGhost = []; }
}
function renderCoach() {
  if (!COACH.active) return;
  COACH.cue = '';
  const st = COACH.step;
  put($('#coachStepLbl'), `First flight · ${st + 1} of 4`);
  $$('#coachDots i').forEach((d, i) => d.className = i < st ? i === st - 1 ? 'done fresh' : 'done' : i === st ? 'cur' : '');
  updateCoachCue();
}
function updateCoachCue() {
  const st = COACH.step, auto = D.auto?.type, ring = $('#coachRing');
  const pad = GP.connected, touch = touchSticksOn();
  const action = (key, button, gp) => pad ? `<b>${gp}</b>` : touch ? `the <b>${button}</b> button` : `<kbd>${key}</kbd>`;
  const stick = (fn, dir) => {
    if (!touch && !pad) return kb(fn, dir);
    const h = hint(fn, dir), name = h.s === 'L' ? 'left' : 'right';
    return `the <b>${name} stick ${h.y ? dir > 0 ? 'up' : 'down' : dir > 0 ? 'right' : 'left'}</b>`;
  };
  function tell(cue, title, copy, move = null) {
    if (COACH.cue === cue) return;
    COACH.cue = cue;
    rcHl = []; rcGhost = move ? [move] : [];
    const takeoff = cue === 'takeoff' || cue === 'retry';
    $('#btnTakeoff').classList.toggle('coach-pulse', takeoff);
    $('#btnRth').classList.toggle('coach-pulse', cue === 'return');
    if (cue === 'return') rcHl = ['rcRth'];
    ring.hidden = cue !== 'hover';
    put($('#coachTitle'), title); $('#coachDesc').innerHTML = copy;
  }
  if (auto === 'takeoff') return tell('rising','Taking off','Let the drone rise on its own.');
  if (auto === 'land' || auto === 'force' || auto === 'rth') {
    const landing = auto !== 'rth' || D.auto.phase === 'land';
    return tell(landing ? 'landing' : 'returning', landing ? 'Landing' : 'Flying home', 'Let the drone land and stop its motors.');
  }
  if (st === 3) {
    if (D.airborne) return tell('return','Bring it home', `Hold ${action('H', S.hudMode === 'pro' ? 'RTH' : 'Return', 'B')} for one second.`);
    if (D.motors) return tell('stop','Stop the motors', `Hold ${stick('thr',-1)} until the propellers stop.`, hint('thr',-1));
    return;
  }
  if (!D.airborne) return tell(st ? 'retry' : 'takeoff', st ? 'Take off again' : 'Lift off', `Hold ${action('T', 'Take off', 'Start')} for one second.`);
  if (st === 0 || st === 1) {
    tell('hover', 'Hover in place', pad || touch ? 'Release both sticks for 2.5 seconds.' : 'Release the keys for 2.5 seconds.');
    ring.style.setProperty('--p', (COACH.hoverT / 2.5).toFixed(3));
    put($('#coachRingTxt'), `${Math.max(0, 2.5 - COACH.hoverT).toFixed(1)} s`);
    return;
  }
  // Give a single instruction. Predict where the climb will stop, allowing
  // a little reaction time, then guide a turn even if the gate is behind us.
  const target = COURSE.items[COURSE.next]?.def;
  if (!target) return;
  const M = MODES[D.mode], vy = D.vel.y;
  const drift = vy * Math.abs(vy) / (2 * (vy > 0 ? M.top : M.aup)) + vy * .32;
  const dy = target.y - D.pos.y, miss = dy - drift;
  const aiming = COACH.cue === 'up' || COACH.cue === 'down';
  const targetHeight = Math.round(U.d(target.y - D.home.y)) + ' ' + U.ud();
  const up = dy > 0, direction = up ? 1 : -1;
  if (Math.abs(dy) > (aiming ? .36 : 1.05) && miss * direction > .28 && (aiming || miss * direction > .85)) {
    return tell(up ? 'up' : 'down', up ? 'Climb to ' + targetHeight : 'Descend to ' + targetHeight,
      `${pad || touch ? 'Push' : 'Hold'} ${stick('thr', direction)}.`, hint('thr', direction));
  }
  if (Math.abs(vy) > .36 || Math.abs(INP.thr) > .14) return tell('coast', 'Level off', 'Release the controls to hold this height.');
  const dx = target.x - D.pos.x, dz = target.z - D.pos.z;
  const turn = wrapPi(Math.atan2(dx, -dz) - D.yaw), distance = Math.hypot(dx, dz);
  const tolerance = clamp(Math.atan2(1.95, distance), 3 * DEG, 22 * DEG);
  // Allow time to release a turn and settle before asking for forward motion.
  // Near the gate the centre can swing sideways even on a good approach.
  const spinning = Math.abs(D.yawRate);
  const approaching = turn * D.yawRate > 0 && Math.abs(turn) < spinning * .45 + tolerance * .52;
  if ((COACH.cue === 'align' && (spinning > .025 || Math.abs(INP.yaw) > .08)) || (spinning > .04 && approaching)) {
    return tell('align', 'Stop turning', 'Release the controls to face the ring.');
  }
  if (Math.abs(turn) > tolerance && distance > 1.6 && !(distance < 4 && Math.abs(turn) < 1.25 && Math.abs(Math.sin(turn)) * distance < 2)) {
    const d = Math.sign(turn);
    return tell(d > 0 ? 'right' : 'left', 'Turn ' + (d > 0 ? 'right' : 'left') + ' to face the ring', `${pad || touch ? 'Push' : 'Hold'} ${stick('yaw', d)}.`, hint('yaw',d));
  }
  return tell('forward', 'Fly through the ring', `${pad || touch ? 'Push' : 'Hold'} ${stick('pit',1)}.`, hint('pit',1));
}
function completeCoach() {
  exitCoach(); S.coachDone = true; saveS();
  sfx.done(); say('First flight complete');
  APP.paused = true;
  showModal({
    eyebrow: 'First flight complete', title: 'Your first landing',
    body: `<p>You hovered, flew through the ring and landed. In lesson 1, you can try the remote controls with the motors locked.</p>${notKept()}`,
    buttons: [
      { label: 'Start lesson 1', cls: 'primary', fn: () => startLesson('remote') },
      { label: 'Start free flight', fn: () => { resetDrone(); APP.paused = false; toast('Free flight', 'ok'); } },
      { label: 'Menu', fn: trainingMenu }
    ]
  });
}
function updateCoach(dt) {
  if (!COACH.active || D.crashed) return;
  if (COACH.step === 0 && D.airborne && !D.auto && D.agl > .7) {
    COACH.step = 1; COACH.hoverT = 0; sfx.ding(); renderCoach();
  } else if (COACH.step === 1) {
    const handsOff = Math.hypot(STK.lx, STK.ly, STK.rx, STK.ry) < .16;
    if (D.airborne && !D.auto && handsOff && D.vel.length() < 1.4) COACH.hoverT += dt;
    if (COACH.hoverT >= 2.5) {
      COACH.step = 2; sfx.ding();
      const fx = Math.sin(D.yaw), fz = -Math.cos(D.yaw);
      setCourse([{ type: 'ring', through: true, x: D.pos.x + fx * 12, y: clamp(D.pos.y + 1.8, 3, 6), z: D.pos.z + fz * 12, yaw: D.yaw, r: 2.8 }]);
      renderCoach();
    }
  } else if (COACH.step === 2 && COURSE.next >= 1) {
    setCourse([]); COACH.step = 3; sfx.ding(); renderCoach();
  } else if (COACH.step === 3 && !D.airborne && !D.motors && !D.auto) {
    completeCoach(); return;
  }
  updateCoachCue();
}
$('#coachRestart').addEventListener('click', startCoach);
$('#coachExit').addEventListener('click', () => { exitCoach(); toast('Free flight'); });

/* ---------- live stick coach: works out the next useful stick movement and shows it ---------- */
const SAY = { thr: ['Descend', 'Climb'], yaw: ['Turn left', 'Turn right'], pit: ['Fly backwards', 'Fly forwards'], rol: ['Slide left', 'Slide right'] };
// A cue lasts through a manoeuvre. In particular, a small change in bearing
// near the forward threshold must not toggle the thumb between turn and go.
function steerHint(x, y, z, nose, slackH, slackV) {
  const st = L.st, m = MODES[D.mode], dx = x - D.pos.x, dz = z - D.pos.z;
  const speed = hs(), distance = Math.hypot(dx, dz);
  if (y != null) {
    const vy = D.vel.y, brake = vy > 0 ? m.top : m.aup;
    const stop = D.pos.y + vy * (.23 + Math.abs(vy) / (2 * brake));
    const delta = y - stop;
    if (Math.abs(delta) > slackV) {
      if (vy * delta < 0 && Math.abs(vy) > .8 && Math.abs(y - D.pos.y) <= slackV + 1) return [];
      return [hint('thr', Math.sign(delta))];
    }
    if (Math.abs(vy) > 1.2 && Math.abs(y - D.pos.y) > slackV) return [];
  }
  // In GPS mode estimate the full stopping distance, including lean recovery
  // and the pilot's reaction. In ATTI the pilot has to counter the drift.
  const look = D.gps ? .39 + speed / (2 * m.brk) : 1.5;
  const ex = dx - D.vel.x * look, ez = dz - D.vel.z * look;
  if (Math.hypot(ex, ez) < slackH) return [];
  if (D.gps && speed > 1 && ex * D.vel.x + ez * D.vel.z < -speed * .15) return [];
  if (nose && distance > 3) {
    const turn = turnTo(x, z);
    // On a keyboard a single deliberate push can turn through 15°.
    // Settle inside the wider forward cone once the nose is close.
    const turning = Math.abs(turn) > (st.turning ? 10 : 19) * DEG;
    st.turning = turning;
    if (turning) return [hint('yaw', Math.sign(turn))];
    if (Math.abs(D.yawRate) > 20 * DEG || distance < speed * look + slackH) return [];
    return [hint('pit', 1)];
  }
  const f = ex * Math.sin(D.yaw) - ez * Math.cos(D.yaw), r = ex * Math.cos(D.yaw) + ez * Math.sin(D.yaw);
  if (!D.gps) return [Math.abs(f) >= Math.abs(r) ? hint('pit', Math.sign(f)) : hint('rol', Math.sign(r))];
  // Finish a leg before switching axes, especially on diagonal approaches.
  if (!st.axis || Math.abs(st.axis === 'pit' ? f : r) < slackH * .85) st.axis = Math.abs(f) >= Math.abs(r) ? 'pit' : 'rol';
  const delta = st.axis === 'pit' ? f : r;
  const along = st.axis === 'pit' ? D.vel.x * Math.sin(D.yaw) - D.vel.z * Math.cos(D.yaw) : D.vel.x * Math.cos(D.yaw) + D.vel.z * Math.sin(D.yaw);
  if (delta * along < 0 && Math.abs(along) > .9) return [];
  return [hint(st.axis, Math.sign(delta))];
}
// A full sideways input in Normal can outrun a turn of this radius.
// Lead the turn slightly and coast between pushes instead of alternating
// forward and yaw commands while the aircraft runs wide.
function belowOrbit() { return relH() + Math.min(0, D.vel.y) * .5 < ORBIT_FLOOR; }
function orbitHint() {
  if (!D.airborne) return [];
  if (belowOrbit()) return [hint('thr', 1)];
  const st = L.st, dx = D.pos.x - TOWER.x, dz = D.pos.z - TOWER.z;
  const radius = Math.max(.1, Math.hypot(dx, dz)), speed = hs();
  const radial = (dx * D.vel.x + dz * D.vel.z) / radius;
  const predicted = radius + radial * .8;
  const direction = st.oa > .3 ? -1 : 1;
  const bearing = Math.atan2(-dx, dz);
  if (predicted > 24 || predicted < 12) st.adjustRadius = true;
  if (predicted > 16 && predicted < 21) st.adjustRadius = false;
  if (st.adjustRadius) {
    const turn = turnError(bearing);
    if (Math.abs(turn) > 10 * DEG) return [hint('yaw', Math.sign(turn))];
    return [hint('pit', predicted > 21 ? 1 : -1)];
  }
  const lead = clamp(.48 * speed / radius + .04 * (predicted - 18), -.16, .29);
  const turn = turnError(bearing - direction * lead);
  st.orbitTurn = Math.abs(turn) > (st.orbitTurn ? 2 : 12) * DEG;
  if (speed > 7.4) st.coast = true;
  if (speed < 3.8) st.coast = false;
  const moves = [];
  if (!st.coast && Math.abs(turn) < 26 * DEG) moves.push(hint('rol', direction));
  if (st.orbitTurn) moves.push(hint('yaw', Math.sign(turn)));
  return moves;
}
// ATTI has no horizontal braking. Guide the pilot to cancel velocity
// before lowering the throttle, and keep giving corrections during descent.
function driftLanding() {
  const x = D.pos.x, z = D.pos.z, vx = D.vel.x, vz = D.vel.z;
  const radius = padDist(), speed = hs();
  // Aim a little upwind to leave room to drift as the drone settles.
  const ex = -x - .5 - vx * 1.5 - D.acc.x * .17;
  const ez = -z - .2 - vz * 1.5 - D.acc.z * .17;
  const f = ex * Math.sin(D.yaw) - ez * Math.cos(D.yaw), r = ex * Math.cos(D.yaw) + ez * Math.sin(D.yaw);
  const correction = Math.abs(f) >= Math.abs(r) ? hint('pit', Math.sign(f)) : hint('rol', Math.sign(r));
  if (radius < 1.3 && speed < 1.2) L.st.descending = true;
  if (radius > 1.65 || speed > 1.75) L.st.descending = false;
  const adjust = Math.hypot(ex, ez) > .95;
  if (L.st.descending) {
    const down = hint('thr', -1);
    if (adjust && correction.s !== down.s) return [down, correction];
    if (!adjust) return [down];
  }
  return adjust ? [correction] : [];
}
function autoHint(s) {
  if (!D.airborne || D.auto || s.returnHome) return [];
  const it = COURSE.items[COURSE.next], info = COURSE_INFO[L.cur.id], nose = info.nose;
  if (s.down) return [hint('thr', -1)];
  if (!s.land && s.face == null && info.heading != null) {
    const turn = turnError(info.heading);
    if (Math.abs(turn) > 19 * DEG) return [hint('yaw', Math.sign(turn))];
    if (Math.abs(D.yawRate) > 20 * DEG) return [];
  }
  if (s.alt) return steerHint(D.pos.x, D.home.y + s.alt, D.pos.z, false, 99, .42);
  if (s.land) {
    const far = padDist();
    if (!D.gps) return driftLanding();
    // Near the pad, cue one small movement and wait for the brakes.
    // Leaving a direction lit invites a second push across the centre.
    if (far < 4 && hs() > 1.15) L.st.padBraking = true;
    if (hs() < .35 || far > 5) L.st.padBraking = false;
    if (L.st.padBraking) return [];
    // Leave a little room for the final drift before suggesting descent.
    if (far <= PAD_GOAL_CM / 100 - .07 && hs() < .8) return [hint('thr', -1)];
    const clear = far > 8 && info.clear > relH() + 1 ? info.clear : far > 6 && relH() < 2 ? 3 : null;
    return steerHint(0, clear && D.home.y + clear, 0, nose && far > 5, .4, .8);
  }
  if (!it) return [];
  const t = it.def;
  if (s.face != null) {
    const at = Math.hypot(t.x - D.pos.x, t.z - D.pos.z) < t.r * .78;
    const turn = turnError(typeof s.face === 'function' ? s.face() : s.face);
    if (at && Math.abs(turn) > 11 * DEG) return [hint('yaw', Math.sign(turn))];
  }
  if (t.type === 'pad') {
    const far = padDist(t.x, t.z), g = groundAt(t.x, t.z);
    if (far <= .7 && hs() < .8) return [hint('thr', -1)];
    return steerHint(t.x, far > 1.2 && D.pos.y < g + 3 ? g + 5 : null, t.z, false, .4, .8);
  }
  if (t.type === 'car') {
    // Predict where the car will be as we slow down. Aim for a following
    // position, not its roof, and allow the pilot to coast at a good gap.
    const c = L.st.car, lead = c.brake ? 0 : c.v * Math.min(1.3, hs() / 9);
    return steerHint(t.x, t.y, t.z - lead, false, 4, 2);
  }
  return steerHint(t.x, t.y, t.z, nose, t.type === 'ring' ? .7 : t.r * .5, t.type === 'ring' ? .8 : t.hy * .55);
}
const coachSticks = [...document.querySelectorAll('#lSticks svg')].map(e => ({ e, s: e.dataset.s, k: e.querySelector('.k'), t: e.querySelector('.t'), key: '' }));
let currentControl = null;
function highlightControl(id) {
  const next = id ? document.getElementById(id) : null;
  if (next === currentControl) return;
  currentControl?.classList.remove('lesson-target');
  next?.classList.add('lesson-target');
  currentControl = next;
}
function needsRelaunch(step) {
  return !!D.landedAt && !D.airborne && !D.locked && !D.auto && !step.lift && !(L.cur.id === 'hover' && (L.step < 2 || L.step >= 4));
}
function updateStickCoach() {
  const box = $('#lSticks'), step = L.cur.steps[L.step];
  const relaunch = needsRelaunch(step);
  const button = relaunch ? ['Lift off', 'Hold <kbd>T</kbd> for one second', 'btnTakeoff'] :
    rcGhost.length || !D.airborne || D.auto ? null : step.say?.();
  highlightControl(!S.hints ? null : D.auto ? (step.cancelReturn ? 'btnPause' : null) :
    button?.[2] || (step.lift && !D.airborne ? 'btnTakeoff' : step.returnHome ? 'btnRth' : step.control));
  // Avoid asking for a hover while a mode, lens or shutter action is due.
  const show = S.hints && !D.auto && !(L.cur.id === 'hover' && L.step === 0) &&
    !!(rcGhost.length || button || (D.airborne && !step.hl && !step.say));
  if (box.hidden === show) box.hidden = !show;
  if (!show) {
    if (updateStickCoach.html) { updateStickCoach.html = ''; $('#lSay').replaceChildren(); }
    return;
  }
  for (const c of coachSticks) {
    const a = c.s.toLowerCase(), x = STK[a + 'x'], y = STK[a + 'y'], w = rcGhost.find(h => h.s === c.s), wx = w?.x || 0, wy = w?.y || 0, key = w ? wx + ',' + wy : '';
    c.k.setAttribute('transform', `translate(${(x * 21).toFixed(1)} ${(-y * 21).toFixed(1)})`);
    if (key !== c.key) { c.key = key; c.e.classList.toggle('want', !!w); c.e.style.setProperty('--dx', wx * 21 + 'px'); c.e.style.setProperty('--dy', -wy * 21 + 'px'); c.t.setAttribute('d', `M${wx * 21 - 10} ${-wy * 21}a10 10 0 1 0 20 0a10 10 0 1 0-20 0`); }
    c.e.classList.toggle('hit', !!w && x * wx + y * wy > .5 * Math.hypot(wx, wy) ** 2);
  }
  let say;
  const touch = touchSticksOn();
  const one = h => {
    const ax = h.s.toLowerCase() + (h.x ? 'x' : 'y'), dir = h.x || h.y;
    const fn = Object.keys(MAPS[S.stickMode]).find(k => MAPS[S.stickMode][k] === ax);
    const stick = h.s === 'L' ? 'Left' : 'Right', key = kb(fn, dir);
    const arrow = (h.x ? '→←' : '↑↓')[dir > 0 ? 0 : 1];
    let verb = SAY[fn][dir > 0 ? 1 : 0];
    if (step.land && D.gps && padDist() < 4) {
      if (fn === 'rol') verb = dir > 0 ? 'Nudge right' : 'Nudge left';
      if (fn === 'pit') verb = dir > 0 ? 'Nudge forward' : 'Nudge back';
    }
    if (L.cur.id === 'nosein' && VIEW.mode === 'pilot' && Math.cos(D.yaw) < -.85) {
      if (fn === 'rol') verb = dir > 0 ? 'To your left' : 'To your right';
      if (fn === 'pit') verb = dir > 0 ? 'Come closer' : 'Move away';
    }
    return [verb, touch ? `${stick} stick <kbd>${arrow}</kbd>` : `${key} ${stick} stick`, key];
  };
  if (button) say = [button[0], lessonCopy(button[1])];
  else if (rcGhost.length > 1) {
    const [a, b] = rcGhost.map(one);
    say = [`${a[0]}, ${b[0].toLowerCase()}`, `${a[2]} + ${b[2]}`];
  } else if (rcGhost.length) say = one(rcGhost[0]);
  else if (!D.gps) say = ['Watch the drift', 'Steer against the drift'];
  else if (L.cur.id === 'follow' && L.step === 2 && L.st.good) say = ['Ease off', 'Watch the gap'];
  else if (Math.abs(D.yawRate) > 12 * DEG) say = ['Stop turning', touch ? 'Release the stick' : 'Release the key'];
  else if (L.bar > 0) say = ['Hold steady', touch ? 'Release both sticks' : 'Release the keys'];
  else say = [touch ? 'Release the sticks' : 'Release the keys', hs() > 1 ? 'Slow to a hover' : 'Let the drone settle'];
  box.classList.toggle('no-sticks', !!button || !rcGhost.length);
  box.classList.toggle('combo', rcGhost.length > 1);
  const html = `<span>${say[0]}</span> <small>${say[1]}</small>`; if (updateStickCoach.html !== html) $('#lSay').innerHTML = updateStickCoach.html = html;
}

/* ---------- lesson runtime ---------- */
// Keep a lesson link on the current exercise when Next is used, without
// adding a history entry per step or replaying a finished lesson on reload.
function reflectLessonLink(lesson) {
  const url = new URL(location.href), fragment = new URLSearchParams(url.hash.slice(1));
  if (!fragment.has('lesson') && !url.searchParams.has('lesson')) return;
  url.searchParams.delete('lesson');
  if (lesson) fragment.set('lesson', String(LESSONS.indexOf(lesson) + 1));
  else fragment.delete('lesson');
  url.hash = fragment.toString();
  try { history.replaceState(history.state, '', url); } catch { /* Some offline viewers disallow changes to file URLs. */ }
}
function trainingMenu() {
  reflectLessonLink(null);
  APP.started = false;
  goPlace('valley'); resetDrone(); setView('chase', true);
  toggleMenu(true);
  ($('#btnStart').hidden ? $('#btnFree') : $('#btnStart')).focus({ preventScroll: true });
}
function startLesson(id) {
  const les = LESSONS.find(l => l.id === id); if (!les) return;
  exitCoach(); exitRace(); hideNudge();
  L.crashes = L.last === id && L.retry ? L.crashes : 0; L.retry = false; L.last = id;
  L.cur = les; L.step = 0; L.t = 0; L.st = {}; L.warn = ''; L.hints = 0;
  goPlace(les.place || 'valley'); setCourse([]); les.setup(); setView(les.view || 'chase', true);
  APP.started = true; applyLayout(); closeMenu(); updateCamRail(); enterStep();
  reflectLessonLink(les);
  $('#lesson').hidden = false; $('#lTitle').textContent = les.title;
  $('#toasts').replaceChildren(); $('#modeCard').hidden = true;
}
function restartLesson() { if (L.cur) startLesson(L.cur.id); }
function exitLesson() { highlightControl(null); $('#app').classList.remove('remote-lesson'); if (L.cur?.locked) { D.locked = false; APP.rcOverride = null; } if (L.cur?.gps === false) { D.gps = true; D.hold = null; } L.cur = null; $('#lesson').hidden = true; $('#lCscWrap').hidden = true; $('#lHintWrap').hidden = true; setCourse([]); rcHl = []; rcGhost = []; applyLayout(); }
function enterStep() { const s = L.cur.steps[L.step]; L.st.stepT = 0; L.st.turning = false; L.st.axis = null; L.st.hintShown = L.st.open = false; s.enter?.(); renderLesson(); setBrief(false); }
function setBrief(compact) {
  $('#lesson').classList.toggle('brief', compact);
  $('#lesson').scrollTop = 0;
  $('#lExpand').setAttribute('aria-expanded', !compact);
  $('#lExpand').setAttribute('aria-label', compact ? 'Show instructions' : 'Collapse instructions');
}
// Fit once per step or resize. A deliberate expansion stays open while
// the learner reads, even if it needs to scroll on a very short phone.
function fitLesson() {
  const card = $('#lesson');
  if (!L.cur || !COMPACT.matches || L.st.open || card.hidden || card.classList.contains('brief')) return;
  if (card.scrollHeight > card.clientHeight + 2) setBrief(true);
}
if (typeof ResizeObserver !== 'undefined') {
  const fit = new ResizeObserver(fitLesson);
  for (const item of $$('#lesson, #lesson > *')) fit.observe(item);
}
function toggleBrief() { L.st.open = $('#lesson').classList.contains('brief'); setBrief(!L.st.open); }
$('#lExpand').addEventListener('click', toggleBrief);
$('#lesson').addEventListener('click', e => {
  if (L.cur && !e.target.closest('button') && $('#lesson').classList.contains('brief')) toggleBrief();
});
function nextStick(s) {
  if (D.auto || needsRelaunch(s) || (D.needCenter && !D.airborne)) return [];
  return s.hint ? s.hint() : autoHint(s);
}
// Report what is happening after a held button fires. Keeping the original
// command on screen makes it look as if the pilot needs to hold it again.
function showLessonMessage(s) {
  const returning = D.auto?.type === 'rth' && s.returnHome;
  const state = returning ? (D.auto.phase === 'land' ? 'landing' : 'returning') :
    D.auto?.type === 'takeoff' ? 'rising' : needsRelaunch(s) ? 'retry' : 'manual';
  if (state === L.st.message) return;
  L.st.message = state;
  // Keep the button rail in sync with the cue when an automatic
  // manoeuvre ends, including a landing away from the target.
  hud.t = 0;
  let title = s.title;
  if (touchSticksOn()) {
    if (s === TAKEOFF) title = 'Hold “Take off” for 1 second';
    if (s.cancelReturn) title = 'Cancel the return';
    if (s.control === 'btnView') title = 'Choose Drone camera in Views';
    if (s.control === 'modeBadge') title = L.cur.id === 'remote' ? 'Select Normal at the top' : 'Select Cine at the top';
    if (s.control === 'btnPause') title = 'Tap Hover to brake';
    if (s.control === 'tiltSlider') title = 'Tilt below −45°';
    if (s.control === 'tiltCenter') title = 'Tap Level';
  }
  let text = s === TAKEOFF && touchSticksOn()
    ? 'Release when the circle fills. Wait for the drone to hover.'
    : lessonCopy(s.text());
  if (state === 'rising') {
    title = 'Taking off';
    text = D.gps ? 'Release the control and wait for the drone to hover.' : 'Release the control. Be ready to correct for drift.';
  } else if (state === 'returning') {
    title = 'Returning home';
    text = L.cur.id === 'rth' && L.step === 2 ? 'Wait for the drone to start flying home before cancelling.' : 'Release the control. The drone will fly back and land on its own.';
  } else if (state === 'landing') {
    title = 'Landing at home';
    text = 'Leave the controls centred until the drone lands.';
  } else if (state === 'retry') {
    title = 'Continue from here';
    text = S.hints ? 'Take off again to resume this step.' : lessonCopy('Hold <kbd>T</kbd> for one second to resume this step.');
  }
  $('#lStep').innerHTML = `<div class="stt">${title}</div><p>${text}</p>`;
  $('#lHintWrap').hidden = state !== 'manual' || (!L.st.hintShown && L.st.stepT <= 8);
}
function renderLesson() {
  updateCamRail(); hud.t = 0;
  const n = L.cur.steps.length, s = L.cur.steps[L.step];
  $('#lesson').classList.toggle('score-only', !!L.cur.prog && !s.prog);
  $('#lDots').innerHTML = L.cur.steps.map((_, i) => `<i class="${i < L.step ? 'done' : i === L.step ? 'cur' : ''}${i === L.step - 1 ? ' fresh' : ''}"></i>`).join('');
  $('#lNum').textContent = `Lesson ${LESSONS.indexOf(L.cur) + 1} · Step ${L.step + 1}/${n}`;
  const stepBox = $('#lStep'); if (L.drawn !== s) { L.drawn = s; stepBox.style.animation = 'none'; void stepBox.offsetWidth; stepBox.style.animation = ''; }
  L.st.message = null;
  showLessonMessage(s);
  rcHl = typeof s.hl === 'function' ? s.hl() : s.hl || []; rcGhost = nextStick(s);
  // Refresh an open hint after changing units, sticks or instruments.
  $('#lHintText').hidden = !L.st.hintShown;
  $('#btnHint').hidden = L.st.hintShown;
  if (L.st.hintShown) $('#lHintText').innerHTML = lessonHint(s);
  $('#btnHint').textContent = COURSE_INFO[L.cur.id].free && !L.hints ? 'Show hint (costs one star)' : 'Show hint';
  const showCsc = L.cur.id === 'hover' && L.step <= 1 && !D.motors;
  $('#lCscWrap').hidden = !showCsc;
  $('#btnCscAssist').textContent = 'Start motors';
  $('#lesson').scrollTop = 0;
  $('#lCscBar').style.width = '0%';
}
function lessonHint(s) {
  return s.tip ? lessonCopy(s.tip()) : 'Make small adjustments and watch how the drone responds.';
}
$('#btnCscAssist').addEventListener('click', () => APP.startCSCAssist());
$('#btnHint').addEventListener('click', () => {
  if (!L.cur) return;
  const s = L.cur.steps[L.step];
  L.st.hintShown = L.st.open = true; setBrief(false); L.hints++;
  $('#btnHint').hidden = true;
  $('#lHintText').innerHTML = lessonHint(s);
  $('#lHintText').hidden = false;
  // The extra line can fall below the fold on short landscape displays.
  const card = $('#lesson');
  card.scrollTop = card.scrollHeight;
  if (!rcHl.length) rcHl = ['wellL', 'wellR'];
});
function updateLesson(dt) {
  if (!L.cur || D.crashed) return;
  L.dt = dt; L.t += dt; L.st.stepT += dt; L.warn = ''; L.bar = null;
  L.cur.always?.(dt); if (WORLD.city && CITY.over > .35) L.st.over = (L.st.over || 0) + dt;
  const s = L.cur.steps[L.step];
  // Cancelling before cruise should offer Return again. If the learner
  // missed the cancellation and landed, give them a fresh run out to F.
  if (L.cur.id === 'rth' && !D.auto && (L.step === 3 || (L.step === 4 && !L.st.paused))) {
    if (!D.airborne || padDist() < 5) {
      L.step = D.airborne ? 1 : 0;
      setCourse([{ ...COURSE.items[0].def }]);
      toast('Fly back to F and try cancelling again');
    } else {
      L.step = 2;
      toast('Restart the return and wait until the drone flies towards home.');
    }
    enterStep(); return;
  }
  // If a learner shuts the motors off before lifting, offer the same
  // motor-start button again rather than leaving a dead throttle prompt.
  if (L.cur.id === 'hover' && L.step === 1 && !D.motors) { L.step = 0; enterStep(); return; }
  const showCsc = (L.cur.id === 'hover' && L.step <= 1 && !D.motors) || D.cscProg > 0.01;
  $('#lCscWrap').hidden = !showCsc;
  if (showCsc) $('#lCscBar').style.width = `${Math.round(clamp(D.cscProg, 0, 1) * 100)}%`;
  showLessonMessage(s);
  if (L.st.message === 'manual' && L.st.stepT > 8 && !L.st.hintShown && $('#lHintWrap').hidden) {
    $('#lHintWrap').hidden = false;
  }
  if (s.check()) {
    L.step++; L.bar = null; L.warn = ''; sfx.ding();
    if (L.step >= L.cur.steps.length) { completeLesson(); return; }
    enterStep(); const card = $('#lesson'); card.classList.remove('pass'); void card.offsetWidth; card.classList.add('pass');
  } else rcGhost = nextStick(s);
  const bar = $('#lBar'), showBar = L.bar != null && L.bar > 0; bar.hidden = !showBar; if (showBar) bar.firstElementChild.style.transform = `scaleX(${L.bar.toFixed(3)})`;
  if (COMPACT.matches && D.airborne && L.st.stepT > 7 && !L.st.open && !$('#lesson').classList.contains('brief')) setBrief(true);
  const p = L.st.message === 'returning' ? `${Math.round(U.d(padDist()))} ${U.ud()} to the H` :
    L.st.message === 'landing' ? `${U.d(Math.max(0, D.agl)).toFixed(1)} ${U.ud()} above the ground` :
    L.cur.steps[L.step].prog?.() || L.cur.prog?.() || '';
  put($('#lProg'), p); put($('#lWarn'), L.warn || '');
}
function completeLesson() {
  const les = L.cur, idx = LESSONS.indexOf(les), t = L.t;
  // Score the same centimetres the result shows. Convert only for display
  // so changing units never changes the star for an identical landing.
  const offsetCm = Math.round(padDist() * 100);
  const info = COURSE_INFO[les.id], quick = t < info.par, over = L.st.over || 0;
  const neat = info.people ? over < 1 : info.free ? !L.hints : offsetCm <= PAD_GOAL_CM;
  const earned = 1 + quick + neat, had = S.best[les.id], isBest = !had || t < had;
  S.done[les.id] = true; S.best[les.id] = Math.min(S.best[les.id] || 1e9, t); (S.stars ||= {})[les.id] = Math.max(S.stars[les.id] || 0, earned); saveS(); sfx.done(); say('Lesson complete');
  const next = LESSONS[idx + 1], goal = (on, name, val) => `<li class="${on ? 'on' : ''}">${icon(on ? 'check' : 'close')}<span>${name}</span><b>${val}</b></li>`;
  const precision = info.people ? goal(neat, 'Stay clear of people', neat ? 'Clear' : `${over.toFixed(0)} s overhead`)
    : info.free ? goal(neat, 'Finish without a hint', neat ? 'Done' : 'Hint used')
    : goal(neat, `Land within ${padReading(PAD_GOAL_CM)} of the H`, padReading(offsetCm));
  const graduated = LESSONS.every(item => S.done[item.id]);
  APP.paused = true; if (earned === 3 || had && isBest) UI.confetti();
  showModal({
    eyebrow: graduated && !next ? `Flight school complete · ${LESSONS.length} of ${LESSONS.length}` : `Lesson ${idx + 1} complete`, title: les.title,
    body: `${UI.stars(earned)}<ul class="goals">${goal(true, 'Finish every step', les.prog ? les.prog().replace(/ of the time/, '') : L.crashes ? `${L.crashes} ${L.crashes === 1 ? 'retry' : 'retries'}` : 'Done')}${goal(quick, `Under ${fmtT(info.par)}`, fmtT(t) + (had && isBest ? ' · Best time' : ''))}${precision}</ul>
      ${next ? `<div class="nextup">${MANEUVERS[next.id]}<div><small>Next lesson ${{ valley: 'at the airfield', lake: 'at the lake', city: 'downtown' }[next.place || 'valley']}</small><b>${next.title}</b></div></div>` : ''}${notKept()}`,
    buttons: [next ? { label: 'Next lesson', cls: 'primary', fn: () => withPlace(next.place || 'valley', () => startLesson(next.id)) } : { label: 'Fly the time trial', cls: 'primary', fn: startRace }, { label: earned < 3 ? 'Try for 3 stars' : 'Repeat lesson', fn: () => startLesson(les.id) }, { label: 'Menu', fn: trainingMenu }]
  });
  if (stillMenu.matches) $('#modal .mv')?.pauseAnimations?.();
  exitLesson();
}
function startFree() { exitLesson(); exitCoach(); exitRace(); hideNudge(); goPlace(S.place); resetDrone(); setView('chase', true); APP.started = true; applyLayout(); closeMenu(); updateCamRail();  }
/* ---------- time trial: race through the valley against your own best flight ---------- */
const GATES = [[0, 4, -20], [15, 6, -46], [6, 11, -76], [-20, 19, -100], [-52, 25, -104], [-84, 24, -76], [-62, 16, -46], [-31, 14, -24], [8, 8, -30], [38, 20, -50], [62, 32, -64], [74, 24, -30], [46, 13, 0], [18, 7, 8], [0, 4, -2]].map(p => new V3(...p));
const MEDALS = [['Gold', 38, '#ffc83d'], ['Silver', 50, '#c5cdd2'], ['Bronze', 75, '#d9935c']];
Object.assign(RACE, { phase: 'idle', t: 0, rec: [], splits: [], acc: 0 });
const ghost = (() => { // a single translucent copy of the aircraft
  drone.updateMatrixWorld(true); const inv = drone.matrixWorld.clone().invert(), parts = [];
  for (const part of DR.far) for (let o = part; o; o = o.parent) if (o === drone) part.traverse(q => { if (q.isMesh) parts.push(q.geometry.clone().applyMatrix4(inv.clone().multiply(q.matrixWorld))); }); // the light version, without the camera
  const m = new THREE.Mesh(mergeGeos(parts), new THREE.MeshBasicMaterial({ color: 0x58d0ff, transparent: true, opacity: .20, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.geometry.deleteAttribute('color'); m.visible = false; m.renderOrder = 3; COURSE.group.add(m); return m;
})();
function startRace() {
  exitLesson(); exitCoach(); hideNudge(); goPlace('valley');
  resetDrone({ x: 0, z: 0, alt: 2.2, mode: 'S' }); setView('chase', true);
  setCourse(GATES.map((p, i) => { const a = GATES[Math.max(0, i - 1)], b = GATES[Math.min(GATES.length - 1, i + 1)]; return { type: 'ring', x: p.x, y: p.y, z: p.z, yaw: Math.atan2(b.x - a.x, -(b.z - a.z)), r: 2.9 }; }));
  Object.assign(RACE, { active: true, phase: 'count', t: -3.2, shown: 4, rec: [], splits: [], acc: 0 });
  $('#raceHud').hidden = false; $('#raceClock').textContent = '0.00'; $('#raceBar').style.transform = 'scaleX(0)';
  $('#raceGap').className = ''; $('#raceGap').innerHTML = `<small>Best</small><b>${S.race?.best ? S.race.best.toFixed(2) : '—'}</b>`; raceGate();
  APP.started = true; applyLayout(); closeMenu(); updateCamRail(); $('#toasts').replaceChildren();
}
function exitRace() { if (!RACE.active) return; RACE.active = false; RACE.phase = 'idle'; ghost.visible = false; $('#raceHud').hidden = true; $('#count').hidden = true; setCourse([]); }
function raceGate() { $('#raceGate').textContent = `${Math.min(COURSE.next + 1, GATES.length)} / ${GATES.length}`; $('#raceBar').style.transform = `scaleX(${COURSE.next / GATES.length})`; }
function updateRace(dt) {
  if (!RACE.active || D.crashed) return;
  RACE.t += dt;
  if (RACE.phase === 'count') {
    const n = Math.ceil(-RACE.t);
    if (n !== RACE.shown && n <= 3) { RACE.shown = n; const c = $('#count'); c.hidden = false; c.innerHTML = n > 0 ? `<b>${n}</b>` : '<b class="go">Go</b>'; tone(n > 0 ? 523 : 1046, n > 0 ? .16 : .5, .13, 'triangle'); }
    if (RACE.t >= 0) { RACE.phase = 'run'; RACE.t = 0; UI.pulse('go'); setTimeout(() => { if (RACE.phase !== 'count') $('#count').hidden = true; }, 900); }
    return;
  }
  if (RACE.phase !== 'run') return;
  $('#raceClock').textContent = RACE.t.toFixed(2);
  if ((RACE.acc -= dt) <= 0) { RACE.acc += .1; RACE.rec.push(+D.pos.x.toFixed(2), +D.pos.y.toFixed(2), +D.pos.z.toFixed(2), +D.yaw.toFixed(3)); }
  const G = S.race?.ghost, k = RACE.t * 10, i = Math.floor(k) * 4; ghost.visible = !!G && i + 7 < G.length;
  if (ghost.visible) { const u = k % 1; ghost.position.set(lerp(G[i], G[i + 4], u), lerp(G[i + 1], G[i + 5], u), lerp(G[i + 2], G[i + 6], u)); ghost.rotation.set(-.3, -(G[i + 3] + wrapPi(G[i + 7] - G[i + 3]) * u), 0, 'YXZ'); }
  if (COURSE.next > RACE.splits.length) {
    RACE.splits.push(+RACE.t.toFixed(2)); raceGate();
    const old = S.race?.splits?.[RACE.splits.length - 1], gap = $('#raceGap');
    if (old) { const g = RACE.t - old; gap.className = g <= 0 ? 'up' : 'down'; gap.innerHTML = `<small>${g <= 0 ? 'Ahead' : 'Behind'}</small><b>${g <= 0 ? '−' : '+'}${Math.abs(g).toFixed(2)}</b>`; }
    if (COURSE.next >= GATES.length) finishRace();
  }
}
function finishRace() {
  const t = RACE.t, old = S.race?.best, best = !old || t < old, medal = MEDALS.find(m => t <= m[1]), up = MEDALS[Math.max(0, (medal ? MEDALS.indexOf(medal) : 3) - 1)];
  RACE.phase = 'done'; ghost.visible = false; if (best) { S.race = { best: +t.toFixed(2), splits: RACE.splits, ghost: RACE.rec }; saveS(); }
  sfx.done(); if (best) UI.confetti(); APP.paused = true;
  const badge = medal ? `<span class="medal" style="--m:${medal[2]}">${medal[0]} medal</span> ` : '';
  const target = medal?.[0] === 'Gold' ? '' : `Finish in ${up[1]} seconds or less for ${up[0].toLowerCase()}. `;
  const gain = old ? (old - t).toFixed(2) : '';
  const record = +gain > 0 ? `You beat your previous best by ${gain} s.` : old && !best ? `Your best time is ${old.toFixed(2)} s.` : '';
  const replay = S.race?.ghost?.length ? '<p>On your next run, the blue drone replays your best flight.</p>' : '';
  showModal({
    eyebrow: best ? 'New best time' : 'Time trial finished', title: `${t.toFixed(2)} seconds`,
    body: `<p>${badge}${target}${record}</p>${replay}${notKept()}`,
    buttons: [{ label: 'Race again', cls: 'primary', fn: startRace }, { label: 'Free flight', fn: startFree }, { label: 'Menu', fn: () => { exitRace(); toggleMenu(true); } }]
  });
}
$('#raceRestart').onclick = e => { e.currentTarget.blur(); startRace(); }; $('#raceExit').onclick = () => { exitRace(); toast('Free flight'); };
$('#btnRace').onclick = () => { initAudio(); startRace(); };

function friendlyCrashTitle(r) {
  // The facts below the title already report the speed.
  if (r?.startsWith('Hit ')) return 'The drone hit ' + r.slice(4).split(' at ')[0];
  if (/lake/.test(r)) return 'The drone hit the water';
  if (/CSC/.test(r)) return 'A stick command stopped the motors';
  if (/battery/.test(r)) return 'The battery ran out in flight';
  return r || 'Aircraft crashed';
}
function showCrash() {
  // The menu offers new flights itself, and an open panel shows this once it closes.
  if (!D.crashed || APP.panel || !$('#menu').hidden) return;
  APP.paused = true;
  const last = hud.last, key = touchSticksOn() ? '' : ' (R)', btnPrimary = L.cur
    ? { label: 'Retry lesson' + key, cls: 'primary', fn: () => { L.retry = true; restartLesson(); } }
    : RACE.active ? { label: 'Restart time trial' + key, cls: 'primary', fn: startRace }
    : COACH.active
      ? { label: 'Restart first flight' + key, cls: 'primary', fn: startCoach }
      : { label: 'Back to the pad' + key, cls: 'primary', fn: () => { resetDrone(); APP.paused = false; } };
  showModal({
    eyebrow: 'Flight ended', title: friendlyCrashTitle(D.crashReason),
    body: `${last && (last.h > 1 || last.v > 1) ? `<p class="facts">Before impact · Height ${Math.round(U.d(last.h))} ${U.ud()} · Speed ${Math.round(U.s(last.v))} ${U.us()} · ${MODES[last.mode].name} mode</p>` : ''}<p>${crashTip(D.crashReason)}</p>`,
    buttons: [btnPrimary, { label: 'Menu', fn: () => { exitLesson(); exitCoach(); exitRace(); toggleMenu(true); } }]
  });
}
function crashTip(r) {
  if (/power line|cable/.test(r)) return 'The simulator’s sensors miss thin wires. Look for cables along your route and leave room to clear them.';
  if (/pedestrian/.test(r)) return 'Watch where people are walking. Steer around them and avoid flying directly overhead.';
  if (/lake/.test(r)) return 'The height display measures from your home point. Leave extra room above the water as you cross the shoreline.';
  if (/ground|Hard/.test(r)) return 'Steady the drone over your landing spot. Lower the throttle gently for a softer landing.';
  if (/CSC/.test(r)) return 'Holding both sticks down and inward or outward can stop the motors in flight. In Settings, choose <b>Emergency only</b> under <b>Propeller stop</b>.';
  if (/battery/.test(r)) return D.gps ? 'Head home at the low battery warning or let the countdown finish to start the automatic return.' : 'Watch the battery level and fly back early. Return to Home needs GPS.';
  if (!D.gps) return 'Without GPS, the drone keeps drifting when you release the sticks. Steer gently against the drift to slow down.';
  if (D.mode === 'S') return 'Sport mode turns off obstacle sensing. Try Cine or Normal for more time to steer and brake.';
  if (/tree/.test(r)) return 'Leave room for branches. Release the sticks earlier so the drone has time to stop.';
  return 'Slow down near obstacles. Release the sticks early to give the drone room to brake.';
}

/* =====================================================================
   MENUS, PANELS, MAIN LOOP
   ===================================================================== */
function showModal({ eyebrow, title, body, buttons }) {
  if (VIEW.clean) setCleanView(false);
  dismissFlightPop(); clearFlightInputs();
  if (D.rec) stopRec();
  $('#mEyebrow').textContent = eyebrow; $('#mTitle').textContent = title; $('#mBody').innerHTML = body;
  const b = $('#mBtns'); b.innerHTML = '';
  buttons.forEach(x => { const e = document.createElement('button'); e.className = 'btn ' + (x.cls || ''); e.textContent = x.label; e.onclick = () => { modalClose(); x.fn(); }; b.appendChild(e); });
  $('#modal').hidden = false; b.querySelector('button')?.focus();
}
function modalClose() { $('#modal').hidden = true; UI.cid = null; $('#fx').hidden = true; }
function pauseFlight() {
  APP.paused = true;
  dismissFlightPop();
  if (D.rec) stopRec();
  clearFlightInputs();
}
function clearFlightInputs() {
  keys.clear(); screenKeys.clear(); FN.held = FN.usedZoom = false;
  for (const k of Object.keys(HOLD)) holdCancel(k);
  for (const s of ['L','R']) releaseStick(s);
  for (const k of Object.keys(KB)) STK[k] = KB[k] = 0;
  dialDrag = 0;
  CSC_ASSIST.active = false; CSC_ASSIST.keyT = CSC_ASSIST.t = 0;
}
// The browser's Back button closes what is open, then opens the menu, instead of throwing a flight away.
function holdBack() { try { if (!history.state?.trainer) history.pushState({ trainer: true }, ''); } catch { } }
addEventListener('popstate', () => {
  if (flightPop || VIEW.clean) {
    if (VIEW.clean) setCleanView(false); else dismissFlightPop(true);
    holdBack(); return;
  }
  const open = ['#places', '#training'].map($).find(d => d.open);
  if (APP.panel) closePanel(); else if (open) open.close(); else if (APP.started && $('#menu').hidden) { toggleMenu(true); return; } else { history.back(); return; }
  if ($('#menu').hidden) holdBack();
});
function toggleMenu(force) {
  const show = force ?? $('#menu').hidden;
  if (show) {
    if (VIEW.clean) setCleanView(false);
    nextMenuDraw = 0;
    pauseFlight();
    modalClose();
    const menu = $('#menu');
    menu.classList.remove('leaving'); menu.hidden = false; menu.scrollTop = 0;
    $('#app').classList.add('menu-open'); refreshMenu();
    if (!$('#btnResume').hidden) $('#btnResume').focus({ preventScroll: true });
  }
  else { closeMenu(); showCrash(); }
}
function closeMenu() {
  sunFraming(shadowHalf);
  launchLens.release();
  const menu = $('#menu'), was = !menu.hidden, app = $('#app');
  holdBack();
  $('#training').close(); document.activeElement?.blur(); menu.hidden = true; app.classList.remove('menu-open'); modalClose(); APP.paused = false;
  if (!was) return;
  if (preview.classList.contains('live')) {
    menu.classList.add('leaving');
    clearTimeout(closeMenu.fade);
    closeMenu.fade = setTimeout(() => menu.classList.remove('leaving'), 560);
  }
  app.classList.add('hud-in'); clearTimeout(closeMenu.t); closeMenu.t = setTimeout(() => app.classList.remove('hud-in'), 1300);
  hud.t = 0;
  // The launch camera swings round behind the aircraft and becomes the flight camera.
  if (VIEW.beauty) {
    if (!D.airborne && VIEW.mode === 'chase') {
      blendFrom(menuCam, 1.4, .14, INTRO.sx, INTRO.sy);
      if (VIEW.blend) {
        // A different launch site has the same pad. Orbit that pad, not the valley origin.
        VIEW.blend.pos.copy(menuCam.position);
        VIEW.blend.pos.y -= CONTACT;
        VIEW.blend.arc = true;
      }
    }
    VIEW.beauty = false;
  }
}
/* ---------- choosing a place ---------- */
// The first visit downtown builds and compiles it, so a picture covers that second or two.
function withPlace(key, fn) {
  const P = PLACES[key] || PLACES.valley; if (WORLD.groups[P.world] && WORLD.warm?.[P.world]) { fn(); return; }
  const L2 = $('#loader'); L2.querySelector('img').src = $(`#placeList [data-place="${key}"] img`)?.src || ''; L2.querySelector('b').textContent = P.name; L2.className = ''; L2.hidden = false;
  // Dialogs sit in the browser's top layer and would cover this picture.
  $('#places').close(); $('#training').close();
  setTimeout(async () => {
    try { goPlace(key); await CITY.ready; await PIPE.compile(scene, cam); ENV.now(); } catch (e) { console.warn(e); }
    (WORLD.warm ||= { valley: true })[P.world] = true; fn(); setTimeout(() => { L2.className = 'out'; setTimeout(() => { L2.hidden = true; }, 600); }, 350);
  }, 480);
}
function openPlaces() { holdBack(); const w = $('#airWind'); w.value = S.wind; w.oninput(); $$('#placeList button').forEach(b => b.setAttribute('aria-pressed', b.dataset.place === S.place)); $('#places').showModal(); $('#places').scrollTop = 0; UI.slide($('#todPick2'), b => b.dataset.tod === S.tod); }
$('#airWind').oninput = e => { const v = +$('#airWind').value; if (e) { S.wind = v; saveS(); } $('#airWindV').textContent = v ? `${Math.round(U.s(v))} ${U.us()}` : 'Calm'; };
$('#closePlaces').onclick = () => $('#places').close();
$$('#placeList button').forEach(b => b.onclick = () => { initAudio(); S.place = b.dataset.place; saveS(); withPlace(S.place, () => { $('#places').close(); startFree(); }); });
$$('#todPick2 button').forEach(b => b.onclick = () => { chooseTod(b.dataset.tod); UI.slide($('#todPick2'), x => x === b); });
/* ---------- time of day ---------- */
const TODS = ['day', 'golden', 'dusk'];
function chooseTod(k, instant) { S.tod = TODS.includes(k) ? k : 'day'; saveS(); setTod(S.tod, instant || stillMenu.matches || softwareGPU); UI.slide($('#todPick'), b => b.dataset.tod === S.tod); nextMenuDraw = 0; }
function cycleTod() { chooseTod(TODS[(TODS.indexOf(S.tod) + 1) % 3]); toast({ day: 'Daylight', golden: 'Golden hour', dusk: 'Dusk' }[S.tod]); }
$$('#todPick button').forEach(b => b.onclick = () => { initAudio(); sfx.beep(740); chooseTod(b.dataset.tod); });
/* ---------- preflight view: unfold, rotate by hand or inspect the aircraft one part at a time ---------- */
const INTRO = { t: 0, gaps: 0, n: 0, angle: .53, sx: 0, sy: 0, part: -1 };
const PARTS = [
  ['Main camera', '20 MP · 24 mm equivalent', [0, -.022, -.101], .35],
  ['Obstacle sensors', 'Sensors can miss thin wires.', [.032, .024, -.091], .66],
  ['Propellers', 'Keep clear of spinning blades.', [.225, .018, -.028], .15],
  ['Folding arms', 'Unfold the front arms first.', [.10, .008, -.054], 1.14],
  ['Flight battery', 'Four lights show the charge level.', [.012, .030, .090], 2.96]
];
const preview = $('#preview');
function inspectPart(n) {
  const open = n >= 0;
  INTRO.part = n; nextMenuDraw = 0;
  $('#tour').setAttribute('aria-pressed', open);
  $('#tour span').textContent = open ? 'End tour' : 'Aircraft tour';
  $('#tour').setAttribute('aria-label', open ? 'End tour' : 'Aircraft tour');
  $('#tour use').setAttribute('href', open ? '#i-close' : '#i-eye');
  $('#partGuide').hidden = !open;
  if (open) {
    const [name, detail] = PARTS[n];
    $('#calloutText div').innerHTML = `<b>${name}</b><span>${detail}</span>`;
    INTRO.t = Math.max(INTRO.t, 4.4);
    poseFold(0); D.gimbal = 0; DR.dark = false;
  }
}
$('#tour').onclick = () => inspectPart(INTRO.part < 0 ? 0 : -1);
$('#prevPart').onclick = () => inspectPart((INTRO.part + PARTS.length - 1) % PARTS.length);
$('#nextPart').onclick = () => inspectPart((INTRO.part + 1) % PARTS.length);
preview.addEventListener('pointerdown', e => {
  if (APP.started || INTRO.part >= 0 || e.button || e.target.closest('button,.seg') || !preview.classList.contains('live')) return;
  INTRO.drag = { id: e.pointerId, x: e.clientX, angle: INTRO.angle };
  preview.setPointerCapture(e.pointerId);
});
preview.addEventListener('pointermove', e => {
  const drag = INTRO.drag;
  if (drag?.id !== e.pointerId) return;
  INTRO.angle = drag.angle + (e.clientX - drag.x) * 6 / preview.offsetWidth;
  nextMenuDraw = 0;
});
preview.addEventListener('lostpointercapture', () => { INTRO.drag = null; });
function pointAtPart(r) {
  if (INTRO.part < 0) return;
  _tmpV.set(...PARTS[INTRO.part][2]); drone.localToWorld(_tmpV).project(menuCam);
  const x = (1+_tmpV.x)*innerWidth/2-r.left, y = (1-_tmpV.y)*innerHeight/2-r.top;
  const bubble = $('#calloutText'), dot = $('#callouts circle');
  const xx = bubble.offsetLeft + bubble.offsetWidth/2, yy = bubble.offsetTop + bubble.offsetHeight;
  dot.setAttribute('cx', x); dot.setAttribute('cy', y);
  $('#callouts path').setAttribute('d', `M${xx} ${yy}v10L${x} ${y}`);
}
function launchSequence(dt, still) {
  INTRO.t += dt; const t = INTRO.t;
  if (still) { poseFold(0); DR.dark = false; D.gimbal = 0; return 1; }
  if (t < 3) poseFold(1 - clamp((t - .12) / 1.65, 0, 1));
  DR.dark = t < 1.15;
  D.gimbal = t > 1.7 && t < 3.7 ? 23 * Math.sin((t - 1.7) * Math.PI * 1.5) * Math.sin((t - 1.7) / 2 * Math.PI) : 0;
  return 1 - Math.pow(1 - clamp(t / 2.8, 0, 1), 3);
}
// The cutout can move on very short phones and with the browser's dynamic toolbar.
$('#menu').addEventListener('scroll', () => { nextMenuDraw = 0; }, { passive: true });
new ResizeObserver(() => { nextMenuDraw = 0; }).observe(preview);
const GROUPS = [['Basics', '~10 min', 0, 4], ['Orientation', '~12 min', 4, 8], ['Advanced', '~15 min', 8, 13], ['City', '~10 min', 13, LESSONS.length]];
const nextLesson = () => LESSONS.find(l => !S.done[l.id]);
function refreshMenu() {
  const box = $('#lessonList'), nx = nextLesson(); box.innerHTML = '';
  for (const [name, dur, a, b] of GROUPS) {
    const h = document.createElement('h3'); h.innerHTML = `${name}<span>${dur}</span>`; box.appendChild(h);
    const ol = document.createElement('ol'); box.appendChild(ol);
    LESSONS.slice(a, b).forEach((l, k) => {
      const i = a + k, li = document.createElement('li'); li.className = S.done[l.id] ? 'done' : l === nx ? 'next' : '';
      const won = S.done[l.id] ? Math.max(1, S.stars?.[l.id] || 1) : 0;
      li.innerHTML = `<button id="les-${l.id}" title="${l.sum.replace(/"/g, '&quot;')}">${MANEUVERS[l.id]}<span class="t">${l.title}</span><span class="n">Lesson ${i + 1}${won && S.best[l.id] ? `, ${fmtT(S.best[l.id])}` : ''}</span><span class="ok">${won ? `<span class="unseen">${won} of 3 stars</span>${[1, 2, 3].map(n => icon('star', n <= won ? 'on' : '')).join('')}` : l === nx ? 'Next' : ''}</span></button>`;
      li.querySelector('button').onclick = () => { initAudio(); withPlace(l.place || 'valley', () => startLesson(l.id)); }; ol.appendChild(li);
    });
  }
  const done = LESSONS.filter(l => S.done[l.id]).length, resume = APP.started && !D.crashed;
  const stars = LESSONS.reduce((n, l) => n + (S.done[l.id] ? Math.max(1, S.stars?.[l.id] || 1) : 0), 0);
  $('#courseCount').textContent = done ? `${done} of ${LESSONS.length} complete` : `${LESSONS.length} lessons`;
  $('#raceBest').textContent = S.race?.best ? `Best ${S.race.best.toFixed(2)} s` : `${GATES.length} gates`;
  $('#courseSum').innerHTML = `${done} of ${LESSONS.length}<span>lessons</span>${icon('star')}${stars} of ${LESSONS.length * 3}`;
  $('#trialCard').innerHTML = `${MANEUVERS.race}<div><b>Valley time trial</b><span>${S.race?.best ? `Beat your best time of ${S.race.best.toFixed(2)} s.` : `Fly through ${GATES.length} gates in ${MEDALS[0][1]} seconds or less for gold.`}</span></div><span class="btn">Race</span>`;
  // Seventeen drawings moving at once is noise. Only the next lesson plays, and whichever one is pointed at or focused.
  $$('#training .mv').forEach(m => {
    const b = m.closest('button'), keep = !stillMenu.matches && !!m.closest('.next'); if (!m.pauseAnimations) return;
    const play = on => { m.classList.toggle('held', !on); if (on) m.unpauseAnimations(); else m.pauseAnimations(); };
    m.setCurrentTime(2.4); play(keep);
    if (!stillMenu.matches) { b.onpointerenter = b.onfocus = () => play(true); b.onpointerleave = b.onblur = () => play(keep); }
  });
  // Resume takes priority over a new activity. Finishing the guided flight unlocks the suggested first lesson.
  const learn = !done && !S.coachDone, st = $('#btnStart');
  const flight = COACH.active ? `Guided flight, step ${COACH.step + 1} of 4` : L.cur ? L.cur.title : RACE.active ? 'Time trial' : 'Free flight';
  $('#launchTitle').textContent = resume ? 'Flight paused' : learn ? 'Your first flight' : nx ? 'Keep learning' : 'Course complete';
  $('#launchText').textContent = resume ? `${flight}. Resume or start a new flight.`
    : learn ? 'Follow four steps to take off, hover, fly through a ring and land.'
    : nx ? `Lesson ${LESSONS.indexOf(nx) + 1} of ${LESSONS.length} · ${nx.title}`
    : `You’ve completed all ${LESSONS.length} lessons. Explore in free flight or try the time trial.`;
  $('#courseBar').style.width = (done / LESSONS.length * 100) + '%';
  st.hidden = !nx;
  if (nx) st.querySelector('span').textContent = learn ? resume && COACH.active ? 'Restart guided flight' : 'Start guided flight' : `Start lesson ${LESSONS.indexOf(nx) + 1}`;
  st.classList.toggle('primary', !resume); $('#btnResume').hidden = !resume;
  $('#btnFree').classList.toggle('primary', !resume && !nx);
  preview.classList.toggle('paused', APP.started);
  $('#previewLocation span').textContent = PLACES[WORLD.place]?.name || 'Alpine airfield';
  if (APP.started) inspectPart(-1);
  $('#hudChoice').value = S.hudMode; $('#stickChoice').value = S.stickMode;
  inputStatus();
}
// Another tab saved: take over its progress, or the next save here would erase it.
addEventListener('storage', e => {
  if (e.key !== SKEY || !e.newValue) return;
  try { const other = readSettings(JSON.parse(e.newValue)); for (const k of ['done', 'best', 'stars', 'race', 'coachDone']) S[k] = other[k]; refreshMenu(); } catch (err) { }
});
function inputStatus() {
  const one = (on, name, pic, tip = '') => `<span class="${on ? 'on' : ''}" ${tip && `title="${tip}"`}>${icon(pic)}${name}</span>`;
  $('#inputStatus').innerHTML = one(!touchSticksOn() || matchMedia('(any-pointer: fine)').matches, 'Keyboard', 'keyboard') + one(GP.connected, GP.connected ? 'Gamepad connected' : 'Gamepad', 'gamepad', GP.connected ? GP.id.replace(/[<>"]/g, '') : 'Press a button on your gamepad to connect') + (touchSticksOn() ? one(true, 'Touch', 'touch') : '');
}
function setStickMode(m) { S.stickMode = m; saveS(); buildRC(); refreshMenu(); if (L.cur) renderLesson(); if (COACH.active) renderCoach(); }
$('#stickChoice').onchange = e => setStickMode(+e.target.value);
$('#hudChoice').onchange = e => setHudMode(e.target.value, true);
$('#btnShowLessons').onclick = () => { holdBack(); $('#training').showModal(); $('#lessonScroll').scrollTop = 0; $('#lessonList .next button')?.scrollIntoView({ block: 'nearest' }); };
$('#closeTraining').onclick = () => $('#training').close();
// A press in the gutter inside the dialog should not count as a backdrop press.
for (const dialog of [$('#places'), $('#training')]) dialog.onclick = e => {
  const r = dialog.getBoundingClientRect();
  if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
};
$('#trialCard').onclick = () => { initAudio(); startRace(); };
$('#btnFree').addEventListener('click', () => { initAudio(); openPlaces(); });
$('#btnStart').addEventListener('click', () => {
  initAudio();
  const done = LESSONS.filter(l => S.done[l.id]).length;
  if (!done && !S.coachDone) { startCoach(); return; }
  const nx = nextLesson(); if (nx) withPlace(nx.place || 'valley', () => startLesson(nx.id));
});
$('#btnResume').addEventListener('click', () => { initAudio(); closeMenu(); });
$('#lRestart').addEventListener('click', restartLesson);
$('#lExit').addEventListener('click', () => { const noGps = !D.gps; exitLesson(); reflectLessonLink(null); toast(noGps ? 'Free flight · GPS restored' : 'Free flight'); });
addEventListener('resize', () => { hud.t = 0; UI.slide($('#todPick'), b => b.dataset.tod === S.tod); });
$('#pClose').addEventListener('click', closePanel);
$('#panel').addEventListener('click', e => { if (e.target.id === 'panel') closePanel(); });
$$('[data-panel]').forEach(b => b.addEventListener('click', () => openPanel(b.dataset.panel)));
addEventListener('gamepadconnected', e => { toast(`Gamepad connected · ${e.gamepad.id.slice(0, 40)}`, 'ok'); inputStatus(); });

// Every long sheet has the same shape: a list of sections on the left, the sections on the right.
const sections = list => `<div class="set"><nav class="set-nav" aria-label="Sections">${list.map(([name], i) => `<button data-go="sec-${i}" ${i ? '' : 'aria-current="true"'}>${name}</button>`).join('')}</nav><div>${list.map(([name, html], i) => `<section><h3 id="sec-${i}">${name}</h3>${html}</section>`).join('')}</div></div>`;
const table = (head, rows) => {
  // On a narrow phone the column titles travel with their values. Keep the
  // actual header row so table navigation still works with a screen reader.
  const root = '<div class="tbl' + (head ? ' fields' : '') + '"><table>';
  const title = head ? '<thead><tr>' + head.map(h => '<th scope="col">' + h + '</th>').join('') + '</tr></thead>' : '';
  const row = data => '<tr>' + data.map((c,i) => {
    if (!head || !i) return '<td>' + c + '</td>';
    return '<td><span class="colName" aria-hidden="true">' + head[i] + '</span><span>' + c + '</span></td>';
  }).join('') + '</tr>';
  return root + title + '<tbody>' + rows.map(row).join('') + '</tbody></table></div>';
};
const PANELS = {
  controls() {
    const touch = touchSticksOn(), noGps = L.cur?.gps === false, k = c => `<kbd>${c}</kbd>`;
    const WORD = { thr: ['Descend', 'Climb'], yaw: ['Turn left', 'Turn right'], pit: ['Back', 'Forward'], rol: ['Slide left', 'Slide right'] };
    const stick = s => {
      const word = (axis, dir) => { const a = s + axis, fn = Object.keys(MAPS[S.stickMode]).find(f => MAPS[S.stickMode][f] === a); return `<span>${touch ? '' : k(KEYMAP[a][dir > 0 ? 0 : 1])}${WORD[fn][dir > 0 ? 1 : 0]}</span>`; };
      return `<figure><div class="cross">${word('y', 1)}${word('x', -1)}${word('x', 1)}${word('y', -1)}<svg viewBox="0 0 84 84" aria-hidden="true"><circle class="ring" cx="42" cy="42" r="40"/><path class="axis" d="M42 10v64M10 42h64"/><circle class="knob" cx="42" cy="42" r="12"/></svg></div><figcaption>${s === 'l' ? 'Left' : 'Right'} stick</figcaption></figure>`;
    };
    const mainAction = $('#menu').hidden
      ? '<button class="btn primary" id="btnSetup">Resume flight</button>'
      : `<button class="btn primary" id="btnLaunchCoach" ${$('#btnStart').disabled ? 'disabled' : ''}>${COACH.active ? 'Restart' : 'Start'} guided flight</button>`;
    return `<div class="row-btns control-actions">${mainAction}<button class="btn" id="btnToggleHudPanel">Switch to ${S.hudMode === 'beginner' ? 'Pro' : 'Beginner'} instruments</button></div>`
    + sections([
      ['Sticks', `<div class="sticks">${stick('l')}${stick('r')}</div><p>${noGps ? 'Without GPS, the wind carries the drone when you let go. Push gently against the drift to slow down.' : 'With GPS, release the sticks to brake and hover. Leave room to stop.'}${touch ? '' : ` Hold ${k('Shift')} for finer control.`} The diagram shows Mode ${S.stickMode}.</p>`],
      ...(touch ? [['On this screen', table(null, [
        ['Take off / Land', 'Hold for one second to take off or land automatically.'], ...(noGps ? [['No GPS', 'Steer back to the pad yourself. Hover and Return need GPS.']] :
          [[S.hudMode === 'beginner' ? 'Return' : 'RTH', 'Hold for one second to fly home and land.'], ['Hover', 'Tap to brake and hover.']]),
        ['Cancel', 'Tap to interrupt automatic take-off, landing or return. A forced landing cannot be cancelled.'],
        ['Flight mode', 'Tap the mode at the top for Cine, Normal or Sport.'],
        ['Views', 'Choose Drone camera to see through the lens. Camera only hides the controls. Tap the view to bring them back.'],
        ['Camera tilt', 'In Drone camera view, swipe up or down to tilt. Tap the angle to choose Down or Level.'],
        ['Photos and video', 'In Drone camera view, tap the shutter to take a photo. Tap Photo to switch to Video, then tap the shutter to start or stop recording.'],
        ['Compass', 'Tap to open the map. The orange H marks your home point.'],
        ['More help', 'Hold a flight button to see its tip. The take-off, landing and return buttons start those actions instead.']])]] : []),
      ['Buttons and keys', `<p>Gamepad shortcuts use Xbox button names.</p>` + table(['Action', 'Keyboard', 'Gamepad'], [
        ['Take off or land automatically', `Hold ${k('T')} for 1 s`, 'Hold Start for 1 s'],
        ...(noGps ? [['Cancel automatic take-off or landing', k('Space'), 'Tap B']] :
          [['Brake and hover or cancel automatic flight', k('Space'), 'Tap B'], ['Return to Home (RTH)', `Hold ${k('H')} for 1 s`, 'Hold B for 1 s']]),
        ['Cine / Normal / Sport', `${k('1')} ${k('2')} ${k('3')}`, 'D-pad ← ↑ →'],
        ['Start or stop motors on the ground', `Hold ${k('X')}`, 'Move both sticks down and in'],
        ['Tilt the camera', `${k('Q')} up, ${k('E')} down`, 'LT up, RT down'],
        ['Level the camera or point it straight down', k('F'), 'LB'],
        ['Zoom from 1× to 28×', `${k('Z')} cycles through levels. Hold ${k('F')} and press ${k('Q')} to zoom in or ${k('E')} to zoom out.`, 'RB'],
        ['Take a photo or control video recording', k('P'), 'A'],
        ['Switch between photo and video', k('V'), 'X']])
        + `<h4>Only in the simulator</h4>` + table(null, [
        ['Switch between Chase, Drone camera, Pilot and Cinema', k('C'), 'Y'],
        ['Enter or leave Camera only', k('B'), '—'],
        ['Show or hide the remote', k('M'), '—'],
        ['Change the time of day', k('N'), '—'],
        ['Reset on the pad or restart the current activity', k('R'), '—'],
        ['Pause or resume flight', k('Esc'), 'Back / View'],
        ['Navigate menus', `${k('Tab')} ${k('Enter')} ${k('Esc')}`, 'D-pad, A, B']])
        + `<p>On the 3D remote, drag the sticks, press the buttons or scroll over the dial to tilt the camera. Drag the scene to look around in Chase view or tilt the camera in Drone camera view. Double-click or double-tap to reset the view.</p>`],
      ['Words to know', `<dl class="gloss">${[['Throttle', 'Climb or descend. Centre the stick to hold your height.'], ['Yaw', 'Turn the drone’s nose left or right.'], ['Pitch', 'Fly forwards or backwards relative to the drone’s nose.'], ['Roll', 'Slide left or right without turning.'],
        ['Return to Home (RTH)', 'With GPS, the drone returns to its home point and lands.'], ['Attitude mode (ATTI)', 'The drone can drift with the wind even when you release the sticks.'], ['Combination Stick Command (CSC)', 'Move both sticks down and in to start or stop the motors on the ground.'], ['Gimbal', 'A mount that steadies the camera and lets you tilt it up or down.']]
        .map(([w, t]) => `<div><dt>${w}</dt><dd>${t}</dd></div>`).join('')}</dl>`],
      ['Gamepad', `<p>Connect a compatible gamepad or a transmitter in USB joystick mode. If a stick responds incorrectly, move it in one direction and choose the axis whose reading changes. Choose <b>Flip</b> to reverse that direction. The trainer cannot connect directly to a physical RC-N1.</p>
        <details ${GP.connected ? 'open' : ''}><summary>Set up gamepad sticks${icon('chevron')}</summary><div><p id="gpName" class="note"></p><div class="axes" id="axesLive"></div>
        <div class="map">${[['lx', 'Left stick, sideways'], ['ly', 'Left stick, up and down'], ['rx', 'Right stick, sideways'], ['ry', 'Right stick, up and down']].map(([a, name]) => `<div><span id="gl-${a}">${name}</span><select id="gp-${a}" aria-labelledby="gl-${a}">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<option value="${i}" ${S.gp[a][0] === i ? 'selected' : ''}>Axis ${i}</option>`).join('')}</select><label><input type="checkbox" role="switch" id="gpi-${a}" aria-label="Flip ${name.toLowerCase()}" ${S.gp[a][1] ? 'checked' : ''}>Flip</label></div>`).join('')}</div></div></details>`]
    ]);
  },
  settings() {
    const pick = (k, o) => `<select id="s-${k}">${o.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`;
    const bar = (k, min, max, step) => `<input type="range" id="s-${k}" min="${min}" max="${max}" step="${step}" value="${S[k]}">`;
    const flip = k => `<input type="checkbox" role="switch" id="s-${k}" ${S[k] ? 'checked' : ''}>`;
    const row = (name, control, note = '', val = '') => `<label><span class="lab">${name}${val && `<b>${val}</b>`}</span>${note && `<small>${note}</small>`}${control}</label>`;
    const v = (k, text) => `<span id="v-${k}">${text}</span>`, m = n => `${Math.round(U.d(n))} ${U.ud()}`, wind = S.units === 'ft' ? Math.round(U.s(S.wind)) : S.wind;
    const rows = (...r) => `<div class="rows">${r.join('')}</div>`;
    return sections([
      ['Display', rows(row('Flight instruments', pick('hudMode', [['beginner', 'Beginner'], ['pro', 'Pro']]), 'Beginner uses plain labels. Pro adds battery voltage and signal indicators.'),
        row('Units', pick('units', [['m', 'Metric (m, m/s)'], ['ft', 'Imperial (ft, mph)']])),
        row('Time of day', pick('tod', [['day', 'Day'], ['golden', 'Golden hour'], ['dusk', 'Dusk']]), touchSticksOn() ? '' : 'Press N to change it while flying.'),
        row('Show the 3D remote', flip('showRC'), 'Hidden on small screens when touch sticks are active.'), row('Camera preview', flip('pip'), 'On larger screens, hide the remote in Chase or Cinema view to see the drone camera. The preview is off during guided flight and at Low graphics quality.'),
        row('Show arrows to the next target', flip('guide')), row('Light trails at speed', flip('trail')))],
      ['Flight', rows(row('Wind in free flight', bar('wind', 0, 12, 1), 'Set the base wind speed. Gusts can be stronger.', v('wind', `${wind} ${U.us()}`)),
        row('Battery', pick('battery', [['real', 'Standard (about 40 min hovering)'], ['fast', 'Fast (6× battery drain)'], ['off', 'Unlimited']])),
        row('Height limit', bar('maxAlt', 30, 500, 10), 'This limits the drone’s height above its home point in the simulator.', v('maxAlt', m(S.maxAlt))))],
      ['Safety', rows(row('Obstacle avoidance (APAS)', pick('avoid', [['bypass', 'Bypass (steer around or over)'], ['brake', 'Brake (slow down and stop)'], ['off', 'Off']]), 'Available in Cine, Normal and Return to Home. Sport disables avoidance during manual flight. Sensors can miss wires.'),
        row('Return to Home (RTH) height', bar('rthAlt', 20, 120, 5), 'Choose a height above obstacles on the return route. The simulator caps it at the height limit.', v('rthAlt', m(S.rthAlt))),
        row('Propeller stop', pick('cscStop', [['emergency', 'Emergency only'], ['anytime', 'Anytime']]), 'With Anytime selected, a two-stick command can cut the motors in flight and cause a crash.'))],
      ['Controls', rows(row('Stick mode', pick('stickMode', [['2', 'Mode 2 (default)'], ['1', 'Mode 1'], ['3', 'Mode 3']]), 'In Mode 2, use the left stick to climb, descend and turn. The right stick moves the drone forwards, backwards and sideways.'),
        row('Sensitivity', bar('sensitivity', 45, 100, 5), 'Lower the sensitivity for smaller movements and a gentler response to key presses.', v('sensitivity', S.sensitivity + '%')),
        row('Stick response (expo)', bar('expo', 0, .6, .05), 'Increase this value for finer control near the centre of each stick.', v('expo', S.expo.toFixed(2))),
        row('Touch sticks', pick('touch', [['auto', 'Auto (touchscreens)'], ['on', 'Always'], ['off', 'Never']])), row('Stick hints', flip('hints'), 'See which way to move the sticks during lessons.'))],
      ['Sound and graphics', rows(row('Volume', bar('volume', 0, 1, .05)), row('Ambient sounds', bar('ambience', 0, 1, .05), 'Adjust wind and background sounds separately from motors and alerts.'), row('Voice prompts', flip('voice')),
        row('Graphics', pick('quality', [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low (faster)']])))
        + '<div id="s-resetRow"><button class="btn" id="s-reset">Reset progress and records</button></div>']
    ]);
  },
  guide: () => sections([
    ['Before a real flight', `<p>This trainer simplifies GPS, obstacle sensing and Return to Home. For a real flight, follow the full checklist in the <a href="https://www.dji.com/mavic-3/downloads" target="_blank" rel="noopener" style="color:inherit">DJI Mavic 3 User Manual</a>.</p>
      <ol class="checks"><li><span>Check the weather, local flight rules and airspace restrictions. Choose a clear, level take-off area away from people.</span></li>
      <li><span>Charge the aircraft, remote and phone. Remove the storage cover and unfold the front arms before the rear arms.</span></li>
      <li><span>Check that the battery is secure and the sensors are clean. Inspect the propellers for damage and match marked propellers to marked motors.</span></li>
      <li><span>Resolve any warnings in DJI Fly. Confirm the home point and choose a return height that clears obstacles and respects local limits.</span></li>
      <li><span>Keep the drone in sight. Sensors can miss wires, branches and glass.</span></li></ol>`],
    ['Flight modes', table(['Mode', 'Top speed', 'Climb', 'Descent', 'Obstacle avoidance'], Object.entries(MODES).map(([key, mode]) => [
      `${mode.name} (${key})`, ...[mode.vmax, mode.vup, mode.vdn].map(n => `${Math.round(U.s(n))} ${U.us()}`), key === 'S' ? 'Off' : 'Available'
    ])) + '<p>These are the simulator’s speeds in still air. Sport needs extra room to stop. In Cine and Normal, choose Bypass, Brake or Off in Settings.</p>'],
    ['Stick modes', table(['Mode', 'Left stick', 'Right stick'], [['Mode 2 (default)', 'Throttle ↕ · Yaw ↔', 'Pitch ↕ · Roll ↔'], ['Mode 1', 'Pitch ↕ · Yaw ↔', 'Throttle ↕ · Roll ↔'], ['Mode 3', 'Pitch ↕ · Roll ↔', 'Throttle ↕ · Yaw ↔']])
      + `<p>You’re using Mode ${S.stickMode}. Open Controls for a diagram of your sticks.</p>`],
    ['Motors', `<ul><li>Hold <b>Take off</b> for one second to lift off automatically. In flight, the same button becomes <b>Land</b>.</li>
      <li>To start the motors manually, move both sticks to the lower inner corners or both to the lower outer corners. When the motors start, release both sticks. Then gently push the throttle up.</li>
      <li>After a manual landing, hold the throttle down until the motors stop.</li>
      <li>Leave <b>Propeller stop</b> on <b>Emergency only</b> to reduce the risk of stopping the motors in flight.</li></ul>`],
    ['Return to Home', `<ul><li>The simulator sets the home point at take-off with GPS. Look for the orange H on the map.</li>
      <li>Hold <b>${S.hudMode === 'beginner' ? 'Return' : 'RTH'}</b> for one second to fly home and land. Select <b>Cancel</b> or press <kbd>Space</kbd> to interrupt the return.</li>
      <li>More than ${Math.round(U.d(50))} ${U.ud()} from home, the drone climbs to the return height if needed. Closer in, it can return at a lower height. Check the route for obstacles.</li>
      <li>With GPS, a low battery can start a 10-second countdown to Return to Home (RTH). At 10% battery the simulator starts a forced landing that you cannot cancel.</li></ul>`],
    ['Status lights', table(['Light on the simulated drone', 'Meaning'], [['Green blink at the rear', 'GPS is active.'], ['Yellow blink at the rear', 'GPS is off. Expect drift.'], ['Alternating yellow and green', 'The drone is returning home.'], ['Red blink at the rear', 'Battery below 25%. The light flashes faster below 15%.'], ['Red lights at the front', 'These mark the nose and dim when you take a photo or record a video.']])],
    ['Mavic 3 specifications', table(null, [['Take-off weight', '895 g'], ['Maximum flight time', '46 minutes in flight or 40 minutes hovering in DJI’s windless tests. Actual flight time varies.'], ['Rated wind resistance', '12 m/s'], ['Main camera', '20 MP, 4/3 sensor, 24 mm equivalent'], ['Telephoto camera', '12 MP, 162 mm equivalent'],
      ['Gimbal tilt', '−90° to +35°'], ['Battery', '5,000 mAh, 15.4 V, 77 Wh']])],
    ['Practice tips', `<ul><li>Start in Normal mode. Try Cine for small movements and smooth camera shots.</li><li>With GPS, release the sticks to brake and hover. In the ATTI lesson, steer gently against the drift.</li>
      <li>When the drone faces you, its left is your right. Use Drone camera view to see which way the nose points.</li></ul>`]
  ]),
  photos() {
    const how = touchSticksOn() ? 'Choose <b>Drone camera</b> and tap the shutter to take a photo. Tap <b>Photo</b> to switch to video, then tap the shutter to start or stop recording.' : 'Press <kbd>P</kbd> in flight to take a photo. Press <kbd>V</kbd> to switch to video, then <kbd>P</kbd> to start or stop recording.';
    const save = (m, label) => `<a class="btn icon" href="${m.url}" download="${m.name}" aria-label="Download ${label}" title="Download ${label}">${icon('download')}</a>`;
    if (!clips.length && !APP.photos.length) return `<div class="empty">${icon('camera')}<b>No photos or videos yet</b><p>${how}</p></div>`;
    return `<div class="gallery">${clips.map((c, i) => `<figure class="clip"><video aria-label="Flight video ${i + 1}" controls playsinline preload="metadata" src="${c.url}"></video>${save(c, `video ${i + 1}`)}</figure>`).join('')}
      ${APP.photos.map((p, i) => `<figure><button class="open" aria-label="Enlarge photo ${i + 1}"><img src="${p.url}" alt=""></button>${save(p, `photo ${i + 1}`)}</figure>`).join('')}</div><div class="big" id="bigPhoto"></div>
      <p class="note">This tab holds the latest 30 photos and 5 videos. <b>Download anything you want to keep before reloading or closing the page.</b></p><p class="note">${how} Videos are silent. Pausing the flight stops recording.</p>`;
  },
  about: () => `<h3>Why I built it</h3><p>I wanted to learn how to fly a drone, so I built this simulator to practise. Here you can try a manoeuvre, see how the drone responds and repeat it at your own pace.</p>
    <h3>Before you fly outdoors</h3><p>This is an independent trainer. DJI has no affiliation with the project and does not endorse it. For real flights, follow the aircraft manual and local aviation rules.</p>`
};
const PANELS_BIND = {
  settings() {
    const set = (k, v) => { S[k] = v; saveS(); };
    const fmtVal = (k, val) => k === 'sensitivity' ? val + '%' : k === 'expo' ? val.toFixed(2)
      : k === 'wind' ? `${S.units === 'ft' ? Math.round(U.s(val)) : val} ${U.us()}`
      : `${Math.round(U.d(val))} ${U.ud()}`;
    const refreshSliders = () => { for (const k of ['wind', 'rthAlt', 'maxAlt']) { const v = $('#v-' + k); if (v) v.textContent = fmtVal(k, S[k]); } };
    for (const k of ['hudMode', 'stickMode', 'units', 'battery', 'avoid', 'cscStop', 'quality', 'touch']) {
      const e = $('#s-' + k); if (!e) continue;
      e.value = String(S[k]);
      e.onchange = () => {
        const v = k === 'stickMode' ? +e.value : e.value;
        if (k === 'hudMode') setHudMode(v);
        else if (k === 'stickMode') setStickMode(v); else set(k, v);
        if (k === 'units') { refreshSliders(); if (L.cur) renderLesson(); if (COACH.active) renderCoach(); }
        if (k === 'quality') applyQuality();
        if (k === 'touch') { applyLayout(); inputStatus(); if (L.cur) renderLesson(); if (COACH.active) renderCoach(); }
      };
    }
    for (const k of ['wind', 'rthAlt', 'maxAlt', 'sensitivity', 'expo', 'volume', 'ambience']) {
      const e = $('#s-' + k); if (!e) continue;
      e.oninput = () => {
        set(k, +e.value);
        // Like DJI Fly: the Return Home altitude cannot be above the altitude limit.
        if ((k === 'rthAlt' || k === 'maxAlt') && S.rthAlt > S.maxAlt) { set('rthAlt', S.maxAlt); $('#s-rthAlt').value = S.rthAlt; refreshSliders(); }
        const v = $('#v-' + k); if (v) v.textContent = fmtVal(k, S[k]);
      };
    }
    $('#s-tod').value = S.tod; $('#s-tod').onchange = e => chooseTod(e.target.value);
    for (const k of ['pip', 'voice', 'hints', 'showRC', 'trail', 'guide']) {
      const e = $('#s-' + k); if (!e) continue;
      e.onchange = () => { set(k, e.checked); if (k === 'showRC') {
        APP.rcOverride = e.checked;
        if (VIEW.mode === 'fpv') VIEW.cameraRemote = e.checked;
        applyLayout();
      } };
    }
    const row = $('#s-resetRow'), first = $('#s-reset');
    first.disabled = !S.coachDone && !Object.keys(S.done).length && !S.race.best;
    first.onclick = () => {
      row.innerHTML = '<p>Clear guided flight and lesson progress, stars, best times and your time trial replay? You can’t undo this.</p><button class="btn" id="s-keep">Keep my progress</button><button class="btn danger" id="s-clear">Clear progress</button>';
      $('#s-clear').onclick = () => { S.coachDone = false; S.done = {}; S.best = {}; S.stars = {}; S.race = {}; saveS(); refreshMenu(); row.innerHTML = '<p role="status">Progress and time trial records cleared.</p>'; };
      $('#s-keep').onclick = () => { row.replaceChildren(first); first.focus(); };
      $('#s-keep').focus(); row.scrollIntoView({ block: 'nearest' });
    };
  },
  controls() {
    $('#btnSetup')?.addEventListener('click', closePanel);
    $('#btnLaunchCoach')?.addEventListener('click', () => { closePanel(); initAudio(); startCoach(); });
    $('#btnToggleHudPanel')?.addEventListener('click', () => { setHudMode(S.hudMode === 'beginner' ? 'pro' : 'beginner'); openPanel('controls'); });
    for (const a of ['lx', 'ly', 'rx', 'ry']) { const sel = $('#gp-' + a), inv = $('#gpi-' + a); const up = () => { S.gp[a] = [+sel.value, inv.checked ? 1 : 0]; saveS(); }; sel.onchange = up; inv.onchange = up; }
  },
  photos() {
    $$('.gallery a[download]').forEach(a => a.addEventListener('click', () => { const m = [...clips, ...APP.photos].find(x => x.name === a.download); if (m) m.kept = true; }));
    $$('.gallery .open').forEach(b => b.onclick = () => { $('#bigPhoto').innerHTML = `<img src="${b.firstElementChild.src}" alt="Enlarged photo">`; $('#bigPhoto').scrollIntoView({ behavior: stillMenu.matches ? 'auto' : 'smooth', block: 'nearest' }); });
    const observer = new MutationObserver(() => {
      if (!$('#panel').hidden) return;
      $$('.gallery video').forEach(video => video.pause());
      observer.disconnect();
    });
    observer.observe($('#panel'), { attributes: true, attributeFilter: ['hidden'] });
  }
};
let resumeAfterPanel = false, panelOpener = null;
// Keep Tab inside the dialog on top.
addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const box = !$('#modal').hidden ? $('#modal') : !$('#panel').hidden ? $('#panel') : null; if (!box) return;
  const stops = [...box.querySelectorAll('button,a[href],input,select,video,summary,[tabindex="0"]')].filter(x => !x.disabled && x.offsetParent && (x.tagName === 'SUMMARY' || !x.closest('details:not([open])'))), first = stops[0], end = stops.at(-1);
  if (!box.contains(document.activeElement) || document.activeElement === (e.shiftKey ? first : end)) { e.preventDefault(); (e.shiftKey ? end : first)?.focus(); }
});
// The list on the left jumps to a section and marks the one being read.
function bindSections() {
  const nav = $$('.set-nav button'), box = $('#pBody'), mark = on => nav.forEach(b => b.setAttribute('aria-current', b === on));
  nav.forEach(b => b.onclick = () => { $('#' + b.dataset.go).scrollIntoView({ block: 'start', behavior: stillMenu.matches ? 'auto' : 'smooth' }); mark(b); bindSections.hold = performance.now() + 700; });
  box.onscroll = () => {
    if (!nav.length || performance.now() < (bindSections.hold || 0)) return;
    const edge = box.getBoundingClientRect().top + 90, end = box.scrollTop + box.clientHeight > box.scrollHeight - 4;
    mark(end ? nav.at(-1) : nav.findLast(b => $('#' + b.dataset.go).getBoundingClientRect().top < edge) || nav[0]);
  };
}
function openPanel(k) {
  const was = APP.panel;
  holdBack();
  if (!APP.panel) {
    panelOpener = document.activeElement;
    resumeAfterPanel = !APP.paused;
    if (resumeAfterPanel) pauseFlight();
  }
  $('#panel').dataset.view = k;
  const switcher = $('#switchGuide');
  switcher.hidden = k !== 'controls' && k !== 'guide';
  switcher.textContent = k === 'controls' ? 'Field guide' : 'Controls';
  switcher.onclick = () => openPanel(k === 'controls' ? 'guide' : 'controls');
  $('#pTitle').textContent = { controls: 'Controls', settings: 'Settings', guide: 'Field guide', photos: 'Gallery', about: 'About' }[k]; $('#pBody').innerHTML = PANELS[k](); PANELS_BIND[k]?.(); bindSections(); $('#panel').hidden = false; APP.panel = k; $('#pBody').scrollTop = 0; if (was !== k) $('#pBody').focus({ preventScroll: true }); }
function closePanel() {
  if ($('#panel').hidden) return;
  $('#panel').hidden = true; APP.panel = null;
  if (resumeAfterPanel && $('#menu').hidden && $('#modal').hidden) APP.paused = false;
  if (APP.lost) graphicsLost(); else if (resumeAfterPanel && D.crashed) showCrash();
  if (resumeAfterPanel) document.activeElement?.blur(); else if (panelOpener?.isConnected) panelOpener.focus();
  resumeAfterPanel = false; panelOpener = null;
}
function updateAxesLive() {
  const box = $('#axesLive'); if (!box) return;
  $('#gpName').textContent = GP.connected ? `Connected to ${GP.id}` : 'No gamepad detected. Connect one and press a button.';
  const ax = GP.axes || []; if (box.children.length !== ax.length) box.innerHTML = ax.map((_, i) => `<div>Axis ${i} <span>0.00</span><i></i></div>`).join('');
  ax.forEach((v, i) => { const d = box.children[i]; d.querySelector('span').textContent = v.toFixed(2); const bar = d.querySelector('i'); bar.style.setProperty('--v', v.toFixed(3)); bar.classList.toggle('neg', v < 0); });
}

/* ---------- quality, resize ---------- */
let renderTier = 'high';
// modestGPU (render.js): integrated and mobile graphics start one step down, so the first seconds are smooth. Auto still climbs if there is room.
const timing = { start:0, frames:0, slow:0, fast:0 };
let resScale = 1, eased = 0; // steps already given up inside the current tier
const drops = { high: 0, medium: 0 };
function adaptQuality(now) {
  if (S.quality !== 'auto') return;
  if (!timing.start) timing.start = now;
  timing.frames++;
  const span = now - timing.start;
  if (span < 1400) return;
  const fps = timing.frames * 1000 / span;
  timing.start = now; timing.frames = 0;
  timing.slow = fps < (resScale < 1 ? 27 : 40) ? timing.slow + 1 : 0;
  timing.fast = fps > 57 ? timing.fast + 1 : 0;
  // Give up what is missed least first: contact shading, half the edge samples, a little sharpness, and only then scenery.
  if (timing.slow >= 2 && renderTier !== 'low') {
    if (++eased === 1 && !(renderTier === 'high' && !modestGPU)) eased = 2; // nothing to give up here, on to the next step
    if (eased === 2 && modestGPU) eased = 3;
    if (eased > 3) { drops[renderTier]++; applyQuality(renderTier === 'high' ? 'medium' : 'low'); }
    else { timing.slow = 0; if (eased === 3) resScale = .8; pictureQuality(); resize(); }
  }
  // Separate thresholds, a long recovery window and a memory of what failed avoid switching back and forth.
  if (timing.fast >= 8 && renderTier !== 'high') { const up = renderTier === 'low' ? 'medium' : 'high'; if (drops[up] < 2) applyQuality(up); else timing.fast = 0; }
}
// Two edge samples instead of four save 2.4 ms on an Intel chip and are hard to tell apart in motion. Contact shading
// needs the depth picture, so only separate graphics cards get it. Call resize() afterwards.
function pictureQuality() {
  const low = renderTier === 'low';
  PIPE.setup({ msaa: low ? 0 : eased > 1 || modestGPU ? 2 : 4, smooth: low, bloom: !low, ao: renderTier === 'high' && !modestGPU && !eased }, false);
}
function applyQuality(tier) {
  const initial = softwareGPU ? 'low' : modestGPU || matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
  const q = renderTier = S.quality === 'auto' ? tier || initial : S.quality;
  timing.start = timing.frames = timing.slow = timing.fast = 0; resScale = 1; eased = 0;
  // shadow map size, frustum & update cadence
  const ms = q === 'low' ? 1024 : 2048;
  shadowHalf = q === 'high' ? 55 : q === 'medium' ? 42 : 28;
  shadowCadence = q === 'high' ? 2 : q === 'medium' ? 3 : 5;
  sunFraming(APP.started ? shadowHalf : 2.2);
  if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  HERO.size(q === 'low' ? 512 : q === 'high' && !modestGPU ? 2048 : 1024);
  renderer.shadowMap.needsUpdate = true;
  rcCadence = q === 'low' ? 4 : q === 'medium' ? 3 : 2;
  uiCadence = q === 'high' ? 4 : q === 'medium' ? 6 : 10;
  // water, terrain & foliage detail tiers
  waterUniforms.uQuality.value = q === 'high' ? 2 : q === 'medium' ? 1 : 0;
  MIRROR.resize(q);
  terrainUniforms.uSlopeDetail.value = q === 'low' ? 0 : 1; surfaceDetail(q !== 'low');
  if (window._foliageU) window._foliageU.uSwayAmp.value = q === 'high' ? 1.0 : q === 'medium' ? 0.45 : 0.0;
  treeSway.uSwayAmp.value = q === 'low' ? 0 : 1;
  pictureQuality(); resize();
}
function resize() {
  nextMenuDraw = 0;
  const W = innerWidth, H = innerHeight;
  const budget = renderTier === 'high' ? 3200000 : renderTier === 'medium' ? 1700000 : 850000;
  const ratio = Math.min(devicePixelRatio, renderTier === 'high' ? 2 : renderTier === 'medium' ? 1.25 : .88, Math.sqrt(budget / (W*H))) * resScale;
  if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
  renderer.setSize(W, H, false);
  const width = Math.floor(Math.min(glCanvas.width, glCanvas.height*RC_ASPECT, renderTier==='high'?560:renderTier==='medium'?440:320));
  if (feed.width !== width) {
    feed.dispose();
    feed = PIPE.target(width, Math.floor(width / RC_ASPECT), { samples: renderTier === 'low' || modestGPU ? 0 : 4, depth: true });
    RC.screen.material.map = PIL.screen.material.map = feed.texture;
    draw.hadRemote = false;
  }
  PIPE.resize(glCanvas.width, glCanvas.height);
  const dpr = Math.min(devicePixelRatio || 1, 2); ov.width = W * dpr; ov.height = H * dpr; oc.setTransform(dpr, 0, 0, dpr, 0, 0);
  cam.aspect = W / H; cam.updateProjectionMatrix(); applyLayout();
}
addEventListener('resize', resize);

/* ---------- the graphics driver can reset under any page: say so instead of showing a black screen ---------- */
function graphicsLost() {
  APP.lost = true; APP.paused = true;
  const media = APP.photos.length + clips.length;
  showModal({
    eyebrow: 'Flight paused', title: 'The 3D view stopped working',
    body: `<p>${media ? 'Reloading clears the gallery. Download any photos or clips you want to keep, then reload the trainer with graphics set to Low.' : 'Reload the trainer with graphics set to Low.'}</p>`,
    buttons: [{ label: 'Reload with low graphics', cls: 'primary', fn: () => { S.quality = 'low'; saveS(); location.reload(); } }, ...(media ? [{ label: 'Open gallery', fn: () => openPanel('photos') }] : [])]
  });
}
glCanvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (VIEW.clean) setCleanView(false); pauseFlight(); if (!APP.panel) graphicsLost(); else APP.lost = true; });

/* ---------- photos ---------- */
const clips = [];
let recording = null;
document.addEventListener('visibilitychange', () => { if (document.hidden && recording) stopRec(); });
function saveMedia(list, blob, ext, limit) {
  list.unshift({ url: URL.createObjectURL(blob), name: `mavic-${Date.now()}.${ext}`, kept: !!L.cur }); // lesson shots are practice
  if (list.length > limit) URL.revokeObjectURL(list.pop().url);
  if (APP.panel === 'photos') openPanel('photos');
}
// Photos and clips live in this tab only, so ask before a free-flight shot is lost.
addEventListener('beforeunload', e => { if (!APP.lost && [...clips, ...APP.photos].some(m => !m.kept)) e.preventDefault(); });
function captureGimbal(ctx) {
  // Develop the picture on the canvas and copy it before the main view takes its place.
  const { width, height } = ctx.canvas;
  const scale = Math.min(1, glCanvas.width / width, glCanvas.height / height);
  const w = Math.floor(width * scale), h = Math.floor(height * scale), ratio = renderer.getPixelRatio();
  const screen = PIL.screen.visible, guides = COURSE.group.visible;
  try {
    PIL.screen.visible = COURSE.group.visible = false;
    fpvCam.layers.enable(GRASS_LAYER);
    fpvCam.aspect = width / height; fpvCam.fov = fpvFov(fpvCam.aspect); fpvCam.updateProjectionMatrix();
    sky.position.copy(fpvCam.position); glowUniforms.uPx.value = glCanvas.height / 2;
    PIPE.inset(fpvCam, 0, 0, w / ratio, h / ratio, true, 'capture');
    ctx.drawImage(glCanvas, 0, glCanvas.height - h, w, h, 0, 0, width, height);
  } finally {
    fpvCam.layers.disable(GRASS_LAYER);
    PIL.screen.visible = screen; COURSE.group.visible = guides;
  }
}
function captureVideoFrame() {
  if (APP.paused) return stopRec();
  const now = performance.now();
  if (now < recording.next) return;
  recording.next = Math.max(now - 16, recording.next) + 1000 / 24;
  try {
    captureGimbal(recording.ctx);
    recording.recorder.stream.getVideoTracks()[0].requestFrame?.();
  }
  catch { recording.failed = true; stopRec(); }
}
function capturePhoto(W, H) {
  D.shutterT = 0.35;
  const c = document.createElement('canvas');
  const scale = Math.min(1, 1920 / Math.max(glCanvas.width, glCanvas.height));
  c.width = Math.round(glCanvas.width * scale); c.height = Math.round(glCanvas.height * scale);
  try {
    captureGimbal(c.getContext('2d'));
    c.toBlob(blob => {
      if (!blob?.size) return toast('Couldn’t save the photo. Try again.', 'warn');
      saveMedia(APP.photos, blob, 'jpg', 30);
      toast('Photo added to Gallery', 'ok');
    }, 'image/jpeg', 0.92);
  } catch { return toast('Couldn’t save the photo. Try again.', 'warn'); }
  const f = $('#flash'); f.style.transition = 'none'; f.style.opacity = 0.75; void f.offsetWidth; f.style.transition = 'opacity .35s'; f.style.opacity = 0;
  sfx.shutter();
  L.cur?.onPhoto?.();
}

/* ---------- main loop ---------- */
let last = performance.now(), radarT = 0;
const pipEl = $('#pipFrame'), scopeCam = new THREE.PerspectiveCamera(5, 1.6, .3, 9000);
let menuPoll = 0, nextMenuDraw = 0, presentStill = false;
const copyAfterResize = afterCanvasResize(glCanvas);
const menuCam = new THREE.PerspectiveCamera(36,1,.025,9000);
menuCam.layers.enable(GRASS_LAYER);

// Product close-up, photographed with a wide aperture: the distant field goes to a small plate, and the pad, grass
// and aircraft are drawn sharp over a blurred copy of it. Both use the same lens.
const launchLens = {
  plate: null,
  quad: new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    uniforms: { plate: { value:null }, spread: { value:new THREE.Vector2() } },
    vertexShader: `varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `varying vec2 vUv;
      uniform sampler2D plate; uniform vec2 spread;
      void main(){
        // Points spread over a disc, not a bell curve: bright spots open into round highlights as they do in a lens.
        float r = .48+.72*smoothstep(.2,.68,vUv.y);
        vec3 c = texture2D(plate,vUv).rgb; float w = 1.;
        for(int i=0;i<20;i++){
          float a=2.39996*float(i), q=sqrt((float(i)+.5)/20.);
          vec3 s=texture2D(plate,vUv+spread*r*q*vec2(cos(a),sin(a))).rgb; float k=1.+.35*min(4.,dot(s,vec3(.33)));
          c+=s*k; w+=k;
        }
        gl_FragColor=vec4(c/w,1.);
      }`,
    depthTest:false, depthWrite:false
  })),
  release() { this.plate?.dispose(); this.plate = this.quad.material.uniforms.plate.value = null; }
};
launchLens.quad.frustumCulled=false; launchLens.quad.renderOrder=-1000; launchLens.quad.visible=false; scene.add(launchLens.quad);
function drawLaunch() {
  const scale = Math.min(.5,720/glCanvas.width), lens = launchLens, uniforms = lens.quad.material.uniforms;
  const fw = Math.max(1,Math.floor(glCanvas.width*scale)), fh = Math.max(1,Math.floor(glCanvas.height*scale));
  if (!lens.plate || lens.plate.width !== fw || lens.plate.height !== fh) {
    lens.release(); lens.plate = PIPE.target(fw,fh,{depth:true});
    uniforms.plate.value = lens.plate.texture;
    uniforms.spread.value.set(.0062*fh/fw,.0062);
  }
  const foreground = [drone,gimbal,gimbalYoke,blobShadow,BASE.children[0],apron.mesh];
  const background = [WORLD.groups.valley,sky,pilot,...BASE.children.slice(1)];
  const shadow = renderer.shadowMap.needsUpdate;
  const hidden = foreground.filter(o=>o.visible);
  hidden.forEach(o=>o.visible=false);
  renderer.shadowMap.needsUpdate=false;
  PIPE.scene(menuCam,lens.plate);
  hidden.forEach(o=>o.visible=true);
  const far = background.filter(o=>o.visible);
  far.forEach(o=>o.visible=false); lens.quad.visible=launchTurf.visible=true; window._foliageU?.uFocus?.value.set(1.3,3.4);
  renderer.shadowMap.needsUpdate=shadow;
  PIPE.scene(menuCam);
  lens.quad.visible=launchTurf.visible=false; window._foliageU?.uFocus?.value.set(1e4,2e4); far.forEach(o=>o.visible=true);
}

function renderMenu(now) {
  if (document.hidden || $('#menu').hidden || APP.panel || $('#training').open || !$('#loader').hidden) return;
  if (now < nextMenuDraw) {
    // WebKit may clear the first composited frame after revealing or resizing the canvas.
    // Present the saved picture once more, without advancing the scene or starting a loop.
    if (presentStill) {
      presentStill = false;
      PIPE.show(PIPE.hdr, 0, 0, innerWidth, innerHeight);
      copyAfterResize?.();
    }
    return;
  }
  if ($('#places').open && !DAY.from) return;
  // A CPU renderer can spend seconds on each decorative frame. Keep the
  // preview interactive, drawing on a drag, tour step or lighting change.
  const still = APP.started || stillMenu.matches || softwareGPU, opening = !still && (INTRO.t < 4.4 || !!DAY.from), dt = clamp((now - (INTRO.last || now)) / 1000, 0, .1); INTRO.last = now;
  // Full rate while something is happening, then ease off. Slow machines settle at 15 fps.
  if (opening && dt) { INTRO.gaps += dt; INTRO.n++; }
  const w = innerWidth, h = innerHeight, r = preview.getBoundingClientRect();
  if (!r.width || !r.height) return;
  presentStill = still && !DAY.from;
  nextMenuDraw = presentStill ? Infinity : opening ? 0 : now + (INTRO.n && INTRO.gaps / INTRO.n > .042 ? 1000/15 : 1000/31);
  padStakes.visible = APP.started;
  INTRO.sx = .5 - (r.left + .5*r.width) / w;
  INTRO.sy = .5 - (r.top + .5*r.height) / h;
  if (APP.started) {
    // Center the paused flight inside the same preview window.
    menuCam.copy(cam);
    menuCam.setViewOffset(w,h,INTRO.sx*w,INTRO.sy*h,w,h);
    updateWorldAnim(dt,skyUniforms.uTime.value);
  } else {
    const e = launchSequence(dt,still), t = still ? 0 : INTRO.t, inspect = INTRO.part >= 0;
    const angle = inspect ? PARTS[INTRO.part][3] : INTRO.angle + (1-e)*.74;
    const d = lerp(.69,.93,e), span = Math.min(.79*r.width,1.55*r.height);
    menuCam.position.set(Math.sin(angle)*d,.243 + (1-e)*.094,-Math.cos(angle)*d);
    menuCam.lookAt(0,.092,0);
    menuCam.fov = 2 * Math.atan(.24*h / (span*d)) / DEG;
    menuCam.setViewOffset(w,h,INTRO.sx*w,INTRO.sy*h,w,h);
    VIEW.beauty = true;
    updateWorldAnim(still ? .066 : dt,t);
    updateDroneVisual(still ? 0 : dt,t);
    updatePilot(0,t);
    HERO.follow(drone.position);
    if (opening || renderer.shadowMap.needsUpdate) { sun.target.position.set(0,0,0); sun.position.copy(SUN_DIR).multiplyScalar(260); renderer.shadowMap.needsUpdate = true; }
  }
  glowUniforms.uPx.value = glCanvas.height / 2;
  menuCam.aspect = w/h;
  menuCam.updateProjectionMatrix();
  sky.position.copy(menuCam.position);
  renderer.info.reset();
  const guides = COURSE.group.visible;
  COURSE.group.visible = false;
  if (APP.started || renderTier === 'low') PIPE.scene(menuCam);
  else drawLaunch();
  PIPE.show(PIPE.hdr, 0, 0, w, h);
  copyAfterResize?.();
  COURSE.group.visible = guides;
  pointAtPart(r);
  if (!preview.classList.contains('live')) preview.classList.add('live');
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, .085); last = now;
  if (APP.lost) { updateAudio(0); return; }
  if (APP.paused) {
    timing.start = timing.frames = 0;
    renderMenu(now);
    if (now >= menuPoll) {
      menuPoll = now + (APP.panel === 'controls' || GP.connected ? 45 : 175); // quick button taps must not fall between polls
      const connected = GP.connected;
      pollGamepad(); updateAudio(dt);
      if (connected !== GP.connected) inputStatus();
      if (APP.panel === 'controls') updateAxesLive();
    }
    return;
  }
  adaptQuality(now);
  tick(dt, now / 1000);
}
stillMenu.addEventListener('change', () => {
  nextMenuDraw = 0;
  if (stillMenu.matches) INTRO.t = Math.max(4.4, INTRO.t);
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) nextMenuDraw = 0;
  if (document.hidden && APP.started && !APP.paused) { toggleMenu(true); updateAudio(0); }
  last = performance.now();
});
function tick(dt, t) { update(dt, t); draw(dt, t); }
function update(dt, t) {
  pollGamepad(); combineSticks(dt); mapSticks();
  if (!APP.paused) {
    checkCSC(dt); updateHolds(dt); updateGimbal(dt);
    simT += dt; updateWind(dt); updateNear(D.pos.x, D.pos.z, 45);
    if ((radarT -= dt) <= 0) { radarT = 0.066; scanRadar(); }
    D.yawStep = 0;
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) stepFlight(h);
    updateBattery(dt);
    if (D.lowBatT > 0) {
      D.lowBatT -= dt;
      if (D.rthPrompt) D.rthPrompt.t = Math.max(0, D.lowBatT);
      if (D.lowBatT <= 0) { D.lowBatT = -1; D.rthPrompt = null; startAuto('rth'); }
    }
    if (D.rec) D.recT += dt;
    if (WORLD.city) CITY.update(dt); else for (const m of MOVERS) m(dt);
    updateLesson(dt);
    updateCoach(dt);
    updateRace(dt);
    updateNudge(dt);
    gimbalShown -= dt;
  }
  updateCourse(t, !APP.paused && (!!L.cur || COACH.active || RACE.active) && !D.crashed, dt);
}
const _sunSnap = new V3();
function updateWorldAnim(dt, t) {
  skyUniforms.uTime.value = t;
  updateTod(dt); DAY.ambient(); ENV.tick();
  treeSway.uTime.value = t;
  if (window._foliageU) {
    window._foliageU.uTime.value = t;
    const lawn = apron.mesh;
    lawn.visible = !WORLD.city && renderTier !== 'low';
    const range = APP.started ? cam.position.distanceTo(BASE.position) : 0;
    lawn.count = Math.floor((renderTier === 'high' ? lawn.instanceMatrix.count : 3400)*(1-smoothstep(2.4,6.5,range))); // two-centimetre blades are gone from sight a few metres up
    window._foliageU.uWind.value.set(W.x, W.z);
  }
  // 3D animated windsock: yaw tracks downwind vector W, droop & ripple scale with windSpeed
  if (WINDSOCK.pivot) {
    const ws = windSpeed;
    const tgtYaw = ws > 0.15 ? Math.atan2(W.x, W.z) : Math.atan2(WIND_DIR.x, WIND_DIR.z);
    WINDSOCK.yaw += wrapPi(tgtYaw - WINDSOCK.yaw) * (1 - Math.exp(-dt * 4));
    WINDSOCK.pivot.rotation.y = WINDSOCK.yaw;
    const tgtDroop = lerp(1.18, 0.06, smoothstep(0.0, 9.5, ws)); // +X rot dips +Z tail downward
    WINDSOCK.droop = lerp(WINDSOCK.droop, tgtDroop, 1 - Math.exp(-dt * 5));
    const flutter = 0.03 + clamp(ws / 10, 0, 1) * 0.09;
    WINDSOCK.segs.forEach((seg, i) => {
      const wave = Math.sin(t * (3.8 + ws * 1.45) - i * 1.25) * flutter;
      seg.rotation.x = (i === 0 ? WINDSOCK.droop * 0.58 : WINDSOCK.droop * 0.14) + wave * 0.5;
      seg.rotation.y = Math.cos(t * (4.2 + ws * 1.3) - i * 1.1) * flutter * (0.6 + i * 0.25);
    });
  }
  // blinking red aviation obstruction beacons
  for (const b of BEACONS) {
    const ph = (t * 0.72 + b.phase) % 1;
    const pulse = ph < 0.28 ? Math.sin(ph / 0.28 * Math.PI) : 0;
    b.bulbMat.emissiveIntensity = 0.35 + pulse * 6.0;
    b.haloMat.opacity = 0.12 + pulse * 0.88;
  }
}
// Everything that would not be there, or would tint the light, when the reflections are photographed.
HERO.casters.children = [drone, gimbal, gimbalYoke];
// Screws, lights and hinge pins throw no shadow worth a draw call.
for (const part of HERO.casters.children) part.traverse(o => { if (o.isMesh && o.castShadow) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < .0145) o.castShadow = false; } });
ENV.hidden = () => [drone, gimbal, gimbalYoke, pilot, BASE, blobShadow, DR.auxPool, DR.downwash, FX.cloud, TRAIL.mesh, STREAK.mesh, COURSE.group];
function draw(dt, t) {
  draw.f = (draw.f || 0) + 1; renderer.info.reset();
  updateWorldAnim(dt, t);
  updateDroneVisual(dt, t); updatePilot(dt, t);
  const W = innerWidth, H = innerHeight; padStakes.visible = true;
  updateCameras(dt, W / H); if (DAY.moved || renderTier === 'high' || draw.f % 2 || D.vel.lengthSq() > .1) HERO.follow(drone.position); // a hovering drone's shadow can wait a frame
  FX.update(dt); TRAIL.update(dt, cam.position); STREAK.update(dt);
  const rcWrapEl = $('#rcWrap'), rcOn = APP.started && !rcWrapEl.hidden && $('#menu').hidden;
  // with the remote docked at the bottom, shift the view so the drone sits in the open sky above it, not behind the phone
  VIEW.lift = lerp(VIEW.lift || 0, rcOn && VIEW.mode !== 'fpv' ? Math.min(rcWrapEl.offsetHeight * .32, H * (L.cur?.locked ? .17 : .105)) / H : 0, VIEW.blend ? 1 : 1 - Math.exp(-dt * 7));
  const ox = VIEW.sx * W, oy = VIEW.sy * H + VIEW.lift * H * (VIEW.blend ? clamp(VIEW.blend.t * 1.4 - .4, 0, 1) : 1);
  if (!VIEW.dbg && (Math.abs(ox) > .5 || Math.abs(oy) > .5)) cam.setViewOffset(W, H, ox, oy, W, H); else cam.clearViewOffset();
  cam.updateProjectionMatrix();
  // texel-snapped directional shadows (eliminates edge shimmer & popping)
  if (draw.f <= 2 || DAY.moved || ((D.airborne || D.crashed) && draw.f % shadowCadence === 0) || draw.f % 15 === 0) {
    DAY.moved = false;
    const texel = (shadowHalf * 2) / sun.shadow.mapSize.x;
    const sr = Math.round(D.pos.dot(SUN_RIGHT) / texel) * texel;
    const su = Math.round(D.pos.dot(SUN_UP) / texel) * texel;
    const sf = D.pos.dot(SUN_DIR);
    _sunSnap.copy(SUN_RIGHT).multiplyScalar(sr).addScaledVector(SUN_UP, su).addScaledVector(SUN_DIR, sf);
    sun.target.position.copy(_sunSnap);
    sun.position.copy(_sunSnap).addScaledVector(SUN_DIR, 260);
    renderer.shadowMap.needsUpdate = true;
  }
  if (APP.photoReq) { APP.photoReq = false; capturePhoto(W, H); }
  if (D.rec) captureVideoFrame(); else PIPE.release('capture');
  if (rcOn && (!draw.hadRemote || draw.f % (D.airborne ? rcCadence : 8) === 0)) { // live camera feed for the phone on the remote
    fpvCam.aspect = RC_ASPECT; fpvCam.fov = fpvFov(RC_ASPECT); fpvCam.updateProjectionMatrix(); sky.position.copy(fpvCam.position);
    PIL.screen.visible = false; glowUniforms.uPx.value = feed.height / 2;
    PIPE.scene(fpvCam, feed);
    PIL.screen.visible = true;
  }
  draw.hadRemote = rcOn;
  sky.position.copy(cam.position); glowUniforms.uPx.value = glCanvas.height / 2;
  PIPE.look.uTime.value = t % 7 * 61; PIPE.frame(cam);
  if (rcOn) {
    const hand = VIEW.hand ||= { yaw: 0, y: 0, x: 0 }, e = cam.matrixWorld.elements;
    if (VIEW.mode === 'pilot') { const yaw = Math.atan2(e[8], e[10]), up = Math.asin(clamp(-e[9], -1, 1)); hand.yaw += wrapPi(yaw - hand.yaw) * (1 - Math.exp(-dt * 2.6)); hand.x = clamp(wrapPi(yaw - hand.yaw) * W * .42, -150, 150); hand.y = lerp(hand.y, clamp((up - .04) * H * .42, -14, rcWrapEl.offsetHeight * .46), 1 - Math.exp(-dt * 6)); }
    else { hand.x *= Math.exp(-dt * 8); hand.y *= Math.exp(-dt * 8); hand.yaw = Math.atan2(e[8], e[10]); }
    const shift = Math.abs(hand.x) + Math.abs(hand.y) > .4 ? `${hand.x.toFixed(1)}px ${(hand.y + 1.5 * Math.sin(simT * 1.55)).toFixed(1)}px` : ''; if (hand.css !== shift) rcWrapEl.style.translate = hand.css = shift;
    const r = rcWrapEl.getBoundingClientRect(); frameRC(r.width / r.height); updateRC(dt, t);
    RC.screen.material.color.setScalar(renderer.toneMappingExposure / RC.exposure); // the phone shows the picture as the drone's camera exposed it
    PIPE.overlay(rcScene, rcCam, r.left, H - r.bottom, r.width, r.height, RC.exposure);
    placeLabels(r.width, r.height);
  }
  // On the ground a distant aircraft shrinks to a few pixels, so a spotting scope keeps it readable.
  const scope = VIEW.mode === 'pilot' && !D.crashed && cam.position.distanceTo(D.pos) > 15;
  const pipOn = (scope || S.pip && !COACH.active) && W > 900 && H > 510 && APP.started && !APP.paused && VIEW.mode !== 'fpv' && !VIEW.blend && (scope || (renderTier !== 'low' && !rcOn && VIEW.mode !== 'pilot'));
  pipEl.hidden = !pipOn; if (pipOn && pipEl.scope !== scope) { pipEl.scope = scope; pipEl.classList.toggle('scope', scope); pipEl.firstElementChild.textContent = scope ? 'Spotting scope' : 'Drone camera'; }
  if (pipOn) {
    const r = pipEl.getBoundingClientRect(), x = r.left, y = H - r.bottom, w = r.width, h = r.height;
    if (scope) { scopeCam.position.copy(cam.position); scopeCam.lookAt(VIEW.pt.distanceTo(D.pos) < 3 ? D.pos : VIEW.pt); scopeCam.aspect = w / h; scopeCam.fov = clamp(2 * Math.atan(1.05 / cam.position.distanceTo(D.pos)) / DEG, .8, 30); scopeCam.updateProjectionMatrix(); }
    const pipCam = scope ? scopeCam : fpvCam; glowUniforms.uPx.value = h * renderer.getPixelRatio() / 2;
    fpvCam.aspect = w / h; fpvCam.fov = fpvFov(w / h); fpvCam.updateProjectionMatrix();
    sky.position.copy(pipCam.position);
    PIPE.inset(pipCam, x, y, w, h);
  }
  copyAfterResize?.();
  updateHUD(dt);
  if (!$('#mapPanel').hidden && (!draw.nextMap || t >= draw.nextMap)) { drawNav(); draw.nextMap = t + .045; }
  if (!VIEW.clean) drawOverlay(W, H);
  updateTouch(); updateKeybar(); updateAudio(dt); updateMotionUI();
  if (APP.panel === 'controls') updateAxesLive();

}
if (/debug/.test(location.search)) window.__T = { audio: () => AU, apron, tick, update, draw, cam, scene, THREE, D, keys, trees, nearRoad, roads, L, COACH, S, VIEW, MODES, avoidOn, batteryVoltage, flightTimeStr, startLesson, startCoach, startFree, setHudMode, INP: () => INP, STK, COURSE, lessonText: lessonCopy, coachHint: () => rcGhost, coachSay: () => { updateStickCoach.html = ''; updateStickCoach(); return $('#lSay').innerHTML; }, setTod, chooseTod, DAY, FX, TRAIL, poseFold, DR, RACE, GATES, startRace, goPlace, applyQuality, WORLD, CITY, PLACES, wireDist, INTRO, VIEW, UI, OBST, terrainH, sdfObs, renderer, drone, gimbal, pilot, PILOT, RC, rcScene, rcCam, frameRC, setView, sky, APP, PIPE, ENV, MIRROR, HERO, TOD, SKIES, hangSky, applyTod, skyUniforms, sun, hemi, plantTrees, TREES, GROVES };

/* ---------- boot ---------- */
buildRC(); resetDrone(); setView('chase', true); applyHudMode(); applyQuality(); refreshMenu(); chooseTod(S.tod, true);
if (!stillMenu.matches && !softwareGPU) { poseFold(1); DR.dark = true; }
// Link main and controller programs before handing the sticks to the pilot.
$('#bootStatus').textContent = 'Preparing the aircraft…';
await Promise.all([PIPE.compile(scene, cam), PIPE.compile(rcScene, rcCam, PIPE.overlayTarget(2, 2))]);
ENV.now(); MIRROR.take(true);
$('#bootStatus').hidden = true;
$$('#btnStart, #btnFree, #btnRace, #btnShowLessons, #tour, #btnLaunchCoach, #hudChoice, #stickChoice, .launch-nav [data-panel]').forEach(b => b.disabled = false);
window.removeEventListener('error', showBootError);
window.removeEventListener('unhandledrejection', showBootError);
// The website links to app/#lesson=3 so that search engines see one page, not twenty. ?lesson=3 keeps working.
const entry = new URLSearchParams(location.search);
for (const [k, v] of new URLSearchParams(location.hash.slice(1))) entry.set(k, v);
const chosen = LESSONS[Number(entry.get('lesson')) - 1];
if (chosen) withPlace(chosen.place || 'valley', () => startLesson(chosen.id));
else if (entry.get('fly') === 'coach') startCoach();
else if (entry.get('fly') === 'free') { const at = entry.get('place'); if (PLACES[at]) S.place = at; withPlace(S.place, startFree); }
else if (entry.get('fly') === 'race') startRace();
requestAnimationFrame(frame);

