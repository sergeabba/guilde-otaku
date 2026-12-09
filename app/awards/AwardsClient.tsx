"use client";
// Guilde Otaku Awards : page publique, dans la DA du site (encre, traits francs, ombres dures,
// accent de l'édition). Programme, catégories et nommés, vote par code, lauréats publiés,
// affiches et Hall of Fame tiré des fiches.
import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import GuildeHeader from "../components/GuildeHeader";
import RomajiLabel from "../components/RomajiLabel";
import { setFace, useFace } from "./face";
import { hallYears, type HallEntry } from "../../lib/awards/hall";
import type { PublicAwards, PublicCategory } from "../../lib/awards/public";
import { Emblem, FaceImg, NomineeArt, NOMINEE_KIND_LABEL, Trophy, dateDay, dateTime, type FaceData } from "./parts";
import VoteDesk from "./VoteDesk";
import { joinNames } from "../../lib/awards/engine";
import "./awards.css";

export type HallFace = FaceData & { rank: string };

const PHASE_LABEL: Record<string, string> = {
  soon: "Bientôt", nominations: "Nominations annoncées", voting: "Scrutin ouvert", paused: "Scrutin suspendu",
  closed: "Scrutin clos", results: "Palmarès dévoilé", archived: "Édition archivée",
};

function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const tick = () => setNow(Date.now()); const first = setTimeout(tick, 0); const t = setInterval(tick, 1000); return () => { clearTimeout(first); clearInterval(t); }; }, []);
  return now;
}

function Countdown({ target, label }: { target: string; label: string }) {
  const now = useNow();
  const ms = now == null ? null : Date.parse(target) - now;
  if (ms != null && ms <= 0) return null;
  const parts = ms == null ? null : [Math.floor(ms / 86_400_000), Math.floor(ms / 3_600_000) % 24, Math.floor(ms / 60_000) % 60, Math.floor(ms / 1000) % 60];
  return (
    <div className="aw-count" role="timer" aria-label={`${label} : ${dateTime(target)}`}>
      <p className="aw-kicker">{label}</p>
      <div aria-hidden="true">
        {["jours", "heures", "min", "s"].map((u, i) => (
          <span key={u}><b>{parts ? String(parts[i]).padStart(2, "0") : "--"}</b><i>{u}</i></span>
        ))}
      </div>
    </div>
  );
}

