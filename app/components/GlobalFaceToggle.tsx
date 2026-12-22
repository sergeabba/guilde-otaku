"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { setFace, useFace, type Face } from "../../lib/face";
import FaceToggle from "./FaceToggle";

const labels: Record<Face, string> = {
  anime: "Anime",
  real: "Réel",
  both: "Les deux"
};

export default function GlobalFaceToggle() {
  const pathname = usePathname();
  const face = useFace();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;

    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    const outside = (e: PointerEvent) => {
      if (
        e.target instanceof Node &&
        !ref.current?.contains(e.target)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);

    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  if (pathname?.startsWith("/admin")) return null;

  return (
    <aside
      ref={ref}
      className="gk-global-face"
      aria-label="Mode d'affichage des portraits"
    >
      <div className="gk-face-desktop">
        <span className="gk-global-face-label">
          Portraits
        </span>

        <FaceToggle />
      </div>

      <div className="gk-face-mobile">
        <button
          type="button"
          className="gk-face-trigger"
          aria-expanded={open}
          aria-controls={open ? "global-face-menu" : undefined}
          onClick={() => setOpen(v => !v)}
        >
          <small>PORTRAITS</small>
          <strong>{labels[face]} {open ? "▴" : "▾"}</strong>
        </button>

        {open && (
          <div
            id="global-face-menu"
            className="gk-face-popup"
          >
            <FaceToggle
              onChange={value => {
                setFace(value);
                setOpen(false);
              }}
            />
          </div>
        )}
      </div>
    </aside>
  );
}
