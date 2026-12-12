"use client";
/* eslint-disable @next/next/no-img-element */

// Accueil et événements : ce qui occupe la première place de l'accueil (dates, textes, visuel,
// boutons) et la programmation de l'Otaku mis à l'honneur. Aperçu en direct, identique au site.
import { VisualField } from "../admin-ui/VisualField";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarPlus, Copy, ExternalLink, Pencil, Plus, Save, Star, Trash2 } from "lucide-react";
import AdminShell from "../admin-ui/AdminShell";
import { EditorSheet, useConfirm, useToast } from "../admin-ui/ui";
import { getAdminHeaders } from "../../lib/admin-fetch";
import { fetchMembers } from "../utils/dataAdapter";
import type { Member } from "../../data/members";
import { eventState, parisDay, spotlightFor, type HomeButton, type HomeEvent, type SpotlightPlan } from "../../lib/home/events";
import { toLocalInput, fromLocalInput } from "../admin-awards/api";
import { EventHero, SpotlightBlock } from "../components/home/HomeFeature";
import AmbassadorsPanel from "./AmbassadorsPanel";
import "./admin-accueil.css";

interface HomeData { available: boolean; events: HomeEvent[]; plans: SpotlightPlan[] }
type EventDraft = Omit<HomeEvent, "id" | "startsAt" | "endsAt"> & { id: number | null; startsAt: string; endsAt: string };
type PlanDraft = Omit<SpotlightPlan, "id"> & { id: number | null };

