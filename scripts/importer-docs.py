"""Import unique des cinq guides (Docs claude.ai) vers data/guides/*.md.

Entrée : les exports XML du connecteur Docs (lecture « view » d'un onglet), un fichier
par guide. Sortie : Markdown propre, une section `##` par étape, avec ces conventions :

- encadré d'Olu :      `:::olu <portrait>` … `:::`  (portrait : point, vigilant, travail,
                       loupe, grave, content — tiré de l'image qui précède l'encadré) ;
- « pour aller plus loin » et autres citations : `> …` (Markdown ordinaire) ;
- images d'étape :     `![légende](<fichier>.png)` — fichier de source/n3u/<profil>/ ;
- le logo et les images d'Olu des Docs ne sont pas recopiés (le gabarit les place).

Usage : python3 scripts/importer-docs.py <export.json> <profil> <url du Doc> > data/guides/<profil>.md
Ce script ne sert qu'une fois : ensuite, data/guides/ est la source et s'édite par PR.
"""
import json
import re
import sys
import xml.etree.ElementTree as ET
from datetime import date

PORTRAITS = {
    'Olu montre du doigt': 'point',
    'Olu vigilant': 'vigilant',
    'Olu au travail': 'travail',
    'Olu cherche, loupe en main': 'loupe',
    'Olu grave': 'grave',
    'Olu content': 'content',
}


def image_fichier(alt):
    """Associe la légende d'une image d'étape des Docs au PNG exporté par n3_firmwires."""
    if alt.startswith('Ouverture'):
        return 'etape-0-ouverture.png'
    if alt.startswith('Contrôles'):
        return 'controles.png'
    if alt.startswith('À reprendre'):
        return 'etape-1-a-reprendre.png'  # même image que dans les Docs
    m = re.match(r'Étape (\d)', alt)
    if m:
        return {
            '1': 'etape-1-resistances-diodes.png',
            '2': 'etape-2-condensateurs-ceramiques.png',
            '3': 'etape-3-barrettes.png',
            '4': 'etape-4-q8-points-de-test.png',
            '5': 'etape-5-borniers.png',
            '6': 'etape-6-to220.png',
            '7': 'etape-7-electrolytiques.png',
            '8': 'etape-8-devkit-cavaliers-entretoises.png',
        }[m.group(1)]
    raise SystemExit(f'Image inconnue : {alt}')


def inline(el):
    out = [el.text or '']
    for c in el:
        t = c.tag
        if t == 'bold':
            inner = inline(c)
            out.append(f'**{inner.strip()}**' + (' ' if inner.endswith(' ') else '') if inner.strip() else inner)
        elif t == 'italic':
            out.append('*' + inline(c) + '*')
        elif t == 'media':
            out.append('\0MEDIA\0' + c.get('alt', '') + '\0')
        elif t == 'date':
            out.append(c.get('value', ''))
        elif t == 'mention':
            out.append(c.get('name', ''))
        elif t == 'link':
            out.append('[' + inline(c) + '](' + (c.get('href') or '') + ')')
        else:
            out.append(inline(c))
        out.append(c.tail or '')
    return ''.join(out)


def cellule(c):
    parts = []
    for b in c:
        txt = inline(b).strip() if b.tag == 'paragraph' else ' '.join(blocs(b))
        if txt:
            parts.append(txt)
    return ' <br> '.join(parts).replace('|', '\\|').replace('****', '')


def blocs(el, prof=0):
    t = el.tag
    out = []
    if t == 'paragraph':
        h = el.get('heading')
        txt = inline(el).replace('****', '')
        out.append(('#' * int(h) + ' ' if h else '') + txt)
    elif t == 'blockquote':
        inner = []
        for c in el:
            inner += blocs(c, prof)
        out.append('\0QUOTE\0' + '\n'.join(inner))
    elif t == 'list':
        n = 0
        lignes = []
        for li in el:
            n += 1
            marque = f'{n}.' if el.get('kind') == 'ordered' else '-'
            sous = []
            for c in li:
                sous += blocs(c, prof + 1)
            if sous:
                lignes.append('   ' * prof + marque + ' ' + sous[0])
                lignes += ['   ' * prof + '   ' + s for s in sous[1:]]
        out.append('\n'.join(lignes))
    elif t == 'table':
        rows = [[cellule(c) for c in r.findall('cell')] for r in el.iter('row')]
        if rows:
            lignes = ['| ' + ' | '.join(rows[0]) + ' |', '|' + '---|' * len(rows[0])]
            lignes += ['| ' + ' | '.join(r) + ' |' for r in rows[1:]]
            out.append('\n'.join(lignes))
    else:
        for c in el:
            out += blocs(c, prof)
    return out


OLU_RE = re.compile(r'^\*\*Olu\*?\*?\s*\[pose : (\w+)\]\*?\*?\s*—\s*(.*)$', re.S)


def convertir(xml):
    root = ET.fromstring(xml)
    sortie = []
    portrait = None
    for b in blocs(root):
        if '\0MEDIA\0' in b:
            alt = b.split('\0')[2]
            if alt.startswith('Logo'):
                continue
            if alt in PORTRAITS:
                portrait = PORTRAITS[alt]
                continue
            sortie.append(f'![{alt}]({image_fichier(alt)})')
            continue
        quote = b.startswith('\0QUOTE\0')
        texte = b.replace('\0QUOTE\0', '')
        m = OLU_RE.match(texte.strip())
        if m:
            sortie.append(f':::olu {portrait or "point"}\n{m.group(2).strip()}\n:::')
            portrait = None
            continue
        if quote:
            sortie.append('\n'.join('> ' + l for l in texte.split('\n')))
        elif texte.strip():
            sortie.append(texte)
    return '\n\n'.join(sortie).strip() + '\n'


def main():
    export, profil, url = sys.argv[1:4]
    j, _ = json.JSONDecoder().raw_decode(open(export, encoding='utf-8').read())
    corps = convertir(j['data']['xml'])
    # Le titre H1 et la ligne date · auteur viennent de l'en-tête, pas du corps.
    lignes = corps.split('\n')
    titre = lignes[0].lstrip('# ').strip()
    corps = '\n'.join(lignes[1:]).lstrip()
    corps = re.sub(r'^\d{4}-\d{2}-\d{2} · \S+\n+', '', corps)
    print('---')
    print(f'profil: {profil}')
    print(f'titre: "{titre}"')
    print('source:')
    print(f'  doc: {url}')
    print(f'  revision: {j["data"]["rev"]}')
    print(f'  lu_le: {date.today().isoformat()}')
    print('---')
    print()
    print(corps, end='')


if __name__ == '__main__':
    main()
