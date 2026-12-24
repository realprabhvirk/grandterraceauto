"""Shared Blender kit for every model in the game (headless, deterministic).

A Part collects faces with a colour slot; the game replaces slot colours at load time, so one model can be
any paint, shirt or wall colour. Export writes one pack per batch:
  <name>.json   { slots, models: { id: { lods:[{ verts, tris, at }], meta } } }
  <name>.bin    per mesh: position f32x3, normal i16x4, uv f32x2, surf u8x4, slot u16, index u32
Coordinates are the game's: +Y up, +Z forward, metres. Triangles are counter-clockwise from outside.
"""
import bpy, bmesh, json, math, os, random, struct
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets')
LAYERS = ['plain', 'asphalt', 'concrete', 'grass', 'soil', 'sand', 'gravel', 'render', 'brick', 'weatherboard', 'rooftile', 'corrugated', 'timber', 'paintedmetal', 'steel', 'fabric', 'skin', 'foliage', 'bark', 'carpet', 'floortile', 'pavers', 'glass', 'carpaint', 'rubber', 'panel', 'leaflitter']

# surf.w by slot name: 255 first tint, 150 second tint, 1-3 a pane with a home / office / shop behind it (its sway is the room's seed).
MASK = {'paint': 255, 'paintb': 255, 'wall': 255, 'roof': 150, 'home': 1, 'office': 2, 'shop': 3}


