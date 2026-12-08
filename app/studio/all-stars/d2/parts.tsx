"use client";
// ALL STARS D.2 : pièces communes de la signature Guilde.
// - Rosace guillochée : gravure fine propre à chaque grade (nombre de lobes = branches du
//   cercle magique du grade). Remplace rayons, damiers et motifs plaqués.
// - Arche : la fenêtre de l'ancienne carte de mage, seul cadre de portrait du site.
// - Jauges gravées et rosace des capacités : statistiques lisibles, sans gemmes.
// - Plaque de logo : un logo clair est posé sur de l'encre, un logo sombre sur du papier.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { parisNow, seasonOf, SEASON_PARTICLES } from "../../../../lib/ambiance";
import { EXPORT_KINDS, KIND_FORMATS, KIND_LABEL, FORMAT_LABEL, FORMAT_DIM, type ExportFormat } from "../../../../lib/export/options";
import type { ASData, ASMember } from "../data";
import { Cover, RankGlyph, Shot, pad3 } from "../kit";

export type Face = "anime" | "real";

export const heroName = (m: ASMember) => m.name.replace(/\s*\(.*?\)\s*/g, " ").trim();
/** Nom en titre : un titre court (« Dr », « Don ») passe au-dessus, le reste en une ou deux lignes. */
export function heroLines(m: ASMember): { pre: string | null; lines: string[] } {
  const w = heroName(m).split(/\s+/);
  const pre = w.length > 1 && w[0].length <= 3 && /^(dr|don|mr|mme|st)$/i.test(w[0]) ? w.shift()! : null;
  if (w.length < 2) return { pre, lines: [w.join(" ")] };
  let best = 1, diff = Infinity;
  for (let i = 1; i < w.length; i++) { const d = Math.abs(w.slice(0, i).join(" ").length - w.slice(i).join(" ").length); if (d < diff) { diff = d; best = i; } }
  return { pre, lines: [w.slice(0, best).join(" "), w.slice(best).join(" ")] };
}
export const paren = (m: ASMember) => /\(\s*(.*?)\s*\)/.exec(m.name)?.[1] ?? null;
export const aliasOf = (m: ASMember) => m.alias || paren(m);
export const flushOf = (m: ASMember) => !!m.cut && m.cut.box[1] <= 1;
/** Variables du grade : métal clair et sombre de la matière, papier, couleur du grade. */
export const gradeVars = (m: ASMember) => ({
  "--acc": m.accent, "--m1": m.mat.fr1, "--m2": m.mat.fr2, "--paper": m.mat.paper, "--liner": m.mat.liner ?? m.mat.fr2,
}) as CSSProperties;

/* ───────── Rosace guillochée ───────── */

/** Anneaux ondulés croisés (deux familles en opposition de phase) : la moirure des billets
 *  et des cadrans gravés. `lobes` vient du grade, donc deux grades n'ont pas la même rosace. */
function rosettePaths(lobes: number, rings: number, r0: number, r1: number, amp: number) {
  const out: string[] = [];
  for (const dir of [1, -1]) {
    for (let k = 0; k < rings; k++) {
      const R = r0 + ((r1 - r0) * k) / Math.max(1, rings - 1);
      const ph = (dir * k * Math.PI * 2) / rings;
      let d = "";
      for (let i = 0; i <= 240; i++) {
        const t = (i / 240) * Math.PI * 2;
        const r = R + amp * Math.sin(lobes * 2 * t + ph);
        d += `${i ? "L" : "M"}${(500 + r * Math.cos(t)).toFixed(1)} ${(500 + r * Math.sin(t)).toFixed(1)}`;
      }
      out.push(`${d}Z`);
    }
  }
  return out;
}

