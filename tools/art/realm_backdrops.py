#!/usr/bin/env python3
"""Cut the covenant screen's backdrops out of the realm paintings (references 099-113).

Each cut leaves out the study insets and the page furniture, paints the scale figure back into the floor from the
stones beside it, and is kept at the painting's own size: the screens that want a soft
backdrop soften it themselves.
Run from the repository root: python3 tools/art/realm_backdrops.py [ROOT holding assets/references]
"""
import json, sys
import numpy as np
from PIL import Image

SOURCE = sys.argv[1] if len(sys.argv) > 1 else '.'
U = 2.4          # the boxes below were read off a 640px-wide strip of the lower page
TOP = 640
CUTS = {         # oath: (reference, painting box, boxes to paint out)
    14: (99, (2, 12, 498, 122), [(200, 88, 224, 140)]), 13: (100, (2, 36, 476, 130), [(190, 100, 214, 150)]),
    15: (101, (2, 26, 494, 130), [(162, 98, 188, 152)]), 12: (102, (4, 24, 514, 130), [(184, 108, 200, 138)]),
    11: (103, (4, 14, 476, 130), [(210, 70, 230, 106)]), 10: (104, (4, 18, 448, 130), [(234, 102, 252, 144)]),
    9: (105, (4, 18, 524, 125), [(266, 84, 284, 114)]), 8: (106, (4, 14, 634, 104), [(252, 80, 268, 113)]),
    7: (107, (4, 42, 480, 135), [(208, 104, 224, 132)]), 6: (108, (4, 14, 450, 125), [(200, 68, 220, 106)]),
    5: (109, (4, 20, 404, 125), [(198, 90, 216, 126)]), 4: (110, (4, 24, 500, 101), [(280, 86, 294, 106), (2, 22, 76, 37)]),
    3: (111, (4, 28, 456, 130), [(210, 100, 232, 136)]), 2: (112, (4, 26, 634, 98), []), 1: (113, (4, 26, 410, 130), [(306, 100, 322, 130)]),
}
floors = {}
for oath, (ref, box, figures) in sorted(CUTS.items()):
    page = np.asarray(Image.open(f'{SOURCE}/assets/references/reference-{ref:03d}/original.png').convert('RGB'), np.float32).copy()
    for a, b, c, d in figures:
        a, c = int(a * U), int(c * U); b, d = int(b * U) + TOP, int(d * U) + TOP; w = c - a
        t = np.linspace(0, 1, w)[None, :, None]
        left = page[b:d, a - w:a][:, ::-1] if a >= w else None; right = page[b:d, c:c + w][:, ::-1]
        page[b:d, a:c] = right if left is None else left * (1 - t) + right * t
    x0, y0, x1, y1 = [int(v * U) for v in box]
    cut = Image.fromarray(page[y0 + TOP:y1 + TOP, x0:x1].astype(np.uint8))
    cut.save(f'game/public/ui/realm/{oath:02d}.webp', quality=84, method=6)
    floor = np.asarray(cut, np.float32)[-26:, cut.width * 3 // 10:cut.width * 7 // 10].reshape(-1, 3).mean(0)
    floors[f'oath-{oath:02d}'] = '#%02x%02x%02x' % tuple(int(v) for v in floor)
print(json.dumps(floors))
