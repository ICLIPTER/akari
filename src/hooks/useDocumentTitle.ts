import { useEffect } from 'react';
import { SITE_NAME } from '@/lib/constants';

/** Sets the document title. Home passes nothing and gets the default brand title. */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE_NAME}` : `${SITE_NAME} — Anime, illuminated.`;
  }, [title]);
}
