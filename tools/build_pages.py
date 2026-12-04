"""Assemble les pages du site : python3 tools/build_pages.py
Chaque fichier tools/pages/*.html commence par un bloc d'en-tête :
<!--
title: ...
desc: ...
wide: yes        (optionnel : contenu pleine largeur)
scripts: a.js b.js (optionnel)
-->
"""
import os, re
from partials import head, masthead, SIDEBAR, FOOT

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, '..')
for name in sorted(os.listdir(os.path.join(ROOT, 'pages'))):
    src = open(os.path.join(ROOT, 'pages', name), encoding='utf-8').read()
    m = re.match(r'<!--(.*?)-->\s*', src, re.S)
    meta = dict(l.split(':', 1) for l in m.group(1).strip().splitlines())
    meta = {k.strip(): v.strip() for k, v in meta.items()}
    body = src[m.end():]
    cls = 'page wide' if meta.get('wide') == 'yes' else 'page'
    scripts = ''.join(f'<script src="{s}"></script>\n' for s in meta.get('scripts', '').split())
    html = (head(meta['title'], meta['desc']) + masthead(name) +
            f'<div class="layout">\n  {SIDEBAR}  <main class="{cls}">\n{body}\n  </main>\n</div>\n' +
            FOOT + scripts + '</body>\n</html>\n')
    open(os.path.join(OUT, name), 'w', encoding='utf-8').write(html)
    print('écrit', name)
