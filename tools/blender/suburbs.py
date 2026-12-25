"""The suburbs south of the valley road: a new low-set house in Bahrs Scrub, brick houses of the eighties in Windaroo, and what
stands in their yards.   bash tools/blender/pack.sh suburbs
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from build import R, wallgrid, shell, win, door, garage, gutter, pipe, hip, caps, eaves, solar, condenser, meter, antenna, vent, lampwall

DK = '#3b3f46'   # charcoal of the new house: fascia, frames, garage door


def recolour(P, table):
    P.s = [table.get(s, s) for s in P.s]; return P


def grille(P, w, h, m, L, step=.115):
    """Diamond security screen in front of a window or door: bottom centre at the origin."""
    if L: return
    a = w / 2; n = int((w + h) / step)
    for k in range(1, n):
        c = k * step
        for s in (1, -1):
            p0, p1 = (max(-a, -a + c - h), min(h, c)), (min(a, -a + c), max(0, c - w)); q = [(s * p0[0], p0[1], .055), (s * p1[0], p1[1], .055)]
            if abs(p0[0] - p1[0]) > .02: P.tube([tuple(m @ Vector(v)) for v in q], .0045, '#23262b@paintedmetal', 3)


def bahrs(L):
    """The house in the photograph: rendered pillars, dark screens, wide sectional door, white corrugated hip roofs. Front is +z, 15.4 m wide."""
    P = Part(); w, h, d = 15.4, 2.75, 12.5; z = d / 2; st = .9 if L == 0 else 30; wl = 'wall@render'; bv = .02 if L == 0 else 0
    # The garage half comes forward to the pillars, the living half stands back under the roof.
    gx0, gx1 = 1.75, w / 2; bx(P, -w / 2, w / 2, 0, h, -z, z - 1.7, wl, m=None); q = Part(); shell(q, w, h, d - 1.7, 0, 0, -.85, wl, st); P = q if L < 2 else P
    shell(P, gx1 - gx0, h, 1.75, (gx0 + gx1) / 2, 0, z - .875, wl, st)
    bx(P, -w / 2 - .02, w / 2 + .02, 0, .10, -z - .02, z - 1.68, '#b9b6ae@concrete'); bx(P, gx0, gx1 + .02, 0, .10, z - 1.7, z + .02, '#b9b6ae@concrete')
    # Pillars and the beam over the porch.
    for x0, x1 in ((-5.55, -4.95), (-.35, .15), (gx0 - .02, gx0 + .42)): bx(P, x0, x1, 0, h, z - .62, z + .04, wl, bv)
    bx(P, -5.55, gx0 + .4, h - .36, h, z - .5, z - .06, wl, bv); bx(P, -5.55, gx0, .0, .11, z - 1.72, z + .02, '#a8a59d@concrete', bv)
    # Roofs: a big hip over everything, a lower one reaching over the porch.
    A = Part(); hip(A, w - .1, d, h, 21, .55, L); B = Part(); hip(B, 8.6, 6.4, h, 21, .55, L); RT = {'roof@rooftile': 'roof@corrugated', 'frame@paintedmetal': DK + '@paintedmetal'}
    P.merge(recolour(A, RT)); P.merge(recolour(B, RT), move(-3.0, .012, z - 3.0))
    fr = DK + '@paintedmetal'; T = {'frame@paintedmetal': fr, 'garage@paintedmetal': '#4b4f57@paintedmetal', 'door@timber': '#2b2e33@paintedmetal'}; zi = z - 1.69
    P.merge(recolour(garage(4.95, 2.25, L), T), at((gx0 + gx1) / 2 + .16, 0, z + .005))
    big = recolour(win(2.45, 2.0, L, split=2, sill=None), T); tall = recolour(win(.95, 2.05, L, split=1, sill=None), T); high = recolour(win(1.25, .42, L, split=1, sill=None), T)
    P.merge(big, at(-2.05, .42, zi)); grille(P, 2.45, 2.0, at(-2.05, .42, zi), L); P.merge(tall, at(-4.25, .38, zi)); grille(P, .95, 2.05, at(-4.25, .38, zi), L); P.merge(high, at(-6.55, 1.95, zi))
    P.merge(recolour(door(L, w=.98, h=2.2, lite=False), T), at(.98, .11 if L < 2 else 0, zi)); grille(P, .98, 2.2, at(.98, .11, zi), L)
    for x, y, ww, hh, f in ((w / 2 + .005, .95, 1.8, 1.2, 'x'), (-w / 2 - .005, .95, 1.8, 1.2, '-x')): P.merge(recolour(win(ww, hh, L, sill=None), T), at(x, y, -2.0, f)); P.merge(recolour(win(1.2, .9, L, sill=None), T), at(x, 1.1, 2.0, f))
    P.merge(recolour(win(3.4, 2.1, L, split=3, sill=None), T), at(-3.2, .1, -z - .005, '-z')); P.merge(recolour(win(1.8, 1.2, L, sill=None), T), at(3.6, .95, -z - .005, '-z'))
    if L < 2:
        for x in (-7.45, 1.95, 7.5): pipe(P, x, z if x > 1 else zi, h, .5, L)
        for x in (-.10, gx0 + .2, gx1 - .12): P.cyl(.045, .045, .22, (x, 1.86, z + .10), '#c9ccce@steel', 10 if L == 0 else 6);
        condenser(P, at(-w / 2, 0, -4.0, '-x'), L); meter(P, at(w / 2, 0, 3.6, 'x'), L); vent(P, 3.2, h + 1.75, -1.4, L)
        if L == 0: antenna(P, -.6, h + 2.2, -.2); bx(P, .55, 1.42, .11, .125, zi + .12, zi + .62, '#4a4640@carpet')
    return P


def brick(L, plan):
    """Low-set brick house, white joinery, tiled hip roof. plan 0: double garage; plan 1: an L with a carport."""
    P = Part(); st = .9 if L == 0 else 30; h = 2.65; wl = 'wall@brick'; B = 'base@concrete'
    if plan == 0:
        w, d = 14.0, 9.2; z = d / 2; shell(P, w, h, d, 0, 0, 0, wl, st); bx(P, -w / 2 - .03, w / 2 + .03, 0, .22, -z - .03, z + .03, B); hip(P, w, d, h, 25, .62, L)
        P.merge(garage(5.0, 2.15, L), at(4.0, 0, z + .005)); P.merge(door(L, side=True), at(-.35, .12 if L < 2 else 0, z + .005)); P.merge(win(2.4, 1.25, L, split=3), at(-3.1, .85, z + .005)); P.merge(win(1.4, 1.0, L), at(-5.8, 1.0, z + .005))
        P.merge(win(3.0, 2.0, L, split=3, sill=None), at(-2.2, .1, -z - .005, '-z')); P.merge(win(1.8, 1.0, L), at(3.6, 1.05, -z - .005, '-z'))
        bx(P, -1.6, .9, 0, .12, z, z + 1.5, B, .02 if L == 0 else 0)
        for x in (-1.45, .75): bx(P, x - .06, x + .06, .12, 2.45, z + 1.28, z + 1.40, 'frame@paintedmetal')
        P.prism([(z + .3, 2.72), (z + 1.62, 2.42), (z + 1.62, 2.47), (z + .3, 2.77)], -1.75, 1.05, 'roof@corrugated', 'x'); t = math.tan(math.radians(25))
        if L < 2: solar(P, -3.4, h + 2.5 * t + .02, z + .62 - 2.5, 25, 5, 2, L); vent(P, 2.6, h + 3.6 * t, -.8, L)
    else:
        w, d = 11.6, 7.8; z = d / 2; shell(P, w, h, d, 0, 0, 0, wl, st); hip(P, w, d, h, 25, .6, L); shell(P, 5.6, h, 4.6, -3.0, 0, z + 2.2, wl, st); q = Part(); hip(q, 7.0, 5.6, h, 25, .6, L); P.merge(q, move(-3.0, .014, z + 1.9) @ turn(math.pi / 2))
        bx(P, -w / 2 - .03, w / 2 + .03, 0, .2, -z - .03, z + .03, B); bx(P, -5.83, -.17, 0, .2, z, z + 4.53, B)
        P.merge(win(2.6, 1.25, L, split=3), at(-3.0, .85, z + 4.505)); P.merge(door(L), at(.65, .12 if L < 2 else 0, z + .005)); P.merge(win(1.7, 1.15, L), at(3.0, .9, z + .005)); P.merge(win(2.8, 2.0, L, split=3, sill=None), at(1.6, .1, -z - .005, '-z')); P.merge(win(1.5, 1.0, L), at(-3.6, 1.05, -z - .005, '-z'))
        # Carport on the right.
        for x in (6.2, 9.1):
            for zz in (-1.8, 3.0): bx(P, x - .06, x + .06, 0, 2.35, zz - .06, zz + .06, 'frame@paintedmetal')
        P.prism([(3.5, 2.36), (-2.4, 2.52), (-2.4, 2.57), (3.5, 2.41)], 5.85, 9.45, 'roof@corrugated', 'x'); bx(P, 5.85, 9.45, 0, .06, -2.2, 3.4, B); t = math.tan(math.radians(25))
        if L < 2: solar(P, 1.4, h + 2.3 * t + .02, z + .6 - 2.3, 25, 4, 2, L); gutter(P, 5.85, 9.45, 2.42, 3.5)
    if L < 2:
        z = d / 2; condenser(P, at(-w / 2, 0, -1.6, '-x'), L); meter(P, at(-w / 2, 0, 2.2, '-x'), L); P.merge(win(1.5, 1.0, L), at(-w / 2 - .005, 1.05, .6, '-x')); P.merge(win(1.5, 1.0, L), at(w / 2 + .005, 1.05, -1.8, 'x'))
        for x in (-w / 2 + .15, w / 2 - .15): pipe(P, x, z, h, .55, L)
        if L == 0: antenna(P, w * .2, h + 1.7, 0)
    return P


def pool(L):
    """In the ground, 7.4 x 3.6 m inside, sandstone edge, glass fence with a gate; the water is the game's."""
    P = Part(); a, b = 3.7, 1.8; e = .42; s = '#d9cdb2@sandstone' if False else '#d9cdb2@concrete'; bv = .02 if L == 0 else 0
    for x0, x1, z0, z1 in ((-a - e, a + e, b, b + e), (-a - e, a + e, -b - e, -b), (-a - e, -a, -b, b), (a, a + e, -b, b)): bx(P, x0, x1, 0, .13, z0, z1, s, bv)
    bx(P, -a, a, .012, .02, -b, b, '#3aa6c4@plain')
    if L < 2:
        for k in range(3): bx(P, -a, -a + .32 * (k + 1), .02, .09 - k * .024, -b + .15, -b + 1.35, '#bfe3ea@plain')
        X, Z = a + 1.7, b + 1.6; f = '#c9d2d4@glass'
        for z in (-Z, Z):
            for k in range(8): x0 = lerp(-X, X, k / 8) + .04; x1 = lerp(-X, X, (k + 1) / 8) - .04; bx(P, x0, x1, .10, 1.2, z - .008, z + .008, f); [bx(P, x - .03, x + .03, 0, .22, z - .03, z + .03, '#aeb4b7@steel') for x in ((x0 + .2, x1 - .2) if L == 0 else ())]
        for x in (-X, X):
            for k in range(4): z0 = lerp(-Z, Z, k / 4) + .04; z1 = lerp(-Z, Z, (k + 1) / 4) - .04; bx(P, x - .008, x + .008, .10, 1.2, z0, z1, f)
        if L == 0:
            for z in (-.9, -.5): P.tube([(a - .1, .02, z), (a - .1, .75, z), (a + .22, .9, z), (a + .34, .6, z), (a + .34, .12, z)], .02, '#c9ccce@steel', 6)
    return P


