// The time of day: 24 hours pass in 20 minutes. It runs once the story has started; N skips to the evening or the next morning.
import { STORY } from './storyConfig.js';
export function createDayClock({ lighting, save }) {
  const C = STORY.day, st = save.get('clock', { h: C.start, day: 1 }), day = [], report = []; let running = false, skip = null;
  const clock = {
    get hour() { return st.h; }, get day() { return st.day; }, get running() { return running; }, get skipping() { return skip !== null; },
    text: () => `${String(Math.floor(st.h)).padStart(2, '0')}:${String(Math.floor((st.h % 1) * 60)).padStart(2, '0')}`,
    onDay(f) { day.push(f); }, onReport(f) { report.push(f); },
    start() { running = true; lighting.setHour(st.h); }, stop() { running = false; },
    set(h, d = st.day) { st.h = h; st.day = d; if (running) lighting.setHour(h); },
    /** Run quickly to an hour (sleep, N). */
    skipTo(h) { skip = { left: (h - st.h + 24) % 24 }; },
    update(dt) {
      if (!running || dt <= 0) return; let dh = dt * 24 / (C.minutes * 60); if (skip) { const q = Math.min(skip.left, dt * 7); dh += q; skip.left -= q; if (skip.left <= 1e-3) skip = null; }
      const h0 = st.h; st.h += dh; if (h0 < C.report && st.h >= C.report) report.forEach((f) => f(st.day)); if (st.h >= 24) { st.h -= 24; st.day++; day.forEach((f) => f(st.day)); save.touch(); }
      if (lighting.hour === null) { running = false; return; } lighting.setHour(st.h);
    },
  };
  lighting.onToggle = () => { if (!running) return false; clock.skipTo(st.h > 6 && st.h < 18.5 ? 20.5 : 8); return true; };
  return clock;
}
