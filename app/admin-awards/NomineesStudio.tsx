"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Member } from "../../data/members";
import type { Category, Nominee, NomineeKind } from "../../lib/awards/types";
import { api, adminOp } from "./api";
import VoiceNoteField, { type UploadedVoice } from "./VoiceNoteField";

type Pending = Pick<Nominee, "kind" | "memberIds" | "title" | "subtitle" | "imageUrl" | "linkUrl" | "description">;
type Work = { key: string; title: string; cover: string | null; subtitle: string };
type Props = { category: Category; nominees: Nominee[]; members: Member[]; run: (fn: () => Promise<unknown>, ok?: string) => Promise<boolean> };

const normalized = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const nomineeKey = (n: Pick<Nominee, "kind" | "memberIds" | "title" | "linkUrl">) =>
  n.kind + ":" + (n.kind === "music" && n.linkUrl?.startsWith("/api/awards/voice?") ? n.linkUrl : n.memberIds.length ? [...n.memberIds].sort((a,b) => a-b).join(",") : normalized(n.title));
const empty = (kind: NomineeKind, title: string, memberIds: number[] = [], subtitle = "", imageUrl: string | null = null): Pending =>
  ({ kind, title: title.trim().slice(0,100), memberIds, subtitle: subtitle.slice(0,120), imageUrl, linkUrl: null, description: "" });
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const str = (...v: unknown[]) => v.find((x): x is string => typeof x === "string" && !!x.trim()) || "";
function parseWorks(raw: unknown): Work[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((value, i) => {
    const x = record(value), t = record(x.title), c = record(x.cover), ci = record(x.coverImage);
    const title = str(x.title, x.name, t.romaji, t.english, x.titleRomaji, x.originalTitle);
    if (!title) return [];
    const cover = str(x.coverUrl, x.imageUrl, x.posterUrl, x.cover, x.poster, x.image, c.url, c.large, ci.extraLarge, ci.large);
    const safeCover = /^(https:\/\/|\/(?!\/))/.test(cover) ? cover : null;
    const year = typeof x.year === "number" || typeof x.year === "string" ? String(x.year) : "";
    return [{ key: String(x.source || "") + ":" + String(x.id ?? i), title, cover: safeCover, subtitle: year }];
  });
}


// AUTO_NOMINATION_QUEUE_V3

type QueueState = {
  pending: Pending[];
  confirmed: Nominee[];
  busy: boolean;
  error: string;
};

const EMPTY_QUEUE: QueueState = {
  pending: [],
  confirmed: [],
  busy: false,
  error: ""
};

type Job = {
  state: QueueState;
  listeners: Set<() => void>;
  timer?: ReturnType<typeof setTimeout>;
  refresh?: () => Promise<boolean>;
};

const jobs = new Map<number, Job>();

function getJob(id: number): Job {
  let job = jobs.get(id);
  if (!job) {
    job = {
      state: EMPTY_QUEUE,
      listeners: new Set()
    };
    jobs.set(id, job);
  }
  return job;
}

function protectPending(event: BeforeUnloadEvent) {
  if ([...jobs.values()].some(j => j.state.pending.length)) {
    event.preventDefault();
    event.returnValue = "";
  }
}

function updateJob(job: Job, patch: Partial<QueueState>) {
  job.state = { ...job.state, ...patch };
  job.listeners.forEach(notify => notify());

  if (typeof window !== "undefined") {
    window.removeEventListener("beforeunload", protectPending);
    if ([...jobs.values()].some(j => j.state.pending.length)) {
      window.addEventListener("beforeunload", protectPending);
    }
  }
}

function scheduleJob(id: number) {
  const job = getJob(id);

  if (
    job.timer ||
    job.state.busy ||
    job.state.error ||
    !job.state.pending.length
  ) return;

  job.timer = setTimeout(() => {
    job.timer = undefined;
    void flushJob(id);
  }, 350);
}

async function flushJob(id: number) {
  const job = getJob(id);

  if (
    job.state.busy ||
    job.state.error ||
    !job.state.pending.length
  ) return;

  const batch = job.state.pending.slice(0, 40);

  updateJob(job, { busy: true, error: "" });

  try {
    const result = await adminOp<{
      nominees: Nominee[];
      added: number;
      existing: number;
    }>("nominee.bulk", {
      categoryId: id,
      items: batch
    });

    const keys = new Set(result.nominees.map(nomineeKey));
    const confirmed = new Map(
      job.state.confirmed.map(n => [nomineeKey(n), n])
    );

    for (const n of result.nominees) {
      confirmed.set(nomineeKey(n), n);
    }

    const incomplete = batch.some(n => !keys.has(nomineeKey(n)));

    updateJob(job, {
      pending: job.state.pending.filter(
        n => !keys.has(nomineeKey(n))
      ),
      confirmed: [...confirmed.values()],
      error: incomplete
        ? "Certaines candidatures restent à confirmer."
        : ""
    });

  } catch (e) {
    updateJob(job, {
      error: e instanceof Error
        ? e.message
        : "Erreur de connexion."
    });
  } finally {
    updateJob(job, { busy: false });

    if (job.state.pending.length && !job.state.error) {
      scheduleJob(id);
    } else if (job.refresh) {
      void job.refresh().catch(() => {});
    }
  }
}

