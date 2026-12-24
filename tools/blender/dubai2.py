"""Dubai at street level: podiums, mid-rise blocks, arcades, the old quarter, villas, metro, the big wheel, beach club and street things.
bash tools/blender/pack.sh dubai2   Front = +z, y 0 = ground."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

ONLY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
pk = Pack('_test' if ONLY else 'dubai2')
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
def put(mid, fn, ao=None, **k):
    if ONLY and not any(mid.startswith(o) for o in ONLY): return
    room_seed(sum(map(ord, mid))); add_model(pk, mid, lambda L: (room_seed(sum(map(ord, mid))), fn(L))[1], dict(ao=.65, ao_dist=1.6, rays=14, ground=0) if ao is None else ao, **k)
NO = {}
WHITE, WALL, STONE, GOLD, INK, STEEL, TEAK, SAND, MUD, GREY = '#f3efe6@render', 'wall@render', '#d9ccb4@concrete', '#d8a742@steel', '#17191b@paintedmetal', '#c3c9cc@steel', '#8a5a34@timber', '#e2cfa6@render', '#cfae7c@render', '#9a9c9d@concrete'
GL = '#3f6b85@glass'
SIDES = lambda w, d: ((at(0, 0, d / 2), w), (at(0, 0, -d / 2, '-z'), w), (at(w / 2, 0, 0, 'x'), d), (at(-w / 2, 0, 0, '-x'), d))
def hedge(P, x0, x1, z0, z1, y, h, L):
    """Clipped green on a roof edge."""
    P.box((x1 - x0, h, z1 - z0), ((x0 + x1) / 2, y + h / 2, (z0 + z1) / 2), '#5f8a43@foliage', BV(L, .12))

def podium(L):
    """40 x 40 x 9 m: shops all round, a portal on the front, a planted terrace on top."""
    P = Part(); b = lambda v: BV(L, v); bx(P, -19.4, 19.4, 0, 8.6, -19.4, 19.4, STONE); bx(P, -20.2, 20.2, 0, .16, -20.2, 20.2, '#8e8675@concrete')
    for M, w in SIDES(38.8, 38.8):
        n = 5 if L < 2 else 1
        for k in range(n):
            x0, x1 = lerp(-19.0, 19.0, k / n), lerp(-19.0, 19.0, (k + 1) / n); pane(P, x0 + .45, x1 - .45, .35, 4.2, .06, 'shop', .15, 2 if L < 2 else 6, M); pane(P, x0 + .45, x1 - .45, 5.7, 7.9, .06, 'office', 5.3, 3 if L < 2 else 8, M)
        if L < 2:
            for k in range(6): x = lerp(-19.0, 19.0, k / 5); P.box((.9, 8.6, .5), (x, 4.3, .2), WHITE, b(.05), m=M); P.box((1.05, .35, .66), (x, .18, .2), '#6d675c@concrete', b(.03), m=M)
            for k in range(5):
                x = lerp(-19, 19, (k + .5) / 5); bx(P, x - 3.2, x + 3.2, 4.25, 4.95, .10, .22, ('#1d2a33', '#5a1f2a', '#1f4a3d', '#2b2b30', '#7a5a22')[k] + '@paintedmetal', 0, m=M); P.prism([(.12, 5.1), (1.9, 4.75), (1.9, 4.68), (.12, 4.95)], x - 3.2, x + 3.2, ('#e2711d', '#f3efe6', '#1f6b4f', '#c8322a', '#d8a742')[k] + '@fabric', 'x', m=M)
                if L == 0: [bx(P, x + q - .02, x + q + .02, .35, 4.2, .06, .12, INK, m=M) for q in (-1.6, 0, 1.6)]; bx(P, x - 3.1, x + 3.1, 3.05, 3.10, .06, .12, INK, m=M)
        bx(P, -19.9, 19.9, 8.4, 9.3, -.35, .45, WHITE, b(.06), m=M); bx(P, -19.95, 19.95, 5.15, 5.35, -.1, .5, GOLD, b(.02), m=M)
        if L < 2: hedge(P, -18.6, 18.6, -1.9, -.5, 8.8, 1.1, L) if False else P.box((37, .95, 1.2), (0, 9.2, -1.2), '#5f8a43@foliage', b(.15), m=M)
    # portal: bronze frame, tall glass doors, canopy
    bx(P, -4.2, 4.2, 0, 7.4, 19.4, 20.7, WHITE, b(.08)); pane(P, -3.2, 3.2, .2, 6.0, 20.74, 'office', .1, 1); [bx(P, x - .06, x + .06, .16, 6.1, 20.7, 20.86, GOLD) for x in (-3.2, -1.07, 1.07, 3.2)]; bx(P, -3.3, 3.3, 6.0, 6.2, 20.7, 20.9, GOLD); bx(P, -5.2, 5.2, 6.5, 6.8, 19.4, 24.0, WHITE, b(.08)); bx(P, -5.25, 5.25, 6.42, 6.5, 23.8, 24.05, GOLD)
    for s in (-1, 1): P.cyl(.22, .22, 6.5, (s * 4.7, 0, 23.4), GOLD if L == 0 else '#d8a742@steel', S(L, 18, 10, 6)); (P.lathe([(.55, 0), (.7, .1), (.62, .75), (.7, .85), (0, .8)], (s * 5.6, .16, 22.2), WHITE, S(L, 18, 10, 6)), P.sphere(.8, (s * 5.6, 1.5, 22.2), '#4f7a3a@foliage', S(L, 14, 8, 5), S(L, 9, 6, 4))) if L < 2 else None
    return P
def midrise(L):
    """Residence, 28 x 16 x 28 m: shops below, six floors of flats with balconies front and back."""
    P = Part(); b = lambda v: BV(L, v); w, d = 28, 16; H = 5.0 + 6 * 3.5; bx(P, -w / 2, w / 2, 0, H, -d / 2, d / 2, WALL); bx(P, -w / 2 - .25, w / 2 + .25, H, H + 1.0, -d / 2 - .25, d / 2 + .25, WHITE, b(.05)); bx(P, -w / 2 + .3, w / 2 - .3, H + .3, H + 1.02, -d / 2 + .3, d / 2 - .3, GREY)
    for i, (M, ln) in enumerate(SIDES(w, d)):
        front = i < 2; n = (5 if front else 3) if L < 2 else 1
        for k in range(n): x0, x1 = lerp(-ln / 2 + .4, ln / 2 - .4, k / n), lerp(-ln / 2 + .4, ln / 2 - .4, (k + 1) / n); pane(P, x0 + .3, x1 - .3, .4, 3.7, .05, 'shop' if front else 'office', .15, 1 if L < 2 else 5, M)
        bx(P, -ln / 2 - .1, ln / 2 + .1, 4.1, 4.7, -.05, .35, GOLD if front else WHITE, b(.03), m=M)
        for f in range(6):
            y = 5.0 + f * 3.5
            for k in range(n):
                x0, x1 = lerp(-ln / 2 + .6, ln / 2 - .6, k / n), lerp(-ln / 2 + .6, ln / 2 - .6, (k + 1) / n); pane(P, x0 + .5, x1 - .5, y + .35, y + 2.75, .05, 'home', y, 1 if L < 2 else 5, M)
                if L == 0: bx(P, x0 + .42, x1 - .42, y + 2.75, y + 2.9, 0, .12, WHITE, m=M); bx(P, (x0 + x1) / 2 - .04, (x0 + x1) / 2 + .04, y + .35, y + 2.75, .05, .10, INK, m=M)
                if front and L < 2: P.box((x1 - x0 - .5, .16, 1.5), ((x0 + x1) / 2, y + .08, .75), WHITE, b(.03), m=M); bx(P, x0 + .3, x1 - .3, y + .2, y + 1.15, 1.42, 1.46, '#a9c4cc@glass', m=M); bar(P, (x0 + .25, y + 1.18, 1.44), (x1 - .25, y + 1.18, 1.44), .035, STEEL, 5, m=M)
            if L == 2 and front: bx(P, -ln / 2 + .3, ln / 2 - .3, y, y + .3, 0, 1.4, WHITE, m=M)
    if L < 2: P.box((4.5, 2.6, 4), (-6, H + 1.6, 0), WHITE, b(.05)); [P.box((1.5, 1.2, 1.5), (x, H + 1.0, 3), '#c9c5ba@paintedmetal', b(.05)) for x in (3, 5.4, 7.8)]; P.cyl(1.1, 1.1, 2.0, (9.5, H + .4, -3.5), '#dfe3e4@paintedmetal', S(L, 18, 10))
    return P
def office(L):
    """Glass block, 24 x 22 x 38 m, with deep white fins that turn the corner."""
    P = Part(); w, d, H = 24, 22, 38; bx(P, -w / 2 + .4, w / 2 - .4, 0, H, -d / 2 + .4, d / 2 - .4, '#2f4a5a@glass'); fl = 10
    for M, ln in SIDES(w - .8, d - .8):
        for f in range(fl): y = f * 3.8; pane(P, -ln / 2 + .1, ln / 2 - .1, y + .35, y + 3.5, .04, 'shop' if f == 0 else 'office', y, 5, M)
        n = (13, 7, 0)[L]; [bx(P, lerp(-ln / 2, ln / 2, k / (n - 1)) - .09, lerp(-ln / 2, ln / 2, k / (n - 1)) + .09, 4.2, H + .6, .05, .75, WHITE, m=M) for k in range(n)]
        [bx(P, -ln / 2 - .45, ln / 2 + .45, y - .22, y + .22, -.1, .5, WHITE, m=M) for y in ([f * 3.8 for f in range(1, fl + 1)] if L < 2 else [3.8, 15.2, 26.6, 38])]
    bx(P, -w / 2 - .4, w / 2 + .4, H + .3, H + 1.1, -d / 2 - .4, d / 2 + .4, WHITE, BV(L, .08)); bx(P, -5, 5, H + 1, H + 4, -4, 4, '#8e9498@paintedmetal', BV(L, .1)); bx(P, -4, 4, 3.6, 3.95, d / 2, d / 2 + 3.6, GOLD, BV(L, .05)); [P.cyl(.14, .14, 3.6, (s * 3.6, 0, d / 2 + 3.2), GOLD, S(L, 12, 8, 5)) for s in (-1, 1)]; return P
def arch(P, x, w, h, z, slot, seg, m=None, t=.18):
    """Pointed arch frame standing on y 0, opening w wide."""
    pts = [(-w / 2, 0)] + [(-w / 2 * math.cos(a) ** .9 if a < 1.55 else 0, h * .62 + h * .38 * math.sin(a)) for a in [k / seg * math.pi / 2 for k in range(seg + 1)]]; pts += [(-a, b) for a, b in reversed(pts[:-1])]; P.tube([(x + a, b, z) for a, b in pts], t, slot, 6, m=m)
def arcade(L):
    """Two storeys of shops behind pointed arches, 36 x 14 x 10.5 m."""
    P = Part(); b = lambda v: BV(L, v); bx(P, -18, 18, 0, 10, -7, 4, WALL); bx(P, -18, 18, 4.9, 5.3, 4, 7, WHITE, b(.04)); bx(P, -18.2, 18.2, 9.8, 10.7, -7.2, 7.2, WHITE, b(.06)); bx(P, -18, 18, 0, .15, 4, 7.4, STONE)
    n = 9 if L < 2 else 3
    for k in range(n): x0, x1 = lerp(-18, 18, k / n), lerp(-18, 18, (k + 1) / n); pane(P, x0 + .4, x1 - .4, .3, 4.0, 4.05, 'shop', .15, 1 if L < 2 else 3); pane(P, x0 + .6, x1 - .6, 5.9, 8.9, 4.05, 'office', 5.4, 1 if L < 2 else 3)
    if L < 2:
        for k in range(10): x = lerp(-17.8, 17.8, k / 9); P.cyl(.24, .24, 3.2, (x, .15, 6.7), WHITE, S(L, 14, 8)); P.cyl(.24, .24, 3.0, (x, 5.3, 6.7), WHITE, S(L, 14, 8)); P.box((.7, .2, .7), (x, 3.4, 6.7), WHITE, b(.03)); P.box((.7, .2, .7), (x, 8.3, 6.7), WHITE, b(.03))
        for k in range(9):
            x = lerp(-17.8, 17.8, (k + .5) / 9)
            for y, h in ((3.3, 1.7), (8.2, 1.7)): q = Part(); arch(q, 0, 3.6, 1.55, 0, WHITE, 8 if L == 0 else 4, t=.14); P.merge(q, move(x, y, 6.7))
            bx(P, x - 1.9, x + 1.9, 5.3, 6.2, 6.9, 6.96, '#b98a4a@timber') if L == 0 else None
        for M, ln in SIDES(36, 14)[2:]: [pane(P, x - 1.3, x + 1.3, y + .5, y + 3, .05, 'office', y, 1, M) for x in (-3.5, 0) for y in (.6, 5.6)]
    return P
def windhouse(L):
    """Old quarter house with a wind tower, 11 x 9 m: coral walls, timber poles, carved door."""
    P = Part(); b = lambda v: BV(L, v); bx(P, -5.5, 5.5, 0, 6.2, -4.5, 4.5, MUD, b(.10)); [bx(P, -5.6, 5.6, 6.2, 6.9, z, z + .35, MUD, b(.06)) for z in (-4.6, 4.25)]; [bx(P, x, x + .35, 6.2, 6.9, -4.6, 4.6, MUD, b(.06)) for x in (-5.6, 5.25)]
    bx(P, 1.2, 4.6, 6.2, 12.4, -3.6, -.2, MUD, b(.08)); bx(P, 1.0, 4.8, 12.4, 12.9, -3.8, 0, SAND, b(.05))
    for M, ln in ((at(2.9, 0, -.2), 3.4), (at(2.9, 0, -3.6, '-z'), 3.4), (at(4.6, 0, -1.9, 'x'), 3.4), (at(1.2, 0, -1.9, '-x'), 3.4)):
        for x in (-.95, .0, .95): bx(P, x - .34, x + .34, 8.3, 11.8, -.02, .03, '#2a211a@plain', m=M)
        if L < 2: [bar(P, (x, y, -.2), (x, y, .75), .06, TEAK, 5, m=M) for x in (-1.2, 0, 1.2) for y in (7.6, 10.2)]
    bx(P, -1.0, 1.0, 0, 2.7, 4.5, 4.62, TEAK, b(.03)); bx(P, -1.25, 1.25, 0, 3.0, 4.46, 4.55, SAND, b(.03))
    if L < 2:
        for k in range(4): bx(P, -.92 + k * .48, -.52 + k * .48, .15, 2.5, 4.62, 4.68, '#6f4526@timber', b(.02))
        for M, ln in SIDES(11, 9):
            for x in (-3.4, 3.2): pane(P, x - .55, x + .55, 3.6, 5.2, .04, 'home', 3.1, 1, M); [bx(P, x - .55, x + .55, y - .03, y + .03, .05, .10, TEAK, m=M) for y in (3.9, 4.25, 4.6, 4.95)]; bx(P, x - .68, x + .68, 5.2, 5.36, 0, .14, SAND, m=M)
            [bar(P, (x, 5.75, -.1), (x, 5.75, .55), .07, TEAK, 6, m=M) for x in [lerp(-ln / 2 + .7, ln / 2 - .7, k / 6) for k in range(7)]]
        for x in (-1.7, 1.7): P.box((.2, .42, .2), (x, 2.4, 4.75), '#ffd9a1@glass', b(.02)); P.box((.26, .06, .26), (x, 2.64, 4.75), INK)
    return P
def stall(L, k=0):
    """Market stall with a striped awning: spices, lamps or carpets."""
    P = Part(); b = lambda v: BV(L, v); [bar(P, (x, 0, z), (x, 2.6 if z < 0 else 2.2, z), .04, TEAK, S(L, 8, 5, 4)) for x in (-1.6, 1.6) for z in (-.9, 1.0)]; n = 8
    for i in range(n): x0, x1 = lerp(-1.9, 1.9, i / n), lerp(-1.9, 1.9, (i + 1) / n); c = (('#c8322a', '#1f6b8a', '#d8a742')[k] if i % 2 else '#f6f1e6') + '@fabric'; P.add([(x0, 2.68, -1.05), (x1, 2.68, -1.05), (x1, 2.2, 1.35), (x0, 2.2, 1.35)], [(3, 2, 1, 0), (0, 1, 2, 3)], c, False); P.add([(x0, 2.2, 1.35), (x1, 2.2, 1.35), (x1, 1.95, 1.37), (x0, 1.95, 1.37)], [(3, 2, 1, 0), (0, 1, 2, 3)], c, False)
    P.box((3.2, .08, 1.3), (0, .86, .1), TEAK, b(.02)); P.box((3.1, .8, .06), (0, .43, .72), ('#7a2a3a', '#1f4a5a', '#5a3a22')[k] + '@fabric', b(.01)); [P.box((.08, .84, .08), (x, .42, -.5), TEAK) for x in (-1.5, 1.5)]
    if k == 0:
        for i in range(6):
            for j in range(2): x, z = -1.3 + i * .52, -.22 + j * .55; P.lathe([(.17, 0), (.22, .14), (.20, .15)], (x, .90, z), '#b98a4a@timber', S(L, 14, 7, 5), caps=False); P.lathe([(.19, 0), (0, .20)], (x, 1.03, z), ('#c8451f', '#e2a81f', '#7a3a1a', '#8a9a3a', '#b8322a', '#d8c08a')[(i + j * 2) % 6] + '@soil', S(L, 14, 7, 5))
    elif k == 1:
        for i in range(7): x = -1.45 + i * .48; y = 2.0 - (i % 3) * .16; bar(P, (x, 2.4, .3), (x, y, .3), .008, INK, 4); P.lathe([(0, -.26), (.07, -.22), (.13, -.08), (.09, .02), (.03, .08), (0, .09)], (x, y - .06, .3), ('#e2711d', '#1f8a9a', '#c8322a', '#d8a742')[i % 4] + '@glass', S(L, 12, 7, 5))
        [P.lathe([(.10, 0), (.12, .05), (.05, .14), (.06, .20), (.02, .32), (0, .33)], (-1.3 + i * .43, .90, .1 + .2 * (i % 2)), GOLD, S(L, 12, 7, 5)) for i in range(7)]
    else:
        for i in range(6): c = ('#8a2a2a', '#1f3f5a', '#c89a3a', '#5a2a4a', '#2a5a3a', '#a8502a')[i] + '@fabric'; P.cyl(.13, .13, 1.5, (-1.35 + i * .54, .9 if i % 2 else 0, -.35 if i % 2 else 1.05), c, S(L, 12, 7, 5))
        P.box((1.6, .02, 1.0), (0, .92, .2), '#8a2a2a@fabric'); P.box((1.4, .022, .8), (0, .922, .2), '#d8c08a@fabric'); P.box((1.1, .024, .5), (0, .924, .2), '#1f3f5a@fabric')
    return P
def villa(L):
    """Modern villa, 16 x 11 m, two white boxes and a terrace; the garden wall and pool are separate."""
    P = Part(); b = lambda v: BV(L, v); bx(P, -8, 8, 0, 3.6, -5.5, 4.5, WHITE, b(.04)); bx(P, -8.4, 3.5, 3.6, 7.2, -5.5, 5.6, WALL, b(.04)); bx(P, -8.8, 8.6, 3.45, 3.75, -5.8, 6.2, WHITE, b(.04)); bx(P, -8.6, 3.8, 7.1, 7.5, -5.7, 5.9, WHITE, b(.04)); bx(P, 3.5, 8.3, 4.6, 4.66, -5.4, 4.3, STEEL); [bx(P, x, x + .05, 3.7, 4.66, 4.2, 4.25, STEEL) for x in (3.6, 5.2, 6.8, 8.2)] if L < 2 else None
    for M, x0, x1, y0, y1, fl in ((at(0, 0, 4.5), -7.2, -1.2, .3, 3.1, .1), (at(0, 0, 4.5), 3.2, 7.4, .3, 3.1, .1), (at(0, 0, 5.6), -7.6, -3.0, 4.2, 6.8, 3.9), (at(0, 0, 5.6), -1.8, 2.8, 4.2, 6.8, 3.9), (at(0, 0, -5.5, '-z'), -7, 7, .6, 2.9, .1), (at(8, 0, 0, 'x'), -3.5, 4, .6, 2.9, .1), (at(-8.4, 0, 0, '-x'), -4, 4, 4.4, 6.6, 3.9)): pane(P, x0, x1, y0, y1, .04, 'home', fl, 2, M); [bx(P, q - .05, q + .05, y0, y1, .04, .10, INK, m=M) for q in [lerp(x0, x1, k / 4) for k in range(5)]] if L == 0 else None
    bx(P, .2, 2.2, 0, 3.0, 4.5, 4.62, TEAK, b(.02)); [P.cyl(.12, .12, 3.5, (x, 0, 5.8), WHITE, S(L, 12, 7, 5)) for x in (-8.2, 8.2)]; return P
def pool(L):
    """Garden plot 22 x 11: wall, paving, pool with loungers' deck."""
    P = Part(); b = lambda v: BV(L, v); bx(P, -11, 11, 0, .10, -5.5, 5.5, STONE); bx(P, -6, 3, .06, .16, -2.6, 2.4, WHITE, b(.03)); bx(P, -5.6, 2.6, .10, .175, -2.2, 2.0, '#38b4c8@glass'); [bx(P, x0, x1, 0, 1.7, z0, z1, WHITE, b(.04)) for x0, x1, z0, z1 in ((-11, 11, 5.3, 5.55), (-11.05, -10.8, -5.5, 5.5), (10.8, 11.05, -5.5, 5.5))]; hedge(P, -10.6, 10.6, 4.6, 5.2, .1, 1.3, L); return P
