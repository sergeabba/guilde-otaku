"use client";
// Bascule des portraits, la même partout : Anime, Réel ou les deux. Un seul réglage pour le site.
import { setFace, useFace, type Face } from "../../lib/face";

const OPTIONS: [Face, string][] = [["anime", "Anime"], ["real", "Réel"], ["both", "Les deux"]];

export default function FaceToggle({ value, onChange, className = "" }: {
  /** Valeur affichée quand la page a son propre défaut (fiche : les deux). */
  value?: Face;
  onChange?: (f: Face) => void;
  className?: string;
}) {
  const pref = useFace();
  const cur = value ?? pref;
  return (
    <div className={`gk-switch gk-face-toggle ${className}`} role="group" aria-label="Portraits">
      {OPTIONS.map(([f, label]) => (
        <button key={f} type="button" aria-pressed={cur === f} onClick={() => (onChange ? onChange(f) : setFace(f))}>{label}</button>
      ))}
    </div>
  );
}
