"use client";

// Studio de téléchargement de la fiche : modèle (carte ou planche), format, visage et type de
// fichier. L'aperçu est le vrai fichier produit par /api/card/member avec les mêmes options :
// ce qui est téléchargé est exactement ce qui est montré (en PDF, la page A4 en image).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, X } from "lucide-react";
import { useBackClose } from "../hooks/useBackClose";
import { useShare } from "../hooks/useShare";
import { saveImage, saveMessage } from "../../lib/save-image";
import { lockOverlay } from "../../lib/overlay-lock";
import { useFacePref } from "../../lib/face";
import {
  EXPORT_FACES, EXPORT_FORMATS, EXPORT_KINDS, FACE_LABEL, FORMAT_DIM, FORMAT_LABEL, KIND_LABEL, TYPE_LABEL,
  exportFileName, exportQuery, normalizeExport, typesFor, type ExportKind, type ExportOptions,
} from "../../lib/export-options";
import "../styles/export-sheet.css";

export interface ExportMember { id: number; slug: string; name: string; hasAnime: boolean; hasReal: boolean; version: string }

// Fichiers déjà produits pendant la visite : l'aperçu et le téléchargement partagent la même adresse.
const jobs = new Map<string, Promise<Blob>>();
function fetchFile(url: string): Promise<Blob> {
  let job = jobs.get(url);
  if (!job) {
    job = fetch(url).then((res) => { if (!res.ok) throw new Error(String(res.status)); return res.blob(); });
    jobs.set(url, job);
    job.catch(() => jobs.delete(url));
    if (jobs.size > 16) jobs.delete(jobs.keys().next().value!);
  }
  return job;
}

const fileUrl = (m: ExportMember, o: ExportOptions) => {
  const q = exportQuery(o);
  return `/api/card/member?id=${m.id}&v=${m.version}${q ? `&${q}` : ""}`;
};

function Group({ label, grid = false, children }: { label: string; grid?: boolean; children: React.ReactNode }) {
  return (
    <div className="ex-row">
      <span className="ex-label" id={`ex-${label}`}>{label}</span>
      <div className={`gk-switch ex-switch${grid ? " ex-switch--grid" : ""}`} role="group" aria-labelledby={`ex-${label}`}>{children}</div>
    </div>
  );
}

type Preview = { state: "loading" } | { state: "ready"; src: string } | { state: "error" };

