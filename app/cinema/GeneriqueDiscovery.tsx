"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Music2 } from "lucide-react";

const COLLECTIONS = [
  ["Fullmetal Alchemist: Brotherhood", "Again", "YUI", "Uso", "SID"],
  ["Death Note", "The WORLD", "Nightmare", "Alumina", "Nightmare"],
  ["One Piece", "We Are!", "Hiroshi Kitadani", "Memories", "Maki Otsuki"],
  ["Hunter x Hunter", "Departure!", "Masatoshi Ono", "Just Awake", "Fear, and Loathing in Las Vegas"],
  ["Dragon Ball Z", "Cha-La Head-Cha-La", "Hironobu Kageyama", "Detekoi Tobikiri Zenkai Power!", "MANNA"],
  ["Gurren Lagann", "Sorairo Days", "Shoko Nakagawa", "Underground", "High Voltage"],
  ["Steins;Gate", "Hacking to the Gate", "Kanako Ito", "Tokitsukasadoru Juuni no Meiyaku", "Yui Sakakibara"],
  ["Psycho-Pass", "Abnormalize", "Ling tosite sigure", "Namae no Nai Kaibutsu", "EGOIST"],
  ["Angel Beats!", "My Soul, Your Beats!", "Lia", "Brave Song", "Aoi Tada"],
  ["Clannad", "Megumeru", "Eufonius", "Dango Daikazoku", "Chata"],
  ["Your Lie in April", "Hikaru Nara", "Goose house", "Kirameki", "wacci"],
  ["Violet Evergarden", "Sincerely", "TRUE", "Michishirube", "Minori Chihara"],
  ["Made in Abyss", "Deep in Abyss", "Miyu Tomita & Mariya Ise", "Tabiji no Hate", "Tomita, Ise & Izawa"],
  ["Noragami", "Goya no Machiawase", "Hello Sleepwalkers", "Heart Realize", "Tia"],
  ["Soul Eater", "Resonance", "T.M.Revolution", "I Wanna Be", "STANCE PUNKS"],
  ["Fire Force", "Inferno", "Mrs. GREEN APPLE", "veil", "Keina Suda"],
  ["Bungo Stray Dogs", "Trash Candy", "GRANRODEO", "Namae wo Yobu yo", "Luck Life"],
  ["86", "3-pun 29-byo", "hitorie", "Avid", "SawanoHiroyuki[nZk]:mizuki"],
  ["Anohana", "Aoi Shiori", "Galileo Galilei", "Secret Base", "Kayano, Tomatsu & Hayami"],
  ["The Seven Deadly Sins", "Netsujo no Spectrum", "Ikimonogakari", "7-seven-", "FLOW x GRANRODEO"],
] as const;

const tracks = COLLECTIONS.flatMap(([anime, op, opArtist, ed, edArtist]) => [
  { anime, title: op, artist: opArtist, kind: "OP" },
  { anime, title: ed, artist: edArtist, kind: "ED" },
]);

export default function GeneriqueDiscovery() {
  const [kind, setKind] = useState("ED");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(8);

  const filtered = useMemo(() => tracks.filter(t =>
    (kind === "ALL" || t.kind === kind) &&
    `${t.anime} ${t.title} ${t.artist}`.toLowerCase().includes(query.toLowerCase().trim())
  ), [kind, query]);

  return (
    <div className="gk-wrap cin-discovery">
      <div className="cin-discovery-heading">
        <Music2 size={28} aria-hidden="true" />
        <h3 className="gk-display">Encore plus de génériques.</h3>
      </div>
      <p>Explore 40 références supplémentaires sur YouTube Music.</p>

      <label className="cin-search-label">
        Anime, titre ou artiste
        <input
          className="cin-music-search"
          type="search"
          placeholder="Rechercher..."
          value={query}
          onChange={e => { setQuery(e.target.value); setLimit(8); }}
        />
      </label>

      <div className="cin-discovery-filters" role="group" aria-label="Type de générique">
        {[
          ["ALL", "Tous"],
          ["OP", "Openings"],
          ["ED", "Endings"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={kind === id}
            onClick={() => { setKind(id); setLimit(8); }}
          >{label}</button>
        ))}
      </div>

      <p className="cin-op-count" role="status">{filtered.length} titres</p>

      <div className="cin-discovery-grid">
        {filtered.slice(0, limit).map(t => (
          <a
            key={`${t.anime}-${t.kind}`}
            className="cin-track"
            href={`https://music.youtube.com/search?q=${encodeURIComponent(`${t.title} ${t.artist} ${t.anime}`)}`}
            rel="noopener noreferrer"
            target="_blank"
            aria-label={`Rechercher ${t.title} par ${t.artist} sur YouTube Music`}
          >
            <span className={`cin-track-type ${t.kind === "ED" ? "is-ed" : ""}`}>{t.kind}</span>
            <span className="cin-track-info">
              <strong>{t.title}</strong>
              <small>{t.anime}</small>
              <small>{t.artist}</small>
            </span>
            <ExternalLink size={18} aria-hidden="true" />
          </a>
        ))}
      </div>

      {limit < filtered.length && (
        <button className="cin-load-more" type="button" onClick={() => setLimit(v => v + 8)}>
          Découvrir plus de titres
        </button>
      )}
    </div>
  );
}
