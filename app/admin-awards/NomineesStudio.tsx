"use client";
/* eslint-disable @next/next/no-img-element */
import { useMemo, useRef, useState } from "react";
import type { Member } from "../../data/members";
import type { Category, Nominee, NomineeKind } from "../../lib/awards/types";
import { api, adminOp } from "./api";

type Pending = Pick<Nominee, "kind" | "memberIds" | "title" | "subtitle" | "imageUrl" | "linkUrl" | "description">;
type Work = { key: string; title: string; cover: string | null; subtitle: string };
type Props = { category: Category; nominees: Nominee[]; members: Member[]; run: (fn: () => Promise<unknown>, ok?: string) => Promise<boolean> };

const normalized = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const nomineeKey = (n: Pick<Nominee, "kind" | "memberIds" | "title">) =>
  n.kind + ":" + (n.memberIds.length ? [...n.memberIds].sort((a,b) => a-b).join(",") : normalized(n.title));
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

export default function NomineesStudio({ category, nominees, members, run }: Props) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [groupTitle, setGroupTitle] = useState("");
  const [queue, setQueue] = useState<Pending[]>([]);
  const [batchMode, setBatchMode] = useState(false);
  const [workKind, setWorkKind] = useState<"ANIME"|"MANGA">(/manga/i.test(category.title) ? "MANGA" : "ANIME");
  const [workQuery, setWorkQuery] = useState("");
  const [works, setWorks] = useState<Work[]>([]);
  const [searching, setSearching] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualCover, setManualCover] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const saving = useRef(false);
  const candidate = category.config.candidate;
  const collective = candidate === "duo" || candidate === "couple" || candidate === "groupe";
  const mode = candidate === "oeuvre" ? "works" : candidate === "expression" ? "text" : "members";
  const groupMin = candidate === "groupe" ? category.config.groupMin : 2;
  const groupMax = candidate === "groupe" ? Math.min(12, category.config.groupMax) : 2;
  const existing = useMemo(() => new Set(nominees.map(nomineeKey)), [nominees]);
  const memberById = useMemo(() => new Map(members.map(m => [m.id,m])), [members]);
  const visible = members.filter(m => normalized(m.name).includes(normalized(query)));
  const available = Math.max(0, 40 - nominees.length);
  const enqueue = (items: Pending[]) => {
    if (saving.current) return;
    const used = new Set([...existing, ...queue.map(nomineeKey)]);
    const next: Pending[] = [];
    for (const item of items) {
      const k = nomineeKey(item);
      if (item.title && !used.has(k) && queue.length + next.length < available) { used.add(k); next.push(item); }
    }
    if (!next.length) {
      setMessage("Déjà nommé, déjà sélectionné, ou limite atteinte.");
      return;
    }
    setQueue(old => [...old, ...next]);
    if (batchMode) {
      setMessage(next.length + " candidature(s) à enregistrer.");
    } else {
      void save(next);
    }
  };
  const toggle = (id: number) => {
    if (!collective) {
      const m = memberById.get(id);
      if (!m) return;
      const item = empty("member", m.name, [id], m.rank);
      const key = nomineeKey(item);
      if (existing.has(key)) return;
      if (queue.some(n => nomineeKey(n) === key)) setQueue(old => old.filter(n => nomineeKey(n) !== key));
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
  const save = async (items: Pending[] = queue) => {
    if (saving.current || !items.length) return;
    saving.current = true;
    setBusy(true);
    setMessage("Enregistrement dans Supabase…");

    const done = new Set<string>();
    const errors: string[] = [];

    type AdminState = {
      demo?: boolean;
      edition?: { status: string };
      categories?: Category[];
      nominees?: Nominee[];
    };

    const endpoint = "/api/admin/awards?edition=" + category.editionId;

    try {
      const refreshed = await run(async () => {
        try {
          const state = await api<AdminState>(endpoint);

          if (state.demo) {
            throw new Error("Mode démonstration : aucune écriture en production.");
          }

          const live = state.categories?.find(c => c.id === category.id);

          if (
            !state.edition ||
            !["draft","announced","nominations"].includes(state.edition.status) ||
            !live ||
            !["draft","hidden","announced","nominations"].includes(live.status) ||
            live.config.honorary ||
            live.config.candidate !== candidate
          ) {
            throw new Error("Catégorie verrouillée ou modifiée. Actualise la page.");
          }

          const current = (state.nominees || []).filter(
            n => n.categoryId === category.id
          );

          const keys = new Map(current.map(n => [nomineeKey(n), n]));
          let count = current.length;

          for (const item of items) {
            const key = nomineeKey(item);
            const previous = keys.get(key);

            if (previous) {
              if (previous.withdrawn) {
                errors.push(item.title + " : candidature retirée.");
              } else {
                done.add(key);
              }
              continue;
            }

            if (count >= 40) {
              errors.push(item.title + " : limite de 40 nommés.");
              continue;
            }

            try {
              const saved = await adminOp("nominee.save", {
                categoryId: category.id,
                ...item,
                imageUrl: item.imageUrl || "",
                linkUrl: item.linkUrl || ""
              });
              if (!saved) {
                throw new Error("Aucune confirmation du serveur.");
              }
              count++;
            } catch (e) {
              errors.push(
                item.title + " : " +
                (e instanceof Error ? e.message : "Erreur serveur")
              );
            }
          }

          const check = await api<AdminState>(endpoint);
          const confirmed = new Set(
            (check.nominees || [])
              .filter(n => n.categoryId === category.id && !n.withdrawn)
              .map(nomineeKey)
          );

          for (const item of items) {
            const key = nomineeKey(item);
            if (confirmed.has(key)) done.add(key);
            else errors.push(item.title + " : absent de la base après vérification.");
          }
        } catch (e) {
          errors.push(e instanceof Error ? e.message : "Erreur serveur.");
          throw e;
        }
      });

      setQueue(old => old.filter(n => !done.has(nomineeKey(n))));

      setMessage([
        done.size ? done.size + " candidature(s) confirmée(s) en base." : "",
        errors.join(" / "),
        !refreshed ? "Actualise avant de réessayer." : "",
        "Les votes ne sont pas ouverts par cette opération."
      ].filter(Boolean).join(" "));

    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Échec de l'enregistrement.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  if (category.config.honorary || !["draft","hidden","announced","nominations"].includes(category.status) || ["free","yesno","choices","pair"].includes(category.kind)) return null;
  return (
    <section className="am-fieldset aa-bulk-studio">
      <h3>Studio des nominations</h3>
      <p className="am-help">Les candidatures sont enregistrées immédiatement par défaut.</p>
      <label className="am-field">
        <span>
          <input type="checkbox" checked={batchMode}
            disabled={busy}
            onChange={e => setBatchMode(e.target.checked)} />
          {" "}Sélectionner plusieurs candidats avant enregistrement
        </span>
      </label>
      <p className="am-help">
        {nominees.filter(n => !n.withdrawn).length} candidature(s) enregistrée(s).
      </p>
      <fieldset disabled={busy} className="aa-bulk-fields">
        {mode === "members" && <>
          <label className="am-field"><span>Rechercher dans l’annuaire</span><input className="am-input" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nom d’un membre" /></label>
          <p className="am-help">{collective ? selected.length + " membre(s) sur " + groupMax + " · compose une candidature collective à la fois" : (batchMode ? "Sélectionne les portraits, puis enregistre le lot." : "Clique sur un portrait pour enregistrer sa nomination.")}</p>
          <div className="aa-bulk-grid">
            {visible.map(m => {
              const nominated = existing.has(nomineeKey(empty("member",m.name,[m.id])));
              const active = collective ? selected.includes(m.id) : queue.some(n => n.kind === "member" && n.memberIds[0] === m.id);
              return <button key={m.id} type="button" className="aa-bulk-tile" aria-pressed={active} disabled={!collective && nominated} onClick={() => toggle(m.id)}>
                {m.animeChar || m.photo ? <img src={m.animeChar || m.photo} alt="" loading="lazy" /> : <div className="aa-bulk-empty">{m.name.slice(0,1)}</div>}
                <b>{m.name}</b><small>{!collective && nominated ? "Déjà nommé" : active ? "Sélectionné" : m.rank}</small>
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
        {mode !== "members" && <div className="aa-bulk-actions">
          <input className="am-input" aria-label="Titre manuel" value={manualTitle} onChange={e=>setManualTitle(e.target.value)} maxLength={100} placeholder={mode==="text"?"Expression exacte":"Titre manuel"} />
          {mode==="works" && <input className="am-input" aria-label="Adresse de la couverture" value={manualCover} onChange={e=>setManualCover(e.target.value)} placeholder="https://… (image facultative)" />}
          <button type="button" className="am-btn" onClick={addManual} disabled={!manualTitle.trim()}>Ajouter</button>
        </div>}
        <h4>Sélection à enregistrer ({queue.length}/{available})</h4>
        {queue.length ? <ul className="aa-bulk-queue">{queue.map(n=><li key={nomineeKey(n)}><span>{n.title}</span><button type="button" className="am-btn" aria-label={"Retirer "+n.title} onClick={()=>setQueue(old=>old.filter(x=>nomineeKey(x)!==nomineeKey(n)))}>Retirer</button></li>)}</ul> : <p className="am-help">Sélection vide.</p>}
        <button type="button" className="am-btn am-btn--gold" disabled={!queue.length || busy} onClick={()=>void save()}>{busy?"Enregistrement…":"Enregistrer "+queue.length+" candidature(s)"}</button>
      </fieldset>
      {message && <p role="status" className="am-help">{message}</p>}
    </section>
  );
}