class Part:
    """Indexed polygon soup: verts, faces (tuples), one slot string per face, smooth flag, optional per-vertex uv/sway/bone."""
    def __init__(self):
        self.v, self.f, self.s, self.sm = [], [], [], []
        self.uv, self.sway, self.bone = {}, {}, {}
        self.nrm, self.shade = {}, {}  # optional fixed normals and occlusion per vertex (foliage)

    def add(self, verts, faces, slot, smooth=True, sway=None, bone=None, uvs=None):
        o = len(self.v)
        self.v.extend([tuple(map(float, p)) for p in verts])
        for i, f in enumerate(faces):
            self.f.append(tuple(o + k for k in f))
            self.s.append(slot[i] if isinstance(slot, list) else slot)
            self.sm.append(smooth)
        n = len(verts)
        if sway is not None:
            for i in range(n): self.sway[o + i] = sway[i] if hasattr(sway, '__len__') else sway
        if bone is not None:
            for i in range(n): self.bone[o + i] = bone[i] if isinstance(bone, list) else bone
        if uvs is not None:
            for i in range(n): self.uv[o + i] = uvs[i]
        return self

    def merge(self, other, m=None):
        o = len(self.v)
        self.v.extend(tuple(m @ Vector(p)) if m else p for p in other.v)
        flip = m is not None and m.determinant() < 0
        for f, s, sm in zip(other.f, other.s, other.sm):
            g = tuple(o + k for k in f)
            self.f.append(g[::-1] if flip else g); self.s.append(s); self.sm.append(sm)
        for k, val in other.nrm.items(): self.nrm[o + k] = (m.to_3x3() @ Vector(val)).normalized() if m else val
        for a, b in ((self.uv, other.uv), (self.sway, other.sway), (self.bone, other.bone), (self.shade, other.shade)):
            for k, val in b.items(): a[o + k] = val
        return self

    def mirror_x(self):
        """Append the x-mirrored copy."""
        c = Part(); c.v = list(self.v); c.f = list(self.f); c.s = list(self.s); c.sm = list(self.sm); c.uv = dict(self.uv); c.sway = dict(self.sway); c.bone = dict(self.bone)
        return self.merge(c, Matrix.Scale(-1, 4, (1, 0, 0)))

    # ---- primitives -------------------------------------------------------------------------
    def box(self, size, at=(0, 0, 0), slot='plain', bevel=0.0, seg=1, rot=None, m=None, sway=None, bone=None):
        """Box centred at `at`; bevel in metres rounds every edge."""
        w, h, d = size
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * h, v.co.z * d))
        if bevel > 0:
            b = min(bevel, min(w, h, d) * 0.49)
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
        return self._bm(bm, slot, at, rot, m, bevel > 0, sway, bone)

    def cyl(self, r0, r1, h, at=(0, 0, 0), slot='plain', seg=16, axis='y', caps=True, bevel=0.0, bseg=1, rot=None, m=None, smooth=True, sway=None, bone=None):
        """Cylinder/cone from r0 (bottom) to r1 (top); `at` is the centre of the bottom cap."""
        prof = [(r0, 0), (r1, h)] if bevel <= 0 else None
        if prof is None:
            prof = []
            for k in range(bseg + 1): a = k / bseg * math.pi / 2; prof.append((r0 - bevel + bevel * math.sin(a), bevel - bevel * math.cos(a)))
            for k in range(bseg + 1): a = k / bseg * math.pi / 2; prof.append((r1 - bevel + bevel * math.cos(a), h - bevel + bevel * math.sin(a)))
        return self.lathe(prof, at, slot, seg, axis, caps, rot, m, smooth, sway, bone)

    def lathe(self, prof, at=(0, 0, 0), slot='plain', seg=16, axis='y', caps=True, rot=None, m=None, smooth=True, sway=None, bone=None, arc=(0, 2 * math.pi)):
        """Revolve (radius, height) pairs, bottom to top. slot may be a list with one entry per band."""
        full = abs(arc[1] - arc[0] - 2 * math.pi) < 1e-6
        if full and prof[0][0] < 1e-6 and prof[-1][0] < 1e-6 and sum((r0 * r0 + r0 * r1 + r1 * r1) * (y1 - y0) for (r0, y0), (r1, y1) in zip(prof, prof[1:])) < 0:
            prof = list(reversed(prof)); slot = list(reversed(slot)) if isinstance(slot, list) else slot  # drawn top to bottom: keep the outside outside
        n = seg if full else seg + 1
        vs, fs, ss = [], [], []
        for r, y in prof:
            for k in range(n):
                a = arc[0] + (arc[1] - arc[0]) * k / seg
                vs.append((r * math.sin(a), y, r * math.cos(a)))
        for j in range(len(prof) - 1):
            for k in range(seg):
                a, b = j * n + k, j * n + (k + 1) % n
                fs.append((a, b, b + n, a + n)); ss.append(slot[j] if isinstance(slot, list) else slot)
        if caps and full:
            if prof[0][0] > 1e-6: fs.append(tuple(reversed(range(n)))); ss.append(ss[0])
            if prof[-1][0] > 1e-6: fs.append(tuple((len(prof) - 1) * n + k for k in range(n))); ss.append(ss[-2] if len(ss) > 1 else ss[-1])
        M = {'y': Matrix.Identity(4), 'x': Matrix.Rotation(-math.pi / 2, 4, 'Z'), 'z': Matrix.Rotation(math.pi / 2, 4, 'X')}[axis]
        T = Matrix.Translation(at) @ (rot.to_4x4() if rot is not None else Matrix.Identity(4)) @ M
        if m is not None: T = m @ T
        p = Part(); p.add(vs, fs, ss, smooth, sway, bone); p._clean()
        return self.merge(p, T)

    def sphere(self, r, at=(0, 0, 0), slot='plain', seg=16, rings=10, scale=(1, 1, 1), rot=None, m=None, half=None, sway=None, bone=None):
        a0, a1 = -math.pi / 2, math.pi / 2
        if half == 'top': a0 = 0
        if half == 'bottom': a1 = 0
        prof = [(r * math.cos(a0 + (a1 - a0) * k / rings), r * math.sin(a0 + (a1 - a0) * k / rings)) for k in range(rings + 1)]
        T = (m if m is not None else Matrix.Identity(4)) @ Matrix.Translation(at) @ (rot.to_4x4() if rot is not None else Matrix.Identity(4)) @ Matrix.Diagonal((*scale, 1))
        return self.lathe(prof, slot=slot, seg=seg, m=T, caps=half is not None, sway=sway, bone=bone)

    def tube(self, pts, r, slot='plain', seg=8, caps=True, closed=False, smooth=True, m=None, sway=None, bone=None, up=(0, 1, 0)):
        """Sweep a circle (r: number or one per point; or (rx, ry)) along a polyline."""
        P = [Vector(p) for p in pts]; n = len(P); vs, fs = [], []
        prev = None
        for i in range(n):
            a = P[(i - 1) % n] if closed or i > 0 else P[0]; b = P[(i + 1) % n] if closed or i < n - 1 else P[-1]
            t = (b - a).normalized()
            if prev is None:
                u = Vector(up); u = u if abs(u.dot(t)) < 0.95 else Vector((1, 0, 0))
                x = u.cross(t).normalized()
            else: x = (prev - t * prev.dot(t)).normalized()
            y = t.cross(x); prev = x
            rr = r[i] if isinstance(r, list) else r
            rx, ry = rr if isinstance(rr, tuple) else (rr, rr)
            for k in range(seg):
                an = 2 * math.pi * k / seg
                vs.append(P[i] + x * math.cos(an) * rx + y * math.sin(an) * ry)
        for i in range(n if closed else n - 1):
            for k in range(seg):
                a, b = i * seg + k, i * seg + (k + 1) % seg
                c, d = ((i + 1) % n) * seg + (k + 1) % seg, ((i + 1) % n) * seg + k
                fs.append((a, b, c, d))
        if caps and not closed:
            fs.append(tuple(reversed(range(seg)))); fs.append(tuple((n - 1) * seg + k for k in range(seg)))
        p = Part(); p.add(vs, fs, slot, smooth, sway, bone)
        return self.merge(p, m)

    def grid(self, rows, slot, smooth=True, flip=False, sway=None, bone=None, uvs=None):
        """Quad strip surface from equally long rows of points. slot: str or fn(row, col)."""
        n = len(rows[0]); fs, ss = [], []
        for j in range(len(rows) - 1):
            for i in range(n - 1):
                q = (j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i)
                s = slot(j, i) if callable(slot) else slot
                if s is None: continue
                fs.append(q[::-1] if flip else q); ss.append(s)
        p = Part(); p.add([q for r in rows for q in r], fs, ss, smooth, sway, bone, uvs); p._clean()
        return self.merge(p)

    def prism(self, outline, z0, z1, slot='plain', axis='z', bevel=0.0, seg=1, m=None, smooth=False, bone=None):
        """Extrude a 2D outline between two offsets along `axis`. Outline is (x, y) for z, (z, y) for x, (x, z) for y."""
        bm = bmesh.new()
        vs = [bm.verts.new((x, y, z0)) for x, y in outline]
        f = bm.faces.new(vs)
        r = bmesh.ops.extrude_face_region(bm, geom=[f])
        for v in r['geom']:
            if isinstance(v, bmesh.types.BMVert): v.co.z = z1
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if bevel > 0: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > 0.6], offset=bevel, segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
        R = {'z': Matrix.Identity(4), 'x': Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1))), 'y': Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))}[axis]
        return self._bm(bm, slot, (0, 0, 0), None, (m if m is not None else Matrix.Identity(4)) @ R, smooth or bevel > 0, None, bone)

    def _bm(self, bm, slot, at, rot, m, smooth, sway, bone):
        T = Matrix.Translation(at) @ (rot.to_4x4() if rot is not None else Matrix.Identity(4))
        if m is not None: T = m @ T
        bm.verts.index_update()
        p = Part(); p.add([v.co[:] for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces], slot, smooth, sway, bone)
        bm.free()
        return self.merge(p, T)

    def _clean(self, eps=1e-6):
        """Drop repeated corners (collapsed quads become triangles or vanish)."""
        F, S, M = [], [], []
        for f, s, sm in zip(self.f, self.s, self.sm):
            out = []
            for k in f:
                if not out or (Vector(self.v[k]) - Vector(self.v[out[-1]])).length > eps: out.append(k)
            while len(out) > 1 and (Vector(self.v[out[0]]) - Vector(self.v[out[-1]])).length <= eps: out.pop()
            if len(out) >= 3: F.append(tuple(out)); S.append(s); M.append(sm)
        self.f, self.s, self.sm = F, S, M

    def tris(self): return sum(len(f) - 2 for f in self.f)


