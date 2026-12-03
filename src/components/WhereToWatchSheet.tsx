import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Provider, Show, WatchOptions } from '../data/types';
import { imageUrl } from '../lib/tmdb';
import { Icon } from './Icon';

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

/** Bottom sheet: which services carry this show in the US. Data from JustWatch (required credit). */
export function WhereToWatchSheet({ show, onClose }: WhereToWatchSheetProps) {
  const sheet = useRef<HTMLDivElement>(null);
  const watch = show.watch;
  const filled = groups.filter((g) => (watch?.[g.key].length ?? 0) > 0);

  useEffect(() => {
    sheet.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  // Rendered at the top of the page so it always sits above the tab bar.
  return createPortal(
    <div className="sheet-layer">
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <div ref={sheet} className="sheet" role="dialog" aria-modal="true" aria-labelledby="wtw-title" tabIndex={-1}>
        <div className="sheet__grip" aria-hidden="true" />
        <header className="sheet__head">
          <div>
            <h2 id="wtw-title" className="t-section-title">
              Where to Watch
            </h2>
            <p className="t-caption">{show.title}</p>
          </div>
          <button type="button" className="icon-btn sheet__close" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={20} strokeWidth={2} />
          </button>
        </header>

        {filled.length === 0 ? (
          <p className="sheet__empty">Not on any US service right now. Check back later.</p>
        ) : (
          filled.map((g) => (
            <section key={g.key} className="wtw-group" aria-label={g.label}>
              <h3 className="t-eyebrow wtw-group__label">{g.label}</h3>
              <ul className="wtw-list">
                {watch![g.key].map((p) => (
                  <ProviderRow key={p.id} provider={p} />
                ))}
              </ul>
            </section>
          ))
        )}

        <footer className="sheet__foot">
          {watch?.link && (
            <a className="btn btn--secondary sheet__more" href={watch.link} target="_blank" rel="noopener noreferrer">
              See all options
            </a>
          )}
          <p className="t-caption sheet__credit">Streaming data from JustWatch</p>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

function ProviderRow({ provider }: { provider: Provider }) {
  const logo = imageUrl(provider.logoPath, 'w92');
  const [failed, setFailed] = useState(false);
  return (
    <li className="wtw-row">
      {logo && !failed ? (
        <img className="wtw-row__logo" src={logo} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <span className="wtw-row__logo" aria-hidden="true" />
      )}
      <span className="t-row-title">{provider.name}</span>
    </li>
  );
}
