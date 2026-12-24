"""Buildings: the four suburb houses, facade parts, shopfronts, entrances, roof plant, warehouse parts.

  blender -b --factory-startup --python tools/blender/build.py
Facade parts have the wall plane at z = 0 and grow outwards (+Z). Panes use the slots home / office / shop:
the game draws a room behind them, one room per u cell (3 m of uv), v = metres above that room's floor.
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

R = random.Random(62)
FACE = {'z': 0, 'x': math.pi / 2, '-z': math.pi, '-x': -math.pi / 2}
def at(x, y, z, face='z'): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(FACE[face], 4, 'Y')


def bx(P, x0, x1, y0, y1, z0, z1, slot, bevel=0, m=None, rot=None):
    return P.box((abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), slot, bevel, m=m, rot=rot)


def pane(P, x0, x1, y0, y1, z, kind='home', floor=0.0, cells=1, m=None):
    q = Part(); q.add([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(0, 1, 2, 3)], kind + '@glass', False, sway=R.randrange(1, 255), uvs=[(0, y0 - floor), (3 * cells, y0 - floor), (3 * cells, y1 - floor), (0, y1 - floor)])
    return P.merge(q, m)


def wallgrid(P, x0, x1, y0, y1, z, slot, step, m=None):
    """Wall face with enough points to hold soft occlusion."""
    nx = max(1, round((x1 - x0) / step)); ny = max(1, round((y1 - y0) / step))
    rows = [[(lerp(x0, x1, i / nx), lerp(y0, y1, j / ny), z) for i in range(nx + 1)] for j in range(ny + 1)]
    q = Part(); q.grid(rows, slot, False); return P.merge(q, m)


def shell(P, w, h, d, cx, y, cz, slot, step, top=None):
    """Four walls (and a lid) of a box, bottom open."""
    for f, W, off in (('z', w, d / 2), ('-z', w, d / 2), ('x', d, w / 2), ('-x', d, w / 2)):
        wallgrid(P, -W / 2, W / 2, 0, h, off, slot, step, Matrix.Translation((cx, y, cz)) @ Matrix.Rotation(FACE[f], 4, 'Y'))
    if top: q = Part(); q.add([(-w / 2, h, -d / 2), (-w / 2, h, d / 2), (w / 2, h, d / 2), (w / 2, h, -d / 2)], [(0, 1, 2, 3)], top, False); P.merge(q, Matrix.Translation((cx, y, cz)))


def win(w, h, L, kind='home', floor=.95, split=2, frame='frame@paintedmetal', sill='sill@render', hood=False, rail=False, ft=.055):
    """Window, bottom centre of the opening at the origin."""
    P = Part(); a = w / 2
    pane(P, -a, a, 0, h, .022, kind, -floor)
    if L == 2: bx(P, -a - .07, a + .07, -.07, h + .07, -.03, .018, frame); return P
    bv = .008 if L == 0 else 0
    for s in (-1, 1): bx(P, s * a, s * (a + ft), -ft, h + ft, 0, .085, frame, bv)
    bx(P, -a, a, h, h + ft, 0, .085, frame, bv); bx(P, -a, a, -ft, 0, 0, .085, frame, bv)
    for k in range(1, split): x = lerp(-a, a, k / split); bx(P, x - .024, x + .024, 0, h, .015, .068, frame, bv)
    if rail: bx(P, -a, a, h * .5 - .025, h * .5 + .025, .015, .074, frame, bv)
    if sill: P.prism([(0, -ft - .07), (.17, -ft - .07), (.17, -ft - .025), (0, -ft)], -a - .13, a + .13, sill, 'x', bv)
    if L == 0:
        for k in range(split):  # sashes inside the frame
            x0, x1 = lerp(-a, a, k / split), lerp(-a, a, (k + 1) / split); z = .046 if k % 2 else .034
            for s0, s1 in ((x0, x0 + .035), (x1 - .035, x1)): bx(P, s0, s1, 0, h, .012, z, frame)
            bx(P, x0, x1, 0, .04, .012, z, frame); bx(P, x0, x1, h - .035, h, .012, z, frame)
    if hood:
        P.prism([(0, h + .42), (.62, h + .10), (.62, h + .05), (0, h + .37)], -a - .2, a + .2, 'roof@corrugated', 'x')
        for s in (-1, 1): P.prism([(0, h + .40), (.60, h + .08), (0, h + .02)], s * (a + .17), s * (a + .2), frame, 'x')
    return P


def door(L, w=1.0, h=2.15, lite=True, side=False):
    P = Part(); a = w / 2; bv = .008 if L == 0 else 0; f = 'frame@paintedmetal'; dd = 'door@timber'
    if L == 2: bx(P, -a - .08, a + .08, 0, h + .08, -.02, .02, f); bx(P, -a, a, 0, h, 0, .04, dd)
    else:
        for s in (-1, 1): bx(P, s * a, s * (a + .09), 0, h + .09, 0, .10, f, bv)
        bx(P, -a, a, h, h + .09, 0, .10, f, bv); bx(P, -a, a, .02, h, .01, .045, dd)
        bx(P, -a - .05, a + .05, 0, .03, 0, .22, 'step@concrete')
        for y0, y1 in ((.22, .72), (.86, 1.24)) + (((1.38, 2.0),) if not lite else ()):
            for s in (-1, 1): bx(P, s * .06, s * (a - .12), y0, y1, .045, .062, dd, .012 if L == 0 else 0)
        if lite: pane(P, -a + .13, a - .13, 1.38, 2.0, .05, 'home', 0); [bx(P, x - .012, x + .012, 1.38, 2.0, .045, .064, dd) for x in (-.13, .13)] if L == 0 else None
        if L == 0:
            P.cyl(.026, .026, .012, (a - .1, 1.02, .045), '#b9b4a6@steel', 12, 'z'); P.tube([(a - .1, 1.02, .05), (a - .1, 1.02, .10), (a - .22, 1.02, .105)], .010, '#b9b4a6@steel', 6)
            P.cyl(.02, .02, .012, (a - .1, 1.16, .045), '#b9b4a6@steel', 10, 'z')
            bx(P, -.42, .42, .03, .045, .28, .82, '#5a4a3c@carpet')
    if side:
        x0 = a + .16; pane(P, x0, x0 + .36, .12, h - .02, .03, 'home', 0)
        if L < 2:
            for q0, q1, y0, y1 in ((x0 - .07, x0, 0, h + .09), (x0 + .36, x0 + .43, 0, h + .09), (x0, x0 + .36, h - .02, h + .09), (x0, x0 + .36, 0, .12)): bx(P, q0, q1, y0, y1, 0, .09, f, bv)
    return P


def garage(w, h, L):
    """Sectional door: grooved panels in a frame."""
    P = Part(); a = w / 2; f = 'frame@paintedmetal'; n = 5; g = 'garage@paintedmetal'
    if L == 2: bx(P, -a - .1, a + .1, 0, h + .1, -.02, .015, f); bx(P, -a, a, 0, h, 0, .035, g); return P
    for s in (-1, 1): bx(P, s * a, s * (a + .12), 0, h + .12, 0, .10, f, .01 if L == 0 else 0)
    bx(P, -a, a, h, h + .12, 0, .10, f, .01 if L == 0 else 0); bx(P, -a, a, 0, h, -.01, .012, '#4a4742')
    for k in range(n):
        y0, y1 = h * k / n + .008, h * (k + 1) / n - .008
        if L: bx(P, -a, a, y0, y1, 0, .04, g); continue
        bx(P, -a, a, y0, y1, 0, .036, g, .008); m = max(2, round(w / 1.15))
        for i in range(m):
            x0, x1 = lerp(-a, a, i / m) + .09, lerp(-a, a, (i + 1) / m) - .09
            P.box((x1 - x0, y1 - y0 - .13, .03), ((x0 + x1) / 2, (y0 + y1) / 2, .036), g, .013)
    if L == 0: bx(P, -.12, .12, .16, .185, .04, .075, '#3a3a3c@steel', .006); bx(P, -a, a, 0, .03, .0, .05, '#2b2b2e@rubber')
    return P


def gutter(P, x0, x1, y, z, m=None, slot='frame@paintedmetal'):
    """Quad gutter along x, its back against z."""
    P.prism([(z, y - .13), (z + .10, y - .13), (z + .125, y - .02), (z + .125, y), (z + .108, y), (z + .092, y - .115), (z + .012, y - .115), (z + .012, y - .01), (z, y - .01)], x0, x1, slot, 'x', m=m)


def pipe(P, x, z, y1, out, L, slot='frame@paintedmetal', m=None):
    """Downpipe: from the gutter (out metres off the wall) back to the wall and down."""
    r = .042; pts = [(x, y1, z + out), (x, y1 - .12, z + out), (x, y1 - .12 - out * .75, z + .07), (x, .12, z + .07), (x, .05, z + .16)] if out > .1 else [(x, y1, z + .07), (x, .12, z + .07), (x, .05, z + .16)]
    P.tube(pts, r, slot, 8 if L == 0 else 4, m=m, up=(0, 0, 1))
    if L == 0:
        for y in (.9, 2.1): bx(P, x - .06, x + .06, y, y + .03, z, z + .08, slot, m=m)


def hip(P, W, D, y, pitch, over, L, step=1.2):
    """Tiled hip roof (ridge along x) with capping, fascia, gutters, soffit."""
    w, d = W / 2 + over, D / 2 + over; t = math.tan(math.radians(pitch)); rise = d * t; r = w - d; top = y + rise; sl = 'roof@rooftile'
    n = max(1, round(d / step)) if L == 0 else 1
    def slope(a0, a1, b0, b1):  # quad strip from the eave a to the ridge b
        rows = [[tuple(Vector(lerp(Vector(a0)[i], Vector(b0)[i], j / n) for i in range(3)).lerp(Vector(lerp(Vector(a1)[i], Vector(b1)[i], j / n) for i in range(3)), k / 6)) for k in range(7)] for j in range(n + 1)]
        q = Part(); q.grid(rows, sl, False); P.merge(q)
    slope((-w, y, d), (w, y, d), (-r, top, 0), (r, top, 0)); slope((w, y, -d), (-w, y, -d), (r, top, 0), (-r, top, 0))
    slope((w, y, d), (w, y, -d), (r, top, 0), (r, top, 0)); slope((-w, y, -d), (-w, y, d), (-r, top, 0), (-r, top, 0))
    caps(P, [((-r, top, 0), (r, top, 0))] + [((sx * w, y, sz * d), (sx * r, top, 0)) for sx in (-1, 1) for sz in (-1, 1)], L)
    eaves(P, w, d, y, L); return top


def caps(P, segs, L):
    for a, b in segs:
        a, b = Vector(a), Vector(b); ln = (b - a).length
        if L == 2: continue
        if L == 1: P.tube([a, b], .10, 'roof@rooftile', 5, caps=False); continue
        n = max(1, round(ln / .36)); pts, rr = [], []
        for k in range(n): pts += [a.lerp(b, k / n), a.lerp(b, (k + .985) / n)]; rr += [.122, .102]
        P.tube(pts, rr, 'roof@rooftile', 8, smooth=False)


def eaves(P, w, d, y, L):
    f = 'frame@paintedmetal'
    P.add([(-w, y - .012, -d), (w, y - .012, -d), (w, y - .012, d), (-w, y - .012, d)], [(0, 1, 2, 3)], 'soffit@render', False)
    for face, W, off in (('z', w, d), ('-z', w, d), ('x', d, w), ('-x', d, w)):
        m = Matrix.Rotation(FACE[face], 4, 'Y'); bx(P, -W, W, y - .19, y + .02, off - .03, off, f, m=m)
        if L < 2: gutter(P, -W - (.12 if L == 0 else 0), W + (.12 if L == 0 else 0), y + .015, off, m)


def solar(P, x, y, z, pitch, cols, rows, L):
    m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(pitch), 4, 'X')
    for i in range(cols):
        for j in range(rows):
            X, Z = (i - (cols - 1) / 2) * 1.03, (j - (rows - 1) / 2) * 1.68
            bx(P, X - .5, X + .5, .08, .115, Z - .82, Z + .82, '#c9ccce@steel', m=m)
            bx(P, X - .47, X + .47, .115, .118, Z - .79, Z + .79, '#16243c@glass', m=m)
            if L == 0:
                for k in range(1, 6): bx(P, X - .47, X + .47, .118, .1195, Z - .79 + k * .263, Z - .787 + k * .263 + .004, '#8d99a8@steel', m=m)


def condenser(P, m, L):
    """Split-system outdoor unit against a wall."""
    s = '#e4e2da@paintedmetal'; bx(P, -.42, .42, .12, .74, .10, .42, s, .02 if L == 0 else 0, m=m)
    P.cyl(.24, .24, .012, (-.10, .43, .42), '#2b2d30@steel', 20 if L == 0 else 8, 'z', m=m)
    if L == 0:
        for r in (.06, .12, .18, .235): P.tube([(-.10 + r * math.cos(k * math.pi / 9), .43 + r * math.sin(k * math.pi / 9), .438) for k in range(18)], .006, '#9a9c9c@steel', 4, closed=True, m=m, up=(0, 0, 1))
        for x in (-.32, .32): bx(P, x - .03, x + .03, 0, .12, .12, .40, '#6c6f72@steel', m=m)
        P.tube([(.36, .4, .10), (.52, .4, .06), (.52, 2.1, .06)], .028, '#e4e2da@paintedmetal', 6, m=m)


def meter(P, m, L):
    bx(P, -.22, .22, 1.05, 1.65, 0, .16, '#b9bdb6@paintedmetal', .01 if L == 0 else 0, m=m); P.tube([(0, 1.65, .05), (0, 2.6, .05)], .02, '#c9c6bc@paintedmetal', 5, m=m)


def antenna(P, x, y, z):
    s = '#a9acac@steel'; P.tube([(x, y, z), (x, y + 1.7, z)], .016, s, 5); P.tube([(x - .55, y + 1.55, z), (x + .55, y + 1.55, z)], .010, s, 4)
    for k in range(7): X = x - .5 + k * .165; P.tube([(X, y + 1.55, z - .30 + k * .02), (X, y + 1.55, z + .30 - k * .02)], .006, s, 4)


def vent(P, x, y, z, L):
    s = '#c4c8c8@steel'; P.cyl(.11, .11, .26, (x, y - .08, z), s, 10 if L == 0 else 6)
    P.lathe([(.10, .16), (.19, .22), (.205, .32), (.15, .42), (.02, .46)], (x, y, z), s, 14 if L == 0 else 7, smooth=L > 0)


def lampwall(P, m, L):
    if L: return
    bx(P, -.05, .05, -.08, .08, 0, .03, '#2b2b2e@paintedmetal', .006, m=m); P.cyl(.035, .055, .15, (0, -.10, .09), '#fff0cf', 10, m=m); P.cyl(.065, .03, .05, (0, .05, .09), '#2b2b2e@paintedmetal', 10, m=m)


def house0(L):
    """Flat-roofed single storey with a timber feature wall."""
    P = Part(); w, h, d = 12, 3.2, 9; z = d / 2; st = .9 if L == 0 else 30; m = Matrix.Identity(4)
    shell(P, w, h, d, 0, 0, 0, 'wall@render', st)
    bx(P, -w / 2 - .03, w / 2 + .03, 0, .34, -z - .03, z + .03, 'base@concrete')
    for f, W, off in (('z', w, z), ('-z', w, z), ('x', d, w / 2), ('-x', d, w / 2)): bx(P, -W / 2 - .15, W / 2 + .15, h - .12, h + .38, off - .05, off + .15, 'roof@paintedmetal', .015 if L == 0 else 0, m=Matrix.Rotation(FACE[f], 4, 'Y'))
    bx(P, -w / 2, w / 2, h + .02, h + .10, -z, z, '#a9a79f@corrugated')
    bx(P, -2.2, 1.0, .02, h - .12, z, z + .05, '#9a7650@timber') if L == 2 else [bx(P, x, x + .09, .06, h - .12, z, z + .055, '#9a7650@timber') for x in (-2.2 + k * .118 for k in range(28)) if not (-1.5 < x < -.3 and L >= 0)]
    if L < 2: bx(P, -1.52, -.28, 2.27, h - .12, z, z + .04, '#8a6844@timber')
    # Entry: awning on rods, paving step.
    bx(P, -2.5, 1.0, 2.62, 2.76, z, z + 1.55, 'frame@paintedmetal', .02 if L == 0 else 0); bx(P, -2.3, .8, 0, .14, z, z + 1.5, 'base@concrete', .02 if L == 0 else 0)
    if L == 0:
        for x in (-2.35, .85): P.tube([(x, 3.05, z + .03), (x, 2.76, z + 1.4)], .012, '#8d9196@steel', 6)
        for x in (-1.7, .2): P.cyl(.05, .05, .012, (x, 2.608, z + .8), '#fff0cf', 10)
    P.merge(door(L), at(-.9, .14 if L < 2 else 0, z + .005)); P.merge(garage(4.6, 2.25, L), at(3.3, 0, z + .005))
    P.merge(win(2.4, 1.3, L, split=3), at(-4.0, .9, z + .005)); P.merge(win(1.8, 1.1, L, hood=True), at(w / 2 + .005, 1.05, 0, 'x')); P.merge(win(1.8, 1.1, L, hood=True), at(-w / 2 - .005, 1.05, 0, '-x'))
    P.merge(win(2.2, 1.2, L), at(-2.5, 1.0, -z - .005, '-z')); P.merge(win(1.4, 1.0, L), at(2.8, 1.1, -z - .005, '-z'))
    if L < 2:
        condenser(P, at(-w / 2, 0, 2.7, '-x'), L); meter(P, at(w / 2, 0, 3.2, 'x'), L); [pipe(P, x, z, h - .1, 0, L) for x in (-5.75, 5.85)]; [pipe(P, x, z, h - .1, 0, L, m=Matrix.Rotation(math.pi, 4, 'Y')) for x in (-5.8, 5.8)]
        solar(P, -2.6, h + .1, -1.2, 9, 4, 2, L); vent(P, 3.4, h + .18, -1.5, L); vent(P, 1.2, h + .18, 1.8, L); lampwall(P, at(.45, 1.95, z + .06), L); lampwall(P, at(.82 + .1, 1.9, z + .06), 1)
        if L == 0: antenna(P, 4.6, h + .1, -3)
    return P


def house1(L):
    """Two storeys, weatherboard above, balcony over the entry."""
    P = Part(); w, h, d = 11, 3.0, 9; z = d / 2; ux, uw, ud, uz, uh = -1.3, 8, 7.2, -.6, 2.8; st = .9 if L == 0 else 30; uf = uz + ud / 2
    shell(P, w, h, d, 0, 0, 0, 'wall@render', st); shell(P, uw, uh, ud, ux, h, uz, 'wall@weatherboard', st)
    bx(P, -w / 2 - .03, w / 2 + .03, 0, .32, -z - .03, z + .03, 'base@concrete')
    for cx, cz, W, D, y, o in ((0, 0, w, d, h, .14), (ux, uz, uw, ud, h + uh, .32)):
        for f, A, off in (('z', W, D / 2), ('-z', W, D / 2), ('x', D, W / 2), ('-x', D, W / 2)): bx(P, -A / 2 - o, A / 2 + o, y - .02, y + .28, off - .02, off + o, 'roof@paintedmetal', .012 if L == 0 else 0, m=Matrix.Translation((cx, 0, cz)) @ Matrix.Rotation(FACE[f], 4, 'Y'))
        bx(P, cx - W / 2, cx + W / 2, y + .02, y + .12, cz - D / 2, cz + D / 2, 'roof@corrugated')
    if L < 2:
        for sx in (-1, 1):
            for sz in (-1, 1): bx(P, ux + sx * (uw / 2 - .06), ux + sx * (uw / 2 + .025), h + .25, h + uh, uz + sz * (ud / 2 - .06), uz + sz * (ud / 2 + .025), 'frame@paintedmetal')
    P.merge(garage(3.0, 2.2, L), at(3.4, 0, z + .005)); P.merge(door(L, side=True), at(.45, .12 if L < 2 else 0, z + .005)); P.merge(win(2.2, 1.3, L, split=3), at(-3.4, .85, z + .005))
    # Entry portal carrying a small balcony.
    bx(P, -.75, 1.9, 0, .12, z, z + 1.5, 'base@concrete', .02 if L == 0 else 0); bx(P, -.85, 1.95, 2.72, 2.95, z, z + 1.6, 'frame@paintedmetal', .015 if L == 0 else 0)
    for x in (-.7, 1.8): bx(P, x - .09, x + .09, .12, 2.72, z + 1.3, z + 1.48, 'frame@paintedmetal', .012 if L == 0 else 0)
    if L < 2:
        bx(P, -.8, 1.9, 3.92, 3.98, z + 1.48, z + 1.55, 'frame@paintedmetal'); [bx(P, x - .025, x + .025, 2.95, 3.92, z + 1.49, z + 1.54, 'frame@paintedmetal') for x in (-.78, 1.88)]
        n = 20 if L == 0 else 8
        for k in range(1, n): x = lerp(-.78, 1.88, k / n); bx(P, x - .008, x + .008, 2.95, 3.92, z + 1.505, z + 1.525, 'frame@paintedmetal')
        for x in (-.79, 1.89):
            bx(P, x - .03, x + .03, 3.92, 3.98, z + .1, z + 1.5, 'frame@paintedmetal')
            for k in range(1, 8 if L == 0 else 3): bx(P, x - .008, x + .008, 2.95, 3.92, z + .1 + k * (.18 if L == 0 else .45), z + .117 + k * (.18 if L == 0 else .45), 'frame@paintedmetal')
    P.merge(win(1.8, 1.25, L), at(ux - 2.0, h + .83, uf + .005)); P.merge(win(1.8, 1.25, L), at(ux + 1.8, h + .83, uf + .005)); P.merge(win(1.4, 1.1, L, hood=True), at(ux + uw / 2 + .005, h + .9, uz, 'x')); P.merge(win(1.4, 1.1, L), at(ux - uw / 2 - .005, h + .9, uz + 1, '-x'))
    P.merge(win(1.6, 1.1, L), at(w / 2 + .005, .95, -1.5, 'x')); P.merge(win(2.4, 1.2, L, split=3), at(-1, .9, -z - .005, '-z')); P.merge(win(1.8, 1.2, L), at(ux - 1.5, h + .85, uz - ud / 2 - .005, '-z')); P.merge(win(1.2, 1.0, L), at(ux + 2, h + 1.0, uz - ud / 2 - .005, '-z'))
    if L < 2:
        condenser(P, at(w / 2, 0, 1.6, 'x'), L); meter(P, at(-w / 2, 0, 3.0, '-x'), L); pipe(P, -5.2, z, h, 0, L); pipe(P, 5.3, z, h, 0, L); pipe(P, ux + uw / 2 - .25, uf, h + uh, 0, 1, m=Matrix.Translation((0, 0, 0)))
        solar(P, ux, h + uh + .14, uz, 8, 5, 2, L); vent(P, ux + 3, h + uh + .2, uz + 2, L); lampwall(P, at(-.35, 1.95, z + .01), L)
        if L == 0: antenna(P, ux - 3, h + uh + .1, uz - 2)
    return P


def house2(L):
    """Gabled brick-and-tile."""
    P = Part(); w, h, d = 13, 2.85, 9.5; z = d / 2; st = .9 if L == 0 else 30; o = .5; t = math.tan(math.radians(24)); W, D = w / 2 + o, z + o; top = h + D * t; gt = h + z * t
    shell(P, w, h, d, 0, 0, 0, 'wall@brick', st); bx(P, -w / 2 - .03, w / 2 + .03, 0, .3, -z - .03, z + .03, 'base@concrete')
    for s in (-1, 1):
        g = [(s * w / 2, h, z), (s * w / 2, h, -z), (s * w / 2, gt, 0)]; P.add(g, [(0, 1, 2) if s > 0 else (2, 1, 0)], 'wall@weatherboard', False)
        if L < 2:  # louvred gable vent
            m = at(s * w / 2, 0, 0, 'x' if s > 0 else '-x'); bx(P, -.4, .4, gt - 1.35, gt - .75, 0, .05, 'frame@paintedmetal', m=m)
            if L == 0: [bx(P, -.34, .34, gt - 1.30 + k * .085, gt - 1.26 + k * .085, .05, .075, 'frame@paintedmetal', m=m) for k in range(6)]
    n = 5 if L == 0 else 1; th = .06
    for s in (-1, 1):
        rows = [[(lerp(-W, W, k / 10) * s, lerp(h, top, j / n), lerp(D, 0, j / n) * s) for k in range(11)] for j in range(n + 1)]; q = Part(); q.grid(rows, 'roof@rooftile', False); P.merge(q)
        bx(P, -W, W, h - .19, h + .02, s * D - .015, s * D + .015, 'frame@paintedmetal')
        if L < 2: gutter(P, -W, W, h + .015, D, Matrix.Rotation(0 if s > 0 else math.pi, 4, 'Y'))
        for sx in (-1, 1):  # barge boards
            P.prism([(s * D, h - .19), (s * D, h + .03), (0, top + .03), (0, top - .19)], sx * W - .02, sx * W + .02, 'frame@paintedmetal', 'x')
    P.add([(-W, h - .012, -D), (W, h - .012, -D), (W, h - .012, D), (-W, h - .012, D)], [(0, 1, 2, 3)], 'soffit@render', False); caps(P, [((-W, top, 0), (W, top, 0))], L)
    P.merge(garage(4.6, 2.2, L), at(3.9, 0, z + .005)); P.merge(door(L), at(.2, .12 if L < 2 else 0, z + .005)); bx(P, -.8, 1.2, 0, .12, z, z + 1.2, 'base@concrete', .02 if L == 0 else 0)
    # Porch: gablet on two turned posts.
    y = 2.62; [P.lathe([(.09, .12), (.09, .75), (.06, .8), (.055, 2.3), (.085, 2.4), (.085, y)], (x, 0, z + 1.15), 'frame@paintedmetal', 10 if L == 0 else 4, caps=False) if L < 2 else bx(P, x - .06, x + .06, 0, y, z + 1.1, z + 1.2, 'frame@paintedmetal') for x in (-.85, 1.25)]
    bx(P, -.95, 1.35, y, y + .16, z + 1.06, z + 1.24, 'frame@paintedmetal'); py = y + .16
    for s in (-1, 1): P.prism([(.2, py + .72), (.2, py + .66), (.2 + s * 1.35, py - .06), (.2 + s * 1.35, py)][::s], z - .3, z + 1.42, 'roof@corrugated', 'z')
    P.prism([(-.95, py), (1.35, py), (.2, py + .6)], z + 1.1, z + 1.18, 'wall@weatherboard', 'z')
    for x, hd in ((-2.6, False), (-5.0, False)): P.merge(win(1.6, 1.2, L, hood=hd), at(x, .9, z + .005))
    P.merge(win(1.6, 1.1, L, hood=True), at(-w / 2 - .005, .95, 0, '-x')); P.merge(win(1.2, 1.0, L), at(w / 2 + .005, 1.0, -1.2, 'x')); [P.merge(win(2.0, 1.2, L), at(x, .9, -z - .005, '-z')) for x in (-3, 2.5)]
    if L < 2:
        condenser(P, at(w / 2, 0, 1.4, 'x'), L); meter(P, at(-w / 2, 0, 3.4, '-x'), L); [pipe(P, x, z, h, .5, L) for x in (-6.2, 6.3)]; [pipe(P, x, z, h, .5, L, m=Matrix.Rotation(math.pi, 4, 'Y')) for x in (-6.2, 6.2)]
        solar(P, -2.5, h + 2.55 * t + .02, D - 2.55, 24, 5, 2, L); vent(P, 3.0, h + 4 * t, D - 4, L); lampwall(P, at(-.62, 1.95, z + .01), L)
        if L == 0:
            antenna(P, 5, top - .1, -.4); bx(P, -4.6, -3.95, top - 1.0, top + .55, -1.5, -.85, 'wall@brick'); bx(P, -4.68, -3.87, top + .55, top + .66, -1.58, -.77, 'base@concrete', .02); [P.cyl(.10, .08, .26, (x, top + .66, -1.17), '#b0603d', 10) for x in (-4.45, -4.1)]
    return P


def house3(L):
    """Wide hip roof with a deep front porch."""
    P = Part(); w, h, d = 14, 2.8, 10; z = d / 2; st = .9 if L == 0 else 30
    shell(P, w, h, d, 0, 0, 0, 'wall@render', st); bx(P, -w / 2 - .03, w / 2 + .03, 0, .32, -z - .03, z + .03, 'base@concrete')
    top = hip(P, w, d, h, 23, .6, L); fr = 'frame@paintedmetal'
    # Porch (posts on piers, lean-to roof).
    bx(P, -.2, 6.2, 0, .14, z, z + 2.0, 'base@concrete', .02 if L == 0 else 0)
    for x in (0, 2.95, 5.9):
        bx(P, x - .17, x + .17, .14, .95, z + 1.5, z + 1.84, 'wall@brick'); bx(P, x - .21, x + .21, .95, 1.02, z + 1.46, z + 1.88, 'base@concrete', .012 if L == 0 else 0); bx(P, x - .07, x + .07, 1.02, 2.5, z + 1.6, z + 1.74, fr, .012 if L == 0 else 0)
    bx(P, -.2, 6.1, 2.5, 2.68, z + 1.6, z + 1.74, fr); P.prism([(z + .4, 2.98), (z + 2.05, 2.62), (z + 2.05, 2.67), (z + .4, 3.03)], -.45, 6.35, 'roof@corrugated', 'x')
    if L < 2:
        bx(P, -.45, 6.35, 2.5, 2.66, z + 2.05, z + 2.08, fr); gutter(P, -.45, 6.35, 2.68, z + 2.08)
        for a, b in ((3.12, 5.73),):
            bx(P, a, b, .98, 1.04, z + 1.63, z + 1.71, fr); bx(P, a, b, .28, .33, z + 1.64, z + 1.70, fr); n = 16 if L == 0 else 6
            for k in range(1, n): x = lerp(a, b, k / n); bx(P, x - .014, x + .014, .33, .98, z + 1.655, z + 1.685, fr)
        if L == 0:
            for x in (0, 2.95, 5.9):
                for s in (-1, 1):
                    if 0 <= x + s <= 6: P.prism([(x + s * .07, 2.5), (x + s * .07, 2.12), (x + s * .11, 2.12), (x + s * .45, 2.5)][::s], z + 1.65, z + 1.69, fr, 'z')
    P.merge(garage(4.8, 2.2, L), at(-4.2, 0, z + .005)); P.merge(door(L, side=True), at(1.25, .14 if L < 2 else 0, z + .005)); P.merge(win(2.2, 1.3, L, split=3), at(4.6, .85, z + .005))
    P.merge(win(1.6, 1.1, L), at(w / 2 + .005, .95, 1, 'x')); P.merge(win(1.2, 1.0, L), at(w / 2 + .005, 1.0, -2.6, 'x')); P.merge(win(2.0, 1.2, L), at(-3.5, .9, -z - .005, '-z')); P.merge(win(2.4, 1.2, L, split=3), at(2.5, .9, -z - .005, '-z')); P.merge(win(1.6, 1.1, L), at(-w / 2 - .005, .95, -1, '-x'))
    if L < 2:
        t = math.tan(math.radians(23)); condenser(P, at(w / 2, 0, -.8, 'x'), L); meter(P, at(-w / 2, 0, 3.6, '-x'), L); [pipe(P, x, z, h, .6, L) for x in (-6.75, 6.8)]; [pipe(P, x, z, h, .6, L, m=Matrix.Rotation(math.pi, 4, 'Y')) for x in (-6.7, 6.7)]
        solar(P, -1.2, h + 2.9 * t + .02, 5.6 - 2.9, 23, 5, 2, L); vent(P, 1.5, h + 4.6 * t, -1.0, L); lampwall(P, at(.55, 1.95, z + .01), L)
        if L == 0: antenna(P, 1, top - .1, .1)
    return P


# ---- facade parts ---------------------------------------------------------------------------------
def heritage(w, h, L, arch=False):
    """Double-hung window in moulded surrounds."""
    P = Part(); a = w / 2; t = 'trim@render'; f = 'frame@paintedmetal'
    P.merge(win(w, h, L, 'office' if not arch else 'home', split=1, sill=None, rail=True, ft=.05))
    if L == 2: bx(P, -a - .16, a + .16, -.16, h + .2, -.04, .012, t); return P
    bv = .01 if L == 0 else 0
    for s in (-1, 1): bx(P, s * (a + .05), s * (a + .19), -.05, h + .05, 0, .11, t, bv)
    bx(P, -a - .26, a + .26, -.17, -.05, 0, .2, t, bv)
    if L == 0: [bx(P, s * (a - .02), s * (a + .16), -.34, -.17, 0, .13, t, .01) for s in (-1, 1)]; bx(P, -.015, .015, 0, h, .02, .05, f)
    if arch:
        n = 12 if L == 0 else 6; ro, ri = a + .19, a - .02; k0 = .42
        out = [(ro * math.cos(math.pi * k / n), h + .05 + ro * k0 * 1.5 * math.sin(math.pi * k / n)) for k in range(n + 1)]
        P.prism(out, 0, .09, t, 'z', bv); inn = [(ri * math.cos(math.pi * k / n) * .86, h + .10 + ri * k0 * 1.35 * math.sin(math.pi * k / n)) for k in range(n + 1)]; P.prism(inn, .09, .10, 'accent@paintedmetal', 'z')
        P.prism([(-.09, h + .05 + ro * .5), (.09, h + .05 + ro * .5), (.13, h + .05 + ro * .8), (-.13, h + .05 + ro * .8)], 0, .16, t, 'z', bv)
    else:
        bx(P, -a - .26, a + .26, h + .05, h + .21, 0, .15, t, bv); bx(P, -a - .33, a + .33, h + .21, h + .29, 0, .24, t, bv)
        if L == 0: P.prism([(-.1, h + .02), (.1, h + .02), (.13, h + .24), (-.13, h + .24)], 0, .19, t, 'z', .01)
    return P


def officewin(L):
    """Aluminium window with a sun hood, 1.7 x 1.55."""
    P = win(1.7, 1.55, L, 'office', split=2, sill='trim@render')
    if L == 2: return P
    bx(P, -.98, .98, 1.66, 1.71, 0, .46, 'frame@paintedmetal', .008 if L == 0 else 0)
    if L == 0: [bx(P, s * .96 - .02, s * .96 + .02, 1.4, 1.68, 0, .42, 'frame@paintedmetal') for s in (-1, 1)]
    return P


def shopfront(w, L, door_w=1.9):
    """Ground floor of a shop: tiled riser, glazing, recess trim, sign box, striped awning. The door itself is the game's."""
    P = Part(); a = w / 2; dw = door_w / 2; f = 'frame@paintedmetal'; bv = .012 if L == 0 else 0; tile = 'tile@floortile'
    for s in (-1, 1):
        x0, x1 = dw + .22, a - .42; X = lambda x: s * x
        lo, hi = sorted((X(x0), X(x1)))
        pane(P, lo, hi, .56, 2.98, .03, 'shop', 0)
        bx(P, X(dw + .04), X(a - .1), 0, .5, 0, .12, tile, bv); bx(P, X(dw + .04), X(a - .1), .5, .57, 0, .17, f, bv)
        bx(P, X(a - .42), X(a), 0, 3.32, 0, .2, 'trim@render', bv); bx(P, X(dw), X(dw + .22), 0, 3.0, 0, .14, f, bv)
        if L < 2:
            n = 3
            for k in range(1, n): x = X(lerp(x0, x1, k / n)); bx(P, x - .03, x + .03, .57, 2.98, .0, .10, f, bv)
            bx(P, X(x0), X(x1), 2.42, 2.48, 0, .09, f, bv); bx(P, X(a - .47), X(a + .03), 0, .22, 0, .25, 'trim@render', bv); bx(P, X(a - .47), X(a + .03), 3.12, 3.32, 0, .26, 'trim@render', bv)
    bx(P, -a + .42, a - .42, 2.98, 3.14, 0, .16, f, bv)
    # Transom over the door.
    pane(P, -dw, dw, 2.5, 2.98, .03, 'shop', 0); bx(P, -dw, dw, 2.42, 2.5, 0, .12, f, bv)
    # Sign box (the lettering is the game's sign atlas, 0.13 m off the wall).
    bx(P, -a + .55, a - .55, 3.42, 4.48, 0, .10, 'sign@paintedmetal')
    for y0, y1 in ((3.36, 3.46), (4.44, 4.55)): bx(P, -a + .5, a - .5, y0, y1, 0, .2, 'trim@paintedmetal', bv)
    for s in (-1, 1): bx(P, s * (a - .6), s * (a - .5), 3.42, 4.5, 0, .2, 'trim@paintedmetal', bv)
    if L == 0:
        n = 5 if w > 14 else 4
        for k in range(n):
            x = lerp(-a + 1.6, a - 1.6, k / (n - 1)); P.tube([(x, 4.5, .1), (x, 4.75, .22), (x, 4.82, .5), (x, 4.72, .68)], .014, '#2b2b2e@steel', 6); P.lathe([(.12, -.12), (.085, -.02), (.03, .03)], (x, 4.72, .7), '#2b2b2e@paintedmetal', 12, caps=False); P.sphere(.05, (x, 4.63, .7), '#fff0cf', 8, 6)
    # Awning: stretched stripes over a frame, scalloped front.
    y0, y1, o = 3.28, 2.86, 2.45; n = round((w - .6) / .42); xs = [lerp(-a + .3, a - .3, k / n) for k in range(n + 1)]
    for k in range(n):
        sl = 'awning@fabric' if k % 2 == 0 else 'stripe@fabric'; x0, x1 = xs[k], xs[k + 1]
        q = Part(); sag = [(0, y0), (.35, lerp(y0, y1, .36) - .02), (.7, lerp(y0, y1, .72) - .015), (1, y1)] if L == 0 else [(0, y0), (1, y1)]
        q.grid([[(x0, y, o * z), (x1, y, o * z)] for z, y in reversed(sag)], sl); q.grid([[(x0, y - .012, o * z), (x1, y - .012, o * z)] for z, y in sag], sl)
        if L == 2: q.add([(x0, y1, o), (x0, y1 - .26, o), (x1, y1 - .26, o), (x1, y1, o)], [(0, 1, 2, 3)], sl, False)
        else:
            m = 5 if L == 0 else 2; bot = [(lerp(x0, x1, i / m), y1 - .2 - .09 * math.sin(math.pi * i / m)) for i in range(m + 1)]
            q.grid([[(x, y, o + .005) for x, y in bot], [(x, y1, o + .005) for x, _ in bot]], sl); q.grid([[(x, y1, o - .003) for x, _ in bot], [(x, y, o - .003) for x, y in bot]], sl)
        P.merge(q)
    if L < 2:
        P.tube([(-a + .3, y1 - .02, o - .03), (a - .3, y1 - .02, o - .03)], .022, '#8d9196@steel', 6)
        for x in (-a + .32, -a / 3, a / 3, a - .32): P.tube([(x, y1 - .02, o - .03), (x, 2.55 + .4, .1)], .016, '#8d9196@steel', 6)
        for s in (-1, 1): q = Part(); q.add([(s * (a - .3), y0, 0), (s * (a - .3), y1, o), (s * (a - .3), y1 - .2, o), (s * (a - .3), y0 - .25, 0)], [(0, 1, 2, 3), (3, 2, 1, 0)], 'awning@fabric', False); P.merge(q)
    return P


