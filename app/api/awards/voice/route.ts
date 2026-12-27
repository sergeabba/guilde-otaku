import { voiceLinkMatches } from "../../../../lib/awards/voice-link";
import { NextRequest, NextResponse } from "next/server";
import { isAdmin, requireAdmin } from "../../../../lib/auth";
import { UPLOAD_BUCKET } from "../../../../lib/admin-upload";
import { getServiceClient, SERVICE_KEY_MISSING } from "../../../../lib/supabase-admin";
import { nomineesVisible, PRIVATE_CAT } from "../../../../lib/awards/server";
import { awardsStore } from "../../../../lib/awards/store";

// Diffusion sécurisée des notes vocales des Awards.
// Les notes vocales non publiées (brouillon / masquées) ne sont accessibles qu'à l'administrateur.
// Supporte les requêtes Range (indispensable pour Safari / iPhone).
export const dynamic = "force-dynamic";

const VOICE_PATH_RE = /^awards-voices\/[a-z0-9_.-]+\.(mp3|m4a|aac|ogg|opus|wav|webm)$/i;
const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const path = sp.get("path") ?? "";
  if (!VOICE_PATH_RE.test(path)) {
    return NextResponse.json({ error: "Chemin audio invalide." }, { status: 400, headers: NO_STORE });
  }

  const admin = isAdmin(req);
  if (!admin) {
    const catId = Number(sp.get("cat"));
    if (!Number.isInteger(catId) || catId <= 0) {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403, headers: NO_STORE });
    }
    const store = awardsStore();
    const editions = await store.editions();
    let allowed = false;
    for (const e of editions) {
      if (e.status === "draft") continue;
      const cats = await store.categories(e.id);
      const cat = cats.find((c) => c.id === catId);
      if (!cat) continue;
      if (!PRIVATE_CAT.has(cat.status) && nomineesVisible(e, cat)) {
        const noms = await store.nominees([cat.id]);
        allowed = noms.some((n) => !n.withdrawn && voiceLinkMatches(n.linkUrl, path));
      }
      break;
    }
    if (!allowed) {
      return NextResponse.json({ error: "Note vocale non publiée." }, { status: 403, headers: NO_STORE });
    }
  }

  const client = getServiceClient();
  if (!client) return NextResponse.json({ error: SERVICE_KEY_MISSING }, { status: 503, headers: NO_STORE });

  const { data, error } = await client.storage.from(UPLOAD_BUCKET).createSignedUrl(path, 300);
  if (error || !data?.signedUrl) {
    return NextResponse.json({ error: "Note vocale introuvable." }, { status: 404, headers: NO_STORE });
  }

  const range = req.headers.get("range");
  const upstream = await fetch(data.signedUrl, {
    headers: range ? { Range: range } : undefined,
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);

  if (!upstream || (!upstream.ok && upstream.status !== 206)) {
    return NextResponse.json({ error: "Lecture audio indisponible." }, { status: 502, headers: NO_STORE });
  }

  const headers = new Headers(NO_STORE);
  headers.set("Content-Type", upstream.headers.get("content-type") || "audio/mpeg");
  headers.set("Accept-Ranges", upstream.headers.get("accept-ranges") || "bytes");
  const len = upstream.headers.get("content-length");
  if (len) headers.set("Content-Length", len);
  const cr = upstream.headers.get("content-range");
  if (cr) headers.set("Content-Range", cr);

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers,
  });
}

/** Suppression d'un fichier audio temporaire ou remplacé (admin uniquement). */
export async function DELETE(req: NextRequest) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const path = req.nextUrl.searchParams.get("path") ?? "";
  if (!VOICE_PATH_RE.test(path)) {
    return NextResponse.json({ error: "Chemin audio invalide." }, { status: 400, headers: NO_STORE });
  }
  const client = getServiceClient();
  if (!client) return NextResponse.json({ error: SERVICE_KEY_MISSING }, { status: 503, headers: NO_STORE });
  await client.storage.from(UPLOAD_BUCKET).remove([path]).catch(() => undefined);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
