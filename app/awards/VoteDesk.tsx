"use client";
import { useRef as useVoteUiRef } from "react";

import { reconcileVoteDraft } from "../../lib/awards/autosave";
import { resumeVoteStep } from "../../lib/awards/resume";

// Parcours de vote : code personnel, puis catégorie par catégorie (choisir), relecture,
// confirmation. Le serveur revalide tout ; cette interface ne fait que guider.
// Le code peut arriver par le lien d'invitation (#code=...) : un fragment d'adresse n'est
// jamais envoyé au serveur, il ne finit donc dans aucun journal. On l'efface aussitôt lu.
import { useRef, useCallback, useEffect, useMemo, useState } from "react";
import type { Face } from "./face";
import type { PublicCategory } from "../../lib/awards/public";
import type { WorkVote } from "../../lib/awards/types";
import { NomineeArt, type FaceData } from "./parts";
import WorkSearchField from "./WorkSearchField";
import { simulationCast, type SimulationData } from "../../lib/awards/simulation";
import VoiceNotePlayer from "../components/VoiceNotePlayer";

type Draft = Record<number, unknown>;
interface Me { label: string; edition: string; voterMemberId: number | null; answers: Draft; voting: boolean }

const KIND_HINT: Record<string, (c: PublicCategory) => string> = {
  single: () => "Un seul choix.",
  multi: (c) => (c.rules.min === c.rules.max ? `Choisis ${c.rules.max} nommés.` : `Choisis de ${c.rules.min} à ${c.rules.max} nommés.`),
  ranked: (c) => `Classe ${c.rules.min === c.rules.max ? c.rules.max : `de ${c.rules.min} à ${c.rules.max}`} nommés, du premier au dernier. Barème : ${c.rules.points.join(", ")} points.`,
  pair: (c) => (c.rules.min === c.rules.max ? `Compose un ${c.rules.max === 2 ? "duo" : `groupe de ${c.rules.max}`}.` : `Compose un groupe de ${c.rules.min} à ${c.rules.max} membres.`),
  yesno: () => "Oui ou non.",
  choices: (c) => (c.rules.max > 1 ? `De ${c.rules.min} à ${c.rules.max} options.` : "Une option."),
  free: (c) => `Réponse libre, ${c.rules.maxLength} caractères au plus. Elle ne sera jamais publiée.`,
};

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Résumé lisible d'une réponse, pour la relecture. */
function summary(c: PublicCategory, a: unknown): string {
  if (a == null) return "Pas de réponse";
  const o = a as Record<string, unknown>;
  const name = (id: unknown) => c.nominees?.find((n) => n.id === id)?.title ?? "?";
  if (o.abstain) return "Abstention";
  if ("nominee" in o) return name(o.nominee);
  if ("work" in o) {
    const w = o.work as Partial<WorkVote> | undefined;
    return w?.title ? `${w.title}${w.year ? ` (${w.year})` : ""}` : "?";
  }
  if ("nominees" in o) return (o.nominees as number[]).map(name).join(", ");
  if ("ranking" in o) return (o.ranking as number[]).map((id, i) => `${i + 1}. ${name(id)}`).join("  ");
  if ("members" in o) return (o.members as number[]).map(name).join(" et ");
  if ("value" in o) return o.value === "yes" ? "Oui" : "Non";
  if ("choices" in o) return (o.choices as string[]).map((id) => c.rules.choices.find((x) => x.id === id)?.label ?? id).join(", ");
  if ("text" in o) return `« ${o.text as string} »`;
  return "?";
}

