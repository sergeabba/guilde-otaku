"use client";
// Vue « Carte de collection » : la vraie carte (celle du studio de téléchargement, rendue par
// /api/card/member) présentée comme un objet. Inclinaison qui suit le pointeur (souris ou
// stylet seulement, jamais au doigt pour ne pas gêner le défilement), reflet qui balaie le
// vernis, ombre dure qui se décale. Rien en mouvement réduit.
import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Download } from "lucide-react";
import type { Member } from "../../../data/members";
import { memberCardUrl } from "../../../lib/share";
import type { CardEdition } from "../../../lib/card/design";
import { useFacePref } from "../../../lib/face";
import { rankRomaji, type Rank } from "../../config/ranks";
import "./collector.css";

export default function MemberCollector({ member, onDownload, edition, version }: { member: Member; onDownload: () => void; edition: CardEdition; version: string }) {
  const pref = useFacePref();
  const face = pref === "real" && member.photo ? "real" : pref === "anime" && member.animeChar ? "anime" : null;
  // Édition choisie dans l'administration (Originale par défaut) ; la Gravure garde son 4:5.
  const gravure = edition === "gravure";
  const base = gravure ? memberCardUrl(member) : `/api/card/member?id=${member.id}&v=${version}&kind=carte&edition=${edition}&format=native&res=hd`;
  const src = face ? `${base}&face=${face}` : base;
  const ref = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const romaji = rankRomaji[member.rank as Rank];

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.setProperty("--rx", `${(-y * 10).toFixed(2)}deg`);
    ref.current.style.setProperty("--ry", `${(x * 12).toFixed(2)}deg`);
    ref.current.style.setProperty("--gx", `${((x + 0.5) * 100).toFixed(1)}%`);
  };
  const leave = () => { ref.current?.style.removeProperty("--rx"); ref.current?.style.removeProperty("--ry"); ref.current?.style.removeProperty("--gx"); };

  return (
    <section className="cc" aria-labelledby="cc-title">
      <header className="cc-head">
        <p className="gk-hand">à collectionner</p>
        <h1 id="cc-title" className="cc-title"><span>Carte de collection</span> {member.name}</h1>
        <p className="cc-lede">
          N°{String(member.id).padStart(3, "0")} · {member.rank}{romaji ? <> · <i lang="ja-Latn">{romaji}</i></> : null}.
          La même carte que celle du studio de téléchargement : ce que tu vois ici est le fichier que tu obtiens.
        </p>
      </header>
      <div className="cc-stage">
        <div ref={ref} className="cc-card" data-ready={loaded === src ? "" : undefined} onPointerMove={move} onPointerLeave={leave} style={{ "--cc-ar": gravure ? "4 / 5" : "2 / 3" } as CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={src} src={src} alt={`Carte de collection de ${member.name}`} width={1080} height={gravure ? 1350 : 1620} decoding="async" onLoad={() => setLoaded(src)} />
          <span className="cc-gloss" aria-hidden="true" />
          {loaded !== src && <span className="cc-wait gk-skel" aria-hidden="true" />}
        </div>
      </div>
      <div className="cc-actions">
        <button type="button" className="gk-btn" onClick={onDownload} aria-haspopup="dialog"><Download size={17} aria-hidden="true" /> Télécharger la carte</button>
        <a className="gk-btn gk-btn--ghost" href={`${src}${src.includes("?") ? "&" : "?"}download=1&type=png`} download>PNG direct</a>
      </div>
    </section>
  );
}
