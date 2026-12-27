"use client";
import ProvisionalPosters from "./ProvisionalPosters";
// Résultats confidentiels : réservés au propriétaire. Le serveur exige la session admin ET une
// session propriétaire ouverte avec la phrase secrète AWARDS_OWNER_SECRET (2 h). Rien de ce
// panneau n'est chargé tant que le serveur n'a pas reconnu le propriétaire.
// Par prudence (partage d'écran), chaque décompte reste masqué jusqu'à un clic explicite.
import { useCallback, useEffect, useState } from "react";
import { Download, Eye, EyeOff, Lock, LogOut, Printer, Send, ShieldCheck, Trophy, Undo2, Video } from "lucide-react";
import type { Member } from "../../data/members";
import type { Category, Edition, Nominee } from "../../lib/awards/types";
import type { Tally } from "../../lib/awards/tally";
import type { ResultRow } from "../../lib/awards/store";
import { useConfirm } from "../admin-ui/ui";
import { podiumFromRows, podiumPlaces } from "../../lib/awards/podium";
import { ApiError, api, ownerOp } from "./api";
import OwnerPosters from "./OwnerPosters";

interface Results {
  edition: Edition;
  participation: { authorised: number; revoked: number; voted: number; complete: number; incomplete: number; ballots: number; categories: number; rate: number; timeline: { day: string; count: number }[] };
  categories: { category: Category; tally: Tally; digest: string; result: ResultRow | null; issues: string[] }[];
  nominees: Nominee[];
}