def cornice(P, a, y, L, dentils=True, depth=.34):
    t = 'trim@render'; bv = .015 if L == 0 else 0
    P.prism([(0, y - .16), (depth * .35, y - .16), (depth * .45, y - .02), (depth * .8, y + .08), (depth, y + .10), (depth, y + .24), (0, y + .24)], -a - .08, a + .08, t, 'x', bv)
    if dentils and L == 0: [bx(P, x - .07, x + .07, y - .30, y - .15, 0, .16, t) for x in (lerp(-a + .2, a - .2, k / round(a * 2 / .42)) for k in range(round(a * 2 / .42) + 1))]


def topA(w, L):
    """Federation: arched windows, dentil cornice, curved pediment with ball finials. y = 0 is the footpath."""
    P = Part(); a = w / 2; t = 'trim@render'; bv = .015 if L == 0 else 0
    for k in range(5): P.merge(heritage(1.25, 1.65, L, True), at(lerp(-a + 1.9, a - 1.9, k / 4), 4.98, 0))
    cornice(P, a, 7.36, L); bx(P, -a, a, 7.6, 8.55, -.25, 0, 'wall@render'); bx(P, -a - .05, a + .05, 8.55, 8.66, -.32, .07, t, bv)
    n = 16 if L == 0 else 6; pts = [(2.6 * math.cos(math.pi * k / n), 8.62 + 1.05 * math.sin(math.pi * k / n)) for k in range(n + 1)]
    P.prism(pts, -.28, .04, 'wall@render', 'z'); q = [(p[0] * 1.05, 8.62 + (p[1] - 8.62) * 1.1) for p in pts]
    P.tube([(x, y, -.1) for x, y in q], .09, t, 8 if L == 0 else 4)
    if L < 2:
        P.cyl(.42, .42, .05, (0, 9.1, .03), t, 24 if L == 0 else 8, 'z'); P.cyl(.34, .34, .02, (0, 9.1, .08), 'accent@paintedmetal', 24 if L == 0 else 8, 'z')
        for s in (-1, 1):
            for x in (a - .28, 2.95): bx(P, s * x - .24, s * x + .24, 7.6, 8.95, -.3, .10, t, bv); P.lathe([(.10, 0), (.13, .05), (.06, .12), (.2, .28), (.2, .42), (.08, .56), (.02, .64)], (s * x, 8.95, -.1), t, 12 if L == 0 else 6)
        for s in (-1, 1): bx(P, s * a, s * (a - .34), 4.62, 7.2, 0, .09, t, bv)
    bx(P, -a, a, 4.6, 4.74, 0, .15, t, bv); return P