# ---- baking + export ------------------------------------------------------------------------------
def _hemi(n):
    """n cosine-weighted directions around +Z (Fibonacci)."""
    out = []
    for i in range(n):
        r = math.sqrt((i + 0.5) / n); a = i * 2.399963
        out.append((r * math.cos(a), r * math.sin(a), math.sqrt(max(0.0, 1 - r * r))))
    return out


def bake(part, angle=38, ao=None, ao_dist=0.6, rays=40, ground=None, weld=1e-5, occluders=None, ao_floor=0.0):
    """Part -> arrays with smooth-by-angle normals (area weighted) and vertex ambient occlusion."""
    me = bpy.data.meshes.new('m')
    me.from_pydata(part.v, [], part.f)
    slots = sorted(set(part.s)); si = {s: i for i, s in enumerate(slots)}
    for s in slots: me.materials.append(bpy.data.materials.new(s[:50]))
    bm = bmesh.new(); bm.from_mesh(me)
    src = bm.verts.layers.int.new('src'); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    for i, v in enumerate(bm.verts): v[src] = i
    for f, s, sm in zip(bm.faces, part.s, part.sm): f.material_index = si[s]; f.smooth = sm
    # Weld coincident points (keeps smoothing across separately built patches), but never across uv/bone seams.
    if weld and not part.uv: bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=weld)
    bmesh.ops.dissolve_degenerate(bm, edges=list(bm.edges), dist=1e-6)
    bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method='BEAUTY', ngon_method='BEAUTY')
    bm.normal_update()
    lim = math.radians(angle)
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(3.2) < lim and all(f.smooth for f in e.link_faces)
    bm.verts.index_update(); bm.faces.ensure_lookup_table(); bm.verts.ensure_lookup_table()
    # Corner normals: area-and-angle weighted over faces reachable without crossing a sharp edge.
    ntri = len(bm.faces)
    P = np.zeros((ntri * 3, 3)); N = np.zeros((ntri * 3, 3)); SL = np.zeros(ntri * 3, int); SRC = np.zeros(ntri * 3, int); VI = np.zeros(ntri * 3, int)
    area = {f.index: f.calc_area() for f in bm.faces}
    k = 0
    for f in bm.faces:
        for lp in f.loops:
            acc = Vector((0, 0, 0)); seen = {f.index}; stack = [f]
            while stack:
                g = stack.pop()
                gl = next(l for l in g.loops if l.vert == lp.vert)
                acc += g.normal * (area[g.index] * max(gl.calc_angle(), 1e-3) + 1e-12)
                for e in (gl.edge, gl.link_loop_prev.edge):
                    if not e.smooth: continue
                    for h in e.link_faces:
                        if h.index not in seen: seen.add(h.index); stack.append(h)
            n = acc.normalized() if acc.length > 0 else f.normal
            P[k] = lp.vert.co; N[k] = n; SL[k] = f.material_index; SRC[k] = lp.vert[src]; VI[k] = lp.vert.index; k += 1
    # Ambient occlusion per unique (vertex, normal).
    A = np.ones(ntri * 3)
    if ao:
        # Slots ending in '!' are thin trim lying on another surface: shaded, but they do not shade it.
        tree = BVHTree.FromPolygons([v.co[:] for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces if not slots[f.material_index].endswith('!')], epsilon=0.0)
        extra = [BVHTree.FromPolygons(o.v, o.f) for o in (occluders or [])]
        H = _hemi(rays); memo = {}
        for i in range(ntri * 3):
            key = (VI[i], round(N[i][0], 2), round(N[i][1], 2), round(N[i][2], 2))
            if key not in memo:
                n = Vector(N[i]); t = n.orthogonal().normalized(); b = n.cross(t); o = Vector(P[i]) + n * 0.004
                occ = 0.0
                for x, y, z in H:
                    d = t * x + b * y + n * z; best = ao_dist
                    for tr in (tree, *extra):
                        hit = tr.ray_cast(o, d, best)
                        if hit[0] is not None: best = min(best, hit[3])
                    if ground is not None and d.y < -1e-4: best = min(best, max(0.0, (ground - o.y) / d.y))
                    occ += 1 - best / ao_dist
                memo[key] = max(ao_floor, 1 - ao * occ / len(H))
            A[i] = memo[key]
    for i in range(ntri * 3):
        if SRC[i] in part.nrm: N[i] = part.nrm[SRC[i]]
        if SRC[i] in part.shade: A[i] = part.shade[SRC[i]]
    bm.free(); bpy.data.meshes.remove(me)
    return dict(P=P, N=N, slot=SL, src=SRC, ao=A, slots=slots, part=part)


