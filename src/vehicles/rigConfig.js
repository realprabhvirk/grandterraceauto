// What the special vehicles can do (vehicleRigs.js). Seconds, metres, rounds per second, dollars.
export const RIG = {
  forklift: { up: 2.2, speed: 0.7 },
  harvester: { reach: 1.1, pay: 0.35, reelSpeed: 3.5, regrow: 240, regrowDistance: 180 }, // pay per plant cut; crops grow back once you have gone
  gun: { rps: 9, v: 620, dmg: 5, spread: 0.008, life: 1.1 },
  tank: { shellV: 240, reload: 2.6, r: 7, dmg: 120, spread: 0.002, kick: 0.9 },
  heli: { rps: 12, v: 640, dmg: 4, spread: 0.01, life: 1.3, rocketV: 170, rocketR: 5.5, rocketDmg: 80, rocketGap: 0.55 },
  aimRange: 420,
};
