// Corrections historiques validées par l'administrateur, appliquées à la lecture des fiches.
// Chaque entrée remplace une valeur exacte, pour un membre précis : si la base est déjà
// corrigée, la correction ne trouve plus rien à remplacer et ne fait rien.
// La correction en base reste à faire (voir docs/awards/RAPPORT.md) ; cette couche évite que
// l'erreur réapparaisse en attendant, et protège la synchronisation du palmarès.
//
// Ajouts : distinctions confirmées par l'administrateur, ajoutées au palmarès lu sans rien
// retirer ni écraser. Un ajout déjà présent en base (même distinction, même année, quelle
// que soit la casse) n'est jamais doublé.
import { awardFamily } from "./awards/hall";

interface Correction {
  memberId: number;
  field: "badge" | "bio" | "awardTitle";
  from: string;
  to: string;
  note: string;
}

export const HISTORICAL_CORRECTIONS: readonly Correction[] = [
  // Roys est le Ballon d'Or 2025 (édition précédente), pas 2026. Validé le 2026-12-09.
  { memberId: 5, field: "badge", from: "BALLON D'OR 2026", to: "BALLON D'OR 2025", note: "Ballon d'Or 2025" },
  { memberId: 5, field: "awardTitle", from: "BALLON D'OR 2026", to: "BALLON D'OR 2025", note: "Ballon d'Or 2025" },
  { memberId: 5, field: "bio", from: "Ballon d'Or 2006 et 2026", to: "Ballon d'Or 2006 et 2025", note: "Ballon d'Or 2025" },
];

const norm = (s: string) => s.normalize("NFC").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().toUpperCase();

/** Valeur corrigée d'un champ texte d'une fiche, ou la valeur d'origine. */
export function correctField(memberId: number, field: Correction["field"], value: string | null | undefined): string | null | undefined {
  if (!value) return value;
  for (const c of HISTORICAL_CORRECTIONS) {
    if (c.memberId !== memberId || c.field !== field) continue;
    if (field === "bio") {
      if (value.includes(c.from)) return value.split(c.from).join(c.to);
    } else if (norm(value) === norm(c.from)) {
      return c.to;
    }
  }
  return value;
}

/** Distinctions d'une fiche, intitulé et année corrigés. */
export function correctAwards<T extends { title: string; year?: number }>(memberId: number, awards: T[] | undefined): T[] | undefined {
  if (!awards) return awards;
  return awards.map((a) => {
    const title = correctField(memberId, "awardTitle", a.title) ?? a.title;
    if (title === a.title) return a;
    const y = /\b(20\d{2})\b/.exec(title);
    return { ...a, title, ...(a.year != null && y ? { year: Number(y[1]) } : {}) };
  });
}

interface Addition { memberId: number; award: { title: string; year: number }; note: string }

export const HISTORICAL_ADDITIONS: readonly Addition[] = [
  // Roys est aussi l'Homme de l'année 2025, en plus du Ballon d'Or 2025. Confirmé le 2026-12-12.
  { memberId: 5, award: { title: "HOMME DE L'ANNÉE 2025", year: 2025 }, note: "Homme de l'année 2025" },
];

const yearOf = (a: { title: string; year?: number }) => a.year ?? (Number(/\b(19[89]\d|20\d{2})\b/.exec(a.title)?.[1]) || null);

/**
 * Palmarès avec les ajouts historiques. Sans liste en base, la distinction unique (`badge`)
 * devient la première ligne pour ne pas disparaître (l'affichage préfère la liste au badge).
 * Renvoie la liste d'origine (même référence) quand il n'y a rien à ajouter.
 */
export function withHistoricalAdditions<T extends { title: string; year?: number }>(memberId: number, awards: T[] | undefined, badge?: string | null): T[] | undefined {
  const adds = HISTORICAL_ADDITIONS.filter((x) => x.memberId === memberId);
  if (!adds.length) return awards;
  const base: { title: string; year?: number }[] = awards?.length ? [...awards] : badge?.trim() ? [{ title: badge.trim() }] : [];
  const missing = adds.map((x) => x.award).filter((add) =>
    !base.some((a) => awardFamily(a.title) === awardFamily(add.title) && yearOf(a) === add.year));
  if (!missing.length) return awards;
  return [...base, ...missing.map((a) => ({ ...a }))] as T[];
}
