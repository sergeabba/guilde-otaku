import sharp from "sharp";
import { portraitData } from "../lib/og/member-art";

// Production : l'optimiseur d'images Vercel peut répondre 402 (quota). Le rendu retombe alors
// sur le fichier d'origine, qui peut être en WebP : il doit être converti, pas remplacé par « ? ».
describe("portraitData", () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; });

  it("convertit un portrait WebP quand l'optimiseur refuse (402)", async () => {
    const webp = await sharp({ create: { width: 1200, height: 1600, channels: 3, background: "#c33" } }).webp().toBuffer();
    const calls: string[] = [];
    global.fetch = (async (url: string) => {
      calls.push(String(url));
      if (String(url).includes("/_next/image")) return new Response("quota", { status: 402, headers: { "content-type": "text/plain" } });
      return new Response(new Uint8Array(webp), { status: 200, headers: { "content-type": "image/webp" } });
    }) as typeof fetch;
    const data = await portraitData("https://exemple.supabase.co/storage/v1/object/public/x/lizzy_anime.webp", "https://site.test", 828);
    expect(calls).toHaveLength(2);
    expect(data?.startsWith("data:image/jpeg;base64,")).toBe(true);
    const meta = await sharp(Buffer.from(data!.split(",")[1], "base64")).metadata();
    expect(meta.format).toBe("jpeg");
    expect(meta.width).toBe(828); // réduit à la largeur demandée, jamais agrandi
  });

  it("garde un JPEG d'origine tel quel", async () => {
    const jpg = await sharp({ create: { width: 300, height: 400, channels: 3, background: "#3c3" } }).jpeg().toBuffer();
    global.fetch = (async (url: string) => String(url).includes("/_next/image")
      ? new Response("", { status: 402 })
      : new Response(new Uint8Array(jpg), { status: 200, headers: { "content-type": "image/jpeg" } })) as typeof fetch;
    const data = await portraitData("https://exemple.test/a.jpg", "https://site.test", 828);
    expect(data).toBe(`data:image/jpeg;base64,${jpg.toString("base64")}`);
  });

  it("refuse une réponse qui n'est pas une image", async () => {
    global.fetch = (async () => new Response("<html>", { status: 200, headers: { "content-type": "text/html" } })) as typeof fetch;
    expect(await portraitData("https://exemple.test/a.webp", "https://site.test", 828)).toBeNull();
  });
});
