"use client";
/* eslint-disable @next/next/no-img-element */
// Choix des ambassadeurs des rubriques (accueil). Une rubrique sans choix n'a pas d'ambassadeur.
import { useEffect, useMemo, useState } from "react";
import { Save } from "lucide-react";
import type { Member } from "../../data/members";
import { getAdminHeaders } from "../../lib/admin-fetch";
import { AMBASSADOR_SECTIONS, MAX_LINE, parseAmbassadors, type Ambassador } from "../../lib/home/ambassadors";
import { hasJapanese } from "../../lib/member-extras";
import { navEntry, type PageId } from "../config/nav";

type Draft = Record<string, { memberId: number; line: string }>;
const toDraft = (list: Ambassador[]): Draft => Object.fromEntries(list.map((a) => [a.section, { memberId: a.memberId, line: a.line ?? "" }]));

export default function AmbassadorsPanel({ members, toast }: { members: Member[]; toast: (msg: string, kind?: "ok" | "error") => void }) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [saved, setSaved] = useState<string>("{}");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/home-ambassadors", { cache: "no-store", headers: getAdminHeaders() })
      .then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`); return d; })
      .then((d) => { const dr = toDraft(parseAmbassadors(d)); setDraft(dr); setSaved(JSON.stringify(dr)); setAvailable(!!d.available); })
      .catch((e) => { setErr(e instanceof Error ? e.message : "Erreur"); setAvailable(false); });
  }, []);

  const sorted = useMemo(() => [...members].filter((m) => m.animeChar).sort((a, b) => a.name.localeCompare(b.name, "fr")), [members]);
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const dirty = JSON.stringify(draft) !== saved;
  const set = (sec: PageId, patch: Partial<{ memberId: number; line: string }>) => setDraft((d) => {
    const cur = { ...{ memberId: 0, line: "" }, ...d[sec], ...patch };
    const next = { ...d };
    if (!cur.memberId) delete next[sec]; else next[sec] = cur;
    return next;
  });
  const badLine = Object.values(draft).some((v) => hasJapanese(v.line));

  async function save() {
    setBusy(true); setErr(null);
    const list = Object.entries(draft).map(([section, v]) => ({ section, memberId: v.memberId, ...(v.line.trim() ? { line: v.line.trim() } : {}) }));
    try {
      const r = await fetch("/api/admin/home-ambassadors", { method: "PUT", cache: "no-store", headers: getAdminHeaders(), body: JSON.stringify({ list }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || `Erreur ${r.status}`);
      const dr = toDraft(parseAmbassadors(d)); setDraft(dr); setSaved(JSON.stringify(dr));
      toast("Ambassadeurs enregistrés. L'accueil est à jour.", "ok");
    } catch (e) { setErr(e instanceof Error ? e.message : "Erreur"); } finally { setBusy(false); }
  }

  return (
    <section className="aa-block" aria-labelledby="aa-amb-title">
      <div className="aa-block-head">
        <h2 id="aa-amb-title">Ambassadeurs des rubriques</h2>
        <button type="button" className="am-btn am-btn--gold" disabled={!available || !dirty || busy || badLine} onClick={() => void save()}>
          <Save size={16} aria-hidden="true" /> {busy ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
      <p className="am-hint-text">Choisis le membre qui porte chaque rubrique sur l&apos;accueil. Sa case prend les couleurs de son thème personnel. Une rubrique laissée vide n&apos;apparaît pas : rien n&apos;est attribué automatiquement.</p>
      {available === false && !err && <p className="am-alert am-alert--info" role="note">La table <code>site_settings</code> n&apos;existe pas encore : lance sa migration pour enregistrer les ambassadeurs.</p>}
      {err && <p className="am-alert am-alert--error" role="alert">{err}</p>}
      <ul className="am-rows aa-amb">
        {AMBASSADOR_SECTIONS.map((sec) => {
          const v = draft[sec]; const m = v ? byId.get(v.memberId) : undefined; const nav = navEntry(sec);
          return (
            <li key={sec} className="am-row-item aa-amb-row">
              <div className="aa-amb-sec">
                {m?.animeChar ? <img className="aa-thumb" src={m.animeChar} alt="" loading="lazy" /> : <span className="aa-thumb aa-thumb--empty" aria-hidden="true" />}
                <span><strong>{nav.label}</strong><small>{nav.jp}</small></span>
              </div>
              <label className="am-field"><span>Ambassadeur</span>
                <select className="am-input" value={v?.memberId ?? 0} disabled={!available} onChange={(e) => set(sec, { memberId: Number(e.target.value) })}>
                  <option value={0}>Aucun</option>
                  {sorted.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.rank}</option>)}
                </select>
              </label>
              <label className="am-field"><span>Phrase (facultative)</span>
                <input className="am-input" value={v?.line ?? ""} maxLength={MAX_LINE} disabled={!available || !v} onChange={(e) => set(sec, { line: e.target.value })} placeholder="Ex. : Il connaît chaque générique par cœur." />
                {v && hasJapanese(v.line) && <small className="aa-amb-warn" role="alert">Rōmaji uniquement : retire l&apos;écriture japonaise.</small>}
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
