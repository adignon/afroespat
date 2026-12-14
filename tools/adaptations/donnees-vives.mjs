/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ LOT W2A, PHASE 2 — DES DONNÉES STATIQUES À RENDRE DYNAMIQUES               ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Règle : une valeur vient de l'API ou du compte connecté ; sinon un état vide
 * HONNÊTE (« Aucune sanction », « Pas encore de mesure ») — jamais un chiffre, une
 * ville ou un nom propre de la maquette.
 *
 * L'audit du front (RAPPORT-FRONT §3) avait relevé vingt-deux endroits où une
 * planche transcodée montre à tout le monde ce que la maquette dessine pour
 * l'exemple : « ÉVÉNEMENTS À LYON », « Mes études à Lyon · 58 % », « Modifié le 2
 * janvier », « Sandra M. · Lyon 3e », « 14 j »… Plusieurs avaient déjà été liés par
 * les lots précédents ; ce fichier porte le reste.
 *
 * ── COMMENT ──────────────────────────────────────────────────────────────────
 *
 * Chaque adaptation vise UN littéral, l'échange contre une valeur lue (une prise
 * de données, ou un petit composant qui lit `GET /me` — `components/valeurs-vives`)
 * et le DIT quand il n'est pas là (`applied: false`). Elles sont universelles
 * (`screens: ['*']`) et filtrent par section : un littéral absent d'un cadre ne
 * veut pas dire « motif périmé », et le test `donnees-vives.test.ts`
 * (`apps/web/src/screens/__tests__`) garde de toute façon la liste noire des
 * littéraux de la maquette sur les écrans montés.
 *
 * Les valeurs numériques et les délais viennent de `packages/shared` (voir
 * `lib/textes-delais.ts`), jamais recopiées ici.
 */

import { finElement } from './reseau-vivant.mjs';

// ─── Outils ──────────────────────────────────────────────────────────────────

/** Remplace UNE occurrence exacte d'un texte ; `null` quand il n'y est pas. */
function remplacer(jsx, ancien, neuf) {
  const i = jsx.indexOf(ancien);
  if (i === -1) return null;
  return jsx.slice(0, i) + neuf + jsx.slice(i + ancien.length);
}

/** Applique une série de remplacements ; `applied` si AU MOINS un a pris. */
function serie(jsx, paires) {
  let out = jsx;
  let pris = false;
  for (const [ancien, neuf] of paires) {
    const r = remplacer(out, ancien, neuf);
    if (r !== null) {
      out = r;
      pris = true;
    }
  }
  return { jsx: out, applied: pris };
}

/**
 * L'INDICE QUI SUIT L'ACCOLADE FERMANTE de l'expression JSX `{ … }` qui s'ouvre à
 * `debut` — en comptant les accolades (les `{{ }}` des styles et les `${ }` des
 * gabarits y sont équilibrés). `-1` quand elles ne retombent pas à zéro.
 */
function finExpression(jsx, debut) {
  let profondeur = 0;
  for (let i = debut; i < jsx.length; i += 1) {
    const c = jsx[i];
    if (c === '{') profondeur += 1;
    else if (c === '}') {
      profondeur -= 1;
      if (profondeur === 0) return i + 1;
    }
  }
  return -1;
}

/**
 * Pose, juste après la boucle `{(liste ?? []).map(…)}`, un message qui ne s'affiche
 * que quand la liste est VIDE : « Aucun contact pour l'instant. » plutôt qu'une
 * carte muette. `null` quand la boucle n'est pas dans ce cadre.
 */
function avecEtatVide(jsx, liste, message) {
  const ouverture = `{(${liste} ?? []).map(`;
  const debut = jsx.indexOf(ouverture);
  if (debut === -1) return null;
  const fin = finExpression(jsx, debut);
  if (fin === -1) return null;
  const vide =
    `{(${liste} ?? []).length === 0 ? (<div data-etat-vide="" style={{ padding: "14px 0", fontSize: "13px", color: "#8A958F" }}>` +
    `${message}</div>) : null}`;
  return jsx.slice(0, fin) + vide + jsx.slice(fin);
}

/** Une adaptation universelle qui ne vaut que pour ces sections (les cadres s'y reconnaissent). */
function pour(sections, nom, why, provides, apply) {
  return {
    screens: ['*'],
    nom,
    why,
    provides,
    apply(jsx, ctx) {
      if (ctx === undefined || !sections.includes(ctx.section)) return { jsx, applied: false };
      return apply(jsx, ctx);
    },
  };
}

