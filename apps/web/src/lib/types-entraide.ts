'use client';

import { useEffect, useState } from 'react';
import {
  HELP_TYPE_LABELS,
  helpTypeLabel,
  helpTypesResponseSchema,
  type HelpTypeDef,
} from '@app/shared';
import { memberApi } from '@/lib/api/index';

/**
 * LES TYPES D'ENTRAIDE VIENNENT DU SERVEUR (définis par les admins, `GET /help/types`).
 *
 * Un registre de module les garde (rafraîchi toutes les 60 s) : les constructeurs
 * d'écrans, qui ne sont pas des composants, le lisent en synchrone après l'avoir
 * attendu une fois avec `chargerTypesEntraide()`. Tant que le serveur n'a pas
 * répondu, ou s'il échoue, les types livrés d'origine servent de secours.
 */
const SECOURS: readonly HelpTypeDef[] = Object.entries(HELP_TYPE_LABELS).map(([code, label], i) => ({
  code,
  label,
  sortOrder: (i + 1) * 10,
  active: true,
  requestable: !['JOB', 'HOUSING', 'WELCOME'].includes(code),
  profileSelectable: true,
  matches: code === 'WELCOME' ? ['SERVICE', 'RIDE', 'MATERIAL'] : ['JOB', 'HOUSING'].includes(code) ? [] : [code],
}));

let registre: readonly HelpTypeDef[] = SECOURS;
let chargeLe = 0;
let enCours: Promise<readonly HelpTypeDef[]> | null = null;
const abonnes = new Set<() => void>();

export function chargerTypesEntraide(): Promise<readonly HelpTypeDef[]> {
  if (Date.now() - chargeLe < 60_000) return Promise.resolve(registre);
  enCours ??= memberApi
    .get('/help/types', helpTypesResponseSchema)
    .then((r) => {
      registre = r.items.length > 0 ? r.items : SECOURS;
      chargeLe = Date.now();
      abonnes.forEach((f) => {
        f();
      });
      return registre;
    })
    .catch(() => registre)
    .finally(() => {
      enCours = null;
    });
  return enCours;
}

export function typesEntraide(): readonly HelpTypeDef[] {
  return registre;
}

/** Libellé d'un code, avec le repli sur les types livrés. */
export function libelleType(code: string): string {
  return helpTypeLabel(code, registre);
}

/** Les types proposés comme filtre du fil et dans le composeur. */
export function typesDemandables(): readonly HelpTypeDef[] {
  return registre.filter((t) => t.active && t.requestable);
}

/** Pour un composant : la liste à jour, re-rendue quand le serveur a répondu. */
export function useTypesEntraide(): readonly HelpTypeDef[] {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => {
      force((n) => n + 1);
    };
    abonnes.add(f);
    void chargerTypesEntraide();
    return () => {
      abonnes.delete(f);
    };
  }, []);
  return registre;
}
