// Images de partage d'un membre : aperçu social (1200×630) et carte Otaku (1080×1350).
// Rendu serveur via next/og. Les données viennent toujours de la base, à partir d'un
// identifiant validé : aucune URL, couleur ou texte n'est lu dans la requête.

import { seriesLogoSrc } from "../series-logo";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Member } from "../../data/members";
import { rankAccents, rankLogos, rankRomaji, type Rank } from "../../app/config/ranks";
import { COUNTRIES } from "../../app/config/countries";
import { CARD_MOTIFS, featuredWorks, memberAwards, objectPosition, workTitle, type CardMotif } from "../member-extras";
import { dominantVivid } from "./palette";
import { PROVIDER_LABEL } from "../music";
import { absoluteAsset } from "../members-server";
import { flatten } from "./flatten";

type OgFont = { name: string; data: Buffer; weight: 400 | 500 | 700 | 900; style: "normal" };

/**
 * Satori double chaque `overflow: hidden` d'un masque plein cadre que librsvg rastérise
 * à pleine surface (coût quadratique en 2K/UHD). Un masque fait d'un seul rectangle blanc
 * sans arrondi n'ajoute rien au clipPath déjà posé : on le retire (rendu identique).
 */
export function stripRectMasks(svg: string): string {
  const ids: string[] = [];
  let out = svg.replace(/<mask id="(satori_om-id[^"]*)"><rect x="[^"]*" y="[^"]*" width="[^"]*" height="[^"]*" fill="#fff"(?: mask="url\(#[^)]*\)")?\/><\/mask>/g, (_m, id: string) => { ids.push(id); return ""; });
  for (const id of ids) out = out.split(` mask="url(#${id})"`).join("");
  return out;
}

/**
 * Rendu natif à une autre résolution : Satori produit le SVG de la composition (pensée en w × h),
 * puis librsvg le rastérise directement à la taille finale (densité multipliée). Textes, traits,
 * dégradés et images sont dessinés à cette taille ; aucune image n'est agrandie après coup.
 * À l'échelle 1, rendu next/og habituel (adresses de partage inchangées).
 */
export async function ogResponse(node: React.ReactElement, w: number, h: number, s: number, fonts: OgFont[]): Promise<Response> {
  node = flatten(node);
  if (s === 1) return new ImageResponse(node, { width: w, height: h, fonts });
  const [{ default: satori }, { default: sharp }] = await Promise.all([import("satori"), import("sharp")]);
  const svg = stripRectMasks(await satori(node, { width: w, height: h, fonts }));
  const W = Math.round(w * s), H = Math.round(h * s);
  let png = await sharp(Buffer.from(svg), { density: 72 * s, limitInputPixels: false }).png({ compressionLevel: 6 }).toBuffer();
  const meta = await sharp(png).metadata();
  // librsvg arrondit parfois au pixel près : on recadre (jamais d'agrandissement significatif).
  if (meta.width !== W || meta.height !== H) png = await sharp(png).resize(W, H, { fit: "fill" }).png({ compressionLevel: 6 }).toBuffer();
  return new Response(new Uint8Array(png), { headers: { "content-type": "image/png" } });
}

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const CARD_SIZE = { width: 1080, height: 1350 } as const;

export const INK = "#0d0c10";
export const PAPER = "#f4efe4";
export const GOLD = "#c9a84c";

let fontsPromise: Promise<{ name: string; data: Buffer; weight: 500 | 700 | 900; style: "normal" }[]> | null = null;
export function loadFonts() {
  fontsPromise ??= Promise.all([
    readFile(join(process.cwd(), "assets/fonts/BarlowCondensed-Black.ttf")),
    readFile(join(process.cwd(), "assets/fonts/BarlowCondensed-Bold.ttf")),
    readFile(join(process.cwd(), "assets/fonts/Barlow-Medium.ttf")),
  ]).then(([black, bold, body]) => [
    { name: "Barlow Condensed", data: black, weight: 900 as const, style: "normal" as const },
    { name: "Barlow Condensed", data: bold, weight: 700 as const, style: "normal" as const },
    { name: "Barlow", data: body, weight: 500 as const, style: "normal" as const },
  ]);
  return fontsPromise;
}

