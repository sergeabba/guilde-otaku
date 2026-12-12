// DÉMONSTRATION ISOLÉE des Awards : données fictives, en mémoire, pour les tests et les captures.
// Ne fonctionne qu'en développement local avec AWARDS_DEMO=1 (voir demoEnabled) : jamais sur
// le site public ni sur un aperçu Vercel. Chaque catégorie est intitulée « Démonstration ».
// Les membres de l'annuaire servent seulement de nommés d'exemple ; aucune fiche n'est modifiée.
import { awardsMembers as studioMembers } from "./members";
import { parseConfig } from "./engine";
import { ballotKey, codeHash, codeHint, newCode } from "./secrets";
import { demoEnabled, resetDemoMemory, type AwardsStore } from "./store";
import type { Answer, BallotKind, Category, Nominee } from "./types";
import { ownerPublish, ownerResults, ownerValidate } from "./server";

if (typeof window !== "undefined") throw new Error("Réservé au serveur.");

export type DemoState = "soon" | "nominations" | "voting" | "closed" | "results" | "edition2026";

const day = 86_400_000;
const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

export async function seedDemo(state: DemoState, now = Date.now()): Promise<{ store: AwardsStore; codes: { label: string; code: string }[] }> {
  if (!demoEnabled()) throw new Error("Démonstration désactivée.");
  const store = resetDemoMemory();
  if (state === "edition2026") return { store: await seedEdition2026(store), codes: [] };
  const members = (await studioMembers()).filter((m) => m.anime || m.real);
  if (members.length < 8) throw new Error("Annuaire insuffisant pour la démonstration.");
  const pick = (i: number) => members[i % members.length];

  const e = await store.saveEdition({
    slug: "demo-2026", year: 2026, title: "Guilde Otaku Awards", tagline: "Démonstration : cérémonie fictive pour tester le module",
    intro: "Édition de démonstration. Les catégories, nommés, votes et résultats affichés ici sont fictifs et n'existent qu'en local.",
    rules: "Un code personnel par membre.\nUn bulletin par code, modifiable tant que la catégorie le permet.\nLes résultats restent secrets jusqu'à la cérémonie.",
    status: "voting", ceremonyAt: new Date(now + 21 * day).toISOString(), nominationsAt: new Date(now - 10 * day).toISOString(),
    voteOpensAt: new Date(now - 2 * day).toISOString(), voteClosesAt: new Date(now + 9 * day).toISOString(), accent: "#d9b45a", romaji: "Hyōshō",
  });

  const cat = async (slug: string, title: string, kind: BallotKind, question: string, description: string, emblem: string, config: Record<string, unknown> = {}) =>
    store.saveCategory({ editionId: e.id, slug, title: `Démonstration : ${title}`, kind, question, description, emblem, config: parseConfig(kind, config), status: "open" });
  const nom = (c: Category, p: Partial<Nominee>, i: number) => store.saveNominee({ categoryId: c.id, position: i, kind: "member", memberIds: [], title: "", subtitle: "", description: "", imageUrl: null, linkUrl: null, withdrawn: false, ...p });
  const memberNom = (c: Category, i: number, m = pick(i)) => nom(c, { kind: "member", memberIds: [m.id], title: m.name, subtitle: m.rank, description: "Nomination d'exemple (démonstration)." }, i);

  const cats: Category[] = [];
  const c1 = await cat("figure", "Figure de l'année", "single", "Qui a le plus marqué la Guilde cette année ?", "Catégorie d'exemple à choix unique.", "couronne");
  for (let i = 0; i < 5; i++) await memberNom(c1, i);
  const c2 = await cat("revelation", "Révélation", "multi", "Choisis jusqu'à trois révélations.", "Catégorie d'exemple à choix multiples (1 à 3).", "etoile", { min: 1, max: 3 });
  for (let i = 5; i < 11; i++) await memberNom(c2, i - 5, pick(i));
  const c3 = await cat("podium", "Podium des animateurs", "ranked", "Classe tes trois animateurs préférés.", "Catégorie d'exemple en classement (3, 2, 1 points).", "podium", { min: 3, max: 3, points: [3, 2, 1], tieBreak: "first_places" });
  for (let i = 11; i < 16; i++) await memberNom(c3, i - 11, pick(i));
  const c4 = await cat("duo", "Duo de l'année", "single", "Quel duo a porté la Guilde ?", "Catégorie d'exemple avec des duos et un groupe.", "duo");
  await nom(c4, { kind: "duo", memberIds: [pick(0).id, pick(1).id], title: `${pick(0).first} et ${pick(1).first}`, description: "Duo d'exemple (démonstration)." }, 0);
  await nom(c4, { kind: "duo", memberIds: [pick(2).id, pick(3).id], title: `${pick(2).first} et ${pick(3).first}`, description: "Duo d'exemple (démonstration)." }, 1);
  await nom(c4, { kind: "group", memberIds: [pick(4).id, pick(5).id, pick(6).id], title: `${pick(4).first}, ${pick(5).first} et ${pick(6).first}`, description: "Groupe d'exemple (démonstration)." }, 2);
  const c5 = await cat("anime", "Anime de l'année", "single", "Quel anime a le plus animé les discussions ?", "Catégorie d'exemple avec des œuvres (nommés personnalisés).", "ecran");
  for (const [i, t] of ["Œuvre fictive A", "Œuvre fictive B", "Œuvre fictive C"].entries()) await nom(c5, { kind: "anime", title: t, subtitle: "Exemple", description: "Titre fictif de démonstration." }, i);
  const c6 = await cat("format", "Format de la cérémonie", "choices", "Quel format préfères-tu pour la soirée ?", "Question d'exemple à choix personnalisés.", "micro", { choices: [{ id: "live", label: "En direct" }, { id: "video", label: "Vidéo montée" }, { id: "both", label: "Les deux" }], min: 1, max: 1 });
  const c7 = await cat("reconduire", "Reconduire les Awards", "yesno", "Faut-il refaire les Awards l'an prochain ?", "Question d'exemple oui / non.", "sceau");
  const c8 = await cat("mot", "Le mot de la fin", "free", "Un message pour la Guilde (facultatif) ?", "Réponse libre d'exemple, jamais publiée.", "plume", { maxLength: 200 });
  cats.push(c1, c2, c3, c4, c5, c6, c7, c8);
  // Hommage (Jaïze d'Or) : distinction honorifique, sans nommé ni scrutin, jamais dans les bulletins.
  await store.saveCategory({ editionId: e.id, slug: "jaize-d-or", title: "Démonstration : Jaïze d'Or", kind: "single", question: "", description: "Hommage annuel de démonstration : remis pendant la cérémonie, sans vote.", emblem: "laurier", config: parseConfig("single", { honorary: true, family: "hommage" }), status: "announced" });

  // Votants fictifs (les étiquettes ne désignent personne).
  const codes: { label: string; code: string }[] = [];
  for (let i = 1; i <= 14; i++) {
    const code = newCode();
    await store.addVoter({ editionId: e.id, memberId: null, label: `Votant de démonstration ${i}`, codeHash: codeHash(e.id, code), codeHint: codeHint(code) });
    codes.push({ label: `Votant de démonstration ${i}`, code });
  }

  if (state === "closed" || state === "results") {
    const r = rng(7);
    const ns = await store.nominees(cats.map((c) => c.id));
    const of = (c: Category) => ns.filter((n) => n.categoryId === c.id);
    const shuffle = <T,>(a: T[]) => [...a].sort(() => r() - 0.5);
    for (const v of codes.slice(0, 11)) {
      const answers: Record<number, Answer | null> = {};
      answers[c1.id] = r() < 0.08 ? { abstain: true } : { nominee: of(c1)[Math.floor(r() ** 1.6 * of(c1).length)].id };
      answers[c2.id] = { nominees: shuffle(of(c2)).slice(0, 1 + Math.floor(r() * 3)).map((n) => n.id) };
      answers[c3.id] = { ranking: shuffle(of(c3)).slice(0, 3).map((n) => n.id) };
      answers[c4.id] = { nominee: of(c4)[Math.floor(r() * of(c4).length)].id };
      answers[c5.id] = { nominee: of(c5)[Math.floor(r() ** 1.4 * 3)].id };
      answers[c6.id] = { choices: [["live", "video", "both"][Math.floor(r() * 3)]] };
      answers[c7.id] = { value: r() < 0.8 ? "yes" : "no" };
      answers[c8.id] = r() < 0.5 ? { text: ["Merci à tous", "Vivement l'an prochain", "merci à tous"][Math.floor(r() * 3)] } : null;
      await store.cast(e.id, codeHash(e.id, v.code), ballotKey(e.id, v.code), answers);
    }
    await store.saveEdition({ id: e.id, status: "closed", voteClosesAt: new Date(now - 1 * day).toISOString(), voteOpensAt: new Date(now - 12 * day).toISOString() });
    for (const c of cats) await store.saveCategory({ id: c.id, editionId: e.id, status: "closed" });
  }
  if (state === "results") {
    // Lauréats fictifs = tête du décompte fictif (validés puis publiés comme le ferait le propriétaire).
    const r = await ownerResults(e.id, store);
    for (const x of r.categories) {
      if (x.category.kind === "free" || !x.tally.leaders.length) continue;
      await ownerValidate({ categoryId: x.category.id, winnerKeys: x.tally.leaders, mention: "Exemple de mention (démonstration)", message: "Message d'exemple affiché au moment de la révélation.", showPercent: x.category.id === c1.id }, store);
      await ownerPublish({ categoryId: x.category.id }, store);
    }
    await store.saveEdition({ id: e.id, status: "results", ceremonyAt: new Date(now - 1 * day).toISOString() });
  }
  if (state === "soon") {
    await store.saveEdition({ id: e.id, status: "announced", nominationsAt: new Date(now + 6 * day).toISOString(), voteOpensAt: new Date(now + 10 * day).toISOString(), voteClosesAt: new Date(now + 20 * day).toISOString(), ceremonyAt: new Date(now + 30 * day).toISOString() });
    for (const c of cats) await store.saveCategory({ id: c.id, editionId: e.id, status: "announced" });
  }
  if (state === "nominations") {
    await store.saveEdition({ id: e.id, status: "nominations", voteOpensAt: new Date(now + 3 * day).toISOString(), voteClosesAt: new Date(now + 14 * day).toISOString() });
    for (const c of cats) await store.saveCategory({ id: c.id, editionId: e.id, status: "announced" });
  }
  return { store, codes };
}

