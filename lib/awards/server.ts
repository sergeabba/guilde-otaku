// Guilde Otaku Awards : opérations serveur. Toutes les règles qui font foi sont ici
// (les routes API ne font que vérifier l'accès et appeler ces fonctions).
// Trois niveaux d'accès :
//   - public : projection par liste blanche (jamais de décompte) ;
//   - admin : préparation de l'édition, catégories, nommés, votants (participation sans les choix) ;
//   - propriétaire : dépouillement, validation, publication, synchronisation du palmarès.
import { getServiceClient } from "../supabase-admin";
import { UPLOAD_BUCKET } from "../admin-upload";
import { awardsMembers as studioMembers, type AwardsMember as StudioMember } from "./members";
import { revalidateMembers } from "../revalidate-members";
import { categoryIssues, joinNames, categoryOpen, editionVoting, isBallotKind, isCategoryStatus, isEditionStatus, parseConfig, publicPhase, validateAnswer, workSearchKind } from "./engine";
import { tally, type Tally } from "./tally";
import { codeHash, codeHint, ballotKey, digest, newCode, normalizeCode, votingConfigIssue, type VoterSession } from "./secrets";
import { awardsStore, CastFailure, type AwardsStore, type ResultRow, type Voter } from "./store";
import { withAward } from "./palmares";
import { podiumFromRows, podiumPlaces } from "./podium";
import { correctAwards, correctField, withHistoricalAdditions } from "../historical-corrections";
import { NOMINEE_KINDS, type Answer, type Category, type Edition, type Nominee, type NomineeKind, type WorkWinnerMeta } from "./types";
import { normAwardKey, slugifyAward } from "./presets";
import type { PublicAwards, PublicCategory, PublicMember, PublicNominee, PublicWinner } from "./public";

if (typeof window !== "undefined") throw new Error("Les opérations des Awards sont réservées au serveur.");

export class AwardsError extends Error { constructor(message: string, public status = 400) { super(message); } }

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").replace(/[<>]/g, "").trim().slice(0, max) : "");
const line = (v: unknown, max: number) => clean(v, max).replace(/\s+/g, " ");
const iso = (v: unknown): string | null => {
  if (v == null || v === "") return null;
  if (typeof v !== "string") throw new AwardsError("Date illisible.");
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new AwardsError("Date illisible.");
  return new Date(t).toISOString();
};
const url = (v: unknown): string | null => {
  const s = line(v, 500);
  if (!s) return null;
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  try { const u = new URL(s); if (u.protocol === "https:") return u.toString(); } catch { /* refusé plus bas */ }
  throw new AwardsError("Lien refusé : une adresse https:// ou un chemin du site.");
};
const intId = (v: unknown, what = "Identifiant"): number => {
  const n = Number(v);
  if (!Number.isSafeInteger(n) || n <= 0) throw new AwardsError(`${what} invalide.`);
  return n;
};

// ── Membres ──────────────────────────────────────────────────────────────────
export function toPublicMember(m: StudioMember): PublicMember {
  return {
    id: m.id, name: m.name, first: m.first, rank: m.rank, romaji: m.romaji, accent: m.accent,
    anime: m.anime, real: m.real, animePos: m.animePos, realPos: m.realPos, animeZoom: m.animeZoom, realZoom: m.realZoom,
    series: m.series, awards: m.awards.map((a) => ({ title: a.title, ...(a.year ? { year: a.year } : {}) })),
  };
}
async function memberMap(): Promise<Map<number, StudioMember>> {
  try { return new Map((await studioMembers()).map((m) => [m.id, m])); } catch { return new Map(); }
}

// ── Public ───────────────────────────────────────────────────────────────────
const NOMINATIONS_VISIBLE = new Set<Edition["status"]>(["nominations", "voting", "paused", "closed", "results", "archived"]);
export const publicEditions = (all: Edition[]) => all.filter((e) => e.status !== "draft");
/** Catégories jamais montrées au public : en préparation ou masquées. */
export const PRIVATE_CAT = new Set<Category["status"]>(["draft", "hidden"]);
/** Nommés publics : catégorie au moins en nominations, ou annoncée quand l'édition entière
 *  a publié ses nominations. */
export const nomineesVisible = (e: Pick<Edition, "status">, c: Pick<Category, "status">) =>
  c.status === "nominations" || c.status === "open" || c.status === "closed" || (c.status === "announced" && NOMINATIONS_VISIBLE.has(e.status));

/** Nommés, membres et intitulés désignés par des clés de résultat (n:, p:, c:, w:, yes, no). */
function resolveKeys(keys: readonly string[], c: Category, byId: Map<number, Nominee>, workMeta?: Record<string, WorkWinnerMeta>) {
  const nomineeIds: number[] = [], memberIds: number[] = [];
  const labels: string[] = [];
  let coverUrl: string | null = null;
  for (const k of keys) {
    if (k.startsWith("n:")) { const id = Number(k.slice(2)); if (byId.has(id)) nomineeIds.push(id); }
    else if (k.startsWith("w:")) {
      const meta = workMeta?.[k];
      if (meta?.title) labels.push(meta.title);
      if (!coverUrl && meta?.coverUrl) coverUrl = meta.coverUrl;
    }
    else if (k.startsWith("p:")) {
      const parts = k.slice(2).split("-").map(Number).map((id) => byId.get(id)).filter((n): n is Nominee => !!n);
      memberIds.push(...parts.flatMap((n) => n.memberIds));
      labels.push(joinNames(parts.map((n) => n.title)));
    } else if (k.startsWith("c:")) { const o = c.config.choices.find((x) => x.id === k.slice(2)); if (o) labels.push(o.label); }
    else if (k === "yes" || k === "no") labels.push(k === "yes" ? "Oui" : "Non");
  }
  return { nomineeIds, memberIds: [...new Set(memberIds)], label: labels.length ? joinNames(labels) : null, ...(coverUrl ? { coverUrl } : {}) };
}

export function winnerOf(r: ResultRow, c: Category, nominees: Nominee[]): PublicWinner {
  const byId = new Map(nominees.map((n) => [n.id, n]));
  const { nomineeIds, memberIds, label, coverUrl } = resolveKeys(r.winnerKeys, c, byId, r.workMeta);
  // Places 2 et 3 : seulement les rangs, jamais de voix ni de pourcentage.
  const podium = podiumPlaces(r.podiumKeys)
    .map(({ place, keys }) => ({ place, ...resolveKeys(keys, c, byId, r.workMeta), exAequo: keys.length > 1 }))
    .filter((p) => p.nomineeIds.length || p.memberIds.length || p.label);
  return {
    nomineeIds, memberIds, label: label ?? (r.winnerKeys.some((k) => k.startsWith("w:")) ? r.palmaresTitle : null),
    title: r.palmaresTitle, mention: r.mention, message: r.message,
    ...(coverUrl ? { coverUrl } : {}),
    pct: r.showPercent ? r.publishedPct : null, exAequo: r.winnerKeys.length > 1, podium,
  };
}

/**
 * Projection publique : liste blanche de champs. Aucun décompte n'est lu ici : la fonction
 * n'appelle jamais categoryAnswers ni tally. Les lauréats ne sortent qu'une fois publiés.
 */
