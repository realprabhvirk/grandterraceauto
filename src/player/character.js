// One person (player AND pedestrians) as ONE SkinnedMesh: the body is assembled in characterModel.js from
// Blender-made pieces with blended joints, so a whole character is a single draw call.
// Root sits at the feet, +Z forward. Bones: hips -> torso -> head, shoulders -> elbows,
// hip joints -> knees. Each frame a target pose is computed for the current state and the
// live pose eases toward it, so every transition (walk -> emote -> sit) is smooth.
// Buffers are cached per outfit, so pedestrians with the same pieces share them.
import * as THREE from 'three';
import { PALETTE } from '../art/palette.js';
import { MAT } from '../art/materials.js';
import { personGeometry, registerPerson } from './characterModel.js';

export const HIP_HEIGHT = 0.92;

/** Default outfit = the player. Pedestrians pass their own (see npc/outfits.js). */
export const BASE_OUTFIT = { ...PALETTE.player, hairStyle: 'short' };
/** Harmz: muscular build, Sikh patka, beard, kara (tools/blender/people.py, pieces ending in .h). */
export const PLAYER_OUTFIT = { ...BASE_OUTFIT, ...PALETTE.harmz, legs: PALETTE.harmz.shorts, build: 'h', hairStyle: 'patka', top: 'tee' };

// Bone layout: [name, parent, rest offset from parent].
const BONES = [
  ['hips', null, [0, HIP_HEIGHT, 0]],
  ['torso', 'hips', [0, 0.1, 0]],
  ['head', 'torso', [0, 0.57, 0.01]],
  ['lShoulder', 'torso', [0.235, 0.47, 0]], ['lElbow', 'lShoulder', [0, -0.29, 0]],
  ['rShoulder', 'torso', [-0.235, 0.47, 0]], ['rElbow', 'rShoulder', [0, -0.29, 0]],
  ['lHip', 'hips', [0.095, -0.08, 0]], ['lKnee', 'lHip', [0, -0.42, 0]],
  ['rHip', 'hips', [-0.095, -0.08, 0]], ['rKnee', 'rHip', [0, -0.42, 0]],
];
const BONE_INDEX = Object.fromEntries(BONES.map(([n], i) => [n, i]));

/**
 * @param outfit colours + hairStyle (defaults to the player)
 * @param opts   { shadow = true, name, idlePhase } (authored NPCs can supply a seeded phase)
 */
