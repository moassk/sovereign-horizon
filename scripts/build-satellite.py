#!/usr/bin/env python3
"""Builds the offline satellite ground images in public/data/.

    python3 scripts/build-satellite.py [--cache DIR] [--out DIR]

Sources (both public domain) are downloaded into --cache, which must be outside the
repository; they are never committed:
  * colour: NASA Blue Marble (4096x2048)
  * relief: Natural Earth II with shaded relief and water (16200x8100, about 390 MB)

Coastlines are cut from the same `world-atlas` 50m polygons as the in-game borders, so the
two always line up. Output is Web Mercator, matching the corner coordinates in WorldMap.tsx.
Needs Pillow and numpy.
"""
import argparse
import json
import math
import os
import tempfile
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

Image.MAX_IMAGE_PIXELS = None

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCES = {
    'blue.jpg': 'https://raw.githubusercontent.com/vasturiano/three-globe/master/example/img/earth-blue-marble.jpg',
    'ne2.tif': 'https://raw.githubusercontent.com/nvkelso/natural-earth-raster/master/10m_rasters/NE2_LR_LC_SR_W/NE2_LR_LC_SR_W.tif',
}
MAX_LAT = 85.051129
WORLD = (-180.0, 180.0, MAX_LAT, -MAX_LAT)  # west, east, north, south
MIDEAST = (24.0, 66.0, 42.0, 10.0)
SATURATION = 0.82
RELIEF_STRENGTH = 1.5
RELIEF_LIMIT = (0.6, 1.4)
RELIEF_BLUR_DEG = 0.3
OCEAN = np.array([0x2C, 0x4A, 0x63], np.float32)
OCEAN_MIX = 0.68  # share of the ocean token mixed into Blue Marble's near-black sea


def fetch(cache):
    for name, url in SOURCES.items():
        path = os.path.join(cache, name)
        if not os.path.exists(path):
            print('downloading', name)
            urllib.request.urlretrieve(url, path + '.part')
            os.replace(path + '.part', path)


def land_rings():
    """Outer rings of every country polygon in world-atlas, date-line rings unwrapped."""
    with open(os.path.join(REPO, 'node_modules/world-atlas/countries-50m.json')) as f:
        topo = json.load(f)
    (sx, sy), (tx, ty) = topo['transform']['scale'], topo['transform']['translate']
    arcs = []
    for arc in topo['arcs']:
        pts = np.cumsum(np.array(arc, np.float64), axis=0)
        arcs.append(pts * (sx, sy) + (tx, ty))
    rings = []
    for geom in topo['objects']['countries']['geometries']:
        polys = geom.get('arcs', [])
        if geom.get('type') == 'Polygon':
            polys = [polys]
        for poly in polys:
            for index, refs in enumerate(poly):
                parts = [arcs[i] if i >= 0 else arcs[~i][::-1] for i in refs]
                ring = np.concatenate([p if k == 0 else p[1:] for k, p in enumerate(parts)])
                polar = ring[:, 1].max() < -60
                if index and not polar:  # holes are enclaves, filled by their own country
                    continue
                if polar and np.ptp(ring[:, 0]) > 350:
                    rings.append(close_at_pole(ring))
                    continue
                if not polar and np.abs(np.diff(ring[:, 0])).max(initial=0) > 180:
                    ring = ring.copy()
                    ring[ring[:, 0] < 0, 0] += 360
                rings.append(ring)
    return rings


def close_at_pole(ring):
    """The Antarctic coast runs right round the globe: cut it at the date line and close south."""
    ring = ring[:-1]
    cut = int(np.argmax(np.abs(np.diff(ring[:, 0], append=ring[:1, 0]))))
    ring = np.roll(ring, -(cut + 1), axis=0)
    return np.concatenate([ring, [[ring[-1, 0], -90], [ring[0, 0], -90]]])


def merc(lat):
    return np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))


