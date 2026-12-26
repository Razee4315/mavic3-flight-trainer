/* ---------- photographed surfaces at real scale ----------
   Two files each: colour, and one that packs the surface slope (red, green) with roughness (blue), so one fetch does the
   work of three. UVs are in metres divided by the tile size: use SURF_TILE[name], so every wall and roof has the same
   sharpness whatever its size. All CC0, sources in site/photography.md. */
const SURF_TILE = { tiles: 4, slate: 3, planks: 1.8, boards: 2, plaster: 2, stone: 2.5 };
const SURF_FILE = {
  tiles: ['./textures/tiles.webp', './textures/tiles-nr.webp'],       // clay and concrete roof tiles
  slate: ['./textures/slate.webp', './textures/slate-nr.webp'],       // split slate or grey shingle
  planks: ['./textures/planks.webp', './textures/planks-nr.webp'],    // brown log siding, boards run along u
  boards: ['./textures/boards.webp', './textures/boards-nr.webp'],    // weathered planks, boards run along u
  plaster: ['./textures/plaster.webp', './textures/plaster-nr.webp'],
  stone: ['./textures/stone.webp', './textures/stone-nr.webp']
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