// ─── A01 · l'accueil ─────────────────────────────────────────────────────────

const ALERTE_A01 =
  '<div style={{ background: "#FDF0E7", borderRadius: "22px", padding: "18px" }}><div style={{ fontSize: "10.5px", fontWeight: "700", letterSpacing: "1px", color: "#B4581F" }}>ALERTE VIGILANCE</div><p style={{ margin: "6px 0 0", fontSize: "13px", lineHeight: "1.6" }}>Attention aux fausses offres de logement exigeant un virement avant toute visite.</p></div>';

const CARTE_PARCOURS_MOBILE =
  '<div style={{ background: "#0F5C48", borderRadius: "20px", padding: "14px 16px", color: "#fff", display: "flex", alignItems: "center", gap: "14px" }}>';

const A01_VIVANT = [
  pour(
    ['A01'],
    'A01_TITRE_EVENEMENTS_VILLE',
    '« ÉVÉNEMENTS À LYON » nomme la ville du membre (`GET /me`) ; sans ville, le titre dit « ÉVÉNEMENTS » et rien d’autre.',
    [],
    (jsx) => {
      const r = serie(jsx, [
        [
          '>ÉVÉNEMENTS À LYON</span>',
          '><VilleMembre avant="ÉVÉNEMENTS À " sans="ÉVÉNEMENTS" majuscules /></span>',
        ],
      ]);
      if (!r.applied) return r;
      // Sans événement, la carte le dit (comme l'écran d'arrivée, O05) au lieu de rester un titre seul.
      const vide = avecEtatVide(r.jsx, 'events', 'Aucun événement annoncé dans votre ville pour le moment.');
      return { jsx: vide ?? r.jsx, applied: true };
    },
  ),
  pour(
    ['A01'],
    'A01_ALERTE_VIGILANCE',
    'L’alerte de vigilance est celle que le serveur publie (`scamAlert` de `GET /feed/sidebar`) ; sans alerte, la carte n’existe pas.',
    ['alerte'],
    (jsx) =>
      serie(jsx, [
        [
          ALERTE_A01,
          '{alerte ? (<div style={{ background: "#FDF0E7", borderRadius: "22px", padding: "18px" }}><div style={{ fontSize: "10.5px", fontWeight: "700", letterSpacing: "1px", color: "#B4581F" }}>ALERTE VIGILANCE</div><p style={{ margin: "6px 0 0", fontSize: "13px", lineHeight: "1.6" }}><strong style={{ display: "block" }}>{alerte.titre}</strong>{alerte.corps}</p></div>) : null}',
        ],
      ]),
  ),
  pour(
    ['A01', 'A12', 'A12T'],
    'ARRIVANTS_ETAT_VIDE',
    '« NOUVEAUX ARRIVANTS » dit son vide (« Aucun nouvel arrivant… ») au lieu de rester un titre seul quand personne n’est arrivé depuis 14 jours.',
    [],
    (jsx) => {
      const r = avecEtatVide(
        jsx,
        'arrivals',
        'Aucun nouvel arrivant dans votre ville ces 14 derniers jours.',
      );
      return r === null ? { jsx, applied: false } : { jsx: r, applied: true };
    },
  ),
  pour(
    ['A01'],
    'A01_CARTE_PARCOURS_MOBILE',
    'La carte « Mes études à Lyon · 58 % · Étape 7 » du téléphone montre le parcours actif réel (titre, avancement, étape courante), ou « Aucun parcours en cours » comme à 1 440 px.',
    [],
    (jsx) => {
      const debut = jsx.indexOf(CARTE_PARCOURS_MOBILE);
      if (debut === -1) return { jsx, applied: false };
      const fin = finElement(jsx, debut);
      if (fin === -1) return { jsx, applied: false };
      return { jsx: jsx.slice(0, debut) + '<CarteParcoursTelephone />' + jsx.slice(fin), applied: true };
    },
  ),
];

// ─── K01 · le profil ─────────────────────────────────────────────────────────