export default function AwardsClient({ data, hall, faces: hallFaces }: { data: PublicAwards; hall: HallEntry[]; faces: HallFace[] }) {
  const face = useFace();
  const e = data.edition;
  const faces = useMemo(() => {
    const m = new Map<number, FaceData>();
    for (const f of hallFaces) m.set(f.id, f);
    for (const f of data.members) m.set(f.id, f);
    return m;
  }, [hallFaces, data.members]);
  const cats = data.categories;
  const anyOpen = cats.some((c) => c.open);
  const winners = cats.filter((c) => c.winner);

  const next = !e ? null
    : e.phase === "soon" ? (e.nominationsAt ? { at: e.nominationsAt, label: "Annonce des nominations dans" } : e.voteOpensAt ? { at: e.voteOpensAt, label: "Ouverture du scrutin dans" } : null)
    : e.phase === "nominations" ? (e.voteOpensAt ? { at: e.voteOpensAt, label: "Ouverture du scrutin dans" } : null)
    : e.phase === "voting" ? (e.voteClosesAt ? { at: e.voteClosesAt, label: "Clôture du scrutin dans" } : null)
    : e.phase === "closed" || e.phase === "paused" ? (e.ceremonyAt ? { at: e.ceremonyAt, label: "Cérémonie dans" } : null)
    : null;

  const steps = e ? [
    { k: "nominations", label: "Nominations", at: e.nominationsAt },
    { k: "voting", label: "Ouverture du scrutin", at: e.voteOpensAt },
    { k: "closed", label: "Clôture", at: e.voteClosesAt },
    { k: "results", label: "Cérémonie", at: e.ceremonyAt },
  ].filter((s) => s.at) : [];
  const order = ["soon", "nominations", "voting", "paused", "closed", "results", "archived"];
  const reached = (k: string) => !!e && order.indexOf(e.phase) >= order.indexOf(k);

  return (
    <div className="gk-page tone-dark aw-page" style={e?.accent ? ({ "--aw-gold": e.accent } as CSSProperties) : undefined}>
      <GuildeHeader activePage="awards" accentColor={e?.accent ?? "#c9a84c"} tone="dark" />
      <main id="contenu">
        {data.demo && <p className="aw-demo" role="note">Démonstration locale : données fictives, jamais publiées.</p>}

        <section className="aw-stage" aria-labelledby="aw-title">
          <div className="aw-stage-light" aria-hidden="true" />
          <div className="aw-stage-inner">
            <div className="aw-stage-copy">
              <RomajiLabel romaji={e?.romaji || "Hyōshō"} fr="Distinction" className="aw-romaji" />
              <h1 id="aw-title" className="aw-title">
                <span>{e?.title || "Guilde Otaku Awards"}</span>
                {e && <em>{e.year}</em>}
              </h1>
              <p className="aw-tagline">{e?.tagline || "La cérémonie de la Guilde. Les catégories seront annoncées par l'organisation."}</p>
              {e && (
                <dl className="aw-facts">
                  <div><dt>Statut</dt><dd>{PHASE_LABEL[e.phase]}</dd></div>
                  {e.ceremonyAt && <div><dt>Cérémonie</dt><dd>{dateTime(e.ceremonyAt)}</dd></div>}
                  {cats.length > 0 && <div><dt>Catégories</dt><dd>{cats.length}</dd></div>}
                </dl>
              )}
              <div className="aw-cta">
                {e && anyOpen && <a className="aw-btn aw-btn-gold" href="#voter">Voter</a>}
                {cats.length > 0 && <a className="aw-btn aw-btn-ghost" href="#categories">Les catégories</a>}
                <a className="aw-btn aw-btn-ghost" href="#hall">Hall of Fame</a>
              </div>
              {next && <Countdown target={next.at} label={next.label} />}
            </div>
            <figure className="aw-stage-art">
              {e?.posterUrl ? <img src={e.posterUrl} alt={`Affiche de l'édition ${e.year}`} /> : <Trophy title="Trophée des Guilde Otaku Awards" />}
            </figure>
          </div>
        </section>

        {e && (e.intro || steps.length > 0) && (
          <section className="aw-band aw-program" aria-labelledby="aw-prog">
            <div className="aw-wrap">
              <h2 id="aw-prog" className="aw-h2">Programme</h2>
              {e.intro && <p className="aw-lede">{e.intro}</p>}
              {steps.length > 0 && (
                <ol className="aw-timeline">
                  {steps.map((s) => <li key={s.k} data-done={reached(s.k) || undefined}><b>{s.label}</b><span>{dateDay(s.at)}</span></li>)}
                </ol>
              )}
            </div>
          </section>
        )}

        {winners.length > 0 && (
          <section className="aw-band aw-laureates" aria-labelledby="aw-win">
            <div className="aw-wrap">
              <h2 id="aw-win" className="aw-h2">Lauréats {e?.year}</h2>
              <div className="aw-win-grid">
                {winners.map((c) => <Winner key={c.id} c={c} faces={faces} face={face} ed={e?.slug ?? ""} />)}
              </div>
            </div>
          </section>
        )}

        <section className="aw-band" id="categories" aria-labelledby="aw-cats">
          <div className="aw-wrap">
            <div className="aw-band-head">
              <h2 id="aw-cats" className="aw-h2">Catégories</h2>
              {cats.some((c) => c.nominees?.some((n) => n.memberIds.length)) && (
                <div className="gk-switch aw-switch" role="group" aria-label="Portraits">
                  <button type="button" aria-pressed={face === "anime"} onClick={() => setFace("anime")}>Anime</button>
                  <button type="button" aria-pressed={face === "real"} onClick={() => setFace("real")}>Réel</button>
                </div>
              )}
            </div>
            {cats.length === 0 ? (
              <div className="aw-waiting">
                <Trophy />
                <p className="aw-kicker">En coulisses</p>
                <h3>Les catégories ne sont pas encore annoncées.</h3>
                <p className="aw-small">L&apos;organisation les dévoilera ici, avec leurs règles et, le moment venu, leurs nommés. Aucune catégorie n&apos;est publiée sans validation.</p>
              </div>
            ) : (
              <>
                <nav className="aw-index" aria-label="Accès aux catégories">
                  {cats.map((c, i) => <a key={c.id} href={`#cat-${c.slug}`}><i>{String(i + 1).padStart(2, "0")}</i>{c.title}</a>)}
                </nav>
                {cats.map((c, i) => <CategoryPlate key={c.id} c={c} i={i} faces={faces} face={face} ed={e?.slug ?? ""} />)}
              </>
            )}
          </div>
        </section>

        {e && anyOpen && (
          <section className="aw-band aw-vote" id="voter" aria-labelledby="aw-vote">
            <div className="aw-wrap">
              <h2 id="aw-vote" className="aw-h2">Voter</h2>
              <VoteDesk edition={e.slug} categories={cats} faces={faces} face={face} />
            </div>
          </section>
        )}

        {e?.rules && (
          <section className="aw-band" aria-labelledby="aw-rules">
            <div className="aw-wrap aw-rules">
              <h2 id="aw-rules" className="aw-h2">Règlement</h2>
              <div>{e.rules.split(/\n+/).map((l, i) => <p key={i}>{l}</p>)}</div>
              <p className="aw-small">Les résultats restent confidentiels jusqu&apos;à la cérémonie : aucun décompte, pourcentage ou classement provisoire n&apos;est publié.</p>
            </div>
          </section>
        )}

        <HallOfFame entries={hall} faces={faces} face={face} />

        {data.archives.length > 0 && (
          <nav className="aw-band aw-archives" aria-label="Autres éditions">
            <div className="aw-wrap">
              <h2 className="aw-h2">Éditions</h2>
              <ul>{data.archives.map((a) => <li key={a.slug}><Link href={`/awards?edition=${a.slug}`}>{a.title} {a.year}</Link></li>)}</ul>
            </div>
          </nav>
        )}
      </main>
    </div>
  );
}

