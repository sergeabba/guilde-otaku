// Modèles officiels des catégories Awards 2026 et parseurs d'import en masse (JSON, CSV, texte).
// Aucune opération de base de données ici : fonctions pures partagées client/serveur.
import { FAMILY_IDS } from "./families";
import { BALLOT_KINDS, CANDIDATE_TYPES, NOMINEE_KINDS, type BallotKind, type CandidateType, type NomineeKind } from "./types";

export const AWARD_EMBLEMS = [
  "etoile", "couronne", "podium", "duo", "ecran", "micro",
  "sceau", "plume", "banniere", "eclair", "liens", "livre", "laurier",
] as const;
export type AwardEmblem = (typeof AWARD_EMBLEMS)[number];

export interface CategoryPreset {
  position: number;
  slug: string;
  title: string;
  emblem: AwardEmblem;
  family: (typeof FAMILY_IDS)[number];
  candidate: CandidateType;
  kind?: BallotKind;
  honorary?: boolean;
  coLaureates?: boolean;
  groupMin?: number;
  groupMax?: number;
  question: string;
  description: string;
}

export const AWARDS_2026_PRESET: readonly CategoryPreset[] = [
  // Majeures
  {
    position: 0, slug: "ballon-d-or", title: "Ballon d'Or", emblem: "couronne",
    family: "majeure", candidate: "membre",
    question: "Qui mérite le Ballon d'Or 2026 ?",
    description: "La plus haute distinction de la Guilde : le membre le plus décisif, celui qui a le plus marqué l'année.",
  },
  {
    position: 1, slug: "mvp", title: "MVP", emblem: "couronne",
    family: "majeure", candidate: "membre",
    question: "Qui est le MVP de l'année ?",
    description: "Le membre le plus précieux de l'année pour la Guilde, celui sans qui le groupe n'aurait pas été le même.",
  },
  {
    position: 2, slug: "homme-de-l-annee", title: "Homme de l'année", emblem: "etoile",
    family: "majeure", candidate: "membre",
    question: "Qui est l'homme de l'année ?",
    description: "Le membre qui a porté l'année par sa présence et ses contributions.",
  },
  {
    position: 3, slug: "femme-de-l-annee", title: "Femme de l'année", emblem: "etoile",
    family: "majeure", candidate: "membre",
    question: "Qui est la femme de l'année ?",
    description: "La membre qui a porté l'année par sa présence et ses contributions.",
  },
  // Communauté
  {
    position: 4, slug: "admin-de-l-annee", title: "Meilleur Admin", emblem: "sceau",
    family: "communaute", candidate: "membre",
    question: "Quel admin a le mieux tenu la Guilde cette année ?",
    description: "L'administrateur ou l'administratrice qui a le mieux fait vivre et protégé la Guilde.",
  },
  {
    position: 5, slug: "recruteur-de-l-annee", title: "Meilleur Recruteur", emblem: "plume",
    family: "communaute", candidate: "membre",
    question: "Qui a fait entrer les meilleures recrues ?",
    description: "Le membre dont les invitations ont le plus enrichi la Guilde.",
  },
  {
    position: 6, slug: "recrue-de-l-annee", title: "Recrue de l'année", emblem: "etoile",
    family: "communaute", candidate: "membre",
    question: "Quelle est la meilleure recrue de l'année ?",
    description: "Le nouveau membre qui s'est imposé le plus vite.",
  },
  {
    position: 7, slug: "animatrice-de-l-annee", title: "Meilleur animateur ou animatrice", emblem: "micro",
    family: "communaute", candidate: "membre",
    question: "Qui a le mieux animé la Guilde cette année ?",
    description: "Quiz, débats, soirées : la personne qui a le plus animé la vie du groupe.",
  },
  {
    position: 8, slug: "recommandations-de-l-annee", title: "Recommandations de l'année", emblem: "plume",
    family: "communaute", candidate: "membre",
    question: "Qui a fait les meilleures recommandations cette année ?",
    description: "Le membre dont les recommandations d'animes, mangas ou œuvres ont le plus servi au groupe.",
  },
  // Chaos
  {
    position: 9, slug: "antagoniste-de-l-annee", title: "Antagoniste de l'année", emblem: "sceau",
    family: "chaos", candidate: "membre",
    question: "Qui est l'antagoniste de l'année ?",
    description: "Le membre qui a le plus fait réagir : citations, notes vocales et prises de position.",
  },
  {
    position: 10, slug: "le-plus-maudit", title: "Le plus maudit", emblem: "eclair",
    family: "chaos", candidate: "membre",
    question: "Qui est le plus maudit de l'année ?",
    description: "Distinction humoristique : le membre que la chance a le plus souvent oublié.",
  },
  {
    position: 11, slug: "maitre-du-fey", title: "Maître du Fey", emblem: "sceau",
    family: "chaos", candidate: "membre",
    question: "Qui est le Maître du Fey ?",
    description: "Distinction propre à la Guilde.",
  },
  {
    position: 12, slug: "clash-de-l-annee", title: "Clash de l'année", emblem: "eclair",
    family: "chaos", candidate: "membre",
    question: "Qui a signé le clash de l'année ?",
    description: "Le membre auteur du clash qui a le plus marqué le groupe.",
  },
  {
    position: 13, slug: "drama-de-l-annee", title: "Drama de l'année", emblem: "podium",
    family: "chaos", candidate: "groupe", groupMin: 2, groupMax: 8,
    question: "Quel est le drama de l'année ?",
    description: "Distinction collective : les membres réunis dans le drama qui a le plus fait parler.",
  },
  {
    position: 14, slug: "surcote-de-l-annee", title: "Surcoté de l'année", emblem: "podium",
    family: "chaos", candidate: "membre",
    question: "Qui est le plus surcoté de l'année ?",
    description: "Distinction humoristique : la réputation qui dépasse (peut-être) la réalité.",
  },
  {
    position: 15, slug: "sous-cote-de-l-annee", title: "Sous-coté de l'année", emblem: "podium",
    family: "chaos", candidate: "membre", coLaureates: true,
    question: "Qui est le plus sous-coté de l'année ?",
    description: "Le membre dont la valeur mérite d'être enfin reconnue.",
  },
  {
    position: 16, slug: "fantome-de-l-annee", title: "Fantôme de l'année", emblem: "ecran",
    family: "chaos", candidate: "membre",
    question: "Qui est le fantôme de l'année ?",
    description: "Distinction humoristique : le membre le plus discret, présent sans jamais se montrer.",
  },
  {
    position: 17, slug: "depart-de-l-annee", title: "Meilleur Départ", emblem: "plume",
    family: "chaos", candidate: "membre",
    question: "Quel départ a le plus marqué l'année ?",
    description: "Le départ, ou le retour, qui a le plus marqué la Guilde.",
  },
  // Relations
  {
    position: 18, slug: "duo-de-l-annee", title: "Duo de l'année", emblem: "duo",
    family: "relations", candidate: "duo", groupMin: 2, groupMax: 2,
    question: "Quel est le duo de l'année ?",
    description: "Deux membres inséparables, dans les discussions comme dans les délires.",
  },
  {
    position: 19, slug: "couple-de-l-annee", title: "Meilleur Couple", emblem: "liens",
    family: "relations", candidate: "couple", groupMin: 2, groupMax: 2,
    question: "Quel est le couple de l'année ?",
    description: "Deux membres, une seule candidature.",
  },
  // Culture
  {
    position: 20, slug: "anime-de-l-annee", title: "Anime de l'année", emblem: "ecran",
    family: "culture", candidate: "oeuvre",
    question: "Quel est l'anime de l'année ?",
    description: "L'anime qui a le plus marqué la Guilde cette année.",
  },
  {
    position: 21, slug: "manga-le-plus-discute", title: "Manga qui a le plus fait parler le groupe", emblem: "livre",
    family: "culture", candidate: "oeuvre", coLaureates: true,
    question: "Quel manga a le plus fait parler le groupe ?",
    description: "Le manga qui a le plus alimenté les débats et les réactions de la Guilde.",
  },
  {
    position: 22, slug: "anime-sous-estime", title: "Anime dont on n'a pas assez parlé", emblem: "ecran",
    family: "culture", candidate: "oeuvre", coLaureates: true,
    question: "Quel anime méritait qu'on en parle plus ?",
    description: "La pépite ou l'anime sous-exposé qui méritait davantage de discussions.",
  },
  {
    position: 23, slug: "mot-de-l-annee", title: "Mot de l'année", emblem: "plume",
    family: "culture", candidate: "expression",
    question: "Quel est le mot de l'année ?",
    description: "Le mot, la phrase culte ou l'expression qui a marqué le vocabulaire de la Guilde.",
  },
  {
    position: 24, slug: "note-vocale-de-l-annee", title: "Meilleure note vocale", emblem: "micro",
    family: "culture", candidate: "membre",
    question: "Quelle est la meilleure note vocale de l'année ?",
    description: "Le membre auteur de la note vocale la plus mémorable.",
  },
  // Hommage
  {
    position: 25, slug: "jaize-d-or", title: "Jaïze d'Or", emblem: "laurier",
    family: "hommage", candidate: "membre", honorary: true,
    question: "",
    description: "Hommage annuel de la Guilde exclusivement réservé à Jaïze. Remis hors compétition, sans nomination ni vote.",
  },
];