export async function publicAwards(slug?: string | null, store: AwardsStore = awardsStore(), now = Date.now()): Promise<PublicAwards> {
  const empty: PublicAwards = { available: false, demo: store.demo, edition: null, categories: [], members: [], archives: [] };
  try { if (!(await store.available())) return empty; } catch { return empty; }
  const all = publicEditions(await store.editions());
  const e = (slug && all.find((x) => x.slug === slug)) || all.find((x) => x.status !== "archived") || all[0];
  if (!e) return { ...empty, available: true };
  const phase = publicPhase(e, now);
  const cats = (await store.categories(e.id)).filter((c) => !PRIVATE_CAT.has(c.status));
  const shown = cats.filter((c) => nomineesVisible(e, c)).map((c) => c.id);
  const nominees = shown.length ? (await store.nominees(shown)).filter((n) => !n.withdrawn) : [];
  const results = (await store.results(cats.map((c) => c.id))).filter((r) => r.publishedAt);
  const categories: PublicCategory[] = cats.map((c) => {
    const ns = nominees.filter((n) => n.categoryId === c.id);
    const r = results.find((x) => x.categoryId === c.id);
    const { min, max, points, allowAbstain, required, allowSelfVote, allowChange, tieBreak, choices, maxLength } = c.config;
    return {
      id: c.id, position: c.position, slug: c.slug, title: c.title, description: c.description, question: c.question, emblem: c.emblem,
      mediaUrl: c.mediaUrl, kind: c.kind, rules: { min, max, points, allowAbstain, required, allowSelfVote, allowChange, tieBreak, choices, maxLength },
      status: c.status, opensAt: c.opensAt, closesAt: c.closesAt, open: !c.config.honorary && categoryOpen(e, c, now),
      config: { family: c.config.family || undefined, honorary: c.config.honorary || undefined },
      ...(workSearchKind(c.slug) ? { workSearch: workSearchKind(c.slug)! } : {}),
      nominees: nomineesVisible(e, c) ? ns.map((n): PublicNominee => ({ id: n.id, kind: n.kind, memberIds: n.memberIds, title: n.title, subtitle: n.subtitle, description: n.description, imageUrl: n.imageUrl, linkUrl: n.linkUrl })) : null,
      winner: r ? winnerOf(r, c, ns) : null,
    };
  });
  const ids = new Set(categories.flatMap((c) => [...(c.nominees ?? []).flatMap((n) => n.memberIds), ...(c.winner?.memberIds ?? []), ...(c.winner?.podium.flatMap((p) => p.memberIds) ?? [])]));
  const members = [...(await memberMap()).values()].filter((m) => ids.has(m.id)).map(toPublicMember);
  return {
    available: true, demo: store.demo,
    edition: {
      slug: e.slug, year: e.year, title: e.title, tagline: e.tagline, intro: e.intro, rules: e.rules, ceremonyAt: e.ceremonyAt,
      nominationsAt: e.nominationsAt, voteOpensAt: e.voteOpensAt, voteClosesAt: e.voteClosesAt, posterUrl: e.posterUrl, accent: e.accent, romaji: e.romaji, phase,
    },
    categories, members,
    archives: all.filter((x) => x.id !== e.id).map((x) => ({ slug: x.slug, year: x.year, title: x.title })),
  };
}

// ── Votant ───────────────────────────────────────────────────────────────────
/** Édition où un code peut être utilisé : celle dont le scrutin est en cours, ou annoncé. */
async function ballotEdition(store: AwardsStore, slug?: string | null): Promise<Edition | null> {
  const all = await store.editions();
  const live = all.filter((e) => ["nominations", "voting", "paused", "closed", "results"].includes(e.status));
  return (slug ? live.find((e) => e.slug === slug) : null) ?? live.find((e) => e.status === "voting") ?? live[0] ?? null;
}

const GENERIC_CODE_ERROR = "Ce code n'est pas valable pour cette édition.";

export async function voterLogin(rawCode: unknown, slug: unknown, store: AwardsStore = awardsStore()): Promise<{ session: VoterSession; label: string }> {
  const issue = votingConfigIssue();
  if (issue) throw new AwardsError("Le vote n'est pas encore configuré sur le serveur.", 503);
  const code = normalizeCode(rawCode);
  if (!code) throw new AwardsError(GENERIC_CODE_ERROR, 401);
  const e = await ballotEdition(store, typeof slug === "string" ? slug : null);
  if (!e) throw new AwardsError("Aucune édition n'accepte de code pour le moment.", 409);
  const v = await store.voterByHash(e.id, codeHash(e.id, code));
  // Même message pour un code inconnu et un code révoqué : on ne confirme rien.
  if (!v || v.revokedAt) {
    await store.audit({ actor: "voter", action: "login.refused", target: String(e.id), details: {} });
    throw new AwardsError(GENERIC_CODE_ERROR, 401);
  }
  await store.audit({ actor: "voter", action: "login", target: String(e.id), details: { voter: v.id } });
  return { session: { editionId: e.id, voterId: v.id, codeHash: v.codeHash, ballotKey: ballotKey(e.id, code) }, label: v.label };
}

async function sessionVoter(s: VoterSession | null, store: AwardsStore): Promise<{ v: Voter; e: Edition }> {
  if (!s) throw new AwardsError("Session de vote absente ou expirée : saisis ton code.", 401);
  const v = await store.voterById(s.voterId);
  if (!v || v.revokedAt || v.codeHash !== s.codeHash || v.editionId !== s.editionId) throw new AwardsError("Accès au vote révoqué ou remplacé.", 401);
  const e = (await store.editions()).find((x) => x.id === s.editionId);
  if (!e) throw new AwardsError("Édition introuvable.", 404);
  return { v, e };
}

export async function voterMe(s: VoterSession | null, store: AwardsStore = awardsStore()) {
  const { v, e } = await sessionVoter(s, store);
  return { label: v.label, edition: e.slug, voterMemberId: v.memberId, answers: await store.ballotAnswers(s!.ballotKey), voting: editionVoting(e) };
}

/** Dépôt (ou modification) de réponses. Le serveur valide tout, la base revérifie fenêtres et verrous. */
export async function voterCast(s: VoterSession | null, raw: unknown, store: AwardsStore = awardsStore()) {
  const { v, e } = await sessionVoter(s, store);
  if (!editionVoting(e)) throw new AwardsError("Le scrutin n'est pas ouvert.", 409);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new AwardsError("Bulletin illisible.");
  const entries = Object.entries(raw as Record<string, unknown>);
  if (!entries.length || entries.length > 60) throw new AwardsError("Bulletin vide ou trop long.");
  const cats = await store.categories(e.id);
  const nominees = await store.nominees(cats.map((c) => c.id));
  const out: Record<number, Answer | null> = {};
  const errors: Record<number, string> = {};
  for (const [k, a] of entries) {
    const c = cats.find((x) => String(x.id) === k);
    if (!c) throw new AwardsError("Catégorie inconnue.");
    // Une distinction honorifique (Jaïze d'Or) ne reçoit jamais de bulletin, quel que soit son statut.
    if (c.config.honorary || !categoryOpen(e, c)) { errors[c.id] = "Cette catégorie n'est pas ouverte au vote."; continue; }
    const r = validateAnswer(c, nominees.filter((n) => n.categoryId === c.id), a, { voterMemberId: v.memberId });
    if ("error" in r) errors[c.id] = r.error; else out[c.id] = r.ok;
  }
  if (Object.keys(errors).length) throw Object.assign(new AwardsError("Certaines réponses sont refusées."), { fields: errors });
  try {
    const res = await store.cast(e.id, s!.codeHash, s!.ballotKey, out);
    await store.audit({ actor: "voter", action: "cast", target: String(e.id), details: { voter: v.id, ...res } });
    return { ...res, answers: await store.ballotAnswers(s!.ballotKey) };
  } catch (err) {
    if (!(err instanceof CastFailure)) throw err;
    const msg: Record<string, string> = {
      closed: "Le scrutin est fermé.", voter: "Accès au vote révoqué.", category: "Une catégorie n'est plus ouverte au vote.",
      locked: "Une réponse déjà enregistrée ne peut plus être modifiée dans cette catégorie.", input: "Bulletin refusé.", unavailable: "Le vote est momentanément indisponible.",
    };
    throw Object.assign(new AwardsError(msg[err.code], err.code === "unavailable" ? 503 : 409), err.categoryId ? { fields: { [err.categoryId]: msg[err.code] } } : {});
  }
}

// ── Admin ────────────────────────────────────────────────────────────────────
const SLUG = /^[a-z0-9-]{2,40}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

export function parseEdition(b: Record<string, unknown>, current?: Edition): Partial<Edition> {
  const out: Partial<Edition> = {};
  if ("slug" in b || !current) { const s = line(b.slug, 40).toLowerCase(); if (!SLUG.test(s)) throw new AwardsError("Identifiant : 2 à 40 caractères, minuscules, chiffres et tirets."); out.slug = s; }
  if ("year" in b || !current) { const y = Number(b.year); if (!Number.isInteger(y) || y < 2020 || y > 2100) throw new AwardsError("Année invalide."); out.year = y; }
  if ("title" in b || !current) { out.title = line(b.title, 80); if (!out.title) throw new AwardsError("Le titre est obligatoire."); }
  if ("tagline" in b) out.tagline = line(b.tagline, 160);
  if ("intro" in b) out.intro = clean(b.intro, 2000);
  if ("rules" in b) out.rules = clean(b.rules, 4000);
  if ("romaji" in b) out.romaji = line(b.romaji, 40);
  if ("accent" in b) { const a = line(b.accent, 7); if (!HEX.test(a)) throw new AwardsError("Couleur d'accent : #rrggbb."); out.accent = a; }
  if ("posterUrl" in b) out.posterUrl = url(b.posterUrl);
  for (const k of ["ceremonyAt", "nominationsAt", "voteOpensAt", "voteClosesAt"] as const) if (k in b) out[k] = iso(b[k]);
  if ("status" in b) { if (!isEditionStatus(b.status)) throw new AwardsError("Statut inconnu."); out.status = b.status; }
  const opens = out.voteOpensAt !== undefined ? out.voteOpensAt : current?.voteOpensAt;
  const closes = out.voteClosesAt !== undefined ? out.voteClosesAt : current?.voteClosesAt;
  if (opens && closes && Date.parse(closes) <= Date.parse(opens)) throw new AwardsError("La clôture doit suivre l'ouverture.");
  return out;
}

