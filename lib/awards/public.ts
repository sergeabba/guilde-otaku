// Formes des données des Awards qui peuvent quitter le serveur.
// Ce fichier ne contient que des types : la page publique et le parcours de vote l'importent.
// Rien ici ne porte un décompte, un pourcentage provisoire ou une réponse d'un autre votant.
import type { BallotKind, CategoryStatus, ChoiceOption, NomineeKind, TieBreak } from "./types";
import type { PublicPhase } from "./engine";

export interface PublicMember {
  id: number; name: string; first: string; rank: string; romaji: string; accent: string;
  anime: string | null; real: string | null; animePos: string; realPos: string; animeZoom: number; realZoom: number;
  series: { title: string; logo: string | null } | null;
  awards: { title: string; year?: number }[];
}

export interface PublicNominee {
  id: number; kind: NomineeKind; memberIds: number[]; title: string; subtitle: string; description: string;
  imageUrl: string | null; linkUrl: string | null;
}

/** Règles affichées au votant (sous-ensemble de la configuration, sans rien de secret). */
export interface PublicRules {
  min: number; max: number; points: number[]; allowAbstain: boolean; required: boolean; allowSelfVote: boolean;
  allowChange: boolean; tieBreak: TieBreak; choices: ChoiceOption[]; maxLength: number;
}

export interface PublicWinner {
  /** Nommés lauréats (vides pour un duo composé ou une option). */
  nomineeIds: number[];
  /** Membres d'un duo ou groupe composé par les votants. */
  memberIds: number[];
  label: string | null;
  title: string | null;
  mention: string | null;
  message: string | null;
  /** Couverture d'une œuvre lauréate issue d'un vote dynamique. */
  coverUrl?: string | null;
  /** Seulement si le propriétaire l'a explicitement publié. */
  pct: number | null;
  exAequo: boolean;
  /** Places 2 et 3 (rangs seulement, ex aequo réunis), vide si le podium n'est pas publié. */
  podium: PublicPodiumPlace[];
}

export interface PublicPodiumPlace { place: number; nomineeIds: number[]; memberIds: number[]; label: string | null; coverUrl?: string | null; exAequo: boolean }

export interface PublicCategory {
  id: number; position: number; slug: string; title: string; description: string; question: string; emblem: string;
  mediaUrl: string | null; kind: BallotKind; rules: PublicRules; status: CategoryStatus; opensAt: string | null; closesAt: string | null;
  /** Famille d'affichage choisie par l'admin, distinction honorifique (sans scrutin). */
  config?: { family?: string; honorary?: boolean };
  /** Recherche dynamique Anime/Manga activée côté votant pour cette catégorie. */
  workSearch?: "ANIME" | "MANGA";
  /** Ouverte au vote à l'instant du rendu. */
  open: boolean;
  /** null tant que les nominations ne sont pas annoncées. */
  nominees: PublicNominee[] | null;
  winner: PublicWinner | null;
}

export interface PublicEdition {
  slug: string; year: number; title: string; tagline: string; intro: string; rules: string;
  ceremonyAt: string | null; nominationsAt: string | null; voteOpensAt: string | null; voteClosesAt: string | null;
  posterUrl: string | null; accent: string; romaji: string; phase: PublicPhase;
}

export interface PublicAwards {
  /** false : tables absentes ou base inaccessible (la page montre l'attente et le Hall of Fame). */
  available: boolean;
  demo: boolean;
  edition: PublicEdition | null;
  categories: PublicCategory[];
  members: PublicMember[];
  archives: { slug: string; year: number; title: string }[];
}

/** Ce que le votant connecté voit de lui-même (jamais les réponses des autres). */
export interface VoterView {
  label: string;
  edition: string;
  answers: Record<number, unknown>;
  voterMemberId: number | null;
}
