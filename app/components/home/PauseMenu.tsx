"use client";

// Prototype H1 « Menu de pause » : l'accueil est une composition, pas une page.
// Plans, du fond vers l'avant : nuit grainée, bande rouge en diagonale, mot géant en contour,
// sceau du grade de l'hôte, silhouette d'écho, personnage détouré (qui chevauche le mot et la
// bande), entrées déstructurées (chacune sa taille, son angle, sa place), bloc date.
// L'entrée choisie fait changer l'hôte : le personnage réagit à la navigation.
// Téléphone : la même scène en pile verticale, entrées pleine largeur au pouce.
import { useState } from "react";
import CoverFx from "../CoverFx";
import type { ExploMember } from "../../../lib/explo-data";
import type { V3Entry } from "../../../lib/home-v3";
import Lame from "../guilde/Lame";
import Sceau from "../guilde/Sceau";
import CercleMagique, { RANK_POINTS } from "../guilde/CercleMagique";
import Ransom from "../Ransom";
import { rankRomaji, type Rank } from "../../config/ranks";
import { useFace } from "../../../lib/face";
import FaceToggle from "../FaceToggle";
import "../../styles/pause-menu.css";

// Entrées sur ordinateur : un escalier irrégulier (retrait en %, taille en rem, angle) dans
// une colonne en flux, si bien qu'aucune entrée ne peut en chevaucher une autre, quel que soit
// leur nombre ou la largeur de l'écran. La première (l'annuaire) est la plus grande.
const INDENT = [4, 22, 0, 28, 10, 26, 0, 18, 8, 30];
const SIZE = [3.0, 2.4, 3.4, 2.3, 2.8, 2.2, 2.6];
const ROT = [-7, -4, -9, -6, -3, -8, -5, -10];
const slot = (i: number): [number, number, number] => [INDENT[i % INDENT.length], i === 0 ? 4.2 : SIZE[(i - 1) % SIZE.length], ROT[i % ROT.length]];

function Host({ m }: { m: ExploMember }) {
  const face = useFace();
  const real = face === "real" && m.real;
  const src = real ? m.real! : m.cut?.src ?? m.anime ?? "";
  const mask = { WebkitMaskImage: `url(${src})`, maskImage: `url(${src})` } as React.CSSProperties;
  return (
    <div className={`pm-host${real || !m.cut ? " is-photo" : ""}`} key={`${m.id}-${face}`}>
      {!real && m.cut && <span className="pm-echo" style={mask} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" decoding="async" fetchPriority="high" style={real ? { objectPosition: m.realPos } : undefined} />
    </div>
  );
}

export default function PauseMenu({ members, entries, date, week, count, ranks }: {
  members: ExploMember[]; entries: V3Entry[]; date: { day: string; num: number; month: string }; week: number; count: number; ranks: number;
}) {
  const byId = new Map(members.map((m) => [m.id, m]));
  const [cur, setCur] = useState(0);
  const e = entries[cur];
  const host = byId.get(e.host)!;
  return (
    <section className="pm" style={{ "--pm-acc": host.accent } as React.CSSProperties} aria-label="Accueil de la Guilde">
      <div className="pm-band" aria-hidden="true" />
      {/* Particules de la saison de l'ancienne couverture (pétales, feuilles, flocons), rétablies. */}
      <span className="pm-fx" aria-hidden="true"><CoverFx /></span>
      <p className="pm-word" aria-hidden="true">Nakama</p>
      {/* Cercle magique du grade de l'hôte (DA v5) : la signature magique derrière le personnage. */}
      <span className="pm-seal pm-circle" aria-hidden="true"><CercleMagique points={RANK_POINTS[host.rank] ?? 6} seed={host.id} /><span className="pm-circle-name">{rankRomaji[host.rank as Rank]}</span></span>
      <Host m={host} />

      {/* Bloc date : repère permanent, toujours au même endroit. */}
      <div className="pm-date">
        <p className="pm-date-num"><span>{date.num}</span><small>{date.month}</small></p>
        <p className="pm-date-day">{date.day}</p>
        <p className="pm-date-hebdo">Hebdo n°{week}<span className="pm-hebdo-sep"> · </span><span className="pm-hebdo-2">{count} nakama · {ranks} grades</span></p>
      </div>
      <Ransom text="Guilde Otaku" as="h1" className="pm-title" />
      <div className="pm-face"><FaceToggle /></div>

      <nav className="pm-menu" aria-label="Entrées de la Guilde">
        <ul>
          {entries.map((x, i) => {
            const [indent, size, rot] = slot(i);
            return (
              <li key={x.id} className={i === cur ? "is-on" : ""} style={{ "--x": `${indent}%`, "--s": `${size}rem`, "--r": `${rot}deg`, "--i": i } as React.CSSProperties}>
                <a href={x.href} onMouseEnter={() => setCur(i)} onFocus={() => setCur(i)} aria-describedby={i === cur ? "pm-why" : undefined}>
                  <Sceau className="pm-item-seal" rubric={x.rubric} tone={i === cur ? "red" : "paper"} size="1.25em" />
                  <Lame tone={i === cur ? "paper" : "ink"} shadow={i === cur ? "red" : "none"} seed={x.id} tilt={0}>{x.label}</Lame>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
      <p id="pm-why" className="pm-why" aria-live="polite"><span>{e.why}</span><b>{host.name}</b></p>
    </section>
  );
}
