import { resumeVoteStep } from "../lib/awards/resume";

const complete = (_c: { id: number }, a: unknown) => a != null;

describe("Reprise des bulletins Awards", () => {
  test("un ancien votant accède directement à la nouvelle catégorie", () => {
    const saved = {
      1: { nominee: 12 },
      2: { nominee: 18 },
      3: { nominee: 25 },
    };

    const before = JSON.stringify(saved);

    expect(resumeVoteStep(
      [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 46 }],
      saved,
      complete
    )).toBe(3);

    expect(JSON.stringify(saved)).toBe(before);
  });

  test("les votes partiels sont conservés", () => {
    expect(resumeVoteStep(
      [{ id: 1 }, { id: 2 }, { id: 46 }],
      { 1: { nominee: 12 } },
      complete
    )).toBe(1);
  });

  test("une nouvelle catégorie insérée au milieu est retrouvée", () => {
    expect(resumeVoteStep(
      [{ id: 1 }, { id: 46 }, { id: 2 }],
      { 1: { nominee: 12 }, 2: { nominee: 18 } },
      complete
    )).toBe(1);
  });

  test("un bulletin complet ouvre la relecture", () => {
    expect(resumeVoteStep(
      [{ id: 1 }, { id: 2 }],
      { 1: { nominee: 12 }, 2: { abstain: true } },
      complete
    )).toBe(2);
  });

  test("un nouveau votant commence normalement", () => {
    expect(resumeVoteStep(
      [{ id: 1 }, { id: 2 }],
      {},
      complete
    )).toBe(0);
  });
});
