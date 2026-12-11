import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isAdmin, sanitizeFilename, sniffImage, validateImageFile } from "../../../lib/auth";
import { revalidateTag } from "next/cache";
import { ATELIER_TAG } from "../../../lib/atelier-server";
import { atelierTitles, titleFromFilename } from "../../../lib/atelier-title";
import { getPublicMembers } from "../../../lib/members-server";
import { afficheOf, buildSalles, sanitizeFutilites, DEFAULT_FUTILITES } from "../../../lib/atelier-salles";
import { readSetting } from "../../../lib/site-settings";

const publicMembers = () => getPublicMembers().then((l) => l.map((m) => ({ id: m.id, name: m.name }))).catch(() => [] as { id: number; name: string }[]);
const futilites = () => readSetting("futilites").then((s) => (s.value ? sanitizeFutilites(s.value) : DEFAULT_FUTILITES)).catch(() => DEFAULT_FUTILITES);

/** Salles et affiche de l'exposition, calculées sur les titres définitifs. */
async function withExhibition(images: { filename: string; title: string; category: string }[], members: { id: number; name: string }[]) {
  const config = await futilites();
  const works = images.map((i) => ({ key: i.filename, title: i.title, category: i.category }));
  const day = Math.floor(Date.now() / 86_400_000);
  return { salles: buildSalles(works, members, config), affiche: afficheOf(works, config, day) };
}

/**
 * Données de démonstration, en local seulement (ATELIER_FIXTURE = chemin d'un JSON de lignes
 * { filename, title, category, description }) : images servies par l'URL publique du stockage.
 */
async function devFixture() {
  const path = process.env.ATELIER_FIXTURE;
  if (!path || process.env.NODE_ENV === "production" || !SUPABASE_URL) return null;
  const { readFile } = await import("node:fs/promises");
  const rows = JSON.parse(await readFile(path, "utf8")) as { filename: string; title?: string; category?: string; description?: string; accent?: string }[];
  return rows.map((r) => ({
    id: null, filename: r.filename, url: `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(r.filename)}`,
    title: r.title || "", description: r.description || "", prompt: "", category: r.category || "Création", universe: "Guilde Otaku",
    accent: r.accent || "#8b5cf6", size: "small", has_db_record: true,
  }));
}

// L'accueil affiche ces images : son cache est vidé à chaque écriture.
const refreshHome = () => { try { revalidateTag(ATELIER_TAG, { expire: 0 }); } catch { /* sans effet hors requête */ } };

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const BUCKET = "atelier";

export const config = {
  maxDuration: 60,
};

const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"];
const MAX_DIRECT = 20 * 1024 * 1024;
const EXT_BY_TYPE: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif", "image/avif": ".avif" };

const ALLOWED_PATCH_FIELDS = ["title", "description", "prompt", "category", "universe", "accent", "size"] as const;

function getAdminClient() {
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
}

