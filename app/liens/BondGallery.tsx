"use client";
/* eslint-disable @next/next/no-img-element */
// Collection Kizuna : galerie des cartes de relation (page /liens et fiches).
// Chaque vignette est le vrai rendu du serveur, réduit. Un appui ouvre le studio de la carte.
import { useMemo, useState, type CSSProperties } from "react";
import { Package } from "lucide-react";
import { useShare } from "../hooks/useShare";
import { isIOS } from "../../lib/save-image";
import { zipFiles } from "../../lib/zip-client";
import { SOURCE_LABEL, slugify, type BondSource } from "../../lib/bonds/model";
import { bondCardUrl, type BondView } from "../../lib/bonds/view";
import BondStudio, { fetchBond } from "./BondStudio";
import "./bonds.css";

const PAGE = 12;

export function BondTile({ v, onOpen }: { v: BondView; onOpen: (v: BondView) => void }) {
  const land = v.native === "landscape";
  return (
    <li className={`kz-tile${land ? " is-land" : ""}`} style={{ "--k": v.color } as CSSProperties}>
      <button type="button" className="kz-tile-btn" onClick={() => onOpen(v)} aria-label={`Ouvrir la carte ${v.identityName} : ${v.title}`}>
        <span className="kz-thumb">
          <img src={bondCardUrl(v, { preview: "1" })} alt="" loading="lazy" decoding="async" width={land ? 720 : 540} height={land ? 405 : 810} />
        </span>
        <span className="kz-tile-text">
          <small>{v.identityName}<span aria-hidden="true"> · </span>{v.kindLabel}</small>
          <b>{v.title}</b>
          {v.title !== v.people.map((p) => p.name).join(" & ") && <span className="kz-tile-names">{v.people.map((p) => p.name).join(", ")}</span>}
        </span>
      </button>
    </li>
  );
}

/** Studio partagé par une liste de vignettes : ouvre une carte et donne accès aux autres cartes des mêmes membres. */
function useStudio(all: BondView[]) {
  const [cur, setCur] = useState<BondView | null>(null);
  const others = useMemo(() => {
    if (!cur) return [];
    const ids = new Set(cur.people.map((p) => p.id).filter((x) => x != null));
    return all.filter((o) => o.id !== cur.id && o.people.some((p) => p.id != null && ids.has(p.id)));
  }, [cur, all]);
  const studio = cur ? <BondStudio view={cur} open onClose={() => setCur(null)} others={others} onOpen={setCur} /> : null;
  return { open: setCur, studio };
}

type Filter = { identity: string; member: number; universe: string; source: string };

