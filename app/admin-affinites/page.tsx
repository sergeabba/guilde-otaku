"use client";

// Affinités (admin) : comprendre et corriger le calcul automatique (Kyōmei, Nakama).
// Tout part des vraies fiches ; l'admin peut rattacher un titre à une famille, l'en exclure,
// éditer les familles et leurs alias, masquer une paire ou une raison, et régler les poids
// (qui ordonnent les cartes, jamais affichés en pourcentage).
import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import AdminShell from "../admin-ui/AdminShell";
import { Chip, ListToolbar, SaveStatus, norm, useConfirm, useToast, useUnsavedGuard, type SaveState } from "../admin-ui/ui";
import { getAdminHeaders } from "../../lib/admin-fetch";
import {
  DEFAULT_CONFIG, NO_FAMILY, REASON_KINDS, REASON_LABEL, familyOf, pairKey,
  type AffinityConfig, type FranchiseFamily, type PairAffinity, type ReasonKind,
} from "../../lib/affinity";
import "../admin-accueil/admin-accueil.css";
import "./admin-affinites.css";

interface Payload {
  available: boolean; updatedAt: string | null; config: AffinityConfig;
  members: { id: number; name: string }[];
  titles: { key: string; title: string; uses: number; origin: number; family: string | null }[];
  pairs: PairAffinity[];
}
type Tab = "paires" | "titres" | "familles" | "poids";