const K01_VIVANT = [
  pour(
    ['K01'],
    'K01_PHRASES_VIVANTES',
    'Les trois phrases datées de K01 — pseudo, pays d’origine, nouveaux arrivants — sont composées depuis `GET /me` et les constantes partagées.',
    [],
    (jsx) =>
      serie(jsx, [
        [
          '>Modifié le 2 janvier · prochain changement possible le 2 avril</div>',
          '><PhrasePseudo /></div>',
        ],
        [
          '>Déjà modifié une fois. Contactez le support pour le changer.</div>',
          '><PhrasePaysOrigine /></div>',
        ],
        ['>Pendant 3 mois après votre arrivée</div>', '><PhraseNouvelArrivant /></div>'],
      ]),
  ),
];

// ─── K08 · mes données ───────────────────────────────────────────────────────

const K08_VIVANT = [
  pour(
    ['K08'],
    'K08_DELAIS',
    'Les délais de « Mes données » (lien d’archive, réactivation, délai de rétractation) viennent des règles partagées, pas de la maquette.',
    [],
    (jsx) =>
      serie(jsx, [
        ['>Sous 48 h, lien 7 jours</div>', '><Texte id="exportMobile" /></div>'],
        ['>Réversible 6 mois</div>', '><Texte id="desactiverMobile" /></div>'],
        ['>Définitif après 7 jours</div>', '><Texte id="supprimerMobile" /></div>'],
        [
          '>Votre profil est masqué. Reconnectez-vous dans les 6 mois pour le retrouver.</div>',
          '><Texte id="desactiverDesktop" /></div>',
        ],
        ['>Définitif après 7 jours.</div>', '><Texte id="supprimerDesktop" /></div>'],
        // La confirmation de suppression (cadre K08 de 440 px).
        [
          '>Vous avez 7 jours pour changer d\'avis.</div>',
          '><Texte id="suppressionRepit" /></div>',
        ],
        // LES CASES DU CODE SMS : la maquette y dessine « 4 8 2 » comme exemple de
        // saisie en cours. Ce n'est le code de personne — un membre qui lit ces
        // chiffres croit qu'ils sont déjà tapés. Les six cases restent, vides ; la
        // case active (bordure verte) garde son tracé.
        ['fontWeight: "800" }}>4</div>', 'fontWeight: "800" }}></div>'],
        ['fontWeight: "800" }}>8</div>', 'fontWeight: "800" }}></div>'],
        ['fontWeight: "800" }}>2</div>', 'fontWeight: "800" }}></div>'],
      ]),
  ),
];

// ─── H05 · H06 · le parrainage ───────────────────────────────────────────────

const PARRAINAGE_VIVANT = [
  pour(
    ['H05', 'H06'],
    'PARRAINAGE_DELAIS',
    'La durée d’un parrainage (3 mois) et l’ancienneté du parrain (12 mois) sont `MENTORSHIP_DURATION_DAYS` et `MENTOR_SETTLED_MONTHS`, pas du texte de maquette.',
    [],
    (jsx) =>
      serie(jsx, [
        ['>Un membre installé vous accompagne pendant 3 mois. Gratuit, sans argent ni garantie.</div>', '><Texte id="parrainageDuree" /></div>'],
        ['>Vous êtes installé·e depuis 12 mois ?</div>', '><Texte id="parrainAnciennete" /></div>'],
        ["Identité et numéro français vérifiés, parcours abouti ou 12 mois d'installation.</div>", '<Texte id="parrainCriteres" /></div>'],
      ]),
  ),
];

// ─── A06 · propositions reçues ───────────────────────────────────────────────

const A06_VIVANT = [
  pour(
    ['A06'],
    'A06_ENTETE_GUIDE',
    '« Mis à jour le 12 mars · 84 ont trouvé utile » est la date de mise à jour et le nombre de votes « utile » du guide (`GET /guides/:slug`).',
    [],
    (jsx) =>
      serie(jsx, [
        [
          '>Mis à jour le 12 mars · 84 ont trouvé utile</div>',
          '>{guide.misAJour}{guide.misAJour !== "" && guide.utiles !== "" ? " · " : ""}{guide.utiles}</div>',
        ],
      ]),
  ),
  pour(
    ['A06'],
    'A06_DELAIS_14_JOURS',
    'Le délai de 14 jours avant escalade est `GUIDE_PROPOSAL_ESCALATION_DAYS`, la constante que le serveur applique.',
    [],
    (jsx) =>
      serie(jsx, [
        [
          '>Vous avez 14 jours pour répondre à chaque proposition. Sans réponse, elle est transmise à la modération. Chaque proposition acceptée crédite son auteur comme contributeur.</div>',
          '><Texte id="propositionsDelai" /></div>',
        ],
        [
          "L'auteur a 14 jours pour répondre. Sans réponse, la modération tranche.",
          '<Texte id="correctionDelai" />',
        ],
      ]),
  ),
];

