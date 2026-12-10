import { env as cloudflareEnv } from 'cloudflare:workers'
import { createRequestHandler, RouterContextProvider } from 'react-router'

import { configureLogging } from '@workspace/logger/configure'
import { nonceContext } from '@workspace/rr/nonce/server'
import { createCspNonce } from '@workspace/security/csp'
import { applySecurityHeaders } from '@workspace/security/security-headers'
import { cloudflareContext, envContext } from '@/context.server'
import { parseEnv } from '@/env.server'

/**
 * Vite development build flag (not to be confused with Cloudflare `ENVIRONMENT`).
 */
const IS_DEV_BUILD = import.meta.env.DEV

/*
 * Parse and validate environment variables at startup so invalid values fail deployment (error 10021).
 *
 * Only `LOG_LEVEL` is extracted and used here; this effectively caches it for the lifetime of the isolate.
 * A caveat of this approach is that any changes to worker `LOG_LEVEL` will not take full effect until all
 * live isolates are replaced.
 *
 * In general the application should only consume environment variables on a request-level basis
 * (e.g. via react-router `envContext` which is set below) to ensure any changes to environment variables
 * (such as key rotation) have immediate effect.
 */
const { LOG_LEVEL } = parseEnv(cloudflareEnv)

configureLogging({ level: LOG_LEVEL, format: IS_DEV_BUILD ? 'dev' : 'json' })

const requestHandler = createRequestHandler(() => import('virtual:react-router/server-build'), import.meta.env.MODE)

export default {
  async fetch(request, env, ctx) {
    const nonce = createCspNonce()

    const contextProvider = new RouterContextProvider()
    contextProvider.set(cloudflareContext, { env, ctx })
    // parsed for each request so that a changed secret or variable applies (validation takes a few microseconds)
    contextProvider.set(envContext, parseEnv(env))
    contextProvider.set(nonceContext, { nonce })

    const response = await requestHandler(request, contextProvider)

    // preserve WebSocket upgrades: cloning a 101 response throws and drops its webSocket property
    if (response.status === 101) {
      return response
    }

    // copy response because headers may be immutable (e.g. redirects)
    // static assets bypass the worker; refer to `public/_headers` for their security headers
    const securedResponse = new Response(response.body, response)
    applySecurityHeaders(securedResponse.headers)

    // keep other environments out of search indexes (crawlers that obey `robots.txt` do not crawl them at all)
    if (env.ENVIRONMENT !== 'production') {
      securedResponse.headers.set('X-Robots-Tag', 'noindex')
    }

    return securedResponse
  },
} satisfies ExportedHandler<Env>
