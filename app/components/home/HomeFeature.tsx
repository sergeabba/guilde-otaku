"use client";
/* eslint-disable @next/next/no-img-element */
// La une de l'accueil : l'événement en cours (Awards en décembre, ou un événement choisi dans
// l'administration) puis l'Otaku mis à l'honneur. Sans événement, seule la mise à l'honneur
// reste, sous la couverture habituelle.
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { ArrowRight, CalendarDays, Crown, LibraryBig, Music2, Pause, Tv, Vote } from "lucide-react";
import type { Member } from "../../../data/members";
import type { AwardsTeaser, TeaserFace } from "../../../lib/home/feature";
import type { HomeEvent, Spotlight } from "../../../lib/home/events";
import { nextMilestone, phaseNotice } from "../../../lib/awards/timeline";
import { memberAwards, objectPosition, workTitle } from "../../../lib/member-extras";
import { inkOn, resolveTheme, type AutoPalette } from "../../../lib/member-theme";
import { isPlayable } from "../../../lib/music";
import ThemeStage from "../theme/ThemeStage";
import { themeTrack } from "../theme/CharacterThemeButton";
import { useMusicDock } from "../MusicDock";
import { AwardsLogo, AwardsSeal } from "../../awards/identity";
import { insetFace, mainFace, useFace } from "../../../lib/face";
import { rankAccents, rankLogos, rankRomaji } from "../../config/ranks";
import "../../styles/home-event.css";
import "../../styles/home-spot.css";

const fmtDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });
const fmtDayTime = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const day = (iso: string | null | undefined) => (iso ? fmtDay.format(new Date(iso)) : null);

function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const tick = () => setNow(Date.now()); const first = setTimeout(tick, 0); const t = setInterval(tick, 1000); return () => { clearTimeout(first); clearInterval(t); }; }, []);
  return now;
}

function Countdown({ at, label }: { at: string; label: string }) {
  const now = useNow();
  const ms = now == null ? null : Date.parse(at) - now;
  if (ms != null && ms <= 0) return null;
  const parts = ms == null ? null : [Math.floor(ms / 86_400_000), Math.floor(ms / 3_600_000) % 24, Math.floor(ms / 60_000) % 60, Math.floor(ms / 1000) % 60];
  return (
    <div className="he-count" role="timer" aria-label={`${label} : ${fmtDayTime.format(new Date(at))}`}>
      <p>{label}</p>
      <div aria-hidden="true">
        {["jours", "heures", "min", "s"].map((u, i) => <span key={u}><b>{parts ? String(parts[i]).padStart(2, "0") : "--"}</b><i>{u}</i></span>)}
      </div>
    </div>
  );
}

function Face({ m, className = "" }: { m: TeaserFace; className?: string }) {
  const face = useFace();
  const anime = m.anime ? { src: m.anime, pos: m.animePos } : null;
  const real = m.real ? { src: m.real, pos: m.realPos } : null;
  const { pic, isReal } = mainFace(face, anime, real);
  const inset = insetFace(face, isReal, real);
  return (
    <span className={`he-face ${className}${inset ? " gk-face-host" : ""}`} style={{ "--acc": m.accent } as CSSProperties}>
      {pic ? <img src={pic.src} alt="" loading="lazy" decoding="async" style={{ objectPosition: pic.pos }} /> : <b aria-hidden="true">{m.name.slice(0, 1)}</b>}
      {inset && <span className="gk-face-inset" aria-hidden="true"><img src={inset.src} alt="" loading="lazy" decoding="async" style={{ objectPosition: inset.pos }} /></span>}
    </span>
  );
}

const btnClass = (i: number) => (i === 0 ? "he-btn he-btn--acc" : "he-btn");

