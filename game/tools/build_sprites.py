"""Build Gromnica's enemy sprite atlas from NightBrand sprite sheets.

Usage: python3 game/tools/build_sprites.py /path/to/wyprawa

Reads the sheets from the built NightBrand game (wyprawa/gra/assets), cuts the
frames Gromnica uses, trims them, scales them to Gromnica's size and packs them
into game/assets/sprites.webp. Frame data goes to game/assets/sprites.js
(a script, not JSON, so the game also works when opened from a file).
"""

import json
import os
import re
import sys

from PIL import Image

OUT_SCALE = 4  # atlas pixels per world pixel

# grid = columns, rows of the source sheet; ref = frames that set scale and feet
# line; h = height of the ref frames in world pixels; faces = 1 if the art looks
# right.
SPEC = {
    'utopiec': {
        'key': 'mob_drowner', 'grid': (4, 2), 'h': 36, 'faces': 1,
        'ref': [(2, 0), (3, 0)],
        'anims': {'rise': [(0, 0), (1, 0)], 'walk': [(2, 0), (3, 0)], 'attack': [(0, 1), (1, 1)],
                  'death': [(2, 1), (3, 1)]},
    },
    'bies': {
        'key': 'mob_bies', 'grid': (4, 2), 'h': 46, 'faces': 1,
        'ref': [(0, 0), (1, 0), (2, 0), (3, 0)],
        'anims': {'walk': [(0, 0), (1, 0), (2, 0), (3, 0)], 'attack': [(0, 1), (1, 1)],
                  'death': [(2, 1), (3, 1)]},
    },
    'ognik': {
        'key': 'mob_wisp', 'grid': (4, 2), 'h': 22, 'faces': 1,
        'ref': [(0, 0), (1, 0), (2, 0), (3, 0)],
        'anims': {'walk': [(0, 0), (1, 0), (2, 0), (3, 0)], 'attack': [(0, 1), (1, 1)],
                  'death': [(2, 1), (3, 1)]},
    },
    'strzyga': {
        'key': 'strzyga', 'grid': (2, 3), 'h': 70, 'faces': 1,
        'ref': [(0, 0), (1, 0)],
        'anims': {'walk': [(0, 0), (1, 0)], 'scream': [(0, 1)], 'slash': [(1, 1)], 'burst': [(0, 2)],
                  'death': [(0, 2), (1, 2)]},
    },
    'strzyga2': {
        'key': 'strzyga_b', 'grid': (2, 3), 'scale_of': 'strzyga', 'faces': 1,
        'ref': [(0, 0), (1, 0)],
        'anims': {'crawl': [(0, 0), (1, 0)], 'leap': [(0, 1)], 'land': [(1, 1)], 'raise': [(0, 2)],
                  'roar': [(1, 2)]},
    },
}


def sheet_paths(gra):
    """Map sheet keys to files, read from the built game's asset table."""
    found = {}
    for name in os.listdir(os.path.join(gra, 'assets')):
        if name.endswith('.js'):
            text = open(os.path.join(gra, 'assets', name), encoding='utf-8', errors='ignore').read()
            found.update(re.findall(r'"([A-Za-z0-9_]+)":"(assets/[a-z]+/[0-9a-f]{64}\.\w+)"', text))
    return found


def cells(img, grid):
    cw, ch = img.width // grid[0], img.height // grid[1]
    return cw, ch


def bbox(img, grid, c, r):
    cw, ch = cells(img, grid)
    cell = img.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
    alpha = cell.getchannel('A').point(lambda a: 255 if a > 10 else 0)
    return cell, alpha.getbbox()


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else '../wyprawa'
    gra = os.path.join(root, 'gra')
    here = os.path.dirname(os.path.abspath(__file__))
    out_dir = os.path.join(here, '..', 'assets')
    os.makedirs(out_dir, exist_ok=True)
    paths = sheet_paths(gra)
    frames = []  # (type, anim, index, image, ox, oy)
    scales = {}
    meta = {}
    for name, spec in SPEC.items():
        img = Image.open(os.path.join(gra, paths[spec['key']])).convert('RGBA')
        refs = [bbox(img, spec['grid'], c, r)[1] for c, r in spec['ref']]
        ref_h = max(b[3] - b[1] for b in refs)
        feet = max(b[3] for b in refs)
        center = sum((b[0] + b[2]) / 2 for b in refs) / len(refs)
        if 'scale_of' in spec:
            scale = scales[spec['scale_of']]
        else:
            scale = spec['h'] * OUT_SCALE / ref_h
        scales[name] = scale
        meta[name] = {'faces': spec['faces'], 'anims': {}}
        for anim, cl in spec['anims'].items():
            meta[name]['anims'][anim] = []
            for c, r in cl:
                cell, b = bbox(img, spec['grid'], c, r)
                part = cell.crop(b)
                w = max(1, round(part.width * scale))
                h = max(1, round(part.height * scale))
                part = part.resize((w, h), Image.LANCZOS)
                ox = round((b[0] - center) * scale)
                oy = round((b[1] - feet) * scale)
                frames.append((name, anim, part, ox, oy))
    # shelf packing
    width = 2048
    x = y = row_h = 0
    placed = []
    for f in sorted(frames, key=lambda f: -f[2].height):
        im = f[2]
        if x + im.width > width:
            x, y, row_h = 0, y + row_h + 2, 0
        placed.append((f, x, y))
        x += im.width + 2
        row_h = max(row_h, im.height)
    atlas = Image.new('RGBA', (width, y + row_h))
    order = {id(f): i for i, f in enumerate(frames)}
    rects = [None] * len(frames)
    for f, px, py in placed:
        atlas.paste(f[2], (px, py))
        rects[order[id(f)]] = (f, px, py)
    for f, px, py in rects:
        name, anim, im, ox, oy = f
        meta[name]['anims'][anim].append([px, py, im.width, im.height, ox, oy])
    atlas.save(os.path.join(out_dir, 'sprites.webp'), quality=90, method=6)
    data = {'scale': OUT_SCALE, 'types': meta}
    with open(os.path.join(out_dir, 'sprites.js'), 'w', encoding='utf-8') as fh:
        fh.write('// Generated by tools/build_sprites.py from NightBrand sheets. Do not edit.\n')
        fh.write('window.GROMNICA_SPRITES = ' + json.dumps(data, separators=(',', ':')) + ';\n')
    print('atlas', atlas.size, 'frames', len(frames))


if __name__ == '__main__':
    main()
