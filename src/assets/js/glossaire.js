/* Glossaire : un clic sur un mot souligné (a.gl) ouvre sa définition SUR la page en cours, sans la quitter.
 *  - Les définitions viennent de /glossaire.json (chargé quand la page est au repos, ou au premier clic, puis gardé).
 *  - Sans JavaScript, ou si le chargement échoue, le lien garde son adresse (/glossaire/#mot) : il ouvre la page du glossaire.
 *  - Une seule fenêtre de définition : sur téléphone, un volet qui monte du bas ; sur grand écran, une carte sous le mot,
 *    toujours dans l'écran. Un seul mot est marqué « ouvert ».
 *  - Clavier : Entrée sur le mot ouvre ; Échap ferme et rend le focus au mot ; Tab après le dernier lien de la fenêtre
 *    la ferme aussi. Les mots de la définition (« Voir aussi ») remplacent la définition affichée ; « Retour » revient.
 *  - La fenêtre se ferme quand son mot disparaît de l'écran (changement d'étape de Souder, bloc replié).
 *  - Page /glossaire/ : les mots descendent à leur entrée (pas de fenêtre) ; recherche (#gl-filtre). */
(function () {
  var donnees = null;
  var chargement = null;
  var pop = null;
  var declencheur = null;
  var pile = [];
  var large = window.matchMedia('(min-width: 680px)');
  var pageGlossaire = !!document.getElementById('gl-filtre');

  function visible(n) { return !!n && n.isConnected && n.getClientRects().length > 0; }

  function charger() {
    if (donnees) return Promise.resolve(donnees);
    if (!chargement) {
      chargement = fetch('/glossaire.json', { credentials: 'omit' })
        .then(function (r) { if (!r.ok) throw new Error('glossaire ' + r.status); return r.json(); })
        .then(function (j) { donnees = j; return j; })
        .catch(function (e) { chargement = null; throw e; });
    }
    return chargement;
  }

  function el(nom, classe, html) {
    var n = document.createElement(nom);
    if (classe) n.className = classe;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function creer() {
    pop = el('div', 'gl-pop');
    pop.id = 'gl-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-modal', 'false');
    pop.setAttribute('aria-labelledby', 'gl-pop-titre');
    pop.tabIndex = -1;
    pop.hidden = true;
    document.body.appendChild(pop);
    // Un niveau déplié (« Pourquoi ça compte ») allonge la fenêtre : on la replace. « toggle » ne remonte pas, d'où la capture.
    pop.addEventListener('toggle', function () { if (!pop.hidden) placer(); }, true);
    // Clavier : Tab après le dernier élément (ou Maj+Tab avant le premier) ferme et rend le focus au mot.
    pop.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Tab') return;
      var f = Array.prototype.filter.call(pop.querySelectorAll('a[href], button, summary'), visible);
      var ici = document.activeElement;
      if (ev.shiftKey ? (ici === pop || ici === f[0]) : ici === f[f.length - 1]) { ev.preventDefault(); fermerPop(); }
    });
    // Le focus part ailleurs dans la page (clic sur un champ, raccourci) : la fenêtre se ferme, le focus reste où il va.
    pop.addEventListener('focusout', function (ev) {
      if (pop.hidden || !ev.relatedTarget || pop.contains(ev.relatedTarget)) return;
      fermerPop(true);
    });
  }

  function remplir(id) {
    var e = donnees[id];
    pop.textContent = '';
    var tete = el('div', 'gl-pop-tete');
    if (pile.length > 1) {
      var retour = el('button', 'gl-pop-retour');
      retour.type = 'button';
      retour.textContent = '← Retour';
      retour.addEventListener('click', function () { pile.pop(); remplir(pile[pile.length - 1]); pop.focus(); });
      tete.appendChild(retour);
    }
    var titre = el('b', 'gl-pop-titre');
    titre.id = 'gl-pop-titre';
    titre.textContent = e.t;
    tete.appendChild(titre);
    var fermer = el('button', 'gl-pop-fermer');
    fermer.type = 'button';
    fermer.setAttribute('aria-label', 'Fermer la définition');
    fermer.textContent = '×';
    fermer.addEventListener('click', fermerPop);
    tete.appendChild(fermer);
    pop.appendChild(tete);
    if (e.a && e.a.length) pop.appendChild(el('p', 'gl-pop-aussi', 'aussi : ' + e.a.join(', ').replace(/</g, '&lt;')));
    pop.appendChild(el('p', 'gl-pop-court', e.c));
    if (e.x) pop.appendChild(el('p', 'gl-pop-confondre', '<b>Ne pas confondre.</b> ' + e.x));
    [['p', 'Pourquoi ça compte'], ['m', 'Pour aller plus loin']].forEach(function (k) {
      if (!e[k[0]]) return;
      var d = el('details', 'gl-pop-niveau');
      d.appendChild(el('summary', null, k[1]));
      d.appendChild(el('div', 'gl-pop-corps', e[k[0]]));
      pop.appendChild(d);
    });
    if (e.v && e.v.length) {
      var voir = el('p', 'gl-pop-voir');
      voir.appendChild(document.createTextNode('Voir aussi : '));
      e.v.forEach(function (v, i) {
        if (i) voir.appendChild(document.createTextNode(', '));
        var a = el('a', 'gl');
        a.href = '/glossaire/#' + v[0];
        a.setAttribute('data-gl', v[0]);
        a.textContent = v[1];
        voir.appendChild(a);
      });
      pop.appendChild(voir);
    }
    var pied = el('p', 'gl-pop-pied');
    var lien = el('a');
    lien.href = '/glossaire/#' + id;
    lien.textContent = 'Voir dans le glossaire';
    pied.appendChild(lien);
    pop.appendChild(pied);
  }

  // Grand écran : la carte se place sous le mot, au-dessus s'il manque de la place, et reste toujours dans l'écran.
  function placer() {
    pop.style.top = '';
    pop.style.left = '';
    if (!large.matches || !declencheur) return;
    var r = declencheur.getBoundingClientRect();
    var h = pop.offsetHeight;
    var l = pop.offsetWidth;
    var y = r.bottom + 8; // position dans l'écran
    if (y + h + 8 > window.innerHeight && r.top - h - 8 >= 8) y = r.top - h - 8;
    // Ni la place dessous ni dessus (définition dépliée, mot en bas de page) : on reste dans l'écran.
    y = Math.max(8, Math.min(y, window.innerHeight - h - 8));
    var x = Math.max(8, Math.min(r.left, document.documentElement.clientWidth - l - 8));
    pop.style.top = y + window.pageYOffset + 'px';
    pop.style.left = x + window.pageXOffset + 'px';
  }

  // Tant que la fenêtre est ouverte : si son mot disparaît (autre étape de Souder, bloc replié, liste refaite), on ferme.
  var controle = false;
  var veille = new MutationObserver(function () {
    if (controle) return;
    controle = true;
    requestAnimationFrame(function () {
      controle = false;
      if (pop && !pop.hidden && declencheur && !visible(declencheur)) fermerPop(true);
    });
  });

  function ouvrir(id, source) {
    if (!pop) creer();
    if (source) {
      // Un seul mot marqué « ouvert » : l'ancien ne l'est plus.
      if (declencheur && declencheur !== source) declencheur.setAttribute('aria-expanded', 'false');
      declencheur = source;
      pile = [];
    }
    pile.push(id);
    remplir(id);
    pop.hidden = false;
    if (declencheur) declencheur.setAttribute('aria-expanded', 'true');
    placer();
    pop.focus({ preventScroll: true });
    veille.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'open'] });
  }

  /** Ferme la fenêtre. Le focus revient au mot, sauf si sansFocus vaut true (le focus est déjà parti ailleurs). */
  function fermerPop(sansFocus) {
    if (!pop || pop.hidden) return;
    pop.hidden = true;
    pile = [];
    veille.disconnect();
    var mot = declencheur;
    declencheur = null;
    if (!mot) return;
    mot.setAttribute('aria-expanded', 'false');
    if (sansFocus !== true && visible(mot)) mot.focus({ preventScroll: true });
  }

  // Les mots annoncent qu'ils ouvrent une fenêtre. Pas sur la page du glossaire, où ils descendent à leur entrée.
  function marquer(racine) {
    if (pageGlossaire) return;
    racine.querySelectorAll('a.gl[data-gl]:not([aria-haspopup])').forEach(function (a) {
      a.setAttribute('aria-haspopup', 'dialog');
      a.setAttribute('aria-expanded', 'false');
    });
  }

  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a.gl[data-gl]');
    if (!a || ev.defaultPrevented || ev.button > 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    // Sur la page du glossaire elle-même, le lien descend à l'entrée : on laisse faire.
    if (pageGlossaire) return;
    ev.preventDefault();
    var id = a.getAttribute('data-gl');
    var dansPop = !!a.closest('.gl-pop');
    charger().then(
      function () {
        if (!donnees[id]) { window.location.href = a.href; return; }
        ouvrir(id, dansPop ? null : a);
      },
      function () { window.location.href = a.href; } // hors ligne : on ouvre la page du glossaire
    );
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') fermerPop();
  });
  document.addEventListener('mousedown', function (ev) {
    if (!pop || pop.hidden) return;
    if (ev.target.closest('.gl-pop') || ev.target.closest('a.gl[data-gl]')) return;
    fermerPop();
  });
  large.addEventListener && large.addEventListener('change', function () { if (pop && !pop.hidden) placer(); });
  window.addEventListener('resize', function () { if (pop && !pop.hidden) placer(); });

  if (!pageGlossaire) {
    marquer(document);
    // Les mots ajoutés après coup (Souder, Explorer) sont marqués eux aussi.
    var attente = false;
    new MutationObserver(function () {
      if (attente) return;
      attente = true;
      requestAnimationFrame(function () { attente = false; marquer(document); });
    }).observe(document.body, { childList: true, subtree: true });

    // Les définitions se chargent quand la page est au repos : le premier clic n'attend pas.
    // Pas en mode « économie de données » ; un échec est sans suite (le clic réessaiera).
    var auRepos = window.requestIdleCallback || function (f) { return setTimeout(f, 1500); };
    auRepos(function () {
      var reseau = navigator.connection;
      if ((reseau && reseau.saveData) || !document.querySelector('a.gl[data-gl]')) return;
      charger().catch(function () {});
    }, { timeout: 4000 }); // page très occupée : au plus tard après 4 s
  }

  // ---------- Page /glossaire/ : recherche ----------
  // On cherche dans le titre et les synonymes, puis dans la définition courte (pas dans « Voir aussi » ni « Sur le site »,
  // qui citent trop de mots). Les entrées trouvées sont rangées dans le bloc « Résultats », le titre d'abord ;
  // l'index des références est filtré lui aussi. Champ vide : chaque entrée retourne dans sa rubrique.
  var champ = document.getElementById('gl-filtre');
  if (champ) {
    var normaliser = function (t) { return (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); };
    var texte = function (n, sel) { var x = n.querySelector(sel); return normaliser(x ? x.textContent : ''); };
    var entrees = Array.prototype.map.call(document.querySelectorAll('.gl-entree'), function (n) {
      var terme = texte(n, '.gl-terme');
      return { n: n, parent: n.parentNode, terme: terme, nom: terme.replace(/ \(.*$/, ''), titre: texte(n, 'h3'), court: texte(n, '.gl-court') };
    });
    var lignes = Array.prototype.map.call(document.querySelectorAll('.gl-index tbody tr'), function (n) {
      var valeurs = Array.prototype.map.call(n.querySelectorAll('small'), function (x) { return x.textContent; }).join(' ');
      return { n: n, ref: texte(n, 'th'), valeurs: normaliser(valeurs) };
    });
    var rubriques = Array.prototype.slice.call(document.querySelectorAll('.gl-rubrique:not(.gl-resultats)'));
    var resultats = document.getElementById('gl-resultats');
    var references = document.getElementById('references');
    var aucun = document.querySelector('.gl-aucun');
    var bilan = document.querySelector('.gl-bilan');
    var puces = document.querySelector('.gl-rubriques');
    var pluriel = function (n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); };

    // Rang d'une entrée pour la recherche q : 0 le nom exact, 1 le titre commence par q, 2 q dans le titre ou un
    // synonyme, 3 q dans la définition courte ; -1 sinon.
    var rang = function (e, q) {
      if (e.nom === q || e.terme === q) return 0;
      if (e.terme.indexOf(q) === 0) return 1;
      if (e.titre.indexOf(q) >= 0) return 2;
      return e.court.indexOf(q) >= 0 ? 3 : -1;
    };

    var filtrer = function () {
      var q = normaliser(champ.value);
      var trouvees = [];
      entrees.forEach(function (e, i) {
        e.n.hidden = false;
        e.parent.appendChild(e.n); // ordre d'origine dans sa rubrique
        var r = q ? rang(e, q) : -1;
        if (r >= 0) trouvees.push({ e: e, r: r, i: i });
      });
      var nLignes = 0;
      lignes.forEach(function (l) {
        var ok = !q || l.ref.indexOf(q) >= 0 || l.valeurs.indexOf(q) >= 0;
        l.n.hidden = !ok;
        if (ok) nLignes += 1;
      });
      rubriques.forEach(function (r) { r.hidden = r === references ? !nLignes : !!q; });
      if (puces) puces.hidden = !!q; // pendant une recherche, les rubriques sont remplacées par les résultats
      trouvees.sort(function (a, b) { return a.r - b.r || a.i - b.i; });
      trouvees.forEach(function (t) { resultats.appendChild(t.e.n); });
      resultats.hidden = !trouvees.length;
      if (aucun) aucun.hidden = !q || trouvees.length > 0 || nLignes > 0;
      if (bilan) {
        var parts = [];
        if (trouvees.length) parts.push(pluriel(trouvees.length, 'terme'));
        if (q && nLignes) parts.push(pluriel(nLignes, 'référence') + ' de la carte' + (trouvees.length ? ' (plus bas)' : ''));
        bilan.textContent = parts.join(' · ');
      }
    };
    champ.addEventListener('input', filtrer);
    if (champ.value) filtrer(); // valeur rendue par le navigateur au retour sur la page

    // Un lien de la page (« Voir aussi », rubrique, index) dont la cible est masquée par la recherche : on vide la
    // recherche pour que la cible s'affiche. Renvoie true si la recherche a été vidée.
    var montrer = function (ancre) {
      var cible = ancre && ancre.length > 1 ? document.getElementById(decodeURIComponent(ancre.slice(1))) : null;
      if (!cible || visible(cible) || !champ.value) return false;
      champ.value = '';
      filtrer();
      return true;
    };
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('a[href]');
      if (a && a.hash && a.pathname === window.location.pathname) montrer(a.hash); // puis le navigateur descend à la cible
    });
    window.addEventListener('hashchange', function () {
      if (montrer(window.location.hash)) document.getElementById(decodeURIComponent(window.location.hash.slice(1))).scrollIntoView();
    });
  }
})();
