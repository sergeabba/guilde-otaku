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
] as const;const YEARS = [
  2009, 2006, 1999, 2011, 1989,
  2007, 2011, 2012, 2010, 2007,
  2014, 2018, 2017, 2014, 2008,
  2019, 2016, 2021, 2011, 2014,
] as const;

export type DiscoveryGenerique = {
  series: string;
  label: string;
  artist: string;
  kind: "OP" | "ED";
  year: number;
  key: string;
};

export const DISCOVERY_GENERIQUES: DiscoveryGenerique[] =
  COLLECTIONS.flatMap(([series, op, opArtist, ed, edArtist], i) => [
    {
      series,
      label: op,
      artist: opArtist,
      year: YEARS[i],
      kind: "OP",
      key: `discovery-${i}-op`,
    },
    {
      series,
      label: ed,
      artist: edArtist,
      year: YEARS[i],
      kind: "ED",
      key: `discovery-${i}-ed`,
    },
  ]);

export function discoveryMusicUrl(g: DiscoveryGenerique) {
  return `https://music.youtube.com/search?q=${encodeURIComponent(
    `${g.label} ${g.artist} ${g.series}`
  )}`;
}
