/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ A10 MOBILE · LA DESCRIPTION DU RÉSEAU ET LA RECHERCHE DE MEMBRES À INVITER   ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 *
 * Relevé aux deux largeurs sur `/reseaux/nouveau` : le cadre mobile dessine la couverture, le logo, le Nom, la Catégorie,
 * la Visibilité et la liste d'invités, mais PAS la Description du réseau ni le champ « Rechercher par pseudo » : un membre
 * sur téléphone ne pouvait ni décrire son réseau, ni chercher quelqu'un à inviter hors de la courte liste proposée.
 *
 * Deux ajouts, lus des MÊMES données que le cadre d'ordinateur (`descriptionValue`, `onDescriptionChange`,
 * `descriptionMax`, `rechercheValue`, `onRechercheChange`) et stylés comme les champs voisins du cadre mobile :
 *   · la description juste sous le Nom ;
 *   · la recherche par pseudo juste au-dessus de la liste d'invités.
 *
 * Ancrée sur la structure ; sans motif trouvé (cadre d'ordinateur, qui les dessine déjà), elle ne fait rien.
 */

const CHAMP =
  'minHeight: "48px", width: "100%", borderRadius: "14px", border: "1px solid #E6EBE9", background: "#fff", padding: "13px 14px", fontSize: "14px", lineHeight: "1.5", font: "inherit", color: "#16211D", outline: "none", boxSizing: "border-box"';

const DESCRIPTION = `<textarea value={descriptionValue} onChange={onDescriptionChange} placeholder="Partager contacts, statuts juridiques et bons plans pour créer son activité." maxLength={descriptionMax} aria-label="Description du réseau" style={{ ${CHAMP.replace('minHeight: "48px", ', '')}, minHeight: "88px", resize: "vertical" }} />`;

const RECHERCHE = `<input type="search" value={rechercheValue} onChange={onRechercheChange} placeholder="Rechercher par pseudo" aria-label="Rechercher par pseudo" autoComplete="off" style={{ ${CHAMP} }} />`;

export const A10_MOBILE_CHAMPS = {
  screens: ['A10'],
  nom: 'A10_MOBILE_CHAMPS',
  why: 'Le cadre mobile de création de réseau n’avait ni description ni recherche de membres à inviter : ils sont ajoutés, lus des mêmes données que sur ordinateur.',
  provides: ['descriptionValue', 'onDescriptionChange', 'descriptionMax', 'rechercheValue', 'onRechercheChange'],
  apply(jsx) {
    // Le cadre d'ordinateur dessine déjà la description : rien à ajouter.
    if (jsx.includes('Description du réseau') || jsx.includes('descriptionValue')) return { jsx, applied: false };
    let out = jsx;

    // 1. La description, juste après le champ Nom. À ce stade le Nom est encore la ligne dessinée par la maquette
    //    (« Entrepreneurs africains à Lyon ») ; une passe ultérieure en fait un champ — la description le suit.
    const marqueNom = ">Entrepreneurs africains à Lyon</div>";
    const nom = out.indexOf(marqueNom);
    if (nom === -1) return { jsx, applied: false };
    const posNom = nom + marqueNom.length;
    out = `${out.slice(0, posNom)}${DESCRIPTION}${out.slice(posNom)}`;

    // 2. La recherche par pseudo, juste avant la liste d'invités.
    const liste = out.indexOf("{(invitees ?? []).map(");
    if (liste === -1) return { jsx, applied: false };
    const debutListe = out.lastIndexOf("<div", liste);
    if (debutListe === -1) return { jsx, applied: false };
    out = `${out.slice(0, debutListe)}${RECHERCHE}${out.slice(debutListe)}`;

    return { jsx: out, applied: true };
  },
};

export const ADAPTATIONS_RESEAU_MOBILE = [A10_MOBILE_CHAMPS];
