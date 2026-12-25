// Big Yahu's robot pigeons: they sit high up, watch Harmz, and move on when he gets close or misses. They are machines: sparks,
// smoke and a memory card, nothing alive. Bullets reach them through weapons/hitscan.js (world.spyBirds), blasts through explosions.
import * as THREE from 'three';
import { modelGeometry, setLod } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { makeRng } from '../utils/rng.js';
import { groups, GROUP } from '../physics/physicsWorld.js';
import { STORY } from './storyConfig.js';

const C = STORY.pigeon, RAY = groups(GROUP.PLAYER, GROUP.STATIC), Z = new THREE.Vector3(0, 0, 1);
const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export function createPigeons({ scene, physics, world, particles, puffs, audio, explosions, save }) {
  const { RAPIER } = physics, dead = save.get('pigeons', {}), list = [], hooks = { onDown: null, onCard: null, onWatch: null };
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff2a1a' }), eyeGeo = new THREE.SphereGeometry(0.012, 8, 6), tmp = new THREE.Vector3(), q = new THREE.Quaternion(), cardMat = MAT.solid;
  /** The highest solid thing at x, z (roof, sign, bridge), or the ground. */
  function top(x, z) {
    const g = physics.groundAt(x, z), y0 = g + 120, hit = physics.world.castRay(new RAPIER.Ray({ x, y: y0, z }, { x: 0, y: -1, z: 0 }), 125, true, undefined, RAY, undefined, undefined, (c) => physics.tagOf?.(c)?.type !== 'boundary');
    return hit ? Math.max(g, y0 - hit.timeOfImpact) : g;
  }
  /** Real high places round a pigeon's patch: flat roofs, lamp posts and poles, well apart. The spots in the config are where it looks. */
  function perches(d) {
    const cx = d.perches.reduce((n, p) => n + p[0], 0) / d.perches.length, cz = d.perches.reduce((n, p) => n + p[1], 0) / d.perches.length, near = (x, z) => Math.hypot(x - cx, z - cz) < C.patch, list = [];
    for (const c of world.colliders || []) if (c.hx > 3.5 && c.hz > 3.5 && near(c.x, c.z) && !d.poles) { const e = 0.6, co = Math.cos(c.rot || 0), si = Math.sin(c.rot || 0), lx = c.hx - e, lz = c.hz - e; list.push([c.x + lx * co + lz * si, c.z - lx * si + lz * co]); }
    for (const p of [...(world.streetLights?.poles || []), ...(world.poles || [])]) if (near(p.x, p.z)) list.push([p.x, p.z]); const good = list.map(([x, z]) => [x, z, top(x, z) - physics.groundAt(x, z)]).filter((q) => q[2] > 4 && q[2] < 34), out = []; if (!good.length) return d.perches;
    out.push(good.reduce((a, b) => (Math.hypot(b[0] - d.perches[0][0], b[1] - d.perches[0][1]) < Math.hypot(a[0] - d.perches[0][0], a[1] - d.perches[0][1]) ? b : a))); while (out.length < 7) { let best = null, bs = 18; for (const q of good) { const s = Math.min(...out.map((o) => Math.hypot(o[0] - q[0], o[1] - q[1]))); if (s > bs) { bs = s; best = q; } } if (!best) break; out.push(best); } return out.length > 2 ? out : [...out, ...d.perches];
  }
  C.list.forEach((d0, i) => {
    const d = { ...d0 };
    const kind = d.gold ? '.gold' : '', root = new THREE.Group(), body = new THREE.Mesh(modelGeometry('robot.pigeon' + kind), MAT.solid), wings = [1, -1].map((s) => { const w = new THREE.Mesh(modelGeometry('robot.wing' + kind), s > 0 ? MAT.solid : MAT.torn); w.position.set(s * 0.055, 0.2, 0); w.scale.x = s; w.visible = false; return w; });
    const eye = new THREE.Mesh(eyeGeo, eyeMat); eye.position.set(0.056, 0.298, 0.164); root.name = 'spy-' + d.id; root.add(body, ...wings, eye); root.scale.setScalar(1.35); root.visible = false; for (const m of [body, ...wings]) m.castShadow = true; scene.add(root);
    const card = new THREE.Mesh(modelGeometry('story.card'), cardMat); card.visible = false; card.castShadow = true; scene.add(card);
    list.push({ i, d, id: d.id, root, body, wings, eye, card, rng: makeRng(4100 + i), pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, perch: 0, state: dead[d.id] ? (dead[d.id] === 'card' ? 'gone' : 'gone') : 'perch', hp: C.hp * (d.gold ? 2 : 1), t: 0, flap: 0, beep: 0, air: 0, placed: false, seen: false });
  });
  const alive = () => list.filter((p) => p.state !== 'gone' && p.state !== 'fall' && p.state !== 'card');
  function settle(p) { if (!p.high) { p.high = true; p.d.perches = perches(p.d); p.perch = 0; } const [x, z] = p.d.perches[p.perch]; p.pos.set(x, top(x, z), z); p.state = 'perch'; p.t = p.rng.range(3, 8); p.placed = true; p.vel.set(0, 0, 0); }
  /** Off to another perch, away from whoever frightened it. */
  function flee(p, from) {
    if (p.state === 'fly' || !p.placed) return; let best = -1, bs = -1e9; p.d.perches.forEach(([x, z], k) => { if (k === p.perch) return; const s = Math.min(160, Math.hypot(x - from.x, z - from.z)) + p.rng.range(0, 60); if (s > bs) { bs = s; best = k; } });
    p.perch = best; const [x, z] = p.d.perches[best]; p.goal = new THREE.Vector3(x, top(x, z), z); p.state = 'fly'; p.air = 0; p.vel.set(0, 5, 0); flutter(p);
  }
  function tone(p, f, f2, dur, vol, type = 'sine') {
    const ctx = audio.ctx; if (!ctx || !audio.master) return; const k = Math.max(0, 1 - d3(p.pos, ear) / 90); if (k <= 0) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * k * k, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + dur + 0.02);
  }
  const flutter = (p) => { for (let k = 0; k < 3; k++) setTimeout(() => tone(p, 180, 90, 0.07, 0.25, 'triangle'), k * 70); }; const ear = new THREE.Vector3();
  function drop(p) {
    p.state = 'fall'; p.hp = 0; p.t = 0; p.vel.multiplyScalar(0.35).add(tmp.set(0, 2.2, 0)); particles.sparks(p.pos.clone(), 34); for (let i = 0; i < 4; i++) puffs.smoke(p.pos, true, 0.5); tone(p, 1900, 60, 0.9, 0.5, 'sawtooth'); dead[p.id] = 'down'; save.touch(); hooks.onDown?.(p, alive().length);
  }
  const api = {
    list, hooks, alive, top, get left() { return alive().length; },
    /** Nearest hit along a bullet: { dist, ref } or null. A little generous: a pigeon is a small target. */
    raycast(o, dir, max) {
      let best = null; for (const p of list) { if (!p.root.visible || (p.state !== 'perch' && p.state !== 'fly')) continue; const x = p.pos.x - o.x, y = p.pos.y + 0.25 - o.y, z = p.pos.z - o.z, t = x * dir.x + y * dir.y + z * dir.z; if (t < 0 || t > max) continue; const off = Math.hypot(x - dir.x * t, y - dir.y * t, z - dir.z * t); if (off < C.radius + t * 0.004 && t < (best?.dist ?? max)) best = { dist: t, ref: p }; }
      return best;
    },
    hit(p, dmg, from) { if (p.state !== 'perch' && p.state !== 'fly') return false; p.hp -= dmg; particles.sparks(tmp.copy(p.pos).setY(p.pos.y + 0.25).clone(), 12); tone(p, 2600, 1400, 0.12, 0.4, 'square'); if (p.hp <= 0) { drop(p); return true; } flee(p, from || ear); return false; },
    /** A shot went past: the near ones leave. */
    alarm(at, r = 45) { for (const p of alive()) if (p.state === 'perch' && p.placed && d3(p.pos, at) < r) flee(p, at); },
    /** What the phone's finder shows for the strongest signal. */
    signal(at, id = null) { let best = null, bd = 1e9; for (const p of alive()) { if (id && p.id !== id) continue; if (!p.placed) settle(p); const d = d3(p.pos, at); if (d < bd) { bd = d; best = p; } } return best && { p: best, d: bd, bars: bd < 25 ? 5 : bd < 60 ? 4 : bd < 130 ? 3 : bd < 320 ? 2 : 1, bearing: Math.atan2(best.pos.x - at.x, best.pos.z - at.z) }; },
    reset() { for (const k of Object.keys(dead)) delete dead[k]; for (const p of list) { p.state = 'perch'; p.placed = false; p.hp = C.hp * (p.d.gold ? 2 : 1); p.card.visible = false; p.root.rotation.set(0, 0, 0); } save.touch(); },
    update(dt, { player, camera, active }) {
      ear.copy(player); let watching = null; for (const p of list) {
        if (p.state === 'gone') { p.root.visible = p.card.visible = false; continue; }
        if (!p.placed) { if (Math.hypot(p.d.perches[0][0] - player.x, p.d.perches[0][1] - player.z) > 420) continue; settle(p); }
        const d = d3(p.pos, player), cd = d3(p.pos, camera.position), show = active && cd < 260; p.root.visible = show && p.state !== 'card'; if (!active) continue; p.t -= dt; p.flap += dt * (p.state === 'fly' ? 26 : 0);
        if (p.state === 'perch') {
          const want = Math.atan2(player.x - p.pos.x, player.z - p.pos.z) - 0.9; let e = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)); if (d < 80) p.yaw += e * Math.min(1, dt * 4); // it turns its camera eye on him
          const bob = p.t % 3 < 0.5 ? Math.sin((p.t % 3) * Math.PI * 4) * 0.25 : 0; p.root.position.copy(p.pos); p.root.rotation.set(Math.max(0, bob), p.yaw, 0);
          if (d < C.spook && !p.d.shy) flee(p, player); else if (p.t < -28 && d > 60) flee(p, player); if (d < C.near * (world.mole ? 1.7 : 1) && (!watching || d < watching.dist)) watching = { p, dist: d };
          if (d < 70 && (p.beep -= dt) <= 0) { p.beep = 0.5 + d / 28; tone(p, p.d.gold ? 2900 : 2300, p.d.gold ? 2700 : 2250, 0.09, 0.22); }
        } else if (p.state === 'fly') {
          p.air += dt; tmp.subVectors(p.goal, p.pos); const flat = Math.hypot(tmp.x, tmp.z), tired = p.air > C.tired && !p.d.gold, v = tired ? C.speed * 0.6 : p.d.gold ? C.dash : C.speed; tmp.y += Math.min(14, flat * 0.28); tmp.normalize().multiplyScalar(v);
          const w = p.air * 2.4 + p.i; tmp.x += Math.cos(w) * C.dodge * (tired ? 0.3 : 1) * Math.min(1, flat / 20); tmp.y += Math.sin(w * 1.7) * C.dodge * 0.35 * Math.min(1, flat / 20); p.vel.lerp(tmp, Math.min(1, dt * 2.6)); p.pos.addScaledVector(p.vel, dt); const g = physics.groundAt(p.pos.x, p.pos.z) + 1.5; if (p.pos.y < g && flat > 4) p.pos.y = g;
          p.yaw = Math.atan2(p.vel.x, p.vel.z); p.root.position.copy(p.pos); p.root.rotation.set(-Math.atan2(p.vel.y, Math.hypot(p.vel.x, p.vel.z)) * 0.6, p.yaw, 0); if (flat < 1.2 && Math.abs(p.goal.y - p.pos.y) < 2.5 || p.air > 40) { p.pos.copy(p.goal); p.state = 'perch'; p.t = p.rng.range(3, 8); }
        } else if (p.state === 'fall') {
          p.vel.y -= 14 * dt; p.pos.addScaledVector(p.vel, dt); p.root.position.copy(p.pos); p.root.rotation.x += dt * 9; p.root.rotation.z += dt * 6; if ((p.beep -= dt) <= 0) { p.beep = 0.07; puffs.smoke(p.pos, true, 0.35); } const g = Math.max(physics.groundAt(p.pos.x, p.pos.z), physics.waterAt?.(p.pos.x, p.pos.z) ?? -1e9);
          if (p.pos.y <= g + 0.1) { p.pos.y = g; p.state = 'card'; particles.sparks(p.pos.clone().setY(g + 0.2), 24); puffs.dust(p.pos, 1); audio.thud?.(0.5); p.card.position.set(p.pos.x, g + 0.5, p.pos.z); p.card.visible = true; }
        } else if (p.state === 'card') { p.card.visible = cd < 260; p.card.rotation.set(0.9, p.card.rotation.y + dt * 2.2, 0); p.card.position.y = p.pos.y + 0.55 + Math.sin(p.t * 2) * 0.08; if (Math.hypot(p.pos.x - player.x, p.pos.z - player.z) < 2.6 && Math.abs(p.pos.y - player.y) < 4) { p.state = 'gone'; p.card.visible = false; audio.ding?.(990); hooks.onCard?.(p, alive().length); } }
        const fly = p.state === 'fly'; p.wings.forEach((w, k) => { w.visible = fly || p.state === 'fall'; w.rotation.z = (k ? -1 : 1) * (Math.sin(p.flap) * 0.95 + 0.15); }); p.eye.visible = p.state === 'perch' ? Math.floor(p.t * 2.5) % 2 === 0 : fly; const lod = cd < 14 ? 0 : cd < 45 ? 1 : 2; setLod(p.body.geometry, lod); for (const w of p.wings) setLod(w.geometry, lod);
      }
      api.watching = watching; hooks.onWatch?.(watching);
    },
    watching: null,
  };
  explosions?.add?.({ pos: () => tmp, r: 0, hit() {} });
  return api;
}
