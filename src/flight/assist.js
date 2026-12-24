// Easy flying for the player's fighter (FLY[type].easy; J switches it off). The stick says where to go instead of how fast to roll:
//   ground  W is a pedal (let go and it rolls out), tight steering, full power only when lined up on a runway or with Shift, lifts off by itself
//   air     A / D turn, up / down climb and dive; let go and it flies straight and level. It keeps clear of the ground and of buildings,
//           never gets too slow, and hold S low down to land.
import { FLIGHT as F, EASY as E } from './flightConfig.js';
import { steer } from './steer.js';
import { groups, GROUP } from '../physics/physicsWorld.js';
import { ARMY } from '../military/militaryConfig.js';
import { AP } from '../airport/airportPlan.js';
import { DUBAI } from '../dubai/dubaiConfig.js';

const clamp = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), STATIC_ONLY = groups(GROUP.PLAYER, GROUP.STATIC), KEY = 'gta-easy-flight';
const RUNWAYS = [ARMY.runway, AP.rwy, { x0: DUBAI.cx + DUBAI.runway.u0, x1: DUBAI.cx + DUBAI.runway.u1, z: DUBAI.cz + DUBAI.runway.v, halfW: DUBAI.runway.w / 2 }].map((r) => ({ ...r, halfW: r.halfW || 20 }));

