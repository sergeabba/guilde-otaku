import { NextRequest } from "next/server";
import sharp from "sharp";
import { getPublicMember, parseMemberId } from "../../../../lib/members-server";
import { renderMemberCard, SHARE_CACHE } from "../../../../lib/og/member-art";
import { renderMemberPlanche } from "../../../../lib/og/planche-art";
import { POUVOIRS } from "../../../../data/pouvoirs";
import { rankAccents, type Rank } from "../../../config/ranks";

/**
 * Formats Story (1080 × 1920) et Paysage (1920 × 1080) : la carte (ou la planche) posée sur un
 * fond dans la DA du site (encre, trame, lame oblique à la couleur du grade, ombre dure).
 * Aucun texte ajouté : seul ce qui est sur la carte est montré.
 */
async function framed(card: Buffer, format: "story" | "wide", accent: string): Promise<Buffer> {
  const [W, H] = format === "story" ? [1080, 1920] : [1920, 1080];
  const ch = format === "story" ? 1250 : 900;
  const cw = Math.round(ch * 0.8);
  const x = format === "story" ? Math.round((W - cw) / 2) - 12 : Math.round(W * 0.5 - cw / 2) - 12;
  const y = Math.round((H - ch) / 2) - 12;
  const slash = format === "story"
    ? `<polygon points="${W * 0.18},0 ${W},0 ${W},${H * 0.62} ${W * 0.62},${H}" />`
    : `<polygon points="${W * 0.36},0 ${W * 0.78},0 ${W * 0.64},${H} ${W * 0.22},${H}" />`;
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><pattern id="d" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="1.6" fill="#f3eee2" fill-opacity=".08"/></pattern></defs>
    <rect width="100%" height="100%" fill="#0d0c10"/>
    <g fill="${accent}" fill-opacity=".9">${slash}</g>
    <rect width="100%" height="100%" fill="url(#d)"/>
    <rect x="${x + 22}" y="${y + 22}" width="${cw + 6}" height="${ch + 6}" fill="#000"/>
    <rect x="${x - 3}" y="${y - 3}" width="${cw + 6}" height="${ch + 6}" fill="#000"/>
  </svg>`;
  const art = await sharp(card).resize(cw, ch, { kernel: "lanczos3", fit: "fill" }).toBuffer();
  return sharp(Buffer.from(bg)).composite([{ input: art, left: x, top: y }]).jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();
}

// Carte Otaku téléchargeable : /api/card/member?id=14&v=<version>[&style=planche][&hd=1][&download=1]
// style=planche : la fiche en planche de manga (cases, bulle, bankai, territoire).
// hd=1 : version 2K (2160 × 2700, JPEG haute qualité : léger, donc rapide à enregistrer sur iPhone).
// format=story|wide : 1080 × 1920 ou 1920 × 1080 (voir framed()).
export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const id = parseMemberId(searchParams.get("id"));
  if (id === null) return new Response("Identifiant invalide", { status: 400 });

  try {
    const found = await getPublicMember(id);
    if (!found) return new Response("Membre introuvable", { status: 404 });
    const planche = searchParams.get("style") === "planche";
    let img: Response = planche
      ? await renderMemberPlanche(found.member, POUVOIRS[found.member.id] ?? null, origin)
      : await renderMemberCard(found.member, origin);
    const format = searchParams.get("format");
    if (format === "story" || format === "wide") {
      const accent = rankAccents[found.member.rank as Rank] ?? "#c9a84c";
      const out = await framed(Buffer.from(await img.arrayBuffer()), format, accent);
      img = new Response(new Uint8Array(out), { headers: { "Content-Type": "image/jpeg" } });
    }
    // hd=1 : carte agrandie en 2K (2160 × 2700), Lanczos + légère accentuation de la netteté.
    if (searchParams.get("hd") === "1" && format !== "story" && format !== "wide") {
      const big = await sharp(Buffer.from(await img.arrayBuffer())).resize(2160, 2700, { kernel: "lanczos3" }).sharpen({ sigma: 0.7 }).jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();
      img = new Response(new Uint8Array(big), { headers: { "Content-Type": "image/jpeg" } });
    }
    img.headers.set("Cache-Control", SHARE_CACHE);
    if (searchParams.get("download") === "1") {
      const slug = found.member.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `membre-${id}`;
      img.headers.set("Content-Disposition", `attachment; filename="${planche ? "planche" : "carte"}-otaku-${slug}${format === "story" || format === "wide" ? `-${format}` : ""}.${searchParams.get("hd") === "1" || format === "story" || format === "wide" ? "jpg" : "png"}"`);
    }
    return img;
  } catch (err) {
    console.error("[card/member]", err);
    return new Response("Carte indisponible", { status: 500 });
  }
}
