// Holding up a shop: point a gun at the keeper and hold it there while they empty the till. The alarm goes, the police come, and that
// shop has nothing left until the next day.
export const ROB = {
  reach: 6.5, facing: 0.86, time: 5, slack: 1.6,       // m from the keeper; how straight you have to aim (cosine); s to empty the till; s you may look away
  take: { food: [90, 190], chemist: [180, 340], clothes: [160, 320], store: [220, 420], bank: [900, 1500] }, // $ by kind of shop
  stars: 2, attempt: 1, alarm: 11,                       // stars for the money, for only trying; s the bell rings
  lines: ['Take it! Take all of it!', 'Okay, okay! Easy!', 'I just work here, man!', 'Please, the till is open!'], broke: 'You already took everything!',
};

export function createRobbery({ world, controls, weapons, wanted, wallet, hud, audio, clock, subtitles = null }) {
  const st = { shop: null, k: 0, away: 0, robbed: new Map(), count: 0, last: null, bell: 0 }, _d = { x: 0, z: 0 }; let ring = null;
  const now = () => clock.day * 24 + clock.hour, kindOf = (s) => (s.kind === 'bank' ? 'bank' : /chemist/.test(s.kind) ? 'chemist' : /fashion|clothes|barber|shoes/.test(s.kind) ? 'clothes' : /mart|store/.test(s.kind) ? 'store' : 'food');
  function bell(on) {
    const ctx = audio.ctx, m = audio.master; if (!ctx || !m) return; if (!on) { ring?.stop(); ring = null; return; } if (ring) return;
    const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'square'; o.frequency.value = 2350; lfo.type = 'square'; lfo.frequency.value = 17; lg.gain.value = 0.018; g.gain.value = 0.02; f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 2.5; lfo.connect(lg); lg.connect(g.gain); o.connect(f); f.connect(g); g.connect(m); o.start(); lfo.start(); ring = { stop() { o.stop(); lfo.stop(); } };
  }
  /** The keeper you are pointing a gun at, or null. */
  function target() {
    if (controls.mode !== 'walk' || !weapons.arsenal.armed || !weapons.aiming) return null; const p = controls.player.position, yaw = controls.player.state.yaw; _d.x = Math.sin(yaw); _d.z = Math.cos(yaw);
    for (const s of world.town?.shops || []) { if (!s.inside.visible || Math.abs(s.centre.x - p.x) > 14 || Math.abs(s.centre.z - p.z) > 14) continue; const k = s.keeper.root.position, dx = k.x - p.x, dz = k.z - p.z, d = Math.hypot(dx, dz); if (d < ROB.reach && (dx * _d.x + dz * _d.z) / (d || 1) > ROB.facing) return s; }
    return null;
  }
  const say = (t) => (subtitles ? subtitles('Shopkeeper', t) : hud.note?.(t, 2.2));
  function finish(money) {
    const s = st.shop; if (!s) return; wanted.raiseTo(money ? ROB.stars + (s.kind === 'bank' ? 1 : 0) : ROB.attempt, 'robbery'); st.bell = ROB.alarm; bell(true);
    if (money) { const [a, b] = ROB.take[kindOf(s)], n = Math.round((a + Math.random() * (b - a)) / 5) * 5; wallet.add(n); st.robbed.set(s.id, now() + 24); st.count++; st.last = { shop: s.id, money: n }; hud.message(`$${n.toLocaleString('en-AU')} from the till`, 3, '#7fce86'); }
    s.scaredT = ROB.alarm; st.shop = null; st.k = 0;
  }
  return {
    st, ROB, target,
    update(dt) {
      for (const s of world.town?.shops || []) if (s.scaredT > 0) s.scaredT -= dt; if (st.bell > 0 && (st.bell -= dt) <= 0) bell(false);
      const s = target();
      if (!st.shop) {
        if (!s || s.scaredT > 0) return; if ((st.robbed.get(s.id) || 0) > now()) { s.scaredT = 4; say(ROB.broke); return; }
        st.shop = s; st.k = st.away = 0; s.scaredT = 2; say(ROB.lines[Math.floor(Math.random() * ROB.lines.length)]); return;
      }
      if (s === st.shop) { st.away = 0; st.k += dt / ROB.time; st.shop.scaredT = 2; hud.message(`Emptying the till  ${Math.min(99, Math.round(st.k * 100))}%`, 0.3); if (st.k >= 1) finish(true); }
      else if ((st.away += dt) > ROB.slack) { hud.message('They hit the alarm', 2.4, '#e5533d'); finish(false); }
    },
  };
}
