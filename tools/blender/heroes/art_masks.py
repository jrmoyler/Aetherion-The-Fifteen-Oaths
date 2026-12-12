"""Cut the four turnaround views out of a hero reference sheet.

Run with Blender's bundled Python (numpy, scipy, scikit-image, Pillow):
  python art_masks.py reference-088 out_dir
Writes <view>_rgb.png and <view>_mask.png for front, back, side and three_quarter.
"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[3] / 'assets/references'
# Panel boxes (x0, y0, x1, y1) on the 1536x1024 turnaround layout.
PANELS = {'front': (60, 45, 440, 618), 'back': (410, 45, 780, 618),
          'side': (790, 45, 1110, 618), 'three_quarter': (1110, 45, 1500, 618),
          'face': (20, 655, 252, 985)}   # the FACE panel's front portrait, ~4x the turnaround's scale


def cut(rgb):
    h, w, _ = rgb.shape
    f = rgb.astype(np.float32)
    # Background: smooth grey gradient. Estimate it per row from the panel edges.
    edge = np.concatenate([f[:, :6], f[:, -6:]], axis=1)
    bg = np.median(edge, axis=1, keepdims=True)
    diff = np.linalg.norm(f - bg, axis=2)
    sat = f.max(2) - f.min(2)
    fg = (diff > 16) | (sat > 14)
    # Floor shadow: a darker copy of the background with no colour of its own.
    ratio = f.mean(2) / np.maximum(1, bg.mean(2))
    shadow = (sat < 12) & (ratio > .55) & (ratio < .97) & (diff < 70)
    shadow[:int(h * .86)] = False                       # only on the floor, below the shins
    fg &= ~shadow
    fg = ndi.binary_opening(fg, iterations=1)
    lab, n = ndi.label(fg)
    if n == 0:
        raise ValueError('no figure found')
    sizes = ndi.sum(fg, lab, range(1, n + 1))
    keep = lab == (1 + int(np.argmax(sizes)))
    keep = ndi.binary_fill_holes(ndi.binary_closing(keep, iterations=2))
    # Drop the soft floor shadow: the lowest rows that are only a thin grey smear.
    rows = np.where(keep.any(1))[0]
    return keep, rows


def main():
    ref, out = sys.argv[1], Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    img = np.asarray(Image.open(ROOT / ref / 'original.png').convert('RGB'))
    info = {}
    for name, (x0, y0, x1, y1) in PANELS.items():
        rgb = img[y0:y1, x0:x1]
        mask, rows = cut(rgb)
        cols = np.where(mask.any(0))[0]
        info[name] = {'box': [x0, y0, x1, y1], 'top': int(rows[0]), 'bottom': int(rows[-1]),
                      'left': int(cols[0]), 'right': int(cols[-1])}
        Image.fromarray(rgb).save(out / f'{name}_rgb.png')
        Image.fromarray((mask * 255).astype(np.uint8)).save(out / f'{name}_mask.png')
    (out / 'views.json').write_text(json.dumps(info, indent=1))
    print(json.dumps(info))


if __name__ == '__main__':
    main()
