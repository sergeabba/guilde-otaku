// Préférence « portrait anime » ou « photo réelle » des pages Awards, gardée sur l'appareil.
import { useSyncExternalStore } from "react";

export type Face = "anime" | "real";
const KEY = "guilde-awards-face";
const EVT = "guilde-awards-face";

function read(): Face {
  try { return localStorage.getItem(KEY) === "real" ? "real" : "anime"; } catch { return "anime"; }
}
function subscribe(cb: () => void) {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener("storage", cb); };
}

export function useFace(): Face {
  return useSyncExternalStore(subscribe, read, () => "anime");
}
export function setFace(f: Face) {
  try { localStorage.setItem(KEY, f); } catch { /* stockage indisponible */ }
  window.dispatchEvent(new Event(EVT));
}
