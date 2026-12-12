// Fiche Personnage téléchargeable (Signature et Complète) et Databook. Ce ne sont pas des captures
// d'écran : chaque document est composé pour l'export, sans aucun élément d'interface.
// Identité du membre : famille artistique, polices et couleurs de sa carte (lib/card/design.ts),
// elles-mêmes tirées de son thème personnel et de son portrait. Aucun contenu inventé.
import type { Member } from "../../data/members";
import { POUVOIRS } from "../../data/pouvoirs";
import { COUNTRIES } from "../../app/config/countries";
import { rankAccents, rankLogos, rankRomaji, type Rank } from "../../app/config/ranks";
import { featuredWorks, memberAwards, objectPosition, workTitle } from "../member-extras";
import { mix, resolveTheme } from "../member-theme";
import { portraitAutoPalette } from "../portrait-palette-server";
import { FAMILY_LABEL, resolveCardDesign, type CardFont, type ResolvedCardDesign } from "../card/design";
import { cardFontData, fontCss, pickFont } from "./card-fonts";
import { Photo, UPPER, fitName, grainSvg, loadPic, ornamentSvg, type Pic } from "./collector-card";
import { GOLD, INK, PAPER, awardText, cut, cutWords, hexA, metalGradient, EDITIONS, onAccent, portraitData, safeHex, ogResponse } from "./member-art";
import { PROVIDER_LABEL } from "../music";

export const PERSO_SIZE = { width: 1080, height: 1620 } as const;
export const A4_SIZE = { width: 1240, height: 1754 } as const;

interface Ctx {
  d: ResolvedCardDesign;
  primary: string;
  secondary: string;
  NF: CardFont;
  TF: CardFont;
  fallbacks: { role: "nom" | "titres"; from: CardFont; to: CardFont }[];
  fonts: Awaited<ReturnType<typeof cardFontData>>;
  main: Pic | null;
  second: Pic | null;
  mainIsAnime: boolean;
  rankLogo: string | null;
  metal: [string, string, string];
}

async function context(m: Member, origin: string, face: "anime" | "real" | "both", scale: number, titles: string): Promise<Ctx> {
  const rankAccent = safeHex(rankAccents[m.rank as Rank] ?? m.color);
  const computed = await portraitAutoPalette(m.animeChar).catch(() => null);
  const theme = resolveTheme(m.extras?.theme, rankAccent, m.animeChar, computed);
  const d = resolveCardDesign(m.extras?.card, { id: m.id, ambiance: theme.ambiance, portraitColor: computed?.primary ?? null, portrait: m.animeChar, primary: theme.primary, secondary: theme.secondary });
  const [nc, tc] = await Promise.all([pickFont(d.name, m.name), pickFont(d.title, titles)]);
  const mainIsAnime = !(face === "real" && m.photo) && !!m.animeChar;
  const [main, second, rankLogo, fonts] = await Promise.all([
    loadPic(mainIsAnime ? m.animeChar : m.photo, origin, scale > 1 ? 1920 : 1080),
    face === "both" && m.animeChar && m.photo ? loadPic(m.photo, origin, scale > 1 ? 1080 : 640) : Promise.resolve(null),
    portraitData(rankLogos[m.rank as Rank], origin, 128),
    cardFontData([nc.font, tc.font]),
  ]);
  const fallbacks: Ctx["fallbacks"] = [];
  if (nc.fallbackFrom) fallbacks.push({ role: "nom", from: nc.fallbackFrom, to: nc.font });
  if (tc.fallbackFrom) fallbacks.push({ role: "titres", from: tc.fallbackFrom, to: tc.font });
  return {
    d, primary: safeHex(d.primary), secondary: safeHex(d.secondary), NF: nc.font, TF: tc.font, fallbacks, fonts,
    main, second, mainIsAnime, rankLogo, metal: (EDITIONS[m.rank]?.metal ?? ["#6b5a2a", "#f3e3b0", "#a68a3c"]) as [string, string, string],
  };
}

