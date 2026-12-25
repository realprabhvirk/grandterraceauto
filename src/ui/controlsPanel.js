// What the keys do. A short list slides in the first time Harmz walks, drives or flies and then leaves the screen alone; ? (or H on
// foot) brings it back, and the pause menu has every key (CONTROLS).
import { injectStyles, UI } from './uiStyle.js';

export const CONTROLS = {
  walk: ['On foot', [['W A S D', 'Move'], ['Shift', 'Run'], ['Space', 'Jump'], ['Ctrl', 'Crouch'], ['F', 'Get in anything'], ['E', 'Doors, counters, people'], ['P', 'Phone'], ['Left click', 'Punch or fire'], ['Right click', 'Block or aim'], ['Q', 'Hold for the weapon wheel, tap to draw'], ['1 - 6', 'Pick a gun'], ['Mouse wheel', 'Zoom, also in the scope'], ['R', 'Reload'], ['B', 'Whistle for a taxi'], ['G + 1 - 4', 'Wave, dance, sit, point']], 8],
  drive: ['Driving', [['W / S', 'Go, brake, reverse'], ['A / D', 'Steer'], ['Space', 'Handbrake, helicopter up'], ['Shift', 'Boost, helicopter down'], ['C', 'Camera'], ['F', 'Get out'], ['B', 'Look behind'], ['H', 'Horn'], ['L', 'Lights'], ['R', 'Flip upright'], ['E', 'Standing still: race, tuning, taxi, ambulance or patrol work'], ['Y', 'Siren'], ['Q / E', 'Forklift lift, helicopter sideways'], ['Mouse', 'Aim a turret'], ['Left / right click', 'Fire, second weapon']], 7],
  pilot: ['Flying', [['W / S', 'Power'], ['Mouse or arrows', 'Nose and bank'], ['A / D', 'Roll'], ['Q / E', 'Rudder'], ['G', 'Wheels'], ['C', 'Camera'], ['F', 'Get out, bail out in the air'], ['J', 'Easy flying (fighter)'], ['Shift', 'Afterburner'], ['1 / 2', 'Fighter: cannon, missiles'], ['Left click', 'Fire'], ['X', 'Flares'], ['I', 'Swap up and down'], ['V', 'Look around']], 7],
  fly: ['Free camera', [['W A S D', 'Fly'], ['Space / Ctrl', 'Up, down'], ['Shift', 'Fast'], ['1 - 7', 'Views'], ['F2', 'Back'], ['F4', 'Colliders']], 6],
  any: ['Anywhere', [['Tab', 'Map'], ['Esc', 'Pause'], ['C', 'Camera'], ['N', 'Skip to evening or morning'], ['M', 'Mute'], ['T', 'Music player'], ['/', 'Play, pause'], [', .', 'Previous, next track'], ['[ ]', 'Seek'], ['- =', 'Music volume'], ['F3', 'Performance numbers'], ['?', 'Key list']], 4],
};
export const keyRows = (rows) => rows.map(([a, b]) => `<div style="display:grid;grid-template-columns:128px 1fr;gap:12px;align-items:center;min-height:27px"><span style="text-align:right"><span class="gta-key" style="margin:0">${a}</span></span><span>${b}</span></div>`).join('');

export function createControlsPanel() {
  injectStyles(); const el = document.createElement('div'); el.className = 'gta-panel gta-fade gta-hud'; el.style.cssText += 'right:18px;top:188px;width:304px;padding:12px 14px 12px 0;font-size:14px;opacity:0'; document.body.appendChild(el);
  let page = '', shown = false, timer = 0, muted = false; const seen = new Set(), render = () => { el.style.opacity = shown && !muted ? '1' : '0'; el.style.transform = shown && !muted ? '' : 'translateX(14px)'; };
  return {
    el,
    setPage(p) { if (p === page) return; page = p; const c = CONTROLS[p]; el.innerHTML = c ? `<div class="gta-d" style="font-size:22px;padding:0 0 6px 140px">${c[0]}</div>${keyRows(c[1].slice(0, c[2]))}<div style="padding:8px 0 0 140px;color:${UI.dim}">All keys: Esc, Controls</div>` : ''; if (c && !seen.has(p)) { seen.add(p); shown = true; timer = 0; } else if (timer < 1e8) shown = false; render(); },
    toggle() { shown = !shown || muted; muted = false; timer = -1e9; if (!shown) timer = 0; render(); },
    hide() { muted = true; shown = false; render(); },
    /** The start menu lets the first list wait until the game is on screen. */
    again() { timer = 0; shown = true; muted = false; render(); },
    update(dt) { if (shown && timer > -1e8) { timer += dt; if (timer > 12) { shown = false; render(); } } },
  };
}
