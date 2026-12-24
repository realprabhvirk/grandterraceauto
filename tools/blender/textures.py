"""Surface texture set for the whole game, generated in headless Blender (numpy, seeded, tileable).

  blender -b --factory-startup --python tools/blender/textures.py

Writes public/assets/surf_albedo.webp and surf_detail.webp: vertical strips of SIZE x SIZE layers in
the order of LAYERS (src/art/surfaces.js holds the same order; scripts/assetstest.mjs checks it).
  albedo: RGB multiplier around 0.5 (0.5 = the palette colour unchanged)
  detail: R,G = tangent-space normal, B = roughness
"""
import bpy, json, os
import numpy as np

SIZE = 512
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets')
os.makedirs(OUT, exist_ok=True)
yy, xx = np.mgrid[0:SIZE, 0:SIZE] / SIZE          # 0..1, y grows upward in the final texture


def rng(seed): return np.random.default_rng(seed)


def norm(a):
    a = a - a.min()
    return a / max(a.max(), 1e-9)


def spectral(seed, beta=2.0, lo=1, hi=256, stretch=(1, 1)):
    """Tileable noise with a power-law spectrum. A small stretch[0] makes streaks along x, a small stretch[1] along y."""
    fy = np.fft.fftfreq(SIZE)[:, None] * SIZE / stretch[1]
    fx = np.fft.fftfreq(SIZE)[None, :] * SIZE / stretch[0]
    f = np.hypot(fx, fy)
    amp = np.where((f >= lo) & (f <= hi), np.maximum(f, 1e-6) ** (-beta / 2), 0)
    n = np.real(np.fft.ifft2(np.fft.fft2(rng(seed).normal(size=(SIZE, SIZE))) * amp))
    return (n - n.mean()) / max(n.std(), 1e-9)


def worley(seed, n, aspect=1.0):
    """Tileable cells: (distance to nearest, to second nearest, id of nearest)."""
    r = rng(seed)
    p = r.random((n, 2))
    d1 = np.full((SIZE, SIZE), 9.0); d2 = np.full((SIZE, SIZE), 9.0); idx = np.zeros((SIZE, SIZE), int)
    for i, (px, py) in enumerate(p):
        dx = np.abs(xx - px); dx = np.minimum(dx, 1 - dx)
        dy = np.abs(yy - py); dy = np.minimum(dy, 1 - dy)
        d = np.hypot(dx * aspect, dy)
        near = d < d1
        d2 = np.where(near, d1, np.minimum(d2, d))
        idx = np.where(near, i, idx); d1 = np.where(near, d, d1)
    s = np.sqrt(n)
    return d1 * s, d2 * s, idx


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def cells(cols, rows, offset=0.5):
    """Running-bond grid: local u, v in 0..1 and a random value per cell."""
    v = yy * rows; r = np.floor(v).astype(int)
    u = xx * cols + (r % 2) * offset
    c = np.floor(u).astype(int) % cols
    val = rng(cols * 97 + rows).random((rows, cols))[r % rows, c]
    return u % 1, v % 1, val


def blades(seed, n, length, width, spread=np.pi, curl=0.0):
    """Overlapping leaves / grass blades (painter's order): height, random value per blade, midrib mask."""
    r = rng(seed); H = np.zeros((SIZE, SIZE)); V = np.full((SIZE, SIZE), .3); M = np.zeros((SIZE, SIZE))
    for k in range(n):
        cx, cy = r.integers(0, SIZE, 2); a = np.pi / 2 + (r.random() - .5) * 2 * spread; L = length * (.65 + r.random() * .7) * SIZE; W = width * (.7 + r.random() * .6) * SIZE
        R = int(L / 2 + 3); gy, gx = np.mgrid[-R:R + 1, -R:R + 1]
        u = (gx * np.cos(a) + gy * np.sin(a)) / (L / 2); w = -gx * np.sin(a) + gy * np.cos(a) - curl * L * (u * u - .3) * (r.random() - .5)
        half = W / 2 * np.clip(1 - np.abs(u) ** 2.2, 0, 1); inside = np.abs(w) < half
        if not inside.any(): continue
        z = .35 + .65 * k / n + .16 * (1 - (np.abs(w) / np.maximum(half, .5)) ** 2) + u * .1 * (r.random() - .5)
        ys, xs = (cy + gy) % SIZE, (cx + gx) % SIZE
        H[ys[inside], xs[inside]] = z[inside]; V[ys[inside], xs[inside]] = r.random(); M[ys[inside], xs[inside]] = (np.abs(w) < max(.6, W * .05))[inside]
    return H, V, M


