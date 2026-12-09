// Préférence de portrait partagée par tout le site : anime, réel ou les deux.
// Gardée sur l'appareil. « Les deux » : la fiche montre les deux portraits côte à côte ;
// ailleurs, le portrait anime avec la photo réelle en médaillon (grands formats seulement).
import { useSyncExternalStore } from "react";

export type Face = "anime" | "real" | "both";
const KEY = "guilde-face";
const OLD_KEY = "guilde-awards-face"; // ancienne préférence des pages Awards (anime / réel)
const EVT = "guilde-face";

const valid = (v: string | null): v is Face => v === "anime" || v === "real" || v === "both";

/** Choix enregistré, ou null si le visiteur n'a encore rien choisi. */
function read(): Face | null {
  try {
    const v = localStorage.getItem(KEY);
    if (valid(v)) return v;
    const old = localStorage.getItem(OLD_KEY);
    return old === "real" ? "real" : null;
  } catch { return null; }
}
function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener("storage", cb); };
}

/** Choix du visiteur (null tant qu'il n'a rien choisi : chaque page garde son réglage par défaut). */
export function useFacePref(): Face | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
/** Portrait à afficher, anime par défaut. */
export function useFace(): Face {
  return useFacePref() ?? "anime";
}
export function setFace(f: Face) {
  try { localStorage.setItem(KEY, f); } catch { /* stockage indisponible */ }
  window.dispatchEvent(new Event(EVT));
}

/** Image principale d'un emplacement unique : la photo en mode réel, sinon l'anime (repli sur l'autre). */
export function mainFace<T>(face: Face, anime: T | null | undefined, real: T | null | undefined): { pic: T | null; isReal: boolean } {
  if (face === "real") return real ? { pic: real, isReal: true } : { pic: anime ?? null, isReal: false };
  return anime ? { pic: anime, isReal: false } : { pic: real ?? null, isReal: !!real };
}
/** Photo réelle en médaillon : seulement en mode « les deux », quand l'image principale est l'anime. */
export const insetFace = <T,>(face: Face, isReal: boolean, real: T | null | undefined): T | null => (face === "both" && !isReal && real ? real : null);
