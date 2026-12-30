"use client";
/* eslint-disable @next/next/no-img-element */
// Studio des Guilde Otaku Awards. L'admin prépare l'édition, les catégories, les nommés et les
// votants. Il ne voit JAMAIS de décompte : les résultats sont dans l'onglet du propriétaire,
// qui exige en plus une phrase secrète distincte (vérifiée par le serveur).
import { VisualField } from "../admin-ui/VisualField";
import CategoryShare from "../awards/CategoryShare";
import { awardCategoryPath } from "../../lib/awards/share";
import { HallPanel } from "./HallPanel";
import { ArchivePanel } from "./ArchivePanel";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Copy, ExternalLink, Pencil, Plus, Save, Trash2, Undo2 } from "lucide-react";
import AdminShell from "../admin-ui/AdminShell";
import { Chip, EditorSheet, useConfirm, useToast } from "../admin-ui/ui";
import { fetchMembers } from "../utils/dataAdapter";
import type { Member } from "../../data/members";
import { KIND_LABEL, categoryIssues, parseConfig } from "../../lib/awards/engine";
import { BALLOT_KINDS, NOMINEE_KINDS, type BallotKind, type Category, type CategoryConfig, type Edition, type EditionStatus, type Nominee, type NomineeKind } from "../../lib/awards/types";
import { EMBLEMS, Emblem, NOMINEE_KIND_LABEL } from "../awards/parts";
import { CATEGORY_FAMILIES } from "../../lib/awards/families";
import { CANDIDATE_TYPES, type CandidateType } from "../../lib/awards/types";
import { ApiError, adminOp, api, fromLocalInput, toLocalInput, type AdminState } from "./api";
import Voters from "./Voters";
import OwnerPanel from "./OwnerPanel";
import LiveOwnerResults from "./LiveOwnerResults";
import Assistant from "./Assistant";
import NomineesStudio from "./NomineesStudio";
import {
  resolveCategoryEditorStatus,
  type CategoryStatusIntent
} from "../../lib/awards/category-editor";
import VoteSimulation from "./VoteSimulation";
import "./admin-awards.css";

const CANDIDATE_LABEL: Record<CandidateType, string> = {
  membre: "Un membre", duo: "Duo (2 membres)", couple: "Couple (2 membres)", groupe: "Groupe ou drama",
  oeuvre: "Œuvre (anime, manga...)", expression: "Mot ou moment", libre: "Libre",
};

