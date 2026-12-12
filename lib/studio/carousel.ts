// Carrousels automatiques du Creative Studio. Construits seulement à partir de données
// publiques : archives officielles des éditions passées (data/awards-archive.ts) ou palmarès
// publié d'une édition en cours. Jamais à partir de résultats confidentiels.
import type { ArchiveEntry, ArchiveGroup } from "../../data/awards-archive";
import { ARCHIVE_GROUP_LABEL } from "../../data/awards-archive";
import { defaultSpec, type SlideSpec, type SlideRow } from "./spec";

const FAMILY_ORDER: ArchiveGroup[] = ["communaute", "chaos", "relations", "culture"];

const names = (e: ArchiveEntry) => (e.laureates ?? []).map((l) => l.name);
const joinFr = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} et ${xs[xs.length - 1]}`);
/** Ce qui est récompensé, en une ligne. */
export function entryValue(e: ArchiveEntry): string {
  if (e.kind === "oeuvre") return joinFr((e.works ?? []).map((w) => w.title));
  if (e.kind === "moment") return e.moment ?? joinFr(names(e));
  return joinFr(names(e));
}

function slide(template: string, patch: Partial<SlideSpec>): SlideSpec {
  return { ...defaultSpec(template), ...patch };
}

/**
 * Palmarès d'une année en carrousel : couverture, distinctions majeures, familles, récompenses
 * collectives, œuvres, Jaïze d'Or, conclusion. `publicIds` : membres dont la fiche est publique
 * (les autres sont cités par leur nom, sans portrait).
 */
export function palmaresCarousel(entries: readonly ArchiveEntry[], year: number, publicIds: ReadonlySet<number>): SlideSpec[] {
  const list = entries.filter((e) => e.year === year);
  if (!list.length) return [];
  const y = String(year);
  const ids = (e: ArchiveEntry) => (e.laureates ?? []).map((l) => l.id).filter((id): id is number => !!id && publicIds.has(id));
  const out: SlideSpec[] = [];

  out.push(slide("aw-annonce", { composition: "titre", kicker: "Guilde Otaku Awards", headline: `Palmarès ${y}`, sub: `${list.length} distinctions, une année de la Guilde.`, year: y }));

  // Distinctions majeures. Le Ballon d'Or a sa diapositive en or ; les autres titres d'un même
  // lauréat individuel sont réunis (« MVP · Homme de l'année ») au lieu de répéter le portrait.
  // Les compositions alternent (vedette, couverture) pour que le carrousel ne se répète pas.
  const majeures = list.filter((x) => x.group === "majeure");
  const solo = new Map<string, ArchiveEntry[]>();
  const order: (ArchiveEntry | string)[] = [];
  for (const e of majeures) {
    const m = ids(e);
    const individual = !(e.kind === "collectif" || e.kind === "co-laureats" || m.length > 1) && !/ballon/i.test(e.category);
    if (!individual) { order.push(e); continue; }
    const k = names(e).join("|") || e.category;
    if (!solo.has(k)) { solo.set(k, []); order.push(k); }
    solo.get(k)!.push(e);
  }
  let alt = 0;
  for (const item of order) {
    if (typeof item !== "string") {
      const e = item, m = ids(e);
      if (e.kind === "collectif" || e.kind === "co-laureats" || m.length > 1) {
        out.push(slide(e.kind === "co-laureats" ? "aw-co-laureats" : "aw-duo", { composition: m.length === 2 ? "duel" : "galerie", memberIds: m.slice(0, 8), kicker: e.category, headline: entryValue(e), sub: e.note ?? "", year: y }));
      } else {
        out.push(slide("aw-ballon-or", { composition: m.length ? "vedette" : "titre", memberIds: m.slice(0, 1), kicker: e.category, headline: entryValue(e), sub: e.note ?? "", year: y }));
      }
      continue;
    }
    const group = solo.get(item)!;
    const e = group[0], m = ids(e);
    const comp = !m.length ? "titre" : alt++ % 2 === 0 ? "affiche" : "vedette";
    const notes = group.map((x) => x.note).filter(Boolean);
    out.push(slide("aw-laureat", { composition: comp, memberIds: m.slice(0, 1), kicker: group.map((x) => x.category).join(" · "), headline: entryValue(e), sub: notes.join(" ") , year: y }));
  }

  // Récompenses collectives mises en avant (duo, couple, drama) : face-à-face, retirées des listes.
  const featured = list.filter((x) => x.group !== "majeure" && x.kind === "collectif" && ids(x).length === 2);
  const featuredSet = new Set(featured);

  // Familles : une liste par famille, découpée en pages équilibrées (jamais une ligne seule).
  for (const g of FAMILY_ORDER) {
    const fam = list.filter((x) => x.group === g && !featuredSet.has(x));
    if (!fam.length) continue;
    const rows: SlideRow[] = fam.map((e) => ({ label: e.category, value: entryValue(e), ...(ids(e).length ? { memberIds: ids(e).slice(0, 2) } : {}) }));
    const pages = Math.ceil(rows.length / 8);
    const per = Math.ceil(rows.length / pages);
    for (let p = 0; p < pages; p++) {
      out.push(slide("aw-palmares", { composition: "liste", kicker: pages > 1 ? `Palmarès ${p + 1}/${pages}` : "Palmarès", headline: ARCHIVE_GROUP_LABEL[g], rows: rows.slice(p * per, p * per + per), year: y }));
    }
  }

  for (const e of featured) {
    const tpl = /couple/i.test(e.category) ? "aw-couple" : /drama/i.test(e.category) ? "aw-drama" : "aw-duo";
    out.push(slide(tpl, { composition: "duel", memberIds: ids(e), kicker: e.category, headline: entryValue(e), sub: e.note ?? "", year: y }));
  }

  // Œuvres : une diapositive de titrage avec la liste des œuvres primées.
  const works = list.filter((x) => x.kind === "oeuvre");
  if (works.length) {
    out.push(slide("aw-anime", { composition: "titre", kicker: "Bunka", headline: "Les œuvres de l'année", sub: works.map((e) => `${e.category} : ${entryValue(e)}`).slice(0, 3).join(". "), year: y }));
  }

  // Hommage.
  for (const e of list.filter((x) => x.kind === "hommage")) {
    const m = ids(e);
    out.push(slide("aw-jaize-or", { composition: m.length ? "vedette" : "titre", memberIds: m.slice(0, 1), kicker: "Hommage annuel de la Guilde", headline: entryValue(e) || e.category, sub: e.note ?? "Hors compétition.", year: y }));
  }

  out.push(slide("aw-annonce", { composition: "titre", kicker: `Guilde Otaku Awards ${y}`, headline: "Merci à toute la Guilde", sub: "Tout le palmarès est dans le Hall of Fame du site.", year: y }));
  return out;
}
