import { titleHold } from './TitleActions';
import type { SearchResult } from '../lib/tmdb';
import { fmtPublic } from '../lib/rating';
import { navigate } from '../lib/router';
import { showToast } from '../lib/toast';
import { showIdFor, useCatalog } from '../state/catalog';
import { useLibrary } from '../state/library';
import { Artwork } from './Artwork';
import { Icon } from './Icon';

/** A poster you can open (show page) or add straight to Your Shows with the + in the corner. */
export function PosterTile({ result, className = '', showKind = false }: { result: SearchResult; className?: string; showKind?: boolean }) {
  const lib = useLibrary();
  const catalog = useCatalog();
  const id = showIdFor(result.tmdbId, result.kind);
  const added = lib.has(id);
  const seed = { kind: result.kind, tmdbId: result.tmdbId, title: result.title, posterPath: result.posterPath, backdropPath: result.backdropPath };
  const home = result.kind === 'movie' ? 'Movies to Watch' : 'Your Shows';

  return (
    <div className={`poster-tile ${className}`}>
      <button
        type="button"
        className="poster-tile__open"
        {...titleHold(id, result.title, result.posterPath)}
        onClick={() => {
          catalog.ensure(seed);
          navigate({ name: 'show', id });
        }}
      >
        <Artwork art={{ tone: '#1a1c22', posterPath: result.posterPath }} kind="poster" size="w342" alt="">
          {showKind && result.kind === 'movie' && <span className="poster-kind">Movie</span>}
        </Artwork>
        <span className="poster-tile__title">{result.title}</span>
        <span className="t-caption">{result.rating ? `★ ${fmtPublic(result.rating)}` : result.year ?? ' '}</span>
      </button>
      <button
        type="button"
        className={`poster-tile__add${added ? ' is-added' : ''}`}
        aria-pressed={added}
        aria-label={added ? `Remove ${result.title} from ${home}` : `Add ${result.title} to ${home}`}
        onClick={() => {
          if (added) {
            // Tapped by mistake? The check takes it back off, with an Undo.
            lib.removeShow(id);
            showToast(`Removed ${result.title} from ${home}`, 5000, { label: 'Undo', run: () => lib.addShow(id) });
            return;
          }
          catalog.ensure(seed);
          lib.addShow(id);
          showToast(`Added ${result.title} to ${home}`);
        }}
      >
        <Icon name={added ? 'check' : 'plus'} size={16} strokeWidth={2.6} />
      </button>
    </div>
  );
}
