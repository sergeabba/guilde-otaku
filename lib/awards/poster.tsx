// Affiches des Awards (nommé ou lauréat) en publication 1080 × 1350, story 1080 × 1920 et
// paysage 1920 × 1080. Construites UNIQUEMENT à partir de la projection publique : un lauréat
// n'a d'affiche qu'une fois publié, et aucune affiche ne porte de décompte (sauf pourcentage
// explicitement publié par le propriétaire).
import type { ReactElement } from "react";
import { cover, decoded, parseFocus } from "./assets";
import { buildModel, resolveStyle, winnerKicker, type Composition, type Entry, type Media, type Place, type PosterModel, type StyleChoice } from "./studio/model";
import { renderModel } from "./studio/server";
import { renderPng } from "./render";
import { joinNames } from "./engine";
import type { PublicAwards, PublicCategory, PublicMember, PublicNominee } from "./public";
import { editionInk, sealColors, sealSvg } from "./seal";

if (typeof window !== "undefined") throw new Error("Réservé au serveur.");

/** Taille du fichier livré. */
export const POSTER_FORMATS = { post: [1080, 1350], story: [1080, 1920], wall: [1920, 1080], square: [1080, 1080], xl: [2160, 2700], a4: [2480, 3508] } as const;
export type PosterFormat = keyof typeof POSTER_FORMATS;
/** Formats ouverts aux affiches publiques (les grands formats restent réservés au propriétaire). */
export const PUBLIC_POSTER_FORMATS: readonly PosterFormat[] = ["post", "story", "wall", "square"];
/** Mise en page (pixels de composition) et facteur de rendu natif : 2160×2700 et A4 sont
 *  composés en 1080×1350 et 1240×1754 puis rastérisés directement à ×2 (aucun agrandissement). */
const LAYOUT: Record<PosterFormat, { w: number; h: number; s: number }> = {
  post: { w: 1080, h: 1350, s: 1 }, story: { w: 1080, h: 1920, s: 1 }, wall: { w: 1920, h: 1080, s: 1 },
  square: { w: 1080, h: 1080, s: 1 }, xl: { w: 1080, h: 1350, s: 2 }, a4: { w: 1240, h: 1754, s: 2 },
};

const INK = "#08070a", IVORY = "#f1ead9", DIM = "#bdb4a2";

const svgUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

/** Encre de l'affiche : accent saisi pour l'édition, sinon couleur de l'année ; or pour le Ballon d'Or. */
export function posterInk(edition: { accent?: string | null; year: number } | null, categoryTitle?: string) {
  if (categoryTitle && /ballon/i.test(categoryTitle)) return "#c9a84c";
  const a = edition?.accent;
  return a && a !== "#d9b45a" ? a : editionInk(edition?.year ?? null).color;
}

/** Sceau original de l'édition, monogramme posé en texte par-dessus (le SVG embarqué n'a pas de police). */
function Seal({ size, accent, gold }: { size: number; accent: string; gold: boolean }) {
  const src = svgUri(sealSvg(sealColors(accent, gold ? "gold" : "ivory"), true));
  const k = size / 208;
  return (
    <div style={{ position: "relative", width: size, height: size, display: "flex" }}>
      <img src={src} width={size} height={size} alt="" />
      <div style={{ position: "absolute", left: 63 * k, top: 63 * k, width: 74 * k, height: 74 * k, display: "flex", alignItems: "center", justifyContent: "center", font: `400 ${Math.round(34 * k)}px Dela Gothic One`, color: "#fff", letterSpacing: -1 }}>GO</div>
    </div>
  );
}

export interface PosterInput {
  data: PublicAwards; category: PublicCategory; nomineeId: number | null; winner: boolean; face: "anime" | "real" | "both"; format: PosterFormat; origin: string;
  /** Ligne sous le nom, personnalisée par le propriétaire (affiches confidentielles). */
  sub?: string;
  /** Afficher le pourcentage : il n'existe que si l'admin l'a autorisé pour ce résultat (showPercent). */
  pct?: boolean;
  composition?: Composition;
  style?: StyleChoice;
}

/** Ce qui est affiché, ou null si l'affiche n'est pas publique (nommé inconnu, lauréat non publié). */
export function posterSubject(i: Pick<PosterInput, "category" | "nomineeId" | "winner" | "data">) {
  const c = i.category;
  if (i.winner) {
    const w = c.winner;
    if (!w) return null;
    const ns = (c.nominees ?? []).filter((n) => w.nomineeIds.includes(n.id));
    const ids = [...new Set([...ns.flatMap((n) => n.memberIds), ...w.memberIds])];
    return { kicker: w.exAequo ? "Lauréats ex aequo" : "Lauréat", name: ns.length ? joinNames(ns.map((n) => n.title)) : (w.label ?? "").trim(), sub: w.title ?? "", memberIds: ids, imageUrl: ns[0]?.imageUrl ?? w.coverUrl ?? null, pct: w.pct };
  }
  const n = (c.nominees ?? []).find((x) => x.id === i.nomineeId);
  if (!n) return null;
  return { kicker: "Nomination", name: n.title.trim(), sub: n.subtitle, memberIds: n.memberIds, imageUrl: n.imageUrl, pct: null };
}

