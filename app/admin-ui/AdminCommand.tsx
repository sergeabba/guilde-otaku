"use client";

// Recherche globale de l'administration (Ctrl K, Cmd K ou « / ») : rubriques, actions
// rapides et membres. Raccourcis : « g » puis une lettre pour changer de rubrique.
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search, User, Zap } from "lucide-react";
import { ADMIN_LINKS } from "./nav";
import { fetchMembers } from "../utils/dataAdapter";

interface Item { id: string; group: string; label: string; hint?: string; href: string; icon?: React.ReactNode; external?: boolean }
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

const ACTIONS: Item[] = [
  { id: "a-new-member", group: "Actions", label: "Ajouter un membre", href: "/admin-membres?nouveau=1" },
  { id: "a-awards", group: "Actions", label: "Préparer les Awards pas à pas", hint: "Assistant", href: "/admin-awards?onglet=assistant" },
  { id: "a-hall", group: "Actions", label: "Distinctions historiques (Hall of Fame)", hint: "Awards", href: "/admin-awards?onglet=hall" },
  { id: "a-ceremony", group: "Actions", label: "Ouvrir la régie de la cérémonie", hint: "Propriétaire", href: "/admin-awards/ceremonie" },
  { id: "a-secret", group: "Actions", label: "Générer un secret pour Vercel", hint: "Tableau", href: "/admin#am-secret-title" },
  { id: "a-spotlight", group: "Actions", label: "Mettre un Otaku à l'honneur", href: "/admin-accueil" },
  { id: "a-expo", group: "Actions", label: "Composer l'exposition des Futilités", href: "/admin-atelier#exposition" },
  { id: "a-quality", group: "Actions", label: "Contrôler les fiches", href: "/admin#controles" },
  { id: "a-site", group: "Actions", label: "Voir le site public", href: "/", external: true },
];

export const SHORTCUTS: [string, string][] = [
  ["Ctrl K, Cmd K ou /", "Recherche globale"],
  ...ADMIN_LINKS.filter((l) => l.shortcut).map((l) => [`g puis ${l.shortcut}`, l.label] as [string, string]),
  ["?", "Afficher ces raccourcis"],
  ["Échap", "Fermer"],
];

export default function AdminCommand({ open, help, onHelp, onClose }: { open: boolean; help: boolean; onHelp: (v: boolean) => void; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [members, setMembers] = useState<Item[] | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => { setQ(""); setActive(0); input.current?.focus(); }, 0);
    if (!members) {
      void fetchMembers().then((l) => setMembers(l.map((m) => ({ id: `m-${m.id}`, group: "Membres", label: m.name, hint: m.rank, href: `/admin-membres?membre=${m.id}`, icon: <User size={16} aria-hidden="true" /> })))).catch(() => setMembers([]));
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { clearTimeout(t); document.body.style.overflow = prev; };
  }, [open, members]);

  const items = useMemo(() => {
    const sections: Item[] = ADMIN_LINKS.map((l) => ({ id: `s-${l.key}`, group: "Rubriques", label: l.label, hint: l.shortcut ? `g ${l.shortcut}` : undefined, href: l.href, icon: <l.icon size={16} aria-hidden="true" /> }));
    const all = [...sections, ...ACTIONS.map((a) => ({ ...a, icon: <Zap size={16} aria-hidden="true" /> })), ...(members ?? [])];
    const n = norm(q);
    if (!n) return [...sections, ...ACTIONS.map((a) => ({ ...a, icon: <Zap size={16} aria-hidden="true" /> }))];
    const words = n.split(/\s+/);
    return all
      .map((it) => { const t = norm(`${it.label} ${it.hint ?? ""} ${it.group}`); const ok = words.every((w) => t.includes(w)); return ok ? { it, score: norm(it.label).startsWith(n) ? 0 : 1 } : null; })
      .filter((x): x is { it: Item; score: number } => !!x)
      .sort((a, b) => a.score - b.score)
      .slice(0, 30)
      .map((x) => x.it);
  }, [q, members]);

  const go = (it: Item) => {
    onClose();
    if (it.external) window.open(it.href, "_blank", "noopener,noreferrer");
    else router.push(it.href);
  };

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;
  return (
    <div className="am am-cmd-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="am-cmd" role="dialog" aria-modal="true" aria-label="Recherche dans l'administration">
        <div className="am-cmd-field">
          <Search size={18} aria-hidden="true" />
          <input
            ref={input}
            value={q}
            onChange={(e) => { setQ(e.target.value); setActive(0); if (help) onHelp(false); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              else if (e.key === "Enter" && items[active]) { e.preventDefault(); go(items[active]); }
              else if (e.key === "Escape") { e.preventDefault(); onClose(); }
            }}
            placeholder="Rubrique, action ou membre"
            aria-label="Rechercher"
            role="combobox"
            aria-expanded="true"
            aria-controls="am-cmd-list"
            aria-activedescendant={items[active] ? `am-cmd-${items[active].id}` : undefined}
          />
          <kbd>Échap</kbd>
        </div>
        {help ? (
          <dl className="am-cmd-help">
            {SHORTCUTS.map(([k, v]) => (<div key={k}><dt><kbd>{k}</kbd></dt><dd>{v}</dd></div>))}
          </dl>
        ) : (
          <ul className="am-cmd-list" id="am-cmd-list" role="listbox" ref={list}>
            {items.length === 0 && <li className="am-cmd-empty">Aucun résultat pour « {q} ».{members === null ? " Chargement des membres…" : ""}</li>}
            {items.map((it, i) => {
              const head = i === 0 || items[i - 1].group !== it.group ? it.group : null;
              return (
                <li key={it.id} role="presentation">
                  {head && <p className="am-cmd-group" aria-hidden="true">{head}</p>}
                  <button type="button" id={`am-cmd-${it.id}`} role="option" aria-selected={i === active} data-i={i} className="am-cmd-item" onMouseMove={() => setActive(i)} onClick={() => go(it)}>
                    {it.icon}<span>{it.label}</span>{it.hint && <small>{it.hint}</small>}
                    {i === active && <CornerDownLeft size={14} aria-hidden="true" className="am-cmd-enter" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="am-cmd-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> naviguer <kbd>Entrée</kbd> ouvrir</span>
          <button type="button" className="am-cmd-helpbtn" aria-pressed={help} onClick={() => { onHelp(!help); input.current?.focus(); }}>{help ? "Retour aux résultats" : "Raccourcis clavier"}</button>
        </p>
      </div>
    </div>
  );
}