export const slugifyAward = (s: string): string =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

export const normAwardKey = (s: string): string =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

export interface CategoryImportItem {
  position?: number;
  slug: string;
  title: string;
  question?: string;
  description?: string;
  emblem?: string;
  family?: string;
  candidate?: CandidateType;
  kind?: BallotKind;
  honorary?: boolean;
  coLaureates?: boolean;
  groupMin?: number;
  groupMax?: number;
  status?: "draft" | "hidden" | "announced" | "nominations";
}

export interface ParsedImport<T> {
  items: T[];
  errors: string[];
  duplicates: string[];
}

function parseBoolToken(v: unknown): boolean | undefined {
  if (typeof v === "boolean") return v;
  if (typeof v === "string") {
    const s = normAwardKey(v);
    if (["true", "oui", "yes", "1", "vrai"].includes(s)) return true;
    if (["false", "non", "no", "0", "faux"].includes(s)) return false;
  }
  return undefined;
}

/** Découpe une ligne CSV en respectant les guillemets doubles. */
export function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "\"") {
      if (inQ && line[i + 1] === "\"") { cur += "\""; i++; }
      else inQ = !inQ;
    } else if (ch === sep && !inQ) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function pickEmblem(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const k = normAwardKey(raw).replace(/\s+/g, "-");
  return (AWARD_EMBLEMS as readonly string[]).includes(k) ? k : undefined;
}

