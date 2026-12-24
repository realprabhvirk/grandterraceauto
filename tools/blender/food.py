"""Every dish, drink and packet the shops sell, for the menus and the tables.   bash tools/blender/pack.sh food
Real size in metres, y 0 = table top."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

ONLY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
pk = Pack('_test' if ONLY else 'food')
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
CER, STEEL, PAPER, KRAFT = '#f4f1ea@carpaint', '#c3c7c8@steel', '#f6f2e8@plain', '#b98d5c@plain'
def put(n, fn):
    mid = 'food.' + n
    if ONLY and not any(mid.startswith(o) for o in ONLY): return
    add_model(pk, mid, fn, dict(ao=.75, ao_dist=.05, rays=24, ground=0), angle=40)
def R(s): return random.Random(s)
def ln(L, *f): P = Part(); [g(P, L) for g in f]; return P

def plate(P, L, r=.13, c=CER, rim=None): P.lathe([(r * .55, 0), (r * .62, .004), (r * .95, .016), (r, .019), (r * .97, .021), (r * .62, .009), (0, .008)], slot=[c, c, c, rim or c, c, c], seg=S(L, 44, 22, 12))
def bowl(P, L, r=.095, h=.07, c=CER, band=None): P.lathe([(r * .42, 0), (r * .46, .006), (r * .80, h * .45), (r, h), (r * .965, h), (r * .76, h * .47), (0, h * .16)], slot=[c, c, band or c, c, c, c], seg=S(L, 44, 22, 12))
def soup(P, L, r, y, c): P.cyl(r, r, .002, (0, y, 0), c, S(L, 36, 18, 10))
def cup(P, L, c=CER, fill='#8a5a34@plain', saucer=True):
    if saucer: P.lathe([(.035, 0), (.04, .003), (.072, .012), (.070, .014), (.03, .006), (0, .006)], slot=c, seg=S(L, 40, 20, 10))
    P.lathe([(.024, .008), (.028, .012), (.043, .045), (.046, .068), (.043, .068), (.040, .046), (.020, .016), (0, .016)], slot=c, seg=S(L, 40, 20, 10)); P.cyl(.0435, .0435, .002, (0, .0615, 0), fill, S(L, 36, 18, 10))
    P.tube([(.042, .057, 0), (.062, .057, 0), (.069, .042, 0), (.060, .027, 0), (.038, .027, 0)], (.0045, .006), c, S(L, 10, 6, 4))
def tumbler(P, L, fill, r=.036, h=.125, level=.86, straw=None, foam=None):
    P.lathe([(r * .82, .004), (r * .98, h * level)], slot=fill, seg=S(L, 32, 16, 8)); P.lathe([(r * .82, 0), (r * .86, .002), (r * 1.06, h), (r * 1.02, h)], slot='#cfe3e6@glass', seg=S(L, 32, 16, 8), caps=False)
    if foam: P.lathe([(r * .98, h * level), (r * 1.03, h * .99), (r * .7, h * 1.12), (r * .25, h * 1.24), (0, h * 1.27)], slot=foam, seg=S(L, 28, 14, 8))
    if straw: bar(P, (.004, h * .25, 0), (.024, h * 1.42, .008), .0032, straw, S(L, 9, 6, 4))
def leaf(P, x, y, z, a, s=.03, c='#5b8f3a@plain'): q = move(x, y, z) @ turn(a) @ turn(-.5, 'X'); P.add([q @ Vector(v) for v in ((0, 0, 0), (s * .35, .004, s * .45), (0, .006, s), (-s * .35, .004, s * .45))], [(0, 1, 2, 3), (3, 2, 1, 0)], c, False)
def bread(P, L, w, h, d, at, c='#c98a48@plain', crumb='#f0dcae@plain', m=None):
    x, y, z = at; o = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .62), (w * .42, h * .92), (w * .2, h), (-w * .2, h), (-w * .42, h * .92), (-w / 2, h * .62)]; M = (m or Matrix.Identity(4)) @ move(x, y, z)
    P.prism(o, -d / 2, d / 2, c, 'z', BV(L, .004), m=M); P.prism([(a * .9, .004 + b * .92) for a, b in o], -d / 2 - .0008, d / 2 + .0008, crumb, 'z', m=M)
def tri_sandwich(P, L, at, a, fill):
    M = move(*at) @ turn(a); o = [(-.055, -.04), (.055, -.04), (0, .045)]
    y = 0
    for t, c in [(.013, '#e3bf83@plain')] + fill + [(.013, '#e3bf83@plain')]: k = 1 if c.startswith('#e3') else 1.04; P.prism([(x * k, z * k) for x, z in o], y, y + t, c, 'y', BV(L, .0025), m=M); y += t
def scatter(P, L, n, r, y, fn, seed=3):
    q = R(seed)
    for k in range(S(L, n, n // 2, n // 4)): a, d = q.random() * 6.28, r * math.sqrt(q.random()); fn(math.cos(a) * d, y, math.sin(a) * d, q)
def noodle(P, L, r, y, c, n=16, seed=5):
    q = R(seed)
    for k in range(S(L, n, n // 2, 3)): a, rr, h = q.random() * 6.28, r * (.35 + .55 * q.random()), q.random(); P.tube([(math.cos(a + t * .5) * rr * (1 - .06 * t), y + .004 + h * .010 + .004 * math.sin(t * 2 + k), math.sin(a + t * .5) * rr) for t in range(S(L, 9, 6, 4))], .0028, c, S(L, 6, 4, 3))
def egg(P, L, x, y, z, half=False):
    if half: P.sphere(.021, (x, y, z), '#fbf7ec@plain', S(L, 18, 10, 6), S(L, 8, 5, 3), (1, .8, 1.25), half='bottom'); P.cyl(.0105, .0105, .0025, (x, y - .0005, z), '#ef9a24@carpaint', S(L, 16, 9, 6))
    else: P.lathe([(.040, 0), (.043, .003), (.034, .006), (0, .007)], (x, y, z), '#fbf7ec@carpaint', S(L, 24, 12, 7)); P.sphere(.017, (x + .004, y + .006, z), '#f0a01f@carpaint', S(L, 18, 10, 6), S(L, 8, 5, 3), (1, .62, 1))
def rasher(P, L, x, y, z, a): M = move(x, y, z) @ turn(a); P.grid([[M @ Vector((s * .013, .004 + .005 * math.sin(k * 1.35), -.05 + k * .1 / 11)) for s in (-1, -.35, .35, 1)] for k in range(12)], lambda j, i: '#f0c5a8@plain' if i == 1 else '#a8402f@plain', True, True)
def sausage(P, L, a, b, c='#8a4a2a@carpaint', r=.012): v = Vector(b) - Vector(a); P.tube([Vector(a) + v * t for t in (0, .06, .5, .94, 1)], [r * .45, r * .9, r, r * .9, r * .45], c, S(L, 14, 8, 5), up=(0, 0, 1))
def box_label(P, L, w, h, d, c, stripe, at=(0, 0, 0), a=0): M = move(*at) @ turn(a); P.box((w, h, d), (0, h / 2, 0), c, BV(L, .003), m=M); P.box((w * 1.004, h * .30, d * 1.02), (0, h * .55, 0), stripe, m=M)
def bottle(P, L, prof, c, label, y0, y1, cap): P.lathe(prof, slot=c, seg=S(L, 32, 16, 8)); r = max(p[0] for p in prof) + .0008; P.lathe([(r, y0), (r, y1)], slot=label, seg=S(L, 32, 16, 8), caps=False); t = prof[-1]; P.cyl(t[0] * 1.12, t[0] * 1.08, .016, (0, t[1] - .002, 0), cap, S(L, 20, 10, 6))

def flat_white(L):
    P = Part(); cup(P, L)
    if L < 2:
        for k in range(4): w = .024 - k * .005; P.add([(0, .0645, -.024 + k * .011), (w, .0645, -.008 + k * .009), (w * .5, .0645, .006 + k * .007), (0, .0645, 0 + k * .008), (-w * .5, .0645, .006 + k * .007), (-w, .0645, -.008 + k * .009)], [(5, 4, 3, 2, 1, 0)], '#f3e2c4@plain', False)  # rosetta
    bar(P, (-.055, .017, -.03), (-.045, .019, .045), .0022, STEEL, S(L, 7, 5, 4)); P.sphere(.010, (-.0445, .019, .052), STEEL, S(L, 12, 7, 5), S(L, 6, 4, 3), (.8, .3, 1.3)); return P
def toastie(L):
    P = Part(); plate(P, L); f = [(.004, '#f0b83a@carpaint'), (.008, '#d98a80@plain'), (.004, '#f0b83a@carpaint')]; tri_sandwich(P, L, (-.035, .010, .01), .5, f); tri_sandwich(P, L, (.045, .010, -.01), 2.4, f)
    if L < 2: [bar(P, (-.075 + k * .020, .0462, .035 - k * .008), (-.045 + k * .020, .0462, -.018 - k * .004), .0014, '#8a5224@plain', 4) for k in range(3)]; [leaf(P, .02 + k * .012, .012, .072, k * 1.1, .035) for k in range(6)]
    return P
def breakfast(L):
    P = Part(); plate(P, L, .15); egg(P, L, -.045, .010, .035); egg(P, L, -.075, .011, -.025); rasher(P, L, .02, .010, .05, .4); rasher(P, L, .045, .012, .035, .55); sausage(P, L, (-.01, .021, -.075), (.075, .021, -.055)); sausage(P, L, (-.02, .021, -.048), (.07, .021, -.028))
    bread(P, L, .085, .085, .014, (0, 0, 0), m=move(.092, .012, .0) @ turn(1.2) @ turn(-1.2, 'X')); scatter(P, L, 26, .028, .014, lambda x, y, z, q: P.sphere(.0055, (x + .005, y + q.random() * .008, z - .005), '#c65a22@carpaint', S(L, 8, 5, 4), S(L, 6, 4, 3)))
    for x, z in ((-.10, .035), (-.115, .005)): P.cyl(.017, .019, .014, (x, .012, z), '#cf3a28@carpaint', S(L, 18, 10, 6)); P.cyl(.016, .016, .002, (x, .026, z), '#e8705a@carpaint', S(L, 18, 10, 6))
    return P
def sausage_roll(L):
    P = Part(); plate(P, L, .12)
    for x, z, a in ((-.015, -.022, .35), (.01, .03, .28)):
        M = move(x, .010, z) @ turn(a); n = S(L, 15, 9, 5); P.grid([[M @ Vector((-.072 + .144 * j / n, .026 * math.sin(t) + .001 * (j % 2), .024 * math.cos(t))) for t in [math.pi * i / 8 for i in range(9)]] for j in range(n + 1)], lambda j, i: '#d99a45@plain' if j % 3 else '#b86f28@plain', True, False)
        for s in (-1, 1): P.cyl(.019, .019, .004, (s * .071 - .002, .010, 0), '#9a5a40@plain', S(L, 14, 8, 6), axis='x', m=M)
        if L == 0: [P.sphere(.0013, (-.06 + k * .009, .0268, .004 * ((k * 7) % 5 - 2)), '#f6e8c8@plain', 5, 3, m=M) for k in range(14)]
    P.lathe([(.016, 0), (.020, .016), (.018, .016), (.014, .008), (0, .008)], (.075, .014, .055), CER, S(L, 18, 10, 6)); P.cyl(.017, .017, .002, (.075, .026, .055), '#b3261b@carpaint', S(L, 16, 9, 6)); return P
def pie(L):
    P = Part(); plate(P, L, .12); P.lathe([(.040, 0), (.056, .034), (.060, .036), (.057, .043), (.030, .050), (0, .051)], (0, .009, 0), ['#c98a48@plain', '#b9762f@plain', '#d79a4e@plain', '#dda352@plain', '#e0a85a@plain'], S(L, 36, 18, 9)); n = S(L, 26, 13, 0)
    for k in range(n): a = k / n * 6.283; P.sphere(.0065, (math.cos(a) * .056, .050, math.sin(a) * .056), '#cf8f42@plain', 7, 4)
    if L < 2: [bar(P, (-.012 + k * .012, .0605, -.010), (-.012 + k * .012, .0605, .012), .0016, '#7a4316@plain', 4) for k in range(3)]; P.lathe([(.018, 0), (.012, .005), (0, .009)], (.012, .060, -.022), '#b3261b@carpaint', 14)
    return P
def slice_(L):
    P = Part(); plate(P, L, .11); M = move(0, .010, 0) @ turn(.5); y = 0
    for h, c, k in ((.007, '#cf9244@plain', 1), (.034, '#f7e29a@carpaint', .97), (.007, '#cf9244@plain', 1), (.004, '#fbf8f0@carpaint', 1.0)): P.box((.085 * k, h, .062 * k), (0, y + h / 2, 0), c, BV(L, .002), m=M); y += h
    if L < 2: [P.box((.085, .0012, .0022), (0, y, -.02 + k * .013), '#5a2f1a@plain', m=M) for k in range(4)]
    return P
def rolls(L):
    P = Part(); plate(P, L, .125, '#24282c@carpaint')
    for k, (x, y, z, a) in enumerate(((-.03, .022, -.025, .3), (.0, .022, .005, .2), (.03, .022, .035, .35), (-.005, .044, -.008, .9), (.025, .044, .012, .75))): M = move(x, y, z) @ turn(a); P.tube([M @ Vector((t * .052, 0, 0)) for t in (-1, -.94, 0, .94, 1)], [.007, .0115, .0125, .0115, .007], '#d18b35@plain' if k % 2 else '#c57c2a@plain', S(L, 14, 8, 5), up=(0, 0, 1))
    P.lathe([(.016, 0), (.022, .018), (.020, .018), (0, .010)], (-.075, .014, .05), CER, S(L, 20, 10, 6)); P.cyl(.019, .019, .002, (-.075, .027, .05), '#d6451f@carpaint', S(L, 18, 9, 6)); [leaf(P, .078, .016, -.045 + k * .008, k * 1.3, .03) for k in range(5)] if L < 2 else None; return P
def fried_rice(L):
    P = Part(); bowl(P, L, .095, .06, '#28506b@carpaint', '#f2efe4@carpaint'); P.sphere(.080, (0, .046, 0), '#e9c878@plain', S(L, 30, 15, 8), S(L, 12, 7, 4), (1, .42, 1), half='top')
    scatter(P, L, 90, .072, .0, lambda x, y, z, q: P.box((.009, .003, .003), (x, .048 + .031 * math.sqrt(max(0, 1 - (x * x + z * z) / .0064)), z), q.choice(['#f4dc9a@plain', '#eac36a@plain', '#f7e6b4@plain']), rot=turn(q.random() * 3).to_3x3())); scatter(P, L, 26, .066, 0, lambda x, y, z, q: P.sphere(.0042, (x, .050 + .031 * math.sqrt(max(0, 1 - (x * x + z * z) / .0064)), z), q.choice(['#4f9a3a@carpaint', '#d9642a@plain', '#4f9a3a@carpaint']), 7, 5), 9)
    [P.tube([(-.02 + k * .016, .082, .0), (-.012 + k * .016, .090, .010), (-.004 + k * .016, .086, .020), (-.006 + k * .016, .080, .024)], [.006, .006, .005, .002], '#ee8a5a@carpaint', S(L, 9, 6, 4)) for k in range(3)]; return P
def family_box(L):
    P = Part(); P.prism([(-.07, 0), (.07, 0), (.095, .085), (-.095, .085)], -.055, .055, '#c8281f@plain', 'z', BV(L, .003)); P.box((.176, .003, .098), (0, .084, 0), '#5a2a14@plain')
    q = R(8)
    for k in range(S(L, 34, 18, 9)): a = q.random() * 3; M = move((q.random() - .5) * .14, .090 + q.random() * .012, (q.random() - .5) * .075) @ turn(a) @ turn(.5 * (q.random() - .5) + 1.35, 'X'); P.box((.009, .075, .009), (0, 0, 0), q.choice(['#f0c14e@plain', '#e6ad38@plain']), BV(L, .001), m=M)
    for x, z in ((-.045, .012), (.02, -.012), (.055, .02)): P.sphere(.024, (x, .108, z), '#b96a24@plain', S(L, 14, 8, 6), S(L, 8, 5, 4), (1.25, .8, .9))
    if L < 2: P.cyl(.026, .026, .001, (0, .043, .0555), '#f6d24a@plain', 24, axis='z')
    return P
WATER = [(.027, 0), (.031, .004), (.031, .07), (.028, .085), (.031, .10), (.031, .135), (.026, .160), (.012, .182), (.012, .195)]
def water(L): P = Part(); bottle(P, L, WATER, '#a9d3e6@glass', '#2f6fc0@plain', .100, .134, '#2f6fc0@plain'); return P
def sports(L): P = Part(); bottle(P, L, [(.030, 0), (.034, .005), (.034, .06), (.028, .078), (.034, .096), (.034, .125), (.024, .158), (.015, .170), (.015, .182)], '#f0762a@carpaint', '#1c1d21@plain', .010, .058, '#1c1d21@plain'); P.cyl(.007, .006, .014, (0, .194, 0), '#f0762a@plain', S(L, 14, 8, 5)); return P
def iced_coffee(L): P = Part(); P.box((.062, .125, .062), (0, .0625, 0), '#5a3420@plain', BV(L, .002)); P.prism([(-.031, .125), (.031, .125), (0, .158)], -.031, .031, '#f3e6cf@plain', 'z', BV(L, .001)); P.box((.062, .018, .004), (0, .163, 0), '#f3e6cf@plain'); P.box((.0625, .040, .0625), (0, .060, 0), '#f3e6cf@plain'); [P.sphere(.008, (-.014 + k * .014, .060, .0315), '#4a2616@carpaint', 10, 6, (1, .7, .3)) for k in range(3)] if L < 2 else None; return P
def miso(L): P = Part(); bowl(P, L, .075, .06, '#1c1a1b@carpaint', '#a02a22@carpaint'); soup(P, L, .066, .046, '#c79a58@carpaint'); scatter(P, L, 12, .045, .049, lambda x, y, z, q: P.box((.011, .009, .011), (x, y, z), '#f8f3e2@plain', BV(L, .001), rot=turn(q.random() * 3).to_3x3())); scatter(P, L, 18, .055, .0485, lambda x, y, z, q: P.lathe([(.0025, 0), (.004, 0), (.004, .003), (.0025, .003)], (x, y, z), '#5fa03c@plain', 8, caps=False), 12); return P
def chopsticks(P, L, y, r): [bar(P, (-r * 1.1, y + .004, -.02 + s * .014), (r * 1.25, y + .012, .004 + s * .006), .0026, '#8a2a20@carpaint', S(L, 7, 5, 4)) for s in (0, 1)]
def ramen(L):
    P = Part(); bowl(P, L, .10, .075, '#f3ede0@carpaint', '#b3271e@carpaint'); soup(P, L, .090, .058, '#c9812f@carpaint'); noodle(P, L, .075, .056, '#f3d68a@plain', 26); egg(P, L, -.035, .070, .035, True); egg(P, L, .0, .070, .055, True)
    for k in range(3): P.cyl(.027, .027, .005, (.038 + k * .008, .063 + k * .004, -.012 + k * .022), '#b8674a@plain', S(L, 22, 12, 7)); P.cyl(.012, .012, .0055, (.038 + k * .008, .063 + k * .004, -.012 + k * .022), '#eac0a2@plain', S(L, 14, 8, 6))
    P.prism([(-.022, 0), (.022, 0), (.022, .075), (-.022, .075)], -.0008, .0008, '#17301f@plain', 'z', m=move(-.045, .050, -.055) @ turn(.5) @ turn(-.18, 'X')); scatter(P, L, 22, .04, .068, lambda x, y, z, q: P.lathe([(.0025, 0), (.0045, 0), (.0045, .003), (.0025, .003)], (x - .02, y, z - .02), '#62a83e@plain', 8, caps=False), 4); chopsticks(P, L, .077, .10); return P
def laksa(L):
    P = Part(); bowl(P, L, .10, .075, '#1f5f66@carpaint'); soup(P, L, .090, .058, '#e07a2c@carpaint'); noodle(P, L, .07, .056, '#f7ecd2@plain', 20, 11)
    for k, a in enumerate((.2, 1.4, 2.8)): M = move(math.cos(a) * .04, .066, math.sin(a) * .04) @ turn(a * 2); P.tube([M @ Vector(v) for v in ((-.022, 0, 0), (-.008, .006, .010), (.010, .005, .010), (.020, .0, -.002))], [.0085, .009, .007, .002], '#f08a5c@carpaint', S(L, 10, 6, 4))
    for x, z in ((.03, .045), (-.035, -.035)): P.box((.022, .018, .022), (x, .070, z), '#d9a052@plain', BV(L, .002), rot=turn(x * 9).to_3x3())
    egg(P, L, -.05, .070, .03, True); [leaf(P, .01, .072, -.045, k * 1.2, .035, '#3f8a34@plain') for k in range(5)]; chopsticks(P, L, .077, .10); return P
def milkshake(L): P = Part(); tumbler(P, L, '#f2a3b4@carpaint', .038, .14, .9, '#c8322a@plain', '#fbf6ee@plain'); P.sphere(.010, (0, .188, 0), '#c4182a@carpaint', S(L, 14, 8, 5), S(L, 8, 5, 4)); P.tube([(0, .196, 0), (.004, .208, 0), (.012, .214, .002)], .0009, '#4a6a2a@plain', 4); P.lathe([(.034, 0), (.036, .006), (.012, .010)], slot='#cfe3e6@glass', seg=S(L, 28, 14, 8)); return P
def bun_burger(P, L, at=(0, 0, 0), k=1):
    M = move(*at) @ Matrix.Scale(k, 4); n = S(L, 36, 18, 9); B = lambda prof, c, s=n: P.lathe(prof, slot=c, seg=s, m=M); B([(.044, 0), (.051, .005), (.051, .014), (.047, .018)], '#d39040@plain'); w = S(L, 40, 20, 10)
    P.grid([[M @ Vector((math.cos(a) * r, .019 + (.004 * math.sin(a * 7) if j else 0), math.sin(a) * r)) for a in [i / w * 6.2832 for i in range(w + 1)]] for j, r in enumerate((.03, .060))], '#79b045@plain', True, True); B([(.049, .020), (.054, .026), (.054, .034), (.049, .040)], '#4f2714@plain')
    P.box((.092, .003, .092), (0, .0415, 0), '#f5b52e@carpaint', m=M @ turn(.6)); [P.cyl(.021, .021, .005, (x, .043, z), '#cf3324@carpaint', S(L, 20, 10, 6), m=M) for x, z in ((-.018, .012), (.02, .008), (0, -.022))]; B([(.050, .049), (.053, .055), (.050, .072), (.036, .086), (.016, .093), (0, .094)], '#d9923e@plain')
    if L == 0: q = R(2); [P.sphere(.0021, (math.cos(a) * r, .0935 - r * r * 11, math.sin(a) * r), '#f8ecc8@plain', 6, 4, (1, .6, 1.5), m=M) for a, r in [(q.random() * 6.28, .034 * math.sqrt(q.random())) for _ in range(34)]]
def fries(P, L, x, y, z, n=22, seed=6): q = R(seed); [P.box((.0075, .0075, .062), (0, 0, 0), q.choice(['#f3c552@plain', '#e9b13c@plain', '#f7d374@plain']), BV(L, .001), m=move(x + (q.random() - .5) * .05, y + q.random() * .026, z + (q.random() - .5) * .05) @ turn(q.random() * 3) @ turn((q.random() - .5) * .7, 'X')) for _ in range(S(L, n, n // 2, n // 3))]
def burger(L): P = Part(); plate(P, L, .125); bun_burger(P, L, (-.025, .010, -.01)); fries(P, L, .065, .016, .02); return P
def platter(L): P = Part(); P.box((.30, .012, .20), (0, .006, 0), '#9a6a3c@timber', BV(L, .003)); bun_burger(P, L, (-.085, .012, -.02), .95); fries(P, L, .035, .018, -.045, 30); [P.tube([(.055 + k * .030, .024, .055), (.075 + k * .030, .030, .028), (.085 + k * .030, .026, .0)], [.007, .014, .012], '#a5431c@carpaint', S(L, 12, 7, 5)) for k in range(3)]; P.lathe([(.017, 0), (.022, .02), (.020, .02), (0, .010)], (-.02, .012, .068), STEEL, S(L, 18, 10, 6)); P.cyl(.0195, .0195, .002, (-.02, .0285, .068), '#f7ead0@carpaint', S(L, 18, 9, 6)); return P
def garlic_bread(L):
    P = Part(); P.box((.24, .010, .11), (0, .005, 0), '#a87642@timber', BV(L, .003))
    for k in range(6): M = move(-.082 + k * .032, .012, .004) @ turn(1.35) @ turn(-.5, 'X'); P.box((.066, .044, .015), (0, .018, 0), '#c5843a@plain', BV(L, .006), m=M); P.box((.057, .035, .0157), (0, .019, 0), '#f4d784@plain', BV(L, .003), m=M); [P.sphere(.0016, (-.02 + j * .008, .010 + (j * 5 % 4) * .005, .0084), '#4d8a32@plain', 5, 3, m=M) for j in range(6)] if L == 0 else None
    return P
def pizza_top(P, L, r, y, seed, a0=0, a1=6.2832, n=14):
    q = R(seed)
    for k in range(S(L, n, n * 2 // 3, n // 2)): a, d = a0 + (a1 - a0) * (.08 + .84 * q.random()), r * (.25 + .58 * q.random()); P.cyl(.0125, .0125, .002, (math.sin(a) * d, y, math.cos(a) * d), '#b3301f@carpaint', S(L, 14, 8, 6))
    for k in range(S(L, n, n // 2, 0)): a, d = a0 + (a1 - a0) * (.1 + .8 * q.random()), r * (.2 + .65 * q.random()); leaf(P, math.sin(a) * d, y + .002, math.cos(a) * d, q.random() * 6, .016, '#2f7a34@plain')
def pizza(L):
    P = Part(); P.cyl(.165, .165, .010, (0, 0, 0), '#a87642@timber', S(L, 48, 24, 12)); q = R(4); n = S(L, 56, 28, 14)
    P.grid([[(math.sin(a) * r * (1 + .012 * math.sin(a * 5 + r * 40)), y, math.cos(a) * r * (1 + .012 * math.sin(a * 5 + r * 40))) for a in [i / n * 6.2832 for i in range(n + 1)]] for r, y in ((.146, .010), (.150, .017), (.146, .027), (.134, .027), (.128, .020), (.07, .021), (.001, .021))], lambda j, i: ('#c98236@plain' if (i * 7) % 5 else '#a9621f@plain') if j < 3 else '#d2502a@plain' if j == 3 else ('#f3cf6e@plain' if (i * 3 + j) % 4 else '#eaa94a@plain'), True, False); pizza_top(P, L, .125, .021, 7, n=26); return P
def pizza_slice(L):
    P = Part(); plate(P, L, .12); a = .34; rr = .17; M = move(0, .012, -.085); n = S(L, 10, 6, 4); Q = Part()
    Q.grid([[(math.sin(t) * r, y, math.cos(t) * r) for t in [-a + 2 * a * i / n for i in range(n + 1)]] for r, y in ((.150, .0), (.172, .006), (.168, .016), (.152, .016), (.146, .008), (.08, .009), (.002, .009))], lambda j, i: '#c98236@plain' if j < 3 else '#d2502a@plain' if j == 3 else ('#f3cf6e@plain' if (i + j) % 3 else '#eaa94a@plain'), True, False)
    for s in (-1, 1): Q.add([(0, .009, .002), (math.sin(s * a) * .150, 0, math.cos(a) * .150), (math.sin(s * a) * .146, .008, math.cos(a) * .146)], [(0, 1, 2), (2, 1, 0)], '#e2b25c@plain', False)
    pizza_top(Q, L, .145, .010, 3, -a, a, 6); P.merge(Q, M @ turn(.0)); return P
def orange(P, L, x, y, z, r=.032): P.sphere(r, (x, y, z), '#ef8a1f@plain', S(L, 24, 12, 7), S(L, 14, 8, 5)); P.cyl(.003, .002, .003, (x, y + r - .001, z), '#5a7a2a@plain', 6)
def oj(L): P = Part(); tumbler(P, L, '#f59a1d@carpaint', .035, .12, .9, '#f3ecdc@plain'); orange(P, L, .072, .032, -.01); P.sphere(.032, (.055, .002, .055), '#ef8a1f@plain', S(L, 24, 12, 7), S(L, 8, 5, 4), half='top', rot=turn(.0).to_3x3()); P.lathe([(.031, 0), (.028, .0012), (0, .0012)], (-.068, .0, .035), ['#fdf0cf@plain', '#f7a733@carpaint'], S(L, 24, 12, 7)); return P
def green(L): P = Part(); tumbler(P, L, '#7fb83a@carpaint', .036, .135, .92, '#2f7a44@plain'); [leaf(P, .004, .124, 0, k * .9, .045, '#3f8f3a@plain') for k in range(7)]; P.sphere(.030, (.070, .030, .01), '#8cc63f@carpaint', S(L, 24, 12, 7), S(L, 14, 8, 5), (1, .95, 1)); P.cyl(.0018, .0014, .014, (.070, .056, .01), '#5a3a1a@plain', 5); return P
def acai(L):
    P = Part(); bowl(P, L, .092, .065, '#a9713a@timber'); soup(P, L, .080, .052, '#4a2150@carpaint')
    for k in range(S(L, 7, 7, 4)): P.cyl(.013, .013, .004, (-.050 + k * .013, .055 + k * .001, .040 - abs(k - 3) * .003), '#f8e6a4@plain', S(L, 16, 9, 6), rot=turn(-.35, 'Z').to_3x3())
    scatter(P, L, 16, .024, .057, lambda x, y, z, q: P.sphere(.0062, (x + .035, y, z - .012), '#3a4a86@plain', S(L, 10, 6, 4), S(L, 7, 4, 3))); [P.sphere(.013, (x, .062, z), '#d32a34@carpaint', S(L, 14, 8, 5), S(L, 8, 5, 4), (1, 1.15, 1)) for x, z in ((-.030, -.030), (-.005, -.043), (-.048, -.008))]; scatter(P, L, 40, .03, .055, lambda x, y, z, q: P.box((.006, .003, .004), (x - .005, y, z + .002), q.choice(['#c99148@plain', '#e0b468@plain']), rot=turn(q.random() * 3).to_3x3()), 21); return P
def chips(L):
    P = Part(); n = 9; rows = []
    for j in range(S(L, 13, 8, 5) + 1): t = j / S(L, 13, 8, 5); b = math.sin(math.pi * t) ** .55 * .026; rows.append([(-.062 + .124 * i / n + .0, .012 + t * .165, b * math.sin(math.pi * i / n) + .001) for i in range(n + 1)])
    c = lambda j, i: '#f3ecdc@carpaint' if j in (0, len(rows) - 2) else '#d8281f@carpaint'; M = turn(-.10, 'X'); P.grid([[M @ Vector(p) for p in r] for r in rows], c, True, False); P.grid([[M @ Vector((x, y, -z)) for x, y, z in r] for r in rows], c, True, True)
    if L < 2: P.cyl(.032, .032, .002, (0, .098, .0225), '#f6c927@carpaint', 26, axis='z', m=M); V, F = letters('CRUNCH', .020); P.add([M @ Vector((x, y + .091, .0252)) for x, y in V], F, '#a8161a@plain', False)
    [P.sphere(.020, (x, .006, z), '#f2c14e@plain', S(L, 14, 8, 5), S(L, 6, 4, 3), (1.2, .22, .9), rot=turn(a).to_3x3()) for x, z, a in ((.07, .04, .3), (.045, .06, 1.2), (-.07, .05, 2))]; return P
def choc(L):
    P = Part(); M = turn(.45); P.box((.15, .013, .062), (0, .0075, 0), '#4a2414@carpaint', BV(L, .002), m=M); [P.box((.024, .004, .025), (-.060 + i * .029, .0155, -.0145 + j * .029), '#5a2e1a@carpaint', BV(L, .0025), m=M) for i in range(5) for j in range(2)] if L < 2 else None; P.box((.092, .017, .067), (.036, .0085, 0), '#5b2a86@plain', BV(L, .002), m=M); P.box((.018, .0175, .0675), (-.014, .0088, 0), '#d7dadc@steel', BV(L, .002), m=M); P.box((.050, .001, .022), (.040, .0175, 0), '#f0c63a@plain', m=M); return P
def sandwich(L): P = Part(); P.box((.17, .004, .12), (0, .002, 0), KRAFT, 0); f = [(.005, '#7db24a@plain'), (.006, '#d0392a@carpaint'), (.006, '#e7a59a@plain'), (.004, '#f3c13e@carpaint')]; tri_sandwich(P, L, (-.035, .004, .0), .15, f); tri_sandwich(P, L, (.045, .004, .008), 3.4, f); return P
def fruit(L):
    P = Part(); P.prism([(-.085, 0), (.085, 0), (.10, .055), (-.10, .055)], -.065, .065, '#b9854c@timber', 'z', BV(L, .003)); P.box((.18, .004, .115), (0, .050, 0), '#6a4524@timber'); orange(P, L, -.055, .072, .02); orange(P, L, -.058, .070, -.035, .029)
    for x, z, c in ((.005, .025, '#c4281f@carpaint'), (.008, -.035, '#86b53a@carpaint'), (.062, -.028, '#c4281f@carpaint')): P.lathe([(.008, .002), (.024, .006), (.033, .030), (.026, .056), (.008, .060), (0, .054)], (x, .045, z), c, S(L, 24, 12, 7)); P.tube([(x, .100, z), (x + .003, .114, z + .002)], .0015, '#5a3a1a@plain', 5); leaf(P, x, .106, z, 1.2, .022)
    for k in range(3): P.tube([(.045 + k * .012, .078 + k * .003, .052), (.060 + k * .012, .066 + k * .003, .030), (.082 + k * .008, .070 + k * .003, .008), (.095 + k * .004, .084 + k * .003, -.002)], [.004, .013, .013, .004], '#f3cd3a@plain', S(L, 10, 6, 4))
    return P
def picnic(L):
    P = Part(); n = S(L, 30, 16, 8); P.lathe([(.095, 0), (.115, .07), (.12, .075), (.112, .078), (.10, .02), (0, .016)], slot='#a8743c@timber', seg=n); [P.lathe([(.098 + k * .0046, .008 + k * .015), (.1015 + k * .0046, .015 + k * .015), (.0995 + k * .0046, .022 + k * .015)], slot='#8a5a2a@timber' if k % 2 else '#bb8646@timber', seg=n, caps=False) for k in range(4)] if L < 2 else None
    P.tube([(-.112, .075, 0), (-.10, .150, 0), (0, .195, 0), (.10, .150, 0), (.112, .075, 0)], .006, '#8a5a2a@timber', S(L, 9, 6, 4)); P.sphere(.050, (-.045, .070, .01), '#c98a42@plain', S(L, 20, 10, 6), S(L, 10, 6, 4), (.9, .75, 1.35)); bottle_ = [(.020, .02), (.022, .10), (.010, .13), (.010, .155)]; P.lathe(bottle_, (.045, .02, -.04), '#e6b23a@glass', S(L, 20, 10, 6)); P.cyl(.012, .012, .010, (.045, .172, -.04), '#c8322a@plain', S(L, 12, 7, 5))
    P.prism([(0, 0), (.055, 0), (.052, .035)], -.022, .022, '#f3cf52@plain', 'z', BV(L, .002), m=move(.02, .062, .05) @ turn(-.4)); P.lathe([(.006, 0), (.024, .004), (.030, .026), (.022, .050), (0, .050)], (.07, .055, .025), '#c4281f@carpaint', S(L, 20, 10, 6)); return P
def first_aid(L): P = Part(); P.box((.20, .135, .075), (0, .0675, 0), '#f3f1ec@plain', BV(L, .012), 2 if L == 0 else 1); P.box((.202, .006, .077), (0, .085, 0), '#c7c9c8@paintedmetal'); [P.box(s, (0, .055, .038), '#1f9a5c@plain') for s in ((.058, .020, .002), (.020, .058, .002))]; P.tube([(-.035, .134, 0), (-.033, .160, 0), (.033, .160, 0), (.035, .134, 0)], .006, '#1f9a5c@plain', S(L, 9, 6, 4)); [P.box((.018, .020, .006), (x, .084, .039), STEEL, BV(L, .002)) for x in (-.07, .07)]; return P
def bandage(L):
    P = Part()
    for x, z, a, r in ((-.03, .0, .2, .032), (.045, -.012, -.3, .027)): P.lathe([(.007, -.028), (r, -.028), (r + .001, 0), (r, .028), (.007, .028)], (x, r, z), '#f5efe2@fabric', S(L, 30, 15, 8), 'x', rot=turn(a).to_3x3()); P.lathe([(.007, -.0285), (.010, -.0285), (.010, .0285), (.007, .0285)], (x, r, z), '#d8c7a4@plain', S(L, 14, 8, 5), 'x', caps=False, rot=turn(a).to_3x3())
    P.box((.056, .0012, .075), (-.03, .0008, .050), '#f5efe2@fabric', rot=turn(.2).to_3x3()); P.box((.020, .003, .058), (.05, .002, .048), '#e3b48a@plain', BV(L, .001), rot=turn(.7).to_3x3()); P.box((.018, .0036, .018), (.05, .0022, .048), '#f3e2cc@fabric', rot=turn(.7).to_3x3()); return P
def armour(L):
    """Folded plate carrier for the gun shop shelf and menu."""
    P = Part(); c, d = '#2e3530@fabric', '#1d211e@fabric'; P.prism([(-.17, 0), (.17, 0), (.19, .12), (.17, .27), (.10, .30), (.075, .42), (.045, .42), (.055, .33), (-.055, .33), (-.045, .42), (-.075, .42), (-.10, .30), (-.17, .27), (-.19, .12)], -.035, .035, c, 'z', BV(L, .010), 2 if L == 0 else 1)
    for k in range(S(L, 3, 3, 1)): P.box((.095, .095, .030), (-.108 + k * .108, .085, .046), d, BV(L, .008)); P.box((.095, .030, .034), (-.108 + k * .108, .128, .047), c, BV(L, .005))
    for k in range(4 if L < 2 else 0): P.box((.29, .014, .004), (0, .175 + k * .028, .037), d)
    return P
A = {'flat-white': flat_white, 'toasted-sandwich': toastie, 'big-breakfast': breakfast, 'sausage-roll': sausage_roll, 'meat-pie': pie, 'vanilla-slice': slice_, 'spring-rolls': rolls, 'fried-rice': fried_rice, 'family-box': family_box, 'bottled-water': water, 'sports-drink': sports, 'iced-coffee': iced_coffee, 'miso-soup': miso, 'ramen': ramen, 'laksa': laksa,
     'milkshake': milkshake, 'burger': burger, 'diner-platter': platter, 'garlic-bread': garlic_bread, 'slice': pizza_slice, 'whole-pizza': pizza, 'orange-juice': oj, 'green-smoothie': green, 'acai-bowl': acai, 'chips': chips, 'chocolate-bar': choc, 'sandwich': sandwich, 'seasonal-fruit': fruit, 'farm-sandwich': sandwich, 'picnic-lunch': picnic, 'first-aid-kit': first_aid, 'bandages': bandage, 'armour': armour}
for n, f in A.items(): put(n, f)
pk.save()
