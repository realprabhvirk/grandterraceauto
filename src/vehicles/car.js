// A car = physics (VehicleBody) + visuals (body/glass/light meshes + 4 wheel instances).
import { TYRES, sag } from './tyres.js';
import * as THREE from 'three';
import { MAT } from '../art/materials.js';
import { modelGeometry } from '../art/assets.js';
import { CAR_MAT } from './carMaterials.js';
import { buildCarGeometry, spoilerMesh } from './carModels.js';
import { setWheelStyle, wheelStyle, WHEEL_STYLES } from './wheels.js';
import { ARCADE } from './arcadeBodies.js';
import { registerCar } from './vehicleView.js';
import { VehicleBody } from './vehicleBody.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _p = new THREE.Vector3(), _s = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

export class Car {
  /**
   * @param spawn { type, cfg, paint, hero, x, y, z, yaw }
   * @param wheels { mesh, offset } instanced mesh + first instance index for this car
   */
  constructor(physics, scene, spawn, wheels, opts) {
    this.spawn = spawn;
    this.type = spawn.type;
    this.cfg = spawn.cfg;
    this.hero = !!spawn.hero;
    this.body = spawn.cfg.body ? new ARCADE[spawn.cfg.body](physics, spawn.cfg, spawn, opts) : new VehicleBody(physics, spawn.cfg, spawn, opts);
    this.wheels = wheels;

    const g = buildCarGeometry(spawn.type, spawn.cfg, spawn.paint);
    setWheelStyle(wheels.mesh, wheels.offset, spawn.cfg.wheelStyle ? WHEEL_STYLES.indexOf(spawn.cfg.wheelStyle) : wheelStyle(spawn.type, this.hero));
    this.group = new THREE.Group();
    this.group.name = `car-${spawn.type}`;
    // The body origin sits below the ground by the suspension sag, and physics wheels are
    // 4 cm bigger than the visual tyres: lift the visual body so arches centre on the wheels.
    this.model = new THREE.Group();
    this.model.position.y = spawn.cfg.body ? 0 : 0.04 + 9.81 / (4 * spawn.cfg.stiffness);
    this.model.position.z = spawn.cfg.zShift || 0;
    this.group.add(this.model);
    const mk = (geo, mat, shadow = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = shadow;
      m.receiveShadow = true;
      if (geo.userData.empty) m.visible = m.castShadow = false;
      this.model.add(m);
      return m;
    };
    this.paintMesh = mk(g.paint, MAT.solid);
    this.glassMesh = mk(g.glass, CAR_MAT.glass, false);
    this.headMesh = mk(g.head, CAR_MAT.headOff, false);
    this.tailMesh = mk(g.tail, CAR_MAT.tailOff, false);
    this.revMesh = mk(g.reverse, CAR_MAT.revOff, false);
    if (spawn.cfg.fork) { const F = spawn.cfg.fork; this.fork = mk(modelGeometry(F.id, { paint: spawn.paint }), MAT.solid); this.fork.position.set(...F.at); }
    if (this.hero) this.model.add(this.spoiler = spoilerMesh(spawn.cfg, spawn.paint));
    registerCar({ contact: spawn.cfg.contact, group: this.group, paint: this.paintMesh, glass: this.glassMesh, lamps: [this.headMesh, this.tailMesh], rev: this.revMesh, noRev: !!g.reverse.userData.empty, grounded: () => this.sleeping || this.body.state.grounded > 0 });

    // Headlight wash: a soft additive patch on the road ahead (a cone read as a ghost disc
    // from behind). The real lighting comes from the single headlight SpotLight rig.
    const a = g.anchors;
    this.beams = new THREE.Group();
    const wash = new THREE.PlaneGeometry(4.2, 11).rotateX(-Math.PI / 2).translate(0, 0.08, a.headZ + 6.2);
    const washMesh = new THREE.Mesh(wash, CAR_MAT.beam);
    washMesh.renderOrder = 5;
    this.beams.add(washMesh);
    this.beams.visible = false;
    this.model.add(this.beams);
    this.anchors = a;
    scene.add(this.group);

    this.lights = false;
    if (spawn.cfg.noWheels) this.hideWheels();
    this.health = 100;
    this.driver = null; // set while the player drives
    this.sync();
  }

  /** Rendered (interpolated) position - what the camera and the rest of the game see. */
  get position() { return this.renderPos && !this.sleeping && !this.body.snapRender ? this.renderPos : this.body.position; } // raw body while asleep / just teleported

  /** Physics pose before a fixed step (for render interpolation). */
  capturePrev() {
    const t = this.body.body.translation(), r = this.body.body.rotation();
    if (!this.prevPos) { this.prevPos = new THREE.Vector3(); this.prevQuat = new THREE.Quaternion(); }
    this.prevPos.set(t.x, t.y, t.z); this.prevQuat.set(r.x, r.y, r.z, r.w);
    this.hasPrev = true;
  }

