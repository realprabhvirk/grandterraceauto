"""Tractor, harvester, forklift and farm wheel for movers.py. +Z forward, metres; the measurements that matter
(axles, track, wheel sizes, seat, header) come from src/rural/machineryConfig.js and src/industry/powerMachineryConfig.js."""
import math, random
from kit import *

S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
DARK, BLACK, STEEL, CH, RUB = '#26282b@paintedmetal', '#17181a@plain', '#8d9190@steel', '#c3c7c8@steel', '#1f2022@rubber'
CAST, YEL, SEATC, GRIP = '#3d4145@paintedmetal', '#e2b33a@paintedmetal', '#2b2d30@fabric', '#1b1c1e@rubber'
RED, AMB, WHITE, CLEAR = '#b8281f@glass', '#e8901c@glass', '#ece8de@paintedmetal', '#e9eef0@glass'
C = 'paint@carpaint'
R = lambda a, ax='X': Matrix.Rotation(a, 3, ax)


def ring(hw, y0, y1, e, n):
    q = []
    for k in range(n):
        a = 2 * math.pi * (k + .5) / n; c, s = math.cos(a), math.sin(a); f = lambda v: math.copysign(abs(v) ** (2 / e), v); q.append((hw * f(c), (y0 + y1) / 2 + (y1 - y0) / 2 * f(s)))
    return q
