"use client";

import Link from "next/link";
import GlobalFaceToggle from "./GlobalFaceToggle";
import { useCallback, useEffect, useRef, useState } from "react";
import { useBackClose } from "../hooks/useBackClose";
import { createPortal } from "react-dom";
import { ChevronDown, Menu, Moon, Search, Sun, X } from "lucide-react";
import { IconAwards, IconBiblio, IconFighters, IconGuilde, IconSommaire, IconTeams } from "./GuildeIcons";
import { useNavEvent, type NavEventData } from "./NavEvent";
import { useTheme } from "../context/ThemeContext";
import { NAV_GROUPS, RUBRIC_INK, groupOf, navEntry, type PageId } from "../config/nav";
import { lockOverlay } from "../../lib/overlay-lock";

interface GuildeHeaderProps {
  activePage: PageId;
  accentColor?: string;
  /** Fond personnalisé (pages à ambiance propre). */
  bgColor?: string;
  /** "#111" force un en-tête clair, toute autre valeur un en-tête sombre. */
  textColor?: string;
  /** Force le ton quand la page a une ambiance fixe, indépendante du thème global. */
  tone?: "dark" | "light";
  rightSlot?: React.ReactNode;
}

const QUICK_LINKS = [
  { id: "membres", label: "La Guilde", href: "/", Icon: IconGuilde },
  { id: "teams", label: "Teams", href: "/teams", Icon: IconTeams },
  { id: "fighters", label: "Fighters", href: "/fighters", Icon: IconFighters },
  { id: "bibliotheque", label: "Biblio", href: "/bibliotheque", Icon: IconBiblio },
] as const;

export function openSearch() {
  window.dispatchEvent(new Event("guilde:search"));
}

