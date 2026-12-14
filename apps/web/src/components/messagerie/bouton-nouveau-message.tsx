'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { myConnectionsResponseSchema } from '@app/shared';
import { avatarColor, initials } from '@/screens/accueil/from-api';
import { memberApi, ApiError } from '@/lib/api/index';
import { conversationAvec, ouvrirConversation, prenomDe } from '@/components/ecrire';
import { FenetreEcrire } from '@/components/fenetre-ecrire';
import { notifyError } from '@/components/notifications';

/**
 * LE CRAYON DE `/messages` — « NOUVEAU MESSAGE » : on choisit un contact, on écrit.
 *
 * Le porteur : « le bouton avec une icône "pencil" n'est pas fonctionnel. Il est
 * censé faire quoi ? » — et sa réponse : ouvrir un nouveau message avec un contact.
 *
 * LE GESTE EST CELUI DU PROFIL PUBLIC (`components/ecrire.ts`) : une conversation avec
 * ce contact existe-t-elle ? On y va. Sinon on demande le premier message — il n'existe
 * aucune conversation vide dans ce produit (08 §5.2) — puis on ouvre le fil.
 *
 * LES CONTACTS sont `GET /me/connections`, les mêmes que la fenêtre de partage. Le
 * front ne décide pas du niveau : on tente, et le serveur refuse (`LEVEL_REQUIRED`)
 * s'il doit refuser — le message d'erreur du serveur est affiché tel quel.
 *
 * LA FENÊTRE EST PORTALISÉE ET NE SE MONTE QU'OUVERTE : `ScreenFrames` rend les deux
 * cadres (ordinateur et téléphone) et en masque un ; deux fenêtres s'ouvriraient sinon
 * sur le même état. Chaque bouton a son état, et seul celui qu'on voit est cliqué.
 */

interface Contact {
  readonly handle: string;
  readonly nom: string;
  readonly initiales: string;
  readonly fond: string;
}

