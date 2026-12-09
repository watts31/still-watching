/** Artwork for a title. Paths are TMDB image paths; `tone` shows until (or instead of) the image. */
export interface Artwork {
  backdropPath?: string;
  posterPath?: string;
  tone: string;
}

export interface Episode {
  season: number;
  number: number;
  title: string;
  runtimeMin: number;
  /** "YYYY-MM-DD", or "" if not announced. In the future means it hasn't aired. */
  airDate: string;
  overview?: string;
  /** TMDB image path of a still from the episode. */
  stillPath?: string;
}

export interface Provider {
  id: number;
  name: string;
  logoPath?: string;
}

/** Where to watch in one country. Data from JustWatch, via TMDB. */
export interface WatchOptions {
  link?: string;
  stream: Provider[];
  free: Provider[];
  rent: Provider[];
  buy: Provider[];
}

/** A title is a TV show or a movie. Ids look like "tv-95396" or "movie-693134". */
export type Kind = 'tv' | 'movie';

export interface Show {
  id: string;
  kind: Kind;
  tmdbId?: number;
  title: string;
  year?: number;
  genres: string[];
  /** 0–10 public score */
  rating?: number;
  overview?: string;
  /** No more episodes coming (ended or canceled). Always true for movies. */
  ended?: boolean;
  /** TV: every episode. Movies: empty. */
  episodes: Episode[];
  /** Movies only. */
  runtimeMin?: number;
  releaseDate?: string;
  director?: string;
  cast?: string[];
  /** Cast and crew with their TMDB ids, so names can open a person page. */
  people?: PersonCredit[];
  artwork: Artwork;
  watch?: WatchOptions;
  /** YouTube trailer, if TMDB lists one. */
  trailer?: { youtubeKey: string; name: string };
  /** false until real data has arrived */
  loaded: boolean;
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

/** The one "episode" key a movie uses in your watch history. */
export const MOVIE_KEY = 'movie';

/** Your profile picture: one of the designed avatars, or a photo (stored privately; friends only). */
export type AvatarChoice = { kind: 'preset'; emoji: string; color: string } | { kind: 'photo'; v: number };

export interface PersonCredit {
  id: number;
  name: string;
  role: 'cast' | 'director' | 'creator';
}
