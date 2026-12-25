// Weather: clear skies, clouds, rain and thunderstorms that roll in and move on. Everything is driven by three numbers that ease along:
// over (how much of the sky is covered), rain (how hard it falls) and wet (how wet the ground is; it dries slowly afterwards).
// lighting.js greys the sky and dims the sun with `over`, the surface shader darkens and mirrors with `wet` and draws ripples with `rain`.
import * as THREE from 'three';
import { WEATHER as C } from './weatherConfig.js';
import { SURF } from '../art/surfaceMaterial.js';
import { G_STATIC } from '../physics/physicsWorld.js';

const hash = (a, b) => { let h = Math.imul(a + 11, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** What the forecast says for a day and an hour (seeded: every player gets the same week). */
export function forecast(day, hour) {
  const b = Math.floor(hour / C.block); if (day === 1 && hour < C.firstRain) return 'clear';
  if (!C.wet) return hash(day, b) < C.odds.clear + 0.2 ? 'clear' : 'cloudy';
  if (day === 1 && hour < C.firstRain + C.block) return 'rain'; // everybody sees it rain once on the first day
  const r = hash(day, b); return r < C.odds.clear ? 'clear' : r < C.odds.cloudy ? 'cloudy' : r < C.odds.rain ? 'rain' : 'storm';
}

export function createWeather({ scene, lighting, physics, camera, audio, vehicles }) {
  const st = { kind: 'clear', over: 0, rain: 0, wet: 0, flash: 0, roof: 0, auto: false, forced: null, bolts: 0 }, W = physics.world, R = physics.RAPIER;
  const box = C.box, U = { uT: { value: 0 }, uBox: { value: new THREE.Vector3(box[0], box[1], box[0]) }, uCam: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color() }, uA: { value: 0 }, uClear: { value: 0 }, uWind: { value: new THREE.Vector2(C.wind[0], C.wind[1]) } };

  // ---- Falling drops: short lines in a box that travels with the camera, moved entirely by the graphics card ---------------------
  const n = C.drops, base = new Float32Array(n * 6), end = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = hash(i, 1), y = hash(i, 2), z = hash(i, 3); base.set([x, y, z, x, y, z], i * 6); end[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(base, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const drops = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false,
    vertexShader: /* glsl */`
      attribute float end; uniform float uT, uClear; uniform vec3 uBox, uCam; uniform vec2 uWind; varying float vA;
      void main() {
        float k = 0.8 + 0.4 * fract( position.x * 91.7 );
        vec3 v = vec3( uWind.x, -${C.fall.toFixed(1)} * k, uWind.y ), p = position * uBox + v * uT;
        p = mod( p - uCam + uBox * 0.5, uBox ) - uBox * 0.5 + uCam - v * end * ${C.streak.toFixed(3)};
        float d = length( p.xz - uCam.xz ); vA = smoothstep( uClear, uClear + 1.2, d ) * smoothstep( uBox.x * 0.5, uBox.x * 0.3, d ) * ( 1.0 - end * 0.75 );
        gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
      }`,
    fragmentShader: 'varying float vA; uniform vec3 uCol; uniform float uA;\nvoid main() { gl_FragColor = vec4( uCol, vA * uA );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  drops.frustumCulled = false; drops.renderOrder = 21; drops.name = 'rain'; drops.visible = false; scene.add(drops);

  // ---- Splashes on the ground close by -------------------------------------------------------------------------------------------
  const sn = C.splashes, sp = new Float32Array(sn * 3), born = new Float32Array(sn).fill(-9), sg = new THREE.BufferGeometry(), sP = new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage), sB = new THREE.BufferAttribute(born, 1).setUsage(THREE.DynamicDrawUsage); sg.setAttribute('position', sP); sg.setAttribute('born', sB); let sNext = 0, sDebt = 0;
  const splash = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false,
    vertexShader: 'attribute float born; uniform float uT; varying float vK;\nvoid main() { vK = ( uT - born ) / 0.22; vec4 mv = viewMatrix * vec4( position + vec3( 0.0, 0.035, 0.0 ), 1.0 ); gl_Position = projectionMatrix * mv; gl_PointSize = vK > 1.0 || vK < 0.0 ? 0.0 : min( 26.0, ( 60.0 + 70.0 * vK ) / -mv.z ); }',
    fragmentShader: /* glsl */`
      varying float vK; uniform vec3 uCol; uniform float uA;
      void main() { // a tiny crown: a flat arc and two drops thrown up
        vec2 p = gl_PointCoord * 2.0 - 1.0; float up = -p.y, r = length( vec2( p.x, up * 2.6 + 1.6 ) );
        float a = smoothstep( 0.22, 0.0, abs( r - 0.35 - vK * 0.6 ) ) * step( up, -0.25 ) + smoothstep( 0.2, 0.05, length( vec2( abs( p.x ) - vK * 0.7, up + 0.5 - 1.6 * vK * ( 1.0 - vK ) * 1.6 ) ) );
        gl_FragColor = vec4( uCol, min( 1.0, a ) * ( 1.0 - vK ) * uA * 1.6 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); splash.frustumCulled = false; splash.renderOrder = 21; splash.name = 'rain-splash'; splash.visible = false; scene.add(splash);

  // ---- Lightning: a forked line far away, a flash over everything, thunder that arrives later --------------------------------------
  const bg = new THREE.BufferGeometry(), bP = new THREE.BufferAttribute(new Float32Array(3 * 160), 3).setUsage(THREE.DynamicDrawUsage); bg.setAttribute('position', bP); bg.setDrawRange(0, 0);
  const bolt = new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ color: new THREE.Color(5, 5.6, 7), fog: false, transparent: true })); bolt.frustumCulled = false; bolt.visible = false; bolt.name = 'lightning'; scene.add(bolt);
  let boltT = 0, nextBolt = 6; const thunder = [];
  function strike(far = 350 + Math.random() * 700) {
    const c = camera.position, a = Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]) + Math.PI + (Math.random() - 0.5) * 1.5, ox = c.x + Math.sin(a) * far, oz = c.z + Math.cos(a) * far, y0 = c.y + 260 + far * 0.15; let k = 0;
    const seg = (x0, y0, z0, x1, y1, z1) => { if (k < 158) { bP.setXYZ(k++, x0, y0, z0); bP.setXYZ(k++, x1, y1, z1); } };
    const run = (x, y, z, to, wide, depth) => { const steps = 16 >> depth; const drop = (y - to) / steps; for (let i = 0; i < steps; i++) { const nx = x + (Math.random() - 0.5) * wide, nz = z + (Math.random() - 0.5) * wide, ny = y - drop; seg(x, y, z, nx, ny, nz); if (depth < 2 && Math.random() < 0.22) run(nx, ny, nz, ny - (ny - to) * (0.3 + Math.random() * 0.4), wide * 1.2, depth + 1); x = nx; y = ny; z = nz; } };
    run(ox, y0, oz, c.y - 20, 34, 0); bg.setDrawRange(0, k); bP.needsUpdate = true; bolt.visible = true; boltT = 0.2; st.flash = 1; st.bolts++; thunder.push({ t: far / 343 * 0.55, near: 1 - Math.min(1, far / 1200) });
  }

  // ---- Sound: rain is shaped noise, duller under a roof; thunder is a long low rumble with a crack when it is close -----------------
  let snd = null;
  function sound() {
    if (snd || !audio.ctx || !audio.master) return snd; const ctx = audio.ctx, buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = buf.getChannelData(0); let s = 4242; for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x7fffffff) * 2 - 1; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000; const gain = ctx.createGain(); gain.gain.value = 0; src.connect(hp); hp.connect(lp); lp.connect(gain); gain.connect(audio.master); src.start(); return (snd = { ctx, buf, lp, hp, gain });
  }
  function rumble(near) {
    const a = sound(); if (!a) return; const { ctx, buf } = a, t = ctx.currentTime, src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf; src.loop = true; src.playbackRate.value = 0.35 + near * 0.2; lp.type = 'lowpass'; lp.frequency.setValueAtTime(260 + near * 1800, t); lp.frequency.exponentialRampToValueAtTime(70, t + 1.4);
    const v = 0.5 + near * 0.7; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.05 + (1 - near) * 0.5); for (let k = 0; k < 4; k++) g.gain.linearRampToValueAtTime(v * (0.75 - k * 0.16) * (0.6 + Math.random() * 0.7), t + 0.9 + k * 0.7); g.gain.linearRampToValueAtTime(0, t + 4.6); src.connect(lp); lp.connect(g); g.connect(audio.master); src.start(); src.stop(t + 4.8);
  }

  let roofT = 0, time = 0; const ray = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }), grey = new THREE.Color();
  return {
    st, forecast, strike, drops, splash, surface: SURF,
    /** A kind from weatherConfig, now (instant) or rolling in; null = follow the forecast again. */
    set(kind, instant = false) { st.forced = kind; if (kind) st.kind = kind; if (instant) { const k = C.kinds[st.kind]; st.over = k.over; st.rain = k.rain; st.wet = k.rain > 0.05 ? 1 : 0; lighting.setWeather(st.over, st.rain); } },
    /** clock: { hour, day, running }; away: a place with its own sky (Dubai): always clear. */
    update(dt, { clock, away = false, inCar = false } = {}) {
      if (st.forced) st.kind = st.forced; else st.kind = st.auto && clock?.running && !away ? forecast(clock.day, clock.hour) : 'clear';
      const k = C.kinds[away ? 'clear' : st.kind], ease = (a, b, per) => a + Math.max(-dt / per, Math.min(dt / per, b - a)); if (away) { st.over = st.rain = st.wet = 0; }
      st.over = ease(st.over, k.over, C.clouds); st.rain = ease(st.rain, st.over > 0.55 ? k.rain : 0, C.start); st.wet = ease(st.wet, st.rain > 0.05 ? 1 : 0, st.rain > 0.05 ? C.soak : C.dry); st.flash = Math.max(0, st.flash - dt * 4.5);
      lighting.setWeather(st.over, st.rain, st.flash * (0.6 + 0.4 * Math.sin(time * 90))); time += dt; U.uT.value = time % 4096;
      const c = camera.position; if (st.rain > 0.02 && (roofT -= dt) <= 0) { roofT = 0.25; ray.origin.x = c.x; ray.origin.y = c.y + 0.3; ray.origin.z = c.z; st.roof = W.castRay(ray, 26, true, undefined, G_STATIC) ? 1 : 0; }
      const inside = lighting.indoors ? 1 : 0, show = st.rain > 0.02 && !inside; drops.visible = splash.visible = show; SURF.uWet.value = st.wet * (1 - inside); SURF.uRain.value = st.rain * (1 - inside); vehicles.wet = st.wet; SURF.uWind.value = 1 + st.rain * 1.9 + st.over * 0.4; // trees and grass toss about
      if (show) {
        U.uCam.value.copy(c); U.uClear.value += ((st.roof ? 5 : inCar ? 1.5 : 0) - U.uClear.value) * Math.min(1, dt * 6); grey.copy(lighting.hemi.color).multiplyScalar(0.55 + lighting.hemi.intensity * 0.35); U.uCol.value.copy(grey); U.uA.value = st.rain * C.alpha; g.setDrawRange(0, Math.round(n * (0.35 + 0.65 * st.rain)) * 2);
        sDebt += dt * sn * 4 * st.rain; while (sDebt > 1) { sDebt--; const a = Math.random() * 6.283, r = 1.5 + Math.sqrt(Math.random()) * 15, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r; if (st.roof && r < 6) continue; sP.setXYZ(sNext, x, physics.groundAt(x, z) + 0.05, z); born[sNext] = U.uT.value; sNext = (sNext + 1) % sn; } sP.needsUpdate = sB.needsUpdate = true;
      }
      if (boltT > 0) { boltT -= dt; bolt.material.opacity = Math.random() < 0.7 ? 1 : 0.25; if (boltT <= 0) bolt.visible = false; }
      if (k.storm && st.rain > 0.5 && (nextBolt -= dt) <= 0) { nextBolt = C.boltEvery[0] + Math.random() * (C.boltEvery[1] - C.boltEvery[0]); strike(); }
      for (let i = thunder.length - 1; i >= 0; i--) if ((thunder[i].t -= dt) <= 0) { rumble(thunder[i].near); thunder.splice(i, 1); }
      const a = st.rain > 0.01 || snd ? sound() : null; if (a) { const t = a.ctx.currentTime, shut = inside || st.roof || inCar; a.gain.gain.setTargetAtTime(st.rain * (shut ? 0.075 : 0.11), t, 0.25); a.lp.frequency.setTargetAtTime(inside ? 900 : shut ? 1900 : 7500, t, 0.25); a.hp.frequency.setTargetAtTime(shut ? 120 : 500, t, 0.25); }
    },
  };
}
