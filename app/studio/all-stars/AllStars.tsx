"use client";
// Coque des prototypes : bascule entre les trois propositions et les cinq écrans.
import Link from "next/link";
import { useState } from "react";
import type { ASData } from "./data";
import VariantA from "./VariantA";
import VariantB from "./VariantB";
import VariantC from "./VariantC";
import VariantD from "./VariantD";

const NAMES = { a: "A · Crossover Cinematic", b: "B · Urban Roster", c: "C · Shōnen Editorial", d: "D · Character Universe" } as const;
const SCREENS = [["accueil", "Accueil"], ["annuaire", "Annuaire"], ["personnage", "Personnage"], ["fiche", "Fiche"], ["carte", "Carte"]] as const;

export default function AllStars({ variant, data, initial }: { variant: "a" | "b" | "c" | "d"; data: ASData; initial: number }) {
  const [sel, setSel] = useState(initial);
  const V = variant === "b" ? VariantB : variant === "c" ? VariantC : variant === "d" ? VariantD : VariantA;
  const screens = variant === "d" ? [...SCREENS, ["planche", "Planche"] as const] : SCREENS;
  return (
    <div className={`as as-${variant}`}>
      <nav className="as-bar" aria-label="Prototypes All Stars">
        <span className="as-bar__t">All Stars</span>
        <span className="as-bar__v">
          {(["a", "b", "c", "d"] as const).map((k) => (
            <Link key={k} href={`/studio/all-stars?v=${k}&m=${sel}`} aria-current={k === variant ? "page" : undefined} title={NAMES[k]}>{k.toUpperCase()}</Link>
          ))}
        </span>
        <span className="as-bar__s">{screens.map(([id, l]) => <a key={id} href={`#${id}`}>{l}</a>)}</span>
      </nav>
      <V data={data} sel={sel} setSel={setSel} />
    </div>
  );
}
