"use client";
// Studio des affiches provisoires et simulation. Tout est dessiné dans le navigateur à partir du
// décompte déjà chargé : aucune requête serveur de rendu, rien n'est publié ni enregistré.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Member } from "../../data/members";
import { COMPOSITIONS, COMPOSITION_LABELS, FORMATS, FORMAT_LABELS, STYLES, STYLE_LABELS, posterFilename, type Composition, type FormatKey, type PosterModel, type StyleChoice } from "../../lib/awards/studio/model";
import { provisionalPosters, simulationPosters, type Face, type Snapshot, type StudioPoster } from "../../lib/awards/studio/provisional";
import { queued, renderToCanvas } from "../../lib/awards/studio/canvas";
import "./provisional-posters.css";

type Extension = "png" | "jpeg" | "pdf";

function Preview({ model, format, onZoom }: { model: PosterModel; format: FormatKey; onZoom: () => void }) {
  const box = useRef<HTMLButtonElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [state, setState] = useState<"wait" | "ok" | "missing" | "error">("wait");
  const [w, h] = FORMATS[format];

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "200px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    queued(async () => {
      if (cancelled) return;
      const { canvas, missing } = await renderToCanvas(model, format, w >= h ? 960 : 600);
      if (cancelled || !ref.current) return;
      ref.current.width = canvas.width;
      ref.current.height = canvas.height;
      ref.current.getContext("2d")?.drawImage(canvas, 0, 0);
      canvas.width = canvas.height = 1;
      setState(missing ? "missing" : "ok");
    }).catch(() => { if (!cancelled) setState("error"); });
    return () => { cancelled = true; };
  }, [model, visible, format, w, h]);

  return (
    <figure className="ap-figure">
      <button ref={box} type="button" className="ap-preview" style={{ aspectRatio: `${w}/${h}` }} onClick={onZoom} aria-label={`Agrandir l’affiche ${COMPOSITION_LABELS[model.composition]} : ${model.category}`}>
        <canvas ref={ref} aria-hidden="true" />
        {state === "wait" && <span>Génération de l’aperçu…</span>}
        {state === "error" && <span>Aperçu impossible.</span>}
      </button>
      <figcaption>{COMPOSITION_LABELS[model.composition]}{state === "missing" ? " · image indisponible" : ""}</figcaption>
    </figure>
  );
}

