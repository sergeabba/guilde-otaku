import { awardYearNote } from "../lib/member-extras";

describe("awardYearNote", () => {
  it("masque l'année déjà présente dans le titre", () => {
    expect(awardYearNote({ title: "Ballon d'Or 2025", year: 2025 })).toBeNull();
  });
  it("affiche l'année quand le titre ne la contient pas", () => {
    expect(awardYearNote({ title: "Ballon d'Or", year: 2006 })).toBe("2006");
  });
  it("ne renvoie rien sans année", () => {
    expect(awardYearNote({ title: "Hommage", year: undefined })).toBeNull();
  });
});
