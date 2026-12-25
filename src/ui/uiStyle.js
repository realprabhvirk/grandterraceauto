// The look of every menu and HUD part: flat black slabs with hard edges, condensed capitals, the selected line in solid paper, one
// colour per place. No glass, no rounded pills. Numbers and text over the game carry a dark outline instead of a box.
import { PALETTE } from '../art/palette.js';

export const UI = {
  ink: 'rgba(8,9,11,.84)', solid: '#0b0c0e', line: 'rgba(243,236,220,.14)', paper: '#f3ecdc', hot: '#f0662b', money: '#7fce86', blue: '#59a8e0', gold: '#e9b949', bad: '#e5533d',
  panel: 'rgba(8,9,11,.84)', text: '#f3ecdc', dim: 'rgba(243,236,220,.56)', accent: '#f0662b', accent2: PALETTE.cars.hero,
  display: '"Bahnschrift Condensed","Bahnschrift","Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif', body: '"Bahnschrift","Segoe UI",system-ui,sans-serif',
  font: '500 13px/1.45 "Bahnschrift","Segoe UI",system-ui,sans-serif', mono: '12px/1.45 ui-monospace, Consolas, monospace',
};

let injected = false;
export function injectStyles() {
  if (injected) return;
  injected = true;
  const s = document.createElement('style');
  s.textContent = `
    .gta-panel { position: fixed; z-index: 10; background: ${UI.ink}; color: ${UI.paper}; font: ${UI.font}; padding: 9px 12px; pointer-events: none; }
    .gta-bare { background: none; padding: 0; }
    .gta-d { font-family: ${UI.display}; font-stretch: 75%; font-weight: 700; text-transform: uppercase; letter-spacing: .02em; }
    .gta-out { text-shadow: -1px -1px 0 #0b0c0e, 1px -1px 0 #0b0c0e, -1px 1px 0 #0b0c0e, 1px 1px 0 #0b0c0e, 0 2px 5px rgba(0,0,0,.55); }
    .gta-key { display: inline-block; min-width: 1.45em; padding: 0 .4em; margin-right: .35em; text-align: center; background: ${UI.paper}; color: ${UI.solid}; font: 700 11px/1.65 ${UI.body}; box-shadow: 0 2px 0 rgba(0,0,0,.55); }
    .gta-fade { transition: opacity .22s ease, transform .22s ease; }
    .gta-out .gta-key { text-shadow: none; -webkit-text-stroke: 0; paint-order: normal; }
    .gta-hud { transition: opacity .18s ease; }
    body.gta-menu .gta-hud, body.gta-photo .gta-hud, body.gta-quiet .gta-hud, body.gta-photo .gta-hud-keep, body.gta-photo .gta-msg { opacity: 0 !important; }

    /* ---- list menus (shops, phone store) ---- */
    .gm { left: 34px; top: 34px; width: 392px; max-width: calc(100vw - 40px); max-height: calc(100vh - 60px); padding: 0; background: none; pointer-events: auto; z-index: 20; flex-direction: column; }
    .gm-art { position: relative; height: 104px; overflow: hidden; flex: none; }
    .gm-art svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    .gm-bar { display: flex; justify-content: space-between; align-items: center; height: 32px; padding: 0 12px; background: ${UI.solid}; font-size: 14px; flex: none; }
    .gm-list { background: ${UI.ink}; overflow-y: auto; min-height: 0; scrollbar-width: thin; scrollbar-color: rgba(243,236,220,.35) transparent; }
    .gm-sec { padding: 9px 12px 3px; font-size: 12px; color: ${UI.dim}; letter-spacing: .1em; }
    .gm button.gm-row { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 36px; margin: 0; padding: 4px 12px; border: 0; border-radius: 0; background: transparent; color: ${UI.paper}; font: 500 15px/1.2 ${UI.body}; text-align: left; cursor: pointer; }
    .gm-row .gm-r { margin-left: auto; white-space: nowrap; font: 700 17px/1 ${UI.display}; font-stretch: 75%; }
    .gm-row .gm-sub { color: ${UI.dim}; font-size: 12px; white-space: nowrap; }
    .gm-row .gm-ico { width: 62px; height: 24px; object-fit: contain; object-position: left center; flex: none; }
    .gm-row .gm-sw { width: 14px; height: 22px; flex: none; }
    .gm-row[data-off="1"] { color: ${UI.dim}; } .gm-row[data-off="1"] .gm-ico { opacity: .4; }
    .gm button.gm-row[aria-selected="true"] { background: ${UI.paper}; color: ${UI.solid}; } .gm-row[aria-selected="true"] .gm-sub { color: rgba(11,12,14,.62); } .gm-row[aria-selected="true"] .gm-ico { filter: brightness(0); opacity: 1; }
    .gm button.gm-row:focus-visible { outline: 2px solid ${UI.hot}; outline-offset: -2px; }
    .gm-desc { margin-top: 6px; background: ${UI.ink}; border-top: 3px solid var(--c, ${UI.hot}); padding: 10px 12px 11px; font-size: 13px; line-height: 1.45; flex: none; }
    .gm-stat { display: grid; grid-template-columns: 92px 1fr; align-items: center; gap: 10px; margin-top: 6px; font-size: 13px; }
    .gm-seg { display: grid; grid-auto-flow: column; gap: 2px; height: 7px; } .gm-seg i { background: rgba(243,236,220,.18); } .gm-seg i.on { background: ${UI.paper}; } .gm-seg i.up { background: var(--c, ${UI.hot}); }
    .gm-foot { display: flex; gap: 16px; padding: 8px 2px 0; font-size: 12px; color: ${UI.paper}; flex: none; }

    /* ---- pause menu ---- */
    .gp { position: fixed; inset: 0; z-index: 28; display: none; pointer-events: auto; background: rgba(8,9,11,.72); color: ${UI.paper}; font: ${UI.font}; font-size: 15px; }
    .gp-in { position: absolute; left: 50%; top: 50%; width: min(1120px, calc(100vw - 48px)); height: min(640px, calc(100vh - 40px)); transform: translate(-50%, -50%); display: flex; flex-direction: column; }
    .gp-top { display: flex; align-items: flex-end; justify-content: space-between; padding-bottom: 12px; }
    .gp-title { font-size: 46px; line-height: .9; letter-spacing: 0; }
    .gp-tabs { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 3px; }
    .gp-tabs button { height: 38px; border: 0; border-top: 4px solid transparent; background: ${UI.solid}; color: ${UI.dim}; font: 700 18px/1 ${UI.display}; font-stretch: 75%; text-transform: uppercase; cursor: pointer; }
    .gp-tabs button[aria-selected="true"] { background: ${UI.paper}; color: ${UI.solid}; border-top-color: ${UI.hot}; }
    .gp-tabs button:hover { color: ${UI.paper}; } .gp-tabs button[aria-selected="true"]:hover { color: ${UI.solid}; }
    .gp-body { flex: 1; min-height: 0; margin-top: 3px; background: ${UI.ink}; overflow: auto; padding: 20px 24px; scrollbar-width: thin; scrollbar-color: rgba(243,236,220,.35) transparent; }
    .gp-row { display: grid; grid-template-columns: minmax(160px, 1fr) minmax(180px, 320px); align-items: center; min-height: 42px; border-bottom: 1px solid ${UI.line}; gap: 20px; }
    .gp-row:hover { background: rgba(243,236,220,.05); }
    .gp-big { border: 0; background: ${UI.solid}; color: ${UI.paper}; padding: 12px 16px; font: 700 20px/1 ${UI.display}; font-stretch: 75%; text-transform: uppercase; text-align: left; cursor: pointer; } .gp-big:hover, .gp-big:focus-visible { background: ${UI.paper}; color: ${UI.solid}; outline: 0; }
    .gta-in { accent-color: ${UI.hot}; } input[type="range"].gta-in { width: 100%; height: 18px; cursor: pointer; }
    select.gta-in { width: 100%; background: ${UI.solid}; color: ${UI.paper}; border: 1px solid ${UI.line}; border-radius: 0; padding: 7px 8px; font: ${UI.font}; }
    @media (max-width: 820px), (max-height: 480px) { .gm { left: 14px; top: 14px; width: 340px; } .gm-art { height: 74px; } .gp-title { font-size: 30px; } .gp-body { padding: 12px 14px; } }
    @media (prefers-reduced-motion: reduce) { .gta-fade, .gta-hud { transition: none; } }
  `;
  document.head.appendChild(s);
}
/** Hide the HUD behind a menu. Several menus can ask at once. */
const holders = new Set();
export function menuOpen(id, on) { if (on) holders.add(id); else holders.delete(id); document.body.classList.toggle('gta-menu', holders.size > 0); if (!holders.size && !on && window.__gta?.story?.st.on && !document.pointerLockElement) { try { document.querySelector('#app canvas')?.requestPointerLock?.()?.catch?.(() => {}); } catch { /* the browser wants a click first */ } } }
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
