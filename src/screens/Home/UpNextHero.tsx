import { useCallback, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Avatar, initialsOf } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { ProgressBar } from '../../components/ProgressBar';
import { WhereToWatchSheet } from '../../components/WhereToWatchSheet';
import type { Episode, Show } from '../../data/types';
import { airDayLabel, seasonPosition } from '../../lib/progress';
import { navigate } from '../../lib/router';
import { useFlash } from '../../lib/useFlash';
import { useLibrary } from '../../state/library';

interface UpNextHeroProps {
  show: Show;
  next: Episode | null;
  upcoming: Episode | null;
  onMark: (ep: Episode) => void;
  onAnnounce: (text: string) => void;
  onOpen: () => void;
  /** Opens Flick Pick. */
  onPick?: () => void;
}

const me = { name: 'Your profile', avatarColor: 'var(--avatar-3)' };

/** The big featured block at the top of Home: your next episode and one tap to log it. */
export function UpNextHero({ show, next, upcoming, onMark, onAnnounce, onOpen, onPick }: UpNextHeroProps) {
  const lib = useLibrary();
  const [flash, trigger] = useFlash(700);
  const [justMarked, setJustMarked] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const pos = next ? seasonPosition(show, next) : null;

  const eyebrow = !show.loaded || next ? 'Up next for you' : 'You’re caught up';
  const detail = !show.loaded
    ? ' '
    : next && pos
      ? `S${next.season} · E${next.number} “${next.title}” · Episode ${pos.index} of ${pos.total}`
      : upcoming
        ? `New episode ${airDayLabel(upcoming.airDate)}`
        : 'You’ve seen every episode';

  return (
    <section className="hero" aria-label={`${eyebrow}: ${show.title}`}>
      <Artwork art={show.artwork} kind="backdrop" size="w1280" className="hero__art" priority />
      <div className="hero__scrim-top" aria-hidden="true" />
      <div className="hero__scrim" aria-hidden="true" />

      <header className="hero__bar">
        <span className="logo">
          Still Watching<span className="logo__mark">?</span>
        </span>
        <div className="hero__actions">
          {onPick && (
            <button type="button" className="icon-btn" aria-label="Flick Pick" onClick={onPick}>
              <Icon name="spark" />
            </button>
          )}
          <button type="button" className="icon-btn" aria-label="Search" onClick={() => navigate({ name: 'search' })}>
            <Icon name="search" />
          </button>
          <button type="button" className="icon-btn" aria-label="Your profile" onClick={() => navigate({ name: 'profile' })}>
            <Avatar person={{ ...me, id: 'me', initials: initialsOf(lib.name) }} size={30} />
          </button>
        </div>
      </header>

      <div className="hero__body">
        <p className="t-eyebrow hero__eyebrow">{eyebrow}</p>
        <h1 className="t-hero-title">
          <button type="button" className="hero__title-btn" onClick={onOpen}>
            {show.title}
          </button>
        </h1>
        <p className="hero__detail">{detail}</p>
        {/* While loading, an empty bar holds the space so nothing shifts when data arrives. */}
        {(pos || !show.loaded) && (
          <ProgressBar value={pos ? (pos.index - 1) / pos.total : 0} label={pos ? `Season ${next!.season} progress` : 'Loading'} />
        )}
        <div className="hero__buttons">
          {/* Stays visible briefly after logging the last aired episode, so the tap is confirmed. */}
          {(next || flash || !show.loaded) && (
            <Button
              variant="primary"
              grow
              disabled={!show.loaded}
              className={flash ? 'is-flash' : undefined}
              icon={<Icon name="check" size={18} strokeWidth={2.4} />}
              onClick={() => {
                if (!next || flash) return;
                const label = `E${next.number}`;
                setJustMarked(label);
                trigger();
                onMark(next);
                onAnnounce(`Marked ${show.title} S${next.season} E${next.number} watched`);
              }}
            >
              {!show.loaded ? 'Mark Watched' : flash || !next ? `${justMarked} Watched` : `Mark E${next.number} Watched`}
            </Button>
          )}
          <Button variant="frosted" grow={show.loaded && !next && !flash} disabled={!show.loaded} onClick={() => setSheetOpen(true)}>
            Where to Watch
          </Button>
        </div>
      </div>

      {sheetOpen && <WhereToWatchSheet show={show} onClose={closeSheet} />}
    </section>
  );
}
