import { NextRequest } from "next/server";
import sharp from "sharp";
import { getPublicMember, parseMemberId } from "../../../../lib/members-server";
import { renderMemberCard, SHARE_CACHE } from "../../../../lib/og/member-art";
import { renderMemberPlanche } from "../../../../lib/og/planche-art";
import { POUVOIRS } from "../../../../data/pouvoirs";
import { rankAccents, type Rank } from "../../../config/ranks";
import { exportFileName, FRAMED, normalizeExport } from "../../../../lib/export-options";
import { toPdf } from "../../../../lib/pdf";

/**
 * Formats posés sur un fond dans la DA du site (encre, trame, lame oblique à la couleur du grade,
 * ombre dure) : post carré, story, fond d'écran mobile (la carte laisse libre le haut, où
 * s'affichent l'heure et les notifications) et fond d'écran ordinateur. Aucun texte ajouté.
 */
async function framed(card: Buffer, format: "square" | "story" | "phone" | "wall", accent: string): Promise<Buffer> {
  const [W, H] = FRAMED[format]!;
  const ch = { square: 920, story: 1250, phone: 1320, wall: 900 }[format];
  const cw = Math.round(ch * 0.8);
  const x = Math.round((W - cw) / 2) - 12;
  // Mobile : carte dans le tiers bas (heure et widgets en haut, barre d'accueil en bas).
  const y = format === "phone" ? Math.round(H * 0.38) : Math.round((H - ch) / 2) - 12;
  const slash = format === "wall"
    ? `<polygon points="${W * 0.36},0 ${W * 0.78},0 ${W * 0.64},${H} ${W * 0.22},${H}" />`
    : format === "square"
      ? `<polygon points="${W * 0.42},0 ${W},0 ${W},${H * 0.5} ${W * 0.7},${H}" />`
      : `<polygon points="${W * 0.18},0 ${W},0 ${W},${H * 0.62} ${W * 0.62},${H}" />`;
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><pattern id="d" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="1.6" fill="#f3eee2" fill-opacity=".08"/></pattern></defs>
    <rect width="100%" height="100%" fill="#0d0c10"/>
    <g fill="${accent}" fill-opacity=".9">${slash}</g>
    <rect width="100%" height="100%" fill="url(#d)"/>
    <rect x="${x + 22}" y="${y + 22}" width="${cw + 6}" height="${ch + 6}" fill="#000"/>
    <rect x="${x - 3}" y="${y - 3}" width="${cw + 6}" height="${ch + 6}" fill="#000"/>
  </svg>`;
  const art = await sharp(card).resize(cw, ch, { kernel: "lanczos3", fit: "fill" }).toBuffer();
  return sharp(Buffer.from(bg)).composite([{ input: art, left: x, top: y }]).png().toBuffer();
}

/** A4 portrait à 300 ppp (2480 × 3508) : la carte centrée sur papier, ombre dure, pour l'impression. */
async function a4Page(card: Buffer): Promise<Buffer> {
  const W = 2480, H = 3508, cw = 1960, ch = Math.round(cw * 1.25);
  const x = Math.round((W - cw) / 2) - 16, y = Math.round((H - ch) / 2) - 16;
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect width="100%" height="100%" fill="#f4efe4"/>
    <rect x="${x + 32}" y="${y + 32}" width="${cw}" height="${ch}" fill="#0d0c10"/>
  </svg>`;
  const art = await sharp(card).resize(cw, ch, { kernel: "lanczos3", fit: "fill" }).sharpen({ sigma: 0.6 }).toBuffer();
  return sharp(Buffer.from(bg)).composite([{ input: art, left: x, top: y }]).png().toBuffer();
}

const jpeg = (img: Buffer) => sharp(img).flatten({ background: "#ffffff" }).jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();

// Carte Otaku téléchargeable : /api/card/member?id=14&v=<version>[&style=planche][&hd=1][&download=1]
// style=planche : la fiche en planche de manga (cases, bulle, bankai, territoire).
// hd=1 : version 2K (2160 × 2700) de la publication.
// format=square|story|phone|wall|a4 : 1080², 1080 × 1920, 1170 × 2532, 1920 × 1080 (« wide » accepté) ou A4 300 ppp.
// face=anime|real : un seul portrait (par défaut : les deux quand ils existent).
// type=png|pdf : PNG, ou PDF (A4 seulement) ; JPEG par défaut.
export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const id = parseMemberId(searchParams.get("id"));
  if (id === null) return new Response("Identifiant invalide", { status: 400 });

  try {
    const found = await getPublicMember(id);
    if (!found) return new Response("Membre introuvable", { status: 404 });
    const m = found.member;
    const o = normalizeExport({
      kind: searchParams.get("style") === "planche" ? "planche" : "carte",
      format: searchParams.get("format"), face: searchParams.get("face"), type: searchParams.get("type"),
    }, { anime: !!m.animeChar, real: !!m.photo });
    const art = o.kind === "planche"
      ? await renderMemberPlanche(m, POUVOIRS[m.id] ?? null, origin, o.face)
      : await renderMemberCard(m, origin, o.face);
    let png: Buffer = Buffer.from(await art.arrayBuffer());
    const accent = rankAccents[m.rank as Rank] ?? "#c9a84c";
    if (o.format === "square" || o.format === "story" || o.format === "phone" || o.format === "wall") png = await framed(png, o.format, accent);
    else if (o.format === "a4") png = await a4Page(png);
    // hd=1 : publication agrandie en 2K (2160 × 2700), Lanczos + légère accentuation de la netteté.
    else if (searchParams.get("hd") === "1") png = await sharp(png).resize(2160, 2700, { kernel: "lanczos3" }).sharpen({ sigma: 0.7 }).png().toBuffer();

    // Publication sans option : réponse d'origine (PNG), adresses de partage inchangées.
    const plain = o.format === "post" && o.face === "both" && !searchParams.get("type") && searchParams.get("hd") !== "1";
    const body = o.type === "pdf" ? await toPdf([png], `${m.name} · Guilde Otaku`)
      : o.type === "png" || plain ? png : await jpeg(png);
    const type = o.type === "pdf" ? "application/pdf" : o.type === "png" || plain ? "image/png" : "image/jpeg";
    const headers: Record<string, string> = { "Content-Type": type, "Cache-Control": SHARE_CACHE };
    if (searchParams.get("download") === "1") {
      const slug = m.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `membre-${id}`;
      headers["Content-Disposition"] = `attachment; filename="${exportFileName(slug, { ...o, type: plain ? "png" : o.type })}"`;
    }
    return new Response(new Uint8Array(body), { headers });
  } catch (err) {
    console.error("[card/member]", err);
    return new Response("Carte indisponible", { status: 500 });
  }
}
