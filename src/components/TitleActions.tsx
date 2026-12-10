import { ratedToast } from './RateMore';
import { ThoughtSheet } from './ThoughtSheet';
import { useThoughts } from '../state/thoughts';
/**
 * Press and hold any poster in the app for quick actions: mark watched, rate, watchlist, lists, recommend…
 * Posters opt in with data attributes (see titleHold), and one listener here handles them all,
 * so tapping still opens the title like always.
 */
import { useEffect, useRef, useState } from 'react';
import { MOVIE_KEY, episodeKey } from '../data/types';
import { hasAired } from '../lib/progress';
import { fmtStars, toStars, toStored } from '../lib/rating';
import { showToast } from '../lib/toast';
import { useMarkSeen } from '../lib/useMarkSeen';
import { useAccount } from '../state/account';
import { parseTitleId, useCatalog } from '../state/catalog';
import { useFriends } from '../state/friends';
import { useLibrary } from '../state/library';
import { useSwaps } from '../state/swaps';
import { AddToListSheet } from '../screens/Show/AddToListSheet';
import { RecommendSheet } from '../screens/Swaps/RecommendSheet';
import { Icon } from './Icon';
import { RatingScreen } from './RatingScreen';
import { Sheet } from './Sheet';

type Target = { id: string; title: string; poster?: string };

/** Spread onto any poster/tile to give it the press-and-hold menu. */
export const titleHold = (id: string, title?: string, poster?: string) => ({
  'data-title-id': id,
  ...(title ? { 'data-title-name': title } : {}),
  ...(poster ? { 'data-title-poster': poster } : {}),
});

const HOLD_MS = 480;
const MOVE_PX = 10;

export function TitleActions() {
  const [target, setTarget] = useState<Target | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const start = useRef<{ x: number; y: number } | null>(null);
  const swallowClick = useRef(false);

  useEffect(() => {
    const cancel = () => {
      clearTimeout(timer.current);
      start.current = null;
    };
    const down = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-title-id]') as HTMLElement | null;
      if (!el || e.button > 0) return;
      start.current = { x: e.clientX, y: e.clientY };
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        swallowClick.current = true;
        navigator.vibrate?.(12);
        setTarget({ id: el.dataset.titleId!, title: el.dataset.titleName ?? '', poster: el.dataset.titlePoster });
      }, HOLD_MS);
    };
    const move = (e: PointerEvent) => {
      if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > MOVE_PX) cancel();
    };
    // The tap that ends a hold shouldn't also open the title.
    const click = (e: MouseEvent) => {
      if (!swallowClick.current) return;
      swallowClick.current = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const menu = (e: Event) => {
      if ((e.target as Element | null)?.closest?.('[data-title-id]')) e.preventDefault();
    };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerup', cancel, true);
    document.addEventListener('pointercancel', cancel, true);
    document.addEventListener('scroll', cancel, true);
    document.addEventListener('click', click, true);
    document.addEventListener('contextmenu', menu, true);
    return () => {
      cancel();
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('pointermove', move, true);
      document.removeEventListener('pointerup', cancel, true);
      document.removeEventListener('pointercancel', cancel, true);
      document.removeEventListener('scroll', cancel, true);
      document.removeEventListener('click', click, true);
      document.removeEventListener('contextmenu', menu, true);
    };
  }, []);

  if (!target) return null;
  return <ActionsSheet target={target} onClose={() => setTarget(null)} />;
}

