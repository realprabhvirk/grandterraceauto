// The tuning menu at Spray N Pray (drive in with no stars): repairs, paint, engine, brakes, tyres, armour, rims, window tint, spoiler and neon.
// Colours, rims, tint and neon can be seen on the car before they are paid for. What is done to Harmz's own car at 62 is kept for next time.
import * as THREE from 'three';
import { UI, esc } from '../ui/uiStyle.js';
import { createListMenu, segments } from '../ui/listMenu.js';
import { banner } from '../ui/banners.js';
import { CAR_MAT } from './carMaterials.js';
import { spoilerMesh } from './carModels.js';
import { setWheelStyle, WHEEL_STYLES } from './wheels.js';

export const TUNE = {
  repair: 100, paint: 250,
  paints: [['Midnight', '#14161b'], ['Pearl', '#f2efe6'], ['Terrace teal', '#1f6e73'], ['Signal red', '#c4281f'], ['Patka orange', '#e2711d'], ['Racing yellow', '#e8b923'], ['Lime', '#8fbf2f'], ['Bottle green', '#1f4a34'], ['Ocean', '#1f55a8'], ['Grape', '#5b2a86'], ['Rose', '#d8688f'], ['Gunmetal', '#4a5058']],
  // Each step: [name, price, what it multiplies]
  engine: [['Street engine', 1500, { engine: 1.12, top: 1.04 }], ['Sport engine', 3500, { engine: 1.26, top: 1.08 }], ['Race engine', 7000, { engine: 1.42, top: 1.13 }]],
  brakes: [['Sport brakes', 900, { brake: 1.25 }], ['Race brakes', 2200, { brake: 1.5 }]],
  tyres: [['Soft tyres', 1400, { grip: 1.1 }]],
  armour: [['Reinforced doors', 1800, { armour: 0.75 }], ['Full plating', 4500, { armour: 0.5 }]],
  rims: [['Alloy rims', 500, 'alloy'], ['Sport rims', 800, 'sport'], ['Black rims', 900, 'black']],
  tint: [['Light tint', 250, 0.66], ['Limousine tint', 450, 0.9]],
  spoiler: 800, neon: 1200, neons: [['Blue', '#2f7bff'], ['Purple', '#a03cff'], ['Pink', '#ff3c9e'], ['Green', '#32ff7a'], ['Orange', '#ff7a1e'], ['White', '#e8f0ff']],
  boot: ['sedan', 'hatch', 'saloon'], save: 'gta-tune', // types a spoiler fits on
};
const LEVELS = ['engine', 'brakes', 'tyres', 'armour'], SEC = { engine: 'Engine', brakes: 'Brakes', tyres: 'Tyres', armour: 'Armour' };
const TEXT = { engine: 'Pulls harder and runs faster.', brakes: 'Stops shorter. The car behind may not.', tyres: 'More grip in corners, wet or dry.', armour: 'Bullets, walls and rockets do less.' };
const glass = {}, neon = {}; let glow = null;
const tintOf = (k) => (glass[k] ??= Object.assign(CAR_MAT.glass.clone(), { opacity: k, color: new THREE.Color('#07090b') }));
function neonOf(color) {
  if (!glow) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 10, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.55, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); glow = new THREE.CanvasTexture(c); }
  return (neon[color] ??= new THREE.MeshBasicMaterial({ color, map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
}
export const canTune = (c) => !!c && !c.dead && !!c.repaint && !c.cfg.air && !c.cfg.boat && !c.cfg.machine && !c.cfg.rig && !c.cfg.body;

/** Put a set of changes on a car: { paint, engine, brakes, tyres, armour (level 0..n), rims, tint, spoiler, neon }. */
export function applyTune(car, m) {
  const base = (car.stock ??= car.cfg), cfg = { ...base }; for (const k of LEVELS) { const l = m[k] || 0; if (l) for (const [f, x] of Object.entries(TUNE[k][l - 1][2])) cfg[f] = (cfg[f] ?? 1) * x; }
  car.cfg = car.body.cfg = cfg; car.tune = m; if (m.paint && m.paint !== car.spawn.paint) car.repaint(m.paint);
  if (m.rims) setWheelStyle(car.wheels.mesh, car.wheels.offset, WHEEL_STYLES.indexOf(m.rims)); car.glassMesh.userData.tint = m.tint ? tintOf(m.tint) : null; if (m.tint) car.glassMesh.material = tintOf(m.tint);
  if (m.spoiler && !car.spoiler) car.model.add(car.spoiler = spoilerMesh(cfg, car.spawn.paint));
  if (m.neon) { if (!car.neon) { car.neon = new THREE.Mesh(new THREE.PlaneGeometry(cfg.W + 1.9, cfg.L + 1.5).rotateX(-Math.PI / 2), neonOf(m.neon)); car.neon.position.set(0, 0.06, cfg.wheelBase / 2 + cfg.frontOverhang - cfg.L / 2); car.neon.renderOrder = 4; car.neon.name = 'neon'; car.model.add(car.neon); } car.neon.material = neonOf(m.neon); car.neon.visible = true; } else if (car.neon) car.neon.visible = false;
}

export function createTuning({ lampLight, controls, wallet, combat, audio, hud, vehicles }) {
  const st = { car: null, shop: null, t: 0, want: null, bought: [], done: null }, money = (n) => `$${n.toLocaleString('en-AU')}`;
  const own = () => (st.car.tune ??= { paint: st.car.spawn.paint });
  /** Every line: what it is, what it costs, and the set of changes the car would have. */
  function items() {
    const m = own(), c = st.car, out = []; if (c.health < 100 || c.dents || c.flats) out.push({ key: 'repair', section: 'Bodywork', label: 'Repair everything', price: TUNE.repair, about: 'Panels, windows, engine. As if nothing had happened.' });
    for (const k of LEVELS) { const l = m[k] || 0, L = TUNE[k]; L.forEach(([label, price], i) => { if (i >= l - 1 && i <= l) out.push({ key: `${k}${i + 1}`, section: SEC[k], label, price, has: i < l, about: TEXT[k], next: { ...m, [k]: i + 1 }, bars: k }); }); }
    TUNE.rims.forEach(([label, price, v], i) => out.push({ key: `rims${i}`, section: 'Rims', label, price, has: m.rims === v, next: { ...m, rims: v }, about: 'Turn heads at every red light.' }));
    TUNE.tint.forEach(([label, price, v], i) => out.push({ key: `tint${i}`, section: 'Windows', label, price, has: m.tint === v, next: { ...m, tint: v }, about: 'Nobody needs to know who is driving.' }));
    if (TUNE.boot.includes(c.type) && (!c.spoiler || m.spoiler)) out.push({ key: 'spoiler', section: 'Extras', label: 'Spoiler', price: TUNE.spoiler, has: !!m.spoiler, next: { ...m, spoiler: 1 }, about: 'Adds nothing you could measure. Looks right.' });
    TUNE.neons.forEach(([label, v], i) => out.push({ key: `neon${i}`, section: 'Neon', label: `${label} neon`, price: TUNE.neon, swatch: v, has: m.neon === v, next: { ...m, neon: v }, about: 'A glow under the car. Best after dark.' }));
    TUNE.paints.forEach(([label, v], i) => out.push({ key: `paint${i}`, section: 'Paint', label, price: TUNE.paint, swatch: v, has: c.spawn.paint.toLowerCase() === v && m.paint === v, next: { ...m, paint: v }, about: 'Two coats and a polish.' }));
    return out;
  }
  const bars = (k, m) => { const c = { ...(st.car.stock || st.car.cfg) }, was = { ...c }; for (const q of LEVELS) for (const [set, o] of [[m, c], [own(), was]]) { const l = set[q] || 0; if (l) for (const [f, x] of Object.entries(TUNE[q][l - 1][2])) o[f] = (o[f] ?? 1) * x; } const row = (n, a, b) => `<div class="gm-stat"><span>${n}</span>${segments(a, 10, b)}</div>`; return row('Speed', was.top / 9, c.top / 9) + row('Power', was.engine / was.mass * 1.35, c.engine / c.mass * 1.35) + row('Brakes', was.brake / 14, c.brake / 14) + row('Armour', 10 - (was.armour ?? 1) * 9, 10 - (c.armour ?? 1) * 9); };
  function cfg() {
    let last = null; const list = items(); st.list = list;
    return { banner: banner('spray', 'SPRAY N PRAY'), title: st.car.cfg.label || 'Workshop', cash: wallet.cash, foot: null,
      rows: list.map((it) => { const section = it.section === last ? null : it.section; last = it.section; return { key: it.key, attr: 'data-k', section, label: it.label, swatch: it.swatch, right: it.has ? 'Fitted' : money(it.price), off: it.has || wallet.cash < it.price }; }),
      desc: (r) => { const it = list.find((q) => q.key === r.key), poor = !it.has && wallet.cash < it.price; return `<div class="gta-d" style="font-size:24px;line-height:1">${esc(it.label)}</div><div style="color:${UI.dim}">${esc(it.about)}</div>${it.next ? bars(it.bars, it.next) : ''}${it.has ? `<div style="margin-top:8px;color:${UI.gold}">Already on the car.</div>` : poor ? `<div style="margin-top:8px;color:${UI.gold}">You are ${money(it.price - wallet.cash)} short.</div>` : ''}`; } };
  }
  /** Show a change on the car without paying (null = as it is). */
  function preview(it) { const c = st.car; if (!c) return; const m = { ...own() }; m.paint ??= c.spawn.paint; const keep = c.tune; applyTune(c, it?.next && !it.bars ? it.next : m); c.tune = keep; }
  const list = createListMenu({ input: controls.input, audio, onPick: (r) => api.buy(r.key), onSelect: (r) => preview(st.list?.find((q) => q.key === r.key)), onClose: () => api.close() });
  const keep = () => { if (!st.car.hero) return; try { localStorage.setItem(TUNE.save, JSON.stringify(st.car.tune)); } catch { /* private window */ } };
  const api = {
    st, TUNE, items, get open() { return !!st.car; }, list,
    openMenu(car, shop) { if (st.car || !canTune(car)) return false; st.car = car; st.shop = shop; st.t = 0; own(); list.show(cfg()); return true; },
    close() { if (!st.car) return; preview(null); lampLight.beam = null; st.car = st.shop = null; list.hide(); st.done?.(); },
    buy(key) {
      const it = items().find((q) => q.key === key), c = st.car; if (!it || it.has || wallet.cash < it.price) { audio.gunClick?.('dry', 0.6); return false; }
      wallet.add(-it.price); if (key === 'repair') combat.repairCar(c); else applyTune(c, it.next); st.bought.push(key); keep(); audio.snap?.(); audio.ding?.(760); list.render(cfg()); return true;
    },
    /** The car stands still and the camera walks slowly round it. */
    update(dt, camera) {
      const c = st.car; if (!c) return; if (c.dead || controls.car !== c) { api.close(); return; } st.t += dt; const b = c.body.body; b.setLinvel({ x: 0, y: Math.min(0, b.linvel().y), z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
      const q = st.shop, a = Math.sin(st.t * 0.22) * 0.5, u = 2.1 * Math.sin(a * 2.2) - 1.1, v = 8.4, x = q.x + q.c * u + q.s * v, z = q.z - q.s * u + q.c * v, p = c.position; camera.position.set(x, q.y + 1.7 + Math.sin(st.t * 0.17) * 0.35, z);
      const rx = q.c, rz = -q.s; camera.lookAt(p.x - rx * 1.05, p.y + 0.55, p.z - rz * 1.05); if (camera.fov !== 46) { camera.fov = 46; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
      const L = (st.lamp ??= { x: 0, y: 0, z: 0, power: 0 }); L.x = p.x + q.s * 2.4 - rx * 0.8; L.y = q.y + 3.1; L.z = p.z + q.c * 2.4 - rz * 0.8; L.power = 16 * Math.min(1, st.t / 0.5); lampLight.beam = L; // the workshop lamp over the car
    },
    /** The car at 62 gets back what was done to it. */
    restore() { const c = vehicles.cars.find((q) => q.hero); if (!c || !canTune(c)) return false; try { const m = JSON.parse(localStorage.getItem(TUNE.save) || 'null'); if (m && typeof m === 'object') { applyTune(c, m); return true; } } catch { /* fresh start */ } return false; },
  };
  void hud; return api;
}
