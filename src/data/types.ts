/** Artwork for a title. `tone` is the placeholder shown until (or instead of) a real image. */
export interface Artwork {
  backdrop?: string;
  poster?: string;
  tone: string;
}

export interface Episode {
  season: number;
  number: number;
  title: string;
  runtimeMin: number;
  /** ISO date; in the future means it hasn't aired yet. */
  airDate: string;
}

export interface Show {
  id: string;
  title: string;
  genres: string[];
  /** Where to watch, e.g. ["Netflix"]. Will come from JustWatch via TMDB. */
  services: string[];
  episodes: Episode[];
  artwork: Artwork;
}

export interface Friend {
  id: string;
  name: string;
  initials: string;
  avatarColor: string;
}

export type ActivityKind = 'rated' | 'added' | 'finished' | 'started';

export interface FriendActivity {
  id: string;
  friendId: string;
  kind: ActivityKind;
  showId?: string;
  /** For list activity, the list's name. */
  listName?: string;
  /** Short extra line, e.g. a rating and quote. */
  detail: string;
  /** Hours ago, kept simple until real timestamps exist. */
  hoursAgo: number;
}

/** Episode key, e.g. "s2e5". */
export type EpisodeKey = string;

export const episodeKey = (e: Pick<Episode, 'season' | 'number'>): EpisodeKey => `s${e.season}e${e.number}`;
