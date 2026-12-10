import { createContext, RouterContextProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { trailingSlashMiddleware } from '../src/trailing-slash.server'

function createArgs(request: Request, context = new RouterContextProvider()) {
  return {
    request,
    url: new URL(request.url),
    pattern: '',
    params: {},
    context,
  }
}

describe('trailingSlashMiddleware', () => {
  it('redirects trailing slashes with 308 by default and preserves the query string', async () => {
    const middleware = trailingSlashMiddleware()
    const next = vi.fn(async () => new Response('ok'))

    const request = new Request('https://example.com/foo/bar/?a=1&b=2', { method: 'GET' })
    const response = await middleware(createArgs(request), next)

    expect(next).not.toHaveBeenCalled()
    expect(response?.status).toBe(308)
    expect(response?.headers.get('Location')).toBe('https://example.com/foo/bar?a=1&b=2')
  })

  it('uses 307 when permanent is false', async () => {
    const middleware = trailingSlashMiddleware({ permanent: false })
    const next = vi.fn(async () => new Response('ok'))

    const request = new Request('https://example.com/foo/', { method: 'HEAD' })
    const response = await middleware(createArgs(request), next)

    expect(next).not.toHaveBeenCalled()
    expect(response?.status).toBe(307)
    expect(response?.headers.get('Location')).toBe('https://example.com/foo')
  })

  it('supports a per-request permanent callback receiving request and context', async () => {
    const envContext = createContext<{ environment: string }>()
    const middleware = trailingSlashMiddleware({
      permanent: ({ context }) => context.get(envContext).environment === 'production',
    })
    const next = vi.fn(async () => new Response('ok'))

    const prodContext = new RouterContextProvider()
    prodContext.set(envContext, { environment: 'production' })

    const devContext = new RouterContextProvider()
    devContext.set(envContext, { environment: 'development' })

    const prodResponse = await middleware(createArgs(new Request('https://example.com/foo/'), prodContext), next)
    const devResponse = await middleware(createArgs(new Request('https://example.com/foo/'), devContext), next)

    expect(prodResponse?.status).toBe(308)
    expect(devResponse?.status).toBe(307)
    expect(next).not.toHaveBeenCalled()
  })

  it('skips the root path /', async () => {
    const middleware = trailingSlashMiddleware()
    const next = vi.fn(async () => new Response('ok'))

    const response = await middleware(createArgs(new Request('https://example.com/')), next)

    expect(next).toHaveBeenCalledOnce()
    expect(response?.status).toBe(200)
  })

  it('skips paths without a trailing slash', async () => {
    const middleware = trailingSlashMiddleware()
    const next = vi.fn(async () => new Response('ok'))

    const response = await middleware(createArgs(new Request('https://example.com/foo')), next)

    expect(next).toHaveBeenCalledOnce()
    expect(response?.status).toBe(200)
  })

  it('skips non-GET/HEAD requests such as POST', async () => {
    const middleware = trailingSlashMiddleware()
    const next = vi.fn(async () => new Response('ok'))

    const request = new Request('https://example.com/foo/', { method: 'POST' })
    const response = await middleware(createArgs(request), next)

    expect(next).toHaveBeenCalledOnce()
    expect(response?.status).toBe(200)
  })

  it('does not allow //evil.com/ to open-redirect to another host', async () => {
    const middleware = trailingSlashMiddleware()
    const next = vi.fn(async () => new Response('ok'))

    const request = new Request('https://example.com//evil.com/')
    const response = await middleware(createArgs(request), next)

    expect(next).not.toHaveBeenCalled()
    expect(response?.status).toBe(308)

    const location = response?.headers.get('Location') ?? ''
    expect(new URL(location).origin).toBe('https://example.com')
    expect(location).toBe('https://example.com//evil.com')
  })
})
