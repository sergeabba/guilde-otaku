"use client";
// Coque ALL STARS D.3 (consolidation) : accueil, personnage, carte, planche des cartes,
// databook. Une seule composition par écran, à valider ; membres réels lus sans écriture.
import Link from "next/link";
import { useState } from "react";
import type { ASData } from "../data";
import { FitBox } from "../kit";
import { FaceSwitch, heroName } from "../d2/parts";
import { Databook } from "./Book";
import { CardGravure3 } from "./Card";
import { HomeCrossover } from "./Home";
import { PersoShowcase } from "./Perso";
import { lookVars, type CardFace, type Face } from "./look";

const SCREENS: [string, string, string][] = [
  ["accueil", "Accueil · Crossover", "Vedette et Galerie réunies : le membre de la semaine, les rubriques illustrées dans la scène."],
  ["perso", "Personnage · Showcase", "Composition asymétrique, identité du grade, pouvoirs en commandes."],
  ["carte", "Carte · Gravure", "Une édition par grade, distinctions réelles, Anime, Réel ou les deux."],
  ["cartes", "Planche des cartes", "Tous les grades, avec et sans détourage, noms longs, logos blancs."],
  ["databook", "Character Databook", "Double page éditoriale, lecture verticale sur téléphone."],
];

function CardFaceSwitch({ face, set }: { face: CardFace; set: (f: CardFace) => void }) {
  return (
    <div className="d2-face" role="group" aria-label="Portraits de la carte">
      {(["anime", "real", "both"] as const).map((f) => (
        <button key={f} type="button" aria-pressed={face === f} onClick={() => set(f)}>{f === "anime" ? "Anime" : f === "real" ? "Réel" : "Les deux"}</button>
      ))}
    </div>
  );
}

export default function D3({ data, screen, sel: sel0, face: face0, cface: cface0, solo }: { data: ASData; screen: string; sel: number; face: Face; cface: CardFace; solo: boolean }) {
  const [face, setFace] = useState<Face>(face0);
  const [cface, setCface] = useState<CardFace>(cface0);
  const [sel, setSel] = useState(sel0);
  const m = data.cast.find((x) => x.id === sel) ?? data.cast[0];
  if (solo && screen === "carte") return <main className="d2-solo"><CardGravure3 m={m} data={data} face={cface} /></main>;

  const cast = (
    <nav className="d2-cast" aria-label="Changer de membre">
      {data.cast.map((x) => <button key={x.id} type="button" aria-pressed={x.id === m.id} onClick={() => { setSel(x.id); scrollTo({ top: 0 }); }}>{heroName(x)}<small>{x.rank}</small></button>)}
    </nav>
  );

  switch (screen) {
    case "accueil":
      return <div className="d2 d3" data-screen={screen}><HomeCrossover data={data} face={face} setFace={setFace} /></div>;
    case "perso":
      return <div className="d2 d3" data-screen={screen}><PersoShowcase m={m} face={face} setFace={setFace} />{cast}</div>;
    case "databook":
      return (
        <div className="d2 d3" data-screen={screen}>
          <div className="b3-bar" style={lookVars(m)}><Link className="d2-back" href="/studio/all-stars/d3">Toutes les propositions</Link><FaceSwitch face={face} setFace={setFace} m={m} /></div>
          <Databook m={m} data={data} face={face} />
          {cast}
        </div>
      );
    case "carte":
      return (
        <div className="d2 d3" data-screen={screen}>
          <section className="c3-one">
            <header><Link className="d2-back" href="/studio/all-stars/d3">Toutes les propositions</Link><CardFaceSwitch face={cface} set={setCface} /></header>
            <div className="c3-one__card"><FitBox w={1080} h={1350} max={560}><CardGravure3 m={m} data={data} face={cface} /></FitBox></div>
            <p><Link href={`/studio/all-stars/d3?s=carte&m=${m.id}&solo=1&cface=${cface}`}>Carte seule en 1080 x 1350</Link></p>
          </section>
          {cast}
        </div>
      );
    case "cartes":
      return (
        <div className="d2 d3" data-screen={screen}>
          <section className="c3-set">
            <header><h1>Gravure · toutes les éditions</h1><CardFaceSwitch face={cface} set={setCface} /></header>
            <ul>
              {data.cast.map((x) => (
                <li key={x.id}><Link href={`/studio/all-stars/d3?s=carte&m=${x.id}&cface=${cface}`} aria-label={`Carte de ${x.name}`}><FitBox w={1080} h={1350} max={340}><CardGravure3 m={x} data={data} face={cface} /></FitBox></Link><span>{x.rank}</span></li>
              ))}
            </ul>
          </section>
        </div>
      );
    default:
      return (
        <main className="d2-index">
          <h1>All Stars D.3 · consolidation</h1>
          <p>Les compositions retenues, améliorées. Membres réels, données lues sans écriture.</p>
          <ol>{SCREENS.map(([id, t, d]) => <li key={id}><Link href={`/studio/all-stars/d3?s=${id}`}><b>{t}</b><span>{d}</span></Link></li>)}</ol>
        </main>
      );
  }
}
