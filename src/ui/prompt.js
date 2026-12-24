// What the action key does right now, low in the middle of the screen.
import { injectStyles } from './uiStyle.js';

export function createPrompt() {
  injectStyles();
  const el = document.createElement('div');
  el.className = 'gta-panel gta-fade gta-hud';
  el.style.cssText += 'left:50%;bottom:22%;transform:translate(-50%,6px);opacity:0;font-size:16px;padding:0 16px 0 0;display:flex;align-items:center;height:38px;white-space:nowrap';
  document.body.appendChild(el);
  let text = '';
  return {
    show(key, label) {
      const t = `<span class="gta-d" style="display:inline-flex;align-items:center;justify-content:center;min-width:38px;height:38px;padding:0 6px;box-sizing:border-box;margin-right:12px;background:#f3ecdc;color:#0b0c0e;font-size:22px">${key}</span>${label.replace(/^Press [A-Z] to (.)/, (m, c) => c.toUpperCase()).replace(/^Hold [A-Z] to (.)/, (m, c) => `Hold to ${c}`)}`;
      if (t !== text) { el.innerHTML = t; el.dataset.label = label; text = t; }
      el.style.opacity = '1';
      el.style.transform = 'translate(-50%,0)';
    },
    hide() { el.style.opacity = '0'; el.style.transform = 'translate(-50%,6px)'; text = ''; },
    el,
  };
}
