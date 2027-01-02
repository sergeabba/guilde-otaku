"use client";
/* eslint-disable @next/next/no-img-element */
// Studio graphique des cartes de relation (Kizuna, Bonds Collection), dans /admin-relations.
// Les réglages d'une carte (composition, portraits, couleurs, textes, musique) sont rangés à part
// (site_settings « kizuna-cards ») : ils ne modifient jamais la relation elle-même.
// Groupes : liens personnels à plusieurs, saisis à la main, publiés seulement avec l'accord de chacun.
// Rien n'est rempli automatiquement : aucune date, citation, histoire ni musique n'est proposée.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Plus, RotateCcw, Save, Trash2, Users } from "lucide-react";
import { Chip, EditorSheet, type ConfirmOptions } from "../admin-ui/ui";
import { getAdminHeaders } from "../../lib/admin-fetch";
import { saveImage } from "../../lib/save-image";
import { uploadVisual } from "../../lib/admin-upload-client";
import type { Member } from "../../data/members";
import type { LibraryTrack } from "../../lib/music-library";
import { FONT_INFO, CARD_FONTS, CARD_TEXTURES, CARD_TEXTURE_LABEL, EFFECTS, EFFECT_LABEL, ORNAMENTS, ORNAMENT_LABEL } from "../../lib/card/design";
import {
  BOND_BACKGROUNDS, BOND_BACKGROUND_LABEL, BOND_FACE_LABEL, BOND_FORMATS, BOND_FORMAT_LABEL, BOND_IDENTITIES, BOND_SHOW_KEYS, BOND_SHOW_LABEL,
  COMPOSITION_INFO, DEFAULT_BOND_SHOW, IDENTITY_INFO, SOURCE_LABEL, bondFileName, bondResolutions, bondSize, bondTitle, compositionsFor,
  nativeFormat, resolveBondDesign, slugify,
  type Bond, type BondDesign, type BondFace, type BondFormat, type BondRes, type BondSource, type BondType, type BondsDoc, type CustomKind, type GroupBond,
} from "../../lib/bonds/model";

type Notify = (m: string, k?: "ok" | "error" | "info") => void;
interface ListResp { available: boolean; bonds: Bond[]; doc: BondsDoc; updatedAt: string | null }

