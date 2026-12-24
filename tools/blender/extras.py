"""Small things that fill the map: country roadside, squares, the beach and back yards.
bash tools/blender/pack.sh extras   Front = +z, y 0 = ground."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

ONLY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
pk = Pack('_test' if ONLY else 'extras')
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
def put(mid, fn, ao=None, **k):
    if ONLY and not any(mid.startswith(o) for o in ONLY): return
    add_model(pk, mid, fn, dict(ao=.75, ao_dist=.5, rays=16, ground=0) if ao is None else ao, **k)
WOOD, WOOD2, DARK, STEEL, WHITE, INK, ROCK, CONC = '#8f8069@timber', '#7a6a54@timber', '#5a4634@timber', '#b9bfc2@steel', '#f3efe6@paintedmetal', '#1d1f22@paintedmetal', '#8f8b82@concrete', '#b7b0a3@concrete'
R = lambda n: random.Random(n)

def rail(L):
    """Post and rail fence, 3 m, a little crooked."""
    P = Part(); r = R(3)
    for x in (-1.5, 0): P.box((.13, 1.35, .13), (x, .62, 0), WOOD2, BV(L, .015), rot=turn(r.uniform(-.03, .03), 'Z').to_3x3())
    for y in (.35, .72, 1.08): beam(P, (-1.55, y + r.uniform(-.03, .03), .07), (1.5, y + r.uniform(-.03, .03), .07), .045, .12, WOOD, BV(L, .01))
    return P
def roll(L):
    """Round hay bale on its side, 1.5 m, wrapped in net."""
    P = Part(); n = S(L, 30, 16, 9); P.lathe([(0, -.62), (.30, -.625), (.68, -.61), (.75, -.55), (.755, .55), (.68, .61), (.30, .625), (0, .62)], (0, .74, 0), ['#c7a552@soil', '#bd9a48@soil', '#c7a552@soil', '#d0b062@soil', '#c7a552@soil', '#bd9a48@soil', '#c7a552@soil'], n, 'x', caps=False)
    if L == 0: [P.tube([(s * .628, .74 + math.sin(a) * (.10 + a * .023), math.cos(a) * (.10 + a * .023)) for a in [k * .42 for k in range(58)]], .012, '#a88638@soil', 4) for s in (-1, 1)]
    return P
def stand(L):
    """Honesty stall: a tin roof, crates of fruit, a money tin."""
    P = Part(); b = lambda v: BV(L, v); [P.box((.09, 2.1 if z < 0 else 1.85, .09), (x, (2.1 if z < 0 else 1.85) / 2, z), WOOD2, b(.01)) for x in (-1.2, 1.2) for z in (-.6, .6)]; P.box((2.9, .04, 1.7), (0, 2.02, 0), '#a8adb0@corrugated', rot=turn(.18, 'X').to_3x3()); [P.box((2.5, .05, .62), (0, y, z), WOOD, b(.01)) for y, z in ((.78, .3), (1.22, -.32))]; P.box((2.5, .6, .04), (0, .48, .6), WOOD, b(.01))
    r = R(5)
    for i in range(4):
        for y, z in ((.81, .3), (1.25, -.32)):
            x = -.93 + i * .62; P.box((.54, .16, .46), (x, y + .08, z), WOOD2, b(.01)); c = ('#d8452a', '#e8a22a', '#7fa03a', '#8a3a5a', '#e2c23a')[(i + (y > 1) * 2) % 5]
            if L < 2: [P.sphere(.055, (x + r.uniform(-.2, .2), y + .18 + r.uniform(0, .03), z + r.uniform(-.16, .16)), c + '@carpaint', S(L, 9, 6), S(L, 6, 4)) for _ in range(14 if L == 0 else 6)]
            else: P.box((.46, .06, .38), (x, y + .18, z), c + '@plain')
    P.box((1.7, .30, .03), (0, .50, .64), WHITE, b(.005)); V, F = letters('FRESH EGGS + FRUIT', .125); P.add([(x, y + .455, .658) for x, y in V], F, '#2f6b3a@plain!', False); P.cyl(.07, .07, .18, (1.02, .81, .1), '#c8322a@paintedmetal', S(L, 12, 7)); return P
def rock(k):
    def f(L):
        P = Part(); r = R(40 + k); n = S(L, 14, 9, 6); m = S(L, 9, 6, 4); sc = ((1.1, .7, .9), (.7, .55, .8), (1.7, 1.15, 1.3))[k]; ph = [r.uniform(0, 6) for _ in range(6)]; N = lambda a, e: 1 + min(1, math.cos(e) * 1.6) * (.15 * math.sin(a * 2 + ph[0] + e * 2) + .10 * math.sin(a * 4 + ph[1] + e * 3) + .05 * math.sin(a * 7 + ph[2] + e * 5))
        P.grid([[(math.sin(a) * math.cos(e) * sc[0] * N(a, e), max(-.1, math.sin(e) * sc[1] * N(a, e) + sc[1] * .30), math.cos(a) * math.cos(e) * sc[2] * N(a, e)) for a in [2 * math.pi * i / n for i in range(n + 1)]] for e in [lerp(-.7, math.pi / 2, j / m) for j in range(m + 1)]], ROCK, True); return P
    return f
def log(L): P = Part(); P.lathe([(0, 0), (.27, 0), (.30, .05), (.28, 1.6), (.31, 1.9), (.26, 3.3), (0, 3.3)], (-1.65, .27, 0), ['#c9a878@timber', '#5a4a3a@timber', '#5a4a3a@timber', '#5a4a3a@timber', '#5a4a3a@timber', '#c9a878@timber'], S(L, 16, 9, 6), 'x', caps=False); P.tube([(.4, .45, .1), (.55, .85, .25), (.5, 1.1, .35)], [.09, .06, .03], '#5a4a3a@timber', S(L, 8, 5, 4)); return P
def trough(L): P = Part(); b = lambda v: BV(L, v); P.box((2.4, .55, .8), (0, .275, 0), CONC, b(.04)); P.box((2.16, .02, .56), (0, .53, 0), '#4f8aa0@glass'); P.box((.3, .3, .3), (1.05, .72, 0), STEEL, b(.02)); bar(P, (1.05, 0, -.5), (1.05, .8, -.2), .025, STEEL, 6); return P
def cafe(L, c='#c8322a'):
    """Round table, four chairs, a big square umbrella."""
    P = Part(); b = lambda v: BV(L, v); P.cyl(.42, .42, .03, (0, .72, 0), '#e9e2d2@timber', S(L, 28, 14, 8)); P.cyl(.03, .03, 2.7, (0, 0, 0), INK, S(L, 10, 6, 4)); P.cyl(.32, .30, .06, (0, 0, 0), CONC, S(L, 22, 12, 7))
    for k in range(4):
        M = turn(math.pi / 2 * k + .3) @ move(0, 0, .78); P.box((.42, .035, .40), (0, .45, 0), WOOD, b(.01), m=M); P.box((.42, .30, .03), (0, .72, .19), WOOD, b(.01), m=M); [bar(P, (x, 0, z), (x * .9, .45 if z < 0 else .88, z), .012, INK, S(L, 6, 5, 3), m=M) for x in (-.18, .18) for z in (-.17, .19)]
        if L == 0 and k % 2: P.cyl(.035, .042, .08, (.12 * (k - 2), .75, .2), '#f7f4ec@carpaint', 12, m=turn(k)); 
    E = [(-1.35, 2.25, -1.35), (1.35, 2.25, -1.35), (1.35, 2.25, 1.35), (-1.35, 2.25, 1.35)]
    for k in range(4): a, d = E[k], E[(k + 1) % 4]; m = tuple((p + q) / 2 for p, q in zip(a, d)); [P.add([(0, 2.72, 0), p, q], [(2, 1, 0), (0, 1, 2)], s + '@fabric', False) for p, q, s in ((a, m, c), (m, d, '#f6f1e6'))]; P.add([a, d, (d[0], 2.05, d[2]), (a[0], 2.05, a[2])], [(0, 1, 2, 3), (3, 2, 1, 0)], c + '@fabric', False)
    return P
def planter(L):
    """Long steel planter with grasses and flowers, 3 m."""
    P = Part(); r = R(9); P.box((3.0, .62, .8), (0, .31, 0), '#4a4d50@paintedmetal', BV(L, .02)); P.box((2.86, .04, .66), (0, .60, 0), '#4f3b28@soil'); n = (46, 20, 8)[L]
    for i in range(n):
        x, z = r.uniform(-1.35, 1.35), r.uniform(-.27, .27); h = r.uniform(.25, .55); c = r.choice(['#5f8f3f', '#4f7a3a', '#7aa04a'])
        for q in range(3 if L < 2 else 1): a = r.uniform(0, 6.28); P.add([(x - .02 * math.cos(a), .6, z - .02 * math.sin(a)), (x + .02 * math.cos(a), .6, z + .02 * math.sin(a)), (x + math.cos(a + 1.5) * h * .4, .6 + h, z + math.sin(a + 1.5) * h * .4)], [(0, 1, 2), (2, 1, 0)], c + '@foliage', False)
        if i % 2 == 0 and L < 2: P.sphere(.055, (x, .6 + h * .9, z), r.choice(['#e2557a', '#f2a63a', '#ffffff', '#8a5ac8']) + '@fabric', 6, 4)
    return P
def flag(L, c=('#c9682f', '#f0e8d6', '#2f6b5a')):
    P = Part(); P.cyl(.09, .05, 8.6, (0, 0, 0), '#d8dcdc@steel', S(L, 12, 7, 5)); P.sphere(.10, (0, 8.65, 0), '#d8a742@steel', S(L, 10, 6, 4), S(L, 7, 4, 3)); P.cyl(.35, .30, .25, (0, 0, 0), CONC, S(L, 18, 10, 6)); n = S(L, 12, 7, 4)
    for j, s in enumerate(c): R_ = [[(.06 + 2.3 * i / n, y - .10 * (i / n) ** 2, .16 * math.sin(i / n * 7.5) * (i / n) ** .5) for i in range(n + 1)] for y in (8.4 - j * .5, 8.4 - (j + 1) * .5)]; P.grid(R_, s + '@fabric', True, True); P.grid(R_, s + '@fabric', True, False)
    return P
def sculpture(L):
    """Three steel loops leaning on each other, 5 m, on a stone drum."""
    P = Part(); P.cyl(2.2, 2.3, .55, (0, 0, 0), '#cfc8b8@concrete', S(L, 44, 22, 12), bevel=.05 if L == 0 else 0); n = S(L, 48, 26, 14)
    for k, (c, r) in enumerate((('#d8a742@steel', 2.0), ('#c3c9cc@steel', 1.65), ('#b86a3a@steel', 1.3))):
        M = move(0, .55 + r * .97, 0) @ turn(k * 1.15) @ turn(.28, 'X'); P.tube([(math.cos(a) * r, math.sin(a) * r, .35 * math.sin(a * 2)) for a in [2 * math.pi * i / n for i in range(n)]], [(.10 + .07 * math.sin(2 * math.pi * i / n) ** 2, .20) for i in range(n)], c, S(L, 10, 6, 5), closed=True, m=M)
    return P
def cart(L):
    """Hot dog and ice cream cart with a round umbrella."""
    P = Part(); b = lambda v: BV(L, v); P.box((1.5, .72, .8), (0, .78, 0), '#c8322a@carpaint', b(.04), 2 if L == 0 else 1); P.box((1.6, .05, .9), (0, 1.17, 0), '#e6e9e9@steel', b(.01)); [P.lathe([(.30, -.03), (.32, 0), (.30, .03), (.25, .03), (.25, -.03), (.30, -.03)], (s * .45, .32, .44), RUB, S(L, 22, 12, 7), 'z', caps=False) or P.cyl(.05, .05, .08, (s * .45, .32, .40), STEEL, 10, 'z') for s in (-1, 1)]; [bar(P, (s * .45 + math.cos(a) * .05, .32 + math.sin(a) * .05, .44), (s * .45 + math.cos(a) * .27, .32 + math.sin(a) * .27, .44), .008, STEEL, 4) for s in (-1, 1) for a in [2 * math.pi * k / 8 for k in range(8)]] if L == 0 else None
    P.cyl(.025, .025, 1.5, (.55, 1.17, -.2), STEEL, S(L, 8, 5, 4)); k = 10
    for i in range(k): a, d = 2 * math.pi * i / k, 2 * math.pi * (i + 1) / k; A, B = [(.55 + math.sin(t) * 1.1, 2.35, -.2 + math.cos(t) * 1.1) for t in (a, d)]; P.add([(.55, 2.72, -.2), A, B], [(0, 1, 2), (2, 1, 0)], ('#f2c14b' if i % 2 else '#f6f1e6') + '@fabric', False)
    P.box((1.3, .34, .02), (0, .82, .412), WHITE); V, F = letters('HOT DOGS', .22); P.add([(x, y + .75, .426) for x, y in V], F, '#c8322a@plain!', False); P.box((.5, .22, .5), (-.4, 1.30, 0), '#cfd8dc@glass', b(.02)); [P.lathe([(.03, 0), (.03, .16), (.012, .20), (0, .22)], (.05 + q * .1, 1.19, .28), c + '@plain', S(L, 10, 6, 4)) for q, c in enumerate(('#c8322a', '#e2b23a', '#f3efe6'))]; return P
RUB = '#1b1c1e@rubber'
def bikerack(L):
    P = Part(); [P.tube([(x, 0, -.35), (x, .72, -.35), (x, .82, -.25), (x, .82, .25), (x, .72, .35), (x, 0, .35)], .025, STEEL, S(L, 9, 6, 4)) for x in (-1.2, -.4, .4, 1.2)]
    for x, c in ((-.95, '#c8322a'), (.62, '#2f6fc0')):
        for z in (-.52, .52): P.tube([(x, .33 + math.sin(a) * .31, z + math.cos(a) * .31) for a in [2 * math.pi * k / S(L, 20, 12, 8) for k in range(S(L, 20, 12, 8))]], .022, RUB, S(L, 6, 5, 3), closed=True)
        [bar(P, a, d, .018, c + '@carpaint', S(L, 7, 5, 3)) for a, d in (((x, .33, -.52), (x, .78, -.22)), ((x, .78, -.22), (x, .80, .34)), ((x, .80, .34), (x, .33, .06)), ((x, .33, .06), (x, .78, -.22)), ((x, .33, -.52), (x, .33, .06)), ((x, .33, .52), (x, .98, .32)))]; P.box((.13, .05, .26), (x, .93, -.25), INK, BV(L, .015)); bar(P, (x - .26, 1.0, .30), (x + .26, 1.0, .30), .014, INK, 5)
    return P
def bbq(L):
    """Public barbecue under a small tin roof, with a table and benches."""
    P = Part(); b = lambda v: BV(L, v); [P.box((.14, 2.5, .14), (x, 1.25, z), '#4f6a4a@paintedmetal', b(.01)) for x in (-2.2, 2.2) for z in (-1.4, 1.4)]
    for s in (-1, 1): P.box((5.2, .05, 1.95), (0, 2.78, s * .88), '#6b7f63@corrugated', rot=turn(s * .30, 'X').to_3x3())
    bx(P, -2.6, 2.6, 0, .08, -1.9, 1.9, CONC, b(.02)); P.box((1.2, .86, .75), (-1.4, .51, -.8), '#b5613f@brick', b(.02)); P.box((1.26, .05, .8), (-1.4, .96, -.8), STEEL, b(.01)); P.box((.7, .02, .5), (-1.4, .99, -.8), '#2a2b2d@paintedmetal'); P.box((2.0, .06, .8), (.7, .80, .3), WOOD, b(.015)); [P.box((2.0, .05, .3), (.7, .50, .3 + s * .72), WOOD, b(.015)) for s in (-1, 1)]; [beam(P, (x, .08, .3 - .55), (x, .78, .3 + .25), .07, .05, WOOD2) or beam(P, (x, .08, .3 + .55), (x, .78, .3 - .25), .07, .05, WOOD2) or beam(P, (x, .46, -.5), (x, .46, 1.1), .06, .05, WOOD2) for x in (0, 1.4)]; return P
def surf(L):
    """Rack of surfboards for hire."""
    P = Part(); [P.box((.09, 1.5, .09), (x, .75, z), WOOD2, BV(L, .01)) for x in (-1.7, 1.7) for z in (-.3, .3)]; [bar(P, (-1.7, y, z), (1.7, y, z), .035, WOOD, S(L, 8, 5, 4)) for y, z in ((1.35, .3), (.45, .3))]; n = S(L, 14, 8, 5)
    for i, c in enumerate(('#e2553e', '#f6f1e6', '#2f9ab0', '#f2c14b', '#f6f1e6', '#8a5ac8')):
        x = -1.4 + i * .56; o = [(math.sin(t) * .26 * (1 - .25 * max(0, math.cos(t))), 1.12 - math.cos(t) * 1.1) for t in [2 * math.pi * k / (n * 2) for k in range(n * 2)]]; q = Part(); q.prism(o, -.03, .03, c + '@carpaint', 'z', BV(L, .012)); q.box((.03, 2.0, .064), (0, 1.12, 0), '#3a3f45@plain'); P.merge(q, move(x, .02, .42) @ turn(-.12, 'X'))
    return P
def towels(L):
    """Two towels, a cool box, an umbrella on the sand."""
    P = Part(); n = S(L, 8, 5, 3)
    for x, c, d, yaw in ((-.7, '#e2553e', '#f6f1e6', .1), (.55, '#2f9ab0', '#f2c14b', -.15)):
        for i in range(n): z0, z1 = lerp(-.9, .9, i / n), lerp(-.9, .9, (i + 1) / n); M = move(x, .02, 0) @ turn(yaw); P.box((.8, .02, z1 - z0), (0, .005 * (i % 2), (z0 + z1) / 2), (c if i % 2 else d) + '@fabric', m=M)
    P.box((.5, .32, .32), (1.4, .16, .3), '#2f6fc0@carpaint', BV(L, .03)); P.box((.52, .07, .34), (1.4, .35, .3), WHITE, BV(L, .02)); T = turn(.22, 'Z'); P.cyl(.035, .035, 2.3, (0, 0, 0), '#c9a878@timber', S(L, 8, 5, 4), m=move(.0, 0, -.9) @ T); k = 8
    for i in range(k): a, d = 2 * math.pi * i / k, 2 * math.pi * (i + 1) / k; A, B = [(math.sin(t) * 1.25, 1.85, math.cos(t) * 1.25) for t in (a, d)]; q = Part(); q.add([(0, 2.25, 0), A, B], [(0, 1, 2), (2, 1, 0)], ('#e2553e' if i % 2 else '#f6f1e6') + '@fabric', False); P.merge(q, move(0, 0, -.9) @ T)
    return P
def castle(L): P = Part(); C_ = '#d9b878@sand'; P.box((1.1, .22, 1.1), (0, .11, 0), C_, BV(L, .05)); [P.cyl(.19, .15, .5, (x, .1, z), C_, S(L, 14, 8, 5)) or P.cyl(.02, .19, .2, (x, .6, z), C_, S(L, 14, 8, 5)) if False else (P.cyl(.19, .15, .5, (x, .1, z), C_, S(L, 14, 8, 5)), P.lathe([(.18, .6), (0, .82)], (x, 0, z), C_, S(L, 14, 8, 5), caps=False)) for x in (-.45, .45) for z in (-.45, .45)]; P.box((.5, .5, .5), (0, .42, 0), C_, BV(L, .04)); bar(P, (0, .66, 0), (0, 1.0, 0), .01, WOOD, 4); P.add([(0, 1.0, 0), (.2, .93, 0), (0, .86, 0)], [(0, 1, 2), (2, 1, 0)], '#c8322a@fabric', False); P.lathe([(.12, 0), (.16, .24), (.15, .24), (.11, .02)], (.95, 0, .3), '#2f6fc0@plain', S(L, 14, 8, 5), caps=False); return P
def bins(L): P = Part(); b = lambda v: BV(L, v); P.prism([(-1.2, 0), (1.2, 0), (1.7, 1.35), (-1.7, 1.35)], -.85, .85, '#c89a2a@paintedmetal', 'z', b(.03)); bx(P, -1.5, 1.5, 1.28, 1.34, -.75, .75, '#4a4238@soil'); [P.box((.09, 1.2, .05), (x, .7, s * .87), '#b0861f@paintedmetal') for x in (-.9, 0, .9) for s in (-1, 1)]; r = R(8); [P.box((r.uniform(.2, .6), r.uniform(.05, .3), r.uniform(.2, .5)), (r.uniform(-1.1, 1.1), 1.38, r.uniform(-.5, .5)), r.choice(['#8a6a4a@timber', '#b7b0a3@concrete', '#9a4a3a@brick']), 0, rot=turn(r.uniform(0, 3)).to_3x3()) for _ in range(9 if L < 2 else 3)]; return P

def ramp(L):
    """Stunt ramp 5.2 x 13 m, curving up to 2.5 m at the far (+z) end (same line as STUNT.ramp.line): planks on a painted steel frame, chevrons."""
    P = Part(); b = lambda v: BV(L, v); W, N, H = 5.2, 13.0, 2.5; LINE = [(-6.5, 0), (-3.5, .25), (.5, .95), (6.5, 2.5)]; Y, K = '#e2b33a@paintedmetal', '#1d1f22@paintedmetal'; top = lambda z: next(lerp(a[1], c[1], (z - a[0]) / (c[0] - a[0])) for a, c in zip(LINE, LINE[1:]) if z <= c[0] + 1e-6); n = S(L, 36, 18, 9)
    for k in range(n):
        z0, z1 = [lerp(-N / 2, N / 2, (k + e) / n) for e in (.02, .98)]
        P.grid([[(-W / 2, top(z), z), (W / 2, top(z), z)] for z in (z1, z0)], (WOOD, WOOD2, '#998a72@timber')[k * 7 % 3], False)
        P.grid([[(-W / 2, top(z) - .08, z), (W / 2, top(z) - .08, z)] for z in (z0, z1)], WOOD2, False)
        for x, f in ((-W / 2, True), (W / 2, False)): P.grid([[(x, top(z) - .08, z), (x, top(z), z)] for z in (z0, z1)], WOOD2, False, f)
    for x in (-W / 2 + .1, 0, W / 2 - .1):
        beam(P, (x, .06, -N / 2 + 3.6), (x, .06, N / 2), .12, .12, Y, b(.01)); [beam(P, (x, max(-.05, top(p) - .18), p), (x, top(q) - .18, q), .12, .14, Y, b(.01)) for p, q in ((-3.5, .5), (.5, 6.46))]
        for z in (-1.6, 1.0, 3.6, 6.2): beam(P, (x, 0, z), (x, top(z) - .12, z), .10, .10, Y, b(.01))
        if L < 2:
            for z in (-1.6, 1.0, 3.6): bar(P, (x, .1, z), (x, top(z + 2.6) - .2, z + 2.6), .03, K, S(L, 7, 4))
    for z in (1.0, 3.6, 6.2): beam(P, (-W / 2, top(z) * .5, z), (W / 2, top(z) * .5, z), .08, .08, Y, b(.01))
    if L < 2:
        bar(P, (-W / 2 + .1, .1, 6.25), (0, H - .3, 6.25), .035, K, 6); bar(P, (0, H - .3, 6.25), (W / 2 - .1, .1, 6.25), .035, K, 6)
    for k in range(4):
        z = -4.6 + k * 2.7
        for s in (-1, 1):
            q = [(0, z + 1.0), (0, z + .45), (s * 1.5, z - .55), (s * 1.5, z)]; q = q if s < 0 else q[::-1]
            P.add([(x, top(zz) + .014, zz) for x, zz in q], [(0, 1, 2, 3)], '#e2b33a@plain!', False)
    for s in (-1, 1):
        x = s * (W / 2 + .25); bar(P, (x, 0, N / 2 - .2), (x, H + 1.5, N / 2 - .2), .035, STEEL, S(L, 8, 5, 4))
        P.add([(x, H + 1.45, N / 2 - .2), (x, H + .85, N / 2 - .2), (x + s * .8, H + 1.15, N / 2 - .2)], [(0, 1, 2), (2, 1, 0)], '#e2553e@fabric', False)
    return P


def spray(L):
    """Respray garage 9 x 12 m, 5.2 m high, bay door 5.2 x 3.9 m in the front (+z), z 0 = middle. The roller door is ex.spray.door."""
    P = Part(); b = lambda v: BV(L, v); WALL, INN, RED, DK = '#c9b48e@brick', '#e9e4d8@render', '#c8322a@paintedmetal', '#26282c@paintedmetal'
    for s in (-1, 1): bx(P, s * 4.5 - (.25 if s > 0 else 0), s * 4.5 + (.25 if s < 0 else 0), 0, 4.8, -6, 6, WALL); bx(P, s * 4.24 - .01, s * 4.24 + .01, 0, 4.6, -5.74, 5.74, INN); bx(P, *(sorted((s * 2.6, s * 4.5))), 0, 4.8, 5.72, 6.0, WALL)
    bx(P, -4.5, 4.5, 0, 4.8, -6, -5.75, WALL); bx(P, -4.24, 4.24, 0, 4.6, -5.76, -5.73, INN); bx(P, -2.6, 2.6, 3.9, 4.8, 5.72, 6.0, WALL); bx(P, -4.7, 4.7, 4.8, 5.0, -6.2, 6.2, '#8d8a84@concrete', b(.03)); [bx(P, *q, '#efe9dd@paintedmetal') for q in ((-4.75, 4.75, 5.0, 5.25, 6.05, 6.25), (-4.75, 4.75, 5.0, 5.25, -6.25, -6.05), (-4.75, -4.55, 5.0, 5.25, -6.05, 6.05), (4.55, 4.75, 5.0, 5.25, -6.05, 6.05))]
    bx(P, -4.25, 4.25, 0, .03, -5.75, 6.0, '#8a8782@concrete'); [bx(P, s * 2.62 - .08, s * 2.62 + .08, 0, 3.95, 5.66, 6.08, RED, b(.02)) for s in (-1, 1)]; bx(P, -2.7, 2.7, 3.88, 4.04, 5.66, 6.08, RED, b(.02)); [bx(P, s * 2.45 - .06, s * 2.45 + .06, .03, .034, -5, 5.6, '#e2b33a@plain!') for s in (-1, 1)]
    bx(P, -4.0, 4.0, 4.12, 4.74, 6.0, 6.14, DK, b(.03)); V, F = letters('SPRAY N PRAY', .48); P.add([(x, y + 4.26, 6.15) for x, y in V], F, '#f2c14b@plain!', False)
    if L < 2:
        for x in (-2.6, 0, 2.6): bx(P, x - .08, x + .08, 4.42, 4.5, -4.6, 4.6, '#fff6dc@plain!')
        for k, z in enumerate((-4.4, -2.6, -.8, 1.0)):
            bx(P, -4.2, -3.75, .9, .94, z - .8, z + .8, STEEL); bx(P, -4.2, -3.75, 1.7, 1.74, z - .8, z + .8, STEEL); [bar(P, (-3.77, 0, z + e), (-3.77, 1.74, z + e), .02, STEEL, 5) for e in (-.78, .78)]
            for j in range(6): c = ('#c8322a', '#2f6fc0', '#e2b33a', '#2f9a6a', '#f3efe6', '#8a5ac8', '#1d1f22')[(j * 3 + k) % 7]; [P.cyl(.10, .10, .24, (-3.97, y, z - .62 + j * .25), c + '@paintedmetal', S(L, 10, 6)) for y in (.94, 1.74)]
        P.cyl(.32, .32, 1.1, (3.7, .35, -4.6), RED, S(L, 18, 9), 'x'); P.cyl(.30, .30, .9, (3.75, 0, -3.2), '#2f6fc0@paintedmetal', S(L, 16, 9)); P.tube([(3.7, .7, -4.2), (3.9, 1.3, -3.6), (4.15, 1.9, -2.6), (4.15, 1.5, -1.8)], .03, INK, 6); P.box((.10, .22, .26), (4.12, 1.45, -1.7), STEEL)
        for z in (2.2, 4.4): P.box((.05, 1.2, .9), (4.2, 1.9, z), ('#f2c14b' if z > 3 else '#59a8e0') + '@paintedmetal')
    bx(P, -3.4, 3.4, 0, .05, 6.0, 9.4, '#a9a399@concrete'); [P.cyl(.09, .09, 1.0, (s * 3.2, 0, 6.9), '#e2b33a@paintedmetal', S(L, 12, 7)) for s in (-1, 1)]; P.box((1.3, .9, 1.0), (3.6, 5.45, -3.4), '#b9bfc2@paintedmetal', b(.03)); return P
def spray_door(L):
    """Roller door 5.2 x 3.9 m, bottom edge at y 0."""
    P = Part(); n = (20, 10, 5)[L]
    for k in range(n): y = 3.9 * k / n; bx(P, -2.6, 2.6, y + .01, y + 3.9 / n, -.03 - .02 * (k % 2), .03, '#b9bfc2@paintedmetal')
    bx(P, -2.6, 2.6, 0, .12, -.07, .07, '#c8322a@paintedmetal'); return P
def board(L, txt, col):
    """Estate agent's board: two posts, a white panel with a coloured band and a word on both sides."""
    P = Part(); b = lambda v: BV(L, v); [P.box((.07, 1.75, .07), (x, .875, 0), WOOD, b(.008)) for x in (-.62, .62)]; P.box((1.36, .80, .045), (0, 1.28, 0), '#f6f2e8@paintedmetal', b(.01)); P.box((1.36, .16, .05), (0, 1.60, 0), col + '@paintedmetal', b(.01)); P.box((1.0, .05, .05), (0, 1.02, 0), col + '@paintedmetal')
    for s in (1, -1): V, F = letters(txt, .20 if len(txt) > 5 else .34); M = turn(0 if s > 0 else math.pi); q = Part(); q.add([(x, y + 1.21, .028) for x, y in V], F, col + '@plain!', False); P.merge(q, M)
    return P
