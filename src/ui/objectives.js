// What to do, on the screen itself: a marker over the goal with one word (FOLLOW, DEFEND, ESCAPE ...) and the distance; an arrow at the edge
// when it is behind you; red marks on the last few enemies; and the word when a checkpoint is reached or can be gone back to.
import * as THREE from 'three';
import { UI, injectStyles, esc } from './uiStyle.js';

const WORD = { Go: 'Go', Meet: 'Meet', Follow: 'Follow', Do: 'Follow', Take: 'Take', Pick: 'Pick up', Bring: 'Bring', Deliver: 'Deliver', Open: 'Open', Get: 'Get', Drive: 'Drive', Help: 'Help up', Order: 'Order', Lose: 'Escape', Point: 'Rob', Put: 'Plant', Fill: 'Fill', Ask: 'Ask', Catch: 'Catch', Collect: 'Collect' };
export function createObjectives({ camera, controls, missions, fighters, world, input, audio }) {
  injectStyles(); const root = document.createElement('div'); root.className = 'gta-hud'; root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9;overflow:hidden'; document.body.appendChild(root); const v = new THREE.Vector3(), st = { hint: 0, shown: 0, foes: 0, note: 0, retry: false };
  const make = (col, size) => { const e = document.createElement('div'); e.style.cssText = 'position:absolute;left:0;top:0;will-change:transform;display:none'; e.innerHTML = `<div style="position:absolute;transform:translate(-50%,-50%);text-align:center;white-space:nowrap"><svg data-d width="${size}" height="${size}" viewBox="0 0 24 24" style="display:block;margin:0 auto;filter:drop-shadow(0 1px 2px rgba(0,0,0,.8))"><path d="M12 1.500l10.500 10.500L12 22.500 1.500 12z" fill="${col}" stroke="#0b0c0e" stroke-width="2"/><path d="M12 7l5 5-5 5-5-5z" fill="#0b0c0e" opacity=".55"/></svg><div data-t style="font:700 17px/1.05 ${UI.body};letter-spacing:.02em;color:${col};text-shadow:0 1px 3px #000,0 0 6px rgba(0,0,0,.6);margin-top:3px"></div><div data-m style="font:600 13px/1.2 ${UI.body};color:#f3ecdc;text-shadow:0 1px 3px #000"></div></div><svg data-a width="30" height="30" viewBox="0 0 24 24" style="position:absolute;left:-15px;top:-15px;display:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.8))"><path d="M23 12L10 4v5H1v6h9v5z" fill="${col}" stroke="#0b0c0e" stroke-width="1.500"/></svg>`; root.appendChild(e); return { e, d: e.querySelector('[data-d]'), t: e.querySelector('[data-t]'), m: e.querySelector('[data-m]'), a: e.querySelector('[data-a]') }; };
  const goal = make('#ffcf4a', 26), foes = Array.from({ length: 4 }, () => make('#ff4a3a', 17)), note = document.createElement('div'); note.className = 'gta-d gta-msg'; note.style.cssText = `position:fixed;left:50%;top:15vh;transform:translateX(-50%);z-index:12;pointer-events:none;font-size:34px;color:${UI.gold};opacity:0;transition:opacity .35s;text-align:center;text-shadow:0 2px 6px rgba(0,0,0,.7)`; document.body.appendChild(note);
  /** Put a marker where p is on the screen, or an arrow at the edge. */
  function mark(M, p, word, far) {
    const W = innerWidth, H = innerHeight; v.set(p.x, p.y, p.z).project(camera); const behind = v.z > 1; let x = (behind ? -v.x : v.x) * W / 2, y = (behind ? v.y : -v.y) * H / 2; const ex = W / 2 - 74, ey = H / 2 - 92, out = behind || Math.abs(x) > ex || Math.abs(y) > ey; let ang = 0;
    if (out) { if (behind && Math.abs(y) < 20) y = ey; const k = Math.min(ex / Math.max(1, Math.abs(x)), ey / Math.max(1, Math.abs(y))); ang = Math.atan2(y, x); x *= k; y *= k; }
    M.e.style.display = 'block'; M.e.style.transform = `translate(${(W / 2 + x).toFixed(0)}px,${(H / 2 + y).toFixed(0)}px)`; if (M.word !== word) { M.word = word; M.t.textContent = word; } const m = far == null ? '' : `${far} m`; if (M.far !== m) { M.far = m; M.m.textContent = m; }
    M.a.style.display = out ? 'block' : 'none'; M.d.style.visibility = out ? 'hidden' : 'visible'; if (out) M.a.style.transform = `translate(${(Math.cos(ang) * 40).toFixed(0)}px,${(Math.sin(ang) * 34).toFixed(0)}px) rotate(${ang.toFixed(3)}rad)`;
  }
  const say = (html, sec) => { note.innerHTML = html; note.style.opacity = '1'; st.note = sec; };
  missions.hooks.onCheck = () => { say('Checkpoint', 2.4); audio.ding?.(1320); };
  return {
    st, goal, foes, note,
    update(dt) {
      const film = document.body.classList.contains('gta-photo'), run = missions.st.run, r = missions.st.retry;
      if (r && !run && !film && !world.cutscene?.active) { r.t -= dt; st.retry = true; if (r.t <= 0) { missions.st.retry = null; } else { say(`<span style="font-size:27px">${esc(r.m.name)}</span><br><span class="gta-key" style="font-size:16px">Enter</span><span style="font-size:27px"> Back to the checkpoint</span>`, 0.2); if (input.pressed('Enter') && controls.mode !== 'enter') { note.style.opacity = '0'; missions.resume(); } } } else st.retry = false;
      if (st.note > 0 && (st.note -= dt) <= 0) note.style.opacity = '0';
      if (st.hint > 0 && !film) st.hint -= dt; const off = !film && !run && missions.offered; // somebody waits with a job: their name over the place, for two minutes or when it is near
      if (off) { const me = controls.focus(), l = Math.hypot(off.x - me.x, off.z - me.z); if ((st.hint > 0 || l < 220) && l > 2) { mark(goal, { x: off.x, y: off.y + (l > 60 ? 4 : 2.3), z: off.z }, off.who, Math.round(l)); st.shown = 1; st.word = off.who; } else { goal.e.style.display = 'none'; st.shown = 0; } for (const f of foes) f.e.style.display = 'none'; st.foes = 0; return; }
      if (film || !run) { goal.e.style.display = 'none'; for (const f of foes) f.e.style.display = 'none'; st.shown = st.foes = 0; return; }
      const me = controls.focus(), s = run.m.steps[run.i], p = missions.goal, text = typeof s.text === 'function' ? s.text(run) : s.text || '';
      const F = fighters ? fighters.foes().filter((f) => f.awake && !f.away) : [], few = F.length && F.length <= 4 ? F : []; st.foes = few.length; foes.forEach((M, i) => { const f = few[i]; if (!f) { M.e.style.display = 'none'; return; } mark(M, { x: f.pos.x, y: f.pos.y + 2.15, z: f.pos.z }, '', Math.round(Math.hypot(f.pos.x - me.x, f.pos.z - me.z))); });
      const word = s.verb || WORD[(text.match(/^[*]?([A-Za-z]+)/) || [])[1]] || 'Go';
      if (!p || s.quietMark) { goal.e.style.display = 'none'; st.shown = 0; return; } const l = Math.hypot(p.x - me.x, p.z - me.z); if (l < 2.2) { goal.e.style.display = 'none'; st.shown = 0; return; } mark(goal, { x: p.x, y: p.y + (l > 60 ? 4 : 2.3), z: p.z }, word, Math.round(l)); st.shown = 1; st.word = word;
    },
  };
}
