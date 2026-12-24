"""Cars, bus, van and wheels: lofted bodies with real openings, cabins, lamps, shut lines and arches.

  blender -b --factory-startup --python tools/blender/cars.py [-- type ...]
Dimensions come from config.json (dumped from src/vehicles/carTypes.js), so they match the physics.
Slots 'paint' and 'band' take the car's colour and livery at load time.
"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

CFG = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'config.json')))
PAINT, TRIM, SEAL = 'paint@carpaint', '#26272a@plain', '#161719@rubber'
CHROME, DARK, INNER, SEAT = '#c8ccc9@steel', '#17181a@plain', '#2c2d30@plain', '#3a3c40@fabric'
PLATE = '#f2efe6@paintedmetal'

STYLE = {  # visual-only tuning per type
    'hatch': dict(cab1=.88, roof1=.12, nose=0.20, tail=0.02, cab0=0.10, roof0=0.42, tumble=0.17, rz=0.52, rr=0.34, n=2.7, nr=3.2, crown=0.055, bow=0.10, flare=0.012, roofarc=0.05),
    'sedan': dict(nose=0.20, tail=0.03, cab0=.93, roof0=1.62, cab1=1.08, roof1=.30, tumble=0.18, rz=0.58, rr=0.42, n=2.6, nr=2.9, crown=0.06, bow=0.11, flare=0.012, roofarc=0.045),
    'ute': dict(nose=0.13, tail=0.03, cab0=None, roof0=None, tumble=0.13, rz=0.40, rr=0.14, n=3.4, nr=5.0, crown=0.05, bow=0.07, flare=0.03, roofarc=0.03),
    'suv': dict(nose=0.13, tail=0.02, cab0=0.15, roof0=0.34, tumble=0.11, rz=0.38, rr=0.13, n=3.4, nr=6.0, crown=0.05, bow=0.07, flare=0.03, roofarc=0.03),
    'van': dict(cab1=1.98, roof1=1.02, nose=0.16, tail=0.02, cab0=0.02, roof0=0.09, tumble=0.10, rz=0.50, rr=0.11, n=2.9, nr=5.0, crown=0.05, bow=0.10, flare=0.012, roofarc=0.02),
}
SIDE = curve([(0, .075), (.05, .024), (.14, .010), (.30, .006), (.45, .002), (.60, .007), (.665, .016), (.69, .004), (.715, 0), (.755, .004), (.86, .012), (.94, .028), (1, .078)])
FRONT = curve([(0, .11), (.05, .030), (.14, .002), (.32, 0), (.41, .005), (.455, .026), (.60, .034), (.70, .042), (.80, .056), (.90, .082), (.95, .115), (1, .18)])
REAR = curve([(0, .12), (.05, .025), (.14, 0), (.32, 0), (.40, .005), (.445, .030), (.56, .040), (.66, .044), (.78, .046), (.90, .052), (.95, .070), (1, .115)])
ROWS = {0: [0, .05, .14, .30, .40, .425, .45, .50, .55, .60, .665, .69, .715, .755, .86, .93, .965, .985, 1], 1: [0, .10, .42, .60, .70, .94, 1]}
COLS = {0: [0, 1, 2, 3, 4, 5, 6, 7, 8], 1: [0, 3, 5, 6, 7, 8]}
HOODX = [0, .22, .43, .61, .75, .85, .92, .97, 1]


def ramp(t, c=0.12):
    """0..1 with both corners rounded over c."""
    t = clamp(t, -c, 1 + c)
    lo = 0 if t <= -c else (t + c) ** 2 / (4 * c) if t < c else t
    hi = 1 if t >= 1 + c else 1 - (1 + c - t) ** 2 / (4 * c) if t > 1 - c else t
    return lo if t < 0.5 else hi


class Body:
    def __init__(s, typ):
        c = s.c = CFG['cars'][typ]; st = s.st = STYLE[typ]; s.typ = typ
        s.zf = c['wheelBase'] / 2 + c['frontOverhang']; s.zr = s.zf - c['L']
        s.hw = c['W'] / 2 - 0.035; s.yb = c['clearance']; s.belt = c['belt']; s.roof = c['roof']
        s.zcf, s.zcr = s.zf - st['rz'], s.zr + st['rr']
        s.cab1, s.roof1 = st.get('cab1', c['cabin'][1]), st.get('roof1', c['roofSpan'][1])
        s.cab0 = c['cabin'][0] if st['cab0'] is None else s.zr + st['cab0']
        s.roof0 = c['roofSpan'][0] if st['roof0'] is None else s.zr + st['roof0']
        nose, tail = s.belt - st['nose'], s.belt - st['tail']
        s.ysh = curve([(s.zr, tail - .015), (s.zr + .3, tail), (min(s.cab0, -.6), s.belt + .012), (0, s.belt), (s.cab1, s.belt - .02), (lerp(s.cab1, s.zf, .55), lerp(s.belt, nose, .42)), (s.zf, nose)])
        s.ra = c['wheelR'] + 0.065; s.axles = (c['wheelBase'] / 2, -c['wheelBase'] / 2)

    # -- plan outline: parameter p in [0, 1] front corner, z on the sides, [0, 1] rear corner
    def plan(s, seg, t):
        if seg == 'f': n, R, z0, sg = s.st['n'], s.st['rz'], s.zcf, 1
        elif seg == 'r': n, R, z0, sg = s.st['nr'], s.st['rr'], s.zcr, -1
        else: return s.hw * (1 - 0.018 * ((t - 0) / 2.4) ** 4), t
        a = t * math.pi / 2
        hw = s.plan('s', z0)[0]
        return hw * math.sin(a) ** (2 / n), z0 + sg * R * max(0.0, math.cos(a)) ** (2 / n)

    def pnorm(s, seg, t):
        if seg == 's': a, b = s.plan('s', t + .01), s.plan('s', t - .01)
        else:
            h = .004; a, b = s.plan(seg, clamp(t - h)), s.plan(seg, clamp(t + h))
            if seg == 'r': a, b = b, a
        dx, dz = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dz) or 1
        return (-dz / l, dx / l) if seg == 'zz' else (max(-dz / l, 0) if False else -dz / l, dx / l)

    def shoulder(s, seg, t):
        x, z = s.plan(seg, t); y = s.ysh(z)
        if seg != 's':
            f = clamp(x / (s.plan('s', 0)[0]))
            y += s.st['crown'] * (1 - f * f) * (.55 if seg == 'f' else .35)
        return y

    def bottom(s, seg, t):
        y = s.yb
        if seg == 'f': y += .035 * math.cos(t * math.pi / 2)
        if seg == 'r': y += .07 * math.cos(t * math.pi / 2)
        return y

    def wall(s, seg, t, fy, off=0.0, arch=False):
        """Point on the lower body: perimeter position + height fraction (0 sill .. 1 shoulder)."""
        x, z = s.plan(seg, t); nx, nz = s.pnorm(seg, t)
        y0, y1 = s.bottom(seg, t), s.shoulder(seg, t)
        y = y0 + (y1 - y0) * fy
        flare = 0
        if seg == 's':
            for zc in s.axles:
                d = abs(z - zc)
                if arch and d < s.ra + 1e-6: y = min(max(y, s.c['wheelR'] + math.sqrt(max(0, s.ra ** 2 - d * d))), y1 - .03) if fy < .97 else y
                r = math.hypot(z - zc, y - s.c['wheelR']); flare += s.st['flare'] * (1 - smooth(s.ra, s.ra + .16, r))
            fy = (y - y0) / (y1 - y0)
        w = math.sin(t * math.pi / 2) ** 3 if seg != 's' else 1
        ins = SIDE(fy) if seg == 's' else lerp((FRONT if seg == 'f' else REAR)(fy), SIDE(fy), w)
        k = off + flare - ins
        return Vector((x + nx * k, y, z + nz * k))

    def wnormal(s, seg, t, fy):
        h = .01
        a = s.wall(seg, t + (h if seg == 's' else 0) if seg == 's' else clamp(t - .02), fy); b = s.wall(seg, t - h if seg == 's' else clamp(t + .02), fy)
        if seg == 'r': a, b = b, a
        u, d = s.wall(seg, t, min(1, fy + .02)), s.wall(seg, t, max(0, fy - .02))
        return (b - a).cross(u - d).normalized() * (1 if (b - a).length > 0 else 0)

    def fy(s, z, y): y0, y1 = s.bottom('s', z), s.shoulder('s', z); return (y - y0) / (y1 - y0)
    def side(s, z, y, off=0.0): return s.wall('s', z, s.fy(z, y), off)

    # -- greenhouse
    def g(s, z):
        if z > (s.cab0 + s.cab1) / 2: return ramp((s.cab1 - z) / (s.cab1 - s.roof1), .10)
        return ramp((z - s.cab0) / max(.02, s.roof0 - s.cab0), .10)

    def deck(s, i, edge, zc):
        """Point of column i (0 centre .. 8 shoulder) for a row whose shoulder point is `edge` and centre z is zc."""
        xe, ye, ze = edge; g = s.g(ze); H = s.roof - ye; m = smooth(0, .07, g)
        hood = xe * HOODX[i]
        xb = xe - (.03 if s.typ == 'van' else .045); xw = lerp(xe, s.hw, m) - .051 - g * s.st['tumble']; x6 = min(xw, xe - .02); x5 = min(xw - .055, xe - .045)
        cab = xe if i == 8 else xb if i == 7 else x6 if i == 6 else x5 * [0, .27, .53, .77, .93, 1][i]
        x = lerp(hood, cab, m)
        w = (1 - (x / xe) ** 2) ** .8 if xe > 0 else 1
        z = lerp(ze, zc, w)
        fr = smooth(s.roof1 - .55, s.roof1, ze) * (1 - smooth(s.cab1 + .02, s.cab1 + .45, ze)); rr = (1 - smooth(s.roof0, s.roof0 + .5, ze)) * smooth(s.cab0 - .35, s.cab0, ze)
        z += s.st['bow'] * w * fr - .05 * w * rr
        u = (ze - (s.roof0 + s.roof1) / 2) / max(.4, (s.roof1 - s.roof0) / 2 + .25)
        H -= s.st['roofarc'] * clamp(u * u, 0, 1.4)
        y = ye + s.st['crown'] * (1 - (x / xe) ** 2) * (1 - m)
        if i <= 7: y += .010 * (1 - 0)
        if i == 6: y = max(y, ye + g * (H - .085))
        elif i <= 5: y = max(y, ye + g * (H - .040 * (x / max(x5, .01)) ** 2 - .012))
        return Vector((x, y, z))

    def stations(s, lod):
        keys = {round(z, 4) for z in (s.cab1, s.roof1, s.cab0, s.roof0) if s.zcr < z < s.zcf}
        for z in (s.cab1 + .05, s.cab1 - .05, s.roof1 + .05, s.roof1 - .06, s.cab0 - .04, s.cab0 + .04, s.roof0 - .04, s.roof0 + .06):
            if s.zcr < z < s.zcf and lod == 0: keys.add(round(z, 4))
        for a, b in s.windows():
            keys |= {round(a, 4), round(b, 4)}
        if s.typ == 'ute':
            t0, t1 = s.tub(); keys |= {round(t0, 4), round(t0 + .012, 4), round(t1, 4), round(t1 - .012, 4)}
        arcs = set()
        n = 12 if lod == 0 else 6
        for zc in s.axles:
            for k in range(n + 1): arcs.add(round(zc + s.ra * math.cos(math.pi * k / n), 4))
            arcs |= {round(zc + s.ra + .003, 4), round(zc - s.ra - .003, 4)}
        out = sorted(z for z in keys | arcs if s.zcr + .005 < z < s.zcf - .005)
        res = []
        for z in out:  # drop near-duplicates, but keep the vertical step at the arch ends
            if res and z - res[-1] < (.02 if lod == 0 else .045) and not (z in arcs and res[-1] in arcs) and not (z in keys and res[-1] in keys):
                if z in arcs: res[-1] = z
                continue
            res.append(z)
        gap = .15 if lod == 0 else .6; full = [res[0]]
        for z in res[1:]:
            k = max(1, math.ceil((z - full[-1]) / gap)); a = full[-1]
            full += [a + (z - a) * (q + 1) / k for q in range(k)]
        return full[::-1]  # front to back

    def windows(s):
        """Side glass spans (rear z, front z)."""
        f = s.cab1 - .30; r = s.roof0 + .02
        if s.typ in ('hatch', 'suv'): r = s.roof0 + .10
        if s.typ == 'ute': return [(s.cab0 + .08, f)]
        if s.typ == 'van': return [(.42, f)]
        if s.typ == 'suv': b, q = -.12, -1.02; return [(r, q - .05), (q + .05, b - .05), (b + .05, f)]
        b = {'sedan': -.02, 'hatch': -.22}[s.typ]
        return [(s.cab0 + .16 if s.typ == 'sedan' else r, b - .05), (b + .05, f)]

    def tub(s): return s.c['tray'][0], s.c['cabin'][0] - .10


def shell(B, lod):
    """Outer skin (full width). Returns Part with 'glassW' / 'glassR' / 'glassS' marker slots."""
    s = B; rows, cols = ROWS[lod], COLS[lod]; K = len(cols) - 1
    # Front/rear edge parameters whose x matches the hood columns.
    hwf = s.plan('s', s.zcf)[0]; hwr = s.plan('s', s.zcr)[0]; XK = .80
    pf = [2 / math.pi * math.asin(clamp((HOODX[i] * XK) ** (s.st['n'] / 2))) for i in cols]
    pr = [2 / math.pi * math.asin(clamp((HOODX[i] * XK) ** (s.st['nr'] / 2))) for i in cols]
    m = 6 if lod == 0 else 3
    cf = [lerp(pf[-1], 1, k / m) for k in range(1, m + 1)]; cr = [lerp(pr[-1], 1, k / m) for k in range(1, m + 1)]
    per = [('f', t) for t in pf] + [('f', t) for t in cf[:-1]] + [('s', s.zcf)] + [('s', z) for z in s.stations(lod)] + [('s', s.zcr)] + [('r', t) for t in cr[:-1][::-1]] + [('r', t) for t in pr[::-1]]
    P = Part()
    P.grid([[s.wall(seg, t, fy, arch=True) for seg, t in per] for fy in rows], PAINT, flip=False)
    # Deck rows: one per side perimeter point, front row and back row are the ends of the fascias.
    side = per[K:len(per) - K]
    edge = [s.wall(seg, t, 1) for seg, t in side]
    f0, r0 = s.wall('f', 0, 1), s.wall('r', 0, 1)
    ef, er = edge[0].z, edge[-1].z
    s.bowz = lambda z: z + (f0.z - ef) * (1 - smooth(0, .55, ef - z)) ** 1.5 - (er - r0.z) * (1 - smooth(0, .4, z - er)) ** 1.5
    drows, zs = [], []
    for j, e in enumerate(edge):
        if j == 0: row = [s.wall('f', t, 1) for t in pf]
        elif j == len(edge) - 1: row = [s.wall('r', t, 1) for t in pr]
        else:
            row = [s.deck(i, e, s.bowz(e.z)) for i in cols]  # follow the bowed nose and tail, fading into straight rows
        if s.typ == 'ute':
            t0, t1 = s.tub()
            if t0 + .006 < e.z < t1 - .006 and 0 < j < len(edge) - 1:
                for q, i in enumerate(cols):
                    if i <= 7: row[q] = Vector((e.x * (.0 + [0, .16, .32, .48, .62, .76, .885, .90][i]), s.yb + .42 if i <= 6 else e.y + .012, e.z))
        drows.append(row); zs.append(e.z)
    wins = s.windows(); wf = (s.cab1 - .035, s.roof1 + .045); wr = (s.cab0 + .03, s.roof0 - .035)

    def slot(j, q):
        a, b = zs[j], zs[j + 1]; mid = (a + b) / 2; i0, i1 = cols[q], cols[q + 1]
        if s.typ == 'ute':
            t0, t1 = s.tub()
            if t0 < mid < t1 and i1 <= 7: return TRIM
        if i1 <= 5:
            if wf[1] - .02 < mid < wf[0] + .02: return 'glassW'
            if wr[0] - .02 < mid < wr[1] + .02 and s.typ != 'van': return 'glassR'
        if i0 == 6 and i1 == 7:
            for r, f in wins:
                if r - .002 < mid < f + .002: return 'glassS'
            if s.typ == 'suv' and s.roof0 < mid < s.cab1 - .3: return SEAL
            if s.typ in ('hatch', 'sedan') and min(w[0] for w in wins) < mid < max(w[1] for w in wins): return SEAL
        return PAINT
    P.grid(drows, slot, flip=False)
    return P.mirror_x(), per, zs


def split_glass(P, lod, cuts=()):
    """Cut the marked windows out of the skin with a rubber seal around each, return (body, glass)."""
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in P.v]; slots = sorted(set(P.s) | {SEAL}); ix = {k: i for i, k in enumerate(slots)}
    for f, sl in zip(P.f, P.s):
        try: q = bm.faces.new([vs[k] for k in f]); q.material_index = ix[sl]
        except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=2e-4)
    bmesh.ops.dissolve_degenerate(bm, edges=list(bm.edges), dist=1e-5)
    bm.normal_update()
    if lod == 0:
        for mark in ('glassW', 'glassR', 'glassS'):
            if mark not in ix: continue
            todo = {f for f in bm.faces if f.material_index == ix[mark]}
            while todo:
                isl, st = set(), [todo.pop()]
                while st:
                    f = st.pop(); isl.add(f)
                    for e in f.edges:
                        for h in e.link_faces:
                            if h in todo: todo.discard(h); st.append(h)
                r = bmesh.ops.inset_region(bm, faces=list(isl), thickness=.016, depth=-.004, use_even_offset=True, use_boundary=True)
                for f in r['faces']: f.material_index = ix[SEAL]
    bm.verts.index_update()
    for y in cuts:
        bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=(0, y, 0), plane_no=(0, 1, 0), dist=1e-4)
    bm.verts.index_update()
    body, glass = Part(), Part(); V = [v.co[:] for v in bm.verts]
    bf, bs, gf = [], [], []
    for f in bm.faces:
        n = slots[f.material_index]; t = tuple(v.index for v in f.verts)
        if n.startswith('glass'): gf.append(t)
        else: bf.append(t); bs.append(n)
    body.add(V, bf, bs); glass.add(V, gf, 'glass@glass')
    bm.free()
    return body, glass


def strip(P, pts, nor, w, slot, lift=.0014):
    """Thin flat ribbon lying on the body along pts."""
    L, R = [], []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); n = nor[i]; b = t.cross(n).normalized()
        L.append(p + n * lift - b * w / 2); R.append(p + n * lift + b * w / 2)
    q = Part(); q.grid([L, R], slot + '!')
    f = q.f[0]; a, b, c = (Vector(q.v[k]) for k in f[:3])
    if (b - a).cross(c - a).dot(nor[0]) < 0: q.f = [g[::-1] for g in q.f]
    P.merge(q)


def seam(P, B, zy, side=1, w=.007, n=8):
    """Shut line on the side wall through (z, y) points."""
    pts, nor = [], []
    for (z0, y0), (z1, y1) in zip(zy, zy[1:]):
        for k in range(n):
            t = k / n; z, y = lerp(z0, z1, t), lerp(y0, y1, t); pts.append((z, y))
    pts.append(zy[-1])
    pp = [B.side(z, y) for z, y in pts]; nn = [B.wnormal('s', z, B.fy(z, y)) for z, y in pts]
    if side < 0: pp = [Vector((-p.x, p.y, p.z)) for p in pp]; nn = [Vector((-p.x, p.y, p.z)) for p in nn]
    strip(P, pp, nn, w, '#0c0d0e@plain', .002)


def patch(P, B, seg, t0, t1, f0, f1, slot, off, nu=8, nv=3, side=1, rim=None, shape=None):
    """Panel following a fascia: perimeter t0..t1, height fraction f0..f1 (fn of t allowed), standing `off` proud."""
    F0 = f0 if callable(f0) else (lambda t: f0); F1 = f1 if callable(f1) else (lambda t: f1)
    rows = [[B.wall(seg, lerp(t0, t1, i / nu), lerp(F0(i / nu), F1(i / nu), j / nv), off) for i in range(nu + 1)] for j in range(nv + 1)]
    flip = seg == 'r'
    q = Part(); q.grid(rows, slot + '!', flip=flip)
    ring = rows[0] + [r[-1] for r in rows[1:]] + rows[-1][::-1][1:] + [r[0] for r in rows[::-1][1:-1]]
    back = [B.wall(seg, lerp(t0, t1, i / nu), lerp(F0(i / nu), F1(i / nu), j / nv), -.02) for i, j in [(i, 0) for i in range(nu + 1)] + [(nu, j) for j in range(1, nv + 1)] + [(i, nv) for i in range(nu - 1, -1, -1)] + [(0, j) for j in range(nv - 1, 0, -1)]]
    q.grid([ring + ring[:1], back + back[:1]], (rim or slot) + '!', flip=flip, smooth=False)
    if side < 0: P.merge(q, Matrix.Scale(-1, 4, (1, 0, 0)))
    else: P.merge(q)


def arch_trim(P, B, slot, w=.03, out=.006, seg=14):
    for zc in B.axles:
        for sd in (1, -1):
            rows = [[], [], [], []]; r0 = B.ra
            y0 = B.yb + .012
            a0 = math.asin(clamp((y0 - B.c['wheelR']) / r0, -1, 1))
            for k in range(seg + 1):
                a = lerp(a0, math.pi - a0, k / seg)
                for q, (r, o, inn) in enumerate(((r0 - .002, -.10, 1), (r0 - .002, out, 0), (r0 + w * .75, out, 0), (r0 + w, -.004, 0))):
                    z, y = zc + math.cos(a) * r, B.c['wheelR'] + math.sin(a) * r
                    p = B.side(z, max(y, B.yb + .012), o); rows[q].append(Vector((p.x * sd, y, z)))
            P.grid(rows, slot + '!', flip=sd > 0)
            # Dark wheel well behind the opening.
            wx = B.hw - .02; well = [[], [], []]
            for k in range(seg + 1):
                a = lerp(a0 - .25, math.pi - a0 + .25, k / seg); z, y = zc + math.cos(a) * (r0 + .008), B.c['wheelR'] + math.sin(a) * (r0 + .008)
                well[0].append(Vector((sd * wx, y, z))); well[1].append(Vector((sd * (wx - .36), y, z))); well[2].append(Vector((sd * (wx - .36), B.c['wheelR'], zc)))
            P.grid(well, DARK, flip=sd > 0)


# ---- things that lie on the nose and tail ------------------------------------------------------------
LINE, GLOSS, BLACKP = '#0c0d0e@plain', '#101113@glass', '#111214@plain'
DESIGN = {  # name on the tail, plate, front (perimeter and height fractions), tail lamps (t0, t1, y0, y1), tailgate foot
    'hatch': dict(name='LORIKEET', trim='SX', plate='062 LKT', grille=(.47, .60, .74), intake=(.52, .10, .36), lamp=(.45, .97, (.60, .70), (.80, .885)), fog=(.63, .86, .13, .33), tail=(.56, .985, .56, .86), gate=(.52, .43), step=.42),
    'sedan': dict(name='CURRAWONG', trim='GT', plate='620 CWG', grille=(.46, .52, .74), intake=(.60, .10, .33), lamp=(.47, .97, (.60, .69), (.76, .85)), fog=(.68, .88, .12, .30), tail=(.40, .985, .66, .86), gate=(.38, .50), step=.44),
    'ute': dict(name='BULLOCK', trim='4X4', plate='262 BUL', grille=(.58, .47, .84), intake=(.52, .08, .28), lamp=(.60, .96, (.52, .60), (.80, .84)), fog=(.66, .86, .12, .32), tail=(.80, .985, .46, .92), gate=(.74, .36), step=.34),
    'suv': dict(name='BRIGALOW', trim='AWD', plate='062 BRG', grille=(.56, .48, .83), intake=(.56, .08, .30), lamp=(.585, .96, (.52, .60), (.80, .84)), fog=(.66, .86, .12, .32), tail=(.78, .985, .50, .93), gate=(.72, .36), step=.34),
    'van': dict(name='PELICAN', trim='LWB', plate='206 PEL', grille=(.50, .58, .74), intake=(.55, .10, .36), lamp=(.54, .97, (.55, .64), (.84, .93)), fog=(.66, .86, .13, .31), tail=(.84, .985, .44, .95), gate=(.80, .30), step=.28),
}


def facept(B, seg, x, y, off=0.0):
    """Point and normal on the nose or tail skin at car x, height y."""
    ax = abs(x); hw = B.plan('s', B.zcf if seg == 'f' else B.zcr)[0]; n = B.st['n' if seg == 'f' else 'nr']; t = 2 / math.pi * math.asin(clamp((ax / hw) ** (n / 2)))
    fy = lambda: clamp((y - B.bottom(seg, t)) / (B.shoulder(seg, t) - B.bottom(seg, t)))
    for _ in range(4):
        p = B.wall(seg, t, fy(), off)
        if p.x > .005: t = clamp(t * clamp(ax / p.x, .8, 1.25))
    p, k = B.wall(seg, t, fy(), off), B.wnormal(seg, t, fy()); s = -1 if x < 0 else 1
    return Vector((p.x * s if ax > 1e-6 else 0, p.y, p.z)), Vector((k.x * s if ax > 1e-6 else 0, k.y, k.z)).normalized()
def heightat(B, seg, t, f): return lerp(B.bottom(seg, t), B.shoulder(seg, t), f)


def words(P, B, seg, txt, size, x0, y0, slot, off=.006):
    """Lettering that follows the skin, read from outside."""
    V, F = letters(txt, size); d = 1 if seg == 'f' else -1
    P.add([facept(B, seg, x0 + d * x, y0 + y, off)[0] for x, y in V], F, slot + '!', False)
def onface(P, B, seg, x, y, prof, slot, off=.002, seg_n=16):
    """Turned part (lamp bowl, badge, sensor) standing on the skin."""
    p, n = facept(B, seg, x, y, off); P.lathe(prof, tuple(p), slot, seg_n, 'z', caps=False, rot=Vector((0, 0, 1)).rotation_difference(n).to_matrix())
def badge(P, B, seg, y, r):
    """The maker's mark: a gum leaf in a ring."""
    p, n = facept(B, seg, 0, y, .004); R = Vector((0, 0, 1)).rotation_difference(n).to_matrix()
    P.lathe([(r * 1.22, 0), (r * 1.22, .008), (r, .013), (r * .86, .008)], tuple(p), CHROME, 24, 'z', caps=False, rot=R); P.lathe([(r * .88, .007), (0, .009)], tuple(p), '#16324a@glass', 24, 'z', caps=False, rot=R)
    leaf = [(math.sin(a) * r * .30 * (1 if a < math.pi else 1), -math.cos(a) * r * .74) for a in [2 * math.pi * k / 16 for k in range(16)]]; leaf = [(x * (1 - (yy / r) ** 2 * .75) + .18 * yy, yy) for x, yy in leaf]
    P.prism(leaf, .006, .013, CHROME, m=Matrix.Translation(p) @ R.to_4x4() @ (turn(math.pi, 'Y') if False else Matrix.Identity(4)))
