// Dumps the game's own dimensions for the Blender scripts, so models always fit the physics.
// Usage: .\dev.cmd node tools/blender/config.mjs   ->  tools/blender/config.json
import { writeFileSync } from 'node:fs';
import { CAR_TYPES } from '../../src/vehicles/carTypes.js';
import { SERVICE_TYPES } from '../../src/traffic/serviceVehicles.js';
import { PALETTE } from '../../src/art/palette.js';
writeFileSync(new URL('./config.json', import.meta.url), JSON.stringify({ cars: { ...CAR_TYPES, van: SERVICE_TYPES.van, bus: SERVICE_TYPES.bus }, palette: PALETTE }, null, 1));
console.log('config.json written');
