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

type PosterStyle = "prestige" | "manga" | "cinematic" | "duo";
type StyleChoice = "auto" | PosterStyle;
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
  style: PosterStyle;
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


const THEMES = {
  prestige: {
    bg: "#100f12",
    secondary: "#282319",
    accent: "#d9b66a",
    paper: "#f4eedf",
    ink: "#141211",
    panel: "#24211e",
    muted: "#a5977d",
  },
  manga: {
    bg: "#eae3d2",
    secondary: "#d7332b",
    accent: "#d7332b",
    paper: "#fff9e9",
    ink: "#161519",
    panel: "#1c1a20",
    muted: "#eadbc9",
  },
  cinematic: {
    bg: "#080d17",
    secondary: "#17283b",
    accent: "#d5b77a",
    paper: "#eef2f6",
    ink: "#0a101a",
    panel: "#182130",
    muted: "#a4b4c7",
  },
  duo: {
    bg: "#171219",
    secondary: "#622c3d",
    accent: "#e2ba72",
    paper: "#fff0e3",
    ink: "#171219",
    panel: "#30212d",
    muted: "#d6b7bf",
  },
} as const;

function autoPosterStyle(title: string): PosterStyle {
  const t = title.toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (/ballon d'or|homme de|femme de|admin|jaize|recrue/.test(t))
    return "prestige";

  if (/duo|couple|groupe/.test(t))
    return "duo";

  if (/anime|manga|oeuvre|recommandation/.test(t))
    return "cinematic";

  return "manga";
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

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas indisponible.");
  const ctx: CanvasRenderingContext2D = context;

  const theme = THEMES[poster.style];
  const unit = Math.min(width, height) / 1080;
  const landscape = width > height * 1.2;
  const tall = height > width * 1.5;
  const margin = 48 * unit;
  const inner = width - margin * 2;
  const gap = 17 * unit;

  let missing = 0;

  const computed = getComputedStyle(document.documentElement);

  function family(name: string, fallback: string) {
    const value = computed.getPropertyValue(name).trim();
    return value && !value.includes("var(") ? value : fallback;
  }

  const display = family(
    "--gk-font-display",
    'Impact, "Arial Black", Arial, sans-serif'
  );

  const ui = family(
    "--gk-font-ui",
    '"Arial Narrow", Arial, sans-serif'
  );

  await Promise.race([
    document.fonts.ready,
    new Promise(resolve => setTimeout(resolve, 350)),
  ]);

  function rect(
    x: number, y: number, w: number, h: number,
    color: string
  ) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function line(
    x1: number, y1: number,
    x2: number, y2: number,
    color: string, size = 1
  ) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = size * unit;
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function text(
    value: string,
    x: number, y: number,
    maxWidth: number,
    size: number,
    color: string,
    font = ui,
    weight = 800,
    align: CanvasTextAlign = "left"
  ) {
    if (!value || maxWidth <= 0 || size <= 0) return;

    let px = size;

    do {
      ctx.font = `${weight} ${px}px ${font}`;
      if (ctx.measureText(value).width <= maxWidth) break;
      px *= 0.94;
    } while (px > 3);

    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, maxWidth);
  }

  function polygon(
    points: [number, number][],
    fill: string
  ) {
    ctx.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  rect(0, 0, width, height, theme.bg);

  // Composition graphique distincte pour chaque univers.

  if (poster.style === "prestige") {
    ctx.save();
    ctx.globalAlpha = 0.15;

    for (let k = 1; k <= 9; k++) {
      ctx.beginPath();
      ctx.arc(width * 0.78, height * 0.15, k * 85 * unit, 0, Math.PI * 2);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = unit;
      ctx.stroke();
    }

    ctx.restore();

    line(margin * 0.5, margin, margin * 0.5, height - margin, theme.accent);
    line(width - margin * 0.5, margin, width - margin * 0.5, height - margin, theme.accent);
  }

  if (poster.style === "manga") {
    polygon([
      [width * 0.70, 0],
      [width, 0],
      [width, height * 0.65],
      [width * 0.35, height],
    ], theme.accent);

    ctx.save();
    ctx.globalAlpha = 0.15;
    for (let i = -12; i < 28; i++) {
      line(i * 64 * unit, 0, i * 64 * unit + width, height, theme.ink, 2);
    }
    ctx.restore();
  }

  if (poster.style === "cinematic") {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#1d344d");
    gradient.addColorStop(0.55, "#0c1421");
    gradient.addColorStop(1, "#080b12");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    for (let y = margin; y < height - margin; y += 30 * unit) {
      rect(12 * unit, y, 10 * unit, 16 * unit, "#344153");
      rect(width - 22 * unit, y, 10 * unit, 16 * unit, "#344153");
    }
  }

  if (poster.style === "duo") {
    polygon([
      [0, 0],
      [width, 0],
      [width * 0.28, height],
      [0, height],
    ], "#38222f");

    polygon([
      [width, 0],
      [width, height],
      [width * 0.48, height],
    ], "#20333a");

    line(0, height * 0.83, width, height * 0.17, theme.accent, 2);
  }

  // Logotype : équilibre entre identité manga et cérémonie.

  const darkHeader = poster.style === "manga";
  const headerInk = darkHeader ? theme.ink : theme.paper;
  const headerAccent = darkHeader ? theme.ink : theme.accent;

  const headerTop = margin * 0.8;

  text(
    "G U I L D E   O T A K U",
    margin, headerTop + 13 * unit,
    inner * 0.7, 22 * unit, headerAccent
  );

  const awardSize = landscape ? 100 * unit : 112 * unit;

  text(
    "AWARDS",
    margin, headerTop + 68 * unit,
    inner * 0.73, awardSize, headerInk, display, 800
  );

  const yearW = 175 * unit;
  const yearH = 55 * unit;

  rect(
    width - margin - yearW,
    headerTop + 38 * unit,
    yearW, yearH, theme.accent
  );

  text(
    String(poster.year),
    width - margin - yearW / 2,
    headerTop + 65 * unit,
    yearW * 0.85, 37 * unit,
    poster.style === "manga" ? "#fff8ec" : theme.ink,
    display, 800, "center"
  );

  const titleY = headerTop + 139 * unit;

  text(
    poster.title.toUpperCase(),
    margin, titleY,
    inner, landscape ? 44 * unit : 49 * unit,
    headerInk, display
  );

  line(
    margin, titleY + 31 * unit,
    width - margin, titleY + 31 * unit,
    theme.accent, 2
  );

  // Charger les portraits une seule fois par affiche.
  const imageMap = new Map<string, HTMLImageElement | null>();

  const sources = [...new Set(
    poster.ranks.flatMap(group =>
      group.entries.slice(0, 12).flatMap(entry =>
        entry.images.slice(0, 2)
      )
    )
  )];

  await Promise.all(sources.map(async source => {
    const image = await loadImage(source);
    imageMap.set(source, image);
    if (!image) missing++;
  }));

  const start = titleY + 48 * unit;
  const footerHeight = 60 * unit;
  const availableHeight = height - margin - footerHeight - start;

  function drawPanel(
    place: number,
    x: number, y: number,
    w: number, h: number
  ) {
    const group = poster.ranks.find(r => r.place === place);
    const entries = group?.entries ?? [];
    const metal = METALS[place - 1];
    const major = place === 1;

    ctx.save();

    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    rect(x, y, w, h, theme.panel);

    const headH = Math.min(
      h * 0.20,
      (major ? 55 : 45) * unit
    );

    rect(x, y, w, headH, metal);

    text(
      `0${place} / ${RANKS[place - 1]}`,
      x + 15 * unit,
      y + headH / 2,
      w - 30 * unit,
      Math.min(headH * 0.64, 33 * unit),
      "#17151a", display
    );

    const bx = x + 4 * unit;
    const by = y + headH;
    const bw = w - 8 * unit;
    const bh = h - headH - 4 * unit;

    if (!entries.length) {
      text(
        "NON ATTRIBUÉ",
        x + w / 2,
        by + bh / 2,
        w * 0.85,
        30 * unit, theme.muted, ui, 700, "center"
      );

      ctx.restore();
      return;
    }

    // Les ex aequo gardent leur véritable place.
    // Aucun nom n'est remplacé ni retiré du classement.

    const count = entries.length;

    const columns = count === 1
      ? 1
      : Math.min(
          count,
          Math.max(2, Math.ceil(Math.sqrt(count * bw / bh)))
        );

    const rows = Math.ceil(count / columns);
    const tileGap = 3 * unit;
    const tw = (bw - (columns - 1) * tileGap) / columns;
    const th = (bh - (rows - 1) * tileGap) / rows;

    entries.forEach((entry, index) => {
      const tx = bx + (index % columns) * (tw + tileGap);
      const ty = by + Math.floor(index / columns) * (th + tileGap);

      ctx.save();
      ctx.beginPath();
      ctx.rect(tx, ty, tw, th);
      ctx.clip();

      rect(tx, ty, tw, th, theme.secondary);

      const stats = [
        withVotes ? `${entry.votes} voix` : "",
        withPct && entry.pct !== null
          ? `${entry.pct.toFixed(1)} %`
          : "",
      ].filter(Boolean).join("  ·  ");

      const captionHeight = Math.min(
        th * 0.48,
        (major ? 112 : 86) * unit
      );

      const portraitHeight = th - captionHeight;

      const images = entry.images
        .slice(0, 2)
        .map(src => imageMap.get(src))
        .filter((img): img is HTMLImageElement => Boolean(img));

      if (images.length && portraitHeight > 25 * unit) {
        const iw = tw / images.length;

        images.forEach((image, order) => {
          cover(
            ctx, image,
            tx + order * iw,
            ty, iw, portraitHeight
          );

          if (order > 0) {
            line(
              tx + order * iw, ty,
              tx + order * iw, ty + portraitHeight,
              metal, 2
            );
          }
        });
      } else {
        // Substitut typographique si aucun portrait n'existe,
        // notamment pour les expressions et les simulations.

        const initials = entry.name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map(word => word[0] ?? "")
          .join("")
          .toUpperCase();

        ctx.save();
        ctx.globalAlpha = 0.19;

        for (let k = 0; k < 6; k++) {
          line(
            tx, ty + k * portraitHeight / 6,
            tx + tw, ty + portraitHeight,
            metal, 1
          );
        }

        ctx.restore();

        text(
          initials,
          tx + tw / 2,
          ty + portraitHeight / 2,
          tw * 0.78,
          Math.min(portraitHeight * 0.70, tw * 0.55),
          metal, display, 900, "center"
        );
      }

      // Nom et statistiques sur un cartouche éditorial lisible.

      const cy = ty + portraitHeight;

      rect(tx, cy, tw, captionHeight, "#111116");
      rect(tx, cy, 4 * unit, captionHeight, metal);

      text(
        entry.name.toUpperCase(),
        tx + 12 * unit,
        cy + captionHeight * (stats ? 0.35 : 0.50),
        tw - 24 * unit,
        Math.min(
          major ? 52 * unit : 35 * unit,
          captionHeight * (stats ? 0.38 : 0.56)
        ),
        "#fff7e8", display
      );

      if (stats) {
        text(
          stats,
          tx + 12 * unit,
          cy + captionHeight * 0.74,
          tw - 24 * unit,
          Math.min(23 * unit, captionHeight * 0.24),
          metal, ui
        );
      }

      ctx.restore();
    });

    ctx.strokeStyle = metal;
    ctx.lineWidth = 2 * unit;
    ctx.strokeRect(x, y, w, h);

    ctx.restore();
  }

  // Véritables compositions adaptatives.
  // Paysage : champion à gauche, poursuivants à droite.
  // Story : podium vertical.
  // Publication et carré : premier dominant et deux suivants.

  if (landscape) {
    const left = (inner - gap) * 0.61;
    const right = inner - left - gap;
    const half = (availableHeight - gap) / 2;

    drawPanel(1, margin, start, left, availableHeight);
    drawPanel(2, margin + left + gap, start, right, half);
    drawPanel(3, margin + left + gap, start + half + gap, right, half);

  } else if (tall) {
    const hero = availableHeight * 0.55;
    const remaining = availableHeight - hero - gap * 2;
    const half = remaining / 2;

    drawPanel(1, margin, start, inner, hero);
    drawPanel(2, margin, start + hero + gap, inner, half);
    drawPanel(3, margin, start + hero + half + gap * 2, inner, half);

  } else {
    const hero = availableHeight * 0.58;
    const half = (inner - gap) / 2;
    const remaining = availableHeight - hero - gap;

    drawPanel(1, margin, start, inner, hero);
    drawPanel(2, margin, start + hero + gap, half, remaining);
    drawPanel(3, margin + half + gap, start + hero + gap, half, remaining);
  }

  const footerY = height - margin - 18 * unit;

  line(
    margin, footerY - 25 * unit,
    width - margin, footerY - 25 * unit,
    headerAccent
  );

  text(
    poster.simulation
      ? "SIMULATION — AUCUN RÉSULTAT RÉEL"
      : "PROVISOIRE — CONFIDENTIEL",
    margin,
    footerY,
    inner,
    20 * unit,
    headerInk,
    ui,
    800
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
  const [expanded, setExpanded] = useState(false);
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

    const scale = Math.min(1, (expanded ? 900 : 600) / w);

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
  }, [poster, visible, w, h, votes, pct, expanded]);

  return (
    <div>
      <div className={`ap-preview${expanded ? " is-expanded" : ""}`} style={{ aspectRatio: `${w}/${h}` }}>
        <canvas ref={ref} aria-label={`Affiche : ${poster.title}`} />
        {!ready && <span>Génération de l’aperçu…</span>}
      </div>
      <button type="button" className="ap-enlarge"
        onClick={() => setExpanded(v => !v)}>
        {expanded ? "Réduire l’aperçu" : "Agrandir l’affiche"}
      </button>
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
  const [styleChoice, setStyleChoice] = useState<StyleChoice>("auto");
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
      style: styleChoice === "auto"
        ? autoPosterStyle(category.title)
        : styleChoice,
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
  }, [data, members, face, revealed, simulation, styleChoice]);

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
              Direction artistique
              <select value={styleChoice} disabled={busy}
                onChange={e => setStyleChoice(e.target.value as StyleChoice)}>
                <option value="auto">Automatique selon la catégorie</option>
                <option value="prestige">Prestige — Or et noir</option>
                <option value="manga">Manga Impact — Rouge et ivoire</option>
                <option value="cinematic">Cinematic — Festival</option>
                <option value="duo">Duo — Portraits croisés</option>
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
