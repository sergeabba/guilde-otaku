import { NextRequest } from "next/server";
import sharp from "sharp";
import { getPublicMembers } from "../../../../lib/members-server";
import { getBond } from "../../../../lib/bonds/server";
import {
  BOND_COMPOSITIONS, BOND_FORMATS, BOND_RES, BOND_TYPES, bondFileName, bondTitle, isBondId, parseFacesParam,
  type BondComposition, type BondFormat, type BondRes, type BondType,
} from "../../../../lib/bonds/model";
import { renderBondCard } from "../../../../lib/og/bond-card";
import { encodeBond, infoHeaders } from "../../../../lib/bonds/export";
import { SHARE_CACHE } from "../../../../lib/og/member-art";
import { clientIp, limited } from "../../../../lib/awards/rate";

export const runtime = "nodejs";
// Le rendu UHD prend plusieurs secondes : marge confortable sous la limite Vercel.
export const maxDuration = 60;

const pick = <T extends string>(list: readonly T[], v: string | null, d: T): T => (list.includes(v as T) ? (v as T) : d);

// /api/card/bond?id=r-3&format=native|portrait23|...&res=hd|2k|uhd&type=jpeg|png|pdf
//   [&faces=14:anime,15:real] [&composition=miroir] [&download=1] [&preview=1] [&v=<version>]
// Seules les cartes publiques existent ici : relation ou groupe publiés avec l'accord de chacun,
// distinctions, univers et affinités non masqués. Tout le reste répond 404, sans détail.
export async function GET(req: NextRequest) {
  const t0 = Date.now();
  const { searchParams, origin } = new URL(req.url);
  const id = searchParams.get("id");
  if (!isBondId(id)) return new Response("Identifiant invalide", { status: 400 });
  const format = pick<BondFormat>(BOND_FORMATS, searchParams.get("format"), "native");
  const res = pick<BondRes>(BOND_RES, searchParams.get("res"), "hd");
  const type = pick<BondType>(BOND_TYPES, searchParams.get("type"), format === "a4" ? "pdf" : "jpeg");
  const compParam = searchParams.get("composition");
  const composition = compParam && (BOND_COMPOSITIONS as readonly string[]).includes(compParam) ? (compParam as BondComposition) : undefined;

  if (res !== "hd" && limited(`bond-export:${clientIp(req.headers)}`, res === "uhd" ? 6 : 30, 60_000)) {
    return new Response("Trop de demandes en haute résolution, réessaie dans une minute.", { status: 429, headers: { "Retry-After": "60" } });
  }
  try {
    const members = await getPublicMembers();
    const found = await getBond(id, { publicOnly: true, members });
    if (!found) return new Response("Carte introuvable", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
    const { bond, list } = found;
    const design = list.doc.designs[bond.id];
    const { png, info } = await renderBondCard({
      bond, design, members: new Map(members.map((m) => [m.id, m])), origin,
      format, res, faces: parseFacesParam(searchParams.get("faces")), composition,
    });
    // Vignette de galerie : le même rendu, réduit (jamais servi comme fichier final).
    const thumb = searchParams.get("preview") === "1" && res === "hd";
    const { body, ctype } = thumb
      ? { body: await sharp(png).resize({ width: info.width > info.height ? 720 : 540 }).jpeg({ quality: 82 }).toBuffer(), ctype: "image/jpeg" }
      : await encodeBond(png, format === "a4" ? "pdf" : type, bondTitle(bond, design));
    const headers: Record<string, string> = { ...infoHeaders(info), "Content-Type": ctype, "Cache-Control": SHARE_CACHE, "X-Render-Ms": String(Date.now() - t0) };
    if (searchParams.get("download") === "1") {
      headers["Content-Disposition"] = `attachment; filename="${bondFileName(bond, { format, res, type: format === "a4" ? "pdf" : type, faces: {} })}"`;
    }
    return new Response(new Uint8Array(body), { headers });
  } catch (err) {
    console.error("[card/bond]", (err as Error).message);
    return new Response("Visuel indisponible", { status: 500 });
  }
}
