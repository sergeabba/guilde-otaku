"use client";
/* eslint-disable @next/next/no-img-element */
// Affiches confidentielles des lauréats validés, avant la révélation (session propriétaire).
// Les images sont rendues par le serveur à la demande, jamais mises en cache, et ne sont pas
// affichées tant que le propriétaire ne les dévoile pas (partage d'écran). Générer ou
// télécharger une affiche ne publie aucun résultat.
import { useCallback, useEffect, useState } from "react";
import { Download, Eye, EyeOff, FileArchive, ImageIcon, RefreshCw } from "lucide-react";
import { api } from "./api";
import { COMPOSITIONS, COMPOSITION_LABELS, STYLES, STYLE_LABELS, type Composition, type StyleChoice } from "../../lib/awards/studio/model";

interface Item { categoryId: number; position: number; title: string; state: "pret" | "a-valider" | "honorifique"; winner: string | null; subtitle: string | null; published: boolean }
interface List { edition: { id: number; year: number; title: string; status: string }; items: Item[] }

const FORMATS = [
  ["post", "Publication 1080 × 1350"], ["square", "Carré 1080 × 1080"], ["story", "Story 1080 × 1920"], ["wall", "Paysage 1920 × 1080"],
  ["xl", "Grand 2160 × 2700"], ["a4", "A4 (2480 × 3508)"],
] as const;
type Format = (typeof FORMATS)[number][0];
const TYPES = [["png", "PNG"], ["jpeg", "JPEG"], ["pdf", "PDF"]] as const;
type OutType = (typeof TYPES)[number][0];
// Aperçu à l'écran : le grand format est montré dans sa composition 1080 × 1350 (même mise en page).
const PREVIEW: Record<Format, Format> = { post: "post", square: "square", story: "story", wall: "wall", xl: "post", a4: "a4" };

