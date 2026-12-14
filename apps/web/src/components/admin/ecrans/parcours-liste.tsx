'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { adminTemplatesResponseSchema, adminVersionSchema, okResponseSchema, templateWriteSchema } from '@app/shared';
import { ApiError, staffApi } from '@/lib/api/index';
import { Confirmation } from '../confirmation';
import { PHASES, libellePhase } from '../donnees';
import { useDroit } from '../session-equipe';
import { Bouton, C, Carte, Champ, Fenetre, Interrupteur, Lecture, Pastille, Selecteur, Titre, Vide, ZoneTexte, dateCourte, useCharge, useGeste } from '../ui';

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ D06 · LA PAGE INTERMÉDIAIRE — LA LISTE DES PARCOURS                         ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « Quand on clique sur Parcours il faut d'abord une page intermédiaire, qui liste les différents parcours
 * et quelques précisions sur ça, et c'est quand on clique sur un parcours qu'on tombe sur cette page. Aussi ajoute la
 * possibilité de supprimer un parcours. » Et : « En créant un parcours on n'arrive pas à ajouter un nom. »
 *
 * Une carte par type de parcours : nom, code, phase visée, état (actif / désactivé), nombre de versions, étapes de la
 * version publiée, parcours de membres en cours. Cliquer la carte ouvre `/admin/parcours/:id`, où se compose la version.
 *
 * LA CRÉATION DEMANDE UN NOM — et rien d'autre d'obligatoire. Le code technique (`ETUDES`, `RETOUR_AU_PAYS`) est
 * dérivé du nom : il ne s'affiche pas aux membres, c'est une clé stable. Un brouillon vide est créé avec le parcours,
 * pour qu'on arrive sur l'éditeur et non sur une page sans rien à faire.
 *
 * LA SUPPRESSION est confirmée, et le serveur la refuse tant que des membres suivent ce parcours (409
 * `TEMPLATE_IN_USE`) : on propose alors de le désactiver, ce qui ne le retire pas aux membres qui l'ont.
 */

/** « Études à l'étranger » → `ETUDES_A_L_ETRANGER` : le code que `templateCodeSchema` accepte (40 caractères au plus). */
export function codeDepuisNom(nom: string): string {
  const base = nom
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  if (base === '') return '';
  return /^[A-Z]/.test(base) ? base : `P_${base}`;
}

type Modele = (typeof adminTemplatesResponseSchema)['_output']['items'][number];

export function ListeParcours() {
  const peut = useDroit('content');
  const modeles = useCharge(() => staffApi.get('/journey-templates/templates', adminTemplatesResponseSchema), 'liste-parcours');
  const [creer, setCreer] = useState(false);
  const [aSupprimer, setASupprimer] = useState<Modele | null>(null);
  const suppression = useGeste();

  const supprimer = async () => {
    if (aSupprimer === null) return;
    const ok = await suppression.lancer(() => staffApi.del(`/journey-templates/templates/${aSupprimer.id}`, okResponseSchema), 'Parcours supprimé.');
    if (ok) {
      setASupprimer(null);
      modeles.recharger();
    }
  };

  return (
    <>
      <Titre
        titre="Parcours"
        sous="Un parcours est un type de démarche que les membres suivent (études, travail, regroupement familial…). Ouvrez-en un pour composer ses étapes."
        action={
          <Bouton ton="principal" disabled={!peut} titre={peut ? undefined : 'Réservé : contenu'} onClick={() => setCreer(true)}>
            + Nouveau parcours
          </Bouton>
        }
      />
      <Lecture etat={modeles.etat} recharger={modeles.recharger}>
        {(donnees) =>
          donnees.items.length === 0 ? (
            <Carte>
              <Vide titre="Aucun parcours" action={peut ? <Bouton ton="principal" onClick={() => setCreer(true)}>Créer le premier parcours</Bouton> : undefined}>
                Créez un parcours pour commencer à composer ses étapes.
              </Vide>
            </Carte>
          ) : (
            <div data-parcours-liste="" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '14px' }}>
              {donnees.items.map((m) => {
                const publiee = m.versions.find((v) => v.status === 'PUBLISHED');
                const brouillons = m.versions.filter((v) => v.status === 'DRAFT').length;
                const enCours = m.versions.reduce((n, v) => n + v.journeyCount, 0);
                const recent = m.versions[0];
                return (
                  <Carte key={m.id} style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '18px' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                      <Link
                        href={`/admin/parcours/${m.id}`}
                        data-parcours-ouvrir={m.code}
                        style={{ flex: 1, minWidth: 0, color: 'inherit', textDecoration: 'none' }}
                      >
                        <div style={{ fontSize: '16px', fontWeight: 800, lineHeight: 1.3 }}>{m.nameFr}</div>
                        <div style={{ fontSize: '11.5px', color: C.grisClair, marginTop: '2px', letterSpacing: '.5px' }}>{m.code}</div>
                      </Link>
                      {m.isActive ? <Pastille ton="vert">Actif</Pastille> : <Pastille>Désactivé</Pastille>}
                    </div>
                    {m.description === null || m.description === '' ? null : (
                      <div style={{ fontSize: '13px', color: C.gris, lineHeight: 1.5 }}>{m.description}</div>
                    )}
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <Pastille>{libellePhase(m.targetPhase)}</Pastille>
                      {brouillons > 0 ? <Pastille ton="terre">{brouillons} brouillon{brouillons > 1 ? 's' : ''}</Pastille> : null}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px', fontSize: '12px', color: C.gris }}>
                      <div>
                        <div style={{ fontSize: '18px', fontWeight: 800, color: C.encre }}>{publiee === undefined ? '—' : publiee.stepCount}</div>
                        étapes publiées
                      </div>
                      <div>
                        <div style={{ fontSize: '18px', fontWeight: 800, color: C.encre }}>{m.versions.length}</div>
                        version{m.versions.length > 1 ? 's' : ''}
                      </div>
                      <div>
                        <div style={{ fontSize: '18px', fontWeight: 800, color: C.encre }}>{enCours}</div>
                        en cours
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: 'auto' }}>
                      <span style={{ flex: 1, fontSize: '11.5px', color: C.grisClair }}>
                        {recent === undefined ? 'Aucune version' : `Modifié le ${dateCourte(recent.updatedAt)}`}
                      </span>
                      <Link
                        href={`/admin/parcours/${m.id}`}
                        style={{ height: '36px', padding: '0 16px', borderRadius: '999px', background: C.encre, color: '#fff', fontSize: '12.5px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
                      >
                        Ouvrir
                      </Link>
                      {peut ? (
                        <Bouton petit ton="contour" titre="Supprimer le parcours" etiquette={`Supprimer ${m.nameFr}`} onClick={() => { suppression.effacer(); setASupprimer(m); }}>
                          Supprimer
                        </Bouton>
                      ) : null}
                    </div>
                  </Carte>
                );
              })}
            </div>
          )
        }
      </Lecture>
      <Creation ouverte={creer} onFermer={() => setCreer(false)} />
      <Confirmation
        ouverte={aSupprimer !== null}
        titre="Supprimer ce parcours"
        consigne={`« ${aSupprimer?.nameFr ?? ''} » et toutes ses versions seront supprimés. Si des membres le suivent, la suppression est refusée : désactivez-le plutôt. L’action est tracée.`}
        libelle="Supprimer"
        onConfirmer={() => void supprimer()}
        onFermer={() => setASupprimer(null)}
        occupe={suppression.occupe}
        message={suppression.message}
      />
    </>
  );
}

