"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, Eye, EyeOff, Trash2, X } from "lucide-react";
import { RANK_FILTER_ORDER, type Rank } from "../../data/members";
import { COUNTRIES } from "../config/countries";
import { adminDb } from "../../lib/admin-db-client";
import { POWER_FAMILIES, type PowerFamilyId, CARD_MOTIFS, CARD_MOTIF_LABEL, EXTRAS_KEYS, hasJapanese, memberAwards, parseMemberExtras, type FocusPoint, type MemberExtras } from "../../lib/member-extras";
import type { SupabaseMemberRow } from "../types";
import PortraitPanel from "./PortraitPanel";
import WorkSearch from "../components/works/WorkSearch";
import { portraitSeries } from "../../lib/series-logo";
import UniverseEditor from "./UniverseEditor";
import AwardsEditor, { awardsIssue, type AwardPeer } from "./AwardsEditor";
import { useConfirm } from "../admin-ui/ui";
import { POUVOIRS } from "../../data/pouvoirs";
import { FAMILY_LABEL, familiesOf } from "../../lib/power-scene";
import PowerScene from "../components/member/PowerScene";

type Tab = "identite" | "portraits" | "combat" | "univers";

interface Identity {
  name: string; rank: Rank; badge: string; birthday: string; country: string; color: string; bio: string;
  force: number; vitesse: number; technique: number; specialName: string; specialEffect: string;
}

const NO_SPECIAL = ["—", "-", "Inconnu"];
const stat = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 50);
const toIdentity = (m: SupabaseMemberRow | null): Identity => ({
  name: m?.name ?? "", rank: (m?.rank as Rank) ?? "New G dorée", badge: m?.badge ?? "", birthday: m?.birthday ?? "",
  country: m?.country ?? "", color: m?.color ?? "#E91E8C", bio: m?.bio ?? "",
  force: stat(m?.stats?.force), vitesse: stat(m?.stats?.vitesse), technique: stat(m?.stats?.technique),
  specialName: m?.special?.name && !NO_SPECIAL.includes(m.special.name) ? m.special.name : "",
  specialEffect: m?.special?.effect && !NO_SPECIAL.includes(m.special.effect) ? m.special.effect : "",
});

