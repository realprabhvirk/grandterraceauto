"""Civic, airport, farm and industry structures.   blender -b --factory-startup --python tools/blender/works.py
Dimensions follow the colliders in src/city/landmarks.js, airport/airport.js, rural/farms.js and industry/*.js."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

ONLY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []   # names (or starts of names) -> only those, into the _test pack
pk = Pack('_test' if ONLY else 'works')
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
DARK, STEEL, GAL, CONC = '#2b2d30@paintedmetal', '#8d9396@steel', '#b6bcbf@steel', '#b9b4a8@concrete'
GLASS = '#2f434f@glass!'
def put(mid, fn, ao=None, **k):
    if ONLY and not any(mid.startswith(o) for o in ONLY): return
    P = fn(0); rooms = any(s.split('@')[0] in ('home', 'office', 'shop') for s in P.s)
    if rooms: k['rooms'] = True
    add_model(pk, mid, fn, ao, **k)
def arch(P, w, y, z0, z1, slot, seg, r1=None, m=None):
    """Half ring (or half disc when r1 is None) of radius w/2 standing on height y."""
    r = w / 2; A = [math.pi * k / seg for k in range(seg + 1)]
    if r1 is None: P.prism([(math.cos(a) * r, y + math.sin(a) * r) for a in A], z0, z1, slot, 'z', m=m)
    else: P.prism([(math.cos(a) * r1, y + math.sin(a) * r1) for a in A] + [(math.cos(a) * r, y + math.sin(a) * r) for a in reversed(A)], z0, z1, slot, 'z', m=m)
def lattice(P, a, b, w, L, slot, n, r=.05):
    """Square lattice mast between two points (legs + zigzag)."""
    A, B = Vector(a), Vector(b); d = (B - A).normalized(); x = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized() * w / 2; y = d.cross(x).normalized() * w / 2
    c = [x + y, x - y, -x - y, -x + y]; g = S(L, 6, 4, 3)
    for k in c: bar(P, A + k, B + k, r * 1.4, slot, g)
    if L < 2:
        for i in range(n):
            p, q = A.lerp(B, i / n), A.lerp(B, (i + 1) / n)
            for j in range(4): u, v = c[j], c[(j + 1) % 4]; bar(P, p + (u if i % 2 else v), q + (v if i % 2 else u), r * .7, slot, S(L, 5, 3)); bar(P, q + u, q + v, r * .7, slot, S(L, 5, 3)) if L == 0 else None


# ==== City Hall ======================================================================================
ST, TR, CP, BRZ = '#d9c69f@render', '#efe6d2@render', '#4f8f7a@paintedmetal', '#5a4630@paintedmetal'
def window(P, w, h, L, m, floor=.8, arched=True):
    """Tall stone-framed window, sill at the frame's origin."""
    a = w / 2; pane(P, -a, a, 0, h, .03, 'office', -floor, 1, m); b = BV(L, .015)
    for s in (-1, 1): bx(P, s * a, s * (a + .2), -.1, h, 0, .16, TR, b, m)
    bx(P, -a - .3, a + .3, -.28, -.08, 0, .3, TR, b, m)
    if arched: arch(P, w, h, .0, .04, GLASS, S(L, 14, 7, 4), m=m); arch(P, w + .4, h, 0, .16, TR, S(L, 14, 7, 4), a, m); P.box((.24, .42, .26), (0, h + a + .12, .1), TR, b, m=m)
    else: bx(P, -a - .3, a + .3, h, h + .24, 0, .22, TR, b, m)
    if L < 2:
        t = '#f2ede2@paintedmetal'; bx(P, -.03, .03, 0, h, .03, .08, t, 0, m); bx(P, -a, a, h - .03, h + .03, .03, .09, t, 0, m)
        for k in range(1, 3): bx(P, -a, a, h * k / 3 - .02, h * k / 3 + .02, .03, .07, t, 0, m)