const LOCKED_CAT = new Set(["open", "closed"]);

export function parseCategory(b: Record<string, unknown>, current?: Category): Partial<Category> {
  const out: Partial<Category> = {};
  const locked = !!current && LOCKED_CAT.has(current.status);
  const kind = "kind" in b ? b.kind : current?.kind ?? "single";
  if (!isBallotKind(kind)) throw new AwardsError("Type de scrutin inconnu.");
  if (locked && (("kind" in b && kind !== current!.kind) || "config" in b)) throw new AwardsError("Le scrutin a commencé : son type et ses règles ne changent plus.", 409);
  if ("kind" in b || !current) out.kind = kind;
  if ("config" in b || !current || ("kind" in b && kind !== current.kind)) out.config = parseConfig(kind, b.config ?? current?.config ?? {});
  if ("slug" in b || !current) { const s = line(b.slug, 40).toLowerCase(); if (!SLUG.test(s)) throw new AwardsError("Identifiant : 2 à 40 caractères, minuscules, chiffres et tirets."); out.slug = s; }
  if ("title" in b || !current) { out.title = line(b.title, 80); if (!out.title) throw new AwardsError("Le titre est obligatoire."); }
  if ("description" in b) out.description = clean(b.description, 1200);
  if ("question" in b) out.question = line(b.question, 200);
  if ("emblem" in b) out.emblem = line(b.emblem, 24).toLowerCase().replace(/[^a-z0-9-]/g, "") || "etoile";
  if ("mediaUrl" in b) out.mediaUrl = url(b.mediaUrl);
  if ("position" in b) out.position = Math.max(0, Math.min(999, Math.trunc(Number(b.position) || 0)));
  if ("status" in b) { if (!isCategoryStatus(b.status)) throw new AwardsError("Statut inconnu."); out.status = b.status; }
  if ("opensAt" in b) out.opensAt = iso(b.opensAt);
  if ("closesAt" in b) out.closesAt = iso(b.closesAt);
  return out;
}

export function parseNominee(b: Record<string, unknown>, known: Set<number>, current?: Nominee): Partial<Nominee> {
  const out: Partial<Nominee> = {};
  const kind = ("kind" in b ? b.kind : current?.kind ?? "custom") as NomineeKind;
  if (!NOMINEE_KINDS.includes(kind)) throw new AwardsError("Type de nommé inconnu.");
  out.kind = kind;
  const ids = "memberIds" in b ? b.memberIds : current?.memberIds ?? [];
  if (!Array.isArray(ids) || ids.length > 12 || !ids.every((x) => Number.isSafeInteger(x))) throw new AwardsError("Membres illisibles.");
  const memberIds = [...new Set(ids as number[])];
  for (const id of memberIds) if (!known.has(id)) throw new AwardsError("Un membre choisi n'est pas dans l'annuaire public.");
  if (kind === "member" && memberIds.length !== 1) throw new AwardsError("Un nommé « membre » représente exactement un membre.");
  if ((kind === "duo" || kind === "group") && memberIds.length < 2) throw new AwardsError("Un duo ou un groupe réunit au moins deux membres.");
  if (kind === "duo" && memberIds.length !== 2) throw new AwardsError("Un duo réunit exactement deux membres.");
  out.memberIds = memberIds;
  if ("title" in b || !current) { out.title = line(b.title, 100); if (!out.title) throw new AwardsError("Le nom du nommé est obligatoire."); }
  if ("subtitle" in b) out.subtitle = line(b.subtitle, 120);
  if ("description" in b) out.description = clean(b.description, 800);
  if ("imageUrl" in b) out.imageUrl = url(b.imageUrl);
  if ("linkUrl" in b) out.linkUrl = url(b.linkUrl);
  if ("position" in b) out.position = Math.max(0, Math.min(999, Math.trunc(Number(b.position) || 0)));
  if ("withdrawn" in b) out.withdrawn = b.withdrawn === true;
  return out;
}

async function knownMemberIds(store: AwardsStore): Promise<Set<number>> {
  const ids = new Set((await memberMap()).keys());
  if (!ids.size && store.demo) throw new AwardsError("Annuaire indisponible.", 503);
  return ids;
}

/** Contrôles avant un changement de statut d'édition (ouverture du scrutin notamment). */
async function checkEditionStatus(store: AwardsStore, e: Edition, next: Edition["status"]) {
  if (next === "voting") {
    if (!e.voteClosesAt) throw new AwardsError("Fixe une date de clôture avant d'ouvrir le scrutin.");
    if (votingConfigIssue()) throw new AwardsError("Le vote n'est pas configuré sur le serveur (variable AWARDS_CODE_PEPPER).", 503);
    const cats = await store.categories(e.id);
    const open = cats.filter((c) => c.status === "open");
    if (!open.length) throw new AwardsError("Aucune catégorie n'est ouverte : passe au moins une catégorie au statut « ouverte ».");
    const ns = await store.nominees(open.map((c) => c.id));
    for (const c of open) {
      const issues = categoryIssues(c, ns.filter((n) => n.categoryId === c.id));
      if (issues.length) throw new AwardsError(`« ${c.title} » : ${issues[0]}`);
    }
  }
}

export interface AdminVoter { id: number; memberId: number | null; label: string; codeHint: string; answered: number; createdAt: string; revokedAt: string | null; firstVoteAt: string | null }
const adminVoter = (v: Voter): AdminVoter => ({ id: v.id, memberId: v.memberId, label: v.label, codeHint: v.codeHint, answered: v.answered, createdAt: v.createdAt, revokedAt: v.revokedAt, firstVoteAt: v.firstVoteAt });

/** État complet pour l'admin. Ni décompte, ni lauréat non publié, ni empreinte de code. */
export async function adminState(editionId: number | null, store: AwardsStore = awardsStore()) {
  if (!(await store.available())) return { available: false as const, demo: store.demo, config: { voting: votingConfigIssue() } };
  const editions = await store.editions();
  const e = editions.find((x) => x.id === editionId) ?? editions[0] ?? null;
  if (!e) return { available: true as const, demo: store.demo, editions, edition: null, categories: [], nominees: [], voters: [], issues: {}, results: {}, config: { voting: votingConfigIssue() } };
  const categories = await store.categories(e.id);
  const nominees = await store.nominees(categories.map((c) => c.id));
  const voters = (await store.voters(e.id)).map(adminVoter);
  const results = Object.fromEntries((await store.results(categories.map((c) => c.id))).map((r) => [r.categoryId, r.publishedAt ? "published" : "validated"]));
  const issues = Object.fromEntries(categories.map((c) => [c.id, categoryIssues(c, nominees.filter((n) => n.categoryId === c.id))]));
  return { available: true as const, demo: store.demo, editions, edition: e, categories, nominees, voters, issues, results, config: { voting: votingConfigIssue() } };
}

export async function adminSaveEdition(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const id = b.id == null ? null : intId(b.id);
  const current = id ? (await store.editions()).find((x) => x.id === id) : undefined;
  if (id && !current) throw new AwardsError("Édition inconnue.", 404);
  const patch = parseEdition(b, current);
  if (current && patch.status && patch.status !== current.status) await checkEditionStatus(store, { ...current, ...patch }, patch.status);
  const saved = await store.saveEdition(id ? { ...patch, id } : patch);
  await store.audit({ actor: "admin", action: id ? "edition.update" : "edition.create", target: String(saved.id), details: { fields: Object.keys(patch), ...(patch.status ? { status: patch.status } : {}) } });
  return saved;
}

