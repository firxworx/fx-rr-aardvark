import { useSyncExternalStore } from 'react'

function subscribe() {
  return () => {}
}

/**
 * Return a boolean indicating if the client has hydrated, i.e. JavaScript is running in the browser.
 *
 * - server render: always `false`
 * - hydration render: `false`, matching the server HTML (no hydration mismatch); React then renders again with `true`
 * - any later render, including components that mount after hydration (e.g. after a client navigation): `true` on the
 *   first render
 * - client-only render with `createRoot` (no server HTML): `true` on the first render
 *
 * `useSyncExternalStore` makes this correct without an effect: a `useState(false)` + `useEffect` version renders
 * `false` first in every component that mounts, even long after hydration.
 *
 * Example: disable a button that needs JavaScript to work.
 *
 * ```tsx
 * const isHydrated = useIsHydrated()
 *
 * return (
 *   <button type="button" disabled={!isHydrated} onClick={doSomethingCustom}>
 *     Click me
 *   </button>
 * )
 * ```
 *
 * This hook implementation originates from: https://github.com/sergiodxa/remix-utils (`useHydrated()`)
 *
 * @public
 */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}
