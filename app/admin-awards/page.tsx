"use client";
// Studio des Guilde Otaku Awards. L'admin prépare l'édition, les catégories, les nommés et les
// votants. Il ne voit JAMAIS de décompte : les résultats sont dans l'onglet du propriétaire,
// qui exige en plus une phrase secrète distincte (vérifiée par le serveur).
import { VisualField } from "../admin-ui/VisualField";
import { HallPanel } from "./HallPanel";
import { ArchivePanel } from "./ArchivePanel";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, Copy, ExternalLink, GripVertical, Layers, Pencil, Plus, Save, Search, Trash2, Upload } from "lucide-react";
import AdminShell from "../admin-ui/AdminShell";
import { Chip, EditorSheet, useConfirm, useToast } from "../admin-ui/ui";
import { fetchMembers } from "../utils/dataAdapter";
import type { Member } from "../../data/members";
import { KIND_LABEL, categoryIssues, parseConfig } from "../../lib/awards/engine";
import { BALLOT_KINDS, type BallotKind, type Category, type CategoryConfig, type Edition, type EditionStatus, type Nominee } from "../../lib/awards/types";
import { EMBLEMS, Emblem } from "../awards/parts";
import { CATEGORY_FAMILIES, familyOfCategory } from "../../lib/awards/families";
import { CANDIDATE_TYPES, type CandidateType } from "../../lib/awards/types";
import { normAwardKey, slugifyAward } from "../../lib/awards/presets";
import { ApiError, adminOp, api, fromLocalInput, toLocalInput, type AdminState } from "./api";
import Voters from "./Voters";
import OwnerPanel from "./OwnerPanel";
import Assistant from "./Assistant";
import { BulkCategoriesSheet, BulkEditSheet } from "./CategoriesBulk";
import NomineesStudio from "./NomineesStudio";
import "./admin-awards.css";

const CANDIDATE_LABEL: Record<CandidateType, string> = {
  membre: "Un membre", duo: "Duo (2 membres)", couple: "Couple (2 membres)", groupe: "Groupe ou drama",
  oeuvre: "Œuvre (anime, manga...)", expression: "Mot ou moment", libre: "Libre",
};

type Tab = "assistant" | "edition" | "categories" | "votants" | "hall" | "resultats";
const TABS: { key: Tab; label: string }[] = [
  { key: "assistant", label: "Assistant" }, { key: "edition", label: "Édition" }, { key: "categories", label: "Catégories et nommés" }, { key: "votants", label: "Votants" }, { key: "hall", label: "Hall of Fame" }, { key: "resultats", label: "Résultats (propriétaire)" },
];
const EDITION_STATUS: { key: EditionStatus; label: string; help: string }[] = [
  { key: "draft", label: "Brouillon", help: "Invisible du public." },
  { key: "announced", label: "Annoncée", help: "Identité, dates et catégories annoncées, sans nommés." },
  { key: "nominations", label: "Nominations", help: "Les nommés sont publiés ; le vote n'est pas ouvert." },
  { key: "voting", label: "Vote ouvert", help: "Les codes permettent de voter, entre l'ouverture et la clôture." },
  { key: "paused", label: "Vote suspendu", help: "Plus aucun bulletin accepté jusqu'à la reprise." },
  { key: "closed", label: "Vote clos", help: "Plus aucun bulletin. Le propriétaire dépouille et valide." },
  { key: "results", label: "Palmarès", help: "Les lauréats publiés par le propriétaire apparaissent." },
  { key: "archived", label: "Archivée", help: "Édition passée, consultable." },
];
const CAT_STATUS: Record<Category["status"], string> = { draft: "En préparation", hidden: "Masquée", announced: "Annoncée", nominations: "Nominations annoncées", open: "Votes ouverts", closed: "Votes clôturés" };
const CAT_HELP: Record<Category["status"], string> = {
  draft: "Invisible du public, en cours de rédaction.",
  hidden: "Retirée temporairement de la page publique, rien n'est perdu.",
  announced: "Intitulé et description publics. « Nominations à venir », pas de vote.",
  nominations: "Les nommés sont publics. « Les votes ouvriront prochainement », pas de vote.",
  open: "Votable seulement si l'édition est au statut « Vote ouvert ». Vérifié par le serveur.",
  closed: "Plus aucun bulletin accepté. Le lauréat reste secret jusqu'à publication.",
};

