"use client";

// Tableau de bord de l'administration : une entrée claire par rubrique, avec le
// nombre réel d'éléments quand la base répond (sinon rien, pas de chiffre inventé).
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Award, ExternalLink, Image as ImageIcon, RefreshCw, ShieldCheck, Video } from "lucide-react";
import { ADMIN_GROUPS } from "../admin-ui/nav";
import { getAdminHeaders } from "../../lib/admin-fetch";
import AdminShell from "../admin-ui/AdminShell";
import { SecretGenerator } from "../admin-ui/SecretGenerator";
import { supabase } from "../../lib/supabase";

interface DriveStatus { configured: boolean; folderOnly?: boolean; withKey?: boolean; folderUrl?: string; collections?: { name: string; count: number }[]; error?: string }

/** Cinéma de la Guilde : les vidéos viennent d'un dossier Google Drive partagé. */
function DrivePanel() {
  const [st, setSt] = useState<DriveStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const load = () => fetch("/api/admin/drive", { headers: getAdminHeaders() }).then((r) => r.json()).then(setSt).catch(() => setSt({ configured: true, error: "Lecture de l'état impossible." }));
  useEffect(() => { void Promise.resolve().then(load); }, []);
  async function refresh() {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/admin/drive", { method: "POST", headers: getAdminHeaders() });
      if (!r.ok) throw new Error();
      await load();
      setMsg("Liste rafraîchie : les nouvelles vidéos sont dans le Cinéma.");
    } catch { setMsg("Rafraîchissement impossible, réessaie."); } finally { setBusy(false); }
  }
  const total = st?.collections?.reduce((n, c) => n + c.count, 0) ?? 0;
  return (
    <section className="am-panel" aria-labelledby="am-drive-title" style={{ marginTop: 22 }}>
      <h2 id="am-drive-title" style={{ display: "flex", alignItems: "center", gap: 10, font: "900 1.2rem var(--am-font)", textTransform: "uppercase" }}><Video size={20} aria-hidden="true" /> Cinéma de la Guilde</h2>
      {!st ? <p className="am-loading" role="status">Chargement…</p>
        : !st.configured ? (
          st.folderOnly ? (
            <div className="am-alert am-alert--info">
              Dossier relié : il s&apos;affiche en tête du Cinéma (vue intégrée de Drive). Pour une vraie salle de projection (vignettes, durées, lecture sur le site, vidéos aussi dans les Futilités), ajoute dans Vercel <b>GOOGLE_DRIVE_API_KEY</b> : clé d&apos;API Google avec l&apos;API Drive activée (console.cloud.google.com → API et services → Identifiants), puis redéploie.
              {st.folderUrl && <> <a href={st.folderUrl} target="_blank" rel="noopener noreferrer">Ouvrir le dossier</a></>}
            </div>
          ) : (
            <div className="am-alert am-alert--info">
              Pas encore relié à Google Drive. Dans Vercel (Settings → Environment Variables), ajoute <b>GOOGLE_DRIVE_FOLDER_ID</b> en collant simplement le <b>lien de partage du dossier</b> (partagé avec « tous les utilisateurs disposant du lien »), puis redéploie : le dossier s&apos;affiche aussitôt en tête du Cinéma. Pour la salle complète, ajoute aussi <b>GOOGLE_DRIVE_API_KEY</b> (clé d&apos;API Google avec l&apos;API Drive activée).
            </div>
          )
        ) : (
          <>
            {st.error ? <p className="am-alert am-alert--error" role="alert">{st.error}</p>
              : <p>{total} vidéo{total > 1 ? "s" : ""}{st.collections?.length ? ` dans ${st.collections.length} collection${st.collections.length > 1 ? "s" : ""} : ${st.collections.map((c) => `${c.name} (${c.count})`).join(", ")}` : ""}.</p>}
            <p className="am-intro" style={{ margin: 0 }}>Pour ajouter des vidéos : dépose-les dans le dossier Drive (un sous-dossier = une collection), puis rafraîchis. Le titre affiché est le nom du fichier : renomme-le dans Drive pour changer le titre sur le site.{st.withKey ? " La description Drive sert de résumé." : " Facultatif : GOOGLE_DRIVE_API_KEY dans Vercel ajoute durées, dates et descriptions."}</p>
            <div className="am-row">
              {st.folderUrl && <a className="am-btn am-btn--gold" href={st.folderUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> Ouvrir le dossier Drive</a>}
              <button type="button" className="am-btn" onClick={refresh} disabled={busy}><RefreshCw size={16} className={busy ? "am-spin" : ""} aria-hidden="true" /> {busy ? "Rafraîchissement…" : "Rafraîchir la liste"}</button>
              <Link className="am-btn" href="/cinema">Voir le Cinéma</Link>
            </div>
            {msg && <p className="am-status is-saved" role="status">{msg}</p>}
          </>
        )}
    </section>
  );
}

type Level = "error" | "warn" | "info";
interface Quality {
  checkedAt: string; members: number; hidden: number; counts: Record<Level, number>;
  issues: { memberId: number; member: string; level: Level; code: string; message: string }[];
  media: { checked: number; problems: { memberId: number; member: string; label: string; url: string; status: number | string }[] } | null;
  error?: string;
}
const LEVEL_LABEL: Record<Level, string> = { error: "Erreur", warn: "À vérifier", info: "Info" };

