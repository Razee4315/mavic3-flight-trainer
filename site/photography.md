# Launch photography

Two simulator textures began as generated images of mountains and turf. The original prompts and processing notes follow. The site pairs the models with an illustrated alpine backdrop and uses screenshots of the simulator, catalogued in `site/media.py`.

## alpine.webp

The home page layers a render of the aircraft over a separate landscape. The latter was created with the built-in image generator, exported as WebP, and includes neither the drone nor the text. The aircraft and the assembly sequence use our own Blender model.

> Use case: photorealistic-natural. A single, extremely photorealistic, wide landscape 16:9 high-resolution aerial photograph for a premium camera aircraft launch campaign. This is a CLEAN BACKGROUND PLATE ONLY, no graphic design or objects. Far above the Swiss Alps early in the morning in spring. A vast expanse of clean, luminous ice blue sky covering the top 60 to 65 percent of the composition, fading to porcelain white at the horizon, with the faintest feathers of cirrus on the far right. The sun is outside the frame on the upper left. Below, far beneath the camera, a succession of rugged, beautiful craggy high Alpine mountain ridges with glistening ridgelines lightly streaked with snow, cool blue shadows, strata of blue atmospheric haze, low silky white clouds threading between deep valleys, a strong sense of crisp altitude, sunlit mist. A more distinct dramatic foreground mountain face at lower RIGHT, diagonal ridge rising from bottom center toward right edge, sprinklings of bright ice, graphite stone and steel-blue detail. A calm quiet low snowscape in the left bottom corner, broad distant range in the center lower quarter. All mountains are in the bottom 40% of the frame. The left and middle sky are open clean pale air with a fine soft gradient and no notable objects above that horizon, for separate product and type overlays. Gorgeous, fresh and light, high-end professional medium format camera, 65mm lens, naturally detailed, subtle filmic colors, gentle warm sun-kissed tips against blue palette, high dynamic range without dramatic HDR. No lens effects, no visible sun disc, no pure blown white, no aircraft, NO DRONE, no people, birds, structures, text, logo or watermark. Edge-to-edge photography, no border.

## ridge.webp

Made from the panorama below: the two ends joined, the sky cut away along the skyline, sharpened with detail from the picture's own smaller scales, and its painted blue haze reduced. The sky shader relights it for the time of day.

Use case: photorealistic-natural. A photo texture for a 3D flight simulator sky panorama. Generate an extremely wide 3:1 rectangular cylindrical panorama looking straight ahead at eye level from an open, flat airfield toward a distant majestic Alpine mountain range on a clear bright early summer morning. FULL WIDTH LANDSCAPE. The upper 55% is blue sky, with some natural fluffy white clouds and fine streaks of cirrus. Great range of natural vivid yet subtle sky blues, deeper medium blue zenith and hazy light pale blue toward horizon. Then layers of realistic rugged grey craggy mountains with patches of snow and warm sunlight hitting their upper slopes beginning 55% down image, ranging up and down, NO ONE GIANT PEAK, beautiful jagged rocky peaks separated by saddles. Rich detail of the more distant mountains fading into blue haze, layers of densely wooded pine foothills lower down. At y=85% is the perfectly straight level horizon: foothills transition to a distant soft dark green treeline stretching horizontally the entire width across a meadow. Bottom 15% is completely flat empty green grass. Evenly balanced exposure, believable summer daylight coming from behind the viewer on left, no visible sun. No buildings, no people, no trees in foreground, no drones, no objects, no frame, no lettering. Uniform perspective all the way across, to wrap around as a seamless background, left edge and right edge should match. No fisheye or bowed horizon. Deep clarity, realistic panoramic detail.

## leaves.webp and leaves-nr.webp

We modelled oak, ash, birch, spruce, larch and pine foliage one leaf or needle at a time. The first sheet includes the shadows between the leaves and bark painted from height fields. The second holds the surface slopes. For distant trees the simulator renders each of seven forms from eight directions and four elevations.

## grass.webp

Colour corrected to the average of real turf, with broad blotches evened out.

Use case: photorealistic-natural. Square texture map for a realistic 3D simulator. Make one seamless tileable orthographic overhead photograph looking straight down at a patch of natural short mowed grass on an alpine summer recreational field measuring 3 metres square, varied grass blades and clover, a little dried golden thatch amid a rich muted olive meadow green turf. Dense, fine detail, subtle organic variations; healthy green, with the occasional lighter and darker green tuft, somewhat uneven blade lengths, real believable texture. This will be used for the ground material albedo. Very evenly lit diffuse overcast light, no directional shadows, no lines or sports markings, no objects, no stones, no bare dirt, no vignette, no text or borders. Seamlessly repeating all sides, no repeating patterns visible.

## Photographs from Poly Haven (CC0)

- sky-day.webp: kloofendal_48d_partly_cloudy_puresky, upper half
- sky-golden.webp: evening_road_01_puresky, upper half
- sky-dusk.webp: belfast_sunset_puresky, upper half
- asphalt.webp: asphalt_04
- gravel.webp: gravel_floor_02
- pebbles.webp: ganges_river_pebbles

- tiles.webp and tiles-nr.webp use [roof_09](https://polyhaven.com/a/roof_09).
- slate.webp and slate-nr.webp use [roof_slates_02](https://polyhaven.com/a/roof_slates_02).
- planks.webp and planks-nr.webp use [weathered_brown_planks](https://polyhaven.com/a/weathered_brown_planks).
- boards.webp and boards-nr.webp use [weathered_planks](https://polyhaven.com/a/weathered_planks).
- plaster.webp and plaster-nr.webp use [painted_plaster_wall](https://polyhaven.com/a/painted_plaster_wall).
- stone.webp and stone-nr.webp use [castle_wall_slates](https://polyhaven.com/a/castle_wall_slates).

The -nr maps store horizontal and vertical surface slope in red and green and roughness in blue. The shader reconstructs the third component of each normal.

## Houses, shops and streets

We drew the plants, split firewood and decorative window trim in village.webp. We built twelve shops and eight furnished rooms for city-shops.webp, city-windows.webp and city-rooms.webp. The shop depth map helps the view change as the camera passes each entrance. The six layers of city-walls.webp and city-walls-nr.webp combine procedural masonry and roofing with grain and relief from asphalt_04, painted_plaster_wall and gravel_floor_02. The paving in the square uses asphalt_04 for its aggregate, with the joints drawn at street scale.

## People and vehicles

The pilot and pedestrians use CC0 assets from [MakeHuman](https://www.makehumancommunity.org/) via the MPFB add-on for Blender. We used the system asset pack and Margaret Toigo’s CC0 shirts, pants, suits, shoes and hair packs. We modelled accessories, added clothing details and animated the figures for the simulator. The vehicles are original models with textures baked in Blender.
