"use client";

import { seriesOrigin } from "../../../lib/series-logo";
import { OriginLogo, RankAnimeLogo, RankEmblem } from "../../components/member/Insignes";
import { saveImage, saveMessage } from "../../../lib/save-image";
import { fileSlug, memberPlancheUrl } from "../../../lib/share";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { viewTransition, waitFor } from "../../../lib/view-transition";
import Image from "../../components/GImage";
import Link from "next/link";
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Download, Flame, IdCard, Play, Share2, Swords, Zap } from "lucide-react";
import type { Member } from "../../../data/members";
import GuildeHeader from "../../components/GuildeHeader";
import RomajiLabel from "../../components/RomajiLabel";
import ShareSheet from "../../components/ShareSheet";
import VideoPlayer from "../../components/VideoPlayer";
import { rankAccents, rankRomaji, type Rank } from "../../config/ranks";
import { COUNTRIES, flagUrl } from "../../config/countries";
import { getDaysUntil } from "../../types";
import { onColor } from "../../utils/color";
import { useShare } from "../../hooks/useShare";
import { featuredWorks, memberAwards, objectPosition, workKey, workSubtitle, workTitle, type FavoriteWork } from "../../../lib/member-extras";
import MemberAwards from "../../components/MemberAwards";
import MemberMusic from "../../components/MemberMusic";
import FaceToggle from "../../components/FaceToggle";
import TrailerReel from "../../components/works/TrailerReel";
import MemberBadges from "../../components/MemberBadges";
import MemberActivity from "../../components/MemberActivity";
import { FORMAT_LABEL } from "../../../lib/works/types";
import MemberPlanche from "./MemberPlanche";
import type { Pouvoirs } from "../../../data/pouvoirs";
import "./profile.css";
import "./dossier.css";
import WorkSheet from "../../components/works/WorkSheet";

export interface ProfileNeighbor {
  id: number;
  name: string;
  rank: string;
  image: string;
}

type View = "duo" | "real" | "anime";

const STAT_LABELS: [keyof Member["stats"], string][] = [["force", "Force"], ["vitesse", "Vitesse"], ["technique", "Technique"]];

