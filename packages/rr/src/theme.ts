/**
 * Theme mode constants, Zod schema, and React Router client hooks.
 *
 * IMPORTANT: Keep this file a single plain `.ts` file with no JSX and no relative imports.
 * `apps/web/scripts/shot.ts` imports `@workspace/rr/theme` directly under Node's native
 * TypeScript execution (not Vite), which requires valid ESM with no extensionless relative
 * imports or JSX syntax.
 *
 * @module
 */

import { useSyncExternalStore } from 'react'
import { useRouteLoaderData } from 'react-router'
import * as z from 'zod'

/**
 * Supported theme modes: `system` follows the user's OS/browser color scheme preference.
 */
export const THEME_MODES = ['dark', 'light', 'system'] as const

/**
 * Zod schema for validating a theme mode (e.g. from a cookie or form input).
 */
export const zThemeMode = z.enum(THEME_MODES)

/**
 * Type representing theme mode (light/dark/system).
 */
export type ThemeMode = z.infer<typeof zThemeMode>

export const DEFAULT_THEME_MODE: ThemeMode = 'system'

/**
 * Name of cookie that stores current theme mode (light/dark/system) in the browser.
 */
export const THEME_COOKIE_NAME = 'app_theme'

/**
 * Form input name for theme used by theme switch feature.
 */
export const THEME_INPUT_NAME = 'theme'

/**
 * Fetcher key (`react-router`) of fetcher used to handle theme change requests.
 *
 * Reserved for an optimistic (instant) theme switch: submit the theme form with this fetcher key and
 * read the pending value in the root via `useFetchers()` to prefer it over the root loader's theme.
 *
 * @public
 */
export const THEME_FETCHER_KEY = 'theme'

/**
 * Standard non-i18n (no locale prefix) route for handling theme change requests from the client.
 */
export const APP_ACTIONS_THEME_PATHNAME = '/actions/theme'

type ResolvedTheme = Exclude<ThemeMode, 'system'>

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)'

/**
 * React hook for `react-router` apps that returns the current theme mode: `light`, `dark`, or `system`.
 *
 * Reads `theme` from the `root` route loader data and falls back to {@link DEFAULT_THEME_MODE} without
 * throwing when root loader data is absent (e.g. inside an error boundary).
 */
export function useTheme(): ThemeMode {
  const data = useRouteLoaderData<{ theme?: ThemeMode }>('root')
  return data?.theme ?? DEFAULT_THEME_MODE
}

/**
 * React hook that returns the _effective_ theme mode on the client: `light` or `dark`.
 *
 * Most UI does not need this hook because styles use css `light-dark()`. It is intended for client libraries
 * that must be told the theme (e.g. code editors, charts, maps).
 *
 * The system theme is unknown on the server so `system` resolves to `light` for SSR and hydration;
 * the component re-renders with the actual system theme after hydration.
 *
 * This hook assumes react-router apps where the root loader returns a data object
 * with key `theme` via `useTheme()` dependency.
 *
 * @see {@link useTheme}
 * @public
 */
export function useResolvedTheme(): ResolvedTheme {
  const userThemePreference = useTheme()
  const systemTheme = useSystemTheme()

  return userThemePreference === 'system' ? systemTheme : userThemePreference
}

function useSystemTheme(): ResolvedTheme {
  return useSyncExternalStore(subscribeToSystemTheme, getSystemTheme, getServerSystemTheme)
}

function subscribeToSystemTheme(onChange: () => void): () => void {
  const mediaQuery = window.matchMedia(DARK_MEDIA_QUERY)
  mediaQuery.addEventListener('change', onChange)

  return () => mediaQuery.removeEventListener('change', onChange)
}

function getSystemTheme(): ResolvedTheme {
  return window.matchMedia(DARK_MEDIA_QUERY).matches ? 'dark' : 'light'
}

function getServerSystemTheme(): ResolvedTheme {
  return 'light'
}