def deck(L):
    """20 m of metro viaduct along x, rail head at y 9."""
    P = Part(); b = lambda v: BV(L, v); P.prism([(-3.0, 8.6), (-1.2, 7.4), (1.2, 7.4), (3.0, 8.6), (3.0, 9.0), (-3.0, 9.0)], -10, 10, '#c9c5b8@concrete', 'x'); [bx(P, -10, 10, 9.0, 9.9, z - .10, z + .10, '#e6e2d6@concrete', b(.03)) for z in (-2.95, 2.95)]; [bx(P, -10, 10, 9.0, 9.12, z - .05, z + .05, '#6f757a@steel') for z in (-2.1, -.75, .75, 2.1)]; return P
def pillar(L): P = Part(); P.lathe([(1.5, 0), (1.5, .4), (.95, .6), (.85, 5.6), (1.3, 6.9), (2.2, 7.45)], (0, 0, 0), '#c9c5b8@concrete', S(L, 24, 12, 7)); return P
def station(L):
    """Golden shell over the track, 44 m long, with stairs' towers at the ends of the platform."""
    P = Part(); b = lambda v: BV(L, v); n = S(L, 20, 12, 7); m = S(L, 16, 9, 5); f = lambda x: math.sqrt(max(.04, 1 - (x / 23.5) ** 2))
    bx(P, -20, 20, 8.7, 9.9, -6.2, -3.1, '#d8d2c4@concrete', b(.04)); bx(P, -20, 20, 8.7, 9.9, 3.1, 6.2, '#d8d2c4@concrete', b(.04))
    R = [[(lerp(-22, 22, i / m), 9.4 + math.sin(t) * 6.4 * f(lerp(-22, 22, i / m)), -math.cos(t) * 7.6 * f(lerp(-22, 22, i / m))) for i in range(m + 1)] for t in [math.pi * k / n for k in range(n + 1)]]; P.grid(R, lambda j, i: '#3f6b85@glass' if j in (1, 2, n - 3, n - 2) and 0 < i < m - 1 else '#d8a742@steel', True); P.grid([[tuple(Vector(q) * 1.0 - Vector((0, .25, 0))) for q in r] for r in R], '#efe8d8@render', True, True)
    for s in (-1, 1): bx(P, s * 16 - 2.4, s * 16 + 2.4, 0, 9.4, 6.2, 10.4, WHITE, b(.08)); pane(P, s * 16 - 1.9, s * 16 + 1.9, .2, 8.6, 10.45, 'office', .1, 1); bx(P, s * 16 - 3, s * 16 + 3, 9.2, 9.7, 5.8, 11.6, GOLD, b(.05))
    [P.cyl(.55, .7, 8.7, (x, 0, z), '#c9c5b8@concrete', S(L, 16, 9, 6)) for x in (-14, 0, 14) for z in (-4.8, 4.8)]; return P
