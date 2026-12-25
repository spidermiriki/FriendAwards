/**
 * The running order of the ceremony. Edit this file to change which recording
 * plays when: files live in public/audio/.
 */
export const SCRIPT = {
  /** Played one after the other right after the start. */
  opening: ["/audio/intro-debut.mp3", "/audio/intro-fin.mp3"],
  /** Played after the parade of voters, just before the first award. */
  beforeAwards: [] as string[],
  /** Played after the last award, before the final screen. */
  closing: [] as string[],
  // "commence-vote" and "fin-vote" are said on the voting site (src/components/SitePresenter.tsx).
  /** Length of the drumroll before each winner, in seconds. */
  drumrollSeconds: 3.2,
};

/**
 * Optional recordings, played only if the file exists:
 *  - public/audio/awards/<position>.mp3   when an award's title appears (position as in the admin, 1, 2, …)
 *  - public/audio/noms/<prénom>.mp3       right after that person wins (lower case, no accents: "homero.mp3")
 */
export const awardAudio = (position: number) => `/audio/awards/${position}.mp3`;

export const nameAudio = (name: string) =>
  `/audio/noms/${name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}.mp3`;