function useQueue(id: number) {
  const job = getJob(id);

  return useSyncExternalStore(
    listener => {
      job.listeners.add(listener);
      return () => { job.listeners.delete(listener); };
    },
    () => job.state,
    () => EMPTY_QUEUE
  );
}

export default function NomineesStudio({ category, nominees, members, run }: Props) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [groupTitle, setGroupTitle] = useState("");
  const queueState = useQueue(category.id);
  const queue = queueState.pending;
  const busy = queueState.busy;

  useEffect(() => {
    const job = getJob(category.id);
    const actual = new Set(nominees.map(nomineeKey));
    const remaining = job.state.confirmed.filter(
      n => !actual.has(nomineeKey(n))
    );

    if (remaining.length !== job.state.confirmed.length) {
      updateJob(job, { confirmed: remaining });
    }
  }, [category.id, nominees]);
  const [workKind, setWorkKind] = useState<"ANIME"|"MANGA">(/manga/i.test(category.title) ? "MANGA" : "ANIME");
  const [workQuery, setWorkQuery] = useState("");
  const [works, setWorks] = useState<Work[]>([]);
  const [searching, setSearching] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualCover, setManualCover] = useState("");
  const [message, setMessage] = useState("");
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [voiceMember, setVoiceMember] = useState("");
  const isVoice = /(?:notes?[-_\s]*vocales?|\bnv\b)/i.test(category.slug + " " + category.title);
  const candidate = category.config.candidate;
  const collective = candidate === "duo" || candidate === "couple" || candidate === "groupe";
  const mode = isVoice ? "voice" : candidate === "oeuvre" ? "works" : candidate === "expression" ? "text" : "members";
  const groupMin = candidate === "groupe" ? category.config.groupMin : 2;
  const groupMax = candidate === "groupe" ? Math.min(12, category.config.groupMax) : 2;
  const existing = useMemo(() => new Set([
      ...nominees.map(nomineeKey),
      ...queueState.confirmed.map(nomineeKey)
    ]), [nominees, queueState.confirmed]);
  const memberById = useMemo(() => new Map(members.map(m => [m.id,m])), [members]);
  const visible = members.filter(m => normalized(m.name).includes(normalized(query)));
  const available = Math.max(0, 40 - existing.size);
  const enqueue = (items: Pending[]) => {
    const job = getJob(category.id);

    job.refresh = () => run(async () => {});

    const saved = new Set([
      ...nominees.map(nomineeKey),
      ...job.state.confirmed.map(nomineeKey)
    ]);

    const used = new Set([
      ...saved,
      ...job.state.pending.map(nomineeKey)
    ]);

    const next: Pending[] = [];

    for (const item of items) {
      const k = nomineeKey(item);

      if (
        item.title &&
        !used.has(k) &&
        saved.size + job.state.pending.length + next.length < 40
      ) {
        used.add(k);
        next.push(item);
      }
    }

    if (!next.length) return;

    updateJob(job, {
      pending: [...job.state.pending, ...next]
    });

    setMessage("");
    scheduleJob(category.id);
  };
  const voiceItem = (title: string, linkUrl: string, duration = 0): Pending => {
    const member = memberById.get(Number(voiceMember));
    const seconds = Math.max(0, Math.round(duration));
    const timing = seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "";
    return {
      ...empty("music", title || "Note vocale", member ? [member.id] : [],
        [member?.name, timing].filter(Boolean).join(" · ")),
      linkUrl,
    };
  };
  const addVoice = () => {
    if (!voiceUrl || !manualTitle.trim()) return;
    enqueue([voiceItem(manualTitle, voiceUrl)]);
    setVoiceUrl(null);
    setManualTitle("");
  };
  const addMultiVoices = async (items: UploadedVoice[]) => {
    const job = getJob(category.id);
    if (existing.size + job.state.pending.length + items.length > 40) {
      throw new Error("La catégorie ne peut pas dépasser 40 nominations.");
    }
    enqueue(items.map(it => voiceItem(it.suggestedTitle || "Note vocale", it.linkUrl, it.duration)));
  };
  const toggle = (id: number) => {
    if (!collective) {
      const m = memberById.get(id);
      if (!m) return;
      const item = empty("member", m.name, [id], m.rank);
      const key = nomineeKey(item);
      if (existing.has(key)) return;
      if (queue.some(n => nomineeKey(n) === key)) return;
      else enqueue([item]);
      return;
    }
    setSelected(old => old.includes(id) ? old.filter(x => x !== id) : old.length < groupMax ? [...old,id] : old);
  };
  const addGroup = () => {
    if (selected.length < groupMin || selected.length > groupMax) return;
    const title = groupTitle.trim() || selected.map(id => memberById.get(id)?.name || "").filter(Boolean).join(" et ");
    enqueue([empty(candidate === "groupe" ? "group" : "duo", title, selected)]);
    setSelected([]); setGroupTitle("");
  };
  const search = async () => {
    if (!workQuery.trim() || searching) return;
    setSearching(true); setWorks([]); setMessage("");
    try {
      const response = await api<{ results: unknown }>("/api/works/search", { method: "POST", body: { q: workQuery.trim(), kind: workKind } });
      const result = parseWorks(response.results);
      setWorks(result);
      if (!result.length) setMessage("Aucun résultat exploitable. Tu peux saisir une œuvre manuellement.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Recherche indisponible."); }
    finally { setSearching(false); }
  };
  const addManual = () => {
    if (!manualTitle.trim()) return;
    const cover = manualCover.trim();
    if (cover && !/^(https:\/\/|\/(?!\/))/.test(cover)) { setMessage("Adresse d’image invalide : utilise HTTPS ou un chemin du site."); return; }
    enqueue([empty(mode === "text" ? "custom" : workKind === "ANIME" ? "anime" : "manga", manualTitle, [], "", cover || null)]);
    setManualTitle(""); setManualCover("");
  };
  if (category.config.honorary || !["draft", "hidden", "announced", "nominations", "open"].includes(category.status) || ["free","yesno","choices","pair"].includes(category.kind)) return null;
  return (
    <section className="am-fieldset aa-bulk-studio">
      <div className="aa-fast-header">
        <h3>Studio des nominations</h3>
        <span className="aa-auto-badge">Sauvegarde automatique</span>
      </div>

      <div className="aa-fast-stats" role="status">
        <div><strong>{existing.size}</strong><span>Enregistrés</span></div>
        <div><strong>{queue.length}</strong><span>En attente</span></div>
        <div><strong>40</strong><span>Maximum</span></div>
      </div>

      <p className="am-help">
        {busy
          ? "Enregistrement en cours. Continue ta sélection."
          : queue.length
            ? "Candidatures en attente."
            : "Clique sur les candidats pour les ajouter automatiquement."}
      </p>

      <fieldset className="aa-bulk-fields">
        {mode === "members" && <>
          <label className="am-field"><span>Rechercher dans l’annuaire</span><input className="am-input" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nom d’un membre" /></label>
          <p className="am-help">{collective ? selected.length + " membre(s) sur " + groupMax + " · compose une candidature collective à la fois" : "Clique librement sur les portraits."}</p>
          <div className="aa-bulk-grid">
            {visible.map(m => {
              const nominated = existing.has(nomineeKey(empty("member",m.name,[m.id])));
              const active = collective ? selected.includes(m.id) : queue.some(n => n.kind === "member" && n.memberIds[0] === m.id);
              return <button key={m.id} type="button" className="aa-bulk-tile" aria-pressed={active} disabled={!collective && (nominated || active)} data-saved={!collective && nominated} onClick={() => toggle(m.id)}>
                {m.animeChar || m.photo ? <img src={m.animeChar || m.photo} alt="" loading="lazy" /> : <div className="aa-bulk-empty">{m.name.slice(0,1)}</div>}
                <b>{m.name}</b><small>{!collective && nominated ? "✓ Enregistré" : active ? (collective ? "Sélectionné" : "En attente…") : m.rank}</small>
              </button>;
            })}
          </div>
          {!visible.length && <p className="am-help">Aucun membre trouvé.</p>}
          {collective && <div className="aa-bulk-actions"><input className="am-input" value={groupTitle} onChange={e=>setGroupTitle(e.target.value)} placeholder="Nom du duo / titre du drama (facultatif)" /><button type="button" className="am-btn" disabled={selected.length < groupMin || selected.length > groupMax} onClick={addGroup}>Ajouter ce groupe</button></div>}
        </>}
        {mode === "works" && <>
          <div className="aa-bulk-actions">
            <select className="am-input" aria-label="Type d’œuvre" disabled={searching} value={workKind} onChange={e=>{setWorkKind(e.target.value as "ANIME"|"MANGA");setWorks([]);}}>
              <option value="ANIME">Anime</option><option value="MANGA">Manga</option>
            </select>
            <input className="am-input" aria-label="Titre recherché" value={workQuery} onChange={e=>setWorkQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();void search();}}} placeholder="Titre de l’œuvre" />
            <button type="button" className="am-btn" disabled={searching || !workQuery.trim()} onClick={()=>void search()}>{searching ? "Recherche…" : "Rechercher"}</button>
          </div>
          <div className="aa-bulk-grid">
            {works.map(w=>{
              const item=empty(workKind==="ANIME"?"anime":"manga",w.title,[],w.subtitle,w.cover);
              const used=existing.has(nomineeKey(item)) || queue.some(n=>nomineeKey(n)===nomineeKey(item));
              return <button key={w.key} type="button" className="aa-bulk-tile" disabled={used} onClick={()=>enqueue([item])}>
                {w.cover ? <img src={w.cover} loading="lazy" alt="" /> : <div className="aa-bulk-empty">Sans affiche</div>}
                <b>{w.title}</b><small>{used ? "Déjà ajouté" : w.subtitle || "Ajouter"}</small>
              </button>;
            })}
          </div>
        </>}
        {mode === "voice" && (
          <div className="aa-voice-field">
            <label className="am-field">
              <span>Membre associé (facultatif)</span>
              <select className="am-input" value={voiceMember} onChange={e => setVoiceMember(e.target.value)}>
                <option value="">Aucun membre associé</option>
                {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
            <label className="am-field">
              <span>Titre de la note vocale</span>
              <input className="am-input" value={manualTitle} maxLength={100}
                onChange={e => setManualTitle(e.target.value)} />
            </label>
            <VoiceNoteField
              categoryId={category.id}
              value={voiceUrl}
              title={manualTitle}
              memberName={memberById.get(Number(voiceMember))?.name}
              onChange={(url, suggested) => {
                setVoiceUrl(url);
                if (suggested) setManualTitle(old => old.trim() ? old : suggested);
              }}
              onMultiUploaded={addMultiVoices}
            />
            <button type="button" className="am-btn am-btn--gold"
              onClick={addVoice}
              disabled={!voiceUrl || !manualTitle.trim() || existing.size + queue.length >= 40}>
              Ajouter la note vocale
            </button>
          </div>
        )}
        {(mode === "works" || mode === "text") && <div className="aa-bulk-actions">
          <input className="am-input" aria-label="Titre manuel" value={manualTitle} onChange={e=>setManualTitle(e.target.value)} maxLength={100} placeholder={mode==="text"?"Expression exacte":"Titre manuel"} />
          {mode==="works" && <input className="am-input" aria-label="Adresse de la couverture" value={manualCover} onChange={e=>setManualCover(e.target.value)} placeholder="https://… (image facultative)" />}
          <button type="button" className="am-btn" onClick={addManual} disabled={!manualTitle.trim()}>Ajouter</button>
        </div>}
        {queueState.error && (
          <div role="alert" className="aa-save-error">
            <p>{queueState.error}</p>
            <button type="button" className="am-btn" onClick={() => {
              const job = getJob(category.id);
              updateJob(job, { error: "" });
              scheduleJob(category.id);
            }}>Réessayer</button>

            <ul className="aa-bulk-queue">
              {queue.map(n => (
                <li key={nomineeKey(n)}>
                  {n.kind === "music" && n.linkUrl?.startsWith("/api/awards/voice") ? (
                    <div className="aa-voice-pending">
                      <label className="am-field">
                        <span>Titre de la nomination</span>
                        <input
                          className="am-input"
                          value={n.title}
                          maxLength={100}
                          disabled={busy}
                          onChange={ev => {
                            const job = getJob(category.id);
                            const title = ev.target.value;
                            updateJob(job, {
                              pending: job.state.pending.map(item =>
                                nomineeKey(item) === nomineeKey(n)
                                  ? { ...item, title }
                                  : item
                              )
                            });
                          }}
                        />
                      </label>
                      <audio controls preload="none" src={n.linkUrl} />
                      <small>Fichier importé — nomination à confirmer</small>
                    </div>
                  ) : <span>{n.title}</span>}
                  <button type="button" className="am-btn" onClick={() => {
                    const job = getJob(category.id);
                    if (job.state.busy) return;
                    updateJob(job, {
                      pending: job.state.pending.filter(
                        item => nomineeKey(item) !== nomineeKey(n)
                      )
                    });
                  }}>Retirer</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </fieldset>
      {message && <p role="status" className="am-help">{message}</p>}
    </section>
  );
}
