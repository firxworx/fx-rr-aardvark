import { describe, expect, it } from 'vitest'

import { InvariantAssertionError } from '@workspace/core/errors'
import { createContentSecurityPolicy, createCspNonce, serializeContentSecurityPolicy } from '../src/csp'

// pnpm --filter @workspace/security test test/csp.test.ts

const NONCE = 'dGVzdC1ub25jZS12YWx1ZQ=='
const NONCE_SOURCE = `'nonce-${NONCE}'`

describe('createCspNonce', () => {
  it('returns a base64 encoded 16-byte value', () => {
    const nonce = createCspNonce()

    expect(nonce).toHaveLength(24)
    expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/)
  })

  it('returns a different value on each call', () => {
    expect(createCspNonce()).not.toBe(createCspNonce())
  })
})

describe('createContentSecurityPolicy', () => {
  it('returns the production policy', () => {
    const directives = createContentSecurityPolicy({ nonce: NONCE, isDevelopment: false })

    expect(directives).toEqual({
      'default-src': ["'self'"],
      'script-src': ["'self'", NONCE_SOURCE, "'strict-dynamic'"],
      'style-src': ["'self'", NONCE_SOURCE],
      'style-src-elem': ["'self'", NONCE_SOURCE],
      'style-src-attr': ["'unsafe-inline'"],
      'img-src': ["'self'", 'data:'],
      'font-src': ["'self'"],
      'connect-src': ["'self'"],
      'worker-src': ["'self'"],
      'object-src': ["'none'"],
      'base-uri': ["'none'"],
      'form-action': ["'self'"],
      'frame-ancestors': ["'none'"],
      'upgrade-insecure-requests': [],
    })
  })

  it('relaxes directives required by the vite dev server in development', () => {
    const directives = createContentSecurityPolicy({ nonce: NONCE, isDevelopment: true })

    expect(directives['style-src-elem']).toEqual(["'self'", "'unsafe-inline'"])
    expect(directives['style-src-elem']).not.toContain(NONCE_SOURCE)
    expect(directives['connect-src']).toContain('ws:')
    expect(directives['worker-src']).toContain('blob:')
    expect(directives).not.toHaveProperty('upgrade-insecure-requests')

    // script nonce applies in all modes
    expect(directives['script-src']).toContain(NONCE_SOURCE)
  })

  it('throws given an empty nonce', () => {
    expect(() => createContentSecurityPolicy({ nonce: '', isDevelopment: false })).toThrow(InvariantAssertionError)
    expect(() => createContentSecurityPolicy({ nonce: '  ', isDevelopment: false })).toThrow(InvariantAssertionError)
  })

  it('appends sources to existing directives via extend without removing baseline sources', () => {
    const directives = createContentSecurityPolicy({
      nonce: NONCE,
      isDevelopment: false,
      extend: {
        'img-src': ['https://cdn.example.com'],
        'connect-src': ['https://api.example.com', 'wss://realtime.example.com'],
      },
    })

    expect(directives['img-src']).toEqual(["'self'", 'data:', 'https://cdn.example.com'])
    expect(directives['connect-src']).toEqual(["'self'", 'https://api.example.com', 'wss://realtime.example.com'])
    expect(directives['font-src']).toEqual(["'self'"])
  })

  it('adds new directives via extend (including valueless directives)', () => {
    const directives = createContentSecurityPolicy({
      nonce: NONCE,
      isDevelopment: true,
      extend: {
        'media-src': ["'self'", 'https://media.example.com'],
        'report-to': ['csp-endpoint'],
        'upgrade-insecure-requests': [],
      },
    })

    expect(directives['media-src']).toEqual(["'self'", 'https://media.example.com'])
    expect(directives['report-to']).toEqual(['csp-endpoint'])
    expect(directives['upgrade-insecure-requests']).toEqual([])
  })

  it('deduplicates extended sources while preserving order', () => {
    const directives = createContentSecurityPolicy({
      nonce: NONCE,
      isDevelopment: false,
      extend: {
        'img-src': ['data:', 'https://cdn.example.com', "'self'", 'https://cdn.example.com', 'blob:'],
        'media-src': ['https://media.example.com', "'self'", 'https://media.example.com'],
      },
    })

    expect(directives['img-src']).toEqual(["'self'", 'data:', 'https://cdn.example.com', 'blob:'])
    expect(directives['media-src']).toEqual(['https://media.example.com', "'self'"])
  })

  it('ignores undefined extend entries and keeps baseline sources when given an empty list', () => {
    const directives = createContentSecurityPolicy({
      nonce: NONCE,
      isDevelopment: false,
      extend: {
        'img-src': undefined,
        'font-src': [],
      },
    })

    expect(directives['img-src']).toEqual(["'self'", 'data:'])
    expect(directives['font-src']).toEqual(["'self'"])
  })

  it('returns fresh directive arrays without mutating extend inputs or sharing state across calls', () => {
    const extraImages = ['https://cdn.example.com']
    const extraMedia = ['https://media.example.com']
    const extend = { 'img-src': extraImages, 'media-src': extraMedia }

    const first = createContentSecurityPolicy({ nonce: NONCE, isDevelopment: false, extend })
    first['img-src']?.push('https://mutated.example.com')
    first['media-src']?.push('https://mutated.example.com')

    const second = createContentSecurityPolicy({ nonce: NONCE, isDevelopment: false, extend })

    expect(extraImages).toEqual(['https://cdn.example.com'])
    expect(extraMedia).toEqual(['https://media.example.com'])
    expect(second['img-src']).toEqual(["'self'", 'data:', 'https://cdn.example.com'])
    expect(second['media-src']).toEqual(['https://media.example.com'])
  })
})

describe('serializeContentSecurityPolicy', () => {
  it('joins directives and sources', () => {
    expect(
      serializeContentSecurityPolicy({
        'default-src': ["'self'"],
        'script-src': ["'self'", NONCE_SOURCE],
      }),
    ).toBe(`default-src 'self'; script-src 'self' ${NONCE_SOURCE}`)
  })

  it('serializes directives without sources as the bare directive name', () => {
    expect(
      serializeContentSecurityPolicy({
        'object-src': ["'none'"],
        'upgrade-insecure-requests': [],
      }),
    ).toBe("object-src 'none'; upgrade-insecure-requests")
  })

  it('returns an empty string given no directives', () => {
    expect(serializeContentSecurityPolicy({})).toBe('')
  })
})
