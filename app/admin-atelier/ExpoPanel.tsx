"use client";

// Exposition des Futilités : œuvres à l'affiche (trois au plus) et salles composées à la main.
// Les salles automatiques (portraits, duos, membres, bannières) se calculent sur les titres :
// on peut seulement les activer ou les désactiver ici.
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { getAdminHeaders } from "../../lib/admin-fetch";
import type { CuratedSalle, FutilitesConfig, Salle } from "../../lib/atelier-salles";
import { salleSlug } from "../../lib/atelier-salles";
import { EditorSheet, SaveStatus, norm, useUnsavedGuard, type SaveState } from "../admin-ui/ui";
import type { ConfirmOptions } from "../admin-ui/ui";
import "./expo.css";
import Image from "../components/GImage";

interface Work { filename: string; title: string; url?: string }
const EMPTY: FutilitesConfig = { affiche: [], salles: [], auto: true };

export default function ExpoPanel({ works, autoSalles, confirm, notify }: {
  works: Work[];
  autoSalles: Salle[];
  confirm: (o: ConfirmOptions) => Promise<boolean>;
  notify: (m: string) => void;
}) {
  const [config, setConfig] = useState<FutilitesConfig | null>(null);
  const [saved, setSaved] = useState<string>("");
  const [available, setAvailable] = useState(true);
  const [state, setState] = useState<SaveState>({ kind: "idle" });
  const [picker, setPicker] = useState<{ kind: "affiche" } | { kind: "salle"; index: number | null } | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/futilites", { headers: getAdminHeaders() })
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || `erreur ${r.status}`); return d; })
      .then((d) => { if (!alive) return; const c = d.config ?? EMPTY; setConfig(c); setSaved(JSON.stringify(c)); setAvailable(d.available !== false); })
      .catch((e) => { if (alive) { setConfig(EMPTY); setSaved(JSON.stringify(EMPTY)); setState({ kind: "error", message: e instanceof Error ? e.message : "lecture impossible" }); } });
    return () => { alive = false; };
  }, []);

  const dirty = !!config && JSON.stringify(config) !== saved;
  useUnsavedGuard(dirty, confirm);
  const byKey = useMemo(() => new Map(works.map((w) => [w.filename, w])), [works]);
  const shownState: SaveState = dirty && state.kind !== "saving" && state.kind !== "error" ? { kind: "dirty" } : state;

  async function save() {
    if (!config) return;
    setState({ kind: "saving" });
    try {
      const res = await fetch("/api/admin/futilites", { method: "PUT", headers: getAdminHeaders(), body: JSON.stringify({ config }) });
      const d = await res.json().catch(() => null);
      if (!res.ok) throw new Error(d?.error || `erreur ${res.status}`);
      setConfig(d.config); setSaved(JSON.stringify(d.config));
      setState({ kind: "saved", at: Date.now() });
      notify("Exposition enregistrée");
    } catch (e) { setState({ kind: "error", message: e instanceof Error ? e.message : "erreur réseau" }); }
  }

  if (!config) return <section className="am-panel" aria-busy="true"><h2>Exposition</h2><p className="am-intro">Chargement…</p></section>;
  const update = (patch: Partial<FutilitesConfig>) => setConfig({ ...config, ...patch });
  const move = (i: number, d: -1 | 1) => { const s = [...config.salles]; const j = i + d; if (j < 0 || j >= s.length) return; [s[i], s[j]] = [s[j], s[i]]; update({ salles: s }); };
  const removeSalle = async (i: number) => {
    const s = config.salles[i];
    if (!(await confirm({ title: `Retirer la salle « ${s.title} » ?`, body: "Les œuvres restent dans la galerie ; seule la salle disparaît de l'exposition (après enregistrement).", confirmLabel: "Retirer la salle", danger: true }))) return;
    update({ salles: config.salles.filter((_, k) => k !== i) });
  };

  return (
    <section id="exposition" className="am-panel ex-expo" aria-labelledby="ex-expo-t">
      <div className="ex-expo-head">
        <h2 id="ex-expo-t">Exposition</h2>
        <SaveStatus state={shownState} />
        <button type="button" className="am-btn am-btn--gold" disabled={!dirty || state.kind === "saving" || !available} onClick={save}>Enregistrer l&apos;exposition</button>
      </div>
      {!available && (
        <p className="am-alert am-alert--info">La table des réglages n&apos;existe pas encore : la page publique utilise l&apos;affiche du jour et les salles automatiques. Lance la migration <code>2026-12-11_site_settings.sql</code> pour composer l&apos;exposition.</p>
      )}

      <fieldset className="am-fieldset">
        <legend>À l&apos;affiche</legend>
        <p className="am-intro">Trois œuvres au plus, en tête de la page. Les places libres sont tirées au sort chaque jour.</p>
        <div className="ex-slots">
          {[0, 1, 2].map((i) => {
            const k = config.affiche[i]; const w = k ? byKey.get(k) : null;
            return (
              <div key={i} className={`ex-slot${i === 0 ? " is-main" : ""}`}>
                {w?.url ? <Image src={w.url} alt="" width={300} height={375} sizes="200px" /> : <span className="ex-slot-empty">{i === 0 ? "Grande œuvre" : "Voisine"} : tirage du jour</span>}
                <p>{w ? w.title : k ? "Œuvre retirée" : `Place ${i + 1}`}</p>
                {k && <button type="button" className="am-btn am-btn--sm" onClick={() => update({ affiche: config.affiche.filter((x) => x !== k) })}>Libérer</button>}
              </div>
            );
          })}
        </div>
        <button type="button" className="am-btn" onClick={() => setPicker({ kind: "affiche" })}><Star size={15} aria-hidden="true" /> Choisir les œuvres à l&apos;affiche</button>
      </fieldset>

      <fieldset className="am-fieldset">
        <legend>Salles composées</legend>
        <p className="am-intro">Elles passent avant les salles automatiques, dans cet ordre.</p>
        {config.salles.length === 0 && <p className="am-intro">Aucune salle composée pour l&apos;instant.</p>}
        <ol className="ex-salles">
          {config.salles.map((s, i) => (
            <li key={s.id}>
              <span className="ex-salle-thumbs" aria-hidden="true">
                {s.keys.slice(0, 3).map((k) => { const w = byKey.get(k); return w?.url ? <Image key={k} src={w.url} alt="" width={80} height={100} sizes="40px" /> : null; })}
              </span>
              <span className="ex-salle-t"><strong>{s.title}</strong><small>{s.keys.length} œuvre{s.keys.length > 1 ? "s" : ""}</small></span>
              <span className="am-row-actions">
                <button type="button" className="am-btn am-btn--sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Monter ${s.title}`}><ArrowUp size={15} aria-hidden="true" /></button>
                <button type="button" className="am-btn am-btn--sm" onClick={() => move(i, 1)} disabled={i === config.salles.length - 1} aria-label={`Descendre ${s.title}`}><ArrowDown size={15} aria-hidden="true" /></button>
                <button type="button" className="am-btn am-btn--sm" onClick={() => setPicker({ kind: "salle", index: i })}><Pencil size={15} aria-hidden="true" /> Modifier</button>
                <button type="button" className="am-btn am-btn--sm am-btn--danger" onClick={() => void removeSalle(i)} aria-label={`Retirer ${s.title}`}><Trash2 size={15} aria-hidden="true" /></button>
              </span>
            </li>
          ))}
        </ol>
        <button type="button" className="am-btn" onClick={() => setPicker({ kind: "salle", index: null })} disabled={config.salles.length >= 12}><Plus size={15} aria-hidden="true" /> Nouvelle salle</button>
      </fieldset>

      <fieldset className="am-fieldset">
        <legend>Salles automatiques</legend>
        <label className="ex-check">
          <input type="checkbox" checked={config.auto} onChange={(e) => update({ auto: e.target.checked })} />
          <span>Afficher les salles déduites des titres (portraits, duos, un membre présent dans au moins quatre titres, bannières de guilde)</span>
        </label>
        {autoSalles.length > 0 && (
          <p className="am-intro">Actuellement : {autoSalles.map((s) => `${s.title} (${s.keys.length})`).join(", ")}.</p>
        )}
      </fieldset>

      {picker && (
        <PickerSheet
          works={works}
          confirm={confirm}
          mode={picker.kind}
          initial={picker.kind === "affiche" ? { id: "", title: "", intro: "", keys: config.affiche } : picker.index !== null ? config.salles[picker.index] : { id: "", title: "", intro: "", keys: [] }}
          onClose={() => setPicker(null)}
          onDone={(s) => {
            if (picker.kind === "affiche") update({ affiche: s.keys.slice(0, 3) });
            else {
              const list = [...config.salles];
              const id = s.id || salleSlug(s.title) || `salle-${list.length + 1}`;
              const next = { ...s, id };
              if (picker.index === null) list.push(next); else list[picker.index] = next;
              update({ salles: list });
            }
            setPicker(null);
          }}
        />
      )}
    </section>
  );
}

