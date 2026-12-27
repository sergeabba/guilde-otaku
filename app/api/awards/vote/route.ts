import { NextRequest } from "next/server";
import { body, fail, failFrom, json, sameOrigin, secureCookie } from "../../../../lib/awards/http";
import { clientIp, limited } from "../../../../lib/awards/rate";
import { createVoterSession, readVoterSession, VOTER_COOKIE, VOTER_MAX_AGE } from "../../../../lib/awards/secrets";
import { voterCast, voterGuest, voterLogin, voterMe } from "../../../../lib/awards/server";

// Vote des Awards. Le code personnel n'arrive que dans le corps d'une requête POST (jamais
// dans une adresse, donc jamais dans les journaux d'accès) ; il n'est ni stocké ni journalisé.
export const dynamic = "force-dynamic";

const session = (req: NextRequest) => readVoterSession(req.cookies.get(VOTER_COOKIE)?.value);
const cookieOpts = (maxAge: number) => ({ httpOnly: true, secure: secureCookie(), sameSite: "strict" as const, path: "/api/awards", maxAge });

/** Mon bulletin (mes propres réponses seulement). */
export async function GET(req: NextRequest) {
  const s = session(req);
  if (!s) return json({ voter: null, publicVotingRelease: "4d39e9fe674e4e6aae8a9c1d3de0d07b" });
  try { return json({ voter: await voterMe(s) }); } catch (e) { return failFrom(e); }
}

/** Connexion avec un code : { code, edition? }. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail("Origine refusée.", 403);
  const ip = clientIp(req.headers);
  // 8 essais par 10 minutes et par adresse, 200 par 10 minutes au total : deviner un code est hors de portée.
  if (limited(`aw-login:${ip}`, 8, 600_000) || limited("aw-login:all", 200, 600_000)) return fail("Trop d'essais. Réessaie dans quelques minutes.", 429);
  try {
    const b = await body(req);
    const { session: s, label } = b.guest === true
          ? await voterGuest(b.edition, session(req))
          : await voterLogin(b.code, b.edition);
    const res = json({ ok: true, label });
    res.cookies.set(VOTER_COOKIE, createVoterSession(s), cookieOpts(VOTER_MAX_AGE));
    return res;
  } catch (e) { return failFrom(e); }
}

/** Dépôt du bulletin : { answers: { [categoryId]: réponse | null } }. */
export async function PUT(req: NextRequest) {
  if (!sameOrigin(req)) return fail("Origine refusée.", 403);
  const s = session(req);
  if (!s) return fail("Session de vote absente ou expirée : saisis ton code.", 401);
  if (limited(`aw-cast:${s.voterId}`, 20, 60_000)) return fail("Trop d'envois d'un coup. Réessaie dans une minute.", 429);
  try {
    const b = await body(req);
    return json(await voterCast(s, b.answers));
  } catch (e) { return failFrom(e); }
}

/** Déconnexion du navigateur (le bulletin reste enregistré). */
export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return fail("Origine refusée.", 403);
  const res = json({ ok: true });
  res.cookies.set(VOTER_COOKIE, "", cookieOpts(0));
  return res;
}