def topB(w, L):
    """Art deco: stepped parapet, fins, ribbon windows under an eyebrow."""
    P = Part(); a = w / 2; t = 'trim@render'; ac = 'accent@paintedmetal'; bv = .015 if L == 0 else 0
    for s in (-1, 1):
        x0, x1 = 1.55, a - .9; c = (x0 + x1) / 2; P.merge(win(x1 - x0, 1.55, L, 'home', split=4, sill='trim@render'), at(s * c, 5.05, 0))
        P.prism([(0, 6.78), (.5, 6.74), (.55, 6.82), (.5, 6.90), (0, 6.92)], min(s * (x0 - .3), s * (x1 + .3)), max(s * (x0 - .3), s * (x1 + .3)), t, 'x', bv)
        if L < 2: [bx(P, s * (x0 - .3), s * (x1 + .3), 7.2 + k * .2, 7.28 + k * .2, 0, .07, ac if k == 1 else t, bv) for k in range(3)]
    bx(P, -a, a, 7.4, 8.3, -.25, 0, 'wall@render')
    for k, (hw, y) in enumerate(((3.4, 8.7), (2.3, 9.1), (1.2, 9.55))): bx(P, -hw, hw, 8.2, y, -.25, .06 + k * .05, 'wall@render', bv); bx(P, -hw - .04, hw + .04, y, y + .09, -.29, .11 + k * .05, t, bv)
    bx(P, -a - .04, a + .04, 8.3, 8.4, -.3, .06, t, bv)
    for x in (-.75, -.25, .25, .75): bx(P, x - .11, x + .11, 4.9, 9.95 - abs(x) * .5, 0, .30, t, .03 if L == 0 else 0)
    if L < 2: [bx(P, s * .5 - .1, s * .5 + .1, 5.3, 8.4, .02, .05, 'office@glass' if False else ac) for s in (-1, 0, 1)]
    return P


