// Everything else you can drive: farm machines, forklift, bus, van, apron and army vehicles, helicopter, bicycle and boats.
// Same shape as CAR_TYPES (metres, m/s, N per driven wheel) plus:
//   body      'car' (wheels on springs, default), 'heli', 'boat' or 'bike' (arcadeBodies.js)
//   parts     which Blender models make it up (carModels.js); radii = [front, rear] wheel radius
//   machine   true: keep the outside visible in the cabin view, no loose bumper or bonnet when damaged
//   axles     z of every visible army wheel (armyTrack = half width);  zShift = model origin to the middle of the axles
//   com       height of the centre of mass (default: a car's);  offroad = grip on grass and dirt compared with asphalt (default 0.78)
//   armour    share of damage that gets through;  rig = what moves on it (vehicleRigs.js)
import { CAR_TYPES } from './carTypes.js';
import { MACHINERY } from '../rural/machineryConfig.js';
import { POWER_MACHINERY } from '../industry/powerMachineryConfig.js';
import { SERVICE_TYPES } from '../traffic/serviceVehicles.js';
import { HIP_HEIGHT } from '../player/character.js';

const heavy = { stiffness: 30, compression: 3, relaxation: 3.6, rest: 0.22, travel: 0.18, grip: 2.4, drive: 'all', machine: true };
/** Farm machine dimensions (machineryConfig.js) -> a drivable type. */
const farm = (kind, m, o) => ({
  ...heavy, label: kind, L: m.l, W: m.w, wheelBase: m.axle, track: m.track, wheelR: m.rearRadius, radii: [m.frontRadius, m.rearRadius], wheelW: m.wheelWidth, frontOverhang: (m.l - m.axle) / 2,
  clearance: m.clearance, belt: m.h * 0.52, roof: m.h, cabin: [m.seatZ - 0.8, m.seatZ + 0.9], roofSpan: [m.seatZ - 0.7, m.seatZ + 0.7], seat: [0, m.seatY + HIP_HEIGHT, m.seatZ], ...o,
});
const box = (parts, L, W, o) => ({ ...heavy, L, W, wheelW: 0.3, noWheels: true, parts, ...o });

