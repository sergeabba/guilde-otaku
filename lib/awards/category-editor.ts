
import type { Category, CategoryStatus } from "./types";

export type CategoryStatusIntent = {
  id?: number;
  baseline?: CategoryStatus;
  next: CategoryStatus;
};

export function resolveCategoryEditorStatus(
  draft: { id?: number; status: CategoryStatus },
  current?: Pick<Category, "status">,
  intent?: CategoryStatusIntent | null
) {
  const locked =
    current?.status === "open" ||
    current?.status === "closed";

  const requested =
    intent &&
    intent.id === draft.id &&
    intent.baseline === current?.status &&
    (!locked ||
      intent.next === "open" ||
      intent.next === "closed")
      ? intent.next
      : undefined;

  return {
    status: requested ?? current?.status ?? draft.status,
    requested
  };
}
