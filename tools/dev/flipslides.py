# Mirrors two loading pictures so that the person stands on the right and the title has the left, and puts the writing the right
# way round again (the road sign and the graffiti under it). Run once on the pictures as they came: python tools/dev/flipslides.py <in> <out>
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

src, out = sys.argv[1], sys.argv[2]


def coeffs(to, frm):
    """PIL wants the way back: for each point of the target, where it is in the source."""
    A, B = [], []
    for (x, y), (u, v) in zip(to, frm):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        B += [u, v]
    return np.linalg.solve(np.array(A, float), np.array(B, float))


def right_way(flipped, original, quad, feather, light=0):
    """quad = TL, TR, BR, BL in the original. The same writing, in the mirrored perspective, over the mirrored writing. light = how wide the light and dust of the place are kept."""
    W = original.width - 1
    tl, tr, br, bl = quad
    to = [(W - tr[0], tr[1]), (W - tl[0], tl[1]), (W - bl[0], bl[1]), (W - br[0], br[1])]
    warped = original.transform(original.size, Image.PERSPECTIVE, coeffs(to, quad), Image.BICUBIC)
    if light:
        soft = lambda im: np.asarray(im.filter(ImageFilter.GaussianBlur(light))).astype(float)
        warped = Image.fromarray((np.asarray(warped) + soft(flipped) - soft(warped)).clip(0, 255).astype('uint8'))
    mask = Image.new('L', original.size, 0)
    ImageDraw.Draw(mask).polygon(to, fill=255)
    mask = mask.filter(ImageFilter.MinFilter(2 * feather + 1)).filter(ImageFilter.GaussianBlur(feather * 0.6))
    return Image.composite(warped, flipped, mask)


# The crop the points were read from: three times the size, starting at (0, 340).
at = lambda *ps: [(x / 3, y / 3 + 340) for x, y in ps]

a = Image.open(f'{src}/art-2-quad.jpg').convert('RGB')
m = ImageOps.mirror(a)
face = at((134, 122), (700, 226), (676, 503), (104, 427))
m2 = right_way(m, a, face, 2)

# The graffiti has a post of the sign in front of it: take the post away, turn the writing, put the post back.
px = np.asarray(a).astype(float).copy()
top, bottom = 690 // 3 + 340, 975 // 3 + 340
post = lambda y: (609 - (y - 340 - 233) * 3 * 0.083) / 3  # the middle of the post on this row
for y in range(top, bottom):
    c = post(y)
    x0, x1 = round(c - 5), round(c + 5)
    l, r = px[y, x0 - 2:x0 + 1].mean(0), px[y, x1:x1 + 3].mean(0)
    for x in range(x0, x1 + 1):
        t = (x - x0) / (x1 - x0)
        px[y, x] = l * (1 - t) + r * t
clean = Image.fromarray(px.clip(0, 255).astype('uint8'))
m3 = right_way(m2, clean, at((184, 690), (742, 768), (742, 968), (184, 945)), 4, 14)
mask = Image.new('L', a.size, 0)
W = a.width - 1
ImageDraw.Draw(mask).polygon([(W - post(top) - 5, top), (W - post(top) + 5, top), (W - post(bottom) + 5, bottom), (W - post(bottom) - 5, bottom)], fill=255)
m3 = Image.composite(m, m3, mask.filter(ImageFilter.GaussianBlur(1)))
m3.save(f'{out}/art-2-quad.jpg', quality=93, subsampling=0)

ImageOps.mirror(Image.open(f'{src}/art-4-suit.jpg').convert('RGB')).save(f'{out}/art-4-suit.jpg', quality=93, subsampling=0)
