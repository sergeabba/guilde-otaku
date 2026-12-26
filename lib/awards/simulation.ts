import type { Category, Nominee } from "./types";
import type { PublicCategory } from "./public";
import { validateAnswer, workSearchKind } from "./engine";

export interface SimulationData {
  categories: Category[];
  nominees: Nominee[];
  voterMemberId: number | null;
}

export function simulationCategories(
  categories: Category[],
  nominees: Nominee[]
): PublicCategory[] {
  return categories
    .filter(c => !c.config.honorary)
    .sort((a, b) => a.position - b.position)
    .map(c => {
      const workSearch = workSearchKind(c.slug);
      return {
        id: c.id,
        position: c.position,
        slug: c.slug,
        title: c.title,
        description: c.description,
        question: c.question,
        emblem: c.emblem,
        mediaUrl: c.mediaUrl,
        kind: c.kind,
        rules: c.config,
        status: c.status,
        opensAt: c.opensAt,
        closesAt: c.closesAt,
        config: {
          family: c.config.family,
          honorary: false
        },
        ...(workSearch ? { workSearch } : {}),
        open: true,
        nominees: nominees
          .filter(n => n.categoryId === c.id && !n.withdrawn)
          .sort((a, b) => a.position - b.position)
          .map(n => ({
            id: n.id,
            kind: n.kind,
            memberIds: n.memberIds,
            title: n.title,
            subtitle: n.subtitle,
            description: n.description,
            imageUrl: n.imageUrl,
            linkUrl: n.linkUrl
          })),
        winner: null
      };
    });
}

export function simulationCast(
  data: SimulationData,
  submitted: Record<number, unknown>,
  previous: Record<number, unknown>
) {
  const answers = { ...previous };
  const fields: Record<string, string> = {};

  for (const [id, value] of Object.entries(submitted)) {
    const c = data.categories.find(x => x.id === Number(id));

    if (!c || c.config.honorary) {
      fields[id] = "Catégorie non simulable.";
      continue;
    }

    if (!c.config.allowChange && previous[c.id] != null) {
      fields[id] = "Cette réponse ne peut plus être modifiée.";
      continue;
    }

    const result = validateAnswer(
      c,
      data.nominees.filter(n => n.categoryId === c.id),
      value,
      { voterMemberId: data.voterMemberId }
    );

    if ("error" in result) {
      fields[id] = result.error;
    } else if (result.ok === null) {
      delete answers[c.id];
    } else {
      answers[c.id] = result.ok;
    }
  }

  return { answers, fields };
}
