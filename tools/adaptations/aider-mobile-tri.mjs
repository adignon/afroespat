/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ H04 MOBILE · LE TRI « ÉCHÉANCE / RÉCENTES » DE LA LISTE « VOUS POUVEZ AIDER » ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Relevé aux deux largeurs sur `/entraide/aider` : sur ordinateur, deux pastilles de tri (« Échéance », « Récentes »)
 * reclassent la liste (adaptation `H04_TRI`) ; le cadre mobile ne les dessine pas, un membre sur téléphone ne pouvait donc
 * pas trier. La rangée est posée sur mobile aussi, lue de la MÊME donnée (`tris`) et stylée comme celle d'ordinateur.
 *
 * Ancrée sur la structure : le conteneur de la liste (celui qui porte `vide`, la phrase « aucune demande »). Sans ce
 * motif (cadre d'ordinateur, qui a déjà la rangée), l'adaptation ne fait rien.
 */

const ENTREE = '{vide ? (<><div data-entraide-vide=""';

const RANGEE =
  '{(tris ?? []).length > 0 ? (<div style={{ display: "flex", gap: "6px", flexWrap: "wrap", flexShrink: "0" }}>{(tris ?? []).map((t) => (<button type="button" key={t.cle} onClick={t.onChoisir} aria-pressed={t.actif} style={{ font: "inherit", padding: "8px 13px", borderRadius: "999px", fontSize: "12.5px", fontWeight: "700", whiteSpace: "nowrap", cursor: "pointer", backgroundColor: t.fond, color: t.texte, border: `1px solid ${t.bord}` }}>{t.libelle}</button>))}</div>) : null}';

export const H04_TRI_MOBILE = {
  screens: ['H04'],
  nom: 'H04_TRI_MOBILE',
  why: 'Le cadre mobile de « Vous pouvez aider » ne dessinait pas le tri « Échéance / Récentes » : la rangée est posée aussi sur téléphone, lue de la même donnée.',
  provides: ['tris'],
  apply(jsx) {
    if (jsx.includes('(tris ?? []).length > 0')) return { jsx, applied: false };
    const i = jsx.indexOf(ENTREE);
    if (i === -1) return { jsx, applied: false };
    return { jsx: `${jsx.slice(0, i)}${RANGEE}${jsx.slice(i)}`, applied: true };
  },
};

export const ADAPTATIONS_AIDER_MOBILE = [H04_TRI_MOBILE];
