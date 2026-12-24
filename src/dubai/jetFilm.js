// The private jet as a film set: two actors who walk up and down its steps, engines that spin up, and their sound.
import * as THREE from 'three';
import { createCharacter } from '../player/character.js';
import { LOOKS } from '../story/people.js';
import { MAT } from '../art/materials.js';
import { paint, merge } from '../utils/geom.js';

// Along the ground, up the steps and in at the door: jet-local [x, y, z] (tools/blender/dubai.py jet()).
const WAY = [[7.4, 0, 8.6], [4.6, 0, 4.9], [3.35, 0, 4.5], [1.5, 1.5, 4.5], [0.7, 1.57, 4.5], [0.2, 1.57, 4.2]], LEN = WAY.slice(1).map((p, i) => Math.hypot(p[0] - WAY[i][0], p[1] - WAY[i][1], p[2] - WAY[i][2])), TOTAL = LEN.reduce((a, b) => a + b, 0), TOP = LEN[0] + LEN[1] + LEN[2];
export function createJetFilm({ scene, audio }) {
  const v = new THREE.Vector3(), w = new THREE.Vector3(), actors = {}; let fans = null, snd = null;
  function actor(id) { if (actors[id]) return actors[id]; const ch = id === 'harmz' ? createCharacter(undefined, { name: 'film-harmz' }) : createCharacter({ ...LOOKS.sunny }, { name: 'film-sunny' }); scene.add(ch.root); return (actors[id] = { ch, d: 0 }); }
  /** Point `d` metres along the way in. */
  function point(d, out) { let i = 0; d = Math.max(0, Math.min(TOTAL - 0.001, d)); while (d > LEN[i]) d -= LEN[i++]; const a = WAY[i], b = WAY[i + 1], k = d / LEN[i]; return out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k); }
  return {
    TOTAL, TOP,
    /** Put an actor at distance d along the way (dir 1 = in, -1 = out); action = pose when standing still. */
    walk(id, jet, d, dt, { dir = 1, still = null, face = null, speed = 1.45 } = {}) {
      const a = actor(id), moving = d > 0 && d < TOTAL && !still; jet.updateMatrixWorld(true); point(d, v).applyMatrix4(jet.matrixWorld); point(d + 0.25 * dir, w).applyMatrix4(jet.matrixWorld); if (d + 0.25 * dir >= TOTAL || d + 0.25 * dir <= 0) { point(d - 0.25 * dir, w).applyMatrix4(jet.matrixWorld); w.set(2 * v.x - w.x, 0, 2 * v.z - w.z); }
      const yaw = face ?? Math.atan2(w.x - v.x, w.z - v.z), first = !a.ch.root.visible || a.d === 0; a.d = d; a.ch.root.visible = d < TOTAL - 0.05; a.ch.root.position.copy(v); const e = yaw - a.ch.root.rotation.y; a.ch.root.rotation.y += first ? e : Math.atan2(Math.sin(e), Math.cos(e)) * Math.min(1, dt * 7); a.ch.animate({ dt, speed: moving ? speed : 0, grounded: true, crouch: false, steer: 0, action: still === true ? null : still, k: null });
    },
    /** Spinning fans in the two engine mouths; amount 0..1. */
    fan(jet, turn, on = true) {
      if (!fans) { const parts = [paint(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16).rotateX(Math.PI / 2), '#c9ced1@steel', 0)]; for (let k = 0; k < 18; k++) parts.push(paint(new THREE.BoxGeometry(0.085, 0.36, 0.012).rotateY(0.6).translate(0, 0.33, 0).rotateZ((k / 18) * Math.PI * 2), k % 2 ? '#aeb5b9@steel' : '#8d959a@steel', 0)); parts.push(paint(new THREE.CylinderGeometry(0.0, 0.14, 0.22, 14).rotateX(Math.PI / 2).translate(0, 0, 0.12), '#23262a@paintedmetal', 0), paint(new THREE.BoxGeometry(0.03, 0.12, 0.01).translate(0.05, 0.02, 0.17), '#f3ecdc@paintedmetal', 0)); const g = merge(parts); fans = [-1, 1].map((s) => { const m = new THREE.Mesh(g, MAT.solid); m.position.set(s * 1.98, 2.85, -4.88); return m; }); }
      for (const f of fans) { if (f.parent !== jet) jet.add(f); f.visible = on; f.rotation.z = turn; }
    },
    /** Engine sound: loud 0..1, pitch 0..1 (idle to take-off). muffled = heard from the cabin. */
    engine(loud, pitch = 0, muffled = false) {
      const c = audio?.ctx, m = audio?.master; if (!c || !m) return; if (!snd) { if (!loud) return; const n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; n.buffer = b; n.loop = true; const lp = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain(), all = c.createBiquadFilter(); lp.type = all.type = 'lowpass'; o.type = 'triangle'; g.gain.value = og.gain.value = 0.0001; n.connect(lp); lp.connect(g); g.connect(all); o.connect(og); og.connect(all); all.connect(m); n.start(); o.start(); snd = { n, lp, g, o, og, all }; }
      const t = c.currentTime, s = snd; s.lp.frequency.setTargetAtTime(180 + pitch * 1500, t, 0.35); s.g.gain.setTargetAtTime(loud * (0.12 + pitch * 0.55), t, 0.3); s.o.frequency.setTargetAtTime(140 + pitch * 1250, t, 0.5); s.og.gain.setTargetAtTime(loud * 0.05, t, 0.3); s.all.frequency.setTargetAtTime(muffled ? 380 : 9000, t, 0.12);
    },
    clear() { for (const a of Object.values(actors)) { a.ch.root.visible = false; a.d = 0; } if (fans) for (const f of fans) f.visible = false; },
    silence() { if (!snd) return; const s = snd, t = audio.ctx.currentTime; snd = null; s.g.gain.setTargetAtTime(0.0001, t, 0.25); s.og.gain.setTargetAtTime(0.0001, t, 0.25); s.n.stop(t + 1.5); s.o.stop(t + 1.5); },
  };
}
