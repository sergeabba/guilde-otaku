"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Tally } from "../../lib/awards/tally";
import type { Category, Nominee } from "../../lib/awards/types";
import { provisionalPodium } from "../../lib/awards/provisional-podium";
import "./provisional-posters.css";

const FORMATS = {
  post: [1080, 1350],
  square: [1080, 1080],
  story: [1080, 1920],
  landscape: [1920, 1080],
  large: [2160, 2700],
  a4: [2480, 3508],
} as const;

const LABELS = {
  post: "Publication",
  square: "Carré",
  story: "Story",
  landscape: "Paysage",
  large: "Grand",
  a4: "A4",
};

const METALS = ["#e8bc54", "#d3dbe6", "#c88758"];
const RANKS = ["OR", "ARGENT", "BRONZE"];

type Format = keyof typeof FORMATS;
type Face = "anime" | "real" | "both";
type Extension = "png" | "jpeg" | "pdf";

type Snapshot = {
  edition: { year: number };
  categories: { category: Category; tally: Tally }[];
  nominees: Nominee[];
};

type Entry = {
  name: string;
  votes: number;
  pct: number | null;
  images: string[];
};

type Poster = {
  id: number;
  title: string;
  year: number;
  simulation: boolean;
  ranks: { place: number; entries: Entry[] }[];
};

function imageUrl(x: unknown): string | null {
  if (typeof x !== "string" || !x.trim()) return null;
  if (/^(https:\/\/|\/(?!\/))/.test(x)) return x;
  return null;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const image = new Image();
    let done = false;
    const finish = (value: HTMLImageElement | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 6500);
    image.crossOrigin = "anonymous";
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = src;
  });
}