function Zoom({ model, format, close }: { model: PosterModel; format: FormatKey; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const [full, setFull] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    let cancelled = false;
    queued(() => renderToCanvas(model, format, Math.min(FORMATS[format][0], 1600))).then(({ canvas }) => {
      if (cancelled || !ref.current) return;
      ref.current.width = canvas.width;
      ref.current.height = canvas.height;
      ref.current.getContext("2d")?.drawImage(canvas, 0, 0);
      canvas.width = canvas.height = 1;
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [model, format]);
  return (
    <dialog ref={dialog} className={`ap-zoom${full ? " is-full" : ""}`} onClose={close} aria-label={`Aperçu : ${model.category}`}>
      <div className="ap-zoom-bar">
        <button type="button" onClick={() => setFull((v) => !v)} aria-pressed={full}>{full ? "Ajuster à l’écran" : "Taille réelle"}</button>
        <button type="button" onClick={() => dialog.current?.close()}>Fermer</button>
      </div>
      <div className="ap-zoom-stage"><canvas ref={ref} role="img" aria-label={`Affiche : ${model.category}`} /></div>
    </dialog>
  );
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

async function makeFile(model: PosterModel, format: FormatKey, ext: Extension) {
  const { canvas, missing } = await queued(() => renderToCanvas(model, format));
  const { width: w, height: h } = canvas;
  let blob: Blob;
  if (ext === "pdf") {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ orientation: w > h ? "landscape" : "portrait", unit: "px", format: [w, h], hotfixes: ["px_scaling"] });
    doc.addImage(canvas.toDataURL("image/jpeg", 0.93), "JPEG", 0, 0, w, h);
    blob = doc.output("blob");
  } else {
    blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export impossible."))), `image/${ext}`, 0.94));
  }
  canvas.width = canvas.height = 1;
  return { blob, missing };
}

export default function ProvisionalPosters({ snapshot, members }: { snapshot: unknown; members: Member[] }) {
  const data = snapshot as Snapshot | null;
  const [revealed, setRevealed] = useState(false);
  const [simulation, setSimulation] = useState(false);
  const [composition, setComposition] = useState<Composition>("winner");
  const [compare, setCompare] = useState(false);
  const [format, setFormat] = useState<FormatKey>("post");
  const [face, setFace] = useState<Face>("anime");
  const [style, setStyle] = useState<StyleChoice>("auto");
  const [extension, setExtension] = useState<Extension>("png");
  const [votes, setVotes] = useState(false);
  const [pct, setPct] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [zoom, setZoom] = useState<PosterModel | null>(null);

  // Les deux compositions partent du même classement : comparer ne recharge rien.
  const [winners, podiums] = useMemo<[StudioPoster[], StudioPoster[]]>(() => {
    if (!revealed || !data || !Array.isArray(data.categories)) return [[], []];
    const build = (c: Composition) => {
      const o = { composition: c, style, face, votes, pct };
      return simulation ? simulationPosters(data, o) : provisionalPosters(data, members, o);
    };
    return [build("winner"), build("podium")];
  }, [data, members, revealed, simulation, style, face, votes, pct]);
  const posters = composition === "winner" ? winners : podiums;
  const ready = posters.filter((p) => p.model);

  async function exportOne(p: StudioPoster) {
    if (busy || !p.model) return;
    setBusy(true);
    setMessage("Génération de l’affiche HD…");
    try {
      const { blob, missing } = await makeFile(p.model, format, extension);
      download(blob, posterFilename(p.model, p.id, format, extension));
      setMessage(missing ? "Affiche téléchargée. Certaines images n’ont pas pu être intégrées." : "Affiche téléchargée.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Échec de l’export.");
    } finally {
      setBusy(false);
    }
  }

  async function exportAll() {
    if (busy || !ready.length) return;
    setBusy(true);
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      let missing = 0;
      for (let i = 0; i < ready.length; i++) {
        setMessage(`Génération ${i + 1}/${ready.length}…`);
        const p = ready[i];
        const file = await makeFile(p.model!, format, extension);
        missing += file.missing;
        zip.file(posterFilename(p.model!, p.id, format, extension), file.blob);
      }
      setMessage("Création de l’archive ZIP…");
      const archive = await zip.generateAsync({ type: "blob", compression: "STORE" });
      download(archive, `${simulation ? "simulation" : "confidentiel"}-awards-${data?.edition.year ?? ""}-${composition === "podium" ? "podium" : "vainqueur"}-${style}-${format}.zip`);
      setMessage(missing ? "ZIP téléchargé. Certaines images sont indisponibles." : "Toutes les affiches ont été téléchargées.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Échec du ZIP.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ap-studio" aria-labelledby="ap-title">
      <header>
        <h2 id="ap-title">Studio des affiches provisoires</h2>
        <p>Résultats privés, non définitifs. Aucun résultat n’est publié ni enregistré.</p>
      </header>

      <div className="ap-toolbar">
        <button type="button" className="ap-primary" disabled={busy} onClick={() => setRevealed((v) => !v)} aria-pressed={revealed}>
          {revealed ? "Masquer les affiches" : "Afficher les affiches provisoires"}
        </button>
        <button type="button" disabled={busy} aria-pressed={simulation} onClick={() => { setSimulation((v) => !v); setRevealed(true); }}>
          {simulation ? "Revenir aux résultats provisoires" : "Mode simulation"}
        </button>
      </div>

      {revealed && (
        <>
          <div className="ap-toolbar">
            <div className="ap-segment" role="group" aria-label="Composition">
              {COMPOSITIONS.map((c) => <button key={c} type="button" disabled={busy} aria-pressed={composition === c} onClick={() => setComposition(c)}>{COMPOSITION_LABELS[c]}</button>)}
            </div>
            <label className="ap-check">
              <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} />
              Comparer les deux
            </label>
            <label>
              Direction artistique
              <select value={style} disabled={busy} onChange={(e) => setStyle(e.target.value as StyleChoice)}>
                <option value="auto">Automatique selon la catégorie</option>
                {STYLES.map((s) => <option key={s} value={s}>{STYLE_LABELS[s]}</option>)}
              </select>
            </label>
            <label>
              Format
              <select value={format} disabled={busy} onChange={(e) => setFormat(e.target.value as FormatKey)}>
                {(Object.keys(FORMATS) as FormatKey[]).map((k) => <option key={k} value={k}>{FORMAT_LABELS[k]} : {FORMATS[k].join(" × ")}</option>)}
              </select>
            </label>
            <label>
              Portraits
              <select value={face} disabled={busy} onChange={(e) => setFace(e.target.value as Face)}>
                <option value="anime">Anime</option>
                <option value="real">Réel</option>
                <option value="both">Les deux</option>
              </select>
            </label>
            <label>
              Export
              <select value={extension} disabled={busy} onChange={(e) => setExtension(e.target.value as Extension)}>
                <option value="png">PNG</option>
                <option value="jpeg">JPEG</option>
                <option value="pdf">PDF</option>
              </select>
            </label>
            <label className="ap-check">
              <input type="checkbox" checked={votes} disabled={busy} onChange={(e) => setVotes(e.target.checked)} />
              Afficher les voix
            </label>
            <label className="ap-check">
              <input type="checkbox" checked={pct} disabled={busy} onChange={(e) => setPct(e.target.checked)} />
              Afficher les pourcentages
            </label>
            <button type="button" disabled={busy || !ready.length} onClick={() => void exportAll()}>Télécharger tout en ZIP</button>
          </div>

          {simulation && <p className="ap-notice">SIMULATION : toutes les valeurs sont fictives.</p>}
          {message && <p role="status" className="ap-notice">{message}</p>}

          <div className={`ap-grid${compare ? " is-compare" : ""}`}>
            {posters.map((p, i) => {
              const other = compare ? (composition === "winner" ? podiums : winners)[i] : null;
              return (
                <article key={p.id} className="ap-card">
                  <h3>{p.title}</h3>
                  {p.model ? (
                    <div className="ap-pair">
                      <Preview key={`${composition}-${format}`} model={p.model} format={format} onZoom={() => setZoom(p.model)} />
                      {other?.model && (other.model.composition !== p.model.composition
                        ? <Preview key={`other-${format}`} model={other.model} format={format} onZoom={() => setZoom(other.model)} />
                        : <p className="ap-empty">Une seule place attribuée : pas de podium.</p>)}
                    </div>
                  ) : <div className="ap-empty">Aucun classement disponible</div>}
                  {p.model && composition === "podium" && p.model.composition === "winner" && <p className="ap-hint">Une seule place attribuée : affiche Vainqueur.</p>}
                  <button type="button" disabled={busy || !p.model} onClick={() => void exportOne(p)}>Télécharger l’affiche HD</button>
                </article>
              );
            })}
          </div>
          {zoom && <Zoom model={zoom} format={format} close={() => setZoom(null)} />}
        </>
      )}
    </section>
  );
}
