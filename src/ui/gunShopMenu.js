// Barrel & Bolt. The camera drops to the counter, where the selected gun turns on the mat under the lamp; the list on the left sells the
// gun, its ammunition and body armour. Keys: arrows or W/S, Enter, Esc / E to leave, 1-7 as shortcuts.
import * as THREE from 'three';
import { UI } from './uiStyle.js';
import { banner } from './banners.js';
import { createListMenu, segments } from './listMenu.js';
import { GUN_ICON } from './gunIcons.js';
import { dishIcon } from './dishIcons.js';
import { WEAPONS } from '../weapons/weaponStats.js';
import { createGun } from '../weapons/gunModels.js';
import { modelGeometry, hasModel } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { DAMAGE } from '../combat/damageConfig.js';

const ABOUT = { pistol: ['Sidearm', 'Twelve in the magazine. Quiet to carry, quick to draw.'], smg: ['Submachine gun', 'Empties thirty rounds in under three seconds. Stay close.'], shotgun: ['Shotgun', 'Eight pellets a pull. Ends an argument inside ten metres.'], rifle: ['Assault rifle', 'Reaches across the whole street and stays on target.'], sniper: ['Marksman rifle', 'Hold the right button for the scope, wheel to zoom. One shot, one phone call.'], launcher: ['Launcher', 'One rocket at a time. Stand well back, and do not aim at your feet.'] };
const bars = (W) => [['Damage', (W.dmg * (W.pellets || 1)) / 6.4], ['Fire rate', W.rate / 1.1], ['Accuracy', 10 - W.spread.base * 150], ['Range', W.range / 15], ['Magazine', W.mag / 3]].map(([n, v]) => `<div class="gm-stat"><span>${n}</span>${segments(Math.max(1, Math.min(10, v)))}</div>`).join('');

