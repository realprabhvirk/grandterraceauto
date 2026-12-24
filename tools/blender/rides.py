"""What the loading pictures show: Harmz's black sports sedan, the quad bike, and the Hoodlands sign and painted walls.
bash tools/blender/pack.sh rides   Front = +z, y 0 = ground."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import cars

ONLY = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
pk = Pack('_test' if ONLY else 'rides')
S = lambda L, a, b=None, c=None: (a, b or max(5, a // 2), c or max(4, a // 3))[L]
BV = lambda L, b: b if L == 0 else 0
want = lambda mid: not ONLY or any(mid.startswith(o) for o in ONLY)
def put(mid, fn, ao=None, **k):
    if want(mid): add_model(pk, mid, fn, dict(ao=.75, ao_dist=.3, rays=20, ground=0) if ao is None else ao, **k)
NO = {}
PAINT, INK, STEEL, RUB, IRON = 'paint@carpaint', '#17191b@paintedmetal', '#b9bfc2@steel', '#1b1c1e@rubber', '#33363a@paintedmetal'
MIR = Matrix.Scale(-1, 4, (1, 0, 0))
def both(P, Q): P.merge(Q); return P.merge(Q, MIR)

# ---- the sedan: the ordinary car builder with other measurements, then the sporty parts -----------------------------
SPORT = dict(L=4.68, W=1.90, wheelBase=2.81, track=1.63, wheelR=.345, wheelW=.265, frontOverhang=.83, clearance=.125, belt=.885, roof=1.395, cabin=[-1.05, .95], roofSpan=[-.75, .28], seat=[-.38, .33, .02], drive='rear')
def saloon():
    C, T, D = cars.CFG['cars'], cars.STYLE, cars.DESIGN; keep = C['sedan'], T['sedan'], D['sedan']
    C['sedan'] = {**keep[0], **SPORT}; T['sedan'] = {**keep[1], 'nose': .185, 'n': 2.9, 'rz': .52, 'bow': .09, 'roofarc': .05, 'cab0': .80, 'roof0': 1.62, 'flare': .022}
    D['sedan'] = dict(name='KURRAWA', trim='RS', plate='HARMZ 62', grille=(.335, .53, .80), intake=(.50, .07, .34), lamp=(.43, .97, (.585, .67), (.74, .82)), fog=(.66, .86, .10, .19), tail=(.40, .985, .66, .85), gate=(.38, .50), step=.44)
    try: lods, _, meta = cars.build('sedan'); B = cars.Body('sedan'); cars.shell(B, 0)
    finally: C['sedan'], T['sedan'], D['sedan'] = keep
    blk = '#121316@carpaint'
    for i, (P, G, head, tail, rev) in enumerate(lods):
        hi = i == 0; P.s = [blk if s.startswith(cars.CHROME) else s for s in P.s]; drop = [s == '#18191b@rubber' for s in P.s]   # no mud flaps
        P.f, P.sm, P.s = ([v for v, d in zip(l, drop) if not d] for l in (P.f, P.sm, P.s))
        for sd in (1, -1):
            cars.patch(P, B, 'f', 0, .040, .50, .84, PAINT, .022, 3 if hi else 1, 4 if hi else 1, sd)                 # the bar between the two grilles
            for a0, a1, y0, y1 in ((.040, .052, .515, .815), (.325, .340, .515, .815), (.040, .340, .800, .822), (.040, .340, .508, .528)): cars.patch(P, B, 'f', a0, a1, y0, y1, '#a4a9ad@steel', .024, 6 if hi else 2, 3 if hi else 1, sd)   # grille frames
            if hi: [cars.patch(P, B, 'f', t, t + .009, .53, .80, '#3c3f43@steel', .019, 1, 4, sd) for t in [.066 + k * .031 for k in range(9)]]; [cars.patch(P, B, 'f', t0, t1, .10, .33, '#0c0d0e@plain', .013, 6, 3, sd) for t0, t1 in ((.02, .46),)]; cars.patch(P, B, 'f', .60, .915, .085, .37, '#0c0d0e@plain', .010, 6, 4, sd); cars.patch(P, B, 'f', .60, .615, .07, .39, PAINT, .030, 1, 4, sd); cars.patch(P, B, 'f', .60, .90, .20, .222, PAINT, .026, 6, 1, sd)
            cars.patch(P, B, 'f', 0, .86, .0, .05, blk, .048, 14 if hi else 4, 1, sd)                                 # splitter
            cars.patch(P, B, 'r', 0, .74, .04, .24, blk, .020, 12 if hi else 4, 3 if hi else 1, sd)                   # diffuser
            q = Part(); q.grid([[B.side(lerp(B.axles[0] - B.ra - .03, B.axles[1] + B.ra + .03, k / 8), B.yb + y, o) for k in range(9)] for y, o in ((-.012, .0), (-.012, .050), (.022, .046), (.030, .0))], blk, flip=False); P.merge(q, None if sd > 0 else MIR)
            if not hi: continue
            z = B.axles[0] - B.ra - .13; q = Part()                                                                    # gill behind the front wheel
            q.grid([[B.side(z + dz, B.belt - .27 + dy, .006) for dz in (-.085, .0, .055)] for dy in (-.045, .045)], blk + '!', flip=False); q.grid([[B.side(z + dz, B.belt - .27 + dy, .011) for dz in (-.080, .0, .045)] for dy in (-.008, .008)], STEEL + '!', flip=False); P.merge(q, None if sd > 0 else MIR)
            for u in (.24, .52):                                                                                      # halo rings, part of the lamp
                a, b = .43, .97; t = lerp(a, b, u); y = lerp(lerp(.585, .67, u), lerp(.74, .82, u), .56); p = B.wall('f', t, y); cars.onface(head, B, 'f', p.x * sd, p.y, [(.052, .026), (.052, .031), (.044, .031), (.044, .026)], 'lens@glass', .0, 22)
            for x in (.44, .56):                                                                                       # four pipes
                P.lathe([(.040, 0), (.047, .012), (.047, .15), (.040, .15), (.037, .03)], (sd * x, B.yb + .125, B.zr + .165), '#4b4e52@steel', 18, 'z', caps=False, rot=Matrix.Rotation(math.pi, 3, 'X')); P.lathe([(.038, .05), (0, .05)], (sd * x, B.yb + .125, B.zr + .165), '#0b0b0c@plain', 14, 'z', caps=False, rot=Matrix.Rotation(math.pi, 3, 'X'))
            # bonnet: two long bulges either side of the middle
            ln = [cars.deckpt(B, sd * lerp(.30, .24, k / 10), lerp(B.cab1 + .20, B.zcf - .06, k / 10)) for k in range(11)]; rows = [[p + Vector((sd * dx, dy * math.sin(math.pi * min(1, .12 + k / 10 * .88)) ** .5, 0)) for k, (p, _) in enumerate(ln)] for dx, dy in ((-.075, -.002), (-.045, .014), (.0, .020), (.045, .014), (.075, -.002))]
            q = Part(); q.grid(rows, PAINT + '!', flip=sd > 0); a, b, c = (Vector(q.v[k]) for k in q.f[8][:3])
            if (b - a).cross(c - a).y < 0: q.f = [f[::-1] for f in q.f]
            P.merge(q)
        if not hi: p_ = cars.deckpt(B, 0, B.cab0 + .10, -.03)[0]; tail.box((.30, .016, .012), (0, p_.y + .002, p_.z - .015), 'lens@glass')   # high stop lamp at a distance too
        zt = B.zr + .15; pts = [cars.deckpt(B, x, zt + .05 * abs(x / .7) ** 2, .010)[0] for x in [lerp(-.74, .74, k / 12) for k in range(13)]]                  # lip on the boot
        q = Part(); q.grid([[p + Vector((0, dy, dz)) for p in pts] for dy, dz in ((-.006, .13), (.030, .0), (.034, -.045), (.010, -.050), (-.006, .0))], blk, flip=False); a, b, c = (Vector(q.v[k]) for k in q.f[6][:3])
        if (b - a).cross(c - a).y < 0: q.f = [f[::-1] for f in q.f]
        P.merge(q)
    return lods, meta
if want('ride.saloon'):
    lods, meta = saloon()
    for name, k in (('body', 0), ('glass', 1), ('head', 2), ('tail', 3), ('rev', 4)): pk.add(f'ride.saloon.{name}', [bake(l[k], angle=32 if k == 0 else 50, ao=.95 if k == 0 else None, ao_dist=.55, rays=36 if i == 0 else 20, ground=0.0) for i, l in enumerate(lods)], meta if k == 0 else None)

# ---- the limousine that waits in Dubai: long, upright, two colours, cream inside ---------------------------------------------------------
ROYALE = dict(L=5.62, W=1.98, wheelBase=3.42, track=1.68, wheelR=.39, wheelW=.255, frontOverhang=.90, clearance=.17, belt=1.05, roof=1.61, cabin=[-1.45, 1.10], roofSpan=[-1.05, .42], seat=[-.40, .50, .10], drive='rear')
def royale():
    C, T, D = cars.CFG['cars'], cars.STYLE, cars.DESIGN; keep = C['sedan'], T['sedan'], D['sedan']
    C['sedan'] = {**keep[0], **ROYALE}; T['sedan'] = {**keep[1], 'nose': .075, 'tail': .10, 'n': 4.6, 'nr': 3.6, 'rz': .30, 'rr': .46, 'bow': .05, 'roofarc': .05, 'cab0': 1.02, 'roof0': 1.86, 'cab1': 1.14, 'roof1': .46, 'flare': .012, 'tumble': .14}
    D['sedan'] = dict(name='MONARCH', trim='V12', plate='DXB 1', grille=(.40, .34, .90), intake=(.50, .07, .20), lamp=(.52, .97, (.60, .63), (.80, .82)), fog=(.66, .86, .10, .20), tail=(.56, .985, .60, .84), gate=(.50, .46), step=.36)
    try: lods, _, meta = cars.build('sedan'); B = cars.Body('sedan'); cars.shell(B, 0)
    finally: C['sedan'], T['sedan'], D['sedan'] = keep
    for i, (P, G, head, tail, rev) in enumerate(lods):
        hi = i == 0; P.s = [s.replace('#3a3c40@fabric', '#e8dcc4@fabric').replace('#6f6e6b@fabric', '#f4ecda@fabric').replace('#4a4b4f@fabric', '#d9c8a8@fabric') for s in P.s]; out = []
        for f, s in zip(P.f, P.s):   # second colour on everything that looks at the sky: bonnet, roof, boot lid
            if s.startswith(PAINT): v = [Vector(P.v[k]) for k in f]; n = sum((v[k].cross(v[(k + 1) % len(v)]) for k in range(len(v))), Vector((0, 0, 0))); up = n.length > 1e-9 and n.normalized().y > .52 and min(q.y for q in v) > B.belt - .16; s = 'paintb@carpaint' if up else s
            out.append(s)
        P.s = out
        for sd in (1, -1):
            if hi: [cars.patch(P, B, 'f', t, t + .010, .36, .885, cars.CHROME, .030, 1, 5, sd) for t in [.012 + k * .026 for k in range(15)]]
            for a0, a1, y0, y1 in ((0, .41, .885, .925), (0, .41, .325, .355), (.395, .412, .33, .92)): cars.patch(P, B, 'f', a0, a1, y0, y1, cars.CHROME, .040, 8 if hi else 2, 4 if hi else 1, sd)
            q = Part(); zz = [lerp(B.axles[0] - B.ra - .02, B.axles[1] + B.ra + .02, k / 10) for k in range(11)]; q.grid([[B.side(z, B.yb + y, o) for z in zz] for y, o in ((.105, .004), (.105, .020), (.135, .020), (.135, .004))], cars.CHROME, flip=False); P.merge(q, None if sd > 0 else MIR)      # chrome along the sill
            q = Part(); zz = [lerp(B.zcf - .02, B.zcr + .02, k / 24) for k in range(25)]; q.grid([[B.side(z, min(B.belt - .055, B.ysh(z) - .05) + dy, o) for z in zz] for dy, o in ((-.006, .002), (0, .010), (.006, .002))], '#d8a742@steel', flip=False); P.merge(q, None if sd > 0 else MIR)                # gold coachline
        if hi: p = cars.deckpt(B, 0, B.zcf + .10, .0)[0]; P.prism([(p.z + .06, p.y - .005), (p.z - .10, p.y + .105), (p.z - .13, p.y + .10), (p.z - .06, p.y - .005)], -.012, .012, '#d8a742@steel', 'x', .004)
        else: p = cars.deckpt(B, 0, B.cab0 + .10, -.03)[0]; tail.box((.30, .016, .012), (0, p.y + .002, p.z - .015), 'lens@glass')   # high stop lamp at a distance too
    return lods, meta
if want('ride.royale'):
    lods, meta = royale()
    for name, k in (('body', 0), ('glass', 1), ('head', 2), ('tail', 3), ('rev', 4)): pk.add(f'ride.royale.{name}', [bake(l[k], angle=32 if k == 0 else 50, ao=.95 if k == 0 else None, ao_dist=.55, rays=36 if i == 0 else 20, ground=0.0) for i, l in enumerate(lods)], meta if k == 0 else None)

# ---- quad bike ------------------------------------------------------------------------------------------------------
FA, RA, FT, RT, FR, RR = .62, -.60, .45, .43, .27, .28   # axles, half tracks, wheel radii (vehicleTypes.js uses the same numbers)
def coil(P, a, b, r, w, turns, slot, seg):
    A, B = Vector(a), Vector(b); d = (B - A); x = d.normalized().orthogonal().normalized(); y = d.normalized().cross(x); n = int(turns * 9)
    P.tube([A + d * (k / n) + (x * math.cos(k / 9 * 2 * math.pi) + y * math.sin(k / 9 * 2 * math.pi)) * r for k in range(n + 1)], w, slot, seg)
def sheet(P, rows, top, under, t=.012):
    """A moulded plastic panel with thickness: rows of points, seen from the side the normals of `top` face."""
    n = [[None] * len(r) for r in rows]
    for j, r in enumerate(rows):
        for i, p in enumerate(r):
            u = Vector(r[min(i + 1, len(r) - 1)]) - Vector(r[max(i - 1, 0)]); v = Vector(rows[min(j + 1, len(rows) - 1)][i]) - Vector(rows[max(j - 1, 0)][i]); n[j][i] = u.cross(v).normalized()
    low = [[tuple(Vector(p) - n[j][i] * t) for i, p in enumerate(r)] for j, r in enumerate(rows)]
    P.grid(rows, top, True); P.grid(low, under, True, True)
    ring = lambda R: [q for q in R[0]] + [r[-1] for r in R[1:]] + list(reversed(R[-1][:-1])) + [r[0] for r in reversed(R[1:-1])]
    a, b = ring(rows), ring(low); P.grid([b + b[:1], a + a[:1]], top, False)
def quad(L):
    P = Part(); hi = L == 0; b = lambda v: BV(L, v); H = Part()
    # frame, engine, tank
    H.tube([(.13, .30, -.42), (.15, .27, .0), (.13, .30, .46), (.10, .52, .60), (.09, .72, .34), (.10, .66, -.05), (.12, .62, -.55)], .018, IRON, S(L, 8, 6, 4)); H.tube([(.13, .30, -.42), (.12, .50, -.40), (.11, .62, -.36)], .016, IRON, S(L, 8, 5, 4))
    both(P, H); H = Part()
    P.box((.26, .22, .34), (0, .37, .02), '#4a4d51@steel', b(.03), 2 if hi else 1); P.cyl(.095, .085, .20, (0, .46, .06), '#5a5e62@steel', S(L, 18, 10, 6), rot=turn(.25, 'X').to_3x3()); P.lathe([(.10, -.17), (.115, -.15), (.115, .15), (.10, .17)], (0, .35, -.03), IRON, S(L, 20, 10, 6), 'x')
    if hi:
        for k in range(6): P.cyl(.108, .108, .010, (0, .49 + k * .026, .068 + k * .006), '#63686c@steel', 18, rot=turn(.25, 'X').to_3x3())
        P.lathe([(.085, 0), (.085, .012), (.06, .02), (0, .02)], (.17, .35, -.03), '#8d9296@steel', 18, 'x', caps=False); P.tube([(.10, .56, .12), (.12, .50, .24), (.10, .36, .27), (.17, .30, .10), (.19, .36, -.20), (.18, .52, -.44)], .021, '#7d8286@steel', 9)
    P.lathe([(.035, 0), (.055, .03), (.058, .30), (.045, .36), (.022, .38)], (.18, .53, -.46), '#9aa0a4@steel', S(L, 16, 9, 6), 'z', rot=(turn(math.pi) @ turn(-.12, 'X')).to_3x3())
    # rear swing arm, axle, chain guard, shock
    H.box((.045, .055, .50), (.10, .30, -.38), IRON, b(.012)); both(P, H); H = Part(); bar(P, (-RT + .10, RR, RA), (RT - .10, RR, RA), .022, '#8d9296@steel', S(L, 10, 6, 4)); P.cyl(.085, .085, .012, (-.045, RR, RA), '#6b7074@steel', S(L, 20, 10, 6), 'x'); P.box((.014, .05, .42), (-.052, .345, -.40), INK, b(.004))
    bar(P, (0, .34, -.42), (0, .60, -.24), .020, '#8d9296@steel', S(L, 8, 6, 4)); (coil(P, (0, .38, -.392), (0, .58, -.254), .044, .009, 6, 'spring@paintedmetal', 6 if hi else 4) if L < 2 else bar(P, (0, .38, -.392), (0, .58, -.254), .045, 'spring@paintedmetal', 5))
    # front A-arms, shocks, hubs, steering
    n = S(L, 7, 5, 4); H.tube([(.12, .28, FA - .17), (FT - .12, .235, FA), (.12, .28, FA + .13)], .014, IRON, n); H.tube([(.11, .41, FA - .13), (FT - .13, .33, FA), (.11, .41, FA + .09)], .012, IRON, n); H.box((.05, .16, .06), (FT - .115, .28, FA), '#5a5e62@steel', b(.012)); H.cyl(.05, .05, .08, (FT - .13, FR, FA), '#5a5e62@steel', S(L, 14, 8, 5), 'x')
    bar(H, (.13, .66, FA - .08), (FT - .19, .27, FA + .01), .014, '#8d9296@steel', n); (coil(H, (.145, .64, FA - .075), (FT - .20, .36, FA - .01), .034, .008, 7, 'spring@paintedmetal', 6 if hi else 4) if L < 2 else bar(H, (.145, .64, FA - .075), (FT - .20, .36, FA - .01), .036, 'spring@paintedmetal', 5)); bar(H, (.06, .34, FA - .10), (FT - .13, .29, FA - .07), .008, STEEL, n)
    both(P, H); H = Part()
    # saddle, tank cover, nose
    P.tube([(0, .70, .16), (0, .725, .02), (0, .735, -.20), (0, .745, -.45), (0, .775, -.66), (0, .775, -.74)], [(.075, .050), (.105, .062), (.125, .062), (.135, .060), (.120, .050), (.08, .02)], '#202226@fabric', S(L, 18, 10, 6)); P.tube([(0, .66, -.68), (0, .665, -.40), (0, .655, -.1)], [(.125, .05), (.13, .06), (.11, .06)], INK, S(L, 12, 8, 5))
    P.tube([(0, .70, .10), (0, .755, .22), (0, .775, .36), (0, .735, .55), (0, .665, .76), (0, .60, .93), (0, .575, .99)], [(.085, .060), (.135, .090), (.150, .095), (.150, .085), (.125, .070), (.075, .045), (.02, .015)], PAINT, S(L, 22, 12, 7)); P.cyl(.045, .042, .025, (0, .845, .27), INK, S(L, 16, 9, 6))
    m = (0, 1) if L == 2 else (0, .2, .4, .6, .8, 1)
    # front mudguards: from the nose, over the wheel, down behind it, running to a point at the front
    n = S(L, 12, 7, 4); rows = []
    for k in range(n + 1):
        a = lerp(-.74, .80, k / n); r = .385 + .035 * math.exp(-((a + .1) / .5) ** 2); z = FA - math.sin(a) * r; y = FR + .02 + math.cos(a) * r; f = smooth(-.74, -.02, a); wo = lerp(.17, .59, f) - .10 * smooth(.35, .80, a); wi = lerp(.08, .13, f); rows.append([(lerp(wi, wo, u), y + (.075 * (1 - u) ** 1.6 if a < .5 else .075 * (1 - u) ** 1.6 * (1 - (a - .5))) - .022 * u ** 6 - (.02 * (1 - f)), z + (.12 * (1 - u) * (1 - f))) for u in m])
    sheet(H, [r[::-1] for r in rows][::-1], PAINT, INK)
    # tail: two winged panels rising to a point behind the saddle
    n = S(L, 10, 6, 3); rows = []
    for k in range(n + 1):
        t = k / n; z = lerp(-.20, -.98, t); y = lerp(.665, .765, smooth(0, 1, t)) + .035 * math.sin(math.pi * t); wo = lerp(.17, .55, smooth(0, .42, t)) * (1 - .55 * smooth(.62, 1, t)); rows.append([(lerp(.09 * (1 - .6 * t), wo, u), y - .045 * u ** 3 + .015 * math.sin(math.pi * u), z) for u in m])
    sheet(H, [r[::-1] for r in rows][::-1], PAINT, INK); both(P, H); H = Part(); P.box((.20, .035, .10), (0, .755, -.90), INK, b(.012))
    # handlebars, grips, levers, clocks
    P.tube([(-.41, .955, .20), (-.24, .965, .285), (-.10, .90, .32), (.10, .90, .32), (.24, .965, .285), (.41, .955, .20)], .013, IRON, S(L, 9, 6, 4)); bar(P, (-.15, .925, .312), (.15, .925, .312), .009, IRON, S(L, 7, 5, 4)); bar(P, (0, .72, .40), (0, .90, .32), .022, IRON, S(L, 9, 6, 4)); P.box((.17, .035, .075), (0, .935, .33), INK, b(.012), rot=turn(-.35, 'X').to_3x3()); P.box((.12, .006, .05), (0, .955, .325), '#2b4652@glass', 0, rot=turn(-.35, 'X').to_3x3())
    bar(H, (.29, .9645, .262), (.415, .9545, .197), .0205, RUB, S(L, 10, 7, 5)); H.cyl(.027, .027, .008, (.284, .965, .264), RUB, S(L, 12, 7, 5), 'x')
    if hi: H.tube([(.27, .955, .290), (.33, .945, .300), (.42, .938, .252)], .006, STEEL, 6); H.box((.035, .032, .04), (.262, .965, .278), INK, .006); H.tube([(.25, .955, .29), (.17, .87, .42), (.10, .74, .46)], .006, INK, 5)
    # bumper, pegs and heel guards
    P.tube([(-.10, .30, .80), (-.13, .36, 1.00), (-.13, .54, 1.02), (.13, .54, 1.02), (.13, .36, 1.00), (.10, .30, .80)], .015, IRON, S(L, 9, 6, 4)); P.tube([(-.13, .45, 1.015), (.13, .45, 1.015)], .011, IRON, S(L, 7, 5, 4)); H.tube([(.12, .29, .74), (.12, .30, .92), (.115, .33, .99)], .015, IRON, S(L, 7, 5, 4)); bx(P, -.12, .12, .235, .25, .30, .92, '#8d9296@steel', b(.004))
    H.tube([(.14, .28, .22), (.40, .245, .24), (.43, .245, .10), (.43, .245, -.20), (.40, .27, -.28), (.13, .32, -.30)], .014, IRON, S(L, 8, 5, 4)); H.box((.12, .022, .07), (.33, .258, .03), STEEL, b(.004)); bx(H, .19, .42, .225, .235, -.26, .20, '#25272a@rubber')
    if hi: [H.box((.10, .012, .008), (.33, .273, .008 + k * .014), INK) for k in range(4)]; H.box((.10, .06, .012), (.285, .62, .845), INK, .01, rot=turn(.5).to_3x3())
    both(P, H); return P.merge(quad_lampbed(L))
def quad_lampbed(L):
    P = Part()
    for s in (-1, 1): M = at(s * .235, .655, .885) @ turn(s * .42) @ turn(s * -.22, 'Z'); P.sphere(1, (0, 0, 0), INK, S(L, 16, 9, 6), S(L, 9, 6, 4), (.104, .056, .060), m=M); P.tube([(s * .10, .60, .78), (s * .20, .64, .86)], .03, INK, S(L, 8, 5, 4))
    return P
def quad_head(L):
    P = Part()
    for s in (-1, 1): M = at(s * .235, .655, .905) @ turn(s * .42) @ turn(s * -.22, 'Z'); P.sphere(1, (0, 0, 0), 'lens@glass', S(L, 16, 9, 6), S(L, 9, 6, 4), (.090, .042, .060), m=M)
    return P
def quad_tail(L): P = Part(); P.box((.17, .032, .014), (0, .758, -.952), 'lens@glass', BV(L, .006)); return P
put('ride.quad', quad, angle=40); put('ride.quad.head', quad_head, NO, angle=50); put('ride.quad.tail', quad_tail, NO)
def quad_wheel(L):
    """Unit wheel (radius 1, width 1 along x, rim face on +x): fat knobbly tyre on a small dished rim."""
    P = Part(); n = (32, 14, 9)[L]; lat = lambda prof, slot, m=n: P.lathe(prof, slot=slot, seg=m, axis='x', caps=False)
    lat([(.50, -.42), (.60, -.49), (.78, -.50), (.90, -.44), (.945, -.30), (.95, 0), (.945, .30), (.90, .44), (.78, .50), (.60, .49), (.50, .42)], '#232325@rubber')
    if L < 2:
        N = 20 if L == 0 else 12
        for k in range(N):
            R = turn(2 * math.pi * k / N, 'X'); h = turn(2 * math.pi * (k + .5) / N, 'X')
            for s in (-1, 1): P.box((.20, .10, .13), (s * .30, .955, 0), '#1d1d1f@rubber', .012 if L == 0 else 0, m=R @ turn(s * .25)); P.box((.09, .16, .11), (s * .455, .865, 0), '#1d1d1f@rubber', 0, m=h @ turn(s * .55, 'Z'))
            P.box((.24, .09, .10), (0, .955, 0), '#1d1d1f@rubber', .012 if L == 0 else 0, m=h)
    lat([(.50, -.42), (.54, -.45), (.50, .30), (.54, .46), (.58, .47), (.55, .40), (.44, .16), (.22, .10), (.20, .22), (0, .22)], 'rim@steel', n)
    if L == 0:
        for k in range(4): a = 2 * math.pi * (k + .5) / 4; P.cyl(.035, .03, .07, (.11, .31 * math.cos(a), .31 * math.sin(a)), '#8d9296@steel', 6, 'x'); a += .78; P.cyl(.06, .06, .012, (.135, .35 * math.cos(a), .35 * math.sin(a)), '#0e0f11@plain', 12, 'x')
    return P
if want('wheel.quad'): pk.add('wheel.quad', [bake(quad_wheel(l), angle=34, ao=.9, ao_dist=.35, rays=24) for l in (0, 1)])
# ---- sports bike: axles z +.72 / -.70, tyres r .305 / .315, bars y .93, saddle y .80 ------------------------------------
MF, MR, MO = .72, -.70, (0, .93, .46)      # front / rear axle, steering head (the fork turns about it)
def moto(L):
    P = Part(); hi = L == 0; b = lambda v: BV(L, v); n = S(L, 20, 12, 7); PB = 'paintb@carpaint'
    # engine: cases, leaning cylinders with fins, clutch cover, radiator
    P.box((.27, .20, .36), (0, .36, .0), '#3c3f43@steel', b(.035), 2 if hi else 1); P.box((.25, .22, .17), (0, .52, .11), '#55595d@steel', b(.02), rot=turn(-.42, 'X').to_3x3()); P.box((.27, .07, .20), (0, .63, .155), '#26282b@paintedmetal', b(.02), rot=turn(-.42, 'X').to_3x3())
    if hi: [P.box((.275, .008, .185), (0, .455 + k * .022, .078 + k * .010), '#6c7175@steel', 0, rot=turn(-.42, 'X').to_3x3()) for k in range(7)]
    for s in (-1, 1): P.lathe([(.095, 0), (.095, .018), (.07, .03), (0, .032)], (s * .135, .355, -.02), '#8d9296@steel', S(L, 22, 12, 7), 'x', rot=None if s > 0 else turn(math.pi).to_3x3(), caps=False)
    P.box((.30, .24, .03), (0, .50, .335), '#1c1e20@corrugated', b(.006), rot=turn(-.18, 'X').to_3x3())
    # twin spar frame, swing arm, shock, chain
    H = Part(); H.tube([(.045, .86, .44), (.125, .74, .24), (.145, .60, .0), (.135, .44, -.20), (.12, .32, -.26)], [(.020, .042), (.022, .055), (.022, .055), (.020, .045), (.02, .03)], '#9aa0a4@steel', S(L, 10, 6, 5)); H.tube([(.11, .36, -.22), (.115, .345, -.46), (.105, .315, MR)], [(.018, .045), (.016, .038), (.014, .026)], '#9aa0a4@steel', S(L, 10, 6, 5)); H.tube([(.09, .62, -.12), (.085, .74, -.34), (.05, .86, -.62)], .013, IRON, S(L, 7, 5, 4))
    H.box((.075, .02, .035), (.185, .33, -.24), STEEL, b(.004)); H.tube([(.13, .42, -.20), (.15, .345, -.235)], .011, IRON, 5); both(P, H)
    bar(P, (0, .36, -.34), (0, .62, -.20), .017, '#8d9296@steel', S(L, 8, 5, 4)); (coil(P, (0, .40, -.318), (0, .59, -.216), .038, .008, 6, '#e2b33a@paintedmetal', 6) if hi else bar(P, (0, .40, -.318), (0, .59, -.216), .038, '#e2b33a@paintedmetal', S(L, 8, 6, 4)))
    if L < 2: P.tube([(-.115, .35, -.10), (-.115, .375, -.40), (-.112, .37, MR), (-.112, .26, MR), (-.115, .30, -.35), (-.115, .30, -.10)], (.006, .010), '#3a3d40@steel', 5, closed=True); P.lathe([(.055, -.004), (.115, -.004), (.115, .004), (.055, .004)], (-.112, .315, MR), '#b8bcc0@steel', S(L, 24, 12), 'x', caps=False)
    # exhaust: headers under the engine, a short can on the right
    P.tube([(.07, .47, .22), (.08, .30, .27), (.06, .205, .12), (.03, .20, -.16), (-.10, .27, -.30), (-.155, .36, -.42)], .024, '#9b8f7a@steel', S(L, 9, 6, 4)); P.lathe([(.030, 0), (.052, .03), (.056, .07), (.056, .30), (.044, .345), (.030, .35)], (-.165, .385, -.44), '#4a4d51@steel', S(L, 20, 11, 7), 'z', rot=(turn(math.pi) @ turn(-.32, 'X') @ turn(.06)).to_3x3()); 
    # tank, saddle, tail
    P.tube([(0, .755, -.10), (0, .835, .02), (0, .875, .16), (0, .870, .30), (0, .815, .43)], [(.075, .045), (.130, .085), (.150, .105), (.145, .095), (.085, .055)], PAINT, S(L, 24, 14, 8)); P.cyl(.032, .032, .010, (0, .977, .20), '#1d1f22@steel', S(L, 16, 9, 6))
    P.tube([(0, .775, -.06), (0, .785, -.16), (0, .795, -.30), (0, .835, -.42)], [(.07, .030), (.115, .040), (.125, .040), (.105, .030)], '#17181a@fabric', S(L, 18, 10, 6))
    P.tube([(0, .800, -.36), (0, .870, -.48), (0, .915, -.66), (0, .955, -.86)], [(.125, .060), (.118, .058), (.085, .042), (.030, .014)], PAINT, S(L, 18, 10, 6)); P.tube([(0, .905, -.46), (0, .945, -.58), (0, .965, -.70)], [(.085, .020), (.075, .020), (.04, .010)], '#17181a@fabric', S(L, 14, 8, 5))
    # fairing: a shell from the nose back to the engine, painted above, dark below; belly pan
    m = S(L, 16, 9, 5); rows = []
    for k in range(m + 1):
        t = k / m; z = lerp(.93, .06, t ** 1.15); w = .035 + .185 * smooth(0, .42, t) - .03 * smooth(.7, 1, t); yt = lerp(.845, .955, smooth(0, .30, t)) - .20 * smooth(.38, 1, t); yb = lerp(.765, .36, smooth(.08, .78, t))
        rows.append([(max(.002, w * math.sin(u * math.pi * .5) ** .8 * (1 if u < .72 else 1 - .22 * (u - .72) / .28)), lerp(yt, yb, u ** 1.25), z - .05 * u * (1 - t)) for u in [j / 9 for j in range(10)]])
    H = Part(); H.grid(rows, lambda j, i: PAINT if i < 5 else PB if i < 7 else '#17181a@carpaint', True, True); H.grid(rows, INK, True, False); vent = Part()
    if L < 2: H.box((.012, .05, .16), (.196, .60, .33), INK, b(.004), rot=turn(-.35, 'X').to_3x3())
    both(P, H); P.prism([(-.02, .16), (.34, .16), (.42, .28), (.30, .36), (-.24, .33), (-.26, .24)], -.135, .135, '#17181a@carpaint', 'x', b(.03))
    # mirrors on stalks, clocks, number plate holder, rear hugger, stand
    H = Part(); H.tube([(.09, .93, .62), (.20, 1.03, .60), (.27, 1.06, .56)], .009, INK, S(L, 7, 5, 4)); H.sphere(1, (.305, 1.07, .55), INK, S(L, 14, 8, 6), S(L, 8, 5, 4), (.052, .034, .022)); both(P, H); P.box((.15, .07, .03), (0, .955, .52), INK, b(.01), rot=turn(-.6, 'X').to_3x3())
    P.tube([(0, .90, -.80), (0, .76, -.88), (0, .66, -.92)], (.03, .008), INK, 6); P.box((.17, .10, .008), (0, .63, -.935), '#f1efe6@paintedmetal', 0, rot=turn(.28, 'X').to_3x3()); hug = [[(x, .315 + math.cos(a) * .35, MR + math.sin(a) * .35) for x in (-.085, 0, .085)] for a in [lerp(-1.0, .75, j / S(L, 10, 6, 4)) for j in range(S(L, 10, 6, 4) + 1)]]; P.grid(hug, INK, True, False); P.grid(hug, INK, True, True)
    bar(P, (.10, .24, -.05), (.17, .20, -.26), .010, IRON, 5); return P
def moto_glass(L): P = Part(); m = S(L, 12, 7, 4); rows = [[(math.sin(a) * lerp(.135, .055, t), lerp(.925, 1.075, t) - .03 * abs(math.sin(a)) ** 2, lerp(.70, .48, t) + .07 * math.cos(a) * (1 - .4 * t) - .05) for a in [lerp(-1.25, 1.25, j / m) for j in range(m + 1)]] for t in (0, .35, .7, 1)]; P.grid(rows, '#3f4c55@glass', True, False); P.grid(rows, '#3f4c55@glass', True, True); return P
def moto_head(L):
    P = Part()
    for s in (-1, 1): M = at(s * .078, .838, .815) @ turn(s * .55) @ turn(s * -.32, 'Z'); P.sphere(1, (0, 0, 0), 'lens@glass', S(L, 16, 9, 6), S(L, 9, 6, 4), (.070, .026, .045), m=M)
    return P
def moto_tail(L): P = Part(); P.box((.10, .026, .02), (0, .925, -.855), 'lens@glass', BV(L, .006)); return P
def moto_fork(L):
    """Turns with the bars. Origin = steering head."""
    P = Part(); H = Part(); n = S(L, 12, 7, 5); H.tube([(.095, .965, .445), (.095, .62, .59)], .027, '#c79a3a@steel', n); H.tube([(.095, .64, .582), (.095, .29, .725)], .021, '#c3c9cc@steel', n); H.box((.034, .10, .05), (.095, .30, .72), IRON, BV(L, .008)); both(P, H)
    [P.box((.25, .028, .075), (0, y, z), IRON, BV(L, .008), rot=turn(-.40, 'X').to_3x3()) for y, z in ((.945, .455), (.80, .515))]; bar(P, (-.12, .305, MF), (.12, .305, MF), .012, STEEL, S(L, 8, 5, 4))
    H = Part(); H.tube([(.10, .925, .465), (.20, .915, .46), (.33, .895, .39)], .013, IRON, S(L, 8, 5, 4)); bar(H, (.225, .912, .447), (.335, .894, .387), .020, RUB, S(L, 10, 7, 5)); 
    if L < 2: H.tube([(.20, .915, .485), (.27, .905, .49), (.34, .885, .445)], .006, STEEL, 5); H.box((.045, .035, .04), (.205, .925, .46), INK, .006)
    both(P, H); g = [[(x, .305 + math.cos(a) * .335 - .02 * abs(x) / .075, MF + math.sin(a) * .335) for x in (-.075, -.04, 0, .04, .075)] for a in [lerp(-1.15, .95, j / S(L, 12, 7, 4)) for j in range(S(L, 12, 7, 4) + 1)]]; P.grid(g, PAINT, True, False); P.grid(g, INK, True, True); q = Part(); q.merge(P, move(-MO[0], -MO[1], -MO[2])); return q
def moto_wheel(L):
    """Unit wheel (radius 1, width 1 along x), the same from both sides: slick round tyre, five split spokes, brake discs."""
    P = Part(); n = (40, 20, 12)[L]; lat = lambda prof, slot, m=n: P.lathe(prof, slot=slot, seg=m, axis='x', caps=False)
    lat([(.70, -.30), (.76, -.44), (.86, -.50), (.94, -.36), (.985, -.16), (1, 0), (.985, .16), (.94, .36), (.86, .50), (.76, .44), (.70, .30)], '#1f1f21@rubber'); lat([(.70, .30), (.72, .38), (.68, .39), (.63, .22), (.63, -.22), (.68, -.39), (.72, -.38), (.70, -.30)], 'rim@steel'); lat([(0, .34), (.12, .34), (.15, .20), (.15, -.20), (.12, -.34), (0, -.34)], 'rim@steel', max(8, n // 2))
    for k in range(5):
        a = 2 * math.pi * k / 5
        for e in ((-.13, .13) if L < 2 else (0,)): P.tube([(0, math.cos(a + e * .4) * .13, math.sin(a + e * .4) * .13), (0, math.cos(a + e) * .40, math.sin(a + e) * .40), (0, math.cos(a + e * 1.25) * .65, math.sin(a + e * 1.25) * .65)], [(.16, .05), (.12, .035), (.13, .045)] if L < 2 else [(.18, .07)] * 3, 'rim@steel', (8, 6, 4)[L])
    if L < 2: [P.lathe([(.28, s * .42), (.50, s * .42), (.50, s * .47), (.28, s * .47), (.28, s * .42)], slot='#b8bcc0@steel', seg=n, axis='x', caps=False) for s in (-1, 1)]
    return P
if want('ride.moto'): put('ride.moto', moto, angle=42); put('ride.moto.glass', moto_glass, NO, angle=50); put('ride.moto.head', moto_head, NO, angle=50); put('ride.moto.tail', moto_tail, NO); put('ride.moto.fork', moto_fork, angle=40)
if want('wheel.moto'): pk.add('wheel.moto', [bake(moto_wheel(l), angle=36, ao=.9, ao_dist=.3, rays=20) for l in (0, 1)])
# ---- Hoodlands ------------------------------------------------------------------------------------------------------
CONC, CONC2 = '#a39d92@concrete', '#8b857b@concrete'
FONTS = {}
def glyph(ch, font, off):
    """One painted letter as flat triangles (height 1), from a typeface already on this computer."""
    if font not in FONTS: FONTS[font] = bpy.data.fonts.load(font)
    cu = bpy.data.curves.new('g', 'FONT'); cu.font = FONTS[font]; cu.body = ch; cu.size = 1.38; cu.offset = off; cu.resolution_u = 4; ob = bpy.data.objects.new('g', cu); bpy.context.collection.objects.link(ob); me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.verts.index_update(); V = [tuple(v.co[:2]) for v in bm.verts]; F = [tuple(v.index for v in f.verts) if f.normal.z > 0 else tuple(reversed([v.index for v in f.verts])) for f in bm.faces]; bm.free(); bpy.data.objects.remove(ob); return V, F
IMPACT = 'C:/Windows/Fonts/impact.ttf'
def tag(P, txt, x0, x1, y, h, z, fill, line, rng, lean=.10, rough=.05, shine=None):
    """Spray-painted word between x0 and x1: every letter a little different, dark outline, drop shadow."""
    adv = [max(v[0] for v in glyph(c, IMPACT, 0)[0]) + .07 if c != ' ' else .3 for c in txt]; k = (x1 - x0) / sum(adv); x = x0
    for i, c in enumerate(txt):
        w = adv[i] * k
        if c != ' ':
            a, sy, dy = rng.uniform(-rough, rough), rng.uniform(.93, 1.08), rng.uniform(-.03, .03) * h; bulge = .05 * h * math.sin(math.pi * (x + w / 2 - x0) / (x1 - x0))
            T = lambda p, dx, dyy: (x + (p[0] * k + p[1] * h * (lean + a)) + dx, y + dy + bulge + p[1] * h * sy + p[0] * k * a * .5 + dyy)
            for off, slot, dz, sx, syy in ((.075, line, .004, .05 * h, -.05 * h), (.060, line, .006, 0, 0), (0, fill, .010, 0, 0)):
                V, F = glyph(c, IMPACT, off); P.add([(*T(p, sx, syy), z + dz) for p in V], F, slot + '!', False)
            if shine: V, F = glyph(c, IMPACT, -.045); P.add([(*T((p[0], .52 + p[1] * .44), 0, 0), z + .013) for p in V], F, shine + '!', False)
        x += w
def drips(P, x0, x1, y, z, slot, rng, n):
    for _ in range(n): x, l, w = rng.uniform(x0, x1), rng.uniform(.12, .55), rng.uniform(.012, .028); P.add([(x - w, y, z + .012), (x - w * .7, y - l, z + .012), (x + w * .7, y - l, z + .012), (x + w, y, z + .012)], [(0, 1, 2, 3)], slot + '!', False)
def blockwall(P, W, H, L, seed):
    """Concrete block wall, front on z = 0 looking +z, with joints, piers and coping."""
    bx(P, -W / 2, W / 2, 0, H, -.24, 0, CONC); bx(P, -W / 2 - .06, W / 2 + .06, H, H + .10, -.30, .06, CONC2, BV(L, .015)); n = round(W / 4)
    for k in range(n + 1): x = lerp(-W / 2 + .17, W / 2 - .17, k / n); bx(P, x - .20, x + .20, 0, H + .02, -.36, -.23, CONC2, BV(L, .01))
    if L < 2:
        for j in range(1, int(H / .40) + 1): P.add([(-W / 2, j * .40 - .006, .0015), (W / 2, j * .40 - .006, .0015), (W / 2, j * .40 + .006, .0015), (-W / 2, j * .40 + .006, .0015)], [(0, 1, 2, 3)], '#7f7a70@concrete!', False)
        if L == 0:
            for j in range(int(H / .40)):
                for i in range(int(W / .8)): x = -W / 2 + (i + .5 * (j % 2)) * .8 + .4; (P.add([(x - .005, j * .4, .0015), (x + .005, j * .4, .0015), (x + .005, j * .4 + .4, .0015), (x - .005, j * .4 + .4, .0015)], [(0, 1, 2, 3)], '#7f7a70@concrete!', False) if x < W / 2 else None)
    P.add([(-W / 2, 0, .002), (W / 2, 0, .002), (W / 2, .35, .002), (-W / 2, .35, .002)], [(0, 1, 2, 3)], '#716b61@concrete!', False)
def scrawl(P, rng, x0, x1, y0, y1, z, n):
    """Small tags underneath the big piece: loops and strokes of a marker."""
    for _ in range(n):
        x, y, w, h = rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(.3, .9), rng.uniform(.2, .5); c = rng.choice(['#4a2f6a@render', '#7a2a3a@render', '#1f4a5a@render', '#2b2b30@render', '#8a5a2a@render']); m = 22; f1, f2, ph = rng.uniform(2, 4), rng.uniform(3, 6), rng.uniform(0, 6)
        pts = [(x + w * (k / m - .5) + .10 * math.sin(f2 * k / m * 6.28 + ph), y + h * .5 * math.sin(f1 * k / m * 6.28)) for k in range(m + 1)]; t = .022; V, F = [], []
        for k, (a, b) in enumerate(pts): u = Vector(pts[min(k + 1, m)]) - Vector(pts[max(k - 1, 0)]); u.normalize(); V += [(a - u.y * t, b + u.x * t, z), (a + u.y * t, b - u.x * t, z)]
        for k in range(m): F.append((2 * k + 1, 2 * k + 3, 2 * k + 2, 2 * k))
        P.add(V, F, c + '!', False)
def loyalty(L):
    P = Part(); r = random.Random(62); blockwall(P, 18, 4.6, L, 1)
    if L < 2: scrawl(P, r, -8.4, 8.4, .5, 3.9, .003, 22)
    W, K = '#d9d4c8@render', '#1b1a1d@render'; tag(P, 'LOYALTY', -6.4, 5.6, 2.98, 1.30, 0, W, K, r); tag(P, 'OVER', -3.0, 2.6, 1.86, .92, 0, '#b98be0@render', K, r); tag(P, 'EVERYTHING', -8.2, 7.6, .52, 1.12, 0, W, K, r)
    if L == 0: drips(P, -6.2, 5.6, 2.98, 0, W, r, 9); drips(P, -8.0, 7.6, .56, 0, W, r, 10)
    return P
def hoodwall(L):
    P = Part(); r = random.Random(7); blockwall(P, 14, 2.9, L, 2)
    if L < 2: scrawl(P, r, -6.4, 6.4, .5, 2.4, .003, 16)
    tag(P, 'HOODLANDS', -6.1, 5.6, .62, 1.62, 0, '#f0862a@render', '#1b1a1d@render', r, .14, .06, '#f7c04a@render')
    if L == 0: drips(P, -6, 5.6, .66, 0, '#f0862a@render', r, 12)
    return P
def hoodsign(L):
    P = Part(); G, Wh = '#1f5a45@paintedmetal', '#eef0ea@paintedmetal'; b = lambda v: BV(L, v)
    for s in (-1, 1): P.cyl(.055, .055, 3.9, (s * 1.45, 0, -.07), '#8d9296@steel', S(L, 12, 7, 5)); P.sphere(.06, (s * 1.45, 3.9, -.07), '#8d9296@steel', S(L, 10, 6, 4), S(L, 6, 4, 3)); P.cyl(.16, .14, .10, (s * 1.45, 0, -.07), CONC, S(L, 14, 8, 5))
    P.box((3.7, 1.75, .05), (0, 2.95, 0), Wh, b(.02)); P.box((3.60, 1.65, .02), (0, 2.95, .020), G, b(.008)); [bx(P, -1.7, 1.7, y - .03, y + .03, -.05, -.022, '#6f757a@steel') for y in (2.45, 3.45)]
    if L < 2:
        for t, sz, y in (('WELCOME TO', .27, 3.42), ('HOODLANDS', .50, 2.82), ('LOYALTY. RESPECT. FAMILY.', .20, 2.40)): V, F = letters(t, sz); P.add([(x, y + yy, .0315) for x, yy in V], F, Wh + '!', False)
    return P
def hoop(L):
    P = Part(); b = lambda v: BV(L, v); P.tube([(0, 0, -1.0), (0, 2.7, -1.0), (0, 3.2, -.75), (0, 3.35, -.12)], .07, '#5f6468@paintedmetal', S(L, 12, 7, 5), up=(1, 0, 0)); P.box((1.8, 1.05, .05), (0, 3.55, -.05), '#e9e6dc@paintedmetal', b(.012)); O = '#d8571f@paintedmetal'
    for x0, x1, y0, y1 in ((-.30, .30, 3.72, 3.76), (-.30, .30, 3.27, 3.31), (-.30, -.26, 3.27, 3.76), (.26, .30, 3.27, 3.76)): bx(P, x0, x1, y0, y1, -.024, -.02, O)
    P.tube([(.23 * math.cos(a), 3.05, .28 + .23 * math.sin(a)) for a in [k / S(L, 20, 12, 8) * 2 * math.pi for k in range(S(L, 20, 12, 8))]], .010, O, S(L, 6, 4, 3), closed=True); P.box((.14, .10, .10), (0, 3.06, .02), O, b(.01))
    if L == 0:
        for k in range(12):
            for d in (1, -1): a, c = k / 12 * 6.283, (k + d * .9) / 12 * 6.283; P.tube([(.23 * math.cos(a), 3.045, .28 + .23 * math.sin(a)), (.155 * math.cos((a + c) / 2), 2.83, .28 + .155 * math.sin((a + c) / 2)), (.12 * math.cos(c), 2.62, .28 + .12 * math.sin(c))], .004, '#e9e6dc@fabric', 4)
    return P
def couch(L):
    P = Part(); C, D = '#7a4a34@fabric', '#69402d@fabric'; b = lambda v: BV(L, v); P.box((2.0, .24, .86), (0, .24, 0), D, b(.04)); P.box((2.0, .62, .22), (0, .62, -.36), C, b(.08), 2 if L == 0 else 1)
    for s in (-1, 1): P.box((.22, .50, .88), (s * .96, .42, .01), C, b(.08), 2 if L == 0 else 1); P.box((.84, .17, .66), (s * .43, .43, .09), C, b(.05), 2 if L == 0 else 1, rot=turn(s * .03).to_3x3()); [P.box((.08, .13, .08), (s * .88, .065, z), '#3a2a20@timber') for z in (-.32, .34)]
    P.box((.42, .40, .14), (.55, .68, -.17), '#b98be0@fabric', b(.06), 2 if L == 0 else 1, rot=turn(-.25, 'X').to_3x3()); return P
def drum(L): P = Part(); P.lathe([(.29, 0), (.29, .28), (.305, .30), (.29, .32), (.29, .58), (.305, .60), (.29, .62), (.29, .88), (.27, .88), (.26, .70), (0, .70)], (0, 0, 0), ['#6b3b2a@paintedmetal'] * 7 + ['#2a1c17@paintedmetal'] * 2 + ['#141212@soil'], S(L, 24, 12, 7), caps=False); return P
WALL = dict(ao=.5, ao_dist=.5, rays=12, ground=0)
put('hood.loyalty', loyalty, WALL); put('hood.wall', hoodwall, WALL); put('hood.sign', hoodsign); put('hood.hoop', hoop); put('hood.couch', couch); put('hood.drum', drum)
pk.save()
