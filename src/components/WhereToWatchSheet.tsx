import { useState } from 'react';
import type { Provider, Show, WatchOptions } from '../data/types';
import { imageUrl } from '../lib/tmdb';
import { isMine, serviceName, watchLink, yoursFirst } from '../lib/services';
import { Icon } from './Icon';
import { useLibrary } from '../state/library';
import { Sheet } from './Sheet';

interface WhereToWatchSheetProps {
  show: Show;
  onClose: () => void;
}

const groups: { key: keyof Omit<WatchOptions, 'link'>; label: string }[] = [
  { key: 'stream', label: 'Stream' },
  { key: 'free', label: 'Free' },
  { key: 'rent', label: 'Rent' },
  { key: 'buy', label: 'Buy' },
];

/** Which services carry this show in the US. Data from JustWatch (required credit). */
export function WhereToWatchSheet({ show, onClose }: WhereToWatchSheetProps) {
  const watch = show.watch;
  const mine = useLibrary().services;
  const filled = groups.filter((g) => (watch?.[g.key].length ?? 0) > 0);

  return (
    <Sheet title="Where to Watch" subtitle={show.title} onClose={onClose}>
      {filled.length === 0 ? (
        <p className="sheet__empty">Not on any US service right now. Check back later.</p>
      ) : (
        filled.map((g) => (
          <section key={g.key} className="wtw-group" aria-label={g.label}>
            <h3 className="t-eyebrow wtw-group__label">{g.label}</h3>
            <ul className="wtw-list">
              {yoursFirst(watch![g.key], mine).map((p) => {
                const href = watchLink(p, show.title);
                const inner = (
                  <>
                    <ProviderLogo provider={p} />
                    <span className="t-row-title">{serviceName(p)}</span>
                    {isMine(p, mine) && <span className="wtw-row__yours">You have it</span>}
                    {href && <span className="wtw-row__open">Open <Icon name="external" size={14} strokeWidth={2.2} /></span>}
                  </>
                );
                return (
                  <li key={p.id} className={`wtw-row${isMine(p, mine) ? ' is-yours' : ''}`}>
                    {href ? (
                      <a className="wtw-row__link" href={href} target="_blank" rel="noopener noreferrer">
                        {inner}
                      </a>
                    ) : (
                      inner
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
      <footer className="sheet__foot">
        {watch?.link && (
          <a className="btn btn--secondary sheet__more" href={watch.link} target="_blank" rel="noopener noreferrer">
            More on JustWatch
          </a>
        )}
        <p className="t-caption sheet__credit">Streaming data from JustWatch</p>
      </footer>
    </Sheet>
  );
}

export function ProviderLogo({ provider, size = 40 }: { provider: Provider; size?: number }) {
  const logo = imageUrl(provider.logoPath, 'w92');
  const [failed, setFailed] = useState(false);
  return logo && !failed ? (
    <img className="wtw-row__logo" style={{ width: size, height: size }} src={logo} alt="" loading="lazy" onError={() => setFailed(true)} />
  ) : (
    <span className="wtw-row__logo wtw-row__logo--letter" style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }} aria-hidden="true">
      {provider.name.slice(0, 1)}
    </span>
  );
}
