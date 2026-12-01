import { act, useState } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useIsHydrated } from '../../src/hooks/use-is-hydrated'

// pnpm --filter @workspace/ui test test/hooks/use-is-hydrated.test.tsx

/** Values from each render of every `Probe`, in order. */
let renders: boolean[] = []

function Probe() {
  const isHydrated = useIsHydrated()
  renders.push(isHydrated)

  return <span>{String(isHydrated)}</span>
}

const containers: HTMLElement[] = []

function createContainer(html = ''): HTMLElement {
  const container = document.createElement('div')
  container.innerHTML = html
  document.body.append(container)
  containers.push(container)

  return container
}

afterEach(() => {
  for (const container of containers.splice(0)) {
    container.remove()
  }

  renders = []
})

describe('useIsHydrated', () => {
  it('returns false when rendered on the server', () => {
    expect(renderToString(<Probe />)).toBe('<span>false</span>')
  })

  it('returns false on the hydration render, then true without a hydration mismatch', async () => {
    const container = createContainer(renderToString(<Probe />))
    renders = []
    const onRecoverableError = vi.fn()

    await act(async () => {
      hydrateRoot(container, <Probe />, { onRecoverableError })
    })

    expect(renders).toEqual([false, true])
    expect(container.textContent).toBe('true')
    expect(onRecoverableError).not.toHaveBeenCalled()
  })

  it('returns true on the first render of a component that mounts after hydration', async () => {
    let showProbe: () => void = () => {}

    function App() {
      const [isProbeShown, setIsProbeShown] = useState(false)
      showProbe = () => setIsProbeShown(true)

      return isProbeShown ? <Probe /> : null
    }

    const container = createContainer(renderToString(<App />))

    await act(async () => {
      hydrateRoot(container, <App />)
    })

    await act(async () => {
      showProbe()
    })

    expect(renders).toEqual([true])
    expect(container.textContent).toBe('true')
  })

  it('returns true on the first render of a client-only root', async () => {
    const container = createContainer()

    await act(async () => {
      createRoot(container).render(<Probe />)
    })

    expect(renders).toEqual([true])
  })
})