def topC(w, L):
    """Queensland pub balcony: turned posts, iron lace, bullnose roof."""
    P = Part(); a = w / 2; t = 'trim@paintedmetal'; bv = .012 if L == 0 else 0; D = 2.35; fy = 4.7
    for k in range(4): P.merge(heritage(1.15, 2.0, L), at(lerp(-a + 2.1, a - 2.1, k / 3), 4.92, 0))
    bx(P, -a, a, fy - .16, fy, 0, D, 'deck@timber'); bx(P, -a, a, fy - .32, fy + .02, D - .04, D + .03, t, bv)
    xs = [lerp(-a + .12, a - .12, k / 5) for k in range(6)]; z = D - .1; top = 7.15
    for x in xs:
        P.lathe([(.075, fy), (.075, fy + 1.0), (.05, fy + 1.08), (.045, top - .3), (.07, top - .22), (.07, top)], (x, 0, z), t, 10 if L == 0 else 4, caps=False)
    bx(P, -a, a, fy + .98, fy + 1.05, z - .04, z + .04, t); bx(P, -a, a, fy + .12, fy + .17, z - .025, z + .025, t); bx(P, -a, a, top - .02, top + .14, z - .05, z + .05, t)
    if L < 2:
        n = round(w / (.13 if L == 0 else .45))
        for k in range(n): x = lerp(-a + .1, a - .1, k / (n - 1)); bx(P, x - .009, x + .009, fy + .17, fy + .98, z - .009, z + .009, t)
        for s in (-1, 1): bx(P, s * a - .03, s * a + .03, fy + .98, fy + 1.05, 0, z, t); [bx(P, s * a - .009, s * a + .009, fy + .17, fy + .98, .1 + q * .28, .118 + q * .28, t) for q in range(8)]
    if L == 0:
        for i in range(5):  # lace brackets and frieze
            x0, x1 = xs[i], xs[i + 1]
            for x, s in ((x0, 1), (x1, -1)):
                P.tube([(x + s * .06, top - .75, z), (x + s * .20, top - .62, z), (x + s * .32, top - .38, z), (x + s * .62, top - .22, z), (x + s * .75, top - .04, z)], .014, t, 5)
                for r, cx, cy in ((.10, .20, -.24), (.07, .40, -.13), (.055, .13, -.44)): P.tube([(x + s * cx + r * math.cos(q * math.pi / 5), top + cy + r * math.sin(q * math.pi / 5), z) for q in range(10)], .009, t, 4, closed=True)
            m = round((x1 - x0) / .2)
            for q in range(m): cx = lerp(x0 + .12, x1 - .12, q / (m - 1)); P.tube([(cx + .07 * math.cos(b * math.pi / 4), top - .10 + .07 * math.sin(b * math.pi / 4), z) for b in range(8)], .008, t, 4, closed=True)
    prof = [(0, 7.62), (D * .55, 7.42), (D * .85, 7.30), (D + .05, 7.18), (D + .16, 7.02)]
    q = Part(); q.grid([[(x, y, zz) for x in (-a - .1, a + .1)] for zz, y in reversed(prof)], 'roof@corrugated'); q.grid([[(x, y - .02, zz) for x in (-a - .1, a + .1)] for zz, y in prof], 'soffit@render'); P.merge(q)
    cornice(P, a, 8.05, L, False, .26); bx(P, -a, a, 7.4, 9.0, -.25, 0, 'wall@render'); bx(P, -a - .05, a + .05, 9.0, 9.12, -.32, .08, 'trim@render', bv)
    P.prism([(-1.7, 9.1), (1.7, 9.1), (0, 9.95)], -.28, .04, 'wall@render', 'z'); [P.tube([(s * 1.85, 9.08, -.08), (0, 10.02, -.08)], .09, 'trim@render', 6) for s in (-1, 1)] if L < 2 else None
    return P