/**
 * Reproduit en mémoire ce que crée la migration 2026-12-09_awards_2026_categories.sql (édition
 * « announced », 13 catégories publiques et Jaïze d'Or en brouillon ; MVP fusionné avec le Ballon d'Or), sans nommé, sans date, sans
 * vote : pour vérifier l'affichage réel avant que la migration ne soit lancée.
 */
async function seedEdition2026(store: AwardsStore): Promise<AwardsStore> {
  const { readFile } = await import("node:fs/promises");
  const sql = await readFile(`${process.cwd()}/scripts/migrations/2026-12-09_awards_2026_categories.sql`, "utf8");
  const q = (v: string) => v.replace(/''/g, "'");
  const e = await store.saveEdition({
    slug: "awards-2026", year: 2026, title: "Guilde Otaku Awards", tagline: "La cérémonie annuelle de la Guilde.",
    intro: "Les catégories de l'édition 2026 sont annoncées. Les nominations et l'ouverture des votes suivront.",
    status: "announced", accent: "#d7332b", romaji: "Hyōshō",
  });
  const row = /\((\d+),\s*'((?:[^']|'')+)',\s*'((?:[^']|'')+)',\s*'(\w+)',\s*'(\w+)',\s*'((?:[^']|'')+)',\s*'((?:[^']|'')+)'\)/g;
  for (const m of sql.matchAll(row)) {
    await store.saveCategory({
      editionId: e.id, position: Number(m[1]), slug: m[2], title: q(m[3]), emblem: m[4], status: m[5] as Category["status"],
      kind: "single", question: q(m[6]), description: q(m[7]), config: parseConfig("single", {}),
    });
  }
  return store;
}
