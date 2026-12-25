"""Fetch the 4K masters specified by Poly Haven. Prepare compact GPU maps."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import subprocess
from urllib.request import Request, urlopen

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / "game/public/assets/estates"
CACHE = HERE / "masters"
CACHE.mkdir(exist_ok=True)
OUT.mkdir(exist_ok=True)


def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": "Aetherion/1.0 (github.com/jrmoyler/Aetherion-The-Fifteen-Oaths)"}), timeout=120) as response:
        return response.read()


def material(pair):
    tag, name = pair
    metadata = CACHE / (name + ".json")
    if not metadata.exists():
        metadata.write_bytes(fetch("https://api.polyhaven.com/files/" + name))
    manifest = json.loads(metadata.read_text())
    (OUT / 'ultra').mkdir(exist_ok=True)
    for channel, dest in [('Diffuse', 'base'), ('nor_gl', 'normal'), ('arm', 'arm'), ('Displacement', 'height')]:
        asset = manifest[channel]['4k']['jpg']
        image = CACHE / asset['url'].split('/')[-1]
        if not image.exists():
            image.write_bytes(fetch(asset['url']))
        if hashlib.md5(image.read_bytes()).hexdigest() != asset['md5']:
            raise ValueError(f'Invalid scan {image}')
        if dest == 'base':
            subprocess.run(['convert', str(image), '-strip', '-quality', '77',
                            str(OUT / 'ultra' / f'{tag}.webp')], check=True)
        size = '1024' if dest in ('base', 'normal') else '512'
        subprocess.run(['convert', str(image), '-resize', size, '-strip', '-quality', '88',
                        str(OUT / f'{tag}-{dest}.webp')], check=True)


if __name__ == '__main__':
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(material, [('path', 'cobblestone_floor_08'), ('timber', 'weathered_planks'), ('bank', 'mossy_rock')]))
