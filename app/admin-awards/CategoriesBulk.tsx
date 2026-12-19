"use client";
// Outils de gestion en masse des catégories :
//   - BulkCategoriesSheet : import depuis modèle officiel 26 catégories, JSON, CSV ou texte libre,
//     avec détection des doublons, prévisualisation serveur (dryRun) et garde anti-vote.
//   - BulkEditSheet : modification groupée des questions, descriptions, emblèmes, familles et candidatures.
import { useMemo, useState } from "react";
import { AlertTriangle, Check, Copy, Download, Eye, FileSpreadsheet, FileText, Save, Sparkles } from "lucide-react";
import { Chip, EditorSheet, type ConfirmOptions } from "../admin-ui/ui";
import { CATEGORY_FAMILIES } from "../../lib/awards/families";
import {
  AWARDS_2026_PRESET, exportCategoriesJson, parseCategoriesInput,
  type CategoryImportItem,
} from "../../lib/awards/presets";
import { CANDIDATE_TYPES, type CandidateType, type Category, type Edition } from "../../lib/awards/types";
import { EMBLEMS, Emblem } from "../awards/parts";
import { adminOp } from "./api";

type Run = (fn: () => Promise<unknown>, ok?: string) => Promise<boolean>;
type Confirm = (o: ConfirmOptions) => Promise<boolean>;
type SourceTab = "preset" | "json" | "csv" | "text";

interface BulkResult {
  dryRun: boolean;
  summary: { created: number; updated: number; unchanged: number; skipped: number; duplicates: string[] };
  plan: { slug: string; title: string; action: "create" | "update" | "unchanged" | "skipped"; reason?: string; fields?: string[]; status?: string; warning?: string }[];
}

const ACTION_LABEL: Record<string, string> = {
  create: "Créer", update: "Mettre à jour", unchanged: "Inchangée", skipped: "Ignorée",
};
const CANDIDATE_LABEL: Record<CandidateType, string> = {
  membre: "Membre", duo: "Duo", couple: "Couple", groupe: "Groupe/drama",
  oeuvre: "Œuvre", expression: "Expression", libre: "Libre",
};

