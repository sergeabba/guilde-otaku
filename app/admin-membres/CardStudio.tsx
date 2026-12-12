"use client";
// Atelier « Carte de collection » (administration) : famille artistique, édition, composition,
// couleurs, fond, texture, cadre, motifs, effets, cadrage du portrait, typographie, éléments
// visibles. Aperçu rendu par le vrai moteur (POST /api/admin/card-preview, rien n'est écrit),
// verrou, retour à l'automatique, copier/coller vers une autre fiche, restauration des 5
// réglages précédents. L'enregistrement passe par le bouton « Enregistrer » de la fiche.
import { useEffect, useRef, useState } from "react";
import { Copy, ClipboardPaste, Lock, LockOpen, RotateCcw, History } from "lucide-react";
import {
  ART_FAMILIES, FAMILY_LABEL, CARD_EDITIONS, EDITION_LABEL, EDITION_HINT, COMPOSITIONS, COMPOSITION_LABEL,
  BACKGROUNDS, BACKGROUND_LABEL, CARD_TEXTURES, CARD_TEXTURE_LABEL, FRAMES, FRAME_LABEL, ORNAMENTS, ORNAMENT_LABEL,
  EFFECTS, EFFECT_LABEL, CARD_FONTS, FONT_INFO, ALIGNS, ALIGN_LABEL, VISIBLE_KEYS, VISIBLE_LABEL,
  editionAvailability, hasCardSettings, parseCardDesign, type CardDesign, type CardTypo,
} from "../../lib/card/design";

const CLIP_KEY = "guilde-admin-card-clipboard";
type Face = "anime" | "real";

function Chips<T extends string>({ label, list, labels, value, onPick, auto = true, disabled }: {
  label: string; list: readonly T[]; labels: Record<T, string>; value: T | undefined; onPick: (v: T | undefined) => void; auto?: boolean;
  disabled?: Partial<Record<T, string | null>>;
}) {
  return (
    <div className="am-field">
      <span>{label}</span>
      <div className="am-chips" role="group" aria-label={label}>
        {auto && <button type="button" className="am-chip" aria-pressed={!value} onClick={() => onPick(undefined)}>Automatique</button>}
        {list.map((v) => (
          <button key={v} type="button" className="am-chip" aria-pressed={value === v} disabled={!!disabled?.[v]} title={disabled?.[v] ?? undefined} onClick={() => onPick(v)}>{labels[v]}</button>
        ))}
      </div>
    </div>
  );
}

function Color({ label, value, onChange }: { label: string; value: string | undefined; onChange: (v: string | undefined) => void }) {
  return (
    <div className="am-row" style={{ gap: 10, flexWrap: "wrap" }}>
      <label className="am-row" style={{ gap: 8 }}>
        <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked ? "#e0218a" : undefined)} /> {label}
      </label>
      {value && <span className="am-color"><input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} /><code>{value}</code></span>}
    </div>
  );
}

