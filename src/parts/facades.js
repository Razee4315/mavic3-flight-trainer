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
  const art = { wallMap: { value: stack('./textures/city-walls.webp', true, [130, 122, 112, 255]) }, wallSlope: { value: stack('./textures/city-walls-nr.webp', false, [128, 128, 225, 255]) },
    roomMap: { value: plain('./textures/city-rooms.webp') }, shopMap: { value: plain('./textures/city-shops.webp') }, showMap: { value: plain('./textures/city-windows.webp') } };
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
