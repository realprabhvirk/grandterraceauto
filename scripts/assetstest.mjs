// Is every Blender-made asset whole? Part 1 reads the files in public/assets (no browser); part 2 opens the game and
// checks that every vehicle, machine and animal in the world has all its parts and that no colour was forgotten.
//   node scripts/assetstest.mjs [files]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LAYERS, SPEC } from '../src/art/surfaces.js';
import { CAR_TYPES } from '../src/vehicles/carTypes.js';

// Thin things that are meant to drop out far away: high brake lamps, chin straps, window hoods, aerials, gun barrels, seat legs, conduits.
// heli.glass: from far away the windows are painted on the body instead.
const THIN = new Set(['hatch.tail', 'sedan.tail', 'suv.tail', 'hat.helmet.m', 'hat.helmet.f', 'hat.combat.m', 'hat.combat.f', 'win.office', 'heli.glass', 'army.turret', 'army.apc', 'army.jeep', 'civic.seats', 'works.panel', 'yard.aircon']);
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), bad = [];
const pyLayers = (file) => read(file).match(/^LAYERS = \[([\s\S]*?)\]/m)[1].split(',').map((s) => s.trim().replace(/['"]/g, '')).filter(Boolean);
assert.deepEqual(pyLayers('tools/blender/kit.py'), LAYERS, 'kit.py layer order');
assert.deepEqual(pyLayers('tools/blender/textures.py'), LAYERS, 'textures.py layer order');
assert.deepEqual(JSON.parse(read('public/assets/surf_layers.json')), LAYERS, 'surf_layers.json layer order');
assert.deepEqual(Object.keys(SPEC), LAYERS, 'surfaces.js SPEC order');

// ---- every pack the game loads ----
const packs = [...read('src/main.js').match(/loadSurfaces\(renderer\), \.\.\.\[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]), models = new Map(); assert.ok(packs.length >= 14, 'the list of packs in main.js');
let tris = 0, bytes = 0;
for (const pack of packs) {
  const head = JSON.parse(read(`public/assets/${pack}.json`)), bin = fs.readFileSync(new URL(`../public/assets/${pack}.bin`, import.meta.url)), buf = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length); bytes += bin.length;
  for (const s of head.slots) { const layer = s.replace('!', '').split('@')[1]; if (layer && !LAYERS.includes(layer)) bad.push(`${pack}: slot ${s} has no such surface`); }
  for (const [id, m] of Object.entries(head.models)) {
    if (models.has(id)) bad.push(`${id}: in two packs`);
    const used = new Set(), lods = m.lods.map(({ verts: n, tris: t, at }, i) => {
      let o = at; const take = (T, len) => { const a = new T(buf, o, len); o += Math.ceil(len * T.BYTES_PER_ELEMENT / 4) * 4; return a; };
      const pos = take(Float32Array, n * 3), nor = take(Int16Array, n * 4); take(Float32Array, n * 2); const surf = take(Uint8Array, n * 4), slot = take(Uint16Array, n), index = take(n > 65535 ? Uint32Array : Uint16Array, t * 3);
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let nan = 0, flat = 0, out = 0;
      for (let k = 0; k < n; k++) for (let a = 0; a < 3; a++) { const v = pos[k * 3 + a]; if (!Number.isFinite(v)) nan++; lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); }
      for (let k = 0; k < n; k++) { if (Math.hypot(nor[k * 4], nor[k * 4 + 1], nor[k * 4 + 2]) < 30000) flat++; if (surf[k * 4] >= LAYERS.length || slot[k] >= head.slots.length) out++; used.add(head.slots[slot[k]]); }
      for (const k of index) if (k >= n) { out++; break; }
      if (!t || nan || out) bad.push(`${id} detail ${i}: ${t} tris, ${nan} NaN, ${out} out of range`);
      if (flat > n * .005) bad.push(`${id} detail ${i}: ${flat} of ${n} corners without a normal`);
      tris += i ? 0 : t; return { t, lo, hi, pos, surf, index };
    });
    for (let i = 1; i < lods.length; i++) {
      if (lods[i].t > lods[0].t) bad.push(`${id}: detail ${i} is heavier than detail 0`);
      const size = lods[0].hi.map((h, a) => h - lods[0].lo[a]), big = Math.max(...size); // far versions must keep the outline
      for (let a = 0; a < 3; a++) if (!(THIN.has(id) || id.endsWith('.night')) && Math.max(Math.abs(lods[i].lo[a] - lods[0].lo[a]), Math.abs(lods[i].hi[a] - lods[0].hi[a])) > .14 * big + .05) bad.push(`${id}: detail ${i} changes size on axis ${a} (${lods[i].lo[a].toFixed(2)}..${lods[i].hi[a].toFixed(2)} for ${lods[0].lo[a].toFixed(2)}..${lods[0].hi[a].toFixed(2)})`);
    }
    models.set(id, { ...lods[0], lods, used, meta: m.meta, pack });
  }
}
const need = (id) => { const m = models.get(id); if (!m) bad.push(`missing model ${id}`); return m; };
const near = (what, got, want, tol) => { if (Math.abs(got - want) > tol) bad.push(`${what}: ${got.toFixed(2)}, wanted ${want.toFixed(2)}`); };

// ---- road vehicles: complete, the right size, wheels that fill their arches, mirrors on both sides ----
for (const [type, cfg] of Object.entries(CAR_TYPES)) {
  for (const part of ['body', 'glass', 'head', 'tail', 'rev', 'band']) need(`${type}.${part}`);
  const b = models.get(`${type}.body`); if (!b) continue;
  near(`${type} length`, b.hi[2] - b.lo[2], cfg.L, .45);
  const inside = (x) => { let n = 0; for (let k = 0; k < b.pos.length; k += 3) if (b.pos[k] * x > cfg.W / 2 + .03 && b.pos[k + 1] > .5) n++; return n; };
  if (!inside(1) || !inside(-1)) bad.push(`${type}: a door mirror is missing`);
}
for (const s of ['alloy', 'sport', 'steel', 'farm']) need(`wheel.${s}`);
for (const k of ['lightbar', 'lamp', 'taxi', 'spoiler']) need(`kit.${k}`);
for (const id of ['tractor.body', 'tractor.glass', 'tractor.lamps', 'harvester.body', 'harvester.glass', 'harvester.lamps', 'harvester.header', 'forklift.body', 'forklift.lamps', 'forklift.load']) need(id);
// ---- animals: head end, tail end, four legs reaching the ground ----
for (const [body, leg, hip] of [['cow', 'cow', .7], ['sheep', 'sheep', .35], ['kelpie', 'dog', .32], ['dog', 'dog', .32]]) {
  need(`${body}.body`); for (const k of ['leg', 'hind']) { const l = need(`${leg}.${k}`); if (l) { near(`${leg}.${k} sole`, l.lo[1], -hip, .02); if (l.hi[1] < .05) bad.push(`${leg}.${k}: does not reach into the body`); } }
}
for (const g of ['pistol', 'smg', 'shotgun', 'rifle']) need(`gun.${g}.body`);
console.log(`Files: ${packs.length} packs, ${models.size} models, ${tris} triangles at full detail, ${(bytes / 1e6).toFixed(1)} MB`);
if (bad.length) { console.log(bad.join('\n')); console.log(`FAIL asset files: ${bad.length} problems`); process.exit(1); }
console.log('PASS asset files: layer order, sizes, normals, far versions, vehicle and animal parts');
