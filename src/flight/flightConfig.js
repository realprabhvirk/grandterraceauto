// Every number of the flying side: how each aircraft handles, breaks, and what the pilot sees. Speeds in m/s.
// Local space as in the models: +Z nose, +Y up, +X = the left wing, origin on the ground under the fuselage.
const deg = Math.PI / 180;

/**
 * vs stall, vr rotate, vmax level top speed, boost = afterburner top speed. accel at full throttle, idle = share left at
 * zero throttle. pitch / roll / yaw = full-stick rates (rad/s). g = most lift. wheels: [x, z, share of the weight].
 * parts: colliders and break-off boxes. seat = hips of the pilot, eye = cockpit camera.
 */
export const FLY = {
  prop: {
    label: 'Light plane', class: 'plane', vs: 21, vr: 27, vmax: 72, accel: 7.5, idle: 0, pitch: 1.15, roll: 1.9, yaw: 0.6, g: 4.2, level: 0.7, mass: 1500, hp: 100,
    r: 0.72, yC: 1.62, wheels: [[0, 4.25, 0.3], [1.25, 0.45, 0.35], [-1.25, 0.45, 0.35]], brake: 7,
    fus: [0, 1.62, 1.1, 0.68, 0.7, 4.0], tailBoom: [0, 1.7, -4.0, 0.24, 0.32, 1.4], wing: { x: 0.8, y: 2.68, z: 0.95, span: 7, hy: 0.1, hz: 0.85, lift: 0.17 }, tail: { z: -3.6, y: 2.9, hx: 2.2 },
    door: [1.6, 0, 1.7], seat: [0.34, 1.36, 1.38], eye: [0.34, 2.08, 1.5], pilot: true, cam: 13, gearFixed: true, sound: 'prop',
  },
  regional: {
    label: 'Regional jet', class: 'plane', vs: 36, vr: 45, vmax: 125, accel: 8, idle: 0.02, pitch: 0.6, roll: 0.95, yaw: 0.35, g: 3, level: 0.6, mass: 18000, hp: 150,
    r: 1.35, yC: 2.2, wheels: [[0, 9.6, 0.24], [2.1, -0.9, 0.38], [-2.1, -0.9, 0.38]], brake: 8,
    fus: [0, 2.2, 1.6, 1.25, 1.25, 10.6], tailBoom: [0, 2.7, -10.6, 0.7, 0.8, 2.0], wing: { x: 1.5, y: 1.75, z: -1.4, span: 11, hy: 0.16, hz: 1.4, lift: 0.7 }, tail: { z: -9.6, y: 4.2, hx: 3.6 },
    door: [2.6, 0, 8.2], seat: [0.4, 1.9, 10.2], eye: [0, 3.0, 11.15], pilot: false, cam: 30, sound: 'jet',
  },
  airliner: {
    label: 'Airliner', class: 'plane', vs: 42, vr: 52, vmax: 140, accel: 8.5, idle: 0.02, pitch: 0.48, roll: 0.75, yaw: 0.3, g: 2.6, level: 0.6, mass: 60000, hp: 200,
    r: 2.0, yC: 3.2, wheels: [[0, 13.6, 0.22], [3.1, -1.3, 0.39], [-3.1, -1.3, 0.39]], brake: 8,
    fus: [0, 3.2, 2.2, 1.85, 1.85, 15.6], tailBoom: [0, 3.9, -15.6, 1.0, 1.1, 2.6], wing: { x: 2.2, y: 2.5, z: -2.0, span: 17, hy: 0.24, hz: 2.2, lift: 1.1 }, tail: { z: -14, y: 6.0, hx: 6.0 },
    door: [3.6, 0, 12.0], seat: [0.5, 2.9, 15.6], eye: [0, 4.5, 16.6], pilot: false, cam: 43, sound: 'jet',
  },
  fighter: {
    label: 'Kestrel fighter', class: 'fighter', easy: true, vs: 40, vr: 50, vmax: 175, boost: 240, accel: 15, idle: 0.02, pitch: 1.6, roll: 3.4, yaw: 0.5, g: 8, level: 0.12, mass: 12000, hp: 160,
    r: 0.85, yC: 1.95, wheels: [[0, 4.7, 0.2], [1.35, -1.0, 0.4], [-1.35, -1.0, 0.4]], brake: 11,
    fus: [0, 1.95, 1.2, 0.95, 0.62, 6.6], tailBoom: [0, 1.95, -5.4, 0.95, 0.5, 1.6], wing: { x: 1.15, y: 1.98, z: -1.9, span: 4.9, hy: 0.09, hz: 2.0, lift: 0.1 }, tail: { z: -4.9, y: 2.7, hx: 3.0 },
    door: [2.2, 0, 4.0], seat: [0, 1.55, 3.55], eye: [0, 2.62, 3.72], pilot: true, cam: 17, sound: 'fighter',
    guns: [[0.75, 2.2, 3.4]], rails: [[4.37, 1.86, -1.9], [-4.37, 1.86, -1.9], [2.92, 1.62, -1.7], [-2.92, 1.62, -1.7], [1.84, 1.62, -1.5], [-1.84, 1.62, -1.5], [4.75, 1.9, -1.9], [-4.75, 1.9, -1.9], [3.3, 1.62, -1.7], [-3.3, 1.62, -1.7], [2.2, 1.62, -1.5], [-2.2, 1.62, -1.5]],
  },
};

