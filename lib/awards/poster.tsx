// Affiches des Awards (nommé ou lauréat) en publication 1080 × 1350, story 1080 × 1920 et
// paysage 1920 × 1080. Construites UNIQUEMENT à partir de la projection publique : un lauréat
// n'a d'affiche qu'une fois publié, et aucune affiche ne porte de décompte (sauf pourcentage
// explicitement publié par le propriétaire).
import type { ReactElement } from "react";
import { cover, decoded, parseFocus } from "../export/assets";
import { renderPng } from "../export/render";
import { joinNames } from "./engine";
import type { PublicAwards, PublicCategory, PublicMember } from "./public";

if (typeof window !== "undefined") throw new Error("Réservé au serveur.");

export const POSTER_FORMATS = { post: [1080, 1350], story: [1080, 1920], wall: [1920, 1080] } as const;
export type PosterFormat = keyof typeof POSTER_FORMATS;

const INK = "#08070a", IVORY = "#f1ead9", DIM = "#bdb4a2";

const TROPHY = (gold: string) => {
  const hi = gold, lo = "#5a4312";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 200"><g><polygon fill="${hi}" points="60,6 70,34 60,40"/><polygon fill="${lo}" points="60,6 50,34 60,40"/><polygon fill="${lo}" points="88,26 70,34 60,40"/><polygon fill="${hi}" points="88,26 74,48 60,40"/><polygon fill="${lo}" points="32,26 50,34 60,40"/><polygon fill="${hi}" points="32,26 46,48 60,40"/><polygon fill="${hi}" points="78,74 74,48 60,40"/><polygon fill="${lo}" points="78,74 60,58 60,40"/><polygon fill="${lo}" points="42,74 46,48 60,40"/><polygon fill="${hi}" points="42,74 60,58 60,40"/></g><polygon fill="${lo}" points="54,62 66,62 64,150 56,150"/><polygon fill="${hi}" points="60,62 66,62 64,150 60,150"/><polygon fill="${lo}" points="40,150 80,150 84,164 36,164"/><polygon fill="${hi}" points="60,150 80,150 84,164 60,164"/><polygon fill="${lo}" points="28,166 92,166 98,192 22,192"/><polygon fill="${hi}" points="60,166 92,166 98,192 60,192"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
};

export interface PosterInput { data: PublicAwards; category: PublicCategory; nomineeId: number | null; winner: boolean; face: "anime" | "real"; format: PosterFormat; origin: string }

/** Ce qui est affiché, ou null si l'affiche n'est pas publique (nommé inconnu, lauréat non publié). */
export function posterSubject(i: Pick<PosterInput, "category" | "nomineeId" | "winner" | "data">) {
  const c = i.category;
  if (i.winner) {
    const w = c.winner;
    if (!w) return null;
    const ns = (c.nominees ?? []).filter((n) => w.nomineeIds.includes(n.id));
    const ids = [...new Set([...ns.flatMap((n) => n.memberIds), ...w.memberIds])];
    return { kicker: w.exAequo ? "Lauréats ex aequo" : "Lauréat", name: ns.length ? joinNames(ns.map((n) => n.title)) : (w.label ?? "").trim(), sub: w.title ?? "", memberIds: ids, imageUrl: ns[0]?.imageUrl ?? null, pct: w.pct };
  }
  const n = (c.nominees ?? []).find((x) => x.id === i.nomineeId);
  if (!n) return null;
  return { kicker: "Nomination", name: n.title.trim(), sub: n.subtitle, memberIds: n.memberIds, imageUrl: n.imageUrl, pct: null };
}

export async function renderPoster(i: PosterInput): Promise<Buffer> {
  const s = posterSubject(i);
  if (!s) throw new Error("Affiche indisponible.");
  const [W, H] = POSTER_FORMATS[i.format];
  const wide = i.format === "wall";
  const gold = i.data.edition?.accent ?? "#d9b45a";
  const ms = s.memberIds.map((id) => i.data.members.find((m) => m.id === id)).filter((m): m is PublicMember => !!m).slice(0, 4);
  // Zone portrait : moitié gauche en paysage, haut de l'affiche sinon.
  const PW = wide ? 860 : W - 120, PH = wide ? H - 120 : i.format === "story" ? 1080 : 760;
  const each = ms.length ? Math.floor(PW / ms.length) : PW;
  const imgs: { src: string; w: number }[] = [];
  for (const m of ms) {
    const src = i.face === "real" ? m.real ?? m.anime : m.anime ?? m.real;
    if (!src) continue;
    const real = src === m.real;
    const f = parseFocus(real ? m.realPos : m.animePos);
    const im = await decoded(src, i.origin, m.name);
    imgs.push({ src: (await cover(im, each, PH, { ...f, z: real ? m.realZoom : m.animeZoom }, 1)).src, w: each });
  }
  if (!imgs.length && s.imageUrl) {
    const im = await decoded(s.imageUrl, i.origin, s.name);
    imgs.push({ src: (await cover(im, PW, PH, { x: 50, y: 30 }, 1)).src, w: PW });
  }
  const e = i.data.edition!;
  const nameSize = Math.max(56, Math.min(wide ? 120 : 128, Math.floor(((wide ? 860 : W - 120) * 1.7) / Math.max(6, s.name.length))));

  const page: ReactElement = (
    <div style={{ width: W, height: H, display: "flex", flexDirection: wide ? "row" : "column", background: INK, color: IVORY, padding: 60, gap: 48, position: "relative",
      backgroundImage: `radial-gradient(ellipse 60% 50% at ${wide ? "30%" : "50%"} 0%, ${gold}44, transparent 70%)` }}>
      <div style={{ width: PW, height: PH, display: "flex", border: `2px solid ${gold}`, background: "#16131a" }}>
        {imgs.length ? imgs.map((m, k) => <img key={k} src={m.src} width={m.w} height={PH} style={{ width: m.w, height: PH, objectFit: "cover", borderLeft: k ? `4px solid ${INK}` : "none" }} alt="" />)
          : <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center" }}><img src={TROPHY(gold)} width={240} height={400} alt="" /></div>}
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: wide ? "center" : "flex-start", gap: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <img src={TROPHY(gold)} width={42} height={70} alt="" />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ font: "700 22px Barlow Condensed", letterSpacing: 6, textTransform: "uppercase", color: gold }}>{s.kicker}</span>
            <span style={{ font: "700 34px Cinzel", textTransform: "uppercase", letterSpacing: 2 }}>{i.category.title}</span>
          </div>
        </div>
        <span style={{ font: `900 ${nameSize}px Barlow Condensed`, lineHeight: 0.95, textTransform: "uppercase", marginTop: 10 }}>{s.name}</span>
        {s.sub ? <span style={{ font: "400 italic 38px Fraunces", color: DIM }}>{s.sub}</span> : null}
        {s.pct != null ? <span style={{ font: "600 28px Barlow Condensed", color: DIM, letterSpacing: 2 }}>{`${s.pct.toLocaleString("fr-FR")} % des voix`}</span> : null}
        <div style={{ display: "flex", marginTop: "auto", paddingTop: 24, borderTop: `1px solid ${gold}66`, justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ font: "900 30px Cinzel", letterSpacing: 3, textTransform: "uppercase" }}>{e.title}</span>
          <span style={{ font: "700 30px Cinzel", color: gold, letterSpacing: 8 }}>{String(e.year)}</span>
        </div>
      </div>
    </div>
  );
  return renderPng(page, W, H, 1);
}
