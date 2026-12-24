"""Animals, birds, aircraft, airport and farm vehicles, forklift, bicycle.   blender ... --python tools/blender/movers.py"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import noise

pk = Pack('movers')
def put(mid, fn, ao=None, **k): add_model(pk, mid, fn, ao, **k)
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
DARK, STEEL, RUB, CH = '#222427@paintedmetal', '#8d9190@steel', '#1f2022@rubber', '#c3c7c8@steel'


# ==== animals ========================================================================================
def organic(P, voxel, tris, slot, smooth=4):
    """Fuse overlapping lumps into one skin: voxel remesh, relax, reduce; slot(co, normal) colours each face."""
    me = bpy.data.meshes.new('o'); me.from_pydata(P.v, [], P.f); ob = bpy.data.objects.new('o', me); bpy.context.collection.objects.link(ob)
    m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    m = ob.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth
    n = sum(len(p.vertices) - 2 for p in ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / max(n, 1)); m.use_symmetry = True; m.symmetry_axis = 'X'
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; Q = Part(); V = [v.co[:] for v in e.vertices]
    F = [tuple(p.vertices) for p in e.polygons]; Q.add(V, F, [slot(p.center, p.normal) for p in e.polygons], True)
    bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); return Q
def ball(P, x, y, z, rx, ry, rz, s='a', both=False, rot=None):
    P.sphere(1, (x, y, z), s, 18, 12, (rx, ry, rz), rot)
    if both: P.sphere(1, (-x, y, z), s, 18, 12, (rx, ry, rz), Matrix.Rotation(0, 3, 'X') if rot is None else Matrix(((rot[0][0], -rot[0][1], -rot[0][2]), (-rot[1][0], rot[1][1], rot[1][2]), (-rot[2][0], rot[2][1], rot[2][2]))))
def limb(P, pts, both=False, s='a', seg=12):
    """pts: (x, y, z, r)."""
    for k in ((1, -1) if both else (1,)): P.tube([(x * k, y, z) for x, y, z, r in pts], [r for *_, r in pts], s, seg, up=(0, 0, 1))
def eyes(Q, x, y, z, r, L, s='#17120f@glass'):
    for k in (-1, 1): Q.sphere(r, (k * x, y, z), s, S(L, 10, 6, 4), S(L, 8, 5, 3))


def cow(L):
    P = Part()
    P.tube([(0, 1.12, -1.02), (0, 1.13, -.88), (0, 1.08, -.5), (0, 1.02, 0), (0, 1.05, .45), (0, 1.12, .78), (0, 1.16, .92)], [(.16, .18), (.33, .30), (.40, .37), (.43, .42), (.37, .40), (.25, .32), (.14, .2)], 'a', 20)
    P.tube([(0, 1.18, .62), (0, 1.30, .88), (0, 1.40, 1.05)], [(.20, .30), (.155, .22), (.13, .16)], 'a', 16)
    P.tube([(0, 1.45, .98), (0, 1.42, 1.12), (0, 1.30, 1.28), (0, 1.17, 1.44), (0, 1.15, 1.47)], [(.13, .14), (.155, .15), (.115, .115), (.105, .085), (.07, .06)], 'a', 16)
    ball(P, .27, .92, -.70, .15, .34, .26, both=True); ball(P, .25, .90, .66, .13, .30, .20, both=True); ball(P, .20, 1.33, -.86, .10, .08, .10, both=True)
    ball(P, 0, .70, -.52, .19, .15, .22)
    def col(c, n):
        if c.z > 1.36: return '#c99a86@skin'
        if c.y < .70 and abs(c.z + .52) < .24 and n.y < .3: return '#d3a08c@skin'
        if abs(c.x) < .07 and c.z > 1.1: return 'cream@skin'
        return 'coat@skin' if noise.noise(Vector((c.x * 1.1 + 3.1 + (.35 if c.x > 0 else 0), c.y * 1.35, c.z * 1.55 + 1.7))) > .02 else 'cream@skin'
    Q = organic(P, .024, S(L, 3400, 900, 220), col)
    for k in (-1, 1):  # ears, horns, nostrils
        Q.tube([(k * .12, 1.49, 1.02), (k * .22, 1.50, .99), (k * .31, 1.45, .97), (k * .35, 1.42, .97)], [(.02, .03), (.028, .062), (.022, .05), (.004, .01)], 'coat@skin', S(L, 8, 5))
        if L < 2: Q.tube([(k * .09, 1.56, 1.03), (k * .16, 1.62, 1.03), (k * .19, 1.70, 1.05)], [.026, .018, .005], '#d8cdb8@plain', S(L, 8, 5)); Q.sphere(.016, (k * .045, 1.185, 1.505), '#6b463c@plain', 8, 5)
    eyes(Q, .135, 1.42, 1.17, .026, L)
    Q.tube([(0, 1.27, -.98), (0, 1.16, -1.09), (0, .85, -1.11), (0, .62, -1.10)], [.032, .026, .018, .016], 'cream@skin', S(L, 8, 5)); Q.sphere(1, (0, .54, -1.10), 'coat@carpet', S(L, 10, 6), S(L, 8, 5), (.042, .13, .042))
    if L == 0: [Q.cyl(.018, .014, .07, (x, .52, z), '#d3a08c@skin', 8) for x in (-.07, .07) for z in (-.58, -.45)]; bx(Q, .24, .33, 1.40, 1.46, .985, .99, '#e2b33a@panel')
    return Q
def leg(L, H, top, knee, hoof, coat, hooves, back=.0, fluff=0):
    """Hip at the origin, sole at y = -H."""
    P = Part(); n = S(L, 12, 7, 5)
    P.tube([(0, .10, 0), (0, -.05 * H, 0), (0, -.32 * H, .01), (0, -.52 * H, -.006), (0, -.60 * H, -.006), (0, -.86 * H, 0), (0, -.93 * H, .012)], [(top * .9, top), (top, top * 1.15), (knee * 1.15, knee * 1.35), (knee, knee * 1.05), (knee * 1.02, knee), (knee * .72, knee * .78), (knee * .9, knee)], coat, n, up=(0, 0, 1))
    P.lathe([(hoof * .85, -.10 * H), (hoof, -.02 * H), (hoof, -H * 0)], (0, -H, .02), hooves, n) if False else P.tube([(0, -.91 * H, .012), (0, -.96 * H, .022), (0, -H, .03)], [(hoof * .8, hoof * .9), (hoof * .95, hoof * 1.15), (hoof, hoof * 1.3)], hooves, n, up=(0, 0, 1))
    return P


def sheep(L):
    P = Part(); rng = random.Random(4)
    P.tube([(0, .70, -.60), (0, .72, -.45), (0, .69, 0), (0, .71, .38), (0, .78, .55)], [(.18, .19), (.30, .29), (.35, .32), (.30, .30), (.17, .2)], 'a', 20)
    for k in range(70):  # wool lumps
        a, z = rng.uniform(-.7, math.pi + .7), rng.uniform(-.58, .5); r = .32 * (1 - max(0, abs(z) - .3) * .8); ball(P, math.cos(a) * r, .70 + math.sin(a) * r * .92, z, .075, .07, .085)
    ball(P, 0, .93, .60, .11, .09, .12); ball(P, .17, .52, -.38, .10, .16, .13, both=True); ball(P, .16, .52, .36, .10, .15, .12, both=True)
    Q = organic(P, .022, S(L, 3000, 700, 180), lambda c, n: 'cream@carpet', 2)
    H = Part(); H.tube([(0, .90, .50), (0, .93, .62), (0, .88, .74), (0, .80, .85), (0, .785, .875)], [(.09, .12), (.095, .10), (.075, .08), (.058, .052), (.035, .03)], 'a', 14)
    Q.merge(organic(H, .012, S(L, 700, 200, 60), lambda c, n: '#9c7f73@skin' if c.z > .862 else 'coat@skin'))
    for k in (-1, 1): Q.tube([(k * .075, .955, .61), (k * .15, .95, .60), (k * .23, .91, .60), (k * .25, .895, .60)], [(.014, .02), (.018, .042), (.014, .034), (.003, .008)], 'coat@skin', S(L, 8, 5))
    eyes(Q, .078, .925, .69, .016, L); Q.sphere(1, (0, .62, -.64), 'cream@carpet', S(L, 10, 6), S(L, 8, 5), (.05, .10, .045))
    return Q


def dogbody(L, kelpie=True):
    """Standing dog, back at 0.52: body + head; tail apart (it wags) unless kelpie."""
    P = Part()
    P.tube([(0, .435, -.33), (0, .44, -.24), (0, .425, -.05), (0, .40, .13), (0, .43, .26), (0, .46, .32)], [(.06, .07), (.095, .105), (.095, .10), (.115, .14), (.095, .125), (.06, .08)], 'a', 16)
    P.tube([(0, .46, .24), (0, .56, .33), (0, .635, .385)], [(.075, .09), (.062, .075), (.058, .065)], 'a', 14)
    P.tube([(0, .635, .335), (0, .645, .40), (0, .625, .46), (0, .595, .54), (0, .592, .572)], [(.055, .052), (.076, .068), (.058, .052), (.036, .034), (.018, .018)], 'a', 14)
    ball(P, .075, .36, -.24, .045, .11, .085, both=True); ball(P, .078, .36, .20, .038, .10, .06, both=True)
    def col(c, n):
        if c.z > .47 or (c.z > .24 and c.y < .47 and n.z > .1 and abs(c.x) < .075): return 'patch@carpet'
        if c.y < .36 and n.y < -.3: return 'patch@carpet'
        return 'coat@carpet'
    Q = organic(P, .012, S(L, 2600, 700, 180), col, 3)
    for k in (-1, 1):
        if kelpie: Q.tube([(k * .045, .69, .375), (k * .058, .745, .365), (k * .064, .80, .37)], [(.028, .012), (.022, .010), (.003, .003)], 'coat@carpet', S(L, 8, 5), up=(0, 0, 1))
        else: Q.tube([(k * .055, .695, .375), (k * .088, .68, .385), (k * .098, .62, .40), (k * .095, .58, .405)], [(.012, .022), (.013, .034), (.010, .030), (.003, .006)], 'coat@carpet', S(L, 8, 5), up=(0, 0, 1))
    Q.sphere(1, (0, .605, .575), '#16130f@glass', S(L, 10, 6), S(L, 7, 4), (.019, .015, .014)); eyes(Q, .040, .662, .449, .0115, L)
    T = Matrix.Translation((0, .535, .295)) @ Matrix.Rotation(.75, 4, 'X')
    Q.lathe([(.078, -.014), (.084, -.012), (.084, .012), (.078, .014)], slot='collar@fabric', seg=S(L, 18, 10, 6), caps=False, m=T @ Matrix.Diagonal((1, 1, 1.18, 1)))
    if L == 0: Q.cyl(.014, .014, .004, (0, .455, .385), '#d8b95a@steel', 12, 'z')
    if kelpie: Q.merge(dogtail(L), move(0, .47, -.32) @ turn(.55, 'X'))
    return Q
def dogtail(L): P = Part(); return P.tube([(0, 0, .03), (0, .005, -.05), (0, .02, -.14), (0, .05, -.22), (0, .075, -.27)], [.026, .027, .028, .02, .004], 'coat@carpet', S(L, 8, 5))


def bird(L, gull=False):
    """Span 1 m, wings flat; the game scales y for the beat, so the wings carry a little dihedral."""
    P = Part(); b, w, t = ('#f2f1ec@plain', '#a9afb3@plain', '#2a2b2d@plain') if gull else ('#2c2723@plain', '#39322c@plain', '#1d1a18@plain'); k = 1.0 if gull else .8
    P.tube([(0, 0, -.17 * k), (0, .005, -.08 * k), (0, .008, .02 * k), (0, .012, .10 * k), (0, .03, .16 * k), (0, .03, .20 * k), (0, .022, .235 * k)], [(.012, .008), (.038, .034), (.052, .048), (.045, .042), (.034, .034), (.026, .026), (.006, .006)], b, S(L, 10, 6, 5))
    P.tube([(0, .022, .225 * k), (0, .017, .262 * k), (0, .010, .275 * k)], [.010, .007, .002], '#d99a2b@plain' if gull else t, 6)
    P.prism([(-.02, -.12 * k), (.02, -.12 * k), (.07, -.27 * k), (0, -.25 * k), (-.07, -.27 * k)], -.004, .004, b, 'y')
    for s in (-1, 1):
        rows = []
        for x, y, z0, z1 in ((.03, .015, -.06, .09), (.16, .075, -.065, .105), (.27, .09, -.07, .085), (.38, .075, -.075, .045), (.47, .05, -.085, -.02), (.53, .035, -.095, -.075)): rows.append([(s * x, y, z1 * k), (s * x, y + .008, (z0 * .3 + z1 * .7) * k), (s * x, y, z0 * k)])
        for up in (True, False): P.grid(rows if up else [[(x, y - .006, z) for x, y, z in r] for r in rows], lambda j, i: (t if gull and j >= 3 else w) if up else (b if j < 3 else (t if gull else w)), True, (s > 0) != up)
    return P


# ==== aircraft =======================================================================================
AIR = dict(prop=dict(L=11, span=14, r=.75, g=1.3), regional=dict(L=26, span=22, r=1.35, g=2.0), airliner=dict(L=38, span=34, r=2.0, g=2.9))
META = {}


# ---- the light aircraft: high wing, six seats, real windows ------------------------------------------
# station: z, half width, bottom, top
BUSH = [(5.22, .30, 1.20, 1.66), (5.16, .40, 1.10, 1.76), (5.00, .47, 1.00, 1.84), (4.5, .54, .88, 1.92), (3.8, .59, .80, 1.97), (3.10, .64, .76, 2.02), (2.05, .70, .72, 2.50), (1.90, .71, .72, 2.53), (.96, .72, .72, 2.55), (.82, .72, .72, 2.55), (-.06, .71, .72, 2.55), (-.20, .71, .73, 2.55), (-1.08, .67, .77, 2.50), (-1.8, .58, .84, 2.40), (-3.0, .40, 1.02, 2.18), (-4.2, .23, 1.22, 2.00), (-5.2, .10, 1.40, 1.86), (-5.38, .05, 1.48, 1.80)]
BUSHANG = ([0, .22, .44, .62, .80, 1.0, 1.22, 1.42, 1.62, 1.86, 2.15, 2.5, 2.85, math.pi], [0, .3, .62, 1.0, 1.22, 1.42, 1.62, 2.15, 2.6, math.pi], [0, .62, 1.22, 1.42, 1.62, 2.4, math.pi])
def bushring(st, ang, off=0):
    z, w, y0, y1 = st; c, h = (y0 + y1) / 2, (y1 - y0) / 2; f = lambda v, e=.62: math.copysign(abs(v) ** e, v); P2 = [((w - off) * f(math.sin(a)), c + (h - off) * f(math.cos(a)), z) for a in ang]
    return P2
def bushopen(j, a0, a1):
    """Is this skin cell a window? Windscreen, then three windows a side."""
    z = BUSH[j][0]; m = (a0 + a1) / 2
    if z == 3.10: return m < 1.22
    return z in (1.90, .82, -.20) and .62 < m < 1.42
def bushskin(P, L, slot, off=0, flip=False, want=None, j0=0, j1=None):
    A = BUSHANG[L]
    for s in (-1, 1): P.grid([bushring_(st, A, off, s) for st in BUSH[j0:j1]], lambda j, i: (slot(j + j0, A[i], A[i + 1]) if want is None or want(j + j0, A[i], A[i + 1]) else None), True, (s < 0) != flip)
def bushring_(st, A, off, s): return [(s * x, y, z) for x, y, z in bushring(st, A, off)]


def bush(L):
    Len, span, r, g = 11, 14, .75, 1.3; P = Part(); base, trim, line = 'base@carpaint', 'tail@carpaint', 'stripe@carpaint'; h = span / 2; f = S(L, 16, 8, 4); solid = lambda j, a, b: not bushopen(j, a, b)
    bushskin(P, L, lambda j, a, b: DARK if j < 1 else trim if (a + b) / 2 > 1.62 else line if a >= 1.42 else base, want=solid)
    st = BUSH[0]; bushface = bushring_(st, BUSHANG[L], 0, 1) + bushring_(st, BUSHANG[L], 0, -1)[::-1][1:-1]; P.add(bushface, [tuple(reversed(range(len(bushface))))], DARK, False)
    st = BUSH[-1]; q = bushring_(st, BUSHANG[L], 0, 1) + bushring_(st, BUSHANG[L], 0, -1)[::-1][1:-1]; P.add(q, [tuple(range(len(q)))], base, False)
    # cabin lining, floor, panel, yokes, seats
    if L < 2:
        bushskin(P, L, lambda j, a, b: '#8d8678@fabric' if b < 1.5 else '#5b574f@carpet', .035, True, solid, 5, 14)
        bx(P, -.62, .62, .92, .97, -1.6, 3.0, '#4a4640@carpet'); bx(P, -.6, .6, .95, 2.3, -1.68, -1.6, '#6e685c@fabric')
        P.prism([(2.62, .97), (3.05, .97), (3.05, 1.96), (2.70, 2.02), (2.52, 1.90), (2.56, 1.52)], -.60, .60, '#2a2c2f@rubber', 'x', BV(L, .015))
        for i in range(8): P.lathe([(.062, -.012), (.068, 0), (.054, .004), (0, .004)], (-.46 + (i % 4) * .15 + (.45 if i > 3 else 0) * 1.0 - (.0 if i < 4 else .0), 1.80 if i < 4 else 1.80, 2.515), [DARK, DARK, '#e9e6dc@glass'], S(L, 14, 7), 'z', caps=False, rot=Matrix.Rotation(math.pi - .15, 3, 'X')) if i < 8 and abs(-.46 + (i % 4) * .15 + (.45 if i > 3 else 0)) < .55 else None
        bx(P, -.16, .16, 1.60, 1.72, 2.52, 2.55, '#2f5f6a@glass'); P.cyl(.016, .016, .14, (-.03, 1.55, 2.42), '#c8322a@plain', 8, 'z'); P.cyl(.016, .016, .14, (.03, 1.55, 2.42), '#e8e6de@plain', 8, 'z')
        for x in (-.34, .34):
            bar(P, (x, 1.55, 2.6), (x, 1.55, 2.24), .018, STEEL, 6); P.tube([(x - .17, 1.68, 2.22), (x - .16, 1.56, 2.23), (x, 1.54, 2.23), (x + .16, 1.56, 2.23), (x + .17, 1.68, 2.22)], .016, DARK, S(L, 8, 5)); [bx(P, x + d - .04, x + d + .04, 1.0, 1.15, 2.66, 2.70, STEEL) for d in (-.1, .1)]
        for z in (1.45, .30, -.85):
            for x in (-.34, .34): c = '#7a5236@fabric'; P.box((.46, .13, .48), (x, 1.24, z), c, BV(L, .045), 2 if L == 0 else 1); P.box((.45, .66, .11), (x, 1.60, z - .27), c, BV(L, .045), 2 if L == 0 else 1, rot=Matrix.Rotation(-.16, 3, 'X')); P.box((.26, .16, .08), (x, 2.0, z - .345), c, BV(L, .03)); bx(P, x - .18, x + .18, .97, 1.18, z - .18, z + .16, DARK)
    # window rubber, door seams, handles
    if L == 0:
        for z0, z1 in ((1.90, .96), (.82, -.06), (-.20, -1.08)):
            for s in (-1, 1):
                pt = lambda z, a: next(bushring_((z, *[lerp(BUSH[i][k], BUSH[i + 1][k], (BUSH[i][0] - z) / (BUSH[i][0] - BUSH[i + 1][0])) for k in (1, 2, 3)]), [a], -.008, s)[0] for i in range(len(BUSH) - 1) if BUSH[i][0] >= z >= BUSH[i + 1][0])
                P.tube([pt(z0, .62), pt(z0, .8), pt(z0, 1.0), pt(z0, 1.22), pt(z0, 1.42), pt(z1, 1.42), pt(z1, 1.22), pt(z1, 1.0), pt(z1, .8), pt(z1, .62)], .013, DARK, 5, closed=True)
                if z0 == 1.90:
                    for z in (1.96, .90): P.tube([pt(z, a) for a in (.6, 1.0, 1.4, 1.8, 2.2)], .006, '#6f7478@plain', 4)
                    P.tube([pt(1.96, 2.2), pt(.90, 2.2)], .006, '#6f7478@plain', 4); P.box((.03, .05, .18), (s * .735, 1.42, 1.08), CH, .01)
        P.tube([(0, 2.03, 3.12), (0, 2.27, 2.58), (0, 2.52, 2.02)], .016, base, 6)
    # wing on the cabin roof, struts, flap and aileron lines, tips
    wy = 2.60; secs = [(0, wy, 1.80, 1.72, .13), (h * .46, wy + .05, 1.80, 1.72, .13), (h * .93, wy + .13, 1.66, 1.24, .12), (h * .985, wy + .15, 1.50, .95, .10), (h, wy + .17, 1.32, .66, .06)]
    for s in (-1, 1):
        wing(P, secs, lambda j, i: trim if j >= 2 else base, f, s=s); P.tube([(s * .66, .98, 1.18), (s * h * .46, wy + .0, 1.22)], [(.035, .085)] * 2, base, S(L, 10, 6, 4), up=(0, 1, 0)); P.sphere(1, (s * .66, .98, 1.18), base, S(L, 10, 6, 4), S(L, 6, 4, 3), (.07, .08, .16)) if L < 2 else None
        if L == 0:
            for x0, x1, y0, y1 in ((.9, h * .5, 0, .05), (h * .53, h * .9, .06, .12)):
                for a, b2 in (((x0, y0), (x1, y1)),): bar(P, (s * a[0], wy + a[1] + .055, .52), (s * b2[0], wy + b2[1] + .055, .52 if x1 < h * .6 else .62), .008, '#7d8387@plain', 4)
                bar(P, (s * x1, wy + y1 + .05, .55), (s * x1, wy + y1 + .02, .12), .008, '#7d8387@plain', 4)
    # tail
    wing(P, [(1.75, 0, -3.0, 2.2, .06), (2.15, 0, -3.75, 1.62, .09), (3.55, 0, -4.40, 1.0, .09), (3.66, 0, -4.52, .76, .06)], trim, f, vertical=True); [bar(P, (s * .062, 2.05, -4.72), (s * .045, 3.5, -5.02), .008, '#1f3f6a@plain', 4) for s in (-1, 1)] if L == 0 else None
    for s in (-1, 1): wing(P, [(0, 1.72, -4.0, 1.28, .09), (2.3, 1.72, -4.18, .92, .08), (2.45, 1.72, -4.32, .66, .06)], base, f, s=s); bar(P, (s * .1, 1.775, -4.82), (s * 2.35, 1.76, -4.86), .008, '#7d8387@plain', 4) if L == 0 else None
    # cowling: intakes, exhaust, spinner, lights
    for s in (-1, 1): P.box((.22, .13, .05), (s * .27, 1.55, 5.215), '#0f1011@plain', BV(L, .02)); P.tube([(s * .30, .95, 4.4), (s * .33, .80, 4.25), (s * .33, .74, 4.0)], .05, STEEL, S(L, 10, 6, 4))
    bx(P, -.14, .14, 1.14, 1.24, 5.2, 5.24, '#0f1011@plain'); P.lathe([(.23, 0), (.225, .10), (.17, .26), (.08, .37), (0, .40)], (0, 1.42, 5.24), 'tail@carpaint', S(L, 22, 12, 7), 'z', caps=False)
    if L < 2:
        P.cyl(.07, .07, .02, (-.0, 1.10, 5.1), '#f5f1e4@glass', S(L, 14, 8), 'z', rot=Matrix.Rotation(-.0, 3, 'X')); bar(P, (0, 2.72, .2), (0, 3.05, .0), .012, base, 5); bar(P, (.0, 2.56, -.8), (0, 2.78, -.95), .01, DARK, 5)
        for s in (-1, 1):
            for k in range(4): P.box((.012, .035, .26), (s * .578, 1.34 + k * .07, 4.05), DARK, m=None)
        P.tube([(h * .5, wy - .05, 1.86), (h * .5, wy - .06, 2.12)], .012, STEEL, 5)
        bx(P, .55, .9, .52, .56, .72, 1.0, STEEL); bar(P, (.66, .54, .86), (.62, .80, .86), .02, STEEL, 5)
    META['prop'] = dict(nav=[h, wy + .17, 1.0], strobe=[0, 3.74, -5.0], beacon=[0, .70, .4], glows=[], prop=[0, 1.42, 5.40], yC=1.62)
    return P
def bushglass(L): P = Part(); bushskin(P, L, lambda j, a, b: 'pane@glass', .004, False, bushopen); return P


def plane(kind, L):
    a = AIR[kind]; Len, span, r, g = a['L'], a['span'], a['r'], a['g']; yC = g + r * .15; P = Part(); base, trim, line = 'base@carpaint', 'tail@carpaint', 'stripe@carpaint'; gl = '#1b242b@glass!'
    n = S(L, 36, 18, 10); zN, zT = .51 * Len, -.49 * Len; prop = kind == 'prop'
    # fuselage stations: (z, radius share, centre lift share)
    if prop: st = [(zN, .22, -.05), (zN - .25, .52, -.05), (zN - .9, .72, -.04), (zN - 2.0, .86, .0), (zN - 2.9, 1.0, .08), (zN - 4.6, 1.0, .08), (zN - 6.0, .80, .10), (zT + 2.6, .48, .16), (zT + .9, .25, .22), (zT, .10, .26)]
    else:
        st = [(zN, 0.02, -.30), (zN - .03 * r, .16, -.30), (zN - .22 * r, .42, -.27), (zN - .7 * r, .68, -.17), (zN - 1.35 * r, .86, -.07), (zN - 2.2 * r, .97, -.015), (zN - 3.0 * r, 1, 0)]
        st += [(lerp(zN - 3 * r, -.24 * Len, k / 6), 1, 0) for k in range(1, 7)] + [(lerp(-.24 * Len, zT, t), q, u) for t, q, u in ((.18, .97, .03), (.36, .87, .12), (.55, .70, .26), (.74, .47, .43), (.9, .26, .56), (1, .10, .62))]
    def ring(z, q, u): return [(r * q * math.sin(2 * math.pi * k / n), yC + r * u + r * q * math.cos(2 * math.pi * k / n), z) for k in range(n + 1)]
    rows = [ring(*s) for s in st]
    def paint(j, i):
        ang = abs(((i + .5) / n * 2 * math.pi + math.pi) % (2 * math.pi) - math.pi); z = (st[j][0] + st[j + 1][0]) / 2
        if prop: return line if 1.45 < ang < 1.75 else trim if ang > 2.0 else base
        if z < -.30 * Len: return trim
        return '#c9cdd0@carpaint' if ang > 2.35 else line if ang > 2.12 else base
    P.grid(rows, paint, True, False); P.add(rows[-1][:-1], [tuple(range(n))], DARK, False)
    nz = lambda z: next(i for i in range(len(st) - 1) if st[i + 1][0] <= z)
    def skin(z, ang, off=.012):
        """Point just outside the skin at angle from the top (0) towards +x."""
        i = nz(z); t = (st[i][0] - z) / (st[i][0] - st[i + 1][0]); q, u = lerp(st[i][1], st[i + 1][1], t), lerp(st[i][2], st[i + 1][2], t); return (math.sin(ang) * (r * q + off), yC + r * u + math.cos(ang) * (r * q + off), z)
    def patch(z0, z1, a0, a1, slot, off=.012, m=1, k=3):
        for s in (-1, 1): P.grid([[(s * x, y, z) for x, y, z in (skin(lerp(z0, z1, i / m), lerp(a0, a1, j / k), off) for j in range(k + 1))] for i in range(m + 1)], slot, True, s < 0)
    # windows, doors, cockpit
    if prop:
        patch(zN - 2.05, zN - 2.55, .12, .98, gl, .02, 3, 5); patch(zN - 2.75, zN - 3.55, .62, 1.18, gl, .015, 2); patch(zN - 3.7, zN - 4.5, .66, 1.18, gl, .015, 2); patch(zN - 4.65, zN - 5.3, .72, 1.12, gl, .015, 2)
        if L == 0: patch(zN - 2.68, zN - 2.72, .55, 2.3, '#8b8d8c@plain', .008); patch(zN - 3.62, zN - 3.66, .55, 2.3, '#8b8d8c@plain', .008)
    else:
        c = zN - 1.05 * r
        for z0, z1, a0, a1 in ((c + .20 * r, c - .26 * r, .05, .50), (c + .10 * r, c - .30 * r, .56, .90), (c - .02 * r, c - .40 * r, .96, 1.22)): patch(z0, z1, a0, a1, gl, .014, 4, 4); patch(z0 + .05, z1 - .05, a0 - .03, a1 + .03, '#4a5057@rubber!', .008, 4, 4) if L < 2 else None
        step = .62 if kind == 'regional' else .66; z = zN - 3.6 * r
        if L < 2:
            while z > -.27 * Len:
                if L == 0 or True: patch(z, z - step * .48, 1.17 - .10, 1.17 + .11 if kind == 'airliner' else 1.17 + .15, gl, .010, 1, 1 if L else 2)
                z -= step
        else: patch(z, -.27 * Len, 1.08, 1.26, gl, .01, 1, 1)
        if L < 2:  # airline titles above the windows, readable from both sides
            V, F = TITLES; zt0 = zN - 3.4 * r - (4.4 if kind == 'airliner' else 3.2); k = r / 2.0
            for s in (-1, 1): P.add([skin(zt0 - s * x * k, s * (.88 - y * k / r), .02) for x, y in V], [f if s > 0 else f for f in F], 'tail@carpaint!', False)
        if L == 0:
            for dz in (zN - 2.75 * r, -.285 * Len):
                w = .95
                for z0, z1, a0, a1 in ((dz, dz - .05, .92, 1.85), (dz - w, dz - w - .05, .92, 1.85), (dz, dz - w - .05, .92, .95), (dz, dz - w - .05, 1.82, 1.85)): patch(z0, z1, a0, a1, '#8d9296@plain', .006, 1, 4)
    # wings
    wy = yC + r * .92 if prop else yC - r * .52; f = S(L, 14, 7, 4); h = span / 2
    if prop:
        secs = [(0, wy, 1.05, 1.55, .14), (h * .5, wy + .05, 1.05, 1.55, .13), (h * .93, wy + .12, .95, 1.15, .12), (h, wy + .14, .72, .7, .08)]; tipz = .4; nav = (h, wy + .14, .45)
    else:
        c0 = Len * .20; z0 = Len * .13; sw = .52; secs = [(r * .3, wy, z0, c0, .13), (h * .32, wy + h * .03, z0 - h * .32 * sw * 1.1, c0 * .66, .12), (h * .94, wy + h * .085, z0 - h * .94 * sw, c0 * .30, .10), (h * .985, wy + h * .11, z0 - h * 1.0 * sw, c0 * .24, .09), (h, wy + h * .17, z0 - h * 1.07 * sw, c0 * .13, .08)]
        nav = (h * .97, wy + h * .10, z0 - h * .97 * sw - .05)
    ws = lambda j, i: trim if (not prop and j >= len(secs) - 2) else '#d5d8da@carpaint' if not prop else base
    for s in (-1, 1):
        wing(P, secs, ws, f, s=s)
        if L < 2 and not prop:  # flap track fairings, flap line, root fairing
            for t in (.22, .42, .62):
                x = h * t; ch = lerp(c0 * .8, c0 * .34, t); zt = z0 - x * sw * 1.06 - ch * .72; P.tube([(s * x, wy + h * .09 * t - .10, zt + ch * .30), (s * x, wy + h * .09 * t - .24, zt), (s * x, wy + h * .09 * t - .16, zt - ch * .42)], [.03, .11, .02], '#d5d8da@carpaint', S(L, 8, 5))
            P.sphere(1, (s * r * .52, wy - .02, z0 - c0 * .55), base, S(L, 14, 8), S(L, 10, 6), (r * .62, r * .42, c0 * .72))
        if prop and L < 2:  # struts
            P.tube([(s * r * .7, yC - r * .35, .55), (s * h * .46, wy + .0, .55)], [(.07, .03)] * 2, base, 8, up=(0, 0, 1))
        if L == 0:
            for j in range(1 if prop else 1, 3): x0, x1 = secs[j - 1 + (0 if prop else 1)][0], secs[j + (0 if prop else 1)][0] if j + 1 < len(secs) else h
    # tail
    ft = zT + (.24 if not prop else .30) * Len * .5; tail = -.49 * Len
    if prop:
        by = yC + r * .3; wing(P, [(by, 0, tail + 2.1, 2.0, .09), (by + .5, 0, tail + 1.45, 1.35, .09), (by + 1.75, 0, tail + .75, .85, .08), (by + 1.85, 0, tail + .6, .6, .06)], trim, f, vertical=True); top = by + 1.85; sy, sz, sspan, sc = yC + r * .32, tail + 1.25, span * .30 * .72, 1.15; strobe = (0, top + .05, tail + .3)
    else:
        by = yC + r * .55; H = r * 2.75; fz = tail + Len * .215; wing(P, [(by, 0, fz, Len * .185, .10), (by + H * .18, 0, fz - H * .28, Len * .15, .10), (by + H * .94, 0, fz - H * .80, Len * .088, .09), (by + H, 0, fz - H * .90, Len * .06, .07)], trim, f, vertical=True); top = by + H; strobe = (0, top + .05, fz - H * .9 - Len * .05)
        tt = kind == 'regional'; sy, sz, sspan, sc = (top - .12, fz - H * .80, span * .19, Len * .085) if tt else (yC + r * .62, tail + Len * .115, span * .19, Len * .10)
    for s in (-1, 1): wing(P, [(0, sy, sz, sc, .10), (sspan * .93, sy + (.0 if prop or kind == 'regional' else sspan * .10), sz - (.1 if prop else sspan * .5), sc * .5, .09), (sspan, sy + (.0 if prop or kind == 'regional' else sspan * .11), sz - (.2 if prop else sspan * .58), sc * .3, .07)], base, f, s=s)
    if not prop and L == 0:  # rudder and elevator hinge lines, emblem
        for s in (-1, 1): bar(P, (s * .07, by + .3, fz - Len * .135), (s * .045, by + H * .92, fz - H * .80 - Len * .062), .012, '#dfe3e6@plain', 4); P.lathe([(H * .17, 0), (0, .001)], (s * Len * .0082, by + H * .52, fz - H * .45 - Len * .055), 'stripe@carpaint!', 28, 'x', caps=False, m=None) if s > 0 else P.lathe([(H * .17, 0), (0, .001)], (0, 0, 0), 'stripe@carpaint!', 28, 'x', caps=False, m=move(-Len * .0082, by + H * .52, fz - H * .45 - Len * .055) @ turn(math.pi))
    # engines
    glows = []; prp = None
    def nacelle(x, y, z, R, ln):
        m = S(L, 28, 14, 8)
        P.lathe([(R * .52, -ln * .5), (R * .60, -ln * .42), (R * .84, -ln * .20), (R * .99, ln * .12), (R * 1.0, ln * .36), (R * .95, ln * .46), (R * .90, ln * .49), (R * .82, ln * .47), (R * .78, ln * .38)], (x, y, z), [CH, 'base@carpaint', 'base@carpaint', 'tail@carpaint', 'tail@carpaint', CH, CH, CH], m, 'z', caps=False)
        P.lathe([(R * .80, 0), (0, .001)], (x, y, z + ln * .37), '#30343a@steel', m, 'z', caps=False); P.lathe([(R * .24, 0), (R * .2, R * .14), (0, R * .34)], (x, y, z + ln * .37), '#c9ccc8@steel', S(L, 14, 8, 5), 'z', caps=False)
        P.lathe([(0, 0), (R * .53, .001)], (x, y, z - ln * .49), '#1c1d20@steel', m, 'z', caps=False); P.lathe([(0, -R * .5), (R * .26, 0)], (x, y, z - ln * .5), CH, S(L, 14, 8, 5), 'z', caps=False)
        if L == 0:
            for k in range(22): P.box((R * .10, R * .55, .015), (0, R * .50, 0), '#5a6067@steel', m=move(x, y, z + ln * .372) @ turn(2 * math.pi * k / 22, 'Z') @ turn(.5))
        glows.append([round(v, 3) for v in (x, y, z - ln * .5, R * .44)])
    if kind == 'airliner':
        for s in (-1, 1):
            ex = s * h * .345; ez = z0 - abs(ex) * sw * 1.05 + 1.15; R = r * .56; ey = wy + h * .03 - R * 1.02; nacelle(ex, ey, ez, R, Len * .125)
            P.prism([(ez + 1.3, ey + R * .9), (ez - 2.2, ey + R * .95), (ez - 3.4, wy + h * .03), (ez + .2, wy + h * .03 + .15)], ex - .10, ex + .10, 'base@carpaint', 'x')
    if kind == 'regional':
        for s in (-1, 1): ex, ez, ey = s * (r + .78), -.235 * Len, yC + r * .52; nacelle(ex, ey, ez, r * .46, Len * .14); P.box((1.0, .16, 1.9), (s * (r + .25), ey, ez), 'base@carpaint', BV(L, .05))
    if prop:
        P.lathe([(.30, 0), (.27, .18), (.17, .36), (0, .46)], (0, yC - .04, zN), 'tail@carpaint', S(L, 18, 10, 6), 'z', caps=False); prp = [0, round(yC - .04, 3), round(zN + .17, 3)]
        for s in (-1, 1): P.tube([(s * .30, yC - r * .62, zN - .5), (s * .32, yC - r * .85, zN - .75), (s * .32, yC - r * .9, zN - 1.0)], .05, STEEL, S(L, 8, 5)); bx(P, s * .12, s * .34, yC - .17, yC + .02, zN - .06, zN + .02, DARK) if L < 2 else None
    if L == 0: bar(P, (0, yC + r * 1.0, .16 * Len * .5), (0, yC + r * 1.0 + .35, .16 * Len * .5 - .15), .02, 'base@carpaint', 6)
    META[kind] = dict(nav=[round(v, 3) for v in nav], strobe=[round(v, 3) for v in strobe], beacon=[0, round(yC - r - (.02), 3), 0], glows=glows, prop=prp, yC=yC)
    return P


TITLES = letters('TERRACE AIR', 1.15)
def planegear(kind, L):
    a = AIR[kind]; Len, r, g = a['L'], a['r'], a['g']; P = Part(); prop = kind == 'prop'; n = S(L, 22, 12, 7)
    def tyre(x, z, R, w): P.lathe([(R * .55, -w / 2), (R * .9, -w / 2), (R, -w * .3), (R, w * .3), (R * .9, w / 2), (R * .55, w / 2)], (x, R, z), RUB, n, 'x', caps=False); P.lathe([(R * .56, -w * .42), (R * .3, -w * .30), (R * .3, w * .30), (R * .56, w * .42)], (x, R, z), CH, S(L, 14, 8, 5), 'x')
    R = .32 if prop else g * .19; nzp = 4.25 if prop else .51 * Len - 2.9 * r
    legs = [(0, nzp, R * .8, not prop)] + [(s * (1.25 if prop else r * 1.55), .45 if prop else -.035 * Len, R, not prop) for s in (-1, 1)]
    for x, z, rr, twin in legs:
        top = g if prop or x == 0 else g + r * .1
        if prop and x: P.tube([(x * .45, .84, z + .1), (x * .8, .62, z + .03), (x * .97, rr + .02, z)], [(.10, .035), (.085, .03), (.06, .03)], 'base@carpaint', S(L, 10, 6, 4), up=(0, 0, 1)); bar(P, (x * .9, rr, z), (x * 1.08, rr, z), .035, CH, 6)
        else: P.cyl(.10 if twin else .05, .08 if twin else .04, top - rr * 1.0, (x, rr, z), CH, S(L, 12, 7, 5)); P.cyl(.14, .14, (top - rr) * .5, (x, rr + (top - rr) * .5, z), '#d5d8da@paintedmetal', S(L, 12, 7, 5)) if twin else None
        for d in ((-1, 1) if twin else (0,)): tyre(x + d * rr * .55, z, rr, rr * .62)
        if twin: P.tube([(x - rr * .6, rr, z), (x + rr * .6, rr, z)], .07, CH, 8); bar(P, (x, rr + .25, z), (x, top, z + (1.0 if x == 0 else .8)), .045, CH, 6) if L < 2 else None
        if L < 2 and twin: bx(P, x - .5, x - .47, top - .75, top, z - .7, z + .7, 'base@carpaint')
    return P
def propeller(L):
    P = Part()
    for s in (0, math.pi): P.tube([(0, .10, 0), (0, .35, 0), (0, .75, 0), (0, 1.10, 0), (0, 1.2, 0)], [(.05, .04), (.10, .022), (.105, .016), (.075, .012), (.02, .006)], '#2a2c2f@paintedmetal', S(L, 10, 6), m=turn(s, 'Z'), up=(0, 0, 1)); P.box((.15, .10, .02), (0, 1.1, 0), '#d9b03a@paintedmetal', m=turn(s, 'Z')) if L == 0 else None
    return P


# ==== ground vehicles ================================================================================
def tyre(P, x, y, z, R, w, L, hub='#b9bdba@steel', lug=0):
    """Wheel standing in the y-z plane, hub outward by the sign of x."""
    n = S(L, 26, 14, 8); s = 1 if x >= 0 else -1
    P.lathe([(R * .58, -w / 2), (R * .88, -w / 2), (R, -w * .32), (R, w * .32), (R * .88, w / 2), (R * .58, w / 2)], (x, y, z), RUB, n, 'x', caps=False)
    P.lathe([(R * .60, w * .46), (R * .55, w * .40), (R * .50, w * .12), (R * .22, w * .20), (R * .18, w * .30), (0, w * .30)], (x, y, z), hub, S(L, 18, 10, 6), 'x', caps=False, m=None) if s > 0 else P.lathe([(R * .60, w * .46), (R * .55, w * .40), (R * .50, w * .12), (R * .22, w * .20), (R * .18, w * .30), (0, w * .30)], (0, 0, 0), hub, S(L, 18, 10, 6), 'x', caps=False, m=move(x, y, z) @ turn(math.pi))


def tug(L):
    P = Part(); y = 'paint@carpaint'; b = BV(L, .05)
    P.prism([(-1.35, .28), (1.35, .28), (1.38, .60), (1.30, .92), (.45, 1.02), (.30, .78), (-.55, .74), (-.62, 1.06), (-1.32, 1.04), (-1.38, .6)], -.74, .74, y, 'x', BV(L, .04)); bx(P, -.76, .76, .24, .40, -1.42, 1.42, DARK, b)
    P.box((.56, .12, .50), (-.0, .84, -.30), '#2b2d30@fabric', BV(L, .04)); P.box((.56, .50, .12), (0, 1.12, -.55), '#2b2d30@fabric', BV(L, .04), rot=Matrix.Rotation(-.12, 3, 'X'))
    for x in (-.66, .66): bar(P, (x, 1.0, .42), (x, 1.92, .30), .03, DARK, S(L, 8, 5)); bar(P, (x, 1.0, -1.0), (x, 1.92, -.90), .03, DARK, S(L, 8, 5))
    bx(P, -.76, .76, 1.90, 1.97, -1.05, .48, y, b); bx(P, -.60, .60, 1.08, 1.86, .36, .375, '#93b2bd@glass')
    if L < 2:
        P.lathe([(.17, -.015), (.185, 0), (.17, .015), (.155, 0), (.17, -.015)], (0, 1.20, .16), DARK, S(L, 18, 10), 'y', caps=False, rot=Matrix.Rotation(.9, 3, 'X')); bar(P, (0, 1.18, .17), (0, .98, .42), .02, DARK, 6)
        for x in (-.5, .5): P.cyl(.09, .09, .03, (x, .72, 1.35), '#f2efe6@glass', S(L, 14, 8), 'z'); bx(P, x - .08, x + .08, .66, .76, -1.40, -1.37, '#b8281f@glass')
        P.cyl(.07, .06, .12, (0, 1.97, -.6), '#e8901c@glass', S(L, 12, 7)); bx(P, -.12, .12, .34, .46, -1.62, -1.38, DARK)
    for x in (-.70, .70):
        for z in (-.86, .86): tyre(P, x, .30, z, .30, .20, L)
    return P
def bagcart(L):
    P = Part(); b = BV(L, .02); rng = random.Random(3)
    bx(P, -.72, .72, .42, .54, -1.1, 1.1, '#5c6066@paintedmetal', b)
    for x in (-.68, .68):
        for z in (-1.04, 0, 1.04): bx(P, x - .025, x + .025, .5, 1.72, z - .025, z + .025, CH)
    P.grid([[(x, 1.72 + .10 * math.cos(x / .74 * 1.5), z) for x in [lerp(-.74, .74, k / 6) for k in range(7)]] for z in (-1.14, 1.14)], 'paint@fabric', True, True); P.grid([[(x, 1.70 + .10 * math.cos(x / .74 * 1.5), z) for x in [lerp(-.74, .74, k / 6) for k in range(7)]] for z in (-1.14, 1.14)], 'paint@fabric', True)
    for z in (-1.12, 1.12): bx(P, -.72, .72, .54, 1.72, z - .01, z + .01, 'paint@fabric')
    cols = ('#2f3b52', '#8a3b32', '#3a3a3c', '#5f7a55', '#b08a4e', '#41617a', '#26262a')
    k = 0
    for ly in range(2):
        z = -.95
        while z < .8:
            w = rng.uniform(.3, .46); bx(P, -.6 + rng.uniform(0, .1), .55 + rng.uniform(-.1, .05), .55 + ly * .36, .55 + ly * .36 + rng.uniform(.28, .34), z, z + w, cols[k % 7] + '@fabric', BV(L, .05)); z += w + .02; k += 1
    bar(P, (0, .46, 1.05), (0, .42, 1.75), .03, DARK, 6)
    for x in (-.62, .62):
        for z in (-.75, .75): tyre(P, x, .22, z, .22, .14, L)
    return P
def fueltruck(L):
    P = Part(); w = '#ece8de@carpaint'; b = BV(L, .05)
    P.prism([(1.25, .55), (3.45, .55), (3.50, 1.25), (3.36, 1.45), (3.10, 2.40), (2.95, 2.52), (1.25, 2.52)], -1.14, 1.14, w, 'x', BV(L, .06))
    P.prism([(3.375, 1.50), (3.13, 2.34), (3.15, 2.35), (3.40, 1.51)], -.98, .98, '#26323a@glass', 'x')
    for s in (-1, 1): P.prism([(2.05, 1.5), (3.12, 1.5), (2.92, 2.28), (2.05, 2.28)], s * 1.145 - .006, s * 1.145 + .006, '#26323a@glass', 'x'); bx(P, s * 1.0 - .13, s * 1.0 + .13, .85, 1.05, 3.46, 3.52, '#f2efe6@glass', BV(L, .01)); P.box((.10, .36, .16), (s * 1.30, 1.75, 3.1), DARK, BV(L, .03))
    n = S(L, 30, 16, 10); tk = 'paint@carpaint'
    P.lathe([(0, -4.35), (.55, -4.32), (.92, -4.20), (1.0, -4.0), (1.0, .70), (.92, .90), (.55, 1.02), (0, 1.05)], (0, 1.75, 0), [tk] * 3 + [tk] + [tk] * 3, n, 'z', caps=False, m=Matrix.Diagonal((1.12, 1, 1, 1)))
    for z in (-3.0, -1.65, -.3): P.lathe([(1.005, z - .04), (1.02, z), (1.005, z + .04)], (0, 1.75, 0), CH, n, 'z', caps=False, m=Matrix.Diagonal((1.12, 1, 1, 1))) if L < 2 else None
    P.lathe([(1.008, -4.0), (1.008, .70)], (0, 1.75, 0), '#ece8de@carpaint', S(L, 6, 4, 2), 'z', caps=False, arc=(math.pi * .40, math.pi * .56), m=Matrix.Diagonal((1.12, 1, 1, 1))); P.lathe([(1.008, -4.0), (1.008, .70)], (0, 1.75, 0), '#ece8de@carpaint', S(L, 6, 4, 2), 'z', caps=False, arc=(-math.pi * .56, -math.pi * .40), m=Matrix.Diagonal((1.12, 1, 1, 1)))
    bx(P, -.7, .7, .45, .78, -4.3, 3.2, DARK); bx(P, -1.12, 1.12, .55, .72, -4.45, -4.25, DARK, b)
    if L < 2:
        bx(P, -.35, .35, 2.76, 2.80, -4.0, .7, CH); [bar(P, (x, 2.78, -4.0), (x, 3.0, -4.0), .02, CH, 5) for x in (-.35, .35)]; [bar(P, (x, 3.0, -4.0), (x, 3.0, .7), .02, CH, 5) for x in (-.35, .35)]
        for x in (-.2, .2): bar(P, (x, .7, -4.40), (x, 2.85, -4.36), .02, CH, 5)
        for k in range(7): bar(P, (-.2, .85 + k * .29, -4.40), (.2, .85 + k * .29, -4.40), .015, CH, 5)
        for s in (-1, 1): bx(P, s * .72, s * 1.10, .55, 1.0, -1.2, .6, '#c9ccc8@steel', b); bx(P, s * .95 - .09, s * .95 + .09, .58, .70, -4.47, -4.44, '#b8281f@glass'); bx(P, s * .6, s * 1.14, .95, 1.0, -3.9, -1.7, DARK, b)
        P.cyl(.10, .09, .14, (0, 2.52, 2.4), '#e8901c@glass', S(L, 12, 7))
    for x in (-1.0, 1.0):
        for z in (-3.35, -2.25, 2.35): tyre(P, x, .48, z, .48, .30, L)
    return P
def apronbus(L):
    P = Part(); b = BV(L, .10); g = '#26323a@glass'; c = 'paint@carpaint'
    bx(P, -1.28, 1.28, .32, 2.95, -5, 5, c, b); bx(P, -1.30, 1.30, .30, .75, -4.98, 4.98, '#ece8de@carpaint', BV(L, .08)); bx(P, -1.0, 1.0, 2.93, 3.12, -3.6, 3.2, '#d9dcd8@panel', BV(L, .06))
    for s in (-1, 1):
        n = 6
        for k in range(n):
            z0, z1 = lerp(-4.6, 4.6, k / n) + .06, lerp(-4.6, 4.6, (k + 1) / n) - .06; dr = k in (1, 4)
            bx(P, s * 1.272, s * 1.292, .55 if dr else 1.25, 2.62, z0, z1, g, BV(L, .008))
            if dr and L < 2: m = (z0 + z1) / 2; bx(P, s * 1.285, s * 1.30, .5, 2.66, m - .03, m + .03, DARK); [bx(P, s * 1.285, s * 1.302, .5, 2.7, z - .03, z + .03, DARK) for z in (z0, z1)]
        for z in (4.99, -4.99): bx(P, s * .78, s * 1.12, .82, 1.02, min(z, z * 1.006), max(z, z * 1.006), '#f2efe6@glass' if z > 0 else '#b8281f@glass', BV(L, .01))
        P.box((.10, .40, .20), (s * 1.42, 2.3, 4.9), DARK, BV(L, .03)) if L < 2 else None
    bx(P, -1.12, 1.12, 1.15, 2.55, 4.985, 5.02, g, BV(L, .02)); bx(P, -1.1, 1.1, 1.5, 2.55, -5.02, -4.985, g, BV(L, .02)); bx(P, -.8, .8, 2.62, 2.86, 4.99, 5.03, '#1d1e20@plain'); bx(P, -.7, .7, 2.66, 2.82, 5.03, 5.034, '#ffb545@plain')
    for x in (-1.12, 1.12):
        for z in (-3.25, 3.25): tyre(P, x, .46, z, .46, .28, L); P.cyl(.56, .56, .02, (x * 1.145 - (.02 if x < 0 else 0), .46, z), DARK, S(L, 22, 12, 8), 'x') if False else None
    return P


# ==== farm + yard machines (dimensions from machineryConfig.js / powerMachineryConfig.js) =============
def seat(P, x, y, z, L):
    P.box((.50, .12, .46), (x, y + .84, z), '#2b2d30@fabric', BV(L, .04)); P.box((.48, .52, .11), (x, y + 1.14, z - .25), '#2b2d30@fabric', BV(L, .04), rot=Matrix.Rotation(-.12, 3, 'X'))
def steering(P, y, z, y0, z0, L):
    P.lathe([(.165, -.016), (.182, 0), (.165, .016), (.148, 0), (.165, -.016)], (0, y, z), DARK, S(L, 20, 10), 'y', caps=False, rot=Matrix.Rotation(.78, 3, 'X')); bar(P, (0, y - .01, z + .01), (0, y0, z0), .02, DARK, 6)


def tractor(L):
    P = Part(); c = 'paint@carpaint'; b = BV(L, .04); n = S(L, 12, 7, 5)
    # bonnet with a rounded nose and slatted grille
    P.prism([(-.10, .88), (1.92, .88), (1.99, 1.05), (1.96, 1.42), (1.80, 1.58), (-.10, 1.72)], -.42, .42, c, 'x', BV(L, .07)); bx(P, -.30, .30, .92, 1.40, 1.955, 1.99, DARK, BV(L, .01))
    if L < 2:
        for k in range(6): bx(P, -.29, .29, .96 + k * .072, .985 + k * .072, 1.985, 2.0, '#5a5e62@paintedmetal')
        for s in (-1, 1):
            for k in range(5): P.box((.012, .22, .035), (s * .424, 1.26, .75 + k * .12), DARK, rot=Matrix.Rotation(.35, 3, 'X'))
            bx(P, s * .423, s * .428, 1.47, 1.51, .1, 1.7, '#ece8de@paintedmetal!')
    bx(P, -.30, .30, .55, .92, -.35, 1.75, DARK, b); P.box((1.5, .16, .18), (0, .52, 1.375), DARK, b); bx(P, -.34, .34, .50, 1.0, -1.85, -.2, '#3a3d40@paintedmetal', b); bx(P, -.82, .82, .70, .86, -1.46, -1.28, DARK, b)
    bx(P, -.26, .26, .55, .95, 1.75, 2.12, '#4a4d50@paintedmetal', BV(L, .03))
    # mudguards follow the big rear wheels
    for s in (-1, 1):
        rows = [[(s * x, .78 + math.sin(a) * .90, -1.375 + math.cos(a) * .90) for x in (.62, 1.22)] for a in [lerp(.35, math.pi - .1, k / S(L, 12, 7, 4)) for k in range(S(L, 12, 7, 4) + 1)]]
        P.grid(rows, c, True, s < 0); P.grid([[(x, y - .02, z) for x, y, z in r] for r in rows], c, True, s > 0); P.grid([[(s * .62, .95, -1.375 + math.cos(a) * .9), (s * .62, .78 + math.sin(a) * .9, -1.375 + math.cos(a) * .9)] for a in [lerp(.35, math.pi - .1, k / 8) for k in range(9)]], c, False, s < 0); P.grid([[(s * .60, .95, -1.375 + math.cos(a) * .9), (s * .60, .78 + math.sin(a) * .9, -1.375 + math.cos(a) * .9)] for a in [lerp(.35, math.pi - .1, k / 8) for k in range(9)]], c, False, s > 0)
        for z, z2 in ((.10, -.06), (-1.42, -1.36)): bar(P, (s * .60, 1.0 if z > 0 else 1.5, z), (s * .60, 2.72, z2), .032, DARK, n)
        bar(P, (s * .60, 1.72, -.72), (s * .60, 2.72, -.72), .024, DARK, n)
        bx(P, s * .62, s * .92, .52, .56, -.42, .06, STEEL, b); bx(P, s * .66, s * .90, .84, .88, -.40, -.1, STEEL, b) if L < 2 else None
    P.grid([[(x, 2.74 + .07 * (1 - (x / .78) ** 2) - (.05 if z > .1 else 0), z) for x in [lerp(-.76, .76, k / 6) for k in range(7)]] for z in (-1.62, -1.5, .06, .18)], c, True, True); bx(P, -.74, .74, 2.69, 2.73, -1.6, .14, '#d9d5ca@panel', b)
    P.cyl(.045, .045, .60, (-.46, 1.62, 1.05), STEEL, n); P.cyl(.075, .075, .42, (-.46, 1.72, 1.05), DARK, n); P.tube([(-.46, 2.2, 1.05), (-.46, 2.4, 1.05), (-.46, 2.47, .97)], .04, CH, n)
    if L < 2:
        P.cyl(.07, .06, .12, (.5, 2.80, -1.3), '#e8901c@glass', n); [bx(P, s * .45 - .07, s * .45 + .07, 2.60, 2.70, .15, .2, '#f2efe6@glass') for s in (-1, 1)]
        for s in (-1, 1): bar(P, (s * .33, .55, -1.80), (s * .42, .42, -2.45), .035, DARK, 6)
        bx(P, -.04, .04, .45, .52, -2.4, -1.7, DARK); [bx(P, s * .98 - .09, s * .98 + .09, 1.32, 1.42, -2.23, -2.20, '#b8281f@glass') for s in (-1, 1)]
    seat(P, 0, .78, -.65, L); steering(P, 1.93, -.17, 1.62, .05, L)
    return P
def tractorglass(L):
    P = Part(); bx(P, -.57, .57, 1.72, 2.68, -.025, -.012, 'pane@glass', rot=None); bx(P, -.57, .57, 1.80, 2.68, -1.45, -1.437, 'pane@glass')
    return P
def lampset(kind, L):
    P = Part()
    for s in (-1, 1):
        if kind == 'tractor': P.box((.17, .13, .03), (s * .245, 1.47, 1.925), 'lamp@glass', BV(L, .01))
        if kind == 'harvester': bx(P, s * .9 - .16, s * .9 + .16, 3.50, 3.64, 2.56, 2.60, 'lamp@glass', BV(L, .01)); bx(P, s * .4 - .10, s * .4 + .10, 3.52, 3.62, 2.56, 2.60, 'lamp@glass', BV(L, .01))
        if kind == 'forklift': P.cyl(.075, .075, .05, (s * .55, 2.33, 1.04), 'lamp@glass', S(L, 16, 9), 'z')
    return P


def harvester(L):
    P = Part(); c = 'paint@carpaint'; b = BV(L, .06); n = S(L, 12, 7, 5); w = '#ece8de@carpaint'
    P.prism([(-2.95, 1.25), (-2.6, .95), (.95, .95), (.95, 3.05), (-1.9, 3.15), (-2.85, 2.75), (-3.0, 2.2)], -1.42, 1.42, c, 'x', BV(L, .10)); bx(P, -.9, .9, .62, 1.1, -2.6, 2.2, DARK, b)
    P.prism([(-2.0, 3.10), (.75, 3.02), (.95, 3.42), (-2.15, 3.50)], -1.30, 1.30, DARK, 'x', BV(L, .04))
    for s in (-1, 1):
        for z0, z1 in ((-2.55, -1.35), (-1.25, -.15), (-.05, .85)): bx(P, s * 1.42, s * 1.45, 1.3, 2.72, z0, z1, c, BV(L, .04)); bx(P, s * 1.45, s * 1.465, 1.42, 1.72, z0 + .12, z1 - .12, DARK) if L < 2 else None
        bx(P, s * 1.46, s * 1.475, 2.34, 2.46, -2.5, .8, w + '!')
        if L == 0: [bx(P, s * 1.462, s * 1.475, 1.46 + k * .06, 1.485 + k * .06, z0 + .16, z0 + .85, '#4a4d50@paintedmetal') for k in range(4) for z0 in (-2.55, -1.25)]
    # cab
    bx(P, -1.15, 1.15, 1.95, 2.14, .75, 2.45, DARK, BV(L, .03)); bx(P, -1.18, 1.18, 2.12, 2.24, .75, 2.42, c, BV(L, .03)); bx(P, -1.12, 1.12, 2.2, 3.48, .72, .80, DARK)
    for x in (-1.12, 1.12):
        beam(P, (x, 2.2, 2.42), (x, 3.52, 2.52), .07, .09, DARK, BV(L, .01)); bx(P, x - .035, x + .035, 2.2, 3.52, .78, .87, DARK)
    bx(P, -1.28, 1.28, 3.48, 3.68, .55, 2.72, c, BV(L, .07)); seat(P, 0, 1.5, 1.15, L); steering(P, 2.65, 1.63, 2.25, 1.95, L)
    if L < 2:
        for s in (-1, 1): bar(P, (s * 1.18, 3.2, 2.5), (s * 1.62, 3.15, 2.62), .02, DARK, 5); P.box((.06, .42, .26), (s * 1.64, 3.0, 2.62), DARK, BV(L, .02)); 
        for k in range(5): bx(P, 1.28, 1.72, .75 + k * .29, .79 + k * .29, 1.45, 1.85, STEEL)
        for z in (1.42, 1.88): bar(P, (1.72, .7, z), (1.72, 2.95, z), .022, '#e2b33a@paintedmetal', 6)
        P.cyl(.09, .08, .14, (-.9, 3.68, 1.0), '#e8901c@glass', n)
    P.tube([(-1.15, 2.95, -1.6), (-1.35, 3.62, -1.55), (-1.35, 3.72, -.6), (-1.35, 3.70, .35)], .17, c, S(L, 14, 8, 5)); P.cyl(.11, .11, .75, (1.0, 3.4, -1.7), CH, n)
    # feeder house down to the header (header centre z 3.1, y 0.8)
    P.prism([(1.2, .95), (1.2, 1.75), (2.70, 1.10), (2.70, .42)], -.62, .62, c, 'x', BV(L, .03))
    bx(P, -2.8, 2.8, .36, .46, 2.52, 3.66, c, BV(L, .02)); bx(P, -2.8, 2.8, .40, 1.12, 2.50, 2.58, c, BV(L, .02))
    for s in (-1, 1): P.prism([(2.50, .34), (3.72, .34), (4.02, .22), (3.70, .85), (2.95, 1.16), (2.50, 1.16)], s * 2.8 - .04, s * 2.8 + .04, c, 'x'); bar(P, (s * 2.72, 1.05, 2.55), (s * 2.72, .82, 3.25), .035, DARK, 6)
    P.cyl(.15, .15, 5.5, (-2.75, .62, 2.86), STEEL, S(L, 14, 8, 5), 'x')
    if L < 2:
        k = 0
        for i in range(S(L, 56, 28)):  # auger flights, feeding to the middle
            t = i / S(L, 56, 28); x = lerp(-2.7, 2.7, t); a = (t if t < .5 else 1 - t) * 2 * math.pi * 7; P.box((.03, .16, .10), (0, .20, 0), STEEL, m=move(x, .62, 2.86) @ turn(a, 'X'))
        for i in range(S(L, 38, 19)): x = lerp(-2.7, 2.7, (i + .5) / S(L, 38, 19)); P.prism([(x - .03, 3.64), (x + .03, 3.64), (x, 3.84)], .37, .40, CH, 'y')
    return P
def harvesterglass(L):
    P = Part(); P.add([(-1.08, 2.24, 2.44), (1.08, 2.24, 2.44), (1.08, 3.46, 2.53), (-1.08, 3.46, 2.53)], [(0, 1, 2, 3), (3, 2, 1, 0)], 'pane@glass', False)
    for x in (-1.13, 1.13): bx(P, x - .006, x + .006, 2.24, 3.46, .88, 2.40, 'pane@glass')
    return P
def reel(L):
    """Spinning reel, 5.6 m wide, axis along x."""
    P = Part(); y = '#e2b33a@paintedmetal'; P.cyl(.06, .06, 5.3, (-2.65, 0, 0), DARK, S(L, 12, 7, 5), 'x')
    for k in range(6):
        a = k * math.pi / 3; T = turn(a, 'X'); bar(P, (-2.65, .34, 0), (2.65, .34, 0), .022, y, S(L, 8, 5, 4), m=T)
        for x in (-2.6, -1.3, 0, 1.3, 2.6): bx(P, x - .02, x + .02, .04, .34, -.03, .03, y, m=T)
        if L == 0: [bar(P, (-2.5 + i * .227, .34, 0), (-2.5 + i * .227, .28, -.14), .006, STEEL, 4, m=T) for i in range(23)]
    return P


def forklift(L):
    P = Part(); c = 'paint@carpaint'; b = BV(L, .05); n = S(L, 12, 7, 5)
    P.prism([(-1.38, .24), (.95, .24), (1.0, .55), (.82, .78), (.10, .62), (.05, .80), (-.72, 1.16), (-1.22, 1.22), (-1.42, 1.05), (-1.46, .55)], -.70, .70, c, 'x', BV(L, .05)); P.prism([(-1.40, .26), (-.95, .26), (-.95, 1.24), (-1.24, 1.26), (-1.47, 1.08), (-1.5, .55)], -.74, .74, '#3a3d42@paintedmetal', 'x', BV(L, .05))
    bx(P, -.76, .76, .20, .34, -1.1, .9, DARK, BV(L, .03))
    for s in (-1, 1):
        P.tube([(s * .64, 1.05, -.98), (s * .64, 2.1, -.92), (s * .62, 2.44, -.80)], .035, DARK, n); P.tube([(s * .64, .70, .82), (s * .64, 1.9, .62), (s * .62, 2.44, .48)], .035, DARK, n)
        bx(P, s * .40 - .06, s * .40 + .06, .12, 2.42, 1.08, 1.24, STEEL, BV(L, .01)); bx(P, s * .40 - .035, s * .40 + .035, .2, 2.30, 1.24, 1.30, '#5a5e62@steel')
        P.prism([(1.42, .10), (2.78, .10), (2.80, .115), (1.46, .16), (1.46, 1.0), (1.42, 1.0)], s * .43 - .06, s * .43 + .06, '#5a5e62@steel', 'x')
    bx(P, -.70, .70, 2.42, 2.50, -.90, .62, DARK, BV(L, .03)); bx(P, -.55, .55, .55, .67, 1.28, 1.43, DARK, BV(L, .01)); bx(P, -.55, .55, .95, 1.07, 1.28, 1.43, DARK, BV(L, .01)); bx(P, -.44, .44, 2.32, 2.42, 1.06, 1.24, STEEL); bx(P, -.44, .44, .22, .34, 1.06, 1.24, STEEL)
    if L < 2:
        for k in range(5): z = -.75 + k * .30; bx(P, -.62, .62, 2.50, 2.535, z, z + .05, DARK)
        P.cyl(.035, .035, 2.0, (0, .3, 1.15), CH, n); P.cyl(.06, .055, .10, (0, 2.52, -.8), '#e8901c@glass', n); [bx(P, s * .5 - .07, s * .5 + .07, .95, 1.05, -1.49, -1.47, '#b8281f@glass') for s in (-1, 1)]; bar(P, (-.17, .75, .28), (-.17, 1.08, .24), .012, DARK, 5); bar(P, (.28, .8, .30), (.28, 1.12, .27), .012, DARK, 5)
    seat(P, 0, .35, -.35, L); steering(P, 1.50, .13, .85, .55, L)
    return P
def crate(L):
    """Pallet + crate on the forks, 1.1 x 1 m, resting at y 0.25."""
    P = Part(); w = '#a5845f@timber'; b = BV(L, .006)
    for z in (1.40, 1.60, 1.90, 2.20, 2.40): bx(P, -.6, .6, .375, .40, z - .07, z + .07, w, b)
    for x in (-.53, 0, .53): bx(P, x - .06, x + .06, .25, .375, 1.35, 2.45, w, b)
    for f, W, d in (('z', 1.1, .5), ('-z', 1.1, .5), ('x', 1.0, .55), ('-x', 1.0, .55)):
        T = move(0, 0, 1.9) @ turn(FACE[f])
        for k in range(5): y = .40 + k * .15; bx(P, -W / 2, W / 2, y + .006, y + .144, d - .03, d - .004, '#b8925f@timber', b, m=T)
        for x in (-W / 2 + .05, W / 2 - .05): bx(P, x - .05, x + .05, .40, 1.15, d - .005, d + .02, w, b, m=T)
    bx(P, -.5, .5, .42, 1.10, 1.45, 2.35, '#6d5641@timber'); bx(P, -.55, .55, 1.13, 1.155, 1.4, 2.4, '#b8925f@timber', b)
    return P
def tractorwheel(L):
    """Unit wheel (r 1, width 1 along x, hub outward +x) with chevron lugs."""
    P = Part(); n = S(L, 36, 18, 10)
    P.lathe([(.60, -.5), (.86, -.5), (.94, -.36), (.955, 0), (.94, .36), (.86, .5), (.60, .5)], slot=RUB, seg=n, axis='x', caps=False)
    if L < 2:
        m = 18
        for k in range(m):
            for s in (-1, 1):
                a = 2 * math.pi * (k + (.5 if s > 0 else 0)) / m; P.box((.52, .07, .075), (s * .235, .965, 0), RUB, m=turn(a, 'X') @ move(0, 0, 0), rot=Matrix.Rotation(s * .0, 3, 'Y') @ Matrix.Rotation(s * .55 * .3, 3, 'Y'))
    P.lathe([(.61, .47), (.57, .42), (.55, .12), (.48, .06), (.30, .10), (.24, .22), (.22, .30), (0, .31)], slot='rim@paintedmetal', seg=S(L, 26, 14, 8), axis='x', caps=False); P.lathe([(0, -.30), (.55, -.30), (.61, -.47)], slot='rim@paintedmetal', seg=S(L, 26, 14, 8), axis='x', caps=False)
    if L == 0: [P.cyl(.03, .03, .05, (.08, .38 * math.cos(a), .38 * math.sin(a)), STEEL, 6, 'x') for a in [2 * math.pi * k / 8 for k in range(8)]]
    return P


def bike(L):
    P = Part(); f = 'paint@carpaint'; n = S(L, 10, 6, 4)
    for z in (-.52, .52):
        P.lathe([(.318, -.012), (.34, -.014), (.355, 0), (.34, .014), (.318, .012)], (0, .355, z), RUB, S(L, 36, 20, 12), 'x', caps=False); P.lathe([(.318, .012), (.300, .010), (.300, -.010), (.318, -.012)], (0, .355, z), CH, S(L, 36, 20, 12), 'x', caps=False)
        P.cyl(.022, .022, .09, (-.045, .355, z), CH, S(L, 10, 6), 'x')
        for k in range(S(L, 20, 10, 6)): a = 2 * math.pi * k / S(L, 20, 10, 6); bar(P, ((-1) ** k * .02, .355, z), (0, .355 + math.sin(a) * .305, z + math.cos(a) * .305), .0022, CH, 3)
    bb, st, hd, hb = (0, .29, -.05), (0, .74, -.215), (0, .80, .36), (0, .66, .40)
    for a, b2, r in ((bb, st, .016), (bb, hb, .021), (st, hd, .017), (hb, hd, .020)): bar(P, a, b2, r, f, n)
    for s in (-1, 1): bar(P, (s * .03, bb[1], bb[2]), (s * .045, .355, -.52), .009, f, n); bar(P, (0, .72, -.21), (s * .045, .355, -.52), .008, f, n); P.tube([(s * .02, .66, .405), (s * .05, .60, .42), (s * .05, .355, .52)], [.012, .013, .008], f, n)
    bar(P, st, (0, .84, -.245), .013, DARK, n); P.tube([(0, .855, -.36), (0, .862, -.28), (0, .858, -.18), (0, .85, -.08)], [(.055, .016), (.06, .018), (.032, .016), (.014, .012)], '#1c1d1f@rubber', S(L, 12, 7, 5))
    bar(P, hd, (0, .95, .36), .015, DARK, n); bar(P, (0, .95, .36), (0, .955, .44), .014, DARK, n); P.tube([(-.21, .92, .49), (-.215, .955, .50), (-.19, .96, .445), (0, .96, .44), (.19, .96, .445), (.215, .955, .50), (.21, .92, .49)], .012, DARK, n)
    P.lathe([(.088, -.003), (.092, 0), (.088, .003)], (.05, .29, -.05), STEEL, S(L, 28, 14, 8), 'x', caps=True)
    for s in (-1, 1): bar(P, (s * .07, .29, -.05), (s * .08, .29 - s * .12, -.05 + s * .12), .010, DARK, n); P.box((.09, .02, .07), (s * .13, .29 - s * .125, -.05 + s * .125), DARK, BV(L, .005))
    bar(P, (.05, .378, -.05), (.05, .40, -.52), .004, DARK, 4); bar(P, (.05, .202, -.05), (.05, .31, -.52), .004, DARK, 4); P.cyl(.045, .045, .02, (.04, .355, -.52), STEEL, S(L, 14, 8), 'x')
    if L == 0: P.cyl(.035, .035, .16, (0, .40, .10), '#d9dcd8@panel', 12, rot=Matrix.Rotation(.75, 3, 'X')); P.cyl(.02, .02, .02, (0, .80, -.30), '#c8281f@glass', 8, 'z')
    return P


AN = dict(ao=.65, ao_dist=.25, rays=20, ground=0); VE = dict(ao=.8, ao_dist=.45, rays=20, ground=0); PL = dict(ao=.6, ao_dist=1.2, rays=16)
put('cow.body', cow, AN, angle=80); put('cow.leg', lambda L: leg(L, .70, .105, .058, .062, 'cream@skin', '#2c2522@plain'), dict(ao=.5, ao_dist=.15, rays=14), angle=60)
put('sheep.body', sheep, AN, angle=80); put('sheep.leg', lambda L: leg(L, .35, .062, .032, .034, 'coat@skin', '#1f1b19@plain'), dict(ao=.5, ao_dist=.1, rays=14), angle=60)
put('kelpie.body', dogbody, AN, angle=80); put('dog.body', lambda L: dogbody(L, False), AN, angle=80); put('dog.tail', dogtail, {}); put('dog.leg', lambda L: leg(L, .32, .042, .022, .026, 'coat@carpet', 'patch@carpet'), dict(ao=.4, ao_dist=.08, rays=12), angle=60)
put('bird', bird, {}, angle=60); put('gull', lambda L: bird(L, True), {}, angle=60)
for k in AIR:
    make = (lambda L, k=k: plane(k, L)) if k != 'prop' else bush
    for L in (2, 1, 0): make(L)
    put('air.' + k, make, PL, **META[k]); put(f'air.{k}.gear', lambda L, k=k: planegear(k, L), dict(ao=.6, ao_dist=.4, rays=14))
put('air.propeller', propeller, {}); put('air.prop.glass', bushglass, {})
for f in (tug, bagcart, fueltruck, apronbus): put('apron.' + f.__name__, f, VE)
put('tractor.body', tractor, VE); put('tractor.glass', tractorglass, {}); put('tractor.lamps', lambda L: lampset('tractor', L), {})
put('harvester.body', harvester, VE); put('harvester.glass', harvesterglass, {}); put('harvester.lamps', lambda L: lampset('harvester', L), {}); put('harvester.header', reel, {})
put('forklift.body', forklift, VE); put('forklift.lamps', lambda L: lampset('forklift', L), {}); put('forklift.load', crate, dict(ao=.7, ao_dist=.25, rays=16)); put('wheel.farm', tractorwheel, dict(ao=.7, ao_dist=.2, rays=16)); put('bike', bike, {})
pk.save()