function Creation({ ouverte, onFermer }: { readonly ouverte: boolean; readonly onFermer: () => void }) {
  const routeur = useRouter();
  const [nom, setNom] = useState('');
  const [phase, setPhase] = useState('PRE_DEPARTURE');
  const [description, setDescription] = useState('');
  const [actif, setActif] = useState(true);
  const geste = useGeste();

  const creer = async () => {
    const code = codeDepuisNom(nom);
    const corps = templateWriteSchema.safeParse({
      code,
      nameFr: nom.trim(),
      description: description.trim() === '' ? null : description.trim(),
      targetPhase: phase,
      isActive: actif,
    });
    if (!corps.success) {
      geste.prevenir('Donnez un nom au parcours (lettres ou chiffres, 120 caractères au plus).');
      return;
    }
    let id = '';
    const ok = await geste.lancer(async () => {
      const essai = async (c: string) => staffApi.post('/journey-templates/templates', okResponseSchema, { body: { ...corps.data, code: c } });
      let r: unknown;
      try {
        r = await essai(code);
      } catch (cause) {
        // Un nom qui donne un code déjà pris (« Études » / « Études ! ») : on suffixe plutôt que de renvoyer l'équipe
        // vers un champ qu'elle ne voit pas.
        if (cause instanceof ApiError && cause.code === 'TEMPLATE_CODE_TAKEN') {
          r = await essai(`${code.slice(0, 34)}_${String(Math.floor(Math.random() * 90) + 10)}`);
        } else throw cause;
      }
      id = String((r as { id?: string }).id ?? '');
      // Un brouillon vide, pour arriver sur l'éditeur.
      await staffApi.post(`/journey-templates/templates/${id}/versions`, adminVersionSchema, { body: { copyPublished: false } });
    }, 'Parcours créé.');
    if (ok && id !== '') {
      setNom('');
      setDescription('');
      onFermer();
      routeur.push(`/admin/parcours/${id}`);
    }
  };

  return (
    <Fenetre ouverte={ouverte} titre="Nouveau parcours" onFermer={onFermer}>
      <Champ libelle="Nom du parcours" valeur={nom} onChange={setNom} maxLength={120} nom="nom-parcours" />
      <Selecteur libelle="Phase visée" valeur={phase} onChange={setPhase} options={PHASES} />
      <ZoneTexte libelle="Description (facultative)" valeur={description} onChange={setDescription} lignes={2} />
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13.5px', fontWeight: 600 }}>
        <Interrupteur actif={actif} onChange={setActif} libelle="Proposer ce parcours aux membres" />
        Proposer ce parcours aux membres
      </div>
      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
        <Bouton onClick={onFermer}>Annuler</Bouton>
        <Bouton ton="principal" disabled={geste.occupe || nom.trim() === ''} onClick={() => void creer()}>
          Créer le parcours
        </Bouton>
      </div>
    </Fenetre>
  );
}
