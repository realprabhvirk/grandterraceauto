// Status HUD: stars, cash and the clock top right with nothing behind them; health, armour and the vehicle's condition as bars under
// the map; the big line in the middle of the screen; and the fade to black.
import { injectStyles, UI } from './uiStyle.js';
import { WANTED_CFG } from '../police/wantedConfig.js';

export const MINI = { w: 236, h: 134, left: 18, bottom: 30 };
export function createStatusHud() {
  injectStyles();
  const left = document.createElement('div'); left.className = 'gta-panel gta-hud'; left.style.cssText += `left:${MINI.left}px;bottom:${MINI.bottom - 14}px;width:${MINI.w}px;box-sizing:border-box;padding:3px;display:grid;grid-template-columns:1fr 1fr;gap:3px;height:14px`;
  const bar = (label, color) => `<div style="background:rgba(243,236,220,.17);height:8px;overflow:hidden"><div data-b="${label}" style="height:100%;width:100%;background:${color};transition:width .2s"></div></div>`;
  left.innerHTML = `${bar('HP', UI.money)}<div data-k="side">${bar('ARM', UI.blue)}</div><div data-k="car" style="display:none">${bar('CAR', UI.gold)}</div>`; document.body.appendChild(left);
  const right = document.createElement('div'); right.className = 'gta-panel gta-bare gta-out gta-hud-keep'; right.style.cssText += 'right:18px;top:12px;text-align:right;min-width:150px';
  const star = (i) => `<svg data-s="${i}" width="25" height="24" viewBox="0 0 24 23" style="margin-left:2px"><path d="M12 1.2l3.2 6.9 7.5.9-5.5 5.1 1.4 7.4L12 17.8l-6.6 3.7 1.4-7.4L1.3 9l7.5-.9z" fill="rgba(11,12,14,.42)" stroke="#0b0c0e" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  right.innerHTML = `<div data-k="stars" style="height:25px;white-space:nowrap">${[0, 1, 2, 3, 4].map(star).join('')}</div><div data-k="cash" class="gta-d" style="font-size:34px;line-height:1.05;color:${UI.money}"></div><div data-k="clock" class="gta-d" style="font-size:19px;line-height:1"></div>`; document.body.appendChild(right);
  const msg = document.createElement('div'); msg.className = 'gta-d gta-out gta-msg'; msg.style.cssText = `position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:12;font-size:44px;line-height:1;color:${UI.paper};opacity:0;transition:opacity .3s;pointer-events:none;white-space:nowrap;text-align:center`; document.body.appendChild(msg);
  const sub = msg.cloneNode(false); sub.style.top = '46%'; sub.style.fontSize = '20px'; document.body.appendChild(sub); let subT = 0;
  const fade = document.createElement('div'); fade.style.cssText = 'position:fixed;inset:0;background:#0b0c0e;opacity:0;transition:opacity .6s;z-index:11;pointer-events:none'; document.body.appendChild(fade);
  const b = (k) => left.querySelector(`[data-b="${k}"]`), hpBar = b('HP'), carBar = b('CAR'), armBar = b('ARM'), carRow = left.querySelector('[data-k="car"]'), side = left.querySelector('[data-k="side"]'), starEl = [...right.querySelectorAll('[data-s] path')], cashEl = right.querySelector('[data-k="cash"]'), clockEl = right.querySelector('[data-k="clock"]');
  let msgT = 0, flash = 0, lastStars = '', lastCash = null, lastClock = '';
  return {
    left, right,
    update(dt, { health, carHealth, cash, stars = 0, searching = false, armour = 0, clock = '' }) {
      hpBar.style.width = `${Math.max(0, health)}%`; hpBar.style.background = health < 30 ? UI.bad : UI.money; armBar.style.width = `${Math.max(0, armour)}%`; carRow.style.display = carHealth == null ? 'none' : 'block'; side.style.display = carHealth == null ? 'block' : 'none'; if (carHealth != null) carBar.style.width = `${Math.max(0, carHealth)}%`;
      if (cash !== lastCash) { cashEl.textContent = `$${cash.toLocaleString('en-AU')}`; lastCash = cash; } if (clock !== lastClock) { clockEl.textContent = clock; lastClock = clock; }
      flash += dt; const on = !searching || Math.floor(flash * 2 * WANTED_CFG.flashHz) % 2 === 0, key = `${stars}${on}`; // ~2 Hz blink while flashing
      if (key !== lastStars) { lastStars = key; starEl.forEach((p, i) => p.setAttribute('fill', i < stars ? (on ? '#fff6dc' : 'rgba(243,236,220,.28)') : 'rgba(11,12,14,.42)')); }
      if (subT > 0) { subT -= dt; if (subT <= 0) sub.style.opacity = '0'; }
      if (msgT > 0) { msgT -= dt; if (msgT <= 0) msg.style.opacity = '0'; }
    },
    message(text, sec = 2.5, color = null) { msg.textContent = text; msg.style.fontSize = text.length > 34 ? '30px' : '44px'; msg.style.color = color || UI.paper; msg.style.opacity = '1'; msgT = sec; },
    /** A smaller line under the message. */
    note(text, sec = 3) { sub.textContent = text; sub.style.opacity = '1'; subT = sec; },
    fade(on) { fade.style.opacity = on ? '1' : '0'; },
  };
}
