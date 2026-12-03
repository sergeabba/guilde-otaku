// Planche de spécimens de la DA v5 « La Guilde des mages » : chaque règle de DESIGN.md montrée
// avec les vrais composants et de vrais membres (aucune donnée inventée). Page d'atelier, hors
// navigation et non indexée. Rendu serveur, sauf les cartes (composant client).
import type { Metadata } from "next";
import { getPublicMembers } from "../../lib/members-server";
import { cutoutFor } from "../../lib/cutout";
import { rankAccents, rankRomaji } from "../config/ranks";
import Lame from "../components/guilde/Lame";
import Sceau from "../components/guilde/Sceau";
import Phylactere from "../components/guilde/Phylactere";
import CercleMagique, { RANK_POINTS } from "../components/guilde/CercleMagique";
import { RANK_GLYPHS, RUBRIC_GLYPHS } from "../components/guilde/glyphs";
import SpecimenCards from "./SpecimenCards";
import "./specimens.css";

export const metadata: Metadata = { title: "Spécimens · Guilde Otaku", robots: { index: false, follow: false } };

const RANKS = ["Fondateur", "Monarque", "Ex Monarque", "Ordre Céleste", "New G dorée", "Futurs Espoirs", "Vieux Briscard", "Fantôme", "Revenant"] as const;
const TIER: Record<string, string> = { Fondateur: "or", Monarque: "or", "Ex Monarque": "or", "Ordre Céleste": "astre", Revenant: "astre", "Fantôme": "brume" };
const RUBRICS: [string, string, string][] = [
  ["accueil", "Accueil", "menu de pause chaleureux"], ["membres", "Annuaire", "salle des membres"], ["teams", "Teams", "jour de match"],
  ["wanted", "Wanted", "tableau des primes"], ["birthdays", "Anniversaires", "fête de guilde"], ["bibliotheque", "Bibliothèque", "grimoires et magazine"],
  ["cinema", "Cinéma", "salle obscure"], ["film-semaine", "Film de la semaine", "avant-première"], ["calendrier", "Calendrier", "grille de diffusion"],
  ["jeux", "Jeux", "salle d'arcade"], ["atelier", "Futilités", "atelier"], ["bons-plans", "Bons Plans", "tableau d'annonces"],
];
const PALETTE: [string, string, string][] = [
  ["Nuit", "#0b0a12", "fond sombre"], ["Encre", "#0d0c10", "traits, lames"], ["Papier", "#f2eadb", "fond clair"], ["Papier chaud", "#fff8ea", "cartes de mage"],
  ["Rouge", "#c8102e", "énergie, alerte"], ["Or", "#e9c46a", "filet, prestige"], ["Or de cadre", "#b88a1e", "tenue or"],
  ["Braise", "#ff7a3d", "fête, chaleur"], ["Ambre", "#f5b544", "lumière"], ["Lanterne", "#ffe1a3", "halo de cérémonie"],
];

