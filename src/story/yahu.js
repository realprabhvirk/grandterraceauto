// Big Yahu. He never calls, he texts. As long as one of his robot pigeons still flies he knows what Harmz did today and says so every evening.
import { makeRng } from '../utils/rng.js';
import { SPY } from './spyShot.js';
const LOOKING = {
  drive: ['Both hands on the wheel, Harmz.', 'You missed the indicator.', 'That is not your usual car.'], shop: ['Buying something nice?', 'I would have got the other one.'], water: ['The patka floats. Good to know.', 'You swim like a wardrobe.'], fight: ['Left hook needs work.', 'He did not deserve that. Well. Maybe.'], gun: ['Put that down. You will hurt my birds.', 'Aim lower. No. Higher. Nowhere near me.'], night: ['It is late. I am awake. So are they.', 'Night mode is excellent on this one.'],
  walk: ['Look up and to the left. No. My left.', 'Nice walk. I like that street too.', 'Is that a new shirt?', 'You blinked. I have it on file.', 'Shoulders look big from up here.'],
};
const DROP = { 4: ['Did you just break one of my birds?', 'She had a name. It was Unit Two.'], 3: ['That is two now. This is not funny Harmz.', 'Do you know what a lens costs?'], 2: ['Three. You are hurting a small business.', 'I am moving the others. You will not find them.'], 1: ['One left. The gold one. You will never catch her.', 'She does ninety. I built her angry.'], 0: ['...', 'All five. Fine. I can see nothing. It is very dark in here.', 'You win Harmz. I am selling the garage and taking up fishing.', 'Nice patka though.'] };
const OPEN = ['Evening Harmz. Here is your day.', 'Day report. Do not delete this one.', 'Good evening. I kept notes.', 'Sitting comfortably? I watched all of it.'], SHUT = ['Sleep well. They will not.', 'Same time tomorrow.', 'Lock the back door. Or do not. I will see either way.', 'Proud of you. Worried, but proud.'];
const REPLY = ['Big Yahu.', 'I know what you had for breakfast. I have birds.', 'Five of them. Little lenses where the eyes go. You will not find them.', 'No.', 'I am thinking about it.', 'I do not come out. I have birds for that.', 'Morning Harmz. Orange patka today. Strong choice.', 'Where are you. The birds do not have passports.'];
/** The evening report out loud: the numbers stay on the screen, he says what he thinks of it. */
const ALOUD = [
  [/^you took/, 'You took vehicles that are not yours. Again.'], [/^the cops/, 'The police were looking for you. I could have told them where you were.'], [/^you knocked out/, 'You put somebody on the floor. I watched it twice.'], [/^you were throwing/, 'You have been throwing punches.'], [/^you fired/, 'I heard shots. My birds heard shots.'],
  [/^you ended up in hospital/, 'You ended up in hospital. I did not send flowers.'], [/^you were in the air/, 'You were flying today. That is my sky.'], [/^you jumped out/, 'You jumped out of something. Why would you do that.'], [/on the water$/, 'You went out on the water.'], [/^you swam/, 'You went swimming. In your patka.'], [/^you cut/, 'You drove through somebody else\'s farm.'], [/^you bought/, 'You went shopping.'], [/^you drove/, 'You drove around. A lot.'], [/^you walked/, 'You went for a walk.'], [/^you were hanging/, 'I have a list of the places you were hanging around.'], [/^you made/, 'You made some money. I know how much.'], [/^you did nothing/, 'You did nothing at all today. Suspicious.'],
];
const BIRDS = ['All five birds are up.', 'Some of my birds are still up. That is plenty.'];
/** Everything he can say: each has a recording (tools/voices/lines.json). */
export const YAHU_SAYS = [...Object.values(LOOKING).flat(), ...Object.values(DROP).flat().filter((t) => t !== '...'), ...OPEN, ...SHUT, ...REPLY, ...ALOUD.map((a) => a[1]), ...BIRDS];
export function createYahu({ save, phone, journal, pigeons, clock, controls, melee, weapons, world, missions }) {
  const d = save.get('yahu', { stage: 0, t: 0, reports: 0, photos: 0, last: 0 }), rng = makeRng(60 + d.reports * 7 + d.photos), later = [], st = { want: null, watch: 0, cool: SPY.first }; const said = {};
  const text = (t, delay = 0, o = {}) => later.push({ t, delay, ...o }), pick = (k) => { const L = LOOKING[k], i = ((said[k] ??= Math.floor(rng.next() * L.length)) + 1) % L.length; said[k] = i; return L[i]; };
  const mood = () => { const p = controls.player.state; return p.swim ? 'water' : weapons.arsenal.armed ? 'gun' : melee.st.t && melee.st.t < 6 ? 'fight' : controls.mode === 'drive' ? 'drive' : clock.hour > 20.5 || clock.hour < 5 ? 'night' : world.lighting.indoors ? 'shop' : 'walk'; };
  phone.hooks.onReply = (id, r) => { api.onReply?.(id, r); if (id !== 'yahu') return; if (r.id === 'who') { text('Big Yahu.', 2); text('I know what you had for breakfast. I have birds.', 5); text('Five of them. Little lenses where the eyes go. You will not find them.', 9, { then: () => { d.stage = 2; save.touch(); missions.start('pigeons'); } }); } else if (r.id === 'stop') text(pigeons.left > 1 ? 'No.' : 'I am thinking about it.', 3); else if (r.id === 'come') text('I do not come out. I have birds for that.', 3); };
  const api = {
    d, st, onReply: null, get gone() { return pigeons.left === 0 && d.stage >= 2; },
    hello() { if (d.stage) return; d.stage = 1; save.touch(); text('Morning Harmz. Orange patka today. Strong choice.', 0, { replies: [{ id: 'who', text: 'Who is this?' }] }); },
    /** The evening text: everything he did today, as long as a pigeon is left to see it. */
    report(day) {
      if (d.stage < 1 || d.stage >= 9) return null; if (!pigeons.left) return null; const f = journal.facts(), n = pigeons.left, body = f.slice(0, 7).map((s) => s[0].toUpperCase() + s.slice(1) + '.').join('\n'), m = `${rng.pick(OPEN)} Day ${day}.\n\n${body}\n\n${n === 5 ? 'All five birds are up.' : `${n} bird${n > 1 ? 's' : ''} still up. That is plenty.`} ${rng.pick(SHUT)}`; d.reports++; save.touch(); const say = [OPEN.find((o) => m.startsWith(o)), ...f.map((s) => ALOUD.find(([r]) => r.test(s))?.[1]).filter(Boolean).slice(0, 4), BIRDS[n === 5 ? 0 : 1], SHUT.find((o) => m.endsWith(o))]; phone.text('yahu', { text: m, say, replies: [{ id: 'stop', text: 'Stop watching me' }, { id: 'come', text: 'Come and say it to my face' }] }); return m;
    },
    dropped(left) { if (d.stage < 2) d.stage = 2; DROP[left].forEach((t, i) => text(t, 3 + i * 5)); if (!left) { d.stage = 9; phone.threads.yahu && (phone.threads.yahu.replies = null); } save.touch(); },
    /** At random moments the nearest bird that still flies takes his picture. story.js makes it (spyShot.js). */
    watched(birds, at, dt) { if (d.stage < 2 || d.stage >= 9 || !birds.length) return; st.cool -= dt; if (st.cool > 0 || st.want || phone.open) return; st.cool = SPY.wait[0] + Math.random() * (SPY.wait[1] - SPY.wait[0]); st.want = birds.reduce((a, b) => (b.pos.distanceToSquared(at) < a.pos.distanceToSquared(at) ? b : a)); },
    photo(img) { d.photos++; save.touch(); phone.text('yahu', { text: pick(mood()), img }); }, update(dt) { for (const q of later) q.delay -= dt; const i = later.findIndex((q) => q.delay <= 0); if (i >= 0) { const q = later.splice(i, 1)[0]; phone.text('yahu', { text: q.t, replies: q.replies }); q.then?.(); } }, get pending() { return later.length; },
  };
  return api;
}
