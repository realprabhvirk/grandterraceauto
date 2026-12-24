// Building kit for the town: oriented frames, a chunk accumulator (solid + glass geometry,
// merged into 2 meshes per chunk), generic multi-storey buildings with window bands and
// parapets, and a shared sign atlas (all shop/civic signs in one texture = 1 draw call).
import * as THREE from 'three';
import { MAT } from '../art/materials.js';
import { box, boxB, merge, paint } from '../utils/geom.js';
import { place } from '../world/scatter.js';

const ROOM = { home: 1, office: 2, shop: 3 };

/** Oriented frame: local +Z = front (fx, fz); local X along the frontage. */
export function frame(cx, cz, fx, fz, y = 0) {
  const rot = Math.atan2(fx, fz), c = Math.cos(rot), s = Math.sin(rot);
  const toW = (lx, lz) => ({ x: cx + lx * c + lz * s, z: cz - lx * s + lz * c });
  return { cx, cz, fx, fz, rot, y, toW };
}

/** Collects geometry + colliders for one chunk of the town. */
/** Large flat surfaces already laid (car parks, forecourts...), so grounds.js does not lay another on top. */
export const PAVED = [];
export function makeChunk(name) {
  const solid = [], glass = [], colliders = [], props = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const grow = (x, z, r = 0) => { minX = Math.min(minX, x - r); maxX = Math.max(maxX, x + r); minZ = Math.min(minZ, z - r); maxZ = Math.max(maxZ, z + r); };
  const ch = {
    name, solid, glass, colliders, props,
    /** Box in frame-local coords (bottom at ly). */
    box(F, w, h, d, lx, ly, lz, color, { glassy = false, jitter } = {}) {
      const p = F.toW(lx, lz);
      grow(p.x, p.z, Math.max(w, d) / 2);
      if (h <= 0.13 && ly < 0.2 && w * d > 30 && !name.startsWith('gr')) { const s = Math.abs(Math.sin(F.rot)), c = Math.abs(Math.cos(F.rot)), hx = (w * c + d * s) / 2, hz = (w * s + d * c) / 2; PAVED.push({ x0: p.x - hx, x1: p.x + hx, z0: p.z - hz, z1: p.z + hz }); }
      (glassy ? glass : solid).push(boxB(w, h, d, p.x, F.y + ly, p.z, color, { rotY: F.rot, jitter }));
    },
    /**
     * Window glass facing +Z with rooms behind it (surfaceMaterial.js): one room per cell, `floor` = the height
     * of that room's floor. cells defaults to rooms about 3.2 m wide.
     */
    pane(F, x0, x1, y0, y1, z, { kind = 'office', cells = Math.max(1, Math.round((x1 - x0) / 3.2)), floor = 0, color = '#4d6577' } = {}) {
      const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
      g.translate((x0 + x1) / 2, (y0 + y1) / 2, z).rotateY(F.rot).translate(F.cx, F.y, F.cz);
      const p = paint(g, `${color.split('@')[0]}@glass`, 0), uv = p.attributes.uv, s = p.attributes.surf, seed = 1 + (Math.abs(Math.round(F.cx * 7.3 + F.cz * 3.1 + x0 * 5.7 + y0 * 11.9)) % 250);
      // Plane triangles in order: (0,1) (0,0) (1,1), (0,0) (1,0) (1,1).
      [[0, 1], [0, 0], [1, 1], [0, 0], [1, 0], [1, 1]].forEach(([u, v], i) => { uv.setXY(i, u * 3 * cells, (v ? y1 : y0) - floor); s.setZ(i, seed); s.setW(i, ROOM[kind]); });
      glass.push(p);
    },
    /** A pane in a metal frame with `bays` lights and optional transom height. */
    glazing(F, x0, x1, y0, y1, { kind = 'shop', bays = Math.max(1, Math.round((x1 - x0) / 1.7)), cells, floor = 0, frame: fr = '#2b2b2e', color, z = 0.03, transom = 0 } = {}) {
      ch.pane(F, x0, x1, y0, y1, z, { kind, cells: cells ?? Math.max(1, Math.round((x1 - x0) / 5)), floor, color });
      const w = x1 - x0, cx = (x0 + x1) / 2;
      ch.box(F, w + 0.12, 0.08, 0.14, cx, y1 - 0.02, z + 0.04, fr); ch.box(F, w + 0.12, 0.08, 0.16, cx, y0 - 0.06, z + 0.05, fr);
      for (let k = 0; k <= bays; k++) ch.box(F, 0.07, y1 - y0, 0.13, x0 + (k * w) / bays, y0, z + 0.035, fr);
      if (transom) ch.box(F, w, 0.06, 0.1, cx, y0 + transom, z + 0.03, fr);
    },
    /** Static collider for a frame-local box. */
    collide(F, w, h, d, lx, ly, lz) {
      const p = F.toW(lx, lz);
      colliders.push({ x: p.x, y: F.y + ly + h / 2, z: p.z, hx: w / 2, hy: h / 2, hz: d / 2, rot: F.rot });
    },
    /** Box that is also solid. */
    block(F, w, h, d, lx, ly, lz, color, opts) { ch.box(F, w, h, d, lx, ly, lz, color, opts); ch.collide(F, w, h, d, lx, ly, lz); },
    finish(parent) {
      const group = new THREE.Group();
      group.name = `town-${name}`;
      // Props merged into this chunk (stealable parked cars) remember their vertex ranges so
      // they can be collapsed out of the merged mesh when they turn into real cars.
      const starts = (list) => { const m = new Map(); let n = 0; for (const g of list) { m.set(g, n); n += g.attributes.position.count; } return m; };
      const sS = starts(solid), sG = starts(glass);
      for (const p of props) {
        p.ranges = { solid: p.solidGeos.map((g) => [sS.get(g), g.attributes.position.count]), glass: p.glassGeos.map((g) => [sG.get(g), g.attributes.position.count]) };
        p.meshes = {};
      }
      if (solid.length) { const m = new THREE.Mesh(merge(solid), MAT.solid); m.castShadow = m.receiveShadow = true; group.add(m); for (const p of props) p.meshes.solid = m; }
      if (glass.length) { const m = new THREE.Mesh(merge(glass), MAT.glass); m.receiveShadow = true; group.add(m); for (const p of props) p.meshes.glass = m; }
      for (const p of props) { delete p.solidGeos; delete p.glassGeos; }
      parent.add(group);
      return { group, x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, r: Math.hypot(maxX - minX, maxZ - minZ) / 2 };
    },
  };
  return ch;
}

