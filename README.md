# Site de Marwane EL RHADI

Site personnel publié avec GitHub Pages : présentation, travaux, simulateur THM interactif, CV.

## Structure

- `index.html`, `travaux.html`, `simulateur.html`, `cv.html` : pages générées (ne pas modifier directement)
- `tools/pages/*.html` : contenu de chaque page (à modifier)
- `tools/partials.py` : en-tête, carte auteur et pied de page communs
- `tools/build_pages.py` : assemble les pages → `python3 tools/build_pages.py`
- `tools/build_surrogate.py` : reconstruit le métamodèle du simulateur à partir des CSV Abaqus
  → `python3 tools/build_surrogate.py "<chemin>/CIGEO_THM_2D" assets/js/surrogate-data.js`
- `assets/` : feuille de style, images, scripts du simulateur

Le CV se télécharge en PDF depuis la page CV (bouton « Télécharger en PDF », mise en page A4 d'une page).
