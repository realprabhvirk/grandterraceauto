// How far the world is drawn. 1 on the ground, where buildings hide the distance; more from an aeroplane or a parachute.
export const VIEW = { k: 1, air: 0, shadow: 90 }; // shadow = metres from the player that the sun's shadow map covers (lighting.js)
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** agl = height above ground while flying or hanging under a parachute, else 0. */
export function updateViewRange(dt, agl) {
  const want = smooth(10, 80, agl); VIEW.air += Math.max(-dt * 0.5, Math.min(dt * 0.5, want - VIEW.air));
  VIEW.k = 1 + 1.3 * VIEW.air;
}
