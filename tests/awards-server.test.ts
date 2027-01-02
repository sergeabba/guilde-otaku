// Awards : secrets, palmarès, Hall of Fame et règles serveur (dépôt en mémoire, données fictives).
process.env.AWARDS_CODE_PEPPER = "pepper-de-test-0123456789-abcdefghijklmnop";
process.env.AWARDS_OWNER_SECRET = "phrase-proprietaire-de-test-123";
process.env.ADMIN_PASSWORD = "mot-de-passe-admin-de-test";

const FAKE_MEMBERS = [1, 2, 3, 4, 5, 6, 7].map((id) => ({
  id, name: `Membre fictif ${id}`, first: `M${id}`, rank: "Recrue", romaji: "", accent: "#c9a84c", anime: null, real: null,
  animePos: "50% 20%", realPos: "50% 20%", animeZoom: 1, realZoom: 1, series: null, awards: [], alias: null,
}));
jest.mock("../lib/awards/members", () => ({ awardsMembers: async () => FAKE_MEMBERS }));
jest.mock("../lib/revalidate-members", () => ({ revalidateMembers: () => undefined }));
// Rendu d'image remplacé : on vérifie ce qui lui est transmis, pas les pixels.
const posterCalls: unknown[] = [];
jest.mock("../lib/awards/poster", () => ({
  posterModel: jest.requireActual("../lib/awards/poster").posterModel,
  POSTER_FORMATS: { post: [1080, 1350], story: [1080, 1920], wall: [1920, 1080] },
  renderPoster: async (i: unknown) => { posterCalls.push(i); return Buffer.from("png"); },
}));

import {
  ballotKey, checkOwnerSecret, codeHash, createOwnerSession, createVoterSession, newCode, normalizeCode, ownerConfigIssue,
  readVoterSession, verifyOwnerSession, CODE_RE,
} from "../lib/awards/secrets";
import { withAward } from "../lib/awards/palmares";
import { hallOfFame, hallYears } from "../lib/awards/hall";
import { emptyMem, memoryStore, type AwardsStore } from "../lib/awards/store";
import {
  AwardsError, adminAddVoters, adminDeleteNominee, adminRenewVoter, adminRevokeVoter, adminSaveCategory, adminSaveEdition, adminSaveNominee,
  adminState, adminSaveNomineesBulk, ownerPublish, ownerResults, ownerSyncPalmares, ownerValidate, publicAwards, voterCast, voterLogin, voterMe,
} from "../lib/awards/server";

const day = 86_400_000;

describe("secrets", () => {
  it("génère des codes lisibles et les normalise", () => {
    const c = newCode();
    expect(c).toMatch(CODE_RE);
    expect(normalizeCode(c.toLowerCase().replace(/-/g, " "))).toBe(c);
    expect(normalizeCode("GO-AAAA-BBBB-CCC0")).toBeNull();
    expect(normalizeCode(42)).toBeNull();
  });
  it("sépare l'empreinte du votant de la clé du bulletin", () => {
    const c = newCode();
    expect(codeHash(1, c)).not.toBe(ballotKey(1, c));
    expect(codeHash(1, c)).not.toBe(codeHash(2, c));
    expect(codeHash(1, c)).toMatch(/^[0-9a-f]{64}$/);
  });
  it("signe la session propriétaire et refuse une session falsifiée ou expirée", () => {
    const t = createOwnerSession()!;
    expect(verifyOwnerSession(t)).toBe(true);
    expect(verifyOwnerSession(t.slice(0, -2) + "AA")).toBe(false);
    expect(verifyOwnerSession(t, Date.now() + 3 * 3600_000)).toBe(false);
    expect(checkOwnerSecret("phrase-proprietaire-de-test-123")).toBe(true);
    expect(checkOwnerSecret("mot-de-passe-admin-de-test")).toBe(false);
  });
  it("exige une phrase propriétaire distincte du mot de passe admin", () => {
    const prev = process.env.AWARDS_OWNER_SECRET;
    process.env.AWARDS_OWNER_SECRET = process.env.ADMIN_PASSWORD;
    expect(ownerConfigIssue()).toMatch(/différente/);
    expect(createOwnerSession()).toBeNull();
    process.env.AWARDS_OWNER_SECRET = prev;
  });
  it("refuse une session de votant modifiée", () => {
    const s = { editionId: 1, voterId: 2, codeHash: "a".repeat(64), ballotKey: "b".repeat(64) };
    const t = createVoterSession(s);
    expect(readVoterSession(t)).toEqual(s);
    expect(readVoterSession(t.replace(".2.", ".3."))).toBeNull();
  });
});

