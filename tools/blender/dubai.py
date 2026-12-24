"""Dubai, small and expensive: towers, hotel, mall, private jet with its cabin, supercars, marina and beach things.
bash tools/blender/pack.sh dubai   Front = +z, y 0 = ground."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

ONLY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
pk = Pack('_test' if ONLY else 'dubai')
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
def put(mid, fn, ao=None, **k):
    if ONLY and not any(mid == o or mid.startswith(o) for o in ONLY): return
    add_model(pk, mid, fn, dict(ao=.7, ao_dist=.5, rays=16, ground=0) if ao is None else ao, **k)
NO = {}
GL, GL2, GL3, FIN, WHITE, GOLD, INK, SAND, STONE, TEAK, STEEL, WATER = '#5f8fa8@glass', '#3f6b85@glass', '#8fb4bd@glass', '#d7dde0@steel', '#f3efe6@render', '#d8a742@steel', '#17191b@paintedmetal', '#e2cfa6@render', '#d9ccb4@concrete', '#a8743f@timber', '#c3c9cc@steel', '#3fb6c4@glass'
def ring(fn, y, n): return [(*(lambda p: (p[0], y, p[1]))(fn(2 * math.pi * k / n)),) for k in range(n + 1)]
def tower(P, L, levels, n, fn, floor=3.8, glass=GL, band=FIN, every=1, cap=True):
    """Curtain wall: fn(y) -> outline fn(angle); a thin steel band at every floor (or several floors, further away)."""
    H = levels; step = floor * every * (1, 3, 9)[L]; k = max(2, round(H / step)); rows, slots = [], []
    for i in range(k):
        y0, y1 = H * i / k, H * (i + 1) / k; h = (y1 - y0) * (.20 if L == 0 else .12); rows += [ring(fn(y0), y0, n), ring(fn(y0 + h), y0 + h, n)]; slots += [band, glass]
    rows.append(ring(fn(H), H, n)); P.grid(rows, lambda j, i: slots[j], False, False)
    windows(P, L, H, n, fn, floor)
    if cap: P.add(rows[-1][:-1], [tuple(range(n))], '#8d9094@concrete', False)
# Lit windows and edge lights go into <name>.night, which the game only shows after dark.
LIT = ('#ffd9a1@plain', '#fff1cf@plain', '#ffb867@plain', '#cfe6ff@plain'); EDGE = '#ffc46b@plain'; _q = random.Random(99)
def windows(P, L, H, n, fn, floor=3.8, share=.20):
    m = (1, 2, 5)[L]; k = max(1, int(H / (floor * m)))
    for i in range(k):
        y0, y1 = (i + .28) * H / k, (i + .92) * H / k; a, b = ring(fn(y0), y0, n), ring(fn(y1), y1, n); run = 0
        for j in range(n):
            if run <= 0: run = _q.randint(1, 3); on = _q.random() < share * (1.0 if L < 2 else .8); c = _q.choice(LIT[:3] + LIT[:2] + LIT[3:])
            run -= 1
            if not on: continue
            q = [Vector(p) for p in (a[j], a[j + 1], b[j + 1], b[j])]; nr = (q[1] - q[0]).cross(q[3] - q[0]); nr = nr.normalized() * .12 if nr.length > 1e-6 else Vector((0, 0, 0)); e = (q[1] - q[0]) * .06; P.add([q[0] + e + nr, q[1] - e + nr, q[2] - e + nr, q[3] + e + nr], [(0, 1, 2, 3)], c, False)
sup = lambda a, b, e: (lambda t: (a * abs(math.sin(t)) ** e * (1 if math.sin(t) >= 0 else -1), b * abs(math.cos(t)) ** e * (1 if math.cos(t) >= 0 else -1)))
def rot2(f, a): return lambda t: (lambda p: (p[0] * math.cos(a) + p[1] * math.sin(a), -p[0] * math.sin(a) + p[1] * math.cos(a)))(f(t))

def needle(L):
    """The Needle, 392 m: three wings that step back in turn as they climb, a steel spire on top."""
    P = Part(); n = S(L, 48, 24, 12); tiers = 13
    for w in range(3):
        a = w * 2 * math.pi / 3; y = 0
        for k in range(tiers):
            top = 24 + (k * 3 + w) * 7.7; ln = 34 * (1 - k / tiers) ** .82 + 5; wd = 8.6 * (1 - k / tiers) ** .5 + 2.2
            if L == 2 and k % 3: y = y; continue
            if L == 2: top = 24 + (min(k + 2, tiers - 1) * 3 + w) * 7.7
            f = lambda yy, ln=ln, wd=wd: rot2(lambda t: (math.sin(t) * wd, max(-4, (ln if math.cos(t) > 0 else 4) * abs(math.cos(t)) ** .55 * (1 if math.cos(t) >= 0 else -1))), a); Q = Part(); tower(Q, L, top - y, S(L, 18, 12, 8), f, 3.8, GL3 if k % 2 else GL, FIN); P.merge(Q, move(0, y, 0)); y = top
    core = Part(); tower(core, L, 318, S(L, 24, 14, 8), lambda y: sup(9.5 - y * .012, 9.5 - y * .012, 1), 3.8, GL2); P.merge(core)
    P.lathe([(5.6, 316), (4.6, 330), (3.0, 334), (2.6, 356), (1.4, 358), (.9, 384), (.15, 392), (0, 392)], slot=STEEL, seg=S(L, 20, 12, 7))
    P.lathe([(54, 0), (54, 1.1), (50, 1.1), (49, 7.6), (0, 7.6)], slot=[STONE, STONE, GL2, STONE], seg=S(L, 60, 30, 14)); P.lathe([(20, 296), (22, 298.5), (22, 299), (9, 299)], slot=[FIN, FIN, '#b9b3a6@concrete'], seg=S(L, 40, 20, 10), caps=False)  # deck at 299
    for w in range(3): a = w * 2 * math.pi / 3; [P.tube([(math.sin(a) * r0, y0, math.cos(a) * r0), (math.sin(a) * r1, y1, math.cos(a) * r1)], .30, EDGE, 5) for r0, y0, r1, y1 in ((34.5, 20, 34.5, 46), (28, 72, 28, 96), (20, 140, 20, 168), (13, 210, 13, 240))]
    P.lathe([(22.3, 298.7), (22.5, 299)], slot=EDGE, seg=S(L, 40, 20, 10), caps=False); P.tube([(0, 392.2, 0), (0, 394, 0)], .5, '#fff1cf@plain', 6)
    P.lathe([(21.7, 299), (21.7, 300.2)], slot='#c9dfe2@glass', seg=S(L, 40, 20, 10), caps=False); return P
def twist(L):
    P = Part(); tower(P, L, 214, S(L, 40, 24, 12), lambda y: rot2(sup(15 - y * .018, 15 - y * .018, .45), y / 214 * 1.57), 3.7, GL2); return P
def sail(L):
    P = Part(); H = 172; f = lambda y: (lambda t: (math.sin(t) * 13, (22 * math.sqrt(max(.02, 1 - (y / H) ** 1.7)) if math.cos(t) > 0 else 7) * math.cos(t))); tower(P, L, H, S(L, 36, 20, 10), f, 3.7, GL, WHITE)
    P.tube([(0, y, 23 * math.sqrt(max(.02, 1 - (y / H) ** 1.7))) for y in [H * k / S(L, 16, 9, 5) for k in range(S(L, 16, 9, 5) + 1)]], .9, WHITE, S(L, 8, 5, 4)); P.tube([(0, H - 2, 0), (0, H + 26, -1)], [.8, .1], STEEL, 6); return P
def step(L):
    P = Part(); y = 0
    for k, (h, a) in enumerate(((58, 17), (44, 13.5), (30, 10), (16, 6.5))): Q = Part(); tower(Q, L, h, S(L, 24, 16, 8), lambda yy, a=a: sup(a, a, .28), 3.7, GL3, SAND); P.merge(Q, move(0, y, 0) @ turn(k * math.pi / 4 * 0)); y += h; P.box((a * 2 + 1, 1.4, a * 2 + 1), (0, y, 0), SAND, BV(L, .3))
    P.lathe([(5, y), (4.4, y + 7), (2, y + 12), (.3, y + 30), (0, y + 30)], slot=GOLD, seg=S(L, 20, 10, 6)); return P
def grid_t(L):
    P = Part(); H = 132; R = 16; tower(P, L, H, S(L, 32, 18, 10), lambda y: sup(R + 2.5 * math.sin(y / H * math.pi), R + 2.5 * math.sin(y / H * math.pi), 1), 3.8, GL2, GL2)
    if L < 2:
        m = S(L, 12, 8); r = lambda y: R + 2.5 * math.sin(y / H * math.pi) + .35
        for s in (-1, 1):
            for k in range(m): P.tube([(math.sin(k / m * 6.283 + s * y / H * 2.6) * r(y), y, math.cos(k / m * 6.283 + s * y / H * 2.6) * r(y)) for y in [H * q / S(L, 18, 9) for q in range(S(L, 18, 9) + 1)]], .42, WHITE, S(L, 5, 4))
    return P
def fin(L):
    """The Fin, on its own island: a white mast with a glass sail curving off it."""
    P = Part(); H = 226; n = S(L, 30, 16, 8); b = lambda y: 40 * (1 - (y / H) ** 1.8) ** .62 + .5; rows = []
    k = S(L, 58, 20, 8)
    for i in range(k + 1): y = 8 + (H - 8) * i / k; w = b(y); rows.append([(math.sin(t) * w * .5, y, -8 + (1 - math.cos(t)) * .0 + math.cos(t) * w * .72) for t in [-math.pi / 2 + math.pi * q / n for q in range(n + 1)]])
    P.grid(rows, lambda j, i: WHITE if j % 4 == 0 else GL, False, False); P.grid([[r[0], r[-1]] for r in rows], WHITE, False, True); P.grid([[(-1.6, y, -9), (0, y, -13), (1.6, y, -9)] for y in (0, H + 8, H + 34)], WHITE, True, True)
    for s in (-1, 1): P.tube([(s * b(y) * .5, y, -8) for y in [8 + (H - 8) * q / 12 for q in range(13)]], 1.1, WHITE, S(L, 8, 5, 4))
    windows(P, L, H - 8, n, lambda y: (lambda t: (math.sin(-math.pi / 2 + (t / 2)) * b(y + 8) * .5, -8 + math.cos(-math.pi / 2 + (t / 2)) * b(y + 8) * .72)), 3.8, .26); [P.tube([(s * b(y) * .5, y, -6.8) for y in [8 + (H - 8) * q / 12 for q in range(13)]], .45, EDGE, 5) for s in (-1, 1)]
    P.lathe([(58, -9), (58, 1.2), (55, 1.8), (0, 1.8)], (0, 0, 6), [SAND, STONE, STONE], S(L, 48, 24, 12)); P.lathe([(26, 1.8), (26, 9), (0, 10)], (0, 0, 4), [GL2, WHITE], S(L, 40, 20, 10)); P.lathe([(9, 0), (10.5, 2.2), (0, 2.4)], (0, 178, 22), WHITE, S(L, 26, 14, 8)); P.box((3, 1, 26), (0, 177.4, 10), WHITE); return P
HW, HD, HH = 58, 26, 78
def hotel(L):
    """Hotel: 78 m slab of balconies, a tall arch at the door, and the roof everybody photographs."""
    P = Part(); w, d, h = HW / 2, HD / 2, HH; bx(P, -w, w, 0, h, -d, d, GL2); f = 3.9; nf = int((h - 12) / f)
    for k in range(nf + 1):
        y = 12 + k * f
        for s in (-1, 1): bx(P, -w - .4, w + .4, y - .18, y + .16, s * d, s * (d + 1.9), WHITE); 
        if L < 2 and k < nf: [bx(P, -w - .3, w + .3, y + .16, y + 1.1, s * (d + 1.82), s * (d + 1.88), '#bcd6dc@glass') for s in (-1, 1)]
    if L == 0: [bx(P, x - .10, x + .10, 12, 12 + nf * f, s * d, s * (d + 1.85), WHITE) for x in [-w + k * HW / 14 for k in range(15)] for s in (-1, 1)]
    for s in (-1, 1): bx(P, s * w - (.0 if s > 0 else 1.0), s * w + (1.0 if s > 0 else 0), 0, h + 1.2, -d - 2, d + 2, SAND, BV(L, .15))
    bx(P, -w, w, 0, 1, d, d + 2, STONE); bx(P, -13, 13, 0, 12, d - .5, d + 2.2, SAND, BV(L, .2)); P.prism([(-6, 0), (6, 0), (6, 6.6), (4.4, 9.2), (0, 10.6), (-4.4, 9.2), (-6, 6.6)], d + 2.2, d + 2.32, GL3, 'z'); [bx(P, x - .12, x + .12, 0, 9.4, d + 2.3, d + 2.45, GOLD) for x in (-3, 0, 3)]; bx(P, -11, 11, 5.0, 5.5, d + 2, d + 14, WHITE, BV(L, .12)); [P.cyl(.38, .38, 5, (x, 0, d + 12.6), GOLD, S(L, 18, 10, 6)) for x in (-9.6, 9.6)]
    for k in range(nf):
        for j in range(14):
            if L < 2 or (j + k) % 2:
                for s in (-1, 1):
                    if _q.random() < .34: x = -w + (j + .5) * HW / 14; y = 12 + k * f; z = s * (d + .06); c = _q.choice(LIT); P.add([(x - 1.7, y + .5, z), (x + 1.7, y + .5, z), (x + 1.7, y + 3.2, z), (x - 1.7, y + 3.2, z)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], c, False)
    bx(P, -10.6, 10.6, 4.96, 4.99, d + 2.4, d + 13.6, '#fff1cf@plain'); [bx(P, s * (w + 1.05) - .12, s * (w + 1.05) + .12, 1, h, d + 1.9, d + 2.1, EDGE) for s in (-1, 1)]
    V, F = letters('THE MIRAGE', 2.0); P.add([(x, y + 5.72, d + 13.2) for x, y in V], F, GOLD, False); bx(P, -9.5, 9.5, 5.5, 5.75, d + 13, d + 13.3, GOLD); return P
def roof(L):
    """Hotel roof, y 0 = roof slab at 78 m: infinity pool along the front edge, deck, loungers, bar and helipad."""
    P = Part(); w, d = HW / 2, HD / 2; bx(P, -w, w, 0, .30, -d - 1.9, d + 1.9, STONE); bx(P, -w + .3, 6, .30, .42, -d - 1.6, d - 5.2, TEAK); nb = S(L, 40, 0, 0); [bx(P, -w + .3, 6, .42, .424, -d - 1.6 + k * .5, -d - 1.58 + k * .5, '#7e5530@timber') for k in range(nb)]
    bx(P, -w + .3, 6, .30, 1.10, d - 5.2, d - 4.9, WHITE); bx(P, -w + .3, 6.3, .30, 1.10, d + 1.55, d + 1.85, '#bcd6dc@glass'); [bx(P, a, a + .3, .30, 1.10, d - 5.2, d + 1.85, WHITE) for a in (-w + .3, 6)]; bx(P, -w + .6, 6, .30, .34, d - 4.9, d + 1.55, '#2f8fa8@plain'); bx(P, -w + .6, 6, .95, .97, d - 4.9, d + 1.55, WATER)
    for k in range(3): bx(P, -8 + k * .0, -4.5, .30, .30 + .25 * (k + 1), d - 5.8 - (2 - k) * .4 + .4, d - 5.2, WHITE)
    P.cyl(9.6, 9.6, .42, (18, .30, 0), '#4a4d50@asphalt', S(L, 48, 24, 12)); P.lathe([(8.3, 0), (8.9, 0)], (18, .725, 0), WHITE, S(L, 48, 24, 12), caps=False); [bx(P, *a, .722, .726, *b, WHITE) for a, b in (((14.9, 16.1), (-3.4, 3.4)), ((19.9, 21.1), (-3.4, 3.4)), ((16.1, 19.9), (-.6, .6)))]
    bx(P, -w + 1.2, -w + 7.2, .42, 1.45, -d - .6, -d + .5, TEAK, BV(L, .03)); bx(P, -w + 1.0, -w + 7.4, 1.45, 1.52, -d - .8, -d + .7, WHITE, BV(L, .02)); [bar(P, (x, .42, z), (x, 3.1, z), .06, GOLD, 8) for x in (-w + 1.2, -w + 7.2) for z in (-d - 1.4, -d + 1.0)]; bx(P, -w + .8, -w + 7.6, 3.1, 3.25, -d - 1.7, -d + 1.4, WHITE, BV(L, .04)); q = random.Random(3)
    [P.cyl(.045, .045, .28, (-w + 1.7 + k * .36, 1.52, -d - .5), q.choice(['#7fbf8a@glass', '#c98a3a@glass', '#cfe3e6@glass', '#a8323a@glass']), S(L, 10, 6, 4)) for k in range(14)] if L < 2 else None
    for s in (-1, 1): bx(P, -w, w, .30, 1.35, s * (d + 1.86), s * (d + 1.9), '#bcd6dc@glass') if s < 0 else bx(P, 6.3, w, .30, 1.35, d + 1.86, d + 1.9, '#bcd6dc@glass')
    [bx(P, s * w - .04, s * w + .04, .30, 1.35, -d - 1.9, d + 1.9, '#bcd6dc@glass') for s in (-1, 1)]; bx(P, 6.8, 9.2, .30, 3.2, -d - 1.6, -d + 1.0, SAND, BV(L, .05)); bx(P, 7.2, 8.8, .35, 2.6, -d + 1.0, -d + 1.05, GOLD); return P
MW, MD, MH = 92, 60, 15
def mall(L):
    """The mall, open at the front: a street of shop fronts under a glass vault. x -46..46, z 0 (door) to -60."""
    P = Part(); w = MW / 2; t = .6; bx(P, -w, w, 0, .12, -MD, 0, '#efe7d8@carpaint'); [bx(P, -7 + k * 3.5, -7 + k * 3.5 + 1.75, .12, .125, -MD + 1, -1, '#d6c6a6@carpaint') for k in range(4)]
    for s in (-1, 1): bx(P, s * w - t / 2, s * w + t / 2, 0, MH - 3, -MD, 0, SAND); bx(P, s * 9, s * w, 0, MH - 3, -t, 0, SAND) if s > 0 else bx(P, -w, -9, 0, MH - 3, -t, 0, SAND)
    bx(P, -w, w, 0, MH - 3, -MD, -MD + t, SAND); bx(P, -w, -9, MH - 3.4, MH - 3, -MD, 0, WHITE); bx(P, 9, w, MH - 3.4, MH - 3, -MD, 0, WHITE)
    n = S(L, 10, 6, 4); V = lambda z: [(-9 + 18 * k / n, MH - 3 + 5 * math.sin(math.pi * k / n), z) for k in range(n + 1)]; m = S(L, 20, 10, 4); P.grid([V(-MD * k / m) for k in range(m + 1)], '#bcd6dc@glass', True, True); P.grid([V(-MD * k / m) for k in range(m + 1)], '#bcd6dc@glass', True, False); [P.tube(V(-MD * k / m), .14, WHITE, S(L, 6, 4, 3)) for k in range(m + 1)]
    P.prism([(-13, 0), (-9, 0), (-9, 9), (-6, 11.6), (0, 12.8), (6, 11.6), (9, 9), (9, 0), (13, 0), (13, 16.5), (-13, 16.5)], -.4, 1.2, WHITE, 'z', BV(L, .12)); 
    for k in range(5): a = .9 + k * .3; P.tube([(-9.0 - k * .5, 0, 1.25), (-9.0 - k * .5, 9 + k * .3, 1.25), (0, 12.9 + k * .55, 1.25), (9.0 + k * .5, 9 + k * .3, 1.25), (9.0 + k * .5, 0, 1.25)], .07, GOLD, 5) if L < 2 else None
    T, F = letters('SOUK AL FLEX', 1.7); P.add([(x, y + 14.4, 1.25) for x, y in T], F, GOLD, False); cols = ['#17191b', '#7a1f33', '#1f4a5f', '#2f5d43', '#c79a4a', '#40305a']; names = ['ORO', 'VENTI', 'LUMA', 'KARAT', 'NOIR', 'SOLE', 'AURUM', 'MAISON 9', 'VELA', 'ZAYN']; q = random.Random(12)
    for s in (-1, 1):
        for k in range(5):
            z1, z0 = -2.2 - k * 11.4, -2.2 - k * 11.4 - 10.4; x = s * 9; c = cols[(k * 2 + (s > 0)) % 6]; I = lambda a, b: (min(a, b), max(a, b)); X = I(x, x + s * .4)
            bx(P, *X, 4.6, MH - 3.4, z0 - .5, z1 + .5, WHITE); bx(P, *X, .12, 4.6, z0 - .5, z0, WHITE); bx(P, *X, .12, 4.6, z1, z1 + .5, WHITE); bx(P, *I(x - s * .12, x), 3.9, 4.9, z0, z1, c + '@paintedmetal', BV(L, .03)); T, F = letters(names[k + (5 if s > 0 else 0)], .72); M = Matrix.Translation((x - s * .14, 4.14, (z0 + z1) / 2)) @ turn(-s * math.pi / 2); P.add([M @ Vector((a, b, 0)) for a, b in T], F, GOLD, False)
            bx(P, *I(x + s * .1, x + s * .14), .2, 3.9, z0, z0 + 3.4, '#cfe0e2@glass') if False else None; bx(P, *I(x + s * 5.0, x + s * 5.2), .12, 4.6, z0, z1, ('#e9dcc6', '#d9c3c8', '#c9d6da')[k % 3] + '@render'); bx(P, *I(x, x + s * 5.2), 4.55, 4.7, z0, z1, WHITE); [bx(P, *I(x + s * .2, x + s * 5.2), .12, 4.6, z - .1, z + .1, ('#e9dcc6', '#d9c3c8', '#c9d6da')[k % 3] + '@render') for z in (z0, z1)]
            for r, y in enumerate((1.0, 1.9, 2.8)): bx(P, *I(x + s * 4.5, x + s * 5.0), y - .05, y, z0 + .8, z1 - .8, TEAK); [P.box((.28, q.uniform(.2, .5), .34), (x + s * 4.72, y + .22, z0 + 1.3 + j * .95), q.choice(cols + ['#e8d9bd', '#c8553e']) + '@fabric', BV(L, .03)) for j in range(9)] if L < 2 else None
            bx(P, *I(x + s * 2.0, x + s * 3.0), .12, 1.05, (z0 + z1) / 2 - 1.6, (z0 + z1) / 2 + 1.6, WHITE, BV(L, .03)); bx(P, *I(x + s * 1.95, x + s * 3.05), 1.05, 1.12, (z0 + z1) / 2 - 1.65, (z0 + z1) / 2 + 1.65, GOLD)
    P.lathe([(3.6, .12), (3.6, .75), (3.2, .75), (3.2, .5), (0, .5)], (0, 0, -34), [WHITE, GOLD, WHITE, WATER], S(L, 40, 20, 10)); P.lathe([(.5, .5), (.3, 1.6), (1.5, 1.9), (1.55, 2.0), (.25, 1.95), (.2, 2.9), (.8, 3.1), (0, 3.2)], (0, 0, -34), GOLD, S(L, 28, 14, 8))
    for z in (-10, -21, -46, -54): bx(P, -1.3, 1.3, .12, .55, z - .5, z + .5, TEAK, BV(L, .04)); [P.lathe([(.32, .12), (.42, .95), (.36, .95), (0, .85)], (x, 0, z), WHITE, S(L, 20, 10, 6)) or [P.box((.05, .02, .9), (0, 0, .45), '#3f7a3c@plain', m=move(x, .95 + .06 * j, z) @ turn(j * 1.25) @ turn(-.9 + .08 * j, 'X')) for j in range(S(L, 9, 5, 0))] for x in (-2.1, 2.1)]
    return P
def gold(L):
    """Gold counter for the mall: chains, bars and one ridiculous watch under light."""
    P = Part(); bx(P, -1.7, 1.7, 0, .85, -.55, .55, '#17191b@carpaint', BV(L, .03)); bx(P, -1.75, 1.75, .85, .90, -.6, .6, GOLD, BV(L, .01)); bx(P, -1.68, 1.68, .90, .92, -.53, .53, '#5a1526@fabric')
    for k in range(5): M = move(-1.3 + k * .32, .92, .05); P.lathe([(.11, 0), (.10, .02), (.045, .22), (.05, .30), (0, .33)], slot='#26262a@fabric', seg=S(L, 16, 9, 6), m=M); r = .085 + .012 * (k % 3); P.tube([M @ Vector((math.sin(a) * r, .17 + math.cos(a) * -.10, .055 + .03 * math.cos(a))) for a in [6.283 * j / S(L, 26, 14, 8) for j in range(S(L, 26, 14, 8))]], .009 + .004 * (k % 2), GOLD, S(L, 7, 5, 4), closed=True)
    for r in range(3):
        for k in range(5 - r): P.prism([(-.09, 0), (.09, 0), (.075, .05), (-.075, .05)], -.17, .17, GOLD, 'z', BV(L, .004), m=move(.42 + r * .10 + k * .20, .92 + r * .052, -.15))
    M = move(1.35, 1.10, .10) @ turn(-.5, 'X'); P.cyl(.13, .16, .16, (1.35, .92, .06), '#26262a@fabric', S(L, 20, 10, 6)); P.lathe([(.15, 0), (.16, .02), (.16, .05), (.13, .065), (0, .065)], slot=[GOLD, GOLD, GOLD, '#1f5a43@carpaint'], seg=S(L, 32, 16, 8), m=M); [P.box((.012, .004, .03), (math.sin(a) * .11, .067, math.cos(a) * .11), GOLD, m=M @ Matrix.Identity(4)) for a in [k * .5236 for k in range(12)]] if L < 2 else None; bar(P, (0, .069, 0), (0, .069, .08), .006, GOLD, 5, m=M); bar(P, (0, .069, 0), (.05, .069, .02), .006, GOLD, 5, m=M); return P
# ---- private jet ------------------------------------------------------------------------------------------------
JR = 1.28
def jet(L, dark=True, fly=False, roll=False):
    """19 m business jet, door open with its stairs. Nose +z, y 0 = ground, fuselage centre at y 2.3."""
    P = Part(); n = S(L, 30, 16, 9); body, line = '#f4f2ec@carpaint', GOLD; st = [(-9.6, .10, .75), (-8.6, .42, .62), (-6.8, .92, .32), (-4.6, 1.24, .06), (-2, JR, 0), (3.6, JR, 0), (5.4, 1.22, -.02), (6.9, 1.02, -.10), (8.2, .70, -.24), (9.0, .38, -.36), (9.35, .12, -.42)]; rows = [[(math.sin(t) * r, 2.3 + dy + math.cos(t) * r, z) for t in [6.2832 * k / n for k in range(n + 1)]] for z, r, dy in st]
    def slot(j, i): a = abs(((i + .5) / n * 360 + 180) % 360 - 180); return '#22333d@glass' if j == 6 and 20 < a < 75 else ('#1f2a38@carpaint' if a > 128 else line if 118 < a <= 128 and L == 0 else body)
    P.grid(rows, slot, True, True)
    for s in (-1, 1):
        if L < 2: [P.sphere(.19, (s * (JR - .015), 2.55, z), '#22333d@glass', S(L, 14, 8), S(L, 8, 5), (.12, 1.25, .9)) for z in (-3.0, -2.0, -1.0, 0, 1.0, 2.0)]
        wing(P, [(.9, 1.55, 1.6, 4.6, .11), (4.2, 1.85, -.4, 2.6, .10), (8.4, 2.25, -2.7, 1.15, .09)], '#e4e6e6@carpaint', S(L, 9, 6, 4), s=s); P.prism([(-2.75, 2.2), (-3.85, 2.2), (-4.5, 3.55), (-4.0, 3.55)], s * 8.36, s * 8.42, line if s else body, 'x')
        P.lathe([(.50, 0), (.60, .3), (.62, 1.4), (.50, 2.6), (.34, 3.0), (.30, 2.9)], (s * 1.98, 2.85, -7.4), body, S(L, 26, 14, 8), 'z', caps=False); P.lathe([(.50, 3.0 - 3.0), (.10, .12), (0, .12)], (s * 1.98, 2.85, -4.75), INK, S(L, 22, 12, 7), 'z') if False else P.cyl(.55, .55, .05, (s * 1.98, 2.85, -5.0), INK, S(L, 22, 12, 7), axis='z'); P.sphere(.16, (s * 1.98, 2.85, -4.92), STEEL, 10, 6); P.box((.8, .16, 1.5), (s * 1.45, 2.8, -6.0), body, BV(L, .05))
    wing(P, [(0, 0, -6.6, 3.3, .11), (3.3, 0, -8.6, 1.9, .10)], '#1f2a38@carpaint', S(L, 9, 6, 4), vertical=True, m=move(0, 2.95, 0)); [wing(P, [(0, 0, -8.5, 1.9, .10), (3.2, .12, -9.4, 1.0, .09)], body, S(L, 8, 5, 4), s=s, m=move(0, 6.15, 0)) for s in (-1, 1)]
    if fly: return P  # wheels up, door shut
    for x, z, r in ((0, 6.5, .26), (-1.7, -1.9, .36), (1.7, -1.9, .36)):
        bar(P, (x, r, z), (x, 1.7, z), .07, STEEL, S(L, 10, 6, 4)); [P.cyl(r, r, .16, (x + d - .08, r, z), '#1b1c1e@rubber', S(L, 22, 12, 7), axis='x') or P.cyl(r * .5, r * .5, .17, (x + d - .085, r, z), STEEL, S(L, 14, 8, 5), axis='x') for d in (-.14, .14)]
    if roll: return P
    x0 = JR - .03; bx(P, x0 - .05, x0 + .04, 1.55, 3.15, 4.05, 4.95, '#3a2f28@plain'); M = Matrix.Translation((x0, 1.55, 4.5))  # doorway on the left (+x) side
    for k in range(6): a = k / 5; bx(P, .10 + a * 1.55, .45 + a * 1.55, -a * 1.38 - .06, -a * 1.38, -.38, .38, STEEL, m=M)
    for s in (-1, 1): bar(P, (0, -.05, s * .41), (1.95, -1.55, s * .41), .035, body, 7, m=M); bar(P, (.05, .85, s * .41), (1.95, -.62, s * .41), .02, GOLD, 7, m=M); [bar(P, (a, -.05 - a * .79, s * .41), (a, .85 - a * .77, s * .41), .014, STEEL, 5, m=M) for a in (.3, 1.0, 1.75)]
    bx(P, 0, 2.6, -1.535, -1.52, -.7, .7, '#8f1f28@fabric', m=M); return P
def cabin(L):
    """Inside the jet: floor y 0, x -1.15..1.15, z -4.2..3.8. Cream leather, walnut, gold."""
    P = Part(); n = S(L, 14, 9, 6); A = [math.radians(-128 + 256 * k / n) for k in range(n + 1)]; Z = [-4.2, 3.8]; P.grid([[(math.sin(t) * 1.18, .74 + math.cos(t) * 1.18, z) for t in A] for z in Z], lambda j, i: '#f6efe2@plain' if 3 <= i < n - 3 else '#6a452b@timber' if i in (0, n - 1) else '#fbf6ec@plain', True, False)
    bx(P, -.95, .95, -.03, 0, -4.2, 3.8, '#c9b896@fabric'); bx(P, -.24, .24, 0, .006, -4.2, 3.8, '#8f7a55@fabric'); [bx(P, -1.2, 1.2, 0, 2.0, z - .02, z + .02, '#5a3a24@timber') for z in Z]; bx(P, -.35, .35, 0, 1.85, -4.17, -4.14, '#d8c39a@render'); bx(P, -.40, -.36, 0, 1.9, -4.17, -4.12, GOLD); bx(P, .36, .40, 0, 1.9, -4.17, -4.12, GOLD)
    for s in (-1, 1):
        for z in (-3.1, -2.1, -1.1, -.1, .9, 1.9, 2.9): P.box((.02, .44, .32), (s * 1.135, .98, z), WHITE, BV(L, .008)); None
        bx(P, s * 1.10 - .03, s * 1.10 + .03, .62, .66, -4.1, 3.7, GOLD)
        for z, r in (((-1.9, 0), (-.25, math.pi), (1.55, math.pi)) if s < 0 else ((-1.9, 0), (-.25, math.pi))):
            M = move(s * .70, 0, z) @ turn(r); c = '#f1e7d5@fabric'; P.box((.60, .20, .56), (0, .34, 0), c, BV(L, .06), 3 if L == 0 else 1, m=M); P.box((.56, .72, .17), (0, .74, -.27), c, BV(L, .07), 3 if L == 0 else 1, m=M @ turn(-.0, 'X')); P.box((.34, .18, .14), (0, 1.14, -.26), c, BV(L, .05), 3 if L == 0 else 1, m=M); [P.box((.10, .16, .50), (q * .33, .50, .0), '#5a3a24@timber', BV(L, .025), m=M) for q in (-1, 1)]; P.box((.46, .24, .46), (0, .12, 0), INK, BV(L, .03), m=M)
        bx(P, *(sorted((s * .42, s * 1.08))), .62, .66, -1.38, -.78, '#5a3a24@timber', BV(L, .01)); bx(P, *(sorted((s * .42, s * 1.08))), .655, .665, -1.38, -.78, '#74492c@carpaint')
        P.lathe([(.032, 0), (.006, .01), (.006, .09), (.034, .15), (.030, .19)], (s * .60, .665, -1.0), '#e9d58a@glass', S(L, 16, 9, 6)); P.lathe([(.07, 0), (.10, .02), (.095, .02), (0, .008)], (s * .86, .665, -1.12), WHITE, S(L, 20, 10, 6))
    M = move(.72, 0, 1.7); P.box((.62, .22, 1.8), (0, .33, 0), '#f1e7d5@fabric', BV(L, .07), 3 if L == 0 else 1, m=M); P.box((.18, .52, 1.8), (.27, .62, 0), '#f1e7d5@fabric', BV(L, .07), 3 if L == 0 else 1, m=M); [P.box((.12, .32, .34), (.14, .58, z), c, BV(L, .05), 2 if L == 0 else 1, m=M @ turn(.2)) for z, c in ((-.6, '#e2711d@fabric'), (.6, '#24365c@fabric'))]; P.box((.02, .62, 1.05), (-1.10, 1.02, 2.3), INK, BV(L, .01)); P.box((.022, .54, .96), (-1.098, 1.02, 2.3), '#2f6f8a@plain'); return P
def cabin_lamps(L): P = Part(); [P.box((.024, .36, .24), (s * 1.128, .98, z), '#d5ecff', BV(L, .006)) for s in (-1, 1) for z in (-3.1, -2.1, -1.1, -.1, .9, 1.9, 2.9)]; [bx(P, s * .62 - .02, s * .62 + .02, 1.70, 1.715, -4.1, 3.7, '#fff0d2') for s in (-1, 1)]; bx(P, -.02, .02, 1.905, 1.915, -4.1, 3.7, '#ffe7bd'); return P
# ---- supercars --------------------------------------------------------------------------------------------------
CAR = {'super': dict(L=4.55, W=2.0, zf=2.28, wb=2.65, r=.35, sill=.13, nose=.42, belt=.74, tail=.86, roof=1.27, cab=(-1.12, 1.36), rf=(-.12, .42), hip=.10), 'hyper': dict(L=4.65, W=2.04, zf=2.30, wb=2.72, r=.36, sill=.12, nose=.46, belt=.78, tail=.80, roof=1.29, cab=(-1.75, 1.18), rf=(-.42, .30), hip=.14)}
def supercar(kind):
    C = CAR[kind]; zf, zr = C['zf'], C['zf'] - C['L']; ax = (C['wb'] / 2, -C['wb'] / 2); hw = C['W'] / 2; ra = C['r'] + .055; sm = smooth
    top = curve([(zr, C['tail'] - .02), (zr + .35, C['tail']), (ax[1], C['belt'] + C['hip'] + .02), (-.45, C['belt'] + .03), (.5, C['belt'] - .02), (ax[0], C['belt'] + .02), (zf - .35, C['nose'] + .10), (zf, C['nose'])])
    def half(z): e = 1 - .30 * sm(zf - .95, zf, z) ** 1.6 - .10 * (1 - sm(zr, zr + .55, z)) ** 1.5; return hw * e * (1 - .035 * math.exp(-((z - .1) / .75) ** 2))
    def cabg(z): a, b = C['cab']; r0, r1 = C['rf']; return min(1, max(0, (z - a) / (r0 - a))) if z < r0 else min(1, max(0, (b - z) / (b - r1))) if z > r1 else 1
    roofy = lambda z: math.sin(cabg(z) * math.pi / 2) ** (.9 if z > 0 else .8)
    def sec(z):  # sill to centre line
        w = half(z); y1 = top(z); s = C['sill'] + .07 * sm(zf - .5, zf, z) + .14 * (1 - sm(zr, zr + .5, z)); g = roofy(z); mid = .5 * (1 + math.cos(min(1, abs(z + .35) / .95) * math.pi)); f = [(0, .02), (.06, 0), (.30, .015 + .075 * mid), (.52, .012 + .055 * mid), (.70, .0), (.88, .012), (1, .075)]
        side = [(w - d * 1.0, lerp(s, y1, t)) for t, d in f]; hump = max(math.exp(-((z - a) / .55) ** 2) for a in ax); deck = lambda k: y1 - .05 * hump * k + (.03 if z > 0 else .05) * (1 - k) * (1 - hump)
        cw = min(w - .20, .80 - .02 * abs(z)); H = C['roof'] - y1; pts = [(lerp(w - .16, cw + .02, .5), deck(.8)), (cw, y1 - .055 * hump + .01)]; pts += [(cw - .17 * g, y1 - .055 * hump + .01 + (H - .10) * g), (cw - .27 * g - .02, y1 - .045 * hump + .012 + (H - .025) * g), ((cw - .3) * .5, y1 - .035 * hump + .014 + H * g), (0, y1 - .03 * hump + .015 + H * g)]; return side + pts
    zs = lambda L: sorted({round(zr + (zf - zr) * k / S(L, 58, 28, 12), 4) for k in range(S(L, 58, 28, 12) + 1)} | {round(a + ra * math.cos(math.pi * k / S(L, 12, 6, 3)), 4) for a in ax for k in range(S(L, 12, 6, 3) + 1)} | {C['cab'][0], C['cab'][1], *C['rf']})
    def surface(L):
        rows = []
        for z in zs(L):
            r = sec(z); d = min(abs(z - a) for a in ax); lim = C['r'] + math.sqrt(max(0, ra * ra - d * d)) if d < ra + 1e-6 else 0; rows.append([(x, min(max(y, lim), top(z) - .02) if k < 6 else y, z) for k, (x, y) in enumerate(r)])
        return rows
    def is_glass(z, i): return i == 8 and C['cab'][0] + .30 < z < C['cab'][1] - .16 or 9 <= i <= 11 and (C['rf'][1] - .02 < z < C['cab'][1] - .03 or C['cab'][0] + .12 < z < C['rf'][0] + .02)
    def body(L):
        P = Part(); R = surface(L); mid = lambda j: (R[j][0][2] + R[j + 1][0][2]) / 2; blk = '#17191b@carpaint'
        def slot(j, i):
            z = mid(j)
            if is_glass(z, i): return None
            if i <= 1 and not any(abs(z - a) < ra for a in ax): return blk
            if i in (2, 3) and -1.0 < z < -.45: return blk
            if i >= 9 and z < C['cab'][0] + .12 and z > zr + .45: return blk if (j % 2) else 'paint@carpaint'
            return 'paint@carpaint' if not (kind == 'hyper' and i >= 10 and C['rf'][0] <= z <= C['rf'][1]) else blk
        P.grid(R, slot, True, False); front, back = R[-1], R[0]; H = Part()
        for row, s in ((front, 1), (back, -1)):
            ys = C['sill'] + .1; pts = [(x, y, z) for x, y, z in row]; H.add(pts + [(0, row[0][1], row[0][2])], [tuple(range(len(pts) + 1)) if s > 0 else tuple(reversed(range(len(pts) + 1)))], 'paint@carpaint' if s > 0 else blk, False)
        P.merge(H); P.merge(P_mirror(P)); bx(P, -hw * .82, hw * .82, C['sill'], C['sill'] + .03, zr + .25, zf - .25, blk)
        for a in ax: [P.lathe([(ra + .01, -.30), (ra + .01, 0)], (s * (hw - .06), C['r'], a), INK, S(L, 22, 12, 7), 'x', caps=False, m=None) if s > 0 else P.lathe([(ra + .01, 0), (ra + .01, .30)], (s * (hw - .06), C['r'], a), INK, S(L, 22, 12, 7), 'x', caps=False) for s in (-1, 1)]; [P.cyl(ra + .01, ra + .01, .01, (s * (hw - .37) - .005, C['r'], a), INK, S(L, 20, 10, 6), axis='x') for s in (-1, 1)]
        yn = C['nose']; bx(P, -.86, .86, .10, .13, zf - .34, zf + .05, blk, BV(L, .01)); [bx(P, s * .56 - .22, s * .56 + .22, .17, yn - .10, zf - .10, zf + .012, blk, BV(L, .02)) for s in (-1, 1)]; bx(P, -.30, .30, .17, .25, zf - .1, zf + .012, blk, BV(L, .01))
        yt = C['tail']; bx(P, -.84, .84, .16, .42, zr - .015, zr + .10, blk, BV(L, .02)); [bx(P, x - .012, x + .012, .13, .36, zr - .07, zr + .25, blk) for x in (-.5, -.25, 0, .25, .5)]; [P.cyl(.065, .065, .12, (x, .47, zr - .07), STEEL, S(L, 18, 9, 6), axis='z') or P.cyl(.05, .05, .01, (x, .47, zr - .072), INK, S(L, 14, 8, 5), axis='z') for x in ((-.16, .16) if kind == 'super' else (-.10, 0.0, .10))]
        bx(P, -.95, .95, yt + (.20 if kind == 'super' else .04), yt + (.23 if kind == 'super' else .065), zr - .02, zr + .30, blk if kind == 'super' else 'paint@carpaint', BV(L, .01)); [bx(P, s * .55 - .015, s * .55 + .015, yt - .06, yt + .21, zr + .06, zr + .22, blk) for s in (-1, 1)] if kind == 'super' else None
        for s in (-1, 1): bar(P, (s * (hw - .20), C['belt'] + .05, .82), (s * (hw - .02), C['belt'] + .13, .84), .012, blk, 6); P.box((.17, .10, .07), (s * (hw + .02), C['belt'] + .15, .84), 'paint@carpaint', BV(L, .025), 2 if L == 0 else 1); P.box((.14, .07, .005), (s * (hw + .02), C['belt'] + .15, .803), STEEL)
        # cabin: two bucket seats, wheel, dash
        for s in (-1, 1): M = move(s * .36, .08, -.24); P.box((.46, .14, .48), (0, .06, .06), INK, BV(L, .04), m=M); P.box((.46, .62, .13), (0, .40, -.24), INK, BV(L, .05), m=M @ turn(-.28, 'X')); P.box((.18, .50, .02), (0, .42, -.165), 'paint@carpaint', BV(L, .006), m=M @ turn(-.28, 'X'))
        bx(P, -.74, .74, C['belt'] - .16, C['belt'] - .02, .62, 1.0, INK, BV(L, .04)); P.lathe([(.145, -.012), (.158, 0), (.145, .012), (.132, 0), (.145, -.012)], (-.36, C['belt'] - .10, .47), INK, S(L, 22, 12, 7), 'z', caps=False, rot=turn(-.35, 'X').to_3x3()); bx(P, -.78, .78, .14, .20, -.9, 1.1, INK); return P
    def P_mirror(P): c = Part(); return c.merge(P, Matrix.Scale(-1, 4, (1, 0, 0)))
    def glass(L):
        P = Part(); R = surface(L); P.grid(R, lambda j, i: 'pane@glass' if is_glass((R[j][0][2] + R[j + 1][0][2]) / 2, i) else None, True, False); return P.merge(P_mirror(P))
    def head(L):
        P = Part(); y = C['nose']
        for s in (-1, 1): M = move(s * .70, y + .005, zf - .13) @ turn(s * .42) @ turn(-.25, 'X'); P.box((.36, .035, .10), (0, .03, .03), 'lamp@plain', BV(L, .01), m=M); P.box((.05, .035, .20), (s * .17, .035, -.06), 'lamp@plain', BV(L, .01), m=M)
        return P
    def tail(L): P = Part(); y = C['tail'] - .10; bx(P, -.86, .86, y, y + .030, zr - .012, zr + .02, '#d8322a@plain', BV(L, .006)); [bx(P, s * .74 - .12, s * .74 + .12, y - .07, y, zr - .012, zr + .02, '#d8322a@plain', BV(L, .006)) for s in (-1, 1)]; return P
    return body, glass, head, tail
# ---- small things -----------------------------------------------------------------------------------------------
def lounger(L):
    P = Part(); [bx(P, s * .30 - .025, s * .30 + .025, .24, .30, -.95, .95, TEAK, BV(L, .008)) for s in (-1, 1)]; [bx(P, x - .03, x + .03, 0, .26, z - .03, z + .03, TEAK) for x in (-.29, .29) for z in (-.75, .75)]; P.box((.60, .10, 1.32), (0, .35, .28), '#f6f1e6@fabric', BV(L, .035), 2 if L == 0 else 1); P.box((.60, .10, .72), (0, .32, 0), '#f6f1e6@fabric', BV(L, .035), 2 if L == 0 else 1, m=move(0, .20, -.62) @ turn(.75, 'X')); P.tube([(-.2, .63, -.72), (.2, .63, -.72)], .06, '#e2711d@fabric', S(L, 10, 6, 4)); return P
def parasol(L, c='#f6f1e6'):
    P = Part(); P.cyl(.30, .28, .08, (0, 0, 0), STONE, S(L, 20, 10, 6)); bar(P, (0, .05, 0), (0, 2.62, 0), .028, TEAK, S(L, 9, 6, 4)); R = 1.55; k = 8; E = [(math.sin(a) * R, 2.18, math.cos(a) * R) for a in [6.2832 * i / k for i in range(k)]]
    for i in range(k): a, b = E[i], E[(i + 1) % k]; m = tuple((p + q) / 2 * (.97 if j != 1 else .985) for j, (p, q) in enumerate(zip(a, b))); s = (c if i % 2 else '#e2711d') + '@fabric'; P.add([(0, 2.66, 0), a, m, b], [(0, 1, 2, 3)], s, False); P.add([(0, 2.65, 0), a, m, b], [(3, 2, 1, 0)], s, False); bar(P, (0, 2.62, 0), a, .008, TEAK, 4) if L < 2 else None
    return P
def dining(L):
    """Table set for show: linen, a candle, gold cutlery, two velvet chairs (z = -.85 and .85)."""
    P = Part(); P.cyl(.52, .52, .03, (0, .72, 0), WHITE, S(L, 36, 18, 10)); n = S(L, 40, 20, 10); P.grid([[(math.sin(a) * r, y, math.cos(a) * r) for a in [6.2832 * k / n for k in range(n + 1)] for r in [q + .02 * math.sin(a * 9) * (1 if y < .7 else 0)]] for y, q in ((.30, .57), (.55, .54), (.752, .525))], '#fbf8f1@fabric', True, False); P.cyl(.525, .525, .002, (0, .751, 0), '#fbf8f1@fabric', S(L, 36, 18, 10)); P.lathe([(.28, 0), (.25, .03), (.05, .06), (.05, .4)], slot=GOLD, seg=S(L, 24, 12, 7))
    P.lathe([(.035, 0), (.04, .01), (.012, .03), (.012, .10), (.03, .12), (0, .12)], (0, .753, 0), GOLD, S(L, 16, 9, 6)); P.cyl(.012, .012, .12, (0, .87, 0), '#f6f1e6@plain', S(L, 10, 6, 4))
    for s in (-1, 1):
        z = s * .33; P.lathe([(.08, 0), (.135, .014), (.13, .016), (0, .008)], (0, .753, z), [CER, GOLD, CER], S(L, 32, 16, 9)); [bar(P, (x, .757, z - .09), (x, .757, z + .09), .004, GOLD, 5) for x in (-.17, .17, .19)]; P.lathe([(.030, 0), (.005, .008), (.005, .08), (.036, .12), (.030, .18)], (.22, .753, z - s * .14), '#dfeaec@glass', S(L, 16, 9, 6)); M = move(0, 0, s * .86) @ turn(0 if s < 0 else math.pi)
        P.box((.48, .12, .46), (0, .44, 0), '#1f5a53@fabric', BV(L, .04), 3 if L == 0 else 1, m=M); P.box((.48, .50, .10), (0, .74, -.21), '#1f5a53@fabric', BV(L, .04), 3 if L == 0 else 1, m=M); [bar(P, (a * .20, 0, b * .19), (a * .19, .40, b * .17), .016, GOLD, 7, m=M) for a in (-1, 1) for b in (-1, 1)]
    return P
CER = '#f7f4ec@carpaint'
def steak(L):
    """The gold steak."""
    P = Part(); P.lathe([(.10, 0), (.165, .016), (.16, .02), (0, .010)], slot=['#17191b@carpaint', GOLD, '#17191b@carpaint'], seg=S(L, 36, 18, 10)); o = [(.09 * math.cos(a) * (1 + .22 * math.sin(a * 2 + .6)), .062 * math.sin(a) * (1 + .15 * math.cos(a * 3))) for a in [6.2832 * k / S(L, 22, 12, 8) for k in range(S(L, 22, 12, 8))]]; P.prism(o, .012, .042, GOLD, 'y', BV(L, .008), 2 if L == 0 else 1); bar(P, (.08, .030, .01), (.20, .045, .03), .010, '#f2ead8@plain', S(L, 10, 6, 4)); [P.sphere(.016, (-.09 + k * .035, .026, -.085 + .01 * (k % 2)), '#5f8f3a@plain', S(L, 10, 6, 4), S(L, 7, 4, 3)) for k in range(4)]; return P
def lamp(L): P = Part(); P.lathe([(.22, 0), (.20, .25), (.09, .4), (.07, 5.6), (.05, 6.4)], slot=INK, seg=S(L, 14, 8, 5)); [P.tube([(0, 5.9, 0), (s * .5, 6.7, 0), (s * 1.3, 6.8, 0)], [.05, .045, .03], INK, S(L, 8, 5, 4)) or P.lathe([(.05, .24), (.30, .06), (.34, 0)], (s * 1.35, 6.5, 0), GOLD, S(L, 18, 10, 6), caps=False) for s in (-1, 1)]; return P
def lamp_glow(L): P = Part(); [P.sphere(.17, (s * 1.35, 6.5, 0), '#ffeec9', S(L, 14, 8, 5), S(L, 8, 5, 4)) for s in (-1, 1)]; return P
def quay(L):
    """10 m of quay wall with bollards, x along, water at -z... edge at z 0, land at +z."""
    P = Part(); bx(P, -5, 5, -4, .10, 0, 1.0, STONE, BV(L, .06)); bx(P, -5, 5, -1.2, -.7, -.22, 0, '#1f2022@rubber'); [P.lathe([(.16, 0), (.13, .08), (.12, .34), (.20, .42), (.18, .50), (0, .52)], (x, .10, .5), GOLD, S(L, 18, 10, 6)) for x in (-2.5, 2.5)]; return P
def pontoon(L): P = Part(); bx(P, -1.2, 1.2, -.35, .0, -8, 8, '#8a8f92@concrete', BV(L, .03)); [bx(P, -1.2, 1.2, 0, .06, -8 + k * .5 + .02, -7.5 + k * .5 - .02, TEAK) for k in range(32)] if L < 2 else bx(P, -1.2, 1.2, 0, .06, -8, 8, TEAK); [P.cyl(.15, .15, 3.6, (s * 1.32, -2.6, z), WHITE, S(L, 14, 8, 5)) for s in (-1, 1) for z in (-7, 7)]; return P
def terminal(L):
    """Private terminal: curved white roof on glass, 44 x 20 m."""
    P = Part(); bx(P, -20, 20, 0, 5, -8, 8, GL2); [bx(P, x - .15, x + .15, 0, 5.4, s * 8 - .1, s * 8 + .1, WHITE) for x in range(-20, 21, 4) for s in (-1, 1)] if L < 2 else None; n = S(L, 18, 10, 6); f = lambda x: 5.4 + 3.2 * math.sin((x + 24) / 48 * math.pi) ** .8
    for o, fl in ((0, True), (-.5, False)): P.grid([[(-24 + 48 * k / n, f(-24 + 48 * k / n) + o, z) for k in range(n + 1)] for z in (-11, 11)], WHITE, True, fl)
    [P.grid([[(-24 + 48 * k / n, f(-24 + 48 * k / n) + o, z) for k in range(n + 1)] for o in (0, -.5)], GOLD, True, z < 0) for z in (-11, 11)]; T, F = letters('SKYLINE PRIVATE', 1.3); P.add([(x, y + 5.7, 11.05) for x, y in T], F, INK, False); return P
def arch_sign(L):
    P = Part(); T, F = letters('DUBAI', 5.0); 
    for z, fl in ((.5, False), (-.5, True)): P.add([(x, y + .6, z) for x, y in T], [f[::-1] if fl else f for f in F], '#e2711d@carpaint' if not fl else WHITE, False)
    E = {}; 
    for f in F:
        for a, b in zip(f, f[1:] + f[:1]): E[(a, b)] = 1
    key = lambda i: (round(T[i][0], 3), round(T[i][1], 3)); K = {(key(a), key(b)) for a, b in E}
    for a, b in E:
        if (key(b), key(a)) not in K: P.add([(T[a][0], T[a][1] + .6, .5), (T[a][0], T[a][1] + .6, -.5), (T[b][0], T[b][1] + .6, -.5), (T[b][0], T[b][1] + .6, .5)], [(0, 1, 2, 3)], WHITE, False)
    bx(P, -9, 9, 0, .62, -1.2, 1.2, STONE, BV(L, .06)); return P

def part_of(fn, night):
    def g(L):
        _q.seed(99); P = fn(L); Q = Part()
        for sm in (True, False):
            F = [(f, s) for f, s, k in zip(P.f, P.s, P.sm) if k == sm and (s in LIT or s == EDGE) == night]
            if not F: continue
            used = sorted({i for f, _ in F for i in f}); at_ = {i: k for k, i in enumerate(used)}; Q.add([P.v[i] for i in used], [tuple(at_[i] for i in f) for f, _ in F], [s for _, s in F], sm)
        return Q
    return g
BIG = dict(ao=.55, ao_dist=6, rays=12, ground=0)
for n, f in (('needle', needle), ('twist', twist), ('sail', sail), ('step', step), ('grid', grid_t), ('fin', fin)): put('dubai.' + n, part_of(f, False), NO, angle=30); put('dubai.' + n + '.night', part_of(f, True), NO)
put('dubai.hotel', part_of(hotel, False), BIG); put('dubai.hotel.night', part_of(hotel, True), NO); put('dubai.roof', roof); put('dubai.mall', mall, dict(ao=.7, ao_dist=2.5, rays=12, ground=0)); put('dubai.gold', gold); put('dubai.jet', jet, angle=40); put('dubai.jet.roll', lambda L: jet(L, roll=True), angle=40); put('dubai.jet.fly', lambda L: jet(L, fly=True), angle=40); put('dubai.cabin', cabin, dict(ao=.7, ao_dist=.5, rays=16, ground=None), angle=40); put('dubai.cabin.lamps', cabin_lamps, NO)
for k in CAR:
    b, g, h, t = supercar(k); put(f'car.{k}', b, dict(ao=.75, ao_dist=.25, rays=20, ground=0), angle=40); put(f'car.{k}.glass', g, NO, angle=40); put(f'car.{k}.head', h, NO); put(f'car.{k}.tail', t, NO)
put('dubai.lounger', lounger); put('dubai.parasol', parasol, NO); put('dubai.dining', dining); put('food.steak', steak, dict(ao=.6, ao_dist=.05, rays=16, ground=0)); put('dubai.lamp', lamp); put('dubai.lamp.lamps', lamp_glow, NO); put('dubai.quay', quay, NO); put('dubai.pontoon', pontoon, NO); put('dubai.terminal', terminal, BIG); put('dubai.sign', arch_sign, NO)
pk.save()