export default function AdminAwardsPage() {
  const [state, setState] = useState<AdminState | null>(null);
  const [editionId, setEditionId] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>("assistant");
  // ?onglet=… (recherche globale, tableau de bord) ouvre directement un onglet.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("onglet");
    const id = setTimeout(() => { if (t && TABS.some((x) => x.key === t)) setTab(t as Tab); }, 0);
    return () => clearTimeout(id);
  }, []);
  const [members, setMembers] = useState<Member[]>([]);
  const [confirm, confirmNode] = useConfirm();
  const [notify, toasts] = useToast();

  const load = useCallback(async (id: number | null = editionId): Promise<boolean> => {
    try {
      const d = await api<AdminState>(`/api/admin/awards${id ? `?edition=${id}` : ""}`);
      setState(d);
      if (d.edition && d.edition.id !== id) setEditionId(d.edition.id);
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return false;
      setState({ available: false, demo: false, config: { voting: null }, error: e instanceof Error ? e.message : "Erreur" });
      return true;
    }
  }, [editionId]);

  useEffect(() => {
    let stop = false, t = 0;
    const run = async () => { if (!stop && !(await load(null))) t = window.setTimeout(run, 1500); };
    void run();
    void fetchMembers().then((l) => { if (!stop) setMembers([...l].sort((a, b) => a.name.localeCompare(b.name, "fr"))); });
    return () => { stop = true; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try { await fn(); if (ok) notify(ok, "ok"); await load(); return true; }
    catch (e) { notify(e instanceof Error ? e.message : "Erreur", "error"); return false; }
  };

  const e = state?.edition ?? null;
  return (
    <AdminShell section="awards" title="Guilde Otaku Awards"
      intro="Prépare l'édition, ses catégories, ses nommés et ses votants. Les résultats ne s'affichent jamais ici : seul le propriétaire, avec sa phrase secrète, y a accès."
      actions={e ? <a className="am-btn" href="/awards" target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" /> Voir la page publique</a> : undefined}>
      {state?.demo && <div className="am-alert am-alert--info">Démonstration locale : données fictives en mémoire, jamais écrites en base.</div>}
      {state && !state.available && (
        <div className="am-alert am-alert--info" role="alert">
          {state.error ?? "Les tables des Awards n'existent pas encore."} La migration <code>scripts/migrations/2026-12-08_awards.sql</code> doit être validée puis lancée par le propriétaire.
        </div>
      )}
      {state?.config.voting && <div className="am-alert am-alert--info">Configuration : {state.config.voting}. À régler dans les variables d&apos;environnement du serveur (Vercel), jamais dans le code.</div>}

      {state?.available && (
        <>
          <div className="aa-editions">
            <label className="am-field"><span>Édition</span>
              <select className="am-input" value={editionId ?? ""} onChange={(ev) => { const id = Number(ev.target.value); setEditionId(id); void load(id); }}>
                {(state.editions ?? []).map((x) => <option key={x.id} value={x.id}>{x.title} {x.year} ({EDITION_STATUS.find((s) => s.key === x.status)?.label})</option>)}
              </select>
            </label>
            <NewEdition editions={state.editions ?? []} onCreate={(b, cloneFrom) => run(async () => {
              const x = await adminOp<Edition>("edition.save", b);
              if (cloneFrom) await adminOp("edition.cloneCategories", { fromEditionId: cloneFrom, toEditionId: x.id });
              setEditionId(x.id);
              await load(x.id);
            }, cloneFrom ? "Édition créée avec les catégories copiées en brouillon." : "Édition créée.")} />
          </div>
          {e && (
            <>
              <div className="am-tabs" role="tablist" aria-label="Rubriques des Awards">
                {TABS.map((t) => <button key={t.key} role="tab" className="am-tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>{t.label}</button>)}
              </div>
              <div className="aa-tabpanel" role="tabpanel">
                {tab === "assistant" && <Assistant e={e} state={state} onTab={setTab} run={run} confirm={confirm} />}
                {tab === "edition" && <EditionForm key={e.id} e={e} state={state} run={run} confirm={confirm} />}
                {tab === "categories" && <Categories e={e} state={state} members={members} run={run} confirm={confirm} notify={notify} />}
                {tab === "votants" && <Voters e={e} state={state} members={members} run={run} confirm={confirm} notify={notify} />}
                {tab === "hall" && <><HallPanel members={members} /><ArchivePanel members={members} confirm={confirm} notify={notify} /></>}
                {tab === "resultats" && <OwnerPanel e={e} members={members} notify={notify} confirm={confirm} />}
              </div>
            </>
          )}
        </>
      )}
      {confirmNode}{toasts}
    </AdminShell>
  );
}

type Run = (fn: () => Promise<unknown>, ok?: string) => Promise<boolean>;
type Confirm = ReturnType<typeof useConfirm>[0];

function NewEdition({ editions, onCreate }: { editions: Edition[]; onCreate: (b: Record<string, unknown>, cloneFrom: number | null) => void }) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear() + (editions.some((e) => e.year === new Date().getFullYear()) ? 1 : 0));
  const [cloneFrom, setCloneFrom] = useState<string>("");
  if (!open) return <button className="am-btn" onClick={() => setOpen(true)}><Plus size={16} aria-hidden="true" /> Nouvelle édition</button>;
  return (
    <div className="am-row">
      <label className="am-field"><span>Année</span><input className="am-input" type="number" min={2020} max={2100} value={year} onChange={(ev) => setYear(Number(ev.target.value))} style={{ width: 100 }} /></label>
      {editions.length > 0 && (
        <label className="am-field"><span>Catégories de départ</span>
          <select className="am-input" value={cloneFrom} onChange={(ev) => setCloneFrom(ev.target.value)}>
            <option value="">Vierge</option>
            {editions.map((ed) => <option key={ed.id} value={String(ed.id)}>Copier {ed.title} {ed.year} (brouillons)</option>)}
          </select>
        </label>
      )}
      <button className="am-btn am-btn--gold" onClick={() => { onCreate({ slug: `awards-${year}`, year, title: "Guilde Otaku Awards", status: "draft" }, cloneFrom ? Number(cloneFrom) : null); setOpen(false); }}>Créer en brouillon</button>
      <button className="am-btn" onClick={() => setOpen(false)}>Annuler</button>
    </div>
  );
}

function EditionForm({ e, state, run, confirm }: { e: Edition; state: AdminState; run: Run; confirm: Confirm }) {
  const [d, setD] = useState({ ...e });
  const set = (p: Partial<Edition>) => setD((x) => ({ ...x, ...p }));
  const dirty = JSON.stringify(d) !== JSON.stringify(e);
  const save = () => run(() => adminOp("edition.save", { id: e.id, slug: d.slug, year: d.year, title: d.title, tagline: d.tagline, intro: d.intro, rules: d.rules, romaji: d.romaji, accent: d.accent, posterUrl: d.posterUrl ?? "", ceremonyAt: d.ceremonyAt, nominationsAt: d.nominationsAt, voteOpensAt: d.voteOpensAt, voteClosesAt: d.voteClosesAt }), "Édition enregistrée.");
  const status = async (s: EditionStatus) => {
    if (dirty) { await save(); }
    const label = EDITION_STATUS.find((x) => x.key === s)!;
    if (!(await confirm({ title: `Passer l'édition en « ${label.label} » ?`, body: label.help, confirmLabel: "Confirmer" }))) return;
    await run(() => adminOp("edition.save", { id: e.id, status: s }), `Statut : ${label.label}.`);
  };
  const date = (k: "ceremonyAt" | "nominationsAt" | "voteOpensAt" | "voteClosesAt", label: string) => (
    <label className="am-field"><span>{label}</span><input className="am-input" type="datetime-local" value={toLocalInput(d[k])} onChange={(ev) => set({ [k]: fromLocalInput(ev.target.value) })} /></label>
  );
  const voters = state.voters ?? [];
  return (
    <div className="aa-grid">
      <section className="am-panel aa-col">
        <h2>Identité</h2>
        <div className="aa-two">
          <label className="am-field"><span>Titre</span><input className="am-input" value={d.title} maxLength={80} onChange={(ev) => set({ title: ev.target.value })} /></label>
          <label className="am-field"><span>Année</span><input className="am-input" type="number" value={d.year} onChange={(ev) => set({ year: Number(ev.target.value) })} /></label>
        </div>
        <label className="am-field"><span>Accroche</span><input className="am-input" value={d.tagline} maxLength={160} onChange={(ev) => set({ tagline: ev.target.value })} /></label>
        <label className="am-field"><span>Présentation</span><textarea className="am-input" rows={4} value={d.intro} maxLength={2000} onChange={(ev) => set({ intro: ev.target.value })} /></label>
        <label className="am-field"><span>Règlement (une règle par ligne)</span><textarea className="am-input" rows={5} value={d.rules} maxLength={4000} onChange={(ev) => set({ rules: ev.target.value })} /></label>
        <div className="aa-two">
          <label className="am-field"><span>Intitulé en rōmaji</span><input className="am-input" value={d.romaji} maxLength={40} onChange={(ev) => set({ romaji: ev.target.value })} /></label>
          <label className="am-field"><span>Couleur d&apos;accent</span><input className="am-input" type="color" value={d.accent} onChange={(ev) => set({ accent: ev.target.value })} /></label>
        </div>
        <VisualField label="Affiche de l'édition (facultatif)" value={d.posterUrl ?? null} onChange={(v) => set({ posterUrl: v })} uploadName={`affiche ${d.year}`} placeholder="Sans affiche, le trophée de la Guilde est affiché." hint="Format portrait conseillé. Elle n'est publiée qu'à l'enregistrement." />
        <label className="am-field"><span>Identifiant d&apos;adresse</span><input className="am-input" value={d.slug} maxLength={40} onChange={(ev) => set({ slug: ev.target.value })} /></label>
      </section>
      <section className="am-panel aa-col">
        <h2>Calendrier</h2>
        {date("nominationsAt", "Annonce des nominations")}
        {date("voteOpensAt", "Ouverture du scrutin")}
        {date("voteClosesAt", "Clôture du scrutin (obligatoire pour voter)")}
        {date("ceremonyAt", "Cérémonie")}
        <p className="am-help">La clôture est appliquée par la base elle-même : après l&apos;heure, aucun bulletin n&apos;est accepté, même si le statut reste « Vote ouvert ».</p>
        <button className="am-btn am-btn--gold" disabled={!dirty} onClick={save}><Save size={16} aria-hidden="true" /> Enregistrer</button>
        <h2 style={{ marginTop: 18 }}>Statut</h2>
        <div className="aa-status">
          {EDITION_STATUS.map((s) => (
            <button key={s.key} className="aa-status-btn" aria-pressed={e.status === s.key} onClick={() => e.status !== s.key && void status(s.key)}>
              <b>{s.label}</b><small>{s.help}</small>
            </button>
          ))}
        </div>
        <p className="am-help">Participation : {voters.filter((v) => v.answered > 0).length} votant{voters.filter((v) => v.answered > 0).length > 1 ? "s" : ""} sur {voters.filter((v) => !v.revokedAt).length} autorisé{voters.filter((v) => !v.revokedAt).length > 1 ? "s" : ""}. Les choix ne sont jamais visibles ici.</p>
      </section>
    </div>
  );
}

// ── Catégories ───────────────────────────────────────────────────────────────
interface CatDraft { id?: number; slug: string; title: string; question: string; description: string; emblem: string; mediaUrl: string; kind: BallotKind; config: CategoryConfig; status: Category["status"]; opensAt: string | null; closesAt: string | null }
const slugify = slugifyAward;

function SortableCategoryRow({ c, i, total, canDrag, checked, onToggle, noms, r, issues, isDup, e, move, open, run, confirm }: {
  c: Category; i: number; total: number; canDrag: boolean; checked: boolean; onToggle: () => void;
  noms: Nominee[]; r?: "validated" | "published"; issues: string[]; isDup: boolean;
  e: Edition; move: (i: number, d: -1 | 1) => void; open: (c: Category) => void; run: Run; confirm: Confirm;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: c.id, disabled: !canDrag });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.65 : undefined };
  const fam = familyOfCategory(c.slug, c.config.family);
  const honorary = c.config.honorary || c.slug === "jaize-d-or";
  return (
    <li ref={setNodeRef} style={style} className={`am-panel aa-cat${honorary ? " is-hommage" : ""}`}>
      <div className="aa-cat-lead">
        <input type="checkbox" className="aa-cat-chk" checked={checked} onChange={onToggle} aria-label={`Sélectionner ${c.title}`} />
        {canDrag && (
          <button type="button" className="aa-drag" aria-label={`Réordonner ${c.title}`} {...attributes} {...listeners}>
            <GripVertical size={16} aria-hidden="true" />
          </button>
        )}
        <Emblem name={honorary ? "laurier" : c.emblem} className="aa-emb" />
      </div>
      <div className="aa-cat-main">
        <b>{String(i + 1).padStart(2, "0")} · {c.title}</b>
        <span className="aa-cat-meta">
          <i className="aa-arch-fam" data-g={fam.id}>{fam.label}</i>
          {honorary && <i className="aa-arch-fam" data-g="hommage">Hommage hors vote</i>}
          {isDup && <i className="aa-dup-badge">Doublon potentiel</i>}
          {!honorary && <> · {KIND_LABEL[c.kind]} · {noms.filter((x) => !x.withdrawn).length} nommé{noms.length > 1 ? "s" : ""}{noms.some((x) => x.withdrawn) ? ` (${noms.filter((x) => x.withdrawn).length} retiré)` : ""}</>}
          {" · "}<em>{CAT_STATUS[c.status]}</em>{r ? ` · résultat ${r === "published" ? "publié" : "validé"}` : ""}
        </span>
        {(!c.question.trim() || !c.description.trim()) && !honorary && (
          <small className="aa-issue">{!c.question.trim() && !c.description.trim() ? "Question et description vides." : !c.question.trim() ? "Question vide." : "Description vide."}</small>
        )}
        {issues.length > 0 && !honorary && <small className="aa-issue">{issues.join(" ")}</small>}
      </div>
      <div className="aa-cat-act">
        {canDrag && (
          <>
            <button className="am-btn am-btn--sm" aria-label="Monter" onClick={() => move(i, -1)} disabled={i === 0}><ArrowUp size={15} aria-hidden="true" /></button>
            <button className="am-btn am-btn--sm" aria-label="Descendre" onClick={() => move(i, 1)} disabled={i === total - 1}><ArrowDown size={15} aria-hidden="true" /></button>
          </>
        )}
        <label className="aa-quick">
          <span className="gk-sr">État de {c.title}</span>
          <select className="am-input" value={c.status} onChange={(ev) => { const s = ev.target.value as Category["status"]; void run(() => adminOp("category.save", { editionId: e.id, id: c.id, status: s }), `${c.title} : ${CAT_STATUS[s]}.`); }}>
            {(Object.keys(CAT_STATUS) as Category["status"][]).map((s) => (
              <option key={s} value={s} disabled={((c.status === "open" || c.status === "closed") && s !== "open" && s !== "closed") || (honorary && (s === "open" || s === "closed" || s === "nominations"))}>
                {CAT_STATUS[s]}
              </option>
            ))}
          </select>
        </label>
        <button className="am-btn am-btn--sm" onClick={() => open(c)}><Pencil size={15} aria-hidden="true" /> Gérer</button>
        <button className="am-btn am-btn--sm" aria-label={`Dupliquer ${c.title}`} onClick={() => void run(() => adminOp("category.duplicate", { editionId: e.id, id: c.id }), "Catégorie dupliquée (brouillon).")}><Copy size={15} aria-hidden="true" /></button>
        <a className="am-btn am-btn--sm" href={`/awards#cat-${c.slug}`} target="_blank" rel="noreferrer" aria-label="Aperçu public"><ExternalLink size={15} aria-hidden="true" /></a>
        <button className="am-btn am-btn--sm" aria-label={`Supprimer ${c.title}`} onClick={async () => { if (await confirm({ title: `Supprimer « ${c.title} » ?`, body: "La catégorie et ses nommés sont supprimés. Impossible une fois le vote ouvert.", confirmLabel: "Supprimer", danger: true })) void run(() => adminOp("category.delete", { editionId: e.id, id: c.id }), "Catégorie supprimée."); }}><Trash2 size={15} aria-hidden="true" /></button>
      </div>
    </li>
  );
}

