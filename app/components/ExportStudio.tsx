"use client";

// Studio de téléchargement : une seule fenêtre pour les quatre représentations (carte, personnage,
// fiche, planche). L'aperçu est le vrai fichier produit par /api/export/member avec les mêmes
// options (même moteur, mêmes données) ; le fichier téléchargé est identique à l'aperçu, en plus
// grand si « HD » est choisi. Les options incompatibles sont désactivées avec leur raison.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Download, Maximize2, X } from "lucide-react";
import { useBackClose } from "../hooks/useBackClose";
import { useShare } from "../hooks/useShare";
import { saveImage, saveMessage } from "../../lib/save-image";
import {
  EXPORT_FACES, EXPORT_FORMATS, EXPORT_KINDS, FACE_LABEL, FORMAT_DIM, FORMAT_LABEL, FORMAT_REASON, FORMAT_SIZE,
  KIND_FORMATS, KIND_HINT, KIND_LABEL, exportFileName, exportUrl, normalizeOptions,
  type ExportFace, type ExportFormat, type ExportKind, type ExportOptions, type ExportType,
} from "../../lib/export/options";
import "../styles/export-studio.css";
import { lockOverlay } from "../../lib/overlay-lock";

export interface StudioMember { id: number; name: string; hasAnime: boolean; hasReal: boolean }

type Preview = { status: "loading" } | { status: "ready"; url: string; pages: number; warnings: string[] } | { status: "error"; message: string };

// Fichiers déjà générés dans cette session (aperçu et téléchargement partagent la même adresse).
const blobs = new Map<string, Promise<{ blob: Blob; pages: number; warnings: string[] }>>();
function generate(url: string) {
  let job = blobs.get(url);
  if (!job) {
    job = fetch(url).then(async (res) => {
      if (!res.ok) {
        let msg = "La génération a échoué.";
        try { const j = await res.json(); msg = [j.error, j.detail].filter(Boolean).join(" : "); } catch { /* réponse non JSON */ }
        throw new Error(msg);
      }
      const warn = res.headers.get("X-Export-Warnings");
      return { blob: await res.blob(), pages: Number(res.headers.get("X-Export-Pages")) || 1, warnings: warn ? decodeURIComponent(warn).split(" | ") : [] };
    });
    blobs.set(url, job);
    job.catch(() => blobs.delete(url));
    if (blobs.size > 24) blobs.delete(blobs.keys().next().value!);
  }
  return job;
}

const TYPE_LABEL: Record<ExportType, string> = { png: "PNG", jpeg: "JPEG", pdf: "PDF" };

