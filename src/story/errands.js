// Small favours in both directions. Now and then one of the crew (or Haider's aunty) texts Harmz with something to fetch, bring or move;
// he says yes or no. And from the Crew app he can send one of them: they are away for a while and come back with it. Usually. Linky makes a
// mess of it often, the others rarely, and then somebody has to sort it out.
import * as THREE from 'three';
import { modelGeometry } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { CREW } from './crewConfig.js';
import { FLAT } from './crew.js';
import { HOMES } from '../districts/southside.js';
import { UI } from '../ui/uiStyle.js';

export const ERRANDS = {
  first: 260, every: [330, 620], lapse: 200, time: 190,         // s of play until the first favour, between two, until an unanswered one is forgotten, to do it in
  mess: { prabh: 0.05, linky: 0.42, haider: 0.1 }, away: [70, 130], rest: 100, // chance that it goes wrong; s they are gone; s before the same one goes again
};
/** What they ask of Harmz. from / to = place on the map or 'home:<who>' / 'work'. */
export const ASK = [
  { who: 'prabh', text: 'The bakery has forty buns for me and nobody to carry them. Bring them round the back.', name: 'Forty buns', thing: 'ex.cart', what: 'the buns', from: 'Golden Crust Bakery', to: 'work', pay: 90 },
  { who: 'prabh', text: 'My suit is at Threads. Pick it up, hang it up, do not fold it. To my house please.', name: 'Do not fold it', thing: 'ex.cashkit', what: 'the suit', from: 'Threads Fashion', to: 'home:prabh', pay: 120 },
  { who: 'prabh', text: 'There is an envelope at the stadium, behind the ticket window. Do not open it. Hospital, ask for nobody.', name: 'Ask for nobody', thing: 'ex.moneybag', what: 'the envelope', from: 'Terrace Stadium', to: 'Terrace Hospital', pay: 260 },
  { who: 'linky', text: 'bro can u grab my laundry from the beach lol i left it on a towel. windaroo pls', name: 'Laundry on a towel', thing: 'ex.towels', what: 'the laundry', from: 'Terrace Beach', to: 'home:linky', pay: 40 },
  { who: 'linky', text: 'yo i ordered noodles but the driver wont come to windaroo anymore. long story. can u', name: 'Long story', thing: 'ex.cart', what: 'the noodles', from: 'Noodle Bar', to: 'home:linky', pay: 45 },
  { who: 'linky', text: 'need u to drop a box at the water tower. its nothing. dont ask what is in it its nothing', name: 'It is nothing', thing: 'ex.cashkit', what: 'the box', from: 'home:linky', to: 'Water Tower', pay: 150 },
  { who: 'haider', text: 'A gearbox is waiting at the petrol station. It is heavy. Bring a car, bring it to the flats.', name: 'It is heavy', thing: 'ex.spray', what: 'the gearbox', from: 'Petrol station', to: 'home:haider', pay: 140 },
  { who: 'haider', text: 'My aunty needs her tablets from the chemist. I am under a truck. Please.', name: 'Under a truck', thing: 'ex.cashkit', what: 'the tablets', from: 'Parade Chemist', to: 'home:haider', pay: 60 },
  { who: 'haider', text: 'The library wants three books back. They are on my bench. City Hall takes them until tonight.', name: 'Three books', thing: 'ex.cashkit', what: 'the books', from: 'home:haider', to: 'City Hall', pay: 70 },
  { who: 'aunty', text: 'Harmz habibi. A plate for Prabh, he works too much. It is hot so do not brake hard.', name: 'A plate for Prabh', thing: 'ex.cart', what: 'the plate', from: 'home:aunty', to: 'work', pay: 0, food: true },
];
/** What Harmz can send them for. */
export const SEND = {
  collect: { name: 'Collect a debt', text: 'Somebody owes somebody. They come back with cash.', go: 'Send', gain: [140, 420] },
  ammo: { name: 'Ammunition', text: 'A box of rounds for every gun you own. $60 for expenses.', go: 'Send  $60', cost: 60 },
  car: { name: 'Bring my car', text: 'They fetch the car you drove last and leave it at the kerb.', go: 'Send' },
  food: { name: 'Something to eat', text: 'Number four, no pickles. Health when they are back. $15.', go: 'Send  $15', cost: 15 },
};
const MESS = {
  prabh: { stuck: 'Small delay. Some boys are standing between me and the door. Come if you want to watch.', lost: 'The bag is not where the man said. I left it with a friend, he lost it. I am ashamed. Can you fetch it?' },
  linky: { stuck: 'broo so basically these guys think i stole their thing. i kinda did. HELP', lost: 'ok dont be mad. i put the bag down for ONE second. pretty sure its still there', walk: 'car broke down (i hit a tree) can u pick me up im just standing here' },
  haider: { stuck: 'Four men, one of me. I can count. Come quickly.', lost: 'I put the bag in the wrong van. The van drove off. It is stopped now. Can you get it? I am sorry.' },
};
const THANKS = { prabh: ['Good. You I can send.', 'Never a crease. Thank you.', 'You did not open it. I know, because you are still here.'], linky: ['legend', 'ur the best bro i owe u', 'what box lol'], haider: ['You drive well for somebody with no licence.', 'Thank you, brother.', 'She says you are a good boy.'], aunty: ['He ate all of it? Good. Next time bring him with you.'] };

