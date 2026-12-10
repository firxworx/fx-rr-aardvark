import { href } from 'react-router'

/**
 * App name for titles, meta, and displayed in layout header.
 */
export const APP_NAME = 'Acme'

export const DEFAULT_LOCALE = 'en' as const
// change to 'rtl' for RTL locales, or derive per-request when adding i18n
export const DEFAULT_DIRECTION = 'ltr' as const

export const MAIN_ELEMENT_ID = 'main'

export const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Example', to: '/example' },
] satisfies
  | {
      to: Parameters<typeof href>[0]
      label: string
      title?: string | undefined
    }[]
  | undefined

/**
 * Paths to include in the sitemap (refer to sitemap resource route).
 *
 * Exclude any reserved routes as required (e.g. `actions`, `api`, `auth`, etc.).
 * Ensure the `robots.txt` route is compatible with the sitemap and specifies required `Disallow` rules.
 */
export const SITEMAP_INCLUDE_PATHS: string[] = [href('/')]
