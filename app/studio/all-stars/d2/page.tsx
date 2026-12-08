import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isPublicProduction } from "../gate";
import { allStarsData } from "../data";
import D2 from "./D2";
import "./d2.css";

export const metadata: Metadata = { title: "All Stars D.2 · propositions | Guilde Otaku", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// ALL STARS D.2 : propositions à valider une par une (développement et aperçu protégé
// seulement, 404 sur le site public).
export default async function D2Page({ searchParams }: { searchParams: Promise<{ s?: string; m?: string; face?: string; solo?: string }> }) {
  if (isPublicProduction()) notFound();
  const sp = await searchParams;
  const data = await allStarsData();
  const id = Number(sp.m);
  const sel = data.cast.some((x) => x.id === id) ? id : data.star;
  return <D2 data={data} screen={sp.s ?? "index"} sel={sel} face={sp.face === "real" ? "real" : "anime"} solo={sp.solo === "1"} />;
}
