# 020 - Visual rebuild (owner request, 24 December 2026)

Request: rebuild the 3D assets in headless Blender with full detail and the best quality; excellent shadows,
textures and lighting; no bugs. Work lands on `main`. Untouched backup: `Downloads/GTA 62 Copy 24 December`.

## What changes and what does not
- Changes: meshes, materials, textures, sky, lighting, shadows, post effects.
- Does not change: physics, colliders, car dimensions (`cfg`), AI, routes, controls, missions, prices, content rules.
- Replaces the "flat-shaded low-poly" direction. The warm Queensland palette stays the single source of colour.
- Still one shadow-casting light; shared materials; seeded RNG; fps >= 45 and < 600 draw calls in perfscenes.

## Seams used
- `buildCarGeometry()` feeds player, traffic, police, service and parked cars.
- `bodyGeometry(outfit)` feeds the player and every pedestrian (11 bones, unchanged).
- `houseParts.js`, `townKit.js`, `geom.js paint()` and `materials.js` feed nearly every building.

## Steps (each: build, look at it, test, commit, push)
- [ ] A1 Surface textures: tileable albedo/normal/roughness set, one texture array, applied by surface type
- [ ] A2 Physically based shared materials, sky, image-based light, fog, tone mapping
- [ ] A3 Shadows: soft near shadows + long-range far shadows
- [ ] A4 Ambient occlusion, bloom, quality levels and adaptive resolution
- [ ] B1 Cars + wheels   - [ ] B2 People   - [ ] B3 Trees, shrubs, grass
- [ ] B4 House kit (windows, doors, garage doors, tiled roofs, gutters), suburb houses, 62 Grand Terrace
- [ ] B5 Street furniture, lights, signs   - [ ] B6 Town, downtown, beach, industrial, airport buildings
- [ ] B7 Guns and first-person view   - [ ] B8 Aircraft, farm machinery, animals, bus, van, forklift
- [ ] B9 Clouds and water
- [ ] C Full regression: walk, phase2, drive, phase4, phase5, materials, renderpaths, world, perfscenes

## Baseline (24 Dec, 960x540 headless, uncapped)
6.3 to 13.1 ms/frame over 18 fixed views (`scripts/views.mjs`), 46 to 394 draw calls, 277k to 679k triangles.
