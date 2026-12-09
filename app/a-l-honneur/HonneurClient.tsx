"use client";
/* eslint-disable @next/next/no-img-element */
// Archives des Otaku mis à l'honneur : la semaine en cours, puis les semaines passées.
import Link from "next/link";
import type { CSSProperties } from "react";
import type { Member } from "../../data/members";
import type { Spotlight } from "../../lib/home/events";
import { objectPosition } from "../../lib/member-extras";
import GuildeHeader from "../components/GuildeHeader";
import { SpotlightBlock } from "../components/home/HomeFeature";
import { rankAccents } from "../config/ranks";
import "../styles/home-event.css";
import "./honneur.css";

const fmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });
const d = (s: string) => fmt.format(new Date(`${s}T12:00:00Z`));
const REASON: Record<Spotlight["reason"], string> = { programme: "Programmé", anniversaire: "Anniversaire", tirage: "Otaku de la semaine" };

export default function HonneurClient({ members, current, past }: { members: Member[]; current: Spotlight | null; past: Spotlight[] }) {
  const byId = new Map(members.map((m) => [m.id, m]));
  const cur = current ? byId.get(current.memberId) : undefined;
  return (
    <div className="gk-page tone-dark">
      <GuildeHeader activePage="membres" />
      <main className="ho">
        <header className="gk-wrap ho-head">
          <p className="gk-chapter"><b>Hōmare</b><span>Les Otaku de la semaine</span></p>
          <h1 className="gk-display ho-title">À l&apos;honneur</h1>
          <p className="ho-lede">Chaque semaine, un Otaku prend la une de l&apos;accueil : un anniversaire, un choix de l&apos;administration, ou à défaut un membre de la Guilde désigné pour la semaine.</p>
        </header>
        {current && cur && <SpotlightBlock s={current} member={cur} archiveLink={false} />}
        {past.length === 0 && <p className="gk-wrap ho-empty">Les semaines suivantes s&apos;ajouteront ici au fil des mises à l&apos;honneur.</p>}
        {past.length > 0 && (
          <section className="gk-wrap ho-past" aria-labelledby="ho-past-title">
            <h2 id="ho-past-title" className="gk-display gk-h3">Les semaines passées</h2>
            <ol className="ho-grid">
              {past.map((s) => {
                const m = byId.get(s.memberId);
                if (!m) return null;
                const pos = objectPosition(m.extras?.animeFocus, "50% 18%");
                return (
                  <li key={`${s.memberId}-${s.startsOn}`} style={{ "--acc": m.extras?.card?.color ?? rankAccents[m.rank] ?? "#c9a84c" } as CSSProperties}>
                    <Link href={`/membres/${m.id}`}>
                      <span className="ho-img">{(m.animeChar || m.photo) && <img src={m.animeChar || m.photo} alt="" loading="lazy" decoding="async" style={{ objectPosition: pos }} />}</span>
                      <span className="ho-meta">
                        <small>Semaine {s.week} · {d(s.startsOn)}</small>
                        <b>{s.headline || m.name}</b>
                        <em>{REASON[s.reason]}</em>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </main>
    </div>
  );
}
