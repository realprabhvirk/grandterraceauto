"""Cow, sheep, kelpie and pet dog for movers.py. +Z forward, sole at y = 0; legs hang from the hip pivots in
src/rural/animalConfig.js (legX, leg, legZ) and src/npc/dog.js, so the body carries the shoulder and thigh."""
import math, random
from kit import *
from mathutils import noise

S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
EYE, LID = '#17120f@glass', '#2a211d@skin'


# ---- skin tools ----------------------------------------------------------------------------------------------
def fuse(P, voxel, tris, smooth_n=4, push=None):
    """Overlapping lumps -> one skin: voxel remesh, relax, optional push along the normals, reduce. -> (verts, tris)"""
    dg = lambda: bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new('o'); me.from_pydata(P.v, [], P.f); ob = bpy.data.objects.new('o', me); bpy.context.collection.objects.link(ob)
    m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m = ob.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth_n
    e = bpy.data.meshes.new_from_object(ob.evaluated_get(dg())); ob.modifiers.clear(); ob.data = e
    if push:
        N = [v.normal.copy() for v in e.vertices]
        for v, n in zip(e.vertices, N): v.co += n * push(v.co, n)
    n = sum(len(p.vertices) - 2 for p in e.polygons); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / max(n, 1)); m.use_symmetry = push is None; m.symmetry_axis = 'X'
    r = ob.evaluated_get(dg()).data; r.calc_loop_triangles(); V = [v.co.copy() for v in r.vertices]; F = [tuple(t.vertices) for t in r.loop_triangles]
    bpy.data.objects.remove(ob); return V, F
def cut(V, F, f):
    """Split triangles along f = 0, so a coat marking gets a clean edge whatever the mesh underneath."""
    val = [f(v) for v in V]; new, mid = [], {}
    def at_(a, b):
        k = (min(a, b), max(a, b))
        if k not in mid: t = val[a] / (val[a] - val[b]); mid[k] = len(V); V.append(V[a].lerp(V[b], max(.04, min(.96, t)))); val.append(0.0)
        return mid[k]
    for t in F:
        s = [val[i] > 0 for i in t]
        if all(s) or not any(s): new.append(t); continue
        k = next(i for i in range(3) if s[i] != s[(i + 1) % 3] and s[i] != s[(i + 2) % 3]); a, b, c = t[k], t[(k + 1) % 3], t[(k + 2) % 3]; p, q = at_(a, b), at_(a, c); new += [(a, p, q), (p, b, c), (p, c, q)]
    return V, new
def refine(V, F, f, size, passes=6):
    """Halve the long edges of every triangle the line f = 0 runs through, so the cut follows the pattern, not the mesh."""
    for _ in range(passes):
        val = [f(v) for v in V]; mark = {}; key = lambda a, b: (min(a, b), max(a, b))
        for t in F:
            c = f((V[t[0]] + V[t[1]] + V[t[2]]) / 3) > 0
            if all((val[i] > 0) == c for i in t): continue
            for i in range(3):
                a, b = t[i], t[(i + 1) % 3]
                if (V[a] - V[b]).length > size: mark[key(a, b)] = None
        if not mark: break
        for a, b in mark: mark[(a, b)] = len(V); V.append((V[a] + V[b]) / 2)
        new = []
        for t in F:
            m = [mark.get(key(t[i], t[(i + 1) % 3])) for i in range(3)]; n = sum(x is not None for x in m)
            if n == 0: new.append(t); continue
            if n == 3: a, b, c = t; new += [(a, m[0], m[2]), (m[0], b, m[1]), (m[2], m[1], c), (m[0], m[1], m[2])]; continue
            k = next(i for i in range(3) if (m[i] is not None if n == 1 else m[i] is None)); a, b, c = t[k], t[(k + 1) % 3], t[(k + 2) % 3]
            if n == 1: q = m[k]; new += [(a, q, c), (q, b, c)]
            else: p, q = m[(k + 1) % 3], m[(k + 2) % 3]; new += [(a, b, p), (a, p, q), (q, p, c)]
        F = new
    return V, F
