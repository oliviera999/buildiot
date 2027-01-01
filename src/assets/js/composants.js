// Page « Composants » : synthèse de ce qui se pose sur les cartes choisies (une de chaque par défaut),
// avec la tolérance (précis / tolérant), les alternatives, le stock de l'utilisateur et ce qu'il
// reste à se procurer. Les données viennent du modèle du site (src/_data/composants.js) : rien n'est
// recopié à la main.
//
// Mémoire : dans ce navigateur seulement (localStorage), sous deux clés à ne jamais renommer (ce que
// les utilisateurs ont déjà saisi en dépend) :
//   buildiot-composants-stock  : { "<famille>|<valeur>|<empreinte>": nombre de pièces déjà en stock }
//   buildiot-composants-cartes : { "<profil>": nombre de cartes à construire }
(function () {
  const racine = document.getElementById('composants');
  if (!racine) return;
  const d = JSON.parse(document.getElementById('donnees-composants').textContent);
  const corps = document.getElementById('comp-corps');
  const resume = document.getElementById('comp-resume');
  const filtresImprimes = document.getElementById('comp-filtres-actifs');
  const CLE_STOCK = 'buildiot-composants-stock';
  const CLE_CARTES = 'buildiot-composants-cartes';
  const MAX_CARTES = 50;
  const MAX_STOCK = 9999;

  /** Nombre entier entre 0 et max ; tout le reste (texte, vide, négatif) vaut 0. */
  const borner = (n, max) => Math.max(0, Math.min(max, Math.floor(Number(n)) || 0));
  /** Objet lu dans le stockage ; {} s'il est absent, illisible ou d'une autre forme (tableau, texte…). */
  const lire = (cle) => {
    try {
      const v = JSON.parse(localStorage.getItem(cle));
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) {
      return {};
    }
  };
  const ecrire = (cle, valeur) => {
    try {
      localStorage.setItem(cle, JSON.stringify(valeur));
    } catch (e) {
      /* stockage indisponible : la page marche sans mémoire */
    }
  };
  const echapper = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // Ce qui vient du stockage est borné comme une saisie : un nombre abîmé ne fausse pas les totaux.
  const stock = {};
  for (const [cle, n] of Object.entries(lire(CLE_STOCK))) if (borner(n, MAX_STOCK) > 0) stock[cle] = borner(n, MAX_STOCK);
  const cartesLues = lire(CLE_CARTES);
  // Une carte de chaque par défaut (profil absent du stockage, ou valeur qui n'est pas un nombre).
  const cartes = Object.fromEntries(
    d.profils.map((p) => [p.id, cartesLues[p.id] == null || Number.isNaN(Number(cartesLues[p.id])) ? 1 : borner(cartesLues[p.id], MAX_CARTES)]),
  );
  const champs = Object.fromEntries([...racine.querySelectorAll('[data-carte]')].map((i) => [i.dataset.carte, i]));
  for (const [id, i] of Object.entries(champs)) i.value = cartes[id];
  const filtre = (nom) => racine.querySelector(`[data-filtre="${nom}"]`);

  const numero = (r) => Number(r.replace(/\D+/g, '')) || 0;
  const prefixe = (r) => r.replace(/\d+$/, '');
  /** « R20, R21, R22, R23 » → « R20 à R23 ». rendu : ce qui s'écrit pour un repère (le repère lui-même, ou son lien). */
  function compresser(refs, rendu = (r) => r) {
    const s = [...new Set(refs)].sort((a, b) => prefixe(a).localeCompare(prefixe(b)) || numero(a) - numero(b));
    const out = [];
    let i = 0;
    while (i < s.length) {
      let j = i;
      while (j + 1 < s.length && prefixe(s[j + 1]) === prefixe(s[i]) && numero(s[j + 1]) === numero(s[j]) + 1) j++;
      out.push(j - i >= 2 ? `${rendu(s[i])} à ${rendu(s[j])}` : s.slice(i, j + 1).map(rendu).join(', '));
      i = j + 1;
    }
    return out.join(', ');
  }

  /** Le filtre « Précis ou tolérant » garde-t-il ce groupe ? Une pièce sans tolérance n'est ni l'un ni l'autre. */
  function deLaClasse(g) {
    const cl = filtre('classe').value;
    return !cl || (cl === 'precis' ? g.tp : !!g.t && !g.tp);
  }

  /**
   * Lignes de la synthèse : une par (famille, valeur, empreinte). Chaque ligne a ses groupes : les
   * pièces qui ont la même tolérance et les mêmes alternatives, avec leurs repères carte par carte
   * et leur nombre (g.n). Avec le filtre « Précis seulement » ou « Tolérant seulement », la ligne ne
   * garde et ne compte que les groupes de cette classe.
   */
  function calculer() {
    const lignes = new Map();
    for (const p of d.profils) {
      if (cartes[p.id] <= 0) continue;
      for (const x of p.pieces) {
        const cle = `${x.f}|${x.v}|${x.e}`;
        let l = lignes.get(cle);
        if (!l) {
          l = { cle, f: x.f, v: x.v, l: x.l, e: x.e, n: x.n, groupes: new Map() };
          lignes.set(cle, l);
        }
        const cleGroupe = `${x.t || ''}|${x.al || ''}`;
        let g = l.groupes.get(cleGroupe);
        if (!g) {
          g = { cle: cleGroupe, t: x.t || '', tp: !!x.tp, al: x.al || '', parProfil: {} };
          l.groupes.set(cleGroupe, g);
        }
        (g.parProfil[p.id] = g.parProfil[p.id] || []).push(x.ref);
      }
    }
    const liste = [];
    for (const l of lignes.values()) {
      const tous = [...l.groupes.values()];
      // Un repère présent dans plusieurs groupes n'a pas la même tolérance sur toutes les cartes
      // (R39, R58) : chaque groupe dira alors sur quelles cartes il vaut.
      const nbGroupes = {};
      for (const g of tous) {
        g.refs = [...new Set(Object.values(g.parProfil).flat())];
        for (const r of g.refs) nbGroupes[r] = (nbGroupes[r] || 0) + 1;
      }
      l.plusieurs = tous.length > 1;
      l.groupes = tous.filter(deLaClasse);
      if (!l.groupes.length) continue;
      l.total = 0;
      l.parCarte = {};
      for (const g of l.groupes) {
        g.partages = g.refs.filter((r) => nbGroupes[r] > 1);
        g.n = 0;
        for (const [id, refs] of Object.entries(g.parProfil)) {
          g.n += refs.length * cartes[id];
          l.parCarte[id] = (l.parCarte[id] || 0) + refs.length * cartes[id];
        }
        l.total += g.n;
      }
      liste.push(l);
    }
    // Ordre : les familles, puis la valeur (220 Ω avant 1 kΩ, 100 nF avant 10 µF), puis le nom et l'empreinte.
    const rang = (l) => d.familles.findIndex((f) => f.id === l.f);
    const valeur = (l) => (l.n == null ? Number.MAX_VALUE : l.n);
    return liste.sort(
      (a, b) => rang(a) - rang(b) || valeur(a) - valeur(b) || a.l.localeCompare(b.l, 'fr', { numeric: true }) || a.e.localeCompare(b.e, 'fr', { numeric: true }),
    );
  }

  /**
   * Repères d'un groupe ; un repère dont la tolérance change selon la carte nomme ses cartes :
   * « R39 (ffp5cs 12 V) ». Rend du texte ; avec rendu (ce qui s'écrit pour un repère : son lien) et
   * texte (echapper), rend du HTML.
   */
  function reperes(g, rendu = (r) => r, texte = (t) => t) {
    const cartesDe = (r) => d.profils.filter((p) => (g.parProfil[p.id] || []).includes(r)).map((p) => p.nom).join(', ');
    return [compresser(g.refs.filter((r) => !g.partages.includes(r)), rendu), ...g.partages.map((r) => `${rendu(r)} (${texte(cartesDe(r))})`)].filter(Boolean).join(', ');
  }
  /**
   * Lien d'un repère vers sa fiche : celle de la première carte choisie où ce groupe pose la pièce
   * (la fiche d'une pièce change d'une carte à l'autre). Sans fiche : le repère seul.
   */
  function lienFiche(g, ref) {
    const p = d.profils.find((x) => cartes[x.id] > 0 && (g.parProfil[x.id] || []).includes(ref) && !x.sansFiche.includes(ref));
    return p ? `<a href="/piece/${p.id}/${encodeURIComponent(ref)}/" aria-label="Fiche de ${echapper(ref)} (${echapper(p.nom)})">${echapper(ref)}</a>` : echapper(ref);
  }
  /** « 3 pièces » : dit seulement quand la ligne a plusieurs groupes (sinon c'est la quantité de la ligne). */
  const nombreDe = (l, g) => (l.plusieurs ? `${g.n} pièce${g.n > 1 ? 's' : ''}` : '');

  const aFournir = (l) => Math.max(0, l.total - (stock[l.cle] || 0));

  /** Texte prêt pour la recherche : sans accents ni majuscules, µ et μ → u, « 4.7 » = « 4,7 », « 4,7 kΩ » = « 4,7kΩ ». */
  const simplifier = (t) =>
    String(t)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[µμ]/g, 'u')
      .replace(/(\d)[.,](?=\d)/g, '$1,')
      .replace(/(\d)\s+(?=(?:[a-zω]{1,3}|%)(?![a-zω\d]))/g, '$1');
  const LETTRE = /[a-zω]/;
  const CHIFFRE = /\d/;
  /**
   * Le mot est-il dans le texte sans couper un mot ni un nombre ? Un mot peut être tapé en partie
   * (« resist »), mais « r1 » ne trouve pas « r13 », « uf » ne trouve pas « suffit » et « 1k » ne
   * trouve pas « 5,1k ».
   */
  function contient(texte, mot) {
    for (let i = texte.indexOf(mot); i >= 0; i = texte.indexOf(mot, i + 1)) {
      const avant = texte[i - 1] || ' ';
      const apres = texte[i + mot.length] || ' ';
      const debut = LETTRE.test(mot[0]) ? !LETTRE.test(avant) : CHIFFRE.test(mot[0]) ? !(CHIFFRE.test(avant) || (avant === ',' && CHIFFRE.test(texte[i - 2] || ' '))) : true;
      const fin = CHIFFRE.test(mot[mot.length - 1]) ? !(CHIFFRE.test(apres) || (apres === ',' && CHIFFRE.test(texte[i + mot.length + 1] || ' '))) : true;
      if (debut && fin) return true;
    }
    return false;
  }
  const titreFamille = Object.fromEntries(d.familles.map((f) => [f.id, f.titre]));

  function visible(l) {
    const fam = filtre('famille').value;
    if (fam && l.f !== fam) return false;
    // Recherche : tous les mots tapés doivent se trouver dans la ligne (nom, valeur, empreinte,
    // famille, repères, tolérances, alternatives).
    const mots = simplifier(filtre('texte').value).split(/\s+/).filter(Boolean);
    if (mots.length) {
      const texte = simplifier([l.l, l.v, l.e, titreFamille[l.f] || '', ...l.groupes.flatMap((g) => [...g.refs, g.t, g.al])].join(' | '));
      if (!mots.every((mot) => contient(texte, mot))) return false;
    }
    if (filtre('manque').checked && aFournir(l) === 0) return false;
    return true;
  }

  // Lignes affichées : { l, tr }. Une saisie de stock ne refait pas le tableau : elle met à jour
  // sa ligne et le résumé, pour que le curseur reste dans le champ et que rien ne se replie.
  let vues = [];
  let ligneVide = null;

  // Alternatives dépliées : ce que veut le bouton (toutOuvert), plus les blocs ouverts ou fermés
  // à la main (exceptions). Gardé d'un affichage à l'autre : filtrer ne replie rien.
  let toutOuvert = false;
  const exceptions = new Set();
  const cleAlt = new WeakMap();
  corps.addEventListener(
    'toggle',
    (ev) => {
      const cle = cleAlt.get(ev.target);
      if (!cle) return;
      if (ev.target.open === toutOuvert) exceptions.delete(cle);
      else exceptions.add(cle);
    },
    true,
  );

  function resumer() {
    const liste = vues.filter((v) => !v.tr.hidden).map((v) => v.l);
    const nbCartes = Object.values(cartes).reduce((s, n) => s + n, 0);
    const pieces = liste.reduce((s, l) => s + l.total, 0);
    const manque = liste.reduce((s, l) => s + aFournir(l), 0);
    resume.textContent = nbCartes
      ? `${nbCartes} carte${nbCartes > 1 ? 's' : ''} · ${liste.length} composant${liste.length > 1 ? 's' : ''} différent${liste.length > 1 ? 's' : ''} · ${pieces} pièce${pieces > 1 ? 's' : ''} au total · ${manque} à se fournir`
      : 'Aucune carte choisie : ajoute au moins une carte.';
    if (ligneVide) ligneVide.hidden = liste.length > 0;
    const filtres = filtresActifs();
    filtresImprimes.textContent = filtres.length ? `Filtres : ${filtres.join(', ')}.` : '';
  }

  /** Après une saisie de stock : la ligne seulement (reste à fournir, couleur, filtre « ce qui manque »). */
  function majLigne({ l, tr }) {
    const reste = aFournir(l);
    tr.classList.toggle('manque', reste > 0);
    tr.querySelector('.fournir').textContent = reste;
    if (filtre('manque').checked && reste === 0) tr.hidden = true;
  }

  function afficher() {
    corps.textContent = '';
    vues = [];
    for (const l of calculer().filter(visible)) {
      const tr = document.createElement('tr');
      const vue = { l, tr };
      vues.push(vue);
      if (aFournir(l) > 0) tr.className = 'manque';
      const parCarte = d.profils.filter((p) => l.parCarte[p.id]).map((p) => `${p.nom} : ${l.parCarte[p.id]}`).join(' · ');
      // Chaque repère mène à sa fiche.
      const suite = (g) => `<span class="comp-refs">${[reperes(g, (r) => lienFiche(g, r), echapper), nombreDe(l, g)].filter(Boolean).join(' · ')}</span>`;
      const cTol = l.groupes
        .map((g) =>
          g.t
            ? `<p class="comp-tol"><span class="etiquette ${g.tp ? 'tol-precis' : 'tol-tolerant'}">${g.tp ? 'Précis' : 'Tolérant'}</span> ${echapper(g.t.replace(/^(précis|tolérant) : /, ''))} ${suite(g)}</p>`
            : `<p class="comp-tol">${suite(g)}</p>`,
        )
        .join('');
      // Alternatives cachées par défaut : un « Alternatives » à déplier par groupe de repères.
      const cAlt = l.groupes
        .map((g, i) => (g.al ? `<details class="alt comp-alt" data-groupe="${i}"><summary>Alternatives <span class="comp-refs">${echapper(reperes(g))}</span></summary><p>${echapper(g.al)}</p></details>` : ''))
        .join('') || '<p class="comp-alt">—</p>';
      // data-col : nom de la colonne, affiché devant la valeur quand la ligne devient une carte (téléphone).
      tr.setAttribute('role', 'row');
      tr.innerHTML = `
        <td role="cell"><span class="comp-valeur">${echapper(l.l)}</span><small>${echapper(l.e)}</small><small class="comp-profils">${echapper(parCarte)}</small></td>
        <td role="cell">${cTol}</td>
        <td role="cell"${l.groupes.some((g) => g.al) ? '' : ' class="comp-vide"'}>${cAlt}</td>
        <td role="cell" class="num" data-col="Quantité">${l.total}</td>
        <td role="cell" class="num" data-col="J'en ai déjà"><input type="number" min="0" max="${MAX_STOCK}" inputmode="numeric" value="${stock[l.cle] || 0}" aria-label="J'en ai déjà : ${echapper(l.l)}"></td>
        <td role="cell" class="num fournir" data-col="À se fournir">${aFournir(l)}</td>`;
      for (const el of tr.querySelectorAll('details.alt')) {
        const cle = `${l.cle}|${l.groupes[el.dataset.groupe].cle}`;
        cleAlt.set(el, cle);
        el.open = toutOuvert !== exceptions.has(cle);
      }
      tr.querySelector('input').addEventListener('change', (ev) => {
        const n = borner(ev.target.value, MAX_STOCK);
        ev.target.value = n; // le champ montre le nombre retenu (« -2 » → 0, « 2,7 » → 2)
        if (n) stock[l.cle] = n;
        else delete stock[l.cle];
        ecrire(CLE_STOCK, stock);
        majLigne(vue);
        resumer();
      });
      corps.appendChild(tr);
    }
    ligneVide = document.createElement('tr');
    ligneVide.setAttribute('role', 'row');
    ligneVide.innerHTML = '<td role="cell" colspan="6">Aucun composant ne correspond.</td>';
    corps.appendChild(ligneVide);
    resumer();
  }

  for (const [id, i] of Object.entries(champs)) {
    i.addEventListener('input', () => {
      cartes[id] = borner(i.value, MAX_CARTES);
      ecrire(CLE_CARTES, cartes);
      afficher();
    });
    // En quittant le champ, il montre le nombre retenu (« 999 » → 50, « -2 » → 0, vide → 0).
    i.addEventListener('change', () => {
      i.value = cartes[id];
    });
  }
  racine.querySelector('[data-action="toutes"]').addEventListener('click', () => {
    for (const [id, i] of Object.entries(champs)) { i.value = 1; cartes[id] = 1; }
    ecrire(CLE_CARTES, cartes);
    afficher();
  });
  racine.querySelector('[data-action="aucune"]').addEventListener('click', () => {
    for (const [id, i] of Object.entries(champs)) { i.value = 0; cartes[id] = 0; }
    ecrire(CLE_CARTES, cartes);
    afficher();
  });
  // « Tout déplier / tout replier » les alternatives du tableau (les blocs ouverts à la main sont oubliés).
  const bascule = racine.querySelector('[data-action="alternatives"]');
  bascule.addEventListener('click', () => {
    toutOuvert = !toutOuvert;
    exceptions.clear();
    for (const el of corps.querySelectorAll('details.alt')) el.open = toutOuvert;
    bascule.textContent = toutOuvert ? 'Replier les alternatives' : 'Déplier les alternatives';
    bascule.setAttribute('aria-expanded', String(toutOuvert));
  });
  for (const nom of ['famille', 'classe', 'texte', 'manque']) filtre(nom).addEventListener('input', afficher);

  /** Filtres en cours, en clair (dernière ligne du CSV, et ligne imprimée sous le résumé). */
  function filtresActifs() {
    const liste = [];
    const fam = d.familles.find((f) => f.id === filtre('famille').value);
    if (fam) liste.push(`famille « ${fam.titre} »`);
    if (filtre('classe').value) liste.push(filtre('classe').value === 'precis' ? 'précis seulement' : 'tolérant seulement');
    if (filtre('texte').value.trim()) liste.push(`recherche « ${filtre('texte').value.trim()} »`);
    if (filtre('manque').checked) liste.push('seulement ce qui manque');
    return liste;
  }

  // Export CSV pour tableur français : BOM UTF-8, « ; », une ligne par ligne affichée. Les nombres
  // sont écrits tels quels ; un texte qui commence par = + - @ reçoit une apostrophe, sinon le
  // tableur le prendrait pour une formule (« +5V »). La dernière ligne dit pour quelles cartes et
  // avec quels filtres la liste a été faite.
  document.querySelector('[data-action="csv"]').addEventListener('click', () => {
    const cel = (t) => (typeof t === 'number' ? String(t) : `"${String(t).replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""')}"`);
    const choisies = d.profils.filter((p) => cartes[p.id] > 0);
    const lignes = [
      ['Famille', 'Composant', 'Empreinte', 'Repères', 'Précis ou tolérant', 'Alternatives', ...choisies.map((p) => `${p.nom} (${cartes[p.id]} carte${cartes[p.id] > 1 ? 's' : ''})`), 'Quantité', "J'en ai déjà", 'À se fournir'],
    ];
    for (const { l } of vues.filter((v) => !v.tr.hidden)) {
      lignes.push([
        titreFamille[l.f] || l.f,
        l.l,
        l.e,
        compresser(l.groupes.flatMap((g) => g.refs)),
        l.groupes.map((g) => (g.t ? `${[reperes(g), nombreDe(l, g)].filter(Boolean).join(', ')} : ${g.t}` : '')).filter(Boolean).join(' / '),
        l.groupes.map((g) => (g.al ? `${reperes(g)} : ${g.al}` : '')).filter(Boolean).join(' / '),
        ...choisies.map((p) => l.parCarte[p.id] || 0),
        l.total,
        stock[l.cle] || 0,
        aFournir(l),
      ]);
    }
    const filtres = filtresActifs();
    lignes.push([
      `Liste faite pour : ${choisies.map((p) => `${p.nom} × ${cartes[p.id]}`).join(', ') || 'aucune carte'}. ${filtres.length ? `Filtres : ${filtres.join(', ')}.` : 'Aucun filtre : tous les composants.'}`,
    ]);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + lignes.map((ligne) => ligne.map(cel).join(';')).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
    a.download = 'composants-n3-universal.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  afficher();
})();