/**
 * Récupère un portrait en JPEG/PNG redimensionné et le renvoie en data URI.
 * Passe par l'optimiseur d'images de Next (formats déjà autorisés dans next.config),
 * puis par l'original. Renvoie null si l'image est indisponible : la carte affiche alors un repli.
 */
export async function portraitData(src: string | undefined, origin: string, width: number): Promise<string | null> {
  const abs = absoluteAsset(src, origin);
  if (!abs) return null;
  const candidates = [
    `${origin}/_next/image?url=${encodeURIComponent(src!.startsWith("/") ? src! : abs)}&w=${width}&q=75`,
    abs,
  ];
  for (const url of candidates) {
    try {
      const res = await fetch(url, { headers: { Accept: "image/jpeg,image/png" }, signal: AbortSignal.timeout(8000) });
      const type = res.headers.get("content-type") ?? "";
      if (!res.ok || !/^image\/(jpeg|png|webp|avif|gif)/.test(type)) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 12_000_000) continue;
      if (/^image\/(jpeg|png)/.test(type) && buf.length <= 6_000_000) return `data:${type.split(";")[0]};base64,${buf.toString("base64")}`;
      // Le moteur de rendu ne lit que JPEG et PNG. Si l'optimiseur d'images Vercel est indisponible
      // (quota : réponse 402), on convertit ici le fichier d'origine (WebP, AVIF, GIF ou très lourd),
      // sans agrandir : la largeur demandée est un plafond.
      const sharp = (await import("sharp")).default;
      const img = sharp(buf, { animated: false }).rotate().resize({ width, withoutEnlargement: true });
      const alpha = (await sharp(buf).metadata()).hasAlpha;
      const out = alpha ? await img.png({ compressionLevel: 6 }).toBuffer() : await img.jpeg({ quality: 90 }).toBuffer();
      return `data:image/${alpha ? "png" : "jpeg"};base64,${out.toString("base64")}`;
    } catch {
      /* essai suivant */
    }
  }
  return null;
}

export const safeHex = (c: string | undefined) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : GOLD);

export function onAccent(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return lum > 140 ? INK : "#ffffff";
}

function Portrait({ src, position, label, width, height, accent }: { src: string | null; position: string; label: string; width: number; height: number; accent: string }) {
  return (
    <div style={{ position: "relative", display: "flex", width, height, overflow: "hidden", background: "#1d1a22" }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} width={width} height={height} alt="" style={{ width, height, objectFit: "cover", objectPosition: position }} />
      ) : (
        <div style={{ display: "flex", width, height, alignItems: "center", justifyContent: "center", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: Math.round(width / 4), color: "rgba(244,239,228,0.12)" }}>
          ?
        </div>
      )}
      <div
        style={{
          position: "absolute", left: 0, bottom: Math.round(height * 0.05), display: "flex",
          padding: "6px 14px 5px 12px", background: accent, color: onAccent(accent),
          fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: Math.max(18, Math.round(width / 16)),
          letterSpacing: 1, textTransform: "uppercase", border: `3px solid ${INK}`, borderLeft: "none",
        }}
      >
        {label}
      </div>
    </div>
  );
}

export function rankInfo(m: Member) {
  const accent = safeHex(rankAccents[m.rank as Rank] ?? m.color);
  const romaji = rankRomaji[m.rank as Rank];
  const country = COUNTRIES.find((c) => c.code === m.country);
  return { accent, romaji, country };
}

function nameSize(name: string, base: number) {
  if (name.length > 26) return Math.round(base * 0.55);
  if (name.length > 18) return Math.round(base * 0.68);
  if (name.length > 12) return Math.round(base * 0.82);
  return base;
}

