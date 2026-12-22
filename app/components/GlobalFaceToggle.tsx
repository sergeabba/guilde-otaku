"use client";

import { usePathname } from "next/navigation";
import FaceToggle from "./FaceToggle";

export default function GlobalFaceToggle() {
  const pathname = usePathname();

  if (pathname?.startsWith("/admin")) return null;

  return (
    <aside
      className="gk-global-face"
      aria-label="Mode d'affichage des portraits"
    >
      <span className="gk-global-face-label">Portraits</span>
      <FaceToggle />
    </aside>
  );
}