def shed(L):
    """Garden shed, 3 x 2.4 m, corrugated."""
    P = Part(); c = 'wall@corrugated'; f = 'frame@paintedmetal'; bx(P, -1.5, 1.5, 0, 2.0, -1.2, 1.2, c); P.prism([(-1.32, 1.98), (0, 2.42), (1.32, 1.98)], -1.6, 1.6, 'roof@corrugated', 'x'); bx(P, -.72, .72, .05, 1.88, 1.2, 1.225, 'door@paintedmetal')
    if L < 2: [bx(P, x - .03, x + .03, .02, 1.92, 1.2, 1.25, f) for x in (-.74, 0, .74)]; bx(P, .06, .12, .9, 1.1, 1.22, 1.27, '#2b2b2e@steel')
    return P


def hoist(L):
    """The clothes line that stands in every yard."""
    P = Part(); s = '#b4b9bb@steel'; P.tube([(0, 0, 0), (0, 1.95, 0)], .032, s, 8 if L == 0 else 4); H = 1.95
    for k in range(4):
        a = k * math.pi / 2 + .5; e = (math.cos(a) * 1.65, H + .22, math.sin(a) * 1.65); P.tube([(0, H - .28, 0), e], .013, s, 5 if L == 0 else 3); P.tube([(0, H, 0), e], .011, s, 5 if L == 0 else 3)
        if L < 2:
            for r in ((.5, .75, 1.0) if L == 0 else (1.0,)): b = a + math.pi / 2; P.tube([(e[0] * r, H + .22 * r, e[2] * r), (math.cos(b) * 1.65 * r, H + .22 * r, math.sin(b) * 1.65 * r)], .003, '#e8eaea@plain', 3)
    if L < 2:
        for k, (c, w, h) in enumerate((('#e9e4d8', .55, .8), ('#3a5f8a', .5, .6), ('#c8453a', .42, .55))): a = .5 + (k * .5 + .3) * math.pi / 2; x, z = math.cos(a) * 1.22, math.sin(a) * 1.22; P.box((w, h, .012), (x, H + .16 - h / 2, z), c + '@fabric', rot=Matrix.Rotation(math.pi / 4 - a + .9, 3, 'Y'))
    return P


