"use client";
// Distinctions historiques (Hall of Fame) vues depuis l'administration des Awards.
// Lecture seule ici : la source reste le palmarès de chaque fiche (extras.awards), modifiable
// dans Membres > fiche > Palmarès. Chaque distinction mène directement à la fiche concernée.
// Rien n'est déduit ni inventé : mêmes règles que la page publique (lib/awards/hall.ts).
import { useEffect, useMemo, useState } from "react";
import { primeArchiveClient } from "../../lib/awards/archive-client";
import { ExternalLink, Pencil } from "lucide-react";
import { hallOfFame, hallYears } from "../../lib/awards/hall";
import { memberAwards } from "../../lib/member-extras";
import type { Member } from "../../data/members";
import { ListToolbar, norm } from "../admin-ui/ui";

const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export function HallPanel({ members }: { members: Member[] }) {
  const [query, setQuery] = useState("");
  const [archiveTick, setArchiveTick] = useState(0);
  useEffect(() => { primeArchiveClient().then(() => setArchiveTick(1)); }, []);
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const entries = useMemo(() => hallOfFame(members.map((m) => ({
    id: m.id, name: m.name, first: first(m.name), alias: m.extras?.displayNameRomaji ?? null, awards: memberAwards(m),
  }))), [members, archiveTick]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = norm(query);
  const shown = q ? entries.filter((e) => norm(`${e.title} ${e.year ?? ""} ${e.memberIds.map((id) => byId.get(id)?.name ?? "").join(" ")}`).includes(q)) : entries;
  const years = hallYears(shown);
  const undated = entries.filter((e) => e.year === null).length;
  const guessed = entries.filter((e) => e.yearFrom === "intitule").length;

  return (
    <div className="aa-hall">
      <section className="am-panel">
        <h2>Distinctions historiques</h2>
        <p className="am-intro">
          {`${entries.length} distinction${entries.length > 1 ? "s inscrites" : " inscrite"} sur les fiches. `}
          Elles alimentent le Hall of Fame public et les fiches des membres. Pour en ajouter, corriger une année ou associer
          plusieurs membres, ouvre la fiche concernée (section Palmarès). Les lauréats d&apos;une future édition y sont ajoutés
          par le propriétaire depuis l&apos;onglet Résultats, jamais automatiquement.
        </p>
        <div className="aa-hall-facts">
          <span><b>{years.filter((y) => y !== null).length}</b> année{years.filter((y) => y !== null).length > 1 ? "s" : ""}</span>
          <span><b>{guessed}</b> année{guessed > 1 ? "s" : ""} lue{guessed > 1 ? "s" : ""} dans l&apos;intitulé</span>
          <span><b>{undated}</b> non datée{undated > 1 ? "s" : ""}</span>
          <a className="am-btn" href="/awards#hall" target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" /> Voir le Hall of Fame public</a>
        </div>
        <ListToolbar query={query} onQuery={setQuery} placeholder="Chercher une distinction, une année, un membre" count={shown.length} total={entries.length} />
      </section>
      {years.map((y) => (
        <section key={y ?? "hs"} className="am-panel aa-hall-year">
          <h2>{y ?? "Non datées"}</h2>
          <ul className="aa-hall-list">
            {shown.filter((e) => e.year === y).map((e) => (
              <li key={e.key} className="aa-hall-item">
                <div className="aa-hall-title">
                  <strong>{e.title}</strong>
                  {e.yearFrom === "intitule" && <span className="aa-hall-tag">année lue dans l&apos;intitulé</span>}
                  {e.collective && <span className="aa-hall-tag">collective</span>}
                  {e.description && <p>{e.description}</p>}
                </div>
                <div className="aa-hall-members">
                  {e.memberIds.map((id) => {
                    const m = byId.get(id);
                    return m ? (
                      <a key={id} className="am-btn" href={`/admin-membres?membre=${id}`} aria-label={`Modifier le palmarès de ${m.name}`}>
                        <Pencil size={14} aria-hidden="true" /> {m.name}
                      </a>
                    ) : null;
                  })}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!entries.length && <p className="am-intro">Aucune distinction inscrite pour l&apos;instant.</p>}
    </div>
  );
}