export default async function SpecimensPage() {
  const members = await getPublicMembers();
  // Un membre réel par tenue de carte (le premier de chaque grade représentatif), plus un sans détourage.
  const pick = (rank: string) => members.find((m) => m.rank === rank);
  const chosen = [pick("Fondateur"), pick("Ordre Céleste"), pick("Fantôme"), pick("New G dorée"), members.find((m) => !cutoutFor(m.animeChar))].filter((m, i, a): m is NonNullable<typeof m> => !!m && a.findIndex((x) => x?.id === m.id) === i);
  const cuts = Object.fromEntries(chosen.flatMap((m) => { const c = cutoutFor(m.animeChar); return c ? [[m.id, { src: c.src, w: c.w, h: c.h }]] : []; }));

  return (
    <main className="gk-page sp">
      <header className="sp-head">
        <p className="sp-kicker">Bible artistique · DA v5</p>
        <h1 className="sp-title">La Guilde des mages</h1>
        <p className="sp-lede">Persona pour l&apos;aplomb, Fairy Tail pour la chaleur, Metaphor pour le prestige, Apple pour la fluidité. Règles complètes : <code>DESIGN.md</code>.</p>
      </header>

      <section className="sp-sec" aria-labelledby="sp-sig">
        <h2 id="sp-sig" className="sp-h2"><span>01</span> Signatures</h2>
        <div className="sp-sigs">
          <figure className="sp-fig"><div className="sp-stage is-ink"><Lame tone="paper" shadow="red" seed="specimen" tilt={-4}>Entrer dans la guilde</Lame></div><figcaption><b>Lame</b> énergie Persona : titres, entrées, boutons forts.</figcaption></figure>
          <figure className="sp-fig"><div className="sp-stage is-circle" style={{ "--rk": rankAccents["Ordre Céleste"] } as React.CSSProperties}><CercleMagique points={7} seed={3} className="sp-circle" /></div><figcaption><b>Cercle magique</b> sous un personnage ou une cérémonie ; branches selon le grade.</figcaption></figure>
          <figure className="sp-fig"><div className="sp-stage is-paper"><svg className="sp-mark" viewBox="0 0 100 100" aria-hidden="true" style={{ color: rankAccents["New G dorée"] }}><g fill="currentColor">{RANK_GLYPHS["New G dorée"]}</g></svg></div><figcaption><b>Marque de guilde</b> le grade porté comme un tatouage de mage.</figcaption></figure>
          <figure className="sp-fig"><div className="sp-stage is-ink"><Sceau rank="Fondateur" text={rankRomaji.Fondateur} tone="gold" size={120} /></div><figcaption><b>Sceau</b> opaque, un seul par écran : cérémonies, distinctions.</figcaption></figure>
          <figure className="sp-fig"><div className="sp-stage is-paper"><Phylactere tone="gold">Ballon d&apos;or</Phylactere></div><figcaption><b>Phylactère</b> titres d&apos;honneur.</figcaption></figure>
        </div>
      </section>

      <section className="sp-sec" aria-labelledby="sp-type">
        <h2 id="sp-type" className="sp-h2"><span>02</span> Typographie</h2>
        <ul className="sp-type">
          <li><span className="sp-type-role">Affiche</span><span className="sp-t-affiche">Appel de la guilde</span></li>
          <li><span className="sp-type-role">Impact</span><span className="sp-t-impact">XXI · 2020</span></li>
          <li><span className="sp-type-role">Prestige</span><span className="sp-t-prestige">Sōsetsusha</span></li>
          <li><span className="sp-type-role">Récit</span><span className="sp-t-recit">La porte de la guilde ne se ferme jamais tout à fait.</span></li>
          <li><span className="sp-type-role">Lecture</span><span className="sp-t-lecture">Texte courant, descriptions et formulaires, interligne 1,5.</span></li>
          <li><span className="sp-type-role">Main</span><span className="sp-t-main">Joyeux anniversaire !</span></li>
        </ul>
      </section>

      <section className="sp-sec" aria-labelledby="sp-pal">
        <h2 id="sp-pal" className="sp-h2"><span>03</span> Palettes</h2>
        <ul className="sp-swatches">
          {PALETTE.map(([name, hex, use]) => <li key={hex}><span className="sp-sw" style={{ background: hex }} /><b>{name}</b><code>{hex}</code><small>{use}</small></li>)}
        </ul>
        <h3 className="sp-h3">Couleurs historiques des grades</h3>
        <ul className="sp-ranks">
          {RANKS.map((r) => (
            <li key={r} style={{ "--rk": rankAccents[r] } as React.CSSProperties}>
              <span className="sp-rank-circle"><CercleMagique points={RANK_POINTS[r]} seed={r.length} /></span>
              <svg className="sp-rank-mark" viewBox="0 0 100 100" aria-hidden="true"><g fill="currentColor">{RANK_GLYPHS[r]}</g></svg>
              <b>{r}</b><small>{rankRomaji[r]} · tenue {TIER[r] ?? "mage"} · {RANK_POINTS[r]} branches</small><code>{rankAccents[r]}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="sp-sec" aria-labelledby="sp-cards">
        <h2 id="sp-cards" className="sp-h2"><span>04</span> Cartes de mage</h2>
        <p className="sp-note">Vrais membres, une tenue par carte. Le numéro vit dans la bande, jamais sur le visage. Survol ou focus : la carte se lève et son cercle tourne.</p>
        <SpecimenCards members={chosen} cuts={cuts} />
      </section>

      <section className="sp-sec" aria-labelledby="sp-rub">
        <h2 id="sp-rub" className="sp-h2"><span>05</span> Rubriques</h2>
        <ul className="sp-rubrics">
          {RUBRICS.map(([id, name, mood]) => (
            <li key={id}><svg viewBox="0 0 100 100" aria-hidden="true" style={{ "--sc-bg": "var(--sp-tile)" } as React.CSSProperties}><g fill="currentColor">{RUBRIC_GLYPHS[id]}</g></svg><b>{name}</b><small>{mood}</small></li>
          ))}
        </ul>
      </section>

      <section className="sp-sec" aria-labelledby="sp-no">
        <h2 id="sp-no" className="sp-h2"><span>06</span> Interdits</h2>
        <ul className="sp-donts">
          <li>Grand sceau transparent répété derrière les titres.</li>
          <li>Grille de cartes identiques pour un contenu qui n&apos;est pas une collection.</li>
          <li>Dégradé décoratif, halo flou, voile posé sur une image pour lire un texte.</li>
          <li>Numéro, badge ou particule sur un visage.</li>
          <li>Particules ou formes abstraites à la place d&apos;une vraie composition de pouvoir.</li>
          <li>Écriture japonaise affichée, donnée inventée, image reprise d&apos;une œuvre.</li>
        </ul>
      </section>
    </main>
  );
}
