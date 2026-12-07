// Données d'un export : exactement celles des vues du site (toStudio, détourage, logos),
// avec toutes les images chargées et contrôlées avant la composition.
import type { Member } from "../../data/members";
import { toStudio, type StudioMember } from "../studio-data";
import { cutoutFor } from "../cutout";
import { seriesOrigin } from "../series-logo";
import { rankLogos, type Rank } from "../../app/config/ranks";
import { materialOf, roman, type Material } from "../guilde-materials";
import { emblemData } from "../og/marks";
import { attentionFocus, cover, decoded, whole, parseFocus, ExportAssetError, type Img } from "./assets";
import type { ExportFace } from "./options";

type Decoded = Awaited<ReturnType<typeof decoded>>;

export interface ExportBundle {
  m: StudioMember;
  face: ExportFace;
  accent: string;
  mat: Material;
  no: string;
  roman: string;
  emblem: string | null;
  /** Emblème officiel de la Guilde Otaku (public/emblem.png). */
  guild: Img | null;
  origin: { title: string; logo: Img } | null;
  rankLogo: Img | null;
  /** Portrait principal et éventuel second portrait (selon le choix Anime / Réel / Les deux). */
  main: "anime" | "real";
  second: "anime" | "real" | null;
  hasCut: boolean;
  works: { title: string; kind: string; cover: Img | null }[];
  warnings: string[];
  /** Portrait recadré pour une case W × H (point focal de l'admin). */
  photo(which: "anime" | "real", W: number, H: number, scale: number, focusOverride?: { x: number; y: number }): Promise<Img>;
  /**
   * Comme photo(), mais sans cadrage de l'admin le point focal est cherché dans l'image (visage,
   * zone saillante) au lieu du haut-centre par défaut : un portrait n'est jamais coupé au hasard.
   */
  smartPhoto(which: "anime" | "real", W: number, H: number, scale: number, zoom?: number, dy?: number): Promise<Img>;
  /** Détourage entier (fond transparent), largeur utile. */
  cut(maxW: number): Promise<Img & { box: [number, number, number, number] }>;
}

export async function buildBundle(member: Member, face: ExportFace, origin: string): Promise<ExportBundle> {
  const m = toStudio(member);
  const warnings: string[] = [];
  const wantAnime = face !== "reel" && !!m.anime;
  const wantReal = face !== "anime" && !!m.real;
  const main: "anime" | "real" = face === "reel" && m.real ? "real" : m.anime ? "anime" : "real";
  const second = face === "both" && m.anime && m.real ? "real" : null;
  const cutInfo = main === "anime" ? cutoutFor(m.anime) : null;
  const o = seriesOrigin(member);

  // Chargement en parallèle ; les portraits et logos présents dans les données sont obligatoires.
  const [animeImg, realImg, cutImg, originImg, rankImg, guildImg] = await Promise.all([
    wantAnime ? decoded(m.anime!, origin, "Portrait anime") : null,
    wantReal ? decoded(m.real!, origin, "Portrait réel") : null,
    cutInfo ? decoded(cutInfo.src, origin, "Détourage du portrait anime") : null,
    o ? decoded(o.src, origin, `Logo de l'œuvre d'origine (${o.title})`) : null,
    rankLogos[m.rank as Rank] ? decoded(rankLogos[m.rank as Rank], origin, "Logo de l'anime du grade") : null,
    decoded("/emblem.png", origin, "Emblème de la Guilde").catch((e: Error) => { warnings.push(e.message); return null; }),
  ]);
  if (!animeImg && !realImg) throw new ExportAssetError("Portrait", "-", "ce membre n'a aucun portrait");

  // Jaquettes des univers favoris : facultatives (sites tiers), signalées si absentes.
  const works = await Promise.all(m.works.slice(0, 6).map(async (w) => {
    if (!w.cover) return { title: w.title, kind: w.kind, cover: null };
    try {
      return { title: w.title, kind: w.kind, cover: await whole(await decoded(w.cover, origin, `Jaquette de ${w.title}`), 360) };
    } catch (e) {
      warnings.push((e as Error).message);
      return { title: w.title, kind: w.kind, cover: null };
    }
  }));

  const pick = (which: "anime" | "real"): Decoded => {
    const img = which === "anime" ? animeImg : realImg;
    if (!img) throw new ExportAssetError(which === "anime" ? "Portrait anime" : "Portrait réel", "-", "absent des données");
    return img;
  };

  return {
    m, face, accent: m.accent, mat: materialOf(m.rank), no: String(m.id).padStart(3, "0"), roman: roman(m.id),
    emblem: emblemData(m.rank, m.accent),
    origin: o && originImg ? { title: o.title, logo: await whole(originImg, 900) } : null,
    rankLogo: rankImg ? await whole(rankImg, 420) : null,
    guild: guildImg ? await whole(guildImg, 240) : null,
    main, second, hasCut: !!cutImg, works, warnings,
    photo: (which, W, H, scale, focusOverride) => cover(pick(which), W, H, focusOverride ?? { ...parseFocus(which === "anime" ? m.animePos : m.realPos), z: which === "anime" ? m.animeZoom : m.realZoom }, scale),
    smartPhoto: async (which, W, H, scale, zoom, dy = 0) => {
      const set = which === "anime" ? member.extras?.animeFocus : member.extras?.photoFocus;
      const base = set ? parseFocus(which === "anime" ? m.animePos : m.realPos) : await attentionFocus(pick(which), W, H);
      return cover(pick(which), W, H, { x: base.x, y: Math.max(0, Math.min(100, base.y + dy)), z: zoom ?? (which === "anime" ? m.animeZoom : m.realZoom) }, scale);
    },
    cut: async (maxW) => {
      if (!cutImg || !cutInfo) throw new ExportAssetError("Détourage", "-", "absent");
      return { ...(await whole(cutImg, maxW)), box: cutInfo.box };
    },
  };
}

/** Mesures utiles d'une image (proportion). */
export const ratio = (i: { w: number; h: number }) => i.w / i.h;
