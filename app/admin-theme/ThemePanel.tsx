"use client";

// Réglages du thème personnel d'un membre (extras.theme). Toute couleur affichée est
// recalculée en direct dans l'aperçu ; les contrastes sont mesurés, jamais supposés.
import { useState } from "react";
import { ImagePlus, Lock, LockOpen, RotateCcw, Sparkles, Trash2, Wand2 } from "lucide-react";
import { Chip } from "../admin-ui/ui";
import {
  AMBIANCES, AMBIANCE_LABEL, ENTRANCES, ENTRANCE_LABEL, MOTIONS, MOTION_LABEL, TEXTURES, TEXTURE_LABEL,
  contrast, type MemberTheme, type ResolvedTheme,
} from "../../lib/member-theme";
import { uploadVisual } from "../../lib/admin-upload-client";

const INTENSITY = ["Discret", "Mesuré", "Affirmé", "Intense"];

export default function ThemePanel({ theme, resolved, portrait, name, onChange, onExtract, extracting, onReplay, notify }: {
  theme: MemberTheme; resolved: ResolvedTheme; portrait: string | null; name: string;
  onChange: (t: MemberTheme) => void; onExtract: () => void; extracting: boolean; onReplay: () => void;
  notify: (m: string, k?: "ok" | "error" | "info") => void;
}) {
  const [uploading, setUploading] = useState(false);
  const set = (p: Partial<MemberTheme>) => onChange({ ...theme, ...p });
  const manual = !!(theme.primary || theme.secondary || theme.accent);
  const bg = resolved.vars["--mt-bg"];
  const colorRow = (k: "primary" | "secondary" | "accent", label: string) => {
    const value = theme[k] ?? resolved[k];
    const ratio = contrast(resolved.vars[`--mt-${k}-text`] ?? value, bg);
    return (
      <label className="tm-color" key={k}>
        <span>{label}</span>
        <input type="color" value={value} onChange={(e) => set({ [k]: e.target.value })} aria-label={`${label} de ${name}`} />
        <code>{value}</code>
        <small className={ratio < 4.5 ? "tm-bad" : ""}>{ratio.toFixed(1)}:1</small>
      </label>
    );
  };

  async function onBgFile(f: File | undefined) {
    if (!f) return;
    setUploading(true);
    try { set({ bgImage: await uploadVisual(f, `fond-${name}`) }); notify("Image de fond envoyée. Pense à enregistrer.", "ok"); }
    catch (e) { notify(e instanceof Error ? e.message : "Envoi impossible", "error"); }
    finally { setUploading(false); }
  }

  return (
    <div className="tm-panel">
      <section className="am-section">
        <h3>Palette</h3>
        <p>Par défaut, les couleurs viennent du <b>portrait anime</b>. Tu peux les reprendre à la main ; un thème verrouillé n&apos;est jamais recalculé quand le portrait change.</p>
        <div className="tm-actions">
          <button type="button" className="am-btn am-btn--sm" onClick={onExtract} disabled={!portrait || extracting}><Wand2 size={16} aria-hidden="true" /> {extracting ? "Analyse…" : "Extraire du portrait"}</button>
          {manual && <button type="button" className="am-btn am-btn--sm" onClick={() => set({ primary: undefined, secondary: undefined, accent: undefined })}><RotateCcw size={16} aria-hidden="true" /> Revenir au portrait</button>}
          <button type="button" className={`am-btn am-btn--sm${theme.locked ? " am-btn--gold" : ""}`} aria-pressed={!!theme.locked} onClick={() => set({ locked: theme.locked ? undefined : true })}>
            {theme.locked ? <Lock size={16} aria-hidden="true" /> : <LockOpen size={16} aria-hidden="true" />} {theme.locked ? "Palette verrouillée" : "Verrouiller"}
          </button>
        </div>
        <div className="tm-colors">
          {colorRow("primary", "Principale")}
          {colorRow("secondary", "Secondaire")}
          {colorRow("accent", "Éclat")}
        </div>
        <p className="tm-hint">Le ratio indiqué est celui du texte coloré sur le fond de la fiche (4,5:1 minimum). Le site éclaircit automatiquement une couleur trop sombre pour le texte.</p>
      </section>

      <section className="am-section">
        <h3>Ambiance</h3>
        <p>Un décor animé propre à chaque famille. C&apos;est ton choix : rien n&apos;est déduit du personnage.</p>
        <div className="tm-chips" role="group" aria-label="Ambiance">
          <Chip active={!theme.ambiance} onClick={() => set({ ambiance: undefined })}>Aucune</Chip>
          {AMBIANCES.map((a) => <Chip key={a} active={theme.ambiance === a} onClick={() => set({ ambiance: a })}>{AMBIANCE_LABEL[a]}</Chip>)}
        </div>
        <label className="tm-range">
          <span>Intensité : <b>{INTENSITY[theme.intensity ?? 2]}</b></span>
          <input type="range" min={0} max={3} step={1} value={theme.intensity ?? 2} onChange={(e) => set({ intensity: Number(e.target.value) })} />
        </label>
      </section>

      <section className="am-section">
        <h3>Matière et mouvement</h3>
        <div className="tm-sub">Texture</div>
        <div className="tm-chips" role="group" aria-label="Texture">
          {TEXTURES.map((t) => <Chip key={t} active={(theme.texture ?? "aucune") === t} onClick={() => set({ texture: t === "aucune" ? undefined : t })}>{TEXTURE_LABEL[t]}</Chip>)}
        </div>
        <div className="tm-sub">Mouvement du décor</div>
        <div className="tm-chips" role="group" aria-label="Mouvement">
          {MOTIONS.map((m) => <Chip key={m} active={(theme.motion ?? "vivant") === m} onClick={() => set({ motion: m === "vivant" ? undefined : m })}>{MOTION_LABEL[m]}</Chip>)}
        </div>
        <div className="tm-sub">Apparition</div>
        <div className="tm-chips" role="group" aria-label="Apparition">
          {ENTRANCES.map((m) => <Chip key={m} active={(theme.entrance ?? "fondu") === m} onClick={() => { set({ entrance: m === "fondu" ? undefined : m }); onReplay(); }}>{ENTRANCE_LABEL[m]}</Chip>)}
          <button type="button" className="am-btn am-btn--sm" onClick={onReplay}><Sparkles size={15} aria-hidden="true" /> Rejouer</button>
        </div>
        <p className="tm-hint">Les visiteurs qui ont demandé moins d&apos;animations voient le décor immobile.</p>
      </section>

      <section className="am-section">
        <h3>Image de fond</h3>
        <p>Facultative : une illustration posée en haut de la fiche, fondue dans les couleurs du membre.</p>
        <div className="tm-actions">
          <label className="am-btn am-btn--sm">
            <ImagePlus size={16} aria-hidden="true" /> {uploading ? "Envoi…" : theme.bgImage ? "Remplacer" : "Choisir une image"}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden disabled={uploading} onChange={(e) => { void onBgFile(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {theme.bgImage && <button type="button" className="am-btn am-btn--sm" onClick={() => set({ bgImage: undefined })}><Trash2 size={16} aria-hidden="true" /> Retirer</button>}
        </div>
      </section>
    </div>
  );
}
