// Every shop that sells to the player except the gun shop. Food, drink and the chemist hand over a printed menu (foodSheet.js); clothes
// and the barber use the list menu while the camera turns to Harmz, who wears whatever line is selected until he leaves.
import { UI } from './uiStyle.js';
import { banner } from './banners.js';
import { createListMenu } from './listMenu.js';
import { createFoodSheet } from './foodSheet.js';

export function createShopMenu({ wallet, input, audio, hud, combat, character, controls = null, physics = null }) {
  const st = { opens: 0, bought: [], outfit: {} }; let shop = null, open = false, view = null;
  const list = createListMenu({ input, audio, onPick: (r, i) => api.buy(i), onSelect: (r, i) => { if (shop) preview(shop.menu[i]); }, onClose: () => api.close() });
  const sheet = createFoodSheet({ input, onBuy: (i) => api.buy(i), onClose: () => api.close(), health: () => combat.hp, cash: () => wallet.cash });
  const wears = (s) => !!s?.menu.some((m) => m.outfit), worn = (it) => Object.entries(it.outfit).every(([k, v]) => st.outfit[k] === v);
  function blocked(it) { if (it.hp && combat.hp >= 100) return 'full health'; if (it.outfit && worn(it)) return 'wearing'; if (wallet.cash < it.price) return 'cash'; return ''; }
  const preview = (it) => { if (it?.outfit) character.setOutfit({ ...st.outfit, ...it.outfit }); };
  const cfg = () => ({ banner: banner(shop.kind, shop.name), title: shop.kind === 'barber' ? 'Trim and tint' : 'Wardrobe', cash: wallet.cash, verb: 'Buy',
    rows: shop.menu.map((it, i) => { const b = blocked(it), hat = !!it.outfit.patka; return { key: i, label: it.label.replace(/^Beard trim \+ tint: |^Patka: /, '').replace(/^./, (c) => c.toUpperCase()) + (hat ? ' patka' : ''), swatch: Object.values(it.outfit).find((v) => typeof v === 'string'), right: b === 'wearing' ? 'Wearing' : `$${it.price}`, off: !!b, section: i === 0 && wears(shop) && shop.menu.some((m) => m.outfit.patka) ? 'Tops' : hat && !shop.menu[i - 1]?.outfit.patka ? 'Patkas' : null }; }),
    desc: (r, i) => { const b = blocked(shop.menu[i]); return `<div class="gta-d" style="font-size:20px">${r.label}</div><div style="color:${UI.dim}">${b === 'wearing' ? 'Harmz is wearing it now.' : b === 'cash' ? 'Not enough cash. He can still try it on.' : 'On Harmz now. Buy it to keep it.'}</div>`; } });
  function frame() { if (!controls) return null; const p = controls.player.position, c = shop.centre || shop.counter, dx = c.x - p.x, dz = c.z - p.z, l = Math.hypot(dx, dz) || 1, face = shop.kind === 'barber'; return { x: dx / l, z: dz / l, d: face ? 0.92 : 2.7, h: face ? 1.66 : 1.25, look: face ? 1.62 : 0.98, fov: face ? 34 : 44, t: 0 }; }
  const api = {
    get open() { return open; }, get shop() { return shop; }, get state() { return st; },
    openMenu(s) { if (open || !s?.menu) return; open = true; shop = s; st.opens++; if (wears(s)) { view = frame(); list.show(cfg()); } else sheet.show(s, blocked); },
    close() { if (!open) return; open = false; view = null; if (list.open) { list.hide(); character.setOutfit(st.outfit); } if (sheet.open) sheet.hide(); },
    /** Buy menu item i of the open shop. Returns true if bought. */
    buy(i) {
      const it = shop?.menu[i], b = it && blocked(it); if (!it || b) { audio.gunClick?.('dry', 0.6); if (sheet.open) sheet.render(b === 'cash' ? 'Card declined. So was the cash.' : 'You could not fit it in.'); return false; }
      wallet.add(-it.price); if (it.hp) combat.setHp(Math.min(100, combat.hp + it.hp)); if (it.outfit) { Object.assign(st.outfit, it.outfit); character.setOutfit(st.outfit); }
      st.bought.push(`${shop.id}:${i}`); st.last = it.label; if (!open) hud?.message?.(`${it.label}  -$${it.price}`, 2.2, UI.money); audio.ding?.(it.hp ? 880 : 660); if (sheet.open) { sheet.add(it); sheet.render(); } else if (list.open) list.render(cfg()); return true;
    },
    /** Camera on Harmz while he tries things on (after the controls, real time). */
    update(dt, camera) {
      if (!open || !view) return; view.t += dt; const p = controls.player.position, s = controls.player.state, a = Math.atan2(view.x, view.z) + Math.sin(view.t * 0.45) * 0.34, right = { x: Math.cos(a), z: -Math.sin(a) }, off = view.d * 0.24; s.facing = Math.atan2(view.x, view.z); controls.player.character.mesh.visible = true; controls.player.character.setHeadVisible(true);
      let d = view.d; const hit = physics?.world.castRay(new physics.RAPIER.Ray({ x: p.x, y: p.y + view.h, z: p.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }), d + 0.3, true, undefined, undefined, controls.player.collider); if (hit) d = Math.max(0.7, hit.timeOfImpact - 0.3);
      camera.position.set(p.x + Math.sin(a) * d - right.x * off, p.y + view.h, p.z + Math.cos(a) * d - right.z * off); camera.lookAt(p.x - right.x * off, p.y + view.look, p.z - right.z * off); if (camera.fov !== view.fov) { camera.fov = view.fov; camera.updateProjectionMatrix(); }
    },
  };
  return api;
}
