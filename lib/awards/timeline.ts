// Prochaine échéance publique d'une édition et message d'état (page Awards et accueil).
import type { PublicAwards } from "./public";

type Ed = NonNullable<PublicAwards["edition"]>;

export function nextMilestone(e: Ed | null): { at: string; label: string } | null {
  if (!e) return null;
  switch (e.phase) {
    case "soon": return e.nominationsAt ? { at: e.nominationsAt, label: "Annonce des nominations dans" } : e.voteOpensAt ? { at: e.voteOpensAt, label: "Ouverture des votes dans" } : null;
    case "nominations": return e.voteOpensAt ? { at: e.voteOpensAt, label: "Ouverture des votes dans" } : null;
    case "voting": return e.voteClosesAt ? { at: e.voteClosesAt, label: "Clôture des votes dans" } : null;
    case "closed": case "paused": return e.ceremonyAt ? { at: e.ceremonyAt, label: "Cérémonie dans" } : null;
    default: return null;
  }
}

export function phaseNotice(e: Ed | null, anyOpen: boolean): string | null {
  if (!e) return null;
  if (anyOpen) return "Les votes sont ouverts.";
  if (e.phase === "paused") return "Les votes sont suspendus.";
  if (e.phase === "closed") return "Les votes sont clos. Les lauréats seront révélés pendant la cérémonie.";
  if (e.phase === "results" || e.phase === "archived") return "Les lauréats sont révélés.";
  return "Les votes ouvriront prochainement.";
}
