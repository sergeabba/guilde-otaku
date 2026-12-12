// Rubriques de l'administration, rangées par grandes familles (barre latérale,
// navigation mobile, tableau de bord et recherche globale s'appuient sur cette liste).
import { Award, BookOpen, Clapperboard, Gift, Image as ImageIcon, LayoutGrid, Megaphone, Handshake, Palette, Newspaper, Shirt, Smile, Sparkles, Users, Vote } from "lucide-react";

export type AdminSection = "tableau" | "accueil" | "membres" | "bibliotheque" | "film" | "atelier" | "actus" | "bons-plans" | "emojis" | "votes" | "teams" | "relations" | "affinites" | "awards" | "studio";

export interface AdminLink { key: AdminSection; href: string; label: string; desc: string; icon: typeof Users; table?: string; shortcut?: string }
export interface AdminGroup { id: string; label: string; links: AdminLink[] }

export const ADMIN_GROUPS: AdminGroup[] = [
  { id: "pilotage", label: "Pilotage", links: [
    { key: "tableau", href: "/admin", label: "Tableau", desc: "Vue d'ensemble, contrôles des fiches et Cinéma.", icon: LayoutGrid, shortcut: "t" },
  ] },
  { id: "guilde", label: "La Guilde", links: [
    { key: "membres", href: "/admin-membres", label: "Membres", desc: "Fiches, portraits et cadrage, grade, palmarès, favoris, musique, carte, pouvoirs.", icon: Users, table: "fighters", shortcut: "m" },
    { key: "relations", href: "/admin-relations", label: "Liens", desc: "Kizuna : les liens déclarés entre membres, toujours saisis à la main.", icon: Handshake, shortcut: "l" },
    { key: "affinites", href: "/admin-affinites", label: "Affinités", desc: "Kyōmei : familles d'univers, alias, rattachements et poids du calcul.", icon: Sparkles, shortcut: "k" },
    { key: "teams", href: "/admin-teams", label: "Teams", desc: "Compositions de basket et de foot.", icon: Shirt },
  ] },
  { id: "evenements", label: "Événements", links: [
    { key: "accueil", href: "/admin-accueil", label: "Accueil et événements", desc: "Événement à la une, Otaku mis à l'honneur, bandeau des Awards en décembre.", icon: Megaphone, shortcut: "e" },
    { key: "awards", href: "/admin-awards", label: "Awards", desc: "Assistant de préparation, édition, catégories, nommés, votants, cérémonie.", icon: Award, shortcut: "a" },
    { key: "studio", href: "/admin-studio", label: "Creative Studio", desc: "Affiches et carrousels (Awards, anniversaires, Weekly...) : PNG, JPEG, ZIP, PDF.", icon: Palette, shortcut: "s" },
  ] },
  { id: "contenus", label: "Contenus", links: [
    { key: "bibliotheque", href: "/admin-biblio", label: "Bibliothèque", desc: "Œuvres, synopsis, verdicts et bandes-annonces.", icon: BookOpen, table: "bibliotheque", shortcut: "b" },
    { key: "film", href: "/admin-film-semaine", label: "Film de la semaine", desc: "Le film mis en avant et son texte.", icon: Clapperboard },
    { key: "votes", href: "/admin-votes", label: "Votes de films", desc: "Sondages de films de la Guilde.", icon: Vote },
    { key: "atelier", href: "/admin-atelier", label: "Futilités", desc: "Images, exposition (affiche et salles), vidéos.", icon: ImageIcon, shortcut: "f" },
    { key: "actus", href: "/admin-actus", label: "Actualités", desc: "Articles récupérés chez les médias, à relire et publier.", icon: Newspaper },
    { key: "bons-plans", href: "/admin-bons-plans", label: "Bons plans", desc: "Liens utiles.", icon: Gift, table: "bons_plans" },
    { key: "emojis", href: "/admin-emojis", label: "Énigmes émojis", desc: "Les énigmes du jeu émojis.", icon: Smile },
  ] },
];
export const ADMIN_LINKS = ADMIN_GROUPS.flatMap((g) => g.links);
