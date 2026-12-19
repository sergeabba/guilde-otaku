// Tests unitaires des opérations en masse des Awards (import, patch, statuts, nommés, clonage, Jaïze d'Or).
// Exécutés sur un dépôt en mémoire isolé : aucune écriture Supabase.
const FAKE_MEMBERS = [1, 2, 3, 4, 5].map((id) => ({
  id, name: `Membre ${id}`, first: `M${id}`, rank: "Membre", romaji: "", accent: "#c9a84c",
  anime: null, real: null, animePos: "50% 20%", realPos: "50% 20%", animeZoom: 1, realZoom: 1,
  series: null, awards: [], alias: null,
}));
jest.mock("../lib/awards/members", () => ({ awardsMembers: async () => FAKE_MEMBERS }));
jest.mock("../lib/revalidate-members", () => ({ revalidateMembers: () => undefined }));

import { emptyMem, memoryStore } from "../lib/awards/store";
import {
  AWARDS_2026_PRESET, exportCategoriesJson, parseCategoriesInput, parseNomineesInput,
} from "../lib/awards/presets";
import {
  adminBulkPatchCategories, adminBulkSaveCategories, adminBulkSaveNominees, adminBulkStatusCategories,
  adminCloneEditionCategories, adminReorderNominees, adminSaveCategory, adminSaveEdition,
} from "../lib/awards/server";

describe("presets et parseurs d'import", () => {
  it("contient 26 catégories officielles avec Jaïze d'Or honorifique", () => {
    expect(AWARDS_2026_PRESET).toHaveLength(26);
    expect(new Set(AWARDS_2026_PRESET.map((c) => c.slug)).size).toBe(26);
    const jaize = AWARDS_2026_PRESET.find((c) => c.slug === "jaize-d-or")!;
    expect(jaize.honorary).toBe(true);
    expect(jaize.family).toBe("hommage");
    expect(jaize.emblem).toBe("laurier");
  });

  it("parse du JSON, du CSV et du texte libre en détectant les doublons", () => {
    const json = parseCategoriesInput(JSON.stringify([
      { title: "Meilleur Arc", family: "culture", emblem: "ecran", candidate: "oeuvre" },
      { title: "meilleur arc", family: "culture" },
    ]));
    expect(json.items).toHaveLength(1);
    expect(json.duplicates).toEqual(["meilleur arc"]);

    const csv = parseCategoriesInput("titre;question;description;famille;embleme;candidature\nRoi du Quiz;Qui gagne ?;Le plus fort.;communaute;micro;membre", "csv");
    expect(csv.items).toHaveLength(1);
    expect(csv.items[0]).toMatchObject({ slug: "roi-du-quiz", family: "communaute", emblem: "micro", candidate: "membre" });

    const txt = parseCategoriesInput("Clash 2026 | Quel clash ? | Mémorable | chaos | eclair | groupe\nSeconde catégorie", "text");
    expect(txt.items).toHaveLength(2);
    expect(txt.items[0]).toMatchObject({ slug: "clash-2026", family: "chaos", candidate: "groupe" });
  });

  it("parse les nommés en texte libre avec détection de doublons", () => {
    const r = parseNomineesInput("Réplique A | Soirée 1\nréplique a | Doublon\nRéplique B | Soirée 2", "creation");
    expect(r.items).toHaveLength(2);
    expect(r.duplicates).toHaveLength(1);
  });
});

