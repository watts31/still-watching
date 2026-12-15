import { ratedToast } from '../../components/RateMore';
import { ChronoLink } from '../Lists/ChronoLink';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { TalkSheet } from '../Chat/TalkSheet';
import { RecommendSheet } from '../Swaps/RecommendSheet';
import { ShareSheet } from '../Swaps/ShareSheet';
import { Icon } from '../../components/Icon';
import { ProgressBar } from '../../components/ProgressBar';
import { RatingScreen } from '../../components/RatingScreen';
import { Sheet } from '../../components/Sheet';
import { TrailerPlayer } from '../../components/TrailerPlayer';
import { WhereToWatchSheet } from '../../components/WhereToWatchSheet';
import { episodeKey, type Episode, type Show } from '../../data/types';
import { airDayLabel, epLabel, hasAired, isBefore, nextEpisode, nextUpcoming, seasonsOf, shortDate } from '../../lib/progress';
import { fmtPublic, fmtStars, toStars, toStored } from '../../lib/rating';
import { showToast } from '../../lib/toast';
import { statusOf } from '../../lib/status';
import { parseTitleId, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';
import { AddToListSheet } from './AddToListSheet';
import { EpisodeRow } from './EpisodeRow';
import { EpisodeSheet } from './EpisodeSheet';
import { MovieDetail } from './MoviePage';
import { Overview, TitleHero, WhereToWatchSection } from './parts';
import { useFriends } from '../../state/friends';
import { RatingTrio } from './RatingTrio';
import { MoreSheet, RewatchBanner, WatchHistory } from './MoreSheet';
import { Related } from './Related';
import { Credits } from './Credits';
import { Thoughts } from './Thoughts';
import { SeasonRateScreen } from './RateTargets';

type OpenSheet =
  | null
  | { kind: 'watch' }
  | { kind: 'trailer' }
  | { kind: 'rate' }
  | { kind: 'lists' }
  | { kind: 'talk' }
  | { kind: 'rec' }
  | { kind: 'share' }
  | { kind: 'more' }
  | { kind: 'rateSeason'; season: number }
  | { kind: 'episode'; ep: Episode }
  | { kind: 'catch-up'; ep: Episode; earlier: Episode[] };

export function ShowPage({ id }: { id: string }) {
  const lib = useLibrary();
  const { get, ensure } = useCatalog();
  const parsed = parseTitleId(id);
  const show = get(id);

  useEffect(() => {
    if (parsed) ensure(parsed);
  }, [id, ensure]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!parsed) {
    return (
      <main className="screen placeholder">
        <h1 className="t-page-title">Not found</h1>
        <p>That link doesn’t point to a show or movie.</p>
      </main>
    );
  }
  if (!show) return <main className="screen show" aria-busy="true" />;
  return parsed.kind === 'movie' ? <MovieDetail key={id} show={show} lib={lib} /> : <ShowDetail key={id} show={show} lib={lib} />;
}

function ShowDetail({ show, lib }: { show: Show; lib: ReturnType<typeof useLibrary> }) {
  const watched = lib.watchedSet(show.id);
  const inLibrary = lib.has(show.id);
  const dropped = lib.isDropped(show.id);
  const finished = show.loaded && statusOf(show, watched, false) === 'finished';
  const myRating = lib.ratings[show.id];
  const friendRatings = useFriends().ratingsFor(show.id);
  const next = show.loaded ? nextEpisode(show, watched) : null;
  const upcoming = nextUpcoming(show);
  const seasons = seasonsOf(show);
  const [pickedSeason, setPickedSeason] = useState<number | null>(null);
  const season = pickedSeason ?? next?.season ?? upcoming?.season ?? seasons[0] ?? 1;
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const closeSheet = useCallback(() => setSheet(null), []);

  const aired = show.episodes.filter((e) => hasAired(e));
  const watchedCount = aired.filter((e) => watched.has(episodeKey(e))).length;
  const seasonEps = show.episodes.filter((e) => e.season === season);
  const seasonAired = seasonEps.filter((e) => hasAired(e));
  const seasonDone = seasonAired.length > 0 && seasonAired.every((e) => watched.has(episodeKey(e)));
  const seasonRating = lib.seasonRating(show.id, season);

  const meta = [
    show.year,
    show.genres.slice(0, 2).join(', ') || undefined,
    seasons.length ? `${seasons.length} season${seasons.length === 1 ? '' : 's'}` : undefined,
    show.rating ? `★ ${fmtPublic(show.rating)}` : undefined,
  ];

  const mark = (eps: Episode[]) => lib.markWatched(show.id, eps.map(episodeKey));

  const toggle = (ep: Episode) => {
    const key = episodeKey(ep);
    if (watched.has(key)) {
      lib.unmarkWatched(show.id, key);
      return;
    }
    const earlier = aired.filter((e) => isBefore(e, ep) && !watched.has(episodeKey(e)));
    if (earlier.length > 0) setSheet({ kind: 'catch-up', ep, earlier });
    else mark([ep]);
  };

  return (
    <main className="screen show">
      <TitleHero show={show} meta={meta} onTrailer={() => setSheet({ kind: 'trailer' })} />

      <div className="show__body">
        <div className="show__actions">
          {next ? (
            <Button variant="primary" grow icon={<Icon name="check" size={18} strokeWidth={2.4} />} onClick={() => mark([next])}>
              Mark {epLabel(next)} Watched
            </Button>
          ) : finished && !lib.rewatchOf(show.id) ? (
            <Button
              variant="primary"
              grow
              icon={<Icon name="rewatch" size={18} strokeWidth={2.2} />}
              onClick={() => {
                lib.startRewatch(show.id);
                showToast('Rewatch started. Your old ratings are hidden until you finish');
              }}
            >
              Rewatch
            </Button>
          ) : (
            <p className="show__status">
              {!show.loaded ? ' ' : upcoming ? `You’re caught up · Next episode ${airDayLabel(upcoming.airDate)}` : aired.length ? 'You’ve seen every episode' : 'Not out yet'}
            </p>
          )}
          <Button
            variant="secondary"
            iconOnly
            className={inLibrary ? 'is-on' : undefined}
            aria-pressed={inLibrary}
            aria-label={inLibrary ? 'In Your Shows. Tap to remove' : 'Add to Your Shows'}
            icon={<Icon name={inLibrary ? 'check' : 'plus'} size={20} strokeWidth={2.2} />}
            onClick={() => {
              if (inLibrary) {
                lib.removeShow(show.id);
                showToast(`Removed ${show.title} from Your Shows`);
              } else {
                lib.addShow(show.id);
                showToast(`Added ${show.title} to Your Shows`);
              }
            }}
          />
          <Button variant="secondary" iconOnly aria-label="More options" icon={<Icon name="more" size={22} strokeWidth={2.4} />} onClick={() => setSheet({ kind: 'more' })} />
        </div>
        <RewatchBanner id={show.id} onOptions={() => setSheet({ kind: 'more' })} />

        {inLibrary && !dropped && !finished && (
          <button type="button" className={`show__pin${lib.pinned === show.id ? ' is-on' : ''}`} onClick={() => {
            const on = lib.pinned === show.id;
            lib.setPinned(on ? undefined : show.id);
            showToast(on ? 'Unpinned from Home' : `${show.title} pinned to the top of Home`);
          }}>
            <Icon name="pin" size={15} strokeWidth={2.2} />
            {lib.pinned === show.id ? 'Pinned to Home · Unpin' : 'Pin to Home'}
          </button>
        )}

        {dropped && (
          <p className="show__dropped">
            You dropped this show.{' '}
            <button type="button" onClick={() => lib.setDropped(show.id, false)}>
              Resume
            </button>
          </p>
        )}

        <RatingTrio mine={myRating} everyone={show.rating} friends={friendRatings} title={show.title} onRate={() => setSheet({ kind: 'rate' })} />
        <WatchHistory id={show.id} fmt={(r) => fmtStars(toStars(r))} />
        <ChronoLink id={show.id} />

        {aired.length > 0 && (
          <div className="show__progress">
            <ProgressBar value={watchedCount / aired.length} label="Show progress" />
            <p className="t-caption">
              {watchedCount} of {aired.length} episodes watched
            </p>
          </div>
        )}

        <WhereToWatchSection show={show} onOpen={() => setSheet({ kind: 'watch' })} />

        <Overview text={show.overview} />
        <Thoughts show={show} />
        <Credits show={show} />

        <section className="show__section" aria-labelledby="episodes">
          <div className="show__section-head">
            <h2 id="episodes" className="t-section-title">
              Episodes
            </h2>
          </div>

          {seasons.length > 1 && (
            <div className="season-tabs" role="tablist" aria-label="Seasons">
              {seasons.map((n) => {
                const eps = show.episodes.filter((e) => e.season === n && hasAired(e));
                const done = eps.length > 0 && eps.every((e) => watched.has(episodeKey(e)));
                return (
                  <button
                    key={n}
                    type="button"
                    role="tab"
                    aria-selected={n === season}
                    className={`season-tab${n === season ? ' is-active' : ''}`}
                    onClick={() => setPickedSeason(n)}
                  >
                    Season {n}
                    {done && <Icon name="check" size={14} strokeWidth={2.6} />}
                  </button>
                );
              })}
            </div>
          )}

          {seasonAired.length > 0 && (
            <div className="season-bar">
              {seasonAired.some((e) => watched.has(episodeKey(e))) ? (
                <button type="button" className={`season-bar__rate${seasonRating ? ' is-rated' : ''}`} onClick={() => setSheet({ kind: 'rateSeason', season })}>
                  <Icon name="star" size={16} strokeWidth={2} />
                  {seasonRating ? `Season ${season} · ${fmtStars(toStars(seasonRating))}` : `Rate Season ${season}`}
                </button>
              ) : (
                <span className="season-bar__count">{seasonAired.length} episodes</span>
              )}
              <button
                type="button"
                className={`season-bar__mark${seasonDone ? ' is-done' : ''}`}
                onClick={() => {
                  if (seasonDone) {
                    lib.unmarkWatched(show.id, seasonAired.map(episodeKey));
                    showToast(`Season ${season} unmarked`);
                  } else {
                    mark(seasonAired);
                    showToast(`Season ${season} marked watched`);
                  }
                }}
              >
                <Icon name="check" size={16} strokeWidth={2.4} />
                {seasonDone ? 'Watched' : 'Mark Season Watched'}
              </button>
            </div>
          )}

          <ol className="episodes" role="tabpanel" aria-label={`Season ${season}`}>
            {!show.loaded
              ? [0, 1, 2, 3].map((i) => <li key={i} className="episode is-skeleton" aria-hidden="true" />)
              : seasonEps.map((ep) => (
                  <EpisodeRow
                    key={episodeKey(ep)}
                    ep={ep}
                    watched={watched.has(episodeKey(ep))}
                    isNext={next ? episodeKey(next) === episodeKey(ep) : false}
                    meta={episodeMeta(ep)}
                    rating={lib.episodeRating(show.id, episodeKey(ep))}
                    onToggle={() => toggle(ep)}
                    onOpen={() => setSheet({ kind: 'episode', ep })}
                  />
                ))}
          </ol>
        </section>
        {show.loaded && <Related show={show} />}
      </div>

      {sheet?.kind === 'watch' && <WhereToWatchSheet show={show} onClose={closeSheet} />}
      {sheet?.kind === 'lists' && <AddToListSheet show={show} onClose={closeSheet} />}
      {sheet?.kind === 'rateSeason' && <SeasonRateScreen show={show} season={sheet.season} onClose={closeSheet} />}
      {sheet?.kind === 'more' && <MoreSheet show={show} onClose={closeSheet} onLists={() => setSheet({ kind: 'lists' })} onShare={() => setSheet({ kind: 'share' })} />}
      {sheet?.kind === 'episode' && <EpisodeSheet show={show} ep={sheet.ep} onToggle={toggle} onClose={closeSheet} />}
      {sheet?.kind === 'rate' && (
        <RatingScreen
          title={show.title}
          art={show.artwork}
          value={myRating ? toStars(myRating) : undefined}
          onClose={closeSheet}
          onCommit={(stars) => {
            lib.rate(show.id, toStored(stars));
            ratedToast(show.id, show.title, stars);
          }}
          onRemove={() => {
            lib.rate(show.id, null);
            showToast('Rating removed');
          }}
        />
      )}
      {sheet?.kind === 'trailer' && show.trailer && (
        <TrailerPlayer youtubeKey={show.trailer.youtubeKey} title={show.title} onClose={closeSheet} />
      )}
      {sheet?.kind === 'catch-up' && (
        <Sheet title={`Mark ${epLabel(sheet.ep)} watched`} subtitle={show.title} onClose={closeSheet}>
          <p className="catch-up__text">
            You haven’t logged {sheet.earlier.length} earlier episode{sheet.earlier.length === 1 ? '' : 's'}. Catch up to here?
          </p>
          <div className="catch-up__buttons">
            <Button
              variant="primary"
              icon={<Icon name="check" size={18} strokeWidth={2.4} />}
              onClick={() => {
                mark([...sheet.earlier, sheet.ep]);
                showToast(`Caught up through ${epLabel(sheet.ep)}`);
                closeSheet();
              }}
            >
              Mark everything up to {epLabel(sheet.ep)}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                mark([sheet.ep]);
                closeSheet();
              }}
            >
              Just this episode
            </Button>
          </div>
        </Sheet>
      )}
      {sheet?.kind === 'talk' && <TalkSheet titleId={show.id} title={show.title} onClose={closeSheet} />}
      {sheet?.kind === 'rec' && <RecommendSheet titleId={show.id} title={show.title} onClose={closeSheet} />}
      {sheet?.kind === 'share' && <ShareSheet title={show.title} onClose={closeSheet} onRecommend={() => setSheet({ kind: 'rec' })} onTalk={() => setSheet({ kind: 'talk' })} />}
    </main>
  );
}

function episodeMeta(ep: Episode) {
  const runtime = ep.runtimeMin ? `${ep.runtimeMin}m` : '';
  const when = hasAired(ep) ? shortDate(ep.airDate) : ep.airDate ? `Airs ${airDayLabel(ep.airDate)}` : 'Date to be announced';
  return [runtime, when].filter(Boolean).join(' · ');
}
