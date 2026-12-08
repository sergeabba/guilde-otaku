// Appels du studio des Awards. Cookie de session admin (HttpOnly), même origine.
import { getAdminHeaders } from "../../lib/admin-fetch";
import type { Category, Edition, Nominee } from "../../lib/awards/types";

export interface AdminVoter { id: number; memberId: number | null; label: string; codeHint: string; answered: number; createdAt: string; revokedAt: string | null; firstVoteAt: string | null }
export interface AdminState {
  available: boolean; demo: boolean; editions?: Edition[]; edition?: Edition | null; categories?: Category[]; nominees?: Nominee[];
  voters?: AdminVoter[]; issues?: Record<number, string[]>; results?: Record<number, "validated" | "published">; config: { voting: string | null }; error?: string;
}

export class ApiError extends Error { constructor(message: string, public status: number, public data: Record<string, unknown> = {}) { super(message); } }

export async function api<T>(url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const r = await fetch(url, { method: init?.method ?? "GET", cache: "no-store", ...(init?.body !== undefined ? { headers: getAdminHeaders(), body: JSON.stringify(init.body) } : {}) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(d.error || `Erreur ${r.status}`, r.status, d);
  return d as T;
}
export const adminOp = <T = unknown>(op: string, body: Record<string, unknown>) => api<{ ok: true; result: T }>("/api/admin/awards", { method: "POST", body: { op, ...body } }).then((d) => d.result);
export const ownerOp = <T = unknown>(op: string, body: Record<string, unknown>) => api<{ ok: true; result: T }>("/api/admin/awards/owner", { method: "POST", body: { op, ...body } }).then((d) => d.result);

/** ISO -> valeur d'un champ datetime-local (heure de l'appareil), et inversement. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);
