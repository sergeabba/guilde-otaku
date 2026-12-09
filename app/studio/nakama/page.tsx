import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isPublicProduction } from "../all-stars/gate";
import { ncData } from "./data";
import Nakama from "./Nakama";
import type { Dir, Screen } from "./parts";
import "./fonts.css";
import "./nakama.css";

export const metadata: Metadata = { title: "Nakama Crossover · prototypes | Guilde Otaku", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const DIRS = ["a", "b", "c", "d"];
const SCREENS = ["home", "roster", "perso", "carte", "awards", "hall"];

// NAKAMA CROSSOVER : quatre directions artistiques, six écrans chacune, sur les vraies
// données (lecture seule). Développement et aperçu protégé seulement, 404 en production.
export default async function NakamaPage({ searchParams }: { searchParams: Promise<{ d?: string; s?: string; m?: string; face?: string; bare?: string }> }) {
  if (isPublicProduction()) notFound();
  const sp = await searchParams;
  const data = await ncData();
  const id = Number(sp.m);
  const sel = data.cast.find((x) => x.id === id) ?? data.cast.find((x) => x.id === data.star) ?? data.cast[0];
  const dir = (DIRS.includes(sp.d ?? "") ? sp.d : "a") as Dir;
  const screen = (SCREENS.includes(sp.s ?? "") ? sp.s : "home") as Screen;
  return <Nakama data={data} dir={dir} screen={screen} selId={sel.id} face={sp.face === "real" ? "real" : "anime"} bare={sp.bare === "1"} />;
}
