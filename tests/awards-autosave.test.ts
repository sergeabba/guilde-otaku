import { reconcileVoteDraft } from "../lib/awards/autosave";

describe("Sauvegarde automatique des votes", () => {
  it("conserve les modifications faites pendant un envoi", () => {
    const result = reconcileVoteDraft(
      { 1: { nominee: 11 }, 2: { nominee: 22 } },
      { 1: { nominee: 11 } },
      {},
      { 1: { nominee: 11 } },
      { 1: { nominee: 11 } },
    );

    expect(result).toEqual({
      1: { nominee: 11 },
      2: { nominee: 22 },
    });
  });

  it("conserve un nouveau choix effectue pendant la sauvegarde", () => {
    expect(
      reconcileVoteDraft(
        { 1: { nominee: 12 } },
        { 1: { nominee: 11 } },
        {},
        { 1: { nominee: 11 } },
        { 1: { nominee: 11 } },
      )
    ).toEqual({ 1: { nominee: 12 } });
  });

  it("ne perd pas les autres bulletins confirmes", () => {
    expect(
      reconcileVoteDraft(
        { 1: { nominee: 11 } },
        { 1: { nominee: 11 } },
        {},
        { 1: { nominee: 11 } },
        { 1: { nominee: 11 }, 2: { nominee: 22 } },
      )
    ).toEqual({
      1: { nominee: 11 },
      2: { nominee: 22 },
    });
  });

  it("conserve une reponse locale non encore envoyee", () => {
    expect(
      reconcileVoteDraft(
        { 1: { nominee: 11 }, 2: null },
        { 1: { nominee: 11 }, 2: null },
        { 2: { nominee: 22 } },
        { 1: { nominee: 11 } },
        { 1: { nominee: 11 }, 2: { nominee: 22 } },
      )
    ).toEqual({
      1: { nominee: 11 },
      2: null,
    });
  });
});
