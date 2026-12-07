import { KIND_FORMATS, exportFileName, exportUrl, normalizeOptions } from "../lib/export/options";
import { fitSize, lineCount, textWidth } from "../lib/export/measure";
import { splitName } from "../lib/export/layouts/kit";

const both = { anime: true, reel: true };

describe("options du studio de téléchargement", () => {
  it("corrige un format incompatible avec la représentation", () => {
    expect(normalizeOptions({ kind: "carte", format: "wall" }, both).format).toBe("post");
    expect(normalizeOptions({ kind: "perso", format: "a4" }, both).format).toBe("post");
    expect(normalizeOptions({ kind: "perso", format: "wall" }, both).format).toBe("wall");
  });

  it("réserve le PDF au format A4 et impose la haute définition à l'A4", () => {
    expect(normalizeOptions({ kind: "fiche", format: "a4", type: "jpeg" }, both).type).toBe("pdf");
    expect(normalizeOptions({ kind: "fiche", format: "post", type: "pdf" }, both).type).toBe("png");
    expect(normalizeOptions({ kind: "fiche", format: "a4", scale: 1 }, both).scale).toBe(2);
  });

  it("choisit un portrait qui existe", () => {
    expect(normalizeOptions({ face: "both" }, { anime: true, reel: false }).face).toBe("anime");
    expect(normalizeOptions({ face: "anime" }, { anime: false, reel: true }).face).toBe("reel");
    expect(normalizeOptions({ face: "reel" }, { anime: true, reel: false }).face).toBe("anime");
  });

  it("chaque représentation propose trois formats", () => {
    for (const formats of Object.values(KIND_FORMATS)) expect(formats).toHaveLength(3);
  });

  it("construit l'adresse et le nom du fichier", () => {
    const o = normalizeOptions({ kind: "planche", format: "story", face: "both", type: "jpeg", scale: 2, page: 2 }, both);
    expect(exportUrl(3, o, true)).toBe("/api/export/member?id=3&kind=planche&format=story&face=both&scale=2&type=jpeg&page=2&download=1");
    expect(exportFileName("Dr Leyna-Chloé", o)).toBe("planche-dr-leyna-chloe-both-2160x3840-p2.jpg");
  });
});

describe("mesure du texte des exports", () => {
  it("mesure une largeur cohérente avec la taille", () => {
    const a = textWidth("GUILDE OTAKU", "Anton-Regular", 40);
    expect(a).toBeGreaterThan(100);
    expect(textWidth("GUILDE OTAKU", "Anton-Regular", 80)).toBeCloseTo(a * 2, 5);
  });

  it("coupe en lignes comme le moteur et réduit la taille pour tenir", () => {
    const long = "Dans ce territoire, une seule personne peut agir : lui. Les autres auraient pu, mais c'est okay.";
    expect(lineCount(long, "Barlow-Medium", 20, 300)).toBeGreaterThan(2);
    const s = fitSize("NEVERHOOD", "Anton-Regular", { max: 120, min: 30, width: 300 });
    expect(s).toBeLessThan(120);
    expect(textWidth("NEVERHOOD", "Anton-Regular", s)).toBeLessThanOrEqual(300);
  });

  it("sépare le nom et le surnom", () => {
    expect(splitName("Godwin (Balara)")).toEqual({ main: "Godwin", sub: "Balara" });
    expect(splitName("Dr Leyna-Chloé")).toEqual({ main: "Dr Leyna-Chloé", sub: null });
  });
});