def normal_from(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    inv = 1 / np.sqrt(dx * dx + dy * dy + 1)
    return -dx * inv, -dy * inv


def layer(tone, height, strength, rough, tint=None):
    """tone: multiplier around 1. tint: optional (r, g, b) arrays multiplied in."""
    rgb = np.repeat(np.clip(tone, 0.05, 1.98)[..., None], 3, 2)
    if tint is not None:
        rgb = rgb * np.stack(np.broadcast_arrays(*tint), -1)
    nx, ny = normal_from(height, strength)
    return np.clip(rgb * 0.5, 0, 1), np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, np.clip(np.broadcast_to(rough, height.shape), 0.03, 1)], -1)


def plain():
    n = spectral(1, 1.4, 4)
    return layer(1 + n * 0.015, n, 0.12, 0.72 + n * 0.02)


def asphalt():
    d1, d2, i = worley(2, 2600)
    stone = rng(3).random(2600)[i]
    e = smooth(0.0, 0.35, d2 - d1)
    big = spectral(4, 2.4, 1, 12); fine = spectral(5, 0.6, 40)
    h = e * (0.5 + stone * 0.5) + fine * 0.05
    return layer(0.9 + (stone - 0.5) * 0.34 * e + big * 0.045 + fine * 0.03 - (1 - e) * 0.16, h, 1.5, 0.9 - e * stone * 0.16)


def concrete():
    big = spectral(6, 2.6, 1, 14); fine = spectral(7, 0.8, 30); broom = spectral(8, 1.0, 20, 256, (0.06, 1))
    pores = (spectral(9, 0.4, 50) > 2.5).astype(float)
    h = broom * 0.25 + fine * 0.2 - pores * 1.2
    return layer(1 + big * 0.045 + fine * 0.025 + broom * 0.012 - pores * 0.16, h, 0.45, 0.86 + big * 0.02)


def grass():                                    # tile = 0.9 m
    H, v, m = blades(10, 5200, .085, .0085, .9, .25)
    big = spectral(13, 2.2, 1, 8); w = v * 5.7 % 1
    return layer(.45 + H * .42 + v * .34 + m * .05 + big * .04, H + v * .15, 2.2, .9, (1 + (w - .5) * .16, 1, 1 - (w - .5) * .12))


def soil():
    d1, d2, i = worley(15, 700); s = rng(16).random(700)[i]
    e = smooth(0, .5, d2 - d1); big = spectral(17, 2.2, 1, 20); fine = spectral(18, 1.0, 20)
    return layer(0.94 + (s - .5) * .22 * e + big * .09 + fine * .06, e * s + fine * .25, 1.3, 0.96)


def sand():
    rip = np.sin((yy * 9 + spectral(19, 2.8, 1, 6) * 0.09) * 2 * np.pi); fine = spectral(20, 0.3, 60); big = spectral(21, 2.4, 1, 10)
    return layer(1 + rip * .035 + fine * .045 + big * .03, rip * .8 + fine * .12, 0.9, 0.95)


def gravel():
    d1, d2, i = worley(22, 900); s = rng(23).random(900)[i]; w = rng(24).random(900)[i]
    e = smooth(0.02, .5, d2 - d1)
    return layer((0.62 + e * .4) * (0.82 + s * .4), e * (0.6 + s * .4) - d1 * .3, 3.2, 0.88, (1 + (w - .5) * .12, 1, 1 - (w - .5) * .14))


def render():
    a = spectral(25, 1.5, 12, 200); big = spectral(26, 2.6, 1, 10); streak = spectral(27, 2.0, 2, 60, (1, .1))
    return layer(1 + a * .02 + big * .025 + streak * .012, a, .55, 0.9)


def brick():                                    # tile = 0.96 x 1.032 m: 4 bricks x 12 courses
    u, v, val = cells(4, 12)
    jag = spectral(28, 1.4, 10) * .006
    m = np.minimum(np.minimum(u, 1 - u) * .24, np.minimum(v, 1 - v) * .086) + jag * .3
    face = smooth(.004, .0085, m)
    fine = spectral(29, 1.0, 16)
    tone = face * (0.84 + val * .34 + fine * .05) + (1 - face) * (1.35 + fine * .04)
    w = (val * 7.3 % 1 - .5) * .16 * face
    grey = (1 - face) * .22
    return layer(tone, face * 1.2 + fine * .09, 2.4, 0.93, (1 + w - grey * .5, 1 + grey * .2, 1 - w * .6 + grey * .6))