export async function adminSaveCategory(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const editionId = intId(b.editionId, "Édition");
  if (!(await store.editions()).some((x) => x.id === editionId)) throw new AwardsError("Édition inconnue.", 404);
  const id = b.id == null ? null : intId(b.id);
  const cats = await store.categories(editionId);
  const current = id ? cats.find((c) => c.id === id) : undefined;
  if (id && !current) throw new AwardsError("Catégorie inconnue.", 404);
  const patch = parseCategory(b, current);
  if ((patch.slug ?? current?.slug) === "jaize-d-or") {
    patch.config = parseConfig(patch.kind ?? current?.kind ?? "single", { ...(patch.config ?? current?.config ?? {}), honorary: true, family: "hommage" });
  }
  if (patch.slug && cats.some((c) => c.slug === patch.slug && c.id !== id)) throw new AwardsError("Une catégorie porte déjà cet identifiant.");
  if (!current && patch.position === undefined) patch.position = cats.reduce((m, c) => Math.max(m, c.position + 1), 0);
  if (current && LOCKED_CAT.has(current.status) && patch.status && !LOCKED_CAT.has(patch.status))
    throw new AwardsError("Cette catégorie a été ouverte au vote : elle ne peut plus qu'être ouverte ou close (ses bulletins sont conservés).", 409);
  const honorary = (patch.config ?? current?.config)?.honorary;
  if (honorary && (patch.status === "open" || patch.status === "nominations" || patch.status === "closed"))
    throw new AwardsError("Distinction honorifique : pas de nomination ni de scrutin. Elle s'annonce et se remet pendant la cérémonie.", 409);
  if (patch.status === "open") {
    const merged = { ...(current ?? {}), ...patch } as Category;
    const issues = categoryIssues(merged, (await store.nominees(current ? [current.id] : [])).filter((n) => n.categoryId === current?.id));
    if (issues.length) throw new AwardsError(issues[0]);
  }
  const saved = await store.saveCategory({ ...patch, ...(id ? { id } : {}), editionId });
  await store.audit({ actor: "admin", action: id ? "category.update" : "category.create", target: String(saved.id), details: { fields: Object.keys(patch) } });
  return saved;
}

export async function adminDuplicateCategory(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const editionId = intId(b.editionId, "Édition");
  const id = intId(b.id);
  const cats = await store.categories(editionId);
  const c = cats.find((x) => x.id === id);
  if (!c) throw new AwardsError("Catégorie inconnue.", 404);
  let slug = `${c.slug}-copie`.slice(0, 40), i = 2;
  while (cats.some((x) => x.slug === slug)) slug = `${c.slug.slice(0, 34)}-copie${i++}`;
  const copy = await store.saveCategory({ editionId, slug, title: `${c.title} (copie)`.slice(0, 80), description: c.description, question: c.question, emblem: c.emblem, mediaUrl: c.mediaUrl, kind: c.kind, config: c.config, status: "draft", position: cats.reduce((m, x) => Math.max(m, x.position + 1), 0) });
  for (const n of await store.nominees([c.id])) {
    if (n.withdrawn) continue;
    await store.saveNominee({ categoryId: copy.id, position: n.position, kind: n.kind, memberIds: n.memberIds, title: n.title, subtitle: n.subtitle, description: n.description, imageUrl: n.imageUrl, linkUrl: n.linkUrl });
  }
  await store.audit({ actor: "admin", action: "category.duplicate", target: String(copy.id), details: { from: c.id } });
  return copy;
}

export async function adminReorder(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const editionId = intId(b.editionId, "Édition");
  const order = Array.isArray(b.order) ? b.order.map((x) => intId(x)) : null;
  const cats = await store.categories(editionId);
  if (!order || order.length !== cats.length || !cats.every((c) => order.includes(c.id))) throw new AwardsError("Ordre incomplet.");
  for (const [i, id] of order.entries()) await store.saveCategory({ id, editionId, position: i });
  await store.audit({ actor: "admin", action: "category.reorder", target: String(editionId), details: {} });
}

const SAFE_BULK_STATUS = new Set<Category["status"]>(["draft", "hidden", "announced", "nominations"]);

export interface BulkCategoryDiff {
  slug: string;
  title: string;
  action: "create" | "update" | "unchanged" | "skipped";
  reason?: string;
  fields?: string[];
  existingId?: number;
  status?: Category["status"];
  warning?: string;
}

/**
 * Création / complétion en masse des catégories d'une édition.
 * Sécurités : refuse `open` et `closed`, ne touche jamais une catégorie déjà ouverte/close,
 * force `honorary: true` sur `jaize-d-or` (sans nomination ni scrutin).
 * Avec `dryRun: true`, renvoie uniquement la prévisualisation sans rien écrire.
 */
export async function adminBulkSaveCategories(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const editionId = intId(b.editionId, "Édition");
  if (!(await store.editions()).some((x) => x.id === editionId)) throw new AwardsError("Édition inconnue.", 404);
  if (!Array.isArray(b.items) || !b.items.length) throw new AwardsError("Aucune catégorie dans le lot.");
  if (b.items.length > 60) throw new AwardsError("60 catégories au maximum par importation.");

  const mode = b.mode === "overwrite" ? "overwrite" : "fill";
  const newStatus: Category["status"] = b.newStatus === "announced" ? "announced" : "draft";
  const keepPosition = b.keepPosition === true;
  const dryRun = b.dryRun === true;

  const cats = await store.categories(editionId);
  const bySlug = new Map(cats.map((c) => [c.slug, c]));
  const byNormTitle = new Map(cats.map((c) => [normAwardKey(c.title), c]));
  const seenSlugs = new Set<string>();
  const duplicates: string[] = [];
  const plan: BulkCategoryDiff[] = [];
  const writes: { existing?: Category; patch: Partial<Category> }[] = [];

  for (let idx = 0; idx < b.items.length; idx++) {
    const raw = b.items[idx];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const item = raw as Record<string, unknown>;
    const rawTitle = line(item.title, 80);
    if (!rawTitle) continue;
    const slug = slugifyAward(typeof item.slug === "string" && item.slug.trim() ? item.slug : rawTitle);
    if (!SLUG.test(slug)) {
      plan.push({ slug, title: rawTitle, action: "skipped", reason: "Identifiant invalide." });
      continue;
    }
    if (seenSlugs.has(slug)) {
      duplicates.push(rawTitle);
      plan.push({ slug, title: rawTitle, action: "skipped", reason: "Doublon dans le lot." });
      continue;
    }
    seenSlugs.add(slug);

    const existing = bySlug.get(slug);
    const sameTitle = !existing ? byNormTitle.get(normAwardKey(rawTitle)) : undefined;
    if (existing && LOCKED_CAT.has(existing.status)) {
      plan.push({ slug, title: existing.title, existingId: existing.id, action: "skipped", reason: "Catégorie verrouillée (vote ouvert ou clos)." });
      continue;
    }

    const isJaize = slug === "jaize-d-or";
    const incomingStatus = typeof item.status === "string" ? item.status : undefined;
    if (incomingStatus && (incomingStatus === "open" || incomingStatus === "closed")) {
      throw new AwardsError(`« ${rawTitle} » : l'import en masse n'ouvre jamais les votes (statuts autorisés : brouillon, masquée, annoncée, nominations).`);
    }

    const rawCfg = item.config && typeof item.config === "object" ? (item.config as Record<string, unknown>) : {};
    const mergedCfgInput: Record<string, unknown> = {
      ...(existing?.config ?? {}),
      ...rawCfg,
      ...(item.family !== undefined && item.family !== "" ? { family: item.family } : {}),
      ...(item.candidate !== undefined && item.candidate !== "" ? { candidate: item.candidate } : {}),
      ...(item.coLaureates !== undefined ? { coLaureates: item.coLaureates } : {}),
      ...(item.groupMin !== undefined ? { groupMin: item.groupMin } : {}),
      ...(item.groupMax !== undefined ? { groupMax: item.groupMax } : {}),
      ...(item.honorary !== undefined ? { honorary: item.honorary } : {}),
      ...(isJaize ? { honorary: true, family: "hommage" } : {}),
    };
    const kind = typeof item.kind === "string" && isBallotKind(item.kind) ? item.kind : existing?.kind ?? "single";
    const nextConfig = parseConfig(kind, mergedCfgInput);

    const rawQ = item.question !== undefined ? line(item.question, 200) : undefined;
    const rawD = item.description !== undefined ? clean(item.description, 1200) : undefined;
    const rawEmb = typeof item.emblem === "string" ? line(item.emblem, 24).toLowerCase().replace(/[^a-z0-9-]/g, "") : undefined;
    const rawPos = item.position !== undefined && Number.isInteger(Number(item.position)) ? Math.max(0, Math.min(999, Number(item.position))) : idx;

    if (!existing) {
      const st: Category["status"] = nextConfig.honorary
        ? (incomingStatus === "announced" || incomingStatus === "hidden" ? incomingStatus : newStatus)
        : (incomingStatus && SAFE_BULK_STATUS.has(incomingStatus as Category["status"]) ? (incomingStatus as Category["status"]) : newStatus);
      const warning = sameTitle
        ? `Titre proche/identique d'une catégorie existante (${sameTitle.slug}).`
        : slug === "mot-de-l-annee" && bySlug.has("expression-de-l-annee")
          ? "Une catégorie « expression-de-l-annee » existe déjà en base."
          : undefined;
      const patch: Partial<Category> = {
        slug, title: rawTitle, question: rawQ ?? "", description: rawD ?? "",
        emblem: rawEmb || (isJaize ? "laurier" : "etoile"),
        kind, config: nextConfig, status: st,
        position: keepPosition ? cats.length + writes.length : rawPos,
      };
      writes.push({ patch });
      plan.push({ slug, title: rawTitle, action: "create", status: st, fields: ["title", "question", "description", "emblem", "config"], ...(warning ? { warning } : {}) });
    } else {
      const patch: Partial<Category> = {};
      const fields: string[] = [];
      if (mode === "overwrite" && rawTitle !== existing.title) { patch.title = rawTitle; fields.push("title"); }
      if (rawQ !== undefined) {
        if (mode === "overwrite" ? rawQ !== existing.question : !existing.question.trim() && !!rawQ) {
          patch.question = rawQ; fields.push("question");
        }
      }
      if (rawD !== undefined) {
        if (mode === "overwrite" ? rawD !== existing.description : !existing.description.trim() && !!rawD) {
          patch.description = rawD; fields.push("description");
        }
      }
      if (rawEmb) {
        const shouldSetEmb = isJaize ? existing.emblem !== "laurier" : mode === "overwrite" ? rawEmb !== existing.emblem : (!existing.emblem || existing.emblem === "etoile") && rawEmb !== "etoile";
        if (shouldSetEmb) { patch.emblem = isJaize ? "laurier" : rawEmb; fields.push("emblem"); }
      }
      if (!keepPosition && rawPos !== existing.position) { patch.position = rawPos; fields.push("position"); }
      if (kind !== existing.kind && mode === "overwrite") { patch.kind = kind; fields.push("kind"); }
      if (JSON.stringify(nextConfig) !== JSON.stringify(existing.config)) { patch.config = nextConfig; fields.push("config"); }
      if (nextConfig.honorary && existing.status === "nominations") { patch.status = "draft"; fields.push("status"); }

      if (!fields.length) {
        plan.push({ slug, title: existing.title, existingId: existing.id, action: "unchanged", status: existing.status });
      } else {
        writes.push({ existing, patch });
        plan.push({ slug, title: patch.title ?? existing.title, existingId: existing.id, action: "update", status: patch.status ?? existing.status, fields });
      }
    }
  }

  const summary = {
    created: plan.filter((p) => p.action === "create").length,
    updated: plan.filter((p) => p.action === "update").length,
    unchanged: plan.filter((p) => p.action === "unchanged").length,
    skipped: plan.filter((p) => p.action === "skipped").length,
    duplicates,
  };

  if (!dryRun && writes.length) {
    for (const w of writes) {
      await store.saveCategory({ ...w.patch, ...(w.existing ? { id: w.existing.id } : {}), editionId });
    }
    await store.audit({ actor: "admin", action: "categories.bulkSave", target: String(editionId), details: { mode, newStatus, created: summary.created, updated: summary.updated } });
  }
  return { dryRun, summary, plan };
}

