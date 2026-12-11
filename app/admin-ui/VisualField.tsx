"use client";
// Champ « visuel » de l'administration : coller une adresse OU envoyer une image depuis
// l'ordinateur ou le téléphone (photothèque, appareil photo), avec aperçu immédiat.
// L'image part directement vers le stockage existant (compartiment guilde-images,
// dossier visuels/) : rien n'est écrit en base tant que le formulaire n'est pas enregistré.
import { useId, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { uploadVisual } from "../../lib/admin-upload-client";

const STEP: Record<string, string> = { compression: "Préparation…", autorisation: "Autorisation…", envoi: "Envoi…" };

export function VisualField({ label, value, onChange, uploadName, placeholder, hint, maxLength = 500, ratio = "4 / 5" }: {
  label: string; value: string | null; onChange: (v: string | null) => void; uploadName: string;
  placeholder?: string; hint?: string; maxLength?: number; ratio?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [broken, setBroken] = useState<string | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const url = await uploadVisual(file, uploadName, (s) => setStep(STEP[s]));
      onChange(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Envoi impossible");
    } finally {
      setStep(null);
      if (input.current) input.current.value = "";
    }
  }

  const video = !!value && /\.(mp4|webm|mov)(\?|$)/i.test(value);
  const shown = value && !video && broken !== value ? value : null;
  return (
    <div className="am-field am-visual">
      <span id={`${id}-l`}>{label}</span>
      <div className="am-visual-row">
        <div className="am-visual-thumb" style={{ aspectRatio: ratio }} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- aperçu d'une adresse libre, hors optimiseur */}
          {shown ? <img src={shown} alt="" onError={() => setBroken(value)} /> : video ? <span className="am-hint">Vidéo</span> : <ImagePlus size={22} />}
        </div>
        <div className="am-visual-main">
          <input id={id} aria-labelledby={`${id}-l`} className="am-input" value={value ?? ""} maxLength={maxLength} inputMode="url"
            onChange={(e) => { setBroken(null); onChange(e.target.value.trim() || null); }} placeholder={placeholder ?? "https://… ou /images/…"} />
          <div className="am-visual-actions">
            <button type="button" className="am-btn" onClick={() => input.current?.click()} disabled={!!step} aria-busy={!!step}>
              <ImagePlus size={16} aria-hidden="true" /> {step ?? "Envoyer une image"}
            </button>
            {value && (
              <button type="button" className="am-btn" onClick={() => { onChange(null); setBroken(null); }} aria-label={`Retirer : ${label}`}>
                <Trash2 size={16} aria-hidden="true" /> Retirer
              </button>
            )}
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden onChange={(e) => pick(e.target.files?.[0])} />
          </div>
          {broken === value && value && <p className="am-visual-msg" role="status">Cette adresse ne donne pas d&apos;image lisible.</p>}
          {error && <p className="am-visual-msg" role="alert">{error}</p>}
          {hint && !error && <p className="am-hint">{hint}</p>}
        </div>
      </div>
    </div>
  );
}
