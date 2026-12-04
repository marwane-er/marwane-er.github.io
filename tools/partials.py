# Fragments communs (en-tête, carte auteur, pied de page) insérés dans chaque page par build_pages.py
# lang : 'fr' (pages à la racine) ou 'en' (pages dans /en/)

FAVICON = ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' "
           "rx='6' fill='%231f5f99'/%3E%3Ctext x='16' y='21' font-family='Arial' font-size='13' font-weight='700' fill='white' "
           "text-anchor='middle'%3EME%3C/text%3E%3C/svg%3E")

NAV = {
    'fr': [('index.html', 'À propos'), ('travaux.html', 'Travaux'), ('simulateur.html', 'Simulateur'), ('cv.html', 'CV')],
    'en': [('index.html', 'About'), ('travaux.html', 'Work'), ('simulateur.html', 'Simulator'), ('cv.html', 'CV')],
}

def prefix(lang):
    return '' if lang == 'fr' else '../'

def alt_href(lang, page):
    return ('en/' + page) if lang == 'fr' else ('../' + page)

def head(title, desc, lang, page):
    p = prefix(lang)
    other = 'en' if lang == 'fr' else 'fr'
    return f'''<!doctype html>
<html lang="{lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{desc}">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{desc}">
  <link rel="alternate" hreflang="{other}" href="{alt_href(lang, page)}">
  <link rel="icon" href="{FAVICON}">
  <link rel="stylesheet" href="{p}assets/style.css">
</head>
<body>
'''

def masthead(lang, page):
    links = '\n      '.join(
        f'<a href="{h}"{" aria-current=\"page\"" if h == page else ""}>{t}</a>' for h, t in NAV[lang])
    if lang == 'fr':
        switch = f'<a class="lang" href="{alt_href(lang, page)}" hreflang="en" lang="en" title="English version"><b>FR</b> | EN</a>'
    else:
        switch = f'<a class="lang" href="{alt_href(lang, page)}" hreflang="fr" lang="fr" title="Version française">FR | <b>EN</b></a>'
    return f'''<header class="masthead">
  <div class="inner">
    <a class="site-title" href="index.html">Marwane EL RHADI</a>
    <nav>
      {links}
    </nav>
    {switch}
  </div>
</header>
'''

def sidebar(lang):
    p = prefix(lang)
    bio = {'fr': 'Élève-ingénieur, mécanique des structures et modélisation numérique',
           'en': 'Engineering student, structural mechanics and numerical modelling'}[lang]
    school = {'fr': 'École Centrale de Lyon · ENTPE', 'en': 'École Centrale de Lyon · ENTPE'}[lang]
    return f'''<aside class="sidebar">
    <img class="avatar" src="{p}assets/img/portrait.jpg" alt="Marwane EL RHADI" width="160" height="160">
    <div>
      <h2>Marwane EL RHADI</h2>
      <p class="bio">{bio}</p>
    </div>
    <ul>
      <li><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg><span>Lyon, France</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/></svg><span>{school}</span></li>
      <li><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg><a href="mailto:marwane270102@gmail.com">E-mail</a></li>
      <li><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/></svg><a href="https://www.linkedin.com/in/marwane-elrhadi" rel="noopener">LinkedIn</a></li>
      <li><svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/></svg><a href="cv.html">CV</a></li>
    </ul>
  </aside>
'''

FOOT = '''<footer class="site-footer">© 2026 Marwane EL RHADI</footer>
'''
