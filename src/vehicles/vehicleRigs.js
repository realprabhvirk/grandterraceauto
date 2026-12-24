// The moving parts of special vehicles and what their controls do: harvester header (it really cuts the crop and pays),
// forklift forks, army wheels and guns, tank turret, helicopter rotors and rockets. One rig per car, made when it spawns.
import * as THREE from 'three';
import { groups, GROUP } from '../physics/physicsWorld.js';
import { lodMesh } from '../world/scatter.js';
import { modelMeta } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { ARMY } from '../military/militaryConfig.js';
import { MACHINERY } from '../rural/machineryConfig.js';
import { RIG as C } from './rigConfig.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const FAR = [40, 120], AIM = groups(GROUP.PLAYER, GROUP.STATIC | GROUP.CAR);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createRigs({ physics, world, camera, controls, vehicles, army, flight, audio, wallet, hud, puffs }) {
  const { world: W, RAPIER } = physics, input = controls.input, sound = flight.sound, fx = world.gunFx;
  const cross = document.createElement('div'); // sight for vehicles that shoot
  cross.style.cssText = 'position:fixed;left:50%;top:50%;width:26px;height:26px;margin:-13px;z-index:9;pointer-events:none;display:none;border:2px solid rgba(246,238,223,.85);border-radius:50%;box-shadow:0 0 3px rgba(0,0,0,.7)';
  cross.innerHTML = '<div style="position:absolute;left:11px;top:11px;width:4px;height:4px;border-radius:50%;background:#f6eedf"></div>'; document.body.appendChild(cross);
  const fields = world.rural?.farms?.flatMap((f) => f.fields) || [], cut = [];
  const add = (car, id, mat = MAT.solid, colours = {}) => { const m = lodMesh(id, { ...(car.cfg.army ? ARMY.olive : null), ...colours }, mat, FAR); car.model.add(m); return m; };
  const free = () => !input.locked && !world.cutscene?.active && !world.peaceful;
  const jitter = (d, k) => { d.x += (Math.random() - 0.5) * 2 * k; d.y += (Math.random() - 0.5) * 2 * k; d.z += (Math.random() - 0.5) * 2 * k; return d.normalize(); };
  /** The point under the crosshair (never the vehicle itself). */
  function aimPoint(car, out) {
    camera.getWorldDirection(_d); const skip = Math.max(0, _a.set(car.position.x, car.position.y + 1.5, car.position.z).sub(camera.position).dot(_d)) + 2.5; out.copy(camera.position).addScaledVector(_d, skip);
    const own = new Set(car.body.colliders.map((c) => c.handle)), hit = W.castRay(new RAPIER.Ray(out, _d), C.aimRange, true, undefined, AIM, undefined, undefined, (c) => !own.has(c.handle)); return out.addScaledVector(_d, hit ? hit.timeOfImpact : C.aimRange);
  }
  const report = (from) => { if ((report.t || 0) < performance.now()) { report.t = performance.now() + 2500; world.crimes?.report('shotsFired', from); } };
  const target = (car) => ({ skip: car.boomTarget }); // our own shells do not go off in our face

  const make = {
    harvester(car) {
      const h = MACHINERY.types.harvester.header, head = add(car, 'harvester.header', MAT.solid, { paint: car.spawn.paint }), st = { cut: 0, paid: 0, t: 0, owed: 0 }; head.position.set(0, h.y, h.z + 0.15); let on = 0;
      return { st, update(dt, active) {
        on += ((active ? 1 : 0) - on) * Math.min(1, dt * 2); head.rotation.x += dt * C.harvester.reelSpeed * on; if (!active || (st.t -= dt) > 0) return; st.t = 0.08;
        const p = car.position, yaw = car.body.yaw(), s = Math.sin(yaw), c = Math.cos(yaw), hx = p.x + s * h.z, hz = p.z + c * h.z; let n = 0;
        for (const f of fields) {
          const b = f.bounds; if (hx < b.x0 - 4 || hx > b.x1 + 4 || hz < b.z0 - 4 || hz > b.z1 + 4) continue;
          for (let i = 0; i < f.mesh.count; i++) {
            const e = f.mesh.matrices[i].elements; if (e[5] === 0) continue; const dx = e[12] - hx, dz = e[14] - hz, al = dx * s + dz * c, ac = dx * c - dz * s; if (Math.abs(al) > C.harvester.reach || Math.abs(ac) > h.w / 2) continue;
            cut.push({ f, i, m: f.mesh.matrices[i].clone(), t: C.harvester.regrow }); f.mesh.setMatrixAt(i, ZERO); n++; if (n % 3 === 0) puffs.dust(_a.set(e[12], e[13] + 0.6, e[14]), 0.5);
          }
          if (n) f.mesh.instanceMatrix.needsUpdate = true;
        }
        if (n) { st.cut += n; st.owed += n * C.harvester.pay; if (st.owed >= 25) { const k = Math.floor(st.owed); st.owed -= k; st.paid += k; wallet.add(k); hud.message(`Harvest  +$${k}`, 1.6, '#9fd18b'); } }
      } };
    },
    forklift(car) {
      const load = add(car, 'forklift.load'), st = { h: 0 };
      return { st, update(dt, active) { if (active && free()) st.h = clamp(st.h + ((input.down('KeyQ') ? 1 : 0) - (input.down('KeyE') ? 1 : 0)) * C.forklift.speed * dt, 0, C.forklift.up); load.position.y = st.h; } };
    },
    /** A gun on a ring that follows the camera: jeep and gun carrier. */
    gun(car) {
      const kind = car.type === 'apc' ? 'aa' : 'jeep', K = ARMY.kinds[kind], turret = new THREE.Group(), gun = new THREE.Group(), st = { t: 0, k: 0, fired: 0 }; turret.position.set(...K.ring); gun.position.set(...K.pivot); turret.add(gun); car.model.add(turret);
      if (kind === 'aa') { turret.add(lodMesh('army.aa', ARMY.olive, MAT.solid, FAR)); gun.add(lodMesh('army.aaguns', ARMY.olive, MAT.solid, FAR)); }
      return { st, turret, gun, aims: true, update(dt, active) {
        st.t -= dt; if (!active) return; aimPoint(car, _c); track(car, turret, gun, K, _c, dt, 3.2);
        if (free() && input.down('Mouse0') && st.t <= 0) { st.t = 1 / C.gun.rps; gun.updateWorldMatrix(true, false); _b.set(...K.muzzles[st.k++ % K.muzzles.length]).applyMatrix4(gun.matrixWorld); shoot(car, _b, _c, C.gun); st.fired++; }
      } };
    },
    tank(car) {
      const K = ARMY.kinds.tank, turret = add(car, 'army.turret'), gun = lodMesh('army.gun', ARMY.olive, MAT.solid, FAR), st = { t: 0, mg: 0, fired: 0, kick: 0 }; turret.position.set(...K.ring); gun.position.set(...K.pivot); turret.add(gun);
      return { st, turret, gun, aims: true, update(dt, active) {
        st.t -= dt; st.mg -= dt; st.kick *= Math.exp(-dt * 5); gun.position.z = K.pivot[2] - st.kick * 0.5; if (!active) return; aimPoint(car, _c); track(car, turret, gun, K, _c, dt, 1.5);
        if (free() && input.down('Mouse0') && st.t <= 0) {
          st.t = C.tank.reload; st.kick = 1; st.fired++; gun.updateWorldMatrix(true, false); _b.set(...K.muzzles[0]).applyMatrix4(gun.matrixWorld); _a.set(0, 0, 1).transformDirection(gun.matrixWorld);
          const far = _b.distanceTo(_c); _a.y += 4.9 * far / (C.tank.shellV * C.tank.shellV); // held a little high for the drop
          army.ordnance.round(_b, jitter(_a, C.tank.spread), C.tank.shellV, 0, 4, { mine: true, shell: { r: C.tank.r, dmg: C.tank.dmg }, skip: car.boomTarget }); puffs.blast(_b, 1.5, false); sound.boom(_b, controls.focus(), 6); controls.shake(0.6);
          const v = car.body.body, k = -C.tank.kick * car.cfg.mass; v.applyImpulse({ x: _a.x * k, y: 0, z: _a.z * k }, true); report(_b); peds(_b);
        }
        if (free() && input.down('Mouse2') && st.mg <= 0) { st.mg = 1 / C.gun.rps; gun.updateWorldMatrix(true, false); _b.set(0.42, 0.1, 1.4).applyMatrix4(gun.matrixWorld); shoot(car, _b, _c, C.gun); }
      } };
    },
    heli(car) {
      const meta = modelMeta('heli'), rotor = add(car, 'heli.rotor'), tail = add(car, 'heli.tailrotor'), st = { t: 0, r: 0, fired: 0, rockets: 0, side: 1 }; rotor.position.set(...(meta.rotor || [0, 3.6, 0])); tail.position.set(...(meta.tail || [0.25, 3.1, -7.2]));
      return { st, aims: true, update(dt, active) {
        const rpm = car.body.rpm; rotor.rotation.y += rpm * 28 * dt; tail.rotation.x += rpm * 46 * dt; st.t -= dt; st.r -= dt;
        const agl = car.body.state.agl; if (rpm > 0.7 && agl < 14 && Math.random() < 0.3) { const a = Math.random() * 6.28, d = 3 + Math.random() * 3; puffs.dust(_a.set(car.position.x + Math.cos(a) * d, car.position.y - agl + 0.3, car.position.z + Math.sin(a) * d), 0.9); }
        if (!active) return; aimPoint(car, _c); car.model.updateWorldMatrix(true, false);
        if (free() && input.down('Mouse0') && st.t <= 0) { st.t = 1 / C.heli.rps; _b.set(0, 0.7, 3.6).applyMatrix4(car.model.matrixWorld); shoot(car, _b, _c, C.heli); st.fired++; }
        if (free() && input.down('Mouse2') && st.r <= 0) { st.r = C.heli.rocketGap; st.side *= -1; st.rockets++; _b.set(1.95 * st.side, 1.1, 1.2).applyMatrix4(car.model.matrixWorld); _a.subVectors(_c, _b).normalize(); army.ordnance.round(_b, _a, C.heli.rocketV, 0, 4, { mine: true, v0: car.body.body.linvel(), shell: { r: C.heli.rocketR, dmg: C.heli.rocketDmg }, skip: car.boomTarget }); sound.launch(_b, controls.focus()); for (let k = 0; k < 4; k++) puffs.smoke(_b, false, 1); report(_b); peds(_b); }
      } };
    },
  };
  /** Swing a turret and its gun towards a point. */
  function track(car, turret, gun, K, p, dt, rate) {
    car.model.updateWorldMatrix(true, false); _a.copy(p).applyMatrix4(_m.copy(car.model.matrixWorld).invert()).sub(turret.position); const yaw = Math.atan2(_a.x, _a.z), r = rate * dt; turret.rotation.y = wrap(turret.rotation.y + clamp(wrap(yaw - turret.rotation.y), -r, r));
    const pitch = clamp(Math.atan2(_a.y - gun.position.y, Math.hypot(_a.x, _a.z)), K.pitch[0] - 0.1, K.pitch[1]); gun.rotation.x += clamp(-pitch - gun.rotation.x, -r, r);
  }
  function shoot(car, from, to, G) { _a.subVectors(to, from).normalize(); army.ordnance.round(from, jitter(_a, G.spread), G.v, G.dmg, G.life, { mine: true, v0: car.body.body.linvel(), skip: car.boomTarget }); world.gunFx?.muzzle(from, _a, { light: false, scale: 1.3 }); sound.cannon(from, controls.focus(), 0.9); controls.shake(0.05); report(from); peds(from); }
  const peds = (p) => { if ((peds.t || 0) < performance.now()) { peds.t = performance.now() + 700; world.peds?.alarm?.(p, 60); world.rural?.animals?.alarm?.(p); } };

  /** Visible wheels of army trucks (more than two axles; they ride with the hull). */
  function armyWheels(car) {
    const c = car.cfg, r = c.wheelR, set = c.axles.flatMap((z) => [1, -1].map((side) => { const g = new THREE.Group(), m = lodMesh('army.wheel', ARMY.olive, MAT.solid, [18, 70]); m.scale.setScalar(r / 0.56); g.position.set(side * c.armyTrack, r, z); g.add(m); car.model.add(g); if (side < 0) m.rotation.y = Math.PI; return { g, m, side, steer: z > 0.6 * c.axles[0] - 0.01 }; })); let spin = 0;
    return (dt) => { spin += car.body.state.speed * dt / r; for (const w of set) { w.g.rotation.y = w.steer ? car.body.steer : 0; w.m.rotation.x = w.side < 0 ? -spin : spin; } };
  }
  const live = [];
  function equip(car) {
    if (car.rig !== undefined) return; car.rig = car.cfg.rig ? make[car.cfg.rig]?.(car) || null : null; const wheels = car.cfg.axles ? armyWheels(car) : null; if (car.rig || wheels) live.push({ car, wheels });
    if (car.cfg.army) { const at = new THREE.Vector3(); car.boomTarget = { enemy: false, r: car.cfg.L * 0.3, kind: 'ground', pos: () => at.set(car.position.x, car.position.y + 1.2, car.position.z), dead: () => car.dead || car.impounded, hit: () => {} }; flight.booms.add(car.boomTarget); }
  }
  for (const c of vehicles.cars) equip(c); vehicles.onAdded(equip);
  return {
    live, cut,
    update(dt) {
      if (dt <= 0) return; const mine = controls.mode === 'drive' ? controls.car : null, f = controls.focus();
      for (const l of live) { const c = l.car; if (!c.group.visible || c.impounded) continue; if (c !== mine && Math.hypot(c.position.x - f.x, c.position.z - f.z) > 300) continue; l.wheels?.(dt); c.rig?.update(dt, c === mine && !c.dead); }
      cross.style.display = mine?.rig?.aims && !mine.dead && controls.cameraMode !== 'cinematic' ? 'block' : 'none';
      // Cut crops come back while you are away.
      for (let k = cut.length - 1; k >= 0; k--) { const q = cut[k]; if ((q.t -= dt) > 0) continue; const e = q.m.elements; if (Math.hypot(e[12] - f.x, e[14] - f.z) < C.harvester.regrowDistance) continue; q.f.mesh.setMatrixAt(q.i, q.m); q.f.mesh.instanceMatrix.needsUpdate = true; cut.splice(k, 1); }
    },
  };
}
