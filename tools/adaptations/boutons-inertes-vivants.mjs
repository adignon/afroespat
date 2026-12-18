/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ VAGUE 1 / PHASE 1 — « BOUTONS, LIENS ET SECTIONS INERTES »                  ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Source des constats : l'audit du front (RAPPORT-FRONT). Chaque élément dessiné
 * qui ne faisait rien reçoit son vrai geste ici, ou disparaît. Appliquées avant
 * « l'en-tête global » (voir `tools/generate-screens.mjs`), comme les adaptations
 * des autres lots : elles lisent des cadres déjà branchés.
 *
 * Règles (AMORCAGE §3) : un motif est ancré sur la STRUCTURE, jamais sur une
 * mesure ; une coupe COMPTE ses balises ; aucune couleur n'est inventée.
 */
import { finElement } from './reseau-vivant.mjs';
import { NU, changerBalise, ouvranteAvant } from './outils-lot-e.mjs';

// ─── J11 · « Créer un parcours » ─────────────────────────────────────────────

/**
 * J11 (`/parcours`) dessinait DEUX gestes pour la même chose : le lien « Nouveau
 * parcours » (vivant) et, dans le bandeau, un `<button>` « Créer un parcours »
 * sans gestionnaire. Les cadres 390 px (J11 mobile, mobilevide) et les variantes
 * J01E n'ont pas ce bouton (relevé : une seule occurrence, 1440 px).
 */
const BI_J11_CREER = {
  screens: ['J11'],
  nom: 'BI_J11_CREER',
  why: 'Le bouton « Créer un parcours » du bandeau de /parcours n’avait aucun gestionnaire : il mène à /parcours/nouveau, comme « Nouveau parcours ».',
  provides: [],
  apply(jsx) {
    const at = jsx.indexOf('Créer un parcours</button>');
    if (at === -1) return { jsx, applied: false };
    const debut = ouvranteAvant(jsx, at, 'button');
    const neuf = changerBalise(
      jsx,
      debut,
      'Link',
      'href="/parcours/nouveau" data-parcours-creer=""',
      'textDecoration: "none", cursor: "pointer"',
    );
    return neuf === null ? { jsx, applied: false } : { jsx: neuf, applied: true };
  },
};

// ─── J11 · E01 à E04 · « Découvrir Premium » ─────────────────────────────────

/**
 * Lot D : J11 (« N parcours actif sur 1 avec le plan gratuit ») et les panneaux de l'agenda
 * (carte « QUOTA ») dessinaient un bouton « Découvrir Premium » sans gestionnaire. Il mène à
 * `/premium` (K06). Ces cartes ne s'affichent que si `monetisationActive` ET
 * `paiementsDisponibles` (voir `fetchMe`) : quand rien n'est payable, elles disparaissent,
 * et le lien n'est donc jamais offert vers une page qui dirait « tout est gratuit ».
 */
const BI_DECOUVRIR_PREMIUM = {
  // S10 : la carte d'upsell des alertes de Services dessine le même bouton.
  screens: ['J11', 'E01', 'E02', 'E03', 'E04', 'S10'],
  nom: 'BI_DECOUVRIR_PREMIUM',
  why: 'Le bouton « Découvrir Premium » (J11, panneau de l’agenda) n’avait aucun gestionnaire : il mène à /premium.',
  provides: [],
  apply(jsx) {
    let sortie = jsx;
    let compte = 0;
    for (let garde = 0; garde < 20; garde += 1) {
      const at = sortie.indexOf('>Découvrir Premium</button>');
      if (at === -1) break;
      const debut = ouvranteAvant(sortie, at, 'button');
      const neuf = changerBalise(sortie, debut, 'Link', 'href="/premium" data-decouvrir-premium=""', 'textDecoration: "none", cursor: "pointer"');
      if (neuf === null) break;
      sortie = neuf;
      compte += 1;
    }
    return compte === 0 ? { jsx, applied: false } : { jsx: sortie, applied: true };
  },
};

// ─── A01 · « Saluer » et « Parrains et contacts » ────────────────────────────

/**
 * « Saluer » (deux boutons du bloc « Nouveaux arrivants » de A01 1440 px) envoie
 * une demande de contact avec un mot d'accueil (`BoutonSaluer`, voir son en-tête).
 * Le cadre mobile ne dessine pas ce bloc (relevé de l'audit).
 */
