"use client";

// Le générique du jour, composé comme un CD japonais (cible : design/cibles/generique-du-jour.md) :
// boîtier avec obi, disque qui sort pendant l'écoute, piste en bande inversée (salle de musique
// de JRPG), compteur en grands chiffres, trente graduations d'une seconde. Extrait de 30 s, lien
// Apple Music et recherche YouTube
// (le catalogue n'a pas de lien YouTube vérifié par titre : on ne promet pas le morceau exact).
// « Un autre » tire un nouveau générique au hasard.
import { useEffect, useRef, useState } from "react";
import { ExternalLink, Pause, Play, Shuffle } from "lucide-react";
import type { AnimeSong } from "../../lib/anime-song";
import { useMusicDock } from "./MusicDock";
import "../styles/sotd.css";

export default function SongOfTheDay({ initial, today = true }: { initial: AnimeSong; today?: boolean }) {
  const [song, setSong] = useState(initial);
  const [isToday, setIsToday] = useState(today);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [secs, setSecs] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const dock = useMusicDock();

  // Libère vraiment le flux (sinon iOS garde chaque extrait ouvert et bloque après 3 ou 4).
  const release = (a: HTMLAudioElement | null) => {
    if (!a) return;
    a.pause();
    a.removeAttribute("src");
    a.load();
  };
  useEffect(() => { const a = audio.current; return () => release(a); }, []);
  // Le lecteur global reprend la main : l'extrait s'arrête.
  useEffect(() => { if (dock?.playing) audio.current?.pause(); }, [dock?.playing]);

  /** Lance un extrait : la source n'est posée qu'au moment de jouer, une seule à la fois. */
  async function start(url: string) {
    const a = audio.current;
    if (!a) return;
    if (dock?.playing) dock.minimize();
    if (a.getAttribute("src") !== url) { release(a); a.src = url; a.load(); }
    try { await a.play(); setError(null); }
    catch (e) {
      // Refus hors d'un appui (NotAllowedError) ou lecture interrompue par le changement
      // de morceau (AbortError, fréquent sur iOS) : ce n'est pas une panne, on n'affiche rien.
      const name = (e as Error).name;
      if (name !== "NotAllowedError" && name !== "AbortError" && a.paused) setError("Lecture impossible sur cet appareil : ouvre la version complète.");
    }
  }

  async function toggle() {
    const a = audio.current;
    if (!a || !song.preview) return;
    if (playing) { a.pause(); return; }
    await start(song.preview);
  }

  async function another() {
    setLoading(true); setError(null);
    const wasPlaying = playing;
    release(audio.current);
    setPlaying(false); setProgress(0); setSecs(0);
    try {
      const res = await fetch(`/api/anime-song?random=1&not=${song.index}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.song) throw new Error();
      setSong(data.song); setIsToday(false);
      // Si un extrait jouait, le suivant enchaîne (sinon, on attend l'appui).
      if (wasPlaying && data.song.preview) void start(data.song.preview);
    } catch {
      setError("Impossible de charger un autre générique. Réessaie.");
    } finally { setLoading(false); }
  }

  const label = song.kind === "OP" ? "Opening" : "Ending";
  const lit = Math.round(progress * 30);
  const no = String(song.index + 1).padStart(3, "0");
  return (
    <section id="generique" className={`sotd tone-dark${playing ? " is-playing" : ""}`} aria-labelledby="sotd-title" style={{ "--sotd-cover": song.cover ? `url(${JSON.stringify(song.cover)})` : "none" } as React.CSSProperties}>
      <div className="sotd-backdrop" aria-hidden="true" />
      <span className="sotd-ghost" aria-hidden="true">{label}</span>
      <div className="gk-wrap sotd-inner">
        <div className="sotd-art">
          <div className="sotd-disc" aria-hidden="true"><span /></div>
          <div className="sotd-case">
            <div className="sotd-cover">
              {song.cover
                // eslint-disable-next-line @next/next/no-img-element
                ? <img key={song.cover} src={song.cover} alt={`Pochette de ${song.title}`} width={600} height={600} />
                : <span className="sotd-cover-empty">{label}</span>}
            </div>
            {/* Obi : la bande de papier des éditions japonaises, posée sur le bord du boîtier. */}
            <div className="sotd-obi" aria-hidden="true">
              <b>{label}</b>
              <span>{song.anime}</span>
              <i>N° {no} · {song.year}</i>
            </div>
          </div>
        </div>

        <div className="sotd-copy">
          <p className="sotd-head"><span>{isToday ? "Le générique du jour" : "Au hasard"}</span><small>Piste {no}</small></p>
          <div className="sotd-track">
            <span className="sotd-kind">{song.kind}</span>
            <h2 id="sotd-title" className="sotd-title" key={song.index}>{song.title}</h2>
          </div>
          <dl className="sotd-credits">
            <div><dt>Interprète</dt><dd>{song.artist}</dd></div>
            <div><dt>Anime</dt><dd>{song.anime}</dd></div>
            <div><dt>Année</dt><dd>{song.year}</dd></div>
          </dl>

          <div className="sotd-player">
            {song.preview ? (
              <>
                <button type="button" className="sotd-play" onClick={toggle} aria-label={playing ? "Mettre l'extrait en pause" : `Écouter un extrait de ${song.title}`}>
                  <span className="sotd-glyph" aria-hidden="true">{playing ? <Pause size={22} /> : <Play size={22} />}</span>
                  <span className="sotd-play-txt" aria-hidden="true">{playing ? "Pause" : "Écouter"}<small>Extrait de 30 s</small></span>
                </button>
                <div className="sotd-clock" aria-hidden="true"><b>{String(secs).padStart(2, "0")}</b><i>/</i><span>30</span></div>
                <div className="sotd-ticks" role="progressbar" aria-label="Avancement de l'extrait" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                  {Array.from({ length: 30 }, (_, i) => <span key={i} className={i < lit ? "on" : undefined} />)}
                </div>
                <audio
                  ref={audio} preload="none"
                  onError={() => { if (audio.current?.getAttribute("src")) { setPlaying(false); setError("Cet extrait ne se charge pas. Touche Lecture pour réessayer ou tire-en un autre."); release(audio.current); } }}
                  onPlay={() => setPlaying(true)} onPlaying={() => setError(null)} onPause={() => setPlaying(false)}
                  onEnded={() => { setPlaying(false); setProgress(0); setSecs(0); }}
                  onTimeUpdate={(e) => { const a = e.currentTarget; setProgress(a.duration ? a.currentTime / a.duration : 0); setSecs(Math.floor(a.currentTime)); }}
                />
              </>
            ) : <p className="sotd-note">Extrait indisponible pour le moment.</p>}
          </div>
          {error && <p className="sotd-note" role="alert">{error}</p>}

          <div className="sotd-links">
            <a href={song.youtubeUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden="true" /> Chercher sur YouTube<span className="gk-sr"> (recherche, nouvel onglet)</span></a>
            {song.appleUrl && <a href={song.appleUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden="true" /> Apple Music</a>}
            <button type="button" onClick={another} disabled={loading} aria-busy={loading}><Shuffle size={15} aria-hidden="true" /> {loading ? "Tirage…" : "Une autre piste"}</button>
          </div>
        </div>
      </div>
    </section>
  );
}
