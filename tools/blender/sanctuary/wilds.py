"""blender -b --factory-startup -P tools/blender/sanctuary/wilds.py -- --sculpts DIR [--out DIR]     (or run it with Blender's own Python)

The carved and built things that stand in the open country (game/src/three/realmLandmarks.js): the couching guardian of the
badlands, the sunken angels among the terraces, termite mounds and a marsh canoe. Written to
game/public/assets/sanctuary/wilds.bin in the form of the plaza pieces and left pale: the game gives each its stone.
DIR holds the sculpts named in tools/creatures/bosses/sources.json. What is code there (wildShapes.js) is not here.
"""
import sys, os, math, argparse
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); sys.dont_write_bytecode = True
from kitlib import Kit, TAU, carve

args = argparse.ArgumentParser(); args.add_argument('--out'); args.add_argument('--sculpts', required=True)
o = args.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])
kit = Kit('wilds'); at = lambda slug: os.path.join(o.sculpts, slug + '.glb')


@kit.piece()
def guardian(p): carve(p, at('anubis-statue'), 24, 26000, turn=-TAU / 4)          # looks along +X, like the plan


@kit.piece()
def colossus(p): carve(p, at('angel-with-white-wings'), 9, 24000, cut=.03)


@kit.piece()
def mound(p): carve(p, at('termite-mound'), 4.45, 9000, surface='stone')


@kit.piece()
def canoe(p): carve(p, at('wooden-canoe'), 1., 7000, surface='wood', ink='#b9966c', turn=TAU / 4, stretch=(2.7, .8, 1.))


kit.build()
size, report = kit.export(o.out or os.path.normpath(os.path.join(here, '../../../game/public/assets/sanctuary')))
print(f'wilds {size / 1024:.0f} KB', {n: (r['tris'], r['far'], r['span']) for n, r in report.items()})