def _soft_uv(b):
    """Planar uv along each face's dominant axis: neighbours on a curved panel share corners, so packs stay small."""
    T = b['P'].reshape(-1, 3, 3); fn = np.abs(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); ax = np.argmax(fn, 1)
    u = np.where((ax == 0)[:, None], T[:, :, 2], T[:, :, 0]); v = np.where((ax == 1)[:, None], T[:, :, 2], T[:, :, 1])
    return np.stack([u, v], 2).reshape(-1, 2)


def _uv(b, tiles_xz=0.96, soft=False):
    """Same rule as addSurface() in src/utils/geom.js: metres on walls, slopes and flats. Curved parts keep one axis per smooth face."""
    if soft and not b['part'].uv: return _soft_uv(b)
    P, n = b['P'], len(b['P'])
    T = P.reshape(-1, 3, 3)
    fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    flat = np.abs(fn[:, 1]) >= tiles_xz
    t = np.stack([fn[:, 2], np.zeros(len(fn)), -fn[:, 0]], 1); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    t[flat] = np.array([1.0, 0, 0]) - fn[flat] * fn[flat][:, :1]; t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    q = np.cross(fn, t)
    uv = np.stack([np.einsum('ijk,ik->ij', T, t), np.einsum('ijk,ik->ij', T, q)], 2).reshape(n, 2)
    part = b['part']
    if part.uv:
        for i, s in enumerate(b['src']):
            if s in part.uv: uv[i] = part.uv[s]
    return uv


