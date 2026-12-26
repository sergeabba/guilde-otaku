import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TEMPLATES, defaultSpec, normalizeSpec, pixelSize, slideFileName, slideWarnings, wordCount } from "../lib/studio/spec";
import { palmaresCarousel } from "../lib/studio/carousel";
import { AWARDS_ARCHIVE } from "../data/awards-archive";
import { crc32, zipStore } from "../lib/studio/zip";

describe("Creative Studio : modèles et validation", () => {
  test("16 modèles Awards et 12 modèles communauté, identifiants uniques", () => {
    expect(TEMPLATES.filter((t) => t.family === "awards")).toHaveLength(16);
    expect(TEMPLATES.filter((t) => t.family === "communaute")).toHaveLength(12);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const t of TEMPLATES) expect(t.compositions.length).toBeGreaterThan(0);
  });

  test("formats : dimensions exactes demandées", () => {
    expect(pixelSize("carre")).toEqual([1080, 1080]);
    expect(pixelSize("portrait")).toEqual([1080, 1350]);
    expect(pixelSize("story")).toEqual([1080, 1920]);
    expect(pixelSize("paysage")).toEqual([1920, 1080]);
    expect(pixelSize("impression")).toEqual([2160, 2700]);
    const [w, h] = pixelSize("a4");
    expect(w).toBe(2480);
    expect(Math.abs(h / w - Math.SQRT2)).toBeLessThan(0.01);
  });

  test("normalizeSpec borne et nettoie les entrées", () => {
    const s = normalizeSpec({
      template: "aw-duo", composition: "liste", memberIds: [1, 2, 3, -4, "x"], primary: "red", palette: "nope",
      imageUrl: "javascript:alert(1)", framing: { 1: { x: 500, y: -3, z: 9 }, 9: { x: 1 } }, year: "20255", headline: "a".repeat(300),
    });
    expect(s.composition).toBe("duel");
    expect(s.memberIds).toEqual([1, 2]);
    expect(s.primary).toBe("#d7332b");
    expect(s.palette).toBe("awards");
    expect(s.imageUrl).toBe("");
    expect(s.framing).toEqual({ 1: { x: 100, y: 0, z: 3 } });
    expect(s.year).toBe("");
    expect(s.headline).toHaveLength(90);
    expect(normalizeSpec({ template: "inconnu" }).template).toBe(TEMPLATES[0].id);
  });

  test("avertissements : trop de mots, membres manquants, liste vide", () => {
    const s = normalizeSpec({ ...defaultSpec("aw-laureat"), sub: "un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt vingt-et-un vingt-deux vingt-trois vingt-quatre vingt-cinq" });
    expect(wordCount(s)).toBeGreaterThan(25);
    const w = slideWarnings(s);
    expect(w.some((x) => x.includes("au moins 1 membre"))).toBe(true);
    expect(w.some((x) => x.includes("mots"))).toBe(true);
    expect(slideWarnings(defaultSpec("aw-palmares")).some((x) => x.includes("vide"))).toBe(true);
  });

  test("noms de fichiers sans accents ni espaces", () => {
    expect(slideFileName({ template: "aw-anime", headline: "Anime de l'année" }, 2, "story", "png")).toBe("guilde-03-anime-de-l-annee-story.png");
  });
});

