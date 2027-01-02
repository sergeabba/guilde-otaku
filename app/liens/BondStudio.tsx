"use client";
/* eslint-disable @next/next/no-img-element */
// Studio d'une carte de relation (Kizuna, Bonds Collection) : aperçu réel du serveur, composition,
// portraits (anime, réel, les deux, mixte), format, résolution et fichier, puis téléchargement.
// L'aperçu est rendu avec les mêmes options que le fichier : ce qui est montré est ce qui part.
// La musique de la carte n'est proposée qu'à la demande ; elle ne coupe jamais un morceau en cours,
// sauf préférence du visiteur (offerTheme applique ses réglages).
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Download, Music2, X } from "lucide-react";
import { useBackClose } from "../hooks/useBackClose";
import { useShare } from "../hooks/useShare";
import { isIOS, saveImage, saveMessage } from "../../lib/save-image";
import { lockOverlay } from "../../lib/overlay-lock";
import { useMusicDock } from "../components/MusicDock";
import {
  BOND_FACE_LABEL, BOND_FORMATS, BOND_FORMAT_LABEL, BOND_RES, COMPOSITION_INFO, bondFileName, bondResolutions, bondSize,
  type BondComposition, type BondFace, type BondFormat, type BondRes, type BondType,
} from "../../lib/bonds/model";
import { bondCardUrl, type BondView } from "../../lib/bonds/view";
import "../styles/export-sheet.css";
import "./bonds.css";

type FaceMode = "auto" | BondFace | "mixte";
const MODE_LABEL: Record<FaceMode, string> = { auto: "Choix de la carte", anime: "Anime", real: "Réel", both: "Anime et réel", mixte: "Mixte" };
const RES_LABEL: Record<BondRes, string> = { hd: "HD", "2k": "2K", uhd: "UHD" };
const TYPE_LABEL: Record<BondType, string> = { jpeg: "JPEG", png: "PNG", pdf: "PDF" };

interface FileResult { blob: Blob; missing: string[]; ms: number; size: string | null }
const jobs = new Map<string, Promise<FileResult>>();
export function fetchBond(url: string): Promise<FileResult> {
  let job = jobs.get(url);
  if (!job) {
    job = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error(res.status === 429 ? await res.text() : res.status === 404 ? "Cette carte n'est pas publique." : String(res.status));
      const raw = res.headers.get("x-bond-missing");
      const missing = raw ? decodeURIComponent(raw).split("\n").filter(Boolean) : [];
      return { blob: await res.blob(), missing, ms: Number(res.headers.get("x-render-ms") ?? 0), size: res.headers.get("x-export-size") };
    });
    jobs.set(url, job);
    job.catch(() => jobs.delete(url));
    if (jobs.size > 16) jobs.delete(jobs.keys().next().value!);
  }
  return job;
}

