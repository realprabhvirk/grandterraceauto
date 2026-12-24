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
    'van': dict(cab1=1.98, roof1=1.02, nose=0.16, tail=0.02, cab0=0.13, roof0=0.22, tumble=0.10, rz=0.50, rr=0.11, n=2.9, nr=5.0, crown=0.05, bow=0.10, flare=0.012, roofarc=0.02),
}
SIDE = curve([(0, .075), (.05, .024), (.14, .010), (.30, .004), (.46, 0), (.60, .003), (.69, .014), (.755, .006), (.86, .013), (.94, .030), (1, .080)])
FRONT = curve([(0, .12), (.05, .035), (.14, .002), (.32, 0), (.46, .006), (.60, .022), (.70, .034), (.78, .05), (.88, .08), (.95, .12), (1, .19)])
REAR = curve([(0, .12), (.05, .025), (.14, 0), (.32, 0), (.46, .006), (.56, .034), (.66, .044), (.78, .05), (.88, .056), (.95, .075), (1, .12)])
ROWS = {0: [0, .05, .14, .30, .46, .60, .69, .755, .86, .94, .975, 1], 1: [0, .10, .46, .755, .94, 1]}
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
    drows, zs = [], []
    for j, e in enumerate(edge):
        if j == 0: row = [s.wall('f', t, 1) for t in pf]
        elif j == len(edge) - 1: row = [s.wall('r', t, 1) for t in pr]
        else:
            zc = e.z
            # Follow the bowed nose and tail, fading into straight rows.
            zc += (f0.z - ef) * (1 - smooth(0, .55, ef - e.z)) ** 1.5 - (er - r0.z) * (1 - smooth(0, .4, e.z - er)) ** 1.5
            row = [s.deck(i, e, zc) for i in cols]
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
    strip(P, pp, nn, w, '#0c0d0e@plain')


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


def mirrors(P, B):
    x0 = B.hw - .03; z, y = B.cab1 - .33, B.ysh(B.cab1 - .33) + .10
    for sd in (1, -1):
        P.tube([(sd * (x0 - .05), y - .075, z + .02), (sd * (x0 + .03), y - .045, z + .01), (sd * (x0 + .07), y - .02, z)], (.022, .012), TRIM, 6)
        P.box((.17, .115, .075), (sd * (x0 + .125), y, z), PAINT, bevel=.032, seg=2)
        P.box((.145, .09, .006), (sd * (x0 + .125), y, z - .0385), '#8fa2ac@glass', bevel=.002)


def interior(P, B):
    c = B.c; hw = B.hw - .06; z0, z1 = max(B.cab0, c['cabin'][0] if B.typ != 'van' else .12), B.cab1; sx, sy, sz = c['seat']; belt = B.belt
    P.box((hw * 2 - .04, .03, z1 - z0 + .1), (0, B.yb + .07, (z0 + z1) / 2), INNER)
    P.box((hw * 2 - .10, .20, .40), (0, belt - .13, z1 - .22), DARK, bevel=.05, seg=2)
    P.box((hw * 2 - .3, belt - B.yb - .3, .10), (0, (belt + B.yb) / 2 - .06, z1 - .12), DARK)
    P.box((.40, .07, .13), (sx, belt - .02, z1 - .36), DARK, bevel=.025, seg=2)
    P.box((.16, .30, .75), (0, B.yb + .22, z1 - .70), INNER, bevel=.03)
    # Steering wheel (right-hand drive).
    P_ = [(sx + .175 * math.cos(a), sy + .30 + .175 * math.sin(a) * .93, sz + .47 + .175 * math.sin(a) * -.38) for a in [k / 18 * 2 * math.pi for k in range(18)]]
    P.tube(P_, .013, DARK, 6, closed=True)
    P.box((.33, .035, .02), (sx, sy + .30, sz + .47), DARK, rot=Matrix.Rotation(.4, 3, 'X')); P.cyl(.045, .045, .03, (sx, sy + .30, sz + .465), DARK, 10, 'z')
    def seat(x, z, w=.48):
        P.box((w, .14, .50), (x, sy - .06, z), SEAT, bevel=.05, seg=2)
        P.box((w, .60, .13), (x, sy + .26, z - .30), SEAT, bevel=.055, seg=2, rot=Matrix.Rotation(-.16, 3, 'X'))
        P.box((.26, .17, .09), (x, sy + .64, z - .37), SEAT, bevel=.04, seg=2, rot=Matrix.Rotation(-.16, 3, 'X'))
    for sd in (1, -1): seat(sd * abs(sx), sz)
    if B.typ in ('sedan', 'hatch', 'suv'):
        zr = sz - (.98 if B.typ != 'hatch' else .85)
        P.box((hw * 2 - .16, .15, .48), (0, sy - .05, zr), SEAT, bevel=.05, seg=2); P.box((hw * 2 - .16, .56, .13), (0, sy + .24, zr - .28), SEAT, bevel=.05, seg=2, rot=Matrix.Rotation(-.2, 3, 'X'))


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
    P.add(vs, [tuple(m[k] for k in f[::-1]) for f in f2], '#3b3c40@plain')


