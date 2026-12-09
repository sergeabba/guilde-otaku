"use client";
// Mode cérémonie : séquence plein écran pour une diffusion en direct ou un partage d'écran.
// Réservé au propriétaire (le serveur exige la session admin ET la session propriétaire).
// Les données ne portent aucun décompte ; un pourcentage n'apparaît que si le propriétaire
// l'a explicitement autorisé pour la catégorie. Contrôle : flèches, espace, Entrée, Début/Fin,
// F (plein écran), R (anime ou réel), H (aide) ; tactile : toucher à droite ou à gauche, balayer.
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Face } from "../../awards/face";
import type { Nominee } from "../../../lib/awards/types";
import type { PublicMember, PublicWinner } from "../../../lib/awards/public";
import { Emblem, NomineeArt, Trophy, type FaceData } from "../../awards/parts";
import { joinNames } from "../../../lib/awards/engine";
import { api, ApiError } from "../api";
import "../../awards/awards.css";
import "./ceremonie.css";

interface CerCategory { id: number; title: string; question: string; description: string; emblem: string; kind: string; nominees: Nominee[]; winner: (PublicWinner & { published: boolean }) | null }
interface CerData { edition: { title: string; year: number; accent: string; romaji: string; tagline: string }; categories: CerCategory[]; members: PublicMember[] }

type Slide =
  | { t: "open" }
  | { t: "cat"; c: CerCategory; n: number }
  | { t: "noms"; c: CerCategory; n: number }
  | { t: "suspense"; c: CerCategory; n: number }
  | { t: "reveal"; c: CerCategory; n: number }
  | { t: "pending"; c: CerCategory; n: number }
  | { t: "close" };

function slidesOf(d: CerData): Slide[] {
  const out: Slide[] = [{ t: "open" }];
  d.categories.forEach((c, i) => {
    const n = i + 1;
    out.push({ t: "cat", c, n });
    if (c.nominees.length) out.push({ t: "noms", c, n });
    if (c.winner) out.push({ t: "suspense", c, n }, { t: "reveal", c, n });
    else out.push({ t: "pending", c, n });
  });
  out.push({ t: "close" });
  return out;
}