/** Remove a merged prop (see finish) from its chunk mesh by collapsing its vertices. */
export function hideProp(p) {
  for (const k of ['solid', 'glass']) {
    const m = p.meshes?.[k];
    if (!m) continue;
    const a = m.geometry.attributes.position;
    for (const [s, n] of p.ranges[k]) a.array.fill(0, s * 3, (s + n) * 3);
    a.needsUpdate = true;
  }
  p.hidden = true;
}

/** The four faces of a block whose front centre is F: each a frame of its own plus its width. */
export function faces(F, w, d) {
  const c = Math.cos(F.rot), s = Math.sin(F.rot), at = (lx, lz, fx, fz) => { const p = F.toW(lx, lz); return frame(p.x, p.z, fx, fz, F.y); };
  return [{ F, w }, { F: at(w / 2, -d / 2, c, -s), w: d }, { F: at(0, -d, -F.fx, -F.fz), w }, { F: at(-w / 2, -d / 2, -c, s), w: d }];
}
/** Blender model standing in a frame. */
export function put(F, id, lx, ly, lz, { rot = 0, ...o } = {}) {
  const p = F.toW(lx, lz);
  return place(id, p.x, F.y + ly, p.z, { rot: F.rot + rot, ...o });
}
/** Flat roof with parapet walls, plant and an access hut. */
export function roofTop(ch, F, w, d, H, { trim = '#efe9dd', roof = '#8d8a84', wall, seed = 0, h = 0.9 } = {}) {
  ch.box(F, w, 0.06, d, 0, H, -d / 2, roof);
  for (const f of faces(F, w, d)) {
    ch.box(f.F, f.w + 0.1, h, 0.28, 0, H - 0.02, -0.09, wall || trim);
    ch.box(f.F, f.w + 0.36, 0.14, 0.52, 0, H + h - 0.04, -0.06, trim);
  }
  const k = Math.abs(Math.round(F.cx + F.cz * 3 + seed));
  if (w > 12 && d > 9) {
    put(F, 'roof.plant', w * (0.12 + (k % 3) * 0.08), H + 0.05, -d * 0.6, { rot: (k % 2) * Math.PI });
    if (w > 20) put(F, 'roof.hut', -w * (0.18 + (k % 4) * 0.05), H + 0.05, -d * 0.5, { rot: ((k >> 1) % 4) * Math.PI / 2, colours: { wall: '#d8d2c6', trim: '#efe9dd' } });
    if (k % 3 === 0) put(F, 'roof.tank', w * 0.36, H + 0.05, -d * 0.32);
  }
}
const WIN = { frame: '#3a3a3c', trim: '#efe9dd', office: '#4d6577' };

/**
 * Generic building: shell, plinth, floor lines, Blender windows on every side, parapet + roof plant.
 * F at the centre of the FRONT face; the building extends backwards (-Z local). clear: [[x0, x1, y0, y1]]
 * areas of the front kept free of windows (doors, signs). entry: a plain glazed street door in the middle.
 */
