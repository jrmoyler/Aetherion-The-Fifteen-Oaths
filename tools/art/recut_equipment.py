"""Set the painted equipment sheet on a true grid.   python3 tools/art/recut_equipment.py SOURCE.webp

The painting's rules are not evenly spaced (rows step 194 px and the last is 228), so reading it as 5 x 8 equal cells
cut the tops off every picture and let its neighbour in. SOURCE is the 992 x 1586 painting (git show f272d60:game/public/ui/equipment-atlas.webp).
"""
import os, sys
import numpy as np
from PIL import Image
X = [(3, 199), (205, 396), (402, 592), (598, 788), (795, 987)]
Y = [(2, 186), (192, 380), (386, 574), (580, 768), (774, 962), (968, 1157), (1163, 1350), (1356, 1582)]
src = Image.open(sys.argv[1]).convert('RGB'); assert src.size == (992, 1586); out = Image.new('RGB', (1000, 1600))
for n in range(40):
    (x0, x1), (y0, y1) = X[n % 5], Y[n // 5]; s = min(x1 - x0, y1 - y0); x = x0 + (x1 - x0 - s) // 2; y = y0 + (y1 - y0 - s) // 2
    im = src.crop((x, y, x + s, y + s)).resize((192, 192), Image.LANCZOS); out.paste(Image.fromarray(np.pad(np.asarray(im), ((4, 4), (4, 4), (0, 0)), mode='edge')), (n % 5 * 200, n // 5 * 200))
out.save(os.path.join(os.path.dirname(__file__), '../../game/public/ui/equipment-atlas.webp'), quality=88, method=6)