def wline(P, B, pts, side=1, w=.007, slot=LINE, n=8, lift=.0014):
    """Shut line through (seg, a, height fraction) points of one segment."""
    q = []
    for (s0, a0, f0), (_, a1, f1) in zip(pts, pts[1:]): q += [(s0, lerp(a0, a1, k / n), lerp(f0, f1, k / n)) for k in range(n)]
    q.append(pts[-1]); m = lambda v: Vector((v.x * side, v.y, v.z))
    strip(P, [m(B.wall(*k)) for k in q], [m(B.wnormal(*k)) for k in q], w, slot, lift)


def deckrow(B, z):
    z = clamp(z, B.zcr + .001, B.zcf - .001); e = B.wall('s', z, 1); return [B.deck(i, e, B.bowz(e.z)) for i in range(9)]
def deckpt(B, x, z, lift=0.0):
    """Point on bonnet, glass, roof or boot at car x, station z."""
    def at_(zz):
        if zz < B.zcr:  # short tails: the glass runs down to the top of the tail panel
            a = at_(B.zcr); hw = B.plan('s', B.zcr)[0]; t = 2 / math.pi * math.asin(clamp((min(abs(x), hw * .9) / hw) ** (B.st['nr'] / 2))); e = B.wall('r', t, 1); e.x = a.x; return a.lerp(e, clamp((B.zcr - zz) / (B.zcr - B.zr)))
        r = deckrow(B, zz); a = min(abs(x), r[8].x - 1e-4); i = max(k for k in range(8) if r[k].x <= a + 1e-9); t = (a - r[i].x) / max(1e-6, r[i + 1].x - r[i].x); p = r[i].lerp(r[i + 1], t); return Vector((math.copysign(p.x, x) if x else 0, p.y, p.z))
    p, a, b = at_(z), at_(z + .03), at_(max(z - .03, B.zr)); s = Vector((1, 0, 0)); u = (a - b).normalized(); n = u.cross(s).normalized(); return p + n * lift, n
