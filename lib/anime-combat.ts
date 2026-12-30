import { parseMemberExtras } from "./member-extras";
import { portraitCharacter } from "./series-logo";
import type { Member } from "../data/members";

// Les notes sont des estimations pour Guilde Otaku,
// et non des statistiques officielles des oeuvres.

type CombatProfile = {
  aliases: string[];
  universe: string;
  role: string;
  force: number;
  vitesse: number;
  technique: number;
  special: string;
  effect: string;
  techniques: string[];
};

const CATALOGUE: CombatProfile[] = [
  {
    aliases: ["Son Goku", "Goku", "Kakarot", "Kakarotto"],
    universe: "Dragon Ball",
    role: "Combattant polyvalent",
    force: 98, vitesse: 99, technique: 96,
    special: "Kamehameha",
    effect: "Concentre son ki pour projeter une puissante vague énergétique.",
    techniques: ["Kamehameha", "Déplacement instantané", "Genki Dama", "Ultra Instinct"]
  },
  {
    aliases: ["Vegeta", "Prince Vegeta"],
    universe: "Dragon Ball",
    role: "Combattant offensif",
    force: 98, vitesse: 96, technique: 94,
    special: "Final Flash",
    effect: "Libère une puissante décharge de ki concentrée.",
    techniques: ["Final Flash", "Big Bang Attack", "Galick Gun"]
  },
  {
    aliases: ["Son Gohan", "Gohan"],
    universe: "Dragon Ball",
    role: "Combattant explosif",
    force: 97, vitesse: 92, technique: 93,
    special: "Masenko",
    effect: "Projette une attaque énergétique concentrée.",
    techniques: ["Masenko", "Kamehameha"]
  },
  {
    aliases: ["Erza Scarlet", "Erza Scarlett", "Erza"],
    universe: "Fairy Tail",
    role: "Épéiste polyvalente",
    force: 94, vitesse: 86, technique: 98,
    special: "Roue céleste",
    effect: "Utilise le rééquipement pour invoquer une multitude de lames et adapter son armure au combat.",
    techniques: ["Rééquipement", "Roue céleste", "Armure du Purgatoire", "Armure adamantine"]
  },
  {
    aliases: ["Natsu Dragneel", "Natsu"],
    universe: "Fairy Tail",
    role: "Combattant élémentaire",
    force: 95, vitesse: 88, technique: 86,
    special: "Hurlement du Dragon de Feu",
    effect: "Projette un puissant souffle de flammes.",
    techniques: ["Magie du Dragon Slayer", "Poing du Dragon de Feu", "Hurlement du Dragon de Feu"]
  },
  {
    aliases: ["Lucy Heartfilia", "Lucy"],
    universe: "Fairy Tail",
    role: "Invocatrice",
    force: 58, vitesse: 74, technique: 95,
    special: "Urano Metria",
    effect: "Déploie une puissante magie céleste.",
    techniques: ["Invocation des esprits célestes", "Star Dress", "Urano Metria"]
  },
  {
    aliases: ["Mirajane Strauss", "Mirajane"],
    universe: "Fairy Tail",
    role: "Combattante métamorphe",
    force: 95, vitesse: 87, technique: 93,
    special: "Satan Soul",
    effect: "Adopte une forme démoniaque aux capacités offensives accrues.",
    techniques: ["Take Over", "Satan Soul", "Satan Soul Halphas"]
  },
  {
    aliases: ["Grey Fullbuster", "Gray Fullbuster"],
    universe: "Fairy Tail",
    role: "Mage de glace",
    force: 87, vitesse: 84, technique: 95,
    special: "Ice Make",
    effect: "Façonne la glace pour créer des armes et des structures.",
    techniques: ["Ice Make", "Ice Devil Slayer Magic"]
  },
  {
    aliases: ["Wendy Marvell", "Wendy"],
    universe: "Fairy Tail",
    role: "Soutien élémentaire",
    force: 65, vitesse: 85, technique: 96,
    special: "Enchantement",
    effect: "Renforce ses alliés et manipule la magie du Dragon Céleste.",
    techniques: ["Enchantement", "Magie de guérison", "Hurlement du Dragon Céleste"]
  },
  {
    aliases: ["Livaï Ackerman", "Levi Ackerman", "Livai Ackerman", "Rivaille"],
    universe: "L'Attaque des Titans",
    role: "Assassin aérien",
    force: 78, vitesse: 98, technique: 99,
    special: "Assaut tridimensionnel",
    effect: "Combine une mobilité aérienne exceptionnelle et des frappes précises avec son équipement tridimensionnel.",
    techniques: ["Maniement des doubles lames", "Mobilité tridimensionnelle", "Assaut rotatif"]
  },
  {
    aliases: ["Mikasa Ackerman", "Mikasa"],
    universe: "L'Attaque des Titans",
    role: "Combattante mobile",
    force: 85, vitesse: 95, technique: 96,
    special: "Assaut aérien",
    effect: "Exploite sa mobilité et sa maîtrise des lames pour attaquer avec précision.",
    techniques: ["Combat tridimensionnel", "Doubles lames", "Lances foudroyantes"]
  },
  {
    aliases: ["Eikichi Onizuka", "Onizuka"],
    universe: "Great Teacher Onizuka",
    role: "Combattant de rue",
    force: 83, vitesse: 72, technique: 74,
    special: "Résistance d'Onizuka",
    effect: "S'appuie sur une grande endurance physique, son audace et son expérience des bagarres.",
    techniques: ["Combat au corps à corps", "Endurance", "Improvisation"]
  },
  {
    aliases: ["Roy Mustang"],
    universe: "Fullmetal Alchemist",
    role: "Mage à distance",
    force: 83, vitesse: 76, technique: 98,
    special: "Alchimie de flamme",
    effect: "Manipule les flammes avec une précision exceptionnelle.",
    techniques: ["Alchimie de flamme", "Combustion ciblée"]
  },
  {
    aliases: ["Edward Elric", "Edward"],
    universe: "Fullmetal Alchemist",
    role: "Alchimiste polyvalent",
    force: 82, vitesse: 90, technique: 98,
    special: "Transmutation sans cercle",
    effect: "Transforme rapidement la matière et adapte le terrain.",
    techniques: ["Transmutation", "Lame d'automail", "Alchimie du terrain"]
  },
  {
    aliases: ["Naruto Uzumaki", "Naruto"],
    universe: "Naruto",
    role: "Ninja polyvalent",
    force: 96, vitesse: 96, technique: 94,
    special: "Rasenshuriken",
    effect: "Combine le Rasengan et la nature de chakra du vent.",
    techniques: ["Multiclonage", "Rasengan", "Rasenshuriken", "Mode ermite"]
  },
  {
    aliases: ["Sasuke Uchiha", "Sasuke Uchiwa", "Sasuke"],
    universe: "Naruto",
    role: "Ninja tacticien",
    force: 94, vitesse: 96, technique: 98,
    special: "Chidori",
    effect: "Concentre du chakra de foudre pour une attaque perforante.",
    techniques: ["Sharingan", "Chidori", "Amaterasu", "Susanoo"]
  },
  {
    aliases: ["Itachi Uchiha", "Itachi Uchiwa", "Itachi"],
    universe: "Naruto",
    role: "Spécialiste des illusions",
    force: 82, vitesse: 90, technique: 99,
    special: "Tsukuyomi",
    effect: "Enferme la cible dans un puissant genjutsu.",
    techniques: ["Tsukuyomi", "Amaterasu", "Susanoo"]
  },
  {
    aliases: ["Satoru Gojo", "Gojo Satoru", "Gojo"],
    universe: "Jujutsu Kaisen",
    role: "Exorciste défensif",
    force: 97, vitesse: 96, technique: 100,
    special: "Hollow Purple",
    effect: "Combine les techniques de répulsion et d'attraction de son pouvoir de l'Infini.",
    techniques: ["Infini", "Bleu", "Rouge", "Violet", "Expansion du territoire"]
  },
  {
    aliases: ["Ryomen Sukuna", "Sukuna"],
    universe: "Jujutsu Kaisen",
    role: "Exorciste offensif",
    force: 98, vitesse: 95, technique: 99,
    special: "Sanctuaire malveillant",
    effect: "Déploie un territoire reposant sur ses techniques de tranchage.",
    techniques: ["Dismantle", "Cleave", "Sanctuaire malveillant"]
  },
  {
    aliases: ["Ichigo Kurosaki", "Ichigo"],
    universe: "Bleach",
    role: "Épéiste offensif",
    force: 97, vitesse: 98, technique: 92,
    special: "Getsuga Tensho",
    effect: "Projette une vague d'énergie spirituelle avec son Zanpakuto.",
    techniques: ["Getsuga Tensho", "Shunpo", "Tensa Zangetsu"]
  },
  {
    aliases: ["Sosuke Aizen", "Aizen"],
    universe: "Bleach",
    role: "Tacticien spirituel",
    force: 96, vitesse: 94, technique: 100,
    special: "Kyoka Suigetsu",
    effect: "Manipule les perceptions de ses adversaires par hypnose.",
    techniques: ["Kyoka Suigetsu", "Kido", "Shunpo"]
  },
  {
    aliases: ["Monkey D. Luffy", "Monkey D Luffy", "Luffy"],
    universe: "One Piece",
    role: "Combattant imprévisible",
    force: 97, vitesse: 95, technique: 90,
    special: "Gear Fifth",
    effect: "Exploite sa transformation pour combattre avec une liberté exceptionnelle.",
    techniques: ["Gear Second", "Gear Fourth", "Gear Fifth", "Haki"]
  },
  {
    aliases: ["Roronoa Zoro", "Zoro"],
    universe: "One Piece",
    role: "Épéiste",
    force: 97, vitesse: 87, technique: 97,
    special: "Santoryu",
    effect: "Exécute des attaques puissantes en maniant trois sabres.",
    techniques: ["Santoryu", "Oni Giri", "Haki"]
  },
  {
    aliases: ["Sanji", "Vinsmoke Sanji"],
    universe: "One Piece",
    role: "Combattant rapide",
    force: 90, vitesse: 97, technique: 94,
    special: "Ifrit Jambe",
    effect: "Combine des coups de pied rapides et une chaleur intense.",
    techniques: ["Diable Jambe", "Sky Walk", "Ifrit Jambe"]
  },
  {
    aliases: ["Asta"],
    universe: "Black Clover",
    role: "Épéiste anti-magie",
    force: 96, vitesse: 91, technique: 90,
    special: "Anti-magie",
    effect: "Neutralise la magie adverse à l'aide de ses épées.",
    techniques: ["Demon Slayer Sword", "Demon Dweller Sword", "Devil Union"]
  },
  {
    aliases: ["Yuno", "Yuno Grinberryall"],
    universe: "Black Clover",
    role: "Mage aérien",
    force: 87, vitesse: 98, technique: 96,
    special: "Spirit Dive",
    effect: "Exploite sa symbiose avec l'esprit du vent.",
    techniques: ["Magie du vent", "Spirit Dive", "Magie des étoiles"]
  },
  {
    aliases: ["Killua Zoldyck", "Kirua Zoldik", "Killua"],
    universe: "Hunter x Hunter",
    role: "Assassin électrique",
    force: 79, vitesse: 99, technique: 94,
    special: "Godspeed",
    effect: "Amplifie sa réactivité et sa vitesse grâce à son aura électrique.",
    techniques: ["Godspeed", "Whirlwind", "Nen électrique"]
  }
];