/** Changement de statut groupé (jamais open ni closed). */
export async function adminBulkStatusCategories(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const editionId = intId(b.editionId, "Édition");
  const status = b.status as Category["status"];
  if (!SAFE_BULK_STATUS.has(status)) throw new AwardsError("Statut groupé refusé : seules les étapes draft, hidden, announced et nominations sont autorisées (jamais d'ouverture de vote en masse).");
  const ids = Array.isArray(b.ids) ? [...new Set(b.ids.map((x) => intId(x)))] : [];
  if (!ids.length) throw new AwardsError("Sélectionne au moins une catégorie.");
  const cats = await store.categories(editionId);
  let updated = 0;
  const skipped: string[] = [];
  for (const id of ids) {
    const c = cats.find((x) => x.id === id);
    if (!c) continue;
    if (LOCKED_CAT.has(c.status)) { skipped.push(`${c.title} (verrouillée)`); continue; }
    if (c.config.honorary && status === "nominations") { skipped.push(`${c.title} (hommage sans nominations)`); continue; }
    if (c.status === status) continue;
    await store.saveCategory({ id: c.id, editionId, status });
    updated++;
  }
  await store.audit({ actor: "admin", action: "categories.bulkStatus", target: String(editionId), details: { status, updated, skipped: skipped.length } });
  return { updated, skipped };
}

/** Modification groupée des textes / emblème / famille / candidature sur plusieurs catégories. */
export async function adminBulkPatchCategories(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const editionId = intId(b.editionId, "Édition");
  if (!Array.isArray(b.updates) || !b.updates.length) throw new AwardsError("Aucune modification à enregistrer.");
  const cats = await store.categories(editionId);
  let updated = 0;
  const skipped: string[] = [];
  for (const raw of b.updates.slice(0, 60)) {
    if (!raw || typeof raw !== "object") continue;
    const u = raw as Record<string, unknown>;
    const id = intId(u.id);
    const c = cats.find((x) => x.id === id);
    if (!c) continue;
    const patch: Partial<Category> = {};
    if ("title" in u) { const t = line(u.title, 80); if (t && t !== c.title) patch.title = t; }
    if ("question" in u) { const q = line(u.question, 200); if (q !== c.question) patch.question = q; }
    if ("description" in u) { const d = clean(u.description, 1200); if (d !== c.description) patch.description = d; }
    if ("emblem" in u) {
      const emb = line(u.emblem, 24).toLowerCase().replace(/[^a-z0-9-]/g, "");
      if (emb && emb !== c.emblem) patch.emblem = emb;
    }
    if (!LOCKED_CAT.has(c.status) && ("family" in u || "candidate" in u)) {
      const nextCfg = parseConfig(c.kind, { ...c.config, ...("family" in u ? { family: u.family } : {}), ...("candidate" in u ? { candidate: u.candidate } : {}), ...(c.slug === "jaize-d-or" ? { honorary: true, family: "hommage" } : {}) });
      if (JSON.stringify(nextCfg) !== JSON.stringify(c.config)) patch.config = nextCfg;
    } else if (LOCKED_CAT.has(c.status) && ("family" in u || "candidate" in u)) {
      skipped.push(`${c.title} (règles verrouillées)`);
    }
    if (Object.keys(patch).length) {
      await store.saveCategory({ id: c.id, editionId, ...patch });
      updated++;
    }
  }
  await store.audit({ actor: "admin", action: "categories.bulkPatch", target: String(editionId), details: { updated } });
  return { updated, skipped };
}

/** Duplique la structure des catégories (en draft, sans nommés ni bulletins) vers une édition future. */
export async function adminCloneEditionCategories(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const fromId = intId(b.fromEditionId, "Édition source");
  const toId = intId(b.toEditionId, "Édition cible");
  if (fromId === toId) throw new AwardsError("Choisis deux éditions différentes.");
  const srcCats = await store.categories(fromId);
  const dstCats = await store.categories(toId);
  const existingSlugs = new Set(dstCats.map((c) => c.slug));
  let created = 0;
  let pos = dstCats.reduce((m, c) => Math.max(m, c.position + 1), 0);
  for (const c of srcCats) {
    if (existingSlugs.has(c.slug)) continue;
    await store.saveCategory({
      editionId: toId, position: pos++, slug: c.slug, title: c.title,
      description: c.description, question: c.question, emblem: c.emblem,
      mediaUrl: null, kind: c.kind, config: c.config, status: "draft",
    });
    created++;
  }
  await store.audit({ actor: "admin", action: "edition.cloneCategories", target: String(toId), details: { from: fromId, created } });
  return { created, skipped: srcCats.length - created };
}

export async function adminDeleteCategory(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const editionId = intId(b.editionId, "Édition");
  const c = (await store.categories(editionId)).find((x) => x.id === intId(b.id));
  if (!c) throw new AwardsError("Catégorie inconnue.", 404);
  if (LOCKED_CAT.has(c.status)) throw new AwardsError("Une catégorie qui a été ouverte au vote ne se supprime pas : ses bulletins disparaîtraient. Repasse-la en brouillon seulement si elle n'a jamais été ouverte.", 409);
  await store.deleteCategory(c.id);
  await store.audit({ actor: "admin", action: "category.delete", target: String(c.id), details: { title: c.title } });
}

async function categoryOf(store: AwardsStore, categoryId: number) {
  for (const e of await store.editions()) {
    const c = (await store.categories(e.id)).find((x) => x.id === categoryId);
    if (c) return { e, c };
  }
  throw new AwardsError("Catégorie inconnue.", 404);
}

