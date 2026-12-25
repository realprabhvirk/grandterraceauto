// The vertical shop menu: banner, a line saying what is listed, rows, and a box about the selected row. Mouse, wheel, arrows or W/S,
// Enter or click to buy, Esc / Backspace / E to leave, number keys as shortcuts.
import { injectStyles, menuOpen, esc, UI } from './uiStyle.js';
let n = 0;
export function createListMenu({ input, audio, onPick, onSelect = null, onClose }) {
  injectStyles(); const id = 'list' + n++, el = document.createElement('div'); el.className = 'gta-panel gm'; el.style.display = 'none'; document.body.appendChild(el);
  let open = false, sel = 0, C = null, mx = -1, my = -1;
  /** C = { banner, title, rows: [{ key, attr, label, sub, right, off, icon, swatch, section }], desc(row), foot } */
  /** The box about the row is always as tall as the tallest one. If it changed with the row, the list would move under the mouse, another row would
   *  be under the pointer, the box would change again ... and the row at the bottom could not be clicked. */
  function level() { const D = el.querySelector('.gm-desc'); if (!C || !D) return; D.style.minHeight = ''; let h = 0; C.rows.forEach((r, i) => { D.innerHTML = C.desc(r, i); h = Math.max(h, D.offsetHeight); }); D.innerHTML = C.desc(C.rows[sel], sel); D.style.boxSizing = 'border-box'; D.style.minHeight = `${h}px`; }
  /** Hovering selects, but only when the mouse itself moved, not when the list moved under it. */
  const hover = (e) => { if (e.clientX === mx && e.clientY === my) return; mx = e.clientX; my = e.clientY; select(+e.currentTarget.dataset.n, false); };
  function render(cfg = C) {
    C = cfg; sel = Math.min(sel, C.rows.length - 1); const top = el.querySelector('.gm-list')?.scrollTop || 0;
    el.style.setProperty('--c', C.banner.color);
    el.innerHTML = `${C.banner.html}<div class="gm-bar gta-d"><span>${esc(C.title)}</span><span><b style="color:${UI.money}">$${C.cash.toLocaleString('en-AU')}</b>&ensp;${sel + 1} / ${C.rows.length}</span></div><div class="gm-list" role="listbox">${C.rows.map((r, i) => `${r.section ? `<div class="gm-sec gta-d">${esc(r.section)}</div>` : ''}<button type="button" role="option" class="gm-row" ${r.attr || 'data-i'}="${esc(r.key)}" data-n="${i}" data-off="${r.off ? 1 : 0}" aria-selected="${i === sel}" aria-disabled="${!!r.off}">${r.icon ? `<img class="gm-ico" alt="" src="${r.icon}">` : ''}${r.swatch ? `<span class="gm-sw" style="background:${r.swatch}"></span>` : ''}<span>${esc(r.label)}</span>${r.sub ? `<span class="gm-sub">${esc(r.sub)}</span>` : ''}<span class="gm-r">${esc(r.right)}</span></button>`).join('')}</div><div class="gm-desc">${C.desc(C.rows[sel], sel)}</div><div class="gm-foot gta-out"><span><span class="gta-key">&uarr;&darr;</span>Browse</span><span><span class="gta-key">Enter</span>${C.verb || 'Buy'}</span><span><span class="gta-key">Esc</span>Leave</span></div>`;
    if (open) level(); el.querySelector('.gm-list').scrollTop = top; for (const b of el.querySelectorAll('.gm-row')) { b.addEventListener('pointermove', hover); b.addEventListener('click', () => { select(+b.dataset.n, false); pick(); }); }
  }
  function select(i, scroll = true) { if (!C) return; i = (i + C.rows.length) % C.rows.length; if (i === sel) return; sel = i; audio.gunClick?.('dry', 0.18); el.querySelectorAll('.gm-row').forEach((b, k) => b.setAttribute('aria-selected', k === sel)); el.querySelector('.gm-desc').innerHTML = C.desc(C.rows[sel], sel); el.querySelector('.gm-bar span:last-child').lastChild.textContent = `\u2002${sel + 1} / ${C.rows.length}`; if (scroll) el.querySelectorAll('.gm-row')[sel]?.scrollIntoView({ block: 'nearest' }); onSelect?.(C.rows[sel], sel); }
  window.addEventListener('resize', () => { if (open) level(); });
  const pick = () => onPick(C.rows[sel], sel);
  window.addEventListener('keydown', (e) => {
    if (!open) return; const k = e.code, stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (k === 'Escape' || k === 'KeyE' || k === 'Backspace') { stop(); onClose(); } else if (k === 'ArrowDown' || k === 'KeyS') { stop(); select(sel + 1); } else if (k === 'ArrowUp' || k === 'KeyW') { stop(); select(sel - 1); } else if (k === 'Enter' || k === 'Space') { stop(); if (!e.repeat) pick(); }
    else { const d = Number(k.replace('Digit', '')); if (d >= 1 && d <= C.rows.length) { stop(); select(d - 1); pick(); } }
  }, true);
  el.addEventListener('wheel', (e) => { const L = el.querySelector('.gm-list'); if (L.scrollHeight <= L.clientHeight + 1) { e.preventDefault(); select(sel + Math.sign(e.deltaY)); } e.stopPropagation(); }, { passive: false });
  return {
    el, get open() { return open; }, get selected() { return C?.rows[sel]; }, render, select,
    show(cfg) { open = true; sel = 0; render(cfg); el.style.display = 'flex'; level(); input.setLocked(true); document.exitPointerLock?.(); menuOpen(id, true); onSelect?.(C.rows[0], 0); },
    hide() { open = false; el.style.display = 'none'; menuOpen(id, false); setTimeout(() => { if (!open) input.setLocked(false); }, 0); },
  };
}
export const segments = (v, max = 10, up = v) => `<div class="gm-seg">${Array.from({ length: max }, (_, i) => `<i class="${i < Math.round(v) ? 'on' : i < Math.round(up) ? 'up' : ''}"></i>`).join('')}</div>`;
