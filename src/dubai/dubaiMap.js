// Dubai on paper: the picture behind the corner map and the big map, the street names, and routes along the streets.
import { DUBAI as D } from './dubaiConfig.js';
import { WATER_Y } from '../world/terrain.js';

const R = D.reach, K = 1.4; let made = null;
export function chart(ground) {
  if (made) return made; const c = document.createElement('canvas'); c.width = c.height = R * 2 * K; const x = c.getContext('2d'); x.scale(K, K); x.translate(R, R); const rect = (u, v, w, d, col) => { x.fillStyle = col; x.fillRect(u - w / 2, v - d / 2, w, d); };
  const deep = '#1d5570', shallow = '#2b7690', sand = '#a3906a', pave = '#7d776a', lot = '#8a8474', build = '#3b3e44', top = '#50545b', green = '#58793f', road = '#d5d2c8', casing = '#4c4a43';
  x.fillStyle = deep; x.fillRect(-R, -R, R * 2, R * 2); for (let u = -R; u < R; u += 5) for (let v = -R; v < R; v += 5) { const h = ground(D.cx + u + 2.5, D.cz + v + 2.5) - WATER_Y; if (h > -3) { x.fillStyle = h > 0 ? sand : shallow; x.fillRect(u, v, 5.3, 5.3); } }
  x.fillStyle = pave; x.fillRect(-400, -238, 800, 316); x.fillRect(-400, 78, 528, 42); x.fillRect(-90, -420, 260, 182); rect(0, D.runway.v, 860, 52, '#8f8769'); rect(0, D.runway.v, D.runway.u1 - D.runway.u0, D.runway.w, '#4a4c50'); x.strokeStyle = '#e9e6dc'; x.lineWidth = 1; x.setLineDash([16, 14]); x.beginPath(); x.moveTo(D.runway.u0 + 30, D.runway.v); x.lineTo(D.runway.u1 - 30, D.runway.v); x.stroke(); x.setLineDash([]);
  for (const [a, b, e, f] of D.gardens) { x.fillStyle = green; x.fillRect(a, e, b - a, f - e); } const S = D.souk.ground; x.fillStyle = '#b89a68'; x.fillRect(S[0], S[2], S[1] - S[0], S[3] - S[2]); for (const [v] of D.souk.rows) for (let u = D.souk.u0; u <= D.souk.u1; u += D.souk.step) rect(u, v, 11, 9, '#7a5f3a');
  for (const [w, col] of [[4, casing], [0, road]]) { x.strokeStyle = col; x.lineCap = 'butt'; for (const [a, b, e, f, wide] of D.roads) { x.lineWidth = wide + w; x.beginPath(); const q = w ? wide / 2 + 1 : wide / 2, h = b === f; x.moveTo(a - (h ? q : 0), b - (h ? 0 : q)); x.lineTo(e + (h ? q : 0), f + (h ? 0 : q)); x.stroke(); } }
  for (const [, u, v, s] of D.towers) { const h = (17 * s + D.podium.grow) * 2; rect(u, v, h, h, lot); rect(u, v, h * 0.92, h * 0.92, top); x.fillStyle = build; x.beginPath(); x.arc(u, v, 16 * s, 0, 7); x.fill(); }
  const SIZE = { midrise: [28, 16], office: [24, 22], arcade: [36, 14] }; for (const [id, u, v, yaw] of D.blocks) { const [w, d] = SIZE[id], t = Math.abs(Math.sin(yaw)) > 0.7; rect(u, v, t ? d : w, t ? w : d, build); } for (const [a, b, s] of [D.villas.west, D.villas.east]) for (let u = a; u <= b; u += s) { rect(u, D.villas.v, 16, 11, build); rect(u - 1.5, D.villas.pool, 8, 4.4, '#46a9c4'); }
  rect(D.hotel[0], D.hotel[1], 58, 26, build); rect(D.mall[0], D.mall[1] - 30, 92, 60, build); rect(D.terminal[0], D.terminal[1], 40, 16, build); rect(...D.fountain, '#46a9c4'); for (const [u, v, r] of [[...D.needle, 52], [...D.needle, 20], [...D.fin, 24]]) { x.fillStyle = r === 52 ? top : build; x.beginPath(); x.arc(u, v, r, 0, 7); x.fill(); }
  x.strokeStyle = '#e9b949'; x.lineWidth = 3; x.setLineDash([9, 5]); x.beginPath(); x.moveTo(D.metro.from, D.metro.v); x.lineTo(D.metro.to, D.metro.v); x.stroke(); x.setLineDash([]); for (const u of D.metro.stops) rect(u, D.metro.v, 44, 15, '#e9b949'); x.strokeStyle = '#f3ecdc'; x.lineWidth = 3; x.beginPath(); x.ellipse(D.eye.u, D.eye.v, D.eye.r, 6, 0, 0, 7); x.stroke(); for (const [u, n] of D.pontoons) rect(u, D.quay + n * 8, 3, n * 16, '#cfc8b8'); rect(...D.club, 26, 15, build);
  return (made = { bg: c, scale: K, bounds: { x0: D.cx - R, x1: D.cx + R, z0: D.cz - R, z1: D.cz + R } });
}
/** The streets in the form the map's name writer wants. */
export const streetList = () => D.roads.map(([a, b, c, d], i) => { const n = 24; return { street: D.streets[i], arterial: i < 6, samples: Array.from({ length: n + 1 }, (_, k) => { const t = k / n, l = Math.hypot(c - a, d - b) || 1; return { x: D.cx + a + (c - a) * t, z: D.cz + b + (d - b) * t, tx: (c - a) / l, tz: (d - b) / l, nx: -(d - b) / l, nz: (c - a) / l, s: t * l }; }) }; });

