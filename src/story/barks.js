// Harmz talks to himself: short remarks when something happens. Never over dialogue, never twice in a row, never more than one every
// quarter of a minute (big moments may cut in).
const SAY = {
  steal: ['I am only borrowing it.', 'Seat is already warm. Thanks.', 'This one is mine now.', 'They will find it. Eventually.'], star: ['Jeez. Police.', 'Ah man. Police.', 'Oh fuck. Police.', 'I have done nothing. Recently.', 'That is a lot of sirens.'], lost: ['Lost them. Too easy.', 'Jeez. That was close.'], fight: ['You want some?'], down: ['Stay down, bro.', 'That is what the gym is for.', 'Good night.'],
  tank: ['Oh yes. I am driving a tank.', 'Jeez. Look at the size of this.'], plane: ['How hard can flying be?', 'Jeez, that is high.'], harvest: ['Harvest season.'], bus: ['Next stop, wherever I like.'], swim: ['The patka is wet. Great.'], bird: ['Bird down.', 'Say cheese, Yahu.'], lastbird: ['That was the last one. Sleep well, Yahu.'], who: ['Who is this guy?'], beep: ['Something is beeping up there.'], eat: ['That hits the spot.'], wear: ['Looking sharp.'], morning: ['Beautiful day for bad decisions.'], night: ['Quiet tonight.'], hurt: ['Ow. That was on purpose.', 'Jeez!', 'Fuck, that hurt.'], post: ['Post it. They will believe anything.'], paid: ['Easy money.'], dubai: ['Dubai. I look like I belong here.'],
};
export function createBarks({ stage, controls, wanted, melee, combat, shopMenu, clock, pigeons, busy }) {
  const st = { cool: 6, said: 0, last: null }, idx = {}, was = { car: null, stars: 0, knocked: 0, thrown: 0, swim: false, hp: 100, bought: 0, h: 0, plane: null }, once = new Set(); let seenT = 0;
  function say(k, big = false) { if (stage.talking || busy() || (st.cool > 0 && !big)) return false; const L = SAY[k], i = (idx[k] = ((idx[k] ?? Math.floor(Math.random() * L.length)) + 1) % L.length); st.cool = big ? 9 : 15; st.said++; st.last = L[i]; stage.say('Harmz', L[i]); return true; }
  return {
    st, say,
    update(dt) {
      st.cool -= dt; const car = controls.mode === 'drive' ? controls.car : null, s = controls.player.state, plane = controls.plane;
      if (car && car !== was.car) { const t = car.type; if (['tank', 'apc'].includes(t)) say('tank', true); else if (['heli', 'charter'].includes(t)) say('plane', true); else if (t === 'harvester') say('harvest', true); else if (['bus', 'apronbus'].includes(t)) say('bus', true); else if (car.stolen) say('steal'); } was.car = car; if (plane && !was.plane) say('plane', true); was.plane = plane;
      if (wanted.stars > was.stars && was.stars === 0) say('star'); if (!wanted.stars && was.stars > 0 && !combat.ko) say('lost'); was.stars = wanted.stars; if (melee.st.knocked > was.knocked) say('down'); else if (melee.st.thrown > was.thrown && melee.st.target) say('fight'); was.knocked = melee.st.knocked; was.thrown = melee.st.thrown;
      if (s.swim && !was.swim) say('swim'); was.swim = s.swim; if (combat.hp < was.hp - 14 && !combat.ko) say('hurt'); was.hp = combat.hp; const n = shopMenu.state.bought.length; if (n > was.bought && !shopMenu.open) { say(shopMenu.shop?.menu?.some((m) => m.outfit) ? 'wear' : 'eat'); was.bought = n; } const h = clock.hour; if (was.h < 8 && h >= 8 && h < 9) say('morning'); if (was.h < 22 && h >= 22) say('night'); was.h = h;
      if (pigeons.watching && !once.has('beep')) { seenT += dt; if (seenT > 1.5 && say('beep')) once.add('beep'); }
    },
  };
}
