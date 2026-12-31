"use client";

// Le générique du jour : un opening et un ending de grandes séries, toutes époques,
// vidéos officielles (chaînes des ayants droit) lues avec le lecteur YouTube.
// Pendant la lecture, la vidéo suit le défilement dans un mini-lecteur.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Play, SkipForward, X, ArrowUp } from "lucide-react";
import type { Generique } from "../../lib/generiques";
import { ytThumb } from "../../lib/free-channels";
import { useMusicDock } from "../components/MusicDock";
import WordReveal from "../components/WordReveal";
import {
  DISCOVERY_GENERIQUES,
  discoveryMusicUrl,
} from "../../lib/generiques-discovery";

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

type Kind = "tous" | "OP" | "ED";
const ERAS = [
  { id: "toutes", label: "Toutes époques", test: () => true },
  { id: "classiques", label: "80-90", test: (y: number) => y < 2000 },
  { id: "2000", label: "2000", test: (y: number) => y >= 2000 && y < 2010 },
  { id: "2010", label: "2010", test: (y: number) => y >= 2010 && y < 2020 },
  { id: "2020", label: "2020", test: (y: number) => y >= 2020 },
] as const;
const KIND_LABEL = { OP: "Opening", ED: "Ending" } as const;
const embed = (key: string) => `https://www.youtube-nocookie.com/embed/${key}?autoplay=1&rel=0&playsinline=1&modestbranding=1`;
const watch = (key: string) => `https://www.youtube.com/watch?v=${key}`;
const title = (g: Generique) => `${KIND_LABEL[g.kind]} · ${g.series}`;