export function createGunShopMenu({ arsenal, wallet, input, audio, hud, combat = null, controls = null, scene = null, stage = null, light = null }) {
  const st = { opens: 0, bought: [] }; let open = false, guns = {}, shown = null, t = 0, turn = 0, lamp = null;
  const items = () => [
    ...['pistol', 'smg'].map((id) => ({ key: `ammo:${id}`, id, kind: 'ammo' })), { key: 'gun:shotgun', id: 'shotgun', kind: 'gun' }, { key: 'ammo:shotgun', id: 'shotgun', kind: 'ammo' }, { key: 'gun:rifle', id: 'rifle', kind: 'gun' }, { key: 'ammo:rifle', id: 'rifle', kind: 'ammo' }, ...['sniper', 'launcher'].flatMap((id) => [{ key: `gun:${id}`, id, kind: 'gun' }, { key: `ammo:${id}`, id, kind: 'ammo' }]), ...(combat?.setArmour ? [{ key: 'armour', id: 'armour', kind: 'armour' }] : []),
  ].map((it) => (it.kind === 'armour' ? { ...it, label: 'Body armour', price: DAMAGE.armour.price } : { ...it, label: it.kind === 'gun' ? WEAPONS[it.id].name : `${WEAPONS[it.id].name} ammo`, price: it.kind === 'gun' ? WEAPONS[it.id].price.gun : WEAPONS[it.id].price.ammo }));
  /** Why an item can't be bought right now ('' = it can). */
  function blocked(it) {
    if (it.kind === 'armour') return combat.armour >= DAMAGE.armour.max ? 'full' : wallet.cash < it.price ? 'cash' : ''; if (it.kind === 'gun' && arsenal.owns(it.id)) return 'owned'; if (it.kind === 'ammo' && !arsenal.owns(it.id)) return 'no gun'; if (it.kind === 'ammo' && arsenal.roomFor(it.id) <= 0) return 'full'; return wallet.cash < it.price ? 'cash' : '';
  }
  const SEC = { 'ammo:pistol': 'Sidearms', 'ammo:smg': 'Submachine guns', 'gun:shotgun': 'Shotguns', 'gun:rifle': 'Rifles', 'gun:sniper': 'Precision', 'gun:launcher': 'Heavy', armour: 'Protection' };
  const cfg = () => ({ banner: banner('guns', 'BARREL & BOLT'), title: 'Over the counter', cash: wallet.cash,
    rows: items().map((it) => { const b = blocked(it), a = it.kind === 'ammo' && arsenal.owns(it.id) ? arsenal.state.ammo[it.id] : null; return { key: it.key, attr: 'data-k', section: SEC[it.key], label: it.kind === 'gun' ? WEAPONS[it.id].name : it.kind === 'ammo' ? `${WEAPONS[it.id].price.pack} ${it.id === 'launcher' ? 'rockets' : 'rounds'}` : 'Plate carrier', icon: it.kind === 'gun' || SEC[it.key] && it.kind === 'ammo' ? GUN_ICON[it.id] : it.kind === 'armour' ? dishIcon('food.armour', { yaw: 0.3, pitch: 0.15 }) : null, sub: a ? `${a.reserve} / ${WEAPONS[it.id].reserveCap}` : it.kind === 'ammo' ? 'needs the gun' : it.kind === 'armour' ? `${Math.round(combat.armour)} / ${DAMAGE.armour.max}` : '', right: b === 'owned' ? 'Owned' : b === 'full' ? 'Full' : `$${it.price.toLocaleString('en-AU')}`, off: !!b }; }),
    desc: (r) => { const it = items().find((q) => q.key === r.key), b = blocked(it), msg = { cash: `You are $${(it.price - wallet.cash).toLocaleString('en-AU')} short.`, 'no gun': 'Buy the gun first.', full: it.kind === 'armour' ? 'Already wearing a full set.' : 'You cannot carry any more.', owned: 'It is already yours.' }[b]; if (it.kind === 'armour') return `<div class="gta-d" style="font-size:24px;line-height:1">Plate carrier</div><div style="color:${UI.dim}">Takes the hits before Harmz does, until it is used up.</div>${msg ? `<div style="margin-top:8px;color:${UI.gold}">${msg}</div>` : ''}`; const W = WEAPONS[it.id], [type, line] = ABOUT[it.id]; return `<div class="gta-d" style="font-size:24px;line-height:1">${W.name}</div><div style="color:${UI.dim};margin-bottom:8px">${type}. ${line}</div>${bars(W)}${msg ? `<div style="margin-top:9px;color:${UI.gold}">${msg}</div>` : ''}`; } });
  function put(id) {
    if (!scene || !stage) return; if (shown === id) return; if (shown && guns[shown]) guns[shown].visible = false; shown = id; turn = 0; if (!guns[id]) { let g; if (id === 'armour') { if (!hasModel('food.armour')) return; g = new THREE.Group(); const m = new THREE.Mesh(modelGeometry('food.armour'), MAT.solid); m.position.y = -0.2; m.castShadow = true; g.add(m); } else { const gun = createGun(id); g = new THREE.Group(); const b = new THREE.Box3().setFromObject(gun.group), c = b.getCenter(new THREE.Vector3()); gun.group.position.sub(c); g.add(gun.group); } guns[id] = g; scene.add(g); } guns[id].visible = true;
  }
  const list = createListMenu({ input, audio, onPick: (r) => api.buy(r.key), onSelect: (r) => put(items().find((q) => q.key === r.key).id), onClose: () => api.close() });
  const api = {
    get open() { return open; }, get state() { return st; }, items, get showing() { return shown; },
    openMenu() { if (open) return; open = true; st.opens++; t = 0; shown = null; if (scene && stage && light) { lamp = light; lamp.color.set('#ffe2b8'); lamp.distance = 7; } /* the shop's own light comes down over the mat: a new one would make every shader compile again */ list.show(cfg()); },
    close() { if (!open) return; open = false; if (shown && guns[shown]) guns[shown].visible = false; shown = null; if (lamp) lamp.intensity = 0; if (controls) controls.player.character.root.visible = true; list.hide(); },
    /** Buy by key ('ammo:pistol', 'gun:rifle', 'armour'). Returns true if bought. */
    buy(key) {
      const it = items().find((x) => x.key === key); if (!it || blocked(it)) { audio.gunClick?.('dry', 0.6); return false; } wallet.add(-it.price);
      if (it.kind === 'gun') arsenal.give(it.id, WEAPONS[it.id].price.pack); else if (it.kind === 'ammo') arsenal.addAmmo(it.id, WEAPONS[it.id].price.pack); else combat.setArmour(DAMAGE.armour.max); if (!open) hud?.message?.(`${it.label}  -$${it.price}`, 2.2, UI.money); st.bought.push(key); audio.ding?.(it.kind === 'gun' ? 660 : 990); audio.gunClick?.(it.kind === 'gun' && it.id === 'shotgun' ? 'pump' : 'mag', 0.7); if (open) list.render(cfg()); return true;
    },
    update(dt, camera) {
      if (!open || !stage) return; t += dt; turn += dt; const s = stage, k = Math.min(1, t / 0.55), e = k * k * (3 - 2 * k), long = shown && shown !== 'pistol' && shown !== 'armour', fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), rx = fz, rz = -fx, d = (long ? 1.42 : shown === 'armour' ? 1.3 : 0.62) + (1 - e) * 1.1, side = d * 0.3;
      controls.player.character.root.visible = false; const cx = s.x + fx * d - rx * side, cz = s.z + fz * d - rz * side; camera.position.set(cx, s.y + 0.16 + d * 0.17 + (1 - e) * 0.5, cz); camera.lookAt(s.x - rx * side, s.y + 0.03, s.z - rz * side); if (camera.fov !== 42) { camera.fov = 42; camera.updateProjectionMatrix(); }
      const g = guns[shown]; if (g) { const pop = Math.min(1, turn / 0.3), o = 1 - (1 - pop) ** 3; g.position.set(s.x, s.y + 0.05 + Math.sin(t * 1.4) * 0.008 - (1 - o) * 0.12, s.z); g.rotation.set(0.10, s.yaw + (shown === 'armour' ? 0 : Math.PI / 2) + Math.sin(turn * 0.5) * 0.75, 0); } lamp?.position.set(s.x + fx * 0.7 + rx * 0.5, s.y + 0.95, s.z + fz * 0.7 + rz * 0.5); if (lamp) lamp.intensity = 5.5 * e;
    },
  };
  return api;
}
