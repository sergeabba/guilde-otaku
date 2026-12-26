"use client";
// Lecteur audio interactif pour les notes vocales des Awards (inspiré WhatsApp / Discord,
// dans la DA Guilde Otaku). Forme d'onde réelle extraite du flux audio avec repli en barre
// de progression classique, lecture unique simultanée et coordination avec MusicDock.
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Volume2 } from "lucide-react";
import { claimAudio, readPrefs, releaseAudio } from "../../lib/audio-bus";
import { FaceImg, type FaceData } from "../awards/parts";
import type { Face } from "../../lib/face";
import "./VoiceNotePlayer.css";

const BAR_COUNT = 44;
const waveformCache = new Map<string, number[]>();

function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Calcule les pics normalisés à partir d'un AudioBuffer réel. */
export function extractWaveformPeaks(buffer: AudioBuffer, count = BAR_COUNT): number[] {
  const data = buffer.getChannelData(0);
  if (!data.length || count <= 0) return [];
  const blockSize = Math.max(1, Math.floor(data.length / count));
  const raw: number[] = [];
  let max = 0;
  for (let i = 0; i < count; i++) {
    const start = i * blockSize;
    const end = Math.min(data.length, start + blockSize);
    let sum = 0;
    for (let j = start; j < end; j++) {
      const v = Math.abs(data[j]);
      sum += v * v;
    }
    const rms = Math.sqrt(sum / Math.max(1, end - start));
    raw.push(rms);
    if (rms > max) max = rms;
  }
  if (max <= 0) return raw.map(() => 0.2);
  return raw.map((v) => Math.max(0.14, Math.min(1, v / max)));
}

