import { RouterContextProvider } from 'react-router'
import { describe, expect, it } from 'vitest'

import { DEFAULT_THEME_MODE, THEME_COOKIE_NAME, THEME_INPUT_NAME } from '../src/theme'
import { createThemeAction, getTheme, getThemeSetCookieHeaderValue } from '../src/theme.server'

type DataResult<T> = {
  data: T
  init?: ResponseInit | null
}

function createActionArgs(request: Request) {
  return {
    request,
    url: new URL(request.url),
    pattern: '/actions/theme',
    params: {},
    context: new RouterContextProvider(),
  }
}

function createThemeFormRequest(url: string, themeValue: string | null, headers?: HeadersInit): Request {
  const formData = new FormData()
  if (themeValue !== null) {
    formData.set(THEME_INPUT_NAME, themeValue)
  }

  return new Request(url, {
    method: 'POST',
    headers,
    body: formData,
  })
}

function getSetCookieHeader(result: unknown): string | null {
  if (result instanceof Response) {
    return result.headers.get('Set-Cookie')
  }

  const initHeaders = (result as DataResult<unknown>)?.init?.headers
  return initHeaders ? new Headers(initHeaders).get('Set-Cookie') : null
}

describe('getTheme', () => {
  it('falls back to DEFAULT_THEME_MODE when no cookie is present', async () => {
    const request = new Request('https://example.com/')

    expect(await getTheme(request)).toBe(DEFAULT_THEME_MODE)
  })

  it('reads a valid serialized theme cookie', async () => {
    const setCookie = await getThemeSetCookieHeaderValue('dark')
    const cookiePair = setCookie.split(';')[0] ?? ''

    const request = new Request('https://example.com/', {
      headers: { Cookie: cookiePair },
    })

    expect(await getTheme(request)).toBe('dark')
  })

  it('falls back to DEFAULT_THEME_MODE when the cookie value is malformed or invalid', async () => {
    const invalidRequest = new Request('https://example.com/', {
      headers: { Cookie: `${THEME_COOKIE_NAME}=not-base64-json!!!` },
    })
    const unknownValueRequest = new Request('https://example.com/', {
      headers: { Cookie: `${THEME_COOKIE_NAME}=${btoa(JSON.stringify('sepia'))}` },
    })

    expect(await getTheme(invalidRequest)).toBe(DEFAULT_THEME_MODE)
    expect(await getTheme(unknownValueRequest)).toBe(DEFAULT_THEME_MODE)
  })
})

describe('createThemeAction', () => {
  it('returns 400 on invalid theme value or non-form body', async () => {
    const action = createThemeAction()

    const invalidThemeResult = (await action(
      createActionArgs(createThemeFormRequest('https://example.com/actions/theme', 'sepia')),
    )) as DataResult<null>
    expect(invalidThemeResult.init?.status).toBe(400)
    expect(getSetCookieHeader(invalidThemeResult)).toBeNull()

    const invalidBodyRequest = new Request('https://example.com/actions/theme', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: 'dark' }),
    })
    const invalidBodyResult = (await action(createActionArgs(invalidBodyRequest))) as DataResult<null>
    expect(invalidBodyResult.init?.status).toBe(400)
  })

  it('returns a data response with Set-Cookie for non-HTML submissions and defaults Secure from request protocol', async () => {
    const action = createThemeAction()

    const httpsResult = (await action(
      createActionArgs(createThemeFormRequest('https://example.com/actions/theme', 'dark')),
    )) as DataResult<null>
    expect(httpsResult.data).toBeNull()
    expect(httpsResult.init?.status).toBeUndefined()

    const httpsCookie = getSetCookieHeader(httpsResult)
    expect(httpsCookie).toContain(`${THEME_COOKIE_NAME}=`)
    expect(httpsCookie).toContain('SameSite=Lax')
    expect(httpsCookie).toContain('Secure')
    expect(httpsCookie).not.toContain('HttpOnly')

    const httpResult = await action(
      createActionArgs(createThemeFormRequest('http://localhost:5173/actions/theme', 'light')),
    )
    const httpCookie = getSetCookieHeader(httpResult)
    expect(httpCookie).toContain(`${THEME_COOKIE_NAME}=`)
    expect(httpCookie).not.toContain('Secure')
  })

  it('respects explicit boolean and function secure options', async () => {
    const alwaysSecure = createThemeAction({ secure: true })
    const httpResult = await alwaysSecure(
      createActionArgs(createThemeFormRequest('http://localhost:5173/actions/theme', 'dark')),
    )
    expect(getSetCookieHeader(httpResult)).toContain('Secure')

    const customSecure = createThemeAction({
      secure: (request) => request.headers.get('X-Forwarded-Proto') === 'https',
    })
    const proxiedResult = await customSecure(
      createActionArgs(
        createThemeFormRequest('http://internal/actions/theme', 'dark', { 'X-Forwarded-Proto': 'https' }),
      ),
    )
    expect(getSetCookieHeader(proxiedResult)).toContain('Secure')
  })

  it('returns a 303 redirect to the same-host Referer when Accept includes text/html', async () => {
    const action = createThemeAction()

    const request = createThemeFormRequest('https://example.com/actions/theme', 'dark', {
      Accept: 'text/html,application/xhtml+xml',
      Referer: 'https://example.com/example?query=1',
    })
    const response = await action(createActionArgs(request))

    expect(response).toBeInstanceOf(Response)
    expect((response as Response).status).toBe(303)
    expect((response as Response).headers.get('Location')).toBe('https://example.com/example?query=1')
    expect(getSetCookieHeader(response)).toContain(`${THEME_COOKIE_NAME}=`)
  })

  it('falls back to fallbackPath (default "/") when Referer is missing or cross-host', async () => {
    const defaultAction = createThemeAction()
    const crossHostRequest = createThemeFormRequest('https://example.com/actions/theme', 'light', {
      Accept: 'text/html',
      Referer: 'https://evil.example/phish',
    })
    const crossHostResponse = (await defaultAction(createActionArgs(crossHostRequest))) as Response

    expect(crossHostResponse.status).toBe(303)
    expect(crossHostResponse.headers.get('Location')).toBe('/')

    const customFallbackAction = createThemeAction({ fallbackPath: '/home' })
    const noRefererRequest = createThemeFormRequest('https://example.com/actions/theme', 'light', {
      Accept: 'text/html',
    })
    const noRefererResponse = (await customFallbackAction(createActionArgs(noRefererRequest))) as Response

    expect(noRefererResponse.status).toBe(303)
    expect(noRefererResponse.headers.get('Location')).toBe('/home')
  })
})
