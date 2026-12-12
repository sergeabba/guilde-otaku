import type { Metadata } from "next";
import { getPublicMembers } from "../../lib/members-server";
import { liensData } from "../../lib/liens";
import { publicBondViews } from "../../lib/bonds/server";
import LiensClient from "./LiensClient";

export const metadata: Metadata = {
  title: "Liens | Guilde Otaku",
  description: "Les liens de la Guilde Otaku : duos, rivalités, mentors, affinités culturelles et vie de communauté.",
  alternates: { canonical: "/liens" },
};
export const revalidate = 600;

export default async function LiensPage() {
  const members = await getPublicMembers();
  const [data, cards] = await Promise.all([liensData(members), publicBondViews(members).catch(() => [])]);
  return <LiensClient data={data} cards={cards} />;
}
