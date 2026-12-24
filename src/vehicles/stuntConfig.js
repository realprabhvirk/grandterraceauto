// Unique stunt jumps (src/vehicles/stunts.js): ramps on open ground. x, z: middle of the ramp; yaw: the way you jump.
export const STUNT = {
  // The ramp curves up in three straight pieces (metres along, height), so a low bumper does not catch the start.
  ramp: { w: 5.2, l: 13, h: 2.5, line: [[-6.5, 0], [-3.5, 0.25], [0.5, 0.95], [6.5, 2.5]] }, minSpeed: 11, lift: 13,       // m/s to count as a run at it; fastest upward speed off a ramp
  slow: 0.42, slowAfter: 0.25, slowMax: 2.6,                      // slow motion: factor, seconds into the jump, longest (real seconds)
  settle: 0.35, minAir: 0.7, need: 18,                            // s on the wheels to count as landed; shortest flight; metres to pass
  first: 500, again: 100, all: 5000,                              // $ the first time, every other time, for the whole set
  key: 'gta-stunts',
  jumps: [ // found by a search for a clear run-up, a drop or water to clear and an open landing
    { x: -625.4, z: 149.1, yaw: 4.7124 }, // off the western hills
    { x: 128.8, z: -508.7, yaw: 5.4978 }, // over Gumleaf Lake
    { x: -150.7, z: -67.3, yaw: 1.9635 }, { x: 433.1, z: 169.1, yaw: 4.7124 }, { x: -63.6, z: 211.9, yaw: 1.5708 }, // the hills round the suburb
    { x: 603.4, z: 76.1, yaw: 1.5708 }, // down to the beach
    { x: 255.6, z: -45.1, yaw: 0 }, // beside the river
    { x: -172.4, z: -648.2, yaw: 5.1051 }, { x: -901.3, z: 205, yaw: 1.5708 }, { x: -1432, z: -215.3, yaw: 3.1416 }, // the west
  ],
};
