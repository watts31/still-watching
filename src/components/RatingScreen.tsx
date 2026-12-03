import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Artwork as ArtworkData } from '../data/types';
import { Artwork } from './Artwork';
import { ArcRating } from './ArcRating';
import { Icon } from './Icon';

interface RatingScreenProps {
  title: string;
  subtitle?: string;
  art: ArtworkData;
  /** Saved rating in stars, if any. */
  value?: number;
  /** Lock-in: save it (the screen closes itself right after). */
  onCommit: (stars: number) => void;
  onRemove?: () => void;
  onClose: () => void;
}

/**
 * Full-screen rating: nothing scrolls, nothing else to tap by accident. Just the arc.
 * Locking in plays the check, then the screen closes.
 */
export function RatingScreen({ title, subtitle, art, value, onCommit, onRemove, onClose }: RatingScreenProps) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return createPortal(
    <div ref={root} className="rating-screen" role="dialog" aria-modal="true" aria-label={`Rate ${title}`} tabIndex={-1}>
      <Artwork art={art} kind="backdrop" size="w780" className="rating-screen__art" />
      <div className="rating-screen__scrim" aria-hidden="true" />
      <header className="rating-screen__head">
        <button type="button" className="icon-btn rating-screen__close" aria-label="Close" onClick={onClose}>
          <Icon name="close" size={20} strokeWidth={2} />
        </button>
        <div className="rating-screen__titles">
          <p className="t-section-title">{title}</p>
          {subtitle && <p className="t-caption">{subtitle}</p>}
        </div>
      </header>
      <div className="rating-screen__arc">
        <ArcRating
          value={value}
          label={`Rate ${title}`}
          onCommit={(stars) => {
            onCommit(stars);
            setTimeout(onClose, 600); // let the check play
          }}
        />
      </div>
      <footer className="rating-screen__foot">
        {value !== undefined && onRemove && (
          <button
            type="button"
            className="rating-screen__remove"
            onClick={() => {
              onRemove();
              onClose();
            }}
          >
            Remove rating
          </button>
        )}
      </footer>
    </div>,
    document.body,
  );
}
