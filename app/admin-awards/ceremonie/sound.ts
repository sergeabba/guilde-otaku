// Son de la cérémonie : effets synthétisés dans le navigateur (aucun fichier tiers, aucun
// service externe) et musiques facultatives par phase (fichiers fournis par l'organisation :
// chemin du site ou adresse https). Tout se coupe en un geste ; rien ne joue avant une première action.

/** Phases musicales de la cérémonie, dans l'ordre du déroulé. */
import { claimAudio, releaseAudio } from "../../../lib/audio-bus";

export const PHASES = ["intro", "nominations", "suspense", "victoire", "cloture"] as const;
export type Phase = (typeof PHASES)[number];
export const PHASE_LABEL: Record<Phase, string> = { intro: "Introduction", nominations: "Nominations", suspense: "Suspense", victoire: "Victoire", cloture: "Clôture" };
export const PHASE_HINT: Record<Phase, string> = {
  intro: "Ouverture de la cérémonie, en boucle.",
  nominations: "Présentation des catégories et des nommés, en boucle.",
  suspense: "Avant la révélation, en boucle ; sans fichier, la musique en cours baisse.",
  victoire: "Jouée une fois à la révélation (fanfare courte conseillée).",
  cloture: "Palmarès final, en boucle.",
};
const EMPTY_TRACKS: Record<Phase, string> = { intro: "", nominations: "", suspense: "", victoire: "", cloture: "" };

export interface SoundSettings { effects: boolean; music: boolean; tracks: Record<Phase, string>; effectsVolume: number; musicVolume: number }
export const DEFAULT_SOUND: SoundSettings = { effects: true, music: false, tracks: EMPTY_TRACKS, effectsVolume: 0.7, musicVolume: 0.35 };
const KEY = "guilde-cer-sound";

export function loadSound(): SoundSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as (Partial<SoundSettings> & { musicUrl?: unknown }) | null;
    if (!raw || typeof raw !== "object") return DEFAULT_SOUND;
    const vol = (v: unknown, d: number) => (typeof v === "number" && v >= 0 && v <= 1 ? v : d);
    const tracks = { ...EMPTY_TRACKS };
    const src = (raw.tracks && typeof raw.tracks === "object" ? raw.tracks : {}) as Record<string, unknown>;
    for (const ph of PHASES) { const u = src[ph]; if (typeof u === "string" && safeMusicUrl(u)) tracks[ph] = u; }
    // Ancien réglage (une seule musique) : devient la musique d'introduction.
    if (!tracks.intro && typeof raw.musicUrl === "string" && safeMusicUrl(raw.musicUrl)) tracks.intro = raw.musicUrl;
    return {
      effects: typeof raw.effects === "boolean" ? raw.effects : DEFAULT_SOUND.effects,
      music: typeof raw.music === "boolean" ? raw.music : DEFAULT_SOUND.music,
      tracks,
      effectsVolume: vol(raw.effectsVolume, DEFAULT_SOUND.effectsVolume),
      musicVolume: vol(raw.musicVolume, DEFAULT_SOUND.musicVolume),
    };
  } catch { return DEFAULT_SOUND; }
}
export function saveSound(s: SoundSettings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* stockage indisponible */ } }
export const hasTracks = (s: SoundSettings) => PHASES.some((p) => safeMusicUrl(s.tracks[p]));

/** Musique : chemin du site (/...) ou adresse https, fichier audio seulement. */
export function safeMusicUrl(u: string): boolean {
  return /^(\/[^\s]{1,300}|https:\/\/[^\s]{1,400})\.(mp3|ogg|m4a|aac|wav|webm)(\?[^\s]*)?$/i.test(u.trim());
}

