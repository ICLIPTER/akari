export type AudioTrack = 'sub' | 'dub';

export type AnimeStatus = 'FINISHED' | 'RELEASING' | 'NOT_YET_RELEASED' | 'CANCELLED' | 'HIATUS';

export type AnimeFormat = 'TV' | 'TV_SHORT' | 'MOVIE' | 'SPECIAL' | 'OVA' | 'ONA' | 'MUSIC';

export type AnimeSeason = 'WINTER' | 'SPRING' | 'SUMMER' | 'FALL';

export type CatalogSort = 'popularity' | 'score' | 'trending' | 'newest' | 'title';

export interface Episode {
  number: number;
  title: string;
  thumbnail: string | null;
  sourceUrl: string | null;
  sourceSite: string | null;
  airedAt: string | null;
}

export interface Character {
  id: number;
  name: string;
  image: string | null;
}

export interface RelationRef {
  id: number;
  relationType: string;
}

export interface NextAiring {
  episode: number;
  airingAt: number;
}

export interface ExternalLink {
  site: string;
  url: string;
  type: string;
}

export interface Anime {
  id: number;
  slug: string;
  title: string;
  romajiTitle: string | null;
  nativeTitle: string | null;
  synonyms: string[];
  description: string;
  cover: string;
  coverColor: string;
  banner: string | null;
  genres: string[];
  audio: AudioTrack[];
  tags: string[];
  format: AnimeFormat;
  status: AnimeStatus;
  season: AnimeSeason | null;
  seasonYear: number | null;
  startDate: string | null;
  endDate: string | null;
  totalEpisodes: number;
  duration: number;
  score: number | null;
  popularity: number;
  favourites: number;
  trending: number;
  source: string | null;
  country: string;
  studios: string[];
  trailer: string | null;
  externalLinks: ExternalLink[];
  nextAiring: NextAiring | null;
  relations: RelationRef[];
  recommendations: number[];
  characters: Character[];
  episodes: Episode[];
  episodesAreEstimated: boolean;
}

export interface CatalogFile {
  source: string;
  attribution: string;
  generatedAt: string;
  titles: number;
  anime: Anime[];
}

export interface CatalogQuery {
  q?: string;
  genres?: string[];
  year?: number | null;
  season?: AnimeSeason | null;
  status?: AnimeStatus | null;
  format?: AnimeFormat | null;
  audio?: AudioTrack | null;
  sort?: CatalogSort;
  page?: number;
  perPage?: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}
