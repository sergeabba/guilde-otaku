// Aides communes aux routes API des Awards.
import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "../auth";
import { OWNER_COOKIE, verifyOwnerSession } from "./secrets";
import { AwardsError } from "./server";

if (typeof window !== "undefined") throw new Error("Réservé au serveur.");

// Rien des Awards ne doit être mis en cache par un intermédiaire (ni CDN, ni navigateur partagé).
export const NO_STORE = { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex" };

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: NO_STORE });
export const fail = (error: string, status = 400, extra: Record<string, unknown> = {}) => json({ error, ...extra }, status);

/** Erreur métier : message affichable. Toute autre erreur : message générique (le détail reste au serveur). */
export function failFrom(e: unknown) {
  if (e instanceof AwardsError) return fail(e.message, e.status, "fields" in e ? { fields: (e as AwardsError & { fields: unknown }).fields } : {});
  const msg = e instanceof Error ? e.message : "";
  if (/tables des Awards n'existent pas/.test(msg)) return fail(msg, 503);
  console.error("[awards]", msg.replace(/GO-[A-Z0-9-]{14}/g, "GO-****"));
  return fail("Erreur serveur.", 500);
}

/** Écriture authentifiée par cookie : seulement depuis ce site. */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (origin) { try { if (new URL(origin).origin !== req.nextUrl.origin) return false; } catch { return false; } }
  return req.headers.get("sec-fetch-site") !== "cross-site";
}

export async function body(req: NextRequest): Promise<Record<string, unknown>> {
  const text = await req.text().catch(() => "");
  if (text.length > 64_000) throw new AwardsError("Requête trop volumineuse.", 413);
  try { const o = JSON.parse(text || "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch { throw new AwardsError("Requête illisible."); }
}

/** Le propriétaire : une session admin ET la session propriétaire distincte. */
export function isOwner(req: NextRequest): boolean {
  return isAdmin(req) && verifyOwnerSession(req.cookies.get(OWNER_COOKIE)?.value);
}

export function requireOwner(req: NextRequest): NextResponse | null {
  if (!isAdmin(req)) return fail("Unauthorized", 401);
  if (!verifyOwnerSession(req.cookies.get(OWNER_COOKIE)?.value)) return fail("Accès réservé au propriétaire.", 403, { owner: false });
  return null;
}

export const secureCookie = () => process.env.NODE_ENV === "production";