export default function MemberProfileClient({ member, prev, next, cardUrl, chroniques, pouvoirs = null, initialMode = "fiche", backdrop = null, sheet = null, cut = null }: {
  member: Member;
  /** Miniature floue du portrait (lib/tiny-image.ts), agrandie en fond de page. */
  backdrop?: string | null;
  /** Bankai et extension du territoire (data/pouvoirs.ts) */
  pouvoirs?: Pouvoirs | null;
  /** Fiche de personnage (par défaut), planche de manga (?vue=planche) ou fiche classique (?vue=fiche) */
  initialMode?: "fiche" | "planche" | "perso";
  /** Détourage fiable du portrait anime (planche : le personnage sort de la case). */
  cut?: { src: string; w: number; h: number } | null;
  /** Fiche de personnage composée côté serveur. */
  sheet?: React.ReactNode;
  prev: ProfileNeighbor | null;
  next: ProfileNeighbor | null;
  cardUrl: string;
  /** Favori (clé) vers slug de chronique de la Bibliothèque */
  chroniques: Record<string, string>;
}) {
  const [view, setView] = useState<View>("duo");
  const [mode, setMode] = useState(initialMode);
  // Fiche ou planche : gardé dans l'adresse (lien partageable), sans recharger la page.
  const changeMode = (m: "fiche" | "planche" | "perso") => {
    if (m === mode) return;
    viewTransition({ kind: `view-${m}`, update: () => flushSync(() => setMode(m)) });
    const url = new URL(location.href);
    if (m === "perso") url.searchParams.delete("vue"); else url.searchParams.set("vue", m);
    history.replaceState(history.state, "", url);
    window.scrollTo({ top: 0 });
  };
  const [animated, setAnimated] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [days, setDays] = useState<number | null>(null);
  const [openWork, setOpenWork] = useState<FavoriteWork | null>(null);
  // Ouverture d'une œuvre : la couverture touchée devient celle de la mini-fiche.
  const openWorkFrom = (w: FavoriteWork, el?: HTMLElement | null) => viewTransition({
    kind: "work", from: [[el?.querySelector(".pf-work-cover"), "work-cover"]],
    update: () => flushSync(() => setOpenWork(w)),
  });
  const closeWork = () => {
    const key = openWork ? workKey(openWork) : "";
    viewTransition({
      kind: "work", update: () => flushSync(() => setOpenWork(null)),
      to: () => [[document.querySelector(`[data-work-key="${CSS.escape(key)}"] .pf-work-cover`), "work-cover"]],
    });
  };
  // Réel / anime : les panneaux se redimensionnent au lieu de sauter.
  // Les noms de transition ne sont posés que le temps de l'animation (Safari garde
  // sinon ces blocs en calques séparés, ce qui alourdit le défilement).
  const panelNames = (): [Element | null, string][] => (["real", "anime"] as const).map((k) => [document.querySelector(`.pf-diptych [data-panel="${k}"]`), `pf-panel-${k}`]);
  const changeView = (v: View) => {
    if (v === view) return;
    viewTransition({ kind: "swap", from: panelNames(), update: () => flushSync(() => setView(v)), to: panelNames });
  };
  const [downloading, setDownloading] = useState(false);
  const { notify, Toast } = useShare();

  const accent = rankAccents[member.rank as Rank] ?? "#c9a84c";
  const romaji = rankRomaji[member.rank as Rank];
  const origin = seriesOrigin(member);
  const country = COUNTRIES.find((c) => c.code === member.country);
  const extras = member.extras ?? {};
  const anime = extras.favoriteAnime ?? [];
  const manga = extras.favoriteManga ?? [];
  const music = extras.music ?? [];
  const awards = memberAwards(member);
  const stats = member.stats && STAT_LABELS.some(([k]) => (member.stats[k] ?? 0) > 0) ? member.stats : null;
  const special = member.special && member.special.name && !["—", "Inconnu"].includes(member.special.name) ? member.special : null;
  const hasVideo = !!(member.photoVideo || member.animeVideo);

  // Hauteur de l'en-tête collant, pour placer le sommaire de la fiche juste dessous.
  useEffect(() => {
    const head = document.querySelector<HTMLElement>(".gk-header");
    if (!head) return;
    const set = () => document.documentElement.style.setProperty("--pf-head", `${head.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(head);
    return () => ro.disconnect();
  }, []);

  // Jours avant l'anniversaire : calculés dans le fuseau du visiteur, après montage.
  useEffect(() => {
    const d = getDaysUntil(member.birthday);
    setDays(Number.isFinite(d) ? d : null);
  }, [member.birthday]);

  // Carte en 2K préparée dès que le bouton apparaît à l'écran : sur iPhone, le partage
  // (« Enregistrer l'image ») doit s'ouvrir juste après l'appui, sans attendre le serveur.
  const cardJob = useRef<{ url: string; job: Promise<Blob> } | null>(null);
  const cardIo = useRef<IntersectionObserver | null>(null);
  // Carte classique ou planche de manga, selon le style affiché.
  const activeCard = mode === "planche" ? memberPlancheUrl(member, pouvoirs) : cardUrl;
  const startCard = useCallback(() => {
    // Une carte par adresse : passer au membre suivant (ou à la planche) prépare la sienne.
    if (cardJob.current?.url !== activeCard) {
      const job = fetch(`${activeCard}${activeCard.includes("?") ? "&" : "?"}hd=1`).then((res) => { if (!res.ok) throw new Error(); return res.blob(); });
      job.catch(() => { if (cardJob.current?.job === job) cardJob.current = null; });
      cardJob.current = { url: activeCard, job };
    }
    return cardJob.current.job;
  }, [activeCard]);
  // Observe le bouton dès qu'il apparaît (il peut être affiché après le chargement).
  const cardBtn = useCallback((el: HTMLButtonElement | null) => {
    cardIo.current?.disconnect();
    if (!el || typeof IntersectionObserver === "undefined") return;
    cardIo.current = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { cardIo.current?.disconnect(); void startCard().catch(() => {}); } }, { rootMargin: "300px" });
    cardIo.current.observe(el);
  }, [startCard]);
  useEffect(() => () => cardIo.current?.disconnect(), []);
  const downloadCard = async () => {
    setDownloading(true);
    try {
      const r = await saveImage(await startCard(), `${mode === "planche" ? "planche" : "carte"}-otaku-${fileSlug(member.name)}.jpg`);
      if (r !== "cancelled") notify(saveMessage(r, mode === "planche" ? "Planche" : "Carte"));
    } catch {
      notify("La carte n'a pas pu être générée. Réessaie.");
    } finally {
      setDownloading(false);
    }
  };

  const panels: { key: "real" | "anime"; label: string; src: string; video?: string; pos: string }[] = [
    { key: "real" as const, label: "Réel", src: member.photo, video: member.photoVideo, pos: objectPosition(extras.photoFocus, "50% 20%") },
    { key: "anime" as const, label: "Anime", src: member.animeChar, video: member.animeVideo, pos: objectPosition(extras.animeFocus, "50% 15%") },
  ].filter((p) => p.src);
  const shown = view === "duo" || panels.length < 2 ? panels : panels.filter((p) => p.key === view);

  // Sommaire : seulement les rubriques présentes, numérotées dans l'ordre.
  const sections = [
    awards.length > 0 && { id: "pf-palmares", label: "Palmarès" },
    (stats || special) && { id: "pf-combat", label: "Combat" },
    pouvoirs && { id: "pf-pouvoirs", label: "Pouvoirs" },
    { id: "pf-univers", label: "Univers" },
    music.length > 0 && { id: "pf-musique", label: "Musique" },
  ].filter(Boolean).map((t, i) => ({ ...(t as { id: string; label: string }), n: String(i + 1).padStart(2, "0") }));
  const num = (id: string) => sections.find((t) => t.id === id)?.n ?? "";

  return (
    <div className={`gk-page tone-dark pf-page${mode === "fiche" ? " dz" : ""}`} data-member-page={member.id} style={{ "--gk-accent": accent, "--pf-on": onColor(accent) } as React.CSSProperties}>
      <GuildeHeader activePage="membres" accentColor={accent} tone="dark" />

      {/* Fond de la fiche : portrait anime flouté, lueur à la couleur du rang, trame. */}
      <div className="pf-backdrop" aria-hidden="true">
        {backdrop && <span className="pf-backdrop-img" style={{ backgroundImage: `url(${JSON.stringify(backdrop)})` }} />}
      </div>

      <main className="gk-wrap pf-main" style={{ paddingBottom: "clamp(56px, 9vw, 110px)" }}>
        <nav className="pf-bar" aria-label="Navigation de la fiche">
          <Link href="/#annuaire" className="gk-btn gk-btn--ghost gk-btn--sm">
            <ArrowLeft size={16} aria-hidden="true" /> L&apos;annuaire
          </Link>
          <div className="pf-bar-right">
            {mode === "planche" && <FaceToggle className="pf-face" />}
            <div className="gk-switch pf-mode" role="group" aria-label="Style de la fiche">
              {sheet && <button type="button" aria-pressed={mode === "perso"} onClick={() => changeMode("perso")}><Swords size={15} aria-hidden="true" /> Personnage</button>}
              <button type="button" aria-pressed={mode === "fiche"} onClick={() => changeMode("fiche")}><IdCard size={15} aria-hidden="true" /> Fiche</button>
              <button type="button" aria-pressed={mode === "planche"} onClick={() => changeMode("planche")}><BookOpen size={15} aria-hidden="true" /> <span className="pf-mode-long">Lire en </span>planche</button>
            </div>
            <button type="button" className="gk-btn gk-btn--sm" onClick={() => setShareOpen(true)} aria-haspopup="dialog">
              <Share2 size={16} aria-hidden="true" /> Partager
            </button>
          </div>
        </nav>

        {mode === "perso" && sheet ? (
          <>
            <div className="pf-sheet-bleed">{sheet}</div>
            {music.length > 0 && (
              <section className="pf-section pf-music-sec" aria-labelledby="pf-music-title2">
                <h2 id="pf-music-title2" className="gk-display gk-h3">Sa playlist</h2>
                <MemberMusic tracks={music} owner={member.name.split(" ")[0]} />
              </section>
            )}
            <p className="pl-more-links">
              <button type="button" className="gk-btn gk-btn--ghost gk-btn--sm" onClick={() => { changeMode("fiche"); window.setTimeout(() => document.getElementById("pf-univers")?.scrollIntoView(), 450); }}>
                Tous ses favoris et le détail de la fiche
              </button>
            </p>
          </>
        ) : mode === "planche" ? (
          <>
            <h1 className="gk-sr">{member.name}, planche de manga</h1>
            <MemberPlanche member={member} pouvoirs={pouvoirs} next={next} cut={cut} />
            {music.length > 0 && (
              <section className="pl-page pl-more" aria-labelledby="pl-music-title">
                <div className="pl-p pl-music">
                  <h2 id="pl-music-title" className="gk-display gk-h4">Sa playlist</h2>
                  <MemberMusic tracks={music} owner={member.name.split(" ")[0]} />
                </div>
              </section>
            )}
            <p className="pl-more-links">
              <button type="button" className="gk-btn gk-btn--ghost gk-btn--sm" onClick={() => { changeMode("fiche"); window.setTimeout(() => document.getElementById("pf-univers")?.scrollIntoView(), 450); }}>
                Tous ses favoris et le détail de la fiche
              </button>
            </p>
            <div className="pf-cta pl-cta">
              <button ref={cardBtn} type="button" className="gk-btn" onClick={downloadCard} aria-busy={downloading}>
                <Download size={17} aria-hidden="true" /> {downloading ? "Préparation…" : "Télécharger la planche"}
              </button>
              <button type="button" className="gk-btn gk-btn--ghost" onClick={() => setShareOpen(true)}>
                <Share2 size={17} aria-hidden="true" /> Partager la fiche
              </button>
            </div>
          </>
        ) : (<>
        {/* ── DOSSIER ─────────────────────────────────────────────────── */}
        <section className="pf-hero dz-cover" aria-labelledby="pf-name">
          <div className="pf-portraits dz-photos">
            <span className="dz-clip" aria-hidden="true" />
            {panels.length > 1 && (
              <div className="gk-switch pf-switch" role="group" aria-label="Portraits affichés">
                {(["duo", "real", "anime"] as View[]).map((v) => (
                  <button key={v} type="button" aria-pressed={view === v} onClick={() => changeView(v)}>
                    {v === "duo" ? "Les deux" : v === "real" ? "Réel" : "Anime"}
                  </button>
                ))}
              </div>
            )}
            <div className={`pf-diptych${shown.length === 1 ? " is-single" : ""}`}>
              {shown.map((p, i) => (
                <figure key={p.key} className="pf-panel" data-panel={p.key}>
                  {animated && p.video ? (
                    <VideoPlayer src={p.video} fit="cover" objectPosition={p.pos} fullscreenBtn />
                  ) : (
                    <Image
                      src={p.src}
                      alt={p.key === "real" ? `${member.name}, photo` : `${member.name}, version anime`}
                      fill
                      priority={i === 0}
                      sizes="(max-width: 899px) 50vw, 30vw"
                      style={{ objectFit: "cover", objectPosition: p.pos }}
                    />
                  )}
                  <figcaption className={p.key === "anime" ? "is-accent" : ""}>{p.label}</figcaption>
                </figure>
              ))}
            </div>
            {hasVideo && (
              <button type="button" className="gk-chip pf-anim" aria-pressed={animated} onClick={() => setAnimated((v) => !v)}>
                <Play size={14} aria-hidden="true" /> <span>{animated ? "Portraits fixes" : "Portraits animés"}</span>
              </button>
            )}
          </div>

          {/* Formulaire du registre : chaque ligne est un champ du dossier officiel. */}
          <div className="pf-id dz-form">
            <p className="dz-head"><span>Registre de la Guilde Otaku</span><b>Dossier de mage N° {String(member.id).padStart(3, "0")}</b></p>
            <h1 id="pf-name" className="pf-name" style={{ "--pf-longest": Math.max(...member.name.split(/\s+/).map((w) => w.length), 4) } as React.CSSProperties}>{member.name}</h1>
            {extras.displayNameRomaji && <p className="pf-alias" lang="ja-Latn">dit {extras.displayNameRomaji}</p>}

            <dl className="dz-fields">
              <div className="dz-grade">
                <dt>Grade</dt>
                <dd>
                  <RankEmblem rank={member.rank} className="dz-emblem" />
                  <span>{member.rank}{romaji && <i lang="ja-Latn"> · {romaji}</i>}</span>
                  <RankAnimeLogo rank={member.rank} className="dz-grade-logo" />
                </dd>
              </div>
              {origin && (
                <div className="dz-origin">
                  <dt>Œuvre d&apos;origine du personnage</dt>
                  <dd><OriginLogo origin={origin} label={null} plate /><span>{origin.title}</span></dd>
                </div>
              )}
              {country && (
                <div>
                  <dt>Pays</dt>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <dd><img src={flagUrl(country.code)} alt="" width={22} height={15} /> {country.label}</dd>
                </div>
              )}
              {member.birthday && (
                <div>
                  <dt>Anniversaire</dt>
                  <dd>
                    {member.birthday}
                    {days !== null && <small>{days === 0 ? "aujourd'hui !" : days === 1 ? "demain" : `dans ${days} jours`}</small>}
                  </dd>
                </div>
              )}
              {awards.length > 0 && (
                <div>
                  <dt>Distinctions</dt>
                  <dd><a href="#pf-palmares">{awards[0].title}{awards.length > 1 && <small>et {awards.length - 1} autre{awards.length > 2 ? "s" : ""}</small>}</a></dd>
                </div>
              )}
            </dl>

            {member.bio && (
              <div className="dz-report">
                <p className="dz-report-h">Rapport de la Guilde</p>
                <p className="pf-bio">{member.bio}</p>
              </div>
            )}

            <div className="pf-cta">
              <button ref={cardBtn} type="button" className="gk-btn" onClick={downloadCard} aria-busy={downloading}>
                <Download size={17} aria-hidden="true" /> {downloading ? "Préparation…" : "Télécharger sa carte"}
              </button>
              <button type="button" className="gk-btn gk-btn--ghost" onClick={() => setShareOpen(true)}>
                <Share2 size={17} aria-hidden="true" /> Partager la fiche
              </button>
            </div>
            <span className="dz-stamp" aria-hidden="true"><b>Guilde Otaku</b><i>Registre</i><b>{member.rank}</b></span>
          </div>
        </section>

        <nav className="pf-tabs" aria-label="Sommaire de la fiche">
          {sections.map((t) => <a key={t.id} href={`#${t.id}`}><b>{t.n}</b>{t.label}</a>)}
        </nav>

        <MemberBadges id={member.id} />

        {awards.length > 0 && (
          <section id="pf-palmares" className="pf-section" aria-labelledby="pf-palmares-title" data-gk-motion="">
            <SectionHead n={num("pf-palmares")} id="pf-palmares-title" romaji="Kunshō" fr="Palmarès" />
            <MemberAwards awards={awards} />
          </section>
        )}

        {(stats || special) && (
          <section id="pf-combat" className="pf-section pf-power" aria-labelledby="pf-power-title" data-gk-motion="">
            <SectionHead n={num("pf-combat")} id="pf-power-title" romaji="Tatakai" fr="Fiche de combat" />
            <div className="pf-power-grid">
              {stats && (
                <dl className="pf-stats">
                  {STAT_LABELS.map(([k, label]) => (
                    <div key={k}>
                      <dt>{label}</dt>
                      <dd>
                        <span className="pf-seg" aria-hidden="true">
                          {Array.from({ length: 20 }, (_, i) => <i key={i} className={i < Math.round(Math.min(100, member.stats[k] ?? 0) / 5) ? "is-on" : ""} />)}
                        </span>
                        <b>{member.stats[k] ?? 0}</b>
                        <span className="pf-grade">{grade(member.stats[k] ?? 0)}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {special && (
                <div className="gk-panel pf-special">
                  <p className="pf-kicker"><Zap size={14} aria-hidden="true" /> Attaque spéciale</p>
                  <p className="pf-special-name">{special.name}</p>
                  <span className="pf-special-bolt" aria-hidden="true"><Zap size={88} /></span>
                  {special.effect && special.effect !== "—" && <p className="gk-body">{special.effect}</p>}
                </div>
              )}
            </div>
          </section>
        )}

        {pouvoirs && (
          <section id="pf-pouvoirs" className="pf-section" aria-labelledby="pf-pouvoirs-title" data-gk-motion="">
            <SectionHead n={num("pf-pouvoirs")} id="pf-pouvoirs-title" romaji="Chikara" fr="Bankai et territoire" hand="imaginés par la Guilde" />
            <div className="pf-power-grid pf-pouvoirs">
              <div className="gk-panel pf-special">
                <p className="pf-kicker"><Flame size={14} aria-hidden="true" /> Bankai</p>
                <p className="pf-special-name" lang="ja-Latn">{pouvoirs.bankai.nom}</p>
                <p className="pf-pouvoir-sens">{pouvoirs.bankai.sens}</p>
                <p className="gk-body">{pouvoirs.bankai.effet}</p>
              </div>
              <div className="gk-panel pf-special pf-domaine">
                <p className="pf-kicker"><Zap size={14} aria-hidden="true" /> Extension du territoire</p>
                <p className="pf-special-name" lang="ja-Latn">{pouvoirs.domaine.nom}</p>
                <p className="pf-pouvoir-sens">{pouvoirs.domaine.sens}</p>
                <p className="gk-body">{pouvoirs.domaine.effet}</p>
              </div>
            </div>
          </section>
        )}

        {/* ── SON UNIVERS ─────────────────────────────────────────────── */}
        <section id="pf-univers" className="pf-section" aria-labelledby="pf-universe" data-gk-motion="">
          <SectionHead n={num("pf-univers")} id="pf-universe" romaji="Sekai" fr="Son univers" hand={`ce qui fait vibrer ${member.name.split(" ")[0]}`} />
          <Favorites title="Suki na anime" fr="Anime préférés" works={anime} onOpen={openWorkFrom} />
          <TrailerReel works={anime} name={member.name.split(" ")[0]} />
          <Favorites title="Suki na manga" fr="Mangas préférés" works={manga} onOpen={openWorkFrom} />
        </section>

        {music.length > 0 && (
          <section id="pf-musique" className="pf-section pf-music-sec" aria-labelledby="pf-music-title" data-gk-motion="">
            <SectionHead n={num("pf-musique")} id="pf-music-title" romaji="Ongaku" fr="Sa playlist" />
            <MemberMusic tracks={music} owner={member.name.split(" ")[0]} />
          </section>
        )}

        <MemberActivity id={member.id} firstName={member.name.split(" ")[0]}
          head={<SectionHead n={String(sections.length + 1).padStart(2, "0")} id="pf-activity-title" romaji="Katsudō" fr="Son activité" hand="dans les jeux et les votes" />} />
        </>)}

        {(prev || next) && (
          <nav className="pf-pager" aria-label="Autres membres">
            {prev ? <NeighborLink n={prev} dir="prev" /> : <span />}
            {next ? <NeighborLink n={next} dir="next" /> : <span />}
          </nav>
        )}
      </main>

      {openWork && <WorkSheet key={workKey(openWork)} work={openWork} chronique={chroniques[workKey(openWork)]} onClose={closeWork} />}
      <ShareSheet member={member} open={shareOpen} onClose={() => setShareOpen(false)} />
      <Toast />
    </div>
  );
}

/** Note dérivée de la valeur affichée (aucune donnée ajoutée). */
const grade = (v: number) => (v >= 90 ? "S" : v >= 75 ? "A" : v >= 60 ? "B" : v >= 40 ? "C" : "D");

function SectionHead({ n, id, romaji, fr, hand }: { n: string; id: string; romaji: string; fr: string; hand?: string }) {
  return (
    <header className="pf-sec-head">
      <span className="pf-sec-n" aria-hidden="true"><small>Pièce</small>{n}</span>
      <h2 id={id} className="pf-sec-title"><RomajiLabel romaji={romaji} fr={fr} /></h2>
      {hand && <span className="gk-hand pf-sec-hand">{hand}</span>}
    </header>
  );
}

type OpenWork = (w: FavoriteWork, el?: HTMLElement | null) => void;

function Favorites({ title, fr, works, onOpen }: { title: string; fr: string; works: FavoriteWork[]; onOpen: OpenWork }) {
  const [all, setAll] = useState(false);
  const top = featuredWorks(works);
  const rest = works.filter((w) => !top.includes(w));
  return (
    <div className="pf-fav">
      <h3 className="pf-h3"><RomajiLabel romaji={title} fr={fr} inline /></h3>
      {works.length === 0 ? (
        <p className="pf-empty">Ses coups de cœur arrivent bientôt.</p>
      ) : (
        <>
          <ol className="pf-fav-top gk-stagger">
            {top.map((w, i) => (
              <li key={workKey(w)} style={{ "--i": i } as React.CSSProperties}>
                <WorkCard work={w} onOpen={onOpen} big />
              </li>
            ))}
          </ol>
          {rest.length > 0 && (
            <>
              {all && (
                <ol className="pf-fav-rest">
                  {rest.map((w) => <li key={workKey(w)}><WorkCard work={w} onOpen={onOpen} /></li>)}
                </ol>
              )}
              <button type="button" className="gk-btn gk-btn--ghost gk-btn--sm" style={{ marginTop: 14 }} onClick={() => setAll((v) => !v)} aria-expanded={all}>
                {all ? "Voir seulement les coups de cœur" : `Voir les ${works.length} titres`}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}

/** Jaquette officielle telle quelle ; repli neutre si l'URL est absente ou ne charge pas. */
function WorkCover({ work }: { work: FavoriteWork }) {
  const [failed, setFailed] = useState(false);
  // L'image rendue côté serveur peut échouer avant l'hydratation : l'événement
  // `error` est alors perdu. On vérifie donc son état quand React la rattache.
  const checkBroken = (el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  };
  if (!work.coverUrl || failed) {
    return (
      <span className="pf-work-nocover" aria-hidden="true">
        <b>{workTitle(work).slice(0, 1).toUpperCase()}</b>
        <small>{work.kind === "ANIME" ? "Anime" : "Manga"}</small>
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={checkBroken} src={work.coverUrl} alt="" width={112} height={168} loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}

function WorkCard({ work, onOpen, big = false }: { work: FavoriteWork; onOpen: OpenWork; big?: boolean }) {
  const title = workTitle(work);
  const sub = workSubtitle(work);
  return (
    <button type="button" className={`pf-work${big ? " is-big" : ""}`} data-work-key={workKey(work)} onClick={(e) => onOpen(work, e.currentTarget)} aria-label={`${title}${sub ? `, ${sub}` : ""}. Ouvrir la mini-fiche.`}>
      <span className="pf-work-cover">
        <WorkCover work={work} />
      </span>
      <span className="pf-work-body">
        {(work.format || work.year) && <span className="pf-work-meta">{[work.format && FORMAT_LABEL[work.format], work.year].filter(Boolean).join(" · ")}</span>}
        <strong>{title}</strong>
        {sub && <small>{sub}</small>}
        {big && (work.personalNote ? <em>« {work.personalNote} »</em> : work.synopsis ? <span className="pf-work-syn">{work.synopsis}</span> : null)}
      </span>
    </button>
  );
}


function NeighborLink({ n, dir }: { n: ProfileNeighbor; dir: "prev" | "next" }) {
  const router = useRouter();
  const href = `/membres/${n.id}`;
  // Fiche voisine préchargée en entier dès l'arrivée : le passage est immédiat.
  useEffect(() => { router.prefetch(href); }, [router, href]);
  return (
    <Link href={href} prefetch data-vt-own className={`pf-neighbor is-${dir}`} rel={dir} onClick={(e) => {
      // Passage d'une fiche à l'autre : le dossier glisse dans la direction choisie.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      viewTransition({ kind: dir === "next" ? "page-next" : "page-prev", update: async () => { router.push(href); await waitFor(`[data-member-page="${n.id}"]`, 450); } });
    }}>
      {dir === "prev" && <ChevronLeft size={20} aria-hidden="true" />}
      {n.image && (
        <span className="pf-neighbor-img">
          <Image src={n.image} alt="" fill sizes="56px" style={{ objectFit: "cover", objectPosition: "50% 15%" }} />
        </span>
      )}
      <span>
        <small>{dir === "prev" ? "Membre précédent" : "Membre suivant"}</small>
        <strong>{n.name}</strong>
      </span>
      {dir === "next" && <ChevronRight size={20} aria-hidden="true" />}
    </Link>
  );
}