const facts = (m: Member) => {
  const country = COUNTRIES.find((c) => c.code === m.country);
  return [
    ["Grade", `${m.rank}${rankRomaji[m.rank as Rank] ? ` · ${rankRomaji[m.rank as Rank]}` : ""}`],
    m.extras?.animeSeries?.character ? ["Personnage", m.extras.animeSeries.character] : null,
    m.extras?.animeSeries?.title ? ["Univers", m.extras.animeSeries.title] : null,
    country ? ["Pays", country.label] : null,
    m.birthday ? ["Anniversaire", m.birthday] : null,
  ].filter((x): x is [string, string] => !!x);
};

const titlesOf = (m: Member) => {
  const pv = POUVOIRS[m.id];
  return [m.rank, m.extras?.animeSeries?.character, m.extras?.animeSeries?.title, pv?.bankai.nom, pv?.domaine.nom, m.special?.name, "FICHE PERSONNAGE GUILDE OTAKU DOSSIER OFFICIEL"].filter(Boolean).join(" ");
};

const T = (f: CardFont, size: number, extra: React.CSSProperties = {}): React.CSSProperties => ({ display: "flex", ...fontCss(f), fontSize: size, ...(UPPER[f] || f === "cinzel" ? { textTransform: "uppercase" as const } : {}), ...extra });
const label = (txt: string, color: string, size = 20): React.ReactElement => <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: size, letterSpacing: 3, color, textTransform: "uppercase" }}>{txt}</div>;

/* ------------------------------------------------------------------ Signature (affiche JRPG) */

