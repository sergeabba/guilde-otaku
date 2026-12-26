// Guilde Otaku Awards : types partagés (serveur et client). Aucun type de ce fichier ne
// porte de résultat : les décomptes vivent dans `tally.ts`, qui n'est importé que par le
// serveur (routes du propriétaire).

export const EDITION_STATUSES = ["draft", "announced", "nominations", "voting", "paused", "closed", "results", "archived"] as const;
export type EditionStatus = (typeof EDITION_STATUSES)[number];

/** États d'une catégorie : en préparation (draft) et masquée (hidden) ne sont jamais publics ;
 *  annoncée = intitulé et description publics, sans nommés ; nominations = nommés publics, vote
 *  fermé ; open = ouverte au vote (si l'édition l'est aussi) ; closed = vote clos. Le lauréat
 *  n'est révélé que par la publication de son résultat. */
export const CATEGORY_STATUSES = ["draft", "hidden", "announced", "nominations", "open", "closed"] as const;
export type CategoryStatus = (typeof CATEGORY_STATUSES)[number];

/** Types de scrutin, réglés indépendamment pour chaque catégorie. */
export const BALLOT_KINDS = ["single", "multi", "ranked", "pair", "yesno", "choices", "free"] as const;
export type BallotKind = (typeof BALLOT_KINDS)[number];

export const NOMINEE_KINDS = ["member", "duo", "group", "team", "anime", "manga", "game", "music", "event", "creation", "custom"] as const;
export type NomineeKind = (typeof NOMINEE_KINDS)[number];

/** Départage : ex aequo (par défaut), plus de premières places (classement), ou décision
 *  motivée du propriétaire au moment de la validation. Jamais de tirage au sort. */
export const TIE_BREAKS = ["ex_aequo", "first_places", "owner"] as const;
export type TieBreak = (typeof TIE_BREAKS)[number];

export interface ChoiceOption { id: string; label: string }

export interface CategoryConfig {
  /** Nombre minimal et maximal de sélections (multi, ranked, pair, choices). */
  min: number;
  max: number;
  /** Barème du classement : points du 1er, du 2e, ... (ranked). */
  points: number[];
  allowAbstain: boolean;
  required: boolean;
  allowSelfVote: boolean;
  allowChange: boolean;
  tieBreak: TieBreak;
  /** Options de la question à choix personnalisés (choices). */
  choices: ChoiceOption[];
  /** Longueur maximale d'une réponse libre (free). */
  maxLength: number;
  /** Famille d'affichage (majeure, communaute, chaos, relations, culture, hommage) ; vide = d'après l'identifiant. */
  family: string;
  /** Distinction honorifique : remise sans nomination, sans scrutin, sans classement. */
  honorary: boolean;
  /** Type de candidature attendu (aide de l'admin et contrôle des nommés). */
  candidate: CandidateType;
  /** Taille d'un nommé collectif (groupe, drama) ; un duo ou un couple compte toujours deux membres. */
  groupMin: number;
  groupMax: number;
  /** Plusieurs gagnants indépendants possibles (co-lauréats). */
  coLaureates: boolean;
  /** Préférence de publication, sans effet sur le scrutin. */
  publishRanking?: boolean;
}

export const CANDIDATE_TYPES = ["membre", "duo", "couple", "groupe", "oeuvre", "expression", "libre"] as const;
export type CandidateType = (typeof CANDIDATE_TYPES)[number];

export interface Edition {
  id: number;
  slug: string;
  year: number;
  title: string;
  tagline: string;
  intro: string;
  rules: string;
  status: EditionStatus;
  ceremonyAt: string | null;
  nominationsAt: string | null;
  voteOpensAt: string | null;
  voteClosesAt: string | null;
  posterUrl: string | null;
  /** Identité visuelle : couleur d'accent et intitulé décoratif en rōmaji. */
  accent: string;
  romaji: string;
}

export interface Category {
  id: number;
  editionId: number;
  position: number;
  slug: string;
  title: string;
  description: string;
  question: string;
  emblem: string;
  mediaUrl: string | null;
  kind: BallotKind;
  config: CategoryConfig;
  status: CategoryStatus;
  opensAt: string | null;
  closesAt: string | null;
}

export interface Nominee {
  id: number;
  categoryId: number;
  position: number;
  kind: NomineeKind;
  /** Membres représentés (un membre, un duo, un groupe, une équipe). */
  memberIds: number[];
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string | null;
  linkUrl: string | null;
  /** Retiré : reste en base pour ne pas casser les bulletins, ignoré au dépouillement. */
  withdrawn: boolean;
}

/** Identité canonique d'une œuvre proposée par un votant (recherche dynamique ou saisie manuelle). */
export interface WorkVote {
  canonicalKey: string;
  provider: "anilist" | "jikan" | "tmdb" | "mangadex" | "manual";
  externalId: string;
  crossIds?: { anilistId?: number; malId?: number };
  kind: "ANIME" | "MANGA";
  title: string;
  altTitles?: string[];
  coverUrl?: string | null;
  year?: number | null;
  manual?: boolean;
}

export interface WorkWinnerMeta {
  title: string;
  coverUrl?: string | null;
  year?: number | null;
  kind?: "ANIME" | "MANGA";
}

/** Réponse d'un votant pour une catégorie, déjà validée par le serveur. */
export type Answer =
  | { abstain: true }
  | { nominee: number }
  | { nominees: number[] }
  | { ranking: number[] }
  | { members: number[] }
  | { value: "yes" | "no" }
  | { choices: string[] }
  | { text: string }
  | { work: WorkVote };

export type AnswerMap = Record<number, Answer>;