def skin(V, F, fields, slot, size=None):
    """fields: marking functions; slot(signs tuple) -> slot name."""
    for f in fields:
        if size: V, F = refine(V, F, f, size)
        V, F = cut(V, F, f)
    Q = Part(); Q.add([v[:] for v in V], F, [slot(tuple(f((V[a] + V[b] + V[c]) / 3) > 0 for f in fields)) for a, b, c in F], True); return Q
def both(P, pts, r, seg=14, s='a'):
    for k in (1, -1): P.tube([(x * k, y, z) for x, y, z in pts], r, s, seg, up=(0, 0, 1))
def lump(P, x, y, z, rx, ry, rz, pair=False):
    for k in ((1, -1) if pair else (1,)): P.sphere(1, (x * k, y, z), 'a', 16, 11, (rx, ry, rz))
def eye(Q, x, y, z, r, L, lid=LID, tilt=.25):
    """Glassy ball sunk under an upper and a lower lid."""
    for k in (-1, 1):
        Q.sphere(r, (k * x, y, z), EYE, S(L, 12, 7, 5), S(L, 8, 5, 3))
        if L == 0:
            for up in (1, -1): Q.tube([(k * (x + r * (.30 + .72 * math.sin(a))), y + up * r * .74 * math.sin(a), z + r * 1.10 * math.cos(a) + up * r * tilt * .2) for a in [math.pi * i / 6 for i in range(7)]], [r * .10, r * .26, r * .34, r * .36, r * .34, r * .26, r * .10], lid, 6)
def ear(Q, root, tip, up, w, depth, outer, inner, L, fold=0.0):
    """Leaf-shaped cupped ear, both sides."""
    n, m = S(L, 9, 6, 3), S(L, 6, 4, 2); a, b, u = Vector(root), Vector(tip), Vector(up).normalized(); d = b - a; front = d.cross(u).normalized()
    if front.z < 0: front = -front
    for k in (-1, 1):
        rows = []
        for i in range(n + 1):
            t = i / n; wd = w * (math.sin(math.pi * (t * .86 + .14)) ** .75) * (1 - .15 * t) + .002; c = a + d * t + u * fold * math.sin(math.pi * t / 1.0) * t
            rows.append([(c + u * wd * (j / m * 2 - 1) - front * depth * (1 - (j / m * 2 - 1) ** 2) * math.sin(math.pi * min(1, t + .15))) for j in range(m + 1)])
        R1 = [[(p.x * k, p.y, p.z) for p in r] for r in rows]; R2 = [[(p.x * k, p.y, p.z - .006) for p in r] for r in rows]
        up_ = lambda R: (Vector(R[0][1]) - Vector(R[0][0])).cross(Vector(R[1][0]) - Vector(R[0][0])).z
        for R_, sl, want in ((R1, inner, 1), (R2, outer, -1)):
            I = m + 1; V = [p for r in R_ for p in r]; good = sum((Vector(R_[j][1]) - Vector(R_[j][0])).cross(Vector(R_[j + 1][0]) - Vector(R_[j][0])).z for j in range(n)) * want > 0
            F = [(j * I + i, j * I + i + 1, (j + 1) * I + i + 1, (j + 1) * I + i) for j in range(n) for i in range(m)]; Q.add(V, F if good else [f[::-1] for f in F], sl, True)
def catmull(pts, k):
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for j in range(k): t = j / k; out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3)))
    return out + [pts[-1]]