export class CeremonySound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private roll: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode } | null = null;
  settings: SoundSettings = DEFAULT_SOUND;

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.out = this.ctx.createGain();
      this.out.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    this.out!.gain.value = this.settings.effectsVolume;
    return this.ctx;
  }

  apply(s: SoundSettings) {
    this.settings = s;
    if (this.out) this.out.gain.value = s.effectsVolume;
    if (!s.effects) this.stopRoll();
    this.syncMusic();
  }

  private noise(ctx: AudioContext, seconds: number): AudioBuffer {
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  /** Passage d'un écran à l'autre. */
  whoosh() {
    if (!this.settings.effects) return;
    const ctx = this.ensure(); if (!ctx) return;
    const src = ctx.createBufferSource(); src.buffer = this.noise(ctx, 0.6);
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.2;
    const g = ctx.createGain(); const t = ctx.currentTime;
    f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.35);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    src.connect(f).connect(g).connect(this.out!); src.start(t); src.stop(t + 0.6);
  }

  /** Apparition d'un nommé. */
  chime(step = 0) {
    if (!this.settings.effects) return;
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime; const base = 523.25 * Math.pow(2, (step % 5) * 2 / 12);
    for (const [mult, amp] of [[1, 0.22], [2, 0.08], [3, 0.04]] as const) {
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = base * mult;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g).connect(this.out!); o.start(t); o.stop(t + 1);
    }
  }

  /** Roulement de tambour, en crescendo, jusqu'à la révélation. */
  startRoll() {
    if (!this.settings.effects || this.roll) return;
    const ctx = this.ensure(); if (!ctx) return;
    const src = ctx.createBufferSource(); src.buffer = this.noise(ctx, 2); src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 220; f.Q.value = 0.9;
    const trem = ctx.createGain(); trem.gain.value = 0.5;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 17;
    const depth = ctx.createGain(); depth.gain.value = 0.5; lfo.connect(depth).connect(trem.gain);
    const gain = ctx.createGain(); const t = ctx.currentTime;
    gain.gain.setValueAtTime(0.05, t); gain.gain.linearRampToValueAtTime(0.6, t + 6);
    src.connect(f).connect(trem).connect(gain).connect(this.out!);
    src.start(); lfo.start();
    this.roll = { src, gain, lfo };
  }
  stopRoll() {
    const r = this.roll; this.roll = null;
    if (!r || !this.ctx) return;
    const t = this.ctx.currentTime;
    r.gain.gain.cancelScheduledValues(t); r.gain.gain.setValueAtTime(r.gain.gain.value, t); r.gain.gain.linearRampToValueAtTime(0, t + 0.08);
    r.src.stop(t + 0.1); r.lfo.stop(t + 0.1);
  }

  /** Révélation : coup grave et cymbale. */
  hit() {
    this.stopRoll();
    if (!this.settings.effects) return;
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.5);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.connect(g).connect(this.out!); o.start(t); o.stop(t + 0.75);
    const n = ctx.createBufferSource(); n.buffer = this.noise(ctx, 2.4);
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 5200;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.32, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    n.connect(hp).connect(ng).connect(this.out!); n.start(t); n.stop(t + 2.4);
  }

  // Musique par phase : un lecteur par fichier (préchargé), fondu enchaîné entre phases. Une phase
  // sans fichier garde la musique en cours ; le suspense sans fichier la baisse.
  private decks = new Map<string, HTMLAudioElement>();
  private playing: HTMLAudioElement | null = null;
  private phase: Phase | null = null;
  private ducked = false;
  private fades = new Map<HTMLAudioElement, number>();

  private deck(url: string): HTMLAudioElement {
    let a = this.decks.get(url);
    if (!a) { a = new Audio(url); a.preload = "auto"; this.decks.set(url, a); }
    return a;
  }
  private target() { return this.settings.musicVolume * (this.ducked ? 0.3 : 1); }
  private fade(a: HTMLAudioElement, to: number, ms: number, then?: () => void) {
    const old = this.fades.get(a); if (old) clearInterval(old);
    const from = a.volume, steps = Math.max(1, Math.round(ms / 40)); let k = 0;
    if (ms <= 0) { a.volume = Math.max(0, Math.min(1, to)); then?.(); return; }
    const id = window.setInterval(() => {
      k++; a.volume = Math.max(0, Math.min(1, from + (to - from) * (k / steps)));
      if (k >= steps) { clearInterval(id); this.fades.delete(a); then?.(); }
    }, 40);
    this.fades.set(a, id);
  }
  private stopDeck(a: HTMLAudioElement, ms: number) { this.fade(a, 0, ms, () => { a.pause(); a.currentTime = 0; }); }

  private syncMusic(fresh = false) {
    const s = this.settings;
    if (!s.music || typeof window === "undefined") { if (this.playing) this.stopDeck(this.playing, 300); this.playing = null; return; }
    for (const ph of PHASES) if (safeMusicUrl(s.tracks[ph])) this.deck(s.tracks[ph]);
    const url = this.phase ? s.tracks[this.phase] : "";
    if (!url || !safeMusicUrl(url)) {
      // Rien de propre à cette phase : la musique en cours continue (baissée pendant le suspense).
      this.ducked = this.phase === "suspense";
      if (this.playing) { if (this.playing.paused && !this.playing.ended) void this.playing.play().catch(() => undefined); this.fade(this.playing, this.target(), 500); }
      return;
    }
    this.ducked = false;
    const next = this.deck(url);
    const victory = this.phase === "victoire";
    next.loop = !victory;
    if (next === this.playing && !fresh) { if (next.paused && !next.ended) void next.play().catch(() => undefined); this.fade(next, this.target(), 400); return; }
    if (this.playing && this.playing !== next) this.stopDeck(this.playing, victory ? 120 : 900);
    if (next !== this.playing || fresh) { next.currentTime = 0; next.volume = victory ? this.target() : 0; }
    this.playing = next;
    void next.play().catch(() => undefined);
    if (!victory) this.fade(next, this.target(), 900);
  }
  /** Change de phase musicale (fondu enchaîné si la phase a son propre fichier). */
  setPhase(p: Phase) {
    if (p === this.phase && p !== "victoire") return;
    const fresh = p === "victoire";
    this.phase = p;
    this.syncMusic(fresh);
  }
  /** À appeler après une action de l'utilisateur (les navigateurs bloquent le son avant). */
  wake() { this.ensure(); claimAudio("ceremonie"); }
  /** Lecture d'essai d'une phase depuis le panneau de réglages. */
  preview(p: Phase) { this.ensure(); this.phase = null; this.setPhase(p); }

  /** Battement discret du projecteur pendant le suspense. */
  tick(intensity = 0) {
    if (!this.settings.effects) return;
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.setValueAtTime(900 + intensity * 700, t);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06 + intensity * 0.06, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g).connect(this.out!); o.start(t); o.stop(t + 0.1);
  }

  dispose() {
    releaseAudio("ceremonie");
    this.stopRoll();
    for (const id of this.fades.values()) clearInterval(id);
    for (const a of this.decks.values()) a.pause();
    this.decks.clear(); this.playing = null;
    void this.ctx?.close(); this.ctx = null;
  }
}