def weatherboard():                             # tile = 1.6 m: 8 boards
    v = yy * 8 % 1; b = np.floor(yy * 8).astype(int); val = rng(30).random(8)[b]
    grain = spectral(31, 1.2, 6, 256, (.05, 1))
    lip = smooth(0, .07, v)                      # deep shadow line under each board
    h = (1 - v) * 1.4 * lip
    return layer((.52 + .5 * lip) * (0.985 + val * .03) + grain * .008, h + grain * .015, 6.0, .72 + grain * .01)


def rooftile():                                 # tile = 1.2 m wide x 1.36 m up the slope: 4 x 4 tiles
    u, v, val = cells(4, 4)
    curve = np.cos((u - .5) * 2 * np.pi) * .5 + .5
    lap = smooth(0, .09, v); side = smooth(0, .035, np.minimum(u, 1 - u))
    fine = spectral(32, 1.3, 10); moss = np.clip(spectral(33, 2.0, 3, 40) - 1.0, 0, 1)
    h = curve * .9 + (1 - v) * 1.6 * lap
    tone = (.42 + .58 * lap) * (.68 + .32 * side) * (.9 + val * .2) + fine * .035 + curve * .07 - moss * .12
    return layer(tone, h * side, 7.0, .82 + fine * .03)


def corrugated():                               # tile = 0.608 m: 8 ribs
    r = np.sin(xx * 8 * 2 * np.pi); big = spectral(34, 2.2, 1, 20); streak = spectral(35, 1.8, 3, 90, (1, .06))
    return layer(1 + r * .07 + big * .015 + streak * .02, r * 1.6, 5.0, .46 + streak * .04)


def timber():                                   # tile = 1.2 m: 8 planks running along u
    v = yy * 8 % 1; b = np.floor(yy * 8).astype(int); r = rng(36).random((8, 2))
    warp = spectral(37, 2.6, 1, 10, (.4, 1)) * .012
    rings = np.sin((yy + warp) * 2 * np.pi * 40 + r[b, 0] * 30)
    grain = spectral(38, 1.0, 10, 256, (.03, 1)); gap = smooth(.0, .035, np.minimum(v, 1 - v))
    return layer((.45 + .55 * gap) * (.86 + r[b, 1] * .28) + rings * .035 + grain * .07, gap * 1.6 + grain * .12, 2.4, .8 - grain * .03)


def paintedmetal():
    n = spectral(39, 1.4, 20, 140); s = (spectral(40, 1.0, 20, 256, (.08, 1)) > 2.9).astype(float)
    return layer(1 + n * .008 + s * .05, n, .07, .42 + n * .02 + s * .1)


def steel():
    b = spectral(41, .7, 10, 256, (.03, 1)); d1, d2, i = worley(42, 120); s = rng(43).random(120)[i]
    return layer(.98 + b * .03 + (s - .5) * .1, b, .10, .38 + b * .035 + s * .1)


def fabric():                                   # tile = 0.12 m
    a = np.sin(xx * 2 * np.pi * 48); b = np.sin(yy * 2 * np.pi * 48)
    ck = (np.floor(xx * 48) + np.floor(yy * 48)) % 2
    h = np.where(ck > 0, np.abs(a), np.abs(b)); n = spectral(44, 2.0, 1, 40)
    return layer(.93 + h * .1 + n * .035, h, 1.0, .95)


def skin():
    d1, d2, i = worley(45, 1500); n = spectral(46, 2.0, 2, 40); e = smooth(0, .4, d2 - d1)
    return layer(1 + n * .02 - (1 - e) * .02, e, .25, .56 + n * .02, (1 + n * .012, 1, 1 - n * .008))


def foliage():                                  # tile = 0.8 m
    H, v, m = blades(47, 1500, .10, .030, np.pi, .2); w = v * 5.7 % 1
    return layer(.34 + H * .5 + v * .38 + m * .08, H * 1.2 + m * .05, 2.6, .62 + v * .12, (1 + (w - .5) * .14, 1, 1 - (w - .5) * .12))


