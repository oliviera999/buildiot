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
    if (/(localStorage|sessionStorage)\.setItem\([^)]*jeton/i.test(src)) err(`${nom} : le jeton ne doit jamais aller dans localStorage ou sessionStorage`);
    if (/console\.(log|info|debug|warn|error)/.test(src)) err(`${nom} : pas de console (risque de journaliser le jeton)`);
    if (/document\.cookie\s*=/.test(src)) err(`${nom} : aucun cookie posé par le site`);
  }
  if (/location\.(hash|search)\s*=|[?&#](token|jeton)=/.test(compte)) err('compte.js : le jeton ne doit jamais passer dans l’adresse');
  if (!/ORIGINES_SITE = \['https:\/\/buildiot\.olution\.info'\]/.test(compte)) err('compte.js : l’API ne doit être appelée que depuis le site publié (ORIGINES_SITE)');
  if (/localStorage\./.test(compte)) err('compte.js : n’utilise pas localStorage (seul avancement.js y range l’avancement)');

  // 2. Clé d'avancement inchangée (cahier des charges : buildiot:v1:<profil>:<carte>).
  if (!avancement.includes("const PREFIXE = 'buildiot:v1:'") || !avancement.includes('`${PREFIXE}${profil}:${carte}`')) {
    err('avancement.js : la clé « buildiot:v1:<profil>:<carte> » ne doit pas changer');
  }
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
  // 5. Vue enseignant : une entrée par profil, avec ce qu'il faut pour fait/total et le verrou.
  const vue = join(SITE, 'compte/cartes/index.html');
  if (!existsSync(vue)) return err('/compte/cartes/ absente');
  const m = readFileSync(vue, 'utf8').match(/id="donnees-cartes">([\s\S]*?)<\/script>/);
  const donnees = m ? JSON.parse(m[1]) : null;
  for (const p of Object.values(modele.profils)) {
    const d = donnees?.profils?.[p.id];
    if (!d) { err(`/compte/cartes/ : profil ${p.id} absent`); continue; }
    if (d.quantite !== p.quantite || d.pieces.length !== Object.keys(p.pieces).length) err(`/compte/cartes/ : ${p.id} incomplet`);
    if (!d.controles.length || !d.alimFixe.length) err(`/compte/cartes/ : ${p.id} sans contrôles ou pièces d’alimentation`);
  }
  info(`comptes : bloc de connexion masqué par défaut sur ${n} page(s), vue enseignant pour ${Object.keys(donnees.profils).length} profils`);
}