class Pack:
    def __init__(self, name, soft=False): self.name, self.slots, self.models, self.blob, self.soft = name, [], {}, bytearray(), soft

    def add(self, mid, lods, meta=None):
        """lods: list of baked dicts, best first."""
        out = []
        for b in lods:
            uv = _uv(b, soft=self.soft); n = len(b['P']); part = b['part']
            sm = []
            for s in (x.rstrip('!') for x in b['slots']):
                if s not in self.slots: self.slots.append(s)
                sm.append(self.slots.index(s))
            slot = np.array(sm)[b['slot']]
            layer = np.array([LAYERS.index(s.split('@')[1]) if '@' in s else 0 for s in self.slots])[slot]
            sway = np.array([part.sway.get(s, 0) for s in b['src']]); bone = np.array([part.bone.get(s, 0) for s in b['src']])
            if not part.bone: bone = np.array([MASK.get(s.split('@')[0], 0) for s in self.slots])[slot]  # tint mask for instanced copies, room kind for panes
            q = np.rint(np.clip(b['N'], -1, 1) * 32767).astype('<i2')
            aoq = np.rint(np.clip(1 - b['ao'], 0, 1) * 255).astype('u1')
            rec = np.zeros(n, dtype=[('p', '<f4', 3), ('n', '<i2', 4), ('uv', '<f4', 2), ('s', 'u1', 4), ('c', '<u2')])
            rec['p'] = np.round(b['P'], 5); rec['n'][:, :3] = q; rec['uv'] = np.round(uv, 4)
            rec['s'][:, 0] = layer; rec['s'][:, 1] = aoq; rec['s'][:, 2] = np.clip(sway, 0, 255); rec['s'][:, 3] = bone; rec['c'] = slot
            uniq, inv = np.unique(rec, return_inverse=True)
            at = len(self.blob)
            for k in ('p', 'n', 'uv', 's', 'c'): self.blob += uniq[k].tobytes(); self.blob += b'\0' * (-len(self.blob) % 4)
            self.blob += inv.astype('<u4').tobytes()
            out.append(dict(verts=int(len(uniq)), tris=int(n // 3), at=at))
        self.models[mid] = dict(lods=out, meta=meta or {})
        print(f'  {mid}: ' + ' / '.join(str(o['tris']) for o in out) + ' tris', flush=True)

    def save(self):
        os.makedirs(OUT, exist_ok=True)
        with open(os.path.join(OUT, self.name + '.bin'), 'wb') as f: f.write(self.blob)
        with open(os.path.join(OUT, self.name + '.json'), 'w') as f: json.dump(dict(slots=self.slots, models=self.models), f, separators=(',', ':'))
        print(f'{self.name}: {len(self.models)} models, {len(self.blob) / 1e6:.2f} MB', flush=True)


# ---- small maths ----------------------------------------------------------------------------------
def lerp(a, b, t): return a + (b - a) * t
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x): t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)


def curve(points):
    """Monotone cubic through (x, y) points -> callable."""
    pts = sorted(points); xs = [p[0] for p in pts]; ys = [p[1] for p in pts]; n = len(pts)
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) for i in range(1, n - 1)] + [d[-1]]

    def f(x):
        if x <= xs[0]: return ys[0]
        if x >= xs[-1]: return ys[-1]
        i = next(k for k in range(n - 1) if x <= xs[k + 1]); h = xs[i + 1] - xs[i]; t = (x - xs[i]) / h
        return (2 * t ** 3 - 3 * t * t + 1) * ys[i] + (t ** 3 - 2 * t * t + t) * h * m[i] + (3 * t * t - 2 * t ** 3) * ys[i + 1] + (t ** 3 - t * t) * h * m[i + 1]
    return f