def topD(w, L):
    """Low modern parapet for the single-storey corner shops."""
    P = Part(); a = w / 2; bv = .015 if L == 0 else 0
    bx(P, -a, a, 4.7, 5.5, -.25, .02, 'wall@panel'); bx(P, -a - .06, a + .06, 5.5, 5.6, -.3, .1, 'trim@paintedmetal', bv); bx(P, a - 2.6, a - .3, 4.6, 6.4, -.2, .16, 'accent@paintedmetal', bv)
    if L < 2: [bx(P, a - 2.6 + .12 + k * .24, a - 2.6 + .2 + k * .24, 4.7, 6.3, .16, .22, 'trim@paintedmetal') for k in range(9)]
    return P


def lobby(L):
    """Tower entrance, 13 m wide: glass doors, steel canopy, planters."""
    P = Part(); f = 'frame@steel'; bv = .012 if L == 0 else 0
    pane(P, -6.3, 6.3, .1, 3.25, .09, 'office', 0, 2); bx(P, -6.5, 6.5, 3.25, 3.42, 0, .22, f, bv)
    for s in (-1, 1): bx(P, s * 6.3, s * 6.55, 0, 3.42, 0, .22, f, bv)
    if L < 2:
        for x in (-4.4, -2.6, -.9, 0, .9, 2.6, 4.4): bx(P, x - .03, x + .03, .1, 3.25, .06, .16, f, bv)
        bx(P, -6.3, 6.3, 2.45, 2.52, .06, .16, f, bv); bx(P, -6.3, 6.3, 0, .1, 0, .2, f)
        for x in (-.12, .12): P.tube([(x, .9, .2), (x, 1.7, .2)], .018, '#d9d6cc@steel', 8); [bx(P, x - .012, x + .012, y, y + .02, .12, .2, '#d9d6cc@steel') for y in (.95, 1.62)]
    bx(P, -5.6, 5.6, 3.5, 3.72, 0, 3.1, 'canopy@paintedmetal', .03 if L == 0 else 0); bx(P, -5.45, 5.45, 3.47, 3.5, .1, 3.0, '#e8e2d2')
    for s in (-1, 1):
        P.cyl(.14, .14, 3.5, (s * 5.1, 0, 2.7), f, 16 if L == 0 else 6, caps=False); bx(P, s * 3.5, s * 6.3, 0, .5, .5, 1.25, 'base@concrete', .02 if L == 0 else 0); bx(P, s * 3.58, s * 6.22, .44, .52, .58, 1.17, '#4d3a2a@soil')
        if L == 0:
            P.cyl(.2, .2, .04, (s * 5.1, 0, 2.7), f, 16)
            for k in range(26): # clipped hedge of leaves
                x = s * lerp(3.7, 6.1, R.random()); zz = lerp(.65, 1.1, R.random()); P.sphere(lerp(.12, .2, R.random()), (x, .62 + R.random() * .18, zz), '#4f7a3a@foliage' if k % 3 else '#5f8f45@foliage', 7, 5)
        else: bx(P, s * 3.62, s * 6.18, .5, .85, .6, 1.15, '#4f7a3a@foliage')
    if L == 0: [P.cyl(.07, .07, .01, (x, 3.462, 1.6), '#fff4d8', 12) for x in (-4, -2, 0, 2, 4)]
    return P


