import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { allStarsData } from "../data";
import { CardA } from "../VariantA";
import { CardB } from "../VariantB";
import { CardC } from "../VariantC";
import "../all-stars.css";

export const metadata: Metadata = { title: "All Stars · carte | Guilde Otaku", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Carte seule à la taille réelle (1080 x 1350) : source des PNG d'évaluation.
export default async function AllStarsCard({ searchParams }: { searchParams: Promise<{ v?: string; m?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const sp = await searchParams;
  const data = await allStarsData();
  const m = data.cast.find((x) => x.id === Number(sp.m)) ?? data.cast.find((x) => x.id === data.star)!;
  const Card = sp.v === "b" ? CardB : sp.v === "c" ? CardC : CardA;
  return <main className="as-cardpage"><Card m={m} data={data} /></main>;
}
