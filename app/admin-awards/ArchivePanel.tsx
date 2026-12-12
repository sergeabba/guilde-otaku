"use client";
// Archives officielles des Awards (éditions passées) : correction sans toucher au code.
// La liste enregistrée remplace entièrement celle du code (data/awards-archive.ts), qui reste
// la valeur de départ et le retour possible. Le serveur valide tout avant d'enregistrer.
import { useEffect, useMemo, useState } from "react";
import { Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import type { Member } from "../../data/members";
import { ARCHIVE_GROUP_LABEL, type ArchiveEntry, type ArchiveGroup, type ArchiveKind, type ArchiveWork } from "../../data/awards-archive";
import { ARCHIVE_GROUPS, ARCHIVE_KINDS, WORK_TYPES, parseArchive } from "../../lib/awards/archive-source";
import { getAdminHeaders } from "../../lib/admin-fetch";
import type { useConfirm } from "../admin-ui/ui";

type Confirm = ReturnType<typeof useConfirm>[0];
type Notify = (msg: string, kind?: "ok" | "error") => void;

const KIND_LABEL: Record<ArchiveKind, string> = {
  individuel: "Individuelle", collectif: "Collective (une candidature)", "co-laureats": "Co-lauréats",
  oeuvre: "Œuvre", moment: "Mot ou moment", hommage: "Hommage (sans scrutin)",
};
const WORK_LABEL: Record<ArchiveWork["type"], string> = { anime: "Anime", manga: "Manga", jeu: "Jeu", personnage: "Personnage", musique: "Musique", ost: "OST", autre: "Autre" };
const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

export function ArchivePanel({ members, confirm, notify }: { members: Member[]; confirm: Confirm; notify: Notify }) {
  const [state, setState] = useState<{ available: boolean; custom: boolean; updatedAt: string | null; invalid: string[]; version: string | null; backup: { savedAt: string; count: number; custom: boolean } | null } | null>(null);
  const [list, setList] = useState<ArchiveEntry[]>([]);
  const [saved, setSaved] = useState("[]");
  const [year, setYear] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const apply = (d: { entries: ArchiveEntry[] }) => { setList(d.entries); setSaved(JSON.stringify(d.entries)); };
  useEffect(() => {
    fetch("/api/admin/awards/archive", { cache: "no-store", headers: getAdminHeaders() })
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`); return d; })
      .then((d) => { apply(d); setState({ available: !!d.available, custom: !!d.custom, updatedAt: d.updatedAt ?? null, invalid: d.invalid ?? [], version: d.version ?? null, backup: d.backup ?? null }); })
      .catch((e) => setErr(e instanceof Error ? e.message : "Erreur"));
  }, []);

  const years = useMemo(() => [...new Set(list.map((e) => e.year))].sort((a, b) => b - a), [list]);
  const shownYear = year ?? years[0] ?? new Date().getFullYear() - 1;
  const rows = list.filter((e) => e.year === shownYear);
  const sorted = useMemo(() => [...members].sort((a, b) => a.name.localeCompare(b.name, "fr")), [members]);
  const dirty = JSON.stringify(list) !== saved;
  const check = useMemo(() => parseArchive(list), [list]);
  const ro = !state?.available;

  const patch = (id: string, p: Partial<ArchiveEntry>) => setList((l) => l.map((e) => (e.id === id ? { ...e, ...p } : e)));
  const add = () => {
    let id = `${shownYear}-nouvelle`; let k = 2;
    while (list.some((e) => e.id === id)) id = `${shownYear}-nouvelle-${k++}`;
    setList((l) => [...l, { id, year: shownYear, category: "Nouvelle distinction", group: "communaute", kind: "individuel", laureates: [] }]);
    setOpen(id);
  };
  const remove = async (e: ArchiveEntry) => {
    if (!(await confirm({ title: `Retirer « ${e.category} ${e.year} » des archives ?`, body: "La distinction disparaîtra des fiches, du Hall of Fame et de la vitrine après enregistrement. Rien n'est effacé tant que tu n'enregistres pas.", confirmLabel: "Retirer", danger: true }))) return;
    setList((l) => l.filter((x) => x.id !== e.id));
  };

  async function put(body: unknown, ok: string) {
    setBusy(true); setErr(null);
    try {
      const r = await fetch("/api/admin/awards/archive", { method: "PUT", cache: "no-store", headers: getAdminHeaders(), body: JSON.stringify({ ...(body as object), expected: state?.version ?? null }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
      apply(d); setState((s) => (s ? { ...s, custom: !!d.custom, updatedAt: d.custom ? d.version ?? new Date().toISOString() : null, invalid: [], version: d.version ?? null, backup: d.backup ?? s.backup } : s));
      notify(ok, "ok");
    } catch (e) { setErr(e instanceof Error ? e.message : "Erreur"); } finally { setBusy(false); }
  }
  const save = () => put({ entries: list }, "Archives enregistrées : fiches, Hall of Fame et vitrine sont à jour.");
  // Copie locale de la liste active, téléchargée avant toute réinitialisation.
  const download = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), custom: !!state?.custom, entries: JSON.parse(saved) }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `archives-awards-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const reset = async () => {
    if (!(await confirm({ title: "Revenir aux archives d'origine ?", body: "Une copie JSON de la liste actuelle va être téléchargée, et elle restera aussi en sauvegarde sur le serveur (bouton « Rétablir »). Les corrections seront remplacées par la liste fournie dans le code.", confirmLabel: "Sauvegarder puis revenir à l'origine", danger: true }))) return;
    download();
    await put({ reset: true }, "Archives d'origine rétablies. L'ancienne liste est en sauvegarde.");
  };
  const restore = async () => {
    const b = state?.backup;
    if (!b) return;
    if (!(await confirm({ title: "Rétablir la sauvegarde ?", body: `Liste sauvegardée le ${new Date(b.savedAt).toLocaleString("fr-FR")} (${b.count} distinctions, ${b.custom ? "liste corrigée" : "liste d'origine"}). La liste actuelle deviendra à son tour la sauvegarde.`, confirmLabel: "Rétablir" }))) return;
    await put({ restore: true }, "Sauvegarde rétablie.");
  };

  return (
    <section className="am-panel aa-arch" aria-labelledby="aa-arch-title">
      <div className="aa-arch-head">
        <div>
          <h2 id="aa-arch-title">Archives officielles</h2>
          <p className="am-hint-text">
            Éditions passées telles que l&apos;organisation les a confirmées. Corrige ici un intitulé, un lauréat ou une œuvre : la liste enregistrée devient la seule source (fiches, Hall of Fame, vitrine, Creative Studio).
            {" "}{state?.custom ? <>Liste corrigée{state.updatedAt ? ` le ${new Date(state.updatedAt).toLocaleDateString("fr-FR")}` : ""}.</> : "Liste d'origine (fournie dans le code)."}
          </p>
        </div>
        <div className="aa-arch-actions">
          <button type="button" className="am-btn" disabled={busy} onClick={download}>Copie JSON</button>
          {state?.backup && <button type="button" className="am-btn" disabled={busy || ro || dirty} title={dirty ? "Enregistre ou annule tes modifications d'abord." : undefined} onClick={() => void restore()}>Rétablir la sauvegarde</button>}
          {state?.custom && <button type="button" className="am-btn" disabled={busy || ro} onClick={() => void reset()}><RotateCcw size={16} aria-hidden="true" /> Origine</button>}
          <button type="button" className="am-btn am-btn--gold" disabled={busy || ro || !dirty || check.errors.length > 0} onClick={() => void save()}><Save size={16} aria-hidden="true" /> {busy ? "Enregistrement…" : "Enregistrer"}</button>
        </div>
      </div>
      {state && !state.available && <p className="am-alert am-alert--info" role="note">La table <code>site_settings</code> n&apos;existe pas encore : les archives restent en lecture seule (liste du code) jusqu&apos;à sa migration.</p>}
      {state?.invalid.length ? <p className="am-alert am-alert--error" role="alert">La liste enregistrée est invalide et n&apos;est pas appliquée : {state.invalid[0]}</p> : null}
      {err && <p className="am-alert am-alert--error" role="alert">{err}</p>}
      {dirty && check.errors.length > 0 && <p className="am-alert am-alert--error" role="alert">À corriger avant d&apos;enregistrer : {check.errors[0]}</p>}

      <div className="aa-arch-bar">
        <div className="am-row" role="group" aria-label="Année">
          {years.map((y) => <button key={y} type="button" className="am-chip" aria-pressed={y === shownYear} onClick={() => { setYear(y); setOpen(null); }}>{y}</button>)}
        </div>
        <button type="button" className="am-btn" disabled={ro} onClick={add}><Plus size={16} aria-hidden="true" /> Ajouter en {shownYear}</button>
      </div>

      <ul className="am-rows aa-arch-list">
        {rows.map((e) => {
          const isOpen = open === e.id;
          const who = e.laureates?.map((l) => l.name).join(", ") || e.works?.map((w) => w.title).join(", ") || e.moment || "";
          return (
            <li key={e.id} className={`aa-arch-item${isOpen ? " is-open" : ""}`}>
              <button type="button" className="aa-arch-sum" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : e.id)}>
                <span className="aa-arch-fam" data-g={e.group}>{ARCHIVE_GROUP_LABEL[e.group]}</span>
                <strong>{e.category}</strong>
                <span className="aa-arch-who">{who}</span>
              </button>
              {isOpen && (
                <div className="aa-arch-form">
                  <label className="am-field"><span>Intitulé</span><input className="am-input" value={e.category} maxLength={80} disabled={ro} onChange={(x) => patch(e.id, { category: x.target.value })} /></label>
                  <label className="am-field aa-arch-year"><span>Année</span><input className="am-input" type="number" min={2015} max={2100} value={e.year} disabled={ro} onChange={(x) => patch(e.id, { year: Number(x.target.value) })} /></label>
                  <label className="am-field"><span>Famille</span>
                    <select className="am-input" value={e.group} disabled={ro} onChange={(x) => patch(e.id, { group: x.target.value as ArchiveGroup })}>{ARCHIVE_GROUPS.map((g) => <option key={g} value={g}>{ARCHIVE_GROUP_LABEL[g]}</option>)}</select>
                  </label>
                  <label className="am-field"><span>Type</span>
                    <select className="am-input" value={e.kind} disabled={ro} onChange={(x) => patch(e.id, { kind: x.target.value as ArchiveKind })}>{ARCHIVE_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select>
                  </label>

                  {e.kind !== "oeuvre" && e.kind !== "moment" && (
                    <fieldset className="aa-arch-sub">
                      <legend>Lauréats</legend>
                      {(e.laureates ?? []).map((l, k) => (
                        <div key={k} className="aa-arch-line">
                          <select className="am-input" aria-label={`Fiche du lauréat ${k + 1}`} value={l.id ?? 0} disabled={ro} onChange={(x) => {
                            const id = Number(x.target.value); const m = sorted.find((y) => y.id === id);
                            const next = [...(e.laureates ?? [])]; next[k] = id && m ? { id, name: m.name } : { name: l.name };
                            patch(e.id, { laureates: next });
                          }}>
                            <option value={0}>Sans fiche publique</option>
                            {sorted.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                          </select>
                          <input className="am-input" aria-label={`Nom affiché du lauréat ${k + 1}`} value={l.name} maxLength={60} disabled={ro} onChange={(x) => { const next = [...(e.laureates ?? [])]; next[k] = { ...l, name: x.target.value }; patch(e.id, { laureates: next }); }} />
                          <button type="button" className="am-btn am-btn--icon" aria-label={`Retirer le lauréat ${k + 1}`} disabled={ro} onClick={() => patch(e.id, { laureates: (e.laureates ?? []).filter((_, i) => i !== k) })}><Trash2 size={16} aria-hidden="true" /></button>
                        </div>
                      ))}
                      <button type="button" className="am-btn am-btn--sm" disabled={ro} onClick={() => patch(e.id, { laureates: [...(e.laureates ?? []), { name: "" }] })}><Plus size={14} aria-hidden="true" /> Lauréat</button>
                    </fieldset>
                  )}
                  {e.kind === "oeuvre" && (
                    <fieldset className="aa-arch-sub">
                      <legend>Œuvres</legend>
                      {(e.works ?? []).map((w, k) => (
                        <div key={k} className="aa-arch-line">
                          <select className="am-input" aria-label={`Type de l'œuvre ${k + 1}`} value={w.type} disabled={ro} onChange={(x) => { const next = [...(e.works ?? [])]; next[k] = { ...w, type: x.target.value as ArchiveWork["type"] }; patch(e.id, { works: next }); }}>{WORK_TYPES.map((t) => <option key={t} value={t}>{WORK_LABEL[t]}</option>)}</select>
                          <input className="am-input" aria-label={`Titre de l'œuvre ${k + 1}`} value={w.title} maxLength={80} disabled={ro} onChange={(x) => { const next = [...(e.works ?? [])]; next[k] = { ...w, title: x.target.value }; patch(e.id, { works: next }); }} />
                          <button type="button" className="am-btn am-btn--icon" aria-label={`Retirer l'œuvre ${k + 1}`} disabled={ro} onClick={() => patch(e.id, { works: (e.works ?? []).filter((_, i) => i !== k) })}><Trash2 size={16} aria-hidden="true" /></button>
                        </div>
                      ))}
                      <button type="button" className="am-btn am-btn--sm" disabled={ro} onClick={() => patch(e.id, { works: [...(e.works ?? []), { title: "", type: "anime" }] })}><Plus size={14} aria-hidden="true" /> Œuvre</button>
                    </fieldset>
                  )}
                  {e.kind === "moment" && <label className="am-field aa-arch-wide"><span>Mot ou moment récompensé</span><input className="am-input" value={e.moment ?? ""} maxLength={120} disabled={ro} onChange={(x) => patch(e.id, { moment: x.target.value })} /></label>}
                  <label className="am-field aa-arch-wide"><span>Précision (facultative)</span><input className="am-input" value={e.note ?? ""} maxLength={160} disabled={ro} placeholder="Ex. : Avec son talkie-walkie" onChange={(x) => patch(e.id, { note: x.target.value || undefined })} /></label>
                  <div className="aa-arch-foot">
                    <small>Identifiant : {e.id}{e.id.endsWith("nouvelle") || /-nouvelle-\d+$/.test(e.id) ? <> (<button type="button" className="aa-link" disabled={ro} onClick={() => { const id = `${e.year}-${slug(e.category)}`; if (!list.some((x) => x.id === id)) { patch(e.id, { id }); setOpen(id); } }}>tirer de l&apos;intitulé</button>)</> : null}</small>
                    <button type="button" className="am-btn am-btn--danger" disabled={ro} onClick={() => void remove(e)}><Trash2 size={16} aria-hidden="true" /> Retirer</button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
        {!rows.length && <li className="am-hint-text">Aucune distinction archivée pour {shownYear}.</li>}
      </ul>
    </section>
  );
}
