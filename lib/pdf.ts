// PDF A4 minimal : une image JPEG pleine page par page, sans dépendance (repris de l'ancienne
// branche, lib/export/render.ts).
import sharp from "sharp";

/** Pages (PNG ou JPEG), chacune sur une page à ses proportions (A4 pour une image A4). */
export async function toPdf(pngs: Buffer[], title: string): Promise<Buffer> {
  const A4W = 595.28, A4H = 841.89;
  const objs: Buffer[] = [];
  const add = (b: Buffer | string) => { objs.push(typeof b === "string" ? Buffer.from(b, "latin1") : b); return objs.length; };
  const catalog = add(""), pagesObj = add("");
  const kids: number[] = [];
  for (const png of pngs) {
    const { data, info } = await sharp(png).flatten({ background: "#ffffff" }).jpeg({ quality: 90, chromaSubsampling: "4:4:4" }).toBuffer({ resolveWithObject: true });
    const img = add(Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${info.width} /Height ${info.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${data.length} >>\nstream\n`, "latin1"), data, Buffer.from("\nendstream", "latin1")]));
    // Page aux proportions exactes de l'image (A4 quand l'image est en A4) : jamais de déformation.
    const ratio = info.height / info.width;
    const pw = A4W, ph = Math.abs(ratio - A4H / A4W) < 0.01 ? A4H : Math.round(A4W * ratio * 100) / 100;
    const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    const c = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${c} 0 R >>`));
  }
  objs[catalog - 1] = Buffer.from(`<< /Type /Catalog /Pages ${pagesObj} 0 R >>`, "latin1");
  objs[pagesObj - 1] = Buffer.from(`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`, "latin1");
  // Titre en UTF-16 (accents) : <FEFF...>.
  const hex = Buffer.from(`\uFEFF${title}`, "utf16le").swap16().toString("hex").toUpperCase();
  const info = add(`<< /Title <${hex}> /Producer (Guilde Otaku) >>`);
  const parts: Buffer[] = [Buffer.from("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n", "latin1")];
  const offsets: number[] = [];
  let pos = parts[0].length;
  objs.forEach((o, i) => {
    const head = Buffer.from(`${i + 1} 0 obj\n`, "latin1"), tail = Buffer.from("\nendobj\n", "latin1");
    offsets.push(pos);
    parts.push(head, o, tail);
    pos += head.length + o.length + tail.length;
  });
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${pos}\n%%EOF`;
  parts.push(Buffer.from(xref, "latin1"));
  return Buffer.concat(parts);
}
