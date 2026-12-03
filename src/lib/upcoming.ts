/** What's coming for the shows and movies you follow: new episodes and movie release dates. */
import { MOVIE_KEY, type Show } from '../data/types';
import type { LibraryApi } from '../state/library';

export interface UpcomingItem {
  key: string;
  show: Show;
  /** Plain day, "2026-12-05" */
  date: string;
  /** "S2 · E4" or "S3 · E1–E8" (a whole season dropping at once), or "Movie" */
  label: string;
  /** Episode title, "8 episodes", or "In theaters" */
  detail?: string;
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Everything dated from today through the next `days` days, soonest first. */
export function upcomingFor(lib: LibraryApi, get: (id: string) => Show | undefined, days = 120): UpcomingItem[] {
  const from = today();
  const until = new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
  const out: UpcomingItem[] = [];

  for (const id of lib.shows) {
    const show = get(id);
    if (!show?.loaded) continue;
    if (show.kind === 'movie') {
      const d = show.releaseDate;
      if (d && d >= from && d <= until && !lib.watchedSet(id).has(MOVIE_KEY)) out.push({ key: id, show, date: d, label: 'Movie', detail: 'Release day' });
      continue;
    }
    if (lib.isDropped(id)) continue;
    // Group episodes that come out the same day (a whole season at once) into one row.
    const byDay = new Map<string, typeof show.episodes>();
    for (const e of show.episodes) {
      if (!e.airDate || e.airDate < from || e.airDate > until) continue;
      byDay.set(e.airDate, [...(byDay.get(e.airDate) ?? []), e]);
    }
    for (const [date, eps] of byDay) {
      const first = eps[0];
      const last = eps[eps.length - 1];
      const one = eps.length === 1;
      out.push({
        key: `${id}-${date}`,
        show,
        date,
        label: one ? `S${first.season} · E${first.number}` : `S${first.season} · E${first.number}–E${last.number}`,
        detail: one ? first.title : `${eps.length} episodes`,
      });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.show.title.localeCompare(b.show.title));
}

/** Day headings: "Today", "Tomorrow", "Friday", then "Mon, Dec 15". */
export function dayHeading(iso: string, now = new Date()) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const days = Math.round((date.getTime() - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days < 7) return date.toLocaleDateString('en-US', { weekday: 'long' });
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', ...(y !== now.getFullYear() ? { year: 'numeric' } : {}) });
}
