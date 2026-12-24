// What people in the street say: when you bump into them, point a gun at them, nearly run them over, stop next to them in something
// expensive, hit them, or just walk past. Five voices (tools/voices/lines.json, made with Kokoro); each person keeps their own.
export const CHATTER = {
  gap: 2.4, own: 14, memory: 14, hear: 17,             // s between two lines, before the same person speaks again; lines not repeated; m
  bump: 0.95, bumpSpeed: 2.2, gun: 9, miss: 2.6, missSpeed: 8, admire: 6.5, talk: 5.5, idle: [14, 32], // m, m/s, s
  fancy: ['supercar', 'hypercar', 'saloon', 'moto'],
};
/** [voice, line] by occasion. Voices starting with W belong to people with long hair. */
export const SAID = {
  bump: [['M1', 'Watch it, mate.'], ['M2', 'Hey! Personal space.'], ['M3', 'Careful, brother. Careful.'], ['W1', 'Excuse me?'], ['W2', 'Do you mind?']],
  gun: [['M1', 'Whoa, whoa! Easy with that!'], ['M2', 'Okay! Okay! Take what you want!'], ['M3', 'No no no, please, I have a wife!'], ['W1', 'Oh my god, he has a gun!'], ['W2', 'Please, put that away!']],
  miss: [['M1', 'Are you blind?'], ['M2', 'Slow down, you maniac!'], ['M3', 'This is a footpath, my friend!'], ['W1', 'Learn how to drive!'], ['W2', 'You nearly hit me!']],
  car: [['M1', 'That is a serious car.'], ['M2', 'What does that thing cost?'], ['M3', 'Very nice. Is it rented?'], ['W1', 'Nice car. Whose is it?'], ['W2', 'Somebody is doing well.']],
  hit: [['M1', 'What is wrong with you?'], ['M2', 'Oh, you want to go?'], ['M3', 'Big mistake, my friend!'], ['W1', 'Did you just hit me?'], ['W2', 'I am calling the police!']],
  run: [['M1', 'Run! Run!'], ['M2', 'Get out of here! Go!'], ['M3', 'Somebody call the police!'], ['W1', 'Get down! Everybody get down!'], ['W2', 'Help! Somebody help!']],
  idle: [['M1', 'I swear that pigeon was filming me.'], ['M2', 'Six dollars for a coffee. Six.'], ['M3', 'My cousin also went to Dubai. For one weekend.'], ['W1', 'Is that the guy from Flex?'], ['W2', 'Another jet. That is the third one today.'],
    ['M1', 'Traffic was terrible on the Parade.'], ['M2', 'No, I am nearly there. Two minutes.'], ['M3', 'Nice patka, brother.'], ['W1', 'So I told her, no way.'], ['W2', 'I really need a holiday.'],
    ['M1', 'They sold the pizza place, did you hear?'], ['M2', 'Do not look now. It is him.'], ['M3', 'He still owes me thirty-four dollars.'], ['W1', 'I only came here for milk.'], ['W2', 'It is going to rain, I can feel it.']],
};

export function createChatter({ peds, controls, weapons, voice, world, audio, camera }) {
  const C = CHATTER, st = { t: 0, wait: 6, idle: 10, said: 0, last: null, log: [] }, spoke = new WeakMap(), fired = { n: 0 }, input = controls.input;
  const voiceOf = (q) => (q.voice ??= (q.hair === 'long' || q.hair === 'bun') ? (q.rng.chance(0.5) ? 'W1' : 'W2') : ['M1', 'M2', 'M3'][q.rng.int(0, 2)]);
  /** Let q say something for this occasion. Quiet when somebody important is talking, or if it has just been said. */
  function say(q, kind, force = false) {
    if (!force && (st.wait > 0 || (spoke.get(q) ?? -99) > st.t - C.own) || voice.speaking) return false;
    const who = voiceOf(q), lines = SAID[kind].filter(([w, t]) => w === who && (force || !st.log.includes(t))); if (!lines.length) return false;
    const text = lines[Math.floor(Math.random() * lines.length)][1], p = controls.focus(), dx = q.pos.x - p.x, dz = q.pos.z - p.z, d = Math.hypot(dx, dz); if (d > C.hear) return false;
    const e = camera.matrixWorld.elements, pan = d < 0.5 ? 0 : Math.max(-0.8, Math.min(0.8, (dx * e[0] + dz * e[2]) / d)), len = voice.around(who, text, 1 / (1 + (d / 5) ** 2), pan);
    st.wait = (len || 1.5) + C.gap * (kind === 'idle' ? 1 : 0.5); spoke.set(q, st.t); st.log.push(text); if (st.log.length > C.memory) st.log.shift(); st.said++; st.last = { who, kind, text, d: +d.toFixed(1), voiced: len != null }; return true;
  }
  return {
    st, say, voiceOf, SAID, CHATTER,
    update(dt) {
      st.t += dt; st.wait -= dt; st.idle -= dt; if (world.cutscene?.active || world.peaceful && controls.focus().x > 4000) return;
      const p = controls.focus(), drive = controls.mode === 'drive' ? controls.car : null, walk = controls.mode === 'walk', ps = controls.player.state, v = drive ? Math.abs(drive.body.state.speed) : 0, shots = weapons.st.fired, shot = shots !== fired.n; fired.n = shots;
      if (st.wait > 0 && !shot) return; let talk = null, td = C.talk;
      for (const q of peds.peds) {
        if (q.away || q.gone || !q.ch.root.visible || q.state === 'dead' || q.state === 'down' || q.doll) continue; const dx = q.pos.x - p.x, dz = q.pos.z - p.z, d = Math.hypot(dx, dz); if (d > C.hear || Math.abs(q.pos.y - p.y) > 3) continue;
        if (q.state === 'fight') { if (say(q, 'hit')) return; continue; }
        if (q.flee > 0 || shot) { if (q.flee > 0 && say(q, 'run')) return; continue; }
        if (walk) {
          if (d < C.bump && ps.speed > C.bumpSpeed && say(q, 'bump')) return;
          if (weapons.aiming && weapons.arsenal.armed && d < C.gun && (dx * Math.sin(ps.yaw) + dz * Math.cos(ps.yaw)) / (d || 1) > 0.9 && say(q, 'gun')) return;
        } else if (drive) {
          if ((v > C.missSpeed && d < drive.cfg.W / 2 + C.miss || input.down('KeyH') && d < 9) && say(q, 'miss')) return;
          if (v < 1.5 && d < C.admire && C.fancy.includes(drive.type) && say(q, 'car')) return;
        }
        if (d < td && !q.event && (spoke.get(q) ?? -99) < st.t - C.own) { td = d; talk = q; }
      }
      if (st.idle <= 0 && talk && walk) { st.idle = C.idle[0] + Math.random() * (C.idle[1] - C.idle[0]); say(talk, 'idle'); }
      void audio;
    },
  };
}