async function call<T>(method: "GET" | "POST", body?: unknown): Promise<T> {
  const r = await fetch("/api/admin/home", { method, cache: "no-store", ...(body ? { headers: getAdminHeaders(), body: JSON.stringify(body) } : {}) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
  return d as T;
}

const STATE_LABEL = { live: "En cours", scheduled: "Programmé", past: "Terminé", off: "Désactivé" } as const;
const fmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const fmtDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dayLabel = (s: string) => fmtDay.format(new Date(`${s}T00:00:00Z`));

function blankEvent(): EventDraft {
  const now = new Date(); now.setMinutes(0, 0, 0);
  const end = new Date(now); end.setDate(end.getDate() + 7);
  return { id: null, slug: "", kind: "custom", title: "", kicker: "", body: "", imageUrl: null, accent: "#d7332b", buttons: [], startsAt: toLocalInput(now.toISOString()), endsAt: toLocalInput(end.toISOString()), enabled: true, priority: 10, inNav: true };
}
const toDraft = (e: HomeEvent): EventDraft => ({ ...e, startsAt: toLocalInput(e.startsAt), endsAt: toLocalInput(e.endsAt) });
const toEvent = (d: EventDraft): HomeEvent => ({ ...d, startsAt: fromLocalInput(d.startsAt) ?? new Date().toISOString(), endsAt: fromLocalInput(d.endsAt) ?? new Date().toISOString() });

export default function AdminAccueilPage() {
  const [data, setData] = useState<HomeData | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [ev, setEv] = useState<EventDraft | null>(null);
  const [evDirty, setEvDirty] = useState(false);
  const [plan, setPlan] = useState<PlanDraft | null>(null);
  const [planDirty, setPlanDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, confirmUi] = useConfirm();
  const [toast, toastUi] = useToast();

  const load = useCallback(async () => {
    try { setData(await call<HomeData>("GET")); setLoadErr(null); } catch (e) { setLoadErr(e instanceof Error ? e.message : "Erreur de chargement"); }
  }, []);
  useEffect(() => { void load(); void fetchMembers().then(setMembers).catch(() => setMembers([])); }, [load]);

  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const today = parisDay();
  const current = useMemo(() => (members.length ? spotlightFor(today, members, data?.plans ?? []) : null), [members, data, today]);
  const now = Date.now();
  const events = data?.events ?? [];
  const live = events.filter((e) => eventState(e, now) === "live").sort((a, b) => b.priority - a.priority)[0] ?? null;
  const readOnly = data ? !data.available : true;

  const setE = (patch: Partial<EventDraft>) => { setEv((d) => (d ? { ...d, ...patch } : d)); setEvDirty(true); };
  const setP = (patch: Partial<PlanDraft>) => { setPlan((d) => (d ? { ...d, ...patch } : d)); setPlanDirty(true); };
  const setBtn = (i: number, patch: Partial<HomeButton>) => {
    if (!ev) return;
    const b = [...ev.buttons]; while (b.length <= i) b.push({ label: "", href: "" });
    b[i] = { ...b[i], ...patch }; setE({ buttons: b });
  };

  async function saveEvent() {
    if (!ev) return;
    setBusy(true); setErr(null);
    try {
      await call("POST", { op: "event.save", ...ev, startsAt: fromLocalInput(ev.startsAt), endsAt: fromLocalInput(ev.endsAt), buttons: ev.buttons.filter((b) => b.label || b.href) });
      toast("Événement enregistré. L'accueil est à jour.", "ok"); setEv(null); setEvDirty(false); await load();
    } catch (e) { setErr(e instanceof Error ? e.message : "Erreur"); } finally { setBusy(false); }
  }
  async function removeEvent(e: HomeEvent) {
    if (!e.id || !(await confirm({ title: "Supprimer cet événement ?", body: <><strong>{e.title}</strong> disparaîtra de l&apos;accueil et de la liste.</>, confirmLabel: "Supprimer", danger: true }))) return;
    try { await call("POST", { op: "event.delete", id: e.id }); toast("Événement supprimé.", "ok"); await load(); } catch (x) { toast(x instanceof Error ? x.message : "Erreur", "error"); }
  }
  async function toggleEvent(e: HomeEvent) {
    try { await call("POST", { op: "event.save", ...e, enabled: !e.enabled }); toast(e.enabled ? "Événement désactivé." : "Événement activé.", "ok"); await load(); } catch (x) { toast(x instanceof Error ? x.message : "Erreur", "error"); }
  }
  async function savePlan() {
    if (!plan) return;
    setBusy(true); setErr(null);
    try { await call("POST", { op: "plan.save", ...plan }); toast("Mise à l'honneur programmée.", "ok"); setPlan(null); setPlanDirty(false); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Erreur"); } finally { setBusy(false); }
  }
  async function removePlan(p: SpotlightPlan) {
    const m = byId.get(p.memberId);
    if (!(await confirm({ title: "Retirer cette programmation ?", body: <>La mise à l&apos;honneur de <strong>{m?.name ?? "ce membre"}</strong> du {dayLabel(p.startsOn)} au {dayLabel(p.endsOn)} sera retirée.</>, confirmLabel: "Retirer", danger: true }))) return;
    try { await call("POST", { op: "plan.delete", id: p.id }); toast("Programmation retirée.", "ok"); await load(); } catch (x) { toast(x instanceof Error ? x.message : "Erreur", "error"); }
  }

  const sortedMembers = useMemo(() => [...members].sort((a, b) => a.name.localeCompare(b.name, "fr")), [members]);
  const previewEvent = ev ? toEvent(ev) : null;
  const previewSpot = plan && byId.get(plan.memberId) ? { memberId: plan.memberId, startsOn: plan.startsOn, endsOn: plan.endsOn, reason: "programme" as const, headline: plan.headline, note: plan.note, week: 0, year: 0 } : null;

  return (
    <AdminShell
      section="accueil"
      title="Accueil et événements"
      intro="Choisis ce qui occupe la première place de l'accueil, avec ses dates, ses textes, son visuel et ses boutons. En dehors des dates, l'accueil habituel revient tout seul."
      actions={
        <>
          <button type="button" className="am-btn am-btn--gold" disabled={readOnly} onClick={() => { setErr(null); setEv(blankEvent()); setEvDirty(false); }}><Plus size={16} aria-hidden="true" /> Nouvel événement</button>
          <a className="am-btn" href="/" target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> Voir l&apos;accueil</a>
        </>
      }
    >
      {loadErr && <p className="am-alert am-alert--error" role="alert">{loadErr}</p>}
      {data && !data.available && (
        <div className="am-alert am-alert--info" role="note">
          Les tables de l&apos;accueil n&apos;existent pas encore : lance <code>scripts/migrations/2026-12-10_home_events.sql</code> dans Supabase pour pouvoir créer et modifier des événements.
          En attendant, l&apos;événement Awards 2026 intégré au site s&apos;affiche du 1er au 31 décembre, et l&apos;Otaku mis à l&apos;honneur est désigné automatiquement.
        </div>
      )}

      <section className="am-panel aa-now" aria-labelledby="aa-now-title">
        <h2 id="aa-now-title">En ce moment sur l&apos;accueil</h2>
        <div className="aa-now-grid">
          <div>
            <small>Première place</small>
            <b>{live ? live.title : "Accueil habituel"}</b>
            <span>{live ? `jusqu'au ${fmt.format(new Date(live.endsAt))}` : "Aucun événement en cours."}</span>
          </div>
          <div>
            <small>Otaku à l&apos;honneur</small>
            <b>{current ? byId.get(current.memberId)?.name ?? "…" : "…"}</b>
            <span>{current ? { programme: "Programmé par toi", anniversaire: "Anniversaire de la semaine", tirage: "Désigné automatiquement pour la semaine" }[current.reason] : "Chargement des membres…"}</span>
          </div>
        </div>
      </section>

      <section className="aa-block" aria-labelledby="aa-ev-title">
        <div className="aa-block-head"><h2 id="aa-ev-title">Événements à la une</h2></div>
        {!data ? <p className="am-loading" role="status">Chargement…</p> : (
          <ul className="am-rows">
            {events.map((e) => {
              const st = eventState(e, now);
              return (
                <li key={e.id ?? e.slug} className="am-row-item">
                  <div className="am-row-main aa-row">
                    <span className="aa-swatch" style={{ background: e.accent }} aria-hidden="true" />
                    <div>
                      <strong>{e.title}</strong>
                      <div className="am-row-tags">
                        <span className={`am-tag aa-st-${st}`}>{STATE_LABEL[st]}</span>
                        <span className="am-tag">{e.kind === "awards" ? "Awards" : "Événement"}</span>
                        <span className="am-tag">{fmt.format(new Date(e.startsAt))} → {fmt.format(new Date(e.endsAt))}</span>
                        {e.inNav && <span className="am-tag">Dans la navigation</span>}
                      </div>
                    </div>
                  </div>
                  {!readOnly && e.id && (
                    <div className="am-row-actions">
                      <button type="button" className="am-btn" onClick={() => { setErr(null); setEv(toDraft(e)); setEvDirty(false); }}><Pencil size={16} aria-hidden="true" /> Modifier</button>
                      <button type="button" className="am-btn" onClick={() => { setErr(null); setEv({ ...toDraft(e), id: null, slug: "", title: `${e.title} (copie)`, enabled: false }); setEvDirty(true); }}><Copy size={16} aria-hidden="true" /> Dupliquer</button>
                      <button type="button" className="am-btn" onClick={() => void toggleEvent(e)}>{e.enabled ? "Désactiver" : "Activer"}</button>
                      <button type="button" className="am-btn" onClick={() => void removeEvent(e)}><Trash2 size={16} aria-hidden="true" /> Supprimer</button>
                    </div>
                  )}
                </li>
              );
            })}
            {events.length === 0 && <li className="am-row-item"><p className="am-hint-text">Aucun événement : l&apos;accueil habituel s&apos;affiche.</p></li>}
          </ul>
        )}
      </section>

      <section className="aa-block" aria-labelledby="aa-sp-title">
        <div className="aa-block-head">
          <h2 id="aa-sp-title">Otaku mis à l&apos;honneur</h2>
          <button type="button" className="am-btn" disabled={readOnly || !members.length} onClick={() => { setErr(null); setPlan({ id: null, memberId: sortedMembers[0]?.id ?? 0, startsOn: today, endsOn: today, headline: "", note: "" }); setPlanDirty(false); }}><CalendarPlus size={16} aria-hidden="true" /> Programmer</button>
        </div>
        <p className="am-hint-text">Sans programmation, le site met à l&apos;honneur un membre dont c&apos;est l&apos;anniversaire dans la semaine, sinon un membre désigné pour la semaine. Une programmation passe toujours avant.</p>
        <ul className="am-rows">
          {(data?.plans ?? []).map((p) => {
            const m = byId.get(p.memberId);
            const st = p.endsOn < today ? "past" : p.startsOn > today ? "scheduled" : "live";
            return (
              <li key={p.id} className="am-row-item">
                <div className="am-row-main aa-row">
                  {m?.animeChar && <img className="aa-thumb" src={m.animeChar} alt="" loading="lazy" />}
                  <div>
                    <strong>{m?.name ?? `Membre ${p.memberId}`}</strong>{p.headline && <> · {p.headline}</>}
                    <div className="am-row-tags">
                      <span className={`am-tag aa-st-${st}`}>{STATE_LABEL[st]}</span>
                      <span className="am-tag">{dayLabel(p.startsOn)} → {dayLabel(p.endsOn)}</span>
                    </div>
                  </div>
                </div>
                <div className="am-row-actions">
                  <button type="button" className="am-btn" onClick={() => { setErr(null); setPlan({ ...p }); setPlanDirty(false); }}><Pencil size={16} aria-hidden="true" /> Modifier</button>
                  <button type="button" className="am-btn" onClick={() => void removePlan(p)}><Trash2 size={16} aria-hidden="true" /> Retirer</button>
                </div>
              </li>
            );
          })}
          {data && data.plans.length === 0 && <li className="am-row-item"><p className="am-hint-text">Aucune programmation : la désignation automatique s&apos;applique.</p></li>}
        </ul>
      </section>

      <AmbassadorsPanel members={members} toast={toast} />

      {ev && (
        <EditorSheet kicker={ev.id ? "Modifier l'événement" : "Nouvel événement"} title={ev.title || "Sans titre"} dirty={evDirty} onClose={() => { setEv(null); setEvDirty(false); }} confirm={confirm}
          footer={<><button type="button" className="am-btn am-btn--gold" disabled={busy || ev.title.trim().length < 2} onClick={() => void saveEvent()}><Save size={16} aria-hidden="true" /> {busy ? "Enregistrement…" : "Enregistrer"}</button></>}>
          <div className="aa-form">
            <div className="am-field">
              <span>Type</span>
              <div className="am-chips" role="group" aria-label="Type d'événement">
                <button type="button" className="am-chip" aria-pressed={ev.kind === "awards"} onClick={() => setE({ kind: "awards" })}>Awards (catégories, statut, tenant du titre)</button>
                <button type="button" className="am-chip" aria-pressed={ev.kind === "custom"} onClick={() => setE({ kind: "custom" })}>Événement libre</button>
              </div>
            </div>
            <label className="am-field"><span>Titre <b>*</b></span><input className="am-input" value={ev.title} maxLength={90} onChange={(e) => setE({ title: e.target.value })} placeholder="Ex. : Soirée quiz de Noël" /></label>
            <label className="am-field"><span>Surtitre</span><input className="am-input" value={ev.kicker} maxLength={80} onChange={(e) => setE({ kicker: e.target.value })} placeholder="Ex. : Ce samedi à 21 h" /></label>
            <label className="am-field"><span>Texte</span><textarea className="am-input" rows={3} value={ev.body} maxLength={600} onChange={(e) => setE({ body: e.target.value })} /></label>
            <div className="aa-two">
              <label className="am-field"><span>Début <b>*</b></span><input className="am-input" type="datetime-local" value={ev.startsAt} onChange={(e) => setE({ startsAt: e.target.value })} /></label>
              <label className="am-field"><span>Fin <b>*</b></span><input className="am-input" type="datetime-local" value={ev.endsAt} onChange={(e) => setE({ endsAt: e.target.value })} /></label>
            </div>
            <VisualField label="Visuel (facultatif)" value={ev.imageUrl ?? null} onChange={(v) => setE({ imageUrl: v })} uploadName={`evenement ${ev.slug || ev.title}`} maxLength={400} ratio="16 / 9" />
            <div className="aa-two">
              <label className="am-field"><span>Couleur</span><input type="color" className="am-color" value={ev.accent} onChange={(e) => setE({ accent: e.target.value })} /></label>
              <label className="am-field"><span>Priorité</span><input className="am-input" type="number" min={-1000} max={1000} value={ev.priority} onChange={(e) => setE({ priority: Number(e.target.value) || 0 })} /></label>
            </div>
            <fieldset className="am-fieldset aa-buttons">
              <legend>Boutons (jusqu&apos;à trois)</legend>
              {[0, 1, 2].map((i) => (
                <div key={i} className="aa-two">
                  <label className="am-field"><span>Texte {i + 1}</span><input className="am-input" value={ev.buttons[i]?.label ?? ""} maxLength={40} onChange={(e) => setBtn(i, { label: e.target.value })} /></label>
                  <label className="am-field"><span>Lien {i + 1}</span><input className="am-input" value={ev.buttons[i]?.href ?? ""} maxLength={400} onChange={(e) => setBtn(i, { href: e.target.value })} placeholder="/awards ou https://…" /></label>
                </div>
              ))}
            </fieldset>
            <label className="aa-check"><input type="checkbox" checked={ev.enabled} onChange={(e) => setE({ enabled: e.target.checked })} /> Activé</label>
            <label className="aa-check"><input type="checkbox" checked={ev.inNav} onChange={(e) => setE({ inNav: e.target.checked })} /> Mis en avant dans la navigation (ordinateur et téléphone)</label>
            {err && <p className="am-alert am-alert--error" role="alert">{err}</p>}
            {previewEvent && (
              <div className="aa-preview">
                <p className="am-kicker">Aperçu{ev.kind === "awards" ? " (simplifié : catégories et statut s'ajoutent sur le site)" : ""}</p>
                <div className="aa-preview-frame"><EventHero event={previewEvent} awards={null} /></div>
              </div>
            )}
          </div>
        </EditorSheet>
      )}

      {plan && (
        <EditorSheet kicker={plan.id ? "Modifier la mise à l'honneur" : "Programmer une mise à l'honneur"} title={byId.get(plan.memberId)?.name ?? "Membre"} dirty={planDirty} onClose={() => { setPlan(null); setPlanDirty(false); }} confirm={confirm}
          footer={<button type="button" className="am-btn am-btn--gold" disabled={busy} onClick={() => void savePlan()}><Star size={16} aria-hidden="true" /> {busy ? "Enregistrement…" : "Enregistrer"}</button>}>
          <div className="aa-form">
            <label className="am-field"><span>Membre <b>*</b></span>
              <select className="am-input" value={plan.memberId} onChange={(e) => setP({ memberId: Number(e.target.value) })}>
                {sortedMembers.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.rank}</option>)}
              </select>
            </label>
            <div className="aa-two">
              <label className="am-field"><span>Du <b>*</b></span><input className="am-input" type="date" value={plan.startsOn} onChange={(e) => setP({ startsOn: e.target.value, endsOn: plan.endsOn < e.target.value ? e.target.value : plan.endsOn })} /></label>
              <label className="am-field"><span>Au <b>*</b></span><input className="am-input" type="date" value={plan.endsOn} min={plan.startsOn} onChange={(e) => setP({ endsOn: e.target.value })} /></label>
            </div>
            <label className="am-field"><span>Titre (facultatif, remplace le nom en grand)</span><input className="am-input" value={plan.headline} maxLength={90} onChange={(e) => setP({ headline: e.target.value })} placeholder="Ex. : Le roi du quiz" /></label>
            <label className="am-field"><span>Mot de présentation (facultatif, remplace l&apos;extrait de la biographie)</span><textarea className="am-input" rows={3} value={plan.note} maxLength={400} onChange={(e) => setP({ note: e.target.value })} /></label>
            {err && <p className="am-alert am-alert--error" role="alert">{err}</p>}
            {previewSpot && byId.get(plan.memberId) && (
              <div className="aa-preview">
                <p className="am-kicker">Aperçu</p>
                <div className="aa-preview-frame gk-page tone-dark"><SpotlightBlock s={previewSpot} member={byId.get(plan.memberId)!} /></div>
              </div>
            )}
          </div>
        </EditorSheet>
      )}
      {confirmUi}
      {toastUi}
    </AdminShell>
  );
}
