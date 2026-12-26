"use client";
// Mode cérémonie : mise en scène plein écran pour une diffusion en direct, un partage d'écran ou
// un grand écran. Réservé au propriétaire (le serveur exige la session admin ET la session
// propriétaire). Aucun décompte ; un pourcentage n'apparaît que si le propriétaire l'a publié.
// Déroulé, toujours manuel : ouverture, puis pour chaque catégorie présentation, nommés un à un,
// tension (roulement), révélation ; enfin le palmarès récapitulatif et ses visuels.
// Contrôle : flèches, espace, Entrée, Début/Fin ; F plein écran ; R anime ou réel ; S son ;
// M coupe tout le son ; H aide. Au doigt : toucher à droite ou à gauche, balayer.
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import type { Face } from "../../awards/face";
import type { Nominee } from "../../../lib/awards/types";
import type { PublicMember, PublicWinner } from "../../../lib/awards/public";
import { Emblem, FaceImg, NomineeArt, PodiumList, type FaceData } from "../../awards/parts";
import { AwardsLogo, AwardsSeal } from "../../awards/identity";
import { joinNames } from "../../../lib/awards/engine";
import { editionInk } from "../../../lib/awards/seal";
import { familyOfCategory } from "../../../lib/awards/families";
import { api, ApiError } from "../api";
import VoiceNotePlayer from "../../components/VoiceNotePlayer";
import { CeremonySound, DEFAULT_SOUND, hasTracks, loadSound, PHASE_HINT, PHASE_LABEL, PHASES, safeMusicUrl, saveSound, type Phase, type SoundSettings } from "./sound";
import "../../awards/awards.css";
import "./ceremonie.css";

type CerWinner = PublicWinner & { published: boolean };
/** ready : un résultat est validé. Le lauréat lui-même n'est jamais dans la séquence chargée. */
interface CerCategory { id: number; slug: string; title: string; question: string; description: string; emblem: string; kind: string; nominees: Nominee[]; ready: boolean; config?: { family?: string; honorary?: boolean } }
interface CerReveal { winner: CerWinner | null; members: PublicMember[] }
interface CerData { edition: { slug: string; title: string; year: number; accent: string; romaji: string; tagline: string }; categories: CerCategory[]; members: PublicMember[] }

type Slide =
  | { t: "open" }
  | { t: "cat"; c: CerCategory; n: number }
  | { t: "noms"; c: CerCategory; n: number; shown: number }
  | { t: "suspense"; c: CerCategory; n: number }
  | { t: "reveal"; c: CerCategory; n: number }
  | { t: "pending"; c: CerCategory; n: number }
  | { t: "close" };

/** Chaque nommé est une étape : il apparaît à l'appui suivant, jamais tout seul. */
function slidesOf(d: CerData): Slide[] {
  const out: Slide[] = [{ t: "open" }];
  d.categories.forEach((c, i) => {
    const n = i + 1;
    out.push({ t: "cat", c, n });
    // Hommage : une seule page de remise, sans nommés ni enveloppe.
    if (c.config?.honorary) return;
    for (let k = 1; k <= c.nominees.length; k++) out.push({ t: "noms", c, n, shown: k });
    if (c.ready) out.push({ t: "suspense", c, n }, { t: "reveal", c, n });
    else out.push({ t: "pending", c, n });
  });
  out.push({ t: "close" });
  return out;
}

/** Musique de chaque écran. */
function phaseOf(s: Slide): Phase {
  if (s.t === "open") return "intro";
  if (s.t === "suspense") return "suspense";
  if (s.t === "reveal") return "victoire";
  if (s.t === "close") return "cloture";
  return "nominations";
}

const winnerIds = (c: CerCategory, w: CerWinner) => {
  const ns = c.nominees.filter((n) => w.nomineeIds.includes(n.id));
  return { ns, ids: [...new Set([...ns.flatMap((n) => n.memberIds), ...w.memberIds])], name: ns.length ? joinNames(ns.map((n) => n.title)) : (w.label ?? "").trim() };
};

