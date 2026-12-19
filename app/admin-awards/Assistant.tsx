"use client";

// Assistant de préparation des Awards : dix étapes vérifiées sur les vraies données de
// l'édition. Il guide et renvoie vers le bon onglet ; il peut annoncer l'édition ou publier
// les nominations (avec confirmation), mais il n'ouvre JAMAIS le vote.
import Link from "next/link";
import { ArrowRight, Check, CircleAlert, CircleDashed, Lock } from "lucide-react";
import type { Category, Edition, EditionStatus } from "../../lib/awards/types";
import { normAwardKey } from "../../lib/awards/presets";
import type { AdminState } from "./api";
import { adminOp } from "./api";

type Tab = "edition" | "categories" | "votants" | "hall" | "resultats";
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
  const results = state.results ?? {};
  const resultVals = Object.values(results);
  const validatedCount = resultVals.length;
  const publishedCount = resultVals.filter((x) => x === "published").length;

  const isHonorary = (c: Category) => c.config.honorary || c.slug === "jaize-d-or";
  const competitive = cats.filter((c) => !isHonorary(c));
  const unpresented = competitive.filter((c) => !c.description.trim() || !c.question.trim());
  const seenTitles = new Set<string>();
  const duplicates: string[] = [];
  for (const c of cats) {
    const k = normAwardKey(c.title);
    if (seenTitles.has(k)) duplicates.push(c.title);
    else seenTitles.add(k);
  }
  const hasExprAndMot = cats.some((c) => c.slug === "expression-de-l-annee") && cats.some((c) => c.slug === "mot-de-l-annee");
  const thin = competitive.filter((c) => ["single", "multi", "ranked"].includes(c.kind) && live(c).length < 2);
  const withIssues = competitive.filter((c) => c.status !== "draft" && (issues[c.id] ?? []).length > 0);
  const publicCats = cats.filter((c) => c.status !== "draft");
  const totalNoms = noms.filter((n) => !n.withdrawn).length;
  const datesReady = !!(e.nominationsAt && e.voteOpensAt && e.voteClosesAt && e.ceremonyAt);

  return [
    {
      title: "Création de l'édition",
      level: e.title.trim() && e.year && e.tagline.trim() ? "done" : "warn",
      lines: [
        `${e.title || "Sans titre"} ${e.year} · ${e.tagline.trim() ? "accroche prête" : "accroche à rédiger"}${e.rules.trim() ? " · règlement écrit" : " · règlement à compléter"}.`,
        datesReady ? `Calendrier complet (cérémonie le ${fmt(e.ceremonyAt)}).` : "Dates à compléter (nominations, ouverture, clôture, cérémonie).",
      ],
      action: { label: "Configurer l'édition", tab: "edition" },
    },
    {
      title: "Préparation des catégories",
      level: !cats.length ? "todo" : duplicates.length || unpresented.length || hasExprAndMot ? "warn" : "done",
      lines: [
        cats.length
          ? `${cats.length} catégorie(s) (${publicCats.length} visible(s), ${cats.length - competitive.length} hommage hors vote).`
          : "Aucune catégorie créée : utilise l'import du modèle officiel (26 catégories).",
        ...(unpresented.length ? [`Question ou description manquante : ${unpresented.slice(0, 6).map((c) => c.title).join(", ")}${unpresented.length > 6 ? ` (+${unpresented.length - 6})` : ""}.`] : []),
        ...(duplicates.length ? [`Doublons potentiels : ${duplicates.join(", ")}.`] : []),
        ...(hasExprAndMot ? ["Rapprochement à vérifier : « expression-de-l-annee » et « mot-de-l-annee » sont présentes ensemble."] : []),
      ],
      action: { label: "Gérer les catégories", tab: "categories" },
    },
    {
      title: "Ajout des nominations",
      level: !competitive.length ? "todo" : totalNoms === 0 ? "todo" : thin.length || withIssues.length ? "warn" : "done",
      lines: [
        `${totalNoms} nomination(s) active(s) sur ${competitive.length} catégorie(s) en compétition (hors hommage).`,
        ...(thin.length ? [`Catégories avec moins de 2 nommés : ${thin.slice(0, 5).map((c) => c.title).join(", ")}${thin.length > 5 ? ` (+${thin.length - 5})` : ""}.`] : []),
        ...withIssues.slice(0, 3).map((c) => `${c.title} : ${(issues[c.id] ?? []).join(" ")}`),
      ],
      action: { label: "Ajouter des nommés", tab: "categories" },
    },
    {
      title: "Vérification de la présentation publique",
      level: reached(e, "nominations") ? "done" : reached(e, "announced") ? "warn" : "todo",
      lines: [
        reached(e, "nominations")
          ? "Les catégories et les nominations sont publiques (vote toujours fermé)."
          : reached(e, "announced")
            ? "L'édition est annoncée sans nommés. Publie les nominations dès qu'elles sont prêtes."
            : "Annonce l'édition pour afficher les catégories sur /awards sans ouvrir le vote.",
      ],
      action: !reached(e, "announced")
        ? { label: "Annoncer l'édition", publish: "announced" }
        : !reached(e, "nominations")
          ? { label: "Publier les nominations", publish: "nominations" }
          : { label: "Voir /awards", href: "/awards" },
    },
    {
      title: "Préparation des codes de vote",
      level: voters.length ? "done" : "todo",
      lines: [
        voters.length
          ? `${voters.length} code(s) actif(s) prêt(s). Les codes ne sont visibles qu'à leur création.`
          : "Aucun votant créé pour le moment.",
      ],
      action: { label: "Gérer les votants", tab: "votants" },
    },
    {
      title: "Ouverture manuelle du scrutin",
      level: reached(e, "voting") ? "done" : "todo",
      lines: [
        reached(e, "voting")
          ? `Statut actuel de l'édition : ${e.status}.`
          : "Décision strictement manuelle dans l'onglet Édition (jamais déclenchée automatiquement). Nécessite une date de clôture et AWARDS_CODE_PEPPER.",
      ],
      action: { label: "Ouvrir l'onglet Édition", tab: "edition" },
    },
    {
      title: "Consultation confidentielle des résultats",
      level: validatedCount > 0 ? "done" : reached(e, "closed") ? "warn" : "todo",
      lines: [
        validatedCount > 0
          ? `${validatedCount} résultat(s) validé(s), dont ${publishedCount} publié(s).`
          : "Exclusivement accessible au propriétaire autorisé (phrase secrète AWARDS_OWNER_SECRET).",
      ],
      action: { label: "Résultats (propriétaire)", tab: "resultats" },
    },
    {
      title: "Préparation de la cérémonie",
      level: e.ceremonyAt && validatedCount > 0 ? "done" : e.ceremonyAt ? "warn" : "todo",
      lines: [
        e.ceremonyAt
          ? `Cérémonie prévue le ${fmt(e.ceremonyAt)}. Le Jaïze d'Or dispose d'un écran hommage dédié sans vote ni confettis.`
          : "Fixe la date de la cérémonie dans l'onglet Édition.",
      ],
      action: { label: "Ouvrir la régie", href: `/admin-awards/ceremonie?edition=${e.id}` },
    },
    {
      title: "Téléchargement des affiches des gagnants",
      level: validatedCount > 0 ? "warn" : "todo",
      lines: [
        validatedCount > 0
          ? `${validatedCount} affiche(s) disponible(s) en confidentiel dans Résultats (propriétaire).`
          : "Disponible dès qu'au moins un résultat est validé par le propriétaire.",
      ],
      action: { label: "Affiches (propriétaire)", tab: "resultats" },
    },
    {
      title: "Archivage dans le Hall of Fame",
      level: e.status === "archived" ? "done" : publishedCount > 0 ? "warn" : "todo",
      lines: [
        e.status === "archived"
          ? "Édition archivée et consultable dans le Hall of Fame."
          : "Une fois les résultats publiés, synchronise le palmarès sur les fiches et archive l'édition.",
      ],
      action: { label: "Hall of Fame", tab: "hall" },
    },
  ];
}

const ICON: Record<Level, React.ReactNode> = {
  done: <Check size={16} aria-hidden="true" />,
  todo: <CircleDashed size={16} aria-hidden="true" />,
  warn: <CircleAlert size={16} aria-hidden="true" />,
};
const LEVEL_LABEL: Record<Level, string> = { done: "Terminé", todo: "À faire", warn: "À vérifier" };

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
      ? "L'édition, son calendrier et ses catégories annoncées deviennent visibles. Aucun nommé n'est montré et le vote reste fermé."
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
      <p className="aa-wiz-lock"><Lock size={15} aria-hidden="true" /> L&apos;assistant n&apos;ouvre jamais le vote et ne publie aucun résultat. Les résultats et pourcentages restent réservés au propriétaire autorisé.</p>
    </section>
  );
}
