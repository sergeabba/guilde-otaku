"use client";

// Le Cinéma Otaku : une affiche à la une, des rangées d'animes disponibles
// légalement en France, et une salle de projection (bande-annonce plein cadre,
// plateformes où regarder la série, données JustWatch via TMDB).
import { optimizedSrc } from "../../lib/img";
import { useCallback, useEffect, useRef, useState } from "react";
import { useBackClose } from "../hooks/useBackClose";
import Image from "../components/GImage";
import { ChevronLeft, ChevronRight, ExternalLink, Maximize, Play, X, Film, Music2, Tv, History, Clapperboard, Search, Copy, Share2 } from "lucide-react";
import GuildeHeader from "../components/GuildeHeader";
import WordReveal from "../components/WordReveal";
import type { CinemaDetail, CinemaItem, Provider } from "../../lib/cinema";
import type { GuildCollection, GuildVideo } from "../../lib/drive";
import { FREE_SHOWS, ytChannelUrl, ytPlaylistEmbed, ytThumb, type FreeShow } from "../../lib/free-channels";
import Nostalgie from "./Nostalgie";
import Generiques from "./Generiques";
import "./cinema.css";

type Rows = { series: CinemaItem[]; free: CinemaItem[]; films: CinemaItem[] };

type Guild = { collections: GuildCollection[]; error?: string; embedFolder?: string };

function CinemaNav({ guild, catalogue }: { guild: boolean; catalogue: boolean }) {
  return (
    <nav className="gk-wrap cin-directory" aria-label="Explorer le cinéma">
      {guild && <a href="#cin-guild-title"><Clapperboard size={20} aria-hidden="true" /> La Guilde</a>}
      <a href="#cin-op-title"><Music2 size={20} aria-hidden="true" /> Openings &amp; Endings</a>
      <a href="#cin-free-title"><Tv size={20} aria-hidden="true" /> Séries gratuites</a>
      <a href="#cin-nosta-title"><History size={20} aria-hidden="true" /> Nostalgie</a>
      {catalogue && <a href="#cin-catalogue"><Film size={20} aria-hidden="true" /> Animes &amp; Films</a>}
    </nav>
  );
}

