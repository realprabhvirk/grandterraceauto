// Proper little films: a list of shots, each with its own camera move, black bars, subtitles and fades. Space or Enter skips.
import { UI } from '../ui/uiStyle.js';
export function createCinema({ camera, input, stage, world }) {
  const st = { on: false, i: -1, t: 0, k: 0, list: [], done: null, shown: 0 }, mk = (css) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;left:0;right:0;background:#000;z-index:13;pointer-events:none;transition:height .5s;${css}`; document.body.appendChild(e); return e; }, top = mk('top:0;height:0'), bot = mk('bottom:0;height:0'), black = mk('top:0;bottom:0;opacity:0;transition:opacity .45s;z-index:16'), tip = document.createElement('div'); tip.style.cssText = `position:fixed;right:24px;bottom:18px;z-index:17;font:600 13px ${UI.body};color:${UI.paper};display:none`; tip.innerHTML = '<span class="gta-key">Space</span>Skip'; document.body.appendChild(tip); let skipHeld = true, near = 0.25;
  function shot(i) { st.shots?.leave?.(); st.i = i; st.t = 0; const s = st.list[i]; st.shots = s; s.enter?.(); st.shown++; setTimeout(() => { black.style.opacity = '0'; }, 160); }
  function end() { const d = st.done; st.shots?.leave?.(); st.shots = null; st.on = false; top.style.height = bot.style.height = '0'; tip.style.display = 'none'; document.body.classList.remove('gta-photo', 'gta-quiet'); camera.near = near; camera.updateProjectionMatrix(); stage.hush(); d?.(); input.setLocked(false); setTimeout(() => { black.style.opacity = '0'; }, 260); }
  return {
    st, get active() { return st.on; },
    /** list = [{ dur, enter(), leave(), cam(k, t, camera), fov, say: [[at, who, text, sec]] }] */
    play(list, done) { st.on = true; stage.clear(); st.list = list; st.done = done; st.i = -1; skipHeld = true; near = camera.near; input.setLocked(true); document.body.classList.add('gta-photo', 'gta-quiet'); top.style.height = bot.style.height = '11vh'; tip.style.display = 'block'; black.style.opacity = '1'; st.wait = 0.5; },
    skip() { if (st.on) { black.style.opacity = '1'; stage.hush(); st.fin = 0.45; } },
    /** After every other camera, real time. */
    update(dt) {
      if (!st.on) return; const down = input.rawDown('Space') || input.rawDown('Enter'); if (down && !skipHeld && !st.fin) this.skip(); skipHeld = down; if (st.fin) { st.fin -= dt; if (st.fin <= 0) { st.fin = 0; end(); return; } } if (st.wait > 0) { st.wait -= dt; if (st.wait <= 0) shot(0); else return; }
      const s = st.list[st.i]; if (!s) return; const t0 = st.t; st.t += dt; for (const [at, who, text, sec] of s.say || []) if (t0 <= at && st.t > at) stage.say(who, text, sec); const k = Math.min(1, st.t / s.dur), e = k * k * (3 - 2 * k); s.cam(e, st.t, camera); const f = s.fov || 45; if (Math.abs(camera.fov - f) > 0.01 || camera.near !== 0.08) { camera.fov = f; camera.near = 0.08; camera.updateProjectionMatrix(); } if (st.t > s.dur - 0.4) black.style.opacity = '1'; if (st.t >= s.dur && !st.fin) { if (st.i + 1 < st.list.length) shot(st.i + 1); else end(); } void world;
    },
  };
}