export default function ExportStudio({ member, open, initialKind, onClose }: { member: StudioMember; open: boolean; initialKind: ExportKind; onClose: () => void }) {
  const has = useMemo(() => ({ anime: member.hasAnime, reel: member.hasReal }), [member.hasAnime, member.hasReal]);
  const [raw, setRaw] = useState<Partial<ExportOptions>>({ kind: initialKind, face: member.hasAnime && member.hasReal ? "both" : undefined, scale: 1, type: "png" });
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState<Preview>({ status: "loading" });
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { notify, Toast } = useShare();
  useBackClose(open, onClose);

  // Ouvrir le studio depuis une autre vue choisit cette représentation.
  useEffect(() => { if (open) { setRaw((r) => ({ ...r, kind: initialKind })); setPage(1); } }, [open, initialKind]);

  const o = normalizeOptions(raw, has);
  // Aperçu : la page choisie en PNG ×1 (A4 : rendu ×2 imposé, comme le fichier imprimé).
  const previewOpts: ExportOptions = { ...o, type: "png", scale: o.format === "a4" ? 2 : 1, page };
  const previewUrl = exportUrl(member.id, previewOpts);
  const fileOpts: ExportOptions = { ...o, page: o.type === "pdf" ? undefined : page };
  const fileUrl = exportUrl(member.id, fileOpts);

  useEffect(() => {
    if (!open) return;
    let alive = true, obj = "";
    setPreview({ status: "loading" });
    generate(previewUrl).then(({ blob, pages, warnings }) => {
      if (!alive) return;
      obj = URL.createObjectURL(blob);
      setPreview({ status: "ready", url: obj, pages, warnings });
      if (page > pages) setPage(pages);
    }).catch((e: Error) => { if (alive) setPreview({ status: "error", message: e.message }); });
    return () => { alive = false; if (obj) setTimeout(() => URL.revokeObjectURL(obj), 1000); };
  }, [open, previewUrl, page]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const unlock = lockOverlay({ fixed: true });
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); if (document.querySelector(".xs-lightbox")) setZoom(false); else onClose(); }
      if (e.key === "Tab" && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]")];
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => { unlock(); window.removeEventListener("keydown", onKey, true); previous?.focus?.({ preventScroll: true }); };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return <Toast />;

  const set = (p: Partial<ExportOptions>) => { setRaw((r) => ({ ...r, ...p })); if (p.kind || p.format) setPage(1); };
  const pages = preview.status === "ready" ? preview.pages : 1;
  const size = FORMAT_SIZE[o.format];
  const a4 = o.format === "a4";
  const KIND_SHORT: Record<ExportOptions["kind"], string> = { carte: "Carte", perso: "Personnage", fiche: "Fiche", planche: "Planche" };

  // Raisons visibles des options indisponibles.
  const formatOff = (f: ExportFormat) => !KIND_FORMATS[o.kind].includes(f) ? (FORMAT_REASON[`${o.kind}:${f}`] ?? "Format indisponible pour cette représentation.") : null;
  const faceOff = (f: ExportFace) => f === "anime" && !has.anime ? "Pas de portrait anime enregistré." : f === "reel" && !has.reel ? "Pas de photo réelle enregistrée." : f === "both" && !(has.anime && has.reel) ? "Il faut les deux portraits." : null;
  const typeOff = (t: ExportType) => a4 && t !== "pdf" ? "Le format A4 se télécharge en PDF." : !a4 && t === "pdf" ? "Le PDF est réservé au format A4." : null;
  const notes = [
    ...EXPORT_FORMATS.filter((f) => formatOff(f)).map((f) => `${FORMAT_LABEL[f]} : ${formatOff(f)}`),
    ...EXPORT_FACES.filter((f) => faceOff(f)).map((f) => `${FACE_LABEL[f]} : ${faceOff(f)}`),
  ];

  const save = async (opts: ExportOptions) => {
    const r = await saveImage((await generate(exportUrl(member.id, opts))).blob, exportFileName(member.name, opts));
    return r;
  };
  const download = async (all = false) => {
    setBusy(true);
    try {
      let r: Awaited<ReturnType<typeof save>> = "downloaded";
      if (all) for (let p = 1; p <= pages; p++) r = await save({ ...o, page: p });
      else r = await save(fileOpts);
      if (r !== "cancelled") notify(saveMessage(r, o.type === "pdf" ? "Dossier PDF" : "Image").replace("téléchargée", o.type === "pdf" ? "téléchargé" : "téléchargée"));
    } catch (e) {
      notify((e as Error).message || "Le fichier n'a pas pu être généré. Réessaie.");
    } finally {
      setBusy(false);
    }
  };
  // L'intention de télécharger lance la génération du fichier final (iPhone : partage immédiat).
  const warm = () => { void generate(fileUrl).catch(() => {}); };

  return (
    <>
      {createPortal(
        <div className="sh-back tone-dark" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <div ref={ref} className="xs-sheet" role="dialog" aria-modal="true" aria-labelledby="xs-title">
            <div className="sh-head xs-head">
              <h2 id="xs-title"><small>Télécharger</small>{member.name}</h2>
              <button type="button" className="gk-icon-btn" onClick={onClose} aria-label="Fermer le studio de téléchargement"><X size={20} aria-hidden="true" /></button>
            </div>

            <div className="xs-body">
              <div className="xs-stage">
                <figure className="xs-preview" style={{ "--xs-ratio": `${size.w} / ${size.h}` } as React.CSSProperties} aria-busy={preview.status === "loading"}>
                  {preview.status === "ready" && (
                    <button type="button" className="xs-zoom" onClick={() => setZoom(true)} aria-label="Agrandir l'aperçu">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={preview.url} alt={`Aperçu : ${KIND_LABEL[o.kind]} de ${member.name}, ${FORMAT_LABEL[o.format]}${pages > 1 ? `, page ${page} sur ${pages}` : ""}`} width={size.w} height={size.h} />
                      <span className="xs-zoom-tag" aria-hidden="true"><Maximize2 size={14} /> Agrandir</span>
                    </button>
                  )}
                  {preview.status === "loading" && <span className="xs-wait" role="status">Composition de l&apos;aperçu…</span>}
                  {preview.status === "error" && <p className="xs-error" role="alert"><b>Aperçu impossible.</b> {preview.message} Change d&apos;option ou réessaie dans un instant.</p>}
                </figure>
                {pages > 1 && (
                  <div className="xs-pager" role="group" aria-label="Pages">
                    <button type="button" className="gk-icon-btn" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Page précédente"><ChevronLeft size={18} aria-hidden="true" /></button>
                    <span aria-live="polite">{`Page ${page} / ${pages}`}</span>
                    <button type="button" className="gk-icon-btn" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Page suivante"><ChevronRight size={18} aria-hidden="true" /></button>
                  </div>
                )}
              </div>

              <div className="xs-options">
                <fieldset className="xs-group">
                  <legend>Représentation</legend>
                  <div className="xs-kinds">
                    {EXPORT_KINDS.map((k) => (
                      <button key={k} type="button" aria-pressed={o.kind === k} onClick={() => set({ kind: k })}>
                        <b>{KIND_SHORT[k]}</b><small>{KIND_HINT[k]}</small>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className="xs-settings">
                <fieldset className="xs-group">
                  <legend>Portrait</legend>
                  <div className="gk-switch xs-switch">
                    {EXPORT_FACES.map((f) => <button key={f} type="button" aria-pressed={o.face === f} disabled={!!faceOff(f)} title={faceOff(f) ?? undefined} onClick={() => set({ face: f })}>{FACE_LABEL[f]}</button>)}
                  </div>
                </fieldset>
                <fieldset className="xs-group">
                  <legend>Format</legend>
                  <div className="xs-formats">
                    {EXPORT_FORMATS.map((f) => (
                      <button key={f} type="button" aria-pressed={o.format === f} disabled={!!formatOff(f)} title={formatOff(f) ?? undefined} onClick={() => set({ format: f, type: f === "a4" ? "pdf" : o.type === "pdf" ? "png" : o.type })}>
                        <i className={`xs-ratio xs-ratio--${f}`} aria-hidden="true" /><b>{FORMAT_LABEL[f]}</b><small>{FORMAT_DIM[f]}</small>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className="xs-row">
                  <fieldset className="xs-group">
                    <legend>Qualité</legend>
                    <div className="gk-switch xs-switch">
                      <button type="button" aria-pressed={o.scale === 1} disabled={a4} title={a4 ? "Le PDF A4 est toujours en haute définition (300 ppp)." : undefined} onClick={() => set({ scale: 1 })}>Standard</button>
                      <button type="button" aria-pressed={o.scale === 2} onClick={() => set({ scale: 2 })}>HD ×2</button>
                    </div>
                  </fieldset>
                  <fieldset className="xs-group">
                    <legend>Fichier</legend>
                    <div className="gk-switch xs-switch">
                      {(["png", "jpeg", "pdf"] as ExportType[]).map((t) => <button key={t} type="button" aria-pressed={o.type === t} disabled={!!typeOff(t)} title={typeOff(t) ?? undefined} onClick={() => set({ type: t })}>{TYPE_LABEL[t]}</button>)}
                    </div>
                  </fieldset>
                </div>
                </div>
                {notes.length > 0 && <ul className="xs-notes">{notes.map((n) => <li key={n}>{n}</li>)}</ul>}
                {preview.status === "ready" && preview.warnings.length > 0 && <p className="xs-warn">{`Non inclus : ${preview.warnings.join(" ; ")}`}</p>}

                <div className="xs-foot">
                <p className="xs-spec">
                  {a4 ? `PDF A4, ${pages} page${pages > 1 ? "s" : ""}, 300 ppp` : `${TYPE_LABEL[o.type]} ${size.w * o.scale} × ${size.h * o.scale} px${pages > 1 ? `, page ${page} / ${pages}` : ""}`}
                </p>
                <div className="xs-actions">
                  <button type="button" className="gk-btn xs-go" onClick={() => download(false)} onPointerEnter={warm} onFocus={warm} disabled={busy || preview.status === "error"} aria-busy={busy}>
                    <Download size={18} aria-hidden="true" /> {busy ? "Préparation…" : a4 ? "Télécharger le PDF" : pages > 1 ? <>Télécharger<span className="xs-go-long">{` la page ${page}`}</span></> : "Télécharger"}
                  </button>
                  {!a4 && pages > 1 && (
                    <button type="button" className="gk-btn gk-btn--ghost" onClick={() => download(true)} disabled={busy || preview.status === "error"}>
                      {`Les ${pages} pages`}
                    </button>
                  )}
                </div>
                </div>
              </div>
            </div>
          </div>
          {zoom && preview.status === "ready" && (
            <div className="xs-lightbox" role="dialog" aria-modal="true" aria-label="Aperçu agrandi" onClick={() => setZoom(false)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview.url} alt="" width={size.w} height={size.h} />
              <button type="button" className="gk-icon-btn xs-lightbox-x" onClick={() => setZoom(false)} aria-label="Fermer l'aperçu agrandi" autoFocus><X size={22} aria-hidden="true" /></button>
            </div>
          )}
        </div>,
        document.body,
      )}
      <Toast />
    </>
  );
}