function PickerSheet({ works, mode, initial, onClose, onDone, confirm }: {
  works: Work[]; mode: "affiche" | "salle"; initial: CuratedSalle;
  onClose: () => void; onDone: (s: CuratedSalle) => void; confirm: (o: ConfirmOptions) => Promise<boolean>;
}) {
  const [s, setS] = useState<CuratedSalle>(initial);
  const [q, setQ] = useState("");
  const max = mode === "affiche" ? 3 : 80;
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);
  const list = works.filter((w) => !q || norm(`${w.title} ${w.filename}`).includes(norm(q)));
  const toggle = (k: string) => setS((x) => ({ ...x, keys: x.keys.includes(k) ? x.keys.filter((y) => y !== k) : x.keys.length >= max ? x.keys : [...x.keys, k] }));
  const valid = mode === "affiche" || (s.title.trim().length > 0 && s.keys.length > 0);
  return (
    <EditorSheet
      kicker={mode === "affiche" ? "Exposition" : "Salle composée"}
      title={mode === "affiche" ? "Œuvres à l'affiche" : initial.title || "Nouvelle salle"}
      dirty={dirty}
      confirm={confirm}
      onClose={onClose}
      footer={<>
        <span className="am-intro">{s.keys.length} / {max} choisie{s.keys.length > 1 ? "s" : ""}</span>
        <button type="button" className="am-btn am-btn--gold" disabled={!valid} onClick={() => onDone({ ...s, title: s.title.trim(), intro: s.intro.trim() })}><Check size={15} aria-hidden="true" /> Valider</button>
      </>}
    >
      {mode === "salle" && (
        <div className="am-grid">
          <label className="am-field"><span>Titre de la salle</span><input className="am-input" value={s.title} maxLength={60} onChange={(e) => setS({ ...s, title: e.target.value })} placeholder="Ex. : Les fêtes de la Guilde" /></label>
          <label className="am-field"><span>Texte d&apos;accueil (facultatif)</span><textarea className="am-input" rows={2} maxLength={280} value={s.intro} onChange={(e) => setS({ ...s, intro: e.target.value })} /></label>
        </div>
      )}
      <label className="am-field"><span>Rechercher une œuvre</span><input className="am-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Titre ou fichier" /></label>
      <p className="am-intro">Touche une œuvre pour l&apos;ajouter ; l&apos;ordre de sélection est l&apos;ordre d&apos;accrochage.</p>
      <ul className="ex-pick">
        {list.map((w) => {
          const n = s.keys.indexOf(w.filename);
          return (
            <li key={w.filename}>
              <button type="button" aria-pressed={n >= 0} onClick={() => toggle(w.filename)}>
                {w.url ? <Image src={w.url} alt="" width={200} height={250} sizes="120px" /> : <span />}
                <span className="ex-pick-t">{w.title}</span>
                {n >= 0 && <b className="ex-pick-n">{n + 1}</b>}
              </button>
            </li>
          );
        })}
      </ul>
    </EditorSheet>
  );
}
