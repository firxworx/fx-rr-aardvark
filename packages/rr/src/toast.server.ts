/**
 * Server-initiated toast middleware based on `remix-toast` middleware mode, matched to
 * `@workspace/ui/components/toast` and `@workspace/rr/toast`.
 *
 * Usage in `root.tsx`:
 *
 * ```ts
 * import { getToast, toastMiddleware } from '@workspace/rr/toast/server'
 *
 * export const middleware = [
 *   toastMiddleware({
 *     secret: ({ context }) => context.get(envContext).TOAST_COOKIE_SECRET,
 *   }),
 * ]
 * ```
 *
 * Usage in a server action or loader:
 *
 * ```ts
 * import { setToast } from '@workspace/rr/toast/server'
 *
 * setToast(context, { type: 'success', title: 'Saved', description: 'Your changes have been saved.' })
 * ```
 *
 * @see https://github.com/code-forge-io/remix-toast
 * @module
 */

import {
  createContext,
  createCookieSessionStorage,
  type MiddlewareFunction,
  type RouterContextProvider,
  type Session,
  type SessionStorage,
} from 'react-router'
import * as z from 'zod'

import type { AppToastMessage } from './toast'

const DEFAULT_TOAST_COOKIE_NAME = 'app_toast_session'
const FLASH_SESSION_KEY = 'flash'
const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308])

interface ToastContextState {
  toast: AppToastMessage | null
  wasRead: boolean
}

const toastContext = createContext<ToastContextState | null>(null)
const sessionToastContext = createContext<AppToastMessage | null>(null)

/**
 * Zod schema for toast messages matching {@link AppToastMessage} and `@workspace/ui/components/toast`.
 *
 * Omit `type` for a default toast (no icon); `loading` is excluded because only client code can resolve it.
 *
 * @public
 */
export const zAppToastMessage = z.looseObject({
  title: z.string(),
  description: z.string().optional(),
  duration: z.number().int().nonnegative().optional(),
  type: z.enum(['info', 'success', 'warning', 'error']).optional(),
  priority: z.enum(['low', 'high']).optional(),
}) satisfies z.ZodType<AppToastMessage>

const zFlashSessionValues = z.object({
  toast: zAppToastMessage.optional(),
})

export interface ToastMiddlewareOptions {
  /** Secret(s) used to sign the toast flash cookie. Required unless `customSession` is provided. */
  secret?: (args: { request: Request; context: Readonly<RouterContextProvider> }) => string | string[]
  /** Cookie `Secure` attribute; defaults to `new URL(request.url).protocol === 'https:'`. */
  secure?: boolean | ((args: { request: Request; context: Readonly<RouterContextProvider> }) => boolean)
  /** Cookie name (default: `'app_toast_session'`). */
  cookieName?: string
  /** Optional custom session storage replacing the default cookie session storage. */
  customSession?: SessionStorage
}

function isRedirectResponse(response: Response): boolean {
  return REDIRECT_STATUS_CODES.has(response.status) && response.headers.has('Location')
}

/**
 * React Router server middleware for flash toast cookies.
 *
 * - Short-circuits with zero session/HMAC work when the toast cookie is absent and `setToast()` is not called.
 * - Tracks whether `getToast(context)` was actually called (`wasRead`) so publicly cached resource routes and
 *   partial `.data` revalidations never receive `Set-Cookie` or purge unread toasts.
 * - Preserves pending toasts across `301`/`302`/`303`/`307`/`308` redirects that include a `Location` header.
 * - Commits at most one `Set-Cookie` header per response (a newly set toast supersedes purging an old one).
 */
export function toastMiddleware(options?: ToastMiddlewareOptions): MiddlewareFunction<Response> {
  const customSession = options?.customSession
  const secretOption = options?.secret
  const secureOption = options?.secure
  const cookieName = options?.cookieName ?? DEFAULT_TOAST_COOKIE_NAME

  const createSessionStorage =
    customSession !== undefined
      ? () => customSession
      : (() => {
          if (secretOption === undefined) {
            throw new Error('toastMiddleware requires either a `secret` callback or `customSession`')
          }

          return (args: { request: Request; context: Readonly<RouterContextProvider> }): SessionStorage => {
            const rawSecret = secretOption(args)
            const secrets = Array.isArray(rawSecret) ? rawSecret : [rawSecret]
            const secure =
              typeof secureOption === 'function'
                ? secureOption(args)
                : (secureOption ?? new URL(args.request.url).protocol === 'https:')

            return createCookieSessionStorage({
              cookie: {
                name: cookieName,
                sameSite: 'lax',
                path: '/',
                httpOnly: true,
                secure,
                secrets,
              },
            })
          }
        })()

  return async function toastMiddleware({ request, context }, next) {
    let sessionStorage: SessionStorage | undefined
    const getSessionStorage = (): SessionStorage => {
      sessionStorage ??= createSessionStorage({ request, context })
      return sessionStorage
    }

    const cookieHeader = request.headers.get('Cookie')
    const hasToastCookie = cookieHeader?.includes(`${cookieName}=`) ?? false

    let incomingSession: Session | undefined
    let incomingToast: AppToastMessage | undefined

    if (hasToastCookie) {
      incomingSession = await getSessionStorage().getSession(cookieHeader)
      const result = zFlashSessionValues.safeParse(incomingSession.get(FLASH_SESSION_KEY))
      incomingToast = result.success ? result.data.toast : undefined
    }

    const state: ToastContextState = {
      toast: incomingToast ?? null,
      wasRead: false,
    }
    context.set(toastContext, state)

    const res = await next()

    if (!(res instanceof Response)) {
      return res
    }

    const toastToSet = context.get(sessionToastContext)

    if (toastToSet) {
      const storage = getSessionStorage()
      const session = incomingSession ?? (await storage.getSession(cookieHeader))
      session.flash(FLASH_SESSION_KEY, { toast: toastToSet })
      res.headers.append('Set-Cookie', await storage.commitSession(session))
      return res
    }

    if (incomingSession !== undefined && incomingToast !== undefined && state.wasRead && !isRedirectResponse(res)) {
      res.headers.append('Set-Cookie', await getSessionStorage().commitSession(incomingSession))
    }

    return res
  }
}

/**
 * Set a server-initiated toast from a loader, action, or middleware. It displays when the root loader next runs
 * (e.g. the revalidation after an action or the target of a redirect).
 *
 * @public
 */
export function setToast(
  context: RouterContextProvider | Readonly<RouterContextProvider>,
  toast: AppToastMessage | null,
): void {
  context.set(sessionToastContext, toast)
}

/**
 * Read the pending server-initiated toast for the current request and mark it as consumed so the middleware
 * purges the flash cookie on non-redirect responses.
 */
export function getToast(context: RouterContextProvider | Readonly<RouterContextProvider>): AppToastMessage | null {
  const state = context.get(toastContext)

  if (state === null) {
    return null
  }

  state.wasRead = true
  return state.toast
}