/** Coupe un texte trop long (les images ne savent pas faire défiler). */
export function cut(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

export const ONE_LINE = { display: "flex", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } as const;

/** Contenu enrichi présent dans la fiche (rien n'est inventé). */
export function richContent(m: Member) {
  const awards = memberAwards(m);
  const anime = featuredWorks(m.extras?.favoriteAnime, 3);
  const manga = featuredWorks(m.extras?.favoriteManga, 3);
  const track = m.extras?.music?.[0];
  // Titre et artiste coupés séparément : l'artiste reste visible même avec un long titre.
  const trackLine = track && (track.title || track.artist)
    ? [track.title && cut(track.title, track.artist ? 30 : 50), track.artist && cut(track.artist, 22)].filter(Boolean).join(" · ")
    : null;
  return { awards, anime, manga, track, trackLine };
}

export function awardText(a: { title: string; year?: number }) {
  return a.year && !a.title.includes(String(a.year)) ? `${a.title} ${a.year}` : a.title;
}

/** Aperçu social 1200×630 : lu en petit dans WhatsApp/Discord, donc peu d'éléments, en grand. */
export async function renderMemberOg(m: Member, origin: string): Promise<ImageResponse> {
  const [fonts, real, anime] = await Promise.all([
    loadFonts(),
    portraitData(m.photo, origin, 640),
    portraitData(m.animeChar, origin, 640),
  ]);
  const { accent, romaji } = rankInfo(m);
  const { awards, anime: favA, manga: favM, trackLine } = richContent(m);
  const both = real && anime;
  const panelW = both ? 300 : 600;
  const favs = [...favA.slice(0, 2), ...favM.slice(0, 2)].slice(0, 3).map((w) => cut(workTitle(w), 24));
  const dense = favs.length > 0 || !!trackLine;

  return new ImageResponse(
    flatten(
      <div style={{ display: "flex", width: "100%", height: "100%", background: INK, color: PAPER, fontFamily: "Barlow" }}>
        <div style={{ display: "flex", borderRight: `8px solid ${accent}` }}>
          {(real || !anime) && <Portrait src={real} position={objectPosition(m.extras?.photoFocus, "50% 20%")} label="Réel" width={panelW} height={630} accent={PAPER} />}
          {both && <div style={{ display: "flex", width: 6, height: 630, background: INK }} />}
          {anime && <Portrait src={anime} position={objectPosition(m.extras?.animeFocus, "50% 15%")} label="Anime" width={both ? panelW - 6 : panelW} height={630} accent={accent} />}
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, minWidth: 0, padding: "40px 44px 34px" }}>
          <div style={{ display: "flex", alignItems: "stretch", border: `3px solid ${PAPER}`, alignSelf: "flex-start", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 22, letterSpacing: 2 }}>
            <div style={{ display: "flex", padding: "5px 10px", background: PAPER, color: INK }}>{String(m.id).padStart(3, "0")}</div>
            <div style={{ display: "flex", padding: "5px 12px" }}>GUILDE OTAKU</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: nameSize(m.name, dense ? 84 : 96), lineHeight: 0.92, textTransform: "uppercase", letterSpacing: -1 }}>
              {cut(m.name, 64)}
            </div>
            <div style={{ display: "flex", alignItems: "center", marginTop: 18 }}>
              <div style={{ display: "flex", padding: "6px 14px", background: accent, color: onAccent(accent), fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 32, textTransform: "uppercase" }}>
                {m.rank}
              </div>
              {romaji && <div style={{ display: "flex", marginLeft: 16, fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 28, color: "rgba(244,239,228,0.6)" }}>{romaji}</div>}
            </div>
            {awards.length > 0 && (
              <div style={{ display: "flex", alignItems: "center", marginTop: 16, maxWidth: 520 }}>
                <div style={{ ...ONE_LINE, padding: "6px 12px", border: `3px solid ${GOLD}`, color: GOLD, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 24, textTransform: "uppercase", maxWidth: awards.length > 1 ? 440 : 520 }}>
                  {cut(awardText(awards[0]), 36)}
                </div>
                {awards.length > 1 && <div style={{ display: "flex", marginLeft: 10, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 24, color: GOLD }}>+{awards.length - 1}</div>}
              </div>
            )}
            {favs.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", marginTop: 18, maxWidth: 520 }}>
                <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 18, letterSpacing: 2, color: accent }}>SUKI NA ANIME · MANGA</div>
                <div style={{ ...ONE_LINE, fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 25, marginTop: 2 }}>{cut(favs.join(" / "), 60)}</div>
              </div>
            )}
            {trackLine && (
              <div style={{ display: "flex", flexDirection: "column", marginTop: 12, maxWidth: 520 }}>
                <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 18, letterSpacing: 2, color: accent }}>ONGAKU</div>
                <div style={{ ...ONE_LINE, fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 25, marginTop: 2 }}>{trackLine}</div>
              </div>
            )}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 22, color: "rgba(244,239,228,0.6)" }}>
            <div style={{ display: "flex" }}>Nakama de la Girudo</div>
            <div style={{ display: "flex", color: GOLD }}>guilde-otaku.vercel.app</div>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await fonts }
  );
}

