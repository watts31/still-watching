/**
 * CHRONO COLLECTIONS (Premium): franchises in story order, picked and checked by us.
 * Each step is a movie, a whole show, one season, or a single episode. Notes stay spoiler-free:
 * they say where something sits, never why.
 */
export interface ChronoStep {
  /** Title id in the app ("movie-9799", "tv-83867"). TMDB ids checked against themoviedb.org. */
  id: string;
  /** Used only until the real details load. */
  title: string;
  /** Year it came out (for a season or episode: the year it aired). */
  year: number;
  /** TV only: just this season. Leave out for the whole show. */
  season?: number;
  /** TV only, with season: just this one episode. */
  episode?: number;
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
  {
    id: 'alien',
    name: 'Alien',
    tagline: 'The Alien films in story order',
    why: 'Prometheus and Covenant came out decades after Alien but are set before it, and Romulus slots in between Alien and Aliens. In this order, the story builds toward the ship that started it all.',
    source: 'Order follows the years each film is set in.',
    steps: [
      { id: 'movie-70981', title: 'Prometheus', year: 2012, note: 'Set in 2093' },
      { id: 'movie-126889', title: 'Alien: Covenant', year: 2017, note: 'Set in 2104' },
      { id: 'movie-348', title: 'Alien', year: 1979, note: 'Set in 2122' },
      { id: 'movie-945961', title: 'Alien: Romulus', year: 2024, note: 'Set between Alien and Aliens' },
      { id: 'movie-679', title: 'Aliens', year: 1986, note: 'Set in 2179' },
      { id: 'movie-8077', title: 'Alien³', year: 1992 },
      { id: 'movie-8078', title: 'Alien Resurrection', year: 1997, note: '200 years later' },
    ],
  },
  {
    id: 'middle-earth',
    name: 'Middle-earth',
    tagline: 'Rohirrim, The Hobbit and The Lord of the Rings in story order',
    why: 'The Hobbit films came out after The Lord of the Rings but are set 60 years before it, and The War of the Rohirrim goes back nearly two centuries further. Watched this way, it’s one long history of Middle-earth.',
    source: 'Order follows Middle-earth’s own timeline.',
    steps: [
      { id: 'movie-839033', title: 'The Lord of the Rings: The War of the Rohirrim', year: 2024, note: 'Animated · about 180 years earlier' },
      { id: 'movie-49051', title: 'The Hobbit: An Unexpected Journey', year: 2012, note: '60 years before The Lord of the Rings' },
      { id: 'movie-57158', title: 'The Hobbit: The Desolation of Smaug', year: 2013 },
      { id: 'movie-122917', title: 'The Hobbit: The Battle of the Five Armies', year: 2014 },
      { id: 'movie-120', title: 'The Lord of the Rings: The Fellowship of the Ring', year: 2001 },
      { id: 'movie-121', title: 'The Lord of the Rings: The Two Towers', year: 2002 },
      { id: 'movie-122', title: 'The Lord of the Rings: The Return of the King', year: 2003 },
    ],
  },
  {
    id: 'hunger-games',
    name: 'The Hunger Games',
    tagline: 'Panem in story order',
    why: 'The two prequels came out years after the original films, but they’re set at the 10th and 50th Games. Seeing them first shows how Panem got to where Katniss finds it.',
    source: 'Order follows which Hunger Games each film is set at.',
    steps: [
      { id: 'movie-695721', title: 'The Hunger Games: The Ballad of Songbirds & Snakes', year: 2023, note: 'The 10th Games' },
      { id: 'movie-1300968', title: 'The Hunger Games: Sunrise on the Reaping', year: 2026, note: 'The 50th Games' },
      { id: 'movie-70160', title: 'The Hunger Games', year: 2012, note: 'The 74th Games' },
      { id: 'movie-101299', title: 'The Hunger Games: Catching Fire', year: 2013 },
      { id: 'movie-131631', title: 'The Hunger Games: Mockingjay - Part 1', year: 2014 },
      { id: 'movie-131634', title: 'The Hunger Games: Mockingjay - Part 2', year: 2015 },
    ],
  },
];

export const chronoById = (id: string) => CHRONO.find((c) => c.id === id);

/** Collections a title is part of, with its step numbers (1-based; a show can appear more than once). */
export const chronoFor = (titleId: string) =>
  CHRONO.flatMap((c) => {
    const steps = c.steps.flatMap((s, i) => (s.id === titleId ? [i + 1] : []));
    return steps.length ? [{ c, steps }] : [];
  });

export const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
