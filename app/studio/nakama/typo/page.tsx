import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { isPublicProduction } from "../../all-stars/gate";
import { allStarsData } from "../../all-stars/data";
import { RUBRICS, ANNUAIRE } from "../rubrics";
import "../fonts.css";
import "./typo.css";

export const metadata: Metadata = { title: "Nakama · typographies et palettes | Guilde Otaku", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Associations comparées : titre expressif, chiffres techniques, lecture confortable. */
const PAIRS = [
  { id: "a", dir: "A Crossover Core", t: "NC Bricolage", tw: 800, ts: "80%", n: "NC Space Grotesk", b: "NC Manrope", case: "none", note: "Titre grotesque à largeur variable, casse mixte. Chiffres réguliers. Lecture très neutre." },
  { id: "b", dir: "B Arcade Burst", t: "NC Unbounded", tw: 900, ts: "100%", n: "NC Chakra Petch", b: "NC Sora", case: "none", note: "Titre très large et rond, énergie pop. Chiffres anguleux. Lecture géométrique." },
  { id: "c", dir: "C Anime Festival", t: "NC Syne", tw: 800, ts: "100%", n: "NC Syne", b: "NC Familjen", case: "none", note: "Titre d'affiche éditorial, très large à 800. Lecture grotesque chaleureuse." },
  { id: "d", dir: "D Battle Network", t: "NC Anybody", tw: 800, ts: "62%", n: "NC Tomorrow", b: "NC Jakarta", case: "uppercase", note: "Titre condensé variable en capitales (seule direction qui le fait). Chiffres techniques. Lecture moderne." },
  { id: "e", dir: "Variante écartée", t: "NC Big Shoulders", tw: 800, ts: "100%", n: "NC Rajdhani", b: "NC Urbanist", case: "uppercase", note: "Trop proche de l'ancienne direction (condensé, capitales partout) : écartée." },
  { id: "f", dir: "Variante écartée", t: "NC Oxanium", tw: 700, ts: "100%", n: "NC Oxanium", b: "NC Manrope", case: "none", note: "Chiffres et titres très « science-fiction », trop froids pour un club d'amis : écartée." },
];

export default async function TypoPage() {
  if (isPublicProduction()) notFound();
  const d = await allStarsData();
  const m = d.cast.find((x) => x.id === d.star) ?? d.cast[0];
  const rub = [ANNUAIRE, ...RUBRICS];
  return (
    <main className="nt">
      <h1>Typographies et palettes · Nakama Crossover</h1>
      <p className="nt-intro">Même contenu réel ({m.name}) composé avec chaque association. Polices auto-hébergées, licence SIL OFL (fichiers et licences dans <code>public/fonts/nakama/</code>).</p>
      <section className="nt-pairs">
        {PAIRS.map((p) => (
          <article key={p.id} style={{ ["--t" as string]: `'${p.t}'`, ["--n" as string]: `'${p.n}'`, ["--b" as string]: `'${p.b}'` } as CSSProperties}>
            <header><b>{p.dir}</b><span>{p.t} · {p.n} · {p.b}</span></header>
            <h2 style={{ fontWeight: p.tw, fontStretch: p.ts, textTransform: p.case as CSSProperties["textTransform"] }}>{m.name.replace(/-/g, "-\u2060")}</h2>
            {m.special && <h3 style={{ fontWeight: p.tw, fontStretch: p.ts }}>{m.special.name}</h3>}
            {m.stats && <p className="nt-num">{m.stats.force} <small>Force</small> {m.stats.vitesse} <small>Vitesse</small> {m.stats.technique} <small>Technique</small> · N° {String(m.no).padStart(3, "0")}</p>}
            <p className="nt-body">{m.bio || m.lede}</p>
            <p className="nt-note">{p.note}</p>
          </article>
        ))}
      </section>
      <h2 className="nt-h">Une ambiance par rubrique</h2>
      <p className="nt-intro">Couleurs de rubrique, distinctes des couleurs de grade (qui restent celles d&apos;aujourd&apos;hui). L&apos;or n&apos;apparaît que pour les Monarques et les Awards.</p>
      <ul className="nt-pal">
        {rub.map((r) => (
          <li key={r.id}>
            <div className="nt-pal__sw" style={{ background: r.paper }}>
              <span style={{ background: r.c1 }} /><span style={{ background: r.c2 }} /><span style={{ background: r.c3 }} /><span style={{ background: r.ink }} />
            </div>
            <b>{r.label}</b><code>{r.c1} · {r.c2} · {r.c3}</code>
          </li>
        ))}
      </ul>
    </main>
  );
}