def limb(P, rows, slot, L, marks=None):
    """rows: (y, z, half width, half depth), top to bottom; marks(y) -> slot for a change of colour."""
    q = catmull(rows, S(L, 3, 1, 1)); q = q if L < 2 else rows[::2] + ([rows[-1]] if len(rows) % 2 == 0 else [])
    n = S(L, 16, 9, 5); V = [(rx * math.cos(a), y, z + rz * math.sin(a)) for y, z, rx, rz in q for a in [2 * math.pi * i / n for i in range(n)]]; F, C = [], []
    for j in range(len(q) - 1):
        for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; F.append((a, b, b + n, a + n)); C.append((marks or (lambda y: slot))((q[j][0] + q[j + 1][0]) / 2))
    P.add(V, F, C, True); P.add(V[:n], [tuple(range(n))[::-1]], slot, True); P.add(V[-n:], [tuple(range(n))], C[-1], True)
def cloven(P, y0, y1, z, w, d, slot, L):
    """Two-toed hoof from y0 down to y1."""
    if L == 2: P.tube([(0, y0, z), (0, y1, z + d * .1)], [(w * .8, d * .8), (w, d)], slot, 6, up=(0, 0, 1)); return
    n = S(L, 12, 7)
    for s in (-1, 1): P.tube([(s * w * .42, y0 + .004, z - d * .05), (s * w * .46, lerp(y0, y1, .5), z), (s * w * .50, y1, z + d * .06)], [(w * .40, d * .78), (w * .47, d * .92), (w * .49, d)], slot, n, up=(0, 0, 1))
    if L == 0: [P.sphere(1, (s * w * .45, y0 + (y0 - y1) * .55, z - d * .85), slot, 8, 6, (w * .26, w * .30, w * .24)) for s in (-1, 1)]


