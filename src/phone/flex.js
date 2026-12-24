// FLEX, the app Harmz posts on: every post is judged once, then likes and comments arrive over the next minute. In Dubai the posts fill
// the Larp Meter comment by comment: people who believe it push it up, people who do not pull it down.
import { BOTS, SAY, DOUBT, KINDS, rate } from './subjects.js';
import { makeRng } from '../utils/rng.js';
export const FLEX = { goal: 80, cap: 13, start: 214, keep: 26, spread: 55,
  /** Larp per post on average = points x worth. doubt = chance of a bad comment for a poor and for a great post. loss = what one costs. */
  worth: 0.8, doubt: [0.58, 0.28], loss: [0.8, 2.8], most: 5.5, gap: [1.5, 4] };
export function createFlex({ save, notify, clock, dubai }) {
  const d = save.get('flex', { posts: [], followers: FLEX.start, larp: 0, seen: {}, n: 0 }), rng = makeRng(9100 + d.n), hooks = { onPost: null, onLarp: null };
  const pool = (p) => [...(p.kind ? SAY[p.kind] || [] : []), ...(p.selfie ? SAY.me : []), ...(p.video ? SAY.video : []), ...SAY.any];
  const sour = (p) => (p.old ? DOUBT.old : !p.kind ? DOUBT.blur : [...(DOUBT[p.kind] || []), ...(DOUBT[p.kind] || []), ...(p.selfie ? DOUBT.me : []), ...(p.video ? DOUBT.video : []), ...DOUBT.any]);
  /** The next comment under a post, and what it does to the meter: { who, text, d }. */
  function comment(p) {
    const good = Math.min(1, p.pts / 12), bad = p.old ? 0.85 : !p.kind ? 0.9 : FLEX.doubt[0] + (FLEX.doubt[1] - FLEX.doubt[0]) * good, used = new Set(d.posts.slice(0, 4).flatMap((q) => q.comments.map((c) => c.text))), no = rng.next() < bad, list = no ? sour(p) : p.kind && SAY[p.kind] && p.comments.length < 2 ? SAY[p.kind] : pool(p), fresh = list.filter((c) => !used.has(c)), text = rng.pick(fresh.length ? fresh : list), mean = (FLEX.loss[0] + FLEX.loss[1]) / 2;
    const c = { who: rng.pick(BOTS), text, d: 0 }; if (p.larpable) { const each = (Math.min(FLEX.cap, p.pts) * FLEX.worth / p.n + bad * mean) / Math.max(0.1, 1 - bad); c.d = no ? -(FLEX.loss[0] + rng.next() * (FLEX.loss[1] - FLEX.loss[0])) : Math.min(FLEX.most, each * (0.7 + rng.next() * 0.6)); const was = d.larp; d.larp = Math.max(0, Math.min(100, d.larp + c.d)); c.d = Math.round((d.larp - was) * 10) / 10; p.larp = Math.round((p.larp + c.d) * 10) / 10; }
    p.comments.push(c); if (p.larpable) hooks.onLarp?.(d.larp, c.d, c); else notify?.(`${c.who}: ${c.text}`); return c;
  }
  const api = {
    d, hooks, get larp() { return Math.min(100, d.larp); }, seen: (k) => d.seen[k] || 0,
    caption(s) { const K = KINDS[s.kind]; return K ? rng.pick(K.by) : 'No context.'; },
    comment,
    /** Put a shot online. Returns the post. */
    post(s, caption) {
      const h = clock.hour, golden = h > 16.8 && h < 19.2 || h > 5.5 && h < 7.5, seen = api.seen(s.key || 'none'), subj = s.kind && s.kind !== 'me' ? { kind: s.kind, share: s.share, centre: s.centre, using: s.using } : null, pts = rate(subj, { selfie: s.selfie, video: s.video, moving: s.moving, golden, seen }), old = seen > 1;
      const p = { id: ++d.n, img: s.img, frames: s.frames || null, video: s.video, selfie: s.selfie, kind: s.kind, label: s.label, text: caption, day: clock.day, time: clock.text(), pts: +pts.toFixed(1), old, likes: 0, goal: Math.round((40 + d.followers * 0.5) * (0.25 + pts * 0.22) * (0.8 + rng.next() * 0.5)), comments: [], left: 2 + Math.min(6, Math.floor(pts / 2.6)), t: 0, larp: 0 };
      if (s.key) d.seen[s.key] = seen + 1; p.n = p.left; p.larpable = !!dubai(); if (p.larpable) p.n = p.left = Math.max(4, p.left); d.posts.unshift(p); for (const q of d.posts.slice(3)) q.frames = null; d.posts.length = Math.min(d.posts.length, FLEX.keep); hooks.onPost?.(p); save.touch(); return p;
    },
    update(dt) {
      for (const p of d.posts) {
        if (p.likes >= p.goal && !p.left) continue; const was = p.likes; p.t += dt; p.likes = Math.round(p.goal * (1 - Math.exp(-p.t / FLEX.spread * 3))); if (p.t > FLEX.spread * 1.6) p.likes = p.goal; if (p.left > 0 && p.t > (p.next ?? 1.4)) { p.next = p.t + FLEX.gap[0] + rng.next() * (FLEX.gap[1] - FLEX.gap[0]); p.left--; comment(p); }
        d.followers += Math.max(0, p.likes - was) * 0.08; save.touch();
      }
    },
  };
  return api;
}