export const VEHICLE_TYPES = {
  tractor: farm('Tractor', MACHINERY.types.tractor, { parts: { body: 'tractor.body', glass: 'tractor.glass', head: 'tractor.lamps' }, wheelStyle: 'farm', mass: 3600, engine: 5200, brake: 90, steer: 0.72, top: 12.5 }),
  harvester: farm('Combine harvester', MACHINERY.types.harvester, { parts: { body: 'harvester.body', glass: 'harvester.glass', head: 'harvester.lamps' }, wheelStyle: 'farm', mass: 9500, engine: 11000, brake: 240, steer: 0.6, top: 9, rig: 'harvester', armour: 0.6 }),
  forklift: farm('Forklift', POWER_MACHINERY.types.forklift, { parts: { body: 'forklift.body', head: 'forklift.lamps' }, mass: 2600, engine: 3000, brake: 70, steer: 0.85, top: 6.5, rig: 'forklift' }),
  bus: { ...SERVICE_TYPES.bus, mass: 9000, engine: 15000, brake: 230, steer: 0.6, top: 25, grip: 2.4, stiffness: 26, rest: 0.26, machine: true, armour: 0.6 },
  van: { ...SERVICE_TYPES.van, mass: 2000, engine: 6200, brake: 60, top: 38 },
  tug: box({ body: 'apron.tug' }, 2.8, 1.5, { label: 'Baggage tug', wheelBase: 1.7, track: 1.2, wheelR: 0.3, frontOverhang: 0.55, clearance: 0.25, belt: 0.95, roof: 1.4, cabin: [-0.6, 0.3], roofSpan: [-0.5, 0.2], seat: [0, 0.92, -0.25], mass: 2600, engine: 3400, brake: 70, steer: 0.75, top: 8 }),
  fueltruck: box({ body: 'apron.fueltruck' }, 7.9, 2.3, { label: 'Fuel truck', wheelBase: 4.9, track: 2.0, wheelR: 0.48, frontOverhang: 1.05, clearance: 0.45, belt: 1.5, roof: 2.8, cabin: [-4.2, 3.2], roofSpan: [-4, 2.9], seat: [-0.5, 1.35, 2.0], mass: 9500, engine: 11500, brake: 240, steer: 0.62, top: 20 }),
  apronbus: box({ body: 'apron.apronbus' }, 10, 2.56, { label: 'Apron bus', wheelBase: 6, track: 2.24, wheelR: 0.45, frontOverhang: 2, clearance: 0.32, belt: 1.25, roof: 3.1, cabin: [-4.9, 4.9], roofSpan: [-4.8, 4.8], seat: [-0.6, 1.2, 4.2], mass: 9000, engine: 12500, brake: 230, steer: 0.62, top: 20 }),
  jeep: { ...heavy, label: 'Army jeep', parts: { body: 'army.jeep' }, L: 4.4, W: 1.9, wheelBase: 2.85, track: 1.64, wheelR: 0.42, wheelW: 0.26, frontOverhang: 0.8, clearance: 0.35, belt: 1.1, roof: 1.75, cabin: [-1.4, 0.8], roofSpan: [-1.2, 0.5], seat: [-0.38, 0.92, 0.05], mass: 1700, engine: 5200, brake: 58, steer: 0.6, top: 36, rest: 0.3, travel: 0.26, armour: 0.7, army: true, rig: 'gun', noWheels: true, axles: [1.45, -1.4], armyTrack: 0.82 },
  truck: { ...heavy, label: 'Army truck', parts: { body: 'army.truck' }, L: 7.3, W: 2.5, wheelBase: 4.85, track: 2.04, wheelR: 0.52, wheelW: 0.32, frontOverhang: 0.95, zShift: -0.27, clearance: 0.6, belt: 1.5, roof: 2.6, cabin: [-3.4, 2.5], roofSpan: [-3.2, 2.2], seat: [-0.5, 1.45, 1.85], mass: 7500, engine: 11500, brake: 210, steer: 0.6, top: 27, armour: 0.6, army: true, noWheels: true, axles: [2.7, -1.55, -2.75], armyTrack: 1.02 },
  apc: { ...heavy, label: 'Gun carrier', parts: { body: 'army.apc' }, L: 7, W: 2.8, wheelBase: 4.7, track: 2.36, wheelR: 0.56, wheelW: 0.36, frontOverhang: 1.1, zShift: -0.1, clearance: 0.5, belt: 1.5, roof: 2.1, cabin: [-3.2, 1.4], roofSpan: [-3, 1.2], seat: [-0.45, 1.25, 1.6], mass: 14000, engine: 17000, brake: 360, steer: 0.55, top: 26, armour: 0.25, army: true, rig: 'gun', inside: true, noWheels: true, axles: [2.45, 1.15, -0.95, -2.25], armyTrack: 1.18 },
  tank: { ...heavy, label: 'Tank', parts: { body: 'army.tank' }, noWheels: true, tracked: true, L: 7, W: 3.5, wheelBase: 4.2, track: 2.9, wheelR: 0.42, wheelW: 0.5, frontOverhang: 1.4, clearance: 0.42, belt: 1.35, roof: 1.75, cabin: [-3.0, 2.2], roofSpan: [-2.8, 2.0], seat: [0, 0.9, 0.4], mass: 32000, engine: 62000, brake: 900, steer: 0.5, top: 17, grip: 3, armour: 0.08, army: true, rig: 'tank', inside: true },
  heli: { ...heavy, body: 'heli', label: 'Helicopter', parts: { body: 'heli', glass: 'heli.glass' }, noWheels: true, L: 11, W: 2.4, wheelBase: 3, track: 2, wheelR: 0.3, frontOverhang: 2.4, clearance: 0.5, belt: 1.7, roof: 2.9, cabin: [-1, 3], roofSpan: [-1, 2.5], seat: [-0.5, 1.45, 1.75], mass: 4200, top: 62, climb: 13, armour: 0.8, army: true, air: true, rig: 'heli', contact: false, steer: 1, camera: 5 },
  bike: { ...heavy, body: 'bike', label: 'Bicycle', parts: { body: 'bike' }, noWheels: true, L: 1.75, W: 0.5, wheelBase: 1.05, track: 0.3, wheelR: 0.34, frontOverhang: 0.35, clearance: 0.2, belt: 0.8, roof: 1.5, cabin: [-0.4, 0.4], roofSpan: [-0.3, 0.3], seat: [0, HIP_HEIGHT, -0.16], mass: 90, top: 13, pose: 'cycle', open: true, contact: [-0.12, 0.5], steer: 0.6, camera: -2.2 },
};
VEHICLE_TYPES.charter = { ...VEHICLE_TYPES.heli, label: 'Charter helicopter', army: false, colours: { base: '#f3efe6', tail: '#c79a3a' }, armour: 1 };
/** Dubai's cars: low, mid-engined, quick. */
const fast = (id, label, o) => ({ label, parts: { body: id, glass: `${id}.glass`, head: `${id}.head`, tail: `${id}.tail` }, L: 4.6, W: 2.0, wheelR: 0.35, wheelW: 0.28, track: 1.66, clearance: 0.13, wheelStyle: 'sport', mass: 1420, drive: 'rear', brake: 62, steer: 0.52, stiffness: 46, compression: 3.4, relaxation: 4.2, rest: 0.18, travel: 0.12, grip: 3.1, inside: false, colours: { pane: '#0c1319' }, ...o });
Object.assign(VEHICLE_TYPES, {
  supercar: fast('car.super', 'Vento supercar', { wheelBase: 2.65, frontOverhang: 0.955, belt: 0.74, roof: 1.27, cabin: [-1.12, 1.36], roofSpan: [-0.12, 0.42], seat: [-0.36, 0.17, -0.24], engine: 9400, top: 74 }),
  hypercar: fast('car.hyper', 'Aria hypercar', { wheelBase: 2.72, frontOverhang: 0.94, belt: 0.78, roof: 1.29, cabin: [-1.75, 1.18], roofSpan: [-0.42, 0.3], seat: [-0.36, 0.18, -0.26], engine: 11200, top: 84 }),
});
/** From the loading pictures: Harmz's sports sedan and the quad bike (tools/blender/rides.py). */
Object.assign(VEHICLE_TYPES, {
  saloon: { ...CAR_TYPES.sedan, label: 'Kurrawa RS', parts: { body: 'ride.saloon.body', glass: 'ride.saloon.glass', head: 'ride.saloon.head', tail: 'ride.saloon.tail', rev: 'ride.saloon.rev' }, wheelStyle: 'black', L: 4.68, W: 1.9, wheelBase: 2.81, track: 1.63, wheelR: 0.345, wheelW: 0.265, frontOverhang: 0.83, clearance: 0.125, belt: 0.885, roof: 1.395, seat: [-0.38, 0.33, 0.02], mass: 1520, engine: 7400, brake: 56, steer: 0.55, top: 66, stiffness: 42, compression: 3.1, relaxation: 3.9, rest: 0.2, travel: 0.15, grip: 2.95 },
  royale: { ...CAR_TYPES.sedan, label: 'Monarch V12', parts: { body: 'ride.royale.body', glass: 'ride.royale.glass', head: 'ride.royale.head', tail: 'ride.royale.tail', rev: 'ride.royale.rev' }, wheelStyle: 'alloy', colours: { paintb: '#d9d3c4' }, L: 5.62, W: 1.98, wheelBase: 3.42, track: 1.68, wheelR: 0.39, wheelW: 0.255, frontOverhang: 0.9, clearance: 0.17, belt: 1.05, roof: 1.61, cabin: [-1.45, 1.1], roofSpan: [-1.05, 0.42], seat: [-0.4, 0.5, 0.1], mass: 2300, engine: 9200, brake: 74, steer: 0.56, top: 60, stiffness: 30, compression: 2.7, relaxation: 3.5, rest: 0.25, travel: 0.2, grip: 2.8 },
  // Two wheels: physics rolls it on four close together and keeps it up (`two`), the picture leans into the corner (`lean`, radians at most).
  moto: { ...heavy, label: 'Kurrawa R9', parts: { body: 'ride.moto', glass: 'ride.moto.glass', head: 'ride.moto.head', tail: 'ride.moto.tail' }, fork: { id: 'ride.moto.fork', at: [0, 0.93, 0.46], rake: 0.39 }, wheelStyle: 'moto', two: true, lean: 0.82, L: 2.05, W: 0.7, wheelBase: 1.42, track: 0.36, wheelR: 0.31, radii: [0.305, 0.315], wheelWs: [0.12, 0.185], wheelW: 0.18, frontOverhang: 0.32, clearance: 0.2, belt: 0.86, roof: 1.15, cabin: [-0.5, 0.4], roofSpan: [-0.4, 0.3], seat: [0, 0.9, -0.27], mass: 235, engine: 1050, brake: 15, steer: 0.5, top: 62, stiffness: 34, compression: 3, relaxation: 3.8, rest: 0.2, travel: 0.16, grip: 2.3, pose: 'moto', open: true, camera: -1.9, com: 0.3, offroad: 0.72, armour: 1.7 },
  quad: { ...heavy, label: 'Quad bike', parts: { body: 'ride.quad', head: 'ride.quad.head', tail: 'ride.quad.tail' }, wheelStyle: 'quad', L: 2.0, W: 1.18, wheelBase: 1.22, track: 0.88, wheelR: 0.28, radii: [0.27, 0.28], wheelW: 0.24, frontOverhang: 0.42, clearance: 0.24, belt: 0.72, roof: 1.0, cabin: [-0.5, 0.4], roofSpan: [-0.4, 0.3], seat: [0, 0.86, -0.24], colours: { spring: '#d8571f' }, mass: 310, engine: 820, brake: 13, steer: 0.62, top: 27, stiffness: 30, compression: 2.6, relaxation: 3.4, rest: 0.24, travel: 0.2, grip: 1.9, pose: 'atv', open: true, camera: -1.8, com: 0.46, offroad: 0.95 },
});
const boat = (parts, L, W, o) => ({ ...heavy, body: 'boat', boat: true, parts, noWheels: true, contact: false, L, W, wheelBase: L * 0.5, track: W * 0.7, wheelR: 0.3, frontOverhang: L * 0.25, cabin: [-1, 1], roofSpan: [-1, 1], steer: 1, open: true, ...o });
Object.assign(VEHICLE_TYPES, {
  tinny: boat({ body: 'boat.tinny' }, 4.2, 1.7, { label: 'Tinny', clearance: -0.15, belt: 0.5, roof: 0.9, draft: 0.25, seat: [-0.15, 0.52, -1.42], mass: 260, top: 11, accel: 3.4, turn: 1.25 }),
  speedboat: boat({ body: 'boat.speedboat' }, 6.8, 2.3, { label: 'Speedboat', clearance: -0.35, belt: 0.8, roof: 1.4, draft: 0.5, seat: [-0.55, 0.64, -0.35], mass: 1300, top: 27, accel: 6.2, turn: 1.0 }),
  jetski: boat({ body: 'boat.jetski' }, 3.0, 1.15, { label: 'Jet ski', clearance: -0.2, belt: 0.6, roof: 1.0, draft: 0.3, seat: [0, 0.93, -0.42], mass: 320, top: 31, accel: 9, turn: 1.75, pose: 'ride', camera: -1.4 }),
  cruiser: boat({ body: 'boat.cruiser' }, 11.6, 3.7, { label: 'Cruiser', clearance: -0.6, belt: 1.2, roof: 3.0, draft: 0.9, seat: [-0.55, 1.0, -0.55], mass: 7800, top: 20, accel: 3.4, turn: 0.55 }),
  yacht: boat({ body: 'boat.yacht' }, 34, 7.3, { label: 'Yacht', clearance: -1.4, belt: 2.4, roof: 7.4, draft: 1.9, seat: [0, 4.9 + HIP_HEIGHT, 2.35], mass: 140000, top: 11, accel: 1.1, turn: 0.2, pose: 'helm', camera: 20,
    // Walkable decks (tools/blender/boats.py): [half x, half y, half z, x, y, z]. Saloon, helm deck, upper house, sun deck, rails, swim platform.
    solids: [[2.75, 1.18, 7.6, 0, 3.54, -1.9], [3.0, 0.09, 9.5, 0, 4.81, -4.1], [2.35, 1.19, 4.6, 0, 6.09, -1.7], [2.45, 0.09, 6.4, 0, 7.37, -3.3], [0.05, 0.5, 11.5, 3.4, 2.85, -4.4], [0.05, 0.5, 11.5, -3.4, 2.85, -4.4], [3.4, 0.5, 0.05, 0, 2.85, -15.7], [0.05, 0.5, 9.4, 3.08, 5.4, -4.2], [0.05, 0.5, 9.4, -3.08, 5.4, -4.2], [3.0, 0.5, 0.05, 0, 5.4, -13.5], [0.05, 0.5, 6.3, 2.55, 7.95, -3.4], [0.05, 0.5, 6.3, -2.55, 7.95, -3.4], [2.5, 0.5, 0.05, 0, 7.95, -9.7], [2.4, 0.5, 0.05, 0, 7.95, 3.0], [3.2, 0.075, 1.35, 0, 0.52, -17.2]] }),
});
export const typeOf = (type) => VEHICLE_TYPES[type] || CAR_TYPES[type];
