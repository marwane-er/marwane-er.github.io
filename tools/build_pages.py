"""Assemble les pages du site : python3 tools/build_pages.py
tools/pages/fr/*.html -> racine du site ; tools/pages/en/*.html -> /en/
Chaque fichier commence par un bloc d'en-tête :
<!--
title: ...
desc: ...
wide: yes          (optionnel : contenu pleine largeur)
scripts: a.js b.js (optionnel, chemins relatifs à la racine du site)
-->
Dans le contenu, {P} est remplacé par le préfixe vers la racine ('' ou '../').
"""
import os, re
from partials import head, masthead, sidebar, prefix, FOOT

ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(ROOT, '..')
for lang, out in (('fr', SITE), ('en', os.path.join(SITE, 'en'))):
    os.makedirs(out, exist_ok=True)
    src_dir = os.path.join(ROOT, 'pages', lang)
    for name in sorted(os.listdir(src_dir)):
        src = open(os.path.join(src_dir, name), encoding='utf-8').read()
        m = re.match(r'<!--(.*?)-->\s*', src, re.S)
        meta = {k.strip(): v.strip() for k, v in (l.split(':', 1) for l in m.group(1).strip().splitlines())}
        p = prefix(lang)
        body = src[m.end():].replace('{P}', p)
        cls = 'page wide' if meta.get('wide') == 'yes' else 'page'
        scripts = ''.join(f'<script src="{p}{s}"></script>\n' for s in meta.get('scripts', '').split())
        html = (head(meta['title'], meta['desc'], lang, name) + masthead(lang, name) +
                f'<div class="layout">\n  {sidebar(lang)}  <main class="{cls}">\n{body}\n  </main>\n</div>\n' +
                FOOT + scripts + '</body>\n</html>\n')
        open(os.path.join(out, name), 'w', encoding='utf-8').write(html)
        print('écrit', lang, name)
