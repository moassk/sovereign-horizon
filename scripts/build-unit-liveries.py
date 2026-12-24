#!/usr/bin/env python3
"""Builds one paint scheme per core nation from the stock unit sprites.

    python3 scripts/build-unit-liveries.py [--sheet contact.png]

Writes public/assets/units/liveries/<sprite>_<nation>.webp. Only uniform cloth and vehicle
paint change colour: skin, weapons, boots, tracks, wheels, deep shadows and glints keep the
original pixels. Needs Pillow and numpy.
"""
import argparse
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UNITS = os.path.join(REPO, 'public/assets/units')

# nation: (base paint, camouflage patch colour or None)
SCHEMES = {
    'SAU': ((184, 156, 110), None),            # desert sand
    'ARE': ((192, 174, 138), None),            # light sand
    'IRQ': ((138, 132, 94), None),             # sand-olive
    'EGY': ((188, 162, 104), (118, 86, 56)),   # sand-yellow with brown
    'IRN': ((134, 108, 76), (108, 98, 70)),    # khaki-brown
    'TUR': ((100, 108, 66), None),             # olive green
    'RUS': ((66, 82, 56), None),               # dark green
    'CHN': ((76, 100, 62), (50, 70, 46)),      # forest green
    'USA': ((108, 96, 70), None),              # olive-brown
}

# Areas of each 256px sprite that are never repainted.
KEEP = {
    'infantry': [
        [(121, 52), (146, 52), (146, 69), (128, 69), (121, 62)],  # face
        [(102, 84), (112, 83), (146, 106), (188, 132), (210, 155), (205, 162), (176, 146), (150, 132),
         (126, 112), (102, 93)],  # rifle
        [(84, 136), (96, 136), (96, 156), (86, 156)],  # pistol
        [(76, 208), (102, 208), (102, 240), (76, 240)],  # boots
        [(144, 206), (172, 204), (182, 234), (146, 234)],
    ],
    'special_forces': [
        [(88, 74), (100, 73), (134, 94), (176, 122), (199, 150), (192, 154), (158, 134), (130, 120),
         (108, 96), (88, 88)],  # rifle
        [(68, 134), (82, 134), (84, 148), (70, 148)],  # pistol
        [(68, 214), (92, 214), (92, 250), (68, 250)],  # boots
        [(118, 208), (140, 206), (154, 230), (118, 228)],
    ],
    'tank_western': [
        [(23, 118), (38, 132), (58, 146), (88, 162), (112, 177), (128, 190), (143, 199), (166, 187),
         (174, 190), (152, 207), (122, 206), (60, 168), (27, 138)],
    ],
    'tank_eastern': [
        [(21, 112), (38, 124), (58, 143), (90, 162), (112, 178), (130, 191), (156, 188), (160, 196),
         (128, 212), (92, 196), (50, 160), (21, 128)],
        [(196, 168), (234, 158), (234, 170), (200, 178)],
    ],
    'artillery': [
        [(30, 128), (42, 130), (62, 146), (92, 162), (120, 179), (132, 190), (152, 192), (154, 202),
         (132, 212), (92, 197), (50, 166), (30, 142)],
        [(192, 160), (210, 158), (208, 176), (190, 178)],
        [(216, 160), (246, 164), (246, 184), (216, 182)],  # muzzle brake
    ],
}


def to_lab(rgb):
    c = rgb / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def to_rgb(lab):
    fy = (lab[..., 0] + 16) / 116
    f = np.stack([fy + lab[..., 1] / 500, fy, fy - lab[..., 2] / 200], -1)
    xyz = np.where(f ** 3 > 0.008856, f ** 3, (f - 16 / 116) / 7.787) * np.array([0.95047, 1.0, 1.08883])
    m = np.array([[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.2040, 1.0570]])
    c = np.clip(xyz @ m.T, 0, 1)
    return np.where(c > 0.0031308, 1.055 * c ** (1 / 2.4) - 0.055, 12.92 * c) * 255


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def paint_mask(name, lab):
    """How strongly each pixel is paint or cloth (0..1)."""
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    w = ramp(L, 22, 36) * (1 - ramp(L, 90, 96))  # deep shadows and glints stay
    w *= ramp(b, 6, 13)  # grey metal, rubber and glass carry no tan or olive
    w *= 1 - ramp(a, 11, 17)  # skin and rust are redder than any paint here
    keep = Image.new('L', (1024, 1024), 0)
    draw = ImageDraw.Draw(keep)
    for poly in KEEP[name]:
        draw.polygon([(x * 4, y * 4) for x, y in poly], fill=255)
    keep = keep.resize((256, 256), Image.BOX).filter(ImageFilter.GaussianBlur(1))
    return w * (1 - np.asarray(keep, np.float64) / 255)


def patches(seed):
    """Soft camouflage blobs, the same for every run."""
    rng = np.random.default_rng(seed)
    noise = Image.fromarray((rng.random((14, 14)) * 255).astype(np.uint8), 'L').resize((256, 256), Image.BICUBIC)
    return ramp(np.asarray(noise, np.float64), 138, 160)


def recolour(name, rgba, base, patch):
    lab = to_lab(rgba[..., :3].astype(np.float64))
    w = paint_mask(name, lab) * (rgba[..., 3] > 0)
    L = lab[..., 0]
    mean_l = (L * w).sum() / w.sum()
    mean_ab = (lab[..., 1:] * w[..., None]).sum((0, 1)) / w.sum()

    target = np.broadcast_to(to_lab(np.array(base, np.float64)), lab.shape).copy()
    if patch is not None:
        blend = patches(len(name))[..., None]
        target += (to_lab(np.array(patch, np.float64)) - target) * blend

    out = np.empty_like(lab)
    # Scale lightness around the paint's own average, so shading and panel lines survive.
    out[..., 0] = np.clip(L * (target[..., 0] / mean_l) ** 0.9, 0, 97)
    shade = np.clip(L / mean_l, 0.55, 1.15)[..., None]
    out[..., 1:] = target[..., 1:] * shade + (lab[..., 1:] - mean_ab) * 0.3
    mixed = rgba[..., :3] + (to_rgb(out) - rgba[..., :3]) * w[..., None]
    result = rgba.copy()
    result[..., :3] = np.clip(mixed + 0.5, 0, 255)
    return result


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sheet', help='also write a contact sheet of every version')
    args = ap.parse_args()
    out_dir = os.path.join(UNITS, 'liveries')
    os.makedirs(out_dir, exist_ok=True)
    sheet = Image.new('RGBA', (110 + 150 * len(KEEP), 150 * len(SCHEMES)), (150, 135, 110, 255))
    for col, name in enumerate(KEEP):
        rgba = np.asarray(Image.open(os.path.join(UNITS, f'{name}.webp')).convert('RGBA'))
        for row, (nation, (base, patch)) in enumerate(SCHEMES.items()):
            img = Image.fromarray(recolour(name, rgba, base, patch), 'RGBA')
            img.save(os.path.join(out_dir, f'{name}_{nation}.webp'), 'WEBP', quality=92, method=6)
            sheet.alpha_composite(img.resize((150, 150), Image.LANCZOS), (110 + 150 * col, 150 * row))
            # the infantry and tank again at the size the map draws them
            if col in (0, 2):
                sheet.alpha_composite(img.resize((40, 40), Image.LANCZOS), (8 + 24 * col, 150 * row + 55))
            ImageDraw.Draw(sheet).text((8, 150 * row + 20), nation, fill=(0, 0, 0, 255))
    if args.sheet:
        sheet.convert('RGB').save(args.sheet)


if __name__ == '__main__':
    main()
