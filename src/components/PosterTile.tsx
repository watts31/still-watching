import type { SearchResult } from '../lib/tmdb';
import { fmtPublic } from '../lib/rating';
import { navigate } from '../lib/router';
import { showToast } from '../lib/toast';
import { showIdFor, useCatalog } from '../state/catalog';
import { useLibrary } from '../state/library';
import { Artwork } from './Artwork';
import { Icon } from './Icon';

/** A poster you can open (show page) or add straight to Your Shows with the + in the corner. */
export function PosterTile({ result, className = '' }: { result: SearchResult; className?: string }) {
  const lib = useLibrary();
  const catalog = useCatalog();
  const id = showIdFor(result.tmdbId);
  const added = lib.has(id);
  const seed = { tmdbId: result.tmdbId, title: result.title, posterPath: result.posterPath, backdropPath: result.backdropPath };

  return (
    <div className={`poster-tile ${className}`}>
      <button
        type="button"
        className="poster-tile__open"
        onClick={() => {
          catalog.ensure(seed);
          navigate({ name: 'show', id });
        }}
      >
        <Artwork art={{ tone: '#1a1c22', posterPath: result.posterPath }} kind="poster" size="w342" alt="" />
        <span className="poster-tile__title">{result.title}</span>
        <span className="t-caption">{result.rating ? `★ ${fmtPublic(result.rating)}` : result.year ?? ' '}</span>
      </button>
      <button
        type="button"
        className={`poster-tile__add${added ? ' is-added' : ''}`}
        aria-pressed={added}
        aria-label={added ? `${result.title} is in Your Shows` : `Add ${result.title} to Your Shows`}
        onClick={() => {
          if (added) return;
          catalog.ensure(seed);
          lib.addShow(id);
          showToast(`Added ${result.title} to Your Shows`);
        }}
      >
        <Icon name={added ? 'check' : 'plus'} size={16} strokeWidth={2.6} />
      </button>
    </div>
  );
}
