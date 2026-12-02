/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ L'ACTIVITÉ RÉSEAU : « LA PAGE A-T-ELLE FINI DE CHARGER SES DONNÉES ? »      ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le constat : les pages de l'application s'affichaient d'abord SANS données — colonnes vides, listes à zéro — puis se
 * remplissaient une à une, parfois très longtemps après (reprise de session, requêtes rejouées après un `429`).
 * T1 §5 demande l'inverse : « squelettes, jamais de spinner central ».
 *
 * Chaque écran charge à sa façon (une trentaine de hooks), et aucun n'expose de « j'ai fini » commun. Ce module en
 * fournit un SANS toucher aux écrans : le transport (`api/transport.ts`) annonce ici chaque lecture qui part et chaque
 * lecture qui finit, et `VoileChargement` n'a plus qu'à regarder s'il reste du travail en cours.
 *
 * Seules les LECTURES (`GET`) comptent, et seulement celles qui servent le contenu : les relectures de fond (pastilles
 * de la barre haute, polling de repli) se déclarent `arrierePlan` et ne retiennent jamais un écran.
 */

export interface Activite {
  /** Lectures de contenu en vol à cet instant. */
  readonly enCours: number;
  /** Lectures de contenu lancées depuis le chargement du module (ne fait que croître). */
  readonly lancees: number;
}

let enCours = 0;
let lancees = 0;
let instantane: Activite = { enCours, lancees };
const abonnes = new Set<() => void>();

function publier(): void {
  instantane = { enCours, lancees };
  abonnes.forEach((a) => {
    a();
  });
}

/** Annonce une lecture qui part ; rend la fonction à appeler quand elle est terminée (succès ou échec). */
export function debutLecture(): () => void {
  enCours += 1;
  lancees += 1;
  publier();
  let finie = false;
  return () => {
    if (finie) return;
    finie = true;
    enCours = Math.max(0, enCours - 1);
    publier();
  };
}

export function lireActivite(): Activite {
  return instantane;
}

export function abonnerActivite(rappel: () => void): () => void {
  abonnes.add(rappel);
  return () => {
    abonnes.delete(rappel);
  };
}

/** Pour les épreuves : remet les compteurs à zéro. */
export function reinitialiserActivite(): void {
  enCours = 0;
  lancees = 0;
  publier();
}

// ─── La décision : quand le voile peut-il se lever ? ─────────────────────────

/**
 * Sans lecture lancée depuis l'arrivée sur la page, c'est une page qui n'en a pas besoin (ou dont les lectures n'ont
 * pas encore démarré : leurs effets partent dans la foulée du premier rendu). On attend ce délai avant de conclure.
 */
export const ATTENTE_DEMARRAGE_MS = 350;

/**
 * Après la dernière lecture terminée, on attend ce délai avant de lever le voile : un écran enchaîne souvent une
 * seconde lecture qui dépend de la première (cascade). Lever au premier silence rendrait la page vide à nouveau.
 */
export const CALME_MS = 150;

/** Filet de sécurité : un voile ne reste jamais plus longtemps, quoi qu'il arrive (réseau mort, requête pendue). */
export const PLAFOND_MS = 10_000;

/**
 * Suit UNE arrivée sur une page. Sans React ni horloge propre : le moment est passé à chaque appel, ce qui rend la
 * règle testable sans minuterie.
 */
export class SuiviArrivee {
  private readonly debut: number;
  private readonly lanceesAuDebut: number;
  private silenceDepuis: number | null = null;

  constructor(maintenant: number, activite: Activite) {
    this.debut = maintenant;
    this.lanceesAuDebut = activite.lancees;
  }

  /** Vrai quand la page est prête (le voile peut se lever). */
  termine(maintenant: number, activite: Activite): boolean {
    if (maintenant - this.debut >= PLAFOND_MS) return true;

    const aLance = activite.lancees > this.lanceesAuDebut;
    if (!aLance) return maintenant - this.debut >= ATTENTE_DEMARRAGE_MS;

    if (activite.enCours > 0) {
      this.silenceDepuis = null;
      return false;
    }
    this.silenceDepuis ??= maintenant;
    return maintenant - this.silenceDepuis >= CALME_MS;
  }
}