// ─── K05 · les contacts ──────────────────────────────────────────────────────

const K05_VIVANT = [
  pour(
    ['K01', 'K04', 'K05', 'K07', 'A08T'],
    'ESPACEMENT_DES_CARTES_PXPX',
    'La maquette écrit `padding:4px 20pxpx` (deux « px ») : la déclaration est invalide, le navigateur la jette, et les lignes touchaient le bord de leur carte. Corrigé sur K05, puis — relevé au profil mobile (K01), à K04, K07 et aux membres mobile (A08T) — partout où la faute existe.',
    [],
    (jsx) => (jsx.includes('pxpx"') ? { jsx: jsx.replaceAll('pxpx"', 'px"'), applied: true } : { jsx, applied: false }),
  ),
  pour(
    ['K05'],
    'K05_ETATS_VIDES',
    'Les quatre listes de Contacts disent leur vide (« Aucun contact pour l’instant ») au lieu de rester des cartes muettes.',
    [],
    (jsx) => {
      let out = jsx;
      let pris = false;
      for (const [liste, message] of [
        ['contacts.liste', 'Aucun contact pour l’instant.'],
        ['demandesRecues', 'Aucune demande reçue.'],
        ['suggestions', 'Aucune suggestion pour le moment.'],
        ['bloques', 'Aucun membre bloqué.'],
      ]) {
        const r = avecEtatVide(out, liste, message);
        if (r !== null) {
          out = r;
          pris = true;
        }
      }
      return { jsx: out, applied: pris };
    },
  ),
  pour(
    ['K05'],
    'K05_SECTIONS_MOBILE',
    'Le téléphone n’avait qu’une liste (les contacts) : les demandes reçues, les suggestions et les bloqués ont leur onglet — un seul panneau à la fois, « Bloqués » compris.',
    ['demandesRecues', 'suggestions', 'bloques', 'contactsOccupe', 'onglet', 'onOnglet'],
    (jsx) => {
      // Seul le cadre mobile a des onglets de 9 px de marge haute et pas de « Bloqués ».
      if (jsx.includes('>Bloqués</span>')) return { jsx, applied: false };
      let out = jsx;
      // La rangée d'onglets de la maquette (trois ancres) devient les quatre vrais onglets.
      const rangee =
        '<div style={{ display: "flex", gap: "4px", background: "#EEF2F0", borderRadius: "14px", padding: "4px", flexShrink: "0", alignSelf: "flex-start" }}>';
      const debutRangee = out.indexOf(rangee);
      const finRangee = debutRangee === -1 ? -1 : finElement(out, debutRangee);
      if (debutRangee === -1 || finRangee === -1) return { jsx, applied: false };
      out =
        out.slice(0, debutRangee) +
        '<OngletsContacts actif={onglet} onChoisir={onOnglet} libelleContacts="Contacts" demandes={contacts.demandes} />' +
        out.slice(finRangee);

      const liste = out.indexOf('{(contacts.liste ?? []).map(');
      if (liste === -1) return { jsx, applied: false };
      const carte = out.lastIndexOf('<div ', liste);
      const fin = finElement(out, carte);
      if (carte === -1 || fin === -1) return { jsx, applied: false };
      out =
        out.slice(0, carte) +
        '{(onglet ?? "contacts") === "contacts" ? (<div id="k05-contacts" style={{ display: "contents" }}>' +
        out.slice(carte, fin) +
        '</div>) : null}<SectionsContactsMobile demandes={demandesRecues} suggestions={suggestions} bloques={bloques} occupe={contactsOccupe === true} onglet={onglet} />' +
        out.slice(fin);
      return { jsx: out, applied: true };
    },
  ),
  pour(
    ['K05'],
    'K05_ONGLETS_ORDINATEUR',
    'Les quatre pastilles de l’ordinateur (Mes contacts, Demandes, Suggestions, Bloqués) étaient des dessins : elles deviennent des onglets, et chaque carte ne s’affiche que sur le sien.',
    ['onglet', 'onOnglet'],
    (jsx) => {
      // Seul le cadre d'ordinateur dessine « Bloqués » dans sa rangée d'onglets.
      if (!jsx.includes('>Bloqués</span>')) return { jsx, applied: false };
      let out = jsx;
      // Les quatre cartes, de la dernière à la première : une coupe n'avance jamais les positions de celles d'avant.
      const cartes = [];
      for (const [cle, titre] of [
        ['bloques', 'BLOQUÉS'],
        ['suggestions', 'SUGGESTIONS'],
        ['demandes', 'DEMANDES REÇUES'],
      ]) {
        const t = out.indexOf(`>${titre}</div>`);
        if (t === -1) return { jsx, applied: false };
        const titreDebut = out.lastIndexOf('<div ', t);
        const debut = out.lastIndexOf('<div ', titreDebut - 1);
        const fin = finElement(out, debut);
        if (debut === -1 || fin === -1) return { jsx, applied: false };
        cartes.push({ cle, debut, fin });
      }
      const liste = out.indexOf('{(contacts.liste ?? []).map(');
      if (liste === -1) return { jsx, applied: false };
      const debutContacts = out.lastIndexOf('<div ', liste);
      const finContacts = finElement(out, debutContacts);
      if (debutContacts === -1 || finContacts === -1) return { jsx, applied: false };
      cartes.push({ cle: 'contacts', debut: debutContacts, fin: finContacts });
      cartes.sort((a, b) => b.debut - a.debut);
      for (const { cle, debut, fin } of cartes) {
        out =
          out.slice(0, debut) +
          `{(onglet ?? "contacts") === "${cle}" ? (` +
          out.slice(debut, fin) +
          ') : null}' +
          out.slice(fin);
      }
      // La rangée d'onglets, calculée APRÈS les coupes : elle précède toutes les cartes, donc sa position n'a pas bougé.
      const rangee =
        '<div style={{ display: "flex", gap: "4px", background: "#EEF2F0", borderRadius: "14px", padding: "4px", flexShrink: "0", alignSelf: "flex-start" }}>';
      const debutRangee = out.indexOf(rangee);
      const finRangee = debutRangee === -1 ? -1 : finElement(out, debutRangee);
      if (debutRangee === -1 || finRangee === -1) return { jsx, applied: false };
      out =
        out.slice(0, debutRangee) +
        '<OngletsContacts actif={onglet} onChoisir={onOnglet} libelleContacts={"Mes contacts · " + String(contacts.total)} demandes={contacts.demandes} />' +
        out.slice(finRangee);
      return { jsx: out, applied: true };
    },
  ),
];

