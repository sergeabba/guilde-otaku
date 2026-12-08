// Guilde Otaku Awards : secrets du scrutin. Module serveur uniquement.
//
// Codes de vote : un code personnel par votant, généré par l'admin et montré UNE fois.
// La base n'en garde que deux empreintes HMAC de domaines différents :
//   - code_hash  (table des votants)  : HMAC(pepper, "voter|<édition>|<code>")
//   - ballot_key (table des bulletins) : HMAC(pepper, "ballot|<édition>|<code>")
// Sans le code, on ne peut pas relier un votant à son bulletin. Le « pepper » vit dans la
// variable d'environnement AWARDS_CODE_PEPPER, jamais en base ni dans le code.
//
// Accès propriétaire : une session admin ne suffit pas pour voir les résultats. Il faut en
// plus la phrase secrète AWARDS_OWNER_SECRET, connue du seul propriétaire, qui ouvre une
// session propriétaire courte (2 h) dans un cookie HttpOnly distinct.
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

if (typeof window !== "undefined") throw new Error("Les secrets des Awards sont réservés au serveur.");

export const OWNER_COOKIE = "guilde_awards_owner";
export const VOTER_COOKIE = "guilde_awards_voter";
export const OWNER_MAX_AGE = 2 * 60 * 60;
export const VOTER_MAX_AGE = 30 * 24 * 60 * 60;
export const PEPPER_MIN = 32;
export const OWNER_SECRET_MIN = 20;

/** Problème de configuration du vote (nom de variable et règle, jamais la valeur). */
export function votingConfigIssue(): string | null {
  const p = process.env.AWARDS_CODE_PEPPER;
  if (!p) return "la variable AWARDS_CODE_PEPPER est absente : les codes de vote sont désactivés";
  if (p.length < PEPPER_MIN) return `AWARDS_CODE_PEPPER doit compter au moins ${PEPPER_MIN} caractères`;
  return null;
}

export function ownerConfigIssue(): string | null {
  const s = process.env.AWARDS_OWNER_SECRET;
  if (!s) return "la variable AWARDS_OWNER_SECRET est absente : les résultats sont inaccessibles";
  if (s.length < OWNER_SECRET_MIN) return `AWARDS_OWNER_SECRET doit compter au moins ${OWNER_SECRET_MIN} caractères`;
  if (s === process.env.ADMIN_PASSWORD) return "AWARDS_OWNER_SECRET doit être différente du mot de passe admin";
  return null;
}

const pepper = () => {
  if (votingConfigIssue()) throw new Error("Codes de vote non configurés.");
  return process.env.AWARDS_CODE_PEPPER!;
};
const hmac = (key: string | Buffer, msg: string) => createHmac("sha256", key).update(msg).digest("hex");

// Alphabet sans caractères ambigus (pas de 0/O, 1/I/L) : un code se dicte et se recopie.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_RE = /^GO-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/;

/** Nouveau code : 12 caractères tirés au hasard (≈ 59 bits), au format GO-XXXX-XXXX-XXXX. */
export function newCode(): string {
  const c = Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `GO-${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
}

/** Normalise une saisie (minuscules, espaces, tirets oubliés). null si ce n'est pas un code. */
export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 40) return null;
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^GO/, "");
  if (s.length !== 12 || /[01IOL]/.test(s)) return null;
  const code = `GO-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
  return CODE_RE.test(code) ? code : null;
}

export const codeHint = (code: string) => code.slice(-4);
export const codeHash = (editionId: number, code: string) => hmac(pepper(), `voter|${editionId}|${code}`);
export const ballotKey = (editionId: number, code: string) => hmac(pepper(), `ballot|${editionId}|${code}`);

/** Empreinte d'un décompte, gardée à la validation : prouve qu'il n'a pas changé ensuite. */
export const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

// ── Sessions signées (propriétaire, votant) ───────────────────────────────────
function sessionKey(domain: string, secret: string): Buffer {
  return createHash("sha256").update(`guilde-awards-${domain}-v1:`).update(secret).digest();
}
function sign(payload: string, key: Buffer) { return createHmac("sha256", key).update(payload).digest("base64url"); }
function check(token: string | undefined, key: Buffer, re: RegExp, now: number): RegExpExecArray | null {
  if (!token || token.length > 400) return null;
  const m = re.exec(token);
  if (!m) return null;
  const exp = parseInt(m[1], 36);
  if (!Number.isSafeInteger(exp) || exp <= Math.floor(now / 1000)) return null;
  const payload = token.slice(0, token.lastIndexOf("."));
  const a = Buffer.from(token.slice(token.lastIndexOf(".") + 1), "base64url");
  const b = Buffer.from(sign(payload, key), "base64url");
  return a.length === b.length && timingSafeEqual(a, b) ? m : null;
}

export function checkOwnerSecret(candidate: unknown): boolean {
  if (ownerConfigIssue() || typeof candidate !== "string" || candidate.length > 400) return false;
  const a = createHash("sha256").update(process.env.AWARDS_OWNER_SECRET!).digest();
  const b = createHash("sha256").update(candidate).digest();
  return timingSafeEqual(a, b);
}

export function createOwnerSession(now = Date.now()): string | null {
  if (ownerConfigIssue()) return null;
  const key = sessionKey("owner", process.env.AWARDS_OWNER_SECRET!);
  const payload = `o1.${(Math.floor(now / 1000) + OWNER_MAX_AGE).toString(36)}.${randomBytes(18).toString("base64url")}`;
  return `${payload}.${sign(payload, key)}`;
}

export function verifyOwnerSession(token: string | undefined, now = Date.now()): boolean {
  if (ownerConfigIssue()) return false;
  const key = sessionKey("owner", process.env.AWARDS_OWNER_SECRET!);
  const m = check(token, key, /^o1\.([0-9a-z]+)\.([A-Za-z0-9_-]{24})\.([A-Za-z0-9_-]{43})$/, now);
  return !!m && parseInt(m[1], 36) <= Math.floor(now / 1000) + OWNER_MAX_AGE;
}

/**
 * Session du votant : garde dans son navigateur (cookie HttpOnly signé) l'édition, son
 * identifiant de votant et la clé de son bulletin, pour qu'il n'ait pas à ressaisir son code.
 * Ce lien n'existe que dans son navigateur ; la base, elle, ne le contient pas.
 */
export interface VoterSession { editionId: number; voterId: number; codeHash: string; ballotKey: string }

export function createVoterSession(s: VoterSession, now = Date.now()): string {
  const key = sessionKey("voter", pepper());
  const payload = `v1.${(Math.floor(now / 1000) + VOTER_MAX_AGE).toString(36)}.${s.editionId}.${s.voterId}.${s.codeHash}.${s.ballotKey}`;
  return `${payload}.${sign(payload, key)}`;
}

export function readVoterSession(token: string | undefined, now = Date.now()): VoterSession | null {
  if (votingConfigIssue()) return null;
  const key = sessionKey("voter", pepper());
  const m = check(token, key, /^v1\.([0-9a-z]+)\.(\d{1,18})\.(\d{1,18})\.([0-9a-f]{64})\.([0-9a-f]{64})\.([A-Za-z0-9_-]{43})$/, now);
  return m ? { editionId: Number(m[2]), voterId: Number(m[3]), codeHash: m[4], ballotKey: m[5] } : null;
}