def plantroom(L):
    """Rooftop: packaged air-conditioner with duct, stair hut, vents."""
    P = Part(); s = '#c9ccc8@paintedmetal'; bv = .02 if L == 0 else 0
    bx(P, -2.2, .4, .25, 1.75, -1.0, 1.0, s, bv); [bx(P, x - .06, x + .06, 0, .25, -1, 1, '#6c6f72@steel') for x in (-2.0, -.9, .2)]
    for x in (-1.6, -.4): P.cyl(.48, .48, .1, (x, 1.75, 0), '#5a5f64@steel', 20 if L == 0 else 8); P.cyl(.40, .40, .01, (x, 1.851, 0), '#26282c', 20 if L == 0 else 8)
    if L == 0:
        for k in range(9): bx(P, -2.1, .3, .45 + k * .13, .50 + k * .13, 1.0, 1.03, '#8d9196@steel')
        for x in (-1.6, -.4): [P.tube([(x + .44 * math.cos(q), 1.87, .44 * math.sin(q)), (x - .44 * math.cos(q), 1.87, -.44 * math.sin(q))], .008, '#c9ccc8@steel', 4) for q in (0, .785, 1.57, 2.356)]
    P.tube([(.4, 1.1, 0), (1.5, 1.1, 0), (1.9, .9, 0), (1.9, 0, 0)], .32, '#a9acac@steel', 12 if L == 0 else 5)
    if L < 2: vent(P, 2.7, .1, .8, L); vent(P, 2.7, .1, -.8, L); P.tube([(-2.4, .12, 1.3), (2.6, .12, 1.3)], .05, '#b87a4a@steel', 6)
    return P


