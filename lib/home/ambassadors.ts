// Ambassadeurs des rubriques : l'administrateur choisit, rubrique par rubrique, le membre qui
// la représente sur l'accueil, avec une phrase facultative. Rien n'est attribué automatiquement :
// sans choix, la rubrique n'a pas d'ambassadeur. Stocké dans site_settings (clé ci-dessous).
import { NAV, type PageId } from "../../app/config/nav";
import { hasJapanese } from "../member-extras";

export const AMBASSADORS_KEY = "home-ambassadors";
export const AMBASSADORS_TAG = "home-ambassadors";
export const MAX_LINE = 120;

/** Rubriques qui peuvent avoir un ambassadeur (l'annuaire est l'accueil lui-même). */
export const AMBASSADOR_SECTIONS: PageId[] = NAV.map((n) => n.id).filter((id) => id !== "membres");

export interface Ambassador { section: PageId; memberId: number; line?: string }

/** Valide le contenu stocké : rubriques connues, un seul ambassadeur par rubrique, phrase courte sans écriture japonaise. */
export function parseAmbassadors(v: unknown): Ambassador[] {
  const list = v && typeof v === "object" && Array.isArray((v as { list?: unknown }).list) ? (v as { list: unknown[] }).list : [];
  const out: Ambassador[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const section = r.section as PageId;
    const memberId = Number(r.memberId);
    if (!AMBASSADOR_SECTIONS.includes(section) || seen.has(section) || !Number.isInteger(memberId) || memberId <= 0) continue;
    const line = typeof r.line === "string" ? r.line.replace(/\s+/g, " ").trim().slice(0, MAX_LINE) : "";
    if (line && hasJapanese(line)) continue;
    seen.add(section);
    out.push({ section, memberId, ...(line ? { line } : {}) });
  }
  // Ordre de la navigation, pour un affichage stable.
  return out.sort((a, b) => AMBASSADOR_SECTIONS.indexOf(a.section) - AMBASSADOR_SECTIONS.indexOf(b.section));
}
