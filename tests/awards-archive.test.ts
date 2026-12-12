import { withArchive } from "../lib/awards/archive";
import { hallOfFame, multiWinners, type HallMember } from "../lib/awards/hall";
import { AWARDS_ARCHIVE } from "../data/awards-archive";
import { lineageOf } from "../lib/awards/lineage";

// État réel des fiches lu le 12 décembre 2026 (lecture seule).
const RAW: Record<number, { name: string; badge?: string; awards?: { title: string; year?: number }[] }> = {
  4: { name: "Don Sergio", awards: [{ title: "Admin de l'année 2025" }, { title: "Recruteur de l'année 2025" }] },
  5: { name: "Roys", badge: "BALLON D'OR 2025" },
  8: { name: "Mike Artefact", badge: "SURCOTÉ 2025" },
  11: { name: "Kévin" },
  14: { name: "Bash", badge: "HOMME DE L'ANNÉE 2024" },
  15: { name: "OXANCE", badge: "Duo de l'année avec BVSH" },
  18: { name: "Remy", badge: "ANTAGONISTE DE L'ANNÉE 2025" },
  23: { name: "Bruni Warner", badge: "DÉPART DE L'ANNÉE 2025" },
  24: { name: "Saske Kun", awards: [{ year: 2025, title: "FEMME DE L'ANNÉE 2025" }, { year: 2024, title: "RECRUE DE L'ANNÉE 2024" }] },
  26: { name: "Graziella", badge: "FEMME DE L'ANNÉE 2024" },
  27: { name: "Godwin (Balara)", badge: "SOUS-COTÉ 2025" },
  40: { name: "Traicy", badge: "RECRUE DE L'ANNÉE 2025" },
  52: { name: "Marie Esther", badge: "SOUS-COTÉE 2025" },
  55: { name: "Brian Obame", badge: "FANTÔME DE L'ANNÉE 2025" },
};
const seed = (id: number) => RAW[id].awards ?? (RAW[id].badge ? [{ title: RAW[id].badge! }] : []);
const final = (id: number) => withArchive(id, seed(id)) ?? [];
const titles = (id: number) => final(id).map((a) => a.title);
// Membres publics (Jaïze, Séréna et Prunelle sont masqués : cités par leur nom).
const members: HallMember[] = Object.entries(RAW).map(([id, m]) => ({ id: Number(id), name: m.name, awards: final(Number(id)) }));

describe("archives officielles des Awards 2025", () => {
  it("Roys est triple lauréat 2025", () => {
    expect(titles(5)).toEqual(expect.arrayContaining(["Ballon d'Or 2025", "MVP 2025", "Homme de l'année 2025"]));
    expect(titles(5)).toHaveLength(3);
  });
  it("Saske Kun (Divine) : Femme de l'année et Meilleur Couple 2025, Recrue 2024 conservée, sans doublon", () => {
    const t = titles(24);
    expect(t).toEqual(expect.arrayContaining(["Femme de l'année 2025", "Meilleur Couple 2025", "RECRUE DE L'ANNÉE 2024"]));
    expect(t.filter((x) => /femme/i.test(x))).toHaveLength(1);
    expect((final(24).find((a) => a.title === "Meilleur Couple 2025") as { with?: number[] })?.with).toEqual([27]);
  });
  it("anciennes formulations remplacées, autres années conservées", () => {
    expect(titles(14)).toEqual(expect.arrayContaining(["HOMME DE L'ANNÉE 2024", "L'Homme des recommandations 2025", "Duo de l'année 2025", "Meilleure NV de l'année 2025"]));
    expect(titles(15)).toEqual(["Duo de l'année 2025"]);
    expect(titles(18)).toEqual(expect.arrayContaining(["MVP 2024", "Antagoniste de l'année 2025", "Le plus maudit de l'année 2025"]));
    expect(titles(18)).toHaveLength(3);
    expect(titles(4)).toEqual(["Meilleur Admin 2025", "Meilleur Recruteur 2025"]);
    expect(titles(11)).toEqual(expect.arrayContaining(["Maître du Fey 2025", "Clash de l'année 2025", "Drama de l'année 2025"]));
    expect(titles(27)).toEqual(expect.arrayContaining(["Sous-coté de l'année 2025", "Meilleur Couple 2025"]));
    expect(titles(27)).toHaveLength(2);
    expect(withArchive(26, seed(26))).toEqual(seed(26)); // Graziella : non concernée
  });
  it("idempotent", () => {
    expect(withArchive(5, final(5))).toEqual(final(5));
    expect(withArchive(24, final(24))).toEqual(final(24));
  });
  it("Hall 2025 : une entrée par récompense officielle, collectives et co-lauréats non dupliqués", () => {
    const hall = hallOfFame(members);
    const y25 = hall.filter((h) => h.year === 2025);
    expect(y25).toHaveLength(AWARDS_ARCHIVE.filter((e) => e.year === 2025).length);
    expect(y25.find((h) => h.title === "Duo de l'année 2025")?.memberIds).toEqual([14, 15]);
    const sous = y25.find((h) => h.title === "Sous-coté de l'année 2025")!;
    expect(sous.memberIds).toEqual([27, 52]);
    expect(sous.collective).toBe(false);
    const drama = y25.find((h) => h.title === "Drama de l'année 2025")!;
    expect(drama.memberIds).toEqual([11]);
    expect(drama.archive?.names).toEqual(["Prunelle", "Bebear"]);
    expect(y25.find((h) => h.archive?.kind === "hommage")?.archive?.names).toEqual(["Jaïze"]);
    expect(y25.find((h) => h.title.startsWith("Manga qui"))?.archive?.works?.map((w) => w.title)).toEqual(["One Piece", "My Hero Academia"]);
    expect(y25.find((h) => h.title === "Mot de l'année 2025")?.archive?.moment).toBe("Intelligence émotionnelle");
    // Pas de trace des anciennes formulations
    expect(hall.some((h) => /BVSH|SOUS-COTÉE|^FEMME DE L'ANNÉE 2025$/.test(h.title))).toBe(false);
    // 2024 conservé
    expect(hall.filter((h) => h.year === 2024).map((h) => h.title)).toEqual(expect.arrayContaining(["HOMME DE L'ANNÉE 2024", "FEMME DE L'ANNÉE 2024", "MVP 2024", "RECRUE DE L'ANNÉE 2024"]));
    expect(multiWinners(y25).find((w) => w.memberId === 5)?.titles).toHaveLength(3);
    expect(lineageOf("Homme de l'année", hall, 2026).map((h) => [h.year, h.memberIds])).toEqual([[2025, [5]], [2024, [14]]]);
  });
});
