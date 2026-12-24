"""Validate a single-root OLO journey, model groups and local runtime assets."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit
import json
import re
import struct
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
REQUIRED_GROUPS = {
    'Structure', 'Equipment_AC', 'Equipment_Cabinets', 'Equipment_TV',
    'Equipment_Projector', 'Equipment_Screen', 'Furniture_Seating',
    'Furniture_Table', 'Lighting_Ceiling', 'Lighting_Wall', 'Lighting_Globes',
}

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []
    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in ('src', 'href', 'poster', 'data-ref') and value:
                self.urls.append(value)

config = json.loads((ROOT / 'vercel.json').read_text())
assert config['outputDirectory'] == 'public'
assert 'builds' not in config and 'routes' not in config
checked = 0
for html in PUBLIC.rglob('*.html'):
    parser = Links()
    parser.feed(html.read_text())
    for url in parser.urls:
        if url.startswith(('data:', '#', 'http:', 'https:')):
            continue
        path = unquote(urlsplit(url).path)
        if not path:
            continue
        target = PUBLIC / path.lstrip('/') if path.startswith('/') else html.parent / path
        assert target.exists(), f'{html.relative_to(PUBLIC)}: missing {url}'
        checked += 1

main = (PUBLIC / 'index.html').read_text()
assert 'journey.js' in main and 'journey.css' in main
# Photo-first is the primary presentation; each selectable image is a real shipped asset.
import hashlib
assert 'illustrations.js' in main
assert 'data-presentation="illustration"' in main
assert len(re.findall(r'<fieldset data-planning-only>', main)) == 6
illustrations = PUBLIC / 'assets/illustrations'
manifest = json.loads((illustrations / 'manifest.json').read_text())
assert manifest['fixed_view'] is True and manifest['time_of_day'] == 'day'
expected = {'white': 'white.webp', 'timberclad': 'timber.webp',
            'cylinders-white': 'cylinders-white.webp', 'cylinders-timberclad': 'cylinders-timber.webp'}
assert set(manifest['images']) == set(expected)
assert set(re.findall(r'data-image-state="([^"]+)"', main)) == {'white', 'timberclad'}
assert set(re.findall(r'data-image-light="([^"]+)"', main)) == {'globes', 'cylinders'}
assert not list(illustrations.glob('*.jpeg')), 'Source JPEGs belong outside public/'
for variant, info in manifest['images'].items():
    payload = (illustrations / info['file']).read_bytes()
    assert payload[:4] == b'RIFF' and payload[8:12] == b'WEBP'
    assert hashlib.sha256(payload).hexdigest() == info['sha256'], variant
    assert len(payload) == info['bytes'] and len(payload) < 1_000_000
    assert info['file'] == expected[variant], variant
print('PASS: photo-first; four verified AI illustrations; fixed states disclosed; planning controls separated')
for name in ('realism.html', 'OLO_Studio.html', 'Lab/index.html'):
    data = (PUBLIC / name).read_text()
    assert len(data) < 3000, f'{name} remains a competing standalone interface'
    assert 'location.replace' in data or 'http-equiv="refresh"' in data
assert (PUBLIC / 'media/approach.mp4').stat().st_size > 1000
assert not list(PUBLIC.rglob('*.blend'))
importmap_match = re.search(r'<script type="importmap">(.*?)</script>', main, re.S)
assert importmap_match
imports = json.loads(importmap_match.group(1))['imports']
for vendor in (PUBLIC / 'vendor').rglob('*.js'):
    text = re.sub(r'/\*.*?\*/', '', vendor.read_text(), flags=re.S)
    text = re.sub(r'^\s*//.*$', '', text, flags=re.M)
    for spec in re.findall(r'\b(?:import|export)\s+(?:[\w$*{},\s]+\s+from\s+)?[\'\"]([^\'\"]+)[\'\"]', text):
        if spec.startswith('.'):
            assert (vendor.parent / spec).is_file(), f'{vendor.name}: missing {spec}'
        else:
            resolved = None
            for prefix, destination in sorted(imports.items(), key=lambda item: -len(item[0])):
                if spec == prefix or (prefix.endswith('/') and spec.startswith(prefix)):
                    resolved = PUBLIC / (destination + spec[len(prefix):]).lstrip('/')
                    break
            assert resolved and resolved.is_file(), f'Unresolved vendor module {spec}'

model = PUBLIC / 'models/yurt.glb'
blob = model.read_bytes()
magic, version, length = struct.unpack_from('<4sII', blob)
assert magic == b'glTF' and version == 2 and length == len(blob)
json_length, json_type = struct.unpack_from('<II', blob, 12)
assert json_type == 0x4E4F534A
scene = json.loads(blob[20:20 + json_length])
names = {node.get('name') for node in scene['nodes']}
assert REQUIRED_GROUPS <= names, REQUIRED_GROUPS - names
assert all(not image.get('uri') for image in scene.get('images', [])), 'Textures must be embedded'
assert scene.get('images'), 'Model has no embedded PBR textures'
assert model.stat().st_size < 30_000_000, 'Model exceeds preview loading budget'
for angle in range(3):
    for time in range(2):
        for furniture in range(3):
            for light in range(4):
                assert (PUBLIC / f'Lab/views/{angle}{time}{furniture}{light}.jpg').is_file()
if 'models/quality-v2/' in (PUBLIC / 'journey.js').read_text():
    subprocess.run([sys.executable, str(ROOT / 'scripts/check_quality_v2.py')], cwd=ROOT, check=True)
if '--tracked' in sys.argv:
    shipped = [str(path.relative_to(ROOT)) for path in PUBLIC.rglob('*') if path.is_file()]
    result = subprocess.run(['git', 'ls-files', '--error-unmatch', '--', *shipped], cwd=ROOT, text=True, capture_output=True)
    assert result.returncode == 0, 'Untracked runtime assets:\n' + result.stderr
    print(f'PASS: all {len(shipped)} public files are in the Git index')
print(f'PASS: {checked} HTML assets; single root + 3 compatibility aliases; video; GLB {len(blob)} bytes; {len(REQUIRED_GROUPS)} functional groups; local vendor dependencies; 72 archived views')
