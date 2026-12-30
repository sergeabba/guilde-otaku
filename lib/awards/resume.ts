/**
 * Reprend un bulletin existant sans modifier les réponses enregistrées.
 * Les catégories sont identifiées par leur ID, jamais par leur position.
 */
export function resumeVoteStep<T extends { id: number }>(
  categories: readonly T[],
  answers: Readonly<Record<number, unknown>>,
  complete: (category: T, answer: unknown) => boolean
): number {
  const index = categories.findIndex(
    category => !complete(category, answers[category.id])
  );

  return index < 0 ? categories.length : index;
}