// ─── S01 · l'annuaire du logement ────────────────────────────────────────────

const S01_VIVANT = [
  pour(
    ['S01'],
    'S01_PHRASE_ANNONCES',
    '« 0 annonces à France » nommait un pays à la place d’une ville : la phrase est composée (`phraseAnnonces`), sans lieu inventé.',
    [],
    (jsx) =>
      serie(jsx, [['>{liste.total} annonces à {liste.ville} · publication', '>{liste.phrase} · publication']]),
  ),
  pour(
    ['S01'],
    'S01_PASTILLE_VILLE',
    'La pastille de ville de la rangée de filtres n’existe que s’il y a UNE ville à nommer (elle disait « France »).',
    [],
    (jsx) => {
      const pastille =
        '<span style={{ padding: "8px 13px", borderRadius: "999px", fontSize: "12.5px", fontWeight: "700", whiteSpace: "nowrap", background: "#fff", color: "#16211D", border: "1px solid #E6EBE9" }}>{liste.ville}</span>';
      return serie(jsx, [[pastille, `{liste.ville !== "" ? (${pastille}) : null}`]]);
    },
  ),
];

// ─── H01 · le fil d'entraide ─────────────────────────────────────────────────

const PASTILLE_VILLE_H01 =
  '<span style={{ padding: "8px 13px", borderRadius: "999px", fontSize: "12.5px", fontWeight: "700", whiteSpace: "nowrap", background: "#fff", color: "#16211D", border: "1px solid #E6EBE9" }}>Lyon</span>';

