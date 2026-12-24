// Emergency vehicles the player can steal (patrol cars from the station bay, the hospital's
// ambulance): a roof light bar + livery on a normal drivable Car. Y toggles lights + siren.
import * as THREE from 'three';
import { bandMesh, lightBarMesh, lampGeometry, lampSpot, LIVERY } from './carModels.js';

const RED = new THREE.MeshBasicMaterial({ color: '#ff2a2a' }), BLUE = new THREE.MeshBasicMaterial({ color: '#2a6bff' });
const OFF = new THREE.MeshBasicMaterial({ color: '#2a2a2e' });

/** kind: 'police' | 'ambulance'. Adds the kit to car.model and sets car.emergency. */
export function addEmergencyKit(car, kind) {
  const c = car.cfg;
  const lampL = new THREE.Mesh(lampGeometry(), OFF), lampR = new THREE.Mesh(lampL.geometry, OFF);
  lampL.position.set(...lampSpot(c, 1)); lampR.position.set(...lampSpot(c, -1));
  car.model.add(bandMesh(car.type, LIVERY[kind]), lightBarMesh(c), lampL, lampR);
  let t = 0;
  car.emergency = {
    kind, on: false,
    toggle() { this.on = !this.on; return this.on; },
    update(dt) {
      t += dt;
      const f = this.on && Math.floor(t * 6) % 2 === 0;
      lampL.material = this.on ? (f ? RED : OFF) : OFF;
      lampR.material = this.on ? (f ? OFF : BLUE) : OFF;
    },
  };
  return car.emergency;
}
