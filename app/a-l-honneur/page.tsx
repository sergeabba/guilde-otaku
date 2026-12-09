import type { Metadata } from "next";
import { getPublicMembers } from "../../lib/members-server";
import { parisDay, spotlightArchive, spotlightFor } from "../../lib/home/events";
import { publicHome } from "../../lib/home/store";
import HonneurClient from "./HonneurClient";

export const metadata: Metadata = {
  title: "À l'honneur | Guilde Otaku",
  description: "Les Otaku mis à l'honneur sur l'accueil de la Guilde, semaine après semaine.",
  alternates: { canonical: "/a-l-honneur" },
};
// La semaine en cours dépend de la date : rendu à la demande.
export const dynamic = "force-dynamic";

export default async function HonneurPage() {
  const [members, home] = await Promise.all([getPublicMembers(), publicHome()]);
  const today = parisDay();
  const current = spotlightFor(today, members, home.plans);
  const past = spotlightArchive(today, members, home.plans, 26);
  return <HonneurClient members={members} current={current} past={past} />;
}
