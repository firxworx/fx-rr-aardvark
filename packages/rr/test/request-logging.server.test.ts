import { afterEach, describe, expect, it, vi } from 'vitest'

import { configureLogging } from '@workspace/logger/configure'
import { requestLogging } from '../src/request-logging.server'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('requestLogging', () => {
  it('logs method, pathname without query string, status, route pattern, and durationMs at debug level', async () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {})
    configureLogging({ level: 'debug', format: 'json' })

    let requestHook:
      | Parameters<Parameters<NonNullable<typeof requestLogging.handler>>[0]['instrument']>[0]['request']
      | undefined

    requestLogging.handler?.({
      instrument(instrumentations) {
        requestHook = instrumentations.request
      },
    })

    expect(requestHook).toBeDefined()

    await requestHook?.(
      async () => ({
        status: 'success',
        error: undefined,
        statusCode: 200,
        meta: {
          url: new URL('https://example.com/posts/hello?secret=token'),
          pattern: '/posts/:slug',
          params: { slug: 'hello' },
        },
      }),
      {
        request: new Request('https://example.com/posts/hello?secret=token', { method: 'GET' }),
        context: undefined,
      },
    )

    expect(debug).toHaveBeenCalledOnce()

    const [entry] = debug.mock.calls[0] ?? []
    expect(entry).toMatchObject({
      level: 'debug',
      category: 'app.request',
      message: 'Request handled',
      method: 'GET',
      path: '/posts/hello',
      status: 200,
      route: '/posts/:slug',
    })
    expect((entry as Record<string, unknown>).durationMs).toBeTypeOf('number')
    expect(JSON.stringify(entry)).not.toContain('secret')
    expect(JSON.stringify(entry)).not.toContain('token')
  })
})