/** Portraits des membres (selon la représentation choisie), sinon l'image de l'œuvre, montrée entière. */
function mediaOf(data: PublicAwards, memberIds: number[], image: string | null, face: PosterInput["face"]): Media[] {
  const out: Media[] = [];
  for (const id of memberIds.slice(0, 4)) {
    const m: PublicMember | undefined = data.members.find((x) => x.id === id);
    if (!m) continue;
    const anime = m.anime ? { src: m.anime, kind: "portrait" as const, ...parseFocus(m.animePos), zoom: m.animeZoom } : null;
    const real = m.real ? { src: m.real, kind: "portrait" as const, ...parseFocus(m.realPos), zoom: m.realZoom } : null;
    const picked = face === "both" ? [anime, real] : [face === "real" ? real ?? anime : anime ?? real];
    for (const p of picked) if (p) out.push({ src: p.src, kind: p.kind, fx: p.x, fy: p.y, zoom: p.zoom });
  }
  if (!out.length && image) out.push({ src: image, kind: "cover", fx: 50, fy: 50, zoom: 1 });
  return out;
}

function entriesOf(data: PublicAwards, ns: PublicNominee[], memberIds: number[], label: string | null, coverUrl: string | null, face: PosterInput["face"]): Entry[] {
  if (ns.length) return ns.map((n) => ({ name: n.title.trim(), media: mediaOf(data, n.memberIds, n.imageUrl ?? coverUrl, face) }));
  const name = (label ?? "").trim();
  return name ? [{ name, media: mediaOf(data, memberIds, coverUrl, face) }] : [];
}

/**
 * Modèle d'affiche construit depuis la seule projection publique (ou les résultats validés du
 * propriétaire) : aucun décompte, aucun lauréat inventé, aucune place complétée.
 */
export function posterModel(i: PosterInput): PosterModel | null {
  const found = posterSubject(i);
  if (!found || !i.data.edition) return null;
  const c = i.category;
  const pick = (ids: number[]) => (c.nominees ?? []).filter((n) => ids.includes(n.id));
  const places: Place[] = [];
  const w = i.winner ? c.winner : null;
  let first: Entry[];
  if (w) {
    first = entriesOf(i.data, pick(w.nomineeIds), w.memberIds, w.label, w.coverUrl ?? null, i.face);
  } else {
    first = entriesOf(i.data, pick([i.nomineeId ?? -1]), [], null, null, i.face);
  }
  const sub = (i.sub != null ? i.sub : found.sub) || undefined;
  const pct = i.pct && found.pct != null ? `${found.pct.toLocaleString("fr-FR")} % des voix` : undefined;
  first = first.map((e, k) => (k === 0 ? { ...e, sub, stats: pct } : e));
  places.push({ place: 1, entries: first });
  for (const p of w?.podium ?? []) {
    if (p.place === 2 || p.place === 3) places.push({ place: p.place, entries: entriesOf(i.data, pick(p.nomineeIds), p.memberIds, p.label, p.coverUrl ?? null, i.face) });
  }
  const collective = first.length === 1 && found.memberIds.length > 1;
  return buildModel({
    composition: i.composition ?? "winner",
    style: resolveStyle(i.style ?? "auto", c.title),
    category: c.title,
    year: i.data.edition.year,
    kicker: w ? winnerKicker(first, collective) : "Nomination",
    status: null,
    places,
  });
}

export async function renderPoster(i: PosterInput): Promise<Buffer> {
  const model = posterModel(i);
  if (!model) throw new Error("Affiche indisponible.");
  const { w, h, s } = LAYOUT[i.format];
  return renderModel(model, w, h, s, i.origin);
}

/** Lauréats publiés d'une édition, dans l'ordre des catégories (visuel final de la cérémonie). */
export function recapRows(data: PublicAwards) {
  return data.categories.flatMap((c) => {
    const s = c.winner ? posterSubject({ data, category: c, nomineeId: null, winner: true }) : null;
    return s && s.name ? [{ category: c.title, name: s.name, memberIds: s.memberIds, gold: /ballon/i.test(c.title) }] : [];
  });
}

