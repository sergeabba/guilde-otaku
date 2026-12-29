"use client";

import { lazy as lazyAwardsSection } from "react";
import DeferredAwardsSection from "./DeferredAwardsSection";

import CategoryShare from "./CategoryShare";
/* eslint-disable @next/next/no-img-element */
// Guilde Otaku Awards : page publique dans la DA du site (encre, traits francs, ombres dures),
// avec l'identité de l'édition (sceau, logotype, couleur). Étapes séparées : catégories annoncées,
// nominations, votes, clôture, révélation. Le vote n'apparaît que si le serveur dit qu'une
// catégorie est ouverte ; le serveur refuse de toute façon tout bulletin hors scrutin.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import GuildeHeader from "../components/GuildeHeader";
import { useFace } from "./face";
import FaceToggle from "../components/FaceToggle";
import type { HallEntry } from "../../lib/awards/hall";
import { lineageOf, titleHolder } from "../../lib/awards/lineage";
import { editionInk } from "../../lib/awards/seal";
import type { PublicAwards, PublicCategory } from "../../lib/awards/public";
import { Emblem, FaceImg, NomineeArt, NOMINEE_KIND_LABEL, PodiumList, dateDay, dateTime, type FaceData } from "./parts";
import { AwardsLogo, AwardsSeal } from "./identity";
const HallLibrary = lazyAwardsSection(() => import("./HallLibrary"));
const Palmares = lazyAwardsSection(() => import("./Palmares"));
import type { EditionShowcase } from "../../lib/awards/showcase";
import VoteDesk from "./VoteDesk";
import VoiceNotePlayer from "../components/VoiceNotePlayer";
import { joinNames } from "../../lib/awards/engine";
import { nextMilestone, phaseNotice } from "../../lib/awards/timeline";
import { groupByFamily } from "../../lib/awards/families";
import "./awards.css";

export type HallFace = FaceData & { rank: string };
type FaceMode = ReturnType<typeof useFace>;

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

/** Étapes publiques de l'édition, dans l'ordre. */
const STEPS = [
  { k: "announced", label: "Catégories annoncées" },
  { k: "nominations", label: "Nominations" },
  { k: "voting", label: "Votes ouverts" },
  { k: "closed", label: "Votes clôturés" },
  { k: "results", label: "Lauréats révélés" },
] as const;
const STEP_OF: Record<string, number> = { soon: 0, nominations: 1, voting: 2, paused: 2, closed: 3, results: 4, archived: 4 };

function catState(c: PublicCategory): { label: string; tone: "soon" | "noms" | "open" | "closed" | "won" } {
  if (c.winner) return { label: "Lauréat révélé", tone: "won" };
  if (c.open) return { label: "Votes ouverts", tone: "open" };
  if (c.status === "closed") return { label: "Votes clôturés", tone: "closed" };
  if (c.nominees?.length) return { label: "Nominations annoncées", tone: "noms" };
  return { label: "Catégorie annoncée", tone: "soon" };
}