function normalize(value: string): string {
  return value.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function emptyText(value: unknown): boolean {
  return typeof value !== "string" ||
    ["", "-", "inconnu", "aucun", "a definir",
     "non renseigne", "non defini"].includes(normalize(value));
}

function validStat(value: unknown): value is number {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 && value <= 100;
}

export function findCombatProfile(character?: string | null) {
  if (!character) return null;

  const key = normalize(character);

  return CATALOGUE.find(p =>
    p.aliases.some(alias => normalize(alias) === key)
  ) ?? null;
}

type AnimeCombatMember = Pick<Member, "id"> & {
  extras?: unknown;
  stats?: Partial<NonNullable<Member["stats"]>> | null;
  special?: Partial<NonNullable<Member["special"]>> | null;
};

export function getAnimeCombat(member: AnimeCombatMember) {
  return findCombatProfile(portraitCharacter({
    id: member.id,
    extras: parseMemberExtras(member.extras) ?? undefined
  }));
}

export function completeAnimeCombat<T extends AnimeCombatMember>(member: T): T {
  const profile = getAnimeCombat(member);

  if (!profile) return member;

  const keys = ["force", "vitesse", "technique"] as const;

  const entirelyDefault = keys.every(k => {
    const value = member.stats?.[k];
    return !validStat(value) || value === 50;
  });

  const stats = {
    ...member.stats,
    force: profile.force,
    vitesse: profile.vitesse,
    technique: profile.technique
  };

  for (const k of keys) {
    const existing = member.stats?.[k];

    if (validStat(existing) && !entirelyDefault) {
      stats[k] = existing;
    }
  }

  const name = member.special?.name;
  const effect = member.special?.effect;

  const special =
    emptyText(name) && emptyText(effect)
      ? { name: profile.special, effect: profile.effect }
      : member.special;

  return {
    ...member,
    stats,
    ...(special ? { special } : {})
  } as T;
}
