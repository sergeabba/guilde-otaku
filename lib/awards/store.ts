// Guilde Otaku Awards : accès aux données. Module serveur uniquement.
// Deux implémentations derrière la même interface :
//   - Supabase (clé service_role), la seule utilisée en production ;
//   - mémoire, pour la DÉMONSTRATION isolée : active seulement en développement local
//     (NODE_ENV différent de "production") ET avec AWARDS_DEMO=1. Elle ne peut donc jamais
//     apparaître sur le site public ni sur un aperçu Vercel (qui tourne en production).
import { getServiceClient } from "../supabase-admin";
import { parseConfig } from "./engine";
import type { Answer, BallotKind, Category, CategoryStatus, Edition, EditionStatus, Nominee, NomineeKind, WorkWinnerMeta } from "./types";

if (typeof window !== "undefined") throw new Error("Le stockage des Awards est réservé au serveur.");

export interface Voter {
  id: number; editionId: number; memberId: number | null; label: string; codeHash: string; codeHint: string;
  answered: number; createdAt: string; revokedAt: string | null; firstVoteAt: string | null;
}
export interface ResultRow {
  categoryId: number; winnerKeys: string[]; validatedAt: string; tallyDigest: string; tieNote: string | null;
  palmaresTitle: string | null; mention: string | null; message: string | null; showPercent: boolean;
  publishedPct: number | null; publishedAt: string | null; palmaresSynced: number[];
  /** Places 2 et 3 figées à la validation ("place:clé"), vide si le podium n'est pas publié. */
  podiumKeys: string[];
  /** Métadonnées des œuvres lauréates ou sur le podium issues d'un vote dynamique. */
  workMeta?: Record<string, WorkWinnerMeta>;
}
export interface AuditRow { id: number; at: string; actor: "admin" | "owner" | "voter" | "system"; action: string; target: string | null; details: Record<string, unknown> }

export type CastError = "closed" | "voter" | "category" | "locked" | "input" | "unavailable";
export class CastFailure extends Error { constructor(public code: CastError, public categoryId: number | null = null) { super(code); } }

export interface AwardsStore {
  demo: boolean;
  available(): Promise<boolean>;
  editions(): Promise<Edition[]>;
  saveEdition(e: Partial<Edition> & { id?: number }): Promise<Edition>;
  categories(editionId: number): Promise<Category[]>;
  saveCategory(c: Partial<Category> & { id?: number; editionId: number }): Promise<Category>;
  deleteCategory(id: number): Promise<void>;
  nominees(categoryIds: number[]): Promise<Nominee[]>;
  saveNominee(n: Partial<Nominee> & { id?: number; categoryId: number }): Promise<Nominee>;
  saveNominees?(items: (Partial<Nominee> & { categoryId: number })[]): Promise<Nominee[]>;
  deleteNominee(id: number): Promise<void>;
  voters(editionId: number): Promise<Voter[]>;
  voterByHash(editionId: number, codeHash: string): Promise<Voter | null>;
  voterById(id: number): Promise<Voter | null>;
  addVoter(v: Omit<Voter, "id" | "answered" | "createdAt" | "revokedAt" | "firstVoteAt">): Promise<Voter>;
  revokeVoter(id: number): Promise<void>;
  cast(editionId: number, codeHash: string, ballotKey: string, answers: Record<number, Answer | null>): Promise<{ added: number; changed: number }>;
  ballotAnswers(ballotKey: string): Promise<Record<number, Answer>>;
  /** Réponses d'une catégorie, SANS clé de bulletin : le dépouillement n'a pas besoin de savoir à qui elles appartiennent. */
  categoryAnswers(categoryId: number): Promise<Answer[]>;
  /** Nombre de bulletins (non vides) de l'édition. */
  ballotCount(editionId: number): Promise<number>;
  results(categoryIds: number[]): Promise<ResultRow[]>;
  saveResult(r: Partial<ResultRow> & { categoryId: number }): Promise<ResultRow>;
  deleteResult(categoryId: number): Promise<void>;
  audit(row: Omit<AuditRow, "id" | "at">): Promise<void>;
  auditLog(limit: number): Promise<AuditRow[]>;
}