/** Couverture d'une œuvre préférée (jaquette officielle) ou repli neutre. */
function Cover({ src, kind, width, height }: { src: string | null; kind: string; width: number; height: number }) {
  return (
    <div style={{ display: "flex", width, height, flexShrink: 0, border: `3px solid ${INK}`, background: "#d8d0bf", overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
      {src
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={src} width={width} height={height} alt="" style={{ width, height, objectFit: "cover" }} />
        : <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 18, color: "rgba(13,12,16,0.45)" }}>{kind}</div>}
    </div>
  );
}

export const hexA = (hex: string, a: number) => `${hex}${Math.round(a * 255).toString(16).padStart(2, "0")}`;

let displayFontPromise: Promise<{ name: string; data: Buffer; weight: 400; style: "normal" }[]> | null = null;
export function loadDisplayFont() {
  displayFontPromise ??= Promise.all([
    readFile(join(process.cwd(), "assets/fonts/DelaGothicOne-latin.ttf")),
    readFile(join(process.cwd(), "assets/fonts/DelaGothicOne-latin-ext.ttf")),
  ]).then(([latin, ext]) => [
    { name: "Dela Gothic One", data: latin, weight: 400 as const, style: "normal" as const },
    { name: "Dela Gothic One", data: ext, weight: 400 as const, style: "normal" as const },
  ]);
  return displayFontPromise;
}

