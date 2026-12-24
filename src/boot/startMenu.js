// The start menu's entries and what happens when the story begins.
import { CONTROLS, keyRows } from '../ui/controlsPanel.js';
export function startMenu({ boot, story, controls, wallet, renderer, ready }) {
  const S = controls.settings, input = controls.input, played = story.st.t.s; input.setLocked(true); document.body.classList.add('gta-menu', 'gta-quiet');
  S.hooks.game.push({ label: 'Back to 62 Grand Terrace', run() { if (story.inDubai()) { story.stage.banner('Not yet', 'Sunny has the only jet', { sec: 2.6, good: false }); return; } const h = window.__gta.world.spawns; void h; const s = window.__gta.homeSpawn; controls.respawnAt(s.position, s.yaw); } }, { label: 'Watch the opening', run() { if (!story.inDubai() && controls.mode === 'walk' && !story.missions.active) story.films?.intro(); } }, { label: 'Start menu', run() { story.save.flush(); location.reload(); } });
  function go() { boot.close(); document.body.classList.remove('gta-menu', 'gta-quiet'); input.setLocked(false); story.start(); controls.panel.again(); if (story.st.place !== 'dubai' && !played) { const hello = () => story.stage.banner('Grand Terrace', 'Day 1. Harmz is home.', { sec: 4 }); if (!story.films?.intro(hello)) hello(); } try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch { /* the first click does it */ } window.dispatchEvent(new Event('gta-started')); }
  function fresh() { for (const k of ['gta-story', 'gta-save', 'gta-weapons', 'gta-waypoint', 'gta-stunts', 'gta-tune']) localStorage.removeItem(k); story.save.reset(); sessionStorage.setItem('gta-go', '1'); location.reload(); }
  const list = (html) => () => `<div style="font-size:14px">${html}</div>`; let sure = false;
  const items = [
    played > 5 ? { label: 'Continue', note: `Day ${story.clock.day}, ${story.clock.text()}, $${wallet.cash.toLocaleString('en-AU')}`, run: go } : { label: 'Story mode', note: 'Day 1', run: go },
    ...(played > 5 ? [{ label: 'New story', note: 'Starts from day 1', run() { if (!sure) { sure = true; const b = boot.el.querySelectorAll('nav button')[1]; b.firstChild.textContent = 'Wipe the old one?'; return; } fresh(); } }] : []),
    { label: 'Online', note: 'Coming later', off: true }, { label: 'Settings', note: '', sub: () => '<div data-slot></div>', wire(el) { const body = S.el.querySelector('[data-body="settings"]'); body.hidden = false; body.style.cssText = 'background:none;padding:0;margin:0'; el.querySelector('[data-slot]').appendChild(body); S.borrowed = body; } },
    { label: 'Controls', note: '', sub: list(['walk', 'drive', 'pilot', 'any'].map((k) => `<div style="font:700 24px/1.4 Bahnschrift,sans-serif;text-transform:uppercase;padding-left:140px;margin-top:10px">${CONTROLS[k][0]}</div>${keyRows(CONTROLS[k][1])}`).join('')) },
  ];
  window.addEventListener('gta-started', () => { if (S.borrowed) { S.borrowed.style.cssText = ''; S.borrowed.hidden = true; S.el.querySelector('.gp-in').insertBefore(S.borrowed, S.el.querySelector('[data-body="stats"]')); S.borrowed = null; } }, { once: true });
  const wait = () => { if (!ready()) { setTimeout(wait, 80); return; } if (sessionStorage.getItem('gta-go')) { sessionStorage.removeItem('gta-go'); go(); return; } boot.menu(items, 'Arrow keys and Enter, or the mouse'); }; wait();
}
