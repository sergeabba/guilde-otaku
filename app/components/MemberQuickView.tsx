"use client";

import { portraitSeries, seriesLogoSrc } from "../../lib/series-logo";
import { optimizedSrc } from "../../lib/img";
import { useEffect, useRef, useState } from "react";
import { useBackClose } from "../hooks/useBackClose";
import { createPortal } from "react-dom";
import Image from "./GImage";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { viewTransition, waitFor } from "../../lib/view-transition";
import { ArrowRight, Cake, Share2, X } from "lucide-react";
import type { Member } from "../../data/members";
import type { ViewMode } from "../types";
import { rankAccents, rankLogos, rankRomaji, type Rank } from "../config/ranks";
import { COUNTRIES, flagUrl } from "../config/countries";
import { onColor } from "../utils/color";
import { featuredWorks, memberAwards, objectPosition, workKey, workTitle, type FavoriteWork } from "../../lib/member-extras";
import RomajiLabel from "./RomajiLabel";
import MemberAwards from "./MemberAwards";
import MemberMusic from "./MemberMusic";
import ShareSheet from "./ShareSheet";
import "../membres/[id]/profile.css";
import "./quickview.css";
import { rescuedByFallback } from "../../lib/local-image";

function FavRow({ label, fr, works, href }: { label: string; fr: string; works: FavoriteWork[]; href: string }) {
  if (!works.length) return null;
  const top = featuredWorks(works, 3);
  return (
    <div className="qv-fav">
      <p className="qv-h"><RomajiLabel romaji={label} fr={fr} inline /></p>
      <ul>
        {top.map((w) => (
          <li key={workKey(w)}>
            <span className="qv-cover">
              {w.coverUrl
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={w.coverUrl} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                : null}
              <b aria-hidden="true">{w.kind === "ANIME" ? "Anime" : "Manga"}</b>
            </span>
            <span className="qv-fav-title">{workTitle(w)}</span>
          </li>
        ))}
      </ul>
      {works.length > top.length && <Link className="qv-more" href={href}>+{works.length - top.length} sur la fiche complète</Link>}
    </div>
  );
}

/**
 * Aperçu rapide ouvert depuis l'annuaire : écran de présentation de personnage de JRPG
 * (bande du grade, portrait qui déborde, plaque de nom, boîte de dialogue, menu de
 * commandes). Cible : design/cibles/apercu-rapide.md.
 */
