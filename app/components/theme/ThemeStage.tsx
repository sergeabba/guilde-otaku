"use client";

// Décor de l'ambiance personnelle d'un membre, posé derrière la fiche.
// Deux calques purement décoratifs (texture et mouvement propres à chaque famille),
// mis en pause quand ils sortent de l'écran ou que l'onglet est caché.
// Le mouvement est coupé pour « Fixe » et pour prefers-reduced-motion (CSS).
import { useEffect, useRef } from "react";
import type { ResolvedTheme } from "../../../lib/member-theme";
import "./ambiance.css";

export default function ThemeStage({ theme, className = "" }: { theme: ResolvedTheme; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || theme.motion === "fixe") return;
    const io = new IntersectionObserver(([e]) => el.classList.toggle("is-off", !e.isIntersecting), { rootMargin: "80px" });
    io.observe(el);
    const vis = () => el.classList.toggle("is-hidden", document.hidden);
    document.addEventListener("visibilitychange", vis);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", vis); };
  }, [theme.motion]);

  return (
    <div
      ref={ref}
      className={`mt-stage ${className}`}
      data-amb={theme.ambiance ?? "aucune"}
      data-motion={theme.motion}
      data-texture={theme.texture}
      data-entrance={theme.entrance}
      aria-hidden="true"
    >
      {theme.bgImage && <span className="mt-img" style={{ backgroundImage: `url(${JSON.stringify(theme.bgImage)})` }} />}
      <span className="mt-l1" />
      <span className="mt-l2" />
      <span className="mt-tex" />
    </div>
  );
}
