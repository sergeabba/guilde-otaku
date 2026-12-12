"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { findBySlug, shortSlug, slugOf } from "../../lib/atelier-slug";
import { useBackClose } from "../hooks/useBackClose";
import { createPortal, flushSync } from "react-dom";
import Image from "../components/GImage";
import { ArrowDown, ArrowRight, ChevronLeft, ChevronRight, Cpu, Download, ExternalLink, Heart, Maximize2, Minimize2, Play, Share2, Shuffle, X } from "lucide-react";
import Link from "next/link";
import type { Salle } from "../../lib/atelier-salles";
import GuildeHeader from "../components/GuildeHeader";
import { useFavorites } from "../hooks/useFavorites";
import { useShare } from "../hooks/useShare";
import { viewTransition } from "../../lib/view-transition";
import { applyPalette, paletteOf } from "../../lib/palette";
import { fetchMembers } from "../utils/dataAdapter";
import type { Member } from "../../data/members";
import { loadPortraitPalette } from "../../lib/palette";
import { resolveTheme, type AutoPalette } from "../../lib/member-theme";
import { objectPosition } from "../../lib/member-extras";
import { rankAccents, rankRomaji } from "../config/ranks";
import "./atelier.css";
import "./atelier-salles.css";

interface AtelierImage {
  id: string | number | null;
  filename: string;
  url: string;
  title: string;
  description: string;
  prompt: string;
  category: string;
  universe: string;
  accent: string;
  size: string;
  /** Vidéo de la Guilde (dossier Google Drive du Cinéma). */
  video?: { id: string; durationMs: number | null; collection: string };
}

