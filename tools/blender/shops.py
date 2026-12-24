"""Shop interiors: the whole of Barrel & Bolt, and the pieces every other shop is furnished with.   bash tools/blender/pack.sh shops
shop.guns is in the room's own space: x across, z 0 at the shop front going to -14 at the back, y 0 = floor. Pieces: front = +z, y 0 = floor."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

ONLY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
pk = Pack('_test' if ONLY else 'shops')
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
def put(mid, fn, ao=None, **k):
    if ONLY and not any(mid == o or mid.startswith(o + '.') for o in ONLY): return
    add_model(pk, mid, fn, dict(ao=.8, ao_dist=.5, rays=20, ground=0) if ao is None else ao, **k)
OAK, WAL, SLAT, SLATD, BRASS, INK, FELT, STEEL, GLASS, CONC = '#9a6b3f@timber', '#5a3a24@timber', '#38423a@paintedmetal', '#232a25@plain', '#c79a4a@steel', '#17191b@paintedmetal', '#6d1f22@fabric', '#aeb3b4@steel', '#b9d3d4@glass', '#77766f@concrete'
W, D, H, B = 7.98, 13.66, 3.8, 8.6   # half width, depth, height, line of the armoury wall
AMMO = [('#b5402c', '#f3ecdc'), ('#2f5d8a', '#f3ecdc'), ('#c79a2f', '#17191b'), ('#4d6b3a', '#f3ecdc'), ('#e8e2d2', '#b5402c')]
def ammo_box(P, L, x, y, z, k, w=.16, h=.09, d=.11):
    a, b = AMMO[k % 5]; P.box((w, h, d), (x, y + h / 2, z), a + '@plain', BV(L, .003))
    if L < 2: P.box((w * .8, h * .34, .002), (x, y + h * .56, z + d / 2 + .001), b + '@plain')
def rug(P, L, x0, x1, z0, z1):
    bx(P, x0, x1, .045, .058, z0, z1, '#571a1c@fabric')
    for a, b, c, d in ((x0 + .08, x1 - .08, z0 + .08, z0 + .13), (x0 + .08, x1 - .08, z1 - .13, z1 - .08), (x0 + .08, x0 + .13, z0 + .08, z1 - .08), (x1 - .13, x1 - .08, z0 + .08, z1 - .08)): bx(P, a, b, .058, .061, c, d, '#c79a4a@fabric')
def slats(P, L, x0, x1, y0, y1, z, m=None, face=1):
    """Slat wall: a dark board with battens that take hooks."""
    bx(P, x0, x1, y0, y1, z - .02, z, SLATD, m=m); n = max(1, int((y1 - y0) / .15))
    for k in range(n): y = y0 + (k + .5) * (y1 - y0) / n; bx(P, x0, x1, y - .052, y + .052, z, z + .022, SLAT, BV(L, .006) if False else 0, m=m)
def wainscot(P, L, x0, x1, z, m=None):
    bx(P, x0, x1, .04, .92, z, z + .03, WAL, m=m); bx(P, x0, x1, .92, .97, z, z + .06, OAK, BV(L, .012), m=m); bx(P, x0, x1, .04, .17, z, z + .045, WAL, BV(L, .008), m=m); n = max(1, round((x1 - x0) / .9))
    for k in range(n if L < 2 else 0): a = x0 + (x1 - x0) * k / n; b = x0 + (x1 - x0) * (k + 1) / n; [bx(P, p, q, r, s, z + .03, z + .042, OAK, m=m) for p, q, r, s in ((a + .08, b - .08, .82, .85), (a + .08, b - .08, .24, .27), (a + .08, a + .11, .27, .82), (b - .11, b - .08, .27, .82))]
def hook(P, L, x, y, z): bar(P, (x, y, z), (x, y, z + .11), .008, BRASS, S(L, 6, 5, 4)); bar(P, (x, y, z + .105), (x, y + .03, z + .115), .008, BRASS, S(L, 6, 5, 4))
def tag(P, L, x, y, z): P.box((.075, .045, .002), (x, y, z), '#f3ecdc@plain'); P.box((.05, .008, .003), (x, y - .006, z), '#b5402c@plain')
def case(P, L, x, y, z, w, h, d, c, m=None):
    M = (m or Matrix.Identity(4)) @ move(x, y, z); P.box((w, h, d), (0, h / 2, 0), c, BV(L, .025), 2 if L == 0 else 1, m=M); P.box((w * 1.004, .012, d * 1.004), (0, h * .55, 0), INK, m=M)
    if L < 2: [P.box((.06, .07, .02), (s * w * .3, h * .55, d / 2 + .006), STEEL, BV(L, .004), m=M) for s in (-1, 1)]; P.tube([(-.08, h * .4, d / 2), (-.08, h * .4, d / 2 + .05), (.08, h * .4, d / 2 + .05), (.08, h * .4, d / 2)], .010, INK, S(L, 7, 5, 4), m=M)
def glass_case(P, L, x0, x1, z0, z1, front=1):
    """Shop counter with a lit glass top half."""
    bx(P, x0, x1, .05, .62, z0, z1, WAL); bx(P, x0 - .02, x1 + .02, .05, .16, z0 - .02, z1 + .02, INK); n = max(1, round((x1 - x0) / 1.25))
    for k in range(n): a = x0 + (x1 - x0) * k / n + .07; b = x0 + (x1 - x0) * (k + 1) / n - .07; bx(P, a, b, .24, .54, z1, z1 + .018, OAK, BV(L, .010)); bx(P, a + .06, b - .06, .29, .49, z1 + .018, z1 + .030, WAL, BV(L, .006))
    bx(P, x0, x1, .62, .66, z0, z1, FELT); bx(P, x0, x1, .66, 1.06, z1 - .012, z1, GLASS); [bx(P, x, x + .012, .66, 1.06, z0 + .02, z1 - .012, GLASS) for x in (x0, x1 - .012)]; bx(P, x0, x1, 1.06, 1.095, z0, z1, '#8fa9a9@glass')
    for x in (x0, x1): [bx(P, x - .018, x + .018, .62, 1.10, z - .018, z + .018, BRASS, BV(L, .004)) for z in (z0 + .018, z1 - .018)]
    for z in (z0 + .018, z1 - .018): bx(P, x0, x1, 1.088, 1.108, z - .02, z + .02, BRASS)
    bar(P, (x0 + .1, .22, z1 + .12), (x1 - .1, .22, z1 + .12), .022, BRASS, S(L, 10, 6, 4)); [bar(P, (x, .22, z1), (x, .22, z1 + .12), .014, BRASS, S(L, 7, 5, 4)) for x in [x0 + .3 + k * (x1 - x0 - .6) / max(1, n) for k in range(n + 1)]] if L < 2 else None

def guns_room(L):
    P = Part(); sd = {-1: Matrix.Translation((-W, 0, 0)) @ turn(math.pi / 2), 1: Matrix.Translation((W, 0, 0)) @ turn(-math.pi / 2)}  # local z = into the room; local x: -1 side -> -z, +1 side -> +z
    # floor boards
    n = S(L, 27, 14, 1)
    for k in range(n): a = -W + 2 * W * k / n; bx(P, a + .004, a + 2 * W / n - .004, .02, .045, -D, -.3, ('#5b4636@timber', '#665040@timber', '#524032@timber')[k * 7 % 3])
    rug(P, L, -1.35, 1.35, -4.3, -.9)
    # side walls, wall beside the door, ceiling with beams and tracks
    for s, M in sd.items(): r = (.32, D - .02) if s < 0 else (-D + .02, -.32); wainscot(P, L, r[0], r[1], 0, M); slats(P, L, r[0], r[1], .99, 3.3, .02, M); bx(P, r[0], r[1], 3.3, H - .1, 0, .03, '#2a302b@render', m=M)
    F = Matrix.Translation((0, 0, -.31)) @ turn(math.pi)
    for a, b in ((1.05, 1.45), (-1.45, -1.05)): bx(P, a, b, .04, 3.6, 0, .03, WAL, m=F)
    bx(P, -W, W, H - .10, H - .06, -D, -.3, '#1c1f1e@render')
    for z in (-1.9, -4.4, -6.9): bx(P, -W, W, H - .34, H - .10, z - .09, z + .09, WAL, BV(L, .012))
    for z in (-3.1, -7.4):
        bx(P, -6.6, 6.6, H - .22, H - .18, z - .02, z + .02, INK)
        for k in range(7): x = -6 + k * 2; bar(P, (x, H - .18, z), (x, H - .30, z), .012, INK, S(L, 6, 5, 4)); M = move(x, H - .34, z) @ turn(-.75, 'X'); P.cyl(.055, .065, .17, (0, -.10, 0), INK, S(L, 14, 8, 5), m=M)
    for x in (-2.7, 0, 2.7):  # brass pendants over the counter
        bar(P, (x, H - .1, -5.2), (x, 2.62, -5.2), .008, INK, 5); P.lathe([(.20, 0), (.205, .01), (.17, .07), (.08, .13), (.035, .19), (0, .20)], (x, 2.44, -5.2), BRASS, S(L, 28, 14, 7)); P.lathe([(.196, .004), (.16, .066), (.07, .12), (0, .13)], (x, 2.44, -5.2), '#fff0cf@plain', S(L, 28, 14, 7))
    # the counter, with the mat the guns are shown on, till, bell, card reader, a jar of ear plugs
    glass_case(P, L, -3.75, 3.75, -5.65, -4.75); P.box((.98, .012, .46), (-1.15, 1.114, -5.18), '#22352c@rubber', BV(L, .004)); P.box((.90, .002, .38), (-1.15, 1.121, -5.18), '#2b4337@rubber')
    M = move(2.6, 1.108, -5.25); P.box((.42, .10, .40), (0, .05, 0), INK, BV(L, .012), m=M); P.box((.38, .20, .03), (0, .24, -.06), INK, BV(L, .008), m=M @ turn(-.25, 'X')); P.box((.33, .15, .004), (0, .245, -.043), '#284b5a@plain', m=M @ turn(-.25, 'X'))
    if L < 2: [P.box((.030, .014, .026), (-.14 + a * .045, .107, .05 + b * .036), '#d8d2c2@plain', BV(L, .003), m=M) for a in range(5) for b in range(3)]
    P.lathe([(.055, 0), (.058, .012), (.045, .04), (.012, .058), (.012, .070), (0, .072)], (3.35, 1.108, -5.0), BRASS, S(L, 22, 12, 7)); P.lathe([(.05, 0), (.055, .01), (.055, .13), (.047, .14)], (.55, 1.108, -5.38), GLASS, S(L, 20, 10, 6)); P.lathe([(.048, .01), (.048, .10), (0, .115)], (.55, 1.108, -5.38), '#e8762a@plain', S(L, 14, 8, 6))
    for k in range(5): ammo_box(P, L, .85 + (k % 3) * .17, 1.108 + (k // 3) * .09, -5.38, 2 if k < 3 else 0)
    # the armoury wall: lit bay in the middle, cartridge shelves both sides, a window on the range at the right
    wainscot(P, L, -W, W, -B); slats(P, L, -3.4, 3.4, .99, 3.02, -B + .02); bx(P, -W, W, 3.3, H - .1, -B, -B + .04, '#2a302b@render')
    for x in (-3.5, 3.5): bx(P, x - .10, x + .10, .04, 3.3, -B, -B + .16, WAL, BV(L, .012)); bx(P, x - .04, x + .04, .3, 3.0, -B + .16, -B + .17, BRASS)
    bx(P, -3.6, 3.6, 3.06, 3.32, -B, -B + .20, WAL, BV(L, .012)); bx(P, -3.6, 3.6, 3.04, 3.07, -B + .02, -B + .22, BRASS)
    for r, y in enumerate((1.36, 1.86, 2.36)):
        for c in range(3): x = -2.25 + c * 2.25; hook(P, L, x - .16, y - .05, -B + .04); hook(P, L, x + .24, y - .05, -B + .04); tag(P, L, x + .02, y - .17, -B + .05) if L < 2 else None
    # shelves of cartridges (left bay)
    bx(P, -W, -3.6, .97, 3.3, -B, -B + .02, SLATD)
    for y in (1.05, 1.45, 1.85, 2.25, 2.65): bx(P, -W + .06, -3.66, y - .03, y, -B + .02, -B + .30, OAK, BV(L, .005)); bx(P, -W + .06, -3.66, y - .034, y + .004, -B + .30, -B + .306, BRASS)
    q = random.Random(7)
    if L < 2:
        for i, y in enumerate((1.05, 1.45, 1.85, 2.25, 2.65)):
            x = -W + .2; k = q.randrange(5)
            while x < -3.85:
                m = q.randint(2, 5); k = (k + 1) % 5
                for c in range(m):
                    if x > -3.85: break
                    for h in range(q.randint(1, 3)): ammo_box(P, L, x, y + h * .091, -B + .19, k)
                    x += .168
                x += .07
    else: [bx(P, -W + .1, -3.8, y, y + .2, -B + .1, -B + .25, AMMO[i][0] + '@plain') for i, y in enumerate((1.05, 1.45, 1.85, 2.25, 2.65))]
    # the range behind glass (right bay): lanes, targets, lamps
    bx(P, 3.6, W, .97, 1.12, -B, -B + .06, WAL, BV(L, .01)); bx(P, 3.6, W, 2.9, 3.3, -B, -B + .06, WAL, BV(L, .01)); [bx(P, x - .05, x + .05, 1.12, 2.9, -B, -B + .08, INK) for x in (3.66, 5.78, W - .06)]; bx(P, 3.7, W - .1, 1.12, 2.9, -B + .035, -B + .045, '#d3e2e0@glass')
    bx(P, 3.0, W, .045, .06, -D + .02, -B, CONC); bx(P, 3.0, W, .05, H - .1, -D + .02, -D + .06, '#4c4a45@corrugated'); bx(P, 3.0, 3.06, .05, H - .1, -D, -B, '#5b5953@concrete')
    for x in (4.6, 6.1): bx(P, x - .03, x + .03, .9, 2.2, -B - 1.1, -B - .3, '#3a3f3b@paintedmetal', BV(L, .01))
    for x in (3.85, 5.35, 6.95):
        z = -D + .5; bar(P, (x, 3.5, z), (x, 2.25, z), .006, INK, 4); P.box((.50, .78, .008), (x, 1.86, z), '#efe6d0@plain'); T = move(x, 1.86, z + .006)
        P.add([T @ Vector(v) for v in ((-.17, -.34, 0), (.17, -.34, 0), (.19, .02, 0), (.08, .10, 0), (.09, .22, 0), (0, .28, 0), (-.09, .22, 0), (-.08, .10, 0), (-.19, .02, 0))], [tuple(range(9))], '#1f2326@plain', False)
        if L < 2: [P.lathe([(r - .006, 0), (r + .006, 0)], (x, 1.80, z + .009), '#efe6d0@plain', 20, 'z', caps=False) for r in (.05, .10)]; [P.sphere(.010, (x + q.uniform(-.10, .10), 1.80 + q.uniform(-.12, .14), z + .008), '#efe6d0@plain', 7, 4, (1, 1, .2)) for _ in range(6)]
    # left wall: glass cabinets with vests and helmets; right wall: workbench, targets, crates
    for z in (-2.2, -4.9):
        x0 = -W + .04; bx(P, x0, x0 + .55, .05, .5, z - 1.0, z + 1.0, WAL, BV(L, .01)); bx(P, x0, x0 + .55, 2.45, 2.6, z - 1.0, z + 1.0, WAL, BV(L, .01)); [bx(P, x0 + .50, x0 + .55, .5, 2.45, a - .025, a + .025, BRASS) for a in (z - .975, z, z + .975)]; bx(P, x0 + .52, x0 + .53, .5, 2.45, z - .95, z + .95, '#d3e2e0@glass'); bx(P, x0, x0 + .50, 1.44, 1.47, z - .98, z + .98, GLASS)
        for a in (z - .5, z + .5): P.cyl(.10, .12, .03, (x0 + .27, .50, a), INK, S(L, 18, 9, 6)); bar(P, (x0 + .27, .53, a), (x0 + .27, .70, a), .012, STEEL, S(L, 7, 5, 4)); P.lathe([(.125, 0), (.140, .02), (.142, .08), (.118, .15), (.06, .19), (0, .20)], (x0 + .27, 1.52, a), ('#4a5240@plain', '#2a2e30@plain')[a > z], S(L, 24, 12, 7)); P.cyl(.05, .06, .06, (x0 + .27, 1.47, a), INK, S(L, 12, 7, 5))
    z0, z1, x1 = -4.6, -2.2, W - .05; bx(P, x1 - .72, x1, .82, .90, z0, z1, OAK, BV(L, .012)); [bx(P, a, a + .09, .05, .82, b, b + .09, WAL) for a in (x1 - .70, x1 - .12) for b in (z0 + .05, z1 - .14)]; bx(P, x1 - .66, x1 - .05, .28, .32, z0 + .08, z1 - .08, WAL)
    M = move(x1 - .45, .90, z0 + .45); P.box((.16, .05, .22), (0, .025, 0), '#2f5d8a@paintedmetal', BV(L, .008), m=M); [P.box((.14, .11, .05), (0, .10, s * .07), '#2f5d8a@paintedmetal', BV(L, .010), m=M) for s in (-1, 1)]; bar(P, (0, .09, .09), (0, .09, .22), .012, STEEL, 7, m=M); bar(P, (-.09, .09, .20), (.09, .09, .20), .007, STEEL, 6, m=M)
    M = move(x1 - .30, .90, z1 - .5); P.cyl(.03, .03, .36, (-.02, .16, -.18), INK, S(L, 12, 7, 5), axis='z', m=M); P.box((.18, .14, .16), (0, .10, 0), '#4d6b3a@paintedmetal', BV(L, .02), m=M); [P.cyl(.075, .075, .03, (0, .16, s * .16 - .015), '#8a8d8c@concrete', S(L, 20, 10, 6), axis='z', m=M) for s in (-1, 1)]
    bx(P, x1 - .04, x1 - .02, 1.12, 2.2, z0 + .1, z1 - .1, '#8a6a43@timber')
    if L < 2:
        for k in range(9):  # tools on the pegboard
            z = z0 + .3 + k * .22; h = (.28, .20, .34, .24, .30, .18, .26, .22, .30)[k]; bar(P, (x1 - .055, 2.05, z), (x1 - .055, 2.05 - h, z), .010, STEEL, 6); P.box((.03, .10, .035), (x1 - .055, 2.05 - h - .04, z), ('#b5402c@plain', '#17191b@rubber', '#c79a2f@plain')[k % 3], BV(L, .006)); 
            if k % 2: P.box((.03, .035, .10), (x1 - .055, 2.05, z), STEEL, BV(L, .005))
    for z, a in ((-6.1, 0), (-7.0, .1), (-7.9, -.05)):
        for h in range(3 if z > -7.5 else 2): case(P, L, x1 - .36, .05 + h * .27, z, .62, .25, .80, ('#3e4a38@paintedmetal', '#2b2f31@paintedmetal', '#6b5a3a@paintedmetal')[(h + int(-z)) % 3], turn(0))
    for k, z in enumerate((-1.25, -5.6)):  # framed targets
        P.box((.03, 1.0, .72), (W - .06, 2.0, z), INK, BV(L, .008)); P.box((.004, .92, .64), (W - .077, 2.0, z), '#efe6d0@plain')
        for r, c in ((.27, '#17191b@plain'), (.20, '#efe6d0@plain'), (.13, '#b5402c@plain'), (.05, '#efe6d0@plain')): P.cyl(r, r, .002, (W - .081 - (.27 - r) * .012, 2.02, z), c, S(L, 30, 16, 9), axis='x')
    # two island displays either side of the way in
    for x in (-4.6, 4.7):
        bx(P, x - 1.35, x + 1.35, .05, .16, -3.05, -2.15, INK); bx(P, x - 1.4, x + 1.4, .16, .60, -3.1, -2.1, WAL, BV(L, .012)); bx(P, x - 1.45, x + 1.45, .60, .66, -3.15, -2.05, OAK, BV(L, .012)); [bx(P, x + a, x + b, .22, .54, -2.10, -2.085, OAK, BV(L, .008)) for a, b in ((-1.3, -.05), (.05, 1.3))]
        if x < 0: [ammo_box(P, L, x - .95 + (c + r * .5) * .19, .66 + r * .092, -2.6 + q.uniform(-.01, .01), (r + 1) % 5) for r in range(4) for c in range(6 - r)] if L < 2 else bx(P, x - 1, x + .1, .66, .95, -2.7, -2.5, '#b5402c@plain'); case(P, L, x + .85, .66, -2.6, .80, .13, .52, INK, None)
        else: case(P, L, x - .7, .66, -2.6, 1.15, .14, .42, '#3e4a38@paintedmetal'); [P.cyl(.075, .075, .20, (x + .35 + k * .19, .66, -2.62), ('#b5402c@plain', '#e8e2d2@plain', '#2f5d8a@plain', '#c79a2f@plain')[k], S(L, 18, 9, 6)) for k in range(4)]
    P.cyl(.14, .16, .55, (-2.6, .045, -.75), INK, S(L, 20, 10, 6)); [bar(P, (-2.6 + math.cos(a) * .06, .3, -.75 + math.sin(a) * .06), (-2.6 + math.cos(a) * .12, .95, -.75 + math.sin(a) * .12), .014, ('#5a3a24@timber', '#17191b@plain')[k % 2], S(L, 7, 5, 4)) for k, a in enumerate((.3, 2.2, 4.4))]
    return P
def guns_lamps(L):
    """Everything that shines: spot lenses, pendants, the strip over the armoury, the sign."""
    P = Part(); warm = '#ffe3b0'
    for z in (-3.1, -7.4): [P.cyl(.050, .050, .006, (0, -.106, 0), warm, S(L, 14, 8, 5), m=move(-6 + k * 2, H - .34, z) @ turn(-.75, 'X')) for k in range(7)]
    for x in (-2.7, 0, 2.7): P.sphere(.055, (x, 2.50, -5.2), warm, S(L, 14, 8, 5), S(L, 8, 5, 4))
    bx(P, -3.35, 3.35, 3.005, 3.03, -B + .10, -B + .16, warm); bx(P, -3.7, 3.7, 1.040, 1.052, -5.60, -5.575, warm); [bx(P, -W + .1, -W + .13, 2.42, 2.44, z - .9, z + .9, warm) for z in (-2.2, -4.9)]
    V, F = letters('BARREL & BOLT', .46); P.add([(x, y + 3.36, -B + .24) for x, y in V], F, '#ff8a3a', False)
    for s in (-1, 1): bx(P, s * 2.6 - .5, s * 2.6 + .5, 3.44, 3.47, -B + .235, -B + .245, '#ff8a3a') if False else None
    for x in (3.85, 5.35, 6.95): bx(P, x - .3, x + .3, 3.40, 3.43, -D + 1.0, -D + 1.1, '#e8f4ff')
    return P

# ---- pieces for the other shops -------------------------------------------------------------------------------
def panel_front(P, L, x0, x1, y0, y1, z, c, c2, n): [bx(P, x0 + (x1 - x0) * k / n + .05, x0 + (x1 - x0) * (k + 1) / n - .05, y0, y1, z, z + .02, c2 if k % 2 else c, BV(L, .008)) for k in range(n)]
def counter(L, coffee=True):
    """5.4 m service counter: tiled front, stone top, till, coffee machine, pastry case, tip jar."""
    P = Part(); bx(P, -2.7, 2.7, 0, 1.0, -.45, .42, '#2f3a3a@paintedmetal'); bx(P, -2.7, 2.7, 0, .10, -.45, .38, INK); n = S(L, 36, 18, 6)
    for k in range(n): a = -2.7 + 5.4 * k / n; bx(P, a + .006, a + 5.4 / n - .006, .12, .96, .42, .44, OAK if k % 2 else '#8a5e36@timber', BV(L, .006))
    bx(P, -2.76, 2.76, 1.0, 1.05, -.48, .50, '#e9e4d8@concrete', BV(L, .012)); M = move(-1.0, 1.05, -.05); P.box((.36, .09, .36), (0, .045, 0), INK, BV(L, .010), m=M); P.box((.36, .24, .03), (0, .22, -.02), INK, BV(L, .008), m=M @ turn(.30, 'X')); P.box((.31, .19, .003), (0, .22, -.038), '#3f7f8f@plain', m=M @ turn(.30, 'X'))
    if not coffee: return P
    M = move(1.75, 1.05, -.10); P.box((.78, .42, .50), (0, .27, 0), '#c8402c@carpaint', BV(L, .03), 2 if L == 0 else 1, m=M); P.box((.80, .05, .52), (0, .50, 0), STEEL, BV(L, .012), m=M); P.box((.74, .06, .20), (0, .045, .30), STEEL, BV(L, .008), m=M); P.box((.70, .15, .02), (0, .30, .25), STEEL, m=M)
    for s in (-1, 1): P.cyl(.035, .040, .06, (s * .18, .17, .30), INK, S(L, 16, 8, 6), m=M); bar(P, (s * .18, .19, .33), (s * .18, .17, .48), .014, INK, S(L, 8, 6, 4), m=M); bar(P, (s * .36, .33, .27), (s * .36, .08, .34), .008, STEEL, S(L, 7, 5, 4), m=M)
    [P.lathe([(.022, 0), (.036, .05), (.034, .05), (0, .01)], (-.28 + (k % 6) * .10, .522, -.10 + (k // 6) * .10), CER_, S(L, 14, 8, 5), m=M) for k in range(12)] if L < 2 else None
    P.lathe([(.045, 0), (.05, .01), (.05, .12), (.042, .13)], (-.45, 1.05, .25), GLASS, S(L, 18, 9, 6)); P.cyl(.043, .043, .04, (-.45, 1.056, .25), BRASS, S(L, 14, 8, 5)); return P
CER_ = '#f4f1ea@carpaint'
# ---- the bank ---------------------------------------------------------------------------------------
MAR, NAV, BRS, VLT = '#e9e3d6@floortile', '#1f2d44@paintedmetal', '#c79a4a@steel', '#8a9098@steel'
def bank_counter(L):
    """5.4 m teller counter: marble front with brass lines, three glass windows with slots, a screen behind each."""
    P = Part(); b = lambda v: BV(L, v); bx(P, -2.7, 2.7, 0, 1.02, -.42, .40, MAR); bx(P, -2.72, 2.72, 0, .12, -.42, .42, NAV); bx(P, -2.76, 2.76, 1.02, 1.08, -.48, .50, NAV, b(.012)); bx(P, -2.70, 2.70, .90, .93, .40, .412, BRS)
    for k in range(4): x = -2.7 + 1.8 * k; bx(P, x - .05, x + .05, 1.08, 2.25, -.05, .05, BRS, b(.012))
    bx(P, -2.75, 2.75, 2.25, 2.42, -.07, .07, NAV, b(.012))
    for k in range(3):
        x = -1.8 + 1.8 * k; bx(P, x - .84, x + .84, 1.26, 2.24, -.008, .008, '#cfe0e2@glass'); bx(P, x - .84, x + .84, 1.24, 1.27, -.02, .02, BRS); bx(P, x - .22, x + .22, 1.082, 1.09, -.10, .22, STEEL)
        M = move(x + .45, 1.08, -.30); P.box((.42, .27, .03), (0, .24, 0), INK, b(.008), m=M); P.box((.38, .23, .003), (0, .24, -.017), '#3f7f8f@plain', m=M); P.box((.06, .10, .05), (0, .05, 0), INK, m=M); V, F = letters('123'[k], .16); q = Part(); q.add([(a, c, 0) for a, c in V], F, '#f3ecdc@plain!', False); P.merge(q, move(x, 2.275, .073))
    return P
def bank_vault(L):
    """Steel front of the vault, 5 m wide, 3.6 high, with a round opening of 1.9 m; origin on the floor in the middle of the opening."""
    P = Part(); b = lambda v: BV(L, v); R, cy, n = .95, 1.12, S(L, 40, 24, 14); w0, w1, h = -2.5, 2.5, 3.62
    ring = [(R * math.cos(2 * math.pi * k / n), cy + R * math.sin(2 * math.pi * k / n)) for k in range(n)]
    def edge(a):
        c, s = math.cos(a), math.sin(a); t = min((w1 / c if c > 1e-6 else w0 / c if c < -1e-6 else 1e9), ((h - cy) / s if s > 1e-6 else -cy / s if s < -1e-6 else 1e9)); return (c * t, cy + s * t)
    for z, up in ((.06, True), (-.24, False)):
        V, F = [], []
        for k in range(n): a = 2 * math.pi * k / n; V += [(ring[k][0], ring[k][1], z), (*edge(a), z)]
        for k in range(n): i, j = 2 * k, 2 * ((k + 1) % n); f = [(i, i + 1, j + 1), (i, j + 1, j)]; F += f if up else [q[::-1] for q in f]
        P.add(V, F, '#6f767e@panel', False)
    for x in (w0, w1):
        s = 1 if x > 0 else -1; bx(P, min(x, x - s * .62), max(x, x - s * .62), 0, .62, -.23, .058, '#6f767e@panel'); bx(P, min(x, x - s * .95), max(x, x - s * .95), h - .95, h, -.23, .058, '#6f767e@panel') # the corners the rays miss
    P.lathe([(R, -.24), (R, .10), (R + .07, .12), (R + .20, .12), (R + .24, .06)], (0, cy, 0), VLT, n, 'z', False)
    for k in range(S(L, 20, 12, 0)): a = 2 * math.pi * k / S(L, 20, 12, 1); P.cyl(.022, .022, .03, ((R + .135) * math.cos(a), cy + (R + .135) * math.sin(a), .13), BRS, 8, 'z')
    for y in (.4, 3.2): bx(P, w0, w1, y, y + .05, .06, .075, BRS)
    V, F = letters('VAULT', .34); q = Part(); q.add([(a, c, 0) for a, c in V], F, '#d9b45a@plain!', False); P.merge(q, move(0, 2.62, .066)); return P
def bank_door(L):
    """The round door; origin at its hinge (left edge), door to +x, in the vault front's plane."""
    P = Part(); n = S(L, 40, 24, 14); c = (.98, 1.12, 0); P.lathe([(0, .20), (.66, .20), (.70, .16), (.93, .16), (.94, .04), (.94, -.10), (.86, -.16), (0, -.16)], c, VLT, n, 'z', False); P.lathe([(.66, .205), (.74, .19), (.74, .165)], c, BRS, n, 'z', False)
    for k in range(S(L, 12, 8, 6)): a = 2 * math.pi * k / S(L, 12, 8, 6); P.cyl(.035, .035, .10, (c[0] + .90 * math.cos(a), c[1] + .90 * math.sin(a), -.06), BRS, S(L, 12, 8, 5), 'z')
    P.cyl(.07, .07, .12, (c[0], c[1], .25), INK, S(L, 20, 12, 8), 'z')
    P.tube([(c[0] + .30 * math.cos(2 * math.pi * k / n), c[1] + .30 * math.sin(2 * math.pi * k / n), .32) for k in range(n)], .022, STEEL, S(L, 10, 6, 4), closed=True)
    for k in range(5): a = 2 * math.pi * k / 5 + .3; bar(P, (c[0], c[1], .30), (c[0] + .30 * math.cos(a), c[1] + .30 * math.sin(a), .32), .016, STEEL, S(L, 8, 6, 4))
    for y in (.72, 1.52): P.cyl(.07, .07, .26, (0, y, .10), INK, S(L, 14, 8, 6)); bx(P, 0, .30, y - .06, y + .06, .08, .18, INK, BV(L, .01))
    P.box((.20, .28, .04), (c[0] + .52, c[1] + .36, .215), INK, BV(L, .01)); [P.cyl(.018, .018, .012, (c[0] + .46 + (k % 3) * .06, c[1] + .44 - (k // 3) * .07, .24), '#d9d4c8@plain', 8, 'z') for k in range(9)] if L == 0 else None
    return P
def bank_rope(L):
    """Two brass posts and a sagging red rope, 1.7 m."""
    P = Part()
    for x in (-.85, .85): P.lathe([(0, 0), (.15, 0), (.155, .015), (.06, .035), (.022, .06), (.020, .90), (.038, .93), (.040, .98), (0, 1.02)], (x, 0, 0), BRS, S(L, 20, 10, 6), 'y', False)
    P.tube([(-.85 + 1.7 * k / 8, .90 - .16 * math.sin(math.pi * k / 8), 0) for k in range(9)], .018, '#8f1f24@fabric', S(L, 8, 6, 4)); return P
def bank_desk(L):
    """Adviser's desk: timber top, navy front, screen, lamp, papers, his chair and two for customers."""
    P = Part(); b = lambda v: BV(L, v); bx(P, -.95, .95, .72, .77, -.42, .42, WAL, b(.012)); bx(P, -.90, .90, .08, .72, .30, .34, NAV); [bx(P, s * .90 - .02, s * .90 + .02, 0, .72, -.38, .34, WAL) for s in (-1, 1)]
    P.box((.52, .32, .03), (-.35, 1.02, -.10), INK, b(.008), rot=turn(math.pi + .35).to_3x3()); P.box((.10, .14, .06), (-.35, .84, -.10), INK); P.box((.30, .004, .21), (.25, .774, .05), '#f4f1ea@plain', rot=turn(.2).to_3x3()); P.lathe([(.07, .77), (.07, .785), (.012, .79), (.012, 1.02), (.10, 1.02), (.05, 1.14), (0, 1.14)], (.72, 0, -.15), BRS, S(L, 18, 10, 6), 'y', False)
    for x, z, r in ((0, -.95, 0), (-.45, 1.0, math.pi), (.45, 1.0, math.pi)):
        M = Matrix.Translation((x, 0, z)) @ turn(r); P.box((.52, .09, .50), (0, .45, 0), '#8f1f24@fabric' if r else INK, b(.03), m=M); P.box((.50, .52, .07), (0, .78, -.24), '#8f1f24@fabric' if r else INK, b(.03), m=M); [bar(P, tuple(M @ Vector((a, .42, c))), tuple(M @ Vector((a * 1.1, 0, c * 1.1))), .016, INK, S(L, 6, 5, 4)) for a in (-.2, .2) for c in (-.2, .2)]
    return P
def bank_cash(L):
    """Inside the vault: shelves of deposit boxes and a trolley stacked with notes."""
    P = Part(); b = lambda v: BV(L, v); bx(P, -1.5, 1.5, 0, 2.4, -.36, -.06, '#5f666e@paintedmetal'); nx, ny = S(L, 10, 10, 5), S(L, 8, 8, 4)
    for i in range(nx):
        for j in range(ny): x = -1.5 + 3 * (i + .5) / nx; y = 2.4 * (j + .5) / ny; bx(P, x - 1.42 / nx, x + 1.42 / nx, y - 1.12 / ny, y + 1.12 / ny, -.06, -.045, VLT); P.cyl(.014, .014, .02, (x, y, -.04), BRS, 6, 'z') if L == 0 else None
    M = move(0, 0, .72); bx(P, -.62, .62, .38, .43, -.36, .36, STEEL, b(.01), m=M); [P.cyl(.05, .05, .04, (x, .05, z), INK, S(L, 12, 8, 5), 'x', m=M) for x in (-.5, .5) for z in (-.28, .28)]; [bx(P, x - .015, x + .015, .05, .95, z - .015, z + .015, STEEL, m=M) for x in (-.58, .58) for z in (-.32, .32)]
    for i in range(6):
        for j in range(3):
            for k in range(3 if (i + j) % 3 else 2): x, z, y = -.47 + i * .19, -.22 + j * .22, .43 + k * .075; bx(P, x - .082, x + .082, y, y + .07, z - .095, z + .095, '#5f8a5c@plain', b(.004), m=M); bx(P, x - .084, x + .084, y - .001, y + .072, z - .022, z + .022, '#e9e3d6@plain', m=M) if L < 2 else None
    return P
def bank_column(L): P = Part(); P.lathe([(.36, 0), (.36, .14), (.30, .18), (.26, .24), (.24, .34), (.225, 3.2), (.25, 3.3), (.32, 3.42), (.34, 3.6), (0, 3.6)], (0, 0, 0), MAR, S(L, 28, 16, 9), 'y', False); return P
def pastry(L):
    """Glass case with cakes and rolls."""
    P = Part(); q = random.Random(3); bx(P, -1.0, 1.0, 0, .55, -.40, .40, OAK, BV(L, .012)); bx(P, -1.0, 1.0, 0, .09, -.38, .42, INK); bx(P, -1.0, 1.0, .55, .58, -.40, .40, CER_)
    for y in (.90, 1.22): bx(P, -.97, .97, y, y + .012, -.36, .30, GLASS)
    P.prism([(.40, .58), (.36, 1.10), (.20, 1.45), (.19, 1.45), (.345, 1.095), (.385, .58)], -.99, .99, '#d3e2e0@glass', 'x'); bx(P, -1.0, 1.0, 1.45, 1.49, -.40, .22, STEEL, BV(L, .010)); bx(P, -1.0, 1.0, .58, 1.45, -.40, -.385, '#d9d4c8@plain'); [bx(P, s * .99 - .010, s * .99 + .010, .58, 1.45, -.39, .20, STEEL) for s in (-1, 1)]
    for r, y in enumerate((.58, .912, 1.232)):
        for k in range(S(L, 9, 9, 4)):
            x = -.84 + k * 1.68 / (S(L, 9, 9, 4) - 1); z = .06 - r * .06
            if r == 0: P.lathe([(.07, 0), (.075, .05), (.06, .065), (0, .07)], (x, y, z), ('#8a4a2a@plain', '#f0dcae@plain', '#c65b4b@plain')[k % 3], S(L, 16, 9, 6)); P.sphere(.014, (x, y + .08, z), '#c4182a@carpaint', S(L, 9, 6, 4), S(L, 6, 4, 3))
            elif r == 1: P.sphere(.055, (x, y + .03, z), ('#d08b3e@plain', '#b9702c@plain')[k % 2], S(L, 14, 8, 5), S(L, 8, 5, 4), (1.4, .75, .85))
            else: P.lathe([(.028, .0), (.055, .0), (.062, .018), (.055, .036), (.028, .036)], (x, y, z), ('#e58fb0@carpaint', '#5a2e1a@carpaint', '#f3d27a@carpaint')[k % 3], S(L, 18, 10, 6))
    return P
def table(L, seats=2):
    P = Part(); P.cyl(.40, .40, .035, (0, .72, 0), '#a8743f@timber', S(L, 36, 18, 10)); P.lathe([(.39, 0), (.41, .018), (.39, .036)], (0, .72, 0), INK, S(L, 36, 18, 10), caps=False); P.cyl(.035, .035, .70, (0, .02, 0), INK, S(L, 12, 7, 5)); P.lathe([(.26, 0), (.24, .02), (.05, .05), (0, .05)], (0, 0, 0), INK, S(L, 28, 14, 8))
    P.lathe([(.03, 0), (.035, .01), (.035, .07), (.028, .08)], (.12, .757, -.10), GLASS, S(L, 14, 8, 5)); P.box((.09, .06, .05), (-.12, .787, -.12), '#c8402c@plain', BV(L, .006))
    for s in (-1, 1):
        M = move(s * .78, 0, 0) @ turn(-s * math.pi / 2); P.box((.42, .035, .42), (0, .45, 0), '#a8743f@timber', BV(L, .014), 2 if L == 0 else 1, m=M); [P.tube([(a * .17, .44, b * .17), (a * .21, 0, b * .21)], .013, INK, S(L, 8, 5, 4), m=M) for a in (-1, 1) for b in (-1, 1)]; P.tube([(-.19, .45, -.19), (-.20, .80, -.25), (0, .86, -.28), (.20, .80, -.25), (.19, .45, -.19)], .013, INK, S(L, 8, 5, 4), m=M); P.box((.34, .13, .022), (0, .76, -.262), '#a8743f@timber', BV(L, .010), m=M @ Matrix.Identity(4))
    return P
def board(L):
    """Menu board 5 m: chalk panels between timber rails."""
    P = Part(); q = random.Random(11); bx(P, -2.55, 2.55, 0, 1.05, 0, .04, WAL, BV(L, .010))
    for k in range(4):
        x = -1.89 + k * 1.26; bx(P, x - .58, x + .58, .06, .99, .04, .05, '#20272a@plain'); bx(P, x - .34, x + .34, .84, .91, .05, .053, ('#e9b949@plain', '#f3ecdc@plain')[k % 2])
        if L < 2: [bx(P, x - .50, x - .50 + q.uniform(.45, .70), .72 - r * .095, .745 - r * .095, .05, .052, '#cfc9ba@plain') or bx(P, x + .38, x + .50, .72 - r * .095, .745 - r * .095, .05, .052, '#e9b949@plain') for r in range(7)]
    return P
def pendant(L): P = Part(); bar(P, (0, 0, 0), (0, -.75, 0), .008, INK, 5); P.lathe([(.23, 0), (.235, .01), (.20, .09), (.10, .19), (.04, .26), (0, .27)], (0, -1.0, 0), '#2f5d4f@carpaint', S(L, 28, 14, 8)); P.lathe([(.222, .004), (.19, .085), (.09, .18), (0, .20)], (0, -1.0, 0), '#fff0cf@plain', S(L, 28, 14, 8)); return P
def pendant_lamp(L): P = Part(); P.sphere(.065, (0, -.96, 0), '#ffe3b0', S(L, 14, 8, 5), S(L, 8, 5, 4)); return P
def shelf(L, chem=False):
    """1.2 m bay of shop shelving, both sides filled with packets."""
    P = Part(); q = random.Random(5 if chem else 9); c = '#f1f3f0@paintedmetal' if chem else '#d8d3c6@paintedmetal'; bx(P, -.6, .6, 0, .14, -.42, .42, INK); bx(P, -.6, .6, .14, 1.75, -.02, .02, c); [bx(P, s * .6 - .012, s * .6 + .012, 0, 1.8, -.40, .40, c) for s in (-1, 1)]
    pal = ['#1f9a6c', '#e9f1ee', '#2f7fb8', '#f2c14b', '#e8eef0', '#d5686a'] if chem else ['#c8402c', '#e9b949', '#2f5d8a', '#4f8a4a', '#f3ecdc', '#7a3f8f', '#e07a2c']
    for y in (.14, .56, .96, 1.34):
        d = .40 if y < .2 else .34
        for s in (-1, 1):
            bx(P, -.59, .59, y - .02, y, 0 if s > 0 else -d, d if s > 0 else 0, c); bx(P, -.59, .59, y - .035, y + .012, s * d - .004, s * d + .004, '#c8402c@plain' if not chem else '#1f9a6c@plain')
            if L == 2: bx(P, -.55, .55, y, y + .24, s * .12, s * (d - .04), pal[int(y * 7) % len(pal)] + '@plain'); continue
            x = -.54
            while x < .50:
                k = q.randrange(len(pal)); w = q.choice((.07, .10, .13)); h = q.uniform(.15, .30); kind = q.random()
                for _ in range(q.randint(2, 4)):
                    if x + w > .57: break
                    if kind < .62: P.box((w - .008, h, .13), (x + w / 2, y + h / 2, s * (d - .09)), pal[k] + '@plain', BV(L, .004)); P.box((w * .7, h * .3, .132), (x + w / 2, y + h * .6, s * (d - .09)), pal[(k + 1) % len(pal)] + '@plain')
                    else: P.cyl(w * .42, w * .42, h * .8, (x + w / 2, y, s * (d - .09)), pal[k] + '@plain', S(L, 14, 8, 5)); P.cyl(w * .22, w * .22, h * .16, (x + w / 2, y + h * .8, s * (d - .09)), '#f3ecdc@plain', S(L, 10, 6, 4))
                    x += w
                x += .015
    return P
def fridge(L):
    P = Part(); q = random.Random(2); bx(P, -.62, .62, 0, 2.05, -.36, .30, '#26526f@paintedmetal', BV(L, .015)) if False else None
    for a in ((-.62, .62, 0, .18, -.36, .32), (-.62, .62, 1.80, 2.08, -.36, .34), (-.62, .62, .18, 1.80, -.36, -.32), (-.62, -.56, .18, 1.80, -.36, .30), (.56, .62, .18, 1.80, -.36, .30), (-.03, .03, .18, 1.80, .24, .31)): bx(P, *a, '#26526f@paintedmetal')
    for y in (.20, .58, .96, 1.34):
        bx(P, -.56, .56, y - .015, y, -.32, .24, '#dfe6e6@paintedmetal')
        for k in range(S(L, 13, 13, 0)): x = -.50 + k * .083; c = ('#c8281f', '#f0762a', '#a9d3e6', '#4f9a3a', '#5a3420')[(k // 3 + int(y * 5)) % 5]; [P.cyl(.031, .031, .17, (x, y, z), c + '@carpaint', S(L, 10, 7, 4)) or P.cyl(.013, .013, .06, (x, y + .17, z), c + '@carpaint', S(L, 7, 5, 4)) for z in ((.16,) if L else (.16, .06))]
    for x in (-.30, .30): bx(P, x - .26, x + .26, .20, 1.78, .285, .295, '#d3e2e0@glass'); bar(P, (x * .22 + (.03 if x > 0 else -.03), .8, .33), (x * .22 + (.03 if x > 0 else -.03), 1.3, .33), .012, STEEL, S(L, 8, 5, 4))
    V, F = letters('COLD', .18); P.add([(x, y + 1.87, .343) for x, y in V], F, '#f3ecdc@plain', False); return P
def fridge_lamp(L): P = Part(); bx(P, -.54, .54, 1.775, 1.79, .12, .20, '#eaf6ff'); return P
TEE = [('#c8322a', '#2f4f7c', '#3f7a4a', '#26262a', '#d8a33a', '#e8e2d2'), ('#7a3b8f', '#e8e2d2', '#1f6e73', '#c65b4b', '#2f4f7c', '#26262a')]
def shirt(P, L, M, c): o = [(-.22, 0), (.22, 0), (.215, .42), (.33, .30), (.40, .40), (.22, .60), (.09, .66), (0, .60), (-.09, .66), (-.22, .60), (-.40, .40), (-.33, .30), (-.215, .42)]; P.prism([(x * .9, y - .66) for x, y in o], -.022, .022, c + '@fabric', 'z', BV(L, .014), m=M)
def rail(L, v=0):
    """Rail of shirts on hangers."""
    P = Part(); [P.tube([(s * .85, .02, -.28), (s * .85, .07, 0), (s * .85, .02, .28)], .018, BRASS, S(L, 8, 5, 4)) or bar(P, (s * .85, .03, 0), (s * .85, 1.55, 0), .018, BRASS, S(L, 9, 6, 4)) for s in (-1, 1)]; bar(P, (-.87, 1.55, 0), (.87, 1.55, 0), .018, BRASS, S(L, 9, 6, 4)); q = random.Random(v)
    for k in range(S(L, 15, 15, 7)): x = -.74 + k * 1.48 / (S(L, 15, 15, 7) - 1); M = move(x, 1.42, 0) @ turn(math.pi / 2 + q.uniform(-.16, .16)); shirt(P, L, M, TEE[v][k // 3 % 6]); P.tube([(0, -.02, 0), (0, .10, 0), (.02, .135, 0), (.0, .155, 0), (-.02, .14, 0)], .004, STEEL, 5, m=M) if L < 2 else None
    return P
def mannequin(L, c='#2f4f7c', c2='#26262a'):
    P = Part(); sk = '#e6e0d4@plain'; n = S(L, 20, 11, 7); P.cyl(.24, .25, .05, (0, 0, 0), INK, S(L, 28, 14, 8)); [P.tube([(s * .10, .05, 0), (s * .11, .48, .01), (s * .10, .90, 0)], [.055, .065, .095], c2 + '@fabric', n) for s in (-1, 1)]; P.tube([(0, .86, 0), (0, 1.0, 0), (0, 1.12, 0), (0, 1.32, .01), (0, 1.44, 0), (0, 1.50, 0)], [(.17, .11), (.16, .105), (.165, .11), (.205, .125), (.16, .09), (.07, .06)], c + '@fabric', n); P.tube([(0, 1.48, 0), (0, 1.58, 0)], [.05, .045], sk, n); P.sphere(.10, (0, 1.68, .01), sk, n, S(L, 14, 8, 5), (.82, 1.12, .95))
    for s in (-1, 1): P.tube([(s * .17, 1.41, 0), (s * .26, 1.34, 0), (s * .29, 1.20, 0)], [.06, .068, .066], c + '@fabric', n); P.tube([(s * .285, 1.24, 0), (s * .31, 1.08, .03), (s * .28, .88, .10)], [.044, .038, .030], sk, n)
    return P
def cube(L): P = Part(); bx(P, -.75, .75, 0, .72, -.42, .42, '#efe9dc@plain', BV(L, .012)); [P.box((.34, .035, .26), (-.42 + k * .42, .74 + r * .036, .08), (TEE[0] + TEE[1])[(k * 4 + r) % 12] + '@fabric', BV(L, .014)) for k in range(3) for r in range(5)]; return P
def patkas(L):
    """Stand of patkas on wooden heads."""
    P = Part(); bx(P, -.75, .75, 0, .80, -.25, .25, WAL, BV(L, .012)); bx(P, -.78, .78, .80, .84, -.28, .28, OAK, BV(L, .010))
    for k, c in enumerate(('#e2711d', '#24365c', '#6e1f2a', '#1c1d21')): x = -.54 + k * .36; P.cyl(.06, .05, .12, (x, .84, 0), '#caa271@timber', S(L, 14, 8, 5)); P.sphere(.105, (x, 1.05, 0), '#caa271@timber', S(L, 18, 10, 6), S(L, 12, 7, 5), (.85, 1.15, 1)); P.sphere(.112, (x, 1.075, -.006), c + '@fabric', S(L, 20, 11, 7), S(L, 10, 6, 4), (.88, 1.12, 1.02), half='top'); P.sphere(.040, (x, 1.215, .0), c + '@fabric', S(L, 14, 8, 5), S(L, 8, 5, 4), (1, .9, 1)); P.lathe([(.100, 0), (.103, .022), (.099, .034)], (x, 1.06, -.004), c + '@fabric', S(L, 20, 11, 7), caps=False)
    return P
def mirror(L): P = Part(); bx(P, -.72, .72, .10, 2.15, 0, .05, WAL, BV(L, .016)); bx(P, -.64, .64, .18, 2.07, .05, .056, '#cfdedd@glass'); return P
def barber(L):
    """Barber chair and its station."""
    P = Part(); red = '#8f2a24@fabric'; P.lathe([(.32, 0), (.31, .03), (.10, .07), (.07, .10), (.07, .34)], slot=STEEL, seg=S(L, 30, 15, 8)); P.box((.56, .12, .54), (0, .46, .02), red, BV(L, .045), 3 if L == 0 else 1); M = move(0, .50, -.24) @ turn(-.16, 'X'); P.box((.52, .62, .12), (0, .34, 0), red, BV(L, .045), 3 if L == 0 else 1, m=M); P.box((.30, .17, .10), (0, .72, 0), red, BV(L, .04), 3 if L == 0 else 1, m=M)
    for s in (-1, 1): P.tube([(s * .32, .42, -.18), (s * .33, .66, -.18), (s * .33, .68, .20), (s * .32, .42, .22)], .022, STEEL, S(L, 10, 6, 4)); P.box((.08, .05, .36), (s * .33, .71, .02), INK, BV(L, .020), 2 if L == 0 else 1)
    P.tube([(-.16, .42, .26), (-.16, .20, .46), (.16, .20, .46), (.16, .42, .26)], .016, STEEL, S(L, 8, 5, 4)); P.box((.34, .03, .20), (0, .17, .50), STEEL, BV(L, .010), rot=turn(.35, 'X').to_3x3()); return P
def station(L):
    P = Part(); bx(P, -.80, .80, .80, .86, 0, .42, '#e9e4d8@concrete', BV(L, .010)); bx(P, -.75, .75, .50, .80, .02, .38, WAL, BV(L, .010)); [bx(P, s * .37 - .32, s * .37 + .32, .55, .75, .38, .395, OAK, BV(L, .008)) for s in (-1, 1)]; bx(P, -.62, .62, 1.05, 2.10, 0, .04, BRASS, BV(L, .012)); bx(P, -.58, .58, 1.09, 2.06, .04, .046, '#cfdedd@glass')
    for k, (c, h) in enumerate((('#2457a0', .20), ('#e9b949', .15), ('#c8352c', .18), ('#4f8a7a', .13), ('#f3ecdc', .16))): x = -.62 + k * .11; P.cyl(.032, .030, h, (x, .86, .14), c + '@carpaint', S(L, 14, 8, 5)); P.cyl(.012, .012, .04, (x, .86 + h, .14), INK, S(L, 8, 6, 4))
    P.cyl(.045, .045, .15, (.55, .86, .15), GLASS, S(L, 16, 9, 6)); [bar(P, (.55 + d, .88, .15), (.55 + d * 2.4, 1.09, .15 + d), .006, ('#17191b@plain', '#c8352c@plain')[k % 2], 5) for k, d in enumerate((-.02, 0, .02))]; P.sphere(.05, (.25, .90, .2), INK, S(L, 14, 8, 5), S(L, 8, 5, 4), (1.6, .8, .9)); return P
def station_lamp(L): P = Part(); [bx(P, s * .67 - .02, s * .67 + .02, 1.15, 2.0, .03, .06, '#fff0d8') for s in (-1, 1)]; return P

def split(fn, glass):
    """The see-through panes of a model go into their own <name>.glass."""
    def g(L):
        P = fn(L); Q = Part()
        for sm in (True, False):
            F = [(f, s) for f, s, k in zip(P.f, P.s, P.sm) if k == sm and ('@glass' in s) == glass]
            if not F: continue
            used = sorted({i for f, _ in F for i in f}); at_ = {i: k for k, i in enumerate(used)}; Q.add([P.v[i] for i in used], [tuple(at_[i] for i in f) for f, _ in F], [s for _, s in F], sm)
        return Q
    return g
def wallp(L):
    """2 m of dressed wall: panelling below, colour above, rail and skirting. Slots low / high / trim are set per shop."""
    P = Part(); bx(P, -1, 1, 0, 1.02, 0, .022, 'low@paintedmetal'); bx(P, -1, 1, 1.02, 3.55, 0, .012, 'high@render'); bx(P, -1, 1, 1.0, 1.05, 0, .055, 'trim@timber', BV(L, .010)); bx(P, -1, 1, 0, .13, 0, .040, 'trim@timber', BV(L, .008)); bx(P, -1, 1, 3.42, 3.55, 0, .05, 'trim@timber', BV(L, .012))
    if L < 2:
        for a, b in ((-.94, -.05), (.05, .94)): [bx(P, p, q, r, s, .022, .036, 'trim@timber') for p, q, r, s in ((a, b, .88, .91), (a, b, .22, .25), (a, a + .03, .25, .88), (b - .03, b, .25, .88))]
    return P
def art(L, v=0):
    """Framed print."""
    P = Part(); w, h = (.46, .62) if v < 2 else (.75, .52); P.box((w * 2, h * 2, .03), (0, 0, .015), INK, BV(L, .008)); a, b, c = (('#e8a24a', '#2f4f5e', '#f3ecdc'), ('#2f5d4f', '#e2542a', '#f3ecdc'), ('#c65b4b', '#24365c', '#f2c14b'))[v]; bx(P, -w + .04, w - .04, -h + .04, h - .04, .03, .032, c + '@plain'); bx(P, -w + .10, w - .10, -h + .10, h - .10, .032, .034, a + '@plain')
    if v == 0: P.cyl(.20, .20, .002, (0, .14, .034), '#fbe3a8@plain', S(L, 28, 14, 8), axis='z'); P.add([(-w + .10, -h + .10, .037), (w - .10, -h + .10, .037), (w - .10, -.12, .037), (.12, .05, .037), (-.10, -.10, .037), (-w + .10, .02, .037)], [(0, 1, 2, 3, 4, 5)], b + '@plain', False)
    if v == 1: [P.sphere(.12, (x, y, .034), b + '@plain', S(L, 20, 10, 6), 5, (1, 1, .03)) for x, y in ((-.12, -.18), (.13, -.05), (-.02, .20))]
    if v == 2: [bx(P, -w + .10 + k * .22, -w + .10 + k * .22 + .10, -h + .10, h - .10, .034, .036, b + '@plain') for k in range(6)]
    return P
def plant(L):
    P = Part(); P.lathe([(.15, 0), (.20, .34), (.215, .36), (.19, .36), (.18, .30), (0, .30)], slot=['#c98a5a@plain'] * 4 + ['#3a2a1e@soil'], seg=S(L, 26, 13, 7)); q = random.Random(4)
    for k in range(S(L, 22, 14, 7)):
        a = k * 2.4; h = .55 + q.random() * .75; r = .18 + q.random() * .30; T = [Vector((math.sin(a) * r * t ** 1.6, .30 + h * t, math.cos(a) * r * t ** 1.6)) for t in (0, .5, 1)]; P.tube(T, .006, '#4a6b35@plain', 4); M = Matrix.Translation(T[2]) @ turn(a) @ turn(.75, 'X'); w = .085 + q.random() * .05; P.add([M @ Vector(v) for v in ((0, 0, -.05), (w, .015, .07), (w * .8, .02, .18), (0, 0, .30), (-w * .8, .02, .18), (-w, .015, .07))], [(0, 1, 2, 3, 4, 5), (5, 4, 3, 2, 1, 0)], ('#3f7a3c@plain', '#4f8f45@plain', '#356b36@plain')[k % 3], False)
    return P
def booth(L):
    """Two padded benches and a table for four."""
    P = Part(); P.box((.80, .05, 1.35), (0, .74, 0), '#e9e4d8@concrete', BV(L, .012)); P.cyl(.04, .04, .70, (0, .02, .1), STEEL, S(L, 12, 7, 5)); P.box((.5, .03, .5), (0, .015, .1), INK, BV(L, .01))
    for s in (-1, 1): P.box((.50, .36, 1.35), (s * .82, .18, 0), WAL, BV(L, .01)); P.box((.52, .12, 1.35), (s * .81, .42, 0), 'seat@fabric', BV(L, .035), 2 if L == 0 else 1); P.box((.13, .68, 1.35), (s * 1.02, .78, 0), 'seat@fabric', BV(L, .035), 2 if L == 0 else 1); P.box((.17, .05, 1.38), (s * 1.02, 1.14, 0), OAK, BV(L, .012))
    P.box((.10, .17, .05), (0, .85, -.50), INK, BV(L, .008)); [P.cyl(.022, .022, .13, (x, .765, -.36), c, S(L, 12, 7, 5)) for x, c in ((-.05, '#b3261b@carpaint'), (.05, '#e9b949@carpaint'))]; return P
def tiles(L):
    """2 x 2 m of floor, slots fa / fb, laid as a check; boards = the same in timber strips."""
    P = Part(); [P.add([(-1 + i * .5 + .003, 0, -1 + j * .5 + .003), (-1 + i * .5 + .003, 0, -.5 + j * .5 - .003), (-.5 + i * .5 - .003, 0, -.5 + j * .5 - .003), (-.5 + i * .5 - .003, 0, -1 + j * .5 + .003)], [(0, 1, 2, 3)], ('fa' if (i + j) % 2 else 'fb') + '@carpaint', False) for i in range(4) for j in range(4)]; return P
def boards(L):
    P = Part(); q = random.Random(5)
    for i in range(12):
        x = -1 + i / 6; cut = -1 + q.random() * 2
        for a, b in ((-1, cut), (cut, 1)): P.add([(x + .003, 0, a + .002), (x + .003, 0, b - .002), (x + 1 / 6 - .003, 0, b - .002), (x + 1 / 6 - .003, 0, a + .002)], [(0, 1, 2, 3)], q.choice(('fa', 'fb', 'fa')) + '@timber', False)
    return P
RM = dict(ao=.85, ao_dist=.7, rays=16, ground=0); NO = {}
for _n, _f in (('counter', bank_counter), ('vault', bank_vault), ('door', bank_door), ('rope', bank_rope), ('desk', bank_desk), ('cash', bank_cash), ('column', bank_column)): put('bank.' + _n, _f)
put('shop.guns', split(guns_room, False), RM); put('shop.guns.glass', split(guns_room, True), NO); put('shop.guns.lamps', guns_lamps, NO); put('shop.counter', counter); put('shop.counter.plain', lambda L: counter(L, False)); put('shop.wall', wallp, NO); [put(f'shop.art{k}', lambda L, k=k: art(L, k), NO) for k in range(3)]; put('shop.plant', plant); put('shop.tiles', tiles, NO); put('shop.boards', boards, NO); put('shop.booth', booth); put('shop.pastry', split(pastry, False)); put('shop.pastry.glass', split(pastry, True), NO); put('shop.table', table); put('shop.board', board, NO); put('shop.pendant', pendant, NO); put('shop.pendant.lamps', pendant_lamp, NO)
put('shop.shelf', shelf); put('shop.shelf.chem', lambda L: shelf(L, True)); put('shop.fridge', split(fridge, False)); put('shop.fridge.glass', split(fridge, True), NO); put('shop.fridge.lamps', fridge_lamp, NO); put('shop.rail', rail); put('shop.rail.b', lambda L: rail(L, 1)); put('shop.mannequin', mannequin); put('shop.mannequin.b', lambda L: mannequin(L, '#d8a33a', '#2f4f7c')); put('shop.cube', cube); put('shop.patkas', patkas); put('shop.mirror', mirror); put('shop.barber', barber); put('shop.station', station); put('shop.station.lamps', station_lamp, NO)
pk.save()
