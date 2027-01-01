#!/usr/bin/env python3
"""Rend les cinq guides en PDF avec WeasyPrint, à partir du site déjà construit.

Lit _site/guide/<id>/index.html et écrit _site/pdf/guide-<id>.pdf, puis _site/pdf/index.json
(nombre de pages, poids et texte de la première page de chaque PDF, relus par « npm run verifier »).
Les adresses « /img/… », « /css/… », « /polices/… » sont servies depuis _site : aucun accès réseau.
Le script échoue si un fichier du site manque (image, police, feuille de style), si WeasyPrint
signale une erreur, ou si un lien du PDF vise encore l'hôte fictif.
Usage : npm run build && npm run pdf
"""
import io
import json
import logging
import mimetypes
import re
import sys
from pathlib import Path
from urllib.parse import urlparse, unquote

from PIL import Image  # Pillow est installé avec WeasyPrint
from weasyprint import HTML
from weasyprint.layout import boxes
from weasyprint.urls import URLFetcher, URLFetcherResponse

RACINE = Path(__file__).resolve().parent.parent
SITE = RACINE / "_site"
HOTE = "http://buildiot.local"  # hôte fictif : sert seulement à lire les fichiers de _site
SITE_PUBLIC = "https://buildiot.olution.info"  # les liens gardés dans le PDF mènent au vrai site
# Guides à imprimer : ceux que le site a construits (le guide commun d'abord), sans liste recopiée ici.
GUIDES = sorted((d.name for d in (SITE / "guide").glob("*") if (d / "index.html").is_file()), key=lambda g: (g != "commun", g)) if (SITE / "guide").is_dir() else []

# Images d'étape (« /img/<profil>/<nom>-1600.webp ») : WeasyPrint range un WebP sans perte dans le PDF
# (500 à 900 Kio par image). On lui donne à la place un JPEG tiré du PNG d'origine de source/n3u/ :
# plus net sur le papier (2000 px sur 18 cm, au lieu de 1600) et environ trois fois plus léger.
# Les références des pièces doivent rester lisibles à l'impression : ne pas baisser sans regarder une page.
IMAGE_ETAPE = re.compile(r"^img/([a-z0-9-]+)/([a-z0-9-]+)-\d+\.webp$")
LARGEUR_IMAGE = 2000  # pixels
QUALITE_JPEG = 80  # sans sous-échantillonnage des couleurs (cadres de couleur nets)


def image_pour_papier(fichier, chemin):
    """Rend une image d'étape en JPEG, à partir du PNG d'origine s'il existe (sinon du WebP du site)."""
    profil, nom = IMAGE_ETAPE.match(chemin).groups()
    origine = RACINE / "source" / "n3u" / profil / f"{nom}.png"
    image = Image.open(origine if origine.is_file() else fichier).convert("RGB")
    if image.width > LARGEUR_IMAGE:
        image = image.resize((LARGEUR_IMAGE, round(image.height * LARGEUR_IMAGE / image.width)), Image.LANCZOS)
    tampon = io.BytesIO()
    image.save(tampon, "JPEG", quality=QUALITE_JPEG, subsampling=0, optimize=True)
    return tampon.getvalue()


class FichiersDuSite(URLFetcher):
    """Sert les fichiers du site construit ; refuse tout le reste (pas de réseau)."""

    def __init__(self):
        super().__init__()
        self.introuvables = []  # WeasyPrint continue sans le fichier : on note, puis on échoue à la fin

    def fetch(self, url, headers=None):
        if url.startswith("data:"):
            return super().fetch(url, headers)
        if not url.startswith(HOTE + "/"):
            self.introuvables.append(url)
            raise ValueError(f"adresse externe refusée : {url}")
        chemin = unquote(urlparse(url).path).lstrip("/")
        fichier = (SITE / chemin).resolve()
        if SITE.resolve() not in fichier.parents or not fichier.is_file():
            self.introuvables.append(url)
            raise FileNotFoundError(url)
        if IMAGE_ETAPE.match(chemin):
            return URLFetcherResponse(url, body=image_pour_papier(fichier, chemin), headers={"Content-Type": "image/jpeg"})
        type_mime, _ = mimetypes.guess_type(fichier.name)
        if fichier.suffix == ".woff2":
            type_mime = "font/woff2"
        return URLFetcherResponse(url, body=fichier.read_bytes(), headers={"Content-Type": type_mime or "application/octet-stream"})