export default function OwnerPanel({ e, members, notify, confirm }: { e: Edition; members: Member[]; notify: (m: string, k?: "ok" | "error" | "info") => void; confirm: ReturnType<typeof useConfirm>[0] }) {
  const [state, setState] = useState<"checking" | "locked" | "open">("checking");
  const [data, setData] = useState<Results | null>(null);
  const [secret, setSecret] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [audit, setAudit] = useState<{ id: number; at: string; actor: string; action: string; target: string | null }[] | null>(null);

  const load = useCallback(async () => {
    try { setData(await api<Results>(`/api/admin/awards/owner?edition=${e.id}`)); setState("open"); }
    catch (x) { if (x instanceof ApiError && x.status === 403) { setState("locked"); setData(null); } else { setErr(x instanceof Error ? x.message : "Erreur"); setState("locked"); } }
  }, [e.id]);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);

  const login = async (ev: React.FormEvent) => {
    ev.preventDefault(); setErr(null);
    try { await ownerOp("login", { secret }); setSecret(""); await load(); }
    catch (x) { setErr(x instanceof Error ? x.message : "Erreur"); }
  };
  const logout = async () => { await ownerOp("logout", {}).catch(() => undefined); setData(null); setAudit(null); setState("locked"); };
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); notify(ok, "ok"); await load(); } catch (x) { notify(x instanceof Error ? x.message : "Erreur", "error"); }
  };

  if (state === "checking") return <p className="am-loading" role="status">Vérification de l&apos;accès propriétaire…</p>;
  if (state === "locked") {
    return (
      <form className="am-panel aa-owner-login" onSubmit={login}>
        <Lock size={22} aria-hidden="true" />
        <h2>Accès propriétaire</h2>
        <p className="am-help">Les résultats ne sont visibles que du propriétaire. La phrase secrète est distincte du mot de passe admin ; elle est définie dans les variables d&apos;environnement du serveur (AWARDS_OWNER_SECRET) et n&apos;est jamais enregistrée dans le navigateur.</p>
        <label className="am-field"><span>Phrase secrète</span><input className="am-input" type="password" autoComplete="off" value={secret} onChange={(ev) => setSecret(ev.target.value)} required /></label>
        {err && <p className="am-alert am-alert--error" role="alert">{err}</p>}
        <button className="am-btn am-btn--gold" disabled={!secret}>Ouvrir les résultats (2 h)</button>
      </form>
    );
  }
  if (!data) return null;
  const p = data.participation;
  const byId = new Map(members.map((m) => [m.id, m.name]));
  const max = Math.max(1, ...p.timeline.map((t) => t.count));
  return (
    <div className="aa-owner">
      <div className="am-row aa-owner-bar">
        <span className="aa-owner-badge"><ShieldCheck size={16} aria-hidden="true" /> Session propriétaire</span>
        <a className="am-btn" href={`/api/admin/awards/owner?edition=${e.id}&view=csv`}><Download size={16} aria-hidden="true" /> CSV</a>
        <button className="am-btn" onClick={() => { document.body.classList.add("aa-printing"); window.print(); document.body.classList.remove("aa-printing"); }}><Printer size={16} aria-hidden="true" /> PDF (impression)</button>
        <a className="am-btn" href={`/admin-awards/ceremonie?edition=${e.id}`} target="_blank" rel="noreferrer"><Video size={16} aria-hidden="true" /> Mode cérémonie</a>
        <button className="am-btn" onClick={async () => setAudit((await api<{ audit: typeof audit }>(`/api/admin/awards/owner?view=audit`)).audit)}>Journal</button>
        <button className="am-btn" onClick={logout}><LogOut size={16} aria-hidden="true" /> Fermer la session</button>
      </div>

      <section className="am-panel">
        <h2>Participation</h2>
        <div className="aa-kpis">
          <div><b>{p.authorised}</b><span>votants autorisés</span></div>
          <div><b>{p.voted}</b><span>ont voté</span></div>
          <div><b>{p.rate} %</b><span>participation</span></div>
          <div><b>{p.complete}</b><span>bulletins complets</span></div>
          <div><b>{p.incomplete}</b><span>incomplets</span></div>
          <div><b>{p.ballots}</b><span>bulletins en base</span></div>
        </div>
        {p.timeline.length > 0 && (
          <div className="aa-timeline" aria-label="Premiers votes par jour">
            {p.timeline.map((t) => <span key={t.day} title={`${t.day} : ${t.count}`}><i style={{ height: `${(t.count / max) * 100}%` }} /><small>{t.day.slice(5)}</small></span>)}
          </div>
        )}
        <p className="am-help">Participation = votants non révoqués ayant répondu à au moins une catégorie / votants autorisés. Un bulletin est complet quand il couvre toutes les catégories ouvertes ou closes ({p.categories}).</p>
      </section>

      <>
    <ProvisionalPosters snapshot={data} members={members} />
    <OwnerPosters editionId={e.id} notify={notify} />
  </>

      {data.categories.map((c) => <CategoryResult key={c.category.id} c={c} edition={data.edition} nominees={data.nominees.filter((n) => n.categoryId === c.category.id)} names={byId} act={act} confirm={confirm} />)}

      {audit && (
        <section className="am-panel">
          <h2>Journal d&apos;administration</h2>
          <p className="am-help">Actions horodatées. Aucun code ni aucun choix de vote n&apos;y figure.</p>
          <ul className="aa-audit">{audit.map((a) => <li key={a.id}><time>{new Date(a.at).toLocaleString("fr-FR")}</time><b>{a.actor}</b><span>{a.action}{a.target ? ` · ${a.target}` : ""}</span></li>)}</ul>
        </section>
      )}
    </div>
  );
}