/** Visuel final : palmarès de l'édition, publié seulement (aucun lauréat non publié n'y figure). */
export async function renderRecap(data: PublicAwards, face: "anime" | "real", format: PosterFormat, origin: string): Promise<Buffer> {
  const rows = recapRows(data);
  const e = data.edition;
  if (!e || !rows.length) throw new Error("Palmarès indisponible.");
  const { w: W, h: H, s: S } = LAYOUT[format];
  const ink = posterInk(e);
  const wide = format === "wall";
  const cols = wide ? 2 : 1;
  const shown = rows.slice(0, format === "story" || format === "a4" ? 12 : wide ? 10 : format === "square" ? 6 : 8);
  const perCol = Math.ceil(shown.length / cols);
  const headH = wide ? 230 : 330;
  const rowH = Math.min(150, Math.floor((H - headH - 150) / perCol));
  const av = rowH - 24;
  const faces = new Map<number, string>();
  for (const id of new Set(shown.flatMap((r) => r.memberIds.slice(0, 2)))) {
    const m = data.members.find((x) => x.id === id);
    const src = m && (face === "real" ? m.real ?? m.anime : m.anime ?? m.real);
    if (!m || !src) continue;
    const real = src === m.real;
    const im = await decoded(src, origin, m.name);
    faces.set(id, (await cover(im, av, av, { ...parseFocus(real ? m.realPos : m.animePos), z: real ? m.realZoom : m.animeZoom }, S)).src);
  }
  const colW = Math.floor((W - 120 - (cols - 1) * 24) / cols);
  const page: ReactElement = (
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: INK, color: IVORY, padding: 60, position: "relative" }}>
      <div style={{ position: "absolute", top: -200, right: wide ? 140 : -80, width: wide ? 520 : 420, height: H + 400, background: ink, opacity: 0.22, transform: "skewX(-14deg)" }} />
      <div style={{ display: "flex", alignItems: "center", gap: 32, height: headH - 40 }}>
        <Seal size={wide ? 150 : 190} accent={ink} gold={false} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ font: "800 26px Barlow Condensed", letterSpacing: 8, textTransform: "uppercase", color: IVORY }}>Palmarès</span>
          <span style={{ font: `400 ${Math.min(wide ? 76 : 72, Math.floor((W - (wide ? 470 : 420)) * 1.5 / Math.max(8, e.title.length)))}px Dela Gothic One`, lineHeight: 0.95, textTransform: "uppercase", maxWidth: W - (wide ? 400 : 360) }}>{e.title}</span>
          <span style={{ display: "flex", marginTop: 12, padding: "4px 14px", background: ink, color: "#fff", font: "900 italic 44px Barlow Condensed", letterSpacing: 3, alignSelf: "flex-start" }}>{String(e.year)}</span>
        </div>
      </div>
      <div style={{ display: "flex", gap: 24, marginTop: 20, flex: 1 }}>
        {Array.from({ length: cols }, (_, ci) => (
          <div key={ci} style={{ display: "flex", flexDirection: "column", width: colW, gap: 10 }}>
            {shown.slice(ci * perCol, ci * perCol + perCol).map((r, k) => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 16, height: rowH - 10, padding: "0 14px", background: "#16131a", borderLeft: `8px solid ${r.gold ? "#c9a84c" : ink}` }}>
                <div style={{ display: "flex" }}>
                  {r.memberIds.slice(0, 2).map((id, j) => faces.get(id)
                    ? <img key={id} src={faces.get(id)} width={av - 10} height={av - 10} style={{ width: av - 10, height: av - 10, marginLeft: j ? -18 : 0, border: `3px solid ${INK}`, objectFit: "cover" }} alt="" />
                    : null)}
                </div>
                <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
                  <span style={{ font: "700 20px Barlow Condensed", letterSpacing: 3, textTransform: "uppercase", color: r.gold ? "#e2c46c" : DIM, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.category}</span>
                  <span style={{ font: `900 ${Math.max(24, Math.min(Math.floor(rowH / 2.6), Math.floor((colW - 2 * av) * 1.8 / Math.max(10, r.name.length))))}px Barlow Condensed`, lineHeight: 1, textTransform: "uppercase", marginTop: 4, maxHeight: rowH - 44, overflow: "hidden" }}>{r.name}</span>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 18, borderTop: `1px solid ${ink}`, font: "700 22px Barlow Condensed", letterSpacing: 4, textTransform: "uppercase", color: DIM }}>
        <span>Guilde Otaku</span><span>{rows.length > shown.length ? `+ ${rows.length - shown.length} distinctions sur le site` : "Merci à toute la Guilde"}</span>
      </div>
    </div>
  );
  return renderPng(page, W, H, S);
}
