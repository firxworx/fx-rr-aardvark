import { createCookieSessionStorage, RouterContextProvider, type SessionStorage } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { getToast, setToast, toastMiddleware } from '../src/toast.server'

const TEST_SECRET = 'test-toast-secret-value-at-least-32-chars'

function createArgs(request: Request, context = new RouterContextProvider()) {
  return {
    request,
    url: new URL(request.url),
    pattern: '',
    params: {},
    context,
  }
}

function toCookieHeader(setCookieHeader: string): string {
  return setCookieHeader.split(';')[0] ?? ''
}

describe('toastMiddleware', () => {
  it('throws when neither secret nor customSession is provided', () => {
    expect(() => toastMiddleware()).toThrow(/secret|customSession/)
  })

  it('short-circuits with zero session reads/commits when no cookie is present and setToast is not called', async () => {
    const baseStorage = createCookieSessionStorage({
      cookie: { name: 'app_toast_session', secrets: [TEST_SECRET] },
    })
    const getSession = vi.fn(baseStorage.getSession)
    const commitSession = vi.fn(baseStorage.commitSession)
    const customSession: SessionStorage = {
      getSession,
      commitSession,
      destroySession: baseStorage.destroySession,
    }

    const middleware = toastMiddleware({ customSession })
    const context = new RouterContextProvider()

    let observedToast: ReturnType<typeof getToast> = { title: 'sentinel' }
    const response = await middleware(createArgs(new Request('https://example.com/'), context), async () => {
      observedToast = getToast(context)
      return new Response('ok')
    })

    expect(observedToast).toBeNull()
    expect(response?.headers.getSetCookie()).toEqual([])
    expect(getSession).not.toHaveBeenCalled()
    expect(commitSession).not.toHaveBeenCalled()
  })

  it('sets a signed flash cookie via setToast and purges it with one Set-Cookie after getToast reads it', async () => {
    const middleware = toastMiddleware({ secret: () => TEST_SECRET })

    // 1. Action sets a toast
    const actionContext = new RouterContextProvider()
    const actionResponse = await middleware(
      createArgs(new Request('https://example.com/contact', { method: 'POST' }), actionContext),
      async () => {
        setToast(actionContext, { type: 'success', title: 'Sent', description: 'We will be in touch.' })
        return new Response(null, { status: 303, headers: { Location: '/' } })
      },
    )

    const actionCookies = actionResponse?.headers.getSetCookie() ?? []
    expect(actionCookies).toHaveLength(1)
    expect(actionCookies[0]).toContain('app_toast_session=')
    expect(actionCookies[0]).toContain('HttpOnly')
    expect(actionCookies[0]).toContain('SameSite=Lax')
    expect(actionCookies[0]).toContain('Secure')

    // 2. Subsequent GET reads the toast and clears the flash cookie
    const getContext = new RouterContextProvider()
    let readToast: ReturnType<typeof getToast> = null
    const getResponse = await middleware(
      createArgs(
        new Request('https://example.com/', {
          headers: { Cookie: toCookieHeader(actionCookies[0] ?? '') },
        }),
        getContext,
      ),
      async () => {
        readToast = getToast(getContext)
        return new Response('ok')
      },
    )

    expect(readToast).toEqual({ type: 'success', title: 'Sent', description: 'We will be in touch.' })
    const clearedCookies = getResponse?.headers.getSetCookie() ?? []
    expect(clearedCookies).toHaveLength(1)

    // 3. Third GET with the cleared cookie observes null and emits no Set-Cookie
    const thirdContext = new RouterContextProvider()
    let thirdToast: ReturnType<typeof getToast> = { title: 'sentinel' }
    const thirdResponse = await middleware(
      createArgs(
        new Request('https://example.com/', {
          headers: { Cookie: toCookieHeader(clearedCookies[0] ?? '') },
        }),
        thirdContext,
      ),
      async () => {
        thirdToast = getToast(thirdContext)
        return new Response('ok')
      },
    )

    expect(thirdToast).toBeNull()
    expect(thirdResponse?.headers.getSetCookie()).toEqual([])
  })

  it('preserves a pending toast cookie when getToast is never called (e.g. /robots.txt or partial .data request)', async () => {
    const baseStorage = createCookieSessionStorage({
      cookie: { name: 'app_toast_session', secrets: [TEST_SECRET] },
    })
    const commitSession = vi.fn(baseStorage.commitSession)
    const customSession: SessionStorage = {
      getSession: baseStorage.getSession,
      commitSession,
      destroySession: baseStorage.destroySession,
    }
    const middleware = toastMiddleware({ customSession })

    // Seed cookie
    const seedContext = new RouterContextProvider()
    const seedResponse = await middleware(
      createArgs(new Request('https://example.com/action', { method: 'POST' }), seedContext),
      async () => {
        setToast(seedContext, { title: 'Pending toast' })
        return new Response('ok')
      },
    )
    const cookieHeader = toCookieHeader(seedResponse?.headers.getSetCookie()[0] ?? '')
    commitSession.mockClear()

    // Request that does NOT call getToast (e.g. resource route or partial revalidation)
    const unreadResponse = await middleware(
      createArgs(new Request('https://example.com/robots.txt', { headers: { Cookie: cookieHeader } })),
      async () => new Response('User-agent: *'),
    )

    expect(unreadResponse?.headers.getSetCookie()).toEqual([])
    expect(commitSession).not.toHaveBeenCalled()

    // Subsequent request that DOES call getToast still receives the original toast
    const laterContext = new RouterContextProvider()
    let readToast: ReturnType<typeof getToast> = null
    await middleware(
      createArgs(new Request('https://example.com/', { headers: { Cookie: cookieHeader } }), laterContext),
      async () => {
        readToast = getToast(laterContext)
        return new Response('ok')
      },
    )

    expect(readToast).toEqual({ title: 'Pending toast' })
  })

  it('commits exactly one Set-Cookie containing the new toast when a request both reads and sets a toast', async () => {
    const middleware = toastMiddleware({ secret: () => TEST_SECRET })

    // Seed initial toast
    const firstContext = new RouterContextProvider()
    const firstResponse = await middleware(
      createArgs(new Request('https://example.com/step-1', { method: 'POST' }), firstContext),
      async () => {
        setToast(firstContext, { title: 'First toast' })
        return new Response('ok')
      },
    )
    const firstCookie = toCookieHeader(firstResponse?.headers.getSetCookie()[0] ?? '')

    // Second request reads First toast AND sets Second toast
    const secondContext = new RouterContextProvider()
    let consumedToast: ReturnType<typeof getToast> = null
    const secondResponse = await middleware(
      createArgs(new Request('https://example.com/step-2', { headers: { Cookie: firstCookie } }), secondContext),
      async () => {
        consumedToast = getToast(secondContext)
        setToast(secondContext, { type: 'info', title: 'Second toast' })
        return new Response('ok')
      },
    )

    expect(consumedToast).toEqual({ title: 'First toast' })
    const secondCookies = secondResponse?.headers.getSetCookie() ?? []
    expect(secondCookies).toHaveLength(1)

    // Third request receives Second toast
    const thirdContext = new RouterContextProvider()
    let finalToast: ReturnType<typeof getToast> = null
    await middleware(
      createArgs(
        new Request('https://example.com/step-3', {
          headers: { Cookie: toCookieHeader(secondCookies[0] ?? '') },
        }),
        thirdContext,
      ),
      async () => {
        finalToast = getToast(thirdContext)
        return new Response('ok')
      },
    )

    expect(finalToast).toEqual({ type: 'info', title: 'Second toast' })
  })

  it.each([301, 302, 303, 307, 308])(
    'preserves the toast cookie on a %i redirect with a Location header even when getToast was called',
    async (status) => {
      const middleware = toastMiddleware({ secret: () => TEST_SECRET })

      const seedContext = new RouterContextProvider()
      const seedResponse = await middleware(
        createArgs(new Request('https://example.com/action', { method: 'POST' }), seedContext),
        async () => {
          setToast(seedContext, { title: 'Survives redirect' })
          return new Response('ok')
        },
      )
      const cookieHeader = toCookieHeader(seedResponse?.headers.getSetCookie()[0] ?? '')

      const redirectContext = new RouterContextProvider()
      const redirectResponse = await middleware(
        createArgs(new Request('https://example.com/old', { headers: { Cookie: cookieHeader } }), redirectContext),
        async () => {
          expect(getToast(redirectContext)).toEqual({ title: 'Survives redirect' })
          return new Response(null, { status, headers: { Location: '/new' } })
        },
      )

      expect(redirectResponse?.headers.getSetCookie()).toEqual([])
    },
  )

  it('does not treat 304 Not Modified without Location as a redirect', async () => {
    const middleware = toastMiddleware({ secret: () => TEST_SECRET })

    const seedContext = new RouterContextProvider()
    const seedResponse = await middleware(
      createArgs(new Request('https://example.com/action', { method: 'POST' }), seedContext),
      async () => {
        setToast(seedContext, { title: 'Cleared on 304' })
        return new Response('ok')
      },
    )
    const cookieHeader = toCookieHeader(seedResponse?.headers.getSetCookie()[0] ?? '')

    const notModifiedContext = new RouterContextProvider()
    const notModifiedResponse = await middleware(
      createArgs(new Request('https://example.com/', { headers: { Cookie: cookieHeader } }), notModifiedContext),
      async () => {
        expect(getToast(notModifiedContext)).toEqual({ title: 'Cleared on 304' })
        return new Response(null, { status: 304 })
      },
    )

    expect(notModifiedResponse?.headers.getSetCookie()).toHaveLength(1)
  })

  it('safely ignores tampered or schema-invalid cookie payloads without throwing', async () => {
    const middleware = toastMiddleware({ secret: () => TEST_SECRET })

    // 1. Tampered signature
    const tamperedContext = new RouterContextProvider()
    let tamperedToast: ReturnType<typeof getToast> = { title: 'sentinel' }
    const tamperedResponse = await middleware(
      createArgs(
        new Request('https://example.com/', {
          headers: { Cookie: 'app_toast_session=tampered.invalid-signature' },
        }),
        tamperedContext,
      ),
      async () => {
        tamperedToast = getToast(tamperedContext)
        return new Response('ok')
      },
    )

    expect(tamperedToast).toBeNull()
    expect(tamperedResponse?.headers.getSetCookie()).toEqual([])

    // 2. Validly signed cookie with schema-invalid payload (title missing / wrong type)
    const storage = createCookieSessionStorage({
      cookie: { name: 'app_toast_session', secrets: [TEST_SECRET] },
    })
    const invalidSession = await storage.getSession()
    invalidSession.flash('flash', { toast: { title: 123, type: 'invalid-type' } })
    const invalidCookie = toCookieHeader(await storage.commitSession(invalidSession))

    const invalidContext = new RouterContextProvider()
    let invalidToast: ReturnType<typeof getToast> = { title: 'sentinel' }
    const invalidResponse = await middleware(
      createArgs(new Request('https://example.com/', { headers: { Cookie: invalidCookie } }), invalidContext),
      async () => {
        invalidToast = getToast(invalidContext)
        return new Response('ok')
      },
    )

    expect(invalidToast).toBeNull()
    expect(invalidResponse?.headers.getSetCookie()).toEqual([])
  })

  it('defaults Secure from request protocol and supports secret rotation arrays', async () => {
    const oldSecret = 'old-toast-secret-value-at-least-32-chars'
    const newSecret = 'new-toast-secret-value-at-least-32-chars'

    const oldMiddleware = toastMiddleware({ secret: () => oldSecret })
    const oldContext = new RouterContextProvider()
    const httpResponse = await oldMiddleware(
      createArgs(new Request('http://localhost:5173/action', { method: 'POST' }), oldContext),
      async () => {
        setToast(oldContext, { title: 'Rotated' })
        return new Response('ok')
      },
    )

    const httpCookie = httpResponse?.headers.getSetCookie()[0] ?? ''
    expect(httpCookie).not.toContain('Secure')

    const rotatedMiddleware = toastMiddleware({ secret: () => [newSecret, oldSecret] })
    const rotatedContext = new RouterContextProvider()
    let readToast: ReturnType<typeof getToast> = null
    await rotatedMiddleware(
      createArgs(
        new Request('https://example.com/', { headers: { Cookie: toCookieHeader(httpCookie) } }),
        rotatedContext,
      ),
      async () => {
        readToast = getToast(rotatedContext)
        return new Response('ok')
      },
    )

    expect(readToast).toEqual({ title: 'Rotated' })
  })
})
