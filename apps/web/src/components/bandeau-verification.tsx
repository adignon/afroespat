'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchMe } from '@/lib/api/index';

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ L'ALERTE PERMANENTE « VÉRIFIEZ VOTRE COMPTE » — ACCUEIL, NIVEAU L0          ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « Lorsque l'utilisateur n'a pas encore fait la vérification V1 : il faut afficher sur la page de
 * l'accueil une alerte permanente avec un bouton "Vérifier" qui demande au client de vérifier son compte. »
 *
 *   · PERMANENTE : aucune croix, aucune fermeture mémorisée. Contrairement au bandeau d'annonce, elle ne se
 *     « lit » pas : elle disparaît quand le compte passe L1, et pas avant ;
 *   · le bouton mène à `/compte/verification`, où le geste se fait ;
 *   · seul l'accueil la montre, DANS LE FLUX en tête de page, collée sous la barre haute (qu'elle fait descendre
 *     de sa hauteur par `html[data-verification]`, comme `bandeau-annonce.tsx` le fait avec `data-annonce`) ;
 *   · LE NIVEAU EST AFFICHÉ ICI, JAMAIS EMPLOYÉ POUR AUTORISER (règle du socle, `lib/api/session.ts`) : masquer
 *     ou montrer une invitation n'accorde ni ne refuse rien, c'est le serveur qui tranche chaque action.
 *     `fetchMe({ force: true })` : sans lui, le membre qui vient d'être approuvé reviendrait sur l'accueil et y
 *     lirait encore l'alerte, tirée de la copie en mémoire.
 *
 * Couleurs de la maquette : fond `#FDF0E7`, encre `#B4581F` (celles de « ALERTE VIGILANCE »), bouton `#16785E`.
 */
export function BandeauVerification() {
  const chemin = usePathname();
  const [aVerifier, setAVerifier] = useState(false);

  useEffect(() => {
    if (chemin !== '/accueil') {
      setAVerifier(false);
      return;
    }
    let annule = false;
    fetchMe({ force: true }).then(
      (me) => {
        if (!annule) setAVerifier(me.user.verificationLevel === 'L0');
      },
      () => {
        /* Un profil illisible ne se transforme pas en alerte : le bandeau reste absent. */
      },
    );
    return () => {
      annule = true;
    };
  }, [chemin]);

  const visible = aVerifier && chemin === '/accueil';
  useEffect(() => {
    if (!visible) return;
    document.documentElement.setAttribute('data-verification', '');
    return () => {
      document.documentElement.removeAttribute('data-verification');
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="status"
      data-bandeau-verification=""
      style={{
        background: '#FDF0E7',
        color: '#B4581F',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '8px 16px',
        fontSize: '13.5px',
        position: 'sticky',
        top: 0,
        zIndex: 39,
        minHeight: '48px',
        boxSizing: 'border-box',
        borderBottom: '1px solid #F3D9C6',
      }}
    >
      <div style={{ flex: 1, minWidth: 0, lineHeight: 1.4 }}>
        <strong>Votre compte n’est pas encore vérifié.</strong>
        <span> Vérifiez votre identité pour publier, commenter et écrire aux membres.</span>
      </div>
      <Link
        href="/compte/verification"
        data-verifier-compte=""
        style={{
          flexShrink: 0,
          minHeight: '36px',
          padding: '0 16px',
          borderRadius: '999px',
          background: '#16785E',
          color: '#fff',
          fontSize: '13px',
          fontWeight: 700,
          display: 'inline-flex',
          alignItems: 'center',
          textDecoration: 'none',
        }}
      >
        Vérifier
      </Link>
    </div>
  );
}
