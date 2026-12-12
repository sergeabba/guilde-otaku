import { NextRequest } from "next/server";
import { requireAdmin } from "../../../../lib/auth";
import { getPublicMembers } from "../../../../lib/members-server";
import { getBond } from "../../../../lib/bonds/server";
import {
  BOND_COMPOSITIONS, BOND_FORMATS, BOND_RES, BOND_TYPES, isBondId, parseBondDesign,
  type BondComposition, type BondFace, type BondFormat, type BondRes, type BondType,
} from "../../../../lib/bonds/model";
import { renderBondCard } from "../../../../lib/og/bond-card";
import { encodeBond, infoHeaders } from "../../../../lib/bonds/export";

export const runtime = "nodejs";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "private, no-store" };
const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d);

// Aperçu et téléchargement depuis l'administration, avec des réglages NON enregistrés.
// Porte aussi sur les liens en brouillon (jamais exposés au public par cette route : admin seulement).
export async function POST(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!b || !isBondId(b.id)) return new Response("Identifiant invalide.", { status: 400, headers: NO_STORE });
  const design = parseBondDesign(b.design ?? {}) ?? {};
  const format = pick<BondFormat>(BOND_FORMATS, b.format, "native");
  const res = pick<BondRes>(BOND_RES, b.res, "hd");
  const type = pick<BondType>(BOND_TYPES, b.type, "jpeg");
  const composition = pick<BondComposition | "">([...BOND_COMPOSITIONS, ""], b.composition, "") || undefined;
  const faces = (design.faces ?? {}) as Record<string, BondFace>;
  try {
    const members = await getPublicMembers();
    const found = await getBond(b.id, { publicOnly: false, members });
    if (!found) return new Response("Lien introuvable (un membre est peut-être masqué).", { status: 404, headers: NO_STORE });
    const t0 = Date.now();
    const { png, info } = await renderBondCard({ bond: found.bond, design, members: new Map(members.map((m) => [m.id, m])), origin: req.nextUrl.origin, format, res, faces, composition });
    const { body, ctype } = await encodeBond(png, format === "a4" ? "pdf" : type, found.bond.name ?? found.bond.id);
    return new Response(new Uint8Array(body), { headers: { ...NO_STORE, ...infoHeaders(info), "Content-Type": ctype, "X-Render-Ms": String(Date.now() - t0) } });
  } catch (err) {
    console.error("[admin/bond-preview]", (err as Error).message);
    return new Response("Rendu impossible.", { status: 500, headers: NO_STORE });
  }
}
