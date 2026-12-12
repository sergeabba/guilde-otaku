// Source unique des archives officielles des Awards.
// - Par défaut : data/awards-archive.ts (fourni et confirmé par l'organisateur).
// - Après correction dans l'administration : la liste enregistrée dans site_settings
//   (clé « awards-archive »), qui remplace entièrement celle du code. Les deux ne sont
//   jamais fusionnées : il n'existe qu'une liste active à la fois.
// Le serveur charge la liste enregistrée (archive-server.ts), le navigateur la reçoit de
// /api/awards/archive (archive-client.ts). Tout le reste lit getArchive().
import { hasJapanese } from "../member-extras";
import { AWARDS_ARCHIVE, type ArchiveEntry, type ArchiveGroup, type ArchiveKind, type ArchiveLaureate, type ArchiveWork } from "../../data/awards-archive";

export const ARCHIVE_KEY = "awards-archive";
export const ARCHIVE_TAG = "awards-archive";
export const ARCHIVE_GROUPS: readonly ArchiveGroup[] = ["majeure", "communaute", "chaos", "relations", "culture", "hommage"];
export const ARCHIVE_KINDS: readonly ArchiveKind[] = ["individuel", "collectif", "co-laureats", "oeuvre", "moment", "hommage"];
export const WORK_TYPES: readonly ArchiveWork["type"][] = ["anime", "manga", "jeu", "personnage", "musique", "ost", "autre"];
export const ARCHIVE_MAX = 400;

let active: readonly ArchiveEntry[] = AWARDS_ARCHIVE;
let custom = false;
let readFailed = false;

/** Vrai si la dernière lecture de la liste enregistrée a échoué (la page doit le signaler). */
export function archiveReadFailed(): boolean { return readFailed; }
export function setArchiveReadFailed(v: boolean): void { readFailed = v; }

/** Liste active (enregistrée par l'admin, sinon celle du code). */
export function getArchive(): readonly ArchiveEntry[] { return active; }
/** Vrai si la liste active vient de l'administration. */
export function archiveIsCustom(): boolean { return custom; }
/** Remplace la liste active ; `null` revient à celle du code. */
export function setArchive(list: readonly ArchiveEntry[] | null): void {
  active = list ?? AWARDS_ARCHIVE;
  custom = !!list;
}

const CTRL = /[\u0000-\u001f\u007f]/g;

function text(v: unknown, max: number): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.replace(CTRL, " ").replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : undefined;
}

export interface ArchiveParse { entries: ArchiveEntry[]; errors: string[] }

/**
 * Valide une liste d'archives venue de l'administration. Toute erreur bloque l'enregistrement
 * (rien n'est corrigé en silence) ; le message nomme l'entrée fautive.
 */
export function parseArchive(raw: unknown): ArchiveParse {
  const errors: string[] = [];
  if (!Array.isArray(raw)) return { entries: [], errors: ["La liste des archives est attendue."] };
  if (raw.length > ARCHIVE_MAX) return { entries: [], errors: [`Au plus ${ARCHIVE_MAX} distinctions.`] };
  const ids = new Set<string>();
  const entries: ArchiveEntry[] = [];
  raw.forEach((r, i) => {
    const at = `Entrée ${i + 1}`;
    if (!r || typeof r !== "object") { errors.push(`${at} : format invalide.`); return; }
    const o = r as Record<string, unknown>;
    const id = text(o.id, 60);
    const category = text(o.category, 80);
    const year = typeof o.year === "number" && Number.isInteger(o.year) ? o.year : NaN;
    const label = category ? `${at} (${category})` : at;
    if (!id || !/^[a-z0-9-]{2,60}$/.test(id)) { errors.push(`${label} : identifiant invalide (minuscules, chiffres, tirets).`); return; }
    if (ids.has(id)) { errors.push(`${label} : identifiant « ${id} » en double.`); return; }
    ids.add(id);
    if (!category) { errors.push(`${label} : intitulé manquant.`); return; }
    if (!(year >= 2015 && year <= 2100)) { errors.push(`${label} : année invalide.`); return; }
    const group = ARCHIVE_GROUPS.find((g) => g === o.group);
    const kind = ARCHIVE_KINDS.find((k) => k === o.kind);
    if (!group) { errors.push(`${label} : famille inconnue.`); return; }
    if (!kind) { errors.push(`${label} : type inconnu.`); return; }

    const laureates: ArchiveLaureate[] = [];
    if (Array.isArray(o.laureates)) {
      for (const l of o.laureates.slice(0, 12)) {
        const lo = (l ?? {}) as Record<string, unknown>;
        const name = text(lo.name, 60);
        if (!name) continue;
        const lid = typeof lo.id === "number" && Number.isInteger(lo.id) && lo.id > 0 ? lo.id : undefined;
        laureates.push(lid ? { id: lid, name } : { name });
      }
    }
    const works: ArchiveWork[] = [];
    if (Array.isArray(o.works)) {
      for (const w of o.works.slice(0, 8)) {
        const wo = (w ?? {}) as Record<string, unknown>;
        const title = text(wo.title, 80);
        if (!title) continue;
        works.push({ title, type: WORK_TYPES.find((t) => t === wo.type) ?? "autre" });
      }
    }
    const moment = text(o.moment, 120);
    const note = text(o.note, 160);
    const aliases = Array.isArray(o.aliases) ? o.aliases.map((a) => text(a, 80)).filter((a): a is string => !!a).slice(0, 10) : [];

    if (kind === "oeuvre" && !works.length) { errors.push(`${label} : une distinction d'œuvre demande au moins une œuvre.`); return; }
    if (kind === "moment" && !moment) { errors.push(`${label} : le mot ou le moment récompensé manque.`); return; }
    if (!["oeuvre", "moment"].includes(kind) && !laureates.length) { errors.push(`${label} : au moins un lauréat.`); return; }
    if ((kind === "collectif" || kind === "co-laureats") && laureates.length < 2) { errors.push(`${label} : au moins deux lauréats pour ce type.`); return; }
    const shown = [category, moment, note, ...laureates.map((l) => l.name), ...works.map((w) => w.title)].join(" ");
    if (hasJapanese(shown)) { errors.push(`${label} : rōmaji uniquement, pas d'écriture japonaise.`); return; }

    const e: ArchiveEntry = { id, year, category, group, kind };
    if (laureates.length) e.laureates = laureates;
    if (works.length) e.works = works;
    if (moment) e.moment = moment;
    if (note) e.note = note;
    if (aliases.length) e.aliases = aliases;
    if (o.replacesUndated === true) e.replacesUndated = true;
    entries.push(e);
  });
  return { entries: errors.length ? [] : entries, errors };
}
