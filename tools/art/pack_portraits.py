"""Pack the thirty hero busts of portraits.mjs into game/public/ui/hero-portraits.webp (5 x 6 cells of 264 px, 4 px bleed),
and the full-length figures (NAME-full.png, alpha) into game/public/ui/hero/NAME.webp at 760 px tall. Give NAMEs after WORKDIR to do only those figures."""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); out = Image.new('RGB', (5 * 264, 6 * 264))
full = f'{root}/game/public/ui/hero'; os.makedirs(full, exist_ok=True)
for n in range(30):
    name = f"oath-{n // 2 + 1:02d}-{'sorcerer' if n % 2 else 'ninja'}"
    if os.path.exists(f'{sys.argv[1]}/portraits/{name}-full.png') and (len(sys.argv) < 3 or name in sys.argv[2:]):
        figure = Image.open(f'{sys.argv[1]}/portraits/{name}-full.png'); figure = figure.crop(figure.getbbox()); figure.resize((round(figure.width * 760 / figure.height), 760), Image.LANCZOS).save(f'{full}/{name}.webp', quality=82, method=6)
if len(sys.argv) > 2: sys.exit()
for n in range(30):
    im = Image.open(f"{sys.argv[1]}/portraits/oath-{n // 2 + 1:02d}-{'sorcerer' if n % 2 else 'ninja'}.png").convert('RGB').resize((256, 256), Image.LANCZOS).filter(ImageFilter.UnsharpMask(.8, 45, 2))
    out.paste(Image.fromarray(np.pad(np.asarray(im), ((4, 4), (4, 4), (0, 0)), mode='edge')), (n % 5 * 264, n // 5 * 264))
out.save(f'{root}/game/public/ui/hero-portraits.webp', quality=86, method=6)
