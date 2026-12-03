import { useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { ProgressBar } from '../../components/ProgressBar';
import type { Episode, Show } from '../../data/types';
import { airDayLabel, seasonPosition } from '../../lib/progress';
import { comingSoon } from '../../lib/toast';
import { useFlash } from '../../lib/useFlash';

interface UpNextHeroProps {
  show: Show;
  next: Episode | null;
  upcoming: Episode | null;
  onMark: (ep: Episode) => void;
  onAnnounce: (text: string) => void;
}

const me = { name: 'Your profile', initials: 'YN', avatarColor: 'var(--avatar-3)' };

/** The big featured block at the top of Home: your next episode and one tap to log it. */
export function UpNextHero({ show, next, upcoming, onMark, onAnnounce }: UpNextHeroProps) {
  const [flash, trigger] = useFlash(700);
  const [justMarked, setJustMarked] = useState('');
  const pos = next ? seasonPosition(show, next) : null;

  const eyebrow = next ? 'Up next for you' : 'You’re caught up';
  const detail = next && pos
    ? `S${next.season} · E${next.number} “${next.title}” · Episode ${pos.index} of ${pos.total}`
    : upcoming
      ? `New episode ${airDayLabel(upcoming.airDate)}`
      : 'You’ve seen every episode';

  return (
    <section className="hero" aria-label={`${eyebrow}: ${show.title}`}>
      <Artwork art={show.artwork} kind="backdrop" className="hero__art" priority />
      <div className="hero__scrim" aria-hidden="true" />

      <header className="hero__bar">
        <span className="logo">
          Still Watching<span className="logo__mark">?</span>
        </span>
        <div className="hero__actions">
          <button type="button" className="icon-btn" aria-label="Search" onClick={() => comingSoon('Search')}>
            <Icon name="search" />
          </button>
          <button type="button" className="icon-btn" aria-label="Your profile" onClick={() => comingSoon('Your profile')}>
            <Avatar person={me} size={30} />
          </button>
        </div>
      </header>

      <div className="hero__body">
        <p className="t-eyebrow hero__eyebrow">{eyebrow}</p>
        <h1 className="t-hero-title">
          <button type="button" className="hero__title-btn" onClick={() => comingSoon('Show pages')}>
            {show.title}
          </button>
        </h1>
        <p className="hero__detail">{detail}</p>
        {pos && <ProgressBar value={(pos.index - 1) / pos.total} label={`Season ${next!.season} progress`} />}
        <div className="hero__buttons">
          {/* Stays visible briefly after logging the last aired episode, so the tap is confirmed. */}
          {(next || flash) && (
            <Button
              variant="primary"
              grow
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
              {flash || !next ? `${justMarked} Watched` : `Mark E${next.number} Watched`}
            </Button>
          )}
          <Button variant="frosted" grow={!next && !flash} onClick={() => comingSoon('Where to Watch')}>
            Where to Watch
          </Button>
        </div>
      </div>
    </section>
  );
}