function identityErrors(v: Identity): Partial<Record<keyof Identity, string>> {
  const e: Partial<Record<keyof Identity, string>> = {};
  if (!v.name.trim()) e.name = "Le nom est obligatoire.";
  else if (v.name.length > 80) e.name = "80 caractères maximum.";
  if (!/^#[0-9a-fA-F]{6}$/.test(v.color)) e.color = "Couleur au format #RRGGBB.";
  if (v.bio.length > 1200) e.bio = "1200 caractères maximum.";
  if (v.badge.length > 80) e.badge = "80 caractères maximum.";
  if (v.specialName.length > 60) e.specialName = "60 caractères maximum.";
  if (v.specialEffect.length > 240) e.specialEffect = "240 caractères maximum.";
  if (v.specialEffect.trim() && !v.specialName.trim()) e.specialName = "Donne un nom à l'attaque, ou efface son effet.";
  for (const k of ["name", "badge", "bio", "birthday", "specialName", "specialEffect"] as const) if (!e[k] && hasJapanese(v[k])) e[k] = "Alphabet latin uniquement (règle rōmaji du site).";
  return e;
}

function ScenePreview({ k, nom, sens, effet, family, art, seed }: { k: "special" | "bankai" | "domaine"; nom: string; sens: string; effet: string; family?: PowerFamilyId; art?: string; seed: number }) {
  // Aperçu en direct : la vraie scène de la fiche, réduite dans un cadre (mêmes réglages).
  return (
    <div className="am-ps-preview" aria-label="Aperçu de la scène">
      <div className="am-ps-preview-inner"><PowerScene kind={k} id={`am-ps-${k}`} seed={seed} nom={nom} sens={sens} effet={effet} family={family} art={art} /></div>
    </div>
  );
}

export default function MemberEditor({ member, extrasSupported, onClose, onSaved, onDeleted, peers = [] }: {
  member: SupabaseMemberRow | null;
  peers?: AwardPeer[];
  extrasSupported: boolean;
  onClose: () => void;
  onSaved: (row: SupabaseMemberRow, message: string) => void;
  onDeleted: (id: number, name: string) => void;
}) {
  const [row, setRow] = useState<SupabaseMemberRow | null>(member);
  const [tab, setTab] = useState<Tab>("identite");
  const [preview, setPreview] = useState<"special" | "bankai" | "domaine" | null>(null);
  const [form, setForm] = useState<Identity>(() => toIdentity(member));
  // Palmarès : si aucun n'est encore saisi, on part de l'ancienne distinction unique (colonne badge).
  const initialExtras = (): MemberExtras => {
    const x = parseMemberExtras(member?.extras) ?? {};
    if (extrasSupported && !x.awards?.length) { const a = memberAwards({ badge: member?.badge }); if (a.length) x.awards = a; }
    return x;
  };
  const [extras, setExtras] = useState<MemberExtras>(initialExtras);
  // État de référence : seules les rubriques qui en diffèrent sont envoyées au serveur.
  const [baseExtras, setBaseExtras] = useState<MemberExtras>(initialExtras);
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify([toIdentity(member), initialExtras()]));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [confirm, confirmNode] = useConfirm();

  // Rubriques présentes en base mais dans un format que l'éditeur ne sait pas lire.
  const unreadable = (() => {
    const raw = member?.extras;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [] as string[];
    const parsed = (parseMemberExtras(raw) ?? {}) as Record<string, unknown>;
    return EXTRAS_KEYS.filter((k) => (raw as Record<string, unknown>)[k] !== undefined && parsed[k] === undefined);
  })();
  const UNREADABLE_LABEL: Record<string, string> = { displayNameRomaji: "surnom", favoriteAnime: "anime préférés", favoriteManga: "mangas préférés", music: "musique", awards: "palmarès", photoFocus: "cadrage réel", animeFocus: "cadrage anime", card: "style de carte", animeSeries: "série du portrait anime", powerScenes: "scènes de pouvoir" };

  const errors = identityErrors(form);
  const dirty = JSON.stringify([form, extras]) !== savedSnapshot;
  const isNew = !row;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sheetRef.current?.querySelector<HTMLElement>("input, button")?.focus();
    return () => { document.body.style.overflow = prev; };
  }, []);

  const requestClose = async () => {
    if (dirty && !(await confirm({
      title: "Fermer sans enregistrer ?",
      body: <>Les modifications de <strong>{form.name || "ce membre"}</strong> ne sont pas enregistrées et seront perdues.</>,
      confirmLabel: "Fermer sans enregistrer", cancelLabel: "Continuer l'édition", danger: true,
    }))) return;
    onClose();
  };

  // Quitter la page (onglet, lien) avec des modifications : le navigateur prévient.
  useEffect(() => {
    if (!dirty) return;
    const onBefore = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", onBefore);
    return () => window.removeEventListener("beforeunload", onBefore);
  }, [dirty]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector(".am-dialog")) void requestClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const set = <K extends keyof Identity>(k: K, v: Identity[K]) => { setForm((f) => ({ ...f, [k]: v })); setNotice(null); setError(null); };
  const patchExtras = (p: Partial<MemberExtras>) => { setExtras((x) => ({ ...x, ...p })); setNotice(null); setError(null); };

  async function save() {
    setTouched(true); setError(null); setNotice(null);
    if (Object.keys(errors).length) {
      setTab(errors.specialName || errors.specialEffect ? "combat" : "identite");
      setError("Corrige les champs signalés avant d'enregistrer."); return;
    }
    const awardErr = extrasSupported ? awardsIssue(extras.awards ?? []) : null;
    if (awardErr) { setTab("identite"); setError(awardErr); return; }
    setSaving(true);
    const values: Record<string, unknown> = {
      name: form.name.trim(), rank: form.rank, badge: form.badge.trim() || null, birthday: form.birthday.trim(),
      country: form.country || null, color: form.color, bio: form.bio.trim(),
      stats: { force: form.force, vitesse: form.vitesse, technique: form.technique },
      special: { name: form.specialName.trim() || "—", effect: form.specialEffect.trim() || "—" },
    };
    const awards = (extras.awards ?? []).map((a) => ({ ...a, title: a.title.trim(), description: a.description?.trim() || undefined }));
    const card = extras.card?.color || extras.card?.motif ? JSON.parse(JSON.stringify(extras.card)) : undefined;
    const normalized: MemberExtras = { ...extras, awards: awards.length ? awards : undefined, card };
    if (extrasSupported) {
      // N'envoyer que les rubriques modifiées (null = rubrique retirée) : une donnée
      // non touchée, ou que l'admin ne sait pas lire, n'est jamais réécrite.
      const patch: Record<string, unknown> = {};
      for (const k of EXTRAS_KEYS) {
        if (JSON.stringify(normalized[k]) !== JSON.stringify(baseExtras[k])) patch[k] = normalized[k] ?? null;
      }
      if (Object.keys(patch).length) values.extras = patch;
      // L'ancienne colonne `badge` suit la distinction principale (annuaire, Wanted, recherche).
      if ("awards" in patch) values.badge = awards[0]?.title ?? null;
    }

    if (row) {
      const { error: err } = await adminDb.update("fighters", row.id, values);
      setSaving(false);
      if (err) { setError(`Enregistrement refusé : ${err.message}`); return; }
      // `extras` n'est ajouté à la ligne locale que si la colonne existe (sinon la page la croirait migrée).
      const next = { ...row, ...values, ...(extrasSupported ? { extras: normalized } : {}) } as SupabaseMemberRow;
      setRow(next);
      setBaseExtras(normalized);
      setSavedSnapshot(JSON.stringify([form, extras]));
      setNotice("Modifications enregistrées. Elles sont visibles sur le site au prochain chargement.");
      onSaved(next, `${next.name} mis à jour`);
    } else {
      const created = { ...values, photo: "", animechar: "" };
      const { data, error: err } = await adminDb.insert("fighters", [created]);
      setSaving(false);
      if (err || !data?.[0]) { setError(`Création refusée : ${err?.message ?? "aucun identifiant renvoyé"}`); return; }
      const next = { ...created, id: Number(data[0].id), hidden: false, ...(extrasSupported ? { extras: normalized } : {}) } as unknown as SupabaseMemberRow;
      setRow(next);
      setBaseExtras(normalized);
      setSavedSnapshot(JSON.stringify([form, extras]));
      setTab("portraits");
      setNotice("Membre créé. Ajoute maintenant ses portraits.");
      onSaved(next, `${next.name} ajouté`);
    }
  }

  async function onUploaded(field: string, url: string): Promise<string | null> {
    if (!row) return "membre non enregistré";
    const { error: err } = await adminDb.update("fighters", row.id, { [field]: url });
    if (err) return err.message;
    const next = { ...row, [field]: url } as SupabaseMemberRow;
    setRow(next);
    onSaved(next, `Portrait de ${next.name} mis à jour`);
    return null;
  }

  async function toggleHidden() {
    if (!row) return;
    const hidden = !(row.hidden === true);
    const { error: err } = await adminDb.update("fighters", row.id, { hidden });
    if (err) { setError(`Impossible de ${hidden ? "masquer" : "réafficher"} : ${err.message}`); return; }
    const next = { ...row, hidden };
    setRow(next);
    onSaved(next, `${row.name} ${hidden ? "masqué" : "réaffiché"}`);
  }

  async function remove() {
    if (!row) return;
    const ok = await confirm({
      title: `Supprimer ${row.name} ?`,
      body: <>La fiche de <strong>{row.name}</strong> (grade, présentation, palmarès, favoris, musique, fiche de combat) sera <strong>effacée définitivement</strong>. Les fichiers photo restent dans le stockage. Pour le retirer du site sans rien effacer, utilise plutôt « Masquer du site ».</>,
      confirmLabel: `Supprimer ${row.name}`, danger: true,
    });
    if (!ok) return;
    const { error: err } = await adminDb.remove("fighters", row.id);
    if (err) { setError(`Suppression refusée : ${err.message}`); return; }
    onDeleted(row.id, row.name);
  }

  const setFocus = (key: "photoFocus" | "animeFocus") => (f: FocusPoint | undefined) => patchExtras({ [key]: f });
  const countryOptions = useMemo(() => [...COUNTRIES].sort((a, b) => a.label.localeCompare(b.label, "fr")), []);
  const fieldErr = (k: keyof Identity) => (touched || form[k] !== toIdentity(row)[k]) && errors[k];

  return createPortal(
    <div className="am am-back" onClick={(e) => { if (e.target === e.currentTarget) void requestClose(); }}>
      <div ref={sheetRef} className="am-sheet" role="dialog" aria-modal="true" aria-labelledby="am-title">
        <div className="am-head">
          <h2 id="am-title"><small>{isNew ? "Nouveau membre" : `Membre n° ${row!.id}${row!.hidden ? " · masqué" : ""}`}</small>{form.name || "Sans nom"}</h2>
          {row && <a className="am-icon" href={`/membres/${row.id}`} target="_blank" rel="noopener noreferrer" aria-label="Voir la fiche publique (nouvel onglet)"><ExternalLink size={18} aria-hidden="true" /></a>}
          <button type="button" className="am-icon" onClick={() => void requestClose()} aria-label="Fermer l'éditeur"><X size={20} aria-hidden="true" /></button>
        </div>

        <div className="am-tabs" role="tablist">
          {([["identite", "Identité"], ["portraits", "Portraits"], ["combat", "Combat"], ["univers", "Univers"]] as const).map(([k, label]) => (
            <button key={k} type="button" role="tab" className="am-tab" aria-selected={tab === k} disabled={isNew && k !== "identite"}
              title={isNew && k !== "identite" ? "Enregistre d'abord le membre" : undefined} onClick={() => { setTab(k); setError(null); setNotice(null); }}>{label}</button>
          ))}
        </div>

        <div className="am-body">
          {error && <p className="am-alert am-alert--error" role="alert">{error}</p>}
          {unreadable.length > 0 && (
            <p className="am-alert am-alert--info">Données existantes dans un format non pris en charge : <b>{unreadable.map((k) => UNREADABLE_LABEL[k]).join(", ")}</b>. Elles sont conservées tant que tu ne modifies pas ces rubriques ; y ajouter un élément les remplacera.</p>
          )}
          {notice && <p className="am-alert am-alert--ok" role="status">{notice}</p>}

          {tab === "identite" && (
            <>
              <label className="am-field">
                <span>Nom affiché <b>*</b></span>
                <input className="am-input" value={form.name} maxLength={80} autoComplete="off" aria-invalid={!!fieldErr("name")} onChange={(e) => set("name", e.target.value)} />
                {fieldErr("name") && <small style={{ color: "var(--am-red)" }}>{errors.name}</small>}
              </label>
              <div className="am-grid2">
                <label className="am-field">
                  <span>Grade <b>*</b></span>
                  <select className="am-input" value={form.rank} onChange={(e) => set("rank", e.target.value as Rank)}>
                    {RANK_FILTER_ORDER.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </label>
                {!extrasSupported && (
                <label className="am-field">
                  <span>Distinction</span>
                  <input className="am-input" value={form.badge} maxLength={80} placeholder="ex. RECRUE DE L'ANNÉE 2025" aria-invalid={!!fieldErr("badge")} onChange={(e) => set("badge", e.target.value)} />
                  {fieldErr("badge") && <small style={{ color: "var(--am-red)" }}>{errors.badge}</small>}
                </label>
                )}
                <label className="am-field">
                  <span>Anniversaire</span>
                  <input className="am-input" value={form.birthday} maxLength={40} placeholder="ex. 12 mars" aria-invalid={!!fieldErr("birthday")} onChange={(e) => set("birthday", e.target.value)} />
                  <small>{fieldErr("birthday") || "Jour et mois en toutes lettres, comme sur le site."}</small>
                </label>
                <label className="am-field">
                  <span>Pays</span>
                  <select className="am-input" value={form.country} onChange={(e) => set("country", e.target.value)}>
                    <option value="">Non renseigné</option>
                    {countryOptions.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                  </select>
                </label>
              </div>
              <div className="am-field">
                <span>Couleur de la fiche</span>
                <div className="am-color">
                  <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(form.color) ? form.color : "#000000"} onChange={(e) => set("color", e.target.value.toUpperCase())} aria-label="Choisir la couleur" />
                  <input className="am-input" value={form.color} maxLength={7} aria-label="Code couleur" aria-invalid={!!fieldErr("color")} onChange={(e) => set("color", e.target.value)} />
                </div>
                {fieldErr("color") && <small style={{ color: "var(--am-red)" }}>{errors.color}</small>}
              </div>
              <label className="am-field">
                <span>Présentation</span>
                <textarea className="am-input" value={form.bio} maxLength={1200} aria-invalid={!!fieldErr("bio")} onChange={(e) => set("bio", e.target.value)} />
                <small>{fieldErr("bio") || `${form.bio.length} / 1200`}</small>
              </label>

              {extrasSupported ? (
                <AwardsEditor awards={extras.awards ?? []} onChange={(awards) => patchExtras({ awards })} peers={peers} selfId={member?.id} />
              ) : (
                <p className="am-alert am-alert--info">Le <b>palmarès à plusieurs distinctions</b> s&apos;active après la migration « extras ». En attendant, la distinction unique ci-dessus reste utilisée.</p>
              )}

              {row && (
                <div className="am-section">
                  <h3>Visibilité</h3>
                  <div className="am-row">
                    <button type="button" className="am-btn" onClick={toggleHidden}>
                      {row.hidden ? <><Eye size={16} aria-hidden="true" /> Réafficher sur le site</> : <><EyeOff size={16} aria-hidden="true" /> Masquer du site</>}
                    </button>
                    <button type="button" className="am-btn am-btn--danger" onClick={remove}><Trash2 size={16} aria-hidden="true" /> Supprimer…</button>
                  </div>
                  <p>Masquer retire le membre du site sans rien effacer. La suppression est définitive (les photos restent dans le stockage).</p>
                </div>
              )}
            </>
          )}

          {tab === "portraits" && row && (
            <>
              {!extrasSupported && (
                <p className="am-alert am-alert--info">Le <b>cadrage</b> sera disponible après la migration de la base (colonne « extras »). L&apos;envoi et le remplacement des portraits fonctionnent déjà.</p>
              )}
              <div className="am-portraits">
                <PortraitPanel title="Réel" kind="photo" src={row.photo} video={row.photovideo} focus={extras.photoFocus} fallbackFocus="50% 20%"
                  onFocus={setFocus("photoFocus")} canFocus={extrasSupported} member={{ id: row.id, name: row.name }} onUploaded={onUploaded} />
                <PortraitPanel title="Anime" kind="anime" src={row.animechar} video={row.animevideo} focus={extras.animeFocus} fallbackFocus="50% 15%"
                  onFocus={setFocus("animeFocus")} canFocus={extrasSupported} member={{ id: row.id, name: row.name }} onUploaded={onUploaded} />
              </div>
              {extrasSupported && (() => {
                // Série du portrait anime : son logo remplace celui du grade sur la fiche et la carte.
                const chosen = extras.animeSeries;
                const shown = portraitSeries({ id: row.id, extras: chosen ? { animeSeries: chosen } : undefined });
                return (
                  <fieldset className="am-fieldset">
                    <legend>Série du portrait anime</legend>
                    <p className="am-intro" style={{ margin: 0 }}>Le logo de cette série s&apos;affiche à côté du grade, sur la fiche et sur la carte. Sans série, c&apos;est le logo du grade.</p>
                    {shown ? (
                      <div className="am-row" style={{ alignItems: "center", gap: 12 }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/series-logo?tmdb=${shown.tmdb}`} alt="" style={{ height: 40, maxWidth: 180, objectFit: "contain", background: "#222", padding: 4 }} />
                        <span><b>{shown.title}</b>{!chosen && <small> (proposée automatiquement d&apos;après le portrait)</small>}</span>
                        {chosen && <button type="button" className="am-btn" onClick={() => patchExtras({ animeSeries: undefined })}>Retirer</button>}
                      </div>
                    ) : <p className="am-intro" style={{ margin: 0 }}>Aucune série pour l&apos;instant.</p>}
                    <WorkSearch kind="ANIME" pickLabel="Choisir cette série" onPick={(w) => { if (/^(tv|movie):\d+$/.test(w.sourceId)) patchExtras({ animeSeries: { title: (w.titleFr || w.title).slice(0, 120), tmdb: w.sourceId } }); }} />
                  </fieldset>
                );
              })()}
              {extrasSupported && (() => {
                // Scènes de pouvoir : famille visuelle choisie à la main (sinon déduite du texte)
                // et illustration dédiée (chemin du site ou image du stockage Supabase).
                const ps = extras.powerScenes ?? {};
                const pw = POUVOIRS[row.id];
                const fallbackArt = row.animechar || row.photo || undefined;
                const setScene = (k: "special" | "bankai" | "domaine", v: { family?: PowerFamilyId; art?: string }) => {
                  const next = { ...ps, [k]: { ...ps[k], ...v } };
                  for (const kk of Object.keys(next) as (keyof typeof next)[]) { const it = next[kk]; if (it && !it.family && !it.art) delete next[kk]; }
                  patchExtras({ powerScenes: Object.keys(next).length ? next : undefined });
                };
                const rows: { k: "special" | "bankai" | "domaine"; label: string; text: string; nom: string; sens: string; effet: string }[] = [
                  { k: "special", label: "Attaque spéciale", text: [form.specialName, form.specialEffect].filter(Boolean).join(" "), nom: form.specialName || "Attaque spéciale", sens: "Attaque spéciale", effet: form.specialEffect || "" },
                  ...(pw ? [{ k: "bankai" as const, label: `Bankai · ${pw.bankai.nom}`, text: `${pw.bankai.nom} ${pw.bankai.sens} ${pw.bankai.effet}`, nom: pw.bankai.nom, sens: pw.bankai.sens, effet: pw.bankai.effet }, { k: "domaine" as const, label: `Territoire · ${pw.domaine.nom}`, text: `${pw.domaine.nom} ${pw.domaine.sens} ${pw.domaine.effet}`, nom: pw.domaine.nom, sens: pw.domaine.sens, effet: pw.domaine.effet }] : []),
                ];
                return (
                  <fieldset className="am-fieldset">
                    <legend>Scènes de pouvoir</legend>
                    <p className="am-intro" style={{ margin: 0 }}>La famille visuelle est déduite du texte du pouvoir. Choisis-la à la main quand la description est ambiguë ou humoristique, et ajoute si besoin une illustration dédiée.</p>
                    {rows.map(({ k, label, text, nom, sens, effet }) => (
                      <div key={k} className="am-ps-row">
                      <div className="am-row" style={{ flexWrap: "wrap", gap: 10, alignItems: "end" }}>
                        <label className="am-field" style={{ minWidth: 220 }}>
                          <span>{label}</span>
                          <select className="am-input" value={ps[k]?.family ?? ""} onChange={(e) => setScene(k, { family: (e.target.value || undefined) as PowerFamilyId | undefined })}>
                            <option value="">Automatique ({FAMILY_LABEL[familiesOf(text || "force")[0]]})</option>
                            {POWER_FAMILIES.map((f) => <option key={f} value={f}>{FAMILY_LABEL[f]}</option>)}
                          </select>
                        </label>
                        <label className="am-field" style={{ flex: 1, minWidth: 220 }}>
                          <span>Illustration (facultative)</span>
                          <input className="am-input" placeholder="/anime/… ou URL du stockage" defaultValue={ps[k]?.art ?? ""} onBlur={(e) => setScene(k, { art: e.target.value.trim() || undefined })} />
                        </label>
                        <button type="button" className="am-btn am-btn--sm" aria-expanded={preview === k} onClick={() => setPreview(preview === k ? null : k)}>{preview === k ? "Masquer l'aperçu" : "Aperçu"}</button>
                      </div>
                      {preview === k && <ScenePreview k={k} nom={nom} sens={sens} effet={effet} family={ps[k]?.family} art={ps[k]?.art ?? fallbackArt} seed={row.id} />}
                      </div>
                    ))}
                  </fieldset>
                );
              })()}
              {extrasSupported && (
                <fieldset className="am-fieldset">
                  <legend>Carte téléchargeable</legend>
                  <p className="am-intro" style={{ margin: 0 }}>Par défaut, la couleur de la carte est tirée du portrait anime. Tu peux la forcer et choisir le motif du fond.</p>
                  <div className="am-row">
                    <label className="am-row" style={{ gap: 8 }}>
                      <input type="checkbox" checked={!!extras.card?.color} onChange={(e) => patchExtras({ card: { ...extras.card, color: e.target.checked ? "#e0218a" : undefined } })} />
                      Forcer la couleur
                    </label>
                    {extras.card?.color && (
                      <span className="am-color"><input type="color" value={extras.card.color} onChange={(e) => patchExtras({ card: { ...extras.card, color: e.target.value } })} aria-label="Couleur de la carte" /><code>{extras.card.color}</code></span>
                    )}
                  </div>
                  <div className="am-chips" role="group" aria-label="Motif du fond">
                    <button type="button" className="am-chip" aria-pressed={!extras.card?.motif} onClick={() => patchExtras({ card: { ...extras.card, motif: undefined } })}>Automatique</button>
                    {CARD_MOTIFS.map((m) => (
                      <button key={m} type="button" className="am-chip" aria-pressed={extras.card?.motif === m} onClick={() => patchExtras({ card: { ...extras.card, motif: m } })}>{CARD_MOTIF_LABEL[m]}</button>
                    ))}
                  </div>
                  <button type="button" className="am-btn am-btn--sm" style={{ justifySelf: "start" }} onClick={() => window.open(`/api/card/member?id=${row.id}&v=${Date.now()}`, "_blank", "noopener")}><ExternalLink size={14} aria-hidden="true" /> Voir la carte enregistrée</button>
                </fieldset>
              )}
            </>
          )}

          {tab === "combat" && (
            <>
              <div className="am-section">
                <h3>Statistiques</h3>
                <p>De 0 à 100. Elles s&apos;affichent sur la fiche et nuancent le jeu Fighters.</p>
                {(["force", "vitesse", "technique"] as const).map((k) => (
                  <label key={k} className="am-field am-stat">
                    <span>{k === "force" ? "Force" : k === "vitesse" ? "Vitesse" : "Technique"} <output>{form[k]}</output></span>
                    <input type="range" min={0} max={100} step={1} value={form[k]} onChange={(e) => set(k, Number(e.target.value))} />
                  </label>
                ))}
              </div>
              <div className="am-section">
                <h3>Attaque spéciale</h3>
                <label className="am-field"><span>Nom</span>
                  <input className="am-input" value={form.specialName} maxLength={60} onChange={(e) => set("specialName", e.target.value)} aria-invalid={!!fieldErr("specialName")} placeholder="Ex. Quiz Omniscient" />
                  {fieldErr("specialName") && <small style={{ color: "var(--am-red)" }}>{fieldErr("specialName")}</small>}
                </label>
                <label className="am-field"><span>Effet</span>
                  <textarea className="am-input" value={form.specialEffect} maxLength={240} rows={3} onChange={(e) => set("specialEffect", e.target.value)} aria-invalid={!!fieldErr("specialEffect")} placeholder="Ce que fait l'attaque, en une phrase." />
                  <small>{fieldErr("specialEffect") || `${form.specialEffect.length} / 240. Laisse vide si le membre n'en a pas : la fiche n'affichera rien.`}</small>
                </label>
              </div>
            </>
          )}

          {tab === "univers" && row && (
            extrasSupported ? (
              <UniverseEditor anime={extras.favoriteAnime ?? []} manga={extras.favoriteManga ?? []} music={extras.music ?? []} alias={extras.displayNameRomaji ?? ""}
                onChange={(p) => patchExtras({
                  ...p,
                  ...(p.favoriteAnime ? { favoriteAnime: p.favoriteAnime.length ? p.favoriteAnime : undefined } : {}),
                  ...(p.favoriteManga ? { favoriteManga: p.favoriteManga.length ? p.favoriteManga : undefined } : {}),
                  ...(p.music ? { music: p.music.length ? p.music : undefined } : {}),
                  ...(p.displayNameRomaji !== undefined ? { displayNameRomaji: p.displayNameRomaji || undefined } : {}),
                })} />
            ) : (
              <p className="am-alert am-alert--info">Les <b>anime et mangas préférés</b>, la <b>musique</b> et le surnom en rōmaji seront modifiables ici après la migration de la base (ajout de la colonne « extras »). Aucune donnée existante n&apos;est touchée par cette migration.</p>
            )
          )}
        </div>

        <div className="am-foot">
          <button type="button" className="am-btn" onClick={() => void requestClose()}>Fermer</button>
          <button type="button" className="am-btn am-btn--gold" onClick={save} disabled={saving || (!dirty && !isNew)}>
            {saving ? "Enregistrement…" : isNew ? "Créer le membre" : dirty ? "Enregistrer" : "Enregistré"}
          </button>
        </div>
      </div>
      {confirmNode}
    </div>,
    document.body,
  );
}
