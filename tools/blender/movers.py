"""Animals, birds, aircraft, airport and farm vehicles, forklift, bicycle.   blender ... --python tools/blender/movers.py"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

from animals import cow, cowleg, sheep, sheepleg, dogbody, dogtail, dogleg
from machines import tractor, tractorglass, harvester, harvesterglass, reel, forklift, lampset, tractorwheel

ONLY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []   # names (or starts of names) -> only those, into the _test pack
pk = Pack('_test' if ONLY else 'movers')
def put(mid, fn, ao=None, **k):
    if not ONLY or any(mid.startswith(o) for o in ONLY): add_model(pk, mid, fn, ao, **k)
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
DARK, STEEL, RUB, CH = '#222427@paintedmetal', '#8d9190@steel', '#1f2022@rubber', '#c3c7c8@steel'


# ==== animals ========================================================================================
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
        P.tube([(h * .5, wy - .02, 1.45), (h * .5, wy - .10, 1.62), (h * .5, wy - .11, 2.06)], .012, STEEL, 6)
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
        if L < 2 and twin: bx(P, x - .5, x - .47, top - .75, top, z - .7, z + .7, 'base@carpaint'); [bar(P, (x, top - .4, z + d), (x - .48, top - .4, z + d), .022, CH, 6) for d in (-.4, .4)]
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
            w = rng.uniform(.3, .46); bx(P, -.6 + rng.uniform(0, .1), .55 + rng.uniform(-.1, .05), .535 + ly * .29, .535 + ly * .29 + rng.uniform(.29, .34), z, z + w, cols[k % 7] + '@fabric', BV(L, .05)); z += w + .02; k += 1
    bar(P, (0, .46, 1.05), (0, .42, 1.75), .03, DARK, 6)
    for x in (-.62, .62):
        for z in (-.75, .75): tyre(P, x, .22, z, .22, .14, L)
    return P
def fueltruck(L):
    P = Part(); w = '#ece8de@carpaint'; b = BV(L, .05)
    P.prism([(1.25, .55), (3.45, .55), (3.50, 1.25), (3.36, 1.45), (3.10, 2.40), (2.95, 2.52), (1.25, 2.52)], -1.14, 1.14, w, 'x', BV(L, .06))
    P.prism([(3.375, 1.50), (3.13, 2.34), (3.15, 2.35), (3.40, 1.51)], -.98, .98, '#26323a@glass', 'x')
    for s in (-1, 1): P.prism([(2.05, 1.5), (3.12, 1.5), (2.92, 2.28), (2.05, 2.28)], s * 1.145 - .006, s * 1.145 + .006, '#26323a@glass', 'x'); bx(P, s * 1.0 - .13, s * 1.0 + .13, .85, 1.05, 3.46, 3.52, '#f2efe6@glass', BV(L, .01)); P.box((.10, .36, .16), (s * 1.30, 1.75, 3.1), DARK, BV(L, .03)); [bar(P, (s * 1.12, y, 2.98), (s * 1.29, y, 3.1), .014, DARK, 5) for y in (1.62, 1.88)]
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
        P.box((.10, .40, .20), (s * 1.42, 2.3, 4.9), DARK, BV(L, .03)) if L < 2 else None; bar(P, (s * 1.26, 2.62, 4.82), (s * 1.42, 2.47, 4.9), .018, DARK, 5) if L < 2 else None
    bx(P, -1.12, 1.12, 1.15, 2.55, 4.985, 5.02, g, BV(L, .02)); bx(P, -1.1, 1.1, 1.5, 2.55, -5.02, -4.985, g, BV(L, .02)); bx(P, -.8, .8, 2.62, 2.86, 4.99, 5.03, '#1d1e20@plain'); bx(P, -.7, .7, 2.66, 2.82, 5.03, 5.034, '#ffb545@plain')
    for x in (-1.12, 1.12):
        for z in (-3.25, 3.25): tyre(P, x, .46, z, .46, .28, L); P.cyl(.56, .56, .02, (x * 1.145 - (.02 if x < 0 else 0), .46, z), DARK, S(L, 22, 12, 8), 'x') if False else None
    return P


# ==== farm + yard machines (dimensions from machineryConfig.js / powerMachineryConfig.js) =============
def crate(L):
    """Pallet + crate on the forks, 1.1 x 1 m, resting at y 0.25."""
    P = Part(); w = '#a5845f@timber'; b = BV(L, .006)
    for z in (1.40, 1.60, 1.90, 2.20, 2.40): bx(P, -.6, .6, .375, .40, z - .07, z + .07, w, b)
    for x in (-.53, 0, .53): bx(P, x - .06, x + .06, .25, .375, 1.35, 2.45, w, b)
    for f, W, d in (('z', 1.1, .5), ('-z', 1.1, .5), ('x', 1.0, .55), ('-x', 1.0, .55)):
        T = move(0, 0, 1.9) @ turn(FACE[f])
        for k in range(5): y = .40 + k * .15; bx(P, -W / 2, W / 2, y + .006, y + .144, d - .03, d - .004, '#b8925f@timber', b, m=T)
        for x in (-W / 2 + .05, W / 2 - .05): bx(P, x - .05, x + .05, .40, 1.15, d - .005, d + .02, w, b, m=T)
    bx(P, -.5, .5, .40, 1.10, 1.45, 2.35, '#6d5641@timber'); bx(P, -.55, .55, 1.13, 1.155, 1.4, 2.4, '#b8925f@timber', b)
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
    if L == 0: P.cyl(.035, .035, .16, (0, .40, .10), '#d9dcd8@panel', 12, rot=Matrix.Rotation(.75, 3, 'X')); P.cyl(.02, .02, .022, (0, .76, -.249), '#c8281f@glass', 8, 'z')
    return P


AN = dict(ao=.65, ao_dist=.25, rays=20, ground=0); VE = dict(ao=.8, ao_dist=.45, rays=20, ground=0); PL = dict(ao=.6, ao_dist=1.2, rays=16)
LG = dict(ao=.45, ao_dist=.14, rays=14)
put('cow.body', cow, AN, angle=80); put('cow.leg', lambda L: cowleg(L, False), LG, angle=70); put('cow.hind', lambda L: cowleg(L, True), LG, angle=70)
put('sheep.body', sheep, dict(ao=.8, ao_dist=.12, rays=24, ground=0), angle=80); put('sheep.leg', lambda L: sheepleg(L, False), LG, angle=70); put('sheep.hind', lambda L: sheepleg(L, True), LG, angle=70)
put('kelpie.body', dogbody, AN, angle=80); put('dog.body', lambda L: dogbody(L, False), AN, angle=80); put('dog.tail', dogtail, {})
put('dog.leg', lambda L: dogleg(L, False), dict(ao=.4, ao_dist=.08, rays=12), angle=70); put('dog.hind', lambda L: dogleg(L, True), dict(ao=.4, ao_dist=.08, rays=12), angle=70)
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
