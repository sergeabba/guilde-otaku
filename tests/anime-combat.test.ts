import type { Member } from "../data/members";

import {
  findCombatProfile,
  completeAnimeCombat
} from "../lib/anime-combat";

function fixture(character: string): Member {
  return {
    id: 999999,
    name: "Personnage de test",
    stats: { force: 50, vitesse: 50, technique: 50 },
    special: { name: "—", effect: "—" },
    extras: {
      animeSeries: {
        title: "Dragon Ball Super",
        tmdb: "tv:62715",
        character
      }
    }
  } as Member;
}

describe("Génération anime", () => {
  it("résout les alias", () => {
    expect(findCombatProfile("Goku"))
      .toEqual(findCombatProfile("Son Goku"));
  });

  it("complète les statistiques par défaut", () => {
    const result = completeAnimeCombat(fixture("Son Goku"));

    expect(result.stats?.force).toBeGreaterThan(50);
    expect(result.special?.name).toBe("Kamehameha");
  });

  it("préserve les statistiques personnalisées", () => {
    const original = {
      ...fixture("Son Goku"),
      stats: { force: 71, vitesse: 82, technique: 90 },
      special: {
        name: "Technique personnalisée",
        effect: "Effet personnalisé"
      }
    };

    expect(completeAnimeCombat(original)).toEqual(original);
  });

  it("préserve une technique personnalisée", () => {
    const original = {
      ...fixture("Son Goku"),
      special: {
        name: "Mon attaque",
        effect: "Mon effet"
      }
    };

    expect(completeAnimeCombat(original).special)
      .toEqual(original.special);
  });

  it("ne fait aucune supposition pour un personnage inconnu", () => {
    const original = fixture("Personnage inconnu");
    expect(completeAnimeCombat(original)).toEqual(original);
  });

  it("ne régénère pas les statistiques à chaque lecture", () => {
    const result = completeAnimeCombat(fixture("Son Goku"));

    expect(completeAnimeCombat(result)).toEqual(result);
  });
});
