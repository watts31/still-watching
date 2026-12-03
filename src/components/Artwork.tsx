import { useState, type ReactNode } from 'react';
import type { Artwork as ArtworkData } from '../data/types';
import { imageUrl, type ImageSize } from '../lib/tmdb';

interface ArtworkProps {
  art: ArtworkData;
  kind: 'backdrop' | 'poster';
  /** TMDB image width to request; pick the smallest that looks sharp where it's shown. */
  size?: ImageSize;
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
export function Artwork({ art, kind, size, alt = '', className = '', priority, children }: ArtworkProps) {
  const src = imageUrl(kind === 'backdrop' ? art.backdropPath : art.posterPath, size ?? (kind === 'backdrop' ? 'w780' : 'w342'));
  const [loadedSrc, setLoadedSrc] = useState<string>();
  return (
    <div className={`art art--${kind} ${className}`} style={{ background: art.tone }}>
      {src && (
        <img
          key={src}
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={() => setLoadedSrc(src)}
          className={loadedSrc === src ? 'is-loaded' : undefined}
        />
      )}
      {children}
    </div>
  );
}