// ── Correspondance colonnes ↔ objets ─────────────────────────────────────────
type Row = Record<string, unknown>;
const s = (v: unknown, d = "") => (typeof v === "string" ? v : d);
const sn = (v: unknown) => (typeof v === "string" ? v : null);
const n = (v: unknown) => Number(v);

const toEdition = (r: Row): Edition => ({
  id: n(r.id), slug: s(r.slug), year: n(r.year), title: s(r.title), tagline: s(r.tagline), intro: s(r.intro), rules: s(r.rules),
  status: s(r.status, "draft") as EditionStatus, ceremonyAt: sn(r.ceremony_at), nominationsAt: sn(r.nominations_at),
  voteOpensAt: sn(r.vote_opens_at), voteClosesAt: sn(r.vote_closes_at), posterUrl: sn(r.poster_url), accent: s(r.accent, "#d9b45a"), romaji: s(r.romaji),
});
const fromEdition = (e: Partial<Edition>): Row => strip({
  slug: e.slug, year: e.year, title: e.title, tagline: e.tagline, intro: e.intro, rules: e.rules, status: e.status, ceremony_at: e.ceremonyAt,
  nominations_at: e.nominationsAt, vote_opens_at: e.voteOpensAt, vote_closes_at: e.voteClosesAt, poster_url: e.posterUrl, accent: e.accent, romaji: e.romaji,
});
const toCategory = (r: Row): Category => {
  const kind = s(r.kind, "single") as BallotKind;
  return {
    id: n(r.id), editionId: n(r.edition_id), position: n(r.position), slug: s(r.slug), title: s(r.title), description: s(r.description), question: s(r.question),
    emblem: s(r.emblem, "etoile"), mediaUrl: sn(r.media_url), kind, config: parseConfig(kind, r.config), status: s(r.status, "draft") as CategoryStatus,
    opensAt: sn(r.opens_at), closesAt: sn(r.closes_at),
  };
};
const fromCategory = (c: Partial<Category>): Row => strip({
  edition_id: c.editionId, position: c.position, slug: c.slug, title: c.title, description: c.description, question: c.question, emblem: c.emblem,
  media_url: c.mediaUrl, kind: c.kind, config: c.config, status: c.status, opens_at: c.opensAt, closes_at: c.closesAt,
});
const toNominee = (r: Row): Nominee => ({
  id: n(r.id), categoryId: n(r.category_id), position: n(r.position), kind: s(r.kind, "custom") as NomineeKind,
  memberIds: Array.isArray(r.member_ids) ? (r.member_ids as unknown[]).map(Number) : [], title: s(r.title), subtitle: s(r.subtitle),
  description: s(r.description), imageUrl: sn(r.image_url), linkUrl: sn(r.link_url), withdrawn: r.withdrawn === true,
});
const fromNominee = (x: Partial<Nominee>): Row => strip({
  category_id: x.categoryId, position: x.position, kind: x.kind, member_ids: x.memberIds, title: x.title, subtitle: x.subtitle,
  description: x.description, image_url: x.imageUrl, link_url: x.linkUrl, withdrawn: x.withdrawn,
});
const toVoter = (r: Row): Voter => ({
  id: n(r.id), editionId: n(r.edition_id), memberId: r.member_id == null ? null : n(r.member_id), label: s(r.label), codeHash: s(r.code_hash),
  codeHint: s(r.code_hint), answered: n(r.answered ?? 0), createdAt: s(r.created_at), revokedAt: sn(r.revoked_at), firstVoteAt: sn(r.first_vote_at),
});
const toResult = (r: Row): ResultRow => ({
  categoryId: n(r.category_id), winnerKeys: (r.winner_keys as string[]) ?? [], validatedAt: s(r.validated_at), tallyDigest: s(r.tally_digest),
  tieNote: sn(r.tie_note), palmaresTitle: sn(r.palmares_title), mention: sn(r.mention), message: sn(r.message), showPercent: r.show_percent === true,
  publishedPct: r.published_pct == null ? null : n(r.published_pct), publishedAt: sn(r.published_at), palmaresSynced: ((r.palmares_synced as unknown[]) ?? []).map(Number),
  podiumKeys: Array.isArray(r.podium_keys) ? (r.podium_keys as unknown[]).map(String) : [],
  workMeta: r.work_meta && typeof r.work_meta === "object" && !Array.isArray(r.work_meta) ? (r.work_meta as Record<string, WorkWinnerMeta>) : undefined,
});
const fromResult = (x: Partial<ResultRow>): Row => strip({
  category_id: x.categoryId, winner_keys: x.winnerKeys, validated_at: x.validatedAt, tally_digest: x.tallyDigest, tie_note: x.tieNote,
  palmares_title: x.palmaresTitle, mention: x.mention, message: x.message, show_percent: x.showPercent, published_pct: x.publishedPct,
  published_at: x.publishedAt, palmares_synced: x.palmaresSynced, podium_keys: x.podiumKeys, work_meta: x.workMeta,
});
function strip(o: Row): Row { return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)); }