export default function AdminAffinitesPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [cfg, setCfg] = useState<AffinityConfig>(DEFAULT_CONFIG);
  const [state, setState] = useState<SaveState>({ kind: "idle" });
  const [tab, setTab] = useState<Tab>("paires");
  const [query, setQuery] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [confirm, confirmNode] = useConfirm();
  const [notify, toasts] = useToast();
  useUnsavedGuard(state.kind === "dirty", confirm);

  const load = useCallback(async (): Promise<boolean> => {
    const r = await fetch("/api/admin/affinites", { cache: "no-store", headers: getAdminHeaders() });
    if (r.status === 401) return false;
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(d.error || `Erreur ${r.status}`); return true; }
    setData(d as Payload); setCfg((d as Payload).config); setState({ kind: "idle" }); setErr(null);
    return true;
  }, []);
  useEffect(() => {
    let stop = false, t = 0;
    const run = async () => { if (!stop && !(await load())) t = window.setTimeout(run, 1500); };
    void run();
    return () => { stop = true; window.clearTimeout(t); };
  }, [load]);

  const edit = (f: (c: AffinityConfig) => AffinityConfig) => { setCfg((c) => f(c)); setState({ kind: "dirty" }); };
  const nameOf = useMemo(() => { const m = new Map(data?.members.map((x) => [x.id, x.name])); return (id: number) => m.get(id) ?? `Membre ${id}`; }, [data]);

  const save = async () => {
    setState({ kind: "saving" });
    const r = await fetch("/api/admin/affinites", { method: "PUT", headers: getAdminHeaders(), body: JSON.stringify({ config: cfg }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setState({ kind: "error", message: d.error || `Erreur ${r.status}` }); notify(d.error || "Enregistrement impossible", "error"); return; }
    notify("Affinités enregistrées, le site est à jour", "ok");
    await load(); setState({ kind: "saved", at: Date.now() });
  };
  const reset = async () => {
    if (await confirm({ title: "Revenir aux réglages par défaut ?", body: "Familles, rattachements, masquages et poids reprennent leurs valeurs d'origine. Rien n'est enregistré tant que tu n'appuies pas sur Enregistrer.", confirmLabel: "Revenir aux valeurs par défaut", danger: true }))
      edit(() => DEFAULT_CONFIG);
  };

  // Aperçu recalculé avec les réglages en cours, masquages compris (identique au site).
  const pairs = useMemo(() => (data ? recompute(data, cfg) : []), [data, cfg]);
  const q = norm(query);
  const shownPairs = pairs.filter((p) => !q || norm(`${nameOf(p.a)} ${nameOf(p.b)}`).includes(q));
  const shownTitles = (data?.titles ?? []).filter((t) => !q || norm(t.title).includes(q));

  const readOnly = !!data && !data.available;
  return (
    <AdminShell
      section="affinites" title="Affinités"
      intro="Les affinités sont calculées à partir des fiches : univers du personnage incarné, favoris, musiques, équipes et distinctions partagées. Ici, tu corriges ce calcul ; les liens personnels se gèrent dans « Liens »."
      status={<SaveStatus state={state} />}
      actions={<>
        <button type="button" className="am-btn" onClick={reset} disabled={readOnly}><RotateCcw size={16} aria-hidden="true" /> Par défaut</button>
        <button type="button" className="am-btn am-btn--gold" onClick={save} disabled={readOnly || state.kind !== "dirty"}><Save size={16} aria-hidden="true" /> Enregistrer</button>
      </>}
    >
      {err && <p className="am-alert" role="alert">{err}</p>}
      {readOnly && <p className="am-alert">Lecture seule : la table des réglages n&apos;existe pas encore (migration <code>2026-12-11_site_settings.sql</code>, voir docs/INSTALLATION-PRODUCTION.md). Le site utilise les réglages par défaut ci-dessous.</p>}
      {!data && !err && <p className="am-empty-state">Chargement…</p>}
      {data && (
        <>
          <div className="af-tabs am-chips" role="tablist" aria-label="Vue">
            {([["paires", `Paires (${pairs.length})`], ["titres", `Titres (${data.titles.length})`], ["familles", `Familles (${cfg.families.length})`], ["poids", "Pertinence"]] as const).map(([k, l]) => (
              <Chip key={k} active={tab === k} onClick={() => setTab(k)}>{l}</Chip>
            ))}
          </div>

          {(tab === "paires" || tab === "titres") && (
            <ListToolbar query={query} onQuery={setQuery} placeholder={tab === "paires" ? "Chercher un membre" : "Chercher un titre"} count={tab === "paires" ? shownPairs.length : shownTitles.length} total={tab === "paires" ? pairs.length : data.titles.length} />
          )}

          {tab === "paires" && (cfg.families !== data.config.families || cfg.titleMap !== data.config.titleMap) && (
            <p className="am-hint">Les changements de familles et de titres s&apos;appliqueront aux paires après l&apos;enregistrement.</p>
          )}
          {tab === "paires" && (
            <ul className="am-rows af-pairs">
              {shownPairs.slice(0, 200).map((p) => {
                const key = pairKey(p.a, p.b);
                const hiddenPair = cfg.hidden.includes(key);
                return (
                  <li key={key} className={`am-row-item af-pair${hiddenPair ? " is-hidden" : ""}`}>
                    <div className="am-row-main">
                      <strong>{nameOf(p.a)} · {nameOf(p.b)}</strong>
                      <ul className="af-reasons">
                        {p.reasons.map((r, i) => {
                          const rk = `${key}:${r.kind}`, off = cfg.hidden.includes(rk);
                          return (
                            <li key={i} className={off ? "is-off" : undefined}>
                              <small>{REASON_LABEL[r.kind]}</small> {r.text}{r.detail ? ` (${r.detail})` : ""}
                              <button type="button" className="am-btn am-btn--sm" disabled={readOnly} onClick={() => edit((c) => ({ ...c, hidden: toggle(c.hidden, rk) }))} aria-label={`${off ? "Afficher" : "Masquer"} la raison « ${REASON_LABEL[r.kind]} »`}>
                                {off ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                    <div className="am-row-actions">
                      <button type="button" className="am-btn am-btn--sm" disabled={readOnly} onClick={() => edit((c) => ({ ...c, hidden: toggle(c.hidden, key) }))}>
                        {hiddenPair ? <><Eye size={14} aria-hidden="true" /> Afficher</> : <><EyeOff size={14} aria-hidden="true" /> Masquer la paire</>}
                      </button>
                    </div>
                  </li>
                );
              })}
              {!shownPairs.length && <li className="am-empty-state">Aucune paire.</li>}
            </ul>
          )}

          {tab === "titres" && (
            <ul className="am-rows">
              {shownTitles.map((t) => {
                const forced = cfg.titleMap[t.key];
                return (
                  <li key={t.key} className="am-row-item af-title">
                    <div className="am-row-main">
                      <strong>{t.title}</strong>
                      <small>{t.origin ? `Univers de ${t.origin} personnage${t.origin > 1 ? "s" : ""}` : ""}{t.origin && t.uses > t.origin ? " · " : ""}{t.uses > t.origin ? `${t.uses - t.origin} favori${t.uses - t.origin > 1 ? "s" : ""}` : ""}</small>
                    </div>
                    <label className="af-select">
                      <span className="gk-sr">Famille de {t.title}</span>
                      <select className="am-input" value={forced ?? ""} disabled={readOnly} onChange={(e) => edit((c) => ({ ...c, titleMap: setMap(c.titleMap, t.key, e.target.value) }))}>
                        <option value="">Auto : {labelOf(cfg.families, autoFamily(t, cfg))}</option>
                        <option value={NO_FAMILY}>Aucune famille</option>
                        {cfg.families.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                      </select>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}

          {tab === "familles" && (
            <>
              <p className="am-hint">Un titre appartient à une famille s&apos;il est égal à un alias ou s&apos;il commence par un alias suivi d&apos;un mot (« naruto » couvre « Naruto Shippuden »). Cocher « exact » désactive cette règle pour un titre trop générique.</p>
              <button type="button" className="am-btn" disabled={readOnly} onClick={() => edit((c) => ({ ...c, families: [{ id: `famille-${Date.now().toString(36)}`, label: "Nouvelle famille", aliases: [] }, ...c.families] }))}>
                <Plus size={16} aria-hidden="true" /> Ajouter une famille
              </button>
              <ul className="am-rows af-families">
                {cfg.families.map((f, i) => (
                  <li key={f.id} className="am-row-item af-family">
                    <label className="am-field"><span>Nom</span>
                      <input className="am-input" value={f.label} disabled={readOnly} onChange={(e) => edit((c) => ({ ...c, families: patch(c.families, i, { label: e.target.value }) }))} />
                    </label>
                    <label className="am-field"><span>Alias (un par ligne)</span>
                      <textarea className="am-input" rows={Math.min(5, Math.max(2, f.aliases.length))} value={f.aliases.join("\n")} disabled={readOnly}
                        onChange={(e) => edit((c) => ({ ...c, families: patch(c.families, i, { aliases: e.target.value.split("\n") }) }))} />
                    </label>
                    <div className="af-family-actions">
                      <label className="aa-check"><input type="checkbox" checked={!!f.exact} disabled={readOnly} onChange={(e) => edit((c) => ({ ...c, families: patch(c.families, i, { exact: e.target.checked || undefined }) }))} /> exact</label>
                      <button type="button" className="am-btn am-btn--sm" disabled={readOnly} aria-label={`Supprimer la famille ${f.label}`}
                        onClick={async () => { if (await confirm({ title: `Supprimer la famille « ${f.label} » ?`, body: "Les titres rattachés à la main redeviennent automatiques.", confirmLabel: "Supprimer", danger: true })) edit((c) => ({ ...c, families: c.families.filter((x) => x.id !== f.id), titleMap: Object.fromEntries(Object.entries(c.titleMap).filter(([, v]) => v !== f.id)) })); }}>
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {tab === "poids" && (
            <fieldset className="am-fieldset af-weights">
              <legend>Pertinence des raisons</legend>
              <p className="am-hint">Ces valeurs ordonnent les cartes (la plus pertinente d&apos;abord). Elles ne sont jamais affichées : le site montre seulement les raisons.</p>
              {REASON_KINDS.map((k: ReasonKind) => (
                <label key={k} className="am-field af-weight"><span>{REASON_LABEL[k]}</span>
                  <input className="am-input" type="number" inputMode="decimal" min={0} max={20} step={0.5} value={cfg.weights[k]} disabled={readOnly}
                    onChange={(e) => edit((c) => ({ ...c, weights: { ...c.weights, [k]: Math.max(0, Math.min(20, Number(e.target.value) || 0)) } }))} />
                </label>
              ))}
            </fieldset>
          )}
        </>
      )}
      {confirmNode}{toasts}
    </AdminShell>
  );
}

const toggle = (list: string[], k: string) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);
const setMap = (m: Record<string, string>, k: string, v: string) => { const n = { ...m }; if (v) n[k] = v; else delete n[k]; return n; };
const patch = (fs: FranchiseFamily[], i: number, p: Partial<FranchiseFamily>) => fs.map((f, j) => (j === i ? { ...f, ...p } : f));
const labelOf = (fs: FranchiseFamily[], id: string | null) => (id ? fs.find((f) => f.id === id)?.label ?? id : "aucune");
function autoFamily(t: { title: string; key: string }, cfg: AffinityConfig) {
  const free = { ...cfg, titleMap: { ...cfg.titleMap } };
  delete free.titleMap[t.key];
  return familyOfTitle(t.title, free);
}
const familyOfTitle = (title: string, cfg: AffinityConfig) => familyOf(title, { ...cfg, families: cfg.families.map((f) => ({ ...f, aliases: f.aliases.filter(Boolean) })) })?.id ?? null;

/** Recalcule l'aperçu à partir des raisons connues (le serveur les a calculées sans masquage). */
function recompute(d: Payload, cfg: AffinityConfig): PairAffinity[] {
  return d.pairs
    .filter((p) => !cfg.hidden.includes(pairKey(p.a, p.b)))
    .map((p) => ({ ...p, score: p.reasons.reduce((s, r) => s + (cfg.weights[r.kind] ?? 0), 0) }))
    .sort((x, y) => y.score - x.score || x.a - y.a)
    .concat(d.pairs.filter((p) => cfg.hidden.includes(pairKey(p.a, p.b))));
}
