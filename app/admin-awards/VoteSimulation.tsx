"use client";

import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { Member } from "../../data/members";
import type { Edition } from "../../lib/awards/types";
import type { Face } from "../../lib/face";
import type { FaceData } from "../awards/parts";
import { objectPosition } from "../../lib/member-extras";
import { rankAccents } from "../config/ranks";
import { simulationCategories } from "../../lib/awards/simulation";
import type { AdminState } from "./api";
import VoteDesk from "../awards/VoteDesk";
import FaceToggle from "../components/FaceToggle";
import "../awards/awards.css";

export default function VoteSimulation({
  e, state, members
}: {
  e: Edition;
  state: AdminState;
  members: Member[];
}) {
  const [category, setCategory] = useState(0);
  const [voter, setVoter] = useState(0);
  const [face, setFace] = useState<Face>("anime");
  const [reset, setReset] = useState(0);

  const categories = useMemo(
    () => simulationCategories(
      state.categories ?? [],
      state.nominees ?? []
    ),
    [state.categories, state.nominees]
  );

  const faces = useMemo(() => new Map<number, FaceData>(
    members.map(m => {
      const x = m.extras ?? {};
      return [m.id, {
        id: m.id,
        name: m.name,
        accent: x.card?.color ?? rankAccents[m.rank] ?? "#c9a84c",
        anime: m.animeChar || null,
        real: m.photo || null,
        animePos: objectPosition(x.animeFocus, "50% 18%"),
        realPos: objectPosition(x.photoFocus, "50% 22%"),
        animeZoom: 1,
        realZoom: 1
      }];
    })
  ), [members]);

  const visible = category
    ? categories.filter(c => c.id === category)
    : categories;

  return (
    <section className="aa-simulator">
      <header className="aa-sim-header">
        <div>
          <span className="aa-sim-label">MODE TEST — ADMIN</span>
          <h2>Simuler le vote {e.year}</h2>
          <p>Les réponses restent dans ce navigateur.
            Aucun vote réel, aucun changement de statut.</p>
        </div>
        <button className="am-btn"
          onClick={() => setReset(r => r + 1)}>
          Recommencer
        </button>
      </header>

      <div className="aa-sim-controls">
        <label className="am-field">
          <span>Catégorie à tester</span>
          <select className="am-input" value={category}
            onChange={ev => setCategory(Number(ev.target.value))}>
            <option value={0}>Toutes les catégories</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
        </label>

        <label className="am-field">
          <span>Simuler en tant que</span>
          <select className="am-input" value={voter}
            onChange={ev => setVoter(Number(ev.target.value))}>
            <option value={0}>Votant fictif</option>
            {members.map(m => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </label>

        <FaceToggle value={face} onChange={setFace} />
      </div>

      <p className="am-help">
        Les catégories honorifiques sont exclues.
        Changer de catégorie ou de votant réinitialise le test.
      </p>

      {visible.length ? (
        <div className="gk-page tone-dark aw-page"
          style={{ "--aw-acc": e.accent } as CSSProperties}>
          <VoteDesk
            key={`${e.id}-${category}-${voter}-${reset}`}
            edition={e.slug}
            categories={visible}
            faces={faces}
            face={face}
            simulation={{
              categories: state.categories ?? [],
              nominees: state.nominees ?? [],
              voterMemberId: voter || null
            }}
          />
        </div>
      ) : (
        <p className="am-alert am-alert--info">
          Aucune catégorie disponible dans cette édition.
        </p>
      )}
    </section>
  );
}
