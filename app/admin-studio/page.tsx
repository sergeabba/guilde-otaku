"use client";

// Creative Studio (admin) : affiches et carrousels de la Guilde (méthode Flyer Carousel adaptée).
// L'aperçu est le rendu serveur exact du fichier téléchargé. Rien n'est jamais publié d'ici :
// le studio ne fait que produire des fichiers. Les carrousels automatiques ne lisent que les
// archives officielles publiques ; aucun résultat confidentiel n'est accessible ici.
/* eslint-disable @next/next/no-img-element -- aperçus en URL blob, portraits déjà recadrés. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Copy, Download, FileArchive, FileText, Images, Plus, Save, Trash2, Wand2, X } from "lucide-react";
import AdminShell from "../admin-ui/AdminShell";
import { Chip, useConfirm, useToast } from "../admin-ui/ui";
import { getAdminHeaders } from "../../lib/admin-fetch";
import { getArchive } from "../../lib/awards/archive-source";
import { primeArchiveClient } from "../../lib/awards/archive-client";
import { palmaresCarousel } from "../../lib/studio/carousel";
import {
  BACKGROUNDS, BACKGROUND_LABEL, COMPOSITION_LABEL, PALETTES, PALETTE_LABEL, STUDIO_FORMATS, STUDIO_FORMAT_IDS, TEMPLATES, TEMPLATE_BY_ID,
  TEXTURES, TEXTURE_LABEL, TYPOS, TYPO_LABEL, defaultSpec, normalizeSpec, slideFileName, slideWarnings,
  type SlideRow, type SlideSpec, type StudioFormat,
} from "../../lib/studio/spec";
import "./admin-studio.css";

interface StudioMember { id: number; name: string; first: string; rank: string; anime: string | null; real: string | null; animePos: string; realPos: string; theme: { primary: string; accent: string } }
interface SavedTemplate { name: string; slides: SlideSpec[] }

const LOCAL_KEY = "gk-studio-templates";
const archiveYearList = () => [...new Set(getArchive().map((e) => e.year))].sort((a, b) => b - a);

function readLocal(): SavedTemplate[] {
  try { const v = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]"); return Array.isArray(v) ? v.map((t) => ({ name: String(t.name ?? ""), slides: (t.slides ?? []).map(normalizeSpec) })).filter((t) => t.name) : []; } catch { return []; }
}
function writeLocal(list: SavedTemplate[]) { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(list)); } catch { /* stockage indisponible */ } }