def metro(L):
    """One driverless car, 17 m, origin on the rail."""
    P = Part(); b = lambda v: BV(L, v); P.prism([(-1.32, .45), (1.32, .45), (1.38, 1.4), (1.30, 2.9), (.95, 3.45), (-.95, 3.45), (-1.30, 2.9), (-1.38, 1.4)], -8.4, 8.4, '#eef0ef@carpaint', 'x', b(.05)); [bx(P, -8.2, 8.2, 1.45, 2.6, s * 1.325 - .03, s * 1.325 + .03, '#26343d@glass') for s in (-1, 1)]; [bx(P, -8.35, 8.35, .95, 1.15, s * 1.36 - .03, s * 1.36 + .03, '#1f7a9a@paintedmetal') for s in (-1, 1)]; [bx(P, s * 8.38 - .04, s * 8.38 + .04, 1.3, 2.9, -1.0, 1.0, '#1d2a33@glass') for s in (-1, 1)]; [bx(P, s * 8.42 - .03, s * 8.42 + .03, .75, .95, z - .25, z + .25, '#fff1cf@plain') for s in (-1, 1) for z in (-.8, .8)]
    if L < 2: [bx(P, x - .7, x + .7, .7, 2.8, s * 1.37 - .02, s * 1.37 + .02, '#cfd4d4@carpaint') for x in (-4.2, 0, 4.2) for s in (-1, 1)]; [bx(P, x - .6, x + .6, 1.4, 2.6, s * 1.39 - .015, s * 1.39 + .015, '#26343d@glass') for x in (-4.2, 0, 4.2) for s in (-1, 1)]; [bx(P, x - 1.1, x + 1.1, .05, .45, -1.1, 1.1, '#2b2d30@paintedmetal') for x in (-5.6, 5.6)]
    return P
