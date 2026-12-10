import { Outlet } from 'react-router'

import { RouteTransition } from '@workspace/rr/route-transition'
import { AppLayout } from '@/layout/app-layout'

/**
 * Pathless site layout wrapping public pages with `<AppLayout>` and `<RouteTransition>`.
 *
 * Intentionally defines no `ErrorBoundary` so uncaught errors bubble to `root.tsx`'s `ErrorBoundary`
 * and render full-viewport without header/footer chrome.
 */
export default function SiteLayout(): React.JSX.Element {
  return (
    <AppLayout>
      <RouteTransition>
        <Outlet />
      </RouteTransition>
    </AppLayout>
  )
}