def cityhall(L):
    P = Part(); b = BV(L, .04)
    bx(P, -14, 14, 0, 9, -28, -4, ST); bx(P, -14.14, 14.14, 0, 1.05, -28.14, -3.86, '#c4b18b@concrete', b); bx(P, -14.12, 14.12, 4.95, 5.2, -28.12, -3.88, TR, b)
    # cornice: three stepped courses, dentils, balustrade
    for i, (e, y0, y1) in enumerate(((.18, 8.35, 8.62), (.42, 8.62, 8.85), (.62, 8.85, 9.1))): bx(P, -14 - e, 14 + e, y0, y1, -28 - e, -4 + e, TR, b)
    for f, w, d in (('z', 28, 4.0), ('-z', 28, 28.0), ('x', 24, 14.0), ('-x', 24, 14.0)):
        T = at(0, 0, -4, 'z') if f == 'z' else at(0, 0, -28, '-z') if f == '-z' else at(14, 0, -16, 'x') if f == 'x' else at(-14, 0, -16, '-x'); h = w / 2
        if L == 0:
            for k in range(int(w / .62)): x = -h + .3 + k * .62; bx(P, x, x + .26, 8.42, 8.6, .16, .36, TR, m=T)
        n = int(w // 4)
        for k in range(n + 1): x = -h + .3 + k * (w - .6) / n; bx(P, x - .3, x + .3, 9.1, 10.1, -.42, .12, TR, b, T); P.box((.72, .12, .66), (x, 10.12, -.15), TR, b, m=T)
        bx(P, -h, h, 9.86, 10.0, -.3, 0, TR, b, T); bx(P, -h, h, 9.1, 9.24, -.3, 0, TR, b, T)
        if L < 2:
            for k in range(int(w / S(L, .4, .8))): x = -h + .4 + k * S(L, .4, .8); P.lathe([(.05, 9.24), (.10, 9.42), (.045, 9.68), (.07, 9.86)], (0, 0, 0), TR, S(L, 7, 4), caps=False, m=T @ move(x, 0, -.15))
        else: bx(P, -h, h, 9.2, 9.9, -.18, -.1, TR, 0, T)
        xs = (-12, -9, 9, 12) if f == 'z' else [(-h + (k + .5) * w / 6) for k in range(6)]
        for x in xs: window(P, 1.4, 2.0, L, T @ move(x, 1.75, 0)); window(P, 1.3, 1.7, L, T @ move(x, 5.75, 0), arched=False)
        for x in ((-13.6, -10.5, -7.4, 7.4, 10.5, 13.6) if f == 'z' else [(-h + k * w / 6) * .985 for k in range(7)]): bx(P, x - .32, x + .32, 1.05, 8.35, 0, .14, TR, b, T); bx(P, x - .42, x + .42, 7.95, 8.35, 0, .22, TR, b, T); bx(P, x - .42, x + .42, 1.05, 1.4, 0, .22, TR, b, T)
    # portico: steps (climbable, see landmarks.js), six fluted columns, entablature, pediment
    for k in range(6): bx(P, -7, 7, k * .2, (k + 1) * .2, -4, -k * .25, '#cfc3ab@concrete', BV(L, .015))
    n = S(L, 24, 12, 8)
    for k in range(6):
        x = -6 + k * 2.4; T = move(x, 1.2, -1.95); P.box((.98, .16, .98), (0, .08, 0), TR, b, m=T)
        P.lathe([(.47, .16), (.5, .24), (.47, .32), (.40, .36), (.42, .42), (.38, .48), (.385, 2.4), (.335, 6.2), (.37, 6.26), (.335, 6.32), (.36, 6.4), (.48, 6.62)], slot=TR, seg=n, m=T, caps=False); P.box((1.02, .18, 1.02), (0, 6.71, 0), TR, b, m=T)
        if L == 0: [bar(P, (.383 * math.cos(a), .5, .383 * math.sin(a)), (.334 * math.cos(a), 6.18, .334 * math.sin(a)), .022, '#e6dbc4@render', 4, m=T) for a in [2 * math.pi * i / 16 for i in range(16)]]
    bx(P, -7.1, 7.1, 8.0, 8.95, -4, -1.4, TR, b); bx(P, -7.3, 7.3, 8.95, 9.15, -4, -1.2, TR, b)
    P.prism([(-7.3, 9.15), (7.3, 9.15), (0, 11.5)], -4, -1.55, ST, 'z')
    for s in (-1, 1): beam(P, (s * 7.45, 9.2, -2.55), (0, 11.62, -2.55), 2.9, .24, TR, b)
    P.lathe([(0, 0), (.78, .02), (.82, .08), (.7, .1)], (0, 9.98, -1.55), TR, S(L, 28, 14, 8), 'z', caps=False); P.lathe([(0, .06), (.62, .07)], (0, 9.98, -1.55), CP, S(L, 28, 14, 8), 'z', caps=False)
    for x in (-3.2, 0, 3.2):  # bronze doors
        T = move(x, 1.2, -3.98); bx(P, -1.0, 1.0, 0, 3.4, 0, .1, BRZ, 0, T); arch(P, 2.0, 3.4, 0, .06, GLASS, S(L, 14, 7, 4), m=T); arch(P, 2.5, 3.4, 0, .22, TR, S(L, 14, 7, 4), 1.0, T); [bx(P, s * 1.0, s * 1.25, 0, 3.4, 0, .22, TR, b, T) for s in (-1, 1)]
        if L < 2: [bx(P, s * .5 - .36, s * .5 + .36, y, y + .85, .1, .14, '#6d5740@paintedmetal', BV(L, .02), T) for s in (-1, 1) for y in (.25, 1.3, 2.35)]; bx(P, -.015, .015, 0, 3.4, .1, .13, DARK, 0, T); [bar(P, (s * .1, 1.2, .2), (s * .1, 1.9, .2), .022, '#d1a84a@steel', 6, T) for s in (-1, 1)]
        P.sphere(.18, (0, 5.9, 1.0), '#fff0cf@glass', S(L, 12, 7), S(L, 8, 5), m=T) if L < 2 else None
    # roof of the hall + tower
    bx(P, -13.7, 13.7, 9.1, 9.3, -27.7, -4.3, '#8a8a86@concrete'); C = move(0, 0, -9)
    bx(P, -3, 3, 9, 26, -3, 3, ST, 0, C); bx(P, -3.25, 3.25, 9, 10.6, -3.25, 3.25, TR, b, C); bx(P, -3.2, 3.2, 17.3, 17.65, -3.2, 3.2, TR, b, C)
    bx(P, -3.4, 3.4, 26, 31, -3.4, 3.4, '#e6dcc4@render', 0, C)
    for e, y0, y1 in ((.35, 25.5, 25.9), (.65, 25.9, 26.2), (.3, 30.5, 30.8), (.7, 30.8, 31.15)): bx(P, -3.4 - e + .1, 3.4 + e - .1, y0, y1, -3.4 - e + .1, 3.4 + e - .1, TR, b, C)
    for f in FACE:
        T = C @ turn(FACE[f])
        for x in (-2.6, 2.6): bx(P, x - .4, x + .4, 10.6, 25.5, 2.95, 3.16, TR, b, T)
        window(P, 1.1, 3.2, L, T @ move(0, 11.9, 3.0)); window(P, 1.1, 3.6, L, T @ move(0, 19.2, 3.0))
        # clock face
        n = S(L, 40, 20, 12); P.lathe([(0, 0), (1.92, .001)], (0, 28.5, 3.405), '#f6f2e6@panel', n, 'z', caps=False, m=T); P.lathe([(1.92, 0), (1.95, .1), (2.15, .12), (2.25, 0)], (0, 28.5, 3.40), '#c9a24a@steel', n, 'z', caps=False, m=T)
        for h in range(12): a = h * math.pi / 6; P.box((.16 if h % 3 == 0 else .09, .42 if h % 3 == 0 else .3, .02), (0, 1.6, 0), '#1c1d20@plain!', m=T @ move(0, 28.5, 3.425) @ turn(-a, 'Z'))
        # belfry openings
        bx(P, -.75, .75, 31.5, 33.0, 2.4, 2.63, DARK, 0, T); arch(P, 1.5, 33.0, 2.4, 2.63, DARK, S(L, 12, 6, 4), m=T); arch(P, 2.0, 33.0, 2.6, 2.75, TR, S(L, 12, 6, 4), .75, T)
        if L < 2: [bx(P, -.75, .75, 31.6 + k * .22, 31.66 + k * .22, 2.6, 2.7, '#8a7a5c@timber', 0, T) for k in range(7)]
        for x in (-2.35, 2.35): P.lathe([(.22, 0), (.26, .5), (.05, 1.3), (0, 1.5)], (x, 34.2, 2.35), CP, S(L, 8, 5), m=T, caps=False) if f in ('z', '-z') else None
    bx(P, -2.6, 2.6, 31, 34.2, -2.6, 2.6, '#cfc3ab@render', 0, C); bx(P, -2.95, 2.95, 34.0, 34.3, -2.95, 2.95, TR, b, C)
    P.lathe([(3.9, 34.3), (3.2, 35.2), (2.3, 37.4), (1.1, 40.0), (.12, 41.6), (.12, 42.0)], slot=CP, seg=4, m=C @ turn(math.pi / 4), smooth=False); P.sphere(.28, (0, 42.1, 0), '#d1a84a@steel', S(L, 14, 8), S(L, 10, 6), m=C); bar(P, (0, 42.2, 0), (0, 43.9, 0), .04, '#d1a84a@steel', 6, C)
    return P


# ==== Stadium: polygon ring exactly as the colliders ==================================================
SA, SB, NS, TIERS, GATE = 44, 34, 28, 5, 21
def ringp(o, k): a = (k - .5) / NS * 2 * math.pi; return (SA - 12 + o) * math.cos(a), (SB - 12 + o) * math.sin(a)
def stadium(L):
    P = Part(); b = BV(L, .03)
    def seg(k, o0, o1, y0, y1, slots):
        """Block between ring offsets; slots: top, inner face, outer face."""
        (ax, az), (bx_, bz), (cx, cz), (dx, dz) = ringp(o0, k), ringp(o0, k + 1), ringp(o1, k + 1), ringp(o1, k); t, i, o = slots
        P.add([(ax, y1, az), (bx_, y1, bz), (cx, y1, cz), (dx, y1, dz)], [(0, 1, 2, 3)], t, False); P.add([(ax, y0, az), (bx_, y0, bz), (bx_, y1, bz), (ax, y1, az)], [(0, 1, 2, 3)], i, False)
        if o: P.add([(dx, y0, dz), (cx, y0, cz), (cx, y1, cz), (dx, y1, dz)], [(3, 2, 1, 0)], o, False)
        for q, r, s in (((ax, az), (dx, dz), 1), ((bx_, bz), (cx, cz), -1)): P.add([(q[0], y0, q[1]), (r[0], y0, r[1]), (r[0], y1, r[1]), (q[0], y1, q[1])], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], CONC, False)
    def along(o, k, t): (x0, z0), (x1, z1) = ringp(o, k), ringp(o, k + 1); return lerp(x0, x1, t), lerp(z0, z1, t)
    for k in range(NS):
        if k == GATE: continue
        for t in range(TIERS): seg(k, 2.4 * t - 1.25, 2.4 * t + (1.9 if t == TIERS - 1 else 1.2), 0, 1.4 + 2.4 * t, ('#a8a49a@concrete', '#c3bdb0@concrete', None)); 
        seg(k, 11.5, 12.5, 0, 15, ('#cfcabd@concrete', '#c9c4b8@panel', '#d8d2c4@panel' if k % 2 else '#c4bdae@panel'))
        for t in range(TIERS):
            y = 1.4 + 2.4 * t; col = '#2f6fc0' if (t + (k // 4)) % 2 else '#e8e4dc'
            for o in (-.75, .25):  # continuous seat rows (single seats are instanced close up)
                q0, q1 = along(2.4 * t + o, k, .07), along(2.4 * t + o, k, .93); d = Vector((q1[0] - q0[0], 0, q1[1] - q0[1])).normalized(); nrm = Vector((-d.z, 0, d.x)); nrm = nrm if nrm.dot(Vector((q0[0], 0, q0[1]))) > 0 else -nrm
                for dn, y0, y1, w in ((0, .36, .42, .30), (.19, .42, .78, .05)): beam(P, (q0[0] + nrm.x * dn, y + (y0 + y1) / 2, q0[1] + nrm.z * dn), (q1[0] + nrm.x * dn, y + (y0 + y1) / 2, q1[1] + nrm.z * dn), w, y1 - y0, col + '@paintedmetal')
            if t and L < 2:  # aisle steps up to this tier
                q, q2 = along(2.4 * t - 1.25, k, .02), along(2.4 * t - 1.75, k, .02); mid = along(2.4 * t - 1.25, k, .0); a = math.atan2(q[0], q[1])
                for j in range(5): P.box((1.0, .4, .22), (0, y - 2.4 + .2 + j * .4, -.95 + j * .21), '#d9a93a@concrete' if j == 4 else CONC, m=Matrix.Translation((q[0], 0, q[1])) @ turn(math.atan2(q[0] - q2[0], q[1] - q2[1])))
        # hoardings on the pitch side
        c = ('#1f6a4a', '#2f6fc0', '#c8322a', '#e2b33a')[k % 4]; q0, q1 = along(-1.36, k, .01), along(-1.36, k, .99); beam(P, (q0[0], .5, q0[1]), (q1[0], .5, q1[1]), .08, .9, c + '@panel', b)
        q0, q1 = along(-1.2, k, 0), along(-1.2, k, 1); bar(P, (q0[0], 2.3, q0[1]), (q1[0], 2.3, q1[1]), .03, GAL, S(L, 6, 4, 3)); bar(P, (q0[0], 1.4, q0[1]), (q0[0], 2.3, q0[1]), .03, GAL, S(L, 6, 4, 3))
        # outer wall: fins, arched openings, coping
        q = ringp(12.5, k); a = math.atan2(q[0], q[1]); P.box((.7, 15.6, 1.1), (q[0], 7.8, q[1]), '#e4ded0@render', BV(L, .05), rot=Matrix.Rotation(a, 3, 'Y'))
        q0, q1 = ringp(12.55, k), ringp(12.55, k + 1); ln = math.hypot(q1[0] - q0[0], q1[1] - q0[1]); d = Vector((q1[0] - q0[0], 0, q1[1] - q0[1])); yaw = math.atan2(d.x, d.z) - math.pi / 2; T = Matrix.Translation(((q0[0] + q1[0]) / 2, 0, (q0[1] + q1[1]) / 2)) @ turn(yaw)
        if (T.to_3x3() @ Vector((0, 0, 1))).dot(Vector((q0[0], 0, q0[1]))) < 0: T = T @ turn(math.pi)
        w = ln * .5; bx(P, -w / 2, w / 2, 0, 2.6, .0, .06, DARK, 0, T); arch(P, w, 2.6, 0, .06, DARK, S(L, 12, 6, 4), m=T); arch(P, w + .5, 2.6, 0, .18, '#e4ded0@render', S(L, 12, 6, 4), w / 2, T)
        bx(P, -w / 2, w / 2, 8.2, 10.6, 0, .06, GLASS, 0, T); bx(P, -w / 2 - .2, w / 2 + .2, 7.95, 8.2, 0, .25, '#e4ded0@render', b, T); bx(P, -w / 2 - .2, w / 2 + .2, 10.6, 10.85, 0, .25, '#e4ded0@render', b, T); bx(P, -ln / 2, ln / 2, 12.6, 13.9, 0, .1, '#1f6a4a@panel', 0, T)
        if L == 0: [bx(P, x - .03, x + .03, 8.2, 10.6, .06, .1, DARK, 0, T) for x in (-w / 4, 0, w / 4)]
    # cantilever roofs over the long stands
    for s in (-1, 1):
        zc = s * (SB - 4.5); n = S(L, 10, 6, 3)
        for up in (True, False): P.grid([[(x, 15.55 + 1.5 * (1 - (j / n)) ** 1.6 * 1.0 + (.12 if up else 0), zc + s * (-5.6 + 11.0 * j / n)) for j in range(n + 1)] for x in (-16, 16)], '#eeeae0@fabric' if up else '#d8d4ca@fabric', True, (s > 0) == up)
        for x in [-15.6 + 5.2 * k for k in range(7)]:
            bar(P, (x, 15.0, s * (SB - .2)), (x, 17.1, zc - s * 5.4), .11, '#f0ede4@paintedmetal', S(L, 8, 5, 4)); bar(P, (x, 11.5, s * (SB - .6)), (x, 16.2, zc - s * 1.2), .08, '#f0ede4@paintedmetal', S(L, 8, 5, 4)); bar(P, (x, 0, s * (SB + .9)), (x, 16.4, s * (SB + .7)), .16, '#f0ede4@paintedmetal', S(L, 10, 6, 4)) if s > 0 or abs(x) > 8 else None
        bar(P, (-16, 17.05, zc - s * 5.5), (16, 17.05, zc - s * 5.5), .12, '#f0ede4@paintedmetal', S(L, 8, 5, 4))
    # floodlight masts
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * (SA - 3), sz * (SB - 3); lattice(P, (x, 0, z), (x, 30, z), .8, L, GAL, 14, .05); P.box((1.4, .5, 1.4), (x, .25, z), CONC, b)
            T = move(x, 30, z) @ turn(math.atan2(-sx * SA, -sz * SB)); bx(P, -2.3, 2.3, 0, 2.8, -.2, -.08, DARK, 0, T)
            for i in range(6):
                for j in range(4): c = (-1.9 + i * .76, .4 + j * .66, 0); P.lathe([(.12, -.1), (.29, .12), (.3, .14), (.0, .15)], c, [DARK, DARK, '#fff6df@glass'], S(L, 12, 7, 4), 'z', m=T, caps=False)
    return P
def seat4(L):
    """Four tip-up seats, 2.1 m wide, over the plain row in the stand."""
    P = Part(); c = 'paint@paintedmetal'
    for k in range(4):
        x = -.79 + k * .527
        if L == 0: P.tube([(x, .45, -.17), (x, .43, 0), (x, .46, .15), (x, .62, .20), (x, .84, .235)], [(.21, .035), (.23, .03), (.23, .035), (.22, .028), (.19, .022)], c, 10); [bar(P, (x + s * .25, .0, .1), (x + s * .25, .5, .1), .015, DARK, 5) for s in (-1, 1)]
        else: bx(P, x - .22, x + .22, .40, .47, -.2, .18, c); bx(P, x - .21, x + .21, .47, .84, .17, .23, c)
    return P
def goal(L):
    P = Part(); w = '#f6f4ee@paintedmetal'; n = S(L, 10, 6, 4)
    P.tube([(-3.66, 0, 0), (-3.66, 2.44, 0), (3.66, 2.44, 0), (3.66, 0, 0)], .06, w, n); [P.tube([(s * 3.66, 2.44, 0), (s * 3.66, 2.3, -.9), (s * 3.66, 0, -1.9)], .025, w, n) for s in (-1, 1)]; bar(P, (-3.66, .03, -1.9), (3.66, .03, -1.9), .025, w, n)
    if L < 2:
        m = S(L, 24, 12)
        for k in range(m + 1): x = lerp(-3.66, 3.66, k / m); P.tube([(x, 2.42, 0), (x, 2.28, -.9), (x, .03, -1.9)], .006, '#e8e8e4@fabric', 3)
        for k in range(S(L, 9, 5)): t = k / S(L, 9, 5); p = lerp(2.28, .03, t), lerp(-.9, -1.9, t); bar(P, (-3.66, p[0], p[1]), (3.66, p[0], p[1]), .006, '#e8e8e4@fabric', 3)
    return P


def tvtower(L):
    P = Part(); n = S(L, 32, 18, 10); w = '#e6e2da@concrete'; g = '#cfd3d6@panel'
    P.lathe([(6.2, 0), (6.0, 1.2), (4.2, 3.0), (3.0, 5.0), (2.55, 9), (2.1, 25), (1.75, 45), (1.6, 49)], slot=w, seg=n, caps=False)
    P.lathe([(1.6, 48.6), (5.0, 50.2), (6.9, 52.6), (7.2, 53.4), (7.2, 53.7)], slot=g, seg=n, caps=False); P.lathe([(7.0, 53.7), (7.3, 55.4)], slot=GLASS, seg=n, caps=False); P.lathe([(7.5, 55.4), (7.55, 55.7), (6.9, 56.4), (4.6, 57.2), (1.4, 57.9), (1.2, 59.2)], slot=g, seg=n, caps=False)
    P.lathe([(7.1, 51.9), (7.28, 52.1), (7.1, 52.3)], slot='#c8322a@paintedmetal', seg=n, caps=False)
    if L < 2:
        for k in range(n): a = 2 * math.pi * k / n; bar(P, (7.02 * math.sin(a), 53.7, 7.02 * math.cos(a)), (7.32 * math.sin(a), 55.4, 7.32 * math.cos(a)), .05, '#e8e8e6@paintedmetal', 4)
        for y, r in ((57.3, 5.2),): P.lathe([(r - .03, y + 1.0), (r + .03, y + 1.03), (r - .03, y + 1.06)], slot=GAL, seg=n, caps=False); [bar(P, (r * math.sin(a), y - .2, r * math.cos(a)), (r * math.sin(a), y + 1.03, r * math.cos(a)), .025, GAL, 4) for a in [2 * math.pi * k / 20 for k in range(20)]]
        for k in range(5): a = k * 1.3 + .4; T = turn(a) @ move(0, 44.0 - k * 3.1, 1.75 + k * .03); P.lathe([(0, .0), (.55, .12), (.8, .34), (.83, .34), (.6, .06), (0, -.08)], (0, 0, .35), '#f1efe8@panel', S(L, 18, 10), 'z', caps=False, m=T); bar(P, (0, 0, -.2), (0, 0, .35), .08, GAL, 6, T)
        bx(P, -.9, .9, 0, 2.4, 5.0, 5.9, '#b8b2a6@concrete', BV(L, .05)); bx(P, -.5, .5, .1, 2.1, 5.9, 5.94, DARK)
    for k in range(6): y = 59 + k * 4; c = '#e6e2da@paintedmetal' if k % 2 else '#c8322a@paintedmetal'; r = .5 - k * .06; P.lathe([(r, y), (r, y + 4)], slot=c, seg=S(L, 14, 8, 5), caps=False); P.lathe([(r + .12, y), (r + .12, y + .12)], slot=GAL, seg=S(L, 14, 8, 5)) if L < 2 else None
    return P


def bridge(L):
    """Stone river bridge: 44 m along z, 17.4 m wide, road surface at y 0; three arches, bed 7 m down."""
    P = Part(); W = 8.7; ST2, CAP = '#cbbb9a@brick', '#ddd2b8@concrete'; top = -.07; b = BV(L, .04)
    arches = [(-14.6, 4.0, 2.6), (0, 7.6, 3.9), (14.6, 4.0, 2.6)]; spring = -4.6; n = S(L, 16, 8, 5); pts = [(-22, -7.4)]   # centre, half span, rise
    for c, a, h in arches: pts += [(c - a, -7.4)] + [(c - a * math.cos(math.pi * k / n), spring + h * math.sin(math.pi * k / n)) for k in range(n + 1)] + [(c + a, -7.4)]
    pts += [(22, -7.4)]
    for s in (-1, 1): P.grid([[(s * W, top, z), (s * W, y, z)] for z, y in pts], ST2, False, s > 0)
    P.grid([[(-W, y, z), (W, y, z)] for z, y in pts], '#a99b80@brick', False, True); bx(P, -W, W, top - .25, top, -22, 22, '#8f887a@concrete')
    for s in (-1, 1):
        for c, a, h in arches:  # voussoirs
            m = S(L, 17, 9, 0)
            for k in range(m): t = math.pi * (k + .5) / m; P.box((.34, .62, a * math.pi / m * .92), (s * (W + .02), spring + (h + .28) * math.sin(t), c - (a + .28) * math.cos(t)), CAP if k != m // 2 else TR, BV(L, .02), rot=Matrix.Rotation(math.pi / 2 - t if False else -(math.pi / 2 - t), 3, 'X'))
        bx(P, s * (W - .42), s * (W + .10), top - .5, top - .22, -22, 22, CAP, b)   # string course
        bx(P, s * (W - .40), s * W, top - .05, .92, -22, 22, ST2); bx(P, s * (W - .48), s * (W + .08), .92, 1.07, -22, 22, CAP, b)
        for z in (-21.6, -10.4, 10.4, 21.6): bx(P, s * (W - .62), s * (W + .24), -7.2 if abs(z) < 12 else -2.4, 1.32, z - .42, z + .42, ST2, b); bx(P, s * (W - .72), s * (W + .34), 1.32, 1.48, z - .52, z + .52, CAP, b)
        for z in (-10.4, 10.4):  # cutwaters and lamps
            P.prism([(W, z - 1.0), (W + 1.5, z), (W, z + 1.0)] if s > 0 else [(-W, z + 1.0), (-W - 1.5, z), (-W, z - 1.0)], -7.4, -3.4, ST2, 'y')
            if L < 2: P.lathe([(.11, 1.48), (.06, 1.7), (.045, 3.6), (.09, 3.7)], (s * (W - .19), 0, z), DARK, S(L, 10, 6), caps=False); P.lathe([(.05, 3.7), (.17, 3.8), (.2, 4.15), (.05, 4.32), (0, 4.4)], (s * (W - .19), 0, z), [DARK, '#fff0cf@glass', DARK, DARK], S(L, 10, 6), caps=False)
    return P


def jetty(L):
    """8 m of timber jetty along z, 2.4 m wide, deck top at y 0."""
    P = Part(); t, d = '#a5845f@timber', '#7d6449@timber'; n = S(L, 36, 12, 1); b = BV(L, .008)
    for k in range(n): z0, z1 = -4 + 8 * k / n, -4 + 8 * (k + 1) / n; bx(P, -1.2, 1.2, -.05, 0, z0 + (.012 if n > 1 else 0), z1 - (.012 if n > 1 else 0), t, b)
    for s in (-1, 1):
        bx(P, s * .95 - .06, s * .95 + .06, -.27, -.05, -4, 4, d); bx(P, s * 1.2 - .03, s * 1.2 + .05, -.22, .03, -4, 4, d, b)
        for z in (-3.2, 3.2):
            P.cyl(.13, .12, 5.4, (s * 1.12, -4.75, z), '#5f4b38@bark', S(L, 12, 7, 5)); P.lathe([(.14, .65), (.14, .69), (0, .74)], (s * 1.12, 0, z), '#d8d2c4@paintedmetal', S(L, 12, 7, 5), caps=False)
            if L < 2: P.tube([(s * 1.12 + .15 * math.cos(a), .30 + .02 * a / 6.28, z + .15 * math.sin(a)) for a in [2 * math.pi * i / 10 for i in range(21)]], .02, '#d9cfa8@fabric', 5)
    for z in (-3.2, 3.2): bx(P, -1.1, 1.1, -.42, -.27, z - .07, z + .07, d)
    return P


# ==== Airport ========================================================================================
WHT = '#e9e5da@panel'
def atc(L):
    P = Part(); n = S(L, 32, 18, 10); w = '#d9d4c8@concrete'
    bx(P, -4.5, 4.5, 0, .6, -4.5, 4.5, CONC, BV(L, .05)); P.lathe([(3.4, .6), (3.0, 12), (2.7, 24), (2.7, 27.0), (3.6, 28.8), (5.2, 30.0)], slot=w, seg=n, caps=False)
    for y in (6.5, 12.5, 18.5, 24): r = 3.4 - (y / 30) * .8; P.lathe([(r - .02, y - .06), (r + .03, y), (r - .02, y + .06)], slot='#a59f92@concrete', seg=n, caps=False) if L < 2 else None
    P.lathe([(5.2, 30.0), (6.3, 30.25), (6.3, 31.2), (5.7, 31.2)], slot=WHT, seg=n, caps=False); m = 12; P.lathe([(5.55, 31.2), (6.45, 35.0)], slot=GLASS, seg=m, caps=False, smooth=False); P.lathe([(0, 31.25), (5.6, 31.25)], slot='#3a3d42@carpet', seg=m, caps=False)
    P.lathe([(6.4, 34.95), (7.1, 35.05), (7.1, 35.5), (5.5, 36.0), (0, 36.15)], slot=WHT, seg=m, caps=False, smooth=False)
    for k in range(m): a = 2 * math.pi * k / m; bar(P, (5.56 * math.sin(a), 31.2, 5.56 * math.cos(a)), (6.46 * math.sin(a), 35.0, 6.46 * math.cos(a)), .07, '#e8e8e6@paintedmetal', S(L, 6, 4, 3))
    if L < 2:
        P.lathe([(6.23, 32.2), (6.28, 32.24), (6.23, 32.28)], slot=GAL, seg=n, caps=False); [bar(P, (6.25 * math.sin(a), 31.2, 6.25 * math.cos(a)), (6.25 * math.sin(a), 32.24, 6.25 * math.cos(a)), .025, GAL, 4) for a in [2 * math.pi * k / 24 for k in range(24)]]
        for a in (0, 1.57, 3.14, 4.71): bx(P, -.5, .5, 2.4 + 4, 3.8 + 4, 2.75, 3.12, GLASS, 0, turn(a)) if False else None
        bx(P, -.75, .75, .6, 3.0, 2.9, 3.5, '#4a5a68@paintedmetal', 0); bx(P, -1.1, 1.1, 3.0, 3.2, 2.9, 4.4, WHT, BV(L, .03))
        for k in range(6): a = k * .9; y = 5 + k * 3.7; T = turn(a); r = 3.4 - y / 30 * .8; bx(P, -.35, .35, y, y + 1.3, r - .3, r + .02, GLASS, 0, T); [bx(P, s * .35 - .05, s * .35 + .05, y, y + 1.3, r - .1, r + .08, WHT, 0, T) for s in (-1, 1)]
        P.lathe([(0, 36.2), (1.6, 36.2), (1.6, 36.6), (0, 36.6)], slot=GAL, seg=n); lattice(P, (2.2, 36, 0), (2.2, 40.5, 0), .4, L, '#c8322a@paintedmetal', 7, .025)
    P.box((3.4, .9, .35), (0, 37.6, 0), '#e8e4dc@paintedmetal', BV(L, .06)); P.cyl(.18, .15, 1.0, (0, 36.5, 0), GAL, S(L, 10, 6)); bar(P, (2.2, 40.5, 0), (2.2, 43, 0), .035, GAL, 5); [bar(P, (x, 36, z), (x, 38.6, z), .025, GAL, 5) for x, z in ((-2.5, 1.5), (-2, -2), (.5, 2.8))]
    P.sphere(.16, (2.2, 43, 0), '#d8281f@glass', S(L, 10, 6), S(L, 8, 4)); return P


def bay(L):
    """10 m of the terminal: landside +z, airside -z, 24 m deep, eaves 9 m."""
    P = Part(); b = BV(L, .03); f = '#50575d@paintedmetal'
    for s, T in ((1, move(0, 0, 12)), (-1, move(0, 0, -12) @ turn(math.pi))):
        bx(P, -5, 5, 0, .35, -.3, .06, CONC, 0, T); pane(P, -4.8, 4.8, .35, 4.25, .02, 'shop', 0, 2, T); pane(P, -4.8, 4.8, 4.95, 8.4, .02, 'office', 4.8, 3, T); bx(P, -5, 5, 4.25, 4.95, -.2, .16, WHT, b, T); bx(P, -5, 5, 8.4, 9.2, -.2, .16, WHT, b, T)
        for k in range(7): x = -5 + k * 10 / 6; e = k in (0, 6); w = .10 if e else .035; bx(P, max(-5, x - w), min(5, x + w), .35, 8.4, .02, .34 if e else .12, '#e4e0d6@paintedmetal' if e else f, 0, T)
        if L < 2: [bx(P, -4.9, 4.9, y - .03, y + .03, .02, .1, f, 0, T) for y in (2.9, 6.7)]; bx(P, -4.95, 4.95, 7.35, 7.45, .1, .85, '#c9cdd0@paintedmetal', 0, T); bx(P, -4.95, 4.95, 7.55, 7.61, .1, .7, '#c9cdd0@paintedmetal', 0, T) if L == 0 else None
    n = S(L, 16, 8, 4); prof = [(lerp(-14.2, 14.2, k / n), 9.25 + 2.2 * math.cos(lerp(-1.35, 1.35, k / n)) ** 1.0 - .25) for k in range(n + 1)]
    P.grid([[(x, y + .35, z) for z, y in prof] for x in (-5, 5)], '#e8e5dc@panel', True, True); P.grid([[(x, y, z) for z, y in prof] for x in (-5, 5)], '#cfc9ba@timber', True)
    for s in (-1, 1): z, y = prof[-1 if s > 0 else 0]; bx(P, -5, 5, y - .08, y + .43, z - .06, z + .1, '#f2efe6@paintedmetal', b); P.tube([(-4.6, 8.7, s * 12.1), (-4.6, y - .02, s * 13.9)], .07, WHT, S(L, 8, 5, 4)); P.tube([(4.6, 8.7, s * 12.1), (4.6, y - .02, s * 13.9)], .07, WHT, S(L, 8, 5, 4))
    bx(P, -1.6, 1.6, 11.45, 11.85, -4, 4, GLASS, 0) if False else None
    if L < 2: bx(P, -4.92, -4.86, 11.1, 11.75, -8, 8, '#d9d6cc@panel'); P.box((2.4, 1.2, 3.4), (0, 11.9, -3.5), '#b9beC0@paintedmetal'.lower(), b); [bx(P, -1.1, 1.1, 11.5 + k * .16, 11.56 + k * .16, -1.82, -1.76, DARK) for k in range(6)]
    return P
def bayend(L):
    """End wall of the hall, facing +z, 24 m wide."""
    P = Part(); n = S(L, 16, 8, 4); prof = [(lerp(-12, 12, k / n), 9.25 + 2.2 * math.cos(lerp(-1.35, 1.35, (lerp(-12, 12, k / n) + 14.2) / 28.4)) - .25) for k in range(n + 1)]
    P.prism([(-12, 0), (12, 0)] + [(x, y + .1) for x, y in reversed(prof)], -.3, 0, '#d9d4c8@panel', 'z'); bx(P, -12, 12, 0, .6, 0, .06, CONC)
    for x in (-7, 0, 7): pane(P, x - 2, x + 2, 1.2, 4.0, .03, 'office', 0, 2); [bx(P, x + a - .05, x + a + .05, 1.15, 4.05, .02, .12, '#50575d@paintedmetal') for a in (-2, 0, 2)]; [bx(P, x - 2.05, x + 2.05, y - .05, y + .05, .02, .14, '#50575d@paintedmetal') for y in (1.2, 4.0)]
    return P
def canopy(L):
    """10 m of drop-off canopy, hung in front of the hall at 4.6 m, 5.5 deep (z 0 at the glass)."""
    P = Part(); P.prism([(-.1, 4.75), (5.35, 4.95), (5.4, 5.08), (5.3, 5.16), (-.1, 5.05)], -5, 5, '#efe9dd@panel', 'x'); bx(P, -5, 5, 4.86, 5.2, 5.28, 5.42, '#2f6fc0@paintedmetal')
    for x in (-2.5, 2.5): P.box((1.4, .03, .3), (x, 4.80, 2.6), '#fff4dc@glass'); bar(P, (x, 5.1, 4.2), (x, 8.6, .1), .035, GAL, S(L, 6, 4, 3))
    return P
def column(L): P = Part(); n = S(L, 16, 9, 6); P.lathe([(.30, 0), (.30, .08), (.2, .12), (.2, 4.4), (.32, 4.8)], slot='#e4e0d6@paintedmetal', seg=n); P.lathe([(.21, .5), (.21, .8)], slot='#e8b53a@paintedmetal', seg=n, caps=False); return P
def jetbridge(L):
    """From the hall face (z 0) 12 m towards -z, floor at 3.2 m, head turned to +x."""
    P = Part(); b = BV(L, .04); w = '#cdd1d2@corrugated'; g = '#5a666e@glass'
    bx(P, -1.3, 1.3, 3.2, 5.9, -5.6, 0, w, b); bx(P, -1.5, 1.5, 3.05, 6.05, -10.6, -5.2, w, b); P.cyl(1.95, 1.95, 3.1, (0, 3.0, -11.0), '#dfe2e2@panel', S(L, 24, 14, 8)); bx(P, .4, 2.6, 3.1, 5.9, -12.3, -9.8, '#dfe2e2@panel', b)
    P.grid([[(2.6 + d, y, z) for y, z in ((3.05, -12.45), (6.1, -12.45), (6.1, -9.65), (3.05, -9.65))] for d in (0, .55)], '#26282b@fabric', False, True); P.grid([[(2.6 + d, y, z) for y, z in ((3.05, -12.45), (6.1, -12.45), (6.1, -9.65), (3.05, -9.65))] for d in (0, .55)], '#26282b@fabric', False)
    for s in (-1, 1): bx(P, s * 1.3, s * 1.325, 4.3, 5.2, -5.0, -.6, g); bx(P, s * 1.5, s * 1.525, 4.3, 5.2, -10.0, -5.8, g); bx(P, s * 1.5, s * 1.53, 5.45, 5.65, -10.5, -5.3, '#2f6fc0@paintedmetal') if L < 2 else None
    bx(P, -1.55, 1.55, 6.05, 6.2, -10.6, -5.2, '#8d9196@paintedmetal', b)
    bx(P, -.32, .32, 1.0, 3.0, -11.8, -11.2, GAL, b); bx(P, -1.3, 1.3, .55, 1.0, -11.9, -11.1, '#e2b33a@paintedmetal', b)
    for x in (-1.1, 1.1): P.lathe([(.25, -.14), (.42, -.14), (.45, 0), (.42, .14), (.25, .14)], (x, .45, -11.5), '#1f2022@rubber', S(L, 20, 12, 7), 'x')
    if L < 2:
        for k in range(12): bx(P, -2.6 + .0, -1.85, .25 + k * .25, .30 + k * .25, -10.3 + k * .0 - k * .16 + 1.5, -10.0 - k * .16 + 1.5, GAL)
        for d in (-2.6, -1.85): bar(P, (d, .2, -8.6), (d, 3.2, -10.6), .035, '#e2b33a@paintedmetal', 5); bar(P, (d, 1.2, -8.6), (d, 4.2, -10.6), .025, '#e2b33a@paintedmetal', 5)
    return P
def hangar(L):
    """60 x 40, side walls 6 m, elliptic roof to 19.5 m; doors face -z."""
    P = Part(); n = S(L, 36, 18, 10); R, H = 30, 13.5; c = '#c3c8cb@corrugated'; wall = '#a9a496@corrugated'
    pt = lambda k, r=0: (-(R + r) * math.cos(math.pi * k / n), 6 + (H + r) * math.sin(math.pi * k / n))
    for up, r in ((True, .12), (False, 0)): P.grid([[(*pt(k, r), z) for k in range(n + 1)] for z in (-20.8, 20.6)], c if up else '#9aa0a3@corrugated', True, up)
    for s in (-1, 1): bx(P, s * 29.8, s * 30.2, 0, 6.1, -20, 20, wall); bx(P, s * 30.2, s * 30.35, 5.7, 6.1, -20.5, 20.5, GAL)
    P.prism([(-30, 0), (30, 0)] + [pt(k) for k in reversed(range(n + 1))], 19.8, 20.2, wall, 'z'); G = [pt(k, .2) for k in range(n + 1)]
    P.prism([pt(k, .25) for k in range(n + 1)] + [pt(k, -1.1) for k in reversed(range(n + 1))], -20.9, -20.4, '#2f6fc0@paintedmetal', 'z')
    # header over the opening + sliding leaves parked at the sides
    cut = 9.0; pts = [p for p in (pt(k, -.9) for k in range(n + 1)) if p[1] > cut]; P.prism([(pts[0][0] - .6, cut), (pts[-1][0] + .6, cut)] + pts[::-1], -20.4, -20.2, wall, 'z'); bx(P, -29.4, 29.4, 8.7, 9.2, -20.6, -19.6, STEEL)
    for s in (-1, 1):
        for j in range(3):
            x0, x1, z = s * (29.6 - j * .5), s * (23.0 - j * .5), -20.0 + j * .35; bx(P, x0, x1, .05, 8.7, z - .08, z + .08, '#d5d8d8@corrugated', BV(L, .02))
            if L < 2: [bx(P, x0, x1, y - .06, y + .06, z - .12, z + .12, STEEL) for y in (.2, 4.4, 8.6)]; bx(P, (x0 + x1) / 2 - 1.2, (x0 + x1) / 2 + 1.2, 5.4, 7.2, z - .1, z + .1, '#5a666e@glass')
    if L < 2:
        for z in (-14, -7, 0, 7, 14):  # roof trusses, high-bay lamps
            m = S(L, 14, 8); A = [(-(R - .5) * math.cos(math.pi * k / m), 6 + (H - .4) * math.sin(math.pi * k / m)) for k in range(m + 1)]; B = [(x * .93, 6 + (y - 6) * .9 if 0 < k < m else y) for k, (x, y) in enumerate(A)]
            for k in range(m): bar(P, (*A[k], z), (*A[k + 1], z), .11, STEEL, 5); bar(P, (*B[k], z), (*B[k + 1], z), .09, STEEL, 5); bar(P, (*A[k], z), (*B[k + 1], z), .05, STEEL, 4)
            for x in (-16, 0, 16): y = 5.3 + (H - 1.8) * math.sqrt(1 - (x / 30) ** 2); P.cyl(.45, .2, .4, (x, y, z), '#e8e6dc@paintedmetal', S(L, 14, 8)); P.cyl(.4, .4, .02, (x, y - .02, z), '#fff4dc@glass', S(L, 14, 8))
        for x in (-24, -8, 8, 24): bx(P, x - .15, x + .15, 0, 12, 19.5, 19.8, STEEL)
        bx(P, -26, -14, 0, 1.0, 17.6, 19.0, '#8a5a3a@timber', BV(L, .03)); bx(P, -12, -9, 0, 2.2, 18.4, 19.4, '#c8322a@paintedmetal', BV(L, .03)); bx(P, -8.6, -6.6, 0, 2.2, 18.4, 19.4, '#c8322a@paintedmetal', BV(L, .03))
        for k in range(5): P.cyl(.32, .32, .95, (12 + k * .8, 0, 18.9), '#2f6fc0@paintedmetal' if k % 2 else '#c8322a@paintedmetal', S(L, 16, 9))
        for x in (-18, 18): pane(P, x - 4, x + 4, 7.6, 9.4, -.0, 'office', 6.4, 3, at(0, 0, 20.22))
    return P
def fueltank(L):
    P = Part(); n = S(L, 40, 22, 12); w = '#ece8df@paintedmetal'
    P.lathe([(8.5, 0), (8.5, .3), (8.0, .3), (8.0, 6.9), (8.04, 6.9), (8.04, 7.7), (8.0, 7.7), (8.0, 9.85), (8.12, 9.9), (8.12, 10.05), (5, 10.55), (0, 10.8)], slot=[CONC, CONC, w, w, '#c8322a@paintedmetal', '#c8322a@paintedmetal', w, STEEL, STEEL, w, w], seg=n, caps=False)
    if L < 2:
        for y in (2.5, 4.7): P.lathe([(8.0, y - .05), (8.04, y), (8.0, y + .05)], slot='#d0ccc2@paintedmetal', seg=n, caps=False)
        P.lathe([(8.02, 11.02), (8.07, 11.06), (8.02, 11.1)], slot=GAL, seg=n, caps=False); [bar(P, (8.05 * math.sin(a), 10.0, 8.05 * math.cos(a)), (8.05 * math.sin(a), 11.06, 8.05 * math.cos(a)), .025, GAL, 4) for a in [2 * math.pi * k / 24 for k in range(24)]]
        m = 40; pts = []
        for k in range(m + 1):  # spiral stair
            a = -.4 + 1.9 * k / m; y = .35 + 9.65 * k / m; T = turn(a); bx(P, -.17, .17, y - .03, y, 8.05, 8.85, GAL, 0, T); pts.append((8.85 * math.sin(a), y + 1.0, 8.85 * math.cos(a)))
            if k % 4 == 0: bar(P, (0, y, 8.85), (0, y + 1.0, 8.85), .02, GAL, 4, T)
        P.tube(pts, .025, GAL, 5); P.tube([(x, y - 1.05, z) for x, y, z in pts], .05, GAL, 5); P.cyl(.35, .35, .6, (0, 10.7, 0), GAL, S(L, 14, 8)); P.tube([(0, .8, 7.9), (0, .8, 9.4), (0, .2, 9.7), (0, -.2, 9.7)], .16, '#8d9196@paintedmetal', S(L, 12, 7), m=turn(2.6)); P.cyl(.7, .7, .12, (0, 1.5, 7.98), GAL, S(L, 18, 10), 'z', m=turn(-1.2))
    return P


# ==== Farm ===========================================================================================
TIM, WHITE = '#8a6a48@timber', '#ece6d8@paintedmetal'
def barn(L, W, D, H):
    P = Part(); b = BV(L, .02); wl, rf = 'wall@weatherboard', 'roof@corrugated'; tan = math.tan(math.radians(25)); rise = (D / 2 + .5) * tan; hw, hd = W / 2, D / 2
    P.prism([(-hd, 0), (hd, 0), (hd, H), (0, H + hd * tan), (-hd, H)], -hw, hw, wl, 'x'); bx(P, -hw - .06, hw + .06, 0, .35, -hd - .06, hd + .06, CONC, b)
    for s in (-1, 1):
        A, B = (s * (hd + .5), H - .5 * tan + .0), (0, H + hd * tan); y = lambda z: H + (hd - abs(z)) * tan
        for off, fl in ((.16, s > 0), (.04, s < 0)): P.grid([[(x, y(z) + off, z) for x in (-hw - .5, hw + .5)] for z in (0, s * (hd + .5))], rf if off > .1 else TIM, False, fl)
        for x in (-hw - .5, hw + .5): beam(P, (x, y(0) + .06, 0), (x, y(hd + .5) + .06, s * (hd + .5)), .07, .26, WHITE)
        P.tube([(-hw - .5, y(hd + .5) + .02, s * (hd + .58)), (hw + .5, y(hd + .5) + .02, s * (hd + .58))], .09, GAL, S(L, 10, 6, 4))
        for x in (-hw + .1, hw - .1): P.tube([(x, y(hd + .5), s * (hd + .55)), (x, y(hd + .5) - .35, s * (hd + .1)), (x, .2, s * (hd + .08))], .05, GAL, S(L, 8, 5, 4))
        for x in (-hw - .02, hw + .02): bx(P, x - .06, x + .06, 0, H, s * hd - .08, s * hd + .08, WHITE)
    P.tube([(-hw - .5, H + hd * tan + .17, 0), (hw + .5, H + hd * tan + .17, 0)], [(.22, .07)] * 2, GAL, S(L, 8, 6, 4), up=(0, 1, 0))
    for x in ((-W * .27, W * .27) if W > 18 else (0,)):  # ridge ventilators
        T = move(x, H + hd * tan + .1, 0); bx(P, -.55, .55, 0, .85, -.55, .55, WHITE, b, T); P.lathe([(1.0, .85), (.0, 1.5)], slot='roof@corrugated', seg=4, m=T @ turn(math.pi / 4), smooth=False)
        if L < 2: [bx(P, -.42, .42, .12 + k * .13, .17 + k * .13, .54, .60, '#c9c2b2@paintedmetal', 0, T @ turn(q * math.pi / 2)) for k in range(5) for q in range(4)]
    dw, dh = min(6, W * .4), H * .76; T = move(0, 0, hd)
    bx(P, -dw / 2 - .16, dw / 2 + .16, dh, dh + .2, 0, .14, WHITE, b, T); [bx(P, s * dw / 2, s * (dw / 2 + .16), 0, dh, 0, .14, WHITE, b, T) for s in (-1, 1)]; bar(P, (-dw / 2 - 1.2, dh + .32, .14), (dw / 2 + 1.2, dh + .32, .14), .04, DARK, 6, T); [bx(P, x - .04, x + .04, dh + .26, dh + .38, 0, .16, DARK, 0, T) for x in (-dw / 2 - 1.0, 0, dw / 2 + 1.0)]
    for s in (-1, 1):
        x0, x1 = s * .04, s * dw / 2; bx(P, x0, x1, .05, dh, .02, .09, 'door@timber', 0, T); f = '#ece6d8@timber'; a, c = min(x0, x1), max(x0, x1)
        for y in (.12, dh / 2, dh - .16): bx(P, a, c, y - .08, y + .08, .09, .13, f, 0, T)
        for x in (a + .08, c - .08): bx(P, x - .08, x + .08, .05, dh, .09, .13, f, 0, T)
        for y0, y1 in ((.2, dh / 2 - .08), (dh / 2 + .08, dh - .24)): beam(P, (a + .14, y0, hd + .11), (c - .14, y1, hd + .11), .035, .13, f); beam(P, (a + .14, y1, hd + .108), (c - .14, y0, hd + .108), .03, .13, f)
        bar(P, (s * .18, dh * .3, .15), (s * .18, dh * .3 + .5, .15), .02, DARK, 6, T) if L < 2 else None
    # windows, loft doors in the gables, cover battens
    for f, half, off in (('z', hw, hd), ('-z', hw, hd), ('x', hd, hw), ('-x', hd, hw)):
        T = turn(FACE[f]) @ move(0, 0, off); xs = [-half * .72, half * .72] if f != '-z' else [-half * .7, -half * .25, half * .25, half * .7]
        if f == 'z': xs = [-half + 2.0, half - 2.0] if half - 2.0 > dw / 2 + 1.0 else []
        if f in ('x', '-x'): xs = [-half * .5, half * .5]
        for x in xs: pane(P, x - .55, x + .55, 1.5, 2.6, .02, 'home', 0, 1, T); [bx(P, x + a - .05, x + a + .05, 1.45, 2.65, .01, .07, WHITE, 0, T) for a in (-.57, 0, .57)]; [bx(P, x - .66, x + .66, y - .05, y + .05, .01, .09, WHITE, 0, T) for y in (1.45, 2.05, 2.65)]
        if f in ('x', '-x'): bx(P, -.8, .8, H - .4, H + 1.2, .0, .07, 'door@timber', 0, T); [bx(P, s * .82 - .07, s * .82 + .07, H - .45, H + 1.27, 0, .1, WHITE, 0, T) for s in (-1, 1)]; [bx(P, -.88, .88, y - .07, y + .07, 0, .1, WHITE, 0, T) for y in (H - .42, H + 1.24)]; beam(P, (0, 0, 0), (0, 0, 0.001), .001, .001, WHITE) if False else None; bx(P, -.07, .07, H + hd * tan - .75, H + hd * tan - .55, 0, 1.0, DARK, 0, T)
    return P
def shed(L, W, D, H=4.2):
    P = Part(); c = 'wall@corrugated'; hw, hd = W / 2, D / 2; n = max(2, round(W / 6))
    for s in (-1, 1): bx(P, s * hw - .08, s * hw + .08, 0, H, -hd, hd, c)
    bx(P, -hw, hw, 0, H, -hd - .08, -hd + .08, c); bx(P, -hw - .35, hw + .35, H + .06, H + .2, -hd - .4, hd + .4, 'roof@corrugated', 0); bx(P, -hw - .35, hw + .35, H - .06, H + .2, hd + .36, hd + .44, WHITE); P.tube([(-hw - .3, H + .02, -hd - .46), (hw + .3, H + .02, -hd - .46)], .08, GAL, S(L, 8, 5, 4))
    for k in range(n + 1):
        x = lerp(-hw, hw, k / n); bx(P, x - .08, x + .08, 0, H, hd - .1, hd + .08, STEEL); bx(P, x - .05, x + .05, H - .32, H - .02, -hd, hd, STEEL)
        if L < 2 and 0 < k: bar(P, (x - W / n * .0, H - 1.0, hd), (x - .9, H - .1, hd), .05, STEEL, 5)
    if L < 2:
        for k in range(int(D / 1.4)): z = -hd + .7 + k * 1.4; bx(P, -hw, hw, H - .02, H + .06, z - .04, z + .04, TIM)
        bx(P, -hw + .6, -hw + 5.4, .82, .92, -hd + .2, -hd + 1.0, TIM, BV(L, .01)); [bx(P, x - .06, x + .06, 0, .82, z - .06, z + .06, TIM) for x in (-hw + .8, -hw + 5.2) for z in (-hd + .3, -hd + .9)]; bx(P, -hw + .6, -hw + 5.4, 1.3, 2.4, -hd + .09, -hd + .12, '#6a4f36@timber')
        rng = random.Random(8); [bx(P, x, x + rng.uniform(.05, .12), 1.5, 1.5 + rng.uniform(.25, .7), -hd + .12, -hd + .15, DARK) for x in [-hw + .9 + i * .36 for i in range(12)]]
        for k in range(4): P.cyl(.3, .3, .9, (hw - 1 - k * .7, 0, -hd + .7), ('#2f6fc0', '#c8322a', '#4b5a3c', '#2f6fc0')[k] + '@paintedmetal', S(L, 16, 9))
    return P
def silo(L):
    P = Part(); n = S(L, 36, 20, 12); g = '#c3c9cb@corrugated'; R, H = 4.2, 12; P.cyl(R + .2, R + .2, .25, (0, 0, 0), CONC, n)
    P.lathe([(R - .04, .25), (R - .04, H)], slot=g, seg=n, caps=False); P.lathe([(R + .1, H - .06), (R + .12, H + .04), (.75, H + 1.72), (.55, H + 1.74), (.55, H + 1.95), (0, H + 2.0)], slot='#b3b9bc@steel', seg=n, caps=False)
    for k in range(9): y = .8 + k * 1.35; P.lathe([(R - .04, y - .05), (R + .02, y), (R - .04, y + .05)], slot=STEEL, seg=n, caps=False) if L < 2 else None
    if L < 2:
        for k in range(18): a = 2 * math.pi * k / 18; T = turn(a); bar(P, (0, H + .06, R + .08), (0, H + 1.73, .72), .03, STEEL, 4, T); bx(P, -.05, .05, .25, H, R - .04, R + .03, STEEL, 0, T)
        T = turn(.6); [bar(P, (x, .4, R + .3), (x, H + .5, R + .3), .025, '#e2b33a@paintedmetal', 5, T) for x in (-.24, .24)]; [bar(P, (-.24, .6 + k * .3, R + .3), (.24, .6 + k * .3, R + .3), .015, '#e2b33a@paintedmetal', 4, T) for k in range(39)]
        for k in range(8): y = 2.6 + k * 1.25; P.tube([(-.3, y, R + .3), (-.4, y, R + .75), (0, y, R + 1.05), (.4, y, R + .75), (.3, y, R + .3)], .018, '#e2b33a@paintedmetal', 4, m=T)
        P.tube([(R + 1.4, .5, 0), (R + .9, 6.5, 0), (.8, H + 2.3, 0), (.0, H + 2.3, 0), (0, H + 1.9, 0)], .16, STEEL, S(L, 12, 7), m=turn(-1.1)); bx(P, -.6, .6, .5, 1.9, R - .06, R + .06, DARK, BV(L, .03), turn(2.4)); bx(P, R + 1.0, R + 1.8, 0, .6, -.4, .4, '#c8322a@paintedmetal', BV(L, .04), turn(-1.1))
    return P
def rtank(L):
    P = Part(); n = S(L, 32, 18, 10); c = 'paint@corrugated'; P.lathe([(3.0, 0), (3.0, 3.42)], slot=c, seg=n, caps=False); P.lathe([(3.12, 3.38), (3.14, 3.48), (.4, 4.5), (0, 4.55)], slot='#6b7474@corrugated', seg=n, caps=False)
    if L < 2: [P.lathe([(3.0, y - .04), (3.05, y), (3.0, y + .04)], slot=GAL, seg=n, caps=False) for y in (.06, 1.2, 2.3, 3.3)]; P.cyl(.35, .35, .15, (0, 4.45, 0), DARK, S(L, 14, 8)); P.tube([(0, .4, 2.95), (0, .4, 3.35), (0, .1, 3.4)], .05, '#b88a4a@steel', S(L, 8, 5)); P.tube([(2.95, 3.0, .4), (3.35, 3.0, .4), (3.35, .1, .4)], .05, GAL, S(L, 8, 5))
    return P
def windmill(L):
    """Pump tower: legs stand at +-1 m, hub at 8 m, tail vane behind."""
    P = Part(); g = GAL; w = lambda y: lerp(1.0, .16, y / 7.6)
    for sx in (-1, 1):
        for sz in (-1, 1): bar(P, (sx, 0, sz), (sx * .16, 7.6, sz * .16), .045, g, S(L, 6, 4, 3)); P.box((.3, .2, .3), (sx, .08, sz), CONC)
    ys = (1.1, 2.4, 3.7, 5.0, 6.2)
    for i, y in enumerate(ys):
        a = w(y)
        for f in FACE.values():
            T = turn(f); bar(P, (-a, y, a), (a, y, a), .028, g, S(L, 5, 3), T)
            if L < 2 and i: a0 = w(ys[i - 1]); bar(P, (-a0, ys[i - 1], a0), (a, y, a), .014, g, 4, T); bar(P, (a0, ys[i - 1], a0), (-a, y, a), .014, g, 4, T)
    P.box((1.0, .05, 1.0), (0, 6.9, 0), TIM); bar(P, (0, 0, 0), (0, 7.7, 0), .03, g, 5); P.box((.34, .42, .8), (0, 8.0, .2), '#4b5a63@paintedmetal', BV(L, .06)); bar(P, (0, 8, .5), (0, 8, 1.05), .06, g, S(L, 8, 5))
    bar(P, (0, 8.0, -.1), (0, 8.0, -1.9), .04, g, S(L, 6, 4)); P.prism([(-1.5, 7.7), (-2.9, 7.35), (-2.9, 8.65), (-1.5, 8.3)], -.015, .015, '#c8322a@paintedmetal', 'x'); P.cyl(.16, .16, .7, (0, 0, .0), '#4b5a63@paintedmetal', S(L, 12, 7)); P.tube([(0, .45, 0), (.7, .45, 0), (1.5, .4, 0), (1.5, .0, 0)], .04, g, S(L, 6, 4))
    return P
def fan(L):
    P = Part(); n = S(L, 18, 18, 10); g = '#d5dadb@steel'; P.cyl(.16, .12, .24, (0, 0, -.12), '#4b5a63@paintedmetal', S(L, 14, 8, 5), 'z')
    for r in (.75, 1.45): P.lathe([(r - .012, 0), (r, -.02), (r + .012, 0), (r, .02), (r - .012, 0)], slot=GAL, seg=S(L, 36, 18, 10), axis='z', caps=False)
    for k in range(n):
        T = turn(2 * math.pi * k / n, 'Z')
        for up in (True, False): P.add([(-.07, .62, -.05), (.07, .62, .05), (.21, 1.78, .09), (-.21, 1.78, -.09)], [(0, 1, 2, 3) if up else (3, 2, 1, 0)], g, False) if False else P.merge(Part().add([(-.07, .62, -.05 - (0 if up else .006)), (.07, .62, .05 - (0 if up else .006)), (.21, 1.78, .09 - (0 if up else .006)), (-.21, 1.78, -.09 - (0 if up else .006))], [(0, 1, 2, 3) if up else (3, 2, 1, 0)], g, False), T)
        if k % 3 == 0: bar(P, (0, .1, 0), (0, 1.45, 0), .014, GAL, 4, T)
    return P
def hay(L):
    P = Part(); s = '#cfae5c@leaflitter'; P.box((1.2, .88, 1.1), (0, .45, 0), s, S(L, .07, .05, 0), 2 if L == 0 else 1)
    for x in (-.3, .3): bx(P, x - .02, x + .02, -.0, .905, -.565, .565, '#c8553e@fabric')
    if L == 0:
        rng = random.Random(2)
        for k in range(90): f = rng.choice(list(FACE)); d = .6 if 'x' in f else .55; q = .55 if 'x' in f else .6; x, y = rng.uniform(-q, q), rng.uniform(.03, .87); a = rng.uniform(0, 6.3); bar(P, (x, y, d - .01), (x + math.cos(a) * .09, y + math.sin(a) * .07, d + rng.uniform(.02, .06)), .005, '#e2c878@plain', 3, turn(FACE[f]))
    return P
def scarecrow(L):
    P = Part(); n = S(L, 14, 9, 6); w = '#7a5f42@bark'; sh = '#a8473a@fabric'; st = '#d8b95f@leaflitter'
    P.cyl(.055, .045, 2.5, (0, 0, 0), w, n); bar(P, (-.8, 1.76, 0), (.8, 1.74, 0), .035, w, n)
    P.tube([(0, 1.02, 0), (0, 1.2, 0), (0, 1.5, .01), (0, 1.76, 0), (0, 1.86, 0)], [(.24, .15), (.25, .17), (.26, .17), (.22, .13), (.07, .07)], sh, n, up=(0, 0, 1))
    for s in (-1, 1): P.tube([(s * .15, 1.76, 0), (s * .45, 1.74, .01), (s * .72, 1.70, 0)], [.09, .085, .10], sh, n); [bar(P, (s * .70, 1.70, 0), (s * .86, 1.70 + .07 * math.sin(a), .07 * math.cos(a)), .008, st, 3) for a in [k * .9 for k in range(7)]] if L < 2 else None; P.tube([(s * .12, 1.08, 0), (s * .14, .75, .02), (s * .16, .42, 0)], [.11, .10, .11], '#41557a@fabric', n)
    P.sphere(.19, (0, 2.08, .02), '#d9c08d@fabric', S(L, 18, 10), S(L, 12, 7), (1, 1.12, 1)); P.lathe([(.07, 1.88), (.10, 1.93), (.07, 1.96)], slot='#c8322a@fabric', seg=n, caps=False)
    P.lathe([(.44, 2.18), (.42, 2.21), (.22, 2.23), (.19, 2.27), (.17, 2.46), (.08, 2.52), (0, 2.52)], slot='#c9a65a@fabric', seg=S(L, 22, 12, 7), caps=False, rot=None); P.lathe([(0, 2.19), (.44, 2.18)], slot='#a8854a@fabric', seg=S(L, 22, 12, 7), caps=False) if False else P.lathe([(.44, 2.178), (0, 2.18)], slot='#a8854a@fabric', seg=S(L, 22, 12, 7), caps=False)
    if L < 2: [P.sphere(.024, (s * .07, 2.11, .195), '#26262a@plain', 8, 5) for s in (-1, 1)]; P.tube([(-.08, 2.0, .19), (0, 1.975, .205), (.08, 2.0, .19)], .008, '#26262a@plain', 4); P.box((.13, .14, .02), (.09, 1.35, .17), '#e2b33a@fabric')
    return P


# ==== Industry =======================================================================================
def insul(P, x, y, z, h, r, L, slot='#7a4a35@glass'):
    k = S(L, 5, 3, 1); prof = [(r * .5, 0)]
    for i in range(k): a, b = h * (i + .25) / k, h * (i + .75) / k; prof += [(r * .5, h * i / k), (r, a), (r * .5, b)]
    P.lathe(prof + [(r * .5, h), (0, h)], (x, y, z), slot, S(L, 14, 8, 6), caps=False)
def transformer(L):
    """6 x 3.4 x 7 tank, eight insulators to 4.45 m."""
    P = Part(); b = BV(L, .04); c = '#7d8a86@paintedmetal'
    bx(P, -3.0, 3.0, 0, .25, -3.5, 3.5, CONC, b); bx(P, -2.2, 2.2, .25, 3.2, -2.9, 2.9, c, b); bx(P, -2.35, 2.35, 3.2, 3.42, -3.05, 3.05, '#6b7773@paintedmetal', b); bx(P, -2.7, 2.7, 3.42, 3.62, -3.2, 3.2, '#8f9a96@paintedmetal', b)
    for s in (-1, 1):
        for k in range(S(L, 18, 9, 1)):
            if L == 2: bx(P, s * 2.25, s * 2.95, .55, 3.0, -2.7, 2.7, c)
            else: z = lerp(-2.65, 2.65, k / (S(L, 18, 9) - 1)); bx(P, s * 2.2, s * 2.95, .55, 3.0, z - .03, z + .03, c, BV(L, .01))
        for y in (.7, 2.85): bar(P, (s * 2.6, y, -2.75), (s * 2.6, y, 2.75), .07, c, S(L, 8, 5, 4))
        for k in range(4): insul(P, s * 2, 3.62, -2.2 + k * 1.45, .84, .26, L); bar(P, (s * 2, 4.4, -2.2 + k * 1.45), (s * 2, 4.56, -2.2 + k * 1.45), .05, '#b87a4a@steel', S(L, 8, 5, 4))
        bar(P, (s * 2, 4.52, -2.6), (s * 2, 4.52, 2.6), .035, '#b87a4a@steel', S(L, 8, 5, 4))
    P.lathe([(0, -1.6), (.42, -1.6), (.48, -1.5), (.48, 1.5), (.42, 1.6), (0, 1.6)], (0, 4.05, 0), c, S(L, 18, 10, 6), 'z', caps=False)
    if L < 2:
        bx(P, -.8, .8, .9, 2.3, 2.9, 3.2, '#9aa5a1@paintedmetal', b); bx(P, -.6, .6, 1.2, 1.9, 3.2, 3.22, '#e2b33a@panel'); P.prism([(-.18, 1.3), (.18, 1.3), (0, 1.62)], 3.22, 3.23, '#26262a@plain', 'z')
        for y in (1.1, 2.0): bx(P, -2.24, 2.24, y - .05, y + .05, -2.95, 2.95, '#6b7773@paintedmetal')
    return P
def crane(L):
    """Yard gantry: legs at +-14, +-5, 22 m clear, trolley at x 4."""
    P = Part(); y = '#e2b33a@paintedmetal'; b = BV(L, .04)
    for sx in (-1, 1):
        for sz in (-1, 1):
            bx(P, sx * 14 - .45, sx * 14 + .45, 1.3, 22, sz * 5 - .45, sz * 5 + .45, y, b); bx(P, sx * 14 - .7, sx * 14 + .7, .55, 1.35, sz * 5 - 1.5, sz * 5 + 1.5, y, b)
            for d in (-.9, .9): P.lathe([(.2, -.12), (.46, -.12), (.46, .1), (.52, .1), (.52, .16), (.2, .16)], (sx * 14, .5, sz * 5 + d), DARK, S(L, 18, 10, 7), 'x')
            beam(P, (sx * 14, 15.5, sz * 5), (sx * 8, 22.2, sz * 5), .4, .5, y, b)
        bx(P, sx * 14 - .3, sx * 14 + .3, 4.2, 4.9, -5, 5, y, b); bx(P, sx * 14 - .3, sx * 14 + .3, 20.6, 21.4, -5, 5, y, b); beam(P, (sx * 14, 5, -4.7), (sx * 14, 20.5, 4.7), .28, .28, y, b); beam(P, (sx * 14, 5, 4.7), (sx * 14, 20.5, -4.7), .28, .28, y, b)
    for sz in (-1, 1):
        bx(P, -17, 17, 22, 22.18, sz * 5 - .6, sz * 5 + .6, y, 0); bx(P, -17, 17, 23.4, 23.58, sz * 5 - .6, sz * 5 + .6, y, 0); bx(P, -17, 17, 22.1, 23.5, sz * 5 - .5, sz * 5 - .42, y, 0); bx(P, -17, 17, 22.1, 23.5, sz * 5 + .42, sz * 5 + .5, y, 0); bx(P, -17, 17, 23.58, 23.7, sz * 5 - .06, sz * 5 + .06, STEEL)
        if L < 2:
            for k in range(18): x = -17 + k * 2; [bx(P, x - .05, x + .05, 22.1, 23.5, sz * 5 + d - .06, sz * 5 + d + .06, y) for d in (-.5, .5)]
            bar(P, (-17, 24.7, sz * 5.55), (17, 24.7, sz * 5.55), .03, y, 5); [bar(P, (x, 23.5, sz * 5.55), (x, 24.7, sz * 5.55), .03, y, 5) for x in [-17 + 34 * k / 14 for k in range(15)]]
    for sx in (-1, 1): bx(P, sx * 17 - .35, sx * 17 + .35, 22, 23.5, -5.6, 5.6, y, b)
    bx(P, 2.5, 5.5, 23.7, 24.1, -5.4, 5.4, DARK, b); bx(P, 2.9, 5.1, 24.1, 25.4, -1.8, 1.8, '#d8d4c8@paintedmetal', b); P.cyl(.5, .5, 2.2, (4 - 1.1 + 1.1 - 1.1, 24.6, 3.2), STEEL, S(L, 18, 10, 6), 'x')
    for x in (3, 5):
        for z in (-.9, .9): bar(P, (x, 13.4, z), (x, 23.8, z), .03, DARK, 4)
    bx(P, 2.6, 5.4, 13.0, 13.4, -3.0, 3.0, y, b); [bx(P, 4 + s * 1.1 - .1, 4 + s * 1.1 + .1, 12.8, 13.1, z - .1, z + .1, STEEL) for s in (-1, 1) for z in (-2.9, 2.9)]
    bx(P, -13.4, -11.4, 19.2, 21.8, 3.2, 5.4, '#e8e4dc@paintedmetal', b); bx(P, -13.2, -11.6, 20.2, 21.5, 5.4, 5.44, GLASS); bx(P, -11.4, -11.36, 20.2, 21.5, 3.4, 5.2, GLASS)
    if L < 2:
        for k in range(48): bar(P, (-14.25, 1.6 + k * .42, -5.62), (-13.75, 1.6 + k * .42, -5.62), .018, y, 4)
        for x in (-14.25, -13.75): bar(P, (x, 1.4, -5.62), (x, 22.6, -5.62), .03, y, 5)
    return P
def nacelle(L):
    """Mast head: origin at the mast axis on the ground, housing 5 x 2.2 x 2.4 centred 1.7 m towards +x, from 29.74 m."""
    P = Part(); w = '#eceae2@carpaint'; n = S(L, 22, 12, 8); T = move(1.7, 30.84, 0)
    P.tube([(-2.5, .1, 0), (-2.3, .08, 0), (-1.4, 0, 0), (1.6, 0, 0), (2.3, 0, 0), (2.5, 0, 0)], [(.7, .6), (1.0, .85), (1.2, 1.08), (1.2, 1.1), (1.05, 1.0), (.8, .8)], w, n, m=T, up=(0, 1, 0)); P.cyl(.75, .95, .5, (0, 29.6, 0), w, n); bar(P, (-1.9, 1.0, .3), (-1.9, 1.9, .3), .03, GAL, 5, T); P.box((.5, .06, .05), (-1.9, 1.9, .3), GAL, m=T); P.sphere(.14, (-1.3, 1.16, 0), '#d8281f@glass', 10, 6, m=T)
    if L < 2: [bx(P, -2.0, -.8, -.4 + k * .16, -.32 + k * .16, s * 1.17, s * 1.22, '#8d9396@paintedmetal', 0, T) for k in range(5) for s in (-1, 1)]
    return P
def rotor(L):
    """Three 16 m blades turning about +x."""
    P = Part(); w = '#f2f0e8@carpaint'; n = S(L, 20, 12, 7); P.lathe([(.85, -.55), (.98, -.1), (.92, .35), (.6, .85), (0, 1.15)], slot=w, seg=n, axis='x', caps=False)
    sec = [(.8, .34, .34, 0), (1.6, .36, .34, 0), (3.4, .85, .20, .32), (6, .72, .13, .2), (10, .5, .08, .1), (14, .3, .045, .03), (15.7, .14, .025, 0), (16, .03, .01, 0)]
    for k in range(3):
        T = turn(2 * math.pi * k / 3, 'X'); P.tube([(tw * .2, r, -c * .25 if c > .4 else 0) for r, c, t, tw in sec], [(t, c) if False else (c, t) for r, c, t, tw in sec], w, S(L, 14, 9, 6), m=T, up=(1, 0, 0))
        P.tube([(0, 14.4, -.06), (0, 15.2, -.04)], [(.29, .055), (.22, .045)], '#c8322a@carpaint', S(L, 14, 9, 6), m=T, up=(1, 0, 0)) if L < 2 else None
    return P
def spool(L):
    P = Part(); n = S(L, 28, 16, 10); w = '#b58f63@timber'; P.lathe([(.7, -.5), (.7, .5)], slot='#26282b@rubber', seg=n, axis='z', caps=False)
    if L == 0: [P.lathe([(.70, z - .03), (.735, z), (.70, z + .03)], slot='#2f3236@rubber', seg=n, axis='z', caps=False) for z in [-.46 + k * .066 for k in range(15)]]
    for s in (-1, 1): P.lathe([(.12, -.06), (.9, -.06), (.9, .06), (.12, .06)], (0, 0, s * .56), w, n, 'z', caps=False, smooth=False); P.lathe([(.3, -.075), (.3, .075)], (0, 0, s * .56), '#8a6a48@timber', n, 'z'); [bx(P, x - .008, x + .008, -math.sqrt(.8 - x * x), math.sqrt(.8 - x * x), s * .56 - .062, s * .56 + .062, '#7a5c3e@timber') for x in (-.6, -.36, -.12, .12, .36, .6)] if L == 0 else None
    return P


def plant(L, W, D, H, doors, dw, dh, rng_seed=1, vents=2, brick=False):
    """Works building: W x D x H box as the collider, low gable roof above it. Doors and windows face +z."""
    P = Part(); b = BV(L, .025); hw, hd = W / 2, D / 2; wl = 'wall@brick' if brick else 'wall@corrugated'; tr = 'trim@paintedmetal'; rise = min(1.5, D * .075)
    P.prism([(-hd, 0), (hd, 0), (hd, H), (0, H + rise), (-hd, H)], -hw, hw, wl, 'x')
    bx(P, -hw - .10, hw + .10, 0, .9 if H > 4 else .45, -hd - .10, hd + .10, '#a9a498@concrete' if not brick else '#8d8579@concrete', b)
    for s in (-1, 1):  # roof sheets, gutter, downpipes, barge boards
        P.grid([[(x, H + rise * (1 - t) + .10 - .02 * t, s * t * (hd + .35)) for t in (0, 1)] for x in (-hw - .3, hw + .3)], 'roof@corrugated', False, s < 0); P.grid([[(x, H + rise * (1 - t) + .02, s * t * (hd + .35)) for t in (0, 1)] for x in (-hw - .3, hw + .3)], tr, False, s > 0)
        bx(P, -hw - .3, hw + .3, H - .14, H + .10, s * (hd + .30), s * (hd + .46), tr, b)
        for x in (-hw + .25, hw - .25): P.tube([(x, H - .1, s * (hd + .36)), (x, H - .45, s * (hd + .10)), (x, .25, s * (hd + .10)), (x, .12, s * (hd + .28))], .055, tr, S(L, 9, 6, 4))
        for x in (-hw - .3, hw + .3): beam(P, (x, H + rise + .06, 0), (x, H + .02, s * (hd + .35)), .06, .26, tr)
        for x in (-hw - .02, hw + .02): bx(P, x - .07, x + .07, 0, H, s * hd - .07, s * hd + .07, tr)
    P.tube([(-hw - .3, H + rise + .11, 0), (hw + .3, H + rise + .11, 0)], [(.26, .05)] * 2, tr, S(L, 8, 6, 4), up=(0, 1, 0))
    n = max(2, round(W / 5))
    for f, half, off in (('z', hw, hd), ('-z', hw, hd), ('x', hd, hw), ('-x', hd, hw)):
        T = turn(FACE[f]) @ move(0, 0, off); m = max(1, round(half * 2 / 5))
        for k in range(1, m): x = -half + 2 * half * k / m; bx(P, x - .08, x + .08, 0, H, 0, .07, tr, 0, T) if not brick else bx(P, x - .22, x + .22, 0, H - .1, 0, .08, wl, 0, T)
        # high strip windows (work bays), or office windows low down
        for k in range(m):
            x = -half + 2 * half * (k + .5) / m
            if H > 4: y0, y1, w = H - 2.35, H - 1.2, min(1.35, half / m * .75)
            else: y0, y1, w = 1.0, 2.2, min(.95, half / m * .6)
            if H <= 4 and f == 'z' and any(abs(x - d) < dw / 2 + w for d in doors): continue
            pane(P, x - w, x + w, y0, y1, .02, 'office', y0 - .9 if H > 4 else 0, 1, T); [bx(P, x - w - .06, x + w + .06, y - .05, y + .05, 0, .09, tr, 0, T) for y in (y0, y1)]
            for t in range(S(L, 4, 2, 1) + 1): u = -w + 2 * w * t / S(L, 4, 2, 1); bx(P, x + u - .03, x + u + .03, y0, y1, 0, .08, tr, 0, T)
            bx(P, x - w - .12, x + w + .12, y0 - .12, y0 - .05, 0, .16, '#b9b4a8@concrete', 0, T)
    F_ = move(0, 0, hd)
    for d in doors:  # roller doors: frame, slats, drum housing, bollards, lamp, number plate
        T = F_ @ move(d, 0, 0); k = S(L, int(dh / .16), int(dh / .4), 0)
        bx(P, -dw / 2, dw / 2, 0, dh, .02, .05, '#8b9093@paintedmetal', 0, T); [bx(P, -dw / 2, dw / 2, .03 + i * dh / k, .03 + (i + .62) * dh / k, .05, .075, '#a4a8aa@paintedmetal', 0, T) for i in range(k)]
        for s in (-1, 1): bx(P, s * dw / 2, s * (dw / 2 + .16), 0, dh + .2, 0, .11, '#3a3d42@paintedmetal', b, T); P.cyl(.09, .09, 1.0, (s * (dw / 2 + .45), 0, .55), '#e2b33a@paintedmetal', S(L, 14, 8, 6), m=T); P.sphere(.09, (s * (dw / 2 + .45), 1.0, .55), '#e2b33a@paintedmetal', S(L, 14, 8, 6), S(L, 7, 4, 3), m=T)
        bx(P, -dw / 2 - .16, dw / 2 + .16, dh, dh + .34, 0, .20, '#3a3d42@paintedmetal', b, T); bx(P, -dw / 2, dw / 2, .0, .10, .05, .10, '#26282b@rubber', 0, T)
        if L < 2: P.tube([(0, dh + .7, .0), (0, dh + .85, .25), (0, dh + .75, .42)], .025, DARK, 6, m=T); P.lathe([(.05, .1), (.2, 0), (.19, -.01)], (0, dh + .66, .44), DARK, 12, m=T, caps=False); P.sphere(.07, (0, dh + .66, .44), '#fff1cf@glass', 8, 6, m=T)
    # personnel door beside the bays, with a small canopy, step, sign and meter box
    px = max([d + dw / 2 for d in doors] + [-hw]) + 1.35
    if px < hw - .7:
        T = F_ @ move(px, 0, 0); bx(P, -.52, .52, .02, 2.12, .02, .07, 'door@paintedmetal', 0, T); [bx(P, s * .52, s * .6, 0, 2.2, 0, .11, tr, 0, T) for s in (-1, 1)]; bx(P, -.6, .6, 2.12, 2.2, 0, .11, tr, 0, T); bx(P, -.75, .75, 0, .02, .0, .9, CONC, 0, T)
        P.prism([(.0, 2.55), (.95, 2.40), (.95, 2.46), (0, 2.63)], -.8, .8, 'roof@corrugated', 'x', m=T)
        if L < 2: bar(P, (.38, 1.02, .11), (.38, 1.16, .11), .02, STEEL, 6, T); bx(P, .8, 1.25, 1.2, 1.9, 0, .16, '#8d9396@paintedmetal', BV(L, .015), T); bx(P, .85, 1.2, 1.55, 1.85, .16, .17, '#e2b33a@panel', 0, T); P.tube([(1.0, 1.9, .05), (1.0, H - .2, .05)], .025, STEEL, 5, m=T)
    for k in range(vents):  # turbine ventilators and a flue on the ridge
        T = move(lerp(-hw * .6, hw * .6, (k + .5) / vents), H + rise + .06, 0); P.cyl(.32, .32, .4, (0, 0, 0), STEEL, S(L, 14, 9, 6), m=T); P.sphere(.42, (0, .62, 0), '#c3c9cb@steel', S(L, 18, 10, 6), S(L, 10, 6, 4), (1, .72, 1), m=T); P.lathe([(.36, .93), (.05, 1.02)], slot='#c3c9cb@steel', seg=S(L, 14, 9, 6), m=T, caps=False)
    if H > 7:
        T = move(hw - 4, H, -hd * .45); P.cyl(.55, .5, 5.2, (0, 0, 0), '#b6bcbf@steel', S(L, 24, 14, 8), m=T); P.lathe([(.5, 5.2), (.62, 5.25), (.62, 5.5), (.42, 5.5), (.42, 5.2)], slot=DARK, seg=S(L, 24, 14, 8), m=T, caps=False); [bar(P, (0, 4.4, 0), (math.cos(a) * 2.4, .4, math.sin(a) * 2.0), .015, STEEL, 4, T) for a in (.5, 2.6, 4.7)] if L < 2 else None
        for y, z in ((1.9, .32), (2.5, .32)): P.tube([(-hw + 1, y, hd + z), (doors[0] - dw / 2 - 1.0, y, hd + z)], .12, '#b87a4a@steel', S(L, 12, 7, 5)); [bx(P, x - .05, x + .05, y - .2, y + .16, hd, hd + z + .05, STEEL) for x in (-hw + 1.6, -hw + 4.5)] if doors[0] - dw / 2 - 1 > -hw + 5 else None
    return P
def coil(L):
    """Wall-mounted control panel, back at z 0, bottom at y 0 (.65 x .5)."""
    P = Part(); bx(P, -.32, .32, 0, .5, -.06, .05, '#8d9396@paintedmetal', BV(L, .015)); bx(P, -.28, .28, .04, .46, .05, .058, '#a9b1b3@paintedmetal', 0); bx(P, -.24, .02, .22, .40, .058, .066, '#20303a@glass')
    if L < 2:
        for k in range(4): P.cyl(.02, .02, .02, (-.21 + k * .065, .12, .058), ('#c8322a', '#3a8a4a', '#e2b33a', '#d8d4c8')[k] + '@panel', 10, 'z')
        P.lathe([(.085, 0), (.10, .012), (.085, .024), (.07, .012), (.085, 0)], (.15, .28, .085), '#c8322a@paintedmetal', 18, 'z', caps=False); bar(P, (.15, .28, .05), (.15, .28, .10), .014, STEEL, 6); [bar(P, (.15 - .085 * math.cos(a), .28 - .085 * math.sin(a), .097), (.15 + .085 * math.cos(a), .28 + .085 * math.sin(a), .097), .007, '#c8322a@paintedmetal', 5) for a in (.3, 1.87)]
        [bar(P, (x, .5, 0), (x, .9, 0), .018, STEEL, 6) for x in (-.2, .2)]
    return P
def hyperring(L):
    """Lip for a cooling tower mouth, radius 1 at y 0 (scaled in the game)."""
    P = Part(); n = S(L, 48, 32, 20); P.lathe([(.955, -.03), (1.03, -.03), (1.045, .0), (1.045, .045), (1.03, .06), (.955, .06), (.955, -.03)], slot='#c4beb0@concrete', seg=n, caps=False); return P


BIG = dict(ao=.8, ao_dist=2.2, rays=18); MID = dict(ao=.8, ao_dist=1.0, rays=18, ground=0); LIT = dict(ao=.7, ao_dist=.4, rays=16, ground=0)
put('civic.cityhall', cityhall, BIG); put('civic.stadium', stadium, BIG); put('civic.seats', seat4, {}); put('civic.goal', goal, {}); put('civic.bridge', bridge, MID); put('civic.jetty', jetty, LIT); put('civic.tvtower', tvtower, BIG)
put('airport.tower', atc, BIG); put('airport.bay', bay, BIG); put('airport.end', bayend, {}); put('airport.canopy', canopy, MID); put('airport.column', column, {}); put('airport.jetbridge', jetbridge, MID); put('airport.hangar', hangar, dict(ao=.35, ao_dist=1.6, rays=18)); put('airport.tank', fueltank, MID)
for i, (W, D, H, SW, SD) in enumerate(((24, 16, 6, 22, 14), (26, 18, 6, 28, 16), (16, 12, 4.6, 14, 10))): put(f'farm.barn{i}', lambda L, W=W, D=D, H=H: barn(L, W, D, H), MID); put(f'farm.shed{i}', lambda L, W=SW, D=SD: shed(L, W, D), MID)
put('farm.silo', silo, MID); put('farm.tank', rtank, MID); put('farm.windmill', windmill, LIT); put('farm.fan', fan, {}); put('farm.hay', hay, LIT); put('farm.scarecrow', scarecrow, LIT)
put('works.transformer', transformer, MID); put('works.crane', crane, MID); put('works.nacelle', nacelle, {}); put('works.rotor', rotor, {}); put('works.spool', spool, LIT)
put('works.hall', lambda L: plant(L, 62, 18, 9, (-15.5, 0, 15.5), 6, 4, vents=5), MID); put('works.store', lambda L: plant(L, 18, 14, 5, (0,), 3.5, 2.7, 2), MID); put('works.office', lambda L: plant(L, 10, 7, 3.3, (), 0, 0, 3, 1, True), MID)
put('works.panel', coil, LIT); put('works.rim', hyperring, {}); put('works.ridge', lambda L: plant(L, 12, 4, 3.5, (-3.2,), 2.4, 2.5, 4, 1), MID)
pk.save()