def hull(P, st, slot, n, ends=(True, True), smooth=True):
    """Skin through rounded boxes: st = [(z, half width, y low, y high, squareness)], front to back or back to front."""
    rows = [[(x, y, z) for x, y in ring(hw, y0, y1, e, n)] for z, hw, y0, y1, e in st]; up = st[-1][0] > st[0][0]
    f = slot if callable(slot) else (lambda j, i: slot)
    V = [p for r in rows for p in r]; F, C_ = [], []
    for j in range(len(rows) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n; q = (a, b, b + n, a + n); F.append(q if up else q[::-1]); C_.append(f(j, i))
    P.add(V, F, C_, smooth)
    for j, on in ((0, ends[0]), (len(rows) - 1, ends[1])):
        if on: q = tuple(range(n)); lo = (j == 0) == up; P.add(rows[j], [q[::-1] if lo else q], f(min(j, len(rows) - 2), 0), False)
def sheet(P, rows, slot, thick, out):
    """Curved panel with two faces and a rim; out(point) -> unit normal of the outer face."""
    inner = [[tuple(Vector(p) - Vector(out(p)) * thick) for p in r] for r in rows]; J, I = len(rows) - 1, len(rows[0]) - 1; f = slot if callable(slot) else (lambda j, i: slot)
    a, b, c = (Vector(p) for p in (rows[0][0], rows[0][1], rows[1][0])); up = (b - a).cross(c - a).dot(Vector(out(rows[0][0]))) > 0
    for R_, k in ((rows, up), (inner, not up)):
        F = [((j * (I + 1) + i, j * (I + 1) + i + 1, (j + 1) * (I + 1) + i + 1, (j + 1) * (I + 1) + i), f(j, i)) for j in range(J) for i in range(I)]
        P.add([p for r in R_ for p in r], [q if k else q[::-1] for q, _ in F], [c_ for _, c_ in F], True)
    edge = [(rows[j], inner[j]) for j in (0, J)] + [([r[i] for r in rows], [r[i] for r in inner]) for i in (0, I)]
    for o, n in edge:
        for k in range(len(o) - 1): P.add([o[k], o[k + 1], n[k + 1], n[k]], [(0, 1, 2, 3), (3, 2, 1, 0)], f(0, 0), False)
def decal(P, txt, size, at, side, slot, lift=.002):
    """Lettering on a flank: side +1 / -1 (x), at = (x, y, z of the text centre)."""
    V, F = letters(txt, size); w = max(v[0] for v in V); P.add([(at[0] + side * lift, at[1] + y, at[2] - side * (x - w / 2)) for x, y in V], F, slot + ('' if slot.endswith('!') else '!'), False)
def face(P, txt, size, at, front, slot):
    V, F = letters(txt, size); w = max(v[0] for v in V); k = 1 if front else -1; P.add([(at[0] + k * (x - w / 2), at[1] + y, at[2] + k * .002) for x, y in V], F, slot + '!', False)
def lamp(P, x, y, z, r, L, front=True, col=CLEAR):
    k = 1 if front else -1; P.box((r * 2.3, r * 2.3, r * .9), (x, y, z - k * r * .3), DARK, BV(L, r * .3), 2); P.cyl(r, r * .96, .012, (x, y, z + k * r * .14 - .006), col, S(L, 14, 8, 6), 'z')
def hose(P, pts, L, r=.011):
    if L == 0: P.tube(pts, r, GRIP, 6)
def bolts(P, at, r, n, L, ax='x', size=.012):
    if L == 0:
        for k in range(n): a = 2 * math.pi * k / n; d = (0, math.cos(a) * r, math.sin(a) * r) if ax == 'x' else (math.cos(a) * r, math.sin(a) * r, 0); P.cyl(size, size, .014, tuple(p + q for p, q in zip(at, d)), CH, 6, ax)
def seat(P, x, y, z, L):
    """Suspension seat; y = where the hips rest."""
    b = BV(L, .045); P.box((.50, .13, .48), (x, y - .07, z + .02), SEATC, b, 2); P.box((.46, .58, .12), (x, y + .24, z - .255), SEATC, b, 2, rot=R(-.13))
    if L < 2:
        P.box((.28, .17, .10), (x, y + .62, z - .315), SEATC, BV(L, .035), 2, rot=R(-.13)); P.box((.34, .16, .30), (x, y - .21, z), GRIP, BV(L, .01)); P.box((.42, .04, .40), (x, y - .31, z), CAST)
        for s in (-1, 1): P.box((.07, .05, .30), (x + s * .29, y + .14, z + .02), GRIP, BV(L, .015)); bar(P, (x + s * .29, y + .12, z - .10), (x + s * .25, y + .02, z - .22), .013, DARK, 5)
        for k in range(3): P.box((.40, .012, .015), (x, y + .08 + k * .13, z - .19 - k * .017), '#3c3f43@fabric')
def wheel(P, x, y, z, tilt, base, L):
    """Steering wheel with column down to base."""
    n = S(L, 26, 12, 8); u, v = Vector((1, 0, 0)), Vector((0, math.sin(tilt), -math.cos(tilt))); c = Vector((x, y, z)); r = .185
    P.tube([tuple(c + u * r * math.cos(a) + v * r * math.sin(a)) for a in [2 * math.pi * k / n for k in range(n)]], .015, GRIP, S(L, 8, 5, 4), closed=True)
    for a in (.3, math.pi - .3, 1.5 * math.pi): bar(P, tuple(c), tuple(c + u * r * math.cos(a) + v * r * math.sin(a)), .010, DARK, 5)
    P.sphere(.035, tuple(c), DARK, S(L, 10, 6, 5), S(L, 6, 4, 3)); bar(P, tuple(c), base, .028, GRIP, S(L, 10, 6, 5))
def beacon(P, x, y, z, L):
    n = S(L, 16, 8, 6); P.cyl(.065, .07, .03, (x, y, z), DARK, n); P.lathe([(.055, 0), (.055, .08), (.038, .11), (0, .115)], (x, y + .03, z), AMB, n)
def mirror(P, a, b, s, L):
    """Arm from a to b with a tall mirror head hanging at b, looking back."""
    P.tube([a, (b[0], a[1] + .02, b[2]), b], .012, DARK, S(L, 7, 5, 4)); P.box((.17, .28, .05), (b[0], b[1] - .10, b[2]), DARK, BV(L, .022), 2); P.box((.145, .25, .004), (b[0], b[1] - .10, b[2] - .027), '#9fb2bc@glass')


# ---- tractor -------------------------------------------------------------------------------------------------
RZ, FZ, RR, FR = -1.375, 1.375, .78, .48
def screen(y, k=0): return .655 if y < 1.62 else .655 + .075 * smooth(1.62, 1.95, y) - .06 * smooth(2.2, 2.66, y)   # half width of the cab at a height
PIL = dict(a=[(1.14, .16), (1.62, .15), (2.0, .10), (2.62, -.02)], b=[(1.55, -.56), (2.0, -.56), (2.62, -.56)], c=[(1.62, -1.44), (2.0, -1.45), (2.62, -1.40)])
def pillar(P, k, s, L, r=.034):
    pts = PIL[k]; n = S(L, 9, 5, 2); q = []
    for i in range(n + 1): y = lerp(pts[0][0], pts[-1][0], i / n); j = max(i_ for i_ in range(len(pts) - 1) if pts[i_][0] <= y + 1e-6); a, b = pts[j], pts[j + 1]; q.append((s * screen(y), y, lerp(a[1], b[1], (y - a[0]) / (b[0] - a[0]))))
    P.tube(q, [(r, r * 1.25)] * len(q), DARK, S(L, 10, 6, 4)); return q
def zat(k, y): pts = PIL[k]; y = max(pts[0][0], min(pts[-1][0], y)); j = max(i for i in range(len(pts) - 1) if pts[i][0] <= y + 1e-6); a, b = pts[j], pts[j + 1]; return lerp(a[1], b[1], (y - a[0]) / (b[0] - a[0]))

def tractor(L):
    P = Part(); n = S(L, 12, 7, 5); hi = L == 0; b = BV(L, .02)
    # Bonnet: one rounded skin, sloping to the nose.
    st = [(.14, .43, .98, 1.745, 5), (.5, .43, .98, 1.735, 5), (1.0, .42, .98, 1.70, 5), (1.45, .41, .98, 1.645, 4.6), (1.75, .395, .98, 1.585, 4.2), (1.92, .375, .99, 1.52, 3.8), (2.0, .34, 1.02, 1.45, 3.4), (2.03, .29, 1.07, 1.38, 3.0)]
    hull(P, st, C, S(L, 40, 20, 10))
    # Nose: black grille with bars, lamp surrounds, badge; louvres and stripe on the flanks.
    P.box((.60, .34, .05), (0, 1.17, 2.020), BLACK, BV(L, .05), 3)
    if L < 2:
        for k in range(S(L, 9, 5)): P.box((.54, .012, .016), (0, 1.035 + k * (.275 / S(L, 8, 4)), 2.048), '#5b5f63@paintedmetal', BV(L, .004))
        P.box((.020, .30, .02), (0, 1.17, 2.052), CH, BV(L, .004)); P.lathe([(.052, 0), (.052, .010), (.040, .014), (0, .012)], (0, 1.392, 2.022), [CH, CH, 'paint@carpaint'], S(L, 20, 10), 'z', caps=False)
        for s in (-1, 1):
            P.box((.012, .30, .86), (s * .432, 1.24, .66), BLACK, BV(L, .004))
            for k in range(S(L, 13, 6)): P.box((.016, .26, .022), (s * .438, 1.24, .28 + k * (.76 / S(L, 12, 5))), '#43474b@paintedmetal', rot=R(s * .5, 'Y'))
            P.box((.010, .020, 1.60), (s * .430, 1.53, .98), WHITE); decal(P, 'BRUMBY 90', .115, (s * .432, 1.555, .72), s, WHITE)
            P.box((.010, .012, 1.72), (s * .431, 1.06, .96), BLACK); [P.box((.018, .05, .03), (s * .436, 1.02, z), CH, b) for z in (.40, 1.55)]
    if L < 2:
        for s in (-1, 1): P.box((.20, .135, .05), (s * .205, 1.442, 1.972), BLACK, BV(L, .035), 3, rot=R(-.30)); P.box((.155, .095, .03), (s * .205, 1.444, 1.992), CH, BV(L, .012), rot=R(-.30)); P.sphere(.024, (s * .205, 1.445, 2.006), CLEAR, 10, 6)
    # Engine and gearbox: block, sump, ribs, filters, pulleys, manifold.
    P.box((.44, .44, 1.30), (0, .78, .95), CAST, BV(L, .03)); P.box((.34, .14, 1.0), (0, .53, .95), '#2f3336@paintedmetal', BV(L, .04)); P.box((.66, .50, 1.75), (0, .86, -.95), CAST, BV(L, .06)); P.box((.52, .60, .62), (0, .80, -.02), '#474c50@paintedmetal', BV(L, .05))
    if L < 2:
        for s in (-1, 1):
            for k in range(6): P.box((.03, .30, .026), (s * .232, .78, .48 + k * .18), '#474c50@paintedmetal')
            P.cyl(.055, .055, .17, (s * .29, .60, .62), '#c9a23a@paintedmetal' if s > 0 else WHITE, n); P.cyl(.05, .05, .15, (s * .29, .60, .82), DARK, n)
        for y, r in ((.66, .10), (.90, .08)): P.cyl(r, r, .05, (0, y, 1.595), STEEL, S(L, 18, 9), 'z')
        P.cyl(.06, .06, .14, (.24, .92, 1.45), CH, n, 'z'); P.box((.70, .30, .03), (0, .80, 1.80), BLACK); hose(P, [(-.2, .7, 1.5), (-.32, .62, 1.2), (-.30, .66, .6), (-.34, .9, .1)], L, .016); hose(P, [(.2, .9, 1.4), (.34, .84, 1.1), (.33, .8, .5), (.34, 1.0, .1)], L, .013)
    # Front frame rails, weights with grab slots, axle on a pivot, king pins, track rod, rams.
    for s in (-1, 1): P.box((.07, .16, 1.15), (s * .29, .86, 1.45), CAST, b)
    P.box((.66, .16, .10), (0, .82, 2.02), CAST, b)
    for k in range(S(L, 9, 9, 1)): x = 0 if L == 2 else (k - 4) * .068; P.prism([(2.07, .60), (2.23, .60), (2.24, .70), (2.24, .90), (2.18, .96), (2.07, .96)], x - (.30 if L == 2 else .030), x + (.30 if L == 2 else .030), C if k in (0, 8) else CAST, 'x', BV(L, .010))
    bar(P, (-.32, .885, 2.16), (.32, .885, 2.16), .014, CH, 6)
    P.prism([(-.86, .44), (-.80, .54), (-.25, .60), (.25, .60), (.80, .54), (.86, .44), (.70, .40), (.2, .44), (-.2, .44), (-.70, .40)][::-1], FZ - .085, FZ + .085, CAST, 'z', BV(L, .02)); P.cyl(.085, .085, .30, (0, .52, FZ - .15), STEEL, n, 'z')
    for s in (-1, 1):
        P.cyl(.055, .055, .30, (s * .70, .36, FZ), STEEL, n); P.cyl(.13, .11, .16, (s * .72 - .08, FR, FZ), CAST, S(L, 16, 9, 6), 'x'); bar(P, (s * .70, .44, FZ - .02), (s * .62, .44, FZ - .20), .024, DARK, 6)
        bar(P, (s * .10, .47, FZ - .19), (s * .36, .455, FZ - .20), .034, CAST, n); bar(P, (s * .36, .455, FZ - .20), (s * .62, .44, FZ - .20), .016, CH, n)
        # Front mudguards on their stays.
        A = [lerp(.35, 2.55, k / S(L, 14, 8, 4)) for k in range(S(L, 14, 8, 4) + 1)]
        rows = [[(s * x, FR + math.sin(a) * (.575 - .03 * (abs(x - .95) / .22) ** 2), FZ + math.cos(a) * (.575 - .03 * (abs(x - .95) / .22) ** 2)) for x in [lerp(.73, 1.17, i / S(L, 6, 3, 1)) for i in range(S(L, 6, 3, 1) + 1)]] for a in A]
        sheet(P, rows, DARK, .012, lambda p: Vector((0, p[1] - FR, p[2] - FZ)).normalized()); P.tube([(s * .60, .62, FZ - .02), (s * .66, .95, FZ - .02), (s * .80, 1.06, FZ - .02)], .018, DARK, 6)
    # Rear axle, drop boxes, hubs.
    P.cyl(.17, .17, 1.30, (-.65, RR, RZ), CAST, S(L, 20, 10, 7), 'x'); P.cyl(.28, .28, .66, (-.33, RR, RZ), CAST, S(L, 22, 11, 7), 'x'); [P.cyl(.25, .25, .05, (s * .68 - .025, RR, RZ), CAST, S(L, 20, 10, 7), 'x') for s in (-1, 1)]; [bolts(P, (s * .335 - .007, RR, RZ), .23, 10, L) for s in (-1, 1)]
    # Rear mudguards: rolled sheet over the tyre with a skirt inside and a lip outside.
    for s in (-1, 1):
        A = [lerp(.16, math.pi - .28, k / S(L, 22, 11, 5)) for k in range(S(L, 22, 11, 5) + 1)]; X = [(.655, 0), (.70, .012), (.90, .02), (1.10, .018), (1.20, .006), (1.235, -.03)] if L < 2 else [(.655, 0), (1.235, 0)]
        rows = [[(s * x, RR + math.sin(a) * (.885 + d), RZ + math.cos(a) * (.885 + d)) for x, d in X] for a in A]; sheet(P, rows, C, .014, lambda p: Vector((0, p[1] - RR, p[2] - RZ)).normalized())
        side = [[(s * .655, RR + math.sin(a) * r, RZ + math.cos(a) * r) for r in (.60, .885)] for a in A]; sheet(P, side, C, .012, lambda p: Vector((s, 0, 0)))
        if L < 2: P.box((.14, .055, .03), (s * 1.09, 1.42, RZ - .66), '#1b1c1e@plain', b); P.box((.065, .042, .02), (s * 1.055, 1.42, RZ - .678), RED); P.box((.065, .042, .02), (s * 1.125, 1.42, RZ - .678), AMB); P.box((.10, .05, .03), (s * 1.10, 1.50, RZ + .60), AMB, b)
    # Fuel tank one side, battery and tool box the other; steps bolted to them.
    P.prism([(-.30, .52), (.62, .52), (.70, .60), (.70, .90), (-.38, .90), (-.38, .60)], .34, .60, '#1d1f21@plain', 'x', BV(L, .04)); P.box((.26, .36, .70), (-.47, .72, .22), DARK, BV(L, .03))
    if L < 2: P.cyl(.045, .045, .05, (.50, .90, .50), CH, n); [P.box((.27, .02, .02), (-.47, y, .575), STEEL) for y in (.64, .80)]; P.box((.02, .05, .10), (-.605, .78, .22), CH, b)
    for s in (-1, 1):
        for z in (-.42, .02): P.box((.026, .66, .05), (s * .70, .74, z), DARK, b); P.box((.12, .05, .04), (s * .645, 1.02, z), DARK)
        for y, x in ((.45, .74), (.70, .72), (.94, .70)): P.box((.20, .030, .42), (s * x, y, -.20), STEEL, BV(L, .008)); [P.box((.018, .012, .38), (s * (x - .07 + k * .035), y + .02, -.20), '#6b6f70@steel') for k in range(5)] if hi else None
        bar(P, (s * .685, 1.16, .17), (s * .72, 1.85, .16), .013, YEL, 6)
    # Cab: floor, bulkhead, dash cowl, pillars, sills, rear wall.
    P.box((1.28, .06, 1.62), (0, 1.13, -.64), DARK, b); P.box((1.24, .44, .06), (0, 1.35, .12), DARK, b); P.box((1.26, .50, .05), (0, 1.38, -1.43), DARK, b)
    hull(P, [(-.16, .19, 1.45, 1.80, 4), (.02, .24, 1.35, 1.86, 4), (.16, .28, 1.30, 1.76, 4)], '#2b2d30@plain', S(L, 20, 12, 8)); P.box((.26, .13, .012), (0, 1.745, -.166), '#101113@glass', b, rot=R(.35))
    if L < 2: [P.cyl(.034, .034, .006, (x, 1.75, -.178), '#dfe6e8@glass', S(L, 14, 8), 'z', rot=R(.35)) for x in (-.075, 0, .075)]
    for s in (-1, 1):
        for k in 'abc': pillar(P, k, s, L, .034 if k != 'b' else .026)
        zs = [zat('a', 1.58), -.56, -1.44]; P.tube([(s * .655, 1.56, zs[0]), (s * .655, 1.58, zs[1]), (s * .655, 1.62, zs[2])], .024, DARK, S(L, 8, 5, 4)); P.box((.03, .42, .62), (s * .655, 1.36, -1.10), C, b)
        P.box((.028, .05, .72), (s * .655, 1.165, -.20), C, b)
        if L < 2: P.box((.03, .035, .13), (s * .705, 1.66, -.47), CH, b); [P.box((.03, .07, .045), (s * (screen(y) + .012), y, zat('a', y) - .01), DARK, b) for y in (1.55, 2.35)]
    # Roof: crowned skin with an overhang, gutter, vents, hatch line and lamps.
    hull_roof = [(.40, .56, 2.66, 2.735, 4), (.36, .70, 2.645, 2.775, 5), (.15, .765, 2.64, 2.82, 6), (-.45, .785, 2.64, 2.85, 6), (-1.15, .785, 2.64, 2.835, 6), (-1.52, .75, 2.645, 2.79, 5), (-1.62, .64, 2.66, 2.745, 4)]
    hull(P, hull_roof, '#ece8de@carpaint', S(L, 36, 18, 10)); P.box((1.34, .03, 1.72), (0, 2.632, -.62), '#cfccc4@fabric', b)
    if L < 2:
        P.box((1.54, .022, 1.70), (0, 2.715, -.60), DARK, BV(L, .010)); P.box((.52, .02, .44), (0, 2.850, -.55), '#d9d5ca@carpaint', BV(L, .008), 2)
        for x in (-.52, -.26, .26, .52): lamp(P, x, 2.705, .405, .055, L)
        for x in (-.50, .50): lamp(P, x, 2.705, -1.625, .055, L, False)
        beacon(P, .52, 2.835, -1.15, L); bar(P, (-.55, 2.82, -1.2), (-.62, 3.12, -1.42), .005, DARK, 4)
        for s in (-1, 1): mirror(P, (s * .70, 2.50, .06), (s * 1.02, 2.36, .22), s, L)
        P.tube([(.10, 1.66, .168), (.05, 1.95, .150), (-.04, 2.24, .085)], .007, BLACK, 5); P.box((.012, .44, .016), (-.02, 2.18, .10), BLACK, rot=R(-.18))
    # Inside: seat, wheel, levers, pedals, console, screen.
    seat(P, 0, 1.62, -.65, L); wheel(P, 0, 1.94, -.20, .62, (0, 1.66, -.04), L)
    if L < 2:
        P.box((.20, .30, .62), (-.45, 1.50, -.66), '#3a3d41@plain', BV(L, .04), 2); P.box((.14, .10, .02), (-.40, 1.96, -.22), '#141618@glass', b, rot=R(.2)); bar(P, (-.42, 1.65, -.42), (-.40, 1.92, -.23), .010, DARK, 5)
        for k, col in enumerate(('#c8322a', '#e2b33a', '#2f6fc0', '#1b1c1e')): bar(P, (-.51 + k * .035, 1.64, -.52), (-.51 + k * .035, 1.76, -.49), .005, CH, 5); P.sphere(.016, (-.51 + k * .035, 1.77, -.488), col + '@plain', 8, 5)
        for x in (-.20, .12, .22): P.box((.075, .10, .014), (x, 1.24, .02), GRIP, b, rot=R(-.5)); bar(P, (x, 1.28, .03), (x, 1.42, .09), .009, DARK, 5)
        P.cyl(.07, .07, .12, (.42, 1.16, -.35), '#c8322a@paintedmetal', n) if hi else None
    # Exhaust with a slotted heat shield and rain flap; air intake with a pre-cleaner bowl.
    P.cyl(.042, .042, .50, (-.36, 1.60, .92), STEEL, n); P.cyl(.082, .082, .50, (-.36, 1.78, .92), DARK, S(L, 18, 9, 6)); P.tube([(-.36, 2.26, .92), (-.36, 2.52, .92), (-.36, 2.60, .88), (-.36, 2.64, .82)], .038, CH, n)
    if hi: [P.box((.012, .06, .008), (-.36 + .083 * math.sin(a), 1.88 + r * .10, .92 + .083 * math.cos(a)), BLACK, rot=R(a, 'Y')) for r in range(4) for a in [k * math.pi / 5 for k in range(10)]]
    if L < 2: P.cyl(.05, .05, .34, (.30, 1.66, .98), DARK, n); P.lathe([(.055, 0), (.10, .02), (.105, .10), (.09, .15), (.05, .18), (0, .185)], (.30, 1.98, .98), [DARK, '#5a5e62@glass', '#5a5e62@glass', DARK, DARK], S(L, 18, 9))
    # Back end: three-point linkage, lift arms, top link, drawbar, power take-off, couplers, plate.
    for s in (-1, 1):
        beam(P, (s * .24, .56, -1.72), (s * .40, .44, -2.12), .035, .075, CAST, b); P.cyl(.040, .040, .05, (s * .40 - .025, .44, -2.14), STEEL, n, 'x'); beam(P, (s * .22, 1.10, -1.72), (s * .30, 1.02, -2.02), .05, .07, CAST, b); bar(P, (s * .30, 1.02, -2.02), (s * .34, .49, -1.99), .016, STEEL, n); P.cyl(.026, .026, .16, (s * .315, .66, -2.005), DARK, n)
    if L < 2:
        bar(P, (0, .98, -1.80), (0, .90, -2.12), .022, STEEL, n); P.cyl(.032, .032, .18, (0, .86, -1.98), YEL, n, rot=R(1.4)); P.box((.09, .05, .62), (0, .40, -1.86), CAST, b); P.box((.10, .11, .05), (0, .44, -2.14), CAST, b); P.cyl(.016, .016, .16, (0, .37, -2.12), CH, 8)
        P.prism([(-.15, .60), (.15, .60), (.15, .78), (.10, .84), (-.10, .84), (-.15, .78)], -1.90, -1.80, YEL, 'z', BV(L, .012)); P.cyl(.024, .024, .13, (0, .70, -1.98), CH, 10, 'z')
        P.box((.22, .16, .06), (.30, 1.20, -1.47), CAST, b); [P.cyl(.017, .017, .05, (.23 + (k % 3) * .07, 1.16 + (k // 3) * .07, -1.545), ('#c8322a@paintedmetal', '#2f6fc0@paintedmetal', CH)[k % 3], 8, 'z') for k in range(6)]
        P.box((.34, .12, .012), (-.10, 1.36, -1.462), WHITE, b); face(P, 'GUM 90', .06, (-.10, 1.335, -1.469), False, '#26282b@plain')
    return P
def quad(P, a, b, c, d, slot='pane@glass'): P.add([a, b, c, d], [(0, 1, 2, 3), (3, 2, 1, 0)], slot, False)
def tractorglass(L):
    P = Part(); Y = [1.60, 1.75, 1.95, 2.2, 2.62] if L < 2 else [1.60, 1.95, 2.62]; q = lambda k, y, s, i=.004: (s * (screen(y) - i), y, zat(k, y))
    for y0, y1 in zip(Y, Y[1:]):
        for s in (-1, 1): quad(P, q('a', y0, s), q('b', y0, s), q('b', y1, s), q('a', y1, s)); quad(P, q('b', y0, s), q('c', max(y0, 1.62), s), q('c', y1, s), q('b', y1, s))
        quad(P, q('a', y0, -1), q('a', y0, 1), q('a', y1, 1), q('a', y1, -1)); quad(P, q('c', max(y0, 1.62), -1), q('c', max(y0, 1.62), 1), q('c', y1, 1), q('c', y1, -1))
    for s in (-1, 1): quad(P, (s * .652, 1.20, .14), (s * .652, 1.20, -.54), (s * .652, 1.58, -.56), (s * .652, 1.58, .15))   # lower door glass
    return P


# ---- harvester -----------------------------------------------------------------------------------------------
def harvester(L):
    P = Part(); n = S(L, 12, 7, 5); hi = L == 0; b = BV(L, .02); W = WHITE
    hw = 1.36
    # Main body: sculpted sides (section across x, lofted front to back), rounded tail.
    top = lambda z: 3.02 if z > -1.9 else lerp(3.02, 2.62, smooth(-1.9, -2.95, z)); low = lambda z: 1.02 if z > -2.0 else lerp(1.02, 1.36, smooth(-2.0, -3.0, z))
    st = [(.92, hw - .04, low(.92), top(.92), 9)] + [(z, hw, low(z), top(z), 10) for z in (.86, .2, -.6, -1.4, -2.0, -2.4)] + [(-2.72, hw - .04, low(-2.72), top(-2.72), 8), (-2.93, hw - .14, low(-2.93) + .05, top(-2.93) - .06, 6), (-3.0, hw - .30, low(-3) + .16, top(-3) - .18, 5)]
    hull(P, st, C, S(L, 48, 24, 12)); P.box((1.8, .46, 4.6), (0, .90, -.10), CAST, BV(L, .05))
    for s in (-1, 1):
        x = s * (hw + .012)
        for z0, z1, y0, y1 in ((-2.42, -1.24, 1.30, 2.86), (-1.18, -.12, 1.16, 2.86), (-.06, .82, 1.16, 2.86)): P.box((.030, y1 - y0, z1 - z0), (x, (y0 + y1) / 2, (z0 + z1) / 2), C, BV(L, .05), 3); P.box((.05, .05, .13), (x + s * .012, y0 + .18, z1 - .14), BLACK, b) if L < 2 else None
        P.prism([(-2.40, 2.06), (.80, 2.32), (.80, 2.44), (-2.40, 2.34)], x + s * .017 - .003, x + s * .017 + .003, W, 'x'); decal(P, 'REDBANK 850', .20, (x + s * .020, 2.50, -.70), s, W) if L < 2 else None
        P.box((.02, .52, .86), (x + s * .010, 1.60, -1.84), BLACK, BV(L, .02))
        if L < 2: [P.box((.03, .020, .80), (x + s * .020, 1.39 + k * (.42 / S(L, 9, 5)), -1.84), '#53575b@paintedmetal', rot=R(s * .5, 'Z')) for k in range(S(L, 10, 6))]; P.box((.02, .30, .78), (x + s * .010, 1.42, -.64), BLACK, b); [P.box((.03, .020, .72), (x + s * .020, 1.31 + k * .055, -.64), '#53575b@paintedmetal', rot=R(s * .5, 'Z')) for k in range(5)]
        if hi: P.lathe([(.23, 0), (.25, .012), (.23, .024), (.20, .008), (0, .008)], (x + s * .012, 1.62, .38), [DARK, DARK, DARK, BLACK], 26, 'x', caps=False, rot=None if s > 0 else R(math.pi, 'Y')); [P.box((.012, .40, .016), (x + s * .026, 1.62, .38), '#6b6f70@steel', rot=R(k * math.pi / 4)) for k in range(4)]
        P.box((.07, .16, .07), (s * 1.30, 1.10, -2.52), AMB, b); P.box((.012, .05, .16), (x + s * .012, 1.22, .3), AMB)
    # Grain tank: flared extensions round an open top, wheat heaped inside.
    zt0, zt1, e = -1.52, .66, .20; base = [(-1.26, zt1), (1.26, zt1), (1.26, zt0), (-1.26, zt0)]; topq = [(-1.26 - e, zt1 + e), (1.26 + e, zt1 + e), (1.26 + e, zt0 - e), (-1.26 - e, zt0 - e)]
    for k in range(4):
        (x0, z0), (x1, z1), (u0, w0), (u1, w1) = base[k], base[(k + 1) % 4], topq[k], topq[(k + 1) % 4]; q = [(x0, 2.98, z0), (x1, 2.98, z1), (u1, 3.40, w1), (u0, 3.40, w0)]
        P.add(q, [(0, 1, 2, 3)], DARK, False); P.add([(x * .985, y, z * .985 + (.0)) for x, y, z in q], [(3, 2, 1, 0)], '#4a4d50@paintedmetal', False); bar(P, q[3], q[2], .020, YEL if L < 2 else DARK, S(L, 8, 5, 4)); bar(P, q[0], q[3], .016, DARK, S(L, 7, 5, 4))
    g = S(L, 14, 8, 3); rng = random.Random(3); P.grid([[(lerp(-1.36, 1.36, i / g), 3.10 + .26 * (1 - abs(lerp(-1, 1, i / g)) ** 1.6) * (1 - abs(lerp(-1, 1, j / g)) ** 1.6) + (rng.uniform(-.012, .012) if L < 2 else 0), lerp(zt0 - .1, zt1 + .1, j / g)) for i in range(g + 1)] for j in range(g + 1)], '#d9ae4e@soil', True, False)
    # Unloading auger: elbow on the left shoulder, tube folded back along the side, rubber spout.
    P.tube([(1.20, 2.55, .52), (1.22, 3.10, .52), (1.36, 3.30, .46), (1.52, 3.34, .26), (1.56, 3.34, -.10)], .155, C, S(L, 18, 9, 6)); P.cyl(.150, .150, 2.55, (1.56, 3.34, -2.62), C, S(L, 18, 9, 6), 'z'); P.tube([(1.56, 3.34, -2.60), (1.56, 3.30, -2.78), (1.56, 3.14, -2.90), (1.56, 2.96, -2.93)], [.155, .16, .165, .17], GRIP, S(L, 16, 9, 6)); [P.cyl(.172, .172, .045, (1.56, 3.34, z), DARK, S(L, 18, 9, 6), 'z') for z in (-.14, -1.3, -2.58)]; P.box((.30, .20, .10), (1.44, 3.10, -2.2), DARK, b)
    # Engine deck: raised cover, screens, exhaust, rails, ladder down the tail.
    hull(P, [(-1.76, 1.02, 2.92, 3.22, 7), (-2.30, 1.0, 2.84, 3.18, 7), (-2.62, .92, 2.74, 3.02, 6)], DARK, S(L, 32, 16, 10))
    if L < 2:
        for k in range(S(L, 9, 5)): P.box((1.55, .016, .024), (0, 3.215 - k * (.024 if hi else .04), -1.86 - k * (.07 if hi else .13)), '#5a5e62@paintedmetal')
        P.cyl(.075, .075, .34, (-.80, 3.10, -2.0), DARK, n); P.tube([(-.80, 3.44, -2.0), (-.80, 3.62, -2.0), (-.80, 3.68, -2.07)], .06, CH, n)
        for s in (-1, 1): P.tube([(s * .52, 2.72, -2.90), (s * .52, 3.12, -2.90), (s * .52, 3.26, -2.72), (s * .52, 3.20, -2.40)], .018, YEL, 7)
        bar(P, (-.52, 3.22, -2.80), (.52, 3.22, -2.80), .018, YEL, 6)
    # Tail: hood, straw chopper with knives and spreader vanes, lamps, plate, ladder, tow eye.
    P.box((1.5, .86, .04), (0, 2.02, -3.005), C, BV(L, .06), 3); P.box((1.30, .30, .03), (0, 2.22, -3.022), BLACK, BV(L, .02)); [P.box((1.24, .018, .02), (0, 2.10 + k * .06, -3.040), '#53575b@paintedmetal') for k in range(5)] if L < 2 else None
    face(P, '850', .22, (0, 1.72, -3.028), False, W) if L < 2 else None
    hull(P, [(-2.02, .98, .82, 1.36, 6), (-2.50, 1.0, .74, 1.34, 6), (-2.88, 1.02, .70, 1.16, 6)], CAST, S(L, 28, 14, 8)); P.prism([(-2.80, 1.10), (-3.20, .84), (-3.20, .78), (-2.80, .92)], -1.04, 1.04, DARK, 'x', BV(L, .01))
    if L < 2:
        for k in range(S(L, 11, 7)): x = lerp(-.94, .94, k / (S(L, 11, 7) - 1)); P.prism([(-2.82, .92), (-3.16, .80), (-3.16, .64), (-2.86, .70)], x - .006 + 0, x + .006, STEEL, 'x')
        for s in (-1, 1):
            P.box((.13, .30, .035), (s * 1.02, 2.02, -3.0), '#1b1c1e@plain', b); P.box((.10, .13, .02), (s * 1.02, 2.09, -3.022), RED, b); P.box((.10, .10, .02), (s * 1.02, 1.95, -3.022), AMB, b); P.prism([(-.10, 0), (.10, 0), (0, .17)], -.004, .004, RED, 'z', m=move(s * .78, 1.42, -2.99) @ turn(0))
            lamp(P, s * .72, 2.62, -2.90, .06, L, False)
        P.box((.40, .13, .012), (.10, 1.50, -3.03), W, b); face(P, 'RED 850', .065, (.10, 1.475, -3.037), False, DARK)
        for s in (-1, 1): bar(P, (s * .20 - .55, 1.10, -3.15), (s * .20 - .55, 2.86, -3.09), .016, STEEL, 6); [bar(P, (s * .20 - .55, y, -3.12), (s * .20 - .55, y, z), .013, STEEL, 6) for y, z in ((1.42, -2.96), (2.60, -2.86))]
        for k in range(6): P.box((.40, .024, .06), (-.55, 1.20 + k * .28, -3.147 + k * .0095), STEEL, b)
        P.box((.10, .10, .12), (0, .62, -2.42), CAST, b)
    # Axles and drives.
    P.cyl(.20, .20, 1.9, (-.95, .92, 1.65), CAST, S(L, 20, 10, 6), 'x'); [P.cyl(.30, .30, .10, (s * .90 - .05, .92, 1.65), CAST, S(L, 20, 10, 6), 'x') for s in (-1, 1)]; P.box((1.9, .20, .20), (0, .66, -1.65), CAST, BV(L, .03)); [P.cyl(.13, .13, .12, (s * .93 - .06, .65, -1.65), STEEL, n, 'x') for s in (-1, 1)]; [P.box((.24, .5, .3), (s * .6, .9, 1.65), CAST, b) for s in (-1, 1)]; P.box((.3, .34, .3), (0, .86, -1.65), CAST, b)
    # Cab: floor, corner posts, roof with visor and lamps, bulkhead.
    P.box((2.30, .16, 1.72), (0, 2.06, 1.62), DARK, BV(L, .04)); P.box((2.26, .10, 1.66), (0, 2.18, 1.62), C, BV(L, .03)); P.box((2.18, 1.26, .06), (0, 2.85, .82), DARK, b)
    for s in (-1, 1): P.tube([(s * 1.07, 2.20, 2.46), (s * 1.10, 2.80, 2.56), (s * 1.08, 3.46, 2.48)], [(.036, .05)] * 3, DARK, S(L, 10, 6, 4)); beam(P, (s * 1.10, 2.2, 1.50), (s * 1.10, 3.46, 1.50), .05, .06, DARK, b); beam(P, (s * 1.10, 2.2, .86), (s * 1.10, 3.46, .86), .07, .08, DARK, b); P.box((.04, .06, 1.62), (s * 1.10, 2.26, 1.66), DARK, b)
    hull(P, [(2.92, 1.02, 3.48, 3.60, 5), (2.84, 1.18, 3.46, 3.67, 6), (2.5, 1.26, 3.45, 3.72, 7), (1.6, 1.27, 3.45, 3.74, 7), (.78, 1.24, 3.45, 3.70, 7), (.66, 1.12, 3.47, 3.64, 5)], C, S(L, 40, 20, 10)); P.box((2.1, .03, 1.7), (0, 3.44, 1.66), '#cfccc4@fabric')
    seat(P, 0, 2.34, 1.15, L); wheel(P, 0, 2.66, 1.60, .62, (0, 2.24, 1.84), L); P.box((.34, .26, .16), (0, 2.42, 1.92), '#2b2d30@plain', BV(L, .04), 2)
    if L < 2:
        for x in (-.92, -.62, .62, .92): lamp(P, x, 3.55, 2.90, .062, L)
        for s in (-1, 1): beacon(P, s * .95, 3.70, 1.0, L); mirror(P, (s * 1.10, 3.30, 2.55), (s * 1.52, 3.16, 2.74), s, L)
        P.box((.24, .44, .60), (-.46, 2.44, 1.20), '#3a3d41@plain', BV(L, .04), 2); P.sphere(.032, (-.42, 2.78, 1.40), GRIP, 9, 6); bar(P, (-.42, 2.64, 1.38), (-.42, 2.77, 1.40), .010, CH, 5); P.box((.24, .17, .025), (-.56, 2.86, 1.82), '#141618@glass', b, rot=R(-.4, 'Y')); bar(P, (-.56, 2.24, 1.86), (-.56, 2.80, 1.84), .014, DARK, 5); P.tube([(.35, 2.24, 2.47), (.35, 2.30, 2.56), (.15, 2.60, 2.61), (-.05, 2.92, 2.60)], .010, BLACK, 5)
        # Platform, gate rails and boarding ladder on the left.
        P.box((.46, .05, 1.20), (1.36, 2.10, 1.50), STEEL, b); [P.box((.42, .010, .02), (1.36, 2.13, 1.00 + k * .10), '#6b6f70@steel') for k in range(11)] if hi else None
        for z in (.94, 2.06): P.tube([(1.56, 2.12, z), (1.56, 3.00, z), (1.52, 3.06, z)], .017, YEL, 6)
        for y in (2.55, 3.02): bar(P, (1.56, y, .94), (1.56, y, 1.30), .015, YEL, 6)
        for z in (1.46, 1.90): bar(P, (1.80, .62, z), (1.58, 2.10, z), .020, YEL, 6); bar(P, (1.58, 2.10, z), (1.56, 2.95, z), .015, YEL, 6)
        for k in range(6): t = (k + .3) / 6; P.box((.13, .028, .42), (lerp(1.80, 1.58, t), lerp(.62, 2.10, t), 1.68), STEEL, b)
        P.cyl(.075, .075, .40, (-1.475, 1.22, .60), '#c8322a@paintedmetal', n); P.box((.05, .06, .20), (-1.40, 1.42, .60), DARK)
    # Feeder house with side plates, lift rams and drive shaft.
    P.prism([(1.10, .98), (1.10, 1.86), (2.62, 1.16), (2.62, .40)], -.64, .64, C, 'x', BV(L, .04)); P.box((1.42, .80, .06), (0, .80, 2.49), CAST, b)
    for s in (-1, 1): bar(P, (s * .52, .62, 1.35), (s * .52, .54, 1.95), .050, CAST, n); bar(P, (s * .52, .54, 1.95), (s * .52, .50, 2.45), .028, CH, n); P.box((.02, .10, 1.1), (s * .655, 1.10, 1.95), DARK, rot=R(.42))
    if L < 2: hose(P, [(.70, 1.9, 1.05), (.78, 1.5, 1.5), (.74, 1.2, 2.2), (.9, 1.0, 2.52)], L, .016); hose(P, [(.70, 1.8, 1.05), (.82, 1.4, 1.55), (.80, 1.1, 2.2), (1.0, .95, 2.52)], L, .013); bar(P, (-.86, .80, 1.7), (-.86, .72, 2.56), .035, YEL, n)
    header(P, L); return P
def header(P, L):
    n = S(L, 12, 7, 5); hi = L == 0; b = BV(L, .015)
    # Trough and back sheet as one bent plate, top tube, ribs.
    prof = [(3.68, .36), (3.30, .34), (3.10, .34), (2.92, .33), (2.70, .37), (2.58, .48), (2.54, .70), (2.54, 1.12)]; rows = [[(x, y, z) for x in (-2.78, -.72, .72, 2.78)] for z, y in prof]
    sheet(P, rows, lambda j, i: C, .016, lambda p: Vector((0, .75 - p[1], 3.15 - p[2])).normalized()); P.box((5.62, .10, .10), (0, 1.13, 2.51), C, BV(L, .02)); P.box((5.62, .09, .09), (0, .42, 2.50), CAST, b)
    if L < 2: [P.box((.05, .72, .06), (x, .78, 2.49), CAST, b) for x in (-2.4, -1.6, -.9, .9, 1.6, 2.4)]
    for s in (-1, 1):   # end plates, crop dividers, reel arms and rams, side lamps
        x = s * 2.80; P.prism([(2.48, .32), (3.70, .32), (3.74, .60), (3.10, 1.10), (2.48, 1.20)], x - .025, x + .025, C, 'x', BV(L, .012)); P.tube([(x, .62, 3.60), (x, .52, 3.95), (x, .36, 4.30), (x, .30, 4.42)], [(.07, .20), (.055, .15), (.03, .06), (.006, .01)], C, S(L, 12, 7, 5)); bar(P, (x, .90, 3.30), (x + s * .06, .60, 4.10), .016, YEL, 6) if L < 2 else None
        beam(P, (s * 2.70, 1.14, 2.54), (s * 2.70, .82, 3.27), .05, .08, DARK, b); bar(P, (s * 2.70, .66, 2.62), (s * 2.70, .96, 2.98), .022, CH, 7)
        P.cyl(.13, .13, .06, (x + s * .055 - .03, .82, 2.72), DARK, S(L, 18, 9, 6), 'x'); P.cyl(.09, .09, .06, (x + s * .055 - .03, .62, 3.16), DARK, S(L, 16, 8, 6), 'x'); P.box((.05, .11, .02), (s * 2.70, 1.24, 2.50), AMB, b)
    # Feeding auger: tube with a real spiral each side, fingers in the middle.
    A = (.62, 2.92); P.cyl(.135, .135, 5.52, (-2.76, A[0], A[1]), STEEL, S(L, 18, 9, 6), 'x')
    if L < 2:
        k = S(L, 150, 60)
        for s in (-1, 1):
            rows = [[(s * lerp(.55, 2.72, i / k), A[0] + math.cos(a) * r, A[1] + math.sin(a) * r) for r in (.13, .245)] for i in range(k + 1) for a in [s * 2 * math.pi * 4.6 * i / k]]
            P.grid(rows, CH, True, False); P.grid(rows, CH, True, True)
        for i in range(S(L, 12, 6)): a = i * 2.4; x = lerp(-.45, .45, i / (S(L, 12, 6) - 1)); bar(P, (x, A[0], A[1]), (x, A[0] + math.cos(a) * .27, A[1] + math.sin(a) * .27), .010, CH, 5)
        # Knife bar: guards and triangular sections.
        P.box((5.56, .03, .05), (0, .365, 3.70), DARK); m = S(L, 72, 30)
        for i in range(m): x = lerp(-2.72, 2.72, (i + .5) / m); w = 2.6 / m; P.prism([(x - w * .28, 3.70), (x + w * .28, 3.70), (x + w * .06, 3.86), (x - w * .06, 3.86)], .355, .378, CAST, 'y'); P.prism([(x - w * .95, 3.70), (x + w * .95, 3.70), (x, 3.80)], .379, .384, CH, 'y')
def harvesterglass(L):
    P = Part(); k = S(L, 6, 4, 2)
    for i in range(k):   # curved windscreen
        y0, y1 = lerp(2.24, 3.46, i / k), lerp(2.24, 3.46, (i + 1) / k); f = lambda y: 2.46 + .10 * math.sin(math.pi * (y - 2.2) / 1.3) + .02 * (y - 2.2); X = [-1.06, -.55, 0, .55, 1.06]; bow = lambda x: .06 * (1 - (x / 1.06) ** 2)
        for x0, x1 in zip(X, X[1:]): quad(P, (x0, y0, f(y0) + bow(x0)), (x1, y0, f(y0) + bow(x1)), (x1, y1, f(y1) + bow(x1)), (x0, y1, f(y1) + bow(x0)))
    for s in (-1, 1): quad(P, (s * 1.10, 2.28, 2.44), (s * 1.10, 2.28, 1.53), (s * 1.10, 3.46, 1.53), (s * 1.10, 3.46, 2.46)); quad(P, (s * 1.10, 2.28, 1.47), (s * 1.10, 2.28, .90), (s * 1.10, 3.46, .90), (s * 1.10, 3.46, 1.47))
    return P
def reel(L):
    """Spinning reel, 5.6 m wide, axis along x: hex spiders, six bats with spring tines."""
    P = Part(); P.cyl(.065, .065, 5.36, (-2.68, 0, 0), DARK, S(L, 14, 7, 5), 'x'); X = (-2.62, -1.31, 0, 1.31, 2.62)
    for k in range(6):
        T = turn(k * math.pi / 3, 'X'); bar(P, (-2.66, .36, 0), (2.66, .36, 0), .024, YEL, S(L, 9, 5, 4), m=T)
        for x in X: beam(P, (x, .05, 0), (x, .35, 0), .035, .05, YEL, 0, m=T); bar(P, (x, .345, .01), (x, .345 * math.cos(math.pi / 3), .345 * math.sin(math.pi / 3)), .009, YEL, 4, m=T) if L < 2 else None
        if L == 0:
            for i in range(30): x = -2.56 + i * .1766; P.tube([(x, .36, 0), (x, .33, -.05), (x, .24, -.09), (x, .15, -.10)], .0055, CH, 4, m=T)
    return P


def lampset(kind, L):
    P = Part()
    for s in (-1, 1):
        if kind == 'tractor': P.box((.17, .108, .05), (s * .205, 1.450, 2.002), 'lamp@glass', BV(L, .024), 3, rot=R(-.30))
        if kind == 'harvester': P.box((.24, .10, .05), (s * .30, 3.555, 2.915), 'lamp@glass', BV(L, .02), 2); P.box((.20, .11, .04), (s * .84, 2.12, 2.485), 'lamp@glass', BV(L, .02), 2)
        if kind == 'forklift': P.cyl(.070, .070, .045, (s * .55, 2.27, .74), 'lamp@glass', S(L, 18, 9), 'z')
    return P


# ---- forklift ------------------------------------------------------------------------------------------------
def forklift(L):
    P = Part(); n = S(L, 12, 7, 5); hi = L == 0; b = BV(L, .015)
    # Body: seat deck over the engine, footwell, front cowl, wheel arches, heavy counterweight.
    P.prism([(-1.12, .30), (.92, .30), (.98, .52), (.86, .80), (.70, .84), (.46, .60), (.16, .58), (.06, .70), (-.02, 1.08), (-.14, 1.14), (-.98, 1.17), (-1.12, 1.10)], -.60, .60, C, 'x', BV(L, .05), 3)
    hull(P, [(-.92, .70, .30, 1.18, 7), (-1.20, .72, .28, 1.24, 6), (-1.42, .70, .32, 1.16, 5), (-1.55, .60, .42, 1.02, 4), (-1.585, .46, .52, .90, 3.4)], '#3a3d42@paintedmetal', S(L, 40, 20, 10))
    P.box((1.44, .10, 2.0), (0, .34, -.10), DARK, BV(L, .03)); [P.box((.10, .16, 1.0), (s * .66, .44, 0), C, BV(L, .03), 2) for s in (-1, 1)]; [P.box((.16, .025, .40), (s * .72, .40, .28), STEEL, b) for s in (-1, 1)]
    for s in (-1, 1):   # arches
        for z0, r0 in ((C_FL['rz'], C_FL['rr']), (C_FL['fz'], C_FL['fr'])):
            A = [lerp(.05, math.pi - .05, k / S(L, 12, 7, 4)) for k in range(S(L, 12, 7, 4) + 1)]; r = r0 + .055
            sheet(P, [[(s * x, r0 + math.sin(a) * r, z0 + math.cos(a) * r) for x in (.56, .80)] for a in A], C if z0 > 0 else '#3a3d42@paintedmetal', .02, lambda p, z0=z0, r0=r0: Vector((0, p[1] - r0, p[2] - z0)).normalized())
    # Overhead guard: four bent posts, roof bars.
    for s in (-1, 1): P.tube([(s * .62, 1.12, -.96), (s * .62, 1.90, -.98), (s * .61, 2.32, -.90), (s * .58, 2.42, -.78)], .036, DARK, n); P.tube([(s * .62, .78, .82), (s * .62, 1.6, .68), (s * .61, 2.28, .56), (s * .58, 2.42, .42)], .036, DARK, n); P.tube([(s * .58, 2.42, -.80), (s * .58, 2.44, -.2), (s * .58, 2.42, .44)], .034, DARK, n)
    for k in range(S(L, 8, 8, 4)): z = lerp(-.78, .42, k / (S(L, 8, 8, 4) - 1)); P.box((1.16, .030, .05), (0, 2.435, z), DARK, BV(L, .008))
    # Mast: outer and inner channels, cross members, twin rams, chains over rollers, carriage, load backrest, forks.
    for s in (-1, 1):
        x = s * .40; P.prism([(-.07, 1.06), (.07, 1.06), (.07, 1.09), (-.03, 1.09), (-.03, 1.21), (.07, 1.21), (.07, 1.24), (-.07, 1.24)] if s < 0 else [(.07, 1.06), (-.07, 1.06), (-.07, 1.09), (.03, 1.09), (.03, 1.21), (-.07, 1.21), (-.07, 1.24), (.07, 1.24)], .12, 2.40, STEEL, 'y', m=move(x, 0, 0)) if L < 2 else bx(P, x - .06, x + .06, .12, 2.40, 1.06, 1.24, STEEL)
        bx(P, x - s * .035 - .022, x - s * .035 + .022, .16, 2.30, 1.10, 1.20, '#5a5e62@steel'); P.cyl(.036, .036, 1.10, (s * .27, .20, 1.13), DARK, n); P.cyl(.022, .022, 1.0, (s * .27, 1.28, 1.13), CH, n)
        if L < 2: P.cyl(.05, .05, .03, (s * .17 - .015, 2.24, 1.16), CH, S(L, 14, 8), 'x'); P.box((.024, 1.55, .010), (s * .17, 1.46, 1.215), '#4a4d50@steel'); [P.box((.030, .012, .016), (s * .17, .72 + k * .052, 1.217), CH) for k in range(29)] if hi else None
        P.prism([(1.42, .100), (2.50, .100), (2.80, .112), (2.80, .122), (1.56, .152), (1.48, .20), (1.475, 1.00), (1.42, 1.00)], s * .43 - .062, s * .43 + .062, '#5a5e62@steel', 'x', BV(L, .006)); bar(P, (s * .62, .62, .80), (s * .46, .78, 1.08), .030, CH, n)
    for y in (.20, 1.22, 2.34): P.box((.86, .10, .05), (0, y, 1.085), STEEL, b)
    P.box((1.12, .11, .06), (0, .60, 1.385), CAST, b); P.box((1.12, .11, .06), (0, .98, 1.385), CAST, b); [P.box((.05, .42, .05), (s * .40, .79, 1.33), CAST) for s in (-1, 1)]
    [P.box((.030, .62, .035), (x, 1.34, 1.385), DARK, b) for x in (-.54, -.27, 0, .27, .54)]; P.box((1.12, .04, .04), (0, 1.65, 1.385), DARK, b)
    if L < 2:
        # Gas bottle in its cradle, engine louvres, lamps, beacon, warning stripes, plates.
        P.lathe([(0, 0), (.12, .01), (.155, .06), (.155, .62), (.12, .67), (.05, .69)], (-.36, 1.38, -1.22), '#d9dcd8@paintedmetal', S(L, 20, 10), 'x'); [P.cyl(.163, .163, .03, (x, 1.38, -1.22), DARK, S(L, 20, 10), 'x') for x in (-.20, .14)]; P.box((.62, .05, .22), (0, 1.235, -1.22), DARK, b); P.cyl(.035, .035, .07, (.33, 1.38, -1.22), CH, 8, 'x'); hose(P, [(.40, 1.38, -1.22), (.47, 1.30, -1.18), (.48, 1.18, -1.05), (.46, 1.10, -.9)], L, .012)
        for s in (-1, 1):
            [P.box((.012, .020, .44), (s * .606, .78 + k * .05, -.56), BLACK) for k in range(5)]; decal(P, 'MAGPIE 25', .10, (s * .606, .62, -.44), s, BLACK)
            lamp(P, s * .55, 2.27, .70, .072, L); P.box((.09, .16, .03), (s * .52, .98, -1.545), '#1b1c1e@plain', b, rot=R(0)); P.box((.065, .06, .02), (s * .52, 1.015, -1.562), RED); P.box((.065, .06, .02), (s * .52, .945, -1.562), AMB)
        face(P, '25', .16, (0, .66, -1.590), False, YEL); beacon(P, .42, 2.45, -.66, L)
        for k in range(6): P.prism([(-.60 + k * .2, 0), (-.50 + k * .2, 0), (-.44 + k * .2, .09), (-.54 + k * .2, .09)], .960, .978, BLACK, 'z', m=move(0, .40, 0))
        P.box((.26, .16, .05), (0, 1.10 - .2, .86), DARK, BV(L, .02), 2); P.box((.20, .12, .20), (0, .92, .66), '#2b2d30@plain', BV(L, .03), 2)
        for k, x in enumerate((-.30, -.24, -.18)): bar(P, (x, .84, .52), (x - .01, 1.12, .44), .007, CH, 5); P.sphere(.018, (x - .01, 1.13, .438), GRIP, 8, 5)
        for x in (.10, .22): P.box((.08, .11, .014), (x, .70, .50), GRIP, b, rot=R(-.7))
    seat(P, 0, C_FL['seat'] + .84, C_FL['sz'], L); wheel(P, 0, 1.50, .13, .55, (0, .92, .56), L)
    return P
C_FL = dict(rz=-.8, rr=.32, fz=.8, fr=.38, seat=.35, sz=-.35)   # src/industry/powerMachineryConfig.js


# ---- farm tyre -----------------------------------------------------------------------------------------------
def tractorwheel(L):
    """Unit wheel (r 1, width 1 along x, hub outward +x): deep curved lugs, stepped rim, bolted disc."""
    P = Part(); n = S(L, 44, 20, 10); prof = [(.62, -.44), (.66, -.50), (.80, -.52), (.88, -.48), (.925, -.36), (.94, 0), (.925, .36), (.88, .48), (.80, .52), (.66, .50), (.62, .44)]
    P.lathe(prof if L < 2 else prof[1:-1:2] + [prof[-2]], slot=RUB, seg=n, axis='x', caps=False)
    if L < 2:
        m = S(L, 20, 14)
        for k in range(m):
            for s in (-1, 1):   # each lug sweeps from the centre line back to the shoulder
                a0 = 2 * math.pi * (k + (.5 if s > 0 else 0)) / m; pts = [(.02, 0), (.20, .055), (.38, .135), (.50, .21)] if L == 0 else [(.02, 0), (.50, .20)]; V, F = [], []
                for x, d in pts:
                    r1 = 1.0 if x < .4 else .955; r0 = .90 if x < .4 else .85
                    for r, w in ((r0, .062), (r1, .042), (r1, -.042), (r0, -.062)): a = a0 + d + w; V.append((s * x, r * math.cos(a), r * math.sin(a)))
                J = len(pts) - 1
                for j in range(J):
                    for i in range(3): q = (j * 4 + i, j * 4 + i + 1, j * 4 + i + 5, j * 4 + i + 4); F.append(q if s > 0 else q[::-1])
                F.append((3, 2, 1, 0) if s > 0 else (0, 1, 2, 3)); e = J * 4; F.append((e, e + 1, e + 2, e + 3) if s > 0 else (e + 3, e + 2, e + 1, e)); P.add(V, F, RUB, False)
        if L == 0: [P.lathe([(r, x - .012), (r + .012, x), (r, x + .012)], slot=RUB, seg=n, axis='x', caps=False) for r, x in ((.76, .518), (.76, -.518))]
    g = S(L, 36, 18, 8); RIM = 'rim@paintedmetal'
    P.lathe([(.635, .46), (.645, .43), (.60, .40), (.575, .30), (.57, .10), (.50, .04), (.44, .03), (.36, .10), (.30, .12), (.27, .20), (.17, .22), (.16, .32), (.13, .34), (0, .34)] if L < 2 else [(.62, .44), (.57, .10), (.30, .12), (0, .30)], slot=RIM, seg=g, axis='x', caps=False)
    P.lathe([(0, -.24), (.20, -.24), (.24, -.12), (.54, -.10), (.57, -.30), (.60, -.40), (.645, -.43), (.635, -.46)] if L < 2 else [(0, -.24), (.57, -.10), (.62, -.44)], slot=RIM, seg=g, axis='x', caps=False)
    if L == 0:
        for k in range(8): a = 2 * math.pi * k / 8; P.cyl(.026, .026, .07, (.20, .222 * math.cos(a), .222 * math.sin(a)), CH, 6, 'x'); a += .39; P.cyl(.045, .045, .008, (.052 + .01, .47 * math.cos(a), .47 * math.sin(a)), '#1a1b1d@plain', 12, 'x')
        P.cyl(.010, .010, .10, (.26, .53, 0), GRIP, 6, 'x')
    return P