/** Extrait le chemin Supabase Storage d'une URL de note vocale (/api/awards/voice?path=...). */
function voiceStoragePath(linkUrl: string | null | undefined): string | null {
  if (!linkUrl) return null;
  try {
    const u = new URL(linkUrl, "https://local");
    if (u.pathname !== "/api/awards/voice") return null;
    const p = u.searchParams.get("path") ?? "";
    return /^awards-voices\/[a-z0-9_.-]+\.(mp3|m4a|aac|ogg|opus|wav|webm)$/i.test(p) ? p : null;
  } catch {
    return null;
  }
}

/** Supprime un fichier audio remplacé ou retiré s'il n'est plus référencé ni archivé. */
async function cleanupUnusedVoiceFile(store: AwardsStore, e: Edition, categoryId: number, oldPath: string | null) {
  if (!oldPath || store.demo) return;
  if (e.status === "results" || e.status === "archived") return;
  const allCats = await store.categories(e.id);
  const allNoms = await store.nominees(allCats.map((x) => x.id));
  if (allNoms.some((n) => n.linkUrl?.includes(oldPath))) return;
  const results = await store.results([categoryId]);
  if (results.some((r) => r.publishedAt)) return;
  const client = getServiceClient();
  if (client) await client.storage.from(UPLOAD_BUCKET).remove([oldPath]).catch(() => undefined);
}

export async function adminSaveNominee(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const categoryId = intId(b.categoryId, "Catégorie");
  const { e, c } = await categoryOf(store, categoryId);
  const id = b.id == null ? null : intId(b.id);
  const list = await store.nominees([categoryId]);
  const current = id ? list.find((n) => n.id === id) : undefined;
  if (id && !current) throw new AwardsError("Nommé inconnu.", 404);
  const patch = parseNominee(b, await knownMemberIds(store), current);
  if (LOCKED_CAT.has(c.status)) {
    // Pendant et après le scrutin : seuls les textes et le retrait changent, jamais la composition.
    if (!current) throw new AwardsError("Le scrutin a commencé : on n'ajoute plus de nommé.", 409);
    if (patch.kind !== current.kind || JSON.stringify(patch.memberIds) !== JSON.stringify(current.memberIds)) throw new AwardsError("Le scrutin a commencé : la composition d'un nommé ne change plus.", 409);
    if (current.withdrawn && patch.withdrawn === false) throw new AwardsError("Un nommé retiré pendant le scrutin ne revient pas.", 409);
  }
  if (c.config.honorary) throw new AwardsError("Distinction honorifique : elle n'a pas de nommés.", 409);
  const cand = c.config.candidate;
  if ((cand === "duo" || cand === "couple") && patch.kind && patch.kind !== "duo") throw new AwardsError(cand === "couple" ? "Un couple se présente comme un duo de deux membres." : "Cette catégorie attend des duos.");
  if (cand === "groupe" && (patch.kind === "group" || patch.kind === "team") && patch.memberIds) {
    const n = patch.memberIds.length;
    if (n < c.config.groupMin || n > c.config.groupMax) throw new AwardsError(`Un nommé de cette catégorie réunit de ${c.config.groupMin} à ${c.config.groupMax} membres.`);
  }
  if (!current && list.length >= 40) throw new AwardsError("40 nommés au maximum par catégorie.");
  if (!current && patch.position === undefined) patch.position = list.reduce((m, n) => Math.max(m, n.position + 1), 0);
  const oldVoice = current ? voiceStoragePath(current.linkUrl) : null;
  const saved = await store.saveNominee({ ...patch, ...(id ? { id } : {}), categoryId });
  const newVoice = voiceStoragePath(saved.linkUrl);
  if (oldVoice && oldVoice !== newVoice) await cleanupUnusedVoiceFile(store, e, categoryId, oldVoice);
  await store.audit({ actor: "admin", action: id ? (patch.withdrawn && !current?.withdrawn ? "nominee.withdraw" : "nominee.update") : "nominee.create", target: String(saved.id), details: { category: categoryId } });
  return saved;
}

export async function adminDeleteNominee(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const categoryId = intId(b.categoryId, "Catégorie");
  const { e, c } = await categoryOf(store, categoryId);
  const n = (await store.nominees([categoryId])).find((x) => x.id === intId(b.id));
  if (!n) throw new AwardsError("Nommé inconnu.", 404);
  if (LOCKED_CAT.has(c.status)) throw new AwardsError("Le scrutin a commencé : retire le nommé au lieu de le supprimer (ses voix sont alors écartées du décompte, sans être effacées).", 409);
  const oldVoice = voiceStoragePath(n.linkUrl);
  await store.deleteNominee(n.id);
  if (oldVoice) await cleanupUnusedVoiceFile(store, e, categoryId, oldVoice);
  await store.audit({ actor: "admin", action: "nominee.delete", target: String(n.id), details: { category: categoryId } });
}

/** Ajout groupé de nommés dans une catégorie (avec détection des doublons et mode dryRun). */
export async function adminBulkSaveNominees(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const categoryId = intId(b.categoryId, "Catégorie");
  const { c } = await categoryOf(store, categoryId);
  if (c.config.honorary) throw new AwardsError("Distinction honorifique : elle n'accepte aucun candidat.", 409);
  if (LOCKED_CAT.has(c.status)) throw new AwardsError("Le scrutin a commencé : on n'ajoute plus de nommé.", 409);
  if (!Array.isArray(b.items) || !b.items.length) throw new AwardsError("Aucun nommé dans le lot.");
  const dryRun = b.dryRun === true;
  const known = await knownMemberIds(store);
  const current = await store.nominees([categoryId]);
  const existingTitles = new Set(current.map((x) => normAwardKey(x.title)));
  const existingMembers = new Set(current.map((x) => [...x.memberIds].sort((a, z) => a - z).join(",")).filter(Boolean));
  const seenTitles = new Set<string>();
  const created: Partial<Nominee>[] = [];
  const skipped: { title: string; reason: string }[] = [];
  let pos = current.reduce((m, x) => Math.max(m, x.position + 1), 0);

  for (const raw of b.items.slice(0, 40)) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    try {
      const patch = parseNominee(raw as Record<string, unknown>, known);
      const tk = normAwardKey(patch.title ?? "");
      const mk = (patch.memberIds ?? []).length ? [...patch.memberIds!].sort((a, z) => a - z).join(",") : "";
      if (!tk) continue;
      if (existingTitles.has(tk) || seenTitles.has(tk) || (mk && existingMembers.has(mk))) {
        skipped.push({ title: patch.title!, reason: "Déjà présent (doublon)." });
        continue;
      }
      if (current.length + created.length >= 40) {
        skipped.push({ title: patch.title!, reason: "Limite de 40 nommés atteinte." });
        continue;
      }
      const cand = c.config.candidate;
      if ((cand === "duo" || cand === "couple") && patch.kind !== "duo") {
        skipped.push({ title: patch.title!, reason: "Attend un duo de deux membres." });
        continue;
      }
      if (cand === "groupe" && (patch.kind === "group" || patch.kind === "team")) {
        const n = patch.memberIds?.length ?? 0;
        if (n < c.config.groupMin || n > c.config.groupMax) {
          skipped.push({ title: patch.title!, reason: `De ${c.config.groupMin} à ${c.config.groupMax} membres attendus.` });
          continue;
        }
      }
      seenTitles.add(tk);
      if (mk) existingMembers.add(mk);
      created.push({ ...patch, categoryId, position: pos++ });
    } catch (err) {
      const t = line((raw as Record<string, unknown>).title, 100) || "Entrée";
      skipped.push({ title: t, reason: err instanceof Error ? err.message : "Entrée invalide." });
    }
  }

  if (!dryRun && created.length) {
    for (const item of created) await store.saveNominee({ ...item, categoryId });
    await store.audit({ actor: "admin", action: "nominees.bulkSave", target: String(categoryId), details: { created: created.length, skipped: skipped.length } });
  }
  return { dryRun, created: created.length, items: created.map((x) => ({ title: x.title, kind: x.kind, subtitle: x.subtitle ?? "" })), skipped };
}

/** Réordonne les nommés d'une catégorie. */
export async function adminReorderNominees(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const categoryId = intId(b.categoryId, "Catégorie");
  const { c } = await categoryOf(store, categoryId);
  const order = Array.isArray(b.order) ? b.order.map((x) => intId(x)) : null;
  const list = await store.nominees([c.id]);
  if (!order || order.length !== list.length || !list.every((n) => order.includes(n.id))) throw new AwardsError("Ordre incomplet.");
  for (const [i, id] of order.entries()) await store.saveNominee({ id, categoryId: c.id, position: i });
  await store.audit({ actor: "admin", action: "nominee.reorder", target: String(c.id), details: {} });
}