def build(typ):
    B = Body(typ); c = B.c; out = {}
    lods = []
    for lod in (0, 1):
        skin, per, zs = shell(B, lod)
        body, glass = split_glass(skin, lod, (B.belt + .09, B.belt + .3) if typ == 'van' else (B.belt + .08,) if lod == 0 else ())
        P = Part().merge(body); head, tail, rev, G = Part(), Part(), Part(), glass
        ntrim = TRIM if typ in ('suv', 'ute') else PAINT
        # Underbody.
        P.box((B.hw * 2 - .16, .03, c['L'] - .5), (0, B.yb + .04, (B.zf + B.zr) / 2), DARK)
        arch_trim(P, B, ntrim, w=.034 if ntrim == TRIM else .022, out=.012 if ntrim == TRIM else .004, seg=14 if lod == 0 else 6)
        hi = lod == 0
        # -- front --------------------------------------------------------------------------------
        van = typ in ('van',); tall = typ in ('suv', 'ute')
        gr = {'sedan': (.40, .52, .74), 'hatch': (.36, .56, .72), 'ute': (.56, .44, .84), 'suv': (.55, .46, .84), 'van': (.48, .52, .78)}[typ]
        lo = {'sedan': (.62, .12, .36), 'hatch': (.60, .12, .40), 'ute': (.55, .10, .30), 'suv': (.58, .10, .32), 'van': (.55, .10, .34)}[typ]
        patch(P, B, 'f', 0, gr[0], gr[1], gr[2], '#111214@plain', .003, 8 if hi else 3, 2 if hi else 1, 1); patch(P, B, 'f', 0, gr[0], gr[1], gr[2], '#111214@plain', .003, 8 if hi else 3, 2 if hi else 1, -1)
        for sd in (1, -1):
            patch(P, B, 'f', 0, lo[0], lo[1], lo[2], '#111214@plain', .009, 12 if hi else 4, 3 if hi else 2, sd)
            if hi:
                n = {'ute': 4, 'suv': 5, 'van': 3}.get(typ, 4)
                for k in range(n):
                    y = lerp(gr[1], gr[2], (k + .5) / n); patch(P, B, 'f', 0, gr[0] * .985, y - .016, y + .016, CHROME if typ in ('sedan', 'suv') else TRIM, .014, 8, 1, sd)
                patch(P, B, 'f', 0, gr[0], gr[2] - .004, gr[2] + .022, CHROME, .016, 8, 1, sd); patch(P, B, 'f', 0, gr[0], gr[1] - .022, gr[1] + .004, CHROME if typ != 'ute' else TRIM, .016, 8, 1, sd)
                for k in range(3): y = lerp(lo[1], lo[2], (k + .5) / 3); patch(P, B, 'f', 0, lo[0] * .98, y - .012, y + .012, TRIM, .017, 12, 1, sd)
                patch(P, B, 'f', .70, .86, .16, .32, '#111214@plain', .004, 4, 2, sd)
            # Headlamps: dark housing, projector bowls, clear lens.
            a, b = {'sedan': (.47, .93), 'hatch': (.46, .94), 'ute': (.62, .92), 'suv': (.60, .92), 'van': (.55, .95)}[typ]
            f0 = {'sedan': (.62, .70), 'hatch': (.60, .72), 'ute': (.50, .58), 'suv': (.52, .60), 'van': (.55, .66)}[typ]
            f1 = {'sedan': (.80, .865), 'hatch': (.83, .90), 'ute': (.83, .86), 'suv': (.83, .86), 'van': (.84, .92)}[typ]
            lo_, hi_ = (lambda t: lerp(f0[0], f0[1], t)), (lambda t: lerp(f1[0], f1[1], t))
            patch(P, B, 'f', a - .012, b + .008, lambda t: lo_(t) - .014, lambda t: hi_(t) + .014, '#1b1c1f@plain', .003, 8 if hi else 3, 2 if hi else 1, sd)
            patch(head, B, 'f', a, b, lo_, hi_, 'lens@glass', .024, 8 if hi else 3, 2 if hi else 1, sd)
            if hi:
                for u in (.30, .66):
                    p = B.wall('f', lerp(a, b, u), lerp(lo_(u), hi_(u), .58), .0035); n = B.wnormal('f', lerp(a, b, u), .75); n = Vector((n.x * sd, n.y, n.z)).normalized()
                    P.lathe([(0, .003), (.022, .0035), (.036, .008), (.044, .014)], (p.x * sd, p.y, p.z), CHROME, 14, 'z', caps=False, rot=Vector((0, 0, 1)).rotation_difference(n).to_matrix())
                patch(P, B, 'f', a + .02, b - .02, lambda t: lo_(t) + .012, lambda t: lo_(t) + .034, '#f4f7fa@plain', .012, 8, 1, sd)
        # -- rear ---------------------------------------------------------------------------------
        for sd in (1, -1):
            a, b, f0, f1 = {'sedan': (.42, .985, .70, .90), 'hatch': (.62, .985, .62, .93), 'ute': (.80, .985, .46, .94), 'suv': (.78, .985, .52, .96), 'van': (.84, .985, .50, .97)}[typ]
            patch(P, B, 'r', a - .012, b + .004, f0 - .014, f1 + .014, '#1b1c1f@plain', .003, 6 if hi else 2, 3 if hi else 1, sd)
            vert = typ in ('ute', 'suv', 'van', 'hatch')
            if vert:
                patch(tail, B, 'r', a, b, lerp(f0, f1, .36), f1, 'lens@glass', .009, 6 if hi else 2, 3 if hi else 1, sd); patch(rev, B, 'r', a, b, f0, lerp(f0, f1, .30), 'lens@glass', .009, 6 if hi else 2, 1, sd)
            else:
                patch(tail, B, 'r', lerp(a, b, .26), b, f0, f1, 'lens@glass', .009, 6 if hi else 2, 2 if hi else 1, sd); patch(rev, B, 'r', a, lerp(a, b, .23), f0, f1, 'lens@glass', .009, 3 if hi else 1, 1, sd)
            patch(P, B, 'r', 0, .70, .06, .26, TRIM, .012, 10 if hi else 3, 2, sd)
            if hi:
                patch(P, B, 'r', .74, .90, .30, .345, '#8a2420@glass', .009, 4, 1, sd)
                if typ == 'sedan': patch(P, B, 'r', 0, a - .03, .87, .905, CHROME, .008, 6, 1, sd)
        # -- plates, exhaust ------------------------------------------------------------------------
        fp = B.wall('f', 0, .42 if not tall else .36); rp = B.wall('r', 0, .52 if typ in ('sedan',) else .40)
        P.box((.372, .108, .012), (0, fp.y, fp.z + .016), PLATE + '!', bevel=.004 if hi else 0); P.box((.372, .108, .012), (0, rp.y, rp.z - .016), PLATE + '!', bevel=.004 if hi else 0)
        if hi:
            for sx in ((-.45,) if typ != 'sedan' else (-.5, .5)):
                P.lathe([(.034, 0), (.036, .13), (.030, .13), (.028, .02)], (sx, B.yb + .075, B.zr + .13), CHROME, 12, 'z', caps=False, rot=Matrix.Rotation(math.pi, 3, 'X'))
        # -- shut lines, handles, sills --------------------------------------------------------------
        if hi:
            zA = B.cab1 - .02; bp = {'sedan': -.02, 'hatch': -.22, 'suv': -.12, 'ute': B.cab0 + .02, 'van': .36}[typ]; ys = B.yb + .10
            for sd in (1, -1):
                top = lambda z: B.ysh(z) - .012
                seam(P, B, [(zA, top(zA)), (zA + .02, lerp(ys, B.belt, .5)), (zA - .03, ys + .03), (zA - .07, ys)], sd); seam(P, B, [(zA - .07, ys), (bp, ys)], sd, n=14); seam(P, B, [(bp, ys), (bp, top(bp))], sd, n=12)
                rd = None
                if typ in ('sedan', 'hatch', 'suv'):
                    az = B.axles[1] + B.ra + .05; rd = max(B.cab0 + .15, az - .28)
                    seam(P, B, [(bp, ys), (az + .02, ys), (az - .02, ys + .06), (az - .06, B.c['wheelR'] + B.ra * .75), (rd, B.c['wheelR'] + B.ra + .1), (rd, top(rd))], sd, n=10)
                if typ == 'van':
                    seam(P, B, [(bp, ys), (-1.0, ys), (-1.0, top(-1.0))], sd, n=14); seam(P, B, [(-.98, B.belt - .12), (-2.35, B.belt - .12)], sd, w=.02, n=14)
                hs = [bp + .16] + ([rd + .14] if rd is not None else []) + ([-.80] if typ == 'van' else [])
                for z in hs:
                    y = B.belt - .13; p = B.side(z, y)
                    P.box((.022, .034, .17), (sd * (p.x + .016), y, z), PAINT if typ in ('sedan', 'hatch') else TRIM, bevel=.010, seg=2)
                    q = B.side(z, y, .0012); patch_ = [[B.side(z + dz, y + dy, .0012) for dz in (-.07, 0, .07)] for dy in (-.028, .028)]
                    w = Part(); w.grid(patch_, '#141518@plain!', flip=True); P.merge(w, None if sd > 0 else Matrix.Scale(-1, 4, (1, 0, 0)))
                # Fuel flap.
                if sd < 0 and typ != 'van':
                    z, y = B.axles[1] - .02 if typ == 'ute' else B.axles[1] + .02, B.belt - .13
                    ring = [(z + .07 * math.cos(a), y + .07 * math.sin(a)) for a in [k / 16 * 2 * math.pi for k in range(17)]]
                    seam(P, B, ring, sd, w=.005, n=1)
            # Bonnet and boot lines on the deck.
            def deckline(pts):
                pp = []; nn = []
                for x, z in pts:
                    e = B.wall('s', clamp(z, B.zcr, B.zcf), 1) if B.zcr <= z <= B.zcf else B.wall('s', B.zcf, 1); y = B.ysh(z) + B.st['crown'] * (1 - (x / e.x) ** 2) + .010
                    pp.append(Vector((x, y, z))); nn.append(Vector((0, 1, 0)))
                strip(P, pp, nn, .008, '#0c0d0e@plain', lift=.003)
            xe = B.wall('s', B.cab1, 1).x - .055
            for sd in (1, -1): deckline([(sd * xe * (1 - .08 * k / 8), lerp(B.cab1 + .08, B.zcf - .02, k / 8)) for k in range(9)])
            # Wipers at the foot of the windscreen.
            for x0, x1 in ((.02, .62), (-.60, -.02)):
                def ws(x, up): z = B.cab1 - .03 - up * (B.cab1 - B.roof1); e = B.wall('s', B.cab1, 1); w = 1 - (x / (e.x)) ** 2; g = B.g(z); return Vector((x, B.ysh(B.cab1) + max(.045 * w + .02, g * (B.roof - B.belt)) + .022, z + B.st['bow'] * w + .012))
                P.tube([ws(lerp(x0, x1, k / 5), .02 + .05 * k / 5) for k in range(6)], .007, DARK, 5)
            mirrors(P, B); interior(P, B); lining(P, body, B)
            if typ == 'van':
                P.box((B.hw * 2 - .16, B.belt - B.yb, .03), (0, (B.belt + B.yb) / 2, .20), INNER); P.prism([(-B.hw + .13, B.belt - .02), (B.hw - .13, B.belt - .02), (B.hw - .27, B.roof - .10), (-B.hw + .27, B.roof - .10)], .19, .22, INNER)
                lean = math.atan2(B.roof0 - B.cab0, B.roof - B.belt); yc = (B.roof + B.belt) / 2 + .08; zc = lerp(B.cab0, B.roof0, (yc - B.belt) / (B.roof - B.belt)) - .045; R = Matrix.Rotation(lean, 3, 'X')
                for sd in (1, -1):
                    P.box((.56, .62, .05), (sd * .33, yc, zc), SEAL, bevel=.02, seg=2, rot=R); P.box((.50, .56, .012), (sd * .33, yc, zc - .026), '#10161a@glass', bevel=.005, rot=R)
                P.box((.012, B.roof - B.belt - .1, .02), (0, (B.roof + B.belt) / 2 - .03, zc - .012), '#0c0d0e@plain!', rot=R)
                P.box((.03, .20, .03), (.07, B.belt + .12, zc - .06), TRIM, bevel=.008)
        else:
            P.box((.17, .11, .07), (B.hw + .10, B.ysh(B.cab1 - .33) + .10, B.cab1 - .33), PAINT); P.box((.17, .11, .07), (-B.hw - .10, B.ysh(B.cab1 - .33) + .10, B.cab1 - .33), PAINT)
        # Side skirt.
        za, zb = B.axles[0] - B.ra - .05, B.axles[1] + B.ra + .05
        for sd in (1, -1):
            r = [[B.side(lerp(za, zb, k / 8), B.yb + y, o) for k in range(9)] for y, o in ((.0, -.02), (.0, .014), (.075, .012), (.095, -.004))]
            q = Part(); q.grid(r, TRIM + '!', flip=False); P.merge(q, None if sd > 0 else Matrix.Scale(-1, 4, (1, 0, 0)))
        # -- type extras -------------------------------------------------------------------------------
        if typ in ('suv',):
            for sd in (1, -1):
                x = B.hw - .045 - B.st['tumble'] - .06; z0, z1 = B.roof0 + .22, B.roof1 - .15
                P.tube([(sd * x, B.roof - .06, z1 + .06), (sd * x, B.roof + .035, z1), (sd * x, B.roof + .045, (z0 + z1) / 2), (sd * x, B.roof + .035, z0), (sd * x, B.roof - .06, z0 - .06)], .018, TRIM, 8 if hi else 4)
            R = c['wheelR'] * .92; z = B.wall('r', 0, .8).z - .10
            P.lathe([(R * .55, 0), (R * .9, .0), (R, .04), (R, .16), (R * .9, .2), (R * .5, .2)], (0, B.belt + .02, z + .10), '#232325@rubber', 24 if hi else 10, 'z', rot=Matrix.Rotation(math.pi, 3, 'X'))
            P.lathe([(R * .62, .19), (R * .6, .215), (0, .225)], (0, B.belt + .02, z + .10), PAINT, 20 if hi else 8, 'z', caps=False, rot=Matrix.Rotation(math.pi, 3, 'X'))
        if typ == 'ute':
            t0, t1 = B.tub(); x = B.hw - .11
            for sd in (1, -1): P.tube([(sd * x, B.belt, t1 - .14), (sd * (x - .03), B.belt + .36, t1 - .06), (sd * (x - .14), B.belt + .50, t1 - .04)], .032, TRIM, 10 if hi else 5)
            P.tube([(x - .13, B.belt + .50, t1 - .04), (0, B.belt + .52, t1 - .04), (-x + .13, B.belt + .50, t1 - .04)], .032, TRIM, 10 if hi else 5)
            if hi:  # bull bar
                f = B.wall('f', 0, .4).z + .05
                for sd in (1, -1): P.tube([(sd * .36, B.yb + .06, f - .02), (sd * .36, B.belt - .30, f + .03), (sd * .34, B.belt - .08, f - .03)], .027, TRIM, 10)
                for y, w, dz in ((B.belt - .09, .34, -.03), (B.belt - .36, .36, .03)): P.tube([(-w, y, f + dz), (0, y, f + dz + .015), (w, y, f + dz)], .024, TRIM, 10)
                P.box((.5, .10, .05), (0, B.yb + .10, f - .02), TRIM, bevel=.02)
        if typ == 'hatch':
            q = [[B.deck(i, B.wall('s', B.roof0 + .05, 1), B.roof0 + .05) + Vector((0, dy, dz)) for i in (5, 4, 3, 2, 1, 0)] for dy, dz in ((-.012, .02), (.012, -.02), (.010, -.17), (-.012, -.16), (-.02, -.02))]
            h = Part(); h.grid(q, PAINT, flip=True); P.merge(h.mirror_x())
        if typ in ('sedan', 'hatch', 'suv') and hi:
            zz = B.roof0 + (.18 if typ != 'suv' else .4); yy = B.roof - .035
            P.prism([(zz + .13, yy - .005), (zz + .05, yy + .045), (zz - .02, yy + .06), (zz - .04, yy - .005)], -.022, .022, PAINT, axis='x', bevel=.012, seg=2)
        lods.append((P, G, head, tail, rev))
        out['band'] = None
    # Livery band: follows the doors from nose to tail (police, ambulance, taxi, van).
    band = Part()
    for sd in (1, -1):
        zz = [lerp(B.zcf - .05, B.zcr + .05, k / 30) for k in range(31)]
        for (y0, y1, nm) in ((-.235, -.075, 'band@paintedmetal'), (-.30, -.245, 'band2@paintedmetal')):
            q = Part(); rows = [[B.wall('s', z, max(B.fy(z, B.belt + lerp(y0, y1, j / 3)), 0), .0024) for z in zz] for j in range(4)]
            keep = [all(B.belt + y0 > B.c['wheelR'] + math.sqrt(max(0, (B.ra + .03) ** 2 - (z - zc) ** 2)) if abs(z - zc) < B.ra + .03 else True for zc in B.axles for z in (zz[i], zz[i + 1])) for i in range(30)]
            q.grid(rows, lambda j, i: nm if keep[i] else None, flip=False); band.merge(q, None if sd > 0 else Matrix.Scale(-1, 4, (1, 0, 0)))
    e = B.wall('f', .72, .72)
    meta = dict(headZ=round(B.zf, 3), headY=round(e.y, 3), headX=round(e.x, 3), tailZ=round(B.zr, 3))
    return lods, band, meta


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
        win = [w for w in win]
        for a, b in win: zs |= {a, b}
        zs |= {doorF[0], doorF[1]}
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
        def slot(j, i):
            m = (zz[j] + zz[j + 1]) / 2
            if i == 5 and any(a - .001 < m < b + .001 for a, b in win): return 'glassS'
            if i in (4, 5, 6): return '#1a1b1e@plain'
            if i == 2: return PAINT
            return PAINT
        S = Part(); S.grid(rows, slot, flip=True); S = S.mirror_x()
        body, glass = split_glass(S, lod); P.merge(body); G.merge(glass)
        # Ends.
        for z, sg in ((zf, 1), (zr, -1)):
            ring = [Vector((x, y, z)) for x, y in sec(z)]; loop = ring + [Vector((-p.x, p.y, z)) for p in ring[::-1][1:]]
            P.add(loop, [tuple(range(len(loop))) if sg > 0 else tuple(reversed(range(len(loop))))], PAINT, smooth=False)
        w = W / 2 - .28
        for z, sg, y0, y1, wd in ((zf, 1, 1.05, 2.46, w), (zr, -1, 1.55, 2.40, w - .12)):
            P.box((wd * 2 + .06, y1 - y0 + .06, .02), (0, (y0 + y1) / 2, z + sg * .004), SEAL, bevel=.008)
            n = 8 if hi else 2; g = [[Vector((lerp(-wd, wd, k / n), y, z + sg * (.018 + .035 * (1 - (2 * k / n - 1) ** 2)))) for k in range(n + 1)] for y in (y0, (y0 + y1) / 2, y1)]
            G.grid(g, 'glass@glass', flip=sg < 0)
        P.box((W - .5, .34, .05), (0, 2.68, zf + .006), '#141517@plain', bevel=.01)            # destination board housing
        P.box((W - .16, .34, .10), (0, .50, zf + .01), TRIM, bevel=.03, seg=2); P.box((W - .16, .34, .10), (0, .50, zr - .01), TRIM, bevel=.03, seg=2)
        P.box((.372, .108, .012), (0, .52, zf + .068), PLATE); P.box((.372, .108, .012), (0, .52, zr - .068), PLATE)
        for sd in (1, -1):
            P.box((.44, .20, .03), (sd * (W / 2 - .36), .86, zf + .004), '#1b1c1f@plain', bevel=.01); head.box((.40, .16, .03), (sd * (W / 2 - .36), .86, zf + .014), 'lens@glass', bevel=.01 if hi else 0)
            P.box((.20, .62, .03), (sd * (W / 2 - .24), 1.12, zr - .004), '#1b1c1f@plain', bevel=.01); tail.box((.16, .36, .03), (sd * (W / 2 - .24), 1.22, zr - .014), 'lens@glass', bevel=.01 if hi else 0); rev.box((.16, .16, .03), (sd * (W / 2 - .24), .92, zr - .014), 'lens@glass', bevel=.01 if hi else 0)
            if hi:
                P.tube([(sd * (W / 2 - .1), 2.62, zf - .05), (sd * (W / 2 + .10), 2.66, zf + .22), (sd * (W / 2 + .12), 2.5, zf + .25)], .022, TRIM, 8); P.box((.10, .42, .20), (sd * (W / 2 + .12), 2.22, zf + .25), TRIM, bevel=.03, seg=2)
                for zc in axles:
                    for k in range(6): a = lerp(.1, math.pi - .1, k / 5)
        if hi:
            # Two-leaf doors on the kerb side (keep left: +X), glass panels in dark frames.
            for a, b in (doorF, doorR):
                x = W / 2 - .012
                for q in range(2):
                    z0, z1 = lerp(a, b, q / 2) + .02, lerp(a, b, (q + 1) / 2) - .02
                    P.box((.03, 1.98, z1 - z0), (x + .006, 1.40, (z0 + z1) / 2), '#1a1b1e@plain', bevel=.008); G.box((.012, 1.72, z1 - z0 - .10), (x + .022, 1.44, (z0 + z1) / 2), 'glass@glass')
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
                for x in (-.82, .82): P.box((.86, .10, .44), (x, 1.02, z), SEAT, bevel=.03); P.box((.86, .62, .09), (x, 1.34, z - .24), SEAT, bevel=.03)
            P.box((W - .2, .04, L - .6), (0, .82, (zf + zr) / 2), INNER); P.box((W - .16, .04, L - .5), (0, 2.62, (zf + zr) / 2), '#8f9296@plain')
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
    P = Part(); RUB, RIM, GAP = '#232325@rubber', 'rim@steel', '#101113@plain'; seg = (28, 14)[lod]
    tyre = [(.66, -.46), (.70, -.50), (.90, -.50), (.975, -.40), (1.0, -.22), (1.0, .22), (.975, .40), (.90, .50), (.70, .50), (.665, .44)] if lod == 0 else [(.68, -.5), (.92, -.5), (1.0, -.25), (1.0, .25), (.92, .5), (.68, .5)]
    P.lathe(tyre, slot=RUB, seg=seg, axis='x', caps=False)
    if lod == 0:
        for r in (-.12, .12): P.lathe([(1.0015, r - .02), (1.0015, r + .02)], slot='#0e0f10@plain', seg=seg, axis='x', caps=False)
        P.lathe([(.665, .44), (.70, .47), (.70, .505), (.665, .515), (.635, .46), (.62, .20), (.60, -.30)], slot=RIM, seg=seg, axis='x', caps=False)
    else: P.lathe([(.68, .5), (.64, .44), (.62, .1)], slot=RIM, seg=seg, axis='x', caps=False)
    P.lathe([(.64, .05), (0, .05)], slot=GAP, seg=seg, axis='x', caps=False)     # brake / shadow disc
    if lod == 0: P.lathe([(.50, .07), (.50, .10), (.22, .10)], slot='#7d8185@steel', seg=20, axis='x', caps=False)
    n = {'alloy': 5, 'sport': 5, 'steel': 8}[style]
    for k in range(n):
        R = Matrix.Rotation(2 * math.pi * k / n, 4, 'X')
        if style == 'steel':
            if lod == 0: P.lathe([(.055, 0), (.055, .02)], (.34, .43, 0), GAP, 8, 'x', m=R)
            continue
        for sd in ((-1, 1) if style == 'sport' else (0,)):
            w0, w1 = (.075, .05) if style == 'sport' else (.12, .17); o0, o1 = sd * .07, sd * .15
            q = [[Vector((x, y, o + w * e)) for e, x in zip((-1, -.62, .62, 1), (d, d + .05, d + .05, d))] for y, o, w, d in ((.16, o0, w0, .36), (.40, lerp(o0, o1, .5), lerp(w0, w1, .5), .37), (.645, o1, w1, .42))]
            S = Part(); S.grid(q, RIM, flip=False); P.merge(S, R)
            if lod == 0:
                for e in (0, 3): S2 = Part(); S2.grid([[r[e] for r in q], [r[e] - Vector((.14, 0, 0)) for r in q]], RIM, flip=e == 0); P.merge(S2, R)
    if style == 'steel': P.lathe([(.60, .22), (.50, .36), (.30, .33), (.16, .40), (0, .40)], slot=RIM, seg=seg, axis='x', caps=False)
    P.lathe([(.19, .30), (.18, .42), (.12, .455), (0, .46)] if lod == 0 else [(.19, .30), (.16, .44), (0, .45)], slot=RIM if style != 'steel' else GAP, seg=14 if lod == 0 else 6, axis='x', caps=False)
    if lod == 0:
        for k in range(5): a = 2 * math.pi * (k + .5) / 5; P.cyl(.024, .024, .02, (.44, .115 * math.cos(a), .115 * math.sin(a)), '#3a3c3f@steel', 6, 'x')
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
    pk = Pack('cars', soft=True)
    for typ in ['hatch', 'sedan', 'ute', 'suv', 'van', 'bus']:
        if only and typ not in only: continue
        lods, band, meta = build(typ) if typ != 'bus' else bus()
        for name, k in (('body', 0), ('glass', 1), ('head', 2), ('tail', 3), ('rev', 4)):
            pk.add(f'{typ}.{name}', [bake(l[k], angle=32 if k == 0 else 50, ao=.95 if k == 0 else None, ao_dist=.55, rays=36 if i == 0 else 20, ground=0.0) for i, l in enumerate(lods)], meta if k == 0 else None)
        pk.add(f'{typ}.band', [bake(band, angle=60)])
    for name, p in extras().items(): pk.add(name, [bake(p, angle=40)])
    for st in ('alloy', 'sport', 'steel'): pk.add(f'wheel.{st}', [bake(wheel(st, l), angle=34, ao=.9, ao_dist=.35, rays=28) for l in (0, 1)])
    pk.save()
