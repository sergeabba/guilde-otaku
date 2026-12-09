import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isPublicProduction } from "../../all-stars/gate";
import { publicAwards } from "../../../../lib/awards/server";
import { ncData } from "../data";
import E from "./E";
import type { EScreen } from "./nav";
import "../fonts.css";
import "../nakama.css";
import "../../all-stars/d2/d2.css";
import "../../all-stars/d3/d3.css";
import "./e.css";

export const metadata: Metadata = { title: "Nakama Crossover E · Anime Unlimited | Guilde Otaku", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const SCREENS: EScreen[] = ["home", "perso", "awards", "hall"];

// NAKAMA CROSSOVER, direction E « Anime Unlimited » : quatre écrans (accueil, personnage,
// Awards, Hall of Fame) sur les vraies données, en lecture seule. Développement et aperçu
// protégé seulement, 404 sur le site public.
export default async function NakamaE({ searchParams }: { searchParams: Promise<{ s?: string; m?: string; face?: string; v?: string; p?: string; bare?: string }> }) {
  if (isPublicProduction()) notFound();
  const sp = await searchParams;
  const [data, awards] = await Promise.all([ncData(), publicAwards().catch(() => null)]);
  const id = Number(sp.m);
  const sel = data.cast.find((x) => x.id === id) ?? data.cast.find((x) => x.id === data.star) ?? data.cast[0];
  const screen = (SCREENS.includes(sp.s as EScreen) ? sp.s : "home") as EScreen;
  // État public des Awards : seulement la projection publique (jamais de décompte).
  const edition = awards?.edition ? { title: awards.edition.title, year: awards.edition.year, phase: awards.edition.phase, tagline: awards.edition.tagline } : null;
  return (
    <E data={data} screen={screen} selId={sel.id} face={sp.face === "real" ? "real" : "anime"}
      vol={sp.v ?? null} page={Number(sp.p) || 0} edition={edition} archives={awards?.archives.length ?? 0} bare={sp.bare === "1"} />
  );
}