WR = 62.0
def wheel_legs(L):
    """The Eye: legs, hub height 70, wheel radius 62."""
    P = Part(); [P.tube([(sx * 34, 0, sz * 11), (sx * 1.5, 70, sz * 4.2)], [1.9, 1.2], WHITE, S(L, 14, 8, 5)) for sx in (-1, 1) for sz in (-1, 1)]; P.cyl(2.6, 2.6, 11, (0, 70, -5.5), '#d7dde0@steel', S(L, 28, 14, 8), 'z'); P.cyl(1.0, 1.0, 13, (0, 70, -6.5), GOLD, S(L, 18, 10, 6), 'z'); bx(P, -16, 16, 0, 3.2, -14, 14, STONE, BV(L, .15)); bx(P, -11, 11, 3.2, 3.5, -4.5, 4.5, TEAK); [pane(P, -13, 13, .5, 2.8, .05, 'shop', .1, 6, at(0, 0, z, f)) for z, f in ((14, 'z'), (-14, '-z'))]
    for s in (-1, 1): bx(P, s * 13.5 - 2.4, s * 13.5 + 2.4, 0, .3, 14, 17, STONE); [bx(P, s * 13.5 - 1.6, s * 13.5 + 1.6, 0, .32 * (k + 1), 14 + (9 - k) * .42, 14.42 + (9 - k) * .42, STONE) for k in range(10)]
    return P