export default function AwardsClient({ data, hall, faces: hallFaces, showcase = null }: { data: PublicAwards; hall: HallEntry[]; faces: HallFace[]; showcase?: EditionShowcase | null }) {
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
  // Édition affichée : celle de la base ; sans base, l'édition à venir (année en cours).
  const year = e?.year ?? null;
  const accent = e?.accent && e.accent !== "#d9b45a" ? e.accent : editionInk(year ?? 2026).color;
  // Tenant du titre : le Ballon d'Or le plus récent inscrit sur les fiches, avant l'édition.
  const holder = useMemo(() => titleHolder("Ballon d'Or", hall, year ?? undefined), [hall, year]);
  const [openCat, setOpenCat] = useState<number | null>(null);

  const next = nextMilestone(e);
  const step = e ? STEP_OF[e.phase] ?? 0 : -1;
  const notice = phaseNotice(e, anyOpen);
  const dates = e ? [
    { label: "Nominations", at: e.nominationsAt }, { label: "Ouverture des votes", at: e.voteOpensAt },
    { label: "Clôture", at: e.voteClosesAt }, { label: "Cérémonie", at: e.ceremonyAt },
  ].filter((s) => s.at) : [];

  return (
    <div className="gk-page tone-dark aw-page" style={{ "--aw-acc": accent } as CSSProperties}>
      <GuildeHeader activePage="awards" accentColor={accent} tone="dark" />
      <main id="contenu">
        {data.demo && <p className="aw-demo" role="note">Démonstration locale : données fictives, jamais publiées.</p>}

        <section className="aw-hero" aria-labelledby="aw-title">
          <div className="aw-hero-slash" aria-hidden="true" />
          <div className="aw-hero-inner">
            <div className="aw-hero-copy">
              <p className="aw-hero-kicker"><span>Hyōshō</span>{year ? `Édition ${year}` : "La cérémonie de la Guilde"}</p>
              <AwardsLogo year={year} id="aw-title" />
              <p className="aw-tagline">{e?.tagline || "La cérémonie annuelle de la Guilde : ses distinctions, ses nommés, ses légendes."}</p>
              {notice && <p className="aw-notice" role="status"><i aria-hidden="true" />{notice}</p>}
              <div className="aw-cta">
                {anyOpen && <a className="aw-btn aw-btn-acc" href="#voter">Voter maintenant</a>}
                {cats.length > 0 && <a className="aw-btn" href="#categories">Les catégories</a>}
                <a className="aw-btn aw-btn-ghost" href="#hall">Hall of Fame</a>
              </div>
              {next && <Countdown target={next.at} label={next.label} />}
            </div>
            <figure className="aw-hero-art">
              {e?.posterUrl
                ? <img src={e.posterUrl} alt={`Affiche de l'édition ${e.year}`} />
                : <AwardsSeal accent={accent} year={year} className="aw-hero-seal" spin title={`Sceau des Guilde Otaku Awards${year ? ` ${year}` : ""}`} />}
            </figure>
          </div>
          {cats.length > 0 && (
            <div className="aw-ticker" aria-hidden="true">
              <div className="aw-ticker-track">
                {[0, 1].map((k) => <span key={k}>{cats.map((c) => <span key={c.id}><i />{c.title}</span>)}</span>)}
              </div>
            </div>
          )}
        </section>

        {holder && (
          <section className="aw-champ" aria-labelledby="aw-champ-title">
            <div className="aw-wrap aw-champ-in">
              <div className="aw-champ-art">
                <AwardsSeal accent="#c9a84c" metal="gold" ring={false} className="aw-champ-seal" />
                <span className="aw-champ-frame">
                  {holder.memberIds.slice(0, 2).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />)}
                </span>
              </div>
              <div className="aw-champ-copy">
                <p className="aw-champ-kicker">Tenant du titre</p>
                <h2 id="aw-champ-title" className="aw-champ-name">{joinNames(holder.memberIds.map((id) => faces.get(id)?.name ?? "Membre"))}</h2>
                <p className="aw-champ-title"><span>Ballon d&apos;Or</span><b>{holder.year}</b></p>
                <p className="aw-champ-text">Lauréat de la plus haute distinction de la Guilde. Le Ballon d&apos;Or {year ?? ""} sera remis lors de la prochaine cérémonie.</p>
                {holder.memberIds.length === 1 && <Link prefetch={false} className="aw-btn" href={`/membres/${holder.memberIds[0]}`}>Voir sa fiche</Link>}
              </div>
            </div>
          </section>
        )}

        {e && (
          <section className="aw-steps-band" aria-label="Étapes de l'édition">
            <div className="aw-wrap">
              <ol className="aw-phases">
                {STEPS.map((s, i) => (
                  <li key={s.k} data-state={i < step ? "done" : i === step ? "now" : "next"}>
                    <i aria-hidden="true">{String(i + 1).padStart(2, "0")}</i>
                    <b>{s.label}</b>
                    {i === step && <span className="gk-sr"> (étape actuelle)</span>}
                  </li>
                ))}
              </ol>
              {dates.length > 0 && (
                <dl className="aw-dates">
                  {dates.map((d) => <div key={d.label}><dt>{d.label}</dt><dd>{dateDay(d.at)}</dd></div>)}
                </dl>
              )}
              {e.intro && <p className="aw-lede">{e.intro}</p>}
            </div>
          </section>
        )}

        {winners.length > 0 && (
          <section className="aw-band aw-laureates" aria-labelledby="aw-win">
            <div className="aw-wrap">
              <p className="aw-kicker">Palmarès</p>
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
              <div>
                <p className="aw-kicker">{year ? `Édition ${year}` : "Programme"}</p>
                <h2 id="aw-cats" className="aw-h2">Les catégories</h2>
{anyOpen && (
<div className="aw-rapid-nav"><a className="aw-btn aw-btn-acc" href="#voter">Voter / Reprendre mon bulletin</a></div>)}
                {cats.length > 0 && <p className="aw-small">{cats.length} distinction{cats.length > 1 ? "s" : ""}. Touche une catégorie pour lire ce qu&apos;elle récompense, voir ses précédents lauréats et, le moment venu, ses nommés.</p>}
              </div>
              {cats.some((c) => c.nominees?.some((n) => n.memberIds.length)) && <FaceSwitch />}
            </div>
            {cats.length === 0 ? (
              <div className="aw-waiting">
                <AwardsSeal accent={accent} year={year} className="aw-waiting-seal" />
                <p className="aw-kicker">En coulisses</p>
                <h3>Les catégories ne sont pas encore annoncées.</h3>
                <p className="aw-small">L&apos;organisation les dévoilera ici, avec ce que chacune récompense et ses précédents lauréats. Les votes ouvriront ensuite.</p>
              </div>
            ) : (
              <>
                <ol className="aw-grid">
                  <CategoryCard c={cats[0]} i={0} hall={hall} year={year} faces={faces} face={face} onOpen={() => setOpenCat(cats[0].id)} />
                </ol>
                {groupByFamily(cats.slice(1)).map(({ family, items }) => (
                  <section key={family.id} className="aw-fam" aria-labelledby={`aw-fam-${family.id}`} style={{ "--fam": family.color, "--fam-ink": family.ink } as CSSProperties}>
                    <header className="aw-fam-head">
                      <span className="aw-fam-emb"><Emblem name={family.emblem} /></span>
                      <h3 id={`aw-fam-${family.id}`}><span lang="ja-Latn">{family.romaji}</span>{family.label}</h3>
                      <span aria-hidden="true">{items.length}</span>
                    </header>
                    <ol className="aw-strips">
                      {items.map((c) => {
                        const i = cats.indexOf(c);
                        return <CategoryStrip key={c.id} c={c} i={i} hall={hall} year={year} faces={faces} face={face} onOpen={() => setOpenCat(c.id)} />;
                      })}
                    </ol>
                  </section>
                ))}
              </>
            )}
          </div>
        </section>

        {e && anyOpen && (
          <section className="aw-band aw-vote" id="voter" aria-labelledby="aw-vote">
            <div className="aw-wrap">
              <p className="aw-kicker">Bulletin</p>
              <h2 id="aw-vote" className="aw-h2">Voter</h2>
<div className="aw-rapid-nav"><a className="aw-btn aw-btn-acc" href="#categories">Voir les catégories</a></div>
              <VoteDesk edition={e.slug} categories={cats} faces={faces} face={face} />
            </div>
          </section>
        )}

        {showcase && <DeferredAwardsSection id={`palmares-${showcase.year}`} label="Palmarès historique">
              <Palmares s={showcase} faces={faces} face={face} />
            </DeferredAwardsSection>}

        {e?.rules && (
          <section className="aw-band" aria-labelledby="aw-rules">
            <div className="aw-wrap aw-rules">
              <h2 id="aw-rules" className="aw-h2">Règlement</h2>
              <div>{e.rules.split(/\n+/).map((l, i) => <p key={i}>{l}</p>)}</div>
              <p className="aw-small">Les résultats restent confidentiels jusqu&apos;à la cérémonie : aucun décompte, pourcentage ou classement provisoire n&apos;est publié.</p>
            </div>
          </section>
        )}

        <DeferredAwardsSection id={"hall"} label="Hall of Fame">
              <HallLibrary entries={hall} faces={faces} face={face} />
            </DeferredAwardsSection>

        {data.archives.length > 0 && (
          <nav className="aw-band aw-archives" aria-label="Autres éditions">
            <div className="aw-wrap">
              <h2 className="aw-h2">Éditions</h2>
              <ul>{data.archives.map((a) => <li key={a.slug}><Link prefetch={false} href={`/awards?edition=${a.slug}`}>{a.title} {a.year}</Link></li>)}</ul>
            </div>
          </nav>
        )}
      </main>
      <CategoryDialog c={cats.find((c) => c.id === openCat) ?? null} index={cats.findIndex((c) => c.id === openCat)} hall={hall} year={year} faces={faces} face={face} ed={e?.slug ?? ""} anyOpen={anyOpen} onClose={() => setOpenCat(null)} onSlug={(slug) => { const c = cats.find((x) => x.slug === slug); if (c) setOpenCat(c.id); }} />
    </div>
  );
}

function FaceSwitch() {
  return <FaceToggle className="aw-switch" />;
}

/**
 * Taille du titre d'une carte selon son mot le plus long et sa longueur totale : jamais de mot
 * coupé, les intitulés longs passent sur plus de lignes en corps plus petit (voir .aw-card-title).
 */
function titleFit(title: string): CSSProperties {
  const longest = Math.max(4, ...title.split(/[\s\u00a0'’-]+/).map((w) => w.length));
  return { "--lw": longest, "--len": Math.min(60, title.length) } as CSSProperties;
}

function CategoryCard({ c, i, hall, year, faces, face, onOpen }: { c: PublicCategory; i: number; hall: HallEntry[]; year: number | null; faces: Map<number, FaceData>; face: FaceMode; onOpen: () => void }) {
  const st = catState(c);
  const prev = lineageOf(c.title, hall, year ?? undefined)[0] ?? null;
  const noms = (c.nominees ?? []).slice(0, 5);
  const featured = i === 0;
  return (
    <li className={`aw-card${featured ? " is-featured" : ""}`} data-tone={st.tone} id={`cat-${c.slug}`} style={{ "--i": i } as CSSProperties}>
      <button type="button" className="aw-card-btn" onClick={onOpen} aria-haspopup="dialog" aria-labelledby={`cat-${c.slug}-t`} aria-describedby={`cat-${c.slug}-s`}>
        <span className="aw-card-top">
          <span className="aw-card-no" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
          <span className="aw-card-emb"><Emblem name={c.emblem} /></span>
          <span className="aw-chip" id={`cat-${c.slug}-s`}>{st.label}</span>
        </span>
        <b className="aw-card-title" id={`cat-${c.slug}-t`} style={titleFit(c.title)}>{c.title}</b>
        {c.description && <span className="aw-card-desc">{c.description}</span>}
        {noms.length > 0 && !featured ? (
          <span className="aw-card-noms" aria-label={`${c.nominees!.length} nommés`}>
            {noms.map((n) => <span key={n.id} className="aw-card-nom"><NomineeArt kind={n.kind} memberIds={n.memberIds} title={n.title} imageUrl={n.imageUrl} faces={faces} face={face} /></span>)}
            {c.nominees!.length > noms.length && <i>+{c.nominees!.length - noms.length}</i>}
          </span>
        ) : c.nominees === null ? <span className="aw-card-wait">Nominations à venir.</span> : null}
        <span className="aw-card-foot">
          {featured && noms.length > 0 && (
            <span className="aw-lineup" aria-label={`${c.nominees!.length} nommés : ${noms.map((n) => n.title).join(", ")}`}>
              <small aria-hidden="true">Les nommés · {c.nominees!.length}</small>
              <span className="aw-lineup-row" aria-hidden="true">
                {noms.map((n, k) => (
                  <span key={n.id} className="aw-lineup-item" style={{ "--k": k } as CSSProperties}>
                    <NomineeArt kind={n.kind} memberIds={n.memberIds} title={n.title} imageUrl={n.imageUrl} faces={faces} face={face} />
                    <b>{n.title}</b>
                  </span>
                ))}
              </span>
            </span>
          )}
          {featured && noms.length > 0 ? null : prev ? (
            <span className="aw-card-prev">
              <span className="aw-card-prev-art">{prev.memberIds.slice(0, 2).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />)}</span>
              <span><small>Précédent lauréat · {prev.year ?? "sans année"}</small>{joinNames(prev.memberIds.map((id) => faces.get(id)?.name ?? "Membre"))}</span>
            </span>
          ) : <span className="aw-card-prev is-new"><small>Première édition de cette distinction</small></span>}
          <span className="aw-card-more" aria-hidden="true">Découvrir</span>
        </span>
      </button>
    </li>
  );
}

/** Ligne du programme : numéro, intitulé, ce qu'elle récompense, état, précédent lauréat. */
function CategoryStrip({ c, i, hall, year, faces, face, onOpen }: { c: PublicCategory; i: number; hall: HallEntry[]; year: number | null; faces: Map<number, FaceData>; face: FaceMode; onOpen: () => void }) {
  const st = catState(c);
  const prev = lineageOf(c.title, hall, year ?? undefined)[0] ?? null;
  const noms = (c.nominees ?? []).slice(0, 6);
  return (
    <li className="aw-strip" data-tone={st.tone} id={`cat-${c.slug}`} style={{ "--i": i } as CSSProperties}>
      <button type="button" className="aw-strip-btn" onClick={onOpen} aria-haspopup="dialog" aria-labelledby={`cat-${c.slug}-t`} aria-describedby={`cat-${c.slug}-s`}>
        <span className="aw-strip-no" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
        <span className="aw-strip-main">
          <span className="aw-strip-emb" aria-hidden="true"><Emblem name={c.emblem} /></span>
          <b className="aw-strip-title" id={`cat-${c.slug}-t`}>{c.title}</b>
          {c.description && <span className="aw-strip-desc">{c.description}</span>}
        </span>
        <span className="aw-strip-side">
          <span className="aw-strip-state" id={`cat-${c.slug}-s`}>{noms.length ? st.label : c.nominees === null && st.tone === "soon" ? "Nominations à venir" : st.label}</span>
          {noms.length > 0 ? (
            <span className="aw-strip-noms" aria-label={`${c.nominees!.length} nommés`}>
              <span className="aw-strip-noms-row">{noms.map((n, k) => <span key={n.id} className="aw-strip-nom" style={{ "--k": k } as CSSProperties}><NomineeArt kind={n.kind} memberIds={n.memberIds} title={n.title} imageUrl={n.imageUrl} faces={faces} face={face} /></span>)}</span>
              <small aria-hidden="true">{c.nominees!.length} nommé{c.nominees!.length > 1 ? "s" : ""}</small>
            </span>
          ) : prev ? (
            <span className="aw-strip-prev">
              <span className="aw-strip-prev-art">{prev.memberIds.slice(0, 2).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />)}</span>
              <span><small>{prev.year ? `Lauréat ${prev.year}` : "Précédent lauréat"}</small>{joinNames(prev.memberIds.map((id) => faces.get(id)?.name ?? "Membre"))}</span>
            </span>
          ) : <span className="aw-strip-prev is-new"><small>Première édition</small></span>}
        </span>
        <span className="aw-strip-go" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 12h13m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" /></svg>
        </span>
      </button>
    </li>
  );
}

function CategoryDialog({ c, index, hall, year, faces, face, ed, anyOpen, onClose, onSlug }: {
  c: PublicCategory | null; index: number; hall: HallEntry[]; year: number | null; faces: Map<number, FaceData>; face: FaceMode; ed: string; anyOpen: boolean;
  onClose: () => void; onSlug: (slug: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeTimer = useRef<number | null>(null);
  const slugHandler = useRef(onSlug);

  const finishClose = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }

    // Retirer uniquement le fragment associé aux catégories.
    const url = new URL(window.location.href);
    let changed = false;

    if (/^#cat-[a-z0-9-]+$/.test(url.hash)) {
      url.hash = "";
      changed = true;
    }

    if (/^\/awards\/[^/]+\/[^/]+\/?$/.test(url.pathname)) {
      url.pathname = "/awards";
      if (ed) url.searchParams.set("edition", ed);
      changed = true;
    }

    if (changed) {
      window.history.replaceState(
        window.history.state,
        "",
        url.pathname + url.search + url.hash
      );
    }

    onClose();
  }, [onClose, ed]);

  const close = useCallback(() => {
    const d = ref.current;

    if (!d?.open) {
      finishClose();
      return;
    }

    // Empêcher plusieurs animations de fermeture simultanées.
    if (closeTimer.current !== null) return;

    d.dataset.closing = "";

    const done = () => {
      closeTimer.current = null;
      delete d.dataset.closing;

      if (d.open) d.close();
      else finishClose();
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      done();
    } else {
      closeTimer.current = window.setTimeout(done, 180);
    }
  }, [finishClose]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;

    if (c && !d.open) d.showModal();
    if (!c && d.open) d.close();
  }, [c]);

  // Conserver le callback actuel sans relancer la lecture du hash.
  useEffect(() => {
    slugHandler.current = onSlug;
  }, [onSlug]);

  // Ouvrir un lien direct une fois, puis seulement lors
  // d'un véritable changement du fragment dans l'URL.
  useEffect(() => {
    const fromHash = () => {
      const match = /^#cat-([a-z0-9-]+)$/.exec(window.location.hash);
      if (match) {
        slugHandler.current(match[1]);
        return;
      }

      const direct = /^\/awards\/[^/]+\/([a-z0-9-]+)\/?$/
        .exec(window.location.pathname);

      if (direct) slugHandler.current(direct[1]);
    };

    fromHash();

    window.addEventListener("hashchange", fromHash);

    return () => {
      window.removeEventListener("hashchange", fromHash);

      if (closeTimer.current !== null) {
        window.clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
    };
  }, []);

  const st = c ? catState(c) : null;
  const lineage = c ? lineageOf(c.title, hall, year ?? undefined) : [];
  return (
    <dialog
      ref={ref}
      className="aw-dialog"
      aria-labelledby="aw-dialog-t"
      onClose={finishClose}
      onCancel={(ev) => { ev.preventDefault(); close(); }}
      onClick={(ev) => { if (ev.target === ev.currentTarget) close(); }}
    >
      {c && st && (
        <div className="aw-dialog-body" data-tone={st.tone}>
          <header className="aw-dialog-head">
            <span className="aw-card-no" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <span className="aw-card-emb"><Emblem name={c.emblem} /></span>
            <div>
              <span className="aw-chip">{st.label}</span>
              <h2 id="aw-dialog-t">{c.title}</h2>
            </div>
            <button type="button" className="aw-icon-btn aw-dialog-x" onClick={close} aria-label="Fermer">×</button>
          </header>
          {ed && (
            <CategoryShare
              edition={ed}
              category={c.slug}
              title={c.title}
            />
          )}
          {c.description && <p className="aw-dialog-desc">{c.description}</p>}
          {c.question && <p className="aw-q-text">{c.question}</p>}
          {c.mediaUrl && /\.(mp4|webm)(\?|$)/i.test(c.mediaUrl) ? <video className="aw-cat-media" src={c.mediaUrl} controls preload="none" playsInline /> : c.mediaUrl ? <img className="aw-cat-media" src={c.mediaUrl} alt="" loading="lazy" /> : null}

          <h3 className="aw-dialog-h">Les nommés</h3>
          {c.nominees === null ? (
            <p className="aw-callout">Nominations à venir.</p>
          ) : c.nominees.length === 0 ? (
            c.kind === "yesno" || c.kind === "choices" || c.kind === "free"
              ? <p className="aw-callout">{c.kind === "choices" ? `Options : ${c.rules.choices.map((x) => x.label).join(", ")}.` : c.kind === "yesno" ? "Question à répondre par oui ou par non." : "Question à réponse libre (jamais publiée)."}</p>
              : <p className="aw-callout">Nominations à venir.</p>
          ) : (
            <>
              {c.nominees.some((n) => n.memberIds.length) && <FaceSwitch />}
              <ul className={`aw-noms${c.nominees.length > 6 ? " is-many" : ""}`}>
                {c.nominees.map((n, k) => {
                  const won = c.winner?.nomineeIds.includes(n.id);
                  const isVoice = !!n.linkUrl && n.linkUrl.startsWith("/api/awards/voice");
                  const voiceMember = isVoice && n.memberIds[0] ? faces.get(n.memberIds[0]) : undefined;
                  const link = isVoice ? null : n.memberIds.length === 1 ? `/membres/${n.memberIds[0]}` : n.linkUrl;
                  const body = isVoice ? (
                    <div className="aw-nom-voice">
                      <VoiceNotePlayer
                        id={`dialog-${c.id}-${n.id}`}
                        src={n.linkUrl!}
                        title={n.title}
                        memberName={voiceMember?.name ?? (n.subtitle || null)}
                        portrait={voiceMember ? { m: voiceMember, face } : null}
                        compact
                      />
                      {n.description && <span className="aw-nom-desc">{n.description}</span>}
                    </div>
                  ) : (
                    <>
                      <NomineeArt kind={n.kind} memberIds={n.memberIds} title={n.title} imageUrl={n.imageUrl} faces={faces} face={face} />
                      <span className="aw-nom-plate">
                        <span className="aw-nom-kind">{NOMINEE_KIND_LABEL[n.kind]}</span>
                        <b className="aw-nom-name">{n.title}</b>
                      </span>
                      {n.subtitle && <span className="aw-nom-sub">{n.subtitle}</span>}
                      {n.description && <span className="aw-nom-desc">{n.description}</span>}
                    </>
                  );
                  return (
                    <li key={n.id} className="aw-nom" data-won={won || undefined} style={{ "--k": k } as CSSProperties}>
                      {won && <span className="aw-nom-crown">Lauréat</span>}
                      {link ? (link.startsWith("/") ? <Link prefetch={false} href={link}>{body}</Link> : <a href={link} target="_blank" rel="noopener noreferrer">{body}</a>) : <div>{body}</div>}
                      <Posters q={`category=${c.id}&nominee=${n.id}`} ed={ed} face={face} label={`Affiche de ${n.title}`} />
                    </li>
                  );
                })}
              </ul>
              {!c.open && !c.winner && c.status !== "closed" && <p className="aw-callout">Les votes ouvriront prochainement.</p>}
              {c.open && anyOpen && <a className="aw-btn aw-btn-acc" href="#voter" onClick={close}>Voter dans cette catégorie</a>}
            </>
          )}

          <h3 className="aw-dialog-h">Précédents lauréats</h3>
          {lineage.length ? (
            <ol className="aw-lineage">
              {lineage.map((h) => (
                <li key={h.key} style={{ "--vol": editionInk(h.year).color } as CSSProperties}>
                  <span className={`aw-art aw-art-multi n${Math.min(4, h.memberIds.length)}`}>{h.memberIds.slice(0, 4).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />)}</span>
                  <span>
                    <i>{h.year ?? "Hors-série"}</i>
                    <b>{h.memberIds.map((id, j) => <span key={id}>{j > 0 && (j === h.memberIds.length - 1 ? " et " : ", ")}<Link prefetch={false} href={`/membres/${id}`} onClick={close}>{faces.get(id)?.name ?? "Membre"}</Link></span>)}</b>
                    <small>{h.title}</small>
                  </span>
                </li>
              ))}
            </ol>
          ) : <p className="aw-small">Aucun précédent lauréat inscrit sur les fiches : cette distinction écrira sa première page.</p>}
        </div>
      )}
    </dialog>
  );
}