function CategoryResult({ c, edition, nominees, names, act, confirm }: {
  c: Results["categories"][number]; edition: Edition; nominees: Nominee[]; names: Map<number, string>;
  act: (fn: () => Promise<unknown>, ok: string) => Promise<void>; confirm: ReturnType<typeof useConfirm>[0];
}) {
  const { category: cat, tally: t, result: r } = c;
  const [show, setShow] = useState(false);
  const [pick, setPick] = useState<string[]>(r?.winnerKeys ?? t.leaders);
  const [note, setNote] = useState(r?.tieNote ?? "");
  const [title, setTitle] = useState(r?.palmaresTitle ?? `${cat.title} ${edition.year}`);
  const [mention, setMention] = useState(r?.mention ?? "");
  const [message, setMessage] = useState(r?.message ?? "");
  const [pct, setPct] = useState(r?.showPercent ?? false);
  const [withPodium, setWithPodium] = useState(r ? r.podiumKeys.length > 0 : true);
  const labelOf = (k: string) => t.rows.find((x) => x.key === k)?.label ?? k;
  const podiumText = (keys: string[]) => podiumPlaces(keys).map((p) => `${p.place}e : ${p.keys.map(labelOf).join(" et ")}`).join(" · ");
  const preview = cat.kind === "free" ? "" : podiumText(podiumFromRows(t.rows, pick));
  const follows = pick.length === t.leaders.length && pick.every((k) => t.leaders.includes(k));
  const closed = ["closed", "results", "archived"].includes(edition.status) && cat.status !== "open";
  const withdrawn = nominees.filter((n) => n.withdrawn);

  return (
    <section className="am-panel aa-result">
      <header>
        <div>
          <h2>{cat.title}</h2>
          <small>{r ? (r.publishedAt ? `Publié le ${new Date(r.publishedAt).toLocaleString("fr-FR")}` : `Validé le ${new Date(r.validatedAt).toLocaleString("fr-FR")}, non publié`) : "Non validé"}{r?.palmaresSynced.length ? ` · palmarès inscrit (${r.palmaresSynced.length})` : ""}</small>
        </div>
        <button className="am-btn" aria-pressed={show} onClick={() => setShow(!show)}>{show ? <><EyeOff size={16} aria-hidden="true" /> Masquer</> : <><Eye size={16} aria-hidden="true" /> Afficher le décompte</>}</button>
      </header>
      {show && (
        <>
          <p className="aa-method"><b>Méthode.</b> {t.method}</p>
          <p className="am-help">{t.answered} réponse{t.answered > 1 ? "s" : ""} · {t.expressed} exprimée{t.expressed > 1 ? "s" : ""} · {t.abstentions} abstention{t.abstentions > 1 ? "s" : ""}{t.voided ? ` · ${t.voided} annulée${t.voided > 1 ? "s" : ""} (nommés retirés)` : ""}{withdrawn.length ? ` · retirés : ${withdrawn.map((n) => n.title).join(", ")}` : ""}</p>
          {t.tie && <div className="am-alert am-alert--info">Égalité en tête{t.needsOwner ? " : la règle de la catégorie demande ta décision motivée." : " : lauréats ex aequo par défaut."}</div>}
          {cat.kind === "free" ? (
            <ul className="aa-free">{t.free.map((f, i) => <li key={i}><b>{f.count}×</b> {f.text}</li>)}{!t.free.length && <li>Aucune réponse.</li>}</ul>
          ) : (
            <table className="aa-table">
              <thead><tr><th>Rang</th><th>Nommé ou option</th><th>Voix</th>{cat.kind === "ranked" && <th>Points</th>}{cat.kind === "ranked" && <th>Places</th>}<th>%</th>{closed && <th>Lauréat</th>}</tr></thead>
              <tbody>
                {t.rows.map((row) => (
                  <tr key={row.key} data-lead={t.leaders.includes(row.key) || undefined}>
                    <td>{row.rank}</td>
                    <td>{row.label}{row.memberIds.length > 1 && !row.nomineeId ? <small> ({row.memberIds.map((id) => names.get(id) ?? id).join(", ")})</small> : null}</td>
                    <td>{row.votes}</td>
                    {cat.kind === "ranked" && <td>{row.points}</td>}
                    {cat.kind === "ranked" && <td>{row.places.join(" / ")}</td>}
                    <td>{row.pct.toLocaleString("fr-FR")}</td>
                    {closed && <td><input type="checkbox" aria-label={`Lauréat : ${row.label}`} checked={pick.includes(row.key)} disabled={!!r?.publishedAt} onChange={(ev) => setPick(ev.target.checked ? [...pick, row.key] : pick.filter((k) => k !== row.key))} /></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
      {cat.kind !== "free" && closed && show && !r?.publishedAt && (
        <div className="aa-validate">
          {!follows && <label className="am-field"><span>Motif (obligatoire : ces lauréats diffèrent du décompte)</span><input className="am-input" value={note} maxLength={300} onChange={(ev) => setNote(ev.target.value)} /></label>}
          <div className="aa-two">
            <label className="am-field"><span>Titre inscrit au palmarès</span><input className="am-input" value={title} maxLength={80} onChange={(ev) => setTitle(ev.target.value)} /></label>
            <label className="am-field"><span>Mention (facultatif)</span><input className="am-input" value={mention} maxLength={120} onChange={(ev) => setMention(ev.target.value)} /></label>
          </div>
          <label className="am-field"><span>Message de révélation (facultatif)</span><textarea className="am-input" rows={2} value={message} maxLength={600} onChange={(ev) => setMessage(ev.target.value)} /></label>
          <label className="aa-check"><input type="checkbox" checked={pct} onChange={(ev) => setPct(ev.target.checked)} /> Publier le pourcentage du lauréat (désactivé par défaut)</label>
          <label className="aa-check"><input type="checkbox" checked={withPodium} onChange={(ev) => setWithPodium(ev.target.checked)} /> Publier le podium : 2e et 3e places, sans les voix{withPodium && preview ? ` (${preview})` : withPodium ? " (aucune autre place avec des voix)" : ""}</label>
          <button className="am-btn am-btn--gold" disabled={!pick.length || (!follows && !note.trim())} onClick={() => void act(() => ownerOp("validate", { categoryId: cat.id, winnerKeys: pick, tieNote: note, palmaresTitle: title, mention, message, showPercent: pct, showPodium: withPodium }), "Résultat validé (non publié).")}><ShieldCheck size={16} aria-hidden="true" /> Valider officiellement</button>
          <p className="am-help">La validation ne modifie aucune voix : elle enregistre les lauréats choisis et une empreinte du décompte. La publication sera refusée si le décompte change entre-temps.</p>
        </div>
      )}
      {r && <p className="am-help">{r.podiumKeys.length ? `Podium enregistré : ${podiumText(r.podiumKeys)}.` : "Podium : seul le lauréat sera affiché (podium non publié, ou colonne podium absente de la base)."}</p>}
      {r && (
        <div className="am-row">
          {!r.publishedAt && <button className="am-btn am-btn--gold" onClick={async () => { if (await confirm({ title: `Publier le lauréat de « ${cat.title} » ?`, body: "Le lauréat apparaît sur la page publique des Awards. Les décomptes restent privés.", confirmLabel: "Publier" })) void act(() => ownerOp("publish", { categoryId: cat.id }), "Lauréat publié."); }}><Send size={16} aria-hidden="true" /> Publier</button>}
          {r.publishedAt && !r.palmaresSynced.length && <button className="am-btn" onClick={() => void act(() => ownerOp("publish", { categoryId: cat.id, publish: false }), "Publication retirée.")}><Undo2 size={16} aria-hidden="true" /> Dépublier</button>}
          {!r.publishedAt && <button className="am-btn" onClick={() => void act(() => ownerOp("unvalidate", { categoryId: cat.id }), "Validation annulée.")}><Undo2 size={16} aria-hidden="true" /> Annuler la validation</button>}
          {r.publishedAt && <button className="am-btn" onClick={async () => { if (await confirm({ title: "Inscrire au palmarès des fiches ?", body: `« ${r.palmaresTitle} » (${edition.year}) est ajouté au palmarès de chaque membre lauréat. Les distinctions existantes sont conservées ; une distinction déjà présente n'est pas doublée.`, confirmLabel: "Inscrire" })) void act(() => ownerOp("sync", { categoryId: cat.id }), "Palmarès mis à jour."); }}><Trophy size={16} aria-hidden="true" /> Inscrire au palmarès</button>}
        </div>
      )}
    </section>
  );
}