export function createErrands({ story, crew, fighters, world, controls, wallet, weapons, combat, calls, audio, scene, physics, hud }) {
  const { missions, phone, save, later } = story, E = save.get('errands', { n: 0, done: 0, sent: 0, messed: 0 }), st = { next: ERRANDS.first, ask: null, askT: 0, out: {}, rest: {}, forced: null, last: null }, P = controls.player, focus = () => controls.focus(), flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)];
  const inCar = () => (controls.mode === 'drive' ? controls.car : null); let mesh = null, act = null;
  controls.interact.register({ id: 'errand-act', key: 'E', range: 2.3, enabled: () => !!act && controls.mode === 'walk', position: () => ({ y: P.position.y, ...act.at }), label: () => `Press E to ${act.label}`, action: () => { const a = act; act = null; a.go(); } });
  function where(k) {
    if (k === 'work') return { x: 640, z: -12, label: 'Round the back of Angry Jack\'s' }; if (k.startsWith('home:')) { const id = k.slice(5); if (id === 'aunty' || id === 'haider') return { x: FLAT.x + 1.6, z: FLAT.z - 2.4, label: 'The flats in the Hoodlands' }; const h = HOMES[id]; return { x: h.stand.x, z: h.stand.z, label: h.label }; }
    const q = [...(world.town?.places || []), ...world.places].find((p) => p.label === k); return { x: q.x, z: q.z, label: k };
  }
  const show = (id, p) => { hide(); mesh = new THREE.Mesh(modelGeometry(id), MAT.solid); mesh.castShadow = true; mesh.position.set(p.x, physics.groundAt(p.x, p.z) + 0.05, p.z); scene.add(mesh); }, hide = () => { if (mesh) scene.remove(mesh); mesh = null; };
  const free = () => !missions.active && !story.inDubai() && story.st.on, name = (id) => (id === 'aunty' ? 'Aunty' : CREW[id].name), dead = () => (combat.ko ? 'You were taken to hospital' : world.cutscene?.active === 'busted' ? 'The police got you' : null);
  /** Somewhere to stand near p that is not inside something. */
  function spot(p, r0 = 0) { const S = new physics.RAPIER.Ball(0.55); for (let k = 0; k < 60; k++) { const r = r0 + Math.sqrt(k) * 0.9, a = k * 2.4, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, y = world.terrain.getHeight(x, z); if ((physics.waterAt?.(x, z) ?? -1e9) > y) continue; if (!physics.world.intersectionWithShape({ x, y: y + 0.95, z }, { x: 0, y: 0, z: 0, w: 1 }, S)) return { x, z, label: p.label }; } return p; }

  // ---- they ask him ---------------------------------------------------------------------------------------------------------------------
  function ask(a = null) { const list = ASK.filter((q) => (q.who === 'aunty' ? crew.joined('haider') : crew.joined(q.who)) && q !== st.last); a ??= list.length ? pick(list) : null; if (!a) return false; st.last = st.ask = a; st.askT = ERRANDS.lapse; phone.text(a.who, { text: a.text, replies: [{ id: 'errand-yes', text: 'On it' }, { id: 'errand-no', text: 'Not today' }] }); return true; }
  function answer(id, r) {
    if (!/^errand/.test(r.id) || !st.ask || st.ask.who !== id) return false; const a = st.ask; st.ask = null; if (r.id === 'errand-no') { later(2, () => phone.text(id, { text: { prabh: 'Another time.', linky: 'np bro', haider: 'I understand.', aunty: 'You are busy. You are always busy.' }[id] })); return true; }
    if (!free()) { later(2, () => phone.text(id, { text: 'Finish what you are doing first.' })); return true; } later(0.6, () => { phone.close(); favour(a); }); return true;
  }
  function favour(a) {
    const A = spot(where(a.from), 1.2), B = spot(where(a.to), 0.6), far = Math.hypot(A.x - B.x, A.z - B.z); E.n++; const go = (p, label, then) => (r) => { r.d.ok = false; act = { at: p, label, go: () => { audio.gunClick?.('mag', 0.5); then?.(); r.d.ok = true; } }; };
    missions.add({ id: 'errand', quiet: true, name: a.name, giver: a.who, reward: 0, text: a.text, lost: dead, end: (r, ok) => { act = null; hide(); if (!ok) return; E.done++; save.touch(); if (a.pay) { const n = Math.round(a.pay * rnd(0.9, 1.25) / 5) * 5; wallet.add(n); hud.message(`Favour done  +$${n}`, 2.8, UI.money); } else hud.message('Favour done', 2.4, UI.money); later(4, () => phone.text(a.who, { text: pick(THANKS[a.who]) })); }, steps: [
      { text: `Pick up *${a.what}* at ${A.label}`, at: () => ({ ...A, r: 1.4 }), enter: (r) => { show(a.thing, A); go(A, `take ${a.what}`, hide)(r); }, until: (r) => r.d.ok || null },
      { text: `Bring *${a.what}* to ${B.label}`, time: Math.round(ERRANDS.time * (0.55 + far / 900)), late: 'Too late. They sorted it themselves.', at: () => ({ ...B, r: 1.6 }), enter: go(B, `hand over ${a.what}`), until: (r) => r.d.ok || null },
    ] }); missions.start('errand');
  }

  // ---- he sends them --------------------------------------------------------------------------------------------------------------------
  const rounds = () => Object.keys(weapons.arsenal.state.ammo || {}).filter((id) => weapons.arsenal.owns(id));
  function list(id) { const tired = st.rest[id] > 0 ? 'Just back' : ''; return Object.entries(SEND).map(([k, s]) => ({ id: k, ...s, no: tired || (st.out[id] ? 'Out already' : s.cost && wallet.cash < s.cost ? 'No cash' : k === 'car' && (!calls.st.last || calls.st.last.dead || controls.mode === 'drive') ? (controls.mode === 'drive' ? 'You are in it' : 'No car') : k === 'ammo' && !rounds().length ? 'No guns' : '') })); }
  function send(id, k) {
    const s = SEND[k]; if (!s || st.out[id] || list(id).find((q) => q.id === k)?.no) return false; if (s.cost) wallet.add(-s.cost); if (crew.st.on[id]) crew.leave(id, { quiet: true }); E.sent++; const bad = st.forced ?? Math.random() < ERRANDS.mess[id]; st.forced = null;
    st.out[id] = { k, t: rnd(...ERRANDS.away), bad }; crew.st.busy[id] = { text: { collect: 'Collecting a debt.', ammo: 'Getting ammunition.', car: 'Fetching your car.', food: 'Getting you a number four.' }[k] }; crew.M[id].away = true; hud.message(`${name(id)} is on the way`, 2.4); save.touch(); return true;
  }
  function home(id, o) {
    const s = SEND[o.k]; crew.st.busy[id] = null; delete st.out[id]; st.rest[id] = ERRANDS.rest;
    if (o.k === 'collect') { const n = Math.round(rnd(...s.gain) / 10) * 10; wallet.add(n); phone.text(id, { text: { prabh: `He paid. $${n}. He also apologised.`, linky: `GOT IT. $${n}. wait there was more. no there wasnt`, haider: `$${n}. He tried to pay with a car battery. I took both.` }[id] }); }
    if (o.k === 'ammo') { for (const g of rounds()) weapons.arsenal.addAmmo(g, 60); phone.text(id, { text: { prabh: 'Your boxes are at the door. Use them wisely.', linky: 'got ur ammo bro. they look at u funny in there', haider: 'Ammunition is with you. I checked every round.' }[id] }); hud.message('Ammunition delivered', 2.4, UI.money); }
    if (o.k === 'food') { combat.setHp(Math.min(100, combat.hp + 60)); phone.text(id, { text: { prabh: 'Number four. I made it myself.', linky: 'got ur burger. i had some of the fries. ok all of the fries', haider: 'Eat while it is warm.' }[id] }); hud.message('Health restored', 2.4, UI.money); }
    if (o.k === 'car') { const c = calls.st.last, at = c && calls.kerb(focus()); if (at && controls.mode !== 'drive') { combat.repairCar(c); c.body.teleport(at.x, world.terrain.getHeight(at.x, at.z) + 0.5, at.z, at.yaw); hud.message('Your car is at the kerb', 2.6, UI.money); phone.text(id, { text: { prabh: 'Your car. Full tank.', linky: 'parked ur car. the scratch was already there', haider: 'Your car. I tuned the idle, it was bothering me.' }[id] }); } else phone.text(id, { text: 'I could not find you. It is where you left it.' }); }
  }
  /** It went wrong: what now. */
  function messUp(id, o) {
    const kinds = Object.keys(MESS[id]), k = o.how || pick(kinds), near = pick(['City Parking', 'Terrace Stadium', 'Central Gardens', 'Industrial Estate', 'City Plaza', 'Wattle Park'].filter((l) => flat(where(l), focus()) > 90)), at = spot(where(near), 3); E.messed++; o.mess = { k, at, near }; o.t = 1e9; crew.st.busy[id] = { text: 'Something went wrong.' };
    phone.text(id, { text: `${MESS[id][k]} (${near})`, replies: [{ id: 'mess-go', text: 'I am coming' }, { id: 'mess-no', text: 'Sort it out yourself' }] }); save.touch();
  }
  function rescue(id) {
    const o = st.out[id]; if (!o?.mess) return; const { k, at } = o.mess, f = crew.M[id], done = (ok) => { act = null; hide(); fighters.clearFoes(); f.scripted = false; f.hold = false; f.calm = !crew.st.on[id]; f.floor = 0; if (ok) { f.away = true; crew.st.on[id] = false; home(id, o); } else { crew.st.busy[id] = null; delete st.out[id]; st.rest[id] = ERRANDS.rest; f.away = true; crew.st.on[id] = false; } };
    const stand = () => { f.scripted = true; f.home = false; f.hold = true; f.calm = true; crew.put(f, { x: at.x, z: at.z }); f.away = false; f.action = k === 'walk' ? 'phone' : 'startled'; f.face = null; }, steps = k === 'lost' ? [
      { text: `Get the *bag* back at ${at.label}`, time: 170, late: 'Somebody else found it', at: () => ({ ...at, r: 1.4 }), enter: (r) => { r.d.ok = false; show('ex.moneybag', at); act = { at, label: 'take the bag', go: () => { hide(); r.d.ok = true; } }; }, until: (r) => r.d.ok || null }] : k === 'walk' ? [
      { text: `Pick *${name(id)}* up at ${at.label}`, at: () => ({ ...at, r: 5 }), enter: stand, leave: () => { f.scripted = false; f.hold = false; crew.join(id, { at: { x: f.pos.x, y: f.pos.y, z: f.pos.z, yaw: f.yaw }, quiet: true }); } },
      { text: `Drive *${name(id)}* home`, at: () => { const h = where(`home:${id}`); return { x: h.x, z: h.z, r: 9, label: h.label }; }, until: () => { const h = where(`home:${id}`); return flat(focus(), h) < 13 && (!inCar() || Math.abs(inCar().body.state.speed) < 2) ? true : null; } }] : [
      { text: `Get to *${name(id)}* at ${at.label}`, at: () => ({ ...at, r: 16 }), enter: () => { stand(); f.floor = 40; for (const [x, z] of [[2.2, 1], [-2, 1.4], [0.3, 2.7], [-1.4, -2.2]]) fighters.add({ id: `mess-${x}`, look: CREW.gang[Math.abs(Math.round(x)) % 4], x: at.x + x, z: at.z + z, yaw: Math.atan2(-x, -z), hp: 62, group: 8, action: 'look' }); } },
      { text: () => `Get them off *${name(id)}*  *${fighters.foes(8).length} left*`, enter: () => { for (const q of fighters.foes(8)) { q.awake = true; q.action = null; } f.hold = false; f.calm = false; f.awake = true; f.fists = true; f.action = null; }, until: () => (!fighters.foes(8).length ? true : null), leave: () => { f.fists = false; } }];
    missions.add({ id: 'mess', quiet: true, name: 'Sorting it out', giver: id, reward: 0, text: '', lost: dead, end: (r, ok) => done(ok), steps }); missions.start('mess');
  }
  function onReply(id, r) {
    if (answer(id, r)) return; if (r.id === 'mess-no') { const o = st.out[id]; if (!o) return; crew.st.busy[id] = null; delete st.out[id]; st.rest[id] = ERRANDS.rest; later(3, () => phone.text(id, { text: { prabh: 'Fair. I will walk home and think about it.', linky: 'cold bro. cold', haider: 'Understood. I will find a way.' }[id] })); }
    if (r.id === 'mess-go') { if (!free()) { const o = st.out[id]; if (o) later(3, () => { if (st.out[id]) phone.text(id, { text: 'Finish that first. I wait.', replies: [{ id: 'mess-go', text: 'I am coming' }] }); }); return; } later(0.6, () => { phone.close(); rescue(id); }); }
  }
  crew.send = send; crew.errands = list;
  return {
    st, E, ask, send, list, onReply, messUp, rescue, favour,
    update(dt) {
      if (dt <= 0) return; for (const id of crew.IDS) { if (st.rest[id] > 0) st.rest[id] -= dt; const o = st.out[id]; if (!o || o.mess) continue; if (story.inDubai()) continue; if ((o.t -= dt) <= 0) (o.bad ? messUp : home)(id, o); }
      if (st.ask && (st.askT -= dt) <= 0) { const t = phone.threads[st.ask.who]; if (t) t.replies = null; st.ask = null; }
      if (!free() || !crew.joined('prabh') || !missions.isDone('crew1') || controls.mode === 'pilot') return; if ((st.next -= dt) <= 0) { st.next = rnd(...ERRANDS.every); if (!st.ask) ask(); }
    },
  };
}
