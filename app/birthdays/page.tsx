"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { optimizedSrc } from "../../lib/img";
import { CalendarDays, ChevronLeft, ChevronRight, List, PartyPopper, Share2, Sword, User } from "lucide-react";
import { Member, Rank } from "../../data/members";
import MemberQuickView from "../components/MemberQuickView";
import GuildeHeader from "../components/GuildeHeader";
import { rankAccents } from "../config/ranks";
import { parseBirthday } from "../types";
import { fetchMembers } from "../utils/dataAdapter";
import { countdownTo, daysUntil, nextOccurrence, occurrenceIn } from "../utils/birthdays";
import { useShare } from "../hooks/useShare";
import { zodiacOf } from "../../lib/zodiac";
import "./birthdays.css";
import "./birthdays-v3.css";
import "./birthdays-v4.css";
import "./fete.css";

type ViewMode = "real" | "anime";
type Layout = "liste" | "calendrier";

const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const MONTHS_SHORT = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];
const DOW = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

// Chaque mois garde sa couleur et son ambiance (claire ou sombre).
const monthThemes: Record<number, { accent: string; dark: boolean }> = {
  1: { accent: "#60a5fa", dark: true },  2: { accent: "#f472b6", dark: true },
  3: { accent: "#4ade80", dark: false }, 4: { accent: "#fb923c", dark: false },
  5: { accent: "#f59e0b", dark: false }, 6: { accent: "#c9a84c", dark: true },
  7: { accent: "#f87171", dark: true },  8: { accent: "#fbbf24", dark: true },
  9: { accent: "#a78bfa", dark: true },  10: { accent: "#f97316", dark: true },
  11: { accent: "#94a3b8", dark: false }, 12: { accent: "#34d399", dark: false },
};

type Dated = Member & { day: number; month: number; daysUntil: number };

const CONFETTI_KEY = "guilde-confettis";

/** Compte à rebours isolé : lui seul se redessine chaque seconde. */
/** Guirlande d'ampoules de la salle de guilde (dessin original) : deux festons, lumière chaude.
 *  Référence : fairy-tail/ft-salle-guilde (design/references). */
function Lights({ n = 22 }: { n?: number }) {
  const W = 1200, sag = 70;
  const y = (x: number) => { const t = (x % (W / 2)) / (W / 2); return 18 + Math.sin(t * Math.PI) * sag; };
  return (
    <svg className="bf-lights" viewBox={`0 0 ${W} 120`} preserveAspectRatio="none" aria-hidden="true">
      <path d={`M0 18 Q${W / 4} ${18 + sag * 2} ${W / 2} 18 Q${(3 * W) / 4} ${18 + sag * 2} ${W} 18`} fill="none" stroke="#2a1a12" strokeWidth="2.5" />
      {Array.from({ length: n }, (_, i) => {
        const x = ((i + 0.5) * W) / n;
        return <g key={i}><rect x={x - 3} y={y(x) - 2} width="6" height="7" fill="#2a1a12" /><ellipse className="bf-bulb" cx={x} cy={y(x) + 13} rx="6.5" ry="9" style={{ animationDelay: `${(i * 0.37) % 3}s` }} /></g>;
      })}
    </svg>
  );
}

