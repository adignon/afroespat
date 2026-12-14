'use client';

import { useState } from 'react';
import { MAX_PAGE_LIMIT, adminGuidesResponseSchema, okResponseSchema, stepDefinitionWriteSchema, type AdminStepDefinition } from '@app/shared';
import { staffApi } from '@/lib/api/index';
import { toutesLesDefinitions } from '../donnees';
import { useDroit } from '../session-equipe';
import { Bouton, C, Carte, Champ, Fenetre, Interrupteur, Lecture, Pastille, Selecteur, Titre, ZoneTexte, useCharge, useGeste } from '../ui';

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ AJOUT — D07 · LA BIBLIOTHÈQUE D'ÉTAPES (03 §2.1)                            ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le tableau liste les définitions d'étape (`GET /journey-templates/step-definitions`, le total est celui du serveur).
 * Cliquer une ligne ouvre l'ÉDITEUR DANS UNE FENÊTRE — avant, il s'affichait sous le tableau, hors de vue, à côté d'une
 * carte de statistiques observées que le porteur a demandé de retirer. « + Nouvelle étape » ouvre la fenêtre de création.
 *
 * L'éditeur écrit `PATCH /step-definitions/:id` : nom, description, gabarit de blocage, checklist (un libellé par
 * ligne, jamais un document : 03 §3.3), message de risque, durée indicative, jalon, risque, cible du bouton « Je suis
 * bloqué », et LE GUIDE LIÉ — c'est lui que le membre ouvre depuis l'étape. Le porteur : « On ne peut pas ajouter les
 * différents guides aux étapes ? Il faut permettre l'ajout de guide, surtout par l'administrateur. » La route
 * l'acceptait déjà (`guideId`) ; l'écran n'avait aucun sélecteur.
 */

const CATEGORIES = [
  { valeur: 'PRE_DEPARTURE', libelle: 'Avant le départ' },
  { valeur: 'ARRIVAL', libelle: 'Arrivée' },
  { valeur: 'SETTLEMENT', libelle: 'Installation' },
];
const CIBLES = [
  { valeur: 'NONE', libelle: 'Aucune' },
  { valeur: 'HELP', libelle: 'Entraide' },
  { valeur: 'HOUSING', libelle: 'Annonces logement' },
  { valeur: 'JOBS', libelle: 'Emploi' },
  { valeur: 'MENTORSHIP', libelle: 'Parrainage' },
];
const libCat = (c: string) => CATEGORIES.find((x) => x.valeur === c)?.libelle ?? c;
const libCible = (c: string) => CIBLES.find((x) => x.valeur === c)?.libelle ?? c;

function duree(jours: number | null): string {
  if (jours === null) return '—';
  return jours >= 14 ? `${String(Math.round((jours / 7) * 10) / 10).replace('.', ',')} sem.` : `${jours} j`;
}

/** Les guides PUBLIÉS, en suivant le curseur : ce sont les seuls qu'un membre peut ouvrir depuis une étape. */
async function guidesPublies(): Promise<readonly { readonly id: string; readonly title: string }[]> {
  const out: { id: string; title: string }[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 10; i += 1) {
    const chemin: string = `/guides?status=PUBLISHED&limit=${MAX_PAGE_LIMIT}${cursor === null ? '' : `&cursor=${encodeURIComponent(cursor)}`}`;
    const page = await staffApi.get(chemin, adminGuidesResponseSchema);
    out.push(...page.items.map((g) => ({ id: g.id, title: g.title })));
    if (page.nextCursor === null) break;
    cursor = page.nextCursor;
  }
  return out;
}

/** L'identifiant du guide lié : la réponse le porte (`passthrough`), son type ne le déclare pas. */
const guideIdDe = (d: AdminStepDefinition): string => String((d as { guideId?: string | null }).guideId ?? '');

