"""Extrait de vrais tracés SVG depuis les polices officielles Flaticon UIcons vers assets/icones.svg.
Usage : npm pack @flaticon/flaticon-uicons && tar xzf *.tgz
        python3 _scripts/icones.py package/css assets/icones.svg     (pip : fonttools brotli)"""
import re, sys, glob
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

css, sortie = sys.argv[1:3]
JEUX = {
    ('regular/rounded.css', 'uicons-regular-rounded-*.woff2', 'fi-rr-'): {
        'fleche': 'arrow-small-right', 'retour': 'arrow-small-left', 'croix': 'cross-small',
        'chevron': 'angle-small-down', 'precedent': 'angle-small-left', 'suivant': 'angle-small-right',
        'recherche': 'search', 'menu': 'menu-burger', 'sommaire': 'list', 'camera': 'video-camera-alt',
        'calendrier': 'calendar', 'horloge': 'clock', 'globe': 'globe', 'accueil': 'home', 'services': 'apps',
        'portfolio': 'picture', 'valide': 'check', 'email': 'envelope'},
    ('bold/rounded.css', 'uicons-bold-rounded-*.woff2', 'fi-br-'): {'fleche-hd': 'arrow-up-right'},
    ('solid/rounded.css', 'uicons-solid-rounded-*.woff2', 'fi-sr-'): {'camera-pleine': 'video-camera-alt'},
    ('brands/all.css', 'uicons-brands-*.woff2', 'fi-brands-'): {
        'instagram': 'instagram', 'tiktok': 'tik-tok', 'youtube': 'youtube'},
}
out = ['<!-- Icônes : UIcons by Flaticon — https://www.flaticon.com/uicons -->',
       '<svg xmlns="http://www.w3.org/2000/svg">']
for (feuille, police, pre), noms in JEUX.items():
    regles = open(f'{css}/{feuille}', encoding='utf-8').read()
    f = TTFont(glob.glob(f'{css}/{police}')[0]); gs, cmap = f.getGlyphSet(), f.getBestCmap()
    for id_, nom in noms.items():
        code = int(re.search(re.escape(pre + nom) + r':before\{content:"\\([0-9a-f]+)"', regles)[1], 16)
        g = gs[cmap[code]]; b = BoundsPen(gs); g.draw(b); x0, y0, x1, y1 = b.bounds
        # Le dessin d'origine occupe un carré de 24 : on garde son échelle et on le recentre.
        k = 24 / f['head'].unitsPerEm
        k = min(k, 24 / max(x1 - x0, y1 - y0))
        p = SVGPathPen(gs, ntos=lambda v: f'{v:.2f}'.rstrip('0').rstrip('.'))
        g.draw(TransformPen(p, (k, 0, 0, -k, 12 - k * (x0 + x1) / 2, 12 + k * (y0 + y1) / 2)))
        out.append(f'<symbol id="{id_}" viewBox="0 0 24 24"><path d="{p.getCommands()}"/></symbol>')
open(sortie, 'w', encoding='utf-8').write('\n'.join(out + ['</svg>', '']))
