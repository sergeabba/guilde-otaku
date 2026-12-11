"use client";

// Assistant de préparation des Awards : onze étapes, chacune vérifiée sur les vraies données
// de l'édition. Il guide et renvoie vers le bon onglet ; il peut annoncer l'édition ou publier
// les nominations (avec confirmation), mais il n'ouvre JAMAIS le vote : c'est une décision
// manuelle, prise dans l'onglet Édition.
import Link from "next/link";
import { ArrowRight, Check, CircleAlert, CircleDashed, Lock } from "lucide-react";
import type { Category, Edition, EditionStatus } from "../../lib/awards/types";
import type { AdminState } from "./api";
import { adminOp } from "./api";

type Tab = "edition" | "categories" | "votants" | "resultats";
type Level = "done" | "todo" | "warn";
interface Step { title: string; level: Level; lines: string[]; action?: { label: string; tab?: Tab; href?: string; publish?: EditionStatus } }

const ORDER: EditionStatus[] = ["draft", "announced", "nominations", "voting", "paused", "closed", "results", "archived"];
const reached = (e: Edition, s: EditionStatus) => ORDER.indexOf(e.status) >= ORDER.indexOf(s);
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" }) : null);

export function buildSteps(e: Edition, state: AdminState): Step[] {
  const cats = (state.categories ?? []).filter((c) => c.status !== "hidden");
  const noms = state.nominees ?? [];
  const live = (c: Category) => noms.filter((n) => n.categoryId === c.id && !n.withdrawn);
  const voters = (state.voters ?? []).filter((v) => !v.revokedAt);
  const issues = state.issues ?? {};
  const dates: [keyof Edition, string][] = [["nominationsAt", "annonce des nominations"], ["voteOpensAt", "ouverture du scrutin"], ["voteClosesAt", "clôture du scrutin"], ["ceremonyAt", "cérémonie"]];
  const missingDates = dates.filter(([k]) => !e[k]).map(([, l]) => l);
  const ordered = dates.map(([k]) => e[k] as string | null).filter(Boolean).every((d, i, a) => i === 0 || new Date(a[i - 1]!).getTime() <= new Date(d!).getTime());
  const unpresented = cats.filter((c) => !c.description.trim() || !c.question.trim());
  const publicCats = cats.filter((c) => c.status !== "draft");
  const thin = publicCats.filter((c) => live(c).length < 2 && ["single", "multi", "ranked"].includes(c.kind));
  const withIssues = publicCats.filter((c) => (issues[c.id] ?? []).length > 0);

  return [
    { title: "Créer l'édition", level: e.title.trim() && e.year ? "done" : "todo",
      lines: [`${e.title || "Sans titre"} ${e.year}`], action: { label: "Modifier l'édition", tab: "edition" } },
    { title: "Identité de l'édition", level: e.tagline.trim() && e.intro.trim() && e.romaji.trim() ? "done" : "todo",
      lines: [e.tagline.trim() ? `Accroche : ${e.tagline}` : "Accroche à écrire.", e.intro.trim() ? "Présentation rédigée." : "Présentation à rédiger.", e.romaji.trim() ? `Intitulé : ${e.romaji}` : "Intitulé en rōmaji à choisir.", e.posterUrl ? "Affiche fournie." : "Sans affiche : le trophée de la Guilde est affiché."],
      action: { label: "Compléter l'identité", tab: "edition" } },
    { title: "Règlement", level: e.rules.trim() ? "done" : "todo",
      lines: [e.rules.trim() ? `${e.rules.trim().split("\n").filter(Boolean).length} règle(s).` : "Aucune règle écrite : les votants doivent savoir comment voter."], action: { label: "Écrire le règlement", tab: "edition" } },
    { title: "Calendrier", level: missingDates.length ? "todo" : ordered ? "done" : "warn",
      lines: missingDates.length ? [`Dates manquantes : ${missingDates.join(", ")}.`] : [ordered ? `Cérémonie le ${fmt(e.ceremonyAt)}.` : "Les dates ne sont pas dans l'ordre (nominations, ouverture, clôture, cérémonie)."],
      action: { label: "Régler le calendrier", tab: "edition" } },
    { title: "Catégories", level: cats.length ? "done" : "todo",
      lines: [cats.length ? `${cats.length} catégorie(s), dont ${publicCats.length} visible(s) du public.` : "Aucune catégorie."], action: { label: "Gérer les catégories", tab: "categories" } },
    { title: "Présentation des catégories", level: !cats.length ? "todo" : unpresented.length ? "warn" : "done",
      lines: unpresented.length ? [`Description ou question à compléter : ${unpresented.map((c) => c.title).join(", ")}.`] : ["Chaque catégorie a sa description, sa question et son emblème."],
      action: { label: "Compléter les catégories", tab: "categories" } },
    { title: "Nommés", level: !publicCats.length ? "todo" : thin.length || withIssues.length ? "warn" : "done",
      lines: [
        ...(thin.length ? [`Moins de deux nommés : ${thin.map((c) => c.title).join(", ")}.`] : []),
        ...withIssues.slice(0, 4).map((c) => `${c.title} : ${(issues[c.id] ?? []).join(" ")}`),
        ...(!thin.length && !withIssues.length && publicCats.length ? [`${noms.filter((n) => !n.withdrawn).length} nommé(s) dans ${publicCats.length} catégorie(s).`] : []),
      ], action: { label: "Choisir les nommés", tab: "categories" } },
    { title: "Votants et codes", level: voters.length ? "done" : "todo",
      lines: [voters.length ? `${voters.length} votant(s) autorisé(s). Les codes ne sont visibles qu'à leur création.` : "Aucun votant : crée les codes avant l'ouverture du vote."], action: { label: "Gérer les votants", tab: "votants" } },
    { title: "Annoncer l'édition", level: reached(e, "announced") ? "done" : "todo",
      lines: [reached(e, "announced") ? "L'édition et ses catégories sont publiques (« Nominations à venir »)." : "Rend publics l'identité, le calendrier et les catégories, sans nommés et sans vote."],
      action: reached(e, "announced") ? undefined : { label: "Annoncer l'édition", publish: "announced" } },
    { title: "Publier les nominations", level: reached(e, "nominations") ? "done" : "todo",
      lines: [reached(e, "nominations") ? "Les nommés sont publics (« Les votes ouvriront prochainement »)." : "Rend publics les nommés. Le vote reste fermé."],
      action: reached(e, "nominations") ? undefined : { label: "Publier les nominations", publish: "nominations" } },
    { title: "Préparer la cérémonie", level: e.ceremonyAt ? "done" : "todo",
      lines: [e.ceremonyAt ? `Cérémonie prévue le ${fmt(e.ceremonyAt)}. La régie révèle les lauréats un par un (propriétaire seulement).` : "Fixe la date de la cérémonie.", "Le bandeau de décembre sur l'accueil se règle dans Accueil et événements."],
      action: { label: "Ouvrir la régie", href: "/admin-awards/ceremonie" } },
  ];
}

