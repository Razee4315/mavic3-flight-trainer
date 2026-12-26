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