function OwnerPostersOptimisedContent({ editionId, notify }: { editionId: number; notify: (m: string, k?: "ok" | "error" | "info") => void }) {
  const [list, setList] = useState<List | null>(null);
  const [shown, setShown] = useState(false);
  const [format, setFormat] = useState<Format>("post");
  const [face, setFace] = useState<"anime" | "real" | "both">("anime");
  const [composition, setComposition] = useState<Composition>("winner");
  const [style, setStyle] = useState<StyleChoice>("auto");
  const [type, setType] = useState<OutType>("png");
  const [subs, setSubs] = useState<Record<number, string>>({});
  const [applied, setApplied] = useState<Record<number, string>>({});
  const [stamp, setStamp] = useState(0);

  const load = useCallback(async () => {
    try { setList(await api<List>(`/api/admin/awards/owner/posters?edition=${editionId}`)); }
    catch (x) { notify(x instanceof Error ? x.message : "Erreur", "error"); }
  }, [editionId, notify]);
  useEffect(() => { const t = setTimeout(() => void load(), 0); return () => clearTimeout(t); }, [load]);

  if (!list) return null;
  const ready = list.items.filter((i) => i.state === "pret");
  const url = (i: Item, download = false) => {
    const q = new URLSearchParams({ edition: String(editionId), category: String(i.categoryId), format: download ? format : PREVIEW[format], face, composition, style, v: String(stamp), type: download ? type : "jpeg" });
    if (applied[i.categoryId] != null) q.set("sub", applied[i.categoryId]);
    if (download) q.set("download", "1");
    return `/api/admin/awards/owner/posters?${q}`;
  };

  return (
    <section className="am-panel aa-posters" aria-labelledby="aa-posters-title">
      <div className="aa-posters-head">
        <div>
          <h2 id="aa-posters-title"><ImageIcon size={18} aria-hidden="true" /> Affiches des lauréats (confidentiel)</h2>
          <p className="am-help">Une affiche par catégorie validée, générée à partir des résultats officiels. Rien n&apos;est publié : la révélation reste un geste séparé. Sans deuxième place enregistrée, la composition Podium redevient Vainqueur. Les fichiers ne sont jamais mis en cache et chaque export est inscrit au journal.</p>
        </div>
        <button type="button" className="am-btn" onClick={() => setShown((v) => !v)} aria-pressed={shown}>
          {shown ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />} {shown ? "Masquer" : "Afficher les affiches"}
        </button>
      </div>

      <div className="aa-posters-tools">
        <div className="am-chips" role="group" aria-label="Composition">
          {COMPOSITIONS.map((k) => <button key={k} type="button" className="am-chip" aria-pressed={composition === k} onClick={() => setComposition(k)}>{COMPOSITION_LABELS[k]}</button>)}
        </div>
        <div className="am-chips" role="group" aria-label="Direction artistique">
          <button type="button" className="am-chip" aria-pressed={style === "auto"} onClick={() => setStyle("auto")}>Direction automatique</button>
          {STYLES.map((k) => <button key={k} type="button" className="am-chip" aria-pressed={style === k} onClick={() => setStyle(k)}>{STYLE_LABELS[k]}</button>)}
        </div>
        <div className="am-chips" role="group" aria-label="Format">
          {FORMATS.map(([f, l]) => <button key={f} type="button" className="am-chip" aria-pressed={format === f} onClick={() => setFormat(f)}>{l}</button>)}
        </div>
        <div className="am-chips" role="group" aria-label="Type de fichier">
          {TYPES.map(([t, l]) => <button key={t} type="button" className="am-chip" aria-pressed={type === t} onClick={() => setType(t)}>{l}</button>)}
        </div>
        <div className="am-chips" role="group" aria-label="Portrait">
          <button type="button" className="am-chip" aria-pressed={face === "anime"} onClick={() => setFace("anime")}>Portrait anime</button>
          <button type="button" className="am-chip" aria-pressed={face === "real"} onClick={() => setFace("real")}>Photo</button>
          <button type="button" className="am-chip" aria-pressed={face === "both"} onClick={() => setFace("both")}>Les deux</button>
        </div>
        <button type="button" className="am-btn" onClick={() => { setStamp(Date.now()); void load(); }}><RefreshCw size={16} aria-hidden="true" /> Régénérer</button>
        <a className={`am-btn am-btn--gold${ready.length ? "" : " is-disabled"}`} aria-disabled={!ready.length} href={ready.length ? `/api/admin/awards/owner/posters?edition=${editionId}&zip=1&format=${format}&face=${face}&type=${type}&composition=${composition}&style=${style}` : undefined}
          onClick={() => ready.length && notify(`Préparation du ZIP (${ready.length} affiches)…`, "info")}>
          <FileArchive size={16} aria-hidden="true" /> Tout télécharger (ZIP, {ready.length})
        </a>
      </div>

      <ol className="aa-posters-grid">
        {list.items.map((i) => (
          <li key={i.categoryId} className={`aa-poster is-${i.state}`}>
            <div className={`aa-poster-frame f-${PREVIEW[format]}`}>
              {i.state === "pret" && shown ? <a href={url(i)} target="_blank" rel="noreferrer" title="Agrandir l'aperçu"><img src={url(i)} alt={`Affiche ${i.title}`} loading="lazy" decoding="async" /></a>
                : <span className="aa-poster-ph">{i.state === "pret" ? "Masquée" : i.state === "honorifique" ? "Distinction honorifique : à valider" : "À valider"}</span>}
            </div>
            <div className="aa-poster-txt">
              <small>{String(i.position).padStart(2, "0")} · {i.published ? "Publiée" : "Non publiée"}</small>
              <strong>{i.title}</strong>
              {i.state === "pret" && shown && <span>{i.winner}</span>}
            </div>
            {i.state === "pret" && (
              <div className="aa-poster-act">
                <label className="am-field"><span>Ligne sous le nom</span>
                  <input className="am-input" maxLength={90} value={subs[i.categoryId] ?? i.subtitle ?? ""} onChange={(e) => setSubs((s) => ({ ...s, [i.categoryId]: e.target.value }))}
                    onBlur={() => subs[i.categoryId] != null && setApplied((a) => ({ ...a, [i.categoryId]: subs[i.categoryId] }))} />
                </label>
                <a className="am-btn" href={url(i, true)}><Download size={16} aria-hidden="true" /> {type.toUpperCase()}</a>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}


export default function OwnerPosters(
  props: Parameters<typeof OwnerPostersOptimisedContent>[0]
) {
  const [opened, setOpened] = useState(false);

  if (!opened) {
    return (
      <section className="am-panel">
        <h2>Affiches des lauréats</h2>
        <p className="am-help">
          Catalogue officiel confidentiel.
          Chargement uniquement lorsque nécessaire.
        </p>
        <button
          type="button"
          className="am-btn am-btn--gold"
          onClick={() => setOpened(true)}
        >
          Ouvrir le catalogue des affiches
        </button>
      </section>
    );
  }

  return <OwnerPostersOptimisedContent {...props} />;
}
