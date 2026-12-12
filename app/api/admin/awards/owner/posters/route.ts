import { NextRequest } from "next/server";
import { fail, failFrom, json, NO_STORE, requireOwner } from "../../../../../../lib/awards/http";
import { awardsStore } from "../../../../../../lib/awards/store";
import { cleanSub, isPosterFormat, ownerPosterList, renderOwnerPoster } from "../../../../../../lib/awards/owner-posters";
import { zipStore } from "../../../../../../lib/studio/zip";
import { clientIp, limited } from "../../../../../../lib/awards/rate";

// Affiches confidentielles des lauréats validés, avant la révélation. Propriétaire seulement
// (session admin + phrase secrète). Lecture seule : rien n'est publié ni modifié.
// GET ?edition=ID                         → inventaire (JSON)
// GET ?edition=ID&category=ID&format=...  → affiche PNG [&face=real][&sub=...][&download=1]
// GET ?edition=ID&zip=1&format=...        → toutes les affiches prêtes, en ZIP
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
    const face = sp.get("face") === "real" ? "real" : "anime";
    const origin = req.nextUrl.origin;
    const store = awardsStore();

    if (sp.has("zip")) {
      const { items, edition } = await ownerPosterList(ed, store);
      const ready = items.filter((i) => i.state === "pret");
      if (!ready.length) return fail("Aucune catégorie validée : rien à exporter.", 409);
      const files: { name: string; data: Buffer }[] = [];
      for (const it of ready) {
        const { png, slug } = await renderOwnerPoster(ed, it.categoryId, { format, face, origin }, store);
        files.push({ name: `${slug}-${format}.png`, data: png });
      }
      await store.audit({ actor: "owner", action: "posters.export", target: String(ed), details: { format, face, count: files.length, zip: true } }).catch(() => undefined);
      return new Response(new Uint8Array(zipStore(files)), { headers: { ...PRIVATE, "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="awards-${edition.year}-affiches-${format}.zip"` } });
    }

    const cat = Number(sp.get("category"));
    if (!Number.isInteger(cat) || cat <= 0) return fail("Catégorie manquante.");
    const sub = cleanSub(sp.get("sub") ?? undefined);
    const { png, slug } = await renderOwnerPoster(ed, cat, { format, face, origin, sub }, store);
    const download = sp.get("download") === "1";
    if (download) await store.audit({ actor: "owner", action: "posters.export", target: String(cat), details: { format, face, zip: false } }).catch(() => undefined);
    return new Response(new Uint8Array(png), {
      headers: { ...PRIVATE, "Content-Type": "image/png", "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${slug}-${format}.png"` },
    });
  } catch (e) { return failFrom(e); }
}
