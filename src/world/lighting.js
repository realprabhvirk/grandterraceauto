// Lighting rig: one warm sun (the ONLY shadow caster: a SunLight whose two shadow ranges are fitted to
// the view, sharp near you and softer far away), light probes baked from the sky for ambient light and
// reflections, a faint hemisphere fill, sun-tinted distance haze and the sky itself. setDusk() blends
// from late afternoon to dusk.
import { WEATHER } from './weatherConfig.js';
import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { PALETTE } from '../art/palette.js';
import { setGlow } from '../art/materials.js';
import { SURF } from '../art/surfaceMaterial.js';
import { VIEW } from '../render/viewRange.js';
import { createSky, createSkyProbes } from './sky.js';

const SHADOW_SIZE = 2048;    // per range
const SHADOW_RANGE_MAX = 520; // looking down from high up

const C = (hex) => new THREE.Color(hex);
const S = PALETTE.sky, L = PALETTE.light;

const PRESETS = {
  afternoon: {
    sun: C(L.sun), sunI: 5.2, elev: 27, azim: 250,
    hemiSky: C(L.hemiSky), hemiGround: C(L.hemiGround), hemiI: 0.55, envI: 0.85,
    fog: C(PALETTE.fog), fogNear: 90, fogFar: 700, sunFog: 0.28,
    zenith: C(S.zenith), mid: C(S.mid), horizon: C(S.horizon), ground: C(S.groundLit), cloudLit: C(S.cloudLit), cloudDark: C(S.cloudDark),
    exposure: 1.0, night: 0, disc: 1,
  },
  dusk: {
    sun: C(L.sunDusk), sunI: 1.5, elev: 5, azim: 262,
    hemiSky: C(L.hemiSkyDusk), hemiGround: C(L.hemiGroundDusk), hemiI: 0.4, envI: 1.0,
    fog: C(PALETTE.fogDusk), fogNear: 70, fogFar: 520, sunFog: 0.3,
    zenith: C(S.duskZenith), mid: C(S.duskMid), horizon: C(S.duskHorizon), ground: C(S.duskGroundLit), cloudLit: C(S.duskCloudLit), cloudDark: C(S.duskCloudDark),
    exposure: 1.0, night: 1, disc: 0.8,
  },
};

// The whole day (day clock, story/clock.js): hour -> what changes against the two hand-tuned presets above. The sun hands over to the
// moon while both are dark. setDusk() still gives exactly afternoon (0) and dusk (1).
const A = PRESETS.afternoon, D = PRESETS.dusk;
const NIGHT = { ...D, sun: C('#8fa9dc'), sunI: 1.9, elev: 46, azim: 205, hemiSky: C('#5a74ac'), hemiGround: C('#2c3650'), hemiI: 1.15, envI: 1.7, fog: C('#22304e'), fogNear: 70, fogFar: 520, sunFog: 0.05, zenith: C('#0a1228'), mid: C('#172548'), horizon: C('#2c3f66'), ground: C('#232d40'), cloudLit: C('#41527a'), cloudDark: C('#121a2c'), night: 1, disc: 0.12 };
const KEYS = [
  [0, NIGHT], [4.6, { ...NIGHT, elev: 30, azim: 240 }], [5.3, { ...NIGHT, sunI: 0, elev: 20, azim: 246, horizon: C('#4a4a6a'), mid: C('#1c2748') }], [5.35, { ...D, sunI: 0, elev: 1, azim: 96, night: 0.9, disc: 0 }],
  [6.2, { ...D, sun: C('#ffb489'), sunI: 1.9, elev: 5, azim: 100, night: 0.5, zenith: C('#4a6aa0'), mid: C('#c79a9a'), horizon: C('#ffc79a'), fog: C('#e2bfa8'), hemiSky: C('#a8b4d0'), cloudLit: C('#ffd2b0'), cloudDark: C('#8a86a0'), fogFar: 580 }],
  [7.6, { ...A, sun: C('#ffe0b4'), sunI: 4.2, elev: 21, azim: 112, zenith: C('#3f7fc4'), mid: C('#8fbbe0'), horizon: C('#f0dfc4'), fog: C('#dcdccf') }],
  [11, { ...A, sun: C('#fff1d8'), sunI: 5.4, elev: 56, azim: 150, zenith: C('#2f74c4'), mid: C('#79b2e2'), horizon: C('#cfe2ea'), fog: C('#cfdadb'), hemiI: 0.62, sunFog: 0.14 }],
  [13.5, { ...A, sun: C('#fff1d8'), sunI: 5.5, elev: 60, azim: 200, zenith: C('#2f74c4'), mid: C('#79b2e2'), horizon: C('#cfe2ea'), fog: C('#cfdadb'), hemiI: 0.62, sunFog: 0.14 }],
  [16, A], [18, { ...A, sun: C('#ffb06a'), sunI: 3.9, elev: 12, azim: 256, zenith: C('#3c6fae'), mid: C('#c2ae9e'), horizon: C('#ffc88e'), fog: C('#e8c8a2'), night: 0.15 }],
  [19, D], [19.8, { ...D, sunI: 0, elev: 0.5, azim: 266, night: 1, disc: 0 }], [19.85, { ...NIGHT, sunI: 0, elev: 24, azim: 120, zenith: C('#101a38'), mid: C('#2a2f56'), horizon: C('#5a4668') }], [21, { ...NIGHT, elev: 34, azim: 150 }], [24, NIGHT],
];
/** How dark it is for lamps, windows and headlights: 0 day, 1 night. */
export const duskAt = (h) => { const r = (a, b) => Math.min(1, Math.max(0, (h - a) / (b - a))); return h < 12 ? 1 - r(5.6, 6.6) : r(18, 19); };