const BI_A01_SALUER = {
  screens: ['A01'],
  nom: 'BI_A01_SALUER',
  why: '« Saluer » ne faisait rien : il envoie une demande de contact (états : envoi, envoyée, déjà en contact, en attente, erreur du serveur).',
  provides: ['arrivals'],
  apply(jsx) {
    const re = /<button style=\{\{ ([^}]*) \}\}>Saluer<\/button>/g;
    let compte = 0;
    const out = jsx.replace(re, (_m, style) => {
      compte += 1;
      return `<BoutonSaluer handle={a.handle} nom={a.name} style={{ ${style} }} />`;
    });
    return compte === 0 ? { jsx, applied: false } : { jsx: out, applied: true };
  },
};

/**
 * La carte « PARRAINS ET CONTACTS » : après la boucle des contacts en ligne, les
 * parrains disponibles et les suggestions de contact quand personne n'est en
 * ligne, ou l'état vide honnête (`SuggestionsParrains`).
 */
const BI_A01_PARRAINS = {
  screens: ['A01'],
  nom: 'BI_A01_PARRAINS',
  why: 'La carte « Parrains et contacts » restait un titre seul quand personne n’est en ligne : elle lit /mentors et /me/connection-suggestions, avec lien profil et état vide.',
  provides: ['online'],
  apply(jsx) {
    const titre = jsx.indexOf('>PARRAINS ET CONTACTS</div>');
    if (titre === -1) return { jsx, applied: false };
    const boucle = jsx.indexOf('))}</div>', titre);
    if (boucle === -1) return { jsx, applied: false };
    const at = boucle + '))}'.length;
    return {
      jsx: jsx.slice(0, at) + '<SuggestionsParrains actif={(online ?? []).length === 0} />' + jsx.slice(at),
      applied: true,
    };
  },
};

// ─── K09 · les sanctions et « Contester » ────────────────────────────────────

/**
 * K09 dessinait, aux DEUX largeurs, des cartes de sanction écrites en dur (une
 * « Avertissement · Pas de publicité sans accord · 3 mars 2026 » avec un
 * « Contester » mort, une autre alimentée par la seule dernière sanction) et, sur
 * ordinateur, une carte de contestation détachée. On COUPE ces cartes sœurs —
 * ouvrantes `background #fff / border #E6EBE9 / borderRadius 22px / padding NNpx`,
 * fermées en comptant les balises — et on pose `SanctionsListe` à leur place :
 * une carte par sanction du serveur, son formulaire dedans, son état vide.
 */
const CARTE_SANCTION = /<div style=\{\{ background: "#fff", border: "1px solid #E6EBE9", borderRadius: "22px", padding: "\d+px", flexShrink: "0" \}\}>/y;

const BI_K09_LISTE = {
  screens: ['K09'],
  nom: 'BI_K09_LISTE',
  why: 'Les cartes de sanction étaient écrites en dur et « Contester » n’avait aucun geste : une carte par sanction du serveur, avec son recours (états, bornes de packages/shared, « Recours en cours »).',
  provides: ['sanctions', 'onRecharger'],
  apply(jsx) {
    const premiere = new RegExp(CARTE_SANCTION.source).exec(jsx);
    if (premiere === null || !jsx.slice(premiere.index, premiere.index + 900).includes('Avertissement')) {
      return { jsx, applied: false };
    }
    const mobile = !jsx.includes('data-zone="contenu"');
    let fin = premiere.index;
    for (;;) {
      CARTE_SANCTION.lastIndex = fin;
      if (CARTE_SANCTION.exec(jsx) === null) break;
      const suite = finElement(jsx, fin);
      if (suite === -1) return { jsx, applied: false };
      fin = suite;
    }
    const liste = `<SanctionsListe sanctions={sanctions} compact={${mobile}} onRecharger={onRecharger ?? (() => undefined)} />`;
    return { jsx: jsx.slice(0, premiere.index) + liste + jsx.slice(fin), applied: true };
  },
};

// ─── A14 · le bandeau d'étapes ───────────────────────────────────────────────

/**
 * « 1 · Écrire / 2 · Rattacher / 3 · Publier » (A14, 1440 px) : trois `<button>`
 * sans gestionnaire. Ils deviennent la navigation entre étapes : retour sur une
 * étape franchie, étape courante marquée, étapes futures inactives (les prises
 * `current`, `locked`, `onGo` viennent de `webFrameFor`). Les cadres mobiles ne
 * dessinent pas ce bandeau (relevé : une seule occurrence).
 */
