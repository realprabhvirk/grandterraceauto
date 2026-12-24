// The night at Club Saffron: a house beat made of a few oscillators (heard through the wall outside, full inside, the car radio steps back),
// coloured light on whoever is in there, and what the drinks do to Harmz: the street sways, so does he, so does the car.
import { CLUB } from '../districts/nightclub.js';

export const DRUNK = { each: 34, max: 120, roll: 0.055, fov: 4, walk: 0.55, steer: 0.32 }; // s per drink; most; camera roll (rad); zoom (degrees); how much he and the wheel wander
const BASS = [0, 0, 12, 0, 3, 0, 10, 0, 0, 0, 12, 0, 5, 0, 3, 0], CHORD = [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]], HZ = (n) => 55 * 2 ** (n / 12);

export function createClubNight({ world, controls, audio, music, shopMenu, hud, stage }) {
  const shop = world.town?.shops.find((s) => s.kind === 'club'), st = { drunk: 0, drinks: 0, level: 0, step: 0, next: 0, played: 0 }; if (!shop) return { st, light: null, update() {}, after() {} };
  let bus = null, low = null, noise = null, seen = 0, t = 0; const S = 60 / CLUB.bpm / 4, F = shop.F, light = { x: shop.centre.x, z: shop.centre.z, h: 3.6, r: 12.5, power: 6, colour: '#ffffff' };
  const inside = (p) => { const dx = p.x - F.cx, dz = p.z - F.cz, c = Math.cos(F.rot), s = Math.sin(F.rot), x = dx * c - dz * s, z = dx * s + dz * c; return Math.abs(x) < CLUB.w / 2 && z < 0 && z > -CLUB.d; };
  function start(c, m) { bus = c.createGain(); bus.gain.value = 0; low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 300; bus.connect(low); low.connect(m); const b = c.createBuffer(1, c.sampleRate * 0.2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise = b; st.next = c.currentTime + 0.05; }
  function note(c, at, f, len, vol, type = 'sawtooth', cut = 900) { const o = c.createOscillator(), g = c.createGain(), q = c.createBiquadFilter(); o.type = type; o.frequency.value = f; q.type = 'lowpass'; q.frequency.value = cut; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len); o.connect(q); q.connect(g); g.connect(bus); o.start(at); o.stop(at + len + 0.02); }
  function hiss(c, at, len, vol, hz) { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = hz; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(f); f.connect(g); g.connect(bus); s.start(at); s.stop(at + len + 0.01); }
  /** One sixteenth of the tune. */
  function play(c, n, at) {
    const bar = Math.floor(n / 16), k = n % 16, ch = CHORD[Math.floor(bar / 2) % 4]; if (k % 4 === 0) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(44, at + 0.11); g.gain.setValueAtTime(0.9, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3); o.connect(g); g.connect(bus); o.start(at); o.stop(at + 0.32); }
    if (k % 4 === 2) hiss(c, at, 0.07, 0.22, 7000); if (k === 4 || k === 12) hiss(c, at, 0.16, 0.3, 1600); if (bar % 8 > 1 && BASS[k] !== undefined && k % 2 === 0) note(c, at, HZ(ch[0] + BASS[k]), 0.17, 0.34, 'sawtooth', 420); if ([3, 6, 11, 14].includes(k) && bar % 8 > 3) for (const x of ch) note(c, at, HZ(x + 24), 0.14, 0.075, 'square', 2200);
  }
  return {
    st, shop, light, DRUNK, inside,
    /** Before the controls: what he had to drink. After the camera: after(). */
    update(dt) {
      t += dt; const p = controls.focus(), d = Math.hypot(p.x - shop.door.x, p.z - shop.door.z), inn = inside(p), want = p.x > 4000 ? 0 : inn ? 1 : Math.max(0, 1 - d / 46) * (0.25 + 0.5 * (shop.open || 0)); st.level += (want - st.level) * Math.min(1, dt * 3); music.setRoom?.(inn ? 0.05 : 1 - Math.min(0.6, want));
      const c = audio.ctx, m = audio.master; if (c && m && st.level > 0.01) { if (!bus) start(c, m); if (st.next < c.currentTime) st.next = c.currentTime + 0.03; while (st.next < c.currentTime + 0.18) { play(c, st.step++, st.next); st.next += S; st.played++; } bus.gain.setTargetAtTime(st.level * 0.42, c.currentTime, 0.12); low.frequency.setTargetAtTime(inn ? 16000 : 260 + (shop.open || 0) * 2600, c.currentTime, 0.15); } else if (bus) bus.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.2);
      light.colour = CLUB.colours[Math.floor(t * CLUB.bpm / 120) % 6];
      const B = shopMenu.state.bought; if (B.length !== seen) { for (const b of B.slice(seen)) { const [id, i] = String(b).split(':'); if (id === shop.id && shop.menu[+i]?.drink) { st.drinks++; st.drunk = Math.min(DRUNK.max, st.drunk + DRUNK.each); if (st.drinks % 3 === 0) stage.say('Harmz', 'The floor is moving. Is the floor moving?', 3); } } seen = B.length; }
      if (st.drunk > 0) { st.drunk = Math.max(0, st.drunk - dt); const k = Math.min(1, st.drunk / 40), P = controls.player.state, car = controls.mode === 'drive' ? controls.car : null; if (car) { const b = car.body; if (Math.abs(b.state.speed) > 2 && 'steer' in b) b.steer += Math.sin(t * 1.3) * DRUNK.steer * k * dt; } else if (P.speed > 0.4) P.yaw += Math.sin(t * 0.9) * DRUNK.walk * k * dt; if (st.drunk === 0) hud.note?.('Sober. More or less', 2.6); }
    },
    after(camera) { if (st.drunk <= 0) return; const k = Math.min(1, st.drunk / 40); camera.rotateZ(Math.sin(t * 0.8) * DRUNK.roll * k); camera.rotateX(Math.sin(t * 1.17) * DRUNK.roll * 0.45 * k); camera.fov += Math.sin(t * 0.6) * DRUNK.fov * k * 0.12; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); },
  };
}