def wheel_rim(L):
    """Rim and spokes about the origin, axle along z."""
    P = Part(); n = S(L, 72, 36, 20)
    for r, z in ((WR, -1.6), (WR, 1.6), (WR - 3.2, 0)): P.tube([(math.cos(a) * r, math.sin(a) * r, z) for a in [2 * math.pi * k / n for k in range(n)]], .42 if r == WR else .34, WHITE, S(L, 8, 5, 4), closed=True)
    m = (72, 36, 0)[L]
    for k in range(m): a, c = 2 * math.pi * k / m, 2 * math.pi * (k + .5) / m; [P.tube([(math.cos(a) * WR, math.sin(a) * WR, s * 1.6), (math.cos(c) * (WR - 3.2), math.sin(c) * (WR - 3.2), 0)], .10, STEEL, 4) for s in (-1, 1)]
    for k in range((36, 24, 12)[L]): a = 2 * math.pi * k / (36, 24, 12)[L]; [P.tube([(math.cos(a) * 2.4, math.sin(a) * 2.4, s * 3.4), (math.cos(a) * (WR - 3.2), math.sin(a) * (WR - 3.2), s * .2)], .07 if L < 2 else .12, STEEL, 4) for s in (-1, 1)]
    return P
def wheel_lights(L):
    """LED tubes on the rim, every spoke pair and a ring of lamps; white here, the game turns the colour through the evening."""
    P = Part(); n = S(L, 72, 48, 30); m = (36, 24, 18)[L]
    for r, z, w in ((WR + .5, -1.6, .36), (WR + .5, 1.6, .36), (WR - 3.7, 0, .30)): P.tube([(math.cos(a) * r, math.sin(a) * r, z) for a in [2 * math.pi * k / n for k in range(n)]], w, '#ffffff', S(L, 6, 5, 4), closed=True)
    for k in range(m): a = 2 * math.pi * k / m; s = 1 if k % 2 else -1; bar(P, (math.cos(a) * 3, math.sin(a) * 3, s * 1.2), (math.cos(a) * (WR - 3.8), math.sin(a) * (WR - 3.8), s * .5), (.07, .10, .16)[L], '#cfd6e6', (5, 4, 3)[L])
    [P.sphere((.55, .6, .75)[L], (math.cos(a) * (WR + .5), math.sin(a) * (WR + .5), 0), '#ffffff', 7, 5) for a in [2 * math.pi * (k + .5) / m for k in range(m)]]; return P
