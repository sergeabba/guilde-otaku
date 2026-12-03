"use client";
// Cartes de mage de la planche de spécimens : vrais membres, ouverture de leur fiche au clic.
import { useRouter } from "next/navigation";
import MemberCard from "../components/MemberCard";
import type { Member } from "../../data/members";

export default function SpecimenCards({ members, cuts }: { members: Member[]; cuts: Record<number, { src: string; w: number; h: number }> }) {
  const router = useRouter();
  return (
    <div className="sp-cardrow">
      {members.map((m, i) => <MemberCard key={m.id} member={m} index={i} viewMode="anime" cut={cuts[m.id]} onClick={() => router.push(`/membres/${m.id}`)} />)}
    </div>
  );
}
