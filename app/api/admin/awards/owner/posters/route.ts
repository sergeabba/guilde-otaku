import { NextRequest } from "next/server";
import { fail, failFrom, json, NO_STORE, requireOwner } from "../../../../../../lib/awards/http";
import { awardsStore } from "../../../../../../lib/awards/store";
import { cleanSub, isPosterFormat, ownerPosterList, renderOwnerPoster } from "../../../../../../lib/awards/owner-posters";
import { zipStore } from "../../../../../../lib/studio/zip";
import { isComposition, isStyleChoice } from "../../../../../../lib/awards/studio/model";
import { clientIp, limited } from "../../../../../../lib/awards/rate";
import { toPdf } from "../../../../../../lib/pdf";

type OutType = "png" | "jpeg" | "pdf";
const MIME: Record<OutType, string> = { png: "image/png", jpeg: "image/jpeg", pdf: "application/pdf" };
/** Conversion du PNG rendu nativement (aucun redimensionnement) vers le type demandé. */
async function encode(png: Buffer, type: OutType, title: string): Promise<Buffer> {
  if (type === "png") return png;
  if (type === "pdf") return toPdf([png], title);
  const sharp = (await import("sharp")).default;
  return sharp(png).flatten({ background: "#08070a" }).jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer();
}

// Affiches confidentielles des lauréats validés, avant la révélation. Propriétaire seulement
// (session admin + phrase secrète). Lecture seule : rien n'est publié ni modifié.
// GET ?edition=ID                         → inventaire (JSON)
// GET ?edition=ID&category=ID&format=...  → affiche PNG [&face=real|both][&composition=winner|podium]
//                                         [&style=auto|prestige|manga|cinematic|duo][&sub=...][&download=1]
// GET ?edition=ID&zip=1&format=...        → toutes les affiches prêtes, en ZIP
// &type=png|jpeg|pdf (A4 : PDF par défaut). Formats : post, story, wall, square, xl (2160×2700), a4.
export const runtime = "nodejs";
export const maxDuration = 120;
export const dynamic = "force-dynamic";

const PRIVATE = { ...NO_STORE, "Cache-Control": "private, no-store, max-age=0, must-revalidate", "Referrer-Policy": "no-referrer" };

export async function GET(req: NextRequest) {
  const denied = requireOwner(req); if (denied) return denied;
  const sp = req.nextUrl.searchParams;
  const ed = Number(sp.get("edition"));
  if (!Number.isInteger(ed) || ed <= 0) return fail("Édition manquante.");
  try {
    if (!sp.has("category") && !sp.has("zip")) return json(await ownerPosterList(ed));
    if (limited(`aw-oposter:${clientIp(req.headers)}`, 60, 60_000)) return fail("Trop de demandes, réessaie dans une minute.", 429);
    const format = sp.get("format") ?? "post";
    if (!isPosterFormat(format)) return fail("Format inconnu.");
    const rawFace = sp.get("face");
    const face = rawFace === "real" || rawFace === "both" ? rawFace : "anime";
    const rawComposition = sp.get("composition"), rawStyle = sp.get("style");
    const composition = isComposition(rawComposition) ? rawComposition : "winner";
    const style = isStyleChoice(rawStyle) ? rawStyle : "auto";
    const rawType = sp.get("type");
    const type: OutType = rawType === "jpeg" || rawType === "pdf" || rawType === "png" ? rawType : format === "a4" ? "pdf" : "png";
    const origin = req.nextUrl.origin;
    const store = awardsStore();

    if (sp.has("zip")) {
      const { items, edition } = await ownerPosterList(ed, store);
      const ready = items.filter((i) => i.state === "pret");
      if (!ready.length) return fail("Aucune catégorie validée : rien à exporter.", 409);
      const files: { name: string; data: Buffer }[] = [];
      for (const it of ready) {
        const { png, slug } = await renderOwnerPoster(ed, it.categoryId, { format, face, origin, composition, style }, store);
        files.push({ name: `${slug}.${type === "jpeg" ? "jpg" : type}`, data: await encode(png, type, slug) });
      }
      await store.audit({ actor: "owner", action: "posters.export", target: String(ed), details: { format, face, type, composition, style, count: files.length, zip: true } }).catch(() => undefined);
      return new Response(new Uint8Array(zipStore(files)), { headers: { ...PRIVATE, "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="awards-${edition.year}-affiches-${composition === "podium" ? "podium" : "vainqueur"}-${style}-${format}.zip"` } });
    }

    const cat = Number(sp.get("category"));
    if (!Number.isInteger(cat) || cat <= 0) return fail("Catégorie manquante.");
    const sub = cleanSub(sp.get("sub") ?? undefined);
    const { png, slug } = await renderOwnerPoster(ed, cat, { format, face, origin, sub, composition, style }, store);
    const download = sp.get("download") === "1";
    if (download) await store.audit({ actor: "owner", action: "posters.export", target: String(cat), details: { format, face, type, zip: false } }).catch(() => undefined);
    const out = await encode(png, type, slug);
    return new Response(new Uint8Array(out), {
      headers: { ...PRIVATE, "Content-Type": MIME[type], "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${slug}.${type === "jpeg" ? "jpg" : type}"` },
    });
  } catch (e) { return failFrom(e); }
}
