// What Harmz gets up to in a day. It only watches counters other systems already keep; Big Yahu reads it out in the evening.
export function createJournal({ save, controls, vehicles, theft, takeAnything, melee, weapons, wanted, afloat, combat, wallet, shopMenu, rigs, clock, world }) {
  const D = save.get('today', fresh()); let last = null, t = 0;
  function fresh() { return { stolen: {}, punches: 0, knocked: 0, shots: 0, stars: 0, busted: 0, ko: 0, km: 0, walked: 0, swam: 0, harvest: 0, bought: [], spent: 0, earned: 0, flew: 0, boats: 0, places: {}, chutes: 0 }; }
  const cash0 = { v: wallet.cash }; wallet.onChange((c, n) => { if (n < 0) D.spent -= n; else D.earned += n; cash0.v = c; }); combat.on('respawn', (e) => { if (e?.reason === 'ko') D.ko++; });
  const snap = () => ({ thrown: melee.st.thrown, knocked: melee.st.knocked, fired: weapons.st.fired, bought: shopMenu.state.bought.length, car: controls.mode === 'drive' ? controls.car : null, pos: { ...controls.focus() } });
  return {
    get today() { return D; }, note(k, n = 1) { D[k] = (D[k] || 0) + n; save.touch(); },
    newDay() { for (const k of Object.keys(D)) delete D[k]; Object.assign(D, fresh()); save.touch(); },
    update(dt) {
      if (dt <= 0 || (t -= dt) > 0) return; t = 0.5; const s = snap(), p = controls.player.state; if (last) {
        D.punches += s.thrown - last.thrown; D.knocked += s.knocked - last.knocked; D.shots += s.fired - last.fired; for (let i = last.bought; i < s.bought; i++) D.bought.push(shopMenu.shop?.menu?.[Number(shopMenu.state.bought[i].split(':')[1])]?.label || 'something');
        const d = Math.hypot(s.pos.x - last.pos.x, s.pos.z - last.pos.z); if (d < 60) { if (s.car) { D[s.car.cfg.boat ? 'boats' : s.car.cfg.air ? 'flew' : 'km'] += d / 1000; } else if (controls.mode === 'pilot') D.flew += d / 1000; else if (p.swim) D.swam += d; else D.walked += d / 1000; }
        if (s.car && s.car !== last.car && s.car.stolen && !s.car.noted) { s.car.noted = true; const n = s.car.cfg.label.toLowerCase(); D.stolen[n] = (D.stolen[n] || 0) + 1; } if (s.car?.rig?.st?.cut) D.harvest = Math.max(D.harvest, s.car.rig.st.cut);
      }
      D.stars = Math.max(D.stars, wanted.stars); if (p.chute) D.chutes = Math.max(D.chutes, 1); for (const q of world.places) if (Math.hypot(q.x - s.pos.x, q.z - s.pos.z) < 26 && q.label) D.places[q.label] = 1; last = s; if (save.data.today !== D) save.data.today = D; save.touch();
    },
    /** Short sentences about today, juiciest first. */
    facts() {
      const f = [], n = (k, one, many) => (k === 1 ? one : many.replace('#', k)), st = Object.entries(D.stolen); if (st.length) f.push('you took ' + st.map(([k, c]) => (c > 1 ? `${c} ${k}s` : `a ${k}`)).slice(0, 4).join(', ') + (st.length > 4 ? ' and more' : '')); if (D.stars) f.push(`the cops gave you ${n(D.stars, '1 star', '# stars')}`); if (D.knocked) f.push(`you knocked out ${n(D.knocked, 'somebody', '# people')}`); else if (D.punches > 3) f.push(`you were throwing punches (${D.punches} of them)`); if (D.shots) f.push(`you fired ${n(D.shots, 'one shot', '# shots')}`); if (D.ko) f.push('you ended up in hospital'); if (D.flew > 0.3) f.push(`you were in the air for ${D.flew.toFixed(1)} km`); if (D.chutes) f.push('you jumped out of something with a parachute'); if (D.boats > 0.1) f.push(`you did ${D.boats.toFixed(1)} km on the water`); if (D.swam > 15) f.push(`you swam ${Math.round(D.swam)} m, in your patka`); if (D.harvest > 20) f.push(`you cut ${D.harvest} plants on somebody else's farm`); if (D.bought.length) f.push(`you bought ${[...new Set(D.bought)].slice(0, 3).join(', ').toLowerCase()}`); if (D.km > 0.4) f.push(`you drove ${D.km.toFixed(1)} km`); if (D.walked > 0.2) f.push(`you walked ${D.walked.toFixed(1)} km`); const pl = Object.keys(D.places); if (pl.length) f.push(`you were hanging around ${pl.slice(0, 3).join(', ')}`); if (D.earned > 50) f.push(`you made $${Math.round(D.earned)}`); if (!f.length) f.push('you did nothing at all. suspicious'); return f;
    },
  };
}
