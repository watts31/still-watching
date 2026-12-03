import { useState, type ReactNode } from 'react';
import type { Artwork as ArtworkData } from '../data/types';

interface ArtworkProps {
  art: ArtworkData;
  kind: 'backdrop' | 'poster';
  alt?: string;
  className?: string;
  /** Load right away (for what's on screen first) instead of lazily. */
  priority?: boolean;
  children?: ReactNode;
}

/**
 * Shows the placeholder tone at the exact final size, then fades the image in.
 * Nothing on the page moves while images load.
 */
export function Artwork({ art, kind, alt = '', className = '', priority, children }: ArtworkProps) {
  const src = kind === 'backdrop' ? art.backdrop : art.poster;
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={`art art--${kind} ${className}`} style={{ background: art.tone }}>
      {src && (
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={() => setLoaded(true)}
          className={loaded ? 'is-loaded' : undefined}
        />
      )}
      {children}
    </div>
  );
}
