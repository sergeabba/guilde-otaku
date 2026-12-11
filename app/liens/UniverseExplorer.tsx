"use client";
/* eslint-disable @next/next/no-img-element */
// Consultation par univers : tous les univers réellement présents (personnage incarné par au moins
// un membre). Une rangée de logos, puis la scène de l'univers choisi : ses personnages, leurs
// membres, leurs grades, et ce qui les rapproche entre eux.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { LinkMember, UniverseGroup } from "../../lib/liens-view";
import type { PairAffinity } from "../../lib/affinity";
import { AffinityCard, CharacterCard } from "./LiensParts";

// Teinte stable par univers (variation chromatique sans dépendre d'une donnée inventée).
const TINTS = ["#ff7a3d", "#4d9dff", "#2fc28e", "#e8b84a", "#b27bff", "#ff4f7b", "#3fd0d4", "#f2643a"];
const tintOf = (id: string) => TINTS[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];

export default function UniverseExplorer({ universes, byId, affinities }: { universes: UniverseGroup[]; byId: Map<number, LinkMember>; affinities: PairAffinity[] }) {
  const [sel, setSel] = useState(universes[0]?.id ?? "");
  const railRef = useRef<HTMLDivElement>(null);
  // Univers demandé par l'adresse (?univers=f:naruto, lien depuis une fiche).
  useEffect(() => {
    const t = setTimeout(() => {
      const want = new URLSearchParams(window.location.search).get("univers");
      if (want && universes.some((u) => u.id === want)) {
        setSel(want);
        railRef.current?.querySelector<HTMLElement>(`[data-u="${CSS.escape(want)}"]`)?.scrollIntoView({ block: "nearest", inline: "center" });
      }
    }, 0);
    return () => clearTimeout(t);
  }, [universes]);

  const u = universes.find((x) => x.id === sel) ?? universes[0];
  const inside = useMemo(() => {
    if (!u) return [];
    const set = new Set(u.members);
    return affinities
      .filter((p) => set.has(p.a) && set.has(p.b))
      .map((p) => ({ ...p, reasons: p.reasons.filter((r) => r.kind !== "univers") }))
      .filter((p) => p.reasons.length);
  }, [u, affinities]);
  if (!u) return null;
  const shared = universes.filter((x) => x.members.length > 1).length;

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const i = universes.findIndex((x) => x.id === u.id);
    const next = universes[(i + (e.key === "ArrowRight" ? 1 : -1) + universes.length) % universes.length];
    setSel(next.id);
    railRef.current?.querySelector<HTMLElement>(`[data-u="${CSS.escape(next.id)}"]`)?.focus();
    e.preventDefault();
  };

  return (
    <section id="univers" className="lk-sec lk-ux" aria-labelledby="lk-ux-title" style={{ "--u": tintOf(u.id) } as CSSProperties}>
      <div className="gk-wrap lk-sec-head">
        <h2 id="lk-ux-title" className="gk-display gk-h3">Par univers</h2>
        <p>{universes.length} univers incarnés dans la Guilde, dont {shared} partagés par plusieurs membres. Choisis une œuvre pour retrouver ses personnages.</p>
      </div>
      <div className="lk-ux-rail" ref={railRef} role="toolbar" aria-label="Univers" onKeyDown={onKey}>
        {universes.map((x) => (
          <button key={x.id} type="button" data-u={x.id} className="lk-ux-pick" aria-pressed={x.id === u.id}
            tabIndex={x.id === u.id ? 0 : -1} onClick={() => setSel(x.id)} style={{ "--t": tintOf(x.id) } as CSSProperties}>
            {x.logo ? <img src={x.logo.src} alt="" width={x.logo.w} height={x.logo.h} loading="lazy" decoding="async" /> : <b>{x.label}</b>}
            <span className="gk-sr">{x.label}, </span>
            <small>{x.members.length} {x.members.length > 1 ? "membres" : "membre"}</small>
          </button>
        ))}
      </div>
      <div className="gk-wrap lk-ux-stage" key={u.id} aria-live="polite">
        <header className="lk-ux-head">
          {u.logo ? <img className="lk-ux-logo" src={u.logo.src} alt={u.label} width={u.logo.w} height={u.logo.h} decoding="async" /> : <h3 className="lk-ux-name">{u.label}</h3>}
          <p>
            {u.members.length > 1 ? `${u.members.length} membres incarnent un personnage de cet univers` : "Un seul membre incarne un personnage de cet univers pour l'instant"}
            {u.works.length > 1 ? ` : ${u.works.join(", ")}.` : "."}
          </p>
        </header>
        <ul className="lk-chars lk-chars--wide">
          {u.members.map((id, i) => { const m = byId.get(id); return m ? <CharacterCard key={id} m={m} index={i} /> : null; })}
        </ul>
        {inside.length > 0 && (
          <div className="lk-ux-inside">
            <h4 className="lk-member-sub">Entre eux <small>points communs au-delà de l&apos;univers</small></h4>
            <ul className="lk-acards">
              {inside.map((p) => <AffinityCard key={`${p.a}-${p.b}`} a={byId.get(p.a)} b={byId.get(p.b)} reasons={p.reasons} />)}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
