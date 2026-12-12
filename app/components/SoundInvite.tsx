"use client";

// Invitation discrète : « Activer l'expérience sonore de la Guilde ». Elle n'apparaît que
// là où le son a un sens (fiche d'un membre, dont le thème peut démarrer), jamais sur
// l'accueil ni sur les rubriques où elle masquerait le contenu principal.
// Accepter, refuser ou ignorer (la question revient à la visite suivante). Un refus
// n'est jamais annulé automatiquement : seul le visiteur peut réactiver le son
// (réglage du pied de page ou du lecteur).
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Volume2, X } from "lucide-react";
import { readPrefs, writePrefs } from "../../lib/audio-bus";

const SESSION_KEY = "gk-sound-invite-later";

export default function SoundInvite({ onEnable }: { onEnable: () => void }) {
  const [show, setShow] = useState(false);
  const pathname = usePathname();
  const hidden = !/^\/membres\/[^/]+\/?$/.test(pathname);

  useEffect(() => {
    if (hidden) return;
    let later = false;
    try { later = sessionStorage.getItem(SESSION_KEY) === "1"; } catch { /* stockage indisponible */ }
    if (later || readPrefs().consent !== "unset") return;
    const t = setTimeout(() => setShow(true), 2500);
    return () => clearTimeout(t);
  }, [hidden]);

  if (!show || hidden) return null;
  const done = () => setShow(false);
  return (
    <aside className="snd-invite" role="dialog" aria-labelledby="snd-invite-t" aria-describedby="snd-invite-d">
      <span className="snd-invite-ic" aria-hidden="true"><Volume2 size={20} /></span>
      <div className="snd-invite-txt">
        <strong id="snd-invite-t">Activer l&apos;expérience sonore de la Guilde</strong>
        <span id="snd-invite-d">Le thème de chaque membre démarre à l&apos;ouverture de sa fiche.</span>
      </div>
      <div className="snd-invite-act">
        <button type="button" className="gk-btn gk-btn--sm" onClick={() => { writePrefs({ consent: "on" }); onEnable(); done(); }}>Activer</button>
        <button type="button" className="gk-btn gk-btn--ghost gk-btn--sm" onClick={() => { writePrefs({ consent: "off" }); done(); }}>Non merci</button>
      </div>
      <button type="button" className="snd-invite-x" aria-label="Plus tard" onClick={() => { try { sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* rien */ } done(); }}>
        <X size={16} aria-hidden="true" />
      </button>
    </aside>
  );
}
