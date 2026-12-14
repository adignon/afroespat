// GÉNÉRÉ depuis docs/template/08 Compte.dc.html, section K07, cadre 390 px.
// Ne pas modifier à la main : relancer `node tools/generate-screens.mjs`.
//
// Les styles en ligne sont ceux de la maquette, à l'identique. Le conteneur
// extérieur, lui, est fluide : la maquette le fige à 390 px, ce qui ne
// serait pas responsive.
import Link from 'next/link';
import { ReglageEmail } from '@/components/reglage-email';
import { ReglagePush } from '@/components/reglage-push';
import { ReglageHeuresCalmes } from '@/components/reglage-calme';
import { ReglageResume } from '@/components/reglage-calme';
import { CategoriesNotificationsMobile } from '@/components/categories-notifications-mobile';
import { NavCompteMobile } from '@/components/compte/nav-compte-mobile';
import { BoutonMenuMobile } from '@/components/navigation/tiroir-menu-mobile';
import type { K07Data } from '../compte/data';

export function K07Mobile(props: K07Data) {
  const { categories, notificationsOccupe, prefs } = props;

  return (
    <>

      <main style={{ display: "contents" }}>
<div style={{ padding: "calc(env(safe-area-inset-top, 0px) + 16px) 16px 0", display: "flex", alignItems: "center", gap: "8px", flexShrink: "0" }}><BoutonMenuMobile /><h1 style={{ margin: "0", fontSize: "21px", fontWeight: "800", letterSpacing: "-0.6px", flex: "1" }}>Notifications</h1></div><NavCompteMobile /><div style={{ flexGrow: "1", overflow: "visible", padding: "12px 16px", display: "flex", flexDirection: "column", gap: "12px" }}><CategoriesNotificationsMobile categories={categories} occupe={notificationsOccupe} /><div style={{ background: "#fff", border: "1px solid #E6EBE9", borderRadius: "22px", padding: "0 14px", flexShrink: "0" }}><ReglageHeuresCalmes debut={prefs.calmeDebut} fin={prefs.calmeFin} /><ReglageResume /></div><ReglageEmail variante="carte" /><ReglagePush /></div><div data-barre-onglets="" style={{ position: "sticky", flexShrink: "0", bottom: "0", zIndex: 10, background: "#fff", borderTop: "1px solid #E6EBE9", padding: "6px 8px calc(env(safe-area-inset-bottom, 0px) + 24px)", display: "grid", gridTemplateColumns: "repeat(5,1fr)" }}><a href="/accueil" style={{ textDecoration: "none", cursor: "pointer", height: "54px", borderRadius: "14px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", fontSize: "10px", fontWeight: "700", color: "#8A958F", background: "transparent" }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 11 12 4l8 7v9H4z" /></svg>Accueil</a><a href="/parcours" style={{ textDecoration: "none", cursor: "pointer", height: "54px", borderRadius: "14px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", fontSize: "10px", fontWeight: "700", color: "#8A958F", background: "transparent" }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 5h6a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h10" /></svg>Parcours</a><a href="/entraide" style={{ textDecoration: "none", cursor: "pointer", height: "54px", borderRadius: "14px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", fontSize: "10px", fontWeight: "700", color: "#8A958F", background: "transparent" }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" /></svg>Entraide</a><a href="/services/emploi" style={{ textDecoration: "none", cursor: "pointer", height: "54px", borderRadius: "14px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", fontSize: "10px", fontWeight: "700", color: "#8A958F", background: "transparent" }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20V8l8-4 8 4v12" /></svg>Services</a><Link href="/compte" style={{ height: "54px", borderRadius: "14px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4px", fontSize: "10px", fontWeight: "700", color: "#0F5C48", background: "#E3F0EB", textDecoration: "none", cursor: "pointer" }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21a7 7 0 0 1 14 0" /></svg>Compte</Link></div>
      </main>
    </>
  );
}
