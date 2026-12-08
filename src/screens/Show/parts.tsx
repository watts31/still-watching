/** Pieces shared by show pages and movie pages. */
import { useLayoutEffect, useRef, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import { ProviderLogo } from '../../components/WhereToWatchSheet';
import type { Show } from '../../data/types';
import { goBack, navigate } from '../../lib/router';
import { isMine, serviceName, uniqueServices, watchLink, yoursFirst } from '../../lib/services';
import { useLibrary } from '../../state/library';

export function TitleHero({ show, meta, onTrailer }: { show: Show; meta: (string | number | undefined)[]; onTrailer: () => void }) {
  const line = meta.filter(Boolean);
  const rank = useLibrary().top.indexOf(show.id) + 1;
  return (
    <section className="show__hero">
      <Artwork art={show.artwork} kind="backdrop" size="w1280" className="show__art" priority />
      <div className="hero__scrim-top" aria-hidden="true" />
      <div className="show__scrim" aria-hidden="true" />
      <button type="button" className="icon-btn show__back" aria-label="Back" onClick={goBack}>
        <Icon name="chevronLeft" size={24} strokeWidth={2} />
      </button>
      {show.trailer && (
        <button type="button" className="show__trailer" onClick={onTrailer}>
          <Icon name="play" size={14} />
          Trailer
        </button>
      )}
      <div className="show__titles">
        {rank > 0 && (
          <button type="button" className="top-badge" onClick={() => navigate({ name: 'profile' })}>
            <span className="top-badge__rank">#{rank}</span> in your Top 10
          </button>
        )}
        <h1 className="t-show-title">{show.title || ' '}</h1>
        <p className="show__meta">{line.length ? line.join(' · ') : ' '}</p>
      </div>
    </section>
  );
}

export function WhereToWatchSection({ show, onOpen }: { show: Show; onOpen: () => void }) {
  const mine = useLibrary().services;
  const stream = yoursFirst(show.watch?.stream ?? [], mine);
  const onYours = stream.filter((p) => isMine(p, mine));
  const otherWays = uniqueServices([...(show.watch?.free ?? []), ...(show.watch?.rent ?? []), ...(show.watch?.buy ?? [])]);
  const chips = (stream.length ? stream : otherWays).slice(0, 3);
  return (
    <section className="show__section" aria-labelledby="wtw">
      <div className="show__section-head">
        <h2 id="wtw" className="t-section-title">
          Where to Watch
        </h2>
        <span className="t-caption">Data from JustWatch</span>
      </div>
      {onYours.length > 0 && (
        <p className="wtw-yours">
          <span className="wtw-yours__dot" aria-hidden="true" />
          On your {onYours.map(serviceName).join(' & ')}
        </p>
      )}
      {!show.loaded ? (
        <div className="wtw-chips" aria-hidden="true">
          <span className="wtw-chip is-skeleton" />
          <span className="wtw-chip is-skeleton" />
        </div>
      ) : chips.length === 0 ? (
        <p className="show__empty">Not streaming in the US right now.</p>
      ) : (
        <div className="wtw-chips">
          {chips.map((p) => {
            const href = watchLink(p, show.title);
            const inner = (
              <>
                <ProviderLogo provider={p} size={24} />
                {serviceName(p)}
                {href && <Icon name="external" size={14} strokeWidth={2.2} />}
              </>
            );
            // Tap a service to jump into its app, searched to this title (or see the options if we can't link it).
            return href ? (
              <a key={p.id} className={`wtw-chip${isMine(p, mine) ? ' is-yours' : ''}`} href={href} target="_blank" rel="noopener noreferrer">
                {inner}
              </a>
            ) : (
              <button key={p.id} type="button" className={`wtw-chip${isMine(p, mine) ? ' is-yours' : ''}`} onClick={onOpen}>
                {inner}
              </button>
            );
          })}
          <button type="button" className="wtw-chip wtw-chip--more" onClick={onOpen}>
            {stream.length ? 'All options' : 'Rent or buy'}
          </button>
        </div>
      )}
    </section>
  );
}

export function Overview({ text }: { text?: string }) {
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  // Offer "More" whenever the text is actually cut off on this screen (not by character count).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const check = () => setClipped(el.scrollHeight > el.clientHeight + 2);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [text, open]);
  if (!text) return null;
  return (
    <section className="show__section">
      <p ref={ref} className={`show__overview${open ? ' is-open' : ''}`} onClick={() => clipped && setOpen((o) => !o)}>
        {text}
      </p>
      {(clipped || open) && (
        <button type="button" className="section__link show__more" onClick={() => setOpen((o) => !o)}>
          {open ? 'Less' : 'More'}
        </button>
      )}
    </section>
  );
}

/** "2h 26m", "48m" */
export const fmtRuntime = (min?: number) => (!min ? undefined : min < 60 ? `${min}m` : `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}`);
