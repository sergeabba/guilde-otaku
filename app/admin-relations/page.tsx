"use client";

// Liens de la Guilde (admin) : les relations personnelles sont saisies À LA MAIN, une par une.
// Rien n'est déduit des favoris, des biographies, du pays ou du grade. Publication seulement
// avec l'accord des deux membres. Aperçu identique à la carte du site.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import AdminShell from "../admin-ui/AdminShell";
import { Chip, EditorSheet, useConfirm, useToast } from "../admin-ui/ui";
import { getAdminHeaders } from "../../lib/admin-fetch";
import { fetchMembers } from "../utils/dataAdapter";
import type { Member } from "../../data/members";
import { linkMember, worksOf } from "../../lib/liens-view";
import { culturalAffinities, KIND_INFO, kindLabel, RELATION_KINDS, type MemberRelation, type RelationKind, type RelationMoment, type RelationStatus } from "../../lib/relations-logic";
import { BondCard, LinkFaceImg } from "../liens/LiensParts";
import BondCardsAdmin from "./BondCardsAdmin";
import "../liens/liens.css";
import "../admin-accueil/admin-accueil.css";
import "./admin-relations.css";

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
const toPreview = (d: Draft): MemberRelation => ({
  id: d.id ?? 0, member_a: d.member_a, member_b: d.member_b, kind: d.kind, custom_label: d.custom_label || null, name: d.name || null, description: d.description || null,
  moments: d.moments.filter((m) => m.title.trim()), illustration: /^(https:\/\/|\/)\S+$/.test(d.illustration) ? d.illustration : null,
  reciprocity: d.kind === "mentor" || d.oneWay ? "a_vers_b" : "mutuelle", level: d.level, consent_a: d.consent_a, consent_b: d.consent_b, status: d.status, position: d.position,
});