export function building(ch, F, { w, d, floors, floorH = 3.4, wall, trim = '#efe9dd', roof = '#8d8a84', windows = true, clear = [], entry = true }) {
  const H = floors * floorH;
  ch.block(F, w, H, d, 0, 0, -d / 2, wall);
  roofTop(ch, F, w, d, H, { trim, roof, wall });
  if (entry) {
    clear = [...clear, [-2.4, 2.4, 0, 3]];
    ch.glazing(F, -1.3, 1.3, 0.08, 2.55, { kind: 'office', bays: 2, cells: 1, transom: 2.05 });
    ch.box(F, 3.0, 0.12, 0.12, 0, 0, 0.08, '#8d8478');
    ch.box(F, 3.9, 0.2, 1.5, 0, 2.78, 0.75, trim); ch.box(F, 3.6, 0.03, 1.3, 0, 2.75, 0.75, '#e8e2d2');
    for (const s of [-1, 1]) ch.box(F, 0.24, 2.78, 0.2, s * 1.6, 0, 0.1, trim);
  }
  faces(F, w, d).forEach((f, side) => {
    ch.box(f.F, f.w + 0.16, 0.5, 0.1, 0, 0, 0.03, '#8d8478');
    ch.box(f.F, f.w + 0.3, 0.34, 0.22, 0, H - 0.5, 0.06, trim);
    for (const s of [-1, 1]) ch.box(f.F, 0.55, H - 0.5, 0.1, s * (f.w / 2 - 0.27), 0, 0.045, trim);
    if (!windows) return;
    for (let fl = 0; fl < floors; fl++) {
      if (fl) ch.box(f.F, f.w + 0.12, 0.16, 0.14, 0, fl * floorH - 0.02, 0.04, trim);
      const y = fl * floorH + 0.95, n = Math.floor((f.w - 2.4) / 2.6);
      for (let k = 0; k < n; k++) {
        const x = (k - (n - 1) / 2) * 2.6;
        if (side === 0 && clear.some(([a, b, c, e]) => x + 1.05 > a && x - 1.05 < b && y + 1.8 > c && y - 0.2 < e)) continue;
        put(f.F, 'win.office', x, y, 0, { colours: WIN });
      }
    }
  });
  return H;
}

/** Upper-storey style of shop number k. */
const TOPS = ['a', 'c', 'b'];
/**
 * Dress a shop front (Blender: glazing, tiled riser, striped awning, sign box and the storey above) and add its
 * lettering. The game's own shell, door and collider stay behind it.
 */
export function dressShop(atlas, F, { w = 16.6, k = 0, name, bg, fg, font, wall, awning, frame: fr }) {
  const slim = w < 15, i = Math.abs(k), top = slim ? 'd' : TOPS[i % 3];
  const c = { wall, awning, stripe: '#f2ead8', trim: '#efe9dd', frame: fr || ['#2f3b36', '#3a2f2a', '#26323d', '#2b2b2e'][i % 4], tile: ['#5a6f63', '#7a4a3a', '#34506a', '#8d8478'][i % 4], sign: bg, accent: awning, deck: '#8a6446', roof: '#7b8288', soffit: '#f1ece2', home: '#4d6577', office: '#4d6577', shop: '#5a7183' };
  put(F, slim ? 'shop.front.slim' : 'shop.front.wide', 0, 0, 0, { colours: c });
  put(F, `shop.top.${top}`, 0, 0, 0, { colours: c });
  atlas.sign(F, atlas.row(name, bg, fg, font), w - 1.4, 0.82, 0, 3.95, 0.13);
}

/** One shared canvas atlas of sign texts: rows of 64 px. The town's holds every district's signs. */
export function createSignAtlas(ROWS = 16) {
  const W = 1024, ROW = 64;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = ROW * ROWS;
  const g = canvas.getContext('2d');
  const rows = new Map();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, map: tex, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: 0.15 });
  const quads = [];
  const atlas = {
    tex, mat,
    /** Reserve a row: text on a background colour. Returns the row index. */
    row(text, bg = '#2f3b44', fg = '#f4f1e8', font = 'bold 40px Arial') {
      const key = `${text}|${bg}|${fg}`;
      if (rows.has(key)) return rows.get(key);
      const i = rows.size; if (i >= ROWS) throw Error(`[signs] the sheet is full: ${text}`);
      if (i >= ROWS) console.error(`[gta] sign atlas is full (${ROWS} rows): ${text}`);
      g.fillStyle = bg; g.fillRect(0, i * ROW, W, ROW);
      g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, W / 2, i * ROW + ROW / 2 + 2, W - 40);
      rows.set(key, i);
      tex.needsUpdate = true;
      return i;
    },
    /** A sign face (plane) at frame-local position, facing +Z local. u0/u1 crop the row. */
    sign(F, row, w, h, lx, ly, lz, { u0 = 0, u1 = 1, back = false, tilt = 0 } = {}) {
      const geo = new THREE.PlaneGeometry(w, h);
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) {
        uv.setX(k, u0 + uv.getX(k) * (u1 - u0));
        uv.setY(k, 1 - (row + 1 - uv.getY(k)) * ROW / (ROW * ROWS));
      }
      if (tilt) geo.rotateX(tilt);
      if (back) geo.rotateY(Math.PI);
      geo.rotateY(F.rot);
      const p = F.toW(lx, lz);
      geo.translate(p.x, F.y + ly, p.z);
      quads.push(geo);
    },
    mesh() {
      const m = new THREE.Mesh(quads.length ? merge(quads.map((q) => { q.deleteAttribute('normal'); q.computeVertexNormals(); return q; })) : new THREE.BufferGeometry(), mat);
      m.name = 'town-signs';
      return m;
    },
  };
  return atlas;
}

export { box, boxB };