/** Easy flying (assist.js). taxi / cruise m/s, lead = how far ahead of the nose it aims (rad), settle = rad/s back to level, ahead = [s, m of room]. */
export const EASY = {
  taxi: 13, lined: 0.42, cruise: 115, lead: 0.15, steep: 1.05, dodge: 0.7, settle: 0.3, climbOut: 0.24, alpha: 0, trim: 0.13, landAlt: 90, see: 2.6, ahead: [[0.7, 14], [1.6, 22], [3, 28]],
  align: 5, g: 16,             // how closely the path follows the nose (1/s), and the most it may pull
  steer: 0.95, steerV: 7,      // nose wheel: angle at a standstill, speed where it has halved
  bump: 14,                    // m/s: rolling into something slower than this costs nothing
};

export const FLIGHT = {
  // Handling shared by every type.
  align: 2.6,            // 1/s - how fast the flight path swings round to where the nose points
  side: 0.32,            // sideways share of the lift (rudder turns, knife edge)
  damp: 5.5,             // 1/s - how fast rotation follows the stick
  turnMax: 2.4,          // tan(bank) used for the automatic turn
  stallDrop: 0.75,       // rad/s nose drop when the wings give up
  inducedDrag: 0.05, gearDrag: 0.12, airBrake: 5,
  throttleRate: 0.75, spool: 1.6,
  gearUpAlt: 14, gearDownAlt: 45, gearTime: 2.2,
  // Wheels.
  springHz: 1.7, dampingRatio: 0.55, travel: 0.55, tyreGrip: 1.1, rolling: 0.12, parkV: 4, parkDrag: 1.1, reverseV: 3.5, reverseA: 2.2, steer: 0.62, steerV: 9,
  // Crashes: speed change (m/s) in one physics step where something touched.
  hitMin: 2.2, wingBreak: 5.5, tailBreak: 7, wreckDv: 19, hpPerDv: 5.2, scrape: 0.10, gearBreakSink: 9,
  fireT: 5.5, wreckLife: 60, partLife: 26, maxParts: 14, hurtDv: 14,
  // Where you may fly.
  stars: { plane: 4, fighter: 3 }, radarAlt: 25, ceiling: 900, edgeWarn: 700, edgeTurn: 1100,
  // Getting in and out.
  boardRange: 4.5, boardTime: 1.1, breakIn: 1.2, leaveSpeed: 4, chuteOpenAlt: 9, chuteSink: 5, chuteDrift: 9, chuteDelay: 0.9,
  respawnGate: 40,
  mouse: 0.0042, mouseReturn: 2.2, stick: 5,
  // Explosions (m, damage at the centre). explosions: false leaves only smoke and fire.
  crashWatch: 1.7, explosions: true, blast: { prop: [9, 120], regional: [16, 200], airliner: [22, 260], fighter: [14, 220] },
};
export const DEG = deg;