const H01_VIVANT = [
  pour(
    ['H01'],
    'H01_PASTILLE_VILLE',
    'La pastille de ville du fil d’entraide nomme la ville du membre (celle de « N demandes ouvertes à … ») ; sans ville, elle n’existe pas.',
    [],
    (jsx) =>
      serie(jsx, [
        [
          PASTILLE_VILLE_H01,
          PASTILLE_VILLE_H01.replace('>Lyon</span>', '>{ville}</span>')
            .replace(/^/, '{ville !== "" && ville !== "—" ? (')
            .replace(/$/, ') : null}'),
        ],
      ]),
  ),
];

// ─── E04 · la feuille de présence ────────────────────────────────────────────

const E04_VIVANT = [
  pour(
    ['E04'],
    'E04_STATUT_REEL',
    '« Présent·e » ne s’écrit plus devant chaque inscrit : la ligne dit son statut réel (Inscrit·e, Présent·e, Absent·e, À enregistrer).',
    [],
    (jsx) => serie(jsx, [['>Présent·e{p.coche ? (<>', '>{p.statut}{p.coche ? (<>']]),
  ),
];

// ─── A12C · la feuille « Contribuer » à 390 px ────────────────────────────────

/**
 * La feuille du téléphone dessine « Votre bon plan » et « Détail » comme deux `<div>`
 * de texte d'exemple — « Abonnement TCL à 25 € pour les moins de 26 ans », une
 * contribution lyonnaise pour tout le monde, et rien à saisir. Le lot E (villes) avait
 * prévu de les remplacer par `ChampsContribution`, mais son repérage cherchait un
 * conteneur qui n'existe pas dans ce cadre : l'adaptation restait « attendue
 * introuvable » et la feuille ne pouvait RIEN recevoir.
 *
 * On repère les deux blocs frères eux-mêmes — le premier porte « Votre bon plan », le
 * suivant « Détail » — et on les remplace d'un seul geste. Le grand écran, lui, est déjà
 * traité (étape 2).
 */
const A12C_CHAMPS_MOBILE = pour(
  ['A12C'],
  'A12C_CHAMPS_MOBILE',
  'La feuille « Contribuer » du téléphone porte les vrais champs du genre choisi (`ChampsContribution`), pas deux <div> dont l’un disait « Abonnement TCL à 25 € ».',
  ['vivant', 'ville'],
  (jsx) => {
    const repere = jsx.indexOf('>Votre bon plan</div>');
    if (repere === -1) return { jsx, applied: false };
    const debut = jsx.lastIndexOf('<div>', repere);
    if (debut === -1) return { jsx, applied: false };
    const finPremier = finElement(jsx, debut);
    if (finPremier === -1 || !jsx.startsWith('<div>', finPremier)) return { jsx, applied: false };
    const finSecond = finElement(jsx, finPremier);
    if (finSecond === -1 || !jsx.slice(finPremier, finSecond).includes('>Détail</div>')) return { jsx, applied: false };
    return {
      jsx:
        jsx.slice(0, debut) +
        '<ChampsContribution c={vivant.contribution} ville={ville.nom} />' +
        jsx.slice(finSecond),
      applied: true,
    };
  },
);

// ─── S01–S10 · « 0 contacts sur illimité » ───────────────────────────────────

/**
 * Quand le plafond est « illimité » (`plafondPro`), « 3 contacts pro sur illimité »
 * ne veut rien dire : la phrase tombe sur « 3 contacts pro ». (Avec « tout gratuit »
 * le bloc n'est pas dessiné du tout — `quotas.gratuit` — ; ceci couvre le plan
 * Premium quand les plans s'appliquent.)
 */
const SUR_PLAFOND = [
  ['contacts pro sur {quotas.plafondPro}', 'contacts pro{quotas.plafondPro === "illimité" ? "" : ` sur ${quotas.plafondPro}`}'],
  ['contacts sur {quotas.plafondPro} ce mois-ci', 'contacts{quotas.plafondPro === "illimité" ? "" : ` sur ${quotas.plafondPro}`} ce mois-ci'],
];

const CONTACTS_ILLIMITES = {
  screens: ['*'],
  nom: 'CONTACTS_PRO_ILLIMITES',
  why: '« 0 contacts sur illimité » ne se dit pas : sans plafond, la phrase ne nomme pas de plafond.',
  provides: [],
  apply(jsx) {
    let out = jsx;
    let pris = false;
    for (const [ancien, neuf] of SUR_PLAFOND) {
      while (out.includes(ancien)) {
        out = out.replace(ancien, () => neuf);
        pris = true;
      }
    }
    return { jsx: out, applied: pris };
  },
};