def capsule(L):
    """Glass cabin, hangs from its top: floor at y -3.9, 6 m long along x."""
    P = Part(); n = S(L, 22, 12, 7); m = S(L, 10, 8, 8); R = lambda u: 1.55 * math.sqrt(max(0, 1 - abs(u) ** 3.2)); rows = [[(lerp(-3.1, 3.1, i / m), -2.4 + math.sin(t) * R(lerp(-1, 1, i / m)), math.cos(t) * R(lerp(-1, 1, i / m))) for i in range(m + 1)] for t in [2 * math.pi * k / n for k in range(n + 1)]]; low = lambda j: math.sin(2 * math.pi * (j + .5) / n) < -.45
    P.grid(rows, lambda j, i: '#e9ecec@carpaint' if low(j) or i in (0, m - 1) else None, True, True); bx(P, -2.5, 2.5, -3.75, -3.65, -1.05, 1.05, '#8a5a34@timber'); P.box((3.0, .42, .7), (0, -3.42, 0), '#f3efe6@fabric', BV(L, .08)); [P.tube([(x, -2.4 + math.sin(t) * R(x / 3.1) * 1.01, math.cos(t) * R(x / 3.1) * 1.01) for t in [2 * math.pi * k / n for k in range(n)]], .05, WHITE, 5, closed=True) for x in (-2.2, 0, 2.2)]; bar(P, (0, -.9, 0), (0, .1, 0), .16, STEEL, 8); return P
