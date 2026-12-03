import { useState } from 'react';
import { usePic } from '../lib/avatars';
import type { Friend } from '../data/types';

interface AvatarProps {
  /** `id` lets the avatar show that person's picture ("me" for you). */
  person: Pick<Friend, 'initials' | 'avatarColor' | 'name'> & { id?: string };
  size?: number;
}

/** A person's picture: their photo, their designed avatar, or their initials on a color. */
export function Avatar({ person, size = 36 }: AvatarProps) {
  const pic = usePic(person.id);
  const [broken, setBroken] = useState<string | null>(null);
  const style = { width: size, height: size, fontSize: Math.round(size / 3) };
  if (pic?.url && broken !== pic.url) {
    return (
      <span className="avatar avatar--photo" style={style} role="img" aria-label={person.name}>
        <img src={pic.url} alt="" onError={() => setBroken(pic.url!)} />
      </span>
    );
  }
  if (pic?.emoji) {
    return (
      <span className="avatar avatar--emoji" style={{ ...style, background: pic.color, fontSize: Math.round(size * 0.52) }} role="img" aria-label={person.name}>
        {pic.emoji}
      </span>
    );
  }
  return (
    <span className="avatar" style={{ ...style, background: person.avatarColor }} role="img" aria-label={person.name}>
      {person.initials}
    </span>
  );
}

/** "Sam Lee" → "SL"; no name → "Y" (for You). */
export const initialsOf = (name: string) =>
  (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('') || 'Y'
  ).toUpperCase();