/**
 * Crée des accès de vote. Le code n'est renvoyé qu'ici, une seule fois ; la base n'en garde
 * que l'empreinte. Un membre qui a déjà voté avec un ancien code ne reçoit pas de second code.
 */
export async function adminAddVoters(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  if (votingConfigIssue()) throw new AwardsError("Les codes de vote ne sont pas configurés sur le serveur (variable AWARDS_CODE_PEPPER).", 503);
  const editionId = intId(b.editionId, "Édition");
  const e = (await store.editions()).find((x) => x.id === editionId);
  if (!e) throw new AwardsError("Édition inconnue.", 404);
  if (["results", "archived"].includes(e.status)) throw new AwardsError("Édition terminée : plus d'invitation.", 409);
  const members = await memberMap();
  const wanted: { memberId: number | null; label: string }[] = [];
  if (Array.isArray(b.memberIds)) for (const x of b.memberIds.slice(0, 200)) {
    const m = members.get(Number(x));
    if (!m) throw new AwardsError("Un membre choisi n'est pas dans l'annuaire public.");
    wanted.push({ memberId: m.id, label: m.name });
  }
  if (typeof b.label === "string" && line(b.label, 60)) wanted.push({ memberId: null, label: line(b.label, 60) });
  if (!wanted.length) throw new AwardsError("Choisis au moins un membre ou saisis un nom.");
  const existing = await store.voters(editionId);
  const created: { voter: AdminVoter; code: string }[] = [], skipped: { label: string; reason: string }[] = [];
  for (const w of wanted) {
    if (w.memberId != null) {
      const mine = existing.filter((v) => v.memberId === w.memberId);
      if (mine.some((v) => !v.revokedAt)) { skipped.push({ label: w.label, reason: "a déjà un accès actif" }); continue; }
      if (mine.some((v) => v.firstVoteAt)) { skipped.push({ label: w.label, reason: "a déjà voté avec un ancien code" }); continue; }
    }
    const code = newCode();
    const v = await store.addVoter({ editionId, memberId: w.memberId, label: w.label, codeHash: codeHash(editionId, code), codeHint: codeHint(code) });
    created.push({ voter: adminVoter(v), code });
  }
  // Le journal garde le nombre d'accès créés, jamais les codes.
  await store.audit({ actor: "admin", action: "voters.add", target: String(editionId), details: { created: created.length, skipped: skipped.length } });
  return { created, skipped };
}

export async function adminRevokeVoter(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const v = await store.voterById(intId(b.id));
  if (!v) throw new AwardsError("Votant inconnu.", 404);
  await store.revokeVoter(v.id);
  await store.audit({ actor: "admin", action: "voter.revoke", target: String(v.id), details: { voted: !!v.firstVoteAt } });
  return { revoked: true, voted: !!v.firstVoteAt };
}

/** Nouveau code pour un votant qui n'a pas encore voté (l'ancien est révoqué). */
export async function adminRenewVoter(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const v = await store.voterById(intId(b.id));
  if (!v) throw new AwardsError("Votant inconnu.", 404);
  if (v.firstVoteAt) throw new AwardsError("Ce votant a déjà voté : son bulletin reste lié à son code d'origine, un nouveau code lui permettrait de voter deux fois.", 409);
  await store.revokeVoter(v.id);
  const code = newCode();
  const nv = await store.addVoter({ editionId: v.editionId, memberId: v.memberId, label: v.label, codeHash: codeHash(v.editionId, code), codeHint: codeHint(code) });
  await store.audit({ actor: "admin", action: "voter.renew", target: String(nv.id), details: { replaced: v.id } });
  return { voter: adminVoter(nv), code };
}

// ── Propriétaire ─────────────────────────────────────────────────────────────
export interface CategoryResult { category: Category; tally: Tally; digest: string; result: ResultRow | null; issues: string[] }

async function computeCategory(store: AwardsStore, c: Category, nominees: Nominee[]): Promise<{ tally: Tally; digest: string }> {
  const t = tally(c, nominees, await store.categoryAnswers(c.id));
  return { tally: t, digest: digest({ rows: t.rows.map((r) => [r.key, r.votes, r.points]), free: t.free, answered: t.answered, abstentions: t.abstentions }) };
}

/** Tableau privé complet. Réservé au propriétaire (contrôlé par la route). */
export async function ownerResults(editionId: number, store: AwardsStore = awardsStore()) {
  const e = (await store.editions()).find((x) => x.id === editionId);
  if (!e) throw new AwardsError("Édition inconnue.", 404);
  const cats = (await store.categories(e.id)).filter((c) => !PRIVATE_CAT.has(c.status));
  const nominees = await store.nominees(cats.map((c) => c.id));
  const results = await store.results(cats.map((c) => c.id));
  const voters = await store.voters(e.id);
  const active = voters.filter((v) => !v.revokedAt);
  const voted = voters.filter((v) => v.answered > 0);
  const votable = cats.filter((c) => c.status === "open" || c.status === "closed").length;
  const categories: CategoryResult[] = [];
  for (const c of cats) {
    const ns = nominees.filter((n) => n.categoryId === c.id);
    const { tally: t, digest: d } = await computeCategory(store, c, ns);
    categories.push({ category: c, tally: t, digest: d, result: results.find((r) => r.categoryId === c.id) ?? null, issues: categoryIssues(c, ns) });
  }
  // Participation dans le temps : premier vote de chaque votant, par jour (aucun choix).
  const byDay = new Map<string, number>();
  for (const v of voted) if (v.firstVoteAt) byDay.set(v.firstVoteAt.slice(0, 10), (byDay.get(v.firstVoteAt.slice(0, 10)) ?? 0) + 1);
  return {
    edition: e,
    participation: {
      authorised: active.length, revoked: voters.length - active.length, voted: voted.length,
      complete: voted.filter((v) => v.answered >= votable && votable > 0).length,
      incomplete: voted.filter((v) => v.answered < votable).length,
      ballots: await store.ballotCount(e.id), categories: votable,
      rate: active.length ? Math.round((voted.filter((v) => !v.revokedAt).length / active.length) * 1000) / 10 : 0,
      timeline: [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, count]) => ({ day, count })),
    },
    categories, nominees,
  };
}

const RESULT_STATUSES = new Set<Edition["status"]>(["closed", "results", "archived"]);

/**
 * Validation officielle. Les voix ne sont jamais modifiées : le propriétaire choisit les lauréats
 * parmi les lignes du décompte. S'il s'écarte des lauréats arithmétiques (égalité à trancher,
 * nommé disqualifié...), un motif est obligatoire et enregistré dans le journal.
 */
export async function ownerValidate(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const { e, c } = await categoryOf(store, intId(b.categoryId, "Catégorie"));
  if (!RESULT_STATUSES.has(e.status)) throw new AwardsError("Ferme d'abord le scrutin de l'édition.", 409);
  if (c.status === "open") throw new AwardsError("Ferme d'abord la catégorie.", 409);
  if (c.kind === "free") throw new AwardsError("Une question à réponse libre ne désigne pas de lauréat.");
  const ns = await store.nominees([c.id]);
  const { tally: t, digest: d } = await computeCategory(store, c, ns);
  const keys = Array.isArray(b.winnerKeys) ? [...new Set(b.winnerKeys.filter((k): k is string => typeof k === "string"))] : [];
  if (!keys.length || keys.length > 8) throw new AwardsError("Choisis de 1 à 8 lauréats.");
  if (keys.some((k) => !t.rows.some((r) => r.key === k))) throw new AwardsError("Un lauréat choisi ne figure pas au décompte.");
  const matches = keys.length === t.leaders.length && keys.every((k) => t.leaders.includes(k));
  const note = line(b.tieNote, 300) || null;
  if (!matches && !note) throw new AwardsError("Ces lauréats diffèrent du résultat du décompte : écris le motif (il sera enregistré).");
  const showPercent = b.showPercent === true;
  // Podium publié par défaut ; le propriétaire peut le décocher (seul le lauréat sort alors).
  const podiumKeys = b.showPodium === false ? [] : podiumFromRows(t.rows, keys);
  const winRow = t.rows.find((r) => r.key === keys[0]);
  const workMeta: Record<string, WorkWinnerMeta> = {};
  const allKeys = new Set([...keys, ...podiumKeys.map((p) => p.replace(/^[23]:/, ""))]);
  for (const k of allKeys) {
    if (!k.startsWith("w:")) continue;
    const row = t.rows.find((r) => r.key === k);
    if (row) workMeta[k] = { title: row.label, ...(row.imageUrl ? { coverUrl: row.imageUrl } : {}), ...(row.year ? { year: row.year } : {}), ...(row.workKind ? { kind: row.workKind } : {}) };
  }
  const year = e.year;
  const saved = await store.saveResult({
    categoryId: c.id, winnerKeys: keys, validatedAt: new Date().toISOString(), tallyDigest: d, tieNote: note,
    palmaresTitle: line(b.palmaresTitle, 80) || `${c.title} ${year}`, mention: line(b.mention, 120) || null, message: clean(b.message, 600) || null,
    showPercent, publishedPct: showPercent && winRow ? winRow.pct : null, publishedAt: null, podiumKeys,
    ...(Object.keys(workMeta).length ? { workMeta } : {}),
  });
  await store.audit({ actor: "owner", action: "result.validate", target: String(c.id), details: { winners: keys.length, podium: podiumKeys.length, followsTally: matches, digest: d.slice(0, 12) } });
  return saved;
}