def capsule_glass(L):
    P = Part(); n = S(L, 22, 12, 7); m = S(L, 10, 8, 8); R = lambda u: 1.55 * math.sqrt(max(0, 1 - abs(u) ** 3.2)); rows = [[(lerp(-3.1, 3.1, i / m), -2.4 + math.sin(t) * R(lerp(-1, 1, i / m)), math.cos(t) * R(lerp(-1, 1, i / m))) for i in range(m + 1)] for t in [2 * math.pi * k / n for k in range(n + 1)]]; low = lambda j: math.sin(2 * math.pi * (j + .5) / n) < -.45; P.grid(rows, lambda j, i: None if low(j) or i in (0, m - 1) else '#a9d4e0@glass', True, True); return P
def club(L):
    """Beach club: white pavilion with a long bar, 24 x 11 m, sofas in front."""
    P = Part(); b = lambda v: BV(L, v); bx(P, -13, 13, 0, .22, -6, 9, '#a8743f@timber'); bx(P, -12, 12, .2, 3.9, -5.5, -1, WHITE, b(.05)); bx(P, -13, 13, 3.9, 4.25, -6, 4.6, WHITE, b(.06)); [P.cyl(.13, .13, 3.7, (x, .2, 4.2), TEAK, S(L, 12, 7, 5)) for x in (-12.4, -6.2, 0, 6.2, 12.4)]; pane(P, -11, -5, .6, 3.4, -.95, 'shop', .2, 2); pane(P, 5, 11, .6, 3.4, -.95, 'shop', .2, 2); bx(P, -4.2, 4.2, .2, 1.3, .2, .9, TEAK, b(.03)); bx(P, -4.4, 4.4, 1.3, 1.38, .05, 1.0, '#f7f4ec@carpaint', b(.02)); [P.box((3.8, .1, .3), (0, y, -1.0), TEAK) for y in (1.8, 2.4, 3.0)]
    if L < 2:
        [P.lathe([(.05, 0), (.05, .18), (.02, .24), (.02, .32), (0, .32)], (-1.7 + k * .28, y + .05, -.95), ('#2f7a4a', '#8a4a1a', '#d8a742', '#1f4a7a', '#c8322a')[(k + int(y * 5)) % 5] + '@glass', S(L, 10, 6)) for y in (1.8, 2.4, 3.0) for k in range(13)]
        [(P.cyl(.2, .2, .04, (x, .95, 1.6), '#1f5a53@fabric', S(L, 16, 9)), bar(P, (x, .2, 1.6), (x, .95, 1.6), .03, GOLD, 7)) for x in (-3.4, -2.1, -.8, .8, 2.1, 3.4)]
        for x in (-9, 0, 9): P.box((3.6, .42, 1.0), (x, .43, 6.8), '#f6f1e6@fabric', b(.09), 2 if L == 0 else 1); P.box((3.6, .55, .3), (x, .75, 7.3), '#f6f1e6@fabric', b(.08)); P.box((1.4, .36, .8), (x, .40, 5.3), TEAK, b(.03)); [P.box((.5, .45, .16), (x + q, .85, 7.05), c + '@fabric', b(.05)) for q, c in ((-1.2, '#e2711d'), (1.2, '#1f8a9a'))]
    T, F = letters('MIRAGE BEACH CLUB', .8); P.add([(x, y + 4.4, 4.5) for x, y in T], F, '#d8a742@steel', False) if L < 2 else None; return P
def bench(L): P = Part(); b = lambda v: BV(L, v); [P.box((.12, .42, .5), (x, .21, 0), WHITE, b(.02)) for x in (-.8, .8)]; [P.box((2.0, .05, .10), (0, .45, -.20 + k * .13), TEAK, b(.01)) for k in range(4)]; [P.box((2.0, .10, .05), (0, .62 + k * .15, -.28 - k * .04), TEAK, b(.01)) for k in range(3)]; [bar(P, (x, .42, -.24), (x, 1.0, -.38), .02, GOLD, 5) for x in (-.8, .8)]; return P
def kiosk(L):
    """Ice cream and juice, 3 m round."""
    P = Part(); n = S(L, 26, 14, 8); P.cyl(1.5, 1.5, 1.1, (0, 0, 0), WHITE, n); P.cyl(1.62, 1.62, .08, (0, 1.1, 0), TEAK, n); [bar(P, (math.sin(a) * 1.4, 1.1, math.cos(a) * 1.4), (math.sin(a) * 1.4, 2.5, math.cos(a) * 1.4), .04, GOLD, 6) for a in [2 * math.pi * k / 8 for k in range(8)]]; k = 16
    for i in range(k): a, c = 2 * math.pi * i / k, 2 * math.pi * (i + 1) / k; s = ('#e2711d' if i % 2 else '#f6f1e6') + '@fabric'; A, B = (math.sin(a) * 2.1, 2.45, math.cos(a) * 2.1), (math.sin(c) * 2.1, 2.45, math.cos(c) * 2.1); P.add([(0, 3.5, 0), A, B], [(0, 1, 2), (2, 1, 0)], s, False); P.add([A, B, (B[0], 2.2, B[2]), (A[0], 2.2, A[2])], [(3, 2, 1, 0), (0, 1, 2, 3)], s, False)
    P.sphere(.16, (0, 3.6, 0), GOLD, 12, 8); [P.lathe([(.03, 0), (.10, .22), (0, .24)], (math.sin(a) * 1.35, 1.18, math.cos(a) * 1.35), '#c98a4a@timber', 8) or P.sphere(.11, (math.sin(a) * 1.35, 1.50, math.cos(a) * 1.35), c + '@fabric', 10, 7) for a, c in ((-.5, '#f6d8e0'), (-.2, '#f6f1e6'), (.1, '#8a5a34'), (.4, '#b8e0c0'))] if L == 0 else None; return P
