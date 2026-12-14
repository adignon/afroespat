// GÉNÉRÉ depuis docs/template/01 Accès et Onboarding.dc.html, section O03, cadre 1440 px.
// Ne pas modifier à la main : relancer `node tools/generate-screens.mjs`.
//
// Les styles en ligne sont ceux de la maquette, à l'identique. Le conteneur
// extérieur, lui, est fluide : la maquette le fige à 1440 px, ce qui ne
// serait pas responsive.
import { Fragment } from 'react';
import type { OnboardingVals } from '../onboarding/data';

export function O03Desktop(props: OnboardingVals) {
  const { busy, goals, onBack, onContinue, seg3 } = props;

  return (
    <>

      <main style={{ display: "contents" }}>

      <div style={{ padding: "24px 40px 0", display: "flex", alignItems: "center", gap: "20px" }}>
        <button type="button" onClick={onBack} aria-label="Retour" style={{ border: "none", padding: "0", font: "inherit", color: "inherit", cursor: "pointer", textAlign: "inherit", width: "44px", height: "44px", borderRadius: "999px", background: "#EEF2F0", display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#16211D" strokeWidth="2" strokeLinecap="round"><path d="m15 18-6-6 6-6" /></svg></button>
        <div style={{ flex: "1", display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: "6px" }}>{(seg3 ?? []).map((s, sIndex) => (
<Fragment key={sIndex}><span style={{ height: "6px", borderRadius: "999px", background: s }}></span></Fragment>
))}</div>
        <span style={{ fontSize: "13px", fontWeight: "700", color: "#5D6B66" }}>3/6</span>
      </div>
      <div style={{ flex: "1", display: "flex", justifyContent: "center", paddingTop: "52px" }}>
        <div style={{ width: "640px" }}>
          <h1 style={{ margin: "0", fontSize: "29px", fontWeight: "800", letterSpacing: "-0.9px" }}>Quel est votre objectif ?</h1>
          <p style={{ margin: "8px 0 0", fontSize: "15px", color: "#5D6B66", lineHeight: "1.55" }}>Un parcours découpe votre projet en étapes, avec les guides et les membres qui les ont franchies.</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "26px" }}>
            {(goals ?? []).map((g, gIndex) => (
<Fragment key={gIndex}><button type="button" onClick={g.onPick} aria-pressed={g.on} style={{ padding: "18px", borderRadius: "18px", background: g.bg, border: g.bd, display: "flex", flexDirection: "column", gap: "12px", fontFamily: "inherit", color: "inherit", cursor: "pointer", textAlign: "left", width: "100%" }}>
                <span style={{ width: "44px", height: "44px", borderRadius: "14px", background: g.iconBg, color: "#0F5C48", display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={g.icon} /></svg></span>
                <span><span style={{ display: "block", fontSize: "15.5px", fontWeight: "700", letterSpacing: "-0.2px" }}>{g.title}</span><span style={{ display: "block", fontSize: "12.5px", color: "#5D6B66", marginTop: "2px" }}>{g.steps}</span></span>
              </button></Fragment>
))}
          </div>
          <button style={{ width: "100%", height: "52px", marginTop: "28px", borderRadius: "14px", background: "#16785E", color: "#fff", border: "none", font: "inherit", fontSize: "15px", fontWeight: "700" }} onClick={onContinue} disabled={busy}>Continuer</button>
          <div style={{ textAlign: "center", marginTop: "14px" }}><a href="/bienvenue/profil" style={{ fontSize: "13px", fontWeight: "700", color: "#5D6B66" }}>Passer cette étape</a></div>
        </div>
      </div>
    
      </main>
    </>
  );
}