function Countdown({ target }: { target: Date }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const c = countdownTo(target, now);
  const cells: [number, string][] = [[c.days, c.days > 1 ? "jours" : "jour"], [c.hours, "heures"], [c.minutes, "min"], [c.seconds, "sec"]];
  return (
    <div className="bd-count" role="timer" aria-label={`Dans ${c.days} jours, ${c.hours} heures et ${c.minutes} minutes`}>
      {cells.map(([v, label]) => (
        <div key={label} aria-hidden="true">
          <b>{String(v).padStart(2, "0")}</b>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

/** Places de la photo de groupe : [centre x %, haut y %, largeur %, rang de profondeur 1 (fond) à 3 (devant)]. */
const CROWD_SLOTS: [number, number, number, number][] = [
  [17, 30, 15, 2], [83, 28, 15, 2], [30, 9, 12, 1], [70, 10, 12, 1], [8, 52, 17, 3], [92, 50, 17, 3],
  [50, 3, 11, 1], [43, 14, 11, 1], [57, 13, 11, 1], [16, 8, 12, 1], [84, 9, 12, 1], [5, 30, 13, 2], [95, 31, 13, 2],
];

export default function BirthdaysPage() {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [today, setToday] = useState(() => new Date());
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const closeMember = useCallback(() => setSelectedMember(null), []);
  const [activeMonth, setActiveMonth] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("anime");
  const [layout, setLayout] = useState<Layout>("liste");
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth() + 1);
  const [confettiOn, setConfettiOn] = useState(true);
  const { share, Toast } = useShare();
  const [wish, setWish] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchMembers().then((list) => { if (!cancelled) setMembers(list); });
    try { if (localStorage.getItem(CONFETTI_KEY) === "off") setConfettiOn(false); } catch {}
    return () => { cancelled = true; };
  }, []);

  // Le jour change à minuit : on revérifie chaque minute
  useEffect(() => {
    const t = setInterval(() => {
      const n = new Date();
      setToday((prev) => (prev.toDateString() === n.toDateString() ? prev : n));
    }, 60_000);
    return () => clearInterval(t);
  }, []);

  const dated = useMemo<Dated[]>(() => (members ?? []).flatMap((m) => {
    const p = parseBirthday(m.birthday);
    return p ? [{ ...m, day: p.day, month: p.month, daysUntil: daysUntil(p.day, p.month, today) }] : [];
  }), [members, today]);

  const byMonth = useMemo(() => {
    const map: Record<number, Dated[]> = {};
    for (let i = 1; i <= 12; i++) map[i] = [];
    dated.forEach((m) => map[m.month].push(m));
    Object.values(map).forEach((arr) => arr.sort((a, b) => a.day - b.day));
    return map;
  }, [dated]);

  const soonest = useMemo(() => {
    if (!dated.length) return [];
    const min = Math.min(...dated.map((m) => m.daysUntil));
    return dated.filter((m) => m.daysUntil === min);
  }, [dated]);
  const isToday = soonest[0]?.daysUntil === 0;
  const upcoming = useMemo(
    () => [...dated].filter((m) => m.daysUntil > (isToday ? 0 : soonest[0]?.daysUntil ?? 0)).sort((a, b) => a.daysUntil - b.daysUntil).slice(0, 4),
    [dated, isToday, soonest]
  );

  // La guilde réunie autour du membre fêté : jusqu'à 13 autres membres, ordre stable.
  const crowd = useMemo(() => {
    const ids = new Set(soonest.map((m) => m.id));
    return (members ?? []).filter((m) => !ids.has(m.id) && (m.animeChar || m.photo)).sort((a, b) => ((a.id * 7919) % 97) - ((b.id * 7919) % 97)).slice(0, 13);
  }, [members, soonest]);

  const currentMonth = today.getMonth() + 1;
  const orderedMonths = Array.from({ length: 12 }, (_, i) => ((currentMonth - 1 + i) % 12) + 1);
  const themeMonth = layout === "calendrier" ? calMonth : activeMonth ?? currentMonth;
  const theme = monthThemes[themeMonth];

  const celebrate = useCallback(async () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const confetti = (await import("canvas-confetti")).default;
    const colors = [theme.accent, "#c9a84c", "#f3eee2", "#d7332b"];
    confetti({ particleCount: 90, spread: 75, origin: { x: 0.2, y: 0.75 }, angle: 60, colors, disableForReducedMotion: true });
    confetti({ particleCount: 90, spread: 75, origin: { x: 0.8, y: 0.75 }, angle: 120, colors, disableForReducedMotion: true });
  }, [theme.accent]);

  // Une seule salve automatique le jour J, si les confettis sont activés
  useEffect(() => {
    if (!isToday || !confettiOn) return;
    const t = setTimeout(celebrate, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isToday]);

  const toggleConfetti = () => {
    setConfettiOn((on) => {
      try { localStorage.setItem(CONFETTI_KEY, on ? "off" : "on"); } catch {}
      return !on;
    });
  };

  const portrait = (m: Member) => (viewMode === "anime" ? m.animeChar || m.photo : m.photo || m.animeChar);
  const whenLabel = (d: number) => (d === 0 ? "Aujourd'hui" : d === 1 ? "Demain" : `J-${d}`);
  const shareBirthday = (list: Dated[]) => share({
    title: `Anniversaire de ${list.map((m) => m.name).join(" & ")}`,
    text: list[0].daysUntil === 0
      ? `Aujourd'hui, la Guilde fête ${list.map((m) => m.name).join(" & ")} !`
      : `${list.map((m) => m.name).join(" & ")} : anniversaire le ${list[0].day} ${MONTHS[list[0].month - 1].toLowerCase()}.`,
    url: `/membres/${list[0].id}`,
  });

  // Grille du calendrier : mois affiché dans le cycle des 12 prochains mois
  const calYear = calMonth >= currentMonth ? today.getFullYear() : today.getFullYear() + 1;
  const calCells = useMemo(() => {
    const first = new Date(calYear, calMonth - 1, 1);
    const lead = (first.getDay() + 6) % 7; // lundi en premier
    const count = new Date(calYear, calMonth, 0).getDate();
    const people: Record<number, Dated[]> = {};
    byMonth[calMonth].forEach((m) => {
      const d = occurrenceIn(calYear, m.day, m.month).getDate();
      (people[d] ??= []).push(m);
    });
    const cells: { day: number | null; people: Dated[] }[] = [];
    for (let i = 0; i < lead; i++) cells.push({ day: null, people: [] });
    for (let d = 1; d <= count; d++) cells.push({ day: d, people: people[d] ?? [] });
    while (cells.length % 7) cells.push({ day: null, people: [] });
    return cells;
  }, [calYear, calMonth, byMonth]);

  const loading = members === null;
  const visibleMonths = activeMonth ? [activeMonth] : orderedMonths;
  const hasLeapling = dated.some((m) => m.month === 2 && m.day === 29);

  return (
    <div
      className={`gk-page tone-${theme.dark ? "dark" : "light"}`}
      style={{ "--gk-accent": theme.accent, transition: "background 400ms, color 400ms" } as React.CSSProperties}
    >
      <GuildeHeader activePage="birthdays" accentColor={theme.accent} tone={theme.dark ? "dark" : "light"} />

      <main className="gk-wrap" style={{ maxWidth: 1120, paddingBottom: "clamp(56px, 9vw, 110px)" }}>
        {loading ? (
          <div role="status" aria-label="Chargement des anniversaires">
            <div className="gk-skel" style={{ height: 300 }} />
            {Array.from({ length: 5 }, (_, i) => <div key={i} className="gk-skel" style={{ height: 76, marginTop: 10 }} />)}
          </div>
        ) : dated.length === 0 ? (
          <div className="gk-empty">
            <div className="gk-empty-glyph" aria-hidden="true">Koyomi</div>
            <h3>Le calendrier est vide</h3>
            <p>Aucune date d&apos;anniversaire n&apos;a pu être chargée. Recharge la page dans un instant.</p>
          </div>
        ) : (
          <>
            {/* ── LA FÊTE DE GUILDE ───────────────────────────────────────
                Cible : design/cibles/anniversaires.md. La guilde réunie en arc autour du membre
                fêté (référence ft2-groupe-guilde), salle chaude et guirlande (ft-salle-guilde),
                nom doré (ft-requete-terminee). */}
            <section className={`bf${isToday ? " is-today" : ""}`} aria-label={isToday ? "Anniversaire du jour" : "Prochain anniversaire"}
              style={{ "--bd-acc": rankAccents[soonest[0].rank as Rank] ?? "#c9a84c" } as React.CSSProperties}>
              <Lights />
              <div className="bf-stage">
                <ul className="bf-crowd" aria-hidden="true">
                  {crowd.map((m, i) => (
                    <li key={m.id} className={`d-${CROWD_SLOTS[i][3]}`} style={{ "--x": `${CROWD_SLOTS[i][0]}%`, "--y": `${CROWD_SLOTS[i][1]}%`, "--w": `${CROWD_SLOTS[i][2]}%`, "--t": `${((i * 37) % 7) - 3}deg`, "--rk": rankAccents[m.rank as Rank] ?? "#c9a84c" } as React.CSSProperties}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {portrait(m) && <img src={optimizedSrc(portrait(m), 192)} alt="" loading="lazy" />}
                    </li>
                  ))}
                </ul>
                <div className={`bf-hosts n-${Math.min(soonest.length, 3)}`}>
                  {soonest.slice(0, 3).map((m) => (
                    <button key={m.id} type="button" className="bf-host" onClick={() => setSelectedMember(m)} aria-label={`Ouvrir la fiche de ${m.name}`} style={{ "--rk": rankAccents[m.rank as Rank] ?? "#c9a84c" } as React.CSSProperties}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {portrait(m) && <img key={viewMode} className="gk-wipe-in" src={optimizedSrc(portrait(m), 640)} alt="" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bf-body">
                <p className="bf-kicker"><span>{isToday ? "Iwai" : "Tanjōbi"}</span>{isToday ? "Ce soir, la guilde fête" : "La guilde prépare la fête de"}</p>
                <h1 className="bf-name">{soonest.map((m) => m.name).join(" & ")}</h1>
                <p className="bf-date">
                  <b>{soonest[0].day} {MONTHS[soonest[0].month - 1].toLowerCase()}</b>
                  <span>{[...new Set(soonest.map((m) => m.rank))].join(" et ")} · {zodiacOf(soonest[0].day, soonest[0].month)}</span>
                </p>
                {isToday ? <p className="bf-shout">Joyeux anniversaire !</p> : <Countdown target={nextOccurrence(soonest[0].day, soonest[0].month, today)} />}
                <div className="bf-actions">
                  {isToday && (
                    <button type="button" className="gk-btn gk-btn--ink" onClick={celebrate}>
                      <PartyPopper size={17} aria-hidden="true" /> Lancer les confettis
                    </button>
                  )}
                  <button type="button" className="gk-btn" onClick={() => setSelectedMember(soonest[0])}>Voir la fiche</button>
                  <button type="button" className="gk-btn gk-btn--ghost" onClick={() => shareBirthday(soonest)}>
                    <Share2 size={16} aria-hidden="true" /> Partager
                  </button>
                </div>
                {/* Carte de vœux : un billet sur parchemin. Le message part avec le lien de la
                    fiche (partage ou copie), rien n'est enregistré sur le site. */}
                <form className="bf-wish" onSubmit={(e) => { e.preventDefault(); share({ title: `Vœux pour ${soonest[0].name}`, text: wish.trim() || `Joyeux anniversaire ${soonest[0].name} !`, url: `/membres/${soonest[0].id}` }); }}>
                  <label htmlFor="bd-wish-text">Un mot pour {soonest.map((m) => m.name.split(" ")[0]).join(" & ")}</label>
                  <div className="bd-wish-row">
                    <input id="bd-wish-text" className="gk-input" maxLength={160} placeholder={isToday ? "Joyeux anniversaire !" : "Un mot pour le jour J…"} value={wish} onChange={(e) => setWish(e.target.value)} />
                    <button type="submit" className="gk-btn gk-btn--ink">Envoyer</button>
                  </div>
                  <small>Le message est partagé avec le lien de sa fiche (rien n&apos;est publié sur le site).</small>
                </form>
                {isToday && (
                  <label className="bf-confetti">
                    <input type="checkbox" checked={confettiOn} onChange={toggleConfetti} />
                    Confettis automatiques à l&apos;ouverture
                  </label>
                )}
              </div>
            </section>

            {upcoming.length > 0 && (
              <section className="bf-next" aria-labelledby="bd-next-title">
                <h2 id="bd-next-title" className="bf-h2">Les prochaines fêtes</h2>
                <ol>
                  {upcoming.map((m) => (
                    <li key={m.id} style={{ "--rk": rankAccents[m.rank as Rank] ?? "#c9a84c" } as React.CSSProperties}>
                      <button type="button" onClick={() => setSelectedMember(m)} aria-label={`${m.name}, le ${m.day} ${MONTHS[m.month - 1].toLowerCase()}. ${whenLabel(m.daysUntil)}. Ouvrir la fiche.`}>
                        <span className="bf-inv-date" aria-hidden="true"><b>{String(m.day).padStart(2, "0")}</b>{MONTHS_SHORT[m.month - 1]}</span>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <span className="bf-inv-face">{portrait(m) && <img src={optimizedSrc(portrait(m), 160)} alt="" loading="lazy" />}</span>
                        <strong>{m.name}</strong>
                        <small>{m.rank}</small>
                        <span className="bf-inv-when">{whenLabel(m.daysUntil)}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <header className="bf-year-head">
              <h2 className="bf-h2">L&apos;année de la guilde</h2>
              <p>Nous sommes le {today.getDate()} {MONTHS[today.getMonth()].toLowerCase()}. Chaque mois, ses bougies.</p>
            </header>

            {/* ── OUTILS ──────────────────────────────────────────────── */}
            <div className="bd-tools">
              <div className="gk-switch" role="group" aria-label="Affichage">
                <button type="button" aria-pressed={layout === "liste"} onClick={() => setLayout("liste")}>
                  <List size={16} aria-hidden="true" /> Liste
                </button>
                <button type="button" aria-pressed={layout === "calendrier"} onClick={() => setLayout("calendrier")}>
                  <CalendarDays size={16} aria-hidden="true" /> Calendrier
                </button>
              </div>
              <div className="gk-switch" role="group" aria-label="Type de portrait">
                <button type="button" aria-pressed={viewMode === "real"} onClick={() => setViewMode("real")}>
                  <User size={16} aria-hidden="true" /> Réel
                </button>
                <button type="button" aria-pressed={viewMode === "anime"} onClick={() => setViewMode("anime")}>
                  <Sword size={16} aria-hidden="true" /> Anime
                </button>
              </div>
            </div>

            {layout === "liste" ? (
              <>
                <div className="gk-chips gk-chips--wrap" role="group" aria-label="Filtrer par mois" style={{ marginTop: 18 }}>
                  <button type="button" className="gk-chip" aria-pressed={activeMonth === null} onClick={() => setActiveMonth(null)}>
                    <span>Toute l&apos;année</span>
                  </button>
                  {orderedMonths.map((mo) => byMonth[mo].length > 0 && (
                    <button
                      key={mo}
                      type="button"
                      className="gk-chip"
                      aria-pressed={activeMonth === mo}
                      onClick={() => setActiveMonth(activeMonth === mo ? null : mo)}
                      aria-label={`${MONTHS[mo - 1]}, ${byMonth[mo].length} anniversaires`}
                    >
                      <span>{MONTHS_SHORT[mo - 1]} <small>{byMonth[mo].length}</small></span>
                    </button>
                  ))}
                </div>

                <div key={activeMonth ?? "all"} className="gk-stagger bf-book">
                  {visibleMonths.map((mo, i) => byMonth[mo].length > 0 && (
                    <section data-gk-motion="reveal" key={mo} className={`bd-month${mo === currentMonth ? " is-now" : ""}`} style={{ "--i": i } as React.CSSProperties} aria-labelledby={`bd-m-${mo}`}>
                      <div className="bd-month-head">
                        <h2 id={`bd-m-${mo}`} style={{ color: mo === currentMonth ? "var(--gk-accent-text)" : undefined }}>{MONTHS[mo - 1]}</h2>
                        {mo === currentMonth && <span className="gk-tag gk-tag--solid">Ce mois-ci</span>}
                        <span className="bd-n">{byMonth[mo].length} {byMonth[mo].length > 1 ? "membres" : "membre"}</span>
                      </div>
                      <ul className="bd-rows">
                        {byMonth[mo].map((m) => <Row key={m.id} m={m} src={portrait(m)} label={whenLabel(m.daysUntil)} onOpen={() => setSelectedMember(m)} />)}
                      </ul>
                    </section>
                  ))}
                </div>
              </>
            ) : (
              <section data-gk-motion="reveal" aria-label={`Calendrier de ${MONTHS[calMonth - 1]} ${calYear}`}>
                <div className="bd-cal-head">
                  <button type="button" className="gk-icon-btn" onClick={() => setCalMonth((m) => (m === 1 ? 12 : m - 1))} aria-label="Mois précédent">
                    <ChevronLeft size={20} aria-hidden="true" />
                  </button>
                  <h2 aria-live="polite">{MONTHS[calMonth - 1]} <span style={{ color: "var(--gk-faint)" }}>{calYear}</span></h2>
                  <button type="button" className="gk-icon-btn" onClick={() => setCalMonth((m) => (m === 12 ? 1 : m + 1))} aria-label="Mois suivant">
                    <ChevronRight size={20} aria-hidden="true" />
                  </button>
                </div>
                <div className="bd-cal" key={calMonth}>
                  {DOW.map((d) => <div key={d} className="bd-cal-dow" aria-hidden="true">{d}</div>)}
                  {calCells.map((c, i) => {
                    const isNow = c.day === today.getDate() && calMonth === currentMonth && calYear === today.getFullYear();
                    return (
                      <div key={i} className={`bd-cell${c.day ? "" : " is-out"}${c.people.length ? " has" : ""}${isNow ? " is-now" : ""}`}>
                        {c.day && <span className="bd-cell-n">{c.day}</span>}
                        {c.people.length > 0 && (
                          <div className="bd-cell-people">
                            {c.people.map((m) => (
                              <button key={m.id} type="button" className="no-min" onClick={() => setSelectedMember(m)} aria-label={`${m.name}, le ${c.day} ${MONTHS[calMonth - 1].toLowerCase()}`} title={m.name}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                {portrait(m) && <img src={optimizedSrc(portrait(m), 192)} alt="" loading="lazy" />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {byMonth[calMonth].length === 0 ? (
                  <p className="gk-body" style={{ marginTop: 18 }}>Personne ne fête son anniversaire en {MONTHS[calMonth - 1].toLowerCase()}.</p>
                ) : (
                  <div className="bd-cal-names">
                    {byMonth[calMonth].map((m) => (
                      <button key={m.id} type="button" className="gk-chip" onClick={() => setSelectedMember(m)}>
                        <span><small>{m.day}</small> {m.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {hasLeapling && (
              <p className="bd-leap">Les anniversaires du 29 février se fêtent le 28 les années non bissextiles.</p>
            )}
          </>
        )}
      </main>

      <MemberQuickView member={selectedMember} onClose={closeMember} viewMode={viewMode} />
      <Toast />
    </div>
  );
}

function Row({ m, src, label, onOpen, showMonth = false }: { m: Dated; src: string; label: string; onOpen: () => void; showMonth?: boolean }) {
  const rk = rankAccents[m.rank as Rank] ?? "#c9a84c";
  return (
    <li>
      <button
        type="button"
        className={`bd-row${m.daysUntil === 0 ? " is-today" : ""}`}
        onClick={onOpen}
        aria-label={`${m.name}, ${m.rank}, le ${m.day} ${MONTHS[m.month - 1].toLowerCase()}. ${label}. Ouvrir la fiche.`}
      >
        <span className="bd-day" aria-hidden="true">{String(m.day).padStart(2, "0")}</span>
        <span className="bd-avatar" style={{ borderColor: rk }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {src && <img src={optimizedSrc(src, 128)} alt="" loading="lazy" />}
        </span>
        <span className="bd-who">
          <strong>{m.name}</strong>
          <small>{showMonth ? `${MONTHS[m.month - 1]}, ${m.rank}` : m.rank} · {zodiacOf(m.day, m.month)}</small>
        </span>
        <span className={`bd-when${m.daysUntil > 0 && m.daysUntil <= 7 ? " is-soon" : ""}`}>{label}</span>
      </button>
    </li>
  );
}