export default function CinemaClient({ rows, hero: picked = null, guild = null, initialVideo = null, nativeSources = {} }: { rows: Rows | null; hero?: CinemaItem | null; guild?: Guild | null; initialVideo?: GuildVideo | null; nativeSources?: Record<string, string> }) {
  const [open, setOpen] = useState<CinemaItem | null>(null);
  const [screening, setScreening] = useState<GuildVideo | null>(null);
  const [freeShow, setFreeShow] = useState<FreeShow | null>(null);

  useEffect(() => {
    if (initialVideo) {
      void Promise.resolve().then(() => setScreening(initialVideo));
    }
  }, [initialVideo]);
  const hero = picked ?? rows?.series.find((i) => i.backdrop && i.overview) ?? rows?.series[0] ?? null;
  // ?titre=tv-123 : ouvert depuis la recherche globale, la séance démarre.
  useEffect(() => {
    const t = new URLSearchParams(location.search).get("titre");
    if (!t || !rows) return;
    const hit = [...rows.series, ...rows.free, ...rows.films].find((i) => `${i.kind}-${i.id}` === t);
    if (hit) void Promise.resolve().then(() => setOpen(hit));
  }, [rows]);

  // Les vidéos de la Guilde passent en premier : la plus récente devient l'affiche.
  const guildVideos = (guild?.collections ?? []).flatMap((c) => c.videos);
  const latest = initialVideo ?? [...guildVideos].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))[0] ?? null;
  const hasGuild = !!guild && (guildVideos.length > 0 || !!guild.embedFolder);

  if (!rows && !hasGuild) {
    return (
      <div className="gk-page tone-dark cin-page">
        <GuildeHeader activePage="cinema" tone="dark" />
        <main className="cin-main">
        <CinemaNav guild={!!guild && hasGuild} catalogue={!!rows} />
          <p className="gk-wrap cin-empty" role="alert">Le catalogue du Cinéma est indisponible pour le moment : TMDB ne répond pas ou sa clé n&apos;est pas configurée.</p>
          <Generiques />
          <FreeShows onOpen={setFreeShow} />
          <Nostalgie />
        </main>
        {freeShow && <FreeTheater show={freeShow} onClose={() => setFreeShow(null)} />}
      </div>
    );
  }

  return (
    <div className="gk-page tone-dark cin-page">
      <GuildeHeader activePage="cinema" tone="dark" />
      {latest ? (
        <section className="cin-hero is-guild" style={{ "--bd": latest.thumb ? `url(${JSON.stringify(latest.thumb)})` : "none" } as React.CSSProperties}>
          <div className="gk-wrap cin-gh">
            <div className="cin-gh-text">
              <span className="gk-chapter"><b>▶</b><span>GEKIJŌ · LA SALLE DE LA GUILDE</span></span>
              <p className="cin-hero-kicker">À l&apos;affiche · {guildVideos.length} séance{guildVideos.length > 1 ? "s" : ""}</p>
              <h1 className="gk-display cin-hero-title">{latest.title}</h1>
              <p className="cin-hero-syn">{latest.description || [latest.collection, latest.createdAt ? DAY.format(new Date(latest.createdAt)) : null, duration(latest.durationMs)].filter(Boolean).join(" · ")}</p>
              <button type="button" className="cin-play" onClick={() => setScreening(latest)}><Play size={20} aria-hidden="true" /> Lancer la projection</button>
            </div>
            <button type="button" className="cin-gh-screen" onClick={() => setScreening(latest)} aria-label={`Regarder ${latest.title}`}>
              {latest.thumb
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={latest.thumb} alt="" fetchPriority="high" decoding="async" referrerPolicy="no-referrer" />
                : <span className="cin-thumb-empty">{latest.title.slice(0, 1)}</span>}
              <span className="cin-gh-play" aria-hidden="true"><Play size={34} fill="currentColor" /></span>
            </button>
          </div>
        </section>
      ) : !hasGuild && hero && (
        <section className="cin-hero" style={{ "--bd": hero.backdrop ? `url(${JSON.stringify(optimizedSrc(hero.backdrop, 1200))})` : "none" } as React.CSSProperties}>
          <div className="gk-wrap cin-hero-inner">
            <span className="gk-chapter"><b>▶</b><span>GEKIJŌ · LE CINÉMA OTAKU</span></span>
            <p className="cin-hero-kicker">À l&apos;affiche ce soir</p>
            <h1 className="gk-display cin-hero-title">{hero.title}</h1>
            {hero.overview && <p className="cin-hero-syn">{hero.overview.length > 260 ? `${hero.overview.slice(0, hero.overview.lastIndexOf(" ", 258))}…` : hero.overview}</p>}
            <button type="button" className="cin-play" onClick={() => setOpen(hero)}><Play size={20} aria-hidden="true" /> Bande-annonce et où regarder</button>
          </div>
        </section>
      )}
      <main className="cin-main">
        <CinemaNav guild={!!guild && hasGuild} catalogue={!!rows} />
        {guild && <GuildVideos guild={guild} onPlay={setScreening} />}
        <Generiques />
        <FreeShows onOpen={setFreeShow} />
        <Nostalgie />
        {rows && <>
        <div id="cin-catalogue" className="gk-wrap cin-intro">
          <h2 className="gk-display cin-h2"><WordReveal>Ce soir, <em>on regarde quoi ?</em></WordReveal></h2>
          <p>Des animes japonais disponibles légalement en France. Choisis une affiche : bande-annonce en grand, puis les plateformes où regarder la série.</p>
        </div>
        <Row title="Les séries du moment" sub="Incluses dans un abonnement" items={rows.series} onOpen={setOpen} />
        <Row title="Gratuit et légal" sub="Avec publicités, sans abonnement" items={rows.free} onOpen={setOpen} />
        <Row title="Films d'animation" sub="En streaming en France" items={rows.films} onOpen={setOpen} />
        <p className="gk-wrap cin-credit">Disponibilités en France : JustWatch, via TMDB. Ce site utilise l&apos;API TMDB mais n&apos;est ni approuvé ni certifié par TMDB.</p>
        </>}
      </main>
      {open && <Theater item={open} onClose={() => setOpen(null)} />}
      {freeShow && <FreeTheater show={freeShow} onClose={() => setFreeShow(null)} />}
      {screening && <GuildTheater video={screening} nativeUrl={nativeSources[screening.id]} playlist={guildVideos} onPick={setScreening} onClose={() => setScreening(null)} />}
    </div>
  );
}

