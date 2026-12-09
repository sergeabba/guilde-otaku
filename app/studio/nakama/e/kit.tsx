"use client";
// Pièces communes de la direction E : visage d'un lauréat (détourage si la distribution en a
// un, sinon portrait recadré), carte Gravure D.3 mise à l'échelle.
import type { CSSProperties } from "react";
import type { NCData } from "../data";
import { Cut, Pic, type Face } from "../parts";
import { CardGravure3 } from "../../all-stars/d3/Card";
import type { ASMember } from "../../all-stars/data";

/** Membre de la distribution complète (détourage, matière), s'il en fait partie. */
export const castOf = (data: NCData, id: number) => data.cast.find((m) => m.id === id) ?? null;

export const hasWhole = (m: ASMember | null) => !!m?.cut && m.cut.box[1] > 1;

/** Visage d'un membre : détourage pour la face anime quand il existe, sinon portrait. */
export function Who({ data, id, face, className = "", eager = false, cutOk = true }: { data: NCData; id: number; face: Face; className?: string; eager?: boolean; cutOk?: boolean }) {
  const c = castOf(data, id);
  if (c && cutOk && face === "anime" && c.cut) return <Cut m={c} face="anime" className={className} eager={eager} />;
  const n = data.names[id];
  if (!n) return null;
  return <Pic m={{ ...n, animeZoom: c?.animeZoom, realZoom: c?.realZoom }} face={face} className={className} eager={eager} />;
}

/** Carte Gravure D.3 (1080 x 1350) réduite par la variable CSS --k (réglée par écran et par
 *  largeur), sans perte de détail. */
export function ScaledCard({ m, data, face = "both", className = "", style }: { m: ASMember; data: NCData; face?: "anime" | "real" | "both"; className?: string; style?: CSSProperties }) {
  return (
    <div className={`e-card ${className}`} style={style}>
      <div className="e-card__in"><CardGravure3 m={m} data={data} face={face} /></div>
    </div>
  );
}
