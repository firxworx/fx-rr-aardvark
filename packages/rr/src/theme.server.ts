/**
 * Server helpers for reading and updating the theme preference cookie in React Router apps.
 *
 * @module
 */

import { type ActionFunction, type Cookie, createCookie, data, redirect } from 'react-router'

import { getSameHostReferrer } from '@workspace/security/request-origin'
import { DEFAULT_THEME_MODE, THEME_COOKIE_NAME, THEME_INPUT_NAME, type ThemeMode, zThemeMode } from './theme'

const THEME_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365 // 1 year in seconds

/** @public */
export type ThemeSecureOption = boolean | ((request: Request) => boolean)

export interface ThemeActionOptions {
  /** Cookie `Secure` attribute; defaults to `new URL(request.url).protocol === 'https:'`. */
  secure?: ThemeSecureOption
  /** Fallback redirect path for no-JS POSTs without a same-host Referer (default: '/'). */
  fallbackPath?: string
}

/**
 * Create a React Router `Cookie` to store and persist theme preference across sessions.
 *
 * @public
 */
export function createThemeCookie(options?: { secure?: boolean }): Cookie {
  return createCookie(THEME_COOKIE_NAME, {
    path: '/',
    sameSite: 'lax',
    secure: options?.secure ?? false,
    httpOnly: false, // allow client-side access to cookie value
    maxAge: THEME_COOKIE_MAX_AGE_SECONDS,
  })
}

const themeReadCookie = createThemeCookie()

/**
 * Get current theme mode (light/dark/system) from request cookie with fallback to {@link DEFAULT_THEME_MODE}.
 */
export async function getTheme(request: Request): Promise<ThemeMode> {
  const value: unknown = await themeReadCookie.parse(request.headers.get('Cookie'))
  const result = zThemeMode.safeParse(value)

  return result.success ? result.data : DEFAULT_THEME_MODE
}

/**
 * Return serialized cookie string to change to the given theme.
 * Add a `Set-Cookie` header to the response with the value returned by this function.
 *
 * @public
 */
export async function getThemeSetCookieHeaderValue(
  nextTheme: ThemeMode,
  options?: { secure?: boolean },
): Promise<string> {
  return await createThemeCookie(options).serialize(zThemeMode.parse(nextTheme))
}

/**
 * Get the theme mode from the request body or `undefined` if the body cannot be parsed or the value is invalid.
 */
async function parseThemeMode(request: Request): Promise<ThemeMode | undefined> {
  const formData = await request.formData().catch(() => undefined)
  const result = zThemeMode.safeParse(formData?.get(THEME_INPUT_NAME))

  return result.success ? result.data : undefined
}

/**
 * Create a React Router resource route `action` that persists the submitted theme in a cookie.
 *
 * Responds with 400 on invalid input, 303 redirect to the same-host referrer (or `fallbackPath`) for
 * non-JS form submissions (`Accept: text/html`), and 200 data response with `Set-Cookie` otherwise.
 */
export function createThemeAction(options?: ThemeActionOptions): ActionFunction {
  const secureOption = options?.secure
  const fallbackPath = options?.fallbackPath ?? '/'

  return async function themeAction({ request }) {
    const themeMode = await parseThemeMode(request)

    if (themeMode === undefined) {
      return data(null, { status: 400 })
    }

    const secure =
      typeof secureOption === 'function'
        ? secureOption(request)
        : (secureOption ?? new URL(request.url).protocol === 'https:')

    const headers = {
      'Set-Cookie': await getThemeSetCookieHeaderValue(themeMode, { secure }),
    }

    // without JS the browser navigates to the response (accepts html): return to the page that submitted the form
    if (request.headers.get('Accept')?.includes('text/html')) {
      return redirect(getSameHostReferrer(request)?.href ?? fallbackPath, { status: 303, headers })
    }

    return data(null, { headers })
  }
}