def land_mask(rings, bounds, width, height, mercator=True, supersample=2):
    west, east, north, south = bounds
    w, h = width * supersample, height * supersample
    img = Image.new('L', (w, h), 0)
    draw = ImageDraw.Draw(img)
    top = merc(north) if mercator else north
    bottom = merc(south) if mercator else south
    for ring in rings:
        lat = np.clip(ring[:, 1], -89.9, 89.9)
        ys = (top - (merc(lat) if mercator else lat)) / (top - bottom) * h
        for shift in (0, -360):
            if shift and ring[:, 0].max() <= 180:
                continue
            xs = (ring[:, 0] + shift - west) / (east - west) * w
            if xs.max() < 0 or xs.min() > w:
                continue
            draw.polygon(list(zip(xs.tolist(), ys.tolist())), fill=255)
    return img.resize((width, height), Image.BOX) if supersample > 1 else img


def box_sum(a, r, axis):
    """Running window sum of width 2r+1; wraps east-west, clamps north-south."""
    pad = [(r + 1, r) if i == axis else (0, 0) for i in range(a.ndim)]
    c = np.cumsum(np.pad(a, pad, mode='wrap' if axis == 1 else 'edge'), axis=axis, dtype=np.float64)
    n = a.shape[axis]
    hi = c.take(range(2 * r + 1, 2 * r + 1 + n), axis=axis)
    lo = c.take(range(0, n), axis=axis)
    return (hi - lo).astype(np.float32)


def blur(a, r):
    for _ in range(3):
        a = box_sum(box_sum(a, r, 1), r, 0) / float((2 * r + 1) ** 2)
    return a


def relief_factor(path, rings):
    """Natural Earth brightness divided by its blurred (land-only) brightness."""
    lum = np.asarray(Image.open(path).convert('L'), np.float32)
    h, w = lum.shape
    land = np.asarray(land_mask(rings, (-180, 180, 90, -90), w, h, mercator=False, supersample=1), np.float32) / 255
    r = max(1, round(RELIEF_BLUR_DEG * w / 360))
    weighted = blur(lum * land, r)
    weight = blur(land, r)
    mean = np.where(weight > 0.02, weighted / np.maximum(weight, 1e-6), lum)
    ratio = lum / np.maximum(mean, 1)
    del weighted, weight, mean
    factor = np.clip(1 + RELIEF_STRENGTH * (ratio - 1), *RELIEF_LIMIT)
    factor[land < 0.5] = 1
    return factor.astype(np.float32)


def fill_from(colour, known):
    """Extends the known pixels over the unknown ones (pull-push pyramid)."""
    weight = known.astype(np.float32)[..., None]
    data = colour * weight
    levels = [(data, weight)]
    while min(data.shape[:2]) > 1:
        h, w = data.shape[0] // 2 * 2, data.shape[1] // 2 * 2
        data = sum(data[i:h:2, j:w:2] for i in (0, 1) for j in (0, 1))
        weight = sum(weight[i:h:2, j:w:2] for i in (0, 1) for j in (0, 1))
        scale = np.minimum(1, 1 / np.maximum(weight, 1e-6))
        data, weight = data * scale, weight * scale
        levels.append((data, weight))
    out = levels[-1][0] / np.maximum(levels[-1][1], 1e-6)
    for data, weight in reversed(levels[:-1]):
        h, w = data.shape[:2]
        up = np.repeat(np.repeat(out, 2, 0), 2, 1)
        up = np.pad(up, ((0, max(0, h - up.shape[0])), (0, max(0, w - up.shape[1])), (0, 0)), mode='edge')[:h, :w]
        out = data + up * (1 - np.minimum(weight, 1))
    return out


def colour_layers(path, rings):
    """Blue Marble split into a land picture and a sea picture, so neither bleeds at the coast."""
    img = Image.open(path).convert('RGB')
    w, h = img.size
    mask = land_mask(rings, (-180, 180, 90, -90), w, h, mercator=False, supersample=4)
    land_known = np.asarray(mask.filter(ImageFilter.MinFilter(3))) > 250
    sea_known = np.asarray(mask.filter(ImageFilter.MaxFilter(5))) < 5
    bm = np.asarray(img, np.float32)
    land = fill_from(bm, land_known)
    sea = fill_from(bm, sea_known)
    gray = land @ np.array([0.299, 0.587, 0.114], np.float32)
    land = gray[..., None] + (land - gray[..., None]) * SATURATION
    # A gentle lift so forests stay readable under the border lines.
    land = 255 * np.clip(land / 255, 0, 1) ** 0.9
    sea = sea + (OCEAN - sea) * OCEAN_MIX
    # Lakes are almost black in Blue Marble (far darker than any forest).
    lake = np.clip((24 - bm.max(axis=2)) / 10, 0, 1) * land_known
    land += (sea - land) * lake[..., None]
    return land.astype(np.float32), sea.astype(np.float32)


