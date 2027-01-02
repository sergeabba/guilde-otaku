// Kizuna, Bonds Collection : cartes de relation (rendu serveur Satori, même moteur que les cartes
// de collection). Chaque carte est une vraie composition commune : jamais deux cartes
// individuelles posées côte à côte.
//
// Ce qui pilote l'image : l'identité du lien (Eternal Bond, Legacy, Shared Glory...), le nombre
// de personnes, les palettes personnelles des membres, leurs vrais portraits (anime ou réel,
// cadrage de la fiche ou de l'admin), leurs personnages et univers. Le grade n'est qu'un sceau.
// Rien n'est inventé : sans portrait, la personne apparaît par son nom, sur une plaque
// typographique, et la carte le signale (info.missing).
//
// Rendu natif : la composition est pensée à la taille HD du format, puis rastérisée directement
// à la taille finale (2K, UHD) par ogResponse. Aucune image n'est agrandie après coup.
import { Fragment, isValidElement } from "react";
import type { Member } from "../../data/members";
import { rankLogos, rankAccents, type Rank } from "../../app/config/ranks";
import { objectPosition } from "../member-extras";
import { contrast, inkOn, mix, resolveTheme } from "../member-theme";
import { portraitAutoPalette } from "../portrait-palette-server";
import { portraitCharacter, portraitSeries } from "../series-logo";
import type { CardEffect, CardFont, CardOrnament, CardTexture } from "../card/design";
import {
  IDENTITY_INFO, COMPOSITION_INFO, baseSize, bondSize, bondTitle, nativeFormat, orderedPeople, resolveBondDesign,
  seedOf, sinceLabel, type Bond, type BondComposition, type BondDesign, type BondFace, type BondFormat,
  type BondIdentity, type BondRes,
} from "../bonds/model";
import { COUPLE_FONTS, coupleLayout, archLine, archPoints, identityEdge, illustrationLayout, type CoupleCtx } from "./bond-couple";
import { cardFontData, fontCss, pickFont } from "./card-fonts";
import { Photo, UPPER, effectSvg, fitName, grainSvg, laurelSvg, loadPic, ornamentSvg, outlineShadow, svg, textureStyle, type Pic } from "./collector-card";
import { EDITIONS, INK, PAPER, GOLD, cut, cutWords, hexA, metalGradient, ogResponse, portraitData, safeHex } from "./member-art";

/* ------------------------------------------------------------------ Direction artistique par identité */

interface IdentityArt {
  /** Paires de polices (titre, noms), choisies selon la relation : deux liens du même type varient. */
  fonts: [CardFont, CardFont][];
  effect: CardEffect;
  ornament: CardOrnament;
  texture: CardTexture;
  /** Fond clair (papier) plutôt qu'encre. */
  paper?: boolean;
}

const ART: Record<BondIdentity, IdentityArt> = {
  eternal: { fonts: [["playfair", "cormorant"], ["cormorant", "playfair"], ["cinzel", "cormorant"]], effect: "eclats", ornament: "etoiles", texture: "grain" },
  brotherhood: { fonts: [["anton", "bebas"], ["dela", "barlow"], ["bebas", "anton"]], effect: "vitesse", ornament: "aucun", texture: "grain" },
  sisterhood: { fonts: [["cinzel", "playfair"], ["playfair", "kaushan"], ["cormorant", "cinzel"]], effect: "eclats", ornament: "feuilles", texture: "papier" },
  nakama: { fonts: [["bangers", "dela"], ["dela", "bangers"], ["kaushan", "anton"]], effect: "rayons", ornament: "aucun", texture: "trame" },
  bestfriends: { fonts: [["kaushan", "bangers"], ["bangers", "kaushan"], ["caveat", "dela"]], effect: "eclats", ornament: "aucun", texture: "trame", paper: true },
  rivals: { fonts: [["dela", "anton"], ["anton", "dela"], ["bebas", "dela"]], effect: "vitesse", ornament: "eclairs", texture: "grain" },
  impact: { fonts: [["bebas", "anton"], ["audiowide", "bebas"], ["anton", "barlow"]], effect: "rayons", ornament: "eclairs", texture: "aucune" },
  legacy: { fonts: [["cinzel", "fell"], ["fell", "cinzel"], ["cormorant", "cinzel"]], effect: "rayons", ornament: "cercle", texture: "papier" },
  family: { fonts: [["fell", "cormorant"], ["playfair", "fell"], ["cormorant", "playfair"]], effect: "aucun", ornament: "feuilles", texture: "papier", paper: true },
  synergy: { fonts: [["audiowide", "orbitron"], ["orbitron", "bebas"], ["bebas", "audiowide"]], effect: "grille", ornament: "engrenages", texture: "lignes" },
  united: { fonts: [["anton", "bebas"], ["bebas", "barlow"], ["dela", "bebas"]], effect: "vitesse", ornament: "aucun", texture: "grain" },
  guardian: { fonts: [["cinzel", "medieval"], ["medieval", "cinzel"], ["cinzel", "cormorant"]], effect: "rayons", ornament: "cercle", texture: "grain" },
  resonance: { fonts: [["orbitron", "barlow"], ["bebas", "barlow"], ["audiowide", "barlow"]], effect: "grille", ornament: "vagues", texture: "lignes" },
  universe: { fonts: [["bebas", "dela"], ["anton", "bebas"], ["dela", "bebas"]], effect: "rayons", ornament: "etoiles", texture: "grain" },
  glory: { fonts: [["cinzel", "playfair"], ["playfair", "cinzel"], ["cinzel", "bebas"]], effect: "rayons", ornament: "aucun", texture: "grain" },
  custom: { fonts: [["dela", "barlow"], ["barlow", "dela"], ["playfair", "bebas"]], effect: "eclats", ornament: "aucun", texture: "grain" },
};

/* ------------------------------------------------------------------ Entrées et sorties */

export interface BondRenderInput {
  bond: Bond;
  design?: BondDesign;
  /** Membres visibles du site (id vers fiche). Une personne sans fiche visible apparaît par son nom. */
  members: Map<number, Member>;
  origin: string;
  format?: BondFormat;
  res?: BondRes;
  /** Portrait de chaque membre (prioritaire sur le réglage enregistré). */
  faces?: Record<string, BondFace>;
  composition?: BondComposition;
}

export interface BondRenderInfo {
  identity: BondIdentity;
  composition: BondComposition;
  format: Exclude<BondFormat, "native">;
  width: number;
  height: number;
  /** Ce qui manque (portrait, photo) : dit clairement, jamais comblé par une image inventée. */
  missing: string[];
  fontFallbacks: string[];
  lowRes: string[];
}

export interface Face { pic: Pic | null; focus: string; zoom: number; kind: "anime" | "real" }

export interface Person {
  id?: number;
  name: string;
  role?: string;
  primary: string;
  secondary: string;
  character: string | null;
  universe: string | null;
  num: string | null;
  rank: string | null;
  rankLogo: string | null;
  metal: [string, string, string];
  main: Face | null;
  alt: Face | null;
}

