#!/usr/bin/env python3
"""Build the AMRO site: src/ -> public/ (the folder Vercel serves).

    python3 build.py             # writes public/ (index.html + the pages in src/pages/)
    python3 build.py --preview   # also writes dist/amro-website-preview.html (one self-contained homepage)

No dependencies beyond the Python 3 standard library.
Placeholders: {{css}} {{pagecss}} {{scene}} {{js:file}} {{include:partials/file}} {{img:path}} {{bin:file}} {{font:name}}
"""
import base64, json, os, re, shutil, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
MIME = {'.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.glb': 'model/gltf-binary'}


def uri(p):
    return 'data:%s;base64,%s' % (MIME[os.path.splitext(p)[1]], base64.b64encode(open(p, 'rb').read()).decode())


def read(*p):
    return open(os.path.join(SRC, *p), encoding='utf-8').read()


def render(path, inline):
    h = read(path)
    h = re.sub(r'\{\{include:([^}]+)\}\}', lambda m: read('partials', m.group(1)), h)
    h = h.replace('{{css}}', read('amro-hero.css'))
    h = h.replace('{{pagecss}}', read('amro-pages.css'))
    h = h.replace('{{scene}}', json.dumps(json.load(open(os.path.join(SRC, 'scene.json'))), separators=(',', ':')))
    h = re.sub(r'\{\{js:([^}]+)\}\}', lambda m: read(m.group(1)).replace('</script', '<\\/script'), h)
    h = re.sub(r'\{\{img:([^}]+)\}\}', lambda m: uri(os.path.join(SRC, 'img', m.group(1))) if inline else 'static/img/' + m.group(1), h)
    h = re.sub(r'\{\{bin:([^}]+)\}\}', lambda m: uri(os.path.join(SRC, 'models', m.group(1))) if inline else 'static/models/' + m.group(1), h)
    h = re.sub(r'\{\{font:([^}]+)\}\}', lambda m: uri(os.path.join(SRC, 'fonts', m.group(1) + '.woff')) if inline else 'static/fonts/' + m.group(1) + '.woff', h)
    assert '{{' not in h, re.findall(r'\{\{[^}]+\}\}', h)[:3]
    return h


web = os.path.join(ROOT, 'public')
shutil.rmtree(web, ignore_errors=True)
os.makedirs(os.path.join(web, 'static'))
for d in ('img', 'fonts', 'models'):
    shutil.copytree(os.path.join(SRC, d), os.path.join(web, 'static', d))
open(os.path.join(web, 'index.html'), 'w', encoding='utf-8').write(render('index.html', False))
for name in sorted(os.listdir(os.path.join(SRC, 'pages'))):
    if name.endswith('.html'):
        open(os.path.join(web, name), 'w', encoding='utf-8').write(render(os.path.join('pages', name), False))
print('public/ built: %d files' % sum(len(f) for _, _, f in os.walk(web)))

if '--preview' in sys.argv:
    os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
    s = render('index.html', True)
    open(os.path.join(ROOT, 'dist', 'amro-website-preview.html'), 'w', encoding='utf-8').write(s)
    print('dist/amro-website-preview.html %.0f KB' % (len(s.encode()) / 1024))