def raceboard(L):
    """Start board of a street race: chequered panel between two posts, RACE underneath, both sides."""
    P = Part(); b = lambda v: BV(L, v); [P.box((.08, 2.7, .08), (x, 1.35, 0), '#1b1d22@paintedmetal', b(.01)) for x in (-.86, .86)]; P.box((1.7, .58, .05), (0, 1.62, 0), '#f6f2e8@paintedmetal', b(.01))
    for i in range(10):
        for j in range(4): P.box((.17, .17, .056), (-.765 + i * .17, 2.62 - j * .17, 0), ('#1b1d22' if (i + j) % 2 else '#f6f2e8') + '@paintedmetal')
    for s in (1, -1): V, F = letters('RACE', .42); q = Part(); q.add([(x, y + 1.46, .03) for x, y in V], F, '#c8322a@plain!', False); P.merge(q, turn(0 if s > 0 else math.pi))
    return P
def cashkit(L):
    """What makes a delivery van a cash van: armour plates with lettering, a beacon bar, a barred rear and a strong bumper. Van space."""
    P = Part(); b = lambda v: BV(L, v); PL, GO = '#2b3138@paintedmetal', '#d9a93c@paintedmetal'
    for s in (1, -1):
        P.box((.03, 1.02, 2.72), (s * 1.0, 1.62, -1.12), PL, b(.02)); P.box((.036, .05, 2.72), (s * 1.0, 1.16, -1.12), GO); P.box((.036, .05, 2.72), (s * 1.0, 2.08, -1.12), GO)
        if L < 2:
            for z in (-2.36, -1.12, .12): [P.box((.045, .03, .03), (s * 1.0, y, z), '#8e9298@steel') for y in (1.28, 1.96)]
        V, F = letters('STRONGBOX', .40); q = Part(); q.add([(x, y, .0) for x, y in V], F, '#f2c95a@plain!', False); P.merge(q, Matrix.Translation((s * 1.024, 1.42, -1.12)) @ Matrix.Rotation(s * math.pi / 2, 4, 'Y'))
    P.box((1.5, .05, .16), (0, 2.39, .42), '#1b1d22@paintedmetal', b(.01)); [P.cyl(.055, .05, .10, (x, 2.46, .42), '#ffb11f@paintedmetal', 12 if L < 2 else 7) for x in (-.62, .62)]
    P.box((1.72, .16, .12), (0, .46, -2.80), '#1b1d22@paintedmetal', b(.02)); [P.box((.03, .95, .03), (x, 1.62, -2.79), '#8e9298@steel') for x in (-.62, -.36, .36, .62)]
    P.box((.10, .14, .05), (.09, 1.30, -2.79), GO, b(.008)); return P
