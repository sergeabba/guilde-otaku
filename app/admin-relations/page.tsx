"use client";
/* eslint-disable @next/next/no-img-element */

// Liens de la Guilde : l'admin déclare À LA MAIN les relations personnelles entre deux membres
// (amitié, duo, rivalité, mentor et disciple...). Rien n'est déduit des favoris, du pays ou du
// grade. Une relation n'est publiée qu'avec l'accord des deux membres. Les affinités culturelles
// (favoris partagés) sont montrées à part, à titre d'information, et ne deviennent jamais une
// relation d'elles-mêmes.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { getAdminHeaders } from "../../lib/admin-fetch";
import { culturalAffinities, KIND_INFO, kindLabel, RELATION_KINDS, type MemberRelation, type RelationKind, type RelationMoment, type RelationStatus } from "../../lib/relations-logic";
import { focusStyle, workTitle } from "../../lib/member-extras";
import { fetchMembers } from "../utils/dataAdapter";
import type { Member } from "../../data/members";
import AdminShell from "../admin-ui/AdminShell";
import { Chip, useConfirm, useToast } from "../admin-ui/ui";

interface Draft {
  id?: number; member_a: number; member_b: number; kind: RelationKind; custom_label: string; name: string; description: string;
  moments: RelationMoment[]; illustration: string; oneWay: boolean; level: number | null; consent_a: boolean; consent_b: boolean; status: RelationStatus; position: number;
}
const EMPTY: Draft = { member_a: 0, member_b: 0, kind: "amitie", custom_label: "", name: "", description: "", moments: [], illustration: "", oneWay: false, level: null, consent_a: false, consent_b: false, status: "draft", position: 0 };
const STATUS_LABEL: Record<RelationStatus, string> = { draft: "Brouillon", published: "En ligne", archived: "Archivé" };