function Ceremony() {
  const sp = useSearchParams();
  const edition = Number(sp.get("edition"));
  const [data, setData] = useState<CerData | null>(null);
  const [err, setErr] = useState<{ msg: string; status: number } | null>(null);
  const [i, setI] = useState(0);
  // Lauréats demandés un par un, à l'entrée dans la tension de leur catégorie (jamais avant).
  const [reveals, setReveals] = useState<Map<number, CerReveal | "error">>(() => new Map());
  const asked = useRef(new Set<number>());
  const [face, setFace] = useState<Face>("anime");
  // Rendu seulement côté client (useSearchParams sous Suspense) : lecture directe sans écart d'hydratation.
  const [help, setHelp] = useState(() => typeof window === "undefined" || !window.matchMedia("(max-width: 760px)").matches);
  const [panel, setPanel] = useState(false);
  const [sound, setSound] = useState<SoundSettings>(() => (typeof window === "undefined" ? DEFAULT_SOUND : loadSound()));
  const sfx = useRef<CeremonySound | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    sfx.current = new CeremonySound();
    return () => sfx.current?.dispose();
  }, []);
  useEffect(() => { sfx.current?.apply(sound); saveSound(sound); }, [sound]);

  useEffect(() => {
    if (!edition) return;
    api<CerData>(`/api/admin/awards/owner?edition=${edition}&view=ceremony`)
      .then(setData)
      .catch((e: unknown) => setErr({ msg: e instanceof Error ? e.message : "Erreur", status: e instanceof ApiError ? e.status : 500 }));
  }, [edition]);

  const slides = useMemo(() => (data ? slidesOf(data) : []), [data]);
  const faces = useMemo(() => {
    const m = new Map<number, FaceData>((data?.members ?? []).map((x) => [x.id, x]));
    for (const r of reveals.values()) if (r !== "error") for (const x of r.members) m.set(x.id, x);
    return m;
  }, [data, reveals]);
  const s = slides[i];
  const askReveal = useCallback((c: CerCategory) => {
    if (!edition || asked.current.has(c.id)) return;
    asked.current.add(c.id);
    api<CerReveal>(`/api/admin/awards/owner?edition=${edition}&view=reveal&category=${c.id}`)
      .then((r) => setReveals((m) => new Map(m).set(c.id, r)))
      .catch(() => { asked.current.delete(c.id); setReveals((m) => new Map(m).set(c.id, "error")); });
  }, [edition]);

  // Son de chaque écran, joué à l'arrivée (jamais avant une action de l'utilisateur).
  const cue = useCallback((next: Slide | undefined) => {
    const x = sfx.current; if (!x || !next) return;
    x.wake();
    x.setPhase(phaseOf(next));
    if (next.t === "noms") { x.stopRoll(); x.chime(next.shown - 1); }
    else if (next.t === "suspense") x.startRoll();
    else if (next.t === "reveal") x.hit();
    else { x.stopRoll(); x.whoosh(); }
  }, []);
  // Index courant hors de l'updater de setState (sinon le son joue deux fois en mode strict).
  const at = useRef(0);
  const arrive = useCallback((n: number) => {
    const next = slides[n];
    at.current = n; setI(n); cue(next);
    if (next && (next.t === "suspense" || next.t === "reveal")) askReveal(next.c);
  }, [slides, cue, askReveal]);
  const go = useCallback((d: number) => {
    const x = at.current;
    const n = Math.max(0, Math.min(slides.length - 1, x + d));
    if (n !== x) arrive(n);
  }, [slides, arrive]);
  const jump = useCallback((n: number) => arrive(n), [arrive]);
  const [started, setStarted] = useState(false);
  const startIntro = useCallback(() => { const x = sfx.current; if (!x) return; x.wake(); x.setPhase("intro"); setStarted(true); }, []);
  const full = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  }, []);
  const mute = useCallback(() => setSound((x) => (x.effects || x.music ? { ...x, effects: false, music: false } : { ...x, effects: true })), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select")) return;
      const k = e.key;
      if (k === "ArrowRight" || k === "ArrowDown" || k === " " || k === "Enter" || k === "PageDown") { e.preventDefault(); go(1); }
      else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp" || k === "Backspace") { e.preventDefault(); go(-1); }
      else if (k === "Home") jump(0);
      else if (k === "End") jump(slides.length - 1);
      else if (k === "f" || k === "F") full();
      else if (k === "r" || k === "R") setFace((f) => (f === "anime" ? "real" : "anime"));
      else if (k === "s" || k === "S") setPanel((p) => !p);
      else if (k === "m" || k === "M") mute();
      else if (k === "h" || k === "H" || k === "?") setHelp((h) => !h);
      else if (k === "Escape") setPanel(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, jump, full, mute, slides.length]);

  const error = err ?? (edition ? null : { msg: "Aucune édition choisie.", status: 400 });
  if (error) {
    return (
      <div className="tone-dark aw-page cer cer-msg">
        <AwardsSeal className="cer-msg-seal" ring={false} />
        <p className="aw-kicker">Mode cérémonie</p>
        <h1>{error.status === 401 || error.status === 403 ? "Accès réservé au propriétaire" : "Cérémonie indisponible"}</h1>
        <p>{error.status === 401 || error.status === 403 ? "Ouvre d'abord la session propriétaire dans l'onglet Résultats du studio, puis relance le mode cérémonie." : error.msg}</p>
        <a className="cer-btn" href="/admin-awards">Retour au studio</a>
      </div>
    );
  }
  if (!data || !s) return <div className="tone-dark aw-page cer cer-msg" aria-busy="true"><AwardsSeal className="cer-msg-seal is-spin" ring={false} spin /><p className="aw-kicker">Préparation de la scène</p></div>;

  const e = data.edition;
  const accent = e.accent && e.accent !== "#d9b45a" ? e.accent : editionInk(e.year).color;
  const total = data.categories.length;
  const revealed = data.categories.flatMap((c) => { const r = reveals.get(c.id); return r && r !== "error" && r.winner ? [{ c, w: r.winner }] : []; });
  const current = s.t === "reveal" ? reveals.get(s.c.id) : undefined;
  const stageKey = s.t === "noms" ? `noms-${s.c.id}` : String(i);

  return (
    <div
      ref={root}
      className="tone-dark aw-page cer"
      data-slide={s.t}
      data-gold={s.t === "reveal" && /ballon/i.test(s.c.title) ? "" : undefined}
      style={{ "--aw-acc": accent } as CSSProperties}
      onPointerDown={(ev) => { touch.current = { x: ev.clientX, y: ev.clientY }; }}
      onPointerUp={(ev) => {
        const t = touch.current; touch.current = null;
        if (!t || (ev.target as HTMLElement).closest("button, a, input, select, .cer-bar, .cer-panel")) return;
        const dx = ev.clientX - t.x, dy = ev.clientY - t.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
        else if (Math.abs(dx) < 12 && Math.abs(dy) < 12) go(ev.clientX > window.innerWidth / 3 ? 1 : -1);
      }}
    >
      <div className="cer-bg" aria-hidden="true"><i className="cer-bg-slash" /><i className="cer-bg-tone" />{s.t === "reveal" && <i className="cer-rays" key={i} />}</div>
      <main className="cer-stage" key={stageKey} aria-live="polite">
        {s.t === "open" && (
          <section className="cer-open">
            <AwardsSeal accent={accent} year={e.year} className="cer-open-seal" spin />
            <p className="cer-romaji">{e.romaji || "Hyōshō"}</p>
            <AwardsLogo year={e.year} />
            {e.tagline && <p className="cer-tag">{e.tagline}</p>}
            <p className="cer-hint">{total} catégorie{total > 1 ? "s" : ""} · que la cérémonie commence</p>
            {total > 0 && (
              <div className="cer-marquee" aria-hidden="true">
                <div>{[0, 1].map((r) => <span key={r}>{data.categories.map((c) => <b key={c.id}>{c.title}</b>)}</span>)}</div>
              </div>
            )}
            {sound.music && !!sound.tracks.intro && !started && <button type="button" className="cer-btn cer-btn-main cer-start" onClick={startIntro}>Lancer la musique d&apos;ouverture</button>}
          </section>
        )}

        {s.t === "cat" && (
          <section className={`cer-cat${s.c.config?.honorary ? " is-hommage" : ""}`} style={{ "--fam": familyOfCategory(s.c.slug, s.c.config?.family).color } as CSSProperties}>
            <span className="cer-cat-no" aria-hidden="true">{String(s.n).padStart(2, "0")}</span>
            <div className="cer-cat-body">
              <p className="cer-count">Catégorie {s.n} sur {total}</p>
              <p className="cer-fam"><b>{familyOfCategory(s.c.slug, s.c.config?.family).romaji}</b> {familyOfCategory(s.c.slug, s.c.config?.family).label}</p>
              <span className="cer-cat-emb"><Emblem name={s.c.emblem} /></span>
              <h2 className="cer-cat-title">{s.c.title}</h2>
              {s.c.description && <p className="cer-q">{s.c.description}</p>}
              {!s.c.description && s.c.question && !s.c.config?.honorary && <p className="cer-q">{s.c.question}</p>}
              {s.c.config?.honorary && <p className="cer-count">Hommage annuel de la Guilde · hors compétition</p>}
            </div>
          </section>
        )}

        {s.t === "noms" && (
          <section className="cer-noms">
            <header>
              <p className="aw-kicker">Les nommés</p>
              <h2>{s.c.title}</h2>
              <span className="cer-tally" aria-label={`${s.shown} nommés sur ${s.c.nominees.length}`}>
                {s.c.nominees.map((n, k) => <i key={n.id} data-on={k < s.shown ? "" : undefined} />)}
              </span>
            </header>
            <ul className="cer-grid" data-n={Math.min(s.c.nominees.length, 8)}>
              {s.c.nominees.map((n, k) => (
                <li key={n.id} data-on={k < s.shown ? "" : undefined} data-new={k === s.shown - 1 ? "" : undefined} data-past={k < s.shown - 1 ? "" : undefined}>
                  <NomineeArt kind={n.kind} memberIds={n.memberIds} title={n.title} imageUrl={n.imageUrl} faces={faces} face={face} />
                  <b>{k < s.shown ? n.title : "?"}</b>
                  {k < s.shown && n.subtitle && <small>{n.subtitle}</small>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {s.t === "suspense" && <Suspenseful c={s.c} faces={faces} face={face} onTick={(k) => sfx.current?.tick(k)} />}

        {s.t === "reveal" && current && current !== "error" && current.winner && <Reveal c={s.c} w={current.winner} faces={faces} face={face} accent={accent} year={e.year} edition={e.slug} />}
        {s.t === "reveal" && (!current || current === "error" || !current.winner) && (
          <section className="cer-suspense" aria-busy={!current}>
            <p className="aw-kicker">{s.c.title}</p>
            <p className="cer-env">{current === "error" ? "Enveloppe introuvable" : current ? "Lauréat retiré entre-temps" : "Ouverture de l\u2019enveloppe"}</p>
            {current === "error" && <button type="button" className="cer-btn" onClick={() => askReveal(s.c)}>Réessayer</button>}
          </section>
        )}

        {s.t === "pending" && (
          <section className="cer-suspense">
            <p className="aw-kicker">{s.c.title}</p>
            <p className="cer-env">Lauréat non validé</p>
            <p className="cer-tag">Valide le résultat dans le studio pour l&apos;ajouter à la séquence.</p>
          </section>
        )}

        {s.t === "close" && (
          <section className="cer-close">
            <p className="aw-kicker">Palmarès {e.year}</p>
            <h1 className="cer-close-title">Merci à toute la Guilde</h1>
            {revealed.length > 0 && (
              <ul className="cer-recap">
                {revealed.map(({ c, w }, k) => {
                  const { ids, name } = winnerIds(c, w);
                  return (
                    <li key={c.id} style={{ "--k": k } as CSSProperties}>
                      <span className="cer-recap-art">{ids.slice(0, 2).map((id) => <FaceImg key={id} m={faces.get(id)} face={face} />)}</span>
                      <span><small>{c.title}</small><b>{name}</b></span>
                    </li>
                  );
                })}
              </ul>
            )}
            {revealed.some(({ w }) => w.published) ? (
              <p className="cer-dl">
                <span>Visuel final</span>
                {(["post", "story", "wall"] as const).map((f) => (
                  <a key={f} className="cer-btn" href={`/api/awards/poster?recap=1&edition=${encodeURIComponent(e.slug)}&format=${f}${face === "real" ? "&face=real" : ""}&download=1`} download>{f === "post" ? "Publication" : f === "story" ? "Story" : "Paysage"}</a>
                ))}
              </p>
            ) : <p className="cer-note">Le visuel final se télécharge une fois les résultats publiés sur le site.</p>}
          </section>
        )}
      </main>

      {panel && (
        <div className="cer-panel" role="dialog" aria-label="Réglages du son">
          <h2>Son de la cérémonie</h2>
          <label className="cer-check"><input type="checkbox" checked={sound.effects} onChange={(ev) => setSound({ ...sound, effects: ev.target.checked })} /> Effets (passage, nommés, roulement, révélation)</label>
          <label className="cer-range">Volume des effets <input type="range" min={0} max={1} step={0.05} value={sound.effectsVolume} onChange={(ev) => setSound({ ...sound, effectsVolume: Number(ev.target.value) })} /></label>
          <label className="cer-check"><input type="checkbox" checked={sound.music} disabled={!hasTracks(sound)} onChange={(ev) => setSound({ ...sound, music: ev.target.checked })} /> Musiques par phase</label>
          <div className="cer-tracks">
            {PHASES.map((ph) => {
              const u = sound.tracks[ph];
              const bad = !!u && !safeMusicUrl(u);
              return (
                <div key={ph} className="cer-track">
                  <label className="cer-field">{PHASE_LABEL[ph]} <small>{PHASE_HINT[ph]}</small>
                    <input type="text" value={u} placeholder={`/awards/${ph}.mp3`} aria-invalid={bad || undefined}
                      onChange={(ev) => { const tracks = { ...sound.tracks, [ph]: ev.target.value.trim() }; setSound({ ...sound, tracks, music: sound.music && hasTracks({ ...sound, tracks }) }); }} />
                  </label>
                  <button type="button" className="cer-btn" disabled={!sound.music || !safeMusicUrl(u)} onClick={() => sfx.current?.preview(ph)} aria-label={`Écouter la musique ${PHASE_LABEL[ph]}`}>Écouter</button>
                  {bad && <small className="cer-warn">Fichier .mp3, .ogg, .m4a, .aac, .wav ou .webm attendu.</small>}
                </div>
              );
            })}
          </div>
          <small>Fondu enchaîné entre les phases ; une phase sans fichier garde la musique en cours. Utilise seulement des musiques dont tu as les droits de diffusion. Réglages gardés sur cet appareil.</small>
          <button type="button" className="cer-btn" onClick={() => setPanel(false)}>Fermer</button>
        </div>
      )}

      <footer className="cer-bar" data-help={help ? "" : undefined}>
        <span className="cer-prog" aria-hidden="true"><i style={{ width: `${((i + 1) / slides.length) * 100}%` }} /></span>
        <span className="cer-pos">{i + 1} / {slides.length}</span>
        <button type="button" className="cer-btn" onClick={() => go(-1)} disabled={i === 0} aria-label="Écran précédent">Précédent</button>
        <button type="button" className="cer-btn cer-btn-main" onClick={() => go(1)} disabled={i === slides.length - 1} aria-label="Écran suivant">Suivant</button>
        <button type="button" className="cer-btn" onClick={() => setFace((f) => (f === "anime" ? "real" : "anime"))} aria-pressed={face === "real"}>{face === "anime" ? "Anime" : "Réel"}</button>
        <button type="button" className="cer-btn" onClick={() => setPanel((p) => !p)} aria-expanded={panel}>Son{sound.effects || sound.music ? "" : " (coupé)"}</button>
        <button type="button" className="cer-btn" onClick={full}>Plein écran</button>
        <button type="button" className="cer-btn" onClick={() => setHelp((h) => !h)} aria-expanded={help}>Aide</button>
        {help && <p className="cer-keys">Flèches, espace ou Entrée pour avancer et reculer ; chaque nommé apparaît à l&apos;appui suivant. F plein écran ; R anime ou réel ; S réglages du son ; M coupe le son ; H masque cette aide. Au doigt : toucher à droite pour avancer, à gauche pour revenir, ou balayer.</p>}
      </footer>
    </div>
  );
}

/**
 * Tension : un projecteur passe d'un nommé à l'autre, de plus en plus vite, la salle s'assombrit,
 * le roulement monte ; il s'arrête sur une case vide (le lauréat ne se devine pas ici).
 */
function Suspenseful({ c, faces, face, onTick }: { c: CerCategory; faces: Map<number, FaceData>; face: Face; onTick: (k: number) => void }) {
  const list = c.nominees.slice(0, 8);
  const [hot, setHot] = useState(-1);
  const tickRef = useRef(onTick);
  useEffect(() => { tickRef.current = onTick; }, [onTick]);
  useEffect(() => {
    if (list.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now(); let timer = 0; let k = 0;
    const step = () => {
      const el = (performance.now() - t0) / 6000;
      if (el >= 1) { setHot(-1); return; }
      k = (k + 1) % list.length; setHot(k); tickRef.current(Math.min(1, el));
      timer = window.setTimeout(step, 520 - 420 * Math.min(1, el));
    };
    timer = window.setTimeout(step, 700);
    return () => clearTimeout(timer);
  }, [list.length]);
  return (
    <section className="cer-suspense">
      <div className="cer-vignette" aria-hidden="true" />
      <p className="aw-kicker">{c.title}</p>
      <ul className="cer-dim" aria-hidden="true">
        {list.map((n, k) => (
          <li key={n.id} style={{ "--k": k } as CSSProperties} data-hot={k === hot ? "" : undefined}><NomineeArt kind={n.kind} memberIds={n.memberIds} title={n.title} imageUrl={n.imageUrl} faces={faces} face={face} /></li>
        ))}
      </ul>
      <p className="cer-env">Et le lauréat est…</p>
      <span className="cer-dots" aria-hidden="true"><i /><i /><i /></span>
    </section>
  );
}

function Reveal({ c, w, faces, face, accent, year, edition }: { c: CerCategory; w: CerWinner; faces: Map<number, FaceData>; face: Face; accent: string; year: number; edition: string }) {
  const { ns, ids, name } = winnerIds(c, w);
  const first = ns[0];
  const voiceNom = ns.find((n) => n.linkUrl?.startsWith("/api/awards/voice"));
  const voiceMember = voiceNom?.memberIds[0] ? faces.get(voiceNom.memberIds[0]) : undefined;
  const gold = /ballon/i.test(c.title);
  const fam = familyOfCategory(c.slug, c.config?.family);
  // Hommage (Jaïze d'Or) : pas de confettis ni de secousse, un laurier qui se dessine.
  const hommage = !!c.config?.honorary || fam.id === "hommage";
  const style = (gold ? {} : { "--rv": fam.color, "--rv-ink": fam.ink }) as CSSProperties;
  return (
    <section className={`cer-reveal${gold ? " is-gold" : ""}${hommage ? " is-hommage" : ""}`} data-fam={fam.id} style={style}>
      <div className="cer-curtain" aria-hidden="true"><i /><i /></div>
      <div className="cer-flash" aria-hidden="true" />
      {!hommage && <Confetti gold={gold} />}
      <div className="cer-reveal-art">
        {hommage
          ? <span className="cer-laurel" aria-hidden="true"><Emblem name="laurier" /></span>
          : <AwardsSeal accent={gold ? "#c9a84c" : accent} metal={gold ? "gold" : "ivory"} ring={false} className="cer-burst" />}
        <span className="cer-fam-stamp" aria-hidden="true" style={{ "--fam": fam.color, "--fam-ink": fam.ink } as CSSProperties}><Emblem name={fam.emblem} /></span>
        <div className="cer-portrait">
          {ids.length || first || w.coverUrl
            ? <NomineeArt kind={first?.kind ?? (ids.length > 1 ? "group" : w.coverUrl ? "anime" : "member")} memberIds={ids} title={name} imageUrl={first?.imageUrl ?? w.coverUrl ?? null} faces={faces} face={face} />
            : <span className="aw-art aw-art-type" aria-hidden="true"><i>{c.title}</i><b>{(name || "?").slice(0, 1)}</b></span>}
        </div>
      </div>
      <div className="cer-reveal-text">
        <p className="aw-kicker">{hommage ? "Hommage de la Guilde" : w.exAequo ? "Lauréats ex aequo" : "Lauréat"} · {year}</p>
        <p className="cer-fam-line"><b lang="ja-Latn">{fam.romaji}</b> {fam.label}</p>
        <h2 className="cer-name" aria-label={name}>
          {name.split(/(\s+)/).map((w, k) => (/^\s+$/.test(w) ? w : (
            <span key={k} className="cer-word" aria-hidden="true">{[...w].map((ch, j) => <span key={j} style={{ "--l": j + k * 3 } as CSSProperties}>{ch}</span>)}</span>
          )))}
        </h2>
        <p className="cer-award"><span>{c.title}</span><b>{w.title || `${c.title} ${year}`}</b></p>
        {voiceNom?.linkUrl && (
          <div style={{ marginTop: 14, maxWidth: 460 }}>
            <VoiceNotePlayer
              id={`ceremony-${c.id}-${voiceNom.id}`}
              src={voiceNom.linkUrl}
              title={voiceNom.title}
              memberName={voiceMember?.name ?? (voiceNom.subtitle || null)}
              portrait={voiceMember ? { m: voiceMember, face } : null}
              compact
            />
          </div>
        )}
        {w.mention && <p className="cer-mention">{w.mention}</p>}
        {w.message && <blockquote className="cer-message">{w.message}</blockquote>}
        {w.pct != null && <p className="cer-pct">{w.pct.toLocaleString("fr-FR")} % des voix</p>}
        <PodiumList podium={w.podium} nominees={c.nominees} faces={faces} face={face} className="cer-podium" />
        {w.published ? (
          <p className="cer-dl">
            <span>Visuel</span>
            {(["post", "story", "wall"] as const).map((f) => (
              <a key={f} className="cer-btn" href={`/api/awards/poster?category=${c.id}&winner=1&edition=${encodeURIComponent(edition)}&format=${f}${face === "real" ? "&face=real" : ""}&download=1`} download>{f === "post" ? "Publication" : f === "story" ? "Story" : "Paysage"}</a>
            ))}
          </p>
        ) : <p className="cer-note">Résultat validé, pas encore publié sur le site : visuels disponibles après publication.</p>}
      </div>
    </section>
  );
}

/**
 * Pluie de papiers découpés à la révélation : positions et délais fixes (pas d'aléatoire au rendu),
 * trois couleurs seulement (encre de l'édition, ivoire, or), une seule chute, rien en boucle.
 */
const SHARDS = Array.from({ length: 34 }, (_, k) => ({
  x: (k * 37) % 100, d: (k * 53) % 900, r: ((k * 71) % 360) - 180, w: 8 + ((k * 13) % 10), s: 2600 + ((k * 29) % 1400), c: k % 3,
}));
function Confetti({ gold }: { gold: boolean }) {
  return (
    <div className={`cer-confetti${gold ? " is-gold" : ""}`} aria-hidden="true">
      {SHARDS.map((p, k) => <i key={k} data-c={p.c} style={{ "--x": `${p.x}%`, "--d": `${600 + p.d}ms`, "--r": `${p.r}deg`, "--w": `${p.w}px`, "--s": `${p.s}ms` } as CSSProperties} />)}
    </div>
  );
}

export default function CeremonyPage() {
  return <Suspense fallback={null}><Ceremony /></Suspense>;
}