def stairhut(L):
    P = Part(); shell(P, 3, 2.5, 2.4, 0, 0, 0, 'wall@render', 30); bx(P, -1.65, 1.65, 2.5, 2.66, -1.35, 1.45, 'trim@render', .02 if L == 0 else 0); bx(P, -.45, .45, 0, 2.05, 1.2, 1.24, '#6c7177@paintedmetal')
    if L < 2: bx(P, .3, .34, .95, 1.1, 1.24, 1.3, '#c9ccc8@steel'); [bx(P, x - .5, x + .5, 1.2, 1.9, -1.22, -1.2, '#5a5f64@steel') for x in (-.8, .8)]
    P.tube([(1.2, 2.6, 0), (1.2, 5.4, 0)], .03, '#8d9196@steel', 6)
    if L == 0: P.lathe([(.02, 0), (.3, .05), (.5, .16)], (-.8, 3.0, .2), '#dcdcd6@paintedmetal', 18, rot=Matrix.Rotation(1.0, 3, 'X'), caps=False); P.lathe([(.5, .165), (.3, .055), (.02, .005)], (-.8, 3.0, .2), '#dcdcd6@paintedmetal', 18, rot=Matrix.Rotation(1.0, 3, 'X'), caps=False); P.tube([(-.8, 2.6, 0), (-.8, 3.0, .15)], .03, '#8d9196@steel', 6)
    return P


def tank(L):
    """Timber-stave water tank on legs."""
    P = Part(); n = 24 if L == 0 else 10
    P.lathe([(1.25, 1.6), (1.25, 3.7)], (0, 0, 0), '#8a6446@timber', n, smooth=False); P.cyl(1.4, .1, .75, (0, 3.7, 0), '#6c7177@corrugated', n)
    for y in (1.8, 2.4, 3.0, 3.5): P.lathe([(1.265, y), (1.265, y + .05)], (0, 0, 0), '#5c5f66@steel', n, caps=False) if L < 2 else None
    for x in (-.85, .85):
        for z in (-.85, .85): bx(P, x - .07, x + .07, 0, 1.6, z - .07, z + .07, '#5c5f66@steel')
    if L == 0: [P.tube([(x, .1, z), (-x, 1.5, z)], .025, '#5c5f66@steel', 5) for x in (-.85, .85) for z in (-.85, .85)]
    return P


def dock(L):
    """Warehouse roller door, 4.4 x 4.6, with frame, bumpers, bollards and a light."""
    P = Part(); f = 'frame@paintedmetal'; bv = .015 if L == 0 else 0; c = 'door@corrugated'
    bx(P, -2.2, 2.2, 0, 4.6, 0, .04, c); bx(P, -2.45, 2.45, 4.6, 5.05, 0, .42, f, .04 if L == 0 else 0)
    for s in (-1, 1): bx(P, s * 2.2, s * 2.42, 0, 4.6, 0, .16, f, bv)
    if L < 2:
        for k in range(23 if L == 0 else 0): bx(P, -2.2, 2.2, .08 + k * .2, .17 + k * .2, .04, .065, c, .008)
        for s in (-1, 1): P.lathe([(.085, 0), (.085, .95), (.05, 1.0)], (s * 2.75, 0, .75), ['#e2b33a@paintedmetal'] * 2, 12 if L == 0 else 6); P.cyl(.087, .087, .14, (s * 2.75, .55, .75), '#26282c', 12 if L == 0 else 6)
        bx(P, -.22, .22, 5.3, 5.42, 0, .5, '#3a3d42@paintedmetal', bv); bx(P, -.18, .18, 5.28, 5.30, .2, .46, '#fff4d8'); bx(P, -2.2, 2.2, 0, .1, .03, .08, '#1d1d1f@rubber')
    return P


