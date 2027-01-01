// Contrôles du chantier « comptes ForêtMap » (J4) : connexion facultative, jeton jamais rangé,
// clé d'avancement inchangée, vue enseignant complète, API autorisée par la CSP.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function pages(dossier) {
  const out = [];
  for (const n of readdirSync(dossier)) {
    const f = join(dossier, n);
    if (statSync(f).isDirectory()) out.push(...pages(f));
    else if (f.endsWith('.html')) out.push(f);
  }
  return out;
}

export default function ({ modele, RACINE, SITE, err, info }) {
  const lire = (f) => readFileSync(join(RACINE, f), 'utf8');
  const compte = lire('src/assets/js/compte.js');
  const avancement = lire('src/assets/js/avancement.js');

  // 1. Le jeton reste en mémoire : jamais rangé dans un stockage, jamais écrit en console.
  for (const [nom, src] of [['compte.js', compte], ['avancement.js', avancement]]) {
    // ecrireSession() est la seule porte de compte.js vers sessionStorage : elle est surveillée aussi.
    if (/((localStorage|sessionStorage)\.setItem|ecrireSession)\([^)]*jeton/i.test(src)) err(`${nom} : le jeton ne doit jamais aller dans localStorage ou sessionStorage`);
    if (/console\.(log|info|debug|warn|error)/.test(src)) err(`${nom} : pas de console (risque de journaliser le jeton)`);
    if (/document\.cookie\s*=/.test(src)) err(`${nom} : aucun cookie posé par le site`);
  }
  if (/location\.(hash|search)\s*=|[?&#](token|jeton)=/.test(compte)) err('compte.js : le jeton ne doit jamais passer dans l’adresse');
  if (!/ORIGINES_SITE = \['https:\/\/buildiot\.olution\.info'\]/.test(compte)) err('compte.js : l’API ne doit être appelée que depuis le site publié (ORIGINES_SITE)');
  if (/localStorage\./.test(compte)) err('compte.js : n’utilise pas localStorage (seul avancement.js y range l’avancement)');
  // La porte de test (window.__buildiotApi) n'existe que sur une copie locale, jamais sur le site publié.
  const porte = compte.split('\n').filter((l) => /__buildiotApi/.test(l) && !/^\s*(\/\/|\*)/.test(l));
  if (porte.length !== 1 || !/^\s*const forcee = COPIE_LOCALE && /.test(porte[0]) || !/const COPIE_LOCALE = \['localhost', '127\.0\.0\.1', '\[::1\]'\]\.includes\(location\.hostname\);/.test(compte)) {
    err('compte.js : window.__buildiotApi ne doit être lu que sur une copie locale (COPIE_LOCALE)');
  }

  // 2. Clé d'avancement inchangée (cahier des charges : buildiot:v1:<profil>:<carte>).
  if (!avancement.includes("const PREFIXE = 'buildiot:v1:'") || !avancement.includes('`${PREFIXE}${profil}:${carte}`')) {
    err('avancement.js : la clé « buildiot:v1:<profil>:<carte> » ne doit pas changer');
  }
  // La copie du dernier état commun avec le serveur (fusion) se range hors de ce préfixe : lister() ne la lit pas.
  const base = (avancement.match(/const PREFIXE_BASE = '([^']+)'/) || [])[1];
  if (!base || base.startsWith('buildiot:v1:')) err('avancement.js : la base de synchronisation doit avoir sa propre clé, hors de « buildiot:v1: »');
  for (const f of ['charger(', 'enregistrer(', 'lister(', 'disponible(']) {
    if (!avancement.includes(f)) err(`avancement.js : l’API synchrone « ${f}…) » doit rester`);
  }

  // 3. L'API de ForêtMap est autorisée par la CSP du site (connect-src).
  const api = (lire('src/_includes/connexion.njk').match(/data-api="([^"]+)"/) || [])[1];
  const politique = (lire('deploy/.htaccess').match(/Content-Security-Policy "([^"]+)"/) || [])[1] || '';
  const csp = (politique.match(/connect-src([^;]+)/) || [])[1] || '';
  if (!api) err('connexion.njk : attribut data-api absent');
  else if (!csp.split(/\s+/).includes(api)) err(`connexion.njk : ${api} absent de connect-src dans deploy/.htaccess`);

  if (!existsSync(SITE)) return;
  // 4. Chaque page porte le bloc de connexion, masqué tant que l'API n'a pas répondu.
  let n = 0;
  for (const f of pages(SITE)) {
    const html = readFileSync(f, 'utf8');
    const bloc = html.match(/<div class="connexion" id="connexion"[^>]*>/);
    const ici = f.replace(SITE, '');
    if (!bloc) err(`${ici} : bloc de connexion absent de l’en-tête`);
    else if (!/\shidden(\s|>|=)/.test(bloc[0])) err(`${ici} : le bloc de connexion doit être masqué par défaut`);
    else n++;
  }
  // 5. Vue enseignant : une entrée par profil, dans la forme lue par Avancement.bilan (la même que le
  //    mode Souder), chargée avec avancement.js ; page hors des moteurs de recherche.
  const vue = join(SITE, 'compte/cartes/index.html');
  if (!existsSync(vue)) return err('/compte/cartes/ absente');
  const html = readFileSync(vue, 'utf8');
  const m = html.match(/id="donnees-cartes">([\s\S]*?)<\/script>/);
  const donnees = m ? JSON.parse(m[1]) : null;
  for (const p of Object.values(modele.profils)) {
    const d = donnees?.profils?.[p.id];
    if (!d) { err(`/compte/cartes/ : profil ${p.id} absent`); continue; }
    const refs = (x) => x.etapes.flatMap((e) => e.lots.flatMap((l) => l.refs)).join(' ');
    if (d.quantite !== p.quantite || Object.keys(d.pieces || {}).length !== Object.keys(p.pieces).length || refs(d) !== refs(p)) err(`/compte/cartes/ : ${p.id} incomplet (pièces, étapes)`);
    if (!d.controles.length || !d.alimFixe.length) err(`/compte/cartes/ : ${p.id} sans contrôles ou pièces d’alimentation`);
    if (d.controles.map((c) => `${c.id}:${c.cases.length}:${!!c.sousTension}`).join(' ') !== p.controles.map((c) => `${c.id}:${c.cases.length}:${!!c.sousTension}`).join(' ')) err(`/compte/cartes/ : contrôles de ${p.id} différents du guide`);
    const bloquants = (x) => x.points.filter((y) => y.statut !== 'decide' && y.bloque_mise_sous_tension).length;
    if (!Array.isArray(d.points) || bloquants(d) !== bloquants(p)) err(`/compte/cartes/ : points bloquants de ${p.id} différents du guide`);
  }
  if (!/<script src="\/js\/avancement\.js"><\/script>/.test(html)) err('/compte/cartes/ : avancement.js doit être chargé (Avancement.bilan)');
  if (/verrouOuvert\s*\(/.test(compte) || !/bilan\(p, c\.etat\)/.test(compte)) err('compte.js : le compteur et le verrou de la vue enseignant passent par Avancement.bilan');
  if (!/<meta name="robots" content="noindex">/.test(html)) err('/compte/cartes/ : la page doit porter « noindex »');
  if (!/data-etat="attente" hidden/.test(html)) err('/compte/cartes/ : « Chargement… » doit être masqué par défaut (affiché par compte.js)');
  info(`comptes : bloc de connexion masqué par défaut sur ${n} page(s), vue enseignant pour ${Object.keys(donnees.profils).length} profils`);
}