export default function MemberQuickView({ member, onClose, viewMode, cut }: { member: Member | null; onClose: () => void; viewMode: ViewMode; cut?: { src: string; w: number; h: number } }) {
  const [shareOpen, setShareOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // La fiche complète est préchargée dès l'ouverture : le passage est instantané.
  useEffect(() => { if (member) router.prefetch(`/membres/${member.id}`); }, [member, router]);

  useBackClose(!!member, onClose);
  useEffect(() => {
    if (!member) return;
    const previous = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(".sh-back")) onClose();
      if (e.key === "Tab" && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), iframe")];
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prevOverflow; window.removeEventListener("keydown", onKey); previous?.focus?.(); };
  }, [member, onClose]);

  if (!member || typeof document === "undefined") return null;

  const accent = rankAccents[member.rank as Rank] ?? "#c9a84c";
  const romaji = rankRomaji[member.rank as Rank];
  const extras = member.extras ?? {};
  const awards = memberAwards(member);
  const country = COUNTRIES.find((c) => c.code === member.country);
  const full = `/membres/${member.id}`;
  const portraits = [
    { key: "real", label: "Réel", src: member.photo, pos: objectPosition(extras.photoFocus, "50% 20%") },
    { key: "anime", label: "Anime", src: member.animeChar, pos: objectPosition(extras.animeFocus, "50% 15%") },
  ].filter((p) => p.src && !errors[p.key]);
  // L'annuaire affiché en mode Anime met la version anime en premier.
  if (viewMode === "anime") portraits.reverse();
  const anime = extras.favoriteAnime ?? [];
  const manga = extras.favoriteManga ?? [];
  const music = extras.music ?? [];

  const [hero, ...others] = portraits;
  const showCut = !!cut && hero?.key === "anime";
  const ghost = romaji ?? member.rank;

  return createPortal(
    <div className="qv-back tone-dark" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} tabIndex={-1} className={`qv-sheet${showCut ? " has-cut" : ""}`} role="dialog" aria-modal="true" aria-labelledby="qv-name"
        style={{ "--gk-accent": accent, "--pf-on": onColor(accent) } as React.CSSProperties}>
        {/* Décor : bande diagonale du grade, nom du grade en filigrane géant. */}
        <span className="qv-band" aria-hidden="true" />
        <span className="qv-ghost" aria-hidden="true">{ghost}</span>
        <button type="button" className="qv-close" onClick={onClose} aria-label="Fermer la présentation"><X size={22} aria-hidden="true" /></button>

        <div className="qv-stage">
          {hero && (
            <figure className="qv-hero">
              <span className="qv-frame">
                <Image src={hero.src} alt={hero.key === "real" ? `${member.name}, photo` : `${member.name}, version anime`} fill priority
                  sizes="(max-width: 759px) 90vw, 480px" style={{ objectFit: "cover", objectPosition: hero.pos }}
                  onError={(ev) => { if (!rescuedByFallback(ev.currentTarget)) setErrors((e) => ({ ...e, [hero.key]: true })); }} />
              </span>
              {showCut && cut && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="qv-cut" src={cut.src} width={cut.w} height={cut.h} alt="" decoding="async" style={{ objectPosition: hero.pos }} />
              )}
              <figcaption className="qv-num"><small>N°</small>{String(member.id).padStart(3, "0")}</figcaption>
              {others.map((p) => (
                <span key={p.key} className="qv-inset">
                  <Image src={p.src} alt={p.key === "real" ? `${member.name}, photo` : `${member.name}, version anime`} fill
                    sizes="140px" style={{ objectFit: "cover", objectPosition: p.pos }}
                    onError={(ev) => { if (!rescuedByFallback(ev.currentTarget)) setErrors((e) => ({ ...e, [p.key]: true })); }} />
                  <i>{p.label}</i>
                </span>
              ))}
            </figure>
          )}

          <div className="qv-panel">
            <div className="qv-scroll">
              <p className="qv-kicker">Nouveau compagnon de route</p>
              <h2 id="qv-name" className="qv-name"><span>{member.name}</span></h2>
              {extras.displayNameRomaji && <p className="qv-alias" lang="ja-Latn">{extras.displayNameRomaji}</p>}
              <p className="qv-rank">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={seriesLogoSrc(member) ?? optimizedSrc(rankLogos[member.rank as Rank], 256)} alt={portraitSeries(member)?.title ?? ""} title={portraitSeries(member)?.title} width={100} height={40}
                  onError={(e) => { const el = e.currentTarget; const f = optimizedSrc(rankLogos[member.rank as Rank], 256); if (f && !el.src.endsWith(f)) el.src = f; }} />
                <b>{member.rank}</b>
                {romaji && <RomajiLabel romaji={romaji} className="qv-rank-romaji" />}
              </p>
              {(country || member.birthday) && (
                <ul className="qv-tags">
                  {country && (
                    <li>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={flagUrl(country.code)} alt="" width={20} height={14} /> {country.label}
                    </li>
                  )}
                  {member.birthday && <li><Cake size={14} aria-hidden="true" /> {member.birthday}</li>}
                </ul>
              )}
              {member.bio && (
                <div className="qv-talk">
                  <p className="qv-talk-name">{member.name}</p>
                  <p className="qv-bio">{member.bio}</p>
                  <span className="qv-talk-next" aria-hidden="true" />
                </div>
              )}

              {awards.length > 0 && (
                <section className="qv-block" aria-label="Palmarès">
                  <p className="qv-h">Palmarès</p>
                  <MemberAwards awards={awards} limit={3} />
                  {awards.length > 3 && <Link className="qv-more" href={`${full}#pf-palmares`}>Voir les {awards.length} distinctions</Link>}
                </section>
              )}
              {(anime.length > 0 || manga.length > 0) && (
                <section className="qv-block" aria-label="Anime et mangas préférés">
                  <FavRow label="Suki na anime" fr="Anime préférés" works={anime} href={full} />
                  <FavRow label="Suki na manga" fr="Mangas préférés" works={manga} href={full} />
                </section>
              )}
              {music.length > 0 && (
                <section className="qv-block" aria-label="Musique">
                  <p className="qv-h"><RomajiLabel romaji="Ongaku" fr="Sa musique favorite" inline /></p>
                  <MemberMusic tracks={music} owner={member.name} compact />
                </section>
              )}
            </div>

            <nav className="qv-menu" aria-label="Actions">
              <Link className="qv-cmd is-main" href={full} data-vt-own onClick={(e) => {
                // Clic simple : le portrait glisse vers la fiche complète.
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                viewTransition({
                  kind: "page",
                  from: [[document.querySelector(".qv-frame"), "member-dossier"], [document.getElementById("qv-name"), "member-name"]],
                  update: async () => { router.push(full); await waitFor(`[data-member-page="${member.id}"]`, 700); },
                  to: () => [[document.querySelector(".pf-diptych"), "member-dossier"], [document.getElementById("pf-name"), "member-name"]],
                });
              }}><span>Voir la fiche complète</span> <ArrowRight size={18} aria-hidden="true" /></Link>
              <button type="button" className="qv-cmd" onClick={() => setShareOpen(true)}><Share2 size={16} aria-hidden="true" /> <span>Partager</span></button>
              <button type="button" className="qv-cmd" onClick={onClose}><X size={16} aria-hidden="true" /> <span>Retour</span></button>
            </nav>
          </div>
        </div>
      </div>
      <ShareSheet member={member} open={shareOpen} onClose={() => setShareOpen(false)} />
    </div>,
    document.body
  );
}
