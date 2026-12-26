"use client";
/* eslint-disable @next/next/no-img-element */
// Studio de nominations complet : adapté au type de catégorie (membre, duo, couple, groupe/drama,
// anime/manga via /api/works/search TMDB/MangaDex, expression, événement/note vocale, extérieur).
// Inclut : upload d'illustration (VisualField), aperçu carte candidat, import groupé, drag & drop.
import { useMemo, useState } from "react";
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical, ListPlus, Pencil, Search, Trash2, Undo2, Users } from "lucide-react";
import { Chip, type ConfirmOptions } from "../admin-ui/ui";
import { VisualField } from "../admin-ui/VisualField";
import type { Member } from "../../data/members";
import { objectPosition } from "../../lib/member-extras";
import { rankAccents } from "../config/ranks";
import type { WorkCandidate } from "../../lib/works/types";
import { NOMINEE_KINDS, type BallotKind, type CandidateType, type CategoryConfig, type Nominee, type NomineeKind } from "../../lib/awards/types";
import { parseNomineesInput } from "../../lib/awards/presets";
import { Emblem, NOMINEE_KIND_LABEL, NomineeArt, type FaceData } from "../awards/parts";
import { adminOp, api } from "./api";
import VoiceNoteField, { type UploadedVoice } from "./VoiceNoteField";

type Run = (fn: () => Promise<unknown>, ok?: string) => Promise<boolean>;
type Confirm = (o: ConfirmOptions) => Promise<boolean>;

function defaultNomineeKind(candidate: CandidateType, ballot: BallotKind, slug: string): NomineeKind {
  if (/note[-_]?vocale/i.test(slug)) return "music";
  if (ballot === "pair") return "member";
  if (candidate === "duo" || candidate === "couple") return "duo";
  if (candidate === "groupe") return "group";
  if (candidate === "oeuvre") return /manga/i.test(slug) ? "manga" : "anime";
  if (candidate === "expression") return "creation";
  if (candidate === "membre") return "member";
  return /clash|drama|evenement|depart/i.test(slug) ? "event" : "custom";
}

function memberToFace(m: Member): FaceData {
  const x = m.extras ?? {};
  return {
    id: m.id, name: m.name, accent: x.card?.color ?? rankAccents[m.rank] ?? "#c9a84c",
    anime: m.animeChar || null, real: m.photo || null,
    animePos: objectPosition(x.animeFocus, "50% 18%"),
    realPos: objectPosition(x.photoFocus, "50% 22%"),
    animeZoom: 1, realZoom: 1,
  };
}

function SortableNomineeRow({ x, i, total, faces, locked, onEdit, onWithdraw, onDelete, onMove }: {
  x: Nominee; i: number; total: number; faces: Map<number, FaceData>; locked: boolean;
  onEdit: () => void; onWithdraw: () => void; onDelete: () => void; onMove: (d: -1 | 1) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: x.id, disabled: locked });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.65 : undefined };
  return (
    <li ref={setNodeRef} style={style} data-withdrawn={x.withdrawn || undefined} className="aa-nom-row">
      {!locked && (
        <button type="button" className="aa-drag" aria-label={`Déplacer ${x.title}`} {...attributes} {...listeners}>
          <GripVertical size={16} aria-hidden="true" />
        </button>
      )}
      <div className="aa-nom-preview-thumb">
        <NomineeArt kind={x.kind} memberIds={x.memberIds} title={x.title} imageUrl={x.imageUrl} faces={faces} face="anime" />
      </div>
      <span className="aa-nom-meta">
        <b>{x.title}</b>
        <small>{NOMINEE_KIND_LABEL[x.kind]}{x.subtitle ? ` · ${x.subtitle}` : ""}{x.withdrawn ? " · retiré" : ""}</small>
      </span>
      <div className="aa-nom-btns">
        {!locked && (
          <>
            <button type="button" className="am-btn am-btn--sm" aria-label="Monter" disabled={i === 0} onClick={() => onMove(-1)}><ArrowUp size={14} aria-hidden="true" /></button>
            <button type="button" className="am-btn am-btn--sm" aria-label="Descendre" disabled={i === total - 1} onClick={() => onMove(1)}><ArrowDown size={14} aria-hidden="true" /></button>
          </>
        )}
        {!x.withdrawn && <button type="button" className="am-btn am-btn--sm" aria-label={`Modifier ${x.title}`} onClick={onEdit}><Pencil size={14} aria-hidden="true" /></button>}
        {locked
          ? (!x.withdrawn && <button type="button" className="am-btn am-btn--sm" onClick={onWithdraw}><Undo2 size={14} aria-hidden="true" /> Retirer</button>)
          : <button type="button" className="am-btn am-btn--sm" aria-label={`Supprimer ${x.title}`} onClick={onDelete}><Trash2 size={14} aria-hidden="true" /></button>}
      </div>
    </li>
  );
}

