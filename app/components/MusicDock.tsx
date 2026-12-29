"use client";

// Lecteur de musique flottant, commun à tout le site.
// - YouTube : morceau complet pour tout le monde, sans compte (publicités possibles).
//   Le lecteur officiel reste visible (au moins 200 × 200 px) pendant la lecture,
//   comme l'exigent les règles d'intégration de YouTube : « Réduire » met en pause.
// - Spotify : lecteur officiel (extrait de 30 s sans compte Spotify).
// Rien ne démarre sans un appui du visiteur. La lecture continue d'une page à
// l'autre du site (le lecteur vit dans la mise en page racine).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronDown, ChevronUp, ExternalLink, ListMusic, Maximize2, Minimize2, Music, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume2, VolumeX, X } from "lucide-react";
import type { MemberTrack } from "../../lib/member-extras";
import { PROVIDER_LABEL, PROVIDER_LIMIT, isPlayable, openUrl, youtubeSearchUrl } from "../../lib/music";
import { audioClaimed, readPrefs, themeMayAutostart, writePrefs, DEFAULT_PREFS, type SoundPrefs, type ThemeBehavior } from "../../lib/audio-bus";
import SoundInvite from "./SoundInvite";

export type TrackKind = "theme" | "favori" | "ost" | "generique" | "evenement";
export const KIND_LABEL: Record<TrackKind, string> = { theme: "Thème de personnage", favori: "Musique favorite", ost: "OST favorite", generique: "Générique", evenement: "Événement" };

export interface DockTrack extends MemberTrack {
  /** Membre dont c'est la playlist (affiché dans le lecteur). */
  owner?: string;
  /** Identifiant du membre (lien vers sa fiche). */
  ownerId?: number;
  kind?: TrackKind;
  /** Couleur du thème du membre : le lecteur s'en habille discrètement. */
  accent?: string;
  /** Portrait anime du membre : pochette de repli quand la piste n'en a pas. */
  art?: string;
}

export type ThemeOffer = "started" | "same" | "skipped" | "needs-tap";

interface DockApi {
  current: DockTrack | null;
  playing: boolean;
  /** Lecture refusée par le navigateur (pas d'appui) : afficher un bouton Lecture. */
  blocked: boolean;
  prefs: SoundPrefs;
  /** Lance une file de morceaux à partir de l'index donné. */
  play: (queue: DockTrack[], index?: number) => void;
  /** Propose le thème d'un membre selon les préférences du visiteur (jamais forcé). */
  offerTheme: (t: DockTrack) => ThemeOffer;
  toggle: () => void;
  /** Met en pause et réduit le lecteur (ex. pendant un combat plein écran). */
  minimize: () => void;
  isCurrent: (t: MemberTrack) => boolean;
}

const Ctx = createContext<DockApi | null>(null);
export const useMusicDock = () => useContext(Ctx);

// ─── API IFrame YouTube (types minimaux) ─────────────────────────────────────
interface YTPlayer { loadVideoById(id: string): void; playVideo(): void; pauseVideo(): void; destroy(): void }
interface YTNamespace { Player: new (el: HTMLElement, o: Record<string, unknown>) => YTPlayer }
declare global { interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void } }

let ytReady: Promise<YTNamespace> | null = null;
function loadYouTube(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytReady) return ytReady;
  ytReady = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); if (window.YT) resolve(window.YT); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => { ytReady = null; reject(new Error("YouTube injoignable")); };
    document.head.appendChild(s);
  });
  return ytReady;
}

