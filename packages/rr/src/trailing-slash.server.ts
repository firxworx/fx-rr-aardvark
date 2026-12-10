/**
 * Middleware that redirects URLs with a trailing slash to the URL without it (e.g. `/example/` to `/example`) so
 * every page has one URL, matching its canonical URL (refer to `@workspace/seo`).
 *
 * Only GET and HEAD requests are redirected. Use `permanent` (default `true`) to choose between a permanent redirect
 * (308) and a temporary redirect (307, e.g. for local development where browsers cache 308s).
 *
 * @module
 */

import { type MiddlewareFunction, type RouterContextProvider, redirect } from 'react-router'

import { stripTrailingSlashes } from '@workspace/seo'

type TrailingSlashPermanentOption =
  | boolean
  | ((args: { request: Request; context: Readonly<RouterContextProvider> }) => boolean)

export interface TrailingSlashMiddlewareOptions {
  /**
   * Whether to send a permanent 308 redirect (`true`, default) or temporary 307 redirect (`false`).
   * Pass a callback to decide per request (e.g. `({ context }) => context.get(envContext).ENVIRONMENT === 'production'`).
   */
  permanent?: TrailingSlashPermanentOption
}

export function trailingSlashMiddleware(options?: TrailingSlashMiddlewareOptions): MiddlewareFunction<Response> {
  const permanent = options?.permanent ?? true

  return async function trailingSlashMiddleware({ request, context }, next) {
    const url = new URL(request.url)

    if ((request.method === 'GET' || request.method === 'HEAD') && url.pathname !== '/' && url.pathname.endsWith('/')) {
      // set the pathname of the request URL (vs. a path as `Location`): `//evil.com/` must not redirect to another host
      url.pathname = stripTrailingSlashes(url.pathname)

      const isPermanent = typeof permanent === 'function' ? permanent({ request, context }) : permanent

      return redirect(url.href, isPermanent ? 308 : 307)
    }

    return await next()
  }
}
