/**
 * Client-side hook and types for displaying server-initiated toasts via `@workspace/ui`'s `toastManager`.
 *
 * Keeps `zod` out of client bundles by defining `AppToastMessage` as a plain TypeScript interface
 * (validated on the server by `zAppToastMessage` in `@workspace/rr/toast/server`).
 *
 * @module
 */

import { useEffect } from 'react'

import { toastManager } from '@workspace/ui/components/toast'

const DEFAULT_TOAST_TIMEOUT_MS = 5000

/**
 * Server-initiated toast message matching `@workspace/ui/components/toast`'s `toastManager.add()` options.
 *
 * Omit `type` for a default toast (no icon); `loading` is excluded because only client code can resolve it.
 */
export interface AppToastMessage {
  title: string
  description?: string
  duration?: number
  type?: 'info' | 'success' | 'warning' | 'error'
  priority?: 'low' | 'high'
}

export interface UseServerToastOptions {
  /** Fallback auto-dismiss timeout in milliseconds when the toast omits `duration` (default: 5000). */
  defaultTimeoutMs?: number
}

/**
 * Display a server-initiated toast obtained from the root loader via `@workspace/ui`'s `toastManager`.
 *
 * Deferred (`setTimeout(..., 0)`) because on a full page load child effects run before the parent
 * `<ToastProvider>` subscribes to `toastManager`, and the manager drops toasts added without a subscriber.
 */
export function useServerToast(toast: AppToastMessage | null | undefined, options?: UseServerToastOptions): void {
  const defaultTimeoutMs = options?.defaultTimeoutMs ?? DEFAULT_TOAST_TIMEOUT_MS

  useEffect(() => {
    if (!toast) {
      return
    }

    const timer = setTimeout(() => {
      toastManager.add({
        type: toast.type,
        title: toast.title,
        description: toast.description,
        timeout: toast.duration ?? defaultTimeoutMs,
        priority: toast.priority,
      })
    }, 0)

    return () => clearTimeout(timer)
  }, [toast, defaultTimeoutMs])
}
