import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Artwork as ArtworkData } from '../data/types';
import { Artwork } from './Artwork';
import { ArcRating, CX, CY, NUM_Y, R } from './ArcRating';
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
const TUTORIAL_KEY = 'still-watching.tutorial.rating';
const tutorialDone = () => {
  try {
    return localStorage.getItem(TUTORIAL_KEY) === '1';
  } catch {
    return true;
  }
};

export function RatingScreen({ title, subtitle, art, value, onCommit, onRemove, onClose }: RatingScreenProps) {
  const root = useRef<HTMLDivElement>(null);
  // First time only: show how it works. Step 1 slide, step 2 tap the number. Gone for good once you lock one in.
  const [coach, setCoach] = useState<'slide' | 'lock' | null>(() => (tutorialDone() || value !== undefined ? null : 'slide'));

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
          onPreview={() => coach === 'slide' && setCoach('lock')}
          overlay={coach && <Coach step={coach} />}
          onCommit={(stars) => {
            if (coach) {
              setCoach(null);
              try {
                localStorage.setItem(TUTORIAL_KEY, '1');
              } catch {
                /* ignore */
              }
            }
            onCommit(stars);
            setTimeout(onClose, 600); // let the check play
          }}
        />
      </div>
      <footer className="rating-screen__foot">
        {coach && (
          <p key={coach} className="coach-tip" role="status">
            {coach === 'slide' ? 'Slide along the curve to rate' : 'Tap the number to lock it in'}
          </p>
        )}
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

/** Tutorial marks drawn inside the arc: a fingertip tracing the curve, then a pulse on the number. */
function Coach({ step }: { step: 'slide' | 'lock' }) {
  if (step === 'lock') {
    return (
      <g className="coach coach--lock" aria-hidden="true">
        <circle cx={CX} cy={NUM_Y - 5} r="40" />
      </g>
    );
  }
  const curve = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;
  return (
    <g className="coach coach--slide" aria-hidden="true">
      <circle r="13" className="coach__finger">
        <animateMotion dur="2.4s" repeatCount="indefinite" path={curve} keyPoints="0.03;0.72;0.72" keyTimes="0;0.7;1" calcMode="spline" keySplines="0.4 0 0.2 1;0 0 1 1" />
        <animate attributeName="opacity" dur="2.4s" repeatCount="indefinite" values="0;0.95;0.95;0" keyTimes="0;0.1;0.75;1" />
      </circle>
    </g>
  );
}
