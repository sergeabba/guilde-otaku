// Régression « Les deux » : chaque composition et chaque format doivent dessiner le second portrait
// de chaque membre. Le rendu image est remplacé par une capture de l'arbre envoyé au moteur.
import { isValidElement, type ReactElement, type ReactNode } from "react";
import type { Member } from "../data/members";
import { flatten } from "../lib/og/flatten";
import { BOND_COMPOSITIONS, COMPOSITION_INFO, type Bond, type BondFormat } from "../lib/bonds/model";

let captured: ReactElement;

jest.mock("../lib/og/member-art", () => ({
  ...jest.requireActual("../lib/og/member-art"),
  ogResponse: jest.fn(async (node: ReactElement) => {
    captured = node;
    const sharp = (await import("sharp")).default;
    const png = await sharp({ create: { width: 4, height: 4, channels: 4, background: "#000" } }).png().toBuffer();
    return new Response(new Uint8Array(png));
  }),
  portraitData: jest.fn(async () => null),
}));
jest.mock("../lib/og/collector-card", () => ({
  ...jest.requireActual("../lib/og/collector-card"),
  loadPic: jest.fn(async (src: string | undefined) => (src ? { src: `pic:${src}`, width: 2000, height: 2500 } : null)),
  grainSvg: jest.fn(async () => null),
}));
jest.mock("../lib/portrait-palette-server", () => ({ portraitAutoPalette: jest.fn(async () => null) }));

import { renderBondCard } from "../lib/og/bond-card";

const members = new Map<number, Member>(Array.from({ length: 8 }, (_, i) => [i + 1, {
  id: i + 1, name: `Membre ${i + 1}`, rank: "Nakama", color: "#c9a84c",
  animeChar: `/anime/${i + 1}.jpg`, photo: `/reel/${i + 1}.jpg`, extras: {},
} as unknown as Member]));

function sources(node: ReactNode, out: Set<string> = new Set()): Set<string> {
  if (Array.isArray(node)) node.forEach((n) => sources(n, out));
  else if (isValidElement(node)) {
    const props = node.props as { src?: string; children?: ReactNode };
    if (node.type === "img" && props.src?.startsWith("pic:")) out.add(props.src.slice(4));
    sources(props.children, out);
  }
  return out;
}

const bond = (n: number, identity = "nakama"): Bond => ({
  id: "r-1", source: "relation", personal: true, identity, kindLabel: "Lien fictif", name: null, description: null,
  people: Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `Membre ${i + 1}` })), position: 0,
} as unknown as Bond);

const FORMATS: BondFormat[] = ["native", "square", "story", "landscape"];

describe("cartes de relation, portraits « Les deux »", () => {
  for (const composition of BOND_COMPOSITIONS) {
    const { min, max, couple, illustration } = COMPOSITION_INFO[composition];
    for (const n of Array.from(new Set([min, Math.min(max, 7)]))) {
      it(`${composition}, ${n} personnes : les deux portraits dans les 4 formats`, async () => {
        const faces = Object.fromEntries(Array.from({ length: n }, (_, i) => [String(i + 1), "both" as const]));
        for (const format of FORMATS) {
          const { info } = await renderBondCard({ bond: bond(n, couple ? "eternal" : "nakama"), design: illustration ? { illustration: "/liens/duo.webp" } : undefined, members, origin: "http://test.local", format, res: "hd", faces, composition });
          // La composition demandée est bien celle rendue (pas un repli silencieux).
          expect(info.composition).toBe(composition);
          const found = sources(flatten(captured));
          const expected = Array.from({ length: n }, (_, i) => [`/anime/${i + 1}.jpg`, `/reel/${i + 1}.jpg`]).flat();
          expect({ format, missing: expected.filter((s) => !found.has(s)) }).toEqual({ format, missing: [] });
        }
      }, 30000);
    }
  }
});