async function api<T>(method: string, body?: unknown): Promise<T> {
  const r = await fetch("/api/admin/bond-cards", { method, cache: "no-store", ...(body ? { headers: getAdminHeaders(), body: JSON.stringify(body) } : {}) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
  return d as T;
}
async function render(body: Record<string, unknown>): Promise<{ blob: Blob; missing: string[]; ms: number }> {
  const r = await fetch("/api/admin/bond-preview", { method: "POST", cache: "no-store", headers: getAdminHeaders(), body: JSON.stringify(body) });
  if (!r.ok) throw new Error((await r.text()) || `Erreur ${r.status}`);
  const raw = r.headers.get("x-bond-missing");
  return { blob: await r.blob(), missing: raw ? decodeURIComponent(raw).split("\n").filter(Boolean) : [], ms: Number(r.headers.get("x-render-ms") ?? 0) };
}

const PERSONAL = BOND_IDENTITIES.filter((i) => IDENTITY_INFO[i].personal);
const SOURCES: BondSource[] = ["relation", "groupe", "distinction", "univers", "affinite"];
const EMPTY_GROUP: GroupBond = { id: "", identity: "united", name: "", members: [], consent: [], status: "draft", position: 0 };
const GROUP_STATUS: Record<GroupBond["status"], string> = { draft: "Brouillon", published: "En ligne", archived: "Archivé" };

export default function BondCardsAdmin({ members, confirm, notify }: { members: Member[]; confirm: (o: ConfirmOptions) => Promise<boolean>; notify: Notify }) {
  const [data, setData] = useState<ListResp | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [tab, setTab] = useState<"cards" | "groups" | "kinds">("cards");
  const [source, setSource] = useState<BondSource | "">("");
  const [edit, setEdit] = useState<{ bond: Bond; design: BondDesign } | null>(null);
  const [group, setGroup] = useState<GroupBond | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [library, setLibrary] = useState<LibraryTrack[]>([]);
  const [newKind, setNewKind] = useState<CustomKind>({ id: "", label: "", identity: "custom" });

  const load = useCallback(async () => {
    try { setData(await api<ListResp>("GET")); setLoadErr(null); }
    catch (e) { setLoadErr(e instanceof Error ? e.message : "Erreur"); }
  }, []);
  useEffect(() => {
    void load();
    void fetch("/api/admin/music-library", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => setLibrary(d?.tracks ?? [])).catch(() => {});
  }, [load]);

  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const bonds = useMemo(() => (data?.bonds ?? []).filter((b) => !source || b.source === source), [data, source]);

  async function saveDoc(doc: BondsDoc, okMsg: string): Promise<boolean> {
    if (!data) return false;
    setBusy(true); setErr(null);
    try {
      const r = await api<{ doc: BondsDoc; updatedAt: string | null }>("PUT", { doc, expected: data.updatedAt });
      setData({ ...data, doc: r.doc, updatedAt: r.updatedAt });
      notify(okMsg, "ok"); setDirty(false); void load();
      return true;
    } catch (e) { setErr(e instanceof Error ? e.message : "Enregistrement impossible."); return false; }
    finally { setBusy(false); }
  }

  /* ---------------------------------------------------------------- Cartes */

  const openCard = (b: Bond) => { setErr(null); setDirty(false); setEdit({ bond: b, design: structuredClone(data?.doc.designs[b.id] ?? {}) }); };
  const setD = (patch: Partial<BondDesign>) => { setEdit((e) => (e ? { ...e, design: { ...e.design, ...patch } } : e)); setDirty(true); };
  const saveCard = async () => {
    if (!edit || !data) return;
    const ok = await saveDoc({ ...data.doc, designs: { ...data.doc.designs, [edit.bond.id]: { ...edit.design, updatedAt: new Date().toISOString() } } }, "Carte enregistrée. Le site se met à jour.");
    if (ok) setEdit(null);
  };
  const resetCard = async () => {
    if (!edit || !data) return;
    if (!(await confirm({ title: "Revenir à la carte automatique ?", body: "Les réglages de cette carte seront effacés. La relation elle-même ne change pas.", confirmLabel: "Réinitialiser" }))) return;
    const designs = { ...data.doc.designs }; delete designs[edit.bond.id];
    if (await saveDoc({ ...data.doc, designs }, "Carte réinitialisée.")) setEdit(null);
  };

  /* ---------------------------------------------------------------- Groupes */

  const setG = (patch: Partial<GroupBond>) => { setGroup((g) => (g ? { ...g, ...patch } : g)); setDirty(true); };
  const saveGroup = async () => {
    if (!group || !data) return;
    const id = group.id || slugify(group.name);
    if (!id) { setErr("Donne un nom au groupe."); return; }
    const isNew = !data.doc.groups.some((g) => g.id === group.id);
    if (isNew && data.doc.groups.some((g) => g.id === id)) { setErr("Un groupe porte déjà ce nom."); return; }
    const g = { ...group, id };
    const groups = isNew ? [...data.doc.groups, g] : data.doc.groups.map((x) => (x.id === group.id ? g : x));
    if (await saveDoc({ ...data.doc, groups }, g.status === "published" ? "Groupe enregistré et publié." : "Groupe enregistré (non publié).")) setGroup(null);
  };
  const removeGroup = async (g: GroupBond) => {
    if (!data || !(await confirm({ title: "Supprimer ce groupe ?", body: <><strong>{g.name}</strong> et sa carte disparaîtront du site.</>, danger: true, confirmLabel: "Supprimer" }))) return;
    const designs = { ...data.doc.designs }; delete designs[`g-${g.id}`];
    await saveDoc({ ...data.doc, groups: data.doc.groups.filter((x) => x.id !== g.id), designs }, "Groupe supprimé.");
  };

  /* ---------------------------------------------------------------- Types */

  const addKind = async () => {
    if (!data) return;
    const label = newKind.label.trim();
    const id = slugify(label);
    if (label.length < 2 || !id) { notify("Donne un nom au type (deux caractères au moins).", "error"); return; }
    if (data.doc.kinds.some((k) => k.id === id)) { notify("Ce type existe déjà.", "error"); return; }
    if (await saveDoc({ ...data.doc, kinds: [...data.doc.kinds, { id, label, identity: newKind.identity }] }, "Type ajouté.")) setNewKind({ id: "", label: "", identity: "custom" });
  };
  const removeKind = async (k: CustomKind) => {
    if (!data || !(await confirm({ title: `Supprimer le type « ${k.label} » ?`, body: "Les groupes qui l'utilisent gardent leur identité visuelle.", confirmLabel: "Supprimer" }))) return;
    await saveDoc({ ...data.doc, kinds: data.doc.kinds.filter((x) => x.id !== k.id), groups: data.doc.groups.map((g) => (g.kind === k.id ? { ...g, kind: undefined } : g)) }, "Type supprimé.");
  };

  if (loadErr) return <div className="am-alert am-alert--error" role="alert">Cartes de relation : {loadErr}</div>;
  if (!data) return <p className="am-loading" role="status">Chargement des cartes…</p>;

  return (
    <section className="kz-admin" aria-labelledby="kz-admin-title">
      <header className="kz-admin-head">
        <h2 id="kz-admin-title" className="kz-admin-title">Cartes de relation</h2>
        <p className="am-hint-text">Une carte par lien : relations publiées, groupes, distinctions partagées, univers communs et affinités. Modifier une carte ne modifie jamais la relation.</p>
        {!data.available && <div className="am-alert am-alert--info" role="note">La table site_settings est introuvable : les réglages ne peuvent pas être enregistrés.</div>}
        <div className="am-chips" role="tablist" aria-label="Rubriques des cartes">
          <Chip active={tab === "cards"} onClick={() => setTab("cards")}>Cartes ({data.bonds.length})</Chip>
          <Chip active={tab === "groups"} onClick={() => setTab("groups")}>Groupes ({data.doc.groups.length})</Chip>
          <Chip active={tab === "kinds"} onClick={() => setTab("kinds")}>Types personnalisés ({data.doc.kinds.length})</Chip>
        </div>
      </header>

      {tab === "cards" && (
        <>
          <div className="am-chips" role="group" aria-label="Origine des cartes">
            <Chip active={!source} onClick={() => setSource("")}>Toutes</Chip>
            {SOURCES.map((s) => <Chip key={s} active={source === s} onClick={() => setSource(s)}>{SOURCE_LABEL[s]}</Chip>)}
          </div>
          <ul className="am-rows">
            {bonds.map((b) => {
              const d = data.doc.designs[b.id];
              const { identity } = resolveBondDesign(b, d);
              return (
                <li key={b.id} className={`am-row-item${d?.hidden ? " is-hidden" : ""}`}>
                  <div className="am-row-main">
                    <strong>{bondTitle(b, d)}</strong>
                    <div className="am-row-tags">
                      <span className="am-tag" style={{ background: d?.primary ?? IDENTITY_INFO[identity].color, color: "#0d0c10" }}>{IDENTITY_INFO[identity].name}</span>
                      <span className="am-tag">{b.kindLabel}</span>
                      {b.kindLabel !== SOURCE_LABEL[b.source] && <span className="am-tag">{SOURCE_LABEL[b.source]}</span>}
                      {d && <span className="am-tag aa-st-live">Personnalisée</span>}
                      {d?.music && <span className="am-tag">Musique</span>}
                      {d?.hidden && <span className="am-tag is-warn">Masquée du site</span>}
                      {b.people.some((p) => p.id == null) && <span className="am-tag is-warn">Personne sans fiche</span>}
                    </div>
                    <small className="am-hint-text">{b.people.map((p) => p.name).join(", ")}</small>
                  </div>
                  <div className="am-row-actions"><button type="button" className="am-btn" onClick={() => openCard(b)}>Studio</button></div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {tab === "groups" && (
        <>
          <p className="am-hint-text">Un groupe est un lien personnel à plusieurs (trio, fratrie, famille, équipe). Il se saisit à la main et ne s&apos;affiche qu&apos;avec l&apos;accord coché de chaque membre.</p>
          <button type="button" className="am-btn am-btn--gold" disabled={!data.available || !members.length} onClick={() => { setErr(null); setDirty(false); setGroup({ ...EMPTY_GROUP }); }}><Plus size={16} aria-hidden="true" /> Nouveau groupe</button>
          <ul className="am-rows">
            {data.doc.groups.map((g) => (
              <li key={g.id} className={`am-row-item${g.status === "published" ? "" : " is-hidden"}`}>
                <div className="am-row-main">
                  <strong>{g.name}</strong>
                  <div className="am-row-tags">
                    <span className="am-tag" style={{ background: IDENTITY_INFO[g.identity].color, color: "#0d0c10" }}>{g.label ?? IDENTITY_INFO[g.identity].fr}</span>
                    <span className={`am-tag${g.status === "published" ? " aa-st-live" : ""}`}>{GROUP_STATUS[g.status]}</span>
                    {g.consent.length !== g.members.length && <span className="am-tag is-warn">Accords : {g.consent.length}/{g.members.length}</span>}
                  </div>
                  <small className="am-hint-text">{g.members.map((id) => byId.get(id)?.name ?? `N°${id}`).join(", ")}</small>
                </div>
                <div className="am-row-actions">
                  <button type="button" className="am-btn" onClick={() => { setErr(null); setDirty(false); setGroup(structuredClone(g)); }}>Modifier</button>
                  <button type="button" className="am-btn" onClick={() => void removeGroup(g)}><Trash2 size={16} aria-hidden="true" /> Supprimer</button>
                </div>
              </li>
            ))}
          </ul>
          {!data.doc.groups.length && <p className="am-empty-state">Aucun groupe. Les groupes ne sont jamais créés automatiquement.</p>}
        </>
      )}

      {tab === "kinds" && (
        <>
          <p className="am-hint-text">Nouveaux types de lien pour les groupes (« Trio », « Fratrie Diallo »…). Chacun reprend la direction artistique d&apos;une identité.</p>
          <div className="kz-kind-form">
            <label className="am-field"><span>Nom du type</span><input className="am-input" value={newKind.label} maxLength={40} onChange={(e) => setNewKind({ ...newKind, label: e.target.value })} placeholder="Ex. : Trio du quiz" /></label>
            <label className="am-field"><span>Direction artistique</span>
              <select className="am-input" value={newKind.identity} onChange={(e) => setNewKind({ ...newKind, identity: e.target.value as CustomKind["identity"] })}>
                {PERSONAL.map((i) => <option key={i} value={i}>{IDENTITY_INFO[i].name} ({IDENTITY_INFO[i].fr})</option>)}
              </select>
            </label>
            <button type="button" className="am-btn am-btn--gold" disabled={busy || !data.available} onClick={() => void addKind()}><Plus size={16} aria-hidden="true" /> Ajouter</button>
          </div>
          <ul className="am-rows">
            {data.doc.kinds.map((k) => (
              <li key={k.id} className="am-row-item">
                <div className="am-row-main"><strong>{k.label}</strong><div className="am-row-tags"><span className="am-tag">{IDENTITY_INFO[k.identity].name}</span></div></div>
                <div className="am-row-actions"><button type="button" className="am-btn" onClick={() => void removeKind(k)}><Trash2 size={16} aria-hidden="true" /> Supprimer</button></div>
              </li>
            ))}
          </ul>
        </>
      )}

      {edit && (
        <EditorSheet kicker={`Carte · ${SOURCE_LABEL[edit.bond.source]}`} title={bondTitle(edit.bond, edit.design)} dirty={dirty} confirm={confirm}
          onClose={() => { setEdit(null); setDirty(false); }}
          footer={<>
            <button type="button" className="am-btn" disabled={busy || !data.doc.designs[edit.bond.id]} onClick={() => void resetCard()}><RotateCcw size={16} aria-hidden="true" /> Réinitialiser</button>
            <button type="button" className="am-btn am-btn--gold" disabled={busy || !data.available} onClick={() => void saveCard()}><Save size={16} aria-hidden="true" /> {busy ? "Enregistrement…" : "Enregistrer la carte"}</button>
          </>}>
          <CardEditor bond={edit.bond} design={edit.design} set={setD} byId={byId} library={library} notify={notify} />
          {err && <p className="am-alert am-alert--error" role="alert">{err}</p>}
        </EditorSheet>
      )}

      {group && (
        <EditorSheet kicker={data.doc.groups.some((g) => g.id === group.id) ? "Modifier le groupe" : "Nouveau groupe"} title={group.name || "Groupe"} dirty={dirty} confirm={confirm}
          onClose={() => { setGroup(null); setDirty(false); }}
          footer={<button type="button" className="am-btn am-btn--gold" disabled={busy} onClick={() => void saveGroup()}><Save size={16} aria-hidden="true" /> {busy ? "Enregistrement…" : "Enregistrer"}</button>}>
          <GroupEditor g={group} set={setG} members={members} kinds={data.doc.kinds} />
          {err && <p className="am-alert am-alert--error" role="alert">{err}</p>}
        </EditorSheet>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ Éditeur de groupe */

function GroupEditor({ g, set, members, kinds }: { g: GroupBond; set: (p: Partial<GroupBond>) => void; members: Member[]; kinds: CustomKind[] }) {
  const [q, setQ] = useState("");
  const shown = members.filter((m) => g.members.includes(m.id) || m.name.toLowerCase().includes(q.trim().toLowerCase()));
  const all = g.members.length >= 2 && g.consent.length === g.members.length;
  const toggle = (id: number) => {
    const on = g.members.includes(id);
    const membersNext = on ? g.members.filter((x) => x !== id) : [...g.members, id];
    // Retirer ou ajouter un membre : son accord est à redemander, la publication retombe en brouillon.
    set({ members: membersNext, consent: g.consent.filter((x) => x !== id), status: g.status === "published" ? "draft" : g.status });
  };
  return (
    <div className="aa-form">
      <label className="am-field"><span>Nom du groupe <b aria-hidden="true">*</b></span><input className="am-input" value={g.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} placeholder="Ex. : Le trio du jeudi" /></label>
      <div className="am-field">
        <span>Type de lien</span>
        <div className="am-chips" role="group" aria-label="Type de lien">
          {PERSONAL.map((i) => <Chip key={i} active={g.identity === i && !g.kind} onClick={() => set({ identity: i, kind: undefined })}>{IDENTITY_INFO[i].fr}</Chip>)}
          {kinds.map((k) => <Chip key={k.id} active={g.kind === k.id} onClick={() => set({ kind: k.id, identity: k.identity, label: k.label })}>{k.label}</Chip>)}
        </div>
      </div>
      <label className="am-field"><span>Intitulé affiché (facultatif)</span><input className="am-input" value={g.label ?? ""} maxLength={40} onChange={(e) => set({ label: e.target.value || undefined })} placeholder={IDENTITY_INFO[g.identity].fr} /></label>
      <label className="am-field"><span>Description (facultatif)</span><textarea className="am-input" rows={3} maxLength={600} value={g.description ?? ""} onChange={(e) => set({ description: e.target.value || undefined })} /></label>
      <fieldset className="am-fieldset">
        <legend><Users size={15} aria-hidden="true" /> Membres ({g.members.length}/16) et accords</legend>
        <input className="am-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un membre" aria-label="Chercher un membre" />
        <ul className="kz-pick">
          {shown.slice(0, 60).map((m) => {
            const on = g.members.includes(m.id);
            return (
              <li key={m.id}>
                <label className="aa-check"><input type="checkbox" checked={on} disabled={!on && g.members.length >= 16} onChange={() => toggle(m.id)} /> {m.name}</label>
                {on && <label className="aa-check kz-consent"><input type="checkbox" checked={g.consent.includes(m.id)} onChange={(e) => set({ consent: e.target.checked ? [...g.consent, m.id] : g.consent.filter((x) => x !== m.id), ...(e.target.checked || g.status !== "published" ? {} : { status: "draft" as const }) })} /> a donné son accord</label>}
              </li>
            );
          })}
        </ul>
      </fieldset>
      <div className="am-field">
        <span>Statut</span>
        <div className="am-chips" role="group" aria-label="Statut">
          {(["draft", "published", "archived"] as const).map((s) => <Chip key={s} active={g.status === s} onClick={() => { if (s !== "published" || all) set({ status: s }); }}>{GROUP_STATUS[s]}</Chip>)}
        </div>
        {!all && <small className="am-hint-text">Publication possible avec deux membres au moins et l&apos;accord coché de chacun.</small>}
      </div>
      <label className="am-field"><span>Ordre d&apos;affichage</span><input className="am-input" type="number" inputMode="numeric" min={0} max={999} value={g.position} onChange={(e) => set({ position: Number(e.target.value) || 0 })} /></label>
      <p className="am-hint-text">La carte du groupe se règle dans l&apos;onglet Cartes une fois le groupe enregistré.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ Éditeur de carte */

function CardEditor({ bond, design, set, byId, library, notify }: {
  bond: Bond; design: BondDesign; set: (p: Partial<BondDesign>) => void; byId: Map<number, Member>; library: LibraryTrack[]; notify: Notify;
}) {
  const people = useMemo(() => {
    const ord = design.order ?? [];
    const rank = (id?: number) => { const i = id != null ? ord.indexOf(id) : -1; return i < 0 ? 999 : i; };
    return [...bond.people].sort((a, b) => rank(a.id) - rank(b.id));
  }, [bond.people, design.order]);
  const { identity, composition, show } = resolveBondDesign(bond, design);
  const comps = compositionsFor(bond.people.length, { identity, illustration: !!design.illustration });
  const [format, setFormat] = useState<BondFormat>("native");
  const [res, setRes] = useState<BondRes>("hd");
  const [type, setType] = useState<BondType>("jpeg");
  const [preview, setPreview] = useState<{ src: string; missing: string[] } | null>(null);
  const [pErr, setPErr] = useState<string | null>(null);
  const [dl, setDl] = useState(false);
  const [up, setUp] = useState(false);
  const importArt = async (file: File | undefined) => {
    if (!file) return;
    setUp(true);
    try {
      set({ illustration: await uploadVisual(file, `kizuna ${bondTitle(bond)}`, undefined, 4000), composition: undefined });
      notify("Illustration importée. Vérifie l'aperçu puis enregistre.", "ok");
    } catch (e) {
      notify(e instanceof Error ? e.message : "L'envoi a échoué.", "error");
    } finally {
      setUp(false);
    }
  };
  const objRef = useRef("");
  const real = format === "native" ? nativeFormat(composition, bond.people.length) : format;
  const resList = bondResolutions(real);
  const r = resList.includes(res) ? res : resList[resList.length - 1];
  const key = JSON.stringify([design, format]);

  // Aperçu en direct (réglages non enregistrés), rendu par le serveur comme la carte publique.
  useEffect(() => {
    let alive = true;
    setPErr(null);
    const t = setTimeout(() => {
      render({ id: bond.id, design, format, res: "hd", type: "jpeg" }).then((x) => {
        if (!alive) return;
        if (objRef.current) URL.revokeObjectURL(objRef.current);
        objRef.current = URL.createObjectURL(x.blob);
        setPreview({ src: objRef.current, missing: x.missing });
      }).catch((e: Error) => { if (alive) setPErr(e.message); });
    }, 500);
    return () => { alive = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, bond.id]);
  useEffect(() => () => { if (objRef.current) URL.revokeObjectURL(objRef.current); }, []);

  const download = async () => {
    setDl(true);
    try {
      const t: BondType = format === "a4" ? "pdf" : type;
      const x = await render({ id: bond.id, design, format, res: r, type: t });
      const saved = await saveImage(x.blob, bondFileName({ ...bond, name: bondTitle(bond, design) }, { format, res: r, type: t, faces: {} }));
      notify(saved === "cancelled" ? "Téléchargement annulé." : `Carte téléchargée (${(x.blob.size / 1e6).toFixed(1).replace(".", ",")} Mo).`, "ok");
    } catch (e) { notify(e instanceof Error ? e.message : "Rendu impossible.", "error"); }
    finally { setDl(false); }
  };

  const move = (i: number, d: -1 | 1) => {
    const ids = people.map((p) => p.id).filter((x): x is number => x != null);
    const j = i + d; if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    set({ order: ids });
  };
  const color = (k: "primary" | "secondary" | "bgColor", label: string) => (
    <label className="am-field kz-color"><span>{label}</span>
      <span className="kz-color-row">
        <input type="color" value={design[k] ?? (k === "primary" ? IDENTITY_INFO[identity].color : k === "bgColor" ? "#0d0c10" : "#c9a84c")} onChange={(e) => set({ [k]: e.target.value })} aria-label={label} />
        {design[k] ? <button type="button" className="am-btn" onClick={() => set({ [k]: undefined })}>Automatique</button> : <small className="am-hint-text">Automatique (palettes des membres)</small>}
      </span>
    </label>
  );
  const select = <T extends string>(label: string, value: T | undefined, list: readonly T[], labelOf: (v: T) => string, onChange: (v: T | undefined) => void) => (
    <label className="am-field"><span>{label}</span>
      <select className="am-input" value={value ?? ""} onChange={(e) => onChange((e.target.value || undefined) as T | undefined)}>
        <option value="">Automatique</option>
        {list.map((v) => <option key={v} value={v}>{labelOf(v)}</option>)}
      </select>
    </label>
  );

  return (
    <div className="aa-form kz-editor">
      <div className="kz-preview" aria-live="polite">
        {preview ? <img src={preview.src} alt={`Aperçu de la carte ${bondTitle(bond, design)}`} /> : !pErr && <span className="am-loading">Rendu de l&apos;aperçu…</span>}
        {pErr && <p className="am-alert am-alert--error" role="alert">{pErr}</p>}
        {preview?.missing.map((m) => <p key={m} className="am-alert am-alert--info" role="note">{m}</p>)}
        <div className="kz-dl">
          <select className="am-input" aria-label="Format" value={format} onChange={(e) => setFormat(e.target.value as BondFormat)}>
            {BOND_FORMATS.map((f) => { const [w, h] = bondSize(f === "native" ? nativeFormat(composition, bond.people.length) : f, "hd"); return <option key={f} value={f}>{BOND_FORMAT_LABEL[f]} ({w} × {h})</option>; })}
          </select>
          <select className="am-input" aria-label="Résolution" value={r} onChange={(e) => setRes(e.target.value as BondRes)}>
            {resList.map((x) => <option key={x} value={x}>{x.toUpperCase()} · {bondSize(real, x).join(" × ")}</option>)}
          </select>
          {format !== "a4" && (
            <select className="am-input" aria-label="Fichier" value={type} onChange={(e) => setType(e.target.value as BondType)}>
              <option value="jpeg">JPEG</option><option value="png">PNG</option><option value="pdf">PDF</option>
            </select>
          )}
          <button type="button" className="am-btn" disabled={dl} onClick={() => void download()}><Download size={16} aria-hidden="true" /> {dl ? "Rendu…" : "Télécharger"}</button>
        </div>
      </div>

      <div className="am-field">
        <span>Identité artistique</span>
        <div className="am-chips" role="group" aria-label="Identité artistique">
          <Chip active={!design.identity} onClick={() => set({ identity: undefined })}>Automatique ({IDENTITY_INFO[bond.identity].name})</Chip>
          {BOND_IDENTITIES.filter((i) => (bond.personal ? IDENTITY_INFO[i].personal : !IDENTITY_INFO[i].personal || i === "custom")).map((i) => <Chip key={i} active={design.identity === i} onClick={() => set({ identity: i })}>{IDENTITY_INFO[i].name}</Chip>)}
        </div>
      </div>
      <div className="am-field">
        <span>Composition</span>
        <div className="am-chips" role="group" aria-label="Composition">
          <Chip active={!design.composition} onClick={() => set({ composition: undefined })}>Automatique</Chip>
          {comps.map((c) => <Chip key={c} active={design.composition === c} onClick={() => set({ composition: c })}>{COMPOSITION_INFO[c].label}</Chip>)}
        </div>
      </div>

      <fieldset className="am-fieldset">
        <legend>Membres : ordre et portraits</legend>
        {people.map((p, i) => {
          const m = p.id != null ? byId.get(p.id) : undefined;
          const k = p.id != null ? String(p.id) : "";
          return (
            <div key={`${p.id ?? p.name}-${i}`} className="kz-person">
              <strong>{p.name}{!m && <small className="am-hint-text"> · sans fiche publique, nom seul (aucun portrait inventé)</small>}</strong>
              {m && (
                <div className="am-chips" role="group" aria-label={`Portrait de ${p.name}`}>
                  {(["anime", "real", "both"] as BondFace[]).map((f) => {
                    const ok = f === "anime" ? !!m.animeChar : f === "real" ? !!m.photo : !!m.animeChar && !!m.photo;
                    return <Chip key={f} active={(design.faces?.[k] ?? "anime") === f} onClick={() => { if (ok) set({ faces: { ...(design.faces ?? {}), [k]: f } }); }}>{BOND_FACE_LABEL[f]}{ok ? "" : " (absent)"}</Chip>;
                  })}
                </div>
              )}
              {p.id != null && people.length > 1 && (
                <span className="kz-move">
                  <button type="button" className="am-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Avancer ${p.name}`}>↑</button>
                  <button type="button" className="am-btn" disabled={i >= people.filter((x) => x.id != null).length - 1} onClick={() => move(i, 1)} aria-label={`Reculer ${p.name}`}>↓</button>
                </span>
              )}
            </div>
          );
        })}
      </fieldset>

      <div className="aa-two">
        <label className="am-field"><span>Titre personnalisé</span><input className="am-input" value={design.title ?? ""} maxLength={70} onChange={(e) => set({ title: e.target.value || undefined })} placeholder={bondTitle(bond)} /></label>
        <label className="am-field"><span>Sous-titre</span><input className="am-input" value={design.subtitle ?? ""} maxLength={80} onChange={(e) => set({ subtitle: e.target.value || undefined })} /></label>
      </div>
      <label className="am-field"><span>Citation (seulement si elle a réellement été dite)</span><textarea className="am-input" rows={2} maxLength={220} value={design.quote ?? ""} onChange={(e) => set({ quote: e.target.value || undefined })} /></label>
      <div className="aa-two">
        <label className="am-field"><span>Auteur de la citation</span><input className="am-input" value={design.quoteBy ?? ""} maxLength={60} onChange={(e) => set({ quoteBy: e.target.value || undefined })} /></label>
        <label className="am-field"><span>Date du lien (AAAA, AAAA-MM ou AAAA-MM-JJ)</span><input className="am-input" value={design.since ?? ""} maxLength={10} inputMode="numeric" onChange={(e) => set({ since: e.target.value || undefined })} placeholder="Laisse vide si inconnue" /></label>
      </div>
      <label className="am-field"><span>Description de la carte</span><textarea className="am-input" rows={3} maxLength={600} value={design.description ?? ""} onChange={(e) => set({ description: e.target.value || undefined })} placeholder={bond.description ?? ""} /></label>

      <fieldset className="am-fieldset">
        <legend>Palette et modèle</legend>
        <div className="aa-two">{color("primary", "Couleur principale")}{color("secondary", "Couleur secondaire")}</div>
        {color("bgColor", "Couleur de fond")}
        <div className="aa-two">
          {select("Fond", design.background, BOND_BACKGROUNDS.filter((b) => b !== "auto"), (b) => BOND_BACKGROUND_LABEL[b], (v) => set({ background: v }))}
          {select("Texture", design.texture, CARD_TEXTURES, (t) => CARD_TEXTURE_LABEL[t], (v) => set({ texture: v }))}
          {select("Effet", design.effect, EFFECTS, (t) => EFFECT_LABEL[t], (v) => set({ effect: v }))}
          {select("Ornement", design.ornament, ORNAMENTS, (t) => ORNAMENT_LABEL[t], (v) => set({ ornament: v }))}
          {select("Police du titre", design.titleFont, CARD_FONTS, (f) => `${FONT_INFO[f].label} (${FONT_INFO[f].style})`, (v) => set({ titleFont: v }))}
          {select("Police des noms", design.nameFont, CARD_FONTS, (f) => `${FONT_INFO[f].label} (${FONT_INFO[f].style})`, (v) => set({ nameFont: v }))}
        </div>
      </fieldset>

      <div className="aa-two">
        <div className="am-field">
          <span>Illustration commune (une image des personnes réunies)</span>
          <input type="file" className="am-input" accept="image/jpeg,image/png,image/webp,image/avif" disabled={up} aria-label="Importer une illustration commune" onChange={(e) => { void importArt(e.target.files?.[0]); e.target.value = ""; }} />
          <input className="am-input" value={design.illustration ?? ""} maxLength={400} onChange={(e) => set({ illustration: e.target.value || undefined })} placeholder="Ou une adresse déjà en ligne" aria-label="Adresse de l'illustration commune" />
          <small className="am-hint-text">{up ? "Envoi en cours…" : design.illustration ? "La carte l'utilise en grand. Pense à enregistrer." : "8 Mo au plus. Le fichier est rangé dans le stockage public du site."}</small>
          {design.illustration && <button type="button" className="am-btn" onClick={() => set({ illustration: undefined, ...(design.composition === "illustration" ? { composition: undefined } : {}) })}>Retirer l&apos;illustration</button>}
        </div>
        <label className="am-field"><span>Logo ou emblème</span><input className="am-input" value={design.emblem ?? ""} maxLength={400} onChange={(e) => set({ emblem: e.target.value || undefined })} placeholder="/liens/embleme.png" /></label>
      </div>

      <fieldset className="am-fieldset">
        <legend>Informations affichées</legend>
        <div className="kz-shows">
          {BOND_SHOW_KEYS.filter((k) => k !== "award" || bond.award).map((k) => (
            <label key={k} className="aa-check"><input type="checkbox" checked={show[k]} onChange={(e) => set({ show: { ...(design.show ?? {}), [k]: e.target.checked === DEFAULT_BOND_SHOW[k] ? undefined : e.target.checked } as BondDesign["show"] })} /> {BOND_SHOW_LABEL[k]}</label>
          ))}
        </div>
      </fieldset>

      <label className="am-field"><span>Thème musical (choisi par toi, jamais automatique)</span>
        <select className="am-input" value={design.music ? `${design.music.provider}:${design.music.id}` : ""} onChange={(e) => {
          const t = library.find((x) => x.key === e.target.value);
          set({ music: t ? { provider: t.provider, id: t.id, title: t.title, artist: t.artist, cover: t.cover, work: t.work } : undefined });
        }}>
          <option value="">Aucune musique</option>
          {design.music && !library.some((x) => x.key === `${design.music!.provider}:${design.music!.id}`) && <option value={`${design.music.provider}:${design.music.id}`}>{design.music.title ?? design.music.id}</option>}
          {library.map((t) => <option key={t.key} value={t.key}>{[t.title, t.artist].filter(Boolean).join(" · ") || t.id}</option>)}
        </select>
        {!library.length && <small className="am-hint-text">La bibliothèque musicale est vide : ajoute d&apos;abord un morceau dans Musiques.</small>}
      </label>

      {!bond.personal && (
        <label className="aa-check"><input type="checkbox" checked={!!design.hidden} onChange={(e) => set({ hidden: e.target.checked || undefined })} /> Masquer cette carte du site (distinction, univers ou affinité)</label>
      )}
      {bond.personal && <p className="am-hint-text">Lien personnel : sa visibilité dépend de la publication de la relation ou du groupe (accord des membres).</p>}
    </div>
  );
}
