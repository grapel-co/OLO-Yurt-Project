"""Check the local photographic-material / Cycles-lighting candidate."""
from pathlib import Path
import json, struct
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'public/models/quality-v2'
manifest=json.loads((BASE/'manifest.json').read_text())
assert manifest['denoising'].startswith('OpenImageDenoise RT HDR')
assert manifest['paddingExtendedPixels']==6
paths=set()
for config in manifest['materials'].values():
    for filename in config['maps'].values():
        path=BASE/filename
        assert path.is_file(),path
        paths.add(path)
for path in paths:
    with Image.open(path) as image:
        assert max(image.size)<=2048
        image.verify()
assert len(paths)==10
states=manifest['states']
assert set(states)=={f'{time}_{style}' for time in ('day','night') for style in ('program','warm','cool','globes')}
for key,state in states.items():
    with Image.open(BASE/state['file']) as image:
        assert image.size==(2048,2048)
        image.verify()
    assert state['occupied_linear_mean']>0
    if key.endswith('program'):
        assert state['weights']['globes']==0, 'A hidden fixture must not contribute to program lighting'
blob=(BASE/'yurt.glb').read_bytes()
magic,version,length=struct.unpack_from('<4sII',blob)
assert magic==b'glTF' and version==2 and length==len(blob)
jlen,jtype=struct.unpack_from('<II',blob,12);assert jtype==0x4e4f534a
model=json.loads(blob[20:20+jlen])
roots={n.get('name'):n for n in model['nodes']}
assert 'Structure' in roots and len(model['scenes'][0]['nodes'])==11
structure=roots['Structure']
stack=[structure];primitives=[]
while stack:
    node=stack.pop()
    if 'mesh' in node:primitives.extend(model['meshes'][node['mesh']]['primitives'])
    stack.extend(model['nodes'][n] for n in node.get('children',[]))
assert len(primitives)==8
assert all('TEXCOORD_0' in p['attributes'] and 'TEXCOORD_1' in p['attributes'] for p in primitives)
assert not list(BASE.rglob('*.npy')) and not list(BASE.rglob('*.blend'))
print(f'PASS quality candidate: {len(paths)} photographic PBR maps; {len(states)} denoised lighting states; 8 UV1 Structure primitives; 11 roots; no bake masters in public')
print('Runtime bytes',sum(p.stat().st_size for p in BASE.rglob('*') if p.is_file()))
