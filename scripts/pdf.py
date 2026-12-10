#!/usr/bin/env python3
"""Rend les cinq guides en PDF avec WeasyPrint, à partir du site déjà construit.

Lit _site/guide/<id>/index.html et écrit _site/pdf/guide-<id>.pdf. Les adresses
« /img/… », « /css/… », « /polices/… » sont servies depuis _site : aucun accès réseau.
Usage : npm run build && npm run pdf
"""
import mimetypes
import re
import sys
from pathlib import Path
from urllib.parse import urlparse, unquote

from weasyprint import HTML
from weasyprint.urls import URLFetcher, URLFetcherResponse

RACINE = Path(__file__).resolve().parent.parent
SITE = RACINE / "_site"
HOTE = "http://buildiot.local"
GUIDES = ["commun", "msp1", "n3pp", "ffp5cs-230v", "ffp5cs-12v"]


class FichiersDuSite(URLFetcher):
    """Sert les fichiers du site construit ; refuse tout le reste (pas de réseau)."""

    def fetch(self, url, headers=None):
        if url.startswith("data:"):
            return super().fetch(url, headers)
        if not url.startswith(HOTE + "/"):
            raise ValueError(f"adresse externe refusée : {url}")
        chemin = unquote(urlparse(url).path).lstrip("/")
        fichier = (SITE / chemin).resolve()
        if SITE.resolve() not in fichier.parents or not fichier.is_file():
            raise FileNotFoundError(url)
        type_mime, _ = mimetypes.guess_type(fichier.name)
        if fichier.suffix == ".woff2":
            type_mime = "font/woff2"
        return URLFetcherResponse(url, body=fichier.read_bytes(), headers={"Content-Type": type_mime or "application/octet-stream"})


def main():
    sortie = SITE / "pdf"
    sortie.mkdir(parents=True, exist_ok=True)
    erreurs = 0
    for gid in GUIDES:
        page = SITE / "guide" / gid / "index.html"
        if not page.is_file():
            print(f"absent : {page} (lancer « npm run build » d'abord)", file=sys.stderr)
            erreurs += 1
            continue
        cible = sortie / f"guide-{gid}.pdf"
        # Les mots du glossaire sont du texte ordinaire sur papier : on retire le lien (il pointerait vers l'hôte fictif du PDF).
        html = re.sub(r'<a class="gl"[^>]*>(.*?)</a>', r"\1", page.read_text(encoding="utf-8"), flags=re.S)
        doc = HTML(string=html, base_url=f"{HOTE}/guide/{gid}/", url_fetcher=FichiersDuSite(), media_type="print").render()
        doc.metadata.title = f"Guide de soudure n3-universal · {gid}"
        doc.metadata.authors = ["Projet n³, lycée Lyautey"]
        doc.write_pdf(cible, optimize_images=True, jpeg_quality=85, dpi=200)
        print(f"{cible.relative_to(RACINE)} : {len(doc.pages)} pages, {cible.stat().st_size // 1024} Kio")
    sys.exit(1 if erreurs else 0)


if __name__ == "__main__":
    main()