# ---- cow -----------------------------------------------------------------------------------------------------
def cow(L):
    P = Part()
    P.tube([(0, 1.17, -1.03), (0, 1.17, -.90), (0, 1.13, -.62), (0, 1.07, -.25), (0, 1.045, .12), (0, 1.08, .48), (0, 1.15, .74), (0, 1.17, .90)], [(.15, .17), (.27, .25), (.33, .30), (.40, .365), (.405, .375), (.34, .35), (.25, .30), (.13, .19)], 'a', 24)
    P.tube([(0, 1.40, -1.02), (0, 1.425, -.72), (0, 1.40, -.30), (0, 1.39, .20), (0, 1.425, .62), (0, 1.42, .84)], [(.05, .05), (.10, .05), (.085, .045), (.085, .045), (.075, .06), (.05, .06)], 'a', 12)   # spine, withers
    lump(P, .205, 1.335, -.70, .115, .072, .15, True); lump(P, .105, 1.335, -.99, .06, .06, .07, True)                # hook and pin bones
    both(P, [(.13, 1.30, .60), (.225, 1.10, .72), (.280, .90, .725), (.298, .78, .705), (.30, .68, .70)], [(.12, .17), (.125, .185), (.100, .150), (.080, .118), (.050, .08)])          # shoulder
    both(P, [(.15, 1.26, -.78), (.235, 1.06, -.83), (.284, .90, -.785), (.298, .78, -.74), (.30, .68, -.725)], [(.155, .22), (.145, .235), (.118, .19), (.086, .143), (.050, .09)])      # thigh
    P.tube([(0, 1.24, .78), (0, 1.05, .85), (0, .90, .85), (0, .80, .74), (0, .76, .55)], [(.16, .17), (.175, .165), (.150, .130), (.12, .11), (.10, .08)], 'a', 18)                # chest and brisket
    P.tube([(0, 1.20, .62), (0, 1.29, .84), (0, 1.415, 1.01), (0, 1.475, 1.09)], [(.20, .30), (.155, .235), (.118, .16), (.10, .11)], 'a', 18); P.tube([(0, .90, .88), (0, 1.03, .96), (0, 1.17, 1.02), (0, 1.29, 1.09)], [(.05, .06), (.048, .10), (.045, .10), (.04, .06)], 'a', 12)     # neck, dewlap
    P.tube([(0, 1.545, 1.045), (0, 1.505, 1.10), (0, 1.445, 1.19), (0, 1.36, 1.30), (0, 1.275, 1.405), (0, 1.225, 1.47), (0, 1.21, 1.505)], [(.085, .07), (.125, .105), (.120, .125), (.088, .100), (.076, .078), (.086, .074), (.055, .045)], 'a', 20)   # skull to muzzle
    lump(P, .085, 1.36, 1.17, .045, .10, .10, True); lump(P, .095, 1.485, 1.175, .035, .035, .055, True); lump(P, 0, 1.165, 1.425, .055, .032, .065)                     # cheeks, brows, chin
    lump(P, 0, .705, -.54, .165, .13, .20); lump(P, .08, .66, -.52, .075, .085, .12, True)                               # udder
    V, F = fuse(P, .019, S(L, 4600, 1100, 260), 5)
    spot = lambda c: noise.noise(Vector((c.x * 1.25 + 3.1 + (.32 if c.x > 0 else -.1), c.y * 1.3 + .2, c.z * 1.45 + 1.7))) + .22 * noise.noise(Vector((c.x * 4 + 9, c.y * 4, c.z * 4))) - .035
    head = lambda c: (c.z - 1.02) + (c.y - 1.40) * -.25
    nose = lambda c: (c.z - 1.415) - (c.y - 1.24) * .55
    blaze = lambda c: .034 + .05 * smooth(1.25, 1.42, c.z) + .03 * smooth(1.46, 1.53, c.y) - abs(c.x) if c.z > 1.05 and c.y > 1.24 else -.02
    bag = lambda c: .235 - math.sqrt((c.x * .95) ** 2 + ((c.y - .66) * 1.45) ** 2 + ((c.z + .53) * .85) ** 2)
    def slot(s):
        sp, h, n, b, u = s
        if n: return '#c99a86@skin'
        if u: return '#d3a08c@skin'
        if h: return 'cream@skin' if b else 'coat@skin'
        return 'coat@skin' if sp else 'cream@skin'
    Q = skin(V, F, [spot, head, nose, blaze, bag], slot, S(L, .042, .11, .30))
    ear(Q, (.105, 1.475, 1.055), (.325, 1.43, 1.02), (0, 1, .1), .062, .030, 'coat@skin', '#c99a86@skin', L, -.03)
    if L < 2:
        for k in (-1, 1): Q.tube([(k * .075, 1.545, 1.05), (k * .125, 1.585, 1.05), (k * .155, 1.645, 1.065), (k * .150, 1.70, 1.085)], [.028, .023, .014, .003], '#d8cdb8@plain', S(L, 10, 6)); Q.sphere(1, (k * .046, 1.242, 1.500), '#4a302a@plain', S(L, 10, 6), S(L, 7, 4), (.016, .012, .010))
    eye(Q, .108, 1.455, 1.205, .026, L)
    if L == 0:
        Q.tube([(math.sin(a) * .0755, 1.193 + .006 * math.cos(a), 1.418 + math.cos(a) * .087) for a in [lerp(-1.9, 1.9, i / 14) for i in range(15)]], .0045, '#5b3b34@plain', 5)     # mouth
        for x in (-.062, .062):
            for z in (-.60, -.45): Q.cyl(.013, .018, .065, (x, .515, z), '#d3a08c@skin', 9)
        bx(Q, .205, .262, 1.392, 1.442, 1.052, 1.058, '#e2b33a@panel'); bx(Q, -.262, -.205, 1.392, 1.442, 1.052, 1.058, '#e2b33a@panel')
    Q.tube([(0, 1.42, -1.00), (0, 1.40, -1.085), (0, 1.26, -1.125), (0, 1.0, -1.115), (0, .78, -1.10)], [(.045, .04), (.036, .036), (.026, .026), (.018, .018), (.014, .014)], 'cream@skin', S(L, 10, 6))
    rng = random.Random(7); m = S(L, 9, 4, 1)
    for i in range(m): a = 2 * math.pi * i / m; r = 0 if m == 1 else .012; w = .036 if m == 1 else .017; Q.tube([(math.cos(a) * r, .82, -1.10 + math.sin(a) * r), (math.cos(a) * r * 2.6, .66, -1.10 + math.sin(a) * r * 2.6), (math.cos(a) * r * 2.4, .52, -1.10 + math.sin(a) * r * 2.2), (math.cos(a) * r, rng.uniform(.40, .45), -1.10)], [w * .7, w * 1.1, w, .002], 'coat@carpet', S(L, 6, 5, 5))
    return Q