/** Quad pose: lean, shoulder, elbows out, elbow bend. */
export const ATV = [0.5, -0.54, 0.25, -1.0];
export function createCharacter(outfit = PLAYER_OUTFIT, { shadow = true, name = 'player', idlePhase = Math.random() * 10 } = {}) {
  const root = new THREE.Group();
  root.name = name;
  const bones = BONES.map(([n, , off]) => { const b = new THREE.Bone(); b.name = n; b.position.set(...off); return b; });
  BONES.forEach(([, parent], i) => { if (parent) bones[BONE_INDEX[parent]].add(bones[i]); });
  const mesh = new THREE.SkinnedMesh(personGeometry({ ...BASE_OUTFIT, ...outfit }), MAT.skinned);
  mesh.add(bones[0]);
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  registerPerson(mesh);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  const B = Object.fromEntries(BONES.map(([n], i) => [n, bones[i]]));
  const hips = B.hips, torso = B.torso, head = B.head;
  const L = { shoulder: B.lShoulder, elbow: B.lElbow, hip: B.lHip, knee: B.lKnee };
  const R = { shoulder: B.rShoulder, elbow: B.rElbow, hip: B.rHip, knee: B.rKnee };

  // Pose = plain object of joint angles; `cur` eases toward each frame's target.
  const zero = () => ({
    rootY: 0, hipsX: 0, hipsY: 0, hipsZ: 0, torsoX: 0, torsoY: 0, torsoZ: 0, headX: 0, headY: 0, headZ: 0,
    lsx: 0, lsz: 0.08, lex: 0, rsx: 0, rsz: -0.08, rex: 0,
    lhx: 0, lhz: 0, lkx: 0, rhx: 0, rhz: 0, rkx: 0,
  });
  const cur = zero();
  /** Fists up: left foot forward, chin down. */
  const guard = (p) => { p.torsoY = -0.35; p.headY = 0.3; p.torsoX = 0.14; p.rootY = -0.07; p.lsx = -1.15; p.lsz = -0.05; p.lex = -1.75; p.rsx = -0.95; p.rsz = 0.12; p.rex = -2.05; p.lhx = -0.32; p.lkx = 0.3; p.rhx = 0.22; p.rkx = 0.34; return p; };
  /** 0 at rest, 1 when the blow lands (45 %), back to 0. */
  const strike = (k) => (k < 0.45 ? Math.sin((k / 0.45) * Math.PI / 2) : Math.cos(((k - 0.45) / 0.55) * Math.PI / 2));
  const mix = (p, q, e) => { for (const n in q) p[n] += (q[n] - p[n]) * e; return p; };
  let phase = 0, t = idlePhase;

  function target(s) {
    const p = zero();
    const k = Math.min(1, s.speed / 4.2);
    const run = Math.max(0, Math.min(1, (s.speed - 4.5) / 3));
    t += s.dt;
    switch (s.action) {
      case 'maintenance':
      case 'farmWork': {
        const hoe = Math.sin(t * 3.6);
        p.torsoX = .22 + hoe * .06; p.headX = .3;
        p.rsx = -.6 + hoe * .3; p.rex = -.4 + hoe * .18;
        p.lsx = -.65; p.lex = -1.1; p.lsz = .12;
        p.lhx = p.rhx = -.08; p.lkx = p.rkx = .12;
        return p;
      }
      case 'seated': {
        p.rootY = 0; p.lhx = p.rhx = -1.45; p.lkx = p.rkx = 1.35;
        p.lsx = p.rsx = -1.05; p.lsz = 0.2; p.rsz = -0.2; p.lex = p.rex = -0.55;
        // Hands follow the wheel, head looks into the turn.
        p.lsx += s.steer * 0.25; p.rsx -= s.steer * 0.25;
        p.headY = s.steer * 0.35; p.torsoX = -0.05; p.torsoZ = s.steer * 0.04;
        return p;
      }
      case 'sit': {
        p.rootY = -0.68; p.lhx = p.rhx = -1.5; p.lhz = 0.12; p.rhz = -0.12; p.lkx = p.rkx = 0.4;
        p.torsoX = -0.12; p.lsx = p.rsx = 0.55; p.lsz = 0.35; p.rsz = -0.35; p.lex = p.rex = -0.2;
        p.headX = 0.05 * Math.sin(t * 0.8);
        return p;
      }
      case 'bench': {
        // Sitting on a bench / ledge (root on the ground): hands resting on the thighs.
        p.rootY = -0.45; p.lhx = p.rhx = -1.45; p.lkx = p.rkx = 1.4; p.lhz = 0.06; p.rhz = -0.06;
        p.lsx = p.rsx = -0.45; p.lsz = 0.15; p.rsz = -0.15; p.lex = p.rex = -0.7;
        p.headY = 0.35 * Math.sin(t * 0.35); p.torsoX = -0.04;
        return p;
      }
      case 'cycle': {
        // Riding a bike (root on the ground, saddle ~0.85 m): lean in, hands on the bars, pedalling.
        phase += s.dt * (1.5 + s.speed * 0.9);
        const c = Math.sin(phase);
        p.rootY = -0.08; p.torsoX = 0.42; p.headX = -0.3;
        p.lsx = p.rsx = -1.05; p.lsz = 0.12; p.rsz = -0.12; p.lex = p.rex = -0.25;
        p.lhx = -1.0 + c * 0.38; p.rhx = -1.0 - c * 0.38;
        p.lkx = 1.1 + Math.max(0, -c) * 0.5; p.rkx = 1.1 + Math.max(0, c) * 0.5;
        return p;
      }
      case 'selfie': { p.rsx = -1.5; p.rsz = 0.32; p.rex = -0.18; p.lsz = 0.16; p.headY = 0.22; p.headZ = -0.08; p.torsoY = -0.16; return p; } // right arm out, holding the phone
      case 'wave': {
        p.rsz = -2.55; p.rsx = -0.25; p.rex = -0.35 - 0.45 * (0.5 + 0.5 * Math.sin(t * 9));
        p.headZ = -0.08; p.torsoZ = 0.05; p.lsz = 0.12;
        return p;
      }
      case 'point': {
        p.rsx = -1.52; p.rsz = -0.1; p.rex = 0; p.torsoY = -0.15; p.headY = -0.1; p.headX = -0.05;
        p.lsz = 0.1;
        return p;
      }
      case 'dance': {
        const b = Math.sin(t * 8);
        p.rootY = -0.06 * Math.abs(b); p.hipsZ = 0.12 * Math.sin(t * 4); p.torsoZ = -0.1 * Math.sin(t * 4);
        p.lsz = 2.2 + 0.4 * Math.sin(t * 8); p.rsz = -2.2 + 0.4 * Math.sin(t * 8 + Math.PI);
        p.lex = p.rex = -0.9; p.headY = 0.25 * Math.sin(t * 4); p.lkx = p.rkx = 0.25 * Math.abs(b);
        p.lhx = p.rhx = -0.12 * Math.abs(b);
        return p;
      }
      case 'stumble': {
        // Thrown out of a burning car: hunched forward, arms out for balance, staggering steps.
        phase += s.dt * 9;
        const sw = Math.sin(phase);
        p.torsoX = 0.55; p.headX = -0.2; p.rootY = -0.12;
        p.lsz = 1.1; p.rsz = -1.1; p.lsx = -0.6; p.rsx = -0.6; p.lex = p.rex = -0.5;
        p.lhx = -0.5 + sw * 0.4; p.rhx = -0.5 - sw * 0.4; p.lkx = 0.6 + Math.max(0, sw) * 0.4; p.rkx = 0.6 + Math.max(0, -sw) * 0.4;
        return p;
      }
      case 'collapse': {
        // Knocked out: fall onto the back and lie limp (the whole body pivots at the hips).
        p.rootY = -0.8; p.hipsX = -1.5; p.torsoX = -0.05; p.headY = 0.5; p.headX = -0.1;
        p.lsz = 0.9; p.rsz = -0.7; p.lsx = -0.2; p.rsx = 0.1; p.lex = -0.3; p.rex = -0.6;
        p.lhx = 0.05; p.rhx = -0.25; p.lkx = 0.15; p.rkx = 0.55; p.lhz = 0.1; p.rhz = -0.15;
        return p;
      }
      case 'dead': {
        // Shot: same limp fall, face down-ish to the side (no gore - the body fades out).
        p.rootY = -0.8; p.hipsX = -1.5; p.hipsZ = 0.15; p.headY = -0.6;
        p.lsz = 1.2; p.rsz = -0.4; p.lex = -0.4; p.rex = -0.2; p.lkx = 0.4; p.rkx = 0.1; p.lhx = -0.2;
        return p;
      }
      case 'sunbathe': {
        // Lying on a towel, hands behind the head.
        p.rootY = -0.84; p.hipsX = -1.52; p.headX = -0.15;
        p.lsx = p.rsx = -2.7; p.lsz = 0.5; p.rsz = -0.5; p.lex = p.rex = -1.9;
        p.lkx = 0.25 + 0.05 * Math.sin(t * 0.4); p.lhx = -0.25;
        return p;
      }
      case 'volley': {
        // Beach volleyball: ready stance, arms together, a hop every couple of seconds.
        const hop = Math.max(0, Math.sin(t * 2.6)) ** 6;
        p.rootY = -0.12 + hop * 0.35; p.torsoX = 0.25 - hop * 0.2;
        p.lhx = p.rhx = -0.45; p.lkx = p.rkx = 0.7 - hop * 0.5;
        p.lsx = p.rsx = -0.9 - hop * 1.8; p.lsz = -0.22; p.rsz = 0.22; p.lex = p.rex = -0.05;
        return p;
      }
      case 'startled': {
        // Witness reaction: lean back, hands up by the chest.
        p.torsoX = -0.15; p.headX = -0.12; p.lsx = p.rsx = -1.1; p.lsz = 0.35; p.rsz = -0.35; p.lex = p.rex = -1.6;
        return p;
      }
      case 'cuffed': {
        // Busted: hands cuffed behind the back, head down.
        p.lsx = p.rsx = 0.42; p.lsz = -0.12; p.rsz = 0.12; p.lex = p.rex = -1.0;
        p.headX = 0.3; p.torsoX = 0.06;
        return p;
      }
      case 'ride': { // astride a jet ski: leaning in, hands on the bars, knees out
        p.torsoX = 0.34; p.headX = -0.24; p.lsx = p.rsx = -1.02; p.lsz = 0.14; p.rsz = -0.14; p.lex = p.rex = -0.42; p.lhx = p.rhx = -1.02; p.lhz = 0.42; p.rhz = -0.42; p.lkx = p.rkx = 1.35; p.torsoZ = s.steer * 0.16; p.headY = s.steer * 0.3; return p;
      }
      case 'atv': { // on a quad bike: weight forward, elbows out, hands on the grips, feet on the pegs
        const A = ATV; p.torsoX = A[0]; p.headX = -A[0] * 0.8; p.lsx = p.rsx = A[1]; p.lsz = A[2]; p.rsz = -A[2]; p.lex = p.rex = A[3]; p.lhx = p.rhx = -1.02; p.lhz = 0.4; p.rhz = -0.4; p.lkx = p.rkx = 1.3; p.torsoZ = s.steer * 0.14; p.headY = s.steer * 0.3; p.lsx += s.steer * 0.12; p.rsx -= s.steer * 0.12; return p;
      }
      case 'moto': { // tucked in behind the screen, knees against the tank, feet back on the pegs
        p.torsoX = 0.86; p.headX = -0.62; p.lsx = p.rsx = -1.24; p.lsz = 0.16; p.rsz = -0.16; p.lex = p.rex = -0.5; p.lhx = p.rhx = -1.0; p.lhz = 0.24; p.rhz = -0.24; p.lkx = p.rkx = 1.72; p.headY = s.steer * 0.35; p.headZ = 0; return p;
      }
      case 'helm': { p.lsx = p.rsx = -0.95; p.lsz = 0.1; p.rsz = -0.1; p.lex = p.rex = -0.6; p.headY = s.steer * 0.35; p.lhz = 0.06; p.rhz = -0.06; p.lsx += s.steer * 0.2; p.rsx -= s.steer * 0.2; return p; }
      case 'swim': { // crawl when moving, treading water when still
        const m = Math.min(1, s.speed / 2); phase += s.dt * (3 + s.speed * 1.5); const a = phase, w = Math.sin(a * 1.7); p.hipsX = 1.28 * m + 0.12; p.rootY = 0.16 * m; p.headX = -0.75 * m;
        p.lsx = m * -(1.5 + 1.5 * Math.cos(a)) + (1 - m) * (-0.5 + 0.35 * Math.sin(a)); p.rsx = m * -(1.5 - 1.5 * Math.cos(a)) + (1 - m) * (-0.5 - 0.35 * Math.sin(a)); p.lsz = 0.2 + (1 - m) * 0.75; p.rsz = -0.2 - (1 - m) * 0.75; p.lex = p.rex = -0.35 - 0.25 * m;
        p.lhx = -0.12 + w * 0.32; p.rhx = -0.12 - w * 0.32; p.lkx = 0.3 + Math.max(0, -w) * 0.35 + (1 - m) * 0.35; p.rkx = 0.3 + Math.max(0, w) * 0.35 + (1 - m) * 0.35; p.torsoZ = Math.sin(a) * 0.12 * m; return p;
      }
      case 'guard': return guard(p);
      case 'jab': return mix(guard(p), { lsx: -1.62, lsz: 0.02, lex: -0.04, torsoY: -0.62, torsoX: 0.2, rootY: -0.1, lhx: -0.45 }, strike(s.k ?? 0));
      case 'cross': return mix(guard(p), { rsx: -1.62, rsz: 0.1, rex: -0.03, torsoY: 0.62, headY: -0.45, torsoX: 0.24, rootY: -0.1, rhx: 0.34, lhx: -0.42 }, strike(s.k ?? 0));
      case 'hook': return mix(guard(p), { lsx: -1.45, lsz: 0.9 - 1.5 * Math.min(1, (s.k ?? 0) * 2), lex: -1.35, torsoY: 0.85, headY: -0.6, rootY: -0.12 }, strike(s.k ?? 0));
      case 'kick': return mix(guard(p), { rhx: -1.55, rkx: 0.12, rhz: -0.05, lhx: 0.12, lkx: 0.12, torsoX: -0.42, headX: 0.3, torsoY: 0.2, lsz: 0.5, rsz: -0.5, rsx: -0.5, hipsX: -0.12 }, strike(s.k ?? 0));
      case 'block': { guard(p); p.lsx = p.rsx = -1.75; p.lex = p.rex = -2.15; p.lsz = -0.12; p.rsz = 0.12; p.torsoX = 0.3; p.headX = 0.3; p.torsoY = 0; p.headY = 0; p.rootY = -0.13; return p; }
      case 'hurt': { const e = Math.sin(Math.min(1, s.k ?? 0) * Math.PI); p.torsoX = -0.4 * e; p.headX = -0.45 * e; p.headY = 0.4 * e; p.torsoY = 0.3 * e; p.lsz = 0.5 * e + 0.08; p.rsz = -0.5 * e - 0.08; p.lsx = p.rsx = -0.4 * e; p.lhx = 0.2 * e; p.rkx = 0.3 * e; return p; }
      case 'grab': {
        // Police officer reaching for the player.
        p.lsx = p.rsx = -1.35; p.lsz = -0.1; p.rsz = 0.1; p.lex = p.rex = -0.35; p.torsoX = 0.12;
        return p;
      }
      case 'cower': {
        // Civilian ducking from gunfire: crouched, arms over the head.
        p.rootY = -0.4; p.torsoX = 0.6; p.headX = 0.3; p.lhx = p.rhx = -1.0; p.lkx = p.rkx = 1.6;
        p.lsx = p.rsx = -2.4; p.lsz = 0.3; p.rsz = -0.3; p.lex = p.rex = -1.9;
        return p;
      }
      case 'look': {
        // Pause and look around.
        p.headY = 0.65 * Math.sin(t * 0.9); p.headX = -0.05; p.torsoY = 0.15 * Math.sin(t * 0.9);
        p.lsz = 0.12; p.rsz = -0.12;
        return p;
      }
      case 'film': { // filming somebody: the phone held up in front, following along
        p.rsx = -1.28 + 0.03 * Math.sin(t * 1.7); p.rsz = 0.1; p.rex = -0.42; p.lsx = -0.5; p.lsz = -0.1; p.lex = -1.75; p.headX = 0.02; p.headY = -0.06; p.torsoY = 0.05 * Math.sin(t * 0.8);
        return p;
      }
      case 'phone': {
        // Checking a phone: right forearm up in front of the face, head tipped down.
        p.rsx = -0.55; p.rsz = 0.25; p.rex = -2.0; p.lsx = -0.3; p.lsz = -0.15; p.lex = -1.2;
        p.headX = 0.32; p.torsoX = 0.04;
        return p;
      }
      default: break;
    }
    if (!s.grounded) { // in the air
      p.lhx = -0.55; p.rhx = -0.15; p.lkx = 0.95; p.rkx = 0.45;
      p.lsx = -0.5; p.rsx = -0.5; p.lsz = 0.5; p.rsz = -0.5; p.lex = p.rex = -0.6; p.torsoX = 0.08;
      return p;
    }
    phase += s.dt * (4.2 + s.speed * 1.35);
    const sw = Math.sin(phase);
    if (s.crouch) {
      p.rootY = -0.34; p.torsoX = 0.38; p.headX = -0.3;
      p.lhx = -0.95 + sw * 0.35 * k; p.rhx = -0.95 - sw * 0.35 * k;
      p.lkx = 1.55 + Math.max(0, sw) * 0.3 * k; p.rkx = 1.55 + Math.max(0, -sw) * 0.3 * k;
      p.lsx = -0.4 - sw * 0.3 * k; p.rsx = -0.4 + sw * 0.3 * k; p.lex = p.rex = -0.9;
      return p;
    }
    const amp = 0.55 + 0.35 * run;
    p.lhx = -sw * amp * k; p.rhx = sw * amp * k;
    p.lkx = Math.max(0, Math.sin(phase - 1.2)) * (0.75 + 0.6 * run) * k + 0.04;
    p.rkx = Math.max(0, Math.sin(phase - 1.2 + Math.PI)) * (0.75 + 0.6 * run) * k + 0.04;
    p.lsx = sw * (0.6 + 0.3 * run) * k; p.rsx = -sw * (0.6 + 0.3 * run) * k;
    p.lex = p.rex = -0.15 - 1.0 * run - 0.15 * k;
    p.torsoX = 0.05 * k + 0.16 * run; p.torsoY = -sw * 0.08 * k;
    p.rootY = -Math.abs(Math.cos(phase)) * 0.045 * k;
    // Idle breathing.
    const br = Math.sin(t * 1.7) * (1 - k);
    p.torsoX += br * 0.015; p.lsz += br * 0.02; p.rsz -= br * 0.02;
    return p;
  }

  function apply() {
    hips.position.set(0, HIP_HEIGHT + cur.rootY, 0);
    hips.rotation.set(cur.hipsX, cur.hipsY, cur.hipsZ);
    torso.rotation.set(cur.torsoX, cur.torsoY, cur.torsoZ);
    head.rotation.set(cur.headX, cur.headY, cur.headZ);
    L.shoulder.rotation.set(cur.lsx, 0, cur.lsz); L.elbow.rotation.set(cur.lex, 0, 0);
    R.shoulder.rotation.set(cur.rsx, 0, cur.rsz); R.elbow.rotation.set(cur.rex, 0, 0);
    L.hip.rotation.set(cur.lhx, 0, cur.lhz); L.knee.rotation.set(cur.lkx, 0, 0);
    R.hip.rotation.set(cur.rhx, 0, cur.rhz); R.knee.rotation.set(cur.rkx, 0, 0);
  }
  apply();

  let talkT = 0, talkP = 0;
  return {
    root,
    mesh,
    /** Swap outfit colours (clothing shop / barber): geometry is cached per outfit. */
    setOutfit(o) { mesh.geometry = personGeometry({ ...BASE_OUTFIT, ...outfit, ...o }); },
    /** Hide the head (first-person / cabin views) by collapsing its bone. */
    setHeadVisible(v) { head.scale.setScalar(v ? 1 : 0.001); },
    /** World position of the eyes (for first-person cameras). */
    eyeWorld(out) { head.updateWorldMatrix(true, false); return out.set(0, 0.17, 0.09).applyMatrix4(head.matrixWorld); },
    /** Bones by name (props such as shopping bags hang off the elbows). */
    bones: B,
    /**
     * @param s { dt, speed, grounded, crouch, action: null|'wave'|'dance'|'sit'|'point'|'look'|'phone'|'seated'|'farmWork', steer }
     */
    /** Move like somebody speaking for this many seconds. */
    talk(sec) { talkT = sec; },
    /** A ragdoll that has taken over (physics/ragdoll.js), or null. */
    limp: null,
    animate(s) {
      if (this.limp?.phase === 'limp') { this.limp.write(); return; }
      const tgt = target(s); if (s.brolly) { tgt.lsx = -0.62; tgt.lsz = -0.06; tgt.lex = -2.42; } // an umbrella held up
      if (s.hold) { const h = s.holdK ?? 0; // a basketball (story/hoops.js)
        if (s.hold === 'dribble') { tgt.rsx = -0.34 - h * 0.12; tgt.rsz = -0.16; tgt.rex = -0.42 - h * 0.85; tgt.torsoX = (tgt.torsoX || 0) + 0.16; tgt.headX = (tgt.headX || 0) - 0.1; }
        else if (s.hold === 'shoot') { tgt.rsx = -1.1 - h * 1.35; tgt.rsz = -0.1; tgt.rex = -1.5 + h * 0.25; tgt.lsx = -1.0 - h * 1.3; tgt.lsz = 0.02; tgt.lex = -1.45 + h * 0.3; tgt.lkx = tgt.rkx = 0.38 * Math.sin(Math.min(1, h) * Math.PI); tgt.lhx = tgt.rhx = -0.2 * Math.sin(Math.min(1, h) * Math.PI); }
        else { tgt.rsx = -2.8; tgt.rsz = -0.06; tgt.rex = -0.12; tgt.lsx = -2.35; tgt.lsz = 0.1; tgt.lex = -0.45; } }
      if (talkT > 0) { talkT -= s.dt; talkP += s.dt; const e = Math.min(1, talkT * 3); tgt.headX += (Math.sin(talkP * 8.5) * 0.05 + Math.sin(talkP * 3.1) * 0.05) * e; tgt.headY += Math.sin(talkP * 2.3) * 0.09 * e; tgt.headZ += Math.sin(talkP * 1.7) * 0.05 * e; if (!s.speed) { tgt.rsx -= (0.35 + Math.sin(talkP * 4.2) * 0.22) * e; tgt.rex -= (0.7 + Math.sin(talkP * 5.1) * 0.25) * e; } }
      const a = 1 - Math.exp(-s.dt * (s.k != null && s.action ? 42 : s.action === 'seated' ? 20 : 11));
      for (const key in cur) cur[key] += (tgt[key] - cur[key]) * a;
      apply(); if (this.limp) this.limp.blend(s.dt); // getting up again
    },
  };
}
