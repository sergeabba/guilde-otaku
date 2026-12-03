// Marque de rubrique : petit sceau opaque de la rubrique et étiquette en lame avec son numéro
// et son nom. DA v5 : plus de grand sceau transparent en filigrane derrière le titre ; la
// rubrique se reconnaît à sa composition. Rendu serveur.
import Sceau from "./Sceau";
import Lame from "./Lame";
import { chapterOf } from "../../config/nav";

export default function RubricMark({ rubric, no: given, label, romaji, tone = "paper" }: { rubric: string; no: string; label: string; romaji?: string; tone?: "paper" | "red" | "ink" | "gold" }) {
  // Numéro du sommaire quand la rubrique y figure (un seul numéro par rubrique sur tout le site).
  const no = chapterOf(rubric) ?? given;
  return (
    <>
      <p className="rm-tag">
        <Sceau rubric={rubric} tone={tone === "paper" ? "ink" : tone} size={40} />
        <Lame tone="ink" shadow="acc" seed={rubric} tilt={-3}><b className="rm-no">{no}</b>{label}</Lame>
        {romaji && <span className="rm-romaji">{romaji}</span>}
      </p>
    </>
  );
}
