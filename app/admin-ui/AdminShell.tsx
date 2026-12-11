"use client";

// Coque commune des pages d'administration : connexion, navigation entre les
// rubriques (visible sur téléphone comme sur ordinateur), déconnexion.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Award, LayoutGrid, Lock, LogOut, Menu, Search, Users, X } from "lucide-react";
import { useAdminAuth } from "../hooks/useAdminAuth";
import { ADMIN_GROUPS, ADMIN_LINKS, type AdminSection } from "./nav";
import AdminCommand from "./AdminCommand";
import "../admin-membres/admin-membres.css";
import "./admin-ui.css";

export type { AdminSection } from "./nav";

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
};

export default function AdminShell({ section, title, intro, actions, status, children }: {
  section: AdminSection;
  title: string;
  intro?: React.ReactNode;
  /** Boutons principaux de la page (toujours visibles, sans survol). */
  actions?: React.ReactNode;
  /** État d'enregistrement de la page (SaveStatus). */
  status?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { authed, checking, password, setPassword, error, errorMessage, login, logout } = useAdminAuth();
  const router = useRouter();
  const [cmd, setCmd] = useState<{ open: boolean; help: boolean }>({ open: false, help: false });
  const [drawer, setDrawer] = useState(false);
  const gPressed = useRef(0);

  // Raccourcis : Ctrl K / Cmd K / « / » (recherche), « ? » (aide), « g » puis une lettre (rubrique).
  useEffect(() => {
    if (!authed) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setCmd((c) => ({ open: !c.open, help: false })); return; }
      if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".am-sheet, .am-dialog, .am-cmd")) return;
      if (e.key === "/") { e.preventDefault(); setCmd({ open: true, help: false }); return; }
      if (e.key === "?") { e.preventDefault(); setCmd({ open: true, help: true }); return; }
      if (e.key === "g") { gPressed.current = Date.now(); return; }
      if (Date.now() - gPressed.current < 1200) {
        const link = ADMIN_LINKS.find((l) => l.shortcut === e.key.toLowerCase());
        gPressed.current = 0;
        if (link) { e.preventDefault(); router.push(link.href); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [authed, router]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawer(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  if (checking) {
    return <div className="am am-page"><p className="am-loading" role="status">Vérification de la session…</p></div>;
  }
  if (!authed) {
    return (
      <div className="am am-page am-login-page">
        <form className="am-login" onSubmit={login}>
          <span className="am-login-icon" aria-hidden="true"><Lock size={24} /></span>
          <p className="am-kicker">Guilde Otaku</p>
          <h1>Espace admin</h1>
          <label className="am-field">
            <span>Mot de passe</span>
            <input className="am-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" autoFocus aria-invalid={error} aria-describedby={error ? "am-login-err" : undefined} />
          </label>
          {error && <p id="am-login-err" className="am-alert am-alert--error" role="alert">{errorMessage}</p>}
          <button className="am-btn am-btn--gold">Se connecter</button>
          <Link href="/" className="am-link">Retour au site</Link>
        </form>
      </div>
    );
  }

  const current = ADMIN_LINKS.find((l) => l.key === section);
  const groupNav = (onPick?: () => void) => ADMIN_GROUPS.map((g) => (
    <div key={g.id} className="am-side-group">
      <p className="am-side-label">{g.label}</p>
      {g.links.map((n) => (
        <Link key={n.key} href={n.href} className="am-side-link" aria-current={n.key === section ? "page" : undefined} onClick={onPick}>
          <n.icon size={17} aria-hidden="true" /><span>{n.label}</span>
          {n.shortcut && <kbd className="am-side-kbd" aria-hidden="true">g {n.shortcut}</kbd>}
        </Link>
      ))}
    </div>
  ));
  return (
    <div className="am am-page am-layout">
      <a href="#contenu-admin" className="am-skip">Aller au contenu</a>
      <header className="am-top">
        <div className="am-top-row">
          <Link href="/admin" className="am-brand"><b>Admin</b> Guilde Otaku</Link>
          <button type="button" className="am-search-btn" onClick={() => setCmd({ open: true, help: false })} aria-label="Rechercher dans l'administration (Ctrl K)">
            <Search size={16} aria-hidden="true" /><span>Rechercher</span><kbd>Ctrl K</kbd>
          </button>
          <div className="am-top-actions">
            <Link href="/" className="am-btn am-btn--sm" target="_blank" rel="noopener noreferrer">Voir le site<span className="am-sr"> (nouvel onglet)</span></Link>
            <button type="button" className="am-btn am-btn--sm" onClick={logout}><LogOut size={15} aria-hidden="true" /><span className="am-hide-sm"> Se déconnecter</span><span className="am-sr am-show-sm">Se déconnecter</span></button>
          </div>
        </div>
        <nav className="am-nav" aria-label="Rubriques de l'administration">
          {ADMIN_LINKS.map((n) => (
            <Link key={n.key} href={n.href} className="am-nav-link" aria-current={n.key === section ? "page" : undefined}><n.icon size={17} aria-hidden="true" /><span>{n.label}</span></Link>
          ))}
        </nav>
      </header>
      <aside className="am-side" aria-label="Rubriques">
        <nav aria-label="Rubriques de l'administration">{groupNav()}</nav>
        <button type="button" className="am-side-help" onClick={() => setCmd({ open: true, help: true })}>Raccourcis clavier <kbd>?</kbd></button>
      </aside>
      <main className="am-main" id="contenu-admin">
        <div className="am-page-head">
          <div>
            {current && current.key !== "tableau" && <p className="am-crumb"><Link href="/admin">Tableau</Link> / {ADMIN_GROUPS.find((g) => g.links.includes(current))?.label}</p>}
            <h1>{title}</h1>
            {intro && <p className="am-intro">{intro}</p>}
          </div>
          {(actions || status) && <div className="am-page-actions">{status}{actions}</div>}
        </div>
        {children}
      </main>

      {/* Téléphone : barre du bas (rubriques principales, recherche, toutes les rubriques). */}
      <nav className="am-dock" aria-label="Navigation de l'administration">
        <Link href="/admin" aria-current={section === "tableau" ? "page" : undefined}><LayoutGrid size={20} aria-hidden="true" /><span>Tableau</span></Link>
        <Link href="/admin-membres" aria-current={section === "membres" ? "page" : undefined}><Users size={20} aria-hidden="true" /><span>Membres</span></Link>
        <Link href="/admin-awards" aria-current={section === "awards" ? "page" : undefined}><Award size={20} aria-hidden="true" /><span>Awards</span></Link>
        <button type="button" onClick={() => setCmd({ open: true, help: false })}><Search size={20} aria-hidden="true" /><span>Chercher</span></button>
        <button type="button" onClick={() => setDrawer(true)} aria-expanded={drawer} aria-controls="am-drawer"><Menu size={20} aria-hidden="true" /><span>Rubriques</span></button>
      </nav>
      {drawer && (
        <div className="am-drawer-back" onClick={(e) => { if (e.target === e.currentTarget) setDrawer(false); }}>
          <div className="am-drawer" id="am-drawer" role="dialog" aria-modal="true" aria-label="Toutes les rubriques">
            <div className="am-drawer-head"><p>Toutes les rubriques</p><button type="button" className="am-icon" onClick={() => setDrawer(false)} aria-label="Fermer"><X size={20} aria-hidden="true" /></button></div>
            <nav aria-label="Rubriques de l'administration">{groupNav(() => setDrawer(false))}</nav>
          </div>
        </div>
      )}
      <AdminCommand open={cmd.open} help={cmd.help} onHelp={(help) => setCmd((c) => ({ ...c, help }))} onClose={() => setCmd({ open: false, help: false })} />
    </div>
  );
}
