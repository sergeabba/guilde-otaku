// Gestionnaire audio centralisé : préférences du visiteur et priorités entre sources.
//
// Préférences (gardées sur l'appareil, jamais réactivées sans action du visiteur) :
// - consent : "unset" (pas encore répondu), "on" (expérience sonore acceptée), "off" (refusée)
// - behavior : "suivre" (thème de chaque membre), "garder" (la piste en cours continue),
//   "aucun" (aucun thème ne démarre seul)
// - volume : 0 à 1
//
// Priorités : une source « exclusive » (cérémonie, vidéo, extrait, combat) réclame le son ;
// le lecteur global se met en pause en fondu puis reprend à sa libération s'il jouait.
// Rien ne contourne les règles d'autoplay des navigateurs : sans appui, pas de son.

export type SoundConsent = "unset" | "on" | "off";
export type ThemeBehavior = "suivre" | "garder" | "aucun";
export interface SoundPrefs { consent: SoundConsent; behavior: ThemeBehavior; volume: number }

const KEY = "gk-sound-prefs";
export const DEFAULT_PREFS: SoundPrefs = { consent: "unset", behavior: "suivre", volume: 0.8 };

export function readPrefs(): SoundPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<SoundPrefs> | null;
    if (!raw || typeof raw !== "object") return DEFAULT_PREFS;
    return {
      consent: raw.consent === "on" || raw.consent === "off" ? raw.consent : "unset",
      behavior: raw.behavior === "garder" || raw.behavior === "aucun" ? raw.behavior : "suivre",
      volume: typeof raw.volume === "number" && raw.volume >= 0 && raw.volume <= 1 ? raw.volume : DEFAULT_PREFS.volume,
    };
  } catch { return DEFAULT_PREFS; }
}

export function writePrefs(p: Partial<SoundPrefs>): SoundPrefs {
  const next = { ...readPrefs(), ...p };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* stockage indisponible */ }
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<SoundPrefs>("gk:sound-prefs", { detail: next }));
  return next;
}

/** Peut-on démarrer seul le thème d'un membre ? (consentement + comportement choisi) */
export function themeMayAutostart(p: SoundPrefs, somethingPlaying: boolean): boolean {
  if (p.consent !== "on" || p.behavior === "aucun") return false;
  if (p.behavior === "garder" && somethingPlaying) return false;
  return true;
}

// ── Priorités ────────────────────────────────────────────────────────────────

/** Sources qui suspendent le lecteur global tant qu'elles jouent. */
export type AudioClaimant = "ceremonie" | "video" | "extrait" | "combat" | "jeu";
const claims = new Set<AudioClaimant>();

export function claimAudio(who: AudioClaimant) {
  claims.add(who);
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("gk:audio-claim", { detail: { who, active: [...claims] } }));
}
export function releaseAudio(who: AudioClaimant) {
  if (!claims.delete(who)) return;
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("gk:audio-release", { detail: { who, active: [...claims] } }));
}
export const audioClaimed = () => claims.size > 0;
