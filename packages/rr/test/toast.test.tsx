import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { toastManager } from '@workspace/ui/components/toast'
import { type AppToastMessage, useServerToast } from '../src/toast'

function ToastHost({
  toast,
  defaultTimeoutMs,
}: {
  toast: AppToastMessage | null | undefined
  defaultTimeoutMs?: number
}): null {
  useServerToast(toast, defaultTimeoutMs === undefined ? undefined : { defaultTimeoutMs })
  return null
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useServerToast', () => {
  it('schedules toastManager.add on the next tick with toast fields and default timeout', () => {
    const addSpy = vi.spyOn(toastManager, 'add').mockReturnValue('toast-1')

    render(
      <ToastHost
        toast={{
          type: 'success',
          title: 'Saved',
          description: 'Settings updated.',
          priority: 'high',
        }}
      />,
    )

    expect(addSpy).not.toHaveBeenCalled()

    vi.runAllTimers()

    expect(addSpy).toHaveBeenCalledOnce()
    expect(addSpy).toHaveBeenCalledWith({
      type: 'success',
      title: 'Saved',
      description: 'Settings updated.',
      timeout: 5000,
      priority: 'high',
    })
  })

  it('uses toast.duration over defaultTimeoutMs and supports custom defaultTimeoutMs', () => {
    const addSpy = vi.spyOn(toastManager, 'add').mockReturnValue('toast-2')

    const { rerender } = render(<ToastHost toast={{ title: 'Quick', duration: 1500 }} defaultTimeoutMs={8000} />)
    vi.runAllTimers()
    expect(addSpy).toHaveBeenLastCalledWith({
      type: undefined,
      title: 'Quick',
      description: undefined,
      timeout: 1500,
      priority: undefined,
    })

    rerender(<ToastHost toast={{ title: 'Custom default' }} defaultTimeoutMs={8000} />)
    vi.runAllTimers()
    expect(addSpy).toHaveBeenLastCalledWith({
      type: undefined,
      title: 'Custom default',
      description: undefined,
      timeout: 8000,
      priority: undefined,
    })
  })

  it('cancels the scheduled toast when unmounted before the next tick', () => {
    const addSpy = vi.spyOn(toastManager, 'add').mockReturnValue('toast-3')

    const { unmount } = render(<ToastHost toast={{ title: 'Canceled' }} />)
    unmount()
    vi.runAllTimers()

    expect(addSpy).not.toHaveBeenCalled()
  })

  it('does nothing when toast is null or undefined', () => {
    const addSpy = vi.spyOn(toastManager, 'add').mockReturnValue('toast-4')

    const { rerender } = render(<ToastHost toast={null} />)
    vi.runAllTimers()
    rerender(<ToastHost toast={undefined} />)
    vi.runAllTimers()

    expect(addSpy).not.toHaveBeenCalled()
  })
})