describe("opérations serveur en masse", () => {
  it("prévisualise (dryRun) puis crée/complète les 26 catégories sans ouvrir aucun vote", async () => {
    const store = memoryStore(emptyMem());
    const ed = await adminSaveEdition({ slug: "awards-2026", year: 2026, title: "Awards", status: "announced" }, store);
    await adminSaveCategory({ editionId: ed.id, slug: "couple-de-l-annee", title: "Couple de l'année", status: "draft" }, store);
    await adminSaveCategory({ editionId: ed.id, slug: "expression-de-l-annee", title: "expression de l'année", question: "Custom ?", description: "Perso", status: "draft" }, store);

    const dry = await adminBulkSaveCategories({ editionId: ed.id, items: AWARDS_2026_PRESET, mode: "fill", newStatus: "draft", dryRun: true }, store);
    expect(dry.dryRun).toBe(true);
    expect(dry.summary.created).toBe(25);
    expect(dry.summary.updated).toBe(1);
    expect(await store.categories(ed.id)).toHaveLength(2);
    expect(dry.plan.find((p) => p.slug === "mot-de-l-annee")?.warning).toMatch(/expression-de-l-annee/);

    const applied = await adminBulkSaveCategories({ editionId: ed.id, items: AWARDS_2026_PRESET, mode: "fill", newStatus: "draft", dryRun: false }, store);
    expect(applied.summary.created).toBe(25);
    const cats = await store.categories(ed.id);
    expect(cats).toHaveLength(27);
    expect(cats.every((c) => c.status === "draft")).toBe(true);
    const jaize = cats.find((c) => c.slug === "jaize-d-or")!;
    expect(jaize.config.honorary).toBe(true);
    expect(jaize.emblem).toBe("laurier");

    const couple = cats.find((c) => c.slug === "couple-de-l-annee")!;
    expect(couple.question).toBe("Quel est le couple de l'année ?");
    expect(couple.config.candidate).toBe("couple");

    // Idempotence
    const second = await adminBulkSaveCategories({ editionId: ed.id, items: AWARDS_2026_PRESET, mode: "fill", dryRun: false }, store);
    expect(second.summary.created).toBe(0);
    expect(second.summary.updated).toBe(0);

    // Export JSON propre
    expect(JSON.parse(exportCategoriesJson(cats))).toHaveLength(27);
  });

  it("refuse d'ouvrir les votes via l'import ou le changement de statut groupé", async () => {
    const store = memoryStore(emptyMem());
    const ed = await adminSaveEdition({ slug: "awards-2026", year: 2026, title: "Awards", status: "announced" }, store);
    await expect(adminBulkSaveCategories({ editionId: ed.id, items: [{ title: "Test", status: "open" }] }, store)).rejects.toThrow(/n'ouvre jamais/);
    const c = await adminSaveCategory({ editionId: ed.id, slug: "test", title: "Test", status: "draft" }, store);
    await expect(adminBulkStatusCategories({ editionId: ed.id, ids: [c.id], status: "open" }, store)).rejects.toThrow(/refusé/);
  });

  it("protège Jaïze d'Or contre les nominations et les votes", async () => {
    const store = memoryStore(emptyMem());
    const ed = await adminSaveEdition({ slug: "awards-2026", year: 2026, title: "Awards", status: "announced" }, store);
    const j = await adminSaveCategory({ editionId: ed.id, slug: "jaize-d-or", title: "Jaïze d'Or", status: "draft" }, store);
    expect(j.config.honorary).toBe(true);
    await expect(adminBulkSaveNominees({ categoryId: j.id, items: [{ kind: "member", memberIds: [1], title: "Membre 1" }] }, store)).rejects.toThrow(/honorifique/);
    const st = await adminBulkStatusCategories({ editionId: ed.id, ids: [j.id], status: "nominations" }, store);
    expect(st.updated).toBe(0);
    expect(st.skipped[0]).toMatch(/hommage/);
  });

  it("gère la modification groupée, les nommés en masse, leur ordre et le clonage vers une édition future", async () => {
    const store = memoryStore(emptyMem());
    const e26 = await adminSaveEdition({ slug: "awards-2026", year: 2026, title: "Awards", status: "draft" }, store);
    const c1 = await adminSaveCategory({ editionId: e26.id, slug: "cat-1", title: "Cat 1", status: "draft" }, store);
    const patch = await adminBulkPatchCategories({ editionId: e26.id, updates: [{ id: c1.id, question: "Nouvelle ?", family: "culture" }] }, store);
    expect(patch.updated).toBe(1);

    const noms = await adminBulkSaveNominees({
      categoryId: c1.id,
      items: [
        { kind: "member", memberIds: [1], title: "Membre 1" },
        { kind: "member", memberIds: [1], title: "Membre 1" },
        { kind: "member", memberIds: [2], title: "Membre 2" },
      ],
    }, store);
    expect(noms.created).toBe(2);
    expect(noms.skipped).toHaveLength(1);

    const list = await store.nominees([c1.id]);
    await adminReorderNominees({ categoryId: c1.id, order: [list[1].id, list[0].id] }, store);
    expect((await store.nominees([c1.id]))[0].id).toBe(list[1].id);

    const e27 = await adminSaveEdition({ slug: "awards-2027", year: 2027, title: "Awards", status: "draft" }, store);
    const cloned = await adminCloneEditionCategories({ fromEditionId: e26.id, toEditionId: e27.id }, store);
    expect(cloned.created).toBe(1);
    expect(await store.nominees((await store.categories(e27.id)).map((c) => c.id))).toHaveLength(0);
  });
});
