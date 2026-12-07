import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isPublicProduction } from "../gate";
import { allStarsData } from "../data";
import { CardA } from "../VariantA";
import { CardB } from "../VariantB";
import { CardC } from "../VariantC";
import { CardD } from "../VariantD";
import "../all-stars.css";
import "../all-stars-d.css";

export const metadata: Metadata = { title: "All Stars · carte | Guilde Otaku", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Carte seule à la taille réelle (1080 x 1350) : source des PNG d'évaluation.
export default async function AllStarsCard({ searchParams }: { searchParams: Promise<{ v?: string; m?: string; face?: string }> }) {
  if (isPublicProduction()) notFound();
  const sp = await searchParams;
  const data = await allStarsData();
  const m = data.cast.find((x) => x.id === Number(sp.m)) ?? data.cast.find((x) => x.id === data.star)!;
  if (sp.v === "d") return <main className="as-cardpage"><CardD m={m} data={data} face={sp.face === "real" ? "real" : "anime"} /></main>;
  const Card = sp.v === "b" ? CardB : sp.v === "c" ? CardC : CardA;
  return <main className="as-cardpage"><Card m={m} data={data} /></main>;
}