const BI_A14_BANDEAU = {
  screens: ['A14'],
  nom: 'BI_A14_BANDEAU',
  why: 'Le bandeau d’étapes de la création de story n’avait aucun geste : retour sur les étapes franchies, étape courante marquée, étapes futures inactives.',
  provides: ['w'],
  apply(jsx) {
    const re =
      /<button style=\{\{ (border: "none", background: "none", padding: "0", font: "inherit", textAlign: "left", cursor: "pointer", )(display: "flex", flexDirection: "column", gap: "8px") \}\}>(<span style=\{\{ height: "5px", borderRadius: "999px", background: s\.bar \}\}><\/span>)/;
    const m = re.exec(jsx);
    if (m === null) return { jsx, applied: false };
    const neuf =
      `<button type="button" onClick={s.onGo} aria-current={s.current ? "step" : undefined} ` +
      `aria-disabled={s.locked && !s.current ? "true" : undefined} data-etape-bandeau="" ` +
      `style={{ border: "none", background: "none", padding: "0", font: "inherit", textAlign: "left", ` +
      `cursor: s.locked ? "default" : "pointer", ${m[2]} }}>${m[3]}`;
    return { jsx: jsx.slice(0, m.index) + neuf + jsx.slice(m.index + m[0].length), applied: true };
  },
};

// ─── K04 · « Retirer » un numéro : la mention du dernier numéro ───────────────

/**
 * Le cadre mobile de K04 dessine « Dernier numéro, non retirable » à la place du
 * bouton quand il ne reste qu'un numéro ; le cadre d'ordinateur laissait un
 * « Retirer » grisé SANS dire pourquoi. Le garde-fou est le même des deux côtés :
 * le serveur refuse (`LAST_PHONE`, verrou sérialisé), le front prévient avec la
 * phrase de la maquette (`t.dernier`, voir `LigneTelephone`).
 */
const BI_K04_DERNIER = {
  screens: ['K04'],
  nom: 'BI_K04_DERNIER',
  why: 'Sur ordinateur, le dernier numéro gardait un « Retirer » grisé sans explication : la mention de la maquette mobile le remplace.',
  provides: ['telephones'],
  apply(jsx) {
    if (jsx.includes('Dernier numéro, non retirable')) return { jsx, applied: false };
    const re = /<button type="button" onClick=\{t\.onRetirer\} disabled=\{[^}]*\} data-securite-retirer="" style=\{\{ [^}]*\}\}>Retirer<\/button>/;
    const m = re.exec(jsx);
    if (m === null) return { jsx, applied: false };
    const neuf =
      '{t.dernier ? (<span style={{ fontSize: "12px", color: "#8A958F" }} data-securite-dernier="">Dernier numéro, non retirable</span>) : (' +
      m[0] +
      ')}';
    return { jsx: jsx.slice(0, m.index) + neuf + jsx.slice(m.index + m[0].length), applied: true };
  },
};

// ─── LOT C · commandes mobiles dessinées en <span> ───────────────────────────

/**
 * Relevé de l'audit des écrans (lot C) : la maquette dessine, en `<span>`, des commandes que les pages n'ont pas
 * branchées. Chaque motif est ancré sur la structure ; un cadre d'ordinateur (sans `safe-area-inset-top`) n'est
 * jamais touché.
 *
 *   · loupe de l'en-tête mobile (H01, A03, A07, S01)       → lien vers /recherche ;
 *   · croix d'en-tête des formulaires mobiles (E03, H03)    → retour (repli : la liste du module) ;
 *   · flèche des onglets mobiles d'une ville (A12T)         → retour ;
 *   · flèche de « Publier », étape 3 mobile de A14          → étape précédente (`w.onPrev`) ;
 *   · badge « ÉTAPE FRANCHIE · 4 SUR 12 » (A01)             → sans rang inventé (la donnée ne porte que le titre).
 */
const TELEPHONE = (jsx) => jsx.includes('safe-area-inset-top');
const ROND_40 = '<span style=\\{\\{ width: "40px", height: "40px", borderRadius: "999px"';
const LOUPE = new RegExp(`${ROND_40}[^>]*><svg[^>]*><path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zm9 2-4-4" /></svg></span>`);
const CROIX = new RegExp(`${ROND_40}[^>]*><svg[^>]*><path d="M18 6 6 18M6 6l12 12" /></svg></span>`);
const FLECHE = new RegExp(`${ROND_40}[^>]*><svg[^>]*><path d="m15 18-6-6 6-6" /></svg></span>`);
const REPLI_CROIX = { E03: '/agenda', H03: '/entraide' };

const BI_LOUPE_RECHERCHE = {
  screens: ['H01', 'A03', 'A07', 'S01'],
  nom: 'BI_LOUPE_RECHERCHE',
  why: 'La loupe de l’en-tête du téléphone était un <span> : elle mène à la recherche.',
  provides: [],
  apply(jsx) {
    if (!TELEPHONE(jsx)) return { jsx, applied: false };
    const m = LOUPE.exec(jsx);
    if (m === null) return { jsx, applied: false };
    const neuf = changerBalise(jsx, m.index, 'Link', 'href="/recherche" aria-label="Rechercher"', 'textDecoration: "none"');
    return neuf === null ? { jsx, applied: false } : { jsx: neuf, applied: true };
  },
};

