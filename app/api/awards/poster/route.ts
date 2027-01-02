import { NextRequest } from "next/server";
import { publicAwards } from "../../../../lib/awards/server";
import { PUBLIC_POSTER_FORMATS, posterSubject, recapRows, renderPoster, renderRecap, type PosterFormat } from "../../../../lib/awards/poster";
import { ExportAssetError } from "../../../../lib/awards/assets";
import { resolveStyle } from "../../../../lib/awards/studio/model";
import { clientIp, limited } from "../../../../lib/awards/rate";

// Affiche publique d'un nommé ou d'un lauréat publié :
// /api/awards/poster?category=ID&(nominee=ID|winner=1)&format=post|story|wall|square[&face=real][&composition=podium][&download=1]
// Palmarès complet (visuel final) : /api/awards/poster?recap=1&edition=SLUG&format=...
// Construite seulement à partir de la projection publique (aucun lauréat non publié).
export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  if (limited(`aw-poster:${clientIp(req.headers)}`, 30, 60_000)) return new Response("Trop de demandes, réessaie dans une minute.", { status: 429 });
  const format = (sp.get("format") ?? "post") as PosterFormat;
  if (!PUBLIC_POSTER_FORMATS.includes(format)) return new Response("Format inconnu", { status: 400 });
  const data = await publicAwards(sp.get("edition"));
  const face = sp.get("face") === "real" ? "real" : "anime";
  const composition = sp.get("composition") === "podium" ? "podium" : "winner";
  if (sp.get("recap") === "1") {
    if (!data.edition || !recapRows(data).length) return new Response("Palmarès indisponible", { status: 404 });
    try {
      const png = await renderRecap(data, face, format, req.nextUrl.origin);
      const headers = new Headers({ "Content-Type": "image/png", "Cache-Control": "public, max-age=300" });
      if (sp.get("download") === "1") headers.set("Content-Disposition", `attachment; filename="awards-${data.edition.year}-palmares-${format}.png"`);
      return new Response(new Uint8Array(png), { headers });
    } catch (err) {
      if (err instanceof ExportAssetError) return new Response(`Image indisponible : ${err.label}`, { status: 502 });
      console.error("[awards/poster recap]", err instanceof Error ? err.message : err);
      return new Response("Palmarès indisponible", { status: 500 });
    }
  }
  const category = data.categories.find((c) => String(c.id) === sp.get("category"));
  if (!data.edition || !category) return new Response("Catégorie introuvable", { status: 404 });
  const winner = sp.get("winner") === "1";
  const nomineeId = Number(sp.get("nominee")) || null;
  const subject = posterSubject({ data, category, nomineeId, winner });
  if (!subject) return new Response("Affiche indisponible", { status: 404 });
  try {
    const png = await renderPoster({ data, category, nomineeId, winner, face, format, origin: req.nextUrl.origin, pct: true, composition });
    const headers = new Headers({ "Content-Type": "image/png", "Cache-Control": "public, max-age=300" });
    if (sp.get("download") === "1") headers.set("Content-Disposition", `attachment; filename="awards-${data.edition.year}-${category.slug}-${winner ? `laureat-${composition === "podium" ? "podium" : "vainqueur"}` : `nomme-${nomineeId}`}-${resolveStyle("auto", category.title)}-${format}.png"`);
    return new Response(new Uint8Array(png), { headers });
  } catch (err) {
    if (err instanceof ExportAssetError) return new Response(`Image indisponible : ${err.label}`, { status: 502 });
    console.error("[awards/poster]", err instanceof Error ? err.message : err);
    return new Response("Affiche indisponible", { status: 500 });
  }
}
