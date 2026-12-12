import { AWARDS_ARCHIVE } from "../data/awards-archive";
import { archiveIsCustom, getArchive, parseArchive, setArchive } from "../lib/awards/archive-source";
import { withArchive } from "../lib/awards/archive";
import { editionShowcase } from "../lib/awards/showcase";

const clone = () => JSON.parse(JSON.stringify(AWARDS_ARCHIVE));

describe("archives officielles corrigeables depuis l'admin", () => {
  afterEach(() => setArchive(null));

  it("la liste du code passe la validation sans perte", () => {
    const p = parseArchive(clone());
    expect(p.errors).toEqual([]);
    expect(p.entries).toEqual(clone());
  });

  it("refuse les erreurs au lieu de corriger en silence", () => {
    const dup = clone(); dup[1].id = dup[0].id;
    expect(parseArchive(dup).errors[0]).toMatch(/en double/);
    const jp = clone(); jp[0].note = "光";
    expect(parseArchive(jp).errors[0]).toMatch(/rōmaji/);
    const duo = clone().find((e: { id: string }) => e.id === "2025-duo"); duo.laureates = duo.laureates.slice(0, 1);
    expect(parseArchive([duo]).errors[0]).toMatch(/deux lauréats/);
    const work = { id: "x-oeuvre", year: 2025, category: "Anime", group: "culture", kind: "oeuvre" };
    expect(parseArchive([work]).errors[0]).toMatch(/œuvre/);
    expect(parseArchive("nope").errors.length).toBe(1);
    // Une liste invalide n'est jamais renvoyée à moitié.
    expect(parseArchive(dup).entries).toEqual([]);
  });

  it("une correction remplace la liste du code partout (fiches, vitrine), sans fusion", () => {
    const fixed = clone().map((e: { id: string; note?: string }) => (e.id === "2025-nv" ? { ...e, note: "Corrigé par l'admin" } : e));
    setArchive(parseArchive(fixed).entries);
    expect(archiveIsCustom()).toBe(true);
    expect(getArchive().find((e) => e.id === "2025-nv")?.note).toBe("Corrigé par l'admin");
    const bash = withArchive(14, [])!;
    expect(bash.find((a) => a.title === "Meilleure NV de l'année 2025")?.description).toBe("Corrigé par l'admin");
    // Retrait d'une distinction : elle disparaît de la vitrine.
    setArchive(parseArchive(clone().filter((e: { id: string }) => e.id !== "2025-jaize")).entries);
    expect(editionShowcase(2025)!.hommage).toEqual([]);
    setArchive(null);
    expect(archiveIsCustom()).toBe(false);
    expect(getArchive()).toBe(AWARDS_ARCHIVE);
  });
});
