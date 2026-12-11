// Salles de l'exposition des Futilités. Deux sources :
// 1. les salles composées dans l'administration (réglage `futilites` de site_settings) ;
// 2. des salles déduites des vrais titres (portraits, duos, bannières de guilde, une salle
//    par membre qui revient souvent). Rien n'est inventé : chaque salle ne regroupe que
//    des œuvres dont le titre ou la catégorie le dit.

export interface SalleWork { key: string; title: string; category: string }
export interface SalleMember { id: number; name: string }
export type SalleKind = "curated" | "member" | "duo" | "portrait" | "guild";
export interface Salle { id: string; title: string; intro: string; kind: SalleKind; keys: string[]; memberId?: number }

export interface CuratedSalle { id: string; title: string; intro: string; keys: string[] }
export interface FutilitesConfig {
  /** Œuvres à l'affiche en tête de page (noms de fichiers, trois au plus). */
  affiche: string[];
  salles: CuratedSalle[];
  /** Salles déduites des titres (portraits, duos, membres). */
  auto: boolean;
}
export const DEFAULT_FUTILITES: FutilitesConfig = { affiche: [], salles: [], auto: true };

const MAX_SALLES = 12, MAX_KEYS = 80;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "");
const keyList = (v: unknown, max: number) =>
  Array.isArray(v) ? [...new Set(v.filter((k): k is string => typeof k === "string" && k.length > 0 && k.length <= 300))].slice(0, max) : [];
export const salleSlug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);

/** Réglage lu en base, nettoyé (types, longueurs, doublons). */
export function sanitizeFutilites(raw: unknown): FutilitesConfig {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const seen = new Set<string>();
  const salles: CuratedSalle[] = [];
  for (const s of Array.isArray(v.salles) ? v.salles : []) {
    if (!s || typeof s !== "object") continue;
    const o = s as Record<string, unknown>;
    const title = str(o.title, 60);
    if (!title) continue;
    let id = salleSlug(str(o.id, 48) || title) || "salle";
    while (seen.has(id)) id = `${id}-2`;
    seen.add(id);
    salles.push({ id, title, intro: str(o.intro, 280), keys: keyList(o.keys, MAX_KEYS) });
    if (salles.length >= MAX_SALLES) break;
  }
  return { affiche: keyList(v.affiche, 3), salles, auto: v.auto !== false };
}

/** Titre ramené à sa forme simple : « Traicyyyyyy » → « traicy », accents retirés. */
export const squash = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/(\p{L})\1{2,}/gu, "$1");

const firstName = (name: string) => (name.split(/[\s"«»]+/).find(Boolean) ?? "").replace(/[^\p{L}-]/gu, "");
const DUO = /&|\s[x×]\s|\bet (son|sa|ses)\b/i;
const GUILD = /\btaku\b|\bguild/i;

/** Salles de l'exposition, dans l'ordre d'affichage. Seules les œuvres existantes sont gardées. */
export function buildSalles(works: SalleWork[], members: SalleMember[], config: FutilitesConfig = DEFAULT_FUTILITES): Salle[] {
  const exists = new Set(works.map((w) => w.key));
  const out: Salle[] = [];
  for (const s of config.salles) {
    const keys = s.keys.filter((k) => exists.has(k));
    if (keys.length) out.push({ id: s.id, title: s.title, intro: s.intro, kind: "curated", keys });
  }
  if (!config.auto) return out;
  const taken = new Set(out.map((s) => s.id));
  const push = (s: Salle, min: number) => { if (s.keys.length >= min && !taken.has(s.id)) { taken.add(s.id); out.push(s); } };

  push({ id: "portraits", kind: "portrait", title: "Le cabinet des portraits", intro: "Les membres posent, un par un, dans des styles d'époque.",
    keys: works.filter((w) => w.category === "Portrait" || /^portrait\b/i.test(w.title)).map((w) => w.key) }, 3);

  // Une salle par membre présent dans au moins quatre titres (les plus présents d'abord).
  const byMember = members
    .map((m) => ({ m, first: firstName(m.name) }))
    .filter((x) => x.first.length >= 3)
    .map(({ m, first }) => {
      const re = new RegExp(`(^|[^\\p{L}])${squash(first).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u");
      return { m, first, keys: works.filter((w) => re.test(squash(w.title))).map((w) => w.key) };
    })
    .filter((x) => x.keys.length >= 4)
    .sort((a, b) => b.keys.length - a.keys.length || a.first.localeCompare(b.first, "fr"))
    .slice(0, 6);

  push({ id: "duos", kind: "duo", title: "Duos et tandems", intro: "Deux par deux : les paires, les rivaux et les inséparables de la Guilde.",
    keys: works.filter((w) => DUO.test(w.title)).map((w) => w.key) }, 3);
  for (const x of byMember) push({ id: `membre-${x.m.id}`, kind: "member", memberId: x.m.id, title: `Salle ${x.first}`, intro: `Les œuvres où apparaît ${x.first}.`, keys: x.keys }, 4);
  push({ id: "guilde", kind: "guild", title: "Bannières de guilde", intro: "La Guilde au complet, sous les couleurs d'autres guildes.",
    keys: works.filter((w) => GUILD.test(w.title)).map((w) => w.key) }, 3);
  return out;
}

/** Œuvres à l'affiche : celles choisies en administration, complétées par un tirage du jour. */
export function afficheOf(works: SalleWork[], config: FutilitesConfig, day: number): string[] {
  const exists = new Set(works.map((w) => w.key));
  const chosen = config.affiche.filter((k) => exists.has(k));
  const rest = works.map((w) => w.key).filter((k) => !chosen.includes(k));
  // Tirage stable sur la journée (même affiche pour tous, renouvelée chaque jour).
  let seed = (day * 2654435761) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return [...chosen, ...rest].slice(0, 3);
}