def project(src, bounds, width, height):
    """Resamples a global equirectangular array into a Mercator window."""
    west, east, north, south = bounds
    sh, sw = src.shape[:2]
    x0, x1 = (west + 180) / 360 * sw, (east + 180) / 360 * sw
    channels = [src] if src.ndim == 2 else [src[..., i] for i in range(src.shape[2])]
    top, bottom = merc(north), merc(south)
    ys = top - (np.arange(height) + 0.5) / height * (top - bottom)
    lat = np.degrees(2 * np.arctan(np.exp(ys)) - np.pi / 2)
    row = np.clip((90 - lat) / 180 * sh - 0.5, 0, sh - 1)
    r0 = np.floor(row).astype(np.int64)
    r1 = np.minimum(r0 + 1, sh - 1)
    t = (row - r0).astype(np.float32)[:, None]
    out = []
    for ch in channels:
        wide = np.asarray(Image.fromarray(ch, 'F').resize((width, sh), Image.BICUBIC, box=(x0, 0, x1, sh)), np.float32)
        out.append(wide[r0] * (1 - t) + wide[r1] * t)
    return out[0] if src.ndim == 2 else np.stack(out, axis=-1)


def render(rings, factor, land, sea, bounds, width, height):
    mask = np.asarray(land_mask(rings, bounds, width, height), np.float32) / 255
    out = project(sea, bounds, width, height)
    ground = project(land, bounds, width, height) * project(factor, bounds, width, height)[..., None]
    out += (ground - out) * mask[..., None]
    del ground, mask
    return Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8), 'RGB')


def feather(width, height, edge=0.07):
    def ramp(n):
        d = np.minimum(np.arange(n), np.arange(n)[::-1]) / (edge * width)
        d = np.clip(d, 0, 1)
        return d * d * (3 - 2 * d)

    return Image.fromarray((np.outer(ramp(height), ramp(width)) * 255).astype(np.uint8), 'L')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', default=os.path.join(tempfile.gettempdir(), 'sh2000-satellite'))
    ap.add_argument('--out', default=os.path.join(REPO, 'public/data'))
    args = ap.parse_args()
    cache = os.path.abspath(args.cache)
    if cache.startswith(REPO + os.sep):
        raise SystemExit('--cache must be outside the repository')
    os.makedirs(cache, exist_ok=True)
    fetch(cache)

    rings = land_rings()
    factor = relief_factor(os.path.join(cache, 'ne2.tif'), rings)
    land, sea = colour_layers(os.path.join(cache, 'blue.jpg'), rings)

    def save(img, name, quality):
        path = os.path.join(args.out, name)
        img.save(path, 'WEBP', quality=quality, method=6)
        print(f'{name}: {img.width}x{img.height}, {os.path.getsize(path) / 1e6:.2f} MB')

    world = render(rings, factor, land, sea, WORLD, 8192, 8192)
    save(world, 'satellite_world.webp', 86)
    save(world.resize((4096, 4096), Image.LANCZOS), 'satellite_world_low.webp', 84)

    w, e, n, s = MIDEAST
    mw = 4096
    mh = round(mw * float(merc(n) - merc(s)) / math.radians(e - w))
    patch = render(rings, factor, land, sea, MIDEAST, mw, mh)
    patch = patch.filter(ImageFilter.UnsharpMask(radius=1.6, percent=55, threshold=2))
    patch.putalpha(feather(mw, mh))
    save(patch, 'satellite_mideast.webp', 88)


if __name__ == '__main__':
    main()
