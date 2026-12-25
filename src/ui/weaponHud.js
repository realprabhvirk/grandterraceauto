// Weapon HUD: weapon name + magazine / reserve (bottom-right, flashes when low), a centre
// crosshair whose ticks spread with the weapon spread, and a hit-marker tick on hits.
import { injectStyles, UI } from './uiStyle.js';
import { GUN_ICON } from './gunIcons.js';
import { WEAPONS } from '../weapons/weaponStats.js';

export function createWeaponHud() {
  injectStyles();
  const box = document.createElement('div');
  box.className = 'gta-panel gta-bare gta-hud gta-out';
  box.style.cssText += 'right:18px;top:96px;text-align:right;min-width:150px;display:none';
  box.innerHTML = `<img data-k="pic" alt="" style="display:block;margin-left:auto;width:128px;height:44px;object-fit:contain;object-position:right center;filter:drop-shadow(0 0 1px #0b0c0e) drop-shadow(0 0 1px #0b0c0e) drop-shadow(0 2px 3px rgba(0,0,0,.6))"><div data-k="name" style="display:none"></div>
    <div class="gta-d" style="line-height:1"><span data-k="mag" style="font-size:32px"></span><span data-k="res" style="font-size:22px;color:#cfc8b8"></span></div>
    <div data-k="note" class="gta-d" style="font-size:16px;color:${UI.gold};height:18px"></div>`;
  document.body.appendChild(box);
  const $ = (k) => box.querySelector(`[data-k="${k}"]`);
  const cross = document.createElement('div'); cross.className = 'gta-hud';
  cross.style.cssText = 'position:fixed;left:50%;top:50%;width:0;height:0;z-index:9;pointer-events:none;display:none';
  const tick = (rot) => `<div data-t style="position:absolute;left:-1px;top:-1px;width:2px;height:9px;background:#f6eedf;box-shadow:0 0 2px rgba(0,0,0,.8);transform-origin:1px 1px;transform:rotate(${rot}deg) translateY(6px)"></div>`;
  cross.innerHTML = [0, 90, 180, 270].map(tick).join('') + '<div style="position:absolute;left:-1.5px;top:-1.5px;width:3px;height:3px;border-radius:50%;background:#f6eedf"></div>'
    + `<div data-h style="position:absolute;left:-11px;top:-11px;width:22px;height:22px;opacity:0;transition:opacity .12s">
      <svg width="22" height="22" viewBox="0 0 22 22"><g stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"><path d="M3 3 L8 8 M19 3 L14 8 M3 19 L8 14 M19 19 L14 14"/></g></svg></div>`;
  document.body.appendChild(cross);
  const ticks = [...cross.querySelectorAll('[data-t]')], hm = cross.querySelector('[data-h]');
  let hitT = 0, t = 0, lastSpread = -1;
  const st = { visible: false, crosshair: false, hitMarkers: 0, text: '' };

  return {
    get state() { return st; },
    hit(kill = false) { hitT = kill ? 0.35 : 0.2; st.hitMarkers++; hm.querySelector('g').setAttribute('stroke', kill ? '#ff6a4a' : '#ffffff'); },
    /** s = { visible, crosshair, name, mag, reserve, magSize, reloading, spreadPx, note } */
    update(dt, s) {
      t += dt;
      st.visible = !!s.visible; st.crosshair = !!s.crosshair;
      box.style.display = s.visible ? 'block' : 'none';
      cross.style.display = s.crosshair ? 'block' : 'none';
      if (s.visible) {
        $('name').textContent = s.name; const pic = GUN_ICON[Object.keys(WEAPONS).find((k) => WEAPONS[k].name === s.name)]; if (pic && $('pic').getAttribute('src') !== pic) $('pic').src = pic;
        $('mag').textContent = s.mag;
        $('res').textContent = ` / ${s.reserve}`;
        const low = s.mag <= (s.magSize < 4 ? 0 : Math.ceil(s.magSize * 0.25));
        $('mag').style.color = low && Math.floor(t * 4) % 2 === 0 ? UI.bad : UI.paper;
        $('note').textContent = s.reloading ? 'Reloading' : s.mag === 0 && s.reserve === 0 ? 'No ammo' : low ? 'Low, press R' : '';
        st.text = `${s.name} ${s.mag}/${s.reserve}`;
      }
      if (s.crosshair) {
        const px = Math.round(Math.max(2, s.spreadPx));
        if (px !== lastSpread) { lastSpread = px; ticks.forEach((e, i) => { e.style.transform = `rotate(${i * 90}deg) translateY(${px + 4}px)`; }); }
      }
      hitT = Math.max(0, hitT - dt);
      hm.style.opacity = hitT > 0 ? '1' : '0';
    },
  };
}
