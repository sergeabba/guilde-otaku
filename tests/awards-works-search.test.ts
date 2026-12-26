import { validateAnswer, workSearchKind } from "../lib/awards/engine";
import { memoryStore } from "../lib/awards/store";
import { tally } from "../lib/awards/tally";
import { adminSaveCategory, adminSaveEdition, adminSaveNominee, ownerValidate, ownerPublish, publicAwards, winnerOf } from "../lib/awards/server";
import { clearVoterWorkSearchCache, mapAniListMedia, mapJikanItem, searchVoterWorks } from "../lib/awards/works-search";
import type { Category, Nominee } from "../lib/awards/types";

describe("Recherche dynamique Anime/Manga (votant)", () => {
  beforeEach(() => {
    clearVoterWorkSearchCache();
    jest.restoreAllMocks();
  });

  test("identifie uniquement les trois catégories autorisées", () => {
    expect(workSearchKind("anime-de-l-annee")).toBe("ANIME");
    expect(workSearchKind("manga-le-plus-discute")).toBe("MANGA");
    expect(workSearchKind("anime-sous-estime")).toBe("ANIME");
    expect(workSearchKind("ballon-d-or")).toBeNull();
    expect(workSearchKind("note-vocale-de-l-annee")).toBeNull();
  });

  test("mapAniListMedia et mapJikanItem conservent les titres alternatifs et IDs croisés", () => {
    const al = mapAniListMedia({
      id: 16498,
      idMal: 16498,
      type: "ANIME",
      format: "TV",
      title: { romaji: "Shingeki no Kyojin", english: "Attack on Titan", native: "進撃の巨人" },
      synonyms: ["L'Attaque des Titans"],
      coverImage: { large: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx16498.jpg" },
      seasonYear: 2013,
      siteUrl: "https://anilist.co/anime/16498",
    }, "ANIME");
    expect(al).not.toBeNull();
    expect(al!.canonicalKey).toBe("al:16498");
    expect(al!.crossIds).toEqual({ anilistId: 16498, malId: 16498 });
    expect(al!.altTitles).toContain("Attack on Titan");
    expect(al!.year).toBe(2013);

    const jk = mapJikanItem({
      mal_id: 16498,
      type: "TV",
      title: "Shingeki no Kyojin",
      title_english: "Attack on Titan",
      images: { jpg: { large_image_url: "https://cdn.myanimelist.net/images/anime/10/47347l.jpg" } },
      year: 2013,
    }, "ANIME");
    expect(jk).not.toBeNull();
    expect(jk!.canonicalKey).toBe("mal:16498");
    expect(jk!.crossIds).toEqual({ malId: 16498 });
  });

  test("searchVoterWorks utilise AniList en priorité puis Jikan en secours et met en cache", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        data: {
          Page: {
            media: [{
              id: 21,
              idMal: 21,
              type: "ANIME",
              format: "TV",
              title: { romaji: "ONE PIECE", english: "One Piece" },
              coverImage: { large: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/nx21.jpg" },
              seasonYear: 1999,
            }],
          },
        },
      }),
    } as Response);

    const first = await searchVoterWorks("One P", "ANIME");
    expect(first.provider).toBe("anilist");
    expect(first.results).toHaveLength(1);
    expect(first.results[0].title).toBe("ONE PIECE");

    const cached = await searchVoterWorks("one p", "ANIME");
    expect(cached.provider).toBe("cache");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Secours Jikan si AniList échoue
    clearVoterWorkSearchCache();
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 503 } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          data: [{ mal_id: 2, type: "Manga", title: "Berserk", year: 1989 }],
        }),
      } as Response);

    const fallback = await searchVoterWorks("Berserk", "MANGA");
    expect(fallback.provider).toBe("jikan");
    expect(fallback.results[0].title).toBe("Berserk");
  });

  test("validateAnswer valide le type d'œuvre et refuse les catégories non autorisées", () => {
    const catAnime: Pick<Category, "kind" | "config"> & { slug: string } = {
      slug: "anime-de-l-annee",
      kind: "single",
      config: {
        min: 1, max: 1, points: [], allowAbstain: true, required: false, allowSelfVote: false,
        allowChange: true, tieBreak: "ex_aequo", choices: [], maxLength: 0, family: "culture",
        honorary: false, candidate: "oeuvre", groupMin: 2, groupMax: 8, coLaureates: false,
      },
    };
    const ok = validateAnswer(catAnime, [], {
      work: {
        canonicalKey: "al:154587",
        provider: "anilist",
        externalId: "154587",
        crossIds: { anilistId: 154587, malId: 52991 },
        kind: "ANIME",
        title: "Sousou no Frieren",
        year: 2023,
      },
    }, { voterMemberId: null });
    expect("ok" in ok).toBe(true);

    const wrongKind = validateAnswer(catAnime, [], {
      work: {
        canonicalKey: "al:30002",
        provider: "anilist",
        externalId: "30002",
        kind: "MANGA",
        title: "Berserk",
      },
    }, { voterMemberId: null });
    expect("error" in wrongKind).toBe(true);

    const wrongCat = validateAnswer({ ...catAnime, slug: "ballon-d-or" }, [], {
      work: {
        canonicalKey: "al:154587",
        provider: "anilist",
        externalId: "154587",
        kind: "ANIME",
        title: "Sousou no Frieren",
      },
    }, { voterMemberId: null });
    expect("error" in wrongCat).toBe(true);
  });

  test("tally déduplique AniList + Jikan + nommé admin sans fusionner les saisons ni les saisies manuelles ambiguës", () => {
    const cat: Pick<Category, "id" | "kind" | "config"> = {
      id: 20,
      kind: "single",
      config: {
        min: 1, max: 1, points: [], allowAbstain: true, required: false, allowSelfVote: false,
        allowChange: true, tieBreak: "ex_aequo", choices: [], maxLength: 0, family: "culture",
        honorary: false, candidate: "oeuvre", groupMin: 2, groupMax: 8, coLaureates: false,
      },
    };
    const nominees: Nominee[] = [{
      id: 500, categoryId: 20, position: 0, kind: "anime", memberIds: [],
      title: "L'Attaque des Titans", subtitle: "2013", description: "",
      imageUrl: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx16498.jpg",
      linkUrl: "https://anilist.co/anime/16498", withdrawn: false,
    }];

    const res = tally(cat, nominees, [
      // Vote 1 via AniList
      { work: { canonicalKey: "al:16498", provider: "anilist", externalId: "16498", crossIds: { anilistId: 16498, malId: 16498 }, kind: "ANIME", title: "Attack on Titan", year: 2013 } },
      // Vote 2 via Jikan (même malId, titre japonais romanisé)
      { work: { canonicalKey: "mal:16498", provider: "jikan", externalId: "16498", crossIds: { malId: 16498 }, kind: "ANIME", title: "Shingeki no Kyojin", year: 2013 } },
      // Vote 3 via le nommé admin correspondant
      { nominee: 500 },
      // Vote 4 pour une saison différente (NE DOIT PAS fusionner)
      { work: { canonicalKey: "al:20958", provider: "anilist", externalId: "20958", crossIds: { anilistId: 20958, malId: 25777 }, kind: "ANIME", title: "Shingeki no Kyojin Season 2", year: 2017 } },
      // Votes manuels identiques vs différents
      { work: { canonicalKey: "manual:frieren", provider: "manual", externalId: "frieren", kind: "ANIME", title: "Frieren", manual: true } },
      { work: { canonicalKey: "manual:frieren", provider: "manual", externalId: "frieren", kind: "ANIME", title: "  frieren ", manual: true } },
      { work: { canonicalKey: "manual:frieren saison 2", provider: "manual", externalId: "frieren saison 2", kind: "ANIME", title: "Frieren Saison 2", manual: true } },
    ]);

    expect(res.expressed).toBe(7);
    const aot = res.rows.find((r) => r.key === "w:al:16498");
    const aotS2 = res.rows.find((r) => r.key === "w:al:20958");
    const frierenManual = res.rows.find((r) => r.key === "w:manual:frieren");
    const frierenS2Manual = res.rows.find((r) => r.key === "w:manual:frieren saison 2");

    expect(aot?.votes).toBe(3);
    expect(aotS2?.votes).toBe(1);
    expect(frierenManual?.votes).toBe(2);
    expect(frierenS2Manual?.votes).toBe(1);
  });

  test("publication d'un lauréat dynamique conserve titre et couverture dans publicAwards", async () => {
    const store = memoryStore();
    const ed = await adminSaveEdition({ slug: "awards-2026", year: 2026, title: "Awards 2026", status: "closed" }, store);
    const cat = await adminSaveCategory({
      editionId: ed.id, slug: "anime-de-l-annee", title: "Anime de l'année",
      question: "Quel est l'anime de l'année ?", kind: "single", status: "closed",
    }, store);
    const voter = await store.addVoter({ editionId: ed.id, memberId: null, label: "Test", codeHash: "a".repeat(64), codeHint: "AAAA" });
    await store.saveEdition({ id: ed.id, status: "voting", voteClosesAt: new Date(Date.now() + 60_000).toISOString() });
    await store.saveCategory({ id: cat.id, editionId: ed.id, status: "open" });
    await store.cast(ed.id, voter.codeHash, "b".repeat(64), {
      [cat.id]: {
        work: {
          canonicalKey: "al:154587", provider: "anilist", externalId: "154587",
          crossIds: { anilistId: 154587, malId: 52991 }, kind: "ANIME",
          title: "Sousou no Frieren", coverUrl: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx154587.jpg", year: 2023,
        },
      },
    });
    await store.saveCategory({ id: cat.id, editionId: ed.id, status: "closed" });
    await store.saveEdition({ id: ed.id, status: "results" });

    await ownerValidate({ categoryId: cat.id, winnerKeys: ["w:al:154587"] }, store);
    // Avant publication : aucun lauréat public
    const before = await publicAwards("awards-2026", store);
    expect(before.categories[0].winner).toBeNull();

    await ownerPublish({ categoryId: cat.id, publish: true }, store);
    const after = await publicAwards("awards-2026", store);
    const win = after.categories[0].winner;
    expect(win).not.toBeNull();
    expect(win!.label).toBe("Sousou no Frieren");
    expect(win!.coverUrl).toBe("https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx154587.jpg");
    expect(winnerOf((await store.results([cat.id]))[0], cat, []).label).toBe("Sousou no Frieren");
  });
});
