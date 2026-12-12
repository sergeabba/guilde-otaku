"use client";

// Studio Thème & Musiques : identité visuelle et musicale de chaque membre.
// - Thème : palette du portrait (ou manuelle), ambiance animée, matière, mouvement, fond.
// - Musiques : thème de personnage, musiques favorites, OST favorites (lien ou fichier importé).
// - Bibliothèque : catalogue central des sources (site_settings « music-library »).
// Tout est choisi ici par l'administrateur : aucune musique ni ambiance n'est attribuée seule.
// L'enregistrement n'écrit que les rubriques gérées par ce studio (fusion côté serveur).
/* eslint-disable @next/next/no-img-element -- vignettes de portraits déjà optimisées. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Music2, Palette, Library, Save, Search } from "lucide-react";
import AdminShell from "../admin-ui/AdminShell";
import { SaveStatus, useConfirm, useToast, useUnsavedGuard, norm, type SaveState } from "../admin-ui/ui";
import { supabase } from "../../lib/supabase";
import { adminDb } from "../../lib/admin-db-client";
import { parseMemberExtras, objectPosition, type MemberTrack } from "../../lib/member-extras";
import { parseTheme, resolveTheme, type AutoPalette, type MemberTheme } from "../../lib/member-theme";
import { loadPortraitPalette } from "../../lib/palette";
import { libraryUsage, parseLibrary, trackKey, upsertLibrary, type LibraryTag, type LibraryTrack } from "../../lib/music-library";
import { rankAccents, type Rank } from "../config/ranks";
import type { SupabaseMemberRow } from "../types";
import ThemePreview from "./ThemePreview";
import ThemePanel from "./ThemePanel";
import { AddSource, TrackRow } from "./TrackParts";
import LibraryPanel from "./LibraryPanel";
import "./admin-theme.css";

type Tab = "theme" | "musiques" | "bibliotheque";
interface Draft { theme: MemberTheme; characterTheme?: MemberTrack; music: MemberTrack[]; favoriteOst: MemberTrack[] }
const LOCAL_LIB = "gk-music-library";
const MAX_LIST = 10;

function draftOf(row: SupabaseMemberRow): Draft {
  const x = parseMemberExtras(row.extras) ?? {};
  return { theme: x.theme ?? {}, characterTheme: x.characterTheme, music: x.music ?? [], favoriteOst: x.favoriteOst ?? [] };
}
const snap = (d: Draft) => JSON.stringify(d);

export default function AdminThemePage() {
  const [rows, setRows] = useState<SupabaseMemberRow[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState("");
  const [state, setState] = useState<SaveState>({ kind: "idle" });
  const [tab, setTab] = useState<Tab>("theme");
  const [query, setQuery] = useState("");
  const [computed, setComputed] = useState<Record<string, AutoPalette>>({});
  const [extracting, setExtracting] = useState(false);
  const [replay, setReplay] = useState(0);
  const [library, setLibrary] = useState<LibraryTrack[]>([]);
  const [libServer, setLibServer] = useState<boolean | null>(null);
  const [libBase, setLibBase] = useState<string | null>(null);
  const [libDirty, setLibDirty] = useState(false);
  const [notify, toasts] = useToast();
  const [confirm, confirmUi] = useConfirm();
  const dirty = !!draft && snap(draft) !== saved;
  useUnsavedGuard(dirty || libDirty, confirm);

  // ── Chargement ──
  useEffect(() => {
    void (async () => {
      const { data, error } = await supabase.from("fighters").select("*").order("position", { ascending: true, nullsFirst: false }).order("id", { ascending: true });
      if (error) { setLoadErr(`Lecture des membres impossible : ${error.message}`); return; }
      const list = (data ?? []) as SupabaseMemberRow[];
      setRows(list);
      const want = Number(new URLSearchParams(location.search).get("membre"));
      const first = list.find((r) => r.id === want) ?? list.find((r) => !r.hidden) ?? list[0];
      if (first) { setSel(first.id); const d = draftOf(first); setDraft(d); setSaved(snap(d)); }
    })();
    void (async () => {
      try {
        const r = await fetch("/api/admin/music-library", { credentials: "same-origin", cache: "no-store" });
        const j = await r.json().catch(() => null);
        if (!r.ok) throw new Error(j?.error || `Erreur ${r.status}`);
        if (j.available) { setLibServer(true); setLibrary(parseLibrary(j)); setLibBase(j.updatedAt ?? null); return; }
        setLibServer(false);
      } catch { setLibServer(false); }
      try { setLibrary(parseLibrary(JSON.parse(localStorage.getItem(LOCAL_LIB) ?? "null"))); } catch { /* stockage indisponible */ }
    })();
  }, []);

  const row = rows.find((r) => r.id === sel) ?? null;
  const rankAccent = row ? rankAccents[row.rank as Rank] ?? "#c9a84c" : "#c9a84c";
  const portrait = row?.animechar || null;

  // Palette du portrait (calculée dans le navigateur, comme le serveur le fait pour la fiche).
  useEffect(() => {
    if (!portrait || computed[portrait]) return;
    let live = true;
    void loadPortraitPalette(portrait, rankAccent).then((p) => { if (live && p) setComputed((c) => ({ ...c, [portrait]: { src: portrait, ...p } })); });
    return () => { live = false; };
  }, [portrait, rankAccent, computed]);

  // Palettes de toute la liste (vignettes à la couleur de chacun), une à la fois.
  useEffect(() => {
    if (!rows.length) return;
    let live = true;
    void (async () => {
      for (const r of rows) {
        if (!live) return;
        if (!r.animechar) continue;
        const p = await loadPortraitPalette(r.animechar, rankAccents[r.rank as Rank]);
        if (live && p) setComputed((c) => (c[r.animechar] ? c : { ...c, [r.animechar]: { src: r.animechar, ...p } }));
      }
    })();
    return () => { live = false; };
  }, [rows.length]); // eslint-disable-line react-hooks/exhaustive-deps -- une passe par chargement

  const resolved = useMemo(() => resolveTheme(draft?.theme, rankAccent, portrait, portrait ? computed[portrait] ?? null : null), [draft?.theme, rankAccent, portrait, computed]);

  // ── Changement de membre ──
  const pick = useCallback(async (id: number) => {
    if (id === sel) return;
    if (dirty && !(await confirm({ title: "Changements non enregistrés", body: `Les réglages de ${row?.name ?? "ce membre"} ne sont pas enregistrés. Les abandonner ?`, confirmLabel: "Abandonner", danger: true }))) return;
    const r = rows.find((x) => x.id === id);
    if (!r) return;
    const d = draftOf(r);
    setSel(id); setDraft(d); setSaved(snap(d)); setState({ kind: "idle" }); setReplay((n) => n + 1);
    const u = new URL(location.href); u.searchParams.set("membre", String(id)); history.replaceState(null, "", u);
  }, [sel, dirty, confirm, row, rows]);

  const patch = (p: Partial<Draft>) => { setDraft((d) => (d ? { ...d, ...p } : d)); setState({ kind: "dirty" }); };

  async function extract() {
    if (!portrait) return;
    setExtracting(true);
    const p = await loadPortraitPalette(portrait, rankAccent);
    setExtracting(false);
    if (!p) { notify("Portrait illisible : palette non extraite.", "error"); return; }
    const auto = { src: portrait, ...p };
    setComputed((c) => ({ ...c, [portrait]: auto }));
    patch({ theme: { ...(draft?.theme ?? {}), auto, primary: undefined, secondary: undefined, accent: undefined } });
    setReplay((n) => n + 1);
    notify("Palette tirée du portrait.", "ok");
  }

  // ── Bibliothèque ──
  const changeLibrary = (next: LibraryTrack[]) => {
    setLibrary(next); setLibDirty(true);
    if (!libServer) { try { localStorage.setItem(LOCAL_LIB, JSON.stringify({ tracks: next })); } catch { /* plein */ } }
  };
  const addToLibrary = (t: MemberTrack, tags: LibraryTag[] = []) => changeLibrary(upsertLibrary(library, t, tags));
  async function saveLibrary() {
    if (!libServer) { setLibDirty(false); notify("Bibliothèque gardée sur cet appareil (table des réglages indisponible).", "info"); return; }
    const r = await fetch("/api/admin/music-library", { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tracks: library, base: libBase }) });
    const j = await r.json().catch(() => null);
    if (!r.ok) { notify(j?.error || `Erreur ${r.status}`, "error"); return; }
    setLibBase(j.updatedAt ?? null); setLibDirty(false);
    notify(`Bibliothèque enregistrée (${j.count} morceaux), disponible sur tous tes appareils.`, "ok");
  }

  // ── Enregistrement du membre ──
  async function save() {
    if (!draft || !row) return;
    setState({ kind: "saving" });
    const theme = parseTheme(draft.theme);
    const extras: Record<string, unknown> = {
      theme: theme ?? null,
      characterTheme: draft.characterTheme ?? null,
      music: draft.music.length ? draft.music : null,
      favoriteOst: draft.favoriteOst.length ? draft.favoriteOst : null,
    };
    // Les pistes passent par la même validation que la lecture publique.
    const check = parseMemberExtras({ theme, characterTheme: draft.characterTheme, music: draft.music, favoriteOst: draft.favoriteOst }) ?? {};
    const lost = (draft.characterTheme && !check.characterTheme) || draft.music.length !== (check.music?.length ?? 0) || draft.favoriteOst.length !== (check.favoriteOst?.length ?? 0);
    if (lost) { setState({ kind: "error", message: "Une piste est invalide (texte en écriture japonaise, lien non reconnu ou réglage hors limites)." }); return; }
    const { error } = await adminDb.update("fighters", row.id, { extras });
    if (error) { setState({ kind: "error", message: error.message }); notify(error.message, "error"); return; }
    const merged = { ...((row.extras as Record<string, unknown>) ?? {}) };
    for (const [k, v] of Object.entries(extras)) { if (v === null) delete merged[k]; else merged[k] = v; }
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, extras: merged } : r)));
    setSaved(snap(draft)); setState({ kind: "saved", at: Date.now() });
    // Les pistes du membre rejoignent la bibliothèque (référence unique, sans doublon).
    let lib = library;
    if (draft.characterTheme) lib = upsertLibrary(lib, draft.characterTheme, ["theme"]);
    for (const t of draft.music) lib = upsertLibrary(lib, t, ["favori"]);
    for (const t of draft.favoriteOst) lib = upsertLibrary(lib, t, ["ost"]);
    if (JSON.stringify(lib) !== JSON.stringify(library)) changeLibrary(lib);
    notify(`Thème et musiques de ${row.name} enregistrés.`, "ok");
  }

  const filtered = useMemo(() => rows.filter((r) => !query || norm(`${r.name} ${r.rank}`).includes(norm(query))), [rows, query]);
  const usage = useMemo(() => libraryUsage(rows.map((r) => ({ id: r.id, name: r.name, extras: parseMemberExtras(r.extras) }))), [rows]);

  const list = (k: "music" | "favoriteOst", label: string) => {
    const tracks = draft?.[k] ?? [];
    const setList = (l: MemberTrack[]) => patch({ [k]: l } as Partial<Draft>);
    return (
      <section className="am-section">
        <h3>{label} <small>{tracks.length}/{MAX_LIST}</small></h3>
        {k === "music" && <p>Le premier morceau est la musique favorite affichée sur la carte et l&apos;aperçu de partage.</p>}
        {k === "favoriteOst" && <p>Bandes originales d&apos;anime, de jeu ou de film aimées par le membre. Elles ont leur propre rubrique sur la fiche.</p>}
        {tracks.length > 0 && (
          <ol className="tm-tracks">
            {tracks.map((t, i) => (
              <TrackRow key={trackKey(t)} track={t} kicker={k === "music" && i === 0 ? "Musique favorite" : undefined} notify={notify}
                onChange={(n) => setList(tracks.map((x, j) => (j === i ? n : x)))}
                onRemove={() => setList(tracks.filter((_, j) => j !== i))}
                onMove={(d) => { const j = i + d; if (j < 0 || j >= tracks.length) return; const l = [...tracks]; [l[i], l[j]] = [l[j], l[i]]; setList(l); }} />
            ))}
          </ol>
        )}
        {tracks.length < MAX_LIST && (
          <AddSource library={library} notify={notify} onImported={(t) => addToLibrary(t, [k === "music" ? "favori" : "ost"])}
            onAdd={(t) => {
              if (tracks.some((x) => trackKey(x) === trackKey(t))) return "Ce morceau est déjà dans la liste.";
              setList([...tracks, t]); return null;
            }} />
        )}
      </section>
    );
  };

  const shown = draft && row;
  const status = <SaveStatus state={state} />;
  return (
    <AdminShell section="theme" title="Thème & Musiques" status={status}
      intro="L'identité de chaque membre : couleurs tirées de son portrait anime, ambiance, et toutes ses musiques. Le grade garde son emblème et sa carte."
      actions={<>
        {row && <a className="am-btn am-btn--sm" href={`/membres/${row.id}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden="true" /> Voir la fiche</a>}
        <button type="button" className="am-btn am-btn--gold" disabled={!dirty || state.kind === "saving"} onClick={() => void save()}><Save size={16} aria-hidden="true" /> {state.kind === "saving" ? "Enregistrement…" : "Enregistrer"}</button>
      </>}>
      {loadErr && <p className="am-alert am-alert--error" role="alert">{loadErr}</p>}
      <div className="tm-layout">
        <aside className="tm-roster" aria-label="Membres">
          <label className="tm-roster-search"><Search size={15} aria-hidden="true" /><input className="am-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Chercher un membre" aria-label="Chercher un membre" /></label>
          <ul>
            {filtered.map((r) => {
              const x = parseMemberExtras(r.extras);
              const has = { theme: !!x?.theme, music: !!(x?.characterTheme || x?.music?.length || x?.favoriteOst?.length) };
              const c = x?.theme?.primary ?? x?.theme?.auto?.primary ?? computed[r.animechar]?.primary ?? rankAccents[r.rank as Rank] ?? "#c9a84c";
              return (
                <li key={r.id}>
                  <button type="button" className="tm-who" aria-current={r.id === sel} onClick={() => void pick(r.id)} style={{ "--who": c } as React.CSSProperties}>
                    {r.animechar ? <img src={r.animechar} alt="" loading="lazy" style={{ objectPosition: objectPosition(x?.animeFocus, "50% 15%") }} /> : <span className="tm-noface" aria-hidden="true" />}
                    <span><b>{r.name}</b><small>{r.rank}{r.hidden ? " · masqué" : ""}</small></span>
                    <i className="tm-flags" aria-label={`${has.theme ? "Thème réglé" : "Thème automatique"}${has.music ? ", musiques" : ""}`}>
                      {has.theme && <Palette size={13} aria-hidden="true" />}{has.music && <Music2 size={13} aria-hidden="true" />}
                    </i>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {shown ? (
          <div className="tm-main">
            <div className="tm-stage">
              <ThemePreview name={row.name} rank={row.rank} rankAccent={rankAccent} portrait={portrait} pos={objectPosition(parseMemberExtras(row.extras)?.animeFocus, "50% 15%")} theme={resolved} replay={replay} />
            </div>
            <div className="tm-tabs" role="tablist" aria-label="Rubriques du studio">
              <button type="button" role="tab" aria-selected={tab === "theme"} onClick={() => setTab("theme")}><Palette size={16} aria-hidden="true" /> Thème</button>
              <button type="button" role="tab" aria-selected={tab === "musiques"} onClick={() => setTab("musiques")}><Music2 size={16} aria-hidden="true" /> Musiques</button>
              <button type="button" role="tab" aria-selected={tab === "bibliotheque"} onClick={() => setTab("bibliotheque")}><Library size={16} aria-hidden="true" /> Bibliothèque{libDirty ? " •" : ""}</button>
            </div>
            {tab === "theme" && (
              <ThemePanel theme={draft.theme} resolved={resolved} portrait={portrait} name={row.name} notify={notify}
                onChange={(theme) => patch({ theme })} onExtract={() => void extract()} extracting={extracting} onReplay={() => setReplay((n) => n + 1)} />
            )}
            {tab === "musiques" && (
              <div className="tm-panel">
                <section className="am-section tm-hero-slot">
                  <h3>Thème de personnage</h3>
                  <p>La musique de présentation de {row.name}. À l&apos;ouverture de sa fiche, elle ne démarre que si le visiteur a accepté l&apos;expérience sonore ; sinon un bouton « Écouter son thème » l&apos;attend. Elle passe en fondu d&apos;un membre à l&apos;autre.</p>
                  {draft.characterTheme ? (
                    <ol className="tm-tracks">
                      <TrackRow track={draft.characterTheme} kicker="Thème de personnage" theme notify={notify}
                        onChange={(t) => patch({ characterTheme: t })} onRemove={() => patch({ characterTheme: undefined })} label="le thème" />
                    </ol>
                  ) : <p className="am-empty">Aucun thème : rien ne se lance sur sa fiche.</p>}
                  <AddSource library={library} notify={notify} cta={draft.characterTheme ? "Remplacer" : "Choisir"} onImported={(t) => addToLibrary(t, ["theme"])}
                    onAdd={(t) => { patch({ characterTheme: { ...t, ...(t.provider === "file" ? { fadeIn: t.fadeIn ?? 1.5, fadeOut: t.fadeOut ?? 2 } : {}) } }); return null; }} />
                </section>
                {list("music", "Musiques favorites")}
                {list("favoriteOst", "OST favorites")}
              </div>
            )}
            {tab === "bibliotheque" && (
              <LibraryPanel library={library} usage={usage} server={libServer} dirty={libDirty} notify={notify} confirm={confirm}
                onChange={changeLibrary} onSave={() => void saveLibrary()} member={row.name}
                onAssign={(t, slot) => {
                  if (slot === "theme") patch({ characterTheme: t });
                  else {
                    const k = slot === "ost" ? "favoriteOst" : "music";
                    const cur = draft[k];
                    if (cur.some((x) => trackKey(x) === trackKey(t))) { notify("Déjà dans sa liste.", "info"); return; }
                    if (cur.length >= MAX_LIST) { notify("10 morceaux maximum.", "error"); return; }
                    patch({ [k]: [...cur, t] } as Partial<Draft>);
                  }
                  notify(`Ajouté à ${row.name}. Pense à enregistrer.`, "ok");
                }} />
            )}
          </div>
        ) : !loadErr && <p className="st-wait">Chargement des membres…</p>}
      </div>
      {toasts}{confirmUi}
    </AdminShell>
  );
}