function pickFamily(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const k = normAwardKey(raw).replace(/\s+/g, "");
  const map: Record<string, string> = {
    majeure: "majeure", majeures: "majeure", distinctionsmajeures: "majeure",
    communaute: "communaute",
    chaos: "chaos", awardsduchaos: "chaos",
    relations: "relations", relationscommunautaires: "relations",
    culture: "culture", cultureotaku: "culture",
    hommage: "hommage",
  };
  return map[k] ?? (FAMILY_IDS.includes(k) ? k : undefined);
}

function pickCandidate(raw: unknown): CandidateType | undefined {
  if (typeof raw !== "string") return undefined;
  const k = normAwardKey(raw).replace(/\s+/g, "");
  const map: Record<string, CandidateType> = {
    membre: "membre", member: "membre", personne: "membre",
    duo: "duo",
    couple: "couple",
    groupe: "groupe", group: "groupe", collectif: "groupe", drama: "groupe",
    oeuvre: "oeuvre", anime: "oeuvre", manga: "oeuvre",
    expression: "expression", mot: "expression", moment: "expression",
    libre: "libre", custom: "libre",
  };
  return map[k] ?? (CANDIDATE_TYPES.includes(k as CandidateType) ? (k as CandidateType) : undefined);
}

function normalizeCategoryRecord(raw: Record<string, unknown>, fallbackPos: number): CategoryImportItem | string {
  const title = String(raw.title ?? raw.titre ?? raw.name ?? raw.nom ?? "").replace(/\s+/g, " ").trim();
  if (!title) return "Ligne ignorée : titre manquant.";
  const rawSlug = String(raw.slug ?? raw.identifiant ?? "").trim();
  const slug = slugifyAward(rawSlug || title);
  if (slug.length < 2) return `« ${title} » : identifiant invalide.`;
  const cfg = raw.config && typeof raw.config === "object" ? (raw.config as Record<string, unknown>) : {};
  const kindRaw = String(raw.kind ?? raw.scrutin ?? "").trim().toLowerCase();
  const kind = BALLOT_KINDS.includes(kindRaw as BallotKind) ? (kindRaw as BallotKind) : undefined;
  const honorary = parseBoolToken(raw.honorary ?? raw.hommage ?? raw.honorifique ?? cfg.honorary) ?? slug === "jaize-d-or";
  const coLaureates = parseBoolToken(raw.coLaureates ?? raw.co_laureates ?? raw.colauréats ?? raw.colaureats ?? cfg.coLaureates);
  const posNum = raw.position !== undefined && raw.position !== "" ? Number(raw.position) : fallbackPos;
  const groupMin = raw.groupMin ?? raw.group_min ?? cfg.groupMin;
  const groupMax = raw.groupMax ?? raw.group_max ?? cfg.groupMax;
  const statusRaw = String(raw.status ?? raw.statut ?? "").trim().toLowerCase();
  const status = (["draft", "hidden", "announced", "nominations"] as const).includes(statusRaw as never)
    ? (statusRaw as CategoryImportItem["status"]) : undefined;
  return {
    ...(Number.isInteger(posNum) && posNum >= 0 ? { position: posNum } : {}),
    slug,
    title: title.slice(0, 80),
    ...(raw.question !== undefined ? { question: String(raw.question).replace(/\s+/g, " ").trim().slice(0, 200) } : {}),
    ...(raw.description !== undefined ? { description: String(raw.description).trim().slice(0, 1200) } : {}),
    ...(pickEmblem(raw.emblem ?? raw.embleme ?? raw["emblème"]) ? { emblem: pickEmblem(raw.emblem ?? raw.embleme ?? raw["emblème"]) } : {}),
    ...(pickFamily(raw.family ?? raw.famille ?? cfg.family) ? { family: pickFamily(raw.family ?? raw.famille ?? cfg.family) } : {}),
    ...(pickCandidate(raw.candidate ?? raw.candidature ?? cfg.candidate) ? { candidate: pickCandidate(raw.candidate ?? raw.candidature ?? cfg.candidate) } : {}),
    ...(kind ? { kind } : {}),
    ...(honorary ? { honorary: true } : raw.honorary !== undefined || raw.hommage !== undefined ? { honorary: false } : {}),
    ...(coLaureates !== undefined ? { coLaureates } : {}),
    ...(groupMin !== undefined && Number.isInteger(Number(groupMin)) ? { groupMin: Number(groupMin) } : {}),
    ...(groupMax !== undefined && Number.isInteger(Number(groupMax)) ? { groupMax: Number(groupMax) } : {}),
    ...(status ? { status } : {}),
  };
}

