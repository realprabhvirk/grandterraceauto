// F on anything that moves: farm machines, forklifts, airport vehicles, army vehicles and helicopters, bicycles. The working copy
// (on its route, or parked at the garrison) is swapped for a drivable one of the same model; whoever was in it gets out and runs.
import * as THREE from 'three';
import { VEHICLE_TYPES } from './vehicleTypes.js';

const REACH = 1.6;
export function createTakeAnything({ controls, vehicles, theft, world, farmMachinery, industryMachinery, airport, army, cyclists }) {
  const st = { taken: 0, last: null };
  /** Sources yield { type, x, y, z, yaw, paint, outfit, hold, army, owner(): take it off the map }. */
  function* machines() {
    for (const ops of [farmMachinery, industryMachinery]) for (const m of ops.machines) if (!m.taken && !m.sleeping) yield { type: m.kind, ...m.render, yaw: m.render.yaw, paint: m.paintHex, role: m.kind === 'forklift' ? 'worker' : 'farmer', remove: () => ops.take(m) };
    const fl = world.town?.industrial?.forklift || world.forklift; if (fl && !fl.taken && fl.mesh.visible) yield { type: 'forklift', x: fl.pos.x, y: fl.pos.y, z: fl.pos.z, yaw: fl.mesh.rotation.y, paint: '#e2b33a', role: 'worker', remove: () => { fl.taken = true; fl.mesh.visible = false; } };
    for (const v of airport.vehicles) if (!v.taken && v.mesh.visible) yield { type: v.type, x: v.mesh.position.x, y: v.mesh.position.y, z: v.mesh.position.z, yaw: v.mesh.rotation.y, paint: v.paint, role: 'worker', remove: () => { v.taken = true; v.mesh.visible = false; } };
  }
  function* garrison() {
    for (const u of army.units.list) if (u.home && !u.dead && VEHICLE_TYPES[u.kind === 'aa' ? 'apc' : u.kind]) yield { type: u.kind === 'aa' ? 'apc' : u.kind, x: u.pos.x, y: u.pos.y, z: u.pos.z, yaw: u.yaw, hold: true, army: true, remove: () => army.units.remove(u) };
    for (const h of army.helis.list) if (h.state === 'pad' && !h.dead && !h.taken) yield { type: 'heli', x: h.pos.x, y: h.pos.y, z: h.pos.z, yaw: h.yaw, hold: true, army: true, remove: () => army.helis.take(h) };
  }
  function* bikes() { for (const c of cyclists.riders) if (c.state === 'ride' && c.group.visible && !c.taken) yield { type: 'bike', x: c.pos.x, y: c.pos.y, z: c.pos.z, yaw: c.yaw, paint: c.paint, outfit: c.outfit, remove: () => cyclists.take(c) }; }

  const door = (o, out) => { const c = VEHICLE_TYPES[o.type], lx = -c.W / 2, lz = c.seat[2], s = Math.sin(o.yaw), k = Math.cos(o.yaw); return out.set(o.x + k * lx + s * lz, o.y, o.z - s * lx + k * lz); };
  const at = new THREE.Vector3(), tmp = new THREE.Vector3();
  /** One prompt for a whole group: it always sits on the nearest one. */
  function offer(id, source) {
    let near = null, frame = -1;
    const find = () => {
      if (frame === performance.now()) return near; frame = performance.now(); near = null; let bd = 12; const p = controls.player.position;
      for (const o of source()) { door(o, tmp); const d = Math.hypot(tmp.x - p.x, tmp.z - p.z), r = VEHICLE_TYPES[o.type].L / 2 + REACH; if (d < r && d < bd) { bd = d; near = o; at.copy(tmp); } }
      return near;
    };
    controls.interact.register({
      id, range: 9, position: () => at, enabled: () => controls.mode === 'walk' && !controls.player.state.action && !!find(),
      hold: () => !!near?.hold, onHold: () => near && take(near),
      label: () => (near ? `${near.hold ? 'Hold' : 'Press'} F to take the ${VEHICLE_TYPES[near.type].label.toLowerCase()}` : ''),
      action: () => near && !near.hold && take(near),
    });
  }
  function take(o) {
    const cfg = VEHICLE_TYPES[o.type]; o.remove();
    const car = theft.takeOver({ type: o.type, cfg, paint: o.paint || '#8a8f96', x: o.x, y: o.y, z: o.z, yaw: o.yaw, driver: o.role || o.outfit ? { role: o.role, outfit: o.outfit } : null, crime: o.army ? 'theftPolice' : 'carjack', known: o.army ? { alwaysKnown: true, minStars: 4 } : null });
    st.taken++; st.last = car; if (o.army) army.raise(2); return car;
  }
  offer('take-machine', machines); offer('take-army', garrison); offer('take-bike', bikes);
  return { st, take, sources: { machines, garrison, bikes } };
}
