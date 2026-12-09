/* Module d'avancement : une seule interface, quel que soit le stockage.
 * Aujourd'hui : le navigateur (localStorage), rangé par carte.
 * Plus tard (J4) : l'API ForêtMap, avec la même forme d'état, sans changer les pages.
 *
 * État d'une carte — aucun nom, aucun identifiant de personne :
 *   { v: 1, profil, carte, depart: bool, entree: id | null,
 *     posees: [refs], pasRecues: [refs], controles: { "C1.0": true, … }, maj: ISO }
 */
(function () {
  const PREFIXE = 'buildiot:v1:';
  const cle = (profil, carte) => `${PREFIXE}${profil}:${carte}`;

  const local = {
    lire(profil, carte) {
      try {
        return JSON.parse(localStorage.getItem(cle(profil, carte)) || 'null');
      } catch (e) {
        return null;
      }
    },
    ecrire(etat) {
      try {
        localStorage.setItem(cle(etat.profil, etat.carte), JSON.stringify(etat));
        return true;
      } catch (e) {
        return false;
      }
    },
    lister() {
      const out = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(PREFIXE)) {
            const e = JSON.parse(localStorage.getItem(k) || 'null');
            if (e && e.profil) out.push(e);
          }
        }
      } catch (e) {
        /* stockage indisponible : liste vide */
      }
      return out.sort((a, b) => (b.maj || '').localeCompare(a.maj || ''));
    },
  };

  const nouvel = (profil, carte) => ({
    v: 1,
    profil,
    carte: String(carte),
    depart: false,
    entree: null,
    posees: [],
    pasRecues: [],
    controles: {},
    maj: new Date().toISOString(),
  });

  window.Avancement = {
    stockage: local,
    disponible() {
      try {
        localStorage.setItem(PREFIXE + 'test', '1');
        localStorage.removeItem(PREFIXE + 'test');
        return true;
      } catch (e) {
        return false;
      }
    },
    charger(profil, carte) {
      return Object.assign(nouvel(profil, carte), this.stockage.lire(profil, carte) || {});
    },
    enregistrer(etat) {
      etat.maj = new Date().toISOString();
      return this.stockage.ecrire(etat);
    },
    lister() {
      return this.stockage.lister();
    },
  };
})();
