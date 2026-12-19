"""Validate the exact public release tree, including dynamic assets."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit
import json
import re

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []
    def handle_starttag(self, tag, attrs):
        for k, v in attrs:
            if k in ('src', 'href', 'data-ref') and v:
                self.urls.append(v)

cfg = json.loads((ROOT / 'vercel.json').read_text())
assert cfg['outputDirectory'] == 'public'
assert 'builds' not in cfg and 'routes' not in cfg
checked = 0
for html in PUBLIC.rglob('*.html'):
    text = html.read_text()
    parser = Links()
    parser.feed(text)
    for url in parser.urls:
        if url.startswith(('data:', '#', 'http:', 'https:')):
            continue
        path = unquote(urlsplit(url).path)
        target = (PUBLIC / path.lstrip('/')) if path.startswith('/') else html.parent / path
        assert target.exists(), f'{html.relative_to(PUBLIC)}: missing {url}'
        checked += 1
for v in range(3):
    for t in range(2):
        for f in range(3):
            for light in range(4):
                assert (PUBLIC / f'Lab/views/{v}{t}{f}{light}.jpg').is_file()
assert len(list((PUBLIC / 'assets').iterdir())) == 6
assert 'site-layout-v3' in (PUBLIC / 'index.html').read_text()
from PIL import Image
render_paths = []
for view in ('front', 'side'):
    for light in ('day', 'night'):
        for display in ('tv', 'projector'):
            path = PUBLIC / f'realism/{view}_{light}_{display}.webp'
            assert path.is_file(), path
            with Image.open(path) as image:
                assert image.size == (1440, 1000), path
                image.verify()
            render_paths.append(path)
assert len(render_paths) == 8
assert len(list((PUBLIC / 'realism').glob('*.webp'))) == 8
assert not list(PUBLIC.rglob('*.blend'))
assert 'realism-equipment-v1' in (PUBLIC / 'realism.html').read_text()
print(f'PASS: {checked} local HTML links; 72 legacy views; 6 reference assets; 8 new renders; public-only config')