/** Galerie complète avec filtres (page /liens). */
export function BondCollection({ views, members }: { views: BondView[]; members: { id: number; name: string }[] }) {
  const [f, setF] = useState<Filter>({ identity: "", member: 0, universe: "", source: "" });
  const [shown, setShown] = useState(PAGE);
  const { open, studio } = useStudio(views);
  const identities = useMemo(() => [...new Map(views.map((v) => [v.identity, v.identityName])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [views]);
  const universes = useMemo(() => [...new Set(views.flatMap((v) => v.universes))].sort((a, b) => a.localeCompare(b, "fr")), [views]);
  const sources = useMemo(() => [...new Set(views.map((v) => v.source))], [views]);
  const inViews = useMemo(() => new Set(views.flatMap((v) => v.people.map((p) => p.id))), [views]);
  const list = useMemo(() => views.filter((v) =>
    (!f.identity || v.identity === f.identity)
    && (!f.member || v.people.some((p) => p.id === f.member))
    && (!f.universe || v.universes.includes(f.universe))
    && (!f.source || v.source === f.source)), [views, f]);
  const set = (p: Partial<Filter>) => { setF((x) => ({ ...x, ...p })); setShown(PAGE); };
  const active = !!(f.identity || f.member || f.universe || f.source);

  return (
    <>
      <div className="kz-filters" role="group" aria-label="Filtrer la collection">
        <label className="kz-filter"><span>Type</span>
          <select className="gk-input" value={f.identity} onChange={(e) => set({ identity: e.target.value })}>
            <option value="">Tous les types</option>
            {identities.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="kz-filter"><span>Membre</span>
          <select className="gk-input" value={f.member} onChange={(e) => set({ member: Number(e.target.value) })}>
            <option value={0}>Tous les membres</option>
            {members.filter((m) => inViews.has(m.id)).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label className="kz-filter"><span>Univers</span>
          <select className="gk-input" value={f.universe} onChange={(e) => set({ universe: e.target.value })}>
            <option value="">Tous les univers</option>
            {universes.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </label>
        <label className="kz-filter"><span>Origine</span>
          <select className="gk-input" value={f.source} onChange={(e) => set({ source: e.target.value })}>
            <option value="">Toutes les origines</option>
            {sources.map((s) => <option key={s} value={s}>{SOURCE_LABEL[s as BondSource]}</option>)}
          </select>
        </label>
      </div>
      <p className="kz-count" aria-live="polite">{list.length} carte{list.length > 1 ? "s" : ""}{active && <> · <button type="button" className="kz-reset" onClick={() => set({ identity: "", member: 0, universe: "", source: "" })}>Tout afficher</button></>}</p>
      {list.length ? (
        <ul className="kz-grid">{list.slice(0, shown).map((v) => <BondTile key={v.id} v={v} onOpen={open} />)}</ul>
      ) : (
        <p className="lk-empty">Aucune carte ne correspond à ces filtres.</p>
      )}
      {list.length > shown && <button type="button" className="gk-btn gk-btn--ghost kz-more" onClick={() => setShown((n) => n + PAGE)}>Voir {Math.min(PAGE, list.length - shown)} cartes de plus</button>}
      {studio}
    </>
  );
}

/** Cartes d'un membre (fiche) : galerie, studio et téléchargement de toutes ses cartes publiques. */
export function MemberBonds({ name, slug, views }: { name: string; slug: string; views: BondView[] }) {
  const { open, studio } = useStudio(views);
  const { notify, Toast } = useShare();
  const [busy, setBusy] = useState<string | null>(null);
  const [manual, setManual] = useState<string[] | null>(null);

  // Une requête à la fois : le serveur rend chaque carte au format natif, en HD.
  const all = async () => {
    const files: { name: string; data: Uint8Array }[] = [];
    const blobs: Blob[] = [];
    try {
      for (const [i, v] of views.entries()) {
        setBusy(`Carte ${i + 1} sur ${views.length}…`);
        const x = await fetchBond(bondCardUrl(v, { res: "hd", type: "jpeg", download: "1" }));
        blobs.push(x.blob);
        files.push({ name: `${String(i + 1).padStart(2, "0")}-${slugify(v.title) || "lien"}.jpg`, data: new Uint8Array(await x.blob.arrayBuffer()) });
      }
      const zip = new Blob([zipFiles(files) as BlobPart], { type: "application/zip" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(zip);
      a.download = `guilde-otaku-${slug}-kizuna.zip`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      // iPhone : le ZIP part dans Fichiers ; les images restent affichées pour un appui long.
      if (isIOS()) setManual(blobs.map((b) => URL.createObjectURL(b)));
      notify(`${views.length} cartes réunies dans un ZIP`);
    } catch (e) {
      notify(e instanceof Error && !/^\d+$/.test(e.message) ? e.message : "Le ZIP n'a pas pu être préparé. Réessaie.");
    } finally {
      setBusy(null);
    }
  };

  if (!views.length) return null;
  return (
    <div className="kz-member">
      <div className="kz-member-head">
        <h3 className="lk-member-sub">Cartes de relation <small>{views.length} carte{views.length > 1 ? "s" : ""} publique{views.length > 1 ? "s" : ""}</small></h3>
        {views.length > 1 && (
          <button type="button" className="gk-btn gk-btn--ghost gk-btn--sm" onClick={all} disabled={!!busy} aria-busy={!!busy}>
            <Package size={16} aria-hidden="true" /> {busy ?? "Tout télécharger (ZIP)"}
          </button>
        )}
      </div>
      <ul className="kz-grid kz-grid--member">{views.map((v) => <BondTile key={v.id} v={v} onOpen={open} />)}</ul>
      {studio}
      {manual && (
        <div className="ex-manual kz-manual" role="dialog" aria-modal="true" aria-label={`Cartes de ${name}`}>
          <p>Appuie longuement sur chaque image, puis choisis « Ajouter à Photos ».</p>
          <div className="kz-manual-list">{manual.map((src, i) => <img key={src} src={src} alt={`Carte ${i + 1} de ${name}`} />)}</div>
          <button type="button" className="gk-btn" onClick={() => { manual.forEach((s) => URL.revokeObjectURL(s)); setManual(null); }}>Fermer</button>
        </div>
      )}
      <Toast />
    </div>
  );
}