  /** A fresh coat of paint (vehicles/respray.js). */
  repaint(color) {
    const g = buildCarGeometry(this.type, this.cfg, color), old = this.paintMesh.geometry; g.paint.setDrawRange(old.drawRange.start, old.drawRange.count); this.paintMesh.geometry = g.paint; this.spawn.paint = color;
    if (this.dmg) { this.dmg.orig = g.paint.attributes.color.array.slice(); this.dmg.shade = 1; } old.dispose();
  }

  /** Wheels live in a shared pool, so they have to be put away separately. */
  hideWheels() { _m.makeScale(0, 0, 0); for (let i = 0; i < 4; i++) this.wheels.mesh.setMatrixAt(this.wheels.offset + i, _m); this.wheels.mesh.instanceMatrix.needsUpdate = true; }

  setLights(on) {
    this.lights = on;
    const lit = on && !this.headBroken; this.headMesh.material = lit ? CAR_MAT.headOn : CAR_MAT.headOff;
    this.beams.visible = lit;
  }

  /** A bike leans into the corner as far as the speed asks for, rests on its stand when parked, and turns its fork. */
  leanInto() {
    const b = this.body, w = b.body.angvel(), v = b.state.speed, riding = this === Car.ridden, want = riding ? Math.max(-this.cfg.lean, Math.min(this.cfg.lean, Math.atan(v * w.y / 9.81) * 1.05 + (Math.abs(v) < 1.2 ? 0.1 : 0))) : 0.17;
    this.leanNow = (this.leanNow ?? 0.17) + (want - (this.leanNow ?? 0.17)) * 0.13; this.model.rotation.z = -this.leanNow;
    if (this.fork) { const s = riding ? (b.steer || 0) * (1.3 - Math.min(0.6, Math.abs(v) / 30)) : 0.28, r = this.cfg.fork.rake; this.fork.quaternion.setFromAxisAngle(X, r).multiply(_q.setFromAxisAngle(Y, s)).multiply(_q2.setFromAxisAngle(X, -r)); }
  }

  /** Copy physics transform to the meshes + wheels, update light states. */
  sync(alpha = 1) {
    const b = this.body.body;
    const t = b.translation(), r = b.rotation();
    this.group.position.set(t.x, t.y, t.z);
    this.group.quaternion.set(r.x, r.y, r.z, r.w);
    // Fixed 60 Hz physics, any-rate rendering: blend the last two physics poses so motion is
    // smooth even when a frame runs 0 or 2 physics steps (that stutter read as random shaking).
    if (this.body.snapRender) { this.body.snapRender = false; this.hasPrev = false; }
    if (this.hasPrev && alpha < 1) {
      this.group.position.lerpVectors(this.prevPos, this.group.position, alpha);
      _q.set(r.x, r.y, r.z, r.w);
      this.group.quaternion.copy(this.prevQuat).slerp(_q, alpha);
    }
    if (!this.renderPos) this.renderPos = new THREE.Vector3();
    this.renderPos.copy(this.group.position);
    if (this.cfg.two) this.leanInto(); else if (this.flats) sag(this);
    this.group.updateWorldMatrix(true, false); this.model.updateWorldMatrix(false, false); // the parts follow when the frame is drawn
    const st = this.body.state;
    this.tailMesh.material = st.braking || this.body.parked && this.driver ? CAR_MAT.tailBrake : this.lights ? CAR_MAT.tailRun : CAR_MAT.tailOff;
    this.revMesh.material = st.reversing ? CAR_MAT.revOn : CAR_MAT.revOff;

    const cfg = this.cfg;
    if (cfg.noWheels) return;
    for (let i = 0; i < 4; i++) {
      const w = this.body.wheel(i), two = cfg.two;
      if (two && i % 2) { _m.makeScale(0, 0, 0); this.wheels.mesh.setMatrixAt(this.wheels.offset + i, _m); continue; }
      const [cx0, cy, cz] = w.conn, cx = two ? 0 : cx0;
      if (two) _p.set(0, cy - w.susp - this.model.position.y, cz - this.model.position.z).applyMatrix4(this.model.matrixWorld); else _p.set(cx, cy - w.susp, cz).applyMatrix4(this.group.matrixWorld); // wheel centre
      const right = cx < 0;
      _q.copy(this.group.quaternion); if (two) _q.multiply(this.model.quaternion); _q.multiply(_q2.setFromAxisAngle(Y, w.steer));
      if (right) _q.multiply(_q2.setFromAxisAngle(Y, Math.PI));
      _q.multiply(_q2.setFromAxisAngle(X, right ? w.spin : -w.spin));
      let r = cfg.radii ? cfg.radii[i < 2 ? 0 : 1] : cfg.wheelR; if (this.flats?.[i]) { _p.y -= r * (1 - TYRES.size); r *= TYRES.size; }
      _s.set(cfg.wheelWs ? cfg.wheelWs[i < 2 ? 0 : 1] : cfg.wheelW, r, r);
      _m.compose(_p, _q, _s);
      this.wheels.mesh.setMatrixAt(this.wheels.offset + i, _m);
    }
    this.wheels.mesh.instanceMatrix.needsUpdate = true;
  }
}
