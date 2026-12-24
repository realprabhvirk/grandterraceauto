// Fists. t = length of the move, hit = when it lands (share of t), reach in metres, push = how hard they are knocked back (m/s).
export const MELEE = {
  combo: [
    { pose: 'jab', t: 0.30, hit: 0.42, dmg: 11, reach: 1.75, push: 1.4 },
    { pose: 'cross', t: 0.34, hit: 0.42, dmg: 14, reach: 1.8, push: 1.8 },
    { pose: 'hook', t: 0.40, hit: 0.45, dmg: 18, reach: 1.75, push: 2.4 },
    { pose: 'kick', t: 0.55, hit: 0.48, dmg: 26, reach: 2.1, push: 4.6 },
  ],
  chain: 0.55,          // s after a move in which the next click continues the combo
  lockRange: 3.4,       // m: turn towards the nearest person in front of the camera
  arc: 1.15,            // rad either side of straight ahead that still lands
  lunge: 3.2,           // m/s towards the target while striking
  block: 0.2,           // share of damage that gets through a block
  carDmg: 0.6, carReach: 1.5,
  down: 9,              // s on the ground after being knocked out (then they get up and leave)
  stagger: 0.42,
  // People who hit back.
  brawler: 0.38,        // share of adults who fight instead of running
  npc: { dmg: 6, gap: [0.9, 1.7], reach: 1.55, speed: 3.6, giveUp: 14, windup: 0.38, tough: 1.35 },
};