async function render(slides: SlideSpec[], format: StudioFormat, type: "png" | "jpeg" | "zip" | "pdf", index = 0, preview = false): Promise<Blob> {
  const r = await fetch("/api/admin/studio", { method: "POST", headers: getAdminHeaders(), body: JSON.stringify({ slides, format, type, index, preview }) });
  if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || `Erreur ${r.status}`); }
  return r.blob();
}
function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export default function AdminStudioPage() {
  const [members, setMembers] = useState<StudioMember[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [slides, setSlides] = useState<SlideSpec[]>(() => [defaultSpec("aw-annonce")]);
  const [cur, setCur] = useState(0);
  const [format, setFormat] = useState<StudioFormat>("portrait");
  const [preview, setPreview] = useState<{ url: string; key: string } | null>(null);
  const [previewErr, setPreviewErr] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [gallery, setGallery] = useState<{ url: string; name: string }[] | null>(null);
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState<SavedTemplate[]>([]);
  const [serverStore, setServerStore] = useState(false);
  const [tplName, setTplName] = useState("");
  const [archiveYears, setArchiveYears] = useState(archiveYearList);
  const [year, setYear] = useState(() => archiveYearList()[0] ?? 2025);
  const [confirm, confirmNode] = useConfirm();
  const [notify, toasts] = useToast();

  const s = slides[Math.min(cur, slides.length - 1)];
  const tpl = TEMPLATE_BY_ID.get(s.template) ?? TEMPLATES[0];
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  useEffect(() => { primeArchiveClient().then(() => setArchiveYears(archiveYearList())); }, []);
  useEffect(() => {
    fetch("/api/admin/studio", { cache: "no-store" }).then(async (r) => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
      setMembers(d.members);
      setServerStore(!!d.templates?.available);
      setSaved(d.templates?.available ? d.templates.list.map((t: SavedTemplate) => ({ name: t.name, slides: t.slides.map(normalizeSpec) })) : readLocal());
    }).catch((e) => setLoadErr(e instanceof Error ? e.message : "Chargement impossible."));
  }, []);

  const set = useCallback((patch: Partial<SlideSpec>) => {
    setSlides((list) => list.map((x, i) => (i === cur ? normalizeSpec({ ...x, ...patch }) : x)));
  }, [cur]);

  // Aperçu serveur, relancé 450 ms après la dernière modification.
  const key = JSON.stringify([s, format]);
  const last = useRef("");
  useEffect(() => {
    if (!members.length) return;
    const t = setTimeout(async () => {
      last.current = key;
      setRendering(true);
      try {
        const blob = await render([s], format, "png", 0, true);
        if (last.current !== key) return;
        setPreview((p) => { if (p) URL.revokeObjectURL(p.url); return { url: URL.createObjectURL(blob), key }; });
        setPreviewErr(null);
      } catch (e) {
        if (last.current === key) setPreviewErr(e instanceof Error ? e.message : "Aperçu impossible.");
      } finally {
        if (last.current === key) setRendering(false);
      }
    }, 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, members.length]);

  // ── Carrousel ──
  const move = (d: -1 | 1) => {
    const j = cur + d;
    if (j < 0 || j >= slides.length) return;
    setSlides((l) => { const n = [...l]; [n[cur], n[j]] = [n[j], n[cur]]; return n; });
    setCur(j);
  };
  const duplicate = () => { setSlides((l) => [...l.slice(0, cur + 1), { ...l[cur] }, ...l.slice(cur + 1)]); setCur(cur + 1); };
  const addSlide = () => { setSlides((l) => [...l.slice(0, cur + 1), defaultSpec(s.template), ...l.slice(cur + 1)]); setCur(cur + 1); };
  const remove = async () => {
    if (slides.length === 1) return;
    if (!(await confirm({ title: "Retirer cette diapositive ?", body: "Elle disparaît du carrousel. Les autres restent.", confirmLabel: "Retirer", danger: true }))) return;
    setSlides((l) => l.filter((_, i) => i !== cur));
    setCur((c) => Math.max(0, c - 1));
  };
  const autoPalmares = async () => {
    const list = palmaresCarousel(getArchive(), year, new Set(members.map((m) => m.id)));
    if (!list.length) { notify("Aucune archive pour cette année.", "error"); return; }
    if (slides.length > 1 && !(await confirm({ title: `Remplacer le carrousel par le palmarès ${year} ?`, body: `${list.length} diapositives seront créées à partir des archives officielles publiques. Le carrousel actuel sera remplacé.`, confirmLabel: "Remplacer" }))) return;
    setSlides(list.map(normalizeSpec));
    setCur(0);
    notify(`Palmarès ${year} : ${list.length} diapositives.`);
  };

  // ── Exports ──
  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try { await fn(); } catch (e) { notify(e instanceof Error ? e.message : "Export impossible.", "error"); } finally { setBusy(null); }
  };
  const ext = (t: "png" | "jpeg") => (t === "jpeg" ? "jpg" : "png");
  const downloadOne = (t: "png" | "jpeg") => run(t, async () => save(await render(slides, format, t, cur), slideFileName(s, cur, format, ext(t))));
  const downloadZip = () => run("zip", async () => save(await render(slides, format, "zip"), `guilde-studio-${format}.zip`));
  const downloadPdf = () => run("pdf", async () => save(await render(slides, "a4", "pdf"), "guilde-studio-a4.pdf"));
  // Repli téléphone : les navigateurs mobiles bloquent souvent plusieurs téléchargements ;
  // on affiche chaque image pour l'enregistrer d'un appui long.
  const showAll = () => run("gallery", async () => {
    const out: { url: string; name: string }[] = [];
    for (let i = 0; i < slides.length; i++) out.push({ url: URL.createObjectURL(await render(slides, format, "png", i, true)), name: slideFileName(slides[i], i, format, "png") });
    setGallery(out);
  });
  const closeGallery = () => { gallery?.forEach((g) => URL.revokeObjectURL(g.url)); setGallery(null); };

  // ── Modèles enregistrés ──
  const persist = async (list: SavedTemplate[]) => {
    setSaved(list);
    if (!serverStore) { writeLocal(list); return; }
    const r = await fetch("/api/admin/studio", { method: "PUT", headers: getAdminHeaders(), body: JSON.stringify({ list }) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || `Erreur ${r.status}`); }
  };
  const saveTemplate = () => run("tpl", async () => {
    const name = tplName.trim();
    if (!name) { notify("Donne un nom au modèle.", "error"); return; }
    await persist([...saved.filter((t) => t.name !== name), { name, slides }]);
    setTplName("");
    notify(`Modèle « ${name} » enregistré.`);
  });
  const loadTemplate = (t: SavedTemplate) => { setSlides(t.slides.map(normalizeSpec)); setCur(0); notify(`Modèle « ${t.name} » chargé.`); };
  const deleteTemplate = async (t: SavedTemplate) => {
    if (!(await confirm({ title: `Supprimer le modèle « ${t.name} » ?`, body: "Le carrousel en cours n'est pas touché.", confirmLabel: "Supprimer", danger: true }))) return;
    run("tpl", () => persist(saved.filter((x) => x.name !== t.name)));
  };

  // ── Membres ──
  const [lo, hi] = tpl.members;
  const toggleMember = (id: number) => {
    if (s.memberIds.includes(id)) set({ memberIds: s.memberIds.filter((x) => x !== id) });
    else if (s.memberIds.length < hi) set({ memberIds: [...s.memberIds, id] });
    else notify(`Ce modèle accepte ${hi} membre${hi > 1 ? "s" : ""} au plus.`, "error");
  };
  const found = useMemo(() => {
    const q = query.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    return members.filter((m) => !q || m.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(q)).slice(0, 24);
  }, [members, query]);
  const framingOf = (id: number) => {
    const own = s.framing[String(id)];
    if (own) return own;
    const m = byId.get(id);
    const [x, y] = ((s.face === "real" ? m?.realPos : m?.animePos) ?? "50% 20%").split(/\s+/).map((v) => parseFloat(v));
    return { x: Number.isFinite(x) ? x : 50, y: Number.isFinite(y) ? y : 20, z: 1 };
  };
  const setFraming = (id: number, patch: Partial<{ x: number; y: number; z: number }>) => set({ framing: { ...s.framing, [String(id)]: { ...framingOf(id), ...patch } } });
  const resetFraming = (id: number) => { const f = { ...s.framing }; delete f[String(id)]; set({ framing: f }); };

  const setRow = (i: number, patch: Partial<SlideRow>) => set({ rows: s.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const warnings = slideWarnings(s);
  const [pw, ph] = [STUDIO_FORMATS[format].w, STUDIO_FORMATS[format].h];

  return (
    <AdminShell section="studio" title="Creative Studio"
      intro="Affiches et carrousels de la Guilde, avec les vrais portraits des membres. L'aperçu est le fichier exact qui sera téléchargé. Rien n'est publié d'ici : le studio produit des fichiers, à partager toi-même."
      actions={<>
        <button type="button" className="am-btn am-btn--gold" disabled={!!busy || !members.length} onClick={() => downloadOne("png")}><Download size={16} aria-hidden="true" /> {busy === "png" ? "Rendu…" : "PNG"}</button>
        <button type="button" className="am-btn" disabled={!!busy || !members.length} onClick={() => downloadOne("jpeg")}><Download size={16} aria-hidden="true" /> {busy === "jpeg" ? "Rendu…" : "JPEG"}</button>
      </>}>
      {confirmNode}{toasts}
      {loadErr && <div className="am-alert am-alert--error" role="alert">{loadErr}</div>}

      {/* Bande du carrousel */}
      <section className="st-strip" aria-label="Diapositives du carrousel">
        <ol className="st-slides">
          {slides.map((x, i) => (
            <li key={i}>
              <button type="button" className="st-slide" aria-current={i === cur ? "true" : undefined} onClick={() => setCur(i)}>
                <b>{String(i + 1).padStart(2, "0")}</b>
                <small>{x.kicker || TEMPLATE_BY_ID.get(x.template)?.label}</small>
                <span>{x.headline || TEMPLATE_BY_ID.get(x.template)?.label}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="st-strip-actions">
          <button type="button" className="am-btn am-btn--sm" onClick={() => move(-1)} disabled={cur === 0} aria-label="Déplacer vers la gauche"><ArrowLeft size={16} aria-hidden="true" /></button>
          <button type="button" className="am-btn am-btn--sm" onClick={() => move(1)} disabled={cur === slides.length - 1} aria-label="Déplacer vers la droite"><ArrowRight size={16} aria-hidden="true" /></button>
          <button type="button" className="am-btn am-btn--sm" onClick={addSlide} disabled={slides.length >= 24}><Plus size={16} aria-hidden="true" /> Ajouter</button>
          <button type="button" className="am-btn am-btn--sm" onClick={duplicate} disabled={slides.length >= 24}><Copy size={16} aria-hidden="true" /> Dupliquer</button>
          <button type="button" className="am-btn am-btn--sm am-btn--danger" onClick={remove} disabled={slides.length === 1}><Trash2 size={16} aria-hidden="true" /> Retirer</button>
        </div>
      </section>

      <div className="st-layout">
        {/* Aperçu */}
        <section className="st-stage" aria-label="Aperçu">
          <div className="st-frame" style={{ aspectRatio: `${pw} / ${ph}`, width: `min(100%, calc(68vh * ${(pw / ph).toFixed(4)}))` }} aria-busy={rendering}>
            {preview ? <img src={preview.url} alt={`Aperçu de la diapositive ${cur + 1}`} /> : <span className="st-wait">Préparation de l&apos;aperçu…</span>}
            {rendering && <span className="st-rendering">Rendu…</span>}
          </div>
          {previewErr && <div className="am-alert am-alert--error" role="alert">{previewErr}</div>}
          {warnings.length > 0 && <ul className="st-warn" aria-label="À vérifier">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
          <fieldset className="am-fieldset">
            <legend>Format</legend>
            <div className="am-chips">{STUDIO_FORMAT_IDS.filter((f) => f !== "a4").map((f) => <Chip key={f} active={format === f} onClick={() => setFormat(f)}>{STUDIO_FORMATS[f].label}</Chip>)}</div>
          </fieldset>
          <div className="st-exports">
            <button type="button" className="am-btn" disabled={!!busy} onClick={downloadZip}><FileArchive size={16} aria-hidden="true" /> {busy === "zip" ? "Rendu…" : `Tout en ZIP (${slides.length})`}</button>
            <button type="button" className="am-btn" disabled={!!busy} onClick={downloadPdf}><FileText size={16} aria-hidden="true" /> {busy === "pdf" ? "Rendu…" : "PDF A4"}</button>
            <button type="button" className="am-btn" disabled={!!busy} onClick={showAll}><Images size={16} aria-hidden="true" /> {busy === "gallery" ? "Rendu…" : "Afficher toutes les images"}</button>
          </div>
          <p className="st-note">Sur téléphone, si le ZIP ne s&apos;ouvre pas ou si plusieurs téléchargements sont bloqués, « Afficher toutes les images » permet de les enregistrer une par une d&apos;un appui long. Le PDF est toujours au format A4.</p>
        </section>

        {/* Réglages */}
        <section className="st-controls" aria-label="Réglages de la diapositive">
          <fieldset className="am-fieldset">
            <legend>Modèle</legend>
            <label className="am-field"><span>Type d&apos;affiche</span>
              <select className="am-input" value={s.template} onChange={(e) => { const d = defaultSpec(e.target.value); set({ ...d, memberIds: s.memberIds.slice(0, TEMPLATE_BY_ID.get(e.target.value)?.members[1] ?? 0), framing: s.framing, face: s.face }); }}>
                <optgroup label="Awards">{TEMPLATES.filter((t) => t.family === "awards").map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</optgroup>
                <optgroup label="Communauté">{TEMPLATES.filter((t) => t.family === "communaute").map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</optgroup>
              </select>
            </label>
            <div className="am-field"><span>Composition</span>
              <div className="am-chips">{tpl.compositions.map((c) => <Chip key={c} active={s.composition === c} onClick={() => set({ composition: c })}>{COMPOSITION_LABEL[c]}</Chip>)}</div>
            </div>
          </fieldset>

          {hi > 0 && (
            <fieldset className="am-fieldset">
              <legend>Membres ({s.memberIds.length}/{hi}{lo ? `, ${lo} au moins` : ""})</legend>
              <div className="am-chips">
                <Chip active={s.face === "anime"} onClick={() => set({ face: "anime" })}>Portrait anime</Chip>
                <Chip active={s.face === "real"} onClick={() => set({ face: "real" })}>Photo réelle</Chip>
              </div>
              {s.memberIds.length > 0 && (
                <ul className="st-chosen">
                  {s.memberIds.map((id) => { const m = byId.get(id); const f = framingOf(id); return (
                    <li key={id}>
                      <div className="st-chosen-head">
                        {m && (s.face === "real" ? m.real ?? m.anime : m.anime ?? m.real) ? <img src={(s.face === "real" ? m.real ?? m.anime : m.anime ?? m.real)!} alt="" style={{ objectPosition: `${f.x}% ${f.y}%` }} /> : <span className="st-noface" aria-hidden="true" />}
                        <strong>{m?.name ?? `Membre ${id}`}</strong>
                        <button type="button" className="am-btn am-btn--sm" onClick={() => toggleMember(id)} aria-label={`Retirer ${m?.name ?? id}`}><X size={16} aria-hidden="true" /></button>
                      </div>
                      <div className="st-framing">
                        <label><span>Horizontal</span><input type="range" min={0} max={100} value={f.x} onChange={(e) => setFraming(id, { x: +e.target.value })} /></label>
                        <label><span>Vertical</span><input type="range" min={0} max={100} value={f.y} onChange={(e) => setFraming(id, { y: +e.target.value })} /></label>
                        <label><span>Zoom</span><input type="range" min={1} max={3} step={0.05} value={f.z} onChange={(e) => setFraming(id, { z: +e.target.value })} /></label>
                        {s.framing[String(id)] && <button type="button" className="am-btn am-btn--sm" onClick={() => resetFraming(id)}>Cadrage de la fiche</button>}
                      </div>
                    </li>
                  ); })}
                </ul>
              )}
              <label className="am-field"><span>Chercher un membre</span><input className="am-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom" /></label>
              <div className="st-pick">
                {found.map((m) => (
                  <button type="button" key={m.id} className="st-pick-item" aria-pressed={s.memberIds.includes(m.id)} onClick={() => toggleMember(m.id)}>
                    {m.anime || m.real ? <img src={(m.anime ?? m.real)!} alt="" style={{ objectPosition: m.animePos }} loading="lazy" /> : <span className="st-noface" aria-hidden="true" />}
                    <span>{m.first}</span>
                  </button>
                ))}
              </div>
              <p className="st-note">Seules les fiches publiques sont proposées. Les membres masqués peuvent être cités par leur nom dans les textes, sans portrait.</p>
            </fieldset>
          )}

          <fieldset className="am-fieldset">
            <legend>Textes</legend>
            <label className="am-field"><span>Surtitre</span><input className="am-input" value={s.kicker} maxLength={60} onChange={(e) => set({ kicker: e.target.value })} /></label>
            <label className="am-field"><span>Titre {s.memberIds.length ? "(vide : nom du membre)" : ""}</span><input className="am-input" value={s.headline} maxLength={90} onChange={(e) => set({ headline: e.target.value })} /></label>
            <label className="am-field"><span>Phrase</span><textarea className="am-input" value={s.sub} maxLength={220} rows={2} onChange={(e) => set({ sub: e.target.value })} /></label>
            <div className="st-two">
              <label className="am-field"><span>Pied (date, lieu)</span><input className="am-input" value={s.footer} maxLength={90} onChange={(e) => set({ footer: e.target.value })} /></label>
              <label className="am-field"><span>Édition</span><input className="am-input" value={s.year} inputMode="numeric" maxLength={4} placeholder="2025" onChange={(e) => set({ year: e.target.value.replace(/\D/g, "") })} /></label>
            </div>
            {(tpl.work || s.composition === "affiche") && (
              <label className="am-field"><span>Image d&apos;œuvre (adresse du site ou https)</span><input className="am-input" value={s.imageUrl} maxLength={500} placeholder="/futilites/affiche.jpg" onChange={(e) => set({ imageUrl: e.target.value })} /></label>
            )}
          </fieldset>

          {(s.composition === "liste" || tpl.rows) && (
            <fieldset className="am-fieldset">
              <legend>Lignes de la liste ({s.rows.length}/16)</legend>
              {s.rows.map((r, i) => (
                <div className="st-row" key={i}>
                  <input className="am-input" aria-label={`Ligne ${i + 1} : intitulé`} value={r.label} maxLength={80} placeholder="Catégorie" onChange={(e) => setRow(i, { label: e.target.value })} />
                  <input className="am-input" aria-label={`Ligne ${i + 1} : valeur`} value={r.value} maxLength={120} placeholder="Lauréat ou œuvre" onChange={(e) => setRow(i, { value: e.target.value })} />
                  <button type="button" className="am-btn am-btn--sm" aria-label={`Retirer la ligne ${i + 1}`} onClick={() => set({ rows: s.rows.filter((_, j) => j !== i) })}><X size={16} aria-hidden="true" /></button>
                </div>
              ))}
              <button type="button" className="am-btn am-btn--sm" disabled={s.rows.length >= 16} onClick={() => set({ rows: [...s.rows, { label: "Catégorie", value: "À compléter" }] })}><Plus size={16} aria-hidden="true" /> Ajouter une ligne</button>
            </fieldset>
          )}

          <fieldset className="am-fieldset">
            <legend>Style</legend>
            <label className="am-field"><span>Palette</span>
              <select className="am-input" value={s.palette} onChange={(e) => set({ palette: e.target.value as SlideSpec["palette"] })}>{PALETTES.map((p) => <option key={p} value={p}>{PALETTE_LABEL[p]}</option>)}</select>
            </label>
            {s.palette === "perso" && (
              <div className="st-two">
                <label className="am-field"><span>Couleur principale</span><input type="color" className="st-color" value={s.primary} onChange={(e) => set({ primary: e.target.value })} /></label>
                <label className="am-field"><span>Accent</span><input type="color" className="st-color" value={s.accent} onChange={(e) => set({ accent: e.target.value })} /></label>
              </div>
            )}
            {s.palette === "membre" && !s.memberIds.length && <p className="st-note">Le thème personnel s&apos;applique dès qu&apos;un membre est choisi.</p>}
            <div className="am-field"><span>Fond</span><div className="am-chips">{BACKGROUNDS.map((b) => <Chip key={b} active={s.background === b} onClick={() => set({ background: b })}>{BACKGROUND_LABEL[b]}</Chip>)}</div></div>
            <div className="am-field"><span>Texture</span><div className="am-chips">{TEXTURES.map((t) => <Chip key={t} active={s.texture === t} onClick={() => set({ texture: t })}>{TEXTURE_LABEL[t]}</Chip>)}</div></div>
            <div className="am-field"><span>Typographie</span><div className="am-chips">{TYPOS.map((t) => <Chip key={t} active={s.typo === t} onClick={() => set({ typo: t })}>{TYPO_LABEL[t]}</Chip>)}</div></div>
            <div className="am-chips">
              <Chip active={s.showSeal} onClick={() => set({ showSeal: !s.showSeal })}>Sceau de la Guilde</Chip>
              <Chip active={s.showBrand} onClick={() => set({ showBrand: !s.showBrand })}>Signature « Guilde Otaku »</Chip>
            </div>
          </fieldset>

          <fieldset className="am-fieldset">
            <legend>Carrousel automatique</legend>
            <p className="st-note">Construit à partir des archives officielles publiques : couverture, distinctions majeures, familles, récompenses collectives, œuvres, Jaïze d&apos;Or, conclusion. Les résultats d&apos;une édition en cours ne sont jamais lus ici.</p>
            <div className="am-row">
              <select className="am-input st-year" aria-label="Année du palmarès" value={year} onChange={(e) => setYear(+e.target.value)}>{archiveYears.map((y) => <option key={y} value={y}>{y}</option>)}</select>
              <button type="button" className="am-btn" disabled={!members.length} onClick={autoPalmares}><Wand2 size={16} aria-hidden="true" /> Palmarès {year}</button>
            </div>
          </fieldset>

          <fieldset className="am-fieldset">
            <legend>Modèles enregistrés</legend>
            {!serverStore && <p className="st-note">La table des réglages n&apos;existe pas encore : les modèles sont gardés dans ce navigateur seulement.</p>}
            <div className="am-row">
              <input className="am-input st-grow" aria-label="Nom du modèle" value={tplName} maxLength={60} placeholder="Ex. : Anniversaire doré" onChange={(e) => setTplName(e.target.value)} />
              <button type="button" className="am-btn" disabled={busy === "tpl"} onClick={saveTemplate}><Save size={16} aria-hidden="true" /> Enregistrer</button>
            </div>
            {saved.length > 0 && (
              <ul className="st-saved">
                {saved.map((t) => (
                  <li key={t.name}>
                    <button type="button" className="am-btn am-btn--sm st-grow" onClick={() => loadTemplate(t)}>{t.name} <small>({t.slides.length})</small></button>
                    <button type="button" className="am-btn am-btn--sm am-btn--danger" aria-label={`Supprimer le modèle ${t.name}`} onClick={() => deleteTemplate(t)}><Trash2 size={16} aria-hidden="true" /></button>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        </section>
      </div>

      {gallery && (
        <div className="st-gallery" role="dialog" aria-modal="true" aria-label="Toutes les images">
          <div className="st-gallery-head">
            <strong>Appui long sur une image pour l&apos;enregistrer</strong>
            <button type="button" className="am-btn am-btn--sm" onClick={closeGallery} aria-label="Fermer"><X size={18} aria-hidden="true" /></button>
          </div>
          <div className="st-gallery-list">
            {gallery.map((g) => (
              <figure key={g.name}>
                <img src={g.url} alt={g.name} />
                <figcaption><a href={g.url} download={g.name}>{g.name}</a></figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
