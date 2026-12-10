/**
 * Discover's rows, personal first. Built from your ratings (TMDB "people who liked this also liked"),
 * your friends' ratings, your services, what's popular, and your favorite genres.
 */
import { MOVIE_KEY, type Kind, type Show } from '../../data/types';
import { discoverByGenre, discoverRails, genresFor, hiddenGems, onServices, recommendationsFor, type SearchResult } from '../../lib/tmdb';
import { parseTitleId } from '../../state/catalog';
import type { useFriends } from '../../state/friends';
import type { useLibrary } from '../../state/library';

export interface Row {
  key: string;
  title: string;
  /** Page 1 by default; rows ask for more pages when they run thin. */
  load: (page?: number) => Promise<SearchResult[]>;
  /** For genre rows: opens the full grid. */
  genre?: { id: number; name: string };
}

type Lib = ReturnType<typeof useLibrary>;
type Fr = ReturnType<typeof useFriends>;
type Get = (id: string) => Show | undefined;

const tidy = (name: string) =>
  name.replace('Science Fiction', 'Sci-Fi').replace('Sci-Fi & Fantasy', 'Sci-Fi').replace('Action & Adventure', 'Action').replace('War & Politics', 'War');

/** Your 4★+ titles of this kind, most recently rated first. */
function favorites(lib: Lib, kind: Kind) {
  return Object.keys(lib.ratings)
    .reverse()
    .filter((id) => lib.ratings[id] >= 8 && id.startsWith(`${kind}-`));
}

/** Titles several of your favorites point to rank highest. */
async function topPicks(kind: Kind, seeds: number[]): Promise<SearchResult[]> {
  const lists = await Promise.all(seeds.map((id) => recommendationsFor(kind, id).catch(() => [] as SearchResult[])));
  const tally = new Map<number, { r: SearchResult; votes: number; best: number }>();
  lists.forEach((rs) =>
    rs.forEach((r, i) => {
      const cur = tally.get(r.tmdbId) ?? { r, votes: 0, best: 99 };
      cur.votes += 1;
      cur.best = Math.min(cur.best, i);
      tally.set(r.tmdbId, cur);
    }),
  );
  return [...tally.values()].sort((a, b) => b.votes - a.votes || a.best - b.best || (b.r.rating ?? 0) - (a.r.rating ?? 0)).map((x) => x.r);
}

/** Your favorite genres for this kind, from what's in your library (most first). */
function favoriteGenreNames(lib: Lib, get: Get, kind: Kind) {
  const count = new Map<string, number>();
  for (const id of [...lib.shows, ...Object.keys(lib.ratings)]) {
    if (!id.startsWith(`${kind}-`)) continue;
    const boost = (lib.ratings[id] ?? 0) >= 8 ? 2 : 1;
    for (const g of get(id)?.genres ?? []) count.set(g, (count.get(g) ?? 0) + boost);
  }
  return [...count].sort((a, b) => b[1] - a[1]).map(([g]) => g);
}

export async function buildRows(kind: Kind, lib: Lib, fr: Fr, get: Get): Promise<Row[]> {
  const rows: Row[] = [];
  const favs = favorites(lib, kind);
  const seeds = favs.map((id) => parseTitleId(id)?.tmdbId).filter((x): x is number => Boolean(x));

  if (seeds.length) rows.push({ key: `${kind}-picks-${seeds.slice(0, 6).join('.')}`, title: 'Top Picks for You', load: () => topPicks(kind, seeds.slice(0, 6)) });

  // What friends rated 4★+ that you haven't: more friends loving it ranks higher.
  const loved = new Map<string, number>();
  for (const f of fr.friends) {
    const l = fr.libraryOf(f.id);
    for (const [id, r] of Object.entries(l?.ratings ?? {})) if (r >= 8 && id.startsWith(`${kind}-`)) loved.set(id, (loved.get(id) ?? 0) + 1);
  }
  const lovedIds = [...loved].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  if (lovedIds.length >= 3)
    rows.push({
      key: `${kind}-friends-${lovedIds.length}`,
      title: 'Your Friends Loved',
      load: async () =>
        lovedIds.flatMap((id) => {
          const s = get(id);
          const p = parseTitleId(id);
          return s?.artwork.posterPath && p ? [{ kind, tmdbId: p.tmdbId, title: s.title, year: s.year, overview: s.overview ?? '', posterPath: s.artwork.posterPath, backdropPath: s.artwork.backdropPath }] : [];
        }),
    });

  if (lib.services.length) rows.push({ key: `${kind}-yours-${lib.services.map((s) => s.id).join('.')}`, title: 'On Your Services', load: (page) => onServices(kind, lib.services.map((s) => s.id), page) });

  // "Because you liked …" for your two most recent favorites.
  for (const id of favs.slice(0, 2)) {
    const p = parseTitleId(id);
    const t = get(id);
    if (p && t?.title) rows.push({ key: `${kind}-because-${p.tmdbId}`, title: `Because You Liked ${t.title}`, load: (page) => recommendationsFor(kind, p.tmdbId, page) });
  }

  rows.push(...discoverRails[kind]);

  // Genre rows: yours first, then the rest.
  const all = await genresFor(kind).catch(() => []);
  const mine = favoriteGenreNames(lib, get, kind);
  const skip = /^(TV Movie|News|Talk|Soap|Reality|Kids|Documentary)$/;
  const ordered = [...all].filter((g) => !skip.test(g.name)).sort((a, b) => {
    const ia = mine.indexOf(a.name);
    const ib = mine.indexOf(b.name);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  const genreRows: Row[] = ordered.slice(0, 9).map((g) => ({ key: `${kind}-genre-${g.id}`, title: tidy(g.name), load: (page) => discoverByGenre(kind, g.id, page), genre: g }));

  // Hidden gems in your top two genres, tucked in after your first genre rows.
  const gemGenres = ordered.filter((g) => mine.includes(g.name)).slice(0, 2).map((g) => g.id);
  const gems: Row = { key: `${kind}-gems-${gemGenres.join('.')}`, title: 'Hidden Gems', load: (page) => hiddenGems(kind, gemGenres, page) };
  rows.push(...genreRows.slice(0, 2), gems, ...genreRows.slice(2));
  return rows;
}

/** Already yours (on a list, started, or rated)? Then it doesn't need recommending. */
export const alreadyYours = (lib: Lib, kind: Kind, tmdbId: number) => {
  const id = `${kind}-${tmdbId}`;
  return lib.has(id) || Boolean(lib.ratings[id]) || (lib.watched[id]?.length ?? 0) > 0 || lib.watchedSet(id).has(MOVIE_KEY);
};