def bark():
    n = spectral(50, 1.7, 3, 200, (1, .16)); f = spectral(51, 1.0, 20); crack = np.clip(np.abs(spectral(52, 1.8, 3, 60, (1, .2))) * 2.2, 0, 1)
    return layer(.64 + crack * .4 + n * .08 + f * .04, crack * 1.6 + n * .3, 3.0, .95)


def carpet():
    n = spectral(53, .2, 50); b = spectral(54, 2.0, 1, 20)
    return layer(.98 + n * .07 + b * .025, n, .9, 1.0)


def floortile():                                # tile = 1.2 m: 2 x 2 tiles
    u = xx * 2 % 1; v = yy * 2 % 1; val = rng(55).random((2, 2))[(yy * 2).astype(int), (xx * 2).astype(int)]
    g = smooth(.004, .009, np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)))
    c = spectral(56, 2.2, 1, 40)
    return layer((.66 + .34 * g) * (.98 + val * .04) + c * .014, g, 1.6, .3 * g + .85 * (1 - g) + c * .01)


def pavers():                                   # tile = 1.6 m: 4 x 8
    u, v, val = cells(4, 8)
    m = np.minimum(np.minimum(u, 1 - u) * .4, np.minimum(v, 1 - v) * .2); g = smooth(.003, .010, m)
    f = spectral(57, 1.0, 20); b = spectral(58, 2.4, 1, 12)
    return layer((.58 + .42 * g) * (.88 + val * .24) + f * .03 + b * .03, g * 1.3 + f * .08, 2.0, .88)


def glass():
    n = spectral(59, 2.8, 1, 6)
    return layer(1 + n * .01, n, .25, .06 + np.clip(n, 0, 3) * .01)


def carpaint():
    f = spectral(60, 0, 120)
    return layer(1 + f * .012, f, .03, .24)


def rubber():
    n = spectral(61, .6, 30)
    return layer(1 + n * .03, n, .4, .84 + n * .02)


def panel():                                    # tile = 2.4 m: precast panels, 2 x 1, joints + tie holes
    u = xx * 2 % 1; g = smooth(.002, .006, np.minimum(np.minimum(u, 1 - u) * .5, np.minimum(yy, 1 - yy)))
    big = spectral(62, 2.6, 1, 14); f = spectral(63, 1.0, 24); st = spectral(64, 2.0, 2, 70, (1, .07))
    hole = np.ones_like(xx)
    for cx in (.2, .8):
        for cy in (.25, .75): hole = np.minimum(hole, smooth(.006, .011, np.hypot((u - cx) * .5, yy - cy)))
    return layer((.62 + .38 * g) * (.8 + .2 * hole) + big * .035 + f * .02 + st * .022, g * 1.4 + hole + f * .06, 1.8, .84)


def leaflitter():                               # tile = 1 m
    H, v, m = blades(65, 1300, .085, .024, np.pi, .35); w = v * 7.1 % 1; f = spectral(68, 1.4, 10)
    return layer(.3 + H * .5 + v * .45 + f * .03, H * 1.2, 2.4, .95, (1 + (w - .5) * .22, 1, 1 - (w - .5) * .2))


LAYERS = [plain, asphalt, concrete, grass, soil, sand, gravel, render, brick, weatherboard, rooftile, corrugated, timber,
          paintedmetal, steel, fabric, skin, foliage, bark, carpet, floortile, pavers, glass, carpaint, rubber, panel, leaflitter]


def save(name, strip, quality):
    h, w, _ = strip.shape
    img = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = 'Non-Color'
    px = np.ones((h, w, 4), np.float32); px[..., :3] = strip
    img.pixels.foreach_set(px.ravel())
    s = bpy.context.scene
    s.view_settings.view_transform = 'Raw'
    s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.color_mode = 'RGB'; s.render.image_settings.quality = quality
    path = os.path.join(OUT, name + '.webp')
    img.save_render(path, scene=s)
    print(f'[tex] {name}: {w}x{h} {os.path.getsize(path) / 1e6:.2f} MB')


a, d = [], []
for f in LAYERS:
    x, y = f()
    # Neutral on average, so the palette colour stays the colour you see.
    x = np.clip(x * (0.5 / x.reshape(-1, 3).mean(0)), 0, 1)
    a.append(x); d.append(y)
save('surf_albedo', np.concatenate(a), 90)
save('surf_detail', np.concatenate(d), 95)
json.dump([f.__name__ for f in LAYERS], open(os.path.join(OUT, 'surf_layers.json'), 'w'))
print('[tex] layers', len(LAYERS))
