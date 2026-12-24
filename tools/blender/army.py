"""Parachute, fighter jet, helicopter, army vehicles, weapons and the buildings of the garrison.
blender ... --python tools/blender/army.py      Everything is invented: no real unit, insignia, flag or exact type."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

class Part(Part):
    """In this file `at` of a cylinder is its middle, not its bottom."""
    def cyl(self, r0, r1, h, at=(0, 0, 0), slot='plain', seg=16, axis='y', *a, rot=None, **k):
        d = Vector({'x': (h / 2, 0, 0), 'y': (0, h / 2, 0), 'z': (0, 0, h / 2)}[axis])
        return super().cyl(r0, r1, h, tuple(Vector(at) - (rot @ d if rot is not None else d)), slot, seg, axis, *a, rot=rot, **k)

pk = Pack('army')
def put(mid, fn, ao=None, **k): add_model(pk, mid, fn, ao, **k)
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
DARK, STEEL, RUB, CH = '#222427@paintedmetal', '#8d9190@steel', '#1f2022@rubber', '#c3c7c8@steel'


def chute(L):
    """Ram-air canopy, origin at the shoulders of whoever hangs under it."""
    P = Part(); cells, sub, nc = 9, S(L, 4, 2, 1), S(L, 9, 5, 3); R, H = 5.4, 4.6
    def pt(u, c, top):  # u -1..1 across, c 0..1 front to back
        a = u * .72; puff = (.10 * abs(math.sin((u + 1) * cells / 2 * math.pi)) if top else -.03 * abs(math.sin((u + 1) * cells / 2 * math.pi)))
        prof = (.36 * math.sqrt(max(c, 0)) * (1 - c) * 1.9 if top else 0) + puff * math.sin(math.pi * min(1, c * 1.1 + .06)); r = R + prof
        return (math.sin(a) * r, H + math.cos(a) * r - R + .1, 1.35 - c * 2.7)
    cols = ('#d9582b@fabric', '#f0e8d6@fabric', '#d9582b@fabric')
    for k in range(cells):
        us = [-1 + 2 * (k + j / sub) / cells for j in range(sub + 1)]; col = cols[0] if k % 3 != 1 else cols[1]
        P.grid([[pt(u, c / nc, True) for u in us] for c in range(nc + 1)], col, flip=True); P.grid([[pt(u, c / nc, False) for u in us] for c in range(nc + 1)], '#b8451f@fabric' if col == cols[0] else '#d8cfbc@fabric')
        P.grid([[pt(u, 0, False) for u in us], [(x, y + .30, z) for x, y, z in (pt(u, 0, False) for u in us)]], '#3a2a24@fabric')
    for e in (-1, 1): P.grid([[pt(e, c / nc, True) for c in range(nc + 1)], [pt(e, c / nc, False) for c in range(nc + 1)]], '#c24d24@fabric', flip=e > 0); P.grid([[pt(e, c / nc, True) for c in range(nc + 1)], [pt(e, c / nc, False) for c in range(nc + 1)]], '#c24d24@fabric', flip=e < 0)
    for s in (-1, 1):
        for front in (1, 0):
            hand = (s * .24, .55, .06 if front else -.10)
            for k in range(0, cells + 1, S(L, 1, 2, 4)):
                u = -1 + 2 * k / cells
                if u * s < -.01: continue
                bar(P, hand, pt(u, .12 if front else .72, False), .008 if L < 2 else .014, '#e8e4da@fabric', 3)
        bar(P, (s * .17, -.05, -.02), (s * .24, .55, -.02), .022, '#2b2d30@fabric', S(L, 6, 4))
    if L < 2: P.box((.34, .46, .16), (0, -.18, -.22), '#33373b@fabric', BV(L, .04))
    return P



# ==== fighter jet ====================================================================================
BASE, DK, OR = 'base@carpaint', 'tail@carpaint', 'stripe@carpaint'
JET = [  # z, half width, centre height, above, below, squareness
    (7.95, .015, 1.84, .015, .015, 2), (7.75, .085, 1.845, .08, .075, 2), (7.3, .19, 1.86, .18, .16, 2), (6.7, .31, 1.88, .29, .25, 2.1), (6.0, .42, 1.90, .38, .33, 2.2), (5.35, .50, 1.92, .44, .40, 2.3), (5.02, .54, 1.93, .46, .43, 2.3),
    (4.3, .60, 1.95, .50, .48, 2.4), (3.4, .65, 1.96, .52, .52, 2.5), (2.6, .70, 1.97, .54, .55, 2.6), (2.05, .76, 1.97, .56, .57, 2.8), (1.4, .92, 1.97, .60, .59, 3.0), (.6, 1.04, 1.97, .62, .60, 3.2), (-.6, 1.10, 1.96, .61, .60, 3.2), (-1.8, 1.08, 1.96, .58, .59, 3.0),
    (-3.0, 1.0, 1.96, .56, .57, 2.8), (-4.1, .86, 1.96, .56, .55, 2.5), (-5.0, .72, 1.95, .56, .54, 2.2), (-5.7, .62, 1.95, .54, .53, 2.0), (-6.05, .57, 1.95, .52, .51, 2.0)]
def jetat(z):
    i = next((k for k in range(len(JET) - 1) if JET[k + 1][0] <= z), len(JET) - 2); a, b = JET[i], JET[i + 1]; t = clamp((a[0] - z) / (a[0] - b[0])); return [lerp(a[k], b[k], t) for k in range(6)]
def jetskin(z, a, off=0.0):
    """Point on the skin at angle a from the top towards +x."""
    _, w, yc, up, dn, sq = jetat(z); s, c = math.sin(a), math.cos(a); e = 2 / sq
    return (math.copysign(abs(s) ** e, s) * (w + off), yc + math.copysign(abs(c) ** e, c) * ((up if c > 0 else dn) + off), z)
COCK = (5.02, 2.05, .80)  # the opening: front, back, half angle
def jetpaint(z, a):
    x = abs(a); w = .5 + .5 * math.sin(z * 1.15 + 1.1 * math.sin(a * 2 + z * .45)) + .25 * math.sin(z * 2.3 + a * 3 + 1)
    if z > 7.25: return '#3a4046@carpaint'
    if x > 2.05: return '#a9b2b6@carpaint'
    if -4.75 < z < -4.35: return OR
    return DK if w > .72 else BASE


def fighter(L):
    P = Part(); n = S(L, 40, 20, 10); dz = S(L, .28, .8, 2.2)
    def loft(z0, z1, a0, a1, m):
        k = max(1, round((z0 - z1) / dz)); zs = [lerp(z0, z1, i / k) for i in range(k + 1)]; zs = sorted(set(zs + ([s[0] for s in JET if z1 < s[0] < z0] if L < 2 else [])), reverse=True)
        rows = [[jetskin(z, lerp(a0, a1, i / m)) for i in range(m + 1)] for z in zs]
        P.grid(rows, lambda j, i: jetpaint((zs[j] + zs[j + 1]) / 2, ((lerp(a0, a1, (i + .5) / m) + math.pi) % (2 * math.pi)) - math.pi), True, False)
    zf, zb, ao = COCK; loft(7.95, zf, 0, 2 * math.pi, n); loft(zf, zb, ao, 2 * math.pi - ao, n - 4 if L < 2 else n); loft(zb, -6.05, 0, 2 * math.pi, n)
    for z, f in ((zf, 1), (zb, -1)): V = [jetskin(z, lerp(-ao, ao, k / 6)) for k in range(7)] + [(0, jetskin(z, ao)[1] - .25, z)]; P.add(V, [tuple(range(8)) if f < 0 else tuple(reversed(range(8)))], DARK, False)
    # cockpit tub, panel, ejection seat, stick
    for s in (-1, 1): P.grid([[jetskin(lerp(zf, zb, k / 6), s * ao) for k in range(7)], [(s * .36, 1.52, lerp(zf, zb, k / 6)) for k in range(7)]], '#3b4146@paintedmetal', True, s > 0)
    bx(P, -.40, .40, 1.49, 1.53, zb, zf, '#2b2f33@paintedmetal'); bx(P, -.40, .40, 1.5, 2.36, zb - .02, zb + .03, '#33383c@paintedmetal')
    P.prism([(4.98, 1.55), (4.98, 2.36), (4.62, 2.40), (4.38, 2.33), (4.42, 1.75)], -.36, .36, '#202326@paintedmetal', 'x', BV(L, .03))
    bx(P, -.20, .20, 1.50, 1.66, 3.28, 3.80, '#474c42@fabric', BV(L, .03)); P.box((.44, .98, .14), (0, 2.06, 3.18), '#3b3f42@paintedmetal', BV(L, .03), rot=Matrix.Rotation(-.20, 3, 'X')); P.box((.34, .74, .08), (0, 2.0, 3.27), '#474c42@fabric', BV(L, .03), rot=Matrix.Rotation(-.20, 3, 'X')); P.box((.34, .22, .16), (0, 2.58, 3.03), '#3b3f42@paintedmetal', BV(L, .04))
    if L < 2:
        for x in (-.14, .14): P.box((.20, .20, .02), (x, 2.16, 4.385), '#1f6f5a@glass', rot=Matrix.Rotation(-.12, 3, 'X'))
        P.box((.13, .13, .02), (0, 1.94, 4.40), '#254a63@glass', rot=Matrix.Rotation(-.1, 3, 'X')); bar(P, (0, 1.53, 4.0), (0, 1.82, 3.96), .018, DARK, 6); P.sphere(.035, (0, 1.85, 3.96), DARK, 8, 6)
        for s in (-1, 1): bx(P, s * .24, s * .37, 1.76, 1.80, 2.7, 4.35, '#2a2e31@paintedmetal')
        bx(P, .26, .32, 1.80, 1.90, 3.95, 4.03, '#d8b23c@paintedmetal'); [bar(P, (s * .09, 2.72, 3.04), (s * .05, 2.70, 3.14), .012, '#e2b33a@paintedmetal', 5) for s in (-1, 1)]
    if L == 0:
        for k in range(5): P.cyl(.026, .026, .012, (-.12 + k * .06, 2.315, 4.42), '#d9d4c0@paintedmetal', 10, 'z', rot=Matrix.Rotation(-.12, 3, 'X'))
        P.box((.17, .015, .02), (0, 2.40, 4.55), DARK); [bar(P, (s * .085, 2.38, 4.56), (s * .085, 2.62, 4.60), .008, DARK, 4) for s in (-1, 1)]
        for s in (-1, 1): bar(P, (s * .12, 1.68, 3.30), (s * .10, 2.38, 3.20), .02, '#9aa08e@fabric', 5)
    # canopy frame: sill rail, windscreen bow
    for s in (-1, 1): P.tube([jetskin(lerp(zf, zb, k / 8), s * ao, .012) for k in range(9)], .024, '#4d565c@paintedmetal', S(L, 6, 4, 3))
    for z in (4.42, 2.35): P.tube([canopy_pt(z, lerp(-1, 1, k / 12), -.004) for k in range(13)], .022, '#4d565c@paintedmetal', S(L, 6, 4, 3))
    # intakes: raked boxes under the shoulders, dark throat, splitter
    for s in (-1, 1):
        o0 = [(.66, 1.40), (1.20, 1.52), (1.26, 1.98), (.70, 2.16)]; sec = [(2.55, 2.15, o0), (1.2, 1.2, [(.60, 1.36), (1.16, 1.46), (1.22, 1.98), (.72, 2.18)]), (-.6, -.6, [(.5, 1.38), (1.08, 1.48), (1.13, 1.96), (.72, 2.22)]), (-2.6, -2.6, [(.45, 1.40), (.95, 1.52), (.98, 1.95), (.60, 2.2)])]
        def ringed(o, zt, zb_, grow=0, m=S(L, 5, 2, 1)):
            r = []; q = [(x + (grow if x > .9 else -grow), y + (grow if y > 1.8 else -grow)) for x, y in o]
            for k in range(4):
                a, b = q[k], q[(k + 1) % 4]
                for j in range(m): t = j / m; x, y = lerp(a[0], b[0], t), lerp(a[1], b[1], t); r.append((s * x, y, lerp(zb_, zt, (y - 1.4) / .76)))
            return r + [r[0]]
        rows = [ringed(o, a, b) for a, b, o in sec]; P.grid(rows, lambda j, i: '#a9b2b6@carpaint' if rows[0][i][1] < 1.5 and rows[0][i + 1][1] < 1.55 else jetpaint((sec[j][0] + sec[j + 1][0]) / 2, 1.5), True, s < 0)
        lip = ringed(o0, 2.55, 2.15, -.045); P.grid([rows[0], lip], '#8d979c@carpaint', False, s > 0); deep = [(x, y, z - 1.5) for x, y, z in ringed(o0, 2.55, 2.15, -.09)]; P.grid([lip, deep], '#2a2e31@paintedmetal', True, s > 0); P.add(deep[:-1], [tuple(range(len(deep) - 1)) if s < 0 else tuple(reversed(range(len(deep) - 1)))], '#0d0e0f@plain', False)
    # wings, wingtip rails, pylons, tailplanes, canted fins
    f = S(L, 14, 7, 4); camo = lambda j, i: DK if j in (1, 3) else BASE
    W = [(.55, 2.04, 3.05, 6.9, .030), (1.10, 2.02, 1.55, 5.45, .045), (1.7, 2.0, .45, 4.25, .05), (3.2, 1.98, -1.02, 2.75, .05), (4.62, 1.96, -2.38, 1.35, .045), (4.70, 1.96, -2.46, 1.25, .03)]
    for s in (-1, 1):
        wing(P, W, lambda j, i: (DK if i < f else '#a9b2b6@carpaint') if j == 2 else (BASE if i < f else '#a9b2b6@carpaint'), f, s=s)
        bx(P, s * 4.68, s * 4.78, 1.90, 1.98, -3.75, -1.65, '#6c767b@paintedmetal', BV(L, .015))
        for x, ln in ((2.2, 1.9), (3.3, 1.5)): P.prism([(-.55, 1.96), (-.85, 1.72), (-.85 - ln, 1.72), (-.55 - ln, 1.96)], s * x - .05, s * x + .05, '#8d979c@carpaint', 'x', BV(L, .015))
        wing(P, [(.62, 1.92, -4.35, 2.1, .05), (1.2, 1.92, -4.65, 1.85, .045), (2.85, 1.92, -5.85, .95, .04), (2.98, 1.92, -6.0, .75, .03)], lambda j, i: DK if j == 1 else BASE, f, s=s)
        T = move(s * .78, 2.22, 0) @ turn(-s * .36, 'Z'); wing(P, [(0, 0, -3.15, 2.75, .05), (.7, 0, -3.75, 2.25, .045), (1.95, 0, -4.75, 1.35, .04), (2.12, 0, -4.98, 1.05, .03)], lambda j, i: OR if j == 1 else DK, f, vertical=True, m=T)
        if L == 0:  # control-surface hinges, slime lights, fin number
            bar(P, (s * 1.35, 2.045, -2.95), (s * 3.15, 2.02, -3.02), .010, '#4a5359@plain', 4); bar(P, (s * 3.25, 2.015, -3.05), (s * 4.55, 1.985, -3.28), .010, '#4a5359@plain', 4); [bar(P, (s * x, y, -2.98), (s * x, y - .03, -3.7), .010, '#4a5359@plain', 4) for x, y in ((3.2, 2.02), (1.35, 2.045))]
            V, F = letters('62', .62)
            for q in (-1, 1): P.add([tuple(T @ Vector((q * .066, .95 + y, -4.86 - q * x * .9))) for x, y in V], F, '#e9e4d6@carpaint!', False)
            for z, a in ((6.3, 1.35), (-1.5, 1.2)): P.grid([[(s * x, y, z_) for x, y, z_ in (jetskin(z - t * .8, a + b, .012) for b in (0, .16))] for t in (0, .5, 1)], '#c9e39a@plain!', True, s < 0)
        P.sphere(1, (s * .60, 2.33, -3.9), DK, S(L, 12, 7, 5), S(L, 8, 5, 3), (.22, .20, 1.1))
    # spine, nozzle with petals, afterburner ring, tail bumper
    P.tube([(0, 2.44, 2.2), (0, 2.60, 1.5), (0, 2.64, .4), (0, 2.58, -1.2), (0, 2.50, -2.8), (0, 2.45, -4.0)], [(.20, .10), (.34, .16), (.36, .15), (.33, .12), (.24, .08), (.05, .02)], BASE, S(L, 14, 8, 5), up=(0, 0, 1))
    m = S(L, 30, 16, 9); P.lathe([(.56, 0), (.60, -.10), (.585, -.45), (.47, -1.02), (.455, -1.05), (.44, -1.02), (.52, -.40), (.50, .02)], (0, 1.95, -5.98), ['#4b4f52@steel'] * 3 + ['#7d7466@steel'] + ['#332f2c@steel'] * 3, m, 'z', caps=False); P.lathe([(.51, 0), (0, .001)], (0, 1.95, -6.28), '#1b1816@steel', m, 'z', caps=False)
    if L == 0:
        for k in range(15): P.box((.035, .02, .62), (0, .545, -6.72), '#5c5f60@steel', m=move(0, 1.95, 0) @ turn(2 * math.pi * k / 15, 'Z') @ move(0, -.02, 0), rot=Matrix.Rotation(-.18, 3, 'X'))
        P.lathe([(.36, 0), (.30, .02), (.28, 0)], (0, 1.95, -6.24), '#6b5a48@steel', 24, 'z', caps=False)
        for z in (6.35, 5.02, 1.0, -.4, -1.9, -3.4, -5.1): P.tube([jetskin(z, lerp(.85, 2.2, k / 6), .002) for k in range(7)], .007, '#59636a@plain', 3); P.tube([jetskin(z, -lerp(.85, 2.2, k / 6), .002) for k in range(7)], .007, '#59636a@plain', 3)
        for a in (.62, -.62): P.tube([jetskin(z, a, .002) for z in (1.2, .4, -.4, -1.2, -2.0)], .007, '#59636a@plain', 3)
        for s in (-1, 1):  # access panels, vents
            for z, a in ((.3, 1.05), (-2.4, 1.1), (5.7, 1.3)): q = [jetskin(z, s * a, .004), jetskin(z - .42, s * a, .004), jetskin(z - .42, s * (a + .28), .004), jetskin(z, s * (a + .28), .004)]; P.tube(q, .006, '#59636a@plain', 3, closed=True)
            for k in range(4): P.box((.16, .012, .035), (s * .30, 2.565, .9 - k * .09), '#23272a@plain')
    P.tube([(0, 1.84, 7.93), (0, 1.84, 8.55)], [.018, .006], CH, S(L, 8, 5, 3))
    P.box((.16, .15, .95), (.74, 2.22, 2.95), BASE, BV(L, .06)); P.cyl(.042, .042, .25, (.765, 2.225, 3.45), '#17191b@paintedmetal', S(L, 12, 7, 5), 'z')
    if L < 2: P.prism([(.9, 2.6), (.55, 2.86), (.38, 2.86), (.35, 2.6)], -.012, .012, DK, 'x'); P.prism([(-.2, 1.40), (-.5, 1.16), (-.66, 1.16), (-.72, 1.40)], -.012, .012, DK, 'x'); P.cyl(.07, .07, .02, (0, 1.62, 5.75), '#f5f1e4@glass', 12, 'z')
    return P
def canopy_pt(z, u, off=0.0):
    """Bubble over the opening: u -1..1 across."""
    zf, zb, ao = COCK; t = clamp((zf - z) / (zf - zb)); x, y, _ = jetskin(z, ao); H = .62 * (math.sin(math.pi * t ** .62) ** .72 if 0 < t < 1 else 0); a = u * math.pi / 2; back = lerp(0, .22, smooth(.72, 1, t))
    return (math.sin(a) * (x + off + .02 * math.sin(math.pi * t)), y + math.cos(a) * (H + back + off) + (jetat(z)[2] + jetat(z)[3] - y) * math.cos(a) * (1 - (H > 0)), z)
def canopy(L):
    P = Part(); zf, zb, _ = COCK; k = S(L, 18, 9, 5); m = S(L, 16, 9, 6); P.grid([[canopy_pt(lerp(zf, zb, j / k), lerp(-1, 1, i / m)) for i in range(m + 1)] for j in range(k + 1)], 'pane@glass'); return P
def wheel(P, x, y, z, R, w, L, hub='#c3c7c8@steel'):
    n = S(L, 24, 13, 8); P.lathe([(R * .55, -w / 2), (R * .9, -w / 2), (R, -w * .3), (R, w * .3), (R * .9, w / 2), (R * .55, w / 2)], (x, y, z), RUB, n, 'x', caps=False); P.lathe([(R * .56, -w * .42), (R * .3, -w * .30), (R * .3, w * .30), (R * .56, w * .42)], (x, y, z), hub, S(L, 16, 9, 6), 'x')
def fightergear(L):
    P = Part(); wh = '#e6e4da@paintedmetal'; m = S(L, 12, 7, 5)
    P.cyl(.055, .065, 1.05, (0, .85, 4.7), wh, m); P.cyl(.035, .035, .5, (0, .5, 4.7), CH, m); wheel(P, -.13, .29, 4.7, .29, .16, L); wheel(P, .13, .29, 4.7, .29, .16, L); bar(P, (-.2, .29, 4.7), (.2, .29, 4.7), .04, CH, 6); bar(P, (0, .95, 4.7), (0, 1.45, 3.9), .035, wh, 6); [bx(P, s * .22, s * .24, .95, 1.55, 3.9, 5.1, '#a9b2b6@carpaint') for s in (-1, 1)]; bar(P, (-.23, 1.2, 4.6), (.23, 1.2, 4.6), .018, CH, 5); P.cyl(.07, .07, .05, (0, 1.05, 4.80), '#f5f1e4@glass', m, 'z')
    for s in (-1, 1):
        P.tube([(s * .72, 1.50, -.75), (s * 1.18, .75, -.95), (s * 1.22, .40, -1.0)], [.085, .07, .055], wh, m); bar(P, (s * .6, 1.45, -1.55), (s * 1.15, .8, -1.0), .04, wh, 6); wheel(P, s * 1.35, .39, -1.0, .39, .24, L); bar(P, (s * 1.18, .39, -1.0), (s * 1.42, .39, -1.0), .05, CH, 6); bx(P, s * 1.12, s * 1.14, .85, 1.50, -1.6, -.4, '#a9b2b6@carpaint')
    return P


def missile(L, big=False):
    """Air-to-air missile lying along z, or the longer one the trucks carry; origin at the middle."""
    P = Part(); k = 1.5 if big else 1; n = S(L, 16, 9, 6); R, ln = .075 * k, 1.35 * k; bd = '#d9dbd6@paintedmetal' if not big else '#8a9080@paintedmetal'
    P.lathe([(0, ln + .12 * k), (R * .45, ln + .08 * k), (R * .85, ln - .10 * k), (R, ln - .28 * k), (R, -ln), (R * .7, -ln - .04), (R * .6, -ln + .06), (0, -ln + .06)], (0, 0, 0), ['#33383c@glass', '#8f969a@paintedmetal', bd, bd, '#4b4f52@steel', '#1a1817@steel', '#1a1817@steel'], n, 'z', caps=False)
    for z, c in ((ln - .42 * k, '#d8a02c@paintedmetal!'), (ln - .95 * k, '#6e4a2e@paintedmetal!')): P.lathe([(R + .003, 0), (R + .003, -.07 * k)], (0, 0, z), c, n, 'z', caps=False)
    for a in range(4):
        M = turn(math.pi / 4 + a * math.pi / 2, 'Z')
        for z0, c, h in ((ln - .55 * k, .20 * k, .17 * k), (-ln + .42 * k, .40 * k, .21 * k)): P.prism([(z0, R * .9), (z0 - c * .75, R + h), (z0 - c, R + h), (z0 - c, R * .9)], -.006 * k, .006 * k, '#aab0ae@paintedmetal', 'x', m=M)
    return P


# ==== helicopter ======================================================================================
HB = [(3.95, .10, 1.35, .10, .10), (3.75, .42, 1.38, .34, .30), (3.3, .72, 1.46, .62, .52), (2.6, .92, 1.60, .92, .72), (1.8, 1.02, 1.68, 1.08, .82), (.9, 1.06, 1.72, 1.10, .86), (-.6, 1.06, 1.74, 1.08, .86), (-1.7, .96, 1.84, .96, .80), (-2.7, .62, 2.08, .62, .55), (-3.6, .36, 2.28, .36, .32), (-5.4, .25, 2.42, .25, .23), (-6.9, .19, 2.52, .19, .18)]
OL, OL2, KH = 'base@paintedmetal', 'tail@paintedmetal', '#8d8464@paintedmetal'
def hbat(z):
    i = next((k for k in range(len(HB) - 1) if HB[k + 1][0] <= z), len(HB) - 2); a, b = HB[i], HB[i + 1]; t = clamp((a[0] - z) / (a[0] - b[0])); return [lerp(a[k], b[k], t) for k in range(5)]
def hskin(z, a, off=0.0):
    _, w, yc, up, dn = hbat(z); s, c = math.sin(a), math.cos(a); e = 2 / 2.7; return (math.copysign(abs(s) ** e, s) * (w + off), yc + math.copysign(abs(c) ** e, c) * ((up if c > 0 else dn) + off), z)
HWIN = [(3.32, 2.02, .12, 1.52), (1.75, .75, .82, 1.50)]  # windscreen half, door windows: z0, z1, angles from the top
def heli(L, glass=False):
    P = Part(); n = S(L, 44, 22, 12); zs = [z for z, *_ in HB]
    if L < 2: zs = sorted(set(zs + [round(3.9 - k * S(L, .16, .5), 3) for k in range(int(10.8 / S(L, .16, .5)))] + [w[k] for w in HWIN for k in (0, 1)]), reverse=True)
    def win(z, a):
        a = abs((a + math.pi) % (2 * math.pi) - math.pi); return any(z1 <= z <= z0 and a0 <= a <= a1 for z0, z1, a0, a1 in HWIN)
    def paint(j, i):
        z, a = (zs[j] + zs[j + 1]) / 2, 2 * math.pi * (i + .5) / n; w = win(z, a)
        if glass: return 'pane@glass' if w else None
        if w: return None if L < 2 else '#1b242b@glass'
        v = math.sin(z * 1.3 + 1.2 * math.sin(a * 2 + z * .5)) + .4 * math.sin(z * 2.9 + a * 2); return OL2 if v > .35 else OL
    if glass and L == 2: P.box((.01, .01, .01), (0, 1.7, 0), 'pane@glass'); return P
    P.grid([[hskin(z, 2 * math.pi * i / n) for i in range(n + 1)] for z in zs], paint)
    if glass: return P
    # window rims, cabin inside
    for s in (-1, 1):
        for z0, z1, a0, a1 in HWIN: P.tube([hskin(lerp(z0, z1, t), s * lerp(a0, a1, u), .004) for t, u in ((0, 0), (.33, 0), (.66, 0), (1, 0), (1, .33), (1, .66), (1, 1), (.66, 1), (.33, 1), (0, 1), (0, .66), (0, .33))], .022, DARK, S(L, 6, 4, 3), closed=True)
    if L < 2:
        bx(P, -.9, .9, 1.0, 1.04, -1.2, 2.9, '#3a3d38@paintedmetal'); bx(P, -.95, .95, 1.0, 2.6, -1.25, -1.2, '#3f433d@paintedmetal'); P.prism([(3.25, 1.05), (3.25, 1.72), (2.85, 1.80), (2.7, 1.62), (2.75, 1.05)], -.62, .62, '#202326@paintedmetal', 'x', BV(L, .04))
        for x in (-.42, .42):
            for z in (2.0, .5): bx(P, x - .24, x + .24, 1.18, 1.32, z - .24, z + .24, '#4b5040@fabric', BV(L, .04)); P.box((.46, .72, .10), (x, 1.62, z - .26), '#4b5040@fabric', BV(L, .04), rot=Matrix.Rotation(-.12, 3, 'X'))
            P.box((.26, .16, .02), (x, 1.70, 2.715), '#1f6f5a@glass'); bar(P, (x, 1.05, 2.4), (x, 1.45, 2.36), .02, DARK, 6)
    # engine housing, exhausts, mast
    P.sphere(1, (0, 2.78, -.35), OL, S(L, 22, 12, 7), S(L, 14, 8, 5), (.66, .46, 1.75)); P.cyl(.13, .10, .62, (0, 3.35, 0), STEEL, S(L, 14, 8, 5)); P.cyl(.24, .30, .16, (0, 3.18, 0), OL2, S(L, 18, 10, 6))
    for s in (-1, 1):
        P.lathe([(.23, .55), (.27, .50), (.28, .2), (.25, -.9), (.16, -1.25), (.12, -1.2)], (s * .62, 2.72, .25), OL2, S(L, 18, 10, 6), 'z', caps=False); P.lathe([(.23, 0), (0, .001)], (s * .62, 2.72, .70), '#121314@plain', S(L, 14, 8, 5), 'z', caps=False); P.tube([(s * .66, 2.70, -.95), (s * .80, 2.76, -1.3), (s * .98, 2.86, -1.48)], [.15, .15, .14], '#4b4640@steel', S(L, 12, 7, 5))
        # stub wing, rocket pod, gun pod
        wing(P, [(.9, 1.55, .55, 1.0, .12), (2.1, 1.42, .40, .75, .11)], OL, S(L, 10, 6, 4), s=s); P.cyl(.24, .24, 1.35, (s * 1.95, 1.14, .05), OL2, S(L, 18, 10, 6), 'z', bevel=BV(L, .03)); bx(P, s * 1.92, s * 1.98, 1.32, 1.42, -.2, .3, STEEL)
        if L == 0: [P.cyl(.045, .045, .02, (s * 1.95 + .13 * math.cos(k * math.pi / 3), 1.14 + .13 * math.sin(k * math.pi / 3), .73), '#121314@plain', 8, 'z') for k in range(6)]; P.cyl(.045, .045, .02, (s * 1.95, 1.14, .73), '#121314@plain', 8, 'z')
        # wheels and struts, steps, handles
        P.tube([(s * .8, 1.05, 1.0), (s * 1.18, .55, .95), (s * 1.22, .30, .95)], .055, STEEL, S(L, 8, 5, 4)); wheel(P, s * 1.30, .30, .95, .30, .20, L)
        if L == 0: bx(P, s * 1.0, s * 1.22, .78, .81, 1.3, 1.9, DARK); [bar(P, (s * .72, 1.10, z), (s * 1.08, .80, z), .018, DARK, 5) for z in (1.38, 1.82)]; P.box((.03, .04, .16), (s * 1.075, 1.72, .60), CH); P.tube([hskin(z, s * a, .002) for z, a in ((1.95, .95), (1.95, 1.5), (1.95, 2.1), (1.2, 2.15), (.62, 2.1), (.62, 1.5), (.62, .95))], .008, '#3a3f33@plain', 3)
    P.tube([(0, 2.35, -6.2), (0, 1.75, -6.35), (0, .30, -6.45)], .045, STEEL, S(L, 8, 5, 4)); wheel(P, 0, .22, -6.45, .22, .14, L)
    # tail fin, tailplane, beacon mast, chin gun and sensor ball
    wing(P, [(2.45, 0, -6.1, 1.5, .10), (3.5, 0, -6.75, 1.05, .10), (4.15, 0, -7.15, .72, .09)], OL2, S(L, 10, 6, 4), vertical=True)
    for s in (-1, 1): wing(P, [(0, 2.55, -5.9, .85, .10), (1.35, 2.55, -6.0, .62, .10)], OL, S(L, 10, 6, 4), s=s)
    P.sphere(.24, (0, .98, 3.35), DARK, S(L, 18, 10, 6), S(L, 12, 7, 4)); P.cyl(.09, .09, .02, (.05, .98, 3.585), '#3f6a80@glass', S(L, 12, 7, 5), 'z') if L < 2 else None
    P.cyl(.13, .16, .22, (0, .82, 2.7), DARK, S(L, 14, 8, 5)); [bar(P, (x, .74, 2.6), (x, .72, 3.75), .024, '#2a2c2e@paintedmetal', S(L, 8, 5, 4)) for x in (-.035, .035)]
    if L == 0: bar(P, (0, 2.62, 2.0), (0, 2.95, 1.7), .012, DARK, 5); bar(P, (0, 2.62, -4.4), (0, 3.0, -4.7), .012, DARK, 5); [bar(P, (s * .1, 2.45 + abs(hbat(2.8)[3]) * 0, 3.0), (s * .55, 2.22, 2.95), .012, DARK, 4) for s in (-1, 1)]
    return P
def rotor(L, R=6.4, blades=4, w=.40):
    P = Part(); P.cyl(.20, .24, .16, (0, 0, 0), STEEL, S(L, 16, 9, 6)); P.sphere(1, (0, .10, 0), DARK, S(L, 14, 8, 5), S(L, 8, 5, 3), (.22, .12, .22))
    for k in range(blades):
        M = turn(2 * math.pi * k / blades); bar(P, (.1, 0, 0), (.75, .02, 0), .045, STEEL, S(L, 8, 5, 4), M)
        q = Part(); wing(q, [(.6, .02, w * .3, w * .8, .12), (1.2, .02, w * .4, w, .12), (R * .92, .02, w * .4, w, .10), (R, .02, w * .3, w * .7, .08)], lambda j, i: '#d8b23c@paintedmetal' if j == 2 else '#2c2f2d@paintedmetal', S(L, 8, 5, 3)); P.merge(q, M)
    return P


# ==== ground vehicles =================================================================================
CON, SAND = '#b3ab9a@concrete', '#c7b48a@fabric'
def camo(P, seed=0.0):
    """Two-tone paint by position: faces in the base colour turn dark inside wavy bands."""
    for i, f in enumerate(P.f):
        if P.s[i] != OL: continue
        c = [sum(P.v[k][j] for k in f) / len(f) for j in range(3)]
        if math.sin(c[2] * 1.5 + seed + 1.3 * math.sin(c[0] * 1.3 + c[1] * 1.9)) + .5 * math.sin(c[2] * 3.1 + c[0] * 2 + seed) > .55: P.s[i] = OL2
    return P
def lamp(P, x, y, z, r, L, col='#f5f1e4@glass'): P.cyl(r * 1.2, r * 1.2, .06, (x, y, z), DARK, S(L, 14, 8, 6), 'z'); P.cyl(r, r, .02, (x, y, z + .035), col, S(L, 14, 8, 6), 'z')
def hatch(P, x, y, z, r, L): P.cyl(r * 1.1, r * 1.15, .05, (x, y, z), OL2, S(L, 20, 10, 7), bevel=BV(L, .01)); P.cyl(r, r, .06, (x, y + .04, z), OL, S(L, 20, 10, 7), bevel=BV(L, .015)); (P.tube([(x - r * .5, y + .07, z), (x - r * .5, y + .12, z), (x + r * .1, y + .12, z), (x + r * .1, y + .07, z)], .012, DARK, 5) if L == 0 else None)
def jerry(P, x, y, z, m=None): P.box((.17, .40, .32), (x, y, z), '#5a6048@paintedmetal', .03, m=m); P.box((.04, .05, .20), (x, y + .22, z), '#5a6048@paintedmetal', .01, m=m)
def aerial(P, x, y, z, h, L):
    if L < 2: P.cyl(.035, .045, .10, (x, y + .05, z), DARK, 8); P.tube([(x, y + .1, z), (x, y + h * .6, z - .03), (x, y + h, z - .14)], [.012, .009, .005], DARK, 4)


def tank(L):
    P = Part(); b = BV(L, .025)
    P.prism([(3.45, 1.02), (3.05, 1.22), (1.55, 1.58), (-3.25, 1.62), (-3.55, 1.30), (-3.30, .62), (-2.7, .42), (2.7, .42), (3.2, .62)], -1.04, 1.04, OL, 'x', b)
    for s in (-1, 1):
        bx(P, s * 1.02, s * 1.72, 1.24, 1.56, -3.4, 1.7, OL, b); P.prism([(1.7, 1.56), (3.35, 1.26), (3.5, 1.18), (3.35, 1.20), (1.7, 1.24)], s * 1.02, s * 1.72, OL, 'x')
        # track: belt round sprocket and idler, links up close
        pts = [(3.05, .98), (3.38, .80), (3.40, .52), (3.10, .22), (2.65, .06), (-2.65, .06), (-3.05, .22), (-3.38, .52), (-3.40, .80), (-3.10, 1.04), (-1.5, 1.02), (0, 1.0), (1.5, 1.02)]
        belt = [(s * 1.38, y, z) for z, y in pts]
        P.tube(belt, [(.30, .055)] * len(belt), RUB, S(L, 8, 6, 4), closed=True, up=(1, 0, 0)) if L else None
        if L == 0:
            V = [Vector((0, y, z)) for z, y in pts]; seg = [(V[k], V[(k + 1) % len(V)]) for k in range(len(V))]; tot = sum((q - p).length for p, q in seg); N = 78; at_ = 0; k = 0
            for i in range(N):
                d = tot * i / N
                while d > at_ + (seg[k][1] - seg[k][0]).length: at_ += (seg[k][1] - seg[k][0]).length; k += 1
                p, q = seg[k]; u = (q - p).normalized(); c = p + u * (d - at_); M = Matrix.Translation((s * 1.38, c.y, c.z)) @ Matrix.Rotation(math.atan2(-u.y, u.z), 4, 'X')
                P.box((.58, .055, .165), (0, 0, 0), '#34332f@steel', m=M); P.box((.56, .03, .04), (0, -.035 if True else 0, 0), '#242322@rubber', m=M)
        n = S(L, 20, 12, 7)
        for z in (2.45, 1.55, .65, -.25, -1.15, -2.05, -2.75)[:: 1 if L < 2 else 2]: P.lathe([(0, .17), (.10, .17), (.13, .10), (.26, .10), (.28, .16), (.36, .16), (.36, -.16), (0, -.16)], (s * 1.38, .43, z), [OL, OL, OL, OL, RUB, RUB, RUB], n, 'x', caps=False) if s > 0 else P.lathe([(0, .17), (.10, .17), (.13, .10), (.26, .10), (.28, .16), (.36, .16), (.36, -.16), (0, -.16)], (0, 0, 0), [OL, OL, OL, OL, RUB, RUB, RUB], n, 'x', caps=False, m=move(s * 1.38, .43, z) @ turn(math.pi))
        for z, y, r in ((3.08, .62, .32), (-3.08, .64, .32)):
            P.cyl(r, r, .30, (s * 1.38, y, z), OL2, n, 'x', bevel=BV(L, .02)); P.cyl(.10, .10, .36, (s * 1.38, y, z), STEEL, S(L, 12, 8, 5), 'x')
            if L == 0: [P.box((.34, .07, .06), (0, r + .02, 0), '#4a4945@steel', m=move(s * 1.38, y, z) @ turn(2 * math.pi * k / 11, 'X')) for k in range(11)]
        # skirts, mudflaps, lamps, tow hooks, stowage
        for k in range(5): z = 2.35 - k * 1.12; bx(P, s * 1.72, s * 1.76, .72, 1.42, z - 1.08, z, OL, BV(L, .012))
        bx(P, s * 1.08, s * 1.70, .78, 1.18, 3.47, 3.50, RUB); lamp(P, s * 1.35, 1.36, 3.28, .09, L); bx(P, s * 1.08, s * 1.68, 1.56, 1.86, -3.2, -1.9, OL, BV(L, .03))
        P.cyl(.05, .05, .02, (s * 1.45, 1.35, -3.42), '#a02a20@glass', 8, 'z')
        if L < 2: P.tube([(s * .75, .85, 3.36), (s * .75, .95, 3.56), (s * .75, .80, 3.60), (s * .75, .72, 3.40)], .035, STEEL, S(L, 8, 5))
    hatch(P, 0, 1.53, 1.72, .26, L)
    if L < 2:
        for k in range(9): bx(P, -.85, .85, 1.615, 1.64, -3.15 + k * .16, -3.07 + k * .16, DARK)
        for s in (-1, 1): P.lathe([(.16, 0), (.16, -.22), (.13, -.23), (.12, -.05)], (s * .55, 1.12, -3.46), '#4b4640@steel', S(L, 14, 8), 'z', caps=False)
        P.tube([(-.9, 1.66, -1.4), (-1.0, 1.66, 0), (-.85, 1.62, 1.3), (-.3, 1.50, 1.9)], .028, STEEL, 6)
        bx(P, -.5, .5, 1.0, 1.05, 3.38, 3.46, DARK)
    return camo(P, .4)
def turret(L):
    """Turret; origin on the ring, gun trunnion at (0, .38, 1.35)."""
    P = Part(); b = BV(L, .03); q = [(-.62, 1.75), (.62, 1.75), (1.38, .55), (1.42, -1.15), (1.05, -1.75), (-1.05, -1.75), (-1.42, -1.15), (-1.38, .55)]
    def slab(y0, y1, s0, s1): V = [(x * s0, y0, z * s0) for x, z in q] + [(x * s1, y1, z * s1) for x, z in q]; n = len(q); P.add(V, [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(k, (k + 1) % n, (k + 1) % n + n, k + n) for k in range(n)], OL, False)
    slab(.05, .42, .97, 1.0); slab(.42, .80, 1.0, .84); P.cyl(1.05, 1.05, .10, (0, .02, 0), DARK, S(L, 28, 14, 8))
    P.box((.95, .60, .50), (0, .38, 1.52), OL2, b); hatch(P, -.55, .81, -.25, .30, L); hatch(P, .50, .81, -.25, .27, L)
    P.cyl(.38, .42, .16, (.50, .84, -.25), OL, S(L, 22, 12, 7)); hatch(P, .50, .93, -.25, .29, L)
    if L < 2: [P.box((.16, .07, .05), (.50 + .41 * math.sin(k * math.pi / 4), .87, -.25 + .41 * math.cos(k * math.pi / 4)), '#24343c@glass', m=None) for k in range(8)]
    P.box((.34, .30, .42), (-.62, .95, .70), OL2, b); P.box((.24, .18, .02), (-.62, .97, .92), '#24343c@glass')  # sight
    for s in (-1, 1):
        for k in range(4 if L < 2 else 0): P.cyl(.045, .045, .24, (s * (1.20 + k * .055), .58 + (k % 2) * .11, .72 - k * .10), DARK, 8, rot=Matrix.Rotation(s * .5, 3, 'Y') @ Matrix.Rotation(1.1, 3, 'X'))
        bx(P, s * 1.30, s * 1.52, .22, .60, -1.2, -.2, OL, BV(L, .025)); aerial(P, s * .95, .74, -1.35, 2.1, L)
    if L < 2:  # basket, machine gun
        for y in (.20, .42, .64): P.tube([(-1.02, y, -1.72), (-1.02, y, -2.2), (1.02, y, -2.2), (1.02, y, -1.72)], .02, DARK, 5)
        for x in (-1.02, -.5, 0, .5, 1.02): bar(P, (x, .20, -2.2), (x, .64, -2.2), .016, DARK, 4)
        P.box((.62, .34, .38), (-.55, .38, -1.96), '#6a6a4e@fabric', BV(L, .08), 2); P.cyl(.14, .14, .9, (.45, .36, -1.96), '#7a7250@fabric', 12, 'x')
        bar(P, (.50, .95, .15), (.50, 1.18, .20), .025, STEEL, 6); P.box((.09, .12, .55), (.50, 1.22, .25), DARK, BV(L, .01)); bar(P, (.50, 1.24, .5), (.50, 1.24, 1.15), .02, DARK, 6); P.box((.14, .15, .20), (.39, 1.18, .30), '#5a6048@paintedmetal', BV(L, .01))
    return camo(P, 2.0)
def tankgun(L):
    """Pitches about its origin; muzzle at z 5.2."""
    P = Part(); n = S(L, 20, 11, 7); P.lathe([(.20, 0), (.22, .45), (.13, .55), (.125, 2.2), (.18, 2.25), (.18, 3.0), (.12, 3.05), (.105, 4.75), (.145, 4.78), (.145, 5.2), (.07, 5.2), (.07, 4.7)], (0, 0, 0), [OL, OL, OL, OL2, OL2, OL2, OL, DARK, DARK, DARK, DARK], n, 'z', caps=False)
    if L == 0: [P.box((.31, .10, .07), (0, 0, z), '#141516@plain') for z in (4.88, 5.02)]; P.lathe([(.135, 0), (.135, .05)], (0, 0, 1.3), DARK, n, 'z')
    return P
def apc(L):
    """8x8 hull; ring for a turret at (0, 1.98, -.55)."""
    P = Part(); b = BV(L, .03); P.prism([(3.65, .98), (3.45, 1.22), (2.1, 1.82), (-3.45, 1.96), (-3.62, 1.60), (-3.55, .75), (-3.1, .55), (3.0, .55)], -1.02, 1.02, OL, 'x', b)
    for s in (-1, 1):
        P.prism([(2.95, 1.18), (2.0, 1.80), (-3.45, 1.94), (-3.6, 1.60), (-3.58, 1.10)], s * 1.02, s * 1.32, OL, 'x', b)
        for z in (2.45, 1.15, -.95, -2.25): P.lathe([(.66, .16), (.70, .16), (.70, -.16), (.66, -.16)], (s * 1.18, .56, z), OL2, S(L, 20, 12, 8), 'x', caps=False, arc=(-.1, math.pi + .1)) if L == 0 else None
        for z in (2.45, 1.15, -.95, -2.25): P.cyl(.09, .09, .5, (s * .95, .52, z), DARK, S(L, 10, 6, 4), 'x')
        lamp(P, s * .82, 1.34, 3.30, .10, L); bx(P, s * .70, s * .94, 1.44, 1.47, 3.15, 3.42, DARK); P.cyl(.05, .05, .10, (s * 1.1, 1.62, -3.60), '#a02a20@glass', 8, 'z'); bx(P, s * 1.33, s * 1.56, 1.22, 1.55, -1.7, .4, OL2, BV(L, .03)); aerial(P, s * .95, 1.95, -3.1, 2.0, L)
        if L == 0: jerry(P, s * 1.44, 1.48, -2.35); jerry(P, s * 1.44, 1.48, -2.72); [bar(P, (s * 1.31, 1.22, z), (s * 1.37, 1.22, z), .012, DARK, 5) for z in (1.75, .95, .15)]; bar(P, (s * 1.37, 1.22, 1.8), (s * 1.37, 1.22, .1), .018, DARK, 5); P.box((.03, .30, .55), (s * 1.335, 1.45, 1.2), '#24343c@glass'); P.tube([(s * .5, .92, 3.56), (s * .5, 1.0, 3.74), (s * .5, .86, 3.78), (s * .5, .8, 3.60)], .03, STEEL, 6)
    for x in (-.52, .0, .52): P.box((.40, .16, .04), (x, 1.68, 2.42), '#24343c@glass', rot=Matrix.Rotation(-1.12, 3, 'X')) if L < 2 else None
    hatch(P, -.5, 1.86, 1.35, .27, L); hatch(P, .5, 1.86, 1.35, .27, L); bx(P, -.62, .62, .80, 1.74, -3.64, -3.60, OL2, BV(L, .015)); bx(P, -.62, -.56, 1.1, 1.4, -3.68, -3.62, STEEL) if L < 2 else None
    P.cyl(.10, .10, 1.2, (1.12, 1.98, 1.2), '#4b4640@steel', S(L, 12, 7, 5), 'z'); P.cyl(.62, .66, .10, (0, 1.96, -.55), DARK, S(L, 26, 14, 8)); return camo(P, 1.1)
def armywheel(L, R=.56, w=.36):
    """Outward face towards +x."""
    P = Part(); n = S(L, 30, 16, 9); P.lathe([(R * .55, -w / 2), (R * .88, -w / 2), (R, -w * .36), (R, w * .36), (R * .88, w / 2), (R * .55, w / 2)], (0, 0, 0), RUB, n, 'x', caps=False)
    if L == 0: [P.box((w * .42, .05, .075), (s * w * .22, R + .008, 0), RUB, m=turn(2 * math.pi * (k + (s > 0) * .5) / 26, 'X'), rot=Matrix.Rotation(s * .35, 3, 'Y')) for k in range(26) for s in (-1, 1)]
    P.lathe([(R * .57, w * .44), (R * .52, w * .30), (R * .30, w * .16), (R * .26, w * .34), (R * .18, w * .42), (0, w * .42)], (0, 0, 0), OL, S(L, 20, 12, 7), 'x', caps=False); P.lathe([(R * .57, -w * .4), (0, -w * .3)], (0, 0, 0), DARK, S(L, 16, 9, 6), 'x', caps=False)
    if L == 0: [P.cyl(.022, .022, .03, (w * .20, R * .40 * math.sin(k * math.pi / 4), R * .40 * math.cos(k * math.pi / 4)), STEEL, 6, 'x') for k in range(8)]
    return P
def aamount(L):
    """Yaws on the ring; guns pitch at (0, .62, .1)."""
    P = Part(); b = BV(L, .025); P.cyl(.58, .62, .16, (0, .08, 0), OL2, S(L, 26, 14, 8)); P.prism([(.35, .12), (.30, .75), (-.10, 1.05), (-1.25, 1.05), (-1.35, .12)], -.42, .42, OL, 'x', b)
    for s in (-1, 1): bx(P, s * .44, s * .58, .16, .86, -.30, .34, OL2, b); bx(P, s * .95, s * 1.32, .20, .70, -.95, .15, OL, b); bx(P, s * .56, s * .96, .34, .44, -.5, -.1, DARK)
    P.cyl(.10, .13, .55, (0, 1.30, -1.0), STEEL, S(L, 12, 7, 5)); P.prism([(-.72, -.24), (.72, -.24), (.80, 0), (.72, .24), (-.72, .24), (-.80, 0)], -.05, .05, OL2, 'z', BV(L, .015), m=move(0, 1.80, -.92) @ turn(-.12, 'X')); [bar(P, (x, 1.58, -.86), (x, 2.02, -.80), .012, STEEL, 4) for x in (-.5, -.25, 0, .25, .5)] if L == 0 else None
    P.sphere(.17, (0, 1.22, .08), DARK, S(L, 16, 9, 6), S(L, 10, 6, 4)); P.cyl(.09, .09, .02, (0, 1.22, .245), '#3f6a80@glass', 10, 'z') if L < 2 else None
    return camo(P, 3.0)
def aaguns(L):
    P = Part(); n = S(L, 12, 7, 5)
    for s in (-1, 1):
        P.box((.20, .26, .95), (s * .77, 0, -.05), OL2, BV(L, .025))
        for y in (-.055, .075): P.lathe([(.05, .4), (.045, .9), (.030, .95), (.026, 2.05), (.045, 2.08), (.045, 2.28), (.018, 2.28), (.018, 2.1)], (s * .77, y, 0), DARK, n, 'z', caps=False); P.tube([(s * .77, y, .42 + .02 * k) for k in range(2)], .06, STEEL, n)
        P.tube([(s * .72, -.10, -.2), (s * .80, -.30, -.25), (s * 1.0, -.25, -.3)], [(.10, .05)] * 3, '#b08a3c@steel', S(L, 6, 4, 3))
    P.cyl(.06, .06, 1.5, (0, 0, 0), STEEL, n, 'x'); return P
def sammount(L):
    P = Part(); P.cyl(.58, .62, .16, (0, .08, 0), OL2, S(L, 26, 14, 8)); [P.prism([(.45, .12), (.12, 1.10), (-.25, 1.10), (-.75, .12)], s * .62, s * .74, OL, 'x', BV(L, .02)) for s in (-1, 1)]; bx(P, -.62, .62, .16, .45, -1.1, .3, OL2, BV(L, .03))
    P.cyl(.07, .09, 1.5, (0, .95, -1.25), STEEL, S(L, 12, 7, 5)); P.lathe([(0, 0), (.32, .03), (.52, .12), (.62, .24), (.60, .25), (.50, .15), (.31, .06), (0, .03)], (0, 1.95, -1.25), OL, S(L, 24, 13, 8), 'z', caps=False); bar(P, (0, 1.95, -1.22), (0, 1.95, -.85), .015, DARK, 5); P.box((.08, .08, .08), (0, 1.95, -.84), DARK); return camo(P, 4.0)
def samtubes(L):
    """Four launch tubes, two each side, pitching about the origin; muzzles at z 2.0."""
    P = Part()
    for x in (-.98, -.36, .36, .98):
        P.box((.50, .50, 3.7), (x, .12, .15), OL, BV(L, .03)); P.box((.44, .44, .02), (x, .12, 2.005), '#8a3a2a@paintedmetal')
        if L < 2: [P.box((.54, .54, .07), (x, .12, z), OL2, BV(L, .01)) for z in (-1.4, 0, 1.5)]; P.box((.40, .40, .02), (x, .12, -1.71), DARK)
        if L == 0: P.box((.03, .30, .05), (x, .12, 2.03), OL2); P.box((.30, .03, .05), (x, .12, 2.03), OL2)
    bx(P, -1.2, 1.2, -.22, -.13, -.9, .9, DARK); P.cyl(.08, .08, 1.5, (0, 0, 0), STEEL, S(L, 12, 7, 5), 'x'); return camo(P, .8)
def jeep(L):
    P = Part(); b = BV(L, .03); P.prism([(2.25, .55), (2.25, 1.05), (.95, 1.15), (.85, .62), (-.75, .62), (-.8, 1.12), (-2.15, 1.12), (-2.15, .55), (-1.95, .45), (2.05, .45)], -.78, .78, OL, 'x', b)
    for s in (-1, 1):
        bx(P, s * .74, s * .80, .62, 1.08, -.75, .85, OL, b); bx(P, s * .78, s * 1.02, 1.02, 1.08, .95, 2.05, OL2, BV(L, .02)); bx(P, s * .78, s * 1.02, 1.02, 1.08, -2.0, -.85, OL2, BV(L, .02)); lamp(P, s * .52, .86, 2.27, .10, L); P.cyl(.045, .045, .02, (s * .62, .95, -2.16), '#a02a20@glass', 8, 'z')
        P.tube([(s * .74, 1.10, -.9), (s * .72, 1.85, -.95), (s * .60, 1.92, -.95), (0, 1.94, -.95)], .035, DARK, S(L, 8, 5, 4)); bar(P, (s * .72, 1.80, -.95), (s * .72, 1.15, -1.9), .03, DARK, S(L, 8, 5, 4)); P.tube([(s * .74, 1.10, .92), (s * .70, 1.62, .72), (0, 1.62, .72)], .028, OL2, S(L, 8, 5, 4))
        bx(P, s * .14, s * .60, .72, .86, -.35, .15, '#4b5040@fabric', BV(L, .04)); P.box((.46, .60, .10), (s * .37, 1.10, -.40), '#4b5040@fabric', BV(L, .04), rot=Matrix.Rotation(-.14, 3, 'X')); (bx(P, s * .82, s * .98, 1.30, 1.42, .90, .93, DARK), bar(P, (s * .71, 1.24, .88), (s * .86, 1.34, .90), .012, DARK, 5)) if L < 2 else None
    P.box((1.40, .44, .02), (0, 1.36, .82), 'pane@glass' if False else '#8fa7ae@glass', rot=Matrix.Rotation(-.36, 3, 'X')); bx(P, -.72, .72, .95, 1.12, .62, .90, DARK, BV(L, .02)); P.tube([(.37 + .17 * math.sin(k * math.pi / 6), 1.14 + .15 * math.cos(k * math.pi / 6), .50 + .07 * math.cos(k * math.pi / 6)) for k in range(12)], .014, DARK, 5, closed=True) if L < 2 else None
    bx(P, -.50, .50, .60, .98, 2.25, 2.28, DARK); [bx(P, x - .02, x + .02, .62, .96, 2.27, 2.30, OL) for x in (-.36, -.24, -.12, 0, .12, .24, .36)] if L == 0 else None
    bx(P, -.92, .92, .50, .62, 2.28, 2.40, DARK, BV(L, .02)); bx(P, -.92, .92, .50, .62, -2.30, -2.16, DARK, BV(L, .02)); P.merge(armywheel(max(L, 1), .38, .24), move(0, .98, -2.30) @ turn(math.pi / 2)); [P.cyl(.07, .07, 1.9, (0, .43, z), DARK, 8, 'x') for z in (1.45, -1.40)]
    bar(P, (0, 1.0, -1.35), (0, 1.95, -1.35), .04, STEEL, S(L, 8, 5, 4)); P.box((.10, .13, .60), (0, 2.02, -1.25), DARK, BV(L, .01)); bar(P, (0, 2.04, -.95), (0, 2.04, -.20), .022, DARK, 6); P.box((.12, .16, .22), (-.10, 1.98, -1.2), '#5a6048@paintedmetal'); aerial(P, -.7, 1.1, -2.0, 1.8, L)
    if L == 0: jerry(P, .55, 1.32, -1.9)
    return camo(P, 2.6)
def truck(L):
    P = Part(); b = BV(L, .03); bx(P, -.45, .45, .62, .82, -3.6, 3.3, DARK)
    P.prism([(3.65, .75), (3.68, 1.45), (3.45, 1.62), (2.45, 1.75), (2.10, 2.45), (1.35, 2.50), (1.30, .75)], -1.12, 1.12, OL, 'x', b); P.box((1.86, .62, .02), (0, 2.10, 2.31), '#24343c@glass', rot=Matrix.Rotation(-.46, 3, 'X'))
    for s in (-1, 1):
        P.prism([(2.05, 1.72), (1.90, 2.32), (1.50, 2.35), (1.50, 1.72)], s * 1.125 - .01, s * 1.125 + .01, '#24343c@glass', 'x'); bx(P, s * 1.0, s * 1.28, 1.12, 1.18, 1.95, 3.45, OL2, BV(L, .02)); lamp(P, s * .82, 1.15, 3.70, .11, L); (bx(P, s * 1.20, s * 1.40, 1.75, 2.10, 2.30, 2.34, DARK, BV(L, .01)), [bar(P, (s * 1.10, y, 2.0), (s * 1.24, y + .04, 2.30), .014, DARK, 5) for y in (1.78, 2.02)]) if L < 2 else None
        bx(P, s * 1.13, s * 1.16, 1.05, 1.68, 1.48, 1.50, DARK) if L == 0 else None; bx(P, s * 1.0, s * 1.24, .55, .62, 1.4, 1.9, DARK); [bx(P, s * 1.04, s * 1.10, .58, .80, z, z + .05, DARK) for z in (1.42, 1.83)]; P.cyl(.05, .05, .02, (s * .9, .98, -3.66), '#a02a20@glass', 8, 'z'); P.cyl(.24, .24, .9, (s * .82, .75, .45), OL2, S(L, 14, 8, 5), 'z')
    P.cyl(.07, .07, 1.9, (-.95, 1.85, 1.16), '#4b4640@steel', S(L, 10, 6, 5)); [bar(P, (-.95, y, 1.16), (-.95, y, 1.34), .025, DARK, 5) for y in (1.25, 2.15)]; bx(P, -1.0, 1.0, .72, .92, 3.62, 3.82, DARK, BV(L, .02)); [bx(P, x - .03, x + .03, .95, 1.40, 3.68, 3.71, DARK) for x in [-.45 + .15 * k for k in range(7)]] if L < 2 else None
    bx(P, -1.22, 1.22, .92, 1.05, -3.65, 1.05, OL2, b); [bx(P, s * 1.18, s * 1.22, 1.05, 1.60, -3.65, 1.05, OL, b) for s in (-1, 1)]; bx(P, -1.2, 1.2, 1.05, 1.60, -3.65, -3.60, OL, b)
    m = S(L, 16, 10, 6); hoop = lambda z, g=0: [(1.2 * math.copysign(abs(math.cos(a)) ** .45, math.cos(a)), 1.58 + (1.28 + g) * abs(math.sin(a)) ** .45, z) for a in (math.pi * k / m for k in range(m + 1))]
    zs = [1.05 - 4.68 * k / S(L, 10, 5, 2) for k in range(S(L, 10, 5, 2) + 1)]; P.grid([hoop(z, -.035 * (k % 2)) for k, z in enumerate(zs)], '#6f6f50@fabric', True, True); P.add(hoop(1.05), [tuple(reversed(range(m + 1)))], '#64644a@fabric', False); P.add(hoop(-3.60), [tuple(range(m + 1))], '#232420@fabric', False)
    [P.cyl(.09, .09, 2.0, (0, .52, z), DARK, 8, 'x') for z in (2.70, -1.55, -2.75)]; return camo(P, 5.0)


# ==== the garrison ====================================================================================
def windowrow(P, xs, y0, y1, z, L, kind='office', m=None, w=1.5):
    for x in xs:
        if L < 2: pane(P, x - w / 2, x + w / 2, y0, y1, z + .02, kind, y0 - .9, 1, m); bx(P, x - w / 2 - .06, x + w / 2 + .06, y0 - .10, y0, z - .02, z + .09, '#8f8c80@concrete', 0, m); [bx(P, x + a, x + b2, y0, y1, z, z + .06, '#4a4f48@paintedmetal', 0, m) for a, b2 in ((-w / 2 - .05, -w / 2), (w / 2, w / 2 + .05), (-.02, .02))]; bx(P, x - w / 2 - .05, x + w / 2 + .05, y1, y1 + .06, z, z + .06, '#4a4f48@paintedmetal', 0, m)
        else: P.add([tuple((m or Matrix.Identity(4)) @ Vector(p)) for p in ((x - w / 2, y0, z + .02), (x + w / 2, y0, z + .02), (x + w / 2, y1, z + .02), (x - w / 2, y1, z + .02))], [(0, 1, 2, 3)], '#3b4a52@glass', False)
def aircon(P, x, y, z, L, m=None): P.box((.9, .75, .42), (x, y, z), '#c9c6ba@paintedmetal', BV(L, .02), m=m); P.cyl(.28, .28, .03, (x - .1, y, z + .22), DARK, S(L, 14, 8, 6), 'z', m=m)
def barracks(L):
    """30 x 11, two floors, doors on +z."""
    P = Part(); W, D, H = 30, 11, 6.2; wl = 'wall@render'; bx(P, -W / 2 - .1, W / 2 + .1, 0, .35, -D / 2 - .1, D / 2 + .1, CON); bx(P, -W / 2, W / 2, .3, H, -D / 2, D / 2, wl); bx(P, -W / 2 - .04, W / 2 + .04, 3.12, 3.30, -D / 2 - .04, D / 2 + .04, 'trim@paintedmetal')
    e, r = .55, 2.1; P.prism([(-D / 2 - e, H - .05), (0, H + r), (D / 2 + e, H - .05), (D / 2 + e, H + .10), (0, H + r + .16), (-D / 2 - e, H + .10)], -W / 2 - e, W / 2 + e, 'roof@corrugated', 'x'); [P.add([(s * W / 2, H, -D / 2), (s * W / 2, H, D / 2), (s * W / 2, H + r - .05, 0)], [(0, 1, 2)] if s < 0 else [(2, 1, 0)], wl, False) for s in (-1, 1)]; P.tube([(-W / 2 - e, H + r + .14, 0), (W / 2 + e, H + r + .14, 0)], .10, 'trim@paintedmetal', S(L, 8, 5, 4))
    xs = [-13.2 + 2.4 * k for k in range(12)]; front = [x for x in xs if abs(x) > 1.4 and abs(abs(x) - 9.6) > .9]
    windowrow(P, front, 1.25, 2.55, D / 2, L, 'home'); windowrow(P, xs, 4.25, 5.5, D / 2, L, 'home'); back = turn(math.pi); windowrow(P, xs, 1.25, 2.55, D / 2, L, 'home', back); windowrow(P, xs, 4.25, 5.5, D / 2, L, 'home', back)
    for x in (0, -9.6, 9.6):
        bx(P, x - .55, x + .55, .35, 2.55, D / 2 - .02, D / 2 + .05, 'trim@paintedmetal', BV(L, .02)); bx(P, x - 1.2, x + 1.2, 0, .32, D / 2, D / 2 + 1.4, CON); bx(P, x - 1.3, x + 1.3, 2.80, 2.92, D / 2, D / 2 + 1.5, 'roof@corrugated'); [bar(P, (x + s * 1.15, .32, D / 2 + 1.35), (x + s * 1.15, 2.8, D / 2 + 1.35), .045, 'trim@paintedmetal', S(L, 8, 5, 4)) for s in (-1, 1)]; P.cyl(.03, .03, .14, (x + .40, 1.35, D / 2 + .07), CH, 6, 'x') if L == 0 else None
    for x in (-W / 2 + .2, W / 2 - .2): [P.cyl(.05, .05, H, (x, H / 2, z), '#8f8c80@paintedmetal', S(L, 8, 5, 4)) for z in (D / 2 + .08, -D / 2 - .08)]
    [aircon(P, x, .75, D / 2 + .30, L, back) for x in (-11.8, -4.6, 2.6, 9.8)] if L < 2 else None; return P
def depot(L):
    """Vehicle hall 26 x 16, three bays on +z; the middle door is open."""
    P = Part(); W, D, H = 26, 16, 6.4; w = 'wall@corrugated'; t = .25; bx(P, -W / 2 - .2, W / 2 + .2, 0, .12, -D / 2 - .2, D / 2 + 1.2, CON)
    bx(P, -W / 2, W / 2, .1, H, -D / 2, -D / 2 + t, w); [bx(P, s * W / 2, s * (W / 2 - t), .1, H, -D / 2, D / 2, w) for s in (-1, 1)]; bx(P, -W / 2, W / 2, 4.7, H, D / 2 - t, D / 2, w); [bx(P, x - .7, x + .7, .1, 4.75, D / 2 - t, D / 2, w) for x in (-W / 2 + .7, -4.1, 4.1, W / 2 - .7)]
    P.prism([(-D / 2 - .5, H - .05), (0, H + 2.0), (D / 2 + .5, H - .05), (D / 2 + .5, H + .1), (0, H + 2.15), (-D / 2 - .5, H + .1)], -W / 2 - .4, W / 2 + .4, 'roof@corrugated', 'x'); [P.add([(s * W / 2, H, -D / 2), (s * W / 2, H, D / 2), (s * W / 2, H + 1.95, 0)], [(0, 1, 2)] if s < 0 else [(2, 1, 0)], w, False) for s in (-1, 1)]
    for x, op in ((-8.2, 0), (0, 1), (8.2, 0)):
        if op: P.cyl(.32, .32, 6.6, (x, 4.55, D / 2 - .5), '#8f8c80@paintedmetal', S(L, 14, 8, 6), 'x')
        else: [bx(P, x - 3.4, x + 3.4, .12 + k * .46, .54 + k * .46, D / 2 - .16, D / 2 - .10, 'door@paintedmetal', BV(L, .015)) for k in range(10)] if L < 2 else bx(P, x - 3.4, x + 3.4, .1, 4.7, D / 2 - .16, D / 2 - .1, 'door@paintedmetal')
        lamp(P, x, 5.3, D / 2 + .08, .16, L)
    bx(P, -W / 2 + .3, W / 2 - .3, .12, .14, -D / 2 + .3, D / 2 - .3, '#8a867b@concrete')
    if L < 2:
        [beam(P, (x, H - .1, -D / 2 + .3), (x, H - .1, D / 2 - .3), .14, .22, STEEL) for x in (-8, -4, 0, 4, 8)]; bx(P, -3.2, 3.2, .14, 1.05, -D / 2 + .4, -D / 2 + 1.2, '#5a6048@paintedmetal', BV(L, .02)); [bx(P, x - .5, x + .5, 1.05, 1.5, -D / 2 + .5, -D / 2 + .9, c, BV(L, .02)) for x, c in ((-2.2, '#b8322a@paintedmetal'), (0, '#3d5f8a@paintedmetal'), (1.9, '#c7a13c@paintedmetal'))]
    return P
def shelter(L):
    """Hardened aircraft shelter: 19 wide, 24 deep, open towards +z."""
    P = Part(); n = S(L, 22, 12, 8); D = 12; arch = lambda r, h, z: [(r * math.cos(math.pi * k / n), max(0, h * math.sin(math.pi * k / n) ** .85), z) for k in range(n + 1)]
    out, inn = (9.9, 7.6), (9.0, 6.8); P.grid([arch(*out, z) for z in (D, D * .33, -D * .33, -D)], CON, True, True); P.grid([arch(*inn, z) for z in (D, 0, -D + .5)], '#a39c8c@concrete', True, False); P.grid([arch(*out, D), arch(*inn, D)], '#8a8476@concrete', False, True)
    P.add(arch(*out, -D), [tuple(range(n + 1))], CON, False); P.add(arch(*inn, -D + .5), [tuple(reversed(range(n + 1)))], '#958e7f@concrete', False); P.tube(arch(9.45, 7.25, D + .12), [(.32, .5)] * (n + 1), '#9a9484@concrete', S(L, 8, 6, 4), up=(0, 0, 1))
    bx(P, -9, 9, -.05, .02, -D + .4, D + .5, '#8a867b@concrete'); [bx(P, s * 9.1, s * 10.9, 0, 3.0, D - 1.6, D + .2, CON, BV(L, .08)) for s in (-1, 1)]
    if L < 2:
        for z in (8, 4, 0, -4, -8): P.tube(arch(9.02, 6.82, z), .07, '#7d7768@steel', 5); [P.box((.25, .10, 1.2), (s * 3.2, 6.45, z), '#fff3cf@plain!') for s in (-1, 1)]
        bx(P, -8.4, -7.6, .02, 1.1, -10.8, -8.0, '#c8553e@paintedmetal', BV(L, .03)); bx(P, 7.3, 8.3, .02, .95, -10.9, -8.6, '#5a6048@paintedmetal', BV(L, .03)); P.cyl(.35, .35, .95, (6.6, .5, -10.6), '#3d5f8a@paintedmetal', 14); [bx(P, s * 9.0, s * 9.25, 3.0, 3.35, D + .1, D + .3, '#d8a02c@paintedmetal') for s in (-1, 1)]
    return P
def tower(L):
    P = Part(); H = 13.5; bx(P, -3.6, 3.6, 0, 4.0, -3.6, 3.6, 'wall@render', BV(L, .05)); bx(P, -2.6, 2.6, 4, H, -2.6, 2.6, 'wall@render'); [bx(P, s * 2.55, s * 2.85, 4, H, z - .3, z + .3, CON) for s in (-1, 1) for z in (-2.3, 2.3)]
    n = 8; oc = lambda r, y: [(r * math.sin(math.pi * (2 * k + 1) / n), y, r * math.cos(math.pi * (2 * k + 1) / n)) for k in range(n)]
    def band(r0, y0, r1, y1, slot): a, b = oc(r0, y0), oc(r1, y1); P.grid([a + [a[0]], b + [b[0]]], slot, False, True)
    band(2.6, H - 1.2, 4.9, H, 'wall@render'); P.add(oc(4.9, H + .25), [tuple(range(n))], CON, False); band(4.9, H, 4.9, H + .25, CON); band(3.7, H + .25, 3.75, H + 1.15, 'trim@paintedmetal'); band(3.75, H + 1.15, 4.3, H + 3.2, '#2f4750@glass'); band(4.3, H + 3.2, 4.8, H + 3.25, CON); band(4.8, H + 3.25, 4.7, H + 3.65, 'trim@paintedmetal'); P.add(oc(4.7, H + 3.65), [tuple(range(n))], '#8d8a84@concrete', False)
    a, b = oc(3.77, H + 1.15), oc(4.33, H + 3.2); [bar(P, a[k], b[k], .06, '#4a4f48@paintedmetal', S(L, 6, 4, 3)) for k in range(n)]
    if L < 2: r = oc(4.75, H + 1.25); [bar(P, r[k], r[(k + 1) % n], .03, STEEL, 5) for k in range(n)]; [bar(P, (x, H + .25, z), (x, y, z), .025, STEEL, 5) for x, y, z in r]; [bar(P, (r[k][0], H + .75, r[k][2]), (r[(k + 1) % n][0], H + .75, r[(k + 1) % n][2]), .02, STEEL, 4) for k in range(n)]
    bx(P, -.55, .55, 0, 2.2, 3.58, 3.66, 'trim@paintedmetal'); windowrow(P, (-2.2, 2.2), 1.3, 2.7, 3.6, L, 'office'); [windowrow(P, (0,), y, y + 1.2, 2.6, L, 'office', turn(f), .9) for y in (5.4, 8.6) for f in (0, math.pi)]
    bar(P, (0, H + 3.6, 0), (0, H + 8.2, 0), .07, STEEL, 6); [bar(P, (-.7 + .3 * k, H + 5.2 + k * .8, 0), (.7 - .3 * k, H + 5.2 + k * .8, 0), .03, STEEL, 5) for k in range(3)]; P.sphere(.16, (0, H + 8.3, 0), '#d2331f@glass', 10, 7); P.cyl(.5, .5, .35, (2.2, H + 3.80, 1.2), '#c9c6ba@paintedmetal', S(L, 16, 9, 6)); return P
def dome(L):
    P = Part(); [bar(P, (s * 2.2, 0, t * 2.2), (s * 1.5, 7, t * 1.5), .13, STEEL, S(L, 8, 5, 4)) for s in (-1, 1) for t in (-1, 1)]
    for y0, y1 in ((0, 2.3), (2.3, 4.6), (4.6, 7)):
        q = lambda y: 2.2 - .1 * y
        for M in [turn(k * math.pi / 2) for k in range(4)]: bar(P, (-q(y0), y0, q(y0)), (q(y1), y1, q(y1)), .055, STEEL, S(L, 6, 4, 3), M); bar(P, (-q(y1), y1, q(y1)), (q(y1), y1, q(y1)), .055, STEEL, S(L, 6, 4, 3), M)
    P.cyl(2.7, 2.7, .3, (0, 7.15, 0), CON, S(L, 24, 14, 9)); P.sphere(2.6, (0, 9.2, 0), '#e9e6da@panel', S(L, 16, 12, 9), S(L, 10, 7, 5), smooth=False) if False else None
    q = Part(); q.sphere(2.6, (0, 9.25, 0), '#e9e6da@panel', S(L, 18, 14, 9), S(L, 11, 8, 6)); q.sm = [False] * len(q.sm); P.merge(q); bx(P, -1.4, 1.4, 0, 2.3, -1.2, 1.2, 'wall@render', BV(L, .04)); bx(P, -.45, .45, 0, 2.0, 1.18, 1.25, 'trim@paintedmetal'); return P
def dish(L):
    """Search radar that turns: origin at the bearing."""
    P = Part(); P.cyl(.22, .30, .5, (0, .2, 0), STEEL, S(L, 14, 8, 6)); rows = [[(x, y + .75, .45 * (x / 2.6) ** 2 + .25 * (y / .9) ** 2 - .1) for x in [-2.6 + 5.2 * i / S(L, 14, 8, 4) for i in range(S(L, 14, 8, 4) + 1)]] for y in [-.05 + 1.25 * j / S(L, 5, 3, 2) for j in range(S(L, 5, 3, 2) + 1)]]
    P.grid(rows, OL, True, False); P.grid([[(x, y, z - .05) for x, y, z in r] for r in rows], OL2, True, True); bar(P, (0, .5, 0), (0, .9, 1.4), .05, STEEL, 6); P.box((.6, .18, .18), (0, .95, 1.42), DARK, BV(L, .02)); [bar(P, (x, .75, -.05 + .45 * (x / 2.6) ** 2), (0, .5, -.35), .035, STEEL, 5) for x in (-1.8, -.9, .9, 1.8)] if L < 2 else None; return P
def watch(L):
    P = Part(); H = 7.5; [beam(P, (s * 1.7, 0, t * 1.7), (s * 1.35, H, t * 1.35), .20, .20, '#7a5b42@timber', BV(L, .015)) for s in (-1, 1) for t in (-1, 1)]
    for k in range(4): M = turn(k * math.pi / 2); [beam(P, (-1.65 + .05 * y0, y0, 1.68 - .05 * y0), (1.65 - .05 * y1, y1, 1.68 - .05 * y1), .08, .14, '#8a6a48@timber', 0, M) for y0, y1 in ((.5, 3.6), (3.8, 7.0))]
    bx(P, -2.1, 2.1, H, H + .16, -2.1, 2.1, '#8a6a48@timber'); [P.box((4.1, .95, .08), (0, H + .62, 2.02), 'trim@paintedmetal', BV(L, .015), m=turn(k * math.pi / 2)) for k in range(4)]; [bar(P, (s * 1.95, H, t * 1.95), (s * 1.95, H + 2.5, t * 1.95), .06, '#7a5b42@timber', 5) for s in (-1, 1) for t in (-1, 1)]
    ap = (0, H + 3.4, 0); c = [(-2.5, H + 2.45, -2.5), (2.5, H + 2.45, -2.5), (2.5, H + 2.45, 2.5), (-2.5, H + 2.45, 2.5)]; P.add([ap] + c, [(0, 2, 1), (0, 3, 2), (0, 4, 3), (0, 1, 4), (1, 2, 3, 4)], 'roof@corrugated', False)
    P.cyl(.24, .24, .40, (1.5, H + 1.45, 2.0), DARK, S(L, 14, 8, 6), 'z'); P.cyl(.21, .21, .02, (1.5, H + 1.45, 2.21), '#fff3cf@glass', S(L, 14, 8, 6), 'z')
    for s in (-1, 1): bar(P, (-2.25, 0, s * .22 - 1.2), (-2.1, H + 1.2, s * .22 - 1.2), .03, STEEL, 5)
    [bar(P, (-2.25 + .017 * y * .1, y, -1.42), (-2.25 + .017 * y * .1, y, -.98), .02, STEEL, 4) for y in [.35 + .4 * k for k in range(18)]] if L < 2 else None; return P
def guard(L):
    P = Part(); bx(P, -2.4, 2.4, 0, .18, -1.9, 1.9, CON); bx(P, -2.2, 2.2, .15, 1.05, -1.6, 1.6, 'wall@render'); [bx(P, s * 2.2, s * 2.0, 1, 2.7, t * 1.6, t * 1.4, 'wall@render') for s in (-1, 1) for t in (-1, 1)]; bx(P, -2.2, 2.2, 2.35, 2.75, -1.6, 1.6, 'wall@render'); [bx(P, -2.0, 2.0, 1.05, 2.35, t * 1.56, t * 1.52, '#8fa7ae@glass') for t in (-1, 1)]; [bx(P, s * 2.16, s * 2.12, 1.05, 2.35, -1.4, 1.4, '#8fa7ae@glass') for s in (-1, 1)]
    bx(P, -3.0, 3.0, 2.75, 2.92, -2.4, 2.4, 'trim@paintedmetal', BV(L, .03)); bx(P, 2.18, 2.26, .18, 2.3, -.5, .45, 'trim@paintedmetal'); bx(P, -1.2, 1.2, .9, .96, -1.4, -.7, '#8a6a48@timber'); [bx(P, x, x + 1.0, 1.72, 1.76, 1.6, 1.61, DARK) for x in ()]; P.cyl(.11, .11, .14, (0, 2.99, 0), '#e08a1e@glass', 10); aircon(P, 0, 3.25, -1.4, L); return P
def armpost(L): P = Part(); bx(P, -.28, .28, 0, 1.15, -.28, .28, 'trim@paintedmetal', BV(L, .03)); bx(P, -.45, .45, 0, .08, -.45, .45, CON); P.cyl(.07, .07, .06, (0, 1.0, .29), '#d2331f@glass', 10, 'z'); return P
def arm(L):
    """Boom gate: pivots about z at the origin, reaches +x 7 m."""
    P = Part(); [bx(P, .1 + k * .69, .1 + (k + 1) * .69, -.05, .05, -.03, .03, '#d2331f@paintedmetal' if k % 2 else '#f0ece0@paintedmetal') for k in range(10)]; bx(P, -.7, -.05, -.16, .16, -.09, .09, DARK, BV(L, .02)); P.cyl(.18, .18, .014, (3.5, 0, .04), '#d2331f@paintedmetal', 16, 'z'); return P
def razor(L):
    P = Part(); n = S(L, 90, 36, 10); R = .24; P.tube([(-1.5 + 3 * k / n, .26 + R * math.sin(k * 2 * math.pi * 9 / n), R * math.cos(k * 2 * math.pi * 9 / n)) for k in range(n + 1)], .010 if L < 2 else .02, '#b8bcc0@steel', 3)
    if L == 0: [P.box((.05, .035, .004), (-1.5 + 3 * k / n, .26 + R * math.sin(k * 2 * math.pi * 9 / n), R * math.cos(k * 2 * math.pi * 9 / n)), '#b8bcc0@steel') for k in range(0, n, 3)]
    bar(P, (-1.5, 0, 0), (-1.5, .42, 0), .02, STEEL, 4); return P
def tee(L): P = Part(); P.prism([(-.55, 0), (-.55, .18), (-.16, .42), (-.12, 2.6), (.12, 2.6), (.16, .42), (.55, .18), (.55, 0)], -.98, .98, CON, 'x', BV(L, .02)); return P
def bags(L):
    P = Part(); r = random.Random(5)
    for row in range(4):
        n = 13; off = .5 * (row % 2)
        for k in range(n - row % 2): a = math.pi * (k + off) / (n - 1) * 1.05 - .08; M = move(2.4 * math.cos(a), .14 + row * .24, 2.4 * math.sin(a)) @ turn(-a + math.pi / 2 + r.uniform(-.08, .08)); P.box((.62, .26, .38), (0, 0, 0), ('#c7b48a@fabric', '#bba77c@fabric', '#cdbb93@fabric')[r.randrange(3)], .11 if L == 0 else .09 if L == 1 else 0, 2 if L == 0 else 1, m=M)
    return P
def bunker(L):
    """Earth-covered store, door on +z."""
    P = Part(); n = S(L, 20, 12, 7); hump = lambda t: [((6.5 + 2.2 * t) * math.cos(math.pi * k / n), 4.6 * (1 - .55 * t) * math.sin(math.pi * k / n) ** .9, 5.0 - 11 * t) for k in range(n + 1)]; P.grid([hump(t / 6) for t in range(7)] + [[(x * .5, 0, -8.5) for x, y, z in hump(1)]], '#7f9a4e@grass', True, True); bx(P, -4.2, 4.2, 0, 4.9, 4.7, 5.3, CON, BV(L, .06)); [P.prism([(5.0, 0), (5.0, 4.4), (9.0, .6), (9.0, 0)], s * 4.2 - .2, s * 4.2 + .2, CON, 'x', BV(L, .04)) for s in (-1, 1)]; [P.prism([(s * 4.0, 0), (s * 4.0, 4.45), (s * 5.6, 3.05), (s * 6.75, 1.2), (s * 6.95, 0)], 4.75, 5.12, CON, 'z', BV(L, .04)) for s in (-1, 1)]
    [bx(P, s * .04, s * 1.5, .05, 3.2, 5.28, 5.38, 'trim@paintedmetal', BV(L, .02)) for s in (-1, 1)]; [bar(P, (s * .25, 1.2, 5.40), (s * .25, 1.9, 5.40), .03, STEEL, 5) for s in (-1, 1)]; lamp(P, 0, 3.75, 5.34, .13, L); bx(P, -2.6, -2.0, 1.4, 2.0, 5.3, 5.33, '#d8a02c@paintedmetal'); return P
def flag(L): P = Part(); P.cyl(.05, .09, 11, (0, 5.5, 0), '#e6e4da@paintedmetal', S(L, 12, 7, 5)); P.sphere(.11, (0, 11.08, 0), '#c7a13c@steel', 10, 7); P.cyl(.7, .9, .3, (0, .15, 0), CON, S(L, 20, 12, 7), bevel=BV(L, .03)); bar(P, (.09, 1.2, 0), (.09, 10.8, 0), .008, '#d8d4c6@fabric', 3); return P
def mast(L): P = Part(); P.cyl(.10, .20, 13, (0, 6.5, 0), STEEL, S(L, 12, 7, 5)); bx(P, -1.5, 1.5, 12.7, 12.85, -.08, .08, STEEL); [(P.box((.55, .40, .22), (x, 13.05, .15), DARK, BV(L, .02), rot=Matrix.Rotation(.6, 3, 'X')), P.box((.46, .32, .02), (x, 12.98, .25), '#fff3cf@glass', rot=Matrix.Rotation(.6, 3, 'X'))) for x in (-1.15, -.4, .4, 1.15)]; P.cyl(.4, .4, .2, (0, .1, 0), CON, 12); return P
def tent(L):
    P = Part(); c, d = '#7c7a58@fabric', '#6a6849@fabric'; W, D, H, e = 3.0, 4.5, 2.9, 1.7; n = S(L, 6, 3, 1)
    for s in (-1, 1): P.grid([[(s * W * j / n, H - (H - e) * j / n - .10 * math.sin(math.pi * j / n), z) for j in range(n + 1)] for z in (D, 0, -D)], c, True, s < 0); P.grid([[(s * W, e, z), (s * (W + .1), .02, z)] for z in (D, 0, -D)], d, True, s < 0); [bar(P, (s * W, e, z), (s * (W + 1.3), 0, z), .012, '#d8d4c6@fabric', 3) for z in (D, 0, -D)]
    for z, f in ((D, 1), (-D, -1)): V = [(-W - .1, .02, z), (-.7, .02, z), (-.35, 2.2, z), (.35, 2.2, z), (.7, .02, z), (W + .1, .02, z), (W, e, z), (0, H, z), (-W, e, z)]; F = [(0, 1, 2, 8), (2, 7, 8), (2, 3, 7), (3, 6, 7), (3, 4, 5, 6)] if f > 0 else [(0, 1, 4, 5, 6, 8), (6, 7, 8)]; P.add(V, [g if f > 0 else tuple(reversed(g)) for g in F], d, False)
    for z in (D, -D): bar(P, (0, 0, z), (0, H, z), .04, '#8a6a48@timber', 5)
    bx(P, -W, W, .01, .04, -D, D, '#6d6a55@fabric'); return P
def crate(L): P = Part(); P.box((1.2, .55, .6), (0, .30, 0), '#6b7050@timber', BV(L, .015)); [bx(P, x - .05, x + .05, .02, .59, -.32, .32, '#59603f@timber') for x in (-.45, .45)]; [P.tube([(s * .60, .36, -.1), (s * .67, .36, -.07), (s * .67, .36, .07), (s * .60, .36, .1)], .015, '#c7b48a@fabric', 4) for s in (-1, 1)] if L == 0 else None; return P
def drum(L): P = Part(); n = S(L, 22, 12, 8); P.lathe([(0, .88), (.27, .88), (.29, .90), (.295, .86), (.285, .60), (.30, .59), (.285, .58), (.285, .31), (.30, .30), (.285, .29), (.295, .02), (0, 0)], (0, 0, 0), 'paint@paintedmetal', n, caps=False); return P
def board(L): P = Part(); [bar(P, (s * .8, 0, 0), (s * .8, 2.2, 0), .05, '#7a5b42@timber', 5) for s in (-1, 1)]; bx(P, -1, 1, .5, 2.4, -.03, .03, '#e6dfc9@timber'); [P.lathe([(r, 0), (r * .66 if k < 3 else 0, .001)], (0, 1.45, .035 + k * .002), c, S(L, 28, 16, 9), 'z', caps=False) for k, (r, c) in enumerate(((.85, '#33506e@plain'), (.62, '#e6dfc9@plain'), (.42, '#c8553e@plain'), (.2, '#e2b33a@plain')))]; return P
def pad(L):
    P = Part(); n = S(L, 40, 24, 14); P.cyl(9, 9.1, .10, (0, .03, 0), '#77746b@concrete', n); P.lathe([(7.6, .085), (7.1, .086)], (0, 0, 0), '#efe9da@paintedmetal', n, caps=False); [bx(P, *q, .084, .09, *z, '#efe9da@paintedmetal') for q, z in (((-2.2, -1.5), (-2.6, 2.6)), ((1.5, 2.2), (-2.6, 2.6)), ((-1.5, 1.5), (-.35, .35)))]; [P.cyl(.10, .13, .10, (8.4 * math.cos(k * math.pi / 6), .13, 8.4 * math.sin(k * math.pi / 6)), '#5fc46a@glass', 8) for k in range(12)] if L < 2 else None; return P


AN = dict(ao=.6, ao_dist=1.0, rays=18); VE = dict(ao=.8, ao_dist=.5, rays=20, ground=0); LO = dict(ao=.6, ao_dist=.4, rays=14)
put('chute', chute, {})
put('air.fighter', fighter, AN, nav=[4.80, 1.95, -2.0], strobe=[0, 2.62, -3.6], beacon=[0, 1.32, -.9], glows=[[0, 1.95, -6.95, .44]], prop=None, yC=1.95)
put('air.fighter.glass', canopy, {}); put('air.fighter.gear', fightergear, LO); put('missile', missile, {}); put('missile.big', lambda L: missile(L, True), {})
put('heli', heli, AN); put('heli.glass', lambda L: heli(L, True), {}); put('heli.rotor', rotor, {}); put('heli.tailrotor', lambda L: rotor(L, 1.15, 4, .16), {})
for n, f in dict(tank=tank, turret=turret, gun=tankgun, apc=apc, aa=aamount, aaguns=aaguns, sam=sammount, samtubes=samtubes, jeep=jeep, truck=truck).items(): put('army.' + n, f, VE if n in ('tank', 'apc', 'jeep', 'truck') else LO)
put('army.wheel', armywheel, LO)
BL = dict(ao=.75, ao_dist=2.2, rays=20, ground=0)
for f in (barracks, depot, shelter, tower, dome, watch, guard, bunker, tent): put('base.' + f.__name__, (lambda L, f=f: (room_seed(len(f.__name__) * 7), f(L))[1]), BL)
for f in (dish, armpost, arm, razor, tee, bags, flag, mast, crate, drum, board, pad): put('base.' + f.__name__, f, LO if f not in (razor, arm) else {})
pk.save()
