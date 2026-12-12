import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "../../../../lib/auth";
import { getPublicMembers } from "../../../../lib/members-server";
import { resolveTheme } from "../../../../lib/member-theme";
import { shortName } from "../../../../lib/awards/members";
import { objectPosition } from "../../../../lib/member-extras";
import { rankAccents } from "../../../config/ranks";
import { readSetting, writeSetting, SETTINGS_MISSING } from "../../../../lib/site-settings";
import { renderSlide, toJpeg, ExportAssetError, type StudioCast } from "../../../../lib/studio/render";
import { zipStore } from "../../../../lib/studio/zip";
import { toPdf } from "../../../../lib/pdf";
import { FILE_TYPES, STUDIO_FORMATS, normalizeSpec, slideFileName, type FileType, type StudioFormat } from "../../../../lib/studio/spec";

// Creative Studio (admin) : rendu serveur des affiches et carrousels, modèles enregistrés.
// Les portraits viennent uniquement des fiches publiques ; aucune donnée confidentielle des
// Awards (décomptes, lauréats non publiés) n'est lue ici. Aucun service externe n'est appelé.
export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const MAX_SLIDES = 24;
const TEMPLATES_KEY = "studio-templates";

async function cast(): Promise<StudioCast[]> {
  return (await getPublicMembers()).map((m) => {
    const x = m.extras ?? {};
    const rankAccent = x.card?.color ?? rankAccents[m.rank] ?? "#c9a84c";
    const t = resolveTheme(x.theme, rankAccent, m.animeChar || null);
    return {
      id: m.id, name: m.name, first: shortName(m.name), rank: m.rank,
      anime: m.animeChar || null, real: m.photo || null,
      animePos: objectPosition(x.animeFocus, "50% 18%"), realPos: objectPosition(x.photoFocus, "50% 22%"),
      rankAccent, theme: { primary: t.primary, secondary: t.secondary, accent: t.accent },
    };
  });
}

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  const [members, saved] = await Promise.all([cast(), readSetting(TEMPLATES_KEY).catch(() => ({ available: false, value: null, updatedAt: null }))]);
  return NextResponse.json({
    members: members.map(({ id, name, first, rank, anime, real, animePos, realPos, theme, rankAccent }) => ({ id, name, first, rank, anime, real, animePos, realPos, theme, rankAccent })),
    templates: { available: saved.available, list: Array.isArray(saved.value?.list) ? saved.value.list : [] },
  }, { headers: { "Cache-Control": "no-store" } });
}

/** Modèles personnalisés : { list: [{ name, slides }] }, au plus 40 modèles de 24 diapositives. */
export async function PUT(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  const b = await req.json().catch(() => null) as { list?: unknown } | null;
  if (!b || !Array.isArray(b.list)) return NextResponse.json({ error: "Liste de modèles attendue." }, { status: 400 });
  const list = b.list.slice(0, 40).map((t) => {
    const o = (t && typeof t === "object" ? t : {}) as Record<string, unknown>;
    const name = typeof o.name === "string" ? o.name.trim().slice(0, 60) : "";
    const slides = Array.isArray(o.slides) ? o.slides.slice(0, MAX_SLIDES).map(normalizeSpec) : [];
    return { name, slides };
  }).filter((t) => t.name && t.slides.length);
  const probe = await readSetting(TEMPLATES_KEY).catch(() => ({ available: false }));
  if (!probe.available) return NextResponse.json({ error: SETTINGS_MISSING, available: false }, { status: 409 });
  try {
    await writeSetting(TEMPLATES_KEY, { list });
    return NextResponse.json({ ok: true, count: list.length });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Enregistrement impossible." }, { status: 500 });
  }
}

/**
 * Rendu : { slides, format, type }. png ou jpeg : une seule diapositive (index) ;
 * zip : toutes en PNG ; pdf : toutes en A4 (le format A4 est imposé pour ne rien déformer).
 */
export async function POST(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  const b = await req.json().catch(() => null) as { slides?: unknown; format?: string; type?: string; index?: number; preview?: boolean } | null;
  if (!b || !Array.isArray(b.slides) || !b.slides.length) return NextResponse.json({ error: "Aucune diapositive." }, { status: 400 });
  if (b.slides.length > MAX_SLIDES) return NextResponse.json({ error: `${MAX_SLIDES} diapositives au plus.` }, { status: 400 });
  const type = (FILE_TYPES as readonly string[]).includes(String(b.type)) ? (b.type as FileType) : "png";
  let format = (b.format && b.format in STUDIO_FORMATS ? b.format : "portrait") as StudioFormat;
  if (type === "pdf") format = "a4";
  const slides = b.slides.map(normalizeSpec);
  const members = await cast();
  const origin = req.nextUrl.origin;
  try {
    if (type === "png" || type === "jpeg") {
      const i = Math.max(0, Math.min(slides.length - 1, Number(b.index) || 0));
      const png = await renderSlide(slides[i], format, members, origin);
      const data = type === "jpeg" ? await toJpeg(png) : png;
      const headers = new Headers({ "Content-Type": type === "jpeg" ? "image/jpeg" : "image/png", "Cache-Control": "no-store" });
      if (!b.preview) headers.set("Content-Disposition", `attachment; filename="${slideFileName(slides[i], i, format, type === "jpeg" ? "jpg" : "png")}"`);
      return new Response(new Uint8Array(data), { headers });
    }
    const pngs: Buffer[] = [];
    for (const s of slides) pngs.push(await renderSlide(s, format, members, origin));
    if (type === "pdf") {
      const pdf = await toPdf(pngs, slides[0].headline || "Guilde Otaku");
      return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="guilde-studio-a4.pdf"`, "Cache-Control": "no-store" } });
    }
    const zip = zipStore(pngs.map((data, i) => ({ name: slideFileName(slides[i], i, format, "png"), data })));
    return new Response(new Uint8Array(zip), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="guilde-studio-${format}.zip"`, "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof ExportAssetError) return NextResponse.json({ error: `Image indisponible : ${err.label}` }, { status: 502 });
    console.error("[admin/studio]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Rendu impossible." }, { status: 500 });
  }
}
