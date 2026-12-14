import type { EditionProfil } from '@/screens/compte/data';

/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ LES TYPES D'AIDE DU PROFIL — CEUX QU'ON PEUT CHOISIR, CEUX QU'ON A CHOISIS ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Le porteur : « Au niveau du profil, switch "Disponible pour aider" : les options d'aide sélectionnées ne s'affichent
 * pas, ni celles disponibles aussi. Or l'utilisateur peut modifier. »
 *
 * MESURÉ : l'interrupteur ne faisait que basculer `availableToHelp`. `helpTypes` — que `PATCH /me/profile` accepte
 * depuis le premier jour, cinq au plus — n'avait aucun champ : un membre qui s'était déclaré « Papiers » à l'inscription
 * ne pouvait ni le revoir ni le changer, et la liste des choix n'était nulle part.
 *
 * Les choix sont ceux que les admins définissent (`GET /help/types`, `profileSelectable`) ; ceux du membre sont
 * cochés. Le bloc n'existe que quand l'interrupteur est allumé : éteint, `helpTypes` n'a pas de sens. Les pastilles
 * sont des boutons à bascule (`aria-pressed`), et la cinquième coche est refusée par `onBasculer` avec son message.
 * Même dessin que les statuts du profil : `#16785E` plein quand choisi, `#F2F5F4` sinon.
 */
export function ChoixAidesProfil({ edition }: { readonly edition: EditionProfil }) {
  if (!edition.aide) return null;
  const choisis = edition.aidesChoix.filter((a) => a.choisi).length;
  return (
    <div data-k01-aides="" style={{ padding: '2px 0 14px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '8px' }}>
        <span style={{ fontSize: '12.5px', fontWeight: 700, flex: 1 }}>Types d’aide que vous proposez</span>
        <span style={{ fontSize: '11.5px', color: '#8A958F' }} data-k01-aides-compte="">
          {String(choisis)} / {String(edition.aidesMax)}
        </span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {edition.aidesChoix.map((a) => (
          <button
            key={a.code}
            type="button"
            aria-pressed={a.choisi}
            onClick={a.onBasculer}
            data-k01-aide-type={a.code}
            style={{
              minHeight: '40px',
              padding: '0 14px',
              borderRadius: '999px',
              border: a.choisi ? '1px solid #16785E' : '1px solid #E6EBE9',
              background: a.choisi ? '#16785E' : '#F2F5F4',
              color: a.choisi ? '#fff' : '#16211D',
              font: 'inherit',
              fontSize: '12.5px',
              fontWeight: 700,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}
          >
            {a.libelle}
          </button>
        ))}
      </div>
      {edition.aidesChoix.length === 0 ? (
        <div style={{ fontSize: '12px', color: '#8A958F' }}>Aucun type d’aide n’est proposé pour le moment.</div>
      ) : null}
    </div>
  );
}
