// The story: time, money, people. Everything tunable lives here.
export const STORY = {
  day: { minutes: 20, start: 9, report: 21.5 },          // a full 24 hours in 20 real minutes; Yahu writes at `report`
  save: 'gta-story',
  contacts: {
    yahu: { name: 'Big Yahu', photo: 'big-yahu', color: '#7a3b8f' },
    cleaner: { name: 'SL Cleaner', photo: 'sl-cleaner', color: '#2f8a6a' },
    sunny: { name: 'Sunny (Promoter)', photo: 'sunny', color: '#d8a33a' },
    farmer: { name: 'Redbank Farm', photo: 'redbank-farm', color: '#8a6a3a' },
    pizza: { name: 'Pizza Napoli', photo: 'pizza-napoli', color: '#c4473a' },
    prabh: { name: 'Prabh', photo: 'prabh', color: '#c9682f' },
    linky: { name: 'Linky', photo: 'linky', color: '#7fa3c4' },
    haider: { name: 'Haider', photo: 'haider', color: '#6f7a52' },
    aunty: { name: 'Haider\'s aunty', photo: 'aunty', color: '#8a4a66' },
    lake: { name: 'Lake Runners', photo: 'lake-runners', color: '#2a6f98' },
  },
  claudePro: 34,
  /** Terrace Airport: where Sunny waits [x, z, yaw], where the private jet stands, and the runway for the film. */
  sunny: [541, -540.5, 0], jet: [662, -604], takeoff: { x: 330, z: -705, yaw: Math.PI / 2 },
  /** Where SL Cleaner loiters and the way he runs. */
  cleaner: { x: 505, z: -93.5, yaw: 0.4, route: [[530, -93.5], [560, -93.5], [592, -93.5], [604, -80], [592, -66], [540, -64], [500, -64], [470, -64]] },
  pigeon: {
    hp: 40, radius: 0.55, patch: 135, reward: 400, finalReward: 5000, watch: 26, near: 42, spook: 16, speed: 17, dash: 27, tired: 9, rest: 5, dodge: 7,
    /** Each one keeps to its own part of town and moves between these perches: [x, z, height above ground]. */
    list: [
      { id: 'p1', nick: 'Pigeon 1', area: 'Grand Terrace', poles: true, perches: [[18, 34, 9], [70, -78, 7], [-60, 78, 8], [118, -30, 9], [160, -120, 7]] },
      { id: 'p2', nick: 'Pigeon 2', area: 'Town Centre', perches: [[546, -20, 10], [470, -100, 9], [430, -72, 9], [505, -30, 9], [392, -60, 8]] },
      { id: 'p3', nick: 'Pigeon 3', area: 'Terrace Beach', perches: [[800, 90, 5], [860, 92, 6], [706, 58, 5], [760, 60, 9], [800, 170, 5]] },
      { id: 'p4', nick: 'Pigeon 4', area: 'Gumleaf Orchard Farm', perches: [[20, -340, 15], [-40, -350, 11], [55, -310, 7], [65, -455, 10], [-120, -335, 7]] },
      { id: 'p5', nick: 'The Golden Pigeon', area: 'Industrial Estate', gold: true, perches: [[920, -448, 25], [835, -330, 16], [745, -400, 14], [700, -556, 38], [880, -300, 14]] },
    ],
  },
};