def cowleg(L, hind):
    P = Part()
    if hind: limb(P, [(.09, -.03, .055, .10), (.02, -.03, .088, .146), (-.09, -.052, .070, .105), (-.18, -.085, .050, .074), (-.255, -.108, .046, .068), (-.315, -.098, .041, .052), (-.42, -.075, .035, .043), (-.545, -.052, .036, .042), (-.595, -.045, .045, .050), (-.640, -.026, .041, .045)], 'cream@skin', L); cloven(P, -.632, -.70, -.012, .056, .066, '#2c2522@plain', L)
    else: limb(P, [(.09, 0, .050, .085), (.02, 0, .082, .120), (-.09, .004, .070, .094), (-.20, .012, .055, .066), (-.285, .020, .055, .060), (-.345, .014, .045, .049), (-.44, .004, .036, .041), (-.55, .002, .037, .042), (-.597, .004, .046, .050), (-.640, .020, .041, .045)], 'cream@skin', L); cloven(P, -.632, -.70, .034, .058, .068, '#2c2522@plain', L)
    return P


# ---- sheep ---------------------------------------------------------------------------------------------------
def sheep(L):
    P = Part()
    P.tube([(0, .71, -.62), (0, .73, -.50), (0, .705, -.15), (0, .69, .15), (0, .715, .40), (0, .77, .54)], [(.15, .17), (.27, .265), (.325, .295), (.33, .30), (.275, .275), (.17, .20)], 'a', 24)
    P.tube([(0, .80, .44), (0, .89, .56), (0, .94, .63)], [(.16, .20), (.125, .15), (.10, .11)], 'a', 16); lump(P, 0, .985, .625, .078, .055, .085); lump(P, 0, .60, .47, .15, .14, .13)
    both(P, [(.17, .70, .36), (.215, .50, .40), (.22, .30, .40)], [(.12, .15), (.10, .125), (.064, .072)]); both(P, [(.16, .70, -.40), (.215, .50, -.43), (.22, .29, -.41)], [(.14, .18), (.115, .155), (.066, .080)])
    def curl(c, n):   # locks of wool: raised cells with creases between
        d, _ = noise.voronoi(c * 15.0); return (.020 * (1 - min(1, d[0] * 1.45)) - .010 * (1 - smooth(0, .22, d[1] - d[0]))) * (.35 + .65 * smooth(.27, .42, c.y))
    V, F = fuse(P, .0125 if L == 0 else .02, S(L, 6400, 1200, 260), 3, curl if L < 2 else None)
    Q = skin(V, F, [], lambda s: 'cream@carpet')
    H = Part(); H.tube([(0, .925, .55), (0, .945, .64), (0, .915, .73), (0, .855, .81), (0, .805, .875), (0, .785, .905)], [(.070, .085), (.083, .078), (.071, .074), (.052, .056), (.043, .042), (.026, .024)], 'a', 16); lump(H, .052, .885, .725, .026, .055, .055, True); lump(H, .058, .965, .705, .020, .018, .035, True)
    V, F = fuse(H, .0085, S(L, 1900, 420, 90), 3); Q.merge(skin(V, F, [lambda c: c.z - .876 - (c.y - .80) * .6], lambda s: '#7a5f56@skin' if s[0] else 'coat@skin', S(L, .016, .05, .2)))
    ear(Q, (.070, .955, .635), (.225, .905, .645), (0, 1, .25), .040, .018, 'coat@skin', '#a98278@skin', L, -.02); eye(Q, .066, .925, .735, .0155, L, '#3a302b@skin')
    if L == 0:
        for k in (-1, 1): Q.sphere(1, (k * .017, .806, .905), '#2a1f1c@plain', 8, 5, (.008, .005, .006))
        Q.tube([(math.sin(a) * .036, .779, .868 + math.cos(a) * .031) for a in [lerp(-1.7, 1.7, i / 10) for i in range(11)]], .0028, '#2f2421@plain', 4); bx(Q, .150, .185, .895, .925, .672, .676, '#3f7fc0@panel')
    T = Part(); T.tube([(0, .80, -.60), (0, .72, -.69), (0, .60, -.70), (0, .50, -.685)], [(.060, .05), (.062, .05), (.052, .042), (.03, .026)], 'a', 12); V, F = fuse(T, .011, S(L, 700, 160, 40), 2, curl if L < 2 else None); Q.merge(skin(V, F, [], lambda s: 'cream@carpet')); return Q
