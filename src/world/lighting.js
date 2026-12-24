// Lighting rig: one warm sun (the ONLY shadow caster: a SunLight whose two shadow ranges are fitted to
// the view, sharp near you and softer far away), light probes baked from the sky for ambient light and
// reflections, a faint hemisphere fill, sun-tinted distance haze and the sky itself. setDusk() blends
// from late afternoon to dusk.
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
  const probes = createSkyProbes(renderer, dome);
  scene.add(sky);

  const tmp = new THREE.Color(), sunDir = new THREE.Vector3();
  let dusk = 0, target = 0, probe = -1;

  /** Everything that follows the clock, for blend f. */
  function sample(f) {
    const a = PRESETS.afternoon, b = PRESETS.dusk;
    const mix = (out, k) => out.copy(a[k]).lerp(b[k], f);
    const n = (k) => a[k] + (b[k] - a[k]) * f;
    mix(sun.color, 'sun'); sun.intensity = n('sunI');
    mix(hemi.color, 'hemiSky'); mix(hemi.groundColor, 'hemiGround'); hemi.intensity = n('hemiI');
    mix(scene.fog.color, 'fog'); scene.fog.near = n('fogNear'); scene.fog.far = n('fogFar');
    renderer.toneMappingExposure = n('exposure');
    const el = THREE.MathUtils.degToRad(n('elev')), az = THREE.MathUtils.degToRad(n('azim'));
    sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    mix(U.uZenith.value, 'zenith'); mix(U.uMid.value, 'mid'); mix(U.uHorizon.value, 'horizon');
    mix(U.uGround.value, 'ground'); mix(U.uCloudLit.value, 'cloudLit'); mix(U.uCloudDark.value, 'cloudDark');
    U.uFog.value.copy(scene.fog.color);
    U.uSunCol.value.copy(sun.color);
    U.uSunDir.value.copy(sunDir);
    U.uNight.value = Math.max(0, (n('night') - 0.55) / 0.45);
    U.uDisc.value = n('disc');
    SURF.uSunDir.value.copy(sunDir);
    SURF.uSunFog.value.copy(tmp.copy(sun.color).multiplyScalar(n('sunFog')));
    SURF.uRoomSky.value.copy(hemi.color).lerp(sun.color, 0.35).multiplyScalar(0.12 + 1.15 * (1 - f)); // rooms behind windows
    SURF.uRoomLamp.value = Math.min(1, Math.max(0, (f - 0.25) / 0.5));
    scene.environmentIntensity = n('envI');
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
  apply(0);

  return {
    sun, hemi, sky, skyUniforms: U,
    shadowRange: 150, // metres from the camera at street level (picture quality sets it)
    get environment() { return scene.environment; },
    get dusk() { return dusk; },
    get target() { return target; },
    toggleDusk() { target = target > 0.5 ? 0 : 1; },
    setDusk(f) { dusk = target = f; apply(f); },
    /** Ease the time of day; keep the sky centred on the camera and the shadow range right for its height. */
    update(dt, focus, cameraPos) {
      if (Math.abs(target - dusk) > 1e-3) {
        dusk += Math.sign(target - dusk) * Math.min(Math.abs(target - dusk), dt * 0.5);
        apply(dusk);
      }
      const base = PRESETS.afternoon.fogFar + (PRESETS.dusk.fogFar - PRESETS.afternoon.fogFar) * dusk; scene.fog.far = base * (1 + 0.95 * VIEW.air); scene.fog.near = 90 + 130 * VIEW.air;
      const high = Math.max(0, cameraPos.y - focus.y - 14);
      sun.shadow.camera.far = Math.min(SHADOW_RANGE_MAX, this.shadowRange + high * 3);
      SURF.uTime.value = (SURF.uTime.value + dt) % 3600;
      sky.position.copy(cameraPos);
    },
  };
}
