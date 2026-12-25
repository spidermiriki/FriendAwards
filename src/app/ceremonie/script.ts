/**
 * The running order of the ceremony. Edit this file to change which recording
 * plays when: files live in public/audio/.
 */
export const SCRIPT = {
  /** Played one after the other right after the start. */
  opening: ["/audio/intro-debut.mp3", "/audio/intro-fin.mp3"],
  /** The dancing "FriendAwards 2026 -> 2027" interlude comes after this many opening recordings (0: none). */
  interludeAfter: 1,
  /** Played after the parade of voters, just before the first award. */
  beforeAwards: [] as string[],
  /** Played after the last award, before the final screen. */
  closing: [] as string[],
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

/**
 * Optional recordings, played only if the file exists:
 *  - public/audio/awards/<position>.mp3   when an award's title appears (position as in the admin, 1, 2, …)
 *  - public/audio/noms/<prénom>.mp3       the winner's name, said right after the drumroll with the
 *                                         victory sound (lower case, no accents: "homero.mp3")
 */
export const awardAudio = (position: number) => `/audio/awards/${position}.mp3`;

export const nameAudio = (name: string) =>
  `/audio/noms/${name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}.mp3`;
