import { NextRequest } from "next/server";
import { requireAdmin } from "../../../../lib/auth";
import { getPublicMember, parseMemberId } from "../../../../lib/members-server";
import { CARD_EDITIONS, parseCardDesign, type CardEdition } from "../../../../lib/card/design";
import { EditionUnavailable, renderCollectorCard } from "../../../../lib/og/collector-card";
import { renderMemberCard } from "../../../../lib/og/member-art";

export const runtime = "nodejs";
export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "private, no-store" };

// Aperçu en direct de la carte de collection avec des réglages NON enregistrés (admin seulement).
// Rien n'est écrit : on rend la fiche publique avec extras.card remplacé par le brouillon.
export async function POST(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null) as { id?: unknown; design?: unknown; edition?: unknown; face?: unknown } | null;
  const id = parseMemberId(String(body?.id ?? ""));
  if (!id) return new Response("Identifiant invalide.", { status: 400, headers: NO_STORE });
  const design = parseCardDesign(body?.design ?? {}) ?? {};
  const edition: CardEdition = (CARD_EDITIONS as readonly string[]).includes(String(body?.edition)) ? (body!.edition as CardEdition) : design.edition ?? "original";
  const face = body?.face === "real" ? "real" : body?.face === "anime" ? "anime" : undefined;
  try {
    const found = await getPublicMember(id);
    if (!found) return new Response("Fiche masquée ou introuvable : l'aperçu porte sur les fiches publiées.", { status: 404, headers: NO_STORE });
    const m = { ...found.member, extras: { ...(found.member.extras ?? {}), card: design } };
    const t0 = Date.now();
    if (edition === "gravure") {
      const img = await renderMemberCard(m, req.nextUrl.origin, face);
      return new Response(img.body, { headers: { ...NO_STORE, "content-type": "image/png", "X-Render-Ms": String(Date.now() - t0) } });
    }
    const { image, info } = await renderCollectorCard(m, req.nextUrl.origin, { face, edition, design });
    return new Response(image.body, {
      headers: {
        ...NO_STORE, "content-type": "image/png", "X-Render-Ms": String(Date.now() - t0),
        "X-Card-Family": info.family, "X-Card-Family-Source": info.familySource,
        "X-Card-Primary": info.primary, "X-Card-Secondary": info.secondary,
        ...(info.fontFallbacks.length ? { "X-Card-Font-Fallback": info.fontFallbacks.map((f) => `${f.role}:${f.from}>${f.to}`).join(",") } : {}),
        ...(info.lowRes.length ? { "X-Source-Low-Res": info.lowRes.map((l) => `${l.face}:${l.width}`).join(",") } : {}),
      },
    });
  } catch (err) {
    if (err instanceof EditionUnavailable) return new Response(err.message, { status: 422, headers: NO_STORE });
    console.error("[admin/card-preview]", (err as Error).message);
    return new Response("Rendu impossible.", { status: 500, headers: NO_STORE });
  }
}