const ICON: Record<Level, React.ReactNode> = {
  done: <Check size={16} aria-hidden="true" />,
  todo: <CircleDashed size={16} aria-hidden="true" />,
  warn: <CircleAlert size={16} aria-hidden="true" />,
};
const LEVEL_LABEL: Record<Level, string> = { done: "Fait", todo: "À faire", warn: "À vérifier" };

export default function Assistant({ e, state, onTab, run, confirm }: {
  e: Edition; state: AdminState; onTab: (t: Tab) => void;
  run: (fn: () => Promise<unknown>, ok?: string) => Promise<boolean>;
  confirm: (o: { title: string; body: React.ReactNode; confirmLabel: string; danger?: boolean }) => Promise<boolean>;
}) {
  const steps = buildSteps(e, state);
  const done = steps.filter((s) => s.level === "done").length;
  const next = steps.findIndex((s) => s.level !== "done");
  const publish = async (s: EditionStatus, label: string) => {
    const body = s === "announced"
      ? "L'édition, son calendrier et ses catégories deviennent visibles. Aucun nommé n'est montré et le vote reste fermé."
      : "Les nommés deviennent visibles sur la page publique. Le vote reste fermé : il ne s'ouvre que depuis l'onglet Édition, par une décision séparée.";
    if (!(await confirm({ title: `${label} ?`, body, confirmLabel: label }))) return;
    await run(() => adminOp("edition.save", { id: e.id, status: s }), `${label} : fait.`);
  };
  return (
    <section className="aa-wiz" aria-labelledby="aa-wiz-t">
      <div className="aa-wiz-head">
        <div>
          <h2 id="aa-wiz-t">Préparer {e.title} {e.year}</h2>
          <p className="am-intro">{done} étape{done > 1 ? "s" : ""} sur {steps.length} terminée{done > 1 ? "s" : ""}.{next >= 0 ? ` Prochaine : ${steps[next].title.toLowerCase()}.` : " Tout est prêt."}</p>
        </div>
        <div className="aa-wiz-bar" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label="Avancement de la préparation">
          {steps.map((s, i) => <span key={i} data-level={s.level} />)}
        </div>
      </div>
      <ol className="aa-wiz-steps">
        {steps.map((s, i) => (
          <li key={s.title} data-level={s.level} aria-current={i === next ? "step" : undefined}>
            <span className="aa-wiz-no" aria-hidden="true">{i + 1}</span>
            <div className="aa-wiz-body">
              <p className="aa-wiz-title"><strong>{s.title}</strong><span className="aa-wiz-tag">{ICON[s.level]} {LEVEL_LABEL[s.level]}</span></p>
              {s.lines.map((l, k) => <p key={k} className="aa-wiz-line">{l}</p>)}
            </div>
            {s.action && (
              s.action.href ? <Link className="am-btn am-btn--sm" href={s.action.href}>{s.action.label} <ArrowRight size={15} aria-hidden="true" /></Link>
                : s.action.publish ? <button type="button" className="am-btn am-btn--sm am-btn--gold" onClick={() => void publish(s.action!.publish!, s.action!.label)}>{s.action.label}</button>
                  : <button type="button" className="am-btn am-btn--sm" onClick={() => onTab(s.action!.tab!)}>{s.action.label} <ArrowRight size={15} aria-hidden="true" /></button>
            )}
          </li>
        ))}
      </ol>
      <p className="aa-wiz-lock"><Lock size={15} aria-hidden="true" /> L&apos;assistant n&apos;ouvre jamais le vote. L&apos;ouverture se décide à part, dans l&apos;onglet Édition, au statut « Vote ouvert ».</p>
    </section>
  );
}
