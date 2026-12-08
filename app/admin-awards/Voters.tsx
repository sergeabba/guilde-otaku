"use client";
// Votants : accès personnels, participation (jamais les choix). Un code n'est montré qu'UNE fois,
// à sa création : la base n'en garde qu'une empreinte. Le lien d'invitation porte le code dans
// un fragment (#code=...), qui n'est jamais envoyé au serveur ni écrit dans ses journaux.
import { useState } from "react";
import { Copy, KeyRound, Plus, RefreshCw, UserX } from "lucide-react";
import type { Member } from "../../data/members";
import type { Edition } from "../../lib/awards/types";
import { Chip, useConfirm } from "../admin-ui/ui";
import { adminOp, type AdminState, type AdminVoter } from "./api";

type Fresh = { label: string; code: string };

export default function Voters({ e, state, members, run, confirm, notify }: {
  e: Edition; state: AdminState; members: Member[]; run: (fn: () => Promise<unknown>, ok?: string) => Promise<boolean>;
  confirm: ReturnType<typeof useConfirm>[0]; notify: (m: string, k?: "ok" | "error" | "info") => void;
}) {
  const voters = state.voters ?? [];
  const open = (state.categories ?? []).filter((c) => c.status === "open" || c.status === "closed").length;
  const [pick, setPick] = useState<number[]>([]);
  const [label, setLabel] = useState("");
  const [q, setQ] = useState("");
  const [fresh, setFresh] = useState<Fresh[]>([]);
  const [filter, setFilter] = useState<"all" | "voted" | "pending" | "revoked">("all");
  const active = voters.filter((v) => !v.revokedAt);
  const withAccess = new Set(active.map((v) => v.memberId));
  const candidates = members.filter((m) => !withAccess.has(m.id) && (!q.trim() || m.name.toLowerCase().includes(q.trim().toLowerCase())));
  const link = (code: string) => `${location.origin}/awards#code=${code}`;
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); notify("Copié.", "ok"); } catch { notify("Copie impossible : sélectionne le texte.", "error"); } };

  const add = () => run(async () => {
    const r = await adminOp<{ created: { voter: AdminVoter; code: string }[]; skipped: { label: string; reason: string }[] }>("voters.add", { editionId: e.id, memberIds: pick, label });
    setFresh(r.created.map((c) => ({ label: c.voter.label, code: c.code })));
    if (r.skipped.length) notify(`Non créés : ${r.skipped.map((s) => `${s.label} (${s.reason})`).join(", ")}`, "info");
    setPick([]); setLabel("");
  }, "Accès créés : distribue les codes maintenant, ils ne seront plus affichés.");

  const voted = active.filter((v) => v.answered > 0);
  const stats = { authorised: active.length, voted: voted.length, complete: voted.filter((v) => open > 0 && v.answered >= open).length, rate: active.length ? Math.round((voted.length / active.length) * 100) : 0 };
  const list = voters.filter((v) => filter === "all" || (filter === "revoked" ? !!v.revokedAt : !v.revokedAt && (filter === "voted" ? v.answered > 0 : v.answered === 0)));

  return (
    <div className="aa-grid">
      <section className="am-panel aa-col">
        <h2>Participation</h2>
        <div className="aa-kpis">
          <div><b>{stats.authorised}</b><span>autorisés</span></div>
          <div><b>{stats.voted}</b><span>ont voté</span></div>
          <div><b>{stats.complete}</b><span>bulletins complets</span></div>
          <div><b>{stats.rate} %</b><span>participation</span></div>
        </div>
        <p className="am-help">Ces chiffres disent qui a participé et combien de catégories chacun a remplies, jamais pour qui. Le bulletin n&apos;est pas relié au votant en base.</p>
        <div className="am-row" role="group" aria-label="Filtre">
          {(["all", "voted", "pending", "revoked"] as const).map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{{ all: "Tous", voted: "Ont voté", pending: "En attente", revoked: "Révoqués" }[f]}</Chip>)}
        </div>
        <ul className="aa-voters">
          {list.map((v) => (
            <li key={v.id} data-revoked={v.revokedAt ? "" : undefined}>
              <span><b>{v.label}</b><small>Code ••••-{v.codeHint} · {v.revokedAt ? "révoqué" : v.answered ? `${v.answered}/${open || "?"} catégories` : "pas encore voté"}</small></span>
              {!v.revokedAt && (
                <>
                  {!v.firstVoteAt && <button className="am-btn" title="Nouveau code (l'ancien est révoqué)" onClick={async () => {
                    if (!(await confirm({ title: `Nouveau code pour ${v.label} ?`, body: "L'ancien code cesse de fonctionner immédiatement.", confirmLabel: "Générer" }))) return;
                    await run(async () => { const r = await adminOp<{ voter: AdminVoter; code: string }>("voter.renew", { id: v.id }); setFresh([{ label: r.voter.label, code: r.code }]); }, "Nouveau code créé.");
                  }}><RefreshCw size={15} aria-hidden="true" /> Renouveler</button>}
                  <button className="am-btn" onClick={async () => {
                    if (!(await confirm({ title: `Révoquer l'accès de ${v.label} ?`, body: v.firstVoteAt ? "Son code cesse de fonctionner. Ses réponses déjà enregistrées restent comptées : le bulletin n'est pas relié à son nom, il ne peut donc pas être retiré sans le code." : "Son code cesse de fonctionner.", confirmLabel: "Révoquer", danger: true }))) return;
                    await run(() => adminOp("voter.revoke", { id: v.id }), "Accès révoqué.");
                  }}><UserX size={15} aria-hidden="true" /> Révoquer</button>
                </>
              )}
            </li>
          ))}
          {!list.length && <li className="am-empty">Aucun votant.</li>}
        </ul>
      </section>

      <section className="am-panel aa-col">
        <h2>Autoriser des votants</h2>
        {fresh.length > 0 && (
          <div className="aa-codes" role="status">
            <p><KeyRound size={16} aria-hidden="true" /> <b>Codes à distribuer maintenant.</b> Ils ne seront plus jamais affichés. Envoie chaque lien en privé à son destinataire.</p>
            <ul>{fresh.map((f) => <li key={f.code}><span>{f.label}</span><code>{f.code}</code><button className="am-btn" onClick={() => copy(link(f.code))}><Copy size={15} aria-hidden="true" /> Lien</button></li>)}</ul>
            <div className="am-row">
              <button className="am-btn" onClick={() => copy(fresh.map((f) => `${f.label} : ${link(f.code)}`).join("\n"))}><Copy size={15} aria-hidden="true" /> Copier toute la liste</button>
              <button className="am-btn" onClick={() => setFresh([])}>J&apos;ai distribué les codes</button>
            </div>
          </div>
        )}
        <label className="am-field"><span>Membres de l&apos;annuaire ({pick.length} choisi{pick.length > 1 ? "s" : ""})</span>
          <input className="am-input" value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Chercher un membre" />
        </label>
        <div className="aa-pick">
          {candidates.map((m) => <Chip key={m.id} active={pick.includes(m.id)} onClick={() => setPick(pick.includes(m.id) ? pick.filter((x) => x !== m.id) : [...pick, m.id])}>{m.name}</Chip>)}
        </div>
        <div className="am-row">
          <button className="am-btn" onClick={() => setPick(candidates.map((m) => m.id))}>Tout sélectionner</button>
          <button className="am-btn" onClick={() => setPick([])}>Vider</button>
        </div>
        <label className="am-field"><span>Ou un votant hors annuaire (nom)</span><input className="am-input" value={label} maxLength={60} onChange={(ev) => setLabel(ev.target.value)} /></label>
        <button className="am-btn am-btn--gold" disabled={!pick.length && !label.trim()} onClick={() => void add()}><Plus size={16} aria-hidden="true" /> Créer les codes</button>
        <p className="am-help">Un membre ne reçoit qu&apos;un accès actif. Un membre qui a déjà voté ne peut pas recevoir de second code (il pourrait voter deux fois).</p>
      </section>
    </div>
  );
}