describe("palmarès", () => {
  it("ajoute sans doublon et garde l'ancienne distinction unique", () => {
    const a = withAward(undefined, "JAIZE D'OR", { title: "Figure de l'année 2026", year: 2026 });
    expect(a.awards).toEqual([{ title: "JAIZE D'OR" }, { title: "Figure de l'année 2026", year: 2026 }]);
    const b = withAward(a.awards, "JAIZE D'OR", { title: "figure de l'annee 2026", year: 2026 });
    expect(b.added).toBe(false);
    expect(b.awards).toHaveLength(2);
  });
  it("refuse au-delà de 20 distinctions", () => {
    const full = Array.from({ length: 20 }, (_, i) => ({ title: `T${i}` }));
    expect(() => withAward(full, null, { title: "Nouveau" })).toThrow(/20/);
  });
});

describe("Hall of Fame", () => {
  const ms = [
    { id: 1, name: "Saske Kun", awards: [{ title: "FEMME DE L'ANNÉE 2025", year: 2025 }, { title: "RECRUE DE L'ANNÉE 2024", year: 2024 }] },
    { id: 2, name: "Jaize Ben", awards: [{ title: "JAIZE D'OR" }] },
    { id: 3, name: "Oxance", awards: [{ title: "Duo de l'année", with: [4] }] },
    { id: 4, name: "Bvsh", awards: [{ title: "Duo de l'année", with: [3] }] },
    { id: 5, name: "Remy", awards: [{ title: "ANTAGONISTE DE L'ANNÉE 2025" }] },
  ];
  const h = hallOfFame(ms, []);
  it("garde les intitulés exacts et ne date que ce qui est daté", () => {
    expect(h.find((e) => e.title === "JAIZE D'OR")!.year).toBeNull();
    expect(h.find((e) => e.title === "ANTAGONISTE DE L'ANNÉE 2025")).toMatchObject({ year: 2025, yearFrom: "intitule" });
    expect(h.find((e) => e.title === "FEMME DE L'ANNÉE 2025")).toMatchObject({ yearFrom: "fiche" });
  });
  it("compte une distinction collective une seule fois", () => {
    const duo = h.filter((e) => e.family === "duo de l'annee");
    expect(duo).toHaveLength(1);
    expect(duo[0]).toMatchObject({ memberIds: [3, 4], collective: true });
  });
  it("range les non datées à la fin", () => {
    expect(hallYears(h)).toEqual([2025, 2024, null]);
    expect(h[h.length - 1].year).toBeNull();
  });
});

