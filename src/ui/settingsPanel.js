// The pause menu (Esc): map, missions, controls, settings, stats and leaving. The game stands still behind it. M also mutes anywhere.
import { injectStyles, menuOpen, UI, esc } from './uiStyle.js';
import { VIDEO } from '../render/videoConfig.js';
import { CONTROLS, keyRows } from './controlsPanel.js';

export function createSettingsPanel(audio, pipeline, input = null) {
  injectStyles(); const el = document.createElement('div'); el.className = 'gp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Pause menu');
  const TABS = [['map', 'Map'], ['missions', 'Missions'], ['controls', 'Controls'], ['settings', 'Settings'], ['stats', 'Stats'], ['game', 'Game']], hooks = { who: 'Harmz', status: null, missions: null, stats: null, map: null, game: [], onOpen: null };
  const row = (label, note, ctl) => `<label class="gp-row"><span>${label}${note ? `<br><small style="color:${UI.dim}">${note}</small>` : ''}</span><span>${ctl}</span></label>`;
  el.innerHTML = `<div class="gp-in"><div class="gp-top"><div class="gta-d gp-title">Grand Terrace Auto</div><div class="gta-d" data-p="who" style="text-align:right;font-size:20px;line-height:1.15"></div></div><div class="gp-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}">${l}</button>`).join('')}</div>
    ${TABS.map(([k]) => `<div class="gp-body" data-body="${k}" hidden></div>`).join('')}<div class="gta-out" style="display:flex;gap:18px;padding-top:10px;font-size:13px"><span><span class="gta-key">Q</span><span class="gta-key">E</span>Tabs</span><span><span class="gta-key">Esc</span>Back to the game</span></div></div>`; document.body.appendChild(el);
  const $ = (q) => el.querySelector(q), body = (k) => $(`[data-body="${k}"]`);
  body('settings').innerHTML = `<div class="gta-d" style="font-size:24px;margin-bottom:4px">Sound</div>${row('Volume', '', '<input data-k="vol" class="gta-in" type="range" min="0" max="100" value="80" aria-label="Volume">')}${row('Mute everything', 'M does this at any time', '<input data-k="mute" class="gta-in" type="checkbox" style="width:20px;height:20px">')}
    <div class="gta-d" style="font-size:24px;margin:20px 0 4px">Picture</div>${row('Quality', '', `<select data-k="video" class="gta-in">${Object.entries(VIDEO.levels).map(([k, l]) => `<option value="${k}">${l.label}</option>`).join('')}</select>`)}${row('Keep it smooth', 'Lowers the resolution when the game slows down', '<input data-k="auto" class="gta-in" type="checkbox" checked style="width:20px;height:20px">')}`;
  body('controls').innerHTML = `<div style="columns:2 330px;column-gap:34px;font-size:14px">${['walk', 'drive', 'pilot', 'any'].map((k) => `<div style="break-inside:avoid;margin-bottom:22px"><div class="gta-d" style="font-size:24px;margin-bottom:6px;padding-left:140px">${CONTROLS[k][0]}</div>${keyRows(CONTROLS[k][1])}</div>`).join('')}</div>`;
  const vol = $('[data-k="vol"]'), mute = $('[data-k="mute"]'), video = $('[data-k="video"]'), auto = $('[data-k="auto"]');
  try { const saved = JSON.parse(localStorage.getItem('gta-settings') || 'null'); if (saved) { vol.value = Math.round(saved.volume * 100); mute.checked = !!saved.muted; } } catch { /* storage unavailable: defaults */ }
  const save = () => { try { localStorage.setItem('gta-settings', JSON.stringify({ volume: vol.value / 100, muted: mute.checked })); } catch { /* ignore */ } }, apply = () => { audio.setVolume(vol.value / 100); audio.setMuted(mute.checked); save(); };
  apply(); vol.addEventListener('input', apply); mute.addEventListener('change', apply); video.value = VIDEO.defaultLevel;
  try { const saved = JSON.parse(localStorage.getItem('gta-video') || 'null'); if (saved && VIDEO.levels[saved.level]) { video.value = saved.level; auto.checked = saved.auto !== false; } } catch { /* storage unavailable: defaults */ }
  const applyVideo = () => { pipeline?.setQuality(video.value); pipeline?.setAuto(auto.checked); try { localStorage.setItem('gta-video', JSON.stringify({ level: video.value, auto: auto.checked })); } catch { /* ignore */ } };
  applyVideo(); video.addEventListener('change', applyVideo); auto.addEventListener('change', applyVideo);
  let open = false, tab = 'missions', last = 0;
  function show(k) {
    if (k === 'map' && hooks.map) { setOpen(false); hooks.map(); return; } tab = k; for (const [t] of TABS) { body(t).hidden = t !== k; $(`[data-tab="${t}"]`).setAttribute('aria-selected', t === k); }
    if (k === 'missions') { const M = hooks.missions?.() || []; body(k).innerHTML = M.length ? M.map((m) => `<div style="display:grid;grid-template-columns:1fr auto;gap:4px 20px;padding:12px 0;border-bottom:1px solid ${UI.line}"><div class="gta-d" style="font-size:24px;line-height:1">${esc(m.name)}</div><div class="gta-d" style="font-size:18px;color:${m.done ? UI.money : m.active ? UI.hot : UI.dim}">${esc(m.state)}</div><div style="color:${UI.dim};max-width:62ch">${esc(m.text)}</div>${m.action ? `<button type="button" class="gp-big" style="font-size:17px;padding:9px 14px" data-mission="${m.id}">${esc(m.action)}</button>` : ''}</div>`).join('') : 'Nothing on right now. Check the phone (P).'; body(k).querySelectorAll('[data-mission]').forEach((b) => b.addEventListener('click', () => { const m = M.find((q) => q.id === b.dataset.mission); setOpen(false); m.run(); })); }
    if (k === 'stats') body(k).innerHTML = `<div style="columns:2 300px;column-gap:40px">${(hooks.stats?.() || []).map(([a, b]) => `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid ${UI.line};break-inside:avoid"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}</div>`;
    if (k === 'game') { body(k).innerHTML = `<div style="display:grid;gap:4px;max-width:420px"><button type="button" class="gp-big" data-g="-1">Resume</button>${hooks.game.map((q, i) => `<button type="button" class="gp-big" data-g="${i}">${esc(q.label)}</button>`).join('')}</div>`; body(k).querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => { const q = hooks.game[+b.dataset.g]; if (q?.confirm && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = q.confirm; return; } setOpen(false); q?.run(); })); }
  }
  el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
  function setOpen(o) {
    if (o === open) return; open = o; el.style.display = o ? 'block' : 'none'; menuOpen('pause', o); if (o) { const s = hooks.status?.(); $('[data-p="who"]').innerHTML = s ? `${esc(hooks.who)}<br><span style="color:${UI.money}">${esc(s.cash)}</span>&ensp;${esc(s.time)}` : ''; input?.setLocked(true); last = performance.now(); show(tab === 'map' ? 'missions' : tab); if (document.pointerLockElement) document.exitPointerLock(); hooks.onOpen?.(); } else setTimeout(() => { if (!open) input?.setLocked(false); }, 0);
  }
  window.addEventListener('keydown', (e) => { if (!open) return; const i = TABS.findIndex((t) => t[0] === tab), go = (d) => { let k = (i + d + TABS.length) % TABS.length; if (TABS[k][0] === 'map') k = (k + d + TABS.length) % TABS.length; show(TABS[k][0]); }; if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); if (performance.now() - last > 150) setOpen(false); } else if (e.code === 'KeyQ') { e.stopPropagation(); go(-1); } else if (e.code === 'KeyE') { e.stopPropagation(); go(1); } else if (!['Tab', 'Enter', 'Space'].includes(e.code)) e.stopPropagation(); }, true);
  const api = {
    hooks, el, get open() { return open; }, get tab() { return tab; }, show, toggle() { setOpen(!open); }, openAt(k) { tab = k; setOpen(true); show(k); }, close() { setOpen(false); },
    /** Browser-style: losing the mouse (Esc) while playing pauses. Switched on once the story runs. */
    autoPause: false,
    /** Called when M toggles mute elsewhere, to keep the checkbox in sync. */
    syncMute() { mute.checked = audio.muted; save(); },
  };
  document.addEventListener('pointerlockchange', () => { if (api.autoPause && !document.pointerLockElement && !open && !input?.locked && document.hasFocus()) setOpen(true); });
  return api;
}