/**
 * Parse un import de catégories au format JSON, CSV ou texte libre.
 * Texte libre : `Titre | Question | Description | Famille | Emblème | Candidature`
 * CSV : en-tête facultatif (`titre;question;description;famille;embleme;candidature;hommage;colaureats;slug`).
 */
export function parseCategoriesInput(text: string, format: "auto" | "json" | "csv" | "text" = "auto"): ParsedImport<CategoryImportItem> {
  const trimmed = text.trim();
  const errors: string[] = [];
  const duplicates: string[] = [];
  if (!trimmed) return { items: [], errors: ["Aucune donnée à importer."], duplicates: [] };

  const detected = format === "auto"
    ? (trimmed.startsWith("[") || trimmed.startsWith("{") ? "json" : /[;\t]/.test(trimmed.split(/\r?\n/)[0]) ? "csv" : "text")
    : format;

  const rawItems: Record<string, unknown>[] = [];
  if (detected === "json") {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.categories) ? parsed.categories : null;
      if (!list) return { items: [], errors: ["JSON invalide : attends un tableau [...] ou { \"categories\": [...] }."], duplicates: [] };
      for (const x of list) {
        if (x && typeof x === "object" && !Array.isArray(x)) rawItems.push(x as Record<string, unknown>);
        else errors.push("Entrée JSON ignorée (objet attendu).");
      }
    } catch {
      return { items: [], errors: ["JSON illisible : vérifie les virgules et les guillemets."], duplicates: [] };
    }
  } else {
    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
    const first = lines[0] ?? "";
    const sep = detected === "text" ? (first.includes("|") ? "|" : null) : first.includes(";") ? ";" : first.includes("\t") ? "\t" : ",";
    const defaultCols = ["title", "question", "description", "family", "emblem", "candidate", "honorary", "coLaureates", "slug"];
    let cols = defaultCols;
    let start = 0;
    if (sep) {
      const head = splitCsvLine(first, sep).map((h) => normAwardKey(h).replace(/\s+/g, "_"));
      const knownHeads = new Set(["title", "titre", "name", "nom", "question", "description", "family", "famille", "emblem", "embleme", "candidate", "candidature", "slug", "identifiant", "honorary", "hommage", "honorifique", "colaureates", "position", "status", "statut", "kind", "scrutin"]);
      if (head.filter((h) => knownHeads.has(h)).length >= 2) {
        cols = head;
        start = 1;
      }
    }
    for (let i = start; i < lines.length; i++) {
      if (!sep) {
        rawItems.push({ title: lines[i].replace(/^\d+[.)\s-]+/, "").trim() });
      } else {
        const vals = splitCsvLine(lines[i], sep);
        const rec: Record<string, unknown> = {};
        cols.forEach((c, idx) => { if (vals[idx] !== undefined && vals[idx] !== "") rec[c] = vals[idx]; });
        rawItems.push(rec);
      }
    }
  }

  const seenSlug = new Set<string>();
  const seenTitle = new Set<string>();
  const items: CategoryImportItem[] = [];
  rawItems.forEach((rec, i) => {
    const res = normalizeCategoryRecord(rec, i);
    if (typeof res === "string") { errors.push(res); return; }
    const tk = normAwardKey(res.title);
    if (seenSlug.has(res.slug) || seenTitle.has(tk)) {
      duplicates.push(res.title);
      return;
    }
    seenSlug.add(res.slug);
    seenTitle.add(tk);
    items.push(res);
  });
  return { items, errors, duplicates };
}

