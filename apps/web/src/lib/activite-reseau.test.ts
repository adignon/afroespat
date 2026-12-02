import { afterEach, describe, expect, it } from 'vitest';
import {
  ATTENTE_DEMARRAGE_MS,
  CALME_MS,
  PLAFOND_MS,
  SuiviArrivee,
  debutLecture,
  lireActivite,
  reinitialiserActivite,
} from './activite-reseau';

afterEach(() => {
  reinitialiserActivite();
});

describe('activité réseau — compteur', () => {
  it('compte les lectures en vol et celles lancées', () => {
    const finA = debutLecture();
    const finB = debutLecture();
    expect(lireActivite()).toEqual({ enCours: 2, lancees: 2 });
    finA();
    expect(lireActivite()).toEqual({ enCours: 1, lancees: 2 });
    finB();
    expect(lireActivite()).toEqual({ enCours: 0, lancees: 2 });
  });

  it('une même lecture ne se décompte qu’une fois', () => {
    const fin = debutLecture();
    fin();
    fin();
    expect(lireActivite().enCours).toBe(0);
  });
});

describe('activité réseau — quand le voile se lève', () => {
  it('une page qui ne lit rien est prête après le délai de démarrage, pas avant', () => {
    const suivi = new SuiviArrivee(0, lireActivite());
    expect(suivi.termine(ATTENTE_DEMARRAGE_MS - 1, lireActivite())).toBe(false);
    expect(suivi.termine(ATTENTE_DEMARRAGE_MS, lireActivite())).toBe(true);
  });

  it('reste tant qu’une lecture est en vol', () => {
    const suivi = new SuiviArrivee(0, lireActivite());
    const fin = debutLecture();
    expect(suivi.termine(1_000, lireActivite())).toBe(false);
    expect(suivi.termine(5_000, lireActivite())).toBe(false);
    fin();
  });

  it('attend le calme après la dernière lecture, pour laisser passer une lecture en cascade', () => {
    const suivi = new SuiviArrivee(0, lireActivite());
    const premiere = debutLecture();
    expect(suivi.termine(100, lireActivite())).toBe(false);
    premiere();
    // Silence qui commence à 200 ms : pas encore prêt.
    expect(suivi.termine(200, lireActivite())).toBe(false);
    // Une seconde lecture part avant la fin du calme : le silence repart de zéro.
    const seconde = debutLecture();
    expect(suivi.termine(200 + CALME_MS - 1, lireActivite())).toBe(false);
    seconde();
    expect(suivi.termine(400, lireActivite())).toBe(false);
    expect(suivi.termine(400 + CALME_MS, lireActivite())).toBe(true);
  });

  it('une lecture déjà en vol à l’arrivée (page précédente) ne retient pas la nouvelle page', () => {
    const heritee = debutLecture();
    const suivi = new SuiviArrivee(0, lireActivite());
    expect(suivi.termine(ATTENTE_DEMARRAGE_MS, lireActivite())).toBe(true);
    heritee();
  });

  it('se lève toujours au plafond, même si une lecture ne rend jamais', () => {
    const suivi = new SuiviArrivee(0, lireActivite());
    debutLecture();
    expect(suivi.termine(PLAFOND_MS - 1, lireActivite())).toBe(false);
    expect(suivi.termine(PLAFOND_MS, lireActivite())).toBe(true);
  });
});
