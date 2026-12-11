import { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../../../lib/auth";
import { body, fail, failFrom, json, requireOwner, secureCookie } from "../../../../../lib/awards/http";
import { clientIp, limited } from "../../../../../lib/awards/rate";
import { checkOwnerSecret, createOwnerSession, OWNER_COOKIE, OWNER_MAX_AGE, ownerConfigIssue } from "../../../../../lib/awards/secrets";
import { awardsStore } from "../../../../../lib/awards/store";
import { ownerCeremony, ownerCeremonyReveal, ownerPublish, ownerResults, ownerSyncPalmares, ownerUnvalidate, ownerValidate } from "../../../../../lib/awards/server";
import { tallyCsv } from "../../../../../lib/awards/tally";

// Résultats confidentiels : réservés au propriétaire (session admin + phrase secrète distincte).
export const dynamic = "force-dynamic";
const cookieOpts = (maxAge: number) => ({ httpOnly: true, secure: secureCookie(), sameSite: "strict" as const, path: "/api/admin/awards", maxAge });

/** ?edition=ID[&view=results|ceremony|reveal&category=ID|csv|audit] */
export async function GET(req: NextRequest) {
  const denied = requireOwner(req); if (denied) return denied;
  const sp = req.nextUrl.searchParams;
  const ed = Number(sp.get("edition"));
  const view = sp.get("view") ?? "results";
  try {
    if (view === "audit") return json({ audit: await awardsStore().auditLog(200) });
    if (!Number.isInteger(ed) || ed <= 0) return fail("Édition manquante.");
    if (view === "ceremony") return json(await ownerCeremony(ed));
    if (view === "reveal") {
      const cat = Number(sp.get("category"));
      if (!Number.isInteger(cat) || cat <= 0) return fail("Catégorie manquante.");
      return json(await ownerCeremonyReveal(ed, cat));
    }
    const r = await ownerResults(ed);
    if (view === "csv") {
      await awardsStore().audit({ actor: "owner", action: "results.export", target: String(ed), details: { format: "csv" } });
      return new Response(tallyCsv(r.categories.map((c) => ({ category: c.category.title, t: c.tally }))), {
        headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="awards-${r.edition.slug}-resultats.csv"`, "Cache-Control": "private, no-store, max-age=0" },
      });
    }
    await awardsStore().audit({ actor: "owner", action: "results.view", target: String(ed), details: {} });
    return json(r);
  } catch (e) { return failFrom(e); }
}

const OPS = { validate: ownerValidate, unvalidate: ownerUnvalidate, publish: ownerPublish, sync: ownerSyncPalmares } as const;

export async function POST(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  try {
    const b = await body(req);
    if (b.op === "login") {
      const issue = ownerConfigIssue();
      if (issue) return fail("Accès propriétaire non configuré sur le serveur (variable AWARDS_OWNER_SECRET).", 503);
      const ip = clientIp(req.headers);
      if (limited(`aw-owner:${ip}`, 5, 900_000) || limited("aw-owner:all", 20, 900_000)) return fail("Trop d'essais. Réessaie dans un quart d'heure.", 429);
      const ok = checkOwnerSecret(b.secret);
      await awardsStore().audit({ actor: "owner", action: ok ? "owner.login" : "owner.login_refused", target: null, details: {} }).catch(() => undefined);
      if (!ok) return fail("Phrase secrète incorrecte.", 403);
      const res = json({ ok: true });
      res.cookies.set(OWNER_COOKIE, createOwnerSession()!, cookieOpts(OWNER_MAX_AGE));
      return res;
    }
    if (b.op === "logout") {
      const res = json({ ok: true });
      res.cookies.set(OWNER_COOKIE, "", cookieOpts(0));
      return res;
    }
    const owner = requireOwner(req); if (owner) return owner;
    const op = OPS[b.op as keyof typeof OPS];
    if (!op) return fail("Opération inconnue.");
    const result = await op(b);
    try { revalidatePath("/awards"); } catch { /* sans effet hors requête */ }
    return json({ ok: true, result: result ?? null });
  } catch (e) { return failFrom(e); }
}
