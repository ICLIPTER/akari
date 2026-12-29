import { Link } from 'react-router-dom';
import { ArrowUp, ExternalLink } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { CATALOG_GENERATED_AT } from '@/lib/api';
import { SITE_TAGLINE } from '@/lib/constants';

const footerLinks = [
  { to: '/trending', label: 'Trending' },
  { to: '/search', label: 'Browse' },
  { to: '/schedule', label: 'Schedule' },
  { to: '/my-list', label: 'My List' },
  { to: '/history', label: 'History' },
  { to: '/about', label: 'About' },
];

export function Footer() {
  const year = new Date().getFullYear();
  const generated = CATALOG_GENERATED_AT.slice(0, 10);

  return (
    <footer className="mt-14 border-t border-white/[0.07] bg-ink-950">
      <div className="mx-auto w-full max-w-[1440px] px-2.5 py-7 sm:px-4">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Logo />
            <span className="hidden h-4 w-px bg-white/10 sm:block" aria-hidden="true" />
            <p className="text-[13px] text-mist-400">{SITE_TAGLINE}</p>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {footerLinks.map((link) => (
              <Link key={link.to} to={link.to} className="text-[13px] text-mist-300 transition-colors hover:text-white">
                {link.label}
              </Link>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-white/10 bg-ink-800 px-3 text-xs font-medium text-mist-200 transition hover:border-white/15 hover:bg-ink-700 hover:text-white"
          >
            <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" />
            Back to top
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-1.5 border-t border-white/[0.06] pt-4 text-[11px] leading-relaxed text-mist-500 lg:flex-row lg:items-center lg:justify-between">
          <p>
            © {year} Akari · An independent demo. Not affiliated with AniList, Blender Foundation, or any streaming service.
            Playback uses openly licensed sample films — never licensed anime streams.
          </p>
          <p className="shrink-0">
            Metadata &amp; artwork:{' '}
            <a
              href="https://anilist.co"
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 font-medium text-mist-300 underline-offset-2 hover:text-white hover:underline"
            >
              AniList
              <ExternalLink aria-hidden="true" className="h-2.5 w-2.5" />
            </a>{' '}
            (live API · offline snapshot {generated})
          </p>
        </div>
      </div>
    </footer>
  );
}