export default function CardStudio({ memberId, name, card, saved, hasBirthday, hasAwards, onChange }: {
  memberId: number; name: string; card: CardDesign | undefined; saved: CardDesign | undefined;
  hasBirthday: boolean; hasAwards: boolean; onChange: (card: CardDesign | undefined) => void;
}) {
  const d: CardDesign = card ?? {};
  const set = (p: Partial<CardDesign>) => {
    const next = { ...d, ...p };
    for (const k of Object.keys(next) as (keyof CardDesign)[]) if (next[k] === undefined) delete next[k];
    onChange(hasCardSettings(next) || next.history?.length ? next : undefined);
  };
  const setTypo = (p: Partial<CardTypo>) => {
    const t = { ...(d.typo ?? {}), ...p };
    for (const k of Object.keys(t) as (keyof CardTypo)[]) if (t[k] === undefined) delete t[k];
    set({ typo: Object.keys(t).length ? t : undefined });
  };
  const avail = editionAvailability({ birthday: hasBirthday ? "x" : "", awardsCount: hasAwards ? 1 : 0 });
  const [face, setFace] = useState<Face>("anime");
  const [preview, setPreview] = useState<{ url: string; family?: string; source?: string; primary?: string; secondary?: string; ms?: string; warn?: string } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const urlRef = useRef<string | null>(null);
  const key = JSON.stringify({ ...d, history: undefined, updatedAt: undefined });

  // Aperçu en direct, avec un léger délai pour ne pas rendre à chaque frappe.
  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const res = await fetch("/api/admin/card-preview", {
          method: "POST", headers: { "content-type": "application/json" }, signal: ctrl.signal,
          body: JSON.stringify({ id: memberId, design: JSON.parse(key), edition: d.edition ?? "original", face }),
        });
        if (!res.ok) { setStatus(await res.text()); return; }
        const url = URL.createObjectURL(await res.blob());
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        urlRef.current = url;
        const fb = res.headers.get("X-Card-Font-Fallback"), low = res.headers.get("X-Source-Low-Res");
        setPreview({
          url, family: res.headers.get("X-Card-Family") ?? undefined, source: res.headers.get("X-Card-Family-Source") ?? undefined,
          primary: res.headers.get("X-Card-Primary") ?? undefined, secondary: res.headers.get("X-Card-Secondary") ?? undefined,
          ms: res.headers.get("X-Render-Ms") ?? undefined,
          warn: [fb && `Police remplacée pour ce nom (caractères absents) : ${fb}.`, low && `Portrait source en basse résolution : ${low} px.`].filter(Boolean).join(" ") || undefined,
        });
        setStatus(null);
      } catch (e) { if ((e as Error).name !== "AbortError") setStatus("Aperçu indisponible."); }
      finally { setBusy(false); }
    }, 450);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [key, face, memberId, d.edition]);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  const lock = () => {
    if (d.locked) { set({ locked: undefined }); return; }
    // Figer : on inscrit la famille et les couleurs actuellement calculées, pour que ni le thème,
    // ni le portrait, ni un changement de grade ne modifient la carte.
    set({ locked: true, family: d.family ?? (preview?.family as CardDesign["family"]), color: d.color ?? preview?.primary, secondary: d.secondary ?? preview?.secondary });
  };
  const reset = () => onChange(d.history?.length ? { history: d.history } : undefined);
  const restoreSaved = () => onChange(saved);
  const copy = () => {
    const { history: _h, updatedAt: _u, ...rest } = d;
    try { localStorage.setItem(CLIP_KEY, JSON.stringify(rest)); setStatus("Réglages copiés : ouvre une autre fiche et colle-les."); } catch { setStatus("Copie impossible dans ce navigateur."); }
  };
  const paste = () => {
    try {
      const raw = localStorage.getItem(CLIP_KEY);
      const parsed = raw ? parseCardDesign(JSON.parse(raw)) : undefined;
      if (!parsed) { setStatus("Aucun réglage copié."); return; }
      const { history: _h, updatedAt: _u, ...rest } = parsed;
      onChange({ ...rest, ...(d.history?.length ? { history: d.history } : {}) });
      setStatus("Réglages collés (pense à enregistrer).");
    } catch { setStatus("Collage impossible."); }
  };
  const restore = (i: number) => {
    const snap = d.history?.[i];
    if (!snap) return;
    const { updatedAt: _u, ...rest } = snap;
    onChange({ ...rest, history: d.history });
  };
  const dirty = JSON.stringify(card ?? null) !== JSON.stringify(saved ?? null);
  const show = d.show ?? {};

  return (
    <fieldset className="am-fieldset am-cardstudio">
      <legend>Carte de collection</legend>
      <p className="am-intro" style={{ margin: 0 }}>
        Par défaut, tout est automatique : la famille artistique vient du thème du membre, puis de la couleur de son portrait anime ; le grade
        n&apos;apparaît que dans le sceau. Chaque réglage forcé ici prend le dessus.
      </p>

      <div className="am-cs-grid">
        <div className="am-cs-preview">
          <div className="am-cs-frame" data-busy={busy ? "" : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview ? <img src={preview.url} alt={`Aperçu de la carte de ${name || "ce membre"}`} width={1080} height={d.edition === "gravure" ? 1350 : 1620} /> : <span className="gk-skel" aria-hidden="true" />}
          </div>
          <div className="am-chips" role="group" aria-label="Portrait de l'aperçu">
            <button type="button" className="am-chip" aria-pressed={face === "anime"} onClick={() => setFace("anime")}>Portrait anime</button>
            <button type="button" className="am-chip" aria-pressed={face === "real"} onClick={() => setFace("real")}>Photo réelle</button>
          </div>
          <p className="am-hint" aria-live="polite">
            {busy ? "Rendu en cours..." : preview ? `Famille : ${preview.family ? FAMILY_LABEL[preview.family as keyof typeof FAMILY_LABEL] ?? preview.family : "?"}${preview.source === "admin" ? " (forcée)" : preview.source === "theme" ? " (thème)" : preview.source === "portrait" ? " (portrait)" : ""}${preview.ms ? ` · ${preview.ms} ms` : ""}` : ""}
            {d.locked ? " · Verrouillée" : ""}{dirty ? " · Modifications non enregistrées" : ""}
          </p>
          {preview?.warn && <p className="am-hint" style={{ color: "var(--am-red)" }}>{preview.warn}</p>}
          {status && <p className="am-hint" role="status">{status}</p>}
          <div className="am-row am-cs-actions">
            <button type="button" className="am-btn am-btn--sm" onClick={lock} aria-pressed={!!d.locked}>{d.locked ? <Lock size={14} aria-hidden="true" /> : <LockOpen size={14} aria-hidden="true" />} {d.locked ? "Déverrouiller" : "Verrouiller"}</button>
            <button type="button" className="am-btn am-btn--sm" onClick={reset}><RotateCcw size={14} aria-hidden="true" /> Revenir à l&apos;automatique</button>
            <button type="button" className="am-btn am-btn--sm" onClick={restoreSaved} disabled={!dirty}>Annuler les changements</button>
            <button type="button" className="am-btn am-btn--sm" onClick={copy}><Copy size={14} aria-hidden="true" /> Copier</button>
            <button type="button" className="am-btn am-btn--sm" onClick={paste}><ClipboardPaste size={14} aria-hidden="true" /> Coller</button>
          </div>
          {!!d.history?.length && (
            <details className="am-cs-sec">
              <summary><History size={14} aria-hidden="true" /> Réglages précédents ({d.history.length})</summary>
              <ul className="am-cs-hist">
                {d.history.map((h, i) => (
                  <li key={i}>
                    <span>{h.updatedAt ? new Date(h.updatedAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "Sans date"} · {h.family ? FAMILY_LABEL[h.family] : "Famille auto"} · {EDITION_LABEL[h.edition ?? "original"]}</span>
                    <button type="button" className="am-btn am-btn--sm" onClick={() => restore(i)}>Restaurer</button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <div className="am-cs-controls">
          <details className="am-cs-sec" open>
            <summary>Édition et famille</summary>
            <Chips label="Édition affichée sur la fiche" list={CARD_EDITIONS} labels={EDITION_LABEL} value={d.edition} onPick={(edition) => set({ edition })} disabled={avail} />
            <p className="am-hint">{EDITION_HINT[d.edition ?? "original"]}</p>
            <Chips label="Famille artistique" list={ART_FAMILIES} labels={FAMILY_LABEL} value={d.family} onPick={(family) => set({ family })} />
          </details>
          <details className="am-cs-sec">
            <summary>Composition, fond, matière</summary>
            <Chips label="Composition" list={COMPOSITIONS} labels={COMPOSITION_LABEL} value={d.composition} onPick={(composition) => set({ composition })} />
            <Color label="Couleur principale" value={d.color} onChange={(color) => set({ color })} />
            <Color label="Couleur secondaire" value={d.secondary} onChange={(secondary) => set({ secondary })} />
            <Chips label="Fond" list={BACKGROUNDS} labels={BACKGROUND_LABEL} value={d.background} onPick={(background) => set({ background })} />
            <Color label="Couleur de fond" value={d.bgColor} onChange={(bgColor) => set({ bgColor })} />
            <Chips label="Texture" list={CARD_TEXTURES} labels={CARD_TEXTURE_LABEL} value={d.texture} onPick={(texture) => set({ texture })} />
            <Chips label="Cadre" list={FRAMES} labels={FRAME_LABEL} value={d.frame} onPick={(frame) => set({ frame })} />
            <Chips label="Motif" list={ORNAMENTS} labels={ORNAMENT_LABEL} value={d.ornament} onPick={(ornament) => set({ ornament })} />
            <Chips label="Effet" list={EFFECTS} labels={EFFECT_LABEL} value={d.effect} onPick={(effect) => set({ effect })} />
            <label className="am-field am-stat"><span>Intensité des effets <output>{d.intensity ?? 2}</output></span>
              <input type="range" min={0} max={3} step={1} value={d.intensity ?? 2} onChange={(e) => set({ intensity: Number(e.target.value) })} />
            </label>
          </details>
          <details className="am-cs-sec">
            <summary>Cadrage du portrait</summary>
            <label className="am-field am-stat"><span>Horizontal <output>{Math.round(d.focus?.x ?? 50)} %</output></span>
              <input type="range" min={0} max={100} step={1} value={d.focus?.x ?? 50} onChange={(e) => set({ focus: { x: Number(e.target.value), y: d.focus?.y ?? 30 } })} />
            </label>
            <label className="am-field am-stat"><span>Vertical <output>{Math.round(d.focus?.y ?? 30)} %</output></span>
              <input type="range" min={0} max={100} step={1} value={d.focus?.y ?? 30} onChange={(e) => set({ focus: { x: d.focus?.x ?? 50, y: Number(e.target.value) } })} />
            </label>
            <label className="am-field am-stat"><span>Zoom <output>{(d.zoom ?? 1).toFixed(2)}</output></span>
              <input type="range" min={1} max={2} step={0.05} value={d.zoom ?? 1} onChange={(e) => set({ zoom: Number(e.target.value) })} />
            </label>
            <button type="button" className="am-btn am-btn--sm" style={{ justifySelf: "start" }} onClick={() => set({ focus: undefined, zoom: undefined })}>Cadrage automatique</button>
          </details>
          <details className="am-cs-sec">
            <summary>Typographie</summary>
            <Chips label="Police du nom" list={CARD_FONTS} labels={Object.fromEntries(CARD_FONTS.map((f) => [f, FONT_INFO[f].label])) as Record<(typeof CARD_FONTS)[number], string>} value={d.typo?.name} onPick={(name) => setTypo({ name })} />
            <Chips label="Police des titres" list={CARD_FONTS} labels={Object.fromEntries(CARD_FONTS.map((f) => [f, FONT_INFO[f].label])) as Record<(typeof CARD_FONTS)[number], string>} value={d.typo?.title} onPick={(title) => setTypo({ title })} />
            <label className="am-field am-stat"><span>Taille du nom <output>{Math.round((d.typo?.size ?? 1) * 100)} %</output></span>
              <input type="range" min={0.7} max={1.3} step={0.05} value={d.typo?.size ?? 1} onChange={(e) => setTypo({ size: Number(e.target.value) })} />
            </label>
            <label className="am-field am-stat"><span>Interlettrage <output>{d.typo?.tracking ?? "auto"}</output></span>
              <input type="range" min={-4} max={16} step={1} value={d.typo?.tracking ?? 0} onChange={(e) => setTypo({ tracking: Number(e.target.value) })} />
            </label>
            <Color label="Couleur du nom" value={d.typo?.color} onChange={(color) => setTypo({ color })} />
            <Chips label="Alignement" list={ALIGNS} labels={ALIGN_LABEL} value={d.typo?.align} onPick={(align) => setTypo({ align })} />
            <div className="am-row" style={{ gap: 16, flexWrap: "wrap" }}>
              <label className="am-row" style={{ gap: 8 }}><input type="checkbox" checked={d.typo?.outline ?? false} onChange={(e) => setTypo({ outline: e.target.checked || undefined })} /> Contour</label>
              <label className="am-row" style={{ gap: 8 }}><input type="checkbox" checked={d.typo?.shadow ?? true} onChange={(e) => setTypo({ shadow: e.target.checked ? undefined : false })} /> Ombre</label>
            </div>
          </details>
          <details className="am-cs-sec">
            <summary>Éléments visibles</summary>
            <div className="am-cs-show">
              {VISIBLE_KEYS.map((k) => (
                <label key={k} className="am-row" style={{ gap: 8 }}>
                  <input type="checkbox" checked={show[k] ?? true} onChange={(e) => {
                    const s = { ...show, [k]: e.target.checked ? undefined : false };
                    for (const kk of Object.keys(s) as (keyof typeof s)[]) if (s[kk] === undefined) delete s[kk];
                    set({ show: Object.keys(s).length ? s : undefined });
                  }} /> {VISIBLE_LABEL[k]}
                </label>
              ))}
            </div>
          </details>
        </div>
      </div>
    </fieldset>
  );
}
