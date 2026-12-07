// Point d'entrée des exports : données → composition → fichiers (PNG, JPEG, PDF).
import type { Member } from "../../data/members";
import { buildBundle } from "./bundle";
import { FORMAT_SIZE, type ExportOptions } from "./options";
import { renderPng, toJpeg, toPdf } from "./render";
import type { Page } from "./layouts/kit";
import { carte } from "./layouts/carte";
import { perso } from "./layouts/perso";
import { fiche } from "./layouts/fiche";
import { planche } from "./layouts/planche";

const LAYOUTS = { carte, perso, fiche, planche } as Record<string, (b: Awaited<ReturnType<typeof buildBundle>>, f: ExportOptions["format"], scale: number) => Promise<Page[]>>;

export interface ExportResult { body: Buffer; type: string; pages: number; warnings: string[] }

export async function exportMember(member: Member, o: ExportOptions, origin: string): Promise<ExportResult> {
  const t0 = Date.now();
  const bundle = await buildBundle(member, o.face, origin);
  const t1 = Date.now();
  const layout = LAYOUTS[o.kind];
  if (!layout) throw new Error(`Représentation inconnue : ${o.kind}`);
  const pages = await layout(bundle, o.format, o.scale);
  const t2 = Date.now();
  const log = (what: string) => console.info(`[export] ${member.id} ${o.kind} ${o.format} ×${o.scale} ${what} : données ${t1 - t0} ms, composition ${t2 - t1} ms, rendu ${Date.now() - t2} ms`);
  const { w, h } = FORMAT_SIZE[o.format];
  if (o.type === "pdf") {
    const pngs = [];
    for (const p of pages) pngs.push(await renderPng(p.node as React.ReactElement, w, h, 2));
    log("pdf");
    return { body: await toPdf(pngs, `${member.name} · Guilde Otaku`), type: "application/pdf", pages: pages.length, warnings: bundle.warnings };
  }
  const index = Math.min(pages.length, o.page ?? 1) - 1;
  const png = await renderPng(pages[index].node as React.ReactElement, w, h, o.scale);
  log(o.type);
  if (o.type === "jpeg") return { body: await toJpeg(png), type: "image/jpeg", pages: pages.length, warnings: bundle.warnings };
  return { body: png, type: "image/png", pages: pages.length, warnings: bundle.warnings };
}
