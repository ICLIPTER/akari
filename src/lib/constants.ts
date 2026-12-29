import type { AnimeFormat, AnimeStatus, AudioTrack, CatalogSort } from '@/types/anime';

export const SITE_NAME = 'Akari';
export const SITE_TAGLINE = 'Anime, illuminated.';
export const STORAGE_KEY = 'akari-library-v1';

export const SORT_OPTIONS: { value: CatalogSort; label: string }[] = [
  { value: 'popularity', label: 'Most popular' },
  { value: 'score', label: 'Highest rated' },
  { value: 'trending', label: 'Trending now' },
  { value: 'newest', label: 'Newest first' },
  { value: 'title', label: 'A – Z' },
];

export const STATUS_OPTIONS: { value: AnimeStatus; label: string }[] = [
  { value: 'RELEASING', label: 'Airing' },
  { value: 'FINISHED', label: 'Finished' },
  { value: 'NOT_YET_RELEASED', label: 'Upcoming' },
];

export const FORMAT_OPTIONS: { value: AnimeFormat; label: string }[] = [
  { value: 'TV', label: 'TV series' },
  { value: 'MOVIE', label: 'Movie' },
  { value: 'ONA', label: 'ONA' },
  { value: 'SPECIAL', label: 'Special' },
  { value: 'TV_SHORT', label: 'TV short' },
];

export const AUDIO_OPTIONS: { value: AudioTrack; label: string }[] = [
  { value: 'sub', label: 'Subtitled' },
  { value: 'dub', label: 'Dubbed' },
];

export const PAGE_SIZE = 24;
export const EPISODE_PAGE_SIZE = 100;

export const DEMO_STREAM_NOTICE =
  'Akari is a portfolio demo: playback uses clearly-labelled open sample films from the Blender Foundation. No licensed anime streams are hosted or linked.';

export const SECTION_IDS = {
  catalog: 'catalog',
  trending: 'trending',
  topRated: 'top-rated',
  continue: 'continue-watching',
} as const;
