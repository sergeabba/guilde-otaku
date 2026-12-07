import { NextRequest } from "next/server";
import { getPublicMember, parseMemberId } from "../../../../lib/members-server";
import { exportMember } from "../../../../lib/export";
import { ExportAssetError } from "../../../../lib/export/assets";
import { exportFileName, normalizeOptions, type ExportOptions } from "../../../../lib/export/options";

export const runtime = "nodejs";
export const maxDuration = 60;

// Studio de téléchargement : /api/export/member?id=3&kind=carte|perso|fiche|planche
//   &format=post|story|wall|a4&face=anime|reel|both&scale=1|2&type=png|jpeg|pdf[&page=n][&download=1]
// Les options incompatibles sont corrigées (voir lib/export/options.ts). Une image présente
// dans les données et impossible à charger renvoie une erreur 502 qui la nomme.
export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const id = parseMemberId(searchParams.get("id"));
  if (id === null) return Response.json({ error: "Identifiant invalide" }, { status: 400 });
  const found = await getPublicMember(id);
  if (!found) return Response.json({ error: "Membre introuvable" }, { status: 404 });
  const m = found.member;
  const o = normalizeOptions({
    kind: searchParams.get("kind") as ExportOptions["kind"],
    format: searchParams.get("format") as ExportOptions["format"],
    face: searchParams.get("face") as ExportOptions["face"],
    type: searchParams.get("type") as ExportOptions["type"],
    scale: searchParams.get("scale") === "2" ? 2 : 1,
    page: Number(searchParams.get("page")) || undefined,
  }, { anime: !!m.animeChar, reel: !!m.photo });
  try {
    const r = await exportMember(m, o, origin);
    const headers = new Headers({
      "Content-Type": r.type,
      "Cache-Control": "public, max-age=0, s-maxage=600, stale-while-revalidate=86400",
      "X-Export-Pages": String(r.pages),
      "Access-Control-Expose-Headers": "X-Export-Pages, X-Export-Warnings",
    });
    if (r.warnings.length) headers.set("X-Export-Warnings", encodeURIComponent(r.warnings.join(" | ")));
    if (searchParams.get("download") === "1") headers.set("Content-Disposition", `attachment; filename="${exportFileName(m.name, o)}"`);
    return new Response(new Uint8Array(r.body), { headers });
  } catch (err) {
    if (err instanceof ExportAssetError) {
      console.error("[export] ressource", err.message);
      return Response.json({ error: `Image indisponible : ${err.label}`, detail: err.reason, resource: err.src }, { status: 502 });
    }
    console.error("[export]", err, (err as Error).stack?.split("\n").slice(0, 8).join(" / "));
    return Response.json({ error: "La génération a échoué", detail: (err as Error).message }, { status: 500 });
  }
}
