import { NextRequest } from "next/server";
import { fail, failFrom, json, sameOrigin } from "../../../../lib/awards/http";
import { seedDemo, type DemoState } from "../../../../lib/awards/demo";
import { demoEnabled } from "../../../../lib/awards/store";

// Démonstration locale uniquement (NODE_ENV différent de production ET AWARDS_DEMO=1).
// En production cette route répond 404 sans rien faire.
export const dynamic = "force-dynamic";
const STATES: DemoState[] = ["soon", "nominations", "voting", "closed", "results", "edition2026"];

export async function POST(req: NextRequest) {
  if (!demoEnabled()) return fail("Not found", 404);
  if (!sameOrigin(req)) return fail("Origine refusée.", 403);
  const b = await req.json().catch(() => ({}));
  const state = STATES.includes(b?.state) ? (b.state as DemoState) : "voting";
  try { const { codes } = await seedDemo(state); return json({ ok: true, state, codes }); } catch (e) { return failFrom(e); }
}
