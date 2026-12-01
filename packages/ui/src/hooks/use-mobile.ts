import { useSyncExternalStore } from 'react'

import { MOBILE_MEDIA_QUERY } from '../constants'

function subscribe(onStoreChange: () => void): () => void {
  const mediaQueryList = window.matchMedia(MOBILE_MEDIA_QUERY)
  mediaQueryList.addEventListener('change', onStoreChange)

  return () => {
    mediaQueryList.removeEventListener('change', onStoreChange)
  }
}

function getSnapshot(): boolean {
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches
}

function getServerSnapshot(): boolean {
  return false
}

/**
 * Return a boolean indicating if the viewport is narrower than Tailwind's `md` breakpoint.
 *
 * References the `MOBILE_MEDIA_QUERY` constant which matches the query used by Tailwind's `max-md:` variant.
 *
 * This hook improves on shadcn/ui's `useIsMobile()` and is designed to work the same, with the same name and
 * path so registry components that use it (such as `sidebar`) can import it.
 *
 * Differences:
 *
 * - matches Tailwind's breakpoint when the browser font size is not 16px; shadcn's version compares `innerWidth` to
 *   768px, which only matches at 16px
 * - correct on the first render when a component mounts after hydration (e.g. after client navigation);
 *   shadcn's version renders `false` first then corrects it in an effect
 *
 * Always returns `false` during SSR and the hydration render, then updates to match the viewport (no hydration
 * mismatch).
 *
 * @public
 */
export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
