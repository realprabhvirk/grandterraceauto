// The way through the streets for the GPS: the shortest drive over the traffic lanes, with a price on every turn so that it stays on
// one street instead of cutting through side streets that save a few metres. Both ends may use either side of the road (you can turn
// the car round yourself), except on the motorway, where a barrier is in the way.
export const ROUTE = { side: 8, access: 2, turn: 30 }; // m past the nearest lane that still counts as this road; price per m to get to it; m a turn is worth

/** Every stretch of lane that passes this place: [{ L, i, d }]. `exact` = only the nearest one. */
function passing(lanes, x, z, exact) {
  let best = null, bd = Infinity;
  for (const L of lanes) for (let i = 0; i < L.pts.length; i++) { const d = Math.hypot(L.pts[i].x - x, L.pts[i].z - z); if (d < bd) { bd = d; best = { L, i, d }; } }
  if (!best || exact) return best ? [best] : [];
  const out = [], reach = bd + ROUTE.side;
  for (const L of lanes) {
    if (L.road?.highway && L !== best.L) continue;
    // One place per pass: a cul-de-sac is a single lane that goes by twice, in and out.
    let at = null;
    for (let i = 0; i <= L.pts.length; i++) {
      const p = L.pts[i], d = p ? Math.hypot(p.x - x, p.z - z) : Infinity;
      if (d < reach) { if (!at || d < at.d) at = { L, i, d }; } else if (at) { out.push(at); at = null; }
    }
  }
  return out;
}

/** First point of the lane at or after s metres. */
const indexAt = (L, s) => { const i = s > 0 ? L.pts.findIndex((p) => p.s >= s - 0.01) : 0; return i < 0 ? L.pts.length - 1 : i; };

/** Smallest first. */
function heap() {
  const a = [];
  return {
    get size() { return a.length; },
    push(n) { let i = a.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (a[p].cost <= n.cost) break; a[i] = a[p]; i = p; } a[i] = n; },
    pop() {
      const top = a[0], n = a.pop(); if (!a.length) return top;
      let i = 0; for (;;) { let c = i * 2 + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1].cost < a[c].cost) c++; if (a[c].cost >= n.cost) break; a[i] = a[c]; i = c; } a[i] = n; return top;
    },
  };
}

/** Points [{ x, z }] from one place to the other, ending on the destination itself; empty if there is no road between them. */
export function findRoute(lanes, from, to, { exact = false } = {}) {
  const goals = new Map(), open = heap(), done = new Set();
  for (const g of passing(lanes, to.x, to.z, exact)) { if (!goals.has(g.L.id)) goals.set(g.L.id, []); goals.get(g.L.id).push(g); }
  for (const s of passing(lanes, from.x, from.z, exact)) open.push({ cost: s.d * ROUTE.access, L: s.L, i: s.i, prev: null, at: 0, end: false });
  while (open.size) {
    const n = open.pop();
    if (n.end) {
      const legs = []; for (let k = n; k; k = k.prev) legs.unshift(k); // each knows where the one before was left (at)
      const out = []; for (let k = 0; k + 1 < legs.length; k++) for (let i = legs[k].i; i <= legs[k + 1].at; i++) out.push({ x: legs[k].L.pts[i].x, z: legs[k].L.pts[i].z });
      out.push({ x: to.x, z: to.z }); return out;
    }
    const key = n.L.id * 8192 + n.i; if (done.has(key)) continue; done.add(key);
    const { L, i } = n, P = L.pts, cost = n.cost, step = (at, more, next) => open.push({ cost: cost + P[at].s - P[i].s + more, prev: n, at, ...next });
    for (const g of goals.get(L.id) || []) if (g.i >= i) step(g.i, g.d * ROUTE.access, { L, i: g.i, end: true });
    const go = (at, e) => { const N = lanes[e.lane]; step(at, N.slow ? ROUTE.turn : 0, { L: N, i: indexAt(N, e.s), end: false }); };
    for (const e of L.exits) go(P.length - 1, e);
    for (const b of L.branches) { const at = indexAt(L, b.atS); if (at >= i) go(at, { lane: b.lane, s: 0 }); }
  }
  return [];
}
