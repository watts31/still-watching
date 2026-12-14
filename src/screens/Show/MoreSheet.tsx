import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { episodeKey, MOVIE_KEY, type Show } from '../../data/types';
import { hasAired } from '../../lib/progress';
import { showToast } from '../../lib/toast';
import { useLibrary } from '../../state/library';

/** Everything secondary for a show or movie, in one tidy sheet: lists, share, rewatch, drop. (Pin stays on the page.) */
export function MoreSheet({ show, onClose, onLists, onShare }: { show: Show; onClose: () => void; onLists: () => void; onShare: () => void }) {
  const lib = useLibrary();
  const rw = lib.rewatchOf(show.id);
  const isMovie = show.kind === 'movie';
  const seenBefore = (lib.watched[show.id]?.length ?? 0) > 0;
  const dropped = lib.isDropped(show.id);
  const row = (label: string, icon: Parameters<typeof Icon>[0]['name'], onClick: () => void, danger = false) => (
    <button type="button" className="me-row more-row" onClick={onClick}>
      <Icon name={icon} size={20} strokeWidth={2} />
      <span className={`me-row__label${danger ? ' is-danger' : ''}`}>{label}</span>
    </button>
  );
  return (
    <Sheet title={show.title} onClose={onClose}>
      <div className="me-menu">
        {row('Add to a List', 'lists', onLists)}
        {row('Share with Friends', 'send', onShare)}
      </div>

      {!rw && !isMovie && show.loaded && (() => {
        const aired = show.episodes.filter((e) => hasAired(e));
        const seen = lib.watchedSet(show.id);
        const left = aired.filter((e) => !seen.has(episodeKey(e)));
        if (!left.length) return null;
        return (
          <div className="me-menu more-gap">
            {row('I’ve Seen It All', 'check', () => {
              lib.markWatched(show.id, left.map(episodeKey), { quiet: true, at: null });
              showToast(`Marked all of ${show.title} watched`);
              onClose();
            })}
          </div>
        );
      })()}

      {rw ? (
        <>
          <p className="more-head">Rewatching · Round {rw.round}</p>
          <div className="me-menu">
            <button type="button" role="switch" aria-checked={rw.blind} className="me-row more-row" onClick={() => lib.setRewatchBlind(show.id, !rw.blind)}>
              <Icon name="lock" size={20} strokeWidth={2} />
              <span className="me-row__label">Hide my old ratings</span>
              <span className={`switch${rw.blind ? ' is-on' : ''}`} aria-hidden="true">
                <span className="switch__knob" />
              </span>
            </button>
            {row('Stop Rewatching', 'close', () => {
              lib.stopRewatch(show.id);
              showToast('Rewatch stopped. Your first watch is untouched');
              onClose();
            }, true)}
          </div>
        </>
      ) : (
        seenBefore && (
          <div className="me-menu more-gap">
            {row(isMovie ? 'Rewatch This Movie' : 'Rewatch This Show', 'rewatch', () => {
              lib.startRewatch(show.id);
              showToast('Rewatch started. Your old ratings are hidden until you finish');
              onClose();
            })}
          </div>
        )
      )}

      {!rw && (isMovie ? lib.watchedSet(show.id).has(MOVIE_KEY) : true) && (
        <div className="me-menu more-gap">
          {isMovie
            ? row('Mark as Not Watched', 'undo', () => {
                lib.unmarkWatched(show.id, MOVIE_KEY);
                showToast('Marked as not watched');
                onClose();
              })
            : row(dropped ? 'Resume This Show' : 'Drop This Show', dropped ? 'play' : 'close', () => {
                lib.setDropped(show.id, !dropped);
                showToast(dropped ? `${show.title} is back in Your Shows` : `Dropped ${show.title}`);
                onClose();
              }, !dropped)}
        </div>
      )}
    </Sheet>
  );
}

/** Shows on the page while you rewatch: which round, and whether old ratings are hidden. */
export function RewatchBanner({ id, onOptions }: { id: string; onOptions: () => void }) {
  const lib = useLibrary();
  const rw = lib.rewatchOf(id);
  if (!rw) return null;
  return (
    <button type="button" className="rewatch-banner" onClick={onOptions}>
      <Icon name="rewatch" size={18} strokeWidth={2} />
      <span>
        <strong>Rewatching</strong> · Round {rw.round}
        {rw.blind ? ' · Old ratings hidden' : ''}
      </span>
      <Icon name="chevronRight" size={18} />
    </button>
  );
}

const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

/** "Your watches: 1st ★4.2 · 2nd ★4.7". Hidden during a blind rewatch. */
export function WatchHistory({ id, fmt }: { id: string; fmt: (stored: number) => string }) {
  const lib = useLibrary();
  const past = lib.historyOf(id);
  const rw = lib.rewatchOf(id);
  if (!past.length || rw?.blind) return null;
  const now = lib.data.ratings[id];
  const parts = [...past.map((p) => ({ round: p.round, rating: p.rating })), { round: past.length + 1, rating: now }];
  return (
    <p className="watch-history">
      <Icon name="rewatch" size={14} strokeWidth={2.2} />
      Watched {parts.length}×:{' '}
      {parts.map((p, i) => (
        <span key={p.round}>
          {i ? ' · ' : ''}
          {ordinal(p.round)} {p.rating ? `★${fmt(p.rating)}` : 'unrated'}
        </span>
      ))}
    </p>
  );
}