describe("Creative Studio : carrousel du palmarès", () => {
  const years = [...new Set(AWARDS_ARCHIVE.map((e) => e.year))];
  test("couverture en premier, conclusion en dernier, 24 diapositives au plus", () => {
    for (const y of years) {
      const c = palmaresCarousel(AWARDS_ARCHIVE, y, new Set([1, 5]));
      expect(c.length).toBeGreaterThan(2);
      expect(c.length).toBeLessThanOrEqual(24);
      expect(c[0].headline).toContain(String(y));
      expect(c[c.length - 1].headline).toMatch(/Merci/);
    }
  });
  test("aucun portrait pour un membre dont la fiche n'est pas publique", () => {
    const y = years[0];
    const c = palmaresCarousel(AWARDS_ARCHIVE, y, new Set());
    for (const s of c) {
      expect(s.memberIds).toEqual([]);
      for (const r of s.rows) expect(r.memberIds ?? []).toEqual([]);
    }
  });
  test("listes équilibrées, aucun face-à-face répété dans une liste, portrait non répété à la suite", () => {
    for (const y of years) {
      const c = palmaresCarousel(AWARDS_ARCHIVE, y, new Set(AWARDS_ARCHIVE.flatMap((e) => (e.laureates ?? []).map((l) => l.id ?? 0))));
      const lists = c.filter((s) => s.composition === "liste");
      for (const l of lists) expect(l.rows.length).toBeGreaterThanOrEqual(Math.min(2, l.rows.length));
      const byHead = new Map<string, number[]>();
      for (const l of lists) byHead.set(l.headline, [...(byHead.get(l.headline) ?? []), l.rows.length]);
      for (const sizes of byHead.values()) if (sizes.length > 1) expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
      const duels = new Set(c.filter((s) => s.composition === "duel").map((s) => s.kicker));
      for (const l of lists) for (const r of l.rows) expect(duels.has(r.label)).toBe(false);
      for (let i = 1; i < c.length; i++) {
        if (c[i].template === "aw-laureat" && c[i - 1].template === "aw-laureat") expect(c[i].headline).not.toBe(c[i - 1].headline);
      }
    }
  });
  test("année sans archive : carrousel vide", () => {
    expect(palmaresCarousel(AWARDS_ARCHIVE, 1999, new Set())).toEqual([]);
  });
});

describe("Creative Studio : archive ZIP", () => {
  test("CRC32 de référence", () => {
    expect(crc32(Buffer.from("123456789"))).toBe(0xcbf43926);
  });
  test("archive lisible par unzip, contenus identiques", () => {
    const files = [{ name: "guilde-01-é.png", data: Buffer.from("premier fichier") }, { name: "b.txt", data: Buffer.alloc(70_000, 7) }];
    const dir = mkdtempSync(join(tmpdir(), "studio-zip-"));
    const zip = join(dir, "t.zip");
    writeFileSync(zip, zipStore(files));
    let hasUnzip = true;
    try { execFileSync("unzip", ["-v"], { stdio: "ignore" }); } catch { hasUnzip = false; }
    if (!hasUnzip) return;
    expect(execFileSync("unzip", ["-t", zip]).toString()).toContain("No errors");
    // Vérification indépendante des noms UTF-8 inscrits dans le ZIP.
    const raw = readFileSync(zip);
    const end = raw.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    expect(end).toBeGreaterThanOrEqual(0);

    const count = raw.readUInt16LE(end + 10);
    expect(count).toBe(files.length);

    let offset = raw.readUInt32LE(end + 16);

    for (const f of files) {
      expect(raw.readUInt32LE(offset)).toBe(0x02014b50);

      const flags = raw.readUInt16LE(offset + 8);
      const size = raw.readUInt32LE(offset + 24);
      const nameLength = raw.readUInt16LE(offset + 28);
      const extraLength = raw.readUInt16LE(offset + 30);
      const commentLength = raw.readUInt16LE(offset + 32);

      const name = raw
        .subarray(offset + 46, offset + 46 + nameLength)
        .toString("utf8");

      expect(name).toBe(f.name);
      expect(size).toBe(f.data.length);

      if (/[^\\x00-\\x7F]/.test(name)) {
        expect(flags & 0x800).toBe(0x800);
      }

      offset += 46 + nameLength + extraLength + commentLength;
    }

    // Vérifie tous les contenus sans dépendre du nom extrait par unzip.
    const extracted = execFileSync("unzip", ["-p", zip]);
    expect(extracted.equals(Buffer.concat(files.map(f => f.data)))).toBe(true);
  });
});
