/**
 * The running order of the ceremony. Edit this file to change which recording
 * plays when: files live in public/audio/.
 */
export const SCRIPT = {
  /** Played one after the other right after the start. */
  opening: ["/audio/intro-debut.mp3", "/audio/intro-fin.mp3"],
  /** The dancing "FriendAwards 2026 -> 2027" interlude comes after this many opening recordings (0: none). */
  interludeAfter: 1,
  /** Said before the candidates are presented one by one (after the voters' thanks). */
  paradeIntro: "/audio/presentations.mp3",
  /** Dance moves other than the usual ones, by first name. */
  specialMoves: { Diego: "twerk" } as Record<string, "twerk">,
  /** Played after the presentation of the candidates, just before the first award. */
  beforeAwards: ["/audio/avant-awards.mp3"] as string[],
  /** Played after the last award, before the final screen ("bonne année" + end of the show). */
  closing: ["/audio/fin-ceremonie.mp3"],
  // "commence-vote" and "fin-vote" are said on the voting site (src/components/SitePresenter.tsx).
  /** Said while the voters appear on screen ("merci à ceux qui ont voté"). */
  thanksVoters: "/audio/remercier-vote.mp3",
  /** Said before each drumroll: "et celui qui remporte cet award est nul autre que…". */
  revealLine: "/audio/gagnant.mp3",
  /** Length of the drumroll before each winner, in seconds. */
  drumrollSeconds: 3.2,
  /** Background music, looped from the curtain to the end. */
  music: "/audio/theme-ceremonie.ogg",
  /** Music volume (0 to 1): normally, under the voice and drumroll, at the finale. */
  musicVolume: { normal: 0.35, underVoice: 0.08, finale: 0.55 },
};

/** Lower case, no accents, words joined by "-": "Le maître d'hôtel" -> "le-maitre-d-hotel". */
const slug = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Recording said when an award's title appears, by award title (as typed in the
 * admin; case and accents do not matter). Files in public/audio/awards/.
 * Linked by title, not position, so reordering the awards keeps the right voice.
 */
const AWARD_AUDIO: Record<string, string> = {
  "Le plus gros alcoolo": "alcoolo",
  "Le plus gros baiseur": "baiseur",
  "La tana": "tana",
  "Le plus beau mexicain": "mexicain",
  "Le maître d'hôtel": "maitre-d-hotel",
  "Le pire joueur de LoL": "lol",
  "Le plus drôle": "plus-drole",
  "Le plus gros fdp (de droite)": "fdp",
  "Le plus gros lâcheur": "lacheur",
  "Le plus gros miskine": "miskine",
  "Le mec toujours en retard": "retard",
  "Le plus intelligent": "intelligent",
  "Le plus cultivé": "cultive",
  "Le plus de dates sans relation sérieuse": "dates-sans-serieux",
  "L'award dépressif": "depressif",
  "L'award Nathan": "nathan",
  "Le plus gros fumeur de puff": "puff",
  "Le meilleur sportif": "sportif",
  "Le meilleur à l'unif": "unif",
  "Le plus con": "plus-con",
  "La plus belle meuf": "belle-meuf",
  "Les goûts mec/meuf les plus catastrophiques": "gouts-catastrophiques",
  "Le plus gros red flag": "red-flag",
  "Le plus gros gratteur": "gratteur",
  "L'award asexuel": "asexuel",
  "Le mieux sapé": "sape",
  "Le plus gros random": "random",
  "Le plus de caca": "caca",
};
const AWARD_AUDIO_BY_SLUG = new Map(Object.entries(AWARD_AUDIO).map(([title, file]) => [slug(title), file]));

export const awardAudio = (title: string) => {
  const file = AWARD_AUDIO_BY_SLUG.get(slug(title));
  return file ? `/audio/awards/${file}.mp3` : null;
};

/**
 * The winner's name, said right after the drumroll with the victory sound, played
 * only if the file exists: public/audio/noms/<prénom>.mp3 (lower case, no accents: "homero.mp3").
 */
export const nameAudio = (name: string) => `/audio/noms/${slug(name)}.mp3`;