export default function VoiceNotePlayer({
  id,
  src,
  title,
  memberName,
  portrait,
  compact = false,
}: {
  id: string;
  src: string;
  title: string;
  memberName?: string | null;
  portrait?: { m: FaceData | undefined; face: Face } | null;
  compact?: boolean;
}) {
  const reactId = useId();
  const playerId = `${id}-${reactId}`;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playingRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [peaks, setPeaks] = useState<number[] | null>(() => waveformCache.get(src) ?? null);
  const [error, setError] = useState<string | null>(null);
  const decodedRef = useRef<string | null>(null);

  // Décodage réel de la forme d'onde (à la demande, mis en cache par URL).
  const loadWaveform = useCallback(async () => {
    if (waveformCache.has(src)) {
      setPeaks(waveformCache.get(src)!);
      return;
    }
    if (decodedRef.current === src) return;
    decodedRef.current = src;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const res = await fetch(src, { credentials: "same-origin" });
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
      const ctx = new Ctx();
      try {
        const audioBuf = await ctx.decodeAudioData(buf);
        const computed = extractWaveformPeaks(audioBuf, BAR_COUNT);
        if (computed.length) {
          waveformCache.set(src, computed);
          setPeaks(computed);
        }
        if (!duration && Number.isFinite(audioBuf.duration) && audioBuf.duration > 0) {
          setDuration(audioBuf.duration);
        }
      } finally {
        void ctx.close().catch(() => undefined);
      }
    } catch {
      // Repli automatique vers la barre de progression classique
    }
  }, [src, duration]);

  // Synchronisation avec le volume global du site.
  useEffect(() => {
    const applyVol = () => {
      const el = audioRef.current;
      if (el) el.volume = readPrefs().volume;
    };
    applyVol();
    window.addEventListener("gk:sound-prefs", applyVol);
    return () => window.removeEventListener("gk:sound-prefs", applyVol);
  }, []);

  // Une seule note vocale joue à la fois : toute autre lecture met celle-ci en pause.
  useEffect(() => {
    const onOtherPlay = (e: Event) => {
      const other = (e as CustomEvent<{ playerId: string }>).detail?.playerId;
      if (other && other !== playerId && playingRef.current) {
        audioRef.current?.pause();
      }
    };
    window.addEventListener("gk:voice-play", onOtherPlay);
    return () => window.removeEventListener("gk:voice-play", onOtherPlay);
  }, [playerId]);

  // Arrêt propre à la fermeture ou au changement de question/page.
  useEffect(() => {
    const el = audioRef.current;
    return () => {
      if (playingRef.current) {
        playingRef.current = false;
        releaseAudio("extrait");
      }
      if (el) {
        el.pause();
        el.removeAttribute("src");
      }
    };
  }, [src]);

  // Précharge la forme d'onde dès que le lecteur est visible à l'écran.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = rootRef.current;
    if (!node || waveformCache.has(src)) return;
    if (typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          obs.disconnect();
          void loadWaveform();
        }
      },
      { rootMargin: "120px" },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [src, loadWaveform]);

  const toggle = async () => {
    const el = audioRef.current;
    if (!el) return;
    setError(null);
    if (playing) {
      el.pause();
      return;
    }
    void loadWaveform();
    window.dispatchEvent(new CustomEvent("gk:voice-play", { detail: { playerId } }));
    claimAudio("extrait");
    el.volume = readPrefs().volume;
    try {
      await el.play();
    } catch {
      releaseAudio("extrait");
      setError("Lecture impossible sur ce navigateur.");
    }
  };

  const restart = async () => {
    const el = audioRef.current;
    if (!el) return;
    setError(null);
    el.currentTime = 0;
    setTime(0);
    if (!playing) {
      await toggle();
    }
  };

  const seek = (ratio: number) => {
    const el = audioRef.current;
    if (!el) return;
    const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration;
    if (!dur) return;
    const next = Math.max(0, Math.min(dur, ratio * dur));
    try {
      el.currentTime = next;
      setTime(next);
    } catch {
      // Flux non prêt
    }
  };

  const dur = duration || 0;
  const pct = dur > 0 ? Math.min(100, Math.max(0, (time / dur) * 100)) : 0;

  return (
    <div ref={rootRef} className={`gk-vp${compact ? " is-compact" : ""}`} data-playing={playing || undefined}>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        playsInline
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => {
          playingRef.current = true;
          setPlaying(true);
        }}
        onPause={() => {
          if (playingRef.current) {
            playingRef.current = false;
            releaseAudio("extrait");
          }
          setPlaying(false);
        }}
        onEnded={() => {
          if (playingRef.current) {
            playingRef.current = false;
            releaseAudio("extrait");
          }
          setPlaying(false);
          setTime(0);
        }}
        onError={() => {
          if (playingRef.current) {
            playingRef.current = false;
            releaseAudio("extrait");
          }
          setPlaying(false);
          setError("Fichier audio inaccessible.");
        }}
      />

      {portrait && (
        <div className="gk-vp-avatar" aria-hidden="true">
          <FaceImg m={portrait.m} face={portrait.face} />
        </div>
      )}

      <div className="gk-vp-body">
        <div className="gk-vp-head">
          <div className="gk-vp-titles">
            <b className="gk-vp-title">{title}</b>
            {memberName && <span className="gk-vp-member">{memberName}</span>}
          </div>
          <span className="gk-vp-time" aria-live="off">
            <Volume2 size={13} aria-hidden="true" /> {fmtTime(time)} / {dur > 0 ? fmtTime(dur) : "--:--"}
          </span>
        </div>

        <div className="gk-vp-controls">
          <button
            type="button"
            className="gk-vp-play"
            onClick={() => void toggle()}
            aria-label={playing ? `Mettre en pause ${title}` : `Écouter ${title}`}
          >
            {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
          </button>

          <div
            className="gk-vp-track"
            role="slider"
            tabIndex={0}
            aria-label={`Progression de ${title}`}
            aria-valuemin={0}
            aria-valuemax={Math.round(dur)}
            aria-valuenow={Math.round(time)}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              seek((e.clientX - rect.left) / Math.max(1, rect.width));
            }}
            onKeyDown={(e) => {
              if (!dur) return;
              if (e.key === "ArrowRight") { e.preventDefault(); seek((time + 5) / dur); }
              if (e.key === "ArrowLeft") { e.preventDefault(); seek((time - 5) / dur); }
            }}
          >
            {peaks && peaks.length > 0 ? (
              <div className="gk-vp-wave" aria-hidden="true">
                {peaks.map((amp, i) => {
                  const barPct = ((i + 0.5) / peaks.length) * 100;
                  const active = barPct <= pct;
                  return (
                    <span
                      key={i}
                      className={active ? "is-on" : undefined}
                      style={{ height: `${Math.round(amp * 100)}%` }}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="gk-vp-bar" aria-hidden="true">
                <i style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>

          <button
            type="button"
            className="gk-vp-restart"
            onClick={() => void restart()}
            aria-label={`Recommencer ${title}`}
            title="Recommencer"
          >
            <RotateCcw size={15} aria-hidden="true" />
          </button>
        </div>

        {error && <p className="gk-vp-err" role="alert">{error}</p>}
      </div>
    </div>
  );
}