export async function GET() {
  const fixture = await devFixture().catch(() => null);
  if (fixture) {
    const members = await publicMembers();
    const names = atelierTitles(fixture.map((i) => ({ filename: i.filename, title: i.title })), members.map((m) => m.name));
    fixture.forEach((i, k) => { i.title = names[k]; });
    return NextResponse.json({ images: fixture, ...(await withExhibition(fixture, members)), db_status: "fixture", db_error: null });
  }
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return NextResponse.json({ images: [], db_status: "error", db_error: "Configuration manquante" });
  }

  const adminClient = getAdminClient();

  try {
    // List all files from Supabase Storage
    const { data: files, error: listError } = await adminClient.storage
      .from(BUCKET)
      .list();

    if (listError) {
      // Bucket may not exist yet
      return NextResponse.json({
        images: [],
        db_status: "warning",
        db_error: listError.message,
      });
    }

    // Get Supabase DB metadata
    let dbMeta: { filename: string; [key: string]: unknown }[] = [];
    try {
      const { data } = await adminClient.from("atelier").select("*");
      if (data) dbMeta = data;
    } catch {
      // Table may not exist — not fatal
    }

    const metaMap = new Map(dbMeta.map((m) => [m.filename, m]));

    const imageFiles = (files || []).filter((f: { name: string }) =>
      IMAGE_EXTENSIONS.some((ext) => f.name.toLowerCase().endsWith(ext))
    );

    const storageApi = adminClient.storage.from(BUCKET);

    const images = imageFiles.map((f: { name: string }) => {
      const meta = metaMap.get(f.name);
      const { data: urlData } = storageApi.getPublicUrl(f.name);
      return {
        id: meta?.id || null,
        filename: f.name,
        url: urlData?.publicUrl || `/atelier/${f.name}`,
        title:
          meta?.title ||
          f.name
            .replace(/\.[^.]+$/, "")
            .replace(/[-_]/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase()),
        description: meta?.description || "",
        prompt: meta?.prompt || "",
        category:
          meta?.category ||
          (f.name.toLowerCase().includes("portrait") ? "Portrait" : "Création"),
        universe: meta?.universe || "Guilde Otaku",
        accent: meta?.accent || "#8b5cf6",
        size: meta?.size || "cell-normal",
        has_db_record: !!meta,
      };
    });

    // Titres lisibles : titre saisi s'il est propre, sinon déduit du fichier, sinon « Création n°07 ».
    const members = await publicMembers();
    const names = atelierTitles(images.map((i) => ({ filename: i.filename, title: i.has_db_record ? (i.title as string) : null })), members.map((m) => m.name));
    images.forEach((i, k) => { i.title = names[k]; });
    return NextResponse.json({ images, ...(await withExhibition(images.map((i) => ({ filename: i.filename, title: String(i.title), category: String(i.category) })), members)), db_status: "connected", db_error: null });
  } catch {
    return NextResponse.json(
      { images: [], db_status: "error", db_error: "Erreur serveur" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Configuration manquante" }, { status: 500 });
  }

  // Envoi direct vers le stockage (sans passer par le serveur du site, limité à 4,5 Mo par requête) :
  // 1. { action: "sign" } : le serveur délivre un lien d'envoi temporaire pour un nom contrôlé ;
  // 2. le navigateur envoie l'image directement à Supabase Storage ;
  // 3. { action: "finalize" } : le serveur vérifie le contenu réel, puis enregistre la fiche.
  if ((req.headers.get("content-type") ?? "").includes("application/json")) {
    const body = await req.json().catch(() => null);
    const adminClient = getAdminClient();
    if (body?.action === "sign") {
      const size = Number(body.size);
      if (!Number.isFinite(size) || size <= 0 || size > MAX_DIRECT) return NextResponse.json({ error: `Fichier trop lourd (${Math.round(MAX_DIRECT / 1048576)} Mo au plus).` }, { status: 400 });
      const base = sanitizeFilename(String(body.name ?? "")).replace(/_+/g, "_").replace(/\.[^.]*$/, "") || "creation";
      const ext = EXT_BY_TYPE[String(body.type)];
      if (!ext) return NextResponse.json({ error: "Format non supporté (jpg, png, webp, gif, avif)." }, { status: 400 });
      const name = `${base.slice(0, 80)}-${Date.now().toString(36)}${ext}`;
      const { data, error } = await adminClient.storage.from(BUCKET).createSignedUploadUrl(name);
      if (error || !data) return NextResponse.json({ error: `stockage : ${error?.message ?? "lien d'envoi refusé"}` }, { status: 502 });
      return NextResponse.json({ name, signedUrl: data.signedUrl });
    }
    if (body?.action === "finalize") {
      const name = sanitizeFilename(String(body.name ?? ""));
      if (!name || name !== body.name) return NextResponse.json({ error: "Nom de fichier invalide." }, { status: 400 });
      const { data: blob, error } = await adminClient.storage.from(BUCKET).download(name);
      if (error || !blob) return NextResponse.json({ error: `stockage : ${error?.message ?? "fichier introuvable après l'envoi"}` }, { status: 502 });
      const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
      // Contenu qui n'est pas une image (ou trop lourd) : supprimé aussitôt.
      if (!sniffImage(head) || blob.size > MAX_DIRECT) {
        await adminClient.storage.from(BUCKET).remove([name]);
        return NextResponse.json({ error: "Le fichier envoyé n'est pas une image valide." }, { status: 400 });
      }
      const title = titleFromFilename(name, (await publicMembers()).map((m) => m.name)) ?? "";
      await adminClient.from("atelier").upsert({ filename: name, title, category: name.toLowerCase().includes("portrait") ? "Portrait" : "Création" }, { onConflict: "filename" });
      refreshHome();
      const { data } = adminClient.storage.from(BUCKET).getPublicUrl(name);
      return NextResponse.json({ success: true, results: [{ filename: name, url: data.publicUrl, success: true }] });
    }
    return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  }

  try {
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    if (files.length === 0) {
      const singleFile = formData.get("file") as File | null;
      if (singleFile) files.push(singleFile);
    }
    if (files.length === 0) {
      return NextResponse.json({ error: "Aucun fichier" }, { status: 400 });
    }

    const adminClient = getAdminClient();
    const results: { filename: string; url: string; success: boolean; error?: string }[] = [];

    for (const file of files) {
      const validation = await validateImageFile(file);
      if (!validation.valid) {
        results.push({ filename: file.name, url: "", success: false, error: validation.error });
        continue;
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      let finalName = sanitizeFilename(file.name).replace(/_+/g, "_");
      const put = (name: string) => adminClient.storage.from(BUCKET).upload(name, buffer, { contentType: file.type || "image/jpeg", upsert: true });

      let { error: uploadError } = await put(finalName);
      // Refus sur ce nom précis (fichier verrouillé, nom refusé…) : nouvel essai sous un nom unique.
      if (uploadError) {
        const dot = finalName.lastIndexOf(".");
        const retry = `${(dot > 0 ? finalName.slice(0, dot) : finalName).slice(0, 80)}-${Date.now().toString(36)}${dot > 0 ? finalName.slice(dot) : ".jpg"}`;
        const second = await put(retry);
        if (!second.error) { finalName = retry; uploadError = null; }
        else uploadError = second.error;
      }

      if (uploadError) {
        // Raison exacte du stockage (taille, format, droits…) au lieu d'un message générique.
        console.error("[atelier upload]", finalName, uploadError.message);
        results.push({ filename: finalName, url: "", success: false, error: `stockage : ${uploadError.message}` });
        continue;
      }

      // Nom lisible dès l'envoi (vide si le fichier n'en donne pas : l'affichage numérote).
      const title = titleFromFilename(finalName, (await publicMembers()).map((m) => m.name)) ?? "";

      await adminClient.from("atelier").upsert(
        {
          filename: finalName,
          title,
          category: finalName.toLowerCase().includes("portrait") ? "Portrait" : "Création",
        },
        { onConflict: "filename" }
      );

      const { data } = adminClient.storage.from(BUCKET).getPublicUrl(finalName);
      results.push({ filename: finalName, url: data.publicUrl, success: true });
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    if (successCount) refreshHome();
    return NextResponse.json({
      success: failCount === 0,
      results,
      summary: `${successCount} uploadé(s)${failCount > 0 ? `, ${failCount} échoué(s)` : ""}`,
    });
  } catch {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Supabase env vars missing" }, { status: 500 });
  }

  try {
    const body = await req.json();
    const { filename } = body;
    if (!filename) {
      return NextResponse.json({ error: "Filename manquant" }, { status: 400 });
    }

    const updates: Record<string, unknown> = { filename };
    for (const key of ALLOWED_PATCH_FIELDS) {
      if (body[key] !== undefined) updates[key] = body[key];
    }

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("atelier")
      .upsert(updates, { onConflict: "filename" });
    if (error) throw error;

    refreshHome();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Supabase env vars missing" }, { status: 500 });
  }

  try {
    const { filename } = await req.json();
    if (!filename) {
      return NextResponse.json({ error: "Nom de fichier manquant" }, { status: 400 });
    }

    const adminClient = getAdminClient();

    // Delete from Supabase Storage
    await adminClient.storage.from(BUCKET).remove([filename]);

    // Delete from DB
    await adminClient.from("atelier").delete().eq("filename", filename);

    refreshHome();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
