// Shooting hoops on the half court in the Hoodlands. E picks the ball up (he dribbles while he walks), hold the left button to load the
// shot, let go in the green part of the bar. The ball is a small physics of its own: rim, board, ground, spin.
import * as THREE from 'three';
import { MAT } from '../art/materials.js';
import { modelGeometry } from '../art/assets.js';
import { UI } from '../ui/uiStyle.js';

export const HOOPS = {
  rim: { x: 385, z: 109.48, up: 3.07, r: 0.23 }, board: { z: 109.175, hw: 0.9, y0: 3.03, y1: 4.08 }, three: { z: 110.2, r: 6.3 }, // from the model in tools/blender/rides.py (hoop)
  ball: 0.12, start: [381.4, 116.2], court: 26, back: 14,  // m; where it lies; m from the hoop before the ball stays behind; s until a lost ball is back
  load: 1.05, sweet: 0.74, green: 0.055, ok: 0.17,         // s to fill the bar; where the perfect shot is; how far off is still perfect / likely
  arc: 0.96, wild: 0.62,                                   // launch angle (rad); how strongly a bad release changes the throw
  bounce: 0.74, rimBounce: 0.5, every: 5, prize: 100,      // $ for every fifth basket in a row
};
const G = 9.81;

export function createHoops({ scene, world, controls, audio, hud, wallet, arsenal, save }) {
  const H = HOOPS, y0 = world.terrain.getHeight(H.rim.x, H.rim.z + 5) + 0.08, rim = new THREE.Vector3(H.rim.x, y0 + H.rim.up, H.rim.z), st = { state: 'free', load: 0, streak: 0, made: 0, shots: 0, t: 0, idle: 0, best: save.get('hoops', { best: 0 }), last: null, from: 0 };
  const mesh = new THREE.Mesh(modelGeometry('ex.ball'), MAT.solid), p = new THREE.Vector3(H.start[0], y0 + H.ball, H.start[1]), v = new THREE.Vector3(), w = new THREE.Vector3(), a = new THREE.Vector3(), q = new THREE.Quaternion(); mesh.castShadow = true; mesh.name = 'basketball'; mesh.position.copy(p); scene.add(mesh);
  const bar = document.createElement('div'); bar.className = 'gta-hud'; bar.style.cssText = `position:fixed;left:50%;top:58%;width:210px;height:12px;margin-left:-105px;background:rgba(8,9,11,.72);outline:2px solid #0b0c0e;display:none;pointer-events:none;z-index:11`;
  bar.innerHTML = `<i style="position:absolute;top:0;bottom:0;left:${(H.sweet - H.ok) * 100}%;width:${H.ok * 200}%;background:rgba(233,185,73,.35)"></i><i style="position:absolute;top:0;bottom:0;left:${(H.sweet - H.green) * 100}%;width:${H.green * 200}%;background:#4fae62"></i><i data-n style="position:absolute;top:-4px;bottom:-4px;width:4px;margin-left:-2px;background:${UI.paper}"></i>`; document.body.appendChild(bar); const needle = bar.querySelector('[data-n]');
  const P = controls.player, ps = P.state, at = () => P.position, far = () => Math.hypot(at().x - H.rim.x, at().z - H.rim.z), near = () => Math.hypot(at().x - H.rim.x, at().z - H.rim.z) < 60;
  let phase = 0, wasDown = false;
  function sound(k) { const c = audio.ctx, m = audio.master; if (!c || !m || k < 0.05) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.09); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.34 * Math.min(1, k), t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.18); }
  function clang(k) { const c = audio.ctx, m = audio.master; if (!c || !m) return; for (const f of [412, 655, 1030]) { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.05 * k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.36); } }

  controls.interact.register({ id: 'hoops-ball', key: 'E', range: 1.9, enabled: () => st.state !== 'held' && controls.mode === 'walk' && !ps.action, position: () => p, label: () => 'Press E to pick up the ball', action: take });
  function take() { if (arsenal.armed) arsenal.toggleHolster(); st.state = 'held'; st.load = 0; st.t = 0; ps.holding = 'ball'; ps.pose = 'dribble'; if (!st.told) { st.told = true; hud.note?.('Hold the left button to shoot, let go in the green. E puts the ball down', 5); } }
  function drop() { st.state = 'free'; ps.holding = ps.pose = null; bar.style.display = 'none'; v.set(ps.vel?.x || 0, 0.5, ps.vel?.z || 0); st.idle = 0; }
  /** The speed that takes the ball from f to the middle of the rim at angle arc: v2 = g d2 / (2 cos2 (d tan - h)). */
  function speedTo(f, d, arc) { const h = rim.y - f.y, k = d * Math.tan(arc) - h; return k <= 0.05 ? 9 : Math.sqrt(G * d * d / (2 * Math.cos(arc) ** 2 * k)); }
  function shoot(k) {
    const f = a.set(at().x + Math.sin(ps.facing) * 0.32, at().y + 2.12, at().z + Math.cos(ps.facing) * 0.32), dx = rim.x - f.x, dz = rim.z - f.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz); let off = Math.atan2(Math.sin(ps.yaw - want), Math.cos(ps.yaw - want));
    const miss = k - H.sweet, perfect = Math.abs(miss) <= H.green, aimed = Math.abs(off) < 0.5; const arc = Math.max(H.arc, Math.atan2(rim.y - f.y, d) + 0.35); let s = speedTo(f, d, arc); if (aimed) off *= perfect ? 0 : 0.12; if (!perfect) s *= 1 + (Math.abs(miss) - H.green) * Math.sign(miss) * H.wild; if (!aimed) s = Math.min(s, 9);
    const yaw = want + off, c = Math.cos(arc) * s; p.copy(f); v.set(Math.sin(yaw) * c, Math.sin(arc) * s, Math.cos(yaw) * c); w.set(-v.z, 0, v.x).normalize().multiplyScalar(-5); st.state = 'free'; st.air = true; st.idle = 0; st.shots++; st.from = Math.hypot(at().x - H.rim.x, at().z - H.three.z) > H.three.r ? 3 : 2; st.last = { perfect, k: +k.toFixed(3), d: +d.toFixed(1), made: false }; ps.holding = null; ps.pose = 'follow'; st.t = 0; bar.style.display = 'none';
  }
  function scored() {
    st.air = false; st.made++; st.streak++; st.last.made = true; audio.swish?.(); hud.message(st.from === 3 ? 'Three' : st.last.perfect ? 'Swish' : 'Two', 1.3, '#7fce86'); if (st.streak > 1) hud.note?.(`${st.streak} in a row`, 2);
    if (st.streak > st.best.best) { st.best.best = st.streak; save.touch(); } if (st.streak % H.every === 0) { wallet.add(H.prize); hud.note?.(`${st.streak} in a row  $${H.prize}`, 3); }
  }
  function fly(dt) {
    const y = p.y; v.y -= G * dt; p.addScaledVector(v, dt); q.setFromAxisAngle(w.lengthSq() > 0.01 ? a.copy(w).normalize() : a.set(1, 0, 0), w.length() * dt); mesh.quaternion.premultiply(q);
    // Through the ring, downwards.
    if (st.air && y >= rim.y && p.y < rim.y && Math.hypot(p.x - rim.x, p.z - rim.z) < H.rim.r - 0.05) { scored(); v.x *= 0.25; v.z *= 0.25; }
    // The rim: the nearest point of the ring.
    const rx = p.x - rim.x, rz = p.z - rim.z, rl = Math.hypot(rx, rz) || 1e-4; a.set(p.x - (rim.x + rx / rl * H.rim.r), p.y - rim.y, p.z - (rim.z + rz / rl * H.rim.r)); let l = a.length(); if (l < H.ball + 0.01 && l > 1e-4) { a.divideScalar(l); const n = v.dot(a); if (n < 0) { v.addScaledVector(a, -(1 + H.rimBounce) * n); clang(Math.min(1, -n / 4)); } p.addScaledVector(a, H.ball + 0.01 - l); }
    // The board.
    if (p.y > y0 + H.board.y0 - H.ball && p.y < y0 + H.board.y1 + H.ball && Math.abs(p.x - H.rim.x) < H.board.hw + 0.05 && Math.abs(p.z - (H.board.z - 0.02)) < H.ball + 0.03) { const s = v.z < 0 ? 1 : -1; if (s * v.z < 0) { p.z = H.board.z - 0.02 + s * (H.ball + 0.03); v.z *= -0.62; sound(0.7); } }
    const g = world.terrain.getHeight(p.x, p.z) + (Math.abs(p.x - 385) < 8 && p.z > 108 && p.z < 123 ? 0.1 : 0.03) + H.ball; if (p.y < g) { p.y = g; if (st.air) { st.air = false; if (!st.last?.made) st.streak = 0; } if (v.y < -0.7) { sound(Math.min(1, -v.y / 6)); v.y *= -H.bounce; v.x *= 0.86; v.z *= 0.86; } else { v.y = 0; const f = Math.exp(-dt * 0.9); v.x *= f; v.z *= f; } w.set(v.z / H.ball, 0, -v.x / H.ball); }
  }
  return {
    st, mesh, p, v, rim, take, drop, shoot, HOOPS,
    update(dt) {
      if (!near() && st.state !== 'held') { mesh.visible = false; return; } mesh.visible = true; if (dt <= 0) return; st.t += dt;
      if (ps.pose === 'follow' && st.t > 0.45) ps.pose = null;
      if (st.state === 'held') {
        if (controls.mode !== 'walk' || ps.action || ps.swim || P.character.limp || arsenal.armed || far() > H.court) { drop(); return; }
        const press = controls.input.down('Mouse0') && !controls.input.wheelOpen, f = ps.facing, s = Math.sin(f), c = Math.cos(f);
        if (controls.input.pressed('KeyE') && st.t > 0.4 && !press) { drop(); return; }
        if (press) { // loading: ball over the head, face the basket
          st.load = Math.min(1, st.load + dt / H.load); wasDown = true; ps.pose = 'shoot'; ps.poseK = Math.min(1, st.load * 2.2); ps.faceTo = Math.atan2(rim.x - at().x, rim.z - at().z); bar.style.display = 'block'; needle.style.left = `${st.load * 100}%`; const k = ps.poseK; p.set(at().x + s * (0.34 - k * 0.1) - c * 0.1 * (1 - k), at().y + 1.1 + k * 0.98, at().z + c * (0.34 - k * 0.1) + s * 0.1 * (1 - k)); mesh.position.copy(p); return;
        }
        if (wasDown) { wasDown = false; ps.faceTo = null; const k = st.load; st.load = 0; if (k < 0.12) { bar.style.display = 'none'; ps.pose = 'dribble'; } else { shoot(k); return; } }
        // Dribbling: hand - ground - hand.
        ps.pose = 'dribble'; const run = Math.min(1, ps.speed / 5), old = phase; phase += dt * (1.55 + run * 0.55); const u = phase % 1, h = Math.abs(1 - 2 * u); if (old % 1 < 0.5 && u >= 0.5) sound(0.55); ps.poseK = h; const top = 0.86, y = H.ball + 0.09 + (top - H.ball) * (1 - (1 - h) ** 2);
        p.set(at().x + s * (0.42 + run * 0.16) - c * 0.3, at().y + y, at().z + c * (0.42 + run * 0.16) + s * 0.3); mesh.position.copy(p); mesh.rotation.x += dt * 5; return;
      }
      if (v.lengthSq() > 0.0004 || st.air) { const n = Math.ceil(dt / 0.006); for (let i = 0; i < n; i++) fly(dt / n); }
      st.idle = Math.hypot(p.x - H.rim.x, p.z - H.rim.z) > 17 ? st.idle + dt : 0; if (st.idle > H.back) { p.set(H.start[0], y0 + H.ball, H.start[1]); v.set(0, 0, 0); st.idle = 0; }
      mesh.position.copy(p);
    },
  };
}
