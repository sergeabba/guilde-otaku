type Draft = Record<number, unknown>;

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/**
 * Reconcile les reponses confirmees par le serveur sans perdre
 * les selections effectuees pendant une requete.
 */
export function reconcileVoteDraft(
  current: Draft,
  atDispatch: Draft,
  previouslySaved: Draft,
  sent: Draft,
  confirmed: Draft,
): Draft {
  const next: Draft = { ...confirmed };
  const ids = new Set([
    ...Object.keys(current),
    ...Object.keys(atDispatch),
    ...Object.keys(previouslySaved),
  ]);

  for (const id of ids) {
    const key = Number(id);

    const editedDuringRequest =
      !same(current[key], atDispatch[key]);

    const localUnsent =
      !Object.prototype.hasOwnProperty.call(sent, key) &&
      !same(current[key], previouslySaved[key]);

    if (editedDuringRequest || localUnsent) {
      if (Object.prototype.hasOwnProperty.call(current, key)) {
        next[key] = current[key];
      } else {
        delete next[key];
      }
    }
  }

  return next;
}
