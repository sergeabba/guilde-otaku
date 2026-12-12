"use client";

// Scène d'aperçu du thème personnel : mêmes calques et mêmes variables que la fiche publique
// (ThemeStage + --mt-*), composée comme un écran de sélection de personnage. Le changement
// de membre rejoue l'entrée pour que la différence d'ambiance se voie immédiatement.
/* eslint-disable @next/next/no-img-element -- portraits du stockage, déjà optimisés. */
import ThemeStage from "../components/theme/ThemeStage";
import { AMBIANCE_LABEL, contrast, type ResolvedTheme } from "../../lib/member-theme";
import { rankLogos, rankRomaji, type Rank } from "../config/ranks";

const SOURCE_LABEL = { manuel: "Couleurs choisies à la main", portrait: "Couleurs tirées du portrait", grade: "Couleur du grade (aucune palette)" } as const;

export default function ThemePreview({ name, rank, rankAccent, portrait, pos, theme, replay }: {
  name: string; rank: string; rankAccent: string; portrait: string | null; pos: string; theme: ResolvedTheme; replay: number;
}) {
  const logo = rankLogos[rank as Rank];
  const ratio = contrast(theme.vars["--mt-text"], theme.vars["--mt-bg"]);
  return (
    <figure className="tm-scene" data-mt-tone={theme.tone} style={{ ...theme.vars, "--tm-rank": rankAccent } as React.CSSProperties} aria-label={`Aperçu du thème de ${name}`}>
      <ThemeStage key={`stage-${replay}`} theme={theme} />
      <div key={`fx-${replay}`} className="tm-scene-in">
        <span className="tm-slab" aria-hidden="true" />
        <span className="tm-slab tm-slab--2" aria-hidden="true" />
        {portrait
          ? <img className="tm-portrait" src={portrait} alt="" style={{ objectPosition: pos }} />
          : <span className="tm-portrait tm-portrait--none">Aucun portrait anime</span>}
        <div className="tm-id">
          <span className="tm-rank">
            {logo && <img src={logo} alt="" width={26} height={26} />}
            <b>{rank}</b>
            <i>{rankRomaji[rank as Rank]}</i>
          </span>
          <strong className="tm-name">{name}</strong>
          <span className="tm-amb">{theme.ambiance ? AMBIANCE_LABEL[theme.ambiance] : "Sans ambiance"}</span>
          <span className="tm-cta">Écouter son thème</span>
        </div>
      </div>
      <figcaption className="tm-scene-cap">
        <span className="tm-swatches" aria-label="Palette">
          {(["primary", "secondary", "accent"] as const).map((k) => <i key={k} style={{ background: theme[k] }} title={theme[k]} />)}
        </span>
        <span>{SOURCE_LABEL[theme.source]}</span>
        <span className={ratio < 4.5 ? "tm-bad" : ""}>Texte {ratio.toFixed(1)}:1</span>
      </figcaption>
    </figure>
  );
}
