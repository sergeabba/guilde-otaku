// Affiches Vainqueur / Podium et jaquettes. Données entièrement fictives.
import { readFileSync } from "node:fs";
import { autoStyle, buildModel, effectiveComposition, FORMATS, posterFilename, STYLES, winnerKicker, type Place } from "../lib/awards/studio/model";
import { layoutPoster, type Op } from "../lib/awards/studio/layout";
import { provisionalPosters, simulationPosters, type Snapshot } from "../lib/awards/studio/provisional";
import { posterModel } from "../lib/awards/poster";

const AUTO_STYLE_CASES = [
  ["Ballon d'Or de la Guilde", "prestige"],
  ["Couple de l'année", "duo"],
  ["Anime de l'année", "cinematic"],
  ["Clash de l'année", "manga"],
] as const;

const measure = (text: string, _font: unknown, size: number) => text.length * size * 0.55;
const cover = (src: string) => ({ src, kind: "cover" as const, fx: 50, fy: 50, zoom: 1 });
const place = (n: 1 | 2 | 3, ...names: string[]): Place => ({ place: n, entries: names.map((name) => ({ name, media: [cover(`/c/${name.length}-${n}.png`)] })) });
const model = (composition: "winner" | "podium", places: Place[]) => buildModel({ composition, style: "prestige", category: "Manga de l'année", year: 2026, kicker: "Lauréat", status: null, places });
const texts = (ops: Op[]) => ops.flatMap((o) => (o.t === "text" ? [o.value] : [])).join(" ").toUpperCase();

describe("modèle d'affiche", () => {
  const full = [place(1, "Alpha"), place(2, "Bravo"), place(3, "Charlie")];

  it("distingue Vainqueur et Podium", () => {
    expect(model("winner", full).places.map((p) => p.place)).toEqual([1]);
    expect(model("podium", full).places.map((p) => p.place)).toEqual([1, 2, 3]);
    expect(texts(layoutPoster(model("winner", full), 1080, 1350, measure))).not.toContain("BRAVO");
    expect(texts(layoutPoster(model("podium", full), 1080, 1350, measure))).toContain("BRAVO");
  });

  it("ne complète jamais un podium incomplet", () => {
    expect(effectiveComposition("podium", [place(1, "Alpha")])).toBe("winner");
    const two = layoutPoster(model("podium", [place(1, "Alpha"), place(3, "Charlie")]), 1080, 1350, measure);
    expect(texts(two)).not.toContain("2E PLACE");
  });

  it("garde tous les ex aequo", () => {
    const tie = model("winner", [place(1, "Alpha", "Bravo")]);
    expect(winnerKicker(tie.places[0].entries, false)).toBe("Co-lauréats");
    const t = texts(layoutPoster(tie, 1080, 1350, measure));
    expect(t).toContain("ALPHA");
    expect(t).toContain("BRAVO");
  });

  it("choisit une direction par catégorie", () => {
    for (const [title, style] of AUTO_STYLE_CASES) expect(autoStyle(title)).toBe(style);
  });

  it("montre les jaquettes entières et dans l'affiche, sur tous les formats", () => {
    for (const [W, H] of Object.values(FORMATS)) {
      for (const composition of ["winner", "podium"] as const) {
        for (const style of STYLES) {
          const ops = layoutPoster({ ...model(composition, full), style }, W, H, measure);
          const media = ops.flatMap((o) => (o.t === "img" && o.media ? [o] : []));
          expect(media.length).toBeGreaterThan(0);
          for (const o of media) {
            expect(o.fit).toBe("contain");
            expect(o.x).toBeGreaterThanOrEqual(-1);
            expect(o.y).toBeGreaterThanOrEqual(-1);
            expect(o.x + o.w).toBeLessThanOrEqual(W + 1);
            expect(o.y + o.h).toBeLessThanOrEqual(H + 1);
          }
        }
      }
    }
  });

  it("garde les dimensions d'export et des noms de fichiers explicites", () => {
    expect(FORMATS.post).toEqual([1080, 1350]);
    expect(FORMATS.square).toEqual([1080, 1080]);
    expect(FORMATS.story).toEqual([1080, 1920]);
    expect(FORMATS.landscape).toEqual([1920, 1080]);
    expect(FORMATS.large).toEqual([2160, 2700]);
    expect(FORMATS.a4).toEqual([2480, 3508]);
    expect(posterFilename(model("podium", full), 3, "a4", "pdf")).toMatch(/^awards-2026-03-manga-de-l-annee-podium-prestige-a4\.pdf$/);
    expect(posterFilename({ ...model("winner", full), status: "provisoire" }, 3, "post", "png")).toMatch(/^confidentiel-/);
  });
});

describe("confidentialité et publication", () => {
  const category = { id: 1, title: "Ballon d'Or", kind: "single", config: { honorary: false } };
  const data = (winner: unknown) => ({ edition: { year: 2026 }, members: [], categories: [] as unknown[], archives: [], demo: false, available: true, winner });

  it("aucune affiche publique de vainqueur sans résultat publié", () => {
    const c = { ...category, winner: null, nominees: [] };
    expect(posterModel({ data: data(null) as never, category: c as never, nomineeId: null, winner: true, composition: "podium", format: "post", face: "anime", origin: "" } as never)).toBeNull();
  });

  it("les affiches du studio sont marquées provisoires et le décompte reste masqué par défaut", () => {
    const snapshot = {
      edition: { year: 2026 }, nominees: [],
      categories: [{ category, tally: { leaders: ["w:a"], rows: [{ key: "w:a", label: "Œuvre fictive", rank: 1, votes: 7, points: 7, pct: 70, places: [], nomineeId: null, memberIds: [] }] } }],
    } as unknown as Snapshot;
    const [p] = provisionalPosters(snapshot, [], { composition: "winner", style: "auto", face: "anime", votes: false, pct: false });
    expect(p.model?.status).toBe("provisoire");
    expect(p.model?.places[0].entries[0].stats).toBeUndefined();
    const sim = simulationPosters(snapshot, { composition: "podium", style: "auto", face: "anime", votes: false, pct: false });
    expect(sim.every((x) => x.model?.status === "simulation")).toBe(true);
  });

  it("le studio et les routes d'affiches n'écrivent ni bulletin ni résultat", () => {
    for (const f of ["app/admin-awards/ProvisionalPosters.tsx", "app/admin-awards/OwnerPosters.tsx", "lib/awards/owner-posters.ts", "app/api/awards/poster/route.ts", "lib/awards/studio/canvas.ts", "lib/awards/studio/provisional.ts"]) {
      expect(readFileSync(f, "utf8")).not.toMatch(/\b(publishResult|saveResult|saveCategory|saveNominee|saveEdition|castBallot|setCategoryStatus)\b|method:\s*["'](POST|PUT|PATCH|DELETE)["']/);
    }
  });
});

describe("jaquettes dans l'interface", () => {
  it("cadre 2:3 en contain, sans recadrage", () => {
    const css = readFileSync("app/awards/awards.css", "utf8");
    expect(css).toMatch(/\.aw-art\.aw-cover \{ aspect-ratio: 2 \/ 3/);
    expect(css).toMatch(/\.aw-cover img \{[^}]*object-fit: contain/);
    for (const rule of css.match(/\.aw-(ws-thumb|ws-cover|art-img) img[^{]*\{[^}]*\}/g) ?? []) expect(rule).not.toContain("object-fit: cover");
    expect(readFileSync("app/awards/parts.tsx", "utf8")).toContain("<CoverArt");
  });
});
