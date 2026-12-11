import { afficheOf, buildSalles, sanitizeFutilites, squash, DEFAULT_FUTILITES } from "../lib/atelier-salles";

const w = (key: string, title: string, category = "Création") => ({ key, title, category });
const works = [
  w("a", "Traicy"), w("b", "Traicyyyyyy"), w("c", "Traicy Namiiii"), w("d", "Traicy&Grazy qui vont boxer"),
  w("e", "Bash X Clency"), w("f", "Nori&Grace"), w("g", "Portrait Manga Vintage · Traicy", "Portrait"),
  w("h", "Portrait Anime Vintage · Kadi", "Portrait"), w("i", "Kieh les bg", "Portrait"), w("j", "Fairy TAKU"),
  w("k", "RAVE TAKU"), w("l", "La guildeeee"), w("m", "Kadi"),
];
const members = [{ id: 5, name: "Traicy" }, { id: 7, name: "Kadi" }, { id: 9, name: "Al" }];

test("squash ramène les lettres répétées", () => {
  expect(squash("Traicyyyyyy x Grazyyyy")).toBe("traicy x grazy");
  expect(squash("Désirée")).toBe("desiree");
});

test("salles déduites des titres réels, sans membre trop rare", () => {
  const s = buildSalles(works, members);
  const ids = s.map((x) => x.id);
  expect(ids).toEqual(["portraits", "duos", "membre-5", "guilde"]);
  expect(s.find((x) => x.id === "membre-5")!.keys).toEqual(["a", "b", "c", "d", "g"]);
  expect(s.find((x) => x.id === "duos")!.keys).toEqual(["d", "e", "f"]);
  expect(s.find((x) => x.id === "guilde")!.keys).toEqual(["j", "k", "l"]);
});

test("salles composées en premier, œuvres disparues retirées, auto désactivable", () => {
  const cfg = sanitizeFutilites({ auto: false, salles: [{ title: "Mes préférées", intro: "x", keys: ["a", "zz", "a", "m"] }, { title: "" }] });
  expect(cfg.salles).toHaveLength(1);
  const s = buildSalles(works, members, cfg);
  expect(s).toEqual([{ id: "mes-preferees", title: "Mes préférées", intro: "x", kind: "curated", keys: ["a", "m"] }]);
});

test("affiche : choix de l'admin puis tirage stable du jour", () => {
  const cfg = { ...DEFAULT_FUTILITES, affiche: ["m", "nope"] };
  const a = afficheOf(works, cfg, 100);
  expect(a[0]).toBe("m");
  expect(a).toHaveLength(3);
  expect(afficheOf(works, cfg, 100)).toEqual(a);
});
