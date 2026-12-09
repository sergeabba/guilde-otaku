"use client";
// Coquille des prototypes : barre de prototype discrète (direction, écran) puis la direction.
import type { NCData } from "./data";
import { DIRS, SCREENS, protoHref, type Dir, type Face, type Screen } from "./parts";
import A from "./A";
import B from "./B";
import C from "./C";
import D from "./D";
import "./a.css";
import "./b.css";
import "./c.css";
import "./d.css";

export interface DirProps { data: NCData; screen: Screen; selId: number; face: Face; dir: Dir }

export default function Nakama({ data, dir, screen, selId, face, bare }: DirProps & { bare: boolean }) {
  const View = { a: A, b: B, c: C, d: D }[dir];
  return (
    <div className="nc-root">
      {!bare && (
        <nav className="nc-proto" aria-label="Prototype">
          <span className="nc-proto__k">Prototype</span>
          <div className="nc-proto__row">
            {DIRS.map((d) => <a key={d.id} href={protoHref({ d: d.id, s: screen, m: selId, face })} aria-current={d.id === dir ? "page" : undefined}><b>{d.id.toUpperCase()}</b> {d.label}</a>)}
          </div>
          <div className="nc-proto__row">
            {SCREENS.map((s) => <a key={s.id} href={protoHref({ d: dir, s: s.id, m: selId, face })} aria-current={s.id === screen ? "page" : undefined}>{s.label}</a>)}
          </div>
        </nav>
      )}
      <View data={data} dir={dir} screen={screen} selId={selId} face={face} />
    </div>
  );
}
