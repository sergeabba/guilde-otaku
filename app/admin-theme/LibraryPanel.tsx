"use client";

// Bibliothèque musicale : toutes les sources audio de la Guilde au même endroit.
// Chaque piste n'existe qu'une fois (clé fournisseur + identifiant) ; on voit qui l'utilise
// avant de la retirer, et on peut l'attribuer au membre ouvert en un appui.
import { useMemo, useState } from "react";
import { Save, Trash2 } from "lucide-react";
import { Chip, type ConfirmOptions } from "../admin-ui/ui";
import { PROVIDER_LABEL } from "../../lib/music";
import type { MemberTrack } from "../../lib/member-extras";
import { LIBRARY_TAGS, LIBRARY_TAG_LABEL, toMemberTrack, upsertLibrary, type LibraryTag, type LibraryTrack, type LibraryUse } from "../../lib/music-library";
import { AddSource, Cover, PreviewButton, fmtTime } from "./TrackParts";

const SLOT = { theme: "thème", favori: "favori", ost: "OST" } as const;

export default function LibraryPanel({ library, usage, server, dirty, onChange, onSave, onAssign, member, notify, confirm }: {
  library: LibraryTrack[]; usage: Map<string, LibraryUse[]>; server: boolean | null; dirty: boolean;
  onChange: (l: LibraryTrack[]) => void; onSave: () => void; onAssign: (t: MemberTrack, slot: "theme" | "favori" | "ost") => void; member: string;
  notify: (m: string, k?: "ok" | "error" | "info") => void; confirm: (o: ConfirmOptions) => Promise<boolean>;
}) {
  const [tag, setTag] = useState<LibraryTag | "tous" | "libres">("tous");
  const [q, setQ] = useState("");
  const list = useMemo(() => library.filter((t) => {
    if (tag === "libres" && usage.has(t.key)) return false;
    if (tag !== "tous" && tag !== "libres" && !t.tags?.includes(tag)) return false;
    return !q || `${t.title} ${t.artist} ${t.work} ${t.composer}`.toLowerCase().includes(q.toLowerCase());
  }), [library, tag, q, usage]);

  async function remove(t: LibraryTrack) {
    const used = usage.get(t.key) ?? [];
    const ok = await confirm({
      title: `Retirer « ${t.title || "ce morceau"} » de la bibliothèque ?`,
      body: used.length
        ? `Il reste utilisé par ${used.map((u) => `${u.name} (${SLOT[u.slot]})`).join(", ")} : ces fiches le gardent. Le fichier reste dans le stockage.`
        : "Aucune fiche ne l'utilise. Le fichier éventuel reste dans le stockage (aucune perte).",
      confirmLabel: "Retirer", danger: true,
    });
    if (ok) onChange(library.filter((x) => x.key !== t.key));
  }
  const toggleTag = (t: LibraryTrack, g: LibraryTag) => onChange(library.map((x) => (x.key !== t.key ? x : { ...x, tags: x.tags?.includes(g) ? x.tags.filter((y) => y !== g) : [...(x.tags ?? []), g] })));

  return (
    <div className="tm-panel">
      <section className="am-section">
        <h3>Bibliothèque musicale <small>{library.length}</small></h3>
        <p>{server ? "Rangée sur le serveur : tu la retrouves sur tous tes appareils." : server === false ? "La table des réglages est indisponible : la bibliothèque est gardée sur cet appareil seulement." : "Chargement…"} Les pistes des membres y entrent à chaque enregistrement.</p>
        <div className="tm-actions">
          <button type="button" className="am-btn am-btn--gold" disabled={!dirty} onClick={onSave}><Save size={16} aria-hidden="true" /> Enregistrer la bibliothèque</button>
        </div>
        <AddSource library={[]} notify={notify} cta="Ranger" onImported={() => {}}
          onAdd={(t) => { if (library.some((x) => x.provider === t.provider && x.id === t.id)) return "Déjà dans la bibliothèque."; onChange(upsertLibrary(library, t)); return null; }} />
      </section>
      <section className="am-section">
        <div className="tm-chips" role="group" aria-label="Filtrer">
          <Chip active={tag === "tous"} onClick={() => setTag("tous")}>Tout</Chip>
          <Chip active={tag === "libres"} onClick={() => setTag("libres")}>Non utilisées</Chip>
          {LIBRARY_TAGS.map((g) => <Chip key={g} active={tag === g} onClick={() => setTag(g)}>{LIBRARY_TAG_LABEL[g]}</Chip>)}
        </div>
        <input className="am-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Titre, artiste, œuvre, compositeur" aria-label="Chercher dans la bibliothèque" />
        {list.length === 0 ? <p className="am-empty">Aucune piste.</p> : (
          <ul className="tm-lib">
            {list.map((t) => {
              const used = usage.get(t.key) ?? [];
              const label = t.title || "Sans titre";
              return (
                <li key={t.key} className="tm-lib-item">
                  <div className="tm-track-head">
                    <Cover t={t} />
                    <div className="tm-track-txt">
                      <small>{PROVIDER_LABEL[t.provider]}{t.duration ? ` · ${fmtTime(t.duration)}` : ""}</small>
                      <strong>{label}</strong>
                      <span>{[t.artist, t.work].filter(Boolean).join(" · ")}</span>
                    </div>
                    <PreviewButton track={t} label={label} />
                    <button type="button" className="am-icon" aria-label={`Retirer ${label} de la bibliothèque`} onClick={() => void remove(t)}><Trash2 size={16} aria-hidden="true" /></button>
                  </div>
                  <p className="tm-used">{used.length ? <>Utilisée par {used.map((u) => `${u.name} (${SLOT[u.slot]})`).join(", ")}</> : "Utilisée par aucune fiche"}</p>
                  <div className="tm-chips tm-chips--sm" role="group" aria-label={`Étiquettes de ${label}`}>
                    {LIBRARY_TAGS.map((g) => <Chip key={g} active={!!t.tags?.includes(g)} onClick={() => toggleTag(t, g)}>{LIBRARY_TAG_LABEL[g]}</Chip>)}
                  </div>
                  <div className="tm-actions">
                    <span className="tm-assign">Pour {member} :</span>
                    <button type="button" className="am-btn am-btn--sm" onClick={() => onAssign(toMemberTrack(t), "theme")}>Thème</button>
                    <button type="button" className="am-btn am-btn--sm" onClick={() => onAssign(toMemberTrack(t), "favori")}>Favori</button>
                    <button type="button" className="am-btn am-btn--sm" onClick={() => onAssign(toMemberTrack(t), "ost")}>OST</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
