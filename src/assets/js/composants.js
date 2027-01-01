// Page « Composants » : synthèse de ce qui se pose sur les cartes choisies (une de chaque par défaut),
// avec la tolérance (précis / tolérant), les alternatives, le stock de l'utilisateur et ce qu'il
// reste à se procurer. Les données viennent du modèle du site (src/_data/composants.js) : rien n'est
// recopié à la main. Le stock est gardé dans ce navigateur seulement (localStorage).
(function () {
  const racine = document.getElementById('composants');
  if (!racine) return;
  const d = JSON.parse(document.getElementById('donnees-composants').textContent);
  const corps = document.getElementById('comp-corps');
  const resume = document.getElementById('comp-resume');
  const CLE_STOCK = 'buildiot-composants-stock';
  const CLE_CARTES = 'buildiot-composants-cartes';

  const lire = (cle, defaut) => {
    try {
      return JSON.parse(localStorage.getItem(cle)) || defaut;
    } catch (e) {
      return defaut;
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

  const stock = lire(CLE_STOCK, {});
  const cartes = Object.assign(Object.fromEntries(d.profils.map((p) => [p.id, 1])), lire(CLE_CARTES, {}));
  const champs = Object.fromEntries([...racine.querySelectorAll('[data-carte]')].map((i) => [i.dataset.carte, i]));
  for (const [id, i] of Object.entries(champs)) i.value = cartes[id] ?? 1;
  const filtre = (nom) => racine.querySelector(`[data-filtre="${nom}"]`);

  const numero = (r) => Number(r.replace(/\D+/g, '')) || 0;
  const prefixe = (r) => r.replace(/\d+$/, '');
  /** « R20, R21, R22, R23 » → « R20 à R23 ». */
  function compresser(refs) {
    const s = [...new Set(refs)].sort((a, b) => prefixe(a).localeCompare(prefixe(b)) || numero(a) - numero(b));
    const out = [];
    let i = 0;
    while (i < s.length) {
      let j = i;
      while (j + 1 < s.length && prefixe(s[j + 1]) === prefixe(s[i]) && numero(s[j + 1]) === numero(s[j]) + 1) j++;
      out.push(j - i >= 2 ? `${s[i]} à ${s[j]}` : s.slice(i, j + 1).join(', '));
      i = j + 1;
    }
    return out.join(', ');
  }

  /** Lignes de la synthèse : une par (famille, valeur, empreinte), avec ses tolérances distinctes. */
  function calculer() {
    const lignes = new Map();
    for (const p of d.profils) {
      const n = Number(cartes[p.id]) || 0;
      if (n <= 0) continue;
      for (const x of p.pieces) {
        const cle = `${x.f}|${x.v}|${x.e}`;
        let l = lignes.get(cle);
        if (!l) {
          l = { cle, f: x.f, v: x.v, l: x.l, e: x.e, total: 0, parCarte: {}, tols: new Map() };
          lignes.set(cle, l);
        }
        l.total += n;
        l.parCarte[p.id] = (l.parCarte[p.id] || 0) + n;
        const tk = `${x.t || ''}|${x.al || ''}`;
        let t = l.tols.get(tk);
        if (!t) {
          t = { t: x.t || '', tp: !!x.tp, c: x.c || '', al: x.al || '', refs: [] };
          l.tols.set(tk, t);
        }
        t.refs.push(x.ref);
      }
    }
    return [...lignes.values()].sort(
      (a, b) => d.familles.findIndex((f) => f.id === a.f) - d.familles.findIndex((f) => f.id === b.f) || a.l.localeCompare(b.l, 'fr', { numeric: true }),
    );
  }

  const aFournir = (l) => Math.max(0, l.total - (Number(stock[l.cle]) || 0));

  function visible(l) {
    const fam = filtre('famille').value;
    if (fam && l.f !== fam) return false;
    const cl = filtre('classe').value;
    const tols = [...l.tols.values()];
    if (cl === 'precis' && !tols.some((t) => t.tp)) return false;
    if (cl === 'tolerant' && !tols.some((t) => t.t && !t.tp)) return false;
    const q = filtre('texte').value.trim().toLowerCase();
    if (q) {
      const dans = `${l.l} ${l.v} ${l.e} ${tols.flatMap((t) => t.refs).join(' ')} ${tols.map((t) => `${t.t} ${t.al}`).join(' ')}`.toLowerCase();
      if (!dans.includes(q)) return false;
    }
    if (filtre('manque').checked && aFournir(l) === 0) return false;
    return true;
  }

  function afficher() {
    const toutes = calculer();
    const liste = toutes.filter(visible);
    const nbCartes = Object.values(cartes).reduce((s, n) => s + (Number(n) || 0), 0);
    const pieces = liste.reduce((s, l) => s + l.total, 0);
    const manque = liste.reduce((s, l) => s + aFournir(l), 0);
    resume.textContent = nbCartes
      ? `${nbCartes} carte${nbCartes > 1 ? 's' : ''} · ${liste.length} composant${liste.length > 1 ? 's' : ''} différent${liste.length > 1 ? 's' : ''} · ${pieces} pièce${pieces > 1 ? 's' : ''} au total · ${manque} à se fournir`
      : 'Aucune carte choisie : ajoute au moins une carte.';
    corps.textContent = '';
    for (const l of liste) {
      const tr = document.createElement('tr');
      if (aFournir(l) > 0) tr.className = 'manque';
      const tols = [...l.tols.values()];
      const parCarte = d.profils.filter((p) => l.parCarte[p.id]).map((p) => `${p.nom} : ${l.parCarte[p.id]}`).join(' · ');
      const cTol = tols
        .map((t) =>
          t.t
            ? `<p class="comp-tol"><span class="etiquette ${t.tp ? 'tol-precis' : 'tol-tolerant'}">${t.tp ? 'Précis' : 'Tolérant'}</span> ${echapper(t.t.replace(/^(précis|tolérant) : /, ''))} <span class="comp-refs">${echapper(compresser(t.refs))}</span></p>`
            : `<p class="comp-refs">${echapper(compresser(t.refs))}</p>`,
        )
        .join('');
      // Alternatives cachées par défaut : un « Alternatives » à déplier par groupe de repères.
      const cAlt = tols
        .map((t) => (t.al ? `<details class="alt comp-alt"><summary>Alternatives <span class="comp-refs">${echapper(compresser(t.refs))}</span></summary><p>${echapper(t.al)}</p></details>` : ''))
        .join('') || '<p class="comp-alt">—</p>';
      // data-col : nom de la colonne, affiché devant la valeur quand la ligne devient une carte (téléphone).
      tr.setAttribute('role', 'row');
      tr.innerHTML = `
        <td role="cell"><span class="comp-valeur">${echapper(l.l)}</span><small>${echapper(l.e)}</small><small class="comp-profils">${echapper(parCarte)}</small></td>
        <td role="cell">${cTol}</td>
        <td role="cell"${tols.some((t) => t.al) ? '' : ' class="comp-vide"'}>${cAlt}</td>
        <td role="cell" class="num" data-col="Quantité">${l.total}</td>
        <td role="cell" class="num" data-col="J'en ai déjà"><input type="number" min="0" inputmode="numeric" value="${Number(stock[l.cle]) || 0}" aria-label="J'en ai déjà : ${echapper(l.l)}"></td>
        <td role="cell" class="num fournir" data-col="À se fournir">${aFournir(l)}</td>`;
      tr.querySelector('input').addEventListener('change', (ev) => {
        const n = Math.max(0, Math.floor(Number(ev.target.value) || 0));
        if (n) stock[l.cle] = n;
        else delete stock[l.cle];
        ecrire(CLE_STOCK, stock);
        afficher();
      });
      corps.appendChild(tr);
    }
    if (!liste.length) {
      const tr = document.createElement('tr');
      tr.setAttribute('role', 'row');
      tr.innerHTML = '<td role="cell" colspan="6">Aucun composant ne correspond.</td>';
      corps.appendChild(tr);
    }
  }

  for (const [id, i] of Object.entries(champs)) {
    i.addEventListener('input', () => {
      cartes[id] = Math.max(0, Math.min(50, Math.floor(Number(i.value) || 0)));
      ecrire(CLE_CARTES, cartes);
      afficher();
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
  // « Tout déplier / tout replier » les alternatives du tableau.
  const bascule = racine.querySelector('[data-action="alternatives"]');
  let toutOuvert = false;
  if (bascule) bascule.addEventListener('click', () => {
    toutOuvert = !toutOuvert;
    for (const el of corps.querySelectorAll('details.alt')) el.open = toutOuvert;
    bascule.textContent = toutOuvert ? 'Replier les alternatives' : 'Déplier les alternatives';
  });
  for (const nom of ['famille', 'classe', 'texte', 'manque']) filtre(nom).addEventListener('input', afficher);

  document.querySelector('[data-action="csv"]').addEventListener('click', () => {
    const cel = (t) => `"${String(t).replace(/"/g, '""')}"`;
    const lignes = [['Composant', 'Empreinte', 'Précis ou tolérant', 'Alternatives', 'Quantité', "J'en ai déjà", 'À se fournir'].map(cel).join(';')];
    for (const l of calculer().filter(visible)) {
      const tols = [...l.tols.values()];
      lignes.push([
        l.l,
        l.e,
        tols.map((t) => (t.t ? `${compresser(t.refs)} : ${t.t}` : '')).filter(Boolean).join(' / '),
        tols.map((t) => (t.al ? `${compresser(t.refs)} : ${t.al}` : '')).filter(Boolean).join(' / '),
        l.total,
        Number(stock[l.cle]) || 0,
        aFournir(l),
      ].map(cel).join(';'));
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lignes.join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'composants-n3-universal.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  afficher();
})();