export function ContenuEtapes() {
  const peut = useDroit('content');
  const liste = useCharge(() => toutesLesDefinitions(), 'defs');
  const guides = useCharge(() => guidesPublies(), 'guides-publies');
  const [edite, setEdite] = useState<string | null>(null);
  const [creer, setCreer] = useState(false);

  return (
    <Lecture etat={liste.etat} recharger={liste.recharger}>
      {(defs) => {
        const def = edite === null ? null : (defs.find((d) => d.id === edite) ?? null);
        return (
          <>
            <Titre
              titre="Bibliothèque d’étapes"
              sous={`${defs.length} définition${defs.length > 1 ? 's' : ''} · cliquez une étape pour la modifier`}
              action={
                <Bouton ton="principal" disabled={!peut} titre={peut ? undefined : 'Réservé : contenu'} onClick={() => setCreer(true)}>
                  + Nouvelle étape
                </Bouton>
              }
            />
            <Carte style={{ padding: 0, overflow: 'hidden' }}>
              <div data-admin-defile="" style={{ overflowX: 'auto' }}>
                <table data-admin-pile="" style={{ width: '100%', minWidth: '820px', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ textAlign: 'left', color: C.grisClair, fontSize: '10.5px', letterSpacing: '1px', textTransform: 'uppercase' }}>
                      {['Code', 'Nom', 'Catégorie', 'Durée', 'Blocage', 'Jalon', 'Risque', 'Guide lié'].map((h) => (
                        <th key={h} style={{ padding: '12px 14px', fontWeight: 700 }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {defs.map((d) => (
                      <tr key={d.id} onClick={() => setEdite(d.id)} style={{ borderTop: `1px solid ${C.traitLeger}`, cursor: 'pointer', background: '#fff' }}>
                        <td style={{ padding: '10px 14px', fontWeight: 700 }}>
                          <button
                            type="button"
                            data-etape-modifier={d.code}
                            onClick={(e) => {
                              e.stopPropagation();
                              setEdite(d.id);
                            }}
                            style={{ border: 'none', background: 'none', padding: 0, font: 'inherit', fontWeight: 700, color: 'inherit', cursor: 'pointer', textAlign: 'left' }}
                          >
                            {d.code}
                          </button>
                        </td>
                        <td style={{ padding: '10px 14px' }}>{d.nameFr}</td>
                        <td data-etiquette="Catégorie" style={{ padding: '10px 14px' }}>{libCat(d.category)}</td>
                        <td data-etiquette="Durée" style={{ padding: '10px 14px' }}>{duree(d.defaultDurationDays)}</td>
                        <td data-etiquette="Blocage" style={{ padding: '10px 14px' }}>{libCible(d.blockerTarget)}</td>
                        <td data-etiquette="Jalon" style={{ padding: '10px 14px' }}>{d.isMajorMilestone ? 'Oui' : 'Non'}</td>
                        <td style={{ padding: '10px 14px' }}>{d.isRisky ? <Pastille ton="terre">À risque</Pastille> : <Pastille>—</Pastille>}</td>
                        <td data-etiquette="Guide" style={{ padding: '10px 14px' }}>{d.guideTitle ?? 'guide à venir'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Carte>
            <Fenetre ouverte={def !== null} titre={def === null ? 'Étape' : `Modifier · ${def.code}`} onFermer={() => setEdite(null)} large>
              {def === null ? null : (
                <Editeur
                  key={def.id}
                  def={def}
                  peut={peut}
                  guides={guides.etat.phase === 'pret' ? guides.etat.donnees : []}
                  onFermer={() => setEdite(null)}
                  onChange={liste.recharger}
                />
              )}
            </Fenetre>
            <Creation
              ouverte={creer}
              guides={guides.etat.phase === 'pret' ? guides.etat.donnees : []}
              onFermer={() => setCreer(false)}
              onFait={() => {
                setCreer(false);
                liste.recharger();
              }}
            />
          </>
        );
      }}
    </Lecture>
  );
}

type Guides = readonly { readonly id: string; readonly title: string }[];

/** « Aucun (guide à venir) » + les guides publiés — et le guide actuel même s'il n'est plus publié, pour ne pas le perdre. */
function optionsGuides(guides: Guides, actuel: string): readonly { valeur: string; libelle: string }[] {
  const options = [{ valeur: '', libelle: 'Aucun — « guide à venir »' }, ...guides.map((g) => ({ valeur: g.id, libelle: g.title }))];
  if (actuel !== '' && !guides.some((g) => g.id === actuel)) options.push({ valeur: actuel, libelle: 'Guide actuel (non publié)' });
  return options;
}

function Editeur({ def, peut, guides, onFermer, onChange }: { readonly def: AdminStepDefinition; readonly peut: boolean; readonly guides: Guides; readonly onFermer: () => void; readonly onChange: () => void }) {
  const geste = useGeste();
  const [nom, setNom] = useState(def.nameFr);
  const [description, setDescription] = useState(def.description ?? '');
  const [gabarit, setGabarit] = useState(def.blockerTemplate ?? '');
  const [checklist, setChecklist] = useState(def.documentChecklist.join('\n'));
  const [message, setMessage] = useState(def.riskMessage ?? '');
  const [dureeJ, setDureeJ] = useState(def.defaultDurationDays === null ? '' : String(def.defaultDurationDays));
  const [jalon, setJalon] = useState(def.isMajorMilestone);
  const [risque, setRisque] = useState(def.isRisky);
  const [categorie, setCategorie] = useState(def.category);
  const [cible, setCible] = useState(def.blockerTarget);
  const [guide, setGuide] = useState(guideIdDe(def));

  const enregistrer = async () => {
    const d = dureeJ.trim() === '' ? null : Number(dureeJ);
    const corps = {
      nameFr: nom.trim(),
      description: description.trim() === '' ? null : description.trim(),
      category: categorie,
      defaultDurationDays: d === null || Number.isNaN(d) ? null : Math.trunc(d),
      blockerTarget: cible,
      blockerTemplate: gabarit.trim() === '' ? null : gabarit.trim(),
      isMajorMilestone: jalon,
      isRisky: risque,
      riskMessage: message.trim() === '' ? null : message.trim(),
      documentChecklist: checklist.split('\n').map((l) => l.trim()).filter((l) => l.length > 0),
      guideId: guide === '' ? null : guide,
    };
    const ok = await geste.lancer(() => staffApi.patch(`/journey-templates/step-definitions/${def.id}`, okResponseSchema, { body: corps }), 'Étape enregistrée.');
    if (ok) {
      onChange();
      onFermer();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <Champ libelle="Nom" valeur={nom} onChange={setNom} disabled={!peut} />
      <ZoneTexte libelle="Description" valeur={description} onChange={setDescription} lignes={2} disabled={!peut} />
      <Selecteur
        libelle="Guide lié (celui que le membre ouvre depuis l’étape)"
        valeur={guide}
        onChange={setGuide}
        options={optionsGuides(guides, guide)}
        disabled={!peut}
      />
      <ZoneTexte libelle="Gabarit du message « Je suis bloqué » ({etape} {parcours} {ville} {echeance})" valeur={gabarit} onChange={setGabarit} lignes={2} disabled={!peut} />
      <ZoneTexte libelle="Checklist de documents (un libellé par ligne — aucun document n’est stocké)" valeur={checklist} onChange={setChecklist} lignes={3} disabled={!peut} />
      <ZoneTexte libelle="Message de risque" valeur={message} onChange={setMessage} lignes={2} disabled={!peut} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
        <Champ libelle="Durée indicative (jours)" valeur={dureeJ} onChange={(v) => setDureeJ(v.replace(/\D/g, ''))} inputMode="numeric" disabled={!peut} />
        <Selecteur libelle="Catégorie" valeur={categorie} onChange={setCategorie} options={CATEGORIES} disabled={!peut} />
        <Selecteur libelle="Cible du bouton « bloqué »" valeur={cible} onChange={setCible} options={CIBLES} disabled={!peut} />
      </div>
      <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', fontSize: '13.5px', fontWeight: 700 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          Jalon majeur <Interrupteur actif={jalon} onChange={setJalon} libelle="Jalon majeur" disabled={!peut} />
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          À risque <Interrupteur actif={risque} onChange={setRisque} libelle="À risque" disabled={!peut} />
        </span>
      </div>
      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
        <Bouton onClick={onFermer}>Annuler</Bouton>
        <Bouton ton="principal" disabled={!peut || geste.occupe || nom.trim() === ''} onClick={() => void enregistrer()}>
          Enregistrer
        </Bouton>
      </div>
    </div>
  );
}

function Creation({ ouverte, guides, onFermer, onFait }: { readonly ouverte: boolean; readonly guides: Guides; readonly onFermer: () => void; readonly onFait: () => void }) {
  const [code, setCode] = useState('');
  const [nom, setNom] = useState('');
  const [categorie, setCategorie] = useState('ARRIVAL');
  const [guide, setGuide] = useState('');
  const geste = useGeste();
  const creer = async () => {
    const corps = stepDefinitionWriteSchema.safeParse({
      code: code.trim().toUpperCase(),
      nameFr: nom.trim(),
      category: categorie,
      ...(guide === '' ? {} : { guideId: guide }),
    });
    if (!corps.success) {
      geste.prevenir('Le code s’écrit en majuscules, chiffres et soulignés (p. ex. OUVRIR_COMPTE).');
      return;
    }
    const ok = await geste.lancer(() => staffApi.post('/journey-templates/step-definitions', okResponseSchema, { body: corps.data }), 'Étape créée.');
    if (ok) {
      setCode('');
      setNom('');
      setGuide('');
      onFait();
    }
  };
  return (
    <Fenetre ouverte={ouverte} titre="Nouvelle étape" onFermer={onFermer}>
      <Champ libelle="Code (majuscules et soulignés)" valeur={code} onChange={setCode} />
      <Champ libelle="Nom" valeur={nom} onChange={setNom} />
      <Selecteur libelle="Catégorie" valeur={categorie} onChange={setCategorie} options={CATEGORIES} />
      <Selecteur libelle="Guide lié (facultatif)" valeur={guide} onChange={setGuide} options={optionsGuides(guides, '')} />
      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
        <Bouton onClick={onFermer}>Annuler</Bouton>
        <Bouton ton="principal" disabled={geste.occupe || code.trim() === '' || nom.trim() === ''} onClick={() => void creer()}>
          Créer
        </Bouton>
      </div>
    </Fenetre>
  );
}
