"use client";

// Thème musical personnel (Character Theme) d'un membre.
// - useCharacterTheme : à l'ouverture de la fiche, propose le thème au lecteur global
//   selon les préférences du visiteur (consentement, « suivre / garder / aucun »).
//   Monté une fois par fiche : passer de Personnage à Databook, Planche ou Carte ne le
//   relance pas, et revenir sur une fiche déjà écoutée ne redémarre pas la piste.
// - CharacterThemeButton : lecture volontaire (toujours possible, même sans consentement).
// Aucun thème n'est attribué par défaut : sans thème configuré, rien ne démarre.
import { useEffect, useRef } from "react";
import { Music2, Pause, Play } from "lucide-react";
import type { MemberTrack } from "../../../lib/member-extras";
import { isPlayable } from "../../../lib/music";
import { useMusicDock, type DockTrack } from "../MusicDock";

export function themeTrack(t: MemberTrack, owner: { id: number; name: string }, accent?: string): DockTrack {
  return { ...t, owner: owner.name.split(" ")[0], ownerId: owner.id, kind: "theme", accent };
}

export function useCharacterTheme(track: DockTrack | null) {
  const dock = useMusicDock();
  const offered = useRef<string | null>(null);
  useEffect(() => {
    if (!dock || !track || !isPlayable(track)) return;
    const k = `${track.provider}:${track.id}`;
    if (offered.current === k) return;
    offered.current = k;
    const t = setTimeout(() => dock.offerTheme(track), 600); // après l'apparition de la fiche
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule proposition par piste
  }, [track?.provider, track?.id]);
}

export default function CharacterThemeButton({ track, className = "gk-btn gk-btn--ghost" }: { track: DockTrack | null; className?: string }) {
  const dock = useMusicDock();
  useCharacterTheme(track);
  if (!dock || !track || !isPlayable(track)) return null;
  const on = dock.isCurrent(track);
  const playing = on && dock.playing;
  return (
    <button type="button" className={`${className} mt-theme-btn${playing ? " is-playing" : ""}`} onClick={() => (on ? dock.toggle() : dock.play([track], 0))}
      aria-label={playing ? `Mettre en pause le thème de ${track.owner ?? "ce membre"}` : `Écouter le thème de ${track.owner ?? "ce membre"}${track.title ? ` : ${track.title}` : ""}`}>
      {playing ? <Pause size={17} aria-hidden="true" /> : on ? <Play size={17} aria-hidden="true" /> : <Music2 size={17} aria-hidden="true" />}
      {playing ? "Thème en cours" : "Écouter son thème"}
    </button>
  );
}
