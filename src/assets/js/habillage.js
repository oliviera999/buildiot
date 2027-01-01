/* Habillage écran : petits ajouts de présentation, sans toucher au contenu ni au PDF
 * (WeasyPrint n'exécute pas de JavaScript ; le texte du sommaire et des images reste celui du HTML).
 *  1. photos « scotchées » : classe .photo + légende (le texte alternatif de l'image sert de légende) ;
 *  2. sommaire : le numéro d'entrée (« 3. » ou « Étape 3 ») passe en Raleway ;
 *  3. accessibilité : les encadrés d'Olu (<aside>) deviennent des notes (pas des « landmarks »),
 *     les tableaux qui défilent se parcourent au clavier.
 *  4. impression : les blocs repliés (<details>) s'ouvrent le temps d'imprimer.
 * Le mode Souder fabrique une partie de sa page après coup (Alpine) : on repasse à chaque ajout. */
(function () {
  var nTableau = 0;

  function photos(racine) {
    racine.querySelectorAll('a.image-etape:not(.photo)').forEach(function (a) {
      var img = a.querySelector('img');
      a.classList.add('photo');
      if (!img || !img.alt || a.querySelector('.photo-legende')) return;
      var leg = document.createElement('span');
      leg.className = 'photo-legende';
      leg.setAttribute('aria-hidden', 'true'); // le texte alternatif est déjà lu avec l'image
      leg.textContent = img.alt;
      a.appendChild(leg);
    });
  }

  function sommaire(racine) {
    racine.querySelectorAll('.sommaire a').forEach(function (a) {
      if (a.querySelector('.som-num')) return;
      var t = a.textContent.trim();
      var m = t.match(/^(Étape\s+\d+|\d+\.)(\s*:)?\s*(.*)$/);
      var num = document.createElement('span');
      num.className = 'som-num';
      var txt = document.createElement('span');
      txt.className = 'som-txt';
      var sep = null;
      if (m) {
        num.textContent = m[1]; txt.textContent = m[3];
        if (m[2]) { sep = document.createElement('span'); sep.className = 'sr'; sep.textContent = ' :'; }
      }
      else { num.textContent = '·'; num.setAttribute('aria-hidden', 'true'); txt.textContent = t; }
      a.textContent = '';
      a.appendChild(num);
      if (sep) a.appendChild(sep); // le « : » du titre reste lu par les lecteurs d'écran
      a.appendChild(document.createTextNode(' ')); // garde l'espace pour les lecteurs d'écran
      a.appendChild(txt);
    });
  }

  function accessibilite(racine) {
    racine.querySelectorAll('aside.olu:not([role])').forEach(function (a) { a.setAttribute('role', 'note'); });
    racine.querySelectorAll('.tableau:not([tabindex])').forEach(function (d) {
      nTableau += 1;
      d.setAttribute('tabindex', '0');
      d.setAttribute('role', 'group');
      d.setAttribute('aria-label', 'Tableau ' + nTableau + ' (défile si besoin)');
    });
  }

  function habiller() { photos(document); sommaire(document); accessibilite(document); }

  // Un <details> fermé n'imprime que son titre : on ouvre tout avant l'impression,
  // puis on referme ceux qui étaient fermés (ceux que l'élève avait ouverts le restent).
  // Exception : dans une zone marquée data-impression="tel-quel" (tableau de Composants, des dizaines
  // de blocs « Alternatives »), le papier garde ce qui est ouvert à l'écran.
  var fermes = [];
  window.addEventListener('beforeprint', function () {
    document.querySelectorAll('details:not([open])').forEach(function (d) {
      if (d.closest('[data-impression="tel-quel"]')) return;
      d.open = true;
      fermes.push(d);
    });
  });
  window.addEventListener('afterprint', function () {
    fermes.forEach(function (d) { d.open = false; });
    fermes = [];
  });

  habiller();
  var attente = false;
  new MutationObserver(function () {
    if (attente) return;
    attente = true;
    requestAnimationFrame(function () { attente = false; habiller(); });
  }).observe(document.body, { childList: true, subtree: true });
})();