type Tab = "assistant" | "edition" | "categories" | "votants" | "hall" | "resultats" | "simulation";
const TABS: { key: Tab; label: string }[] = [
  { key: "assistant", label: "Assistant" }, { key: "simulation", label: "Simuler le vote" }, { key: "edition", label: "Édition" }, { key: "categories", label: "Catégories et nommés" }, { key: "votants", label: "Votants" }, { key: "hall", label: "Hall of Fame" }, { key: "resultats", label: "Résultats (propriétaire)" },
];
const EDITION_STATUS: { key: EditionStatus; label: string; help: string }[] = [
  { key: "draft", label: "Brouillon", help: "Invisible du public." },
  { key: "announced", label: "Annoncée", help: "Identité, dates et catégories annoncées, sans nommés." },
  { key: "nominations", label: "Nominations", help: "Les nommés sont publiés ; le vote n'est pas ouvert." },
  { key: "voting", label: "Vote ouvert", help: "Le public peut voter entre l'ouverture et la clôture." },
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
      actions={e ? <>
        <button type="button" className="am-btn" onClick={() => setTab("simulation")}>Simuler le vote</button>
        <a className="am-btn" href="/awards" target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" /> Voir la page publique</a>
      </> : undefined}>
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
            <NewEdition onCreate={(b) => run(async () => { const x = await adminOp<Edition>("edition.save", b); setEditionId(x.id); await load(x.id); }, "Édition créée.")} />
          </div>
          {e && (
            <>
              <div className="am-tabs" role="tablist" aria-label="Rubriques des Awards">
                {TABS.map((t) => <button key={t.key} role="tab" className="am-tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>{t.label}</button>)}
              </div>
              <div className="aa-tabpanel" role="tabpanel">
                {tab === "assistant" && <Assistant e={e} state={state} onTab={setTab} run={run} confirm={confirm} />}
                {tab === "edition" && <EditionForm key={e.id} e={e} state={state} run={run} confirm={confirm} />}
                {tab === "categories" && <Categories e={e} state={state} members={members} run={run} confirm={confirm} />}
                {tab === "votants" && <Voters e={e} state={state} members={members} run={run} confirm={confirm} notify={notify} />}
                {tab === "hall" && <><HallPanel members={members} /><ArchivePanel members={members} confirm={confirm} notify={notify} /></>}
                {tab === "simulation" && <VoteSimulation key={e.id} e={e} state={state} members={members} />}
                {tab === "resultats" && <><LiveOwnerResults key={e.id} editionId={e.id} /><OwnerPanel e={e} members={members} notify={notify} confirm={confirm} /></>}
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

function NewEdition({ onCreate }: { onCreate: (b: Record<string, unknown>) => void }) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());
  if (!open) return <button className="am-btn" onClick={() => setOpen(true)}><Plus size={16} aria-hidden="true" /> Nouvelle édition</button>;
  return (
    <div className="am-row">
      <label className="am-field"><span>Année</span><input className="am-input" type="number" min={2020} max={2100} value={year} onChange={(ev) => setYear(Number(ev.target.value))} style={{ width: 110 }} /></label>
      <button className="am-btn am-btn--gold" onClick={() => { onCreate({ slug: `awards-${year}`, year, title: "Guilde Otaku Awards", status: "draft" }); setOpen(false); }}>Créer en brouillon</button>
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
        {e.year === 2026 &&
          (["voting", "paused"].includes(e.status) ||
           (e.status === "closed" &&
            (state.categories ?? []).some(c => c.status === "open"))) && (
          <button
            className="am-btn"
            style={{ borderColor: "#c84040", color: "#ff7777" }}
            onClick={async () => {
              if (!(await confirm({
                title: "Clôturer tous les votes ?",
                body: "Tous les bulletins existants seront conservés. Aucun résultat ne sera publié.",
                confirmLabel: "Clôturer",
                danger: true
              }))) return;

              await run(
                () => adminOp("edition.save", {
                  id: e.id,
                  status: "closed",
                  closePublicAll: true
                }),
                "Tous les votes sont clôturés."
              );
            }}
          >
            Clôturer tous les votes
          </button>
        )}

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
const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

function Categories({ e, state, members, run, confirm }: { e: Edition; state: AdminState; members: Member[]; run: Run; confirm: Confirm }) {
  const cats = state.categories ?? [];
  const noms = state.nominees ?? [];
  const [edit, setEdit] = useState<CatDraft | null>(null);
  const move = (i: number, d: -1 | 1) => {
    const order = cats.map((c) => c.id); const j = i + d;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    void run(() => adminOp("category.reorder", { editionId: e.id, order }));
  };
  const open = (c?: Category) => setEdit(c ? { id: c.id, slug: c.slug, title: c.title, question: c.question, description: c.description, emblem: c.emblem, mediaUrl: c.mediaUrl ?? "", kind: c.kind, config: c.config, status: c.status, opensAt: c.opensAt, closesAt: c.closesAt }
    : { slug: "", title: "", question: "", description: "", emblem: "etoile", mediaUrl: "", kind: "single", config: parseConfig("single", {}), status: "draft", opensAt: null, closesAt: null });
  const current = edit?.id ? cats.find((c) => c.id === edit.id) : undefined;
  return (
    <section>
      <div className="am-row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <p className="am-help">Chaque catégorie a son propre état : en préparation et masquée restent invisibles ; annoncée et nominations sont publiques sans vote. Le vote n&apos;ouvre que si la catégorie est « Votes ouverts » et l&apos;édition « Vote ouvert ».</p>
        <button className="am-btn am-btn--gold" onClick={() => open()}><Plus size={16} aria-hidden="true" /> Nouvelle catégorie</button>
      </div>
      {!cats.length && <p className="am-empty">Aucune catégorie pour cette édition.</p>}
      <ol className="aa-cats">
        {cats.map((c, i) => {
          const issues = state.issues?.[c.id] ?? [];
          const n = noms.filter((x) => x.categoryId === c.id);
          const r = state.results?.[c.id];
          return (
            <li key={c.id} className="am-panel aa-cat">
              <Emblem name={c.emblem} className="aa-emb" />
              <div className="aa-cat-main">
                <b>{String(i + 1).padStart(2, "0")} · {c.title}</b>
                <span>{KIND_LABEL[c.kind]} · {n.filter((x) => !x.withdrawn).length} nommé{n.length > 1 ? "s" : ""}{n.some((x) => x.withdrawn) ? ` (${n.filter((x) => x.withdrawn).length} retiré)` : ""} · <em>{CAT_STATUS[c.status]}</em>{r ? ` · résultat ${r === "published" ? "publié" : "validé"}` : ""}</span>
                {issues.length > 0 && <small className="aa-issue">{issues.join(" ")}</small>}
              </div>
              <div className="aa-cat-act">
                <button className="am-btn" aria-label="Monter" onClick={() => move(i, -1)} disabled={i === 0}><ArrowUp size={16} aria-hidden="true" /></button>
                <button className="am-btn" aria-label="Descendre" onClick={() => move(i, 1)} disabled={i === cats.length - 1}><ArrowDown size={16} aria-hidden="true" /></button>
                <label className="aa-quick">
                  <span className="gk-sr">État de {c.title}</span>
                  <select className="am-input" value={c.status} onChange={(ev) => { const s = ev.target.value as Category["status"]; void run(() => adminOp("category.save", { editionId: e.id, id: c.id, status: s }), `${c.title} : ${CAT_STATUS[s]}.`); }}>
                    {(Object.keys(CAT_STATUS) as Category["status"][]).map((s) => <option key={s} value={s} disabled={(c.status === "open" || c.status === "closed") && s !== "open" && s !== "closed"}>{CAT_STATUS[s]}</option>)}
                  </select>
                </label>
                <button className="am-btn" onClick={() => open(c)}><Pencil size={16} aria-hidden="true" /> Modifier</button>
                <button className="am-btn" onClick={() => void run(() => adminOp("category.duplicate", { editionId: e.id, id: c.id }), "Catégorie dupliquée (brouillon).")}><Copy size={16} aria-hidden="true" /> Dupliquer</button>
                <a className="am-btn" href={awardCategoryPath(e.slug, c.slug)} target="_blank" rel="noreferrer" aria-label="Aperçu public"><ExternalLink size={16} aria-hidden="true" /></a>
                {e.status !== "draft" &&
                  c.status !== "draft" &&
                  c.status !== "hidden" && (
                    <CategoryShare
                      edition={e.slug}
                      category={c.slug}
                      title={c.title}
                      compact
                    />
                  )}
                <button className="am-btn" aria-label={`Supprimer ${c.title}`} onClick={async () => { if (await confirm({ title: `Supprimer « ${c.title} » ?`, body: "La catégorie et ses nommés sont supprimés. Impossible une fois le vote ouvert.", confirmLabel: "Supprimer", danger: true })) void run(() => adminOp("category.delete", { editionId: e.id, id: c.id }), "Catégorie supprimée."); }}><Trash2 size={16} aria-hidden="true" /></button>
              </div>
            </li>
          );
        })}
      </ol>
      {edit && <CategorySheet e={e} d={edit} setD={setEdit} current={current} nominees={noms.filter((x) => x.categoryId === edit.id)} members={members} run={run} confirm={confirm} />}
    </section>
  );
}

function CategorySheet({ e, d: draft, setD, current, nominees, members, run, confirm }: { e: Edition; d: CatDraft; setD: (d: CatDraft | null) => void; current?: Category; nominees: Nominee[]; members: Member[]; run: Run; confirm: Confirm }) {
  const locked = !!current && (current.status === "open" || current.status === "closed");

  const [statusIntent, setStatusIntent] =
    useState<CategoryStatusIntent | null>(null);

  const resolution = resolveCategoryEditorStatus(
    draft,
    current,
    statusIntent
  );

  const statusChangedExternally =
    !!current && draft.status !== current.status;

  const d: CatDraft = {
    ...draft,
    status: resolution.status,
    ...(locked && current
      ? {
          kind: current.kind,
          config: current.config
        }
      : {}),
    ...(locked && current && statusChangedExternally
      ? {
          opensAt: current.opensAt,
          closesAt: current.closesAt
        }
      : {})
  };

  const set = (p: Partial<CatDraft>) => setD({
    ...d,
    status: current?.status ?? d.status,
    ...p
  });
  const cfg = (p: Partial<CategoryConfig>) => set({ config: parseConfig(d.kind, { ...d.config, ...p }) });
  const dirty = !current || JSON.stringify({ ...d, mediaUrl: d.mediaUrl || null }) !== JSON.stringify({ id: current.id, slug: current.slug, title: current.title, question: current.question, description: current.description, emblem: current.emblem, mediaUrl: current.mediaUrl, kind: current.kind, config: current.config, status: current.status, opensAt: current.opensAt, closesAt: current.closesAt });
  const issues = categoryIssues({ ...d }, nominees);
  const save = async (status?: Category["status"]) => {
    const body: Record<string, unknown> = { editionId: e.id, ...(d.id ? { id: d.id } : {}), slug: d.slug || slugify(d.title), title: d.title, question: d.question, description: d.description, emblem: d.emblem, mediaUrl: d.mediaUrl };
    const requestedStatus = status ?? resolution.requested;

    // Le simple enregistrement des textes ne change plus le statut.
    if (!current || (
      requestedStatus &&
      (!locked ||
        requestedStatus === "open" ||
        requestedStatus === "closed")
    )) {
      body.status = requestedStatus ?? d.status;
    }

    if (!current || d.opensAt !== current.opensAt)
      body.opensAt = d.opensAt;

    if (!current || d.closesAt !== current.closesAt)
      body.closesAt = d.closesAt;

    if (!current || (!locked && d.kind !== current.kind))
      body.kind = d.kind;

    if (!current || (
      !locked &&
      JSON.stringify(d.config) !== JSON.stringify(current.config)
    )) {
      body.config = d.config;
    }
    body.publishRanking = !!d.config.publishRanking;
    const ok = await run(async () => { const c = await adminOp<Category>("category.save", body); setStatusIntent(null);
      setD({
        ...d,
        id: c.id,
        slug: c.slug,
        status: c.status,
        kind: c.kind,
        config: c.config,
        opensAt: c.opensAt,
        closesAt: c.closesAt
      }); }, "Catégorie enregistrée.");
    return ok;
  };
  return (
    <EditorSheet kicker="Catégorie" title={d.title || "Nouvelle catégorie"} dirty={dirty} onClose={() => setD(null)} confirm={confirm}
      footer={<><button className="am-btn" onClick={() => setD(null)}>Fermer</button><button className="am-btn am-btn--gold" disabled={!d.title.trim()} onClick={() => void save()}><Save size={16} aria-hidden="true" /> Enregistrer les réglages</button></>}>
      <div className="aa-sheet">
        {current &&
          !current.config.honorary &&
          d.kind === current.kind &&
          JSON.stringify(d.config) === JSON.stringify(current.config) &&
          (
          ["draft", "announced", "nominations"].includes(e.status) ||
          (e.year === 2026 && e.status === "voting" &&
           current.status !== "closed")
        ) &&
          <NomineesStudio
            key={current.id}
            category={current}
            nominees={nominees}
            members={members}
            run={run}
          />
        }

        {locked && <div className="am-alert am-alert--info">Le scrutin de cette catégorie a commencé : son type et ses règles sont verrouillés. Les textes restent modifiables. Les ajouts sont autorisés tant que les votes sont ouverts. Un nommé peut être retiré (ses voix sont alors écartées du décompte, sans être effacées).</div>}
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

        {!d.config.honorary && d.kind !== "free" && (
          <fieldset className="am-fieldset aa-ranking-settings">
            <legend>Présentation du résultat</legend>
            <p className="am-help">
              Les résultats restent secrets jusqu'à leur publication officielle.
            </p>
            <div className="aa-checks">
              <label>
                <input type="checkbox"
                  checked={!!d.config.publishRanking}
                  onChange={ev =>
                    cfg({ publishRanking: ev.target.checked })
                  }
                />
                Publier aussi le classement complet après le podium
              </label>
            </div>
            <small>
              Désactivé : uniquement le podium si le propriétaire
              autorise sa publication. Activé : les autres places
              seront ajoutées lors de la validation du résultat.
            </small>
          </fieldset>
        )}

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
          <div className="am-row">{(Object.keys(CAT_STATUS) as Category["status"][])
  .filter(s => !locked || s === "open" || s === "closed")
  .map((s) => <Chip
    key={s}
    active={d.status === s}
    onClick={() => setStatusIntent({
      id: d.id,
      baseline: current?.status,
      next: s
    })}
  >{CAT_STATUS[s]}</Chip>)}</div>
          <small className="aa-help">{CAT_HELP[d.status]}</small>
          {d.status === "open" && issues.length > 0 && <small className="aa-issue">Ouverture impossible : {issues.join(" ")}</small>}
        </div>

        {d.id ? (current?.config.honorary ? <p className="am-help">Hommage annuel : aucun nommé.</p> : <>
          <NomineesEditor nickname={d.slug === "surnom-de-l-annee" || /^surnom /i.test(d.title)} categoryId={d.id} kind={d.kind} locked={locked} canAddDuringVote={!!current && e.year === 2026 && e.status === "voting" && current.status === "open"} nominees={nominees} members={members} run={run} confirm={confirm} />
        </>) : <p className="am-help">Enregistre la catégorie pour ajouter ses nommés.</p>}
      </div>
    </EditorSheet>
  );
}

function NomineesEditor({ nickname = false, categoryId, kind, locked, canAddDuringVote = false, nominees, members, run, confirm }: { nickname?: boolean; categoryId: number; kind: BallotKind; locked: boolean; canAddDuringVote?: boolean; nominees: Nominee[]; members: Member[]; run: Run; confirm: Confirm }) {
  const blank = { kind: (nickname ? "custom" : "member") as NomineeKind, memberIds: [] as number[], title: "", subtitle: "", description: "", imageUrl: "", linkUrl: "" };
  const [n, setN] = useState<typeof blank & { id?: number }>(blank);
  const [q, setQ] = useState("");
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const found = q.trim() ? members.filter((m) => m.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : [];
  const auto = (ids: number[]) => ids.map((id) => byId.get(id)?.name ?? "").filter(Boolean).join(ids.length > 2 ? ", " : " et ");
  const addMember = (id: number) => {
    const ids = n.kind === "member" ? [id] : n.memberIds.includes(id) ? n.memberIds : [...n.memberIds, id];
    const wasAuto = !n.title || n.title === auto(n.memberIds);
    setN({ ...n, memberIds: ids, ...(wasAuto ? { title: auto(ids) } : {}), ...(n.kind === "member" && byId.get(id) ? { subtitle: n.subtitle || byId.get(id)!.rank } : {}) });
    setQ("");
  };
  const usesMembers = ["member", "duo", "group", "team"].includes(n.kind);
  const save = () => run(async () => {
    await adminOp("nominee.save", { categoryId, ...(n.id ? { id: n.id } : {}), kind: n.kind, memberIds: usesMembers ? n.memberIds : [], title: n.title, subtitle: n.subtitle, description: n.description, imageUrl: n.imageUrl, linkUrl: n.linkUrl });
    setN(blank);
  }, n.id ? "Nommé modifié." : "Nommé ajouté.");
  if (kind === "yesno" || kind === "choices" || kind === "free") return <p className="am-help">Ce type de question n&apos;a pas de nommés.</p>;
  return (
    <fieldset className="am-fieldset">
      <legend>Nommés ({nominees.filter((x) => !x.withdrawn).length})</legend>
      {kind === "pair" && <p className="am-help">Duo composé par les votants : ajoute ici des membres individuels ; chaque votant compose son duo ou son groupe parmi eux.</p>}
      <ul className="aa-noms">
        {nominees.map((x) => (
          <li key={x.id} data-withdrawn={x.withdrawn || undefined}>
            <span className="aa-faces">{x.memberIds.slice(0, 3).map((id) => { const m = byId.get(id); const src = m?.animeChar || m?.photo; return src ? <img key={id} src={src} alt="" /> : <i key={id} />; })}{!x.memberIds.length && (x.imageUrl ? <img src={x.imageUrl} alt="" /> : <i />)}</span>
            <span><b>{x.title}</b><small>{NOMINEE_KIND_LABEL[x.kind]}{x.subtitle ? ` · ${x.subtitle}` : ""}{x.withdrawn ? " · retiré" : ""}</small></span>
            {!x.withdrawn && <button className="am-btn" onClick={() => setN({ id: x.id, kind: x.kind, memberIds: x.memberIds, title: x.title, subtitle: x.subtitle, description: x.description, imageUrl: x.imageUrl ?? "", linkUrl: x.linkUrl ?? "" })}><Pencil size={15} aria-hidden="true" /></button>}
            {locked ? (!x.withdrawn && <button className="am-btn" onClick={async () => { if (await confirm({ title: `Retirer « ${x.title} » ?`, body: "Le nommé disparaît de la page et du bulletin. Les voix déjà reçues restent en base mais sont écartées du décompte. Un retrait est définitif pendant le scrutin.", confirmLabel: "Retirer", danger: true })) void run(() => adminOp("nominee.save", { categoryId, id: x.id, withdrawn: true }), "Nommé retiré."); }}><Undo2 size={15} aria-hidden="true" /> Retirer</button>)
              : <button className="am-btn" aria-label={`Supprimer ${x.title}`} onClick={async () => { if (await confirm({ title: `Supprimer « ${x.title} » ?`, body: "Le nommé est supprimé de la catégorie.", confirmLabel: "Supprimer", danger: true })) void run(() => adminOp("nominee.delete", { categoryId, id: x.id }), "Nommé supprimé."); }}><Trash2 size={15} aria-hidden="true" /></button>}
          </li>
        ))}
      </ul>
      {(!locked || n.id || canAddDuringVote) && (
        <div className="aa-nom-form">
          <h3>{nickname ? (n.id ? "Modifier le surnom" : "Ajouter un surnom") : (n.id ? "Modifier le nommé" : "Ajouter un nommé")}</h3>
          {!nickname && (!n.id || !locked) ? (
            <div className="am-row" role="group" aria-label="Type de nommé">{NOMINEE_KINDS.filter((k) => kind !== "pair" || k === "member").map((k) => <Chip key={k} active={n.kind === k} onClick={() => setN({ ...n, kind: k, memberIds: k === "member" ? n.memberIds.slice(0, 1) : n.memberIds })}>{NOMINEE_KIND_LABEL[k]}</Chip>)}</div>
          ) : null}
          {!nickname && usesMembers && (!locked || (!n.id && canAddDuringVote)) && (
            <div className="am-field"><span>Membres de l&apos;annuaire</span>
              <div className="am-row">{n.memberIds.map((id) => <Chip key={id} active onClick={() => setN({ ...n, memberIds: n.memberIds.filter((x) => x !== id) })}>{byId.get(id)?.name ?? id} ×</Chip>)}</div>
              <input className="am-input" value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Chercher un membre" />
              {found.length > 0 && <div className="am-row">{found.map((m) => <button key={m.id} type="button" className="am-btn" onClick={() => addMember(m.id)}>{m.name}</button>)}</div>}
            </div>
          )}
          <label className="am-field"><span>{nickname ? "Surnom affiché" : "Nom affiché"} <b>*</b></span><input className="am-input" value={n.title} maxLength={100} onChange={(ev) => setN({ ...n, title: ev.target.value })} /></label>

          {/* NICKNAME_EDITOR_V3 */}
          {nickname && (!locked || (!n.id && canAddDuringVote)) && (
            <div className="aa-nickname-association">
              <label className="am-field">
                <span>Membre associé au surnom</span>

                <select
                  className="am-input"
                  value={n.memberIds[0] ?? 0}
                  onChange={(ev) => {
                    const member = byId.get(
                      Number(ev.target.value)
                    );

                    setN({
                      ...n,
                      kind: member ? "member" : "custom",
                      memberIds: member ? [member.id] : [],
                      subtitle: member?.name ?? "",
                      imageUrl: member ? "" : n.imageUrl
                    });
                  }}
                >
                  <option value={0}>
                    Aucun membre associé
                  </option>

                  {[...members]
                    .sort((a, b) =>
                      a.name.localeCompare(b.name, "fr")
                    )
                    .map(member => (
                      <option
                        key={member.id}
                        value={member.id}
                      >
                        {member.name}
                      </option>
                    ))}
                </select>
              </label>

              {n.memberIds.length > 0 && (() => {
                const member = byId.get(n.memberIds[0]);

                if (!member) return null;

                return (
                  <div className="aa-nickname-preview">
                    <div className="aa-nickname-preview-header">
                      <strong>{n.title || "Surnom"}</strong>
                      <small>{member.name}</small>
                    </div>

                    <div className="aa-nickname-portraits">
                      {member.animeChar && (
                        <figure>
                          <img
                            src={member.animeChar}
                            alt="Portrait anime"
                          />
                          <figcaption>Anime</figcaption>
                        </figure>
                      )}

                      {member.photo && (
                        <figure>
                          <img
                            src={member.photo}
                            alt="Photo réelle"
                          />
                          <figcaption>Réel</figcaption>
                        </figure>
                      )}
                    </div>

                    <small className="am-help">
                      Le surnom et le membre forment une seule
                      candidature. Les portraits proviennent
                      de sa fiche publique.
                    </small>
                  </div>
                );
              })()}
            </div>
          )}

          <label className="am-field"><span>Sous-titre</span><input className="am-input" value={n.subtitle} maxLength={120} onChange={(ev) => setN({ ...n, subtitle: ev.target.value })} /></label>
          <label className="am-field"><span>Pourquoi cette nomination</span><textarea className="am-input" rows={2} value={n.description} maxLength={800} onChange={(ev) => setN({ ...n, description: ev.target.value })} /></label>
          {!usesMembers && <label className="am-field"><span>Image (https:// ou chemin du site ; droits d&apos;usage à vérifier)</span><input className="am-input" value={n.imageUrl} maxLength={500} onChange={(ev) => setN({ ...n, imageUrl: ev.target.value })} /></label>}
          <label className="am-field"><span>Lien (facultatif)</span><input className="am-input" value={n.linkUrl} maxLength={500} onChange={(ev) => setN({ ...n, linkUrl: ev.target.value })} /></label>
          <div className="am-row">
            <button type="button" className="am-btn am-btn--gold" disabled={!n.title.trim() || (usesMembers && !n.memberIds.length)} onClick={() => void save()}>{nickname ? (n.id ? "Enregistrer le surnom" : "Ajouter le surnom") : (n.id ? "Enregistrer le nommé" : "Ajouter")}</button>
            {n.id && <button type="button" className="am-btn" onClick={() => setN(blank)}>Annuler</button>}
          </div>
        </div>
      )}
    </fieldset>
  );
}