def moneybag(L):
    """A tied canvas sack with a dollar sign."""
    P = Part(); n = 18 if L < 1 else 10; P.lathe([(0, 0), (.17, .005), (.225, .06), (.235, .15), (.20, .27), (.12, .36), (.055, .40), (.075, .44), (.11, .49), (.07, .47), (0, .455)], (0, 0, 0), '#b79a62@fabric', n, 'y', False)
    P.lathe([(.058, .385), (.072, .395), (.072, .412), (.058, .422)], (0, 0, 0), '#6b4a2a@fabric', n, 'y', False)
    for s in (1, -1): V, F = letters('$', .26); q = Part(); q.add([(x, y, 0) for x, y in V], F, '#1f5a34@plain!', False); P.merge(q, turn(0 if s > 0 else math.pi) @ Matrix.Translation((0, .06, .243)))
    return P
def ball(L):
    """Basketball, 12 cm radius, with its dark seams."""
    P = Part(); P.sphere(.12, (0, 0, 0), '#d8692a@rubber', S(L, 28, 16, 10), S(L, 18, 10, 7)); n = S(L, 40, 20, 12); R = .1205
    c = lambda f: P.tube([f(2 * math.pi * k / n) for k in range(n)], .0026, '#1b1a1c@rubber', S(L, 6, 4, 3), closed=True)
    if L < 2:
        c(lambda a: (R * math.cos(a), 0, R * math.sin(a))); c(lambda a: (0, R * math.cos(a), R * math.sin(a)))
        for s in (1, -1): c(lambda a: (s * (.062 + .030 * math.cos(2 * a)), math.sqrt(max(0, R * R - (.062 + .030 * math.cos(2 * a)) ** 2)) * math.cos(a), math.sqrt(max(0, R * R - (.062 + .030 * math.cos(2 * a)) ** 2)) * math.sin(a)))
    return P