def sheepleg(L, hind):
    P = Part()
    if hind: limb(P, [(.08, -.01, .05, .07), (0, -.012, .046, .062), (-.06, -.030, .034, .046), (-.115, -.048, .025, .037), (-.165, -.044, .022, .027), (-.235, -.030, .019, .023), (-.285, -.022, .024, .027), (-.312, -.012, .022, .025)], 'coat@skin', L); cloven(P, -.306, -.35, -.004, .031, .036, '#1f1b19@plain', L)
    else: limb(P, [(.08, 0, .046, .06), (0, 0, .043, .056), (-.06, .004, .034, .040), (-.115, .010, .029, .032), (-.165, .006, .022, .025), (-.235, .001, .019, .022), (-.285, .004, .024, .026), (-.312, .012, .022, .025)], 'coat@skin', L); cloven(P, -.306, -.35, .018, .031, .036, '#1f1b19@plain', L)
    return P


# ---- dogs ----------------------------------------------------------------------------------------------------
def dogbody(L, kelpie=True):
    P = Part(); w = 1.0 if kelpie else 1.12
    P.tube([(0, .465, -.335), (0, .460, -.27), (0, .452, -.14), (0, .430, -.01), (0, .412, .11), (0, .418, .21), (0, .455, .29), (0, .47, .325)], [(.045 * w, .05), (.078 * w, .080), (.072 * w, .078), (.080 * w, .095), (.098 * w, .128), (.096 * w, .130), (.074 * w, .100), (.045, .06)], 'a', 20)
    both(P, [(.045, .48, .19), (.080, .41, .225), (.088, .31, .22)], [(.042, .060), (.042, .060), (.028, .034)]); both(P, [(.040, .475, -.24), (.080, .40, -.235), (.088, .30, -.215)], [(.052, .080), (.046, .085), (.030, .048)])
    P.tube([(0, .455, .235), (0, .53, .305), (0, .605, .355), (0, .645, .375)], [(.070, .095), (.056, .078), (.052, .062), (.05, .05)], 'a', 16)
    P.tube([(0, .672, .325), (0, .682, .372), (0, .668, .425), (0, .640, .462), (0, .622, .505), (0, .612, .548), (0, .606, .566)], [(.045, .042), (.066, .056), (.062, .056), (.042, .040), (.032, .031), (.026, .025), (.014, .014)], 'a', 18)
    lump(P, .040, .632, .425, .026, .028, .036, True); lump(P, .032, .698, .435, .014, .012, .018, True); lump(P, 0, .592, .515, .021, .011, .042)
    V, F = fuse(P, .0085, S(L, 4600, 1000, 240), 4)
    chest = lambda c: .062 - abs(c.x) - .9 * max(0, c.y - .47) if c.z > .20 and c.y < .56 else -.02 - .1 * max(0, .2 - c.z)
    belly = lambda c: .352 + .05 * smooth(.1, -.3, c.z) - c.y
    muzz = lambda c: min(.022, c.z - .455 - (c.y - .625) * .9) if c.y > .54 else -.02
    brow = lambda c: (.0105 if kelpie else -1) - math.sqrt((abs(c.x) - .030) ** 2 + (c.y - .708) ** 2 + ((c.z - .443) * .8) ** 2)
    Q = skin(V, F, [chest, belly, muzz, brow], lambda s: 'patch@carpet' if any(s) else 'coat@carpet', S(L, .018, .05, .15))
    if kelpie: ear(Q, (.040, .715, .372), (.066, .812, .378), (1, .1, 0), .026, .010, 'coat@carpet', '#8a6a5c@skin', L)
    else:
        for k in (-1, 1): Q.tube([(k * .050, .725, .368), (k * .078, .722, .375), (k * .094, .675, .388), (k * .094, .615, .398), (k * .088, .580, .402)], [(.010, .020), (.012, .032), (.011, .037), (.010, .031), (.003, .008)], 'coat@carpet', S(L, 10, 6, 5), up=(0, 0, 1))
    Q.sphere(1, (0, .621, .570), '#16130f@glass', S(L, 12, 7, 5), S(L, 8, 5, 3), (.0175, .013, .013)); eye(Q, .0355, .680, .4495, .0105, L, '#1d1714@skin')
    if L == 0: Q.tube([(math.sin(a) * .027, .598 + .004 * abs(math.sin(a)), .522 + math.cos(a) * .040) for a in [lerp(-1.75, 1.75, i / 12) for i in range(13)]], .0022, '#1d1714@plain', 4)
    T = Matrix.Translation((0, .555, .322)) @ Matrix.Rotation(.62, 4, 'X') @ Matrix.Diagonal((1, 1, 1.30, 1)); Q.lathe([(.060, -.013), (.066, -.011), (.066, .011), (.060, .013)], slot='collar@fabric', seg=S(L, 24, 12, 7), caps=False, m=T)
    if L == 0: Q.cyl(.013, .013, .004, (0, .482, .388), '#d8b95a@steel', 14, 'z'); Q.box((.016, .020, .010), (0, .502, .388), '#c3c7c8@steel', .003)
    if kelpie: Q.merge(dogtail(L), move(0, .47, -.32) @ turn(.55, 'X'))
    return Q