const key = (t: MemberTrack) => `${t.provider}:${t.id}`;
const fmt = (t: number) => (Number.isFinite(t) && t >= 0 ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}` : "0:00");
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

/** Volume progressif d'un élément audio (fondu), annulable. */
function fade(el: HTMLAudioElement, to: number, sec: number, done?: () => void): () => void {
  const from = el.volume;
  if (sec <= 0.05 || Math.abs(to - from) < 0.01) { el.volume = Math.min(1, Math.max(0, to)); done?.(); return () => {}; }
  let raf = 0; const t0 = performance.now();
  const tick = (now: number) => {
    const k = Math.min(1, (now - t0) / (sec * 1000));
    el.volume = Math.min(1, Math.max(0, from + (to - from) * k));
    if (k < 1) raf = requestAnimationFrame(tick); else done?.();
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

export function MusicDockProvider({ children }: { children: React.ReactNode }) {
  const [queue, setQueue] = useState<DockTrack[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [minimized, setMinimized] = useState(false);
  // Bulle : le lecteur se réduit à l'écran vidéo (200 × 200, règle YouTube) et continue
  // de jouer pendant qu'on se balade sur le site ; déplaçable, il se range dans un coin.
  const [bubble, setBubble] = useState(false);
  const [corner, setCorner] = useState<"br" | "bl" | "tr" | "tl">(() => {
    try { const c = localStorage.getItem("gk-mdock-corner"); return c === "bl" || c === "tr" || c === "tl" ? c : "br"; } catch { return "br"; }
  });
  const drag = useRef<{ x: number; y: number; dx: number; dy: number; moved: boolean } | null>(null);
  const pathname = usePathname();
  const startPath = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const playerKind = useRef<"youtube" | null>(null);
  const current = queue[index] ?? null;
  // Fichiers audio : deux éléments pour le fondu enchaîné d'une piste à l'autre.
  const els = useRef<HTMLAudioElement[]>([]);
  const active = useRef(0);
  const fades = useRef<(() => void)[]>([() => {}, () => {}]);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [blocked, setBlocked] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [loopMode, setLoopMode] = useState<"off" | "all" | "one">("all");
  const [shuffle, setShuffle] = useState(false);
  const [muted, setMuted] = useState(false);
  const [prefs, setPrefs] = useState<SoundPrefs>(DEFAULT_PREFS);
  const prefsRef = useRef(prefs);
  const resumeAfterClaim = useRef(false);
  const loopModeRef = useRef(loopMode);
  useEffect(() => { loopModeRef.current = loopMode; }, [loopMode]);
  const shuffleRef = useRef(false);
  useEffect(() => { shuffleRef.current = shuffle; }, [shuffle]);
  const playingRef = useRef(false);
  useEffect(() => { playingRef.current = playing; }, [playing]);
  useEffect(() => {
    const sync = () => { const p = readPrefs(); prefsRef.current = p; setPrefs(p); };
    sync();
    window.addEventListener("gk:sound-prefs", sync);
    return () => window.removeEventListener("gk:sound-prefs", sync);
  }, []);
  const indexRef = useRef(0);
  const queueRef = useRef<DockTrack[]>([]);
  useEffect(() => { indexRef.current = index; queueRef.current = queue; }, [index, queue]);

  const step = useCallback((dir: 1 | -1) => {
    const q = queueRef.current;
    if (q.length < 2) return;
    setError(null);
    setIndex((i) => {
      if (shuffleRef.current && q.length > 2) { let n = i; while (n === i) n = Math.floor(Math.random() * q.length); return n; }
      return (i + dir + q.length) % q.length;
    });
  }, []);


  // Charge ou change la vidéo YouTube quand le morceau courant change.
  useEffect(() => {
    if (!current || current.provider !== "youtube" || minimized) return;
    let cancelled = false;
    loadYouTube().then((YT) => {
      if (cancelled || !host.current) return;
      if (player.current && playerKind.current === "youtube") { player.current.loadVideoById(current.id); return; }
      const el = document.createElement("div");
      host.current.replaceChildren(el);
      playerKind.current = "youtube";
      player.current = new YT.Player(el, {
        host: "https://www.youtube-nocookie.com",
        videoId: current.id,
        width: "100%", height: "100%",
        playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1 },
        events: {
          onStateChange: (e: { data: number }) => {
            if (e.data === 1) setPlaying(true);
            if (e.data === 2) setPlaying(false);
            if (e.data === 0) { setPlaying(false); if (queueRef.current.length > 1) step(1); }
          },
          onError: (e: { data: number }) => {
            setPlaying(false);
            setError(e.data === 101 || e.data === 150 ? "Cette vidéo ne peut pas être lue ici : ouvre-la sur YouTube." : "Lecture impossible pour le moment.");
          },
        },
      });
    }).catch(() => setError("YouTube est injoignable : ouvre le morceau dans un nouvel onglet."));
    return () => { cancelled = true; };
  }, [current, minimized, step]);

  // Le lecteur YouTube est détruit dès qu'on passe à Spotify, qu'on réduit ou qu'on ferme.
  const dropYouTube = useCallback(() => {
    try { player.current?.destroy(); } catch { /* déjà détruit */ }
    player.current = null; playerKind.current = null;
    host.current?.replaceChildren();
  }, []);
  useEffect(() => { if (current?.provider !== "youtube") dropYouTube(); }, [current, dropYouTube]);

  // ── Moteur des fichiers audio ──────────────────────────────────────────────
  const getEls = useCallback(() => {
    if (!els.current.length) {
      els.current = [0, 1].map(() => { const a = new Audio(); a.preload = "metadata"; a.setAttribute("playsinline", ""); return a; });
    }
    return els.current;
  }, []);
  const targetVol = useCallback((t: DockTrack | null) => (muted ? 0 : prefsRef.current.volume * (t?.volume ?? 1)), [muted]);
  const fileTrack = useRef<DockTrack | null>(null);

  /** Arrête un élément en fondu puis libère son flux (iOS garde sinon chaque flux ouvert). */
  const stopEl = useCallback((i: number, sec: number) => {
    const el = els.current[i];
    if (!el) return;
    fades.current[i]();
    fades.current[i] = fade(el, 0, reduced() ? 0 : sec, () => { el.pause(); el.removeAttribute("src"); el.load(); });
  }, []);

  const startFile = useCallback((t: DockTrack) => {
    const [a, b] = getEls();
    const prev = fileTrack.current;
    const sameTrack = prev && key(prev) === key(t);
    const cur = [a, b][active.current];
    if (sameTrack && cur.getAttribute("src")) { // même piste (retour sur une fiche) : pas de redémarrage
      if (cur.paused) { cur.play().then(() => { setPlaying(true); setBlocked(false); fades.current[active.current](); fades.current[active.current] = fade(cur, targetVol(t), 0.4); }).catch(() => { setBlocked(true); setPlaying(false); }); }
      return;
    }
    const next = 1 - active.current;
    const el = [a, b][next];
    if (prev) stopEl(active.current, Math.max(0.6, prev.fadeOut ?? 1.2));
    active.current = next; fileTrack.current = t;
    fades.current[next]();
    el.volume = 0; el.loop = false;
    el.src = t.id;
    const seek = () => { if (t.start) { try { el.currentTime = t.start; } catch { /* pas encore prêt */ } } };
    el.addEventListener("loadedmetadata", seek, { once: true });
    setTime(t.start ?? 0); setDuration(t.duration ?? 0);
    el.play().then(() => {
      setPlaying(true); setBlocked(false);
      fades.current[next] = fade(el, targetVol(t), reduced() ? 0 : (t.fadeIn ?? 0.8));
    }).catch((e: Error) => {
      setPlaying(false);
      if (e.name === "NotAllowedError") setBlocked(true);
      else if (e.name !== "AbortError") setError("Ce fichier audio ne peut pas être lu.");
    });
  }, [getEls, stopEl, targetVol]);

  // Suivi de la lecture : progression, point de fin, boucle, piste suivante.
  // Les deux éléments sont écoutés : le fondu enchaîné change l'élément actif juste après
  // ce rendu (startFile), et seuls les évènements de l'élément actif comptent.
  useEffect(() => {
    if (!current || current.provider !== "file") return;
    const pair = getEls();
    const live = (e: Event) => e.currentTarget === pair[active.current];
    const elNow = () => pair[active.current];
    let last = 0;
    const onTime = (e: Event) => {
      if (!live(e)) return;
      const el = elNow();
      const now = performance.now();
      const t = fileTrack.current;
      if (!t) return;
      const end = t.end ?? (Number.isFinite(el.duration) ? el.duration : 0);
      if (end && el.currentTime >= end - 0.15) { onEnd(); return; }
      if (now - last > 250) { last = now; setTime(el.currentTime); if (Number.isFinite(el.duration)) setDuration(t.end ?? el.duration); }
    };
    const onEnd = (e?: Event) => {
      if (e && !live(e)) return;
      const el = elNow();
      const t = fileTrack.current;
      if (!t) return;
      if (t.loop || loopModeRef.current === "one" || (queueRef.current.length < 2 && loopModeRef.current === "all" && t.loop)) {
        try { el.currentTime = t.start ?? 0; } catch { /* rien */ }
        void el.play().catch(() => {});
        return;
      }
      if (queueRef.current.length > 1 && (loopModeRef.current === "all" || indexRef.current < queueRef.current.length - 1)) step(1);
      else { el.pause(); setPlaying(false); setTime(t.start ?? 0); try { el.currentTime = t.start ?? 0; } catch { /* rien */ } }
    };
    const onPause = (e: Event) => { if (live(e) && !elNow().ended) setPlaying(false); };
    const onPlay = (e: Event) => { if (live(e)) setPlaying(true); };
    const onErr = (e: Event) => { if (live(e) && elNow().getAttribute("src") && elNow().getAttribute("src") !== SILENT) { setPlaying(false); setError("Ce fichier audio est indisponible."); } };
    const events: [string, (e: Event) => void][] = [["timeupdate", onTime], ["ended", onEnd], ["pause", onPause], ["play", onPlay], ["error", onErr]];
    for (const el of pair) for (const [n, f] of events) el.addEventListener(n, f);
    return () => { for (const el of pair) for (const [n, f] of events) el.removeEventListener(n, f); };
  }, [current, getEls, step]);

  useEffect(() => {
    if (current?.provider === "file") { const t = current; void Promise.resolve().then(() => startFile(t)); }
    else if (fileTrack.current) { stopEl(active.current, 0.8); fileTrack.current = null; }
  }, [current, startFile, stopEl]);

  // Volume du visiteur ou coupure du son : appliqué sans relancer la piste.
  useEffect(() => {
    const el = els.current[active.current];
    if (el && fileTrack.current && !el.paused) { fades.current[active.current](); fades.current[active.current] = fade(el, targetVol(fileTrack.current), 0.2); }
  }, [prefs.volume, muted, targetVol]);

  const seekTo = useCallback((sec: number) => {
    const el = els.current[active.current];
    if (!el || !fileTrack.current) return;
    try { el.currentTime = Math.max(0, sec); setTime(sec); } catch { /* flux pas prêt */ }
  }, []);

  const pauseFile = useCallback((sec = 0.35) => {
    const el = els.current[active.current];
    if (!el || el.paused) return;
    fades.current[active.current]();
    fades.current[active.current] = fade(el, 0, reduced() ? 0 : sec, () => el.pause());
  }, []);
  const resumeFile = useCallback(() => {
    const el = els.current[active.current];
    if (!el || !fileTrack.current) return;
    el.play().then(() => { setBlocked(false); fades.current[active.current](); fades.current[active.current] = fade(el, targetVol(fileTrack.current), reduced() ? 0 : 0.5); })
      .catch((e: Error) => { if (e.name === "NotAllowedError") setBlocked(true); });
  }, [targetVol]);

  const play = useCallback((q: DockTrack[], i = 0) => {
    const list = q.filter(isPlayable);
    if (!list.length) return;
    startPath.current = window.location.pathname; setBubble(false);
    const start = Math.max(0, list.findIndex((t) => key(t) === key(q[i] ?? list[0])));
    setError(null); setMinimized(false); setBlocked(false); setQueue(list); setIndex(start);
    setPlaying(list[start].provider === "spotify");
    // Appui du visiteur : on débloque tout de suite l'élément audio (règle iOS).
    if (list[start].provider === "file") { const el = getEls()[1 - active.current]; if (!el.getAttribute("src")) { el.src = SILENT; void el.play().catch(() => {}); } }
  }, [getEls]);


  const gkPendingProfileTheme = useRef<{
    track: DockTrack;
    path: string;
  } | null>(null);

  const gkActiveProfilePath = useRef<string | null>(null);

  const gkPreviousPlaylist = useRef<{
    tracks: DockTrack[];
    index: number;
  } | null>(null);

  const offerTheme = useCallback((t: DockTrack): ThemeOffer => {
    gkPendingProfileTheme.current =
      t.provider === "file" &&
      t.autoplay !== false
        ? { track: t, path: window.location.pathname }
        : null;

    // La fiche a un thème qui peut démarrer seul : l'invitation sonore a désormais un sens.
    if (t.autoplay !== false && isPlayable(t)) window.dispatchEvent(new CustomEvent("gk:theme-available", { detail: { file: t.provider === "file" } }));
    const cur = queueRef.current[indexRef.current];
    if (cur && key(cur) === key(t)) return "same";
    if (t.autoplay === false || audioClaimed()) return "skipped";
    if (!themeMayAutostart(prefsRef.current, playingRef.current)) return "skipped";
    if (t.provider !== "file") return "needs-tap";
    startPath.current = window.location.pathname; setBubble(false);
    setError(null); setMinimized(false); setQueue([t]); setIndex(0);

    if (!gkActiveProfilePath.current) {
      const previous = queueRef.current[indexRef.current];

      gkPreviousPlaylist.current =
        previous &&
        previous.kind !== "theme" &&
        playingRef.current
          ? { tracks: [...queueRef.current], index: indexRef.current }
          : null;
    }

    gkActiveProfilePath.current = window.location.pathname;
    return "started";
  }, []);

  const toggle = useCallback(() => {
    if (!current) return;
    if (minimized) { setMinimized(false); return; } // réouvre : la vidéo reprend
    if (current.provider === "file") { if (playing) pauseFile(); else resumeFile(); return; }
    if (current.provider !== "youtube" || !player.current) return;
    if (playing) player.current.pauseVideo(); else player.current.playVideo();
  }, [current, minimized, playing, pauseFile, resumeFile]);

  const minimize = useCallback(() => {
    try { player.current?.pauseVideo(); } catch { /* lecteur pas prêt */ }
    if (fileTrack.current) { pauseFile(); setPlaying(false); setMinimized(true); setExpanded(false); return; }
    dropYouTube(); setPlaying(false); setMinimized(true);
  }, [dropYouTube, pauseFile]);

  // Priorités : cérémonie, vidéo, extrait ou combat suspendent le lecteur, qui reprend ensuite.
  useEffect(() => {
    const onClaim = () => {
      if (!playingRef.current) return;
      resumeAfterClaim.current = true;
      if (fileTrack.current) pauseFile(0.5);
      else { try { player.current?.pauseVideo(); } catch { /* lecteur pas prêt */ } }
    };
    const onRelease = (e: Event) => {
      if ((e as CustomEvent<{ active: string[] }>).detail.active.length || !resumeAfterClaim.current) return;
      resumeAfterClaim.current = false;
      if (fileTrack.current) resumeFile();
      else { try { player.current?.playVideo(); } catch { /* lecteur pas prêt */ } }
    };
    window.addEventListener("gk:audio-claim", onClaim);
    window.addEventListener("gk:audio-release", onRelease);
    return () => { window.removeEventListener("gk:audio-claim", onClaim); window.removeEventListener("gk:audio-release", onRelease); };
  }, [pauseFile, resumeFile]);

  // Écran verrouillé et centre de contrôle (Media Session), quand le navigateur le permet.
  useEffect(() => {
    if (!("mediaSession" in navigator) || !current) return;
    const ms = navigator.mediaSession;
    try {
      const art = current.cover ?? (current.provider === "youtube" ? `https://i.ytimg.com/vi/${current.id}/hqdefault.jpg` : undefined);
      ms.metadata = new MediaMetadata({
        title: current.title || "Morceau sans titre",
        artist: [current.artist, current.owner ? `Guilde Otaku · ${current.owner}` : "Guilde Otaku"].filter(Boolean).join(" · "),
        album: current.work ?? current.album ?? (current.kind ? KIND_LABEL[current.kind] : ""),
        artwork: art ? [{ src: art, sizes: "512x512" }] : [],
      });
      if (current.provider === "file") {
        ms.setActionHandler("play", () => resumeFile());
        ms.setActionHandler("pause", () => pauseFile(0.2));
        ms.setActionHandler("seekto", (d) => { if (typeof d.seekTime === "number") seekTo(d.seekTime); });
      }
      ms.setActionHandler("previoustrack", queueRef.current.length > 1 ? () => step(-1) : null);
      ms.setActionHandler("nexttrack", queueRef.current.length > 1 ? () => step(1) : null);
    } catch { /* API partielle (anciens Safari) */ }
  }, [current, pauseFile, resumeFile, seekTo, step]);
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    try { navigator.mediaSession.playbackState = !current ? "none" : playing ? "playing" : "paused"; } catch { /* rien */ }
  }, [current, playing]);
  // On quitte la page d'où vient la musique : le lecteur passe en bulle et continue.
  useEffect(() => {
    if (!current || minimized || !startPath.current || pathname === startPath.current) return;
    void Promise.resolve().then(() => setBubble(true));
  }, [pathname, current, minimized]);

  // Glisser la bulle, puis la ranger dans le coin le plus proche (mémorisé).
  const onDragStart = (e: React.PointerEvent) => {
    if (!bubble || (e.target as HTMLElement).closest("button, a, iframe")) return;
    drag.current = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
  };
  const onDragMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    d.dx = e.clientX - d.x; d.dy = e.clientY - d.y;
    if (Math.abs(d.dx) + Math.abs(d.dy) > 6) d.moved = true;
    (e.currentTarget as HTMLElement).style.translate = `${d.dx}px ${d.dy}px`;
  };
  const onDragEnd = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect(); // position lâchée (avant de retirer le décalage)
    el.style.translate = "";
    if (!d?.moved) return;
    const c = `${r.top + r.height / 2 < window.innerHeight / 2 ? "t" : "b"}${r.left + r.width / 2 < window.innerWidth / 2 ? "l" : "r"}` as typeof corner;
    setCorner(c);
    try { localStorage.setItem("gk-mdock-corner", c); } catch { /* stockage indisponible */ }
  };

  const close = () => {
    dropYouTube();
    if (fileTrack.current) { stopEl(active.current, 0.4); fileTrack.current = null; }
    setQueue([]); setIndex(0); setPlaying(false); setMinimized(false); setError(null); setExpanded(false); setBlocked(false);
  };
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setExpanded(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);
  const setBehavior = (b: ThemeBehavior) => writePrefs({ behavior: b });

  // Signale au reste du site qu'un lecteur occupe le bas de l'écran, avec sa hauteur :
  // la page réserve cette place en bas pour que rien ne reste caché dessous.
  const dockRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const state = !current ? "" : minimized ? "min" : "open";
    if (state) document.body.dataset.musicDock = state; else delete document.body.dataset.musicDock;
    const el = dockRef.current;
    if (!el) { document.body.style.removeProperty("--mdock-h"); return; }
    const set = () => document.body.style.setProperty("--mdock-h", `${Math.ceil(el.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [current, minimized]);

  const api = useMemo<DockApi>(() => ({
    current, playing: playing && !minimized, blocked, prefs, play, offerTheme, toggle, minimize,
    isCurrent: (t) => !!current && key(t) === key(current),
  }), [current, playing, minimized, blocked, prefs, play, offerTheme, toggle, minimize]);

  const label = current ? [current.title, current.artist].filter(Boolean).join(" · ") || "Morceau sans titre" : "";


  useEffect(() => {
    const active = gkActiveProfilePath.current;

    if (!active || active === pathname) return;

    const pending = gkPendingProfileTheme.current;
    if (pending && pending.path !== pathname) {
      gkPendingProfileTheme.current = null;
    }

    const timer = window.setTimeout(() => {
      if (!gkActiveProfilePath.current ||
          gkActiveProfilePath.current === pathname) return;

      const previous = gkPreviousPlaylist.current;
      const current = queueRef.current[indexRef.current];

      gkActiveProfilePath.current = null;
      gkPreviousPlaylist.current = null;

      if (!current || current.kind !== "theme") return;
      if (prefsRef.current.behavior === "garder") return;

      if (
        previous &&
        previous.tracks.length &&
        prefsRef.current.consent === "on" &&
        prefsRef.current.behavior === "suivre" &&
        playingRef.current &&
        !audioClaimed()
      ) {
        play(previous.tracks, previous.index);
      } else {
        minimize();
        setQueue([]);
      }
    }, /^\/membres\/[^/]+/.test(pathname) ? 1100 : 0);

    return () => window.clearTimeout(timer);
  }, [pathname, play, minimize]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <SoundInvite suppress={playing} onEnable={() => {
    getEls().forEach((el) => { if (!el.getAttribute("src")) { el.src = SILENT; void el.play().catch(() => {}); } });

    const pending = gkPendingProfileTheme.current;

    if (
      pending &&
      pending.path === window.location.pathname &&
      !audioClaimed()
    ) {
      if (offerTheme(pending.track) === "started") {
        startFile(pending.track);
      }
    }
  }} />
      {current && (
        <aside
          ref={dockRef}
          className={`mdock${minimized ? " is-min" : ""}${bubble && !minimized ? ` is-bubble at-${corner}` : ""}`}
          aria-label="Lecteur de musique"
          style={current.accent ? ({ "--mdock-accent": current.accent } as React.CSSProperties) : undefined}
          onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}
        >
          {minimized ? (
            <button type="button" className="mdock-pill" onClick={() => setMinimized(false)} aria-label={`Reprendre ${label}`}>
              <Cover t={current} />
              <span className="mdock-pill-txt"><strong>{current.title || "Morceau sans titre"}</strong><small>En pause · reprendre</small></span>
              <Play size={18} aria-hidden="true" />
            </button>
          ) : current.provider === "file" ? (
            <div className={`mdock-card mdock-card--file${expanded ? " is-expanded" : ""}`} role={expanded ? "region" : undefined} aria-label={expanded ? "Lecteur développé" : undefined}>
              {expanded && (
                <div className="mdock-x-art">
                  <Cover t={current} size={320} />
                </div>
              )}
              <div className="mdock-head">
                {!expanded && <Cover t={current} />}
                <div className="mdock-txt" aria-live="polite">
                  <small>{current.kind ? KIND_LABEL[current.kind] : "Ongaku"}{current.owner ? ` · ${current.owner}` : ""}{queue.length > 1 ? ` · ${index + 1}/${queue.length}` : ""}</small>
                  <strong>{current.title || "Morceau sans titre"}</strong>
                  {(current.artist || (expanded && current.work)) && <span>{[current.artist, expanded ? current.work : null].filter(Boolean).join(" · ")}</span>}
                </div>
                {!expanded && (
                  <button type="button" className="mdock-play mdock-play--sm" onClick={toggle} aria-label={playing ? "Pause" : "Lecture"}>
                    {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
                  </button>
                )}
                <button type="button" className="mdock-icon" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} aria-label={expanded ? "Réduire le lecteur" : "Développer le lecteur"}>
                  {expanded ? <ChevronDown size={18} aria-hidden="true" /> : <ChevronUp size={18} aria-hidden="true" />}
                </button>
                {!expanded && <button type="button" className="mdock-icon mdock-min" onClick={minimize} aria-label="Mettre en pause et réduire"><Minimize2 size={16} aria-hidden="true" /></button>}
                <button type="button" className="mdock-icon" onClick={close} aria-label="Fermer le lecteur"><X size={18} aria-hidden="true" /></button>
              </div>
              <div className="mdock-progress">
                {expanded && <span className="mdock-t">{fmt(time - (current.start ?? 0))}</span>}
                <input
                  type="range" className="mdock-range" min={current.start ?? 0} max={Math.max((current.start ?? 0) + 1, duration || 1)} step={0.5} value={Math.min(time, duration || time)}
                  onChange={(e) => seekTo(Number(e.target.value))} aria-label="Position dans le morceau"
                  aria-valuetext={`${fmt(time - (current.start ?? 0))} sur ${fmt(duration - (current.start ?? 0))}`}
                  style={{ "--p": `${duration ? ((time - (current.start ?? 0)) / Math.max(1, duration - (current.start ?? 0))) * 100 : 0}%` } as React.CSSProperties}
                />
                {expanded && <span className="mdock-t">{fmt(duration - (current.start ?? 0))}</span>}
              </div>
              {blocked && (
                <p className="mdock-note">Le navigateur attend un appui pour lancer la musique. <button type="button" className="mdock-inline" onClick={toggle}>Lecture</button></p>
              )}
              {error && <p className="mdock-error" role="alert">{error}</p>}
              {expanded && (
                <>
                  <div className="mdock-bar mdock-bar--x">
                    <button type="button" className="mdock-icon" onClick={() => setShuffle((v) => !v)} aria-pressed={shuffle} aria-label="Lecture aléatoire" disabled={queue.length < 3}><Shuffle size={17} aria-hidden="true" /></button>
                    <button type="button" className="mdock-icon" onClick={() => step(-1)} disabled={queue.length < 2} aria-label="Morceau précédent"><SkipBack size={20} aria-hidden="true" /></button>
                    <button type="button" className="mdock-play" onClick={toggle} aria-label={playing ? "Pause" : "Lecture"}>
                      {playing ? <Pause size={22} aria-hidden="true" /> : <Play size={22} aria-hidden="true" />}
                    </button>
                    <button type="button" className="mdock-icon" onClick={() => step(1)} disabled={queue.length < 2} aria-label="Morceau suivant"><SkipForward size={20} aria-hidden="true" /></button>
                    <button type="button" className="mdock-icon" onClick={() => setLoopMode((m) => (m === "all" ? "one" : m === "one" ? "off" : "all"))} aria-pressed={loopMode !== "off"}
                      aria-label={loopMode === "one" ? "Répéter ce morceau (actif)" : loopMode === "all" ? "Répéter la liste (actif)" : "Répétition désactivée"}>
                      {loopMode === "one" ? <Repeat1 size={17} aria-hidden="true" /> : <Repeat size={17} aria-hidden="true" />}
                    </button>
                  </div>
                  <div className="mdock-vol">
                    <button type="button" className="mdock-icon" onClick={() => setMuted((v) => !v)} aria-pressed={muted} aria-label={muted ? "Rétablir le son" : "Couper le son"}>
                      {muted ? <VolumeX size={17} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}
                    </button>
                    <input type="range" className="mdock-range" min={0} max={1} step={0.05} value={prefs.volume} onChange={(e) => writePrefs({ volume: Number(e.target.value) })} aria-label="Volume"
                      style={{ "--p": `${prefs.volume * 100}%` } as React.CSSProperties} />
                  </div>
                  {queue.length > 1 && (
                    <details className="mdock-queue">
                      <summary><ListMusic size={15} aria-hidden="true" /> File d&apos;attente ({queue.length})</summary>
                      <ol>
                        {queue.map((t, i) => (
                          <li key={key(t)}><button type="button" aria-current={i === index ? "true" : undefined} onClick={() => setIndex(i)}>
                            <span>{t.title || "Morceau sans titre"}</span><small>{[t.artist, t.kind ? KIND_LABEL[t.kind] : null].filter(Boolean).join(" · ")}</small>
                          </button></li>
                        ))}
                      </ol>
                    </details>
                  )}
                  <fieldset className="mdock-behavior">
                    <legend>En changeant de fiche</legend>
                    {([["suivre", "Suivre les thèmes"], ["garder", "Garder la piste"], ["aucun", "Aucun thème auto"]] as const).map(([b, l]) => (
                      <button key={b} type="button" aria-pressed={prefs.behavior === b} onClick={() => setBehavior(b)}>{l}</button>
                    ))}
                  </fieldset>
                  {current.ownerId && <Link className="mdock-link mdock-link--member" href={`/membres/${current.ownerId}`} onClick={() => setExpanded(false)}>Fiche de {current.owner ?? "ce membre"}</Link>}
                </>
              )}
            </div>
          ) : (
            <div className={`mdock-card mdock-card--${current.provider}`}>
              <div className="mdock-head">
                <Cover t={current} />
                <div className="mdock-txt" aria-live="polite">
                  <small>{current.owner ? `Playlist de ${current.owner}` : "Ongaku"} · {index + 1}/{queue.length}</small>
                  <strong>{current.title || "Morceau sans titre"}</strong>
                  {current.artist && <span>{current.artist}</span>}
                </div>
                {current.provider === "youtube" && <button type="button" className="mdock-icon" onClick={() => setBubble(true)} aria-label="Mode bulle : continuer d'écouter en naviguant" title="Bulle (la musique continue)"><Minimize2 size={17} aria-hidden="true" /></button>}
                <button type="button" className="mdock-icon" onClick={minimize} aria-label="Réduire le lecteur (met en pause)" title="Réduire (pause)"><ChevronDown size={18} aria-hidden="true" /></button>
                <button type="button" className="mdock-icon" onClick={close} aria-label="Fermer le lecteur"><X size={18} aria-hidden="true" /></button>
              </div>
              {/* Commandes de la bulle (le reste du lecteur est masqué, la vidéo reste visible). */}
              {bubble && (
                <div className="mdock-bubble-bar">
                  <button type="button" className="mdock-icon" onClick={() => step(-1)} disabled={queue.length < 2} aria-label="Morceau précédent"><SkipBack size={16} aria-hidden="true" /></button>
                  {current.provider === "youtube" && <button type="button" className="mdock-icon" onClick={toggle} aria-label={playing ? "Pause" : "Lecture"}>{playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}</button>}
                  <button type="button" className="mdock-icon" onClick={() => step(1)} disabled={queue.length < 2} aria-label="Morceau suivant"><SkipForward size={16} aria-hidden="true" /></button>
                  <button type="button" className="mdock-icon" onClick={() => setBubble(false)} aria-label="Agrandir le lecteur"><Maximize2 size={16} aria-hidden="true" /></button>
                </div>
              )}
              {current.provider === "youtube" ? (
                <div className="mdock-video" ref={host} />
              ) : (
                <iframe
                  key={key(current)} className="mdock-spotify"
                  src={`https://open.spotify.com/embed/${current.id}?utm_source=generator`}
                  title={`Lecteur Spotify : ${label}`}
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"
                />
              )}
              {error && <p className="mdock-error" role="alert">{error}</p>}
              <div className="mdock-bar">
                <button type="button" className="mdock-icon" onClick={() => step(-1)} disabled={queue.length < 2} aria-label="Morceau précédent"><SkipBack size={18} aria-hidden="true" /></button>
                {current.provider === "youtube" && (
                  <button type="button" className="mdock-play" onClick={toggle} aria-label={playing ? "Pause" : "Lecture"}>
                    {playing ? <Pause size={20} aria-hidden="true" /> : <Play size={20} aria-hidden="true" />}
                  </button>
                )}
                <button type="button" className="mdock-icon" onClick={() => step(1)} disabled={queue.length < 2} aria-label="Morceau suivant"><SkipForward size={18} aria-hidden="true" /></button>
                <a className="mdock-link" href={openUrl(current)} target="_blank" rel="noopener noreferrer">
                  {PROVIDER_LABEL[current.provider]} <ExternalLink size={13} aria-hidden="true" /><span className="gk-sr"> (nouvel onglet)</span>
                </a>
              </div>
              {current.provider === "spotify" && (
                <p className="mdock-note">
                  {PROVIDER_LIMIT.spotify}
                  {youtubeSearchUrl(current) && <> <a href={youtubeSearchUrl(current)!} target="_blank" rel="noopener noreferrer">Écouter en entier sur YouTube <ExternalLink size={12} aria-hidden="true" /></a></>}
                </p>
              )}
            </div>
          )}
        </aside>
      )}
    </Ctx.Provider>
  );
}

function Cover({ t, size = 44 }: { t: DockTrack; size?: number }) {
  const [failed, setFailed] = useState(false);
  const src = t.cover ?? (t.provider === "youtube" ? `https://i.ytimg.com/vi/${t.id}/mqdefault.jpg` : t.art);
  if (!src || failed) return <span className={`mdock-cover is-empty${size > 44 ? " is-big" : ""}`} aria-hidden="true"><Music size={size > 44 ? 64 : 18} /></span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`mdock-cover${size > 44 ? " is-big" : ""}`} src={src} alt="" width={size} height={size} loading="lazy" onError={() => setFailed(true)} />;
}