function ActionsSheet({ target, onClose }: { target: Target; onClose: () => void }) {
  const lib = useLibrary();
  const catalog = useCatalog();
  const account = useAccount();
  const fr = useFriends();
  const swaps = useSwaps();
  const markSeen = useMarkSeen();
  const [sub, setSub] = useState<null | 'rate' | 'lists' | 'rec' | 'thought'>(null);
  const id = target.id;
  const myThought = useThoughts().get(id);
  const parsed = parseTitleId(id);
  const isMovie = id.startsWith('movie-');

  // Make sure we have the title's details (for lists, episodes, artwork).
  useEffect(() => {
    if (parsed) catalog.ensure({ ...parsed, title: target.title || undefined, posterPath: target.poster });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const show = catalog.get(id);
  const title = show?.title || target.title || 'This title';
  const poster = show?.artwork.posterPath ?? target.poster;
  const inLib = lib.has(id);
  const seen = lib.watchedSet(id);
  const watched = isMovie && seen.has(MOVIE_KEY);
  const aired = show?.loaded ? show.episodes.filter((e) => hasAired(e)) : [];
  const allSeen = !isMovie && aired.length > 0 && aired.every((e) => seen.has(episodeKey(e)));
  const mine = lib.ratings[id];
  const home = isMovie ? 'Movies to Watch' : 'Your Shows';
  const suggestion = swaps.forMe().some((r) => r.titleId === id);
  const hidden = lib.hiddenRecs.includes(id);

  if (sub === 'rate')
    return (
      <RatingScreen
        title={title}
        art={{ tone: show?.artwork.tone ?? '#1a1c22', posterPath: poster, backdropPath: show?.artwork.backdropPath }}
        value={mine ? toStars(mine) : undefined}
        onClose={onClose}
        onCommit={(stars) => {
          // Rating a movie means you've seen it.
          if (isMovie) {
            lib.addShow(id);
            if (!watched) lib.markWatched(id, MOVIE_KEY);
          }
          lib.rate(id, toStored(stars));
          ratedToast(id, title, stars);
        }}
        onRemove={
          mine
            ? () => {
                lib.rate(id, null);
                showToast('Rating removed');
              }
            : undefined
        }
      />
    );
  if (sub === 'lists' && show) return <AddToListSheet show={show} onClose={onClose} />;
  if (sub === 'rec') return <RecommendSheet titleId={id} title={title} onClose={onClose} />;
  if (sub === 'thought') return <ThoughtSheet titleId={id} title={title} onClose={onClose} />;

  const row = (label: string, icon: Parameters<typeof Icon>[0]['name'], run: () => void, opts: { on?: boolean; danger?: boolean; note?: string } = {}) => (
    <button type="button" className={`me-row more-row${opts.on ? ' is-on' : ''}`} onClick={run}>
      <Icon name={icon} size={20} strokeWidth={2} />
      <span className={`me-row__label${opts.danger ? ' is-danger' : ''}`}>{label}</span>
      {opts.note && <span className="me-row__value">{opts.note}</span>}
    </button>
  );
  const done = (msg: string) => {
    showToast(msg);
    onClose();
  };

  return (
    <Sheet title={title} subtitle={[isMovie ? 'Movie' : 'Show', show?.year].filter(Boolean).join(' · ')} onClose={onClose}>
      <div className="title-actions">
        <div className="me-menu title-actions__menu">
          {isMovie
            ? row(watched ? 'Watched' : 'Mark Watched', 'check', () => {
                if (watched) {
                  lib.unmarkWatched(id, MOVIE_KEY);
                  return done('Marked as not watched');
                }
                lib.addShow(id);
                lib.markWatched(id, MOVIE_KEY);
                setSub('rate'); // straight to rating it
              }, { on: watched, note: watched ? 'Undo' : undefined })
            : !allSeen &&
              row('I’ve Seen It All', 'check', async () => {
                onClose();
                const ok = await markSeen(id);
                showToast(ok ? `Marked all of ${title} watched` : 'Couldn’t load the episodes. Try from its page');
              })}
          {row(mine ? 'Your Rating' : isMovie ? 'Rate It' : 'Rate the Show', 'star', () => setSub('rate'), { note: mine ? `★ ${fmtStars(toStars(mine))}` : undefined })}
          {row(inLib ? `In ${home}` : `Add to ${home}`, inLib ? 'check' : 'plus', () => {
            if (inLib) {
              lib.removeShow(id);
              return done(`Removed from ${home}`);
            }
            lib.addShow(id);
            done(`Added to ${home}`);
          }, { on: inLib, note: inLib ? 'Remove' : undefined })}
          {/* Pin: keeps a show you're watching at the top of Home. */}
          {!isMovie &&
            inLib &&
            !allSeen &&
            row(lib.pinned === id ? 'Pinned to Top of Home' : 'Pin to Top of Home', 'pin', () => {
              const on = lib.pinned === id;
              lib.setPinned(on ? undefined : id);
              done(on ? 'Unpinned' : `${title} pinned to the top of Home`);
            }, { on: lib.pinned === id, note: lib.pinned === id ? 'Unpin' : undefined })}
          {row(myThought ? 'Your Thoughts' : 'Add Your Thoughts', 'compose', () => setSub('thought'), { note: myThought ? (myThought.visibility === 'friends' ? 'Friends' : 'Only me') : undefined })}
          {row('Add to a List', 'lists', () => setSub('lists'))}
          {account.session && fr.friends.length > 0 && row('Recommend to a Friend', 'send', () => setSub('rec'))}
          {suggestion &&
            row(hidden ? 'Show on Home' : 'Hide from Home', hidden ? 'eye' : 'eyeOff', () => {
              lib.hideRec(id, !hidden);
              done(hidden ? 'Back on Home' : 'Hidden from Home. It’s still in your Swap List');
            })}
        </div>
      </div>
    </Sheet>
  );
}
