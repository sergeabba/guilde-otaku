// Guilde Otaku Awards : dépouillement. Réservé au serveur (routes du propriétaire) : ce module
// ne doit jamais être importé par un composant client, car il produit les décomptes.
import type { Answer, Category, Nominee } from "./types";

if (typeof window !== "undefined") throw new Error("Le dépouillement est réservé au serveur.");

export interface TallyRow {
  /** Clé stable : n:<id> (nommé), c:<id> (option), p:<id>-<id> (duo composé), yes / no. */
  key: string;
  label: string;
  nomineeId: number | null;
  memberIds: number[];
  votes: number;
  /** Classement : total des points du barème. */
  points: number;
  /** Classement : nombre de fois à chaque place (index 0 = premières places). */
  places: number[];
  /** Pourcentage, une décimale (voir `method`). */
  pct: number;
  rank: number;
}

export interface Tally {
  categoryId: number;
  kind: Category["kind"];
  /** Bulletins ayant répondu à la catégorie, abstentions comprises. */
  answered: number;
  abstentions: number;
  /** Réponses exprimées (hors abstention). */
  expressed: number;
  /** Réponses dont tous les choix visaient un nommé retiré (comptées à part). */
  voided: number;
  rows: TallyRow[];
  /** Clés en tête après départage automatique (plusieurs = égalité non tranchée). */
  leaders: string[];
  tie: boolean;
  /** Égalité à trancher par le propriétaire (règle « owner »). */
  needsOwner: boolean;
  free: { text: string; count: number }[];
  method: string;
}

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : 0);

