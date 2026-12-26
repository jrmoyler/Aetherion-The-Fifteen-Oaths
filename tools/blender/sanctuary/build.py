"""blender -b --factory-startup -P tools/blender/sanctuary/build.py -- [--out DIR] [--preview PNG] [--realm 01,02]

Builds the plaza pieces of the fifteen sanctuaries into game/public/assets/sanctuary/oath-XX.bin and writes the sizes
the game places them by into game/src/three/architecture/plaza-pieces.js.
"""
import sys, os, json, argparse
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); sys.dont_write_bytecode = True
import kitlib, importlib
args = argparse.ArgumentParser(); args.add_argument('--out'); args.add_argument('--preview'); args.add_argument('--realm'); args.add_argument('--only'); args.add_argument('--samples', type=int, default=20)
o = args.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
kits = []
for m in ('realms_a', 'realms_b', 'realms_c'):
    if os.path.exists(os.path.join(here, m + '.py')): kits += importlib.import_module(m).KITS
if o.realm: kits = [k for k in kits if k.realm[-2:] in o.realm.split(',')]
root = os.path.normpath(os.path.join(here, '../../../game')); out = o.out or os.path.join(root, 'public/assets/sanctuary')
sizes, total = {}, 0
for k in kits:
    k.build(o.only.split(',') if o.only else None)
    if not o.only:
        size, report = k.export(out); total += size; sizes[k.realm] = report
        print(k.realm, f'{size / 1024:.0f} KB', {n: (r['tris'], r['far'], r['span']) for n, r in report.items()})
print(f'total {total / 1024:.0f} KB')
if o.preview: kitlib.preview(kits, o.preview, size=(1680, 60 + 250 * len(kits)), samples=o.samples)
if not (o.realm or o.only or o.out):
    # Bodies: ['round', r, h] or ['box', w, h, d]; the tests hold these against the models.
    rows = ',\n'.join(f"  '{r}': {{ " + ', '.join(f"{n}: {json.dumps(v['solid']).replace(chr(34), chr(39))}" for n, v in rep.items()) + ' }' for r, rep in sizes.items())
    with open(os.path.join(root, 'src/three/architecture/plaza-pieces.js'), 'w') as f:
        f.write('// Written by tools/blender/sanctuary/build.py: what a body bumps into, for each plaza piece, in metres.\nexport const PIECES = {\n' + rows + ',\n};\n')
