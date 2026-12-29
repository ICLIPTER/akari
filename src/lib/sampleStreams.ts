export interface SampleStream {
  id: string;
  title: string;
  studio: string;
  license: string;
  licenseUrl: string;
  src: string;
  poster: string | null;
  blurb: string;
  kind: 'feature' | 'trailer' | 'short';
}

/**
 * Openly licensed sample films used ONLY as clearly-labelled demo streams.
 * None of these are anime episodes or taken from any streaming service.
 */
export const SAMPLE_STREAMS: SampleStream[] = [
  {
    id: 'bunny-trailer',
    title: 'Big Buck Bunny — Official Trailer',
    studio: 'Blender Foundation',
    license: 'CC BY 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    src: 'https://media.w3.org/2010/05/bunny/trailer.mp4',
    poster: 'https://media.w3.org/2010/05/bunny/poster.png',
    blurb: 'A gentle giant rabbit turns the tables on three woodland bullies in Blender’s open-movie classic.',
    kind: 'trailer',
  },
  {
    id: 'sintel-trailer',
    title: 'Sintel — Official Trailer',
    studio: 'Blender Foundation',
    license: 'CC BY 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    src: 'https://media.w3.org/2010/05/sintel/trailer.mp4',
    poster: 'https://media.w3.org/2010/05/sintel/poster.png',
    blurb: 'A lone warrior searches for the dragon she once befriended in this open-movie fantasy.',
    kind: 'trailer',
  },
  {
    id: 'elephants-dream',
    title: 'Elephants Dream — Feature Film',
    studio: 'Blender Foundation',
    license: 'CC BY 2.5',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.5/',
    src: 'https://archive.org/download/ElephantsDream/ed_hd.mp4',
    poster: null,
    blurb: 'Two strangers explore a strange mechanical world in the first open movie ever produced.',
    kind: 'feature',
  },
  {
    id: 'bunny-feature',
    title: 'Big Buck Bunny — Feature Film',
    studio: 'Blender Foundation',
    license: 'CC BY 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    src: 'https://archive.org/download/BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4',
    poster: 'https://media.w3.org/2010/05/bunny/poster.png',
    blurb: 'The full-length open movie, streamed in 720p from the Internet Archive.',
    kind: 'feature',
  },
  {
    id: 'flower-reel',
    title: 'Flower — Nature Sample Reel',
    studio: 'MDN Web Docs',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    src: 'https://mdn.github.io/shared-assets/videos/flower.mp4',
    poster: null,
    blurb: 'A short public-domain clip used by MDN to demonstrate HTML5 video.',
    kind: 'short',
  },
  {
    id: 'bunny-10s',
    title: 'Big Buck Bunny — 10-Second Sample (720p)',
    studio: 'Blender Foundation',
    license: 'CC BY 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    src: 'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_5MB.mp4',
    poster: 'https://media.w3.org/2010/05/bunny/poster.png',
    blurb: 'A ten-second 720p clip from the open movie, ideal for quick playback checks.',
    kind: 'short',
  },
];

/** Deterministic mapping from an episode to one of the sample streams. */
export function pickStream(animeId: number, episodeNumber: number): SampleStream {
  const index = (Math.abs(animeId) + episodeNumber * 3) % SAMPLE_STREAMS.length;
  return SAMPLE_STREAMS[index];
}

export const SAMPLE_STREAM_IDS = SAMPLE_STREAMS.map((s) => s.id);
