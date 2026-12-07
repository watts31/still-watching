import { fmtStars, toStars } from '../../lib/rating';
import { MOVIE_KEY, type Show } from '../../data/types';
import type { LibraryState } from '../../state/library';
import { furthest } from '../Chat/chatUtils';

/** How a recommendation landed: "Rated ★4.5", "Watching · S1 E3", "On Want to Watch", "Not started yet". */
export function recStatus(lib: Pick<LibraryState, 'ratings' | 'watched' | 'shows' | 'dropped'> | undefined, titleId: string, title?: Show) {
  if (!lib) return { text: 'Not started yet', tone: 'muted' as const };
  const r = lib.ratings[titleId];
  if (r) return { text: `Rated ★${fmtStars(toStars(r))}`, tone: 'good' as const };
  if (lib.dropped.includes(titleId)) return { text: 'Dropped it', tone: 'muted' as const };
  const w = lib.watched[titleId] ?? [];
  if (titleId.startsWith('movie-')) {
    if (w.includes(MOVIE_KEY)) return { text: 'Watched', tone: 'good' as const };
  } else if (w.length) {
    const f = furthest(title, new Set(w));
    return { text: f ? `Watching · S${f.season} E${f.episode}` : 'Watching', tone: 'good' as const };
  }
  if (lib.shows.includes(titleId)) return { text: 'On Want to Watch', tone: 'muted' as const };
  return { text: 'Not started yet', tone: 'muted' as const };
}
