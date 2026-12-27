
import { resolveCategoryEditorStatus } from "../lib/awards/category-editor";

describe("synchronisation du studio des Awards", () => {

  it("adopte le statut ouvert après une ouverture automatique", () => {
    const result = resolveCategoryEditorStatus(
      { id: 1, status: "announced" },
      { status: "open" }
    );

    expect(result.status).toBe("open");
    expect(result.requested).toBeUndefined();
  });

  it("ignore une ancienne intention devenue incompatible", () => {
    const result = resolveCategoryEditorStatus(
      { id: 1, status: "announced" },
      { status: "open" },
      { id: 1, baseline: "announced", next: "hidden" }
    );

    expect(result.status).toBe("open");
    expect(result.requested).toBeUndefined();
  });

  it("autorise une clôture explicitement demandée", () => {
    const result = resolveCategoryEditorStatus(
      { id: 1, status: "open" },
      { status: "open" },
      { id: 1, baseline: "open", next: "closed" }
    );

    expect(result.status).toBe("closed");
    expect(result.requested).toBe("closed");
  });

  it("ne rouvre pas une catégorie clôturée depuis ailleurs", () => {
    const result = resolveCategoryEditorStatus(
      { id: 1, status: "open" },
      { status: "closed" }
    );

    expect(result.status).toBe("closed");
    expect(result.requested).toBeUndefined();
  });

  it("permet de choisir le statut d'une nouvelle catégorie", () => {
    const result = resolveCategoryEditorStatus(
      { status: "draft" },
      undefined,
      { next: "announced" }
    );

    expect(result.status).toBe("announced");
    expect(result.requested).toBe("announced");
  });

});
