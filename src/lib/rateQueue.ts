/**
 * Rate More: what to put in front of you next when you're on a rating binge.
 * Starts from a title you just rated (its actors, director, "people also liked", its genre), then
 * popular titles you've probably seen. Never shows something you've rated or said you haven't seen.
 */
import type { Kind, Show } from '../data/types';
import { discoverByGenre, discoverRails, genresFor, personDetails, recommendationsFor, type SearchResult } from './tmdb';

export interface RateItem extends SearchResult {
  /** Why it's here: "With Zendaya", "Like Dune", "Popular sci-fi". */
  reason: string;
}

const NOT_SEEN_KEY = 'still-watching.notSeen';

/** Titles you said you haven't seen, so Rate More stops offering them. Kept on this phone. */
export function notSeen(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(NOT_SEEN_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}
export function markNotSeen(id: string) {
  const s = notSeen();
  s.add(id);
  try {
    localStorage.setItem(NOT_SEEN_KEY, JSON.stringify([...s].slice(-3000)));
  } catch {
    /* ignore */
  }
}

export const idOf = (r: { kind: Kind; tmdbId: number }) => `${r.kind}-${r.tmdbId}`;
const thisYear = new Date().getFullYear();
/** Out already, and known enough that you might have seen it. */
const rateable = (r: SearchResult) => Boolean(r.posterPath) && (r.year ?? thisYear + 1) <= thisYear;

const tag = (rs: SearchResult[], reason: string): RateItem[] => rs.filter(rateable).map((r) => ({ ...r, reason }));

/** Titles connected to one you rated: its people, what fans of it also liked, its genre. */
export async function relatedTo(show: Show): Promise<RateItem[]> {
  const kind = show.kind;
  const tmdbId = show.tmdbId;
  const out: RateItem[][] = [];

  // Its director/creator and top two actors: their best-known work.
  const people = [...(show.people ?? []).filter((p) => p.role !== 'cast').slice(0, 1), ...(show.people ?? []).filter((p) => p.role === 'cast').slice(0, 2)];
  const peopleLists = await Promise.all(
    people.map(async (p) => {
      const d = await personDetails(p.id).catch(() => null);
      if (!d) return [];
      const known = d.credits
        .filter((c) => c.votes >= (c.kind === 'movie' ? 800 : 300) && (!c.releaseDate || c.releaseDate <= new Date().toISOString().slice(0, 10)))
        .sort((a, b) => b.votes - a.votes)
        .slice(0, 6);
      return tag(known, p.role === 'cast' ? `With ${p.name}` : p.role === 'director' ? `Directed by ${p.name}` : `From ${p.name}`);
    }),
  );
  out.push(...peopleLists);

  const recs = kind && tmdbId ? await recommendationsFor(kind, tmdbId).catch(() => [] as SearchResult[]) : [];
  out.push(tag(recs.slice(0, 10), `Like ${show.title}`));

  // Popular in its main genre.
  const genre = show.genres?.[0];
  if (genre && kind) {
    const g = (await genresFor(kind).catch(() => [])).find((x) => x.name === genre);
    if (g) out.push(tag(await discoverByGenre(kind, g.id).catch(() => []), `Popular ${genre.toLowerCase()}`));
  }

  // Mix the sources so it's not six movies from one actor in a row.
  const mixed: RateItem[] = [];
  for (let i = 0; out.some((l) => l[i]); i++) for (const l of out) if (l[i]) mixed.push(l[i]);
  return mixed;
}

/** Popular titles most people have seen: the fallback when there's nothing to go on. */
export async function popular(kind: Kind, page = 1): Promise<RateItem[]> {
  const rails = discoverRails[kind];
  const lists = await Promise.all(
    rails.filter((r) => /trending|top/.test(r.key)).map((r) => r.load(page).catch(() => [] as SearchResult[])),
  );
  const mixed: SearchResult[] = [];
  for (let i = 0; lists.some((l) => l[i]); i++) for (const l of lists) if (l[i]) mixed.push(l[i]);
  return tag(mixed, kind === 'movie' ? 'Popular movie' : 'Popular show');
}