/** Liens de téléchargement des affiches (publication, story, paysage), servies par le serveur. */
function Posters({ q, ed, face, label }: { q: string; ed: string; face: FaceMode; label: string }) {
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

function Winner({ c, faces, face, ed }: { c: PublicCategory; faces: Map<number, FaceData>; face: FaceMode; ed: string }) {
  const w = c.winner!;
  const ns = (c.nominees ?? []).filter((n) => w.nomineeIds.includes(n.id));
  const ids = [...new Set([...ns.flatMap((n) => n.memberIds), ...w.memberIds])];
  const name = ns.length ? joinNames(ns.map((n) => n.title)) : w.label ?? "";
  const voiceNom = ns.find((n) => n.linkUrl?.startsWith("/api/awards/voice"));
  const voiceMember = voiceNom?.memberIds[0] ? faces.get(voiceNom.memberIds[0]) : undefined;
  return (
    <article className="aw-win">
      <div className="aw-win-art">
        {ids.length ? (
          <span className={`aw-art aw-art-multi n${Math.min(4, ids.length)}`}>{ids.slice(0, 4).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />)}</span>
        ) : ns[0] ? <NomineeArt kind={ns[0].kind} memberIds={[]} title={ns[0].title} imageUrl={ns[0].imageUrl} faces={faces} face={face} /> : w.coverUrl ? <NomineeArt kind={c.workSearch === "MANGA" ? "manga" : "anime"} memberIds={[]} title={name} imageUrl={w.coverUrl} faces={faces} face={face} /> : <span className="aw-art aw-art-type" aria-hidden="true"><i>{c.title}</i><b>{(name || "?").slice(0, 1)}</b></span>}
      </div>
      <p className="aw-kicker">{c.title} · {w.exAequo ? "1re place ex aequo" : "1re place"}</p>
      <h3>{name}</h3>
      {w.title && <p className="aw-win-title">{w.title}</p>}
      {voiceNom?.linkUrl && (
        <VoiceNotePlayer
          id={`winner-${c.id}-${voiceNom.id}`}
          src={voiceNom.linkUrl}
          title={voiceNom.title}
          memberName={voiceMember?.name ?? (voiceNom.subtitle || null)}
          portrait={voiceMember ? { m: voiceMember, face } : null}
          compact
        />
      )}
      {w.mention && <p className="aw-small">{w.mention}</p>}
      {w.message && <blockquote>{w.message}</blockquote>}
      {w.pct != null && <p className="aw-small">{w.pct.toLocaleString("fr-FR")} % (publié par l&apos;organisation)</p>}
      <PodiumList podium={w.podium} nominees={c.nominees ?? []} faces={faces} face={face} />
      {ids.length === 1 && <Link prefetch={false} className="aw-link" href={`/membres/${ids[0]}`}>Voir la fiche</Link>}
      <Posters q={`category=${c.id}&winner=1`} ed={ed} face={face} label={`Affiche du lauréat ${c.title}`} />
    </article>
  );
}