async function call<T>(method: string, body?: unknown): Promise<T> {
  const r = await fetch("/api/admin/relations", { method, cache: "no-store", ...(body ? { headers: getAdminHeaders(), body: JSON.stringify(body) } : {}) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
  return d as T;
}
const toDraft = (r: MemberRelation): Draft => ({
  id: r.id, member_a: r.member_a, member_b: r.member_b, kind: r.kind, custom_label: r.custom_label ?? "", name: r.name ?? "", description: r.description ?? "",
  moments: r.moments ?? [], illustration: r.illustration ?? "", oneWay: r.reciprocity === "a_vers_b", level: r.level, consent_a: r.consent_a, consent_b: r.consent_b, status: r.status, position: r.position,
});
const toBody = (d: Draft) => ({
  ...(d.id ? { id: d.id } : {}), member_a: d.member_a, member_b: d.member_b, kind: d.kind, custom_label: d.custom_label, name: d.name, description: d.description,
  moments: d.moments.filter((m) => m.title.trim()), illustration: d.illustration, reciprocity: d.kind === "mentor" || d.oneWay ? "a_vers_b" : "mutuelle",
  level: d.level, consent_a: d.consent_a, consent_b: d.consent_b, status: d.status, position: d.position,
});
const worksOf = (m: Member) => [...(m.extras?.favoriteAnime ?? []), ...(m.extras?.favoriteManga ?? [])].map((w) => ({ title: workTitle(w), raw: w }));

function Face({ m }: { m: Member | undefined }) {
  if (!m) return <span className="rl-face rl-face--empty" aria-hidden="true">?</span>;
  const src = m.animeChar || m.photo;
  const f = m.animeChar ? m.extras?.animeFocus : m.extras?.photoFocus;
  return <span className="rl-face">{src ? <img src={src} alt="" style={{ objectFit: "cover", ...focusStyle(f) }} /> : null}</span>;
}

export default function AdminRelationsPage() {
  const [relations, setRelations] = useState<MemberRelation[] | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, confirmNode] = useConfirm();
  const [notify, toasts] = useToast();

  const load = useCallback(async (): Promise<boolean> => {
    try {
      const d = await call<{ available: boolean; relations: MemberRelation[]; error?: string }>("GET");
      setRelations(d.relations); setMissing(d.available ? null : d.error ?? "Table absente.");
      return true;
    } catch (e) {
      if (e instanceof Error && e.message === "Unauthorized") return false;
      setRelations([]); setMissing(e instanceof Error ? e.message : "Erreur");
      return true;
    }
  }, []);
  useEffect(() => {
    let stop = false, t = 0;
    const run = async () => { if (!stop && !(await load())) t = window.setTimeout(run, 1500); };
    void run();
    void fetchMembers().then((list) => { if (!stop) setMembers([...list].sort((a, b) => a.name.localeCompare(b.name, "fr"))); });
    return () => { stop = true; window.clearTimeout(t); };
  }, [load]);

  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const nameOf = (id: number) => byId.get(id)?.name ?? `Membre ${id}`;
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  // Information seulement : favoris réellement partagés par les deux membres choisis.
  const affinity = useMemo(() => {
    const a = draft && byId.get(draft.member_a), b = draft && byId.get(draft.member_b);
    if (!a || !b) return null;
    return culturalAffinities([{ id: a.id, works: worksOf(a) }, { id: b.id, works: worksOf(b) }])[0]?.shared ?? [];
  }, [draft, byId]);

  async function save() {
    if (!draft) return;
    setBusy(true); setErr(null);
    try {
      await call(draft.id ? "PATCH" : "POST", toBody(draft));
      notify(draft.status === "published" ? "Lien enregistré : il est en ligne sur la page Liens." : "Lien enregistré (non publié).");
      setDraft(null); void load();
    } catch (e) { setErr(e instanceof Error ? e.message : "Enregistrement impossible."); }
    finally { setBusy(false); }
  }
  async function remove(r: MemberRelation) {
    if (!(await confirm({ title: "Supprimer ce lien ?", body: `${nameOf(r.member_a)} et ${nameOf(r.member_b)} : ${kindLabel(r)}. Le lien sera effacé définitivement.`, danger: true, confirmLabel: "Supprimer" }))) return;
    try { await call("DELETE", { id: r.id }); notify("Lien supprimé."); void load(); } catch (e) { notify(e instanceof Error ? e.message : "Erreur", "error"); }
  }
  async function togglePublish(r: MemberRelation) {
    try { await call("PATCH", toBody({ ...toDraft(r), status: r.status === "published" ? "draft" : "published" })); notify(r.status === "published" ? "Lien retiré du site." : "Lien publié."); void load(); }
    catch (e) { notify(e instanceof Error ? e.message : "Erreur", "error"); }
  }

  const canPublish = !!draft && draft.consent_a && draft.consent_b;
  const directed = !!draft && (draft.kind === "mentor" || draft.oneWay);
  const memberSelect = (key: "member_a" | "member_b", label: string, other: number) => (
    <label className="am-field">
      <span>{label} <b>*</b></span>
      <span className="rl-pick">
        <Face m={byId.get(draft![key])} />
        <select className="am-input" value={draft![key]} onChange={(e) => set({ [key]: Number(e.target.value) } as Partial<Draft>)}>
          <option value={0}>Choisir un membre</option>
          {members.map((m) => <option key={m.id} value={m.id} disabled={m.id === other}>{m.name}</option>)}
        </select>
      </span>
    </label>
  );

  return (
    <AdminShell section="relations" title="Liens de la Guilde"
      intro="Les relations personnelles entre membres : amitié, duo, rivalité, mentor et disciple... Elles sont saisies ici, à la main, et ne sont publiées qu'avec l'accord des deux membres. Les favoris en commun ne créent jamais de relation : ils sont affichés à part, comme affinités culturelles."
      actions={!draft ? <button type="button" className="am-btn am-btn--gold" disabled={!!missing} onClick={() => { setErr(null); setDraft({ ...EMPTY }); }}><Plus size={16} aria-hidden="true" /> Nouveau lien</button> : undefined}>
      {missing && <div className="am-alert am-alert--info" role="alert">{missing}</div>}

      {draft && (
        <section className="am-panel" style={{ display: "grid", gap: 14, marginBottom: 18 }}>
          <h2>{draft.id ? "Modifier le lien" : "Nouveau lien"}</h2>
          <div className="rl-pair">
            {memberSelect("member_a", directed && draft.kind === "mentor" ? "Mentor" : "Premier membre", draft.member_b)}
            {memberSelect("member_b", directed && draft.kind === "mentor" ? "Disciple" : "Second membre", draft.member_a)}
          </div>

          <div className="am-field">
            <span>Nature du lien</span>
            <div className="am-row" role="group" aria-label="Nature du lien">
              {RELATION_KINDS.map((k) => <Chip key={k} active={draft.kind === k} onClick={() => set({ kind: k })}>{KIND_INFO[k].label}</Chip>)}
            </div>
          </div>
          {draft.kind === "autre" && (
            <label className="am-field"><span>Nom du type personnalisé <b>*</b></span><input className="am-input" value={draft.custom_label} maxLength={40} onChange={(e) => set({ custom_label: e.target.value })} placeholder="Ex. : Compagnons de quiz" /></label>
          )}
          {draft.kind !== "mentor" && (
            <div className="am-field">
              <span>Réciprocité</span>
              <div className="am-row" role="group" aria-label="Réciprocité">
                <Chip active={!draft.oneWay} onClick={() => set({ oneWay: false })}>Mutuel</Chip>
                <Chip active={draft.oneWay} onClick={() => set({ oneWay: true })}>Du premier vers le second</Chip>
              </div>
            </div>
          )}

          <label className="am-field"><span>Nom du lien (facultatif)</span><input className="am-input" value={draft.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} placeholder="Ex. : Les deux pinceaux" /></label>
          <label className="am-field"><span>Description (facultatif)</span><textarea className="am-input" rows={3} value={draft.description} maxLength={600} onChange={(e) => set({ description: e.target.value })} placeholder="Ce que les deux membres racontent de leur lien." /></label>

          <fieldset className="am-fieldset" style={{ display: "grid", gap: 8 }}>
            <legend>Histoires communes ({draft.moments.length}/8)</legend>
            {draft.moments.map((m, i) => (
              <div key={i} className="rl-moment">
                <input className="am-input" aria-label={`Histoire ${i + 1}`} value={m.title} maxLength={120} onChange={(e) => set({ moments: draft.moments.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} placeholder="Ex. : Finale du quiz de la Guilde" />
                <input className="am-input" type="number" min={1990} max={2100} aria-label={`Année de l'histoire ${i + 1}`} placeholder="Année" value={m.year ?? ""} onChange={(e) => set({ moments: draft.moments.map((x, j) => (j === i ? { ...x, year: e.target.value ? Number(e.target.value) : undefined } : x)) })} />
                <button type="button" className="am-btn" aria-label={`Retirer l'histoire ${i + 1}`} onClick={() => set({ moments: draft.moments.filter((_, j) => j !== i) })}><X size={16} aria-hidden="true" /></button>
              </div>
            ))}
            {draft.moments.length < 8 && <button type="button" className="am-btn" style={{ justifySelf: "start" }} onClick={() => set({ moments: [...draft.moments, { title: "" }] })}><Plus size={16} aria-hidden="true" /> Ajouter une histoire</button>}
          </fieldset>

          <label className="am-field"><span>Illustration dédiée (facultatif : adresse https:// ou chemin du site)</span><input className="am-input" value={draft.illustration} maxLength={400} onChange={(e) => set({ illustration: e.target.value })} placeholder="/liens/craig-roys.webp" /></label>
          {draft.illustration && /^(https:\/\/|\/)\S+$/.test(draft.illustration) && <img src={draft.illustration} alt="Aperçu de l'illustration" style={{ maxWidth: 280, border: "2px solid currentColor" }} />}

          <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
            <label className="am-field"><span>Rang du lien (1 à 10, facultatif)</span><input className="am-input" type="number" min={1} max={10} value={draft.level ?? ""} onChange={(e) => set({ level: e.target.value ? Math.max(1, Math.min(10, Number(e.target.value))) : null })} style={{ width: 120 }} /></label>
            <label className="am-field"><span>Ordre d&apos;affichage</span><input className="am-input" type="number" min={0} max={999} value={draft.position} onChange={(e) => set({ position: Number(e.target.value) || 0 })} style={{ width: 110 }} /></label>
          </div>

          <fieldset className="am-fieldset" style={{ display: "grid", gap: 6 }}>
            <legend>Accord des membres (obligatoire pour publier)</legend>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={draft.consent_a} disabled={!draft.member_a} onChange={(e) => set({ consent_a: e.target.checked, ...(e.target.checked ? {} : { status: draft.status === "published" ? "draft" : draft.status }) })} /> {draft.member_a ? nameOf(draft.member_a) : "Premier membre"} est d&apos;accord pour que ce lien soit affiché</label>
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={draft.consent_b} disabled={!draft.member_b} onChange={(e) => set({ consent_b: e.target.checked, ...(e.target.checked ? {} : { status: draft.status === "published" ? "draft" : draft.status }) })} /> {draft.member_b ? nameOf(draft.member_b) : "Second membre"} est d&apos;accord pour que ce lien soit affiché</label>
          </fieldset>
          <div className="am-field">
            <span>Statut</span>
            <div className="am-row" role="group" aria-label="Statut">
              {(["draft", "published", "archived"] as RelationStatus[]).map((s) => <Chip key={s} active={draft.status === s} onClick={() => { if (s !== "published" || canPublish) set({ status: s }); }}>{STATUS_LABEL[s]}</Chip>)}
            </div>
            {!canPublish && <small>Publication possible une fois les deux accords cochés.</small>}
          </div>

          {affinity && (
            <div className="am-alert am-alert--info">
              <b>Affinité culturelle (information, jamais publiée comme relation) :</b>{" "}
              {affinity.length ? `${affinity.length} favori${affinity.length > 1 ? "s" : ""} en commun : ${affinity.join(", ")}.` : "aucun favori en commun."}
            </div>
          )}

          {err && <p className="am-alert am-alert--error" role="alert">{err}</p>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="am-btn am-btn--gold" disabled={busy || !draft.member_a || !draft.member_b} onClick={() => void save()}><Save size={16} aria-hidden="true" /> {busy ? "Enregistrement…" : "Enregistrer"}</button>
            <button type="button" className="am-btn" onClick={() => setDraft(null)}><X size={16} aria-hidden="true" /> Annuler</button>
          </div>
        </section>
      )}

      <h2 style={{ margin: "8px 0 10px" }}>Liens déclarés</h2>
      {!relations ? <p className="am-loading">Chargement…</p> : relations.length === 0 ? <p className="am-empty-state">Aucun lien pour l&apos;instant.</p> : (
        <ul className="am-rows">
          {relations.map((r) => (
            <li key={r.id} className="am-row-item">
              <div className="am-row-main" style={{ display: "grid", gap: 6 }}>
                <span className="am-row-tags">
                  <span className="am-tag" style={{ background: KIND_INFO[r.kind].color, color: "#0d0c10" }}>{kindLabel(r)}</span>
                  <span className="am-tag">{STATUS_LABEL[r.status]}</span>
                  <span className="am-tag">{r.consent_a && r.consent_b ? "Accord des deux" : "Accord manquant"}</span>
                </span>
                <span className="rl-pick"><Face m={byId.get(r.member_a)} /><Face m={byId.get(r.member_b)} /><b>{nameOf(r.member_a)} {r.reciprocity === "a_vers_b" ? "→" : "·"} {nameOf(r.member_b)}</b></span>
                {r.name && <small>{r.name}</small>}
              </div>
              <div className="am-row-actions">
                <button type="button" className="am-btn" onClick={() => { setErr(null); setDraft(toDraft(r)); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Pencil size={16} aria-hidden="true" /> Modifier</button>
                <button type="button" className="am-btn" disabled={r.status !== "published" && !(r.consent_a && r.consent_b)} onClick={() => void togglePublish(r)}>{r.status === "published" ? <><EyeOff size={16} aria-hidden="true" /> Retirer</> : <><Eye size={16} aria-hidden="true" /> Publier</>}</button>
                <button type="button" className="am-btn" onClick={() => void remove(r)}><Trash2 size={16} aria-hidden="true" /> Supprimer</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {confirmNode}{toasts}
      <style>{`
        .rl-pair { display: grid; gap: 12px; grid-template-columns: 1fr; }
        @media (min-width: 640px) { .rl-pair { grid-template-columns: 1fr 1fr; } }
        .rl-pick { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .rl-pick select { flex: 1; min-width: 0; }
        .rl-face { flex: none; width: 44px; height: 44px; border-radius: 50%; overflow: hidden; border: 2px solid currentColor; display: grid; place-items: center; background: rgba(127,127,127,.15); font-weight: 800; }
        .rl-face img { width: 100%; height: 100%; }
        .rl-moment { display: grid; grid-template-columns: 1fr 96px auto; gap: 8px; align-items: center; }
      `}</style>
    </AdminShell>
  );
}
