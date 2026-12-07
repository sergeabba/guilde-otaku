import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { allStarsData } from "./data";
import AllStars from "./AllStars";
import "./all-stars.css";

export const metadata: Metadata = { title: "All Stars · prototypes | Guilde Otaku", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Trois propositions de direction artistique, visibles en développement seulement :
// le site public n'expose pas cette page (404 en production).
export default async function AllStarsStudio({ searchParams }: { searchParams: Promise<{ v?: string; m?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const sp = await searchParams;
  const v = sp.v === "b" || sp.v === "c" ? sp.v : "a";
  const data = await allStarsData();
  const m = Number(sp.m);
  const sel = data.cast.some((x) => x.id === m) ? m : data.star;
  return <AllStars variant={v} data={data} initial={sel} />;
}
