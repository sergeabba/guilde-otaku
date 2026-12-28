
"use client";

import { useEffect, useState } from "react";
import { api } from "./api";

type Row = {
  key: string;
  label: string;
  votes: number;
  pct: number | null;
  points?: number | null;
};

type LiveData = {
  edition: { id: number };
  participation?: { ballots?: number; voted?: number };
  categories: {
    category: { id: number; title: string; kind?: string };
    tally: { rows: Row[] };
  }[];
};

function LiveOwnerResultsOptimisedContent(
  { editionId }: { editionId: number }
) {
  const [data, setData] = useState<LiveData | null>(null);
  const [updated, setUpdated] = useState("");

  useEffect(() => {
    let stopped = false;
    let running = false;

    async function refresh() {
      if (running || stopped) return;
      running = true;

      try {
        const raw = await api<Record<string, unknown>>(
          `/api/admin/awards/owner?edition=${editionId}&editionId=${editionId}`
        );

        if (stopped) return;

        if (raw.unlocked === false || raw.authorized === false) {
          setData(null);
          return;
        }

        const found = [
          raw, raw.result, raw.data, raw.results, raw.state
        ].find(item => {
          if (!item || typeof item !== "object") return false;
          const d = item as Partial<LiveData>;

          return d.edition?.id === editionId &&
            Array.isArray(d.categories) &&
            d.categories.every(c =>
              Array.isArray(c.tally?.rows)
            );
        }) as LiveData | undefined;

        setData(found ?? null);

        if (found)
          setUpdated(new Date().toLocaleTimeString("fr-FR"));

      } catch {
        if (!stopped) setData(null);
      } finally {
        running = false;
      }
    }

    void refresh();

    const timer = window.setInterval(() => { if (document.visibilityState !== "hidden") { void (() => {
      void refresh();
    })(); } }, 60000);

    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [editionId]);

  if (!data) return null;

  return (
    <section className="am-panel" style={{ marginBottom: 20 }}>
      <h2>Résultats privés en direct</h2>

      <p className="am-help">
        Décompte provisoire. Mise à jour : {updated}.
        Actualisation automatique toutes les 60 secondes.
      </p>

      <p>
        <strong>{data.participation?.ballots ?? 0}</strong>
        {" "}bulletins enregistrés
      </p>

      {data.categories.map(({ category, tally }) => (
        <details key={category.id} style={{ margin: "14px 0" }}>
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>
            {category.title}
          </summary>

          {!tally.rows.length && (
            <p className="am-help">Aucun vote exprimé.</p>
          )}

          {tally.rows.map((row, index) => (
            <div key={row.key} style={{
              padding: 12,
              margin: "8px 0",
              border: "1px solid #8885",
              borderLeft: "4px solid " +
                (["#e8bb55", "#b7c4d1", "#b77b45"][index]
                 ?? "transparent"),
              borderRadius: 6
            }}>
              <strong>
                {["🥇", "🥈", "🥉"][index] ?? `${index + 1}.`}
                {" "}{row.label}
              </strong>

              <p>
                {row.votes} voix
                {typeof row.pct === "number"
                  ? ` · ${row.pct}%` : ""}
                {category.kind === "ranked" &&
                  typeof row.points === "number"
                  ? ` · ${row.points} points` : ""}
              </p>

              {typeof row.pct === "number" && (
                <progress
                  value={Math.min(100, Math.max(0, row.pct))}
                  max={100}
                  style={{ width: "100%" }}
                />
              )}
            </div>
          ))}
        </details>
      ))}
    </section>
  );
}


export default function LiveOwnerResults(
  props: Parameters<typeof LiveOwnerResultsOptimisedContent>[0]
) {
  const [active, setActive] = useState(false);

  if (!active) {
    return (
      <section className="am-panel" style={{ marginBottom: 16 }}>
        <h2>Résultats privés en direct</h2>
        <p className="am-help">
          Actualisation à la demande pour économiser les ressources.
          Les votes continuent normalement.
        </p>
        <button
          type="button"
          className="am-btn am-btn--gold"
          onClick={() => setActive(true)}
        >
          Activer le suivi en direct
        </button>
      </section>
    );
  }

  return (
    <>
      <div style={{ marginBottom: 12 }}>
        <button
          type="button"
          className="am-btn"
          onClick={() => setActive(false)}
        >
          Mettre en pause le suivi
        </button>
      </div>
      <LiveOwnerResultsOptimisedContent {...props} />
    </>
  );
}
