import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "../../../../lib/auth";
import { getPublicMembers } from "../../../../lib/members-server";
import { computeAffinities, familyOf, sanitizeConfig, DEFAULT_CONFIG, normTitle } from "../../../../lib/affinity";
import { AFFINITY_TAG, affinityInputs } from "../../../../lib/affinity-server";
import { readSetting, writeSetting } from "../../../../lib/site-settings";

// Administration des affinités : réglages (familles, alias, rattachements, masquages, poids)
// et aperçu du calcul sur les vraies fiches.
export const dynamic = "force-dynamic";

const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function GET(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  try {
    const [members, setting] = await Promise.all([getPublicMembers(), readSetting("affinities")]);
    const config = setting.value ? sanitizeConfig(setting.value) : DEFAULT_CONFIG;
    const inputs = await affinityInputs(members);
    // Tous les titres connus (univers des personnages et favoris), avec leur famille détectée.
    const titles = new Map<string, { title: string; uses: number; origin: number; family: string | null }>();
    const add = (title: string, origin: boolean) => {
      const k = normTitle(title); if (!k) return;
      const t = titles.get(k) ?? { title, uses: 0, origin: 0, family: familyOf(title, config)?.id ?? null };
      t.uses++; if (origin) t.origin++;
      titles.set(k, t);
    };
    for (const m of inputs) { if (m.origin) add(m.origin.title, true); for (const w of m.works) add(w.title, false); }
    return NextResponse.json({
      available: setting.available, updatedAt: setting.updatedAt, config,
      members: members.map((m) => ({ id: m.id, name: m.name })),
      titles: [...titles.entries()].map(([key, t]) => ({ key, ...t })).sort((a, b) => b.origin - a.origin || b.uses - a.uses || a.title.localeCompare(b.title, "fr")),
      pairs: computeAffinities(inputs, { ...config, hidden: [] }),
    });
  } catch (e) { return fail(e instanceof Error ? e.message : "Erreur", 500); }
}

export async function PUT(req: NextRequest) {
  const denied = requireAdmin(req); if (denied) return denied;
  let body: unknown;
  try { body = await req.json(); } catch { return fail("Requête illisible."); }
  const config = sanitizeConfig((body as { config?: unknown })?.config);
  try {
    await writeSetting("affinities", config as unknown as Record<string, unknown>);
    try { revalidateTag(AFFINITY_TAG, { expire: 0 }); revalidatePath("/liens"); revalidatePath("/membres/[id]", "page"); } catch { /* hors requête */ }
    return NextResponse.json({ ok: true, config });
  } catch (e) { return fail(e instanceof Error ? e.message : "Erreur", 500); }
}
