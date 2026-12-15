"""Build the 23 school x 8 Matrix family HUD sheet. Run with Python and Pillow."""
import json
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageColor

ROOT = Path(__file__).resolve().parents[1]
rows = json.loads((ROOT / 'shared/matrix.generated.js').read_text().split('MATRIX_ROWS = ')[1].replace(',\n];', ']'))
# Each school owns its central rune. Each family has a different frame.
runes = {
    'fire': '49,20 68,47 67,65 53,76 35,70 30,54 38,39 45,48 49,20/44,72 51,51 59,70',
    'frost': '50,23 50,77/26,36 74,64/26,64 74,36/40,27 50,37 60,27/40,73 50,63 60,73',
    'storm': '56,21 30,55 47,54 40,79 71,41 54,44 60,21',
    'water': '25,63 35,45 48,33 64,31 74,40 56,40 48,51 57,60 69,55 63,68 40,69 25,63',
    'earth': '22,65 43,29 54,48 62,36 78,65 22,65/36,44 44,48 49,40',
    'crystal': '50,21 71,41 50,79 29,41 50,21/29,41 71,41/50,21 43,41 50,79 57,41 50,21',
    'wind': '25,42 58,42 65,35 58,28 48,34/31,53 70,53 76,46/42,64 60,64 65,71 56,76',
    'sound': '24,45 24,55/37,34 37,66/50,23 50,77/63,34 63,66/76,45 76,55',
    'nature': '28,73 58,43/35,64 31,46 43,33 70,27 65,53 55,65 35,64/46,55 59,55',
    'poison': '37,27 63,27/42,28 42,43 27,66 32,72 68,72 73,66 58,43 58,28/37,54 63,54',
    'light': '50,20 57,43 80,50 57,57 50,80 43,57 20,50 43,43 50,20/30,30 36,36/70,70 64,64/70,30 64,36/30,70 36,64',
    'holy': '45,25 55,25 55,39 71,39 71,49 55,49 55,73 45,73 45,49 29,49 29,39 45,39 45,25',
    'cosmic': '25,70 30,48 53,28 70,28 70,42 53,64 25,70/25,30 30,53 53,72 70,72 70,58 53,36 25,30',
    'gravity': '49,48 56,53 54,62 43,66 31,58 30,41 46,29 63,32 74,47 71,63 58,76',
    'shadow': '62,25 43,28 30,43 34,62 47,73 64,71 75,57 60,59 47,46 51,33 62,25',
    'void': '50,24 74,38 74,62 50,76 26,62 26,38 50,24/26,38 52,47 74,38/52,47 50,76',
    'blood': '50,22 70,52 69,65 58,75 42,75 31,65 30,52 50,22/39,54 40,62 47,67',
    'arcane': '50,23 74,64 26,64 50,23/50,77 74,36 26,36 50,77',
    'illusion': '21,50 35,36 50,31 65,36 79,50 65,64 50,69 35,64 21,50/50,35 60,50 50,65 40,50 50,35',
    'time': '30,25 70,25 63,40 37,60 30,75 70,75 63,60 37,40 30,25/38,66 62,66',
    'motion': '24,32 42,50 24,68/41,32 59,50 41,68/58,32 76,50 58,68',
    'tech': '31,31 69,31 69,69 31,69 31,31/42,42 58,42 58,58 42,58 42,42/50,22 50,31/50,69 50,78/22,50 31,50/69,50 78,50',
    'force': '25,36 39,50 25,64/75,36 61,50 75,64/50,24 50,42/50,58 50,76/41,50 59,50',
}


# Families are the primary cue at 36 px. The lower medallion distinguishes
# schools with similar accents within an Oath (Light/Holy, Wind/Sound).
families = [
    '50,18 22,64 78,64 50,18/27,37 50,56 73,37 27,37',
    '22,30 33,60 67,60 78,30 60,43 50,21 40,43 22,30/33,69 67,69',
    '50,18 74,29 68,55 50,69 32,55 26,29 50,18/62,50 61,38 39,38/47,29 38,38 47,47',
    '20,60 20,38 34,38 34,60 43,60 43,20 57,20 57,60 66,60 66,38 80,38 80,60/23,67 77,67',
    '50,14 56,35 74,23 62,41 83,47 62,52 72,68 50,56 28,68 38,52 17,47 38,41 26,23 44,35 50,14',
    '23,67 69,24/44,28 73,21 67,50/24,42 33,33/48,65 63,51',
    '40,58 30,63 20,53 24,42 39,28 50,29 57,37 53,46/60,32 71,26 80,35 77,47 61,62 50,62 43,52 47,44/40,55 60,35',
    '50,20 63,42 50,67 37,42 50,20/36,42 19,25 21,44 35,52/64,42 81,25 79,44 65,52/25,55 40,65/75,55 60,65',
]


def tile(school, color, family):
    rgb = ImageColor.getrgb(color)
    dark = (10, 14, 22)
    image = Image.new('RGB', (300, 300), dark)
    pen = ImageDraw.Draw(image)
    def path(points, width=4, ink=rgb):
        pen.line([(round(3*x), round(3*y)) for x,y in points], ink, width=3*width, joint='curve')
    def polar(i, count, r):
        t = i * math.tau / count
        return (50+r*math.sin(t), 50-r*math.cos(t))
    count = [3, 5, 6, 4, 8, 4, 6, 9][family]
    for i in range(count):
        path([polar(i,count,43),polar(i+.5,count,46),polar(i+1,count,43)], 1)
        if family == 0:
            path([polar(i,count,45),polar(i+1,count,45)], 2)
        if family == 5:
            path([polar(i,count,43),polar(i,count,31)], 3)
        elif family == 6:
            path([polar(i,count,35),polar(i+.5,count,44),polar(i+1,count,35)], 2)
        else:
            path([polar(i-.25,count,36),polar(i,count,44),polar(i+.25,count,36)], 3)
    for stroke in families[family].split('/'):
        points = [tuple(map(int,p.split(','))) for p in stroke.split()]
        path(points, 9, dark)
        path(points, 6)
        path(points, 2, (255, 247, 209))
    pen.ellipse((104, 204, 196, 296), fill=dark, outline=rgb, width=4)
    for stroke in runes[school].split('/'):
        points = [(50 + (x-50)*.40, 83+(y-50)*.40)
                  for x,y in (map(int, p.split(',')) for p in stroke.split())]
        path(points, 2)
    from PIL import ImageChops
    return ImageChops.add(image, image.filter(ImageFilter.GaussianBlur(12))).resize((80, 80), Image.Resampling.LANCZOS)


sheet = Image.new('RGB', (8*80, len(rows)*80))
for index, (school, color, *_) in enumerate(rows):
    for col in range(8):
        sheet.paste(tile(school, color, col), (80*col, 80*index))
sheet.save(ROOT / 'game/public/ui/matrix-sigils.webp', quality=86)