export default function NomineesStudio({ categoryId, slug, kind, config, locked, nominees, members, run, confirm, notify }: {
  categoryId: number; slug: string; kind: BallotKind; config: CategoryConfig; locked: boolean;
  nominees: Nominee[]; members: Member[]; run: Run; confirm: Confirm;
  notify: (msg: string, kind?: "ok" | "error" | "info") => void;
}) {
  const initKind = defaultNomineeKind(config.candidate, kind, slug);
  const blank = { kind: initKind, memberIds: [] as number[], title: "", subtitle: "", description: "", imageUrl: "", linkUrl: "" };
  const [n, setN] = useState<typeof blank & { id?: number }>(blank);
  const [memberQ, setMemberQ] = useState("");
  const [workQ, setWorkQ] = useState("");
  const [workType, setWorkType] = useState<"ANIME" | "MANGA">(initKind === "manga" ? "MANGA" : "ANIME");
  const [workRes, setWorkRes] = useState<WorkCandidate[]>([]);
  const [workBusy, setWorkBusy] = useState(false);
  const [previewFace, setPreviewFace] = useState<"anime" | "real">("anime");
  const [mode, setMode] = useState<"single" | "bulk" | "quickMembers">("single");
  const [bulkRaw, setBulkRaw] = useState("");
  const [pickedMembers, setPickedMembers] = useState<number[]>([]);

  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const faces = useMemo(() => new Map(members.map((m) => [m.id, memberToFace(m)])), [members]);
  const foundMembers = memberQ.trim()
    ? members.filter((m) => m.name.toLowerCase().includes(memberQ.trim().toLowerCase())).slice(0, 10)
    : members.slice(0, 0);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Distinction honorifique (Jaïze d'Or) : aucun candidat concurrent, aucun vote.
  if (config.honorary || slug === "jaize-d-or") {
    return (
      <fieldset className="am-fieldset aa-hommage-box">
        <legend>Distinction honorifique</legend>
        <div className="am-row" style={{ alignItems: "center", gap: 12 }}>
          <Emblem name="laurier" className="aa-emb" />
          <p className="am-help">
            Cette distinction est un <strong>hommage annuel hors compétition</strong> (Jaïze d&apos;Or). Elle ne comporte ni candidat concurrent ni scrutin. Elle possède sa propre mise en scène dans les archives et pendant la cérémonie.
          </p>
        </div>
      </fieldset>
    );
  }
  if (kind === "yesno" || kind === "choices" || kind === "free") {
    return <p className="am-help">Ce type de question n&apos;a pas de nommés.</p>;
  }

  const isVoiceCategory = /note[-_]?vocale/i.test(slug);
  const allowedKinds = NOMINEE_KINDS.filter((k) => {
    if (isVoiceCategory) return k === "music";
    if (kind === "pair") return k === "member";
    if (config.candidate === "duo" || config.candidate === "couple") return k === "duo";
    return true;
  });
  const usesMembers = isVoiceCategory || ["member", "duo", "group", "team"].includes(n.kind);
  const isWork = !isVoiceCategory && (n.kind === "anime" || n.kind === "manga");
  const autoTitle = (ids: number[]) => ids.map((id) => byId.get(id)?.name ?? "").filter(Boolean).join(ids.length > 2 ? ", " : " et ");

  const addMember = (id: number) => {
    const singleMember = n.kind === "member" || isVoiceCategory;
    const ids = singleMember ? [id] : n.kind === "duo" ? (n.memberIds.includes(id) ? n.memberIds : [...n.memberIds, id].slice(0, 2)) : n.memberIds.includes(id) ? n.memberIds : [...n.memberIds, id];
    const wasAuto = !n.title || n.title === autoTitle(n.memberIds);
    setN({
      ...n, memberIds: ids,
      ...(wasAuto && !isVoiceCategory ? { title: autoTitle(ids) } : {}),
      ...(singleMember && byId.get(id) ? { subtitle: n.subtitle || (isVoiceCategory ? byId.get(id)!.name : byId.get(id)!.rank) } : {}),
    });
    setMemberQ("");
  };

  const searchWorksNow = async () => {
    if (workQ.trim().length < 2) return;
    setWorkBusy(true);
    try {
      const r = await api<{ results: WorkCandidate[] }>("/api/works/search", { method: "POST", body: { q: workQ.trim(), kind: workType } });
      setWorkRes(r.results);
      if (!r.results.length) notify("Aucune œuvre trouvée. Tu peux saisir manuellement.", "info");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Recherche indisponible : saisie manuelle.", "error");
    } finally {
      setWorkBusy(false);
    }
  };

  const pickWork = (w: WorkCandidate) => {
    setN({
      ...n,
      kind: w.kind === "MANGA" ? "manga" : "anime",
      memberIds: [],
      title: (w.titleFr && !w.titleFrUnverified ? w.titleFr : w.title).slice(0, 100),
      subtitle: [w.year, w.source.toUpperCase()].filter(Boolean).join(" · "),
      description: (w.synopsisFr ?? "").slice(0, 800),
      imageUrl: w.coverUrl ?? "",
      linkUrl: w.sourceUrl,
    });
    setWorkRes([]);
  };

  const saveSingle = () => run(async () => {
    await adminOp("nominee.save", {
      categoryId, ...(n.id ? { id: n.id } : {}), kind: n.kind,
      memberIds: usesMembers ? n.memberIds : [],
      title: n.title, subtitle: n.subtitle, description: n.description,
      imageUrl: n.imageUrl, linkUrl: n.linkUrl,
    });
    setN(blank);
  }, n.id ? "Nommé modifié." : "Nommé ajouté.");

  const reorder = (order: number[]) => run(() => adminOp("nominee.reorder", { categoryId, order }), "Ordre des nommés mis à jour.");
  const onDragEnd = (ev: DragEndEvent) => {
    if (!ev.over || ev.active.id === ev.over.id) return;
    const ids = nominees.map((x) => x.id);
    const oldIdx = ids.indexOf(Number(ev.active.id));
    const newIdx = ids.indexOf(Number(ev.over.id));
    if (oldIdx < 0 || newIdx < 0) return;
    void reorder(arrayMove(ids, oldIdx, newIdx));
  };
  const moveRow = (i: number, d: -1 | 1) => {
    const ids = nominees.map((x) => x.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    void reorder(ids);
  };

  const addQuickMembers = async () => {
    const items = pickedMembers.map((id) => {
      const m = byId.get(id);
      return m ? { kind: "member" as NomineeKind, memberIds: [m.id], title: m.name, subtitle: m.rank } : null;
    }).filter((x): x is NonNullable<typeof x> => !!x);
    if (!items.length) return;
    const ok = await run(async () => {
      const res = await adminOp<{ created: number; skipped: { title: string; reason: string }[] }>("nominees.bulkSave", { categoryId, items });
      notify(`${res.created} membre(s) ajouté(s)${res.skipped.length ? `, ${res.skipped.length} ignoré(s)` : ""}.`, "ok");
      setPickedMembers([]);
    });
    if (ok) setMode("single");
  };

  const importBulk = async () => {
    const parsed = parseNomineesInput(bulkRaw, initKind === "member" ? "custom" : initKind);
    if (parsed.errors.length && !parsed.items.length) { notify(parsed.errors[0], "error"); return; }
    const ok = await run(async () => {
      const res = await adminOp<{ created: number; skipped: { title: string; reason: string }[] }>("nominees.bulkSave", { categoryId, items: parsed.items });
      notify(`${res.created} nommé(s) ajouté(s)${res.skipped.length ? `, ${res.skipped.length} ignoré(s)` : ""}.`, "ok");
      setBulkRaw("");
    });
    if (ok) setMode("single");
  };

  const saveMultiVoices = async (items: UploadedVoice[]) => {
    await run(async () => {
      const bulk = items.map((it) => ({
        kind: "music" as NomineeKind,
        memberIds: [] as number[],
        title: it.suggestedTitle || "Note vocale",
        subtitle: it.duration > 0 ? `${Math.floor(it.duration / 60)}:${String(Math.round(it.duration % 60)).padStart(2, "0")}` : "",
        linkUrl: it.linkUrl,
      }));
      await adminOp("nominees.bulkSave", { categoryId, items: bulk });
    }, `${items.length} note(s) vocale(s) ajoutée(s).`);
  };

  const needsTwoMembers = n.kind === "duo" && n.memberIds.length !== 2;
  const memberMissing = !isVoiceCategory && usesMembers && !n.memberIds.length;
  const canSave = !!n.title.trim() && !memberMissing && !needsTwoMembers;

  return (
    <fieldset className="am-fieldset">
      <legend>Nommés ({nominees.filter((x) => !x.withdrawn).length})</legend>
      {kind === "pair" && <p className="am-help">Duo composé par les votants : ajoute ici des membres individuels.</p>}
      {config.candidate === "couple" && <p className="am-help">Couple : chaque nomination réunit exactement deux membres.</p>}
      {config.candidate === "groupe" && <p className="am-help">Candidature collective : de {config.groupMin} à {config.groupMax} membres par nommé.</p>}

      {nominees.length > 0 && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={nominees.map((x) => x.id)} strategy={verticalListSortingStrategy}>
            <ul className="aa-noms">
              {nominees.map((x, i) => (
                <SortableNomineeRow
                  key={x.id} x={x} i={i} total={nominees.length} faces={faces} locked={locked}
                  onEdit={() => { setMode("single"); setN({ id: x.id, kind: x.kind, memberIds: x.memberIds, title: x.title, subtitle: x.subtitle, description: x.description, imageUrl: x.imageUrl ?? "", linkUrl: x.linkUrl ?? "" }); }}
                  onWithdraw={async () => {
                    if (await confirm({ title: `Retirer « ${x.title} » ?`, body: "Le nommé disparaît de la page et du bulletin. Les voix déjà reçues restent en base mais sont écartées du décompte.", confirmLabel: "Retirer", danger: true }))
                      void run(() => adminOp("nominee.save", { categoryId, id: x.id, withdrawn: true }), "Nommé retiré.");
                  }}
                  onDelete={async () => {
                    if (await confirm({ title: `Supprimer « ${x.title} » ?`, body: "Le nommé est supprimé de la catégorie.", confirmLabel: "Supprimer", danger: true }))
                      void run(() => adminOp("nominee.delete", { categoryId, id: x.id }), "Nommé supprimé.");
                  }}
                  onMove={(d) => moveRow(i, d)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      {(!locked || n.id) && (
        <div className="aa-nom-form">
          {!n.id && (
            <div className="am-row" role="group" aria-label="Mode d'ajout des nommés">
              <Chip active={mode === "single"} onClick={() => setMode("single")}>Ajout détaillé</Chip>
              {config.candidate !== "duo" && config.candidate !== "couple" && (
                <Chip active={mode === "quickMembers"} onClick={() => setMode("quickMembers")}><Users size={14} aria-hidden="true" /> Plusieurs membres</Chip>
              )}
              <Chip active={mode === "bulk"} onClick={() => setMode("bulk")}><ListPlus size={14} aria-hidden="true" /> Import texte / CSV / JSON</Chip>
            </div>
          )}

          {mode === "quickMembers" && !n.id && (
            <div className="aa-sheet">
              <p className="am-help">Sélectionne plusieurs membres de l&apos;annuaire puis ajoute-les en une seule opération (les doublons sont ignorés).</p>
              <div className="aa-pick">
                {members.map((m) => {
                  const on = pickedMembers.includes(m.id);
                  return (
                    <button key={m.id} type="button" className="am-chip" aria-pressed={on}
                      onClick={() => setPickedMembers((xs) => on ? xs.filter((id) => id !== m.id) : [...xs, m.id])}>
                      {m.name}
                    </button>
                  );
                })}
              </div>
              <div className="am-row">
                <button type="button" className="am-btn am-btn--gold" disabled={!pickedMembers.length} onClick={() => void addQuickMembers()}>
                  Ajouter {pickedMembers.length} membre{pickedMembers.length > 1 ? "s" : ""}
                </button>
                <button type="button" className="am-btn" onClick={() => setPickedMembers([])}>Effacer</button>
              </div>
            </div>
          )}

          {mode === "bulk" && !n.id && (
            <div className="aa-sheet">
              <p className="am-help">Une ligne par candidat : <code>Titre | Sous-titre | Description | Image | Lien</code>, ou colle du CSV / JSON. Idéal pour expressions, événements, notes vocales ou personnes extérieures.</p>
              <textarea className="am-input aa-mono" rows={6} value={bulkRaw} onChange={(ev) => setBulkRaw(ev.target.value)}
                placeholder={"Réplique culte 1 | D'un débat mémorable | Entendue toute l'année\nRéplique culte 2 | Note vocale de minuit"} />
              <div className="am-row">
                <button type="button" className="am-btn am-btn--gold" disabled={!bulkRaw.trim()} onClick={() => void importBulk()}>Importer les nommés</button>
              </div>
            </div>
          )}

          {(mode === "single" || n.id) && (
            <>
              <h3>{n.id ? "Modifier le nommé" : "Ajouter un nommé"}</h3>
              {(!n.id || !locked) && (
                <div className="am-row" role="group" aria-label="Type de nommé">
                  {allowedKinds.map((k) => (
                    <Chip key={k} active={n.kind === k} onClick={() => setN({ ...n, kind: k, memberIds: k === "member" ? n.memberIds.slice(0, 1) : k === "duo" ? n.memberIds.slice(0, 2) : n.memberIds })}>
                      {NOMINEE_KIND_LABEL[k]}
                    </Chip>
                  ))}
                </div>
              )}

              {isWork && !locked && (
                <div className="am-field aa-work-search">
                  <span>Rechercher un anime ou manga (TMDB / MangaDex)</span>
                  <div className="am-row">
                    <Chip active={workType === "ANIME"} onClick={() => { setWorkType("ANIME"); setN({ ...n, kind: "anime" }); }}>Anime</Chip>
                    <Chip active={workType === "MANGA"} onClick={() => { setWorkType("MANGA"); setN({ ...n, kind: "manga" }); }}>Manga</Chip>
                    <input className="am-input" style={{ flex: "1 1 180px" }} value={workQ} onChange={(ev) => setWorkQ(ev.target.value)}
                      onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); void searchWorksNow(); } }}
                      placeholder="Ex. : Frieren, One Piece, Berserk…" />
                    <button type="button" className="am-btn" disabled={workBusy || workQ.trim().length < 2} onClick={() => void searchWorksNow()}>
                      <Search size={15} aria-hidden="true" /> {workBusy ? "…" : "Chercher"}
                    </button>
                  </div>
                  {workRes.length > 0 && (
                    <ul className="aa-work-results">
                      {workRes.slice(0, 8).map((w) => (
                        <li key={`${w.source}:${w.sourceId}`}>
                          <button type="button" onClick={() => pickWork(w)}>
                            {w.coverUrl ? <img src={w.coverUrl} alt="" /> : <span className="aa-work-ph" />}
                            <span><b>{w.titleFr && !w.titleFrUnverified ? w.titleFr : w.title}</b><small>{w.format}{w.year ? ` · ${w.year}` : ""} · {w.source.toUpperCase()}</small></span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {usesMembers && !locked && (
                <div className="am-field">
                  <span>{isVoiceCategory ? "Membre associé (facultatif)" : `Membres de l'annuaire${n.kind === "duo" ? " (2 requis)" : ""}`}</span>
                  {n.memberIds.length > 0 && (
                    <div className="am-row">
                      {n.memberIds.map((id) => <Chip key={id} active onClick={() => setN({ ...n, memberIds: n.memberIds.filter((x) => x !== id) })}>{byId.get(id)?.name ?? id} ×</Chip>)}
                    </div>
                  )}
                  <input className="am-input" value={memberQ} onChange={(ev) => setMemberQ(ev.target.value)} placeholder="Chercher un membre dans l'annuaire" />
                  {foundMembers.length > 0 && (
                    <div className="am-row">
                      {foundMembers.map((m) => <button key={m.id} type="button" className="am-btn am-btn--sm" onClick={() => addMember(m.id)}>{m.name}</button>)}
                    </div>
                  )}
                </div>
              )}

              <label className="am-field"><span>{isVoiceCategory ? "Titre de la note vocale" : "Nom affiché"} <b>*</b></span><input className="am-input" value={n.title} maxLength={100} onChange={(ev) => setN({ ...n, title: ev.target.value })} /></label>
              <label className="am-field"><span>Sous-titre</span><input className="am-input" value={n.subtitle} maxLength={120} onChange={(ev) => setN({ ...n, subtitle: ev.target.value })} placeholder="Ex. : rang, année, auteur, date de l'événement…" /></label>
              <label className="am-field"><span>{isVoiceCategory ? "Description (facultative)" : "Pourquoi cette nomination / description"}</span><textarea className="am-input" rows={2} value={n.description} maxLength={800} onChange={(ev) => setN({ ...n, description: ev.target.value })} /></label>

              {isVoiceCategory && !locked && (
                <VoiceNoteField
                  categoryId={categoryId}
                  value={n.linkUrl || null}
                  title={n.title}
                  memberName={n.memberIds[0] ? byId.get(n.memberIds[0])?.name : undefined}
                  onChange={(url, suggested) => setN((prev) => ({
                    ...prev,
                    linkUrl: url ?? "",
                    ...(suggested && !prev.title.trim() ? { title: suggested } : {}),
                  }))}
                  onMultiUploaded={!n.id ? saveMultiVoices : undefined}
                />
              )}

              {!usesMembers && (
                <VisualField
                  label="Illustration (facultatif : image, affiche ou portrait extérieur)"
                  value={n.imageUrl || null}
                  onChange={(v) => setN({ ...n, imageUrl: v ?? "" })}
                  uploadName={`nomme ${n.title || slug}`}
                  ratio="3 / 4"
                  hint="Envoi direct vers le stockage du site ou lien https://."
                />
              )}
              {!isVoiceCategory && (
                <label className="am-field"><span>Lien ou média (facultatif : audio, vidéo, fiche)</span><input className="am-input" value={n.linkUrl} maxLength={500} onChange={(ev) => setN({ ...n, linkUrl: ev.target.value })} placeholder="https://… ou /…" /></label>
              )}

              {(n.title.trim() || n.memberIds.length > 0 || n.imageUrl) && (
                <div className="aa-nom-card-preview">
                  <div className="aa-nom-card-head">
                    <small>Aperçu carte candidat</small>
                    {usesMembers && (
                      <span className="am-row">
                        <Chip active={previewFace === "anime"} onClick={() => setPreviewFace("anime")}>Anime</Chip>
                        <Chip active={previewFace === "real"} onClick={() => setPreviewFace("real")}>Réel</Chip>
                      </span>
                    )}
                  </div>
                  <div className="aa-nom-card-box">
                    <NomineeArt kind={n.kind} memberIds={n.memberIds} title={n.title || "?"} imageUrl={n.imageUrl || null} faces={faces} face={previewFace} />
                    <div>
                      <small>{NOMINEE_KIND_LABEL[n.kind]}</small>
                      <b>{n.title || "Sans titre"}</b>
                      {n.subtitle && <span>{n.subtitle}</span>}
                    </div>
                  </div>
                  {usesMembers && n.memberIds.length === 1 && (
                    <a className="aa-link" href={`/admin-membres?membre=${n.memberIds[0]}`} target="_blank" rel="noreferrer">Ajuster le cadrage du portrait dans Membres</a>
                  )}
                </div>
              )}

              <div className="am-row">
                <button type="button" className="am-btn am-btn--gold" disabled={!canSave} onClick={() => void saveSingle()}>
                  {n.id ? "Enregistrer le nommé" : "Ajouter ce nommé"}
                </button>
                {n.id && <button type="button" className="am-btn" onClick={() => setN(blank)}>Annuler</button>}
              </div>
              {needsTwoMembers && <small className="aa-issue">Sélectionne exactement deux membres pour un duo ou un couple.</small>}
            </>
          )}
        </div>
      )}
    </fieldset>
  );
}