export interface NomineeImportItem {
  kind: NomineeKind;
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl?: string;
  linkUrl?: string;
  memberIds?: number[];
}

/**
 * Parse un import de nommés (JSON, CSV ou texte libre).
 * Texte libre : `Titre | Sous-titre | Description | Image | Lien`
 */
export function parseNomineesInput(text: string, defaultKind: NomineeKind = "custom"): ParsedImport<NomineeImportItem> {
  const trimmed = text.trim();
  const errors: string[] = [];
  const duplicates: string[] = [];
  if (!trimmed) return { items: [], errors: ["Aucune donnée à importer."], duplicates: [] };

  const rawItems: Record<string, unknown>[] = [];
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.nominees) ? parsed.nominees : null;
      if (!list) return { items: [], errors: ["JSON invalide : attends un tableau [...] ou { \"nominees\": [...] }."], duplicates: [] };
      for (const x of list) {
        if (x && typeof x === "object" && !Array.isArray(x)) rawItems.push(x as Record<string, unknown>);
      }
    } catch {
      return { items: [], errors: ["JSON illisible."], duplicates: [] };
    }
  } else {
    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
    const first = lines[0] ?? "";
    const sep = first.includes("|") ? "|" : first.includes(";") ? ";" : first.includes("\t") ? "\t" : null;
    const defaultCols = ["title", "subtitle", "description", "imageUrl", "linkUrl", "kind"];
    let cols = defaultCols;
    let start = 0;
    if (sep) {
      const head = splitCsvLine(first, sep).map((h) => normAwardKey(h).replace(/\s+/g, "_"));
      if (head.some((h) => ["title", "titre", "nom", "name"].includes(h))) { cols = head; start = 1; }
    }
    for (let i = start; i < lines.length; i++) {
      if (!sep) {
        rawItems.push({ title: lines[i].replace(/^\d+[.)\s-]+/, "").trim() });
      } else {
        const vals = splitCsvLine(lines[i], sep);
        const rec: Record<string, unknown> = {};
        cols.forEach((c, idx) => { if (vals[idx] !== undefined && vals[idx] !== "") rec[c] = vals[idx]; });
        rawItems.push(rec);
      }
    }
  }

  const seen = new Set<string>();
  const items: NomineeImportItem[] = [];
  for (const rec of rawItems) {
    const title = String(rec.title ?? rec.titre ?? rec.nom ?? rec.name ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
    if (!title) { errors.push("Ligne ignorée : nom manquant."); continue; }
    const k = normAwardKey(title);
    if (seen.has(k)) { duplicates.push(title); continue; }
    seen.add(k);
    const kindRaw = String(rec.kind ?? rec.type ?? "").trim().toLowerCase() as NomineeKind;
    const kind = NOMINEE_KINDS.includes(kindRaw) ? kindRaw : defaultKind;
    const memberIds = Array.isArray(rec.memberIds)
      ? rec.memberIds.map(Number).filter((n) => Number.isSafeInteger(n) && n > 0)
      : undefined;
    items.push({
      kind,
      title,
      ...(rec.subtitle ?? rec.sous_titre ? { subtitle: String(rec.subtitle ?? rec.sous_titre).trim().slice(0, 120) } : {}),
      ...(rec.description ? { description: String(rec.description).trim().slice(0, 800) } : {}),
      ...(rec.imageUrl ?? rec.image ? { imageUrl: String(rec.imageUrl ?? rec.image).trim().slice(0, 500) } : {}),
      ...(rec.linkUrl ?? rec.lien ? { linkUrl: String(rec.linkUrl ?? rec.lien).trim().slice(0, 500) } : {}),
      ...(memberIds?.length ? { memberIds } : {}),
    });
  }
  return { items, errors, duplicates };
}

/** Exporte les catégories courantes en JSON propre pour sauvegarde / réédition. */
export function exportCategoriesJson(cats: readonly {
  position: number; slug: string; title: string; question: string; description: string; emblem: string;
  kind: BallotKind; config: { family: string; candidate: CandidateType; honorary: boolean; coLaureates: boolean; groupMin: number; groupMax: number };
}[]): string {
  return JSON.stringify(
    cats.map((c) => ({
      position: c.position,
      slug: c.slug,
      title: c.title,
      question: c.question,
      description: c.description,
      emblem: c.emblem,
      family: c.config.family || undefined,
      candidate: c.config.candidate,
      kind: c.kind,
      ...(c.config.honorary ? { honorary: true } : {}),
      ...(c.config.coLaureates ? { coLaureates: true } : {}),
      ...(c.config.candidate === "groupe" ? { groupMin: c.config.groupMin, groupMax: c.config.groupMax } : {}),
    })),
    null,
    2,
  );
}
