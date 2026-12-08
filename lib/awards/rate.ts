// Limitation de débit simple, en mémoire de l'instance serveur (même principe que les votes du Bash).
// Ne remplace pas les contrôles d'identité : elle freine seulement les essais en rafale.
if (typeof window !== "undefined") throw new Error("Réservé au serveur.");

const buckets = new Map<string, number[]>();

/** true si la clé a dépassé `max` essais dans la fenêtre `windowMs`. */
export function limited(key: string, max: number, windowMs: number, now = Date.now()): boolean {
  const list = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  buckets.set(key, list);
  if (buckets.size > 10_000) buckets.clear();
  return list.length > max;
}

export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "local";
}

export function resetLimits() { buckets.clear(); }
