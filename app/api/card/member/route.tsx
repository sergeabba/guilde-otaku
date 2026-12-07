import { NextRequest } from "next/server";
import { getPublicMember, parseMemberId } from "../../../../lib/members-server";
import { SHARE_CACHE } from "../../../../lib/og/member-art";
import { exportMember } from "../../../../lib/export";
import { ExportAssetError } from "../../../../lib/export/assets";
import { exportFileName, normalizeOptions } from "../../../../lib/export/options";

export const runtime = "nodejs";
export const maxDuration = 60;

// Adresse historique de la carte (liens déjà partagés, admin, page membre) :
// /api/card/member?id=14&v=<version>[&style=planche][&hd=1][&download=1]
// Elle passe par le même moteur que le studio (/api/export/member) : carte de collection en
// publication 1080 × 1350, ou première planche manga avec style=planche ; hd=1 donne le ×2 en JPEG.
export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const id = parseMemberId(searchParams.get("id"));
  if (id === null) return new Response("Identifiant invalide", { status: 400 });
  const found = await getPublicMember(id);
  if (!found) return new Response("Membre introuvable", { status: 404 });
  const m = found.member;
  const hd = searchParams.get("hd") === "1";
  const o = normalizeOptions(
    { kind: searchParams.get("style") === "planche" ? "planche" : "carte", format: "post", face: "both", type: hd ? "jpeg" : "png", scale: hd ? 2 : 1 },
    { anime: !!m.animeChar, reel: !!m.photo },
  );
  try {
    const r = await exportMember(m, o, origin);
    const headers = new Headers({ "Content-Type": r.type, "Cache-Control": SHARE_CACHE });
    if (searchParams.get("download") === "1") headers.set("Content-Disposition", `attachment; filename="${exportFileName(m.name, o)}"`);
    return new Response(new Uint8Array(r.body), { headers });
  } catch (err) {
    if (err instanceof ExportAssetError) {
      console.error("[card/member] ressource", err.message);
      return new Response(`Image indisponible : ${err.label} (${err.reason})`, { status: 502 });
    }
    console.error("[card/member]", err);
    return new Response("Carte indisponible", { status: 500 });
  }
}