const missing = (e: { code?: string; message?: string } | null) => !!e && (e.code === "42P01" || e.code === "PGRST205" || /awards_/.test(e.message ?? "") && /exist|schema cache/i.test(e.message ?? ""));

// ── Supabase ─────────────────────────────────────────────────────────────────
class SupabaseStore implements AwardsStore {
  demo = false;
  private db() {
    const db = getServiceClient();
    if (!db) throw new Error("Base non configurée sur le serveur (SUPABASE_SERVICE_ROLE_KEY)");
    return db;
  }
  private ok<T>(r: { data: T | null; error: { code?: string; message?: string } | null }): T {
    if (r.error) throw new Error(missing(r.error) ? "Les tables des Awards n'existent pas encore (migration 2026-12-08_awards.sql à lancer)." : r.error.message ?? "Erreur");
    return r.data as T;
  }
  async available() {
    const db = getServiceClient();
    if (!db) return false;
    const { error } = await db.from("awards_editions").select("id").limit(1);
    return !error;
  }
  async editions() { return (this.ok(await this.db().from("awards_editions").select("*").order("year", { ascending: false })) as Row[]).map(toEdition); }
  async saveEdition(e: Partial<Edition> & { id?: number }) {
    const row = { ...fromEdition(e), updated_at: new Date().toISOString() };
    const q = e.id ? this.db().from("awards_editions").update(row).eq("id", e.id) : this.db().from("awards_editions").insert(row);
    return toEdition((this.ok(await q.select("*")) as Row[])[0]);
  }
  async categories(editionId: number) { return (this.ok(await this.db().from("awards_categories").select("*").eq("edition_id", editionId).order("position").order("id")) as Row[]).map(toCategory); }
  async saveCategory(c: Partial<Category> & { id?: number; editionId: number }) {
    const row = { ...fromCategory(c), updated_at: new Date().toISOString() };
    const q = c.id ? this.db().from("awards_categories").update(row).eq("id", c.id).eq("edition_id", c.editionId) : this.db().from("awards_categories").insert(row);
    const rows = this.ok(await q.select("*")) as Row[];
    if (!rows.length) throw new Error("Catégorie inconnue.");
    return toCategory(rows[0]);
  }
  async deleteCategory(id: number) { this.ok(await this.db().from("awards_categories").delete().eq("id", id)); }
  async nominees(categoryIds: number[]) {
    if (!categoryIds.length) return [];
    return (this.ok(await this.db().from("awards_nominees").select("*").in("category_id", categoryIds).order("position").order("id")) as Row[]).map(toNominee);
  }
  async saveNominee(x: Partial<Nominee> & { id?: number; categoryId: number }) {
    const row = { ...fromNominee(x), updated_at: new Date().toISOString() };
    const q = x.id ? this.db().from("awards_nominees").update(row).eq("id", x.id).eq("category_id", x.categoryId) : this.db().from("awards_nominees").insert(row);
    const rows = this.ok(await q.select("*")) as Row[];
    if (!rows.length) throw new Error("Nommé inconnu.");
    return toNominee(rows[0]);
  }
  async saveNominees(items: (Partial<Nominee> & { categoryId: number })[]) {
    if (!items.length) return [];
    const now = new Date().toISOString();
    const rows = items.map(item => ({
      ...fromNominee(item),
      updated_at: now
    }));
    const result = await this.db()
      .from("awards_nominees")
      .insert(rows)
      .select("*");
    return (this.ok(result) as Row[]).map(toNominee);
  }
  async deleteNominee(id: number) { this.ok(await this.db().from("awards_nominees").delete().eq("id", id)); }
  async voters(editionId: number) { return (this.ok(await this.db().from("awards_voters").select("*").eq("edition_id", editionId).order("id")) as Row[]).map(toVoter); }
  async voterByHash(editionId: number, codeHash: string) {
    const rows = this.ok(await this.db().from("awards_voters").select("*").eq("edition_id", editionId).eq("code_hash", codeHash).limit(1)) as Row[];
    return rows[0] ? toVoter(rows[0]) : null;
  }
  async voterById(id: number) {
    const rows = this.ok(await this.db().from("awards_voters").select("*").eq("id", id).limit(1)) as Row[];
    return rows[0] ? toVoter(rows[0]) : null;
  }
  async addVoter(v: Omit<Voter, "id" | "answered" | "createdAt" | "revokedAt" | "firstVoteAt">) {
    const r = await this.db().from("awards_voters").insert({ edition_id: v.editionId, member_id: v.memberId, label: v.label, code_hash: v.codeHash, code_hint: v.codeHint }).select("*");
    if (r.error && /awards_voters_member_idx|duplicate/.test(r.error.message ?? "")) throw new Error("Ce membre a déjà un accès actif : révoque-le avant d'en créer un autre.");
    return toVoter((this.ok(r) as Row[])[0]);
  }
  async revokeVoter(id: number) { this.ok(await this.db().from("awards_voters").update({ revoked_at: new Date().toISOString() }).eq("id", id).is("revoked_at", null)); }
  async cast(editionId: number, codeHash: string, ballotKey: string, answers: Record<number, Answer | null>) {
    const { data, error } = await this.db().rpc("awards_cast_ballot", { p_edition: editionId, p_code_hash: codeHash, p_ballot_key: ballotKey, p_answers: answers });
    if (error) {
      const m = /AW_(CLOSED|VOTER|CATEGORY|LOCKED|INPUT)(?::(\d+))?/.exec(error.message ?? "");
      if (!m) throw new CastFailure(missing(error) ? "unavailable" : "input");
      throw new CastFailure(m[1].toLowerCase() as CastError, m[2] ? Number(m[2]) : null);
    }
    return data as { added: number; changed: number };
  }
  async ballotAnswers(ballotKey: string) {
    const rows = this.ok(await this.db().from("awards_answers").select("category_id, payload").eq("ballot_key", ballotKey)) as Row[];
    return Object.fromEntries(rows.map((r) => [n(r.category_id), r.payload as Answer]));
  }
  async categoryAnswers(categoryId: number) {
    const out: Answer[] = [];
    for (let from = 0; ; from += 1000) {
      const rows = this.ok(await this.db().from("awards_answers").select("payload").eq("category_id", categoryId).range(from, from + 999)) as Row[];
      out.push(...rows.map((r) => r.payload as Answer));
      if (rows.length < 1000) return out;
    }
  }
  async ballotCount(editionId: number) {
    const { count, error } = await this.db().from("awards_ballots").select("ballot_key", { count: "exact", head: true }).eq("edition_id", editionId);
    if (error) throw new Error(error.message);
    return count ?? 0;
  }
  async results(categoryIds: number[]) {
    if (!categoryIds.length) return [];
    return (this.ok(await this.db().from("awards_results").select("*").in("category_id", categoryIds)) as Row[]).map(toResult);
  }
  async saveResult(x: Partial<ResultRow> & { categoryId: number }) {
    // Interdit la perte de métadonnées des résultats dynamiques.
    if (x.workMeta && Object.keys(x.workMeta).length) {
      const { error } = await this.db()
        .from("awards_results")
        .select("work_meta")
        .limit(0);
      if (error) {
        throw new Error("Migration work_meta requise avant de valider ce résultat.");
      }
    }

    const up = (row: Row) => this.db().from("awards_results").upsert(row, { onConflict: "category_id" }).select("*");
    let res = await up(fromResult(x));
    // Colonne podium_keys ou work_meta absente : on enregistre sans bloquer.
    if (res.error && /podium_keys|work_meta/.test(res.error.message ?? "")) {
      const row = fromResult(x);
      if (/podium_keys/.test(res.error.message ?? "")) delete row.podium_keys;
      if (/work_meta/.test(res.error.message ?? "")) delete row.work_meta;
      res = await up(row);
    }
    return toResult((this.ok(res) as Row[])[0]);
  }
  async deleteResult(categoryId: number) { this.ok(await this.db().from("awards_results").delete().eq("category_id", categoryId)); }
  async audit(row: Omit<AuditRow, "id" | "at">) {
    // Le journal ne doit jamais bloquer l'action qu'il trace.
    await this.db().from("awards_audit").insert({ actor: row.actor, action: row.action, target: row.target, details: row.details }).then(() => undefined, () => undefined);
  }
  async auditLog(limit: number) {
    return (this.ok(await this.db().from("awards_audit").select("*").order("at", { ascending: false }).limit(limit)) as Row[])
      .map((r) => ({ id: n(r.id), at: s(r.at), actor: s(r.actor) as AuditRow["actor"], action: s(r.action), target: sn(r.target), details: (r.details as Record<string, unknown>) ?? {} }));
  }
}

