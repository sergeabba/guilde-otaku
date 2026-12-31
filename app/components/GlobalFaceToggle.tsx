"use client";

import { setFace, useFace, type Face } from "../../lib/face";

export default function GlobalFaceToggle({
  className = "",
}: {
  className?: string;
}) {
  const face = useFace();

  return (
    <label className={`gk-portrait-control ${className}`}>
      <span>Portraits</span>
      <select
        value={face}
        aria-label="Mode d'affichage des portraits"
        onChange={e => setFace(e.currentTarget.value as Face)}
      >
        <option value="anime">Anime</option>
        <option value="real">Réel</option>
        <option value="both">Les deux</option>
      </select>
    </label>
  );
}
