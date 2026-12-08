import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isPublicProduction } from "../gate";
import { allStarsData } from "../data";
import D3 from "./D3";
import "../d2/d2.css";
import "./d3.css";

export const metadata: Metadata = { title: "All Stars D.3 · consolidation | Guilde Otaku", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// ALL STARS D.3 : consolidation des compositions retenues (développement et aperçu protégé
// seulement, 404 sur le site public).
export default async function D3Page({ searchParams }: { searchParams: Promise<{ s?: string; m?: string; face?: string; cface?: string; solo?: string }> }) {
  if (isPublicProduction()) notFound();
  const sp = await searchParams;
  const data = await allStarsData({ allGrades: true });
  const id = Number(sp.m);
  const sel = data.cast.some((x) => x.id === id) ? id : data.star;
  const cface = sp.cface === "anime" || sp.cface === "real" ? sp.cface : "both";
  return <D3 data={data} screen={sp.s ?? "index"} sel={sel} face={sp.face === "real" ? "real" : "anime"} cface={cface} solo={sp.solo === "1"} />;
}
