'use client';

import { useState } from 'react';
import {
  adminHelpTypeCreateSchema,
  helpTypesResponseSchema,
  type HelpTypeDef,
} from '@app/shared';
import { staffApi } from '@/lib/api/index';
import { useDroit } from '../session-equipe';
import { Bouton, C, Carte, Champ, Interrupteur, Lecture, Vide, useCharge, useGeste } from '../ui';

/**
 * LES TYPES D'ENTRAIDE, DÉFINIS PAR L'ÉQUIPE (`/v1/admin/help-types`).
 *
 * Libellé, ordre, visibilité (filtre du fil + composeur, profil) sont lus par
 * l'application des membres via `GET /help/types`. Un type utilisé par des demandes
 * ou des profils n'est pas supprimable : on le désactive.
 */
export function OngletTypesEntraide() {
  const peutEcrire = useDroit('content');
  const { etat, recharger } = useCharge(() => staffApi.get('/help-types', helpTypesResponseSchema), 'types');
  const geste = useGeste();
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');

  const enregistrer = (t: HelpTypeDef, patch: Partial<HelpTypeDef>) =>
    geste.lancer(async () => {
      const { code: _code, ...reste } = { ...t, ...patch };
      await staffApi.put(`/help-types/${encodeURIComponent(t.code)}`, helpTypesResponseSchema, { body: reste });
      recharger();
    }, 'Enregistré.');

  const creer = () => {
    const nouveau = code.trim().toUpperCase();
    const corps = adminHelpTypeCreateSchema.safeParse({
      code: nouveau,
      label: label.trim(),
      active: true,
      requestable: true,
      profileSelectable: true,
      matches: [nouveau],
      sortOrder: 100,
    });
    if (!corps.success) {
      geste.prevenir('Code (majuscules, chiffres, _) et libellé (40 caractères au plus) requis.');
      return;
    }
    void geste
      .lancer(async () => {
        await staffApi.post('/help-types', helpTypesResponseSchema, { body: corps.data });
        recharger();
      }, 'Type créé.')
      .then((ok) => {
        if (ok) {
          setCode('');
          setLabel('');
        }
      });
  };

  const supprimer = (t: HelpTypeDef) =>
    geste.lancer(async () => {
      await staffApi.del(`/help-types/${encodeURIComponent(t.code)}`, helpTypesResponseSchema);
      recharger();
    }, 'Type supprimé.');

  const saisie = { padding: '6px 8px', border: `1px solid ${C.trait}`, borderRadius: '8px' } as const;

  return (
    <>
      <div style={{ fontSize: '13px', color: C.gris, lineHeight: 1.5 }}>
        Les types proposés dans le fil, le composeur et le profil, dans l’ordre ci-dessous. Un type déjà utilisé ne se supprime pas : on le désactive.
      </div>
      <Lecture etat={etat} recharger={recharger}>
        {(d) =>
          d.items.length === 0 ? (
            <Vide>Aucun type défini.</Vide>
          ) : (
            <Carte style={{ padding: 0, overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                <thead>
                  <tr style={{ textAlign: 'left', color: C.gris }}>
                    <th style={{ padding: '10px 14px' }}>Code</th>
                    <th>Libellé</th>
                    <th>Ordre</th>
                    <th>Actif</th>
                    <th>Fil et composeur</th>
                    <th>Profil</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((t) => (
                    <tr key={t.code} style={{ borderTop: `1px solid ${C.trait}`, opacity: t.active ? 1 : 0.55 }}>
                      <td style={{ padding: '10px 14px', fontFamily: 'monospace' }}>{t.code}</td>
                      <td>
                        <input
                          defaultValue={t.label}
                          disabled={!peutEcrire || geste.occupe}
                          maxLength={40}
                          aria-label={`Libellé de ${t.code}`}
                          onBlur={(e) => {
                            const v = e.target.value.trim();
                            if (v !== '' && v !== t.label) void enregistrer(t, { label: v });
                          }}
                          style={{ ...saisie, width: '160px' }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          defaultValue={t.sortOrder}
                          disabled={!peutEcrire || geste.occupe}
                          aria-label={`Ordre de ${t.code}`}
                          onBlur={(e) => {
                            const v = Number(e.target.value);
                            if (Number.isInteger(v) && v >= 0 && v !== t.sortOrder) void enregistrer(t, { sortOrder: v });
                          }}
                          style={{ ...saisie, width: '70px' }}
                        />
                      </td>
                      <td>
                        <Interrupteur
                          actif={t.active}
                          libelle={`Actif : ${t.code}`}
                          disabled={!peutEcrire || geste.occupe}
                          onChange={(v) => void enregistrer(t, { active: v })}
                        />
                      </td>
                      <td>
                        <Interrupteur
                          actif={t.requestable}
                          libelle={`Fil et composeur : ${t.code}`}
                          disabled={!peutEcrire || geste.occupe}
                          onChange={(v) => void enregistrer(t, { requestable: v })}
                        />
                      </td>
                      <td>
                        <Interrupteur
                          actif={t.profileSelectable}
                          libelle={`Profil : ${t.code}`}
                          disabled={!peutEcrire || geste.occupe}
                          onChange={(v) => void enregistrer(t, { profileSelectable: v })}
                        />
                      </td>
                      <td style={{ paddingRight: '14px' }}>
                        {peutEcrire ? (
                          <Bouton petit ton="contour" disabled={geste.occupe} onClick={() => void supprimer(t)}>
                            Supprimer
                          </Bouton>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Carte>
          )
        }
      </Lecture>
      {peutEcrire ? (
        <Carte style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <Champ libelle="Code (ex. TRADUCTION)" valeur={code} onChange={setCode} maxLength={30} />
          <Champ libelle="Libellé affiché" valeur={label} onChange={setLabel} maxLength={40} />
          <Bouton ton="principal" disabled={geste.occupe} onClick={creer}>
            Ajouter un type
          </Bouton>
        </Carte>
      ) : null}
    </>
  );
}