export default function Generiques() {
  const ref = useRef<HTMLElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<{ date: string; op: number; ed: number; list: Generique[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [current, setCurrent] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [mini, setMini] = useState(false);
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(16);
  const [kind, setKind] = useState<Kind>("tous");
  const [era, setEra] = useState<(typeof ERAS)[number]["id"]>("toutes");
  const dock = useMusicDock();
  const dockMinimize = dock?.minimize;

  // Chargé quand la section approche de l'écran.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      io.disconnect();
      fetch("/api/generiques").then((r) => {
        if (!r.ok) throw new Error("Catalogue indisponible");
        return r.json();
      }).then((d) => { setData(d); setCurrent(d.op >= 0 ? d.op : 0); }).catch(() => setFailed(true));
    }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Mini-lecteur : la vidéo en cours suit le défilement quand son emplacement sort de l'écran.
  useEffect(() => {
    const el = slot.current;
    if (!el || !playing) return;
    const io = new IntersectionObserver(([e]) => {
      setMini(!e.isIntersecting && window.matchMedia("(min-width: 900px)").matches);
    }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [playing]);

  const play = useCallback((i: number, reveal = false) => {
    setCurrent(i); setPlaying(true);
    dockMinimize?.();
    if (reveal) requestAnimationFrame(() => {
      slot.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "center"
      });
    });
  }, [dockMinimize]);
  const stop = useCallback(() => { setPlaying(false); setMini(false); }, []);

  const list = useMemo(() => data?.list ?? [], [data]);
  const shown = useMemo(() => {
    const e = ERAS.find((x) => x.id === era)!;
    return list.map((g, i) => ({ g, i })).filter(({ g }) => (kind === "tous" || g.kind === kind) && e.test(g.year ?? 0)
      && normalize([g.series, g.label, g.channel, g.year].filter(Boolean).join(" ")).includes(normalize(query.trim())));
  }, [list, kind, era, query]);
  const catalogue = useMemo(() => {
    const e = ERAS.find(x => x.id === era)!;
    const q = normalize(query.trim());

    const videos = shown.map(({ g, i }) => ({
      source: "video" as const,
      g,
      i,
    }));

    const music = DISCOVERY_GENERIQUES
      .filter(g =>
        (kind === "tous" || g.kind === kind) &&
        e.test(g.year) &&
        normalize(
          [g.series, g.label, g.artist, g.year].join(" ")
        ).includes(q)
      )
      .map(g => ({
        source: "music" as const,
        g,
      }));

    return [...videos, ...music].sort((a, b) =>
      a.g.series.localeCompare(b.g.series, "fr") ||
      a.g.kind.localeCompare(b.g.kind)
    );
  }, [shown, kind, era, query]);

  const next = useCallback(() => {
    if (!shown.length) return;
    const at = shown.findIndex((x) => x.i === current);
    play(shown[(at + 1) % shown.length].i);
  }, [shown, current, play]);

  const g = current !== null ? list[current] : null;
  const daily = data ? [data.op, data.ed].filter((i) => i >= 0) : [];

  return (
    <section ref={ref} className="cin-op" aria-labelledby="cin-op-title">
      <div className="gk-wrap cin-intro">
        <span className="gk-chapter"><b>♪</b><span>ŌPUNINGU · ENDINGU</span></span>
        <h2 id="cin-op-title" className="gk-display cin-h2"><WordReveal>Le générique <em>du jour.</em></WordReveal></h2>
        <p>Retrouve les openings et endings de toutes les générations dans un seul catalogue. Recherche un anime, un titre ou un artiste, puis choisis ton générique.</p>
      </div>

      {failed && <p className="gk-wrap cin-empty" role="alert">Les génériques sont indisponibles pour le moment.</p>}
      {!data && !failed && <div className="gk-wrap"><div className="cin-op-skel gk-skel" aria-hidden="true" /></div>}

      {data && g && (
        <div className="gk-wrap cin-op-stage">
          {/* Emplacement fixe : la vidéo y reste tant qu'il est à l'écran, sinon elle flotte. */}
          <div ref={slot} className="cin-op-slot">
            <div className={`cin-op-screen${mini && playing ? " is-mini" : ""}`}>
              {playing
                ? <iframe key={g.key} src={embed(g.key)} title={title(g)} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
                : (
                  <button type="button" className="cin-op-poster" onClick={() => play(current!)} aria-label={`Regarder : ${title(g)}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ytThumb(g.key, "hq")} alt="" />
                    <span className="cin-gh-play" aria-hidden="true"><Play size={34} fill="currentColor" /></span>
                  </button>
                )}
              {mini && playing && (
                <div className="cin-op-mini-bar">
                  <span>{title(g)}</span>
                  <button type="button" onClick={() => slot.current?.scrollIntoView({ behavior: "smooth", block: "center" })} aria-label="Revenir au générique"><ArrowUp size={16} aria-hidden="true" /></button>
                  <button type="button" onClick={next} aria-label="Générique suivant"><SkipForward size={16} aria-hidden="true" /></button>
                  <button type="button" onClick={stop} aria-label="Arrêter la vidéo"><X size={16} aria-hidden="true" /></button>
                </div>
              )}
            </div>
          </div>
          <div className="cin-op-now">
            <p className="cin-op-kind">{KIND_LABEL[g.kind]}{daily.includes(current!) ? " du jour" : ""}</p>
            <h3 className="gk-display">{g.series}</h3>
            <p className="cin-op-meta">{[g.year, g.label, g.channel ? `chaîne ${g.channel}` : "chaîne officielle"].filter(Boolean).join(" · ")}</p>
            <div className="cin-op-actions">
              {playing && <button type="button" className="gk-btn gk-btn--sm gk-btn--ghost" onClick={stop}>Arrêter</button>}
              {!playing && <button type="button" className="cin-play" onClick={() => play(current!)}><Play size={18} aria-hidden="true" /> Regarder</button>}
              <button type="button" className="gk-btn gk-btn--sm gk-btn--ghost" onClick={next}><SkipForward size={16} aria-hidden="true" /> Suivant</button>
              <a className="gk-btn gk-btn--sm gk-btn--ghost" href={watch(g.key)} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> YouTube</a>
            </div>
            <a className="cin-catalogue-return" href="#cin-generiques-list">Explorer tous les génériques</a>
            <ul className="cin-op-daily" aria-label="Génériques du jour">
              {daily.map((i) => (
                <li key={i}>
                  <button type="button" aria-pressed={current === i} onClick={() => play(i)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ytThumb(list[i].key, "mq")} alt="" loading="lazy" />
                    <span><b>{KIND_LABEL[list[i].kind]} du jour</b><small>{list[i].series}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {data && (
        <div className="cin-op-all" id="cin-generiques-list">
          <div className="gk-wrap cin-op-filters">
            <label className="cin-search-label">
              Rechercher un générique
              <input
                className="cin-music-search"
                type="search"
                placeholder="Anime, titre ou artiste..."
                value={query}
                onChange={(e) => { setQuery(e.target.value); setVisible(16); }}
              />
            </label>
            <div className="gk-chips" role="group" aria-label="Type">
              {(["tous", "OP", "ED"] as Kind[]).map((k) => <button key={k} type="button" className="gk-chip" aria-pressed={kind === k} onClick={() => { setKind(k); setVisible(16); }}><span>{k === "tous" ? "Tous" : `${KIND_LABEL[k]}s`}</span></button>)}
            </div>
            <div className="gk-chips" role="group" aria-label="Époque">
              {ERAS.map((e) => <button key={e.id} type="button" className="gk-chip" aria-pressed={era === e.id} onClick={() => { setEra(e.id); setVisible(16); }}><span>{e.label}</span></button>)}
            </div>
            <p className="cin-op-count" role="status">{catalogue.length} générique{catalogue.length > 1 ? "s" : ""}</p>
          </div>
          <ul className="cin-op-rail">
            {catalogue.slice(0, visible).map(entry => {
              if (entry.source === "music") {
                const x = entry.g;

                return (
                  <li key={x.key}>
                    <a
                      className="cin-catalogue-track"
                      href={discoveryMusicUrl(x)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Rechercher ${x.label} sur YouTube Music`}
                    >
                      <span className={`cin-op-thumb cin-music-art ${x.kind === "ED" ? "is-ed" : ""}`}>
                        <i>{x.kind}</i>
                        <span className="cin-music-art-title">{x.label}</span>
                        <span className="cin-music-art-artist">{x.artist}</span>
                        <ExternalLink size={20} aria-hidden="true" />
                      </span>
                      <b>{x.series}</b>
                      <small>{x.year} · {x.label} · {x.artist}</small>
                      <span className="cin-source-label">YouTube Music</span>
                    </a>
                  </li>
                );
              }

              const { g: x, i } = entry;

              return (
                <li key={x.key}>
                  <button
                    type="button"
                    aria-pressed={current === i && playing}
                    onClick={() => play(i, true)}
                  >
                    <span className="cin-op-thumb">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ytThumb(x.key, "mq")}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                      <i>{x.kind}</i>
                    </span>
                    <b>{x.series}</b>
                    <small>{[x.year, x.label].filter(Boolean).join(" · ")}</small>
                    <span className="cin-source-label">Lecteur vidéo</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {catalogue.length === 0 && (
            <p className="gk-wrap cin-empty">Aucun générique ne correspond à cette recherche.</p>
          )}
          {visible < catalogue.length && (
            <div className="gk-wrap cin-more">
              <button type="button" className="cin-play" onClick={() => setVisible(v => v + 16)}>
                Voir plus de génériques ({catalogue.length - visible})
              </button>
            </div>
          )}
          <p className="gk-wrap cin-credit">Vidéos des chaînes officielles des ayants droit (Crunchyroll, TOHO animation, Aniplex, Toei…), repérées grâce à TMDB. Certaines peuvent être bloquées selon le pays : le lecteur l&apos;indique, et le lien YouTube reste disponible.</p>
        </div>
      )}
    </section>
  );
}
