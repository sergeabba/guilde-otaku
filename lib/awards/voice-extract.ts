// Extraction et normalisation audio côté navigateur (admin uniquement).
// Ne doit JAMAIS être importé sur les pages publiques : FFmpeg/WASM est chargé à la demande
// uniquement lorsqu'une vidéo (MP4, MOV, WEBM) ou un format non universel (OGG, OPUS) est importé.

export const VOICE_MAX_BYTES = 20 * 1024 * 1024; // 20 Mo
export const VOICE_MAX_VIDEO_BYTES = 80 * 1024 * 1024; // 80 Mo avant extraction
export const VOICE_MAX_DURATION_SEC = 300; // 5 minutes max pour une note vocale

const AUDIO_EXTS = new Set(["mp3", "m4a", "aac", "wav", "ogg", "opus", "webm"]);
const VIDEO_EXTS = new Set(["mp4", "mov", "webm", "m4v"]);
const UNIVERSAL_AUDIO_EXTS = new Set(["mp3", "m4a", "aac"]);

export function classifyVoiceFile(file: File): { kind: "audio" | "video"; ext: string } | { error: string } {
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  const mime = (file.type || "").split(";")[0].trim().toLowerCase();

  if (mime.startsWith("video/") || VIDEO_EXTS.has(ext)) {
    if (ext === "webm" && mime.startsWith("audio/")) {
      if (file.size > VOICE_MAX_BYTES) return { error: "Fichier audio trop lourd (20 Mo max)." };
      return { kind: "audio", ext: "webm" };
    }
    if (file.size > VOICE_MAX_VIDEO_BYTES) return { error: "Vidéo trop lourde (80 Mo max avant extraction)." };
    return { kind: "video", ext: ext || "mp4" };
  }

  if (mime.startsWith("audio/") || AUDIO_EXTS.has(ext)) {
    if (file.size > VOICE_MAX_BYTES) return { error: "Fichier audio trop lourd (20 Mo max)." };
    return { kind: "audio", ext: ext || "mp3" };
  }

  return { error: "Format non pris en charge. Utilise MP3, M4A, AAC, WAV, OGG, OPUS ou une vidéo MP4, MOV, WEBM." };
}

/** Mesure la durée d'un fichier audio/vidéo dans le navigateur (0 si indéterminable). */
export async function probeMediaDuration(file: Blob, isVideo: boolean): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = document.createElement(isVideo ? "video" : "audio");
    el.preload = "metadata";
    const done = (d: number) => {
      URL.revokeObjectURL(url);
      el.removeAttribute("src");
      resolve(Number.isFinite(d) && d > 0 ? d : 0);
    };
    el.onloadedmetadata = () => done(el.duration);
    el.onerror = () => done(0);
    el.src = url;
  });
}

let ffmpegPromise: Promise<import("@ffmpeg/ffmpeg").FFmpeg> | null = null;

async function getFFmpeg(onLog?: (msg: string) => void) {
  if (!ffmpegPromise) {
    ffmpegPromise = (async () => {
      const [{ FFmpeg }, { toBlobURL }] = await Promise.all([
        import("@ffmpeg/ffmpeg"),
        import("@ffmpeg/util"),
      ]);
      const ff = new FFmpeg();
      if (onLog) ff.on("log", ({ message }) => onLog(message));

      const bases = [
        "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd",
        "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd",
      ];
      let loaded = false;
      for (const base of bases) {
        try {
          await ff.load({
            coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"),
            wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm"),
          });
          loaded = true;
          break;
        } catch {
          // Essaie le CDN suivant
        }
      }
      if (!loaded) throw new Error("Impossible de charger le module d'extraction audio.");
      return ff;
    })().catch((e) => {
      ffmpegPromise = null;
      throw e;
    });
  }
  return ffmpegPromise;
}

export interface PreparedVoice {
  file: File;
  duration: number;
  extracted: boolean;
  originalFormat: string;
}

/**
 * Prépare une note vocale pour l'envoi :
 * - Si c'est une vidéo (MP4, MOV, WEBM) ou un format non universel sur Safari/iOS (OGG, OPUS, WEBM, WAV > 4 Mo),
 *   extrait/convertit la piste audio en MP3 128 kbps sans altérer la vitesse ni la tonalité.
 * - Si c'est déjà un MP3/M4A/AAC, vérifie la durée et le conserve tel quel.
 */
export async function prepareVoiceFile(
  file: File,
  onStatus?: (status: "analyse" | "chargement" | "extraction", progress?: number) => void,
): Promise<PreparedVoice> {
  if (file.size <= 0) throw new Error("Le fichier sélectionné est vide.");
  const cls = classifyVoiceFile(file);
  if ("error" in cls) throw new Error(cls.error);

  onStatus?.("analyse");
  const duration = await probeMediaDuration(file, cls.kind === "video");
  if (duration > VOICE_MAX_DURATION_SEC) {
    throw new Error(`La note vocale dépasse la durée maximale autorisée (${Math.floor(VOICE_MAX_DURATION_SEC / 60)} min).`);
  }

  const needsTranscode =
    cls.kind === "video" ||
    !UNIVERSAL_AUDIO_EXTS.has(cls.ext) && !(cls.ext === "wav" && file.size <= 4 * 1024 * 1024);

  if (!needsTranscode) {
    return { file, duration, extracted: false, originalFormat: cls.ext.toUpperCase() };
  }

  onStatus?.("chargement", 0);
  const ff = await getFFmpeg();
  const { fetchFile } = await import("@ffmpeg/util");

  onStatus?.("extraction", 5);
  const onProg = ({ progress }: { progress: number }) => {
    onStatus?.("extraction", Math.min(99, Math.max(5, Math.round(progress * 100))));
  };
  ff.on("progress", onProg);

  const inName = `in_${Date.now()}.${cls.ext}`;
  const outName = `out_${Date.now()}.mp3`;
  try {
    await ff.writeFile(inName, await fetchFile(file));
    const code = await ff.exec([
      "-i", inName,
      "-vn",
      "-c:a", "libmp3lame",
      "-b:a", "128k",
      "-ar", "44100",
      outName,
    ]);
    if (code !== 0) {
      throw new Error("Ce fichier ne contient pas de piste audio exploitable.");
    }
    const raw = await ff.readFile(outName);
    const bytes = raw instanceof Uint8Array ? raw : new TextEncoder().encode(String(raw));
    if (bytes.byteLength < 512) {
      throw new Error("Aucune piste audio n'a pu être extraite de ce fichier.");
    }
    const baseName = file.name.replace(/\.[^.]+$/, "") || "note-vocale";
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const mp3File = new File([copy.buffer], `${baseName}.mp3`, { type: "audio/mpeg" });
    if (mp3File.size > VOICE_MAX_BYTES) {
      throw new Error("L'audio extrait dépasse 20 Mo.");
    }
    const outDur = duration || (await probeMediaDuration(mp3File, false));
    onStatus?.("extraction", 100);
    return { file: mp3File, duration: outDur, extracted: true, originalFormat: cls.ext.toUpperCase() };
  } finally {
    ff.off("progress", onProg);
    await ff.deleteFile(inName).catch(() => undefined);
    await ff.deleteFile(outName).catch(() => undefined);
  }
}
