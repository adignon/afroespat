import { describe, expect, it } from 'vitest';
import { ApiError, displayMessageFor, messageForFieldError } from '../errors';

/**
 * Un champ refusé dit QUOI corriger.
 *
 * Mesuré chez des testeurs (Togo puis Rennes) : le serveur répondait `400 VALIDATION_FAILED` avec
 * `fields: [{ path: 'cityId', code: 'CITY_INACTIVE' }]`, et l'écran affichait « informations incomplètes ou mal
 * renseignées » — sans dire laquelle.
 */
const refus = (
  fields: readonly { path: string; code: string }[],
  message = 'Informations incomplètes ou mal renseignées.',
) => new ApiError('VALIDATION_FAILED', message, 400, { fields }, null);

describe('messageForFieldError', () => {
  it('connaît le code CITY_INACTIVE', () => {
    expect(messageForFieldError('cityId', 'CITY_INACTIVE')).toMatch(/ville/i);
  });

  it('une clé chemin:code prime sur le code seul', () => {
    expect(messageForFieldError('arrivalDate', 'TOO_BIG')).toMatch(/date d’arrivée/);
    expect(messageForFieldError('optionIds', 'TOO_BIG')).toBeNull();
  });

  it('un code inconnu rend null : le serveur reste la source', () => {
    expect(messageForFieldError('nimporte', 'CODE_INVENTE')).toBeNull();
  });
});

describe('ApiError.displayMessage sur VALIDATION_FAILED', () => {
  it('dit la phrase du champ refusé au lieu du message générique', () => {
    const e = refus([{ path: 'cityId', code: 'CITY_INACTIVE' }]);
    expect(displayMessageFor(e)).toBe(messageForFieldError('cityId', 'CITY_INACTIVE'));
    expect(displayMessageFor(e)).not.toMatch(/mal renseignées/);
  });

  it('garde le message du serveur quand aucun code de champ n’est connu', () => {
    const e = refus([{ path: 'x', code: 'CODE_INVENTE' }], 'Le serveur dit ceci.');
    expect(displayMessageFor(e)).toBe('Le serveur dit ceci.');
  });

  it('ne touche pas aux autres codes d’erreur', () => {
    const e = new ApiError('CONFLICT', 'Déjà pris.', 409, {}, null);
    expect(displayMessageFor(e)).toBe('Déjà pris.');
  });
});
