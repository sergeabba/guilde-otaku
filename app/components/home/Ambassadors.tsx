"use client";
/* eslint-disable @next/next/no-img-element */
// Ambassadeurs des rubriques : une case de planche par rubrique, aux couleurs du thème
// personnel de son ambassadeur (choisi dans l'administration, jamais attribué d'office).
// Le grade garde sa couleur historique sur l'étiquette.
import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Member } from "../../../data/members";
import type { HomeAmbassador } from "../../../lib/home/feature";
import { objectPosition } from "../../../lib/member-extras";
import { resolveTheme } from "../../../lib/member-theme";
import { navEntry } from "../../config/nav";
import { rankAccents } from "../../config/ranks";
import "../../styles/home-ambassadors.css";

export default function Ambassadors({ list, members }: { list: HomeAmbassador[]; members: Member[] }) {
  const byId = new Map(members.map((m) => [m.id, m]));
  const rows = list.map((a) => ({ a, m: byId.get(a.memberId) })).filter((r): r is { a: HomeAmbassador; m: Member } => !!r.m && !!r.m.animeChar);
  if (!rows.length) return null;
  return (
    <section className="hab tone-dark" aria-labelledby="hab-title" data-gk-motion="reveal">
      <div className="gk-wrap hab-head">
        <h2 id="hab-title" className="gk-display">Les ambassadeurs</h2>
        <p>Chaque rubrique a son visage. Entre par celui qui la porte.</p>
      </div>
      <ul className="gk-wrap hab-list" style={{ "--n": rows.length } as CSSProperties}>
        {rows.map(({ a, m }, i) => {
          const rank = rankAccents[m.rank] ?? "#c9a84c";
          const t = resolveTheme(m.extras?.theme, m.extras?.card?.color ?? rank, m.animeChar, a.palette);
          const nav = navEntry(a.section);
          return (
            <li key={a.section} style={{ ...t.vars, "--i": i, "--hab-rank": rank } as CSSProperties}>
              <Link href={nav.href} className="hab-card" aria-label={`${nav.label}, rubrique portée par ${m.name}`}>
                <span className="hab-art" aria-hidden="true">
                  <img src={m.animeChar} alt="" loading="lazy" decoding="async" style={{ objectPosition: objectPosition(m.extras?.animeFocus, "50% 18%") }} />
                </span>
                <span className="hab-sec">
                  <small>{nav.jp}</small>
                  <b>{nav.label}</b>
                </span>
                <span className="hab-who">
                  <i>{m.rank}</i>
                  <strong>{m.name}</strong>
                  {a.line && <em>{a.line}</em>}
                </span>
                <ArrowUpRight className="hab-go" size={20} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
