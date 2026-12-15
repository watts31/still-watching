/**
 * CHRONO COLLECTIONS (Premium): franchises in story order, picked and checked by us.
 * Each step is a title (movie for now; episodes later). Notes stay spoiler-free:
 * they say where something sits, never why.
 */
export interface ChronoStep {
  /** Title id in the app ("movie-9799"). TMDB ids checked against themoviedb.org. */
  id: string;
  /** Used only until the real details load. */
  title: string;
  year: number;
  /** Short, spoiler-free placement note. */
  note?: string;
  /** Not essential to the main story (a spin-off). Still counted. */
  optional?: boolean;
}

export interface ChronoCollection {
  id: string;
  name: string;
  /** One line under the name. */
  tagline: string;
  /** Why story order is worth it, without spoilers. */
  why: string;
  /** Where the order comes from. */
  source: string;
  steps: ChronoStep[];
}

export const CHRONO: ChronoCollection[] = [
  {
    id: 'fast-saga',
    name: 'Fast & Furious',
    tagline: 'The Fast Saga in story order',
    why: 'Tokyo Drift came out third, but its story takes place after Fast & Furious 6. Watched in this order, every return and every reveal lands where the story puts it.',
    source: 'Order follows the story’s own timeline, as placed by the films themselves.',
    steps: [
      { id: 'movie-9799', title: 'The Fast and the Furious', year: 2001, note: 'Where it all starts' },
      { id: 'movie-584', title: '2 Fast 2 Furious', year: 2003 },
      { id: 'movie-13804', title: 'Fast & Furious', year: 2009, note: 'Five years later' },
      { id: 'movie-51497', title: 'Fast Five', year: 2011 },
      { id: 'movie-82992', title: 'Fast & Furious 6', year: 2013 },
      { id: 'movie-9615', title: 'The Fast and the Furious: Tokyo Drift', year: 2006, note: 'Set after Fast & Furious 6' },
      { id: 'movie-168259', title: 'Furious 7', year: 2015 },
      { id: 'movie-337339', title: 'The Fate of the Furious', year: 2017 },
      { id: 'movie-384018', title: 'Hobbs & Shaw', year: 2019, note: 'Spin-off', optional: true },
      { id: 'movie-385128', title: 'F9', year: 2021 },
      { id: 'movie-385687', title: 'Fast X', year: 2023 },
    ],
  },
  {
    id: 'wizarding-world',
    name: 'Wizarding World',
    tagline: 'Fantastic Beasts and Harry Potter in story order',
    why: 'The Fantastic Beasts films came out after Harry Potter but are set about 65 years earlier, starting in 1926. First time through? Many people prefer Harry Potter first. This order is for following the timeline.',
    source: 'Order follows the years each film is set in.',
    steps: [
      { id: 'movie-259316', title: 'Fantastic Beasts and Where to Find Them', year: 2016, note: 'Set in 1926' },
      { id: 'movie-338952', title: 'Fantastic Beasts: The Crimes of Grindelwald', year: 2018, note: 'Set in 1927' },
      { id: 'movie-338953', title: 'Fantastic Beasts: The Secrets of Dumbledore', year: 2022, note: 'Set in the 1930s' },
      { id: 'movie-671', title: 'Harry Potter and the Philosopher’s Stone', year: 2001, note: 'Set in 1991' },
      { id: 'movie-672', title: 'Harry Potter and the Chamber of Secrets', year: 2002 },
      { id: 'movie-673', title: 'Harry Potter and the Prisoner of Azkaban', year: 2004 },
      { id: 'movie-674', title: 'Harry Potter and the Goblet of Fire', year: 2005 },
      { id: 'movie-675', title: 'Harry Potter and the Order of the Phoenix', year: 2007 },
      { id: 'movie-767', title: 'Harry Potter and the Half-Blood Prince', year: 2009 },
      { id: 'movie-12444', title: 'Harry Potter and the Deathly Hallows: Part 1', year: 2010 },
      { id: 'movie-12445', title: 'Harry Potter and the Deathly Hallows: Part 2', year: 2011 },
    ],
  },
];

export const chronoById = (id: string) => CHRONO.find((c) => c.id === id);

/** Collections a title is part of, with its step number (1-based). */
export const chronoFor = (titleId: string) =>
  CHRONO.flatMap((c) => {
    const i = c.steps.findIndex((s) => s.id === titleId);
    return i >= 0 ? [{ c, step: i + 1 }] : [];
  });

export const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
