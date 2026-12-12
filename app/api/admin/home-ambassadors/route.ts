import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin } from "../../../../lib/auth";
import { readSetting, writeSetting } from "../../../../lib/site-settings";
import { AMBASSADORS_KEY, AMBASSADORS_TAG, parseAmbassadors } from "../../../../lib/home/ambassadors";

const NO_STORE = { "Cache-Control": "no-store" };

// Ambassadeurs des rubriques (admin seulement).
export async function GET(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const s = await readSetting(AMBASSADORS_KEY);
    return NextResponse.json({ available: s.available, list: parseAmbassadors(s.value), updatedAt: s.updatedAt }, { headers: NO_STORE });
  } catch (err) {
    console.error("[admin/home-ambassadors]", (err as Error).message);
    return NextResponse.json({ error: "Lecture des ambassadeurs impossible." }, { status: 500, headers: NO_STORE });
  }
}

export async function PUT(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  const list = parseAmbassadors(body);
  try {
    const s = await readSetting(AMBASSADORS_KEY);
    if (!s.available) return NextResponse.json({ error: "La table site_settings est introuvable : lance d'abord sa migration." }, { status: 409, headers: NO_STORE });
    await writeSetting(AMBASSADORS_KEY, { list });
    revalidateTag(AMBASSADORS_TAG, { expire: 0 });
    return NextResponse.json({ ok: true, list }, { headers: NO_STORE });
  } catch (err) {
    console.error("[admin/home-ambassadors]", (err as Error).message);
    return NextResponse.json({ error: (err as Error).message }, { status: 500, headers: NO_STORE });
  }
}
