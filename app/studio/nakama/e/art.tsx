// Direction E : illustrations originales dessinées en code (SVG), aucune image empruntée.
// Lignes de concentration (shūchūsen) du manga, éclaboussure d'encre, rideau de scène,
// cocarde des Awards tressée aux couleurs réelles des grades, planche de rayonnage.
import type { CSSProperties } from "react";

/** Pseudo-aléatoire stable : même graine, même dessin (pas d'écart serveur / client). */
export function rng(seed: number) {
  let s = (Math.abs(Math.floor(seed)) * 9301 + 49297) % 233280 || 1;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}
const f1 = (n: number) => n.toFixed(1);

/** Lignes de concentration : fuseaux fins qui partent des bords vers un foyer, en laissant
 *  un cœur vide autour du personnage. Couleur courante. */
export function Burst({ seed = 3, cx = 500, cy = 420, inner = 260, n = 90, className = "", style }: { seed?: number; cx?: number; cy?: number; inner?: number; n?: number; className?: string; style?: CSSProperties }) {
  const r = rng(seed);
  const R = 1500;
  const paths: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.05;
    const w = 0.004 + r() * 0.016;
    const start = inner + r() * 160;
    const p = (ang: number, rad: number) => `${f1(cx + Math.cos(ang) * rad)} ${f1(cy + Math.sin(ang) * rad)}`;
    paths.push(`M${p(a, start)}L${p(a - w, R)}L${p(a + w, R)}Z`);
  }
  return (
    <svg className={`e-burst ${className}`} style={style} viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <path d={paths.join("")} fill="currentColor" />
    </svg>
  );
}

/** Éclaboussure d'encre : tache à bord irrégulier et quelques gouttes. */
export function Splash({ seed = 7, className = "", style }: { seed?: number; className?: string; style?: CSSProperties }) {
  const r = rng(seed);
  let d = "";
  const k = 44;
  for (let i = 0; i <= k; i++) {
    const t = (i / k) * Math.PI * 2;
    const spike = i % 3 === 0 ? 120 + r() * 140 : 0;
    const rad = 250 + r() * 60 + spike;
    d += `${i ? "L" : "M"}${f1(500 + Math.cos(t) * rad)} ${f1(500 + Math.sin(t) * rad * 0.86)}`;
  }
  const drops = Array.from({ length: 9 }, () => {
    const t = r() * Math.PI * 2;
    const rad = 430 + r() * 70;
    return { x: 500 + Math.cos(t) * rad, y: 500 + Math.sin(t) * rad * 0.86, s: 8 + r() * 22 };
  });
  return (
    <svg className={`e-splash ${className}`} style={style} viewBox="0 0 1000 1000" aria-hidden="true" focusable="false">
      <path d={`${d}Z`} fill="currentColor" />
      {drops.map((p, i) => <circle key={i} cx={f1(p.x)} cy={f1(p.y)} r={f1(p.s)} fill="currentColor" />)}
    </svg>
  );
}

/** Rideau de scène : plis verticaux en deux tons (pas de dégradé), drapé en haut. */
export function Curtain({ className = "" }: { className?: string }) {
  const folds = 16;
  const w = 1600 / folds;
  return (
    <svg className={`e-curtain ${className}`} viewBox="0 0 1600 520" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {Array.from({ length: folds }, (_, i) => {
        const x = i * w;
        const sway = i < folds / 2 ? -1 : 1;
        return (
          <g key={i}>
            <path d={`M${x} 0H${x + w}V${430 + (i % 3) * 18}Q${x + w / 2 + sway * 12} ${470 + (i % 2) * 30} ${x} ${430 + ((i + 1) % 3) * 18}Z`} className="e-curtain__a" />
            <path d={`M${x + w * 0.58} 0H${x + w}V${430 + (i % 3) * 18}Q${x + w * 0.8} ${450} ${x + w * 0.58} ${440}Z`} className="e-curtain__b" />
          </g>
        );
      })}
      <path d="M0 0H1600V70Q1200 170 800 90Q400 170 0 70Z" className="e-curtain__swag" />
      <path d="M0 0H1600V40Q1200 120 800 56Q400 120 0 40Z" className="e-curtain__swag2" />
    </svg>
  );
}

/** Cocarde des Awards : une collerette plissée dont chaque pli porte la couleur réelle d'un
 *  grade de la Guilde (ordre de l'annuaire), cœur en médaillon, deux rubans. */
export function Rosette({ colors, label, className = "" }: { colors: string[]; label: string; className?: string }) {
  const pleats = Math.max(colors.length * 4, 24);
  const cx = 200, cy = 190;
  const tri = Array.from({ length: pleats }, (_, i) => {
    const a0 = (i / pleats) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((i + 1) / pleats) * Math.PI * 2 - Math.PI / 2;
    const am = (a0 + a1) / 2;
    const p = (a: number, rad: number) => `${f1(cx + Math.cos(a) * rad)} ${f1(cy + Math.sin(a) * rad)}`;
    return { d: `M${p(a0, 70)}L${p(am, 168)}L${p(a1, 70)}Z`, c: colors[i % colors.length] };
  });
  return (
    <svg className={`e-rosette ${className}`} viewBox="0 0 400 420" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <path d="M150 260L96 410L134 382L160 418L196 270Z" className="e-rosette__tail" />
      <path d="M250 260L304 410L266 382L240 418L204 270Z" className="e-rosette__tail is-b" />
      {tri.map((t, i) => <path key={i} d={t.d} fill={t.c} className="e-rosette__pleat" />)}
      <circle cx={cx} cy={cy} r="86" className="e-rosette__ring" />
      <circle cx={cx} cy={cy} r="74" className="e-rosette__core" />
      <path d={`M${cx} ${cy - 46}L${cx + 12} ${cy - 12}L${cx + 46} ${cy - 10}L${cx + 18} ${cy + 12}L${cx + 28} ${cy + 46}L${cx} ${cy + 26}L${cx - 28} ${cy + 46}L${cx - 18} ${cy + 12}L${cx - 46} ${cy - 10}L${cx - 12} ${cy - 12}Z`} className="e-rosette__star" />
    </svg>
  );
}

/** Planche de rayonnage : bois à veines tracées, chant avant éclairé. */
export function Shelf({ className = "" }: { className?: string }) {
  const r = rng(11);
  const veins = Array.from({ length: 7 }, (_, i) => {
    const y = 10 + i * 6 + r() * 3;
    let d = `M0 ${f1(y)}`;
    for (let x = 0; x <= 1600; x += 100) d += `Q${x + 50} ${f1(y + (r() - 0.5) * 6)} ${x + 100} ${f1(y + (r() - 0.5) * 3)}`;
    return d;
  });
  return (
    <svg className={`e-shelf ${className}`} viewBox="0 0 1600 64" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <rect width="1600" height="64" className="e-shelf__wood" />
      <rect width="1600" height="12" className="e-shelf__edge" />
      {veins.map((d, i) => <path key={i} d={d} className="e-shelf__vein" />)}
    </svg>
  );
}
