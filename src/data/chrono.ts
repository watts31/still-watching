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
