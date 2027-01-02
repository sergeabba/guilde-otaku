"use client";
/* eslint-disable @next/next/no-img-element */
// Jaquette d'anime ou de manga : toujours entière (object-fit: contain), dans un cadre 2:3.
// Si l'image ne charge pas, on le dit avec le titre réel : aucune couverture n'est inventée.
import { useState } from "react";

export default function CoverArt({ src, title }: { src: string; title: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span className="aw-art aw-art-img aw-cover">
      {failed === src
        ? <span className="aw-cover-missing"><b>{title}</b><i>Couverture indisponible</i></span>
        : <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(src)}
          // L'échec peut précéder l'hydratation : on le constate alors sur l'image elle-même.
          ref={(img) => { if (img?.complete && img.getAttribute("src") && !img.naturalWidth) setFailed(src); }} />}
    </span>
  );
}