function Categories({ e, state, members, run, confirm, notify }: {
  e: Edition; state: AdminState; members: Member[]; run: Run; confirm: Confirm;
  notify: (msg: string, kind?: "ok" | "error" | "info") => void;
}) {
  const cats = useMemo(() => state.categories ?? [], [state.categories]);
  const noms = state.nominees ?? [];
  const [edit, setEdit] = useState<CatDraft | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [q, setQ] = useState("");
  const [famFilter, setFamFilter] = useState<string>("");
  const [stFilter, setStFilter] = useState<string>("");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const dupIds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of cats) counts.set(normAwardKey(c.title), (counts.get(normAwardKey(c.title)) ?? 0) + 1);
    const out = new Set<number>();
    const hasExpr = cats.some((c) => c.slug === "expression-de-l-annee");
    const hasMot = cats.some((c) => c.slug === "mot-de-l-annee");
    for (const c of cats) {
      if ((counts.get(normAwardKey(c.title)) ?? 0) > 1) out.add(c.id);
      if (hasExpr && hasMot && (c.slug === "expression-de-l-annee" || c.slug === "mot-de-l-annee")) out.add(c.id);
    }
    return out;
  }, [cats]);

  const filtered = useMemo(() => cats.filter((c) => {
    if (famFilter && familyOfCategory(c.slug, c.config.family).id !== famFilter) return false;
    if (stFilter && c.status !== stFilter) return false;
    if (q.trim() && !normAwardKey(`${c.title} ${c.slug} ${c.question}`).includes(normAwardKey(q))) return false;
    return true;
  }), [cats, famFilter, stFilter, q]);

  const canDrag = !q.trim() && !famFilter && !stFilter;
  const move = (i: number, d: -1 | 1) => {
    const order = cats.map((c) => c.id); const j = i + d;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    void run(() => adminOp("category.reorder", { editionId: e.id, order }));
  };
  const onDragEnd = (ev: DragEndEvent) => {
    if (!canDrag || !ev.over || ev.active.id === ev.over.id) return;
    const ids = cats.map((c) => c.id);
    const oldIdx = ids.indexOf(Number(ev.active.id));
    const newIdx = ids.indexOf(Number(ev.over.id));
    if (oldIdx < 0 || newIdx < 0) return;
    void run(() => adminOp("category.reorder", { editionId: e.id, order: arrayMove(ids, oldIdx, newIdx) }), "Ordre enregistré.");
  };

  const toggle = (id: number) => setSelected((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  const toggleAll = () => {
    const visIds = filtered.map((c) => c.id);
    setSelected((xs) => (visIds.every((id) => xs.includes(id)) ? xs.filter((id) => !visIds.includes(id)) : [...new Set([...xs, ...visIds])]));
  };
  const bulkStatus = async (status: "draft" | "hidden" | "announced" | "nominations", label: string) => {
    const ids = selected.filter((id) => cats.some((c) => c.id === id));
    if (!ids.length) return;
    if (!(await confirm({ title: `${label} (${ids.length} catégorie${ids.length > 1 ? "s" : ""}) ?`, body: "Aucun vote n'est ouvert par cette action. Les catégories verrouillées ou honorifiques incompatibles sont ignorées.", confirmLabel: label }))) return;
    await run(async () => {
      const res = await adminOp<{ updated: number; skipped: string[] }>("categories.bulkStatus", { editionId: e.id, ids, status });
      notify(`${res.updated} catégorie(s) mise(s) à jour${res.skipped.length ? ` · ignorées : ${res.skipped.join(", ")}` : ""}.`, "ok");
      setSelected([]);
    });
  };

  const open = (c?: Category) => setEdit(c ? { id: c.id, slug: c.slug, title: c.title, question: c.question, description: c.description, emblem: c.emblem, mediaUrl: c.mediaUrl ?? "", kind: c.kind, config: c.config, status: c.status, opensAt: c.opensAt, closesAt: c.closesAt }
    : { slug: "", title: "", question: "", description: "", emblem: "etoile", mediaUrl: "", kind: "single", config: parseConfig("single", {}), status: "draft", opensAt: null, closesAt: null });
  const current = edit?.id ? cats.find((c) => c.id === edit.id) : undefined;
  const selectedCats = cats.filter((c) => selected.includes(c.id));

  return (
    <section>
      <div className="aa-cat-toolbar">
        <p className="am-help">Gère individuellement ou en masse les catégories, leurs textes, leur ordre (glisser-déposer) et leurs nommés. Le vote reste fermé tant que l&apos;édition et la catégorie ne sont pas ouvertes manuellement.</p>
        <div className="am-row">
          <button className="am-btn" onClick={() => setBulkOpen(true)}><Upload size={16} aria-hidden="true" /> Import / Lot (26)</button>
          <button className="am-btn am-btn--gold" onClick={() => open()}><Plus size={16} aria-hidden="true" /> Nouvelle catégorie</button>
        </div>
      </div>

      <div className="aa-filters">
        <label className="aa-search">
          <Search size={15} aria-hidden="true" />
          <input className="am-input" value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Filtrer par titre ou question…" />
        </label>
        <select className="am-input" aria-label="Filtrer par famille" value={famFilter} onChange={(ev) => setFamFilter(ev.target.value)}>
          <option value="">Toutes les familles ({cats.length})</option>
          {CATEGORY_FAMILIES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
        <select className="am-input" aria-label="Filtrer par statut" value={stFilter} onChange={(ev) => setStFilter(ev.target.value)}>
          <option value="">Tous les statuts</option>
          {(Object.keys(CAT_STATUS) as Category["status"][]).map((s) => <option key={s} value={s}>{CAT_STATUS[s]}</option>)}
        </select>
        {filtered.length > 0 && (
          <button type="button" className="am-btn am-btn--sm" onClick={toggleAll}>
            {filtered.every((c) => selected.includes(c.id)) ? "Tout désélectionner" : "Tout sélectionner"}
          </button>
        )}
      </div>

      {selected.length > 0 && (
        <div className="aa-bulk-bar" role="region" aria-label="Actions groupées">
          <b>{selected.length} sélectionnée{selected.length > 1 ? "s" : ""}</b>
          <button type="button" className="am-btn am-btn--sm" onClick={() => setBulkEditOpen(true)}><Layers size={14} aria-hidden="true" /> Modifier textes</button>
          <button type="button" className="am-btn am-btn--sm" onClick={() => void bulkStatus("announced", "Annoncer")}>Annoncer</button>
          <button type="button" className="am-btn am-btn--sm" onClick={() => void bulkStatus("nominations", "Publier nominations")}>Publier nominations</button>
          <button type="button" className="am-btn am-btn--sm" onClick={() => void bulkStatus("draft", "Passer en brouillon")}>Brouillon</button>
          <button type="button" className="am-btn am-btn--sm" onClick={() => void bulkStatus("hidden", "Masquer")}>Masquer</button>
          <button type="button" className="am-btn am-btn--sm" onClick={() => setSelected([])}>Annuler</button>
        </div>
      )}

      {!cats.length && <p className="am-empty">Aucune catégorie pour cette édition. Clique sur « Import / Lot (26) » pour démarrer.</p>}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={filtered.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          <ol className="aa-cats">
            {filtered.map((c, i) => (
              <SortableCategoryRow
                key={c.id} c={c} i={i} total={filtered.length} canDrag={canDrag}
                checked={selected.includes(c.id)} onToggle={() => toggle(c.id)}
                noms={noms.filter((x) => x.categoryId === c.id)} r={state.results?.[c.id]}
                issues={state.issues?.[c.id] ?? []} isDup={dupIds.has(c.id)}
                e={e} move={move} open={open} run={run} confirm={confirm}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>

      {edit && <CategorySheet e={e} d={edit} setD={setEdit} current={current} nominees={noms.filter((x) => x.categoryId === edit.id)} members={members} run={run} confirm={confirm} notify={notify} />}
      {bulkOpen && <BulkCategoriesSheet e={e} cats={cats} onClose={() => setBulkOpen(false)} run={run} confirm={confirm} notify={notify} />}
      {bulkEditOpen && selectedCats.length > 0 && <BulkEditSheet e={e} cats={selectedCats} onClose={() => { setBulkEditOpen(false); setSelected([]); }} run={run} confirm={confirm} />}
    </section>
  );
}

function CategorySheet({ e, d, setD, current, nominees, members, run, confirm, notify }: {
  e: Edition; d: CatDraft; setD: (d: CatDraft | null) => void; current?: Category; nominees: Nominee[]; members: Member[];
  run: Run; confirm: Confirm; notify: (msg: string, kind?: "ok" | "error" | "info") => void;
}) {
  const locked = !!current && (current.status === "open" || current.status === "closed");
  const set = (p: Partial<CatDraft>) => setD({ ...d, ...p });
  const cfg = (p: Partial<CategoryConfig>) => set({ config: parseConfig(d.kind, { ...d.config, ...p }) });
  const dirty = !current || JSON.stringify({ ...d, mediaUrl: d.mediaUrl || null }) !== JSON.stringify({ id: current.id, slug: current.slug, title: current.title, question: current.question, description: current.description, emblem: current.emblem, mediaUrl: current.mediaUrl, kind: current.kind, config: current.config, status: current.status, opensAt: current.opensAt, closesAt: current.closesAt });
  const issues = categoryIssues({ ...d }, nominees);
  const save = async (status?: Category["status"]) => {
    const body: Record<string, unknown> = { editionId: e.id, ...(d.id ? { id: d.id } : {}), slug: d.slug || slugify(d.title), title: d.title, question: d.question, description: d.description, emblem: d.emblem, mediaUrl: d.mediaUrl, opensAt: d.opensAt, closesAt: d.closesAt, status: status ?? d.status };
    if (!locked) { body.kind = d.kind; body.config = d.config; }
    const ok = await run(async () => { const c = await adminOp<Category>("category.save", body); setD({ ...d, id: c.id, slug: c.slug, status: c.status, config: c.config }); }, "Catégorie enregistrée.");
    return ok;
  };
  return (
    <EditorSheet kicker="Catégorie" title={d.title || "Nouvelle catégorie"} dirty={dirty} onClose={() => setD(null)} confirm={confirm}
      footer={<><button className="am-btn" onClick={() => setD(null)}>Fermer</button><button className="am-btn am-btn--gold" disabled={!d.title.trim()} onClick={() => void save()}><Save size={16} aria-hidden="true" /> Enregistrer</button></>}>
      <div className="aa-sheet">
        {locked && <div className="am-alert am-alert--info">Le scrutin de cette catégorie a commencé : son type et ses règles sont verrouillés. Les textes restent modifiables et un nommé peut être retiré (ses voix sont alors écartées du décompte, sans être effacées).</div>}
        <label className="am-field"><span>Titre <b>*</b></span><input className="am-input" value={d.title} maxLength={80} onChange={(ev) => set({ title: ev.target.value, ...(d.id ? {} : { slug: slugify(ev.target.value) }) })} /></label>
        <label className="am-field"><span>Question posée aux votants</span><input className="am-input" value={d.question} maxLength={200} onChange={(ev) => set({ question: ev.target.value })} placeholder="Ex. : Qui a le plus marqué la Guilde cette année ?" /></label>
        <label className="am-field"><span>Description</span><textarea className="am-input" rows={3} value={d.description} maxLength={1200} onChange={(ev) => set({ description: ev.target.value })} /></label>
        <div className="am-field"><span>Emblème</span>
          <div className="am-row" role="group" aria-label="Emblème">{EMBLEMS.map((x) => <button key={x} type="button" className="aa-emb-btn" aria-pressed={d.emblem === x} aria-label={x} onClick={() => set({ emblem: x })}><Emblem name={x} /></button>)}</div>
        </div>
        <VisualField label="Visuel de la catégorie (image, ou adresse d'une vidéo, facultatif)" value={d.mediaUrl || null} onChange={(v) => set({ mediaUrl: v ?? "" })} uploadName={`categorie ${d.slug || d.title}`} ratio="16 / 9" />

        <fieldset className="am-fieldset" disabled={locked}>
          <legend>Famille et type de récompense</legend>
          <div className="am-row" role="group" aria-label="Famille">
            <Chip active={!d.config.family} onClick={() => cfg({ family: "" })}>Automatique</Chip>
            {CATEGORY_FAMILIES.map((f) => <Chip key={f.id} active={d.config.family === f.id} onClick={() => cfg({ family: f.id })}>{f.label}</Chip>)}
          </div>
          <div className="am-field"><span>Candidature attendue</span>
            <div className="am-row" role="group" aria-label="Candidature attendue">{CANDIDATE_TYPES.map((t) => <Chip key={t} active={d.config.candidate === t} onClick={() => cfg({ candidate: t })}>{CANDIDATE_LABEL[t]}</Chip>)}</div>
          </div>
          {d.config.candidate === "groupe" && (
            <div className="aa-two">
              <label className="am-field"><span>Membres par nommé, minimum</span><input className="am-input" type="number" min={2} max={16} value={d.config.groupMin} onChange={(ev) => cfg({ groupMin: Number(ev.target.value) })} /></label>
              <label className="am-field"><span>Maximum</span><input className="am-input" type="number" min={2} max={16} value={d.config.groupMax} onChange={(ev) => cfg({ groupMax: Number(ev.target.value) })} /></label>
            </div>
          )}
          <div className="aa-checks">
            <label><input type="checkbox" checked={d.config.coLaureates} onChange={(ev) => cfg({ coLaureates: ev.target.checked })} /> Co-lauréats possibles</label>
            <label><input type="checkbox" checked={d.config.honorary} onChange={(ev) => cfg({ honorary: ev.target.checked })} /> Distinction honorifique (sans nomination ni vote)</label>
          </div>
          {d.config.honorary && <p className="am-hint-text">Remise pendant la cérémonie, à la place choisie dans l&apos;ordre des catégories. Aucun nommé, aucun pourcentage, aucun classement.</p>}
        </fieldset>

        <fieldset className="am-fieldset" disabled={locked || d.config.honorary}>
          <legend>Scrutin</legend>
          <div className="am-row" role="group" aria-label="Type de scrutin">{BALLOT_KINDS.map((k) => <Chip key={k} active={d.kind === k} onClick={() => !locked && set({ kind: k, config: parseConfig(k, d.config) })}>{KIND_LABEL[k]}</Chip>)}</div>
          {(d.kind === "multi" || d.kind === "ranked" || d.kind === "pair" || d.kind === "choices") && (
            <div className="aa-two">
              <label className="am-field"><span>Minimum</span><input className="am-input" type="number" min={1} value={d.config.min} onChange={(ev) => cfg({ min: Number(ev.target.value) })} /></label>
              <label className="am-field"><span>Maximum</span><input className="am-input" type="number" min={1} value={d.config.max} onChange={(ev) => cfg({ max: Number(ev.target.value), ...(d.kind === "ranked" ? { points: [] } : {}) })} /></label>
            </div>
          )}
          {d.kind === "ranked" && (
            <div className="am-field"><span>Barème (points par place, jamais croissant)</span>
              <div className="am-row">{d.config.points.map((p, i) => <label key={i} className="aa-pt"><small>{i + 1}{i ? "e" : "re"}</small><input className="am-input" type="number" min={0} max={100} value={p} onChange={(ev) => setD({ ...d, config: { ...d.config, points: d.config.points.map((x, j) => (j === i ? Number(ev.target.value) : x)) } })} onBlur={() => cfg({})} /></label>)}</div>
            </div>
          )}
          {d.kind === "choices" && (
            <div className="am-field"><span>Options</span>
              {d.config.choices.map((c, i) => (
                <div key={i} className="am-row"><input className="am-input" value={c.label} maxLength={80} onChange={(ev) => setD({ ...d, config: { ...d.config, choices: d.config.choices.map((x, j) => (j === i ? { ...x, label: ev.target.value } : x)) } })} onBlur={() => cfg({})} />
                  <button type="button" className="am-btn" aria-label="Retirer l'option" onClick={() => cfg({ choices: d.config.choices.filter((_, j) => j !== i) })}><Trash2 size={16} aria-hidden="true" /></button></div>
              ))}
              <button type="button" className="am-btn" onClick={() => setD({ ...d, config: { ...d.config, choices: [...d.config.choices, { id: `c${Date.now().toString(36)}`, label: "Nouvelle option" }] } })}><Plus size={16} aria-hidden="true" /> Ajouter une option</button>
            </div>
          )}
          {d.kind === "free" && <label className="am-field"><span>Longueur maximale</span><input className="am-input" type="number" min={20} max={1000} value={d.config.maxLength} onChange={(ev) => cfg({ maxLength: Number(ev.target.value) })} /></label>}
          <div className="aa-checks">
            <label><input type="checkbox" checked={d.config.allowAbstain} onChange={(ev) => cfg({ allowAbstain: ev.target.checked })} /> Abstention possible</label>
            <label><input type="checkbox" checked={d.config.required} onChange={(ev) => cfg({ required: ev.target.checked })} /> Réponse obligatoire</label>
            <label><input type="checkbox" checked={d.config.allowSelfVote} onChange={(ev) => cfg({ allowSelfVote: ev.target.checked })} /> Vote pour soi-même autorisé</label>
            <label><input type="checkbox" checked={d.config.allowChange} onChange={(ev) => cfg({ allowChange: ev.target.checked })} /> Modification après envoi autorisée</label>
          </div>
          {d.kind !== "free" && (
            <div className="am-field"><span>En cas d&apos;égalité en tête</span>
              <div className="am-row">
                <Chip active={d.config.tieBreak === "ex_aequo"} onClick={() => cfg({ tieBreak: "ex_aequo" })}>Ex aequo</Chip>
                {d.kind === "ranked" && <Chip active={d.config.tieBreak === "first_places"} onClick={() => cfg({ tieBreak: "first_places" })}>Plus de premières places</Chip>}
                <Chip active={d.config.tieBreak === "owner"} onClick={() => cfg({ tieBreak: "owner" })}>Décision motivée du propriétaire</Chip>
              </div>
            </div>
          )}
        </fieldset>

        <div className="aa-two">
          <label className="am-field"><span>Ouverture propre (facultatif)</span><input className="am-input" type="datetime-local" value={toLocalInput(d.opensAt)} onChange={(ev) => set({ opensAt: fromLocalInput(ev.target.value) })} /></label>
          <label className="am-field"><span>Clôture propre (facultatif)</span><input className="am-input" type="datetime-local" value={toLocalInput(d.closesAt)} onChange={(ev) => set({ closesAt: fromLocalInput(ev.target.value) })} /></label>
        </div>
        <div className="am-field"><span>Statut</span>
          <div className="am-row">{(Object.keys(CAT_STATUS) as Category["status"][]).map((s) => <Chip key={s} active={d.status === s} onClick={() => set({ status: s })}>{CAT_STATUS[s]}</Chip>)}</div>
          <small className="aa-help">{CAT_HELP[d.status]}</small>
          {d.status === "open" && issues.length > 0 && <small className="aa-issue">Ouverture impossible : {issues.join(" ")}</small>}
        </div>

        {d.id ? (
          <NomineesStudio
            categoryId={d.id} slug={d.slug} kind={d.kind} config={d.config} locked={locked}
            nominees={nominees} members={members} run={run} confirm={confirm} notify={notify}
          />
        ) : <p className="am-help">Enregistre la catégorie pour ajouter ses nommés.</p>}
      </div>
    </EditorSheet>
  );
}