// ── Mémoire (démonstration locale) ───────────────────────────────────────────
interface Mem { seq: number; editions: Edition[]; categories: Category[]; nominees: Nominee[]; voters: Voter[]; ballots: Map<string, number>; answers: Map<string, Map<number, Answer>>; results: ResultRow[]; audit: AuditRow[] }

class MemoryStore implements AwardsStore {
  demo = true;
  constructor(private m: Mem) {}
  private id() { return ++this.m.seq; }
  async available() { return true; }
  async editions() { return [...this.m.editions].sort((a, b) => b.year - a.year); }
  async saveEdition(e: Partial<Edition> & { id?: number }) {
    if (e.id) { const x = this.m.editions.find((y) => y.id === e.id); if (!x) throw new Error("Édition inconnue."); Object.assign(x, strip(e as Row)); return x; }
    const x: Edition = { id: this.id(), slug: "", year: 2026, title: "", tagline: "", intro: "", rules: "", status: "draft", ceremonyAt: null, nominationsAt: null, voteOpensAt: null, voteClosesAt: null, posterUrl: null, accent: "#d9b45a", romaji: "Hyōshō", ...(strip(e as Row) as Partial<Edition>) };
    if (this.m.editions.some((y) => y.slug === x.slug)) throw new Error("Une édition porte déjà cet identifiant.");
    this.m.editions.push(x); return x;
  }
  async categories(editionId: number) { return this.m.categories.filter((c) => c.editionId === editionId).sort((a, b) => a.position - b.position || a.id - b.id); }
  async saveCategory(c: Partial<Category> & { id?: number; editionId: number }) {
    if (c.id) { const x = this.m.categories.find((y) => y.id === c.id && y.editionId === c.editionId); if (!x) throw new Error("Catégorie inconnue."); Object.assign(x, strip(c as Row)); return x; }
    const x: Category = { id: this.id(), position: 0, slug: "", title: "", description: "", question: "", emblem: "etoile", mediaUrl: null, kind: "single", config: parseConfig(c.kind ?? "single", {}), status: "draft", opensAt: null, closesAt: null, ...(strip(c as Row) as Partial<Category>), editionId: c.editionId };
    if (this.m.categories.some((y) => y.editionId === x.editionId && y.slug === x.slug)) throw new Error("Une catégorie porte déjà cet identifiant.");
    this.m.categories.push(x); return x;
  }
  async deleteCategory(id: number) {
    this.m.categories = this.m.categories.filter((c) => c.id !== id);
    this.m.nominees = this.m.nominees.filter((x) => x.categoryId !== id);
    for (const a of this.m.answers.values()) a.delete(id);
    this.m.results = this.m.results.filter((r) => r.categoryId !== id);
  }
  async nominees(categoryIds: number[]) { return this.m.nominees.filter((x) => categoryIds.includes(x.categoryId)).sort((a, b) => a.position - b.position || a.id - b.id); }
  async saveNominee(x: Partial<Nominee> & { id?: number; categoryId: number }) {
    if (x.id) { const y = this.m.nominees.find((z) => z.id === x.id && z.categoryId === x.categoryId); if (!y) throw new Error("Nommé inconnu."); Object.assign(y, strip(x as Row)); return y; }
    const y: Nominee = { id: this.id(), position: 0, kind: "custom", memberIds: [], title: "", subtitle: "", description: "", imageUrl: null, linkUrl: null, withdrawn: false, ...(strip(x as Row) as Partial<Nominee>), categoryId: x.categoryId };
    this.m.nominees.push(y); return y;
  }
  async saveNominees(items: (Partial<Nominee> & { categoryId: number })[]) {
    return Promise.all(items.map(item => this.saveNominee(item)));
  }
  async deleteNominee(id: number) { this.m.nominees = this.m.nominees.filter((x) => x.id !== id); }
  async voters(editionId: number) { return this.m.voters.filter((v) => v.editionId === editionId); }
  async voterByHash(editionId: number, codeHash: string) { return this.m.voters.find((v) => v.editionId === editionId && v.codeHash === codeHash) ?? null; }
  async voterById(id: number) { return this.m.voters.find((v) => v.id === id) ?? null; }
  async addVoter(v: Omit<Voter, "id" | "answered" | "createdAt" | "revokedAt" | "firstVoteAt">) {
    if (v.memberId != null && this.m.voters.some((x) => x.editionId === v.editionId && x.memberId === v.memberId && !x.revokedAt)) throw new Error("Ce membre a déjà un accès actif : révoque-le avant d'en créer un autre.");
    const x: Voter = { ...v, id: this.id(), answered: 0, createdAt: new Date().toISOString(), revokedAt: null, firstVoteAt: null };
    this.m.voters.push(x); return x;
  }
  async revokeVoter(id: number) { const v = this.m.voters.find((x) => x.id === id); if (v && !v.revokedAt) v.revokedAt = new Date().toISOString(); }
  /** Mêmes contrôles que la fonction SQL awards_cast_ballot. */
  async cast(editionId: number, codeHash: string, key: string, answers: Record<number, Answer | null>) {
    const now = Date.now();
    const e = this.m.editions.find((x) => x.id === editionId);
    const t = (v: string | null) => (v ? Date.parse(v) : NaN);
    if (!e || e.status !== "voting" || t(e.voteOpensAt) > now || t(e.voteClosesAt) <= now) throw new CastFailure("closed");
    const v = this.m.voters.find((x) => x.editionId === editionId && x.codeHash === codeHash);
    if (!v || v.revokedAt) throw new CastFailure("voter");
    // Tout est vérifié avant d'écrire : un refus n'enregistre rien (comme la transaction SQL).
    const mine = new Map(this.m.answers.get(key) ?? []);
    let added = 0, changed = 0;
    for (const [k, a] of Object.entries(answers)) {
      const c = this.m.categories.find((x) => x.id === Number(k) && x.editionId === editionId);
      if (!c || c.status !== "open" || t(c.opensAt) > now || t(c.closesAt) <= now) throw new CastFailure("category", Number(k));
      if (mine.has(c.id)) {
        if (!c.config.allowChange) throw new CastFailure("locked", c.id);
        if (a) mine.set(c.id, a); else mine.delete(c.id);
        changed++;
      } else if (a) { mine.set(c.id, a); added++; }
    }
    this.m.ballots.set(key, editionId);
    this.m.answers.set(key, mine);
    v.answered = mine.size;
    if (added && !v.firstVoteAt) v.firstVoteAt = new Date().toISOString();
    return { added, changed };
  }
  async ballotAnswers(key: string) { return Object.fromEntries(this.m.answers.get(key) ?? []); }
  async categoryAnswers(categoryId: number) { return [...this.m.answers.values()].map((a) => a.get(categoryId)).filter((a): a is Answer => !!a); }
  async ballotCount(editionId: number) { return [...this.m.ballots.entries()].filter(([k, e]) => e === editionId && (this.m.answers.get(k)?.size ?? 0) > 0).length; }
  async results(categoryIds: number[]) { return this.m.results.filter((r) => categoryIds.includes(r.categoryId)); }
  async saveResult(x: Partial<ResultRow> & { categoryId: number }) {
    let r = this.m.results.find((y) => y.categoryId === x.categoryId);
    if (!r) { r = { categoryId: x.categoryId, winnerKeys: [], validatedAt: new Date().toISOString(), tallyDigest: "", tieNote: null, palmaresTitle: null, mention: null, message: null, showPercent: false, publishedPct: null, publishedAt: null, palmaresSynced: [], podiumKeys: [] }; this.m.results.push(r); }
    Object.assign(r, strip(x as Row)); return r;
  }
  async deleteResult(categoryId: number) { this.m.results = this.m.results.filter((r) => r.categoryId !== categoryId); }
  async audit(row: Omit<AuditRow, "id" | "at">) { this.m.audit.unshift({ ...row, id: this.id(), at: new Date().toISOString() }); }
  async auditLog(limit: number) { return this.m.audit.slice(0, limit); }
}

/** Démonstration autorisée seulement hors production, sur demande explicite. */
export const demoEnabled = () => process.env.NODE_ENV !== "production" && process.env.AWARDS_DEMO === "1";

const g = globalThis as unknown as { __awardsMem?: Mem };
export function emptyMem(): Mem { return { seq: 0, editions: [], categories: [], nominees: [], voters: [], ballots: new Map(), answers: new Map(), results: [], audit: [] }; }
export function memoryStore(m: Mem = (g.__awardsMem ??= emptyMem())): AwardsStore { return new MemoryStore(m); }
/** Démonstration : repart d'un état vide (jamais disponible en production). */
export function resetDemoMemory(): AwardsStore {
  if (!demoEnabled()) throw new Error("Démonstration désactivée.");
  g.__awardsMem = emptyMem();
  return memoryStore(g.__awardsMem);
}

let supa: SupabaseStore | null = null;
export function awardsStore(): AwardsStore {
  if (demoEnabled()) return memoryStore();
  return (supa ??= new SupabaseStore());
}
