// Surf FM 101.7 in the car: between songs and every few minutes the host says something, there is an advert for a shop in town, or the news
// tells what Harmz has just done. The music goes down while somebody talks. Voices: tools/voices/lines.json (Shaz, News, Advert).
export const RADIO = { first: 45, every: [95, 190], duck: 0.24, after: 0.5, newsFirst: 0.75, memory: 16 }; // s in the car before the first; s between two; music level while they talk; s; chance that fresh news goes before anything else

export const ON_AIR = {
  host: [['Shaz', 'This is Surf FM, one oh one point seven. I am Shaz, and that one was a banger.'], ['Shaz', 'Surf FM. If you can hear this, you are either in a car or you stole one.'], ['Shaz', 'Keep your hands on the wheel and your patka on your head. This is Surf FM.'], ['Shaz', 'More music, fewer adverts than the other station. There is no other station.'], ['Shaz', 'Surf FM. We play what we like, and you like it.']],
  morning: [['Shaz', 'Good morning Terrace. The sun is up, and so are the sharks.']],
  night: [['Shaz', 'It is late on Surf FM. Go home. Or do not. I am not your mum.']],
  rain: [['Shaz', 'It is raining in Terrace, and everybody has forgotten how to drive.']],
  storm: [['Shaz', 'There is a storm over the city. Stay inside. If you are a pigeon, stay charged.']],
  advert: [['Advert', 'Terrace Savings Bank. Four point one percent a year. Please stop robbing us.'], ['Advert', 'Barrel and Bolt. Because the argument is not over yet.'], ['Advert', 'Spray N Pray. New colour, new you, no questions.'], ['Advert', 'Bean There Cafe. You have been there. You will be there again.'], ['Advert', 'Golden Crust Bakery. The pie is lava. That is a promise.'], ['Advert', 'In trouble? Call Ms Takhar. She knows somebody.'], ['Advert', 'Club Saffron. The floor moves. Sometimes it really does.']],
  // News: what has to have happened (see `events` below).
  chase: [['News', 'Breaking news. Police are chasing somebody through the city. The driver is described as confident.']],
  bank: [['News', 'The Terrace Savings Bank has been robbed. The manager says the interest rate stays the same.']],
  pigeon: [['News', 'A resident has found a robot pigeon on a rooftop. The council says there is no such thing.']],
  jet: [['News', 'A fighter jet has gone missing from the garrison. The army asks whoever has it to bring it back with a full tank.']],
  race: [['News', 'Street races are back in Terrace. The police call it dangerous. The crowd calls it Friday.']],
  boom: [['News', 'Several cars have exploded in the city today. Experts blame the heat.']],
  club: [['News', 'Club Saffron reports a record night. One guest has apologised to the dance floor.']],
  van: [['News', 'A cash van has lost its cash. The driver says he only looked away for a minute.']],
  dubai: [['News', 'A local man has posted a great many photos from Dubai. His friends have questions.']],
  quiet: [['News', 'In other news, a cat was seen on Grand Terrace. More on this at eleven.'], ['News', 'Coffee in Terrace has reached six dollars. Scientists are looking for the ceiling.']],
};

/** events: { name: () => a number that goes up when it happens }. */
export function createRadioHost({ controls, music, voice, clock, weather, wanted, world, events }) {
  const R = RADIO, st = { t: R.first, talk: 0, log: [], said: 0, last: null, fresh: [], seen: {} }, pick = (a) => a[Math.floor(Math.random() * a.length)]; let poll = 0;
  function watch() { for (const [k, f] of Object.entries(events)) { const n = f() || 0; if (st.seen[k] === undefined) { st.seen[k] = n; continue; } if (n > st.seen[k]) { st.seen[k] = n; if (!st.fresh.includes(k)) st.fresh.push(k); } else st.seen[k] = n; } }
  function choose() {
    if (st.fresh.length && Math.random() < R.newsFirst) return st.fresh.shift(); const h = clock.hour, W = weather.st, o = ['host', 'host', 'advert', 'advert', 'advert', 'quiet']; if (W.kind === 'storm' && W.rain > 0.4) o.push('storm', 'storm'); else if (W.rain > 0.3) o.push('rain', 'rain'); if (h > 5.5 && h < 10) o.push('morning', 'morning'); if (h > 22 || h < 4) o.push('night', 'night'); return pick(o);
  }
  function speak(kind = choose()) {
    const L = ON_AIR[kind]?.filter(([, t]) => !st.log.includes(t)); if (!L?.length) return false; const [who, text] = pick(L), len = voice.around(who, text, 0.85, 0); if (len == null) return false;
    st.talk = len + R.after; st.log.push(text); if (st.log.length > R.memory) st.log.shift(); st.said++; st.last = { kind, who, text }; return true;
  }
  return {
    st, speak, RADIO, ON_AIR,
    update(dt) {
      if ((poll -= dt) <= 0) { poll = 1; watch(); } const inCar = controls.mode === 'drive' && !world.cutscene?.active && controls.focus().x < 4000, on = inCar && music.state?.playing !== false && !controls.car?.cfg.two && !controls.car?.cfg.boat;
      if (st.talk > 0) { st.talk -= dt; music.setRoom?.(on ? R.duck : 1, 'host'); if (st.talk <= 0) music.setRoom?.(1, 'host'); return; } music.setRoom?.(1, 'host'); if (!on) return; if ((st.t -= dt * (wanted.stars ? 0.4 : 1)) > 0 || voice.speaking) return; st.t = R.every[0] + Math.random() * (R.every[1] - R.every[0]); speak();
    },
  };
}