export function createAssist({ physics, world }) {
  const W = physics.world, dir = { x: 0, y: 0, z: 0 }, from = { x: 0, y: 0, z: 0 }; let on = true; try { on = localStorage.getItem(KEY) !== '0'; } catch { /* private window */ }
  const st = { yaw: 0, pitch: 0, turning: false, climbing: false, look: 0, block: 0, saved: 0, flew: false, landing: false };
  const height = (x, z) => Math.max(world.farLand.groundAt(x, z) ?? world.terrain.getHeight(x, z), physics.waterAt?.(x, z) ?? -1e9);
  return {
    st, get on() { return on; }, toggle() { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private window */ } return on; }, active: (b) => on && !!b.cfg.easy,
    /** The runway the aircraft stands on, when it points along it. */
    lined(b) { const p = b.pos, y = b.yaw(); return RUNWAYS.find((r) => p.x > r.x0 - 10 && p.x < r.x1 + 10 && Math.abs(p.z - r.z) < r.halfW + 3 && Math.abs(Math.cos(y)) < E.lined) || null; },
    begin(b) { st.yaw = b.yaw(); st.pitch = 0; st.turning = st.climbing = st.flew = st.landing = false; st.block = 0; },
    /** keys = { go, slow, boost, steer, turn, climb }: writes the controls into i, returns the throttle to remember. */
    ground(b, i, keys, power) {
      const c = b.cfg, v = b.speed, r = this.lined(b), run = r || keys.boost; i.nimble = true; i.pitch = i.roll = i.yaw = 0; i.steer = keys.steer; st.yaw = b.yaw(); st.pitch = E.climbOut; st.turning = st.climbing = false; st.landing = st.flew && !keys.go; if (v < 3) st.flew = false;
      if (r && Math.abs(keys.steer) < 0.05 && v > 2) { const s = Math.sign(Math.sin(b.yaw())), left = r.x1 - r.x0, aim = s * Math.PI / 2 + s * clamp((b.pos.z - r.z) * 0.02, -0.15, 0.15); i.steer = clamp(-wrap(aim - b.yaw()) * 3); void left; } // stays on the centre line
      if (keys.slow) { i.brake = v > 0.5 ? 1 : 0; i.reverse = v < 0.6; i.power = 0; return 0; }
      if (!keys.go && !keys.boost) { i.power = 0; i.brake = v > E.taxi * 1.6 ? 0.45 : 0.14; return 0; }
      i.brake = 0; if (run) { i.power = 1; if (v > c.vr) i.pitch = 0.6; return 1; }
      const top = E.taxi * (1 - 0.45 * Math.abs(keys.steer)); i.power = clamp((top - v) * 0.16, 0, 0.45); if (v > top + 1.5) i.brake = 0.35; return i.power;
    },
    air(b, i, keys, power, dt) {
      const c = b.cfg, o = b.o, v = Math.max(20, b.speed), yaw = b.yaw(), p = b.pos, vel = b.vel; i.nimble = false; i.light = true; st.flew = true;
      if (Math.abs(keys.turn) > 0.04) { st.yaw = yaw - keys.turn * E.lead; st.turning = true; } else if (st.turning) { st.turning = false; st.yaw = yaw; }
      if (Math.abs(keys.climb) > 0.04) { st.pitch = clamp(o.pitchAng + keys.climb * E.lead, -E.steep, E.steep); st.climbing = true; } else { if (st.climbing) { st.climbing = false; st.pitch = o.pitchAng; } st.pitch -= clamp(st.pitch, -E.settle * dt, E.settle * dt); }
      // Landing: slow, wheels down and S held close to the ground. It sinks gently and flares.
      const low = b.agl < E.landAlt * (st.landing ? 1.4 : 1), land = low && keys.slow && !keys.go; st.landing = land || (low && b.gear > 0.5 && !keys.go && v < c.vr * 1.6 && vel.y < 1);
      const sink = b.agl > 9 ? clamp(3.4 + b.agl * 0.15, 0, 12) : 0.9 + b.agl * 0.42; if (land && v < c.vr * 1.75 && v > c.vs * 1.12) st.pitch = -Math.asin(clamp(sink / v, 0, 0.3)) + E.alpha;
      if (st.landing && vel.y < -sink - 0.6) st.pitch = Math.max(st.pitch, o.pitchAng + clamp((-vel.y - sink) * 0.03, 0.02, 0.14));
      // Ground ahead, and anything built.
      let up = 0; if (!st.landing) for (const [t, room] of E.ahead) { const h = p.y + vel.y * t - height(p.x + vel.x * t, p.z + vel.z * t); if (h < room) up = Math.max(up, clamp((room - h) / room * 1.6, 0.25, 1)); }
      if ((st.look -= dt) <= 0) { st.look = 0.12; const s = vel.length(); if (s > 15) { dir.x = vel.x / s; dir.y = vel.y / s; dir.z = vel.z / s; from.x = p.x; from.y = p.y + c.yC; from.z = p.z; const hit = W.castRayAndGetNormal(new physics.RAPIER.Ray(from, dir), s * E.see, true, undefined, STATIC_ONLY); if (hit && !(st.landing && hit.normal.y > 0.7)) st.block = 0.5; } }
      st.block -= dt; if (st.block > 0) up = 1; if (up) { st.saved += dt; st.pitch = clamp(Math.max(st.pitch, o.pitchAng + E.lead * up, 0.1), 0, E.dodge); }
      const slow = v < c.vs * 1.5 && !st.landing; if (slow) st.pitch = Math.min(st.pitch, up ? 0.35 : 0.04);
      const lx = up ? 0.05 : E.lead, ly = up ? 0.2 : E.lead, y = yaw + clamp(wrap(st.yaw - yaw), -lx, lx), level = up ? 0 : Math.min(1, Math.abs(o.bank)) * E.trim, q = o.pitchAng + clamp(st.pitch - level - o.pitchAng, -ly, ly); // together under the 0.22 rad where steer() starts rolling hard
      dir.x = Math.sin(y) * Math.cos(q); dir.y = Math.sin(q); dir.z = Math.cos(y) * Math.cos(q); steer(b.quat, o, dir, i, 1);
      // Speed: full throttle means cruise; Shift is the afterburner; it never falls out of the sky.
      if (keys.boost) i.power = 1; else if (b.speed > E.cruise) i.power = Math.min(power, 0.36); else i.power = power;
      const app = c.vs * 1.32; if (slow || up) i.power = Math.max(i.power, 0.9); else if (st.landing) i.power = clamp((app - v) * 0.2 + 0.22, 0, 1); // holds approach speed
      i.airbrake = keys.slow && !slow && !up && v > app * 1.15; return power;
    },
  };
}
