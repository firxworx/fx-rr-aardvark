/**
 * Middleware that rejects cross-origin requests that may change state (CSRF protection).
 *
 * React Router verifies the origin of actions called by document and `.data` requests but not of actions
 * of resource routes (e.g. `routes/actions.theme.ts`).
 *
 * Register it first in `root.tsx` so it runs before any other middleware, loader, or action. Server-to-server
 * requests (e.g. webhooks) are not affected. Endpoints that accept a cross-site POST from a browser (e.g. SAML or
 * OAuth `form_post` callbacks) can be exempted via the `exempt` option.
 *
 * @module
 */

import type { MiddlewareFunction } from 'react-router'

import { isCrossOriginWrite } from '@workspace/security/request-origin'

export interface CrossOriginMiddlewareOptions {
  /**
   * Predicate returning `true` for requests that should bypass the cross-origin write check
   * (e.g. SAML or OAuth `form_post` callbacks).
   */
  exempt?: (request: Request) => boolean
}

export function crossOriginMiddleware(options?: CrossOriginMiddlewareOptions): MiddlewareFunction<Response> {
  const exempt = options?.exempt

  return async function crossOriginMiddleware({ request }, next) {
    if (exempt?.(request)) {
      return await next()
    }

    if (isCrossOriginWrite(request)) {
      return new Response('Forbidden', { status: 403 })
    }

    return await next()
  }
}
