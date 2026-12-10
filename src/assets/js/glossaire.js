/* Glossaire : un clic sur un mot souligné (a.gl) ouvre sa définition SUR la page en cours, sans la quitter.
 *  - Les définitions viennent de /glossaire.json (chargé au premier clic, puis gardé).
 *  - Sans JavaScript, ou si le chargement échoue, le lien garde son adresse (/glossaire/#mot) : il ouvre la page du glossaire.
 *  - Une seule fenêtre de définition : sur téléphone, un volet qui monte du bas ; sur grand écran, une carte sous le mot.
 *  - Clavier : Entrée sur le mot ouvre ; Échap ferme et rend le focus au mot. Les mots de la définition (« Voir aussi »)
 *    remplacent la définition affichée ; « Retour » revient à la précédente.
 *  - Page /glossaire/ : filtre de recherche (#gl-filtre). Rien ne change sans lui. */
(function () {
  var donnees = null;
  var chargement = null;
  var pop = null;
  var declencheur = null;
  var pile = [];
  var large = window.matchMedia('(min-width: 680px)');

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

  function placer() {
    pop.style.top = '';
    pop.style.left = '';
    pop.style.maxWidth = '';
    if (!large.matches || !declencheur) return;
    var r = declencheur.getBoundingClientRect();
    var h = pop.offsetHeight;
    var l = pop.offsetWidth;
    var x = r.left + window.pageXOffset;
    var bas = r.bottom + window.pageYOffset + 8;
    // Pas la place en dessous : au-dessus du mot.
    if (r.bottom + h + 16 > window.innerHeight && r.top - h - 16 > 0) bas = r.top + window.pageYOffset - h - 8;
    x = Math.max(window.pageXOffset + 8, Math.min(x, window.pageXOffset + document.documentElement.clientWidth - l - 8));
    pop.style.top = bas + 'px';
    pop.style.left = x + 'px';
  }

  function ouvrir(id, source) {
    if (!pop) creer();
    if (source) { declencheur = source; pile = []; }
    pile.push(id);
    remplir(id);
    pop.hidden = false;
    if (declencheur) declencheur.setAttribute('aria-expanded', 'true');
    placer();
    pop.focus({ preventScroll: true });
  }

  function fermerPop() {
    if (!pop || pop.hidden) return;
    pop.hidden = true;
    pile = [];
    if (declencheur) {
      declencheur.setAttribute('aria-expanded', 'false');
      declencheur.focus({ preventScroll: true });
      declencheur = null;
    }
  }

  function marquer(racine) {
    racine.querySelectorAll('a.gl[data-gl]:not([aria-haspopup])').forEach(function (a) {
      a.setAttribute('aria-haspopup', 'dialog');
      a.setAttribute('aria-expanded', 'false');
    });
  }

  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a.gl[data-gl]');
    if (!a || ev.defaultPrevented || ev.button > 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    // Sur la page du glossaire elle-même, le lien descend à l'entrée : on laisse faire.
    if (document.getElementById('gl-filtre') && !a.closest('.gl-pop')) return;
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

  marquer(document);
  var attente = false;
  new MutationObserver(function () {
    if (attente) return;
    attente = true;
    requestAnimationFrame(function () { attente = false; marquer(document); });
  }).observe(document.body, { childList: true, subtree: true });

  // ---------- Page /glossaire/ : filtre ----------
  var champ = document.getElementById('gl-filtre');
  if (champ) {
    var entrees = Array.prototype.slice.call(document.querySelectorAll('.gl-entree'));
    var textes = entrees.map(function (n) { return n.textContent.toLowerCase(); });
    var aucun = document.querySelector('.gl-aucun');
    var rubriques = Array.prototype.slice.call(document.querySelectorAll('.gl-rubrique'));
    var normaliser = function (t) { return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
    textes = textes.map(normaliser);
    champ.addEventListener('input', function () {
      var q = normaliser(champ.value.trim());
      var n = 0;
      entrees.forEach(function (e, i) {
        var ok = !q || textes[i].indexOf(q) >= 0;
        e.hidden = !ok;
        if (ok) n += 1;
      });
      rubriques.forEach(function (r) {
        if (r.id === 'references') { r.hidden = !!q; return; }
        r.hidden = !r.querySelector('.gl-entree:not([hidden])');
      });
      if (aucun) aucun.hidden = n > 0;
    });
  }
})();
