"use client";

// Studio de téléchargement unifié de la fiche : représentation (Personnage Signature, Personnage
// Complète, Databook, Planche, Carte), édition de carte, portrait, format, résolution et fichier.
// L'aperçu est le vrai rendu du serveur avec les mêmes options (en HD pour aller vite) : la
// composition téléchargée est exactement celle qui est montrée. Les résolutions 2K et UHD sont
// rendues directement à la taille finale.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Package, X } from "lucide-react";
import { useBackClose } from "../hooks/useBackClose";
import { useShare } from "../hooks/useShare";
import { isIOS, saveImage, saveMessage } from "../../lib/save-image";
import { lockOverlay } from "../../lib/overlay-lock";
import { useFacePref } from "../../lib/face";
import { EDITION_HINT, type CardEdition } from "../../lib/card/design";
import {
  EDITION_LABEL, EXPORT_EDITIONS, EXPORT_FACES, EXPORT_KINDS, EXPORT_TYPES, FACE_LABEL, FORMAT_LABEL, KIND_HINT, KIND_LABEL, RES_LABEL, TYPE_LABEL,
  RENDER_REV, approxBytes, disabledReasons, exportFileName, exportQuery, formatBytes, formatsFor, normalizeExport, resolutionsFor, sizeOf,
  type ExportHas, type ExportKind, type ExportOptions,
} from "../../lib/export-options";
import { zipFiles } from "../../lib/zip-client";
import "../styles/export-sheet.css";

export interface ExportMember {
  id: number; slug: string; name: string; hasAnime: boolean; hasReal: boolean; version: string;
  hasBirthday?: boolean; hasAwards?: boolean; edition?: CardEdition;
}

interface FileResult { blob: Blob; warnings: string[]; ms: number }

// Fichiers déjà produits pendant la visite : l'aperçu et le téléchargement partagent la même adresse.
const jobs = new Map<string, Promise<FileResult>>();
function fetchFile(url: string): Promise<FileResult> {
  let job = jobs.get(url);
  if (!job) {
    job = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error(res.status === 422 || res.status === 429 ? await res.text() : String(res.status));
      const warnings: string[] = [];
      const low = res.headers.get("x-source-low-res");
      if (low) for (const part of low.split(",")) {
        const [face, dims] = part.split(":");
        const [w, need] = dims.split("/");
        warnings.push(`Portrait ${face === "reel" ? "réel" : "anime"} en basse résolution (${w} px de large pour ${need} px affichés) : il paraîtra moins net.`);
      }
      const fb = res.headers.get("x-card-font-fallback");
      if (fb) for (const part of fb.split(",")) {
        const [role, change] = part.split(":");
        const [from, to] = change.split(">");
        warnings.push(`La police ${from} n'a pas tous les caractères ${role === "nom" ? "du nom" : "des titres"} : remplacée par ${to}.`);
      }
      return { blob: await res.blob(), warnings, ms: Number(res.headers.get("x-render-ms") ?? 0) };
    });
    jobs.set(url, job);
    job.catch(() => jobs.delete(url));
    if (jobs.size > 16) jobs.delete(jobs.keys().next().value!);
  }
  return job;
}

const fileUrl = (m: ExportMember, o: ExportOptions, extra = "") => `/api/card/member?id=${m.id}&v=${m.version}&r=${RENDER_REV}&${exportQuery(o)}${extra}`;

function Group({ label, grid = false, children }: { label: string; grid?: boolean; children: React.ReactNode }) {
  const id = `ex-${label.replace(/\W+/g, "-")}`;
  return (
    <div className="ex-row">
      <span className="ex-label" id={id}>{label}</span>
      <div className={`gk-switch ex-switch${grid ? " ex-switch--grid" : ""}`} role="group" aria-labelledby={id}>{children}</div>
    </div>
  );
}

type Preview = { state: "loading" } | { state: "ready"; src: string; warnings: string[] } | { state: "error"; message: string };

