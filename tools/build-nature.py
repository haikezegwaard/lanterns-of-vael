# Prepares the photo textures for trees, rocks, ground and buildings from two npm packages (both MIT, the textures themselves CC0):
#   mkdir /tmp/ez && cd /tmp/ez && npm pack @dgreenheck/ez-tree && tar xzf *.tgz
#   mkdir /tmp/ep && cd /tmp/ep && npm pack aframe-enviropacks && tar xzf *.tgz
#   python3 -I tools/build-nature.py /tmp/ez/package static/tex /tmp/ep/package
# Bark: Poly Haven (oak) and TextureCan (pine, birch), both CC0. See static/tex/NOTICE.txt.
import sys, os
import numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
env = sys.argv[3] if len(sys.argv) > 3 else None
os.makedirs(out, exist_ok=True)
def bleed(im, rounds=24):
    # spread leaf colour into the transparent surround so mip-maps do not fringe dark or white
    a = np.asarray(im).astype(np.float32); rgb, al = a[..., :3].copy(), a[..., 3] / 255.0
    known = al > .5; acc = rgb * known[..., None]; w = known.astype(np.float32)
    for _ in range(rounds):
        acc2 = acc.copy(); w2 = w.copy()
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            acc2 += np.roll(acc, (dy, dx), (0, 1)); w2 += np.roll(w, (dy, dx), (0, 1))
        fill = (w == 0) & (w2 > 0); acc[fill] = acc2[fill] / w2[fill][:, None]; w[fill] = 1
    mean = rgb[known].mean(0); acc[w == 0] = mean
    res = np.dstack([np.where(known[..., None], rgb, acc), a[..., 3]]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(res, 'RGBA')
def regreen(im):
    # the aspen photo is in autumn colour; the game colours autumn itself, so bring it back to summer green
    a = np.asarray(im.convert('RGBA')).astype(np.float32); hsv = np.asarray(Image.fromarray(a[..., :3].astype(np.uint8)).convert('HSV')).astype(np.float32)
    hsv[..., 0] = 62 + (hsv[..., 0] - 30) * .35; hsv[..., 1] *= .82; hsv[..., 2] *= .68
    rgb = np.asarray(Image.fromarray(hsv.clip(0, 255).astype(np.uint8), 'HSV').convert('RGB')); return Image.fromarray(np.dstack([rgb, a[..., 3]]).astype(np.uint8), 'RGBA')
def cluster(im, fan, seed):
    # one photographed sprig covers only a fifth of its card; fan several copies out from the twig end (bottom centre) so a card reads as a full bough
    N = im.size[0]; rs = np.random.RandomState(seed); outc = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    for i, (ang, sc, shade) in enumerate(fan):
        w = int(N * sc); sp = im.resize((w, w), Image.LANCZOS)
        if rs.rand() < .5: sp = sp.transpose(Image.FLIP_LEFT_RIGHT)
        a = np.asarray(sp).astype(np.float32); a[..., :3] *= shade; sp = Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')
        lay = Image.new('RGBA', (N, N), (0, 0, 0, 0)); lay.paste(sp, ((N - w) // 2, N - w)); lay = lay.rotate(ang, resample=Image.BICUBIC, center=(N // 2, N - 1))
        outc = Image.alpha_composite(outc, lay)
    return outc
FANS = {
    'oak': [(-58, .74, .62), (52, .78, .66), (-30, .9, .78), (26, .88, .8), (-74, .56, .7), (70, .58, .74), (0, 1, 1), (-14, .7, .9), (40, .62, .92)],
    'ash': [(-56, .78, .62), (50, .8, .66), (-28, .92, .78), (24, .9, .8), (-76, .6, .7), (72, .6, .74), (0, 1, 1), (-40, .66, .9), (12, .72, .92), (38, .64, .95)],
    'aspen': [(-54, .76, .64), (50, .8, .68), (-26, .9, .8), (28, .9, .8), (-74, .58, .72), (70, .6, .76), (0, 1, 1), (-38, .68, .92), (14, .7, .94), (42, .62, .96)],
    'pine': [(-52, .72, .66), (48, .74, .7), (-24, .88, .82), (22, .86, .84), (0, 1, 1)],
}
for name in ('oak', 'ash', 'pine', 'aspen'):
    im = Image.open(f'{src}/src/lib/assets/leaves/{name}_color.png').convert('RGBA')
    if name == 'aspen': im = regreen(im)
    im = bleed(cluster(im, FANS[name], 11).resize((768, 768), Image.LANCZOS), 12)
    print(name, 'cover %.2f' % (np.asarray(im)[..., 3] > 128).mean())
    im.save(f'{out}/leaf_{name}.webp', quality=74, method=6, exact=True)
for name in ('oak', 'pine', 'birch'):
    Image.open(f'{src}/src/lib/assets/bark/{name}_color_1k.jpg').convert('RGB').resize((768, 768), Image.LANCZOS).save(f'{out}/bark_{name}.jpg', quality=76, optimize=True)
    Image.open(f'{src}/src/lib/assets/bark/{name}_normal_1k.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{out}/bark_{name}_n.jpg', quality=86, optimize=True)
Image.open(f'{src}/src/app/public/grass.jpg').convert('RGB').save(f'{out}/ground_grass.jpg', quality=74, optimize=True)
Image.open(f'{src}/src/app/public/dirt_color.jpg').convert('RGB').save(f'{out}/ground_dirt.jpg', quality=74, optimize=True)
Image.open(f'{src}/src/app/public/dirt_normal.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{out}/ground_dirt_n.jpg', quality=85, optimize=True)

# ---------- building and ground materials from Poly Haven / ambientCG photos (via aframe-enviropacks) ----------
def load(path, n=1024): return np.asarray(Image.open(f'{env}/asset/{path}').convert('RGB').resize((n, n), Image.LANCZOS)).astype(np.float32)
def save(a, name, q=74): Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGB').save(f'{out}/{name}', quality=q, optimize=True)
def retone(a, mean, sat=1.0, contrast=1.0):
    g = a.mean(2, keepdims=True); a = g + (a - g) * sat; m = a.mean((0, 1)); a = (a - m) * contrast + m; return a * (np.array(mean, np.float32) / a.mean((0, 1)))
def normal_from(h, strength, n=512):
    h = np.asarray(Image.fromarray((h * 255).clip(0, 255).astype(np.uint8)).resize((n, n), Image.LANCZOS)).astype(np.float32) / 255
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    nz = np.ones_like(h); l = np.sqrt(dx * dx + dy * dy + 1); return np.dstack([(-dx / l) * .5 + .5, (dy / l) * .5 + .5, nz / l * .5 + .5]) * 255
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
if env:
    # wood: fine dark grain, lifted to a mid oak so the game's own tints decide how dark a beam is
    def nrot(path):  # a normal map turned a quarter: the picture turns and so do the directions stored in it
        a = np.rot90(np.asarray(Image.open(f'{env}/asset/{path}').convert('RGB').resize((512, 512), Image.LANCZOS)).astype(np.float32)); return np.dstack([a[..., 1], 255 - a[..., 0], a[..., 2]])
    save(np.rot90(retone(load('Wood027_2K-JPG/Wood027_2K_Color.jpg', 768), (186, 150, 110), .75, 1.5)), 'wood.jpg'); save(nrot('Wood027_2K-JPG/Wood027_2K_Normal.jpg'), 'wood_n.jpg', 85)
    # lime plaster: the cracked sandstone photo, bleached
    save(retone(load('sandstone_cracks_2k_jpg/sandstone_cracks_diff_2k.jpg', 768), (196, 188, 170), .3, 1.25), 'plaster.jpg'); Image.open(f'{env}/asset/sandstone_cracks_2k_jpg/sandstone_cracks_nor_2k.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{out}/plaster_n.jpg', quality=85)
    # crags and cliffs
    save(retone(load('mossy_rock_2k_jpg/mossy_rock_diff_2k.jpg'), (118, 120, 104), .85, 1.0), 'rock.jpg'); Image.open(f'{env}/asset/mossy_rock_2k_jpg/mossy_rock_nor_2k.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{out}/rock_n.jpg', quality=85)
    # forest floor and a mossy turf for variety in the meadows
    save(retone(load('forrest_ground_03_2k_jpg/forrest_ground_03_diff_2k.jpg'), (92, 76, 54), 1.0, 1.15), 'ground_forest.jpg', 78)
    save(retone(load('aerial_grass_rock_2k_jpg/aerial_grass_rock_diff_2k.jpg', 512), (86, 96, 50), 1.0, 1.0), 'ground_moss.jpg', 76)
    # masonry and cobbles: our own layout of stones, each stone cut from the rock photo
    grey = retone(load('rock_05_2k_jpg/rock_05_diff_2k.jpg'), (128, 126, 120), .22, 1.3); lum = grey.mean(2) / 255
    N = 1024; yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N
    def hsh(a, b, s): v = np.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return v - np.floor(v)
    # coursed rubble wall: 7 courses, stones of uneven width, each course shifted
    rows = 7; vy = yy * rows; row = np.floor(vy); fy = vy - row
    per = np.where(row % 2 == 0, 4.0, 5.0); ux = xx * per + hsh(row, 1, 3) ; col = np.floor(ux) % per; fx = ux - np.floor(ux)
    idv = hsh(col, row, 5); edge = np.minimum(np.minimum(fx, 1 - fx) * (rows / per) * 1.0, np.minimum(fy, 1 - fy))
    wob = (lum - lum.mean()) * .12; m = smooth(.03, .11, edge + wob); dome = smooth(0, .45, edge)
    tint = (.8 + .4 * idv)[..., None] * np.dstack([1 + (hsh(col, row, 9) - .5) * .1, np.ones_like(idv), 1 - (hsh(col, row, 9) - .5) * .12])
    mortar = np.array([92, 84, 72], np.float32) * (.8 + .4 * lum[..., None])
    wall = mortar * (1 - m[..., None]) + grey * tint * m[..., None] * (.9 + .1 * dome[..., None])
    save(wall, 'stone.jpg'); save(normal_from(m * .6 + dome * .25 + lum * .35 * m, 5.0), 'stone_n.jpg', 85)
    # cobbles: rounded stones on a jittered grid (wraps at the edges)
    C = 13; gx, gy = xx * C, yy * C; ix, iy = np.floor(gx), np.floor(gy); f1 = np.full((N, N), 9.0, np.float32); f2 = f1.copy(); cid = np.zeros((N, N), np.float32)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            cx, cy = ix + dx, iy + dy; wx, wy = cx % C, cy % C; px = cx + .5 + (hsh(wx, wy, 1) - .5) * .8; py = cy + .5 + (hsh(wx, wy, 2) - .5) * .8
            d = np.sqrt((gx - px) ** 2 + (gy - py) ** 2); nearer = d < f1; f2 = np.where(nearer, f1, np.minimum(f2, d)); cid = np.where(nearer, hsh(wx, wy, 3), cid); f1 = np.where(nearer, d, f1)
    gap = f2 - f1; m = smooth(.06, .2, gap + wob * .6); dome = smooth(0, .55, gap) * (1 - smooth(.25, .75, f1) * .25)
    tint = (.78 + .44 * cid)[..., None] * np.dstack([1 + (cid - .5) * .1, np.ones_like(cid), 1 - (cid - .5) * .14])
    earth = np.array([70, 60, 46], np.float32) * (.75 + .5 * lum[..., None])
    cob = earth * (1 - m[..., None]) + grey * tint * m[..., None] * (.82 + .18 * dome[..., None])
    save(cob, 'cobble.jpg'); save(normal_from(m * .5 + dome * .5 + lum * .2 * m, 6.0), 'cobble_n.jpg', 85)
for f in sorted(os.listdir(out)): print(f, os.path.getsize(f'{out}/{f}') // 1024, 'k')
