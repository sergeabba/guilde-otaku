import { createPerformanceCache } from "../lib/awards/performance-cache";

describe("Performance des lectures publiques", () => {
  it("mutualise plusieurs requetes simultanees", async () => {
    const read = createPerformanceCache<number>(1000);
    const loader = jest.fn(async () => 42);

    expect(await Promise.all([
      read("awards", loader),
      read("awards", loader),
      read("awards", loader),
    ])).toEqual([42, 42, 42]);

    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("ne conserve pas les erreurs", async () => {
    const read = createPerformanceCache<number>(1000);

    await expect(read("awards", async () => {
      throw new Error("indisponible");
    })).rejects.toThrow("indisponible");

    expect(await read("awards", async () => 2)).toBe(2);
  });

  it("ne conserve pas une projection indisponible", async () => {
    const read = createPerformanceCache<boolean>(
      1000,
      2,
      value => value,
    );

    expect(await read("awards", async () => false)).toBe(false);
    expect(await read("awards", async () => true)).toBe(true);
  });

  it("separe les recherches anime et manga", async () => {
    const read = createPerformanceCache<string>(1000);

    expect(await read("ANIME", async () => "anime")).toBe("anime");
    expect(await read("MANGA", async () => "manga")).toBe("manga");
  });
});