interface DriveVideo { id: string; title: string; description: string | null; thumb: string | null; durationMs: number | null; collection: string }
const VIDEO_CATEGORY = "Vidéo";
const fromDrive = (v: DriveVideo): AtelierImage => ({
  id: null, filename: `drive:${v.id}`, url: v.thumb ?? "", title: v.title, description: v.description ?? "", prompt: "",
  category: VIDEO_CATEGORY, universe: v.collection, accent: "#e8412c", size: "", video: { id: v.id, durationMs: v.durationMs, collection: v.collection },
});
const drivePlayer = (id: string) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`;
const duration = (ms: number | null) => { if (!ms) return null; const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

// Ordre d'affichage des catégories connues ; les autres suivent, telles que saisies.
const KNOWN_ORDER = ["Création", "Portrait", "Scène", "VFX", "Vidéo"];
const safeColor = (c?: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : "#dfb75b");
/** Identifiant stable d'une œuvre : son nom de fichier (l'id de base peut manquer). */
const keyOf = (w: AtelierImage) => w.filename;
const itemOf = (w: AtelierImage) => ({ title: w.title || w.filename, key: keyOf(w) });

// Même `sizes` pour la planche et la couche basse de la visionneuse : le navigateur
// choisit alors le même fichier, déjà en cache, et l'agrandissement est immédiat.
const PLATE_SIZES = "(max-width: 359px) 100vw, (max-width: 899px) 50vw, (max-width: 1499px) 33vw, 25vw";
const VIEW_SIZES = "(min-width: 900px) 70vw, 100vw";

// Nombre de colonnes du mur. Répartition en ligne (1, 2, 3… de gauche à droite),
// stable quand une image finit de charger, contrairement aux colonnes CSS.
const COL_QUERIES: [string, number][] = [["(min-width: 1500px)", 4], ["(min-width: 900px)", 3], ["(min-width: 360px)", 2]];
const subscribeCols = (cb: () => void) => {
  const mqs = COL_QUERIES.map(([q]) => window.matchMedia(q));
  mqs.forEach((m) => m.addEventListener("change", cb));
  return () => mqs.forEach((m) => m.removeEventListener("change", cb));
};
const readCols = () => COL_QUERIES.find(([q]) => window.matchMedia(q).matches)?.[1] ?? 1;
const useColumns = () => useSyncExternalStore(subscribeCols, readCols, () => 3);

/** Image d'une œuvre sur la page (mur, salle ou affiche) : de préférence celle qui est à l'écran. */
const plateImg = (key: string) => {
  const all = [...document.querySelectorAll<HTMLImageElement>(`[data-key="${CSS.escape(key)}"] img`)];
  return all.find((img) => onScreen(img)) ?? all[0] ?? null;
};
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV"];
const ratioOf = (img: HTMLImageElement | null) => (img && img.naturalWidth ? img.naturalWidth / img.naturalHeight : null);
const onScreen = (el: Element | null, margin = 0) => {
  const r = el?.getBoundingClientRect();
  return !!r && r.bottom > -margin && r.top < window.innerHeight + margin && r.width > 0;
};
/** Attend que l'image de la visionneuse soit décodée (au plus `max` ms) avant la photo d'arrivée. */
const decoded = (max = 260) => {
  const img = document.querySelector<HTMLImageElement>(".at-art img");
  if (!img) return Promise.resolve();
  return Promise.race([img.decode().catch(() => {}), new Promise<void>((r) => setTimeout(r, max))]);
};
/** Mélange de Fisher-Yates (appelé au chargement, jamais pendant le rendu). */
const shuffled = <T,>(list: T[]) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = <T,>(list: T[], n: number) => [...list].sort(() => Math.random() - 0.5).slice(0, n);

export default function AtelierClient() {
  const [images, setImages] = useState<AtelierImage[] | null>(null);
  const [salles, setSalles] = useState<Salle[]>([]);
  // Membres des salles personnelles : leur thème habille la salle (portrait, couleurs, grade).
  const [roomMembers, setRoomMembers] = useState<Map<number, Member>>(new Map());
  const [afficheKeys, setAfficheKeys] = useState<string[]>([]);
  /** Salle parcourue dans la visionneuse (null : toute la galerie). */
  const [scope, setScope] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [activeFilter, setActiveFilter] = useState("Tout");
  const [favOnly, setFavOnly] = useState(false);
  const [open, setOpenState] = useState<{ key: string; ratio: number | null } | null>(null);
  const { toggle, isFavorite, count: favCount } = useFavorites("atelier");
  const { share, notify, Toast } = useShare();
  const pendingLink = useRef<string | null>(null);
  const cols = useColumns();
  const openKey = open?.key ?? null;

  const load = useCallback(() => {
    setError(false);
    setImages(null);
    // Les vidéos Drive sont un bonus : si Drive ne répond pas, les images s'affichent quand même.
    const videos = fetch("/api/atelier/videos").then((r) => (r.ok ? r.json() : { videos: [] })).then((d) => ((d.videos ?? []) as DriveVideo[]).map(fromDrive)).catch(() => [] as AtelierImage[]);
    fetch("/api/atelier")
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(async (data) => { const list: AtelierImage[] = data.images ?? []; // Ordre aléatoire à chaque visite (images et vidéos mêlées).
        setImages(shuffled([...list, ...(await videos)]));
        setSalles(Array.isArray(data.salles) ? data.salles : []);
        setAfficheKeys(Array.isArray(data.affiche) && data.affiche.length ? data.affiche : pick(list, 3).map(keyOf)); })
      .catch(() => { setError(true); setImages([]); });
  }, []);

  useEffect(() => {
    if (!salles.some((sa) => sa.memberId)) return;
    let live = true;
    void fetchMembers().then((list) => { if (live) setRoomMembers(new Map(list.map((m) => [m.id, m]))); }).catch(() => {});
    return () => { live = false; };
  }, [salles]);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    pendingLink.current = sp.get("f") ? `f:${sp.get("f")}` : sp.get("oeuvre");
    load();
  }, [load]);

  const indexOf = useMemo(() => new Map((images ?? []).map((w, i) => [keyOf(w), i])), [images]);

  const categories = useMemo(() => {
    const present = [...new Set((images ?? []).map((w) => w.category).filter(Boolean))];
    return [...KNOWN_ORDER.filter((c) => present.includes(c)), ...present.filter((c) => !KNOWN_ORDER.includes(c)).sort()];
  }, [images]);

  const filtered = useMemo(
    () => (images ?? []).filter((w) => (activeFilter === "Tout" || w.category === activeFilter) && (!favOnly || isFavorite(keyOf(w)))),
    [images, activeFilter, favOnly, isFavorite]
  );

  // Lien court de chaque futilité (titre, sans nom de fichier) : /f/<slug>, ou ?f=<slug> ici.
  const slugFor = useCallback((key: string) => {
    const all = (images ?? []).map(itemOf);
    const it = all.find((x) => x.key === key);
    return it ? shortSlug(it, all) : null;
  }, [images]);
  const setOpen = useCallback((key: string | null, ratio: number | null = null) => {
    setOpenState(key ? { key, ratio } : null);
    const url = new URL(window.location.href);
    url.searchParams.delete("oeuvre");
    const slug = key ? slugFor(key) : null;
    if (slug) url.searchParams.set("f", slug); else url.searchParams.delete("f");
    window.history.replaceState({}, "", url);
  }, [slugFor]);

  // Lien profond : /atelier?f=titre-court (ou l'ancien ?oeuvre=nom-du-fichier)
  useEffect(() => {
    if (!images || !pendingLink.current) return;
    const wanted = pendingLink.current;
    pendingLink.current = null;
    const found = wanted.startsWith("f:")
      ? findBySlug(wanted.slice(2), images, itemOf)
      : images.find((w) => keyOf(w) === wanted || String(w.id) === wanted);
    if (found) setOpenState({ key: keyOf(found), ratio: null });
  }, [images]);

  // La visionneuse parcourt la liste filtrée ; une œuvre ouverte par lien reste visible même hors filtre.
  const byKey = useMemo(() => new Map((images ?? []).map((w) => [keyOf(w), w])), [images]);
  const salleWorks = useCallback((s: Salle) => s.keys.map((k) => byKey.get(k)).filter((w): w is AtelierImage => !!w), [byKey]);
  const scopeSalle = scope ? salles.find((s) => s.id === scope) ?? null : null;
  const viewList = useMemo(() => {
    if (!openKey || !images) return filtered;
    if (scopeSalle) { const list = salleWorks(scopeSalle); if (list.some((w) => keyOf(w) === openKey)) return list; }
    return filtered.some((w) => keyOf(w) === openKey) ? filtered : images;
  }, [filtered, images, openKey, scopeSalle, salleWorks]);
  const affiche = afficheKeys.map((k) => byKey.get(k)).filter((w): w is AtelierImage => !!w);
  const openIdx = openKey ? viewList.findIndex((w) => keyOf(w) === openKey) : -1;
  const current = openIdx >= 0 ? viewList[openIdx] : null;
  const neighbours = current && viewList.length > 1
    ? [viewList[(openIdx + 1) % viewList.length], viewList[(openIdx - 1 + viewList.length) % viewList.length]]
    : [];

  // ── Transitions ───────────────────────────────────────────────────────────
  // Ouverture : la planche touchée s'envole et devient l'image plein écran.
  const openWork = useCallback((w: AtelierImage, source?: HTMLImageElement | null, salle: string | null = null) => {
    setScope(salle);
    const img = source ?? plateImg(keyOf(w));
    viewTransition({
      kind: "at-open",
      from: onScreen(img) ? [[img, "at-art"]] : [],
      update: async () => { flushSync(() => setOpen(keyOf(w), ratioOf(img))); await decoded(); },
      to: () => [[document.querySelector(".at-art"), "at-art"]],
    });
  }, [setOpen]);

  // Fermeture : l'image revient se poser dans sa planche si elle est à l'écran.
  const close = useCallback(() => {
    const key = openKey;
    viewTransition({
      kind: "at-close",
      from: [[document.querySelector(".at-art"), "at-art"]],
      update: () => flushSync(() => setOpen(null)),
      to: () => { const img = key ? plateImg(key) : null; return onScreen(img) ? [[img, "at-art"]] : []; },
    });
  }, [openKey, setOpen]);

  // Œuvre suivante / précédente : la planche glisse dans le sens choisi (ou du geste).
  const step = useCallback((dir: 1 | -1) => {
    if (openIdx < 0 || viewList.length < 2) return;
    const next = viewList[(openIdx + dir + viewList.length) % viewList.length];
    viewTransition({
      kind: dir > 0 ? "at-next" : "at-prev",
      from: [[document.querySelector(".at-frame"), "at-frame"]],
      update: async () => {
        const frame = document.querySelector<HTMLElement>(".at-frame");
        if (frame) { frame.style.transform = ""; frame.style.opacity = ""; }
        flushSync(() => setOpen(keyOf(next), ratioOf(plateImg(keyOf(next)))));
        await decoded();
      },
      to: () => [[document.querySelector(".at-frame"), "at-frame"]],
    });
  }, [openIdx, viewList, setOpen]);

  // Pellicule : saut direct vers une œuvre de la liste parcourue.
  const jump = useCallback((key: string) => {
    if (key === openKey) return;
    const target = viewList.findIndex((w) => keyOf(w) === key);
    viewTransition({
      kind: target > openIdx ? "at-next" : "at-prev",
      from: [[document.querySelector(".at-frame"), "at-frame"]],
      update: async () => { flushSync(() => setOpen(key, ratioOf(plateImg(key)))); await decoded(); },
      to: () => [[document.querySelector(".at-frame"), "at-frame"]],
    });
  }, [openKey, openIdx, viewList, setOpen]);

  // Filtres : chaque planche visible glisse vers sa nouvelle place ; les autres
  // apparaissent ou s'effacent. Seules les planches proches de l'écran sont suivies.
  const visiblePlates = () =>
    [...document.querySelectorAll<HTMLElement>(".at-plate")].filter((el) => onScreen(el, 200)).map((el) => [el, `atp-${el.dataset.k}`] as [HTMLElement, string]);
  const refilter = (fn: () => void) => viewTransition({ kind: "at-filter", from: visiblePlates(), update: () => flushSync(fn), to: visiblePlates });

  const download = async (w: AtelierImage) => {
    try {
      const res = await fetch(w.url);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${slugOf(w.title || "futilite")}.${(w.filename.match(/\.([a-z0-9]{3,4})$/i)?.[1] ?? "jpg").toLowerCase()}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      notify("Image téléchargée");
    } catch {
      // Hébergement qui refuse la lecture directe : on ouvre l'image, à enregistrer depuis le navigateur.
      window.open(w.url, "_blank", "noopener,noreferrer");
    }
  };

  const loading = images === null;
  const total = images?.length ?? 0;
  const hasFilters = activeFilter !== "Tout" || favOnly;
  const columns = Array.from({ length: cols }, (_, c) => filtered.map((w, i) => ({ w, i })).filter(({ i }) => i % cols === c));

  return (
    <div className="gk-page tone-dark at-page">
      <GuildeHeader activePage="atelier" accentColor="#dfb75b" bgColor="#101014" tone="dark" />

      <main className="gk-wrap at-main" style={{ maxWidth: 1560, paddingBottom: "clamp(56px, 9vw, 110px)" }}>
        <section className="at-expo" aria-labelledby="at-title">
          <div className="at-expo-head gk-reveal">
            <div className="gk-hero-kicker">
              <p className="gk-chapter"><b>08</b><span>L&apos;ARTBOOK DE LA GUILDE</span></p>
              <span className="gk-jp" aria-hidden="true">Kōbō</span>
            </div>
            <h1 id="at-title" className="gk-display at-title">Les futilités <span className="gk-inked">de la Guilde</span></h1>
            <p className="gk-body at-lede">
              La galerie expérimentale de la Guilde Otaku : des créations générées par intelligence artificielle,
              accrochées salle par salle, avec le prompt qui les a fait naître.
            </p>
            {total > 0 && (
              <p className="at-expo-meta">
                <span><b>{images!.filter((w) => !w.video).length}</b> œuvres</span>
                {salles.length > 0 && <span><b>{salles.length}</b> salles</span>}
                {images!.some((w) => w.video) && <span><b>{images!.filter((w) => w.video).length}</b> vidéos</span>}
              </p>
            )}
            {total > 0 && (
              <div className="at-expo-cta">
                <a className="gk-btn" href={salles.length ? "#salles" : "#reserve"}><ArrowDown size={16} aria-hidden="true" /> {salles.length ? "Visiter les salles" : "Voir les œuvres"}</a>
                {filtered.length > 1 && (
                  <button type="button" className="gk-btn gk-btn--ghost" onClick={() => openWork(filtered[Math.floor(Math.random() * filtered.length)])}>
                    <Shuffle size={16} aria-hidden="true" /> Une au hasard
                  </button>
                )}
              </div>
            )}
          </div>
          {loading ? (
            <div className="at-affiche" aria-hidden="true"><div className="at-aff is-main gk-skel" /><div className="at-aff gk-skel" /><div className="at-aff gk-skel" /></div>
          ) : affiche.length > 0 && (
            <div className="at-affiche" role="group" aria-label="À l'affiche">
              {affiche.map((w, i) => (
                <figure key={keyOf(w)} className={`at-aff${i === 0 ? " is-main" : ""}`} data-key={keyOf(w)} style={{ "--i": i, "--at": safeColor(w.accent) } as React.CSSProperties}>
                  <button type="button" className="at-aff-img" onClick={(e) => openWork(w, e.currentTarget.querySelector("img"))} aria-label={`Agrandir ${w.title}`}>
                    <Image src={w.url} alt="" fill sizes={i === 0 ? "(min-width: 1000px) 34vw, 92vw" : "(min-width: 1000px) 18vw, 45vw"} priority onLoad={(e) => applyPalette(e.currentTarget.closest<HTMLElement>(".at-aff"), paletteOf(e.currentTarget, keyOf(w)))} />
                  </button>
                  <figcaption className="at-cartel">
                    {i === 0 && <span className="at-cartel-tag">À l&apos;affiche</span>}
                    <strong>{w.title}</strong>
                    <small>{w.category}</small>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </section>

        {!loading && salles.length > 0 && (
          <>
            <nav id="salles" className="at-plan" aria-label="Plan de l'exposition">
              <p className="at-plan-label">Plan de l&apos;exposition</p>
              <ol>
                {salles.map((sa, i) => {
                  const first = byKey.get(sa.keys[0]);
                  return (
                    <li key={sa.id} style={{ "--at": safeColor(first?.accent) } as React.CSSProperties}>
                      <a href={`#salle-${sa.id}`}>
                        <span className="at-plan-no">{ROMAN[i] ?? i + 1}</span>
                        <span className="at-plan-t">{sa.title}</span>
                        <span className="at-plan-n">{sa.keys.length}</span>
                        {first && <span className="at-plan-thumb" aria-hidden="true"><Image src={first.url} alt="" fill sizes="64px" /></span>}
                      </a>
                    </li>
                  );
                })}
              </ol>
            </nav>
            {salles.map((sa, i) => (
              <SalleView key={sa.id} salle={sa} index={i} works={salleWorks(sa)} member={sa.memberId ? roomMembers.get(sa.memberId) : undefined} sceneIndex={salles.filter((x) => !x.memberId).indexOf(sa)} onOpen={(w, img) => openWork(w, img, sa.id)} />
            ))}
          </>
        )}

        <div id="reserve" className="at-reserve-head">
          <p className="at-salle-no" aria-hidden="true">{salles.length ? ROMAN[salles.length] ?? salles.length + 1 : "I"}</p>
          <div>
            <h2 className="at-salle-title">La réserve</h2>
            <p className="at-salle-intro">Toutes les œuvres, dans un ordre nouveau à chaque visite. Filtre par catégorie ou retrouve tes favoris.</p>
          </div>
        </div>

        {!loading && total > 0 && (
          <div className="at-tools">
            <div className="gk-chips" role="group" aria-label="Filtrer par catégorie">
              <button type="button" className="gk-chip" aria-pressed={activeFilter === "Tout"} onClick={() => refilter(() => setActiveFilter("Tout"))}>
                <span>Tout <small>{total}</small></span>
              </button>
              {categories.map((cat) => (
                <button key={cat} type="button" className="gk-chip" aria-pressed={activeFilter === cat} onClick={() => refilter(() => setActiveFilter(cat))}>
                  <span>{cat} <small>{images!.filter((w) => w.category === cat).length}</small></span>
                </button>
              ))}
            </div>
            <div className="at-tools-end">
              <button type="button" className="gk-chip" aria-pressed={favOnly} onClick={() => refilter(() => setFavOnly((v) => !v))}>
                <Heart size={15} aria-hidden="true" fill={favOnly ? "currentColor" : "none"} />
                <span>Mes favoris <small>{favCount}</small></span>
              </button>
              {filtered.length > 1 && (
                <button type="button" className="gk-chip" onClick={() => openWork(filtered[Math.floor(Math.random() * filtered.length)])}>
                  <Shuffle size={15} aria-hidden="true" />
                  <span>Une au hasard</span>
                </button>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <div className="at-wall" role="status" aria-label="Chargement de la galerie">
            {Array.from({ length: cols }, (_, c) => (
              <div key={c} className="at-col">
                {[1.3, 0.9, 1.15].map((r, i) => <div key={i} className="gk-skel" style={{ aspectRatio: `1 / ${(r + c * 0.17) % 0.6 + 0.9}` }} />)}
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="gk-empty" style={{ marginTop: 24 }}>
            <div className="gk-empty-glyph" aria-hidden="true">Heiten</div>
            <h3>La galerie est fermée</h3>
            <p>La galerie n&apos;a pas pu être chargée. Vérifie ta connexion puis réessaie.</p>
            <button type="button" className="gk-btn" onClick={load}>Réessayer</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="gk-empty" style={{ marginTop: 24 }}>
            <div className="gk-empty-glyph" aria-hidden="true">Hakushi</div>
            <h3>{total === 0 ? "Page blanche" : favOnly && favCount === 0 ? "Aucun favori pour l'instant" : "Rien dans ce tiroir"}</h3>
            <p>
              {total === 0
                ? "Aucune création n'est encore exposée."
                : favOnly && favCount === 0
                  ? "Touche le cœur d'une œuvre pour la garder ici. Tes favoris restent sur cet appareil."
                  : "Aucune œuvre ne correspond à ces filtres."}
            </p>
            {hasFilters && <button type="button" className="gk-btn" onClick={() => refilter(() => { setActiveFilter("Tout"); setFavOnly(false); })}>Tout réafficher</button>}
          </div>
        ) : (
          <div className="at-wall">
            {columns.map((col, c) => (
              <div key={c} className="at-col">
                {col.map(({ w, i }) => {
                  const fav = isFavorite(keyOf(w));
                  return (
                    <article key={keyOf(w)} className="at-plate" data-key={keyOf(w)} data-k={indexOf.get(keyOf(w))} style={{ "--at": safeColor(w.accent) } as React.CSSProperties}>
                      <div className="at-card">
                        <button
                          type="button"
                          className="at-fav no-min"
                          aria-pressed={fav}
                          onClick={() => toggle(keyOf(w))}
                          aria-label={fav ? `Retirer ${w.title} des favoris` : `Ajouter ${w.title} aux favoris`}
                        >
                          <Heart size={17} fill={fav ? "currentColor" : "none"} aria-hidden="true" />
                        </button>
                        <button type="button" className="at-plate-open" onClick={() => openWork(w)} aria-label={w.video ? `Regarder ${w.title}` : `Agrandir ${w.title}`}>
                          <div className={`at-plate-img${w.video ? " is-video" : ""}`}>
                            <span className="at-plate-no" aria-hidden="true">{w.video ? "Vidéo" : `Planche ${String(i + 1).padStart(2, "0")}`}</span>
                            {/* Les originaux pèsent plusieurs Mo : on sert une version redimensionnée.
                                width/height ne sont qu'un cadre d'attente, l'image garde son vrai ratio. */}
                            {w.video ? (
                              <>
                                {w.url
                                  // eslint-disable-next-line @next/next/no-img-element
                                  ? <img src={w.url} alt="" loading="lazy" referrerPolicy="no-referrer" onLoad={(e) => e.currentTarget.parentElement?.setAttribute("data-loaded", "")} />
                                  : <span className="at-video-empty" aria-hidden="true">{w.title.slice(0, 1)}</span>}
                                <span className="at-video-badge" aria-hidden="true"><Play size={15} fill="currentColor" />{duration(w.video.durationMs) ?? "Vidéo"}</span>
                              </>
                            ) : (
                              <Image
                                src={w.url}
                                alt=""
                                width={800}
                                height={1000}
                                sizes={PLATE_SIZES}
                                priority={i < cols}
                                onLoad={(e) => { const img = e.currentTarget; img.parentElement?.setAttribute("data-loaded", ""); applyPalette(img.closest<HTMLElement>(".at-plate"), paletteOf(img, keyOf(w))); }}
                                style={{ width: "100%", height: "auto" }}
                              />
                            )}
                          </div>
                          <div className="at-plate-cap">
                            <strong>{w.title}</strong>
                            <small>{[w.category, w.universe].filter(Boolean).join(", ")}</small>
                          </div>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </main>

      {current && (
        <Viewer
          work={current}
          ratio={open?.ratio ?? null}
          neighbours={neighbours}
          index={openIdx}
          count={viewList.length}
          isFavorite={isFavorite(keyOf(current))}
          onToggleFavorite={() => toggle(keyOf(current))}
          onClose={close}
          onStep={step}
          onShare={() => share({ title: `${current.title} | Les futilités de la Guilde`, text: current.description || `Une des futilités de la Guilde Otaku.`, url: `/f/${slugFor(keyOf(current)) ?? "futilite"}` })}
          onDownload={() => download(current)}
          salle={scopeSalle && viewList !== filtered && viewList !== images ? { title: scopeSalle.title, no: ROMAN[salles.indexOf(scopeSalle)] ?? "" } : null}
          strip={viewList}
          onJump={jump}
        />
      )}
      <Toast />
    </div>
  );
}

/**
 * Une salle de l'exposition. Deux accrochages alternent : la cimaise (une rangée
 * d'œuvres à hauteur égale, qu'on fait défiler) et le mur d'accrochage (une grande
 * œuvre et ses voisines). Le cartel donne le numéro et le titre de chaque œuvre.
 */
// Trois scénographies qui alternent (mur de musée clair, salle de nuit, cabinet de velours) ;
// une salle de membre prend son thème personnel. Chaque salle se reconnaît au premier regard.
const SCENES = ["musee", "nuit", "velours"] as const;

function useMemberTheme(member: Member | undefined) {
  const [pal, setPal] = useState<AutoPalette | null>(null);
  const src = member?.animeChar || null;
  const rank = member ? rankAccents[member.rank] ?? "#c9a84c" : "#c9a84c";
  useEffect(() => {
    if (!src || member?.extras?.theme?.locked) return;
    let live = true;
    void loadPortraitPalette(src, rank).then((p) => { if (live && p) setPal({ src, ...p }); });
    return () => { live = false; };
  }, [src, rank, member?.extras?.theme?.locked]);
  return member ? resolveTheme(member.extras?.theme, member.extras?.card?.color ?? rank, src, pal) : null;
}

function SalleView({ salle, index, works, member, sceneIndex = index, onOpen }: { salle: Salle; index: number; works: AtelierImage[]; member?: Member; sceneIndex?: number; onOpen: (w: AtelierImage, img: HTMLImageElement | null) => void }) {
  const rail = index % 2 === 0;
  const theme = useMemberTheme(member);
  const scene = theme ? "membre" : SCENES[Math.max(0, sceneIndex) % SCENES.length];
  const railRef = useRef<HTMLOListElement>(null);
  const MAX_WALL = 7;
  const shown = rail ? works : works.slice(0, MAX_WALL);
  const more = works.length - shown.length;
  const scrollBy = (dir: 1 | -1) => railRef.current?.scrollBy({ left: dir * railRef.current.clientWidth * 0.8, behavior: "smooth" });
  const first = works[0];
  return (
    <section id={`salle-${salle.id}`} className={`at-salle ${rail ? "is-rail" : "is-wall"}`} data-scene={scene} aria-labelledby={`st-${salle.id}`} data-gk-motion
      style={{ "--at": theme ? theme.primary : safeColor(first?.accent), ...(theme?.vars ?? {}), ...(member ? { "--at-rank": rankAccents[member.rank] ?? "#c9a84c" } : {}) } as React.CSSProperties}>
      <span className="at-scene" aria-hidden="true" />
      <header className="at-salle-head">
        <p className="at-salle-no" aria-hidden="true">{ROMAN[index] ?? index + 1}</p>
        {member?.animeChar && (
          <span className="at-medal" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={member.animeChar} alt="" loading="lazy" decoding="async" style={{ objectPosition: objectPosition(member.extras?.animeFocus, "50% 18%") }} />
            <i>{member.rank}{rankRomaji[member.rank] ? ` · ${rankRomaji[member.rank]}` : ""}</i>
          </span>
        )}
        <div>
          <p className="at-salle-kicker"><span className="gk-sr">Salle {ROMAN[index] ?? index + 1}, </span><span>{works.length} œuvres</span></p>
          <h2 id={`st-${salle.id}`} className="at-salle-title">{salle.title}</h2>
          {salle.intro && <p className="at-salle-intro">{salle.intro}</p>}
        </div>
        <div className="at-salle-act">
          {first && (
            <button type="button" className="gk-btn gk-btn--sm" onClick={() => onOpen(first, null)}>
              <Maximize2 size={15} aria-hidden="true" /> Parcourir la salle
            </button>
          )}
          {salle.memberId && (
            <Link className="gk-btn gk-btn--ghost gk-btn--sm" href={`/membres/${salle.memberId}`}>
              Fiche du membre <ArrowRight size={15} aria-hidden="true" />
            </Link>
          )}
        </div>
      </header>
      {rail ? (
        <div className="at-rail-wrap">
          <ol className="at-rail" ref={railRef}>
            {shown.map((w, i) => (
              <li key={keyOf(w)} className="at-rail-item" data-key={keyOf(w)}>
                <button type="button" className="at-hang" onClick={(e) => onOpen(w, e.currentTarget.querySelector("img"))} aria-label={`Agrandir ${w.title}`}>
                  <Image src={w.url} alt="" width={600} height={750} sizes="(max-width: 899px) 62vw, 30vw" loading="lazy"
                    onLoad={(e) => e.currentTarget.closest(".at-hang")?.setAttribute("data-loaded", "")} />
                </button>
                <p className="at-cartel is-small"><span>N° {String(i + 1).padStart(2, "0")}</span><strong>{w.title}</strong></p>
              </li>
            ))}
          </ol>
          {works.length > 2 && (
            <div className="at-rail-nav">
              <button type="button" className="gk-icon-btn" onClick={() => scrollBy(-1)} aria-label={`Défiler la salle ${salle.title} vers la gauche`}><ChevronLeft size={20} aria-hidden="true" /></button>
              <button type="button" className="gk-icon-btn" onClick={() => scrollBy(1)} aria-label={`Défiler la salle ${salle.title} vers la droite`}><ChevronRight size={20} aria-hidden="true" /></button>
            </div>
          )}
        </div>
      ) : (
        <ol className={`at-hangwall n-${Math.min(shown.length, MAX_WALL)}`}>
          {shown.map((w, i) => (
            <li key={keyOf(w)} className="at-hangwall-item" data-key={keyOf(w)}>
              <button type="button" className="at-hang" onClick={(e) => onOpen(w, e.currentTarget.querySelector("img"))} aria-label={`Agrandir ${w.title}`}>
                <Image src={w.url} alt="" fill sizes={i === 0 ? "(max-width: 899px) 100vw, 46vw" : "(max-width: 899px) 50vw, 24vw"} loading="lazy"
                  onLoad={(e) => e.currentTarget.closest(".at-hang")?.setAttribute("data-loaded", "")} />
                {i === shown.length - 1 && more > 0 && <span className="at-more">+{more}</span>}
              </button>
              <p className="at-cartel is-small"><span>N° {String(i + 1).padStart(2, "0")}</span><strong>{w.title}</strong></p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * Image de la visionneuse, en deux couches : dessous, la version de la planche (déjà
 * en cache, affichée tout de suite) ; dessus, la grande version qui apparaît une fois
 * chargée. Le cadre prend le ratio réel de l'image et tient dans la scène (cqw/cqh).
 */
function Art({ work, ratio }: { work: AtelierImage; ratio: number | null }) {
  const [r, setR] = useState(ratio ?? 0.8);
  const [sharp, setSharp] = useState(false);
  const learn = (img: HTMLImageElement) => {
    if (!ratio && img.naturalWidth) setR(img.naturalWidth / img.naturalHeight);
    // La visionneuse prend les couleurs de l'œuvre (fond, cadre, titre, boutons).
    applyPalette(img.closest<HTMLElement>(".at-view"), paletteOf(img, work.filename));
  };
  if (work.video) {
    // Lecteur officiel de Google Drive ; rien ne démarre sans appui du visiteur.
    return (
      <div className="at-art at-art--video" style={{ "--r": 16 / 9 } as React.CSSProperties}>
        <iframe src={drivePlayer(work.video.id)} title={work.title} allow="fullscreen; picture-in-picture" allowFullScreen />
      </div>
    );
  }
  return (
    <div className="at-art" style={{ "--r": r } as React.CSSProperties}>
      <Image src={work.url} alt="" aria-hidden="true" fill sizes={PLATE_SIZES} className="at-art-lo" onLoad={(e) => learn(e.currentTarget)} />
      <Image
        src={work.url}
        alt={work.description || work.title}
        fill
        sizes={VIEW_SIZES}
        priority
        className="at-art-hi"
        data-sharp={sharp || undefined}
        onLoad={(e) => { learn(e.currentTarget); setSharp(true); }}
      />
    </div>
  );
}

function Viewer({ work, ratio, neighbours, index, count, isFavorite, onToggleFavorite, onClose, onStep, onShare, onDownload, salle, strip, onJump }: {
  work: AtelierImage;
  ratio: number | null;
  neighbours: AtelierImage[];
  index: number;
  count: number;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onClose: () => void;
  onStep: (dir: 1 | -1) => void;
  onShare: () => void;
  onDownload: () => void;
  salle: { title: string; no: string } | null;
  strip: AtelierImage[];
  onJump: (key: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLOListElement>(null);
  // Loupe : double clic (ou double appui) pour regarder l'œuvre de près, au point visé.
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => { const t = setTimeout(() => setZoom(null), 0); return () => clearTimeout(t); }, [work.filename]);
  // La vignette de l'œuvre affichée reste visible dans la pellicule.
  useEffect(() => {
    const el = stripRef.current?.querySelector<HTMLElement>("[aria-current='true']");
    const box = stripRef.current;
    if (el && box) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [index]);
  const frameRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number; dx: number; locked: boolean | null } | null>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.querySelector<HTMLElement>(".at-close")?.focus({ preventScroll: true });
    return () => { document.body.style.overflow = prevOverflow; previous?.focus?.({ preventScroll: true }); };
  }, []);

  useBackClose(true, onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && !zoom) onStep(-1);
      else if (e.key === "ArrowRight" && !zoom) onStep(1);
      else if (e.key === "Tab" && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>("button, a[href]")];
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onStep, zoom]);

  // Balayage : l'image suit le doigt, puis part dans le sens du geste ou revient en place.
  const drag = (dx: number) => {
    const f = frameRef.current;
    if (!f) return;
    f.style.transition = "none";
    f.style.transform = `translateX(${dx}px) rotate(${dx / 60}deg)`;
    f.style.opacity = String(1 - Math.min(Math.abs(dx) / 900, 0.35));
  };
  const release = () => {
    const t = touch.current;
    touch.current = null;
    if (!t || !t.locked) return;
    if (Math.abs(t.dx) > 60 && count > 1) { onStep(t.dx < 0 ? 1 : -1); return; }
    const f = frameRef.current;
    if (!f) return;
    f.style.transition = "transform 320ms cubic-bezier(.2,.9,.25,1.25), opacity 200ms";
    f.style.transform = "";
    f.style.opacity = "";
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={ref}
      className="at-view tone-dark at-page"
      role="dialog"
      aria-modal="true"
      aria-label={`${work.title}, œuvre ${index + 1} sur ${count}`}
      style={{ "--at": safeColor(work.accent) } as React.CSSProperties}
    >
      <div
        className="at-stage"
        onClick={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains("at-frame")) onClose(); }}
        onTouchStart={(e) => { const p = e.touches[0]; touch.current = p ? { x: p.clientX, y: p.clientY, dx: 0, locked: null } : null; }}
        onTouchMove={(e) => {
          const t = touch.current, p = e.touches[0];
          if (!t || !p) return;
          const dx = p.clientX - t.x, dy = p.clientY - t.y;
          if (zoom) return;
          if (t.locked === null && Math.hypot(dx, dy) > 8) t.locked = Math.abs(dx) > Math.abs(dy);
          if (t.locked) { t.dx = dx; drag(dx); }
        }}
        onTouchEnd={release}
        onTouchCancel={release}
      >
        <span className="at-count" aria-hidden="true">
          <b key={index}>{String(index + 1).padStart(2, "0")}</b> / {String(count).padStart(2, "0")}
        </span>
        <button type="button" className="gk-icon-btn at-close" onClick={onClose} aria-label="Fermer la visionneuse">
          <X size={20} aria-hidden="true" />
        </button>
        <div
          className="at-frame"
          ref={frameRef}
          data-zoom={zoom ? "" : undefined}
          style={zoom ? ({ "--zx": `${zoom.x}%`, "--zy": `${zoom.y}%` } as React.CSSProperties) : undefined}
          onDoubleClick={(e) => {
            if (work.video) return;
            const art = (e.currentTarget.querySelector(".at-art") as HTMLElement | null)?.getBoundingClientRect();
            if (!art || zoom) { setZoom(null); return; }
            setZoom({ x: Math.round(((e.clientX - art.left) / art.width) * 100), y: Math.round(((e.clientY - art.top) / art.height) * 100) });
          }}
          onMouseMove={(e) => {
            if (!zoom) return;
            const art = (e.currentTarget.querySelector(".at-art") as HTMLElement | null)?.getBoundingClientRect();
            if (art) setZoom({ x: Math.max(0, Math.min(100, Math.round(((e.clientX - art.left) / art.width) * 100))), y: Math.max(0, Math.min(100, Math.round(((e.clientY - art.top) / art.height) * 100))) });
          }}
        >
          <Art key={work.filename} work={work} ratio={ratio} />
        </div>
        {!work.video && (
          <button type="button" className="gk-icon-btn at-zoom" onClick={() => setZoom(zoom ? null : { x: 50, y: 40 })} aria-pressed={!!zoom} aria-label={zoom ? "Revenir à l'œuvre entière" : "Regarder de près"}>
            {zoom ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
          </button>
        )}
        {count > 1 && (
          <>
            <button type="button" className="gk-icon-btn at-stage-nav is-prev" onClick={() => onStep(-1)} aria-label="Œuvre précédente">
              <ChevronLeft size={22} aria-hidden="true" />
            </button>
            <button type="button" className="gk-icon-btn at-stage-nav is-next" onClick={() => onStep(1)} aria-label="Œuvre suivante">
              <ChevronRight size={22} aria-hidden="true" />
            </button>
          </>
        )}
        {/* Œuvres voisines chargées d'avance : le passage à la suivante est instantané. */}
        <div className="at-preload" aria-hidden="true">
          {neighbours.filter((n) => !n.video).map((n) => (
            <div key={n.filename}>
              <Image src={n.url} alt="" fill sizes={PLATE_SIZES} loading="eager" />
              <Image src={n.url} alt="" fill sizes={VIEW_SIZES} loading="eager" />
            </div>
          ))}
        </div>
      </div>

      <div className="at-info" key={work.filename}>
        {salle && <p className="at-info-salle">Salle {salle.no} <span>{salle.title}</span></p>}
        <div>
          {work.category && <span className="gk-tag" style={{ color: "var(--at)" }}>{work.category}</span>}
          <h2 style={{ marginTop: 10 }}>{work.title}</h2>
        </div>
        {work.description && <p className="gk-body">{work.description}</p>}
        {work.prompt && (
          <div className="at-prompt">
            <b><Cpu size={14} aria-hidden="true" /> Prompt source</b>
            <p>{work.prompt}</p>
          </div>
        )}
        <dl className="at-meta">
          {work.universe && (<><dt>{work.video ? "Collection" : "Univers"}</dt><dd>{work.universe}</dd></>)}
          {work.video && duration(work.video.durationMs) && (<><dt>Durée</dt><dd>{duration(work.video.durationMs)}</dd></>)}
        </dl>
        <div className="at-actions">
          <button type="button" className="gk-btn gk-btn--sm" aria-pressed={isFavorite} onClick={onToggleFavorite}>
            <Heart size={15} fill={isFavorite ? "currentColor" : "none"} aria-hidden="true" /> {isFavorite ? "En favori" : "Mettre en favori"}
          </button>
          <button type="button" className="gk-btn gk-btn--ghost gk-btn--sm" onClick={onShare}>
            <Share2 size={15} aria-hidden="true" /> Partager
          </button>
          {work.video ? (
            <a className="gk-btn gk-btn--ghost gk-btn--sm" href={`https://drive.google.com/file/d/${encodeURIComponent(work.video.id)}/view`} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={15} aria-hidden="true" /> Ouvrir dans Drive
            </a>
          ) : (
            <button type="button" className="gk-btn gk-btn--ghost gk-btn--sm" onClick={onDownload}>
              <Download size={15} aria-hidden="true" /> Télécharger
            </button>
          )}
        </div>
      </div>
      {strip.length > 1 && (
        <ol className="at-strip" ref={stripRef} aria-label="Pellicule">
          {strip.map((w, i) => (
            <li key={w.filename}>
              <button type="button" aria-current={i === index ? "true" : undefined} onClick={() => onJump(w.filename)} aria-label={`${w.title}, œuvre ${i + 1}`}>
                {w.url && (w.video
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={w.url} alt="" loading="lazy" referrerPolicy="no-referrer" />
                  : <Image src={w.url} alt="" fill sizes="72px" loading="lazy" />)}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>,
    document.body
  );
}
