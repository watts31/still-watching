import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

interface TrailerPlayerProps {
  youtubeKey: string;
  title: string;
  onClose: () => void;
}

/**
 * Plays a trailer in YouTube's own player (required by YouTube's terms: no re-hosting,
 * no hiding their branding or ads). Only loads when someone taps, so it never uses data unasked.
 */
export function TrailerPlayer({ youtubeKey, title, onClose }: TrailerPlayerProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeKey)}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;

  return createPortal(
    <div className="trailer" role="dialog" aria-modal="true" aria-label={`Trailer: ${title}`}>
      <div className="trailer__backdrop" onClick={onClose} aria-hidden="true" />
      <div className="trailer__panel">
        <header className="trailer__head">
          <p className="t-row-title trailer__title">{title}</p>
          <button type="button" className="icon-btn trailer__close" aria-label="Close trailer" onClick={onClose} autoFocus>
            <Icon name="close" size={20} strokeWidth={2} />
          </button>
        </header>
        <div className="trailer__frame">
          <iframe
            src={src}
            title={`${title} trailer`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
        <a
          className="trailer__youtube"
          href={`https://www.youtube.com/watch?v=${encodeURIComponent(youtubeKey)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Not playing? Watch on YouTube
        </a>
      </div>
    </div>,
    document.body,
  );
}