# ---- shared by the model scripts ------------------------------------------------------------------
FACE = {'z': 0, 'x': math.pi / 2, '-z': math.pi, '-x': -math.pi / 2}
def at(x, y, z, face='z'): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(FACE[face], 4, 'Y')
def turn(a, axis='Y'): return Matrix.Rotation(a, 4, axis)
def move(x, y, z): return Matrix.Translation((x, y, z))


def bx(P, x0, x1, y0, y1, z0, z1, slot, bevel=0, m=None, rot=None):
    return P.box((abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), slot, bevel, m=m, rot=rot)


def bar(P, a, b, r, slot, seg=8, m=None):
    """Straight round bar between two points."""
    return P.tube([a, b], r, slot, seg, m=m, up=(0, 0, 1) if abs((Vector(b) - Vector(a)).normalized().y) > .9 else (0, 1, 0))


def beam(P, a, b, w, h, slot, bevel=0, m=None):
    """Straight square timber between two points: w across, h upright."""
    A, B = Vector(a), Vector(b); d = B - A; L = d.length; d.normalize()
    x = Vector((0, 1, 0)).cross(d); x = Vector((1, 0, 0)) if x.length < 1e-3 else x.normalized(); y = d.cross(x)
    T = Matrix((( x.x, y.x, d.x, (A.x + B.x) / 2), (x.y, y.y, d.y, (A.y + B.y) / 2), (x.z, y.z, d.z, (A.z + B.z) / 2), (0, 0, 0, 1)))
    return P.box((w, h, L), (0, 0, 0), slot, bevel, m=(m @ T if m else T))


def audit(mid, P):
    """Mistakes a picture can hide: closed shells that are inside out, and loose parts that touch nothing."""
    ids, up = {}, []
    def find(k):
        while up[k] != k: up[k] = up[up[k]]; k = up[k]
        return k
    def vid(p):
        q = tuple(round(c * 2000) for c in p)
        if q not in ids: ids[q] = len(up); up.append(len(up))
        return ids[q]
    F = [[vid(P.v[k]) for k in f] for f in P.f]
    for f in F:
        for k in f[1:]: up[find(k)] = find(f[0])
    comp = {}
    for f, g, s in zip(F, P.f, P.s): comp.setdefault(find(f[0]), []).append((f, g, s))
    if len(comp) > 900: return  # foliage
    out, boxes = [], []
    for c in comp.values():
        pts = [P.v[k] for _, g, _ in c for k in g]; lo = [min(p[i] for p in pts) for i in range(3)]; hi = [max(p[i] for p in pts) for i in range(3)]; boxes.append((lo, hi, c[0][2]))
        edges, vol = {}, 0.0
        for f, g, _ in c:
            for a, b in zip(f, f[1:] + f[:1]): edges[(a, b)] = edges.get((a, b), 0) + 1
            o = Vector(P.v[g[0]]) - Vector(pts[0])
            for i in range(1, len(g) - 1): vol += o.dot((Vector(P.v[g[i]]) - Vector(pts[0])).cross(Vector(P.v[g[i + 1]]) - Vector(pts[0]))) / 6
        closed = all(edges.get((b, a), 0) == n for (a, b), n in edges.items())
        if closed and vol < -1e-7: out.append(f'INSIDE OUT {c[0][2]} at {[round((a + b) / 2, 2) for a, b in zip(lo, hi)]}')
    if len(boxes) > 1 and not mid.endswith(('.glass', '.lamps', '.night')):
        for i, (lo, hi, s) in enumerate(boxes):
            if lo[1] < .03 or s.endswith('!'): continue  # stands on the ground / painted on
            if not any(j != i and all(lo[k] - .012 <= h[k] and hi[k] + .012 >= l[k] for k in range(3)) for j, (l, h, _) in enumerate(boxes)): out.append(f'FLOATING {s} at {[round((a + b) / 2, 2) for a, b in zip(lo, hi)]}')
    for o in out[:30]: print(f'  CHECK line {mid}: {o}')


