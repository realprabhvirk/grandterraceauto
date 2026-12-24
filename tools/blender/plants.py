"""Plants: gums, shade trees, Norfolk pines, palms, shrubs, strappy garden plants, crops.

  blender -b --factory-startup --python tools/blender/plants.py
Crowns are real leaves over a lumpy core. Leaf normals follow the crown, so a tree is lit as one soft volume.
Slots `paint` / `paintb` take the per-plant tint in the game; surf.z is how far the wind may move a vertex.
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import noise

LEAF, LEAFB, BARK = 'paint@foliage', 'paintb@foliage', 'trunk@bark'


def put(P, verts, faces, slot, nrm, shade, sway, smooth_=True):
    o = len(P.v); P.add(verts, faces, slot, smooth_, sway)
    for i in range(len(verts)): P.nrm[o + i] = nrm[i] if isinstance(nrm, list) else nrm; P.shade[o + i] = shade[i] if isinstance(shade, list) else shade


def leaf(P, at, tip, n, ln, w, slot, shade, sway, fold=.25, both=False, light=None):
    """Folded leaf: base, two shoulders, tip. n faces outward; light is the shading normal."""
    t = tip.normalized(); s = n.cross(t).normalized(); up = t.cross(s)
    a = at; b = at + t * ln * .45 + s * w * .5 + up * w * fold; c = at + t * ln; d = at + t * ln * .45 - s * w * .5 + up * w * fold
    L = (light or n); sh = [shade * .8, shade, min(1, shade * 1.08), shade]
    put(P, [a, d, c, b], [(0, 1, 2), (0, 2, 3)] if up.dot(n) > 0 else [(0, 2, 1), (0, 3, 2)], slot, L, sh, [sway * .7, sway, sway * 1.25, sway])
    if both: put(P, [a, d, c, b], [(0, 2, 1), (0, 3, 2)] if up.dot(n) > 0 else [(0, 1, 2), (0, 2, 3)], slot, (L + Vector((0, -.6, 0))).normalized(), [q * .8 for q in sh], [sway * .7, sway, sway * 1.25, sway])


def crown(P, lumps, rng, count, ln, w, droop=.35, core=.86, seg=(14, 9), sway=70, mid=None, gap=.92, slots=(LEAF, LEAFB)):
    """Leaves over the union of ellipsoid lumps [(centre, (rx, ry, rz))]."""
    C = mid or sum((Vector(c) for c, _ in lumps), Vector()) / len(lumps); y0 = min(c[1] - r[1] for c, r in lumps); y1 = max(c[1] + r[1] for c, r in lumps)
    def inside(p, skip): return any(i != skip and ((p.x - c[0]) / r[0]) ** 2 + ((p.y - c[1]) / r[1]) ** 2 + ((p.z - c[2]) / r[2]) ** 2 < gap ** 2 for i, (c, r) in enumerate(lumps))
    def light(p, c, n): return (n * .62 + (p - C).normalized() * .5 + Vector((0, .12, 0))).normalized()
    def dark(p, n): return clamp(.50 + .30 * smooth(-.7, .7, n.y) + .24 * smooth(y0, y1, p.y), .3, 1)
    if core:
        for i, (c, r) in enumerate(lumps):
            q = Part(); q.sphere(1, (0, 0, 0), slots[0], *seg)
            vs, ns, sh, sw = [], [], [], []
            for v in q.v:
                d = Vector(v).normalized(); k = core * (1 + .16 * noise.noise(d * 2.3 + Vector((i * 7.1, 0, 0))) + .07 * noise.noise(d * 5.5 + Vector((0, i * 3.3, 0)))); p = Vector((c[0] + d.x * r[0] * k, c[1] + d.y * r[1] * k, c[2] + d.z * r[2] * k))
                vs.append(p); ns.append(light(p, c, d)); sh.append(dark(p, d) * (.72 if count else .95) * (.7 if inside(p, i) else 1)); sw.append(sway * .7)
            put(P, vs, q.f, q.s, ns, sh, sw)
    area = [(r[0] * r[1] + r[1] * r[2] + r[0] * r[2]) for _, r in lumps]; tot = sum(area) or 1
    for i, (c, r) in enumerate(lumps):
        n = int(count * area[i] / tot)
        for k in range(n):
            y = 1 - 2 * (k + .5) / n; a = k * 2.399963 + i; q = math.sqrt(1 - y * y); d = Vector((q * math.cos(a), y, q * math.sin(a))); d = (d + Vector((rng.gauss(0, .09), rng.gauss(0, .09), rng.gauss(0, .09)))).normalized()
            m = rng.uniform(.90, 1.09); p = Vector((c[0] + d.x * r[0] * m, c[1] + d.y * r[1] * m, c[2] + d.z * r[2] * m))
            if inside(p, i): continue
            nrm = (d + Vector((rng.gauss(0, .3), rng.gauss(0, .3), rng.gauss(0, .3)))).normalized(); tan = Vector((rng.gauss(0, 1), rng.gauss(0, 1) - droop * 3, rng.gauss(0, 1))); tan = (tan - nrm * tan.dot(nrm)).normalized() + d * .35
            s = rng.uniform(.75, 1.25); leaf(P, p - tan.normalized() * ln * s * .4, tan, nrm, ln * s, w * s, slots[1] if rng.random() < .42 else slots[0], dark(p, d) * rng.uniform(.86, 1.06) * lerp(.68, 1, (m - .90) / .19), sway * rng.uniform(.8, 1.3), light=light(p, c, (d + nrm * .35).normalized()))


def limb(P, pts, r, seg, slot=BARK, sway=None, wob=.06, seed=0):
    q = Part(); q.tube(pts, r, slot, seg, sway=None); q.v = [tuple(Vector(v) + Vector((noise.noise(Vector(v) * 2.3 + Vector((seed, 0, 0))), 0, noise.noise(Vector(v) * 2.3 + Vector((0, seed, 5))))) * wob) for v in q.v]
    if sway: q.sway = {i: sway * smooth(2.0, 5.5, v[1]) for i, v in enumerate(q.v)}
    P.merge(q)


def bend(a, b, n, sag=0.0, out=0.0):
    a, b = Vector(a), Vector(b); d = b - a
    return [a + d * t + Vector((0, sag * math.sin(t * math.pi), 0)) + Vector((d.x, 0, d.z)) * out * math.sin(t * math.pi) for t in (i / (n - 1) for i in range(n))]


def trunk(P, pts, r0, r1, seg, lod, flare=1.55, wob=.05, seed=0, sway=None):
    n = len(pts); rad = [lerp(r0, r1, i / (n - 1)) * (lerp(flare, 1, smooth(0, .22, i / (n - 1)))) for i in range(n)]
    limb(P, pts, rad, seg, wob=wob, seed=seed, sway=sway)


D = (0, 1, 2)
def tree_shade(l, seed=1, street=False, s=1.0):
    """Broad shade tree (crown radius ~2.4, height ~5.9)."""
    P, rng = Part(), random.Random(seed); fork = 2.5 if street else 2.0
    lumps = [((0, 4.3, 0), (1.75, 1.35, 1.75)), ((1.15, 3.75, .55), (1.25, .95, 1.2)), ((-1.05, 3.9, -.45), (1.3, 1.0, 1.2)), ((.25, 3.75, -1.2), (1.15, .9, 1.1)), ((-.45, 3.8, 1.15), (1.2, .95, 1.15)), ((.2, 5.1, .1), (1.15, .85, 1.1))]
    if street: lumps = [((x * .72, y + .35, z * .72), (a * .86, b * .98, c * .86)) for (x, y, z), (a, b, c) in lumps]
    if l == 2: lumps = [lumps[0]] + lumps[1:5:2] + lumps[5:]
    sg = (12, 7, 5)[l]; trunk(P, bend((0, -.15, 0), (.05, fork, .03), (8, 4, 2)[l]), .20 if not street else .13, .15 if not street else .10, sg, l, seed=seed)
    if l < 2:
        for k, (c, r) in enumerate(lumps): limb(P, bend((.05, fork - .12, .03), (c[0] * .85, c[1] - r[1] * .25, c[2] * .85), (6, 3)[l], -.18), [lerp(.105, .035, q / (5, 2)[l]) for q in range((6, 3)[l])], (7, 4)[l], sway=40, wob=.04, seed=k * 3)
    else: trunk(P, [(.05, fork, .03), (0, 4, 0)], .14, .08, 4, l, 1, 0)
    crown(P, lumps, rng, (2700, 480, 0)[l], (.33, .72, 1)[l], (.20, .46, 1)[l], seg=((12, 8), (8, 6), (7, 5))[l], core=(.82, .88, 1.04)[l])
    return P


def tree_gum(l, seed=3):
    """Eucalypt: pale limbs, open drooping clumps, height ~9."""
    P, rng = Part(), random.Random(seed); top = (.35, 5.0, -.15); sg = (12, 7, 5)[l]
    pts = [(0, -.2, 0), (.05, 1.0, .02), (.16, 2.2, -.03), (.22, 3.4, -.1), top]; f = [curve([(p[1], p[a]) for p in pts]) for a in (0, 2)]; n = (12, 5, 3)[l]
    trunk(P, [(f[0](y), y, f[1](y)) for y in (lerp(-.2, 5.0, i / (n - 1)) for i in range(n))], .235, .13, sg, l, 1.45, .06, seed)
    L = [((.45, 8.0, -.2), (1.45, .85, 1.35)), ((1.95, 6.7, .7), (1.35, .75, 1.2)), ((-1.55, 7.0, .35), (1.4, .8, 1.25)), ((.35, 6.4, -1.75), (1.25, .72, 1.2)), ((-.5, 6.2, 1.65), (1.2, .7, 1.15)), ((1.3, 8.6, -.75), (1.0, .62, .95)), ((-.6, 8.75, .5), (1.05, .62, 1.0)), ((-1.9, 5.6, -.95), (.95, .55, .9)), ((2.25, 5.5, -.7), (.85, .5, .85))]
    if l == 2: L = L[:7]
    for k, (c, r) in enumerate(L):
        y = clamp(c[1] - 2.6, 2.9, 4.95); a = (f[0](y), y, f[1](y)); m = (8, 4, 2)[l]
        if l < 2 or k < 5: limb(P, bend(a, (c[0], c[1] - .1, c[2]), m, -.35, .12) if m > 2 else [a, c], [lerp(.105, .03, q / (m - 1)) for q in range(m)], (7, 4, 3)[l], sway=45, wob=(.07, .05, 0)[l], seed=k * 5)
        if l == 0:
            for j in range(3):
                t = rng.uniform(.5, .8); s = Vector(a).lerp(Vector(c), t); e = Vector(c) + Vector((rng.uniform(-.8, .8) * r[0], rng.uniform(-.1, .3), rng.uniform(-.8, .8) * r[2])); limb(P, bend(s, e, 4, .1), [.035, .028, .02, .012], 4, sway=60, wob=.03, seed=j)
    crown(P, L, rng, (2900, 560, 0)[l], (.46, .90, 1)[l], (.15, .38, 1)[l], droop=1.0, core=(.66, .78, .98)[l], seg=((12, 8), (8, 5), (6, 4))[l], sway=95, gap=.85)
    return P


def tree_pine(l, seed=5):
    """Norfolk Island pine: whorls of flat, slightly rising branches, height ~7.5."""
    P, rng = Part(), random.Random(seed); H = 7.4; tiers = (15, 11, 7)[l]
    trunk(P, bend((0, -.15, 0), (0, H, 0), (10, 5, 2)[l]), .17, .02, (10, 6, 4)[l], l, 1.4, .02)
    for t in range(tiers):
        u = t / (tiers - 1); y = lerp(1.05, H - .35, u ** .93); R = lerp(1.95, .22, u ** 1.05) * (1 if t % 2 else .93); m = (8, 7, 6)[l] if u < .8 else 5; a0 = t * .7
        for k in range(m):
            a = a0 + 2 * math.pi * k / m + rng.uniform(-.09, .09); d = Vector((math.sin(a), 0, math.cos(a))); s = Vector((d.z, 0, -d.x)); ln = R * rng.uniform(.9, 1.06); up = lerp(-.05, .5, u)
            pos = lambda q: Vector((0, y, 0)) + d * ln * q + Vector((0, ln * (up * q - .16 * math.sin(q * math.pi) + .10 * q * q), 0))
            sw = 25 + 60 * u; sh = lerp(.62, 1, u) ; N = lambda q, side: (Vector((0, .75, 0)) + d * .55 + s * side * .25).normalized()
            if l < 2:
                j = (9, 4)[l]
                for i in range(j):
                    q0, q1 = lerp(.12, .92, i / j), lerp(.12, .92, i / j) + (.20, .34)[l]; w = ln * .30 * math.sin(clamp(.25 + q0 * .8) * math.pi) ** .7 + .05
                    for side in (1, -1):
                        b, e = pos(q0), pos(min(1.02, q1)); o = (b + e) / 2 + s * side * w + Vector((0, -.05 * ln, 0)) + d * w * .45
                        S = sh * lerp(.55, 1, q0); V = [b, o, e]; slot = LEAFB if (i + k) % 3 == 0 else LEAF
                        put(P, V, [(0, 1, 2) if side > 0 else (0, 2, 1)], slot, N(q0, side), [S * .75, S, S * .9], [sw * q0, sw * q1, sw * q1]); put(P, V, [(0, 2, 1) if side > 0 else (0, 1, 2)], slot, (N(q0, side) * .5 + Vector((0, -.5, 0)) + d * .5).normalized(), [S * .5, S * .62, S * .55], [sw * q0, sw * q1, sw * q1])
            else:
                V = [pos(.05), pos(.55) + s * ln * .33, pos(1.03), pos(.55) - s * ln * .33]
                put(P, V, [(0, 1, 2), (0, 2, 3)], LEAF, N(.5, 0), [sh * .6, sh * .9, sh, sh * .9], sw); put(P, V, [(0, 2, 1), (0, 3, 2)], LEAF, (d * .7 + Vector((0, -.3, 0))).normalized(), [sh * .45, sh * .6, sh * .7, sh * .6], sw)
    return P


def tree_palm(l, seed=8):
    """Leaning coconut-style palm, height ~7.5."""
    P, rng = Part(), random.Random(seed); H = 6.6; n = (26, 9, 4)[l]; c = lambda t: Vector((1.0 * t ** 2.1, H * t, .15 * math.sin(t * 2.6)))
    rad = [lerp(.17, .115, i / (n - 1)) * (1.45 if i == 0 else 1.12 if i == 1 else 1) * (1 + (.07 if i % 2 and l == 0 else 0)) for i in range(n)]
    P.tube([c(i / (n - 1)) - Vector((0, .15 if i == 0 else 0, 0)) for i in range(n)], rad, BARK, (12, 7, 5)[l]); P.sway = {i: 55 * smooth(1, 7, v[1]) for i, v in enumerate(P.v)}
    T = c(1); shaft = Part(); shaft.lathe([(.12, -.05), (.15, .15), (.13, .45), (.05, .75)], T, '#8aa35a@foliage', (10, 6, 4)[l], sway=60); P.merge(shaft)
    if l < 2:
        for k in range(5): a = k * 1.3; P.sphere(.12, T + Vector((math.sin(a) * .2, .05, math.cos(a) * .2)), '#6d5a34@bark', (8, 5)[l], (6, 4)[l], (1, 1.15, 1), sway=60)
    fr = (19, 15, 11)[l]
    for f in range(fr):
        a = f * 2.399963; el = lerp(1.15, -.25, (f + .5) / fr) + rng.uniform(-.08, .08); ln = rng.uniform(2.7, 3.2) * lerp(.82, 1, f / fr); d = Vector((math.sin(a), 0, math.cos(a))); s = Vector((d.z, 0, -d.x)); m = (15, 7, 4)[l]
        pos = lambda q: T + Vector((0, .35, 0)) + d * ln * (math.cos(el) * q + .10 * q) + Vector((0, ln * (math.sin(el) * q - (.50 + .25 * math.cos(el)) * q * q), 0))
        if l == 0: P.tube([pos(q / 7) for q in range(8)], [lerp(.028, .006, q / 7) for q in range(8)], '#9fae5c@foliage', 4, sway=[60 + 60 * (i // 4) / 7 for i in range(32)])
        for i in range(m):
            q0 = lerp(.10, .96, i / m); q1 = q0 + (.92 / m) * (.72, .95, 1.0)[l]; b0, b1 = pos(q0), pos(min(1.0, q1)); t = (b1 - b0).normalized(); up = s.cross(t); up = up if up.y > 0 else -up; w = .62 * math.sin(clamp(.10 + q0 * .86) * math.pi) ** .6
            for side in (1, -1):
                o = (b0 + b1) / 2 + s * side * w + t * w * .55 - up * w * (.38 + .25 * q0) - Vector((0, .12 * w, 0)); sw = 60 + 70 * q0; N = (up * .8 + s * side * .35).normalized(); S = lerp(.62, 1, q0) * lerp(1, .82, f / fr); V = [b0, o, b1]; sl = LEAFB if f % 3 == 0 else LEAF
                good = (o - b0).cross(b1 - b0).dot(up) > 0
                put(P, V, [(0, 1, 2) if good else (0, 2, 1)], sl, N, [S * .8, S, S * .85], sw); put(P, V, [(0, 2, 1) if good else (0, 1, 2)], sl, (N * .35 - up * .5 + d * .4).normalized(), [S * .5, S * .72, S * .55], sw)
    return P


def shrub(l, seed=11, flowers=False):
    """Unit shrub: about 1 m radius, scaled in the game."""
    P, rng = Part(), random.Random(seed); L = [((0, .72, 0), (.80, .68, .80)), ((.42, .55, .28), (.52, .48, .52)), ((-.40, .60, -.22), (.55, .50, .52)), ((.05, .50, -.46), (.50, .44, .46)), ((-.18, .52, .46), (.50, .46, .46))]
    crown(P, L, rng, (1000, 190, 0)[l], (.23, .48, 1)[l], (.14, .32, 1)[l], droop=.1, core=(.86, .90, 1.02)[l], seg=((12, 8), (8, 5), (6, 4))[l], sway=22, gap=.94, mid=Vector((0, .35, 0)))
    if flowers and l < 2:
        for k in range((46, 16)[l]):
            y = rng.uniform(-.1, 1); a = rng.uniform(0, 6.28); q = math.sqrt(max(0, 1 - y * y)); d = Vector((q * math.cos(a), y, q * math.sin(a))); c, r = L[k % 5]; p = Vector((c[0] + d.x * r[0] * 1.03, c[1] + d.y * r[1] * 1.03, c[2] + d.z * r[2] * 1.03)); flower(P, p, d, (.075, .12)[l], 'bloom@plain', l)
    return P


def flower(P, p, n, r, slot, l, eye='#f2d25a@plain'):
    t = n.orthogonal().normalized(); b = n.cross(t); m = 5 if l == 0 else 4
    for k in range(m):
        a = 2 * math.pi * k / m; d = t * math.cos(a) + b * math.sin(a); s = n.cross(d); V = [p, p + d * r * .6 + s * r * .42 + n * r * .2, p + d * r + n * r * .12, p + d * r * .6 - s * r * .42 + n * r * .2]
        put(P, V, [(0, 2, 1), (0, 3, 2)], slot, (n + Vector((0, .3, 0))).normalized(), [.7, 1, 1, 1], 24); put(P, V, [(0, 1, 2), (0, 2, 3)], slot, n, .6, 24)
    if l == 0: P.sphere(r * .2, p + n * r * .1, eye, 6, 4, sway=24)


def straps(l, count, h, w, spread, slot, seed, alt=None, arch=.55, base=.06, sway=30):
    """Strap-leaved plant (cordyline, lomandra, flax)."""
    P, rng = Part(), random.Random(seed); n = max(5, int(count * (1, .45, .22)[l])); m = (5, 3, 2)[l]; w *= (1, 1.7, 2.6)[l]
    for k in range(n):
        a = k * 2.399963 + rng.uniform(-.2, .2); el = lerp(1.5, spread, ((k + .5) / n) ** .8); ln = h * rng.uniform(.8, 1.12); d = Vector((math.sin(a), 0, math.cos(a))); s = Vector((d.z, 0, -d.x)); o = d * base * rng.uniform(.2, 1)
        c = lambda q: o + d * ln * (math.cos(el) * q + arch * .35 * q * q) + Vector((0, ln * (math.sin(el) * q - arch * .42 * q ** 2.4), 0)); V, N, S, W = [], [], [], []
        for i in range(m + 1):
            q = i / m; ww = w * math.sin(clamp(.22 + q * .78) * math.pi) ** .8 if i < m else 0; t = (c(min(1, q + .05)) - c(max(0, q - .05))).normalized(); up = s.cross(t); up = up if up.dot(Vector((0, 1, 0)) - d * .4) > 0 else -up
            for side in (-1, 1): V.append(c(q) + s * side * ww / 2 + up * ww * .12); N.append((up * .7 + d * .25 + Vector((0, .35, 0)) + s * side * .25).normalized()); S.append(lerp(.45, 1, smooth(0, .55, q))); W.append(sway * q * q)
        F = []
        for i in range(m): F.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) if i < m - 1 else (2 * i, 2 * i + 1, 2 * i + 2))
        ok = (V[1] - V[0]).cross(V[2] - V[0]).dot(N[0]) > 0; sl = alt if alt and k % 3 == 0 else slot; R = [f[::-1] for f in F]
        put(P, V, F if ok else R, sl, N, S, W); put(P, V, R if ok else F, sl, [(-v * .4 + d * .5 + Vector((0, .3, 0))).normalized() for v in N], [q * .72 for q in S], W)
    return P


def crop(kind, l):
    P, rng = Part(), random.Random(21)
    if kind == 'wheat':
        P.merge(straps(l + 1 if l < 2 else 2, 26, .85, .022, 1.05, 'crop@foliage', 4, arch=.2, base=.22, sway=45))
        for k in range((9, 5, 3)[l]):
            a = k * 2.4; b = Vector((math.sin(a) * .16, 0, math.cos(a) * .16)); e = b * 1.5 + Vector((0, rng.uniform(.9, 1.1), 0)); P.tube([b, e], .007, 'crop@foliage', 3, caps=False, sway=[0, 0, 0, 40, 40, 40]); P.sphere(.03, e + Vector((0, .06, 0)), 'ear@foliage', (5, 4, 3)[l], (4, 3, 3)[l], (1, 2.8, 1), sway=45)
    elif kind == 'maize':
        P.tube([(0, 0, 0), (.01, .6, .01), (0, 1.15, 0)], [.022, .018, .010], 'crop@foliage', (6, 4, 3)[l], sway=20)
        for k in range((9, 6, 4)[l]):
            y = lerp(.12, .95, k / (9, 6, 4)[l]); a = k * math.pi + rng.uniform(-.4, .4); q = straps((0, 1, 2)[l], 1, .62, .075, .75, 'crop@foliage', k, arch=1.15, base=0, sway=40) if False else Part(); d = Vector((math.sin(a), 0, math.cos(a))); s = Vector((d.z, 0, -d.x)); m = (5, 3, 2)[l]; V, N, F = [], [], []
            for i in range(m + 1):
                t = i / m; p = Vector((0, y, 0)) + d * .52 * t + Vector((0, .34 * t - .52 * t * t, 0)); w = .040 * math.sin(clamp(.3 + t * .7) * math.pi) ** .7
                for sd in (-1, 1): V.append(p + s * sd * w + Vector((0, w * .5, 0))); N.append((Vector((0, .8, 0)) + d * .4 + s * sd * .2).normalized())
            for i in range(m): F.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
            ok = (V[1] - V[0]).cross(V[2] - V[0]).y > 0; R = [f[::-1] for f in F]; put(P, V, F if ok else R, 'crop@foliage', N, .95, 45); put(P, V, R if ok else F, 'crop@foliage', [(n * .3 + d * .6).normalized() for n in N], .65, 45)
        if l < 2: P.sphere(.035, (.045, .62, 0), 'ear@foliage', 6, 5, (1, 3, 1), sway=20); P.tube([(0, 1.12, 0), (.03, 1.32, .02)], [.012, .004], 'ear@foliage', 4, sway=45)
    else:
        for k in range((13, 8, 5)[l]):
            a = k * 2.4; t = k / (13, 8, 5)[l]; d = Vector((math.sin(a), 0, math.cos(a))); s = Vector((d.z, 0, -d.x)); r = lerp(.34, .12, t); h = lerp(.12, .30, t); V = [Vector((0, .05 + .1 * t, 0)), d * r * .7 + s * r * .55 + Vector((0, h, 0)), d * r + Vector((0, h * lerp(.8, 1.15, t), 0)), d * r * .7 - s * r * .55 + Vector((0, h, 0))]; N = [(Vector((0, .7, 0)) - d * lerp(-.5, .3, t) + s * q * .3).normalized() for q in (0, 1, 0, -1)]
            up = (V[1] - V[0]).cross(V[2] - V[0]).y > 0; F = [(0, 1, 2), (0, 2, 3)]; R = [(0, 2, 1), (0, 3, 2)]; put(P, V, F if up else R, 'crop@foliage', N, [.5, 1, 1, 1], 8); put(P, V, R if up else F, 'crop@foliage', d, .6, 8)
        P.sphere(.13, (0, .17, 0), 'ear@foliage', (9, 6, 5)[l], (6, 4, 3)[l], (1, .85, 1))
    return P


def fruit_tree(l):
    P, rng = Part(), random.Random(31); L = [((0, 2.35, 0), (1.35, 1.0, 1.35)), ((.65, 2.15, .4), (.85, .7, .8)), ((-.6, 2.2, -.35), (.9, .72, .85)), ((0, 2.95, .1), (.8, .6, .8))]
    trunk(P, bend((0, -.1, 0), (.04, 1.5, 0), (6, 3, 2)[l]), .15, .10, (9, 6, 4)[l], l)
    if l < 2:
        for k, (c, r) in enumerate(L): limb(P, bend((.04, 1.4, 0), (c[0] * .8, c[1], c[2] * .8), (5, 3)[l], -.08), [lerp(.07, .025, q / (4, 2)[l]) for q in range((5, 3)[l])], (6, 4)[l], wob=.03, seed=k)
    crown(P, L, rng, (1500, 300, 0)[l], (.25, .52, 1)[l], (.15, .32, 1)[l], seg=((12, 8), (8, 5), (6, 4))[l], core=(.82, .88, 1.04)[l], sway=45)
    if l < 2:
        for k in range((34, 14)[l]):
            y = rng.uniform(-.85, .5); a = rng.uniform(0, 6.28); q = math.sqrt(1 - y * y); c, r = L[k % 4]; P.sphere((.075, .1)[l], (c[0] + q * math.cos(a) * r[0] * 1.02, c[1] + y * r[1] * 1.02, c[2] + q * math.sin(a) * r[2] * 1.02), 'fruit@plain', (8, 5)[l], (6, 4)[l], sway=45)
    return P


def blades(P, rng, count, R, h, w, slots, l, sway=40):
    """Loose grass over a disc of radius R: bent blades standing anywhere in it."""
    for k in range(count):
        a = rng.uniform(0, 6.283); r = R * math.sqrt(rng.random()); o = Vector((math.cos(a) * r, 0, math.sin(a) * r)); b = rng.uniform(0, 6.283); d = Vector((math.sin(b), 0, math.cos(b))); s = Vector((d.z, 0, -d.x)); ln = h * rng.uniform(.6, 1.15); lean = rng.uniform(.15, .55)
        p1 = o + Vector((0, ln * .6, 0)) + d * ln * lean * .3; p2 = o + Vector((0, ln, 0)) + d * ln * lean; V = [o - s * w * .5, o + s * w * .5, p1 + s * w * .42, p1 - s * w * .42, p2]; n = (Vector((0, .9, 0)) + d * .35).normalized(); sl = slots[k % len(slots)]
        F = [(0, 1, 2, 3), (3, 2, 4)]; put(P, V, F, sl, n, [.45, .45, .85, .85, 1], [0, 0, sway * .4, sway * .4, sway]); put(P, V, [f[::-1] for f in F], sl, n, [.4, .4, .75, .75, .9], [0, 0, sway * .4, sway * .4, sway])
def meadow(l, kind):
    """Patch of wild meadow about 3 m across. flowers: petals take the tint, so one model is every colour."""
    P, rng = Part(), random.Random(41 if kind == 'flowers' else 42); G1, G2, G3 = '#6d9440@foliage', '#86a54a@foliage', '#a8a35a@foliage'; R = 1.55
    if kind == 'flowers':
        blades(P, rng, (64, 22, 7)[l], R, .34, (.022, .045, .12)[l], (G1, G2, G1), l)
        for k in range((46, 30, 18)[l]):
            a = k * 2.399963; r = R * math.sqrt((k + .5) / (46, 30, 18)[l]) * rng.uniform(.85, 1.1); h = rng.uniform(.30, .56); lean = Vector((rng.uniform(-.06, .06), h, rng.uniform(-.06, .06))); o = Vector((math.cos(a) * r, 0, math.sin(a) * r)); n = Vector((rng.uniform(-.3, .3), 1, rng.uniform(-.3, .3))).normalized(); q = (.078, .105, .17)[l] * rng.uniform(.8, 1.25)
            if l == 0: P.tube([o, o + lean], .004, G1, 3, caps=False, sway=[0, 0, 0, 40, 40, 40]); flower(P, o + lean, n, q, 'paint@plain', 0)
            elif l == 1: flower(P, o + lean, n, q, 'paint@plain', 1)
            else: t = n.orthogonal().normalized() * q; b = n.cross(t); put(P, [o + lean - t - b * .6, o + lean + t - b * .6, o + lean + b * 1.1], [(0, 1, 2)], 'paint@plain', n, .95, 40); put(P, [o + lean - t - b * .6, o + lean + t - b * .6, o + lean + b * 1.1], [(0, 2, 1)], 'paint@plain', n, .8, 40)
    else:
        blades(P, rng, (90, 32, 10)[l], R, .72, (.024, .05, .13)[l], (G2, G3, G1), l, 60)
        for k in range((18, 8, 0)[l]): a = k * 2.4; r = R * math.sqrt((k + .5) / 18); o = Vector((math.cos(a) * r, 0, math.sin(a) * r)); t = o + Vector((rng.uniform(-.1, .1), rng.uniform(.7, .95), rng.uniform(-.1, .1))); P.tube([o, t], (.004, .007)[l], G3, 3, caps=False, sway=[0, 0, 0, 60, 60, 60]); P.sphere(.018, t, '#c2ad6a@foliage', 5, 3, (1, 3.4, 1), sway=60)
    return P
def hedge(l):
    """2 m of clipped hedge, .7 wide, 1 m high, along x."""
    P, rng = Part(), random.Random(19); b = P.box((2.02, .92 if l else .86, .64 if l else .58), (0, .48, 0), 'paint@foliage', 0 if l == 2 else .06, 1)
    if l < 2:
        n = (460, 110)[l]
        for k in range(n):
            f = rng.random(); x = rng.uniform(-1.0, 1.0); g = (0, 0, 1) if f < .34 else (0, 0, -1) if f < .68 else (0, 1, 0); nrm = Vector(g); p = Vector((x, rng.uniform(.08, .95), .31 * g[2])) if g[2] else Vector((x, .93, rng.uniform(-.3, .3))); q = (nrm + Vector((rng.uniform(-.7, .7), rng.uniform(-.2, .9), rng.uniform(-.7, .7)))).normalized()
            leaf(P, p, q, nrm, (.10, .19)[l], (.06, .12)[l], LEAFB if k % 3 else LEAF, .95, 8)
    return P


def pit(P, l):
    """Street tree surround: iron grate, two stakes."""
    if l < 2:
        for x, z, w, d in ((0, .52, 1.1, .06), (0, -.52, 1.1, .06), (.52, 0, .06, 1.0), (-.52, 0, .06, 1.0)): P.box((w, .05, d), (x, .025, z), '#3a3a3c@steel')
        P.box((1.0, .02, 1.0), (0, .01, 0), '#4b3a2c@leaflitter')
    if l == 0:
        for sd in (1, -1): P.cyl(.025, .025, 1.6, (sd * .42, 0, 0), '#9a7650@timber', 6); P.tube([(sd * .42, 1.35, 0), (sd * .1, 1.33, .02)], (.004, .02), '#26282c@rubber', 4)
    return P


if __name__ == '__main__':
    pk = Pack('plants', soft=True)
    def B(f, ao=.45, d=.5):
        out = []
        for l in D: P = f(l); out.append(bake(P, angle=75, ao=ao if l < 2 else None, ao_dist=d, rays=12, weld=0))
        return out
    pk.add('tree.shade', B(lambda l: tree_shade(l))); pk.add('tree.street', B(lambda l: pit(tree_shade(l, 2, True), l)))
    pk.add('tree.gum', B(tree_gum)); pk.add('tree.pine', B(tree_pine)); pk.add('tree.palm', B(tree_palm)); pk.add('tree.fruit', B(fruit_tree))
    pk.add('shrub', B(lambda l: shrub(l))); pk.add('shrub.bloom', B(lambda l: shrub(l, 12, True)))
    pk.add('cordyline', B(lambda l: straps(l, 30, .8, .062, .35, 'paint@foliage', 6, 'paintb@foliage'))); pk.add('lomandra', B(lambda l: straps(l, 70, .62, .018, .55, 'paint@foliage', 7, 'paintb@foliage', arch=.9, base=.09)))
    pk.add('meadow.flowers', B(lambda l: meadow(l, 'flowers'))); pk.add('meadow.tall', B(lambda l: meadow(l, 'tall'))); pk.add('hedge', B(hedge))
    for k in ('wheat', 'maize', 'vegetables'): pk.add(f'crop.{k}', B(lambda l: crop(k, l)))
    pk.save()
