"""Boats: tinny, speedboat, jet ski, cruiser, yacht.   blender -b --factory-startup --python tools/blender/boats.py
+Z = bow, y 0 = waterline, x 0 = centre line. Seats and helms match src/vehicles/vehicleTypes.js."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

ONLY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
pk = Pack('_test' if ONLY else 'boats')
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
GEL, DARK, STEEL, RUB, TEAK, GLASS = '#f1efe8@carpaint', '#232528@paintedmetal', '#c3c7c8@steel', '#1f2022@rubber', '#b98a55@timber', '#22333d@glass'
def put(mid, fn, ao=None, **k):
    if ONLY and not any(mid.startswith(o) for o in ONLY): return
    add_model(pk, mid, fn, ao, **k)

FLIP = False
def hull(P, st, L, top=GEL, bottom='#26323a@carpaint', stripe=None, inner=None, floor=None):
    """st: stern to bow (z, half beam at the sheer, sheer y, half beam at the chine, chine y, keel y)."""
    m = S(L, 4, 2, 1); full = []
    for i in range(len(st) - 1):  # smooth stations between the given ones
        for k in range(m):
            t = k / m; p0, p1, p2, p3 = st[max(0, i - 1)], st[i], st[i + 1], st[min(len(st) - 1, i + 2)]
            full.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3)))
    full.append(st[-1]); fl = lambda b: max(b, .012)
    def row(q):
        z, b, s, cb, cy, k = q; b, cb = fl(b), fl(cb); w1, w2 = cy + (s - cy) * .52, cy + (s - cy) * .68; f = lambda y: cb + (b - cb) * ((y - cy) / max(1e-6, s - cy)) ** .75
        half = [(0, k), (cb * .55, k + (cy - k) * .62), (cb, cy), (f(w1), w1), (f(w2), w2), (b, s)]; return [(-x, y, z) for x, y in reversed(half)] + [(x, y, z) for x, y in half[1:]]
    R = [row(q) for q in full]; cols = [top, stripe or top, top, bottom, bottom]
    P.grid(R, lambda j, i: cols[i if i < 5 else 9 - i], True, True); P.add(R[0], [tuple(range(11))[::-1]], top, False)  # transom
    for s in (0, -1): P.tube([r[s] for r in R], S(L, .035, .035, .03), '#d9d6cc@paintedmetal' if stripe else RUB, S(L, 8, 5, 3))   # rub rail
    if inner:  # inside of an open hull: walls, floor, gunwale
        w = .07; I = [[(-max(.01, fl(b) - w), s, z), (-max(.01, fl(cb) - w), floor, z), (max(.01, fl(cb) - w), floor, z), (max(.01, fl(b) - w), s, z)] for z, b, s, cb, cy, k in full]
        P.grid(I, inner, False, False if FLIP else True); P.add(I[0], [(3, 2, 1, 0)], inner, False)
        for i in (0, 3): P.grid([[r[0 if i == 0 else -1], q[i]] for r, q in zip(R, I)], top, True, i != 0)
        P.add([R[0][0], R[0][-1], I[0][3], I[0][0]], [(0, 1, 2, 3)], top, False)
    return full, R
def deck(P, full, z0, z1, y, slot, inset=.03, thick=.05, dy=0.0):
    """Deck following the hull between two stations, y above the sheer."""
    q = [f for f in full if z0 - 1e-6 <= f[0] <= z1 + 1e-6]; rows = [[(-max(.01, f[1] - inset), f[2] + y + dy, f[0]), (0, f[2] + y + .04, f[0]), (max(.01, f[1] - inset), f[2] + y + dy, f[0])] for f in q]; P.grid(rows, slot, True, True)
def seat(P, x, y, z, L, c='#efe9dd@fabric', w=.52, rot=0):
    M = move(x, y, z) @ turn(rot); b = BV(L, .05); P.box((w, .16, .52), (0, .36, 0), c, b, m=M); P.box((w, .52, .14), (0, .68, -.24), c, b, m=M); P.cyl(.05, .07, .28, (0, 0, 0), STEEL, S(L, 10, 6, 4), m=M)
    if L == 0: P.box((w * .6, .02, .4), (0, .445, .02), '#c9b896@fabric', .008, m=M)
def wheel(P, x, y, z, L, tilt=-.5, r=.17):
    M = move(x, y, z) @ turn(tilt, 'X'); P.lathe([(r - .014, 0), (r, -.014), (r + .014, 0), (r, .014), (r - .014, 0)], (0, 0, 0), DARK, S(L, 22, 12, 7), 'z', caps=False, m=M); [bar(P, (0, 0, 0), (r * math.sin(a), r * math.cos(a), 0), .011, STEEL, S(L, 6, 4, 3), M) for a in (0, 2.1, 4.2)]; bar(P, (0, 0, 0), (0, 0, .16), .02, DARK, S(L, 8, 5, 3), M)
def outboard(P, x, y, z, L, c='#26292d@carpaint', k=1.0):
    M = move(x, y, z) @ Matrix.Scale(k, 4); b = BV(L, .05)
    P.tube([(0, .62, -.30), (0, .60, -.10), (0, .30, -.06), (0, .22, -.10)], [(.17, .30), (.20, .32), (.17, .24), (.10, .15)][:4], c, S(L, 16, 9, 5), m=M, up=(0, 0, 1)); P.box((.13, .72, .24), (0, -.12, -.14), DARK, b, m=M); P.box((.05, .30, .30), (0, -.52, -.16), DARK, BV(L, .02), m=M); P.box((.22, .015, .34), (0, -.40, -.16), DARK, m=M)
    P.lathe([(.055, -.18), (.06, .06), (0, .16)], (0, -.52, -.16), DARK, S(L, 12, 7, 4), 'z', m=M, caps=False); P.box((.20, .34, .10), (0, .10, .06), STEEL, BV(L, .02), m=M)
    for i in range(3): P.box((.05, .16, .02), (0, .09, 0), STEEL, m=M @ move(0, -.52, -.36) @ turn(i * 2.094, 'Z') @ turn(.5, 'Y')) if L < 2 else None
def rails(P, pts, h, L, n=0, slot=STEEL):
    """Stanchions with a top and a middle wire along deck points."""
    P.tube([(x, y + h, z) for x, y, z in pts], .018, slot, S(L, 8, 5, 3)); P.tube([(x, y + h * .5, z) for x, y, z in pts], .008, slot, S(L, 5, 4, 3)) if L < 2 else None; [bar(P, p, (p[0], p[1] + h, p[2]), .014, slot, S(L, 6, 4, 3)) for p in pts]

# ---- 4.2 m aluminium tinny -----------------------------------------------------------------------------------
def tinny(L):
    P = Part(); al = '#b9c1c4@steel'; full, R = hull(P, [(-2.0, .78, .50, .70, -.04, -.16), (-1.2, .84, .50, .74, -.04, -.18), (0, .86, .53, .72, -.03, -.20), (1.0, .74, .60, .52, .04, -.17), (1.7, .42, .70, .22, .18, -.02), (2.12, .03, .80, .02, .42, .30)], L, top=al, bottom='#a7afb2@steel', stripe='paint@paintedmetal', inner='#c6cccd@steel', floor=.02)
    for z, w in ((-1.45, .74), (-.35, .80), (.75, .70)): P.box((w * 2, .05, .30), (0, .36, z), TEAK, BV(L, .012)); P.box((w * 1.7, .30, .04), (0, .19, z - .1), al)
    deck(P, full, 1.35, 2.1, -.02, al)
    if L < 2:
        for k in range(6): z = -1.7 + k * .55; bx(P, -.62, .62, .02, .05, z - .02, z + .02, '#aab2b5@steel')
        for s in (-1, 1): bar(P, (s * .62, .42, -1.2), (s * .30, .44, 1.0), .022, TEAK, 6); P.box((.13, .02, .46), (s * .27, .44, 1.2), TEAK, BV(L, .006)); P.lathe([(.04, -.02), (.055, 0), (.04, .02)], (s * .84, .54, -.1), STEEL, 10, 'x', caps=False)
        P.tube([(0, .42, 1.8), (.12, .45, 1.65), (-.1, .46, 1.5), (.08, .47, 1.42)], .014, '#d9cfa8@fabric', 5); P.box((.30, .22, .22), (.38, .14, .25), '#c8322a@paintedmetal', BV(L, .03))
    outboard(P, 0, .42, -2.05, L, 'paint@carpaint', .82); bar(P, (0, .90, -2.0), (-.10, .92, -1.45), .024, DARK, S(L, 8, 5, 3)); return P

# ---- 6.6 m bow rider -----------------------------------------------------------------------------------------
def speedboat(L):
    P = Part(); full, R = hull(P, [(-3.1, 1.10, .72, .98, -.02, -.38), (-2.2, 1.14, .74, 1.02, -.02, -.42), (-.6, 1.18, .80, 1.02, .0, -.44), (.9, 1.08, .90, .82, .06, -.40), (2.2, .72, 1.02, .42, .22, -.22), (3.0, .32, 1.12, .14, .48, .10), (3.42, .02, 1.18, .02, .78, .66)], L, stripe='paint@carpaint', inner='#e6e1d5@panel', floor=.10)
    b = BV(L, .04); deck(P, full, 1.55, 3.42, .0, GEL, .02); deck(P, full, .55, 1.6, .0, GEL, .02)
    bx(P, -1.02, 1.02, .10, .92, .62, .78, GEL, b); bx(P, -1.0, -.18, .92, 1.10, .36, .82, DARK, b); wheel(P, -.55, 1.06, .30, L)
    # wraparound screen
    sc = [(-1.05, .02), (-.92, .62), (-.45, .92), (0, .98), (.45, .92), (.92, .62), (1.05, .02)]; P.grid([[(x, .90 + .03 * abs(x), z + .10) for x, z in sc], [(x * .90, 1.36, z - .26) for x, z in sc]], '#8fb3c0@glass', True, True); P.grid([[(x, .90 + .03 * abs(x), z + .10) for x, z in sc], [(x * .90, 1.36, z - .26) for x, z in sc]], '#8fb3c0@glass', True); P.tube([(x * .90, 1.36, z - .26) for x, z in sc], .018, STEEL, S(L, 8, 5, 3))
    for x in (-.55, .55): seat(P, x, .10, -.35, L, 'trim@fabric')
    P.box((2.0, .42, .56), (0, .31, -1.75), '#efe9dd@fabric', BV(L, .07)); P.box((2.0, .48, .16), (0, .72, -2.02), 'trim@fabric', BV(L, .06)); bx(P, -1.05, 1.05, .10, .70, -2.95, -2.10, GEL, BV(L, .06))
    if L < 2:
        P.box((1.7, .06, .7), (0, .73, -2.5), '#c9b896@fabric', BV(L, .025)); [bx(P, x, x + .05, .101, .108, -1.4, .6, '#8d6a42@timber') for x in [-.9 + k * .16 for k in range(12)]]
        rails(P, [(-.98, .93, 1.2), (-.70, 1.02, 2.2), (-.30, 1.12, 3.0), (0, 1.18, 3.3), (.30, 1.12, 3.0), (.70, 1.02, 2.2), (.98, .93, 1.2)], .20, L)
        for s in (-1, 1): P.box((.05, .07, .22), (s * 1.13, .80, -2.6), STEEL, .01); P.box((.05, .07, .22), (s * .62, 1.05, 2.4), STEEL, .01)
        P.tube([(-1.0, .82, -1.1), (-.96, 1.75, -1.25), (0, 1.92, -1.3), (.96, 1.75, -1.25), (1.0, .82, -1.1)], .035, STEEL, S(L, 10, 6)); P.box((.16, .10, .10), (0, 1.98, -1.3), '#fff4dc@glass', .02)
        bar(P, (0, .75, 3.36), (0, .80, 3.5), .02, STEEL, 6); P.sphere(.03, (.98, .86, 1.5), '#3aa05a@glass', 8, 6); P.sphere(.03, (-.98, .86, 1.5), '#c8322a@glass', 8, 6)
    bx(P, -.95, .95, .14, .20, -3.62, -3.05, TEAK, BV(L, .015)); outboard(P, 0, .36, -3.28, L, 'paint@carpaint', 1.05); return P

# ---- jet ski -------------------------------------------------------------------------------------------------
def jetski(L):
    P = Part(); full, R = hull(P, [(-1.45, .50, .22, .44, -.02, -.16), (-.9, .56, .26, .50, -.04, -.22), (0, .57, .32, .48, -.02, -.24), (.7, .48, .42, .34, .06, -.18), (1.2, .28, .52, .15, .24, .02), (1.52, .03, .60, .02, .46, .38)], L, top='paint@carpaint', bottom=DARK, stripe=GEL)
    deck(P, full, -1.45, 1.5, 0, DARK, .06, dy=-.02)
    P.tube([(0, .34, -1.30), (0, .56, -1.12), (0, .66, -.55), (0, .62, -.05), (0, .60, .22)], [(.16, .10), (.22, .17), (.20, .19), (.17, .16), (.16, .14)], '#2a2c30@fabric', S(L, 16, 9, 6), up=(0, 1, 0))   # saddle
    P.tube([(0, .40, -1.25), (0, .40, -.4), (0, .40, .3)], [(.24, .14), (.26, .16), (.26, .16)], 'paint@carpaint', S(L, 14, 8, 5), up=(0, 1, 0))
    P.tube([(0, .60, .16), (0, .74, .42), (0, .66, .85), (0, .56, 1.25), (0, .55, 1.44)], [(.20, .16), (.27, .20), (.27, .20), (.17, .12), (.04, .03)], 'paint@carpaint', S(L, 18, 10, 6), up=(0, 1, 0)); P.tube([(0, .80, .30), (0, .92, .22)], [(.12, .07), (.09, .05)], DARK, S(L, 12, 7, 4), up=(0, 0, 1))
    P.tube([(-.42, .98, .12), (-.20, .96, .24), (.20, .96, .24), (.42, .98, .12)], .018, DARK, S(L, 8, 5, 3)); [P.tube([(s * .30, .975, .185), (s * .44, .985, .11)], .026, RUB, S(L, 8, 5, 3)) for s in (-1, 1)]
    if L < 2:
        P.box((.20, .015, .10), (0, .965, .20), '#1c2a33@glass', .006); [P.tube([(s * .24, .84, .62), (s * .36, .92, .60)], [(.03, .02), (.06, .035)], DARK, 7) for s in (-1, 1)]; [bx(P, s * .34, s * .50, .26, .275, -1.0, .35, RUB) for s in (-1, 1)]
        bx(P, -.34, .34, .20, .25, -1.66, -1.42, DARK, BV(L, .015)); P.cyl(.10, .10, .14, (0, .02, -1.56), STEEL, S(L, 14, 8), 'z'); P.tube([(-.18, .42, -1.34), (-.16, .56, -1.40), (.16, .56, -1.40), (.18, .42, -1.34)], .015, STEEL, 6)
        P.grid([[(x, .84 + .16 * (1 - (x / .25) ** 2), .55 - .10 * (1 - abs(x) / .25)) for x in (-.25, -.12, 0, .12, .25)], [(x * 1.1, .72, .70) for x in (-.25, -.12, 0, .12, .25)]], '#3a4a55@glass', True)
    return P

# ---- 11.5 m sport cruiser ------------------------------------------------------------------------------------
def cruiser(L):
    P = Part(); full, R = hull(P, [(-5.4, 1.75, 1.05, 1.60, .02, -.62), (-3.5, 1.82, 1.08, 1.66, .02, -.70), (-.5, 1.86, 1.20, 1.60, .05, -.74), (2.2, 1.62, 1.42, 1.18, .20, -.62), (4.2, 1.02, 1.62, .58, .50, -.25), (5.4, .45, 1.76, .20, .95, .35), (6.0, .03, 1.84, .02, 1.35, 1.1)], L, stripe='paint@carpaint', inner='#e6e1d5@panel', floor=.42)
    b = BV(L, .05); deck(P, full, .6, 6.0, 0, GEL, .02); [bx(P, x, x + .07, .421, .43, -5.2, .5, '#8d6a42@timber') for x in [-1.5 + k * .2 for k in range(16)]] if L < 2 else bx(P, -1.5, 1.5, .421, .43, -5.2, .5, TEAK)
    # cabin trunk, raked windscreen, hard top on an arch
    P.prism([(.55, 1.1), (3.9, 1.5), (3.5, 1.86), (1.6, 2.12), (.55, 2.12)], -1.12, 1.12, GEL, 'x', b); P.prism([(1.45, 1.80), (3.05, 1.66), (2.75, 1.86), (1.45, 1.98)], -1.135, 1.135, GLASS, 'x')
    P.prism([(.56, 2.10), (1.75, 2.10), (.75, 2.95), (.40, 2.95)], -1.10, 1.10, GLASS, 'x'); P.prism([(-2.6, 2.93), (.95, 2.93), (.60, 3.10), (-2.4, 3.10)], -1.35, 1.35, GEL, 'x', b)
    for s in (-1, 1): beam(P, (s * 1.42, 1.1, -2.6), (s * 1.24, 2.95, -2.0), .16, .5, GEL, BV(L, .03)); beam(P, (s * 1.12, 2.1, 1.7), (s * 1.08, 2.95, .72), .06, .06, GEL)
    bx(P, -1.0, -.1, .43, 1.42, .30, .60, GEL, b); wheel(P, -.55, 1.42, .16, L); seat(P, -.55, .43, -.55, L, 'trim@fabric', .62); seat(P, .55, .43, -.55, L, 'trim@fabric', .62)
    P.box((2.6, .42, .62), (0, .64, -4.6), '#efe9dd@fabric', BV(L, .08)); P.box((2.6, .50, .18), (0, 1.06, -4.92), 'trim@fabric', BV(L, .06)); [P.box((.62, .42, 1.5), (s * 1.18, .64, -3.5), '#efe9dd@fabric', BV(L, .08)) for s in (-1, 1)]; P.cyl(.05, .05, .48, (0, .43, -3.4), STEEL, S(L, 10, 6, 4)); P.box((.9, .05, .7), (0, .93, -3.4), TEAK, BV(L, .02))
    if L < 2:
        rails(P, [(-1.5, 1.34, 1.4), (-1.40, 1.50, 3.0), (-.95, 1.62, 4.3), (-.42, 1.74, 5.3), (0, 1.84, 5.8), (.42, 1.74, 5.3), (.95, 1.62, 4.3), (1.40, 1.50, 3.0), (1.5, 1.34, 1.4)], .55, L); P.lathe([(.32, 3.10), (.34, 3.18), (.0, 3.42)], (0, 0, -1.2), GEL, S(L, 18, 10), caps=False); bar(P, (.6, 3.1, -1.6), (.5, 4.6, -2.1), .012, DARK, 4)
        P.box((1.5, .08, 1.7), (0, 2.02, 2.35), '#c9b896@fabric', BV(L, .03)) if False else None; [P.sphere(.09, (s * 1.86, .72, z), '#26292d@rubber', 10, 7, (.8, 1.9, .8)) for s in (-1, 1) for z in (-3.2, -.6)]; [P.cyl(.16, .16, .02, (s * 1.30, 1.25, 2.95), GLASS, 14, 'x') for s in (-1, 1)] if False else None
    bx(P, -1.6, 1.6, .20, .30, -6.3, -5.35, TEAK, BV(L, .02)); [outboard(P, x, .52, -5.72, L, '#26292d@carpaint', 1.35) for x in (-.6, .6)]; return P

# ---- 34 m yacht ----------------------------------------------------------------------------------------------
def yacht(L):
    """Decks you can walk on (colliders in src/dubai): main 2.3, upper 4.9, sun 7.5; helm on the upper deck."""
    P = Part(); full, R = hull(P, [(-16.0, 3.35, 2.20, 3.15, .10, -1.5), (-12, 3.55, 2.25, 3.35, .10, -1.7), (-4, 3.70, 2.40, 3.30, .15, -1.9), (4, 3.55, 2.75, 2.75, .35, -1.8), (10, 2.55, 3.20, 1.55, .9, -1.2), (14.5, 1.15, 3.65, .5, 1.9, .2), (17.0, .05, 3.95, .03, 3.0, 2.4)], L, stripe='paint@carpaint')
    b = BV(L, .08); wood = '#b98a55@timber'
    def slab(z0, z1, y, w0, w1, t=.18, top=wood): P.prism([(-w0, z0), (w0, z0), (w1, z1), (-w1, z1)][::1], y - t, y - .02, GEL, 'y', BV(L, .04)); P.add([(-w0 + .1, y, z0 + .1), (w0 - .1, y, z0 + .1), (w1 - .1, y, z1 - .1), (-w1 + .1, y, z1 - .1)], [(3, 2, 1, 0)], top, False)
    deck(P, full, -16.0, 17.0, .0, wood, .10); bx(P, -3.2, 3.2, .45, .60, -18.6, -15.9, wood, b)   # swim platform
    def house(z0, z1, y0, y1, w, rake, slot=GEL, tint=GLASS):
        P.prism([(z0, y0), (z1, y0), (z1 - rake, y1), (z0 + .2, y1)], -w, w, slot, 'x', b); h = y1 - y0; P.prism([(z0 + .9, y0 + h * .30), (z1 - rake * .42, y0 + h * .30), (z1 - rake * .86, y0 + h * .82), (z0 + .9, y0 + h * .82)], -w - .02, w + .02, tint, 'x')
        P.grid([[(x, y0 + h * .28, z1 - rake * .28 + .03) for x in (-w * .9, w * .9)], [(x, y0 + h * .84, z1 - rake * .84 + .03) for x in (-w * .9, w * .9)]], tint, False, False); n = S(L, 7, 4, 0)
        for s in (-1, 1): [bx(P, s * (w + .015), s * (w + .05), y0 + h * .30, y0 + h * .82, z - .05, z + .05, GEL) for z in [lerp(z0 + .9, z1 - rake, k / max(1, n)) for k in range(n + 1)] if n]
        pane(P, -w * .7, w * .7, y0 + .15, y0 + h * .85, .02, 'home', .1, 2, at(0, 0, z0, '-z'))
    house(-9.5, 7.5, 2.35, 4.72, 2.75, 3.0); slab(-13.6, 6.2, 4.90, 3.25, 2.5); house(-6.5, 4.4, 4.90, 7.28, 2.35, 2.6); slab(-9.8, 3.4, 7.46, 2.75, 2.0)
    # radar arch, sun deck sofas, hot tub, umbrellas, tables, tenders
    for s in (-1, 1): P.tube([(s * 2.0, 7.46, -4.6), (s * 1.7, 9.3, -5.2), (s * .6, 9.75, -5.4)], [(.12, .5), (.10, .42), (.08, .36)], GEL, S(L, 12, 7, 5), up=(0, 0, 1))
    P.box((1.6, .14, .8), (0, 9.78, -5.4), GEL, b); P.sphere(.55, (0, 10.4, -5.4), GEL, S(L, 20, 11, 7), S(L, 12, 7, 5)); bar(P, (.5, 9.8, -5.5), (.5, 12.4, -5.9), .03, STEEL, 5)
    P.lathe([(1.05, 0), (1.15, .55), (.95, .58), (.88, .42), (0, .42)], (0, 7.46, .9), [GEL, GEL, GEL, '#5fc4d8@glass'], S(L, 28, 16, 9), caps=False)
    for z, y, w in ((-12.6, 4.90, 2.6), (-8.6, 7.46, 2.1), (-14.6, 2.25, 2.6)): P.box((w * 1.7, .40, .8), (0, y + .22, z), '#efe9dd@fabric', BV(L, .1)); P.box((w * 1.7, .46, .2), (0, y + .62, z - .38), 'trim@fabric', BV(L, .08)); P.cyl(.06, .06, .42, (0, y, z + 1.3), STEEL, S(L, 10, 6, 4)); P.lathe([(0, .42), (.62, .42), (.62, .48), (0, .48)], (0, y, z + 1.3), wood, S(L, 22, 12, 7), caps=False)
    for x in (-1.35, 1.35):
        for z in (-2.6, -1.2): P.box((.66, .12, 1.0), (x, 7.72, z), '#efe9dd@fabric', BV(L, .04)); P.box((.66, .10, .62), (x, 7.94, z - .72), '#efe9dd@fabric', BV(L, .04), rot=Matrix.Rotation(.8, 3, 'X')) if L < 2 else None
    bx(P, -.8, .8, 4.90, 5.95, 5.05, 5.4, GEL, b) if False else None
    if L < 2:
        rail = lambda pts, h=.95: rails(P, pts, h, L)
        for s in (-1, 1):
            rail([(s * (f[1] - .14), f[2], f[0]) for f in full if f[0] > -15.6][::S(L, 2, 2)]); rail([(s * 3.12, 4.9, z) for z in (-13.4, -11.4, -9.4, -7.4, -5.4, -3.4, -1.4, .6, 2.6, 4.6)]); rail([(s * 2.6, 7.46, z) for z in (-9.6, -7.6, -5.6, -3.6, -1.6, .4, 2.4)])
            [bx(P, s * 2.95 - .42, s * 2.95 + .42, 2.25 + k * .29, 2.30 + k * .29, -10.2 + k * .30, -9.88 + k * .30, wood) for k in range(10)]; [bx(P, s * 2.0 - .36, s * 2.0 + .36, 4.9 + k * .28, 4.95 + k * .28, -7.7 + k * .30 - 2.0, -7.38 + k * .30 - 2.0, wood) for k in range(10)] if s > 0 else None; [beam(P, (s * 2.95 + e * .38, 2.2, -10.05), (s * 2.95 + e * .38, 4.85, -7.35), .05, .22, GEL) for e in (-1, 1)]; [beam(P, (2.0 + e * .33, 4.85, -9.55), (2.0 + e * .33, 7.42, -6.8), .05, .22, GEL) for e in (-1, 1)] if s > 0 else None
            [P.cyl(.24, .24, .04, (s * (3.58 if z < 2 else 3.35), 1.35, z), GLASS, S(L, 18, 10), 'x') for z in (-10, -7, -4, -1, 2)]; P.box((.9, .5, 2.6), (s * 1.9, 3.5, 11.0 if s > 0 else -40), '#c8322a@carpaint', b) if False else None
        rail([(-3.1, 4.9, -13.5), (-1, 4.9, -13.5), (1, 4.9, -13.5), (3.1, 4.9, -13.5)]); P.lathe([(.26, 0), (.36, .1), (.36, .22), (.26, .3)], (0, 3.55, 12.6), STEEL, 16); wheel(P, 0, 6.1, 3.0, L, -.3, .26)
        P.lathe([(0, 0), (1.9, .01)], (0, 3.18, 9.6), '#2f5f8a@paintedmetal', 30, caps=False) if False else None
    return P

VE = dict(ao=.7, ao_dist=.6, rays=20, ground=None)
put('boat.tinny', tinny, dict(ao=.6, ao_dist=.35, rays=16)); put('boat.speedboat', speedboat, dict(ao=.6, ao_dist=.45, rays=16)); put('boat.jetski', jetski, dict(ao=.5, ao_dist=.25, rays=16)); put('boat.cruiser', cruiser, dict(ao=.65, ao_dist=.7, rays=16)); put('boat.yacht', yacht, dict(ao=.7, ao_dist=1.6, rays=16))
pk.save()