class ErreursWeasyPrint(logging.Handler):
    """Garde les messages d'erreur de WeasyPrint (image illisible, feuille de style absente…)."""

    def __init__(self):
        super().__init__(level=logging.ERROR)
        self.messages = []

    def emit(self, record):
        self.messages.append(record.getMessage())


def lignes_de_texte(page):
    """Texte d'une page rendue, ligne par ligne (numéros de liste compris), pour les contrôles."""
    lignes = []
    for boite in page._page_box.descendants(placeholders=True):
        if isinstance(boite, boxes.LineBox):
            texte = "".join(b.text for b in boite.descendants(placeholders=True) if isinstance(b, boxes.TextBox))
            texte = re.sub(r"\.{4,}", " … ", texte).strip()  # points de conduite du sommaire
            if texte:
                lignes.append(texte)
    return lignes


def preparer(html):
    """Adapte la page au papier : les liens qui restent doivent mener quelque part depuis un PDF téléchargé."""
    # Les mots du glossaire sont du texte ordinaire sur papier : on retire le lien.
    html = re.sub(r'<a class="gl"[^>]*>(.*?)</a>', r"\1", html, flags=re.S)
    # Les autres liens vers le site (image d'étape en grand, fiche…) visent le vrai site, pas l'hôte fictif.
    # Les ancres « #… » du sommaire restent des liens internes au PDF.
    return re.sub(r'(<a\b[^>]*\shref=")/(?!/)', rf"\1{SITE_PUBLIC}/", html)


def main():
    if not GUIDES:
        print(f"aucun guide dans {SITE / 'guide'} : lancer « npm run build » d'abord", file=sys.stderr)
        sys.exit(1)
    sortie = SITE / "pdf"
    sortie.mkdir(parents=True, exist_ok=True)
    journal = ErreursWeasyPrint()
    logging.getLogger("weasyprint").addHandler(journal)
    erreurs = []
    index = {}
    for gid in GUIDES:
        page = SITE / "guide" / gid / "index.html"
        if not page.is_file():
            erreurs.append(f"absent : {page} (lancer « npm run build » d'abord)")
            continue
        cible = sortie / f"guide-{gid}.pdf"
        fichiers = FichiersDuSite()
        journal.messages.clear()
        html = preparer(page.read_text(encoding="utf-8"))
        doc = HTML(string=html, base_url=f"{HOTE}/guide/{gid}/", url_fetcher=fichiers, media_type="print").render()
        doc.metadata.title = f"Guide de soudure n3-universal · {gid}"
        doc.metadata.authors = ["Projet n³, lycée Lyautey"]
        # Pas d'« optimize_images » ni de « jpeg_quality » : WeasyPrint recompresserait nos JPEG une seconde fois.
        doc.write_pdf(cible)
        for url in dict.fromkeys(fichiers.introuvables):
            erreurs.append(f"{cible.name} : fichier introuvable ou refusé : {url}")
        for message in dict.fromkeys(journal.messages):
            erreurs.append(f"{cible.name} : erreur de WeasyPrint : {message}")
        liens = {adresse for p in doc.pages for genre, adresse, *_ in p.links if genre == "external" and str(adresse).startswith(HOTE)}
        for lien in sorted(liens):
            erreurs.append(f"{cible.name} : lien vers l'hôte fictif resté dans le PDF : {lien}")
        if not doc.pages:
            erreurs.append(f"{cible.name} : aucune page")
            continue
        index[cible.name] = {"pages": len(doc.pages), "octets": cible.stat().st_size, "premiere_page": lignes_de_texte(doc.pages[0])}
        print(f"{cible.relative_to(RACINE)} : {len(doc.pages)} pages, {cible.stat().st_size // 1024} Kio")
    (sortie / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for e in erreurs:
        print(f"✗ {e}", file=sys.stderr)
    sys.exit(1 if erreurs else 0)


if __name__ == "__main__":
    main()