function CategoryPlate({ c, i, faces, face, ed }: { c: PublicCategory; i: number; faces: Map<number, FaceData>; face: ReturnType<typeof useFace>; ed: string }) {
  const status = c.winner ? "Lauréat dévoilé" : c.open ? "Vote ouvert" : c.status === "closed" ? "Vote clos" : c.nominees ? "Nominations" : "Annoncée";
  const many = (c.nominees?.length ?? 0) > 6;
  return (
    <article className="aw-cat" id={`cat-${c.slug}`} aria-labelledby={`cat-${c.slug}-t`}>
      <header className="aw-cat-head">
        <span className="aw-cat-no" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
        <Emblem name={c.emblem} />
        <div>
          <p className="aw-kicker">{status}</p>
          <h3 id={`cat-${c.slug}-t`}>{c.title}</h3>
          {c.question && <p className="aw-q-text">{c.question}</p>}
        </div>
      </header>
      {c.description && <p className="aw-cat-desc">{c.description}</p>}
      {c.mediaUrl && /\.(mp4|webm)(\?|$)/i.test(c.mediaUrl) ? <video className="aw-cat-media" src={c.mediaUrl} controls preload="none" playsInline /> : c.mediaUrl ? <img className="aw-cat-media" src={c.mediaUrl} alt="" loading="lazy" /> : null}
      {c.nominees === null ? (
        <p className="aw-small aw-cat-soon">Les nommés seront annoncés à l&apos;ouverture des nominations.</p>
      ) : c.nominees.length === 0 ? (
        c.kind === "yesno" || c.kind === "choices" || c.kind === "free"
          ? <p className="aw-small aw-cat-soon">{c.kind === "choices" ? `Options : ${c.rules.choices.map((x) => x.label).join(", ")}.` : c.kind === "yesno" ? "Question à répondre par oui ou par non." : "Question à réponse libre (jamais publiée)."}</p>
          : <p className="aw-small aw-cat-soon">Nommés à venir.</p>
      ) : (
        <ul className={`aw-noms${many ? " is-many" : ""}`}>
          {c.nominees.map((n) => {
            const won = c.winner?.nomineeIds.includes(n.id);
            const link = n.memberIds.length === 1 ? `/membres/${n.memberIds[0]}` : n.linkUrl;
            const body = (
              <>
                <NomineeArt kind={n.kind} memberIds={n.memberIds} title={n.title} imageUrl={n.imageUrl} faces={faces} face={face} />
                <span className="aw-nom-kind">{NOMINEE_KIND_LABEL[n.kind]}</span>
                <b className="aw-nom-name">{n.title}</b>
                {n.subtitle && <span className="aw-nom-sub">{n.subtitle}</span>}
                {n.description && <span className="aw-nom-desc">{n.description}</span>}
              </>
            );
            return (
              <li key={n.id} className="aw-nom" data-won={won || undefined}>
                {won && <span className="aw-nom-crown">Lauréat</span>}
                {link ? (link.startsWith("/") ? <Link href={link}>{body}</Link> : <a href={link} target="_blank" rel="noopener noreferrer">{body}</a>) : <div>{body}</div>}
                <Posters q={`category=${c.id}&nominee=${n.id}`} ed={ed} face={face} label={`Affiche de ${n.title}`} />
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

/** Liens de téléchargement des affiches (publication, story, paysage), servies par le serveur. */
function Posters({ q, ed, face, label }: { q: string; ed: string; face: ReturnType<typeof useFace>; label: string }) {
  const base = `/api/awards/poster?${q}${ed ? `&edition=${encodeURIComponent(ed)}` : ""}${face === "real" ? "&face=real" : ""}&download=1`;
  return (
    <p className="aw-posters" aria-label={label}>
      <span>Affiche</span>
      <a href={`${base}&format=post`} download>Publication</a>
      <a href={`${base}&format=story`} download>Story</a>
      <a href={`${base}&format=wall`} download>Paysage</a>
    </p>
  );
}

function Winner({ c, faces, face, ed }: { c: PublicCategory; faces: Map<number, FaceData>; face: ReturnType<typeof useFace>; ed: string }) {
  const w = c.winner!;
  const ns = (c.nominees ?? []).filter((n) => w.nomineeIds.includes(n.id));
  const ids = [...new Set([...ns.flatMap((n) => n.memberIds), ...w.memberIds])];
  const name = ns.length ? joinNames(ns.map((n) => n.title)) : w.label ?? "";
  return (
    <article className="aw-win">
      <div className="aw-win-art">
        {ids.length ? (
          <span className={`aw-art aw-art-multi n${Math.min(4, ids.length)}`}>{ids.slice(0, 4).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />)}</span>
        ) : ns[0] ? <NomineeArt kind={ns[0].kind} memberIds={[]} title={ns[0].title} imageUrl={ns[0].imageUrl} faces={faces} face={face} /> : <span className="aw-art aw-art-type" aria-hidden="true"><i>{c.title}</i><b>{(name || "?").slice(0, 1)}</b></span>}
      </div>
      <p className="aw-kicker">{c.title}{w.exAequo ? " · ex aequo" : ""}</p>
      <h3>{name}</h3>
      {w.title && <p className="aw-win-title">{w.title}</p>}
      {w.mention && <p className="aw-small">{w.mention}</p>}
      {w.message && <blockquote>{w.message}</blockquote>}
      {w.pct != null && <p className="aw-small">{w.pct.toLocaleString("fr-FR")} % (publié par l&apos;organisation)</p>}
      {ids.length === 1 && <Link className="aw-link" href={`/membres/${ids[0]}`}>Voir la fiche</Link>}
      <Posters q={`category=${c.id}&winner=1`} ed={ed} face={face} label={`Affiche du lauréat ${c.title}`} />
    </article>
  );
}

const ROMAN: [string, number][] = [["M", 1000], ["CM", 900], ["D", 500], ["CD", 400], ["C", 100], ["XC", 90], ["L", 50], ["XL", 40], ["X", 10], ["IX", 9], ["V", 5], ["IV", 4], ["I", 1]];
function roman(n: number): string {
  let out = "";
  for (const [r, v] of ROMAN) while (n >= v) { out += r; n -= v; }
  return out;
}

function Names({ ids, faces }: { ids: number[]; faces: Map<number, FaceData> }) {
  return (
    <>
      {ids.map((id, i) => {
        const m = faces.get(id);
        return <span key={id}>{i > 0 && (i === ids.length - 1 ? " et " : ", ")}{m ? <Link href={`/membres/${id}`}>{m.name}</Link> : "Membre"}</span>;
      })}
    </>
  );
}

/**
 * Hall of Fame : la bibliothèque des légendes. Chaque année est un volume (le plus ancien est
 * le volume I) ; les distinctions sans année forment le hors-série. Vue « Collections » :
 * le palmarès complet de chaque lauréat. Tout vient des fiches, rien n'est ajouté.
 */
function HallOfFame({ entries, faces, face }: { entries: HallEntry[]; faces: Map<number, FaceData>; face: ReturnType<typeof useFace> }) {
  const years = useMemo(() => hallYears(entries), [entries]);
  const dated = years.filter((y): y is number => y !== null).sort((a, b) => a - b);
  const volKey = (y: number | null) => (y === null ? "hs" : String(y));
  const [view, setView] = useState<"volumes" | "collections">("volumes");
  const [vol, setVol] = useState<string>(volKey(years[0] ?? null));
  const current = entries.filter((e) => volKey(e.year) === vol);
  const curYear = vol === "hs" ? null : Number(vol);
  const volNo = curYear === null ? null : dated.indexOf(curYear) + 1;
  const byMember = useMemo(() => {
    const m = new Map<number, HallEntry[]>();
    for (const e of entries) for (const id of e.memberIds) m.set(id, [...(m.get(id) ?? []), e]);
    return m;
  }, [entries]);
  const people = useMemo(() => [...byMember.entries()]
    .map(([id, list]) => ({ id, m: faces.get(id), list }))
    .filter((p): p is { id: number; m: FaceData; list: HallEntry[] } => !!p.m)
    .sort((a, b) => b.list.length - a.list.length || a.m.name.localeCompare(b.m.name, "fr")), [byMember, faces]);

  return (
    <section className="aw-band aw-hall" id="hall" aria-labelledby="aw-hall">
      <div className="aw-wrap">
        <div className="aw-band-head">
          <div>
            <p className="aw-kicker">La bibliothèque des légendes</p>
            <h2 id="aw-hall" className="aw-h2">Hall of Fame</h2>
            <p className="aw-small">{entries.length} distinction{entries.length > 1 ? "s" : ""} inscrite{entries.length > 1 ? "s" : ""} sur les fiches de la Guilde, avec leurs intitulés d&apos;origine. Une distinction sans année va dans le hors-série.</p>
          </div>
          {entries.length > 0 && (
            <div className="gk-switch aw-switch" role="group" aria-label="Présentation du Hall of Fame">
              <button type="button" aria-pressed={view === "volumes"} onClick={() => setView("volumes")}>Volumes</button>
              <button type="button" aria-pressed={view === "collections"} onClick={() => setView("collections")}>Collections</button>
            </div>
          )}
        </div>
        {entries.length === 0 ? <p className="aw-small">Aucune distinction enregistrée pour le moment.</p> : view === "volumes" ? (
          <>
            <ul className="aw-shelf" aria-label="Volumes annuels">
              {years.map((y) => {
                const k = volKey(y);
                const n = entries.filter((e) => volKey(e.year) === k).length;
                const no = y === null ? null : dated.indexOf(y) + 1;
                return (
                  <li key={k}>
                    <button type="button" className="aw-spine" aria-pressed={vol === k} onClick={() => setVol(k)}>
                      <small>{no ? `Volume ${roman(no)}` : "Hors-série"}</small>
                      <b>{y ?? "HS"}</b>
                      <span>{n} distinction{n > 1 ? "s" : ""}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="aw-volume" aria-live="polite">
              <header className="aw-volume-head">
                <p className="aw-kicker">{volNo ? `Volume ${roman(volNo)}` : "Hors-série"}</p>
                <h3>{curYear ? `Les lauréats ${curYear}` : "Distinctions non datées"}</h3>
              </header>
              <ol className="aw-laurels">
                {current.map((h) => {
                  const others = [...new Map(h.memberIds.flatMap((id) => byMember.get(id) ?? []).filter((o) => o.key !== h.key).map((o) => [o.key, o])).values()]
                    .sort((a, b) => (b.year ?? -1) - (a.year ?? -1));
                  return (
                    <li key={h.key} className="aw-laurel">
                      <span className={`aw-art aw-art-multi n${Math.min(4, h.memberIds.length)}`}>
                        {h.memberIds.slice(0, 4).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />)}
                      </span>
                      <div className="aw-laurel-body">
                        <b className="aw-hall-title">{h.title}</b>
                        <span className="aw-hall-who"><Names ids={h.memberIds} faces={faces} /></span>
                        {h.description && <span className="aw-small">{h.description}</span>}
                        {others.length > 0 && (
                          <div className="aw-history">
                            <span>Distinctions historiques</span>
                            <ul>{others.slice(0, 4).map((o) => <li key={o.key}><i>{o.year ?? "HS"}</i>{o.title}</li>)}</ul>
                            {others.length > 4 && <small>et {others.length - 4} autre{others.length - 4 > 1 ? "s" : ""}</small>}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </>
        ) : (
          <ul className="aw-collections">
            {people.map(({ id, m, list }) => (
              <li key={id} className="aw-collection">
                <Link href={`/membres/${id}`} className="aw-collection-id">
                  <span className="aw-art"><FaceImg m={m} face={face} /></span>
                  <span><b>{m.name}</b><small>{list.length} distinction{list.length > 1 ? "s" : ""}</small></span>
                </Link>
                <ol>{list.map((e) => <li key={e.key}><i>{e.year ?? "HS"}</i>{e.title}</li>)}</ol>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
