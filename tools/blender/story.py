"""Things the story needs: Big Yahu's robot pigeon, its memory card, the phone in Harmz's hand.   bash tools/blender/pack.sh story
+Z = forward, y 0 = feet. Wings turn about their root (x 0 at the shoulder)."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

ONLY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
pk = Pack('_test' if ONLY else 'story')
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
def put(mid, fn, ao=None, **k):
    if ONLY and not any(mid.startswith(o) for o in ONLY): return
    add_model(pk, mid, fn, ao, **k)

def pigeon(L, gold=False):
    """A pigeon somebody built in a shed: feather-grey shells over a steel frame, one camera eye, an aerial."""
    P = Part(); shell, light, neck, dark, steel = ('#d9a93a@carpaint', '#f0cf73@carpaint', '#b57f1f@carpaint', '#3a2f1c@paintedmetal', '#c9b27a@steel') if gold else ('#7f8b97@paintedmetal', '#a9b3bb@paintedmetal', '#3f7a6c@carpaint', '#2a2e33@paintedmetal', '#b8bec2@steel')
    n = S(L, 20, 12, 7)
    P.tube([(0, .145, -.17), (0, .150, -.12), (0, .165, -.03), (0, .185, .06), (0, .215, .115), (0, .255, .135)], [(.030, .016), (.058, .046), (.082, .076), (.078, .078), (.056, .058), (.040, .042)], shell, n)
    P.tube([(0, .205, .108), (0, .235, .128), (0, .262, .136)], [(.061, .062), (.050, .051), (.044, .046)], neck, n, caps=False)  # green-purple collar
    P.sphere(.046, (0, .290, .148), light, n, S(L, 12, 7, 4), (1, .96, 1.1))
    P.tube([(0, .283, .190), (0, .279, .212), (0, .272, .228)], [(.013, .010), (.009, .007), (.003, .003)], dark, S(L, 8, 5, 4))
    # the camera eye: housing, ring and lens on the right side, a plain painted eye on the left
    P.cyl(.021, .019, .018, (.034, .298, .164), dark, S(L, 16, 9, 6), axis='x'); P.cyl(.014, .014, .003, (.052, .298, .164), '#0c1418@glass', S(L, 14, 8, 5), axis='x')
    P.cyl(.012, .010, .006, (-.040, .298, .164), dark, S(L, 12, 7, 5), axis='x', rot=turn(math.pi).to_3x3())
    if L < 2:
        P.lathe([(.017, 0), (.021, .003), (.017, .006)], (.050, .298, .164), steel, S(L, 16, 9), 'x', caps=False)
        bar(P, (-.012, .330, .140), (-.022, .420, .105), .0022, steel, 5); P.sphere(.006, (-.022, .422, .105), '#c8322a@paintedmetal', 8, 5)  # aerial
        for z, w in ((.055, .080), (-.02, .083), (-.085, .072)):  # panel seams and rivets
            P.tube([(math.sin(a) * (w + .001), .166 + z * .13 + math.cos(a) * (w - .003), z) for a in [k * math.pi * 2 / S(L, 20, 12) for k in range(S(L, 20, 12))]], .0016, dark, 4, closed=True)
    if L == 0:
        for s in (-1, 1):
            for k in range(4): P.sphere(.0035, (s * .072, .185 + .006 * k, .045 - k * .032), steel, 6, 4)
        P.box((.05, .03, .06), (0, .118, -.045), dark, .006); P.box((.012, .006, .02), (.012, .101, -.045), '#4fd08a@paintedmetal'); bar(P, (.022, .118, -.02), (.03, .15, .04), .003, '#c8322a@rubber', 6)  # battery pack with a wire
    for k in range(-2, 3): P.box((.026, .004, .125), (0, 0, -.06), light if k % 2 else shell, BV(L, .0015), m=move(0, .148, -.155) @ turn(k * .16) @ turn(.10, 'X'))  # tail fan
    for s in (-1, 1):  # legs: rod, joint, three toes
        P.tube([(s * .030, .115, -.005), (s * .034, .060, -.018), (s * .034, .012, .004)], .0055, steel, S(L, 7, 5, 4)); P.sphere(.008, (s * .034, .060, -.018), dark, S(L, 8, 5, 4), S(L, 6, 4, 3))
        for a in (-.5, 0, .5): bar(P, (s * .034, .008, .002), (s * .034 + math.sin(a) * .045, .005, .002 + math.cos(a) * .045), .004, dark, S(L, 5, 4, 3))
        bar(P, (s * .034, .008, .002), (s * .034, .005, -.028), .004, dark, S(L, 5, 4, 3))
    return P

def pwing(L, gold=False):
    """Right wing, spread along +x."""
    P = Part(); shell, light, dark, steel = ('#d9a93a@carpaint', '#f0cf73@carpaint', '#3a2f1c@paintedmetal', '#c9b27a@steel') if gold else ('#7f8b97@paintedmetal', '#a9b3bb@paintedmetal', '#2a2e33@paintedmetal', '#b8bec2@steel')
    P.prism([(0, .062), (.10, .070), (.20, .040), (.205, .010), (.10, -.055), (0, -.070)], -.004, .004, shell, 'y', BV(L, .002)); n = S(L, 7, 5, 3)
    for k in range(n):
        t = k / (n - 1); a = .15 + t * 1.25; x, z = .085 + t * .115, -.03 + t * .045; ln = .11 + .085 * t
        P.box((.030 if L == 0 else .042, .003, ln), (0, 0, -ln / 2), (light if k % 2 else shell) if k < n - 2 else dark, BV(L, .001), m=move(x, .001 * (k % 2), z) @ turn(-a))  # blades
    bar(P, (-.01, .004, .045), (.20, .004, .030), .006, steel, S(L, 7, 5, 4))
    if L == 0: [P.sphere(.007, (x, .006, z), dark, 8, 5) for x, z in ((.0, .045), (.10, .038), (.20, .030))]
    return P

def card(L):
    P = Part(); P.prism([(-.10, -.13), (.10, -.13), (.10, .09), (.06, .13), (-.10, .13)], 0, .02, '#1f2f52@plastic' if False else '#1f2f52@paintedmetal', 'y', BV(L, .006)); P.box((.15, .004, .12), (0, .021, -.04), '#f2ead6@plain')
    if L < 2: [P.box((.016, .004, .05), (-.07 + k * .024, .021, .09), '#d9a93a@steel') for k in range(5)]; P.box((.11, .003, .02), (0, .024, -.02), '#c8322a@plain')
    return P

def phone(L):
    """Lies in the hand: screen faces +z, y up."""
    P = Part(); P.box((.074, .150, .009), (0, 0, 0), '#1d1f23@paintedmetal', BV(L, .004), 2 if L == 0 else 1); P.box((.067, .142, .001), (0, 0, .0052), '#0e1a26@glass')
    if L < 2: P.box((.026, .026, .004), (-.018, .053, -.006), '#2b2e33@paintedmetal', BV(L, .001)); [P.cyl(.005, .005, .002, (x, y, -.0095), '#0a0d10@glass', 10, axis='z') for x, y in ((-.024, .059), (-.012, .059), (-.024, .047))]
    return P

put('robot.pigeon', pigeon, dict(ao=.6, ao_dist=.06, rays=24, ground=None), angle=40); put('robot.pigeon.gold', lambda L: pigeon(L, True), dict(ao=.6, ao_dist=.06, rays=24, ground=None), angle=40)
put('robot.wing', pwing, {}, angle=30); put('robot.wing.gold', lambda L: pwing(L, True), {}, angle=30)
put('story.card', card, {}); put('story.phone', phone, {})
pk.save()
