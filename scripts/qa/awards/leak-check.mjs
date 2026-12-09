// Contrôle de confidentialité contre un serveur en marche (démo locale) :
//   node scripts/qa/awards/leak-check.mjs http://localhost:3011
// 1. Pour chaque état de la démo, la page publique, ses données React (RSC) et les API publiques
//    ne contiennent aucun décompte, aucune réponse, aucun code ni empreinte.
// 2. Les routes d'administration et du propriétaire refusent sans session.
// N'écrit rien en base : la démo vit en mémoire et n'existe qu'avec AWARDS_DEMO=1 hors production.
const B = process.argv[2] ?? "http://localhost:3011";
const H = { "Content-Type": "application/json", Origin: B };
const FORBIDDEN = [/"votes"\s*:/, /"tally"/, /"rows"\s*:\s*\[/, /"points"\s*:\s*\d/, /"answers?"\s*:/, /"codeHash"/, /"ballotKey"/, /"code_hash"/, /"ballot_key"/, /GO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}/, /"digest"/, /"participation"/, /"exprimes"|"expressed"/];
let fail = 0;
const check = (name, text, extra = []) => {
  const hits = [...FORBIDDEN, ...extra].filter((re) => re.test(text)).map(String);
  console.log(`${hits.length ? "ÉCHEC" : "ok   "} ${name}${hits.length ? " -> " + hits.join(", ") : ""}`);
  if (hits.length) fail++;
};
const expect = (name, got, want) => { const ok = want.includes(got); console.log(`${ok ? "ok   " : "ÉCHEC"} ${name} -> ${got}`); if (!ok) fail++; };

for (const state of ["soon", "nominations", "voting", "closed", "results"]) {
  const r = await fetch(`${B}/api/awards/demo`, { method: "POST", headers: H, body: JSON.stringify({ state }) });
  if (!r.ok) { console.log("démo indisponible (AWARDS_DEMO=1 requis)", r.status); process.exit(2); }
  const html = await (await fetch(`${B}/awards`)).text();
  check(`[${state}] HTML /awards`, html);
  const rsc = await (await fetch(`${B}/awards`, { headers: { RSC: "1" } })).text();
  check(`[${state}] données RSC /awards`, rsc);
  const vote = await fetch(`${B}/api/awards/vote`);
  check(`[${state}] GET /api/awards/vote`, await vote.text());
  expect(`[${state}] cache de /api/awards/vote`, /no-store/.test(vote.headers.get("cache-control") ?? "") ? "no-store" : "autre", ["no-store"]);
  if (state !== "results") check(`[${state}] pas de pourcentage publié`, html, [/% des voix/, /"pct":\d/]);
}
// Sans session : administration et propriétaire.
expect("GET admin sans session", (await fetch(`${B}/api/admin/awards`)).status, [401, 403]);
expect("POST admin sans session", (await fetch(`${B}/api/admin/awards`, { method: "POST", headers: H, body: JSON.stringify({ op: "edition.save" }) })).status, [401, 403]);
for (const v of ["results", "ceremony", "csv", "audit"]) expect(`GET propriétaire ${v} sans session`, (await fetch(`${B}/api/admin/awards/owner?edition=1&view=${v}`)).status, [401, 403]);
expect("POST propriétaire validate sans session", (await fetch(`${B}/api/admin/awards/owner`, { method: "POST", headers: H, body: JSON.stringify({ op: "validate", categoryId: 1 }) })).status, [401, 403]);
expect("POST d'une autre origine", (await fetch(`${B}/api/awards/vote`, { method: "POST", headers: { ...H, Origin: "https://evil.example" }, body: JSON.stringify({ code: "GO-AAAA-AAAA-AAAA" }) })).status, [403]);
// Codes invalides : message générique, puis limitation.
const bad = await fetch(`${B}/api/awards/vote`, { method: "POST", headers: { ...H, "x-forwarded-for": "203.0.113.9" }, body: JSON.stringify({ code: "GO-AAAA-AAAA-AAAA" }) });
expect("code inconnu", bad.status, [401, 403]);
let last = 0;
for (let i = 0; i < 10; i++) last = (await fetch(`${B}/api/awards/vote`, { method: "POST", headers: { ...H, "x-forwarded-for": "203.0.113.9" }, body: JSON.stringify({ code: "GO-AAAA-AAAA-AAAA" }) })).status;
expect("limitation après essais répétés", last, [429]);
console.log(fail ? `${fail} échec(s)` : "Aucune fuite détectée.");
process.exit(fail ? 1 : 0);