/** Explication du calcul, affichée telle quelle dans le tableau privé. */
export function methodText(c: Pick<Category, "kind" | "config">): string {
  const tie = c.config.tieBreak === "first_places"
    ? " En cas d'égalité de points, le nommé qui a le plus de premières places passe devant, puis le plus de deuxièmes places, et ainsi de suite ; si tout est égal, ex aequo."
    : c.config.tieBreak === "owner" ? " Une égalité en tête est signalée et tranchée par le propriétaire au moment de la validation, avec un motif enregistré." : " Une égalité en tête donne des lauréats ex aequo.";
  switch (c.kind) {
    case "single": return "Chaque bulletin exprimé donne une voix à un nommé. Pourcentage = voix du nommé / bulletins exprimés (abstentions exclues)." + tie;
    case "multi": return `Chaque bulletin peut soutenir de ${c.config.min} à ${c.config.max} nommés, une voix chacun. Pourcentage = part des bulletins exprimés qui ont choisi le nommé ; le total peut dépasser 100 %.` + tie;
    case "ranked": return `Classement de ${c.config.min} à ${c.config.max} places. Barème : ${c.config.points.map((p, i) => `${i + 1}${i ? "e" : "re"} place ${p} pt`).join(", ")}. Le score est la somme des points. Pourcentage = points du nommé / total des points distribués.` + tie;
    case "pair": return "Chaque bulletin compose un duo ou un groupe. Les compositions identiques sont regroupées, quel que soit l'ordre des membres. Pourcentage = voix de la composition / bulletins exprimés." + tie;
    case "yesno": return "Oui et non sont comptés séparément. Pourcentage = voix / bulletins exprimés (abstentions exclues)." + tie;
    case "choices": return c.config.max > 1 ? "Chaque bulletin peut cocher plusieurs options, une voix chacune. Pourcentage = part des bulletins exprimés qui ont choisi l'option." + tie : "Une voix par bulletin. Pourcentage = voix / bulletins exprimés." + tie;
    case "free": return "Les réponses libres sont regroupées quand elles sont identiques (sans tenir compte des majuscules, accents et espaces). Aucun pourcentage n'est calculé.";
  }
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

export function tally(c: Pick<Category, "id" | "kind" | "config">, nominees: Nominee[], answers: (Answer | null | undefined)[]): Tally {
  const live = new Map(nominees.filter((n) => !n.withdrawn).map((n) => [n.id, n]));
  const rows = new Map<string, TallyRow>();
  const row = (key: string, init: Omit<TallyRow, "key" | "votes" | "points" | "places" | "pct" | "rank">) => {
    let r = rows.get(key);
    if (!r) { r = { key, ...init, votes: 0, points: 0, places: [], pct: 0, rank: 0 }; rows.set(key, r); }
    return r;
  };
  const nomineeRow = (n: Nominee) => row(`n:${n.id}`, { label: n.title, nomineeId: n.id, memberIds: n.memberIds });
  // Tous les nommés figurent au tableau, même à zéro voix.
  if (["single", "multi", "ranked"].includes(c.kind)) for (const n of live.values()) nomineeRow(n);
  if (c.kind === "yesno") { row("yes", { label: "Oui", nomineeId: null, memberIds: [] }); row("no", { label: "Non", nomineeId: null, memberIds: [] }); }
  if (c.kind === "choices") for (const o of c.config.choices) row(`c:${o.id}`, { label: o.label, nomineeId: null, memberIds: [] });

  let answered = 0, abstentions = 0, expressed = 0, voided = 0, totalPoints = 0;
  const free = new Map<string, { text: string; count: number }>();
  for (const a of answers) {
    if (!a) continue;
    answered++;
    if ("abstain" in a) { abstentions++; continue; }
    if ("nominee" in a) {
      const n = live.get(a.nominee);
      if (!n) { voided++; continue; }
      expressed++; nomineeRow(n).votes++;
    } else if ("nominees" in a) {
      const kept = a.nominees.map((id) => live.get(id)).filter((n): n is Nominee => !!n);
      if (!kept.length) { voided++; continue; }
      expressed++; for (const n of kept) nomineeRow(n).votes++;
    } else if ("ranking" in a) {
      // Un nommé retiré sort du classement ; les suivants remontent d'une place.
      const kept = a.ranking.map((id) => live.get(id)).filter((n): n is Nominee => !!n);
      if (!kept.length) { voided++; continue; }
      expressed++;
      kept.forEach((n, i) => {
        const r = nomineeRow(n);
        const p = c.config.points[i] ?? 0;
        r.points += p; totalPoints += p; r.votes++;
        while (r.places.length <= i) r.places.push(0);
        r.places[i]++;
      });
    } else if ("members" in a) {
      const ms = a.members.map((id) => live.get(id)).filter((n): n is Nominee => !!n);
      if (ms.length !== a.members.length) { voided++; continue; }
      expressed++;
      const memberIds = ms.flatMap((n) => n.memberIds).sort((x, y) => x - y);
      const key = `p:${ms.map((n) => n.id).sort((x, y) => x - y).join("-")}`;
      row(key, { label: ms.map((n) => n.title).sort((x, y) => x.localeCompare(y)).join(" et "), nomineeId: null, memberIds }).votes++;
    } else if ("value" in a) {
      expressed++; row(a.value, { label: a.value === "yes" ? "Oui" : "Non", nomineeId: null, memberIds: [] }).votes++;
    } else if ("choices" in a) {
      const known = a.choices.filter((id) => rows.has(`c:${id}`));
      if (!known.length) { voided++; continue; }
      expressed++; for (const id of known) rows.get(`c:${id}`)!.votes++;
    } else if ("text" in a) {
      expressed++;
      const k = norm(a.text);
      const f = free.get(k) ?? { text: a.text, count: 0 };
      f.count++; free.set(k, f);
    }
  }

  const list = [...rows.values()];
  const score = (r: TallyRow) => (c.kind === "ranked" ? r.points : r.votes);
  for (const r of list) r.pct = c.kind === "ranked" ? pct(r.points, totalPoints) : pct(r.votes, expressed);
  const byPlaces = (a: TallyRow, b: TallyRow) => {
    for (let i = 0; i < Math.max(a.places.length, b.places.length); i++) {
      const d = (b.places[i] ?? 0) - (a.places[i] ?? 0);
      if (d) return d;
    }
    return 0;
  };
  const cmp = (a: TallyRow, b: TallyRow) => {
    const d = score(b) - score(a);
    if (d) return d;
    return c.kind === "ranked" && c.config.tieBreak === "first_places" ? byPlaces(a, b) : 0;
  };
  list.sort((a, b) => cmp(a, b) || a.label.localeCompare(b.label, "fr"));
  // Rang olympique : deux ex aequo partagent le rang, le suivant saute (1, 1, 3).
  list.forEach((r, i) => { r.rank = i > 0 && cmp(list[i - 1], r) === 0 ? list[i - 1].rank : i + 1; });

  const top = list.filter((r) => r.rank === 1 && score(r) > 0);
  const tie = top.length > 1;
  return {
    categoryId: c.id, kind: c.kind, answered, abstentions, expressed, voided,
    rows: c.kind === "free" ? [] : list,
    leaders: top.map((r) => r.key),
    tie,
    needsOwner: tie && c.config.tieBreak === "owner",
    free: [...free.values()].sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, "fr")),
    method: methodText(c),
  };
}

/** Export CSV agrégé (jamais de bulletin individuel). Séparateur « ; » pour Excel en français. */
export function tallyCsv(rows: { category: string; t: Tally }[]): string {
  // Une cellule qui commence par = + - @ serait lue comme une formule par un tableur.
  const q = (s: string | number) => { const v = typeof s === "string" && /^[=+\-@]/.test(s) ? `'${s}` : String(s); return `"${v.replace(/"/g, '""')}"`; };
  const out = [["Catégorie", "Rang", "Nommé ou option", "Voix", "Points", "Pourcentage", "Bulletins exprimés", "Abstentions", "Réponses annulées"].map(q).join(";")];
  for (const { category, t } of rows) {
    if (t.kind === "free") {
      for (const f of t.free) out.push([category, "", f.text, f.count, "", "", t.expressed, t.abstentions, t.voided].map(q).join(";"));
      continue;
    }
    for (const r of t.rows) out.push([category, r.rank, r.label, r.votes, t.kind === "ranked" ? r.points : "", `${r.pct.toLocaleString("fr-FR")} %`, t.expressed, t.abstentions, t.voided].map(q).join(";"));
  }
  return "﻿" + out.join("\r\n") + "\r\n";
}
