"use client";

// Briques musicales du studio : ajout d'une source (lien, recherche, fichier importé,
// bibliothèque), réglages d'une piste et préécoute fidèle (départ, fin, fondus, volume).
/* eslint-disable @next/next/no-img-element -- pochettes de services tiers et du stockage. */
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, FileAudio, ImagePlus, Library, Link2, Music, Pause, Play, Search, Trash2, Upload } from "lucide-react";
import { hasJapanese, type MemberTrack } from "../../lib/member-extras";
import { PROVIDER_LABEL, PROVIDER_LIMIT, isPlayable, openUrl, parseMusicLink } from "../../lib/music";
import { claimAudio, releaseAudio } from "../../lib/audio-bus";
import { uploadAudio, uploadVisual } from "../../lib/admin-upload-client";
import { useMusicDock } from "../components/MusicDock";
import type { LibraryTrack } from "../../lib/music-library";

export const fmtTime = (s?: number) => (s === undefined || !Number.isFinite(s) ? "" : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);
/** « 1:23 » ou « 83 » vers des secondes ; vide : non défini. */
export function parseTime(v: string): number | undefined {
  const s = v.trim();
  if (!s) return undefined;
  const m = /^(\d{1,3}):([0-5]?\d(?:\.\d+)?)$/.exec(s);
  const n = m ? Number(m[1]) * 60 + Number(m[2]) : Number(s.replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 7200 ? Math.round(n * 10) / 10 : undefined;
}

export function coverOf(t: MemberTrack): string | undefined {
  return t.cover ?? (t.provider === "youtube" ? `https://i.ytimg.com/vi/${t.id}/mqdefault.jpg` : undefined);
}

export function Cover({ t, size = 52 }: { t: MemberTrack; size?: number }) {
  const [failed, setFailed] = useState(false);
  const src = coverOf(t);
  if (!src || failed) return <span className="tm-cover is-empty" style={{ width: size, height: size }} aria-hidden="true">{t.provider === "file" ? <FileAudio size={18} /> : <Music size={18} />}</span>;
  return <img className="tm-cover" src={src} alt="" width={size} height={size} loading="lazy" onError={() => setFailed(true)} />;
}

/** Durée d'un fichier audio (métadonnées), ou undefined. */
function probeDuration(url: string): Promise<number | undefined> {
  return new Promise((ok) => {
    const a = new Audio();
    a.preload = "metadata";
    const done = (v?: number) => { a.removeAttribute("src"); a.load(); ok(v); };
    a.onloadedmetadata = () => done(Number.isFinite(a.duration) ? Math.round(a.duration) : undefined);
    a.onerror = () => done(undefined);
    setTimeout(() => done(undefined), 8000);
    a.src = url;
  });
}

// ── Préécoute ────────────────────────────────────────────────────────────────

/** Une seule préécoute à la fois sur la page (aucune musique concurrente). */
let stopCurrent: (() => void) | null = null;

export function PreviewButton({ track, label }: { track: MemberTrack; label: string }) {
  const dock = useMusicDock();
  const audio = useRef<HTMLAudioElement | null>(null);
  const raf = useRef(0);
  const [on, setOn] = useState(false);
  const [pos, setPos] = useState(0);

  const stop = () => {
    cancelAnimationFrame(raf.current);
    const a = audio.current;
    if (a) { a.pause(); a.removeAttribute("src"); a.load(); }
    audio.current = null;
    setOn(false); setPos(0);
    releaseAudio("extrait");
    if (stopCurrent === stop) stopCurrent = null;
  };
  useEffect(() => () => { if (audio.current) stop(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function start() {
    if (track.provider !== "file") {
      // YouTube / Spotify : lecteur officiel du site (rien n'est contourné).
      stopCurrent?.();
      dock?.play([{ ...track, owner: "Préécoute" }], 0);
      return;
    }
    stopCurrent?.();
    const a = new Audio(track.id);
    audio.current = a;
    const vol = track.volume ?? 0.8;
    const begin = track.start ?? 0;
    const end = track.end;
    const fi = track.fadeIn ?? 0, fo = track.fadeOut ?? 0;
    a.currentTime = begin;
    a.volume = fi > 0 ? 0 : vol;
    claimAudio("extrait");
    stopCurrent = stop;
    a.play().then(() => setOn(true)).catch(() => stop());
    const tick = () => {
      const t = a.currentTime;
      const stopAt = end ?? (Number.isFinite(a.duration) ? a.duration : Infinity);
      let v = vol;
      if (fi > 0 && t - begin < fi) v = vol * Math.max(0, (t - begin) / fi);
      if (fo > 0 && stopAt - t < fo) v = Math.min(v, vol * Math.max(0, (stopAt - t) / fo));
      a.volume = Math.min(1, Math.max(0, v));
      setPos(t);
      if (t >= stopAt - 0.05) { if (track.loop) { a.currentTime = begin; } else { stop(); return; } }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    a.onended = () => (track.loop ? (a.currentTime = begin, void a.play()) : stop());
  }

  const playable = isPlayable(track);
  const dockOn = track.provider !== "file" && dock?.isCurrent(track) && dock.playing;
  return (
    <button type="button" className={`tm-play${on || dockOn ? " is-on" : ""}`} disabled={!playable}
      onClick={() => (on ? stop() : dockOn ? dock!.toggle() : start())}
      aria-label={on || dockOn ? `Arrêter la préécoute : ${label}` : `Préécouter ${label}`}>
      {on || dockOn ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
      {on && <span className="tm-play-t">{fmtTime(pos)}</span>}
    </button>
  );
}

// ── Réglages d'une piste ─────────────────────────────────────────────────────

export function TrackRow({ track, label, kicker, onChange, onRemove, onMove, theme = false, notify }: {
  track: MemberTrack; label?: string; kicker?: string; onChange: (t: MemberTrack) => void; onRemove: () => void;
  onMove?: (d: -1 | 1) => void; theme?: boolean; notify: (m: string, k?: "ok" | "error" | "info") => void;
}) {
  const [open, setOpen] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const set = (p: Partial<MemberTrack>) => onChange({ ...track, ...p });
  const name = [track.title, track.artist].filter(Boolean).join(" · ") || "Morceau sans titre";
  const timeField = (k: "start" | "end" | "fadeIn" | "fadeOut", lab: string, hint: string) => (
    <label className="tm-field">
      <span>{lab}</span>
      <input className="am-input" inputMode="decimal" defaultValue={k === "start" || k === "end" ? fmtTime(track[k]) : (track[k] ?? "").toString()} placeholder={hint}
        onBlur={(e) => { const v = parseTime(e.target.value); set({ [k]: v }); e.target.value = k === "start" || k === "end" ? fmtTime(v) : v?.toString() ?? ""; }} aria-label={`${lab} : ${name}`} />
    </label>
  );
  async function onCover(f?: File) {
    if (!f) return;
    setCoverBusy(true);
    try { set({ cover: await uploadVisual(f, `pochette-${track.title ?? "musique"}`) }); }
    catch (e) { notify(e instanceof Error ? e.message : "Envoi impossible", "error"); }
    finally { setCoverBusy(false); }
  }
  const jp = hasJapanese(track.title ?? "") || hasJapanese(track.artist ?? "") || hasJapanese(track.work ?? "") || hasJapanese(track.composer ?? "");
  return (
    <li className="tm-track">
      <div className="tm-track-head">
        <Cover t={track} />
        <div className="tm-track-txt">
          {kicker && <small>{kicker}</small>}
          <strong>{track.title || "Morceau sans titre"}</strong>
          <span>{[track.artist, track.work].filter(Boolean).join(" · ") || PROVIDER_LABEL[track.provider]}</span>
        </div>
        <PreviewButton track={track} label={name} />
        <button type="button" className="am-icon" aria-expanded={open} aria-label={open ? `Replier les réglages : ${name}` : `Régler ${name}`} onClick={() => setOpen((o) => !o)}>
          {open ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
        </button>
      </div>
      <p className="tm-limit"><b>{PROVIDER_LABEL[track.provider]}</b> · {PROVIDER_LIMIT[track.provider]}{track.provider !== "file" && <> · <a href={openUrl(track)} target="_blank" rel="noopener noreferrer">Vérifier le lien</a></>}</p>
      {jp && <p className="am-alert am-alert--error">Textes en alphabet latin uniquement (rōmaji si besoin).</p>}
      {open && (
        <div className="tm-track-body">
          <div className="tm-grid">
            <label className="tm-field"><span>Titre</span><input className="am-input" value={track.title ?? ""} maxLength={160} onChange={(e) => set({ title: e.target.value || undefined })} /></label>
            <label className="tm-field"><span>Artiste</span><input className="am-input" value={track.artist ?? ""} maxLength={120} onChange={(e) => set({ artist: e.target.value || undefined })} /></label>
            <label className="tm-field"><span>Œuvre (anime, jeu, film)</span><input className="am-input" value={track.work ?? ""} maxLength={160} onChange={(e) => set({ work: e.target.value || undefined })} /></label>
            <label className="tm-field"><span>Compositeur</span><input className="am-input" value={track.composer ?? ""} maxLength={120} onChange={(e) => set({ composer: e.target.value || undefined })} /></label>
          </div>
          <div className="tm-sub">Lecture {track.provider !== "file" && <em>(départ, fin et fondus : fichiers importés seulement)</em>}</div>
          <div className="tm-grid tm-grid--4">
            {track.provider === "file" && <>
              {timeField("start", "Départ", "0:00")}
              {timeField("end", "Fin", fmtTime(track.duration) || "fin")}
              {timeField("fadeIn", "Fondu d'entrée (s)", "0")}
              {timeField("fadeOut", "Fondu de sortie (s)", "0")}
            </>}
            <label className="tm-field tm-field--range">
              <span>Volume {Math.round((track.volume ?? 0.8) * 100)} %</span>
              <input type="range" min={0.1} max={1} step={0.05} value={track.volume ?? 0.8} onChange={(e) => set({ volume: Number(e.target.value) })} />
            </label>
          </div>
          <div className="tm-actions">
            {track.provider === "file" && <button type="button" className="am-btn am-btn--sm" aria-pressed={!!track.loop} onClick={() => set({ loop: track.loop ? undefined : true })}>{track.loop ? "Boucle activée" : "Lire en boucle"}</button>}
            {theme && <button type="button" className="am-btn am-btn--sm" aria-pressed={track.autoplay !== false} onClick={() => set({ autoplay: track.autoplay === false ? undefined : false })}>
              {track.autoplay === false ? "Jamais de démarrage seul" : "Peut démarrer à l'ouverture (si le visiteur l'accepte)"}
            </button>}
            <label className="am-btn am-btn--sm">
              <ImagePlus size={15} aria-hidden="true" /> {coverBusy ? "Envoi…" : "Pochette"}
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { void onCover(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {onMove && <>
              <button type="button" className="am-icon" aria-label={`Monter ${name}`} onClick={() => onMove(-1)}><ChevronUp size={16} aria-hidden="true" /></button>
              <button type="button" className="am-icon" aria-label={`Descendre ${name}`} onClick={() => onMove(1)}><ChevronDown size={16} aria-hidden="true" /></button>
            </>}
            <button type="button" className="am-btn am-btn--sm am-btn--danger" onClick={onRemove}><Trash2 size={15} aria-hidden="true" /> Retirer{label ? ` ${label}` : ""}</button>
          </div>
        </div>
      )}
    </li>
  );
}

// ── Ajout d'une source ───────────────────────────────────────────────────────

interface Candidate extends MemberTrack { source?: string }

export function AddSource({ onAdd, library, onImported, notify, cta = "Ajouter" }: {
  onAdd: (t: MemberTrack) => string | null; library: LibraryTrack[]; onImported: (t: MemberTrack) => void;
  notify: (m: string, k?: "ok" | "error" | "info") => void; cta?: string;
}) {
  const [mode, setMode] = useState<"lien" | "fichier" | "biblio">("lien");
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Candidate[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const add = (t: MemberTrack) => { const e = onAdd(t); if (e) setErr(e); else { setErr(null); setResults([]); setQ(""); } };

  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    const s = q.trim();
    if (s.length < 2) { setErr("Colle un lien YouTube ou Spotify, ou tape un titre."); return; }
    const direct = parseMusicLink(s);
    if (direct?.provider === "apple") { setErr("Apple Music n'est plus lu sur le site : colle le lien YouTube du même morceau."); return; }
    setBusy("recherche"); setErr(null); setResults([]);
    try {
      const r = await fetch("/api/admin/music-search", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: s }) });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(r.status === 401 ? "Session expirée : reconnecte-toi" : j?.error || `Erreur ${r.status}`);
      const list: Candidate[] = (j.results ?? []).filter((c: Candidate) => c.provider !== "apple" || !direct);
      if (direct && !list.length) list.push({ ...direct });
      setResults(list);
      if (j.notice) setErr(j.notice);
      else if (!list.length) setErr("Aucun résultat : colle directement le lien YouTube du morceau.");
    } catch (x) {
      if (direct) setResults([{ ...direct }]);
      setErr(x instanceof Error ? x.message : "Recherche impossible");
    } finally { setBusy(null); }
  }

  async function onFile(f?: File) {
    if (!f) return;
    if (!/^audio\//.test(f.type)) { setErr("Ce fichier n'est pas un fichier audio (mp3, m4a, aac, ogg, opus, wav)."); return; }
    if (f.size > 20 * 1024 * 1024) { setErr("Fichier trop lourd (20 Mo maximum). Un mp3 à 192 kbit/s d'une dizaine de minutes passe."); return; }
    setBusy("envoi"); setErr(null);
    try {
      const url = await uploadAudio(f, f.name.replace(/\.[^.]+$/, ""));
      const duration = await probeDuration(url);
      const title = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 160);
      const t: MemberTrack = { provider: "file", id: url, ...(title && !hasJapanese(title) ? { title } : {}), ...(duration ? { duration } : {}) };
      onImported(t);
      add(t);
      notify("Fichier importé et rangé dans la bibliothèque.", "ok");
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Envoi impossible");
    } finally { setBusy(null); }
  }

  const lib = library.filter((t) => !filter || `${t.title} ${t.artist} ${t.work}`.toLowerCase().includes(filter.toLowerCase())).slice(0, 40);
  return (
    <div className="tm-add">
      <div className="tm-chips" role="tablist" aria-label="Source de la musique">
        <button type="button" role="tab" aria-selected={mode === "lien"} className="tm-tab" onClick={() => setMode("lien")}><Link2 size={15} aria-hidden="true" /> Lien ou titre</button>
        <button type="button" role="tab" aria-selected={mode === "fichier"} className="tm-tab" onClick={() => setMode("fichier")}><Upload size={15} aria-hidden="true" /> Fichier audio</button>
        <button type="button" role="tab" aria-selected={mode === "biblio"} className="tm-tab" onClick={() => setMode("biblio")}><Library size={15} aria-hidden="true" /> Bibliothèque ({library.length})</button>
      </div>
      {mode === "lien" && (
        <form className="am-search" onSubmit={search} role="search">
          <input className="am-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Lien YouTube ou Spotify, ou « artiste titre »" aria-label="Lien ou titre du morceau" />
          <button className="am-btn" disabled={!!busy} aria-label="Chercher"><Search size={16} aria-hidden="true" />{busy === "recherche" ? "…" : ""}</button>
        </form>
      )}
      {mode === "fichier" && (
        <label className="tm-drop">
          <Upload size={22} aria-hidden="true" />
          <b>{busy === "envoi" ? "Envoi en cours…" : "Choisir un fichier audio"}</b>
          <span>mp3, m4a, aac, ogg, opus ou wav · 20 Mo maximum. Uniquement des musiques que tu as le droit de diffuser.</span>
          <input type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/opus,audio/wav,audio/x-wav,audio/webm" hidden disabled={!!busy} onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      )}
      {mode === "biblio" && (
        <div className="tm-lib-pick">
          <input className="am-input" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrer la bibliothèque" aria-label="Filtrer la bibliothèque" />
          {lib.length === 0 ? <p className="am-empty">Bibliothèque vide : importe un fichier ou ajoute un lien, il y sera rangé.</p> : (
            <ul className="tm-results">
              {lib.map((t) => (
                <li key={t.key} className="tm-result">
                  <Cover t={t} size={44} />
                  <div className="tm-track-txt"><strong>{t.title || "Sans titre"}</strong><span>{[t.artist, t.work].filter(Boolean).join(" · ") || PROVIDER_LABEL[t.provider]}</span></div>
                  <PreviewButton track={t} label={t.title ?? "morceau"} />
                  <button type="button" className="am-btn am-btn--sm am-btn--gold" onClick={() => add(t)}>{cta}</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {err && <p className="am-alert am-alert--error" role="alert">{err}</p>}
      {results.length > 0 && (
        <ul className="tm-results" aria-label="Résultats">
          {results.map((c) => {
            const usable = c.provider !== "apple";
            return (
              <li key={`${c.provider}:${c.id}`} className="tm-result">
                <Cover t={c} size={44} />
                <div className="tm-track-txt"><strong>{c.title || "Titre à renseigner"}</strong><span>{[c.artist, PROVIDER_LABEL[c.provider]].filter(Boolean).join(" · ")}</span></div>
                {usable
                  ? <button type="button" className="am-btn am-btn--sm am-btn--gold" onClick={() => add({ provider: c.provider, id: c.id, title: c.title, artist: c.artist, album: c.album, cover: c.cover })}>{cta}</button>
                  : <button type="button" className="am-btn am-btn--sm" onClick={() => { setQ([c.artist, c.title].filter(Boolean).join(" ")); setErr("Infos du catalogue Apple : colle maintenant le lien YouTube du même morceau."); }}>Reprendre les infos</button>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
