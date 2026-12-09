"use client";
// Visionneuse de portrait : l'image entière (sans le recadrage de la fiche), en plein écran.
// Double appui ou double clic : zoom sur le point touché, puis glisser pour se déplacer.
// Balayer à gauche ou à droite : portrait suivant (Réel / Anime) ; vers le bas : fermer.
// Clavier : flèches, Échap, + et -.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Minus, Plus, X } from "lucide-react";
import { lockOverlay } from "../../lib/overlay-lock";

export interface ZoomItem { key: string; label: string; src: string }

const Z = 2.4;

export default function PortraitZoom({ items, start, name, accent, onClose }: { items: ZoomItem[]; start: number; name: string; accent: string; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [z, setZ] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [pull, setPull] = useState(0);
  const [closing, setClosing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const g = useRef<{ x: number; y: number; px: number; py: number; id: number; t: number; moved: boolean; bg: boolean } | null>(null);
  const lastTap = useRef(0);
  const item = items[i];

  const close = useCallback(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) onClose(); else setClosing(true);
  }, [onClose]);
  const show = useCallback((d: number) => { setI((x) => (x + d + items.length) % items.length); setZ(1); setPan({ x: 0, y: 0 }); }, [items.length]);
  // Zoom centré sur un point de l'image (coordonnées écran), borné pour ne pas perdre l'image.
  const zoomAt = useCallback((cx: number, cy: number, next: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || next <= 1) { setZ(1); setPan({ x: 0, y: 0 }); return; }
    const ox = cx - (r.left + r.width / 2), oy = cy - (r.top + r.height / 2);
    setZ(next); setPan({ x: -ox * (next - 1), y: -oy * (next - 1) });
  }, []);

  useEffect(() => {
    const unlock = lockOverlay({ fixed: true });
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
      else if (e.key === "ArrowRight" && items.length > 1) show(1);
      else if (e.key === "ArrowLeft" && items.length > 1) show(-1);
      else if (e.key === "+" || e.key === "=") setZ((x) => Math.min(4, x === 1 ? Z : x + 0.6));
      else if (e.key === "-") { setZ(1); setPan({ x: 0, y: 0 }); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => { unlock(); window.removeEventListener("keydown", onKey, true); prev?.focus?.({ preventScroll: true }); };
  }, [close, show, items.length]);

  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    g.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, id: e.pointerId, t: performance.now(), moved: false, bg: e.target === e.currentTarget };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = g.current; if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 6) { d.moved = true; setDragging(true); }
    if (z > 1) setPan({ x: d.px + dx, y: d.py + dy });
    else if (dy > 0 && Math.abs(dy) > Math.abs(dx)) setPull(dy);
  };
  const onUp = (e: React.PointerEvent) => {
    const d = g.current; g.current = null; setDragging(false);
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved) {
      // Toucher le fond (hors de l'image, sans zoom) ferme ; la capture du pointeur fausse onClick.
      if (d.bg && z === 1) { close(); return; }
      const now = performance.now();
      if (now - lastTap.current < 320) { zoomAt(e.clientX, e.clientY, z > 1 ? 1 : Z); lastTap.current = 0; }
      else lastTap.current = now;
      return;
    }
    if (z > 1) return;
    if (dy > 110 && Math.abs(dy) > Math.abs(dx)) { close(); return; }
    setPull(0);
    if (items.length > 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) show(dx < 0 ? 1 : -1);
  };

  if (typeof document === "undefined" || !item) return null;
  return createPortal(
    <div
      ref={ref}
      className="pz tone-dark"
      role="dialog"
      aria-modal="true"
      aria-label={`Portrait de ${name}, ${item.label}`}
      tabIndex={-1}
      data-closing={closing ? "" : undefined}
      onAnimationEnd={(e) => { if (closing && e.target === e.currentTarget) onClose(); }}
      style={{ "--gk-accent": accent, "--pull": `${pull}px` } as CSSProperties}
    >
      <div className="pz-bar">
        <p className="pz-title"><b>{name}</b> · {item.label}</p>
        {items.length > 1 && (
          <div className="gk-switch pz-switch" role="group" aria-label="Portrait">
            {items.map((it, k) => <button key={it.key} type="button" aria-pressed={k === i} onClick={() => { setI(k); setZ(1); setPan({ x: 0, y: 0 }); }}>{it.label}</button>)}
          </div>
        )}
        <div className="pz-tools">
          <button type="button" className="gk-icon-btn" onClick={() => { const r = box.current?.getBoundingClientRect(); if (r) zoomAt(r.left + r.width / 2, r.top + r.height / 2, z > 1 ? Math.min(4, z + 0.8) : Z); }} aria-label="Zoomer"><Plus size={20} aria-hidden="true" /></button>
          <button type="button" className="gk-icon-btn" onClick={() => { setZ(1); setPan({ x: 0, y: 0 }); }} disabled={z === 1} aria-label="Taille d'origine"><Minus size={20} aria-hidden="true" /></button>
          <button type="button" className="gk-icon-btn" onClick={close} aria-label="Fermer"><X size={21} aria-hidden="true" /></button>
        </div>
      </div>
      <div
        ref={box}
        className="pz-stage"
        data-zoomed={z > 1 ? "" : undefined}
        data-drag={dragging ? "" : undefined}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => { g.current = null; setPull(0); setDragging(false); }}
        onWheel={(e) => { if (e.deltaY < 0 && z === 1) zoomAt(e.clientX, e.clientY, Z); else if (e.deltaY > 0 && z > 1) { setZ(1); setPan({ x: 0, y: 0 }); } }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={item.key} src={item.src} alt={`${name}, ${item.label === "Réel" ? "photo" : "version anime"}`} draggable={false}
          style={{ transform: `translate(${pan.x}px, ${pan.y + (z === 1 ? pull : 0)}px) scale(${z})` }} />
      </div>
      <p className="pz-hint">Double appui pour zoomer{items.length > 1 ? ", balayer pour changer de portrait" : ""}, glisser vers le bas pour fermer.</p>
    </div>,
    document.body,
  );
}