const SAFE_ASSET = /^(\/[\w\-./%]+|https:\/\/[\w-]+\.supabase\.(co|in)\/storage\/v1\/object\/public\/[^\s"'<>]+)$/;

/* ------------------------------------------------------------------ Rendu */

/** Texte du dos (couverture manga) : tient sur la hauteur, sinon perd le préfixe puis se coupe. */
function spineText(title: string, room: number): string {
  const per = 34; // largeur moyenne (prudente) d'un caractère à 30 px avec l'espacement de 10 px (unités de base)
  const max = Math.floor(room / per);
  const full = `Guilde Otaku · Kizuna · ${title}`;
  if (full.length <= max) return full;
  const short = `Kizuna · ${title}`;
  if (short.length <= max) return short;
  return cut(short, Math.max(8, max));
}

export async function renderBondCard(input: BondRenderInput): Promise<{ png: Buffer; info: BondRenderInfo }> {
  const { bond, design, members, origin } = input;
  const people = orderedPeople(bond, design);
  const count = people.length;
  const universesOf = people.map((p) => (p.id != null && members.get(p.id) ? portraitSeries(members.get(p.id)!)?.title ?? null : null));
  const resolved = resolveBondDesign(bond, design ? { ...design, ...(input.composition ? { composition: input.composition } : {}) } : (input.composition ? { composition: input.composition } : undefined), universesOf);
  const { identity, composition, show } = resolved;
  const seed = seedOf(bond.id);
  const art = ART[identity];
  const idColor = IDENTITY_INFO[identity].color;

  const format = input.format && input.format !== "native" ? input.format : nativeFormat(composition, count);
  const res = input.res ?? "hd";
  const [FW, FH] = bondSize(format, res);
  const [BW] = baseSize(format);
  const s = FW / BW;
  const W = BW, H = Math.round(FH / s);
  const landscape = W > H * 1.15;
  const u = Math.min(W, H) / 1080;
  const M = Math.round(60 * u);

  /* Personnes : portraits, palettes, textes réels. */
  const missing: string[] = [];
  const lowRes: string[] = [];
  const wantFor = (frac: number) => { const px = Math.round(W * s * frac); return px > 1080 ? 1920 : px > 640 ? 1080 : 640; };
  const mainFrac = composition === "groupe" ? Math.max(0.25, 1 / Math.ceil(Math.sqrt(count))) : count <= 2 ? 0.7 : 0.45;
  const forceBoth = composition === "animereel";

  const list: Person[] = await Promise.all(people.map(async (p): Promise<Person> => {
    const m = p.id != null ? members.get(p.id) : undefined;
    if (!m) {
      missing.push(`${p.name} n'a pas de fiche publique : nom seul, sans portrait.`);
      return { name: p.name, role: p.role, primary: mix(idColor, INK, 0.25), secondary: mix(idColor, "#ffffff", 0.3), character: null, universe: null, num: null, rank: null, rankLogo: null, metal: ["#6b5a2a", "#f3e3b0", "#a68a3c"], main: null, alt: null };
    }
    const rankAccent = safeHex(rankAccents[m.rank as Rank] ?? m.color);
    const auto = await portraitAutoPalette(m.animeChar).catch(() => null);
    const theme = resolveTheme(m.extras?.theme, rankAccent, m.animeChar, auto);
    const want = (forceBoth ? "both" : input.faces?.[String(m.id)] ?? design?.faces?.[String(m.id)] ?? "anime") as BondFace;
    const has = { anime: !!m.animeChar, real: !!m.photo };
    let mainKind: "anime" | "real" | null = want === "real" ? (has.real ? "real" : has.anime ? "anime" : null) : (has.anime ? "anime" : has.real ? "real" : null);
    if (want === "real" && !has.real && has.anime) missing.push(`${m.name} : pas de photo réelle, portrait anime utilisé.`);
    if (want !== "real" && !has.anime && has.real) missing.push(`${m.name} : pas de portrait anime, photo réelle utilisée.`);
    if (!mainKind) missing.push(`${m.name} : aucun portrait sur la fiche, nom seul.`);
    const altKind: "anime" | "real" | null = want === "both" && mainKind ? (mainKind === "anime" ? (has.real ? "real" : null) : (has.anime ? "anime" : null)) : null;
    if (want === "both" && mainKind && !altKind) missing.push(`${m.name} : un seul portrait disponible pour « Anime et réel ».`);
    if (!mainKind) mainKind = null;
    const fc = design?.focus?.[String(m.id)];
    const faceOf = async (kind: "anime" | "real", frac: number): Promise<Face> => ({
      pic: await loadPic(kind === "anime" ? m.animeChar : m.photo, origin, wantFor(frac)),
      focus: fc && kind === mainKind ? `${fc.x}% ${fc.y}%` : objectPosition(kind === "anime" ? m.extras?.animeFocus : m.extras?.photoFocus, kind === "anime" ? "50% 18%" : "50% 22%"),
      zoom: fc && kind === mainKind ? fc.zoom : 1,
      kind,
    });
    const [main, alt, rankLogo] = await Promise.all([
      mainKind ? faceOf(mainKind, mainFrac) : Promise.resolve(null),
      altKind ? faceOf(altKind, forceBoth ? mainFrac : 0.3) : Promise.resolve(null),
      show.emblems ? portraitData(rankLogos[m.rank as Rank], origin, 128) : Promise.resolve(null),
    ]);
    if (main && !main.pic) missing.push(`${m.name} : portrait introuvable sur le serveur d'images.`);
    const needed = Math.round(W * s * mainFrac * 0.7);
    if (main?.pic?.width && main.pic.width < needed) lowRes.push(`${m.name}:${main.pic.width}/${needed}`);
    return {
      id: m.id, name: m.name, role: p.role, primary: theme.primary, secondary: theme.secondary,
      character: portraitCharacter(m), universe: portraitSeries(m)?.title ?? null,
      num: `N°${String(m.id).padStart(3, "0")}`, rank: m.rank, rankLogo,
      metal: (EDITIONS[m.rank] ?? { metal: ["#6b5a2a", "#f3e3b0", "#a68a3c"] as [string, string, string] }).metal,
      main, alt,
    };
  }));

  /* Palette commune : chaque membre apporte sa couleur ; l'identité tranche si elles se confondent. */
  let c1 = safeHex(design?.primary ?? list[0]?.primary);
  let c2 = safeHex(design?.secondary ?? list[1]?.primary ?? idColor);
  if (!design?.secondary && contrast(c1, c2) < 1.25) c2 = mix(c2, idColor, 0.55);
  if (!design?.primary && !list[0]?.id) c1 = idColor;
  const paper = design?.background === "papier" || (design?.background ? false : art.paper === true || composition === "manga" || composition === "artbook");
  const bg = design?.bgColor ?? (paper ? "#f4efe4" : mix(mix(c1, c2, 0.5), "#06060c", 0.86));
  const ink = paper ? INK : PAPER;

  /* Textes : uniquement ce que l'admin ou les fiches donnent. */
  const title = bondTitle(bond, design);
  const kicker = `${IDENTITY_INFO[identity].name} · ${bond.kindLabel}`;
  const since = show.date ? sinceLabel(design?.since) : null;
  const quote = show.quote && design?.quote ? design.quote : null;
  const quoteBy = quote && design?.quoteBy ? design.quoteBy : null;
  const description = show.description ? (design?.description ?? bond.description) : null;
  const subtitle = design?.subtitle ?? null;
  const award = show.award && bond.award ? bond.award : null;
  const sharedNoteFor = bond.source === "affinite" ? "Rapprochement calculé à partir des fiches, ce n'est pas une relation déclarée." : bond.source === "univers" ? "Même univers d'origine du personnage incarné." : null;
  const sharedNote = sharedNoteFor;
  /** Quantité de texte réelle : les portraits prennent la place laissée libre. */
  const extra = [quote, description, award, sharedNote].filter(Boolean).length;
  const affLines = bond.source === "affinite" ? Math.min(3, bond.shared?.works.length ?? 0) : 0;
  /** Hauteur réservée au pied (bas de carte), selon le texte réellement affiché. */
  const metaH = Math.round((54 + (quote ? 80 : 0) + (description ? 70 : 0) + (sharedNote ? 30 : 0) + affLines * 34 + (bond.source === "univers" ? 30 : 0)) * u);

  /* Polices : vérifiées caractère par caractère (repli déclaré, jamais silencieux). */
  const pair = COUPLE_FONTS[composition] ?? art.fonts[seed % art.fonts.length];
  const allText = [title, kicker, subtitle, quote, description, since, award ? `${award.category} ${award.year}` : "", ...list.map((p) => `${p.name} ${p.character ?? ""} ${p.universe ?? ""} ${p.role ?? ""}`)].filter(Boolean).join(" ");
  const [tc, nc] = await Promise.all([pickFont(design?.titleFont ?? pair[0], `${title} ${kicker}`), pickFont(design?.nameFont ?? pair[1], list.map((p) => p.name).join(" "))]);
  const TF = tc.font, NF = nc.font;
  const fontFallbacks: string[] = [];
  if (tc.fallbackFrom) fontFallbacks.push(`titre:${tc.fallbackFrom}>${TF}`);
  if (nc.fallbackFrom) fontFallbacks.push(`noms:${nc.fallbackFrom}>${NF}`);
  void allText;
  const fonts = await cardFontData([TF, NF]);

  const up = (f: CardFont, t: string) => (UPPER[f] || f === "cinzel" ? t.toUpperCase() : t);
  const titleText = up(TF, title);
  const tTrack = TF === "bebas" || TF === "anton" ? 2 : TF === "cinzel" ? 3 : 0;
  const titleStyle = (size: number, color = ink, align: "left" | "center" | "right" = "left"): React.CSSProperties => ({
    display: "flex", flexWrap: "wrap", ...fontCss(TF), fontSize: size, lineHeight: TF === "caveat" || TF === "kaushan" ? 1.05 : 0.98, letterSpacing: tTrack,
    color, justifyContent: align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start", textAlign: align,
    textShadow: color === INK ? "none" : `${Math.max(3, Math.round(size / 20))}px ${Math.max(3, Math.round(size / 20))}px 0 ${hexA(INK, 0.85)}`,
  });
  const ui = (size: number, color = ink, extra: React.CSSProperties = {}): React.CSSProperties => ({
    display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: Math.round(size * u), letterSpacing: Math.round(2 * u), textTransform: "uppercase", color, ...extra,
  });
  const body = (size: number, color = ink, extra: React.CSSProperties = {}): React.CSSProperties => ({
    display: "flex", fontFamily: "Barlow", fontWeight: 500, fontSize: Math.round(size * u), lineHeight: 1.3, color, ...extra,
  });

  /* Briques */
  // Satori pose les enfants d'un fragment en ligne, même dans une colonne : on l'aplatit.
  const flat = (c: React.ReactNode): React.ReactNode => (isValidElement(c) && c.type === Fragment ? (c.props as { children?: React.ReactNode }).children : c);
  const abs = (x: number, y: number, w: number, h: number, style: React.CSSProperties = {}, children?: React.ReactNode, key?: string | number) => (
    <div key={key} style={{ position: "absolute", left: Math.round(x), top: Math.round(y), width: Math.round(w), height: Math.round(h), display: "flex", ...style }}>{flat(children)}</div>
  );
  const img = (src: string | null, x = 0, y = 0, w = W, h = H, style: React.CSSProperties = {}) => src
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={src} width={w} height={h} alt="" style={{ position: "absolute", left: x, top: y, width: w, height: h, ...style }} />
    : null;

  /** Plaque sans portrait : le nom, en grand, sur une trame. Aucune silhouette inventée. */
  const Plate = ({ p, w, h, inset = 0 }: { p: Person; w: number; h: number; inset?: number }) => {
    const vw = w - 2 * inset;
    // fitName ne descend pas sous 40 px : dans une colonne étroite, le mot le plus long fixe la limite.
    const longest = Math.max(...p.name.split(/\s+/).map((word) => word.length), 1);
    const size = Math.floor(Math.min(fitName(p.name, NF, vw * 0.8, Math.min(vw, h) * 0.32, 0, 2), vw / (longest * 0.78)));
    return (
      <div style={{ position: "relative", display: "flex", width: w, height: h, background: mix(p.primary, INK, 0.72), alignItems: "center", justifyContent: "center", flexDirection: "column", overflow: "hidden" }}>
        {img(svg(w, h, `<g stroke="${hexA(PAPER, 0.07)}" stroke-width="${Math.max(2, 3 * u)}">${Array.from({ length: Math.ceil((w + h) / (26 * u)) }, (_, i) => `<line x1="${i * 26 * u}" y1="0" x2="${i * 26 * u - h}" y2="${h}"/>`).join("")}</g>`), 0, 0, w, h)}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", textAlign: "center", ...fontCss(NF), fontSize: size, lineHeight: 1, color: PAPER, width: vw }}>{up(NF, p.name)}</div>
        <div style={ui(18, hexA(PAPER, 0.6), { marginTop: 14 * u, width: vw * 0.86, flexWrap: "wrap", justifyContent: "center", textAlign: "center", letterSpacing: vw < 260 * u ? 0 : 2 * u })}>Portrait non disponible</div>
      </div>
    );
  };

  /** Portrait d'une personne dans une case (cadrage et zoom de la fiche ou de l'admin). */
  /** `shape` : contour de découpe, en pixels de la case. */
  const Portrait = ({ p, w, h, face, inset, shape }: { p: Person; w: number; h: number; face?: Face | null; inset?: number; shape?: number[][] }) => {
    const f = face === undefined ? p.main : face;
    if (!f || !f.pic) return <Plate p={p} w={w} h={h} inset={inset} />;
    return <Photo pic={f.pic} w={Math.round(w)} h={Math.round(h)} focus={f.focus} zoom={f.zoom} shape={shape} />;
  };

  /** Second portrait (« Anime et réel ») en médaillon, jamais en vignette minuscule. */
  const Inset = ({ p, w, x, y, rot = 3 }: { p: Person; w: number; x: number; y: number; rot?: number }) => !p.alt?.pic ? null : abs(x, y, w + 16 * u, w * 1.2 + 16 * u, {
    padding: 8 * u, background: PAPER, border: `${Math.round(3 * u)}px solid ${INK}`, transform: `rotate(${rot}deg)`, boxShadow: `${10 * u}px ${10 * u}px 0 ${hexA(INK, 0.8)}`, flexDirection: "column",
  }, <>
    <Photo pic={p.alt.pic} w={Math.round(w)} h={Math.round(w * 1.2)} focus={p.alt.focus} zoom={1} />
  </>);

  const Seal = ({ p, size }: { p: Person; size: number }) => !(show.emblems && p.rankLogo) ? null : (
    <div style={{ display: "flex", width: size, height: size, borderRadius: size, backgroundImage: metalGradient(p.metal, 135), alignItems: "center", justifyContent: "center", border: `${Math.max(2, Math.round(size / 28))}px solid ${INK}`, flexShrink: 0 }}>
      <div style={{ display: "flex", width: size * 0.82, height: size * 0.82, borderRadius: size, background: INK, alignItems: "center", justifyContent: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.rankLogo!} width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} alt="" style={{ objectFit: "contain" }} />
      </div>
    </div>
  );

  /** Nom, numéro, personnage, univers, rôle (selon les réglages « afficher »). */
  const NameTag = ({ p, width, align = "left", color = PAPER, max = 96, lines = 2 }: { p: Person; width: number; align?: "left" | "center" | "right"; color?: string; max?: number; lines?: number }) => {
    const size = Math.round(fitName(p.name, NF, width - (show.emblems && p.rankLogo ? 70 * u : 0), max * u, 0, lines));
    const meta = [show.numbers && p.num, show.characters && p.character, show.universes && p.universe].filter(Boolean).join(" · ");
    const jc = align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start";
    return (
      <div style={{ display: "flex", flexDirection: "column", width, alignItems: jc }}>
        {p.role && <div style={ui(20, color === INK ? INK : mix(c1, PAPER, 0.55), { marginBottom: 4 * u })}>{p.role}</div>}
        <div style={{ display: "flex", alignItems: "center", flexDirection: align === "right" ? "row-reverse" : "row", justifyContent: align === "right" ? "flex-start" : jc, width }}>
          {show.names && <div style={{ display: "flex", flexWrap: "wrap", ...fontCss(NF), fontSize: size, lineHeight: NF === "caveat" || NF === "kaushan" ? 1.05 : 0.95, color, justifyContent: jc, textAlign: align, maxWidth: width - (show.emblems && p.rankLogo ? 70 * u : 0), textShadow: color === INK ? "none" : `${Math.max(2, Math.round(size / 22))}px ${Math.max(2, Math.round(size / 22))}px 0 ${hexA(INK, 0.9)}` }}>{up(NF, p.name)}</div>}
          {show.emblems && p.rankLogo && <div style={{ display: "flex", margin: align === "right" ? `0 ${12 * u}px 0 0` : `0 0 0 ${12 * u}px` }}><Seal p={p} size={Math.round(56 * u)} /></div>}
        </div>
        {meta && <div style={ui(19, color === INK ? hexA(INK, 0.75) : hexA(PAPER, 0.85), { marginTop: 6 * u, textAlign: align, justifyContent: jc, flexWrap: "wrap", maxWidth: width })}>{cut(meta, 70)}</div>}
      </div>
    );
  };

  /** Titre du lien : collection, type, nom (fitName : noms longs et accents lisibles). */
  const Title = ({ width, align = "left", color = ink, max = 150, lines = 2, kind = true }: { width: number; align?: "left" | "center" | "right"; color?: string; max?: number; lines?: number; kind?: boolean }) => {
    const size = Math.round(fitName(titleText, TF, width, max * u, tTrack, lines));
    const jc = align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start";
    return (
      <div style={{ display: "flex", flexDirection: "column", width, alignItems: jc }}>
        {kind && show.kind && <div style={ui(22, color === INK ? mix(c1, INK, 0.45) : mix(c1, PAPER, 0.5), { letterSpacing: 5 * u, marginBottom: 10 * u, textAlign: align })}>{kicker}</div>}
        {show.title && <div style={{ ...titleStyle(size, color, align), width }}>{titleText}</div>}
        {subtitle && <div style={body(26, color === INK ? hexA(INK, 0.8) : hexA(PAPER, 0.86), { marginTop: 10 * u, textAlign: align, justifyContent: jc })}>{subtitle}</div>}
      </div>
    );
  };

  /** Distinction partagée : laurier, intitulé, année (seulement si elle existe vraiment). */
  const Award = ({ width, color = GOLD }: { width: number; color?: string }) => !award ? null : (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width, position: "relative", height: 170 * u, flexShrink: 0 }}>
      {/* Disque d'encre : la distinction reste lisible même sur un portrait clair. */}
      <div style={{ position: "absolute", left: Math.round(width / 2 - 150 * u), top: 0, width: Math.round(300 * u), height: Math.round(170 * u), display: "flex", borderRadius: Math.round(85 * u), background: hexA(INK, 0.72) }} />
      {img(laurelSvg(Math.round(340 * u), Math.round(170 * u), color), Math.round(width / 2 - 170 * u), 0, Math.round(340 * u), Math.round(170 * u))}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 220 * u, marginTop: 30 * u }}>
        <div style={ui(17, color, { letterSpacing: 2 * u, textAlign: "center", width: 220 * u, justifyContent: "center", flexWrap: "wrap", lineHeight: 1.05 })}>{cut(award.category, 40)}</div>
        <div style={{ display: "flex", fontFamily: "Dela Gothic One", fontSize: Math.round(54 * u), color, lineHeight: 1 }}>{String(award.year)}</div>
      </div>
    </div>
  );

  /** Pied : date, citation, description, univers partagé, mention de calcul, logo. */
  const Meta = ({ width, align = "left", color = ink }: { width: number; align?: "left" | "center"; color?: string }) => {
    const jc = align === "center" ? "center" : "flex-start";
    const soft = color === INK ? hexA(INK, 0.78) : hexA(PAPER, 0.82);
    return (
      <div style={{ display: "flex", flexDirection: "column", width, alignItems: jc }}>
        {quote && <div style={{ ...body(28, color, { fontStyle: "italic", textAlign: align, justifyContent: jc, flexWrap: "wrap" }), maxWidth: width }}>{`« ${cutWords(quote, 160)} »${quoteBy ? `  ${quoteBy}` : ""}`}</div>}
        {description && <div style={{ ...body(22, soft, { marginTop: 10 * u, textAlign: align, justifyContent: jc, flexWrap: "wrap" }), maxWidth: width }}>{cutWords(description, landscape ? 260 : 200)}</div>}
        {bond.shared && show.universes && bond.source === "univers" && <div style={ui(20, soft, { marginTop: 10 * u, flexWrap: "wrap", justifyContent: jc, textAlign: align, maxWidth: width })}>{cut(bond.shared.works.join(" · "), 90)}</div>}
        {bond.shared && bond.source === "affinite" && bond.shared.works.slice(0, 3).map((t, i) => <div key={i} style={{ ...body(22, color, { marginTop: (i ? 4 : 10) * u, textAlign: align, justifyContent: jc, flexWrap: "wrap" }), maxWidth: width }}>{cut(t, 80)}</div>)}
        {sharedNote && <div style={body(17, soft, { marginTop: 8 * u, textAlign: align, justifyContent: jc })}>{sharedNote}</div>}
        <div style={{ display: "flex", marginTop: 12 * u, justifyContent: jc, alignItems: "center" }}>
          {since && <div style={ui(20, color === INK ? mix(c1, INK, 0.4) : mix(c2, PAPER, 0.45), { letterSpacing: 3 * u })}>{since}</div>}
          {since && show.logo && <div style={ui(20, soft, { margin: `0 ${12 * u}px` })}>·</div>}
          {show.logo && <div style={ui(20, soft, { letterSpacing: 4 * u })}>Guilde Otaku · Kizuna</div>}
        </div>
      </div>
    );
  };

  /* Fond commun : les couleurs des membres se rencontrent (fusion, partage, rayonnement). */
  const background = design?.background ?? "auto";
  const bgLayer = (() => {
    if (paper || background === "uni") return abs(0, 0, W, H, { background: paper ? bg : mix(bg, c1, 0.12) });
    if (background === "rayonnant") return abs(0, 0, W, H, { background: bg, backgroundImage: `radial-gradient(circle at 50% 40%, ${hexA(c1, 0.5)} 0%, ${hexA(c2, 0.25)} 40%, ${hexA(bg, 0)} 75%)` });
    if (background === "partage" || composition === "diagonale" || composition === "crossover") return abs(0, 0, W, H, { background: bg, backgroundImage: `linear-gradient(${landscape ? 100 : 112}deg, ${hexA(c1, 0.55)} 0%, ${hexA(c1, 0.4)} 50%, ${hexA(c2, 0.4)} 50%, ${hexA(c2, 0.55)} 100%)` });
    return abs(0, 0, W, H, { background: bg, backgroundImage: `linear-gradient(${landscape ? 90 : 135}deg, ${hexA(c1, 0.55)} 0%, ${hexA(mix(c1, c2, 0.5), 0.2)} 50%, ${hexA(c2, 0.55)} 100%)` });
  })();
  const focal: [number, number] = [W / 2, H * 0.4];
  const effect = design?.effect ?? art.effect;
  const ornament = design?.ornament ?? (composition === "manga" || composition === "cinema" ? "aucun" : art.ornament);
  const texture = design?.texture ?? (composition === "manga" ? "trame" : composition === "cinema" ? "grain" : composition === "collector" ? "holo" : composition === "artbook" ? "papier" : art.texture);
  const effSrc = effectSvg(effect, W, H, paper ? INK : mix(c1, PAPER, 0.25), paper ? 0.08 : 0.13, focal[0], focal[1], seed);
  const ornSrc = ornamentSvg(ornament, W, H, paper ? c1 : mix(c2, PAPER, 0.3), c1, paper ? 0.2 : 0.24, seed + 7, focal[0], focal[1]);
  const tex = textureStyle(texture, paper ? INK : "#000000", 2);
  const grain = texture === "grain" || texture === "papier" ? await grainSvg(W, H, 2, texture === "papier") : null;
  const illustration = design?.illustration && SAFE_ASSET.test(design.illustration) ? await portraitData(design.illustration, origin, wantFor(1)) : null;
  if (design?.illustration && !illustration) missing.push("Illustration commune introuvable : carte rendue sans elle.");
  const emblem = design?.emblem && SAFE_ASSET.test(design.emblem) ? await portraitData(design.emblem, origin, 256) : null;
  const fade = (y: number, h: number, dir: "down" | "up", color = bg, strength = 0.92) =>
    abs(0, y, W, h, { backgroundImage: `linear-gradient(${dir === "down" ? 180 : 0}deg, ${hexA(color, 0)} 0%, ${hexA(color, strength)} 100%)` });
  const stroke = Math.round(10 * u);

  /** Cases inclinées (côte à côte, manga) : polygones voisins séparés par un trait d'encre. */
  const slantCols = (n: number, x0: number, y0: number, w: number, h: number, skew: number, gutter: number) => Array.from({ length: n }, (_, i) => {
    const cw = w / n;
    const l = x0 + i * cw, r = l + cw;
    const tl = l + (i ? skew : 0), tr = r + (i < n - 1 ? skew : 0), br = r - (i < n - 1 ? skew : 0), bl = l - (i ? skew : 0);
    const bx = l - (i ? skew : 0), bw = cw + (i ? skew : 0) + (i < n - 1 ? skew : 0);
    const g = gutter / 2;
    const poly = [[tl - bx + (i ? g : 0), 0], [tr - bx - (i < n - 1 ? g : 0), 0], [br - bx - (i < n - 1 ? g : 0), h], [bl - bx + (i ? g : 0), h]];
    return { bx, by: y0, bw, bh: h, clip: `polygon(${poly.map(([x, y]) => `${Math.round(x)}px ${Math.round(y)}px`).join(", ")})`, cx: l + cw / 2, cw, line: i < n - 1 ? [tr, y0, br, y0 + h] : null };
  });

  let main: React.ReactNode;

  const coupleCtx: CoupleCtx = { W, H, u, M, landscape, c1, c2, list, showNames: show.names, metaH, abs, img, Portrait, Inset, NameTag, Title, Meta };

  switch (composition) {
    case "love-eternal": case "love-story": case "love-thread": case "love-cinema":
    case "love-manga": case "love-worlds": case "love-royal": case "love-everyday":
      main = coupleLayout(composition, coupleCtx);
      break;

    case "illustration":
      main = illustrationLayout(illustration, coupleCtx);
      break;

    /* -------- Côte à côte : un seul tableau, colonnes inclinées, titre commun. */
    case "cote": {
      const squat = !landscape && H / W < 1.15;
      const band = Math.round(H * (landscape || squat ? 0.32 : extra === 0 ? 0.24 : 0.3));
      const ph = H - band + Math.round(40 * u);
      const cols = slantCols(count, 0, 0, W, ph, W * 0.05, 0);
      main = <>
        {cols.map((c, i) => abs(c.bx, c.by, c.bw, c.bh, { clipPath: c.clip }, <Portrait p={list[i]} w={c.bw} h={c.bh} />, `p${i}`))}
        {img(svg(W, H, cols.filter((c) => c.line).map((c) => `<line x1="${c.line![0]}" y1="${c.line![1]}" x2="${c.line![2]}" y2="${c.line![3]}" stroke="${INK}" stroke-width="${stroke * 1.6}"/><line x1="${c.line![0]}" y1="${c.line![1]}" x2="${c.line![2]}" y2="${c.line![3]}" stroke="${mix(c1, c2, 0.5)}" stroke-width="${stroke * 0.5}"/>`).join("")))}
        {fade(ph - H * 0.34, H * 0.34, "down", bg, 0.96)}
        {cols.map((c, i) => abs(c.cx - c.cw / 2 + 20 * u, ph - 190 * u, c.cw - 40 * u, 170 * u, { alignItems: "flex-end", justifyContent: "center" },
          <NameTag p={list[i]} width={Math.round(c.cw - 40 * u)} align="center" max={count > 2 ? 64 : 88} />, `n${i}`))}
        {list.map((p, i) => p.alt?.pic ? <Inset key={`i${i}`} p={p} w={Math.round(Math.min(220 * u, cols[i].cw * 0.42))} x={cols[i].cx + cols[i].cw * 0.08} y={M + 70 * u} rot={i % 2 ? -3 : 3} /> : null)}
        {abs(M, H - band + 70 * u, W - 2 * M, band - 70 * u - M, { flexDirection: landscape ? "row" : "column", justifyContent: "flex-start" }, <>
          <Title width={Math.round(landscape ? (W - 2 * M) * 0.55 : W - 2 * M)} max={landscape ? 120 : squat ? 88 : 130} />
          <div style={{ display: "flex", marginTop: landscape ? 0 : 14 * u, marginLeft: landscape ? 40 * u : 0 }}><Meta width={Math.round(landscape ? (W - 2 * M) * 0.4 : W - 2 * M)} /></div>
        </>)}
      </>;
      break;
    }

    /* -------- Face-à-face : deux cadres décalés qui se répondent, ombre dure. */
    case "face": {
      const [A, B] = list;
      if (landscape) {
        const pw = W * 0.34, ph = H - 2 * M;
        main = <>
          {abs(M, M, pw, ph, { border: `${stroke}px solid ${INK}`, boxShadow: `${18 * u}px ${18 * u}px 0 ${c1}`, transform: "rotate(-2deg)" }, <Portrait p={A} w={pw - 2 * stroke} h={ph - 2 * stroke} />)}
          {abs(W - M - pw, M, pw, ph, { border: `${stroke}px solid ${INK}`, boxShadow: `${-18 * u}px ${18 * u}px 0 ${c2}`, transform: "rotate(2deg)" }, <Portrait p={B} w={pw - 2 * stroke} h={ph - 2 * stroke} />)}
          {fade(H * 0.62, H * 0.38, "down", INK, 0.85)}
          {A.alt?.pic && <Inset p={A} w={Math.round(160 * u)} x={M + pw - 190 * u} y={M + 30 * u} rot={4} />}
          {B.alt?.pic && <Inset p={B} w={Math.round(160 * u)} x={W - M - pw + 20 * u} y={M + 30 * u} rot={-4} />}
          {abs(M + 20 * u, H - M - 170 * u, pw - 40 * u, 160 * u, { alignItems: "flex-end" }, <NameTag p={A} width={Math.round(pw - 40 * u)} max={72} />)}
          {abs(W - M - pw + 20 * u, H - M - 170 * u, pw - 40 * u, 160 * u, { alignItems: "flex-end" }, <NameTag p={B} width={Math.round(pw - 40 * u)} align="right" max={72} />)}
          {abs(M + pw + 40 * u, M + 40 * u, W - 2 * M - 2 * pw - 80 * u, H - 2 * M - 80 * u, { flexDirection: "column", justifyContent: "center", alignItems: "center" }, <>
            <Title width={Math.round(W - 2 * M - 2 * pw - 80 * u)} align="center" max={110} lines={3} />
            <div style={{ display: "flex", marginTop: 24 * u }}><Meta width={Math.round(W - 2 * M - 2 * pw - 80 * u)} align="center" /></div>
            <Award width={Math.round(W - 2 * M - 2 * pw - 80 * u)} />
          </>)}
        </>;
      } else {
        const pw = W * 0.6, ph = H * 0.54;
        main = <>
          {abs(-stroke, -stroke, pw, ph, { border: `${stroke}px solid ${INK}` }, <Portrait p={A} w={pw - 2 * stroke} h={ph - 2 * stroke} />)}
          {abs(W - pw + stroke, H * 0.27, pw, ph, { border: `${stroke}px solid ${INK}`, boxShadow: `${-22 * u}px ${22 * u}px 0 ${c2}` }, <Portrait p={B} w={pw - 2 * stroke} h={ph - 2 * stroke} />)}
          {abs(W - pw + stroke + 20 * u, H * 0.27 + ph - 130 * u, pw - 60 * u, 120 * u, { backgroundImage: `linear-gradient(180deg, ${hexA(INK, 0)} 0%, ${hexA(INK, 0)} 100%)` })}
          {abs(M, H * 0.56, W - pw - M - 30 * u, H * 0.22, { alignItems: "flex-start" }, <NameTag p={A} width={Math.round(W - pw - M - 30 * u)} max={70} color={ink} />)}
          {abs(pw + 30 * u, M, W - pw - M - 30 * u, H * 0.25 - M, { alignItems: "flex-end", justifyContent: "flex-end" }, <NameTag p={B} width={Math.round(W - pw - M - 30 * u)} align="right" max={70} color={ink} />)}
          {A.alt?.pic && <Inset p={A} w={Math.round(170 * u)} x={pw - 150 * u} y={M + 40 * u} rot={-4} />}
          {B.alt?.pic && <Inset p={B} w={Math.round(170 * u)} x={W - pw - 40 * u} y={H * 0.27 + ph - 300 * u} rot={4} />}
          {abs(M, H * 0.83, W - 2 * M, H * 0.17 - M, { flexDirection: "column", justifyContent: "flex-start" }, <>
            <Title width={W - 2 * M} max={104} lines={1} />
            <div style={{ display: "flex", marginTop: 8 * u }}><Meta width={W - 2 * M} /></div>
          </>)}
        </>;
      }
      break;
    }

    /* -------- Miroir : deux arches symétriques autour d'un emblème central. */
    case "miroir": {
      const [A, B] = list;
      const gap = W * 0.05;
      const squat = !landscape && H / W < 1.15;
      const top = landscape ? H * 0.12 : H * 0.22;
      // Le laurier et le pied gardent leur place : les arches cèdent la hauteur qu'il faut.
      const foot = (award ? 170 * u : 0) + metaH;
      const aw = landscape ? W * 0.28 : W * 0.4, ah = landscape ? H * 0.68 : Math.min(H * 0.5, H - top - 200 * u - foot - M);
      const ax = W / 2 - gap / 2 - aw, bx = W / 2 + gap / 2;
      // Découpe portée par l'image : un arrondi posé sur le cadre laisse passer les coins.
      const arch = (p: Person, x: number, k: string) => abs(x, top, aw, ah, {}, <Portrait p={p} w={aw} h={ah} shape={archPoints(aw, ah)} />, k);
      const cs = 150 * u;
      main = <>
        {abs(0, 0, W / 2, H, { backgroundImage: `linear-gradient(90deg, ${hexA(c1, 0.35)} 0%, ${hexA(c1, 0)} 100%)` })}
        {abs(W / 2, 0, W / 2, H, { backgroundImage: `linear-gradient(270deg, ${hexA(c2, 0.35)} 0%, ${hexA(c2, 0)} 100%)` })}
        {abs(M, M, W - 2 * M, top - M - 20 * u, { justifyContent: "center", alignItems: "flex-end" }, <Title width={W - 2 * M} align="center" max={landscape ? 96 : squat ? 78 : 112} lines={landscape || squat ? 1 : 2} />)}
        {arch(A, ax, "a")}
        {arch(B, bx, "b")}
        {img(svg(W, H, [[ax, c1] as const, [bx, c2] as const].map(([x, color]) => archLine(x, top, aw, ah, INK, stroke * 2.2) + archLine(x, top, aw, ah, color, stroke)).join("")))}
        {abs(W / 2 - cs / 2, top + ah * 0.62, cs, cs, { borderRadius: cs, background: INK, border: `${stroke * 0.8}px solid ${mix(c1, c2, 0.5)}`, alignItems: "center", justifyContent: "center" },
          emblem ? img(emblem, cs * 0.18, cs * 0.18, cs * 0.64, cs * 0.64, { objectFit: "contain" }) : <div style={{ display: "flex", ...fontCss(TF), fontSize: Math.round(cs * 0.5), color: PAPER }}>&amp;</div>)}
        {abs(ax, top + ah + 22 * u, aw, 170 * u, { justifyContent: "center" }, <NameTag p={A} width={Math.round(aw)} align="center" max={72} color={ink} />)}
        {abs(bx, top + ah + 22 * u, aw, 170 * u, { justifyContent: "center" }, <NameTag p={B} width={Math.round(aw)} align="center" max={72} color={ink} />)}
        {A.alt?.pic && <Inset p={A} w={Math.round(150 * u)} x={ax - 30 * u} y={top + ah * 0.55} rot={-4} />}
        {B.alt?.pic && <Inset p={B} w={Math.round(150 * u)} x={bx + aw - 140 * u} y={top + ah * 0.55} rot={4} />}
        {abs(M, landscape ? H - M - 70 * u : top + ah + 200 * u, W - 2 * M, landscape ? 70 * u : H - (top + ah + 200 * u) - M, { flexDirection: "column", alignItems: "center" }, <>
          {!landscape && <Award width={W - 2 * M} />}
          <Meta width={W - 2 * M} align="center" />
        </>)}
        {landscape && award && abs(W - M - 300 * u, H * 0.4, 300 * u, 170 * u, { justifyContent: "center" }, <Award width={Math.round(300 * u)} />)}
      </>;
      break;
    }

    /* -------- Diagonale : partage franc, deux couleurs, une ligne de tension. */
    case "diagonale": {
      const [A, B] = list;
      const flip = seed % 2 === 1;
      const t = flip ? 0.42 : 0.58, b = flip ? 0.58 : 0.42;
      const g = 14 * u;
      const aw = W * Math.max(t, b), bxs = W * Math.min(t, b), bw = W - bxs;
      main = <>
        {abs(0, 0, aw, H, { clipPath: `polygon(0px 0px, ${W * t - g}px 0px, ${W * b - g}px ${H}px, 0px ${H}px)` }, <Portrait p={A} w={aw} h={H} />)}
        {abs(bxs, 0, bw, H, { clipPath: `polygon(${W * t - bxs + g}px 0px, ${bw}px 0px, ${bw}px ${H}px, ${W * b - bxs + g}px ${H}px)` }, <Portrait p={B} w={bw} h={H} />)}
        {abs(0, 0, W, H, { backgroundImage: `linear-gradient(0deg, ${hexA(c1, 0.45)} 0%, ${hexA(c1, 0)} 45%)`, clipPath: `polygon(0px 0px, ${W * t}px 0px, ${W * b}px ${H}px, 0px ${H}px)` })}
        {abs(0, 0, W, H, { backgroundImage: `linear-gradient(0deg, ${hexA(c2, 0.45)} 0%, ${hexA(c2, 0)} 45%)`, clipPath: `polygon(${W * t}px 0px, ${W}px 0px, ${W}px ${H}px, ${W * b}px ${H}px)` })}
        {img(svg(W, H, `<line x1="${W * t}" y1="-10" x2="${W * b}" y2="${H + 10}" stroke="${INK}" stroke-width="${g * 2.2}"/><line x1="${W * t}" y1="-10" x2="${W * b}" y2="${H + 10}" stroke="${PAPER}" stroke-width="${g * 0.5}"/>`))}
        {fade(H * 0.5, H * 0.5, "down", INK, 0.9)}
        {abs(M, H - M - metaH - 540 * u, W - 2 * M, 340 * u, { alignItems: "flex-end", justifyContent: "center", transform: `rotate(${flip ? 5 : -5}deg)` },
          <div style={{ display: "flex", padding: `${14 * u}px ${28 * u}px`, background: PAPER, border: `${stroke * 0.6}px solid ${INK}`, boxShadow: `${12 * u}px ${12 * u}px 0 ${c1}` }}>
            <Title width={Math.round(W - 2 * M - 80 * u)} color={INK} align="center" max={landscape ? 104 : 116} lines={landscape ? 1 : 2} />
          </div>)}
        {abs(M, H - M - metaH - 180 * u, W / 2 - M - 20 * u, 160 * u, { alignItems: "flex-end" }, <NameTag p={A} width={Math.round(W / 2 - M - 20 * u)} max={84} />)}
        {abs(W / 2 + 20 * u, H - M - metaH - 180 * u, W / 2 - M - 20 * u, 160 * u, { alignItems: "flex-end", justifyContent: "flex-end" }, <NameTag p={B} width={Math.round(W / 2 - M - 20 * u)} align="right" max={84} />)}
        {A.alt?.pic && <Inset p={A} w={Math.round(170 * u)} x={M} y={M + 90 * u} rot={-4} />}
        {B.alt?.pic && <Inset p={B} w={Math.round(170 * u)} x={W - M - 190 * u} y={M + 90 * u} rot={4} />}
        {abs(M, H - M - metaH, W - 2 * M, metaH, { justifyContent: "center", alignItems: "flex-end" }, <Meta width={W - 2 * M} align="center" color={PAPER} />)}
      </>;
      break;
    }

    /* -------- Superposés : un portrait en fond, l'autre devant (récit, transmission). */
    case "superposes": {
      const [A, ...rest] = list;
      const backH = landscape ? H : H * 0.66;
      const backW = landscape ? W * 0.62 : W;
      // Zones réservées : titre en bas, cartes au-dessus, nom de chacun sous sa carte. Rien ne se recouvre.
      const trio = !landscape && rest.length > 1;
      const nameH = Math.round(130 * u);
      const titleTop = H - M - 200 * u;
      const fw = landscape ? Math.min(W * 0.28, H * 0.5) : trio ? (W - 3 * M) / 2 : W * 0.44;
      const cardY = (i: number) => (landscape ? H * 0.14 + i * 50 * u : H * 0.4 + (trio ? 0 : i * 60 * u));
      const fh = landscape ? Math.min(fw * 1.25, H * 0.62) : trio ? titleTop - H * 0.4 - nameH - 16 * u : Math.min(fw * 1.25, H - M - nameH - H * 0.4);
      const cardX = (i: number) => (landscape ? W - M - fw - (rest.length - 1 - i) * fw * 0.7 : trio ? M + i * (fw + M) : W - M - fw);
      const leftW = Math.round(landscape ? W * 0.36 : trio ? W - 2 * M : W * 0.4);
      main = <>
        {abs(0, 0, backW, backH, { opacity: 0.95 }, <Portrait p={A} w={backW} h={backH} />)}
        {landscape ? abs(backW - W * 0.25, 0, W * 0.25, H, { backgroundImage: `linear-gradient(90deg, ${hexA(bg, 0)} 0%, ${hexA(bg, 1)} 100%)` }) : fade(backH * 0.45, backH * 0.55 + 2, "down", bg, 1)}
        {landscape && abs(0, H * 0.42, backW, H * 0.58, { backgroundImage: `linear-gradient(180deg, ${hexA(bg, 0)} 0%, ${hexA(bg, 0.92)} 55%, ${hexA(bg, 1)} 100%)` })}
        {rest.map((p, i) => abs(cardX(i), cardY(i), fw + stroke * 2, fh + stroke * 2, { border: `${stroke}px solid ${PAPER}`, boxShadow: `${20 * u}px ${20 * u}px 0 ${i ? c1 : c2}`, transform: `rotate(${i ? -2 : 2}deg)` },
          <Portrait p={p} w={fw} h={fh} />, `f${i}`))}
        {A.alt?.pic && <Inset p={A} w={Math.round(170 * u)} x={M} y={M} rot={-4} />}
        {rest.map((p, i) => {
          const iw = Math.round(Math.min(150 * u, fw * 0.32, fh * 0.34));
          return p.alt?.pic ? <Inset key={`i${i}`} p={p} w={iw} x={cardX(i) + fw - iw - 16 * u} y={cardY(i) - 30 * u} rot={i ? -4 : 4} /> : null;
        })}
        {abs(M, trio ? H * 0.4 - 140 * u : landscape ? H * 0.46 : H * 0.44, leftW, trio ? 110 * u : 180 * u, { alignItems: trio ? "flex-end" : "flex-start" }, <NameTag p={A} width={leftW} max={trio ? 64 : 80} lines={trio ? 1 : 2} color={PAPER} />)}
        {rest.map((p, i) => abs(cardX(i), cardY(i) + fh + 36 * u, fw, nameH - 30 * u, {}, <NameTag p={p} width={Math.round(fw)} max={trio ? 48 : 64} lines={trio ? 1 : 2} color={ink} align={trio && !i ? "left" : "right"} />, `n${i}`))}
        {abs(M, trio ? titleTop : landscape ? H * 0.68 : H * 0.62, leftW, trio ? H - M - titleTop : landscape ? H * 0.32 - M : H * 0.38 - M, { flexDirection: "column" }, <>
          <Title width={leftW} max={trio ? 56 : landscape ? 76 : 88} lines={trio ? 2 : 3} color={ink} />
          <div style={{ display: "flex", marginTop: 14 * u }}><Meta width={leftW} /></div>
        </>)}
        {award && abs(W - M - 300 * u, M, 300 * u, 170 * u, { justifyContent: "flex-end" }, <Award width={Math.round(300 * u)} />)}
      </>;
      break;
    }

    /* -------- Crossover : deux univers déchirés l'un contre l'autre. */
    case "crossover": {
      const [A, B] = list;
      const n = 12, amp = W * 0.035, cx = W / 2;
      const zig = Array.from({ length: n + 1 }, (_, i) => [cx + (i % 2 ? amp : -amp), (H / n) * i]);
      const left = `polygon(0px 0px, ${zig.map(([x, y]) => `${Math.round(x)}px ${Math.round(y)}px`).join(", ")}, 0px ${H}px)`;
      const right = `polygon(${zig.map(([x, y]) => `${Math.round(x - (cx - amp))}px ${Math.round(y)}px`).join(", ")}, ${Math.round(W - (cx - amp))}px ${H}px, ${Math.round(W - (cx - amp))}px 0px)`;
      const half = cx + amp;
      const uniA = A.universe ?? bond.shared?.label ?? "", uniB = B.universe ?? "";
      const big = (t: string, x: number, color: string, rot: number) => t ? abs(x, H * 0.08, W / 2, H * 0.3, { transform: `rotate(${rot}deg)`, alignItems: "center", justifyContent: "center", opacity: 0.22 },
        <div style={{ display: "flex", ...fontCss(TF), fontSize: Math.round(fitName(t.toUpperCase(), TF, W * 0.46, 150 * u, 0, 2)), color, textAlign: "center", justifyContent: "center", flexWrap: "wrap" }}>{t.toUpperCase()}</div>) : null;
      main = <>
        {abs(0, 0, half, H, { clipPath: left }, <Portrait p={A} w={half} h={H} />)}
        {abs(cx - amp, 0, W - cx + amp, H, { clipPath: right }, <Portrait p={B} w={W - cx + amp} h={H} />)}
        {abs(0, 0, W, H, { clipPath: left, backgroundImage: `linear-gradient(180deg, ${hexA(c1, 0.15)} 0%, ${hexA(c1, 0.55)} 100%)` })}
        {abs(0, 0, W, H, { clipPath: `polygon(${zig.map(([x, y]) => `${Math.round(x)}px ${Math.round(y)}px`).join(", ")}, ${W}px ${H}px, ${W}px 0px)`, backgroundImage: `linear-gradient(180deg, ${hexA(c2, 0.15)} 0%, ${hexA(c2, 0.55)} 100%)` })}
        {img(svg(W, H, `<polyline points="${zig.map(([x, y]) => `${x},${y}`).join(" ")}" fill="none" stroke="${INK}" stroke-width="${stroke * 1.8}" stroke-linejoin="miter"/><polyline points="${zig.map(([x, y]) => `${x},${y}`).join(" ")}" fill="none" stroke="${PAPER}" stroke-width="${stroke * 0.4}"/>`))}
        {show.universes && big(uniA, 0, PAPER, -8)}
        {show.universes && big(uniB, W / 2, PAPER, 8)}
        {fade(H * 0.55, H * 0.45, "down", INK, 0.92)}
        {abs(cx - 90 * u, H * 0.47, 180 * u, 180 * u, { borderRadius: 180 * u, background: INK, border: `${stroke * 0.8}px solid ${PAPER}`, alignItems: "center", justifyContent: "center", flexDirection: "column" }, <>
          <div style={{ display: "flex", fontFamily: "Dela Gothic One", fontSize: Math.round(70 * u), color: PAPER, lineHeight: 1 }}>×</div>
          <div style={ui(16, mix(c1, PAPER, 0.4), { letterSpacing: 3 * u })}>Crossover</div>
        </>)}
        {abs(0, 0, W, 360 * u, { backgroundImage: `linear-gradient(180deg, ${hexA(INK, 0.85)} 0%, ${hexA(INK, 0)} 100%)` })}
        {abs(M, M, W - 2 * M, 340 * u, { alignItems: "flex-start", justifyContent: "center" }, <Title width={W - 2 * M} align="center" max={landscape ? 100 : 112} color={PAPER} lines={landscape ? 1 : 2} />)}
        {abs(M, H - M - metaH - 190 * u, W / 2 - M - 40 * u, 170 * u, { alignItems: "flex-end" }, <NameTag p={A} width={Math.round(W / 2 - M - 40 * u)} max={80} />)}
        {abs(W / 2 + 40 * u, H - M - metaH - 190 * u, W / 2 - M - 40 * u, 170 * u, { alignItems: "flex-end", justifyContent: "flex-end" }, <NameTag p={B} width={Math.round(W / 2 - M - 40 * u)} align="right" max={80} />)}
        {A.alt?.pic && <Inset p={A} w={Math.round(160 * u)} x={M} y={H * 0.3} rot={-4} />}
        {B.alt?.pic && <Inset p={B} w={Math.round(160 * u)} x={W - M - 180 * u} y={H * 0.3} rot={4} />}
        {abs(M, H - M - metaH, W - 2 * M, metaH, { justifyContent: "center", alignItems: "flex-end" }, <Meta width={W - 2 * M} align="center" color={PAPER} />)}
      </>;
      break;
    }

    /* -------- Couverture de manga : logo-titre, cases encrées, tranche, papier tramé. */
    case "manga": {
      const spine = 74 * u;
      const top = landscape ? M : H * 0.22;
      const x0 = spine + M * 0.6, w = W - x0 - M * 0.6;
      const ph = landscape ? H - 2 * M : H * 0.64;
      const px0 = landscape ? W * 0.42 : x0, pw = landscape ? W - px0 - M : w;
      const panels = count <= 2
        ? slantCols(count, px0, top, pw, ph, pw * 0.06, 18 * u)
        : count === 3
          ? [{ bx: px0, by: top, bw: pw, bh: ph * 0.52, clip: `polygon(0px 0px, ${pw}px 0px, ${pw}px ${ph * 0.46}px, 0px ${ph * 0.52}px)`, cx: px0 + pw / 2, cw: pw, line: null },
            ...slantCols(2, px0, top + ph * 0.5, pw, ph * 0.5, pw * 0.05, 18 * u).map((c) => ({ ...c, clip: c.clip }))]
          : [...slantCols(2, px0, top, pw, ph * 0.49, pw * 0.05, 18 * u), ...slantCols(2, px0, top + ph * 0.51, pw, ph * 0.49, -pw * 0.05, 18 * u)];
      const titleW = landscape ? W * 0.42 - x0 - 30 * u : w;
      main = <>
        {abs(0, 0, spine, H, { background: c1, borderRight: `${stroke * 0.6}px solid ${INK}`, alignItems: "center", justifyContent: "center" },
          <div style={{ position: "absolute", left: spine / 2 - H * 0.4, top: H / 2 - 22 * u, width: H * 0.8, height: 44 * u, display: "flex", alignItems: "center", justifyContent: "center", transform: "rotate(-90deg)", whiteSpace: "nowrap", ...ui(30, inkOn(c1), { letterSpacing: 10 * u }) }}>{spineText(title, H * 0.8 / u)}</div>)}
        {panels.map((c, i) => list[i] ? abs(c.bx, c.by, c.bw, c.bh, { clipPath: c.clip, background: INK }, <Portrait p={list[i]} w={c.bw} h={c.bh} />, `p${i}`) : null)}
        {img(svg(W, H, panels.map((c) => { const m = /polygon\((.*)\)/.exec(c.clip)![1]; const pts = m.split(",").map((s2) => s2.trim().split(" ").map((v) => parseFloat(v))); return `<polygon points="${pts.map(([x, y]) => `${c.bx + x},${c.by + y}`).join(" ")}" fill="none" stroke="${INK}" stroke-width="${stroke * 0.9}"/>`; }).join("")))}
        {abs(x0, landscape ? M : M * 0.7, titleW, landscape ? H * 0.5 : top - M * 0.9, { flexDirection: "column", justifyContent: "flex-end" }, <>
          {show.kind && <div style={{ display: "flex", alignSelf: "flex-start", padding: `${4 * u}px ${14 * u}px`, background: INK, ...ui(22, PAPER, { letterSpacing: 4 * u }) }}>{kicker}</div>}
          {show.title && (() => {
            const size = Math.round(fitName(titleText, TF, titleW, (landscape ? 130 : 140) * u, tTrack, 2));
            const drop = Math.round(Math.min(10 * u, size * 0.07));
            return <div style={{ display: "flex", flexWrap: "wrap", ...fontCss(TF), fontSize: size, lineHeight: 1.05, color: c1, marginTop: 10 * u, textShadow: outlineShadow(INK, Math.max(2, Math.round(Math.min(5 * u, size * 0.035))), `${drop}px ${drop}px 0 ${INK}`) }}>{titleText}</div>;
          })()}
          {subtitle && <div style={body(26, INK, { marginTop: 10 * u })}>{subtitle}</div>}
        </>)}
        {panels.map((c, i) => list[i]?.main?.pic ? abs(c.cx - Math.min(c.cw, pw) * 0.42, c.by + c.bh - 150 * u, Math.min(c.cw, pw) * 0.84, 140 * u, { alignItems: "flex-end", justifyContent: "center" },
          <div style={{ display: "flex", padding: `${8 * u}px ${16 * u}px`, background: PAPER, border: `${Math.round(4 * u)}px solid ${INK}`, transform: `rotate(${i % 2 ? 2 : -2}deg)`, maxWidth: Math.min(c.cw, pw) * 0.84 }}>
            <NameTag p={list[i]} width={Math.round(Math.min(c.cw, pw) * 0.84 - 40 * u)} color={INK} align="center" max={count > 2 ? 48 : 60} lines={1} />
          </div>, `n${i}`) : null)}
        {list.map((p, i) => p.alt?.pic && panels[i] ? <Inset key={`i${i}`} p={p} w={Math.round(140 * u)} x={panels[i].cx + panels[i].cw * 0.1} y={panels[i].by + 30 * u} rot={i % 2 ? -4 : 4} /> : null)}
        {abs(x0, landscape ? H * 0.6 : top + ph + 26 * u, titleW, landscape ? H * 0.4 - M : H - top - ph - 26 * u - M * 0.6, { flexDirection: "column" }, <>
          <Meta width={Math.round(titleW)} color={INK} />
        </>)}
      </>;
      break;
    }

    /* -------- Affiche cinématographique : visages en grand, titre, bloc de générique. */
    case "cinema": {
      const lead = identity === "legacy" ? 0 : -1;
      const billing = !!(bond.name || design?.title) && show.names;
      const top = billing ? H * 0.1 : H * 0.05;
      const below = (quote ? 90 * u : 0) + (count * 28 + 16) * u + (award ? 186 * u : 0) + 70 * u;
      const ph = Math.min(landscape ? H * 0.62 : H * (extra === 0 ? 0.66 : extra === 1 ? 0.6 : 0.54), H - top - 80 * u - M - below);
      const colW = W / count;
      const ov = count > 1 ? colW * 0.18 : 0;
      const tw = W - 2 * M;
      main = <>
        {abs(0, 0, W, H, { background: INK })}
        {list.map((p, i) => {
          const big = i === lead;
          const w = colW + ov * 2 + (big ? colW * 0.3 : 0);
          const x = i * colW - ov - (big ? colW * 0.15 : 0);
          return abs(x, top - (big ? 30 * u : 0), w, ph + (big ? 30 * u : 0), {}, <Portrait p={p} w={w} h={ph + (big ? 30 * u : 0)} inset={ov * 2 + (big ? colW * 0.15 : 0)} />, `p${i}`);
        })}
        {list.slice(1).map((_, i) => abs((i + 1) * colW - ov, top, ov * 2, ph, { backgroundImage: `linear-gradient(90deg, ${hexA(INK, 0)} 0%, ${hexA(INK, 0.55)} 50%, ${hexA(INK, 0)} 100%)` }, null, `g${i}`))}
        {abs(0, top + ph * 0.4, W, ph * 0.6 + 2, { backgroundImage: `linear-gradient(180deg, ${hexA(INK, 0)} 0%, ${hexA(INK, 1)} 100%)` })}
        {billing && abs(0, 0, W, top, { background: INK, alignItems: "center", justifyContent: "space-around", padding: `0 ${M}px` },
          list.map((p, i) => {
            const cellW = tw / count - 24 * u;
            const size = Math.round(Math.max(18 * u, Math.min(46 * u, cellW / Math.max(4, p.name.length * 0.62))));
            return <div key={i} style={{ display: "flex", justifyContent: "center", width: cellW, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", ...fontCss(NF), fontSize: size, color: PAPER, letterSpacing: 2 * u }}>{up(NF, p.name)}</div>;
          }))}
        {abs(0, top, W, 6 * u, { backgroundImage: `linear-gradient(90deg, ${c1} 0%, ${c2} 100%)` })}
        {list.map((p, i) => p.alt?.pic ? <Inset key={`i${i}`} p={p} w={Math.round(Math.min(150 * u, colW * 0.4))} x={i * colW + colW * 0.52} y={top + 60 * u} rot={i % 2 ? -3 : 3} /> : null)}
        {abs(M, top + ph - 330 * u, tw, 380 * u, { flexDirection: "column", alignItems: "center", justifyContent: "flex-end" }, <Title width={tw} align="center" color={PAPER} max={landscape ? 110 : 140} lines={2} />)}
        {abs(M, top + ph + 80 * u, tw, H - top - ph - 80 * u - M, { flexDirection: "column", alignItems: "center" }, <>
          {quote && <div style={{ ...body(30, PAPER, { fontStyle: "italic", textAlign: "center", justifyContent: "center", flexWrap: "wrap" }), width: tw }}>{`« ${cutWords(quote, 120)} »`}</div>}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: 16 * u, width: tw }}>
            {list.map((p, i) => <div key={i} style={{ display: "flex", ...ui(20, hexA(PAPER, 0.82), { letterSpacing: 3 * u, width: tw, justifyContent: "center", textAlign: "center", marginTop: 4 * u }) }}>{cut([p.name, show.characters && p.character ? `dans le rôle de ${p.character}` : null, show.numbers ? p.num : null].filter(Boolean).join(" · "), 64)}</div>)}
          </div>
          {award && <div style={{ display: "flex", marginTop: 16 * u }}><Award width={tw} /></div>}
          <div style={{ display: "flex", marginTop: 12 * u }}><Meta width={tw} align="center" color={PAPER} /></div>
        </>)}
      </>;
      break;
    }

    /* -------- Double page d'artbook : deux pages, pli central, notes de l'artiste. */
    case "artbook": {
      const [A, B] = list;
      if (landscape) {
        const pg = W / 2;
        main = <>
          {abs(0, 0, pg, H, {}, <Portrait p={A} w={pg} h={H} />)}
          {abs(pg + M, M, pg - 2 * M, H * 0.6, { border: `${Math.round(3 * u)}px solid ${INK}` }, <Portrait p={B} w={pg - 2 * M - 6 * u} h={H * 0.6 - 6 * u} />)}
          {abs(pg - 60 * u, 0, 120 * u, H, { backgroundImage: `linear-gradient(90deg, ${hexA(INK, 0)} 0%, ${hexA(INK, 0.35)} 50%, ${hexA(INK, 0)} 100%)` })}
          {abs(M, H - M - 150 * u, pg - 2 * M, 150 * u, { alignItems: "flex-end" }, <NameTag p={A} width={Math.round(pg - 2 * M)} max={70} />)}
          {A.alt?.pic && <Inset p={A} w={Math.round(170 * u)} x={pg - 260 * u} y={M} rot={3} />}
          {abs(pg + M, M + H * 0.6 + 24 * u, pg - 2 * M, H * 0.4 - 24 * u - M, { flexDirection: "row" }, <>
            <div style={{ display: "flex", flexDirection: "column", width: (pg - 2 * M) * 0.56 }}>
              <Title width={Math.round((pg - 2 * M) * 0.56)} color={INK} max={66} lines={3} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", width: (pg - 2 * M) * 0.4, marginLeft: (pg - 2 * M) * 0.04 }}>
              <NameTag p={B} width={Math.round((pg - 2 * M) * 0.4)} color={INK} max={44} />
              <div style={{ display: "flex", marginTop: 10 * u }}><Meta width={Math.round((pg - 2 * M) * 0.4)} color={INK} /></div>
            </div>
          </>)}
          {B.alt?.pic && <Inset p={B} w={Math.round(150 * u)} x={W - M - 170 * u} y={M + 20 * u} rot={-3} />}
        </>;
      } else {
        const pg = H / 2;
        main = <>
          {abs(0, 0, W, pg, {}, <Portrait p={A} w={W} h={pg} />)}
          {abs(M, pg + M, W * 0.56, pg - 2 * M, { border: `${Math.round(3 * u)}px solid ${INK}` }, <Portrait p={B} w={W * 0.56 - 6 * u} h={pg - 2 * M - 6 * u} />)}
          {abs(0, pg - 260 * u, W, 260 * u, { backgroundImage: `linear-gradient(180deg, ${hexA(INK, 0)} 0%, ${hexA(INK, 0.82)} 100%)` })}
          {abs(M, pg - 200 * u, W - 2 * M, 150 * u, { alignItems: "flex-end" }, <NameTag p={A} width={W - 2 * M} max={76} />)}
          {A.alt?.pic && <Inset p={A} w={Math.round(170 * u)} x={W - M - 190 * u} y={M} rot={3} />}
          {B.alt?.pic && <Inset p={B} w={Math.round(140 * u)} x={M + W * 0.56 - 170 * u} y={pg + M + 16 * u} rot={-3} />}
          {abs(W * 0.56 + M + 30 * u, pg + M, W * 0.44 - 2 * M - 30 * u, pg - 2 * M, { flexDirection: "column" }, <>
            <Title width={Math.round(W * 0.44 - 2 * M - 30 * u)} color={INK} max={64} lines={4} />
            <div style={{ display: "flex", marginTop: 20 * u }}><NameTag p={B} width={Math.round(W * 0.44 - 2 * M - 30 * u)} color={INK} max={44} /></div>
            <div style={{ display: "flex", marginTop: 16 * u }}><Meta width={Math.round(W * 0.44 - 2 * M - 30 * u)} color={INK} /></div>
          </>)}
        </>;
      }
      break;
    }

    /* -------- Carte collector : cadre métal aux couleurs du lien, fenêtre commune. */
    case "collector": {
      const fr = 34 * u;
      const metal: [string, string, string] = [mix(c1, INK, 0.45), mix(mix(c1, c2, 0.5), "#ffffff", 0.7), mix(c2, INK, 0.3)];
      const under = (landscape ? 238 : 280) * u + (award && !landscape ? 170 * u : 0) + metaH;
      const winY = fr + 130 * u;
      const win = { x: fr + 20 * u, y: winY, w: W - 2 * fr - 40 * u, h: landscape ? H - 2 * fr - 430 * u : Math.min(H * (extra === 0 ? 0.6 : extra === 1 ? 0.56 : 0.52), H - winY - under - fr - 10 * u) };
      const cols = slantCols(count, win.x, win.y, win.w, win.h, 0, 14 * u);
      main = <>
        {abs(0, 0, W, H, { backgroundImage: metalGradient(metal, 135) })}
        {abs(fr, fr, W - 2 * fr, H - 2 * fr, { background: bg, border: `${Math.round(4 * u)}px solid ${INK}` })}
        {abs(fr + 20 * u, fr + 20 * u, W - 2 * fr - 40 * u, 100 * u, { alignItems: "center", justifyContent: "space-between" }, <>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={ui(22, mix(c1, PAPER, 0.45), { letterSpacing: 5 * u })}>{IDENTITY_INFO[identity].name}</div>
            <div style={ui(30, PAPER)}>{bond.kindLabel}</div>
          </div>
          {emblem ? img(emblem, 0, 0, Math.round(90 * u), Math.round(90 * u), { position: "relative", objectFit: "contain" }) : show.logo ? <div style={ui(20, hexA(PAPER, 0.7), { letterSpacing: 4 * u })}>Guilde Otaku · Kizuna</div> : null}
        </>)}
        {cols.map((c, i) => abs(c.bx, c.by, c.bw, c.bh, { clipPath: c.clip, background: INK }, <Portrait p={list[i]} w={c.bw} h={c.bh} />, `p${i}`))}
        {abs(win.x, win.y, win.w, win.h, { border: `${Math.round(6 * u)}px solid ${INK}` })}
        {abs(win.x + 6 * u, win.y + 6 * u, win.w - 12 * u, win.h - 12 * u, { border: `${Math.round(3 * u)}px solid ${metal[1]}` })}
        {list.map((p, i) => p.alt?.pic ? <Inset key={`i${i}`} p={p} w={Math.round(Math.min(150 * u, cols[i].cw * 0.36))} x={cols[i].cx + cols[i].cw * 0.1} y={win.y + 24 * u} rot={i % 2 ? -3 : 3} /> : null)}
        {abs(win.x - 10 * u, win.y + win.h - 50 * u, win.w + 20 * u, 130 * u, { alignItems: "center", justifyContent: "center" },
          <div style={{ display: "flex", padding: `${12 * u}px ${30 * u}px`, backgroundImage: metalGradient(metal, 90), border: `${Math.round(4 * u)}px solid ${INK}`, boxShadow: `${10 * u}px ${10 * u}px 0 ${INK}` }}>
            <Title width={Math.round(win.w - 100 * u)} color={INK} align="center" max={86} lines={1} kind={false} />
          </div>)}
        {abs(win.x, win.y + win.h + 100 * u, win.w, (landscape ? 130 : 170) * u, { justifyContent: "space-around" },
          list.map((p, i) => <div key={i} style={{ display: "flex", width: win.w / count - 20 * u }}><NameTag p={p} width={Math.round(win.w / count - 20 * u)} align="center" max={count > 2 ? 48 : 60} /></div>))}
        {abs(win.x, win.y + win.h + (landscape ? 238 : 280) * u, win.w, H - (win.y + win.h + (landscape ? 238 : 280) * u) - fr - 10 * u, { flexDirection: "column", alignItems: "center" }, <>
          {!landscape && <Award width={win.w} color={metal[1]} />}
          <Meta width={win.w} align="center" />
        </>)}
        {landscape && award && abs(W / 2 - 170 * u, fr + 20 * u, 340 * u, 110 * u, { justifyContent: "center" }, <Award width={Math.round(340 * u)} color={metal[1]} />)}
      </>;
      break;
    }

    /* -------- Groupe : grille qui s'adapte au nombre, jamais de vignettes minuscules. */
    case "groupe": {
      const cols = landscape ? (count <= 3 ? count : count <= 8 ? Math.ceil(count / 2) : Math.ceil(count / 3)) : count <= 4 ? 2 : count <= 9 ? 3 : 4;
      const rows = Math.ceil(count / cols);
      const head = landscape ? H * 0.22 : H * 0.2, foot = landscape ? H * 0.1 : H * 0.12;
      const gx = 14 * u;
      const cw = (W - 2 * M - gx * (cols - 1)) / cols, ch = (H - head - foot - gx * (rows - 1)) / rows;
      main = <>
        {abs(M, M * 0.8, W - 2 * M, head - M, { alignItems: "flex-end" }, <Title width={W - 2 * M} max={landscape ? 110 : 120} lines={landscape ? 1 : 2} />)}
        {list.map((p, i) => {
          const r = Math.floor(i / cols), inRow = Math.min(cols, count - r * cols), k = i - r * cols;
          const x = M + (W - 2 * M - (inRow * cw + (inRow - 1) * gx)) / 2 + k * (cw + gx);
          const y = head + r * (ch + gx);
          return abs(x, y, cw, ch, { border: `${Math.round(4 * u)}px solid ${INK}`, boxShadow: `${8 * u}px ${8 * u}px 0 ${i % 2 ? c2 : c1}`, flexDirection: "column" }, <>
            <Portrait p={p} w={cw - 8 * u} h={ch - 8 * u} />
            {p.alt?.pic && <Inset p={p} w={Math.round(Math.min(150 * u, cw * 0.3, ch * 0.28))} x={cw - Math.min(150 * u, cw * 0.3, ch * 0.28) - 40 * u} y={12 * u} rot={i % 2 ? -3 : 3} />}
            {p.main?.pic && <div style={{ position: "absolute", left: 0, bottom: 0, width: cw - 8 * u, height: Math.min(ch * 0.45, 170 * u), display: "flex", backgroundImage: `linear-gradient(180deg, ${hexA(INK, 0)} 0%, ${hexA(INK, 0.9)} 100%)` }} />}
            {p.main?.pic && <div style={{ position: "absolute", left: 14 * u, bottom: 12 * u, width: cw - 36 * u, display: "flex" }}><NameTag p={p} width={Math.round(cw - 36 * u)} max={Math.min(56, Math.round(cw / u / 6), Math.round(ch / u / 7))} lines={ch < 360 * u ? 1 : 2} /></div>}
          </>, `p${i}`);
        })}
        {abs(M, H - foot + 16 * u, W - 2 * M, foot - 16 * u - M * 0.5, { alignItems: "center", justifyContent: "space-between" }, <>
          <Meta width={Math.round(award ? W - 2 * M - 320 * u : W - 2 * M)} />
          {award && <Award width={Math.round(300 * u)} />}
        </>)}
      </>;
      break;
    }

    /* -------- Anime et réel : quatre portraits pour un duo, deux mondes réunis. */
    case "animereel": {
      const head = landscape ? H * 0.2 : H * 0.17, foot = landscape ? H * 0.12 : H * 0.15;
      const ph = H - head - foot;
      const cols = slantCols(2, 0, head, W, ph, W * 0.04, 18 * u);
      const tag = (t: string, x: number, y: number, k: string) => abs(x, y, 140 * u, 40 * u, { background: INK, alignItems: "center", justifyContent: "center", ...ui(18, PAPER, { letterSpacing: 4 * u }) }, t, k);
      main = <>
        {abs(M, M * 0.8, W - 2 * M, head - M, { alignItems: "flex-end", justifyContent: "center" }, <Title width={W - 2 * M} align="center" max={landscape ? 100 : 110} lines={landscape ? 1 : 2} />)}
        {cols.map((c, i) => {
          const p = list[i];
          const animeF = p.main?.kind === "anime" ? p.main : p.alt?.kind === "anime" ? p.alt : null;
          const realF = p.main?.kind === "real" ? p.main : p.alt?.kind === "real" ? p.alt : null;
          return abs(c.bx, c.by, c.bw, c.bh, { clipPath: c.clip, flexDirection: "column", background: INK }, <>
            <Portrait p={p} w={c.bw} h={c.bh / 2 - 6 * u} face={animeF ?? (realF ? null : p.main)} />
            <div style={{ display: "flex", height: 12 * u, width: c.bw, background: INK }} />
            <Portrait p={p} w={c.bw} h={c.bh / 2 - 6 * u} face={realF} />
          </>, `p${i}`);
        })}
        {cols.map((c, i) => tag("Anime", c.cx - 70 * u, head + 20 * u, `ta${i}`))}
        {cols.map((c, i) => tag("Réel", c.cx - 70 * u, head + ph / 2 + 20 * u, `tr${i}`))}
        {img(svg(W, H, cols.filter((c) => c.line).map((c) => `<line x1="${c.line![0]}" y1="${c.line![1]}" x2="${c.line![2]}" y2="${c.line![3]}" stroke="${INK}" stroke-width="${stroke * 2}"/>`).join("")))}
        {cols.map((c, i) => abs(c.cx - c.cw / 2 + M * 0.5, H - foot + 14 * u, c.cw - M, foot - 14 * u - M * 0.4, { justifyContent: "center" },
          <NameTag p={list[i]} width={Math.round(c.cw - M)} align="center" max={64} color={ink} lines={1} />, `n${i}`))}
      </>;
      break;
    }
  }

  const root = (
    <div style={{ position: "relative", display: "flex", width: W, height: H, background: bg, overflow: "hidden" }}>
      {bgLayer}
      {composition !== "illustration" && illustration && img(illustration, 0, 0, W, H, { objectFit: "cover", opacity: 0.35 })}
      {effSrc && img(effSrc)}
      {ornSrc && img(ornSrc)}
      {main}
      {tex && abs(0, 0, W, H, tex)}
      {grain && img(grain)}
      {/* Liseré du type de lien : les styles de couple et la carte collector ont déjà leur cadre. */}
      {composition !== "collector" && !COMPOSITION_INFO[composition].couple && img(identityEdge(identity, W, H, u, idColor))}
    </div>
  );

  const resp = await ogResponse(root, W, H, s, fonts);
  let png: Buffer = Buffer.from(await resp.arrayBuffer());
  const sharp = (await import("sharp")).default;
  const meta = await sharp(png).metadata();
  // Rendu natif à ± 2 px de la taille finale (arrondis) : on recadre, sans agrandissement réel.
  if (meta.width !== FW || meta.height !== FH) png = await sharp(png).resize(FW, FH, { fit: "fill" }).png({ compressionLevel: 6 }).toBuffer();
  return {
    png,
    info: { identity, composition, format, width: FW, height: FH, missing: [...new Set(missing)], fontFallbacks, lowRes },
  };
}

/** Compositions qu'on peut proposer pour une carte (selon le nombre de personnes). */
export const bondCompositionLabel = (c: BondComposition) => COMPOSITION_INFO[c].label;