export async function renderPersonnageSignature(m: Member, origin: string, face: "anime" | "real" | "both" = "both", scale = 1) {
  const { width: W, height: H } = PERSO_SIZE;
  const c = await context(m, origin, face, scale, titlesOf(m));
  const { d, primary, secondary, NF, TF } = c;
  const pv = POUVOIRS[m.id] ?? null;
  const awards = memberAwards(m);
  const stats = m.stats ? ([["Force", m.stats.force], ["Vitesse", m.stats.vitesse], ["Technique", m.stats.technique]] as const).filter(([, v]) => typeof v === "number" && v > 0) : [];
  const theme = m.extras?.characterTheme;
  const bg = mix(primary, INK, 0.88);
  const nameText = UPPER[NF] ? m.name.toUpperCase() : m.name;
  // Le portrait (incliné, bord gauche vers x = 464) borne la colonne du titre à 390 px.
  const ns = fitName(m.name, NF, 390, 140, d.tracking, 4);
  const orn = ornamentSvg(d.ornament, W, H, mix(primary, "#ffffff", 0.3), secondary, 0.22, m.id * 31, W * 0.66, H * 0.34);
  const focus = d.focus ? `${d.focus.x}% ${d.focus.y}%` : objectPosition(c.mainIsAnime ? m.extras?.animeFocus : m.extras?.photoFocus, "50% 16%");

  const tree = (
    <div style={{ position: "relative", display: "flex", width: W, height: H, background: bg, color: PAPER, overflow: "hidden" }}>
      <div style={{ position: "absolute", top: 0, left: 0, width: W, height: H, display: "flex", backgroundImage: `linear-gradient(115deg, ${hexA(primary, 0.85)} 0%, ${hexA(primary, 0.85)} 34%, ${hexA(secondary, 0.4)} 34%, ${hexA(bg, 0)} 70%)` }} />
      {orn && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={orn} width={W} height={H} alt="" style={{ position: "absolute", top: 0, left: 0, width: W, height: H }} />
      )}
      {/* Le personnage en grand, à droite, qui déborde vers le bas. */}
      <div style={{ position: "absolute", right: -40, top: 90, display: "flex", transform: "rotate(2deg)", border: `8px solid ${PAPER}`, boxShadow: `18px 18px 0 ${INK}` }}>
        <Photo pic={c.main} w={640} h={1000} focus={focus} zoom={d.zoom} />
      </div>
      {c.second && (
        <div style={{ position: "absolute", right: 520, top: 860, display: "flex", padding: 8, paddingBottom: 26, background: PAPER, border: `3px solid ${INK}`, transform: "rotate(-5deg)" }}>
          <Photo pic={c.second} w={190} h={226} focus={objectPosition(m.extras?.photoFocus, "50% 20%")} zoom={1} />
        </div>
      )}
      {/* Colonne gauche : titre de présentation. */}
      <div style={{ position: "absolute", left: 56, top: 70, width: 390, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", padding: "6px 14px", background: INK, color: PAPER, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 24, letterSpacing: 4 }}>FICHE PERSONNAGE</div>
          <div style={{ display: "flex", marginLeft: 12, fontFamily: "Dela Gothic One", fontSize: 30, color: onAccent(primary) }}>{`N°${String(m.id).padStart(3, "0")}`}</div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", ...fontCss(NF), fontSize: ns, lineHeight: 1, letterSpacing: d.tracking, color: PAPER, marginTop: 26, textShadow: `6px 6px 0 ${INK}` }}>{nameText}</div>
        {(m.extras?.animeSeries?.character || m.extras?.animeSeries?.title) && (
          <div style={T(TF, 32, { color: onAccent(primary) === INK ? INK : PAPER, marginTop: 18, flexWrap: "wrap" })}>{[m.extras?.animeSeries?.character, m.extras?.animeSeries?.title].filter(Boolean).join(" · ")}</div>
        )}
        <div style={{ display: "flex", alignItems: "center", marginTop: 22 }}>
          {c.rankLogo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.rankLogo} width={64} height={64} alt="" style={{ width: 64, height: 64, objectFit: "contain", marginRight: 12 }} />
          )}
          <div style={{ display: "flex", padding: "4px 14px", backgroundImage: metalGradient(c.metal, 90), color: INK, border: `3px solid ${INK}`, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 30, textTransform: "uppercase" }}>{m.rank}</div>
        </div>
      </div>
      {/* Bas : pouvoirs, statistiques, distinctions, thème musical. */}
      <div style={{ position: "absolute", left: 56, width: W - 112, bottom: 60, display: "flex", flexDirection: "column", padding: "28px 30px", background: hexA(INK, 0.9), border: `4px solid ${PAPER}`, boxShadow: `12px 12px 0 ${primary}` }}>
        {pv && (
          <div style={{ display: "flex" }}>
            {([["Bankai", pv.bankai], ["Extension du territoire", pv.domaine]] as const).map(([k, p], i) => (
              <div key={k} style={{ display: "flex", flexDirection: "column", width: 452, marginLeft: i ? 32 : 0 }}>
                {label(k, primary === INK ? GOLD : mix(primary, PAPER, 0.3))}
                <div style={T(TF, 34, { color: PAPER, marginTop: 4 })}>{cut(p.nom, 28)}</div>
                <div style={{ display: "flex", fontFamily: "Barlow", fontWeight: 500, fontSize: 22, lineHeight: 1.3, color: hexA(PAPER, 0.82), marginTop: 6 }}>{cutWords(p.effet, 130)}</div>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: pv ? 22 : 0 }}>
          <div style={{ display: "flex", flexDirection: "column", width: 470 }}>
            {stats.map(([k, v]) => (
              <div key={k} style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
                <div style={{ display: "flex", width: 120, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 22, letterSpacing: 2, color: hexA(PAPER, 0.7), textTransform: "uppercase" }}>{k}</div>
                <div style={{ display: "flex", width: 280, height: 16, background: hexA(PAPER, 0.12) }}>
                  <div style={{ display: "flex", width: Math.round((280 * Math.min(100, v)) / 100), height: 16, backgroundImage: `linear-gradient(90deg, ${secondary}, ${primary})` }} />
                </div>
                <div style={{ display: "flex", marginLeft: 12, fontFamily: "Dela Gothic One", fontSize: 26 }}>{String(v)}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", width: 420 }}>
            {awards.slice(0, 2).map((a, i) => (
              <div key={i} style={{ display: "flex", marginBottom: 8, padding: "4px 12px", background: i ? "transparent" : GOLD, color: i ? GOLD : INK, border: `3px solid ${GOLD}`, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 22, textTransform: "uppercase" }}>{cut(awardText(a), 32)}</div>
            ))}
            {theme && (theme.title || theme.artist) && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", marginTop: 4 }}>
                {label("Thème musical", hexA(PAPER, 0.6), 17)}
                <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 24 }}>{cut([theme.title, theme.artist].filter(Boolean).join(" · "), 40)}</div>
              </div>
            )}
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 56, bottom: 22, display: "flex", fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 18, letterSpacing: 4, color: hexA(PAPER, 0.55) }}>{`GUILDE OTAKU · ${FAMILY_LABEL[d.family].toUpperCase()}`}</div>
    </div>
  );
  return {
    image: await ogResponse(tree, W, H, scale, c.fonts),
    fallbacks: c.fallbacks, family: d.family,
  };
}

