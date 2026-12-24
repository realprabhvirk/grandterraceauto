"""Firearms (invented designs), gripping hands and first-person arms.

  blender -b --factory-startup --python tools/blender/guns.py
Local space: origin = right hand grip point, +Z = muzzle, +Y = up. Grip, muzzle, sight line and moving parts
match the specs in src/weapons/gunModels.js.
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

GM, PO, WD, ST, DK, RB = '#3f4248@panel', '#25262a@rubber', '#7a5233@timber', '#8e9298@steel', '#1c1d20@paintedmetal', '#1f2023@rubber'
BORE = '#050506@plain'
rx = lambda a: Matrix.Rotation(a, 3, 'X')


def tube(P, r, z0, z1, y, slot, seg=20, x=0, bore=0.0, bevel=.0012):
    if bore: P.lathe([(bore, z0), (r - bevel, z0), (r, z0 + bevel), (r, z1 - bevel), (r - bevel, z1), (bore, z1)], (x, y, 0), slot, seg, 'z', caps=False); P.lathe([(bore, z1), (bore, z1 - .012), (0, z1 - .012)], (x, y, 0), BORE, seg, 'z', caps=False)
    else: P.lathe([(r - bevel, z0), (r, z0 + bevel), (r, z1 - bevel), (r - bevel, z1)], (x, y, 0), slot, seg, 'z')


def plate(P, outline, w, slot, bevel=.002, seg=2, x=0): P.prism(outline, x - w / 2, x + w / 2, slot, 'x', bevel, seg)


def guard(P, z, y=.018, s=1.0):
    P.tube([(0, y + .034, z - .012), (0, y + .012, z - .008), (0, y, z + .006), (0, y - .001, z + .026), (0, y + .008, z + .040), (0, y + .036, z + .044)], (.0042, .0022), DK, 8, up=(1, 0, 0))
    P.tube([(0, y + .036, z + .012), (0, y + .020, z + .016), (0, y + .010, z + .010), (0, y + .006, z + .013)], (.0036, .0022), ST, 8, up=(1, 0, 0))


def grip(P, zt=.004, w=.030, rake=.24, h=.092, top=.036):
    o = [(zt + .024, top), (zt + .012, top - .022), (zt + .004, top - h * .55), (zt - .006, top - h), (zt - .054, top - h + .006), (zt - .046, top - h * .5), (zt - .036, top - .018), (zt - .040, top)]
    plate(P, o, w, PO, .006, 3)
    for sd in (1, -1):
        for k in range(7): P.box((.0016, .0032, .030 - k * .0008), (sd * (w / 2 + .0002), top - .024 - k * .0085, zt - .020 - k * .0024), RB, bevel=.0007, rot=rx(rake * .4))
    for k in range(3): P.box((w * .72, .004, .003), (0, top - .034 - k * .018, zt + .006 - k * .003), RB, bevel=.0012)


def rail(P, z0, z1, y, w=.021):
    P.box((w * .72, .006, z1 - z0), (0, y, (z0 + z1) / 2), DK, bevel=.0008); n = int((z1 - z0) / .010)
    for k in range(n): P.box((w, .0042, .0056), (0, y + .0046, z0 + .005 + k * (z1 - z0 - .006) / max(1, n - 1)), DK, bevel=.0008)


def screw(P, x, y, z, r=.0032, slot=ST):
    sd = 1 if x > 0 else -1; P.lathe([(r, 0), (r, .0008), (r * .8, .0014)], (x, y, z), slot, 10, 'x', rot=None if sd > 0 else Matrix.Rotation(math.pi, 3, 'Z'))


def pistol():
    B, S = Part(), Part()
    grip(B, .010); plate(B, [(.122, .040), (.121, .0618), (-.036, .0618), (-.046, .052), (-.040, .036), (.030, .036), (.040, .040)], .0265, PO, .0024)
    B.box((.0315, .009, .054), (0, -.060, -.030), DK, bevel=.0028, seg=2, rot=rx(.12)); guard(B, .018)
    for k in range(4): B.box((.0272, .0022, .0045), (0, .0402, .072 + k * .013), RB, bevel=.0006)
    for sd in (1, -1): screw(B, sd * .0133, .050, .028); screw(B, sd * .0133, .051, -.018)
    B.box((.004, .007, .024), (.0142, .055, .006), ST, bevel=.0012)
    plate(S, [(.150, .0605), (.150, .086), (.144, .0925), (-.034, .0925), (-.040, .088), (-.040, .0605)], .0285, GM, .0032, 3)
    for sd in (1, -1):
        for k in range(7): S.box((.0012, .023, .0026), (sd * .0144, .0765, -.032 + k * .0058), DK, bevel=.0005, rot=rx(.16))
        for k in range(4): S.box((.0012, .020, .0026), (sd * .0144, .0765, .118 + k * .0058), DK, bevel=.0005, rot=rx(.16))
    S.box((.017, .013, .036), (-.0072, .0872, .052), '#16171a@steel', bevel=.0015); S.box((.012, .0095, .031), (-.0080, .0890, .052), ST, bevel=.0012)
    S.lathe([(.0078, .1495), (.0078, .1520), (.0048, .1520)], (0, .077, 0), ST, 20, 'z', False); S.lathe([(.0048, .1520), (.0048, .138), (0, .138)], (0, .077, 0), BORE, 16, 'z', False); S.lathe([(.0040, .149), (.0040, .1508), (0, .1508)], (0, .0655, 0), DK, 12, 'z', False)
    S.box((.0034, .0072, .009), (0, .0958, .138), DK, bevel=.0008); S.sphere(.0014, (0, .0972, .1334), '#f4f1e8@plain', 8, 6)
    for sd in (1, -1): S.box((.0075, .0075, .010), (sd * .0065, .0958, -.028), DK, bevel=.0008); S.sphere(.0012, (sd * .0062, .0972, -.0332), '#f4f1e8@plain', 8, 6)
    return dict(body=B, slide=S)


def smg():
    B, M = Part(), Part(); grip(B, .006)
    plate(B, [(.200, .044), (.200, .090), (.192, .098), (-.050, .098), (-.060, .090), (-.060, .050), (-.050, .036), (.075, .036), (.080, .022), (.126, .022), (.130, .036)], .042, GM, .005, 3)
    plate(B, [(.128, .014), (.128, .040), (.074, .040), (.074, .014)], .034, GM, .003, 2); rail(B, -.045, .19, .099)
    for sd in (1, -1):
        for k in range(6): B.box((.0014, .006, .016), (sd * .0212, .083, .062 + k * .022), BORE, bevel=.0006)
        plate(B, [(.150, .046), (.158, .058), (-.040, .058), (-.034, .046)], .0014, DK, 0, 1, sd * .0215); screw(B, sd * .021, .052, -.030); screw(B, sd * .021, .052, .170)
        B.tube([(sd * .016, .080, -.056), (sd * .0165, .078, -.120), (sd * .0165, .066, -.172)], .0044, ST, 10); B.tube([(sd * .016, .052, -.056), (sd * .0165, .046, -.120), (sd * .0165, .028, -.172)], .0044, ST, 10)
    B.box((.0016, .015, .044), (-.0212, .074, .030), '#16171a@steel', bevel=.0006); plate(B, [(-.170, .092), (-.170, -.006), (-.186, -.010), (-.190, .020), (-.190, .092)], .036, RB, .004, 2)
    tube(B, .0165, .196, .248, .075, DK, 22, bore=.009)
    for k in range(6): a = k * math.pi / 3; B.cyl(.0032, .0032, .0012, (math.sin(a) * .0160, .075 + math.cos(a) * .0160, .222), BORE, 10, 'y', rot=Matrix.Rotation(-a, 3, 'Z'))
    tube(B, .0072, .24, .272, .075, ST, 16, bore=.0045); B.tube([(.021, .090, .150), (.034, .091, .150)], .0045, DK, 10)
    B.lathe([(.0150, -.040), (.0165, -.036), (.0150, -.024), (.0165, -.012), (.0150, .000), (.0165, .012), (.0155, .030), (.0190, .044)], (0, 0, .170), RB, 18)
    for sd in (1, -1): B.box((.004, .014, .008), (sd * .008, .109, -.036), DK, bevel=.0012)
    B.box((.021, .005, .012), (0, .1045, -.036), DK, bevel=.001); B.box((.003, .012, .005), (0, .108, .186), DK, bevel=.0008); B.lathe([(.0085, 0), (.0100, 0), (.0100, .006), (.0085, .006), (.0085, 0)], (0, .111, .184), DK, 18, 'z', False); guard(B, .022)
    f = curve([(-.10, .118), (-.03, .106), (.04, .101)])
    for k in range(11): y = lerp(-.100, .034, k / 10); M.box((.0245, .0142, .034), (0, y, f(y)), DK if k % 2 else GM, bevel=.002)
    M.box((.028, .008, .040), (0, -.108, f(-.105)), PO, bevel=.0025)
    return dict(body=B, mag=M)


def shotgun():
    B, P = Part(), Part()
    plate(B, [(.012, .036), (.020, .062), (-.040, .066), (-.075, .050), (-.120, .052), (-.325, .070), (-.327, -.052), (-.250, -.030), (-.140, .004), (-.075, .000), (-.045, -.030), (-.022, -.034), (-.006, -.006)], .037, WD, .011, 4)
    plate(B, [(-.323, .073), (-.323, -.055), (-.345, -.053), (-.349, .010), (-.345, .071)], .039, RB, .006, 3)
    for sd in (1, -1):
        for k in range(5): B.box((.0014, .020, .0022), (sd * .0186, -.004 + k * .006, -.030 - k * .0065), '#5e3d25@timber', bevel=.0005, rot=rx(.6))
        screw(B, sd * .0215, .060, -.010, .004); screw(B, sd * .0215, .048, .110, .004)
    plate(B, [(.165, .036), (.168, .086), (.160, .0915), (-.015, .0905), (-.036, .080), (-.040, .064), (-.030, .034)], .043, GM, .006, 3)
    B.box((.0016, .018, .070), (-.0216, .074, .075), '#16171a@steel', bevel=.0006); B.box((.010, .012, .058), (-.0145, .075, .075), ST, bevel=.002); B.box((.026, .0016, .060), (0, .0352, .080), BORE, bevel=.0006)
    tube(B, .0118, .160, .620, .082, GM, 24, bore=.0092); tube(B, .0118, .160, .548, .053, DK, 22); tube(B, .0130, .545, .566, .053, GM, 22)
    B.box((.011, .034, .012), (0, .068, .535), DK, bevel=.003)
    for k in range(20): B.box((.0052, .0024, .010), (0, .0954, .180 + k * .0215), DK, bevel=.0006)
    B.box((.006, .0018, .430), (0, .0940, .388), DK); B.sphere(.0028, (0, .0982, .612), '#d9b45a@steel', 12, 8); guard(B, .022, .004)
    n = 15
    prof = [(.021, .236), (.0240, .240)] + [(.0252 if k % 2 else .0232, .250 + k * .0095) for k in range(n)] + [(.0240, .398), (.021, .402)]
    P.lathe(prof, (0, 0, 0), WD, 26, 'z', True, m=Matrix.Translation((0, .052, 0)) @ Matrix.Diagonal((1, .92, 1, 1)))
    for sd in (1, -1): P.box((.003, .008, .085), (sd * .0145, .058, .205), ST, bevel=.0008)
    return dict(body=B, pump=P)


def rifle():
    B, M = Part(), Part(); grip(B, .004)
    plate(B, [(.225, .040), (.225, .062), (-.062, .062), (-.068, .050), (-.050, .036), (.082, .036), (.086, .014), (.160, .014), (.164, .040)], .036, PO, .004, 3)
    plate(B, [(.232, .060), (.232, .096), (.226, .101), (-.066, .101), (-.072, .094), (-.072, .060)], .040, GM, .004, 3); rail(B, -.055, .478, .1035)
    H = Part(); H.lathe([(.024, .230), (.0275, .234), (.0275, .470), (.024, .476), (.012, .476)], (0, 0, 0), PO, 8, 'z', False, rot=Matrix.Rotation(math.pi / 8, 3, 'Z'), smooth=False, m=Matrix.Translation((0, .073, 0)) @ Matrix.Diagonal((.98, 1.04, 1, 1))); B.merge(H)
    for sd in (1, -1):
        for k in range(6): B.box((.0016, .010, .024), (sd * .0252, .073, .262 + k * .036), BORE, bevel=.0007)
        for k in range(5): B.box((.0030, .0040, .030), (sd * .0170, .0535, .270 + k * .042), RB, bevel=.001, rot=Matrix.Rotation(sd * .8, 3, 'Z'))
        screw(B, sd * .018, .050, .175); screw(B, sd * .018, .050, -.040); B.box((.0030, .007, .016), (sd * .0195, .052, -.010), ST, bevel=.0012)
    B.box((.0016, .016, .058), (-.0202, .080, .090), '#16171a@steel', bevel=.0006); B.box((.012, .012, .050), (-.0135, .080, .090), ST, bevel=.0015); B.box((.030, .008, .016), (0, .098, -.076), DK, bevel=.002)
    tube(B, .0085, .470, .600, .075, ST, 18); B.box((.020, .034, .022), (0, .082, .492), DK, bevel=.003); tube(B, .0112, .580, .625, .075, DK, 20, bore=.0052)
    for k in range(6): a = k * math.pi / 3 + .3; B.box((.0024, .0018, .024), (math.sin(a) * .0110, .075 + math.cos(a) * .0110, .604), BORE, rot=Matrix.Rotation(-a, 3, 'Z'))
    B.lathe([(.0125, -.200), (.0135, -.196), (.0135, -.070)], (0, .076, 0), GM, 18, 'z')
    plate(B, [(-.120, .094), (-.120, .054), (-.170, .046), (-.270, -.010), (-.286, -.018), (-.290, .096), (-.260, .098)], .032, PO, .007, 3); plate(B, [(-.286, .098), (-.286, -.022), (-.302, -.018), (-.306, .040), (-.302, .096)], .034, RB, .005, 2)
    for sd in (1, -1): plate(B, [(-.190, .058), (-.250, .024), (-.262, .024), (-.262, .060)], .0016, BORE, 0, 1, sd * .0162)
    B.box((.020, .010, .026), (0, .112, -.022), DK, bevel=.002); B.lathe([(.0072, 0), (.0100, 0), (.0100, .004), (.0072, .004), (.0072, 0)], (0, .130, -.026), DK, 20, 'z', False); B.box((.006, .012, .007), (0, .119, -.0225), DK, bevel=.001)
    B.box((.016, .012, .016), (0, .110, .462), DK, bevel=.002); B.box((.0026, .018, .0040), (0, .121, .462), DK, bevel=.0006)
    for sd in (1, -1): B.tube([(sd * .0065, .114, .462), (sd * .0095, .124, .462), (sd * .0080, .135, .462)], .0018, DK, 8)
    guard(B, .022); f = curve([(-.112, .160), (-.05, .140), (.035, .126)])
    for k in range(13): y = lerp(-.104, .034, k / 12); M.box((.0225 if k % 2 else .0245, .0125, .058), (0, y, f(y)), DK, bevel=.0022, rot=rx(-.16 * clamp((.03 - y) / .13)))
    M.box((.028, .009, .066), (0, -.113, f(-.112)), PO, bevel=.003, rot=rx(-.16))
    return dict(body=B, mag=M)


# ---- hands and arms --------------------------------------------------------------------------------
SK = 'skin@skin'
def finger(P, pts, r, seg=9):
    P.tube(pts, [r * k for k in [lerp(1.0, .82, i / (len(pts) - 1)) for i in range(len(pts))]], SK, seg); e = Vector(pts[-1]); d = (e - Vector(pts[-2])).normalized(); P.sphere(r * .82, e, SK, seg, 6)
    n = Vector(pts[-1]) - Vector(pts[-2]); P.sphere(r * .55, e + d * r * .30 + Vector((0, 0, 0)), 'nail@skin', 7, 5)


def blob(P, keys, seg=14):
    """Palm/wrist volume from ellipsoid sections [(centre, rx, ry)] swept through their centres."""
    P.tube([k[0] for k in keys], [(k[1], k[2]) for k in keys], SK, seg)


def hand_grip():
    """Right hand closed round a pistol grip (grip axis = Y, forward = +Z, hand from behind on the -X side)."""
    P = Part(); blob(P, [((-.006, -.030, -.150), .024, .027), ((-.008, -.026, -.115), .023, .026), ((-.012, -.020, -.080), .024, .030), ((-.018, -.014, -.052), .022, .038), ((-.023, -.012, -.022), .016, .041), ((-.024, -.012, .006), .011, .037), ((-.022, -.012, .020), .006, .030)])
    for k, (y, l) in enumerate(((.010, 1.0), (-.012, 1.05), (-.033, .98), (-.052, .86))): finger(P, [(-.026, y, .004), (-.025, y - .001, .026), (-.012, y - .002, .043 * l + .002), (.010, y - .002, .043 * l), (.024, y - .001, .030 * l), (.026, y, .010 * l)], .0098 - k * .0005)
    finger(P, [(-.024, .026, -.004), (-.0245, .033, .022), (-.022, .035, .046), (-.012, .034, .056)], .0092)
    finger(P, [(-.012, .012, -.046), (.010, .030, -.036), (.023, .036, -.010), (.025, .037, .018)], .0112)
    return P


def hand_fore():
    """Left hand cradling a handguard from below (palm up, fingers up the -X side)."""
    P = Part(); blob(P, [((.050, -.090, -.120), .024, .027), ((.040, -.075, -.090), .023, .026), ((.028, -.056, -.055), .027, .024), ((.014, -.042, -.022), .034, .018), ((.004, -.037, .012), .036, .014), ((.000, -.036, .036), .030, .009)])
    for k, z in enumerate((.036, .015, -.006, -.026)): finger(P, [(.004, -.040, z), (-.020, -.038, z + .002), (-.036, -.022, z + .004), (-.036, .000, z + .004), (-.029, .014, z + .003)], .0098 - k * .0005)
    finger(P, [(.030, -.044, -.030), (.041, -.022, -.012), (.039, .000, .010), (.033, .012, .026)], .0112)
    return P


def forearm():
    """Unit length from the wrist (z=-.5) to the elbow (z=.5)."""
    P = Part(); f = curve([(-.5, .0255), (-.3, .030), (0, .040), (.3, .046), (.5, .045)]); P.lathe([(f(z), z) for z in (lerp(-.5, .5, i / 14) for i in range(15))], (0, 0, 0), SK, 18, 'z'); return P


def upperarm():
    P = Part(); f = curve([(-.5, .052), (-.42, .058), (0, .064), (.5, .074)]); P.lathe([(.045, -.40), (.050, -.499)] + [(f(z) + .0016 * math.sin(z * 34), z) for z in (lerp(-.5, .5, i / 18) for i in range(19))], (0, 0, 0), 'shirt@fabric', 20, 'z', False); P.sphere(.046, (0, 0, -.5), SK, 14, 10); return P


if __name__ == '__main__':
    pk = Pack('guns', soft=True)
    for name, f in dict(pistol=pistol, smg=smg, shotgun=shotgun, rifle=rifle).items():
        parts = f()
        for k, p in parts.items(): pk.add(f'gun.{name}.{k}', [bake(p, angle=40, ao=.75, ao_dist=.03, rays=32, occluders=[q for j, q in parts.items() if j != k])])
    for k, f in dict(grip=hand_grip, fore=hand_fore).items(): pk.add(f'hand.{k}', [bake(f(), angle=80, ao=.7, ao_dist=.03, rays=32)])
    pk.add('arm.fore', [bake(forearm(), angle=80)]); pk.add('arm.upper', [bake(upperarm(), angle=60)])
    pk.save()