const BI_CROIX_FORMULAIRE = {
  screens: Object.keys(REPLI_CROIX),
  nom: 'BI_CROIX_FORMULAIRE',
  why: 'La croix d’en-tête du formulaire mobile était un <span> : elle ferme le formulaire (retour, ou la liste du module).',
  provides: [],
  apply(jsx, { section } = {}) {
    const repli = REPLI_CROIX[section];
    if (repli === undefined || !TELEPHONE(jsx)) return { jsx, applied: false };
    const m = CROIX.exec(jsx);
    if (m === null) return { jsx, applied: false };
    const neuf = changerBalise(jsx, m.index, 'BoutonRetour', `repli="${repli}" nom="Fermer"`, NU);
    return neuf === null ? { jsx, applied: false } : { jsx: neuf, applied: true };
  },
};

const BI_RETOUR_VILLE = {
  screens: ['A12T'],
  nom: 'BI_RETOUR_VILLE',
  why: 'La flèche de retour des onglets mobiles d’une ville était un <span> : elle revient en arrière.',
  provides: [],
  apply(jsx) {
    if (!TELEPHONE(jsx)) return { jsx, applied: false };
    const m = FLECHE.exec(jsx);
    if (m === null) return { jsx, applied: false };
    const neuf = changerBalise(jsx, m.index, 'BoutonRetour', 'repli="/accueil" nom="Retour"', NU);
    return neuf === null ? { jsx, applied: false } : { jsx: neuf, applied: true };
  },
};

/** L'étape 3 (« Publier ») : un rond SANS marge de zone sûre, tracé en `strokeWidth="2"` (les autres étapes n'ont pas de flèche). */
const FLECHE_STORY = new RegExp(
  `${ROND_40}, background: "#EEF2F0", display: "flex", alignItems: "center", justifyContent: "center" \\}\\}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#16211D" strokeWidth="2" strokeLinecap="round"><path d="m15 18-6-6 6-6" /></svg></span>`,
);

const BI_A14_RETOUR = {
  screens: ['A14'],
  nom: 'BI_A14_RETOUR',
  why: 'La flèche de « Publier » (étape 3 mobile) était un <span> : elle revient à l’étape précédente (`w.onPrev`).',
  provides: [],
  apply(jsx) {
    const m = FLECHE_STORY.exec(jsx);
    if (m === null) return { jsx, applied: false };
    const neuf = changerBalise(jsx, m.index, 'button', 'type="button" aria-label="Étape précédente" onClick={props.w.onPrev}', NU);
    return neuf === null ? { jsx, applied: false } : { jsx: neuf, applied: true };
  },
};

const BI_A01_ETAPE_SANS_RANG = {
  screens: ['A01'],
  nom: 'BI_A01_ETAPE_SANS_RANG',
  why: 'Le badge « ÉTAPE FRANCHIE · 4 SUR 12 » affichait un rang inventé : seul le titre de l’étape est dans la donnée.',
  provides: [],
  apply(jsx) {
    // Mobile : « ÉTAPE FRANCHIE · 4 SUR 12 » dans un seul libellé ; ordinateur : une pastille « 4 sur 12 » à côté.
    const PASTILLE = /<span style=\{\{ fontSize: "11\.5px"[^>]*>4 sur 12<\/span>/;
    let out = jsx.split('ÉTAPE FRANCHIE · 4 SUR 12').join('ÉTAPE FRANCHIE');
    out = out.replace(PASTILLE, '');
    return out === jsx ? { jsx, applied: false } : { jsx: out, applied: true };
  },
};

export const ADAPTATIONS_BOUTONS_INERTES = [
  BI_LOUPE_RECHERCHE,
  BI_CROIX_FORMULAIRE,
  BI_RETOUR_VILLE,
  BI_A14_RETOUR,
  BI_A01_ETAPE_SANS_RANG,
  BI_K04_DERNIER,
  BI_J11_CREER,
  BI_DECOUVRIR_PREMIUM,
  BI_A01_SALUER,
  BI_A01_PARRAINS,
  BI_K09_LISTE,
  BI_A14_BANDEAU,
];
export const AJOUTS_BOUTONS_INERTES = {
  SanctionsListe: '@/components/compte/sanctions-liste',
  BoutonSaluer: '@/components/accueil-voisins',
  SuggestionsParrains: '@/components/accueil-voisins',
};
void NU;