/** Contrôles qualité des fiches (lecture seule) : même logique que `npm run members:validate`. */
function QualityPanel() {
  const [q, setQ] = useState<Quality | null>(null);
  const [busy, setBusy] = useState<false | "fiches" | "images">(false);
  const [err, setErr] = useState<string | null>(null);
  const [show, setShow] = useState<Record<Level, boolean>>({ error: true, warn: true, info: false });
  async function run(links: boolean) {
    setBusy(links ? "images" : "fiches"); setErr(null);
    try {
      const r = await fetch(`/api/admin/quality${links ? "?links=1" : ""}`, { headers: getAdminHeaders() });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
      setQ(data);
    } catch (e) { setErr(`Contrôle impossible : ${e instanceof Error ? e.message : "erreur réseau"}.`); } finally { setBusy(false); }
  }
  const list = q?.issues.filter((i) => show[i.level]) ?? [];
  return (
    <section id="controles" className="am-panel" aria-labelledby="am-quality-title" style={{ marginTop: 22, scrollMarginTop: 80 }}>
      <h2 id="am-quality-title" style={{ display: "flex", alignItems: "center", gap: 10, font: "900 1.2rem var(--am-font)", textTransform: "uppercase" }}><ShieldCheck size={20} aria-hidden="true" /> Contrôles des fiches</h2>
      <p className="am-intro" style={{ margin: 0 }}>Repère les portraits manquants, caractères japonais, doublons, favoris invalides et images cassées. Lecture seule : rien n&apos;est modifié, tu corriges ensuite dans Membres.</p>
      <div className="am-row">
        <button type="button" className="am-btn am-btn--gold" onClick={() => run(false)} disabled={!!busy}><RefreshCw size={16} className={busy === "fiches" ? "am-spin" : ""} aria-hidden="true" /> {busy === "fiches" ? "Contrôle…" : "Contrôler les fiches"}</button>
        <button type="button" className="am-btn" onClick={() => run(true)} disabled={!!busy}><ImageIcon size={16} className={busy === "images" ? "am-spin" : ""} aria-hidden="true" /> {busy === "images" ? "Vérification des images…" : "Vérifier aussi les images"}</button>
      </div>
      {err && <p className="am-alert am-alert--error" role="alert">{err}</p>}
      {q && (
        <>
          <p role="status">
            {q.members} fiche{q.members > 1 ? "s" : ""} contrôlée{q.members > 1 ? "s" : ""}{q.hidden ? ` (dont ${q.hidden} masquée${q.hidden > 1 ? "s" : ""})` : ""} le {new Date(q.checkedAt).toLocaleString("fr-FR")} :{" "}
            <b>{q.counts.error}</b> erreur{q.counts.error > 1 ? "s" : ""}, <b>{q.counts.warn}</b> à vérifier, {q.counts.info} info{q.counts.info > 1 ? "s" : ""}.
            {q.media && <> Images : {q.media.checked} vérifiée{q.media.checked > 1 ? "s" : ""}, <b>{q.media.problems.length}</b> cassée{q.media.problems.length > 1 ? "s" : ""}.</>}
          </p>
          <div className="am-row" role="group" aria-label="Niveaux affichés">
            {(["error", "warn", "info"] as Level[]).map((l) => (
              <button key={l} type="button" className="am-btn" aria-pressed={show[l]} onClick={() => setShow((s) => ({ ...s, [l]: !s[l] }))}>{LEVEL_LABEL[l]} ({q.counts[l]})</button>
            ))}
          </div>
          {list.length === 0 && !q.media?.problems.length ? <p className="am-status is-saved">Rien à signaler pour ces niveaux.</p> : (
            <ul className="am-quality">
              {q.media?.problems.map((p, k) => (
                <li key={`m${k}`} data-level="error"><b>Image cassée</b><span><Link href={`/membres/${p.memberId}`}>{p.member}</Link> · {p.label} ({p.status})</span></li>
              ))}
              {list.map((i, k) => (
                <li key={k} data-level={i.level}><b>{LEVEL_LABEL[i.level]}</b><span><Link href={`/membres/${i.memberId}`}>{i.member}</Link> · {i.message}</span></li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export default function AdminHome() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  // Décembre : les Awards passent en tête du tableau de bord.
  const [december, setDecember] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDecember(new Date().getMonth() === 11), 0);
    for (const l of ADMIN_GROUPS.flatMap((g) => g.links)) {
      if (!l.table) continue;
      supabase.from(l.table).select("id", { count: "exact", head: true }).then(({ count, error }) => {
        if (!error && typeof count === "number") setCounts((c) => ({ ...c, [l.table!]: count }));
      });
    }
    return () => clearTimeout(t);
  }, []);
  return (
    <AdminShell section="tableau" title="Tableau de bord" intro="Les rubriques par grandes familles. Ctrl K (ou la loupe) retrouve une rubrique, une action ou un membre.">
      {december && (
        <Link href="/admin-awards?onglet=assistant" className="am-hero-card">
          <Award size={28} aria-hidden="true" />
          <span><small>Décembre, saison des Awards</small><strong>Préparer les Guilde Otaku Awards pas à pas</strong><span>Identité, calendrier, catégories, nommés, votants, annonces, cérémonie : l&apos;assistant indique ce qui reste à faire. Il n&apos;ouvre jamais le vote.</span></span>
          <ArrowRight size={22} aria-hidden="true" />
        </Link>
      )}
      {ADMIN_GROUPS.filter((g) => g.id !== "pilotage").map((g) => (
        <section key={g.id} className="am-family" aria-labelledby={`fam-${g.id}`}>
          <h2 id={`fam-${g.id}`} className="am-family-title">{g.label}</h2>
          <div className="am-hub">
            {g.links.map(({ href, table, label, desc, icon: Icon }) => (
              <Link key={href} href={href} className="am-hub-card">
                <Icon size={24} aria-hidden="true" />
                <strong>{label}</strong>
                {table && counts[table] !== undefined && <b>{counts[table]}<span className="am-sr"> éléments</span></b>}
                <span>{desc}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
      <QualityPanel />
      <SecretGenerator />
      <DrivePanel />
    </AdminShell>
  );
}