def upper(B, z, t, off=0.0):
    """Side of the cabin between belt (0) and roof rail (1)."""
    r = deckrow(B, z); d = (r[6] - r[7]).normalized(); n = Vector((d.y, -d.x, 0)); return r[7].lerp(r[6], t) + n * off, n


def pod(P, rings, slot, seg=14, m=None, cap=True):
    """Loft of rounded rectangles: (centre x, y, z, half width, half height)."""
    rows = []
    for x, y, z, w, h in rings:
        r = []
        for k in range(seg + 1): a = 2 * math.pi * k / seg; c, s_ = math.cos(a), math.sin(a); r.append(Vector((x + math.copysign(abs(c) ** .5, c) * w, y + math.copysign(abs(s_) ** .5, s_) * h, z)))
        rows.append(r)
    q = Part(); q.grid(rows, slot, True, rings[0][2] < rings[-1][2] and False)
    a, b, c = (Vector(q.v[k]) for k in q.f[seg // 4][:3]); mid = Vector((rings[0][0], rings[0][1], (rings[0][2] + rings[1][2]) / 2))
    if (b - a).cross(c - a).dot(a - mid) < 0: q.f = [f[::-1] for f in q.f]
    if cap:
        for row, sg in ((rows[0], 1 if rings[0][2] > rings[-1][2] else -1), (rows[-1], -1 if rings[0][2] > rings[-1][2] else 1)): q.add(row[:-1], [tuple(range(seg)) if sg > 0 else tuple(reversed(range(seg)))], slot)
    P.merge(q, m)


def mirrors(P, B, hi=True):
    typ = B.typ; big = 1.0 if typ in ('hatch', 'sedan') else 1.25; x0 = B.hw - .03; z, y = B.cab1 - .33, B.ysh(B.cab1 - .33) + .10 * big; cap = PAINT if typ != 'van' else TRIM
    for sd in (1, -1):
        q = Part(); n = 14 if hi else 6; w, h = .092 * big, .062 * big * (1.5 if typ == 'van' else 1.12)
        if hi: q.tube([(x0 - .05, y - .075 * big, z + .02), (x0 + .03, y - .05 * big, z + .012), (x0 + .08, y - .03 * big, z)], [(.026, .016), (.024, .014), (.02, .012)], TRIM, 8)
        cx = x0 + .045 + w; pod(q, [(cx, y, z + .075, w * .42, h * .42), (cx, y, z + .058, w * .74, h * .74), (cx, y, z + .025, w * .95, h * .95), (cx, y, z - .02, w, h), (cx, y, z - .045, w * .99, h * .99)], cap, n)
        if hi:
            pod(q, [(cx, y, z - .044, w * .95, h * .93), (cx, y, z - .050, w * .93, h * .91)], TRIM, n); pod(q, [(cx, y, z - .049, w * .87, h * .83), (cx, y, z - .0525, w * .86, h * .82)], '#9fb2bc@glass', n)
            q.box((w * 1.1, .010, .012), (cx + w * .25, y - h * .25, z + .055), '#e08a24@glass', bevel=.003, rot=Matrix.Rotation(-.35, 3, 'Y'))
        P.merge(q, None if sd > 0 else Matrix.Scale(-1, 4, (1, 0, 0)))


def interior(P, B):
    c = B.c; hw = B.hw - .06; z0, z1 = max(B.cab0, c['cabin'][0] if B.typ != 'van' else .12), B.cab1; sx, sy, sz = c['seat']; belt = B.belt; SOFT, CARD, LIGHT = '#33353a@fabric', '#4a4b4f@fabric', '#6f6e6b@fabric'
    P.box((hw * 2 - .04, .03, z1 - z0 + .1), (0, B.yb + .07, (z0 + z1) / 2), '#26272a@carpet')
    # Dash: soft top, binnacle, dials, screen, vents, glovebox.
    P.box((hw * 2 - .10, .20, .40), (0, belt - .13, z1 - .22), DARK, bevel=.05, seg=2); P.box((hw * 2 - .16, .012, .03), (0, belt - .11, z1 - .425), CHROME, bevel=.004)
    P.box((hw * 2 - .3, belt - B.yb - .3, .10), (0, (belt + B.yb) / 2 - .06, z1 - .12), DARK); P.box((.40, .09, .15), (sx, belt - .015, z1 - .36), DARK, bevel=.03, seg=2)
    zc = z1 - .438; back = Matrix.Rotation(math.pi, 3, 'Y')
    for dx in (-.085, .085): P.lathe([(.056, 0), (.060, .006), (.052, .008), (0, .006)], (sx + dx, belt - .015, zc + .002), [CHROME, CHROME, '#e8edf0@glass'], 18, 'z', caps=False, rot=back); P.box((.004, .040, .003), (sx + dx + .008, belt - .004, zc - .008), '#e2543a@plain', rot=Matrix.Rotation(.5, 3, 'Z'))
    P.box((.25, .15, .018), (0, belt - .02, z1 - .42), DARK, bevel=.008); P.box((.225, .125, .006), (0, belt - .02, z1 - .431), '#1d4f63@glass')
    for x in (-hw + .14, -.17, .17, hw - .14):
        for k in range(3): P.box((.09, .006, .010), (x, belt - .135 + k * .018, z1 - .424), '#5b5e62@plain')
    P.box((.42, .13, .012), (-sx, belt - .20, z1 - .424), '#232427@plain', bevel=.006)
    P.box((.18, .30, .80), (0, B.yb + .22, z1 - .72), INNER, bevel=.03); P.box((.14, .01, .30), (0, B.yb + .375, z1 - .58), '#17181a@glass'); P.cyl(.012, .010, .13, (0, B.yb + .37, z1 - .60), CHROME, 8); P.sphere(.026, (0, B.yb + .51, z1 - .60), DARK, 10, 7); P.box((.04, .035, .24), (-.05, B.yb + .40, z1 - .92), DARK, bevel=.012, rot=Matrix.Rotation(-.25, 3, 'X'))
    for x in (.02, -.10): P.box((.055, .08, .012), (sx + x, B.yb + .20, z1 - .24), CHROME, rot=Matrix.Rotation(-.5, 3, 'X'))
    # Steering wheel (right-hand drive).
    ring = [(sx + .175 * math.cos(a), sy + .30 + .175 * math.sin(a) * .93, sz + .47 + .175 * math.sin(a) * -.38) for a in [k / 22 * 2 * math.pi for k in range(22)]]; tilt = Matrix.Rotation(.39, 3, 'X')
    P.tube(ring, .0145, DARK, 7, closed=True); P.box((.33, .035, .018), (sx, sy + .30, sz + .47), DARK, bevel=.006, rot=tilt); P.box((.03, .16, .016), (sx, sy + .22, sz + .50), DARK, bevel=.005, rot=tilt); P.lathe([(.055, 0), (.05, .018), (0, .024)], (sx, sy + .30, sz + .468), DARK, 14, 'z', caps=False, rot=tilt @ back); bar(P, (sx, sy + .30, sz + .48), (sx, belt - .10, z1 - .30), .026, DARK, 8)
    def seat(x, z, w=.48):
        P.box((w, .14, .50), (x, sy - .06, z), SEAT, bevel=.05, seg=2); P.box((w * .58, .03, .40), (x, sy + .012, z + .01), LIGHT, bevel=.012); R = Matrix.Rotation(-.16, 3, 'X')
        for s in (-1, 1): P.box((.07, .10, .42), (x + s * w * .42, sy + .03, z), SEAT, bevel=.03, seg=2); P.box((.07, .46, .12), (x + s * w * .42, sy + .26, z - .255), SEAT, bevel=.03, seg=2, rot=R); bar(P, (x + s * .07, sy + .52, z - .35), (x + s * .07, sy + .62, z - .365), .008, CHROME, 6)
        P.box((w, .60, .13), (x, sy + .26, z - .30), SEAT, bevel=.055, seg=2, rot=R); P.box((w * .56, .46, .02), (x, sy + .27, z - .232), LIGHT, bevel=.008, rot=R); P.box((.27, .17, .09), (x, sy + .66, z - .375), SEAT, bevel=.04, seg=2, rot=R)
        P.box((w * .7, sy - B.yb - .17, .36), (x, (sy + B.yb) / 2 - .02, z), '#1c1d1f@plain')
    for sd in (1, -1): seat(sd * abs(sx), sz)
    zr = None
    if B.typ in ('sedan', 'hatch', 'suv'):
        zr = sz - (.98 if B.typ != 'hatch' else .85); R = Matrix.Rotation(-.2, 3, 'X')
        P.box((hw * 2 - .16, .15, .48), (0, sy - .05, zr), SEAT, bevel=.05, seg=2); P.box((hw * 2 - .16, .56, .13), (0, sy + .24, zr - .28), SEAT, bevel=.05, seg=2, rot=R)
        for x in (-.40, 0, .40): P.box((.32, .02, .36), (x, sy + .03, zr + .01), LIGHT, bevel=.008); P.box((.30, .40, .02), (x, sy + .26, zr - .212), LIGHT, bevel=.008, rot=R); P.box((.24, .14, .08), (x, sy + .59, zr - .35), SEAT, bevel=.035, seg=2, rot=R)
        if B.typ == 'sedan': P.box((hw * 2 - .3, .02, .34), (0, belt - .02, max(B.cab0 + .24, zr - .56)), '#26272a@carpet')
    # Door cards with armrests and pulls, belts on the centre pillars, mirror, visors.
    zb = {'sedan': -.02, 'hatch': -.22, 'suv': -.12, 'ute': B.cab0 + .1, 'van': .36}[B.typ]
    for sd in (1, -1):
        for a, b in [(zb + .06, B.cab1 - .36)] + ([(max(B.cab0 + .3, zb - .72), zb - .06)] if zr is not None else []):
            x = B.side((a + b) / 2, belt - .2).x - .045; h = belt - B.yb - .22; P.box((.02, h, b - a), (sd * x, B.yb + .15 + h / 2, (a + b) / 2), CARD, bevel=.008); P.box((.06, .035, (b - a) * .5), (sd * (x - .035), belt - .27, (a + b) / 2), DARK, bevel=.014, seg=2); P.box((.012, .02, .10), (sd * (x - .014), belt - .16, b - .16), CHROME, bevel=.004)
        if B.typ != 'van': p = upper(B, zb, .82, -.045)[0]; q = upper(B, zb, 0, -.05)[0]; P.box((.05, .05, .05), (sd * p.x, p.y, p.z), DARK, bevel=.012); bar(P, (sd * p.x, p.y, p.z), (sd * (q.x - .01), B.yb + .28, zb), .010, '#2b2c2f@fabric', 5)
        P.box((.34, .012, .13), (sd * abs(sx), B.roof - .095, B.roof1 - .06), '#a9a59b@fabric', bevel=.004)
    P.box((.21, .062, .022), (0, B.roof - .175, B.roof1 + .07), DARK, bevel=.010, seg=2); P.box((.19, .046, .004), (0, B.roof - .175, B.roof1 + .058), '#9fb2bc@glass'); bar(P, (0, B.roof - .16, B.roof1 + .08), (0, B.roof - .07, B.roof1 + .06), .008, DARK, 6)


def running_gear(P, B):
    """What shows underneath: engine tray, pipes, shafts, arms, springs, tank."""
    c = B.c; y = B.yb; f, r = B.axles; tr = c['track'] / 2 - c['wheelW'] / 2; R = c['wheelR']; IRON, PIPE = '#3a3b3e@paintedmetal', '#77736c@steel'
    P.box((.62, .05, .60), (0, y + .02, f), '#1a1b1d@plain', bevel=.015); P.box((.40, .10, .52), (.30, y + .045, r + .62), '#1d1e20@plain', bevel=.04, seg=2)
    P.tube([(-.10, y + .03, f - .25), (-.12, y + .015, .4), (-.12, y + .015, r + .5), (-.34, y + .05, r + .22), (-.40, y + .06, r - .25), (-.45, y + .06, B.zr + .5)], .028, PIPE, 8); P.cyl(.075, .075, .42, (-.12, y + .015, -.35), PIPE, 12, 'z'); P.box((.24, .11, .36), (-.42, y + .06, B.zr + .42), PIPE, bevel=.045, seg=2)
    if c['drive'] != 'front': bar(P, (0, y + .06, f - .3), (0, R, r + .08), .03, IRON, 8); P.sphere(.12, (0, R, r), IRON, 12, 8, (1, .95, 1))
    for z, live in ((f, c['drive'] != 'rear'), (r, c['drive'] != 'front')):
        bar(P, (-tr, R, z), (tr, R, z), .032 if live else .024, IRON, 8)
        for s in (-1, 1):
            bar(P, (s * .24, y + .05, z + .16), (s * (tr - .01), R - .09, z + .02), .020, IRON, 6); bar(P, (s * .24, y + .05, z - .16), (s * (tr - .01), R - .09, z - .02), .020, IRON, 6)
            x = s * (tr - .09); P.tube([(x + .045 * math.cos(a), R + .02 + a * .0105, z - .03 + .045 * math.sin(a)) for a in [k * math.pi / 5 for k in range(int(26 if R < .35 else 32))]], .007, '#a23a2a@paintedmetal', 5); bar(P, (x, R - .05, z - .03), (x, R + .30, z - .03), .016, IRON, 6)


def lining(P, body, B):
    """Dark inner skin so the far side of the car is not see-through."""
    f2 = []
    for f, sl in zip(body.f, body.s):
        c = sum((Vector(body.v[k]) for k in f), Vector()) / len(f)
        if (B.cab0 - .1 if B.typ != 'van' else .22) < c.z < B.cab1 + .06 and c.y > B.yb + .1 and (B.typ != 'ute' or c.z > B.cab0 - .03): f2.append(f)
    used = sorted({k for f in f2 for k in f}); m = {k: i for i, k in enumerate(used)}; cx = Vector((0, (B.belt + B.roof) / 2 - .15, (B.cab0 + B.cab1) / 2))
    vs = []
    for k in used:
        v = Vector(body.v[k]); d = Vector((v.x, (v.y - cx.y) * .8, 0)); vs.append(v - (d.normalized() * .018 if d.length > .01 else d))
    P.add(vs, [tuple(m[k] for k in f[::-1]) for f in f2], ['#8d8a83@fabric' if sum(body.v[k][1] for k in f) / len(f) > B.belt + .12 else '#3b3c40@fabric' for f in f2])


def nose(P, head, B, hi):
    typ = B.typ; D = DESIGN[typ]; tall = typ in ('suv', 'ute'); nu, nv = (12, 3) if hi else (4, 1); g, l = D['grille'], D['intake']; metal = CHROME if typ in ('sedan', 'suv') else GLOSS
    a, b, f0, f1 = D['lamp']; lo_, hi_ = (lambda t: lerp(f0[0], f0[1], t)), (lambda t: lerp(f1[0], f1[1], t))
    for sd in (1, -1):
        patch(P, B, 'f', 0, g[0], g[1], g[2], BLACKP, .004, nu, 6 if hi else 1, sd); patch(P, B, 'f', 0, l[0], l[1], l[2], BLACKP, .008, nu, 4 if hi else 1, sd)
        patch(P, B, 'f', a - .012, b + .008, lambda t: lo_(t) - .014, lambda t: hi_(t) + .014, '#17181b@plain', .003, 8 if hi else 3, 2 if hi else 1, sd)
        patch(head, B, 'f', a, b, lo_, hi_, 'lens@glass', .024, 10 if hi else 3, 3 if hi else 1, sd)
        patch(P, B, 'f', 0, .80, .0, .045, TRIM, .022, nu, 1, sd)                                      # splitter
        if tall: patch(P, B, 'f', 0, .97, .04, D['step'] + .02, TRIM, .010, nu, 7 if hi else 2, sd); patch(P, B, 'f', 0, l[0], l[1], l[2], BLACKP, .013, nu, 1, sd); patch(P, B, 'f', 0, .40, .03, .10, '#a9adad@paintedmetal', .018, nu, 1, sd)
        if not hi: continue
        off = .013 if tall else .008
        # Grille bars, frame, intake mesh.
        n = {'ute': 2, 'suv': 6, 'van': 2, 'hatch': 2, 'sedan': 6}[typ]
        for k in range(n): y = lerp(g[1], g[2], (k + .5) / n); h = .010 if n > 3 else .016; patch(P, B, 'f', 0, g[0] * .985, y - h, y + h, metal if n > 3 else GLOSS, .012, 10, 1, sd)
        if n < 4:
            for k in range(13): t = lerp(.03, g[0] * .97, k / 12); patch(P, B, 'f', t, t + .008, g[1] + .01, g[2] - .01, '#2b2d30@plain', .007, 1, 2, sd)
        for y0, y1 in ((g[2] - .004, g[2] + .020), (g[1] - .020, g[1] + .004)): patch(P, B, 'f', 0, g[0] + .008, y0, y1, metal, .015, 12, 1, sd)
        patch(P, B, 'f', g[0] - .002, g[0] + .012, g[1] - .018, g[2] + .018, metal, .015, 1, 3, sd)
        for k in range(4): y = lerp(l[1], l[2], (k + .5) / 4); patch(P, B, 'f', 0, l[0] * .985, y - .007, y + .007, '#2b2d30@plain', off + .006, 12, 1, sd)
        for k in range(12): t = lerp(.02, l[0] * .97, k / 11); patch(P, B, 'f', t, t + .006, l[1] + .01, l[2] - .01, '#2b2d30@plain', off + .004, 1, 1, sd)
        # Fog lamps in their own pockets.
        q0, q1, y0, y1 = D['fog']; patch(P, B, 'f', q0, q1, y0, y1, BLACKP, off, 5, 2, sd); patch(P, B, 'f', q0, q1, y1 - .006, y1 + .014, metal if typ != 'van' else TRIM, off + .008, 5, 1, sd)
        t = (q0 + q1) / 2; p = B.wall('f', t, (y0 + y1) / 2); onface(P, B, 'f', p.x * sd, p.y, [(.040, 0), (.042, .010), (.034, .014), (.030, .006)], CHROME, off, 16); onface(P, B, 'f', p.x * sd, p.y, [(.032, .006), (.020, .011), (0, .013)], '#e9eef0@glass', off, 16)
        # Headlamp internals behind the clear cover: two projectors, a light guide, the amber indicator.
        for u, r in ((.24, .038), (.52, .038)):
            t = lerp(a, b, u); p = B.wall('f', t, lerp(lo_(u), hi_(u), .56)); r *= 1.12 if tall else 1
            onface(P, B, 'f', p.x * sd, p.y, [(r * 1.12, .001), (r * 1.12, .010), (r, .012), (r * .82, .003)], CHROME, .002, 18); onface(P, B, 'f', p.x * sd, p.y, [(r * .82, .003), (r * .70, .011), (r * .4, .016), (0, .018)], '#cfdde4@glass', .002, 18)
        patch(P, B, 'f', a + .012, b - .03, lambda t: lo_(t) + .012, lambda t: lo_(t) + .030, '#f6fafc@plain', .012, 10, 1, sd); patch(P, B, 'f', b - .05, b - .03, lambda t: f0[1] + .012, lambda t: f1[1] - .03, '#f6fafc@plain', .012, 1, 3, sd)
        patch(P, B, 'f', lerp(a, b, .70), b - .06, lambda t: hi_(lerp(.70, .9, t)) - .050, lambda t: hi_(lerp(.70, .9, t)) - .022, '#e08a24@glass', .010, 5, 1, sd)
        # Bonnet front edge and bumper joints.
        tt = b * .985; wline(P, B, [('f', 0, .905), ('f', tt, .925), ('f', tt + .01, .995)], sd, w=.008, n=10)
        fb = lo_(1) - .02; wline(P, B, [('f', b + .004, fb), ('f', 1, fb - .01)], sd, n=4); wline(P, B, [('s', B.zcf, fb - .01), ('s', B.axles[0] + B.ra * .86, fb - .03)], sd, n=6)
        for x in (.30, .62): onface(P, B, 'f', x * B.hw * sd, heightat(B, 'f', .3, D['step'] - .035), [(.011, 0), (.010, .003), (0, .003)], '#2a2b2e@plain', .010 if tall else .001, 10)   # parking sensors
    y = heightat(B, 'f', 0, (l[2] + g[1]) / 2 if not tall else .36); p = facept(B, 'f', 0, y)[0]; plate(P, (0, y, p.z + .020), 1, D['plate'], hi)
    if hi:
        if typ == 'ute': patch(P, B, 'f', 0, g[0], .60, .72, TRIM, .018, 12, 1, 1); patch(P, B, 'f', 0, g[0], .60, .72, TRIM, .018, 12, 1, -1); words(P, B, 'f', D['name'], .088, 0, heightat(B, 'f', 0, .66) - .032, CHROME, .021)
        else: badge(P, B, 'f', heightat(B, 'f', 0, (g[1] + g[2]) / 2 if typ != 'van' else .84), .046 if typ != 'van' else .055)
        if typ in ('hatch', 'sedan'): p, n = facept(B, 'f', -.42, heightat(B, 'f', .4, .42)); wring = [(math.cos(a) * .024, math.sin(a) * .024) for a in [k / 12 * 2 * math.pi for k in range(13)]]; strip(P, [facept(B, 'f', -.42 + x, p.y + y)[0] for x, y in wring], [n] * 13, .004, LINE)


def plate(P, at_, d, txt, hi):
    P.box((.392, .128, .010), at_, '#1c1d1f@plain', bevel=.004 if hi else 0); P.box((.372, .108, .012), (at_[0], at_[1], at_[2] + d * .003), PLATE + '!', bevel=.004 if hi else 0)
    if hi:
        V, F = letters(txt, .070); z = at_[2] + d * .0102; P.add([(d * x, at_[1] - .029 + y, z) for x, y in V], F, '#6a1b30@plain!', False)
        for x in (-.155, .155): P.lathe([(.007, 0), (.005, .003), (0, .003)], (x, at_[1] + .043, z - d * .001), CHROME, 6, 'z', caps=False, rot=Matrix.Rotation(0 if d > 0 else math.pi, 3, 'X'))


def tail_end(P, tail, rev, B, hi):
    typ = B.typ; D = DESIGN[typ]; a, b, f0, f1 = D['tail']; tall = typ in ('suv', 'ute'); vert = typ != 'sedan'; st = D['step']; nu = 10 if hi else 3
    for sd in (1, -1):
        patch(P, B, 'r', a - .012, b + .004, f0 - .014, f1 + .014, '#17181b@plain', .003, 6 if hi else 2, 3 if hi else 1, sd)
        if vert: patch(tail, B, 'r', a, b, lerp(f0, f1, .34), f1, 'lens@glass', .012, 6 if hi else 2, 4 if hi else 1, sd); patch(rev, B, 'r', lerp(a, b, .0), lerp(a, b, .52), f0, lerp(f0, f1, .30), 'lens@glass', .012, 4 if hi else 1, 1, sd)
        else: patch(tail, B, 'r', lerp(a, b, .24), b, f0, f1, 'lens@glass', .012, 8 if hi else 2, 3 if hi else 1, sd); patch(rev, B, 'r', a, lerp(a, b, .21), f0, lerp(f0, f1, .55), 'lens@glass', .012, 3 if hi else 1, 1, sd); patch(tail, B, 'r', 0, a - .014, lerp(f0, f1, .66), lerp(f0, f1, .86), 'lens@glass', .012, 8 if hi else 2, 1, sd)
        # Bumper: dark lower half with fins, reflector, sensors, joint to the arch.
        patch(P, B, 'r', 0, .80 if not tall else .97, .02, .19 if not tall else st, TRIM, .012, nu, 7 if hi else 2, sd)
        if not hi: continue
        ind = (lerp(a, b, .52), b) if vert else (a, lerp(a, b, .21)); y0, y1 = (f0, lerp(f0, f1, .30)) if vert else (lerp(f0, f1, .60), f1)
        patch(P, B, 'r', ind[0] + .01, ind[1], y0, y1, '#d9862a@glass', .013, 4, 1, sd)
        for k in range(3):  # light guides across the lens
            u = lerp(.44, .90, k / 2) if vert else lerp(.22, .78, k / 2); y = lerp(f0, f1, u); patch(P, B, 'r', (a if vert else lerp(a, b, .26)) + .012, b - .02, y - .006, y + .006, '#5a0f0f@plain', .0145, 6, 1, sd)
        patch(P, B, 'r', .60, .78, st - .10, st - .055, '#b3221c@glass', .016 if tall else .006, 5, 1, sd)
        if not tall:
            for k in range(3): t = .10 + k * .14; patch(P, B, 'r', t, t + .012, .02, .18, '#111214@plain', .034, 1, 2, sd)
        for x in (.30, .66): onface(P, B, 'r', x * B.hw * sd, heightat(B, 'r', .3, st - .03), [(.011, 0), (.010, .003), (0, .003)], '#2a2b2e@plain', .013 if tall else .001, 10)
        wline(P, B, [('r', 1, st + .02), ('r', min(b + .01, .99), st + .015)], sd, n=3); wline(P, B, [('s', B.zcr, st + .02), ('s', B.axles[1] - B.ra * .88, st)], sd, n=6)
        # Tailgate or boot lid.
        gt, gf = D['gate']
        if typ != 'van': wline(P, B, [('r', 0, gf), ('r', gt, gf), ('r', gt + .02, gf + .03), ('r', min(gt + .02, a - .02) if vert else a + .10, f0 - .03 if not vert else f0 - .02)], sd, w=.008, n=8)
        if vert and typ != 'van': wline(P, B, [('r', min(gt + .02, a - .02), f0 - .03), ('r', min(gt + .02, a - .02), .995)], sd, w=.008, n=6)
        elif typ == 'sedan': wline(P, B, [('r', a + .10, f1 + .02), ('r', a + .12, .995)], sd, w=.008, n=4)
    # Plate in a lit recess, grab strip, name and badge.
    py = {'sedan': .575, 'hatch': .565, 'ute': .20, 'suv': .19, 'van': .20}[typ]; y = heightat(B, 'r', 0, py); p = facept(B, 'r', 0, y)[0]; plate(P, (0, y, p.z - (.026 if py < .3 else .012)), -1, D['plate'], hi)
    if not hi: return
    gy = y + .085; zg = facept(B, 'r', 0, gy)[0].z - (.018 if py < .3 else 0)
    P.box((.46, .030, .034), (0, gy, zg - .008), CHROME if typ in ('sedan', 'suv') else TRIM, bevel=.010, seg=2)
    for x in (-.11, .11): P.box((.05, .006, .016), (x, gy - .016, zg - .010), '#fff6df@glass')
    ny = {'sedan': .60, 'hatch': .72, 'ute': .60, 'suv': .52, 'van': .74}[typ]; H = heightat(B, 'r', .3, ny)
    if typ == 'ute': words(P, B, 'r', D['name'], .15, 0, H, '#c9c5ba@paintedmetal' if False else TRIM, .004); P.box((.24, .055, .03), (0, H + .22, facept(B, 'r', 0, H + .22)[0].z - .004), TRIM, bevel=.012, seg=2)
    elif typ == 'suv': words(P, B, 'r', D['name'], .062, .60, H, CHROME); words(P, B, 'r', D['trim'], .062, -.60, H, CHROME)
    else: words(P, B, 'r', D['name'], .046, .40 if typ != 'van' else .52, H, CHROME); words(P, B, 'r', D['trim'], .052, -.54 if typ != 'van' else -.50, H, CHROME)
    if typ not in ('ute', 'suv'): badge(P, B, 'r', heightat(B, 'r', 0, .90 if typ == 'sedan' else .80), .040)
    for sx in ((-.45,) if typ != 'sedan' else (-.5, .5)):
        for r, dz in ((.040, 0),): P.lathe([(r * .86, 0), (r, .012), (r, .16), (r * .86, .16), (r * .80, .03)], (sx, B.yb + .07, B.zr + .155), CHROME, 16, 'z', caps=False, rot=Matrix.Rotation(math.pi, 3, 'X')); P.lathe([(r * .82, .05), (0, .05)], (sx, B.yb + .07, B.zr + .155), '#0b0b0c@plain', 12, 'z', caps=False, rot=Matrix.Rotation(math.pi, 3, 'X'))
    # High stop lamp and rear wiper.
    if typ in ('sedan', 'hatch', 'suv'):
        z = B.cab0 + .10 if typ == 'sedan' else B.roof0 - .012; p, n = deckpt(B, 0, z, .004 if typ != 'sedan' else -.03)
        P.box((.34, .030, .030), tuple(p), DARK, bevel=.008); tail.box((.30, .016, .012), (0, p.y + .002, p.z - .015), 'lens@glass')
    if typ in ('hatch', 'suv'):
        pts = [deckpt(B, lerp(.0, .46, k / 6), lerp(B.cab0 + .045, B.cab0 + (.075 if typ == 'hatch' else .06), k / 6), .016)[0] for k in range(7)]; P.tube(pts, .007, DARK, 5); P.box((.07, .05, .04), tuple(deckpt(B, 0, B.cab0 + .02, .012)[0]), DARK, bevel=.015, seg=2)


def doors(P, B):
    typ = B.typ; zA = B.cab1 - .02; bp = {'sedan': -.02, 'hatch': -.22, 'suv': -.12, 'ute': B.cab0 + .02, 'van': .36}[typ]; ys = B.yb + .10; top = lambda z: B.ysh(z) - .012; bright = CHROME if typ in ('sedan', 'suv') else '#141518@rubber'
    for sd in (1, -1):
        m = None if sd > 0 else Matrix.Scale(-1, 4, (1, 0, 0))
        seam(P, B, [(zA, top(zA)), (zA + .02, lerp(ys, B.belt, .5)), (zA - .03, ys + .03), (zA - .07, ys)], sd, n=16); seam(P, B, [(zA - .07, ys), (bp, ys)], sd, n=14); seam(P, B, [(bp, ys), (bp, top(bp))], sd, n=30)
        rd = None
        if typ in ('sedan', 'hatch', 'suv'):
            az = B.axles[1] + B.ra + .05; rd = max(B.cab0 + .15, az - .28)
            seam(P, B, [(bp, ys), (az + .02, ys), (az - .02, ys + .06), (az - .06, B.c['wheelR'] + B.ra * .75), (rd, B.c['wheelR'] + B.ra + .1), (rd, top(rd))], sd, n=10)
        if typ == 'van' and sd > 0:
            seam(P, B, [(bp, ys), (-1.0, ys), (-1.0, top(-1.0))], sd, n=14); q = Part()
            strip(q, [upper(B, z, t)[0] for z, t in [(-1.0, k / 6 * .92) for k in range(7)]], [upper(B, -1.0, .5)[1]] * 7, .008, LINE); strip(q, [upper(B, lerp(-1.0, .36, k / 8), .92)[0] for k in range(9)], [upper(B, 0, .9)[1]] * 9, .008, LINE); P.merge(q)
            seam(P, B, [(-.98, B.belt - .12), (-2.35, B.belt - .12)], sd, w=.024, n=14)
        # Handles: dished recess, pull bar, lock.
        hs = [bp + .17] + ([rd + .16] if rd is not None else []) + ([-.80] if typ == 'van' and sd > 0 else [])
        for i, z in enumerate(hs):
            y = B.belt - .135; q = Part(); q.grid([[B.side(z + .085 * math.cos(a) * r, y + .030 * math.sin(a) * r, .0014) for a in [2 * math.pi * k / 16 for k in range(17)]] for r in (1, .5, .001)], '#121316@plain!', flip=False)
            a_, b_, c_ = (Vector(q.v[k]) for k in q.f[0][:3])
            if (b_ - a_).cross(c_ - a_).x < 0: q.f = [f[::-1] for f in q.f]
            pp = [B.side(z + dz, y + .006, o) for dz, o in ((-.095, .004), (-.075, .020), (0, .026), (.075, .020), (.095, .004))]; q.tube(pp, [(.013, .008), (.015, .009), (.015, .009), (.015, .009), (.013, .008)], PAINT if typ in ('sedan', 'hatch') else TRIM, 8)
            if i == 0: k = B.side(z - .112, y + .006, .001); q.cyl(.009, .009, .003, tuple(k), CHROME, 10, 'x')
            P.merge(q, m)
        # Belt moulding under the glass, side indicator, fuel flap.
        q = Part(); wins = B.windows(); z0, z1 = min(w[0] for w in wins) - .02, max(w[1] for w in wins) + .02; zs = [lerp(z0, z1, k / 18) for k in range(19)]; pn = [upper(B, z, .06) for z in zs]; strip(q, [p for p, _ in pn], [n for _, n in pn], .018, bright, .005)
        if typ in ('sedan', 'suv'): pn = [upper(B, z, .95) for z in zs]; strip(q, [p for p, _ in pn], [n for _, n in pn], .012, bright, .004)
        z = (B.axles[0] - B.ra + zA) / 2 + .02 if typ != 'van' else zA + .05; y = B.belt - .20; g = Part(); g.grid([[B.side(z + dz, y + dy, .005) for dz in (-.045, 0, .045)] for dy in (-.014, .014)], '#e08a24@glass!', flip=True); g.grid([[B.side(z + dz, y + dy, .003) for dz in (-.052, 0, .052)] for dy in (-.020, .020)], '#141518@plain!', flip=True); q.merge(g)
        P.merge(q, m)
        if sd < 0 and typ != 'van':
            z, y = B.axles[1] - .02 if typ == 'ute' else B.axles[1] + .02, B.belt - .13 if typ != 'ute' else B.belt - .11; s2 = lambda a: (z + .075 * math.copysign(abs(math.cos(a)) ** .5, math.cos(a)), y + .062 * math.copysign(abs(math.sin(a)) ** .5, math.sin(a))); seam(P, B, [s2(a) for a in [k / 24 * 2 * math.pi for k in range(25)]], sd, w=.005, n=1)
        if typ in ('van', 'suv', 'ute'):   # rub strip on the doors
            y = B.yb + (.30 if typ == 'van' else .27); q = Part(); za, zb = B.axles[0] - B.ra - .07, B.axles[1] + B.ra + .07; q.grid([[B.side(lerp(za, zb, k / 12), y + dy, o) for k in range(13)] for dy, o in ((-.040, -.002), (-.034, .012), (.034, .012), (.040, -.002))], TRIM + '!', flip=False); P.merge(q, m)


def bonnet_and_glass(P, B):
    typ = B.typ; xe = B.wall('s', B.cab1, 1).x - .055; z0, z1 = B.cab1 + .07, B.zcf - .01
    for sd in (1, -1):
        ln = [deckpt(B, sd * xe * (1 - .06 * k / 10), lerp(z0, z1, k / 10)) for k in range(11)]; strip(P, [p for p, _ in ln], [n for _, n in ln], .008, LINE, .002)
        ln = [deckpt(B, sd * xe * lerp(.52, .60, k / 10), lerp(z0 + .05, B.zcf - .10, k / 10)) for k in range(11)]; q = Part()   # pressed crease
        rows = [[p + Vector((sd * dx, dy, 0)) for p, _ in ln] for dx, dy in ((-.035, -.001), (0, .009), (.012, -.002))]; q.grid(rows, PAINT + '!', flip=sd > 0); a, b, c = (Vector(q.v[k]) for k in q.f[0][:3])
        if (b - a).cross(c - a).y < 0: q.f = [f[::-1] for f in q.f]
        P.merge(q)
        for x in (.28, ): p, n = deckpt(B, sd * x, B.cab1 + .16, .004); P.box((.05, .014, .03), tuple(p), DARK, bevel=.006)        # washer jets
    # Cowl panel, wipers with arms, rear lid line.
    n = 12; row = [[deckpt(B, lerp(-xe, xe, k / n) * .98, B.cab1 + dz, .004)[0] for k in range(n + 1)] for dz in (.065, .005)]; q = Part(); q.grid(row, DARK + '!', flip=False); a, b, c = (Vector(q.v[k]) for k in q.f[n // 2][:3])
    if (b - a).cross(c - a).y < 0: q.f = [f[::-1] for f in q.f]
    P.merge(q)
    for x0, x1 in ((.05, .60), (-.58, -.03)):
        pts = [deckpt(B, lerp(x0, x1, k / 6), B.cab1 - .045 - .05 * k / 6, .016)[0] for k in range(7)]; P.tube(pts, [(.004, .010)] * 7, DARK, 5); a, b = deckpt(B, x0 + .02, B.cab1 + .02, .012)[0], pts[3]; P.tube([a, a.lerp(b, .5) + Vector((0, .012, .006)), b], .007, DARK, 5); P.sphere(.016, tuple(a), DARK, 8, 5)
    if typ == 'sedan':
        z = B.cab0 - .05; ln = [deckpt(B, lerp(-xe, xe, k / 14) * .97, z) for k in range(15)]; strip(P, [p for p, _ in ln], [n for _, n in ln], .008, LINE, .002)
        for sd in (1, -1): ln = [deckpt(B, sd * xe * .97, lerp(z, B.zcr + .01, k / 6)) for k in range(7)]; strip(P, [p for p, _ in ln], [n for _, n in ln], .008, LINE, .002)
    if typ in ('sedan', 'hatch'):   # heater lines in the back glass
        for k in range(7): z = lerp(B.cab0 + .10, B.roof0 - .10, k / 6) if typ == 'sedan' else lerp(B.cab0 + .10, B.roof0 - .06, k / 6); ln = [deckpt(B, lerp(-.46, .46, j / 8), z) for j in range(9)]; strip(P, [p for p, _ in ln], [n for _, n in ln], .003, '#4a2d22@plain', .002)
    if typ != 'van':   # shark fin
        zz = (B.roof0 + .20 if typ in ('hatch', 'sedan') else B.roof0 + .45) if typ != 'ute' else (B.roof0 + B.roof1) / 2 - .1; yy = B.roof - .035
        P.prism([(zz + .13, yy - .005), (zz + .05, yy + .045), (zz - .02, yy + .06), (zz - .04, yy - .005)], -.022, .022, PAINT, axis='x', bevel=.012, seg=2)


def build(typ):
    B = Body(typ); c = B.c; lods = []; D = DESIGN[typ]; tall = typ in ('suv', 'ute')
    for lod in (0, 1):
        skin, per, zs = shell(B, lod)
        body, glass = split_glass(skin, lod, (B.belt + .09, B.belt + .3) if typ == 'van' else (B.belt + .08,) if lod == 0 else ())
        P = Part().merge(body); head, tail, rev, G = Part(), Part(), Part(), glass; hi = lod == 0
        P.box((B.hw * 2 - .16, .03, c['L'] - .5), (0, B.yb + .04, (B.zf + B.zr) / 2), DARK)
        nt = TRIM if tall else PAINT; arch_trim(P, B, nt, w=.052 if tall else .024, out=.020 if tall else .006, seg=18 if hi else 6)
        nose(P, head, B, hi); tail_end(P, tail, rev, B, hi); mirrors(P, B, hi)
        # Side skirt.
        za, zb = B.axles[0] - B.ra - .05, B.axles[1] + B.ra + .05
        for sd in (1, -1):
            r = [[B.side(lerp(za, zb, k / 8), B.yb + y, o) for k in range(9)] for y, o in ((.0, -.02), (.0, .018), (.075, .015), (.095, -.004))]
            q = Part(); q.grid(r, TRIM + '!', flip=False); P.merge(q, None if sd > 0 else Matrix.Scale(-1, 4, (1, 0, 0)))
        if hi:
            doors(P, B); bonnet_and_glass(P, B); interior(P, B); lining(P, body, B); running_gear(P, B)
            for sd in (1, -1):   # mud flaps
                for zc in B.axles: P.box((.20, .17, .012), (sd * (B.hw - .13), B.yb + .02, zc - B.ra - .012), '#18191b@rubber', bevel=.004)
        if typ == 'van':
            yc = (B.roof + B.belt) / 2 + .08; a_, b_ = deckpt(B, .3, B.zr)[0], deckpt(B, .3, B.zcr)[0]; lean = math.atan2(b_.z - a_.z, b_.y - a_.y); zc = lerp(a_.z, b_.z, (yc - a_.y) / (b_.y - a_.y)) - .008; R = Matrix.Rotation(lean, 3, 'X')
            for sd in (1, -1): P.box((.56, .62, .05), (sd * .33, yc, zc), SEAL, bevel=.02 if hi else 0, seg=2, rot=R); P.box((.50, .56, .012), (sd * .33, yc, zc - .026), '#10161a@glass', bevel=.005 if hi else 0, rot=R)
            if hi:
                P.box((B.hw * 2 - .16, B.belt - B.yb, .03), (0, (B.belt + B.yb) / 2, .20), INNER); P.prism([(-B.hw + .13, B.belt - .02), (B.hw - .13, B.belt - .02), (B.hw - .27, B.roof - .10), (-B.hw + .27, B.roof - .10)], .19, .22, '#7d7b76@panel')
                P.box((.014, B.roof - B.belt - .1, .02), (0, (B.roof + B.belt) / 2 - .03, zc - .012), LINE + '!', rot=R); wline(P, B, [('r', 0, D['gate'][1]), ('r', 0, .99)], 1, w=.014)
                for sd in (1, -1):
                    wline(P, B, [('r', 0, D['gate'][1]), ('r', D['gate'][0], D['gate'][1]), ('r', D['gate'][0] + .005, .99)], sd, w=.010)
                    for p in [upper(B, B.zcr + .06, t, .008)[0] for t in (.18, .82)] + [B.side(B.zcr + .05, B.belt - .30, .008)]: P.box((.028, .10, .09), (sd * p.x, p.y, p.z), PAINT, bevel=.010, seg=2)
                    P.box((.035, .30, .035), (sd * .10, B.belt - .02, facept(B, 'r', .1, B.belt - .1)[0].z - .02), TRIM, bevel=.010)
                    # Pressed panels on the load space, ribs along the roof.
                    for a, b in ((-2.36, -1.08), (-.92, .26)):
                        q = Part(); lo, up_ = .10, .86; ring = [(lerp(a, b, k / 8), lo) for k in range(9)] + [(b, lerp(lo, up_, k / 4)) for k in range(1, 5)] + [(lerp(b, a, k / 8), up_) for k in range(1, 9)] + [(a, lerp(up_, lo, k / 4)) for k in range(1, 4)]; o, i_ = [], []; mz, mt = (a + b) / 2, (lo + up_) / 2
                        g = [[upper(B, mz + (z - mz) * s, mt + (t - mt) * s, off)[0] for z, t in ring + ring[:1]] for s, off in ((1.03, .000), (1.0, .013), (.955, .013), (.925, .001))]; q.grid(g, PAINT + '!'); u, v, w = (Vector(q.v[k]) for k in q.f[26][:3])
                        if (v - u).cross(w - u).x < 0: q.f = [f[::-1] for f in q.f]
                        P.merge(q, None if sd > 0 else Matrix.Scale(-1, 4, (1, 0, 0)))
                    for x in (.18, .50): P.tube([deckpt(B, sd * x, z, .004)[0] for z in (B.roof1 - .12, 0, -1.2, B.roof0 + .1)], [(.028, .012)] * 4, PAINT, 6)
        if typ == 'suv':
            for sd in (1, -1):
                pt = lambda z, l: Vector((sd * (deckrow(B, z)[5].x - .02), deckrow(B, z)[5].y + l, z)); z0, z1 = B.roof0 + .16, B.roof1 - .12
                P.tube([pt(lerp(z1, z0, k / 6), .060) for k in range(7)], [(.016, .020)] * 7, TRIM, 8 if hi else 4)
                for z in (z1, (z0 + z1) / 2, z0): P.box((.045, .07, .10), tuple(pt(z, .028)), TRIM, bevel=.012 if hi else 0)
            for z in (B.roof1 - .5, B.roof0 + .55): r = deckrow(B, z)[5]; P.box((2 * r.x - .02, .022, .06), (0, r.y + .085, z), '#a9adad@paintedmetal', bevel=.008 if hi else 0)
            R = c['wheelR'] * .92; z = B.wall('r', 0, .8).z - .10; back = Matrix.Rotation(math.pi, 3, 'X')
            P.lathe([(R * .55, 0), (R * .88, .0), (R * .97, .03), (R, .06), (R, .15), (R * .97, .185), (R * .88, .21), (R * .60, .21)], (0, B.belt + .02, z + .10), '#232325@rubber', 28 if hi else 10, 'z', rot=back)
            P.lathe([(R * .66, .19), (R * .63, .225), (R * .3, .235), (0, .235)], (0, B.belt + .02, z + .10), PAINT, 24 if hi else 8, 'z', caps=False, rot=back)
            if hi: V, F = letters('62', .20); P.add([(-x, B.belt - .05 + y, z + .10 - .2375) for x, y in V], F, CHROME + '!', False); P.box((.12, .09, .16), (0, B.yb + .03, B.zr + .02), TRIM, bevel=.02); P.sphere(.026, (0, B.yb + .09, B.zr - .12), CHROME, 10, 7); bar(P, (0, B.yb + .04, B.zr + .02), (0, B.yb + .07, B.zr - .12), .016, TRIM, 6)
        if tall and hi:   # side steps
            for sd in (1, -1):
                x = B.hw + .035; P.tube([(sd * (x - .10), B.yb + .05, za + .02), (sd * x, B.yb + .02, za - .10), (sd * x, B.yb + .02, zb + .10), (sd * (x - .10), B.yb + .05, zb - .02)], .036, '#a9adad@paintedmetal' if typ == 'suv' else TRIM, 10)
                for z in (za - .35, zb + .35): P.box((.16, .006, .22), (sd * x, B.yb + .058, z), '#17181a@rubber'); bar(P, (sd * x, B.yb + .02, z), (sd * (x - .2), B.yb + .06, z), .018, TRIM, 6)
        if typ == 'ute':
            t0, t1 = B.tub(); x = B.hw - .11; n = 10 if hi else 5
            for sd in (1, -1): P.tube([(sd * x, B.belt, t1 - .14), (sd * (x - .03), B.belt + .36, t1 - .06), (sd * (x - .14), B.belt + .50, t1 - .04)], .032, TRIM, n); P.tube([(sd * (x - .02), B.belt + .02, t1 - .62), (sd * (x - .04), B.belt + .30, t1 - .12)], .024, TRIM, n)
            P.tube([(x - .13, B.belt + .50, t1 - .04), (0, B.belt + .52, t1 - .04), (-x + .13, B.belt + .50, t1 - .04)], .032, TRIM, n)
            if hi:
                f = B.wall('f', 0, .4).z + .05   # bull bar with lamps, tray floor ribs, hooks, snorkel
                for sd in (1, -1): P.tube([(sd * .36, B.yb + .06, f - .02), (sd * .36, B.belt - .30, f + .03), (sd * .34, B.belt - .08, f - .03)], .027, TRIM, 10); P.lathe([(.075, 0), (.085, .03), (.085, .075), (.070, .080)], (sd * .17, B.belt + .005, f - .055), DARK, 18, 'z', caps=False); P.lathe([(.074, .078), (.04, .086), (0, .088)], (sd * .17, B.belt + .005, f - .055), '#f4f1e2@glass', 18, 'z', caps=False)
                for y, w, dz in ((B.belt - .09, .34, -.03), (B.belt - .36, .36, .03)): P.tube([(-w, y, f + dz), (0, y, f + dz + .015), (w, y, f + dz)], .024, TRIM, 10)
                P.box((.5, .10, .05), (0, B.yb + .10, f - .02), TRIM, bevel=.02)
                for k in range(9): P.box((.045, .014, t1 - t0 - .12), (lerp(-.62, .62, k / 8), B.yb + .428, (t0 + t1) / 2), '#303236@paintedmetal', bevel=.005)
                for sd in (1, -1):
                    for z in (t0 + .25, t1 - .75): P.tube([(sd * (B.hw * .85), B.belt - .14, z - .03), (sd * (B.hw * .85 - .035), B.belt - .14, z), (sd * (B.hw * .85), B.belt - .14, z + .03)], .006, CHROME, 5)
                u = lambda z, t: upper(B, z, t, .035)[0]; s_ = lambda p: (-p.x, p.y, p.z); zz = B.cab1
                P.tube([s_(B.side(zz + .22, B.belt - .10, .02)), s_(B.side(zz + .10, B.belt - .03, .045)), s_(u(zz - .06, .1) + Vector((.0, .06, .0))), s_(u(B.roof1 + .05, .92) + Vector((.02, .02, .0))), s_(u(B.roof1 + .02, 1.0) + Vector((.05, .12, 0)))], [(.030, .040), (.034, .044), (.030, .036), (.030, .036), (.030, .036)], '#1b1c1e@rubber', 10); p = u(B.roof1 + .02, 1.0) + Vector((.05, .16, 0)); P.box((.09, .10, .15), (-p.x, p.y, p.z + .02), '#1b1c1e@rubber', bevel=.025, seg=2)
        if typ == 'hatch':
            q = [[B.deck(i, B.wall('s', B.roof0 + .05, 1), B.roof0 + .05) + Vector((0, dy, dz)) for i in (5, 4, 3, 2, 1, 0)] for dy, dz in ((-.012, .02), (.012, -.02), (.010, -.17), (-.012, -.16), (-.02, -.02))]
            h = Part(); h.grid(q, PAINT, flip=True); P.merge(h.mirror_x())
        lods.append((P, G, head, tail, rev))
    # Livery band: follows the doors from nose to tail (police, ambulance, taxi, van).
    band = Part()
    for sd in (1, -1):
        zz = [lerp(B.zcf - .05, B.zcr + .05, k / 30) for k in range(31)]
        for (y0, y1, nm) in ((-.235, -.075, 'band@paintedmetal'), (-.30, -.245, 'band2@paintedmetal')):
            q = Part(); rows = [[B.wall('s', z, max(B.fy(z, B.belt + lerp(y0, y1, j / 3)), 0), .0024) for z in zz] for j in range(4)]
            keep = [all(B.belt + y0 > B.c['wheelR'] + math.sqrt(max(0, (B.ra + .03) ** 2 - (z - zc) ** 2)) if abs(z - zc) < B.ra + .03 else True for zc in B.axles for z in (zz[i], zz[i + 1])) for i in range(30)]
            q.grid(rows, lambda j, i: nm if keep[i] else None, flip=False); band.merge(q, None if sd > 0 else Matrix.Scale(-1, 4, (1, 0, 0)))
    e = B.wall('f', .72, .72)
    return lods, band, dict(headZ=round(B.zf, 3), headY=round(e.y, 3), headX=round(e.x, 3), tailZ=round(B.zr, 3))


def bus_detail(P, W, L, zf, zr, yb, yt, axles, ra, belt, top, win, doorF, doorR):
    """Everything on the outside of the bus that is more than its shell."""
    side = W / 2 - .02; YEL = '#e2b33a@paintedmetal'; w = W / 2 - .28
    # Front: black mask, wipers, bonnet slot, badge, lamp bowls, fogs, tow cover.
    P.box((W - .34, .30, .012), (0, .90, zf + .004), BLACKP, bevel=.03, seg=2); P.box((W - 1.5, .014, .016), (0, .96, zf + .012), CHROME); P.box((W - 1.5, .014, .016), (0, .84, zf + .012), CHROME)
    P.lathe([(.098, 0), (.098, .010), (.080, .018), (.070, .010)], (0, .90, zf + .010), CHROME, 24, 'z', caps=False); P.lathe([(.072, .010), (0, .012)], (0, .90, zf + .010), '#16324a@glass', 24, 'z', caps=False); P.prism([(.0, -.055), (.026, -.01), (.012, .055), (-.022, .012)], zf + .021, zf + .028, CHROME)
    for s in (-1, 1):
        for dx in (-.10, .06): x = s * (W / 2 - .36) + dx; P.lathe([(.060, 0), (.060, .010), (.046, .012), (.040, .004)], (x, .86, zf + .016), CHROME, 18, 'z', caps=False); P.lathe([(.040, .004), (.03, .012), (0, .016)], (x, .86, zf + .016), '#cfdde4@glass', 16, 'z', caps=False)
        P.box((.07, .13, .012), (s * (W / 2 - .19), .86, zf + .012), '#e08a24@glass', bevel=.004); P.box((.24, .13, .02), (s * (W / 2 - .42), .50, zf + .056), BLACKP, bevel=.01); P.lathe([(.046, 0), (.046, .012), (.034, .010), (0, .014)], (s * (W / 2 - .42), .50, zf + .064), ['#c3c7c8@steel', CHROME, '#e9eef0@glass'], 16, 'z', caps=False)
        P.tube([(s * .10, 1.06, zf + .075), (s * .30, 1.30, zf + .080), (s * .52, 1.62, zf + .070)], .010, DARK, 6); P.tube([(s * .16, 1.60, zf + .072), (s * .52, 1.62, zf + .068), (s * .86, 1.64, zf + .050)], [(.005, .012)] * 3, DARK, 5); P.sphere(.03, (s * .10, 1.05, zf + .06), DARK, 10, 6)
    P.box((.026, 1.42, .02), (0, 1.75, zf + .050), SEAL)
    P.box((W - .16, .05, .14), (0, .70, zf + .01), PAINT, bevel=.02, seg=2)
    # Sides: skirt joints, hatches, aluminium rail, side lamps, glass joints, lettering.
    for s in (-1, 1):
        x = s * side; T = Matrix.Identity(4); zs = [z for z in (zf - 1.6, 2.10, 1.0, -.72, -1.85, -4.30, zr + .5) if not any(abs(z - a) < ra + .1 for a in axles)]
        for z in zs: P.box((.006, belt - yb - .12, .012), (x, (belt + yb) / 2 - .02, z), LINE + '!')
        q = [(axles[0] - ra - .06, doorR[1] + .05 if s > 0 else axles[1] + ra + .06)] + ([(doorR[0] - .05, axles[1] + ra + .06)] if s > 0 else []) + [(axles[1] - ra - .06, zr + .24)]
        for a, b in q: P.box((.020, .055, a - b), (x + s * .006, .66, (a + b) / 2), '#b4b8b8@steel', bevel=.006); P.box((.010, .012, a - b), (x + s * .012, .66, (a + b) / 2), LINE)
        for z in (2.0, .8, -.9, -1.9, -4.7): P.box((.012, .045, .10), (x + s * .004, .74, z), '#e08a24@glass', bevel=.004) if not (s > 0 and doorR[0] - .1 < z < doorR[1] + .1) else None
        for a, b in win: P.box((.012, top - belt - .02, .03), (s * (side - .020), (belt + top) / 2, a - .02), SEAL); P.box((.008, .014, b - a - .08), (s * (side - .022), top - .36, (a + b) / 2), SEAL)
        z0 = -4.75; P.box((.012, .34, .80), (x + s * .002, .92 if False else .98, z0), '#1b1c1f@plain', bevel=.01); [P.box((.02, .018, .74), (x + s * .008, .85 + k * .052, z0), '#3b3d41@paintedmetal') for k in range(6)]
        V, F = letters('TERRACE TRANSIT', .20); P.add([(s * (side - .031), 2.62 + y, -.9 - s * x_) for x_, y in V], F, '#f6eedf@plain!', False)
        V, F = letters('62', .15); P.add([(s * (side + .003), 1.0 + y, zf - 1.78 - s * x_) for x_, y in V], F, '#f6eedf@plain!', False)
        P.box((.02, .05, 7.8), (s * (side - .06), 2.955 if False else yt - .16, -.4), PAINT, bevel=.008)
    # Doors: rubber edges, grab rails.
    for a, b in (doorF, doorR):
        m = (a + b) / 2; P.box((.022, 1.94, .035), (W / 2 + .012, 1.40, m), SEAL); [bar(P, (W / 2 - .06, 1.05, m + d), (W / 2 - .06, 1.85, m + d), .016, YEL, 8) for d in (-.12, .12)]; P.box((.05, .05, b - a + .06), (W / 2 - .005, 2.42, m), '#1a1b1e@plain', bevel=.01); P.box((.09, .03, b - a), (W / 2 - .06, .40, m), YEL)
    # Rear: engine louvres, high lamps, bumper step, exhaust, number.
    P.box((1.50, .62, .014), (0, 1.02, zr - .004), '#1b1c1f@plain', bevel=.02)
    for k in range(9): P.box((1.42, .030, .022), (0, .76 + k * .065, zr - .012), '#3b3d41@paintedmetal', rot=Matrix.Rotation(.5, 3, 'X'))
    for s in (-1, 1): P.box((.13, .06, .02), (s * (W / 2 - .42), 2.74, zr - .004), '#8a1f1a@glass', bevel=.006); P.box((.16, .10, .012), (s * (W / 2 - .24), 1.47, zr - .022), '#e08a24@glass', bevel=.005); P.box((.17, .05, .014), (s * (W / 2 - .3), .50, zr - .066), '#8a1f1a@glass', bevel=.004)
    P.box((.56, .05, .02), (0, 2.74, zr - .004), '#8a1f1a@glass', bevel=.006); V, F = letters('6262', .13); P.add([(.62 - x_, 1.42 + y, zr - .003) for x_, y in V], F, '#f6eedf@plain!', False)
    P.lathe([(.045, 0), (.05, .01), (.05, .16), (.042, .16), (.04, .02)], (-.8, .34, zr + .10), CHROME, 14, 'z', caps=False, rot=Matrix.Rotation(math.pi, 3, 'X'))
    # Roof: air-conditioning fans, hatches, aerial.
    for z in (-2.3, -1.6, -.9):
        P.lathe([(.27, 0), (.29, .02), (.27, .035), (.25, .01), (0, .01)], (0, yt + .20, z), ['#1b1c1f@plain'] * 3 + ['#2d2f32@plain'], 24, 'y', caps=False); [P.box((.52, .008, .03), (0, yt + .222, z), '#4a4d50@paintedmetal', m=move(0, 0, 0), rot=Matrix.Rotation(k * math.pi / 3, 3, 'Y')) for k in range(3)]
    P.box((.8, .07, .8), (0, yt + .04, 3.7), '#d9dcd8@panel', bevel=.02, seg=2); P.box((.8, .07, .8), (0, yt + .04, -4.2), '#d9dcd8@panel', bevel=.02, seg=2); bar(P, (.6, yt, 4.4), (.6, yt + .34, 4.2), .008, DARK, 5)
    # Driver's place and rails inside.
    P.box((.50, .12, .50), (-.62, 1.16, zf - .95), SEAT, bevel=.04, seg=2); P.box((.50, .74, .12), (-.62, 1.52, zf - 1.22), SEAT, bevel=.04, seg=2, rot=Matrix.Rotation(-.12, 3, 'X')); P.box((.40, .28, .40), (-.62, .96, zf - .95), '#2b2d30@plain')
    P.tube([(-.62 + .23 * math.cos(a), 1.50 + .23 * math.sin(a) * .42, zf - .50 + .23 * math.sin(a) * .90) for a in [k / 22 * 2 * math.pi for k in range(22)]], .017, DARK, 7, closed=True); bar(P, (-.62, 1.49, zf - .50), (-.62, 1.15, zf - .34), .03, DARK, 8); P.box((.95, 1.0, .03), (-.68, 1.55, zf - 1.42), '#6a6e72@panel', bevel=.01)
    for x in (-.40, .40): bar(P, (x, 2.36, 3.7), (x, 2.36, zr + .5), .016, YEL, 8)


def bus():
    c = CFG['cars']['bus']; W, L = c['W'], c['L']; zf = c['wheelBase'] / 2 + c['frontOverhang']; zr = zf - L; yb, yt = c['clearance'], c['roof'] - .02; ra = c['wheelR'] + .09
    lods = []; axles = (c['wheelBase'] / 2, -c['wheelBase'] / 2); belt = 1.18; top = 2.52
    for lod in (0, 1):
        hi = lod == 0; P, G, head, tail, rev = Part(), Part(), Part(), Part(), Part()
        # Cross-section: rounded box, lofted front to back with rounded ends.
        def sec(z):
            e = min(zf - z, z - zr); k = clamp(1 - e / .22); sh = .22 * (1 - math.sqrt(max(0, 1 - k * k)))
            hw = W / 2 - .02 - sh * .75; r = .20
            pts = [(hw - .03, yb), (hw, yb + .06), (hw, .60), (hw, belt - .02), (hw, belt), (hw - .012, belt + .03), (hw - .035, top - .03), (hw - .035, top)]
            for q in range(1, 6 if hi else 3): a = q / (5 if hi else 2) * math.pi / 2; pts.append((hw - .035 - r + r * math.cos(a), yt - r - sh * .5 + r * math.sin(a)))
            pts += [(hw * .5, yt + .015 - sh * .5), (0, yt + .02 - sh * .5)]
            return pts
        zs = {zf, zf - .02, zf - .06, zf - .13, zf - .22, zr, zr + .02, zr + .06, zr + .13, zr + .22}
        if not hi: zs = {zf, zf - .08, zf - .22, zr, zr + .08, zr + .22}
        n = 12 if hi else 6
        for zc in axles: zs |= {round(zc + ra * math.cos(math.pi * k / n), 4) for k in range(n + 1)} | {zc + ra + .004, zc - ra - .004}
        win = []; z = zf - 1.62
        while z - 1.28 > zr + .35: win.append((z - 1.24, z)); z -= 1.32
        doorF = (zf - 1.50, zf - .42); doorR = (-.62, .62)
        for a, b in win: zs |= {a, b}
        zs |= {*doorF, *doorR}
        zs = sorted(zs, reverse=True); zz = [zs[0]]
        for q in zs[1:]:
            if zz[-1] - q > .003: zz.append(q)
        rows = []
        for z in zz:
            r = []
            for x, y in sec(z):
                for zc in axles:
                    d = abs(z - zc)
                    if d < ra + 1e-6 and y < belt - .05: y = max(y, c['wheelR'] + math.sqrt(max(0, ra * ra - d * d)))
                r.append(Vector((x, y, z)))
            rows.append(r)
        band = 'band@paintedmetal'
        def slot(kerb):
            def f(j, i):
                m = (zz[j] + zz[j + 1]) / 2
                if kerb and 1 <= i <= 6 and any(a < m < b for a, b in (doorF, doorR)): return None                    # doorways
                if i == 5 and (any(a - .001 < m < b + .001 for a, b in win) and not (kerb and doorR[0] < m < doorR[1]) or not kerb and doorF[0] < m < doorF[1]): return 'glassS'
                return '#1a1b1e@plain' if i in (4, 5, 6) else PAINT
            return f
        S = Part(); S.grid(rows, slot(True), flip=True); q = Part(); q.grid(rows, slot(False), flip=True); S.merge(q, Matrix.Scale(-1, 4, (1, 0, 0)))
        body, glass = split_glass(S, lod); P.merge(body); G.merge(glass)
        # Ends.
        for z, sg in ((zf, 1), (zr, -1)):
            ring = [Vector((x, y, z)) for x, y in sec(z)]; loop = ring + [Vector((-p.x, p.y, z)) for p in ring[::-1][1:]]
            q = bmesh.new(); q.faces.new([q.verts.new(p) for p in loop]); w_, a_, b_ = (W / 2 - .30, 1.07, 2.44) if sg > 0 else (W / 2 - .42, 1.57, 2.38)   # open behind the end windows
            for co, no in (((w_, 0, 0), (1, 0, 0)), ((-w_, 0, 0), (1, 0, 0)), ((0, a_, 0), (0, 1, 0)), ((0, b_, 0), (0, 1, 0))): bmesh.ops.bisect_plane(q, geom=list(q.verts) + list(q.edges) + list(q.faces), plane_co=co, plane_no=no, dist=1e-5)
            q.verts.index_update(); F = [tuple(v.index for v in f.verts) for f in q.faces if not (abs(f.calc_center_median().x) < w_ and a_ < f.calc_center_median().y < b_)]; V = [v.co[:] for v in q.verts]; q.free()
            up = lambda f: (Vector(V[f[1]]) - Vector(V[f[0]])).cross(Vector(V[f[2]]) - Vector(V[f[1]])).z * sg > 0; P.add(V, [f if up(f) else f[::-1] for f in F], PAINT, smooth=False)
        w = W / 2 - .28
        for z, sg, y0, y1, wd in ((zf, 1, 1.05, 2.46, w), (zr, -1, 1.55, 2.40, w - .12)):
            for x in (-wd, wd): P.box((.06, y1 - y0 + .06, .02), (x, (y0 + y1) / 2, z + sg * .004), SEAL, bevel=.008 if hi else 0)
            for y in (y0, y1): P.box((wd * 2 + .06, .06, .02), (0, y, z + sg * .004), SEAL, bevel=.008 if hi else 0)
            n = 8 if hi else 2; g = [[Vector((lerp(-wd, wd, k / n), y, z + sg * (.018 + .035 * (1 - (2 * k / n - 1) ** 2)))) for k in range(n + 1)] for y in (y0, (y0 + y1) / 2, y1)]
            G.grid(g, 'glass@glass', flip=sg < 0)
        P.box((W - .5, .34, .05), (0, 2.68, zf + .006), '#141517@plain', bevel=.01)            # destination board housing
        if hi: bus_detail(P, W, L, zf, zr, yb, yt, axles, ra, belt, top, win, doorF, doorR)
        P.box((W - .16, .34, .10), (0, .50, zf + .01), TRIM, bevel=.03, seg=2); P.box((W - .16, .34, .10), (0, .50, zr - .01), TRIM, bevel=.03, seg=2)
        plate(P, (0, .50, zf + .068), 1, '620 GTB', hi); plate(P, (0, .50, zr - .068), -1, '620 GTB', hi)
        for sd in (1, -1):
            P.box((.44, .20, .03), (sd * (W / 2 - .36), .86, zf + .004), '#1b1c1f@plain', bevel=.01); head.box((.40, .16, .03), (sd * (W / 2 - .36), .86, zf + .014), 'lens@glass', bevel=.01 if hi else 0)
            P.box((.20, .62, .03), (sd * (W / 2 - .24), 1.12, zr - .004), '#1b1c1f@plain', bevel=.01); tail.box((.16, .36, .03), (sd * (W / 2 - .24), 1.22, zr - .014), 'lens@glass', bevel=.01 if hi else 0); rev.box((.16, .16, .03), (sd * (W / 2 - .24), .92, zr - .014), 'lens@glass', bevel=.01 if hi else 0)
            if hi:
                P.tube([(sd * (W / 2 - .1), 2.62, zf - .05), (sd * (W / 2 + .06), 2.70, zf + .16), (sd * (W / 2 + .13), 2.66, zf + .26), (sd * (W / 2 + .13), 2.46, zf + .27)], .024, TRIM, 8); x = sd * (W / 2 + .13)
                pod(P, [(x, 2.20, zf + .35, .055, .15), (x, 2.20, zf + .32, .095, .22), (x, 2.20, zf + .24, .105, .235)], TRIM, 14); pod(P, [(x, 2.27, zf + .241, .088, .135), (x, 2.27, zf + .237, .086, .133)], '#9fb2bc@glass', 14); pod(P, [(x, 2.055, zf + .241, .088, .060), (x, 2.055, zf + .237, .086, .058)], '#9fb2bc@glass', 14)
                for zc in axles:
                    for k in range(6): a = lerp(.1, math.pi - .1, k / 5)
        if hi:
            # Two-leaf doors on the kerb side (keep left: +X), glass panels in dark frames.
            for a, b in (doorF, doorR):
                x = W / 2 - .012
                for q in range(2):
                    z0, z1 = lerp(a, b, q / 2) + .02, lerp(a, b, (q + 1) / 2) - .02
                    [P.box((.03, h, d), (x + .006, y, z), '#1a1b1e@plain', bevel=.006) for y, h, z, d in ((1.40, 1.98, z0 + .03, .06), (1.40, 1.98, z1 - .03, .06), (.45, .12, (z0 + z1) / 2, z1 - z0), (2.35, .08, (z0 + z1) / 2, z1 - z0), (1.12, .05, (z0 + z1) / 2, z1 - z0))]; G.box((.012, 1.84, z1 - z0 - .08), (x + .006, 1.42, (z0 + z1) / 2), 'glass@glass')
            P.box((1.7, .20, 2.4), (0, yt + .10, -1.6), PAINT, bevel=.07, seg=2); P.box((1.4, .14, 1.0), (0, yt + .08, 2.0), PAINT, bevel=.05, seg=2)   # air conditioning
            for zc in axles:
                for sd in (1, -1):
                    r0 = ra; rr = [[], [], []]
                    for k in range(15):
                        a = lerp(-.02, math.pi + .02, k / 14)
                        for q, (r, xo) in enumerate(((r0 - .004, .02 - .32), (r0 - .004, .014), (r0 + .04, .010))): rr[q].append(Vector((sd * (W / 2 - .02 + xo), c['wheelR'] + math.sin(a) * r, zc + math.cos(a) * r)))
                    P.grid(rr, TRIM, flip=sd > 0)
            for k in range(8):
                z = 4.1 - k * 1.18
                for x in (-.72, .72):
                    if x > 0 and (doorR[0] - .3 < z < doorR[1] + .35 or z > doorF[0] - .2): continue    # room at the doors
                    for dx in (-.215, .215): P.box((.41, .10, .44), (x + dx, 1.02, z), '#2f5d73@fabric', bevel=.03, seg=2); P.box((.41, .62, .08), (x + dx, 1.36, z - .235), '#2f5d73@fabric', bevel=.03, seg=2, rot=Matrix.Rotation(-.1, 3, 'X')); P.box((.26, .30, .012), (x + dx, 1.42, z - .195), '#d9a441@fabric', rot=Matrix.Rotation(-.1, 3, 'X'))
                    P.box((.80, .16, .30), (x, .90, z), '#35373a@plain'); bar(P, (x - .42 * (1 if x > 0 else -1), 1.66, z - .30), (x - .42 * (1 if x > 0 else -1), 2.60, z - .30), .016, '#e2b33a@paintedmetal', 6)
            P.box((W - .2, .04, L - .6), (0, .82, (zf + zr) / 2), INNER); [(P.box((.34, .05, b - a), (W / 2 - .26, .58, (a + b) / 2), INNER), P.box((.03, .42, b - a), (W / 2 - .44, .62, (a + b) / 2), INNER)) for a, b in (doorF, doorR)]; P.box((W - .16, .04, L - .5), (0, 2.62, (zf + zr) / 2), '#8f9296@plain')
            P.box((W - .3, .5, .4), (0, 1.02, zf - .35), DARK, bevel=.06, seg=2)
        for sd in (1, -1):
            for zc in axles:
                well = [[], [], []]
                for k in range(9): a = k / 8 * math.pi; z, y = zc + math.cos(a) * (ra + .01), c['wheelR'] + math.sin(a) * (ra + .01); well[0].append(Vector((sd * (W / 2 - .06), y, z))); well[1].append(Vector((sd * (W / 2 - .5), y, z))); well[2].append(Vector((sd * (W / 2 - .5), c['wheelR'], zc)))
                P.grid(well, DARK, flip=sd > 0)
        P.box((W - .2, .04, L - .4), (0, yb + .05, (zf + zr) / 2), DARK)
        lods.append((P, G, head, tail, rev))
    band = Part()
    for sd in (1, -1):
        for y0, y1, nm in ((.92, 1.10, 'band@paintedmetal'), (.84, .89, 'band2@paintedmetal')): band.box((.006, y1 - y0, L - .6), (sd * (W / 2 - .017), (y0 + y1) / 2, (zf + zr) / 2), nm)
    return lods, band, dict(headZ=round(zf, 3), headY=.86, headX=round(W / 2 - .36, 3), tailZ=round(zr, 3))


def wheel(style, lod):
    """Unit wheel: radius 1, width 1 along X, outer face on +X (instances scale it to size)."""
    P = Part(); hi = lod == 0; RUB, RIM, GAP = '#232325@rubber', 'rim@steel', '#0e0f11@plain'; seg = (36, 14)[lod]; face = lambda prof, slot, n=seg: P.lathe(prof, slot=slot, seg=n, axis='x', caps=False)
    if hi:   # tyre: bead, bulged sidewall, shoulder, three grooves
        face([(.66, -.44), (.70, -.485), (.80, -.50), (.90, -.49), (.965, -.44), (.99, -.36), (1, -.24), (1, -.17), (.978, -.165), (.978, -.125), (1, -.12), (1, -.022), (.978, -.018), (.978, .018), (1, .022), (1, .12), (.978, .125), (.978, .165), (1, .17), (1, .24), (.99, .36), (.965, .44), (.90, .49), (.80, .50), (.70, .485), (.665, .44)], RUB)
        for k in range(32):  # shoulder blocks
            R = Matrix.Rotation(2 * math.pi * k / 32, 4, 'X')
            for s in (-1, 1): P.add([(s * .245, 1.0015, -.010), (s * .245, 1.0015, .010), (s * .375, .9915, .010), (s * .375, .9915, -.010), (s * .445, .964, .008), (s * .445, .964, -.008)], [(0, 1, 2, 3), (3, 2, 4, 5)] if s > 0 else [(3, 2, 1, 0), (5, 4, 2, 3)], '#0c0d0e@plain!', m=None) if False else P.merge(Part().add([(s * .245, 1.0015, -.010), (s * .245, 1.0015, .010), (s * .375, .9925, .010), (s * .375, .9925, -.010), (s * .445, .966, .008), (s * .445, .966, -.008)], [(0, 1, 2, 3), (3, 2, 4, 5)] if s > 0 else [(3, 2, 1, 0), (5, 4, 2, 3)], '#0c0d0e@plain!'), R)
        face([(.835, .502), (.845, .506), (.855, .502)], '#2d2e30@rubber'); face([(.735, .4935), (.745, .4985), (.755, .4955)], '#2d2e30@rubber')
        face([(.665, .43), (.705, .455), (.705, .495), (.690, .508), (.665, .500), (.645, .44), (.625, .30), (.60, -.30)], RIM); face([(.60, -.30), (.64, -.46), (.70, -.46)], RIM, 20)
        face([(.60, -.06), (.17, -.06)], GAP, 24)                                                                            # drum shadow
        face([(.53, .02), (.53, .07), (.24, .07), (.22, .14), (.12, .14)], ['#6f7377@steel', '#8f9498@steel', '#55595d@steel', '#55595d@steel'], 28)   # brake disc and bell
        for k in range(15):
            for r in (.32, .43): a = 2 * math.pi * (k + (r > .4) * .5) / 15; P.cyl(.014, .014, .004, (.069, r * math.cos(a), r * math.sin(a)), '#2a2c2e@plain', 6, 'x')
    else:
        face([(.68, -.5), (.92, -.5), (1.0, -.25), (1.0, .25), (.92, .5), (.68, .5)], RUB); face([(.68, .5), (.64, .44), (.62, .1)], RIM); face([(.64, .05), (0, .05)], GAP)
    def spoke(R, o0, o1, w0, w1, r0=.15, r1=.655, d0=.40, d1=.45):
        """Chamfered bar from hub to rim, dished in the middle."""
        q = []
        for t in ((0, .35, .7, 1) if hi else (0, 1)):
            y, o, w, d = lerp(r0, r1, t), lerp(o0, o1, t), lerp(w0, w1, t), lerp(d0, d1, t) - .045 * math.sin(t * math.pi); q.append([Vector((x, y, o + w * e)) for e, x in ((-1, d - .16), (-1, d - .025), (-.6, d), (.6, d), (1, d - .025), (1, d - .16))])
        S = Part(); S.grid(q, RIM, flip=False); P.merge(S, R)
    turnx = lambda k, n: Matrix.Rotation(2 * math.pi * k / n, 4, 'X')
    if style == 'alloy':     # five split spokes
        for k in range(5):
            R = turnx(k, 5); spoke(R, 0, 0, .085, .075, .14, .40)
            for s in (-1, 1): spoke(R, s * .035, s * .20, .045, .050, .34, .655, .405, .45)
    elif style == 'sport':   # ten slim blades in pairs
        for k in range(5):
            for s in (-1, 1): spoke(turnx(k, 5), s * .055, s * .15, .040, .036, .15, .655, .41, .455)
    else:                    # pressed steel with oval vents and a cap
        n = 10; face([(.655, .24), (.56, .34), (.50, .345), (.36, .30), (.24, .36), (.17, .37), (0, .37)], RIM)
        if hi:
            for k in range(n):
                a = 2 * math.pi * k / n; P.merge(Part().add([(.348 - .05 * (.05 * math.sin(b) + .02) , .465 + .052 * math.sin(b), .078 * math.cos(b)) for b in [2 * math.pi * j / 12 for j in range(12)]], [tuple(reversed(range(12)))], GAP + '!', False), Matrix.Rotation(a, 4, 'X'))
        else:
            for k in range(6): P.merge(Part().add([(.352, .42, -.08), (.352, .42, .08), (.352, .52, .08), (.352, .52, -.08)], [(3, 2, 1, 0)], GAP + '!', False), turnx(k, 6))
    face([(.20, .30), (.195, .41), (.165, .43)] if hi else [(.19, .30), (.16, .44), (0, .45)], RIM, 20 if hi else 6)
    if hi:
        face([(.165, .43), (.150, .385), (.085, .385)], RIM, 20); face([(.085, .38), (.080, .47), (.065, .485), (0, .488)], RIM if style != 'steel' else '#5b5f63@steel', 18); face([(.052, .4885), (0, .4895)], '#16324a@glass', 14)
        for k in range(5): a = 2 * math.pi * (k + .5) / 5; P.cyl(.024, .021, .045, (.385, .125 * math.cos(a), .125 * math.sin(a)), '#4a4d50@steel', 6, 'x')
        P.cyl(.010, .008, .06, (.44, .60 * math.cos(.31), .60 * math.sin(.31)), '#1a1b1c@rubber', 6, 'x')
    return P


def extras():
    """Roof and boot add-ons, origin on the panel they sit on."""
    out = {}
    P = out['kit.lightbar'] = Part()
    P.prism([(-.15, 0), (.15, 0), (.13, .035), (-.13, .035)], -.60, .60, '#1d1e21@plain', axis='x', bevel=.006)
    P.box((.16, .085, .235), (0, .075, 0), '#26272a@plain', bevel=.012, seg=2); P.box((1.18, .008, .25), (0, .124, 0), '#1d1e21@plain')
    for sd in (1, -1): P.box((.03, .05, .26), (sd * .40, -.01, 0), '#1d1e21@plain'); P.box((.04, .09, .24), (sd * .585, .08, 0), '#dfe3e4@glass', bevel=.012, seg=2)
    L = out['kit.lamp'] = Part(); L.prism([(-.115, 0), (.115, 0), (.10, .082), (-.10, .082)], -.235, .235, 'lens@glass', axis='x', bevel=.02, seg=2)
    T = out['kit.taxi'] = Part(); T.prism([(-.15, 0), (.15, 0), (.09, .20), (-.09, .20)], -.36, .36, '#fff4c8@plain', axis='x', bevel=.03, seg=2)
    S = out['kit.spoiler'] = Part()
    n = 12; rows = []
    for dz, dy in ((-.10, .006), (-.02, .022), (.08, .016), (.12, 0), (.02, -.010), (-.10, .006)):
        rows.append([Vector((x, .125 + dy - .05 * (x / .72) ** 4, dz + .10 * (x / .72) ** 2)) for x in (lerp(-.72, .72, k / n) for k in range(n + 1))])
    S.grid(rows, PAINT, flip=False)
    for sd in (1, -1): S.add([rows[j][0 if sd < 0 else n] for j in range(5)], [(0, 1, 2, 3, 4) if sd > 0 else (4, 3, 2, 1, 0)], PAINT); S.box((.035, .14, .10), (sd * .52, .055, .02), PAINT, bevel=.008)
    return out


if __name__ == '__main__':
    only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    pk = Pack('_test' if only else 'cars', soft=True)  # a partial build never touches the game's pack
    for typ in ['hatch', 'sedan', 'ute', 'suv', 'van', 'bus']:
        if only and typ not in only: continue
        lods, band, meta = build(typ) if typ != 'bus' else bus()
        for name, k in (('body', 0), ('glass', 1), ('head', 2), ('tail', 3), ('rev', 4)):
            pk.add(f'{typ}.{name}', [bake(l[k], angle=32 if k == 0 else 50, ao=.95 if k == 0 else None, ao_dist=.55, rays=36 if i == 0 else 20, ground=0.0) for i, l in enumerate(lods)], meta if k == 0 else None)
        pk.add(f'{typ}.band', [bake(band, angle=60)])
    for name, p in extras().items(): pk.add(name, [bake(p, angle=40)])
    for st in ('alloy', 'sport', 'steel'): pk.add(f'wheel.{st}', [bake(wheel(st, l), angle=34, ao=.9, ao_dist=.35, rays=28) for l in (0, 1)])
    pk.save()
