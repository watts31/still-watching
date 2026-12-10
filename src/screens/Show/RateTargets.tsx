import { ratedToast } from '../../components/RateMore';
import { RatingScreen } from '../../components/RatingScreen';
import { episodeKey, type Episode, type Show } from '../../data/types';
import { epLabel } from '../../lib/progress';
import { fmtStars, toStars, toStored } from '../../lib/rating';
import { showToast } from '../../lib/toast';
import { useLibrary } from '../../state/library';

/** Your average episode rating for a season (stored scale), if you've rated any. */
export function seasonAverage(lib: ReturnType<typeof useLibrary>, show: Show, season: number) {
  const rs = show.episodes.filter((e) => e.season === season).map((e) => lib.episodeRating(show.id, episodeKey(e))).filter((r): r is number => r !== undefined);
  return rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : undefined;
}

/** Rate a whole season, with your episode average as a hint. */
export function SeasonRateScreen({ show, season, onClose }: { show: Show; season: number; onClose: () => void }) {
  const lib = useLibrary();
  const mine = lib.seasonRating(show.id, season);
  const avg = seasonAverage(lib, show, season);
  return (
    <RatingScreen
      title={`${show.title}: Season ${season}`}
      subtitle={avg !== undefined ? `Your episodes average ★${fmtStars(toStars(avg))}` : 'How was the season?'}
      art={show.artwork}
      value={mine ? toStars(mine) : undefined}
      onClose={onClose}
      onCommit={(stars) => {
        lib.rateSeason(show.id, season, toStored(stars));
        showToast(`Rated Season ${season} ★ ${fmtStars(stars)}`);
      }}
      onRemove={
        mine
          ? () => {
              lib.rateSeason(show.id, season, null);
              showToast('Season rating removed');
            }
          : undefined
      }
    />
  );
}

/** Rate one episode. */
export function EpisodeRateScreen({ show, ep, onClose }: { show: Show; ep: Episode; onClose: () => void }) {
  const lib = useLibrary();
  const key = episodeKey(ep);
  const mine = lib.episodeRating(show.id, key);
  return (
    <RatingScreen
      title={show.title}
      subtitle={`${epLabel(ep)}${ep.title ? ` · ${ep.title}` : ''}`}
      art={ep.stillPath ? { tone: show.artwork.tone, backdropPath: ep.stillPath } : show.artwork}
      value={mine ? toStars(mine) : undefined}
      onClose={onClose}
      onCommit={(stars) => {
        lib.rateEpisode(show.id, key, toStored(stars));
        showToast(`Rated ${epLabel(ep)} ★ ${fmtStars(stars)}`);
      }}
    />
  );
}

/** Rate the whole show. */
export function ShowRateScreen({ show, onClose, subtitle }: { show: Show; onClose: () => void; subtitle?: string }) {
  const lib = useLibrary();
  const mine = lib.ratings[show.id];
  return (
    <RatingScreen
      title={show.title}
      subtitle={subtitle}
      art={show.artwork}
      value={mine ? toStars(mine) : undefined}
      onClose={onClose}
      onCommit={(stars) => {
        lib.rate(show.id, toStored(stars));
        ratedToast(show.id, show.title, stars);
      }}
    />
  );
}
