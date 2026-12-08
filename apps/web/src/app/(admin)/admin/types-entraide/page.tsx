import { ScreenFrames } from '@/screens/frames';
import { BarreAdmin } from '@/components/admin/barre-admin';
import { RailAdmin } from '@/components/admin/rail-admin';
import { ContenuTypesEntraide } from '@/components/admin/ecrans/types-entraide';

/**
 * Les types d'entraide définis par l'équipe. Même châssis que les écrans D-xx
 * (rail, barre haute, zone de contenu), posé à la main : cet écran n'existe pas
 * dans la maquette, il n'est donc pas généré.
 */
export default function Page() {
  return (
    <ScreenFrames
      screen="D07"
      desktop={
        <div style={{ display: 'contents' }}>
          <RailAdmin />
          <main
            id="contenu-admin"
            tabIndex={-1}
            data-admin-main=""
            style={{ flex: '1', minWidth: 0, display: 'flex', flexDirection: 'column', padding: '0 24px 24px 0' }}
          >
            <BarreAdmin />
            <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: '14px', overflow: 'visible' }}>
              <ContenuTypesEntraide />
            </div>
          </main>
        </div>
      }
    />
  );
}
