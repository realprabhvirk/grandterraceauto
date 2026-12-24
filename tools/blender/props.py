"""Street, park, plaza and beach furniture.   blender -b --factory-startup --python tools/blender/props.py"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

pk = Pack('props')
def put(mid, fn, ao=None, **meta): add_model(pk, mid, fn, ao, **meta)
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]  # segments per level
BV = lambda L, b: b if L == 0 else 0
TIM, IRON, GALV, DARK = 'wood@timber', '#2f3133@paintedmetal', '#8d9190@steel', '#26282b@paintedmetal'


# ---- power pole: wires hang at y 8.55, x -0.75 / 0 / 0.75 ------------------------------------------
def powerpole(L, tx=False):
    P = Part(); n = S(L, 14, 8, 5); w = '#7a624c@bark'
    P.lathe([(.17, 0), (.165, 1.2), (.15, 4), (.13, 7), (.118, 9)], slot=w, seg=n)
    if L == 0: P.lathe([(.12, 9), (.125, 9.02), (.06, 9.06), (0, 9.07)], slot=GALV, seg=n)
    beam(P, (-1.02, 8.36, .16), (1.02, 8.36, .16), .10, .13, '#6d5641@timber', BV(L, .012))
    if L < 2:
        for s in (-1, 1): bar(P, (s * .62, 8.33, .22), (s * .02, 7.75, .14), .016, GALV, S(L, 6, 4))
    for x in (-.75, 0, .75):
        z = .16
        if L == 2: P.cyl(.045, .03, .16, (x, 8.42, z), '#8b5f47@glass', 5); continue
        P.cyl(.014, .014, .10, (x, 8.40, z), GALV, 6)
        P.lathe([(.022, 8.45), (.052, 8.455), (.055, 8.475), (.03, 8.485), (.048, 8.50), (.05, 8.52), (.028, 8.53), (.034, 8.55), (.02, 8.575), (0, 8.58)], (x, 0, z), '#8b5f47@glass', S(L, 12, 6))
    if L < 2:
        P.lathe([(.171, 1.55), (.174, 1.555), (.171, 1.85)], slot='#c9ccc8@steel', seg=n, caps=False)
        bx(P, -.06, .06, 2.05, 2.2, .14, .165, '#e2b33a@paintedmetal')
        bar(P, (-.13, .05, .10), (-.12, 7.6, .07), .012, '#5a5c5a@steel', 5)
        for y in (3.0, 5.2): P.lathe([(.152, y), (.156, y + .01), (.152, y + .05)], slot=GALV, seg=n, caps=False)
    if tx:  # pole transformer on two brackets
        c = (0, 6.0, .48)
        P.lathe([(.0, -.02), (.25, 0), (.27, .04), (.27, .78), (.29, .80), (.29, .84), (.12, .92), (0, .94)], c, '#8f9695@paintedmetal', S(L, 18, 8, 6))
        if L < 2:
            for k in range(S(L, 14, 7)):
                a = math.pi * (k / S(L, 14, 7)) * 1.6 - math.pi * .3
                bx(P, -.012, .012, 6.1, 6.7, .27, .37, '#858c8b@paintedmetal', m=move(0, 0, .48) @ turn(a))
            for x in (-.12, .12): P.lathe([(.03, 6.88), (.05, 6.90), (.03, 6.93), (.05, 6.96), (.03, 6.99), (.02, 7.08)], (x, 0, .48), '#8b5f47@glass', S(L, 10, 6))
            for y in (6.2, 6.6): bx(P, -.05, .05, y, y + .07, .08, .3, GALV)
            for x in (-.12, .12): P.tube([(x, 7.08, .48), (x * 1.5, 7.6, .4), (x * 4, 8.3, .2)], .008, '#26282b@rubber', 4)
    return P


# ---- street lights: arm along +Z, lens separate (it glows) -----------------------------------------
def streetlight(H, arm, L, r=.085, col='pole@paintedmetal'):
    P = Part(); n = S(L, 12, 7, 5); y = H - .06
    P.lathe([(r * 1.35, 0), (r * 1.35, .55), (r * 1.05, .62), (r * .72, H - .75)], slot=col, seg=n)
    pts = [(0, H - .76, 0), (0, H - .34, .02), (0, H - .10, .16), (0, y + .03, .42), (0, y + .05, arm - .42)] if L < 2 else [(0, H - .76, 0), (0, y, .25), (0, y + .05, arm - .4)]
    P.tube(pts, [r * .7, r * .68, r * .62, r * .55, r * .5][:len(pts)], col, n)
    # slim LED lantern
    if L == 2: bx(P, -.13, .13, y - .02, y + .09, arm - .48, arm + .26, col)
    else:
        rows = []
        for z, w, h in ((-.52, .05, .05), (-.40, .10, .085), (-.12, .155, .115), (.16, .15, .095), (.26, .09, .05)):
            rows.append([(math.cos(a) * w, y + .0 + max(0, math.sin(a)) * h, arm + z) for a in [math.pi * k / 8 for k in range(9)]])
        P.grid(rows, col); P.grid([[(-q[len(q) // 2 + 4][0], y, q[0][2]), (q[-1][0], y, q[0][2])] for q in rows], col, False, True)
        bx(P, -.145, .145, y - .025, y + .004, arm - .34, arm + .24, col, BV(L, .008))
        if L == 0:
            for k in range(4): bx(P, -.004, .004, y + .09, y + .135, arm - .32, arm - .06, col, m=move(-.075 + k * .05, 0, 0))
            P.cyl(.03, .03, .05, (0, y + .10, arm + .06), '#5c6468@glass', 10)
    if L < 2:
        bx(P, -.16, .16, 0, .03, -.16, .16, '#8f8b82@concrete', BV(L, .01)); bx(P, -.05, .05, .75, 1.05, r * .98, r * 1.12, '#6d716e@paintedmetal', BV(L, .004))
        if L == 0:
            for x in (-.12, .12):
                for z in (-.12, .12): P.cyl(.014, .014, .05, (x, .03, z), GALV, 6)
    return P
def lens(H, arm, L): P = Part(); y = H - .06; return P.box((.235, .02, .46), (0, y - .034, arm - .05), 'lens@plain', BV(L, .006))


# ---- signs: posts + blank plates; the printed faces are drawn by the game at z = +0.002 -------------
def signpost(kind, L, H=2.7, y=2.35):
    P = Part(); P.cyl(.032, .032, H, slot=GALV, seg=S(L, 12, 6, 4), at=(0, 0, -.045))
    if L == 0: P.lathe([(.034, H), (.034, H + .01), (.0, H + .02)], (0, 0, -.045), '#55595a@rubber', 12)
    pl = '#b9bdba@steel'; t = -.012
    if kind == 'give': out = [(-.42, .29), (-.37, .335), (.37, .335), (.42, .29), (.045, -.41), (-.045, -.41)]
    elif kind == 'round': n = S(L, 28, 14, 8); out = [(.33 * math.cos(-2 * math.pi * k / n), .33 * math.sin(-2 * math.pi * k / n)) for k in range(n)]
    elif kind == 'rect': out = [(-.30, .38), (.30, .38), (.30, -.38), (-.30, -.38)]
    if kind: P.prism([(a, y + b) for a, b in out], t, 0, pl, 'z')
    if kind and L < 2:
        for dy in (-.13, .16): bx(P, -.14, .14, y + dy - .018, y + dy + .018, t - .018, t, GALV); bx(P, -.045, .045, y + dy - .016, y + dy + .016, -.085, t, GALV)
    if L == 0: P.lathe([(.16, 0), (.13, .04), (.04, .06)], (0, 0, -.045), '#8f8b82@concrete', 12, caps=False)
    return P


def bollard(L):
    P = Part(); n = S(L, 16, 8, 5)
    P.lathe([(.10, 0), (.10, .82), (.115, .84), (.115, .90), (.085, .95), (0, .97)], slot='#4d4438@timber', seg=n)
    P.lathe([(.103, .66), (.105, .665), (.105, .755), (.103, .76)], slot='#e2b33a@paintedmetal', seg=n, caps=False)
    if L == 0: P.lathe([(.103, .55), (.104, .553), (.104, .597), (.103, .6)], slot='#e9e9e4@steel', seg=n, caps=False)
    return P


def letterbox(L):
    P = Part(); b = BV(L, .008)
    # rendered pillar, metal box with rounded lid, number plate, paper slot
    bx(P, -.21, .21, 0, .92, -.17, .17, '#b9aa92@render', BV(L, .015)); bx(P, -.25, .25, .92, .98, -.21, .21, '#8f8574@concrete', BV(L, .012))
    n = S(L, 14, 8, 4); prof = [(-.17, .98), (.17, .98), (.17, 1.16)] + [(.17 * math.cos(math.pi * k / n), 1.16 + .13 * math.sin(math.pi * k / n)) for k in range(1, n)] + [(-.17, 1.16)]
    P.prism(prof, -.20, .22, 'paint@paintedmetal', 'z', 0, m=None)
    if L < 2:
        bx(P, -.13, .13, 1.12, 1.15, .22, .245, '#26282b@paintedmetal', b); P.box((.25, .025, .06), (0, 1.17, .245), 'paint@paintedmetal', b)
        P.cyl(.045, .045, .01, (0, 1.05, .22), '#c9ccc8@steel', S(L, 14, 8), 'z'); bx(P, -.10, .10, .60, .74, .17, .182, '#2f3133@paintedmetal', b)
        if L == 0:
            for x, w in ((-.045, .03), (.03, .045)): bx(P, x - w / 2, x + w / 2, .625, .715, .182, .188, '#e9e4d6@paintedmetal')
            P.cyl(.035, .035, .30, (0, .995, -.05), '#e9e4d6@fabric', 10, 'z', rot=Matrix.Rotation(0, 3, 'Y')) if False else None
    return P


def wheelie(L):
    P = Part(); b = BV(L, .03); g = '#3f5f49@panel'
    rows = [[(sx * lerp(.20, .275, t), lerp(.10, .96, t), sz * lerp(.22, .33, t) + lerp(.03, 0, t)) for sx, sz in ((-1, -1), (-1, -.85), (-1, .85), (-.85, 1), (.85, 1), (1, .85), (1, -.85), (.85, -1), (-.85, -1), (-1, -1))] for t in ([0, .06, .5, .93, 1] if L == 0 else [0, 1])]
    P.grid(rows, g, True, True)
    bx(P, -.29, .29, .93, .975, -.35, .34, g, BV(L, .012)); bx(P, -.195, .195, .07, .11, -.18, .24, g)
    lid = [[(x, .985 + .055 * (1 - (x / .3) ** 2) * (1 - ((z - .01) / .4) ** 2) + (.0 if L else .0), z) for x in (-.30, -.2, 0, .2, .30)] for z in (-.36, -.2, 0, .2, .38)]
    P.grid(lid, 'paint@panel', True, True); bx(P, -.30, .30, .955, .988, -.36, .385, 'paint@panel', BV(L, .010))
    if L < 2:
        bar(P, (-.24, .95, -.41), (.24, .95, -.41), .016, g, S(L, 8, 5)); [bx(P, s * .2, s * .24, .90, .97, -.42, -.33, g) for s in (-1, 1)]
        bar(P, (-.27, .10, -.20), (.27, .10, -.20), .012, GALV, 6)
    for s in (-1, 1):
        P.cyl(.10, .10, .05, (s * .245 - (.05 if s < 0 else 0) + (.0 if s > 0 else 0), .10, -.20), '#222325@rubber', S(L, 16, 8, 5), 'x', bevel=BV(L, .012))
    if L == 0:
        for z in (-.12, .12): bx(P, -.02, .02, .2, .85, .0, .012, g, m=move(z, 0, .30) @ turn(-.13, 'X'))
        P.box((.16, .10, .004), (0, .7, .318), '#d9dcd6@plain', rot=Matrix.Rotation(-.13, 3, 'X'))
    return P


def townbin(L):
    P = Part(); n = S(L, 20, 10, 6)
    P.lathe([(.27, 0), (.28, .04), (.28, .08)], slot=DARK, seg=n)
    if L == 2: P.cyl(.29, .29, .80, (0, .08, 0), '#33523f@paintedmetal', n)
    else:
        P.cyl(.255, .255, .80, (0, .08, 0), '#1d1f21@paintedmetal', n)
        k = S(L, 22, 12)
        for i in range(k): P.box((.055 if L == 0 else .1, .78, .018), (0, .48, .285), '#33523f@paintedmetal', BV(L, .005), m=turn(2 * math.pi * i / k))
    for y in (.10, .86): P.lathe([(.27, y), (.305, y), (.305, y + .045), (.27, y + .045)], slot=DARK, seg=n, caps=False)
    P.lathe([(.30, 1.10), (.31, 1.13), (.25, 1.22), (.12, 1.27), (0, 1.28)], slot=DARK, seg=n); P.lathe([(0, 1.099), (.30, 1.10)], slot=DARK, seg=n, caps=False) if False else None
    for a in range(4): P.box((.05, .26, .02), (0, .99, .285), DARK, m=turn(a * math.pi / 2 + .4))
    if L == 0: P.box((.18, .12, .006), (0, .55, .30), '#e9e4d6@paintedmetal', .002)
    return P


def bench(L, W=1.8):
    """Slatted park bench with iron ends, sitting height 0.45, facing +Z."""
    P = Part(); a = W / 2
    if L == 2:
        bx(P, -a, a, .40, .46, -.20, .26, TIM); P.box((W, .40, .05), (0, .68, -.27), TIM, rot=Matrix.Rotation(-.22, 3, 'X')); [bx(P, s * a * .8, s * a * .8 + .05, 0, .42, -.2, .22, IRON) for s in (-1, 1)]; return P
    for k in range(5): P.box((W, .035, .082), (0, .448 - .012 * abs(k - 2) * .5, -.17 + k * .098), TIM, BV(L, .008))
    for k in range(4): P.box((W, .082, .032), (0, .565 + k * .10, -.245 - k * .026), TIM, BV(L, .008), rot=Matrix.Rotation(-.25, 3, 'X'))
    n = S(L, 8, 5)
    for s in (-1, 1):
        x = s * (a - .16)
        P.tube([(x, 0, -.30), (x, .22, -.21), (x, .42, -.215), (x, .92, -.355)], [(.026, .016)] * 4, IRON, n); P.tube([(x, 0, .28), (x, .22, .21), (x, .415, .23)], [(.026, .016)] * 3, IRON, n)
        P.tube([(x, .415, -.215), (x, .40, 0), (x, .415, .25)], [(.024, .016)] * 3, IRON, n); P.tube([(x, .22, -.21), (x, .28, 0), (x, .22, .21)], .012, IRON, n)
        P.tube([(x, .66, -.27), (x, .69, -.10), (x, .67, .14), (x, .60, .23), (x, .42, .235)], .017, IRON, n)
        for z in (-.30, .28): bx(P, x - .04, x + .04, 0, .015, z - .05, z + .05, IRON)
    return P


def shelter(L, W=4.0):
    """Bus shelter: steel frame, glass back and one side, timber seat, timetable, opening to +Z."""
    P = Part(); a = W / 2; f = '#4a555e@paintedmetal'; b = BV(L, .012); g = '#8fb0bd@glass'
    for x in (-a, a):
        bx(P, x - .05, x + .05, 0, 2.42, -.92, -.82, f, b)
        beam(P, (x, 2.42, -.92), (x, 2.60, .78), .07, .10, f, b)
    # curved roof
    n = S(L, 8, 4, 1); rows = []
    for k in range(n + 1): t = k / n; rows.append([(x, 2.50 + .20 * t + .06 * math.sin(t * math.pi), lerp(-1.02, .86, t)) for x in (-a - .15, a + .15)])
    P.grid(rows, '#c9cfd1@corrugated', True, True); P.grid([[(x, y - .035, z) for x, y, z in r] for r in rows], '#e4e2da@paintedmetal', True)
    bx(P, -a - .16, a + .16, 2.655, 2.74, .84, .88, f, b); bx(P, -a - .16, a + .16, 2.44, 2.52, -1.04, -1.00, f, b)
    bx(P, -a, a, .42, 2.2, -.88, -.865, g); bx(P, -a + .05, -a + .06, .42, 2.2, -.85, .05, g) if L < 2 else None
    for y in (.36, 2.2): bx(P, -a, a, y, y + .05, -.90, -.845, f, b)
    if L < 2:
        for x in (-a / 3, a / 3): bx(P, x - .02, x + .02, .4, 2.2, -.90, -.85, f)
        for y in (.36, 2.2): bx(P, -a + .03, -a + .08, y, y + .05, -.85, .08, f, b)
        bx(P, -a + .02, -a + .09, 0, 2.55, .05, .12, f, b)
        for k in range(4): bx(P, -1.45, 1.05, .43, .465, -.70 + k * .115, -.605 + k * .115, TIM, BV(L, .008))
        for x in (-1.3, .9): bx(P, x - .03, x + .03, 0, .43, -.6, -.36, f, b); bx(P, x - .03, x + .03, .39, .43, -.7, -.26, f)
        bx(P, 1.2, 1.78, .8, 1.95, -.86, -.80, f, b); bx(P, 1.24, 1.74, .84, 1.91, -.80, -.797, '#f2efe6@plain')
        if L == 0:
            bx(P, 1.24, 1.74, 1.72, 1.91, -.797, -.795, '#2f6b5a@plain')
            for k in range(9): bx(P, 1.29, 1.29 + .38 - .07 * (k % 3), 1.60 - k * .08, 1.625 - k * .08, -.797, -.795, '#7d8480@plain')
            for x in (-1.6, -1.0, -.4, .2, .8): bx(P, x, x + .28, 1.30, 1.32, -.864, -.863, '#e4ecee@plain')
    else: bx(P, -1.4, 1, .40, .46, -.7, -.3, TIM)
    return P


def signal(L):
    """Traffic light: lamps at (0, 3.92 - k * 0.37, 0.16)."""
    P = Part(); n = S(L, 14, 8, 5); b = BV(L, .012)
    P.lathe([(.12, 0), (.12, .5), (.085, .58), (.075, 3.0), (.075, 4.15), (0, 4.2)], (0, 0, -.12), '#3a3d42@paintedmetal', n)
    bx(P, -.16, .16, 2.98, 4.12, -.05, .13, '#1f2123@paintedmetal', BV(L, .025))
    bx(P, -.34, .34, 2.82, 4.28, -.065, -.045, '#1b1c1e@paintedmetal', BV(L, .008))
    if L < 2:
        for x in (-.335, .335): bx(P, min(x, x * .94), max(x, x * .94), 2.83, 4.27, -.045, -.04, '#e8e4d8@paintedmetal!')
        for y in (2.83, 4.25): bx(P, -.33, .33, y, y + .02, -.045, -.04, '#e8e4d8@paintedmetal!')
        for y in (3.1, 3.95): bx(P, -.03, .03, y, y + .05, -.12, -.04, '#3a3d42@paintedmetal')
        for k in range(3):  # visors
            y = 3.92 - k * .37; m = S(L, 14, 8); rows = []
            for z, r in ((.12, .15), (.36, .155)): rows.append([(math.cos(a) * r, y + math.sin(a) * r, z - (.0 if z < .2 else .10 * (1 - math.sin(a)) * .5)) for a in [lerp(-.35, math.pi + .35, i / m) for i in range(m + 1)]])
            P.grid(rows, '#1b1c1e@paintedmetal', True); P.grid([[(x * .97, y + (v - y) * .97, z) for x, v, z in r] for r in rows], '#141516@paintedmetal', True, True)
            P.lathe([(.15, 0), (.15, .03), (.13, .032), (.128, .024)], (0, y, .125), '#141516@paintedmetal', S(L, 18, 10), 'z', caps=False)
        bx(P, -.055, .055, 1.0, 1.24, -.05, .0, '#e2b33a@paintedmetal', b); P.cyl(.028, .028, .015, (0, 1.10, 0), '#c9ccc8@steel', 10, 'z')
        bx(P, -.17, .17, 0, .03, -.29, .05, '#8f8b82@concrete', b)
    return P


# ---- roadworks --------------------------------------------------------------------------------------
def cone(L):
    P = Part(); n = S(L, 18, 10, 6); o = '#e8641c@panel'
    bx(P, -.20, .20, 0, .035, -.20, .20, '#26282b@rubber', BV(L, .012))
    P.lathe([(.155, .035), (.145, .06), (.105, .27), (.079, .41), (.067, .47), (.035, .64), (.028, .655), (0, .655)], slot=[o, o, '#efeee8@steel', o, '#efeee8@steel' if L == 0 else o, o, o], seg=n)
    return P
def barrier(L):
    P = Part(); b = BV(L, .015)
    for y, h in ((.82, .20), (.48, .20)):
        bx(P, -1.2, 1.2, y, y + h, -.025, .025, '#efeee8@panel', b)
        for k in range(5):
            x = -1.0 + k * .5; q = [(x - .10, y), (x + .06, y), (x + .16, y + h), (x, y + h)]
            if L < 2: P.prism(q, -.028, .028, '#d9482b@panel!')
    for s in (-1, 1):
        x = s * .95; bx(P, x - .03, x + .03, .05, 1.10, -.03, .03, '#e2b33a@panel', b); beam(P, (x, .04, -.38), (x, .04, .38), .09, .07, '#26282b@rubber', b)
        if L == 0: P.cyl(.07, .07, .05, (x, 1.12, -.025), '#e8a11c@glass', 14, 'z'); P.cyl(.045, .045, .05, (x, 1.08, 0), DARK, 10)
    return P
def aframe(L):
    P = Part(); b = BV(L, .01)
    for s in (-1, 1):
        q = move(0, 0, 0) @ turn(-s * .20, 'X'); bx(P, -.45, .45, .18, .98, s * .20 - .012, s * .20 + .012, '#e8b92a@panel' if s > 0 else '#8d9190@steel', b, m=q)
        for x in (-.42, .42): bx(P, x - .02, x + .02, 0, 1.0, s * .20 - .02 - s * .02, s * .20 + .02 - s * .02, DARK, m=q)
    bx(P, -.44, .44, .96, .99, -.05, .05, DARK, b)
    if L < 2: P.box((.5, .12, .22), (0, .14, 0), '#a8875a@fabric', BV(L, .04))
    return P


# ---- parks -----------------------------------------------------------------------------------------
def fountain(L, R0=7.2):
    P = Part(); n = S(L, 56, 28, 14); st = '#cfc6b6@concrete'; wt = '#5a9ab5@glass'; k = R0 / 7.2
    P.lathe([(7.4 * k, 0), (7.4 * k, .12), (7.2 * k, .16), (7.2 * k, .50), (7.32 * k, .54), (7.36 * k, .62), (7.3 * k, .68), (6.75 * k, .68), (6.70 * k, .62), (6.70 * k, .42)], slot=st, seg=n, caps=False)
    P.lathe([(6.70 * k, .52), (0, .52)], slot=wt, seg=n, caps=False)
    P.lathe([(1.9 * k, .40), (1.75 * k, .62), (1.25 * k, .78), (1.0 * k, 1.1), (.72 * k, 1.5), (.9 * k, 1.8), (1.7 * k, 2.0), (2.75 * k, 2.12), (3.0 * k, 2.26), (3.02 * k, 2.36), (2.86 * k, 2.36), (2.6 * k, 2.24)], slot=st, seg=S(L, 40, 20, 10), caps=False)
    P.lathe([(2.72 * k, 2.29), (0, 2.29)], slot=wt, seg=S(L, 40, 20, 10), caps=False)
    P.lathe([(.55 * k, 2.2), (.45 * k, 2.5), (.30 * k, 2.8), (.40 * k, 3.05), (.95 * k, 3.25), (1.20 * k, 3.36), (1.22 * k, 3.43), (1.1 * k, 3.43), (1.0 * k, 3.36)], slot=st, seg=S(L, 28, 14, 8), caps=False)
    P.lathe([(1.05 * k, 3.39), (0, 3.39)], slot=wt, seg=S(L, 28, 14, 8), caps=False); P.lathe([(.2 * k, 3.3), (.14 * k, 3.6), (.2 * k, 3.75), (.12 * k, 3.95), (0, 4.0)], slot=st, seg=S(L, 14, 8))
    if L < 2:
        jet = '#dcebf0@glass'
        P.lathe([(.05, 3.95), (.07, 4.5), (.10, 4.9), (.05, 5.05), (0, 5.08)], slot=jet, seg=S(L, 8, 5))
        for i in range(S(L, 16, 8)):  # water arcs: rim to pool, tier to tier
            a = 2 * math.pi * i / S(L, 16, 8); T = turn(a)
            P.tube([(0, 2.33, 2.98 * k), (0, 2.28, 3.2 * k), (0, 1.75, 3.5 * k), (0, .55, 3.75 * k)], [.018, .022, .026, .04], jet, 5, m=T)
            P.tube([(0, 3.42, 1.2 * k), (0, 3.36, 1.34 * k), (0, 3.0, 1.55 * k), (0, 2.31, 1.7 * k)], [.014, .017, .02, .03], jet, 5, m=turn(a + .2))
        for i in range(8): P.box((.5, .22, .10), (0, .30, 7.22 * k), '#b9af9d@concrete', BV(L, .03), m=turn(2 * math.pi * i / 8))
        if L == 0:
            for i in range(28): P.box((.02, .16, .56), (0, .61, 7.03 * k), '#a69c8b@concrete!', m=turn(2 * math.pi * i / 28))
    return P


def bandstand(L):
    P = Part(); w = '#ece6d8@timber'; n = 8; q = math.pi / 8
    ring = lambda r, y: [(r * math.sin(2 * math.pi * k / n + q), y, r * math.cos(2 * math.pi * k / n + q)) for k in range(n)]
    P.lathe([(4.75, 0), (4.75, .58), (4.85, .60), (4.85, .70), (0, .70)], slot=['#a88f78@brick', '#d9d0bd@concrete', '#d9d0bd@concrete', '#a58362@timber'], seg=n, rot=Matrix.Rotation(q, 3, 'Y'), smooth=False, caps=False)
    for k in range(3): bx(P, -1.1, 1.1, 0, .175 * (3 - k), 4.3 + k * .3, 4.62 + k * .3, '#d9d0bd@concrete', BV(L, .012))
    for i in range(n):
        a = 2 * math.pi * i / n + q; T = turn(a); r = 4.3
        P.lathe([(.13, .70), (.13, .95), (.085, 1.0), (.075, 3.1), (.10, 3.2), (.13, 3.35)], (0, 0, r), w, S(L, 12, 8, 5), m=T)
        A, B = [(r * math.sin(t), 0, r * math.cos(t)) for t in (a, a + 2 * math.pi / n)]
        beam(P, (A[0], 3.42, A[2]), (B[0], 3.42, B[2]), .14, .20, w, BV(L, .01))
        if i != n - 1 and L < 2:  # balustrade (open at the steps)
            for y in (.82, 1.55): beam(P, (A[0], y, A[2]), (B[0], y, B[2]), .06, .07, w)
            m = S(L, 11, 6)
            for k in range(1, m): t = k / m; x, z = lerp(A[0], B[0], t), lerp(A[2], B[2], t); bx(P, x - .018, x + .018, .84, 1.53, z - .018, z + .018, w)
        if L == 0:  # lace brackets
            for s, (U, V) in ((1, (A, B)), (-1, (B, A))):
                p = [(lerp(U[0], V[0], t), y, lerp(U[2], V[2], t)) for t, y in ((.02, 2.75), (.07, 3.05), (.20, 3.28))]; P.tube(p, .02, w, 5); P.tube([(lerp(U[0], V[0], t), y, lerp(U[2], V[2], t)) for t, y in ((.02, 3.0), (.06, 3.2), (.10, 3.3))], .014, w, 5)
    rf = '#3d6a5a@corrugated'; out = ring(5.35, 3.45); mid = ring(3.0, 4.75); top = ring(.75, 5.75)
    for i in range(n):
        j = (i + 1) % n; P.add([out[i], out[j], mid[j], mid[i]], [(0, 1, 2, 3)], rf, False); P.add([mid[i], mid[j], top[j], top[i]], [(0, 1, 2, 3)], rf, False)
        P.add([out[i], out[j], (0, 3.75, 0)], [(2, 1, 0)], '#e4ddcc@timber', False)
        beam(P, out[i], out[j], .06, .16, w); bar(P, out[i], mid[i], .035, '#345b4d@paintedmetal', 5) if L < 2 else None; bar(P, mid[i], top[i], .035, '#345b4d@paintedmetal', 5) if L < 2 else None
    P.lathe([(.78, 5.72), (.70, 5.85), (.62, 6.2), (.75, 6.25), (.5, 6.5), (.2, 6.75), (.06, 6.95), (.05, 7.3), (.10, 7.36), (.10, 7.45), (0, 7.55)], slot=[w, w, w] + ['#345b4d@paintedmetal'] * 7, seg=S(L, 16, 8, 6))
    return P


def picnic(L):
    """Shelter over a table: 6 x 4.6 slab, posts at 2.6 / 2.0, table 2.6 long."""
    P = Part(); b = BV(L, .012); t = TIM
    bx(P, -3, 3, -.06, .10, -2.3, 2.3, '#b9b2a4@concrete', b)
    for x in (-2.6, 2.6):
        for z in (-2, 2):
            bx(P, x - .09, x + .09, .1, 2.6, z - .09, z + .09, t, b)
            if L < 2: beam(P, (x, 2.05, z), (x * .82, 2.55, z), .07, .09, t); beam(P, (x, 2.05, z), (x, 2.55, z * .76), .07, .09, t); bx(P, x - .11, x + .11, .1, .22, z - .11, z + .11, GALV)
    for z in (-2, 2): beam(P, (-2.9, 2.66, z), (2.9, 2.66, z), .10, .18, t, b)
    for x in (-2.6, 2.6): beam(P, (x, 2.64, -2.3), (x, 2.64, 2.3), .10, .14, t, b)
    e, r = 2.72, 3.95; A = [(-3.35, e, -2.75), (3.35, e, -2.75), (3.35, e, 2.75), (-3.35, e, 2.75)]; T = [(-.9, r, 0), (.9, r, 0)]; rf = '#7a3f31@corrugated'
    for f in ([A[3], A[2], T[1], T[0]], [A[1], A[0], T[0], T[1]]): P.add(f, [(0, 1, 2, 3)], rf, False)
    for f in ([A[2], A[1], T[1]], [A[0], A[3], T[0]]): P.add(f, [(0, 1, 2)], rf, False)
    P.add([(x, y - .04, z) for x, y, z in A], [(0, 1, 2, 3)], '#b98f64@timber', False)
    for i in range(4): beam(P, A[i], A[(i + 1) % 4], .05, .14, '#5f3227@paintedmetal')
    if L < 2:
        bar(P, T[0], T[1], .05, '#5f3227@paintedmetal', 6)
        for i, k in ((0, 0), (3, 0), (1, 1), (2, 1)): bar(P, A[i], T[k], .04, '#5f3227@paintedmetal', 6)
    for k in range(6 if L < 2 else 1): w = .165 if L < 2 else 1.0; bx(P, -1.3, 1.3, .82, .865, -.5 + k * .167, -.5 + k * .167 + w - .012, t, b)
    for s in (-1, 1):
        for k in range(2): z = s * .68 + (k - .5) * .16; bx(P, -1.3, 1.3, .52, .56, z - .072, z + .072, t, b)
        x = s * .95; beam(P, (x, .1, -.62), (x, .82, -.28), .07, .10, t); beam(P, (x, .1, .62), (x, .82, .28), .07, .10, t); bx(P, x - .035, x + .035, .43, .52, -.78, .78, t); bx(P, x - .035, x + .035, .74, .82, -.42, .42, t)
    return P


def playground(L):
    """Set on a 9 x 7 soft-fall bed: swings (-2.5, -2.2), tower + slide (2.4, -1.6), climbing dome (0, 2.6)."""
    P = Part(); R0, B, Y, G = '#cf4a38@paintedmetal', '#3178b0@paintedmetal', '#e8b83a@paintedmetal', '#4f9a55@paintedmetal'; n = S(L, 10, 6, 4); b = BV(L, .02)
    bx(P, -4.5, 4.5, -.10, .07, -3.5, 3.5, '#9a6f4c@leaflitter')
    for z in (-3.55, 3.55): bx(P, -4.65, 4.65, -.1, .20, z - .08, z + .08, TIM, b)
    for x in (-4.57, 4.57): bx(P, x - .08, x + .08, -.1, .20, -3.5, 3.5, TIM, b)
    sx, sz = -2.5, -2.2
    for s in (-1, 1):
        for t in (-1, 1): bar(P, (sx + s * 1.75, 0, sz + t * .85), (sx + s * 1.6, 2.5, sz), .042, B, n)
        if L < 2: bar(P, (sx + s * 1.69, 1.0, sz - .5), (sx + s * 1.69, 1.0, sz + .5), .025, B, n)
    bar(P, (sx - 1.72, 2.5, sz), (sx + 1.72, 2.5, sz), .05, Y, n)
    for dx in (-.62, .62):
        P.box((.46, .035, .19), (sx + dx, .50, sz), '#222325@rubber', BV(L, .015))
        for s in (-1, 1): bar(P, (sx + dx + s * .21, .5, sz), (sx + dx + s * .19, 2.47, sz), .008, GALV, 4)
    tx, tz = 2.4, -1.6  # tower
    for x in (-.65, .65):
        for z in (-.65, .65): bx(P, tx + x - .05, tx + x + .05, 0, 2.95 if L < 2 else 2.8, tz + z - .05, tz + z + .05, G, b)
    bx(P, tx - .7, tx + .7, 1.46, 1.54, tz - .7, tz + .7, TIM, b)
    P.add([(tx - .95, 2.75, tz + .95), (tx + .95, 2.75, tz + .95), (tx + .95, 2.75, tz - .95), (tx - .95, 2.75, tz - .95), (tx, 3.65, tz)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)], R0, False)
    for m in (at(tx, 0, tz, '-z'), at(tx, 0, tz, '-x')):
        bx(P, -.6, .6, 1.62, 2.22, .62, .66, Y, b, m=m)
        if L == 0: P.cyl(.16, .16, .05, (0, 1.95, .625), '#3178b0@glass', 18, 'z', m=m)
    for k in range(6 if L < 2 else 2): bar(P, (tx + .75, .25 + k * (.25 if L < 2 else .8), tz - .3), (tx + .75, .25 + k * (.25 if L < 2 else .8), tz + .3), .022, Y, n)
    for z in (-.3, .3): bar(P, (tx + .75, 0, tz + z), (tx + .75, 2.3, tz + z), .028, B, n)
    # slide with side walls, down towards +Z
    prof = [(1.55, .68), (1.50, .95), (.45, 2.55), (.27, 2.95), (.25, 3.35)]; prof = prof if L < 2 else [prof[0], prof[2], prof[4]]
    P.grid([[(tx - .34, y + .20, tz + z), (tx - .30, y, tz + z), (tx + .30, y, tz + z), (tx + .34, y + .20, tz + z)] for y, z in prof], Y, True, True)
    P.grid([[(tx - .37, y + .20, tz + z), (tx - .33, y - .04, tz + z), (tx + .33, y - .04, tz + z), (tx + .37, y + .20, tz + z)] for y, z in prof], Y, True)
    for s in (-1, 1): bar(P, (tx + s * .3, 0, tz + 2.4), (tx + s * .3, .55, tz + 2.4), .03, B, n)
    # climbing frame: cube of bars
    cz = 2.45
    for x in (-.8, 0, .8):
        for z in (-.8, 0, .8): bar(P, (x, 0, cz + z * .95), (x, 1.85, cz + z * .95), .026, R0, n)
    for y in (.62, 1.24, 1.85):
        for k in (-.8, 0, .8):
            bar(P, (-.8, y, cz + k * .95), (.8, y, cz + k * .95), .024, B, n); bar(P, (k, y, cz - .76), (k, y, cz + .76), .024, B, n)
    return P


def planter(L):
    P = Part(); b = BV(L, .03); c = '#a9a295@concrete'
    for f in FACE: bx(P, -1.6, 1.6, 0, .60, 1.38, 1.6, c, b, m=at(0, 0, 0, f)); bx(P, -1.68, 1.68, .60, .70, 1.30, 1.68, TIM if f in ('z', '-z') else TIM, BV(L, .015), m=at(0, 0, 0, f))
    bx(P, -1.4, 1.4, .3, .56, -1.4, 1.4, '#5a4636@leaflitter')
    return P


def foodtruck(L):
    """5.6 long along X, hatch on +Z, cab at +X."""
    P = Part(); b = BV(L, .06); c, w = 'body@carpaint', '#ece7da@carpaint'
    bx(P, -2.75, 1.55, .55, 3.0, -1.12, 1.12, c, b); bx(P, -2.76, 1.56, .55, .95, -1.13, 1.13, '#c8322a@carpaint', b)
    P.prism([(1.55, .55), (2.82, .55), (2.86, 1.35), (2.62, 1.50), (2.15, 2.35), (1.55, 2.42)], -1.05, 1.05, w, 'z', BV(L, .05))
    P.prism([(2.66, 1.52), (2.21, 2.30), (2.24, 2.32), (2.69, 1.54)], -.92, .92, '#26323a@glass', 'z')
    for s in (-1, 1): P.prism([(1.72, 1.45), (2.45, 1.45), (2.10, 2.18), (1.72, 2.22)], s * 1.055 - .006, s * 1.055 + .006, '#26323a@glass', 'z')
    bx(P, -1.7, .5, 1.45, 2.5, 1.10, 1.125, '#1f1a17@plain'); bx(P, -1.75, .55, 1.38, 1.45, 1.05, 1.42, '#c9ccc8@steel', BV(L, .01))
    if L < 2:
        for x0, x1, y0, y1 in ((-1.76, -1.7, 1.4, 2.56), (.5, .56, 1.4, 2.56), (-1.76, .56, 2.5, 2.56)): bx(P, x0, x1, y0, y1, 1.1, 1.15, '#c9ccc8@steel')
        for k in range(5): x = -1.5 + k * .42; P.cyl(.07, .07, .20, (x, 1.47, 1.0), ('#c8322a', '#e2b33a', '#ece7da', '#4f9a55', '#c8322a')[k] + '@panel', S(L, 10, 6), at=None) if False else P.cyl(.045, .045, .18, (x, 1.45, 1.28), ('#c8322a', '#e2b33a', '#ece7da', '#4f9a55', '#c8322a')[k] + '@panel', S(L, 10, 6))
        bx(P, -1.65, .45, 2.36, 2.46, 1.085, 1.128, '#ffd9a0@plain')
        bar(P, (-1.6, 2.52, 1.12), (-1.6, 2.72, 2.15), .015, GALV, 5); bar(P, (.4, 2.52, 1.12), (.4, 2.72, 2.15), .015, GALV, 5)
        bx(P, -2.2, -1.5, 3.0, 3.25, -.4, .4, '#c9ccc8@steel', BV(L, .03)); P.cyl(.14, .14, .5, (.6, 3.0, -.5), '#8d9190@steel', S(L, 14, 8)); P.cyl(.2, .2, .05, (.6, 3.48, -.5), '#8d9190@steel', S(L, 14, 8))
        for s in (-1, 1): bx(P, 2.83, 2.88, .82, 1.02, s * .82 - .14, s * .82 + .14, '#f2efe6@glass', BV(L, .01)); bx(P, -2.79, -2.74, .7, .9, s * .92 - .08, s * .92 + .08, '#b8281f@glass'); P.box((.12, .24, .05), (2.35, 1.75, s * 1.24), DARK, BV(L, .02))
        bx(P, 2.80, 2.92, .45, .66, -1.0, 1.0, DARK, BV(L, .03)); bx(P, 2.84, 2.88, .78, 1.05, -.6, .6, DARK)
    # awning
    n = 9 if L < 2 else 1
    for k in range(n): x0, x1 = lerp(-1.75, .55, k / n), lerp(-1.75, .55, (k + 1) / n); s = ('#c8322a' if k % 2 == 0 else '#f2efe6') + '@fabric'; P.prism([(1.12, 2.62), (2.25, 2.70), (2.25, 2.73), (1.12, 2.90)], x0, x1, s, 'x'); bx(P, x0, x1, 2.53, 2.71, 2.235, 2.25, s)
    for x in (-1.8, 2.0):
        for s in (-1, 1):
            P.cyl(.36, .36, .24, (x, .36, s * .98 - .12), '#222325@rubber', S(L, 24, 12, 7), 'z', bevel=BV(L, .04)); P.cyl(.20, .20, .02, (x, .36, s * 1.105 - .01), '#b9bdba@steel', S(L, 16, 8, 5), 'z')
            P.lathe([(.44, 0), (.44, .03), (.40, .035)], (x, .40, s * 1.12 - (.03 if s < 0 else 0)), DARK, S(L, 24, 12), 'z', caps=False) if L < 2 else None
    bx(P, -2.6, 2.7, .32, .58, -.7, .7, '#1b1c1e@paintedmetal')
    return P


def billboard(W, H, y0, posts, L):
    """Board W x H with its bottom at y0; the ad goes on z = +0.02. Lamps on arms below."""
    P = Part(); f = '#3a3f44@paintedmetal'; b = BV(L, .02); a = W / 2
    bx(P, -a, a, y0, y0 + H, -.16, 0, '#2b2e31@paintedmetal')
    for s in (-1, 1): bx(P, s * a, s * (a + .10), y0 - .1, y0 + H + .1, -.18, .06, f, b); bx(P, -a, a, y0 + (H if s > 0 else -.1), y0 + (H + .1 if s > 0 else 0), -.18, .06, f, b)
    for x in posts:
        P.cyl(.16, .14, y0 + H * .8, (x, 0, -.36), f, S(L, 14, 8, 5)); 
        if L < 2: bx(P, x - .3, x + .3, 0, .12, -.66, -.06, '#9d988d@concrete', b); [beam(P, (x, y, -.36), (x, y, -.15), .12, .12, f) for y in (y0 + .3, y0 + H * .72)]
    if L < 2:
        m = max(2, round(W / 3.2))
        bx(P, -a, a, y0 - .42, y0 - .36, .35, .95, '#8d9190@steel'); [bar(P, (x, y0 - .38, .9), (x, y0 - .38, -.2), .025, f, 5) for x in (-a + .3, a - .3)]
        for y in (H * .33, H * .66): bx(P, -a, a, y0 + y - .04, y0 + y + .04, -.24, -.16, f)
        for k in range(m):
            x = lerp(-a, a, (k + .5) / m); P.tube([(x, y0 - .1, 0), (x, y0 - .3, .5), (x, y0 - .28, .95)], .02, f, 5); P.box((.36, .09, .18), (x, y0 - .22, 1.0), DARK, BV(L, .02), rot=Matrix.Rotation(.6, 3, 'X')); P.box((.30, .01, .13), (x, y0 - .178, .975), '#ffe9c4@plain', rot=Matrix.Rotation(.6, 3, 'X'))
    return P


# ---- beach ------------------------------------------------------------------------------------------
def umbrella(L):
    P = Part(); n = 8; w = '#ece6d8@paintedmetal'
    P.cyl(.022, .022, 2.42, slot=w, seg=S(L, 8, 5, 4)); q = 3 if L == 0 else 1
    for i in range(n):
        s = 'paint@fabric' if i % 2 == 0 else '#f2ece0@fabric'; a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; rows = []
        for j in range(q * 2 + 1):
            t = j / (q * 2); r = 1.42 * math.sin(t * 1.18) / math.sin(1.18); y = 2.42 - .55 * t ** 1.7; rows.append([(r * lerp(math.sin(a0), math.sin(a1), u), y - .05 * t * math.sin(u * math.pi), r * lerp(math.cos(a0), math.cos(a1), u)) for u in ([0, .5, 1] if L < 2 else [0, 1])])
        P.grid(rows, s, True, False); P.grid([[(x, y - .012, z) for x, y, z in r] for r in rows], s, True, True)
        if L < 2:
            e = rows[-1]; P.grid([e, [(x, y - .11, z) for x, y, z in e]], s, True); P.grid([e, [(x, y - .11, z) for x, y, z in e]], s, True, True)
            bar(P, (0, 2.0, 0), (rows[q][0][0], rows[q][0][1] - .02, rows[q][0][2]), .006, GALV, 4)
    P.sphere(.035, (0, 2.44, 0), w, S(L, 8, 5), 4) if L < 2 else None
    return P


def guardtower(L):
    P = Part(); t, r = '#d9cfb8@timber', '#c8352b@weatherboard'; b = BV(L, .012)
    for x in (-1.15, 1.15):
        for z in (-1.15, 1.15): beam(P, (x * 1.22, -.4, z * 1.22), (x, 2.62, z), .17, .17, t, b)
    if L < 2:
        for f in FACE: beam(P, (-1.36, .5, 1.36), (1.18, 2.4, 1.18), .05, .12, t, m=at(0, 0, 0, f)); beam(P, (1.36, .5, 1.34), (-1.18, 2.4, 1.16), .05, .12, t, m=at(0, 0, 0, f))
    bx(P, -1.75, 1.75, 2.62, 2.78, -1.6, 2.1, '#a5845f@timber', b)
    bx(P, -1.2, 1.2, 2.78, 3.62, -1.3, 1.05, r); 
    for x in (-1.15, 1.15):
        for z in (-1.25, 1.0): bx(P, x - .06, x + .06, 2.78, 4.55, z - .06, z + .06, '#f2ece0@timber', b)
    bx(P, -1.22, 1.22, 3.60, 3.68, -1.32, 1.07, '#f2ece0@timber', b)
    for z in (-1.27, 1.03): bx(P, -1.1, 1.1, 3.68, 4.45, z - .012, z + .012, '#7fa3b0@glass')
    for x in (-1.17, 1.17): bx(P, x - .012, x + .012, 3.68, 4.45, -1.2, .95, '#7fa3b0@glass')
    P.add([(-1.75, 4.5, 1.7), (1.75, 4.5, 1.7), (1.75, 4.5, -1.75), (-1.75, 4.5, -1.75), (-.4, 5.25, 0), (.4, 5.25, 0)], [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)], '#e8b83a@corrugated', False); P.add([(-1.75, 4.48, 1.7), (1.75, 4.48, 1.7), (1.75, 4.48, -1.75), (-1.75, 4.48, -1.75)], [(3, 2, 1, 0)], '#f2ece0@timber', False)
    if L < 2:
        for f, w in (('x', 1.85), ('-x', 1.85)):
            for y in (3.2, 3.62): beam(P, (-1.95 if f == 'x' else -1.45, y, 1.68), (1.45 if f == 'x' else 1.95, y, 1.68), .05, .07, '#f2ece0@timber', m=at(0, 0, .15 if f == 'x' else .15, f))
        for x in (-1.7, -.62, .62, 1.7): bx(P, x - .04, x + .04, 2.78, 3.65, 1.98, 2.06, '#f2ece0@timber')
        for y in (3.2, 3.62): bx(P, -1.7, -.6, y - .03, y + .03, 2.0, 2.05, '#f2ece0@timber'); bx(P, .6, 1.7, y - .03, y + .03, 2.0, 2.05, '#f2ece0@timber')
        for k in range(9): y = .1 + k * .30; bx(P, -.46, .46, y, y + .04, 3.62 - k * .168 - .09, 3.62 - k * .168 + .12, '#a5845f@timber', BV(L, .006))
        P.lathe([(.23, -.035), (.27, 0), (.23, .035), (.19, 0), (.23, -.035)], (.7, 3.2, 1.10), '#e8641c@panel', S(L, 18, 10), 'z', caps=False)
        P.tube([(-1.45, 2.8, 1.15), (-1.45, 3.3, 1.12), (-1.42, 4.3, 1.1)], [(.16, .03), (.2, .035), (.08, .02)], '#e8b83a@panel', 8)
    for s in (-1, 1): beam(P, (s * .48, -.2, 3.75), (s * .48, 2.75, 2.1), .06, .16, t)
    bar(P, (1.4, 2.7, 1.9), (1.4, 7.6, 1.9), .03, '#ece6d8@paintedmetal', S(L, 8, 5, 4))
    rows = [[(1.42 + u * .95, y + .04 * math.sin(u * 5), 1.9 + .07 * math.sin(u * 6)) for u in [k / 6 for k in range(7)]] for y in (6.95, 7.23, 7.5)]
    for fl in (False, True): P.grid(rows, lambda j, i: '#c8352b@fabric' if j else '#e8b83a@fabric', True, fl)
    return P


def net(L):
    P = Part()
    for s in (-1, 1): P.cyl(.05, .045, 2.55, (s * 4.6, 0, 0), '#ece6d8@paintedmetal', S(L, 10, 6, 4)); P.cyl(.09, .09, 1.4, (s * 4.6, .1, 0), '#3178b0@fabric', S(L, 12, 6, 4)) if L < 2 else None
    for y in (1.52, 2.42): bx(P, -4.6, 4.6, y, y + .07, -.012, .012, '#f2efe6@fabric')
    m, k = S(L, 46, 23, 2), S(L, 8, 4, 1)
    for i in range(m + 1): x = lerp(-4.5, 4.5, i / m); bx(P, x - .006, x + .006, 1.58, 2.43, -.004, .004, '#3a3a3c@fabric')
    for j in range(1, k): y = lerp(1.58, 2.43, j / k); bx(P, -4.5, 4.5, y - .006, y + .006, -.004, .004, '#3a3a3c@fabric')
    for s in (-1, 1): bar(P, (s * 4.6, 2.45, 0), (s * 5.9, 0, 0), .006, '#ece6d8@fabric', 4) if L < 2 else None
    return P


def railing(L, W=4.0):
    """One 4 m promenade bay starting at x = 0."""
    P = Part(); c = '#e4ded0@paintedmetal'; n = S(L, 10, 6, 4)
    P.lathe([(.06, 0), (.06, .04), (.034, .06), (.034, .98), (.05, 1.0), (.052, 1.04), (0, 1.09)], slot=c, seg=n)
    bar(P, (0, .97, 0), (W, .97, 0), .03, '#a5845f@timber', n)
    for y in ((.25, .49, .73) if L < 2 else (.5,)): bar(P, (0, y, 0), (W, y, 0), .008, GALV, 4 if L else 5)
    if L < 2: bar(P, (W / 2, 0, 0), (W / 2, .95, 0), .02, c, n)
    return P


def pierbay(L, W=5.2, D=8.0):
    """8 m of pier centred on the origin, deck top at y 0: planks, bearers, rails both sides."""
    P = Part(); w = '#94795a@timber'; n = 1 if L == 2 else 26 if L == 1 else 40
    for k in range(n): z0, z1 = lerp(-D / 2, D / 2, k / n), lerp(-D / 2, D / 2, (k + 1) / n); bx(P, -W / 2, W / 2, -.07, 0, z0 + (.008 if L < 2 else 0), z1 - (.008 if L < 2 else 0), ('#94795a', '#8a7053', '#9d8262')[k * 7 % 3] + '@timber', BV(L, .006))
    for x in (-2.1, -.7, .7, 2.1): bx(P, x - .08, x + .08, -.33, -.07, -D / 2, D / 2, '#6b5642@timber')
    for z in (-4 + .15, 0): bx(P, -W / 2 - .15, W / 2 + .15, -.60, -.33, z - .14, z + .14, '#6b5642@timber', BV(L, .015))
    for s in (-1, 1):
        x = s * (W / 2 - .06)
        for k in range(4): z = -D / 2 + k * 2 + .15; bx(P, x - .055, x + .055, -.3, 1.08, z - .055, z + .055, '#7d6448@timber', BV(L, .012))
        bx(P, x - .08, x + .08, 1.06, 1.12, -D / 2, D / 2, '#94795a@timber', BV(L, .01))
        for y in (.35, .70): bx(P, x - .02, x + .02, y - .05, y + .05, -D / 2, D / 2, '#94795a@timber')
    return P
def pile(L):
    """1 m of pier pile below the origin (scaled in y)."""
    P = Part(); return P.lathe([(.19, -1), (.18, 0)], slot='#5d4c3b@bark', seg=S(L, 12, 8, 5))


def kiosk(L):
    """Surf shack: 6 x 4 behind z = 0, counter window to +Z."""
    P = Part(); b = BV(L, .012); w = '#e4ddcc@weatherboard'; f = '#f2ece0@timber'
    bx(P, -3, 3, 0, .25, -4, 0, '#9d988d@concrete'); bx(P, -3, -2, .25, 2.8, -4, 0, w); bx(P, 2, 3, .25, 2.8, -4, 0, w); bx(P, -2, 2, .25, 1.0, -.2, 0, w); bx(P, -2, 2, 2.3, 2.8, -.2, 0, w); bx(P, -3, 3, .25, 2.8, -4, -3.8, w)
    bx(P, -2, 2, .25, .3, -3.8, -.2, '#8a7053@timber'); bx(P, -2, 2, 2.7, 2.78, -3.8, -.2, f)
    bx(P, -2.15, 2.15, 1.0, 1.06, -.35, .42, '#a5845f@timber', b)
    for x in (-3, 3):
        for z in (-4, 0): bx(P, x - .07, x + .07, .2, 2.85, z - .07, z + .07, f, b)
    for x in (-2, 2): bx(P, x - .05, x + .05, 1.0, 2.35, -.05, .05, f, b)
    P.prism([(-4.5, 2.72), (1.7, 3.15), (1.7, 3.21), (-4.5, 2.78)], -3.4, 3.4, '#3fa3b0@corrugated', 'x'); bx(P, -3.42, 3.42, 3.02, 3.24, 1.66, 1.74, f, b)
    if L < 2:
        for k in range(3): bx(P, -1.9, 1.9, 1.35 + k * .4, 1.38 + k * .4, -3.8, -3.5, '#a5845f@timber')
        cols = ('#c8352b', '#e8b83a', '#3fa3b0', '#4f9a55', '#e4ddcc')
        for k in range(26): x = -1.75 + (k % 9) * .43; P.cyl(.06, .06, .2, (x, 1.38 + k // 9 * .4, -3.62), cols[(k * 3) % 5] + '@panel', S(L, 8, 5))
        for s in (-1, 1): beam(P, (s * 3.05, 2.35, .02), (s * 3.05, 3.05, 1.5), .06, .08, f)
        for i, (x, c) in enumerate(((-2.75, '#e8641c'), (2.45, '#3178b0'), (2.8, '#e8b83a'))):  # boards against the wall
            P.tube([(x, .02, .52), (x, .5, .42), (x, 1.2, .28), (x, 1.9, .15), (x, 2.25, .09)], [(.05, .02), (.2, .035), (.25, .04), (.2, .03), (.03, .012)], c + '@panel', S(L, 12, 8), up=(0, 0, 1))
        bx(P, -.9, .9, 1.06, 1.22, -.25, .0, '#c9ccc8@steel', b); bx(P, -1.7, -1.2, 1.06, 1.5, -.3, .05, '#c8352b@paintedmetal', b)
    return P


# ---- doors ------------------------------------------------------------------------------------------
def shopdoor(L):
    """Glazed swing leaf 1 x 1 m (scaled), hinge at x = 0, +Z outside."""
    P = Part(); f = 'paint@paintedmetal'
    bx(P, .085, .915, .09, .955, -.012, .012, 'pane@glass')
    for x0, x1 in ((0, .09), (.91, 1)): bx(P, x0, x1, 0, 1, -.028, .028, f, BV(L, .006))
    for y0, y1 in ((0, .10), (.95, 1), (.40, .425)): bx(P, .08, .92, y0, y1, -.026, .026, f, BV(L, .005))
    if L < 2:
        for s in (-1, 1): P.tube([(.875, .36, s * .03), (.875, .36, s * .075), (.875, .56, s * .075), (.875, .56, s * .03)], .011, '#c9ccc8@steel', S(L, 8, 5))
        bx(P, .09, .91, .012, .088, -.03, .03, '#b9bdba@steel')
    return P


def paling(L):
    """2.4 m of timber paling fence, 1.75 m high, posts and rails behind (-z)."""
    P = Part(); t = 'fence@timber'; n = 20 if L == 0 else 8 if L == 1 else 1; w = 2.4 / n; rng = random.Random(5)
    for k in range(n): x = -1.2 + (k + .5) * w; h = 1.72 + (rng.uniform(-.025, .025) if L == 0 else 0); P.box((w - (.006 if L < 2 else 0), h, .022), (x, h / 2 + .03, 0), t, BV(L, .003))
    for y in (.35, 1.35): bx(P, -1.2, 1.2, y - .035, y + .035, -.07, -.012, t)
    bx(P, -1.25, -1.15, -.3, 1.70, -.12, -.03, t); bx(P, -1.2, 1.2, 1.74, 1.79, -.05, .04, t) if L < 2 else None
    return P
def picket(L):
    """2.4 m of low picket fence, .95 m high."""
    P = Part(); c = 'fence@paintedmetal'; n = 16 if L == 0 else 10 if L == 1 else 0; 
    for y in (.28, .72): bx(P, -1.2, 1.2, y - .03, y + .03, -.05, -.015, c)
    for k in range(n): x = -1.2 + (k + .5) * 2.4 / n; P.prism([(x - .038, .05), (x + .038, .05), (x + .038, .86), (x, .94), (x - .038, .86)], -.012, .012, c, 'z')
    if L == 2: bx(P, -1.2, 1.2, .1, .86, -.01, .01, c)
    bx(P, -1.24, -1.16, -.2, .98, -.08, 0, c); return P
def aircon(L):
    """Outdoor unit on a slab."""
    P = Part(); b = BV(L, .015); bx(P, -.62, .62, 0, .08, -.34, .34, '#a8a49a@concrete'); bx(P, -.5, .5, .10, .86, -.2, .2, '#dcdcd4@paintedmetal', b); P.lathe([(0, .0), (.27, .001)], (-.12, .48, .202), '#2b2d30@paintedmetal', S(L, 22, 12, 8), 'z', caps=False)
    if L < 2: [P.lathe([(r - .006, .012), (r + .006, .012)], (-.12, .48, .20), '#c9cbc6@paintedmetal', S(L, 22, 12), 'z', caps=False) for r in (.08, .15, .22, .28)]; [bar(P, (-.12 - .28 * math.cos(a), .48 - .28 * math.sin(a), .215), (-.12 + .28 * math.cos(a), .48 + .28 * math.sin(a), .215), .005, '#c9cbc6@paintedmetal', 4) for a in (0, .8, 1.57, 2.35)]; P.tube([(.45, .3, -.2), (.55, .3, -.3), (.55, 1.6, -.33)], .025, '#e4e2da@plain', 6)
    return P
put('fence.paling', paling, dict(ao=.7, ao_dist=.3, rays=18, ground=0)); put('fence.picket', picket, dict(ao=.6, ao_dist=.2, rays=16, ground=0)); put('yard.aircon', aircon, dict(ao=.7, ao_dist=.3, rays=16, ground=0))
FA = dict(ao=.7, ao_dist=.3, rays=18, ground=0); NG = dict(ao=.7, ao_dist=.3, rays=18); BIG = dict(ao=.75, ao_dist=.9, rays=20, ground=0)
put('pole.power', powerpole, FA); put('pole.transformer', lambda L: powerpole(L, True), FA)
put('light.street', lambda L: streetlight(6.2, 1.5, L), FA); put('light.town', lambda L: streetlight(7.0, 1.85, L, .10), FA)
put('lens.street', lambda L: lens(6.2, 1.5, L), {}); put('lens.town', lambda L: lens(7.0, 1.85, L), {})
for k in ('give', 'round', 'rect'): put('sign.' + k, lambda L, k=k: signpost(k, L), FA)
put('sign.post', lambda L: signpost('', L, 3.12), FA)
for f in (bollard, letterbox, wheelie, townbin, signal, cone, barrier, aframe): put('street.' + f.__name__, f, FA)
put('bench.park', bench, FA); put('bench.plaza', lambda L: bench(L, 2.4), FA); put('shelter.bus', shelter, BIG); put('shelter.slim', lambda L: shelter(L, 3.6), BIG)
put('park.fountain', lambda L: fountain(L, 7.2), BIG); put('park.fountain.small', lambda L: fountain(L, 4.3), BIG); put('park.bandstand', bandstand, BIG); put('park.picnic', picnic, BIG); put('park.playground', playground, BIG); put('park.planter', planter, FA)
put('plaza.foodtruck', foodtruck, BIG); put('billboard.plaza', lambda L: billboard(9, 3.4, 5, (0,), L), NG); put('billboard.road', lambda L: billboard(15, 4.6, 6, (-5, 5), L), NG)
put('beach.umbrella', umbrella, NG); put('beach.tower', guardtower, BIG); put('beach.net', net, {}); put('beach.railing', railing, FA); put('beach.pierbay', pierbay, NG); put('beach.pile', pile, {}); put('beach.kiosk', kiosk, BIG)
put('door.shop', shopdoor, {})
pk.save()
