// Polair: from three stars a police helicopter circles over you. It sees over walls, so the stars do not start to fade while it has you in
// view: get under a roof or a bridge, or shoot it down. At night its searchlight follows you; from four stars the crew shoots.
import * as THREE from 'three';
import { lodMesh } from '../world/scatter.js';
import { MAT } from '../art/materials.js';
import { modelMeta } from '../art/assets.js';
import { G_CAR, groups, GROUP } from '../physics/physicsWorld.js';

export const POLAIR = {
  stars: 3, shootStars: 4, start: 420, orbit: 30, high: 32, v: 40, accel: 12, turn: 1.4, hp: 260, again: 45, // m; m/s; damage points; s before another one comes
  gun: 'rifle', burst: [4, 0.22, 3.4], range: 95, look: 0.3, light: { radius: 5.2, power: 85, lag: 2.6 }, colours: { base: '#f3f3ee', tail: '#2456a8' },
};
const STATIC_ONLY = groups(GROUP.PLAYER, GROUP.STATIC), clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Bright at the lamp, gone before the ground. */
function cone() {
  const g = new THREE.CylinderGeometry(0.16, 1, 1, 32, 10, true).translate(0, -0.5, 0), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.fill(Math.pow(Math.max(0, 1 + p.getY(i)), 1.7) + 0.015, i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}

export function createPoliceHeli({ scene, physics, world, controls, wanted, copGuns, puffs, booms = null, audio, lampLight, lighting, combat }) {
  const C = POLAIR, W = physics.world, R = physics.RAPIER, meta = modelMeta('heli') || {}, FAR = [60, 220], T = world.terrain, st = { on: false, sees: false, rpm: 1, hp: C.hp, dead: false, deadT: 0, wait: 0, shots: 0, fell: false, spin: 0 };
  const g = new THREE.Group(); g.name = 'police-heli'; g.visible = false; const hull = lodMesh('heli', C.colours, MAT.solid, FAR), glass = lodMesh('heli.glass', C.colours, MAT.glass, FAR), rotor = lodMesh('heli.rotor', C.colours, MAT.solid, FAR), tail = lodMesh('heli.tailrotor', C.colours, MAT.solid, FAR);
  glass.castShadow = false; glass.renderOrder = 3; rotor.position.set(...(meta.rotor || [0, 3.6, 0])); tail.position.set(...(meta.tail || [0.25, 3.1, -7.2])); g.add(hull, glass, rotor, tail);
  const lamps = [['#ff2a22', -0.75], ['#2a5cff', 0.75]].map(([c, x]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3) })); m.position.set(x, 0.62, 1.2); g.add(m); return m; }); scene.add(g);
  const body = W.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -300, 0)), col = W.createCollider(R.ColliderDesc.cuboid(1.2, 1.3, 3.4).setTranslation(0, 1.5, 0.6).setCollisionGroups(G_CAR), body); body.setEnabled(false); physics.tag?.(col, 'police heli', 'polair');
  // The beam: a faint cone and a bright spot on the ground.
  const beam = new THREE.Mesh(cone(), new THREE.MeshBasicMaterial({ color: '#dfe9ff', vertexColors: true, transparent: true, opacity: 0.17, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false })); beam.visible = false; beam.renderOrder = 6; beam.name = 'searchlight'; scene.add(beam);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#cfdcff', map: MAT.pool.map, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 })); spot.visible = false; spot.renderOrder = 5; scene.add(spot);
  const pos = new THREE.Vector3(), vel = new THREE.Vector3(), aim = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), from = new THREE.Vector3(), q = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0); let yaw = 0, ang = 0, tx = 0, tz = 0, lookT = 0, gunT = 3, left = 0, smokeT = 0, blink = 0, snd = null;

  function sound(vol, near) {
    const ctx = audio.ctx, m = audio.master; if (!ctx || !m || (!snd && vol <= 0)) return;
    if (!snd) { const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.03 * (Math.random() * 2 - 1)) / 1.03; const chop = Math.pow(Math.abs(Math.sin(Math.PI * 11 * i / ctx.sampleRate)), 6); d[i] = l * 5 * (0.25 + 1.3 * chop); } const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; const v = ctx.createGain(); v.gain.value = 0; s.connect(f); f.connect(v); v.connect(m); s.start(); snd = { f, v }; }
    snd.v.gain.setTargetAtTime(vol, ctx.currentTime, 0.15); snd.f.frequency.setTargetAtTime(280 + near * 900, ctx.currentTime, 0.2);
  }
  const heli = { col, g, pos, target: { hit(n, src, by) { if (st.dead || !st.on) return; st.hp -= n; if (by === 'player') world.crimes?.report('policeDamage', pos, { alwaysKnown: true, minStars: 4 }); if (st.hp <= 0) { st.dead = true; st.deadT = 0; st.fell = false; st.spin = Math.random() < 0.5 ? 3 : -3; hull.material = MAT.wreck; st.sees = false; } } } };
  function hide() { st.on = false; st.sees = false; g.visible = beam.visible = spot.visible = false; body.setEnabled(false); lampLight.beam = null; hull.material = MAT.solid; sound(0, 0); }
  function arrive(p) { const k = Math.random() * 6.283; pos.set(p.x + Math.sin(k) * C.start, 0, p.z + Math.cos(k) * C.start); pos.y = Math.max(T.getHeight(pos.x, pos.z), p.y) + 70; vel.set(0, 0, 0); yaw = k + Math.PI; st.on = true; st.dead = false; st.hp = C.hp; st.rpm = 1; tx = tz = 0; g.visible = true; body.setEnabled(true); hull.material = MAT.solid; aim.set(p.x, p.y, p.z); gunT = 4; }

  return {
    st, heli, beam, spot, POLAIR, hide, get on() { return st.on; }, get sees() { return st.on && !st.dead && st.sees; },
    update(dt, real) {
      const p = controls.focus(), want = wanted.stars >= C.stars && !controls.plane && p.x < 4000 && !combat.ko; st.wait = Math.max(0, st.wait - dt);
      if (!st.on) { if (want && st.wait <= 0) arrive(p); else return; } if (dt <= 0) return;
      const ground = T.getHeight(pos.x, pos.z), dist = pos.distanceTo(p);
      if (st.dead) {
        st.deadT += dt; if (!st.fell) { vel.multiplyScalar(Math.exp(-dt * 0.4)); vel.y -= 11 * dt; pos.addScaledVector(vel, dt); yaw += st.spin * dt; tz += dt * 0.35; const hit = W.castRay(new R.Ray({ x: pos.x, y: pos.y + 6, z: pos.z }, { x: 0, y: -1, z: 0 }), 7, true, undefined, STATIC_ONLY); if (hit || pos.y < ground + 0.3) { st.fell = true; pos.y = Math.max(ground, hit ? pos.y + 6 - hit.timeOfImpact : 0); tx = 0.06; tz = 0.2; puffs?.blast(pos, 7); booms?.(pos, 9); audio.crash?.(1); } }
        if ((smokeT -= dt) <= 0 && st.deadT < 40) { smokeT = 0.07; a.set(pos.x, pos.y + 2, pos.z); puffs?.smoke(a, true, 1.7); puffs?.flame(a, 1.3); } st.rpm *= Math.exp(-dt * 0.5); beam.visible = spot.visible = false; lampLight.beam = null; sound(st.fell ? 0 : 0.2, 0.5); if (st.deadT > 50 && dist > 120 || st.deadT > 120) { hide(); st.wait = C.again; }
      } else {
        const leave = !want, R0 = leave ? 900 : C.orbit; ang += dt * (C.v * 0.42 / C.orbit); const gx = p.x + Math.cos(ang) * R0, gz = p.z + Math.sin(ang) * R0;
        const roof = W.castRay(new R.Ray({ x: pos.x + vel.x * 0.8, y: pos.y + 30, z: pos.z + vel.z * 0.8 }, { x: 0, y: -1, z: 0 }), 160, true, undefined, STATIC_ONLY), top = roof ? Math.max(ground, pos.y + 30 - roof.timeOfImpact) : ground, gy = Math.max(top + 12, p.y + C.high + (leave ? 60 : 0));
        a.set(gx - pos.x, 0, gz - pos.z); const l = a.length() || 1; a.multiplyScalar(Math.min(C.v, l * 0.8) / l); a.y = clamp((gy - pos.y) * 0.9, -9, 16); b.copy(a).sub(vel); const m = b.length(), am = C.accel * dt; if (m > am) b.multiplyScalar(am / m); vel.add(b); pos.addScaledVector(vel, dt); if (pos.y < ground + 6) { pos.y = ground + 6; vel.y = Math.max(0, vel.y); }
        const face = leave || dist > 90 ? Math.atan2(vel.x, vel.z) : Math.atan2(p.x - pos.x, p.z - pos.z); let dy = face - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += clamp(dy, -C.turn * dt, C.turn * dt); const s = Math.sin(yaw), c = Math.cos(yaw), k = Math.min(1, dt * 2.5); tx += (clamp((vel.x * s + vel.z * c) * 0.008, -0.2, 0.32) - tx) * k; tz += (clamp(-(vel.x * c - vel.z * s) * 0.011, -0.32, 0.32) - tz) * k;
        if (leave && dist > 520) { hide(); return; }
        from.set(0, 0.55, 3.1).applyQuaternion(q.setFromEuler(g.rotation)).add(pos); if ((lookT -= dt) <= 0) { lookT = C.look; a.set(p.x, p.y + 1.1, p.z).sub(from); const d = a.length(); a.divideScalar(d); const h = W.castRay(new R.Ray(from, a), d, true, undefined, STATIC_ONLY); st.sees = !leave && d < 170 && (!h || h.timeOfImpact > d - 1.2); }
        if (!leave && wanted.stars >= C.shootStars && st.sees && dist < C.range) { if ((gunT -= dt) <= 0) { if (left <= 0) left = C.burst[0]; if (copGuns.fireFrom(C.gun, from, 'polair')) st.shots++; left--; gunT = left > 0 ? C.burst[1] : C.burst[2]; } }
        // Searchlight
        const night = lighting.dusk > 0.35 && !leave && dist < 140, L = C.light; aim.x += (p.x - aim.x) * Math.min(1, dt * L.lag); aim.z += (p.z - aim.z) * Math.min(1, dt * L.lag); aim.y = T.getHeight(aim.x, aim.z);
        beam.visible = spot.visible = night; if (night) { a.subVectors(aim, from); const d = a.length(); beam.position.copy(from); beam.quaternion.setFromUnitVectors(DOWN, a.normalize()); beam.scale.set(L.radius, d, L.radius); spot.position.set(aim.x, Math.max(aim.y, Math.abs(p.y - aim.y) < 1.5 ? p.y : aim.y) + 0.09, aim.z); spot.scale.setScalar(L.radius * 1.35); lampLight.beam = st.sees ? { x: aim.x + (from.x - aim.x) * 0.24, y: aim.y + (from.y - aim.y) * 0.24, z: aim.z + (from.z - aim.z) * 0.24, power: L.power } : null; } else lampLight.beam = null;
        const near = clamp(1 - dist / 260, 0, 1); sound(near * near * 0.42, near);
      }
      g.position.copy(pos); g.rotation.set(tx, yaw, tz, 'YXZ'); rotor.rotation.y += st.rpm * 28 * dt; tail.rotation.x += st.rpm * 46 * dt; blink += real; lamps[0].visible = !st.dead && blink % 0.5 < 0.25; lamps[1].visible = !st.dead && blink % 0.5 >= 0.25; body.setNextKinematicTranslation(pos); body.setNextKinematicRotation(q.setFromEuler(g.rotation));
    },
  };
}