// ── Awards ───────────────────────────────────────────────────────────────────
function AwardsTakeover({ event, t }: { event: HomeEvent; t: AwardsTeaser }) {
  const e = t.edition;
  const next = nextMilestone(e);
  const notice = phaseNotice(e, t.anyOpen) ?? "Les votes ouvriront prochainement.";
  const vote = t.anyOpen ? { v: "Ouverts", d: e?.voteClosesAt ? `jusqu'au ${day(e.voteClosesAt)}` : null }
    : e?.phase === "closed" || e?.phase === "results" || e?.phase === "archived" ? { v: "Clos", d: null }
    : e?.phase === "paused" ? { v: "Suspendus", d: null }
    : { v: "Fermés", d: e?.voteOpensAt ? `ouverture le ${day(e.voteOpensAt)}` : "date à venir" };
  const noms = t.nomineesShown ? { v: "Annoncées", d: null } : { v: "À venir", d: e?.nominationsAt ? `le ${day(e.nominationsAt)}` : "date à venir" };
  // L'événement intégré (sans table home_events) adapte son texte à l'état réel : il n'annonce
  // pas de catégories tant qu'aucune n'est publiée.
  const builtin = event.id == null, noCats = t.categories.length === 0;
  const body = builtin && noCats ? `Les catégories de l'édition ${t.year} seront dévoilées ici, puis les nominations et l'ouverture des votes.` : event.body;
  const evButtons = builtin && noCats ? event.buttons.map((b) => (b.href === "/awards#categories" ? { label: "Découvrir les Awards", href: "/awards" } : b)) : event.buttons;
  const buttons = t.anyOpen ? [{ label: "Voter", href: "/awards#voter" }, ...evButtons].slice(0, 3) : evButtons;
  const holderNames = t.holder?.faces.map((f) => f.name.split(/\s+/)[0]).join(" et ");
  return (
    <section className="he he-awards tone-dark" aria-labelledby="he-title" style={{ "--he-acc": t.accent } as CSSProperties}>
      <div className="he-slab" aria-hidden="true" />
      <div className="gk-wrap he-top">
        <div className="he-copy">
          <p className="he-kicker"><span>Hyōshō</span>{event.kicker || "À la une"}</p>
          <AwardsLogo year={t.year} as="h2" id="he-title" />
          {body && <p className="he-body">{body}</p>}
          <p className="he-status" role="status"><i aria-hidden="true" />{notice}</p>
          {buttons.length > 0 && (
            <div className="he-cta">
              {buttons.map((b, i) => <Link key={b.href + i} href={b.href} className={btnClass(i)}>{b.label}{i === 0 && <ArrowRight size={17} aria-hidden="true" />}</Link>)}
            </div>
          )}
          {next && <Countdown at={next.at} label={next.label} />}
        </div>
        <figure className="he-art">
          {t.posterUrl
            ? <img className="he-poster" src={t.posterUrl} alt={`Affiche des Awards ${t.year}`} />
            : <AwardsSeal accent={t.accent} year={t.year} spin className="he-seal" title={`Sceau des Guilde Otaku Awards ${t.year}`} />}
          {t.holder && t.holder.faces.length > 0 && (
            <Link href={t.holder.href} className="he-holder">
              <span className="he-holder-faces">{t.holder.faces.slice(0, 2).map((f) => <Face key={f.id} m={f} />)}</span>
              <span className="he-holder-text">
                <em>Tenant du titre</em>
                <b>{holderNames}</b>
                <span>Ballon d&apos;Or {t.holder.year}</span>
              </span>
              <AwardsSeal accent="#c9a84c" metal="gold" ring={false} className="he-holder-seal" />
            </Link>
          )}
        </figure>
      </div>

      <div className="gk-wrap">
        <ul className="he-facts">
          <li><Crown aria-hidden="true" /><span><small>Catégories</small><b>{noCats ? "À venir" : t.categories.length}</b><em>{noCats ? "dévoilement prochain" : "annoncées"}</em></span></li>
          <li><CalendarDays aria-hidden="true" /><span><small>Nominations</small><b>{noms.v}</b>{noms.d && <em>{noms.d}</em>}</span></li>
          <li data-on={t.anyOpen ? "" : undefined}><Vote aria-hidden="true" /><span><small>Votes</small><b>{vote.v}</b>{vote.d && <em>{vote.d}</em>}</span></li>
          <li>
            <Link href="/awards#hall">
              <LibraryBig aria-hidden="true" />
              <span><small>Hall of Fame</small><b>{t.hall.count} distinctions</b><em>{t.hall.since ? `depuis ${t.hall.since}` : "les volumes de la Guilde"}</em></span>
            </Link>
          </li>
        </ul>
      </div>

      {t.categories.length > 0 && (
        <div className="gk-wrap he-cats">
          <div className="he-cats-head">
            <h3>Les catégories {t.year}</h3>
            <Link href="/awards#categories">Toutes les catégories <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <ol className="he-cat-list">
            {t.categories.map((c, i) => (
              <li key={c.slug} style={{ "--i": i } as CSSProperties}>
                <Link href={`/awards#cat-${c.slug}`}><i aria-hidden="true">{String(i + 1).padStart(2, "0")}</i><span>{c.title}</span></Link>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

// ── Événement libre ──────────────────────────────────────────────────────────
function CustomEvent({ event }: { event: HomeEvent }) {
  return (
    <section className="he he-custom tone-dark" aria-labelledby="he-title" style={{ "--he-acc": event.accent } as CSSProperties}>
      <div className="he-slab" aria-hidden="true" />
      <div className="gk-wrap he-top">
        <div className="he-copy">
          <p className="he-kicker"><span>À la une</span>{event.kicker}</p>
          <h2 id="he-title" className="he-title">{event.title}</h2>
          {event.body && <p className="he-body">{event.body}</p>}
          {event.buttons.length > 0 && (
            <div className="he-cta">
              {event.buttons.map((b, i) => <Link key={b.href + i} href={b.href} className={btnClass(i)}>{b.label}{i === 0 && <ArrowRight size={17} aria-hidden="true" />}</Link>)}
            </div>
          )}
          <Countdown at={event.endsAt} label="Fin de l'événement dans" />
        </div>
        {event.imageUrl && <figure className="he-art"><img className="he-poster" src={event.imageUrl} alt="" /></figure>}
      </div>
    </section>
  );
}

export function EventHero({ event, awards }: { event: HomeEvent; awards: AwardsTeaser | null }) {
  return event.kind === "awards" && awards ? <AwardsTakeover event={event} t={awards} /> : <CustomEvent event={event} />;
}

// ── Otaku mis à l'honneur : écran de personnage ──────────────────────────────
// Composé comme l'écran de statut d'un JRPG, aux couleurs du thème personnel du membre
// (palette de son portrait ou réglage de l'admin). Le grade garde sa couleur historique.
// Toutes les valeurs affichées sont réelles : statistiques et attaque spéciale de la fiche
// Fighters, distinctions du palmarès, thème musical choisi dans l'administration.
const REASON: Record<Spotlight["reason"], string> = { programme: "Mis à l'honneur", anniversaire: "Édition anniversaire", tirage: "Otaku de la semaine" };
const STATS = [["force", "Force"], ["vitesse", "Vitesse"], ["technique", "Technique"]] as const;

function SpotTheme({ member, accent }: { member: Member; accent: string }) {
  const dock = useMusicDock();
  const t = member.extras?.characterTheme;
  if (!dock || !t || !isPlayable(t)) return null;
  const track = themeTrack(t, member, accent);
  const on = dock.isCurrent(track), playing = on && dock.playing;
  return (
    <li>
      <button type="button" className="hs2-cmd" onClick={() => (on ? dock.toggle() : dock.play([track], 0))}
        aria-label={playing ? `Mettre en pause le thème de ${member.name}` : `Écouter le thème de ${member.name}${t.title ? ` : ${t.title}` : ""}`}>
        <i aria-hidden="true" />{playing ? <Pause size={18} aria-hidden="true" /> : <Music2 size={18} aria-hidden="true" />}
        <span>{playing ? "Thème en cours" : "Écouter son thème"}{t.title && <small>{t.title}</small>}</span>
      </button>
    </li>
  );
}

export function SpotlightBlock({ s, member, palette = null, onOpen, archiveLink = true }: { s: Spotlight; member: Member; palette?: AutoPalette | null; onOpen?: (el: HTMLElement) => void; archiveLink?: boolean }) {
  const face = useFace();
  const x = member.extras ?? {};
  const real = face === "real" ? !!member.photo : !member.animeChar;
  const src = real ? member.photo : member.animeChar;
  const pos = real ? objectPosition(x.photoFocus, "50% 22%") : objectPosition(x.animeFocus, "50% 18%");
  const rankAccent = rankAccents[member.rank] ?? "#c9a84c";
  const theme = resolveTheme(x.theme, x.card?.color ?? rankAccent, member.animeChar || null, palette);
  const quote = member.bio.length > 220 ? `${member.bio.slice(0, 217).replace(/\s+\S*$/, "")}…` : member.bio;
  const sub = s.reason === "anniversaire" && s.birthday ? `Anniversaire le ${day(`${s.birthday}T12:00:00Z`)}` : `Semaine ${s.week} · du ${day(`${s.startsOn}T12:00:00Z`)} au ${day(`${s.endsOn}T12:00:00Z`)}`;
  const honors = memberAwards(member).slice(0, 3);
  const fav = (x.favoriteAnime ?? []).find((w) => w.featured) ?? x.favoriteAnime?.[0];
  const first = member.name.split(/\s+/)[0];
  return (
    <section className="hs2 tone-dark" aria-labelledby="hs-title" data-gk-motion="reveal" data-amb={theme.ambiance ?? "aucune"}
      style={{ ...theme.vars, "--hs-rank": rankAccent, "--hs-rank-on": inkOn(rankAccent) } as CSSProperties}>
      <ThemeStage theme={theme} />
      <span className="hs2-slab" aria-hidden="true" />
      <span className="hs2-stripe" aria-hidden="true" />
      <div className="gk-wrap hs2-grid">
        <div className="hs2-stage">
          <span className="hs2-plate" aria-hidden="true" />
          <button type="button" className="hs2-portrait gk-face-host" onClick={(ev) => onOpen?.(ev.currentTarget)} aria-label={`Ouvrir la fiche rapide de ${member.name}`}>
            {src && <img src={src} alt="" loading="lazy" decoding="async" style={{ objectPosition: pos }} />}
            {face === "both" && !real && member.photo && <span className="gk-face-inset" aria-hidden="true"><img src={member.photo} alt="" loading="lazy" decoding="async" style={{ objectPosition: objectPosition(x.photoFocus, "50% 22%") }} /></span>}
          </button>
          <span className="hs2-stamp" aria-hidden="true">{s.reason === "anniversaire" ? "Tanjōbi" : "Hōmare"}</span>
        </div>

        <div className="hs2-panel">
          <p className="hs2-kicker"><b>{REASON[s.reason]}</b><span>{sub}</span></p>
          <p className="hs2-rank">
            {rankLogos[member.rank] && <img src={rankLogos[member.rank]} alt="" aria-hidden="true" />}
            <b>{member.rank}</b>{rankRomaji[member.rank] && <i>{rankRomaji[member.rank]}</i>}
          </p>
          <h2 id="hs-title" className="hs2-name">{s.headline || member.name}</h2>
          {s.headline && <p className="hs2-who">{member.name}</p>}

          <div className="hs2-status">
            <dl className="hs2-stats" aria-label="Statistiques de combat">
              {STATS.map(([k, label]) => {
                const v = Math.max(0, Math.min(100, Math.round(member.stats?.[k] ?? 0)));
                return (
                  <div key={k} style={{ "--v": v } as CSSProperties}>
                    <dt>{label}</dt><dd><span className="hs2-bar" aria-hidden="true"><i /></span><b>{v}</b></dd>
                  </div>
                );
              })}
            </dl>
            {member.special?.name && (
              <div className="hs2-special">
                <small>Attaque spéciale</small>
                <b>{member.special.name}</b>
                {member.special.effect && <span>{member.special.effect}</span>}
              </div>
            )}
          </div>

          {(honors.length > 0 || fav) && (
            <ul className="hs2-tags">
              {honors.map((h, i) => <li key={h.title + i} className="is-honor"><Crown size={14} aria-hidden="true" />{h.title}{h.year && !h.title.includes(String(h.year)) ? ` ${h.year}` : ""}</li>)}
              {fav && <li><Tv size={14} aria-hidden="true" />{workTitle(fav)}</li>}
            </ul>
          )}

          <figure className="hs2-dialog">
            <figcaption>{first}</figcaption>
            <blockquote>{s.note || quote}</blockquote>
          </figure>

          <ul className="hs2-menu" aria-label={`Actions pour ${member.name}`}>
            <li><Link href={`/membres/${member.id}`} className="hs2-cmd is-main"><i aria-hidden="true" /><ArrowRight size={18} aria-hidden="true" /><span>Ouvrir sa fiche</span></Link></li>
            <SpotTheme member={member} accent={theme.accent} />
            {archiveLink && <li><Link href="/a-l-honneur" className="hs2-cmd"><i aria-hidden="true" /><LibraryBig size={18} aria-hidden="true" /><span>Les archives</span></Link></li>}
          </ul>
        </div>
      </div>
    </section>
  );
}
