// FLEX, the app Harmz posts on: every post is judged once, then likes and comments arrive over the next minute. In Dubai the posts fill
// the Larp Meter.
import { BOTS, SAY, KINDS, rate } from './subjects.js';
import { makeRng } from '../utils/rng.js';
export const FLEX = { goal: 80, cap: 13, start: 214, keep: 26, spread: 55 };
export function createFlex({ save, notify, clock, dubai }) {
  const d = save.get('flex', { posts: [], followers: FLEX.start, larp: 0, seen: {}, n: 0 }), rng = makeRng(9100 + d.n), hooks = { onPost: null, onLarp: null };
  const pool = (p) => [...(p.old ? SAY.old : []), ...(p.kind ? SAY[p.kind] || [] : SAY.blur), ...(p.selfie ? SAY.me : []), ...(p.video ? SAY.video : []), ...SAY.any];
  const api = {
    d, hooks, get larp() { return Math.min(100, d.larp); }, seen: (k) => d.seen[k] || 0,
    caption(s) { const K = KINDS[s.kind]; return K ? rng.pick(K.by) : 'No context.'; },
    /** Put a shot online. Returns the post. */
    post(s, caption) {
      const h = clock.hour, golden = h > 16.8 && h < 19.2 || h > 5.5 && h < 7.5, seen = api.seen(s.key || 'none'), subj = s.kind && s.kind !== 'me' ? { kind: s.kind, share: s.share, centre: s.centre, using: s.using } : null, pts = rate(subj, { selfie: s.selfie, video: s.video, moving: s.moving, golden, seen }), old = seen > 1;
      const p = { id: ++d.n, img: s.img, frames: s.frames || null, video: s.video, selfie: s.selfie, kind: s.kind, label: s.label, text: caption, day: clock.day, time: clock.text(), pts: +pts.toFixed(1), old, likes: 0, goal: Math.round((40 + d.followers * 0.5) * (0.25 + pts * 0.22) * (0.8 + rng.next() * 0.5)), comments: [], left: 2 + Math.min(6, Math.floor(pts / 2.6)), t: 0, larp: 0 };
      if (s.key) d.seen[s.key] = seen + 1; if (dubai()) { p.larp = Math.round(Math.min(FLEX.cap, pts) * 10) / 10; d.larp = Math.min(100, d.larp + p.larp); hooks.onLarp?.(d.larp, p.larp); } d.posts.unshift(p); for (const q of d.posts.slice(3)) q.frames = null; d.posts.length = Math.min(d.posts.length, FLEX.keep); hooks.onPost?.(p); save.touch(); return p;
    },
    update(dt) {
      for (const p of d.posts) {
        if (p.likes >= p.goal && !p.left) continue; const was = p.likes; p.t += dt; p.likes = Math.round(p.goal * (1 - Math.exp(-p.t / FLEX.spread * 3))); if (p.t > FLEX.spread * 1.6) p.likes = p.goal; if (p.left > 0 && p.t > (p.next ?? 2.5)) { p.next = p.t + 3 + rng.next() * 7; p.left--; const used = new Set(p.comments.map((c) => c.text)), opts = pool(p).filter((c) => !used.has(c)), first = p.kind && SAY[p.kind] && p.comments.length < 2 ? SAY[p.kind].filter((c) => !used.has(c)) : null, c = { who: rng.pick(BOTS), text: rng.pick(first?.length ? first : opts) }; p.comments.push(c); notify?.(`${c.who}: ${c.text}`); }
        d.followers += Math.max(0, p.likes - was) * 0.08; save.touch();
      }
    },
  };
  return api;
}