def mailblock(L):
    """White block letterbox (no number on it)."""
    P = Part(); bx(P, -.36, .36, 0, 1.02, -.2, .2, '#eceae4@render', .015 if L == 0 else 0); bx(P, -.26, .26, .60, .88, .2, .212, '#b6bbbe@steel', .006 if L == 0 else 0)
    if L < 2: bx(P, -.20, .20, .78, .82, .212, .216, '#1c1e21@plain')
    if L == 0: P.lathe([(.0, 0), (.10, 0), (.10, .16), (.15, .17), (.15, .25), (.0, .27)], (.62, 0, .1), '#e6e3db@plastic' if False else '#e6e3db@plain', 14)
    return P


if __name__ == '__main__':
    pk = Pack('suburbs'); AO = dict(ao=.85, ao_dist=1.1, rays=26, ground=0)
    def put(mid, fn, **meta):
        lods = []
        for L in (0, 1, 2): R.seed(sum(map(ord, mid))); room_seed(sum(map(ord, mid))); lods.append(bake(fn(L), 32, **(AO if L == 0 else {**AO, 'rays': 14} if L == 1 else {})))
        if any(s.split('@')[0] in ('home', 'office', 'shop') for b in lods for s in b['slots']): meta['rooms'] = True
        pk.add(mid, lods, meta)
    put('sub.bahrs', bahrs); put('sub.brick', lambda L: brick(L, 0)); put('sub.brickl', lambda L: brick(L, 1)); put('sub.pool', pool); put('sub.shed', shed); put('sub.hoist', hoist); put('sub.mail', mailblock); pk.save()
