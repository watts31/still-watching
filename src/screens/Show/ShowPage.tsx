import { useCallback, useEffect, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { ProgressBar } from '../../components/ProgressBar';
import { RatingScreen } from '../../components/RatingScreen';
import { Sheet } from '../../components/Sheet';
import { TrailerPlayer } from '../../components/TrailerPlayer';
import { ProviderLogo, WhereToWatchSheet } from '../../components/WhereToWatchSheet';
import { episodeKey, type Episode, type Show } from '../../data/types';
import { airDayLabel, epLabel, hasAired, isBefore, nextEpisode, nextUpcoming, seasonsOf, shortDate } from '../../lib/progress';
import { fmtPublic, fmtStars, toStars, toStored } from '../../lib/rating';
import { goBack } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { tmdbIdFrom, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';
import { AddToListSheet } from './AddToListSheet';
import { EpisodeRow } from './EpisodeRow';
import { EpisodeSheet } from './EpisodeSheet';
import { RatingTrio } from './RatingTrio';

type OpenSheet =
  | null
  | { kind: 'watch' }
  | { kind: 'trailer' }
  | { kind: 'rate' }
  | { kind: 'lists' }
  | { kind: 'episode'; ep: Episode }
  | { kind: 'catch-up'; ep: Episode; earlier: Episode[] };

export function ShowPage({ id }: { id: string }) {
  const lib = useLibrary();
  const { get, ensure } = useCatalog();
  const tmdbId = tmdbIdFrom(id);
  const show = get(id);

  useEffect(() => {
    if (tmdbId) ensure({ tmdbId });
  }, [tmdbId, ensure]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [id]);

  if (!tmdbId) {
    return (
      <main className="screen placeholder">
        <h1 className="t-page-title">Show not found</h1>
        <p>That link doesn’t point to a show.</p>
      </main>
    );
  }
  if (!show) return <main className="screen show" aria-busy="true" />;
  return <ShowDetail key={id} show={show} lib={lib} />;
}

function ShowDetail({ show, lib }: { show: Show; lib: ReturnType<typeof useLibrary> }) {
  const watched = lib.watchedSet(show.id);
  const inLibrary = lib.has(show.id);
  const dropped = lib.isDropped(show.id);
  const myRating = lib.ratings[show.id];
  const inCustomLists = lib.lists.some((l) => l.showIds.includes(show.id));
  const next = show.loaded ? nextEpisode(show, watched) : null;
  const upcoming = nextUpcoming(show);
  const seasons = seasonsOf(show);
  const [pickedSeason, setPickedSeason] = useState<number | null>(null);
  const season = pickedSeason ?? next?.season ?? upcoming?.season ?? seasons[0] ?? 1;
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const closeSheet = useCallback(() => setSheet(null), []);
  const [overviewOpen, setOverviewOpen] = useState(false);

  const aired = show.episodes.filter((e) => hasAired(e));
  const watchedCount = aired.filter((e) => watched.has(episodeKey(e))).length;
  const seasonEps = show.episodes.filter((e) => e.season === season);
  const seasonAired = seasonEps.filter((e) => hasAired(e));
  const seasonDone = seasonAired.length > 0 && seasonAired.every((e) => watched.has(episodeKey(e)));

  const meta = [
    show.year,
    show.genres.slice(0, 2).join(', ') || undefined,
    seasons.length ? `${seasons.length} season${seasons.length === 1 ? '' : 's'}` : undefined,
    show.rating ? `★ ${fmtPublic(show.rating)}` : undefined,
  ].filter(Boolean);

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

  const stream = show.watch?.stream ?? [];
  const otherWays = [...(show.watch?.free ?? []), ...(show.watch?.rent ?? []), ...(show.watch?.buy ?? [])];
  const chips = (stream.length ? stream : otherWays).slice(0, 3);

  return (
    <main className="screen show">
      <section className="show__hero">
        <Artwork art={show.artwork} kind="backdrop" size="w1280" className="show__art" priority />
        <div className="hero__scrim-top" aria-hidden="true" />
        <div className="show__scrim" aria-hidden="true" />
        <button type="button" className="icon-btn show__back" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
        {show.trailer && (
          <button type="button" className="show__trailer" onClick={() => setSheet({ kind: 'trailer' })}>
            <Icon name="play" size={14} />
            Trailer
          </button>
        )}
        <div className="show__titles">
          <h1 className="t-show-title">{show.title || ' '}</h1>
          <p className="show__meta">{meta.length ? meta.join(' · ') : ' '}</p>
        </div>
      </section>

      <div className="show__body">
        <div className="show__actions">
          {next ? (
            <Button variant="primary" grow icon={<Icon name="check" size={18} strokeWidth={2.4} />} onClick={() => mark([next])}>
              Mark {epLabel(next)} Watched
            </Button>
          ) : (
            <p className="show__status">
              {!show.loaded ? ' ' : upcoming ? `You’re caught up · Next episode ${airDayLabel(upcoming.airDate)}` : aired.length ? 'You’ve seen every episode' : 'Not out yet'}
            </p>
          )}
          <Button
            variant="secondary"
            iconOnly
            className={inCustomLists ? 'is-on' : undefined}
            aria-label="Add to list"
            icon={<Icon name="lists" size={20} strokeWidth={2} />}
            onClick={() => setSheet({ kind: 'lists' })}
          />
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
        </div>

        {dropped && (
          <p className="show__dropped">
            You dropped this show.{' '}
            <button type="button" onClick={() => lib.setDropped(show.id, false)}>
              Resume
            </button>
          </p>
        )}

        <RatingTrio mine={myRating} everyone={show.rating} onRate={() => setSheet({ kind: 'rate' })} />

        {aired.length > 0 && (
          <div className="show__progress">
            <ProgressBar value={watchedCount / aired.length} label="Show progress" />
            <p className="t-caption">
              {watchedCount} of {aired.length} episodes watched
            </p>
          </div>
        )}

        <section className="show__section" aria-labelledby="wtw">
          <div className="show__section-head">
            <h2 id="wtw" className="t-section-title">
              Where to Watch
            </h2>
            <span className="t-caption">Data from JustWatch</span>
          </div>
          {!show.loaded ? (
            <div className="wtw-chips" aria-hidden="true">
              <span className="wtw-chip is-skeleton" />
              <span className="wtw-chip is-skeleton" />
            </div>
          ) : chips.length === 0 ? (
            <p className="show__empty">Not streaming in the US right now.</p>
          ) : (
            <div className="wtw-chips">
              {chips.map((p) => (
                <button key={p.id} type="button" className="wtw-chip" onClick={() => setSheet({ kind: 'watch' })}>
                  <ProviderLogo provider={p} size={24} />
                  {p.name}
                </button>
              ))}
              <button type="button" className="wtw-chip wtw-chip--more" onClick={() => setSheet({ kind: 'watch' })}>
                {stream.length ? 'All options' : 'Rent or buy'}
              </button>
            </div>
          )}
        </section>

        {show.overview && (
          <section className="show__section">
            <p className={`show__overview${overviewOpen ? ' is-open' : ''}`}>{show.overview}</p>
            {show.overview.length > 160 && (
              <button type="button" className="section__link show__more" onClick={() => setOverviewOpen((o) => !o)}>
                {overviewOpen ? 'Less' : 'More'}
              </button>
            )}
          </section>
        )}

        <section className="show__section" aria-labelledby="episodes">
          <div className="show__section-head">
            <h2 id="episodes" className="t-section-title">
              Episodes
            </h2>
            {seasonAired.length > 0 && (
              <button
                type="button"
                className="section__link"
                onClick={() => {
                  if (seasonDone) lib.unmarkWatched(show.id, seasonAired.map(episodeKey));
                  else {
                    mark(seasonAired);
                    showToast(`Season ${season} marked watched`);
                  }
                }}
              >
                {seasonDone ? 'Unmark season' : 'Mark season watched'}
              </button>
            )}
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
      </div>

      {sheet?.kind === 'watch' && <WhereToWatchSheet show={show} onClose={closeSheet} />}
      {sheet?.kind === 'lists' && <AddToListSheet show={show} onClose={closeSheet} />}
      {sheet?.kind === 'episode' && <EpisodeSheet show={show} ep={sheet.ep} onToggle={toggle} onClose={closeSheet} />}
      {sheet?.kind === 'rate' && (
        <RatingScreen
          title={show.title}
          art={show.artwork}
          value={myRating ? toStars(myRating) : undefined}
          onClose={closeSheet}
          onCommit={(stars) => {
            lib.rate(show.id, toStored(stars));
            showToast(`Rated ${show.title} ★ ${fmtStars(stars)}`);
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
    </main>
  );
}

function episodeMeta(ep: Episode) {
  const runtime = ep.runtimeMin ? `${ep.runtimeMin}m` : '';
  const when = hasAired(ep) ? shortDate(ep.airDate) : ep.airDate ? `Airs ${airDayLabel(ep.airDate)}` : 'Date to be announced';
  return [runtime, when].filter(Boolean).join(' · ');
}