function Ceremony() {
  const sp = useSearchParams();
  const edition = Number(sp.get("edition"));
  const [data, setData] = useState<CerData | null>(null);
  const [err, setErr] = useState<{ msg: string; status: number } | null>(null);
  const [i, setI] = useState(0);
  const [face, setFace] = useState<Face>("anime");
  const [help, setHelp] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!edition) return;
    api<CerData>(`/api/admin/awards/owner?edition=${edition}&view=ceremony`)
      .then(setData)
      .catch((e: unknown) => setErr({ msg: e instanceof Error ? e.message : "Erreur", status: e instanceof ApiError ? e.status : 500 }));
  }, [edition]);

  const slides = useMemo(() => (data ? slidesOf(data) : []), [data]);
  const faces = useMemo(() => new Map<number, FaceData>((data?.members ?? []).map((m) => [m.id, m])), [data]);
  const go = useCallback((d: number) => setI((x) => Math.max(0, Math.min(slides.length - 1, x + d))), [slides.length]);
  const full = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const k = e.key;
      if (k === "ArrowRight" || k === "ArrowDown" || k === " " || k === "Enter" || k === "PageDown") { e.preventDefault(); go(1); }
      else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || k === "Backspace") { e.preventDefault(); go(-1); }
      else if (k === "Home") setI(0);
      else if (k === "End") setI(slides.length - 1);
      else if (k === "f" || k === "F") full();
      else if (k === "r" || k === "R") setFace((f) => (f === "anime" ? "real" : "anime"));
      else if (k === "h" || k === "H" || k === "?") setHelp((h) => !h);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, full, slides.length]);

  const error = err ?? (edition ? null : { msg: "Aucune édition choisie.", status: 400 });
  if (error) {
    const err = error;
    return (
      <div className="tone-dark aw-page cer cer-msg">
        <Trophy className="cer-msg-trophy" />
        <p className="aw-kicker">Mode cérémonie</p>
        <h1>{err.status === 401 || err.status === 403 ? "Accès réservé au propriétaire" : "Cérémonie indisponible"}</h1>
        <p>{err.status === 401 || err.status === 403 ? "Ouvre d'abord la session propriétaire dans l'onglet Résultats du studio, puis relance le mode cérémonie." : err.msg}</p>
        <a className="cer-btn" href="/admin-awards">Retour au studio</a>
      </div>
    );
  }
  if (!data) return <div className="tone-dark aw-page cer cer-msg" aria-busy="true"><Trophy className="cer-msg-trophy" /><p className="aw-kicker">Préparation de la scène</p></div>;

  const s = slides[i];
  const e = data.edition;
  const total = data.categories.length;

  return (
    <div
      ref={root}
      className="tone-dark aw-page cer"
      style={{ "--aw-gold": e.accent || "#c9a84c" } as React.CSSProperties}
      onPointerDown={(ev) => { touch.current = { x: ev.clientX, y: ev.clientY }; }}
      onPointerUp={(ev) => {
        const t = touch.current; touch.current = null;
        if (!t || (ev.target as HTMLElement).closest("button, a, .cer-bar")) return;
        const dx = ev.clientX - t.x, dy = ev.clientY - t.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
        else if (Math.abs(dx) < 12 && Math.abs(dy) < 12) go(ev.clientX > window.innerWidth / 3 ? 1 : -1);
      }}
    >
      <div className="cer-light" aria-hidden="true" data-on={s.t === "reveal" || s.t === "open" || s.t === "close" ? "" : undefined} />
      <main className="cer-stage" key={i} data-slide={s.t} aria-live="polite">
        {s.t === "open" && (
          <section className="cer-open">
            <Trophy className="cer-open-trophy" />
            <p className="aw-kicker">{e.romaji || "Hyōshō"}</p>
            <h1 className="cer-title">{e.title}</h1>
            <p className="cer-year">{e.year}</p>
            {e.tagline && <p className="cer-tag">{e.tagline}</p>}
            <p className="cer-hint">{total} catégorie{total > 1 ? "s" : ""}</p>
          </section>
        )}

        {s.t === "cat" && (
          <section className="cer-cat">
            <p className="cer-count">Catégorie {s.n} sur {total}</p>
            <Emblem name={s.c.emblem} className="cer-emblem" />
            <h2 className="cer-cat-title">{s.c.title}</h2>
            {s.c.question && <p className="cer-q">{s.c.question}</p>}
          </section>
        )}

        {s.t === "noms" && (
          <section className="cer-noms">
            <header><p className="aw-kicker">Les nommés</p><h2>{s.c.title}</h2></header>
            <ul className="cer-grid" data-n={Math.min(s.c.nominees.length, 8)}>
              {s.c.nominees.map((n, k) => (
                <li key={n.id} style={{ "--k": k } as React.CSSProperties}>
                  <NomineeArt kind={n.kind} memberIds={n.memberIds} title={n.title} imageUrl={n.imageUrl} faces={faces} face={face} />
                  <b>{n.title}</b>
                  {n.subtitle && <small>{n.subtitle}</small>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {s.t === "suspense" && (
          <section className="cer-suspense">
            <p className="aw-kicker">{s.c.title}</p>
            <p className="cer-env">Et le trophée revient à</p>
            <span className="cer-dots" aria-hidden="true"><i /><i /><i /></span>
          </section>
        )}

        {s.t === "reveal" && s.c.winner && <Reveal c={s.c} w={s.c.winner} faces={faces} face={face} />}

        {s.t === "pending" && (
          <section className="cer-suspense">
            <p className="aw-kicker">{s.c.title}</p>
            <p className="cer-env">Lauréat non validé</p>
            <p className="cer-tag">Valide le résultat dans le studio pour l&apos;ajouter à la séquence.</p>
          </section>
        )}

        {s.t === "close" && (
          <section className="cer-open">
            <Trophy className="cer-open-trophy" />
            <p className="aw-kicker">Fin de la cérémonie</p>
            <h1 className="cer-title">Merci à toute la Guilde</h1>
            <p className="cer-tag">{e.title} {e.year}</p>
          </section>
        )}
      </main>

      <footer className="cer-bar" data-help={help ? "" : undefined}>
        <span className="cer-prog" aria-hidden="true"><i style={{ width: `${((i + 1) / slides.length) * 100}%` }} /></span>
        <span className="cer-pos">{i + 1} / {slides.length}</span>
        <button type="button" className="cer-btn" onClick={() => go(-1)} disabled={i === 0} aria-label="Écran précédent">Précédent</button>
        <button type="button" className="cer-btn" onClick={() => go(1)} disabled={i === slides.length - 1} aria-label="Écran suivant">Suivant</button>
        <button type="button" className="cer-btn" onClick={() => setFace((f) => (f === "anime" ? "real" : "anime"))} aria-pressed={face === "real"}>{face === "anime" ? "Anime" : "Réel"}</button>
        <button type="button" className="cer-btn" onClick={full}>Plein écran</button>
        <button type="button" className="cer-btn" onClick={() => setHelp((h) => !h)} aria-expanded={help}>Aide</button>
        {help && <p className="cer-keys">Flèches, espace ou Entrée pour avancer et reculer ; F plein écran ; R anime ou réel ; H masque cette aide. Au doigt : toucher à droite pour avancer, à gauche pour revenir, ou balayer.</p>}
      </footer>
    </div>
  );
}

function Reveal({ c, w, faces, face }: { c: CerCategory; w: PublicWinner & { published: boolean }; faces: Map<number, FaceData>; face: Face }) {
  const ns = c.nominees.filter((n) => w.nomineeIds.includes(n.id));
  const memberIds = [...new Set([...ns.flatMap((n) => n.memberIds), ...w.memberIds])];
  const name = ns.length ? joinNames(ns.map((n) => n.title)) : (w.label ?? "").trim();
  const first = ns[0];
  return (
    <section className="cer-reveal">
      <div className="cer-reveal-art">
        {memberIds.length || first
          ? <NomineeArt kind={first?.kind ?? (memberIds.length > 1 ? "group" : "member")} memberIds={memberIds} title={name} imageUrl={first?.imageUrl ?? null} faces={faces} face={face} />
          : <Trophy className="cer-open-trophy" />}
      </div>
      <div className="cer-reveal-text">
        <p className="aw-kicker">{w.exAequo ? "Lauréats ex aequo" : "Lauréat"} · {c.title}</p>
        <h2 className="cer-name">{name}</h2>
        {w.title && <p className="cer-distinction"><Trophy className="cer-mini" /> {w.title}</p>}
        {w.mention && <p className="cer-mention">{w.mention}</p>}
        {w.message && <blockquote className="cer-message">{w.message}</blockquote>}
        {w.pct != null && <p className="cer-pct">{w.pct.toLocaleString("fr-FR")} % des voix</p>}
        {!w.published && <p className="cer-note">Résultat validé, pas encore publié sur le site.</p>}
      </div>
    </section>
  );
}

export default function CeremonyPage() {
  return <Suspense fallback={null}><Ceremony /></Suspense>;
}
