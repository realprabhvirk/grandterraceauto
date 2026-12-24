// The player as a pilot: climbing in, stick and throttle, three cameras, instruments, getting out or bailing out.
// controls.js owns the mode switch ('board', then 'pilot') and calls in here.
import * as THREE from 'three';
import { FLIGHT as F } from './flightConfig.js';
import { steer } from './steer.js';
import { createAssist } from './assist.js';
import { HIP_HEIGHT } from '../player/character.js';
import { RADIUS, HALF } from '../player/thirdPerson.js';
import { MAP } from '../world/terrain.js';
import { groups, GROUP } from '../physics/physicsWorld.js';
import { createFlightHud } from '../ui/flightHud.js';

const CAMS = ['chase', 'cockpit', 'flyby'], STATIC_ONLY = groups(GROUP.PLAYER, GROUP.STATIC), SOLID = groups(GROUP.PLAYER, GROUP.STATIC | GROUP.CAR | GROUP.AIR);
const clamp = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x)), ease = (t) => t * t * (3 - 2 * t);
const Y = new THREE.Vector3(0, 1, 0), BACK = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI);

export function createPilot({ camera, physics, world, scene, controls, sound, hud, combat }) {
  const { RAPIER } = physics, W = physics.world, ch = controls.player.character, screen = createFlightHud(camera), assist = createAssist({ physics, world });
  const st = { b: null, t: 0, cam: 'chase', invert: false, keyR: 0, keyP: 0, keyY: 0, mx: 0, my: 0, power: 0, gear: 1, gearHand: false, shake: 0, note: '', noteT: 0, lookX: 0, lookY: 0, bail: 0, turned: false, dying: 0 };
  const i = { pitch: 0, roll: 0, yaw: 0, power: 0, boost: false, airbrake: false, brake: 0, gear: 1, steer: 0, reverse: false, nimble: false, light: false };
  const from = new THREE.Vector3(), door = new THREE.Vector3(), camP = new THREE.Vector3(), camT = new THREE.Vector3(), want = new THREE.Vector3(), aim = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), f = new THREE.Vector3(), v = new THREE.Vector3(), camQ = new THREE.Quaternion(), flyP = new THREE.Vector3(), dir = new THREE.Vector3();
  let hooks = { extra: null }; // weapons and radar add to the HUD here

  const showPilot = () => { const b = st.b, inside = st.cam === 'cockpit' && controls.mode === 'pilot'; ch.root.visible = b.cfg.pilot && !inside; };
  const near = (n) => { if (camera.near !== n) { camera.near = n; camera.updateProjectionMatrix(); } };
  const fov = (x, dt) => { if (Math.abs(camera.fov - x) > 0.05) { camera.fov += (x - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); } };

  /** Chase position: behind and above, half following the bank; never inside the ground or a building. */
  function chasePose(dt, back) {
    const b = st.b, c = b.cfg; camQ.slerp(b.quat, 1 - Math.exp(-dt * 3.4));
    f.set(0, 0, 1).applyQuaternion(camQ); if (st.lookX || st.lookY) { f.applyAxisAngle(Y, st.lookX); f.y = clamp(f.y + st.lookY, -0.9, 0.9); f.normalize(); }
    if (back) f.negate();
    const d = c.cam * (1 + clamp(b.speed / c.vmax, 0, 1.4) * 0.12);
    aim.copy(b.pos).addScaledVector(Y, c.yC + c.cam * 0.09); want.copy(aim).addScaledVector(f, -d); want.y += d * 0.2;
    dir.subVectors(want, aim); const l = dir.length(); dir.divideScalar(l);
    const hit = b.agl < 90 ? W.castRay(new RAPIER.Ray(aim, dir), l, true, undefined, STATIC_ONLY) : null;
    if (hit) want.copy(aim).addScaledVector(dir, Math.max(2, hit.timeOfImpact - 0.6));
    const g = world.farLand.groundAt(want.x, want.z) ?? world.terrain.getHeight(want.x, want.z); want.y = Math.max(want.y, g + 1.1);
    up.set(0, 1, 0).applyQuaternion(b.quat).lerp(Y, 0.62).normalize(); if (up.y < 0.25) up.copy(Y);
    aim.addScaledVector(f, d * 0.55);
  }
  function view(dt, input) {
    const b = st.b, c = b.cfg, back = input.down('KeyB'); st.shake *= Math.exp(-dt * 3);
    const rough = st.shake + (b.o.stall ? 0.12 : 0) + (b.contact && b.speed > 6 ? 0.25 : 0) + (i.boost && c.boost ? 0.05 : 0);
    if (st.cam === 'cockpit') {
      near(0.05); b.point(...c.eye, camera.position); camera.quaternion.copy(b.quat).multiply(BACK); if (back) camera.rotateY(Math.PI * 0.9); if (st.lookX || st.lookY) { camera.rotateY(st.lookX); camera.rotateX(st.lookY); }
      camera.position.x += (Math.random() - 0.5) * rough * 0.05; camera.position.y += (Math.random() - 0.5) * rough * 0.05; fov(72, dt); return;
    }
    near(0.25); camera.up.copy(Y);
    if (st.cam === 'flyby') {
      if (!st.flyT || flyP.distanceTo(b.pos) > c.cam * 9 || (st.flyT -= dt) <= 0) { st.flyT = 9; b.forward(f); const ah = c.cam * clamp(1.1 + b.speed * 0.07, 1.1, 5); flyP.copy(b.pos).addScaledVector(f, ah).addScaledVector(v.crossVectors(f, Y).normalize(), c.cam * 0.9); const g = world.farLand.groundAt(flyP.x, flyP.z) ?? world.terrain.getHeight(flyP.x, flyP.z); flyP.y = Math.max(g + 2, flyP.y - 2); aim.copy(b.pos).addScaledVector(Y, c.yC); dir.subVectors(flyP, aim); const l = dir.length(); dir.divideScalar(l); const hit = b.agl < 60 ? W.castRay(new RAPIER.Ray(aim, dir), l, true, undefined, STATIC_ONLY) : null; if (hit) flyP.copy(aim).addScaledVector(dir, Math.max(c.r * 2, hit.timeOfImpact - 1)); }
      camera.position.copy(flyP); camera.lookAt(v.copy(b.pos).addScaledVector(Y, c.yC)); fov(clamp(1400 * c.cam / 13 / Math.max(8, flyP.distanceTo(b.pos)), 14, 60), dt); return;
    }
    chasePose(dt, back); camP.copy(want); camT.copy(aim);
    camera.position.copy(camP); camera.position.x += (Math.random() - 0.5) * rough * c.cam * 0.03; camera.position.y += (Math.random() - 0.5) * rough * c.cam * 0.03;
    camera.up.copy(up); camera.lookAt(camT); camera.up.copy(Y); fov(60 + clamp(b.speed / c.vmax, 0, 1.4) * 12, dt);
  }

  /** Somewhere free to stand beside the aircraft. */
  function standSpot() {
    const b = st.b, c = b.cfg, [dx, , dz] = c.door, shape = new RAPIER.Capsule(HALF, RADIUS), list = [[dx, dz], [-dx, dz], [dx + 1.5, dz], [-dx - 1.5, dz], [dx, dz + 2], [dx, dz - 2.5], [0, c.fus[2] + c.fus[5] + 2.5], [0, c.tailBoom[2] - c.tailBoom[5] - 2]];
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; list.push([Math.sin(a) * (c.fus[5] * 0.7 + 2), Math.cos(a) * (c.fus[5] + 3)]); }
    for (const [x, z] of list) {
      b.point(x, 0, z, v); const top = b.pos.y + 2.5, hit = W.castRay(new RAPIER.Ray({ x: v.x, y: top, z: v.z }, { x: 0, y: -1, z: 0 }), 8, true, undefined, STATIC_ONLY); if (!hit) continue;
      const y = top - hit.timeOfImpact; if (Math.abs(y - b.pos.y) > 3) continue;
      if (W.intersectionWithShape({ x: v.x, y: y + HALF + RADIUS + 0.05, z: v.z }, { x: 0, y: 0, z: 0, w: 1 }, shape, undefined, SOLID)) continue;
      return new THREE.Vector3(v.x, y, v.z);
    }
    return null;
  }
  function out(pos, yaw) { const b = st.b; st.b = null; if (ch.root.parent !== scene) scene.add(ch.root); ch.root.visible = true; b.pilot = false; camera.up.copy(Y); screen.hide(); controls.endPilot(pos, yaw); return b; }

  return {
    st, input: i, CAMS, assist,
    get b() { return st.b; },
    get cam() { return st.cam; },
    set extra(fn) { hooks.extra = fn; },
    say(note, sec = 2.5) { st.note = note; st.noteT = sec; },
    shake(a) { st.shake = Math.max(st.shake, a); },
    /** Walk to the door and climb in. */
    begin(b) {
      Object.assign(st, { b, t: 0, power: b.power, gear: b.gearWant, gearHand: false, keyR: 0, keyP: 0, keyY: 0, mx: 0, my: 0, bail: 0, dying: 0, flyT: 0, lookX: 0, lookY: 0 });
      from.copy(controls.player.position); b.pilot = true; camQ.copy(b.quat); camP.copy(camera.position); camera.getWorldDirection(camT).multiplyScalar(8).add(camera.position); st.camP0 = camP.clone(); st.camT0 = camT.clone();
      assist.begin(b); controls.beginPilot();
    },
    board(dt) {
      const b = st.b, c = b.cfg; st.t += dt / F.boardTime; const t = Math.min(1, st.t); b.point(...c.door, door); door.y = world.terrain.driveHeight?.(door.x, door.z, b.pos.y) ?? from.y;
      if (t < 0.5) { const k = ease(t / 0.5); ch.root.position.lerpVectors(from, door, k); ch.root.rotation.set(0, Math.atan2(door.x - from.x, door.z - from.z), 0); ch.animate({ dt, speed: 3, grounded: true, crouch: false, action: null, steer: 0 }); }
      else { const k = ease((t - 0.5) / 0.5); b.point(c.seat[0], c.seat[1] - HIP_HEIGHT, c.seat[2], v); ch.root.position.lerpVectors(door, v, k); ch.root.position.y += Math.sin(k * Math.PI) * 0.35; ch.root.rotation.set(0, b.yaw(), 0); ch.animate({ dt, speed: 0, grounded: true, crouch: false, action: k > 0.4 ? 'seated' : null, steer: 0 }); if (!c.pilot && k > 0.55) ch.root.visible = false; }
      chasePose(dt, false); const k = ease(t); camera.position.lerpVectors(st.camP0, want, k); camera.lookAt(v.lerpVectors(st.camT0, aim, k));
      if (t < 1) return false;
      b.m.group.add(ch.root); ch.root.position.set(c.seat[0], c.seat[1] - HIP_HEIGHT, c.seat[2]); ch.root.rotation.set(0, 0, 0); return true;
    },
    /** First frame at the controls. */
    seated() { showPilot(); st.gear = 1; if (assist.active(st.b)) this.say('W TO ROLL, A AND D TO STEER, LINE UP ON THE RUNWAY', 6); },
    cycle() { st.cam = CAMS[(CAMS.indexOf(st.cam) + 1) % CAMS.length]; st.flyT = 0; showPilot(); },

    /** Stick and throttle for one physics step. */
    fixed(dt, input) {
      const b = st.b, c = b.cfg, D = (k) => (input.down(k) ? 1 : 0), rise = Math.min(1, dt * F.stick), ground = b.wheels > 0;
      st.power = clamp(st.power + (D('KeyW') - D('KeyS')) * F.throttleRate * dt * (ground ? 1.3 : 1), 0, 1);
      const boost = D('ShiftLeft') || D('ShiftRight'); if (boost) st.power = Math.min(1, st.power + dt);
      const flip = st.invert ? -1 : 1;
      st.keyR += (clamp(D('KeyD') + D('ArrowRight') - D('KeyA') - D('ArrowLeft')) - st.keyR) * rise; st.keyP += ((D('ArrowUp') - D('ArrowDown')) * flip - st.keyP) * rise; st.keyY += (D('KeyE') - D('KeyQ') - st.keyY) * rise;
      const fade = Math.exp(-dt * F.mouseReturn); st.mx *= fade; st.my *= fade;
      const dead = (x) => (Math.abs(x) < 0.015 ? 0 : x);
      i.roll = dead(clamp(st.keyR + st.mx)); i.pitch = dead(clamp(st.keyP + st.my * flip)); i.yaw = dead(st.keyY); i.steer = clamp(st.keyR + st.keyY + st.mx);
      i.power = b.dead ? 0 : st.power; i.boost = !!boost && c.boost && st.power > 0.9; const s = D('KeyS'); i.airbrake = !!s && st.power < 0.02 && !ground; i.brake = s && b.speed > 0.5 ? 1 : 0; i.reverse = !!s && ground && st.power < 0.02 && b.speed < 0.6;
      i.nimble = i.light = false; if (assist.active(b) && !b.dead) {
        const keys = { go: !!D('KeyW'), slow: !!s, boost: !!boost, steer: clamp(st.keyR + st.keyY), turn: clamp(i.roll + i.yaw * 0.6), climb: i.pitch }, was = assist.st.flew;
        if (ground) st.power = assist.ground(b, i, keys, st.power); else assist.air(b, i, keys, st.power, dt); if (!was && assist.st.flew) this.say('LET GO AND IT FLIES LEVEL. HOLD S LOW DOWN TO LAND', 6);
      }
      // Gear looks after itself until you touch G.
      if (!st.gearHand) { if (b.agl > F.gearUpAlt && b.vel.y > 1 && st.power > 0.5) st.gear = 0; else if (b.agl < F.gearDownAlt && b.vel.y < 0.5 && b.speed < c.vr * 1.7 && st.power < 0.7) st.gear = 1; }
      if (ground) { st.gear = 1; st.gearHand = false; }
      i.gear = st.gear;
      // The world is not endless: warn, then turn round.
      const p = b.pos, abroad = world.farLand.inRegion(p.x, p.z), e = abroad ? world.abroadEdge?.(b) ?? 0 : world.leaveMap?.(b) ? 0 : Math.max(MAP.x0 - p.x, p.x - MAP.x1, MAP.z0 - p.z, p.z - MAP.z1); st.turned = false;
      if (e > F.edgeTurn && !b.dead) { (abroad ? dir.set(world.abroadCentre.x - p.x, 0, world.abroadCentre.z - p.z) : dir.set(MAP.cx - p.x, 0, MAP.cz - p.z)).normalize(); dir.y = p.y < 120 ? 0.15 : 0; steer(b.quat, b.o, dir.normalize(), i, 0.8); st.turned = true; } else if (e > F.edgeWarn) { st.note = 'TURN BACK'; st.noteT = 0.3; }
      if (st.turned) { st.note = 'TURNING BACK'; st.noteT = 0.3; }
      if (p.y > F.ceiling && !b.dead) i.pitch = Math.min(i.pitch, -0.35);
      return i;
    },

    /** Per frame: keys, camera, picture. */
    update(dt, input) {
      const b = st.b, m = input.mouse(); input.wheel();
      if (st.dying > 0) {
        st.dying -= dt; st.shake *= Math.exp(-dt * 2); near(0.25); camera.up.copy(Y); camera.position.copy(flyP).add(v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(st.shake * 0.8)); camera.lookAt(v.copy(b.pos).addScaledVector(Y, 3)); fov(60, dt); sound.update(dt, null, false, null);
        if (st.dying <= 0) this.finish(); return;
      }
      if (input.down('KeyV')) { st.lookX = clamp(st.lookX - m.x * 0.004, -2.8, 2.8); st.lookY = clamp(st.lookY - m.y * 0.003, -1.2, 1.2); } else { const k = Math.exp(-dt * 6); st.lookX = Math.abs(st.lookX) < 0.01 ? 0 : st.lookX * k; st.lookY = Math.abs(st.lookY) < 0.01 ? 0 : st.lookY * k; st.mx = clamp(st.mx + m.x * F.mouse); st.my = clamp(st.my - m.y * F.mouse); }
      if (input.pressed('KeyG') && !b.cfg.gearFixed && !b.wheels) { st.gear = st.gear ? 0 : 1; st.gearHand = true; }
      if (b.cfg.easy && input.pressed('KeyJ')) { this.say(assist.toggle() ? 'EASY FLYING ON' : 'EASY FLYING OFF', 2); assist.begin(b); }
      if (input.pressed('KeyI')) { st.invert = !st.invert; this.say(st.invert ? 'UP AND DOWN SWAPPED' : 'UP AND DOWN NORMAL', 1.6); }
      ch.animate({ dt, speed: 0, grounded: true, crouch: false, action: 'seated', steer: -i.roll * 0.4 });
      view(dt, input); st.noteT -= dt; if (st.noteT <= 0) st.note = '';
      const ahead = b.agl / Math.max(0.1, -b.vel.y), warn = { stall: b.o.stall, pull: b.airborne && !b.dead && b.vel.y < -12 && ahead < 3.2, missile: 0 };
      const s = { b, inside: st.cam === 'cockpit', warn, note: st.note, arms: null, targets: [], target: null }; hooks.extra?.(s, dt);
      screen.draw(dt, s); sound.update(dt, b, s.inside, { ...warn, missile: s.warn.missile, lock: s.lockT > 0, locked: s.locked });
      if (input.pressed('KeyF')) this.leave();
    },

    /** Get out: stand beside it on the ground, or jump. */
    leave(force = false) {
      if (st.dying > 0) return false;
      const b = st.b, still = b.wheels || b.contact || b.wet;
      if (still && (Math.abs(b.speed) < F.leaveSpeed || force)) { const p = standSpot() || v.copy(b.pos).setY(b.pos.y + b.cfg.yC * 2 + 0.2).clone(); b.power = 0; out(p, b.yaw()); return true; }
      if (still && !b.dead) { this.say('SLOW DOWN TO GET OUT', 1.6); return false; }
      const high = b.agl, p = b.point(0, b.cfg.yC * 2 + 0.6, b.cfg.seat[2] - 1), yaw = b.yaw(); out(p, yaw);
      const s = controls.player.state; s.vel.set(b.vel.x * 0.55, 0, b.vel.z * 0.55); s.vy = b.vel.y * 0.5 + 5; s.grounded = false; s.chute = { t: 0, open: 0, delay: high > F.chuteOpenAlt ? F.chuteDelay : 99 }; return true;
    },
    /** The crash was too hard: out cold beside the wreck. */
    killed() {
      if (!st.b || st.dying > 0) return; st.dying = F.crashWatch; screen.hide(); ch.root.visible = false;
      const b = st.b, c = b.cfg, d = b.vel.length() > 3 ? f.copy(b.vel).setY(0).normalize() : b.forward(f).setY(0).normalize(); // step back and watch
      flyP.copy(b.pos).addScaledVector(d, -12 - c.cam * 1.5).addScaledVector(v.crossVectors(d, Y), c.cam * 0.8); const g = world.farLand.groundAt(flyP.x, flyP.z) ?? world.terrain.getHeight(flyP.x, flyP.z); flyP.y = Math.max(g, b.pos.y) + c.cam * 0.9;
      aim.copy(b.pos).addScaledVector(Y, 3); dir.subVectors(flyP, aim); const l = dir.length(); dir.divideScalar(l); const hit = W.castRay(new RAPIER.Ray(aim, dir), l, true, undefined, STATIC_ONLY); if (hit && hit.timeOfImpact < l * 0.8) { flyP.copy(aim).addScaledVector(dir, Math.max(6, hit.timeOfImpact - 1)); flyP.y += 6; }
    },
    finish() {
      const b = st.b; st.dying = 0;
      const p = b.pos.clone(), g = world.farLand.groundAt(p.x, p.z) ?? world.terrain.getHeight(p.x, p.z), hit = W.castRay(new RAPIER.Ray({ x: p.x, y: p.y + 3, z: p.z }, { x: 0, y: -1, z: 0 }), 40, true, undefined, STATIC_ONLY);
      p.y = hit ? p.y + 3 - hit.timeOfImpact : g; p.x += 2; out(p, b.yaw()); combat.knockOut();
    },
    /** Pulled out by a respawn. */
    drop() { st.dying = 0; if (st.b) { const b = st.b; st.b = null; b.pilot = false; b.power = 0; ch.root.visible = true; camera.up.copy(Y); screen.hide(); } },
    idle(dt) { screen.hide(); sound.update(dt, null, false, null); },
  };
}
