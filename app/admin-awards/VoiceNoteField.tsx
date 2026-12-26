"use client";
// Éditeur administratif de note vocale : glisser-déposer, sélection multiple, extraction audio
// automatique des vidéos (FFmpeg/WASM chargé à la demande), barre de progression, préécoute,
// remplacement et suppression sécurisée du fichier associé.
import { useId, useRef, useState } from "react";
import { FileAudio, Trash2, Upload } from "lucide-react";
import { uploadVoiceNote } from "../../lib/admin-upload-client";
import { prepareVoiceFile } from "../../lib/awards/voice-extract";
import VoiceNotePlayer from "../components/VoiceNotePlayer";

export interface UploadedVoice {
  linkUrl: string;
  suggestedTitle: string;
  duration: number;
  extracted: boolean;
}

export default function VoiceNoteField({
  categoryId,
  value,
  title,
  memberName,
  onChange,
  onMultiUploaded,
}: {
  categoryId: number;
  value: string | null;
  title: string;
  memberName?: string;
  onChange: (linkUrl: string | null, suggestedTitle?: string) => void;
  onMultiUploaded?: (items: UploadedVoice[]) => Promise<void>;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const processOne = async (file: File, idx: number, total: number): Promise<UploadedVoice> => {
    const prefix = total > 1 ? `[${idx + 1}/${total}] ` : "";
    const prepared = await prepareVoiceFile(file, (st, pct) => {
      if (st === "analyse") { setStatus(`${prefix}Analyse du fichier…`); setProgress(10); }
      else if (st === "chargement") { setStatus(`${prefix}Chargement du module d'extraction audio…`); setProgress(25); }
      else if (st === "extraction") {
        setStatus(`${prefix}Extraction de la piste audio (${pct ?? 0} %)…`);
        setProgress(25 + Math.round(((pct ?? 0) / 100) * 50));
      }
    });

    const label = title.trim() || file.name.replace(/\.[^.]+$/, "") || "note-vocale";
    const { path } = await uploadVoiceNote(prepared.file, label, (step) => {
      if (step === "autorisation") { setStatus(`${prefix}Autorisation d'envoi…`); setProgress(80); }
      else if (step === "envoi") { setStatus(`${prefix}Envoi sécurisé vers Supabase…`); setProgress(92); }
    });

    setProgress(100);
    return {
      linkUrl: `/api/awards/voice?path=${encodeURIComponent(path)}&cat=${categoryId}`,
      suggestedTitle: file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 100),
      duration: prepared.duration,
      extracted: prepared.extracted,
    };
  };

  const handleFiles = async (files: FileList | File[] | null) => {
    const list = files ? Array.from(files) : [];
    if (!list.length) return;
    setBusy(true);
    setError(null);
    setProgress(5);
    try {
      if (list.length === 1) {
        const res = await processOne(list[0], 0, 1);
        onChange(res.linkUrl, res.suggestedTitle);
        setStatus(res.extracted ? "Piste audio extraite et enregistrée." : "Fichier audio prêt.");
      } else if (onMultiUploaded) {
        const uploaded: UploadedVoice[] = [];
        for (let i = 0; i < list.length; i++) {
          uploaded.push(await processOne(list[i], i, list.length));
        }
        await onMultiUploaded(uploaded);
        setStatus(`${uploaded.length} notes vocales importées.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible d'importer ce fichier.");
      setStatus(null);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const removeCurrent = async () => {
    if (!value) return;
    const m = /[?&]path=([^&]+)/.exec(value);
    if (m) {
      await fetch(`/api/awards/voice?path=${m[1]}`, { method: "DELETE" }).catch(() => undefined);
    }
    onChange(null);
    setStatus(null);
    setError(null);
  };

  return (
    <div className="am-field aa-voice-field">
      <span id={`${id}-l`}>Fichier audio ou vidéo de la note vocale</span>
      <div
        className={`aa-voice-drop${drag ? " is-drag" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void handleFiles(e.dataTransfer.files);
        }}
      >
        <FileAudio size={24} aria-hidden="true" />
        <div>
          <b>Glisse un ou plusieurs fichiers ici</b>
          <small>
            Audio (MP3, M4A, AAC, WAV, OGG, OPUS) ou vidéo WhatsApp/Discord (MP4, MOV, WEBM).
            La piste audio des vidéos est extraite automatiquement en MP3.
          </small>
        </div>
        <div className="am-row">
          <button type="button" className="am-btn" disabled={busy} onClick={() => input.current?.click()}>
            <Upload size={15} aria-hidden="true" /> {value ? "Remplacer le fichier" : "Choisir un fichier"}
          </button>
          {value && (
            <button type="button" className="am-btn" disabled={busy} onClick={() => void removeCurrent()}>
              <Trash2 size={15} aria-hidden="true" /> Supprimer l&apos;audio
            </button>
          )}
        </div>
        <input
          ref={input}
          id={id}
          aria-labelledby={`${id}-l`}
          type="file"
          multiple={!!onMultiUploaded}
          accept="audio/*,video/mp4,video/quicktime,video/webm,.mp3,.m4a,.aac,.wav,.ogg,.opus,.mp4,.mov,.webm"
          hidden
          onChange={(e) => void handleFiles(e.target.files)}
        />
      </div>

      {busy && (
        <div className="aa-voice-prog" role="status" aria-live="polite">
          <div className="aa-voice-bar"><i style={{ width: `${progress}%` }} /></div>
          <small>{status ?? "Traitement en cours…"}</small>
        </div>
      )}
      {!busy && status && <p className="am-help" role="status">{status}</p>}
      {error && <p className="am-alert am-alert--error" role="alert">{error}</p>}

      {value && (
        <div className="aa-voice-preview">
          <small>Préécoute</small>
          <VoiceNotePlayer
            id={`admin-preview-${categoryId}`}
            src={value}
            title={title || "Préécoute de la note vocale"}
            memberName={memberName}
            compact
          />
        </div>
      )}
    </div>
  );
}