export function Rosace({ m, className = "", rings = 18, spin = false }: { m: ASMember; className?: string; rings?: number; spin?: boolean }) {
  const paths = useMemo(() => rosettePaths(m.points, rings, 150, 470, 26), [m.points, rings]);
  const inner = useMemo(() => rosettePaths(m.points + 3, 8, 60, 140, 12), [m.points]);
  return (
    <svg className={`d2-ros${spin ? " is-spin" : ""} ${className}`} viewBox="0 0 1000 1000" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.1" vectorEffect="non-scaling-stroke">
        {paths.map((d, i) => <path key={i} d={d} vectorEffect="non-scaling-stroke" />)}
        {inner.map((d, i) => <path key={`i${i}`} d={d} vectorEffect="non-scaling-stroke" />)}
        <circle cx="500" cy="500" r="486" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <circle cx="500" cy="500" r="476" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}

/* ───────── Personnage en scène ───────── */

/** Détourage libre quand il est entier ; sinon (buste coupé, pas de détourage, Réel) le
 *  portrait entre dans l'arche, jamais un bord plat qui flotte. */
export function Stage({ m, face, eager = false, className = "", forceArch = false }: { m: ASMember; face: Face; eager?: boolean; className?: string; forceArch?: boolean }) {
  const free = face === "anime" && m.cut && !flushOf(m) && !forceArch;
  if (free) return <div className={`d2-stage is-free ${className}`}><Shot m={m} kind="cut" eager={eager} className="d2-cut" /></div>;
  const kind = face === "real" ? (m.real ? "real" : "anime") : m.cut ? "cut" : "anime";
  return (
    <div className={`d2-stage is-arch ${className}`}>
      <div className="d2-arch">
        <Rosace m={m} className="d2-arch__ros" rings={12} />
        <Shot m={m} kind={kind} eager={eager} className={kind === "cut" ? "d2-cut" : "d2-full"} />
      </div>
    </div>
  );
}

/** Le visage du membre en très grand, désaturé et teinté par le grade : le décor vient de son
 *  propre portrait (aucune image tierce). */
export function Regard({ m, face, className = "" }: { m: ASMember; face: Face; className?: string }) {
  const src = face === "real" ? m.real ?? m.anime : m.anime ?? m.real;
  if (!src) return null;
  const pos = face === "real" && m.real ? m.realPos : m.animePos;
  // eslint-disable-next-line @next/next/no-img-element
  return <span className={`d2-regard ${className}`} aria-hidden="true"><img src={src} alt="" loading="lazy" decoding="async" style={{ objectPosition: pos }} /></span>;
}

/* ───────── Capacités ───────── */

const STATS = [["force", "Force"], ["vitesse", "Vitesse"], ["technique", "Technique"]] as const;

/** Trois règles graduées de 0 à 100 : le chiffre, la mesure, rien d'autre. */
export function StatRules({ m, className = "" }: { m: ASMember; className?: string }) {
  if (!m.stats) return null;
  return (
    <dl className={`d2-rules ${className}`}>
      {STATS.map(([k, l]) => (
        <div key={k} style={{ "--v": m.stats![k] } as CSSProperties}>
          <dt>{l}</dt>
          <dd><b>{m.stats![k]}</b><span className="d2-rule" aria-hidden="true"><i /></span></dd>
        </div>
      ))}
    </dl>
  );
}

/** Triangle des trois capacités posé sur la rosace : la forme dit le profil du personnage. */
export function StatRose({ m, className = "" }: { m: ASMember; className?: string }) {
  if (!m.stats) return null;
  const ax = [-90, 30, 150].map((a) => (a * Math.PI) / 180);
  const pt = (i: number, v: number) => `${(100 + Math.cos(ax[i]) * v * 0.78).toFixed(1)},${(100 + Math.sin(ax[i]) * v * 0.78).toFixed(1)}`;
  const vals = STATS.map(([k]) => m.stats![k]);
  return (
    <figure className={`d2-srose ${className}`}>
      <svg viewBox="0 0 200 200" role="img" aria-label={STATS.map(([, l], i) => `${l} ${vals[i]}`).join(", ")}>
        {[25, 50, 75, 100].map((g) => <polygon key={g} points={[0, 1, 2].map((i) => pt(i, g)).join(" ")} className="g" />)}
        {[0, 1, 2].map((i) => <line key={i} x1="100" y1="100" x2={pt(i, 100).split(",")[0]} y2={pt(i, 100).split(",")[1]} className="g" />)}
        <polygon points={vals.map((v, i) => pt(i, v)).join(" ")} className="v" />
      </svg>
      {STATS.map(([, l], i) => <figcaption key={l} className={`d2-srose__l l${i}`}><b>{vals[i]}</b>{l}</figcaption>)}
    </figure>
  );
}

/* ───────── Logos ───────── */

/** Logo sur une plaque adaptée à sa tonalité : jamais un logo blanc sur une matière claire. */
export function LogoPlate({ src, tone, label, className = "" }: { src: string | null; tone: ASMember["seriesTone"]; label: string; className?: string }) {
  if (!src) return null;
  return (
    <figure className={`d2-logo is-${tone ?? "mixed"} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span><img src={src} alt="" loading="eager" decoding="async" /></span>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export function Logos({ m, className = "" }: { m: ASMember; className?: string }) {
  return (
    <div className={`d2-logos ${className}`}>
      <LogoPlate src={m.series?.logo ?? null} tone={m.seriesTone} label={m.series ? `Personnage tiré de ${m.series.title}` : "Personnage tiré de"} />
      <LogoPlate src={m.rankLogo} tone={m.rankTone} label={`Anime du grade ${m.rank}`} />
    </div>
  );
}

/* ───────── Médaillon et numéro ───────── */

export function Medal({ m, className = "" }: { m: ASMember; className?: string }) {
  return <span className={`d2-medal ${className}`} title={m.rank}><RankGlyph rank={m.rank} /></span>;
}
export function Numero({ m, className = "" }: { m: ASMember; className?: string }) {
  return <span className={`d2-no ${className}`}><small>N°</small>{pad3(m.no)}<i>{m.roman}</i></span>;
}

/* ───────── Bascule Anime / Réel ───────── */

export function FaceSwitch({ face, setFace, m, className = "" }: { face: Face; setFace: (f: Face) => void; m?: ASMember; className?: string }) {
  return (
    <div className={`d2-face ${className}`} role="group" aria-label="Portrait affiché">
      {(["anime", "real"] as const).map((f) => (
        <button key={f} type="button" aria-pressed={face === f} disabled={f === "real" && m ? !m.real : false} onClick={() => setFace(f)}>{f === "anime" ? "Anime" : "Réel"}</button>
      ))}
    </div>
  );
}

/* ───────── Particules de saison ───────── */

export function Saison({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const g = cv.getContext("2d"); if (!g) return;
    const S = SEASON_PARTICLES[seasonOf(parisNow().date)];
    let w = 0, h = 0, raf = 0, on = true;
    const size = () => { const r = cv.getBoundingClientRect(); const k = Math.min(2, devicePixelRatio || 1); w = r.width; h = r.height; cv.width = w * k; cv.height = h * k; g.setTransform(k, 0, 0, k, 0, 0); };
    size();
    const ps = Array.from({ length: Math.round(Math.min(28, Math.max(10, (w * h) / 40000))) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 2 + Math.random() * 4, a: Math.random() * 6.3, s: 0.4 + Math.random() * 0.7, c: S.colors[Math.floor(Math.random() * S.colors.length)] }));
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) raf = requestAnimationFrame(tick); });
    io.observe(cv);
    function tick() {
      raf = 0; if (!on) return;
      g!.clearRect(0, 0, w, h);
      for (const p of ps) {
        p.y += S.fall * p.s; p.x += Math.sin(p.a) * S.drift * 0.6; p.a += 0.01;
        if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
        g!.globalAlpha = 0.7; g!.fillStyle = p.c; g!.beginPath();
        if (S.shape === "petal" || S.shape === "leaf") g!.ellipse(p.x, p.y, p.r, p.r * 0.55, p.a, 0, 6.3); else g!.arc(p.x, p.y, p.r * 0.5, 0, 6.3);
        g!.fill();
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    addEventListener("resize", size);
    return () => { cancelAnimationFrame(raf); io.disconnect(); removeEventListener("resize", size); };
  }, []);
  return <canvas ref={ref} className={`d2-saison ${className}`} aria-hidden="true" />;
}

/* ───────── Générique du jour ───────── */

export function Generique({ data, className = "" }: { data: ASData; className?: string }) {
  const s = data.song;
  if (!s) return null;
  return (
    <a className={`d2-gen ${className}`} href="/generiques">
      {s.cover ? <Cover src={s.cover} title={s.anime} /> : <span className="d2-gen__ph" aria-hidden="true" />}
      <span><small>Générique du jour</small><b>{s.title}</b><i>{s.anime} · {s.artist}</i></span>
    </a>
  );
}

/* ───────── Téléchargement et partage ───────── */

export function Download({ m, face }: { m: ASMember; face: Face }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${location.origin}/membres/${m.id}`;
    try {
      if (navigator.share) await navigator.share({ title: m.name, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    } catch { /* partage annulé */ }
  };
  const href = (kind: string, f: ExportFormat, type: string) => `/api/export/member?id=${m.id}&kind=${kind}&format=${f}&face=${face === "real" ? "reel" : "anime"}&type=${type}&download=1`;
  return (
    <section className="d2-dl" aria-label="Télécharger et partager">
      <h3>Télécharger</h3>
      <ul>
        {EXPORT_KINDS.map((k) => (
          <li key={k}>
            <b>{KIND_LABEL[k]}</b>
            <span>
              {KIND_FORMATS[k].map((f) => (
                <a key={f} href={href(k, f, f === "a4" ? "pdf" : "png")} title={FORMAT_DIM[f]}>{FORMAT_LABEL[f]}</a>
              ))}
              {KIND_FORMATS[k].includes("post") && <a href={href(k, "post", "jpeg")}>JPEG</a>}
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="d2-btn" onClick={share}>{copied ? "Lien copié" : "Partager la fiche"}</button>
    </section>
  );
}

/* ───────── Dossier (sous la ligne de flottaison, commun aux trois écrans Personnage) ───────── */

export function Dossier({ m, face, tone }: { m: ASMember; face: Face; tone: "dark" | "paper" }) {
  return (
    <div className={`d2-dos is-${tone}`}>
      <section className="d2-dos__bio">
        <h3>Biographie</h3>
        <p>{m.bio}</p>
        <dl className="d2-dos__id">
          {m.country && <div><dt>Pays</dt><dd>{m.country}</dd></div>}
          {m.birthday && <div><dt>Anniversaire</dt><dd>{m.birthday}</dd></div>}
          <div><dt>Génération</dt><dd>{m.generation}</dd></div>
          <div><dt>Matière</dt><dd>{m.material}</dd></div>
        </dl>
      </section>
      {m.awardsFull.length > 0 && (
        <section className="d2-dos__aw">
          <h3>Distinctions <small>{m.awardsFull.length}</small></h3>
          <ol>{m.awardsFull.map((a, i) => <li key={i}><b>{a.title}</b>{a.year ? <i>{a.year}</i> : null}{a.description ? <span>{a.description}</span> : null}</li>)}</ol>
        </section>
      )}
      {m.works.length > 0 && (
        <section className="d2-dos__works">
          <h3>Favoris <small>{m.works.length}</small></h3>
          <ul>{m.works.slice(0, 8).map((w, i) => <li key={i}><Cover src={w.cover} title={w.title} /><span>{w.title}</span></li>)}</ul>
        </section>
      )}
      <section className="d2-dos__music">
        <h3>Musique <small>{m.tracks.length}</small></h3>
        {m.tracks.length ? <ol>{m.tracks.slice(0, 5).map((t, i) => <li key={i}><b>{t.title}</b>{t.artist && <i>{t.artist}</i>}</li>)}</ol> : <p className="d2-empty">Aucun titre enregistré.</p>}
      </section>
      <section className="d2-dos__rel">
        <h3>Liens de la Guilde</h3>
        <p className="d2-empty">Aucune relation validée pour l’instant.</p>
      </section>
      <Logos m={m} className="d2-dos__logos" />
      <Download m={m} face={face} />
    </div>
  );
}

/** Attend que toutes les images d'une carte soient décodées : `data-ready="ok"`, ou
 *  `data-ready="error"` si un portrait enregistré n'a pas pu être chargé. Un export ne doit
 *  partir qu'avec `ok` (voir scripts de capture du studio). */
export function useReady<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    let live = true;
    const check = async () => {
      const imgs = [...el.querySelectorAll("img")];
      const res = await Promise.all(imgs.map((i) => (i.complete && i.naturalWidth > 0 ? Promise.resolve(true) : i.decode().then(() => i.naturalWidth > 0, () => false))));
      if (!live) return;
      // Portrait enregistré mais remplacé par l'emblème (échec de chargement) : pas exportable.
      const missing = el.querySelector("[data-missing]");
      el.dataset.ready = res.every(Boolean) && !missing ? "ok" : "error";
    };
    el.dataset.ready = "wait";
    check();
    const mo = new MutationObserver(() => { el.dataset.ready = "wait"; check(); });
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["src"] });
    return () => { live = false; mo.disconnect(); };
  }, []);
  return ref;
}

export function Kicker({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`d2-kick ${className}`}>{children}</p>;
}
