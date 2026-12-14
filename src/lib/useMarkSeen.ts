import { useRef } from 'react';
import { episodeKey, MOVIE_KEY } from '../data/types';
import { hasAired } from './progress';
import { parseTitleId, useCatalog } from '../state/catalog';
import { useLibrary } from '../state/library';

/**
 * "I've already seen it": marks a movie watched, or every aired episode of a show, quietly
 * (no feed posts, no rating prompts). Waits for a show's episode list if it isn't loaded yet.
 */
export function useMarkSeen() {
  const lib = useLibrary();
  const catalog = useCatalog();
  const ref = useRef({ lib, catalog });
  ref.current = { lib, catalog };
  return async (id: string): Promise<boolean> => {
    if (id.startsWith('movie-')) {
      ref.current.lib.markWatched(id, MOVIE_KEY, { quiet: true, at: null }); // seen it before: no date
      return true;
    }
    const parsed = parseTitleId(id);
    if (parsed) ref.current.catalog.ensure(parsed);
    for (let i = 0; i < 50; i++) {
      const show = ref.current.catalog.get(id);
      if (show?.loaded) {
        const keys = show.episodes.filter((e) => hasAired(e)).map(episodeKey);
        if (!keys.length) return false;
        ref.current.lib.markWatched(id, keys, { quiet: true, at: null });
        return true;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    return false;
  };
}