function cover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number, y: number, w: number, h: number
) {
  const scale = Math.max(
    w / image.naturalWidth,
    h / image.naturalHeight
  );
  const sw = w / scale;
  const sh = h / scale;

  ctx.drawImage(
    image,
    (image.naturalWidth - sw) / 2,
    (image.naturalHeight - sh) / 2,
    sw, sh, x, y, w, h
  );
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number, y: number, maxWidth: number,
  maxSize: number, color: string
) {
  let size = maxSize;
  do {
    ctx.font = `900 ${size}px Arial, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size *= 0.94;
  } while (size > 8);

  ctx.fillStyle = color;
  ctx.fillText(text, x, y, maxWidth);
}

async function renderPoster(
  poster: Poster,
  width: number,
  height: number,
  withVotes: boolean,
  withPct: boolean
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponible.");

  const u = Math.min(width, height) / 1080;
  const margin = width * 0.055;
  const inner = width - margin * 2;

  let missing = 0;

  ctx.fillStyle = "#0d0c13";
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createLinearGradient(0, 0, width, height);
  glow.addColorStop(0, "#27201c");
  glow.addColorStop(0.5, "#111019");
  glow.addColorStop(1, "#09090e");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#b18a43";
  ctx.lineWidth = 2 * u;
  ctx.strokeRect(
    margin / 2, margin / 2,
    width - margin, height - margin
  );

  ctx.fillStyle = "#dfb64f";
  ctx.fillRect(margin, height * 0.055, inner * 0.16, 7 * u);

  fitText(
    ctx, "GUILDE OTAKU",
    margin, height * 0.10, inner, 27 * u, "#e8bc54"
  );

  fitText(
    ctx, `AWARDS ${poster.year}`,
    margin, height * 0.16, inner, 65 * u, "#ffffff"
  );

  fitText(
    ctx, poster.title.toUpperCase(),
    margin, height * 0.215, inner, 38 * u, "#f3dfb1"
  );

  fitText(
    ctx,
    poster.simulation
      ? "SIMULATION — EXEMPLE FICTIF"
      : "PROVISOIRE — CONFIDENTIEL",
    margin, height * 0.255, inner, 20 * u, "#e8bc54"
  );

  const top = height * 0.285;
  const bottom = height * 0.91;
  const gap = 12 * u;
  const rowHeight = (bottom - top - gap * 2) / 3;

  const imageJobs = poster.ranks.map(async group => {
    const sources = [...new Set(
      group.entries.flatMap(e => e.images)
    )].slice(0, 4);

    const images = await Promise.all(sources.map(loadImage));
    missing += images.filter(x => !x).length;
    return images.filter(
      (x): x is HTMLImageElement => x !== null
    );
  });

  const imagesByRank = await Promise.all(imageJobs);

  for (let index = 0; index < 3; index++) {
    const place = index + 1;
    const group = poster.ranks.find(g => g.place === place);
    const groupIndex = poster.ranks.findIndex(g => g.place === place);
    const color = METALS[index];
    const y = top + index * (rowHeight + gap);

    ctx.fillStyle = place === 1 ? "#30271c" : "#1c1c27";
    ctx.fillRect(margin, y, inner, rowHeight);

    ctx.fillStyle = color;
    ctx.fillRect(margin, y, 6 * u, rowHeight);

    const images = groupIndex >= 0 ? imagesByRank[groupIndex] : [];
    const imageWidth = Math.min(inner * 0.34, rowHeight * 1.2);

    if (images.length) {
      const tileWidth = imageWidth / images.length;
      images.forEach((image, i) => {
        cover(
          ctx, image,
          margin + 6 * u + i * tileWidth,
          y, tileWidth, rowHeight
        );
      });
    }

    const x = margin + 18 * u + (images.length ? imageWidth : 0);
    const available = width - margin - x - 12 * u;

    fitText(
      ctx, `${place}  /  ${RANKS[index]}`,
      x, y + rowHeight * 0.20,
      available, 28 * u, color
    );

    const entries = group?.entries ?? [];

    if (!entries.length) {
      fitText(
        ctx, "Non attribué",
        x, y + rowHeight * 0.55,
        available, 32 * u, "#777783"
      );
      continue;
    }

    const step = rowHeight * 0.66 / entries.length;

    entries.forEach((entry, i) => {
      const lineY = y + rowHeight * 0.40 + i * step;

      const stats = [
        withVotes ? `${entry.votes} voix` : "",
        withPct && entry.pct !== null
          ? `${entry.pct.toFixed(1)} %`
          : "",
      ].filter(Boolean).join("  ·  ");

      fitText(
        ctx, entry.name,
        x, lineY, available,
        Math.min(40 * u, step * 0.67),
        "#ffffff"
      );

      if (stats) {
        fitText(
          ctx, stats,
          x, lineY + step * 0.32,
          available,
          Math.min(19 * u, step * 0.26),
          color
        );
      }
    });
  }

  fitText(
    ctx,
    poster.simulation
      ? "APERÇU DE DESIGN — AUCUN RÉSULTAT RÉEL"
      : "DOCUMENT PRIVÉ — RÉSULTATS NON DÉFINITIFS",
    margin, height * 0.955,
    inner, 18 * u, "#cdb27b"
  );

  return { canvas, missing };
}

function Preview({
  poster, format, votes, pct,
}: {
  poster: Poster;
  format: Format;
  votes: boolean;
  pct: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [warning, setWarning] = useState(false);
  const [ready, setReady] = useState(false);

  const [w, h] = FORMATS[format];

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    if (!("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "120px" });

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;

    let cancelled = false;
    setReady(false);
    setWarning(false);

    const scale = Math.min(1, 440 / w);

    renderPoster(
      poster,
      Math.round(w * scale),
      Math.round(h * scale),
      votes, pct
    ).then(({ canvas, missing }) => {
      if (cancelled || !ref.current) return;
      ref.current.width = canvas.width;
      ref.current.height = canvas.height;
      ref.current.getContext("2d")?.drawImage(canvas, 0, 0);
      setWarning(missing > 0);
      setReady(true);
    }).catch(() => {
      if (!cancelled) {
        setWarning(true);
        setReady(true);
      }
    });

    return () => { cancelled = true; };
  }, [poster, visible, w, h, votes, pct]);

  return (
    <div>
      <div className="ap-preview" style={{ aspectRatio: `${w}/${h}` }}>
        <canvas ref={ref} aria-label={`Affiche : ${poster.title}`} />
        {!ready && <span>Génération de l’aperçu…</span>}
      </div>
      {warning && <small>Certains portraits sont indisponibles.</small>}
    </div>
  );
}

function toBlob(canvas: HTMLCanvasElement, format: "png" | "jpeg") {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error("Export impossible.")),
      `image/${format}`,
      0.93
    );
  });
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

export default function ProvisionalPosters({
  snapshot, members,
}: {
  snapshot: unknown;
  members: unknown;
}) {
  const data = snapshot as Snapshot | null;

  const [revealed, setRevealed] = useState(false);
  const [simulation, setSimulation] = useState(false);
  const [format, setFormat] = useState<Format>("post");
  const [face, setFace] = useState<Face>("anime");
  const [extension, setExtension] = useState<Extension>("png");
  const [votes, setVotes] = useState(false);
  const [pct, setPct] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const posters = useMemo<Poster[]>(() => {
    if (!revealed || !data || !Array.isArray(data.categories)) return [];

    const directory = new Map<number, Record<string, unknown>>();

    if (Array.isArray(members)) {
      for (const member of members) {
        directory.set(Number(member.id), member);
      }
    }

    const nominees = new Map(
      (data.nominees ?? []).map(n => [n.id, n])
    );

    function portraits(ids: number[], fallback: unknown) {
      const sources: string[] = [];

      for (const id of ids) {
        const m = directory.get(id);
        if (!m) continue;

        const anime = imageUrl(m.animeChar) ?? imageUrl(m.anime);
        const real = imageUrl(m.photo) ?? imageUrl(m.real);

        const selected = face === "both"
          ? [anime, real]
          : face === "real"
            ? [real ?? anime]
            : [anime ?? real];

        for (const source of selected) {
          if (source) sources.push(source);
        }
      }

      const fallbackImage = imageUrl(fallback);
      if (!sources.length && fallbackImage) sources.push(fallbackImage);

      return [...new Set(sources)];
    }

    return data.categories.filter(({ category }) =>
      !category.config?.honorary && category.kind !== "free"
    ).map(({ category, tally }) => ({
      id: category.id,
      title: category.title,
      year: data.edition.year,
      simulation,
      ranks: simulation
        ? [
            { place: 1, entries: [{ name: "Candidat fictif A", votes: 45, pct: 56.3, images: [] }] },
            { place: 2, entries: [{ name: "Candidat fictif B", votes: 25, pct: 31.3, images: [] }] },
            { place: 3, entries: [{ name: "Candidat fictif C", votes: 10, pct: 12.5, images: [] }] },
          ]
        : provisionalPodium(tally).map(group => ({
            place: group.place,
            entries: group.rows.map(row => {
              const ids = row.key.startsWith("n:")
                ? [Number(row.key.slice(2))]
                : row.key.startsWith("p:")
                  ? row.key.slice(2).split("-").map(Number)
                  : [];

              const selected = ids.flatMap(id => {
                const n = nominees.get(id);
                return n ? [n] : [];
              });

              return {
                name: row.label,
                votes: Number(row.votes) || 0,
                pct: typeof row.pct === "number" ? row.pct : null,
                images: portraits(
                  selected.flatMap(n => n.memberIds),
                  row.imageUrl ?? selected[0]?.imageUrl
                ),
              };
            }),
          })),
    }));
  }, [data, members, face, revealed, simulation]);

  async function makeFile(poster: Poster) {
    const [w, h] = FORMATS[format];
    const { canvas, missing } = await renderPoster(
      poster, w, h, votes, pct
    );

    let blob: Blob;

    if (extension === "pdf") {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({
        orientation: w > h ? "landscape" : "portrait",
        unit: "px",
        format: [w, h],
        hotfixes: ["px_scaling"],
      });
      doc.addImage(canvas.toDataURL("image/jpeg", 0.93), "JPEG", 0, 0, w, h);
      blob = doc.output("blob");
    } else {
      blob = await toBlob(canvas, extension);
    }

    canvas.width = 1;
    canvas.height = 1;

    return { blob, missing };
  }

  function filename(poster: Poster) {
    const slug = poster.title.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase();

    return `${poster.simulation ? "simulation" : "confidentiel"}-${poster.year}-${poster.id}-${slug}.${extension}`;
  }

  async function exportOne(poster: Poster) {
    if (busy) return;
    setBusy(true);
    setMessage("Génération de l’affiche HD…");

    try {
      const { blob, missing } = await makeFile(poster);
      download(blob, filename(poster));
      setMessage(missing
        ? "Affiche téléchargée. Certains portraits n’ont pas pu être intégrés."
        : "Affiche téléchargée.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Échec de l’export.");
    } finally {
      setBusy(false);
    }
  }

  async function exportAll() {
    if (busy) return;

    const eligible = posters.filter(p => p.ranks.length);
    if (!eligible.length) return;

    setBusy(true);

    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      let missing = 0;

      for (let i = 0; i < eligible.length; i++) {
        setMessage(`Génération ${i + 1}/${eligible.length}…`);
        const file = await makeFile(eligible[i]);
        missing += file.missing;
        zip.file(filename(eligible[i]), file.blob);
      }

      setMessage("Création de l’archive ZIP…");

      const archive = await zip.generateAsync({
        type: "blob",
        compression: "STORE",
      });

      download(
        archive,
        `${simulation ? "simulation" : "confidentiel"}-awards-${data?.edition.year ?? 2026}.zip`
      );

      setMessage(missing
        ? "ZIP téléchargé. Certains portraits sont indisponibles."
        : "Toutes les affiches ont été téléchargées.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Échec du ZIP.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ap-studio">
      <header>
        <h2>Studio des affiches provisoires</h2>
        <p>Résultats privés, non définitifs. Aucun résultat n’est publié.</p>
      </header>

      <div className="ap-toolbar">
        <button
          type="button"
          className="ap-primary"
          disabled={busy}
          onClick={() => setRevealed(v => !v)}
        >
          {revealed ? "Masquer les affiches" : "Afficher les affiches provisoires"}
        </button>

        <button type="button" disabled={busy} onClick={() => {
          setSimulation(v => !v);
          setRevealed(true);
        }}>
          {simulation ? "Revenir aux résultats provisoires" : "Mode simulation"}
        </button>
      </div>

      {revealed && (
        <>
          <div className="ap-toolbar">
            <label>
              Format
              <select value={format} disabled={busy}
                onChange={e => setFormat(e.target.value as Format)}>
                {(Object.keys(FORMATS) as Format[]).map(k => (
                  <option key={k} value={k}>
                    {LABELS[k]} — {FORMATS[k].join(" × ")}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Portraits
              <select value={face} disabled={busy}
                onChange={e => setFace(e.target.value as Face)}>
                <option value="anime">Anime</option>
                <option value="real">Réel</option>
                <option value="both">Les deux</option>
              </select>
            </label>

            <label>
              Export
              <select value={extension} disabled={busy}
                onChange={e => setExtension(e.target.value as Extension)}>
                <option value="png">PNG</option>
                <option value="jpeg">JPEG</option>
                <option value="pdf">PDF</option>
              </select>
            </label>

            <label className="ap-check">
              <input type="checkbox" checked={votes} disabled={busy}
                onChange={e => setVotes(e.target.checked)} />
              Afficher les voix
            </label>

            <label className="ap-check">
              <input type="checkbox" checked={pct} disabled={busy}
                onChange={e => setPct(e.target.checked)} />
              Afficher les pourcentages
            </label>

            <button type="button" disabled={busy || !posters.some(p => p.ranks.length)}
              onClick={() => void exportAll()}>
              Télécharger tout en ZIP
            </button>
          </div>

          {simulation && (
            <p className="ap-notice">
              SIMULATION — Toutes les valeurs sont fictives.
            </p>
          )}

          {message && <p role="status" className="ap-notice">{message}</p>}

          <div className="ap-grid">
            {posters.map(poster => (
              <article key={poster.id} className="ap-card">
                {poster.ranks.length ? (
                  <Preview poster={poster} format={format} votes={votes} pct={pct} />
                ) : (
                  <div className="ap-empty">Aucun classement disponible</div>
                )}

                <h3>{poster.title}</h3>

                <button
                  type="button"
                  disabled={busy || !poster.ranks.length}
                  onClick={() => void exportOne(poster)}
                >
                  Télécharger l’affiche HD
                </button>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
