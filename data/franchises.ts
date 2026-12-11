// Familles de franchises par défaut (affinités Kyōmei). Une famille regroupe des œuvres
// distinctes d'une même saga (Naruto, Naruto Shippuden, Boruto) sans les fusionner : chaque
// œuvre garde son titre, la famille sert seulement à dire « même univers ».
// Les alias sont comparés après normalisation (minuscules, sans accents ni ponctuation) :
// un titre appartient à la famille s'il est égal à un alias ou s'il commence par un alias
// suivi d'un mot (« naruto » couvre « naruto shippuden »). Pas de ressemblance approximative.
// L'administration peut ajouter des familles, des alias, et rattacher ou exclure un titre.

/** `exact` : alias comparés à l'identique seulement (titre trop générique pour la règle du préfixe). */
export interface FranchiseFamily { id: string; label: string; aliases: string[]; exact?: boolean }

export const DEFAULT_FAMILIES: FranchiseFamily[] = [
  { id: "naruto", label: "Naruto", aliases: ["naruto", "boruto"] },
  { id: "dragon-ball", label: "Dragon Ball", aliases: ["dragon ball"] },
  { id: "one-piece", label: "One Piece", aliases: ["one piece"] },
  { id: "bleach", label: "Bleach", aliases: ["bleach"] },
  { id: "fairy-tail", label: "Fairy Tail", aliases: ["fairy tail"] },
  { id: "tokyo-revengers", label: "Tokyo Revengers", aliases: ["tokyo revengers"] },
  { id: "my-hero-academia", label: "My Hero Academia", aliases: ["my hero academia", "boku no hero academia"] },
  { id: "jujutsu-kaisen", label: "Jujutsu Kaisen", aliases: ["jujutsu kaisen"] },
  { id: "demon-slayer", label: "Demon Slayer", aliases: ["demon slayer", "kimetsu no yaiba"] },
  { id: "fullmetal-alchemist", label: "Fullmetal Alchemist", aliases: ["fullmetal alchemist", "hagane no renkinjutsushi"] },
  { id: "hunter-x-hunter", label: "Hunter x Hunter", aliases: ["hunter x hunter"] },
  { id: "seven-deadly-sins", label: "The Seven Deadly Sins", aliases: ["the seven deadly sins", "seven deadly sins", "nanatsu no taizai"] },
  { id: "attack-on-titan", label: "L'Attaque des Titans", aliases: ["lattaque des titans", "attack on titan", "shingeki no kyojin"] },
  { id: "jojo", label: "JoJo's Bizarre Adventure", aliases: ["jojos bizarre adventure", "jojo no kimyou na bouken", "jojo no kimyo na boken"] },
  { id: "saint-seiya", label: "Saint Seiya", aliases: ["saint seiya", "les chevaliers du zodiaque"] },
  { id: "fate", label: "Fate", aliases: ["fate stay night", "fate zero", "fate grand order", "fate apocrypha", "fate extra", "fate strange fake", "fate kaleid liner"] },
  { id: "gundam", label: "Gundam", aliases: ["mobile suit gundam", "kidou senshi gundam", "gundam"] },
  { id: "city-hunter", label: "City Hunter", aliases: ["city hunter", "nicky larson"] },
  { id: "gintama", label: "Gintama", aliases: ["gintama"] },
  { id: "blue-lock", label: "Blue Lock", aliases: ["blue lock"] },
  { id: "slam-dunk", label: "Slam Dunk", aliases: ["slam dunk"] },
  { id: "hajime-no-ippo", label: "Hajime no Ippo", aliases: ["hajime no ippo"] },
  { id: "dr-stone", label: "Dr. Stone", aliases: ["dr stone"] },
  { id: "gto", label: "Great Teacher Onizuka", aliases: ["great teacher onizuka", "gto"] },
  { id: "fire-force", label: "Fire Force", aliases: ["fire force", "enen no shouboutai"] },
  { id: "pokemon", label: "Pokémon", aliases: ["pokemon"] },
  { id: "yu-gi-oh", label: "Yu-Gi-Oh!", aliases: ["yu gi oh"] },
  { id: "death-note", label: "Death Note", aliases: ["death note"] },
  { id: "chainsaw-man", label: "Chainsaw Man", aliases: ["chainsaw man"] },
  { id: "black-clover", label: "Black Clover", aliases: ["black clover"] },
  { id: "haikyu", label: "Haikyu!!", aliases: ["haikyu", "haikyuu"] },
  { id: "kurokos-basketball", label: "Kuroko's Basketball", aliases: ["kurokos basketball", "kuroko no basket"] },
  { id: "evangelion", label: "Evangelion", aliases: ["neon genesis evangelion", "evangelion"] },
  { id: "code-geass", label: "Code Geass", aliases: ["code geass"] },
  { id: "kakegurui", label: "Kakegurui", aliases: ["kakegurui"] },
  { id: "devil-may-cry", label: "Devil May Cry", aliases: ["devil may cry"] },
  { id: "spy-x-family", label: "Spy x Family", aliases: ["spy x family"] },
  { id: "solo-leveling", label: "Solo Leveling", aliases: ["solo leveling"] },
  { id: "vinland-saga", label: "Vinland Saga", aliases: ["vinland saga"] },
  { id: "berserk", label: "Berserk", aliases: ["berserk"], exact: true },
  { id: "monster", label: "Monster", aliases: ["monster"], exact: true },
];
