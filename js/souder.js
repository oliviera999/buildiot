/* Mode Souder : la prochaine pièce, un appui par lot, annulation, verrou automatique.
 * Critère n° 1 : le moins de clics possible, aucune confirmation, reprise sans clic. */
document.addEventListener('alpine:init', () => {
  // Mémoire de l'onglet (sessionStorage) : carte, vue et étape affichées. Elle sert à rouvrir la même
  // carte au même endroit après un aller-retour vers une fiche ou un rechargement. Rien d'autre n'y est rangé.
  const MEMOIRE = 'buildiot:souder';
  const VUES = ['depart', 'souder', 'controles', 'reprendre'];
  // Page /souder/ : tuiles « Reprendre » (cartes déjà commencées dans ce navigateur, tous profils).
  // « donnees-profils » donne le nom, le total et les pièces de chaque profil.
  window.Alpine.data('reprendre', () => ({
    profils: JSON.parse(document.getElementById('donnees-profils').textContent),
    cartes: [],
    init() {
      this.cartes = window.Avancement.lister().filter((c) => this.profils[c.profil]);
    },
    titre(c) {
      return `${this.profils[c.profil].nom} · carte ${c.carte}`;
    },
    compte(c) {
      const p = this.profils[c.profil];
      const n = c.posees.filter((r) => p.refs.includes(r)).length; // pièces du profil seulement
      return `${n}/${p.quantite} pièce${n > 1 ? 's' : ''} posée${n > 1 ? 's' : ''}`;
    },
  }));
  window.Alpine.data('souder', () => ({
    d: JSON.parse(document.getElementById('donnees-souder').textContent),
    vue: 'carte',
    carte: '',
    saisieCarte: '',
    erreurCarte: '',
    cartesProfil: [], // cartes de ce profil déjà commencées dans ce navigateur
    etat: null,
    etape: 1,
    historique: [],
    message: '',
    alerteSync: '', // envoi refusé que l'élève peut régler (avancement.js)
    minuteur: null,
    detail: {},
    // Garde contre le double appui : après une pose, le lot suivant remonte sous le doigt. Pendant
    // 400 ms, la liste ne reçoit plus les appuis (voir .lots.garde) et poser() ne fait rien.
    garde: false,
    gardeMinuteur: null,
    clavier: false, // dernier geste fait au clavier (et non au doigt ou à la souris)
    stockageOk: true,
    // Olu (habillage) : petite bulle brève après un lot posé, message « étape finie ».
    bulle: '',
    bulleMinuteur: null,
    etapeFinie: '',

    init() {
      this.stockageOk = window.Avancement.disponible();
      // Écran des contrôles : version sobre (fond blanc, ni papier ligné, ni angle, ni ruban, ni Olu).
      this.$watch('vue', (v) => {
        document.body.classList.toggle('sobre', v === 'controles');
        if (v !== 'souder') this.effacerOlu();
      });
      this.$watch('vue', () => this.memoriser());
      this.$watch('etape', () => this.memoriser());
      // Bandeau des étapes (il défile sur téléphone) : la puce courante reste en vue.
      this.$watch('vue', () => this.montrerPuce());
      this.$watch('etape', () => this.montrerPuce());
      window.addEventListener('keydown', () => { this.clavier = true; }, true);
      window.addEventListener('pointerdown', () => { this.clavier = false; }, true);
      this.cartesProfil = window.Avancement.lister().filter((e) => e.profil === this.d.id);
      const url = new URL(location.href);
      const memoire = this.lireMemoire();
      let carte = (url.searchParams.get('carte') || '').trim();
      // Sans numéro dans l'adresse : la carte de cet onglet (retour d'une fiche), sinon la plus récente
      // du profil. Avec « ?nouvelle=1 » (tuile « Nouvelle carte »), le numéro est toujours demandé.
      if (!carte && !url.searchParams.has('nouvelle')) {
        if (memoire) carte = memoire.carte;
        else if (this.cartesProfil.length) carte = this.cartesProfil[0].carte;
      }
      if (carte) this.ouvrirCarte(carte, memoire);
      // Envoi refusé que l'élève peut régler (heure de l'appareil) : dit dans la barre.
      window.addEventListener('avancement:alerte', (ev) => { this.alerteSync = ev.detail || ''; });
      // Accroche de synchronisation (J4) : avancement.js émet « avancement:maj » quand un état
      // plus récent arrive d'ailleurs (serveur, autre onglet) pour la carte ouverte.
      window.addEventListener('avancement:maj', (ev) => {
        const e = window.Avancement.normaliser(ev.detail); // jamais d'état incomplet dans la page
        if (!e || !this.etat || e.profil !== this.d.id || e.carte !== this.carte) return;
        if (e.maj <= (this.etat.maj || '')) return;
        this.etat = e;
        this.historique = [];
        clearTimeout(this.minuteur);
        this.message = '';
        this.effacerOlu();
        // état déjà démarré ailleurs (autre appareil) : on quitte l'écran de départ
        if (e.depart && this.vue === 'depart') { this.vue = 'souder'; this.etape = this.etapeCourante(); }
      });
    },

    // Formulaire « quelle carte ? » : une saisie vide (ou faite d'espaces) est dite, pas ignorée.
    validerCarte() {
      if (!String(this.saisieCarte).trim()) {
        this.erreurCarte = "Écris d'abord le numéro de la carte : il est sur son étiquette.";
        this.$refs.numCarte.focus();
        return;
      }
      this.erreurCarte = '';
      this.ouvrirCarte(this.saisieCarte);
    },
    // memoire : ce que l'onglet affichait en dernier ; pour la même carte, on y revient.
    ouvrirCarte(carte, memoire) {
      carte = String(carte).trim().slice(0, 20);
      if (!carte) return;
      this.carte = carte;
      this.etat = window.Avancement.charger(this.d.id, carte);
      const url = new URL(location.href);
      url.searchParams.set('carte', carte);
      url.searchParams.delete('nouvelle');
      history.replaceState(null, '', url);
      this.historique = [];
      if (!this.etat.depart) {
        this.vue = 'depart';
      } else if (memoire && memoire.carte === carte && VUES.includes(memoire.vue) && this.d.etapes.some((e) => e.n === memoire.etape)) {
        this.vue = memoire.vue;
        this.etape = memoire.etape;
      } else {
        this.vue = 'souder';
        this.etape = this.etapeCourante();
      }
      this.memoriser();
      this.montrerPuce();
    },
    montrerPuce() {
      this.$nextTick(() => {
        const nav = document.querySelector('.etapes-puces');
        const puce = nav && nav.querySelector('.courante');
        if (!puce) return;
        const [n, p] = [nav.getBoundingClientRect(), puce.getBoundingClientRect()];
        nav.scrollLeft += p.left - n.left - (n.width - p.width) / 2;
      });
    },
    lireMemoire() {
      try {
        const m = JSON.parse(sessionStorage.getItem(MEMOIRE) || 'null');
        return m && m.profil === this.d.id && typeof m.carte === 'string' && m.carte ? m : null;
      } catch (e) {
        return null;
      }
    },
    memoriser() {
      if (!this.etat) return;
      try {
        sessionStorage.setItem(MEMOIRE, JSON.stringify({ profil: this.d.id, carte: this.carte, vue: this.vue, etape: this.etape }));
      } catch (e) {
        /* pas de mémoire d'onglet : on rouvrira la carte la plus récente */
      }
    },
    oublierMemoire() {
      try {
        sessionStorage.removeItem(MEMOIRE);
      } catch (e) {
        /* rien à oublier */
      }
    },
    faitDe(etat) {
      return window.Avancement.bilan(this.d, etat).fait;
    },

    sauver() {
      // Écriture refusée (stockage plein, navigation privée) : le bandeau « ce navigateur ne garde rien »
      // s'affiche, et s'efface à la prochaine écriture réussie.
      this.stockageOk = window.Avancement.enregistrer(this.etat) !== false;
    },

    // ---------- lecture de l'état ----------
    estPosee(r) {
      return this.etat.posees.includes(r);
    },
    estPasRecue(r) {
      return this.etat.pasRecues.includes(r);
    },
    enAttente(r) {
      return !this.estPosee(r) && !this.estPasRecue(r);
    },
    get toutesRefs() {
      return this.d.etapes.flatMap((e) => e.lots.flatMap((l) => l.refs));
    },
    // Compteur et règle du verrou : une seule écriture, dans avancement.js (Avancement.bilan).
    get bilan() {
      return window.Avancement.bilan(this.d, this.etat);
    },
    get fait() {
      return this.bilan.fait; // pièces du profil posées : une référence inconnue ne compte pas
    },
    get prochaine() {
      return this.toutesRefs.find((r) => this.enAttente(r)) || null;
    },
    get alimRefs() {
      return this.bilan.alimRefs;
    },
    estAlim(r) {
      return this.alimRefs.includes(r);
    },
    lotsRestants(n) {
      const e = this.d.etapes.find((x) => x.n === n);
      return e ? e.lots.filter((l) => l.refs.some((r) => this.enAttente(r))) : [];
    },
    lotsFaits(n) {
      const e = this.d.etapes.find((x) => x.n === n);
      return e ? e.lots.filter((l) => !l.refs.some((r) => this.enAttente(r)) && l.refs.some((r) => this.estPosee(r))) : [];
    },
    resteEtape(n) {
      const e = this.d.etapes.find((x) => x.n === n);
      return e ? e.lots.flatMap((l) => l.refs).filter((r) => this.enAttente(r)).length : 0;
    },
    // « Finie » : toutes les pièces de l'étape sont posées. Une étape où il ne reste rien à poser parce
    // que des pièces attendent dans « À reprendre » n'est pas finie.
    etapePosee(n) {
      const e = this.d.etapes.find((x) => x.n === n);
      return !!e && e.lots.every((l) => l.refs.every((r) => this.estPosee(r)));
    },
    aReprendreEtape(n) {
      const e = this.d.etapes.find((x) => x.n === n);
      return e ? e.lots.flatMap((l) => l.refs).filter((r) => this.estPasRecue(r)).length : 0;
    },
    texteReste(n) {
      const reste = this.resteEtape(n);
      if (reste) return `${reste} pièce${reste > 1 ? 's' : ''} à poser dans cette étape`;
      if (this.etapePosee(n)) return 'Étape finie.';
      const k = this.aReprendreEtape(n);
      return `Plus rien à poser ici : ${k} pièce${k > 1 ? 's' : ''} dans « À reprendre ».`;
    },
    etapeCourante() {
      const e = this.d.etapes.find((x) => this.resteEtape(x.n) > 0);
      return e ? e.n : this.d.etapes[this.d.etapes.length - 1].n;
    },
    get toutPose() {
      return !this.prochaine;
    },
    attente(lot) {
      return lot.refs.filter((r) => this.enAttente(r));
    },
    plage(refs) {
      // « R43, R44, R45 » → « R43 à R45 » quand les numéros se suivent.
      const out = [];
      let i = 0;
      while (i < refs.length) {
        const m = refs[i].match(/^([A-Z]+)(\d+)$/);
        let j = i;
        if (m) {
          while (j + 1 < refs.length) {
            const n = refs[j + 1].match(/^([A-Z]+)(\d+)$/);
            if (n && n[1] === m[1] && Number(n[2]) === Number(m[2]) + (j + 1 - i)) j++;
            else break;
          }
        }
        out.push(j - i >= 2 ? `${refs[i]} à ${refs[j]}` : refs.slice(i, j + 1).join(', '));
        i = j + 1;
      }
      return out.join(', ');
    },
    // Références rangées par lettre puis par numéro (D8, D9, R1, R2, R10), prêtes pour plage().
    trier(refs) {
      return [...refs].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
    },
    pointsDe(refs) {
      return this.d.points.filter((p) => p.statut !== 'decide' && p.refs.some((r) => refs.includes(r)));
    },
    libellePoint(pt) {
      return pt.statut === 'a-verifier' ? 'À vérifier' : 'À trancher';
    },
    // Point qui concerne plusieurs lots de l'étape affichée : son texte est dit une fois, en tête d'étape.
    pointPartage(pt) {
      const e = this.d.etapes.find((x) => x.n === this.etape);
      return !!e && e.lots.filter((l) => l.refs.some((r) => pt.refs.includes(r))).length > 1;
    },

    // ---------- verrou de première mise sous tension ----------
    caseCochee(id, i) {
      return !!this.etat.controles[`${id}.${i}`];
    },
    controleFait(c) {
      return c.cases.length > 0 && c.cases.every((_, i) => this.caseCochee(c.id, i));
    },
    get blocages() {
      if (!this.etat) return [];
      const b = [];
      const { alimManquantes: manquantes, controlesAFaire: avant, pointsBloquants } = this.bilan;
      if (manquantes.length) {
        const pasRecues = manquantes.filter((r) => this.estPasRecue(r));
        b.push({
          id: 'pieces',
          texte: `${manquantes.length} pièce${manquantes.length > 1 ? 's' : ''} d'alimentation pas encore posée${manquantes.length > 1 ? 's' : ''} : ${this.plage(manquantes)}`,
          detail: pasRecues.length ? `Dont pas encore reçue${pasRecues.length > 1 ? 's' : ''} : ${this.plage(pasRecues)} (page « À reprendre »).` : '',
        });
      }
      if (avant.length) {
        b.push({ id: 'controles', texte: `Contrôles carte débranchée à faire : ${avant.join(', ')}`, detail: '' });
      }
      for (const p of pointsBloquants) {
        b.push({ id: p.id, texte: 'Point à trancher par l’enseignant', detail: p.question });
      }
      return b;
    },
    get verrouOuvert() {
      return !!this.etat && this.bilan.verrouOuvert;
    },

    // ---------- Olu : jamais sur les contrôles (verrou), ni quand une alerte est affichée ----------
    BULLES: ['Bien joué !', 'Une de plus de posée.', 'Et hop, la suivante !', 'Beau travail.'],
    get alerteAffichee() {
      // Même condition que le bandeau jaune « à vérifier / à trancher » de l'étape courante.
      const e = this.d.etapes.find((x) => x.n === this.etape);
      return !!e && this.pointsDe(e.lots.flatMap((l) => l.refs)).length > 0;
    },
    get oluPermis() {
      return this.vue === 'souder' && this.stockageOk && !this.alerteAffichee;
    },
    effacerOlu() {
      clearTimeout(this.bulleMinuteur);
      this.bulle = '';
      this.etapeFinie = '';
    },
    petiteBulle() {
      // 4 phrases fixes, tournantes (aucun texte généré) ; disparaît seule après 2 s.
      // Une fois l'écran remis à jour, on vérifie que la bulle ne recouvrirait aucun avertissement
      // (touche à l'alimentation, sens à respecter, bandeau jaune) : sinon, pas de bulle.
      this.$nextTick(() => {
        if (!this.oluPermis || !this.zoneBulleLibre()) return;
        this.bulle = this.BULLES[this.fait % this.BULLES.length];
        clearTimeout(this.bulleMinuteur);
        this.bulleMinuteur = setTimeout(() => (this.bulle = ''), 2000);
      });
    },
    zoneBulleLibre() {
      // Emplacement de la bulle (voir .olu-bulle) : en bas à gauche, au-dessus de la barre « Annuler ».
      const bas = window.innerHeight - 84;
      const zone = { g: 0, d: Math.min(window.innerWidth, 340), h: bas - 64, b: bas + 4 };
      const gener = document.querySelectorAll('.lot .pastille, .lot .lot-sens, .bandeau-jaune, .lot .lot-alim');
      return ![...gener].some((el) => {
        const r = el.getBoundingClientRect();
        return r.width && r.height && r.left < zone.d && r.right > zone.g && r.top < zone.b && r.bottom > zone.h;
      });
    },

    // ---------- gestes ----------
    noter(texte, annulation) {
      this.historique.push(annulation);
      if (this.historique.length > 50) this.historique.shift();
      // le bandeau du stockage est en haut de page : on le redit ici, sous le pouce
      this.message = this.stockageOk ? texte : `${texte} · pas enregistré dans ce navigateur`;
      clearTimeout(this.minuteur);
      this.minuteur = setTimeout(() => (this.message = ''), 6000);
    },
    poser(refs) {
      const nouvelles = refs.filter((r) => this.enAttente(r));
      if (!nouvelles.length || this.garde) return;
      this.garde = true;
      clearTimeout(this.gardeMinuteur);
      this.gardeMinuteur = setTimeout(() => (this.garde = false), 400);
      this.etat.posees.push(...nouvelles);
      this.sauver();
      const quittee = this.etape;
      const suite = this.resteEtape(quittee) === 0 && !this.toutPose;
      // étape quittée avec des pièces en attente : dit dans le message (pas par Olu, elle n'est pas finie)
      const enAttente = suite && !this.etapePosee(quittee) ? this.aReprendreEtape(quittee) : 0;
      this.noter(
        `${this.plage(nouvelles)} : posée${nouvelles.length > 1 ? 's' : ''}` +
          (enAttente ? `. Étape ${quittee} : ${enAttente} pièce${enAttente > 1 ? 's' : ''} dans « À reprendre »` : ''),
        { type: 'poser', refs: nouvelles, etape: quittee },
      );
      this.effacerOlu();
      const touchAlim = nouvelles.some((r) => this.estAlim(r));
      if (suite) {
        this.etape = this.etapeCourante();
        if (!enAttente) this.etapeFinie = `Étape finie. Prochaine : ${this.etape}.`;
        this.$nextTick(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
      } else if (!touchAlim && !this.toutPose) {
        // pas de bulle réjouie sur une pièce d'alimentation : le verrou reste ce qu'on voit en premier ;
        // ni après la dernière pièce (« la suivante » n'existe plus)
        this.petiteBulle();
      }
      this.focusApresPose(suite);
    },
    // Le bouton touché disparaît avec son lot : sans cela, le focus repart du haut de la page à chaque
    // pièce. Il va au bouton du premier lot restant, ou au titre de l'étape quand on en change
    // (ou quand elle n'a plus de lot). La page ne bouge pas, sauf au clavier si le lot est hors de l'écran.
    focusApresPose(changement) {
      this.$nextTick(() =>
        setTimeout(() => {
          const bouton = changement ? null : document.querySelector('.lots .lot button.btn.grand');
          const cible = bouton || [...document.querySelectorAll('.etape-tete h1')].find((h) => h.offsetParent);
          if (!cible || this.vue !== 'souder') return;
          cible.focus({ preventScroll: true });
          if (this.clavier && bouton) bouton.closest('.lot').scrollIntoView({ block: 'nearest' });
        }, 0),
      );
    },
    annuler() {
      const a = this.historique.pop();
      if (!a) return;
      this.effacerOlu();
      if (a.type === 'poser') {
        this.etat.posees = this.etat.posees.filter((r) => !a.refs.includes(r));
        this.etape = a.etape;
        this.vue = 'souder';
      } else if (a.type === 'deposer') {
        this.etat.posees.push(...a.refs.filter((r) => this.enAttente(r)));
      } else if (a.type === 'recue') {
        // seulement si la pièce n'est ni posée ni déjà « pas reçue » (pas de doublon)
        for (const r of a.refs) if (this.enAttente(r)) this.etat.pasRecues.push(r);
      }
      this.sauver();
      this.message = 'Annulé.';
      clearTimeout(this.minuteur);
      this.minuteur = setTimeout(() => (this.message = ''), 3000);
    },
    // Pièces notées posées par erreur : elles reviennent dans la liste à poser. Marche aussi après un
    // rechargement, quand « Annuler » n'a plus rien à défaire (son historique ne vit que dans la page).
    deposer(refs) {
      const posees = refs.filter((r) => this.estPosee(r));
      if (!posees.length) return;
      this.etat.posees = this.etat.posees.filter((r) => !posees.includes(r));
      this.sauver();
      this.effacerOlu();
      this.noter(`${this.plage(posees)} : remise${posees.length > 1 ? 's' : ''} à poser`, { type: 'deposer', refs: posees });
    },
    basculerPasRecue(r) {
      if (this.estPasRecue(r)) this.etat.pasRecues = this.etat.pasRecues.filter((x) => x !== r);
      else if (!this.estPosee(r)) this.etat.pasRecues.push(r);
      this.sauver();
    },
    recue(r) {
      this.etat.pasRecues = this.etat.pasRecues.filter((x) => x !== r);
      this.sauver();
      this.noter(`${r} : reçue, elle revient à l'étape ${this.d.pieces[r].e}`, { type: 'recue', refs: [r] });
    },
    // Une case se défait en la décochant : elle n'entre pas dans l'historique d'« Annuler »,
    // qui ne défait que des gestes nommés dans son message (pose, « reçue », « remettre à poser »).
    cocher(id, i) {
      const cle = `${id}.${i}`;
      this.etat.controles[cle] = !this.etat.controles[cle];
      this.sauver();
    },
    demarrer() {
      this.etat.depart = true;
      this.sauver();
      this.vue = 'souder';
      this.etape = this.etapeCourante();
      window.scrollTo({ top: 0 });
    },
    aller(vue) {
      this.effacerOlu();
      this.vue = vue;
      window.scrollTo({ top: 0 });
    },
    changerEtape(n) {
      this.effacerOlu();
      this.etape = n;
      this.vue = 'souder';
      window.scrollTo({ top: 0 });
    },
    // Appui sur la barre : mène là où il reste quelque chose à faire.
    allerProchaine() {
      const r = this.prochaine;
      if (r) this.changerEtape(this.d.pieces[r].e);
      else this.aller(this.pasRecuesTriees.length ? 'reprendre' : 'souder');
    },
    get pasRecuesTriees() {
      return this.toutesRefs.filter((r) => this.estPasRecue(r));
    },
  }));
});