export default function ExportSheet({ member, open, kind, onClose }: { member: ExportMember; open: boolean; kind: ExportKind; onClose: () => void }) {
  const has: ExportHas = { anime: member.hasAnime, real: member.hasReal, birthday: member.hasBirthday, awards: member.hasAwards };
  const pref = useFacePref();
  const [raw, setRaw] = useState<Partial<ExportOptions>>({});
  const o = normalizeExport({ kind, edition: member.edition ?? "original", face: pref ?? undefined, ...raw }, has);
  const why = disabledReasons(o, has);
  const previewUrl = fileUrl(member, { ...o, res: "hd" }, "&preview=1");
  const url = fileUrl(member, o, "&download=1");
  const [preview, setPreview] = useState<Preview>({ state: "loading" });
  const [busy, setBusy] = useState<null | "file" | "zip">(null);
  const [last, setDone] = useState<{ url: string; size: number; ms: number } | null>(null);
  // La taille mesurée ne vaut que pour les options qui l'ont produite.
  const done = last?.url === url ? last : null;
  const [manual, setManual] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const { notify, Toast } = useShare();
  useBackClose(open, onClose);

  // Changer de vue (personnage, databook, planche, carte) choisit la représentation correspondante.
  useEffect(() => { if (open) setRaw((r) => ({ ...r, kind })); }, [open, kind]);

  useEffect(() => {
    if (!open) return;
    let alive = true, obj = "";
    setPreview({ state: "loading" });
    fetchFile(previewUrl).then((r) => {
      if (!alive) return;
      obj = URL.createObjectURL(r.blob);
      setPreview({ state: "ready", src: obj, warnings: r.warnings });
    }).catch((e: Error) => { if (alive) setPreview({ state: "error", message: /^\d+$/.test(e.message) ? "L'aperçu n'a pas pu être préparé. Le téléchargement réessaiera." : e.message }); });
    return () => { alive = false; if (obj) setTimeout(() => URL.revokeObjectURL(obj), 1000); };
  }, [open, previewUrl]);

  useEffect(() => {
    if (!open) return;
    const unlock = lockOverlay();
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); if (manual) setManual(null); else onClose(); }
      if (e.key === "Tab" && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input:not([disabled])")];
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => { unlock(); window.removeEventListener("keydown", onKey, true); previous?.focus?.(); };
  }, [open, onClose, manual]);

  if (!open || typeof document === "undefined") return <Toast />;

  const set = (p: Partial<ExportOptions>) => setRaw((r) => ({ ...r, ...p }));
  const [W, H] = sizeOf(o);
  const pagesHint = o.kind === "complete" ? (o.type === "pdf" ? "PDF de plusieurs pages si la fiche est longue" : "ZIP des pages si la fiche est longue") : null;
  const what = KIND_LABEL[o.kind];

  const download = async () => {
    setBusy("file");
    try {
      const r = await fetchFile(url);
      setDone({ url, size: r.blob.size, ms: r.ms });
      const isImage = r.blob.type.startsWith("image/");
      const name = exportFileName(member.slug, o, r.blob.type === "application/zip" ? "zip" : undefined);
      const res = await saveImage(r.blob, name);
      // iPhone : si le partage ne s'ouvre pas, l'image s'affiche pour l'enregistrer d'un appui long.
      if (isImage && isIOS() && res !== "shared" && res !== "cancelled") setManual(URL.createObjectURL(r.blob));
      if (res !== "cancelled") notify(saveMessage(res, what));
    } catch (e) {
      notify(e instanceof Error && !/^\d+$/.test(e.message) ? e.message : "Le fichier n'a pas pu être généré. Réessaie.");
    } finally {
      setBusy(null);
    }
  };

  // Pack : les cinq représentations au même format et à la même résolution quand c'est possible.
  const pack = async () => {
    setBusy("zip");
    try {
      const files: { name: string; data: Uint8Array }[] = [];
      for (const k of EXPORT_KINDS) {
        const ok = normalizeExport({ ...o, kind: k, type: o.type === "pdf" ? "jpeg" : o.type, alpha: false }, has);
        const r = await fetchFile(fileUrl(member, ok, "&download=1"));
        files.push({ name: exportFileName(member.slug, ok, r.blob.type === "application/zip" ? "zip" : r.blob.type === "image/png" ? "png" : "jpg"), data: new Uint8Array(await r.blob.arrayBuffer()) });
      }
      const blob = new Blob([zipFiles(files) as BlobPart], { type: "application/zip" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `guilde-otaku-${member.slug}-pack-${o.res}.zip`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      notify(`Pack ZIP prêt (${formatBytes(blob.size)})`);
    } catch (e) {
      notify(e instanceof Error && !/^\d+$/.test(e.message) ? e.message : "Le pack n'a pas pu être préparé. Réessaie.");
    } finally {
      setBusy(null);
    }
  };

  const faces = EXPORT_FACES.filter((f) => (f === "both" ? has.anime && has.real : f === "anime" ? has.anime : has.real));
  const resList = resolutionsFor(o);
  const ratioClass = W > H ? "land" : W === H ? "square" : H / W > 1.6 ? "tall" : "port";

  return (
    <>
      {createPortal(
        <div className="sh-back tone-dark" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <div ref={ref} className="sh-sheet ex-sheet" role="dialog" aria-modal="true" aria-labelledby="ex-title">
            <div className="sh-head">
              <h2 id="ex-title">Télécharger · {member.name}</h2>
              <button type="button" className="gk-icon-btn" onClick={onClose} aria-label="Fermer le studio"><X size={20} aria-hidden="true" /></button>
            </div>

            <div className={`ex-preview ex-preview--${ratioClass}`} aria-live="polite" aria-busy={preview.state === "loading"}>
              {preview.state === "ready" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview.src} alt={`Aperçu : ${what.toLowerCase()} de ${member.name}, ${FORMAT_LABEL[o.format].toLowerCase()}`} />
              )}
              {preview.state === "loading" && <span className="gk-skel ex-skel" aria-label="Préparation de l'aperçu" />}
              {preview.state === "error" && <p className="gk-body">{preview.message}</p>}
            </div>

            <div className="ex-controls">
              <Group label="Représentation" grid>
                {EXPORT_KINDS.map((k) => <button key={k} type="button" aria-pressed={o.kind === k} onClick={() => set({ kind: k })}>{KIND_LABEL[k]}</button>)}
              </Group>
              <p className="ex-hint">{KIND_HINT[o.kind]}</p>
              {o.kind === "carte" && (
                <>
                  <Group label="Édition" grid>
                    {EXPORT_EDITIONS.map((e) => (
                      <button key={e} type="button" aria-pressed={o.edition === e} disabled={!!why.editions[e]} title={why.editions[e] ?? EDITION_HINT[e]} onClick={() => set({ edition: e })}>
                        {EDITION_LABEL[e]}{why.editions[e] && <small>{why.editions[e]}</small>}
                      </button>
                    ))}
                  </Group>
                  <p className="ex-hint">{EDITION_HINT[o.edition]}</p>
                </>
              )}
              {faces.length > 1 && (
                <Group label="Portrait">
                  {faces.map((f) => <button key={f} type="button" aria-pressed={o.face === f} onClick={() => set({ face: f })}>{FACE_LABEL[f]}</button>)}
                </Group>
              )}
              <Group label="Format" grid>
                {formatsFor(o.kind).map((f) => {
                  const [fw, fh] = sizeOf({ ...o, format: f, res: resolutionsFor({ ...o, format: f })[0] });
                  return (
                    <button key={f} type="button" aria-pressed={o.format === f} onClick={() => set({ format: f })}>
                      {FORMAT_LABEL[f]}<small>{fw} × {fh}</small>
                    </button>
                  );
                })}
              </Group>
              <Group label="Résolution">
                {(["hd", "2k", "uhd"] as const).map((r) => {
                  const ok = resList.includes(r);
                  return (
                    <button key={r} type="button" aria-pressed={o.res === r} disabled={!ok} title={ok ? undefined : "Indisponible pour ce format"} onClick={() => set({ res: r })}>
                      {RES_LABEL[r]}<small>{ok ? `${sizeOf({ ...o, res: r }).join(" × ")}` : "indisponible"}</small>
                    </button>
                  );
                })}
              </Group>
              <Group label="Fichier">
                {EXPORT_TYPES.map((t) => <button key={t} type="button" aria-pressed={o.type === t} onClick={() => set({ type: t })}>{TYPE_LABEL[t]}</button>)}
              </Group>
              <label className={`ex-check${why.alpha ? " is-off" : ""}`}>
                <input type="checkbox" checked={o.alpha} disabled={!!why.alpha} onChange={(e) => set({ alpha: e.target.checked })} />
                Fond transparent (coins détourés){why.alpha && <small> · {why.alpha}</small>}
              </label>
            </div>

            <div className="ex-facts" aria-live="polite">
              <p><strong>{W} × {H} px</strong> · {TYPE_LABEL[o.type]} · {o.type === "png" ? "sans perte" : o.type === "jpeg" ? "qualité 92" : "impression"} · {done ? `${formatBytes(done.size)}${done.ms ? `, rendu en ${(done.ms / 1000).toFixed(1).replace(".", ",")} s` : ""}` : `environ ${formatBytes(approxBytes(o))}`}</p>
              {pagesHint && <p>{pagesHint}.</p>}
              {o.res !== "hd" && <p>Rendu natif en {RES_LABEL[o.res]} : la composition est dessinée directement à cette taille. Compte quelques secondes{o.res === "uhd" ? ", jusqu'à une trentaine" : ""}.</p>}
              {preview.state === "ready" && preview.warnings.map((w) => <p key={w} className="ex-warn">{w}</p>)}
            </div>

            <div className="ex-actions">
              <button type="button" className="gk-btn ex-go" onClick={download} aria-busy={busy === "file"} disabled={!!busy}>
                <Download size={17} aria-hidden="true" /> {busy === "file" ? `Rendu ${RES_LABEL[o.res]} en cours…` : `Télécharger en ${TYPE_LABEL[o.type]}`}
              </button>
              <button type="button" className="gk-btn gk-btn--ghost" onClick={pack} aria-busy={busy === "zip"} disabled={!!busy}>
                <Package size={17} aria-hidden="true" /> {busy === "zip" ? "Préparation du pack…" : "Pack ZIP des 5 représentations"}
              </button>
            </div>
          </div>
          {manual && (
            <div className="ex-manual" role="dialog" aria-modal="true" aria-label="Enregistrer l'image">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={manual} alt={`${what} de ${member.name}`} />
              <p>Appuie longuement sur l&apos;image, puis choisis « Ajouter à Photos ».</p>
              <button type="button" className="gk-btn" onClick={() => { URL.revokeObjectURL(manual); setManual(null); }}>Fermer</button>
            </div>
          )}
        </div>,
        document.body,
      )}
      <Toast />
    </>
  );
}
