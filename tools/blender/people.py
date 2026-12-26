"""People: heads with faces, hair and hats, clothing and hands, in the game's rest pose.

  blender -b --factory-startup --python tools/blender/people.py
Parts are combined per outfit at load time (src/player/characterModel.js). The rest pose and joints are the
ones in src/player/character.js: feet at 0, hips .92, shoulders (+-.235, 1.49), elbows 1.20, hip joints
(+-.095, .84), knees .42, head pivot 1.59. The bone channel holds the chain a vertex belongs to:
0 trunk, 1 head, 2/3 left/right arm, 4/5 left/right leg; joints blend by height in the loader.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

SKIN, CLOTH = 'skin@skin', 'fabric'
RES = {0: 1.0, 1: 0.5, 2: 0.28}
G = lambda x, s: math.exp(-(x / s) ** 2)


def loft(P, rings, seg, slot, bone, caps=(True, True), bump=None):
    """rings bottom to top: (y, cx, cz, rx, rz[, n]); superellipse sections. slot: str or fn(j, i)."""
    vs, fs, ss = [], [], []
    for j, r in enumerate(rings):
        y, cx, cz, rx, rz = r[:5]; n = r[5] if len(r) > 5 else 2.0
        for i in range(seg):
            a = 2 * math.pi * i / seg; s, c = math.sin(a), math.cos(a)
            k = 1 + (bump(y, a) if bump else 0)
            vs.append((cx + math.copysign(abs(s) ** (2 / n), s) * rx * k, y, cz + math.copysign(abs(c) ** (2 / n), c) * rz * k))
    m = len(rings)
    for j in range(m - 1):
        for i in range(seg):
            i2 = (i + 1) % seg; fs.append((j * seg + i, j * seg + i2, (j + 1) * seg + i2, (j + 1) * seg + i)); ss.append(slot(j, i) if callable(slot) else slot)
    s0 = slot if isinstance(slot, str) else slot(0, 0)
    if caps[0]: fs.append(tuple(reversed(range(seg)))); ss.append(s0)
    if caps[1]: fs.append(tuple((m - 1) * seg + i for i in range(seg))); ss.append(s0)
    P.add(vs, fs, ss, True, None, bone)
    return P


def fine(keys, n):
    """Resample ring keys smoothly to n rings, always keeping the first and last."""
    ys = [k[0] for k in keys]; order = 1 if ys[-1] > ys[0] else -1
    cs = [curve([(k[0] * order, k[c] if c < len(k) else 2.0) for k in keys]) for c in range(1, 6)]
    return [(y,) + tuple(c(y * order) for c in cs) for y in (lerp(ys[0], ys[-1], i / (n - 1)) for i in range(n))]


# ---- head ------------------------------------------------------------------------------------------
HW = {'m': 1.0, 'f': 0.945}


class Head:
    def __init__(s, sex, own=None):
        s.sex = sex; s.own = own; k = HW[sex]; jaw = 1.0 if sex == 'm' else 0.88
        rows = [(1.600, .024 * jaw, .070, .040), (1.606, .036 * jaw, .080, .052), (1.620, .049 * jaw, .087, .062), (1.640, .0595 * jaw, .0885, .074), (1.662, .0665 * (jaw + 1) / 2, .0890, .086), (1.690, .0725, .0895, .096),
                (1.720, .0765, .0890, .102), (1.748, .0785, .0920, .105), (1.780, .0790, .0915, .105), (1.812, .0745, .0840, .0985), (1.838, .0620, .0680, .0815), (1.852, .0450, .0490, .0600), (1.860, .0240, .026, .032), (1.863, .0, .0, .0)]
        if own == 'p': # Prabh: a square jaw that runs straight down from the ears, a broad chin
            wide = {1.600: .034, 1.606: .0495, 1.620: .0635, 1.640: .0705, 1.662: .0740, 1.690: .0762, 1.720: .0780}; rows = [(r[0], wide.get(r[0], r[1]), r[2] + (.0035 if r[0] < 1.65 else 0), r[3]) for r in rows]
        if own == 'q': # Haider: a soft, rounded jaw, full cheeks
            wide = {1.600: .0285, 1.606: .0425, 1.620: .0565, 1.640: .0665, 1.662: .0722, 1.690: .0760, 1.720: .0782}; rows = [(r[0], wide.get(r[0], r[1]), r[2], r[3]) for r in rows]
        s.W = curve([(r[0], r[1] * k) for r in rows]); s.F = curve([(r[0], r[2] * k) for r in rows]); s.B = curve([(r[0], r[3] * k) for r in rows]); s.k = k

    def p(s, a, y, off=0.0):
        """Surface point at angle a (0 = face, + = left) and height y."""
        W, F, B = s.W(y), s.F(y), s.B(y); sn, cs = math.sin(a), math.cos(a)
        front = cs > 0; n = 2.25 if front else 2.05
        x = math.copysign(abs(sn) ** (2 / n), sn) * W; z = math.copysign(abs(cs) ** (2 / n), cs) * (F if front else B)
        if front:
            d = 0.0; ax = abs(x); f = s.sex == 'f'
            # Nose: bridge to tip, cut off sharply underneath.
            t = clamp((1.750 - y) / .062); nose = (.006 + (.022 if f else .026) * t ** 1.5) * (1 if y > 1.690 else max(0, 1 - (1.690 - y) / .009)) * smooth(1.768, 1.748, y)
            d += nose * G(ax, lerp(.0085, .0135 if not f else .012, t)); d += .007 * G(ax - .0125, .006) * G(y - 1.6925, .007)
            d -= .0105 * G(ax - .0315, .0155) * G(y - 1.7335, .0125)                                     # eye sockets
            d += (.0045 if not f else .002) * G(y - 1.7535, .008) * G(ax - .028, .030)                     # brow
            d += (.0035 if not f else .005) * G(ax - .047, .016) * G(y - 1.703, .016)                       # cheekbones
            d += (.0050 if not f else .0065) * G(ax, .021) * (G(y - 1.6665, .0055) + 1.1 * G(y - 1.6530, .0062)); d -= .0045 * G(ax, .024) * G(y - 1.6600, .0024)   # lips
            if s.own == 'p': d += .0035 * G(y - 1.7545, .007) * G(ax - .026, .034) + .0045 * G(ax, .030) * G(y - 1.6170, .011) + .0022 * G(ax - .050, .014) * G(y - 1.700, .014) - .0024 * G(ax - .046, .012) * G(y - 1.668, .016)   # heavier brow, chin and cheekbones, hollow cheeks
            if s.own == 'q': d += .0030 * G(ax - .043, .020) * G(y - 1.676, .020) + .0014 * G(ax, .024) * (G(y - 1.6665, .0055) + G(y - 1.6530, .0062)) - .0018 * G(ax, .018) * G(y - 1.6180, .012)   # full cheeks and lips, a rounder chin
            d -= .0030 * G(ax, .02) * G(y - 1.6415, .006); d += .0055 * G(ax, .018) * G(y - 1.6180, .012)    # chin
            z += d * smooth(0, .25, cs)
        v = Vector((x, y, z))
        if off:
            c = Vector((0, 1.73 if y > 1.73 else y, 0)); v += (v - c).normalized() * off
        return v

    def surf_z(s, x, y):
        a = math.asin(clamp(x / max(s.W(y), .001), -1, 1)); lo, hi = 0, math.pi / 2
        for _ in range(24):
            m = (lo + hi) / 2
            if s.p(m, y).x < x: lo = m
            else: hi = m
        return s.p(lo, y).z

    def mesh(s, P, lod):
        nf, nb = ((30, 14), (12, 8), (6, 4))[lod]
        A = [1.75 * math.copysign(abs(q) ** 1.35, q) for q in (lerp(-1, 1, i / nf) for i in range(nf + 1))]; A += [lerp(1.75, 2 * math.pi - 1.75, i / nb) for i in range(1, nb)]
        if lod == 0: Y = [1.6, 1.606, 1.613, 1.62, 1.628, 1.636, 1.642, 1.647, 1.6505, 1.6535, 1.657, 1.6598, 1.6625, 1.6665, 1.671, 1.676, 1.682, 1.6865, 1.6905, 1.695, 1.701, 1.708, 1.715, 1.7215, 1.7275, 1.7335, 1.7395, 1.7455, 1.7515, 1.758, 1.766, 1.776, 1.789, 1.803, 1.818, 1.832, 1.844, 1.853, 1.859, 1.863]
        elif lod == 1: Y = [1.6, 1.61, 1.625, 1.642, 1.654, 1.660, 1.668, 1.682, 1.692, 1.705, 1.72, 1.7335, 1.7515, 1.775, 1.805, 1.835, 1.853, 1.863]
        else: Y = [1.6, 1.62, 1.66, 1.692, 1.73, 1.775, 1.825, 1.863]
        n = len(A)
        rows = [[s.p(a, y) for a in A] for y in Y]
        def slot(j, i):
            y = (Y[j] + Y[j + 1]) / 2; a = A[i] if i < n else 0; am = (A[i] + (A[i + 1] if i + 1 < n else A[0] + 2 * math.pi)) / 2; x = s.p(am, y).x
            if math.cos(am) > .3 and lod < 2:
                half = .0235 if s.sex == 'm' else .0225
                if lod == 1 and abs(x) < half * math.sqrt(max(0, 1 - ((y - 1.6595) / .0125) ** 2)): return 'lip@skin'
            return SKIN
        V = [q for r in rows for q in r]; F, S = [], []
        for j in range(len(Y) - 1):
            for i in range(n): F.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)); S.append(slot(j, i))
        F.append(tuple(reversed(range(n)))); S.append(SKIN)
        q = Part(); q.add(V, F, S, True, None, 1); q._clean(); P.merge(q)
        # Neck.
        nr = (.0625, .060) if HERO else (.056, .052) if s.sex == 'm' else (.047, .045); sg = (18, 10, 6)[lod]
        loft(P, fine([(1.500, 0, -.012, nr[0] * 1.22, nr[1] * 1.15), (1.535, 0, -.010, nr[0] * 1.04, nr[1] * 1.02), (1.580, 0, -.008, nr[0], nr[1]), (1.640, 0, -.012 if not HERO else -.016, nr[0] * (1.04 if not HERO else .90), nr[1] * (1.12 if not HERO else .98))], (6, 4, 2)[lod]), sg, SKIN, 1, (False, False))
        # Ears.
        for sd in (1, -1):
            ex = s.W(1.715) - .001; M = Matrix.Translation((sd * ex, 1.716, -.004)) @ Matrix.Rotation(sd * .42, 4, 'Y')
            if lod == 0:
                P.sphere(1, (sd * .005, 0, -.013), SKIN, 10, 7, (.0085, .028, .016), m=M, bone=1)
                P.tube([(sd * (.0115 - .004 * math.cos(q * math.pi) ** 2), .0275 * math.cos(q * math.pi * 1.12) + .001, -.010 - .0165 * math.sin(q * math.pi * 1.05)) for q in (k / 10 for k in range(11))], [.0030, .0038, .0040, .0040, .0040, .0040, .0038, .0036, .0036, .0040, .0036], SKIN, 5, m=M, bone=1)
            else: P.sphere(1, (sd * .006, 0, -.014), SKIN, 6, 4 if lod == 1 else 3, (.010, .030, .018), m=M, bone=1)

    def face(s, P, lod):
        if lod == 0:
            hw = .0240 * s.k; full = 1.0 if s.sex == 'm' else 1.2
            for up in (True, False):
                rows = []
                for j in range(5):
                    v = j / 4; row = []
                    for i in range(17):
                        u = lerp(-1, 1, i / 16); mid = 1.6598 + (.0024 if s.own else .0012) * abs(u) ** 2.2 - .0006 * G(u, .25); e = (1 - abs(u) ** 2.4)
                        edge = mid + (.0072 * full * e * (1 + .10 * G(abs(u) - .24, .16) - .18 * G(u, .12)) if up else -.0085 * full * e)
                        y = lerp(mid, edge, v); row.append(Vector((u * hw, y, s.surf_z(u * hw, y) + .0009 * math.sin(math.pi * clamp(v * .9 + .1)) * e + .0002)))
                    rows.append(row)
                P.grid(rows, 'lip@skin', flip=not up, bone=1)
            P.tube([(u * hw * 1.02, 1.6598 + (.0024 if s.own else .0012) * abs(u) ** 2.2 - .0006 * G(u, .25), s.surf_z(u * hw * 1.02, 1.6598) + .0002) for u in (lerp(-1, 1, i / 12) for i in range(13))], .0007, 'lipline@skin', 4, bone=1)
        for sd in (1, -1):
            x, y = .0315 * s.k, 1.7335; z = s.surf_z(x, y) - .0045; r = .0128
            if lod == 2:
                P.box((.022, .010, .004), (sd * x, y, z + .006), 'iris@plain', bone=1); continue
            yaw = Matrix.Rotation(sd * .16, 3, 'Y')
            P.sphere(r, (sd * x, y, z), 'eyewhite@glass', (14, 8)[lod], (10, 6)[lod], rot=yaw, bone=1)
            f = yaw @ Vector((-sd * .10, -.02, 1)).normalized(); R = Vector((0, 0, 1)).rotation_difference(f).to_matrix()
            P.lathe([(.0066, .0112), (.0058, .0122), (.0036, .0128)], (sd * x, y, z), 'iris@glass', (12, 8)[lod], 'z', False, rot=R, bone=1); P.lathe([(.0036, .0128), (0, .0133)], (sd * x, y, z), '#0b0a0a@glass', (12, 8)[lod], 'z', False, rot=R, bone=1)
            # Lids: shells around the eyeball, upper one lower at the outer corner.
            for lo_, hi_, tilt in ((.30, 1.75, -.06), (-1.6, -.52, .02)):
                rows = []
                for j in range((5, 3)[lod]):
                    e = lerp(lo_, hi_, j / ((5, 3)[lod] - 1)); rows.append([Vector((sd * x, y, z)) + yaw @ Vector((sd * (r + .0022) * math.sin(b) * 1.22, (r + .0014) * math.sin(e + tilt * math.sin(b)) * (1 - .25 * abs(math.sin(b)) ** 3), (r + .0016) * math.cos(b) * math.cos(e * .92))) for b in (lerp(-1.45, 1.45, k / (10, 6)[lod]) for k in range((10, 6)[lod] + 1))])
                P.grid(rows, SKIN, flip=sd < 0, bone=1)
            if s.sex == 'f': P.tube([Vector((sd * x, y, z)) + yaw @ Vector((sd * (r + .0035) * math.sin(b) * 1.2, (r + .002) * math.sin(.30 - .06 * math.sin(b)) * (1 - .25 * abs(math.sin(b)) ** 3) + .0004, (r + .0038) * math.cos(b) * .96)) for b in (lerp(-1.2, 1.45, k / 8) for k in range(9))], .0011, '#17110f@plain', 4, bone=1)
            # Eyebrow.
            m = (9, 5)[lod]; th = .0063 if s.own == 'q' else .0052 if s.own else .0042 if s.sex == 'm' else .0028; rows = [[], [], []]
            for k in range(m):
                u = k / (m - 1); bx = lerp(.0125 if s.own == 'q' else .0135, .0530 if s.own == 'q' else .0505, u) * s.k; by = 1.7552 + .0042 * math.sin(u * math.pi * .74) - .0022 * u if s.own == 'q' else 1.7560 + .0036 * math.sin(u * math.pi * .7) - .0014 * u if s.own else 1.7525 + .0065 * math.sin(u * math.pi * .82) - .0035 * u; w = th * (1 - .75 * u ** 2.2) * (.75 + .25 * smooth(0, .15, u)); zz = s.surf_z(bx, by)
                rows[0].append(Vector((sd * bx, by - w, zz + .0004))); rows[1].append(Vector((sd * bx, by, zz + .0032))); rows[2].append(Vector((sd * bx, by + w, zz + .0002)))
            P.grid(rows, 'brow@plain', flip=sd < 0, bone=1)


def hairline(a, style):
    """Lowest hair height at angle a."""
    d = abs(((a + math.pi) % (2 * math.pi)) - math.pi)
    k = [(0, 1.806), (.45, 1.803), (.80, 1.788), (1.12, 1.757), (1.32, 1.722), (1.50, 1.712), (1.66, 1.742), (1.92, 1.728), (2.2, 1.682), (2.7, 1.655), (math.pi, 1.650)]
    if style == 'swept': k[:3] = [(0, 1.809), (.45, 1.808), (.80, 1.797)]
    if style in ('long', 'bun'): k = [(0, 1.803), (.45, 1.802), (.80, 1.790), (1.12, 1.765), (1.32, 1.738), (1.50, 1.726), (1.66, 1.742), (1.92, 1.716), (2.2, 1.672), (2.7, 1.650), (math.pi, 1.645)]
    if style == 'cap': k = [(0, 1.79), (.9, 1.778), (1.25, 1.745), (1.45, 1.715), (1.55, 1.712), (1.66, 1.742), (1.92, 1.728), (2.2, 1.682), (2.7, 1.655), (math.pi, 1.650)]
    return curve(k)(d)


def hair(H, style, lod):
    P = Part(); na, ns = ((56, 12), (22, 6), (10, 4))[lod] if style != 'swept' else ((110, 16), (40, 8), (12, 4))[lod]
    rnd = lambda a, y: math.sin(a * 23 + y * 60) * .5 + math.sin(a * 41 - y * 85 + 1.3) * .3 + math.sin(a * 11 + y * 33 + 4) * .4
    top = 1.8625; base = {'swept': .0085, 'short': .013, 'long': .013, 'bun': .0085, 'cap': .006}[style]
    rows = []
    for j in range(ns + 1):
        s = j / ns; row = []
        for i in range(na):
            a = 2 * math.pi * i / na; y0 = hairline(a, style); y = lerp(y0, top, 1 - (1 - s) ** 1.55); d = abs(((a + math.pi) % (2 * math.pi)) - math.pi)
            th = base * (.18 + .82 * smooth(0, .22, s))
            if style == 'short': th += .016 * smooth(1.785, 1.85, y) * (1 - .35 * smooth(1.2, 3, d)) + .010 * G(d, .7) * G(y - 1.835, .022)   # volume on top, swept fringe
            if style == 'swept': x = H.p(a, y).x; th += (.0165 * smooth(1.785, 1.835, y) + .0060 * G(d, .75) * G(y - 1.830, .020)) * (1 - .30 * smooth(1.6, 3, d)) + (.0021 * math.sin(x * 330 + 1.7 * math.sin(x * 90) + y * 14) * smooth(1.772, 1.80, y) if lod < 2 else 0)   # combed back in strands
            if style == 'long': th += .010 * smooth(1.76, 1.84, y) - .007 * G(math.sin(a) * H.W(y) - .012, .004) * smooth(1.80, 1.84, y)          # parting
            if style == 'cap': th *= 1 - smooth(1.79, 1.82, y) * .8
            if lod == 0 and s > 0: th += rnd(a, y) * (.0016 if style in ('short', 'long') else .0009) * smooth(0, .3, s)
            row.append(H.p(a, y, th if s > 0 else .0012))
        rows.append(row + row[:1])
    P.grid(rows, 'hair@fabric', bone=1)
    if style == 'long':
        m = (34, 14, 8)[lod]; q = (9, 5, 3)[lod]; out, inn = [], []
        for j in range(q + 1):
            t = j / q; y = lerp(1.455, 1.765, t); ro, ri = [], []
            for i in range(m + 1):
                a = lerp(1.22, 2 * math.pi - 1.22, i / m); c = H.p(a, clamp(max(y, 1.69), 1.69, 1.80)); full = lerp(.022, .006, smooth(.72, 1.0, t)) + .010 * math.sin(clamp(t * 1.1) * math.pi) + (.0022 * rnd(a, y * .25) if lod == 0 else 0)
                tuck = 1 - .10 * smooth(.35, 0, t); yy = y + .018 * G(((a + math.pi) % (2 * math.pi)) - math.pi, .8) * (1 - t) + .035 * smooth(2.2, 1.22, min(a, 2 * math.pi - a)) * (1 - t)
                r = Vector((c.x, 0, c.z)); u = r.normalized(); ro.append(Vector((0, yy, -.004)) + (r + u * full) * tuck); ri.append(Vector((0, yy, -.004)) + (r + u * .003) * tuck)
            out.append(ro); inn.append(ri)
        P.grid(out, 'hair@fabric', bone=1); P.grid(inn, 'hair@fabric', flip=True, bone=1); P.grid([inn[0], out[0]], 'hair@fabric', bone=1)
        for e in (0, -1): P.grid([[r[e] for r in inn], [r[e] for r in out]], 'hair@fabric', flip=e == 0, bone=1)
    if style == 'bun':
        P.sphere(.043, (0, 1.822, -.122), 'hair@fabric', (18, 10, 6)[lod], (12, 7, 4)[lod], (1.05, .95, .9), bone=1)
        if lod == 0: P.tube([(.030 * math.sin(q), 1.808 + .030 * math.cos(q), -.098) for q in (k / 12 * 2 * math.pi for k in range(12))], .006, 'hair@fabric', 6, closed=True, bone=1)
    return P


def patka(H, lod):
    """Sikh patka: cloth tied close round the head, covering the hair and the tops of the ears, topknot above the forehead."""
    P = Part(); na, ns = ((60, 16), (26, 8), (12, 4))[lod]; c = 'patka@fabric'; rows = []; edge = curve([(0, 1.797), (.5, 1.792), (.95, 1.772), (1.30, 1.742), (1.62, 1.722), (2.0, 1.698), (2.6, 1.668), (math.pi, 1.660)])
    for j in range(ns + 1):
        t = j / ns; row = []
        for i in range(na):
            a = 2 * math.pi * i / na; d = abs(((a + math.pi) % (2 * math.pi)) - math.pi); y0 = edge(d); y = lerp(y0, 1.8625, 1 - (1 - t) ** 1.5); th = .0105 + .0085 * G(d - 1.60, .26) * G(y - 1.722, .020) + .012 * smooth(1.80, 1.86, y)
            if lod == 0: th += .0016 * math.sin(a * 2 + y * 95 + 1.2 * math.cos(a)) * smooth(0, .12, t) + .0010 * math.sin(a * 9 - y * 60)
            row.append(H.p(a, y, th if j else .004))
        rows.append(row + row[:1])
    P.grid(rows, c, bone=1); m = (30, 14, 8)[lod]
    P.lathe([(.056, 1.866), (.0475, 1.876), (.0445, 1.890), (.0405, 1.906), (.030, 1.920), (.015, 1.928), (0, 1.929)], (0, 0, .020), c, m, caps=False, bone=1, m=Matrix.Diagonal((1, 1, 1.06, 1)))   # topknot
    if lod < 2:
        P.tube([(.0485 * math.sin(a), 1.879 + .003 * math.sin(a * 2), .021 + .0515 * math.cos(a)) for a in (2 * math.pi * i / 20 for i in range(20))], (.0055, .0045), 'patkaTie@fabric', 6, closed=True, bone=1)
        band = [H.p(a, edge(abs(((a + math.pi) % (2 * math.pi)) - math.pi)) + .006, .0112 + .0078 * G(abs(((a + math.pi) % (2 * math.pi)) - math.pi) - 1.60, .26)) for a in (2 * math.pi * i / 40 for i in range(40))]; P.tube(band, (.0036, .0070), 'patkaTie@fabric', 6, closed=True, bone=1, up=(0, 1, 0))
        P.sphere(.016, (0, 1.684, -.124), 'patkaTie@fabric', 12, 8, (1.25, .85, .7), bone=1)
        for sd in (1, -1): P.tube([(sd * .006, 1.682, -.128), (sd * .016, 1.655, -.138), (sd * .020, 1.622, -.130)], [(.010, .003), (.012, .003), (.009, .002)], 'patkaTie@fabric', 6, bone=1)
    return P


def beard(H, P, lod):
    """Full, neatly trimmed beard with a moustache."""
    n, m = ((44, 9), (20, 5), (10, 3))[lod]; top = curve([(0, 1.6445), (.16, 1.6455), (.34, 1.6640), (.55, 1.6790), (.85, 1.6900), (1.12, 1.7060), (1.32, 1.7300), (1.46, 1.7450)]); rows = []
    for j in range(m + 1):
        t = j / m; row = []
        for i in range(n + 1):
            a = lerp(-1.46, 1.46, i / n); d = abs(a); y = lerp(1.601, top(d), t); th = .0085 * math.sin(math.pi * clamp(t * .80 + .12)) * (1 - .55 * smooth(.9, 1.45, d)) + .0035 * G(d, .35) * (1 - t)
            if lod == 0: th += .0009 * math.sin(a * 55 + y * 300) * math.sin(math.pi * t)
            row.append(H.p(a, y, th if 0 < j < m else .0006))
        rows.append(row)
    P.grid(rows, 'hair@fabric', bone=1)
    if lod < 2:
        for sd in (1, -1): P.tube([Vector((sd * x, y, H.surf_z(x, y) + .0022)) for x, y in ((.001, 1.6745), (.010, 1.6750), (.019, 1.6700), (.0265, 1.6610), (.0310, 1.6500))], [(.0050, .0036), (.0056, .0042), (.0054, .0040), (.0048, .0036), (.0040, .0030)], 'hair@fabric', (8, 5)[lod], bone=1)


def crew_hair(H, style, lod):
    """fade = tight curls on top, sides clipped down to the skin; curls = a thick mop of curls hanging into the forehead."""
    P = Part(); na, ns = ((64, 20), (28, 20), (12, 20))[lod]; fade = style == 'fade'; top = 1.8625; wrap = lambda a: abs(((a + math.pi) % (2 * math.pi)) - math.pi)
    low = curve([(0, 1.803), (.45, 1.801), (.80, 1.790), (1.05, 1.768), (1.25, 1.735), (1.42, 1.700), (1.52, 1.704), (1.66, 1.742), (1.92, 1.728), (2.2, 1.676), (2.7, 1.648), (math.pi, 1.644)]) if fade else curve([(0, 1.786), (.45, 1.788), (.80, 1.780), (1.12, 1.752), (1.32, 1.722), (1.50, 1.712), (1.66, 1.738), (1.92, 1.722), (2.2, 1.676), (2.7, 1.645), (math.pi, 1.640)])
    noise = lambda a, y: math.sin(a * 31 + y * 210) * .5 + math.sin(a * 47 - y * 160 + 1.3) * .5
    def thick(a, y, s):
        d = wrap(a); up = smooth(1.772, 1.812, y)
        if fade: th = lerp(.0016, .0165, up) + .0055 * G(d, .8) * G(y - 1.835, .02); return th + (noise(a, y) * .0020 * up if lod == 0 else 0)
        th = lerp(.0085, .0225, up) * (.35 + .65 * smooth(0, .16, s)) + .009 * G(d, .75) * G(y - 1.822, .026); return th + (noise(a, y) * .0022 if lod == 0 else 0)
    Y, V = [], []
    for j in range(ns + 1):
        s = j / ns
        for i in range(na):
            a = 2 * math.pi * i / na; y0 = low(wrap(a))
            if fade: # the clipped bands run level round the head
                b1, bm, b2 = max(y0 + .001, 1.748), max(y0 + .0015, 1.770), max(y0 + .002, 1.791); u = j / ns; y = lerp(y0, b1, u / .2) if u <= .2 else lerp(b1, bm, (u - .2) / .15) if u <= .35 else lerp(bm, b2, (u - .35) / .15) if u <= .5 else lerp(b2, top, 1 - (1 - (u - .5) / .5) ** 1.5)
            else: y = lerp(y0, top, 1 - (1 - s) ** 1.5)
            V.append(H.p(a, y, thick(a, y, s) if s > 0 else .0009)); Y.append(y)
    F, S = [], []
    for j in range(ns):
        for i in range(na):
            i2 = (i + 1) % na; F.append((j * na + i, j * na + i2, (j + 1) * na + i2, (j + 1) * na + i)); d = wrap(2 * math.pi * (i + .5) / na); y = (Y[j * na + i] + Y[(j + 1) * na + i2]) / 2
            u = (j + .5) / ns; S.append('hair@fabric' if not fade or u > .5 or d < .84 else 'fadeB@fabric' if u > .35 else 'fadeM@fabric' if u > .2 else 'fadeA@skin')
    P.add(V, F, S, True, None, 1)
    if lod == 2: return P
    rnd = lambda k, q: (lambda v: v - math.floor(v))(math.sin(k * 12.9898 + q * 78.233) * 43758.5453)
    if fade: # tight curls: little balls sitting in the surface, spread evenly (golden angle)
        n = (230, 70)[lod]
        for k in range(n):
            a = k * 2.399963; y = lerp(top + .001, 1.797, ((k + .5) / n) ** .8); d = wrap(a); q = rnd(k, 0)
            if y < low(d) + .006 or (y < 1.800 and d > .82): continue
            r = lerp(.0060, .0086, q) * (1 if lod == 0 else 1.75); P.sphere(r, H.p(a + (q - .5) * .10, y, thick(a, y, 1) - r * .30), 'hair@fabric', (8, 6)[lod], (6, 5)[lod], (1.0, .82, 1.0), bone=1)
        return P
    # loose curls: short bent locks lying over each other, falling away from the crown; the ones in front hang into the forehead
    def lock(a, y, da, dy, lift, r, bend, sg, m=5):
        pts = [H.p(a + da * t + bend * math.sin(t * math.pi * 1.35), y - dy * t + .004 * math.sin(t * math.pi), thick(a, max(y - dy * t, 1.735), 1) - .003 + lift * math.sin(math.pi * min(1, t * .85 + .10))) for t in (i / (m - 1) for i in range(m))]
        P.tube(pts, [(r * w, r * w * .72) for w in ((.70, 1.0, 1.0, .82, .30) if m == 5 else (.8, 1.0, .4))], 'hair@fabric', sg, bone=1)
    n = (185, 54)[lod]
    for k in range(n):
        a = k * 2.399963 + .4 * (rnd(k, 3) - .5); y = lerp(top + .001, 1.752, ((k + .5) / n) ** .85); d = wrap(a)
        if y < low(d) + .014: continue
        big = 1 if lod == 0 else 1.7; side = 1 if rnd(k, 1) > .5 else -1; lock(a, y, side * lerp(.05, .24, rnd(k, 2)), lerp(.008, .030, rnd(k, 4)), lerp(.003, .010, rnd(k, 5)), lerp(.0058, .0090, rnd(k, 6)) * big, side * lerp(-.02, .10, rnd(k, 7)), (6, 4)[lod], (5, 3)[lod])
    for k in range((17, 9)[lod]):
        u = lerp(-.88, .88, k / ((17, 9)[lod] - 1)); side = 1 if rnd(k, 11) > .45 else -1; lock(u, 1.812 - .006 * abs(u), side * lerp(.10, .34, rnd(k, 12)), lerp(.014, .042, rnd(k, 13)) * (1 - .35 * abs(u)), lerp(.004, .009, rnd(k, 14)), lerp(.0072, .0102, rnd(k, 15)) * (1 if lod == 0 else 1.5), side * lerp(.05, .16, rnd(k, 16)), (6, 4)[lod], (5, 3)[lod])
    return P


def fringe(H, lod):
    """Haider: thick straight hair with a lot of volume, combed forward, choppy ends across the forehead, short at the sides."""
    P = Part(); na, ns = ((60, 16), (28, 9), (12, 5))[lod]; top = 1.8625; wrap = lambda a: abs(((a + math.pi) % (2 * math.pi)) - math.pi)
    low = curve([(0, 1.800), (.45, 1.799), (.80, 1.785), (1.12, 1.752), (1.32, 1.722), (1.46, 1.706), (1.52, 1.708), (1.66, 1.742), (1.92, 1.728), (2.2, 1.680), (2.7, 1.652), (math.pi, 1.648)])
    rnd = lambda k, q: (lambda v: v - math.floor(v))(math.sin(k * 12.9898 + q * 78.233) * 43758.5453)
    def thick(a, y): d = wrap(a); return lerp(.0052, .0205, smooth(1.755, 1.822, y)) + .0045 * G(d, .9) * G(y - 1.835, .022) + (.0012 * math.sin(a * 37 + y * 120) * math.sin(a * 19 - y * 70) if lod == 0 else 0)
    rows = []
    for j in range(ns + 1):
        s = j / ns; row = []
        for i in range(na): a = 2 * math.pi * i / na; y = lerp(low(wrap(a)), top, 1 - (1 - s) ** 1.5); row.append(H.p(a, y, thick(a, y) * (.25 + .75 * smooth(0, .16, s)) if s > 0 else .0009))
        rows.append(row + row[:1])
    P.grid(rows, 'hair@fabric', bone=1)
    if lod == 2: # far away: one soft edge over the forehead
        P.grid([[H.p(a, 1.826, .022) for a in (lerp(-.85, .85, i / 6) for i in range(7))], [H.p(a, 1.788, .0125) for a in (lerp(-.85, .85, i / 6) for i in range(7))]][::-1], 'hair@fabric', bone=1); return P
    def crown(x, z, off): # the point of the scalp straight below (x, z)
        a = math.atan2(x, z); r = math.hypot(x, z); lo, hi = 1.745, 1.8625
        for _ in range(22):
            m = (lo + hi) / 2; q = H.p(a, m); lo, hi = (m, hi) if math.hypot(q.x, q.z) > r else (lo, m)
        return H.p(a, lo, off)
    def strand(pts, r, sg, tip=.18): n = len(pts); P.tube(pts, [(r * w, r * w * .58) for w in (lerp(1, tip, smooth(.45, 1, i / (n - 1))) * lerp(.7, 1, smooth(0, .25, i / (n - 1))) for i in range(n))], 'hair@fabric', sg, bone=1)
    sg = (6, 4)[lod]; big = (1, 1.9)[lod]
    # over the crown, from the back to the front, in two layers
    for layer, (cnt, z0, lift) in enumerate((((30, 14)[lod], -.086, .0200), ((26, 12)[lod], -.050, .0245))):
        for k in range(cnt):
            u = lerp(-1, 1, (k + .5) / cnt); q = rnd(k + 40 * layer, 1); x = u * .062; bend = (rnd(k, 5) - .5) * .018; z1 = .058 * math.sqrt(max(.1, 1 - (u * .92) ** 2)); zs = z0 * math.sqrt(max(.12, 1 - u * u)) + .012 * (q - .5)
            strand([crown(x * lerp(.80, 1, t) + bend * t * t, lerp(zs, z1, t), lift + .004 * math.sin(t * math.pi) + .003 * (q - .5)) for t in (i / 5 for i in range(6))], lerp(.0062, .0088, rnd(k, 3)) * big, sg, .45)
    # the fringe: it starts on top and falls over the forehead, every strand a little longer or shorter and a little to the side
    for layer, cnt in enumerate(((25, 13)[lod], (19, 9)[lod])):
        for k in range(cnt):
            u = lerp(-1, 1, k / (cnt - 1)); a0 = u * .93; q = rnd(k + 31 * layer, 7); sway = (rnd(k, 9 + layer) - .30) * .30; end = 1.7710 + .0175 * q + .007 * abs(u) ** 2 + .006 * layer
            pts = [H.p(a0 * .82, 1.853, .0195), H.p(a0 * .92 + sway * .15, 1.842, .0225 + .002 * layer), H.p(a0 + sway * .4, 1.826, .0205 + .002 * layer), H.p(a0 + sway * .7, 1.808, .0150 + .002 * layer), H.p(a0 + sway, end + .008, .0098 + .002 * layer), H.p(a0 + sway * 1.25, end, .0065 + .001 * layer)]
            strand(pts, lerp(.0062, .0092, rnd(k, 13 + layer)) * (1 if lod == 0 else 1.55), sg)
    # the sides and the back: short, lying down
    n = (90, 0)[lod]
    for k in range(n):
        a = 1.0 + (2 * math.pi - 2.0) * ((k * .618034) % 1); y = lerp(1.835, 1.735, rnd(k, 21)); d = wrap(a)
        if y - .026 < low(d): continue
        strand([H.p(a + (rnd(k, 22) - .5) * .16 * t, y - .030 * t, thick(a, y - .030 * t) - .0012 + .0014 * math.sin(math.pi * t)) for t in (i / 4 for i in range(5))], lerp(.0040, .0058, rnd(k, 23)), 5, .15)
    return P


def goatee(H, lod):
    """A chin beard and a thin moustache, not joined."""
    P = Part(); n, m = ((20, 7), (10, 4), (5, 2))[lod]; rows = []
    for j in range(m + 1):
        t = j / m; row = []
        for i in range(n + 1):
            u = lerp(-1, 1, i / n); y = lerp(1.6015, 1.6405 - .0045 * abs(u) ** 2 - .004 * G(u, .22) * (1 - t), t); a = u * lerp(.34, .235, t)
            th = .0082 * math.sin(math.pi * clamp(t * .78 + .14)) * (1 - .55 * abs(u) ** 3)
            if lod == 0: th += .0008 * math.sin(a * 70 + y * 320) * math.sin(math.pi * t)
            row.append(H.p(a, y, th if 0 < j < m and 0 < i < n else .0005))
        rows.append(row)
    P.grid(rows, 'hair@fabric', bone=1)
    if lod < 2:
        P.sphere(.0045, (0, 1.6455, H.surf_z(0, 1.6455) + .0002), 'hair@fabric', 7, 5, (1.1, .9, .5), bone=1)
        for sd in (1, -1): P.tube([Vector((sd * x, y, H.surf_z(x, y) + .0010)) for x, y in ((.0020, 1.6738), (.010, 1.6742), (.019, 1.6722), (.0268, 1.6678))], [(.0026, .0016), (.0031, .0019), (.0028, .0017), (.0016, .0010)], 'hair@fabric', (6, 4)[lod], bone=1)
    return P


def shades(H, lod):
    """Black sunglasses with thick frames."""
    P = Part(); blk = '#0c0d0f@panel'; x0, y0 = .0325, 1.7350; z0 = H.surf_z(x0, y0) + .0175; side = H.W(1.738) + .0035
    if lod == 2: P.box((.128, .034, .010), (0, y0, z0 - .002), blk, bone=1); return P
    out = [(-.0215, .0135), (-.0225, .0040), (-.0195, -.0110), (-.0090, -.0172), (.0070, -.0172), (.0190, -.0115), (.0240, .0060), (.0252, .0160), (.0120, .0180), (-.0080, .0172)]
    for sd in (1, -1):
        at = lambda u, v, o=0.0: Vector((sd * (x0 + u), y0 + v, z0 - 5.0 * max(0, x0 + u - .016) ** 2 + o))
        ring = [at(u, v) for u, v in out]; c = at(.001, 0, .0012); vs = [c] + ring; m = len(ring); fs = [(0, i + 1, (i + 1) % m + 1) if sd < 0 else (0, (i + 1) % m + 1, i + 1) for i in range(m)]
        P.add(vs, fs, ['#141b24@glass'] * m, True, None, 1); P.add([v - Vector((0, 0, .002)) for v in vs], [tuple(reversed(f)) for f in fs], ['#0c0d0f@plain'] * m, True, None, 1)
        P.tube(ring, (.0030, .0026) if lod == 0 else .0032, blk, (6, 4)[lod], closed=True, bone=1)
        h = at(.0245, .0125); P.tube([h, Vector((sd * (side - .004), h.y + .0008, h.z - .016)), Vector((sd * side, 1.7440, .012)), Vector((sd * (side + .001), 1.7395, -.018)), Vector((sd * (side - .002), 1.7220, -.034))], [(.0034, .0052), (.0030, .0050), (.0024, .0042), (.0022, .0036), (.0018, .0030)], blk, (6, 4)[lod], bone=1)
    P.tube([Vector((-.0125, y0 + .0080, z0 + .0005)), Vector((0, y0 + .0105, z0 + .0022)), Vector((.0125, y0 + .0080, z0 + .0005))], (.0030, .0028), blk, (6, 4)[lod], bone=1)
    return P


def watch(lod):
    """Steel watch on the left wrist."""
    P = Part(); x = ARM_X['m']; y = .9695
    if lod == 2: P.box((.068, .012, .068), (x, y, .002), '#c3c8cc@steel', bone=2); return P
    P.lathe([(.0300, -.0075), (.0345, -.0070), (.0352, 0), (.0345, .0070), (.0300, .0075), (.0300, -.0075)], (x, y, .002), '#c3c8cc@steel', (24, 12)[lod], caps=False, bone=2)
    P.lathe([(0, 0), (.0150, 0), (.0160, .0020), (.0160, .0062), (.0140, .0078)], (x + .0325, y, .002), '#d4d8db@steel', (20, 10)[lod], 'x', False, bone=2); P.lathe([(.0140, .0074), (0, .0074)], (x + .0325, y, .002), '#f2f4f3@glass', (20, 10)[lod], 'x', False, bone=2)
    if lod == 0:
        for q in range(12): a = q * math.pi / 6; P.box((.0008, .0026, .0008), (x + .0325 + .0078, y + .0112 * math.cos(a), .002 + .0112 * math.sin(a)), '#23272b@plain', bone=2)
        P.box((.0010, .0078, .0010), (x + .0325 + .0080, y + .0036, .002), '#23272b@plain', bone=2); P.box((.0010, .0010, .0060), (x + .0325 + .0080, y, .0048), '#23272b@plain', bone=2)
    return P


def apron(lod):
    """The front of a burger cook."""
    P = Part(); w = curve([(0, .150), (.45, .150), (.62, .118), (1, .088)])
    wedge(P, 'm', lambda t: (-w(t), w(t)), .875, 1.375, 'apron@fabric', .009, .012, (12, 7, 4)[lod], (8, 5, 3)[lod])
    if lod < 2:
        wedge(P, 'm', lambda t: (-.092, .092), .985, 1.075, 'apron@fabric', .013, .012, 4, 6); wedge(P, 'm', lambda t: (-.030, .030), 1.235, 1.290, '#f2c53d@fabric', .012, .012, 3, 3)
        for sd in (1, -1): P.tube([(sd * .086, 1.370, front_z('m', 1.370, sd * .086, .012) + .010), (sd * .085, 1.460, front_z('m', 1.460, sd * .085, .012) + .008), (sd * .078, 1.540, .030), (sd * .060, 1.562, -.030), (0, 1.560, -.078)], (.0065, .0022), 'apron@fabric', 5, bone=0)
        for sd in (1, -1): P.tube([(sd * .148, 1.055, front_z('m', 1.055, sd * .148, .012) + .004), (sd * .186, 1.050, .010), (sd * .120, 1.050, -.118), (0, 1.050, -.128)], (.0022, .0070), 'apron@fabric', 5, bone=0)
    return P


def hats(H, kind, lod):
    P = Part(); sg = (32, 16, 8)[lod]; k = H.k; hi = lod == 0
    def dome(prof, slot, ridge=None, z=-.006, sx=1.0, sz=1.18):
        P.lathe(prof, (0, 0, z), slot, sg, m=Matrix.Diagonal((sx * k, 1, sz * k, 1)), caps=False, bone=1)
    if kind == 'cap':
        dome([(.0855, 1.772), (.0875, 1.776), (.0875, 1.800), (.085, 1.825), (.074, 1.850), (.054, 1.868), (.028, 1.879), (0, 1.882)], 'cap@fabric')
        dome([(.0862, 1.7705), (.0895, 1.7705), (.0895, 1.783), (.0868, 1.784)], 'capband@fabric')
        rows = []
        for t in ((0, .5, 1) if lod else (0, .25, .5, .75, 1)):
            rows.append([Vector((k * math.sin(a) * lerp(.086, .083, t), 1.777 + .012 * math.cos(a * 1.15) - t * .020 - .012 * abs(math.sin(a)) ** 2 * (1 + t), k * (-.006 + math.cos(a) * .101 + t * .082 * max(0, math.cos(a * 1.12)) ** .6))) for a in (lerp(-1.32, 1.32, i / (14, 8, 4)[lod]) for i in range((14, 8, 4)[lod] + 1))])
        P.grid(rows, 'cap@fabric', flip=True, bone=1); P.grid([[v - Vector((0, .004, 0)) for v in r] for r in rows], 'capunder@fabric', flip=False, bone=1); P.grid([rows[-1], [v - Vector((0, .004, 0)) for v in rows[-1]]], 'cap@fabric', flip=True, bone=1)
        if hi:
            P.sphere(.007, (0, 1.882, -.006), 'cap@fabric', 8, 5, (1, .5, 1), bone=1)
            for q in range(6):
                a = q * math.pi / 3 + math.pi / 6; P.tube([(k * .0885 * math.sin(a) * w, y, -.006 + k * 1.18 * .0885 * math.cos(a) * w) for w, y in ((1.0, 1.786), (.995, 1.802), (.965, 1.826), (.845, 1.8505), (.615, 1.8685), (.30, 1.880))], .0011, 'capband@fabric', 4, bone=1)
    if kind == 'hardhat':
        dome([(.100, 1.778), (.122, 1.776), (.124, 1.780), (.104, 1.788), (.0985, 1.800), (.0965, 1.830), (.086, 1.862), (.062, 1.886), (.030, 1.898), (0, 1.901)], 'cap@panel', sz=1.2)
        dome([(.092, 1.772), (.100, 1.7775)], 'capunder@plain', sz=1.2)
        for x in ((-.030, 0, .030) if lod < 2 else (0,)): P.tube([(x, y, -.006 + z) for z, y in ((-.100, 1.842), (-.070, 1.879), (-.02, 1.902), (.02, 1.902), (.070, 1.879), (.100, 1.842))], (.0055, .006), 'cap@panel', (8, 5, 4)[lod], bone=1)
    if kind == 'akubra':
        dome([(.0875, 1.780), (.0885, 1.800), (.084, 1.838), (.078, 1.866), (.066, 1.876), (.045, 1.872), (0, 1.862)], 'cap@fabric', sz=1.2)
        dome([(.0885, 1.782), (.0905, 1.783), (.0900, 1.806), (.0875, 1.807)], 'capband@fabric', sz=1.2)
        vs = []; m = sg
        for q, (r, y) in enumerate(((.086, 1.781), (.118, 1.777), (.148, 1.779), (.166, 1.783))): vs.append([Vector((k * r * math.sin(a), y + (r - .086) * .42 * abs(math.sin(a)) ** 3 - (r - .086) * .18 * max(0, math.cos(a)), -.006 + k * r * 1.17 * math.cos(a))) for a in (2 * math.pi * i / m for i in range(m + 1))])
        P.grid(vs, 'cap@fabric', flip=True, bone=1); P.grid([[v - Vector((0, .004, 0)) for v in r] for r in vs], 'cap@fabric', bone=1); P.grid([vs[-1], [v - Vector((0, .004, 0)) for v in vs[-1]]], 'cap@fabric', flip=True, bone=1)
    if kind == 'helmet':
        dome([(.088, 1.768), (.098, 1.772), (.101, 1.800), (.096, 1.838), (.080, 1.872), (.052, 1.893), (0, 1.901)], 'cap@panel', sz=1.28)
        dome([(.084, 1.768), (.088, 1.768)], '#1c1d20@plain', sz=1.28)
        if lod < 2:
            for x in (-.045, -.015, .015, .045): P.tube([(x, 1.846 + .058 * math.sqrt(max(0, 1 - (x / .1) ** 2)) * math.cos(b) - .004, -.006 + .100 * math.sin(b)) for b in (lerp(-.95, .95, i / 8) for i in range(9))], (.0052, .004), '#1c1d20@plain', 5, bone=1)
            for sd in (1, -1): P.tube([(sd * .080, 1.775, .02), (sd * .066, 1.69, .022), (sd * .02, 1.598, .045)], .003, '#1c1d20@plain', 5, bone=1)
    if kind == 'combat':  # soldier: deep shell with a cloth cover, band and chin strap
        dome([(.0945, 1.742), (.1035, 1.741), (.1070, 1.752), (.1080, 1.785), (.1050, 1.822), (.0940, 1.858), (.0720, 1.886), (.0400, 1.902), (0, 1.907)], 'cap@fabric', sz=1.22)
        dome([(.0880, 1.752), (.0945, 1.742)], '#1c1d20@plain', sz=1.22)
        dome([(.1082, 1.776), (.1098, 1.778), (.1096, 1.794), (.1076, 1.796)], 'capband@fabric', sz=1.22)
        if lod < 2:
            for sd in (1, -1): P.tube([(sd * .092, 1.752, .018), (sd * .070, 1.69, .024), (sd * .022, 1.600, .046)], (.0045, .0025), '#3b3f2e@fabric', 5, bone=1); P.tube([(sd * .090, 1.748, -.040), (sd * .078, 1.70, -.005), (sd * .068, 1.685, .024)], (.004, .0025), '#3b3f2e@fabric', 5, bone=1)
        if hi: P.box((.022, .020, .010), (0, 1.812, .121 * k), '#2a2c22@plain', .002, bone=1)
    return P


# ---- body ------------------------------------------------------------------------------------------
def shape0(sex):
    if sex == 'm': return [(.840, 0, .000, .165, .115, 2.6), (.900, 0, .002, .172, .121, 2.5), (.960, 0, .004, .168, .116, 2.4), (1.030, 0, .004, .160, .106, 2.4), (1.120, 0, .003, .168, .110, 2.5), (1.230, 0, .002, .188, .122, 2.6), (1.340, 0, .000, .204, .125, 2.6), (1.420, 0, -.004, .213, .114, 2.5), (1.470, 0, -.007, .212, .102, 2.4), (1.494, 0, -.009, .200, .089, 2.2), (1.512, 0, -.010, .160, .080, 2.1), (1.526, 0, -.011, .118, .074, 2.0), (1.536, 0, -.012, .092, .070, 2.0), (1.545, 0, -.012, .073, .064, 2.0)]
    return [(.840, 0, -.002, .168, .118, 2.5), (.900, 0, -.002, .176, .122, 2.4), (.960, 0, .000, .165, .112, 2.3), (1.040, 0, .002, .139, .095, 2.2), (1.120, 0, .003, .144, .097, 2.3), (1.230, 0, .002, .163, .106, 2.4), (1.330, 0, -.002, .178, .106, 2.4), (1.415, 0, -.008, .192, .096, 2.4), (1.468, 0, -.009, .191, .088, 2.3), (1.492, 0, -.011, .178, .078, 2.1), (1.510, 0, -.012, .138, .070, 2.0), (1.523, 0, -.012, .096, .065, 2.0), (1.533, 0, -.012, .076, .062, 2.0), (1.543, 0, -.012, .062, .056, 2.0)]


HERO = False   # True while Harmz's muscular pieces are made (suffix .h); everything else keeps the male layout
def shape(sex):
    k = shape0(sex)
    if not HERO or sex != 'm': return k
    # wide back and chest, V down to a normal waist
    return [(r[0], r[1], r[2] + .006 * G(r[0] - 1.36, .10), r[3] * (1 + .175 * smooth(1.08, 1.33, r[0]) * (1 - .15 * smooth(1.44, 1.53, r[0]))), r[4] * (1 + .17 * smooth(1.12, 1.34, r[0]))) + tuple(r[5:]) for r in k]


ARM_X = {'m': .235, 'f': .216}
def folds(y, a, k=1.0): return k * (.010 * math.sin(a * 3 + y * 31) * math.sin(y * 57 + a) + .006 * math.sin(a * 7 - y * 44))


def trunk(P, sex, y0, y1, grow, slot, lod, bust=True, wr=1.0, hem=True, neck=True):
    sg = (36, 18, 10)[lod]; n = (26, 11, 6)[lod]; k = fine(shape(sex), 60); rings = []
    f = [curve([(r[0], r[c]) for r in k]) for c in range(1, 6)]
    ys = [lerp(y0, y1, i / (n - 1)) for i in range(n)]
    loose = lambda y: grow * (1 + 1.2 * smooth(1.18, .93, y))
    rings = [(y, 0, f[1](y), f[2](y) + loose(y), f[3](y) + loose(y), f[4](y)) for y in ys]
    if hem: r = rings[0]; rings = [(r[0] + .002, 0, r[2], r[3] - .010, r[4] - .010, r[5]), (r[0], 0, r[2], r[3] - .003, r[4] - .003, r[5])] + rings
    q = Part(); loft(q, rings, sg, slot, 0, (False, False), (lambda y, a: folds(y, a, wr * smooth(1.45, 1.2, y))) if lod < 2 else None)
    out = []
    for v in q.v:
        x, y, z = v
        if sex == 'f' and bust and z > 0: z += .036 * (G(abs(x) - .066, .052)) * (G(y - 1.285, .066) if y < 1.285 else G(y - 1.285, .085))
        if sex == 'm' and z > 0: z += (.023 if HERO else .010) * G(abs(x) - .080, .062 if HERO else .055) * G(y - 1.345, .075) - (.007 * G(x, .012) * G(y - 1.33, .10) if HERO else 0)
        if z < 0: z += .010 * G(x, .022) * smooth(1.0, 1.1, y) * smooth(1.5, 1.4, y)    # spine
        out.append((x, y, z))
    q.v = out; return P.merge(q)


ARM = [(1.507, -.034, -.004, .012, .012), (1.504, -.031, -.004, .026, .028), (1.495, -.023, -.004, .040, .043), (1.478, -.013, -.003, .0510, .0550), (1.452, -.006, -.002, .0575, .0620), (1.420, -.002, .000, .0590, .0625), (1.350, 0, .002, .0500, .0545), (1.280, 0, .002, .0455, .0480), (1.215, 0, .000, .0425, .0435), (1.180, 0, .000, .0425, .0440), (1.130, 0, .002, .0430, .0420), (1.070, 0, .002, .0375, .0365), (1.010, 0, .002, .0300, .0290), (.975, 0, .002, .0270, .0230), (.955, 0, .002, .0270, .0215)]


def bulk(y, leg):
    """How much bigger Harmz is at this height: shoulders, biceps, forearms / thighs, calves; joints stay slim."""
    if leg: return 1 + .13 * G(y - .70, .13) + .17 * G(y - .31, .07)
    return 1.05 + .06 * G(y - 1.45, .05) + .30 * G(y - 1.330, .052) + .30 * G(y - 1.125, .046)
def limb(keys, y0, y1, n, grow=0.0, sc=1.0):
    if HERO: keys = [(r[0], r[1], r[2], r[3] * bulk(r[0], max(q[0] for q in keys) < 1.2), r[4] * bulk(r[0], max(q[0] for q in keys) < 1.2)) for r in keys]
    k = sorted(keys); f = [curve([(r[0], r[c]) for r in k]) for c in range(1, 5)]
    return [(y, f[0](y), f[1](y), f[2](y) * sc + grow, f[3](y) * sc + grow) for y in (lerp(y0, y1, i / (n - 1)) for i in range(n))]


def tee_sleeve(P, sex, y0, slot, lod, grow, cuff=None, flare=.006):
    sg = (18, 10, 6)[lod]; x = ARM_X[sex]; sc = 1 if sex == 'm' else .86; n = {0: 9 if y0 > 1.2 else 24, 1: 5 if y0 > 1.2 else 10, 2: 3 if y0 > 1.2 else 5}[lod]
    rings = [r for r in limb(ARM, y0, 1.445, n, grow, sc)] + [limb(ARM, y, y + .001, 2, grow * lerp(1, .45, smooth(1.45, 1.50, y)), sc)[0] for y in ((1.462, 1.477, 1.489, 1.498, 1.504, 1.506) if lod == 0 else (1.475, 1.495, 1.506) if lod == 1 else (1.482, 1.506))]; rings = [(y, cx, cz, rx + flare * smooth(y0 + .12, y0, y), rz + flare * smooth(y0 + .12, y0, y)) for y, cx, cz, rx, rz in rings]
    r = rings[0]; rings = [(r[0] + .003, r[1], r[2], r[3] - .008, r[4] - .008), (r[0], r[1], r[2], r[3] - .002, r[4] - .002)] + rings
    for sd, b in ((1, 2), (-1, 3)):
        c = [(y, sd * (x + cx), cz, rx, rz) for y, cx, cz, rx, rz in rings]; long = y0 < 1.2
        loft(P, c, sg, slot, b, (False, True), (lambda y, a: folds(y, a * sd, 1.6) + (.018 * math.sin(y * 190) * G(y - 1.2, .035) * (1 if math.cos(a) > 0 else .4) if long else 0)) if lod < 2 else None)
        if cuff and lod < 2: r = rings[2]; loft(P, [(y0 - .001, sd * (x + r[1]), r[2], r[3] + .0015, r[4] + .0015), (y0 + .003, sd * (x + r[1]), r[2], r[3] + .0035, r[4] + .0035), (y0 + .020, sd * (x + r[1]), r[2], r[3] + .003, r[4] + .003), (y0 + .023, sd * (x + r[1]), r[2], r[3], r[4])], sg, cuff, b, (False, False))


def arms(sex, lod):
    P = Part(); sg = (16, 9, 6)[lod]; x = ARM_X[sex]; sc = 1 if sex == 'm' else .84
    A = Part(); loft(A, [(y, x + cx, cz, rx, rz) for y, cx, cz, rx, rz in limb(ARM, .955, 1.40, (18, 8, 4)[lod], 0, sc)], sg, SKIN, 2, (True, False))
    # Hand, relaxed: palm towards the thigh, fingers slightly curled. Grip centre stays .29 m below the elbow.
    h = .93 if sex == 'm' else .82; T = lambda v: (x + v[0] * h, .955 + v[1] * h, .002 + v[2] * h)
    if lod == 2: A.box((.03 * h, .13 * h, .06 * h), T((0, -.075, .006)), SKIN, bone=2)
    else:
        s2 = (12, 8)[lod]
        loft(A, [(.955 + y * h, x + cx * h, .002 + cz * h, rx * h, rz * h, 2.5) for y, cx, cz, rx, rz in ((-.098, -.003, .004, .0085, .036), (-.088, -.003, .004, .0125, .0405), (-.060, -.001, .005, .0145, .0410), (-.030, 0, .004, .0165, .0345), (-.008, 0, .001, .0200, .0245), (.004, 0, 0, .0245, .0215))], s2, SKIN, 2)
        fs = (6, 4)[lod]
        for z, l, r in ((.034, .072, .0088), (.0135, .080, .0092), (-.0075, .074, .0088), (-.0270, .058, .0078)):
            pts = [T((-.002, -.088, z)), T((-.004, -.088 - l * .36, z + .001)), T((-.014, -.088 - l * .70, z + .001)), T((-.028, -.088 - l * .95, z))]
            A.tube(pts, [r * h, r * h * .95, r * h * .88, r * h * .62], SKIN, fs, bone=2)
        A.tube([T((-.004, -.022, .024)), T((-.012, -.048, .046)), T((-.020, -.078, .054)), T((-.026, -.098, .052))], [.0125 * h, .0125 * h, .0100 * h, .0066 * h], SKIN, fs, bone=2)
    P.merge(A); M = Part().merge(A, Matrix.Scale(-1, 4, (1, 0, 0))); M.bone = {k: 3 for k in M.bone}; return P.merge(M)


LEG = [(.935, 0, .004, .070, .085), (.880, 0, .002, .092, .104), (.800, .001, .002, .092, .102), (.700, .001, .004, .084, .092), (.600, -.002, .006, .071, .077), (.500, -.003, .008, .060, .064), (.440, -.003, .012, .055, .060), (.400, -.003, .010, .052, .058), (.350, -.002, .000, .052, .058), (.290, .000, -.010, .055, .061), (.230, .000, -.012, .050, .055), (.160, .000, -.010, .038, .042), (.110, .000, -.010, .032, .037), (.080, .000, -.012, .033, .040), (.050, 0, -.008, .034, .046)]


def leg_pair(P, rows, sg, slot, bump=None, caps=(False, False)):
    for sd, b in ((1, 4), (-1, 5)): loft(P, [(y, sd * (.095 + cx), cz, rx, rz) for y, cx, cz, rx, rz in rows], sg, slot, b, caps, (lambda y, a: bump(y, a * sd)) if bump else None)


def pelvis(P, sex, slot, lod, grow, top=1.012):
    trunk(P, sex, .872, top, grow, slot, lod, False, .4, False)
    f = shape(sex); sg = (24, 12, 8)[lod]
    loft(P, [(.842, 0, -.004, .020, .060), (.848, 0, -.002, .050, .085), (.862, 0, .000, .110, .105, 2.3), (.880, 0, .001, .168 + grow, .119 + grow, 2.5)], sg, slot, 0, (True, False))


def bottoms(sex, kind, lod):
    P = Part(); sg = (20, 11, 6)[lod]; sc = 1 if sex == 'm' else .97; sl = 'shorts@fabric'
    if kind == 'legs': leg_pair(P, limb(LEG, .055, .860, (24, 10, 5)[lod], 0, sc * .90), sg, 'legs@skin'); return P  # under a dress
    if kind == 'pants':
        pelvis(P, sex, sl, lod, .005)
        K = [(y, cx, cz, max(rx * sc, .056 if y < .3 else 0) + .008 + .004 * smooth(.35, .1, y), max(rz * sc, .066 if y < .3 else 0) + .008 + .004 * smooth(.35, .1, y)) for y, cx, cz, rx, rz in LEG if y > .07]
        K = [(.062, 0, -.004, .060, .078)] + sorted(K)
        rows = limb(K, .062, .930, (30, 12, 6)[lod]); r = rows[0]; rows = [(r[0] + .006, r[1], r[2], r[3] - .012, r[4] - .012)] + rows
        leg_pair(P, rows, sg, sl, (lambda y, a: folds(y, a, 1.1) + .016 * math.sin(y * 150 + math.cos(a)) * G(y - .43, .05) + .022 * math.sin(y * 170 + math.sin(a)) * G(y - .10, .045)) if lod < 2 else None)
        if lod == 0:
            for sd, b in ((1, 4), (-1, 5)): P.tube([(sd * (.095 + r[1] + r[3] * 1.005 + .0005), r[0], r[2]) for r in limb(K, .08, .84, 14)], .0014, 'shorts@fabric', 4, bone=b)
    else:
        pelvis(P, sex, sl, lod, .006)
        y0 = .475 if sex == 'm' else .585
        K = [(y, cx, cz, rx * sc + .009 + .016 * smooth(.80, y0, y), rz * sc + .009 + .014 * smooth(.80, y0, y)) for y, cx, cz, rx, rz in LEG]
        rows = limb(K, y0, .930, (14, 7, 4)[lod]); r = rows[0]; rows = [(r[0] + .030, r[1], r[2], r[3] - .010, r[4] - .010), (r[0], r[1], r[2], r[3] - .003, r[4] - .003)] + rows
        leg_pair(P, rows, sg, sl, (lambda y, a: folds(y, a, 1.7)) if lod < 2 else None)
        if lod == 0: leg_pair(P, [(y0 + dy, r[1], r[2], r[3] + o, r[4] + o) for dy, o in ((.016, .0002), (.018, .0014), (.020, .0014), (.022, .0002))], sg, sl)
        leg_pair(P, limb(LEG, .055, y0 + .09, (22, 9, 4)[lod], 0, sc * (.97 if sex == 'm' else .90)), sg, 'legs@skin')
    if lod == 0:  # fly, pockets
        P.tube([(.006, 1.005, .123 if sex == 'm' else .113), (.006, .955, .128 if sex == 'm' else .120), (.002, .905, .130 if sex == 'm' else .127)], .0018, sl, 4, bone=0)
    return P


def belt(sex, lod, kit=False):
    P = Part(); k = shape(sex); f = [curve([(r[0], r[c]) for r in k]) for c in range(2, 6)]; sg = (36, 18, 10)[lod]
    loft(P, [(y, 0, f[0](y), f[1](y) + g, f[2](y) + g, f[3](y)) for y, g in ((.978, .006), (.980, .0125), (1.012, .0125), (1.014, .006))], sg, 'belt@rubber', 0, (False, False))
    z = f[0](.996) + f[2](.996) + .0135
    if lod < 2: P.box((.042, .030, .006), (0, .996, z), '#b9bdbb@steel', bevel=.004, bone=0); P.box((.028, .018, .007), (0, .996, z + .0006), 'belt@rubber', bone=0)
    if kit and lod < 2:
        for a, w, h, d in ((.75, .045, .062, .028), (1.15, .040, .070, .030), (-.72, .040, .058, .026), (-1.62, .050, .100, .038), (1.75, .046, .078, .034), (2.5, .05, .06, .03), (-2.45, .05, .06, .03)):
            x, zz = math.sin(a) * (f[1](.98) + .022), f[0](.98) + math.cos(a) * (f[2](.98) + .022); P.box((w, h, d), (x, .975, zz), '#1b1c1f@rubber', bevel=.006 if lod == 0 else 0, rot=Matrix.Rotation(a, 3, 'Y'), bone=0)
    return P


def collar(P, sex, lod, slot, spread=.030):
    k = shape(sex)[-1]; r0, r1 = k[3] + .004, k[4] + .004; n = (22, 12, 6)[lod]; rows = []
    for (y, g) in ((1.530, .010), (1.568, .006), (1.572, .009), (1.538, .020)):
        rows.append([Vector((math.sin(a) * (r0 + g), y - .020 * max(0, math.cos(a)) ** 3 - (.016 if g == .020 else 0) * max(0, math.cos(a)) ** 6, -.012 + math.cos(a) * (r1 + g) + (.010 if g == .020 else 0) * max(0, math.cos(a)) ** 4)) for a in (lerp(.16, 2 * math.pi - .16, i / n) for i in range(n + 1))])
    q = Part(); q.grid(rows, slot, bone=0); P.merge(q); q2 = Part(); q2.grid([[v * 1.0 for v in rows[3]], rows[0]], slot, bone=0); P.merge(q2)


def front_z(sex, y, x=0.0, grow=.008):
    q = Part(); return_ = None
    k = shape(sex); f = [curve([(r[0], r[c]) for r in k]) for c in range(2, 6)]
    zz = f[0](y) + (f[2](y) + grow) * max(0, 1 - (abs(x) / (f[1](y) + grow)) ** f[3](y)) ** (1 / f[3](y))
    if sex == 'f': zz += .036 * G(abs(x) - .066, .052) * (G(y - 1.285, .066) if y < 1.285 else G(y - 1.285, .085))
    else: zz += (.023 if HERO else .010) * G(abs(x) - .080, .062 if HERO else .055) * G(y - 1.345, .075)
    return zz


def on_front(P, sex, x0, x1, y0, y1, slot, lift=.0025, grow=.008, n=4):
    rows = [[Vector((x, y, front_z(sex, y, x, grow) + lift)) for x in (lerp(x0, x1, i / n) for i in range(n + 1))] for y in (lerp(y0, y1, j / n) for j in range(n + 1))]
    P.grid(rows, slot + '!', bone=0); ring = rows[0] + [r[-1] for r in rows[1:]] + rows[-1][::-1][1:] + [r[0] for r in rows[::-1][1:]]
    P.grid([[v - Vector((0, 0, .006)) for v in ring], ring], slot + '!', smooth=False, bone=0)


def wedge(P, sex, xs, y0, y1, slot, lift=.0025, grow=.008, n=8, m=4):
    """A strip lying on the chest whose left and right edges change with height: xs(t) -> (x0, x1), t 0 at y0 .. 1 at y1."""
    rows = []
    for j in range(n + 1): t = j / n; y = lerp(y0, y1, t); a, b = xs(t); rows.append([Vector((x, y, front_z(sex, y, x, grow) + lift)) for x in (lerp(a, b, i / m) for i in range(m + 1))])
    P.grid(rows, slot + '!', bone=0); ring = rows[0] + [r[-1] for r in rows[1:]] + rows[-1][::-1][1:] + [r[0] for r in rows[::-1][1:]]
    P.grid([[v - Vector((0, 0, .006)) for v in ring], ring], slot + '!', smooth=False, bone=0)


def skirt(P, sex, y0, slot, lod, flare=.10):
    """From the waist to y0; the sides follow the legs, the middle stays with the hips."""
    sg = (40, 20, 12)[lod]; n = (16, 8, 4)[lod]; k = shape(sex); f = [curve([(r[0], r[c]) for r in k]) for c in range(2, 6)]; rows = []
    for i in range(n):
        t = i / (n - 1); y = lerp(1.035, y0, t); w = max(y, .90); g = .007 + flare * t ** 1.25 + .030 * smooth(0, .35, t)
        rows.append((y, 0, f[0](w), f[1](w) + g, f[2](w) + g * .95, 2.0 + (f[3](w) - 2.0) * (1 - t)))
    rows = rows + [(y0 + .002, *rows[-1][1:3], rows[-1][3] - .012, rows[-1][4] - .012, rows[-1][5])]; q = Part()
    loft(q, rows[::-1], sg, slot, 0, (False, False), (lambda y, a: .055 * smooth(1.0, y0, y) * math.sin(a * 11) + folds(y, a, .6)) if lod < 2 else None)
    bones = dict(q.bone)
    for i, v in enumerate(q.v):
        if v[1] < .93 and abs(v[0]) > .055: bones[i] = 4 if v[0] > 0 else 5
    q.bone = bones; return P.merge(q)


def tops(sex, kind, lod):
    P = Part(); S = 'shirt@fabric'; T = 'shirtTrim@fabric'
    if kind == 'tee':
        trunk(P, sex, .895, 1.543, .008, S, lod); tee_sleeve(P, sex, 1.315 if sex == 'm' else 1.355, S, lod, .008, cuff=T)
        k = shape(sex)[-1]
        if lod < 2: P.tube([(math.sin(a) * (k[3] + .006), 1.545 - .020 * max(0, math.cos(a)) ** 3 - .001, -.012 + math.cos(a) * (k[4] + .008)) for a in (2 * math.pi * i / (24, 12)[lod] for i in range((24, 12)[lod]))], (.0045, .0065), T, (6, 4)[lod], closed=True, bone=0)
    elif kind == 'bigtee':  # a size too big, hanging loose
        trunk(P, sex, .858, 1.543, .0165, S, lod, wr=1.7); tee_sleeve(P, sex, 1.262, S, lod, .0165, cuff=T, flare=.016); k = shape(sex)[-1]
        if lod < 2: P.tube([(math.sin(a) * (k[3] + .011), 1.545 - .026 * max(0, math.cos(a)) ** 3 - .001, -.012 + math.cos(a) * (k[4] + .014)) for a in (2 * math.pi * i / (24, 12)[lod] for i in range((24, 12)[lod]))], (.0050, .0072), T, (6, 4)[lod], closed=True, bone=0)
    elif kind in ('polo', 'uniform'):
        u = kind == 'uniform'; trunk(P, sex, .990 if u else .905, 1.543, .007, S, lod, wr=.7); tee_sleeve(P, sex, 1.300 if sex == 'm' else 1.33, S, lod, .010, cuff=T if not u else S); collar(P, sex, lod, T if not u else S)
        if lod < 2:
            on_front(P, sex, -.014, .014, 1.34 if not u else .995, 1.525, T if not u else S, .002, .007, 10)
            for q in range(3 if not u else 7): y = 1.50 - q * (.055 if not u else .078); P.cyl(.0045, .0045, .002, (0, y, front_z(sex, y, 0, .007) + .0022), '#efe9de@plain!', (8, 5)[lod], 'z', bone=0)
        if u and lod < 2:
            for sd in (1, -1):
                on_front(P, sex, sd * .105 - .032, sd * .105 + .032, 1.290, 1.360, S, .004, .007, 4); on_front(P, sex, sd * .105 - .034, sd * .105 + .034, 1.348, 1.366, S, .0065, .007, 3)
                P.box((.075, .008, .045), (sd * .160, 1.517, -.012), T, bevel=.003, rot=Matrix.Rotation(-sd * .38, 3, 'Z'), bone=0)
                P.box((.004, .045, .040), (sd * (ARM_X[sex] + (.069 if sex == 'm' else .060)), 1.40, 0), T, bevel=.0015, bone=2 if sd > 0 else 3)
            P.box((.028, .034, .004), (.105, 1.395, front_z(sex, 1.395, .105, .007) + .004), '#d9c27a@steel', bevel=.002, bone=0); P.box((.055, .012, .003), (-.105, 1.385, front_z(sex, 1.385, .105, .007) + .004), '#1b1c1f@plain', bone=0)
    elif kind == 'shirt':
        trunk(P, sex, .990, 1.543, .008, S, lod, wr=.9); tee_sleeve(P, sex, .978, S, lod, .0095, cuff=S, flare=.004); collar(P, sex, lod, S)
        if lod < 2:
            on_front(P, sex, -.014, .014, .995, 1.525, S, .002, .008, 10)
            for q in range(7): y = 1.50 - q * .078; P.cyl(.0045, .0045, .002, (0, y, front_z(sex, y, 0, .008) + .0022), '#efe9de@plain!', (8, 5)[lod], 'z', bone=0)
            on_front(P, sex, .072, .132, 1.290, 1.360, S, .003, .008, 4)
    elif kind == 'suit':  # jacket over a white shirt, lapels, tie
        W = '#efece4@fabric'; trunk(P, sex, .874, 1.543, .015, S, lod, wr=.45); tee_sleeve(P, sex, .985, S, lod, .0085, cuff=W, flare=.006); collar(P, sex, lod, W)
        v = lambda t: .006 + .052 * t; wedge(P, sex, lambda t: (-v(t), v(t)), 1.215, 1.520, W, .002, .015, (10, 6, 3)[lod])
        wedge(P, sex, lambda t: (-.010 - .010 * (1 - abs(2 * t - .7)), .010 + .010 * (1 - abs(2 * t - .7))), 1.218, 1.492, T, .005, .015, (8, 5, 3)[lod], 2)
        if lod < 2:
            P.box((.030, .024, .012), (0, 1.500, front_z(sex, 1.50, 0, .015) + .006), T, bevel=.004, bone=0)
            for sd in (1, -1):
                e = lambda t, sd=sd: (sd * (v(t) - .003), sd * (v(t) + .010 + .034 * math.sin(math.pi * min(1, t * .85 + .12)))); wedge(P, sex, (lambda t: e(t)) if sd > 0 else (lambda t: e(t)[::-1]), 1.215, 1.512, S, .0065, .015, 10, 3)
                on_front(P, sex, sd * .100 - .036, sd * .100 + .036, 1.010, 1.026, S, .0045, .015, 3)
            wedge(P, sex, lambda t: (-.004, .002), .880, 1.215, '#17181b@fabric', .0012, .015, 6, 1)
            for y in (1.185, 1.105): P.cyl(.0062, .0062, .003, (-.018, y, front_z(sex, y, -.018, .015) + .003), '#1b1c1f@plain!', (8, 5)[lod], 'z', bone=0)
            on_front(P, sex, .078, .118, 1.352, 1.366, W, .0035, .015, 3)
    elif kind == 'hoodie':
        trunk(P, sex, .895, 1.543, .018, S, lod, wr=1.5); tee_sleeve(P, sex, .990, S, lod, .0115, cuff=S, flare=.001); k = shape(sex)[-1]; m = (24, 14, 8)[lod]
        P.tube([(math.sin(a) * (k[3] + .030), 1.532 - .040 * max(0, math.cos(a)) ** 2 + .012 * max(0, -math.cos(a)), -.016 + math.cos(a) * (k[4] + .026)) for a in (2 * math.pi * i / m for i in range(m))], (.026, .020), S, (10, 7, 5)[lod], closed=True, bone=0)
        H = Part(); loft(H, [(1.385, 0, -.115, .030, .012), (1.400, 0, -.122, .075, .026), (1.440, 0, -.130, .098, .040), (1.490, 0, -.118, .100, .046), (1.530, 0, -.092, .088, .040), (1.552, 0, -.074, .064, .022)], (18, 11, 7)[lod], S, 0, (True, True)); P.merge(H)
        if lod < 2:
            wedge(P, sex, lambda t: (-.128 + .040 * t, .128 - .040 * t), .955, 1.105, S, .007, .018, 6, 6)
            for sd in (1, -1): P.tube([(sd * .030, 1.488, front_z(sex, 1.488, sd * .03, .018) + .016), (sd * .034, 1.44, front_z(sex, 1.44, sd * .034, .018) + .005), (sd * .031, 1.37, front_z(sex, 1.37, sd * .031, .018) + .004)], .0032, '#e9e4d8@fabric', 5, bone=0)
    elif kind == 'jacket':  # short zip jacket with ribbed ends, a tee showing at the neck
        trunk(P, sex, .935, 1.543, .017, S, lod, wr=1.1); tee_sleeve(P, sex, .985, S, lod, .0105, cuff=T, flare=.003); collar(P, sex, lod, S); sg = (36, 18, 10)[lod]; k = shape(sex); f = [curve([(r[0], r[c]) for r in k]) for c in range(2, 6)]
        loft(P, [(y, 0, f[0](y), f[1](y) + g, f[2](y) + g, f[3](y)) for y, g in ((.932, .006), (.934, .020), (.976, .020), (.980, .010))], sg, T, 0, (False, False)); wedge(P, sex, lambda t: (-.004 - .040 * t, .004 + .040 * t), 1.330, 1.518, T, .002, .017, (8, 5, 3)[lod])
        if lod < 2:
            wedge(P, sex, lambda t: (-.004, .004), .945, 1.330, '#b9bdbb@steel', .002, .017, 8, 1)
            for sd in (1, -1): on_front(P, sex, sd * .098 - .005, sd * .098 + .005, 1.02, 1.12, '#1b1c1f@plain', .002, .017, 3)
    elif kind == 'puffer': puffer(P, sex, lod)
    elif kind == 'dress':  # sleeveless summer dress, trim at the waist
        trunk(P, sex, 1.020, 1.500, .007, S, lod, wr=.6, neck=False); skirt(P, sex, .560, S, lod); sg = (36, 18, 10)[lod]; k = fine(shape(sex), 60); f = [curve([(r[0], r[c]) for r in k]) for c in range(2, 6)]
        loft(P, [(y, 0, f[0](y), f[1](y) + g, f[2](y) + g, f[3](y)) for y, g in ((1.018, .006), (1.021, .0125), (1.050, .0125), (1.053, .006))], sg, T, 0, (False, False)); trunk(P, sex, 1.480, 1.543, .002, SKIN, lod, False, 0, False)
        tee_sleeve(P, sex, 1.375, SKIN, lod, .0012, flare=0)
    elif kind == 'vest':  # hi-vis vest over a work shirt
        trunk(P, sex, .900, 1.543, .007, S, lod, wr=.8); tee_sleeve(P, sex, .978, 'shorts@fabric', lod, .0095, cuff='shorts@fabric', flare=.004); collar(P, sex, lod, 'shorts@fabric')
        sg = (36, 18, 10)[lod]; k = fine(shape(sex), 60); f = [curve([(r[0], r[c]) for r in k]) for c in range(2, 6)]
        for y0 in (1.02, 1.16): loft(P, [(y, 0, f[0](y), f[1](y) + g, f[2](y) + g + (.004 if sex == 'm' else .010), f[3](y)) for y, g in ((y0, .007), (y0 + .001, .0135), (y0 + .049, .0135), (y0 + .05, .007))], sg, T, 0, (False, False))
        if lod < 2:
            for sd in (1, -1): on_front(P, sex, sd * .105 - .024, sd * .105 + .024, 1.21, 1.47, T, .004, .007, 6)
            on_front(P, sex, -.006, .006, .905, 1.52, '#2a2b2e@plain', .003, .007, 10)
    return P


def puffer(P, sex, lod):
    """An open down jacket in thick rolls, a cable-knit jumper under it and a shirt collar over the jumper."""
    S, K, C = 'shirt@fabric', 'shirtTrim@fabric', '#b7c9de@fabric'
    trunk(P, sex, .872, 1.543, .0075, C, lod, wr=.6, neck=False); trunk(P, sex, .905, 1.538, .0125, K, lod, wr=.7); collar(P, sex, lod, C)
    if lod < 2: # cables and ribs of the knit
        m = (34, 14)[lod]
        for x0, w in ((0, .0085), (-.040, .006), (.040, .006)):
            for ph in (0, math.pi): P.tube([(x0 + w * math.sin(t * 34 + ph), y, front_z(sex, y, x0, .0125) + .0022 + .0026 * math.cos(t * 34 + ph)) for t, y in ((i / (m - 1), lerp(.945, 1.485, i / (m - 1))) for i in range(m))], .0042, K, (5, 4)[lod], bone=0)
        for x0 in (-.021, .021, -.058, .058): P.tube([(x0, y, front_z(sex, y, x0, .0125) + .0004) for y in (lerp(.945, 1.485, i / 9) for i in range(10))], .0021, K, 4, bone=0)
    k = fine(shape(sex), 60); f = [curve([(r[0], r[c]) for r in k]) for c in range(1, 6)]; na, ny = ((46, 60), (22, 30), (12, 8))[lod]; y0, y1, roll = .895, 1.543, .0815
    puff = lambda y: (.0190 + .0290 * abs(math.sin(math.pi * (y - y0) / roll)) ** .55 if lod < 2 else .040) + .0150 * smooth(1.16, .95, y)
    def at(a, y, g):
        w = f[2](y) + g; d = f[3](y) + g * .92; n = f[4](y); sn, cs = math.sin(a), math.cos(a); return Vector((math.copysign(abs(sn) ** (2 / n), sn) * w, y, f[1](y) + math.copysign(abs(cs) ** (2 / n), cs) * d))
    half = lambda y: .060 + .022 * smooth(1.10, 1.44, y) + .010 * smooth(1.05, .90, y) # how far it stands open
    def edge(y, g):
        lo, hi = 0, math.pi / 2
        for _ in range(20): m = (lo + hi) / 2; lo, hi = (m, hi) if at(m, y, g).x < half(y) else (lo, m)
        return lo
    rows, inner = [], []
    for j in range(ny + 1):
        y = lerp(y0, y1, j / ny); g = max(.0205, puff(y) * (1 - .45 * smooth(1.455, 1.512, y))); a0 = edge(y, g); A = [lerp(a0, 2 * math.pi - a0, i / na) for i in range(na + 1)]
        rows.append([at(a, y, g + (.0022 * math.sin(a * 9 + y * 40) if lod == 0 else 0)) for a in A]); inner.append([at(a0 + .012, y, .0125), at(2 * math.pi - a0 - .012, y, .0125)])
    P.grid(rows, S, bone=0)
    for e, fl in ((0, True), (-1, False)): # the rolled edge at the opening
        P.grid([[r[e] for r in rows], [Vector((q[e].x * .94, q[e].y, (q[e].z + r[e].z) / 2 + .004)) for q, r in zip(inner, rows)], [q[e] for q in inner]], S, flip=fl, bone=0)
        if lod < 2: P.tube([Vector((r[e].x * .985, r[e].y, r[e].z + .001)) for r in rows], .0036, '#0c0d0f@plain', (6, 4)[lod], bone=0)
    P.grid([rows[0], [at(lerp(edge(y0, .02), 2 * math.pi - edge(y0, .02), i / na), y0 + .004, .012) for i in range(na + 1)]], S, flip=True, bone=0)
    # the high collar, two rolls, standing open
    nc = (30, 16, 8)[lod]; top = shape(sex)[-1]; R0, R1 = top[3], top[4]; prof = [(1.462, .052), (1.500, .062), (1.524, .062), (1.543, .054), (1.550, .051), (1.558, .056), (1.578, .061), (1.594, .055), (1.601, .044), (1.596, .034), (1.560, .030), (1.520, .026)]
    if lod == 2: prof = [(1.492, .046), (1.545, .060), (1.600, .046), (1.520, .026)]
    P.grid([[Vector((math.sin(a) * (R0 + g), y - .020 * max(0, math.cos(a)) ** 2, -.014 + math.cos(a) * (R1 + g))) for a in (lerp(.62, 2 * math.pi - .62, i / nc) for i in range(nc + 1))] for y, g in prof], S, bone=0)
    cp = lambda a, q: Vector((math.sin(a) * (R0 + q[1]), q[0] - .020 * max(0, math.cos(a)) ** 2, -.014 + math.cos(a) * (R1 + q[1]))); h2 = len(prof) // 2
    for e, fl in ((.62, False), (2 * math.pi - .62, True)): P.grid([[cp(e, q) for q in prof[:h2]], [cp(e, q) for q in prof[::-1][:h2]]], S, flip=fl, bone=0) # its two ends, closed
    # sleeves in rolls, a narrow cuff
    sg = (20, 11, 6)[lod]; n = (40, 18, 7)[lod]; x = ARM_X[sex]
    rg = [(y, cx, cz, rx + (.0110 + .0215 * abs(math.sin(math.pi * (y - .985) / .078)) ** .55 if lod < 2 else .026), rz + (.0110 + .0215 * abs(math.sin(math.pi * (y - .985) / .078)) ** .55 if lod < 2 else .026)) for y, cx, cz, rx, rz in limb(ARM, .985, 1.452, n)]
    rg += [(y, cx, cz, rx + g, rz + g) for (y, cx, cz, rx, rz), g in zip([limb(ARM, y, y + .001, 2)[0] for y in (1.470, 1.486, 1.498, 1.505)], (.027, .025, .021, .016))]
    r = rg[0]; rg = [(.978, r[1], r[2], .031, .030), (.979, r[1], r[2], .036, .035), (.990, r[1], r[2], .0375, .0365)] + [q for q in rg if q[0] > .995]
    for sd, b in ((1, 2), (-1, 3)): loft(P, [(y, sd * (x + cx), cz, rx, rz) for y, cx, cz, rx, rz in rg], sg, S, b, (False, True), (lambda y, a: folds(y, a * sd, .8)) if lod < 2 else None)
    if lod < 2:
        for sd in (1, -1): P.tube([at(sd * .74, y, puff(y) + .001) for y in (lerp(1.005, 1.115, i / 5) for i in range(6))], .0030, '#0c0d0f@plain', 5, bone=0) # pockets


def shoes(kind, lod):
    P = Part(); A = Part(); sg = (18, 10, 6)[lod]; up, sole = 'shoes@fabric', 'soles@rubber'
    # Sections along z (heel -0.075 to toe 0.20), foot centred on the hip joint line.
    secs = [(-.081, .002, .045, .030), (-.078, .020, .060, .030), (-.066, .034, .082, .030), (-.030, .039, .094, .026), (.010, .038, .092, .024), (.050, .041, .078, .024), (.090, .046, .062, .024), (.130, .047, .051, .024), (.160, .042, .044, .026), (.182, .029, .036, .028), (.193, .010, .029, .029), (.196, .002, .026, .025)]
    if kind == 'dress': up = 'shoes@panel'; secs = [(z * (1.05 if z > 0 else 1), w * (.93 if z < .13 else .84), h * .86, b * .85) for z, w, h, b in secs]
    if kind == 'boot': secs = [(z, w * 1.05, h * 1.12 if z > .05 else h * 1.2, b) for z, w, h, b in secs]
    if lod: secs = secs[::2] + secs[-1:] if lod == 1 else [secs[0], secs[2], secs[5], secs[8], secs[11]]
    rows = []
    for z, w, h, b in secs:
        rows.append([Vector((w * math.copysign(abs(math.cos(a)) ** .75, math.cos(a)), .022 + (h - .022) * max(0, math.sin(a)) ** .85, z)) for a in (math.pi * i / sg for i in range(sg + 1))])
    A.grid(rows, up, flip=False)
    s2 = [[Vector((sd * (w + .004), y, z + (.004 if z > 0 else -.003))) for z, w, h, b in secs] for sd in (1, -1) for y in (0.0, .024)]
    A.grid([s2[0], s2[1]], sole, flip=True); A.grid([s2[2], s2[3]], sole, flip=False); A.grid([s2[1], [Vector((v.x - .006, v.y + .001, v.z)) for v in s2[1]]], sole, flip=True); A.grid([s2[3], [Vector((v.x + .006, v.y + .001, v.z)) for v in s2[3]]], sole, flip=False); A.grid([s2[0], s2[2]], sole, flip=False)
    A.box((.050, .024, .012), (0, .012, -.0765), sole)
    if lod == 0 and kind != 'dress':
        for q in range(5): z = .052 + q * .017; h = curve([(s[0], s[2]) for s in secs])(z); A.tube([(-.020, h - .006, z), (0, h + .0015, z + .001), (.020, h - .006, z)], (.0032, .0022), 'laces@fabric', 5)
        A.tube([(.030 * math.sin(a), .088 + .006 * max(0, -math.cos(a)), -.018 + .040 * math.cos(a)) for a in (2 * math.pi * i / 16 for i in range(16))], .0055, up, 6, closed=True)
    if kind == 'boot': loft(A, [(.080, 0, -.014, .045, .056), (.120, 0, -.014, .046, .055), (.155, 0, -.014, .050, .059), (.158, 0, -.014, .046, .055)], sg, up, 0, (False, False))
    else: loft(A, [(.060, 0, -.012, .036, .043), (.100, 0, -.012, .0355, .041), (.150, 0, -.012, .0405, .0455), (.153, 0, -.012, .037, .042)], sg, 'socks@fabric', 0, (False, False))
    for sd, b in ((1, 4), (-1, 5)):
        q = Part().merge(A, Matrix.Translation((sd * .095, 0, 0)) @ Matrix.Rotation(sd * .10, 4, 'Y')); q.bone = {i: b for i in range(len(q.v))}; P.merge(q)
    return P


if __name__ == '__main__':
    pk = Pack('people', soft=True); L = (0, 1, 2)
    B = lambda f, ang=50, ao=.75, d=.09, occ=None: [bake(f(l), angle=ang, ao=ao if l < 2 else None, ao_dist=d, rays=(28, 16, 8)[l], occluders=[occ(l)] if occ and l == 0 else None) for l in L]
    for sex in 'mf':
        H = Head(sex)
        def head(l): P = Part(); H.mesh(P, l); H.face(P, l); return P
        pk.add(f'head.{sex}', B(head, 60, .9, .035))
        for st in ('short', 'long', 'bun', 'cap'): pk.add(f'hair.{st}.{sex}', B(lambda l: hair(H, st, l), 60, .8, .04))
        for h in ('cap', 'hardhat', 'akubra', 'helmet', 'combat'): pk.add(f'hat.{h}.{sex}', B(lambda l: hats(H, h, l), 50, .6, .06))
        for k in ('tee', 'polo', 'uniform', 'shirt', 'vest', 'suit', 'hoodie', 'jacket') + (('dress',) if sex == 'f' else ()): pk.add(f'top.{k}.{sex}', B(lambda l: tops(sex, k, l)))
        if sex == 'f': pk.add('bottom.legs.f', B(lambda l: bottoms(sex, 'legs', l)))
        for k in ('pants', 'shorts'): pk.add(f'bottom.{k}.{sex}', B(lambda l: bottoms(sex, k, l)))
        pk.add(f'belt.plain.{sex}', B(lambda l: belt(sex, l), 35)); pk.add(f'belt.kit.{sex}', B(lambda l: belt(sex, l, True), 35)); pk.add(f'arms.{sex}', B(lambda l: arms(sex, l), 70, .7, .03))
    HERO = True; ARM_X['m'] = .250; H = Head('m')   # Harmz
    def hhead(l): P = Part(); H.mesh(P, l); H.face(P, l); beard(H, P, l); return P
    def harms(l):
        P = arms('m', l)
        if l < 2: P.lathe([(.0385, -.004), (.0425, -.0042), (.0425, .0042), (.0385, .004), (.0385, -.004)], (-ARM_X['m'], .982, .002), '#c9cdd0@steel', (22, 12)[l], caps=False, bone=3, m=None)   # kara
        return P
    pk.add('head.h', B(hhead, 60, .9, .035)); pk.add('hair.patka.h', B(lambda l: patka(H, l), 60, .8, .05)); pk.add('arms.h', B(harms, 70, .7, .03)); pk.add('belt.plain.h', B(lambda l: belt('m', l), 35))
    for k in ('tee', 'polo', 'shirt'): pk.add(f'top.{k}.h', B(lambda l: tops('m', k, l)))
    for k in ('pants', 'shorts'): pk.add(f'bottom.{k}.h', B(lambda l: bottoms('m', k, l)))
    HERO = False; ARM_X['m'] = .235
    HERO = True; ARM_X['m'] = .250; H = Head('m', 'p')   # Prabh: broad shoulders, his own head
    def phead(l): P = Part(); H.mesh(P, l); H.face(P, l); return P
    pk.add('head.p', B(phead, 60, .9, .035)); pk.add('hair.fade.p', B(lambda l: crew_hair(H, 'fade', l), 115, .8, .04)); pk.add('hair.cap.p', B(lambda l: hair(H, 'cap', l), 60, .8, .04)); pk.add('hat.cap.p', B(lambda l: hats(H, 'cap', l), 50, .6, .06))
    pk.add('face.goatee.p', B(lambda l: goatee(H, l), 60, .8, .02)); pk.add('face.shades.p', B(lambda l: shades(H, l), 40, .6, .02)); pk.add('extra.watch.p', B(watch, 40, .6, .02)); pk.add('extra.apron.p', B(apron, 50)); pk.add('arms.p', B(lambda l: arms('m', l), 70, .7, .03)); pk.add('belt.plain.p', B(lambda l: belt('m', l), 35)); pk.add('bottom.pants.p', B(lambda l: bottoms('m', 'pants', l)))
    for k in ('suit', 'shirt', 'polo', 'jacket'): pk.add(f'top.{k}.p', B(lambda l: tops('m', k, l)))
    HERO = False; ARM_X['m'] = .235; H = Head('m')   # Linky, Haider, the hired men
    pk.add('hair.swept.m', B(lambda l: hair(H, 'swept', l), 80, .8, .04))
    for st in ('fade', 'curls'): pk.add(f'hair.{st}.m', B(lambda l: crew_hair(H, st, l), 115, .8, .04))
    def full(l): P = Part(); beard(H, P, l); return P
    pk.add('face.beard.m', B(full, 60, .8, .02)); pk.add('face.shades.m', B(lambda l: shades(H, l), 40, .6, .02)); pk.add('top.bigtee.m', B(lambda l: tops('m', 'bigtee', l)))
    HQ = Head('m', 'q')   # Haider
    def qhead(l): P = Part(); HQ.mesh(P, l); HQ.face(P, l); return P
    pk.add('head.q', B(qhead, 60, .9, .035)); pk.add('hair.fringe.m', B(lambda l: fringe(HQ, l), 70, .8, .04)); pk.add('top.puffer.m', B(lambda l: tops('m', 'puffer', l), 60))
    for k in ('sneaker', 'boot', 'dress'): pk.add(f'feet.{k}', B(lambda l: shoes(k, l), 45, .7, .06))
    pk.save()
