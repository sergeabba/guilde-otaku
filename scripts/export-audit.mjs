// export:audit : génère chaque représentation de chaque membre avec le vrai moteur d'export et
// vérifie le résultat. LECTURE SEULE (table `fighters` lue avec la clé publique, aucun envoi).
//
//   npm run export:audit                                 serveur local http://localhost:3000
//   npm run export:audit -- --origin=http://localhost:3011 --kinds=carte,fiche --formats=post,story
//
// Un portrait ou un logo présent dans les données et introuvable fait échouer l'export (502) :
// le rapport nomme la ressource. Code de sortie 1 s'il reste un échec.
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const origin = arg("origin", "http://localhost:3000").replace(/\/$/, "");
const kinds = arg("kinds", "carte,perso,fiche,planche").split(",");
const formats = arg("formats", "post").split(",");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) { console.error("NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY sont requis (fichier .env.local)."); process.exit(2); }

const res = await fetch(`${url.replace(/\/$/, "")}/rest/v1/fighters?select=id,name,photo,animechar,hidden&order=id`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
if (!res.ok) { console.error(`Lecture de la table fighters impossible : HTTP ${res.status}`); process.exit(2); }
const rows = (await res.json()).filter((r) => !r.hidden);

// Combinaisons valides seulement (mêmes règles que le studio).
const ALLOWED = { carte: ["post", "story", "a4"], perso: ["post", "story", "wall"], fiche: ["post", "story", "a4"], planche: ["post", "story", "a4"] };
const jobs = [];
for (const r of rows) for (const kind of kinds) for (const format of formats) if (ALLOWED[kind]?.includes(format)) jobs.push({ r, kind, format });

const failures = [];
let done = 0;
const t0 = Date.now();
async function run({ r, kind, format }) {
  const face = r.photo && r.animechar ? "both" : r.animechar ? "anime" : "reel";
  const q = new URLSearchParams({ id: String(r.id), kind, format, face, scale: "1", type: format === "a4" ? "pdf" : "png" });
  const t = Date.now();
  try {
    const out = await fetch(`${origin}/api/export/member?${q}`, { signal: AbortSignal.timeout(120_000) });
    const type = out.headers.get("content-type") ?? "";
    if (!out.ok) {
      const body = await out.json().catch(() => ({}));
      failures.push({ id: r.id, name: r.name, kind, format, status: out.status, why: [body.error, body.detail, body.resource].filter(Boolean).join(" · ") });
    } else {
      const buf = Buffer.from(await out.arrayBuffer());
      const sig = format === "a4" ? buf.subarray(0, 4).toString() === "%PDF" : buf.subarray(1, 4).toString() === "PNG";
      if (!sig || buf.length < 20_000) failures.push({ id: r.id, name: r.name, kind, format, status: out.status, why: `fichier suspect (${type}, ${buf.length} o)` });
    }
  } catch (e) {
    failures.push({ id: r.id, name: r.name, kind, format, status: 0, why: e.message });
  }
  done++;
  if (process.stdout.isTTY) process.stdout.write(`\r${done}/${jobs.length}  dernier : n°${r.id} ${kind} ${format} ${Date.now() - t} ms      `);
}
const queue = [...jobs];
await Promise.all(Array.from({ length: 3 }, async () => { while (queue.length) await run(queue.shift()); }));

console.log(`\n\n${rows.length} membres, ${jobs.length} exports en ${Math.round((Date.now() - t0) / 1000)} s : ${jobs.length - failures.length} réussis, ${failures.length} échec(s).`);
for (const f of failures) console.log(`ÉCHEC  n°${String(f.id).padStart(3)}  ${String(f.name).padEnd(22).slice(0, 22)}  ${f.kind}/${f.format}  HTTP ${f.status}  ${f.why}`);
process.exit(failures.length ? 1 : 0);
