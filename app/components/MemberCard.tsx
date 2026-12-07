"use client";

import Image from "./GImage";
import { useState } from "react";
import { Cake, Trophy } from "lucide-react";
import { Member } from "../../data/members";
import type { ViewMode } from "../types";
import { rankAccents, rankRomaji } from "../config/ranks";
import { onColor } from "../utils/color";
import VideoPlayer from "./VideoPlayer";
import { objectPosition } from "../../lib/member-extras";
import { rescuedByFallback } from "../../lib/local-image";
import { RANK_GLYPHS } from "./guilde/glyphs";
import CercleMagique, { RANK_POINTS } from "./guilde/CercleMagique";
import "../styles/arcane-card.css";
import "../styles/mage-card.css";

/** Matière de la carte selon le grade (app/styles/mage-card.css). */
const GRADE_SLUG: Record<string, string> = { Fondateur: "fondateur", Monarque: "monarque", "Ex Monarque": "ex-monarque", "Ordre Céleste": "celeste", "New G dorée": "new-g", "Futurs Espoirs": "espoirs", "Vieux Briscard": "briscard", "Fantôme": "fantome", Revenant: "revenant" };
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI"];
const roman = (n: number) => {
  if (n <= 21) return ROMAN[n - 1];
  let out = "", r = n;
  for (const [sym, v] of [["C", 100], ["XC", 90], ["L", 50], ["XL", 40], ["X", 10], ["IX", 9], ["V", 5], ["IV", 4], ["I", 1]] as const) while (r >= v) { out += sym; r -= v; }
  return out;
};

/**
 * Carte de mage (DA v5, `app/styles/mage-card.css`) : bande d'arcane (numéro romain, grade),
 * fenêtre en arche avec cercle magique et personnage, plaque du nom en lame, marque de guilde.
 * Avec un détourage fiable (vue Anime), les cheveux dépassent de l'arche ; sinon le portrait
 * remplit la fenêtre (anime ou photo réelle, recadrage de l'admin respecté).
 */
export default function MemberCard({ member, index, viewMode, onClick, cut }: {
  member: Member;
  /** Détourage du portrait anime (lib/cutouts.json), si fiable. */
  cut?: { src: string; w: number; h: number };
  index: number;
  viewMode: ViewMode;
  /** Reçoit l'élément de la carte (point de départ de la transition vers la fiche). */
  onClick: (el: HTMLElement) => void;
  /** Conservé pour compatibilité : la mise en page est désormais gérée en CSS. */
  isMobile?: boolean;
}) {
  const [errors, setErrors] = useState<{ real?: boolean; anime?: boolean }>({});

  const tier = ({ Fondateur: "or", Monarque: "or", "Ex Monarque": "or", "Ordre Céleste": "astre", Revenant: "astre", "Fantôme": "brume" } as Record<string, string>)[member.rank] ?? "mage";
  const accent = rankAccents[member.rank as keyof typeof rankAccents] ?? "#c9a84c";
  const isAnime = viewMode === "anime";
  const videoSrc = isAnime ? member.animeVideo : member.photoVideo;
  const photoSrc = isAnime ? member.animeChar : member.photo;
  const hasError = !photoSrc || (isAnime ? errors.anime : errors.real);

  return (
    <div
      className={`mc is-arcane is-mage t-${tier}${cut && viewMode === "anime" ? " has-cut" : ""}`}
      role="button"
      tabIndex={0}
      data-member-id={member.id}
      data-rank={member.rank}
      data-g={GRADE_SLUG[member.rank] ?? "mage"}
      onClick={(e) => onClick(e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(e.currentTarget); }
      }}
      aria-label={`Ouvrir la fiche de ${member.name}, ${member.rank}`}
      style={{ "--rk": accent, "--rk-on": onColor(accent), "--i": index, "--spin": `${(member.id * 37) % 360}deg` } as React.CSSProperties}
    >
      <span className="mc-field" aria-hidden="true"><CercleMagique className="mc-circle" points={RANK_POINTS[member.rank] ?? 6} seed={member.id} /></span>
      <div key={viewMode} className="mc-media is-swap">
        {isAnime && cut && !videoSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="mc-cut" src={cut.src} width={cut.w} height={cut.h} alt="" decoding="async" loading={index < 6 ? "eager" : "lazy"} style={{ objectPosition: objectPosition(member.extras?.animeFocus, "50% 0%") }} />
        ) : videoSrc ? (
          <VideoPlayer src={videoSrc} fit="cover" objectPosition="smart" fullscreenBtn />
        ) : !hasError ? (
          <Image
            src={photoSrc}
            alt=""
            fill
            sizes="(max-width: 600px) 50vw, (max-width: 900px) 33vw, (max-width: 1180px) 25vw, 250px"
            priority={index < 2}
            style={{ objectPosition: objectPosition(isAnime ? member.extras?.animeFocus : member.extras?.photoFocus, "50% 0%") }}
            onError={(ev) => { if (!rescuedByFallback(ev.currentTarget)) setErrors((e) => ({ ...e, [isAnime ? "anime" : "real"]: true })); }}
          />
        ) : (
          <div className="mc-fallback" aria-hidden="true">{isAnime ? "Kage" : "Kao"}</div>
        )}
      </div>
      <div className="mc-tone" aria-hidden="true" />
      <span className="mc-holo" aria-hidden="true" />

      {/* Coins de la carte de collection : numéro gravé en haut à gauche, emblème du grade en
          médaillon en haut à droite. Hors de la fenêtre : le visage n'est jamais couvert. */}
      <b className="mc-no" aria-hidden="true" style={{ "--len": roman(member.id).length } as React.CSSProperties}>{roman(member.id)}</b>
      <span className="mc-medal" aria-hidden="true"><svg className="mc-mark" viewBox="0 0 100 100" focusable="false"><g fill="currentColor">{RANK_GLYPHS[member.rank]}</g></svg></span>

      <div className="mc-plate">
        {member.badge && (
          <span className="mc-badge">
            <Trophy size={10} strokeWidth={3} aria-hidden="true" />
            {member.badge}
          </span>
        )}
        <div className="mc-name">{member.name}</div>
        <div className="mc-rank">{member.rank}{rankRomaji[member.rank as keyof typeof rankRomaji] && <i> · {rankRomaji[member.rank as keyof typeof rankRomaji]}</i>}</div>
        {member.birthday && (
          <div className="mc-meta">
            <Cake size={12} aria-hidden="true" />
            {member.birthday}
          </div>
        )}
      </div>
    </div>
  );
}
