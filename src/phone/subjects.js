// What is worth photographing, how much it impresses people, and what they say about it. Pure data plus one framing test.
import * as THREE from 'three';
/** value: larp points for a clean first photo. */
export const KINDS = {
  jet: { label: 'Private jet', value: 17, by: ['Wheels up. Emails off.', 'Commercial could never.', 'My other car is this.'] },
  yacht: { label: 'Yacht', value: 16, by: ['Office for the week.', 'She is rented. By me. Forever.', 'Sea view, all of it.'] },
  supercar: { label: 'Supercar', value: 14, by: ['Picked the loud one.', 'It was this or a house.', 'Zero to broke in 2.9.'] },
  jetski: { label: 'Jet ski', value: 13, by: ['Meeting ran long.', 'Cardio.', 'Salt water, no worries.'] },
  heli: { label: 'Helicopter', value: 15, by: ['Beat the traffic.', 'Rooftop to rooftop.'] },
  dinner: { label: 'Dinner', value: 12, by: ['Gold on a steak because why not.', 'Table for one. Bill for nine.'] },
  tower: { label: 'Skyline', value: 9, by: ['Which floor? Yes.', 'Good morning from the top.'] },
  mall: { label: 'The mall', value: 9, by: ['Only came in for socks.', 'Closed it for an hour.'] },
  gold: { label: 'Gold', value: 13, by: ['Heavy is the wrist.', 'By weight, please.'] },
  pool: { label: 'Rooftop pool', value: 12, by: ['Infinity pool, finite budget.', 'Do not disturb.'] },
  boat: { label: 'Boat', value: 6, by: ['Captain now.'] }, car: { label: 'Car', value: 3, by: ['New whip.'] }, plane: { label: 'Plane', value: 7, by: ['Up there somewhere.'] }, army: { label: 'Tank', value: 6, by: ['Do not ask.'] },
  farm: { label: 'Farm machine', value: 4, by: ['Agri business.'] }, landmark: { label: 'Landmark', value: 4, by: ['Tourist for a day.'] }, me: { label: 'Selfie', value: 3, by: ['Patka on straight.', 'Built different.'] },
};
/** People who only exist in the comments. */
export const BOTS = ['jessica_real_88', 'mike.fitness.pro', 'laylaa.x9', 'crypto_dan_4417', 'sofia__official__', 'david.j.realperson', 'hustle.with.greg', 'anna_not_a_robot', 'billionaire.mindset7', 'priya.travels.xx', 'tom_h_19283746', 'luxury.daily.feed', 'emma.k.genuine', 'user8827364551', 'coach.ravi.wins', 'olivia.humanperson', 'steve_likes_things', 'nat.lifestyle.nat'];
export const SAY = {
  any: ['Wow. So inspiring. As a human I relate.', 'King behaviour', 'Teach me sir', 'I showed my wife and she has left', 'This changed my life at 3.04 am', 'Great post! Click my page for free followers', 'Real ones know', 'How do I get this money? I have $11', 'Respect from my country to your country', 'Beautiful picture dear, are you single', 'My cousin made $9,400 a week doing this', 'first', 'Second. Also I have a mother and a dog.', 'Crying in the club rn'],
  jet: ['Is this economy?', 'I also own seven plane', 'The seat has more legs than me'], yacht: ['Bro bought the ocean', 'What is the wifi password on the boat', 'Permission to come aboard and stay'], supercar: ['The car is so car', 'What does it do per gallon of money', 'I heard this through the screen'], jetski: ['The splash is personally for me', 'Wet AND rich'], dinner: ['Did you eat the gold', 'I am having toast. Congratulations.'], tower: ['Is that the moon next to you', 'I can see my house. It is small.'], mall: ['Buy me one of everything'], gold: ['My eyes. Thank you.', 'That is 400 of my rents'], pool: ['The water looks expensive'], heli: ['Your hair survived this?', 'The chopper is chopping'], me: ['The patka is undefeated', 'Shoulders arrived before you did', 'Skincare routine??'], video: ['Watched it nine times', 'The camera work. The sound. The man.'],
};
/** Comments from people who do not buy it: these cost larp. */
export const DOUBT = {
  any: ['I saw you at the Quick Stop on Tuesday', 'The price tag is still on', 'This is a showroom. I work there.', 'He asked the owner to take this. I was the owner.', 'Same shirt in every photo, millionaire btw', 'Nobody rich says rich', 'My uncle cleans that exact one', 'He owes my cousin $34', 'Ratio', 'Sir this is a car park', 'Rented for the hour. I can see the clipboard.', 'Your mum just commented on the other one', 'I have seen better lies on a CV', 'Blink twice if it is not yours'],
  jet: ['That jet has not moved in three photos', 'The stairs are still attached bro', 'Is the pilot in on this'], yacht: ['The captain is looking at you funny', 'Day trippers, back of the boat please'], supercar: ['He does not even have the keys', 'The handbrake is on and so is the act', 'Security is walking over behind you'], jetski: ['That is a half hour rental, I do the wristbands', 'Life jacket says PROPERTY OF BEACH HIRE'], dinner: ['One steak, four photos, no bites', 'He split the bill with the waiter'], tower: ['Observation deck is open to everybody', 'That lift is free'], mall: ['The bag is empty', 'He bought a pretzel'], gold: ['That is going to turn your neck green', 'Chocolate coin energy'], pool: ['Hotel guests only sir', 'Room service just asked who he is'], heli: ['Has it ever taken off', 'That is the traffic report helicopter'],
  me: ['Is that a filter or a different man', 'The shoulders are real, the rest I doubt'], video: ['I can hear somebody asking for it back', 'Turn the sound up. That is the owner.'], old: ['You already posted this', 'Seen it. Next.', 'Same one again? Unfollowing'], blur: ['What am I looking at', 'Lovely photo of a wall', 'Rich in what, pixels'],
};
const _v = new THREE.Vector3(), _d = new THREE.Vector3();
/** What the camera has in frame, best first: [{ kind, label, share (of picture height), centre, using }]. */
export function inFrame(camera, list, { physics, exclude }) {
  const out = []; camera.updateMatrixWorld(); const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  for (const s of list) {
    _v.copy(s.pos); const d = _v.distanceTo(camera.position); if (d > (s.r || 3) * 40 + 40) continue; _d.copy(_v).project(camera); const riding = s.using && d < s.r * 2 + 4; if (!riding && (_d.z > 1 || Math.abs(_d.x) > 0.96 || Math.abs(_d.y) > 0.98)) continue; const share = riding ? 0.45 : Math.min(1.4, s.r / (d * tan)); if (share < 0.05) continue; // sitting on it counts, even if most of it is below the picture
    if (physics && !s.using && d > s.r * 1.3) { _d.subVectors(_v, camera.position).divideScalar(d); const hit = physics.world.castRay(new physics.RAPIER.Ray(camera.position, _d), d, true, undefined, undefined, exclude); if (hit && hit.timeOfImpact < d - s.r * 1.35) continue; }
    _d.copy(s.pos).project(camera); const centre = 1 - Math.min(1, Math.hypot(_d.x, _d.y) / 1.2), K = KINDS[s.kind]; if (K) out.push({ ...s, share, centre, weight: K.value * (0.45 + 0.55 * Math.min(1, share / 0.3)) * (0.6 + 0.4 * centre) * (s.using ? 1.6 : 1) });
  }
  return out.sort((a, b) => b.weight - a.weight);
}
/** Points for a post. seen = how often this kind was posted before. */
export function rate(subject, { selfie = false, video = false, moving = false, golden = false, seen = 0 } = {}) {
  if (!subject) return selfie ? 2 : 0; const K = KINDS[subject.kind], frame = Math.min(1, subject.share / 0.28) * (subject.share > 1.2 ? 0.7 : 1); let p = K.value * (0.4 + 0.45 * frame + 0.15 * subject.centre);
  if (selfie) p *= 1.3; if (subject.using) p *= 1.2; if (video) p *= moving ? 1.3 : 0.9; if (golden) p *= 1.12; return p * 0.45 ** Math.max(0, seen - (selfie || video ? 1 : 0) * 0.5);
}