function Row({ title, sub, items, onOpen }: { title: string; sub: string; items: CinemaItem[]; onOpen: (i: CinemaItem) => void }) {
  if (!items.length) return null;
  return (
    <section className="cin-row" aria-label={title}>
      <div className="gk-wrap cin-row-head"><h3>{title}</h3><small>{sub}</small></div>
      <ul className="cin-strip">
        {items.map((i, n) => (
          <li key={`${i.kind}-${i.id}`} style={{ "--n": n } as React.CSSProperties}>
            <button type="button" className="cin-card" onClick={() => onOpen(i)} aria-label={`${i.title}${i.year ? `, ${i.year}` : ""} : bande-annonce et plateformes`}>
              <span className="cin-poster">{i.poster && <Image src={i.poster} alt="" fill sizes="(max-width: 600px) 40vw, 200px" />}<span className="cin-poster-play" aria-hidden="true"><Play size={22} /></span></span>
              <span className="cin-card-title">{i.title}</span>
              <span className="cin-card-meta">{[i.year, i.rating ? `★ ${i.rating}` : null].filter(Boolean).join(" · ")}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Logos({ label, list, link }: { label: string; list: Provider[]; link: string | null }) {
  if (!list.length) return null;
  return (
    <div className="cin-prov">
      <p>{label}</p>
      <ul>
        {list.slice(0, 8).map((p) => (
          <li key={p.id}>
            <a href={link ?? "#"} target="_blank" rel="noopener noreferrer" title={`${p.name} : voir l'offre`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.logo} alt={p.name} width={46} height={46} />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Theater({ item, onClose }: { item: CinemaItem; onClose: () => void }) {
  const [detail, setDetail] = useState<CinemaDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => onClose(), [onClose]);

  useEffect(() => {
    let alive = true;
    fetch(`/api/cinema?kind=${item.kind}&id=${item.id}`)
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d?.error); return d.detail as CinemaDetail; })
      .then((d) => { if (alive) setDetail(d); })
      .catch((e) => { if (alive) setError(e instanceof Error && e.message ? e.message : "Chargement impossible."); });
    return () => { alive = false; };
  }, [item]);

  useBackClose(true, close);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [close]);

  const nothing = detail && !detail.included.length && !detail.free.length && !detail.rent.length;
  return (
    <div className="cin-theater" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div ref={ref} tabIndex={-1} className="cin-room" role="dialog" aria-modal="true" aria-labelledby="cin-room-title">
        <button type="button" className="cin-close" onClick={close} aria-label="Quitter la salle"><X size={22} aria-hidden="true" /></button>
        <div className="cin-screen">
          {detail?.trailer ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${detail.trailer.key}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
              title={`Bande-annonce de ${item.title}`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
            />
          ) : (
            <div className="cin-screen-empty" style={{ backgroundImage: item.backdrop ? `url(${JSON.stringify(item.backdrop)})` : undefined }}>
              <span>{error ? error : detail ? "Pas de bande-annonce disponible." : "Chargement de la séance…"}</span>
            </div>
          )}
        </div>
        <div className="cin-room-info">
          <div>
            <h2 id="cin-room-title" className="gk-display">{item.title}</h2>
            <p className="cin-room-meta">{[item.kind === "movie" ? "Film" : "Série", item.year, item.rating ? `★ ${item.rating} / 10` : null, detail?.trailer ? `Bande-annonce ${detail.trailer.lang === "fr" ? "en français" : "en VO"}` : null].filter(Boolean).join(" · ")}</p>
            <p className="cin-room-syn">{item.overview ?? "Pas de synopsis en français pour ce titre."}</p>
          </div>
          <div className="cin-room-where">
            <p className="cin-where-title">Où regarder en France</p>
            {!detail && !error && <p className="cin-muted">Recherche des plateformes…</p>}
            {detail && (
              <>
                <Logos label="Inclus dans l'abonnement" list={detail.included} link={detail.link} />
                <Logos label="Gratuit (avec publicités)" list={detail.free} link={detail.link} />
                <Logos label="Location ou achat" list={detail.rent} link={detail.link} />
                {nothing && <p className="cin-muted">Aucune plateforme française recensée pour l&apos;instant.</p>}
                {detail.link && <a className="gk-btn gk-btn--sm" href={detail.link} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden="true" /> Toutes les offres</a>}
                <p className="cin-muted cin-jw">Données JustWatch</p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const duration = (ms: number | null) => {
  if (!ms) return null;
  const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h} h ${String(m).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
};
const DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });

// Couleurs des tickets : une par séance, en boucle (chaque ticket a sa teinte).
const TICKET_COLORS = ["#e8412c", "#c9a84c", "#3b82f6", "#22c55e", "#a855f7", "#f472b6", "#f97316", "#14b8a6"];

/** Les vidéos de la Guilde : des tickets de cinéma, une section par collection (sous-dossier Drive). */
function GuildVideos({ guild, onPlay }: { guild: Guild; onPlay: (v: GuildVideo) => void }) {
  const [search, setSearch] = useState("");
  const normalize = (value: string) =>
    value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const words = normalize(search).trim().split(/\s+/).filter(Boolean);
  const collections = guild.collections.map(c => ({
    ...c,
    videos: [...c.videos].filter(v => words.every(word => normalize(
      [v.title, v.collection, v.description ?? ""].join(" ")
    ).includes(word))).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
  })).filter(c => c.videos.length > 0);
  const count = collections.reduce((n, c) => n + c.videos.length, 0);
  let n = 0;
  const many = guild.collections.length > 1;
  return (
    <section className="cin-guild" aria-labelledby="cin-guild-title">
      <div className="gk-wrap cin-intro">
        <span className="gk-chapter"><b>✦</b><span>NOS SÉANCES</span></span>
        <h2 id="cin-guild-title" className="gk-display cin-h2"><WordReveal>Les vidéos <em>de la Guilde.</em></WordReveal></h2>
        <p>Nos soirées, nos tournois, nos délires. Prends ton ticket : la vidéo se lance ici, en grand.</p>
      </div>
      {guild.error && <p className="gk-wrap cin-muted" role="alert">{guild.error}</p>}
      {!guild.error && !guild.collections.length && <p className="gk-wrap cin-muted">Aucune vidéo pour l&apos;instant : dépose-les dans le dossier Google Drive du Cinéma.</p>}
      {guild.collections.length > 0 && (
        <div className="gk-wrap cin-guild-search">
          <label htmlFor="cin-guild-search">Trouver une vidéo</label>
          <div className="cin-search-shell">
            <Search size={20} aria-hidden="true" />
            <input id="cin-guild-search" type="search" placeholder="Titre, événement..."
              value={search} onChange={e => setSearch(e.target.value)} />
            {search && <button type="button" onClick={() => setSearch("")}
              aria-label="Effacer la recherche"><X size={18} /></button>}
          </div>
          <span role="status">{count} vidéo{count !== 1 ? "s" : ""}</span>
        </div>
      )}
      {search.trim() && !count && <p className="gk-wrap cin-muted">Aucune vidéo trouvée.</p>}
      {collections.map((c) => (
        <section key={c.name} className="gk-wrap cin-tickets-block" aria-label={c.name}>
          {many && <div className="cin-row-head"><h3>{c.name}</h3><small>{c.videos.length} vidéo{c.videos.length > 1 ? "s" : ""}</small></div>}
          <ol className="cin-tickets">
            {c.videos.map((v) => {
              const k = n++;
              return (
                <li key={v.id} style={{ "--tk": TICKET_COLORS[k % TICKET_COLORS.length], "--i": k } as React.CSSProperties}>
                  <button type="button" className="cin-ticket" onClick={() => onPlay(v)} aria-label={`Regarder ${v.title}`}>
                    <span className="cin-ticket-shot">
                      {v.thumb
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={v.thumb.replace(/=w\d+$/, "=w640")} alt="" loading="lazy" referrerPolicy="no-referrer" />
                        : <span className="cin-thumb-empty">{v.title.slice(0, 1)}</span>}
                      <span className="cin-ticket-no" aria-hidden="true">N° {String(k + 1).padStart(2, "0")}</span>
                      <span className="cin-ticket-play" aria-hidden="true"><Play size={26} fill="currentColor" /></span>
                      {duration(v.durationMs) && <span className="cin-dur">{duration(v.durationMs)}</span>}
                    </span>
                    <span className="cin-ticket-stub">
                      <span className="cin-ticket-title">{v.title}</span>
                      <span className="cin-ticket-meta">
                        <span>{[v.collection, v.createdAt ? DAY.format(new Date(v.createdAt)) : null].filter(Boolean).join(" · ")}</span>
                        <b>Regarder</b>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </section>
  );
}

/** Salle de projection : lecteur Google Drive sur le site, programme pour enchaîner les séances. */

function GuildVideoShare({ video }: { video: GuildVideo }) {
  const url = `https://guilde-otaku.vercel.app/cinema?video=${encodeURIComponent(video.id)}`;
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setManual(false);
    } catch {
      setManual(true);
    }
  };

  return (
    <div className="cin-video-share">
      <div className="cin-video-share-actions">
        <button type="button" className="cin-share-btn" onClick={copy}>
          <Copy size={18} aria-hidden="true" />
          {copied ? "Lien copié" : "Copier le lien"}
        </button>

        <a className="cin-share-btn is-whatsapp"
          href={`https://wa.me/?text=${encodeURIComponent(video.title + " — " + url)}`}
          target="_blank" rel="noopener noreferrer">
          <Share2 size={18} aria-hidden="true" /> WhatsApp
        </a>
      </div>

      <p className="cin-share-status" role="status">
        {copied ? "Lien de la vidéo copié !" : ""}
      </p>

      {manual && (
        <input className="cin-share-url"
          aria-label="Lien de la vidéo à copier"
          readOnly value={url}
          onFocus={e => e.currentTarget.select()} />
      )}

      <a className="cin-drive-fallback"
        href={`https://drive.google.com/file/d/${encodeURIComponent(video.id)}/view`}
        target="_blank" rel="noopener noreferrer">
        <ExternalLink size={14} aria-hidden="true" />
        Le lecteur ne répond pas ? Ouvrir dans Drive
      </a>
    </div>
  );
}


function GuildPlayback({ video, src }: { video: GuildVideo; src?: string }) {
  const [fallback, setFallback] = useState(false);

  if (!src || fallback) {
    return (
      <iframe
        src={`https://drive.google.com/file/d/${encodeURIComponent(video.id)}/preview`}
        title={video.title}
        allow="autoplay; fullscreen; picture-in-picture"
        allowFullScreen
      />
    );
  }

  return (
    <video
      className="cin-native-video"
      src={src}
      poster={video.thumb ?? undefined}
      controls
      playsInline
      preload="metadata"
      onError={() => setFallback(true)}
      aria-label={video.title}
    />
  );
}

function GuildTheater({ video, playlist, onPick, onClose, nativeUrl }: { video: GuildVideo; nativeUrl?: string; playlist: GuildVideo[]; onPick: (v: GuildVideo) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => onClose(), [onClose]);
  const i = playlist.findIndex((v) => v.id === video.id);
  const screenRef = useRef<HTMLDivElement>(null);
  // Plein écran de l'écran entier (et paysage sur Android) quand le navigateur le permet.
  const [canFull] = useState(() => typeof document !== "undefined" && !!document.fullscreenEnabled);
  const fullscreen = useCallback(async () => {
    const el = screenRef.current;
    if (!el) return;
    try {
      const player = el.querySelector("video") as
        (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;

      if (player?.webkitEnterFullscreen) {
        player.webkitEnterFullscreen();
        return;
      }

      await el.requestFullscreen();
      const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      await o.lock?.("landscape").catch(() => {});
    } catch { /* refusé : le bouton plein écran du lecteur Drive reste disponible */ }
  }, []);
  const step = useCallback((d: 1 | -1) => { if (playlist.length > 1) onPick(playlist[(i + d + playlist.length) % playlist.length]); }, [i, playlist, onPick]);
  useBackClose(true, close);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      // Flèches : seulement quand le lecteur n'a pas le focus (il gère lui-même ses touches).
      else if (!["IFRAME", "VIDEO", "INPUT", "BUTTON"].includes(document.activeElement?.tagName ?? "") && e.key === "ArrowRight") step(1);
      else if (!["IFRAME", "VIDEO", "INPUT", "BUTTON"].includes(document.activeElement?.tagName ?? "") && e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [close, step]);
  return (
    <div className="cin-theater cin-guild-theater" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div ref={ref} tabIndex={-1} className="cin-room cin-guild-room" role="dialog" aria-modal="true" aria-labelledby="cin-guild-room-title">
        <div className="cin-room-top">
          <span className="cin-room-top-title">Cinéma de la Guilde</span>
          {canFull && <button type="button" className="cin-top-btn" onClick={fullscreen} aria-label="Plein écran"><Maximize size={18} aria-hidden="true" /><span>Plein écran</span></button>}
          <button type="button" className="cin-top-btn" onClick={close} aria-label="Quitter la salle"><X size={20} aria-hidden="true" /></button>
        </div>
        <div className="cin-screen cin-guild-screen" key={video.id} ref={screenRef}>
          <GuildPlayback key={nativeUrl ?? video.id} video={video} src={nativeUrl} />
        </div>
        <div className="cin-room-info is-single cin-guild-info">
          <div className="cin-room-now">
            <div>
              <p className="cin-room-meta">Séance {i + 1} sur {playlist.length}{video.collection ? ` · ${video.collection}` : ""}{duration(video.durationMs) ? ` · ${duration(video.durationMs)}` : ""}</p>
              <h2 id="cin-guild-room-title" className="gk-display">{video.title}</h2>
              {video.description && <p className="cin-room-syn">{video.description}</p>}
            </div>
            {playlist.length > 1 && (
              <div className="cin-room-steps">
                <button type="button" className="cin-step" onClick={() => step(-1)} aria-label="Séance précédente"><ChevronLeft size={22} aria-hidden="true" /> Précédente</button>
                <button type="button" className="cin-step" onClick={() => step(1)}>Séance suivante <ChevronRight size={20} aria-hidden="true" /></button>
              </div>
            )}
          </div>
          <GuildVideoShare key={video.id} video={video} />
          {playlist.length > 1 && (
            <div className="cin-program">
              <p className="cin-where-title">Au programme</p>
              <ol className="cin-program-list">
                {playlist.map((v, k) => (
                  <li key={v.id}>
                    <button type="button" className="cin-program-item" aria-current={v.id === video.id ? "true" : undefined} onClick={() => onPick(v)} style={{ "--tk": TICKET_COLORS[k % TICKET_COLORS.length] } as React.CSSProperties}>
                      <span className="cin-program-shot">
                        {v.thumb
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={v.thumb.replace(/=w\d+$/, "=w320")} alt="" loading="lazy" referrerPolicy="no-referrer" />
                          : null}
                        <b>{String(k + 1).padStart(2, "0")}</b>
                      </span>
                      <span className="cin-program-title">{v.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Séries gratuites et légales : épisodes complets sur les chaînes YouTube officielles. */
function FreeShows({ onOpen }: { onOpen: (s: FreeShow) => void }) {
  return (
    <section className="cin-free" aria-labelledby="cin-free-title">
      <div className="gk-wrap cin-intro">
        <span className="gk-chapter"><b>▶</b><span>MURYŌ · GRATUIT ET LÉGAL</span></span>
        <h2 id="cin-free-title" className="gk-display cin-h2"><WordReveal>Des saisons entières, <em>offertes.</em></WordReveal></h2>
        <p>Les chaînes YouTube officielles publient des épisodes complets en français. Choisis une série : la saison se lance ici, épisode après épisode.</p>
      </div>
      <ul className="gk-wrap cin-free-grid">
        {FREE_SHOWS.map((s, k) => (
          <li key={s.key} style={{ "--tk": s.color, "--i": k } as React.CSSProperties}>
            <button type="button" className="cin-free-card" onClick={() => onOpen(s)} aria-label={`${s.title} : regarder gratuitement (${s.seasons.length} ${s.seasons.length > 1 ? "saisons" : "playlist"})`}>
              <span className="cin-free-shot">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ytThumb(s.seasons[0].first)} alt="" loading="lazy" />
                <span className="cin-free-kind">{s.kind}</span>
                <span className="cin-ticket-play" aria-hidden="true"><Play size={24} fill="currentColor" /></span>
              </span>
              <span className="cin-free-body">
                <span className="cin-free-title">{s.title}</span>
                <span className="cin-free-pitch">{s.pitch}</span>
                <span className="cin-free-meta">{s.seasons.map((x) => x.label).join(" · ")}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="gk-wrap cin-credit">Vidéos des chaînes officielles des ayants droit, lues avec le lecteur YouTube. Leur disponibilité peut varier selon le pays : le lecteur l&apos;indique, et la chaîne reste accessible.</p>
    </section>
  );
}

/** Salle d'une série gratuite : playlist officielle en lecture continue, choix de la saison. */
function FreeTheater({ show, onClose }: { show: FreeShow; onClose: () => void }) {
  const [season, setSeason] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => onClose(), [onClose]);
  const [canFull] = useState(() => typeof document !== "undefined" && !!document.fullscreenEnabled);
  useBackClose(true, close);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [close]);
  const s = show.seasons[season];
  return (
    <div className="cin-theater" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div ref={ref} tabIndex={-1} className="cin-room" role="dialog" aria-modal="true" aria-labelledby="cin-free-room-title">
        <div className="cin-room-top">
          <span className="cin-room-top-title">{show.title} · {s.label}</span>
          {canFull && <button type="button" className="cin-top-btn" onClick={() => screenRef.current?.requestFullscreen().catch(() => {})} aria-label="Plein écran"><Maximize size={18} aria-hidden="true" /><span>Plein écran</span></button>}
          <button type="button" className="cin-top-btn" onClick={close} aria-label="Quitter la salle"><X size={20} aria-hidden="true" /></button>
        </div>
        <div className="cin-screen" key={s.list} ref={screenRef}>
          <iframe src={ytPlaylistEmbed(s.list)} title={`${show.title} · ${s.label}`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        </div>
        <div className="cin-room-info is-single">
          <div className="cin-room-now">
            <div>
              <p className="cin-room-meta">{show.kind} · gratuit · chaîne officielle{show.verified ? " vérifiée" : ""}</p>
              <h2 id="cin-free-room-title" className="gk-display">{show.title}</h2>
              <p className="cin-room-syn">{show.pitch} Les épisodes s&apos;enchaînent ; la liste complète est dans le lecteur.</p>
            </div>
            <a className="cin-step" href={ytChannelUrl(show.channelId)} target="_blank" rel="noopener noreferrer"><ExternalLink size={18} aria-hidden="true" /> {show.channel}</a>
          </div>
          {show.seasons.length > 1 && (
            <div className="cin-program">
              <p className="cin-where-title">Choisir</p>
              <div className="cin-seasons" role="group" aria-label="Saison">
                {show.seasons.map((x, k) => (
                  <button key={x.list} type="button" className="cin-season" aria-pressed={k === season} onClick={() => setSeason(k)} style={{ "--tk": show.color } as React.CSSProperties}>{x.label}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
