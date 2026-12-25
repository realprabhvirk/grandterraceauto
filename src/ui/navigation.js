// Waypoint + route: the shortest drive over the traffic lanes (routeFinder.js), then a straight bit to the pin. Shown ONLY on the maps
// (Phase 6: no world beacon, no on-screen chip). Progress along the route is tracked: the part
// behind you fades out over FADE m and is then dropped. Re-routes every ~2 s if you're >30 m off
// it, clears within 15 m. The waypoint persists in localStorage.
import * as THREE from 'three';
import { injectStyles, UI } from './uiStyle.js';
import { findRoute } from './routeFinder.js';

const KEY = 'gta-waypoint';
export const NAV = { reroute: 30, check: 2, arrive: 15, fade: 60 };

export function createNavigation({ scene, camera, traffic, terrain }) {
  injectStyles();
  const lanes = traffic.graph.lanes;
  const st = { wp: null, route: [], checkT: 0, reroutes: 0, arrived: 0 };

  function offRoute(p) {
    let bd = Infinity;
    for (let i = 0; i + 1 < st.route.length; i++) {
      const a = st.route[i], b = st.route[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
      bd = Math.min(bd, Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z));
    }
    return bd;
  }
  const save = () => { try { if (st.wp) localStorage.setItem(KEY, JSON.stringify(st.wp)); else localStorage.removeItem(KEY); } catch { /* ignore */ } };

  /** Cumulative distance along the route + progress (metres along it nearest to p). */
  function measure() { st.cum = [0]; for (let i = 1; i < st.route.length; i++) st.cum.push(st.cum[i - 1] + Math.hypot(st.route[i].x - st.route[i - 1].x, st.route[i].z - st.route[i - 1].z)); st.progress = 0; }
  function project(p) {
    let best = Infinity, sAt = 0;
    for (let i = 0; i + 1 < st.route.length; i++) {
      const A = st.route[i], B = st.route[i + 1], dx = B.x - A.x, dz = B.z - A.z, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.z - A.z) * dz) / l2));
      const dd = Math.hypot(A.x + dx * t - p.x, A.z + dz * t - p.z);
      if (dd < best) { best = dd; sAt = st.cum[i] + t * Math.sqrt(l2); }
    }
    return { dist: best, s: sAt };
  }
  const api = {
    st,
    get waypoint() { return st.wp; },
    get route() { return st.route; },
    /** Metres along the route already driven (the maps fade the part behind this). */
    get progress() { return st.progress || 0; },
    /** Cumulative distance per route point. */
    get cum() { return st.cum || []; },
    /** Straight-line metres to the pin. */
    get distance() { return st.dist ?? null; },
    FADE: NAV.fade,
    /** Another country's way finder: (from, to) -> points. */
    abroad: null,
    /** From lane to lane, always with the traffic (the street races are laid out with this). */
    astar: (from, to) => findRoute(lanes, from, to, { exact: true }),
    set(x, z, label = null, from = null) {
      st.wp = { x, z, label };
      st.route = !from ? [] : x < 4000 ? findRoute(lanes, from, st.wp) : api.abroad?.(from, st.wp) ?? [];
      measure();
      st.checkT = from ? NAV.check : 0;
      save();
    },
    clear() { st.wp = null; st.route = []; st.cum = []; st.progress = 0; st.dist = null; save(); },
    /** Per frame: p = player position. */
    update(dt, p) {
      if (!st.wp) return;
      const d = Math.hypot(st.wp.x - p.x, st.wp.z - p.z);
      st.dist = d;
      if (d < NAV.arrive) { st.arrived++; api.clear(); return; }
      st.checkT -= dt;
      if (st.checkT <= 0) {
        st.checkT = NAV.check;
        if ((st.wp.x < 4000 || api.abroad) && (st.wp.x < 4000) === (p.x < 4000) && (!st.route.length || offRoute(p) > NAV.reroute)) { st.route = st.wp.x < 4000 ? findRoute(lanes, p, st.wp) : api.abroad(p, st.wp); measure(); st.reroutes++; }
      }
      if (st.route.length > 1) {
        const pr = project(p);
        if (pr.dist < NAV.reroute) st.progress = Math.max(st.progress || 0, pr.s);
        // Drop everything more than FADE m behind (keep one point before the fade zone).
        let k = 0;
        while (k + 2 < st.route.length && st.cum[k + 1] < st.progress - NAV.fade) k++;
        if (k > 0) { st.route = st.route.slice(k); st.cum = st.cum.slice(k); st.trimmed = (st.trimmed || 0) + k; }
      }
    },
    /** Restore a saved waypoint (route is computed on the first update). */
    load() { try { const w = JSON.parse(localStorage.getItem(KEY) || 'null'); if (w && Number.isFinite(w.x)) api.set(w.x, w.z, w.label); } catch { /* ignore */ } },
  };
  return api;
}