export function BulkCategoriesSheet({ e, cats, onClose, run, confirm, notify }: {
  e: Edition; cats: Category[]; onClose: () => void; run: Run; confirm: Confirm;
  notify: (msg: string, kind?: "ok" | "error" | "info") => void;
}) {
  const [source, setSource] = useState<SourceTab>("preset");
  const [raw, setRaw] = useState("");
  const [mode, setMode] = useState<"fill" | "overwrite">("fill");
  const [newStatus, setNewStatus] = useState<"draft" | "announced">("draft");
  const [keepPosition, setKeepPosition] = useState(false);
  const [preview, setPreview] = useState<BulkResult | null>(null);
  const [busy, setBusy] = useState(false);

  const parsed = useMemo(() => {
    if (source === "preset") {
      return {
        items: AWARDS_2026_PRESET.map((p): CategoryImportItem => ({
          position: p.position, slug: p.slug, title: p.title, question: p.question,
          description: p.description, emblem: p.emblem, family: p.family, candidate: p.candidate,
          ...(p.honorary ? { honorary: true } : {}),
          ...(p.coLaureates ? { coLaureates: true } : {}),
          ...(p.groupMin ? { groupMin: p.groupMin } : {}),
          ...(p.groupMax ? { groupMax: p.groupMax } : {}),
        })),
        errors: [] as string[],
        duplicates: [] as string[],
      };
    }
    if (!raw.trim()) return { items: [] as CategoryImportItem[], errors: [] as string[], duplicates: [] as string[] };
    return parseCategoriesInput(raw, source);
  }, [source, raw]);

  const doPreview = async () => {
    if (!parsed.items.length) return;
    setBusy(true);
    try {
      const res = await adminOp<BulkResult>("categories.bulkSave", {
        editionId: e.id, items: parsed.items, mode, newStatus, keepPosition, dryRun: true,
      });
      setPreview(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur d'aperçu", "error");
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    if (!preview) return;
    const { created, updated } = preview.summary;
    if (!created && !updated) { notify("Aucune modification à appliquer.", "info"); return; }
    const ok = await confirm({
      title: `Appliquer le lot (${created} création${created > 1 ? "s" : ""}, ${updated} mise${updated > 1 ? "s" : ""} à jour) ?`,
      body: "Aucun vote ne sera ouvert et aucune catégorie existante ne sera supprimée. Les catégories ouvertes ou closes restent intactes.",
      confirmLabel: "Appliquer le lot",
    });
    if (!ok) return;
    const done = await run(
      () => adminOp<BulkResult>("categories.bulkSave", {
        editionId: e.id, items: parsed.items, mode, newStatus, keepPosition, dryRun: false,
      }),
      `Lot appliqué : ${created} créée(s), ${updated} mise(s) à jour.`,
    );
    if (done) onClose();
  };

  const copyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportCategoriesJson(cats));
      notify("JSON des catégories actuelles copié.", "ok");
    } catch {
      notify("Copie impossible sur ce navigateur.", "error");
    }
  };

  const downloadExport = () => {
    const blob = new Blob([exportCategoriesJson(cats)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `awards-${e.year}-categories.json`; a.click();
    URL.revokeObjectURL(url);
  };

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setRaw(text);
    setSource(file.name.toLowerCase().endsWith(".json") ? "json" : file.name.toLowerCase().endsWith(".csv") ? "csv" : "text");
    setPreview(null);
  };

  return (
    <EditorSheet
      kicker="Importation en masse"
      title={`Catégories ${e.year}`}
      dirty={!!raw.trim() || !!preview}
      onClose={onClose}
      confirm={confirm}
      footer={
        <>
          <button type="button" className="am-btn" onClick={onClose}>Fermer</button>
          <button type="button" className="am-btn" disabled={!parsed.items.length || busy} onClick={() => void doPreview()}>
            <Eye size={16} aria-hidden="true" /> {busy ? "Analyse…" : "Prévisualiser"}
          </button>
          <button type="button" className="am-btn am-btn--gold" disabled={!preview || (!preview.summary.created && !preview.summary.updated)} onClick={() => void apply()}>
            <Check size={16} aria-hidden="true" /> Appliquer le lot
          </button>
        </>
      }
    >
      <div className="aa-sheet">
        <div className="am-row" role="group" aria-label="Source d'importation">
          <Chip active={source === "preset"} onClick={() => { setSource("preset"); setPreview(null); }}>
            <Sparkles size={14} aria-hidden="true" /> Modèle officiel (26)
          </Chip>
          <Chip active={source === "json"} onClick={() => { setSource("json"); setPreview(null); }}>JSON</Chip>
          <Chip active={source === "csv"} onClick={() => { setSource("csv"); setPreview(null); }}>
            <FileSpreadsheet size={14} aria-hidden="true" /> CSV
          </Chip>
          <Chip active={source === "text"} onClick={() => { setSource("text"); setPreview(null); }}>
            <FileText size={14} aria-hidden="true" /> Liste texte
          </Chip>
        </div>

        {source === "preset" ? (
          <div className="am-panel" style={{ padding: 12 }}>
            <p className="am-help">
              Charge les <strong>26 catégories officielles</strong> réparties en 6 familles (Distinctions majeures, Communauté, Chaos, Relations, Culture otaku, Hommage). Le Jaïze d&apos;Or est automatiquement verrouillé en distinction honorifique (sans nomination ni vote).
            </p>
            <div className="aa-preset-preview">
              {AWARDS_2026_PRESET.map((p) => (
                <div key={p.slug} className="aa-preset-row">
                  <Emblem name={p.emblem} className="aa-emb-sm" />
                  <span><b>{p.title}</b><small>{p.family} · {CANDIDATE_LABEL[p.candidate]}{p.honorary ? " · hommage" : ""}{p.coLaureates ? " · co-lauréats" : ""}</small></span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="am-field">
            <div className="am-row" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <span>{source === "json" ? "Tableau JSON de catégories" : source === "csv" ? "Lignes CSV (; , ou tabulation)" : "Une catégorie par ligne : Titre | Question | Description | Famille | Emblème | Candidature"}</span>
              <label className="am-btn am-btn--sm" style={{ cursor: "pointer" }}>
                Charger un fichier
                <input type="file" accept=".json,.csv,.txt" hidden onChange={(ev) => void loadFile(ev.target.files?.[0])} />
              </label>
            </div>
            <textarea
              className="am-input aa-mono"
              rows={9}
              value={raw}
              onChange={(ev) => { setRaw(ev.target.value); setPreview(null); }}
              placeholder={
                source === "json"
                  ? '[{"title":"Meilleur Arc","question":"Quel arc a marqué 2026 ?","description":"...","family":"culture","emblem":"ecran","candidate":"oeuvre"}]'
                  : source === "csv"
                    ? "titre;question;description;famille;embleme;candidature\nMeilleur Arc;Quel arc a marqué 2026 ?;L'arc favori du groupe.;culture;ecran;oeuvre"
                    : "Meilleur Arc | Quel arc a marqué 2026 ? | L'arc favori du groupe. | culture | ecran | oeuvre\nRoi du mème"
              }
            />
          </div>
        )}

        <fieldset className="am-fieldset">
          <legend>Options d&apos;application (aucun vote ouvert)</legend>
          <div className="am-row" role="group" aria-label="Mode de mise à jour">
            <Chip active={mode === "fill"} onClick={() => { setMode("fill"); setPreview(null); }}>Compléter seulement les champs vides (conseillé)</Chip>
            <Chip active={mode === "overwrite"} onClick={() => { setMode("overwrite"); setPreview(null); }}>Écraser titres, questions et descriptions</Chip>
          </div>
          <div className="am-row" role="group" aria-label="Statut des nouvelles catégories">
            <Chip active={newStatus === "draft"} onClick={() => { setNewStatus("draft"); setPreview(null); }}>Créer les nouvelles en brouillon (invisibles)</Chip>
            <Chip active={newStatus === "announced"} onClick={() => { setNewStatus("announced"); setPreview(null); }}>Créer les nouvelles en « Annoncée »</Chip>
          </div>
          <label className="aa-check">
            <input type="checkbox" checked={keepPosition} onChange={(ev) => { setKeepPosition(ev.target.checked); setPreview(null); }} />
            Conserver l&apos;ordre actuel des catégories existantes
          </label>
        </fieldset>

        {parsed.errors.length > 0 && (
          <div className="am-alert am-alert--error" role="alert">
            {parsed.errors.slice(0, 6).join(" · ")}
          </div>
        )}
        {parsed.duplicates.length > 0 && (
          <div className="am-alert am-alert--info" role="status">
            <AlertTriangle size={15} aria-hidden="true" /> Doublons ignorés dans le lot : {parsed.duplicates.join(", ")}.
          </div>
        )}

        {preview && (
          <section className="aa-diff" aria-label="Prévisualisation avant enregistrement">
            <div className="aa-kpis">
              <div><b>{preview.summary.created}</b><span>À créer</span></div>
              <div><b>{preview.summary.updated}</b><span>À modifier</span></div>
              <div><b>{preview.summary.unchanged}</b><span>Inchangées</span></div>
              <div><b>{preview.summary.skipped}</b><span>Ignorées</span></div>
            </div>
            <ul className="aa-diff-list">
              {preview.plan.map((row) => (
                <li key={row.slug} data-act={row.action}>
                  <span className="aa-diff-badge">{ACTION_LABEL[row.action]}</span>
                  <span>
                    <b>{row.title}</b>
                    <small>{row.slug}{row.status ? ` · ${row.status}` : ""}{row.fields?.length ? ` · champs : ${row.fields.join(", ")}` : ""}{row.reason ? ` · ${row.reason}` : ""}</small>
                    {row.warning && <small className="aa-issue">{row.warning}</small>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {cats.length > 0 && (
          <div className="am-row" style={{ borderTop: "1px solid var(--am-line)", paddingTop: 10 }}>
            <button type="button" className="am-btn am-btn--sm" onClick={() => void copyExport()}><Copy size={14} aria-hidden="true" /> Copier l&apos;export JSON actuel</button>
            <button type="button" className="am-btn am-btn--sm" onClick={downloadExport}><Download size={14} aria-hidden="true" /> Télécharger JSON</button>
          </div>
        )}
      </div>
    </EditorSheet>
  );
}

/** Modification groupée (titres, questions, descriptions, emblèmes, familles, candidatures). */
export function BulkEditSheet({ e, cats, onClose, run, confirm }: {
  e: Edition; cats: Category[]; onClose: () => void; run: Run; confirm: Confirm;
}) {
  const [rows, setRows] = useState(() =>
    cats.map((c) => ({
      id: c.id, slug: c.slug, locked: c.status === "open" || c.status === "closed",
      honorary: c.config.honorary, title: c.title, question: c.question, description: c.description,
      emblem: c.emblem, family: c.config.family, candidate: c.config.candidate,
    })),
  );
  const dirty = useMemo(() =>
    rows.some((r, i) => {
      const c = cats[i];
      return r.title !== c.title || r.question !== c.question || r.description !== c.description || r.emblem !== c.emblem || r.family !== c.config.family || r.candidate !== c.config.candidate;
    }), [rows, cats]);

  const setRow = (id: number, patch: Partial<(typeof rows)[number]>) =>
    setRows((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const save = async () => {
    const updates = rows.filter((r, i) => {
      const c = cats[i];
      return r.title !== c.title || r.question !== c.question || r.description !== c.description || r.emblem !== c.emblem || r.family !== c.config.family || r.candidate !== c.config.candidate;
    }).map((r) => ({
      id: r.id, title: r.title, question: r.question, description: r.description, emblem: r.emblem,
      ...(r.locked ? {} : { family: r.family, candidate: r.candidate }),
    }));
    if (!updates.length) { onClose(); return; }
    const ok = await run(() => adminOp("categories.bulkPatch", { editionId: e.id, updates }), `${updates.length} catégorie(s) mise(s) à jour.`);
    if (ok) onClose();
  };

  return (
    <EditorSheet
      kicker="Modification groupée"
      title={`${cats.length} catégorie${cats.length > 1 ? "s" : ""}`}
      dirty={dirty}
      onClose={onClose}
      confirm={confirm}
      footer={
        <>
          <button type="button" className="am-btn" onClick={onClose}>Fermer</button>
          <button type="button" className="am-btn am-btn--gold" disabled={!dirty} onClick={() => void save()}>
            <Save size={16} aria-hidden="true" /> Enregistrer les modifications
          </button>
        </>
      }
    >
      <div className="aa-sheet">
        <p className="am-help">Modifie rapidement les questions, descriptions, emblèmes, familles et types de candidature en un seul enregistrement.</p>
        {rows.map((r) => (
          <fieldset key={r.id} className="am-fieldset aa-bulk-row">
            <legend>{r.title || r.slug}{r.honorary ? " · Hommage" : ""}{r.locked ? " · Verrouillée" : ""}</legend>
            <div className="aa-two">
              <label className="am-field"><span>Titre</span><input className="am-input" value={r.title} maxLength={80} onChange={(ev) => setRow(r.id, { title: ev.target.value })} /></label>
              <label className="am-field"><span>Question</span><input className="am-input" value={r.question} maxLength={200} onChange={(ev) => setRow(r.id, { question: ev.target.value })} /></label>
            </div>
            <label className="am-field"><span>Description</span><textarea className="am-input" rows={2} value={r.description} maxLength={1200} onChange={(ev) => setRow(r.id, { description: ev.target.value })} /></label>
            <div className="aa-three">
              <label className="am-field"><span>Emblème</span>
                <select className="am-input" value={r.emblem} onChange={(ev) => setRow(r.id, { emblem: ev.target.value })}>
                  {EMBLEMS.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
              <label className="am-field"><span>Famille</span>
                <select className="am-input" value={r.family} disabled={r.locked} onChange={(ev) => setRow(r.id, { family: ev.target.value })}>
                  <option value="">Automatique</option>
                  {CATEGORY_FAMILIES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
              </label>
              <label className="am-field"><span>Candidature</span>
                <select className="am-input" value={r.candidate} disabled={r.locked} onChange={(ev) => setRow(r.id, { candidate: ev.target.value as CandidateType })}>
                  {CANDIDATE_TYPES.map((t) => <option key={t} value={t}>{CANDIDATE_LABEL[t]}</option>)}
                </select>
              </label>
            </div>
          </fieldset>
        ))}
      </div>
    </EditorSheet>
  );
}