def patka(L):
    """The golden patka: a wound cap with its folds, the knot on top and the tails at the back; about 30 cm, origin in the middle."""
    P = Part(); G1, G2 = '#e8b12c@steel', '#c98f1a@steel'; n = S(L, 40, 22, 12); m = S(L, 16, 9, 6); rows = []
    for j in range(m + 1):
        t = j / m; y = -.10 + .20 * math.sin(t * math.pi / 2); r = .150 * math.cos(t * math.pi / 2) ** .62 + .004; rows.append([Vector((math.sin(a) * r * .92 * (1 + .012 * math.sin(a * 2 + t * 9)), y + .012 * math.sin(a * 3 + t * 14) * (1 - t), math.cos(a) * r * 1.08)) for a in (2 * math.pi * i / n for i in range(n + 1))])
    P.grid(rows, G1)
    for k in range(4 if L < 2 else 2): y = -.095 + k * .035; w = math.cos(math.asin(min(1, (y + .10) / .20))) ** .62; P.tube([(math.sin(a) * .150 * w * .93, y + .020 * math.cos(a + k * .5), math.cos(a) * .150 * w * 1.10) for a in (2 * math.pi * i / n for i in range(n))], (.0085, .011), G2 if k % 2 else G1, S(L, 8, 6, 4), closed=True)
    P.sphere(.044, (0, .118, .030), G1, S(L, 18, 10, 6), S(L, 12, 7, 5)); P.tube([(math.sin(a) * .036, .098, .030 + math.cos(a) * .036) for a in (2 * math.pi * i / 16 for i in range(16))], .010, G2, S(L, 8, 5, 4), closed=True)
    for s in (1, -1): P.tube([(s * .018, -.060, -.155), (s * .034, -.110, -.172), (s * .040, -.170, -.165)], [(.020, .006), (.022, .005), (.026, .004)], G2, S(L, 8, 6, 4), up=(0, 0, 1))
    return P
put('ex.patka', patka); put('ex.ball', ball); put('ex.cashkit', cashkit); put('ex.moneybag', moneybag); put('ex.race', raceboard); put('ex.forsale', lambda L: board(L, 'FOR SALE', '#c8322a')); put('ex.sold', lambda L: board(L, 'SOLD', '#1f7a4a')); put('ex.spray', spray, dict(ao=.8, ao_dist=1.2, rays=20, ground=0)); put('ex.spray.door', spray_door); put('ex.ramp', ramp); put('ex.rail', rail); put('ex.roll', roll); put('ex.stand', stand); [put(f'ex.rock{k}', rock(k)) for k in range(3)]; put('ex.log', log); put('ex.trough', trough); put('ex.cafe', cafe); put('ex.cafe2', lambda L: cafe(L, '#1f6b5a')); put('ex.planter', planter); put('ex.flag', flag, {}); put('ex.sculpture', sculpture, angle=45); put('ex.cart', cart); put('ex.bikerack', bikerack); put('ex.bbq', bbq); put('ex.surf', surf); put('ex.towels', towels); put('ex.castle', castle); put('ex.skip', bins)
pk.save()