export function createLighting(scene, renderer) {
  const sun = new SunLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 150;
  sun.shadow.bias = -0.00012;
  sun.shadow.normalBias = 0.06;
  sun.shadow.radius = 2.2;
  scene.add(sun);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(hemi);
  scene.fog = new THREE.Fog(0xffffff, 100, 500);

  const dome = createSky(), sky = dome.mesh, U = dome.uniforms;
  const probes = createSkyProbes(renderer, dome), dayProbes = createSkyProbes(renderer, dome, 36), wetProbes = createSkyProbes(renderer, dome, 8); // one per 40 minutes, baked when first needed
  scene.add(sky);

  const tmp = new THREE.Color(), sunDir = new THREE.Vector3();
  let api = null; const SHADE = new THREE.Color('#b9bfc4'); const setRoom = () => { hemi.color.copy(skyC).lerp(ROOM[0], inside * 0.9); hemi.groundColor.copy(gndC).lerp(ROOM[1], inside * 0.9); hemi.intensity = baseHemi + (2.75 - baseHemi) * inside + flash * 5 * (1 - inside); scene.environmentIntensity = baseEnv * (1 - 0.4 * inside); }; let over = 0, rain = 0, flash = 0; const G = new THREE.Color(), GREY = [new THREE.Color('#9aa3a8'), new THREE.Color('#1a212c')];
  const setFog = () => { const k = (api?.fogK ?? 1) * (1 - rain * WEATHER.farther); scene.fog.far = fogFar * k * (1 + 0.95 * VIEW.air); scene.fog.near = 90 * k + 130 * VIEW.air; }; // every path to the haze goes through here
  let dusk = 0, target = 0, probe = -1, hour = null, fogFar = 700, inside = 0; const skyC = new THREE.Color(), gndC = new THREE.Color(), ROOM = [new THREE.Color('#d9ccb8'), new THREE.Color('#cbc2b4')]; let baseEnv = 1, baseHemi = 1;

  /** Everything that follows the clock, for blend f. */
  function sample(f, a = PRESETS.afternoon, b = PRESETS.dusk, dark = f) {
    const mix = (out, k) => out.copy(a[k]).lerp(b[k], f);
    const n = (k) => a[k] + (b[k] - a[k]) * f;
    mix(sun.color, 'sun'); sun.intensity = n('sunI');
    mix(hemi.color, 'hemiSky'); mix(hemi.groundColor, 'hemiGround'); hemi.intensity = n('hemiI');
    mix(scene.fog.color, 'fog'); 
    const el = THREE.MathUtils.degToRad(n('elev')), az = THREE.MathUtils.degToRad(n('azim'));
    sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    mix(U.uZenith.value, 'zenith'); mix(U.uMid.value, 'mid'); mix(U.uHorizon.value, 'horizon');
    mix(U.uGround.value, 'ground'); mix(U.uCloudLit.value, 'cloudLit'); mix(U.uCloudDark.value, 'cloudDark');
    renderer.toneMappingExposure = n('exposure');
    if (over > 0.001) { // clouds: grey instead of blue, hardly any sun, soft light from everywhere
      G.copy(GREY[0]).lerp(GREY[1], dark); const g = (c, k, amount) => c.lerp(tmp.copy(G).multiplyScalar(k), over * amount); g(U.uZenith.value, 0.62, 0.92); g(U.uMid.value, 0.74, 0.92); g(U.uHorizon.value, 0.92, 0.88); g(U.uCloudLit.value, 0.98, 0.86); g(U.uCloudDark.value, 0.42, 0.86); g(U.uGround.value, 0.5, 0.6); g(scene.fog.color, 0.86, 0.88); g(hemi.color, 1.15, 0.8); g(hemi.groundColor, 0.6, 0.6);
      sun.intensity *= 1 - 0.88 * over; hemi.intensity *= 1 + 0.55 * over * (1 - dark);
    }
    U.uOver.value = over; U.uFog.value.copy(scene.fog.color);
    U.uSunCol.value.copy(sun.color).multiplyScalar(1 - 0.93 * over);
    U.uSunDir.value.copy(sunDir);
    U.uNight.value = Math.max(0, (n('night') - 0.55) / 0.45);
    U.uDisc.value = n('disc') * (1 - over);
    SURF.uSunDir.value.copy(sunDir);
    SURF.uSunFog.value.copy(tmp.copy(sun.color).multiplyScalar(n('sunFog') * (1 - 0.95 * over)));
    SURF.uRoomSky.value.copy(hemi.color).lerp(sun.color, 0.35).multiplyScalar(0.12 + 1.15 * (1 - dark)); // rooms behind windows
    SURF.uRoomLamp.value = Math.min(1, Math.max(0, (dark - 0.25) / 0.5)); fogFar = n('fogFar'); setFog();
    scene.environmentIntensity = baseEnv = n('envI') * (1 - 0.22 * over); hemi.color.lerp(SHADE, 0.3); skyC.copy(hemi.color); gndC.copy(hemi.groundColor); baseHemi = hemi.intensity; setRoom();
  }
  function apply(f) {
    const i = Math.round(f * probes.STEPS);
    if (i !== probe) {
      if (!probes.has(i)) { sample(i / probes.STEPS); probes.get(i); }
      probe = i;
      scene.environment = probes.get(i);
    }
    sample(f);
    sun.position.copy(sunDir).multiplyScalar(100);
    setGlow(f);
  }
  /** Time of day in hours (0-24). */
  function sampleHour(h) { let i = 1; while (i < KEYS.length - 1 && KEYS[i][0] < h) i++; const [h0, a] = KEYS[i - 1], [h1, b] = KEYS[i]; sample(Math.min(1, Math.max(0, (h - h0) / (h1 - h0))), a, b, duskAt(h)); }
  /** Light baked from an overcast sky (every three hours of the day is enough for grey). */
  function cloudProbe(h) { const i = Math.round(h / 24 * wetProbes.STEPS) % wetProbes.STEPS; if (probe === 200 + i) return; if (!wetProbes.has(i)) { const o = over; over = 1; sampleHour(i / wetProbes.STEPS * 24); wetProbes.get(i); over = o; } probe = 200 + i; scene.environment = wetProbes.get(i); }
  function applyHour(h) {
    if (over > 0.55) { cloudProbe(h); sampleHour(h); sun.position.copy(sunDir).multiplyScalar(100); dusk = target = duskAt(h); setGlow(Math.max(dusk, over * 0.42)); return; }
    const i = Math.round(h / 24 * dayProbes.STEPS) % dayProbes.STEPS; if (probe !== 100 + i) { if (!dayProbes.has(i)) { sampleHour(i / dayProbes.STEPS * 24); dayProbes.get(i); } probe = 100 + i; scene.environment = dayProbes.get(i); }
    sampleHour(h); sun.position.copy(sunDir).multiplyScalar(100); dusk = target = duskAt(h); setGlow(dusk);
  }
  apply(0);

  return (api = {
    sun, hemi, sky, skyUniforms: U,
    shadowRange: 150, // metres from the camera at street level (picture quality sets it)
    get environment() { return scene.environment; },
    get dusk() { return dusk; },
    get target() { return target; },
    /** Set by the day clock: N then skips to morning or night instead of holding one light. */
    onToggle: null, indoors: false, fogK: 1, // fogK: how much clearer the air is somewhere else
    get hour() { return hour; },
    toggleDusk() { if (this.onToggle?.()) return; target = target > 0.5 ? 0 : 1; hour = null; },
    /** Hold one light (tests, photographs): the day clock lets go. */
    setDusk(f) { hour = null; dusk = target = f; apply(f); },
    /** Weather (weather.js): cloud cover, rain and the light of a lightning flash, each 0..1. */
    get over() { return over; },
    setWeather(o, r, f = 0) { flash = f; U.uFlash.value = f; if (Math.abs(o - over) < 0.002 && Math.abs(r - rain) < 0.002) { over = o; rain = r; return; } over = o; rain = r; if (hour === null) apply(dusk); else applyHour(hour); },
    setHour(h) { hour = ((h % 24) + 24) % 24; applyHour(hour); },
    /** Ease the time of day; keep the sky centred on the camera and the shadow range right for its height. */
    update(dt, focus, cameraPos) {
      if (hour === null && Math.abs(target - dusk) > 1e-3) {
        dusk += Math.sign(target - dusk) * Math.min(Math.abs(target - dusk), dt * 0.5);
        apply(dusk);
      }
      // Indoors the blue of the sky does not come through the ceiling: neutral room light instead.
      inside += ((this.indoors ? 1 : 0) - inside) * Math.min(1, dt * 4); setRoom();
      setFog();
      const high = Math.max(0, cameraPos.y - focus.y - 14);
      sun.shadow.camera.far = Math.min(SHADOW_RANGE_MAX, this.shadowRange + high * 3); VIEW.shadow = sun.shadow.camera.far;
      SURF.uTime.value = (SURF.uTime.value + dt) % 3600;
      sky.position.copy(cameraPos);
    },
  });
}
