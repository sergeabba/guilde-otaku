// Colonne d'identité du format paysage : la carte occupe la gauche, le membre est présenté à droite.
// Uniquement des données de la fiche : rien n'est ajouté quand un champ est vide.
import type { Member } from "../../data/members";
import { rankRomaji, type Rank } from "../../app/config/ranks";
import { portraitCharacter, portraitSeries } from "../series-logo";
import { PAPER, cutWords, loadFonts, ogResponse } from "./member-art";

export async function renderLandscapeIdentity(m: Member, accent: string, width: number, height: number, scale: number): Promise<Buffer> {
  const series = portraitSeries(m)?.title;
  const role = [portraitCharacter(m), series].filter(Boolean).join(" · ");
  const romaji = rankRomaji[m.rank as Rank];
  const words = m.name.split(/\s+/);
  // Le mot le plus long doit tenir sur une ligne (Barlow Condensed 900 : environ 0,5 em par capitale).
  const size = Math.min(words.length > 2 ? 150 : 190, Math.floor(width / (Math.max(...words.map((w) => w.length)) * 0.52)));
  const small = { display: "flex", fontFamily: "Barlow Condensed", fontWeight: 700, textTransform: "uppercase", letterSpacing: 6 } as const;
  const res = await ogResponse(
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width, height, color: PAPER }}>
      <div style={{ ...small, fontSize: 28, color: accent }}>{`Guilde Otaku · N°${String(m.id).padStart(3, "0")}`}</div>
      <div style={{ display: "flex", flexWrap: "wrap", marginTop: 12, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: size, lineHeight: 0.98, textTransform: "uppercase" }}>{m.name}</div>
      <div style={{ display: "flex", width: 150, height: 10, marginTop: 24, background: accent }} />
      <div style={{ ...small, fontSize: 40, marginTop: 26 }}>{romaji ? `${m.rank} · ${romaji}` : m.rank}</div>
      {role ? <div style={{ ...small, fontSize: 30, marginTop: 10, letterSpacing: 3, opacity: 0.78 }}>{role}</div> : null}
      {m.bio?.trim() ? <div style={{ display: "flex", fontFamily: "Barlow", fontWeight: 500, fontSize: 32, lineHeight: 1.4, marginTop: 34, maxWidth: Math.min(width, 860), opacity: 0.9 }}>{cutWords(m.bio.trim(), 220)}</div> : null}
      {m.birthday?.trim() ? <div style={{ ...small, fontSize: 26, marginTop: 30, letterSpacing: 4, opacity: 0.7 }}>{`Anniversaire : ${m.birthday.trim()}`}</div> : null}
    </div>,
    width, height, scale, await loadFonts(),
  );
  return Buffer.from(await res.arrayBuffer());
}
