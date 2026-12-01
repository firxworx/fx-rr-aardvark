import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MOBILE_MEDIA_QUERY } from '../../src/constants'
import { useIsMobile } from '../../src/hooks/use-mobile'

// pnpm --filter @workspace/ui test test/hooks/use-mobile.test.tsx

/**
 * jsdom has no `window.matchMedia`: stub one whose `matches` the test controls (jsdom does not evaluate media queries).
 */
function stubMatchMedia(initialMatches: boolean) {
  let matches = initialMatches
  const listeners = new Set<() => void>()

  const matchMedia = vi.fn((query: string): MediaQueryList => {
    const mediaQueryList: Pick<MediaQueryList, 'matches' | 'media' | 'addEventListener' | 'removeEventListener'> = {
      get matches() {
        return matches
      },
      media: query,
      addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === 'change' && typeof listener === 'function') {
          listeners.add(listener as () => void)
        }
      },
      removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === 'change' && typeof listener === 'function') {
          listeners.delete(listener as () => void)
        }
      },
    }

    return mediaQueryList as MediaQueryList
  })

  vi.stubGlobal('matchMedia', matchMedia)

  return {
    matchMedia,
    listeners,
    setMatches(nextMatches: boolean) {
      matches = nextMatches

      for (const listener of listeners) {
        listener()
      }
    },
  }
}

function Probe({ renders }: { renders: boolean[] }) {
  const isMobile = useIsMobile()
  renders.push(isMobile)

  return <span>{String(isMobile)}</span>
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useIsMobile', () => {
  it('returns false when rendered on the server without reading the viewport', () => {
    const { matchMedia } = stubMatchMedia(true)

    expect(renderToString(<Probe renders={[]} />)).toBe('<span>false</span>')
    expect(matchMedia).not.toHaveBeenCalled()
  })

  it('reads MOBILE_MEDIA_QUERY', () => {
    const { matchMedia } = stubMatchMedia(false)

    renderHook(() => useIsMobile())

    expect(matchMedia).toHaveBeenCalledWith(MOBILE_MEDIA_QUERY)
  })

  it.each([true, false])('returns %s on the first client render (no correction in an effect)', (matches) => {
    stubMatchMedia(matches)
    const renders: boolean[] = []

    renderHook(() => {
      const isMobile = useIsMobile()
      renders.push(isMobile)

      return isMobile
    })

    expect(renders).toEqual([matches])
  })

  it('updates when the viewport crosses the breakpoint', () => {
    const { setMatches } = stubMatchMedia(false)
    const { result } = renderHook(() => useIsMobile())

    act(() => {
      setMatches(true)
    })
    expect(result.current).toBe(true)

    act(() => {
      setMatches(false)
    })
    expect(result.current).toBe(false)
  })

  it('removes its change listener on unmount', () => {
    const { listeners } = stubMatchMedia(false)
    const { unmount } = renderHook(() => useIsMobile())

    expect(listeners.size).toBe(1)

    unmount()

    expect(listeners.size).toBe(0)
  })

  it('returns false on the hydration render, then the viewport value without a hydration mismatch', async () => {
    stubMatchMedia(true)
    const container = document.createElement('div')
    container.innerHTML = renderToString(<Probe renders={[]} />)
    document.body.append(container)
    const renders: boolean[] = []
    const onRecoverableError = vi.fn()

    await act(async () => {
      hydrateRoot(container, <Probe renders={renders} />, { onRecoverableError })
    })

    expect(renders).toEqual([false, true])
    expect(container.textContent).toBe('true')
    expect(onRecoverableError).not.toHaveBeenCalled()

    container.remove()
  })
})
