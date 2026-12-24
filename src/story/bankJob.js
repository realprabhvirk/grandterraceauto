// The Terrace Savings Bank: the teller tells you what you have; the vault in the corner opens for one mission. "The Parade job": tills, a
// charge on the vault door, a bag to fill while the alarm rings, four stars to lose, and the money goes to the wall in the Hoodlands.
import * as THREE from 'three';
import { MAT } from '../art/materials.js';
import { modelGeometry } from '../art/assets.js';
import { G_STATIC } from '../physics/physicsWorld.js';
import { BANK } from '../town/fitOut.js';
import { HOOD } from '../districts/hoodlands.js';

export const JOB = { fuse: 4.5, fill: 13, open: 1.95, reach: 3.1, reward: 12000, repay: 5000, stars: 4, back: 4.6 }; // s; s; door angle (rad); m from the money; $; stars; m that is far enough from the charge

export function createBankJob({ scene, world, controls, physics, weapons, wanted, wallet, hud, audio, puffs, particles, story, combat }) {
  const shop = world.town?.shops.find((s) => s.kind === 'bank'), st = { open: 0, want: 0, fuse: 0, k: 0, charge: false, planted: false, ended: 0 }; if (!shop) return { st, update() {} };
  const F = shop.F, C = JOB, V = BANK.vault, W = physics.world, R = physics.RAPIER, at = (x, z) => F.toW(x, z), hinge = at(V.x - 0.98, V.z), mid = at(V.x, V.z + 0.2), money = at(V.x, V.z - 1.35), y = F.y + 0.05, S = (who, t, s) => story.stage.say(who, t, s);
  const door = new THREE.Mesh(modelGeometry('bank.door'), MAT.solid); door.name = 'vault-door'; door.castShadow = door.receiveShadow = true; door.position.set(hinge.x, y, hinge.z); door.rotation.y = F.rot; shop.inside.add(door);
  const col = W.createCollider(R.ColliderDesc.cuboid(0.96, 1.4, 0.16).setTranslation(mid.x, y + 1.4, mid.z).setRotation({ x: 0, y: Math.sin(F.rot / 2), z: 0, w: Math.cos(F.rot / 2) }).setCollisionGroups(G_STATIC)); physics.tag?.(col, 'door', 'vault');
  const charge = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.1), new THREE.MeshStandardMaterial({ color: '#2b2e33', emissive: '#ff2a1a', emissiveIntensity: 0, roughness: 0.6 })); { const c = at(V.x + 0.25, V.z + 0.28); charge.position.set(c.x, y + 1.15, c.z); } charge.rotation.y = F.rot; charge.visible = false; shop.inside.add(charge);
  if (world.town.hooks) world.town.hooks.bankTeller = () => hud.message(`Your balance is $${wallet.cash.toLocaleString('en-AU')}`, 3); const missions = story.missions, me = () => controls.player.position, d = (p) => Math.hypot(me().x - p.x, me().z - p.z), busy = (i) => missions.active === 'bank' && missions.st.run?.i === i;
  controls.interact.register({ id: 'bank-charge', key: 'E', range: 1.9, enabled: () => busy(2) && !st.planted && controls.mode === 'walk', position: () => ({ x: mid.x, y: me().y, z: mid.z }), label: 'Press E to put the charge on the door', action: () => { st.planted = true; st.fuse = C.fuse; charge.visible = true; audio.gunClick?.('mag', 0.8); hud.message('Get back', 2, '#e5533d'); } });
  const reset = () => { st.want = 0; st.planted = st.charge = false; st.fuse = st.k = 0; charge.visible = false; };
  const hood = { x: HOOD.x, z: HOOD.court.z0 + 3 };

  missions.add({ id: 'bank', name: 'The Parade job', tag: 'Nobody has ever robbed it. Nobody has ever tried.', giver: 'sunny', reward: C.reward, repay: C.repay,
    text: 'The Terrace Savings Bank keeps its money in the corner, behind one round door. Bring a gun, a steady hand and something fast to leave in.',
    end: () => { reset(); world.robbery?.st.robbed.delete(shop.id); }, lost: () => null,
    steps: [
      { text: () => (weapons.arsenal.state.owned.size ? 'Go to the *Terrace Savings Bank* on the Parade' : 'Get a *gun* first'), at: () => ({ x: shop.door.x, z: shop.door.z, r: 3.5, label: 'Terrace Savings Bank' }), need: () => weapons.arsenal.state.owned.size > 0, enter: () => { reset(); world.robbery?.st.robbed.delete(shop.id); } },
      { text: 'Point a gun at the *teller* until the tills are empty', at: () => ({ x: shop.counter.x, z: shop.counter.z, r: 1.6, label: 'Tills', noRoute: true }), enter: (r) => { r.d.n = world.robbery?.st.count ?? 0; S('Harmz', 'Everybody stay calm. This is a stickup, not a yoga class.', 3.4); }, until: (r) => { if ((world.robbery?.st.count ?? 0) > r.d.n) return true; return d(shop.centre) > 70 && r.t > 6 ? 'You walked away' : null; } },
      { text: () => (st.planted ? '*Get back* from the door' : 'Put a charge on the *vault*'), at: () => ({ x: mid.x, z: mid.z, r: 1.3, label: 'Vault', noRoute: true }), until: () => (st.charge ? true : d(shop.centre) > 90 ? 'You walked away' : null) },
      { text: () => `Fill the bag  *${Math.min(100, Math.round(st.k * 100))}%*`, at: () => ({ x: money.x, z: money.z, r: 1.2, label: 'Money', noRoute: true }), enter: () => { wanted.raiseTo(C.stars, 'robbery'); S('Harmz', 'Now that is what I call a savings account.', 3); }, until: (r, dt) => { if (d(money) < C.reach && !controls.player.character.limp) st.k += dt / C.fill; if (st.k >= 1) return true; return d(shop.centre) > 90 ? 'You left without the money' : null; } },
      { text: 'Lose the *police*', enter: () => { hud.message('The bag is full', 2.4, '#7fce86'); S('Harmz', 'Time to go.', 1.8); }, until: (r) => (r.t > 4 && !wanted.stars ? true : null) },
      { text: 'Take the money to the *Hoodlands*', at: () => ({ ...hood, r: 6, label: 'Hoodlands' }) },
    ] });

  return {
    st, shop, door, mid, money, hood, JOB,
    update(dt) {
      if (dt <= 0) return;
      if (missions.active === 'bank') { if (combat.ko) missions.fail('You were taken to hospital'); else if (world.cutscene?.active === 'busted') missions.fail('The police have the money back'); }
      if (st.fuse > 0) { // beeping faster and faster
        const b = st.fuse; st.fuse -= dt; const step = b > 2 ? 0.5 : 0.2; if (Math.floor(b / step) !== Math.floor(st.fuse / step)) { audio.ding?.(1480); charge.material.emissiveIntensity = 3; } else charge.material.emissiveIntensity *= 0.86;
        if (st.fuse <= 0) { const p = new THREE.Vector3(charge.position.x, charge.position.y, charge.position.z); charge.visible = false; world.blast(p, C.back, 85, 'player'); particles.sparks(p, 24); puffs.dust?.(p, 1.6); st.charge = true; st.want = C.open; }
      }
      if (st.open !== st.want) { st.open += (st.want - st.open) * Math.min(1, dt * (st.want ? 5 : 2)); if (Math.abs(st.want - st.open) < 0.01) st.open = st.want; door.rotation.y = F.rot - st.open; col.setEnabled(st.open < 0.4); }
      void scene;
    },
  };
}
