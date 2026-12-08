"use client";
// Coque des propositions D.2 : sommaire, bascule Anime / Réel, choix du membre.
import Link from "next/link";
import { useState } from "react";
import type { ASData } from "../data";
import { FitBox } from "../kit";
import { Databook } from "./Book";
import { CardGravure, CardOnyx } from "./Cards";
import { HomeGalerie, HomeGenerique, HomeVedette } from "./Home";
import { PersoCasting, PersoPouvoir, PersoShowcase } from "./Perso";
import { FaceSwitch, gradeVars, heroName, type Face } from "./parts";

const SCREENS: [string, string, string][] = [
  ["accueil-1", "Accueil 1 · Vedette", "Écran-titre d’événement : le membre de la semaine domine, menu vertical."],
  ["accueil-2", "Accueil 2 · Générique", "Page d’ouverture papier et encre, seul le membre de la semaine en couleur."],
  ["accueil-3", "Accueil 3 · Galerie", "La colonnade de la Guilde : une arche et un hôte par rubrique."],
  ["perso-1", "Personnage 1 · Showcase", "Scène sombre, jauges gravées, pouvoirs mis en scène."],
  ["perso-2", "Personnage 2 · Casting", "Page papier, arche, rosace des capacités, grimoire."],
  ["perso-3", "Personnage 3 · Pouvoir", "La scène du pouvoir choisi devient le décor."],
  ["carte-1", "Carte 1 · Gravure", "Évolution directe de la carte de mage : papier, métal, rosace."],
  ["carte-2", "Carte 2 · Onyx", "Encre, filets de métal, illustration plus large, tranche gravée."],
  ["databook", "Character Databook", "Double page de guide officiel, parcours vertical sur téléphone."],
];

export default function D2({ data, screen, sel: sel0, face: face0, solo }: { data: ASData; screen: string; sel: number; face: Face; solo: boolean }) {
  const [face, setFace] = useState<Face>(face0);
  const [sel, setSel] = useState(sel0);
  const m = data.cast.find((x) => x.id === sel) ?? data.cast[0];
  const p = { data, face, setFace };
  if (solo && screen.startsWith("carte")) {
    const Card = screen === "carte-2" ? CardOnyx : CardGravure;
    return <main className="d2-solo"><Card m={m} data={data} face={face} /></main>;
  }
  const body = (() => {
    switch (screen) {
      case "accueil-1": return <HomeVedette {...p} />;
      case "accueil-2": return <HomeGenerique {...p} />;
      case "accueil-3": return <HomeGalerie {...p} />;
      case "perso-1": return <PersoShowcase m={m} face={face} setFace={setFace} />;
      case "perso-2": return <PersoCasting m={m} face={face} setFace={setFace} />;
      case "perso-3": return <PersoPouvoir m={m} face={face} setFace={setFace} />;
      case "carte-1": case "carte-2": {
        const Card = screen === "carte-2" ? CardOnyx : CardGravure;
        return (
          <section className="d2-cards">
            <header><h1>{SCREENS.find((s) => s[0] === screen)![1]}</h1><FaceSwitch face={face} setFace={setFace} m={m} /></header>
            <div className="d2-cards__main"><FitBox w={1080} h={1350} max={520}><Card m={m} data={data} face={face} /></FitBox>
              <p><Link href={`/studio/all-stars/d2?s=${screen}&m=${m.id}&solo=1${face === "real" ? "&face=real" : ""}`}>Carte seule en 1080 x 1350</Link></p>
            </div>
            <ul className="d2-cards__set">
              {data.cast.map((x) => (
                <li key={x.id}><button type="button" aria-pressed={x.id === m.id} onClick={() => setSel(x.id)} aria-label={`Carte de ${x.name}`}><FitBox w={1080} h={1350} max={200}><Card m={x} data={data} face={face} /></FitBox></button></li>
              ))}
            </ul>
          </section>
        );
      }
      case "databook": return <><div className="d2-bookbar" style={gradeVars(m)}><FaceSwitch face={face} setFace={setFace} m={m} /></div><Databook m={m} data={data} face={face} /></>;
      default: return null;
    }
  })();
  if (body) {
    return (
      <div className="d2" data-screen={screen}>
        {body}
        {screen.startsWith("perso") || screen === "databook" ? (
          <nav className="d2-cast" aria-label="Changer de membre">
            {data.cast.map((x) => <button key={x.id} type="button" aria-pressed={x.id === m.id} onClick={() => { setSel(x.id); scrollTo({ top: 0 }); }}>{heroName(x)}</button>)}
          </nav>
        ) : null}
      </div>
    );
  }
  return (
    <main className="d2-index">
      <h1>All Stars D.2 · Premium Anime Crossover</h1>
      <p>Neuf propositions à valider une par une. Membres réels, données lues sans écriture.</p>
      <ol>
        {SCREENS.map(([id, t, d]) => <li key={id}><Link href={`/studio/all-stars/d2?s=${id}`}><b>{t}</b><span>{d}</span></Link></li>)}
      </ol>
    </main>
  );
}