/* ------------------------------------------------------------------ Complète (pages A4) */

type Block = { h: number; node: React.ReactElement };

export async function renderPersonnageComplete(m: Member, origin: string, face: "anime" | "real" | "both" = "both", scale = 1) {
  const { width: W, height: H } = A4_SIZE;
  const c = await context(m, origin, face, scale, titlesOf(m));
  const { d, primary, NF, TF } = c;
  const pv = POUVOIRS[m.id] ?? null;
  const awards = memberAwards(m);
  const works = [...featuredWorks(m.extras?.favoriteAnime, 12), ...featuredWorks(m.extras?.favoriteManga, 12)];
  const tracks = [...(m.extras?.characterTheme ? [{ ...m.extras.characterTheme, role: "Thème" }] : []), ...(m.extras?.favoriteOst ?? []).map((t) => ({ ...t, role: "OST" })), ...(m.extras?.music ?? []).map((t) => ({ ...t, role: "Musique" }))].filter((t) => t.title || t.artist);
  const accentText = mix(primary, INK, 0.45);
  const M = 80, inner = W - 2 * M;
  const nameText = UPPER[NF] ? m.name.toUpperCase() : m.name;

  // Contenu découpé en blocs ; les pages se remplissent dans l'ordre, sans couper un bloc.
  const blocks: Block[] = [];
  const section = (title: string) => blocks.push({ h: 70, node: <div style={{ display: "flex", alignItems: "center", marginTop: 26, marginBottom: 10 }}><div style={{ display: "flex", width: 14, height: 30, background: primary, marginRight: 12 }} /><div style={T(TF, 34, { color: INK })}>{title}</div></div> });
  if (m.bio?.trim()) {
    section("Biographie");
    const lines = Math.ceil(m.bio.length / 70);
    blocks.push({ h: lines * 38 + 10, node: <div style={{ display: "flex", fontFamily: "Barlow", fontWeight: 500, fontSize: 27, lineHeight: 1.4, color: INK }}>{m.bio.trim()}</div> });
  }
  if (pv) {
    section("Pouvoirs");
    for (const [k, p] of [["Bankai", pv.bankai], ["Extension du territoire", pv.domaine]] as const) {
      blocks.push({
        h: 64 + Math.ceil(p.effet.length / 72) * 36 + 24, node: (
          <div style={{ display: "flex", flexDirection: "column", marginBottom: 18, paddingLeft: 18, borderLeft: `6px solid ${primary}` }}>
            {label(k, accentText)}
            <div style={{ display: "flex", alignItems: "baseline" }}><div style={T(TF, 32, { color: INK })}>{p.nom}</div><div style={{ display: "flex", marginLeft: 12, fontFamily: "Barlow", fontWeight: 500, fontSize: 22, color: hexA(INK, 0.6) }}>{p.sens}</div></div>
            <div style={{ display: "flex", fontFamily: "Barlow", fontWeight: 500, fontSize: 25, lineHeight: 1.4, color: INK }}>{p.effet}</div>
          </div>
        ),
      });
    }
  }
  if (m.special?.name && m.special.name !== "—") {
    section("Attaque spéciale");
    blocks.push({ h: 100, node: <div style={{ display: "flex", flexDirection: "column" }}><div style={T(TF, 32, { color: INK })}>{m.special.name}</div>{m.special.effect && m.special.effect !== "—" && <div style={{ display: "flex", fontFamily: "Barlow", fontWeight: 500, fontSize: 25, color: INK }}>{m.special.effect}</div>}</div> });
  }
  if (m.stats) {
    section("Statistiques");
    blocks.push({ h: 70, node: <div style={{ display: "flex" }}>{([["Force", m.stats.force], ["Vitesse", m.stats.vitesse], ["Technique", m.stats.technique]] as const).map(([k, v]) => <div key={k} style={{ display: "flex", alignItems: "baseline", marginRight: 46 }}>{label(k, accentText, 24)}<div style={{ display: "flex", marginLeft: 10, fontFamily: "Dela Gothic One", fontSize: 40, color: INK }}>{String(v)}</div></div>)}</div> });
  }
  if (awards.length) {
    section("Distinctions");
    for (const a of awards) blocks.push({ h: 52, node: <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}><div style={{ display: "flex", width: 16, height: 16, borderRadius: 16, background: GOLD, border: `2px solid ${INK}`, marginRight: 14 }} /><div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 30, color: INK, textTransform: "uppercase" }}>{awardText(a)}</div>{a.description && <div style={{ display: "flex", marginLeft: 12, fontFamily: "Barlow", fontWeight: 500, fontSize: 22, color: hexA(INK, 0.65) }}>{cut(a.description, 60)}</div>}</div> });
  }
  if (works.length) {
    section("Œuvres préférées");
    for (let i = 0; i < works.length; i += 2) {
      const pair = works.slice(i, i + 2);
      blocks.push({ h: 48, node: <div style={{ display: "flex" }}>{pair.map((w, j) => <div key={j} style={{ display: "flex", width: inner / 2, fontFamily: "Barlow", fontWeight: 500, fontSize: 25, color: INK }}>{`${w.kind === "ANIME" ? "Anime" : "Manga"} · ${cut(workTitle(w), 40)}`}</div>)}</div> });
    }
  }
  if (tracks.length) {
    section("Musique");
    for (const t of tracks.slice(0, 16)) blocks.push({ h: 46, node: <div style={{ display: "flex", fontFamily: "Barlow", fontWeight: 500, fontSize: 25, color: INK }}>{`${t.role} · ${cut([t.title, t.artist].filter(Boolean).join(" · "), 60)} (${PROVIDER_LABEL[t.provider]})`}</div> });
  }

  const HEAD1 = 640, HEADN = 150, FOOT = 90;
  const pages: Block[][] = [[]];
  let room = H - HEAD1 - FOOT;
  for (const b of blocks) {
    if (b.h > room && pages[pages.length - 1].length) { pages.push([]); room = H - HEADN - FOOT; }
    pages[pages.length - 1].push(b);
    room -= b.h;
  }

  const paper = mix(primary, "#fffdf8", 0.93);
  const grain = await grainSvg(W, H, 1, true);
  const page = (list: Block[], i: number) => (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", width: W, height: H, background: paper, color: INK, overflow: "hidden" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={grain} width={W} height={H} alt="" style={{ position: "absolute", top: 0, left: 0, width: W, height: H }} />
      {i === 0 ? (
        <div style={{ position: "relative", display: "flex", width: W, height: HEAD1, background: mix(primary, INK, 0.82) }}>
          <div style={{ position: "absolute", right: M, top: 70, display: "flex", border: `6px solid ${PAPER}`, boxShadow: `14px 14px 0 ${primary}` }}>
            <Photo pic={c.main} w={400} h={500} focus={objectPosition(c.mainIsAnime ? m.extras?.animeFocus : m.extras?.photoFocus, "50% 16%")} zoom={1} />
          </div>
          {c.second && (
            <div style={{ position: "absolute", right: M + 330, top: 380, display: "flex", padding: 6, background: PAPER, border: `3px solid ${INK}`, transform: "rotate(-4deg)" }}>
              <Photo pic={c.second} w={150} h={180} focus={objectPosition(m.extras?.photoFocus, "50% 20%")} zoom={1} />
            </div>
          )}
          <div style={{ position: "absolute", left: M, top: 70, width: 560, display: "flex", flexDirection: "column", color: PAPER }}>
            {label(`Fiche personnage · N°${String(m.id).padStart(3, "0")}`, mix(primary, PAPER, 0.35), 24)}
            <div style={{ display: "flex", flexWrap: "wrap", ...fontCss(NF), fontSize: fitName(m.name, NF, 560, 120, d.tracking, 3), lineHeight: 1, letterSpacing: d.tracking, marginTop: 18, textShadow: `5px 5px 0 ${primary}` }}>{nameText}</div>
            <div style={{ display: "flex", flexDirection: "column", marginTop: 26 }}>
              {facts(m).map(([k, v]) => (
                <div key={k} style={{ display: "flex", alignItems: "baseline", marginBottom: 6 }}>
                  <div style={{ display: "flex", width: 170, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 22, letterSpacing: 2, color: hexA(PAPER, 0.6), textTransform: "uppercase" }}>{k}</div>
                  <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 30 }}>{cut(v, 30)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", width: W, height: HEADN, paddingLeft: M, paddingRight: M, background: mix(primary, INK, 0.82), color: PAPER }}>
          <div style={{ display: "flex", ...fontCss(NF), fontSize: 54, letterSpacing: d.tracking }}>{nameText}</div>
          {label("Fiche personnage (suite)", hexA(PAPER, 0.7), 22)}
        </div>
      )}
      <div style={{ position: "relative", display: "flex", flexDirection: "column", paddingLeft: M, paddingRight: M, paddingTop: 10, width: W }}>
        {list.map((b, j) => <div key={j} style={{ display: "flex", flexDirection: "column" }}>{b.node}</div>)}
      </div>
      <div style={{ position: "absolute", left: M, width: W - 2 * M, bottom: 34, display: "flex", justifyContent: "space-between", fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 20, letterSpacing: 3, color: hexA(INK, 0.55) }}>
        <div style={{ display: "flex" }}>GUILDE OTAKU · FICHE PERSONNAGE COMPLÈTE</div>
        <div style={{ display: "flex" }}>{`PAGE ${i + 1} / ${pages.length}`}</div>
      </div>
    </div>
  );

  const images = await Promise.all(pages.map((list, i) => ogResponse(page(list, i), W, H, scale, c.fonts)));
  return { images, fallbacks: c.fallbacks, family: d.family };
}

/* ------------------------------------------------------------------ Databook (dossier officiel) */

export async function renderDatabook(m: Member, origin: string, face: "anime" | "real" | "both" = "both", scale = 1) {
  const { width: W, height: H } = A4_SIZE;
  const c = await context(m, origin, face, scale, titlesOf(m));
  const { primary } = c;
  const awards = memberAwards(m);
  const M = 84;
  const paperC = "#efe6d2";
  const grain = await grainSvg(W, H, 2, true);
  const stats = m.stats ? ([["FOR", m.stats.force], ["VIT", m.stats.vitesse], ["TEC", m.stats.technique]] as const) : [];
  const realPic = c.mainIsAnime ? c.second : c.main;
  const animePic = c.mainIsAnime ? c.main : null;

  const tree = (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", width: W, height: H, background: paperC, color: INK, overflow: "hidden" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={grain} width={W} height={H} alt="" style={{ position: "absolute", top: 0, left: 0, width: W, height: H }} />
      <div style={{ position: "absolute", top: 0, left: 0, width: 26, height: H, display: "flex", background: primary }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 70, marginLeft: M, marginRight: M, paddingBottom: 18, borderBottom: `4px solid ${INK}` }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 26, letterSpacing: 6 }}>GUILDE OTAKU · DOSSIER OFFICIEL</div>
          {/* Nom complet sur deux lignes au plus : on réduit la taille plutôt que de couper. */}
          <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Dela Gothic One", fontSize: m.name.length <= 16 ? 76 : m.name.length <= 28 ? 58 : 48, lineHeight: 1.05, marginTop: 8 }}>{cut(m.name, 56)}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", flexShrink: 0, marginLeft: 28 }}>
          <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 22, letterSpacing: 3, color: hexA(INK, 0.6) }}>MATRICULE</div>
          <div style={{ display: "flex", fontFamily: "Dela Gothic One", fontSize: 44 }}>{`N°${String(m.id).padStart(3, "0")}`}</div>
        </div>
      </div>
      <div style={{ display: "flex", marginTop: 40, marginLeft: M, marginRight: M }}>
        <div style={{ display: "flex", flexDirection: "column", width: 420 }}>
          <div style={{ display: "flex", padding: 12, paddingBottom: 40, background: "#fffdf8", border: `2px solid ${hexA(INK, 0.4)}`, transform: "rotate(-2deg)", boxShadow: `8px 8px 0 ${hexA(INK, 0.25)}` }}>
            <Photo pic={realPic ?? animePic} w={390} h={460} focus={objectPosition(realPic ? m.extras?.photoFocus : m.extras?.animeFocus, "50% 20%")} zoom={1} />
          </div>
          {animePic && realPic && (
            <div style={{ display: "flex", marginTop: 26, marginLeft: 120, padding: 10, background: "#fffdf8", border: `2px solid ${hexA(INK, 0.4)}`, transform: "rotate(3deg)" }}>
              <Photo pic={animePic} w={250} h={300} focus={objectPosition(m.extras?.animeFocus, "50% 16%")} zoom={1} />
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 56 }}>
          {facts(m).map(([k, v]) => (
            <div key={k} style={{ display: "flex", flexDirection: "column", paddingBottom: 10, marginBottom: 14, borderBottom: `2px dashed ${hexA(INK, 0.35)}` }}>
              <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 20, letterSpacing: 4, color: hexA(INK, 0.55), textTransform: "uppercase" }}>{k}</div>
              <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 36 }}>{cut(v, 34)}</div>
            </div>
          ))}
          {stats.length > 0 && (
            <div style={{ display: "flex", marginTop: 10 }}>
              {stats.map(([k, v]) => (
                <div key={k} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 150, padding: "10px 0", marginRight: 16, border: `3px solid ${INK}`, background: "#fffdf8" }}>
                  <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 22, letterSpacing: 3, color: mix(primary, INK, 0.4) }}>{k}</div>
                  <div style={{ display: "flex", fontFamily: "Dela Gothic One", fontSize: 46 }}>{String(v)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 40, marginLeft: M, marginRight: M }}>
        {awards.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", marginBottom: 26 }}>
            <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 24, letterSpacing: 5, marginBottom: 10 }}>DISTINCTIONS</div>
            <div style={{ display: "flex", flexWrap: "wrap" }}>
              {awards.slice(0, 8).map((a, i) => <div key={i} style={{ display: "flex", marginRight: 12, marginBottom: 10, padding: "6px 14px", border: `3px solid ${INK}`, background: i ? "transparent" : GOLD, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 26, textTransform: "uppercase" }}>{cut(awardText(a), 34)}</div>)}
            </div>
          </div>
        )}
        {m.bio?.trim() && (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 24, letterSpacing: 5, marginBottom: 8 }}>RAPPORT</div>
            <div style={{ display: "flex", fontFamily: "Barlow", fontWeight: 500, fontSize: 28, lineHeight: 1.45 }}>{cutWords(m.bio.trim(), awards.length ? 420 : 620)}</div>
          </div>
        )}
      </div>
      {/* Tampon (couleur du membre, opaque, un seul). */}
      <div style={{ position: "absolute", right: 90, bottom: 110, display: "flex", padding: "10px 24px", border: `6px solid ${primary}`, color: primary, transform: "rotate(-9deg)", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 40, letterSpacing: 5, textTransform: "uppercase" }}>{cut(m.rank, 18)}</div>
      <div style={{ position: "absolute", left: M, bottom: 40, display: "flex", fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 20, letterSpacing: 3, color: hexA(INK, 0.5) }}>DOCUMENT DE LA GUILDE OTAKU · DIFFUSION LIBRE ENTRE NAKAMAS</div>
    </div>
  );
  return {
    image: await ogResponse(tree, W, H, scale, c.fonts),
    fallbacks: c.fallbacks, family: c.d.family,
  };
}
