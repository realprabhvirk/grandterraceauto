// Tyres that can be shot out. A flat one has half the grip, pulls the car to its side, costs power and sits lower; traffic crawls on it.
// Repairs (Spray N Pray, the mechanic) bring new ones. Works on anything with four wheel instances: your cars, traffic, police.
import * as THREE from 'three';

export const TYRES = { reach: 0.24, grip: 0.5, power: 0.11, top: 0.14, pull: 0.035, size: 0.84, sag: 0.014, limp: 7, cops: 0.1 }; // m beyond the rim; share of grip left; share of power / top speed lost per tyre; steering pull (rad); radius; body tilt (rad); m/s traffic still does; chance per police hit on your car

const _p = new THREE.Vector3(), fx = { particles: null, puffs: null, audio: null };
export const tyreEffects = (o) => Object.assign(fx, o);
/** World position of wheel i (0 front left, 1 front right, 2 rear left, 3 rear right). */
export function wheelAt(car, i, out = _p) { const w = car.wheels, mesh = w.mesh || w, o = w.mesh ? w.offset : car.wheelOffset; return out.fromArray(mesh.instanceMatrix.array, (o + i) * 16 + 12); }
const has = (car) => car?.wheels && !car.cfg.two && !car.cfg.noWheels && !car.cfg.boat && !car.cfg.air && !car.cfg.rig && !car.cfg.machine && (car.cfg.armour ?? 1) > 0.2 && car.type !== 'tank';

export function flatten(car, i) {
  if (!has(car) || car.flats?.[i]) return false; car.flats ??= [0, 0, 0, 0]; car.flats[i] = 1; if (car.body && 'steer' in car.body) car.body.flats = car.flats;
  const p = wheelAt(car, i, new THREE.Vector3()); fx.puffs?.dust?.(p, 0.45); fx.audio?.snap?.(); return true;
}
/** A bullet that hit car at this point: did it find a tyre? */
export function tyreHit(car, point) {
  if (!has(car)) return false; for (let i = 0; i < 4; i++) { const r = car.cfg.radii ? car.cfg.radii[i < 2 ? 0 : 1] : car.cfg.wheelR; if (wheelAt(car, i).distanceTo(point) < r + TYRES.reach) return flatten(car, i); } return false;
}
export function newTyres(car) { if (!car.flats) return; car.flats = null; if (car.body) car.body.flats = null; car.model?.rotation.set(0, 0, 0); }
export const flatCount = (car) => (car.flats ? car.flats[0] + car.flats[1] + car.flats[2] + car.flats[3] : 0);
/** The body sits lower where a tyre is flat. */
export function sag(car) { const f = car.flats; if (f) car.model.rotation.set((f[0] + f[1] - f[2] - f[3]) * TYRES.sag * 0.7, 0, (f[1] + f[3] - f[0] - f[2]) * TYRES.sag); }