def dogtail(L):
    P = Part(); P.tube([(0, 0, .035), (0, .004, -.04), (0, .016, -.12), (0, .040, -.20), (0, .072, -.265), (0, .100, -.30)], [(.020, .020), (.022, .022), (.026, .028), (.027, .032), (.018, .022), (.002, .002)], 'coat@carpet', S(L, 10, 6, 5)); return P
def dogleg(L, hind):
    P = Part(); tan = lambda y: 'patch@carpet' if y < -.15 else 'coat@carpet'
    if hind: limb(P, [(.08, 0, .030, .052), (0, -.002, .029, .050), (-.06, -.016, .023, .036), (-.12, -.042, .016, .024), (-.165, -.060, .014, .021), (-.20, -.054, .0125, .016), (-.26, -.038, .0125, .015), (-.292, -.026, .016, .018)], 'coat@carpet', L, tan); z = -.014
    else: limb(P, [(.08, -.004, .026, .038), (0, 0, .025, .034), (-.07, .002, .020, .025), (-.14, .002, .0155, .018), (-.185, .004, .0165, .018), (-.23, .001, .0135, .015), (-.27, .002, .0145, .016), (-.294, .010, .017, .019)], 'coat@carpet', L, tan); z = .020
    if L == 2: P.box((.038, .024, .058), (0, -.308, z), 'patch@carpet'); return P
    P.sphere(1, (0, -.300, z), 'patch@carpet', S(L, 12, 8), S(L, 8, 5), (.021, .019, .030))
    for x, dz in ((-.0145, .016), (-.005, .024), (.005, .024), (.0145, .016)): P.sphere(1, (x, -.309, z + dz), 'patch@carpet', S(L, 8, 5), S(L, 6, 4), (.0072, .010, .014)); P.box((.003, .005, .009), (x, -.311, z + dz + .014), '#1d1714@plain') if L == 0 else None
    return P