// ─── Les exemples de saisie (placeholders) ───────────────────────────────────

/**
 * Un exemple de saisie n'est pas une donnée, mais il se lit comme une : « Entrepreneurs
 * africains à Lyon » dit à un membre de Cotonou que ce réseau est lyonnais. Les
 * exemples deviennent NEUTRES — ni ville, ni nom propre réel. (Ceux des champs promus
 * par `adaptFields` — A10, O04 — sont neutralisés dans leur enregistrement, par la clé
 * `placeholder` de `tools/generate-screens.mjs` ; ici, ceux que la planche dessine
 * déjà en `placeholder`.)
 */
const PLACEHOLDERS = [
  ['A05', 'placeholder="Mon arrivée étudiante à Lyon, étape par étape"', 'placeholder="Mon arrivée étudiante, étape par étape"'],
  ['A05', 'placeholder="Mon arrivée étudiante à Lyon"', 'placeholder="Mon arrivée étudiante"'],
];

const PLACEHOLDERS_NEUTRES = pour(
  [...new Set(PLACEHOLDERS.map(([section]) => section))],
  'EXEMPLES_DE_SAISIE_NEUTRES',
  'Les exemples de saisie (« …à Lyon », « Amina Diallo ») deviennent neutres : ni ville, ni nom propre réel.',
  [],
  (jsx, ctx) =>
    serie(
      jsx,
      PLACEHOLDERS.filter(([section]) => section === ctx.section).map(([, ancien, neuf]) => [ancien, neuf]),
    ),
);

// ─── A06 « Corriger » · la page derrière le panneau ──────────────────────────

const A06_CORRIGER_ARTICLE = pour(
  ['A06'],
  'A06_CORRIGER_ARTICLE_DU_GUIDE',
  'La page derrière le panneau « Proposer une correction » nommait le guide de la maquette (Visale) et en recopiait trois paragraphes : elle porte maintenant le titre et la date du guide réel, et rien d’autre.',
  ['guide'],
  (jsx) => {
    // Le repère `data-zone` n'est posé que PLUS TARD (zones-mise-en-page) : on cherche l'article lui-même.
    const visale = jsx.indexOf('Visale est une caution gratuite');
    const debut = visale === -1 ? -1 : jsx.lastIndexOf('<article ', visale);
    if (debut === -1) return { jsx, applied: false };
    const fin = finElement(jsx, debut);
    if (fin === -1) return { jsx, applied: false };
    const ouvrante = jsx.slice(debut, jsx.indexOf('>', debut) + 1);
    const neuf =
      ouvrante +
      '<h1 style={{ margin: "0", fontSize: "30px", fontWeight: "800", letterSpacing: "-1px" }}>{guide.title}</h1>' +
      '{guide.misAJour === "" ? null : (<span style={{ display: "inline-block", marginTop: "12px", fontSize: "14px", fontWeight: "700", color: "#0F5C48", background: "#E3F0EB", padding: "6px 12px", borderRadius: "999px" }}>{guide.misAJour}</span>)}' +
      '</article>';
    return { jsx: jsx.slice(0, debut) + neuf + jsx.slice(fin), applied: true };
  },
);

export const ADAPTATIONS_DONNEES_VIVES = [
  ...A01_VIVANT,
  ...K01_VIVANT,
  ...K08_VIVANT,
  ...A06_VIVANT,
  ...PARRAINAGE_VIVANT,
  ...K05_VIVANT,
  ...S01_VIVANT,
  ...H01_VIVANT,
  ...E04_VIVANT,
  PLACEHOLDERS_NEUTRES,
  CONTACTS_ILLIMITES,
  A06_CORRIGER_ARTICLE,
  A12C_CHAMPS_MOBILE,
];

export const AJOUTS_DONNEES_VIVES = {
  VilleMembre: '@/components/valeurs-vives',
  Texte: '@/components/valeurs-vives',
  PhrasePseudo: '@/components/valeurs-vives',
  PhrasePaysOrigine: '@/components/valeurs-vives',
  PhraseNouvelArrivant: '@/components/valeurs-vives',
  CarteParcoursTelephone: '@/components/carte-mon-parcours',
  SectionsContactsMobile: '@/components/compte/sections-contacts-mobile',
  OngletsContacts: '@/components/compte/onglets-contacts',
  ChampsContribution: '@/components/champs-contribution',
};