def container(L):
    """20 ft shipping container, centred, bottom at y = 0."""
    P = Part(); W, H, D = 6.06, 2.59, 2.44; a, b = W / 2, D / 2; s = 'paint@paintedmetal'
    if L == 2: P.box((W, H, D), (0, H / 2, 0), s); return P
    def ribs(length, n, depth, z, y0, y1, m):
        rows = [[], []]; p = length / n
        for k in range(n):
            for dx, dz in ((0, 0), (.3, 0), (.42, -depth), (.88, -depth)): rows[0].append((-length / 2 + (k + dx) * p, y0, z + dz)); rows[1].append((-length / 2 + (k + dx) * p, y1, z + dz))
        rows[0].append((length / 2, y0, z)); rows[1].append((length / 2, y1, z)); q = Part(); q.grid(rows, s, False); P.merge(q, m)
    k = 20 if L == 0 else 10
    for f in ('z', '-z'): ribs(W - .3, k, .045, b - .03, .16, H - .12, Matrix.Rotation(FACE[f], 4, 'Y'))
    ribs(D - .3, 8 if L == 0 else 4, .045, a - .03, .16, H - .12, Matrix.Rotation(FACE['-x'], 4, 'Y'))
    bx(P, -a + .02, a - .02, H - .06, H - .02, -b + .02, b - .02, s)
    for sx in (-1, 1):
        for sz in (-1, 1): bx(P, sx * a, sx * (a - .16), 0, H, sz * b, sz * (b - .16), s); [bx(P, sx * (a + .005), sx * (a - .18), y, y + .12, sz * (b + .005), sz * (b - .165), '#4a4d50@steel') for y in (-.0, H - .12)]
    for sz in (-1, 1): bx(P, -a, a, 0, .16, sz * b, sz * (b - .06), s); bx(P, -a, a, H - .12, H, sz * b, sz * (b - .06), s)
    bx(P, -a, -a + .06, 0, .16, -b, b, s); bx(P, -a, -a + .06, H - .12, H, -b, b, s)
    for sg in (-1, 1): bx(P, a - .05, a - .02, .14, H - .12, sg * .01, sg * (b - .16), s)
    bx(P, a - .06, a, 0, .14, -b, b, s); bx(P, a - .06, a, H - .12, H, -b, b, s)
    if L == 0:
        for z in (-.82, -.3, .3, .82): P.tube([(a + .015, .06, z), (a + .015, H - .06, z)], .017, '#b9bcbc@steel', 6); [bx(P, a - .01, a + .04, y, y + .07, z - .05, z + .05, '#8d9196@steel') for y in (.35, 1.2, 2.1)]; bx(P, a + .015, a + .035, 1.05, 1.09, z, z + .28 * (1 if z < 0 else -1), '#b9bcbc@steel')
        bx(P, a - .02, a - .012, 1.55, 2.0, .25, .75, '#f1efe6')
    return P


def palisade(L):
    """3 m steel fence panel, 2 m high, centred on x."""
    P = Part(); s = 'fence@steel'; bx(P, -1.5, -1.44, 0, 2.1, -.03, .03, s)
    for y in (.3, 1.6): bx(P, -1.5, 1.5, y, y + .05, -.02, .02, s)
    n = {0: 18, 1: 12, 2: 7}[L]
    for k in range(n):
        x = -1.5 + 3 * (k + .5) / n; w = .035 if L < 2 else .06
        if L == 0: P.prism([(x - w, .08), (x + w, .08), (x + w, 1.9), (x, 2.04), (x - w, 1.9)], .02, .032, s, 'z')
        else: bx(P, x - w, x + w, .08, 2.0, .02, .03, s)
    return P


def pallets(L):
    P = Part(); t = '#a3825a@timber'
    for j in range(5 if L < 2 else 1):
        y = j * .145; ry = Matrix.Rotation(R.uniform(-.06, .06), 4, 'Y')
        if L == 2: bx(P, -.6, .6, 0, .72, -.6, .6, t); break
        for x in (-.55, 0, .55): bx(P, x - .04, x + .04, y + .02, y + .11, -.6, .6, t, m=ry)
        for k in range(7 if L == 0 else 4): z = lerp(-.54, .54, k / ((7 if L == 0 else 4) - 1)); bx(P, -.6, .6, y + .11, y + .13, z - .05, z + .05, t, m=ry); (bx(P, -.6, .6, y, y + .02, z - .05, z + .05, t, m=ry) if L == 0 and k % 3 == 0 else None)
    return P


def pump(L):
    """Fuel dispenser, two sides."""
    P = Part(); bv = .03 if L == 0 else 0; c = 'paint@paintedmetal'
    bx(P, -.42, .42, 0, .18, -.32, .32, '#3a3d42@paintedmetal', .01 if L == 0 else 0); bx(P, -.40, .40, .18, 1.75, -.29, .29, '#ece8de@paintedmetal', bv); bx(P, -.44, .44, 1.75, 2.12, -.33, .33, c, bv)
    for f in ('z', '-z'):
        m = Matrix.Rotation(FACE[f], 4, 'Y'); bx(P, -.28, .28, 1.22, 1.6, .29, .30, '#17241f@glass', m=m); bx(P, -.40, .40, .3, .75, .29, .296, c, m=m)
        if L < 2: [bx(P, -.24 + k * .17, -.12 + k * .17, 1.0, 1.12, .29, .305, x, m=m) for k, x in enumerate(('#3a8a4a', '#e2c25a', '#2b2b2e'))]
    for s in (-1, 1):
        if L < 2: bx(P, s * .40, s * .5, .85, 1.2, -.1, .1, '#2b2b2e@paintedmetal', .01 if L == 0 else 0); P.tube([(s * .47, 1.18, 0), (s * .62, .9, .05), (s * .60, .35, .1), (s * .5, .25, .0), (s * .43, .45, -.12), (s * .42, 1.72, -.15)], .02, '#1d1d1f@rubber', 8 if L == 0 else 4)
        if L == 0: P.tube([(s * .47, .92, 0), (s * .47, 1.2, .02), (s * .47, 1.26, .12), (s * .47, 1.16, .22)], .022, c, 8)
    return P


pk = Pack('build')
AO = dict(ao=.85, ao_dist=1.1, rays=26, ground=0)
def put(mid, fn, ao=AO, **meta):
    lods = []
    for L in (0, 1, 2): R.seed(hash(mid) % 997 if False else sum(map(ord, mid))); lods.append(bake(fn(L), 32, **(ao if L == 0 else {**ao, 'rays': 14} if L == 1 else {})))
    if any(s.split('@')[0] in ('home', 'office', 'shop') for b in lods for s in b['slots']): meta['rooms'] = True
    pk.add(mid, lods, meta)

F = dict(ao=.8, ao_dist=.35, rays=20)
put('house.0', house0); put('house.1', house1); put('house.2', house2); put('house.3', house3)
put('win.office', officewin, F); put('win.heritage', lambda L: heritage(1.35, 1.6, L), F)
put('shop.front.wide', lambda L: shopfront(16.6, L), AO); put('shop.front.slim', lambda L: shopfront(13, L), AO)
put('shop.top.a', lambda L: topA(16.6, L), F); put('shop.top.b', lambda L: topB(16.6, L), F); put('shop.top.c', lambda L: topC(16.6, L), F); put('shop.top.d', lambda L: topD(13, L), F)
put('lobby', lobby); put('roof.plant', plantroom); put('roof.hut', stairhut); put('roof.tank', tank)
put('dock', dock, F); put('container', container, dict(ao=.6, ao_dist=.3, rays=16)); put('fence.palisade', palisade, {}); put('pallets', pallets, dict(ao=.8, ao_dist=.3, rays=16, ground=0)); put('pump', pump, F)
pk.save()