/** Une réponse est-elle complète au regard des règles (le serveur refait le contrôle) ? */
function complete(c: PublicCategory, a: unknown): boolean {
  if (a == null) return false;
  const o = a as Record<string, unknown>;
  if (o.abstain) return true;
  const n = (k: string) => (o[k] as unknown[] | undefined)?.length ?? 0;
  switch (c.kind) {
    case "single": return typeof o.nominee === "number" || (!!o.work && typeof (o.work as { title?: string }).title === "string");
    case "multi": return n("nominees") >= c.rules.min && n("nominees") <= c.rules.max;
    case "ranked": return n("ranking") >= c.rules.min && n("ranking") <= c.rules.max;
    case "pair": return n("members") >= c.rules.min && n("members") <= c.rules.max;
    case "yesno": return o.value === "yes" || o.value === "no";
    case "choices": return n("choices") >= c.rules.min && n("choices") <= c.rules.max;
    case "free": return typeof o.text === "string" && o.text.trim().length > 0;
  }
}

export default function VoteDesk({ edition, categories, faces, face, simulation }: {
  edition: string;
  categories: PublicCategory[];
  faces: Map<number, FaceData>;
  face: Face;
  simulation?: SimulationData;
}) {
  const open = useMemo(() => categories.filter((c) => c.open && c.nominees), [categories]);
  const [me, setMe] = useState<Me | null>(() => simulation ? {
    label: "Simulation admin",
    edition,
    voterMemberId: simulation.voterMemberId,
    answers: {},
    voting: true
  } : null);
  const [loading, setLoading] = useState(!simulation);
  const [loadError, setLoadError] = useState(false);
  const openRef = useRef(open);

  useEffect(() => {
    openRef.current = open;
  }, [open]);
  const [code, setCode] = useState("");
  const [draft, setDraft] = useState<Draft>({});
  const [step, setStep] = useState(0);
  const previousUiStep = useVoteUiRef(step);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  const load = useCallback(async () => {
    if (simulation) return;
    setLoading(true);
    setLoadError(false);

    try {
      const response = await fetch("/api/awards/vote", {
        cache: "no-store"
      });

      if (!response.ok) {
        throw new Error("Bulletin temporairement inaccessible.");
      }

      const r = await response.json();

      if (!r || !("voter" in r)) {
        throw new Error("Réponse serveur invalide.");
      }

      const v: Me | null =
        r.voter && r.voter.edition === edition
          ? r.voter
          : null;

      setMe(v);

      if (v) {
        const recovered = { ...v.answers };
        setDraft(recovered);

        if (Object.keys(recovered).length > 0) {
          const next = resumeVoteStep(
            openRef.current,
            recovered,
            complete
          );

          previousUiStep.current = next;
          setStep(next);
        }
      }
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [edition, simulation]);

  useEffect(() => {
    if (simulation) return;
    const m = /(?:^|[#&])code=([A-Za-z0-9-]{12,20})/.exec(location.hash);
    if (m) { const c = m[1].toUpperCase(); history.replaceState(null, "", location.pathname + location.search + "#voter"); queueMicrotask(() => setCode(c)); }
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load, simulation]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    if (simulation) return;
    setBusy(true); setError(null);
    const r = await fetch("/api/awards/vote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, edition, guest: !code.trim() }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setError(j.error ?? "Connexion impossible."); return; }
    setCode("");
    await load();
  }

  async function logout() {
    if (savingRef.current || changed.length || busy) {
      setError("Enregistre tes changements avant de fermer ton bulletin.");
      return;
    }
    if (me?.label === "Anonyme") {
      window.alert("Ton bulletin est conservé dans ce navigateur.");
      return;
    }

    if (simulation) {
      setMe(m => m ? { ...m, answers: {} } : m);
      setDraft({});
      setStep(0);
      setDone(false);
      setError(null);
      setFieldErr({});
      return;
    }
    await fetch("/api/awards/vote", { method: "DELETE" });
    setMe(null); setDraft({}); setStep(0); setDone(false);
  }

  const saved = me?.answers ?? {};
  const locked = (c: PublicCategory) => !c.rules.allowChange && saved[c.id] != null;
  const changed = open.filter((c) => !locked(c) && !same(draft[c.id], saved[c.id]) && (draft[c.id] == null || complete(c, draft[c.id])));
  const answeredCount = open.filter((c) => complete(c, draft[c.id])).length;
  const missingRequired = open.filter((c) => c.rules.required && !complete(c, draft[c.id]));


  const [autoFailed, setAutoFailed] = useState(false);
  const savingRef = useRef(false);
  const lastSaveStarted = useRef(0);

  const autoEligible = changed.filter(
    c => c.rules.allowChange && complete(c, draft[c.id])
  );

  const autoKey = JSON.stringify(
    autoEligible.map(c => [c.id, draft[c.id]])
  );

  async function submit(automatic = false) {
    if (!me?.voting || busy || savingRef.current) return;

    const selected = automatic ? autoEligible : changed;
    if (!selected.length) return;

    if (automatic && Date.now() - lastSaveStarted.current < 4000) {
      return;
    }

    savingRef.current = true;
    lastSaveStarted.current = Date.now();
    setAutoFailed(false);

    try {

    setBusy(true); setError(null); setFieldErr({});
    const answers = Object.fromEntries(selected.map((c) => [c.id, draft[c.id] ?? null]));
    if (simulation) {
      const result = simulationCast(simulation, answers, saved);

      if (Object.keys(result.fields).length) {
        setFieldErr(result.fields);
        setError("Certaines réponses de test sont invalides.");
        return;
      }
      setMe(m => m ? { ...m, answers: result.answers } : m);
      setDraft({ ...result.answers });
      setDone(true);
      return;
    }
    const r = await fetch("/api/awards/vote", { method: "PUT", keepalive: automatic, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers }) });
    const j = await r.json().catch(() => ({}));

    if (!r.ok) { setAutoFailed(true); setError(j.error ?? "Envoi impossible."); setFieldErr(j.fields ?? {}); return; }
    if (!j.answers || typeof j.answers !== "object" || Array.isArray(j.answers)) {
      throw new Error("Confirmation du bulletin invalide.");
    }
    setMe((m) => (m ? { ...m, answers: j.answers } : m));
    setDraft(current =>
      reconcileVoteDraft(current, draft, saved, answers, j.answers)
    );
    setDone(true);

    } catch (e) {
      setAutoFailed(true);
      setError(
        e instanceof Error
          ? e.message
          : "Sauvegarde indisponible. Tes réponses restent en attente."
      );
    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  const submitRef = useRef(submit);

  useEffect(() => {
    submitRef.current = submit;
  });

  useEffect(() => {
    if (!me?.voting || busy || autoFailed || autoKey === "[]") return;

    const delay = Math.max(
      1500,
      4000 - (Date.now() - lastSaveStarted.current),
    );

    const flush = () => {
      if (!savingRef.current) {
        void submitRef.current(true);
      }
    };

    const timer = window.setTimeout(flush, delay);

    const onHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };

    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", flush);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", flush);
    };
  }, [autoKey, busy, autoFailed, me?.voting]);

  useEffect(() => {
    if (!changed.length && !busy) return;

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", warn);

    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, [changed.length, busy]);

  useEffect(() => {
    if (previousUiStep.current === step) return;

    previousUiStep.current = step;

    if (typeof document === "undefined") return;
    if (typeof document.querySelector !== "function") return;

    const heading = document.querySelector(
      ".aw-page .aw-ballot .aw-q h3, " +
      ".aw-page .aw-ballot .aw-review h3"
    );

    heading?.scrollIntoView?.({
      block: "start",
      behavior: "auto"
    });
  }, [step]);



  if (loading) return <div className="aw-desk aw-desk-wait" aria-busy="true">Chargement du bureau de vote…</div>;

  if (loadError) {
    return (
      <div className="aw-desk">
        <h3>Ton bulletin est temporairement inaccessible</h3>
        <p className="aw-small">
          Ne recommence pas tes votes.
          Réessaie de récupérer ton bulletin existant.
        </p>
        <button
          type="button"
          className="aw-btn aw-btn-gold"
          onClick={() => void load()}
        >
          Récupérer mon bulletin
        </button>
      </div>
    );
  }

  if (!me) {
    return (
      <form className="aw-desk aw-login" onSubmit={login}>
        <p className="aw-kicker">Bureau de vote</p>
        <h3>À toi de voter !</h3>
        <p className="aw-small">Aucun compte ni code nécessaire. Ton bulletin reste associé à ce navigateur.</p>
        <details className="aw-simple-legacy">
<summary>J’ai un ancien code de vote</summary>
<label className="aw-field">
          <span>Ancien code facultatif</span>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="GO-XXXX-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false} inputMode="text" maxLength={24} />
        </label>
</details>
        {error && <p className="aw-error" role="alert">{error}</p>}
        <button className="aw-btn aw-btn-gold aw-simple-start" disabled={busy}>{busy ? "Vérification…" : "Commencer à voter"}</button>
      </form>
    );
  }

  if (!me.voting || !open.length) {
    return (
      <div className="aw-desk">
        <p className="aw-kicker">Bureau de vote</p>
        <h3>{me.label}</h3>
        <p className="aw-small">Le scrutin n&apos;est pas ouvert en ce moment. {Object.keys(saved).length ? `Ton bulletin compte ${Object.keys(saved).length} réponse${Object.keys(saved).length > 1 ? "s" : ""} enregistrée${Object.keys(saved).length > 1 ? "s" : ""}.` : ""}</p>
        <button className="aw-btn aw-btn-ghost" onClick={logout}>Se déconnecter</button>
      </div>
    );
  }

  const review = step >= open.length;
  const c = open[Math.min(step, open.length - 1)];

  return (
    <div className="aw-desk aw-ballot">
      <div className="aw-autosave-status" aria-live="polite">
        <span>
          {busy
            ? "Enregistrement en cours…"
            : autoFailed
              ? "Sauvegarde échouée — réponses conservées en attente"
              : changed.length
                ? "Réponses en attente de sauvegarde…"
                : Object.keys(saved).length
                  ? "✓ Votes enregistrés"
                  : "Sauvegarde automatique active"}
        </span>

        {autoFailed && autoEligible.length > 0 && !busy && (
          <button
            type="button"
            className="aw-btn aw-btn-ghost"
            onClick={() => void submit(true)}
          >
            Réessayer
          </button>
        )}

        {error && (
          <p className="aw-error" role="alert">{error}</p>
        )}

        <small>
          Tes choix modifiables sont enregistrés automatiquement.
          Tu peux voter pour une seule catégorie.
          Attends la confirmation avant de quitter.
        </small>
      </div>
      <header className="aw-ballot-head">
        <div>
          <p className="aw-kicker">Bulletin de {me.label}</p>
          <p className="aw-small">{answeredCount} / {open.length} catégories remplies</p>
        </div>
        <button className="aw-link" onClick={logout}>{simulation ? "Réinitialiser le test" : "Se déconnecter"}</button>
      </header>

      {Object.keys(saved).length > 0 && (
        <div className="aw-simple-progress">
          <div className="aw-simple-progress-head">
            <strong>Ton bulletin est conservé</strong>
            <span>{Object.keys(saved).length} réponses sauvegardées</span>
          </div>

          <p className="aw-small">
            Tu n&apos;as pas besoin de recommencer tes votes.
            Tu peux répondre uniquement aux nouvelles catégories
            ou à celles que tu avais laissées de côté.
          </p>

          {answeredCount < open.length ? (
            <button
              type="button"
              className="aw-btn aw-btn-gold"
              onClick={() => {
                setStep(resumeVoteStep(open, draft, complete));
                setDone(false);
              }}
            >
              Voter dans les catégories restantes ({open.length - answeredCount})
            </button>
          ) : (
            <p className="aw-ok">
              Tu as répondu à toutes les catégories actuellement ouvertes.
            </p>
          )}
        </div>
      )}

      <div className="aw-simple-progress">
        <div className="aw-simple-progress-head">
          <strong>Ta progression</strong>
          <span>{answeredCount}/{open.length} catégories renseignées</span>
        </div>

        <progress
          value={answeredCount}
          max={Math.max(1, open.length)}
          aria-label="Progression de ton bulletin"
        />

        <p className="aw-simple-note">
          Tu peux voter dans une seule catégorie ou dans toutes.
          Aucun bulletin complet n&apos;est exigé pour les
          catégories facultatives.
        </p>

        <label className="aw-simple-picker">
          <span>Choisir une catégorie</span>

          <select
            value={Math.min(step, open.length)}
            onChange={(event) => {
              setStep(Number(event.target.value));
              setDone(false);
            }}
          >
            {open.map((item, index) => (
              <option key={item.id} value={index}>
                {complete(item, draft[item.id])
                  ? "✓ "
                  : "À répondre — "}
                {item.title}
              </option>
            ))}
            <option value={open.length}>Voir mes réponses</option>
          </select>
        </label>

        <div className="aw-simple-actions">
          <button
            type="button"
            className="aw-btn"
            onClick={() => {
              let next = open.findIndex(
                (item, index) =>
                  index > step &&
                  !complete(item, draft[item.id])
              );

              if (next < 0) {
                next = open.findIndex(
                  item => !complete(item, draft[item.id])
                );
              }

              setStep(next < 0 ? open.length : next);
              setDone(false);
            }}
          >
            {answeredCount < open.length
              ? "Prochaine catégorie sans réponse"
              : "Voir mon bulletin"}
          </button>

          <button
            type="button"
            className="aw-btn aw-btn-ghost"
            onClick={() => setStep(open.length)}
          >
            Mes réponses
          </button>
        </div>
      </div>

      <details className="aw-simple-numbers">
<summary>Navigation par numéro</summary>
<ol className="aw-steps" aria-label="Catégories">
        {open.map((x, i) => (
          <li key={x.id}>
            <button aria-current={step === i ? "step" : undefined} data-ok={complete(x, draft[x.id]) || undefined} onClick={() => { setStep(i); setDone(false); }} title={x.title}>{i + 1}</button>
          </li>
        ))}
        <li><button aria-current={review ? "step" : undefined} onClick={() => setStep(open.length)}>Relire</button></li>
      </ol>
</details>

      {!review ? (
        <section className="aw-q" aria-labelledby={`q-${c.id}`}>
          <p className="aw-kicker">Catégorie {step + 1} sur {open.length}{c.rules.required ? " · obligatoire" : ""}</p>
          <h3 id={`q-${c.id}`}>{c.title}</h3>
          <p className="aw-q-text">{c.question}</p>
          <p className="aw-small">{KIND_HINT[c.kind](c)}{!c.rules.allowChange ? " Une fois envoyée, cette réponse ne pourra plus être modifiée." : ""}</p>
          {locked(c) ? (
            <p className="aw-locked">Réponse enregistrée : {summary(c, saved[c.id])}. Elle ne peut plus être modifiée.</p>
          ) : (
            <Answer c={c} value={draft[c.id]} onChange={(v) => setDraft((d) => ({ ...d, [c.id]: v }))} faces={faces} face={face} voterMemberId={me.voterMemberId} simulation={!!simulation} />
          )}
          {fieldErr[c.id] && <p className="aw-error" role="alert">{fieldErr[c.id]}</p>}
          <div className="aw-q-nav">
            <button className="aw-btn aw-btn-ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Précédente</button>
            {c.rules.allowAbstain && !locked(c) && (
              <button className="aw-link" aria-pressed={!!(draft[c.id] as { abstain?: boolean })?.abstain} onClick={() => setDraft((d) => ({ ...d, [c.id]: { abstain: true } }))}>M&apos;abstenir</button>
            )}
            <button className="aw-btn" onClick={() => setStep((s) => s + 1)}>{step === open.length - 1 ? "Relire mon bulletin" : (complete(c, draft[c.id]) || c.rules.required ? "Suivante" : "Passer cette catégorie")}</button>
          </div>
        </section>
      ) : (
        <section className="aw-review" aria-label="Relecture">
          <h3>Relecture</h3>
          <ul>
            {open.map((x, i) => (
              <li key={x.id} data-state={fieldErr[x.id] ? "error" : complete(x, draft[x.id]) ? "ok" : "empty"}>
                <button className="aw-link" onClick={() => setStep(i)}>{x.title}</button>
                <span>{summary(x, draft[x.id])}{same(draft[x.id], saved[x.id]) && saved[x.id] != null ? " · enregistrée" : ""}</span>
                {fieldErr[x.id] && <em>{fieldErr[x.id]}</em>}
              </li>
            ))}
          </ul>
          {missingRequired.length > 0 && <p className="aw-error">Catégories obligatoires sans réponse : {missingRequired.map((x) => x.title).join(", ")}.</p>}
          {error && <p className="aw-error" role="alert">{error}</p>}
          {done && !changed.length ? (
            <p className="aw-ok" role="status">{simulation ? "Simulation réussie : aucun vote réel enregistré." : "Bulletin enregistré. Merci ! Tu peux revenir le modifier tant que le scrutin et les règles de chaque catégorie le permettent."}</p>
          ) : (
            <button className="aw-btn aw-btn-gold" onClick={() => void submit()} disabled={busy || !changed.length || missingRequired.length > 0}>
              {busy ? "Envoi…" : changed.length ? `Confirmer ${changed.length} réponse${changed.length > 1 ? "s" : ""}` : "Rien de nouveau à envoyer"}
            </button>
          )}
        </section>
      )}
    </div>
  );
}

function Answer({ c, value, onChange, faces, face, voterMemberId, simulation }: { c: PublicCategory; value: unknown; onChange: (v: unknown) => void; faces: Map<number, FaceData>; face: Face; voterMemberId: number | null; simulation?: boolean }) {
  const o = (value ?? {}) as Record<string, unknown>;
  const ns = c.nominees ?? [];
  const self = (memberIds: number[]) => !c.rules.allowSelfVote && voterMemberId != null && memberIds.includes(voterMemberId);

  if (c.kind === "yesno") {
    return (
      <div className="aw-opts aw-opts-row" role="radiogroup" aria-label={c.question}>
        {(["yes", "no"] as const).map((v) => <button key={v} role="radio" aria-checked={o.value === v} className="aw-opt-text" onClick={() => onChange({ value: v })}>{v === "yes" ? "Oui" : "Non"}</button>)}
      </div>
    );
  }
  if (c.kind === "choices") {
    const sel = (o.choices as string[] | undefined) ?? [];
    const multi = c.rules.max > 1;
    return (
      <div className="aw-opts aw-opts-row" role={multi ? "group" : "radiogroup"} aria-label={c.question}>
        {c.rules.choices.map((x) => {
          const on = sel.includes(x.id);
          return <button key={x.id} role={multi ? "checkbox" : "radio"} aria-checked={on} className="aw-opt-text" onClick={() => onChange({ choices: multi ? (on ? sel.filter((y) => y !== x.id) : sel.length < c.rules.max ? [...sel, x.id] : sel) : [x.id] })}>{x.label}</button>;
        })}
      </div>
    );
  }
  if (c.kind === "free") {
    const t = typeof o.text === "string" ? o.text : "";
    return (
      <label className="aw-field">
        <span>Ta réponse</span>
        <textarea value={t} maxLength={c.rules.maxLength} rows={4} onChange={(e) => onChange(e.target.value ? { text: e.target.value } : null)} />
        <small>{t.length} / {c.rules.maxLength}</small>
      </label>
    );
  }

  const key = c.kind === "single" ? "nominee" : c.kind === "multi" ? "nominees" : c.kind === "ranked" ? "ranking" : "members";
  const list: number[] = c.kind === "single" ? (typeof o.nominee === "number" ? [o.nominee] : []) : ((o[key] as number[] | undefined) ?? []);
  const selectedWork = (o.work as WorkVote | undefined) ?? null;
  const pool = c.kind === "pair" ? ns.filter((n) => n.memberIds.length === 1) : ns;
  const toggle = (id: number) => {
    if (c.kind === "single") return onChange({ nominee: id });
    const on = list.includes(id);
    const next = on ? list.filter((x) => x !== id) : list.length < c.rules.max ? [...list, id] : list;
    onChange(next.length ? { [key]: next } : null);
  };
  const move = (id: number, d: -1 | 1) => {
    const i = list.indexOf(id), j = i + d;
    if (i < 0 || j < 0 || j >= list.length) return;
    const next = [...list]; [next[i], next[j]] = [next[j], next[i]];
    onChange({ ranking: next });
  };
  const multi = c.kind !== "single";
  return (
    <>
      {c.workSearch && c.kind === "single" && (
        <WorkSearchField
          kind={c.workSearch}
          simulation={simulation}
          selected={selectedWork}
          onSelect={(w) => onChange({ work: w })}
          onClear={() => onChange(null)}
        />
      )}
      {pool.length > 0 && c.workSearch && <p className="aw-small" style={{ marginTop: 14 }}>Ou choisis parmi les suggestions de l&apos;organisation :</p>}
      <div className="aw-opts" role={multi ? "group" : "radiogroup"} aria-label={c.question}>
        {pool.map((n) => {
          const on = list.includes(n.id);
          const blocked = self(n.memberIds);
          const full = !on && multi && list.length >= c.rules.max;
          const isVoice = !!n.linkUrl && n.linkUrl.startsWith("/api/awards/voice");
          if (isVoice) {
            const member = n.memberIds[0] ? faces.get(n.memberIds[0]) : undefined;
            return (
              <div key={n.id} className="aw-opt-voice-card" data-checked={on || undefined}>
                <VoiceNotePlayer
                  id={`vote-${c.id}-${n.id}`}
                  src={n.linkUrl!}
                  title={n.title}
                  memberName={member?.name ?? (n.subtitle || null)}
                  portrait={member ? { m: member, face } : null}
                />
                {n.description && <p className="aw-small">{n.description}</p>}
                <button
                  type="button"
                  role={multi ? "checkbox" : "radio"}
                  aria-checked={on}
                  className={`aw-btn ${on ? "aw-btn-acc" : "aw-btn-ghost"}`}
                  disabled={blocked || full}
                  onClick={() => toggle(n.id)}
                >
                  {blocked ? "Vote pour soi non autorisé" : on ? "Note sélectionnée ✓" : "Choisir cette note"}
                </button>
              </div>
            );
          }
          return (
            <button key={n.id} role={multi ? "checkbox" : "radio"} aria-checked={on} className="aw-opt" disabled={blocked || full} onClick={() => toggle(n.id)}>
              <NomineeArt kind={n.kind} memberIds={n.memberIds} title={n.title} imageUrl={n.imageUrl} faces={faces} face={face} />
              <span className="aw-opt-name">{n.title}</span>
              {n.subtitle && <span className="aw-opt-sub">{n.subtitle}</span>}
              {c.kind === "ranked" && on && <i className="aw-opt-rank">{list.indexOf(n.id) + 1}</i>}
              {blocked && <span className="aw-opt-sub">Vote pour soi non autorisé</span>}
            </button>
          );
        })}
      </div>
      {c.kind === "ranked" && list.length > 0 && (
        <ol className="aw-rank">
          {list.map((id, i) => (
            <li key={id}>
              <b>{i + 1}</b><span>{ns.find((n) => n.id === id)?.title}</span><small>{c.rules.points[i] ?? 0} pt</small>
              <button className="aw-link" onClick={() => move(id, -1)} disabled={i === 0} aria-label="Monter">Monter</button>
              <button className="aw-link" onClick={() => move(id, 1)} disabled={i === list.length - 1} aria-label="Descendre">Descendre</button>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