/** Drapeau (SVG du site) en data URI, ou null. */
export async function flagData(code: string | undefined, origin: string): Promise<string | null> {
  if (!code || !/^[a-z]{2}$/i.test(code)) return null;
  try {
    const res = await fetch(`${origin}/flags/${code.toLowerCase()}.svg`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("svg")) return null;
    return `data:image/svg+xml;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch { return null; }
}

/** Motif de fond : choisi dans l'admin, sinon déduit du numéro du membre. */
function motifLayer(motif: CardMotif, color: string): React.CSSProperties {
  switch (motif) {
    case "points": return { backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.13) 1.6px, transparent 2.2px)", backgroundSize: "18px 18px" };
    case "trame": return { backgroundImage: `radial-gradient(circle, ${hexA(color, 0.34)} 3px, transparent 3.6px)`, backgroundSize: "22px 22px" };
    case "vitesse": return { backgroundImage: "repeating-linear-gradient(112deg, rgba(255,255,255,0.07) 0px, rgba(255,255,255,0.07) 2px, transparent 2px, transparent 24px)" };
    case "rayons": return { backgroundImage: `repeating-linear-gradient(135deg, ${hexA(color, 0.12)} 0px, ${hexA(color, 0.12)} 46px, transparent 46px, transparent 92px)` };
  }
}

/** Taille du nom : le mot le plus long tient sur la largeur, deux lignes au plus. */
function displaySize(name: string, width: number, max: number) {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length), 1);
  const bySize = Math.floor(width / (longest * 0.86));
  const byTotal = name.length > 22 ? Math.floor(width * 2 / (name.length * 0.84)) : max;
  return Math.max(54, Math.min(max, bySize, byTotal));
}

/** Coupe un texte au dernier mot entier avant `max` caractères. */
export function cutWords(s: string, max: number): string {
  if (s.length <= max) return s;
  const cutAt = s.lastIndexOf(" ", max - 1);
  return `${s.slice(0, cutAt > max * 0.6 ? cutAt : max - 1).replace(/[\s,;:.]+$/, "")}…`;
}

/**
 * Carte Otaku 1080×1350, façon affiche : en haut, le diptyque réel / anime en grand
 * avec le nom et le grade posés sur le bas des images ; en bas, deux colonnes
 * équilibrées (identité, distinctions, bio | jaquettes en grand et musique).
 * Couleur du membre tirée de son portrait anime (ou choisie dans l'admin). Aucun lien.
 */
/**
 * Éditions de la carte de collection, reprises des cartes « Gravure » (D.3) : une matière par
 * grade, posée en liseré métallique autour de la carte et nommée dans l'en-tête. La mise en page
 * de la carte ne change pas ; seule la finition dit le grade.
 */
export const EDITIONS: Record<string, { name: string; metal: [string, string, string] }> = {
  "Fondateur": { name: "Signature · feuille d'or", metal: ["#8a6414", "#ffe7a3", "#b8861f"] },
  "Monarque": { name: "Or et velours", metal: ["#7a5a14", "#f3d98a", "#a67c22"] },
  "Ex Monarque": { name: "Bronze", metal: ["#6b3a17", "#f0b27a", "#9c5a26"] },
  "Ordre Céleste": { name: "Argent céleste", metal: ["#5b5f73", "#eef0fa", "#8d92ab"] },
  "New G dorée": { name: "Laque et or rose", metal: ["#7a2346", "#ffc9de", "#b4466f"] },
  "Futurs Espoirs": { name: "Émail azur", metal: ["#1d3f86", "#bcd3ff", "#3a66c4"] },
  "Vieux Briscard": { name: "Cuir et laiton", metal: ["#0f4a43", "#a8e6d9", "#1f7a6d"] },
  "Fantôme": { name: "Étain givré", metal: ["#4a5363", "#e3e8ef", "#7d8796"] },
  "Revenant": { name: "Étain violet", metal: ["#4b2f7a", "#dccbff", "#7a55bf"] },
};
export const metalGradient = (m: [string, string, string], deg: number) => `linear-gradient(${deg}deg, ${m[0]} 0%, ${m[1]} 38%, ${m[2]} 55%, ${m[1]} 78%, ${m[0]} 100%)`;

export async function renderMemberCard(m: Member, origin: string, face: "anime" | "real" | "both" = "both", scale = 1): Promise<Response> {
  const pw = scale > 1 ? 1920 : 1080;
  const { awards, anime: favA, manga: favM, track, trackLine } = richContent(m);
  const favs = [...favA, ...favM].slice(0, 4);
  const { accent: rankColor, romaji, country } = rankInfo(m);
  const [fonts, display, realPic, animePic, logo, flag, trackCover, ...covers] = await Promise.all([
    loadFonts(),
    loadDisplayFont(),
    portraitData(m.photo, origin, pw),
    portraitData(m.animeChar, origin, pw),
    // Logo de la série du portrait anime, sinon celui du grade.
    (async () => (seriesLogoSrc(m) ? await portraitData(seriesLogoSrc(m)!, origin, 384) : null) ?? portraitData(rankLogos[m.rank as Rank], origin, 128))(),
    flagData(m.country, origin),
    portraitData(track?.cover, origin, 128),
    ...favs.map((w) => portraitData(w.coverUrl, origin, 384)),
  ]);
  // Logo du grade (logo d'anime, souvent large) : hauteur fixe, largeur selon ses proportions.
  const logoW = logo ? await (async () => {
    try {
      const sharp = (await import("sharp")).default;
      const meta = await sharp(Buffer.from(logo.split(",")[1], "base64")).metadata();
      return meta.width && meta.height ? Math.min(220, Math.round((64 * meta.width) / meta.height)) : 64;
    } catch { return 64; }
  })() : 0;
  const custom = m.extras?.card;
  const picked = custom?.color ?? (animePic ? await dominantVivid(Buffer.from(animePic.split(",")[1], "base64")) : null);
  // Choix du visage (studio de téléchargement) : un seul portrait pleine largeur si demandé et disponible.
  const real = face === "anime" && animePic ? null : realPic;
  const anime = face === "real" && realPic ? null : animePic;
  const color = safeHex(picked ?? rankColor);
  const motif: CardMotif = custom?.motif ?? CARD_MOTIFS[m.id % CARD_MOTIFS.length];
  const on = onAccent(color);
  const edition = EDITIONS[m.rank] ?? { name: "Collection", metal: ["#6b5a2a", "#f3e3b0", "#a68a3c"] as [string, string, string] };
  const statsList = m.stats ? ([["FOR", m.stats.force], ["VIT", m.stats.vitesse], ["TEC", m.stats.technique]] as const).filter(([, v]) => typeof v === "number" && v > 0) : [];
  const FRAME = 12;

  const PAD = 48, W = 1080 - 2 * PAD;
  const both = real && anime;
  const heroInner = W - 10; // bordure 5 px de chaque côté
  const panelW = both ? Math.floor((heroInner - 6) / 2) : heroInner;
  const nameSize = displaySize(m.name, heroInner - 56, 128);

  // Colonnes du bas : la droite (œuvres, musique) n'existe que s'il y a de quoi la remplir.
  const hasRight = favs.length > 0 || !!trackLine;
  const RIGHT_W = hasRight ? 430 : 0;
  const GAP = hasRight ? 34 : 0;
  const LEFT_W = W - RIGHT_W - GAP;
  const bioMax = hasRight ? (awards.length > 2 ? 150 : 200) : 300;
  const bio = m.bio?.trim() ? cutWords(m.bio.trim(), bioMax) : "";
  // Jaquettes : 1 à 3 sur une rangée (très grandes), 4 en grille 2 × 2.
  const cols = favs.length === 4 ? 2 : Math.max(favs.length, 1);
  const rowsN = Math.ceil(favs.length / cols);
  const coverGap = 14;
  const coverAreaH = trackLine ? 360 : 440;
  let coverW = Math.floor((RIGHT_W - 8 - coverGap * (cols - 1)) / cols);
  let coverH = Math.round(coverW * 1.42);
  if (rowsN * coverH + (rowsN - 1) * coverGap > coverAreaH) {
    coverH = Math.floor((coverAreaH - (rowsN - 1) * coverGap) / rowsN);
    coverW = Math.round(coverH / 1.42);
  }
  const coverOf = new Map(favs.map((w, i) => [w, covers[i] ?? null]));
  // Hauteur estimée du bas ; les photos prennent tout le reste (pas de vide).
  const BIO_SIZE = hasRight ? 31 : 34;
  const charsPerLine = Math.floor((LEFT_W - 24) / (BIO_SIZE * 0.5));
  const leftH = ((country || m.birthday) ? 48 : 0)
    + (awards.length ? 16 + Math.min(3, awards.length) * 62 : 0)
    + (bio ? 20 + Math.ceil(bio.length / charsPerLine) * BIO_SIZE * 1.38 : 0);
  const rightH = (favs.length ? 38 + rowsN * (coverH + coverGap) : 0) + (trackLine ? (favs.length ? 82 : 130) : 0);
  const bottomH = Math.max(leftH, rightH, 60);
  const HERO_H = Math.round(Math.min(900, Math.max(560, 1350 - 2 * PAD - 52 - 20 - 10 - 40 - 6 - bottomH - 12)));
  const kicker = (t: string) => <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 25, letterSpacing: 3, color }}>{t}</div>;
  const tag = (txt: string, bg: string, fg: string) => (
    <div style={{ position: "absolute", top: 16, left: 16, display: "flex", padding: "4px 12px", background: bg, color: fg, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 27, letterSpacing: 2, border: `3px solid ${INK}` }}>{txt}</div>
  );
  const panel = (src: string | null, pos: string, txt: string, bg: string, fg: string) => (
    <div style={{ position: "relative", display: "flex", width: panelW, height: HERO_H, overflow: "hidden", background: "#1d1a22" }}>
      {src
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={src} width={panelW} height={HERO_H} alt="" style={{ width: panelW, height: HERO_H, objectFit: "cover", objectPosition: pos }} />
        : <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", fontFamily: "Dela Gothic One", fontSize: 120, color: "rgba(244,239,228,0.1)" }}>?</div>}
      {tag(txt, bg, fg)}
    </div>
  );

  return ogResponse(
      <div style={{ position: "relative", display: "flex", flexDirection: "column", width: "100%", height: "100%", background: INK, color: PAPER, fontFamily: "Barlow", padding: PAD, overflow: "hidden" }}>
        {/* Fond : teinte du membre et motif. */}
        <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 1350, display: "flex", backgroundImage: `linear-gradient(170deg, ${hexA(color, 0.55)} 0%, ${hexA(color, 0.16)} 42%, ${hexA(INK, 0)} 70%)` }} />
        <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 1350, display: "flex", ...motifLayer(motif, color) }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: FRAME, height: 12, display: "flex", background: color }} />
        {/* Liseré métallique de l'édition (matière du grade). */}
        <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: FRAME, display: "flex", backgroundImage: metalGradient(edition.metal, 90) }} />
        <div style={{ position: "absolute", bottom: 0, left: 0, width: 1080, height: FRAME, display: "flex", backgroundImage: metalGradient(edition.metal, 90) }} />
        <div style={{ position: "absolute", top: 0, left: 0, width: FRAME, height: 1350, display: "flex", backgroundImage: metalGradient(edition.metal, 180) }} />
        <div style={{ position: "absolute", top: 0, right: 0, width: FRAME, height: 1350, display: "flex", backgroundImage: metalGradient(edition.metal, 180) }} />
        <div style={{ position: "absolute", top: FRAME + 6, left: FRAME + 6, width: 1080 - 2 * FRAME - 12, height: 1350 - 2 * FRAME - 12, display: "flex", border: `2px solid ${hexA(edition.metal[1], 0.35)}` }} />

        {/* En-tête */}
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", height: 52 }}>
          <div style={{ display: "flex", alignItems: "stretch", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 30, letterSpacing: 3 }}>
            <div style={{ display: "flex", width: 12, background: color, border: `3px solid ${PAPER}`, borderRight: "none" }} />
            <div style={{ display: "flex", padding: "5px 14px", background: PAPER, color: INK, border: `3px solid ${PAPER}` }}>CARTE DE NAKAMA</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ display: "flex", alignItems: "baseline", fontFamily: "Dela Gothic One", fontSize: 30, letterSpacing: 1 }}>
              <div style={{ display: "flex", fontSize: 22, marginRight: 12, color: "rgba(244,239,228,0.7)" }}>GUILDE OTAKU</div>
              <div style={{ display: "flex", color: edition.metal[1] }}>N°{String(m.id).padStart(3, "0")}</div>
            </div>
            <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 19, letterSpacing: 3, color: edition.metal[1], textTransform: "uppercase" }}>Édition {edition.name}</div>
          </div>
        </div>

        {/* Affiche : diptyque, nom et grade sur le bas des images */}
        <div style={{ position: "relative", display: "flex", marginTop: 20, width: W, height: HERO_H + 10, border: `5px solid ${PAPER}`, background: PAPER, boxShadow: `16px 16px 0 ${color}` }}>
          {(real || !anime) && panel(real, objectPosition(m.extras?.photoFocus, "50% 20%"), "RÉEL", PAPER, INK)}
          {both && <div style={{ display: "flex", width: 6, height: HERO_H, background: PAPER }} />}
          {anime && panel(anime, objectPosition(m.extras?.animeFocus, "50% 15%"), "ANIME", color, on)}
          {statsList.length > 0 && (
            <div style={{ position: "absolute", top: 22, right: 22, display: "flex", flexDirection: "column" }}>
              {statsList.map(([k, v]) => (
                <div key={k} style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", width: 92, height: 92, marginBottom: 6 }}>
                  <div style={{ position: "absolute", top: 13, left: 13, width: 66, height: 66, display: "flex", background: INK, border: `4px solid ${edition.metal[1]}`, transform: "rotate(45deg)" }} />
                  <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
                    <div style={{ display: "flex", fontFamily: "Dela Gothic One", fontSize: 28, lineHeight: 1, color: PAPER }}>{String(v)}</div>
                    <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 14, letterSpacing: 2, color: edition.metal[1] }}>{k}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div style={{ position: "absolute", left: 0, bottom: 0, width: heroInner, height: 330, display: "flex", backgroundImage: `linear-gradient(0deg, ${hexA(INK, 0.96)} 0%, ${hexA(INK, 0.82)} 40%, ${hexA(INK, 0)} 100%)` }} />
          <div style={{ position: "absolute", left: 28, bottom: 24, width: heroInner - 56, display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Dela Gothic One", fontSize: nameSize, lineHeight: 1.02, color: PAPER, textShadow: `5px 5px 0 ${color}` }}>
              {cut(m.name, 40)}
            </div>
            <div style={{ display: "flex", alignItems: "center", marginTop: 14 }}>
              {logo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} width={logoW} height={64} alt="" style={{ width: logoW, height: 64, objectFit: "contain", marginRight: 14 }} />
              )}
              <div style={{ display: "flex", padding: "6px 16px", background: rankColor, color: onAccent(rankColor), border: `3px solid ${INK}`, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 38, textTransform: "uppercase" }}>{m.rank}</div>
              {romaji && <div style={{ display: "flex", marginLeft: 16, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 36, color }}>{romaji}</div>}
            </div>
          </div>
        </div>

        {/* Bas : deux colonnes */}
        <div style={{ position: "relative", display: "flex", flex: 1, marginTop: 40, paddingBottom: 6 }}>
          <div style={{ display: "flex", flexDirection: "column", width: LEFT_W }}>
            {(country || m.birthday) && (
              <div style={{ display: "flex", alignItems: "center", fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 36 }}>
                {country && (
                  <div style={{ display: "flex", alignItems: "center", marginRight: 26 }}>
                    {flag && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={flag} width={44} height={30} alt="" style={{ width: 44, height: 30, marginRight: 10, border: `2px solid ${PAPER}` }} />
                    )}
                    {country.label}
                  </div>
                )}
                {m.birthday && (
                  <div style={{ display: "flex", alignItems: "baseline" }}>
                    <div style={{ display: "flex", fontSize: 23, letterSpacing: 2, color: "rgba(244,239,228,0.6)", marginRight: 10 }}>ANNIVERSAIRE</div>
                    {m.birthday}
                  </div>
                )}
              </div>
            )}
            {awards.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", marginTop: 16 }}>
                {awards.slice(0, 3).map((a, i) => (
                  <div key={i} style={{ ...ONE_LINE, marginRight: 10, marginBottom: 10, padding: "6px 14px", background: i === 0 ? GOLD : "transparent", color: i === 0 ? INK : GOLD, border: `3px solid ${GOLD}`, fontFamily: "Barlow Condensed", fontWeight: 900, fontSize: 30, textTransform: "uppercase", maxWidth: LEFT_W }}>
                    {cut(awardText(a), 30)}
                  </div>
                ))}
              </div>
            )}
            {bio && (
              <div style={{ display: "flex", marginTop: awards.length ? 8 : 20, paddingLeft: 18, borderLeft: `6px solid ${color}`, fontSize: BIO_SIZE, lineHeight: 1.38, color: "rgba(244,239,228,0.92)" }}>
                {bio}
              </div>
            )}
          </div>

          {hasRight && (
            <div style={{ display: "flex", flexDirection: "column", width: RIGHT_W, marginLeft: GAP }}>
              {favs.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  {kicker("SES ŒUVRES PRÉFÉRÉES")}
                  <div style={{ display: "flex", flexWrap: "wrap", marginTop: 10, width: cols * (coverW + 6) + (cols - 1) * coverGap }}>
                    {favs.map((w, i) => (
                      <div key={i} style={{ display: "flex", marginRight: (i % cols) < cols - 1 ? coverGap : 0, marginBottom: coverGap, boxShadow: `6px 6px 0 ${color}` }}>
                        <Cover src={coverOf.get(w) ?? null} kind={w.kind === "ANIME" ? "ANIME" : "MANGA"} width={coverW} height={coverH} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {trackLine && track && (
                <div style={{ display: "flex", alignItems: "center", marginTop: favs.length ? 4 : 0 }}>
                  {trackCover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={trackCover} width={favs.length ? 70 : 120} height={favs.length ? 70 : 120} alt="" style={{ width: favs.length ? 70 : 120, height: favs.length ? 70 : 120, objectFit: "cover", border: `3px solid ${PAPER}`, marginRight: 14 }} />
                  )}
                  <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                    {kicker(`ONGAKU · ${PROVIDER_LABEL[track.provider].toUpperCase()}`)}
                    <div style={{ ...ONE_LINE, fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 33, maxWidth: RIGHT_W - (trackCover ? 86 : 0) }}>{trackLine}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    , CARD_SIZE.width, CARD_SIZE.height, scale, [...(await fonts), ...display]);
}

/** Image générique de la Guilde (anciennes URL sans identifiant, membre inconnu). */
export async function renderGuildOg(): Promise<ImageResponse> {
  const fonts = await loadFonts();
  return new ImageResponse(
    flatten(
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: "100%", height: "100%", background: INK, color: PAPER, padding: 80, fontFamily: "Barlow Condensed" }}>
        <div style={{ display: "flex", fontWeight: 900, fontSize: 150, lineHeight: 0.9 }}>GUILDE</div>
        <div style={{ display: "flex", fontWeight: 900, fontSize: 150, lineHeight: 0.9, color: GOLD }}>OTAKU</div>
        <div style={{ display: "flex", marginTop: 30, fontWeight: 700, fontSize: 36, color: "rgba(244,239,228,0.65)" }}>Le registre des Nakama, depuis 2020</div>
      </div>
    ),
    { ...OG_SIZE, fonts }
  );
}

export const SHARE_CACHE = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";
