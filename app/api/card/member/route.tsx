import { NextRequest } from "next/server";
import sharp from "sharp";
import { getPublicMember, parseMemberId } from "../../../../lib/members-server";
import { renderMemberCard, SHARE_CACHE } from "../../../../lib/og/member-art";
import { renderMemberPlanche } from "../../../../lib/og/planche-art";
import { EditionUnavailable, renderCollectorCard } from "../../../../lib/og/collector-card";
import { renderDatabook, renderPersonnageComplete, renderPersonnageSignature } from "../../../../lib/og/personnage-art";
import { POUVOIRS } from "../../../../data/pouvoirs";
import { memberAwards } from "../../../../lib/member-extras";
import { mix } from "../../../../lib/member-theme";
import { rankAccents, type Rank } from "../../../config/ranks";
import { renderLandscapeIdentity } from "../../../../lib/og/member-landscape";
import { exportFileName, nativeRatio, normalizeExport, sizeOf, type ExportOptions } from "../../../../lib/export-options";
import { toPdf } from "../../../../lib/pdf";
import { zipStore } from "../../../../lib/studio/zip";
import { clientIp, limited } from "../../../../lib/awards/rate";

// Le rendu UHD (4096 × 6144) prend plusieurs secondes : marge confortable sous la limite Vercel.
export const maxDuration = 60;

type Visual = "23" | "45" | "a4";
const BASE: Record<Visual, [number, number]> = { "23": [1080, 1620], "45": [1080, 1350], a4: [1240, 1754] };

/**
 * Place du visuel dans un format qui n'a pas ses proportions : il est rendu nativement à cette
 * taille puis posé sur un fond dans la DA du site (encre, lame oblique, trame, ombre dure).
 * Jamais étiré, jamais recadré.
 */
function slot(format: ExportOptions["format"], W: number, H: number, ratio: number): { cw: number; ch: number; x: number; y: number } {
  let ch: number, cw: number;
  if (format === "landscape") { ch = Math.round(H * 0.84); cw = Math.round(ch * ratio); }
  else if (format === "wallpaper") { cw = Math.round(W * 0.78); ch = Math.round(cw / ratio); }
  else if (format === "a4") { cw = Math.round(W * 0.79); ch = Math.round(cw / ratio); if (ch > H * 0.86) { ch = Math.round(H * 0.86); cw = Math.round(ch * ratio); } }
  else if (format === "story") { cw = Math.round(W * 0.84); ch = Math.round(cw / ratio); if (ch > H * 0.8) { ch = Math.round(H * 0.8); cw = Math.round(ch * ratio); } }
  else { ch = Math.round(H * 0.86); cw = Math.round(ch * ratio); if (cw > W * 0.9) { cw = Math.round(W * 0.9); ch = Math.round(cw / ratio); } }
  // Paysage : carte à gauche, la colonne d'identité prend la droite.
  const x = format === "landscape" ? Math.round(W * 0.07) : Math.round((W - cw) / 2) - Math.round(W * 0.01);
  // Fond mobile : visuel dans le bas (heure et widgets en haut, barre d'accueil en bas).
  const y = format === "wallpaper" ? Math.round(H * 0.36) : Math.round((H - ch) / 2) - Math.round(H * 0.01);
  return { cw, ch, x, y };
}