export default function AdminRelationsPage() {
  const [relations, setRelations] = useState<MemberRelation[] | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dirty, setDirty] = useState(false);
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
  const links = useMemo(() => new Map(members.map((m) => [m.id, linkMember(m)])), [members]);
  const nameOf = (id: number) => byId.get(id)?.name ?? "Membre";
  const set = (patch: Partial<Draft>) => { setDraft((d) => (d ? { ...d, ...patch } : d)); setDirty(true); };
  const open = (d: Draft) => { setErr(null); setDraft(d); setDirty(false); };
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
      notify(draft.status === "published" ? "Lien enregistré et visible sur la page Liens." : "Lien enregistré (non publié).", "ok");
      setDraft(null); setDirty(false); void load();
    } catch (e) { setErr(e instanceof Error ? e.message : "Enregistrement impossible."); }
    finally { setBusy(false); }
  }
  async function remove(r: MemberRelation) {
    if (!(await confirm({ title: "Supprimer ce lien ?", body: <><strong>{nameOf(r.member_a)}</strong> et <strong>{nameOf(r.member_b)}</strong> : {kindLabel(r)}. Le lien sera effacé définitivement.</>, danger: true, confirmLabel: "Supprimer" }))) return;
    try { await call("DELETE", { id: r.id }); notify("Lien supprimé.", "ok"); void load(); } catch (e) { notify(e instanceof Error ? e.message : "Erreur", "error"); }
  }
  async function togglePublish(r: MemberRelation) {
    try { await call("PATCH", toBody({ ...toDraft(r), status: r.status === "published" ? "draft" : "published" })); notify(r.status === "published" ? "Lien retiré du site." : "Lien publié.", "ok"); void load(); }
    catch (e) { notify(e instanceof Error ? e.message : "Erreur", "error"); }
  }

  const canPublish = !!draft && draft.consent_a && draft.consent_b;
  const isMentor = draft?.kind === "mentor";
  const pick = (key: "member_a" | "member_b", label: string, other: number) => (
    <label className="am-field">
      <span>{label} <b aria-hidden="true">*</b></span>
      <span className="rl-pick">
        <LinkFaceImg m={draft![key] ? links.get(draft![key]) : undefined} size="sm" />
        <select className="am-input" value={draft![key]} onChange={(e) => {
          const id = Number(e.target.value);
          // Changer de membre annule l'accord donné pour l'ancien.
          set(key === "member_a" ? { member_a: id, consent_a: false, status: draft!.status === "published" ? "draft" : draft!.status } : { member_b: id, consent_b: false, status: draft!.status === "published" ? "draft" : draft!.status });
        }}>
          <option value={0}>Choisir un membre</option>
          {members.map((m) => <option key={m.id} value={m.id} disabled={m.id === other}>{m.name}</option>)}
        </select>
      </span>
    </label>
  );
  const consent = (key: "consent_a" | "consent_b", id: number, fallback: string) => (
    <label className="aa-check">
      <input type="checkbox" checked={draft![key]} disabled={!id} onChange={(e) => set({ [key]: e.target.checked, ...(e.target.checked || draft!.status !== "published" ? {} : { status: "draft" as const }) } as Partial<Draft>)} />
      {id ? nameOf(id) : fallback} a donné son accord pour que ce lien soit affiché
    </label>
  );

  return (
    <AdminShell section="relations" title="Liens de la Guilde"
      intro="Les relations personnelles entre membres : amitié, duo, rivalité, mentor et disciple. Elles se saisissent ici, à la main, et ne sont publiées qu'avec l'accord des deux membres. Les favoris en commun ne créent jamais de relation : ils restent des affinités, calculées à part."
      actions={<button type="button" className="am-btn am-btn--gold" disabled={!!missing || !members.length} onClick={() => open({ ...EMPTY })}><Plus size={16} aria-hidden="true" /> Nouveau lien</button>}>
      {missing && <div className="am-alert am-alert--info" role="note">{missing}</div>}

      {!relations ? <p className="am-loading" role="status">Chargement…</p> : relations.length === 0 ? (
        <p className="am-empty-state">{missing ? "La liste s'affichera une fois la table créée." : "Aucun lien pour l'instant. « Nouveau lien » pour en déclarer un."}</p>
      ) : (
        <ul className="am-rows">
          {relations.map((r) => (
            <li key={r.id} className={`am-row-item${r.status === "published" ? "" : " is-hidden"}`}>
              <span className="rl-faces"><LinkFaceImg m={links.get(r.member_a)} size="sm" /><LinkFaceImg m={links.get(r.member_b)} size="sm" /></span>
              <div className="am-row-main">
                <strong>{nameOf(r.member_a)} {r.reciprocity === "a_vers_b" ? "→" : "et"} {nameOf(r.member_b)}</strong>
                <div className="am-row-tags">
                  <span className="am-tag" style={{ background: KIND_INFO[r.kind].color, color: "#0d0c10" }}>{kindLabel(r)}</span>
                  <span className={`am-tag${r.status === "published" ? " aa-st-live" : ""}`}>{STATUS_LABEL[r.status]}</span>
                  {!(r.consent_a && r.consent_b) && <span className="am-tag is-warn">Accord manquant</span>}
                  {r.name && <span className="am-tag">{r.name}</span>}
                </div>
              </div>
              <div className="am-row-actions">
                <button type="button" className="am-btn" onClick={() => open(toDraft(r))}><Pencil size={16} aria-hidden="true" /> Modifier</button>
                <button type="button" className="am-btn" disabled={r.status !== "published" && !(r.consent_a && r.consent_b)} onClick={() => void togglePublish(r)}>{r.status === "published" ? <><EyeOff size={16} aria-hidden="true" /> Retirer</> : <><Eye size={16} aria-hidden="true" /> Publier</>}</button>
                <button type="button" className="am-btn" onClick={() => void remove(r)}><Trash2 size={16} aria-hidden="true" /> Supprimer</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <BondCardsAdmin members={members} confirm={confirm} notify={notify} />

      {draft && (
        <EditorSheet kicker={draft.id ? "Modifier le lien" : "Nouveau lien"} title={draft.member_a && draft.member_b ? `${nameOf(draft.member_a)} et ${nameOf(draft.member_b)}` : "Deux membres"} dirty={dirty}
          onClose={() => { setDraft(null); setDirty(false); }} confirm={confirm}
          footer={<button type="button" className="am-btn am-btn--gold" disabled={busy || !draft.member_a || !draft.member_b} onClick={() => void save()}><Save size={16} aria-hidden="true" /> {busy ? "Enregistrement…" : "Enregistrer"}</button>}>
          <div className="aa-form">
            <div className="aa-two">
              {pick("member_a", isMentor ? "Mentor" : "Premier membre", draft.member_b)}
              {pick("member_b", isMentor ? "Disciple" : "Second membre", draft.member_a)}
            </div>

            <div className="am-field">
              <span>Nature du lien</span>
              <div className="am-chips" role="group" aria-label="Nature du lien">
                {RELATION_KINDS.map((k) => <Chip key={k} active={draft.kind === k} onClick={() => set({ kind: k })}>{KIND_INFO[k].label}</Chip>)}
              </div>
            </div>
            {draft.kind === "autre" && (
              <label className="am-field"><span>Nom du type <b aria-hidden="true">*</b></span><input className="am-input" value={draft.custom_label} maxLength={40} onChange={(e) => set({ custom_label: e.target.value })} placeholder="Ex. : Compagnons de quiz" /></label>
            )}
            {!isMentor && (
              <div className="am-field">
                <span>Sens du lien</span>
                <div className="am-chips" role="group" aria-label="Sens du lien">
                  <Chip active={!draft.oneWay} onClick={() => set({ oneWay: false })}>Mutuel</Chip>
                  <Chip active={draft.oneWay} onClick={() => set({ oneWay: true })}>Du premier vers le second</Chip>
                </div>
              </div>
            )}

            <label className="am-field"><span>Nom du lien (facultatif)</span><input className="am-input" value={draft.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} placeholder="Ex. : Les deux pinceaux" /></label>
            <label className="am-field"><span>Description (facultatif)</span><textarea className="am-input" rows={3} value={draft.description} maxLength={600} onChange={(e) => set({ description: e.target.value })} placeholder="Ce que les deux membres racontent de leur lien." /></label>

            <fieldset className="am-fieldset aa-buttons">
              <legend>Histoires communes ({draft.moments.length}/8)</legend>
              {draft.moments.map((m, i) => (
                <div key={i} className="rl-moment">
                  <input className="am-input" aria-label={`Histoire ${i + 1}`} value={m.title} maxLength={120} onChange={(e) => set({ moments: draft.moments.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} placeholder="Ex. : Finale du quiz de la Guilde" />
                  <input className="am-input" type="number" inputMode="numeric" min={1990} max={2100} aria-label={`Année de l'histoire ${i + 1}`} placeholder="Année" value={m.year ?? ""} onChange={(e) => set({ moments: draft.moments.map((x, j) => (j === i ? { ...x, year: e.target.value ? Number(e.target.value) : undefined } : x)) })} />
                  <button type="button" className="am-btn" aria-label={`Retirer l'histoire ${i + 1}`} onClick={() => set({ moments: draft.moments.filter((_, j) => j !== i) })}><X size={16} aria-hidden="true" /></button>
                </div>
              ))}
              {draft.moments.length < 8 && <button type="button" className="am-btn" onClick={() => set({ moments: [...draft.moments, { title: "" }] })}><Plus size={16} aria-hidden="true" /> Ajouter une histoire</button>}
            </fieldset>

            <label className="am-field"><span>Illustration (facultatif : https:// ou chemin du site)</span><input className="am-input" value={draft.illustration} maxLength={400} onChange={(e) => set({ illustration: e.target.value })} placeholder="/liens/craig-roys.webp" /></label>
            <div className="aa-two">
              <label className="am-field"><span>Rang du lien (1 à 10, facultatif)</span><input className="am-input" type="number" inputMode="numeric" min={1} max={10} value={draft.level ?? ""} onChange={(e) => set({ level: e.target.value ? Math.max(1, Math.min(10, Number(e.target.value))) : null })} /></label>
              <label className="am-field"><span>Ordre d&apos;affichage</span><input className="am-input" type="number" inputMode="numeric" min={0} max={999} value={draft.position} onChange={(e) => set({ position: Number(e.target.value) || 0 })} /></label>
            </div>

            <fieldset className="am-fieldset aa-buttons">
              <legend>Accord des deux membres (obligatoire pour publier)</legend>
              {consent("consent_a", draft.member_a, "Premier membre")}
              {consent("consent_b", draft.member_b, "Second membre")}
            </fieldset>
            <div className="am-field">
              <span>Statut</span>
              <div className="am-chips" role="group" aria-label="Statut">
                {(["draft", "published", "archived"] as RelationStatus[]).map((s) => <Chip key={s} active={draft.status === s} onClick={() => { if (s !== "published" || canPublish) set({ status: s }); }}>{STATUS_LABEL[s]}</Chip>)}
              </div>
              {!canPublish && <small className="am-hint-text">Publication possible une fois les deux accords cochés.</small>}
            </div>

            {affinity && (
              <p className="am-alert am-alert--info" role="note">
                <b>Affinité culturelle (information, jamais publiée comme lien) :</b>{" "}
                {affinity.length ? `${affinity.length} favori${affinity.length > 1 ? "s" : ""} en commun : ${affinity.join(", ")}.` : "aucun favori en commun."}
              </p>
            )}

            {draft.member_a > 0 && draft.member_b > 0 && (
              <div className="aa-preview">
                <span className="am-hint-text">Aperçu sur la page Liens</span>
                <div className="rl-preview gk-page tone-dark"><BondCard r={toPreview(draft)} byId={links} link={false} /></div>
              </div>
            )}
            {err && <p className="am-alert am-alert--error" role="alert">{err}</p>}
          </div>
        </EditorSheet>
      )}
      {confirmNode}{toasts}
    </AdminShell>
  );
}
