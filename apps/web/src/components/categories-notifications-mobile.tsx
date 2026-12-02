import type { CSSProperties } from 'react';
import type { CategorieNotification } from '@/screens/compte/data';

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ NOTIFICATIONS SUR MOBILE : TOUTES LES CATÉGORIES, ET TROIS CANAUX CHACUNE    ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « La page du profil sur mobile a beaucoup moins d'options que sur le web. » Relevé aux deux largeurs sur
 * `/compte/notifications` : 47 contrôles sur ordinateur, 10 sur mobile. La maquette mobile ne dessine que quatre rangées
 * d'interrupteurs en dur (Sécurité, Mon parcours, Entraide, Réseaux) — des `<span>` qui ne faisaient rien — alors que
 * l'ordinateur offre la matrice complète : seize catégories, chacune avec trois canaux (appli, push, e-mail).
 *
 * Ce composant remplace ces quatre rangées par la MÊME matrice, lue des MÊMES données (`categories`, venues de
 * `GET /me/notification-preferences`) et branchée sur les MÊMES gestes (`onAppli`, `onPush`, `onEmail`). Rien n'est
 * recalculé ici : le fond, la position du bouton et l'opacité de chaque interrupteur voyagent dans la donnée, comme sur
 * ordinateur — le composant dessine, il ne décide pas.
 *
 * Une catégorie par carte : son titre et sa phrase en haut, puis trois colonnes (Appli · Push · E-mail), chacune une zone
 * de 48 px de haut — de quoi tenir au doigt — avec son interrupteur et son libellé dessous. Un canal verrouillé
 * (« Sécurité : non désactivable ») reste visible et désactivé.
 */

const CARTE: CSSProperties = {
  background: '#fff',
  border: '1px solid #E6EBE9',
  borderRadius: '22px',
  padding: '14px',
  flexShrink: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
};

const COLONNES: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 1fr)',
  gap: '8px',
};

interface CanalProps {
  readonly libelle: string;
  readonly nom: string;
  readonly actif: boolean;
  readonly verrouille: boolean;
  readonly fond: string;
  readonly gauche: string;
  readonly opacite: string;
  readonly onChange: (() => void) | undefined;
  readonly marque: string;
}

function Canal({ libelle, nom, actif, verrouille, fond, gauche, opacite, onChange, marque }: CanalProps) {
  const attributs = { [marque]: '' };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', minHeight: '48px' }}>
      <button
        type="button"
        role="switch"
        aria-checked={actif}
        aria-label={nom}
        onClick={onChange}
        disabled={verrouille}
        {...attributs}
        style={{
          width: '40px',
          height: '24px',
          borderRadius: '999px',
          background: fond,
          position: 'relative',
          border: 'none',
          padding: 0,
          opacity: opacite,
          cursor: verrouille ? 'default' : 'pointer',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: '3px',
            left: gauche,
            width: '18px',
            height: '18px',
            borderRadius: '999px',
            background: '#fff',
          }}
        />
      </button>
      <span style={{ fontSize: '11px', fontWeight: 700, color: '#5D6B66' }}>{libelle}</span>
    </div>
  );
}

export function CategoriesNotificationsMobile({
  categories,
  occupe,
}: {
  readonly categories: readonly CategorieNotification[];
  readonly occupe: boolean | undefined;
}) {
  return (
    <>
      {categories.map((c) => (
        <div key={c.cle} style={CARTE} data-notif-categorie={c.cle}>
          <div>
            <div style={{ fontSize: '13.5px', fontWeight: 700 }}>{c.titre}</div>
            {c.sous === '' ? null : (
              <div style={{ fontSize: '12px', color: '#5D6B66', marginTop: '2px', lineHeight: 1.45 }}>{c.sous}</div>
            )}
          </div>
          <div style={COLONNES}>
            <Canal
              libelle="Appli"
              nom={c.appliNom}
              actif={c.appliActif}
              verrouille={c.appliVerrouille || occupe === true}
              fond={c.appliFond}
              gauche={c.appliGauche}
              opacite={c.appliOpacite}
              onChange={c.onAppli}
              marque="data-notif-appli"
            />
            <Canal
              libelle="Push"
              nom={c.pushNom}
              actif={c.pushActif}
              verrouille={c.pushVerrouille || occupe === true}
              fond={c.pushFond}
              gauche={c.pushGauche}
              opacite={c.pushOpacite}
              onChange={c.onPush}
              marque="data-notif-push"
            />
            <Canal
              libelle="E-mail"
              nom={c.emailNom}
              actif={c.emailActif}
              verrouille={c.emailVerrouille || occupe === true}
              fond={c.emailFond}
              gauche={c.emailGauche}
              opacite={c.emailOpacite}
              onChange={c.onEmail}
              marque="data-notif-email"
            />
          </div>
        </div>
      ))}
    </>
  );
}