// Corners and the bits of street between them.
let net = null;
function network() {
  if (net) return net; const P = [], add = (u, v) => { let i = P.findIndex((p) => Math.hypot(p.u - u, p.v - v) < 1); if (i < 0) { i = P.length; P.push({ u, v, to: [] }); } return i; };
  for (const r of D.roads) { const h = r[1] === r[3], on = [add(r[0], r[1]), add(r[2], r[3])]; for (const o of D.roads) { if ((o[1] === o[3]) === h) continue; const u = h ? o[0] : r[0], v = h ? r[1] : o[1]; if (u >= Math.min(r[0], r[2]) - 1 && u <= Math.max(r[0], r[2]) + 1 && v >= Math.min(r[1], r[3]) - 1 && v <= Math.max(r[1], r[3]) + 1 && u >= Math.min(o[0], o[2]) - 1 && u <= Math.max(o[0], o[2]) + 1 && v >= Math.min(o[1], o[3]) - 1 && v <= Math.max(o[1], o[3]) + 1) on.push(add(u, v)); } const line = [...new Set(on)].sort((a, b) => (h ? P[a].u - P[b].u : P[a].v - P[b].v)); for (let k = 0; k + 1 < line.length; k++) { const a = line[k], b = line[k + 1], l = Math.hypot(P[a].u - P[b].u, P[a].v - P[b].v); P[a].to.push([b, l]); P[b].to.push([a, l]); } }
  return (net = P);
}
/** The nearest point on any street: { u, v, a, b } (a, b = the corners it lies between). */
function snap(u, v) { const P = network(); let best = null, bd = 1e9; P.forEach((p, i) => { for (const [j] of p.to) { if (j < i) continue; const q = P[j], dx = q.u - p.u, dz = q.v - p.v, t = Math.max(0, Math.min(1, ((u - p.u) * dx + (v - p.v) * dz) / (dx * dx + dz * dz || 1))), x = p.u + dx * t, z = p.v + dz * t, d = Math.hypot(x - u, z - v); if (d < bd) { bd = d; best = { u: x, v: z, a: i, b: j }; } } }); return best; }
/** Shortest way along the streets, as world points. */
export function route(from, to) {
  const P = network(), A = snap(from.x - D.cx, from.z - D.cz), B = snap(to.x - D.cx, to.z - D.cz), w = (p) => ({ x: D.cx + p.u, z: D.cz + p.v }), len = (p, q) => Math.hypot(p.u - q.u, p.v - q.v); if (A.a === B.a && A.b === B.b) return [w(A), w(B), { x: to.x, z: to.z }];
  const dist = P.map(() => 1e9), prev = P.map(() => -1), open = new Set(P.keys()); dist[A.a] = len(A, P[A.a]); dist[A.b] = Math.min(dist[A.b], len(A, P[A.b])); while (open.size) { let i = -1; for (const k of open) if (i < 0 || dist[k] < dist[i]) i = k; open.delete(i); if (dist[i] > 1e8) break; for (const [j, l] of P[i].to) if (dist[i] + l < dist[j]) { dist[j] = dist[i] + l; prev[j] = i; } }
  let e = dist[B.a] + len(B, P[B.a]) < dist[B.b] + len(B, P[B.b]) ? B.a : B.b; const out = [{ x: to.x, z: to.z }, w(B)]; while (e >= 0) { out.push(w(P[e])); e = prev[e]; } out.push(w(A)); return out.reverse();
}
