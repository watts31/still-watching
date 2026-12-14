/** Combining the library on this phone with the one saved in your account. Nothing logged is ever lost. */
import type { LibraryState } from '../state/library';

type Diary = NonNullable<LibraryState['diary']>;
/** Both sides' watch dates; where both dated the same watch, the preferred side's date wins. */
function mergeDiary(preferred?: Diary, other?: Diary): Diary | undefined {
  if (!preferred && !other) return undefined;
  const key = (e: Diary[number]) => `${e.t}|${e.k}|${e.r ?? 1}`;
  const out = new Map<string, Diary[number]>();
  for (const e of other ?? []) out.set(key(e), e);
  for (const e of preferred ?? []) out.set(key(e), e);
  return [...out.values()];
}

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];

/** True if this phone has nothing of yours yet (just the starter shows). */
export const isPristine = (s: LibraryState) =>
  Object.values(s.watched).every((k) => k.length === 0) &&
  Object.keys(s.ratings).length === 0 &&
  Object.keys(s.episodeRatings).length === 0 &&
  s.lists.length === 0 &&
  s.top.length === 0 &&
  s.dropped.length === 0 &&
  !s.name &&
  !s.bio &&
  s.services.length === 0 &&
  !s.avatar;

/**
 * Merge two libraries. Watched episodes, shows and lists are combined; where both have a rating or a
 * list with the same id, `preferred` wins (the side changed most recently).
 */
export function mergeLibraries(preferred: LibraryState, other: LibraryState): LibraryState {
  const watched: Record<string, string[]> = { ...other.watched };
  for (const [id, keys] of Object.entries(preferred.watched)) watched[id] = union(watched[id] ?? [], keys);

  const episodeRatings: Record<string, Record<string, number>> = { ...other.episodeRatings };
  for (const [id, r] of Object.entries(preferred.episodeRatings)) episodeRatings[id] = { ...(episodeRatings[id] ?? {}), ...r };

  // Same list on both sides: keep the preferred version.
  const lists = [...preferred.lists, ...other.lists.filter((l) => !preferred.lists.some((x) => x.id === l.id))];

  return {
    shows: union(preferred.shows, other.shows),
    watched,
    recent: union(preferred.recent, other.recent),
    ratings: { ...other.ratings, ...preferred.ratings },
    episodeRatings,
    dropped: union(preferred.dropped, other.dropped).filter((id) => preferred.dropped.includes(id) || !preferred.shows.includes(id)),
    lists,
    top: preferred.top.length ? preferred.top : other.top,
    name: preferred.name || other.name,
    bio: preferred.bio || other.bio,
    services: preferred.services.length ? preferred.services : other.services,
    avatar: preferred.avatar ?? other.avatar,
    pinned: preferred.pinned ?? other.pinned,
    focus: preferred.focus ?? other.focus,
    recAlerts: preferred.recAlerts ?? other.recAlerts,
    shareRecProgress: preferred.shareRecProgress ?? other.shareRecProgress,
    quietUntil: preferred.quietUntil ?? other.quietUntil,
    rewatch: preferred.rewatch ?? other.rewatch,
    seasonRatings: Object.fromEntries(
      [...new Set([...Object.keys(other.seasonRatings ?? {}), ...Object.keys(preferred.seasonRatings ?? {})])].map((id) => [id, { ...(other.seasonRatings?.[id] ?? {}), ...(preferred.seasonRatings?.[id] ?? {}) }]),
    ),
    askToRate: preferred.askToRate ?? other.askToRate,
    history: preferred.history ?? other.history,
    quietTitles: union(preferred.quietTitles ?? [], other.quietTitles ?? []),
    hiddenRecs: union(preferred.hiddenRecs ?? [], other.hiddenRecs ?? []),
    diary: mergeDiary(preferred.diary, other.diary),
    ratedAt: { ...(other.ratedAt ?? {}), ...(preferred.ratedAt ?? {}) },
    epRatedAt: { ...(other.epRatedAt ?? {}), ...(preferred.epRatedAt ?? {}) },
    theme: preferred.theme ?? other.theme,
    background: preferred.background ?? other.background,
    // Same smart list on both sides: keep the preferred version.
    smartLists: [...(preferred.smartLists ?? []), ...(other.smartLists ?? []).filter((l) => !(preferred.smartLists ?? []).some((x) => x.id === l.id))],
  };
}

/** Stable text for "did anything change?" checks. */
export const fingerprint = (s: LibraryState) => JSON.stringify(s);
