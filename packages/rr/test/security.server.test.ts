import { RouterContextProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { crossOriginMiddleware } from '../src/security.server'

function createArgs(request: Request) {
  return {
    request,
    url: new URL(request.url),
    pattern: '',
    params: {},
    context: new RouterContextProvider(),
  }
}

describe('crossOriginMiddleware', () => {
  it('blocks cross-origin state-changing requests with 403 and does not call next', async () => {
    const middleware = crossOriginMiddleware()
    const next = vi.fn(async () => new Response('ok'))

    const request = new Request('https://example.com/actions/theme', {
      method: 'POST',
      headers: { Origin: 'https://evil.example' },
    })

    const response = await middleware(createArgs(request), next)

    expect(response).toBeInstanceOf(Response)
    expect(response?.status).toBe(403)
    expect(await response?.text()).toBe('Forbidden')
    expect(next).not.toHaveBeenCalled()
  })

  it('blocks cross-site Sec-Fetch-Site writes', async () => {
    const middleware = crossOriginMiddleware()
    const next = vi.fn(async () => new Response('ok'))

    const request = new Request('https://example.com/actions/theme', {
      method: 'POST',
      headers: { 'Sec-Fetch-Site': 'cross-site' },
    })

    const response = await middleware(createArgs(request), next)

    expect(response?.status).toBe(403)
    expect(next).not.toHaveBeenCalled()
  })

  it.each(['GET', 'HEAD', 'OPTIONS'])('allows %s requests even with cross-origin headers', async (method) => {
    const middleware = crossOriginMiddleware()
    const next = vi.fn(async () => new Response('ok'))

    const request = new Request('https://example.com/', {
      method,
      headers: { Origin: 'https://other.example', 'Sec-Fetch-Site': 'cross-site' },
    })

    const response = await middleware(createArgs(request), next)

    expect(next).toHaveBeenCalledOnce()
    expect(response?.status).toBe(200)
  })

  it('allows same-origin POST requests', async () => {
    const middleware = crossOriginMiddleware()
    const next = vi.fn(async () => new Response('ok'))

    const request = new Request('https://example.com/actions/theme', {
      method: 'POST',
      headers: { Origin: 'https://example.com', 'Sec-Fetch-Site': 'same-origin' },
    })

    const response = await middleware(createArgs(request), next)

    expect(next).toHaveBeenCalledOnce()
    expect(response?.status).toBe(200)
  })

  it('honors the exempt predicate for cross-origin POST callbacks', async () => {
    const middleware = crossOriginMiddleware({
      exempt: (request) => new URL(request.url).pathname === '/auth/callback',
    })
    const next = vi.fn(async () => new Response('accepted'))

    const exemptRequest = new Request('https://example.com/auth/callback', {
      method: 'POST',
      headers: { Origin: 'https://idp.example', 'Sec-Fetch-Site': 'cross-site' },
    })
    const blockedRequest = new Request('https://example.com/actions/theme', {
      method: 'POST',
      headers: { Origin: 'https://idp.example', 'Sec-Fetch-Site': 'cross-site' },
    })

    const exemptResponse = await middleware(createArgs(exemptRequest), next)
    expect(next).toHaveBeenCalledOnce()
    expect(exemptResponse?.status).toBe(200)

    const blockedResponse = await middleware(createArgs(blockedRequest), next)
    expect(next).toHaveBeenCalledOnce()
    expect(blockedResponse?.status).toBe(403)
  })
})