// ── Règles serveur ───────────────────────────────────────────────────────────
async function setup(store: AwardsStore, opts: { allowChange?: boolean } = {}) {
  const now = Date.now();
  const e = await adminSaveEdition({ slug: "test-26", year: 2026, title: "Awards test", voteOpensAt: new Date(now - day).toISOString(), voteClosesAt: new Date(now + day).toISOString() }, store);
  const c = await adminSaveCategory({ editionId: e.id, slug: "figure", title: "Figure", question: "Qui ?", kind: "single", config: { allowChange: opts.allowChange ?? true } }, store);
  const n1 = await adminSaveNominee({ categoryId: c.id, kind: "member", memberIds: [1], title: "Membre fictif 1" }, store);
  const n2 = await adminSaveNominee({ categoryId: c.id, kind: "member", memberIds: [2], title: "Membre fictif 2" }, store);
  const n3 = await adminSaveNominee({ categoryId: c.id, kind: "duo", memberIds: [3, 4], title: "Duo fictif" }, store);
  return { e, c, n1, n2, n3 };
}
async function open(store: AwardsStore, eId: number, cId: number) {
  await adminSaveCategory({ editionId: eId, id: cId, status: "open" }, store);
  await adminSaveEdition({ id: eId, status: "voting" }, store);
}
async function voter(store: AwardsStore, eId: number, memberId: number) {
  const { created } = await adminAddVoters({ editionId: eId, memberIds: [memberId] }, store);
  const { session } = await voterLogin(created[0].code, "test-26", store);
  return { session, code: created[0].code, id: created[0].voter.id };
}
const leak = (o: unknown) => JSON.stringify(o);