def valet(L): P = Part(); b = lambda v: BV(L, v); P.box((.9, 1.12, .55), (0, .56, 0), '#1d2a33@carpaint', b(.03)); P.box((1.0, .06, .65), (0, 1.15, 0), GOLD, b(.02)); T, F = letters('VALET', .24); P.add([(x, y + .62, .285) for x, y in T], F, '#d8a742@steel', False); bar(P, (.0, 1.2, -.2), (0, 2.5, -.2), .035, GOLD, S(L, 9, 6, 4)); P.lathe([(1.25, 2.2), (.7, 2.62), (0, 2.75)], (0, 0, -.2), '#1f5a53@fabric', S(L, 16, 10, 6), caps=False); P.lathe([(0, 2.72), (.7, 2.59), (1.25, 2.17)][::-1], (0, 0, -.2), '#1f5a53@fabric', S(L, 16, 10, 6), caps=False) if False else None; return P
def pylon(L): P = Part(); P.box((.5, 4.2, .18), (0, 2.1, 0), '#1d2a33@carpaint', BV(L, .04)); P.box((.56, .1, .24), (0, 4.2, 0), GOLD, BV(L, .02)); [P.box((.36, .3, .02), (0, y, s * .1), c + '@plain') for y, c in ((3.6, '#ffd9a1'), (3.1, '#9adfff'), (2.6, '#ffd9a1')) for s in (-1, 1)]; return P

put('dxb.podium', podium); put('dxb.midrise', midrise); put('dxb.office', office); put('dxb.arcade', arcade); put('dxb.windhouse', windhouse)
for k in range(3): put(f'dxb.stall{k}', lambda L, k=k: stall(L, k), dict(ao=.7, ao_dist=.4, rays=14, ground=0))
def palm_lights(L):
    """Strings of little lamps wound round a palm trunk (the trunk of tree.palm in plants.py, scale 1)."""
    P = Part(); c = lambda t: Vector((1.0 * t ** 2.1, 6.6 * t, .15 * math.sin(t * 2.6))); n = (84, 34, 13)[L]; r = (.042, .058, .09)[L]
    for i in range(n):
        t = lerp(.04, .80, i / (n - 1)); a = t * 62; q = c(t) + Vector((math.cos(a), 0, math.sin(a))) * (lerp(.185, .15, t) + .02); P.sphere(r, tuple(q), '#ffdc9c', (6, 4, 4)[L], (4, 3, 2)[L])
    return P
def garland(L):
    """Bulbs on a sagging cable across a lane, 9 m along z, hung at 4.7 m."""
    P = Part(); n = (13, 9, 6)[L]; [P.sphere((.075, .085, .10)[L], (0, 4.55 - .55 * math.sin(math.pi * (i + .5) / n), lerp(-4.5, 4.5, (i + .5) / n)), '#ffe2ac', (9, 6, 4)[L], (6, 4, 3)[L]) for i in range(n)]; return P
def garland_wire(L):
    P = Part(); n = (13, 8, 4)[L]; P.tube([(0, 4.68 - .55 * math.sin(math.pi * i / n), lerp(-4.5, 4.5, i / n)) for i in range(n + 1)], .014, INK, 4); [bar(P, (0, 0, z), (0, 4.75, z), .035, INK, S(L, 8, 5, 4)) for z in (-4.5, 4.5)]; return P
put('dxb.palmlights', palm_lights, NO); put('dxb.garland', garland, NO); put('dxb.garland.wire', garland_wire, NO)
put('dxb.villa', villa); put('dxb.pool', pool); put('dxb.deck', deck); put('dxb.pillar', pillar); put('dxb.station', station, angle=40); put('dxb.metro', metro); put('dxb.eye.legs', wheel_legs, NO, angle=40); put('dxb.eye.rim', wheel_rim, NO, angle=50); put('dxb.eye.lights', wheel_lights, NO); put('dxb.eye.cabin', capsule, dict(ao=.6, ao_dist=.5, rays=12, ground=None), angle=45); put('dxb.eye.cabin.glass', capsule_glass, NO, angle=45); put('dxb.club', club); put('dxb.bench', bench, dict(ao=.7, ao_dist=.3, rays=14, ground=0)); put('dxb.kiosk', kiosk, angle=40); put('dxb.valet', valet); put('dxb.pylon', pylon)
pk.save()
