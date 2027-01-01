// Vues des cavaliers : tout se lit sans ce script. Il ne fait qu'ajouter le bouton « Imprimer cette page ».
(function () {
  'use strict';
  var zone = document.querySelector('[data-imprimer]');
  if (!zone || typeof window.print !== 'function') return;
  zone.hidden = false;
  zone.querySelector('button').addEventListener('click', function () { window.print(); });
})();
