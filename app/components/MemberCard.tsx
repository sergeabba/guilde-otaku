"use client";

import Image from "./GImage";
import { useEffect, useState } from "react";
import { Cake, Trophy } from "lucide-react";
import { Member } from "../../data/members";
import type { ViewMode } from "../types";
import { rankAccents } from "../config/ranks";
import { onColor } from "../utils/color";
import VideoPlayer from "./VideoPlayer";
import { objectPosition } from "../../lib/member-extras";

export default function MemberCard({ member, index, viewMode, onClick }: {
  member: Member;
  index: number;
  viewMode: ViewMode;
  /** Reçoit l'élément de la carte (point de départ de la transition vers la fiche). */
  onClick: (el: HTMLElement) => void;
  /** Conservé pour compatibilité : la mise en page est désormais gérée en CSS. */
  isMobile?: boolean;
}) {
  const [errors, setErrors] = useState<{ real?: boolean; anime?: boolean }>({});
  // Bascule Anime / Réel : l'ancien portrait reste dessous tant que le nouveau n'est pas chargé,
  // puis le nouveau le recouvre d'un coup de lame (plus de case vide pendant le chargement).
  const [shown, setShown] = useState(viewMode);
  const [under, setUnder] = useState<ViewMode | null>(null);
  const [ready, setReady] = useState(true);
  if (shown !== viewMode) { setUnder(shown); setShown(viewMode); setReady(false); }
  useEffect(() => {
    if (!under) return;
    const t = window.setTimeout(() => { setUnder(null); setReady(true); }, 1800);
    return () => window.clearTimeout(t);
  }, [under]);

  const accent = rankAccents[member.rank as keyof typeof rankAccents] ?? "#c9a84c";

  const media = (mode: ViewMode, live: boolean) => {
    const isAnime = mode === "anime";
    const videoSrc = isAnime ? member.animeVideo : member.photoVideo;
    const photoSrc = isAnime ? member.animeChar : member.photo;
    const hasError = !photoSrc || (isAnime ? errors.anime : errors.real);
    if (videoSrc) return <VideoPlayer src={videoSrc} fit="cover" objectPosition="smart" fullscreenBtn={live} />;
    if (hasError) return <div className="mc-fallback" aria-hidden="true">{isAnime ? "Kage" : "Kao"}</div>;
    return (
      <Image
        src={photoSrc}
        alt=""
        fill
        sizes="(max-width: 600px) 50vw, (max-width: 900px) 33vw, (max-width: 1180px) 25vw, 250px"
        priority={live && index < 2}
        style={{ objectPosition: objectPosition(isAnime ? member.extras?.animeFocus : member.extras?.photoFocus, "50% 0%") }}
        onLoad={live ? () => setReady(true) : undefined}
        onError={() => { setErrors((e) => ({ ...e, [isAnime ? "anime" : "real"]: true })); if (live) setReady(true); }}
      />
    );
  };
  const liveIsImage = !(viewMode === "anime" ? member.animeVideo : member.photoVideo) && !!(viewMode === "anime" ? member.animeChar : member.photo) && !(viewMode === "anime" ? errors.anime : errors.real);

  return (
    <div
      className="mc"
      role="button"
      tabIndex={0}
      data-member-id={member.id}
      data-rank={member.rank}
      onClick={(e) => onClick(e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(e.currentTarget); }
      }}
      aria-label={`Ouvrir la fiche de ${member.name}, ${member.rank}`}
      style={{ "--rk": accent, "--rk-on": onColor(accent), "--i": index } as React.CSSProperties}
    >
      {under && <div className="mc-media is-under" aria-hidden="true">{media(under, false)}</div>}
      <div
        key={viewMode}
        className={`mc-media${under ? (ready || !liveIsImage ? " is-swap" : " is-wait") : ""}`}
        onAnimationEnd={(e) => { if (e.target === e.currentTarget && e.animationName === "gk-wipe") { setUnder(null); setReady(true); } }}
      >
        {media(viewMode, true)}
      </div>
      <div className="mc-tone" aria-hidden="true" />
      <span className="mc-holo" aria-hidden="true" />

      <span className="mc-rank">{member.rank}</span>
      <span className="mc-no" aria-hidden="true">{String(member.id).padStart(2, "0")}</span>

      <div className="mc-plate">
        {member.badge && (
          <span className="mc-badge">
            <Trophy size={10} strokeWidth={3} aria-hidden="true" />
            {member.badge}
          </span>
        )}
        <div className="mc-name">{member.name}</div>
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