export async function ownerPublish(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const { e, c } = await categoryOf(store, intId(b.categoryId, "Catégorie"));
  const r = (await store.results([c.id]))[0];
  if (!r) throw new AwardsError("Valide d'abord le résultat.", 409);
  const publish = b.publish !== false;
  if (publish) {
    if (!RESULT_STATUSES.has(e.status)) throw new AwardsError("Ferme d'abord le scrutin de l'édition.", 409);
    // Le décompte ne doit pas avoir bougé depuis la validation.
    const { digest: d } = await computeCategory(store, c, await store.nominees([c.id]));
    if (d !== r.tallyDigest) throw new AwardsError("Le décompte a changé depuis la validation : valide à nouveau.", 409);
  } else if (r.palmaresSynced.length) throw new AwardsError("Ce titre est déjà inscrit dans des palmarès : il reste publié.", 409);
  const saved = await store.saveResult({ categoryId: c.id, publishedAt: publish ? new Date().toISOString() : null });
  await store.audit({ actor: "owner", action: publish ? "result.publish" : "result.unpublish", target: String(c.id), details: {} });
  return saved;
}

export async function ownerUnvalidate(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const { c } = await categoryOf(store, intId(b.categoryId, "Catégorie"));
  const r = (await store.results([c.id]))[0];
  if (!r) return;
  if (r.publishedAt) throw new AwardsError("Dépublie d'abord ce résultat.", 409);
  await store.deleteResult(c.id);
  await store.audit({ actor: "owner", action: "result.unvalidate", target: String(c.id), details: {} });
}

/**
 * Inscrit un titre validé ET publié dans le palmarès des fiches des lauréats membres.
 * Idempotent : un titre déjà présent (même intitulé, même année) n'est pas ajouté deux fois,
 * et l'ancienne distinction unique (`badge`) est conservée. En démonstration, aucune fiche réelle
 * n'est touchée : l'opération est seulement simulée.
 */
export async function ownerSyncPalmares(b: Record<string, unknown>, store: AwardsStore = awardsStore()) {
  const { e, c } = await categoryOf(store, intId(b.categoryId, "Catégorie"));
  const r = (await store.results([c.id]))[0];
  if (!r?.publishedAt) throw new AwardsError("Seul un résultat validé et publié rejoint le palmarès.", 409);
  const ns = await store.nominees([c.id]);
  const memberIds = winnerOf(r, c, ns).nomineeIds.flatMap((id) => ns.find((n) => n.id === id)?.memberIds ?? []).concat(winnerOf(r, c, ns).memberIds);
  const ids = [...new Set(memberIds)];
  if (!ids.length) throw new AwardsError("Aucun membre parmi les lauréats.");
  const award = { title: r.palmaresTitle || `${c.title} ${e.year}`, year: e.year, ...(ids.length > 1 ? { with: ids } : {}) };
  const report: { memberId: number; added: boolean; error?: string }[] = [];
  if (store.demo) {
    for (const id of ids) report.push({ memberId: id, added: !r.palmaresSynced.includes(id) });
  } else {
    const db = getServiceClient();
    if (!db) throw new AwardsError("Base non configurée sur le serveur (SUPABASE_SERVICE_ROLE_KEY)", 503);
    for (const id of ids) {
      const { data, error } = await db.from("fighters").select("id, badge, extras").eq("id", id).maybeSingle();
      if (error || !data) { report.push({ memberId: id, added: false, error: error?.message ?? "Fiche introuvable" }); continue; }
      const extras = data.extras && typeof data.extras === "object" && !Array.isArray(data.extras) ? (data.extras as Record<string, unknown>) : {};
      try {
        const { awards, added } = withAward(withHistoricalAdditions(id, correctAwards(id, Array.isArray(extras.awards) ? (extras.awards as never) : undefined), correctField(id, "badge", data.badge as string | null)), correctField(id, "badge", data.badge as string | null), award);
        if (added) {
          const { error: upErr } = await db.from("fighters").update({ extras: { ...extras, awards } }).eq("id", id);
          if (upErr) { report.push({ memberId: id, added: false, error: upErr.message }); continue; }
        }
        report.push({ memberId: id, added });
      } catch (err) { report.push({ memberId: id, added: false, error: err instanceof Error ? err.message : "Erreur" }); }
    }
    revalidateMembers();
  }
  const synced = [...new Set([...r.palmaresSynced, ...report.filter((x) => !x.error).map((x) => x.memberId)])];
  await store.saveResult({ categoryId: c.id, palmaresSynced: synced });
  await store.audit({ actor: "owner", action: "palmares.sync", target: String(c.id), details: { members: ids, added: report.filter((x) => x.added).length, demo: store.demo } });
  return { award, report, demo: store.demo };
}

/** Données du mode cérémonie : nommés et lauréats validés (sans décompte, sauf pourcentage autorisé). */
/**
 * Déroulé de la cérémonie. Les lauréats ne sont PAS envoyés avec la séquence : le navigateur ne
 * reçoit que l'existence d'un résultat validé (ready). Chaque lauréat se demande au moment de la
 * révélation (ownerCeremonyReveal), donc rien ne fuit dans la page, la mémoire ou le réseau avant.
 */
export async function ownerCeremony(editionId: number, store: AwardsStore = awardsStore()) {
  const e = (await store.editions()).find((x) => x.id === editionId);
  if (!e) throw new AwardsError("Édition inconnue.", 404);
  const cats = (await store.categories(e.id)).filter((c) => !PRIVATE_CAT.has(c.status) && c.kind !== "free");
  const ns = (await store.nominees(cats.map((c) => c.id))).filter((n) => !n.withdrawn);
  const rs = await store.results(cats.map((c) => c.id));
  const members = await memberMap();
  const ids = new Set(ns.flatMap((n) => n.memberIds));
  return {
    edition: { slug: e.slug, title: e.title, year: e.year, accent: e.accent, romaji: e.romaji, tagline: e.tagline },
    categories: cats.map((c) => {
      const mine = ns.filter((n) => n.categoryId === c.id);
      return { id: c.id, slug: c.slug, title: c.title, question: c.question, description: c.description, emblem: c.emblem, kind: c.kind, nominees: mine, ready: rs.some((x) => x.categoryId === c.id), config: { family: c.config.family || undefined, honorary: c.config.honorary || undefined } };
    }),
    members: [...members.values()].filter((m) => ids.has(m.id)).map(toPublicMember),
  };
}

/** Lauréat d'une seule catégorie, demandé à l'instant de la révélation (journalisé). */
export async function ownerCeremonyReveal(editionId: number, categoryId: number, store: AwardsStore = awardsStore()) {
  const e = (await store.editions()).find((x) => x.id === editionId);
  if (!e) throw new AwardsError("Édition inconnue.", 404);
  const c = (await store.categories(e.id)).find((x) => x.id === categoryId && !PRIVATE_CAT.has(x.status) && x.kind !== "free");
  if (!c) throw new AwardsError("Catégorie inconnue.", 404);
  const mine = (await store.nominees([c.id])).filter((n) => !n.withdrawn);
  const r = (await store.results([c.id])).find((x) => x.categoryId === c.id);
  if (!r) return { winner: null, members: [] };
  const w = winnerOf(r, c, mine);
  const members = await memberMap();
  const shownIds = [...w.nomineeIds, ...w.podium.flatMap((p) => p.nomineeIds)];
  const need = new Set([...w.memberIds, ...w.podium.flatMap((p) => p.memberIds), ...mine.filter((n) => shownIds.includes(n.id)).flatMap((n) => n.memberIds)]);
  await store.audit({ actor: "owner", action: "ceremony.reveal", target: String(c.id), details: {} }).catch(() => undefined);
  return { winner: { ...w, published: !!r.publishedAt }, members: [...members.values()].filter((m) => need.has(m.id)).map(toPublicMember) };
}