export function BoutonNouveauMessage() {
  const routeur = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [monte, setMonte] = useState(false);
  const [contacts, setContacts] = useState<readonly Contact[] | null>(null);
  const [echec, setEchec] = useState(false);
  const [recherche, setRecherche] = useState('');
  const [cible, setCible] = useState<Contact | null>(null);
  const [enVol, setEnVol] = useState(false);

  useEffect(() => {
    setMonte(true);
  }, []);

  // Les contacts ne sont demandés qu'à l'ouverture.
  useEffect(() => {
    if (!ouvert || contacts !== null) return;
    let actif = true;
    memberApi
      .get('/me/connections', myConnectionsResponseSchema)
      .then((page) => {
        if (!actif) return;
        setContacts(
          page.items.map((c) => ({
            handle: c.handle,
            nom: c.displayName,
            initiales: initials(c.displayName),
            fond: avatarColor(c.handle),
          })),
        );
      })
      .catch(() => {
        if (actif) setEchec(true);
      });
    return () => {
      actif = false;
    };
  }, [ouvert, contacts]);

  useEffect(() => {
    if (!ouvert) return;
    const touche = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && cible === null) setOuvert(false);
    };
    window.addEventListener('keydown', touche);
    return () => {
      window.removeEventListener('keydown', touche);
    };
  }, [ouvert, cible]);

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    const liste = contacts ?? [];
    return q === ''
      ? liste
      : liste.filter((c) => c.nom.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q));
  }, [contacts, recherche]);

  const fermer = (): void => {
    setOuvert(false);
    setCible(null);
    setRecherche('');
  };

  const echecDe = (cause: unknown): void => {
    notifyError(
      cause instanceof ApiError ? cause.displayMessage : 'La conversation n’a pas pu être ouverte.',
    );
  };

  const choisir = (contact: Contact): void => {
    if (enVol) return;
    setEnVol(true);
    conversationAvec(contact.handle)
      .then((id) => {
        if (id !== null) {
          fermer();
          routeur.push(`/messages/${id}`);
        } else {
          setCible(contact);
        }
      })
      .catch(echecDe)
      .finally(() => {
        setEnVol(false);
      });
  };

  const envoyer = (message: string): void => {
    if (cible === null || enVol) return;
    setEnVol(true);
    ouvrirConversation(cible.handle, message)
      .then((id) => {
        fermer();
        routeur.push(`/messages/${id}`);
      })
      .catch(echecDe)
      .finally(() => {
        setEnVol(false);
      });
  };

  return (
    <>
      <button
        type="button"
        aria-label="Nouveau message"
        data-nouveau-message=""
        onClick={() => {
          setOuvert(true);
        }}
        style={{
          width: '40px',
          height: '40px',
          borderRadius: '999px',
          background: '#EEF2F0',
          border: 'none',
          padding: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          cursor: 'pointer',
        }}
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#16211D"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 20h4L19 9l-4-4L4 16z" />
        </svg>
      </button>
      {monte && ouvert && cible === null
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Nouveau message"
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 60,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '12px',
              }}
            >
              <button
                type="button"
                aria-label="Fermer"
                onClick={fermer}
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(22,33,29,.55)',
                  border: 'none',
                  cursor: 'pointer',
                }}
              />
              <div
                style={{
                  position: 'relative',
                  width: '440px',
                  maxWidth: '100%',
                  maxHeight: 'calc(100vh - 48px)',
                  background: '#fff',
                  borderRadius: '28px',
                  padding: '22px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                  boxSizing: 'border-box',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <h2
                    style={{
                      margin: 0,
                      flex: 1,
                      fontSize: '20px',
                      fontWeight: 800,
                      letterSpacing: '-0.5px',
                    }}
                  >
                    Nouveau message
                  </h2>
                  <button
                    type="button"
                    aria-label="Fermer"
                    onClick={fermer}
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '999px',
                      background: '#F2F5F4',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#16211D"
                      strokeWidth="2"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <input
                  type="search"
                  value={recherche}
                  onChange={(e) => {
                    setRecherche(e.target.value);
                  }}
                  placeholder="Rechercher un contact"
                  aria-label="Rechercher un contact"
                  style={{
                    height: '44px',
                    borderRadius: '999px',
                    background: '#F2F5F4',
                    border: '1px solid #E6EBE9',
                    padding: '0 16px',
                    font: 'inherit',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
                <div
                  style={{
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    minHeight: '120px',
                  }}
                >
                  {echec ? (
                    <p style={{ margin: '16px 4px', color: '#5D6B66', fontSize: '13.5px' }}>
                      Vos contacts n’ont pas pu être chargés. Réessayez dans un instant.
                    </p>
                  ) : contacts === null ? (
                    <p style={{ margin: '16px 4px', color: '#5D6B66', fontSize: '13.5px' }}>
                      Chargement de vos contacts…
                    </p>
                  ) : contacts.length === 0 ? (
                    <p style={{ margin: '16px 4px', color: '#5D6B66', fontSize: '13.5px' }}>
                      Vous n’avez pas encore de contact. Ajoutez des membres à vos contacts depuis
                      leur profil pour leur écrire ici.
                    </p>
                  ) : visibles.length === 0 ? (
                    <p style={{ margin: '16px 4px', color: '#5D6B66', fontSize: '13.5px' }}>
                      Aucun contact ne correspond.
                    </p>
                  ) : (
                    visibles.map((c) => (
                      <button
                        key={c.handle}
                        type="button"
                        disabled={enVol}
                        onClick={() => {
                          choisir(c);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                          padding: '8px 10px',
                          borderRadius: '14px',
                          background: 'transparent',
                          border: 'none',
                          font: 'inherit',
                          textAlign: 'left',
                          cursor: enVol ? 'default' : 'pointer',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '999px',
                            background: c.fond,
                            color: '#fff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '13px',
                            fontWeight: 800,
                            flexShrink: 0,
                          }}
                        >
                          {c.initiales}
                        </span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span
                            style={{
                              display: 'block',
                              fontSize: '14px',
                              fontWeight: 700,
                              color: '#16211D',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {c.nom}
                          </span>
                          <span style={{ display: 'block', fontSize: '12px', color: '#5D6B66' }}>
                            @{c.handle}
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      <FenetreEcrire
        ouverte={cible !== null}
        prenom={cible === null ? '' : prenomDe(cible.nom, cible.handle)}
        onEnvoyer={envoyer}
        onFermer={fermer}
        occupe={enVol}
      />
    </>
  );
}
