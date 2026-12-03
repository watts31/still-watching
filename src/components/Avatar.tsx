import type { Friend } from '../data/types';

interface AvatarProps {
  person: Pick<Friend, 'initials' | 'avatarColor' | 'name'>;
  size?: number;
}

export function Avatar({ person, size = 36 }: AvatarProps) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: person.avatarColor, fontSize: Math.round(size / 3) }}
      role="img"
      aria-label={person.name}
    >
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
