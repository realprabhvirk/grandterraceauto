// Every number of Stoneleaf Garrison and the army. Fictional: invented names, plain colours, no real unit or insignia.
// The flags below replace the old "blanks only" rule at the owner's request; set hostile to false to go back to it.
export const ARMY = {
  hostile: true,        // may shoot at a stolen aircraft and its thief
  jetsStealable: true,  // the parked fighters can be taken
  explosions: true,     // shells and missiles make blasts (false: only smoke)

  label: 'Stoneleaf Garrison', h: -4.4, seed: 6262,
  olive: { base: '#6f7350', tail: '#4c5138' }, desert: { base: '#a3946a', tail: '#75694a' }, jet: { base: '#7d8a90', tail: '#56646c', stripe: '#c9682f' }, jetB: { base: '#8b9180', tail: '#5d6658', stripe: '#d0a23a' },
  wall: '#cfc6b0', wallB: '#b9b096', trim: '#59603f', roof: '#7b8288', door: '#6b7050',

  site: { x0: -1445, x1: -482.5, z0: -757.5, z1: 62.5 },
  runway: { x0: -1435, x1: -495, z: -710, halfW: 22.5 },
  gates: [{ x: -482.5, z: -252, w: 11 }, { x: -482.5, z: -655, w: 11 }, { x: -1360, z: 62.5, w: 11 }],
  shelters: [-572.5, -597.5, -622.5, -647.5], shelterZ: -597, // open north, towards the runway
  /** More fighters in the open, ready to go: [x, z, yaw]. Two on the apron, two at the edge of the runway, already turned towards it. */
  outside: [[-585, -674, -Math.PI * 0.8], [-610, -674, -Math.PI * 0.8], [-655, -676, -Math.PI * 0.8], [-680, -676, -Math.PI * 0.8]],
  respawnJet: 45,       // s before an empty shelter is filled again (only while nobody is near)

  // --- What shoots -------------------------------------------------------------------------------------
  // gun = tracer rounds { rps, burst, pause, v m/s, dmg, spread rad, range }, sam / air = missiles { range, reload, first }
  kinds: {
    aa: { hull: 'apc', hp: 140, gun: { rps: 11, burst: 16, pause: 1.5, v: 620, dmg: 2.6, spread: 0.014, range: 850 }, ring: [0, 1.98, -0.55], pivot: [0, 0.62, 0.1], muzzles: [[0.77, 0.01, 2.3], [-0.77, 0.01, 2.3]], pitch: [-0.1, 1.45] },
    sam: { hull: 'apc', hp: 120, sam: { range: 1500, reload: 11, first: 6 }, ring: [0, 1.98, -0.55], pivot: [0, 1.05, -0.1], muzzles: [[-0.98, 0.12, 2.4], [-0.36, 0.12, 2.4], [0.36, 0.12, 2.4], [0.98, 0.12, 2.4]], pitch: [0.1, 1.3] },
    tank: { hull: 'tank', hp: 320, shell: { v: 260, reload: 5.5, range: 420, r: 6, dmg: 70, spread: 0.02 }, gun: { rps: 8, burst: 8, pause: 2.2, v: 560, dmg: 1.6, spread: 0.022, range: 450 }, ring: [0, 1.62, 0.1], pivot: [0, 0.38, 1.35], muzzles: [[0, 0, 5.3]], pitch: [-0.12, 0.42] },
    jeep: { hull: 'jeep', hp: 60, gun: { rps: 9, burst: 9, pause: 1.4, v: 560, dmg: 1.3, spread: 0.022, range: 380 }, ring: [0, 2.0, -1.25], pivot: [0, 0, 0], muzzles: [[0, 0.04, 1.1]], pitch: [-0.3, 1.2] },
  },
  heli: { hp: 110, v: 48, alt: 34, standOff: 95, gun: { rps: 10, burst: 12, pause: 1.6, v: 560, dmg: 1.5, spread: 0.02, range: 420 } },
  jetAi: { clear: { look: 700, sec: 2.4, miss: 60, push: 1.3 }, /* m, s, m: steer away when two will pass closer than `miss` */ gun: { rps: 14, burst: 14, pause: 1.6, v: 800, dmg: 2.2, spread: 0.008, range: 700 }, missile: { range: 1300, min: 260, cone: 0.35, reload: 14, first: 9 }, minAgl: 55 },
  soldier: { hp: 60, gun: { rps: 7, burst: 6, pause: 1.9, v: 640, dmg: 0.9, spread: 0.03, range: 300 } },
  personDmg: 2.2,       // rounds hurt the player on foot this much more than an aircraft's skin
  carDmg: 1.3,

  // --- Missiles and rounds ----------------------------------------------------------------------------
  missile: { v: 270, accel: 190, turn: 0.82, life: 8, fuse: 6, r: 10, dmg: 44, armT: 0.25, flareChance: 0.8 },
  jetMissile: { v: 290, accel: 210, turn: 1.45, life: 9, fuse: 6, r: 11, dmg: 210, armT: 0.25, flareChance: 0 }, // yours: one is enough for most things
  samMissile: { v: 250, accel: 150, turn: 0.68, life: 10, fuse: 6.5, r: 11, dmg: 42, armT: 0.4, flareChance: 0.72 },
  missileGap: 4.2, // s between any two launches at you, whoever fires
  rounds: 260, missiles: 28, tracerLen: 7,

  // --- The response -----------------------------------------------------------------------------------
  // plane: a stolen aeroplane. army: a stolen fighter. n = units on the ground near you, delay = s until the first shot.
  plane: { delay: 7, ground: ['aa', 'jeep', 'aa'], jets: 1, jetAfter: 28, helis: 1, heliAfter: 18, jetMissiles: false },
  army: { delay: 3, ground: ['aa', 'sam', 'tank', 'jeep', 'aa', 'sam'], jets: 3, jetAfter: 10, helis: 2, heliAfter: 16, jetMissiles: true },
  /** A stolen fighter: it starts small and grows with what you do. at = offence points that bring the next step, stars = wanted level then.
   *  radar false: you are only seen by what is near you, so you can outrun it. */
  hunt: [
    { at: 0, stars: 3, delay: 6, ground: [], jets: 0, jetAfter: 0, helis: 2, heliAfter: 5, jetMissiles: false, radar: false, say: 'Two helicopters are after you. You are faster.' },
    { at: 4, stars: 4, delay: 2, ground: [], jets: 1, jetAfter: 2, helis: 2, heliAfter: 2, jetMissiles: false, radar: false, say: 'They are sending a fighter' },
    { at: 10, stars: 4, delay: 2, ground: [], jets: 2, jetAfter: 2, helis: 2, heliAfter: 2, jetMissiles: false, radar: true, say: 'Two fighters now' },
    { at: 18, stars: 5, delay: 2, ground: ['aa'], jets: 3, jetAfter: 2, helis: 2, heliAfter: 2, jetMissiles: true, radar: true, say: 'Three fighters, with missiles' },
    { at: 28, stars: 5, delay: 2, ground: ['aa', 'jeep', 'aa'], jets: 4, jetAfter: 2, helis: 2, heliAfter: 2, jetMissiles: true, radar: true, say: 'Four fighters. They mean it.' },
    { at: 42, stars: 5, delay: 2, ground: ['aa', 'sam', 'tank', 'aa', 'sam'], jets: 5, jetAfter: 2, helis: 2, heliAfter: 2, jetMissiles: true, radar: true, say: 'The whole army is after you' },
  ],
  /** Offence points: a missile or a cannon round into a building, a car or a person hit, one of theirs shot at (at most every armyGap s). */
  offence: { building: 2.5, round: 0.12, car: 1, person: 1, army: 1, armyGap: 1.2 },
  wounds: { max: 48, burn: 45, size: [9, 13], least: 2.6 }, // marks and fires on buildings that are hit: how many, s, m (smaller where the wall is smaller)
  tallest: 160,         // m above sea level: below this a missile or round looks for walls
  spawnMin: 170, spawnMax: 520, dropDist: 900, replace: 11, driveV: 17,

  // --- The player's fighter --------------------------------------------------------------------------
  fighter: { rounds: 500, missiles: 12, flares: 24, rps: 18, roundV: 900, dmg: 13, spread: 0.0035, lockCone: 0.34, lockRange: 1500, lockTime: 0.9, airFirst: 0.22, missileGap: 0.55, flareSet: 3, flareGap: 0.5, rearm: 1.2, aimAssist: 0.05 },
};
