"""Build a smaller radiance probe for phones, preserving the original linear HDR range.

blender -b --factory-startup -P tools/blender/estates/mobile_light.py
"""
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[3]
source = root / 'runtime/ability-matrix/packs/handcast/public/hdri/spruit_sunrise.hdr'
destination = root / 'game/public/assets/spruit-mobile.hdr'
image = bpy.data.images.load(str(source))
assert tuple(image.size) == (2048, 1024) and image.is_float
image.scale(512, 256)
image.file_format = 'HDR'
image.filepath_raw = str(destination)
image.save()