const formatBytes = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1).replace(".", ",")} Mo` : `${Math.round(n / 1e3)} Ko`);

function Group({ label, grid = false, children }: { label: string; grid?: boolean; children: React.ReactNode }) {
  const id = `kz-${label.replace(/\W+/g, "-")}`;
  return (
    <div className="ex-row">
      <span className="ex-label" id={id}>{label}</span>
      <div className={`gk-switch ex-switch${grid ? " ex-switch--grid" : ""}`} role="group" aria-labelledby={id}>{children}</div>
    </div>
  );
}

type Preview = { state: "loading" } | { state: "ready"; src: string; missing: string[] } | { state: "error"; message: string };

export default function BondStudio({ view, open, onClose, others = [], onOpen }: {
  view: BondView; open: boolean; onClose: () => void;
  /** Autres cartes des mêmes membres (accès direct depuis le studio). */
  others?: BondView[];
  onOpen?: (v: BondView) => void;
}) {
  const [composition, setComposition] = useState<BondComposition | null>(null);
  const [mode, setMode] = useState<FaceMode>("auto");
  const [perMember, setPerMember] = useState<Record<string, BondFace>>({});
  const [format, setFormat] = useState<BondFormat>("native");
  const [res, setRes] = useState<BondRes>("hd");
  const [type, setType] = useState<BondType>("jpeg");
  const [preview, setPreview] = useState<Preview>({ state: "loading" });
  const [busy, setBusy] = useState(false);
  const [last, setDone] = useState<{ url: string; size: number; ms: number } | null>(null);
  const [manual, setManual] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const dock = useMusicDock();
  const { notify, Toast } = useShare();
  useBackClose(open, onClose);

  // Une autre carte ouverte dans le même studio repart de ses propres réglages.
  useEffect(() => { setComposition(null); setMode("auto"); setPerMember({}); setFormat("native"); setRes("hd"); setType("jpeg"); }, [view.id]);

  const withIds = view.people.filter((p) => p.id != null);
  const faces = useMemo(() => {
    if (mode === "auto") return undefined;
    const out: Record<string, BondFace> = {};
    for (const p of withIds) out[String(p.id)] = mode === "mixte" ? perMember[String(p.id)] ?? view.faces[String(p.id)] ?? "anime" : mode;
    return out;
  }, [mode, perMember, withIds, view.faces]);
  const facesParam = faces ? Object.entries(faces).map(([k, v]) => `${k}:${v}`).join(",") : undefined;
  const comp = composition ?? view.composition;
  const realFormat = format === "native" ? view.native : format;
  const resList = bondResolutions(realFormat);
  const r = resList.includes(res) ? res : resList[resList.length - 1];
  const t: BondType = format === "a4" ? "pdf" : type;
  const [W, H] = bondSize(realFormat, r);
  const q = { format, faces: facesParam, composition: composition ?? undefined };
  const previewUrl = bondCardUrl(view, { ...q, res: "hd", type: "jpeg" });
  const url = bondCardUrl(view, { ...q, res: r, type: t, download: "1" });

  // La taille mesurée ne vaut que pour les options qui l'ont produite.
  const done = last?.url === url ? last : null;

  useEffect(() => {
    if (!open) return;
    let alive = true, obj = "";
    setPreview({ state: "loading" });
    fetchBond(previewUrl).then((x) => {
      if (!alive) return;
      obj = URL.createObjectURL(x.blob);
      setPreview({ state: "ready", src: obj, missing: x.missing });
    }).catch((e: Error) => { if (alive) setPreview({ state: "error", message: /^\d+$/.test(e.message) ? "L'aperçu n'a pas pu être préparé. Le téléchargement réessaiera." : e.message }); });
    return () => { alive = false; if (obj) setTimeout(() => URL.revokeObjectURL(obj), 1000); };
  }, [open, previewUrl]);

  // Thème de la carte : proposé selon les préférences du visiteur, jamais imposé.
  useEffect(() => {
    if (!open || !view.music || !dock) return;
    const tm = setTimeout(() => dock.offerTheme({ ...view.music!, owner: view.title, accent: view.color }), 600);
    return () => clearTimeout(tm);
  }, [open, view.music, view.title, view.color, dock]);

  useEffect(() => {
    if (!open) return;
    const unlock = lockOverlay();
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); if (manual) setManual(null); else onClose(); }
      if (e.key === "Tab" && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], select")];
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => { unlock(); window.removeEventListener("keydown", onKey, true); previous?.focus?.(); };
  }, [open, onClose, manual]);

  if (!open || typeof document === "undefined") return <Toast />;

  const download = async () => {
    setBusy(true);
    try {
      const x = await fetchBond(url);
      setDone({ url, size: x.blob.size, ms: x.ms });
      const name = bondFileName({ id: view.id, people: view.people, name: view.title }, { format, res: r, type: t, faces: {} });
      const saved = await saveImage(x.blob, name);
      if (x.blob.type.startsWith("image/") && isIOS() && saved !== "shared" && saved !== "cancelled") setManual(URL.createObjectURL(x.blob));
      if (saved !== "cancelled") notify(saveMessage(saved, "Carte de relation"));
    } catch (e) {
      notify(e instanceof Error && !/^\d+$/.test(e.message) ? e.message : "Le fichier n'a pas pu être généré. Réessaie.");
    } finally {
      setBusy(false);
    }
  };

  const ratioClass = W > H ? "land" : W === H ? "square" : H / W > 1.6 ? "tall" : "port";
  const hasReal = withIds.some((p) => p.real), hasAnime = withIds.some((p) => p.anime);
  const modes: FaceMode[] = ["auto", "anime", ...(hasReal ? (["real", "both"] as const) : []), ...(withIds.length > 1 && hasReal && hasAnime ? (["mixte"] as const) : [])];
  const playing = !!view.music && !!dock?.isCurrent(view.music) && dock.playing;

  return (
    <>
      {createPortal(
        <div className="sh-back tone-dark" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <div ref={ref} className="sh-sheet ex-sheet kz-sheet" role="dialog" aria-modal="true" aria-labelledby="kz-title" style={{ "--gk-accent": view.color } as CSSProperties}>
            <div className="sh-head">
              <h2 id="kz-title"><small className="kz-kicker">{view.identityName}</small>{view.title}</h2>
              <button type="button" className="gk-icon-btn" onClick={onClose} aria-label="Fermer le studio"><X size={20} aria-hidden="true" /></button>
            </div>

            <div className={`ex-preview ex-preview--${ratioClass}`} aria-live="polite" aria-busy={preview.state === "loading"}>
              {preview.state === "ready" && <img src={preview.src} alt={`Aperçu de la carte ${view.identityName} : ${view.title}, ${COMPOSITION_INFO[comp].label.toLowerCase()}`} />}
              {preview.state === "loading" && <span className="gk-skel ex-skel" aria-label="Préparation de l'aperçu" />}
              {preview.state === "error" && <p className="gk-body">{preview.message}</p>}
            </div>

            <div className="ex-controls">
              <p className="kz-who">
                <span className="kz-kind">{view.kindLabel}</span>
                {view.people.map((p, i) => (
                  <span key={`${p.id ?? p.name}-${i}`}>
                    {i > 0 && <span aria-hidden="true"> · </span>}
                    {p.id != null ? <Link href={`/membres/${p.id}`} onClick={onClose}>Voir la fiche de {p.name}</Link> : <b title="Sans fiche publique">{p.name}</b>}
                  </span>
                ))}
              </p>
              {view.compositions.length > 1 && (
                <Group label="Composition" grid>
                  {view.compositions.map((c) => (
                    <button key={c} type="button" aria-pressed={comp === c} onClick={() => setComposition(c === view.composition ? null : c)}>
                      {COMPOSITION_INFO[c].label}{c === view.composition && <small>par défaut</small>}
                    </button>
                  ))}
                </Group>
              )}
              {comp === "animereel" && <p className="ex-hint">Cette composition montre toujours les portraits anime et réels.</p>}
              {comp !== "animereel" && modes.length > 1 && (
                <Group label="Portraits" grid>
                  {modes.map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{MODE_LABEL[m]}</button>)}
                </Group>
              )}
              {comp !== "animereel" && mode === "mixte" && (
                <div className="kz-mixte">
                  {withIds.map((p) => {
                    const k = String(p.id), cur = faces?.[k] ?? "anime";
                    return (
                      <Group key={k} label={p.name}>
                        {(["anime", "real", "both"] as const).map((f) => {
                          const ok = f === "anime" ? p.anime : f === "real" ? p.real : p.anime && p.real;
                          return <button key={f} type="button" aria-pressed={cur === f} disabled={!ok} title={ok ? undefined : "Image non disponible"} onClick={() => setPerMember((x) => ({ ...x, [k]: f }))}>{BOND_FACE_LABEL[f]}</button>;
                        })}
                      </Group>
                    );
                  })}
                </div>
              )}
              <Group label="Format" grid>
                {BOND_FORMATS.map((f) => {
                  const rf = f === "native" ? view.native : f;
                  const [fw, fh] = bondSize(rf, "hd");
                  return <button key={f} type="button" aria-pressed={format === f} onClick={() => setFormat(f)}>{BOND_FORMAT_LABEL[f]}<small>{fw} × {fh}</small></button>;
                })}
              </Group>
              <Group label="Résolution">
                {BOND_RES.map((x) => {
                  const ok = resList.includes(x);
                  return (
                    <button key={x} type="button" aria-pressed={r === x} disabled={!ok} title={ok ? undefined : "Indisponible pour ce format"} onClick={() => setRes(x)}>
                      {RES_LABEL[x]}<small>{ok ? bondSize(realFormat, x).join(" × ") : "indisponible"}</small>
                    </button>
                  );
                })}
              </Group>
              {format !== "a4" && (
                <Group label="Fichier">
                  {(["jpeg", "png", "pdf"] as const).map((x) => <button key={x} type="button" aria-pressed={type === x} onClick={() => setType(x)}>{TYPE_LABEL[x]}</button>)}
                </Group>
              )}
            </div>

            <div className="ex-facts" aria-live="polite">
              <p><strong>{W} × {H} px</strong> · {TYPE_LABEL[t]} · {t === "png" ? "sans perte" : t === "jpeg" ? "qualité 92" : "impression"}{done ? ` · ${formatBytes(done.size)}${done.ms ? `, rendu en ${(done.ms / 1000).toFixed(1).replace(".", ",")} s` : ""}` : ""}</p>
              {r !== "hd" && <p>Rendu natif en {RES_LABEL[r]} : la composition est dessinée directement à cette taille. Compte quelques secondes{r === "uhd" ? ", jusqu'à une quinzaine" : ""}.</p>}
              {preview.state === "ready" && preview.missing.map((w) => <p key={w} className="ex-warn">{w}</p>)}
            </div>

            <div className="ex-actions">
              <button type="button" className="gk-btn ex-go" onClick={download} aria-busy={busy} disabled={busy}>
                <Download size={17} aria-hidden="true" /> {busy ? `Rendu ${RES_LABEL[r]} en cours…` : `Télécharger en ${TYPE_LABEL[t]}`}
              </button>
              {view.music && dock && (
                <button type="button" className="gk-btn gk-btn--ghost" aria-pressed={playing} onClick={() => (playing ? dock.toggle() : dock.play([{ ...view.music!, owner: view.title, accent: view.color }], 0))}>
                  <Music2 size={17} aria-hidden="true" /> {playing ? "Mettre en pause le thème" : `Écouter le thème${view.music.title ? ` : ${view.music.title}` : ""}`}
                </button>
              )}
              {others.length > 0 && onOpen && (
                <div className="kz-others">
                  <span className="ex-label">Autres cartes</span>
                  <ul>
                    {others.slice(0, 8).map((o) => (
                      <li key={o.id}><button type="button" className="kz-other" style={{ "--k": o.color } as CSSProperties} onClick={() => onOpen(o)}><small>{o.identityName}</small>{o.title}</button></li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
          {manual && (
            <div className="ex-manual" role="dialog" aria-modal="true" aria-label="Enregistrer l'image">
              <img src={manual} alt={`Carte de relation : ${view.title}`} />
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
