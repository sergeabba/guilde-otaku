// Son de la cérémonie : effets synthétisés dans le navigateur (aucun fichier tiers, aucun
// service externe) et musique facultative (fichier fourni par l'organisation : chemin du site ou
// adresse https). Tout se coupe en un geste ; rien ne joue avant une première action.

export interface SoundSettings { effects: boolean; music: boolean; musicUrl: string; effectsVolume: number; musicVolume: number }
export const DEFAULT_SOUND: SoundSettings = { effects: true, music: false, musicUrl: "", effectsVolume: 0.7, musicVolume: 0.35 };
const KEY = "guilde-cer-sound";

export function loadSound(): SoundSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<SoundSettings> | null;
    if (!raw || typeof raw !== "object") return DEFAULT_SOUND;
    const vol = (v: unknown, d: number) => (typeof v === "number" && v >= 0 && v <= 1 ? v : d);
    return {
      effects: typeof raw.effects === "boolean" ? raw.effects : DEFAULT_SOUND.effects,
      music: typeof raw.music === "boolean" ? raw.music : DEFAULT_SOUND.music,
      musicUrl: typeof raw.musicUrl === "string" && safeMusicUrl(raw.musicUrl) ? raw.musicUrl : "",
      effectsVolume: vol(raw.effectsVolume, DEFAULT_SOUND.effectsVolume),
      musicVolume: vol(raw.musicVolume, DEFAULT_SOUND.musicVolume),
    };
  } catch { return DEFAULT_SOUND; }
}
export function saveSound(s: SoundSettings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* stockage indisponible */ } }

/** Musique : chemin du site (/...) ou adresse https, fichier audio seulement. */
export function safeMusicUrl(u: string): boolean {
  return /^(\/[^\s]{1,300}|https:\/\/[^\s]{1,400})\.(mp3|ogg|m4a|aac|wav|webm)(\?[^\s]*)?$/i.test(u.trim());
}

export class CeremonySound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private roll: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode } | null = null;
  private audio: HTMLAudioElement | null = null;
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

  private syncMusic() {
    const s = this.settings;
    if (!s.music || !s.musicUrl || !safeMusicUrl(s.musicUrl)) { this.audio?.pause(); return; }
    if (!this.audio || this.audio.dataset.src !== s.musicUrl) {
      this.audio?.pause();
      this.audio = new Audio(s.musicUrl);
      this.audio.dataset.src = s.musicUrl;
      this.audio.loop = true;
      this.audio.preload = "auto";
    }
    this.audio.volume = s.musicVolume;
    if (this.audio.paused) void this.audio.play().catch(() => undefined);
  }
  /** À appeler après une action de l'utilisateur (les navigateurs bloquent le son avant). */
  wake() { this.ensure(); this.syncMusic(); }
  /** Musique baissée pendant le roulement, rétablie à la révélation. */
  duck(on: boolean) { if (this.audio) this.audio.volume = on ? this.settings.musicVolume * 0.35 : this.settings.musicVolume; }

  dispose() { this.stopRoll(); this.audio?.pause(); this.audio = null; void this.ctx?.close(); this.ctx = null; }
}
