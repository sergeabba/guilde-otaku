/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text */
// Carte de collection : la carte de mage de l'annuaire en version collector. La toile entière
// est la carte (le cadre de matière touche les bords) ; chaque format a sa propre mise en page :
// publication 4:5, story 9:16 (arche haute, distinctions détaillées), A4 (impression, traits de coupe).
import type { ExportBundle } from "../bundle";
import type { ExportFormat } from "../options";
import { FORMAT_SIZE } from "../options";
import { archFieldUri, circleUri, cornerUri, fieldUri, glyphUri, paper, rasterized, INK, GOLD, starUri } from "../visuals";
import { Abs, F, FILE, Lame, Logo, Pic, fitLogo, awardLine, mix, onAccent, splitName, type Page } from "./kit";
import { blockHeight, fitSize } from "../measure";

export async function carte(b: ExportBundle, format: ExportFormat, scale: number): Promise<Page[]> {
  const { w: W, h: H } = FORMAT_SIZE[format];
  const { m, mat, accent } = b;
  const story = format === "story", a4 = format === "a4";
  const fr = Math.round(W * 0.042);
  const pad = fr + 16;
  const ink = INK;
  const deep = mix(accent, "#000000", 0.45);

  // Mise en page de bas en haut : pied, logos, compétences, plaque du nom ; l'arche prend le reste.
  const ax = pad + (story ? 40 : 58), aw = W - 2 * ax;
  const ay = pad + (story ? 96 : 82);
  const R = aw / 2;
  const plateW = W - 2 * pad - 60;
  const { main: nameMain, sub } = splitName(m.name);
  const awards = m.awards;
  const nameSize = fitSize(nameMain, FILE.roman, { max: story ? 86 : a4 ? 80 : 72, min: 34, width: plateW, lines: 1, upper: true });
  const logosH = story ? 96 : 78;
  const footY = H - pad - 34;
  const logosY = footY - logosH - 14;
  const effSize = story ? 27 : a4 ? 25 : 22, titleSize = story ? 34 : a4 ? 30 : 28;
  const innerW = plateW - 8 - 48;
  const all = [
    m.special && { kind: "Coup spécial", name: m.special.name, effect: m.special.effect },
    m.bankai && { kind: "Bankai", name: m.bankai.nom, effect: m.bankai.effet },
    m.domaine && { kind: "Territoire", name: m.domaine.nom, effect: m.domaine.effet },
  ].filter((x): x is { kind: string; name: string; effect: string } => !!x);
  const entryH = (e: { effect: string }) => titleSize * 1.1 + (e.effect ? 8 + blockHeight(e.effect, FILE.serifItalic, effSize, innerW, 1.26) : 0);
  const plateH = (awards.length ? 30 : 4) + 18 + nameSize * 1.06 + (sub || m.alias ? (story ? 38 : 33) : 0) + (story ? 44 : 38);
  // Autant de compétences que la place le permet, l'arche gardant au moins 47 % de la hauteur.
  const skills: typeof all = [];
  let boxH = 0;
  for (const e of all.slice(0, story || a4 ? 3 : 2)) {
    const next = (boxH || 32) + entryH(e) + (boxH ? 18 : 0);
    if (logosY - 22 - next - 18 - plateH - 26 - ay < H * (story ? 0.47 : 0.45)) break;
    skills.push(e); boxH = next;
  }
  const boxY = logosY - 22 - boxH;
  const plateTop = (skills.length ? boxY - 18 : logosY - 30) - plateH;
  const ah = plateTop - 26 - ay;
  const archClip = (grow: number) => `inset(0 round ${R + grow}px ${R + grow}px ${Math.max(0, 6 + grow * 0.3)}px ${Math.max(0, 6 + grow * 0.3)}px)`;

  // Portrait principal : détourage qui déborde de l'arche par le haut, sinon portrait cadré par l'admin.
  const useCut = b.main === "anime" && b.hasCut;
  const cut = useCut ? await b.cut(aw * scale * 1.3) : null;
  const photo = useCut ? null : await b.photo(b.main, aw, ah, scale);
  const second = b.second ? await b.photo(b.second, 230, 230, scale) : null;
  const circle = circleUri(m.rank, m.id, "rgba(255,255,255,.62)", 1.4);
  const glyph = glyphUri(m.rank, accent);
  const paperImg = await paper(W - 2 * fr, H - 2 * fr, mat.paper, scale, { seed: m.id, fiber: 0.22 });
  const hach = await rasterized(fieldUri("hachures", W, H), W * scale, H * scale, true);
  const archImg = await rasterized(archFieldUri(aw, ah, { light: mix(accent, "#ffffff", 0.45), accent, deep, motif: mat.field, seed: m.id, rank: m.rank, circle, rot: (m.id * 37) % 360 }), aw * scale, ah * scale, true);

  const cardStroke = 5;
  const page = (
    <div style={{ display: "flex", position: "relative", width: W, height: H, background: "#111" }}>
      {/* Cadre de matière : métal brossé, reflet en diagonale. */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, display: "flex", borderRadius: a4 ? 0 : 34, backgroundImage: `linear-gradient(135deg, ${mat.fr1} 0%, ${mat.fr2} 30%, ${mat.fr1} 48%, ${mat.fr2} 72%, ${mat.fr1} 100%)` }} />
      <Pic img={hach} x={0} y={0} w={W} h={H} style={{ opacity: 0.35 }} />
      <Abs x={cardStroke} y={cardStroke} w={W - 2 * cardStroke} h={H - 2 * cardStroke} style={{ border: `3px solid ${ink}`, borderRadius: a4 ? 0 : 30 }} />

      {/* Panneau papier, double filet, liseré du grade. */}
      <Abs x={fr} y={fr} w={W - 2 * fr} h={H - 2 * fr} style={{ borderRadius: 20, overflow: "hidden", border: `3px solid ${ink}` }}>
        <img src={paperImg} width={W - 2 * fr} height={H - 2 * fr} style={{ position: "absolute", left: 0, top: 0 }} />
        <Abs x={10} y={10} w={W - 2 * fr - 26} h={H - 2 * fr - 26} style={{ border: `${mat.liner ? 5 : 2}px solid ${mat.liner ?? mat.fr2}`, borderRadius: 13 }} />
        <Abs x={20} y={20} w={W - 2 * fr - 46} h={H - 2 * fr - 46} style={{ border: `1.5px solid ${mat.fr2}`, borderRadius: 9 }} />
      </Abs>
      {/* Coins ciselés. */}
      {[[fr + 4, fr + 4, 0], [W - fr - 74, fr + 4, 90], [W - fr - 74, H - fr - 74, 180], [fr + 4, H - fr - 74, 270]].map(([x, y, r]) => (
        <Pic key={`${x}-${y}`} img={cornerUri(mat.fr1, mat.fr2)} x={x} y={y} w={70} h={70} style={{ transform: `rotate(${r}deg)` }} />
      ))}

      {/* Arche : liserés, champ du grade, motif, cercle magique. */}
      <Abs x={ax - 9} y={ay - 9} w={aw + 18} h={ah + 18} style={{ background: mat.fr2, clipPath: archClip(9) }} />
      <Abs x={ax - 6} y={ay - 6} w={aw + 12} h={ah + 12} style={{ background: mat.paper, clipPath: archClip(6) }} />
      <Abs x={ax - 3} y={ay - 3} w={aw + 6} h={ah + 6} style={{ background: ink, clipPath: archClip(3) }} />
      <Pic img={archImg} x={ax} y={ay} w={aw} h={ah} />
      {photo && <img src={photo.src} width={aw} height={ah} style={{ position: "absolute", left: ax, top: ay, width: aw, height: ah, clipPath: archClip(0), filter: m.rank === "Fantôme" ? "grayscale(40%)" : undefined }} />}
      {cut && (() => {
        // Le buste repose sur le bas de l'arche ; la tête peut dépasser du haut (cheveux hors cadre).
        const ch0 = ah * 1.06, r = cut.w / cut.h;
        let cw = ch0 * r, ch = ch0;
        if (cw > aw * 1.25) { cw = aw * 1.25; }
        if (cw < aw * 0.7) { cw = aw * 0.7; ch = cw / r; }
        const imgH = cw / r;
        const top = ay + ah - Math.min(ch, imgH);
        const left = ax + (aw - cw) / 2;
        const hiddenBottom = Math.max(0, imgH - (ay + ah - top));
        const side = Math.max(0, (cw - aw) / 2);
        return <img src={cut.src} width={cw} height={imgH} style={{ position: "absolute", left, top, width: cw, height: imgH, clipPath: `inset(0 ${side}px ${hiddenBottom}px ${side}px round ${aw / 2}px ${aw / 2}px 0 0)` }} />;
      })()}

      {/* Numéro gravé (haut gauche) et médaillon du grade (haut droite). */}
      <Abs x={pad - 6} y={pad - 8} style={{ alignItems: "center", padding: "6px 16px 4px", borderRadius: "10px 3px 16px 3px", border: `3px solid ${ink}`, backgroundImage: `linear-gradient(135deg, ${mat.fr1}, ${mat.fr2})`, boxShadow: `4px 4px 0 ${ink}` }}>
        <span style={{ fontFamily: F.impact, fontSize: story ? 50 : 44, color: ink, lineHeight: 1 }}>{b.roman}</span>
      </Abs>
      <Abs x={W - pad - 96} y={pad - 14} w={104} h={104} style={{ borderRadius: 52, background: ink, border: `4px solid ${mat.fr1}`, boxShadow: `0 0 0 3px ${ink}, 4px 5px 0 3px ${ink}`, alignItems: "center", justifyContent: "center" }}>
        {glyph && <img src={glyph} width={72} height={72} />}
      </Abs>

      {/* Statistiques : colonne de gemmes sur le bord gauche de l'arche. */}
      {m.stats && (["force", "vitesse", "technique"] as const).map((k, i) => {
        const gy = ay + ah * (story ? 0.5 : 0.44) + i * (story ? 118 : 100);
        const v = m.stats![k];
        return (
          <Abs key={k} x={ax - 44} y={gy} w={92} h={92} style={{ alignItems: "center", justifyContent: "center" }}>
            <div style={{ position: "absolute", left: 10, top: 10, width: 72, height: 72, background: ink, transform: "rotate(45deg)", border: `4px solid ${mat.fr1}`, boxShadow: `4px 4px 0 ${ink}` }} />
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", position: "relative" }}>
              <span style={{ fontFamily: F.impact, fontSize: 34, lineHeight: 1, color: "#fff" }}>{v}</span>
              <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: 12, letterSpacing: 1.5, color: accent, marginTop: 1 }}>{k === "force" ? "FOR" : k === "vitesse" ? "VIT" : "TEC"}</span>
            </div>
          </Abs>
        );
      })}

      {/* Second portrait (Les deux) : médaillon cerclé sur le bord droit de l'arche. */}
      {second && (
        <Abs x={ax + aw - 170} y={ay + ah - 250} w={236} h={236} style={{ borderRadius: 118, background: mat.fr2, border: `4px solid ${ink}`, alignItems: "center", justifyContent: "center", boxShadow: `5px 6px 0 ${ink}` }}>
          <img src={second.src} width={214} height={214} style={{ width: 214, height: 214, borderRadius: 107, border: `4px solid ${mat.paper}` }} />
          <div style={{ position: "absolute", left: 60, bottom: -18, display: "flex" }}><Lame size={22} bg={ink}>{b.second === "real" ? "Réel" : "Anime"}</Lame></div>
        </Abs>
      )}

      {/* Distinctions : ruban d'or posé sur le bas de l'arche. */}
      {awards.length > 0 && (
        <Abs x={0} y={ay + ah - 24} w={W} style={{ justifyContent: "center" }}>
          <div style={{ display: "flex", alignItems: "center", padding: "8px 26px 7px", background: GOLD, border: `3px solid ${ink}`, boxShadow: `4px 4px 0 ${ink}`, maxWidth: W - 2 * pad - 120 }}>
            <img src={starUri(ink)} width={24} height={24} style={{ marginRight: 10 }} />
            <span style={{ fontFamily: F.ui, fontWeight: 900, fontStyle: "italic", fontSize: story ? 28 : 24, color: ink, textTransform: "uppercase", letterSpacing: 0.6 }}>{awardLine(awards[0])}</span>
            {awards.length > 1 && <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: story ? 24 : 20, color: ink, marginLeft: 12, padding: "1px 8px", border: `2px solid ${ink}` }}>+{awards.length - 1}</span>}
          </div>
        </Abs>
      )}

      {/* Plaque : nom gravé, surnom, grade et rōmaji. */}
      <Abs x={pad + 30} y={plateTop + (awards.length ? 30 : 4)} w={W - 2 * pad - 60} style={{ flexDirection: "column", alignItems: "center" }}>
        <div style={{ display: "flex", width: "62%", height: 6, borderTop: `1.5px solid ${mat.fr2}`, borderBottom: `1.5px solid ${mat.fr2}`, marginBottom: 12 }} />
        <span style={{ fontFamily: F.roman, fontWeight: 700, fontSize: nameSize, lineHeight: 1.04, color: ink, textTransform: "uppercase", letterSpacing: nameSize * 0.02, textAlign: "center" }}>{nameMain}</span>
        {(sub || m.alias) && <span style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: story ? 30 : 26, color: "#4c443b", marginTop: 4 }}>{`« ${sub ?? m.alias} »`}</span>}
        <div style={{ display: "flex", alignItems: "center", marginTop: 8 }}>
          <span style={{ fontFamily: F.ui, fontWeight: 900, fontSize: story ? 26 : 22, letterSpacing: 4, color: mix(accent, "#000000", 0.32), textTransform: "uppercase" }}>{m.rank}</span>
          {m.romaji && <span style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: story ? 26 : 22, color: "#5a5248", marginLeft: 10 }}>{`· ${m.romaji}`}</span>}
        </div>
      </Abs>

      {/* Zone de texte : compétences (coup spécial, bankai, territoire), comme sur une carte à jouer. */}
      {skills.length > 0 && (
        <Abs x={pad + 30} y={boxY} w={plateW} h={boxH} style={{ flexDirection: "column", border: `2.5px solid ${ink}`, background: "rgba(255,252,244,.72)", padding: "16px 24px 14px", borderRadius: 4 }}>
          {skills.map((e, i) => (
            <div key={e.kind} style={{ display: "flex", flexDirection: "column", marginTop: i ? 18 : 0 }}>
              <div style={{ display: "flex", alignItems: "center" }}>
                <Lame size={story ? 20 : 17} bg={i === 0 ? accent : ink} color={i === 0 ? onAccent(accent) : "#fff"}>{e.kind}</Lame>
                <span style={{ fontFamily: F.ui, fontWeight: 900, fontStyle: "italic", fontSize: titleSize, lineHeight: 1, color: ink, marginLeft: 14, textTransform: "uppercase" }}>{e.name}</span>
              </div>
              {e.effect && <span style={{ fontFamily: F.serif, fontStyle: "italic", fontSize: effSize, lineHeight: 1.26, color: "#2c2620", marginTop: 8 }}>{e.effect}</span>}
            </div>
          ))}
        </Abs>
      )}

      {/* Logos : œuvre d'origine (cartouche d'encre) et anime du grade. */}
      {b.origin && (() => {
        const fit = fitLogo(b.origin.logo, (W - 2 * pad - 60) * 0.58 - 140, logosH - 16);
        const pw = 112 + fit.w + 24;
        return (
          <Abs x={pad + 30} y={logosY} w={pw} h={logosH} style={{ background: ink, borderRadius: 3 }}>
            <Abs x={18} y={0} w={78} h={logosH} style={{ alignItems: "center", fontFamily: F.ui, fontWeight: 900, fontSize: 13, letterSpacing: 2, color: GOLD, lineHeight: 1.15, textTransform: "uppercase" }}>Personnage tiré de</Abs>
            <Logo img={b.origin.logo} x={112} y={8} maxW={fit.w} maxH={logosH - 16} />
          </Abs>
        );
      })()}
      {b.rankLogo && (() => {
        const rw = (W - 2 * pad - 60) * 0.36, lw = rw - 84;
        return (
          <Abs x={W - pad - 30 - rw} y={logosY} w={rw} h={logosH}>
            <Abs x={0} y={0} w={74} h={logosH} style={{ alignItems: "center", justifyContent: "flex-end", textAlign: "right", fontFamily: F.ui, fontWeight: 900, fontSize: 13, letterSpacing: 2, color: "#5a5248", lineHeight: 1.15, textTransform: "uppercase" }}>Anime du grade</Abs>
            <Logo img={b.rankLogo} x={84} y={6} maxW={lw} maxH={logosH - 12} align="right" />
          </Abs>
        );
      })()}

      {/* Pied gravé : signature et matière. */}
      <Abs x={pad + 30} y={footY} w={W - 2 * pad - 60} style={{ justifyContent: "space-between", alignItems: "center", fontFamily: F.ui, fontWeight: 700, fontSize: 17, letterSpacing: 3, color: "#5a5248", textTransform: "uppercase" }}>
        <span>{`Guilde Otaku · N°${b.no}`}</span>
        <span>{[m.birthday, m.country].filter(Boolean).join(" · ")}</span>
        <span>{mat.label}</span>
      </Abs>
    </div>
  );

  if (!a4) return [{ node: page }];
  return [{ node: page }];
}