export default function ExportSheet({ member, open, kind, onClose }: { member: ExportMember; open: boolean; kind: ExportKind; onClose: () => void }) {
  const has = { anime: member.hasAnime, real: member.hasReal };
  const pref = useFacePref();
  const [raw, setRaw] = useState<Partial<ExportOptions>>({});
  const o = normalizeExport({ kind, face: pref ?? undefined, ...raw }, has);
  // Aperçu : la même composition en image (un PDF ne s'affiche pas dans une balise img).
  const previewUrl = fileUrl(member, o.type === "pdf" ? { ...o, type: "jpeg" } : o);
  const url = fileUrl(member, o);
  const [preview, setPreview] = useState<Preview>({ state: "loading" });
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { notify, Toast } = useShare();
  useBackClose(open, onClose);

  // Changer de vue (fiche ou planche) choisit le modèle correspondant.
  useEffect(() => { if (open) setRaw((r) => ({ ...r, kind })); }, [open, kind]);

  useEffect(() => {
    if (!open) return;
    let alive = true, obj = "";
    setPreview({ state: "loading" });
    fetchFile(previewUrl).then((b) => {
      if (!alive) return;
      obj = URL.createObjectURL(b);
      setPreview({ state: "ready", src: obj });
    }).catch(() => { if (alive) setPreview({ state: "error" }); });
    // Le fichier final est préparé en parallèle : sur iPhone, le partage doit s'ouvrir dès l'appui.
    if (url !== previewUrl) void fetchFile(url).catch(() => {});
    return () => { alive = false; if (obj) setTimeout(() => URL.revokeObjectURL(obj), 1000); };
  }, [open, previewUrl, url]);

  useEffect(() => {
    if (!open) return;
    const unlock = lockOverlay();
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      if (e.key === "Tab" && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>("button:not([disabled])")];
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => { unlock(); window.removeEventListener("keydown", onKey, true); previous?.focus?.(); };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return <Toast />;

  const set = (p: Partial<ExportOptions>) => setRaw((r) => ({ ...r, ...p }));
  const what = o.kind === "planche" ? "Planche" : "Carte";
  const download = async () => {
    setBusy(true);
    try {
      const r = await saveImage(await fetchFile(url), exportFileName(member.slug, o));
      if (r !== "cancelled") notify(o.type === "pdf" && r === "downloaded" ? `${what} A4 téléchargée en PDF` : saveMessage(r, what));
    } catch {
      notify("Le fichier n'a pas pu être généré. Réessaie.");
    } finally {
      setBusy(false);
    }
  };

  const faces = EXPORT_FACES.filter((f) => (f === "both" ? has.anime && has.real : f === "anime" ? has.anime : has.real));

  return (
    <>
      {createPortal(
        <div className="sh-back tone-dark" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <div ref={ref} className="sh-sheet ex-sheet" role="dialog" aria-modal="true" aria-labelledby="ex-title">
            <div className="sh-head">
              <h2 id="ex-title">Télécharger · {member.name}</h2>
              <button type="button" className="gk-icon-btn" onClick={onClose} aria-label="Fermer le studio"><X size={20} aria-hidden="true" /></button>
            </div>

            <div className={`ex-preview ex-preview--${o.format}`} aria-live="polite" aria-busy={preview.state === "loading"}>
              {preview.state === "ready" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview.src} alt={`Aperçu : ${KIND_LABEL[o.kind].toLowerCase()} de ${member.name}, format ${FORMAT_LABEL[o.format].toLowerCase()}`} />
              )}
              {preview.state === "loading" && <span className="gk-skel ex-skel" aria-label="Préparation de l'aperçu" />}
              {preview.state === "error" && <p className="gk-body">L&apos;aperçu n&apos;a pas pu être préparé. Le téléchargement réessaiera.</p>}
            </div>

            <div className="ex-controls">
              <Group label="Modèle">
                {EXPORT_KINDS.map((k) => <button key={k} type="button" aria-pressed={o.kind === k} onClick={() => set({ kind: k })}>{KIND_LABEL[k]}</button>)}
              </Group>
              <Group label="Format" grid>
                {EXPORT_FORMATS.map((f) => (
                  <button key={f} type="button" aria-pressed={o.format === f} onClick={() => set({ format: f, type: undefined })}>
                    {FORMAT_LABEL[f]}<small>{FORMAT_DIM[f]}</small>
                  </button>
                ))}
              </Group>
              {faces.length > 1 && (
                <Group label="Portrait">
                  {faces.map((f) => <button key={f} type="button" aria-pressed={o.face === f} onClick={() => set({ face: f })}>{FACE_LABEL[f]}</button>)}
                </Group>
              )}
              <Group label="Fichier">
                {typesFor(o.format).map((t) => <button key={t} type="button" aria-pressed={o.type === t} onClick={() => set({ type: t })}>{TYPE_LABEL[t]}</button>)}
              </Group>
            </div>

            <button type="button" className="gk-btn ex-go" onClick={download} aria-busy={busy}>
              <Download size={17} aria-hidden="true" /> {busy ? "Préparation…" : `Télécharger en ${TYPE_LABEL[o.type]}`}
            </button>
            <p className="sh-note">{o.format === "a4" ? "A4 à 300 ppp, prêt à imprimer." : o.type === "png" ? "PNG : sans perte, fichier plus lourd." : "JPEG : léger, idéal pour les réseaux."}</p>
          </div>
        </div>,
        document.body,
      )}
      <Toast />
    </>
  );
}
