// Ajout d'un lauréat au palmarès de sa fiche, après validation ET publication.
// Idempotent : une distinction déjà présente (même intitulé, même année) n'est jamais doublée.
// Conserve tout l'existant, y compris l'ancienne distinction unique (`badge`) quand la fiche
// n'avait pas encore de liste : sinon elle disparaîtrait de l'affichage, qui préfère la liste.
import type { MemberAward } from "../member-extras";

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

export const sameAward = (a: Pick<MemberAward, "title" | "year">, b: Pick<MemberAward, "title" | "year">) =>
  fold(a.title) === fold(b.title) && (a.year ?? null) === (b.year ?? null);

export function withAward(current: MemberAward[] | undefined, badge: string | null | undefined, award: MemberAward, max = 20): { awards: MemberAward[]; added: boolean } {
  const list: MemberAward[] = current?.length ? current.map((a) => ({ ...a })) : badge?.trim() ? [{ title: badge.trim() }] : [];
  if (list.some((a) => sameAward(a, award))) return { awards: list, added: false };
  if (list.length >= max) throw new Error(`Le palmarès de ce membre compte déjà ${max} distinctions.`);
  return { awards: [...list, award], added: true };
}
