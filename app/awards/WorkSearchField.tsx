"use client";
/* eslint-disable @next/next/no-img-element */
// Recherche dynamique Anime/Manga pour le votant (catégories culturelles).
// Debounce 400 ms, annulation des requêtes obsolètes, cache client et saisie manuelle de secours.
import { useEffect, useRef, useState } from "react";
import { BookOpen, Film, Pencil, Search, X } from "lucide-react";
import type { WorkVote } from "../../lib/awards/types";
import type { VoterWorkResult } from "../../lib/awards/works-search";

const clientCache = new Map<string, VoterWorkResult[]>();

function toWorkVote(w: VoterWorkResult): WorkVote {
  return {
    canonicalKey: w.canonicalKey,
    provider: w.provider,
    externalId: w.externalId,
    crossIds: w.crossIds,
    kind: w.kind,
    title: w.title,
    altTitles: w.altTitles,
    coverUrl: w.coverUrl,
    year: w.year,
  };
}

export default function WorkSearchField({
  kind,
  selected,
  onSelect,
  onClear,
  simulation = false,
}: {
  simulation?: boolean;
  kind: "ANIME" | "MANGA";
  selected: WorkVote | null;
  onSelect: (w: WorkVote) => void;
  onClear: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<VoterWorkResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualYear, setManualYear] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      abortRef.current?.abort();
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    const cacheKey = `${simulation}:${kind}:${q.toLowerCase()}`;
    const cached = clientCache.get(cacheKey);
    if (cached) {
      setResults(cached);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      fetch(`${simulation ? "/api/admin/awards/works" : "/api/awards/works"}?q=${encodeURIComponent(q)}&kind=${kind}`, {
        signal: ctrl.signal,
        cache: "no-store",
      })
        .then(async (res) => {
          const j = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(j.error || "Recherche indisponible.");
          return (j.results ?? []) as VoterWorkResult[];
        })
        .then((list) => {
          clientCache.set(cacheKey, list);
          if (clientCache.size > 150) clientCache.delete(clientCache.keys().next().value!);
          setResults(list);
          setLoading(false);
        })
        .catch((err: unknown) => {
          if ((err as Error)?.name === "AbortError") return;
          setResults([]);
          setLoading(false);
          setError(err instanceof Error ? err.message : "Catalogue momentanément indisponible.");
        });
    }, 400);

    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query, kind, simulation]);

  const pick = (w: VoterWorkResult) => {
    onSelect(toWorkVote(w));
    setQuery("");
    setResults([]);
    setManualOpen(false);
  };

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    const t = manualTitle.trim();
    if (!t) return;
    const y = Number(manualYear);
    onSelect({
      canonicalKey: `manual:${t.toLowerCase()}`,
      provider: "manual",
      externalId: t.toLowerCase().slice(0, 80),
      kind,
      title: t.slice(0, 140),
      year: Number.isInteger(y) && y >= 1900 && y <= 2100 ? y : null,
      manual: true,
    });
    setManualTitle("");
    setManualYear("");
    setManualOpen(false);
  };

  const label = kind === "ANIME" ? "anime" : "manga";

  return (
    <div className="aw-ws">
      {selected ? (
        <div className="aw-ws-card" role="status">
          <div className="aw-ws-cover">
            {selected.coverUrl ? (
              <img src={selected.coverUrl} alt="" loading="lazy" />
            ) : (
              <span className="aw-ws-ph" aria-hidden="true">
                {kind === "ANIME" ? <Film size={22} /> : <BookOpen size={22} />}
              </span>
            )}
          </div>
          <div className="aw-ws-info">
            <span className="aw-ws-badge">
              {selected.manual ? "Saisie manuelle" : kind === "ANIME" ? "Anime sélectionné" : "Manga sélectionné"}
              {selected.year ? ` · ${selected.year}` : ""}
            </span>
            <b>{selected.title}</b>
            {selected.altTitles?.[0] && <small>{selected.altTitles[0]}</small>}
          </div>
          <div className="aw-ws-actions">
            <button type="button" className="aw-btn aw-btn-ghost" onClick={onClear} aria-label={`Retirer ${selected.title}`}>
              <X size={16} aria-hidden="true" /> Changer
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="aw-ws-input-wrap">
            <Search size={18} aria-hidden="true" className="aw-ws-ico" />
            <input
              type="search"
              className="aw-ws-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Rechercher un ${label} (ex. One Piece, Shingeki no Kyojin, Frieren…)`}
              aria-label={`Rechercher un ${label}`}
              autoComplete="off"
              spellCheck={false}
            />
            {loading && <span className="aw-ws-spin" aria-live="polite">Recherche…</span>}
          </div>

          {error && (
            <p className="aw-error" role="alert">
              {error}{" "}
              <button type="button" className="aw-link" onClick={() => { setManualOpen(true); setManualTitle(query.trim()); }}>
                Saisir manuellement
              </button>
            </p>
          )}

          {results.length > 0 && (
            <ul className="aw-ws-list" role="listbox" aria-label={`Suggestions de ${label}`}>
              {results.map((w) => (
                <li key={`${w.provider}:${w.externalId}`}>
                  <button type="button" className="aw-ws-item" onClick={() => pick(w)}>
                    <span className="aw-ws-thumb">
                      {w.coverUrl ? <img src={w.coverUrl} alt="" loading="lazy" /> : <span className="aw-ws-ph" />}
                    </span>
                    <span className="aw-ws-meta">
                      <b>{w.title}</b>
                      {w.altTitle && <span className="aw-ws-alt">{w.altTitle}</span>}
                      <small>{w.format}{w.year ? ` · ${w.year}` : ""}</small>
                    </span>
                    <span className="aw-ws-pick">Choisir</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!loading && !error && query.trim().length >= 2 && results.length === 0 && (
            <p className="aw-small">
              Aucun {label} trouvé pour « {query.trim()} ».{" "}
              <button type="button" className="aw-link" onClick={() => { setManualOpen(true); setManualTitle(query.trim()); }}>
                Saisir manuellement
              </button>
            </p>
          )}

          <div className="aw-ws-manual-bar">
            {!manualOpen ? (
              <button type="button" className="aw-link" onClick={() => setManualOpen(true)}>
                <Pencil size={14} aria-hidden="true" /> Œuvre introuvable ? Saisie manuelle
              </button>
            ) : (
              <form className="aw-ws-manual" onSubmit={submitManual}>
                <label className="aw-field">
                  <span>Titre exact de l&apos;{label}</span>
                  <input value={manualTitle} onChange={(e) => setManualTitle(e.target.value)} maxLength={140} required placeholder={`Nom officiel du ${label}`} />
                </label>
                <label className="aw-field">
                  <span>Année (facultatif)</span>
                  <input type="number" min={1950} max={2030} value={manualYear} onChange={(e) => setManualYear(e.target.value)} placeholder="2026" />
                </label>
                <div className="aw-ws-manual-btns">
                  <button type="submit" className="aw-btn">Valider ce titre</button>
                  <button type="button" className="aw-btn aw-btn-ghost" onClick={() => setManualOpen(false)}>Annuler</button>
                </div>
              </form>
            )}
          </div>
        </>
      )}
    </div>
  );
}