async function framed(art: Buffer, format: ExportOptions["format"], W: number, H: number, s: { cw: number; ch: number; x: number; y: number }, accent: string, side?: { input: Buffer; left: number; top: number }): Promise<Buffer> {
  const { cw, ch, x, y } = s;
  const k = Math.max(W, H) / 1920;
  const paper = format === "a4";
  const slash = format === "landscape"
    ? `<polygon points="${W * 0.16},0 ${W * 0.42},0 ${W * 0.3},${H} ${W * 0.04},${H}" />`
    : format === "square"
      ? `<polygon points="${W * 0.42},0 ${W},0 ${W},${H * 0.5} ${W * 0.7},${H}" />`
      : `<polygon points="${W * 0.18},0 ${W},0 ${W},${H * 0.62} ${W * 0.62},${H}" />`;
  const sh = Math.round(22 * k);
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><pattern id="d" width="${14 * k}" height="${14 * k}" patternUnits="userSpaceOnUse"><circle cx="${7 * k}" cy="${7 * k}" r="${1.6 * k}" fill="${paper ? "#0d0c10" : "#f3eee2"}" fill-opacity="${paper ? 0.05 : 0.08}"/></pattern></defs>
    <rect width="100%" height="100%" fill="${paper ? "#f4efe4" : "#0d0c10"}"/>
    ${paper ? "" : `<g fill="${accent}" fill-opacity=".9">${slash}</g>`}
    <rect width="100%" height="100%" fill="url(#d)"/>
    <rect x="${x + sh}" y="${y + sh}" width="${cw}" height="${ch}" fill="#000"/>
  </svg>`;
  return sharp(Buffer.from(bg)).composite([{ input: art, left: x, top: y }, ...(side ? [side] : [])]).png().toBuffer();
}

const jpeg = (img: Buffer) => sharp(img).flatten({ background: "#ffffff" }).jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();
const buf = async (r: Response) => Buffer.from(await r.arrayBuffer());

// /api/card/member?id=14&v=<version>&kind=carte|personnage|complete|databook|planche
//   &edition=original|gravure|signature|manga|cinematique|collector|anniversaire|awards (carte)
//   &format=native|portrait23|portrait45|square|story|landscape|wallpaper|a4
//   &res=hd|2k|uhd &face=anime|real|both &type=jpeg|png|pdf [&alpha=1] [&download=1]
// Anciennes adresses (style=planche, format=post|phone|wall|wide, hd=1) toujours acceptées.
export async function GET(req: NextRequest) {
  const t0 = Date.now();
  const { searchParams, origin } = new URL(req.url);
  const id = parseMemberId(searchParams.get("id"));
  if (id === null) return new Response("Identifiant invalide", { status: 400 });

  try {
    const found = await getPublicMember(id);
    if (!found) return new Response("Membre introuvable", { status: 404 });
    const m = found.member;
    const p = (k: string) => searchParams.get(k) ?? undefined;
    const o = normalizeExport({
      kind: p("kind"), edition: p("edition"), format: p("format"), res: p("res"), face: p("face"), type: p("type"),
      alpha: p("alpha"), style: p("style"), hd: p("hd"),
    }, { anime: !!m.animeChar, real: !!m.photo, birthday: !!m.birthday?.trim(), awards: memberAwards(m).length > 0 });

    // Édition demandée mais indisponible (pas d'anniversaire, aucune récompense réelle) :
    // on le dit au lieu de livrer une autre édition sans prévenir.
    const asked = p("edition");
    if (asked && o.kind === "carte" && asked !== o.edition && (asked === "awards" || asked === "anniversaire")) {
      return new Response(asked === "awards" ? "Édition Awards indisponible : aucune récompense réelle sur cette fiche." : "Édition Anniversaire indisponible : date d'anniversaire absente.", { status: 422 });
    }

    // Les grandes résolutions coûtent du calcul : limite par adresse IP (le CDN sert les répétitions).
    if (o.res !== "hd" && limited(`card-export:${clientIp(req.headers)}`, o.res === "uhd" ? 6 : 30, 60_000)) {
      return new Response("Trop de demandes en haute résolution, réessaie dans une minute.", { status: 429, headers: { "Retry-After": "60" } });
    }

    const [W, H] = sizeOf(o);
    const visual: Visual = o.kind === "carte" && o.edition !== "gravure" ? (o.format === "portrait45" ? "45" : "23") : nativeRatio(o.kind, o.edition);
    const [bw, bh] = BASE[visual];
    const fills = o.format === "native" || (o.format === "portrait23" && visual === "23") || (o.format === "portrait45" && visual === "45") || (o.format === "a4" && visual === "a4");
    const s = fills ? null : slot(o.format, W, H, bw / bh);
    const scale = fills ? W / bw : s!.ch / bh;

    const headers: Record<string, string> = { "Cache-Control": SHARE_CACHE };
    const note = (k: string, v: string) => { headers[k] = v; };
    let pages: Buffer[];
    if (o.kind === "complete") {
      const r = await renderPersonnageComplete(m, origin, o.face, scale);
      pages = await Promise.all(r.images.map(buf));
      if (r.fallbacks.length) note("X-Card-Font-Fallback", r.fallbacks.map((f) => `${f.role}:${f.from}>${f.to}`).join(","));
      note("X-Card-Family", r.family);
    } else if (o.kind === "personnage" || o.kind === "databook") {
      const r = o.kind === "personnage" ? await renderPersonnageSignature(m, origin, o.face, scale) : await renderDatabook(m, origin, o.face, scale);
      pages = [await buf(r.image)];
      if (r.fallbacks.length) note("X-Card-Font-Fallback", r.fallbacks.map((f) => `${f.role}:${f.from}>${f.to}`).join(","));
      note("X-Card-Family", r.family);
    } else if (o.kind === "planche") {
      pages = [await buf(await renderMemberPlanche(m, POUVOIRS[m.id] ?? null, origin, o.face, scale))];
    } else if (o.edition === "gravure") {
      pages = [await buf(await renderMemberCard(m, origin, o.face, scale))];
    } else {
      const r = await renderCollectorCard(m, origin, { face: o.face, edition: o.edition, ratio: visual === "45" ? "45" : "23", scale, alpha: o.alpha });
      pages = [await buf(r.image)];
      note("X-Card-Family", r.info.family);
      if (r.info.fontFallbacks.length) note("X-Card-Font-Fallback", r.info.fontFallbacks.map((f) => `${f.role}:${f.from}>${f.to}`).join(","));
      if (r.info.lowRes.length) note("X-Source-Low-Res", r.info.lowRes.map((l) => `${l.face === "réel" ? "reel" : "anime"}:${l.width}/${l.needed}`).join(","));
    }

    if (s) {
      const accent = mix(rankAccents[m.rank as Rank] ?? "#c9a84c", "#0d0c10", 0.1);
      let side: { input: Buffer; left: number; top: number } | undefined;
      if (o.format === "landscape") {
        const k = W / 1920;
        const left = s.x + s.cw + Math.round(110 * k);
        const input = await renderLandscapeIdentity(m, mix(rankAccents[m.rank as Rank] ?? "#c9a84c", "#f4efe4", 0.25), Math.floor((W - left - 90 * k) / k), Math.floor(H / k), k);
        side = { input, left, top: 0 };
      }
      pages = await Promise.all(pages.map(async (pg) => {
        // Le rendu natif tombe à ±1 px de la case : on l'ajuste sans changer les proportions.
        const meta = await sharp(pg).metadata();
        const fit = meta.width === s.cw && meta.height === s.ch ? pg : await sharp(pg).resize(s.cw, s.ch, { fit: "fill" }).toBuffer();
        return framed(fit, o.format, W, H, s, accent, side);
      }));
    }

    // Adresse d'origine (partage, aperçu) : PNG, réponse inchangée.
    const plain = !searchParams.has("kind") && !searchParams.has("type") && !searchParams.has("res") && !searchParams.has("hd");
    // Aperçu du studio : première page, en JPEG (un PDF ou un ZIP ne s'affiche pas dans une image).
    const preview = searchParams.get("preview") === "1";
    if (preview) pages = pages.slice(0, 1);
    const type = plain ? "png" : preview ? (o.alpha ? "png" : "jpeg") : o.type;
    let body: Buffer, ctype: string, ext: string;
    if (type === "pdf") {
      body = await toPdf(pages, `${m.name} · Guilde Otaku`); ctype = "application/pdf"; ext = "pdf";
    } else if (pages.length > 1) {
      const files = await Promise.all(pages.map(async (pg, i) => ({ name: exportFileName(found.member.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), o, `page-${i + 1}.${type === "png" ? "png" : "jpg"}`), data: type === "png" ? pg : await jpeg(pg) })));
      body = zipStore(files); ctype = "application/zip"; ext = "zip";
    } else if (type === "png") {
      body = pages[0]; ctype = "image/png"; ext = "png";
    } else {
      body = await jpeg(pages[0]); ctype = "image/jpeg"; ext = "jpg";
    }

    headers["Content-Type"] = ctype;
    headers["X-Export-Size"] = `${W}x${H}`;
    headers["X-Export-Pages"] = String(pages.length);
    headers["X-Render-Ms"] = String(Date.now() - t0);
    if (searchParams.get("download") === "1") {
      const slug = m.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `membre-${id}`;
      headers["Content-Disposition"] = `attachment; filename="${exportFileName(slug, o, ext)}"`;
    }
    return new Response(new Uint8Array(body), { headers });
  } catch (err) {
    if (err instanceof EditionUnavailable) return new Response(err.message, { status: 422 });
    console.error("[card/member]", err);
    return new Response("Visuel indisponible", { status: 500 });
  }
}
