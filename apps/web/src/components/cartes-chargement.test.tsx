import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CartesChargement } from './cartes-chargement';
import { EtatVide } from './etat-vide';

describe('cartes de chargement', () => {
  it('rend des cartes pour une liste et garde le libellé pour les lecteurs d’écran', () => {
    const html = renderToStaticMarkup(<CartesChargement libelle="Chargement du fil…" forme="carte" />);
    expect(html).toContain('data-cartes-chargement="carte"');
    expect(html).toContain('role="status"');
    expect(html).toContain('Chargement du fil…');
    expect((html.match(/voile-carte/g) ?? []).length).toBe(2);
  });

  it('respecte le nombre demandé pour chaque forme', () => {
    expect((renderToStaticMarkup(<CartesChargement forme="ligne" />).match(/voile-carte/g) ?? []).length).toBe(3);
    expect((renderToStaticMarkup(<CartesChargement forme="ligne" nombre={5} />).match(/voile-carte/g) ?? []).length).toBe(5);
    expect((renderToStaticMarkup(<CartesChargement forme="fiche" />).match(/voile-carte/g) ?? []).length).toBe(1);
  });
});

describe('EtatVide — un « Chargement… » n’est pas un état vide', () => {
  it('affiche des cartes de chargement, pas une phrase seule', () => {
    const html = renderToStaticMarkup(<EtatVide texte="Chargement du fil…" />);
    expect(html).toContain('data-cartes-chargement');
    expect(html).not.toContain('data-etat-vide');
    expect(html).toContain('Chargement du fil…');
  });

  it('choisit la forme selon ce qui charge', () => {
    expect(renderToStaticMarkup(<EtatVide texte="Chargement de vos contacts…" />)).toContain('data-cartes-chargement="ligne"');
    expect(renderToStaticMarkup(<EtatVide texte="Chargement de la fiche…" />)).toContain('data-cartes-chargement="fiche"');
    expect(renderToStaticMarkup(<EtatVide texte="Chargement de la publication…" />)).toContain('data-cartes-chargement="carte"');
  });

  it('garde la phrase simple pour un vrai état vide', () => {
    const html = renderToStaticMarkup(<EtatVide texte="Aucune publication dans ce réseau." />);
    expect(html).toContain('data-etat-vide');
    expect(html).not.toContain('data-cartes-chargement');
  });
});