def add_model(pk, mid, fn, ao=None, levels=3, angle=35, **meta):
    """fn(level) -> Part, for detail levels 0 (close) to 2 (far)."""
    ao = dict(ao=.8, ao_dist=.45, rays=20, ground=0) if ao is None else ao
    audit(mid, fn(0))
    lods = [bake(fn(L), angle, **(ao if L == 0 else {**ao, 'rays': 12} if ao and L == 1 else {})) for L in range(levels)]
    if any(s.split('@')[0] in ('home', 'office', 'shop') for b in lods for s in b['slots']): meta['rooms'] = True
    pk.add(mid, lods, meta)


_ROOM = random.Random(62)
def room_seed(n): _ROOM.seed(n)  # the same rooms at every detail level
def pane(P, x0, x1, y0, y1, z, kind='home', floor=0.0, cells=1, m=None):
    """Window glass with a room behind it (slots home / office / shop)."""
    q = Part(); q.add([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(0, 1, 2, 3)], kind + '@glass', False, sway=_ROOM.randrange(1, 255), uvs=[(0, y0 - floor), (3 * cells, y0 - floor), (3 * cells, y1 - floor), (0, y1 - floor)])
    return P.merge(q, m)


# ---- wings and lettering ---------------------------------------------------------------------------
def foil(c, t, n):
    """Closed aerofoil outline, chord c along z (leading edge at z = 0, trailing at -c): list of (z, y)."""
    up = []
    for k in range(n + 1):
        u = (1 - math.cos(math.pi * k / n)) / 2; y = 5 * t * (.2969 * math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4); up.append((-u * c, y * c))
    return up + [(z, -y * .75) for z, y in reversed(up[1:-1])]
def wing(P, secs, slot, n, tip=True, s=1, vertical=False, m=None):
    """secs: (span position, y, leading edge z, chord, thickness)."""
    rows = []
    for x, y, z, c, t in secs:
        o = foil(c, t, n); o.append(o[0]); rows.append([(s * x, y + b, z + a) if not vertical else (b, x, z + a) for a, b in o])
    q = Part(); q.grid(rows, slot, True, (s > 0) != vertical)
    if tip: q.add(rows[-1][:-1], [tuple(range(len(rows[-1]) - 1)) if (s > 0) == (not vertical) else tuple(reversed(range(len(rows[-1]) - 1)))], slot if isinstance(slot, str) else slot(len(rows) - 2, 0), False)
    return P.merge(q, m)
def letters(txt, size):
    """Flat text as triangles in (x, y), centred on x, cut into strips so it can follow a curved skin."""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = txt; cu.size = size; cu.align_x = 'CENTER'; cu.offset = size * .018; cu.resolution_u = 3
    ob = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(ob); me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces)
    for k in range(1, 6): bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=(0, size * .72 * k / 6, 0), plane_no=(0, 1, 0))
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.verts.index_update(); V = [v.co[:2] for v in bm.verts]; F = [tuple(v.index for v in f.verts) if f.normal.z > 0 else tuple(reversed([v.index for v in f.verts])) for f in bm.faces]
    bm.free(); bpy.data.objects.remove(ob); return V, F