describe("serveur des Awards", () => {
  let store: AwardsStore;
  beforeEach(() => { store = memoryStore(emptyMem()); });

  it("affiche les nominations 2026 avant ouverture des votes", async () => {
    const { e, c } = await setup(store);
    await adminSaveCategory({ editionId: e.id, id: c.id, status: "announced" }, store);
    await adminSaveEdition({ id: e.id, status: "announced" }, store);
    const p = await publicAwards(null, store);
    expect(p.edition?.phase).toBe("soon");
    expect(p.categories[0].nominees).toHaveLength(3);

    // Les autres éditions conservent leur règle de visibilité.
    const editions = await store.editions();
    await store.saveEdition({ id: editions[0].id, year: 2025 });
    const previous = await publicAwards(null, store);
    expect(previous.categories[0].nominees).toBeNull();
  });

  it("n'expose aucun décompte au public pendant le scrutin", async () => {
    const { e, c, n1 } = await setup(store);
    await open(store, e.id, c.id);
    const v = await voter(store, e.id, 5);
    await voterCast(v.session, { [c.id]: { nominee: n1.id } }, store);
    const s = leak(await publicAwards(null, store));
    // « points » n'apparaît que comme barème des règles (tableau), jamais comme score.
    for (const k of ["\"votes\"", "\"pct\"", "answered", "tally", "leaders", "codeHash", "ballot", "expressed", "abstentions"]) expect(s).not.toContain(k);
    expect(s).not.toMatch(/"points":\d/);
    expect(s).not.toContain(v.code);
  });

  it("refuse un code inconnu ou révoqué avec le même message", async () => {
    const { e, c } = await setup(store);
    await open(store, e.id, c.id);
    await expect(voterLogin("GO-AAAA-BBBB-CCCC", "test-26", store)).rejects.toThrow("Ce code n'est pas valable");
    const { created } = await adminAddVoters({ editionId: e.id, memberIds: [5] }, store);
    await adminRevokeVoter({ id: created[0].voter.id }, store);
    await expect(voterLogin(created[0].code, "test-26", store)).rejects.toThrow("Ce code n'est pas valable");
  });

  it("garde un seul bulletin par code et applique le verrou de modification", async () => {
    const { e, c, n1, n2 } = await setup(store, { allowChange: false });
    await open(store, e.id, c.id);
    const v = await voter(store, e.id, 5);
    await voterCast(v.session, { [c.id]: { nominee: n1.id } }, store);
    await expect(voterCast(v.session, { [c.id]: { nominee: n2.id } }, store)).rejects.toThrow(/ne peut plus être modifiée/);
    expect((await voterMe(v.session, store)).answers).toEqual({ [c.id]: { nominee: n1.id } });
    // Se reconnecter avec le même code redonne le même bulletin, pas un nouveau.
    const again = await voterLogin(v.code, "test-26", store);
    expect(again.session.ballotKey).toBe(v.session.ballotKey);
    expect(await store.ballotCount(e.id)).toBe(1);
  });

  it("permet la modification quand la catégorie l'autorise", async () => {
    const { e, c, n1, n2 } = await setup(store);
    await open(store, e.id, c.id);
    const v = await voter(store, e.id, 5);
    await voterCast(v.session, { [c.id]: { nominee: n1.id } }, store);
    const r = await voterCast(v.session, { [c.id]: { nominee: n2.id } }, store);
    expect(r).toMatchObject({ added: 0, changed: 1 });
    expect(await store.categoryAnswers(c.id)).toEqual([{ nominee: n2.id }]);
  });

  it("refuse les réponses invalides, le vote pour soi et un nommé retiré", async () => {
    const { e, c, n1, n3 } = await setup(store);
    await open(store, e.id, c.id);
    const v = await voter(store, e.id, 3);
    const err = async (a: unknown) => { try { await voterCast(v.session, { [c.id]: a }, store); return null; } catch (x) { return (x as AwardsError & { fields?: Record<number, string> }).fields?.[c.id] ?? (x as Error).message; } };
    expect(await err({ nominee: 999 })).toMatch(/n'existe pas/);
    expect(await err({ nominee: n1.id, extra: 1 })).toMatch(/Choisis un nommé/);
    expect(await err({ nominee: n3.id })).toMatch(/soi-même/);
    await adminSaveNominee({ categoryId: c.id, id: n1.id, withdrawn: true }, store);
    expect(await err({ nominee: n1.id })).toMatch(/retiré/);
  });

  it("refuse un vote tardif, même si le statut est resté « vote »", async () => {
    const { e, c, n1 } = await setup(store);
    await open(store, e.id, c.id);
    const v = await voter(store, e.id, 5);
    await adminSaveEdition({ id: e.id, voteClosesAt: new Date(Date.now() - 1000).toISOString(), voteOpensAt: new Date(Date.now() - 2 * day).toISOString() }, store);
    await expect(voterCast(v.session, { [c.id]: { nominee: n1.id } }, store)).rejects.toThrow(/pas ouvert/);
    // Et la base (ici le dépôt en mémoire) refait le contrôle elle-même.
    await expect(store.cast(e.id, v.session.codeHash, v.session.ballotKey, { [c.id]: { nominee: n1.id } })).rejects.toMatchObject({ code: "closed" });
  });

  it("interdit un second code à un membre qui a déjà voté", async () => {
    const { e, c, n1 } = await setup(store);
    await open(store, e.id, c.id);
    const v = await voter(store, e.id, 5);
    await voterCast(v.session, { [c.id]: { nominee: n1.id } }, store);
    await expect(adminRenewVoter({ id: v.id }, store)).rejects.toThrow(/voter deux fois/);
    await adminRevokeVoter({ id: v.id }, store);
    const r = await adminAddVoters({ editionId: e.id, memberIds: [5] }, store);
    expect(r.created).toHaveLength(0);
    expect(r.skipped[0].reason).toMatch(/déjà voté/);
  });

  it("ne donne à l'admin ni décompte ni code", async () => {
    const { e, c, n1 } = await setup(store);
    await open(store, e.id, c.id);
    const v = await voter(store, e.id, 5);
    await voterCast(v.session, { [c.id]: { nominee: n1.id } }, store);
    const s = leak(await adminState(e.id, store));
    expect(s).not.toContain("codeHash");
    expect(s).not.toContain(v.code);
    expect(s).not.toContain("\"votes\"");
    expect(s).toContain("\"answered\":1");
  });

  it("valide, signale l'écart au décompte et ne publie qu'après publication explicite", async () => {
    const { e, c, n1, n2 } = await setup(store);
    await open(store, e.id, c.id);
    for (const [m, n] of [[5, n1], [6, n1], [7, n2]] as const) { const v = await voter(store, e.id, m); await voterCast(v.session, { [c.id]: { nominee: n.id } }, store); }
    await expect(ownerValidate({ categoryId: c.id, winnerKeys: [`n:${n1.id}`] }, store)).rejects.toThrow(/Ferme/);
    await adminSaveEdition({ id: e.id, status: "closed" }, store);
    await adminSaveCategory({ editionId: e.id, id: c.id, status: "closed" }, store);
    const r = await ownerResults(e.id, store);
    expect(r.categories[0].tally.leaders).toEqual([`n:${n1.id}`]);
    expect(r.participation).toMatchObject({ authorised: 3, voted: 3, rate: 100 });
    await expect(ownerValidate({ categoryId: c.id, winnerKeys: [`n:${n2.id}`] }, store)).rejects.toThrow(/motif/);
    await ownerValidate({ categoryId: c.id, winnerKeys: [`n:${n1.id}`] }, store);
    expect((await publicAwards(null, store)).categories[0].winner).toBeNull();
    await ownerPublish({ categoryId: c.id }, store);
    const w = (await publicAwards(null, store)).categories[0].winner!;
    expect(w.nomineeIds).toEqual([n1.id]);
    expect(w.pct).toBeNull();
    // Podium publié par défaut : la 2e place, sans voix ni pourcentage.
    expect(w.podium).toEqual([{ place: 2, nomineeIds: [n2.id], memberIds: [], label: null, exAequo: false }]);
    expect(JSON.stringify(w.podium)).not.toMatch(/votes|pct|points/);
    // Podium décoché : seul le lauréat sort.
    await ownerPublish({ categoryId: c.id, publish: false }, store);
    await ownerValidate({ categoryId: c.id, winnerKeys: [`n:${n1.id}`], showPodium: false }, store);
    await ownerPublish({ categoryId: c.id }, store);
    expect((await publicAwards(null, store)).categories[0].winner!.podium).toEqual([]);
  });

  it("enregistre et reprend deux notes vocales sans doublon", async () => {
    const { e } = await setup(store);
    const c = await adminSaveCategory({
      editionId: e.id,
      slug: "note-vocale-de-l-annee",
      title: "Note vocale de l'année",
      question: "Quelle note ?",
      kind: "single",
      status: "announced"
    }, store);

    const items = ["audio-test-a", "audio-test-b"].map(title => ({
      title,
      kind: "music",
      memberIds: [1],
      linkUrl: "/api/awards/voice?path=awards-voices%2F" +
        title + ".mp3&cat=" + c.id
    }));

    const first = await adminSaveNomineesBulk({
      categoryId: c.id, items
    }, store);

    expect(first.nominees).toHaveLength(2);

    const retry = await adminSaveNomineesBulk({
      categoryId: c.id, items
    }, store);

    expect(retry.added).toBe(0);
    expect((await store.nominees([c.id]))).toHaveLength(2);
    expect((await store.categories(e.id)).find(
      x => x.id === c.id
    )?.status).toBe("announced");
  });

  it("permet de choisir la publication du classement sans changer le statut du scrutin", async () => {
    const { e, c } = await setup(store);
    const saved = await adminSaveCategory({
      editionId: e.id,
      id: c.id,
      publishRanking: true
    }, store);

    expect(saved.config.publishRanking).toBe(true);
    expect(saved.status).toBe(c.status);

    const cleared = await adminSaveCategory({
      editionId: e.id,
      id: c.id,
      publishRanking: false
    }, store);

    expect(!!cleared.config.publishRanking).toBe(false);
    expect(cleared.status).toBe(c.status);
    expect((await publicAwards(null, store)).categories
      .every(x => x.winner === null)).toBe(true);
  });

  it("affiches confidentielles : seulement les catégories validées, sans rien publier", async () => {
    const { ownerPosterList, renderOwnerPoster, cleanSub } = await import("../lib/awards/owner-posters");
    const { e, c, n1, n2 } = await setup(store);
    await open(store, e.id, c.id);
    for (const [m, n] of [[5, n1], [6, n1], [7, n2]] as const) { const v = await voter(store, e.id, m); await voterCast(v.session, { [c.id]: { nominee: n.id } }, store); }
    await adminSaveEdition({ id: e.id, status: "closed" }, store);
    await adminSaveCategory({ editionId: e.id, id: c.id, status: "closed" }, store);
    expect((await ownerPosterList(e.id, store)).items[0]).toMatchObject({ state: "a-valider", winner: null });
    await expect(renderOwnerPoster(e.id, c.id, { format: "post", face: "anime", origin: "http://x" }, store)).rejects.toThrow(/pas encore validée/);
    await ownerValidate({ categoryId: c.id, winnerKeys: [`n:${n1.id}`] }, store);
    const it0 = (await ownerPosterList(e.id, store)).items[0];
    expect(it0).toMatchObject({ state: "pret", published: false, winner: n1.title });
    posterCalls.length = 0;
    await renderOwnerPoster(e.id, c.id, { format: "story", face: "anime", origin: "http://x", sub: "Ligne perso" }, store);
    const call = posterCalls[0] as { winner: boolean; sub: string; category: { winner: { nomineeIds: number[]; pct: number | null } } };
    expect(call).toMatchObject({ winner: true, sub: "Ligne perso" });
    expect(call.category.winner.nomineeIds).toEqual([n1.id]);
    expect(call.category.winner.pct).toBeNull();
    // Toujours rien de public après génération.
    expect((await publicAwards(null, store)).categories[0].winner).toBeNull();
    expect(() => cleanSub("賞")).toThrow(/Rōmaji/);
    expect(cleanSub(" a\u0001b ")).toBe("a b");
  });

  it("ne publie pas si le décompte a changé depuis la validation", async () => {
    const { e, c, n1, n2 } = await setup(store);
    await open(store, e.id, c.id);
    for (const [m, n] of [[5, n1], [6, n2]] as const) { const v = await voter(store, e.id, m); await voterCast(v.session, { [c.id]: { nominee: n.id } }, store); }
    await adminSaveEdition({ id: e.id, status: "closed" }, store);
    await adminSaveCategory({ editionId: e.id, id: c.id, status: "closed" }, store);
    const t = (await ownerResults(e.id, store)).categories[0].tally;
    expect(t.tie).toBe(true);
    await ownerValidate({ categoryId: c.id, winnerKeys: t.leaders }, store);
    await adminSaveNominee({ categoryId: c.id, id: n2.id, withdrawn: true }, store);
    await expect(ownerPublish({ categoryId: c.id }, store)).rejects.toThrow(/a changé/);
  });

  it("protège la composition des nommés une fois le scrutin ouvert", async () => {
    const { e, c, n1 } = await setup(store);
    await open(store, e.id, c.id);
    await expect(adminDeleteNominee({ categoryId: c.id, id: n1.id }, store)).rejects.toThrow(/retire/);
    await expect(adminSaveNominee({ categoryId: c.id, id: n1.id, memberIds: [2] }, store)).rejects.toThrow(/composition/);
    await expect(adminSaveCategory({ editionId: e.id, id: c.id, config: { allowChange: false } }, store)).rejects.toThrow(/ne changent plus/);
  });

  it("simule le palmarès en démonstration, sans toucher aux fiches", async () => {
    const { e, c, n3 } = await setup(store);
    await open(store, e.id, c.id);
    const v = await voter(store, e.id, 5);
    await voterCast(v.session, { [c.id]: { nominee: n3.id } }, store);
    await adminSaveEdition({ id: e.id, status: "closed" }, store);
    await adminSaveCategory({ editionId: e.id, id: c.id, status: "closed" }, store);
    await ownerValidate({ categoryId: c.id, winnerKeys: [`n:${n3.id}`] }, store);
    await expect(ownerSyncPalmares({ categoryId: c.id }, store)).rejects.toThrow(/publié/);
    await ownerPublish({ categoryId: c.id }, store);
    const r = await ownerSyncPalmares({ categoryId: c.id }, store);
    expect(r.demo).toBe(true);
    expect(r.award).toEqual({ title: "Figure 2026", year: 2026, with: [3, 4] });
    expect(r.report.map((x) => x.memberId)).toEqual([3, 4]);
  });
});


it("vote public évolutif et clôture globale", async () => {
  const store = memoryStore(emptyMem());
  const { e, c, n1 } = await setup(store);
  const { voterGuest } = await import("../lib/awards/server");

  await adminSaveEdition({
    id: e.id,
    status: "voting",
    openPublicAll: true
  }, store);

  const guest = await voterGuest(e.slug, null, store);

  await voterCast(
    guest.session,
    { [c.id]: { nominee: n1.id } },
    store
  );

  const next = await adminSaveNominee({
    categoryId: c.id,
    kind: "custom",
    title: "Nouvelle candidature"
  }, store);

  const again = await voterGuest(e.slug, guest.session, store);

  expect(again.session.ballotKey).toBe(guest.session.ballotKey);

  await voterCast(
    again.session,
    { [c.id]: { nominee: next.id } },
    store
  );

  expect(await store.ballotCount(e.id)).toBe(1);

  const results = await ownerResults(e.id, store);
  expect(results.categories.length).toBeGreaterThan(0);

  const publicData = await publicAwards(e.slug, store);
  expect(publicData.categories.find(
    x => x.id === c.id
  )?.winner).toBeNull();

  await adminSaveEdition({
    id: e.id,
    status: "closed",
    closePublicAll: true
  }, store);

  expect((await store.categories(e.id)).find(
    x => x.id === c.id
  )?.status).toBe("closed");

  await expect(voterCast(
    guest.session,
    { [c.id]: { nominee: n1.id } },
    store
  )).rejects.toThrow();
});

describe("Ajouts de nominations pendant les votes", () => {
  it("conserve les bulletins et autorise les nouveaux nommes", async () => {
    const store = memoryStore(emptyMem());
    const { e, c, n1 } = await setup(store);

    await open(store, e.id, c.id);

    const v = await voter(store, e.id, 5);

    await voterCast(v.session, {
      [c.id]: { nominee: n1.id }
    }, store);

    const before = await store.categoryAnswers(c.id);
    const count = await store.ballotCount(e.id);

    const added = await adminSaveNominee({
      categoryId: c.id,
      kind: "member",
      memberIds: [6],
      title: "Nouveau membre fictif"
    }, store);

    expect(added.id).not.toBe(n1.id);

    const { adminSaveNomineesBulk } =
      await import("../lib/awards/server");

    await adminSaveNomineesBulk({
      categoryId: c.id,
      items: [{
        kind: "member",
        memberIds: [7],
        title: "Autre membre fictif"
      }]
    }, store);

    expect(await store.categoryAnswers(c.id))
      .toEqual(before);

    expect(await store.ballotCount(e.id))
      .toBe(count);

    await expect(adminSaveNominee({
      categoryId: c.id,
      id: n1.id,
      memberIds: [8]
    }, store)).rejects.toThrow();

    await adminSaveCategory({
      editionId: e.id,
      id: c.id,
      status: "closed"
    }, store);

    await expect(adminSaveNominee({
      categoryId: c.id,
      kind: "member",
      memberIds: [9],
      title: "Ajout interdit"
    }, store)).rejects.toThrow();

    await expect(adminSaveNomineesBulk({
      categoryId: c.id,
      items: [{
        kind: "member",
        memberIds: [10],
        title: "Ajout groupe interdit"
      }]
    }, store)).rejects.toThrow();

    expect(await store.ballotCount(e.id))
      .toBe(count);

    expect(await store.categoryAnswers(c.id))
      .toEqual(before);
  });
});