export default function GuildeHeader({
  activePage,
  accentColor: accentProp,
  bgColor,
  textColor,
  tone,
  rightSlot,
}: GuildeHeaderProps) {
  const accentColor = accentProp ?? RUBRIC_INK[activePage] ?? "#c9a84c";
  const { isDark, toggle } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  // Pendant un événement à la une, il prend la place de Fighters dans le dock mobile.
  const navEvent = useNavEvent();
  const dockLinks = navEvent
    ? [QUICK_LINKS[0], { id: "awards" as const, label: navEvent.kind === "awards" ? "Awards" : "À la une", href: navEvent.href, Icon: IconAwards }, QUICK_LINKS[1], QUICK_LINKS[3]]
    : QUICK_LINKS;
  // Rubrique courante sur <html> : le trait de pinceau sous le titre change selon la page.
  useEffect(() => { document.documentElement.dataset.page = activePage; }, [activePage]);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const resolvedTone: "dark" | "light" =
    tone ?? (textColor ? (textColor === "#111" ? "light" : "dark") : isDark ? "dark" : "light");

  // Fermeture animée du sommaire (la planche se replie), puis retrait ; au doigt, balayer vers la gauche.
  const [menuClosing, setMenuClosing] = useState(false);
  const menuSwipe = useRef<{ x: number; y: number } | null>(null);
  const finishClose = useCallback(() => {
    setMenuOpen(false); setMenuClosing(false);
    burgerRef.current?.focus();
  }, []);
  const closeMenu = useCallback(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { finishClose(); return; }
    setMenuClosing(true);
  }, [finishClose]);
  useEffect(() => {
    if (!menuClosing) return;
    const t = window.setTimeout(finishClose, 400);
    return () => window.clearTimeout(t);
  }, [menuClosing, finishClose]);

  useBackClose(menuOpen, () => setMenuOpen(false));

  // Menu mobile : verrou du scroll, Échap, piège de focus
  useEffect(() => {
    if (!menuOpen) return;
    const unlock = lockOverlay({ hideFloats: false });
    const node = menuRef.current;
    node?.querySelector<HTMLElement>("a[aria-current='page'], a")?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { closeMenu(); return; }
      if (e.key !== "Tab" || !node) return;
      const items = node.querySelectorAll<HTMLElement>("a, button");
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      unlock();
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen, closeMenu]);

  const vars = { "--gk-accent": accentColor, ...(bgColor ? { background: bgColor } : {}) } as React.CSSProperties;

  return (
    <header className={`gk-header tone-${resolvedTone}`} style={vars}>
      <div className={`gk-mast${rightSlot ? " has-slot" : ""}`}>
        <Link href="/" className="gk-brand" aria-label="Guilde Otaku, accueil">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-header.png" alt="" width={44} height={38} />
          <div>
            <div className="gk-brand-name">GUILDE OTAKU</div>
            <div className="gk-brand-sub">
              DEPUIS 2020 <i aria-hidden="true">Otaku Girudo</i>
            </div>
          </div>
        </Link>

        <div className="gk-mast-actions">
          {rightSlot}
          <GlobalFaceToggle className="gk-portrait-desktop" />
          <button type="button" className="gk-search-btn" onClick={openSearch} aria-label="Rechercher dans la Guilde">
            <Search size={17} aria-hidden="true" />
            <span>Rechercher</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button
            type="button"
            className="gk-icon-btn gk-theme-btn"
            onClick={toggle}
            aria-label={isDark ? "Passer en mode clair" : "Passer en mode sombre"}
          >
            {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          <button
            ref={burgerRef}
            type="button"
            className="gk-icon-btn gk-burger"
            onClick={() => setMenuOpen(true)}
            aria-label="Ouvrir le sommaire"
            aria-expanded={menuOpen}
            aria-haspopup="dialog"
          >
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <GroupedNav activePage={activePage} navEvent={navEvent} />

      {activePage !== "fighters" && <nav className="gk-mobile-dock" aria-label="Navigation rapide">
        {dockLinks.map(({ id, label, href, Icon }) => (
          <Link key={id} href={href} aria-current={activePage === id ? "page" : undefined} className={navEvent && id === "awards" && href === navEvent.href ? "gk-dock-event" : undefined} style={navEvent && id === "awards" ? { "--gk-event": navEvent.accent } as React.CSSProperties : undefined}>
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-expanded={menuOpen}
          aria-controls="gk-chapter-menu"
          aria-label="Ouvrir les autres chapitres"
        >
          <IconSommaire />
          <span>Sommaire</span>
        </button>
      </nav>}

      {menuOpen && typeof document !== "undefined" && createPortal(
        <div
          ref={menuRef}
          id="gk-chapter-menu"
          className={`gk-menu tone-${resolvedTone}`}
          role="dialog"
          aria-modal="true"
          aria-label="Sommaire"
          data-closing={menuClosing ? "" : undefined}
          onAnimationEnd={(e) => { if (menuClosing && e.target === e.currentTarget) finishClose(); }}
          onTouchStart={(e) => { const t = e.touches[0]; menuSwipe.current = { x: t.clientX, y: t.clientY }; }}
          onTouchEnd={(e) => {
            const s0 = menuSwipe.current; menuSwipe.current = null; const t = e.changedTouches[0];
            if (s0 && t && s0.x - t.clientX > 80 && Math.abs(t.clientY - s0.y) < 60) closeMenu();
          }}
          style={{ "--gk-accent": accentColor } as React.CSSProperties}
        >
          <div className="gk-menu-head">
            <strong>SOMMAIRE <span className="gk-jp" aria-hidden="true">Mokuji</span></strong>
            <button type="button" className="gk-icon-btn" onClick={closeMenu} aria-label="Fermer le sommaire">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          {navEvent && (
            <Link href={navEvent.href} className="gk-menu-event" style={{ "--gk-event": navEvent.accent } as React.CSSProperties} onClick={() => setMenuOpen(false)}>
              <IconAwards aria-hidden="true" />
              <span><small>À la une</small>{navEvent.kind === "awards" ? `Guilde Otaku ${navEvent.title}` : navEvent.title}</span>
            </Link>
          )}
          <div className="gk-portrait-menu">
            <GlobalFaceToggle />
          </div>
          <div className="gk-menu-groups">
            {NAV_GROUPS.map((g, gi) => (
              <section key={g.id} className="gk-menu-group" style={{ "--i": gi } as React.CSSProperties} aria-label={g.label}>
                <h2>{g.label} <i aria-hidden="true">{g.jp}</i></h2>
                <ul>
                  {g.items.map((id) => { const l = navEntry(id); return (
                    <li key={id}>
                      <Link href={l.href} aria-current={activePage === id ? "page" : undefined} onClick={() => setMenuOpen(false)}>
                        <span>{l.label}</span>
                        <small>{l.blurb}</small>
                      </Link>
                    </li>
                  ); })}
                </ul>
              </section>
            ))}
          </div>
          <div className="gk-menu-foot">
            <button
              type="button"
              className="gk-btn gk-btn--ghost gk-btn--sm"
              onClick={() => { setMenuOpen(false); openSearch(); }}
            >
              <Search size={16} aria-hidden="true" /> Rechercher
            </button>
            <button type="button" className="gk-btn gk-btn--ghost gk-btn--sm" onClick={toggle}>
              {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
              {isDark ? "Mode clair" : "Mode sombre"}
            </button>
          </div>
        </div>,
        document.body
      )}
    </header>
  );
}

/**
 * Navigation ordinateur : trois familles ; chacune ouvre un panneau avec ses rubriques
 * (survol, clic ou clavier). La famille de la page en cours est mise en avant.
 */
function GroupedNav({ activePage, navEvent }: { activePage: PageId; navEvent: NavEventData | null }) {
  const [open, setOpen] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const current = groupOf(activePage)?.id;
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!navRef.current?.contains(e.target as Node)) setOpen(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const hover = (id: string | null) => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(id), id ? 60 : 180); };
  return (
    <nav ref={navRef} className="gk-nav gk-nav--groups" aria-label="Rubriques" onPointerLeave={(e) => { if (e.pointerType === "mouse") hover(null); }}>
      {NAV_GROUPS.map((g) => (
        <div key={g.id} className={`gk-navg${current === g.id ? " is-current" : ""}${open === g.id ? " is-open" : ""}`} onPointerEnter={(e) => { if (e.pointerType === "mouse") hover(g.id); }}>
          <button type="button" aria-expanded={open === g.id} aria-controls={`gk-navg-${g.id}`} onClick={() => setOpen((o) => (o === g.id ? null : g.id))}>
            {g.label} <ChevronDown size={15} aria-hidden="true" />
          </button>
          <div id={`gk-navg-${g.id}`} className="gk-navg-panel" hidden={open !== g.id}>
            <span className="gk-navg-jp" aria-hidden="true">{g.jp}</span>
            {g.items.map((id) => { const l = navEntry(id); return (
              <Link key={id} href={l.href} aria-current={activePage === id ? "page" : undefined} onClick={() => setOpen(null)}>
                <strong>{l.label}</strong><small>{l.blurb}</small>
              </Link>
            ); })}
          </div>
        </div>
      ))}
      {navEvent && (
        <Link href={navEvent.href} className="gk-nav-event" aria-current={activePage === "awards" && navEvent.kind === "awards" ? "page" : undefined} style={{ "--gk-event": navEvent.accent } as React.CSSProperties}>
          <i aria-hidden="true" /> {navEvent.title}
        </Link>
      )}
      {/* Raccourci direct vers la rubrique en cours, pour savoir où l'on est. */}
      <span className="gk-nav-here" aria-hidden="true">{navEntry(activePage)?.label}</span>
    </nav>
  );
}
